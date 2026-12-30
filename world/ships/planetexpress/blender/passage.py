"""Service passage, after the Planet Express ship (Futurama), plates 52, 31 and 19.
Build in headless Blender with factory settings. Writes the packed passage.glb.
Stations below are in metres. game() sets the entrance threshold at (0, 0, 0).
"""
###############
# Imports
###############

import math
import os
import sys

import bpy
import bmesh
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, *[os.pardir] * 3, 'droids'))
sys.dont_write_bytecode = True
import kit                                                  # noqa: E402  (world/droids/kit.py)

###############
# Constants
###############

OUT = os.path.join(HERE, os.pardir, 'passage.glb')
BUDGET = 45000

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


def stood(bm: bmesh.types.BMesh, at: tuple, u: tuple, v: tuple) -> bmesh.types.BMesh:
    """Something drawn flat (x, y, z out) put with its origin at `at`, its x along u and its y along v."""
    u, v = Vector(u).normalized(), Vector(v).normalized()
    n = u.cross(v)
    m = Matrix(((u.x, v.x, n.x, at[0]), (u.y, v.y, n.y, at[1]), (u.z, v.z, n.z, at[2]), (0, 0, 0, 1)))
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    bm.normal_update()
    return bm



# Passage after the Planet Express ship (Futurama). Survey axes: along the turn
# to the right, up, back to the wide camera. Rotate once into the game's axes.
ENTRY = -10.4
CENTRE = -.3
def game(p):
    x,y,z=p
    return Vector((CENTRE-z,y,x-ENTRY))

palette = dict(ink='090d10', lip='495355', iron='2c3436', rib='202725', bay='23131f',
    groove='140b13', slat='141418', slope='192836', lower='1b2e3d', steel='3a404c',
    seam='252935', glint='494f59', tread='23383d', trim='444948', back='353d3f',
    shadow='11181a', beam='152522', lampSea='417570', pipe='202330', band='181a25',
    door='24211f', doorEdge='181c1d', control='191d20', green='184515', screenKey='103247',
    brass='41362a', olive='232a1a', oliveEdge='181d11', hose='231d24', case='252b3b',
    screenNavy='152232', screenGrid='06111e', wheel='48465a', redWire='541d2b',
    blueWire='1f344c', limeWire='344120', amber='75612d',
    sage='526552', pine='364934', skirting='768986', aqua='2b605a', aquaEdge='3b7069',
    lampMint='84ffc0', lampSide='629f66', vault='214633', tile='2e5745', tileSeam='183e30',
    bottle='0b211e', plum='533353', copper='ac7530', lampRuby='d7655c', lampSignal='78ffb3',
    lampWindow='619d9c', screenSignal='76fdb1', glass='a5e6db', cable='1e363b', duct='2a2b23', night='081612',
    pail='758392', foam='d4ddd7', mop='b47d39', scrap='947e71')
kit.reset()
model = kit.Model('passage',{k:(linear('#'+v),.8,0) for k,v in palette.items()},
                  {'rays':24,'reach':.35,'floor':0})
model.node('passage')
model.node('door_side')
model.node('screen_pad')
for item in ('screen_return','screen_scope','bucket','mop'):
    model.node(item)

def add(m,bm,node='passage',smooth=30):
    for vert in bm.verts:
        vert.co=game(vert.co)
    bm.normal_update()
    model.add(node,m,bm,smooth)

def face(m,points,node='passage',toward=None):
    bm=bmesh.new()
    f=bm.faces.new([bm.verts.new(v) for v in points])
    f.normal_update()
    if toward is not None and f.normal.dot(Vector(toward)-f.calc_center_median())<0:
        f.normal_flip()
    add(m,bm,node)

def box(m,at,sizes,b=0,node='passage'):
    add(m,kit.box(*sizes,at=at,bevel=b),node)

def hose(m,pts,r,n=8,steps=1):
    add(m,kit.tube(pts,r,n,steps),smooth=60)

def rod(m,a,b,r,n=10,node='passage'):
    a,b=Vector(a),Vector(b)
    along=(b-a).normalized()
    side=along.orthogonal().normalized()
    add(m,stood(kit.cylinder(r,(b-a).length,axis='z',segments=n,bevel=0),
                (a+b)/2,side,along.cross(side)),node,smooth=55)

class Plane:
    def __init__(self,base,u=(1,0,0),v=(0,1,0)):
        self.base=Vector(base)
        self.u=Vector(u).normalized()
        self.v=Vector(v).normalized()
        self.n=self.u.cross(self.v)
    def __call__(self,x,y,d=0):
        return self.base+self.u*x+self.v*y+self.n*d
    def slab(self,m,loop,d=.02,b=.003,start=0,holes=(),node='passage'):
        add(m,stood(framed(loop,list(holes),d,b,start),self.base,self.u,self.v),node)
    def panel(self,m,x,y,w,h,d=.02,r=0,start=0,node='passage'):
        loop=rect(x,y,x+w,y+h,r)
        bm=bmesh.new()
        top=flat(bm,[loop],d)[0]
        bridge(bm,[bm.verts.new((*p,start)) for p in loop],top)
        bm.normal_update()
        add(m,stood(bm,self.base,self.u,self.v),node)
    def disc(self,m,x,y,r,d,l=.018,n=16,node='passage'):
        ring=[(x+r*math.cos(i*math.tau/n),y+r*math.sin(i*math.tau/n)) for i in range(n)]
        bm=bmesh.new()
        top=flat(bm,[ring],d+l/2)[0]
        bridge(bm,[bm.verts.new((*p,d-l/2)) for p in ring],top)
        bm.normal_update()
        add(m,stood(bm,self.base,self.u,self.v),node,50)
    def oval(self,m,x,y,rx,ry,d):
        ring=[(x+rx*math.cos(i*math.tau/24),y+ry*math.sin(i*math.tau/24)) for i in range(24)]
        self.slab(m,ring,d,.001,d-.004)
    def line(self,m,xy,r,d):
        hose(m,[self(x,y,d) for x,y in xy],r,6)

# A bilinear patch follows both stations of a tapered bay, including its rake.
def patch(a,b,c,d,inside):
    a,b,c,d=map(Vector,(a,b,c,d))
    n=(b-a).cross(d-a).normalized()
    rev=n.dot(Vector(inside)-a)<0
    if rev:
        n=-n
    def at(u,v,k=0):
        return a.lerp(b,u).lerp(d.lerp(c,u),v)+k*n
    def draw(m,x=0,y=0,w=1,h=1,k=0,thick=0):
        # Split twisted shoulders so the coloured face clears its backing.
        pts=[at(u,v,k) for u,v in rect(x,y,x+w,y+h)]
        if abs((c-b-d+a).dot(n))*w*h>.006:
            for i in range(3):
                for j in range(3):
                    cells=[at(x+u*w/3,y+v*h/3,k) for u,v in rect(i,j,i+1,j+1)]
                    face(m,cells[::-1] if rev else cells)
            if not thick:
                return
            for p,q in zip(pts,pts[1:]+pts[:1]):
                face('ink',[p-thick*n,q-thick*n,q,p])
            return
        if rev:
            pts.reverse()
        face(m,pts)
        if thick:
            for p,q in zip(pts,pts[1:]+pts[:1]):
                face('ink',[p-thick*n,q-thick*n,q,p])
    draw.at=at
    return draw

