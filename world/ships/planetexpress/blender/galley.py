"""Planet Express galley, after frame 39. Build with Blender in factory startup.
Game metres, door at the origin, camera looks along +Z. Screen right is -X.
The framing, table top and place settings are measured in shot. The deck, side
bays, door, supports, seating, window bottoms and bay returns are inferred.
"""
import math
import os
import sys

import bmesh
import bpy
import numpy as np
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
    'ink':'#191711', 'gasket':'#685e4e', 'rail':'#7b6f59', 'liner':'#7b6f59', 'bay':'#85775f',
    'reveal':'#88735a', 'cream':'#e9cea9', 'seam':'#44392c',
    'lamp_mint':'#7dfaba', 'lamp_trim':'#abffd8', 'lamp_split':'#529f8a',
    'deck':'#583136', 'deckEdge':'#815556', 'door':'#405256', 'kick':'#4f8285',
    'seat':'#354b50', 'seatEdge':'#202f36', 'seatPad':'#51716e',
    'enamel':'#88ca89', 'tableEdge':'#5a8c62', 'skirt':'#395b4c',
    'china':'#f4f4f7', 'foot':'#bcb6b6', 'silver':'#b8c9cb', 'handle':'#7195a2',
    'aqua':'#63ffd0', 'water':'#54d4b0', 'surface':'#6cf8eb', 'glint':'#98fddd',
    'scarlet':'#d80931', 'stripe':'#e4d4dc', 'label':'#ac243a', 'cap':'#ed9445',
    'greens':'#44ba42', 'lime':'#a6e56b', 'beans':'#3f5210', 'beansLow':'#2e3c09',
    'roast':'#51423e', 'crust':'#392d2e', 'bone':'#8a5a44',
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

def painted_part(mat,bm,marks,smooth=35):
    """Assign ink to existing faces rather than stacking separate decals."""
    put(mat,bm,smooth=smooth)
    mesh = model.nodes['galley']['pieces'][-1].data
    for mark in marks:
        mesh.materials.append(model.mats[mark])

def line(mat, path, r, n=8, steps=2):
    if mat=='greens' and r<=.0054:
        n = 6
    tube = kit.tube(path,r,n,steps)
    if mat in ('greens','beans') and r>.002:
        tube.normal_update()
        for f in tube.faces:
            if f.normal.z < -.86 and f.normal.y > -.15:
                f.material_index = 1
        painted_part(mat,tube,['lime' if mat=='greens' else 'beansLow'],80)
    else:
        put(mat,tube,smooth=80)

def round_rect(x0, y0, x1, y1, r, count=6):
    corners = [(x1-r,y1-r), (x0+r,y1-r), (x0+r,y0+r), (x1-r,y0+r)]
    return [(x+r*math.cos(a), y+r*math.sin(a)) for i,(x,y) in enumerate(corners)
            for j in range(count+1) for a in [(i+j/count)*math.pi/2]]

def band(material, rings, solid=False, node='galley'):
    """Skin successive profile rings. Use the original rings for mitred joints."""
    if any(len(section) != len(rings[0]) for section in rings):
        raise ValueError('Mismatched profile rings for ' + material)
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

# Frame 39 camera: eye (0,0.991538,1.08) to (0,0.991538,6.60), vertical FOV
# 18.924644 degrees at 1600x900. At the chosen height a back edge at
# pixel 700 implies a distance of 2700*(.991538-.76)/(700-493.27) = 3.024 m.
# Centres at pixels 477 and 1073 set the spacing of the two dishes.
# Window bay. The head falls to starboard, while the jambs stay vertical.
W, L, H = 2.85, 6.60, 2.80
SILL = .43
def head(x):
    return 1.706 + .119*x

def aperture(a,b,d=0,trim=False):
    # The two raised outer lips share the 78 mm centre post.
    left = a-d if b < 0 or trim else max(a-d,-.148)
    right = min(b+d,-.154) if b < 0 and not trim else b+d
    return [(x,y if y < 1 else y+head(x)-1.706)
            for x,y in round_rect(left,SILL-d,right,1.706+d,.042+d,11)]

def rear(loop,z):
    return [(x,y,z) for x,y in loop]

def lip(a,b,d):
    # Mitre the outer channel into the cream upright. At d=0 this
    # is exactly the original clear hole through the wall.
    ring = aperture(a,b,d)
    if a >= -.9 or not d:
        return ring
    adjust = .002*min(1.,d/.032)
    return [(x+adjust*max(0.,1.-(x-a-d)/.17),y) for x,y in ring]

def trim_loop(a,b,d):
    # Narrow the trim at the shared post without flattening adjacent rings.
    return [(x+.42*(d-.030)*max(0.,1.-abs(x+.151)/.16)*(1 if b>0 else -1),y)
            for x,y in aperture(a,b,d,trim=True)]

def surround(a,b):
    # Through reveal, stepped shadow, brown inner channel, ink and bevel.
    sections = [(0,L+.12), (0,L+.005), (.002,L-.009), (.037,L-.009),
                (.043,L-.015), (.044,L-.030), (.045,L-.035)]
    for mat,p,q in zip(('gasket','gasket','gasket','gasket','gasket','gasket'), sections, sections[1:]):
        # Wind the hole's inside toward the centre and the lip toward the diner.
        band(mat,[rear(lip(a,b,d),z) for d,z in (p,q)])

windows = [(-.964,-.190),(-.112,2.46)]
for a,b in windows:
    surround(a,b)
    # Raised dark seam on the sloping head and outer upright, with a
    # narrower light stroke immediately outside the seam.
    band('ink',[rear(trim_loop(a,b,.043),z) for z in (L-.034,L-.038)])
    for mat,start,end in [('ink',.043,.047),('cream',.047,.051)]:
        band(mat,[rear(trim_loop(a,b,d),L-.038) for d in (start,end)])
    band('rail',[rear(trim_loop(a,b,.051),z) for z in (L-.038,L-.034)])

