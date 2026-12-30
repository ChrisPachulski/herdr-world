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
colors = dict(panel_map='3c5157', plate_map='c6cbc1', iron='283239', seam='080f15',
              edge='627580', steel='98abb2', bright='b7c9d1', dark='141b21',
              rubber='090e12', red='591e26', yellow='d4b541', blue='233f52',
              lampCyan='11d7ff', lampCells='43beee', lampRing='afcfff', lampWhite='ffece1',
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
    h=.000043*fine+.0001*paint+.00032*soft-.00011*wear
    relief('panel',h,.864+.031*soft+.018*paint+.013*fine+.105*wear)
    # Staggered round deck punches. Height includes the pressed lip.
    d=np.hypot((x*20+.5*np.floor(y*24))%1-.5,(y*24%1-.5)/1.2)
    hole=np.clip((.292-d)*29,0,1)
    lip=np.exp(-((d-.302)/.024)**2)
    relief('plate',.000026*fine+.00012*paint+.00065*lip-.006*hole,
           (.85+.014*fine+.026*soft+.014*paint+.132*lip+.06*wear)*(1-.945*hole))
    u,v=x*16,y*16
    alt=np.floor(u+np.floor(v))%2
    a,b=u%1-.5,v%1-.5
    long,short=a+(1-2*alt)*b,a-(1-2*alt)*b
    rib=np.clip((1-(long/.65)**2-(short/.155)**2)*2.6,0,1)
    relief('tread',.002*rib+.00004*fine,.675+.18*rib+.028*paint+.014*soft)
if not args or args[0]=='export' or not (HERE/'engineering-plate-color.jpg').exists():
    bake()

colors.update(lampIndex='21b9e4',tread_map='7d868a',lampPilot='70ceff')
model = kit.Model('engineering',{m:(linear(c),.32 if m in ('steel','bright') else .54,
                  .68 if m in ('steel','iron','bright') else .22) for m,c in colors.items()},
                  {'rays':16,'reach':.28,'floor':0.})

for name in ('engineering','ladder','screen_reactor'):
    model.node(name)
node='engineering'
def add(m,bm):
    model.add(node,m,bm)

def box(m,x,y,z,w,h,d,b=0):
    add(m,kit.box(w,h,d,(x,y,z),bevel=b))

def rod(m,a,b,r=.014,n=6):
    v=Vector(b)-Vector(a)
    # A single profile per end avoids redundant zero-width bevel rings.
    bm=kit.lathe([(0,-v.length/2),(r,-v.length/2),(r,v.length/2),(0,v.length/2)],n)
    bm.transform(Vector((0,1,0)).rotation_difference(v).to_matrix().to_4x4())
    add(m,kit.move(bm,*(Vector(a)+v/2)))

def path(m,pts,r=.014,n=6):
    for a,b in zip(pts,pts[1:]):
        rod(m,a,b,r,n)

def slab(m,pts,y,h):
    add(m,kit.extrude(pts,h,0,'xz',(0,y-h/2,0)))

def polygon(m,pts):
    bm=bmesh.new()
    bm.faces.new([bm.verts.new(p) for p in pts])
    bm.normal_update()
    add(m,bm)

def rail(pts,mid=True,h=.93):
    for x,z in pts:
        root=-.727 if x>.42 else 0
        rod('steel',(x,root,z),(x,h,z),.017,6)
    for y in ([h,.68] if mid else [h]):
        path('steel',[(x,y,z) for x,z in pts],.019)

# Ladder to the upper hatch and the recessed landing.
node='ladder'
for x in [-.21,.21]:
    box('edge',x,1.62,0,.032,3.24,.065)
    box('steel',x,1.62,.034,.023,3.24,.005)
for i in range(11):
    box('steel',0,.201+i*.30,.005,.4,.03,.073)
node='engineering'
box('plate_map',-.355,-.046,-.82,1.39,.092,1.68)
box('panel_map',-.35,.739,-1.72,1.42,4.815,.12)
for x in [-1.12,.41]:
    box('panel_map',x,.739,-1.017,.14,4.815,1.595)
for x in [-.27,.27]:
    rail([(x,-.287),(x,.098)],False,h=.96)
# Recessed panels, clipped shoulders and stepped coamings
def clipped(x,y,w,h,c):
    a,b=x-w/2,x+w/2
    return [(a,y+c),(a+c,y),(b-c,y),(b,y+c),(b,y+h-c),(b-c,y+h),
            (x+.13,y+h+.016),(x-.13,y+h+.016),(a+c,y+h),(a,y+h-c)]
def door_panel(x,y,z,w,h):
    layers=[(0,0,'iron'),(.012,.029,'iron'),(.035,.031,'dark'),(.047,.016,'dark'),
            (.059,.017,'iron'),(.068,.032,'panel_map'),(.081,.032,'red'),(.083,.032,'iron'),(.095,.019,'panel_map')]
    previous=None
    for inset,depth,m in layers:
        line=[(u,v,z+depth) for u,v in clipped(x,y+inset,w-2*inset,h-2*inset,.081-inset*.52)]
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
    box('iron',x,2.64,-.418,w,.883,.135)
    for y in [1.98,2.03,2.23,2.34,2.752,3.014]:
        box('seam',x,y,-.339,w,.009,.018)
    # Double light troughs. The left bay is lower in the frame.
    x0,x1,H=(-3.59,-1.64,2.866) if left else (.593,3.15,3.095)
    slope=.073 if left else .055
    def strip(mat,xa,xb,dy,h,z):
        def pt(t,k):
            return (t,H+dy+((.026 if left else -.004) if dy<-.29 else slope)*(t-x1)+k,z)
        polygon(mat,[pt(xa,-h/2),pt(xb,-h/2),pt(xb,h/2),pt(xa,h/2)])
    strip('seam',x0-.07,x1+.07,0,.142,-.28)
    if not left:
        box('iron',1.841,2.987,-.317,2.59,.214,.054)
        box('seam',1.819,2.991,.056,2.561,.222,.032)
        box('iron',1.823,3.032,-.095,2.55,.126,.294)
        for k in range(11):
            clip=.688+k*.199
            box('iron',clip,2.867+(clip-.69)*.052,.082,.029,.018,.026)
    else:
        box('iron',-2.587,2.801,-.31,2.014,.262,.046)
        for k in range(11):
            clip=-3.45+k*.171
            box('iron',clip,2.796+(clip+1.64)*.073,-.266,.007,.012,.01)
    if left:
        strip('lampCyan',x0,x1,-.008,.08,-.273)
    else:
        # Lens pitches forward below the ceiling lip and is clipped at its inboard end.
        polygon('lampCyan',[(.547,2.967,.081),(.654,2.891,.081),(2.38,2.978,.081),(2.38,3.098,.081)])
        polygon('lampCyan',[(2.38,3.098,.081),(2.38,2.978,.081),(3.09,2.978,.081),(3.09,3.098,.081)])
        strip('iron',x0,x1,-.212,.096,-.32)
    if left:
        strip('red',x0-.21,x1+.19,-.192,.058,-.252)
    else:
        strip('iron',x0-.065,x1,-.246,.042,-.24)
    lo,hi=(-3.61,-1.526) if left else (.638,3.29)
    strip('edge',lo-.023,hi+.023,-.336 if left else -.529,.147,-.314)
    strip('dark',lo,hi,-.336 if left else -.529,.123,-.309)
    cells=14 if left else 16
    for j in range(cells):
        a=lo+j*(hi-lo)/cells
        strip('lampCells' if (j<cells-1 if left else j>2) else 'blue',a+.012,a+(hi-lo)/cells-.012,-.336 if left else -.529,.097,-.3)
        # Edge clips at the reflector ends
        if left and j in [7,8,10,11]:
            for h in [-.021,.018]:
                strip('iron',a+.022,a+.094,-.336+h,.011,-.294)
        if j%2 and (left or j>2):
            for dy in [-.054,.054]:
                strip('edge',a-.009,a+.009,(-.336 if left else -.529)+dy,.016,-.291)
    for i in range(3):
        u=(-2.624 if left else 1.556)+(i-1)*(.761 if left else .829)
        if left and i==0:
            continue
        box('edge',u,.83,-.432,.734 if left else .813,2.61,.082)
        box('panel_map',u,.83,-.382,.716 if left else .795,2.591,.03)
        height=(2.126 if i==1 else 2.155) if left else 2.165-.026*i
        door_panel(u,-.374 if left else -.361,-.354,.727 if left else .786,height)
        for side in [-1,1]:
            for h in [1.384,1.566]:
                p=u+side*(.361 if left else .409)
                box('iron',p,h,-.317,.041,.041,.023)
                polygon('edge',[(p+.007*cos(k*pi/3),h+.007*sin(k*pi/3),-.304) for k in range(6)])
        box('seam',u,1.807 if left else 1.841,-.347,.682,.012,.013)
        for side in [-1,1]:
            box('dark',u+side*.28,1.932,-.34,.012,.085,.009)
        box('seam',u,1.889,-.337,.56,.011,.008)
        box('iron',u,1.994,-.348,.544,.067,.034)
        box('iron',u,2.12,-.369,.72,.012,.015)
    box('lampBlue',x,-.7,-.34,w-.35,.046,.04)
# Ladder recess and hatch guard
for x in [-.514,.169]:
    box('iron',x,1.39,-1.641,.678,3.45,.045)
    if x<0:
        door_panel(x,.527,-1.61,.647,1.391)
    else:
        box('panel_map',x,1.2,-1.61,.625,1.338,.018)
        box('iron',x,1.855,-1.59,.621,.026,.028)
    for y in [.205,1.954,2.32,2.66,2.966]:
        box('iron',x,y,-1.61,.678,.008,.013)
for h in [1.225,1.971]:
    for z,d in [(-.673,.312),(-1.24,.748)]:
        box('iron',-1.158,h-.302,z,.026,.567,d)
        box('panel_map',-1.141,h-.302,z,.012,.54,d-.027)
    box('red',-1.133,h-.111,-.675,.012,.013,.085)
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
for x in [-.32,.32]:
    box('iron',x,3.074,.096,.25,.097,.2)
box('iron',-.264,3.069,.865,1.417,.088,.16)

for x in [-3.8,3.24]:
    box('panel_map',x,.74,2.28,.14,4.84,5.76)
box('panel_map',-.28,.74,5.11,7.0,4.84,.1)
box('tread_map',-.28,-1.71,1.7,7.1,.08,7)
for x,w in [(-2.10,3.20),(1.87,2.74)]:
    box('panel_map',x,3.14,1.72,w,.09,6.8)
box('panel_map',0,3.14,2.99,1,.09,4.27)
box('panel_map',0,3.14,-.955,1,.09,1.451)
box('iron',-.315,3.066,1.67,.854,.038,.23)
# Catwalk over the machinery well
cx,cz=-1.575,1.754
def radial(r,a,y):
    return (cx+r*cos(a),y,cz+r*sin(a))
def arc(inner,outer,a,b,k=8):
    angles=[a+(b-a)*j/k for j in range(k+1)]
    return [(cx+r*cos(t),cz+r*sin(t)) for r,T in [(outer,angles),(inner,angles[::-1])] for t in T]
for i in range(12):
    a=i*pi/6
    slab('plate_map',arc(.675,1.32,a+.002,a+pi/6-.002,5),0,.09)
    rod('iron',radial(.683,a,-.006),radial(1.314,a,-.006),.012,4)

slab('plate_map',[(-1.1,0),(-.49,0),(-.49,.45),(-.71,1.26),(-1.24,1.32),(-1.798,.478),(-1.798,.17)],0,.085)
slab('plate_map',[(-.11,0),(.33,0),(.34,.245),(-.115,.252)],0,.085)
rail([(-.705,1.256),(-.478,.448),(-.54,.206)])
# Twin return rails land behind the service opening. Their ends have clamped sockets.
guard=[(-.11,.365),(.289,.536),(.502,.685)]
for x,z in guard:
    rod('edge',(x,-.727 if x>.42 else 0,z),(x,.787,z),.015,8)
for y in [.787,.329]:
    path('edge',[(x,y,z) for x,z in guard],.014,8)
for y in [.787,.329]:
    path('edge',[(.502,y,.685),(.934,y,.997),(1.32,y,1.38)],.014,10)
for x,z in [(.934,.997),(1.32,1.38)]:
    rod('edge',(x,-.727,z),(x,.787,z),.016,10)
    rod('iron',(x,-.732,z),(x,-.666,z),.039,8)
add('edge',kit.tube([(-.28,.785,1.028),(.115,.785,1.112),(.295,.785,1.203),(.927,.785,1.937),(1.175,.785,2.104)],.014,12,3))
for x,z in [(-.28,1.028),(.295,1.203),(.927,1.937)]:
    rod('edge',(x,-.725,z),(x,.785,z),.016,8)
    box('iron',x,-.733,z,.094,.092,.1)
    rod('iron',(x,-.735,z),(.44 if x>.1 else -.528,-.735,z),.032,4)
    rod('steel',(x,.73,z),(x,.781,z),.022,8)
rod('edge',(1.175,-.729,2.104),(1.175,.785,2.104),.016,8)
rod('iron',(1.175,-.742,2.104),(1.175,-.69,2.104),.039,8)
rod('iron',(-.11,-.192,.365),(-.11,.059,.365),.022,6)
path('iron',[(-.11,-.19,.365),(-.049,-.19,.405),(-.03,-.214,.405)],.037,4)
# Inboard sweep terminates on the outboard turn.
rail([(cx+1.29*cos(a),cz+1.29*sin(a)) for a in np.arange(3.35,4.25,.43)],h=.862)
# Reactor head
def drum(m,r,y,h,n=36,b=.005):
    add(m,kit.cylinder(r,h,(cx,y,cz),segments=n,bevel=b))
def ring(m,r,y,w,h,n=40):
    add(m,kit.move(kit.lathe([(r,y),(r,y+h),(r-w,y+h),(r-w,y)],n,closed=True),cx,0,cz))
drum('iron',.462,.274,2.04,64,0)
drum('dark',.568,-.101,.176,48,0)
ring('iron',.539,-.049,.025,.034,56)
for k in range(12):
    a=k*pi/6
    rod('steel',radial(.495,a,.045),radial(.524,a,.045),.014,8)
    for r in [.494,.515]:
        rod('iron',radial(r,a,.04),radial(r+.012,a,.04),.032,8)
    rod('dark',radial(.48,a,1.123),radial(.48,a,1.155),.044,10)
    rod('edge',radial(.48,a,1.132),radial(.48,a,1.141),.047,10)
    slab('blue',arc(.365,.393,a+.018,a+.219,2),1.373,.009)
    if k%2==0:
        slab('lampIndex',arc(.348,.372,a+.026,a+.074,2),1.38,.004)
drum('rubber',.55,1.298,.06,64,0)
ring('iron',.544,1.257,.06,.012,56)
ring('dark',.515,1.238,.039,.01,56)
drum('iron',.549,1.326,.014,64,0)
ring('iron',.41,1.331,.09,.025)
for i in range(36):
    a=2*pi*i/36
    add('lampRing',kit.cylinder(.007,.01,radial(.343,a,1.374),segments=5,bevel=0))
for i in range(12):
    a=2*pi*i/12
    rod('steel',radial(.46,a,.045),radial(.46,a,1.23),.017,6)
# Open fork. Two formed rails, with conduits behind the perforated web.
for m,z,w in [('iron',2.919,.102),('edge',2.984,.075)]:
    for pts in [
        [(-2.235,3.17),(-2.225,.466),(-1.923,.306),(-1.923,-.16)],
        [(-1.609,3.17),(-1.612,.432),(-1.374,.252),(-1.374,-.16)]]:
        a=[(x-w/2,y) for x,y in pts]
        b=[(x+w/2,y) for x,y in reversed(pts)]
        add(m,kit.extrude(a+b,.06,0,'xy',(0,0,z)))
for x in [-2.196,-2.11,-1.966,-1.854,-1.754]:
    bottom=1.161 if x<-1.77 else .868
    rod('rubber',(x,bottom,2.955),(x,3.16,2.955),.042,16)
    for y in [1.133,1.176,2.691,2.78]:
        rod('iron',(x,y,2.955),(x,y+.036,2.955),.047,10)
add('iron',kit.extrude([(-2.195,1.019),(-2.031,1.114),(-1.841,1.119),(-1.702,1.036),
                       (-1.702,1.227),(-2.195,1.227)],.084,0,'xy',(0,0,2.906)))
for x in [-2.196,-2.11,-1.966,-1.854]:
    rod('iron',(x,1.104,2.955),(x,1.161,2.955),.047,14)
    add('rubber',kit.tube([(x,1.174,2.955),(x,1.096,2.932),(x+.013,1.029,2.821),
                           (x+.143,.942,2.697),(x+.176,.664,2.556)],.039,12,3))
    for j in range(3):
        rod('iron',(x,1.153+j*.026,2.955),(x,1.16+j*.026,2.955),.043,8)
path('steel',[(-2.074,1.047,2.991),(-2.022,1.109,2.997),(-1.83,1.109,2.999)],.009)
# Flanged manifold behind the bends, with a brass retaining clip and hose seams.
box('rubber',-1.915,.761,2.556,.399,.256,.149,.005)
box('iron',-1.923,.884,2.557,.429,.055,.142)
for x in [-2.196,-2.11,-1.966,-1.854]:
    rod('iron',(x+.176,.626,2.556),(x+.176,.684,2.556),.051,8)
    for h in [.118,.167]:
        rod('steel',(x,1+h,2.955),(x,1.009+h,2.955),.049,8)
for x in [-1.765,-1.726]:
    add('dark',kit.tube([(x,1.816,2.983),(x,1.097,2.983),(x+.052,.928,2.941),
                          (x+.096,.702,2.813)],.016,8,3))
rod('lampWhite',(-1.909,.47,2.988),(-1.432,.831,2.923),.012)
# Curved outboard walk and its two continuous return tubes.
slab('plate_map',[(-3.57,2.505),(-3.23,2.397),(-2.975,2.018),(-2.76,1.86),
                  (-2.346,2.24),(-2.667,2.513),(-2.774,3.196),(-3.57,3.612)],0,.09)
# Bent outer rails meet their upright in a pair of sleeve clamps.
for h,z0 in [(1.068,2.877),(.854,3)]:
    pts=[(-3.326,h,z0+.165),(-3.089 if h>1 else -2.96,h,z0),
         (-3.008 if h>1 else -2.925,h,2.716 if h>1 else 2.779),
         (-2.866,h,2.49),(-2.78,h,2.329),(-2.651,h,1.882)]
    add('steel',kit.tube(pts,.014,10,3))
for x,z in [(-3.326,3.042),(-2.866,2.49)]:
    rod('edge',(x,0,z),(x,1.068,z),.015)
    for y in [.001,.835,1.048]:
        rod('iron',(x,y,z),(x,y+.038,z),.025,8)
# Flush overhead liner with gasket and the two longitudinal seams.
box('iron',1.922,3.153,.873,2.804,.061,.484)
for z in [.69,1.033]:
    box('seam',1.917,3.118,z,2.787,.009,.018)
for x in [.671,2.047,2.125]:
    box('seam',x,3.118,.873,.019,.011,.484)

# Slanted inspection terminal.
def console(m,offset,w,h,d):
    bm=kit.box(w,h,d,(0,0,offset),bevel=.006 if m=='edge' else 0)
    console_part(m,bm)

def console_part(m,bm):
    kit.turn(bm,'z',98.5)
    kit.turn(bm,'x',-39.32)
    kit.turn(bm,'y',-71.5)
    add(m,kit.move(bm,-.458,1.636,.974))
path('edge',[(-.258,0,1.2),(-.253,.701,1.175),(-.452,1.59,.926)],.023)
rod('iron',(-.411,1.405,.963),(-.438,1.537,.963),.043,10)
console('edge',0,.562,.273,.047)
console('dark',.03,.542,.248,.018)
node='screen_reactor'
console('screen',.044,.528,.226,.006)
node='engineering'
grip=[(-1.478,.928,2.62),(-.974,1.102,2.606),(-.938,1.118,2.607),(-.909,1.107,2.61),(-.744,.953,2.62)]
path('steel',grip,.023,12)
for a,b in [(grip[0],grip[1]),(grip[3],grip[4])]:
    v=Vector(b)-Vector(a)
    rod('bright',Vector(a)+v*.181,Vector(a)+v*.214,.025,10)
for x,y,z in [grip[0],grip[-1]]:
    box('iron',x,y-.08,z,.068,.167,.062,.004)
    for yy in [y-.131,y-.011]:
        box('bright',x,yy,z,.093,.014,.079)
    rod('steel',(x,y-.027,z),(x,y-.027,z+.044),.009,6)
path('edge',[(-.747,.93,2.62),(-.747,-.52,2.62)],.021)
path('steel',[(-1.478,.928,2.62),(-.747,.816,2.62)],.017,6)
box('iron',-2.371,.768,2.821,.186,.097,.06)
box('dark',-2.357,.784,2.852,.117,.05,.016)
box('lampRed',-2.342,.783,2.864,.049,.016,.015)

# Layered stator, indexed inspection plates and central spindle.
drum('steel',.297,1.345,.029,56,0)
ring('edge',.272,1.355,.013,.009)
ring('blue',.207,1.36,.026,.008)
ring('bright',.124,1.373,.01,.002)
for j in range(5):
    a=j*2*pi/5+.34
    slab('dark',arc(.073,.119,a,a+.534,3),1.377,.008)
ring('steel',.093,1.376,.005,.003)
ring('steel',.162,1.35,.045,.024)
drum('rubber',.119,1.363,.009,36,0)
drum('steel',.051,1.373,.018,32)
ring('steel',.39,1.358,.016,.012)
ring('dark',.345,1.345,.038,.016,64)
ring('lampIndex',.309,1.367,.004,.004,48)
for k in range(18):
    a=k*pi/9
    slab('steel',arc(.222,.264,a+.01,a+.34,2),1.366,.007)
    rod('iron',radial(.246,a+.15,1.366),radial(.246,a+.15,1.378),.009,6)
ring('dark',.538,1.243,.04,.007)
ring('rubber',.478,1.202,.03,.029)
for y in [.031,.134,.751,1.016]:
    ring('dark',.47,y,.03,.018,36)
ring('edge',.486,.014,.053,.091)
ring('dark',.471,.192,.029,.013)
for i in range(24):
    a=i*pi/12
    slab('edge',arc(.418,.538,a+.009,a+pi/12-.009,3),1.343,.009)
    slab('iron',arc(.452,.488,a+.033,a+.101,1),1.344,.002)
    slab('dark',arc(.5,.533,a+.157,a+.226,1),1.344,.002)
    rod('steel',radial(.43,a+.114,1.343),radial(.43,a+.114,1.351),.008,6)
    rod('dark',radial(.402,a,1.361),radial(.402,a,1.373),.009,6)
for j in range(12):
    a=j*pi/6
    for h in [.085,1.146]:
        bm=kit.box(.092,.05,.084,bevel=0)
        kit.turn(bm,'y',-30*j)
        add('iron',kit.move(bm,*radial(.474,a,h)))
        rod('iron',radial(.493,a,h),radial(.531,a,h),.016,6)
    rod('iron',radial(.472,a,.055),radial(.472,a,1.14),.022)
for x in [-2.135,-2.004]:
    rod('iron',(x,1.068,2.84),(x,3.14,2.84),.045,10)
    rod('rubber',(x,1.068,2.84),(x,1.12,2.84),.062,10)
# Pier hoses and couplings
for i in range(2):
    y=.733+i*.116
    add('iron',kit.tube([(-1.834,y+.411,2.903),(-1.799,y+.094,2.65),(-1.797,y,2.505),(-1.688,y,2.388),
                         (-1.534,y+.048,2.363),(-1.476,y+.043,2.234)],.031,10,2))
    for z in [2.58,2.608,2.636,2.665]:
        rod('steel',(-1.79,y+.033,z),(-1.79,y+.042,z+.015),.037)
for x in [-1.766,-1.631]:
    rod('steel',(x,.54,2.4),(x,.54,2.441),.024,12)
    for k in range(8):
        u=x+.062*cos(k*pi/4)
        y=.54+.062*sin(k*pi/4)
        rod('iron',(u,y,2.384),(u,y,2.398),.008,6)
    for z,r,w,m in [(2.21,.063,.18,'iron'),(2.299,.079,.034,'steel'),(2.337,.064,.052,'edge'),
                    (2.372,.078,.028,'steel'),(2.402,.046,.047,'dark')]:
        add(m,kit.cylinder(r,w,(x,.54,z),axis='z',segments=12,bevel=0))
for x in [-1.95,-1.872]:
    add('dark',kit.tube([(x,3.09,2.915),(x,1.21,2.915),(x,1.045,2.926),
                         (x+.143,.89,2.76),(x+.158,.59,2.609)],.035,8,3))
for u in [-.2,0,.2]:
    box('iron',-.353+u,.09,-1.001,.193,.178,.314,.013)
box('dark',-.353,.084,-1.001,.622,.163,.355)
box('edge',-.353,.176,-1.001,.587,.014,.322)
for x in [-.61,-.467,-.234,-.096]:
    box('iron',x,.18,-1.001,.032,.033,.37)
    box('red',x,.089,-.816,.032,.082,.014)
for x in [-.416,-.29]:
    box('steel',x,.102,-.806,.054,.034,.019)
box('yellow',-.354,.12,-.811,.066,.015,.009)
# Rear guard, angled grip, and terminal brace
path('edge',[(-1.74,.06,1.075),(-1.485,1.384,1.17),(-1.14,1.588,1.17),
             (-.963,1.17,1.17),(-.98,.016,1.17)],.023)
path('steel',[(-1.366,1.312,1.215),(-1.128,1.243,1.205),(-1.055,1.18,1.205)],.023)
path('edge',[(-.86,0,1.16),(-.67,1.06,1.16),(-.51,1.49,1.16)],.022)
path('steel',[(-1.12,1.14,.61),(-1.004,1.12,.61),(-.714,1.175,.59),(-.818,1.05,1.16)],.012)

# Service well. Rolled lips, joists and the exposed ladder down to the pump floor.
for r in [.656,1.318]:
    ring('iron',r,-.119,.026,.125)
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
    box('edge',x,-.83,.423,.042,1.674,.085)
for i in range(6):
    box('edge',-.287,-.14-i*.28,.423,.338,.035,.068)
node='engineering'
for x,z,w,d in [(-.287,.755,.36,.047),(-.262,.426,.522,.055),(-.276,.083,.44,.04)]:
    box('iron',x,-.081,z,w,.139,d)
for x in [-.536,-.094]:
    box('edge',x,-.093,1.022,.052,.172,1.235)
for x in [-1.194,-1.07,.79,1.179,-3.127]:
    box('iron',x,-1,-.241,.06,1.268,.105)
    rod('steel',(x,-1.634,-.151),(x,-.463,-.151),.038)
    for y in [-1.42,-.601]:
        rod('edge',(x,y,-.151),(x,y+.057,-.151),.052)
# The perforated landing below and the treads, with daylight between bars.
slab('plate_map',[(-.258,.01),(.577,.01),(.58,1.373),(-.154,1.386)],-.728,.068)
for j in range(2):
    z=.359+j*.268
    y=-.174-j*.174
    for x in [-.03,.384]:
        box('edge',x,y-.044,z,.04,.086,.27)
    for i in range(9):
        box('steel',-.02+i*.05,y-.022,z,.009,.043,.25)
    for i in range(4):
        box('edge',.175,y-.014,z-.115+i*.076,.41,.022,.008)
# Punched foot of stair and boxed stringers.
slab('plate_map',[(-.177,.727),(.533,.727),(.526,1.016),(-.162,1.02)],-.513,.056)
for i in range(8):
    x=-.16+i*.083
    box('seam',x,-.532,1.022,.041,.027,.009)
for x in [-.161,.523]:
    path('edge',[(x,-.5,.747),(.384 if x>0 else -.03,-.412,.726)],.019,6)
    path('iron',[(x,-.514,1.019),(x,-.724,1.236)],.026,4)
for j in range(3):
    a=.889+j*.113
    rod('steel',(a,-1.48,.201),(a,-.751,.201),.022,8)
    for h in [-1.28,-.861]:
        rod('iron',(a,h,.201),(a,h+.029,.201),.033,8)
for x in [-.645,-.57,-.496]:
    rod('steel',(x,-1.67,1.151),(x,-.135,1.151),.022)
for x,z in [(-.602,1.32),(-.564,.511),(-1.026,.051)]:
    box('iron',x,-.614,z,.089,1.207,.095)
    box('edge',x,-.111,z,.114,.172,.125)
path('edge',[(-.708,-.064,1.291),(-.502,-.065,.471),(-.487,-.062,.01)],.04,4)
path('iron',[(-.729,-.152,1.269),(-.509,-.136,.456),(-.497,-.123,.018)],.035,4)
path('iron',[(-.623,-.084,1.23),(-.606,-.696,1.429),(-.611,-1.62,1.53)],.027,6)
for x in [-.842,.082]:
    path('edge',[(x,-1.668,1.77),(x,-.067,1.83),(x,0,1.79)],.024)
    path('lampWhite',[(x,-.642,1.89),(x,-.095,1.79)],.012)
box('dark',-.317,.001,.022,.424,.009,.058)
for i in range(8):
    a=-.518+.051*i
    polygon('yellow',[(a,.007,.002),(a+.026,.007,.002),(a+.046,.007,.048),(a+.02,.007,.048)])
for i in range(11):
    a=-1.066+.049*i
    polygon('yellow',[(a,.003,.278),(a+.023,.003,.278),(a+.049,.003,.327),(a+.026,.003,.327)])
box('tread_map',-.352,.002,-.798,1.383,.009,.084)
for x in [-1.033,-.52,.326]:
    box('edge',x,.0005,-.818,.049,.008,1.632)
for z in [-1.599,-.712,-.017]:
    box('steel',-.357,.002,z,1.37,.008,.046)
for x,y,z in [(-.589,-.099,.453),(-.984,-.096,.147),(-.788,-.08,1.576)]:
    box('dark',x,y,z,.095,.095,.117)
    box('edge',x,y,z+.065,.063,.066,.016)
    box('yellow',x,y,z+.076,.032,.012,.007)
# Landing service case feet and silver catches
for x in [-.608,-.095]:
    box('rubber',x,.013,-1,.079,.025,.355)
    box('iron',x,.114,-.811,.059,.061,.027)
    box('steel',x,.13,-.794,.046,.022,.018)
box('iron',-.348,.178,-.94,.238,.015,.102)
box('edge',-.348,.19,-.94,.192,.015,.042)
# Secondary pier skin and angled perforated fork.
for x in [-2.231,-1.609]:
    for j in range(6):
        rod('steel',(x,.55+j*.385,3.006),(x,.55+j*.385,3.022),.009,6)
add('panel_map',kit.extrude([(-1.65,1.605),(-1.374,2.041),(-1.374,3.17),(-1.65,3.17)],.064,0,'xy',(0,0,2.944)))
for i in range(26):
    y=1.737+.055*i
    for j in range(4):
        x=-1.575+.043*j
        if y>1.697+j*.083:
            polygon('seam',[(x+.013*cos(k*pi/4),y+.019*sin(k*pi/4),2.978) for k in range(8)])
add('edge',kit.extrude([(-1.607,1.555),(-1.319,1.996),(-1.319,3.173),(-1.381,3.173),
                        (-1.381,2.029),(-1.608,1.655)],.11,0,'xy',(0,0,2.948)))
for i in range(3):
    add('iron',kit.tube([(-3.47,.073,2.286+i*.148),(-3.34,1.96,2.286+i*.148),
                         (-3.348,2.348,2.357+i*.148),(-3.338,2.45,2.67+i*.148),
                         (-3.334,2.455,3.484)],.092,8,2))
    rod('edge',(-3.34,.014,2.286+i*.148),(-3.34,.144,2.286+i*.148),.112)
# Ceiling pins, individual ladder tread inserts, illuminated gauge lugs
for x in [-.506,-.23,.041]:
    rod('iron',(x,2.832,-.694),(x,3.12,-.694),.045,10)
    rod('lampPilot',(x,2.815,-.694),(x,2.833,-.694),.022,10)
node='ladder'
for i in range(11):
    box('iron',0,.202+i*.30,.043,.326,.01,.007)
    box('tread_map',0,.218+i*.3,.007,.345,.006,.053)
    for x in [-.209,.209]:
        box('bright',x,.201+i*.30,.041,.018,.017,.007)
node='engineering'
for i in range(36):
    a=2*pi*i/36
    rod('steel',radial(.343,a,1.346),radial(.343,a,1.37),.012,5)
for i in range(9):
    bm=kit.box(.009,.28,.006,bevel=0)
    kit.turn(bm,'z',-22)
    add('dark',kit.move(bm,-1.68+i*.036,.786,2.255))

# Inner deck edging, return side and coolant manifolds.
box('iron',-.35,-.104,.042,1.388,.172,.052)
box('lampWhite',-.253,-.116,2.935,.316,.022,.03)
rod('edge',(-.727,-.083,1.33),(-.351,-.091,2.8),.049,4)
rod('lampWhite',(-.751,-.115,1.303),(-.539,-.122,1.791),.011)
for j in range(4):
    z=2.934+.51*j
    box('iron',2.212,-.27,z,.31,2.781,.353)
    box('edge',2.198,1.154,z,.41,.072,.4)
    rod('edge',(2.165,-1.668,z),(2.165,2.981,z),.064)
for x in [-3.58,2.958]:
    for i in range(4):
        z=2.791+i*.646
        box('iron',x,.737,z,.065,4.78,.11)
        box('edge',x,1.614,z,.183,.064,.269)
    for j in range(3):
        y=.315+.347*j
        rod('iron',(x,y,2.872),(x,y,4.919),.099,6)
        for z in [3.111,4.263]:
            rod('edge',(x,y,z),(x,y,z+.095),.12)
for x in [-2.84,-1.66,-.48,.7,1.88,3.06]:
    box('edge',x,.72,5.033,1.161,4.716,.065)
    box('panel_map',x,.72,4.99,1.099,4.641,.042)
    for y in [.153,2.605]:
        box('iron',x,y,4.961,1.151,.03,.016)
for z in [4.896]:
    box('iron',-.28,3.034,z,6.843,.122,.172)
    box('lampCells',-2.42,2.97,z,1.104,.018,.077)
# Contact pads beneath the latches. The deck around the ladder is cream under work light.
for x in [-.547,-.162]:
    box('seam',x,.142,-.814,.075,.091,.019)
    box('edge',x,.128,-.803,.043,.062,.011)
box('seam',-.36,.084,-.798,.154,.056,.027)
box('red',-.36,.078,-.781,.058,.028,.01)
# Elbow supports and steel cleats over the open well
path('steel',[(-.838,0,1.312),(-.786,-.044,1.376),(-.672,-.533,1.667)],.044,4)
path('steel',[(-.318,.002,1.211),(-.323,-.72,1.203),(-.142,-.743,1.184)],.028,4)
box('plate_map',.89,-.77,1.861,1.265,.082,3.257)
path('steel',[(.934,-.731,.997),(.934,.802,.997),(1.32,.802,1.38),(1.32,-.73,1.38)],.017)
for x in [-3.206,-3.034,-2.849]:
    box('iron',x,.186,1.987,.166,.224,.386)
    for y in [.127,.192,.26]:
        box('seam',x,y,2.184,.154,.023,.015)
box('seam',-2.912,.283,2.207,.129,.057,.042)
# Rear lamp cheeks and horizontal slats across the lens cells
for x in [-1.564,.024]:
    box('iron',x,3.034,1.604,.155,.119,.224)
for x in [-1.174,.475]:
    box('blue',x,2.04,-.355,.15,2.114,.239)
    box('iron',x,1.109,-.346,.228,4.069,.13)
box('panel_map',-.358,-.875,-1.701,1.45,1.59,.068)
box('iron',-.142,2.967,-1.616,1.048,.06,.088)
for x0,x1,y0,s in [(-3.61,-1.526,2.527,.026),(.638,3.29,2.572,-.004)]:
    for k in range(10):
        t=y0-.042+.009*k
        polygon('iron',[(x0,t,-.297),(x1,t+s*(x1-x0),-.297),(x1,t+s*(x1-x0)+.003,-.297),(x0,t+.003,-.297)])
# Hard piping at the junction block
for y in [.36,.417]:
    path('steel',[(-1.671,y,2.276),(-1.661,y,2.348),(-1.742,y,2.408),(-1.91,y,2.529)],.024)
for y in [.433,.517,.632]:
    box('dark',-1.523,y,2.253,.097,.066,.027)
    box('red',-1.523,y,2.269,.06,.034,.01)
    box('steel',-1.523,y,2.278,.033,.01,.006)

# Trim under the lighting bays, red maintenance slashes, fore rail return and deck edge.
for a,b,h in [(-3.672,-1.454,2.175),(.549,3.119,2.135)]:
    box('edge',(a+b)/2,h,-.315,b-a,.012,.025)
    box('iron',(a+b)/2,h-.024,-.321,b-a,.022,.018)
for i in range(13):
    z=.481+i*.059
    x=-.49-.27*(z-.48)
    polygon('yellow',[(x-.06,.006,z),(x-.036,.006,z+.026),(x,.006,z+.026),(x-.021,.006,z)])
for x in [-2.129,-2.036,-1.929]:
    for y in [1.167,1.232]:
        rod('steel',(x,y,2.917),(x,y,2.972),.041,6)
for x in [-1.714,-1.791]:
    box('edge',x,.57,2.397,.015,.04,.017)
path('bright',[(-1.783,.631,2.462),(-1.851,.649,2.506),(-1.905,.744,2.592)],.02)
# Tube collars on the handhold and feet visible under the reactor base.
for x,y,z in [(-.751,.914,2.62),(-.708,.915,2.678)]:
    rod('bright',(x-.009,y,z),(x+.012,y,z),.031,6)
for x in [-1.884,-1.372]:
    rod('edge',(x,-1.665,1.787),(x,-.663,1.787),.062,6)
# Shadow gap at the ceiling end of the return wall
box('iron',-.36,3.072,4.674,6.754,.081,.158)
# Escape route around the pump floor and ladder brackets.
for x in [-.26,.26]:
    box('edge',x,2.957,-.027,.058,.173,.132)
    box('steel',x,2.962,.042,.038,.114,.014)
for x in [-1.623,-.691]:
    rod('edge',(x,-1.658,.698),(x,-.052,.698),.049,4)
ring('steel',.377,1.359,.005,.006,56)
# Axial seams and the rounded register clamps on the head.
for j in range(24):
    a=j*pi/12
    rod('steel',radial(.398,a+.106,1.353),radial(.398,a+.106,1.369),.007,8)
    if j%3==0:
        slab('edge',arc(.369,.412,a-.039,a+.043,3),1.38,.013)
        rod('dark',radial(.392,a,1.38),radial(.392,a,1.387),.009,6)
# A casing on the support and an unlettered silver identification strip.
box('edge',-1.608,1.144,3.011,.056,.193,.042)
box('iron',-1.608,1.144,3.039,.049,.143,.018)
box('steel',-1.608,1.117,3.051,.024,.012,.011)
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
for x in [-.793,-.666]:
    rod('steel',(x,-1.578,1.178),(x,-.189,1.178),.017)
for x in [-1.839,-1.3]:
    rod('iron',(x,.596,2.462),(x,1.025,2.462),.029)
    rod('bright',(x,.664,2.462),(x,.712,2.462),.043)
for x in [-.381,-.115]:
    box('edge',x,2.955,-.152,.064,.076,.082)
for i in range(11):
    x=-.485+i*.048
    polygon('yellow',[(x,.006,.011),(x+.02,.006,.043),(x+.04,.006,.043),(x+.02,.006,.011)])
# Finned backing to the inspection terminal.
console('iron',-.036,.515,.169,.011)
for x in [-.176,.176]:
    for k in range(6):
        console_part('edge',kit.box(.05,.008,.021,(x,.065-k*.019,-.052),bevel=0))
counts=model.finish()
print('BUDGET',sum(counts.values()),counts,flush=True)
for ob in model.made.values():
    if not ob.data:
        continue
    data=ob.data.color_attributes['shade'].data
    # One shared sheet map. Use the corner tint for the darker catwalk panels.
    for face in ob.data.polygons:
        m=ob.data.materials[face.material_index].name
        dark_plate=m=='plate_map' and face.center.y<-.03
        for idx in face.loop_indices:
            e=data[idx]
            shade=.38+.62*e.color[0]
            if m.startswith(('lamp','screen')):
                shade=1
            e.color=(.243*shade,.368*shade,.411*shade,1) if dark_plate else (shade,shade,shade,1)
for m,mat in model.mats.items():
    bs=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    if m.startswith(('lamp','screen')):
        bs.inputs['Emission Color'].default_value=(*linear(colors[m]),1)
        bs.inputs['Emission Strength'].default_value=dict(lampCyan=.709,lampCells=.305,lampIndex=1.47,lampRing=2.02,lampWhite=1.71,lampBlue=.006).get(m,1)
if not args or args[0]=='export' or 'pack' in args or 'proof' in args:
    assert sum(counts.values())<=45000
    target=scratch/f'candidate{args[0]}.glb' if 'proof' in args else out
    model.write(str(target))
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
    def light(p,e,r=.4,col=(.173,.784,1)):
        d=bpy.data.lights.new('spill','POINT')
        d.energy=e
        d.shadow_soft_size=r
        d.shadow_maximum_resolution=.012
        d.use_shadow=e>=7
        d.color=col
        ob=bpy.data.objects.new('spill',d)
        scene.collection.objects.link(ob)
        ob.location=B(p)
    # Bay strips and pilots
    light((-1.543,2.643,.195),4.32,.45)
    light((-.19,1.719,-1.293),.2,.25,(.155,.56,.489))
    light((-1.143,.741,1.989),.77,.15,(.124,.58,.873))
    light((-2.18,2.4,.135),7,.65)
    light((-1.342,1.289,.637),5.1,.464,(.15,.86,1))
    light((1.6,2.6,.12),7,.65)
    light((.807,1.702,1.391),2.5,.67,(.24,.8,.89))
    light((-.859,1.172,.652),3.3,.32,(.36,.832,.969))
    light((-.407,.166,-.863),5,.192,(.591,1,.835))
    light((-2.331,.765,2.932),.095,.091,(1,.001,.021))
    light((-1.559,.671,2.878),1.45,.232,(.334,.637,.822))
    light((-1.927,.9,3.216),.62,.29,(.18,.79,.97))
    light((-.973,2.12,-1.017),2.2,.373,(.48,1,.93))
    light((-.65,.485,-.51),17,.5,(.42,1,.898))
    light((-1.932,.797,2.544),1.67,.296,(.32,.644,.897))
    light((-1.635,1.426,3.218),1.97,.397,(.327,.748,.822))
    light((-.943,1.509,-.769),1.58,.236,(.58,1,.836))
    light((cx,1.59,cz),4,.47)
    light((cx-.092,1.79,cz+.05),4.9,.314,(.241,.753,.95))
    light((-.982,1.346,1.832),2,.261,(.25,.658,.767))
    light((-1.294,.193,2.678),4.75,.448,(.977,.728,.532))
    light((-2.662,.641,3.33),2.43,.596,(.08,.657,.733))
    light((-.397,.016,-.24),1.91,.452,(.67,1,.768))
    light((1.395,2.39,.111),3.7,.729,(.058,.392,.839))
    light((-1.485,.103,2.548),1.85,.436,(1,.683,.312))
    light((-.628,.178,1.723),2.9,.192,(.185,.513,.795))
    light((-.712,1.816,-.743),1.09,.239,(.222,.775,.742))
    light((-.28,1.15,2.019),4,.47)
    light((-.11,1.688,1.383),3,.51,(.2,.81,.97))
    light((-2.46,.91,2.56),3.36,.46)
    light((-2.88,1.263,3.338),2.73,.71)
    light((-1.994,1.35,2.705),.61,.306,(.281,.702,1))
    light((-1.12,1.149,3.24),1.23,.44)
    light((-1.32,2.08,3.246),3.12,.62,(.32,.8,1))
    light((-.045,.111,1.892),6.6,.4,(.77,.819,.79))
    light((-1.42,.4,2.51),1.37,.24,(1,.71,.44))
    light((-1.76,.268,2.525),2.99,.17,(1,.73,.49))
    light((-1.147,1.128,2.386),1.91,.185,(.37,.69,.85))
    light((-2.192,1.523,1.59),3.8,.325)
    light((1.64,2.032,.28),2,.69)
    light((-3.025,.495,2.814),6.18,.61,(.068,.91,.972))
    light((-1.116,.841,2.419),2.05,.162,(.247,.65,.81))
    light((-.239,-.466,.836),2.3,.33,(.1,.69,1))
    light((1.451,-.349,.183),11,.48,(.003,.43,1))
    light((1.68,1.4,.329),2.1,.679)
    light((-2.737,1.833,.271),5.4,.47)
    light((-2.006,.17,2.51),2.22,.53,(.005,.751,.78))
    for x in [-2.6,-.3,1.25]:
        light((x,-.65,.15),36,.7,(.004,.296,.621))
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
    raw[:,:,:3]=raw[:,:,:3]*[.93,.96,.98]+[.001,.014,.018]
    raw=np.clip(raw,0,1).ravel()
    rendered=bpy.data.images.new('developed',1600,800)
    rendered.colorspace_settings.name='Non-Color'
    rendered.pixels.foreach_set(raw)
    rendered.filepath_raw=str(result)
    rendered.file_format='PNG'
    rendered.save()
    source=pixels(ref)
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