def strip(m,p,q,w,level=.004):
    a,b=Vector(p),Vector(q)
    v=(b-a).normalized()
    t=Vector((-v.y,v.x))*w/2
    face(m,[(p.x,level,p.y) for p in (a-t,a+t,b+t,b-t)])

def floor(m,pts):
    face(m,[(x,0,z) for x,z in pts],toward=(0,1,0))

# 52. Five louvre bays to port, three longer ones to starboard.
# Stations run from the cross passage to the camera.
right=[(1.80,.45,.665,1.96,.49,.57,2.82),(3.68,3.51,.565,2.37,.495,.56,3.225)]
left=[(-1.25,1.45,.565,2.16,.47,.615,2.79),(-1.29,5,.44,2.78,.47,.72,3.34)]
def profile(st,sign):
    x,z,k,t,foot,head,h=st
    return [(x-sign*foot,0,z),(x,k,z),(x,t,z),(x-sign*head,h,z)]

def bay(stations,sign,panes):
    a,b=[profile(st,sign) for st in stations]
    for j in range(3):
        surf=patch(a[j],b[j],b[j+1],a[j+1],(0,1.3,2))
        surf('iron')
        surf('ink',0,0,1,.009,.002)
        surf('lip',0,.009,1,.008,.002)
        for l,r in panes:
            y,h=(.003,.974) if j==0 else (.08,.886)
            if j==1:
                y,h=(.042,.899) if sign>0 else (.01,.968)
            surf('ink',l,y,r-l,h,.004)
            surf('shadow',l+.004,y+.008,r-l-.008,h-.016,.012,.009)
            surf(['lower','bay','slope'][j],l+.009,y+.024,r-l-.015,h-.038,.018,.007)
            surf('lip',l+.01,y+.01,r-l-.02,.006,.020)
            surf('ink',l+.006,y+.006,r-l-.012,.004,.021)
            surf('lip',r-.009,y+.014,.003,h-.032,.021)
            if j==1:
                surf('groove',l+.009,y+.023,.011,h-.038,.02)
                for v in (.26,.478,.704) if sign>0 else (.209,.436,.686) if l>.7 else (.21,.461,.713):
                    surf('ink',l+.009,v,r-l-.016,.032,.025,.009)
                    surf('slat',l+.011,v+.006,r-l-.02,.023,.032,.006)
            else:
                surf('lip',l,y,r-l,.009,.008)
    return a,b

ra,rb=bay(right,1,[(.033,.375),(.404,.698),(.726,.975)])
la,lb=bay(left,-1,[(.046,.23),(.277,.436),(.485,.681),(.749,.99)])
lc=profile((-1.27,9.25,.47,2.76,.47,.72,3.34),-1)
for j in range(3):
    s=patch(lb[j],lc[j],lc[j+1],lb[j+1],(0,1,4))
    s('iron')
    for u in (.04,.36,.68):
        s('ink',u,.04,.28,.91,.004)
        s(('lower','bay','slope')[j],u+.01,.06,.26,.87,.018,.014)
        if j==1:
            for v in (.26,.51,.75):
                s('slat',u+.01,v,.26,.03,.024,.008)

# Ceiling coffers and the return wall.
def lights(a,b,c,d,spans):
    s=patch(a,b,c,d,(0,0,0))
    for i in range(6):
        for j in range(5):
            s('beam',i/6,j/5,1/6,.2)
    for x,y,w,h in spans:
        s('ink',x,y,w,h,.014,.014)
        s('lampSea',x+.007,y+.012,w-.014,h-.024,.021,.006)
lights(la[3],ra[3],rb[3],lb[3],[(.066,.054,.84,.309),(.066,.402,.888,.303)])
lights(lb[3],rb[3],(3.13,3.16,9.25),lc[3],[(.04,.025,.92,.4),(.04,.47,.92,.48)])
back=Plane((0,0,-3.74))
back.panel('back',-3,0,6.85,3.4)
back.panel('trim',-3,0,6.85,.551,.04)
back.panel('lip',-3,.546,6.85,.012,.042)
back.panel('shadow',-3,.535,6.85,.015,.045)
for x in (-1.1,.55,2.02):
    back.panel('iron',x,.5,.019,2.6,.035)
    back.panel('lip',x+.019,.5,.018,2.6,.035)
for x,y,w,h in [(-.796,1.78,1.17,.99),(-.86,.64,.57,.9),(-.16,1.19,.49,.3)]:
    back.panel('iron',x,y,w,h,.04,.04)
    back.panel('back',x+.02,y+.02,w-.04,h-.04,.051,.027)
back.panel('ink',.654,1.20,1.235,.334,.04)
back.panel('screenNavy',.717,1.232,1.141,.194,.055,node='screen_return')
back.panel('shadow',.698,1.414,1.18,.028,.061)
for x in (.74,.849,1.633,1.742):
    back.disc('brass',x,1.292,.03,.064)
rearLeft=(-3,3.151,-3.74)
rearRight=(3.70,2.484,-3.74)
lights(rearLeft,rearRight,ra[3],la[3],
       [(.04,.22,.246,.221),(.319,.22,.173,.221),(.553,.22,.35,.221),(.04,.49,.246,.478),(.319,.49,.173,.478),(.553,.49,.35,.478)])

# Deck and raised border with pairs of seams and inset fasteners.
floor('tread',[(-3.1,-3.74),(3.75,-3.74),(3.75,.45),(1.46,.45),(-.81,1.5),(-1.27,1.5),(-1.27,1.45),(-3.1,1.45)])
floor('steel',[(-.81,1.5),(1.46,.45),(3.29,3.51),(3.2,3.78),(6.42,5.84),(6.42,9.25),(-.81,9.25)])
deck=Plane((0,0,0),(0,0,1),(1,0,0))
for a,b in [((-.774,1.35),(-.774,9.25)),((1.234,.399),(3.184,4.088)),((3.184,4.088),(5.06,3.35))]:
    strip('trim',a,b,.226,.007)
    strip('ink',a,b,.009,.009)
    strip('ink',a,b,.245,.005)
for a,b in [((-.81,1.6),(1.35,.37)),((-.81,5.56),(3.27,3.74)),((-.21,5.28),(-.354,1.295)),
            ((.50,4.99),(1.12,7.1)),((3.2,3.78),(6.023,6.021)),((4.65,3.25),(6.1,4.5))]:
    strip('seam',a,b,.027,.003)
    strip('glint',a,b,.01,.0045)
    for j in range(1,10):
        x,z=Vector(a).lerp(Vector(b),j/10)
        face('seam',[(x-.031+.018*math.cos(i*math.pi/5),.008,z+.036-.018*math.sin(i*math.pi/5)) for i in range(10)])
for i in range(1,11):
    x,z=Vector((-.81,1.6)).lerp(Vector((1.35,.37)),i/11)
    deck.disc('seam',z+.117,x,.023,.006,l=.002,n=10)
    deck.disc('glint',z+.117,x,.012,.008,l=.002,n=10)
for i in range(1,10):
    x,z=Vector((-.81,5.56)).lerp(Vector((3.27,3.74)),i/10)
    deck.disc('seam',z+.105,x,.019,.009,l=.002,n=10)
    deck.disc('lip',z+.105,x,.012,.011,l=.002,n=10)
for z in (-3,-.87,1.42):
    strip('shadow',(-3,z),(3,z),.018)
for x in (-2,-.59,1,2.4):
    strip('shadow',(x,-3.74),(x,1.4),.018)