outline = [(-1.063,.21),(2.60,.21),(2.60,head(2.60)+.104),(-1.063,head(-1.063)+.104)]
# Back wall continues below the rail. The frame is pierced all the way out.
put('rail',kit.move(kit.turn(framed([(-x,y) for x,y in outline],
                           [[(-x,y) for x,y in lip(a,b,.041)] for a,b in windows],
                           .035,.0015,-.12),'y',180),0,0,L))
# Outside surface and the two narrow strokes of the centre post.
face_loops = [wound(outline)] + [wound(aperture(a,b)) for a,b in windows]
back = bmesh.new()
flat(back,face_loops,L+.12)
put('reveal',back)

for x,mat in [(-.18,'ink'),(-.167,'cream'),(-.150,'ink')]:
    box(mat,(x,1.014,L-.039),(.005,1.30,.010),.001)
box('bay', (0,.105,L+.05),(2*W,.21,.12))
for a,b in [(-W,-1.063),(2.60,W)]:
    box('reveal',((a+b)/2,1.52,L+.055),(b-a,2.64,.13))
box('cream',(-1.098,.836,L-.012),(.070,1.672,.077),.001)
box('ink',(-1.062,.837,L-.044),(.006,1.674,.012),.001)
box('ink',(-1.132,.834,L-.044),(.006,1.668,.012),.001)
# Dark upper return sloping away from the pale upright.
face('gasket',rear([(-2.57,1.49),(-2.57,2.52),(-1.14,2.52),(-1.14,1.674)],L-.038))

# Soffit over the window and its large recessed two-part diffuser.
def canopy(x,d,h=0):
    return (x-.108*d,head(x)+.100+.33*d-h,L-.035-d)

def ceiling_panel(mat, bounds, height, r):
    loop = round_rect(*bounds,r)
    face(mat,[canopy(x,d,height) for x,d in reversed(wound(loop))])

def strip(mat, a,b,r):
    line(mat,[a,b],r,8,1)

ceiling_panel('bay',(-1.146,-.12,2.75,1.80),0,.012)
for h,radius,mat in [(.0015,.0026,'ink'),(.0016,.003,'cream')]:
    strip(mat,canopy(-1.063,.005 if mat=='cream' else 0,h),canopy(2.60,.005 if mat=='cream' else 0,h),radius)
def light_ring(pad,h):
    loop = round_rect(-.984-pad,.130-pad,2.28+pad,1.48+pad,.066+pad,8)
    return [canopy(x,d+.046*(x+.85)+.004,h) for x,d in reversed(loop)]

# Stepped lens and gasket share each profile edge right into the housing.
prev = light_ring(.014,0)
for pad,h,mat in [(.014,.00544,'rail'),(.0035,.00844,'rail'),
                  (0,.01144,'ink'),(-.004,.01244,'lamp_mint'),(-.010,.01344,'lamp_trim')]:
    loop = light_ring(pad,h)
    band(mat,[prev,loop])
    prev = loop
face('lamp_mint',prev)
for x,mat,r in [(-.199,'lamp_split',.0016),(-.195,'lamp_trim',.0015)]:
    strip(mat,canopy(x,.156,.014),canopy(x-.078,1.48,.014),r)
# Mitred edge of the return. The cream face meets the two upright strokes.
def return_point(x,d):
    return (x-.059*d,head(x)+.096+.326*d,L-.054-d)
def edge(x,d):
    u,y,z=return_point(x,d)
    return (u,y-.009,z)

# Carry the underside of the return between its two ink rails.
band('cream',[[edge(-1.133,d),edge(-1.061,d),
               return_point(-1.061,d),return_point(-1.133,d)]
              for d in (0,1.80)],True)
for x in (-1.133,-1.061):
    strip('ink',edge(x,0),edge(x,1.80),.002)

# Mess table. A continuous rolled perimeter and two pedestal feet.
T = .76
def slab(mat,w,d,y,h,r):
    loop = round_rect(-w/2,3.21-d/2,w/2,3.21+d/2,r,12)
    if mat=='enamel':
        rim = round_rect(-w/2+.004,3.21-d/2+.004,w/2-.004,3.21+d/2-.004,r-.004,12)
        band(mat,[[(x,v,z) for x,z in path] for path,v in
                  [(rim,y+h),(loop,y+h-.004),(loop,y)]],True)
    else:
        band(mat,[[(x,v,z) for x,z in loop] for v in (y+h,y)],True)
slab('skirt',2.20,1.74,T-.095,.06,.17)
slab('tableEdge',2.26,1.80,T-.047,.045,.19)
slab('enamel',2.25,1.79,T-.011,.011,.19)
for x in (-.72,.72):
    shoe = [(.22,0),(.22,.035),(.216,.043),(.211,.045),(.118,.045)]
    put('seatEdge',kit.move(kit.lathe(shoe,24),x,0,3.21))
    put('seat',kit.move(kit.lathe([(.095,.045),(.095,.665)],24),x,0,3.21))
    flange = [(.095,.579),(.105,.579),(.113,.587),(.113,.614),
              (.164,.652),(.168,.665)]
    put('seatEdge',kit.move(kit.lathe(flange,24),x,0,3.21))
    foot_ring = [(.118,.045),(.123,.049),(.123,.059),
                 (.117,.063),(.117,.069),(.122,.073),(.095,.073)]
    put('seatEdge',kit.move(kit.lathe(foot_ring,24),x,0,3.21))

# Two shallow white dishes with graphite outlines and porcelain feet.
DRAWN_TOP = .80
setting_start = len(model.nodes['galley']['pieces'])
def spun(mat,x,z,profile,n=36,closed=False,depth=1.):
    shape = kit.lathe(profile,n,closed=closed)
    put(mat,kit.move(kit.scale(shape,1,1,depth),x,DRAWN_TOP,z))

