"""Engineering, frame 21. Run in Blender with -- N for the still comparison, or -- export."""
import os
import sys
import math
from math import sin, cos, pi
import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2] / 'droids'))
sys.dont_write_bytecode = True
import kit

args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
out = HERE.parent / 'engineering.glb'
scratch = HERE.parents[4] / 'renders' / 'engineering'
kit.reset()
scene = bpy.context.scene
colors = dict(panel_map='3c5157', plate_map='c8fbff', recess='182629', iron='283239', seam='080f15',
              edge='627580', steel='98abb2', bright='b7c9d1', dark='141b21',
              rubber='090e12', red='591e26', yellow='d4b541', blue='233f52',
              lampCyan='11d7ff', lampCells='43beee', lampRing='a6bdff', lampWhite='ffece1',
              lampRed='ff003c', lampBlue='2787ff', screen='091b29')
def linear(c):
    return tuple(((int(c[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))

# Relief tiles, authored at one metre per repeat, normal +Y. The deck's
# punched sheet sits above its trusses. Open mesh is built on the lower stair.
def relief(name,height,tone):
    def slope(axis):
        return (np.roll(height,1,axis)-np.roll(height,-1,axis))*512
    n=np.stack([slope(1),slope(0),np.ones_like(height)],axis=-1)
    normal=.5+.5*n/np.linalg.norm(n,axis=2,keepdims=True)
    for suffix,rgb in [('color',tone[...,None]*np.array([.965,.985,1.])),('normal',normal)]:
        img=bpy.data.images.new(name,1024,1024)
        img.pixels.foreach_set(np.dstack([np.clip(rgb,0,1),np.ones_like(tone)]).astype('f').ravel())
        img.filepath_raw=str(HERE/f'engineering-{name}-{suffix}.jpg')
        img.file_format='JPEG'
        img.save(quality=92)
        bpy.data.images.remove(img)

def bake():
    rng=np.random.default_rng(21)
    y,x=np.mgrid[0:1024,0:1024].astype('f')/1024
    def grain(k):
        a=rng.standard_normal((1024,1024))
        freq=np.fft.fftfreq(1024)
        a=np.fft.ifft2(np.fft.fft2(a)*np.exp(-(freq[:,None]**2+freq**2)*k*k)).real
        return (a/a.std()).astype('f')
    paint,fine,soft=grain(16),grain(2),grain(125)
    wear=np.zeros_like(x)
    for u,v in rng.random((142,2)):
        a=rng.normal(.12,.48)
        length=rng.uniform(.003,.042)
        U,V=(x-u+.5)%1-.5,(y-v+.5)%1-.5
        wear+=np.clip(1-abs(U*sin(a)-V*cos(a))/.001,0,1)*np.clip(3-3*abs(U*cos(a)+V*sin(a))/length,0,1)
    # Fine horizontal brushing under the paint. A shallow folded joint catches
    # the light on one side and darkens the other. Both edges wrap exactly.
    brush=np.fft.ifft(np.fft.fft(fine,axis=1)*np.exp(-(np.fft.fftfreq(1024)*55)**2)).real
    brush=(brush/brush.std()).astype('f')
    seam=np.minimum(np.abs(x-.07),np.abs(y-.094))
    cut=np.clip((.0026-seam)*630,0,1)
    edge=np.exp(-((seam-.0045)/.00145)**2)
    h=.000021*fine+.000042*paint+.00016*soft-.00012*wear+.000031*brush
    tone=.86+.013*soft+.011*paint+.009*fine+.014*brush+.108*wear
    # Shallow spun scratches and the stamped fastener pair on each joint.
    # Bed the rivet head below the paint, leaving a burnished crescent.
    for sx,sy in [(.084,.112),(.084,.076),(.056,.112),(.056,.076)]:
        dist=np.hypot(x-sx,y-sy)
        rim=np.exp(-((dist-.0055)/.0013)**2)
        head=np.clip((.005-dist)*900,0,1)
        slot=(abs(x-sx)<.003)*(abs(y-sy)<.00085)
        h+=.00046*head-.00031*rim-.00038*slot
        tone+=.076*head-.19*rim-.31*slot
    # Paired locating strokes on the joint. No invented text in the sheet.
    line=(abs(x-.07)<.013)*(abs(y-.147)<.0014)
    for j in range(3):
        line|=(abs(x-.062-j*.008)<.002)*(abs(y-.155)<.003)
    flecks=np.clip(.72+.17*paint+.18*fine,0,1)
    tone+=.14*line*flecks
    h+=.00012*line*flecks
    # A shallow burnished margin follows the folded edge.
    burnish=np.exp(-((seam-.006)/.003)**2)*np.clip(.45+paint*.49,0,1)
    # Two opposed slotted studs in the service flange plus a die-struck
    # anti-rotation mark. Brushed direction wraps at the tile boundary.
    for u in (.214,.864):
        r=np.hypot(x-u,y-.115)
        nick=(abs(y-.115)<.0012)&(abs(x-u)<.004)
        seat=np.exp(-((r-.007)/.0014)**2)
        crown=np.clip((.006-r)*620,0,1)
        h+=.00055*crown-.00044*seat-.00041*nick
        tone+=.126*crown-.24*seat-.37*nick
    h+=.000034*brush+.000047*burnish
    tone+=.017*brush+.036*wear
    # Paired registration bars and fine stamped keylines on service sheets.
    register=(abs(x-.118)<.019)&(abs(y-.135)<.002)
    for k in range(4):
        register|=(abs(x-.107-k*.007)<.002)&(abs(y-.142)<.002)
    tone+=.19*register*flecks+.006*brush
    h+=.00009*register*flecks+.000009*brush
    relief('panel',h-.00078*cut+.00016*edge-.00013*burnish,
           tone*(1-.39*cut)+.09*edge+.112*burnish)
    # Staggered round deck punches. Height includes the pressed lip.
    d=np.hypot((x*20+.5*np.floor(y*24))%1-.5,(y*24%1-.5)/1.2)
    hole=np.clip((.292-d)*29,0,1)
    lip=np.exp(-((d-.302)/.024)**2)
    relief('plate',.000026*fine+.00012*paint+.00004*brush-.00011*wear+.00078*lip-.006*hole,
           (.85+.014*fine+.026*soft+.014*paint+.132*lip+.092*wear+.021*brush)*(1-.945*hole))
    u,v=x*16,y*16
    alt=np.floor(u+np.floor(v))%2
    a,b=u%1-.5,v%1-.5
    long,short=a+(1-2*alt)*b,a-(1-2*alt)*b
    rib=np.clip((1-(long/.65)**2-(short/.155)**2)*2.6,0,1)
    relief('tread',.0022*rib+.00004*fine+.000035*brush-.00012*wear,.675+.18*rib+.028*paint+.014*soft+.018*brush+.085*wear)
if not args or args[0]=='export' or 'tiles' in args or not (HERE/'engineering-plate-color.jpg').exists():
    bake()

colors.update(lampIndex='21b9e4',tread_map='7d868a',lampPilot='70ceff')
colors.update(nickel='374d54',spun='587c84',collar='111d25',rim='48636b')
model = kit.Model('engineering',{m:(linear(c),.244 if m in ('nickel','spun') else .28 if m in ('steel','bright','rim','collar') else .47,
                  .84 if m in ('nickel','spun') else .71 if m in ('steel','iron','bright','rim','collar') else .22) for m,c in colors.items()},
                  {'rays':16,'reach':.28,'floor':0.})

# Satin phosphate in the hatch recess and deck punches scatter the strip reflections.
for key,roughness,metalness in [('plate_map',.87,.09), ('recess',.91,.72)]:
    mat=model.mats[key]
    mat.roughness=roughness
    mat.metallic=metalness
    shader=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    shader.inputs['Roughness'].default_value=roughness
    shader.inputs['Metallic'].default_value=metalness

for name in ('engineering','ladder','screen_reactor'):
    model.node(name)
node='engineering'
def add(m,bm):
    model.add(node,m,bm)

# Record solid cores so that trim, feet and hardware buried inside other
# components need no back faces. Keep the moving nodes independent.
cores=[]
def box(m,x,y,z,w,h,d,b=0):
    if node=='engineering' and min(w,h,d)>.0001:
        half=np.array((w,h,d))*.5-b-.00002
        centre=np.array((x,y,z))
        cores.append((centre-half,centre+half))
    # Folded covers finish flush against the substrate. Keep the folded
    # lip on the two free edges and omit faces turned into the carrier.
    painted_seam=m=='seam' and d<=.018 and z<0
    wall_trim=m=='iron' and -.4<z<-.309 and h<.045 and w>.45 and d<.026
    if node=='engineering' and (painted_seam or wall_trim):
        polygon(m,[(x+u*w,y+v*h,z+d/2) for u,v in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]])
    elif node=='engineering' and x in (-3.58,2.958) and w==.152:
        # The return clips are channel sections, folded into the upright
        # at the back and corner-clipped on the bolted face.
        sign=1 if x<0 else -1
        a,c=w/2,d/2
        end=[(x+sign*u,z+v) for u,v in [(-a,-c),(a-b,-c),(a,-c+b),(a,c-b),(a-b,c),(-a,c)]]
        add(m,kit.extrude(end,h,0,'xz',(0,y,0)))
    elif node=='engineering' and z>4.88 and d<.05 and w>.05 and h<.045:
        polygon(m,[(x+u*w,y+v*h,z-d/2) for u,v in [(-.5,-.5),(-.5,.5),(.5,.5),(.5,-.5)]])
    elif node=='engineering' and d<=.015 and ((-.4<z<-.25 and w>.024 and h>.012)
            or (z>2 and m=='seam') or (d<=.01 and m in ('seam','red','yellow') and z<3)):
        polygon(m,[(x+u*w,y+v*h,z+d/2) for u,v in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]])
    elif node=='engineering' and h<.01 and w>.05 and d>.02 and b==0:
        polygon(m,[(x+u*w,y+h/2,z+v*d) for u,v in [(-.5,-.5),(-.5,.5),(.5,.5),(.5,-.5)]])
    elif not b and node=='engineering' and (z>=4.88 and d<.15 or -.39<z<-.25 and .012<d<.14 and h<.24):
        # Folded service covers. Their return flanges bed on the bulkhead.
        bm=kit.box(w,h,d,(x,y,z),bevel=0)
        side=-1 if z>3 else 1
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.normal.z*side<-.99],context='FACES_ONLY')
        add(m,bm)
    elif b and node=='engineering' and (m=='rubber' or (z==.112 and y>3)):
        # Captive boots roll over the exposed edge. The mating side
        # stays flat on the furniture or the deck stiffener.
        a,c=w/2,h/2
        lip=[(-a,-c+b),(-a+b,-c),(a-b,-c),(a,-c+b),(a,c),(-a,c)]
        add(m,kit.extrude(lip,d,0,'xy',(x,y,z)))
    elif b and node=='engineering' and h<=.17 and min(w,d)>2*b and m in ('iron','edge'):
        # Sheared and corner-clipped shoes, punched from a single blank.
        a,c=w/2,d/2
        corners=[(-a+b,-c),(a-b,-c),(a,-c+b),(a,c-b),(a-b,c),(-a+b,c),(-a,c-b),(-a,-c+b)]
        add(m,kit.extrude(corners,h,0,'xz',(x,y,z)))
    elif not b and node=='engineering' and h<=.009 and m in ('seam','red','yellow','iron','edge','dark','bright') and d>.01:
        polygon(m,[(x+u*w,y+h/2,z+v*d) for u,v in [(-.5,-.5),(-.5,.5),(.5,.5),(.5,-.5)]])
    elif not b and node=='engineering' and min(w,h,d)<.013:
        # Narrow applied trim is folded sheet. The back beds against its substrate.
        bm=kit.box(w,h,d,(x,y,z),bevel=0)
        axis=min(range(3),key=(w,h,d).__getitem__)
        side=1 if axis==1 or (axis==2 and z<3) or (axis==0 and x<0) else -1
        hidden=[f for f in bm.faces if f.normal[axis]*side<-.99]
        bmesh.ops.delete(bm,geom=hidden,context='FACES_ONLY')
        add(m,bm)
    else:
        add(m,kit.box(w,h,d,(x,y,z),bevel=b))

def rod(m,a,b,r=.014,n=6,*,open_ends=False):
    v=Vector(b)-Vector(a)
    # Square structural sections and small polygonal bolt heads keep their flats.
    # Ferrules, struts and handrails use rolled stock.
    if n<=6 and v.length<=.0161 and r<=.012 and not open_ends:
        # Captive fasteners terminate at the substrate, with the head flush.
        axis=v.normalized()
        u=axis.orthogonal().normalized()*r
        w=axis.cross(u)
        polygon(m,[Vector(b)+cos(t*pi/3)*u+sin(t*pi/3)*w for t in range(6)])
        return
    # Short five- and six-flat clamp nuts and square beams are prismatic.
    if n>=7 or (n==6 and v.length>.09):
        n=24
    profile=[(r,-v.length/2),(r,v.length/2)]
    if not open_ends and n!=24:
        # Close planar bolt ends as ngons. A buried cap is culled as one
        # face instead of leaving a fan around the pinned axis.
        bm=kit.lathe(profile,n)
        bmesh.ops.holes_fill(bm,edges=list(bm.edges),sides=n)
        bm.transform(Vector((0,1,0)).rotation_difference(v).to_matrix().to_4x4())
        add(m,kit.move(bm,*(Vector(a)+v/2)))
        return
    if not open_ends and (m.startswith('lamp') or r>.08):
        profile=[(0,-v.length/2),*profile,(0,v.length/2)]
    bm=kit.lathe(profile,n)
    bm.transform(Vector((0,1,0)).rotation_difference(v).to_matrix().to_4x4())
    add(m,kit.move(bm,*(Vector(a)+v/2)))

def line_between_glands(m,points,r):
    # The cable ends lie inside their glands. Keep only the visible sweep.
    bm=kit.tube(points,r,24,1)
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if len(f.verts)==24],context='FACES')
    add(m,bm)

def sweep(m,points,r,*,cap=True,rolled=False):
    # Circular sections normal to each tangent. Roll the elbows and transport
    # the basis along the tube so the weld has neither a pinch nor a twist.
    points=list(map(Vector,points))
    stations=[(points[0],(points[1]-points[0]).normalized())]
    for a,b,c in zip(points,points[1:],points[2:]):
        u,v=b-a,c-b
        angle=u.angle(v)
        if angle<.003:
            continue
        # Long sweeping arcs share stations. Use the bisector over each
        # support instead of forming a short elbow between straight pieces.
        if angle<(.3 if rolled else .74):
            stations.append((b,(u.normalized()+v.normalized()).normalized()))
            continue
        run=min(.45*u.length,.45*v.length,max(.105,6*r)*math.tan(angle/2))
        entry=b-u.normalized()*run
        steps=max(1,math.ceil(angle/(pi/8 if rolled else pi/4)))
        axis=u.cross(v).normalized()
        radius=run/math.tan(angle/2)
        pivot=entry+axis.cross(u.normalized())*radius
        for j in range(steps+1):
            rotate=Matrix.Rotation(angle*j/steps,3,axis)
            stations.append((pivot+rotate@(entry-pivot),rotate@u.normalized()))
    stations.append((points[-1],(points[-1]-points[-2]).normalized()))
    bm=bmesh.new()
    side=stations[0][1].orthogonal().normalized()
    rings=[]
    for centre,tangent in stations:
        side=(side-tangent*side.dot(tangent)).normalized()
        up=tangent.cross(side)
        loop=[bm.verts.new(centre+r*(cos(j*pi/12)*side+sin(j*pi/12)*up)) for j in range(24)]
        if rings:
            prev=rings[-1]
            for j in range(24):
                bm.faces.new((prev[j-1],prev[j],loop[j],loop[j-1]))
        rings.append(loop)
    if cap:
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
    bm.normal_update()
    model.add(node,m,bm,smooth=55)

def path(m,pts,r=.014,n=6):
    if n==4:
        for a,b in zip(pts,pts[1:]):
            rod(m,a,b,r,n)
    else:
        sweep(m,pts,r,cap=m.startswith('lamp'))

def slab(m,pts,y,h):
    bm=kit.extrude(pts,h,0,'xz',(0,y-h/2,0))
    # Inspection tabs are bedded on top of the turned crown.
    if y>1.37 and m=='edge':
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.normal.y<-.99],context='FACES')
    add(m,bm)

def polygon(m,pts):
    bm=bmesh.new()
    bm.faces.new([bm.verts.new(p) for p in pts])
    bm.normal_update()
    add(m,bm)

def rail(pts,mid=True,h=.93):
    for x,z in pts:
        root=-.727 if x>.42 else 0
        rod('steel',(x,root,z),(x,h,z),.017,6)
        if mid:
            box('iron',x,.013,z,.062,.028,.063,.003)
    for y in ([h,.68] if mid else [h]):
        angles=np.linspace(3.35,4.21,9)
        sweep('steel',[(cx+1.29*cos(t),y,cz+1.29*sin(t)) for t in angles],.019,cap=False,rolled=True)
        # Packed return ferrules enclose the tube ends on the end posts.
        for x,z in (pts[0],pts[-1]):
            box('iron',x,y,z,.047,.054,.048,.006)
            rod('bright',(x,y,z+.024),(x,y,z+.025),.007,6)

# Ladder to the upper hatch and the recessed landing.
node='ladder'
for x in [-.21,.21]:
    # Rolled D channels with a broad bearing face at each tread.
    outline=[(x+side*.004+.012*cos(t),.007+.0395*sin(t))
             for side in (1,-1) for t in np.linspace((side<0)*pi-pi/2,(side<0)*pi+pi/2,13)]
    add('steel',kit.extrude(outline,3.24,0,'xz',(0,1.62,0)))
for i in range(11):
    y=.201+i*.30+.003*(10-i)
    # The ends seat in the stringers. Only the long faces need rolled lips.
    section=[(side*.0315+.005*cos(t),.01*vertical+.005*sin(t))
             for side,vertical,t0 in [(1,1,0),(-1,1,pi/2),(-1,-1,pi),(1,-1,1.5*pi)]
             for t in (t0,t0+pi/4,t0+pi/2)]
    tread=kit.extrude(section,.402,0,'zy',(0,y,.005))
    bmesh.ops.delete(tread,geom=[f for f in tread.faces if abs(f.normal.x)>.999],context='FACES')
    add('steel',tread)