# The side hatch: a through opening with a dark reveal, a separate moving leaf and recessed grip.
U=Vector((.9455,0,-.3259))
V=Vector((0,1,0))
wall=Plane((3.51,0,3.74),U,V)
def hatch(a,b,y,h,cut):
    return [(a,y),(b,y),(b+cut,y+cut),(b+cut,h-cut),(b,h),(a,h),(a-cut,h-cut),(a-cut,y+cut)]
outer=hatch(1.084,2.329,.004,2.41,.27)
opening=hatch(1.158,2.246,.001,2.237,.199)
wall.slab('rib',[(.01,0),(.959,0),(.959,2.237),(2.445,2.237),(2.445,0),(6.7,0),(6.7,3.32),(.01,3.32)],.016)
wall.slab('ink',outer,.095,.009,-.02,[opening])
wall.slab('doorEdge',inset(outer,.014),.108,.009,.093,[inset(opening,-.026)])
wall.slab('door',inset(opening,-.001),.035,.006,.003,node='door_side')
wall.panel('ink',.961,.87,.136,.304,.059,.04,node='door_side')
wall.panel('case',.971,.88,.117,.284,.064,.033,node='door_side')
wall.panel('ink',1.011,.91,.042,.223,.068,.02,node='door_side')
wall.panel('control',.322,1.022,.247,.381,.049,.01)
for j in range(2):
    wall.disc('green',.353+.08*j,1.329,.021,.059)
for j in range(3):
    wall.disc('ink',.36+j*.06,1.23,.012,.058)
for j in range(5):
    wall.disc('screenKey',.36+j*.038,1.096,.021,.064,node='screen_pad')
for p,q in zip(rb,rb[1:]):
    face('rib',[p,q,wall(.01,q[1]),wall(.01,p[1])],toward=(1,1,6))
face('rib',[rb[3],wall(.01,3.32),wall(.01,rb[3][1])],toward=(1,1,6))
face('rib',[rb[3],wall(.01,3.32),wall(6.7,3.32),(6.3,3.32,7),(3.12,3.16,9.25)],toward=(0,0,0))
# Conduit pair and sockets
for x,y,end,r in [(.203,2.823,2.322,.112),(2.601,2.725,.204,.084),(2.706,2.466,.194,.047)]:
    rod('band',wall(x,y,0),wall(x,y,.062),r*1.54,16)
    rod('pipe',wall(x,y,.05),wall(x,y,end),r,16)
    for d in (.44,1.07,1.67):
        if d>end: continue
        rod('band',wall(x,y,d),wall(x,y,d+.043),r*1.08,12)
hose('pipe',[wall(2.706,2.466,.194),wall(2.954,2.501,.194),wall(2.892,2.714,.198)],.043,10,3)
# Recessed pipe tray beside the first luminous coffer.
tray=Plane((0,3.185,0),(1,0,0),(0,0,1))
tray.panel('beam',-.35,3.238,3.44,2.13,.02)
tray.panel('ink',-.246,3.347,2.35,1.62,.032)
tray.panel('pipe',-.23,3.367,2.32,1.58,.042)
# Flange collars with a dark neck and a steel lip.
for x in (1.151,1.374):
    rod('ink',(x,2.976,3.6),(x+.045,2.976,3.557),.068,16)
    rod('band',(x+.013,2.977,3.588),(x+.032,2.977,3.57),.074,16)
for x,r in [(1.075,.061),(1.296,.061)]:
    hose('pipe',[(x,3.48,5.24),(x,2.983,3.79),(x+.093,2.978,3.54),(x+.51,3.107,3.32)],r,10,3)
    rod('band',(x+.49,3.093,3.34),(x+.538,3.134,3.30),.074)
hose('pipe',[(.117,3.285,3.133),(.119,3.346,3.252),(.197,3.315,3.28),(1.136,3.083,3.58)],.045,14,3)
rod('band',(1.095,3.094,3.568),(1.154,3.079,3.585),.055,14)
for x in (.281,.704,1.047):
    z=3.28+.318*(x-.197)
    rod('ink',(x,3.315-.247*(x-.197),z),(x+.022,3.311-.247*(x-.197),z+.007),.049,8)

# Service bank at the second bend
wall.panel('olive',3.8,1.69,2.03,1.60,.29)
wall.panel('oliveEdge',3.7,3.235,2.07,.185,.34)
wall.panel('oliveEdge',3.76,1.641,2.05,.174,.31)
wall.panel('ink',3.76,1.812,2.05,.011,.319)
wall.panel('lip',3.76,1.801,2.05,.006,.32)
# The grille and bolt strip share a recessed toe board. Its narrow end
# returns to the wall and the right end dies into the console cheek.
plinth=Plane((5.806,0,3.424),(.994,0,.107),V)
plinth.panel('shadow',0,0,1.765,.42,.02,start=-1.25)
plinth.panel('iron',1.009,.009,.749,.381,.038,start=.017)
plinth.panel('ink',.999,.004,.012,.402,.043,start=.019)
plinth.panel('lip',1.017,.009,.006,.377,.043,start=.019)
plinth.panel('pipe',.056,.045,.872,.334,.032,start=.017)
plinth.panel('ink',.079,.076,.819,.272,.041,start=.031)
for j in range(6):
    plinth.panel('iron',.09,.083+j*.044,.798,.026,.049,start=.041)
    plinth.panel('lip',.091,.101+j*.044,.791,.006,.051,start=.049)
for j in range(3):
    plinth.disc('ink',1.057,.066+.132*j,.015,.052,n=10)
    plinth.disc('lip',1.057,.066+.132*j,.008,.066,n=8)
for x in (.118,.85):
    for y in (.058,.366):
        plinth.disc('band',x,y,.009,.041,n=8)
rod('pipe',wall(4.03,.65,.147),wall(4.03,.29,.147),.073)
# Meter in a raised half-round bezel
def dial(p,x,y):
    # The case follows the chamfer. The scale is wide enough to read at the turn.
    def arc(rx,ry,base):
        return [(x+rx*math.cos(j*math.pi/32),y+base+ry*math.sin(j*math.pi/32)+.128*rx*math.cos(j*math.pi/32)) for j in range(33)]
    p.slab('ink',arc(.512,.273,0),.328,.004,.282,[arc(.361,.143,.062)])
    p.slab('wheel',arc(.498,.256,.013),.342,.003,.327,[arc(.365,.152,.046)])
    p.slab('shadow',[(x-.512,y-.093),(x+.512,y+.035),(x+.512,y+.071),(x-.512,y-.057)],.34,.002,.284)
    p.slab('amber',arc(.379,.16,.042),.306,.003,.288)
    p.line('ink',[(x-.26,y+.144),(x-.141,y+.049)],.012,.318)
    p.line('lip',[(x-.41,y-.014),(x+.434,y+.091)],.006,.344)
dial(wall,4.49,2.072)
for x in (4.595,5.686):
    path=[wall(x,1.693,.158),wall(x-.026,1.468,.136),wall(x+.146,1.263,.128),wall(x+.319,1.187,.048)]
    hose('hose',path,.068,14,4)
    for a,b in zip(path,path[1:]):
        for f in (.18,.64):
            p=a.lerp(b,f)
            rod('ink',p,p+(b-a).normalized()*.01,.071,14)
    rod('shadow',wall(x,1.65,.16),wall(x,1.706,.16),.105,20)
    rod('shadow',wall(x+.319,1.187,0),wall(x+.319,1.187,.062),.108,20)
