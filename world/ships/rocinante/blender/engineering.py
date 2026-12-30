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

colors.update(tread_map='7d868a',lampPilot='70ceff')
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
    bm=kit.cylinder(r,v.length,segments=n,bevel=0)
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
    box('edge',x,1.59,0,.032,3.18,.065)
    box('steel',x,1.59,.034,.023,3.18,.005)
for i in range(11):
    box('steel',0,.22+i*.30,.005,.4,.03,.073)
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
            (x+.13,y+h+.045),(x-.13,y+h+.045),(a+c,y+h),(a,y+h-c)]
def door_panel(x,y,z,w,h):
    layers=[(0,0,'iron'),(.012,.029,'edge'),(.035,.031,'edge'),(.047,.016,'dark'),
            (.059,.017,'iron'),(.068,.032,'panel_map'),(.081,.032,'red'),(.085,.032,'iron'),(.095,.019,'panel_map')]
    previous=None
    for inset,depth,m in layers:
        line=[(u,v,z+depth) for u,v in clipped(x,y+inset,w-2*inset,h-2*inset,.092-inset*.52)]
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
    x0,x1,H=(-3.59,-1.64,2.866) if left else (.585,3.15,3.106)
    slope=.073 if left else .073
    def strip(mat,xa,xb,dy,h,z):
        def pt(t,k):
            return (t,H+dy+(.026 if dy<-.29 else slope)*(t-x1)+k,z)
        polygon(mat,[pt(xa,-h/2),pt(xb,-h/2),pt(xb,h/2),pt(xa,h/2)])
    strip('seam',x0-.07,x1+.07,0,.142,-.28)
    strip('lampCyan',x0,x1,0,.093,-.273)
    strip('red' if left else 'iron',x0-.21,x1+.19,-.192,.058,-.324)
    lo,hi=(-3.62,-1.55) if left else (.65,3.21)
    strip('edge',lo-.023,hi+.023,-.352 if left else -.477,.147,-.314)
    strip('dark',lo,hi,-.352 if left else -.477,.123,-.309)
    cells=14 if left else 17
    for j in range(cells):
        a=lo+j*(hi-lo)/cells
        strip('lampCells' if (j<cells-1 if left else j>2) else 'blue',a+.0105,a+(hi-lo)/cells-.0105,-.352 if left else -.477,.097,-.3)
    for i in range(3):
        u=(-2.63 if left else 1.529)+(i-1)*.738
        if left and i==0:
            continue
        box('edge',u,.83,-.432,.734,2.61,.082)
        box('panel_map',u,.83,-.382,.716,2.591,.03)
        door_panel(u,-.374 if left else -.361-.062*(u-1.519),-.354,.714,2.102)
        box('iron',u,1.994,-.348,.544,.067,.034)
        box('iron',u,2.12,-.369,.72,.012,.015)
    box('lampBlue',x,-.7,-.34,w-.35,.046,.04)
# Ladder recess and hatch guard
for x in [-.514,.169]:
    box('edge',x,1.39,-1.641,.678,3.45,.045)
    door_panel(x,.527,-1.61,.647,1.391)
    for y in [.205,1.954,2.32,2.66,2.966]:
        box('iron',x,y,-1.61,.678,.008,.013)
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
cx,cz=-1.564,1.789
def radial(r,a,y):
    return (cx+r*cos(a),y,cz+r*sin(a))
def arc(inner,outer,a,b,k=8):
    angles=[a+(b-a)*j/k for j in range(k+1)]
    return [(cx+r*cos(t),cz+r*sin(t)) for r,T in [(outer,angles),(inner,angles[::-1])] for t in T]
for i in range(12):
    slab('plate_map',arc(.675,1.32,i*pi/6,(i+1)*pi/6,5),0,.09)
slab('plate_map',[(-1.1,0),(-.49,0),(-.49,.45),(-.71,1.26),(-1.24,1.32),(-1.798,.478),(-1.798,.17)],0,.085)
slab('plate_map',[(-.11,0),(.33,0),(.34,.245),(-.115,.252)],0,.085)
rail([(-.7,1.26),(-.475,.44),(-.543,.206)])
rail([(-.125,.517),(.098,.318),(.484,.386),(.615,.552),(.933,1.108),(1.544,1.791)],mid=False,h=.795)
path('steel',[(-.125,.362,.517),(.098,.362,.318),(.484,.362,.386),(.615,.362,.552),
              (.933,.362,1.108),(1.544,.362,1.791)],.014)