node='engineering'
# Split the upper deck at its sheet joints to carry the hatch shadow.
for x in [-.7025,-.0075]:
    for z in [-1.24,-.4]:
        box('plate_map',x,-.046,z,.694,.092,.839)
box('panel_map',-.35,.739,-1.72,1.42,4.815,.12)
for x in [-1.12,.41]:
    box('panel_map',x,.739,-1.017,.14,4.815,1.595)
# Wrap the landing end returns into the wall. The red guard line,
# countersunk heads and paired white service dashes follow the edge.
for x in (-1.12,.41):
    box('iron',x,.72,-.218,.14,4.76,.021)
    box('edge',x,.734,-.204,.103,4.731,.012)
    box('panel_map',x,.742,-.191,.081,4.678,.016)
    # The front panel turns back at the leading edge. The short
    # returns key into the landing wall above and below the grab rail.
    handed=1 if x<0 else -1
    for h in (.38,1.16,1.94,2.72):
        polygon('iron',[(x+handed*.071,h+v,z) for v,z in
                        [(-.009,-1.56),(.009,-1.56),(.009,-.242),(-.009,-.242)][::handed]])
    box('edge',x+handed*.076,.732,-.247,.016,4.712,.048)
    polygon('seam',[(x+handed*.071,y,z) for y,z in
                    [(-1.61,-.289),(3.08,-.289),(3.08,-.279),(-1.61,-.279)][::handed]])
    for h in (.23,1.026,1.823,2.616):
        box('seam',x,h,-.181,.084,.009,.006)
        for side in (-1,1):
            rod('steel',(x+side*.028,h+.025,-.184),(x+side*.028,h+.025,-.18),.006,6)
    for h in (.419,1.214,2.01):
        box('red',x,h,-.181,.059,.014,.006)
        box('bright',x-.012,h+.024,-.181,.033,.004,.006)
for x in [-.294,.238]:
    # Continuous rolled guard. Both sides bend back to their sockets.
    sweep('steel',[(x,.025,-.287),(x,.941,-.287),(x,.941,.098),
                   (x+.012,.876,.23),(x+.012,.51,.23)],.019,cap=False,rolled=True)
    rod('steel',(x,0,.085),(x,.935,.085),.017,24)
    for z in [-.287,.085]:
        rod('iron',(x,0,z),(x,.086,z),.028,6)
    box('iron',x+.012,.51,.23,.049,.05,.057,.005)
    box('iron',x,.018,-.287,.077,.035,.076,.005)
    for side in (-1,1):
        rod('steel',(x+side*.027,.034,-.287),(x+side*.027,.0353,-.287),.006,6)
    if x<0:
        rod('edge',(x+.012,.51,.23),(-.168,.52,.298),.013,24)
# Recessed panels, clipped shoulders and stepped coamings
def clipped(x,y,w,h,c):
    a,b=x-w/2,x+w/2
    return [(a,y+c),(a+c,y),(b-c,y),(b,y+c),(b,y+h-c),(b-c,y+h),
            (x+.112,y+h+.017),(x-.112,y+h+.017),(a+c,y+h),(a,y+h-c)]
def door_panel(x,y,z,w,h):
    layers=[(0,0,'iron'),(.012,.029,'iron'),(.035,.031,'dark'),(.047,.016,'dark'),
            (.063,.023,'iron'),(.068,.032,'panel_map'),(.081,.032,'red'),(.095,.019,'panel_map')]
    previous=None
    for inset,depth,m in layers:
        line=[(u,v,z+depth) for u,v in clipped(x,y+inset,w-2*inset,h-2*inset,.091-inset*.345)]
        if previous:
            for i in range(len(line)):
                polygon(m,[previous[i-1],previous[i],line[i],line[i-1]])
        previous=line
    polygon('panel_map',line)
    for side in [-1,1]:
        for Y in [y+.29,y+h-.29]:
            box('dark',x+side*(w/2-.013),Y,z+.022,.043,.048,.03)
    box('edge',x+.18,y+h-.03,z+.035,.054,.024,.015)
    box('red',x-.09,y+h+.018,z+.035,.16,.012,.007)

for x,w in [(-2.49,2.55),(1.91,2.86)]:
    left=x<0
    box('panel_map',x,.74,-.54,w,4.84,.12)
    box('iron',x,-.801,-.412,w-.3,.081,.115)
    box('iron',x,2.59,-.345,w-.12,.191,.079)
    box('iron',x,2.64,-.418,w,.883,.135)
    for y in [1.98,2.03,2.23,2.34,2.752,3.014]:
        box('seam',x,y,-.339,w,.009,.018)
    # Double light troughs. The left bay is lower in the frame.
    x0,x1,H=(-3.59,-1.64,2.866) if left else (.593,3.15,3.095)
    slope=.061 if left else .055
    def strip(mat,xa,xb,dy,h,z):
        def pt(t,k):
            return (t,H+dy+((.019 if left else -.003) if dy<-.211 else slope)*(t-x1)+k,z)
        polygon(mat,[pt(xa,-h/2),pt(xb,-h/2),pt(xb,h/2),pt(xa,h/2)])
    strip('seam',x0-.07,x1+.07,0,.142,-.274)
    if not left:
        box('iron',1.841,2.987,-.317,2.59,.214,.054)
        box('seam',1.819,3.001,.056,2.561,.233,.032)
        box('iron',1.823,3.045,-.095,2.55,.151,.294)
        box('seam',1.82,2.989,.063,2.561,.231,.034)
        for k in range(11):
            clip=.688+k*.199
            polygon('iron',[(clip+u,2.867+(clip-.69)*.052+v,.095)
                            for u,v in [(-.0145,-.009),(.0145,-.009),(.0145,.009),(-.0145,.009)]])
    else:
        box('iron',-2.587,2.801,-.315,2.014,.262,.081)
        for k in range(11):
            clip=-3.45+k*.171
            polygon('iron',[(clip+u,2.796+(clip+1.64)*.073+v,-.261) for u,v in [(-.0035,-.006),(.0035,-.006),(.0035,.006),(-.0035,.006)]])
    if left:
        strip('lampCyan',x0,x1,-.005,.077,-.273)
    else:
        # Lens pitches forward below the ceiling lip and is clipped at its inboard end.
        polygon('lampCyan',[(.563,2.969,.109),(.654,2.889,.109),(2.38,2.974,.109),(2.38,3.108,.109)])
        # Tilt the outboard end beyond the soffit to expose its full width.
        polygon('lampCyan',[(2.38,3.108,.109),(2.38,2.974,.109),(3.09,2.964,.205),(3.09,3.123,.205)])
        strip('iron',x0,x1,-.212,.096,-.32)
    if left:
        strip('red',x0-.21,x1+.19,-.171,.068,-.252)
    else:
        strip('iron',x0-.065,x1,-.246,.042,-.24)
    lo,hi=(-3.61,-1.517) if left else (.622,3.227)
    strip('edge',lo-.023,hi+.023,-.287 if left else -.536,.147,-.314)
    strip('dark',lo,hi,-.287 if left else -.536,.123,-.309)
    cells=14 if left else 16
    for dy in (-.026,-.013,0,.013,.026):
        strip('blue',lo if left else lo+3*(hi-lo)/cells,hi,(-.285 if left else -.536)+dy,.004,-.297)
    for j in range(cells):
        a=lo+j*(hi-lo)/cells
        live=j<cells-1 if left else j>2
        strip('lampCells' if live else 'blue',a+.009,a+(hi-lo)/cells-.009,-.285 if left else -.536,.097,-.3)
        if live:
            # Reflector clips alternate at the top and bottom of the shallow louvers.
            yclip=(2.582+.019*(a+1.64) if left else 2.565-.003*(a-3.15))
            yclip+=.047 if j%2 else -.051
            backing='iron' if j%3 else 'seam'
            polygon(backing,[(a+u,yclip+v,-.289) for u,v in [(.018,0),(.026,.005),(.113,.005),(.12,0)]])
        # Edge clips at the reflector ends
        if (left and j in [5,6,8,10,11]) or (not left and j in [3,4,10,14]):
            for h in [-.021,.018]:
                strip('iron',a+.022,a+.094,(-.287 if left else -.536)+h,.006,-.294)
        if j%2 and (left or j>2):
            for dy in [-.054,.054]:
                strip('edge',a-.009,a+.009,(-.291 if left else -.536)+dy,.016,-.291)
    for i in range(3):
        u=(-2.678 if left else 1.434)+(i-1)*(.754 if left else .869)
        if left and i==0:
            continue
        box('edge',u,.83,-.432,.737 if left else .861,2.61,.082)
        box('panel_map',u,.83,-.374,.724 if left else .852,2.591,.042)
        height=(2.183 if i==1 else 2.171) if left else 2.061-.016*i
        door_panel(u,-.374 if left else -.361,-.354,.726 if left else .853,height)
        for side in [-1,1]:
            for h in [1.384,1.566]:
                p=u+side*(.364 if left else .432)
                box('iron',p,h,-.317,.041,.041,.023)
                polygon('edge',[(p+.007*cos(k*pi/3),h+.007*sin(k*pi/3),-.304) for k in range(6)])
        box('seam',u,1.817 if left else 1.841,-.347,.682,.012,.013)
        for side in [-1,1]:
            polygon('dark',[(u+side*.28+dx,1.932+dy,-.3355) for dx,dy in [(-.006,-.0425),(.006,-.0425),(.006,.0425),(-.006,.0425)]])
        box('seam',u,1.889,-.337,.56,.011,.008)
        box('iron',u,1.991,-.36,.544,.04,.021)
        box('iron',u,2.12,-.369,.72,.012,.015)
    box('lampBlue',x,-.801,-.34,w-.35,.046,.04)
# Ladder recess and hatch guard
for x in [-.49,.193]:
    box('iron',x,1.39,-1.641,.678,3.45,.045)
    if x<0:
        door_panel(x,.575,-1.61,.647,1.315)
    else:
        box('panel_map',x,1.2,-1.61,.625,1.338,.018)
        box('iron',x,1.855,-1.59,.621,.026,.028)
    for y in [.205,1.954,2.32,2.66,2.966]:
        box('iron',x,y,-1.61,.678,.008,.013)
for h in [1.225,1.971]:
    for z,d in [(-.673,.312),(-1.24,.748)]:
        box('iron',-1.158,h-.302,z,.026,.567,d)
        box('panel_map',-1.141,h-.302,z,.012,.54,d-.027)
    box('red',-1.133,h-.106,-.675,.012,.013,.085)
    box('seam',-1.13,h-.052,-.679,.012,.009,.169)
    for z in [-.754,-.604]:
        rod('steel',(-1.135,h-.106,z),(-1.122,h-.106,z),.006,5)
for j in range(3):
    x=-1.208
    z=-.615-j*.38
    box('edge',x,1.365,z,.07,3.46,.375)
    for y in [.45,1.21,1.975,2.24]:
        box('iron',x+.037,y,z,.01,.013,.375)
    if not j:
        for y in [.795,1.866]:
            box('red',x+.04,y,z,.01,.018,.08)
for x in [-.522,.524]:
    box('iron',x,3.086,.46,.052,.19,.892)
# Split head casting. Shoulders bear against the deck beam. The toe
# returns around the upright, above the last rung, outside the tread width.
for side in (-1,1):
    x=side*.21
    cheek=[(-.038,3.032),(-.025,3.004),(.044,3.004),(.133,3.054),
           (.133,3.117),(-.038,3.117)]
    add('iron',kit.extrude(cheek,.102,0,'zy',(x,0,0)))
    for m,h,w,d in [('dark',3.064,.122,.14),('edge',3.046,.116,.148)]:
        box(m,x,h,.051,w,.017,d,.004)
    # Tapered gusset joins the split collar to its transverse beam.
    add('edge',kit.extrude([(.065,3.059),(.178,3.059),(.201,3.112),(.065,3.112)],
                           .065,0,'zy',(x+side*.087,0,0)))
    box('iron',x+side*.098,3.089,.112,.154,.068,.169,.008)
    # Return the casting into the overhead cross rail on the wall side.
    # A shallow forged tie seats on the ceiling beyond the reveal.
    link=[(-.273,3.077),(-.224,3.055),(.044,3.055),(.044,3.11),(-.273,3.11)]
    add('iron',kit.extrude(link,.061,0,'zy',(x+side*.093,0,0)))
    for dx in (-.043,.043):
        rod('bright',(x+dx,3.042,.125),(x+dx,3.042,.133),.009,6)
    box('rubber',x,3.077,.135,.079,.031,.007)
    polygon('steel',[(x+u,3.078+v,.139) for u,v in [(-.022,-.0045),(.022,-.0045),(.022,.0045),(-.022,.0045)]])
box('iron',-.264,3.069,.865,1.417,.088,.16)

for x in [-3.8,3.24]:
    box('panel_map',x,.74,2.28,.14,4.84,5.76)
box('panel_map',-.28,.74,5.11,7.0,4.84,.1)
box('tread_map',-.28,-1.71,1.7,7.1,.08,7)
for x,w in [(-2.10,3.20),(1.87,2.74)]:
    box('panel_map',x,3.14 if x<0 else 3.155,1.72,w,.09 if x<0 else .06,6.8)
box('panel_map',0,3.14,2.99,1,.09,4.27)
box('panel_map',0,3.14,-.955,1,.09,1.451)
box('iron',-.315,3.073,1.67,.854,.057,.23)
# Liner in the existing 90 mm ceiling thickness. Keep all flanges
# outside the one-metre clear rectangle and leave the exit open.
for side in (-1,1):
    # Paint the existing reveal. A second skin on the cut face would flicker.
    box('steel',side*.517,3.097,.31275,.034,.007,1.0845)
    box('edge',side*.556,3.091,.309,.112,.015,1.096)
    for z in (-.11,.329,.71):
        box('iron',side*.552,3.079,z,.066,.014,.081)
for z,sg in ((-.2295,-1),(.855,1)):
    box('steel',0,3.096,z+sg*.012,1,.004,.024)
    box('edge',0,3.087,z+sg*.041,.994,.016,.082)
    # Pilot strip flush with the vertical return.
    for j in (-.327,0,.327):
        line=[(j+u,3.135+v,z-sg*.0004) for u,v in [(-.127,-.009),(.127,-.009),(.127,.009),(-.127,.009)]]
        polygon('lampPilot',line[::-1] if sg>0 else line)
# Recessed gasket, rolled corners and the guide bars on the underside
# return. A light line sits outside each long side of the travel envelope.
for side in (-1,1):
    x=side*.571
    box('iron',x,3.072,.312,.078,.022,.989)
    box('bright',x,3.061,.312,.063,.009,.948)
    for z in (.054,.566):
        box('dark',x,3.055,z,.046,.018,.406)
        polygon('lampPilot',[(x+u,3.045,z+v) for u,v in [(-.009,-.177),(.009,-.177),(.009,.177),(-.009,.177)]])
    for z in (-.167,.311,.79):
        # Rolled underside of each guide clip. Above the fold it beds
        # in the guide bar and the steel cap.
        add('iron',kit.extrude([(-.0475,3.077),(-.0475,3.044),(-.0405,3.037),
                                (.0405,3.037),(.0475,3.044),(.0475,3.077)],.068,0,'xy',(x,0,z)))
        rod('steel',(x,3.038,z),(x,3.033,z),.01,6)
# The diagonal enamel lies on the exposed underside of the cross member.
# Inset both ends past the miter, with the last stroke inside the steel.
for j in range(8):
    x=-.422+j*.104
    polygon('yellow',[(x,3.0286,.821),(x+.044,3.0286,.821),
                      (x+.086,3.0286,.906),(x+.042,3.0286,.906)])
# Cross beams and recessed ceiling cassettes clear the hatch rectangle.
# Recess the starboard trays flush with the higher starboard lining. The
# return beam over the deckhead starts aft of the lamp's sight line.
for z in (2.71,3.74,4.67):
    box('iron',-1.65,3.087,z,4.16,.094,.123)
    box('edge',-1.65,3.045,z,4.16,.022,.07)
    box('iron',1.82,3.141,z,2.78,.052,.114)
for x in (-2.986,-1.806,-.626,.554,1.734,2.695):
    for z in (2.291,3.225,4.205):
        w=.83 if x>2 else 1.125
        if x>0:
            box('iron',x,3.141,z,w,.055,.712)
            box('panel_map',x,3.121,z,w-.054,.024,.642)
            continue
        box('iron',x,3.093,z,w,.073,.715)
        box('panel_map',x,3.064,z,w-.054,.042,.641)
        for side in [-1,1]:
            rod('edge',(x+side*(w*.5-.08),3.045,z-.277),(x+side*(w*.5-.08),3.04,z-.277),.011,6)
for x in (-2.36,-1.15):
    rod('steel',(x,3.014,2.708),(x,3.014,4.678),.024,24)
    for z in (2.71,3.74,4.67):
        box('iron',x,3.019,z,.083,.075,.073)
# Shallow forward returns at the reactor. Keep the fore tray and lighting
# plenum independent so each strip has its own straight removable cover.
for z in (.18,1.045,1.915):
    box('iron',-2.14,3.075,z,3.164,.069,.081)
    box('edge',-2.14,3.044,z,3.156,.014,.036)
for x in (-3.02,-1.98,-.94):
    for z in (.61,1.48):
        box('panel_map',x,3.075,z,.988,.055,.741)
        for side in (-1,1):
            rod('steel',(x+side*.41,3.048,z-.282),(x+side*.41,3.043,z-.282),.011,6)
for z in (.18,1.045,1.915):
    box('iron',-2.36,3.033,z,.09,.082,.059)
rod('edge',(-2.36,3.015,.18),(-2.36,3.015,2.71),.023,24)
# Catwalk over the machinery well
cx,cz=-1.575,1.754
def radial(r,a,y):
    return (cx+r*cos(a),y,cz+r*sin(a))
def arc(inner,outer,a,b,k=8):
    angles=[a+(b-a)*j/k for j in range(k+1)]
    return [(cx+r*cos(t),cz+r*sin(t)) for r,T in [(outer,angles),(inner,angles[::-1])] for t in T]
for i in range(12):
    a=i*pi/6
    slab('plate_map',arc(.675,1.32,a+.002,a+pi/6-.002,4),0,.09)
    rod('iron',radial(.683,a,-.011),radial(1.314,a,-.011),.009,4)