rod('pipe',wall(4,.628,.17),wall(6.4,.628,.17),.066)
for x in (4.17,4.59,5.04,5.48,5.92):
    rod('band',wall(x,.65,.17),wall(x+.027,.65,.17),.071)
for x in (4.03,5.04):
    wall.panel('case',x-.083,.33,.166,.34,.18,.03)
    rod('pipe',wall(x,.65,.12),wall(x,.65,.25),.085)
    wall.disc('band',x,.65,.033,.26)

# A narrow console with a kicked-out plinth, an open inspection well,
# three glass readouts, a square matrix and a three-socket connector.
orig=(4.671,0,5.27)
C=Vector((.36,0,.93295))
console=Plane(orig,C,V)
console.panel('iron',0,.53,3.55,2.89)
console.panel('ink',.154,.6,.322,1.691,.016)
console.panel('lip',.154,.614,.316,.006,.025)
console.panel('shadow',.169,.625,.007,1.662,.028)
console.panel('case',.184,.618,.268,1.635,.023)
for i in range(3):
    name=f'screen_console_{i+1}'
    model.node(name)
    console.panel('ink',.215,1.447+.221*i,.235,.192,.03)
    console.panel('screenNavy',.221,1.460+.221*i,.223,.173,.034,node=name)
console.panel('ink',.244,.961,.194,.46,.03)
model.node('screen_matrix')
console.panel('screenGrid',.246,.974,.187,.437,.036,node='screen_matrix')
for i in range(1,6):
    console.panel('ink',.246+i*.031,.974,.002,.447,.038)
    console.panel('ink',.246,.974+i*.074,.191,.003,.038)
for x,r in ((.28,.037),(.4,.05)):
    console.oval('ink',x,.805,r,r*2.38,.031)
    console.oval('wheel',x,.805,r*.88,r*2.14,.035)
    if x<.32:
        console.oval('ink',x,.805,.018,.051,.039)
    else:
        for j in range(3):
            a=math.tau*j/3
            console.oval('ink',x+.021*math.sin(a),.805+.054*math.cos(a),.008,.02,.04)
console.panel('ink',.174,2.234,.277,.29,.028)
console.panel('case',.182,2.244,.259,.275,.038)
for x in (.275,.396):
    console.oval('ink',x,2.372,.046,.113,.046)
    console.oval('wheel',x,2.372,.037,.091,.052)
    for j in range(-2,3):
        console.panel('ink',x-.029,2.372+j*.032,.058,.005,.057)
# Fasteners, inset rim and plate return beside the inspection well.
console.panel('ink',.151,.6,.324,.006,.029)
console.panel('iron',.171,.613,.004,1.656,.03)
console.panel('ink',.45,.609,.004,1.683,.032)
for z in (.631,2.234):
    for x in (.184,.442):
        console.disc('ink',x,z,.004,.035,n=8)
console.panel('ink',.519,.58,1.5,2.76,.043)
console.panel('bay',.563,.6,1.44,2.72,.055)
for h in (1.15,1.79,2.43):
    console.panel('slat',.563,h,1.44,.042,.061)
kick=Plane(console(0,.53),-C,(-.933,-1.52,.36))
pit=rect(-.429,.166,-.187,.578)
kick.slab('iron',rect(-3.55,0,0,.634),.022,.004,-.01,[pit])
kick.slab('ink',rect(-.439,.153,-.174,.595),.027,.003,-.04,[rect(-.429,.166,-.187,.578)])
kick.panel('shadow',-.44,.14,.27,.46,-.129,start=-.142)
for j in range(12):
    x=-.42+j*.019
    hose(('redWire','blueWire','limeWire','hose')[j%4],
         [kick(x,.15,-.048),kick(x,.33,-.065),kick(x+.058*math.sin(j),.5,-.063),kick(x,.585,-.086)],.005,7,2)
# Three leads leave the side ferrule together, then pass under a clip.
for j,m in enumerate(('limeWire','redWire','blueWire')):
    hose(m,[kick(-.24,.545,-.07),kick(-.199,.55,.009),kick(-.129,.488,.036+j*.009),
            kick(-.043,.42,.04),kick(.027,.286,.035),kick(.035,.189,.036)],.008,9,4)
kick.panel('duct',-.275,.181,.047,.307,-.021,.012,start=-.114)
kick.panel('ink',-.272,.197,.006,.271,-.017,start=-.03)
for j in range(2):
    rod('pipe',kick(-.375,.258+.146*j,-.107),kick(-.254,.258+.146*j,-.107),.023,12)

# Vaulted approach, 19. Local coordinates across, height and distance from the entrance.
def A(u,h,t):
    return (ENTRY+t,h,CENTRE+u)

def end(t):
    return Plane(A(0,0,t),(0,0,1),V)

def side(u,t,way):
    return Plane(A(u,0,t),(way,0,0),V)

W=2.34
FAR=7.3
NEAR=5.51
floor('tile',[(ENTRY,CENTRE-W),(-3.1,CENTRE-W),(-3.1,CENTRE+W),(ENTRY,CENTRE+W)])
far=end(FAR)
far.slab('sage',[(-W,0),(-1.57,0),(-1.57,2.56),(.18,2.56),(.18,0),(W,0),(W,3.015),(-W,3.015)],.024)
far.slab('skirting',rect(-1.738,0,.37,2.756,.144),.085,.012,0,[rect(-1.57,.003,.18,2.56,.08)])
far.slab('pine',rect(-1.61,0,.21,2.625,.115),.092,.006,.063,[rect(-1.57,.001,.18,2.56,.08)])
def pane(p,x,y,w,h,m='aqua'):
    p.panel('pine',x-.018,y-.018,w+.036,h+.036,.039,.036)
    p.panel(m,x,y,w,h,.049,.035,.036)
    p.panel('aquaEdge',x+.022,y+.01,w-.044,.012,.054)
def glazed(p,x,y,w,h):
    p.panel('ink',x,y,w,h,.035,.022)
    p.panel('skirting',x+.012,y+.012,w-.024,h-.024,.048)
    p.panel('lampWindow',x+.026,y+.027,w-.052,h-.054,.054)
    for i in (.32,.53,.59,.78):
        p.line('glass',[(x+i*w-.025,y+.04),(x+i*w+.025,y+h-.04)],.006,.059)
for u in (-W,W):
    sign=1 if u<0 else -1
    w=side(u,0,sign)
    lo=0 if u<0 else -FAR
    w.panel('sage',lo,0,FAR,3.023)
    w.panel('pine',lo,1.222,FAR,.013,.074)
    w.panel('skirting',lo,.257,FAR,.013,.074)
    w.slab('sage',[(0,3),(0,3.46),(5.5*sign,3.46),(7.3*sign,3.02),(7.3*sign,3)],.022)
    w.panel('skirting',lo,0,FAR,.265,.06)
    for j,(a,b) in enumerate([(0,2),(2,3.61),(3.61,4.505),(4.505,6.47),(6.47,7.3)]):
        if u<0 and j==3:
            a=NEAR
        if u<0 and j==2:
            b=NEAR
        k=a if u<0 else -b
        pane(w,k+.083,.442,b-a-.15,.715)
        pane(w,k+.08,1.38,b-a-.14,1.33 if j<3 else 1.19 if u>0 and j==3 else 1.39)
        glazed(w,k+.062,2.793 if j<3 else 2.664 if u>0 and j==3 else 2.873,b-a-.12,.171)
    x=.97 if u>0 else -2.27
    pane(far,x,1.245,1.30 if u>0 else .51,1.49)
    pane(far,x,.361,1.30 if u>0 else .51,.66)
    glazed(far,x,2.795,1.34 if u>0 else .51,.20)
    far.panel('skirting',.35 if u>0 else -W,0,1.99 if u>0 else .62,.23,.065)
    # Forward transverse pilasters
    front=end(NEAR if u<0 else 4.45)
    x=-3.34 if u<0 else W
    front.panel('sage',x,0,1,3.374)
    front.panel('pine',x+.968 if u<0 else x,0,.032,3.374,.065)
    front.panel('skirting',x,0,1,.26,.052)
    pane(front,x+.11,.388,.76,.749)
    pane(front,x+.11,1.382,.76,1.62)
    glazed(front,x+.08,3.085,.83,.205)