rail([(cx+1.29*cos(a),cz+1.29*sin(a)) for a in np.arange(2.29,4.25,.43)],h=.862)
# Reactor head
def drum(m,r,y,h,n=36,b=.005):
    add(m,kit.cylinder(r,h,(cx,y,cz),segments=n,bevel=b))
def ring(m,r,y,w,h,n=40):
    add(m,kit.move(kit.lathe([(r,y),(r,y+h),(r-w,y+h),(r-w,y)],n,closed=True),cx,0,cz))
drum('iron',.462,.274,2.04)
drum('dark',.55,1.265,.104)
drum('edge',.549,1.317,.022)
ring('iron',.41,1.331,.09,.025)
for i in range(36):
    a=2*pi*i/36
    add('lampRing',kit.cylinder(.009,.012,radial(.306,a,1.374),segments=5,bevel=0))
for i in range(12):
    a=2*pi*i/12
    rod('steel',radial(.46,a,.045),radial(.46,a,1.23),.017,6)
# Foreground shield
for x in [-2.17,-1.65]:
    box('edge',x,1.58,2.96,.086,3.16,.12)
box('iron',-1.91,1.58,2.96,.46,3.16,.14)


# Slanted inspection terminal.
def console(m,offset,w,h,d):
    bm=kit.box(w,h,d,(0,0,offset),bevel=.006 if m=='edge' else 0)
    kit.turn(bm,'z',98.5)
    kit.turn(bm,'x',-39.32)
    kit.turn(bm,'y',-71.5)
    add(m,kit.move(bm,-.458,1.636,.974))
path('edge',[(-.29,0,1.24),(-.28,.685,1.187),(-.437,1.619,.944)],.029)
console('edge',0,.574,.295,.062)
console('dark',.034,.548,.273,.016)
node='screen_reactor'
console('screen',.044,.528,.226,.006)
node='engineering'
path('steel',[(-1.54,.925,2.57),(-1.12,.925,2.25),(-.74,.925,2.62),(-.65,.925,2.69)],.024,8)
path('edge',[(-.73,.93,2.62),(-.73,-.52,2.62)],.021)
path('steel',[(-1.54,.92,2.57),(-.71,.79,2.62)],.017,6)
for x in [-1.78,-2.26]:
    path('edge',[(x,.22,2.95),(x,.16,2.95),(x,.04,3.31),(x,-1.64,3.31)],.055)
rod('lampWhite',(-1.95,.315,2.985),(-1.664,.596,2.95),.012)
box('lampRed',-2.95,.243,2.255,.05,.019,.025)

# Layered stator, indexed inspection plates and central spindle.
drum('steel',.297,1.345,.029)
ring('edge',.272,1.355,.013,.009)
ring('blue',.207,1.36,.026,.008)
ring('steel',.162,1.35,.045,.024)
drum('rubber',.119,1.363,.009,36,0)
drum('steel',.065,1.373,.018,24)
ring('steel',.39,1.358,.016,.012)
ring('edge',.336,1.36,.014,.024)
ring('steel',.538,1.206,.04,.024)
ring('rubber',.478,1.169,.03,.037)
for y in [.031,.134,.751,1.016]:
    ring('dark',.47,y,.03,.018,36)
ring('edge',.486,.061,.053,.093)
for i in range(24):
    a=i*pi/12
    slab('steel' if i%2==0 else 'edge',arc(.418,.538,a+.009,a+pi/12-.009,2),1.338,.012)
    rod('dark',radial(.402,a,1.361),radial(.402,a,1.373),.009,6)
for j in range(12):
    a=j*pi/6
    for h in [.103,1.187]:
        bm=kit.box(.092,.05,.084,bevel=0)
        kit.turn(bm,'y',-30*j)
        add('iron',kit.move(bm,*radial(.474,a,h)))
        rod('bright',radial(.493,a,h),radial(.531,a,h),.016,6)
    rod('iron',radial(.472,a,.079),radial(.472,a,1.17),.022)
for x in [-2.3,-1.879]:
    rod('steel',(x,.55,2.84),(x,3.14,2.84),.045,8)
    rod('rubber',(x,.469,2.84),(x,.602,2.84),.072)
# Pier hoses and couplings
for i in range(2):
    y=.615+i*.104
    add('iron',kit.tube([(-1.846,y,2.91),(-1.882,y,2.68),(-1.81,y,2.461),(-1.67,y,2.337),
                         (-1.568,y,2.278),(-1.54,y,2.163)],.031,10,3))
    for z in [2.58,2.608,2.636,2.665]:
        rod('steel',(-1.86,y,z),(-1.86,y,z+.015),.037)