slab('plate_map',[(-1.1,0),(-.49,0),(-.49,.45),(-.678,1.222),(-.698,1.231),(-1.24,1.31),(-1.798,.478),(-1.798,.17)],0,.085)
slab('plate_map',[(-.11,0),(.33,0),(.34,.245),(-.11,.245)],0,.085)
# Bridge guard and terminal stanchion share a socket.
path('edge',[(-.702,.001,1.223),(-.73,1.065,1.16),(-.631,1.365,1.16),(-.466,1.455,1.091),(-.455,1.581,1.015)],.023,8)
path('edge',[(-1.211,1.068,1.183),(-.73,1.059,1.16)],.021,8)
# Fork shoe picks up the underside of the bridge.
rod('iron',(-1.211,-.026,1.183),(-1.211,1.068,1.183),.015,24)
box('edge',-1.211,.012,1.183,.072,.028,.071,.004)
# Return the free end of the grab bar to the landing shoe.
rod('edge',(-.951,1.348,.61),(-.951,.006,.61),.013,24)
box('iron',-.951,.016,.61,.071,.032,.077,.003)
box('iron',-.951,1.348,.61,.048,.048,.053,.007)
rod('steel',(-.951,1.213,.61),(-.951,1.251,.61),.017,6,open_ends=True)
path('edge',[(-.73,1.065,1.16),(-.532,.938,.424),(-.532,.018,.424)],.014,7)
box('iron',-.532,.019,.424,.043,.038,.052,.004)
box('iron',-.704,.016,1.213,.079,.033,.092,.004)
box('iron',-.98,.016,1.17,.078,.033,.074,.004)
box('iron',-1.74,.032,1.075,.094,.067,.089,.005)
box('iron',-1.211,1.051,1.183,.057,.075,.062,.003)
path('iron',[(-1.211,1.068,1.183),(-1.302,1.067,1.297),(-1.324,1.07,1.387)],.019)
box('iron',-.451,1.575,1.015,.095,.119,.088,.005)
rod('iron',(-.45,1.558,1.029),(-.49,1.526,.981),.038,24)
for y in (1.537,1.606):
    rod('steel',(-.451,y,1.059),(-.451,y,1.062),.009,6)
# Gussets and recessed bolts on the landing leg.
for y in [.104,.988]:
    box('iron',-.724,y,1.197,.052,.058,.035)
    rod('steel',(-.724,y,1.215),(-.724,y,1.229),.011,6)
# Twin return rails land behind the service opening. Their ends have clamped sockets.
guard=[(-.168,.298),(.363,.394),(.54,.712)]
for x,z in guard:
    for y in [.512,.737] if x>0 else [.512]:
        rod('iron',(x,y,z),(x,y+.045,z),.021,5,open_ends=True)
    rod('edge',(x,-.727 if x>.3 else -.05,z),(x,.787 if x>0 else .563,z),.015,8)
    box('iron',x,.787 if x>0 else .563,z,.046,.05,.046,.004)
path('edge',[(x,.561,z) for x,z in guard],.013,8)
box('iron',-.164,-.081,.247,.055,.128,.177)
box('edge',-.167,-.039,.294,.054,.081,.067)

rod('iron',(-.168,.518,.298),(-.168,.576,.298),.018,8)
rod('edge',(-.168,.56,.298),(-.095,.591,.162),.013,7)
rod('iron',(-.095,.591,.162),(-.095,-.02,.162),.012,7)
box('iron',-.122,-.037,.213,.057,.087,.146)
# Close the bridge-side return into its deck shoes and land the upper turn on the post.

for y in [.787,.329]:
    start=[(.25,.51,.23),(.25,.816,.23),(.363,.787,.394)] if y>.5 else [(.363,.329,.394)]
    path('edge',start+[(.54,y,.712),(.917,y+.008,1.06),(1.234,y-.019,1.297),(1.445,y+.052,1.725),(1.579,y+.072,2.047)],.014,8)
# Box-section outriggers under the two outboard feet. The sole plates
# overhang the catwalk edge. The ties pick up the underside of the grating.
for x,z in [(1.579,2.047),(1.15,2.558)]:
    box('iron',x-.104,-.788,z,.314,.06,.083)
    box('edge',x,-.752,z,.114,.052,.114,.008)
for x,top,z in [(.917,.795,1.06),(1.234,.768,1.297),(1.445,.839,1.725),(1.579,.859,2.047)]:
    rod('edge',(x,-.727,z),(x,top,z),.016,8)
    rod('iron',(x,-.752,z),(x,-.666,z),.039,24,open_ends=True)
    box('iron',x,top,z,.048,.049,.05,.006)
sweep('edge',[(-.281,.795,1.047),(.068,.788,1.153),(.306,.793,1.246),(.664,.834,1.622),(.899,.885,2.101),(1.15,.899,2.558)],.017)
for x,z in [(-.281,1.047),(.306,1.246),(.899,2.101)]:
    top=.885 if x>.8 else .795 if x<0 else .793
    rod('edge',(x,-.725,z),(x,top,z),.0145,8)
    box('dark',x,-.742,z,.073,.038,.079)
    if x<.8:
        rod('iron',(x,-.766,z),(.44 if x>.1 else -.528,-.766,z),.032,4)
    rod('iron',(x,top-.048,z),(x,top-.005,z),.021,24,open_ends=True)
    box('iron',x,top,z,.045,.033,.045,.004)
box('iron',1.15,.899,2.558,.05,.044,.05,.004)
rod('edge',(1.15,-.729,2.558),(1.15,.899,2.558),.016,8)
rod('iron',(1.15,-.742,2.558),(1.15,-.69,2.558),.039,8)
rod('iron',(-.168,-.192,.298),(-.168,.059,.298),.022,6)
path('iron',[(-.168,-.19,.298),(-.049,-.19,.36),(-.03,-.214,.36)],.037,4)
# Inboard sweep terminates on the outboard turn.
rail([(cx+1.29*cos(a),cz+1.29*sin(a)) for a in (3.35,3.78,4.21)],h=.862)
# Blue plenum and pressed covers visible past the port guard.
box('blue',-2.986,.265,2.03,1.041,.155,.037)
for x in [-3.25,-2.854]:
    box('iron',x,.112,2.019,.071,.251,.073,.004)
for j in range(3):
    x=-3.312+j*.335
    box('iron',x,.321,2.064,.323,.027,.041)
    box('seam',x,.231,2.054,.317,.013,.019)
    box('edge',x,.28,2.055,.047,.013,.012)
# Studded split shoes where the guard returns change pitch.
for x,h,z in [(.917,.795,1.06),(1.445,.839,1.725),(.54,.787,.712),(-.532,.938,.424)]:
    rod('iron',(x,h-.042,z),(x,h+.008,z),.022,24,open_ends=True)
    rod('steel',(x,h-.024,z+.015),(x,h-.024,z+.03),.007,5)
# Continuous lower coaming beneath the stepped access doors.
box('panel_map',1.844,-.114,-.251,2.716,.18,.344)
box('iron',1.844,-.116,-.077,2.71,.012,.033)
box('edge',1.844,-.155,-.077,2.71,.01,.04)
# Deck return behind the lower stair, with a diagonal hatch seam and keeper.
box('panel_map',1.648,-.743,-.205,2.922,1.605,.149)
box('edge',.753,-.804,-.13,.033,1.429,.088)
for h in [-.51,-.928]:
    box('seam',1.642,h,-.118,2.907,.006,.026)
path('seam',[(.768,-.105,-.128),(1.105,-.51,-.128),(.694,-.51,-.128)],.007,4)
box('dark',.786,-.976,-.091,.231,.185,.072)
box('iron',.785,-.976,-.044,.146,.128,.052)
rod('steel',(.81,-1.023,-.023),(.81,-.977,.005),.021,6)
# Reactor head
# Single turned shell. The rolled bands replace their portion of the wall.
# Pigment changes at the shared shoulder, without hidden backing cylinders.
def turned(m,profile,n=48):
    add(m,kit.move(kit.lathe(profile,n),cx,0,cz))

turned('dark',[(.462,-.746),(.462,-.2075),(.568,-.2075),(.568,-.0725),(.462,-.0725)],36)
polygon('dark',[radial(.462,t*pi/18,-.746) for t in range(36)])
stock=[(.462,-.0725)]
for y,h,r,m in [(-.049,.034,.487,'iron'),(.018,.096,.473,'edge'),
                (.192,.013,.471,'dark'),(.281,.013,.477,'iron'),
                (.758,.008,.473,'steel'),(1.016,.014,.47,'dark')]:
    stock.append((.462,y))
    turned('nickel',stock,36)
    turned(m,[(.462,y),(r,y+h*.5),(.462,y+h)] if h<=.034 else
           [(.462,y),(r,y+.002),(r,y+h-.002),(.462,y+h)],36)
    stock=[(.462,y+h)]
# Join the adjacent lips with a common seat. There is no jacket
# exposed in the joint between the steel band and the rubber boot.
turned('nickel',stock+[(.462,1.195),(.474,1.1985)],36)
turned('rubber',[(.474,1.1985),(.478,1.2165),(.462,1.231)],36)
turned('dark',[(.462,1.231),(.462,1.238),(.498,1.255)],36)
# Shared seam every thirty degrees from the jacket to the wider rim.
for j in range(12):
    angle=j*pi/6
    inner=[radial(.498,angle+k*pi/18,1.255) for k in range(4)]
    outer=[radial(.55,angle+k*pi/24,1.262) for k in range(5)]
    polygon('steel',outer+inner[::-1])
turned('collar',[(.55,1.262),(.55,1.276)])
turned('nickel',[(.55,1.276),(.551,1.287)])
turned('collar',[(.551,1.287),(.55,1.322),(.539,1.332),(.538,1.342),(.418,1.342),(.41,1.332)])
turned('iron',[(.41,1.332),(.41,1.356),(.39,1.358)])
for k in range(12):
    a=k*pi/6

    polygon('blue',[(x,1.3562,z) for x,z in arc(.365,.393,a+.018,a+.219,1)])
    if k%2==0:
        polygon('lampIndex',[(u,1.3564,v) for u,v in arc(.348,.372,a+.026,a+.074,2)])
# Continuous eccentric lamp bed follows the slightly foreshortened socket row.
for k in range(36):
    def seat(a,r,y):
        return (cx+.017+r*cos(a),y,cz+.013+(r-.066)*sin(a))
    a,b=(k-.5)*pi/18,(k+.5)*pi/18
    polygon('collar',[seat(b,.309,1.3954),seat(b,.355,1.3954),seat(a,.355,1.3954),seat(a,.309,1.3954)])
    for r in (.309,.355):
        wall=[seat(a,r,1.338),seat(b,r,1.338),seat(b,r,1.3954),seat(a,r,1.3954)]
        polygon('iron',wall if r==.309 else wall[::-1])
for i in range(36):
    a=2*pi*i/36
    x,_,z=radial(.332,a,1.36)
    x+=.017
    z+=.013-.066*sin(a)
    # Individual square sockets on the annular carrier.
    polygon('iron',[(x+u,1.396,z+w) for u,w in [(-.011,-.011),(-.011,.011),(.011,.011),(.011,-.011)]])
    polygon('lampRing',[(x+.009*cos(j*pi/12),1.3964,z-.009*sin(j*pi/12)) for j in range(24)])

# Open fork. Two formed rails, with conduits behind the perforated web.
for m,z,w in [('iron',2.919,.102),('edge',2.984,.079)]:
    for pts in [
        [(-2.235,3.17),(-2.205,.47),(-1.947,.295),(-1.947,-.16)],
        [(-1.624,3.17),(-1.628,.406),(-1.444,.209),(-1.444,-.16)]]:
        a=[(x-w/2,y) for x,y in pts]
        b=[(x+w/2,y) for x,y in reversed(pts)]
        add(m,kit.extrude(a+b,.06,0,'xy',(0,0,z)))
for x in [-2.196,-2.11,-1.966,-1.854,-1.754]:
    bottom=1.161 if x<-1.77 else .868
    rod('rubber',(x,bottom,2.955),(x,3.12,2.955),.042,24)
    for y in [1.176,2.691,2.78]:
        # Pressed six-flat union nuts. The apothem sits on the 84 mm line.
        rod('iron',(x,y,2.955),(x,y+.036,2.955),.0485,6,open_ends=True)
add('iron',kit.extrude([(-2.195,1.019),(-2.031,1.114),(-1.841,1.119),(-1.702,1.036),
                       (-1.702,1.227),(-2.195,1.227)],.084,0,'xy',(0,0,2.906)))
for x in [-2.196,-2.11,-1.966,-1.854]:
    rod('iron',(x,1.104,2.955),(x,1.167,2.955),.0485,6,open_ends=True)
    # The casting and two hex seats hide the upper part of this bend.
    # Begin the 24-point sweep in the shoulder, tangent to the socket.
    line_between_glands('rubber',[(x,1.138,2.951),(x+.013,1.029,2.821),
                           (x+.143,.942,2.697),(x+.176,.664,2.556)],.039)

path('steel',[(-2.074,1.047,2.991),(-2.022,1.109,2.997),(-1.83,1.109,2.999)],.009)
# Double crimped flexible tails, separate from the rigid supply pipes.
for i in range(2):
    x=-1.819+.067*i
    line_between_glands('dark',[(x,1.12,2.906),(x,.973,2.891),(x+.075,.725,2.668)],.029)
    for k in (0,3):
        y=.957-k*.046
        z=2.88-k*.036
        u=x+.005+k*.014
        rod('rubber',(u,y,z),(u+.004,y-.012,z-.01),.033,6,open_ends=True)
# Flanged manifold behind the bends, with a brass retaining clip and hose seams.
box('rubber',-1.915,.761,2.556,.399,.256,.149,.005)
box('iron',-1.923,.884,2.557,.429,.055,.142)
for i in range(4):
    polygon('seam',[(-1.878+i*.044+u,.805+v,2.6307)
                    for u,v in [(-.0115,-.036),(.0115,-.036),(.0115,.036),(-.0115,.036)]])
for x in [-1.81,-1.771]:
    path('steel',[(x,.863,2.637),(x,.817,2.642),(x+.023,.77,2.611)],.008,5)
for x in [-2.196,-2.11,-1.966,-1.854]:
    rod('iron',(x+.176,.626,2.556),(x+.176,.684,2.556),.051,6,open_ends=True)
    for h in [.118,.167]:
        rod('steel',(x,1+h,2.955),(x,1.009+h,2.955),.049,6,open_ends=True)
# Projecting split head on the fork manifold.
add('iron',kit.extrude([(-1.84,.684),(-1.811,.661),(-1.644,.661),(-1.614,.701),
                        (-1.614,.76),(-1.65,.789),(-1.81,.789),(-1.84,.76)],.093,0,'xy',(0,0,2.62)))
for x in (-1.792,-1.684):
    ring=kit.lathe([(.04,0),(.052,.006),(.052,.017),(.026,.021)],24)
    kit.turn(ring,'x',90)
    add('steel',kit.move(ring,x,.723,2.666))
    rod('dark',(x,.723,2.686),(x,.723,2.702),.029,6,open_ends=True)
    rod('edge',(x,.723,2.701),(x,.723,2.702),.0255,6)

# The two visible pipes share an eight-flat tee. Its round machined
# shoulder bears on the locking nut and the octagonal spigot on the fork.
neck=kit.lathe([(.045,2.659),(.059,2.675),(.059,2.836),(.049,2.855)],8)
kit.turn(neck,'x',90)
add('iron',kit.move(neck,-1.754,.823,0))
# Swaged nose runs back to the flats, terminating in the union. Its
# smallest radius sits inside the spigot even between the flats.
sleeve=kit.lathe([(.052,2.781),(.067,2.799),(.052,2.817)],24)
kit.turn(sleeve,'x',90)
add('steel',kit.move(sleeve,-1.754,.823,0))
add('iron',kit.extrude([(-1.81,.779),(-1.793,.764),(-1.717,.764),(-1.698,.788),
                        (-1.698,.862),(-1.724,.887),(-1.81,.868)],.156,0,'xy',(0,0,2.926)))
box('steel',-1.754,.875,2.949,.072,.028,.079)
# Upper hose hanger is keyed round both feeds.
shoe=[(-1.804,1.768),(-1.788,1.747),(-1.7,1.747),(-1.684,1.768),
      (-1.684,1.809),(-1.698,1.83),(-1.79,1.83),(-1.804,1.809)]
add('iron',kit.extrude(shoe,.122,0,'xy',(0,0,2.952)))
box('iron',-1.664,.706,2.668,.128,.071,.134,.005)
add('iron',kit.extrude([(-1.8255,.655),(-1.601,.655),(-1.601,.728),(-1.636,.757),
                         (-1.802,.757),(-1.8255,.733)],.207,0,'xy',(0,0,2.589)))
box('edge',-1.731,.706,2.48,.067,.078,.171)
box('iron',-1.668,.655,2.358,.18,.121,.101)
box('iron',-1.736,1.396,2.927,.208,.043,.161)
for x in [-1.765,-1.726]:
    # Stop at the union face instead of running through the casting.
    line_between_glands('dark',[(x,1.816,2.983),(x,1.097,2.983),
                          (x+.096,.702,2.813),(x+.096,.695,2.612)],.016)
rod('lampWhite',(-1.918,.46,2.988),(-1.496,.777,2.937),.01)
# Lower lip shields the end of the fork lamp.
rod('iron',(-1.924,.414,3.009),(-1.543,.696,2.962),.033,6)
# Edge shoe with a partial cover over the inside channel.
box('iron',-.534,.007,.295,.059,.012,.381)
for i in range(6):
    z=.141+i*.059
    polygon('yellow',[(-.56,.014,z+.022),(-.506,.014,z),(-.506,.014,z+.031),(-.56,.014,z+.053)])
# Lock tabs around the landing frame.
for x in (-.982,.253):
    for z in (-1.536,-.066):
        polygon('iron',[(x+u,.0095,z+v) for u,v in [(-.037,-.018),(-.037,.018),(.037,.018),(.037,-.018)]])
        rod('steel',(x,.009,z),(x,.013,z),.008,6)
# Curved outboard walk and its two continuous return tubes.
slab('plate_map',[(-3.57,2.505),(-3.23,2.397),(-2.975,2.018),(-2.76,1.86),
                  (-2.346,2.24),(-2.667,2.513),(-2.774,3.196),(-3.57,3.612)],0,.09)