# Panelled lining in the sightline across the turn.
for j in range(5):
    t0,t1=[(0,2.05),(2.05,4.48),(4.48,5.72),(5.72,6.29),(6.29,7.30)][j]
    for i in range(20):
        def crown(k,t):
            u=(k-10)*.117
            return A(u,3.539-.336*u*u+.153*(7.30-max(t,3)),t)
        for m,lo,hi in [('vault',t0,t0+.02),('lampMint',t0+.02,t1)]:
            face(m,[crown(i,lo),crown(i+1,lo),crown(i+1,hi),crown(i,hi)],toward=A(0,1,lo))
    for sign in (-1,1):
        s=patch(A(sign*1.17,3.096+.146*(7.30-max(t0,3)),t0),A(sign*1.17,3.096+.146*(7.30-max(t1,3)),t1),A(sign*W,3.02+.186*(7.3-max(t1,5.5)),t1),A(sign*W,3.02+.186*(7.3-max(t0,5.5)),t0),A(0,0,2))
        # The sloping ceiling twists as the corridor narrows. Tesselate
        # the backing at the same pitch as the lamps, rather than cutting
        # across the plated span with a single diagonal.
        for a,b in ((0,.5),(.5,.5)):
            s('vault',a,0,b,1)
        if sign>0 and j==3:
            s('night',.056,.058,.886,.877,.047)
            for l in range(4):
                rod('beam',A(1.36+l*.24,3.151-l*.03,5.91),A(1.36+l*.24,3.36-l*.03,5.91),.024,6)
                rod('pipe',A(1.36+l*.24,3.19-l*.032,t0+.065),A(1.36+l*.24,3.164-l*.032,t1-.044),.031)
        else:
            for a,b in [(0,.478),(.52,.48)] if j==2 else [(0,1)]:
                s('lampSide',a+.033,.072,b-.064,.856,.042,.04)
                s('ink',a+.025,.061,b-.047,.011,.043)
                s('pine',a+.026,.921,b-.049,.014,.043)
                s('vault',a+.025,.072,.009,.846,.043)
for t in (1,2,3,4.62,5.64,6.51):
    strip('tileSeam',A(-W,0,t)[::2],A(W,0,t)[::2],.018)
for u in (-2.34,-1.228,.682,1.79):
    strip('tileSeam',A(u,0,0)[::2],A(u,0,7.3)[::2],.018)


# Raised utility plates on the jambs, switches, small oscilloscope, grilles and dangling loom.
def station(w,x,y):
    w.panel('ink',x,y,.475,.83,.065,.037)
    w.panel('plum',x+.018,y+.019,.44,.79,.076,.025)
    w.disc('ink',x+.32,y+.54,.086,.085)
    w.disc('redWire',x+.32,y+.54,.065,.098)
    for i in range(4):
        w.disc('copper',x+.066,y+.36+i*.108,.017,.085,n=7)
    for j in range(5):
        w.panel('bottle',x+.122,y+.37+.093*j,.064,.087,.09)
    for j in range(4):
        w.panel('bottle',x+.125+.085*j,y+.345,.08,.062,.091)
    w.panel('ink',x+.089,y+.073,.32,.182,.089,.025)
    w.panel('screenSignal',x+.115,y+.1,.27,.127,.1,.018,node='screen_scope')
    w.line('glass',[(x+.142,y+.217),(x+.19,y+.106)],.011,.106)
    w.line('glass',[(x+.196,y+.217),(x+.249,y+.106)],.006,.106)
station(far,.413,2.334)
far.panel('pine',.413,1.85,.469,.395,.066,.056)
far.panel('cable',.44,1.876,.414,.332,.078)
for j in range(6):
    far.panel('duct',.45,1.881+j*.053,.4,.03,.087)
far.disc('ink',.67,1.558,.13,.081)
far.disc('copper',.67,1.558,.095,.101)
far.panel('ink',.408,.34,.48,.702,.086,.06)
far.panel('night',.435,.363,.416,.65,.096,.046)
far.disc('bottle',-.677,3.052,.244,.08)
far.disc('aqua',-.677,3.052,.196,.098)
far.disc('copper',-.596,2.99,.05,.11)
far.panel('ink',1.64,1.41,.505,.531,.073,.026)
far.panel('plum',1.66,1.43,.46,.488,.093)
for j in range(3):
    far.disc(('copper','amber','green')[j],1.722,1.595+j*.108,.024,.105,n=9)
for i in range(3):
    x=1.9+.052*i
    rod('cable',far(x,1.44,.126),far(x,.38+i*.34,.126),.022,7)
    far.panel('amber',x-.017,.324,.038,.141,.144)
for j in range(4):
    far.line('amber',[(1.888+j*.047,1.461),(1.825+j*.047,1.604)],.013,.121)
hose('bottle',[far(1.91,1.49,.15),far(1.91,1.02,.15),far(2.001,1.02,.15),far(2.006,1.42,.15)],.019,7,3)
sw=side(W,0,-1)
sw.panel('pine',-4.75,1.52,.225,.816,.109)
for j in range(16):
    sw.panel('lampRuby',-4.696,1.556+.048*j,.134,.036,.113)
for y,m in ((2.395,'pine'),(2.68,'plum'),(1.21,'cable')):
    sw.panel(m,-4.763,y,.236,.17,.102)

sw.panel('skirting',-4.56,0,.078,3.026,.090)
port=side(-W,0,1)
port.panel('case',6.33,1.22,.998,1.14,.089)
port.disc('ink',6.366,1.99,.124,.112)
port.disc('copper',6.366,1.99,.102,.146)
for i in range(3):
    port.disc(('lampRuby','copper','lampSignal')[i],6.49+i*.119,1.37,.033,.117)
hose('redWire',[A(-1.865,3.142,6.06),A(-1.761,2.62,6.1),A(-1.802,1.81,6.15),A(-2.29,1.694,6.5)],.043,8,4)
rod('shadow',A(.946,3.508,4.728),A(.946,3.559,4.728),.041,12)
for u in (-1.865,1.075):
    rod('shadow',A(u-.08,3.142,6.06),A(u+.096,3.142,6.06),.042)
    rod('shadow',A(u,3.092,6.06),A(u,3.296,6.06),.038)