for x in [-1.766,-1.668]:
    for z,r,w,m in [(2.21,.063,.18,'iron'),(2.299,.079,.034,'steel'),(2.337,.064,.052,'edge'),
                    (2.372,.078,.028,'steel'),(2.402,.046,.047,'dark')]:
        add(m,kit.cylinder(r,w,(x,.526,z),axis='z',segments=10,bevel=.002))
for x in [-2.072,-1.967]:
    add('dark',kit.tube([(x,3.09,2.915),(x,1.21,2.915),(x,1.045,2.926),
                         (x+.17,.89,2.89),(x+.18,.59,2.87)],.035,8,3))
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
path('edge',[(-1.74,.06,1.075),(-1.49,1.389,1.17),(-1.15,1.587,1.17),
             (-.963,1.17,1.17),(-.98,.016,1.17)],.023)
path('steel',[(-1.366,1.312,1.215),(-1.128,1.243,1.205),(-1.055,1.18,1.205)],.023)
path('edge',[(-.86,0,1.16),(-.696,1.079,1.16),(-.51,1.49,1.16)],.022)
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
for j in range(3):
    z=.359+j*.268
    y=-.179-j*.184
    for x in [-.03,.384]:
        box('edge',x,y-.044,z,.04,.086,.27)
    for i in range(9):
        box('steel',-.02+i*.05,y-.022,z,.009,.043,.25)
    for i in range(4):
        box('edge',.175,y-.014,z-.115+i*.076,.41,.022,.008)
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
for x in [-2.187,-1.653]:
    path('iron',[(x,.48,2.958),(x,.37,2.991),(x,.24,3.25),(x,-1.648,3.25)],.048,4)
    for j in range(6):
        rod('steel',(x,.52+j*.34,2.948),(x,.52+j*.34,3.026),.011,6)
for x in [-2.19,-1.768]:
    box('dark',x,1.925,2.932,.057,2.45,.043)
pts=[(-1.626,1.567),(-1.387,2.052),(-1.387,3.17),(-1.626,3.17)]
add('edge',kit.extrude(pts,.083,0,'xy',(0,0,2.956)))
add('iron',kit.extrude([(-1.62,1.67),(-1.431,1.99),(-1.431,3.16),(-1.62,3.16)],.008,0,'xy',(0,0,2.999)))
for i in range(22):
    y=1.863+.057*i
    for j in range(4):
        x=-1.591+.044*j
        if y>1.719+j*.077:
            polygon('seam',[(x+.015*cos(k*pi/3),y+.021*sin(k*pi/3),3.004) for k in range(6)])
add('edge',kit.extrude([(-1.678,1.53),(-1.338,1.95),(-1.338,3.173),(-1.416,3.173),
                        (-1.416,2.052),(-1.697,1.589)],.124,0,'xy',(0,0,2.945)))
for x in [-2.168,-1.629]:
    box('steel',x,1.772,3.032,.042,2.604,.058)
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
    box('iron',0,.221+i*.30,.043,.326,.01,.007)
    box('tread_map',0,.237+i*.3,.007,.345,.006,.053)
    for x in [-.209,.209]:
        box('bright',x,.22+i*.30,.041,.018,.017,.007)
node='engineering'
for i in range(36):
    a=2*pi*i/36
    rod('steel',radial(.306,a,1.346),radial(.306,a,1.37),.015,5)
for i in range(9):
    bm=kit.box(.009,.28,.006,bevel=0)
    kit.turn(bm,'z',-22)
    add('dark',kit.move(bm,-1.68+i*.036,.786,2.255))

# Inner deck edging, return side and coolant manifolds.
box('iron',-.35,-.104,.042,1.388,.172,.052)
box('lampWhite',-.253,-.116,2.935,.316,.022,.03)
rod('edge',(-.727,-.083,1.33),(-.351,-.091,2.8),.049,4)
rod('lampWhite',(-.402,.008,2.69),(-.232,.006,2.987),.011)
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
        rod('iron',(x,y,2.872),(x,y,4.919),.099)
        for z in [3.111,3.819,4.263]:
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
path('steel',[(.831,-.731,1.188),(.831,.312,1.188),(1.314,.312,1.838),(1.314,-.73,1.838)],.017)
path('steel',[(-2.998,0,2.629),(-2.998,1.033,2.629),(-2.958,1.135,2.562)],.018)
# Rear lamp cheeks and horizontal slats across the lens cells
for x in [-1.564,.024]:
    box('iron',x,3.034,1.604,.155,.119,.224)
for x in [-1.174,.475]:
    box('blue',x,2.04,-.355,.15,2.114,.239)
    box('iron',x,1.109,-.346,.228,4.069,.13)
