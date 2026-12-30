"""Planet Express galley, after frame 39. Build with Blender in factory startup.
Game metres, door at the origin, camera looks along +Z. Screen right is -X.
The framing, table top and place settings are measured in shot. The deck, side
bays, door, supports, seating, window bottoms and bay returns are inferred.
"""
import math
import os
import sys

import bmesh
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', '..', 'droids'))
previous = sys.dont_write_bytecode
sys.dont_write_bytecode = True
import kit
sys.dont_write_bytecode = previous
sys.path.pop(0)

OUT = os.path.abspath(os.path.join(HERE, '..', 'galley.glb'))
BUDGET = 45000
# Pixel samples from 39, supplemented with hall floor and blue-room seating.
HEX = {
    'ink':'#191711', 'gasket':'#514b3f', 'rail':'#7b6f59', 'bay':'#85775f',
    'reveal':'#79674f', 'cream':'#af9c7b', 'seam':'#44392c',
    'lamp_mint':'#78f6b7', 'lamp_trim':'#abffd8', 'lamp_split':'#449c86',
    'deck':'#583136', 'deckEdge':'#815556', 'door':'#405256', 'kick':'#4f8285',
    'seat':'#354b50', 'seatEdge':'#202f36', 'seatPad':'#51716e',
    'enamel':'#8fc991', 'tableEdge':'#5a8c62', 'skirt':'#395b4c',
    'china':'#e9e9ec', 'foot':'#bcb6b6', 'silver':'#a5b4b6', 'handle':'#546975',
    'aqua':'#44e7c2', 'water':'#52c6a4', 'surface':'#6cf8eb', 'glint':'#a7fff4',
    'scarlet':'#d80931', 'stripe':'#e4d4dc', 'label':'#8b0827', 'cap':'#ed9445',
    'greens':'#41ad3a', 'lime':'#8ad94b', 'beans':'#34480b', 'beansLow':'#273708',
    'roast':'#4c3e39', 'crust':'#332829', 'bone':'#8a5a44',
}