def dish(x,z,r):
    base = kit.lathe([(0,0),(.54*r,0),(.632*r,.003),(.734*r,.013),(.953*r,.026),(.71*r,.018),(0,.015)],32)
    for f in base.faces:
        if .001 < f.calc_center_median().y < .002:
            f.material_index = 1
    painted_part('foot',kit.move(kit.scale(base,1,1,1.03),x,DRAWN_TOP,z),['ink'])
    spun('ink',x,z,[(.87*r,.023),(r+.001,.028),(r+.001,.030),(.993*r,.030)])
    spun('china',x,z,[(0,.015),(.66*r,.015),(r,.030),(r,.034),(.98*r,.035),(.67*r,.022),(0,.022)])

dish(.322,3.785,.196)
dish(-.263,3.743,.170)

# Tapered tumblers, separate water, meniscus, bright rim and foot rings.
def tumbler(x,z,r,h):
    # A single turned surface runs from the foot over the rolled lip
    # and down the bore. Paint the glints into the profile itself.
    tilt = -.034 if x < 0 else -.011 if z > 3 else .031
    level = .077 if z < 3 else .069
    foot = .003 if z<3 else .0032
    samples = 44
    def radius(y):
        return .763*r+.237*r*(y-.003)/(h-.003)
    roll = .00155
    profile = [(0,0),(.716*r,0),(.747*r,.0009),(.763*r,.0021),
               (radius(foot),foot),(radius(foot+.0026),foot+.0026)]
    for j in range(7):
        a = math.pi*j/6
        profile.append((r-roll+roll*math.cos(a),h-roll+roll*math.sin(a)))
    profile.extend([(.737*r,.006),(0,.006)])
    wall = kit.lathe(profile,samples)
    for v in wall.verts:
        v.co.y += tilt*v.co.x*max(0.,(v.co.y-level)/(h-level))
    # Keep the curved mint bead continuous around the mouth. The
    # vertical strokes share the wall vertices, including the rolled foot.
    wall.normal_update()
    for f in wall.faces:
        c = f.calc_center_median()
        angle = abs(math.atan2(c.x,-c.z))
        height = c.y-tilt*c.x*max(0.,(c.y-level)/(h-level+tilt*c.x))
        if height>h-.0013 or (height<h-.002 and height>foot-.0001 and (
                1.27<angle<1.75 or (angle<1.54 and foot<height<foot+.0026))):
            f.material_index = 1
    painted_part('aqua',kit.move(wall,x,DRAWN_TOP,z),['glint'],55)

    # Seat a closed fill on the inside floor. Leave a quarter millimetre
    # between the sloping surfaces so the glass stays clear at grazing angles.
    wet = .737*r+(r-2*roll-.737*r)*(level-.006)/(h-roll-.006)
    liquid = kit.lathe([(0,.006),(.737*r-.00025,.006),(wet-.00025,level),
                        (wet-.001,level+.0013),(0,level+.0005)],samples)
    for f in liquid.faces:
        c = f.calc_center_median()
        if c.y>level:
            f.material_index = 2 if c.y<level+.00078 and f.normal.y<.90 else 1
    painted_part('water',kit.move(liquid,x,DRAWN_TOP,z),['surface','glint'],55)

tumbler(.313,2.663,.0346,.0987)
tumbler(.046,3.219,.0432,.1151)
tumbler(-.455,3.219,.0366,.10795)