# Bent outer rails meet their upright in a pair of sleeve clamps.
for h,z0 in [(1.061,2.877),(.85,3)]:
    # Cubic return through the clamp and tangent to the inboard rail.
    head=Vector((-3.326,h,3.042))
    shoe=Vector((-2.868,1.103 if h>1 else .85,2.49))
    end=Vector((cx+1.29*cos(3.35),.862 if h>1 else .68,cz+1.29*sin(3.35)))
    tangent=Vector((.12,-.014,-.24))
    def cubic(a,b,c,d,t):
        q=1-t
        return a*q**3+3*b*t*q*q+3*c*t*t*q+d*t**3
    pts=[cubic(head,head+Vector((.35,.012,-.142)),shoe-tangent,shoe,i/4) for i in range(4)]
    pts.extend(cubic(shoe,shoe+tangent,end+Vector((-.084,.015,.382)),end,i/5) for i in range(6))
    sweep('steel',pts,.014,cap=False,rolled=True)
    box('iron',-2.868,shoe.y,2.49,.051,.048,.055,.006)
for x,z in [(-3.326,3.042),(-2.868,2.49)]:
    rod('edge',(x,0,z),(x,1.104 if z<3 else 1.065,z),.015,24,open_ends=True)
    box('iron',x,.012,z,.071,.025,.071,.003)
    for y in [.835,1.066 if z<3 else 1.028]:
        rod('iron',(x,y,z),(x,y+.038,z),.025,24,open_ends=True)
    box('iron',x,1.103 if z<3 else 1.066,z,.055,.021,.055,.006)
# Flush overhead liner with gasket and the two longitudinal seams.
box('iron',1.922,3.171,.873,2.804,.025,.484)
for z in [.69,1.033]:
    box('seam',1.917,3.15,z,2.787,.009,.018)
for x in [.671,2.047,2.125]:
    box('seam',x,3.15,.873,.019,.011,.484)

# Slanted inspection terminal.
def console(m,offset,w,h,d):
    bm=kit.box(w,h,d,(0,0,offset),bevel=.006 if m=='edge' else 0)
    console_part(m,bm)

def console_part(m,bm):
    kit.turn(bm,'z',98.5)
    kit.turn(bm,'x',-39.32)
    kit.turn(bm,'y',-71.5)
    add(m,kit.move(bm,-.458,1.636,.974))
path('edge',[(-.73,1.065,1.16),(-.424,1.292,1.126),(-.451,1.571,1.026)],.02)
rod('iron',(-.437,1.415,1.056),(-.456,1.563,1.011),.043,7)
console('edge',0,.562,.273,.047)
console('dark',.03,.542,.248,.018)
# Split bezel, screwed corners, elastomer seal and the rear yoke saddle.
for side in [-1,1]:
    console_part('iron',kit.box(.007,.236,.014,(side*.267,0,.041),bevel=0))
    console_part('edge',kit.box(.539,.008,.012,(0,side*.117,.041),bevel=0))
    for u in (-.232,.232):
        screw=kit.box(.013,.004,.002,(u,side*.117,.0475),bevel=0)
        bmesh.ops.delete(screw,geom=[f for f in screw.faces if f.normal.z<.99],context='FACES_ONLY')
        console_part('seam',screw)
console_part('iron',kit.box(.155,.083,.046,(0,0,-.073),bevel=.005))
console_part('dark',kit.box(.181,.106,.012,(0,0,-.047),bevel=.003))
for side in (-1,1):
    console_part('steel',kit.box(.011,.058,.015,(side*.072,0,-.095),bevel=.002))
node='screen_reactor'
console('screen',.044,.528,.226,.006)
node='engineering'
grip=[(-1.471,.962,2.62),(-.969,1.11,2.606),(-.936,1.119,2.607),(-.899,1.104,2.61),(-.708,.925,2.62)]
sweep('steel',grip,.021,cap=False)
for a,b in [(grip[0],grip[1]),(grip[3],grip[4])]:
    v=Vector(b)-Vector(a)
    rod('bright',Vector(a)+v*.181,Vector(a)+v*.214,.025,24,open_ends=True)
for x,y,z in [grip[0],grip[-1]]:
    box('iron',x,y-.08,z,.068,.167,.062,.003)
    for yy in [y-.131,y-.011]:
        box('edge',x,yy,z,.093,.014,.079)
    rod('steel',(x,y-.027,z),(x,y-.027,z+.044),.009,5)
path('edge',[(-.708,.922,2.62),(-.708,.015,2.62)],.021)
path('steel',[(-1.535,.892,2.62),(-.719,.828,2.62)],.021,10)
# Seat the lower grip crossbar against the bent pier and the upright on the annulus.
box('iron',-1.573,.891,2.62,.112,.084,.088,.004)
box('iron',-1.589,.886,2.775,.056,.058,.295)
box('edge',-.708,.02,2.62,.098,.043,.105,.004)
box('iron',-.708,-.050,2.62,.061,.105,.063)
box('iron',-2.213,.901,3.002,.146,.061,.082)
box('dark',-2.187,.924,3.033,.074,.032,.048)
box('lampRed',-2.171,.925,3.064,.035,.01,.013)

# Flat spanner connection and protected cylinder ID.
box('iron',-1.452,.538,2.217,.082,.122,.084)
box('dark',-1.452,.538,2.258,.077,.097,.036)
box('seam',-1.451,.538,2.282,.051,.071,.013)
for j in range(3):
    box('edge',-1.451,.56-.023*j,2.291,.031,.005,.004)
# Layered stator, indexed inspection plates and central spindle.
turned('spun',[(.347,1.3955),(.304,1.374),(.156,1.374)],48)

# Recessed four-jaw centre lock.

add('spun',kit.move(kit.lathe([(.156,1.374),(.156,1.395),(.058,1.395),(.058,1.392)],24),cx,0,cz))
turned('steel',[(.058,1.392),(.055,1.392)],24)
turned('seam',[(.055,1.392),(.046,1.392)],24)
turned('steel',[(.046,1.392),(0,1.392)],24)
turned('spun',[(.089,1.395),(.089,1.399),(.06,1.399),(.06,1.395)],24)
for k in range(3):
    a=2*pi*k/3+.27
    polygon('iron',[(u,1.396,v) for u,v in arc(.102,.121,a-.056,a+.056,2)])
# Three recesses in the lock and flush locator lenses on the front shoulder.
for k in range(3):
    a=k*2*pi/3+.27
    x,_,z=radial(.109,a,1.386)
    polygon('rubber',[(x+.036*cos(t*pi/12),1.3952,z-.036*sin(t*pi/12)) for t in range(24)])
turned('dark',[(.368,1.37),(.368,1.3955),(.347,1.3955)],48)
for k in range(17):
    a=-.035+k*.143
    x,_,z=radial(.358,a,1.394)
    polygon('lampRing',[(x+.0073*cos(t*pi/12),1.3959,z-.0073*sin(t*pi/12)) for t in range(24)])
turned('steel',[(.39,1.358),(.39,1.37),(.368,1.37)],48)

# Seat the luminous hairline and keyways in a continuous turned carrier.
turned('dark',[(.304,1.374),(.32,1.396)],48)
turned('lampIndex',[(.32,1.396),(.32,1.4),(.315,1.4)],48)
turned('dark',[(.315,1.4),(.286,1.374)],48)
for k in range(18):
    a=k*pi/9
    polygon('spun',[(x,1.3744,z) for x,z in arc(.222,.264,a+.01,a+.34,1)])
    u,_,v=radial(.246,a+.15,1.374)
    polygon('iron',[(u+.009*cos(j*pi/3),1.374,v+.009*sin(j*pi/3)) for j in range(6)])

for i in range(24):
    a=i*pi/12
    # The cut lines expose the machined flange beneath the sectors.
    sector=arc(.418,.538,a+.009,a+pi/12-.009,2)
    polygon('rim',[(x,1.3424,z) for x,z in reversed(sector)])
    polygon('iron',[(x,1.3433,z) for x,z in reversed(arc(.452,.488,a+.033,a+.101,1))])
    polygon('dark',[(x,1.3433,z) for x,z in reversed(arc(.5,.533,a+.157,a+.226,1))])
    rod('steel',radial(.43,a+.114,1.343),radial(.43,a+.114,1.34325),.008,5)
    rod('dark',radial(.402,a,1.355),radial(.402,a,1.357),.009,5)
for j in range(12):
    a=j*pi/6
    # Cast jaws taper from a wide root at the drum to a narrower saddle.
    # A pair of hexagon heads flank the tie rod on the outer face.
    for h in [.085,1.146]:
        # The contact face stays flat under the nut. Each 45 degree rolled
        # shoulder has four intervals (32 stations per turn).
        shoulder=[(.518+.020*cos(t),.013+.020*sin(t)) for t in np.linspace(0,pi/4,5)]
        jaw=[(.447,-.038),(.494,-.038)]+[(u,-v) for u,v in shoulder[::-1]]
        jaw+=shoulder+[(.494,.038),(.447,.038)]
        bm=kit.extrude(jaw,.092,0,'xy')
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.normal.x<-.99],context='FACES')
        kit.turn(bm,'y',-30*j)
        model.add(node,'iron',kit.move(bm,cx,h,cz),smooth=62)
        axis=Vector((cos(a),0,sin(a)))
        # Two flush witness heads flank the proud socket bolt.
        for side in (-1,1):
            tip=Vector(radial(.538,a,h))+Vector((-sin(a),0,cos(a)))*(.029*side)
            # Flat square witness marks put the index 0.3 mm over the face.
            right=Vector((-sin(a),0,cos(a)))
            up=Vector((0,1,0))
            polygon('steel',[tip+axis*.0003+right*u+up*v for u,v in
                        [(-.006,-.006),(-.006,.006),(.006,.006),(.006,-.006)]])
        tip=Vector(radial(.538,a,h))
        rod('steel',tip,tip+axis*.011,.012,6,open_ends=True)
        rod('steel',tip+axis*.011,tip+axis*.0113,.0115,6)
        rod('dark',tip+axis*.0113,tip+axis*.0116,.006,6)
    # The saddle and the curved shell cover the inboard arc of each stay.
    shaft=kit.lathe([(.019,.115),(.019,1.115)],24)
    bmesh.ops.delete(shaft,geom=[f for f in shaft.faces if max(v.co.x for v in f.verts)<-.013],context='FACES')
    kit.move(shaft,.472,0,0)
    kit.turn(shaft,'y',-30*j)
    add('iron',kit.move(shaft,cx,0,cz))
for x in [-2.135,-2.004]:
    rod('iron',(x,1.068,2.84),(x,3.14,2.84),.038,6)
    box('iron',x,1.089,2.882,.096,.058,.147)
    rod('rubber',(x,1.068,2.84),(x,1.12,2.84),.062,24,open_ends=True)
# Rolled, polished steel and the two bright turns below the cover.
# Two inspection shutters, ID lugs, rolled lower belt and quick-release ears.
for a,h in [(1.49,.346),(.588,.455)]:
    panel=arc(.454,.47,a-.183,a+.183,4)
    # Only the service face protrudes beyond the jacket and its bands.
    lip=panel[:5]
    for low,high,finish in [(h-.004,h+.004,'iron'),(h+.004,h+.186,'dark'),(h+.186,h+.194,'iron')]:
        for l,r in zip(lip,lip[1:]):
            polygon(finish,[(l[0],low,l[1]),(l[0],high,l[1]),(r[0],high,r[1]),(r[0],low,r[1])])
    for j in [0,4]:
        l,r=panel[j],panel[-1-j]
        flange=[(l[0],h,l[1]),(l[0],h+.19,l[1]),(r[0],h+.19,r[1]),(r[0],h,r[1])]
        polygon('iron',flange if j else flange[::-1])
    for y in [h,h+.19]:
        polygon('iron',[(x,y,z) for x,z in (panel if y==h else panel[::-1])])

# Twin-line service ID and tamper screws on the small inspection box.
for y in (.506,.517):
    polygon('yellow',[(-1.451+u,y+t,2.292) for u,t in [(-.0185,-.002),(.0185,-.002),(.0185,.002),(-.0185,.002)]])
for x in (-1.481,-1.421):
    rod('steel',(x,.584,2.247),(x,.584,2.2493),.006,5)
# Pier hoses and couplings
for i in range(2):
    y=.733+i*.116
    line_between_glands('iron',[(-1.834,y+.411,2.862),(-1.924,y+.15,2.607),(-1.883,y+.017,2.514),(-1.768,y,2.445),
                         (-1.56,y+.066,2.413),(-1.461,y+.046,2.244)],.033)
    # Stepped compression flanges, with milled wrench flats, a dark
    # gasket and bolt ears. Each pipe centre terminates inside its socket.
    for x,h,z,sign in [(-1.834,y+.411,2.811,1),(-1.461,y+.046,2.303,-1)]:
        # Rolled flange shoulder, split locking nut and gasket. The
        # short neck under the nut terminates inside the pipe body.
        gland=kit.lathe([(.036,.024),(.057,.031),(.057,.047),(.036,.052)],24)
        kit.turn(gland,'x',90*sign)
        add('edge',kit.move(gland,x,h,z))
        rod('rubber',(x,h,z+sign*.003),(x,h,z+sign*.026),.039,6,open_ends=True)
        rod('iron',(x,h,z+sign*.051),(x,h,z+sign*.099),.044,6,open_ends=True)
        for k in range(4):
            u=x+.049*cos(k*pi/2)
            v=h+.049*sin(k*pi/2)
            rod('steel',(u,v,z+sign*.031),(u,v,z+sign*.026),.006,6)
    # Swaged ferrules follow the bend of each pipe.
    for u in (.14,.38,.62,.86):
        start=Vector((-1.883,y+.017,2.514))
        axis=Vector((.115,-.017,-.069))
        seat=start+u*axis
        rod('steel',seat,seat+.105*axis,.038,6,open_ends=True)
for x in [-1.766,-1.631]:
    rod('steel',(x,.54,2.406),(x,.54,2.415),.021,6)
    for k in range(8):
        u=x+.062*cos(k*pi/4)
        y=.54+.062*sin(k*pi/4)
        rod('iron',(u,y,2.384),(u,y,2.398),.008,5)
    # Lathe only the outside of the service boss. The two backing
    # flanges used to overlap the centre pipe for their full thickness.
    for m,profile in [('iron',[(.063,2.12),(.063,2.282)]),
                      ('steel',[(.063,2.282),(.079,2.284),(.079,2.316)]),
                      ('edge',[(.079,2.316),(.064,2.323),(.064,2.354)]),
                      ('steel',[(.064,2.354),(.078,2.358),(.078,2.386)]),
                      ('dark',[(.078,2.386),(.046,2.406),(0,2.406)])]:
        bm=kit.lathe(profile,24)
        kit.turn(bm,'x',90)
        add(m,kit.move(bm,x,.54,0))
for x in [-1.95,-1.872]:
    line_between_glands('dark',[(x,3.105,2.915),(x,1.105,2.919),
                         (x+.143,.89,2.76),(x+.158,.69,2.57)],.035)
for u in [-.2,0,.2]:
    box('iron',-.55+u,.095,-.903,.193,.174,.314)
box('dark',-.53,.101,-.903,.622,.163,.355,.008)
box('seam',-.53,.189,-.903,.587,.014,.322)
for x in [-.693,-.353]:
    box('dark',x,.232,-.909,.033,.05,.031)
rod('iron',(-.693,.25,-.909),(-.353,.25,-.909),.016,24)
for x in [-.781,-.638,-.405,-.267]:
    box('iron',x,.202,-.903,.032,.033,.37)
    box('dark',x,.111,-.718,.032,.082,.014)
for x in [-.587,-.461]:
    box('edge',x,.124,-.754,.054,.034,.019)
box('red',-.525,.142,-.759,.066,.015,.009)
# Rear guard, angled grip, and terminal brace
# A rolled hoop and a shorter inset grip. Join both straight legs below
# the tangencies so the small tube stays seated as the bend opens out.
sweep('edge',[(-1.74,.04,1.075),(-1.485,1.384,1.17),(-1.14,1.588,1.17),
              (-.963,1.17,1.17),(-.98,.016,1.17)],.023,cap=False,rolled=True)
sweep('steel',[(-1.505,1.28,1.163),(-1.369,1.27,1.215),(-1.128,1.212,1.205),
               (-.965,1.084,1.17)],.022,cap=False,rolled=True)
sweep('steel',[(-.951,1.348,.61),(-1.075,1.19,.61),(-.761,1.2,.61),(-.73,1.065,1.16)],.012,cap=False,rolled=True)

# Service well. Rolled lips, joists and the exposed ladder down to the pump floor.
# The inner and outer deck webs follow the 48 sectors exactly.
for r in [.656,1.318]:
    turned('iron',[(r-.026,-.119),(r,-.119),(r,.006)],48)
for a in np.arange(0,2*pi,pi/6):
    p,q=radial(.682,a,-.112),radial(1.31,a,-.112)
    rod('edge',p,q,.042,4)
    if -.15<sin(a)<.15 or cos(a)>.31:
        rod('iron',q,(q[0],-1.67,q[2]),.048,4)
for x in [-1.029,-.667,-.49,.297]:
    box('iron',x,-.879,.024,.057,1.581,.067)
    box('edge',x,-.12,.024,.085,.174,.096)
node='ladder_lower'
model.node(node)
for x in [-.462,-.112]:
    outline=[(x+side*.005+.016*cos(t),.423+.0425*sin(t))
             for side in (1,-1) for t in np.linspace((side<0)*pi-pi/2,(side<0)*pi+pi/2,13)]
    add('edge',kit.extrude(outline,1.674,0,'xz',(0,-.83,0)))
for i in range(6):
    y=-.14-i*.28
    # Continuous radiused top lips with both ends mortised into the rails.
    profile=[(-.034,-.0175),(.034,-.0175),(.034,.0125),(.029,.0175),(-.029,.0175),(-.034,.0125)]
    rung=kit.extrude(profile,.338,0,'zy',(-.287,y,.423))
    bmesh.ops.delete(rung,geom=[f for f in rung.faces if abs(f.normal.x)>.99],context='FACES')
    add('edge',rung)
    box('tread_map',-.287,y+.018,.423,.295,.005,.054)
node='engineering'
for x,z,w,d in [(-.287,.755,.36,.047),(-.262,.426,.522,.055),(-.276,.083,.44,.04)]:
    box('iron',x,-.081,z,w,.139,d)
for x in [-.536,-.094]:
    box('iron',x,-.093,1.022,.052,.172,1.235)
for x in [-1.194,-1.07,.79,1.179,-3.127]:
    box('iron',x,-1,-.241,.06,1.268,.105)
    rod('steel',(x,-1.634,-.151),(x,-.463,-.151),.038)
    for y in [-1.42,-.601]:
        box('iron',x,y+.0285,-.192,.091,.046,.088)
        rod('edge',(x,y,-.151),(x,y+.057,-.151),.044,6,open_ends=True)