# Supply, return and hanging data cable overhead
for x in (0,-.648):
    far.disc('duct',x,3.146,.152,.125)
    spine=[A(x,3.146,7.3),A(x,3.165,5.13),A(x,3.192,3.89),A(x,3.192,.066)]
    if not x:
        spine=[A(0,3.146,7.3),A(.196,3.19,4.848),A(.166,3.193,4.765),A(-.65,3.193,4.756)]
    hose('duct',spine,.101,16,3)
    for j in range(len(spine)-1):
        v=Vector(spine[j+1])-Vector(spine[j])
        p=Vector(spine[j])+v*.67
        rod('ink',p,p+v.normalized()*.016,.105,10)
# Retaining ferrules on the turn and the supply pipe.
for x in (-.648,0):
    for d,r,m in ((7.127,.153,'ink'),(7.095,.138,'wheel'),(7.058,.116,'shadow')):
        rod(m,A(x,3.146,d),A(x,3.146,d+.039),r,20)
for x in (-.43,-.041,.109):
    rod('ink',A(x,3.193,4.756),A(x+.009,3.193,4.756),.103,16)
for t in (3.39,6.55):
    rod('duct',A(-.73,3.28,t),A(.664,3.28,t),.093)
    rod('ink',A(.45,3.26,t),A(.46,3.26,t),.095)
hose('cable',[A(.168,3.178,4.765),A(.504,2.792,4.42),A(.779,2.918,4.47),A(.891,3.476,4.71),A(.94,3.546,4.706)],.024,8,4)
face('pine',[A(.824,3.61,4.68),A(1.11,3.42,4.68),A(1.11,3.42,4.9),A(.824,3.61,4.9)],toward=A(0,0,5))
rod('cable',A(.946,3.51,4.728),A(.946,3.745,4.728),.016,8)
# Real passage through the portal into the return.
for u in (-1.57,.18):
    w=side(u,FAR,1 if u<0 else -1)
    k=0 if u<0 else -1.12
    w.panel('pine',k,0,1.12,2.56)
    for i in range(3):
        w.panel('aqua',k+.033+i*.367,.265,.305,2.16)
        w.panel('ink',k+.025+i*.367,.26,.011,2.171,.029)
        w.panel('aquaEdge',k+.037+i*.367,.26,.008,2.171,.03)
    w.panel('skirting',k,0,1.12,.223,.039)
    w.panel('ink',k,1.217,1.12,.018,.041)
face('vault',[A(-1.57,2.56,7.3),A(.18,2.56,7.3),A(.18,2.56,8.42),A(-1.57,2.56,8.42)],toward=A(0,0,8))
floor('tile',[(-3.1,-1.87),(-1.98,-1.87),(-1.98,-.12),(-3.1,-.12)])

# Join the vaulted doorway to the cross-passage. The approach is open at z=0.
entry=end(0)
entry.slab('sage',[(-W,0),(-1.05,0),(-1.05,2.4),(1.05,2.4),(1.05,0),(W,0),(W,3.01),(-W,3.01)],.06)
for t,h in ((0,3.35),(7.30,3.02)):
    face('sage',[A(-W,2.996,t),A(W,2.996,t),A(W,h,t)]+[crown(i,t) for i in reversed(range(21))]+[A(-W,h,t)],toward=A(0,1,4))
for x in (-1.1,1.1):
    box('skirting',A(x,1.2,.04),(.125,2.4,.10))
box('skirting',A(0,2.45,.04),(.125,.10,2.30))
# Close the shell beyond the 52 left reveal. The jamb chase runs behind the left shoulder.
edge=Plane((-3.1,0,0),(0,0,-1),V)
for a,b in [(-1.45,.12),(1.87,3.741)]:
    edge.panel('rib',a,0,b-a,3.49)
edge.panel('rib',.12,2.56,1.75,.93)

face('rib',[la[0],la[1],la[2],la[3],(-3.1,3.45,1.45),(-3.1,0,1.45)],toward=(0,1,-3))
face('back',[A(.18,0,8.42),A(.18,2.56,8.42),(-1.27,2.16,1.45),(-1.27,0,1.45)],toward=(0,1,-3))
cross=Plane((3.75,0,0),(0,0,1),V)
cross.panel('rib',-3.74,0,4.19,3.32)
cross.panel('lower',-3.73,.13,4.15,.44,.04)
for x in (-3.71,-2.28,-.85):
    cross.panel('shadow',x,.64,1.27,1.77,.043)
    cross.panel('bay',x+.037,.685,1.19,1.68,.051)
    for y in (1.095,1.51,1.923):
        cross.panel('slat',x+.037,y,1.19,.054,.058)
    cross.panel('slope',x,2.49,1.27,.66,.043)
for i in range(3):
    z=-3.55+i*1.076
    cross.panel('sage',z,0,1.075,3.19,.077)
    cross.panel('pine',z+.037,.45,.998,1.987,.082,.028)
    cross.panel('aqua',z+.066,.482,.94,1.91,.089,.02)
    cross.panel('skirting',z,0,1.075,.256,.09)
    cross.panel('lampWindow',z+.048,2.506,.974,.24,.10)
    cross.panel('lampSide',z+.048,2.901,.974,.214,.10)
    rod('pine',cross(z,.01,.115),cross(z,3.19,.115),.032,10)
face('beam',[ra[3],(3.75,3.32,.45),(3.75,3.32,-3.74),rearRight],toward=(2,0,0))
face('rib',[ra[0],ra[1],ra[2],ra[3],(3.75,3.32,.45),(3.75,0,.45)],toward=(0,1,-2))
face('beam',[(-3.1,3.45,-3.74),(-3.1,3.45,1.45),la[3],rearLeft],toward=(0,0,0))
# Close the narrow returns where the tilted light carrier meets the bulkheads.
face('beam',[rearLeft,rearRight,(3.75,3.32,-3.74),(-3.1,3.45,-3.74)],toward=(0,1,0))

# Enclose the outer side of the junction, including the near rake
south=Plane((0,0,9.25),(-1,0,0),V)
south.panel('iron',-6.44,0,7.76,3.37)
south.panel('bay',-5.86,.55,6.92,1.93,.053)
for h in (.97,1.42,1.89):
    south.panel('slat',-5.86,h,6.92,.04,.061)
face('rib',[console(3.55,.53),console(3.55,3.42),(6.42,3.36,9.25),(6.42,0,9.25),kick(-3.55,.634)],toward=(0,1,6))
face('beam',[rb[3],console(0,3.42),console(3.55,3.42),(6.42,3.36,9.25),(3.13,3.16,9.25)],toward=(0,0,5))
face('beam',[wall(4.95,3.32),console(0,3.42),rb[3]],toward=(0,0,6))
face('iron',[console(0,.53),kick(0,.634),wall(5.7,0),wall(5.7,3.32),console(0,3.42)],toward=(8,1,4))
floor('steel',[(3.2,3.78),(6.42,2.13),(9.856,1.55),(8.97,5.44),(6.42,9.25),(6.42,5.84)])

# The small inspection details on 31: pipe clip, cable grommet and case returns.
wall.panel('rib',5.57,0,1.128,3.32,.043)
for x in (4.05,5.02):
    rod('wheel',wall(x,.65,.016),wall(x,.65,.25),.086,10)
    for j in range(5):
        a=math.tau*j/5
        wall.disc('lip',x+.06*math.sin(a),.65+.06*math.cos(a),.018,.283,n=7)
hose('wheel',[wall(5.01,.59,.208),wall(4.96,.71,.223),wall(5.03,.751,.212),wall(5.08,.621,.184)],.018,7,3)