box('panel_map',-.358,-.875,-1.701,1.45,1.59,.068)
box('iron',-.142,2.967,-1.616,1.048,.06,.088)
for x0,x1,y0,s in [(-3.49,-1.556,2.509,.03),(.66,3.153,2.609,.024)]:
    for k in range(4):
        t=y0-.031+.019*k
        polygon('iron',[(x0,t,-.297),(x1,t+s*(x1-x0),-.297),(x1,t+s*(x1-x0)+.005,-.297),(x0,t+.005,-.297)])
# Hard piping at the junction block
for y in [.36,.417]:
    path('steel',[(-1.671,y,2.276),(-1.661,y,2.348),(-1.742,y,2.408),(-1.91,y,2.529)],.024)
for y in [.433,.517,.632]:
    box('dark',-1.523,y,2.253,.097,.066,.027)
    box('red',-1.523,y,2.269,.074,.041,.012)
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
    for y in [1.014,1.08]:
        rod('steel',(x,y,2.917),(x,y,2.972),.041,6)
for x in [-1.714,-1.791]:
    box('edge',x,.57,2.397,.015,.04,.017)
path('bright',[(-1.783,.631,2.462),(-1.851,.649,2.506),(-1.905,.744,2.592)],.02)
# Tube collars on the handhold and feet visible under the reactor base.
for x,y,z in [(-.735,.914,2.62),(-1.116,.931,2.25),(-.681,.915,2.678)]:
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
ring('steel',.377,1.359,.005,.006,32)
# A casing on the support and an unlettered silver identification strip.
box('edge',-1.583,1.144,3.011,.056,.193,.042)
box('iron',-1.588,1.144,3.039,.049,.143,.018)
box('steel',-1.588,1.117,3.051,.024,.012,.011)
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
            e.color=(.289*shade,.396*shade,.487*shade,1) if dark_plate else (shade,shade,shade,1)
for m,mat in model.mats.items():
    bs=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    if m.startswith(('lamp','screen')):
        bs.inputs['Emission Color'].default_value=(*linear(colors[m]),1)
        bs.inputs['Emission Strength'].default_value=dict(lampCyan=1.02,lampCells=.46,lampRing=1.8,lampWhite=2.1,lampBlue=.065).get(m,1)
if not args or args[0]=='export' or 'pack' in args:
    assert sum(counts.values())<=35000
    model.write(str(out))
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
    light((-2.18,2.4,.135),23,.65)
    light((-1.342,1.289,.637),9,.464,(.15,.86,1))
    light((1.6,2.6,.12),.67,.65)
    light((.807,1.702,1.391),4,.67,(.24,.8,.89))
    light((-.859,1.172,.652),5,.32,(.36,.832,.969))
    light((-.407,.166,-.863),3,.192,(.591,1,.835))
    light((-1.927,.9,3.216),4,.29,(.18,.79,.97))
    light((-.973,2.12,-1.017),7,.373,(.48,1,.93))
    light((-.65,.485,-.51),26,.5,(.42,1,.898))
    light((cx,1.59,cz),5,.47)
    light((-.28,1.15,2.019),13,.47)
    light((-.11,1.688,1.383),4,.51,(.2,.81,.97))
    light((-2.46,.91,2.56),10,.46)
    light((-2.88,1.263,3.338),9,.71)
    light((-1.994,1.35,2.705),6,.306,(.281,.702,1))
    light((-1.12,1.149,3.24),14,.44)
    light((-1.32,2.08,3.246),18,.62,(.32,.8,1))
    light((-.045,.111,1.892),11,.4,(.67,.95,1))
    light((-1.42,.4,2.51),3,.19,(1,.7,.42))
    for x in [-2.6,-.3,1.25]:
        light((x,-.65,.15),59,.7,(.003,.341,1))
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
    raw[:,:,:3]+=scatter(bright,4)*.37+scatter(bright,14)*.52
    raw=np.clip(raw,0,1).ravel()
    rendered=bpy.data.images.new('developed',1600,800)
    rendered.colorspace_settings.name='Non-Color'
    rendered.pixels.foreach_set(raw)
    rendered.filepath_raw=str(result)
    rendered.file_format='PNG'
    rendered.save()
    blend=(np.rint(raw*255)/255+pixels(ref))*.5
    im=bpy.data.images.new('overlay',1600,800)
    im.colorspace_settings.name='Non-Color'
    im.pixels.foreach_set(blend)
    im.filepath_raw=str(scratch/f'overlay{args[0]}-21.png')
    im.file_format='PNG'
    im.save()