# Header and the ladder reveal. The inner edge of the flange stays clear of the cut.
box('iron',-.287,-.022,.776,.371,.044,.064,.004)
box('edge',-.281,-.078,.804,.37,.063,.02,.003)
box('dark',-.28,-.12,.803,.366,.021,.026)
for x in [-.433,-.116]:
    rod('steel',(x,-.067,.816),(x,-.067,.826),.009,6)
box('seam',-.487,-.087,.897,.046,.125,.273)
# The perforated landing below and the treads, with daylight between bars.
slab('plate_map',[(-.258,.01),(.577,.01),(.58,1.373),(-.154,1.386)],-.728,.068)
for j in range(2):
    z=.359+j*.268
    y=-.174-j*.174
    for x in [-.03,.384]:
        box('iron',x,y-.044,z,.036,.086,.27)
    slab('plate_map',[(-.03,z-.133),(.384,z-.133),(.384,z+.133),(-.03,z+.133)],y+.002,.013)
    # The top edge of each web is inside the tread.
    for i in range(10):
        # Web ends are welded into the two cross bars.
        web=kit.box(.008,.043,.232,(-.02+i*.044,y-.022,z),bevel=0)
        bmesh.ops.delete(web,geom=[f for f in web.faces if abs(f.normal.z)>.99 or f.normal.y>.99],context='FACES')
        add('dark',web)
    for i in range(4):
        box('dark',.175,y-.014,z-.115+i*.076,.41,.022,.008)
    # Perforated shadow guard between the tread bars and the riser flange.
    box('plate_map',.177,y-.105,z-.092,.406,.153,.017)
    for x in [.013,.339]:
        box('edge',x,y-.107,z-.079,.021,.113,.014)
        rod('steel',(x,y-.07,z-.076),(x,y-.07,z-.06),.007,5)
# Punched foot of stair and boxed stringers.
slab('plate_map',[(-.19,.723),(.533,.723),(.526,1.016),(-.189,1.02)],-.513,.056)
box('iron',.162,-.536,1.022,.728,.038,.022)
box('dark',.16,-.562,1.021,.714,.013,.042)
# Fold the punched steel over the front of the top step.
for j in range(2):
    z=.496+j*.268
    y=-.174-j*.174
    box('plate_map',.177,y-.074,z,.411,.144,.012)
    for x in (.034,.175,.315):
        box('seam',x,y-.054,z+.008,.068,.009,.006)
# Rolled toe guards and dark risers below the stair nosings.
for j in range(2):
    y=-.175-j*.174
    box('dark',.175,y-.032,.48+j*.268,.442,.071,.014)
    box('iron',.175,y,.485+j*.268,.439,.015,.03)
    for i in range(7):
        box('seam',.006+i*.057,y-.034,.489+j*.268,.025,.015,.005)
for i in range(8):
    x=-.16+i*.083
    polygon('seam',[(x+u,-.532+v,1.033) for u,v in [(-.02,-.013),(.02,-.013),(.02,.013),(-.02,.013)]])
# Edge channels and the blue supply loom under the lowest rung.
box('seam',-.139,-.528,.866,.043,.032,.292)
box('iron',-.299,-.163,.806,.373,.036,.088)
# Coaming beside the lower opening with a bronze cap over the short return.
box('iron',-.307,-.081,.784,.379,.08,.038)
box('edge',-.305,-.033,.789,.385,.015,.036)
for j in range(6):
    x=-.467+j*.058
    box('rubber',x,-.092,.806,.039,.036,.009)
for h in [-.119,-.145]:
    path('blue',[(-.472,h,.823),(-.286,h-.012,.829),(-.098,h,.817)],.011,6)
for x in [-.161,.523]:
    path('edge',[(x,-.5,.747),(.384 if x>0 else -.03,-.412,.726)],.019,6)
    path('iron',[(x,-.514,1.019),(x,-.724,1.236)],.026,4)
for j in range(3):
    a=.926+j*.107
    rod('steel',(a,-1.48,.201),(a,-.751,.201),.022,6)
    for h in [-1.28,-.861]:
        rod('iron',(a,h,.201),(a,h+.029,.201),.033,6,open_ends=True)
for x in [-.696,-.617,-.553]:
    rod('steel',(x,-1.67,1.151),(x,-.135,1.151),.022)
box('iron',-.624,-.119,1.151,.236,.115,.123)
box('iron',-.624,-1.627,1.151,.236,.094,.123)
for x,z in [(-.602,1.32),(-.564,.511),(-1.026,.051)]:
    box('iron',x,-.614,z,.089,1.207,.095)
    box('iron',x,-.114,z,.114,.16,.125)
path('edge',[(-.708,-.064,1.291),(-.502,-.065,.471),(-.487,-.062,.01)],.04,4)
path('iron',[(-.729,-.152,1.269),(-.509,-.136,.456),(-.497,-.123,.018)],.035,4)
path('iron',[(-.695,-.084,1.23),(-.606,-.696,1.429),(-.611,-1.62,1.53)],.027,6)
for x in [-.842,.082]:
    path('edge',[(x,-1.668,1.77),(x,-.067,1.83),(x,0,1.79)],.024)
    path('lampWhite',[(x,-.642,1.89),(x,-.095,1.79)],.012)
    for h,z in [(-.638,1.89),(-.097,1.79)]:
        box('iron',x,h,z-.035,.054,.031,.103,.004)
box('dark',-.317,.001,.022,.424,.009,.058)
for i in range(8):
    a=-.518+.051*i
    polygon('yellow',[(a,.007,.002),(a+.026,.007,.002),(a+.046,.007,.048),(a+.02,.007,.048)])
for i in range(5):
    a=-.76+.049*i
    polygon('yellow',[(a,.007,.278),(a+.023,.007,.278),(a+.049,.007,.327),(a+.026,.007,.327)])
# Black coating on the bridge socket and the yellow slashes on the ladder side.
box('dark',-.645,-.008,.843,.081,.014,.042)

# Bridge fascia, gusset, inspection bolts and light channel.
path('iron',[(-1.128,-.047,1.294),(-.695,-.047,1.189),(-.492,-.047,.445)],.042,4)
box('edge',-.716,-.341,1.247,.046,.569,.042)
box('iron',-.716,-.071,1.272,.092,.092,.022)
path('edge',[(-.811,-.056,1.244),(-.709,-.056,1.251),(-.681,-.056,1.202)],.016,5)
for y in [-.05,-.084]:
    rod('dark',(-.716,y,1.281),(-.716,y,1.296),.008,5)
rod('iron',(-.727,-.117,1.276),(-.373,-.125,1.727),.019,5)
# Rolled rim and diagonal non-slip strips at the service ladder.
box('iron',-.298,-.032,.066,.39,.069,.056)
box('dark',-.298,.004,.063,.39,.012,.084)
for i in range(8):
    x=-.494+i*.049
    polygon('yellow',[(x,.012,.023),(x+.025,.012,.023),(x+.051,.012,.101),(x+.027,.012,.101)])
# Hazard paint follows the sheet edge at the upstage end of the bridge.
for i in range(5):
    x=-1.015+.103*i
    polygon('yellow',[(x,.006,.004),(x+.048,.006,.004),(x+.111,.006,.075),(x+.063,.006,.075)])
box('rubber',-.559,.005,.682,.087,.014,.515)
for i in range(5):
    z=.441+i*.101
    polygon('yellow',[(-.602,.015,z+.042),(-.518,.015,z),(-.518,.015,z+.054),(-.602,.015,z+.096)])
box('panel_map',-.352,.002,-.794,1.383,.009,.112)
for x in [-1.033,.326]:
    box('edge',x,.0005,-.818,.049,.008,1.632)
for z in [-1.599,-.712,-.017]:
    box('iron',-.357,.002,z,1.37,.008,.046)
for x,y,z in [(-.589,-.099,.453),(-.984,-.096,.147),(-.788,-.08,1.576)]:
    box('dark',x,y,z,.095,.095,.117)
    box('iron',x,y,z+.065,.063,.066,.016)
    box('edge',x,y,z+.076,.032,.012,.007)
# Corner protectors and recessed latch around the service case lid.
for x in [-.803,-.255]:
    for z in [-1.04,-.766]:
        box('dark',x,.183,z,.055,.061,.059)
for x in [-.718,-.525,-.311]:
    box('dark',x,.21,-.907,.119,.012,.206)
    box('edge',x,.217,-.963,.103,.011,.029)
# Paired corner plates with two dark captive screws apiece.
for x in (-.783,-.278):
    box('iron',x,.198,-.739,.082,.025,.048)
    for dx in (-.022,.022):
        rod('rubber',(x+dx,.21,-.739),(x+dx,.215,-.739),.006,5)
# Landing service case feet and silver catches
for x in [-.779,-.266]:
    box('rubber',x,.013,-.905,.079,.025,.355)
    box('iron',x,.136,-.713,.059,.061,.027)
    box('iron',x,.152,-.696,.046,.022,.018)
box('iron',-.519,.205,-.848,.238,.015,.102)
# Gasketed case with a folded grip seat, dark rubber buffers and a stamped service index.
box('panel_map',-.53,.19,-.903,.59,.022,.321,.004)
for x in (-.693,-.353):
    box('edge',x,.207,-.909,.069,.015,.065,.003)
for j,w in enumerate((.063,.034,.048)):
    polygon('edge',[(-.451+u*w,.101-j*.013+t,-.707)
                    for u,t in [(-.5,-.002),(.5,-.002),(.5,.002),(-.5,.002)]])
box('edge',-.463,.19,-.741,.192,.015,.042)
# Secondary pier skin and angled perforated fork.
for x in [-2.231,-1.609]:
    for j in range(6):
        rod('steel',(x,.55+j*.385,3.006),(x,.55+j*.385,3.0144),.009,5)
add('panel_map',kit.extrude([(-1.65,1.605),(-1.374,2.041),(-1.374,3.17),(-1.65,3.17)],.064,0,'xy',(0,0,2.944)))
for i in range(26):
    y=1.737+.055*i
    for j in range(4):
        x=-1.575+.043*j
        if y>1.697+j*.083:
            polygon('seam',[(x+u,y+v,2.9762) for u,v in [(-.012,-.014),(.012,-.014),(.012,.014),(-.012,.014)]])
add('edge',kit.extrude([(-1.594,1.609),(-1.338,2.003),(-1.338,3.173),(-1.405,3.173),
                        (-1.381,2.029),(-1.608,1.655)],.11,0,'xy',(0,0,2.948)))
for i in range(3):
    line_between_glands('iron',[(-3.47,.073,2.286+i*.185),(-3.34,1.96,2.286+i*.185),
                         (-3.348,2.348,2.357+i*.185),(-3.338,2.45,2.67+i*.185),
                         (-3.334,2.455,3.484)],.082)
    box('iron',-3.47,.056,2.286+i*.185,.233,.111,.16)
box('iron',-3.334,2.455,3.48,.255,.262,.108)
box('dark',-3.57,2.455,3.481,.258,.181,.075)
box('edge',-3.712,2.455,3.481,.04,.23,.122)
box('iron',-3.335,2.455,3.18,.421,.046,.061)
box('iron',-3.61,2.455,3.18,.272,.106,.105)
# Ceiling pins, individual ladder tread inserts, illuminated gauge lugs
for x in [-.792,-.522,-.262]:
    rod('iron',(x,2.894,-.694),(x,3.12,-.694),.038,24)

    polygon('lampPilot',[(x+.017*cos(t*pi/12),2.8938,-.694+.017*sin(t*pi/12)) for t in range(24)])
node='ladder'
for i in range(11):
    y=.202+i*.30+.003*(10-i)
    polygon('iron',[(u,y+t,.0465) for u,t in [(-.163,-.005),(.163,-.005),(.163,.005),(-.163,.005)]])
    ym=.221+i*.3+.003*(10-i)
    polygon('tread_map',[(u,ym,v) for u,v in [(-.1725,-.0195),(-.1725,.0335),(.1725,.0335),(.1725,-.0195)]])
    for x in [-.209,.209]:
        polygon('bright',[(x+u,ym-.02+t,.0445) for u,t in [(-.009,-.0085),(.009,-.0085),(.009,.0085),(-.009,.0085)]])
node='engineering'

for i in range(9):
    x=-1.68+i*.036
    polygon('dark',[(x+u+v*.105,.786+v*.26,2.258) for u,v in [(-.005,-.5),(.005,-.5),(.005,.5),(-.005,.5)]])

# Inner deck edging, return side and coolant manifolds.
box('iron',-.35,-.104,.042,1.388,.172,.052)
box('lampWhite',-.253,-.116,2.935,.316,.022,.03)
box('iron',-.253,-.116,2.903,.347,.043,.038)
for x in [-.395,-.111]:
    box('iron',x,-.081,2.888,.031,.153,.208)
rod('edge',(-.727,-.083,1.33),(-.01,-.091,2.364),.049,4)
# Double mounting eyes put the channel proud of the diagonal gusset.
rod('edge',(-.72,-.072,1.31),(-.689,-.03,1.389),.023,6)
rod('iron',(-.685,-.045,1.371),(-.313,-.059,1.838),.021,6)
# Flush polycarbonate cover over the recessed channel on the walk.
rod('iron',(-.721,-.007,1.422),(-.323,-.007,1.924),.022,6)
rod('lampWhite',(-.718,.006,1.431),(-.326,.006,1.919),.012,8)
for j in range(4):
    z=2.934+.51*j
    box('iron',2.212,-.27,z,.31,2.781,.353)
    box('panel_map',2.055,.539,z,.016,.95,.302)
    for y in [.159,.937]:
        box('edge',2.046,y,z,.017,.034,.33)
    box('red',2.046,.873,z,.004,.018,.122)
    for y in (.363,.408,.453):
        polygon('seam',[(2.0468,y+u,z+w) for u,w in [(-.009,-.089),(-.009,.089),(.009,.089),(.009,-.089)]])
    box('edge',2.198,1.154,z,.41,.072,.4)
    polygon('seam',[(2.165+u,1.1905,z+v) for u,v in [(-.134,-.154),(-.134,.154),(.134,.154),(.134,-.154)]])
    polygon('iron',[(2.165+u,1.191,z+v) for u,v in [(-.12,-.14),(-.12,.14),(.12,.14),(.12,-.14)]])
    rod('edge',(2.165,1.182,z),(2.165,3.129,z),.064)
    box('iron',2.165,3.073,z,.186,.116,.181)
    box('edge',2.165,3.022,z,.202,.021,.201)
    box('dark',2.165,-1.656,z,.14,.029,.147)
# Shallow folded cassettes behind the rail. An inset centre, returned
# shoulders and ferric red gasket follow the clipped filmed recesses.
for wall,sign in [(-3.73,1),(3.17,-1)]:
    for j in range(5):
        z=.058+j*1.10
        # Lower return. The tube rack crosses the top edge and leaves the
        # bottom half of the folded equipment doors exposed below the rail.
        if j<4:
            def side_sheet(material,depth,points):
                polygon(material,[(wall+sign*depth,y,z+sign*u) for y,u in points])
            for height,width in [(.026,.49),(1.206,.49)]:
                side_sheet('edge',.012,[(height-.012,-width),(height+.012,-width),
                                        (height+.012,width),(height-.012,width)])
            side_sheet('panel_map',.013,[(.055,-.47),(1.18,-.47),(1.18,.47),(.055,.47)])
            side_sheet('red',.014,[(.096,-.391),(.126,-.358),(.126,-.19),(.096,-.223)])
            side_sheet('dark',.014,[(.534,-.46),(.546,-.46),(.546,.46),(.534,.46)])
        for inset,depth,m in [(0,0,'iron'),(.037,.04,'edge'),(.067,.02,'iron')]:
            corners=clipped(z,1.274+inset,1.048-2*inset,1.398-2*inset,.093)
            border=[(wall+sign*depth,y,u) for u,y in corners[:6]+corners[8:]]
            if inset:
                for a in range(len(border)):
                    quad=[last[a-1],last[a],border[a],border[a-1]]
                    polygon(m,quad if sign<0 else quad[::-1])
            last=border
        polygon('panel_map',border if sign<0 else border[::-1])
        for dz in (-.402,.402):
            for y in (1.46,2.463):
                polygon('steel',[(wall+sign*.021,y+t,z+sign*u) for t,u in [(-.006,-.006),(.006,-.006),(.006,.006),(-.006,.006)]])
        # Flat maintenance tab lies on the upper edge of the recess.
        polygon('iron',[(wall+sign*.0207,2.266+t,z+sign*v)
                        for t,v in [(-.0385,-.1375),(.0385,-.1375),(.0385,.1375),(-.0385,.1375)]])
        polygon('red',[(wall+sign*.021,2.267+t,z+sign*v) for t,v in [(-.01,-.082),(.01,-.082),(.01,.082),(-.01,.082)]])
for x in [-3.58,2.958]:
    for i in range(4):
        z=2.791+i*.646
        box('iron',x,.737,z,.065,4.78,.11)
        # One-piece keyed hanger with a narrow lip and two seated screws.
        box('edge',x,1.614,z,.152,.064,.223,.008)
        for dz in (-.084,.084):
            sy=1 if x<0 else -1
            rod('steel',(x+sy*.076,1.614,z+dz),(x+sy*.08,1.614,z+dz),.009,6)
        box('iron',x,1.614,z,.091,.09,.155)
    sign=1 if x<0 else -1
    for z in (3.1585,4.3105):
        # Riser, mounting plate and split strap all share the pipe station.
        box('iron',x,.664,z,.071,1.116,.044)
        box('edge',x,1.16,z,.145,.047,.11)
    for j in range(3):
        y=.315+.347*j
        rod('iron',(x,y,2.872),(x,y,4.919),.099,24,open_ends=True)
        for z in (2.865,4.929):
            box('dark',x,y,z,.229,.229,.039)
        for z in (3.1585,4.3105):
            box('edge',x-sign*.087,y,z,.096,.218,.096)
            # The back half bears in the socket. Form the strap over the
            # exposed semicircle and turn both edges down into the pipe.
            bm=kit.lathe([(.097,-.038),(.111,0),(.097,.038)],
                         12,start=0 if sign>0 else pi,sweep=pi)
            kit.turn(bm,'x',90)
            add('edge',kit.move(bm,x,y,z))
            for side in (-1,1):
                box('iron',x-sign*.047,y+side*.092,z,.109,.046,.068)