for x in (2.98,3.187):
    rod('iron',wall(x,2.724,.204),wall(x,2.724,.224),.09,10)
wall.panel('ink',.304,1.015,.268,.395,.035)
wall.panel('shadow',.319,1.069,.192,.061,.057)
for j in range(4):
    wall.panel('ink',.36+j*.042,1.074,.009,.05,.085)
for j in range(2):
    wall.disc('ink',.337+.086*j,1.337,.031,.05)
# Toe plinth has a complete side and a ring on the top edge of the inspection hole.
face('iron',[console(0,0),kick(0,.634),kick(0,0)],toward=(2,0,4))
kick.panel('rib',-1.94,.07,1.435,.515,.038)
kick.panel('slope',-1.918,.09,1.38,.47,.046)
for i in range(2):
    kick.disc('pipe',-.281,.28+i*.14,.047,-.073)
for i,m in enumerate(('blueWire','limeWire','redWire')):
    hose(m,[kick(-.242,.37,-.06),kick(-.219,.506,.026),kick(-.172,.553,.046),kick(-.058,.457,.04+i*.012),
             kick(.028,.289,.032),kick(.027,.244,.021),kick(.024,.232,-.012)],.010,7,3)
kick.disc('pipe',.014,.252,.026,.033)
kick.disc('copper',-.238,.517,.011,.045)
rod('band',kick(.024,.232,-.012),plinth(1.584,.181,.033),.028,12)
rod('shadow',plinth(1.584,.181,.024),plinth(1.584,.181,.069),.049,14)
# Additional inspection cables and suspended connectors in 19
far.line('cable',[(.548,3.043),(.548,2.492),(.844,2.492)],.033,.112)
far.disc('copper',-.596,2.99,.029,.131)
for i in range(4):
    far.panel('cable',.525,2.55+i*.121,.045,.015,.146)
for j in range(5):
    far.panel('ink',.523+j*.062,2.32,.009,.13,.084)
far.panel('skirting',.41,1.83,.455,.012,.099)
far.panel('pine',1.89,.321,.202,.172,.113)
far.panel('amber',1.943,.334,.079,.139,.149)
port.panel('plum',6.36,1.18,.89,.49,.096)
for j in range(3):
    port.line('glass',[(6.377+j*.13,1.80),(6.6+j*.13,1.68)],.007,.105)
for j in range(3):
    rod('band',A(1.36+.24*j,3.191-.032*j,5.78),A(1.36+.24*j,3.188-.032*j,5.839),.045,8)
rod('copper',A(1.6,3.146,5.84),A(1.74,3.146,5.84),.038,8)

# Cleaning gear on the tiled deck; independent of the wall and of one another.
add('pail',kit.move(kit.lathe([(0,0),(.17,0),(.233,.472),(.239,.49),(.214,.49),(.15,.041),(0,.041)],24),*A(1.405,0,5.945)),'bucket',48)
add('cable',kit.move(kit.lathe([(.224,.453),(.24,.462),(.24,.494),(.21,.494),(.21,.475)],24),*A(1.405,0,5.945)),'bucket',48)
add('bottle',kit.cylinder(.211,.012,at=A(1.405,.455,5.945),segments=24,bevel=0),'bucket')
rod('mop',A(1.38,.432,5.876),A(1.495,2.534,5.807),.025,12,'mop')
rod('ink',A(1.494,2.532,5.807),A(1.497,2.555,5.807),.027,10,'mop')
for j in range(7):
    a=math.tau*j/7
    rod('tileSeam',A(1.319,.434,5.876),A(1.32+.063*math.cos(a),.25,5.876+.06*math.sin(a)),.016,6,'mop')
for x,t,r in [(.417,6.875,.049),(.551,6.779,.014),(1.341,4.96,.076),(1.456,4.887,.021),(-.52,5.82,.026)]:
    loop=[(x-r*1.5,t-r*.44),(x-r*.37,t-r*.72),(x+r*.04,t-r*.5),(x+r*1.5,t+r*.168),(x+r*.37,t+r*.7),(x-r*.43,t+r)]
    for d,y,m in ((-.012,.005,'ink'),(0,.008,'scrap' if r>.06 else 'tileSeam')):
        face(m,[A(u,y,v) for u,v in inset(wound(loop),d)],toward=A(0,1,2))
# Side pieces closing the crown over the shoulders
for sign in (-1,1):
    for t,h in [(0,3.35),(7.3,3.02)]:
        face('sage',[A(sign*W,2.99,t),A(sign*W,h,t),A(sign*1.17,3.096+.146*(7.3-max(t,3)),t),A(sign*1.17,2.99,t)],toward=A(0,1,4))
# Carry the corner frame across the far end of the return.
for a,b in [((1.31,.45),(3.75,.45)),((-1.27,1.45),(-3.1,1.45))]:
    strip('trim',a,b,.094,.004)

# Gap behind kick, anchor plate, light hoods and teed pipe elbows
for i in range(2):
    wall.line('ink',[(4.15+i*.162,1.841),(4.15+i*.162,1.849)],.009,.276)

rod('pipe',wall(2.56,2.724,.204),wall(3.409,2.724,.204),.076)
rod('iron',wall(3.341,2.724,.204),wall(3.455,2.724,.204),.102)
rod('pipe',wall(3.403,2.724,.204),wall(3.403,2.724,.003),.081)
for x in (.8,.96):
    rod('band',wall(.209,2.823,x),wall(.209,2.823,x+.025),.112)
for x,y in ((1.234,.399),(3.184,4.088),(-.81,1.5)):
    deck.disc('lip',y,x,.027,.009,l=.002,n=8)
face('trim',[(1.31,.007,.36),(1.32,.007,.531),(.963,.007,.41)],toward=(0,1,0))
# Border continues underneath the inspection well.
foot=kick(0,.634)
strip('ink',(foot.x-.35,foot.z+.162),(foot.x+.6,foot.z+2.56),.306,.006)
strip('trim',(foot.x-.35,foot.z+.162),(foot.x+.6,foot.z+2.56),.28,.008)
strip('trim',(3.18,4.03),(foot.x-.34,foot.z+.16),.161,.008)


face('iron',[wall(6.7,0),wall(6.7,3.32),wall(5.65,3.32,.557),wall(5.65,0,.557)],toward=(0,1,5))
for p,q in zip(lb,lc):
    rod('ink',p,q,.009,6)
for a,b in ((ra[1],rb[1]),(ra[2],rb[2]),(la[2],lb[2]),(la[1],lb[1])):
    rod('ink',a,b,.011,6)
for p in (la,ra,rb):
    for a,b in zip(p,p[1:]):
        rod('ink',a,b,.009,6)
# Additional vault trim, retaining clips, adjacent instrument tracks and upper wiring
far.disc('duct',-.607,2.993,.073,.122,l=.018)
far.disc('copper',-.607,2.993,.045,.141,l=.015)
far.panel('pine',1.814,.32,.206,.179,.132)
far.panel('amber',1.873,.328,.083,.151,.158)
far.panel('ink',1.861,1.467,.207,.184,.132)
far.panel('amber',1.876,1.48,.175,.159,.145)
for i in range(3):
    far.line('duct',[(1.889+i*.052,1.486),(1.839+i*.052,1.616)],.011,.15)
