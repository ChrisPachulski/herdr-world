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
    seam='252935', glint='494f59', tread='253b40', trim='444948', back='353d3f',
    shadow='11181a', beam='152522', lampSea='417570', pipe='202330', band='181a25',
    door='24211f', doorEdge='181c1d', control='191d20', green='184515', screenKey='103247',
    brass='41362a', olive='232a1a', oliveEdge='181d11', hose='231d24', case='252b3b',
    screenNavy='152232', screenGrid='06111e', wheel='48465a', redWire='541d2b',
    blueWire='1f344c', limeWire='344120', amber='414627',
    sage='596955', pine='364934', skirting='768986', aqua='2e6864', aquaEdge='3b7069',
    lampMint='84ffc0', lampSide='629f66', vault='214633', tile='325e49', tileSeam='183e30',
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
    # The elbow sampling is independent of the 24-sided profile.
    if m in ('vault','pine'):
        # Extrude the square-section lamp frame along the crown.
        for a,b in zip(pts,pts[1:]):
            rod(m,a,b,r)
        return
    if r<.006:
        # Flat copper traces on the service-board backplate.
        for a,b in zip(pts,pts[1:]):
            a,b=Vector(a),Vector(b)
            t=(b-a).normalized().cross(Vector((1,0,0))).normalized()*r
            face(m,[a+t,b+t,b-t,a-t],toward=(1,1,4))
        return
    pipe=kit.tube(pts,r,24,2 if r>.041 and len(pts)<=6 else 1)
    # Both terminations of the loom seat inside glands.
    if r<=.012:
        for cap in list(pipe.faces):
            if len(cap.verts)>4:
                pipe.faces.remove(cap)
    add(m,pipe,smooth=60)