# Aft service bays. The deep return carries removable clipped covers, a
# horizontal cable trunk, splice saddles and an overhead inspection race.
for x in [-2.84,-1.66,-.48,.7,1.88,3.06]:
    if -3<x<3:
        for mat,w,z in [('iron',.908,4.97),('edge',.861,4.933),('panel_map',.832,4.928)]:
            line=[(u,v,z) for u,v in clipped(x,.42+(.908-w)/2,w,1.86-(.908-w),.117)]
            if w<.908:
                for i in range(len(line)):
                    polygon(mat,[prior[i-1],line[i-1],line[i],prior[i]])
            prior=line
        polygon('panel_map',line[::-1])
        for dx in (-.35,.35):
            for y in (.631,2.05):
                rod('steel',(x+dx,y,4.928),(x+dx,y,4.919),.009,6)
        box('iron',x,1.99,4.921,.31,.058,.024)
        box('red',x,1.987,4.907,.19,.014,.006)
        box('edge',x,2.415,4.927,.071,.107,.135)

    box('edge',x,.72,5.033,1.161,4.716,.065)
    box('panel_map',x,.72,4.99,1.099,4.641,.042)
    for y in [.153,2.605]:
        box('iron',x,y,4.967,1.151,.03,.023)
rod('edge',(-3.58,2.415,4.882),(2.958,2.415,4.882),.03,24)
for x in (-3.58,2.958):
    box('iron',x,2.415,4.94,.125,.137,.24)
    box('edge',x,2.415,4.821,.081,.089,.018)
for side in (-1,1):
    # Horizontal seams, quarter-turn latches and punched air returns aft.
    x=-.48+side*.36
    box('iron',x,1.404,4.928,.095,.204,.036,.005)
    box('edge',x,1.414,4.9,.026,.137,.033,.005)
for x in (-.48,1.88,-2.84):
    box('dark',x,.78,4.923,.449,.195,.024)
    for i in range(6):
        # Open-backed folded louvres. The upper and lower lips remain visible.
        y=.714+.025*i
        for face in [[(-1,-1,-1),(-1,1,-1),(1,1,-1),(1,-1,-1)],
                     [(-1,1,-1),(-1,1,1),(1,1,1),(1,1,-1)],
                     [(-1,-1,-1),(1,-1,-1),(1,-1,1),(-1,-1,1)]]:
            polygon('edge',[(x+u*.1935,y+v*.0055,4.902+w*.0165) for u,v,w in face])
    for i in range(4):
        u=x-.105+.061*i
        polygon('red',[(u,.978,4.927),(u+.03,.978,4.927),(u+.07,1.026,4.927),(u+.04,1.026,4.927)])
for x in (-1.735,1.14):
    box('iron',x,3.003,4.778,.183,.104,.438)
    box('edge',x,2.975,4.867,.202,.031,.154)
for z in [4.896]:
    box('iron',-.28,3.034,z,6.843,.122,.172)
    box('lampCells',-2.42,2.97,z,1.104,.018,.077)
    # Retaining lips and five spring clips visible from below the service light.
    for side in (-1,1):
        box('edge',-2.42,2.967,z+side*.042,1.116,.021,.009)
        box('dark',-2.42+side*.566,2.969,z,.032,.032,.096)
    for k in range(-2,3):
        box('iron',-2.42+.221*k,2.959,z,.009,.009,.093)
# Contact pads beneath the latches. The deck around the ladder is cream under work light.
for x in [-.575,-.437]:
    box('seam',x,.142,-.723,.075,.091,.019)
    box('edge',x,.128,-.705,.043,.062,.011)
box('seam',-.46,.084,-.725,.154,.056,.027)
box('red',-.46,.078,-.71,.058,.028,.01)
# Elbow supports and steel cleats over the open well
path('steel',[(-.838,0,1.312),(-.786,-.044,1.376),(-.672,-.533,1.667)],.044,4)
path('steel',[(-.318,-.122,1.211),(-.323,-.72,1.203),(-.142,-.743,1.184)],.028,4)
box('plate_map',.89,-.77,1.861,1.265,.082,3.257)

# Inset tread flanges and return grille at the bottom of the well.
for j in range(2):
    y=-.174-j*.174
    z=.359+j*.268
    for x in (-.004,.355):
        lip=kit.extrude([(-.007,-.0045),(.007,-.0045),(.007,.0025),
                         (.005,.0045),(-.005,.0045),(-.007,.0025)],.243,0,'xy',(x,y+.006,z))
        bmesh.ops.delete(lip,geom=[f for f in lip.faces if f.normal.y<-.99],context='FACES_ONLY')
        add('edge',lip)
        for dz in (-.093,.093):
            rod('steel',(x,y+.009,z+dz),(x,y+.015,z+dz),.006,5,open_ends=True)
for i in range(4):
    box('iron',-.245,-.604-.033*i,1.043,.098,.014,.029)
# Stepped coolant enclosure below the left return, with two cover seams and a pilot bezel.
for y,z,w in [(.085,1.491,.76),(.188,1.421,.634),(.284,1.34,.481)]:
    box('blue',-2.98,y,z,w,.103,.485)
    # Flanged upper lids and four short slots around the embossed gasket.
    for dx in (-1,1):
        polygon('seam',[(-2.98+dx*(w*.5-.027)+a,y+.0521,z+c) for a,c in
                        [(-.004,-.2155),(-.004,.2155),(.004,.2155),(.004,-.2155)]])
    for k in range(4):
        x=-3.065+k*.051
        polygon('dark',[(x+u,y+.052,z+v) for u,v in [(-.012,-.101),(-.012,.032),(.012,.032),(.012,-.101)]])
    box('edge',-2.98,y,z+.246,w-.054,.075,.016)
    box('panel_map',-2.98,y,z+.254,w-.069,.063,.011)
    for dx in (-1,1):
        rod('steel',(-2.98+dx*(w/2-.058),y,z+.26),(-2.98+dx*(w/2-.058),y,z+.264),.007,6)
    for j in range(5):
        polygon('seam',[(-3.067+j*.037+u,y+v,z+.2615) for u,v in
                        [(-.0095,-.018),(.0095,-.018),(.0095,.018),(-.0095,.018)]])
    polygon('seam',[(-2.98+u*(w-.058),y+.0522,z+.161+t)
                    for u,t in [(-.5,-.0175),(-.5,.0175),(.5,.0175),(.5,-.0175)]])
# Post base picks up the raised equipment pad and its two hold-downs.
foot_x,_,foot_z=radial(1.29,3.35,.34)
box('edge',foot_x,.342,foot_z,.103,.019,.109,.008)
for dz in (-.039,.039):
    rod('steel',(foot_x,.351,foot_z+dz),(foot_x,.354,foot_z+dz),.009,6)
for x in (-3.282,-2.689):
    box('iron',x,.013,1.513,.115,.052,.406,.006)
    box('edge',x,.038,1.651,.063,.022,.082)
box('iron',-3.013,.197,1.675,.126,.042,.043)
box('edge',-3.014,.196,1.699,.088,.011,.009)
for x in [-3.206,-3.034,-2.849]:
    box('iron',x,.186,1.987,.166,.224,.386)
    box('panel_map',x,.186,2.181,.149,.207,.009)
    box('edge',x,.301,2.037,.153,.012,.292)
    polygon('panel_map',[(x+u,.3076,2.009+v) for u,v in [(-.069,-.101),(-.069,.101),(.069,.101),(.069,-.101)]])
    for mark in (-.064,-.027):
        polygon('steel',[(x+u,.308,1.99+mark+v) for u,v in [(-.041,0),(-.041,.01),(.041,.01),(.041,0)]])
    box('red',x,.307,2.118,.084,.004,.023)
    for y in [.127,.192,.26]:
        polygon('seam',[(x+u,y+v,2.1875) for u,v in
                        [(-.0715,-.009),(.0715,-.009),(.0715,.009),(-.0715,.009)]])
box('seam',-2.912,.283,2.183,.129,.057,.009)
# Rear lamp cheeks and horizontal slats across the lens cells
for x in [-1.564,.024]:
    box('iron',x,3.034,1.604,.155,.119,.224)
for x in [-1.174,.475]:
    box('blue',x,2.04,-.355,.15,2.114,.239)
    box('iron',x,1.109,-.346,.228,4.069,.13)
box('panel_map',-.358,-.875,-1.701,1.45,1.59,.068)
box('iron',-.142,2.967,-1.616,1.048,.06,.088)
for x0,x1,y0,s in [(-3.61,-1.517,2.579,.019),(.622,3.227,2.582,-.004)]:
    for k in range(13):
        t=y0-.044+.007*k
        polygon('iron',[(x0,t,-.297),(x1,t+s*(x1-x0),-.297),(x1,t+s*(x1-x0)+.003,-.297),(x0,t+.003,-.297)])
# Hard piping at the junction block
for y,x in [(.36,-1.91),(.417,-1.973)]:
    path('steel',[(-1.671,y,2.276),(-1.661,y,2.348),(-1.742,y,2.408),(x,y,2.529),(x,.662,2.529)],.024)
    box('iron',x,.63,2.529,.061,.049,.064)
for y in [.433,.517,.632]:
    box('dark',-1.523,y,2.253,.097,.066,.027)
    box('red',-1.523,y,2.269,.06,.034,.01)
    box('steel',-1.523,y,2.278,.033,.01,.006)

# Trim under the lighting bays, red maintenance slashes, fore rail return and deck edge.
for a,b,h in [(-3.672,-1.454,2.175),(.549,3.119,2.135)]:
    box('edge',(a+b)/2,h,-.315,b-a,.012,.025)
    box('iron',(a+b)/2,h-.024,-.321,b-a,.022,.018)

for x in [-2.129,-2.036,-1.929]:
    for y in [1.167,1.232]:
        rod('steel',(x,y,2.917),(x,y,2.972),.041,5,open_ends=True)
for x in [-1.714,-1.791]:
    box('edge',x,.57,2.397,.015,.04,.017)
path('bright',[(-1.783,.631,2.462),(-1.851,.649,2.506),(-1.905,.744,2.592)],.02)
# Tube collars on the handhold and feet visible under the reactor base.
for y in (.869,.913):
    rod('bright',(-.708,y-.009,2.62),(-.708,y+.012,2.62),.031,24,open_ends=True)
for x in [-1.884,-1.372]:
    rod('edge',(x,-1.675,1.787),(x,-.666,1.787),.062,6)
# Shadow gap at the ceiling end of the return wall
box('iron',-.36,3.072,4.674,6.754,.081,.158)
# Escape route around the pump floor and ladder brackets.
for x in [-.26,.26]:
    shoe=[(-.104,2.911),(-.063,2.87),(.021,2.87),(.05,2.899),(.05,3.025),(-.104,3.043)]
    add('iron',kit.extrude(shoe,.081,0,'zy',(x,0,0)))
    box('iron',x,2.974,.005,.093,.06,.122,.006)
    box('steel',x,2.962,.042,.038,.114,.014)
# Clamp the pump legs to the underside of the grating at the junctions.
for x in [-1.623,-.691]:
    rod('edge',(x,-1.658,.698),(x,-.052,.698),.049,4)

# Axial seams and the rounded register clamps on the head.
for j in range(24):
    a=j*pi/12
    rod('steel',radial(.398,a+.106,1.354),radial(.398,a+.106,1.369),.007,5)
    if j%3==0:
        slab('edge',arc(.369,.412,a-.039,a+.043,2),1.38,.025)
        rod('dark',radial(.392,a,1.38),radial(.392,a,1.387),.009,5)
# A casing on the support and an unlettered silver identification strip.
box('edge',-1.615,1.144,3.011,.056,.193,.042)
box('iron',-1.615,1.144,3.039,.049,.143,.018)
box('steel',-1.615,1.117,3.051,.024,.012,.011)
for x in [-.45,.325]:
    box('edge',x,2.951,-.154,.131,.222,.125)
# Recessed side-wall bins below the access panels, hazard slashes at the stair.
for j in range(3):
    x=1.08+j*.807
    box('iron',x,-1.323,-.29,.715,.62,.09)
    box('edge',x,-1.322,-.236,.651,.571,.021)
    box('panel_map',x,-1.322,-.217,.621,.542,.024)
    box('iron',x,-1.173,-.198,.33,.068,.025)
    box('bright',x,-1.183,-.183,.152,.019,.012)
# Wear collars at the two lowest rails and a formed nosing on the punched step.
for i in range(6):
    x=-.152+.093*i
    polygon('yellow',[(x,-.509,1.021),(x+.047,-.509,1.021),(x+.024,-.509,.942),(x-.023,-.509,.942)])
for x in [-.161,.523]:
    box('iron',x,-.518,1.006,.047,.04,.049)
    rod('steel',(x,-.512,1.031),(x,-.512,1.039),.008,5)
for y in (-1.488,-.789):
    box('iron',1.033,y,.052,.358,.089,.359)
for x in [-.793,-.666]:
    rod('steel',(x,-1.578,1.178),(x,-.189,1.178),.017)
for x in [-1.839,-1.3]:
    rod('iron',(x,.596,2.462),(x,1.025,2.462),.029)
    box('iron',x,1.016,2.462,.084,.064,.076)
    rod('bright',(x,.664,2.462),(x,.712,2.462),.043,6,open_ends=True)
# Handrail collars on both faces of the bridge and screen strut.
for x,y,z in [(-.73,.971,1.16),(-.532,.062,.424),(-.425,1.316,1.119)]:
    rod('iron',(x,y,z),(x,y+.028,z),.024,6)
for x in [-.381,-.115]:
    box('edge',x,2.955,-.152,.064,.076,.082)
for i in range(11):
    x=-.485+i*.048
    polygon('yellow',[(x,.006,.011),(x+.02,.006,.043),(x+.04,.006,.043),(x+.02,.006,.011)])
# Finned backing to the inspection terminal.
# Continuous heat spreader connects the hinge, fin stacks and shell.
console_part('iron',kit.extrude([(-.254,-.058),(-.22,-.097),(.22,-.097),(.254,-.058),
                                 (.254,.059),(.222,.097),(-.222,.097),(-.254,.059)],
                                 .043,0,'xy',(0,0,-.0435)))
for side in (-1,1):
    console_part('edge',kit.extrude([(side*.222,-.061),(side*.228,-.068),(side*.241,-.068),
                                      (side*.241,.062),(side*.235,.068),(side*.222,.068)],
                                      .016,0,'xy',(0,0,-.07)))
    for y in (-.046,.046):
        stud=kit.lathe([(.007,0),(0,0)],6)
        kit.turn(stud,'x',-90)
        console_part('bright',kit.move(stud,side*.232,y,-.078))
    for i in range(4):
        # Etch the key instead of burying individual solid dividers.
        tab=kit.box(.046,.005,.003,(side*.166,-.05-i*.009,-.066),bevel=0)
        bmesh.ops.delete(tab,geom=[f for f in tab.faces if f.normal.z>-.99],context='FACES_ONLY')
        console_part('seam',tab)

console_part('dark',kit.box(.446,.11,.015,(0,.015,-.066),bevel=0))
console_part('iron',kit.box(.407,.046,.011,(0,-.063,-.062),bevel=0))
for x in [-.176,.176]:
    for k in range(6):
        y=.061-k*.019
        fin=kit.box(.05,.008,.018,(x,y+.004,-.077),bevel=0)
        bmesh.ops.delete(fin,geom=[f for f in fin.faces if f.normal.z>.99],context='FACES')
        console_part('edge',fin)
# Test every corner, never just the centre of a potentially exposed face.
pieces=model.nodes['engineering']['pieces']
bounds=[]
for piece in pieces:
    for face in piece.data.polygons:
        coords=np.array([piece.data.vertices[i].co[:] for i in face.vertices])
        bounds.append((coords.min(0),coords.max(0)))
bounds=np.asarray(bounds)
buried=np.zeros(len(bounds),bool)
for lo,hi in cores:
    buried|=((bounds[:,0]>lo)&(bounds[:,1]<hi)).all(axis=1)
offset=0
for piece in pieces[:]:
    mesh=piece.data
    end=offset+len(mesh.polygons)
    mask=buried[offset:end]
    offset=end
    if mask.all():
        pieces.remove(piece)
        bpy.data.objects.remove(piece,do_unlink=True)
    elif mask.any():
        bm=bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if mask[f.index]],context='FACES')
        bm.to_mesh(mesh)
        bm.free()