sw.panel('sage',-4.88,0,.54,2.991,.064)
sw.panel('skirting',-4.88,0,.54,.265,.076)
sw.panel('pine',-4.764,1.51,.26,.842,.105)
sw.panel('ink',-4.738,1.535,.205,.79,.11)
for i in range(4):
    face('beam',[A(1.34+i*.233,3.19,5.787),A(1.34+i*.233,3.156,6.246),
                 A(1.358+i*.233,3.156,6.246),A(1.358+i*.233,3.19,5.787)],toward=A(0,1,5))
for u in (-1.17,1.17):
    hose('pine',[A(u,3.70,0),A(u,3.70,3),A(u,3.096,7.3)],.036,7,1)
# Keep the crown rings tangent to the glazing, with dark gaskets.
for t in (5.22,6.15,7.24):
    hose('vault',[A(u,3.482-.322*u*u+.153*(7.3-t),t) for u in [-1.17+i*.117 for i in range(21)]],.026,7,1)
for u in (-2.31,2.31):
    rod('pine',A(u,.297,0),A(u,.297,7.3),.022,6)
    rod('pine',A(u,1.246,0),A(u,1.246,7.3),.023,6)
for t in (1,2,3,4.62,5.64,6.51):
    strip('aqua',A(-W,0,t+.021)[::2],A(W,0,t+.021)[::2],.016,.003)
for u in (-2.34,-1.228,.682,1.79):
    strip('aqua',A(u+.016,0,0)[::2],A(u+.016,0,7.3)[::2],.013,.003)
rod('duct',A(1.39,3.118,5.94),A(2.18,3.038,5.94),.021,7)
hose('cable',[A(1.665,3.133,5.76),A(1.788,2.996,5.80),A(1.838,3.122,5.80)],.017,7,3)
for u in (-1.57,.18):
    rod('pine',A(u,0,7.386),A(u,2.49,7.386), .028,7)
for x in (-.32,-.648):
    rod('band',A(x,3.258,6.51),A(x,3.258,6.56),.097,9)
# Closing strips at the T, two service chamfers and the angled roof.
face('beam',[(-3.1,3.45,1.45),la[3],la[2],(-1.98,2.56,-.12)],toward=(-1,0,-2))
face('beam',[(-3.10,3.48,-3.74),(-3.10,3.48,1.45),(-.62,3.48,1.45),(-.62,3.48,-3.74)],toward=(0,0,0))
face('beam',[(-3.1,3.48,1.45),(-3.1,2.54,1.45),(-.62,2.54,1.45),(-.62,3.48,1.45)],toward=(0,1,0))
face('beam',[(-3.1,3.48,-3.74),(-3.1,3.16,-3.74),(-.62,3.16,-3.74),(-.62,3.48,-3.74)],toward=(0,1,0))
face('rib',[A(-1.57,2.56,8.42),A(.18,2.56,8.42),A(.18,3.48,8.42),A(-1.57,3.48,8.42)],toward=(0,1,0))
face('rib',[A(.18,2.56,8.42),A(.18,3.48,8.42),A(.18,3.48,7.3),A(.18,2.56,7.3)],toward=(0,1,1))
face('rib',[A(-1.57,2.56,8.42),A(-1.57,3.48,8.42),A(-1.57,3.48,7.3),A(-1.57,2.56,7.3)],toward=(0,1,-3))
face('back',[(-3.11,.0,-3.745),(-3.,0,-3.745),(-3.,3.46,-3.745),(-3.11,3.46,-3.745)],toward=(1,1,0))
face('rib',[(-1.27,2.16,1.45),(-1.27,3.46,1.45),(-3.1,3.46,1.45),(-3.1,2.16,1.45)],toward=(0,1,-1))
face('beam',[ra[3],(3.75,3.32,.45),rb[3]],toward=(1,0,2))
face('beam',[wall(5.70,3.32),wall(6.70,3.32),console(0,3.42)],toward=(8,0,3))
face('trim',[wall(0,.008),rb[0],(3.2,.008,3.78)],toward=(2,1,5))
face('rib',[console(3.55,.53),kick(-3.55,.634),console(3.55,0)],toward=(0,1,4))
face('beam',[lc[3],(3.13,3.16,9.25),(6.42,3.36,9.25)],toward=(0,1,5))

for a,b in ((ra,la),(rb,lb)):
    rod('beam',a[3],b[3],.042,6)
for x in (1.4,1.51,1.62):
    rod('ink',wall(.209,2.823,x),wall(.209,2.823,x+.009),.107)
rod('ink',A(1.665,3.141,5.84),A(1.665,3.369,5.76),.019)
rod('ink',A(1.838,3.128,5.85),A(1.838,3.355,5.80),.019)
# Bay service wiring, clamping hoop and the emergency indicator surround.
for i in range(2):
    rod('iron',A(1.37,3.137,5.83+i*.231),A(2.075,3.075,5.83+i*.231),.018,10)
    for j in range(4):
        u=1.36+.24*j
        rod('band',A(u,3.178-.032*j,5.82+i*.231),A(u,3.175-.032*j,5.855+i*.231),.042,10)
for i in range(2):
    sw.panel('pine',-4.89+i*.368,1.185,.012,1.686,.123)
    sw.panel('sage',-4.875+i*.368,1.185,.01,1.686,.124)
sw.panel('pine',-4.718,1.228,.211,.208,.121,.021)
sw.panel('ink',-4.705,1.245,.187,.17,.126,.022)
for i in range(2):
    sw.disc('copper',-4.613,1.295+i*.072,.018,.14,n=12)
sw.panel('ink',-4.75,2.395,.241,.165,.111)
sw.panel('sage',-4.736,2.412,.213,.131,.127)
for i in range(4):
    sw.disc('ink',-4.736+.19*(i%2),1.538+.78*(i//2),.012,.122,n=8)
# Retainer and patch leads in the open ceiling bay.
for i in range(3):
    hose(('cable','redWire','duct')[i],[A(1.51+i*.033,3.17,5.88),A(1.7+i*.038,3.153,5.875),
         A(1.761+i*.031,3.033,5.879),A(1.823+i*.031,3.032,5.888),A(1.932+i*.036,3.138,5.9)],.011,7,3)
for j in range(3):
    rod('band',A(1.36+.24*j,3.18-.032*j,6.104),A(1.36+.24*j,3.178-.032*j,6.17),.044,10)
for j in range(3):
    for x in (1.69,2.088):
        far.disc('ink',x,1.474+j*.195,.009,.116,n=8)
for j in range(6):
    far.panel('skirting',.453,1.909+j*.053,.372,.005,.091)
for x in (.439,.832):
    for y in (1.899,2.182):
        far.disc('ink',x,y,.011,.088,n=8)
for sign in (-1,1):
    for t in (5.72,6.29,7.3):
        rod('vault',A(sign*W,3.02+.186*(7.3-t),t),A(sign*1.17,3.096+.146*(7.30-t),t),.025,6)
    for t in (1.85,3.21,4.48):
        rod('vault',A(sign*W,3.35,t),A(sign*1.17,3.1+.146*(7.30-max(3,t)),t),.025,6)

tris=sum(model.finish().values())
print('TRIS',tris,'of',BUDGET)
for ob in model.made.values():
    for each in ob.data.color_attributes['shade'].data:
        s=min(1.,.62+.38*(each.color[0]-.3)/.7)
        each.color=(s,s,s,1)
if '--preview' not in sys.argv:
    assert tris<=BUDGET
    model.write(os.path.abspath(OUT))