def rod(m,a,b,r,n=10,node='passage'):
    a,b=Vector(a),Vector(b)
    along=(b-a).normalized()
    side=along.orthogonal().normalized()
    # Flat seam splines and glazing channels have rectangular sections.
    if m in ('vault','pine') or (m in ('ink','beam','iron') and (b-a).length>.11 and r<=.042):
        bar=kit.box(r*1.8,r*1.8,(b-a).length,bevel=0)
        add(m,stood(bar,(a+b)/2,side,along.cross(side)),node)
        return
    bar=kit.cylinder(r,(b-a).length,axis='z',segments=24,bevel=0)
    # Narrow union bands wrap a continuous pipe. Leave their bores open.
    if node=='passage' and (b-a).length<r*1.1:
        for cap in list(bar.faces):
            if abs(cap.normal.z)>.999:
                bar.faces.remove(cap)
    add(m,stood(bar,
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
        # Fine painted strokes on top of the sheet need just their front.
        if not r and (min(w,h)<.024 and d-start<=.055 or 0<d-start<=.006 or m in ('slat','lampWindow','aquaEdge','glass')):
            face(m,[self(u,v,d) for u,v in loop],node,toward=self(x,y,d+1))
            return
        bm=bmesh.new()
        top=flat(bm,[loop],d)[0]
        bridge(bm,[bm.verts.new((*p,start)) for p in loop],top)
        bm.normal_update()
        add(m,stood(bm,self.base,self.u,self.v),node) 
    def disc(self,m,x,y,r,d,l=.018,n=16,node='passage'):
        n=24
        ring=[(x+r*math.cos(i*math.tau/n),y+r*math.sin(i*math.tau/n)) for i in range(n)]
        if (r<=.024 and l<=.018) or l<.006:
            face(m,[self(u,v,d+l/2) for u,v in ring],node,toward=self(x,y,d+1))
            return
        bm=bmesh.new()
        top=flat(bm,[ring],d+l/2)[0]
        bridge(bm,[bm.verts.new((*p,d-l/2)) for p in ring],top)
        bm.normal_update()
        add(m,stood(bm,self.base,self.u,self.v),node,50)
    def oval(self,m,x,y,rx,ry,d):
        ring=[(x+rx*math.cos(i*math.tau/24),y+ry*math.sin(i*math.tau/24)) for i in range(24)]
        face(m,[self(u,v,d) for u,v in ring])
    def line(self,m,xy,r,d):
        # Silkscreen strokes sit flush with the legend plate.
        for p,q in zip(xy,xy[1:]):
            a,b=Vector(p),Vector(q)
            t=(b-a).normalized()
            v=Vector((-t.y,t.x))*r
            face(m,[self(*pt,d) for pt in (a-v,b-v,b+v,a+v)],toward=self(*p,d+1))

class ReturnWall(Plane):
    """Flat enamel and glass inlays on the terminal bulkhead."""
    def panel(self,m,x,y,w,h,d=.02):
        if d<=.071:
            return super().panel(m,x,y,w,h,d)
        face(m,[self(u,v,d) for u,v in rect(x,y,x+w,y+h)],toward=self(x,y,1))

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
            steps=2 if max(w,h)<.99 and min(w,h)<.72 else 3
            for i in range(steps):
                for j in range(steps):
                    cells=[at(x+u*w/steps,y+v*h/steps,k) for u,v in rect(i,j,i+1,j+1)]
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
right=[(1.80,.45,.682,1.964,.49,.57,2.82),(3.68,3.51,.586,2.37,.495,.56,3.225)]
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
            if j==0 and sign<0:
                l,r=l-.012,r-.005
            y,h=(.019,.95) if j==0 else (.081,.88)
            if j==1:
                y,h=(.042,.907) if sign>0 else (.016,.965)
            surf('ink',l,y,r-l,h,.004)
            surf('shadow',l+.004,y+.008,r-l-.008,h-.016,.012,.009)
            surf(['lower','bay','slope'][j],l+.009,y+.024,r-l-.015,h-.038,.018,.007)
            surf('lip',l+.01,y+.01,r-l-.02,.006,.020)
            if j==1:
                surf('ink',l+.006,y+.009,.005,h-.02,.024)
                surf('shadow',l+.012,y+.021,r-l-.018,.006,.023)
            else:
                surf('lip',l+.014,y+h-.02,r-l-.024,.003,.024)
            surf('ink',l+.006,y+.006,r-l-.012,.004,.021)
            surf('lip',r-.009,y+.014,.003,h-.032,.021)
            surf('shadow',l+.006,y+h-.012,r-l-.016,.006,.022)
            surf('iron',l+.004,y+.017,.004,h-.035,.023)
            if j!=1:
                surf('lip',l+.011,y+.028,r-l-.025,.004,.024)
                surf('lip',l+.011,y+.026,.003,h-.044,.024)
            if j==1:
                surf('groove',l+.009,y+.023,.011,h-.038,.02)
                if sign>0:
                    levels=(.271,.482,.707)
                elif l>.7:
                    levels=(.236,.448,.684)
                elif l>.5:
                    levels=(.235,.446,.68)
                else:
                    levels=(.23,.435,.65)
                for v in levels:
                    slope=0 if sign>0 else -.011 if l>.7 else -.006
                    slat=patch(surf.at(l+.009,v,.025),surf.at(r-.007,v+slope,.025),
                               surf.at(r-.007,v+slope+.032,.025),surf.at(l+.009,v+.032,.025),(0,1,2))
                    slat('ink')
                    slat('iron',.005,.12,.99,.088,.008)
                    slat('slat',.007,.16,.985,.67,.007)
                    slat('lip',.009,.165,.978,.055,.009)
                    for k in (.01,.976):
                        slat('iron',k,.19,.012,.62,.011,.011)

            else:
                surf('lip',l,y,r-l,.009,.008)
    return a,b

ra,rb=bay(right,1,[(.033,.374),(.405,.698),(.729,.984)])
la,lb=bay(left,-1,[(.006,.209),(.275,.447),(.507,.68),(.774,.99)])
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
    for j in range(4):
        s('beam',0,j/4,1,.25)
    for x,y,w,h in spans:
        s('ink',x,y,w,h,.014,.014)
        s('lampSea',x+.007,y+.012,w-.014,h-.024,.021,.006)
lights(la[3],ra[3],rb[3],lb[3],[(.069,.063,.826,.286),(.069,.388,.879,.25)])
lights(lb[3],rb[3],(3.13,3.16,9.25),lc[3],[(.04,.025,.92,.4),(.04,.46,.92,.49)])
back=Plane((0,0,-3.74))
back.panel('back',-3,0,6.85,3.4)
# The tall cap plate closes the gap left by the sloping fascia.
face('beam',[(x,h,-3.649) for x,h in [(-2.38,3.174),(2.69,2.70),
             (2.69,3.13),(-2.38,3.29)]],toward=(0,1,2))
back.panel('trim',-3,0,6.85,.551,.04)
back.panel('lip',-3,.546,6.85,.012,.042)
back.panel('shadow',-3,.535,6.85,.015,.045)
for x in (-1.036,.55,2.02):
    back.panel('iron',x,.5,.019,2.6,.035)
    back.panel('lip',x+.019,.5,.018,2.6,.035)
for x,y,w,h in [(-.757,1.816,1.171,.991),(-.843,.664,.58,.904),(-.138,1.216,.493,.305)]:
    back.panel('shadow',x,y,w,h,.04,.04)
    back.panel('back',x+.02,y+.02,w-.04,h-.04,.051,.027)
back.slab('shadow',[(.654,1.254),(1.892,1.215),(1.88,1.535),(.654,1.58)],.046,.006)
back.panel('screenNavy',.692,1.221,1.174,.213,.055,node='screen_return')
back.panel('shadow',.68,1.429,1.18,.028,.061)
back.panel('ink',.66,1.226,1.228,.014,.063)
back.panel('lip',.693,1.452,1.125,.01,.066)
back.panel('iron',1.805,1.242,.023,.193,.066)
for x in (.74,.849,1.633,1.742):
    back.disc('brass',x,1.279,.03,.064)
rearLeft=(-3,3.287,-3.74)
rearRight=(3.70,2.665,-3.74)
# Stagger the ends of the braces on the return roof.
return_roof=patch(rearLeft,rearRight,ra[3],la[3],(0,0,0))
for i in range(4):
    for j in range(4):
        return_roof('beam',i/4,j/4,.25,.25)
# Deck and raised border with pairs of seams and inset fasteners.
# Green tiles continue through the arch, with a diagonal joint at the turn.
floor('tread',[(-3.1,-3.74),(3.75,-3.74),(3.75,-2.942),(1.53,-2.767),(-3.1,-2.767)])
floor('tile',[(-3.1,-2.767),(1.53,-2.767),(3.75,-2.942),(3.75,.45),(1.46,.45),(-.81,1.5),
              (-1.27,1.5),(-1.27,1.45),(-3.1,1.45)])
floor('steel',[(-.81,1.5),(1.46,.45),(3.29,3.51),(3.2,3.78),(6.42,5.84),(6.42,9.25),(-.81,9.25)])
# Recessed splice beneath the mitre joins both sheets under the steel trim.
face('steel',[(x,-.002,z) for x,z in [(2.93,3.42),(3.56,3.37),(5.29,4.92),(4.73,5.16),(3.15,4.13)]],toward=(4,1,4))

deck=Plane((0,0,0),(0,0,1),(1,0,0))
for a,b in [((-.759,1.5),(-.759,9.25)),((1.104,.291),(3.103,3.812))]:
    strip('trim',a,b,.216,.007)
    strip('ink',a,b,.008,.009)
    strip('ink',a,b,.224,.005)
for a,b in [((-.81,1.391),(1.35,.342)),((-.81,5.61),(3.37,3.76)),((-.202,5.29),(-.335,1.391)),
            ((.417,5.065),(1.174,7.1)),((3.2,3.78),(5.601,5.713))]:
    strip('seam',a,b,.024,.003)
    strip('glint',a,b,.01,.0045)
    for j in range(1,4) if a[0]==.417 else range(1,10) if a[0]==3.2 else ():
        x,z=Vector(a).lerp(Vector(b),j/10)
        deck.disc('seam',z+.036,x-.031,.018,.008,l=.002)
# A single shaded 24-sided stud replaces the stacked decal circles.
def stud(z,x,r,h):
    rim=[deck(z+r*math.cos(a),x+r*math.sin(a),h) for a in (math.tau*i/24 for i in range(24))]
    face('seam',rim,toward=deck(z,x,1))
    # A flat strike on the upper lip of the head.
    face('lip',[deck(z+r*u,x+r*v,h+.0015) for u,v in [(-.45,-.44),(.41,-.44),(.41,-.18),(-.45,-.18)]],toward=deck(z,x,1))

# Small paired fasteners along both reveals and the mitred border.
for a,b,total,offset,r,h in [((-.74,1.54),(-.74,5.39),9,0,.018,.012),
                              ((1.04,.49),(2.86,3.61),9,0,.018,.012),
                              ((-.81,1.63),(1.35,.402),11,.089,.023,.007),
                              ((-.81,5.56),(3.27,3.74),10,.092,.019,.01)]:
    for j in range(1,total):
        x,z=Vector(a).lerp(Vector(b),j/total)
        stud(z+offset,x,r,h)
for z in (-3,-.87,1.42):
    start=-3 if z==-3 else .62
    strip('shadow',(start,z),(3,z),.018)
for x in (1,2.4):
    strip('shadow',(x,-3.74),(x,.45+max(0.,1.46-x)*.46),.018)

# The side hatch: a through opening with a dark reveal, a separate moving leaf and recessed grip.
U=Vector((.9455,0,-.3259))
V=Vector((0,1,0))
wall=Plane((3.51,0,3.74),U,V)
def hatch(a,b,y,h,cut):
    return [(a,y),(b,y),(b+cut,y+cut),(b+cut,h-cut),(b,h),(a,h),(a-cut,h-cut),(a-cut,y+cut)]
outer=[(1.063,.004),(2.329,.004),(2.573,.263),(2.573,2.108),(2.329,2.41),(1.063,2.41),(.86,2.124),(.86,.247)]
opening=hatch(1.158,2.246,.001,2.237,.199)
wall.slab('rib',[(.01,0),(.959,0),(.959,2.237),(2.445,2.237),(2.445,0),(6.7,0),(6.7,3.32),(.01,3.32)],.016)
wall.slab('ink',outer,.095,.009,-.02,[opening])
wall.slab('doorEdge',inset(outer,.014),.109,.008,.093,[inset(opening,-.026)])
wall.slab('ink',inset(outer,.018),.114,.002,.108,[inset(outer,.027)])
wall.slab('iron',inset(outer,.029),.115,.002,.108,[inset(outer,.034)])
wall.slab('door',inset(opening,-.001),.035,.006,.003,node='door_side')
wall.slab('ink',rect(.968,.862,1.114,1.166,.035),.067,.004,.035,node='door_side')
wall.slab('case',rect(.975,.872,1.096,1.156,.033),.071,.002,.066,node='door_side')
wall.panel('ink',1.011,.906,.054,.223,.075,.022,start=.07,node='door_side')
# Rounded sliding pull is wholly on the moving leaf, inside the opening.
for x in (1.003,1.088):
    wall.panel('iron',x,.907,.006,.218,.077,start=.071,node='door_side')
wall.slab('iron',rect(1.015,.923,1.05,1.113,.012),.106,.005,.074,node='door_side')
wall.panel('iron',1.023,.941,.004,.144,.107,start=.106,node='door_side')
wall.panel('rib',.31,1.011,.269,.401,.022,start=.015)
# Four stationary tabs tie the keypad backing to the bulkhead.
for x in (.334,.55):
    for y in (1.035,1.385):
        wall.panel('ink',x,y,.012,.006,.042,start=.038)
wall.slab('iron',rect(.314,1.018,.575,1.406,.013),.034,.005,.016)
wall.slab('control',rect(.322,1.022,.569,1.403,.01),.039,.002,.032)
# A narrow key tray and a dark separator behind the status dots.
wall.panel('ink',.335,1.2,.214,.06,.04,start=.038)
for j in range(3):
    wall.panel('lip',.366+j*.058,1.25,.014,.003,.041)
for j in range(2):
    wall.disc('ink',.371+.078*j,1.329,.031,.043,l=.006)
    wall.disc('green',.371+.078*j,1.329,.022,.048,l=.007)
    wall.disc('lip',.365+.078*j,1.337,.005,.052,l=.002,n=7)
for y in (1.043,1.385):
    for x in (.336,.554):
        wall.disc('ink',x,y,.006,.04,l=.003)
for j in range(3):
    wall.disc('case',.378+j*.058,1.23,.012,.045,l=.006)
for j in range(5):
    wall.disc('screenKey',.359+j*.039,1.096,.018,.047,l=.010,node='screen_pad')
# Etched bars, notches and pilot reflections. Keep the screen surface replaceable.
wall.slab('ink',rect(.337,1.064,.55,1.131,.006),.042,.001,.039)
for j in range(5):
    wall.panel('lip',.352+.039*j,1.108,.013,.003,.053)
for j in range(2):
    wall.panel('iron',.328+j*.216,1.184,.004,.081,.041)
for p,q in zip(rb,rb[1:]):
    face('rib',[p,q,wall(.01,q[1]),wall(.01,p[1])],toward=(1,1,6))
face('rib',[rb[3],wall(.01,3.32),wall(.01,rb[3][1])],toward=(1,1,6))
# A break in the roof follows the equipment case up to its cap.
# Cover the open slot directly over the hatch rail, following the head rake.
for i in range(4):
    a,b=i*.87,(i+1)*.87
    face('beam',[wall(x,3.307+.129*x,d) for x,d in [(a,0),(b,0),(b,1.46),(a,1.46)]],toward=wall(2,1,1))
    face('ink',[wall(x,3.304+.129*x,d) for x,d in [(a,0),(a+.012,0),(a+.012,1.46),(a,1.46)]],toward=wall(2,1,1))
shoulder=(6.3,4.172,7)
riser=wall(3.52,3.774)
corner=wall(6.70,4.18)
for a,b,c in [(rb[3],wall(.01,3.32),riser),(riser,corner,shoulder),
              (rb[3],riser,shoulder),(rb[3],shoulder,(3.12,3.16,9.25))]:
    face('rib',[a,b,c],toward=(0,0,0))

face('beam',[wall(6.70,4.18),wall(6.70,3.32),shoulder],toward=(0,1,6))
# Conduit pair and sockets
for x,y,end,r in [(.203,2.823,2.322,.112),(2.522,2.725,.204,.084),(2.706,2.466,.194,.047)]:
    rod('band',wall(x,y,0),wall(x,y,.062),r*1.54,16)
    rod('pipe',wall(x,y,.05),wall(x,y,end),r,16)
    for d in (.44,1.07,1.62):
        if d>end: continue
        rod('band',wall(x,y,d),wall(x,y,d+.043),r*1.08,12)
# The upper branch rises across the bay and disappears into the cabinet.
def inlet(x):
    return wall(x,2.731+.251*(x-2.52),.204)
rod('pipe',inlet(2.479),inlet(3.744),.086,18)
# Tuck the upper line into the side of the case.
rod('band',inlet(3.697),inlet(3.732),.102,18)
rod('iron',inlet(3.712),inlet(3.731),.107,18)
for x,h,r in ((2.522,2.725,.114),(2.706,2.466,.067)):
    rod('iron',wall(x,h,.028),wall(x,h,.083),r,16)
    rod('ink',wall(x,h,.079),wall(x,h,.092),r*.91,16)
rod('band',inlet(3.095),inlet(3.18),.089,14)
# Recessed pipe tray beside the first luminous coffer.
tray=Plane((0,3.215,0),(1,0,0),(0,0,1))
tray.panel('beam',-.41,3.399,3.5,1.91,.02)
hose('pipe',[wall(2.706,2.466,.194),wall(3.168,2.515,.194),wall(3.183,2.551,.194),wall(3.139,2.612,.205),wall(3.079,2.744,.205),inlet(3.037)],.043,12,2)
tray.panel('ink',-.246,3.448,2.35,1.52,.032)
tray.panel('pipe',-.23,3.468,2.32,1.48,.042)
tray.panel('band',-.235,3.464,2.332,.034,.045)
tray.panel('lip',-.235,3.496,2.332,.009,.046)
tray.panel('shadow',-.237,3.465,.021,1.59,.046)
tray.panel('ink',2.08,3.465,.022,1.59,.046)
# Flange collars with a dark neck and a steel lip.
for x in (1.215,1.46):
    rod('band',(x,3.1,3.649),(x+.03,3.099,3.571),.077,18)
    hose('pipe',[(x+.295,3.168,4.18),(x,3.101,3.667),(x+.064,3.093,3.496),(x+.605,3.265,3.266)],.061,14,3)
    rod('band',(x+.574,3.252,3.285),(x+.626,3.276,3.254),.074,14)
hose('pipe',[(.063,3.2,3.479),(.089,3.202,3.48),(.135,3.198,3.484),(.25,3.193,3.49),(1.216,3.172,3.721)],.042,14,3)
rod('band',(.095,3.188,3.48),(.088,3.237,3.48),.059,14)
for x in (.35,.769,1.135):
    z=3.49+.239*(x-.25)
    rod('band',(x,3.193-.021*(x-.25),z),(x+.022,3.193-.021*(x-.25),z+.005),.047,10)

# Service bank at the second bend
# The case, the folded edge and its dark seam follow the rising roof.
def folded(x,h,d):
    return wall(x,h+(x-3.8)*(.283 if h>3 else .084),d)

x0,x1,d0,d1=3.71,5.92,.022,.303
for depth,look in [(d1,1),(d0,-1)]:
    face('olive',[folded(x,h,depth) for x,h in [(x0,1.64),(x1,1.64),(x1,3.368),(x0,3.368)]],toward=wall(4,2,look))
for x,look in [(x0,3),(x1,6)]:
    face('olive',[folded(x,h,d) for h,d in [(1.64,d0),(1.64,d1),(3.368,d1),(3.368,d0)]],toward=wall(look,2,.5))

for h0,h1,x0,x1,d in [(3.357,3.529,3.739,5.94,.443),(1.567,1.785,3.707,5.94,.337)]:
    for h in (h0,h1):
        face('ink',[folded(x0,h,.019),folded(x1,h,.019),folded(x1,h,d),folded(x0,h,d)],toward=folded(4,h+(1 if h==h1 else -1),.2))
    face('oliveEdge',[folded(x0,h0,.019),folded(x0,h0,d),folded(x0,h1,d),folded(x0,h1,.019)],toward=folded(3,1,.5))
    face('oliveEdge',[folded(x0,h0,d),folded(x1,h0,d),folded(x1,h1,d),folded(x0,h1,d)],toward=folded(4,2,1))
    for h in (h0,h1-.009):
        face('ink',[folded(x,y,d+.002) for x,y in [(x0,h),(x1,h),(x1,h+.009),(x0,h+.009)]],toward=wall(4,2,1))

# Locate the scoring line and fasteners from the same folded datum.
face('ink',[folded(x,h,.316) for x,h in [(3.8,1.967),(5.91,1.967),(5.91,1.979),(3.8,1.979)]],toward=wall(4,2,1))
# The grille and bolt strip share a recessed toe board. Its narrow end
# returns to the wall and the right end dies into the console cheek.
plinth=Plane((5.71,0,3.47),(.632,0,.775),V)
plinth.panel('shadow',0,0,1.811,.42,.02,start=-1.25)
plinth.panel('iron',.437,.009,1.368,.381,.038,start=.017)
plinth.panel('ink',.425,.004,.012,.402,.043,start=.019)
plinth.panel('lip',.443,.009,.006,.377,.043,start=.019)
plinth.panel('pipe',.056,.045,.338,.334,.032,start=.017)
plinth.panel('ink',.079,.076,.305,.272,.041,start=.031)
for j in range(7):
    plinth.panel('iron',.09,.083+j*.037,.283,.024,.049,start=.041)
    plinth.panel('lip',.091,.101+j*.037,.28,.006,.051,start=.049)
for j in range(3):
    plinth.disc('ink',.494,.066+.132*j,.015,.04,l=.004)
    plinth.disc('lip',.494,.066+.132*j,.008,.043,l=.002)
for x in (.118,.347):
    for y in (.058,.366):
        plinth.disc('band',x,y,.009,.034,l=.004)
# Bent saddle closes the gap from the drop to the ventilated plinth.
wall.slab('iron',rect(3.952,.242,4.111,.37,.029),.203,.005,.016)
for h,r,m in [(.365,.079,'rib'),(.388,.075,'pipe')]:
    rod(m,wall(4.03,h,.147),wall(4.03,h+.025,.147),r)
rod('pipe',wall(4.03,.59,.147),wall(4.03,.385,.147),.073)
# Meter in a raised half-round bezel
def dial(p,x,y):
    # The case follows the chamfer. The scale is wide enough to read at the turn.
    def arc(rx,ry,base):
        return [(x+rx*math.cos(j*math.pi/32),y+base+ry*math.sin(j*math.pi/32)+.07*rx*math.cos(j*math.pi/32)) for j in range(33)]
    p.slab('ink',arc(.579,.312,0),.352,.004,.313,[arc(.381,.169,.062)])
    p.slab('wheel',arc(.549,.292,.013),.366,.003,.351,[arc(.396,.179,.051)])
    p.slab('shadow',[(x-.588,y-.059),(x+.583,y+.013),(x+.583,y+.054),(x-.588,y-.013)],.364,.002,.314)
    p.slab('amber',arc(.404,.178,.042),.344,.003,.33)
    p.line('ink',[(x-.254,y+.127),(x-.154,y+.054)],.012,.348)
    p.line('lip',[(x-.41,y-.014),(x+.434,y+.049)],.006,.368)
    p.line('ink',[(x-.51,y-.045),(x+.527,y+.025)],.008,.369)
    for j in range(1,10):
        a=j*math.pi/10
        p.line('ink',[(x+r*math.cos(a),y+.042+.44*r*math.sin(a)+.07*r*math.cos(a))
                      for r in (.334 if j%2 else .304,.379)],.005,.346)
    p.disc('ink',x-.154,y+.054,.021,.352,l=.003)
    p.disc('lip',x-.154,y+.054,.011,.355,l=.003)
    for side in (-1,1):
        # Sunk bezel screws and the rolled edge of the sight glass.
        p.disc('ink',x+.471*side,y+.125+.033*side,.017,.368,l=.004)
        p.panel('lip',x+.471*side-.009,y+.125+.033*side,.017,.002,.371)
    p.line('lip',[(x+.14,y+.194),(x+.17,y+.172)],.0035,.346)
dial(wall,4.49,2.056)
for x in (4.375,5.568):
    # Form the heel before the hose turns into its wall seat. Both seats
    # project past the bend. The console return shortens the second heel.
    run=.582 if x<5 else .51
    bends=[(0,1.824,.169),(-.014,1.504,.184),(.002,1.406,.195),
           (.021,1.32,.192),(.067,1.246,.184),(.128,1.196,.177),
           (.202,1.16,.167),(.273,1.148,.148),(.352,1.156,.141)]
    path=[wall(x+dx,h,depth) for dx,h,depth in bends]
    hose('hose',path,.064,24,1)
    # The bell is captive under the lip and finishes at the ferrule.
    for m,a,b,r in [('ink',1.62,1.674,.087),('rib',1.627,1.653,.082)]:
        rod(m,wall(x,a,.18),wall(x,b,.18),r,16)
    for j in range(6):
        station=.84+j*1.08
        u=int(station)
        v=station-u
        start,finish=path[u:u+2]
        at=start.lerp(finish,v)
        axis=(path[u+1]-path[max(u-1,0)]).normalized().lerp((path[min(u+2,len(path)-1)]-path[u]).normalized(),v).normalized()
        rod('ink',at-axis*.006,at+axis*.006,.067,24)

    # The rubber finishes inside a turned-down oval bell. The back
    # and front rings run back down to the wall through the ferrule.
    socket=wall(x+run,1.201,.126 if x<5 else .15)
    aim=(-.918*U+.397*wall.n).normalized()
    lateral=V.cross(aim)
    def rim(rx,ry,d,j):
        a=math.tau*j/24
        return socket+d*aim+V*(ry*math.cos(a))+lateral*(rx*math.sin(a))
    rings=[('shadow',.046,.126,-.038),('ink',.052,.132,-.012),
           ('ink',.052,.127,.012),('rib',.047,.115,.021),
           ('ink',.041,.089,.037),('hose',.049,.062,.049)]
    for (mat,rx,ry,d),(_,ax,ay,e) in zip(rings,rings[1:]):
        for j in range(24):
            face(mat,[rim(rx,ry,d,j),rim(rx,ry,d,j+1),rim(ax,ay,e,j+1),rim(ax,ay,e,j)],
                 toward=socket+aim*.32+(rim(rx,ry,d,j)-socket)*5)
    rod('rib',wall(x+run,1.2,.011),socket,.071,14)
    spigot=socket+.048*aim
    # A last rib holds the curved toe against the lip of the ferrule.
    joint=path[-1].lerp(spigot,.56)
    hose('hose',[path[-1],joint+V*.004,spigot],.059,24,1)
    direction=(spigot-path[-1]).normalized()
    rod('ink',joint-.007*direction,joint+.007*direction,.063,14)
    for mat,a,b,r in [('shadow',1.65,1.824,.076),('ink',1.646,1.664,.085)]:
        rod(mat,wall(x,a,.176),wall(x,b,.176),r,16)
# Riveted guard on the vertical service pipe.
for offset in (-.033,.033):
    wall.disc('band',4.03+offset,.305,.018,.205,l=.004)
# The shoulder of the feed seats in the left riser and the console return.
rod('pipe',wall(4.03,.589,.17),wall(6.28,.499,.17),.066,24)
for x in (4.17,4.59,5.04,5.48,5.92):
    rod('band',wall(x,.59-.04*(x-4),.17),wall(x+.027,.59-.04*(x-4),.17),.071)
for x in (4.03,5.48):
    wall.panel('case',x-.083,.33,.166,.34,.18,.03)
    rod('pipe',wall(x,.59-.04*(x-4),.115),wall(x,.59-.04*(x-4),.248),.085)
    wall.disc('band',x,.59-.04*(x-4),.033,.26)

# A narrow console with a kicked-out plinth, an open inspection well,
# three glass readouts, a square matrix and a three-socket connector.
orig=(4.671,0,5.27)
C=Vector((.36,0,.93295))
console=Plane(orig,C,V)
console.panel('iron',0,.53,3.55,2.89)
console.panel('shadow',.01,.527,.449,.007,.029)
console.panel('lip',.015,.536,.443,.004,.031)
console.panel('ink',.18,.617,.282,1.655,.024)
console.panel('lip',.161,.614,.316,.006,.025)
console.panel('shadow',.176,.625,.007,1.662,.028)
console.panel('case',.2,.626,.247,1.626,.026)
console.panel('shadow',.192,.614,.264,.009,.037)
console.panel('lip',.192,.623,.264,.004,.038)
console.panel('lip',.201,.636,.003,1.587,.04)
for i in range(3):
    name=f'screen_console_{i+1}'
    model.node(name)
    console.panel('ink',.228,1.452+.209*i,.219,.183,.03)
    console.panel('screenNavy',.236,1.458+.209*i,.205,.169,.034,node=name)
console.panel('ink',.241,.966,.188,.439,.03)
model.node('screen_matrix')
console.panel('screenGrid',.243,.975,.181,.421,.036,node='screen_matrix')
for i in range(1,6):
    console.panel('ink',.243+i*.03016,.975,.003,.421,.038,node='screen_matrix')
    console.panel('ink',.243,.975+i*.07,.181,.003,.038,node='screen_matrix')
for x,r in ((.279,.037),(.393,.048)):
    console.oval('ink',x,.816,r,r*2.38,.031)
    console.oval('wheel',x,.816,r*.88,r*2.14,.035)
    console.oval('ink',x,.816,r*.793,r*1.92,.036)
    console.oval('wheel',x,.816,r*.738,r*1.78,.037)
    for pivot in (-1,1):
        console.panel('lip',x-.006,.816+pivot*r*2.03,.012,.005,.039)
    if x<.32:
        console.oval('ink',x,.816,.018,.051,.039)
    else:
        for j in range(3):
            a=math.tau*j/3
            console.oval('ink',x+.021*math.sin(a),.816+.054*math.cos(a),.008,.02,.04)
console.panel('ink',.19,2.161,.265,.29,.028)
console.panel('case',.198,2.171,.253,.275,.038)
for x in (.294,.403):
    console.panel('ink',x-.047,2.344,.094,.019,.04,start=.038)
    console.oval('ink',x,2.354,.046,.113,.046)
    console.oval('wheel',x,2.354,.041,.101,.049)
    console.oval('ink',x,2.354,.037,.093,.052)
    console.oval('wheel',x,2.354,.033,.087,.055)
    for j in range(-2,3):
        console.panel('ink',x-.028,2.354+j*.031,.056,.006,.06)
# Fasteners, inset rim and plate return beside the inspection well.
console.panel('ink',.18,.617,.282,.006,.029)
console.panel('iron',.193,.613,.004,1.656,.03)
console.panel('ink',.45,.609,.004,1.683,.032)
for z in (.631,2.234):
    for x in (.197,.446):
        console.disc('ink',x,z,.004,.035,n=8)
console.panel('ink',.478,.58,1.5,2.76,.043)
console.panel('bay',.521,.6,1.44,2.72,.055)
for h in (1.15,1.79,2.43):
    console.panel('slat',.521,h,1.44,.042,.061)
kick=Plane(console(0,.53),-C,(-.933,-1.52,.36))
pit=rect(-.426,.157,-.17,.55)
kick.slab('iron',rect(-3.55,0,0,.634),.022,.004,-.01,[pit])
kick.slab('ink',rect(-.436,.143,-.157,.567),.027,.003,-.04,[pit])
kick.panel('shadow',-.473,.126,.31,.474,-.129,start=-.142)
for j in range(12):
    x=-.409+j*.021
    hose(('redWire','blueWire','limeWire','hose')[j%4],
         [kick(x,.15,-.048),kick(x,.33,-.065),kick(x+.058*math.sin(j),.5,-.063),kick(x,.557,-.086)],.006,6,1)
# The braided bundle wraps the exposed rim and returns into the well.
for j,m in enumerate(('limeWire','redWire','blueWire')):
    hose(m,[kick(-.213+j*.013,.55,-.064),kick(-.176+j*.013,.49,.058),kick(-.125,.394+j*.014,.061),
            kick(-.09,.377+j*.015,.057),kick(-.055,.365+j*.014,.052),
            kick(-.023,.33+j*.014,.041),kick(.008,.311+j*.012,-.021)],.011,8,2)

for x in (-.415,-.397,-.356,-.334,-.206,-.187):
    hose('ink',[kick(x,.167,-.033),kick(x+.004,.41,-.046),kick(x-.003,.568,-.055)],.004,6,1)
hose('pipe',[kick(-.378,.482,-.051),kick(-.36,.519,-.031),kick(-.349,.419,-.044)],.009,7,2)
for j in range(3):
    kick.panel('band',-.231+j*.018,.476,.013,.073,-.046,start=-.122)
# Wrap the plate return around the coloured loom.
for x in (-.42,-.173):
    kick.panel('lip',x,.16,.0035,.38,.028,start=.021)
for t in (.159,.542):
    kick.panel('iron',-.421,t,.248,.005,.031,start=.021)
kick.panel('ink',-.239,.49,.023,.026,.014,start=-.033)
kick.panel('amber',-.236,.496,.014,.016,.023,start=.014)

kick.panel('duct',-.324,.183,.057,.305,-.021,.012,start=-.114)
kick.panel('ink',-.321,.187,.005,.298,-.015,start=-.025)
for j in range(3):
    t=.208+.134*j
    rod('band',kick(-.368,t,-.087),kick(-.326,t,-.087),.028,12)
    rod('pipe',kick(-.364,t,-.087),kick(-.337,t,-.087),.03,12)
    rod('ink',kick(-.182,t,-.097),kick(-.147,t,-.097),.026,10)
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
        u=x+i*w
        face('glass',[p(u+dx,y+dy,.059) for dx,dy in [(-.031,.04),(-.019,.04),(.031,h-.04),(.019,h-.04)]],toward=p(u,y,1))
for u in (-W,W):
    sign=1 if u<0 else -1
    w=side(u,0,sign)
    lo=0 if u<0 else -FAR
    # The port return is set back behind the transverse instrument face.
    lengths=[(lo,FAR)] if u>0 else [(0,2.91),(5.638,FAR-5.638)]
    for offset,width in lengths:
        w.panel('sage',offset,0,width,3.023)
        w.panel('pine',offset,1.244,width,.013,.074)
        w.panel('skirting',offset,.257,width,.013,.074)
        w.panel('skirting',offset,0,width,.265,.06)
    if u>0:
        w.slab('sage',[(0,3),(0,3.46),(-5.5,3.46),(-7.3,3.02),(-7.3,3)],.022)
    else:
        w.panel('sage',0,3,2.91,.46,.022)
        w.slab('sage',[(5.638,3),(5.638,3.46),(7.3,3.02),(7.3,3)],.022)
        w.panel('sage',2.9,3.445,2.741,.018,.016)
    if u<0:

        alcove=side(-3.338,0,1)
        alcove.panel('sage',2.9,0,2.739,2.874)
        alcove.panel('skirting',2.9,0,2.739,.267,.06)
        alcove.panel('pine',2.9,1.268,2.739,.046,.048)
        pane(alcove,3.596,.385,1.934,.771)
        pane(alcove,3.596,1.49,1.934,1.5)
        glazed(alcove,3.603,3.088,1.927,.227)
        end(2.9).panel('sage',-3.338,0,1.024,2.874)
        alcove.panel('sage',2.9,2.87,2.744,.586)
        end(2.9).panel('sage',-3.338,2.87,1.024,.592)
        for h,m in [(0,'tile'),(3.454,'sage')]:
            face(m,[A(a,h,b) for a,b in [(-3.338,2.9),(-3.338,5.64),(-W+.05,5.64),(-W+.05,2.9)]],toward=A(0,1,4))
    for j,(a,b) in enumerate([(0,2),(2,3.61),(3.61,4.505),(4.505,6.47),(6.47,7.3)]):
        if u<0 and j==2:
            continue
        if u<0 and j==1:
            b=2.9
        if u<0 and j==3:
            a=5.65
        k=a if u<0 else -b
        pane(w,k+.083,.452,b-a-.15,.72)
        pane(w,k+.08,1.389,b-a-.14,1.192 if j<3 else 1.463 if u>0 and j==3 else 1.414)
        if j==3:
            glazed(w,k+.062,2.903 if u>0 else 2.844,b-a-.12,.154)
        else:
            glazed(w,k+.062,2.674 if j<3 else 2.817,b-a-.12,.17)
    x=.97 if u>0 else -2.27
    pane(far,x,1.245,1.30 if u>0 else .51,1.49)
    pane(far,x,.361,1.30 if u>0 else .51,.66)
    glazed(far,x,2.795,1.34 if u>0 else .51,.20)
    far.panel('skirting',.35 if u>0 else -W,0,1.99 if u>0 else .62,.23,.065)
    # Forward transverse pilasters
    front=end(5.661 if u<0 else 4.49)
    x=-3.34 if u<0 else W-.032
    front.panel('sage',x,0,1,3.374)
    front.panel('pine',x+.968 if u<0 else x,0,.032,3.374,.065)
    front.panel('skirting',x,0,1,.26,.052)
    pane(front,x+.11,.388,.76,.749)
    pane(front,x+.11,1.382,.76,1.62)
    glazed(front,x+.08,3.085,.83,.205)
# Near transverse service faces stand forward of the side lining.
for sign,depth,station in [(-1,2.334,5.638),(1,2.266,4.58)]:
    front=end(station)
    x=-3.338 if sign<0 else depth
    span=1.004 if sign<0 else W-depth
    front.panel('sage',x,0,span,3.46 if sign<0 else 2.94,.03)
    front.panel('skirting',x,0,span,.265,.05)
    front.panel('pine',x,1.291 if sign<0 else 1.264,span,.026,.043)
    if sign<0:
        pane(front,x+.024,.405,span-.17,.736)
        pane(front,x+.023,1.473,span-.17,1.515)
        glazed(front,x+.025,3.073,span-.154,.244)
        # Tie the return into the rebate and ceiling spring.
        front.panel('iron',x,3.36,span,.014,.048)
        front.panel('pine',x,1.298,span,.017,.05)
        front.panel('lip',x,.267,span,.01,.056)
        front.panel('pine',x,3.421,span,.021,.051)
        front.panel('pine',x+span-.023,0,.023,3.435,.057)
        front.panel('sage',x+span-.041,.265,.013,3.159,.061)
        front.panel('ink',x,3.411,span,.009,.056)
        front.panel('pine',x,3.343,span,.014,.049)
        front.panel('skirting',x,.25,span,.013,.055)
    else:
        front.panel('skirting',x,0,.065,2.72,.065)
        front.panel('pine',x+.062,0,.01,2.72,.065)

# Panelled lining in the sightline across the turn.
for j in range(5):
    t0,t1=[(0,2.05),(2.05,4.48),(4.48,5.91),(5.91,6.41),(6.41,7.30)][j]
    for i in range(20):
        def crown(k,t):
            u=(k-10)*.117
            return A(u,3.539-.336*u*u+.153*(7.30-max(t,3)),t)
        for m,lo,hi in [('vault',t0,t0+.057),('lampMint',t0+.057,t1)]:
            face(m,[crown(i,lo),crown(i+1,lo),crown(i+1,hi),crown(i,hi)],toward=A(0,1,lo))
    for sign in (-1,1):
        s=patch(A(sign*1.17,3.096+.146*(7.30-max(t0,3)),t0),A(sign*1.17,3.096+.146*(7.30-max(t1,3)),t1),A(sign*W,3.02+.186*(7.3-max(t1,5.5)),t1),A(sign*W,3.02+.186*(7.3-max(t0,5.5)),t0),A(0,0,2))
        # The sloping ceiling twists as the corridor narrows. Tesselate
        # the backing at the same pitch as the lamps, rather than cutting
        # across the plated span with a single diagonal.
        for a,b in ((0,.5),(.5,.5)):
            s('vault',a,0,b,1)
        if sign>0 and j==3:
            s('night',.016,.038,.961,.94,.048)
            s('ink',.008,.021,.986,.973,.046)
            for l in range(4):
                rod('beam',A(1.36+l*.24,3.216-l*.026,5.91),A(1.36+l*.24,3.36-l*.03,5.91),.024,6)
                rod('pipe',A(1.32+l*.24,3.209-l*.026,t0+.065),A(1.32+l*.24,3.175-l*.026,t1-.044),.031)
        else:
            for a,b in [(0,.478),(.52,.48)] if j==2 or (j==4 and sign>0) else [(0,1)]:
                s('lampSide',a+.033,.072,b-.064,.856,.042,.04)
                s('ink',a+.025,.061,b-.047,.011,.043)
                s('pine',a+.026,.921,b-.049,.014,.043)
                s('vault',a+.025,.072,.009,.846,.043)
for t in (1,2,3,4.63,5.675,6.51):
    strip('tileSeam',A(-W,0,t)[::2],A(W,0,t)[::2],.018)
for u in (-2.34,-1.228,.694,1.79):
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
    w.line('night',[(x+.194,y+.178),(x+.222,y+.126),(x+.253,y+.194),(x+.29,y+.12)],.011,.111)
    w.line('glass',[(x+.196,y+.217),(x+.249,y+.106)],.006,.106)
station(far,.404,2.334)
far.line('ink',[(.495,2.431),(.811,2.431),(.811,2.566)],.009,.118)
far.line('glass',[(.55,2.53),(.616,2.447)],.008,.125)
for x in (.439,.84):
    for h in (2.38,3.089):
        far.disc('ink',x,h,.011,.102,n=8)
        far.disc('lip',x-.002,h+.003,.005,.104,n=7)
far.panel('pine',.413,1.85,.469,.395,.066,.056)
far.panel('cable',.44,1.876,.414,.332,.078)
for j in range(6):
    far.panel('ink',.448,1.874+j*.053,.404,.046,.083)
    far.slab('duct',rect(.45,1.881+j*.053,.85,1.911+j*.053,.004),.093,.003,.078)
    far.panel('lip',.453,1.901+j*.053,.39,.006,.09)
# Recess the amber call lamp under a rolled lip with a short reflection.
far.disc('iron',.67,1.558,.144,.061,l=.04)
far.disc('ink',.67,1.558,.13,.081)
far.disc('copper',.67,1.558,.095,.101)
far.disc('amber',.64,1.592,.02,.112,l=.003)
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
sw=side(W,-.026,-1)
sw.panel('pine',-4.75,1.52,.225,.816,.109)
for j in range(16):
    y=1.556+.048*j
    face('lampRuby',[sw(x,h,.113) for x,h in [(-4.696,y),(-4.562,y+.014),(-4.562,y+.049),(-4.696,y+.035)]],toward=A(0,1,3))
for y,m in ((2.395,'pine'),(2.68,'plum'),(1.21,'cable')):
    sw.panel(m,-4.763,y,.236,.17,.102)

sw.panel('skirting',-4.56,0,.078,3.026,.090)
port=side(-W,0,1)
port.panel('case',6.33,1.22,.998,1.14,.089)
port.disc('ink',6.366,1.99,.124,.112)
port.disc('copper',6.366,1.99,.102,.146)
for i in range(3):
    port.disc(('lampRuby','copper','lampSignal')[i],6.49+i*.119,1.37,.033,.117)
hose('redWire',[A(-1.865,3.142,6.06),A(-1.773,2.72,6.1),A(-1.839,1.875,6.15),A(-2.29,1.694,6.5)],.043,8,4)
rod('shadow',A(.936,3.508,4.728),A(.936,3.559,4.728),.041,12)
for u in (-1.865,1.075):
    rod('shadow',A(u-.08,3.142,6.06),A(u+.096,3.142,6.06),.042)
    rod('shadow',A(u,3.092,6.06),A(u,3.296,6.06),.038)
# Supply, return and hanging data cable overhead
for x in (0,-.648):
    far.disc('duct',x,3.146,.152,.125)
    spine=[A(x,3.146,7.3),A(x,3.165,5.13),A(x,3.192,3.89),A(x,3.192,.066)]
    if not x:
        spine=[A(0,3.146,7.3),A(.205,3.16,4.956)]
        # A quarter bend with clearance inside the inner radius.
        for i in range(1,9):
            a=math.pi*i/16
            spine.append(A(.005+.20*math.cos(a),3.16,4.956-.20*math.sin(a)))
        spine.append(A(-.648,3.161,4.756))
    hose('duct',spine,.1,20,2)
    for j in ((0,len(spine)-2) if x==0 else range(len(spine)-1)):
        v=Vector(spine[j+1])-Vector(spine[j])
        p=Vector(spine[j])+v*.67
        rod('ink',p,p+v.normalized()*.012,.105,18)
# Retaining ferrules on the turn and the supply pipe.
for x in (-.648,0):
    for d,r,m in ((7.127,.153,'ink'),(7.095,.138,'wheel'),(7.058,.116,'shadow')):
        rod(m,A(x,3.146,d),A(x,3.146,d+.039),r,20)
for x in (-.43,-.041):
    rod('ink',A(x,3.161,4.756),A(x+.009,3.161,4.756),.103,24)
for t in (6.71,):
    rod('duct',A(-.65,3.339,t),A(.615,3.339,t),.085,24)
    # Land both ends of the high cross-feed on the vault.
    for u in (-.65,.597):
        rod('band',A(u,3.339,t),A(u,3.539-.336*u*u+.153*(7.3-t)+.003,t),.052)
    rod('ink',A(.45,3.339,t),A(.46,3.339,t),.087,16)
hose('cable',[A(.234,3.14,4.762),A(.469,2.836,4.412),A(.736,2.904,4.422),A(.853,3.422,4.706),A(.946,3.533,4.728)],.024,9,4)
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
# The return shares its ceiling with the cross aisle. Draw the crown
# continuously through the reveal, then taper the lights into the far wall.
for j in range(2):
    a=7.3+j*.56
    for m,l,h in [('vault',a,a+.044),('lampMint',a+.044,a+.56)]:
        face(m,[A(q,2.554,t) for q,t in [(-1.57,l),(.18,l),(.18,h),(-1.57,h)]],toward=A(0,1,7))
face('vault',[A(-1.57,2.56,7.3),A(.18,2.56,7.3),A(.18,2.56,8.42),A(-1.57,2.56,8.42)],toward=A(0,0,8))

# Keep the first section above the return coffer sightline. Past the
# starboard shoulder the ribs tighten into a short perspective return.
def continuation(u,t):
    f=(t-8.42)/5.55
    tail=max(0.,(t-11.58)/2.39)
    half=1.044-.44*f
    # Sweep the last four bays into the glazed side of the turn.
    bend=max(0.,(t-12.18)/1.79)
    z=-.77+.165*f+u*half-.49*bend
    if t>=12.18:
        # Extend the concealed end past the shoulder so the reverse of
        # the glass panel sits behind the louvre frame from either side.
        z+=.617*(1-bend)*(u+1)*.5
    height=2.63+.138*min(1.,t-8.42)-.082*u*u-.862*tail
    # The left shoulder clears the tall end of the transverse light.
    if t<=12.18:
        height=max(height,2.404-.069*(t-10.4)-.253*z)
    # Rebate the folded sheet along the wall to keep the outer trim
    # inside the shoulder. The survey section stays at the same station.
    rebate=.139*(1-bend)*max(0.,u) if t>=12.18 else 0.
    return A(z,height,t+rebate)

stations=(8.42,9.67,11.23,12.18,12.734,13.222,13.628,13.97)
for a,b in zip(stations,stations[1:]):
    for j in range(4):
        u=-1+j/2
        for m,l,h in [('vault',a,a+.095),('lampMint',a+.095,b)]:
            face(m,[continuation(q,t) for q,t in [(u,l),(u+.5,l),(u+.5,h),(u,h)]],toward=A(0,1,9))
    for sign in (-1,1):
        p,q=continuation(sign,a),continuation(sign,b)
        def outer_rail(t):
            return Vector(continuation(sign,t))+Vector((0,-.128,.104*sign))*(1-.146*(t-8.42))
        rim_mat='back' if sign<0 and a>=12.18 else 'lampSide'
        face(rim_mat,[p,q,outer_rail(b),outer_rail(a)],toward=A(0,1,9))
        if sign>0 and a>=12.18:
            face('beam',[outer_rail(a),outer_rail(b),Vector(q)+Vector((0,.5,0)),Vector(p)+Vector((0,.5,0))],
                 toward=A(-1,2,6))
        rod('vault',p,outer_rail(a),.019,4)
        rod('vault',p,q,.021,5)
        rod('pine',outer_rail(a),outer_rail(b),.021,4)
rod('vault',A(-1.55,2.552,8.407),A(.151,2.552,8.407),.024,8)
# The return beam closes the slot along the open edge. Its lower
# flange has the same rake as the back bulkhead.
# Three recessed lamps share the splayed beam at the turn.
def coffer(x,y,depth=0):
    return (x,2.31-.087*x+y,.586+depth)

# Share the flange across the lamps so there is no slit at either corner.
face('beam',[coffer(x,h,-.335*h) for x,h in [(-1.86,0),(1.87,0),(1.87,.806),(-1.86,.806)]],toward=(0,1,5))
# Close the end of the beam with short returns at the two shoulders.
# Their rear edge stops ahead of the longitudinal lighting.
for a,b in ((-1.86,1.87),(1.87,2.56)):
    face('beam',[coffer(a,0),coffer(b,0),coffer(b,.094,-.46),coffer(a,.094,-.46)],toward=(0,1,5))
face('beam',[coffer(x,h,-.335*h) for x,h in [(1.87,0),(2.56,0),(2.56,.66),(1.87,.66)]],toward=(0,1,5))
# The beam ends in a single folded gusset against the right chamfer.
# Its lower edge drops faster past the last glazing bar.
gusset=[(1.14,-.007),(1.436,-.089),(1.686,-.189),
        (1.846,-.257),(1.873,.091),(1.14,.091)]
face('beam',[coffer(x,y,-.018) for x,y in gusset],toward=(0,1,5))
face('beam',[coffer(x,y,.008) for x,y in gusset],toward=(0,1,-2))
for (x,y),(u,v) in zip(gusset,gusset[1:]+gusset[:1]):
    face('ink',[coffer(x,y,-.018),coffer(x,y,.008),coffer(u,v,.008),coffer(u,v,-.018)],toward=coffer(x+v-y,y+x-u))
# Narrow return over the seam at the end of the side light.
face('beam',[coffer(1.287,-.033),coffer(1.575,-.205),coffer(1.95,-.327),
             coffer(1.95,.056),coffer(1.287,.056)],toward=(0,1,5))
# The folded back lip masks the small step between the beam and the
# backing plates without extending over the crossing vault.
face('beam',[(x,h,-3.659) for x,h in [(-2.45,3.135),(2.48,2.716),
             (2.48,3.17),(-2.45,3.34)]],toward=(0,1,4))
# Continue the rake of the coffer into the back of the first chamfer.
# The cheek meets the top of the riser and the shoulder lamp folded above it.
def cheek_tip(x):
    return 2.401-.184*x

apron=[(1.134,cheek_tip(1.134)),(1.719,cheek_tip(1.719)),
       (1.849,1.984),(1.849,1.621),(1.666,1.639),(1.134,2.003)]
for mat,z,look in [('back',.695,5),('back',.459,-4)]:
    face(mat,[(u,h,z) for u,h in apron],toward=(0,1,look))
for (u,h),(v,k) in zip(apron,apron[1:]+apron[:1]):
    face('back',[(u,h,.459),(v,k,.459),(v,k,.695),(u,h,.695)],toward=(u+k-h,h+u-v,.54))
rod('ink',coffer(-1.86,0),coffer(1.87,0),.011,6)
for a,b,lean in [(-1.79,-.589,.028),(-.589,.241,.088),(.241,1.87,.914)]:
    for m,d,l in [('ink',.015,0),('lampSea',.023,.018)]:
        face(m,[coffer(x,h,d-.335*h) for x,h in [(a+.058+l,.127+l),(b-.058-l,.127+l),
                                           (b-.058-l-.074,.529-l),(a+.058+l+lean,.529-l)]],toward=(0,1,5))

# Overhead feed and the tee just beyond its first restraining collar.
def feed(t):
    return A(-.142-.089*(t-7.36),2.49+.021*(t-7.36),t)
hose('duct',[feed(7.36),feed(10.4),A(-.588,2.468,12.18),A(-.767,2.139,13.1),A(-1.106,1.898,13.91)],.073,12,1)
for t in (7.97,8.96,10.32):
    rod('ink',feed(t),feed(t+.037),.081,10)
rod('band',A(-.102,2.668,8.53),A(-.102,2.747,8.53),.061,10)
hose('duct',[feed(8.62),A(-.102,2.516,8.62),A(-.101,2.533,8.57),A(-.101,2.745,8.53)],.044,10,2)

# Short raised ribs separate the glass bands behind the arch.
for u in (-1.529,.141):
    for t in (7.49,7.86,8.23):
        rod('ink',A(u,.26,t),A(u,2.463,t),.012,6)
        rod('pine',A(u-.008,.26,t),A(u-.008,2.463,t),.008,5)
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
cross=ReturnWall((3.75,0,0),(0,0,1),V)
cross.panel('rib',-3.74,0,4.19,3.32)
cross.panel('lower',-3.73,.13,4.15,.44,.04)
for x in (-3.71,-2.28,-.85):
    cross.panel('shadow',x,.64,1.27,1.77,.043)
    cross.panel('bay',x+.037,.685,1.19,1.68,.051)
    for y in (1.095,1.51,1.923):
        cross.panel('slat',x+.037,y,1.19,.054,.058)
    cross.panel('slope',x,2.49,1.27,.66,.043)
# Receding glazed panels and floor behind the T.
cross.panel('pine',-3.55,0,3.57,2.86,.071)
# A glazed bend under the end light. The last jamb hides the wall seam.
for i in range(12):
    z=-2.72+i*.225
    cross.panel('ink',z,.044,.225,2.776,.088)
    cross.panel('aqua',z+.012,.082,.204,2.71,.094)
    cross.panel('pine',z,1.16,.227,.023,.098)
    cross.panel('skirting',z,.004,.226,.085,.104)
    cross.panel('lampWindow',z+.016,2.38,.19,.125,.104)
    cross.panel('pine',z,2.528,.226,.044,.11)
# At the bend the light follows a curved return into the transom.
# Narrower glass and a deeper reveal at each station continue the vault.
def soffit(s,u):
    x=3.412+.105*s
    centre=-1.698-.408*s
    width=.717-.648*s
    return (x,2.098-.839*s-.099*u*u*(1-.42*s),centre+width*u)

# Close the last curved pane onto the folded return at the end station.
for j in range(6):
    u=j/3-1
    face('lampMint',[continuation(u,13.97),continuation(u+1/3,13.97),
                     soffit(0,u+1/3),soffit(0,u)],toward=A(0,1,7))
    rod('vault',soffit(0,u),soffit(0,u+1/3),.012,5)
for start,stop in ((0,.38),(.38,.70),(.70,.90),(.90,1)):
    for j in range(6):
        u=j/3-1
        for mat,a,b in [('vault',start,start+.018),('lampMint',start+.018,stop)]:
            face(mat,[soffit(a,u),soffit(a,u+1/3),soffit(b,u+1/3),soffit(b,u)],toward=A(0,1,6))
    for sign in (-1,1):
        p,q=soffit(start,sign),soffit(stop,sign)
        rod('vault',p,q,.021,6)
        bend_panel=patch((p[0],0,p[2]),(q[0],0,q[2]),q,p,A(-1.83,1,10))
        bend_panel('pine')
        bend_panel('aqua',.058,.044,.879,.861,.009)
        bend_panel('lampWindow',.085,.82,.814,.069,.015)
        bend_panel('lip',0,0,1,.049,.018)
        bend_panel('vault',.024,.425,.965,.022,.02)
        bend_panel('ink',.02,.021,.04,.941,.022)
# The left edge of the light turns down into a bank of slender louvres.
# Fold the inside rail against the end of the tee, behind the cross aisle.
# Every post clears the sightline past the first chamfer in the wide view.
for i in range(6):
    u=-2.927+i*.188
    cross.panel('vault',u,0,.188,1.858,.181)
    cross.panel('aqua',u+.018,.063,.151,1.75,.185)
    cross.panel('lampWindow',u+.02,1.495,.148,.105,.191)
    cross.panel('ink',u,.066,.015,1.8,.19)
    cross.panel('skirting',u,0,.186,.068,.194)
    cross.panel('vault',u,.72,.187,.028,.192)
for j in range(6):
    z=-3.037+j*.209
    cross.panel('pine',z,0,.21,2.18,.135)
    cross.panel('aqua',z+.019,.081,.173,1.995,.14)
    cross.panel('skirting',z,0,.21,.079,.142)
    cross.panel('lampWindow',z+.021,1.81,.17,.099,.144)
# Splay the soffit over the turn. The top of the glass follows the bend.
# The wing of the turn carries the green lights down onto the return.
for i in range(4):
    t=12.18+i*.438
    p,q=continuation(-1,t),continuation(-1,t+.438)
    # Taper the light toward its inside jamb.
    def hinge(v):
        return (v[0],v[1]-.201,v[2]-.44)
    top=patch(hinge(p),p,q,hinge(q),A(-2,1,9))
    top('pine')
    # Outer casing of the recessed shoulder viewed from the cross aisle.
    face('back',[Vector(v)+Vector((0,.024,0)) for v in (hinge(p),hinge(q),q,p)],
         toward=(0,3,-3))
    if i>0:
        top('lampSide',.058,.076,.884,.846,.017)

# Raked glazed return on the far side of the corner.
for a,b in zip(stations[3:],stations[4:]):
    p,q=continuation(1,a),continuation(1,b)
    surface=patch((p[0],0,p[2]),(q[0],0,q[2]),q,p,A(-1,1,4))
    surface('ink')
    surface('aqua',.075,.068,.874,.866,.01)
    surface('pine',.01,.51,.96,.018,.018)
    surface('skirting',0,0,1,.056,.019)
    surface('lampWindow',.07,.858,.87,.062,.021)
    surface('ink',0,.064,.083,.895,.024)
    surface('aquaEdge',.079,.064,.022,.895,.025)
# The deck joints turn under the last light. Their trim is flush with
# the cross-aisle plates.
# Keep the end panel joints in scale with the receding side rail.
for j in range(2):
    u=-1.06+.19*j
    cross.panel('pine',u,.069,.012,1.72,.102)
    cross.panel('aquaEdge',u+.012,.074,.007,1.691,.104)
for t in stations:
    right_joint=.046 if t<=12.18 else -.16-.37*(t-12.18)
    strip('tileSeam',(-2.56,t-10.4),(right_joint,t-10.4),.034,.008)
    strip('aquaEdge',(-2.59,t-10.382),(right_joint,t-10.382),.009,.009)
for x in (-2.11,-1.44,-.789):
    strip('tileSeam',(x,-2.59),(x+.085,3.49),.02,.011)

# A dark cheek and regularly spaced mullions continue down the inside
# of the far return. The posts sit behind the crossing and the glazing
# follows the pitch of the outer lamp rail.
for i in range(3):
    u=-1.61+i*.157
    cross.panel('ink',u,.046,.163,1.912,.119)
    cross.panel('aqua',u+.012,.073,.142,1.872,.124)
    cross.panel('pine',u+.004,1.1,.163,.022,.129)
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
face('beam',[rb[3],console(0,4.087),console(3.55,3.42),(6.42,3.36,9.25),(3.13,3.16,9.25)],toward=(0,0,5))
# A continuous ceiling pan backs the seams between the raked roof sheets.
# Inside closure along the outboard edge of the two ceiling lights.
roof_end=(3.13,3.16,9.25)
for a,b in [(rb[3],console(0,4.087)),(console(0,4.087),console(3.55,3.42)),
            (console(3.55,3.42),(6.42,3.36,9.25)),((6.42,3.36,9.25),roof_end),(roof_end,rb[3])]:
    face('beam',[a,b,(4.35,3.78,6.14)],toward=(3,0,6))
face('beam',[(3.58,3.56,3.67),(6.38,4.06,2.72),(6.38,3.59,9.24),(3.58,3.39,9.24)],toward=(5,1,5))
face('beam',[riser,shoulder,rb[3]],toward=(0,0,6))
face('beam',[shoulder,console(0,4.087),rb[3]],toward=(0,0,6))
face('iron',[console(0,3.42),console(0,4.087),console(3.55,3.42)],toward=console(0,3,1))
# The service housing and console meet at a pitched return.
cheek=wall(6.28,3.32,.231)
case_top=wall(6.289,4.181,.48)
# The toe returns independently. The console side lands beyond the last
# circular boss on the service wall, which leaves the right port exposed.
heel=wall(6.28,0,.231)
face('iron',[console(0,.53),kick(0,.634),heel,console(0,3.42)],toward=(8,1,4))
face('iron',[heel,cheek,console(0,3.42)],toward=(8,1,4))
face('iron',[heel,wall(5.7,0),wall(5.7,3.32),cheek],toward=(8,1,4))
face('iron',[wall(5.7,3.32),wall(6.138,3.32),cheek],toward=(8,1,4))
face('iron',[wall(6.138,3.32),case_top,cheek],toward=(8,1,4))
face('iron',[cheek,case_top,console(0,4.087)],toward=(8,1,4))
face('iron',[cheek,console(0,4.087),console(0,3.42)],toward=(8,1,4))
floor('steel',[(3.2,3.78),(6.42,2.13),(9.856,1.55),(8.97,5.44),(6.42,9.25),(6.42,5.84)])

# The small inspection details on 31: pipe clip, cable grommet and case returns.
wall.panel('rib',5.57,0,1.128,3.32,.043)
for x in (4.03,5.48):
    rod('wheel',wall(x,.59-.04*(x-4),.016),wall(x,.59-.04*(x-4),.24),.086,10)
    for j in range(5):
        a=math.tau*j/5
        wall.disc('lip',x+.06*math.sin(a),.59-.04*(x-4)+.06*math.cos(a),.012,.261,n=7)
hose('wheel',[wall(5.42,.49,.208),wall(5.39,.602,.223),wall(5.48,.647,.212),wall(5.54,.513,.184)],.018,7,3)

for x in (2.94,3.16):
    rod('iron',inlet(x),inlet(x+.019),.08,14)
wall.panel('ink',.304,1.015,.268,.395,.026)
wall.panel('shadow',.338,1.064,.208,.069,.039,start=.035)
for j in range(4):
    wall.panel('ink',.374+j*.039,1.074,.007,.05,.05,start=.039)
for j in range(2):
    wall.disc('ink',.375+.078*j,1.329,.029,.04,l=.003)
# Toe plinth has a complete side and a ring on the top edge of the inspection hole.
face('iron',[console(0,0),kick(0,.634),kick(0,0)],toward=(2,0,4))
kick.panel('rib',-1.94,.07,1.435,.515,.038)
kick.panel('slope',-1.918,.09,1.38,.47,.046)
for i in range(2):
    kick.disc('pipe',-.281,.28+i*.14,.047,-.073)

kick.disc('pipe',.01,.331,.044,.04,l=.046)
kick.disc('copper',-.23,.504,.009,.025,l=.004)
rod('band',kick(.01,.327,.02),plinth(1.584,.181,.033),.028,12)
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
    rod('band',A(1.36+.24*j,3.209-.026*j,5.78),A(1.36+.24*j,3.206-.026*j,5.839),.045,8)
rod('copper',A(1.6,3.146,5.84),A(1.74,3.146,5.84),.038,8)

# Cleaning gear on the tiled deck; independent of the wall and of one another.
add('pail',kit.move(kit.lathe([(0,0),(.17,0),(.233,.472),(.239,.49),(.214,.49),(.15,.041),(0,.041)],24),*A(1.412,.019,5.996)),'bucket',48)
add('cable',kit.move(kit.lathe([(.224,.453),(.24,.462),(.24,.494),(.21,.494),(.21,.475)],24),*A(1.412,.019,5.996)),'bucket',48)
add('bottle',kit.cylinder(.211,.012,at=A(1.412,.455,5.996),segments=24,bevel=0),'bucket')
rod('mop',A(1.352,.427,5.876),A(1.483,2.534,5.807),.025,12,'mop')
rod('ink',A(1.483,2.532,5.807),A(1.483,2.555,5.807),.027,10,'mop')
# Waterline, rolled foot and an articulated bail that folds against the pail.
for u in (-1,1):
    rod('cable',A(1.412+u*.197,.398,5.996),A(1.412+u*.236,.398,5.996),.03,24,'bucket')
    rod('ink',A(1.412+u*.235,.398,5.996),A(1.412+u*.246,.398,5.996),.019,24,'bucket')
handle=[A(1.412+.238*math.cos(a),.398-.19*math.sin(a),5.996-.211*math.sin(a))
        for a in (math.pi*j/18 for j in range(19))]
add('cable',kit.tube(handle,.008,24,1),'bucket',55)
for j in range(7):
    a=math.tau*j/7
    rod('tileSeam',A(1.35,.434,5.876),A(1.35+.045*math.cos(a),.25,5.876+.06*math.sin(a)),.016,6,'mop')
for x,t,r in [(.417,6.875,.049),(.551,6.779,.014),(1.355,4.947,.075),(1.474,4.887,.021),(-.52,5.82,.026)]:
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
    wall.disc('ink',4.15+i*.162,1.841,.009,.304,l=.004)

for x in (.8,.96):
    rod('band',wall(.203,2.823,x),wall(.203,2.823,x+.025),.116)
for x,y in ((1.234,.399),(3.184,4.088),(-.81,1.5)):
    deck.disc('lip',y,x,.027,.009,l=.002)
face('trim',[(1.31,.007,.36),(1.32,.007,.531),(.963,.007,.41)],toward=(0,1,0))
# Border continues underneath the inspection well.
foot=kick(0,.634)
strip('ink',(foot.x-.342,foot.z-.136),(foot.x+.645,foot.z+2.56),.306,.006)
strip('trim',(foot.x-.342,foot.z-.136),(foot.x+.645,foot.z+2.56),.28,.008)

# Follow the wall tangent under the hatch and stop at the vent box.
for a,b in ((wall(-.26,0),wall(3.83,0)),(wall(3.83,0),plinth(0,0,.07))):
    strip('ink',a[::2],b[::2],.437,.012)
    strip('trim',a[::2],b[::2],.42,.013)

face('iron',[wall(6.7,0),wall(6.7,3.98),wall(5.65,3.948,.557),wall(5.65,0,.557)],toward=(0,1,5))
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
sw.panel('sage',-4.88,0,.54,2.991,.084)
sw.panel('skirting',-4.88,0,.54,.265,.076)
sw.panel('pine',-4.764,1.51,.26,.842,.105)
sw.panel('ink',-4.738,1.535,.205,.79,.11)
for i in range(4):
    face('beam',[A(1.34+i*.233,3.19,5.787),A(1.34+i*.233,3.156,6.246),
                 A(1.358+i*.233,3.156,6.246),A(1.358+i*.233,3.19,5.787)],toward=A(0,1,5))
for u in (-1.17,1.17):
    hose('pine',[A(u,3.70,0),A(u,3.70,3),A(u,3.096,7.3)],.036,7,1)
# Keep the crown rings tangent to the glazing, with dark gaskets.
for t in (4.985,5.949,7.111):
    hose('vault',[A(u,3.395-.322*u*u+.153*(7.3-t),t) for u in [-1.17+i*.195 for i in range(13)]],.034,6,1)
for u in (-2.31,2.31):
    rod('pine',A(u,.297,5.644 if u<0 else 0),A(u,.297,7.3),.022,6)
    rod('pine',A(u,1.246,5.644 if u<0 else 0),A(u,1.246,7.3),.023,6)
for t in (1,2,3,4.63,5.675,6.51):
    strip('aqua',A(-W,0,t+.021)[::2],A(W,0,t+.021)[::2],.016,.003)
for u in (-2.34,-1.228,.694,1.79):
    strip('aqua',A(u+.016,0,0)[::2],A(u+.016,0,7.3)[::2],.013,.003)
rod('duct',A(1.39,3.118,5.94),A(2.18,3.038,5.94),.021,7)
hose('cable',[A(1.665,3.142,5.76),A(1.788,3.029,5.80),A(1.838,3.114,5.80)],.017,7,3)
for u in (-1.57,.18):
    rod('pine',A(u,0,7.386),A(u,2.49,7.386), .028,7)
for x in (-.32,-.648):
    # Straps turn up from the outside of the pipe to an overhead lug.
    h=3.146+(7.3-6.51)*.009
    u=.079 if x>-.5 else x
    rod('band',A(u,h,6.51),A(u,h,6.56),.107,24)
    box('iron',A(u,(h+3.54)/2,6.535),(.048,3.54-h,.038),.004)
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
# Fold the rising roof over the lip of the service cabinet.
hood=[riser,wall(6.184,4.192),case_top,wall(3.52,4.06,.48)]
eye=wall(4,1,1)
for m,loop in [
    ('beam',hood),
    ('rib',[wall(3.52,3.32),wall(6.138,3.32),hood[1],riser]),
    ('rib',[riser,corner,hood[1]]),
    ('rib',[corner,wall(6.7,3.32),wall(6.138,3.32)]),
    ('rib',[corner,wall(6.138,3.32),hood[1]]),
    ('rib',[hood[1],wall(6.138,3.32),case_top]),
    ('rib',[riser,hood[3],wall(3.52,3.32)]),
    ('rib',[wall(3.52,3.32),wall(.01,3.32),riser]),
    ('beam',[hood[3],case_top,shoulder]),
    ('beam',[case_top,console(0,4.087),shoulder]),
    ('beam',[riser,hood[3],shoulder])]:
    face(m,loop,toward=eye)

face('ink',[(3.01,.016,3.661),(3.26,.016,3.601),(3.27,.016,3.79),(3.10,.016,3.975),(2.964,.016,3.876)],toward=(2,1,5))
face('trim',[(3.012,.017,3.674),(3.25,.017,3.618),(3.26,.017,3.79),(3.098,.017,3.964),(2.973,.017,3.87)],toward=(2,1,5))
face('rib',[console(3.55,.53),kick(-3.55,.634),console(3.55,0)],toward=(0,1,4))
face('beam',[lc[3],(3.13,3.16,9.25),(6.42,3.36,9.25)],toward=(0,1,5))

for a,b in ((ra,la),(rb,lb)):
    rod('beam',a[3],b[3],.042,6)
for x in (1.4,1.51,1.62):
    rod('ink',wall(.203,2.823,x),wall(.203,2.823,x+.009),.115)
rod('ink',A(1.665,3.189,5.84),A(1.665,3.369,5.76),.019)
rod('ink',A(1.838,3.172,5.85),A(1.838,3.355,5.80),.019)
# Bay service wiring, clamping hoop and the emergency indicator surround.
for i in range(2):
    rod('iron',A(1.37,3.137,5.98+i*.231),A(2.075,3.075,5.98+i*.231),.018,10)
    for j in range(4):
        u=1.36+.24*j
        rod('band',A(u,3.199-.026*j,5.97+i*.231),A(u,3.175-.026*j,5.855+i*.231),.042,10)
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
    hose(('cable','redWire','duct')[i],[A(1.51+i*.033,3.17,6.03),A(1.7+i*.038,3.153,6.025),
         A(1.761+i*.031,3.033,6.029),A(1.823+i*.031,3.032,6.038),A(1.932+i*.036,3.138,6.05)],.011,7,3)
for j in range(3):
    rod('band',A(1.36+.24*j,3.21-.026*j,6.104),A(1.36+.24*j,3.199-.026*j,6.17),.044,10)
for j in range(3):
    for x in (1.69,2.088):
        far.disc('ink',x,1.474+j*.195,.009,.116,n=8)
for j in range(6):
    far.panel('skirting',.453,1.909+j*.053,.372,.005,.091)
for x in (.439,.832):
    for y in (1.899,2.182):
        far.disc('ink',x,y,.011,.088,n=8)
for sign in (-1,1):
    for t in (5.87,6.47,7.3):
        rod('vault',A(sign*W,3.02+.186*(7.3-t),t),A(sign*1.17,3.096+.146*(7.30-max(3,t)),t),.025,6)
    for t in (1.85,3.21,4.48):
        rod('vault',A(sign*W,3.35,t),A(sign*1.17,3.1+.146*(7.30-max(3,t)),t),.025,6)

# Cover rails, rib fasteners, and the small cable glands.
for j in range(4):
    for i in range(2):
        u=1.357+.24*j
        rod('pipe',A(u,3.18-.026*j,5.953+.244*i),A(u,3.18-.026*j,6.01+.244*i),.039,10)
for i in range(3):
    far.panel('ink',.535+i*.076,2.314,.014,.117,.115)
    far.panel('cable',.539+i*.076,2.313,.008,.119,.12)
for i in range(6):
    a=i*math.tau/6
    far.disc('lip',.67+.115*math.sin(a),1.558+.115*math.cos(a),.008,.096,l=.003)
for x in (.315,.933):
    far.panel('pine',x,.253,.008,2.52,.052)
    far.panel('skirting',x+.01,.253,.004,2.52,.055)
for h in (1.41,2.39,2.67):
    sw.panel('ink',-4.775,h,.25,.019,.13)
for j in range(3):
    sw.panel('plum',-4.731+.044*j,2.698,.008,.121,.115)
for i in range(2):
    for y in (.066,.344):
        plinth.disc('ink',.446+.14*i,y,.011,.045,n=8)
for x in (.188,.444):
    for y in (.647,1.424,2.117):
        console.disc('ink',x,y,.004,.033,n=8)
for i in range(7):
    x=3.932+i*.255
    h=1.725+(x-3.8)*.088
    wall.panel('ink',x,h-.031,.02,.023,.343,start=.33)
    wall.panel('olive',x+.003,h-.027,.014,.014,.346,start=.342)

for j in range(3):
    for i in range(2):
        x=.15+i*.174
        back.panel('iron',.707+x,1.257+.05*j,.077,.008,.06)

for i in range(3):
    t=.194+i*.144
    rod('iron',kick(-.412,t,-.087),kick(-.42,t,-.087),.034,10)

for j in range(2):
    wall.disc('lip',.362+.078*j,1.337,.006,.052,l=.003)
# Sleeve rings on the upper feeds, and the shaped clamp at the step.
for x in (2.825,3.325):
    rod('band',inlet(x),inlet(x+.018),.088,16)
for depth in (.036,.097):
    rod('band',wall(.203,2.823,depth),wall(.203,2.823,depth+.012),.135,16)
for j in range(2):
    for h in (.215,.373):
        axis=kick(-.384+j*.206,h,-.071)
        rod('pipe',axis,kick(-.36+j*.206,h,-.071),.024,8)
enamel_names={'aqua','bay','slope','lower','olive','door','case','back','steel'}
# Bake a repeating cel outline and tangent relief for each large enamel face.
# The outer margin is neutral so little returns and mounting lips stay flat.
def enamel():
    import numpy as np
    y,x=np.mgrid[0:512,0:512]
    edge=np.minimum.reduce([x,511-x,y,511-y])
    light=np.full(x.shape,249,dtype=float)
    height=np.zeros_like(light)
    light[edge==10]=190
    light[edge==11]=175
    light[edge==13]=255
    height+=np.clip((edge-11)*.19,0,.57)
    for u in (23,488):
        for v in (23,488):
            radius=np.hypot(x-u,y-v)
            light[radius<4.5]=144
            light[radius<3.1]=225
            light[(radius<2.5)&(y<v)]=255
            light[(radius<2.7)&(abs(x-u+y-v)<1)]=154
            height+=np.clip(4-radius,0,2)*.38
    # Small paired witness strokes are painted next to the lower joint.
    for u in (61,72):
        light[(abs(x-u+(y-488)*.4)<1.35)&(abs(y-488)<5)]=208
    dy,dx=np.gradient(height)
    normal=np.stack((-dx,dy,np.ones_like(dx)),axis=2)
    normal/=np.linalg.norm(normal,axis=2,keepdims=True)
    return np.repeat(light[:,:,None],3,2).astype('uint8'),np.rint(127.5*(1+normal)).astype('uint8')

def panel_uv(mesh):
    # UV all attached materials. Only broad fronts occupy the decorated region.
    import numpy as np
    layer=mesh.uv_layers.active.data
    for f in mesh.polygons:
        if mesh.materials[f.material_index].name not in enamel_names:
            continue
        points=np.array([mesh.vertices[i].co[:] for i in f.vertices])
        axes=np.argsort(np.ptp(points,axis=0))[-2:]
        xy=points[:,sorted(axes)]
        span=np.ptp(xy,axis=0)
        if min(span)>.32 and f.area>.19 and len(points)>=4:
            coords=.006+.988*(xy-xy.min(axis=0))/span
        else:
            coords=.001+.006*(xy-xy.min(axis=0))/np.maximum(span,.001)
        for i,uv in zip(f.loop_indices,coords):
            layer[i].uv=uv

def painted_export(path):
    import struct,json,zlib
    from pathlib import Path
    # White ink masks multiply the original swatch and baked vertex tint.
    def png(pixels):
        def chunk(tag,body):
            return struct.pack('>I',len(body))+tag+body+struct.pack('>I',zlib.crc32(tag+body))
        scan=b''.join(bytes(1)+row.tobytes() for row in pixels)
        return (bytes.fromhex('89504e470d0a1a0a')+
                chunk(b'IHDR',struct.pack('>IIBBBBB',512,512,8,2,0,0,0))+
                chunk(b'IDAT',zlib.compress(scan,9))+chunk(b'IEND',b''))
    model.write(path)
    doc,blob=kit.pack.opened(path)
    count=sum(doc['accessors'][p['indices']]['count']//3
              for mesh in doc['meshes'] for p in mesh['primitives'])
    print('Packed triangles',count)
    assert count<=BUDGET, count
    doc['images']=[]
    doc['textures']=[]
    for label,pixels in zip(('passage-enamel','passage-normal'),enamel()):
        body=png(pixels)
        i=len(doc['bufferViews'])
        doc['bufferViews'].append(dict(buffer=0,byteOffset=len(blob),byteLength=len(body)))
        doc['images'].append(dict(name=label,mimeType='image/png',bufferView=i))
        doc['textures'].append(dict(source=len(doc['textures'])))
        blob+=body+bytes(-len(body)%4)
    for m in doc['materials']:
        if m['name'] in enamel_names:
            m['pbrMetallicRoughness']['baseColorTexture']={'index':0}
            m['normalTexture']={'index':1,'scale':.58}
    doc['buffers'][0]['byteLength']=len(blob)
    header=json.dumps(doc,separators=(',',':')).encode()
    header+=b' '*(-len(header)%4)
    Path(path).write_bytes(struct.pack('<5I',0x46546c67,2,28+len(header)+len(blob),len(header),0x4e4f534a)
                           +header+struct.pack('<2I',len(blob),0x004e4942)+blob)


tris=sum(model.finish().values())
print('TRIS',tris,'of',BUDGET)
for ob in model.made.values():
    for each in ob.data.color_attributes['shade'].data:
        s=min(1.,.62+.38*(each.color[0]-.3)/.7)
        each.color=(s,s,s,1)
    # Green reflected light from the crown reaches the cross aisle.
    mesh=ob.data
    panel_uv(mesh)
    shade=mesh.color_attributes['shade'].data
    for poly in mesh.polygons:
        if mesh.materials[poly.material_index].name=='tile':
            for k in poly.loop_indices:
                # Soft falloff beyond the last light, into the cooler tee.
                side_x=mesh.vertices[mesh.loops[k].vertex_index].co.x
                fill=max(0.,min(1.,(side_x+.49)/.93))
                shade[k].color=(.993-.14*fill,.998-.306*fill,.99-.094*fill,1)
if '--preview' not in sys.argv:
    # Check the packed index buffers before replacing the room.
    target=os.path.abspath(OUT)
    stage=target+'.stage.glb'
    painted_export(stage)
    os.replace(stage,target)