counts=model.finish()
print('BUDGET',sum(counts.values()),counts,flush=True)
for ob in model.made.values():
    if not ob.data:
        continue
    data=ob.data.color_attributes['shade'].data
    if ob.name=='engineering' and 'recess' not in ob.data.materials:
        ob.data.materials.append(model.mats['recess'])
    # One shared sheet map. Use the corner tint for the darker catwalk panels.
    # Fix the face assignment before adding the tint. Keep the source corner
    # colours for brushed sheet and the darker return-wall panels.
    for face in ob.data.polygons:
        m=ob.data.materials[face.material_index].name
        p=face.center
        if ob.name=='engineering' and 1.48<p.y<1.72 and -.9<p.x<.4 and m in ('panel_map','iron','edge','red','dark'):
            face.material_index=ob.data.materials.find('recess')
            m='recess'
        if m=='nickel' and abs(p.z-.274)<1.021 and abs(math.hypot(p.x-cx,-p.y-cz)-.462)<.002:
            # Cylindrical UVs are continuous across the back seam.
            face.material_index=ob.data.materials.find('panel_map')
            uv=ob.data.uv_layers.active.data
            base=math.atan2(-p.y-cz,p.x-cx)
            for idx in face.loop_indices:
                q=ob.data.vertices[ob.data.loops[idx].vertex_index].co
                t=math.atan2(-q.y-cz,q.x-cx)
                uv[idx].uv=(.5+.46*(base+math.remainder(t-base,2*pi)),q.z)
        if m=='plate_map':
            # One punched-sheet atlas, two gauges. Blender -Y is bay +Z.
            landing=p.y>.0 and p.z>-.1
            uv=ob.data.uv_layers.active.data
            for idx in face.loop_indices:
                uv[idx].uv*=1.49 if landing else 1.21
        for idx in face.loop_indices:
            e=data[idx]
            shade=.90*(.232+.768*e.color[0])
            if m=='nickel':
                # Long cool speculars from the service strips around the drum.
                pos=ob.data.vertices[ob.data.loops[idx].vertex_index].co
                angle=math.atan2(-pos.y-cz,pos.x-cx)
                lobe=math.exp(-((angle-.79)/.211)**2)
                shade*=(.0019+.108*lobe+.032*math.exp(-((angle-1.44)/.113)**2))
                shade*=1.42 if pos.z<.36 else .92 if pos.z<.95 else 1.18
            if m in ('steel','iron','edge','bright') and 1.075<p.z<1.185 and math.hypot(p.x-cx,-p.y-cz)<.57:
                shade*=.28
            if m in ('iron','edge','steel','bright','blue','dark') and 1.315<p.z<1.41 and math.hypot(p.x-cx,-p.y-cz)<.55:
                shade*=.32 if m!='bright' else .45
            if m in ('edge','steel','iron') and -.1<p.x<.5 and .12<p.z<1.0 and -.82<p.y<.35:
                shade*=.22
            if m in ('iron','edge','steel','bright') and -1.7<p.x<-1.25 and 1.14<p.z<1.36 and -2.35<p.y<-1.75:
                shade*=.46
            if m=='edge' and -1.25<p.x<-.25 and .05<p.z<2.1 and .34<p.y<1.17:
                shade*=.116
            if m in ('edge','iron','steel') and -.39<p.x<.24 and p.z>.035 and -.27<p.y<.39:
                shade*=.123
            if m=='plate_map' and face.center.x<-.71:
                shade*=.8 if p.x<-1.15 else .97
            if m=='iron' and face.center.z<-.33 and -.9<face.center.x<.28 and abs(face.center.y+.09)<.26:
                shade*=.49
            if m=='edge' and -.057<face.center.z<.1 and -.245<face.center.x<.245:
                shade*=.79
            if m=='edge' and p.x<-.5 and .55<p.y<1.3 and .035<p.z<1.9:
                shade*=.37
            if m in ('iron','steel','edge') and -.4<p.x<.48 and -.34<p.y<.33 and .04<p.z<1.0:
                shade*=.18
            if m in ('edge','steel') and -.74<p.x<-.35 and -.13<p.y<.15 and p.z<.25:
                shade*=.31
            if m=='rubber' and p.z<.02 and -.64<p.x<-.49:
                shade*=.03
            if m in ('steel','edge','iron') and .59<p.x<1.9 and .23<p.z<1.04 and -2.2<p.y<-1.01:
                shade*=.13
            if m=='yellow' and p.y<-.3:
                shade*=.025
            if m=='yellow':
                shade*=.065 if p.z<-.1 else .12
            if m=='rubber' and .65<p.y<1.3 and p.z<.22:
                shade*=.16
            if m in ('iron','edge','seam','steel','bright','red','dark') and -.88<p.x<-.18 and .72<p.y<1.2 and .01<p.z<.29:
                shade*=.0021
            if m in ('steel','iron','edge') and -.3<p.x<.7 and .1<p.z<1 and -1.4<p.y<-.03:
                shade*=.32
            if m=='edge' and -1.25<p.x<-1.03 and -.1<p.z<3.1 and .4<p.y<1.65:
                shade*=.58
            if m in ('edge','iron','panel_map') and p.x>.4 and .3<p.z<2 and .24<p.y<.45:
                shade*=.51
            if m=='blue' and p.x<-2.5 and p.z<.36 and -1.96<p.y<-1:
                shade*=.14
            # The deep corner traps the work-light spill behind the terminal.
            if m in ('edge','panel_map','iron') and -1.26<p.x<-1.02 and .38<p.y<1.62 and .33<p.z<1.22:
                shade*=.45
            if m=='steel' and -1.19<p.x<-.61 and -1.77<p.y<-.73 and -.68<p.z<.25:
                shade*=.41
            if m=='edge' and p.x<-.9 and -2.54<p.y<-1.04 and p.z<.05:
                shade*=.39
            if m in ('panel_map','edge','iron') and -1.26<p.x<-1 and .35<p.y<1.62 and .05<p.z<.86:
                shade*=.38
            if m=='blue' and p.x<-2.5 and .03<p.z<.34 and -1.56<p.y<-1.28:
                shade*=.085
            if m=='recess' and p.z>1.03:
                shade*=1.49
            if m in ('panel_map','edge','iron','steel') and abs(p.x)<.6 and p.z>3 and -.95<p.y<.3:
                shade=max(shade,.52)
            if m=='collar':
                shade*=.24
            if m in ('edge','iron','panel_map') and -1.27<p.x<-1 and .34<p.y<1.62 and .86<p.z<1.9:
                shade*=.57
            if m in ('iron','steel','edge','bright') and -.72<face.center.x<-.3 and .406<face.center.z<.827 and -2.6<face.center.y<-2.327:
                shade*=.42
            if m in ('edge','iron','steel') and -2.34<p.x<-1.36 and -3.18<p.y<-2.875:
                shade*=.27
            if m=='bright' and p.z<.9 and p.x<-1.1 and -2.84<p.y<-2:
                shade*=.17
            if m in ('steel','iron','edge','bright') and -2.08<p.x<-1.34 and -2.49<p.y<-2.18 and .29<p.z<.95:
                shade*=.42
            if m=='blue' and p.x<-2.45 and .08<p.z<.39 and -2.17<p.y<-1.89:
                shade*=.29
            if m in ('edge','steel') and p.x>.33 and p.z<1.0 and p.y<-.5:
                shade*=.52
            if m in ('steel','edge') and -.18<p.x<1.6 and .29<p.z<1.1 and -2.6<p.y<-.4:
                shade*=.19
            if m in ('steel','edge','iron') and .3<p.z<1.03 and -.87<p.x<1.63 and -2.71<p.y<-.41:
                shade*=.71
            if m in ('edge','steel') and .81<p.z<1.19 and -.93<p.x<-.58 and -2.73<p.y<-2.53:
                shade*=.79
            if m in ('edge','iron','steel') and .34<p.z<1.07 and -.21<p.x<.5 and -.9<p.y<0:
                shade*=.32
            if m=='rim':
                shade*=.074
            if m in ('iron','edge','panel_map','steel','red') and (p.x<-3.66 or p.x>3.10):
                shade*=.34
            if m=='spun':
                pos=ob.data.vertices[ob.data.loops[idx].vertex_index].co
                shade*=.027+.22*math.exp(-((pos.x-cx+.027)/.055)**2)
            if m.startswith(('lamp','screen')):
                shade=1
            e.color=(shade,shade,shade,1)
            if m=='recess':
                # Dim pilot reflection above the recess, cut by the upper beam.
                pos=ob.data.vertices[ob.data.loops[idx].vertex_index].co
                high=.81+.63*max(0,min(1,(pos.z-1.54)/.93))
                e.color=(.134*shade*high,.177*shade*high,.154*shade*high,1)
            if m in ('edge','iron','steel') and -.9<p.x<-.21 and .15<p.z<1.45 and -.45<p.y<.45:
                e.color=(.57*shade,.6*shade,.56*shade,1)
            if m in ('steel','edge','iron','bright') and -1.8<p.x<-1.39 and -2.47<p.y<-2.23 and .44<p.z<.62:
                e.color=(.46*shade,.51*shade,.49*shade,1)
            if m in ('edge','iron','steel') and p.x<-2.48 and -1.91<p.y<-1.24 and .04<p.z<.36:
                e.color=(.079*shade,.141*shade,.32*shade,1)
            if m=='nickel':
                warm=(.34,.31,.26) if p.z<.36 else (.0005,.004,.006)
                e.color=tuple(g*shade*c for g,c in zip(warm,(1.58,1.39,1.34)))+(1,)
            # Work-light returns on the spun top, recessed front and
            # blue well. Use the colour attribute in both deliveries.
            if m in ('spun','rim','steel','collar','bright') and 1.31<p.z<1.4 and math.hypot(p.x-cx,-p.y-cz)<.56:
                e.color=tuple(e.color[k]*gain for k,gain in enumerate((.734,1.39,1.58)))+(1,)
            if m in ('panel_map','iron','edge','seam') and p.z<1.9 and .25<p.y<.47 and -3.59<p.x<-1.52:
                e.color=(1.62*shade,1.34*shade,1.14*shade,1)
            if m in ('edge','steel','iron') and 0<p.z<1.12 and -.45<p.x<.73 and -1.58<p.y<-.45:
                e.color=(.071*shade,.089*shade,.081*shade,1)
            if m in ('edge','iron','panel_map','blue') and p.z<.18 and 0<p.x<2.72 and -.9<p.y<.46:
                e.color=(.47*shade,1.28*shade,1.48*shade,1)
            if m in ('iron','edge','steel','rubber','dark','seam','panel_map') and .33<p.z<1.16 and abs(math.hypot(p.x-cx,-p.y-cz)-.49)<.075:
                e.color=tuple(e.color[k]*gain for k,gain in enumerate((.012,.221,.254)))+(1,)
            if m=='plate_map' and landing:
                pos=ob.data.vertices[ob.data.loops[idx].vertex_index].co
                pool=math.exp(-((pos.x+.68)/.79)**2-((pos.y-1.39)/1.18)**2)
                bounce=.8+.2*pool
                # Falloff across the front seam onto the shaded bridge apron.
                bounce*=.35+.65*min(1,max(0,pos.y/.51))
                e.color=(.706*bounce,1.213*bounce,1.208*bounce,1)
            elif m=='plate_map':
                # The plate that bridges the case and the reactor drum
                # picks up less cyan than the pool directly under the ladder.
                if p.x<-1.15 or -p.y>1.6:
                    e.color=(.128*shade,.242*shade,.24*shade,1)
                elif p.x<-.48 and p.z>-.1:
                    pos=ob.data.vertices[ob.data.loops[idx].vertex_index].co
                    spill=max(0,min(1,(-pos.y-.09)/.75))
                    e.color=(.455*shade,(.148+.246*spill)*shade,(.151+.259*spill)*shade,1)
                elif p.x<-.48:
                    e.color=(.197*shade,.257*shade,.269*shade,1)
                elif p.z<-.1:
                    e.color=(.014*shade,.405*shade,.66*shade,1)
            if not m.startswith(('lamp','screen')) and abs(p.x)<.61 and -.96<p.y<.32 and p.z>2.83:
                e.color=(.59,.77,.83,1)
            if m in ('panel_map','edge','blue') and p.x<-2.61 and -1.76<p.y<-1.04 and .02<p.z<.35:
                e.color=(.105,.214,.292,1)
            if 2.02<p.x<2.39 and -4.74<p.y<-2.69 and .04<p.z<1.19 and m in ('panel_map','edge','iron'):
                e.color=(.12,.21,.265,1)
            if m=='panel_map' and p.x<-1.5 and .3<p.y<.42 and 1.0<p.z<1.79:
                e.color=(.95*shade,1.21*shade,1.09*shade,1)
            if m=='nickel':
                # The laminations catch narrow cool returns at two azimuths.
                pos=ob.data.vertices[ob.data.loops[idx].vertex_index].co
                phi=math.atan2(-pos.y-cz,pos.x-cx)
                reflection=.011*math.exp(-((phi-.745)/.16)**2)+.002*math.exp(-((phi-1.31)/.088)**2)
                e.color=tuple(e.color[k]+reflection*t for k,t in enumerate((.04,.4,.51)))+(1,)
for m,mat in model.mats.items():
    bs=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    if m in ('edge','iron','steel','bright'):
        bs.inputs['Roughness'].default_value=.59 if m=='edge' else .49
    if m=='collar':
        bs.inputs['Roughness'].default_value=.53
        bs.inputs['Metallic'].default_value=.52
    if m in ('spun','rim'):
        # Broad highlights on turned metal under the hangar environment.
        bs.inputs['Roughness'].default_value=.45
        bs.inputs['Metallic'].default_value=.4
    if m=='nickel':
        bs.inputs['Roughness'].default_value=.27
        bs.inputs['Metallic'].default_value=.78
        mat.metallic=.78
        mat.roughness=.27
        bs.inputs['Specular IOR Level'].default_value=.00045
    if m in ('plate_map','recess','yellow','rubber','steel','iron','edge','seam','dark','bright','spun','rim'):
        bs.inputs['Specular IOR Level'].default_value=.048
    if m.startswith(('lamp','screen')):
        bs.inputs['Emission Color'].default_value=(*linear(colors[m]),1)
        bs.inputs['Emission Strength'].default_value=dict(lampCyan=.474,lampCells=.232,lampIndex=.25,lampRing=5.7,lampWhite=.98,lampBlue=.00035,lampRed=2.45).get(m,1)
if not args or args[0]=='export' or 'pack' in args or 'proof' in args:
    target=scratch/f'candidate{args[0]}.glb' if 'proof' in args else out
    # Apply the limit to the actual stream consumed by the game. The packer
    # drops collapsed faces. Validate a scratch copy before installing it.
    import json, shutil
    stage=scratch/f'candidate{args[0] if args else "export"}.glb'
    model.write(str(stage))
    buf=stage.read_bytes()
    header=json.loads(buf[20:20+int.from_bytes(buf[12:16],'little')])
    triangles=sum(header['accessors'][p['indices']]['count']//3
                  for mesh in header['meshes'] for p in mesh['primitives'])
    print('Packed triangles',triangles,flush=True)
    assert triangles<=45000
    if target!=stage:
        shutil.copyfile(stage,target)