def linear(text: str) -> tuple[float, ...]:
    """A drawn colour as Blender takes it."""
    parts = [int(text[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts)


def wound(loop: list) -> list:
    """A loop of (x, y) points, anticlockwise."""
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(loop, loop[1:] + loop[:1]))
    return list(loop) if area > 0 else list(reversed(loop))


def inset(loop: list, d: float) -> list:
    """An anticlockwise loop drawn in by d (out, if d is negative), its corners mitred."""
    out = []
    for i, p in enumerate(loop):
        a, b, c = Vector(loop[i - 1]), Vector(p), Vector(loop[(i + 1) % len(loop)])
        e, f = (b - a).normalized(), (c - b).normalized()
        n, m = Vector((-e.y, e.x)), Vector((-f.y, f.x))
        q = b + (n + m) * (d / max(0.35, 1 + n.dot(m)))
        out.append((q.x, q.y))
    return out


def rect(x0: float, y0: float, x1: float, y1: float, r: float = 0.0) -> list:
    """A rectangle, its corners rounded to r."""
    if r <= 0:
        return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    corners = [((x1 - r, y1 - r), 0), ((x0 + r, y1 - r), 1), ((x0 + r, y0 + r), 2), ((x1 - r, y0 + r), 3)]
    return wound([(x + r * math.cos((q + t) * math.pi / 2), y + r * math.sin((q + t) * math.pi / 2)) for (x, y), q in corners for t in (0, 0.5, 1)])


def flat(bm: bmesh.types.BMesh, loops: list, z: float) -> list:
    """The face between the loops (the first round the rest) at height z, looking along +z; gives each loop's corners."""
    rings = [[bm.verts.new((*p, z)) for p in loop] for loop in loops]
    edges = [bm.edges.new((a, b)) for ring in rings for a, b in zip(ring, ring[1:] + ring[:1])]
    if len(rings) == 1:
        bm.faces.new(rings[0])
    else:
        for g in bmesh.ops.triangle_fill(bm, edges=edges, use_beauty=True, use_dissolve=False, normal=(0, 0, 1))['geom']:
            if isinstance(g, bmesh.types.BMFace):
                g.normal_update()
                if g.normal.z < 0:
                    g.normal_flip()
    return rings


def bridge(bm: bmesh.types.BMesh, low: list, high: list) -> None:
    """The band between two loops of as many corners, low's left side out."""
    for i in range(len(low)):
        k = (i + 1) % len(low)
        bm.faces.new((low[i], low[k], high[k], high[i]))


def framed(outline: list, windows: list, depth: float = 0.035, bevel: float = 0.006, foot: float = 0.0) -> bmesh.types.BMesh:
    """A slab on z = foot, its top at depth, with windows cut through it, every top edge chamfered; no back."""
    bm = bmesh.new()
    loops = [wound(outline)] + [wound(w) for w in windows]
    signs = [1] + [-1] * len(windows)
    tops = flat(bm, [inset(loop, s * bevel) for loop, s in zip(loops, signs)], depth)
    for loop, s, top in zip(loops, signs, tops):
        mid = [bm.verts.new((*p, depth - bevel)) for p in loop]
        low = [bm.verts.new((*p, foot)) for p in loop]
        pairs = [(low, mid), (mid, top)] if s > 0 else [(mid, low), (top, mid)]
        for a, b in pairs:
            bridge(bm, a, b)
    bm.normal_update()
    return bm



kit.reset()
model = kit.Model('galley', {key: (linear(value), .8, 0.) for key, value in HEX.items()},
                  {'rays': 24, 'reach': .35, 'floor': 0.})
model.node('galley')
model.node('door_galley')
for i in range(4):
    model.node(f'seat_{i + 1}')

def put(mat, bm, node='galley', smooth=35):
    bm.normal_update()
    model.add(node, mat, bm, smooth)

def box(mat, at, size, bevel=.003, node='galley'):
    put(mat, kit.box(*size, at, bevel), node)

def line(mat, path, r, n=8, steps=2):
    put(mat, kit.tube(path, r, n, steps))

def round_rect(x0, y0, x1, y1, r, count=6):
    corners = [(x1-r,y1-r), (x0+r,y1-r), (x0+r,y0+r), (x1-r,y0+r)]
    return [(x+r*math.cos(a), y+r*math.sin(a)) for i,(x,y) in enumerate(corners)
            for j in range(count+1) for a in [(i+j/count)*math.pi/2]]

def band(material, rings, solid=False, node='galley'):
    """Skin successive profile rings. Use the original rings for mitred joints."""
    bm = bmesh.new()
    rows = [[bm.verts.new(p) for p in ring] for ring in rings]
    for a,b in zip(rows, rows[1:]):
        bridge(bm,a,b)
    if solid:
        bm.faces.new(rows[0][::-1])
        bm.faces.new(rows[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    put(material,bm,node)

def face(material, loop, node='galley'):
    bm = bmesh.new()
    bm.faces.new([bm.verts.new(p) for p in loop])
    put(material,bm,node)

# Frame 39 camera: eye (0,1.08,1.08) to (0,1.08,6.60), vertical FOV
# 18.924644 degrees at 1600x900. At the chosen height a back edge at
# pixel 700 implies a distance of 2700*(1.08-.80)/(700-450) = 3.024 m.
# Centres at pixels 477 and 1073 set the spacing of the two dishes.
# Window bay. The head falls to starboard, while the jambs stay vertical.
W, L, H = 2.85, 6.60, 2.80
SILL = .43
def head(x):
    return 1.706 + .119*x

def aperture(a,b,d=0):
    # The two raised outer lips share the 78 mm centre post.
    left = a-d if b < 0 else max(a-d,-.148)
    right = min(b+d,-.154) if b < 0 else b+d
    return [(x,y if y < 1 else y+head(x)-1.706)
            for x,y in round_rect(left,SILL-d,right,1.706+d,.042+d,11)]

def rear(loop,z):
    return [(x,y,z) for x,y in loop]

def surround(a,b):
    # Through reveal, stepped shadow, brown inner channel, ink and bevel.
    sections = [(0,L+.12), (0,L+.005), (.005,L-.009), (.037,L-.009),
                (.042,L-.015), (.043,L-.030), (.045,L-.035)]
    for mat,p,q in zip(('reveal','ink','gasket','ink','cream','rail'), sections, sections[1:]):
        # Wind the hole's inside toward the centre and the lip toward the diner.
        band(mat,[rear(aperture(a,b,d),z) for d,z in (p,q)])

windows = [(-.964,-.190),(-.112,2.46)]
for a,b in windows:
    surround(a,b)
outline = [(-1.063,.21),(2.60,.21),(2.60,head(2.60)+.104),(-1.063,head(-1.063)+.104)]
# Back wall continues below the rail. The frame is pierced all the way out.
put('rail',kit.move(kit.turn(framed([(-x,y) for x,y in outline],
                           [[(-x,y) for x,y in aperture(a,b,.041)] for a,b in windows],
                           .035,.0015,-.12),'y',180),0,0,L))
# Outside surface and the two narrow strokes of the centre post.
face_loops = [wound(outline)] + [wound(aperture(a,b)) for a,b in windows]
back = bmesh.new()
flat(back,face_loops,L+.12)
put('reveal',back)
# Thin catchlight along the near edge of each rounded channel.
for a,b in windows:
    band('cream',[rear(aperture(a,b,d),L-.010) for d in (.032,.035)])
for x,mat in [(-.18,'ink'),(-.167,'cream'),(-.150,'ink')]:
    box(mat,(x,1.014,L-.039),(.005,1.30,.010),0)
box('bay', (0,.105,L+.05),(2*W,.21,.12))
for a,b in [(-W,-1.063),(2.60,W)]:
    box('reveal',((a+b)/2,1.52,L+.055),(b-a,2.64,.13))
box('cream',(-1.099,.850,L-.012),(.070,1.70,.077),.005)
box('ink',(-1.060,.841,L-.044),(.007,1.684,.012),.001)
box('ink',(-1.137,.841,L-.044),(.007,1.684,.012),.001)
# Dark upper return sloping away from the pale upright.
face('gasket',rear([(-2.57,1.47),(-2.57,2.52),(-1.14,2.52),(-1.14,1.67)],L-.038))

# Soffit over the window and its large recessed two-part diffuser.
def canopy(x,d,h=0):
    return (x-.108*d,head(x)+.100+.33*d-h,L-.035-d)

def ceiling_panel(mat, bounds, height, r):
    loop = round_rect(*bounds,r)
    face(mat,[canopy(x,d,height) for x,d in reversed(wound(loop))])

def strip(mat, a,b,r):
    line(mat,[a,b],r,8,1)

ceiling_panel('bay',(-1.146,-.12,2.75,1.80),0,.012)
for h,radius,mat in [(.004,.002,'ink'),(.009,.003,'cream')]:
    strip(mat,canopy(-1.063,0,h),canopy(2.60,0,h),radius)
for pad,h,mat in [(.026,.007,'rail'),(.010,.009,'seam'),(.006,.010,'ink'),(0,.013,'lamp_mint'),(-.008,.014,'lamp_trim'),(-.014,.015,'lamp_mint')]:
    # The drawing tapers the rim. The outboard end sits closer to its edge.
    loop = round_rect(-.983-pad,.129-pad,2.28+pad,1.48+pad,.073+pad,14)
    face(mat,[canopy(x,d+.046*(x+.85),h) for x,d in reversed(loop)])
strip('lamp_split',canopy(-.194,.166,.0155),canopy(-.270,1.48,.0155),.0016)
strip('lamp_trim',canopy(-.190,.166,.0155),canopy(-.266,1.48,.0155),.0015)
# Cream return to the right of the bay
for x,mat in [(-1.063,'ink'),(-1.099,'cream'),(-1.135,'ink')]:
    strip(mat,canopy(x,0,.007),canopy(x,1.8,.007),.035 if mat=='cream' else .003)

# Mess table. A continuous rolled perimeter and two pedestal feet.
T = .80
def slab(mat,w,d,y,h,r):
    loop = round_rect(-w/2,3.21-d/2,w/2,3.21+d/2,r,9)
    band(mat,[[(x,v,z) for x,z in loop] for v in (y+h,y)],True)
slab('skirt',2.20,1.74,T-.095,.06,.17)
slab('tableEdge',2.26,1.80,T-.047,.045,.19)
slab('enamel',2.25,1.79,T-.011,.011,.19)
for x in (-.72,.72):
    put('seatEdge',kit.cylinder(.22,.045,(x,.0225,3.21),segments=36))
    put('seat',kit.cylinder(.095,.69,(x,.375,3.21),segments=32))
    foot_ring = [(.095,.045),(.118,.045),(.123,.049),(.123,.059),
                 (.117,.063),(.117,.069),(.122,.073),(.095,.073)]
    put('seatEdge',kit.move(kit.lathe(foot_ring,32,closed=True),x,0,3.21))

# Two shallow white dishes with graphite outlines and porcelain feet.
def spun(mat,x,z,profile,n=72,closed=False,depth=1.):
    shape = kit.lathe(profile,n,closed=closed)
    put(mat,kit.move(kit.scale(shape,1,1,depth),x,T,z))

def dish(x,z,r):
    spun('foot',x,z,[(0,0),(.54*r,0),(.632*r,.003),(.734*r,.013),(.953*r,.026),(.71*r,.018),(0,.014)],depth=1.12)
    spun('ink',x,z,[(.53*r,.0001),(.577*r,.0001),(.608*r,.002),(.578*r,.002)],closed=True,depth=1.12)
    spun('ink',x,z,[(.87*r,.023),(r+.001,.028),(r+.001,.030),(.87*r,.025)],closed=True)
    spun('china',x,z,[(0,.015),(.66*r,.015),(r,.030),(r,.034),(.98*r,.035),(.67*r,.022),(0,.022)])

dish(.322,3.785,.196)
dish(-.263,3.743,.170)

# Tapered tumblers, separate water, meniscus, bright rim and foot rings.
def tumbler(x,z,r,h):
    spun('aqua',x,z,[(0,0),(.693*r,0),(.747*r,.002),(.772*r,.006),(r,h-.002),(r,h),
                     (.957*r,h),(.73*r,.008),(0,.008)],48,depth=1.12)
    level = h*.765 if z < 3 else .065
    spun('water',x,z,[(0,.009),(.732*r,.009),(.855*r,level)],48,depth=1.12)
    spun('surface',x,z,[(.855*r,level),(.76*r,level+.0013),(0,level+.0005)],48,depth=1.12)
    for y,w in [(h,.975),(level,.855),(.008,.782)]:
        spun('glint',x,z,[(w*r-.0012,y-.0014),(w*r+.0012,y-.0014),(w*r+.0012,y+.0014),(w*r-.0012,y+.0014)],40,True,1.12)
    for angle in (-1.28,1.28):
        stroke=[]
        for y in (.008,level+.001):
            w = (.765+.210*y/h)*r
            stroke.append((x+w*math.sin(angle),T+y,z-1.12*w*math.cos(angle)))
        line('glint',stroke,.0014,10,1)

    # The lower reflection follows the glass foot back to the side strokes.
    arc=[]
    for j in range(25):
        a=(j/12-1)*1.28
        arc.append((x+.782*r*math.sin(a),T+.008,z-.876*r*math.cos(a)))
    line('glint',arc,.0014,8,1)

tumbler(.346,2.83,.0392,.1015)
tumbler(.052,3.36,.045,.116)
tumbler(-.486,3.36,.043,.106)

# Silverware, drawn in plan. The two spoon handles sweep up at the tip.
def spoon(x,z,dx,dz,mat):
    length = math.hypot(dx,dz)
    def point(t,w,y):
        return (x+t*dx-w*dz/length, T+y, z+t*dz+w*dx/length)
    sections = [(0,.003,.016),(.015,.008,.016),(.045,.012,.018),(.10,.014,.019),(.16,.014,.020),(.30,.011,.019),
                (.61,.007,.010),(.71,.006,.009),(.744,.008,.008),(.77,.014,.007),
                (.795,.018,.005),(.82,.021,.004),(.85,.023,.003),(.88,.024,.003),
                (.91,.0235,.004),(.94,.021,.006),(.96,.018,.008),(.98,.014,.011),
                (.99,.010,.012),(.996,.007,.014),(1,.005,.015)]
    # Sweep concave sections into a shallow bowl with a curled lip.
    def section(t,w,y):
        rise = max(0.,w-.009)*.36 if t>.70 else 0.
        cross = [(-1,1),(-.94,.61),(-.68,.28),(-.35,.07),(0,0),
                 (.35,.07),(.68,.28),(.94,.61),(1,1)]
        return [point(t,w*u,y+v*rise) for u,v in cross]+[
            point(t,w*u,y+.003+v*rise) for u,v in reversed(cross)]
    band(mat,[section(t,w,y) for t,w,y in sections],True)
    line('china',[point(t,-w*.67,y+.0036) for t,w,y in sections[:9]],.0012,8,1)
    line('ink',[point(t,-w,y+.001+max(0.,w-.009)*.36) for t,w,y in sections[8:]],.0012,8,1)
    line('gasket',[point(t,0,y) for t,w,y in sections],.0014,8,1)

spoon(.151,3.855,-.168,-.256,'handle')
spoon(-.021,3.80,-.109,-.281,'silver')
line('ink',[(-.36,.838,3.72),(-.399,.822,3.66),(-.403,.814,3.59),(-.435,.815,3.590)],.0041)
line('silver',[(-.36,.840,3.72),(-.399,.824,3.66),(-.403,.815,3.59),(-.435,.816,3.590)],.0040)
for j in range(4):
    x=-.406-.0087*j
    line('silver',[(x,.814,3.59),(x-.011,.820,3.606),(x-.030,.826,3.650)],.0023,10)

def mound(mat,at,radii,n=16,k=8):
    x,y,z = at
    rx,ry,rz = radii
    if y-ry >= T+.022-.00001:
        put(mat,kit.ball(1,at,n,k,radii),smooth=58)
        return
    # Truncate the food at the well of the dish. Only one ring touches it.
    theta = math.asin((T+.022-y)/ry)
    angles = [theta+(math.pi/2-theta)*i/k for i in range(k)]
    profile = [(0,T+.022-y)] + [(rx*math.cos(a),ry*math.sin(a)) for a in angles] + [(0,ry)]
    shape = kit.scale(kit.lathe(profile,n),1,1,rz/rx)
    put(mat,kit.move(shape,x,y,z),smooth=58)

# A red, striped, pull-tab tin on the first plate.
mound('scarlet',(.282,.826,3.85),(.098,.054,.076),48,12)
# Paint the bands directly along the surface of the domed tin.
def tin(u,a):
    k=math.sqrt(1-((u-.282)/.098)**2)
    return (u,.826+.0555*k*math.sin(a),3.85-.079*k*math.cos(a))

for x,w in [(.302,.002),(.224,.009),(.211,.002)]:
    stripe = []
    for i in range(19):
        a=.23+i*.14
        u=x-.016*math.cos(a)
        stripe.append([tin(u-w,a),tin(u+w,a)])
    # Give the stripe one continuous silhouette.
    bm=bmesh.new()
    pairs=[(bm.verts.new(a),bm.verts.new(b)) for a,b in stripe]
    for a,b in zip(pairs,pairs[1:]):
        bm.faces.new((a[0],b[0],b[1],a[1]))
    put('stripe',bm)
for x in (.232,.217,.209):
    line('crust',[tin(x-.016*math.cos(a),a) for a in (.25,.49,.72,.96,1.20,1.44)],.0013,7)
mound('label',(.266,.855,3.780),(.033,.016,.013),28,10)
line('crust',[(.294,.860,3.767),(.271,.871,3.773),(.240,.861,3.769),
              (.266,.846,3.763),(.294,.860,3.767)],.002,9,4)
for j in range(4):
    line('crust',[(.284-j*.006,.864,3.766),(.269-j*.006,.851+j*.002,3.764)],.0015,7)
mound('cap',(.346,.868,3.83),(.008,.005,.008),10,5)
# Roast and bone on the other dish.
mound('crust',(-.314,.824,3.80),(.094,.045,.072),32,12)
mound('roast',(-.281,.823,3.77),(.057,.047,.068),32,12)
mound('crust',(-.269,.850,3.698),(.010,.012,.006),12,6)
mound('bone',(-.269,.851,3.692),(.005,.007,.004),10,6)
for x,y in [(-.290,.867),(-.304,.868),(-.316,.866),(-.328,.865),(-.341,.865)]:
    mound('crust',(x,y,3.798),(.010,.0035,.012),12,5)
for x,y in [(-.267,.850),(-.274,.856),(-.266,.864)]:
    line('crust',[(x,y,3.695),(x-.009,y+.007,3.696),(x-.015,y+.004,3.696)],.002,6,2)

for x,z,d in [(.164,3.677,1),(-.113,3.737,-1)]:
    for i in range(5):
        a=x+i*.007*d
        line('beansLow' if i%2==0 else 'beans',
             [(a,.836,z+i*.015),(a+d*.038,.842+i*.002,z+.007+i*.014),
              (a+d*.077,.834,z+.014+i*.013),(a+d*.098,.838+i*.001,z+.022+i*.009)],.007,10)
# Forked green sprigs in front of the two main courses. Each is a cluster
# of stems growing out of a low bed, including the few loose leaves on the lip.
def garnish(cx,z,w,sprouts):
    mound('greens',(cx,.835,z),(w,.013,.054),24,7)
    for offset in (-.55,0,.45):
        mound('greens',(cx+w*offset,.842,z-.016),(.039,.012,.030),12,6)
    for i,(offset,h,bend) in enumerate(sprouts):
        x = cx+offset
        tip = (x+bend,.835+h,z-.015+.012*(i%3))
        line('greens',[(x,.833,z),(x+bend*.24,.836+h*.46,z-.01),tip],.006,8,3)
        mound('greens',tip,(.007,.006,.007),10,5)
        line('lime',[(x-.005,.836,z-.009),(x-.005,.837+h*.34,z-.016),
                     (tip[0]-.004,tip[1]+.002,tip[2]-.006)],.0015,5,2)
garnish(.349,3.674,.095,[(-.082,.015,-.011),(-.067,.027,-.018),(-.051,.046,-.002),
        (-.022,.032,.007),(.001,.019,0),(.019,.020,.002),(.046,.041,-.013),
        (.058,.024,.018),(.076,.035,.021),(.087,.014,.023)])
garnish(-.269,3.644,.110,[(-.092,.014,-.009),(-.069,.023,-.009),(-.048,.012,.012),
        (-.021,.018,-.012),(.010,.036,-.009),(.024,.014,.016),(.051,.020,0),
        (.072,.017,.004),(.089,.011,.024)])
# Secondary forks with bulbous ends and small pale caps.
for x,y,z,dx,dy in [(.424,.851,3.67,.010,.021),(.392,.847,3.68,-.010,.025),
                    (.332,.850,3.66,.009,.013),(.295,.859,3.69,.004,.016),
                    (-.266,.851,3.65,-.008,.020),(-.307,.845,3.65,.004,.011),
                    (-.194,.843,3.666,.012,.011)]:
    tip=(x+dx,y+dy,z+.004)
    line('greens',[(x,.84,z),(x,y,z),tip],.005,9)
    mound('greens',tip,(.006,.006,.006),10,5)
    line('lime',[(x,y,z-.005),(tip[0],tip[1],tip[2]-.005)],.0012,6)
for x,z in [(.488,3.79),(.44,3.705),(-.388,3.749)]:
    mound('greens',(x,.835,z),(.016,.006,.012),12,5)
for x,z in [(.356,3.60),(-.267,3.583)]:
    line('lime',[(x-.022,.839,z+.018),(x-.005,.838,z+.006),(x+.012,.850,z+.020),(x+.022,.836,z+.021)],.002,6)


# Only the rear bay above the tabletop is visible. Inferred beyond that crop:
# four swivel seats, a tiled deck, plain framed side bays and one sliding door.
for i,(x,z,way) in enumerate([(.36,4.40,1),(-.36,4.40,1),(.36,2.02,-1),(-.36,2.02,-1)]):
    name = f'seat_{i+1}'
    def chair(mat,bm):
        put(mat,kit.move(kit.turn(bm,'y',180 if way < 0 else 0),x,0,z),name)
    chair('seatEdge',kit.cylinder(.19,.038,(0,.019,0),segments=24))
    chair('seat',kit.cylinder(.072,.36,(0,.216,0),segments=16))
    chair('seatEdge',kit.box(.56,.112,.55,(0,.41,0),.024,2))
    chair('seatPad',kit.box(.544,.071,.499,(0,.477,-.022),.024,2))
    for mat,width,y,z0,depth in [('seatEdge',.56,.555,.252,.095),('seatPad',.496,.58,.204,.048)]:
        chair(mat,kit.turn(kit.box(width,.322 if mat=='seatEdge' else .220,depth,
                                   (0,y,z0),.023,1),'x',10,(0,.44,.24)))

# Deck, ceiling, paired strokes on seams. The bay drops to a raking lintel.
box('deck',(0,-.048,L/2),(2*W+.24,.096,L+.28),0)
box('rail',(0,H+.05,L/2),(2*W+.24,.1,L+.28),0)
for sign in (-1,1):
    box('seam',(sign*1.35,.001,L/2),(.016,.002,L),0)
    box('deckEdge',(sign*1.35+.013,.001,L/2),(.006,.002,L),0)
for z in (1.55,3.21,4.87):
    box('seam',(0,.001,z),(2*W,.002,.012),0)
    box('deckEdge',(0,.001,z+.011),(2*W,.002,.007),0)

def panel(mat,centre,across,up,w,h,depth,r=.065,node='galley'):
    loop = round_rect(-w/2,-h/2,w/2,h/2,r,4)
    u,v,c = Vector(across),Vector(up),Vector(centre)
    normal = u.cross(v)
    band(mat,[[c+u*x+v*y+normal*d for x,y in loop] for d in (0,depth)],True,node)

X,Y,Z = (1,0,0),(0,1,0),(0,0,1)
for side in (-1,1):
    box('bay',(side*(W+.06),H/2,L/2),(.12,H,L+.24),0)
    box('gasket',(side*(W-.035),.12,L/2),(.07,.24,L),.009)
    box('cream',(side*(W-.044),.238,L/2),(.07,.022,L),.004)
    for i in range(4):
        z = L*(i+.5)/4
        normal_z = (0,0,side)
        for m,delta,dep in [('seam',0,.012),('cream',.014,.017),('rail',.024,.022)]:
            panel(m,(side*W,1.42,z),normal_z,Y,1.50-2*delta,2.05-2*delta,dep,.083-delta)
        for y in (.55,2.29):
            for end in (-.605,.605):
                put('gasket',kit.ball(1,(side*(W-.022),y,z+end),8,4,(.008,.019,.019)))
    for z in (1.65,3.30,4.95):
        box('seam',(side*(W-.046),H/2,z),(.092,H,.108),.008)
        box('cream',(side*(W-.062),H/2,z),(.08,H,.086),.007)
        box('rail',(side*(W-.04),2.65,z-.825),(.10,.30,1.64),.01)
for z in (1.05,3.05):
    panel('gasket',(0,H,z),X,Z,3.70,1.44,.056,.14)
    panel('ink',(0,H-.055,z),X,Z,3.56,1.30,.02,.11)
    panel('lamp_mint',(0,H-.074,z),X,Z,3.50,1.24,.012,.09)
    box('lamp_split',(0,H-.087,z),(.012,.005,1.24),.001)

# A central 1.40 x 2.40 clear opening, slab travelling in the wall pocket.
for side in (-1,1):
    box('bay',(side*(W+.7)/2,H/2,-.07),(W-.70,H,.14),0)
    box('gasket',(side*.766,1.23,.035),(.132,2.46,.07),.007)
    box('cream',(side*.779,1.23,.071),(.082,2.46,.026),.005)
    for x in (1.36,2.32):
        panel('seam',(x*side,1.42,0),X,Y,.85,2.03,.017)
        panel('rail',(x*side,1.42,.016),X,Y,.826,2.006,.012)
    box('kick',(side*1.79,.125,.024),(1.92,.25,.048),.006)
box('bay',(0,2.60,-.07),(1.40,.40,.14),0)
box('gasket',(0,2.46,.032),(1.42,.12,.064))
box('cream',(0,2.467,.063),(1.48,.078,.035))
box('door',(0,1.2,-.048),(1.40,2.40,.09),.008,'door_galley')
panel('seatEdge',(0,1.28,-.004),X,Y,1.22,1.94,.012,.106,'door_galley')
panel('door',(0,1.28,.007),X,Y,1.19,1.91,.012,.098,'door_galley')
box('kick',(0,.202,.002),(1.2,.25,.036),.008,'door_galley')
box('gasket',(-1.037,1.28,.046),(.172,.354,.060),.014)
box('silver',(-1.037,1.28,.077),(.14,.32,.009),.004)
for y in (1.18,1.28,1.38):
    put('lamp_mint' if y>1.30 else 'label',kit.cylinder(.031,.013,(-1.038,y,.086),'z',16,.002))

for x in (-1.895, 2.69):
    box('seam',(x,1.25,L-.042),(.012,2.05,.008),.001)
    box('rail',(x+.011,1.25,L-.042),(.008,2.05,.009),.001)
# Fill the space above the window. Join the sloping light to the high deckhead.
face('bay',rear([(x,v) for x,v in [(-1.063,head(-1.063)+.095),
     (-1.063,H),(2.60,H),(2.60,head(2.60)+.095)]],L))
face('rail',rear([(-1.063,head(-1.063)+.103),(2.60,head(2.60)+.103),
                  (2.60,H),(-1.063,H)],L+.12))
corner_a = canopy(-1.146,1.80)
corner_b = canopy(2.75,1.80)
face('rail',[corner_a,(corner_a[0],H,corner_a[2]),(corner_b[0],H,corner_b[2]),corner_b])
for x in (-1.146,2.75):
    a,b = canopy(x,0),canopy(x,1.80)
    loop = [a,b,(b[0],H,b[2]),(a[0],H,a[2])]
    face('rail',loop[::-1] if x<0 else loop)
box('kick',(0,.162,L-.018),(2*W,.196,.04),.007)


counts = model.finish()
print('TRIS',sum(counts.values()),'of',BUDGET,counts)
for ob in model.made.values():
    for each in ob.data.color_attributes['shade'].data:
        s = min(1.,.70+.30*(each.color[0]-.3)/.7)
        each.color = (s,s,s,1.)
# One gentle colour ramp across the green enamel, sampled at the back and front.
mesh = model.made['galley'].data
for poly in mesh.polygons:
    if mesh.materials[poly.material_index].name == 'enamel':
        for i in poly.loop_indices:
            z = -mesh.vertices[mesh.loops[i].vertex_index].co.y
            factor = min(1., max(.62, 1.-(z-2.40)*.235))
            shade = mesh.color_attributes['shade'].data[i]
            shade.color = tuple(c*factor for c in shade.color[:3]) + (1.,)
# An empty window. Only the three tapered beakers use a translucent material.
glass = model.mats['aqua']
glass.surface_render_method = 'BLENDED'
next(n for n in glass.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Alpha'].default_value = .23
# Standard build writes only this room. Preview runs remain in memory.
if sum(counts.values()) > BUDGET:
    raise ValueError('Room over triangle budget')
for obj in model.made.values():
    data = obj.data
    data.calc_loop_triangles()
    minimum = min(tri.area for tri in data.loop_triangles)
    print('CHECK',obj.name,len(data.loop_triangles),minimum)
    if minimum < 1e-10 or data.validate(verbose=True):
        raise ValueError('Invalid mesh: '+obj.name)
if '--preview-only' not in sys.argv:
    model.write(OUT)