# Silverware, drawn in plan. The two spoon handles sweep up at the tip.
def spoon(x,z,dx,dz,mat):
    length = math.hypot(dx,dz)
    def point(t,w,y):
        return (x+t*dx-w*dz/length, DRAWN_TOP+y-.003, z+t*dz+w*dx/length)
    sections = [(0,.003,.016),(.015,.008,.016),(.045,.012,.018),(.10,.014,.019),(.16,.014,.020),(.30,.011,.019),
                (.61,.007,.010),(.71,.006,.007),(.744,.007,.005),(.77,.012,.004),
                (.795,.016,.004),(.82,.020,.004),(.85,.022,.003),(.88,.023,.003),
                (.91,.0235,.005),(.94,.022,.006),(.96,.019,.008),(.98,.014,.014),
                (.99,.010,.014),(.996,.007,.016),(1,.003,.016)]
    # Sweep concave sections into a shallow bowl with a curled lip.
    def section(t,w,y):
        rise = max(0.,w-.009)*.22 if t>.70 else 0.
        cross = [(-1,1),(-.91,.50),(-.56,.15),(0,0),
                 (.56,.15),(.91,.50),(1,1)]
        return [point(t,w*u,y+v*rise) for u,v in cross]+[
            point(t,w*u,y+.003+v*rise) for u,v in reversed(cross)]
    # Use actual sections for the pale stroke and ink return so the
    # decoration stays on the handle even from the reverse side.
    rows = [section(t,w,y) for t,w,y in sections]
    bm = bmesh.new()
    loops = [[bm.verts.new(p) for p in row] for row in rows]
    for index,(a,b) in enumerate(zip(loops,loops[1:])):
        for j in range(len(a)):
            k = (j+1)%len(a)
            f = bm.faces.new((a[j],b[j],b[k],a[k]))
            f.material_index = 1 if j==6 else 2 if j==11 and index<8 else 0
    # Bridge opposing edges at each end to avoid zero-area ears on the flat handle.
    for cap in [loops[0],loops[-1]]:
        for j in range(6):
            bm.faces.new((cap[j],cap[j+1],cap[-2-j],cap[-1-j]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    painted_part(mat,bm,['ink','china'])
spoon(.103,3.855,-.121,-.249,'handle')
spoon(-.022,3.80,-.113,-.287,'silver')
# The fork handle ducks under the plate. A single swept shoulder
# flares into the four tines and turns up from the enamel.
line('silver',[(-.466,.80432,3.726),(-.436,.80432,3.682),(-.414,.809,3.644),
               (-.406,.817,3.626),(-.406,.820,3.613)],.004,8)
fork = [(-.394,.826,3.618),(-.404,.819,3.612),(-.421,.817,3.609),
        (-.441,.816,3.610),(-.444,.813,3.597),(-.404,.811,3.596)]
band('silver',[fork,[(x,y+.003,z) for x,y,z in fork]],True)


for j in range(4):
    x=-.414-.0064*j
    # A flattened root tapers as it curls upward into a rounded point.
    tip=x-.0298+.00230*j
    tines=[]
    for u,y,z,r in [(x,.812,3.601,.0022),(x-.010,.815,3.612,.00185),
                    (tip+.004,.823,3.627,.00138),(tip,.827,3.631,.00096)]:
        tines.append([(u+r*math.cos(a)-.55*r*math.sin(a),y+r*math.sin(a),z-.78*r*math.sin(a))
                      for a in (i*math.pi/4 for i in range(8))])
    tine = bmesh.new()
    rows = [[tine.verts.new(p) for p in loop] for loop in tines]
    for a,b in zip(rows,rows[1:]):
        bridge(tine,a,b)
    tine.faces.new(rows[0][::-1])
    tine.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(tine,faces=tine.faces)
    for f in tine.faces:
        if f.normal.y<-.73:
            f.material_index = 1
    painted_part('silver',tine,['ink'],70)

def mound(mat,at,radii,n=16,k=8):
    x,y,z = at
    rx,ry,rz = radii
    if mat=='greens':
        # Two lobes taper back to the stalk. Turn the continuous
        # 24-point silhouette towards the diner at the near rim.
        if max(rx,ry,rz)<.008:
            lobe = kit.lathe([(0,-rz),(rx,0),(0,rz)],24)
            kit.turn(kit.scale(lobe,1,1,ry/rx),'x',90)
            put(mat,kit.move(lobe,x,y,z),smooth=118)
            return
        k = min(k,3)
        n = min(n,8)
    if y-ry >= DRAWN_TOP+.022-.00001:
        put(mat,kit.ball(1,at,n,k,radii),smooth=58)
        return
    # Truncate the food at the well of the dish. Only one ring touches it.
    theta = math.asin((DRAWN_TOP+.022-y)/ry)
    angles = [theta+(math.pi/2-theta)*i/k for i in range(k)]
    profile = [(0,DRAWN_TOP+.022-y)] + [(rx*math.cos(a),ry*math.sin(a)) for a in angles] + [(0,ry)]
    shape = kit.scale(kit.lathe(profile,n),1,1,rz/rx)
    put(mat,kit.move(shape,x,y,z),smooth=58)

# A red, striped, pull-tab tin on the first plate.
mound('scarlet',(.280,.826,3.85),(.095,.054,.076),32,8)
# Paint the bands directly along the surface of the domed tin.
def tin(u,a):
    k=math.sqrt(1-((u-.280)/.095)**2)
    return (u,.826+.0548*k*math.sin(a),3.85-.0771*k*math.cos(a))

for x,w in [(.300,.002),(.236,.0066),(.226,.0013)]:
    stripe = []
    for i in range(16):
        a=.23+i*.155
        u=x-.012*math.cos(a)
        stripe.append([tin(u-w,a),tin(u+w,a)])
    # Give the stripe one continuous silhouette.
    bm=bmesh.new()
    pairs=[(bm.verts.new(a),bm.verts.new(b)) for a,b in stripe]
    for a,b in zip(pairs,pairs[1:]):
        bm.faces.new((a[0],b[0],b[1],a[1]))
    put('stripe',bm)
for x in (.246,.235,.226):
    line('ink',[tin(x-.012*math.cos(a),a) for a in (.25,.49,.72,.96,1.20,1.44)],.00104,7,1)
mound('label',(.267,.856,3.785),(.028,.016,.018),24,6)
# Fit the ink to the red face. A stroke centred on a chord of the
# ellipsoid stays embedded as the player looks across it from either side.
def label_point(u,v):
    k = math.sqrt(max(0., 1.-((u-.267)/.028)**2-((v-.856)/.016)**2))
    return (u,v,3.785-.018*k)

line('ink',[label_point(.267+.0274*math.cos(a),.856+.0156*math.sin(a))
            for a in (i*math.pi/12 for i in range(25))],.00105,7,1)
for j in range(4):
    u = .267+(.0135-.009*j)
    line('ink',[label_point(u+t*.006,.856+t*.009) for t in (-1.,-.5,0.,.5,1.)], .00115,7,1)
mound('label',(.345,.856,3.820),(.009,.008,.012),24,4)
mound('cap',(.348,.861,3.814),(.007,.003,.008),24,4)
# Roast and bone on the other dish.
mound('crust',(-.313,.824,3.80),(.092,.042,.072),24,7)
mound('roast',(-.284,.823,3.77),(.054,.044,.068),24,7)
mound('crust',(-.278,.850,3.708),(.010,.012,.006),24,4)
mound('bone',(-.278,.851,3.702),(.005,.007,.004),24,4)
for x,y in [(-.290,.866),(-.304,.868),(-.316,.864),(-.328,.867),(-.341,.864)]:
    mound('crust',(x,y,3.798),(.011,.005,.012),10,5)
# Short dark curls lie on the cut face of the roast.
for y in (.843,.849,.855):
    path = []
    for x,d in [(-.264,0),(-.271,.003),(-.279,.001)]:
        span = 1-((x+.284)/.054)**2-((y+d-.823)/.044)**2
        path.append((x,y+d,3.77-.068*math.sqrt(span)))
    line('crust',path,.002,7,2)

# Bundles of curved beans. Higher strands peel away at the cut ends.
for x,z in [(.212,3.681),(-.154,3.773)]:
    mound('beansLow',(x,.828,z),(.051,.010,.029),14,5)
for i in range(5):
    mat = 'beansLow' if i%2==0 else 'beans'
    z = 3.624 + i*.014
    line(mat,[(.165,.831+i*.001,z+.028),(.185,.844+i*.001,z+.020),
              (.206,.841+i*.001,z+.018),(.244,.832+i*.002,z+.010),
              (.298,.828+i*.001,z+.009)],.0058,8,2)
    z = 3.729 + i*.014
    line(mat,[(-.110,.843+i*.001,z+.002),(-.123,.846+i*.001,z+.007),
              (-.143,.835+i*.002,z+.011),(-.175,.843+i*.001,z+.013),
              (-.205,.832+i*.001,z+.025)],.0056,8,2)

# Sprigs on the front slopes of the dishes. The measured tips define
# the fan of stems. Depth varies with distance from the dish centre.
def sprig(u,v,z,ends):
    def at(px,py,depth):
        return ((800-px)*depth/2700,1.08+(450-py)*depth/2700,1.08+depth)
    start = len(model.nodes['galley']['pieces'])
    root=at(u,v,z-1.08)
    root=(root[0],max(.839,root[1]),z)
    mound('greens',root,(.013,.012,.016),9,5)
    for i,(px,py) in enumerate(ends):
        depth=z-1.08+.004*i
        tip=at(px,py,depth)
        mid=at(.58*u+.42*px, v*.56+py*.44-1, depth-.002)
        # Keep short tips clear of the near rim, with a hook at the end.
        curl = min(4.5, math.hypot(u-px,v-py)*.16)
        bend=at(.26*u+.74*px, v*.26+py*.74-curl, depth+.0005)
        line('greens',[root,mid,bend,tip],.0049,7,1)
        mound('greens',tip,(.0056,.0060,.0054),24,3)
    # Seat this fan as one piece. Moving each stalk to the plate separately
    # would disconnect the curled tips from the stems.
    for obj in model.nodes['galley']['pieces'][start:]:
        obj['sprig'] = True


for x,z,w in [(.360,3.635,.086),(.268,3.625,.030)]:
    mound('greens',(x,.835,z),(w,.014,.037),16,5)
    for i in range(6):
        mound('greens',(x+w*(i-2.5)*.33,.836+.001*(i%2),z-.013),(.017,.008,.025),9,4)
for u,v,z,ends in [
    (357,697,3.689,[(340,662),(359,676),(380,665)]),
    (350,707,3.666,[(306,691),(335,695),(328,687),(339,689)]),
    (397,705,3.638,[(393,690),(412,703),(424,694)]),
    (446,706,3.644,[(432,670),(467,680),(491,659)]),
    (474,693,3.645,[(471,675),(482,678),(451,685)]),
    (467,708,3.647,[(494,696),(509,688),(482,709)]),
    (1013,713,3.639,[(991,695),(1011,697),(1028,690)]),
    (983,709,3.673,[(957,702),(972,705),(988,700)]),
    (1052,712,3.626,[(1070,687),(1075,681),(1073,700)]),
    (1092,714,3.616,[(1081,693),(1104,697),(1112,693)]),
    (1133,717,3.611,[(1107,704),(1131,706),(1142,698)]),
    (1166,718,3.610,[(1167,701),(1177,707),(1185,706),(1200,710)])]:
    sprig(u,v,z,ends)
# A drooping branch follows the near lip and comes up under the bone.
line('greens',[(-.203,.84,3.658),(-.211,.830,3.623),(-.229,.829,3.601),
               (-.244,.833,3.596),(-.250,.845,3.612)],.0067,9,3)

# Smaller forks in the garnish break up the long edge against the roast.
for path in [
    [(-.264,.836,3.602),(-.262,.849,3.601),(-.254,.854,3.604)],
    [(-.264,.843,3.600),(-.269,.850,3.601),(-.274,.859,3.605)],
    [(-.324,.836,3.597),(-.320,.849,3.601),(-.326,.855,3.604)],
    [(.376,.838,3.607),(.371,.851,3.606),(.372,.858,3.606)],
]:
    line('greens',path,.004,7,2)


# A fan of broad leaves links the scalloped edge to the centre of the dish.
# The overlapping ends sit in the well and the raised lobes fold over the lip.
for cx,cz,radius in [(.322,3.785,.196),(-.263,3.743,.170)]:
    for i in range(7):
        a = (i-3)*.195
        x = cx+radius*.846*math.sin(a)
        z = cz-radius*.80*math.cos(a)
        mound('greens',(x,.834+.0015*(i%2),z),(.030,.013,.033),8,3)
        if i%2==0:
            mound('greens',(x,.826,z+.033),(.027,.007,.026),8,3)
# Underside clumps join the sprigs as they spill across the china.
for x,y,z,w in [(.357,.834,3.602,.038),(.326,.835,3.602,.028),
                (-.246,.831,3.589,.036),(-.338,.832,3.607,.027),
                (-.266,.833,3.594,.022),(-.297,.834,3.592,.017),
                (.422,.837,3.645,.023)]:
    mound('greens',(x,y,z),(w,.011,.019),13,4)

# Connected bunches at the rolled edges. The stems hang over the
# slope of each plate and turn back in to meet the sprigs above.
for cluster in [
    [(.435,.838,3.667),(.387,.837,3.612),(.341,.839,3.587),
     (.312,.838,3.590),(.289,.839,3.620)],
    [(-.207,.834,3.653),(-.224,.830,3.607),(-.260,.827,3.594),
     (-.286,.828,3.586),(-.295,.836,3.601)],
    [(-.307,.840,3.620),(-.325,.828,3.610),(-.339,.828,3.619),
     (-.352,.835,3.635),(-.367,.841,3.655)]]:
    line('greens',cluster,.0061,8,3)

# Low curled leaves across the rim. A few jut over the bevel.
for u,v,z0 in [(373,706,3.602),(395,709,3.600),(450,703,3.6),
               (493,682,3.646),(476,670,3.646),(1135,714,3.594),(1175,717,3.6),
               (315,688,3.788),(336,692,3.72),(352,683,3.73),(376,690,3.71),
               (414,695,3.699),(459,676,3.715),(431,695,3.66),(494,699,3.659),
               (969,704,3.715),(1031,709,3.65),(1065,701,3.663),(1090,709,3.635),
               (1105,715,3.595),(1130,716,3.601),(1167,715,3.634),(1182,711,3.647)]:
    if u>910:
        z0 -= .008
    x=(800-u)*(z0-1.08)/2700
    y=max(.839,1.08+(450-v)*(z0-1.08)/2700)
    # Set the loose curls on the china or on the bed beneath them.
    y = min(y,.844)
    mound('greens',(x,y,z0),(.009,.009,.012),9,4)


for x,z in [(.484,3.788),(.44,3.705),(-.365,3.661)]:
    mound('greens',(x,.835,z),(.016,.013,.012),10,5)


# The drawing gives vertical offsets relative to an 800 mm table. Preserve
# these at each setting's centre after lowering the surface by 40 mm.
for piece in model.nodes['galley']['pieces'][setting_start:]:
    verts = piece.data.vertices
    pigment = piece.data.materials[0].name
    if pigment in ('greens','beansLow') and not piece.get('sprig'):
        # Tuck each clipping against its own dish, including the pitched
        # bit of china between the well and the rolled edge.
        def bed(v):
            x,_,z = v.co
            cx,cz,r = (.322,3.785,.196) if x>0 else (-.263,3.743,.170)
            fraction = math.hypot(x-cx,z-cz)/r
            return .822+.013*min(1.,max(0.,(fraction-.67)/.31))

        gap = min(v.co.y-bed(v) for v in verts)
        if gap>.00005:
            for v in verts:
                v.co.y -= gap+.0002
        # The illustrator lets the green overlap the white stroke. Lift
        # the underside over that lip instead of intersecting its face.
        for v in verts:
            if v.co.y < bed(v)-.0006:
                v.co.y = bed(v)-.0006+.08*(v.co.y-bed(v)+.0006)
        # Turn a couple of the upper faces into the little lime stroke.
        if pigment=='greens' and len(piece.data.materials)==1:
            piece.data.materials.append(model.mats['lime'])
            for poly in piece.data.polygons:
                if poly.normal.z<-.56 and poly.normal.y>.37 and poly.normal.x>.16:
                    poly.material_index = 1
    # Keep plate feet and glass bases on the enamel.
    for v in verts:
        v.co.y += T-DRAWN_TOP
        if v.co.z > 3.45 and v.co.y > T+.002:
            v.co.y += .016*(v.co.z-4.104)*min(1.,(v.co.y-T-.003)/.010)

# Only the rear bay above the tabletop is visible. Inferred beyond that crop:
# four swivel seats, a tiled deck, plain framed side bays and one sliding door.
for i,(x,z,way) in enumerate([(.36,4.40,1),(-.36,4.40,1),(.36,2.02,-1),(-.36,2.02,-1)]):
    name = f'seat_{i+1}'
    def chair(mat,bm,upper=False):
        # Lower pan and back together, preserving the rake and floor mount.
        if upper:
            kit.move(bm,0,-.0525,0)
        put(mat,kit.move(kit.turn(bm,'y',180 if way < 0 else 0),x,0,z),name)
    shoe = [(.19,0),(.19,.029),(.185,.036),(.175,.038),(.072,.038)]
    chair('seatEdge',kit.lathe(shoe,24))
    chair('seat',kit.lathe([(.072,.038),(.072,.3015)],24))
    # A flared socket joins the column to the underside of the pan.
    socket = [(.072,.276),(.084,.276),(.087,.280),(.087,.293),(.119,.3015)]
    chair('seatEdge',kit.lathe(socket,24))
    pan = []
    for delta,h in [(.018,.3015),(0,.394),(.015,.4135)]:
        loop = round_rect(-.28+delta,-.275+delta,.28-delta,.275-delta,.054-delta,12)
        pan.append([(x+way*a,h,z+way*b) for a,b in loop])
    band('seatEdge',pan,True,name)
    # Carry the welt up from the pan to the pad's bottom ring.
    edge = round_rect(-.261,-.2605,.261,.1865,.037,12)
    stitched = [[(x+way*a,h,z+way*b) for a,b in edge] for h in (.4135,.4185)]
    band('seatEdge',stitched[::-1],node=name)
    cushion = []
    for delta,h in [(.011,.4185),(0,.448),(.022,.460)]:
        loop = round_rect(-.272+delta,-.2715+delta,.272-delta,.1975-delta,.048-delta,12)
        cushion.append([(x+way*a,h,z+way*b) for a,b in loop])
    band('seatPad',cushion[::-1],node=name)
    face('seatPad',cushion[-1][::-1],name)
    for mat,width,y,z0,depth in [('seatEdge',.56,.555,.252,.095),('seatPad',.496,.58,.204,.048)]:
        # A rounded back in the reclined local plane. The two tangent
        # points at the crown preserve the original raked seat envelope.
        half = .161 if mat=='seatEdge' else .110
        radius = .056 if mat=='seatEdge' else .046
        rings = []
        for side in (-1,1):
            for inset,drop in [(0,.023),(.005,.005),(.023,0)]:
                loop = round_rect(-width/2+inset,-half+inset,width/2-inset,half-inset,
                                  radius-inset,12)
                rings.append([(a,y+b,z0+side*(depth/2-drop)) for a,b in loop])
            if side < 0:
                rings.reverse()
        back = bmesh.new()
        rows = [[back.verts.new(p) for p in ring] for ring in rings]
        for a,b in zip(rows,rows[1:]):
            bridge(back,a,b)
        back.faces.new(rows[0][::-1])
        back.faces.new(rows[-1])
        bmesh.ops.recalc_face_normals(back,faces=back.faces)
        chair(mat,kit.turn(back,'x',10,(0,.44,.24)),upper=True)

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
    loop = round_rect(-w/2,-h/2,w/2,h/2,r,6)
    u,v,c = Vector(across),Vector(up),Vector(centre)
    normal = u.cross(v)
    # The wall buries the backing. Only the lip and the front are exposed.
    rings = [[c+u*x+v*y+normal*d for x,y in loop] for d in (0,depth)]
    band(mat,rings,False,node)
    if mat == 'rail':
        # One normalised panel layout for both widths. Edge and back keep
        # the kit's projection. The inset reuses a single painted sheet.
        face('liner',rings[-1],node)
        mesh = model.nodes[node]['pieces'][-1].data
        for loop in mesh.loops:
            p = mesh.vertices[loop.vertex_index].co-c
            mesh.uv_layers.active.data[loop.index].uv = (.5+p.dot(u)/w,.5+p.dot(v)/h)
    else:
        face(mat,rings[-1],node)

X,Y,Z = (1,0,0),(0,1,0),(0,0,1)
# Close the ends of the cornice and pick out its lower return.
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
                # Flush fastener, a slotted head in an ink washer.
                c = Vector((side*(W-.022),y,z+end))
                disc = [c+Vector((0,.019*math.cos(t),.019*math.sin(t)))
                        for t in (j*math.pi/12 for j in range(24))]
                bm=bmesh.new()
                rim=[bm.verts.new((side*(W-.02195),p.y,p.z)) for p in disc[::side]]
                hub=bm.verts.new((side*(W-.0229),y,z+end))
                for a,b in zip(rim,rim[1:]+rim[:1]):
                    bm.faces.new((a,b,hub))
                put('gasket',bm)
                slot = [(-.002,-.010),(.002,-.010),(.002,0),(-.002,0)]
                for flip in (-1,1):
                    face('cream',[(side*(W-.0229+.05*abs(dz)),y+dy,z+end+flip*dz)
                                  for dy,dz in slot][::side*flip])
    box('rail',(side*(W-.045),2.65,5.775),(.090,.30,1.65),.008)
    box('seam',(side*(W-.085),2.506,L/2),(.022,.014,L),.003)
    box('cream',(side*(W-.085),2.519,L/2),(.022,.009,L),.002)
    for z in (1.65,3.30,4.95):
        box('seam',(side*(W-.046),H/2,z),(.092,H,.108),.008)
        box('cream',(side*(W-.062),H/2,z),(.08,H,.086),.007)
        box('rail',(side*(W-.04),2.65,z-.825),(.10,.30,1.64),.01)
# The ceiling plates key into the ribs outside the long light housings.
for z in (.23,2.05,4.03):
    box('seam',(0,H-.002,z),(2*W,.006,.016),0)
    box('cream',(0,H-.002,z+.012),(2*W,.006,.006),0)
for z in (1.05,3.05):
    panel('gasket',(0,H,z),X,Z,3.70,1.44,.056,.14)
    panel('ink',(0,H-.055,z),X,Z,3.56,1.30,.02,.11)
    panel('lamp_mint',(0,H-.074,z),X,Z,3.50,1.24,.012,.09)
    box('lamp_split',(0,H-.087,z),(.012,.005,1.24),.001)
    for sign in (-1,1):
        # Captive clamps carry the dark step over the long shell.
        for end in (-.52,.52):
            box('rail',(1.811*sign,H-.043,z+end),(.083,.044,.113),.009)
            box('cream',(1.811*sign,H-.066,z+end),(.042,.004,.012),.001)

# A central 1.40 x 2.40 clear opening, slab travelling in the wall pocket.
# Recessed floor track, clear of the moving leaf.
for z,mat in ((.028,'seatEdge'),(.052,'kick'),(.068,'cream')):
    box(mat,(0,.0015,z),(1.396,.003,.011),.001)
for side in (-1,1):
    # Behind the fascia a pocket receives the leaf on the +X side.
    if side > 0:
        box('bay',(1.41,1.2,-.123),(1.42,2.40,.034),0)
        box('bay',(1.41,1.2,-.0008),(1.42,2.40,.0016),0)
        box('bay',(1.41,2.60,-.07),(1.42,.40,.14),0)
        box('bay',(2.485,H/2,-.07),(.73,H,.14),0)
    else:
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
box('door',(0,1.2,-.062),(1.40,2.40,.078),.008,'door_galley')
panel('seatEdge',(0,1.28,-.024),X,Y,1.22,1.94,.006,.106,'door_galley')
panel('door',(0,1.28,-.019),X,Y,1.19,1.91,.007,.098,'door_galley')
box('kick',(0,.202,-.015),(1.2,.25,.022),.008,'door_galley')
box('gasket',(-1.037,1.28,.046),(.172,.354,.060),.014)
box('silver',(-1.037,1.28,.077),(.14,.32,.009),.004)
# Door lock and directional chevrons travel with the leaf.
panel('seatEdge',(.478,1.21,-.0122),X,Y,.126,.422,.006,.045,'door_galley')
panel('kick',(.478,1.21,-.0066),X,Y,.103,.393,.004,.038,'door_galley')
for y in (1.078,1.166,1.254,1.342):
    for direction in (-1,1):
        face('cream',[(.475,y,-.00248),(.475+.028,y+.020*direction,-.00248),
                      (.475+.028,y+.033*direction,-.00248),(.457,y,-.00245)][::direction],'door_galley')
# Raised bezels, inset lenses and their printed up, stop and down icons.
for y in (1.18,1.28,1.38):
    # The mounting plate seals the bezel back and the lens fills its bore.
    collar = kit.lathe([(.040,0),(.040,.004),(.038,.006),(.030,.006)],24)
    put('seatEdge',kit.move(kit.turn(collar,'x',90),-1.038,y,.08145))
    if y==1.28:
        box('cream',(-1.038,y,.093),(.022,.022,.0022),.0006)
    else:
        dy = .014 if y>1.28 else -.014
        face('cream',[(-1.038+dx,y+v,.09304) for dx,v in
              [(-.017,-dy*.65),(.017,-dy*.65),(0,dy)]][::1 if dy>0 else -1])
    put('lamp_mint' if y>1.30 else 'label',kit.cylinder(.031,.014,(-1.038,y,.086),'z',24,.002))

for dx in (-.056,.056):
    for y in (1.139,1.421):
        # Press each 24-sided screw skirt into the fascia, with a
        # shallow crown above the silver face so it survives packing.
        stud = kit.lathe([(.006,0),(.006,.0012),(0,.0018)],24)
        put('gasket',kit.move(kit.turn(stud,'x',90),-1.037+dx,y,.0813))
# Paired guide cheeks, with the shoes on the fixed side of the jamb.
for sign in (-1,1):
    for y in (.31,2.17):
        box('rail',(sign*.778,y,.09),(.109,.142,.030),.009)
        box('gasket',(sign*.778,y,.106),(.076,.024,.006),.002)
        box('cream',(sign*.778,y+.014,.106),(.076,.004,.006),.001)
for x in (-1.895, 2.69):
    box('seam',(x,1.25,L-.019),(.012,2.05,.031),.001)
    box('rail',(x+.011,1.25,L-.019),(.008,2.05,.032),.001)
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
# Join the inferred wall strokes to the plating behind the window.
for x in (-1.895,2.69):
    box('gasket',(x,1.25,L-.014),(.032,2.06,.049),.004)
box('kick',(0,.162,L-.018),(2*W,.196,.04),.007)


counts = model.finish()
print('TRIS',sum(counts.values()),'of',BUDGET,counts)
for ob in model.made.values():
    for each in ob.data.color_attributes['shade'].data:
        s = min(1.,.70+.30*(each.color[0]-.3)/.7)
        each.color = (s,s,s,1.)
    if ob.name.startswith('seat_'):
        # Cel bounce grazes the top of the dark shell and the raised pad.
        mesh = ob.data
        for loop in mesh.loops:
            y = mesh.vertices[loop.vertex_index].co.z
            colour = mesh.color_attributes['shade'].data[loop.index]
            gain = 1.+.42*max(0.,(y-.55)/.112)
            colour.color = tuple(c*gain for c in colour.color[:3])+(1.,)
# One gentle colour ramp across the green enamel, sampled at the back and front.
mesh = model.made['galley'].data
for poly in mesh.polygons:
    colour = mesh.materials[poly.material_index].name
    if colour == 'liner':
        # Let the wall keep a warm, flat field behind the dark returns.
        for i in poly.loop_indices:
            mesh.color_attributes['shade'].data[i].color = (.97,.97,.97,1.)
    if colour in ('glint','aqua','surface','silver','handle'):
        for i in poly.loop_indices:
            mesh.color_attributes['shade'].data[i].color = (1.,1.,1.,1.)
    if colour == 'enamel':
        for i in poly.loop_indices:
            z = -mesh.vertices[mesh.loops[i].vertex_index].co.y
            factor = min(1., max(.57, 1.-(z-2.40)*.252))
            shade = mesh.color_attributes['shade'].data[i]
            shade.color = tuple(c*factor for c in shade.color[:3]) + (1.,)
# Bake the drawn returns and their shallow relief as one reusable pair.
# Keep the silhouettes in geometry and the short double strokes in paint.
def paint_panels():
    width, height = 512, 768
    y,x = np.mgrid[:height,:width]
    u = np.minimum(x,width-1-x)
    v = np.minimum(y,height-1-y)
    enamel = np.full((height,width,4), 1., dtype=np.float32)
    relief = np.zeros_like(x,dtype=np.float32)
    def stroke(mask,colour,h):
        # Byte-backed Blender images take encoded colour in their pixel array.
        rgb = HEX[colour]
        enamel[mask,:3] = [int(rgb[j:j+2],16)/255 for j in (1,3,5)]
        relief[mask] = h

    stroke(x>=0,'rail',0)
    stroke((u>39)&(v>76)&(v<79),'seam',-.65)
    stroke((u>39)&(v==79),'cream',.15)
    stroke(v<44,'gasket',-.4)
    stroke((u<9)|(v<8),'seam',-1)
    stroke((u==10)|(v==9),'cream',.3)
    stroke((v>=42)&(v<=44),'seam',-1)
    stroke((v>=45)&(v<=46),'cream',.25)
    # Folded corner returns lead into the two narrow horizontal shoulders.
    bevel = u+v
    stroke((bevel<93)&(v>=47),'gasket',-.4)
    stroke((abs(bevel-93)<=1)&(v>=47),'seam',-.7)
    stroke((abs(bevel-96)<=1)&(v>=47),'cream',.2)
    # Two stowage clips each carry a short dark, stepped line.
    for d in (0,7):
        slot = (abs(u-62)<21)&(abs(v-24-d)<2)
        stroke(slot,'seam',-1)
    # Slot screws sit in a recessed ink ring at each folded shoulder.
    rivet = (u-26)**2+(v-23)**2
    stroke(rivet<53,'seam',-.85)
    stroke(rivet<34,'rail',.22)
    stroke((rivet<34)&(v>25),'cream',.26)
    stroke((rivet<18)&(abs(u-v-3)<1.25),'seam',-.4)
    dy,dx = np.gradient(relief)
    n = np.stack((-dx,-dy,np.ones_like(dx)),axis=-1)
    n /= np.linalg.norm(n,axis=-1,keepdims=True)
    normal = np.ones_like(enamel)
    normal[:,:,:3] = n*.5+.5

    tree = model.mats['liner'].node_tree
    bs = next(t for t in tree.nodes if t.type=='BSDF_PRINCIPLED')
    for title,pixels in [('galley-paint',enamel),('galley-normal',normal)]:
        img = bpy.data.images.new(title,width,height,alpha=False)
        if pixels is normal:
            img.colorspace_settings.name = 'Non-Color'
        img.pixels.foreach_set(pixels.ravel())
        img.update()
        img.pack()
        tex = tree.nodes.new('ShaderNodeTexImage')
        tex.image = img
        if pixels is normal:
            relief_node = tree.nodes.new('ShaderNodeNormalMap')
            relief_node.inputs['Strength'].default_value = .45
            tree.links.new(tex.outputs['Color'],relief_node.inputs['Color'])
            tree.links.new(relief_node.outputs['Normal'],bs.inputs['Normal'])
        else:
            tree.links.new(tex.outputs['Color'],bs.inputs['Base Color'])

paint_panels()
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