if args and args[0]!='export':
    # EEVEE preview. Metre coordinates are converted exactly once, as in kit.finish.
    def B(p):
        return Vector((p[0],-p[2],p[1]))
    for m,mat in model.mats.items():
        nt=mat.node_tree
        bs=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
        v=nt.nodes.new('ShaderNodeVertexColor')
        v.layer_name='shade'
        mul=nt.nodes.new('ShaderNodeMixRGB')
        mul.blend_type='MULTIPLY'
        mul.inputs[0].default_value=1
        mul.inputs[1].default_value=bs.inputs['Base Color'].default_value
        if m.endswith('_map'):
            def tile(suffix):
                tex=nt.nodes.new('ShaderNodeTexImage')
                tex.image=bpy.data.images.load(str(HERE/f'engineering-{m[:-4]}-{suffix}.jpg'))
                return tex.outputs[0]
            tint=nt.nodes.new('ShaderNodeMixRGB')
            tint.blend_type='MULTIPLY'
            tint.inputs[0].default_value=1
            tint.inputs[1].default_value=mul.inputs[1].default_value
            nt.links.new(tile('color'),tint.inputs[2])
            nt.links.new(tint.outputs[0],mul.inputs[1])
            normal=nt.nodes.new('ShaderNodeNormalMap')
            slopes=tile('normal')
            slopes.node.image.colorspace_settings.name='Non-Color'
            nt.links.new(slopes,normal.inputs['Color'])
            nt.links.new(normal.outputs[0],bs.inputs['Normal'])
        nt.links.new(v.outputs[0],mul.inputs[2])
        nt.links.new(mul.outputs[0],bs.inputs['Base Color'])
    scene.render.engine='BLENDER_EEVEE'
    scene.eevee.taa_render_samples=12
    scene.render.resolution_x,scene.render.resolution_y=1600,800
    scene.render.resolution_percentage=100
    scene.view_settings.view_transform='Standard'
    scene.world=bpy.data.worlds.new('void')
    scene.world.color=(.0001,.0004,.0006)
    if scene.world.node_tree:
        scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.0001,.0004,.0006,1)
    def light(p,e,r=.4,col=(.173,.784,1),kind='POINT'):
        d=bpy.data.lights.new('spill',kind)
        d.energy=e
        d.shadow_soft_size=r
        d.shadow_maximum_resolution=.012
        d.use_shadow=e>=7
        d.color=col
        ob=bpy.data.objects.new('spill',d)
        scene.collection.objects.link(ob)
        ob.location=B(p)
        return d

    def wash(p,energy,radius,colour):
        # The hatch soffit shields the return wall from the landing spill.
        d=light(p,energy,radius,colour,'SPOT')
        d.spot_size=1.66
        d.spot_blend=.85
    # Shallow pools reflected up from the under-deck service runs.
    light((0,3.022,.33),7.1,.54,(.23,.78,1))
    light((-.425,.345,-.35),14.5,.53,(.61,1,.85))
    light((-.9,.234,.394),.54,.67,(.61,.42,.58))
    light((-.424,.507,-.201),14,.46,(.32,.98,.77))
    light((-.576,.213,-.984),18.5,.83,(.985,.95,.8))
    light((-.016,.391,-.423),18,.48,(.31,.92,.78))
    light((-1.264,.61,2.491),.23,.36,(.116,.58,1))
    light((-.42,.27,-.52),13.5,.63,(.43,1,.86))
    light((-2.837,.33,2.367),16,.58,(.09,.85,.89))
    light((-1.21,1.161,2.29),.115,.12,(.18,.61,.96))
    light((-.691,.342,-1.306),27,.57,(.73,.94,.826))
    light((-.53,2.51,-1.28),10,.41,(.57,1,.86))
    light((-1.234,.84,2.328),.57,.33,(.104,.51,.86))
    light((-2.676,.422,2.878),14,.71,(.17,.83,.99))
    light((-.967,.547,.742),16.8,.53,(.29,.81,.98))
    light((-1.683,.325,2.975),47,.54,(.156,.73,.94))
    light((.121,-.207,1.079),10,.32,(.07,.64,.814))
    light((.056,.158,.623),16,.36,(.23,.66,.84))
    light((.741,-.484,.335),29,.55,(.09,.55,.99))
    # Diffuse return from the deck work lights below the inspection head.
    wash((-.58,.79,-.682),163,.38,(.84,.92,.76))
    wash((-.728,.81,-1.25),243,.36,(1,.96,.78))
    light((-1.14,.917,2.171),1.42,.31,(.16,.69,1))
    light((-1.17,.361,2.337),3.94,.35,(.74,.86,1))
    light((-1.507,1.562,1.637),.68,.15,(.67,.95,1))
    light((-.882,1.331,-1.02),10,.63,(.32,.99,.9))
    light((-2.75,.575,2.419),3.95,.46,(.12,.75,.78))
    light((-2.928,.439,2.772),2.06,.29,(.13,.69,.71))
    light((-.083,.73,-.517),36,.58,(.25,.74,.68))
    light((-.187,.78,-1.087),21,.43,(.63,.82,.72))
    # Bay strips and pilots
    light((-1.543,2.643,.195),4.32,.45)
    light((-.19,1.719,-1.293),.2,.25,(.155,.56,.489))
    light((-1.143,.741,1.989),.51,.15,(.124,.58,.873))
    light((-2.18,2.4,.135),7,.65)
    light((-1.342,1.289,.637),3.12,.464,(.15,.86,1))
    light((1.6,2.6,.12),7,.65)
    light((.807,1.702,1.391),2.5,.67,(.24,.8,.89))
    light((-.859,1.172,.652),3.3,.32,(.36,.832,.969))
    light((-2.331,.765,2.932),.095,.091,(1,.001,.021))
    light((-1.559,.671,2.878),1.45,.232,(.334,.637,.822))
    light((-1.927,.9,3.216),.41,.29,(.18,.79,.97))
    light((-.973,2.12,-1.017),3.9,.373,(.48,1,.93))
    light((-.28,.603,-.836),40,1.34,(.57,1,.873))
    light((-1.932,.797,2.544),.74,.296,(.32,.644,.897))
    light((-1.635,1.426,3.218),.59,.397,(.327,.748,.822))
    light((-.943,1.509,-.769),.61,.236,(.58,1,.836))
    # Light scattered back from the lamp seats onto the brushed centre.
    for a in (0,pi/2,pi,3*pi/2):
        light(radial(.223,a,1.528),1.88,.19,(.14,.82,1))
    light((cx,1.59,cz),4.71,.36,(.034,.87,1))
    light((-1.18,1.51,2.04),.11,.23,(.26,.76,1))
    light((-1.136,.916,2.498),.37,.31,(.16,.682,.89))
    light((-1.575,1.465,1.79),2.28,.14,(.117,.938,1))
    light((-1.47,.236,2.402),.49,.23,(.97,.714,.406))
    light((-.736,.65,.417),.92,.554,(1,.343,.369))
    light((-.665,.526,-.117),.206,.395,(.809,.62,.633))
    light((-.689,.778,-.13),.239,.817,(.438,.756,.907))
    light((-.423,-.443,.954),2.98,.157,(.132,.62,1))
    light((-.183,-.373,.998),1.61,.113,(.035,.519,.936))
    light((-1.719,1.778,2.643),1.55,.36,(.102,.579,.74))
    light((-1.793,1.464,1.863),1.09,.194,(.116,.65,.683))
    light((-1.047,.867,2.701),.217,.119,(.672,.812,.744))
    light((-1.129,.992,2.766),1.13,.197,(.137,.759,.95))
    light((-.401,.587,1.604),.19,.612,(.221,.688,.834))
    light((-.811,.164,.966),.285,.438,(.471,.552,.675))
    light((-1.294,.886,2.595),.727,.217,(.25,.61,.741))
    light((-1.241,.149,2.724),4.6,.14,(.98,.831,.586))
    light((-.75,-.331,.962),2.6,.285,(.189,.686,1))
    light((1.186,-.844,.654),7.3,.531,(.04,.442,.974))
    light((-.454,2.303,-.886),4.16,.43,(.63,1,.87))
    light((-.313,.184,.859),.605,.171,(.041,.44,1))
    light((-.822,.473,.332),.84,.47,(.51,.683,.741))
    light((-1.144,1.417,.274),1.68,.421,(.233,.601,.91))
    light((-1.337,1.306,2.463),.34,.149,(.137,.728,.92))
    light((-.162,2.254,-1.203),7.7,.455,(.75,1,.84))
    light((-2.257,2.143,.631),43,.55,(.175,.682,.921))
    light((-1.546,1.621,1.42),.28,.34,(.449,.854,1))
    light((-1.525,1.492,1.641),.16,.143,(.61,1,.981))
    light((-2.179,1.406,2.229),1.31,.13,(.343,.827,.97))
    light((-1.893,1.073,3.142),.283,.156,(.391,.766,1))
    light((-.196,1.919,-.176),2.8,.364,(.528,.925,1))
    light((-.628,1.157,1.421),.057,.273,(.369,1,.851))
    light((-.451,-.367,.795),2.1,.162,(.138,.581,1))
    light((-.366,-.158,.286),.27,.096,(.2,.342,1))
    light((.607,-.577,.461),42,.71,(.047,.549,1))
    light((.221,-.332,.866),2.9,.72,(.257,.85,1))
    light((.918,.561,1.321),.88,.51,(.211,1,.97))
    light((-1.041,1.032,2.819),.824,.184,(.592,.829,1))
    light((-1.761,1.14,2.003),1.04,.25,(.223,.742,1))
    light((-1.852,1.585,2.107),1,.305,(.1,.76,.77))
    light((-2.438,1.637,3.318),.554,.268,(.093,.707,.943))
    light((-1.357,2.423,3.163),3.2,.29,(.137,.703,.87))
    light((.65,-.423,.609),17,.38,(.079,.584,1))
    light((-.829,.213,1.435),.99,.18,(.337,.562,.712))
    light((-2.314,.61,2.843),.981,.21,(.001,.562,1))
    light((-1.525,1.631,1.41),.26,.14,(.17,.834,1))
    light((-1.086,.472,2.879),1.1,.11,(.537,.754,1))
    light((-.733,.311,1.617),.023,.431,(.404,.552,.616))
    light((-.823,.728,-.779),.066,.623,(.726,.845,.869))
    light((-.832,1.5,2.424),.225,.086,(.139,.765,.851))
    light((-1.494,1.583,1.486),.276,.125,(.375,.637,.852))
    light((-.313,1.935,.104),1.34,.44,(.095,.714,.867))
    light((-1.174,.263,2.632),.12,.113,(.564,.726,.861))
    light((-1.395,1.452,1.471),.92,.166,(.117,.775,.979))
    light((-.255,.191,-1.106),.41,.352,(.372,.763,.772))
    light((-1.405,1.579,1.346),.54,.225,(.433,.942,.989))
    light((-1.691,.222,2.24),.65,.153,(1,.584,.257))
    light((-1.234,.745,2.509),.24,.21,(.07,.39,.55))
    light((-1.694,.792,2.962),.41,.157,(.11,.51,.76))
    light((-2.11,.442,1.522),2.16,.275,(.16,.812,.904))
    light((1.145,.068,.224),8.5,.482,(.116,.424,.831))
    light((-.343,.37,-.165),.175,.853,(.615,.78,.73))
    light((-.483,-.289,1.094),1.65,.227,(.21,.712,1))
    light((-.993,-.225,1.442),1.405,.323,(.35,.521,.782))
    light((.388,-.293,.315),.81,.719,(.187,.759,.996))
    light((-.692,.664,.074),.15,.595,(.511,.824,.808))
    light((-.831,1.652,.494),.67,.609,(.028,.136,.184))
    light((-.123,.911,1.885),.85,.831,(.183,.673,.934))
    light((-.875,.323,1.01),.28,.544,(.592,.621,.811))
    light((.69,1.267,.591),.728,.694,(.019,.299,.489))
    light((-.925,.585,2.962),.56,.09,(.365,.642,.823))
    light((-1.298,.273,2.679),.212,.27,(.387,.722,.955))
    light((-1.313,.89,2.895),.383,.063,(.547,.848,.989))
    light((-1.126,1.314,2.72),.394,.147,(.309,.733,.967))
    light((-1.516,1.485,1.634),.018,.065,(.6,.966,1))
    light((-1.564,1.841,1.927),.16,.32,(.187,.882,1))
    light((-.746,.518,.746),.36,.476,(.865,.692,.823))
    light((1.332,1.644,.535),2.31,.82,(.051,.572,.565))
    light((-.85,.523,2.107),1.4,.187,(.297,.754,.987))
    light((-1.04,.743,2.729),.89,.161,(.244,.703,.954))
    light((-1.12,1.445,2.275),.028,.31,(.208,.701,1))
    light((-1.234,1.183,2.364),.32,.11,(.316,.722,1))
    light((-1.035,.981,.816),1.89,.34,(.11,.422,.679))
    light((-2.785,.114,2.85),2.3,.32,(.055,.651,.831))
    light((-2.017,.429,2.509),.57,.13,(1,.721,.41))
    light((-1.422,1.43,1.372),.59,.131,(.164,.893,.986))
    light((-2.02,2.073,1.841),.78,.358,(.106,.83,.94))
    light((-.128,.975,.411),.291,.64,(.332,.734,.84))
    light((-.85,-.752,.425),4.32,.38,(.031,.438,1))
    light((.8,-.59,-.52),25,.43,(.087,.45,1))
    light((-2.482,.39,2.879),3.4,.62,(.142,.671,.78))
    light((cx-.092,1.79,cz+.05),.69,.314,(.241,.753,.95))
    light((-.982,1.346,1.832),.08,.261,(.25,.658,.767))
    light((-1.294,.193,2.678),1.35,.448,(.977,.728,.532))
    light((-2.662,.641,3.33),1.23,.596,(.08,.657,.733))
    light((-.397,.016,-.24),1.91,.452,(.67,1,.768))
    light((1.395,2.39,.111),6.7,.729,(.058,.392,.839))
    light((-1.485,.103,2.548),1.34,.436,(1,.683,.312))
    light((-.628,.178,1.723),1.25,.32,(.185,.513,.795))
    light((-.712,1.816,-.743),1.51,.239,(.222,.775,.742))
    light((-.28,1.15,2.019),2.32,.47)
    light((-.11,1.688,1.383),2,.51,(.2,.81,.97))
    light((-2.46,.91,2.56),1.69,.46)
    light((-2.88,1.263,3.338),3.5,.71)
    light((-1.994,1.35,2.705),.34,.306,(.281,.702,1))
    light((-1.12,1.149,3.24),.31,.44)
    light((-1.32,2.08,3.246),1.48,.62,(.23,.76,1))
    light((.949,.604,1.145),4.25,.439,(.201,.799,.98))
    light((-.045,.111,1.892),2.6,.4,(.77,.819,.79))
    light((-1.42,.4,2.51),.632,.24,(1,.71,.44))
    light((-1.76,.268,2.525),.713,.17,(1,.73,.49))
    light((-1.147,1.128,2.386),.345,.185,(.37,.69,.85))
    light((-2.192,1.523,1.59),2.07,.325)
    light((1.64,2.032,.28),2,.69)
    light((-3.025,.495,2.814),6.18,.61,(.068,.91,.972))
    light((-1.116,.841,2.419),.35,.162,(.17,.57,.77))
    light((-.239,-.466,.836),9.1,.33,(.1,.69,1))
    light((.87,1.71,4.07),17,.87,(.189,.511,.556))
    light((-2.39,2.58,4.674),3,.39,(.16,.65,.81))
    light((1.451,-.349,.183),21,.48,(.003,.43,1))
    light((1.68,1.4,.329),2.1,.679)
    light((-2.737,1.833,.271),5.4,.47)
    light((-2.006,.17,2.51),2.22,.53,(.005,.751,.78))
    for x in [-2.6,-.3,1.25]:
        light((x,-.65,.15),36,.7,(.004,.283,.532))
    eye=(.47032,3.12370,6.17272)
    right=(.943971,.188493,-.270904)
    up=(-.257803,.93364,-.248702)
    forward=(-.206048,-.304608,-.929924)
    cam=bpy.data.objects.new('21',bpy.data.cameras.new('21'))
    scene.collection.objects.link(cam)
    scene.camera=cam
    cam.matrix_world=Matrix([B(right),B(up),-B(forward)]).transposed().to_4x4()
    cam.location=B(eye)
    cam.data.lens=1239.71*36/1600
    cam.data.clip_start=2.02
    # Close inspection in room coordinates. A small diffuse work light travels
    # with the observer so occluded hardware is readable in both passes.
    if args[0] in ('before','after','inspect'):
        scene.render.resolution_x,scene.render.resolution_y=560,448
        scene.eevee.taa_render_samples=3
        cam.data.clip_start=.025
        cam.data.angle=math.radians(81)
        views={
            'ladder':((0,.70),(0,1.53,0)),
            'hatch':((0,.68),(0,2.97,.02)),
            'boots':((.01,-.70),(0,.04,0)),
            'case':((-.49,-.21),(-.52,.16,-.91)),
            'reveal':((-.48,-.79),(-.48,1.38,-1.57)),
            'ladder-lower':((-.28,1.13),(-.28,-.78,.42)),
            'well':((-.66,.07),(-.32,0,.68)),
            'face':((-1.03,1.17),(-.46,1.64,.974)),
            'console':((-.24,.31),(-.46,1.64,.974)),
            'console-back':((-.60,1.69),(-.46,1.64,.974)),
            'bridge':((-.83,.50),(-.73,1.05,1.16)),
            'stairs':((.08,.45),(.54,-.43,1.01)),
            'return':((.42,1.08),(1.03,.72,1.38)),
            'crown':((-.805,1.81),(-1.575,1.377,1.754)),
            'socket':((-2.31,2.22),(-2.91,.906,2.57)),
            'yoke':((-.025,1.53),(-.451,1.54,1.025)),
            'elbow':((1.04,1.49),(1.579,.852,2.047)),
            'head':((-.49,1.75),(-1.18,1.36,1.75)),
            'drum':((-.55,2.44),(-1.11,.82,2.02)),
            'grip':((-.98,3.32),(-.98,1,2.62)),
            'valve':((-1.4,3.01),(-1.51,.52,2.31)),
            'pier':((-2.74,2.91),(-2.07,1.26,2.97)),
            'fork':((-1.06,3.58),(-1.49,.65,2.99)),
            'walk':((-2.51,1.82),(-2.79,0,1.19)),
            'rail':((-2.32,1.72),(-2.83,.85,1.26)),
            'panel':((-1.86,.43),(-1.86,1.54,-.27)),
            'header':((-1.91,.46),(-1.91,2.69,-.25)),
            'cyan':((1.32,.85),(1.32,2.78,.08)),
            'pipes':((1.51,.52),(1.51,-.51,-.19)),
            'return-wall':((-.33,4.36),(-.33,1.58,5.06)),
            'turn':((-.64,.49),(-.294,.921,-.15)),
            'floor-guard':((.09,-.51),(-.12,.73,.196)),
            'saddle':((-.63,2.399),(-1.13,1.147,2.023)),
            'bridge-sole':((-.901,.296),(-.865,.018,.997)),
            'manifold':((-1.298,2.998),(-1.65,.57,2.39)),
            'tread':((-.056,-.687),(0,1.484,.01)),
            'handrail':((.233,1.892),(.87,.778,1.56)),
            'rear-service':((1.88,4.225),(1.88,1.55,4.93)),
            'deckhead':((-1.987,2.39),(-2.364,3.02,2.988)),
            'riser':((-.287,.967),(-.287,-.8,.423)),
            'ceiling':((-2.4,4.2),(-2.4,2.94,4.89))}
        light((0,0,0),4,.49,(.58,.84,1))
        fill=scene.collection.objects[-1]
        for name,((x,z),target) in views.items():
            fill.data.energy=19 if name in ('turn','floor-guard','saddle','bridge-sole','manifold','tread','handrail','rear-service','deckhead','riser') else 4
            if args[0]=='inspect' and name not in args[1:]:
                continue
            for height,label in [(1.6,''),(1.2,'-up')]:
                eye=B((x,height,z))
                aim=B(target)
                if label:
                    aim.z=max(aim.z+.2,1.58)
                cam.location=eye
                cam.rotation_euler=(aim-eye).to_track_quat('-Z','Y').to_euler()
                fill.location=eye+Vector((.07,.09,.15))
                scene.render.filepath=str(scratch/f'close-{name}{label}-{args[0]}.png')
                bpy.ops.render.render(write_still=True)
        sys.exit(0)
    result=scratch/f'round{args[0]}-21.png'
    scene.render.filepath=str(result)
    bpy.ops.render.render(write_still=True)
    ref=scratch.parents[2]/'refs/rocinante/frames/21-engineering-reactor-ladder.jpg'
    def pixels(path):
        im=bpy.data.images.load(str(path))
        im.colorspace_settings.name='Non-Color'
        return np.array(im.pixels[:],dtype=np.float32)
    # Local halation across the diffusers, before the still comparison.
    raw=pixels(result).reshape(800,1600,4)
    bright=np.maximum(raw[:,:,:3].max(2)-.63,0)[...,None]*raw[:,:,:3]
    def scatter(data,r):
        for axis in (0,1):
            data=np.pad(data,[(r+1,r) if j==axis else (0,0) for j in range(3)],mode='edge')
            integ=np.cumsum(data,axis=axis,dtype=np.float64)
            data=(np.take(integ,range(2*r+1,integ.shape[axis]),axis=axis)-
                  np.take(integ,range(integ.shape[axis]-2*r-1),axis=axis))/(2*r+1)
        return data
    raw[:,:,:3]+=scatter(bright,3)*.66+scatter(bright,12)*.88
    raw[:,:,:3]=.56*raw[:,:,:3]+.44*scatter(raw[:,:,:3],1)
    # Cool toe and slight blue-green bias of the exposed deck.
    raw[:,:,:3]=raw[:,:,:3]*[.93,.96,.98]+[.003,.023,.025]
    raw=np.clip(raw,0,1).ravel()
    rendered=bpy.data.images.new('developed',1600,800)
    rendered.colorspace_settings.name='Non-Color'
    rendered.pixels.foreach_set(raw)
    rendered.filepath_raw=str(result)
    rendered.file_format='PNG'
    rendered.save()
    source=pixels(ref)
    def sample(label, arr, areas):
        print(label, {key:tuple(round(float(v),1) for v in arr[y:Y,x:X,:3].mean((0,1))*255) for key,(x,y,X,Y) in areas.items()})
    areas=dict(leftwalk=(25,678,119,725), deckRear=(806,503,837,553), deckFront=(762,619,788,664), rear=(938,298,991,413), deck=(657,615,715,677), bridge=(759,544,811,588),
               landing=(831,492,995,613), lid=(462,375,623,435), jacket=(470,492,590,572),
               wall=(480,256,553,340), rails=(891,541,936,668), well=(1012,648,1108,798))
    sample('still',source.reshape(800,1600,4)[::-1],areas)
    sample('render',raw.reshape(800,1600,4)[::-1],areas)
    pair=bpy.data.images.new('comparison',3200,800)
    pair.colorspace_settings.name='Non-Color'
    pair.pixels.foreach_set(np.hstack([source.reshape(800,1600,4),raw.reshape(800,1600,4)]).ravel())
    pair.filepath_raw=str(scratch/f'pair{args[0]}-21.png')
    pair.file_format='PNG'
    pair.save()
    blend=(np.rint(raw*255)/255+source)*.5
    im=bpy.data.images.new('overlay',1600,800)
    im.colorspace_settings.name='Non-Color'
    im.pixels.foreach_set(blend)
    im.filepath_raw=str(scratch/f'overlay{args[0]}-21.png')
    im.file_format='PNG'
    im.save()
