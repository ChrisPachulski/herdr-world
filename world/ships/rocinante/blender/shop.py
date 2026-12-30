"""Machine shop, frames 44 and 45. Blender --factory-startup --background --python shop.py
Pass a round number after -- for the paired Eevee views. 'maps' remakes the relief tiles.
Construction coordinates are screen right, up, depth in 44. The repair bay uses its own
right, up, depth in 45. Both become the ship kit's +x port, y up, +z forward before baking.
"""
import sys, math, json, struct
from pathlib import Path
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix
from math import sin, cos, pi, radians

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[4]
OUT = ROOT / 'renders/shop'
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE.parents[2] / 'droids'))
import kit

args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
round_no = next((a for a in args if a.isdigit()), None)
kit.reset()
palette = dict(panel_map='92a6b8', plate_map='8799aa', slot_map='8292a4',
               iron='1c2632', shadow='0c111a', rib='667b8d', alloy='acbfca',
               pipe='738598', red='932332', warning='c9bd50', case='713643',
               rubber='161d26', chalk='d4dce1', green='326567', leaf='365943',
               lampLens='96adcb', lampPearl='a0c5de', lampIce='52cdff', lampWhite='e1edff', lampBlue='239aff', lampRed='ff1237',
               screenGlass='07171b', screenData='6de1ba', screenHot='ff5431',
               screenText='d0ffcf')
def linear(h):
    return tuple(((c/255+.055)/1.055)**2.4 for c in bytes.fromhex(h))
model = kit.Model('shop',{k:(linear(h),.35 if k in ('alloy','pipe') else .53,
                             .55 if k in ('alloy','pipe','rib') else .18) for k,h in palette.items()},
                  dict(rays=18 if not round_no or 'pack' in args else 5, reach=.36,floor=0))
for name in ['shop','hatch','reel_tool','stair','mesh_gate','seat_F8','entry','screen_mill','screen_gallery','screen_arm','screen_repair','screen_F8']:
    model.node(name)
bay=False
def world(p):
    x,y,z=p
    return (-z,y,2.55-x) if bay else (-x,y,z)

lamps=[]
def add(m,b,node='shop'):
    # In both spaces the camera faces the back of the game coordinate frame.
    if bay:
        # Keep the reader assembly together when adjusting the screen registration.
        if node=='screen_repair':
            kit.move(b,.047,-.023,0)
        kit.turn(b,'y',-90)
        kit.mirror(b,'z')
        kit.move(b,0,0,2.55)
    else:
        kit.mirror(b,'x')
    if m.startswith('lamp'):
        pts=np.asarray([v.co[:] for v in b.verts])
        lo,hi=pts.min(axis=0),pts.max(axis=0)
        lamps.append(dict(material=m,rgb=palette[m],centre=((hi+lo)/2).round(5).tolist(),
                          size=(hi-lo).round(5).tolist()))
    model.add(node,m,b)

def box(m,x,y,z,w,h,d,node='shop',bevel=0):
    if not bay and m in ('red','iron') and abs(x)>3.78 and w<.04:
        face(m,[(x-math.copysign(w/2,x),y+i*h/2,z+j*d/2)
                for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]][::1 if x<0 else -1],node)
        return
    add(m,kit.box(w,h,d,(x,y,z),bevel),node)

def bar(m,a,b,w,d=None,node='shop'):
    v=Vector(b)-Vector(a)
    centre=(Vector(a)+Vector(b))/2
    shape=kit.box(w,d or w,v.length,bevel=0)
    shape.transform(v.to_track_quat('Z','Y').to_matrix().to_4x4())
    add(m,kit.move(shape,*centre),node)

def rod(m,p,r,length,axis='y',n=8,node='shop'):
    sides=n if n>=18 else min(n,5 if r<.026 else 6 if r<.061 else 8 if r<.124 else 12)
    bm=kit.cylinder(r,length,p,axis,sides,0)
    # The zero bevel leaves two coincident rings in each cap.
    bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.000001)
    bm.normal_update()
    if length>r*4 and m in ('pipe','rib','iron','rubber','alloy') and r>.004:
        caps=[f for f in bm.faces if abs(f.normal['xyz'.index(axis)])>.99]
        bmesh.ops.delete(bm,geom=caps,context='FACES_ONLY')
    add(m,bm,node)

def tube(m,ps,r,node='shop',n=8):
    add(m,kit.tube(ps,r,min(n,4 if r<.024 else 7 if r<.1 else 12),1),node)

def face(m,points,node='shop'):
    bm=bmesh.new()
    bm.faces.new([bm.verts.new(p) for p in points])
    bm.normal_update()
    add(m,bm,node)

def front(m,x,y,z,w,h,node='shop',cut=0):
    a,b=w/2,h/2
    loop=[(-a,-b),(a,-b),(a,b),(-a,b)]
    if cut:
        loop=[(-a,-b+cut),(-a+cut,-b),(a-cut,-b),(a,-b+cut),
              (a,b-cut),(a-cut,b),(-a+cut,b),(-a,b-cut)]
    face(m,[(x+i,y+j,z) for i,j in reversed(loop)],node)

def strip(m,a,b,w,node='shop'):
    v=Vector(b)-Vector(a)
    t=Vector((-v.y,v.x,0)).normalized()*w*.5
    face(m,[Vector(a)+t,Vector(b)+t,Vector(b)-t,Vector(a)-t],node)

emitters=[]
def light(p,power,size=.5,c=(.17,.44,.76)):
    emitters.append((world(p),power,size,c))

alphabet={
    'A':'25755','B':'65656','C':'34443','D':'65556','E':'74647','F':'74644',
    'G':'34553','H':'55755','I':'72227','J':'11152','K':'55655','L':'44447',
    'M':'57755','N':'57775','O':'25552','P':'65644','Q':'25573','R':'65655',
    'S':'34216','T':'72222','U':'55557','V':'55552','W':'55775','X':'55255',
    'Y':'55222','Z':'71247','0':'75557','1':'26227','2':'71217','3':'71217',
    '4':'55711','5':'74616','6':'34757','7':'71122','8':'75757','9':'75711',
    '-':'00700',':':'02020',' ':'00000'}
def text(m,title,x,y,z,h,node='shop',stretch=1):
    w=h*.2*stretch
    for j,ch in enumerate(title):
        for k,bits in enumerate(alphabet[ch]):
            row=f'{int(bits):03b}'
            a=row.find('1')
            while a>=0:
                end=(row+'0').index('0',a)
                front(m,x+(4*j+a-2*len(title)+(end-a+1)/2)*w,y+(.4-.2*k)*h,z,
                      (end-a)*w,h*.201,node)
                a=row.find('1',end)

def grip(x,y,z,w,m='red'):
    tube(m,[(x-w/2,y,z),(x-w/2,y,z-.05),(x-w/2+.025,y,z-.075),
            (x+w/2-.025,y,z-.075),(x+w/2,y,z-.05),(x+w/2,y,z)],.015)
    for u in [x-w/2,x+w/2]:
        rod('iron',(u,y,z),.036,.037,'z',8)

def panel(x,y,z,w,h,m='panel_map'):
    box('iron',x,y,z,w,h,.055)
    box(m,x,y,z-.037,w-.022,h-.022,.032,bevel=.012)
    front('red',x,y,z-.054,w-.065,h-.065,cut=.044)
    front(m,x,y,z-.056,w-.076,h-.076,cut=.038)
    for dx in [-1,1]:
        for dy in [-1,1]:
            rod('pipe',(x+dx*(w/2-.036),y+dy*(h/2-.036),z-.054),.009,.006,'z',6)

def grating(a,b,start,end,top,columns,rows,node='shop'):
    for x in np.linspace(a,b,columns):
        face('pipe',[(x+u*.004,top,z) for u,z in [(-1,start),(-1,end),(1,end),(1,start)]],node)
        face('iron',[(x,top+h,z) for h,z in [(0,start),(-.026,start),(-.026,end),(0,end)]],node)
    for z in np.linspace(start,end,rows):
        face('rib',[(x,top-.006,z+v*.004) for x,v in [(a,-1),(a,1),(b,1),(b,-1)]],node)
        face('iron',[(x,top+h,z) for x,h in [(a,-.006),(a,-.029),(b,-.029),(b,-.006)]],node)

W,L,H=3.9,13.4,5.7
deck,upper=1.24,2.8
foot,head=7.28,8.18
box('plate_map',0,-.08,L/2,W*2,.16,L)
box('panel_map',0,H+.06,L/2,W*2,.12,L)
for s in [-1,1]:
    box('panel_map',s*(W+.06),H/2,(L+5.5)/2,.12,H,L-5.5)
    box('panel_map',s*2.25,H/2,0,3.3,H,.1)
box('panel_map',0,4,0,1.2,3.6,.1)
box('iron',0,1.1,0,1.2,2.2,.06,'entry')
box('panel_map',0,1.1,.035,1.06,2.05,.04,'entry',.02)
box('iron',0,H/2,L+.08,W*2,H,.16)

# Open grates to either side of the inset and removable slotted sheets
box('slot_map',0,deck-.065,4.8,4.5,.13,1.3)
# Clear opening in the raised deck under the removable inset.
for a,b in [(-.614,-.525),(.525,1.47)]:
    if a<0:
        box('iron',(a+b)/2,deck-.065,6.365,b-a,.13,1.83)
    else:
        box('plate_map',(a+b)/2,deck-.065,5.937,b-a,.13,.974)
        box('iron',(a+b)/2,deck-.087,6.852,b-a,.092,.856)
        grating(.542,1.453,6.447,6.659,deck,23,4)
box('case',0,deck-.099,6.965,1.05,.062,.63)
box('red',0,deck-.027,7.219,1.05,.032,.033)
grating(-.598,.521,6.668,7.259,deck-.044,26,8)
grating(.544,1.458,6.67,7.259,deck+.002,23,10)
box('red',0,deck-.042,7.20,1.054,.073,.043)
for i in range(12):
    front('pipe',-.465+i*.084,deck-.033,7.184,.014,.014,cut=.003)
box('shadow',0,deck-.105,6.05,1.042,.027,1.192,'hatch')
box('pipe',.491,deck-.04,6.05,.061,.08,1.19,'hatch')
for x in [-.476,.376]:
    for z in [5.527,6.337]:
        rod('alloy',(x,deck-.049,z),.016,.009,'y',8,'hatch')
for x in [-.51,.444]:
    box('rib',x,deck-.035,6.05,.019,.07,1.19,'hatch')
for z in [5.465,6.397,6.632]:
    box('rib',0,deck-.035,z,1.038,.07,.033,'hatch')
grating(-.49,.426,5.47,6.62,deck-.081,10,3,'hatch')
for x in [-.538,.538]:
    box('red',x,deck-.079,6.05,.026,.152,1.2)
for z in [5.435,6.665]:
    box('red',0,deck-.08,z,1.048,.146,.03)
for a,b in [(-2.25,-.614),(1.47,2.25)]:
    for x in np.linspace(a,b,int((b-a)*21)):
        face('pipe',[(x+u*.005,deck+.0016,6.365+v*.903) for u,v in [(-1,-1),(-1,1),(1,1),(1,-1)]])
        face('iron',[(x,deck-.023+u*.023,6.365+v*.903) for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]])
    for z in np.linspace(5.466,7.26,16):
        face('iron',[(u,deck-.004,z+v*.006) for u,v in [(a,-1),(a,1),(b,1),(b,-1)]])
        face('iron',[(u,deck-.025+v*.021,z-.006) for u,v in [(a,-1),(a,1),(b,1),(b,-1)]])
    for x in (a,b):
        box('rib',x,deck-.03,6.363,.045,.085,1.81)
for a,b in [(-2.25,-.549),(.549,2.25)]:
    box('rib',(a+b)/2,deck,5.517,b-a,.016,.035)
for z in [4.18,4.69,5.147,7.259]:
    box('rib',0,deck,z,4.5,.016,.035)
box('rib',.995,deck,6.398,.896,.018,.034)
# The raised border stops at the coaming so the inset can travel unimpeded.
for x in [.597,1.457]:
    box('pipe',x,deck+.002,5.942,.021,.008,.961)
    for z in [5.579,6.346]:
        rod('iron',(x,deck+.007,z),.006,.004,'y',5)
for x in [-1.58,-.525,1.58]:
    box('pipe',x,deck-.012,4.801,.029,.042,1.302)
for x in [.414,.876,.927,.978,1.029,1.08,1.252,1.298,1.344,1.39,1.436]:
    face('lampLens',[(x+u*.008,deck+.004,5.297+v*.049)
                      for u,v in [(-1,-1),(-1,1),(1,1),(1,-1)]])
for x in [-2.19,2.19]:
    box('rib',x,.57,5.1,.118,1.14,1.82)
    for i in range(3):
        box('rubber',x,.54+i*.22,5.1,.163,.094,1.62)

for i in range(6):
    box('plate_map',-1.3,(i+1)*deck/6-.04,2.78+i*.25,1.04,.08,.273,'stair')
for x in [-1.81,-.79]:
    bar('rib',(x,.07,2.69),(x,deck,4.16),.076,.12,'stair')
    tube('pipe',[(x,0,2.7),(x,.96,2.7),(x,deck+.98,4.21),(x,deck,4.21)],.026,'stair')
for x in [-2.03,-.6,.6,2.04]:
    bar('rib',(x,0,4.192),(x,deck-.13,4.192),.106)
for x in [-1.55,-.6,.6,1.55]:
    box('rib',x,deck-.17,5.715,.092,.1,3.12)

balcony=10.74
box('plate_map',0,upper-.094,(L+balcony)/2,7.8,.188,L-balcony)
box('iron',.105,upper-.084,(8.12+balcony)/2,1.168,.168,balcony-8.12)
for x in [-.484,.214,.668]:
    box('rib',x,upper-.246,9.41,.028,.046,2.64)
for z in [8.25,8.94,9.63,10.32]:
    box('pipe',0,upper-.246,z,1.22,.019,.028)
for s in [-1,1]:
    x=-.338 if s<0 else .337
    bar('rib',(x,deck,foot),(x,upper,head),.043,.056,'stair')
    bar('alloy',(x+.031,deck+.01,foot-.034),(x+.031,upper,head-.034),.013,.011,'stair')
    reach=.344 if s<0 else .04
    lx=x-.292 if s<0 else x-.008
    rail=[(lx+.122 if s<0 else x,deck,foot),(lx,deck+.952,foot)]
    rail.extend((lx,deck+.954+.078*sin(t),foot+.078*(1-cos(t))) for t in np.linspace(.32,pi/2,5))
    rail.extend([(lx+.079*(x-lx),deck+1.033,foot+reach+.05),
                 (lx+.457*(x-lx),deck+1.046,foot+reach+.11),
                 (lx+.735*(x-lx),deck+1.073,foot+reach+.138),
                 (x-.071 if s<0 else x,deck+1.115,foot+reach+.175),(x-.056 if s<0 else x-.012,upper+.977,head+.12),
                 (x,upper+1.035,head+.22),(x,upper+1.035,balcony)])
    tube('alloy',rail,.024,'stair',10)
    # Cool rim on the curved landing rail and a bright chamfer on each riser.
    tube('pipe',[(u-.009,v+.017,w-.011) for u,v,w in rail[:10]],.006,'stair')
    for z in [8.28,9.48,10.68]:
        rod('pipe',(x,upper+.51,z),.024,1.02,'y',8,'stair')
    bar('rib',(x,deck+.09,foot+.16),(x,upper-.095,head+.16),.039,.043,'stair')
for i in range(1,5):
    y,z=deck+i*(upper-deck)/4-.003,foot+i*.229+.044
    box('plate_map',.004+.005*i,y-.023,z,.728,.04,.287,'stair')
    bar('pipe',(-.38+.007*i,y,z-.15),(.374+.007*i,y,z-.15),.01,node='stair')
    for j in range(8):
        a=j*.091-.36+.005*i
        face('warning' if j%2 else 'shadow',[(a,y,z-.147),(a+.091,y,z-.147),
            (a+.136,y-.043,z-.147),(a+.045,y-.043,z-.147)],'stair')
    for k in [-1,1]:
        rod('pipe',(k*.38,y-.03,z-.028),.039,.101,'x',8,'stair')
for x in [.37,1.598]:
    tube('pipe',[(x,deck,foot),(x,deck+1.01,foot)],.026)
for h in [.543,1.032]:
    tube('pipe',[(.37,deck+h,foot),(2.32,deck+h,foot)],.022)
    tube('alloy',[(.37,deck+h+.015,foot-.015),(2.32,deck+h+.015,foot-.015)],.005)
    for x in [.372,1.598]:
        rod('alloy',(x,deck+h,foot),.029,.067,'y',10)
        rod('iron',(x,deck+h,foot-.029),.009,.011,'z',6)
for x in [-3.64,-2.25,-.54,.54,1.86,2.795,3.55]:
    rod('pipe',(x,upper+.52,balcony),.026,1.04)
for a,b in [(-3.86,-.53),(.53,3.84)]:
    for y in [upper+.434,upper+1.048]:
        rod('pipe',((a+b)/2,y,balcony),.026,b-a,'x')
for a,b,z in [(-3.9,-.61,balcony),(.61,3.9,balcony),(-.442,.732,8.12)]:
    box('rib',(a+b)/2,upper-.189 if z<9 else upper-.15,z,b-a,.148,.08)
    if z<9:
        box('pipe',(a+b)/2,upper-.265,z-.031,b-a,.046,.057)
    for y in [upper-.09,upper-.244]:
        box('pipe',(a+b)/2,y,z-.04,b-a,.034,.026)
    for i in range(int((b-a)/.12)):
        x=a+.03+i*.12
        strip('red',(x,upper-.128,z-.042),(x+.065,upper-.211,z-.042),.05)
# Hazard paint over the two bridge cheeks.
for x in [-.442,.732]:
    box('rib',x,upper-.192,9.43,.042,.166,2.62)
    for i in range(19):
        z=8.174+i*.135
        face('red',[(x+.023,upper-y,z+t) for y,t in [(.12,0),(.12,.054),(.203,.117),(.203,.063)]])
box('iron',-.689,upper-.217,8.072,.259,.231,.02,bevel=.015)
text('red','CAUTION',-.689,upper-.204,8.059,.041)
text('red','EDGE',-.689,upper-.265,8.059,.028)
# Raised deck bridge returns, with the two independent service lines.
for s in [-1,1]:
    for h in [.024,.091]:
        box('pipe',s*.571,upper-h,9.68,.037,.023,2.17)
    for j in range(5):
        rod('pipe',(s*.578,upper-.18,8.31+j*.46),.013,.093,'x',6)
for x in [-.97,1.038,2.6]:
    for dx in [-.082,.082]:
        rod('pipe',(x+dx,upper+1.293,10.715),.022,2.566)
    face('rib',[(x-.11,upper+1.138,10.657),(x+.11,upper+1.138,10.657),
                (x+.027,upper+.923,10.657),(x-.027,upper+.923,10.657)])
    box('rib',x,upper+1.422,10.72,.068,2.85,.068)
    for y in [upper+.08,upper+1,upper+2.51]:
        rod('alloy',(x,y,10.72),.055,.08,'y',8)
for x in [-3.3,3.3]:
    box('rib',x,upper*.476,10.88,.125,upper*.952,.16)
    bar('pipe',(x,upper-.19,10.83),(x*.739,upper-.19,11.61),.096)
    for y in [upper-.247,upper-.31]:
        box('iron',x*.528,y,10.821,2.05,.032,.122)

def gate(u,v):
    return (1.882+.731*u+.079*v,deck+.019+v*(.866+.097*u),7.31-.385*u+.047*v)
for i in range(24):
    for u,v,du,dv in [(i/23,0,.004,0),(0,i/23,0,.006)]:
        edge=(0,1) if du else (1,0)
        a,b=Vector(gate(u,v)),Vector(gate(u+edge[0],v+edge[1]))
        t=Vector((du,dv,0))
        face('pipe',[a-t,b-t,b+t,a+t],'mesh_gate')
        thick=Vector((0,0,.014))
        face('iron',[a+t,b+t,b+t+thick,a+t+thick],'mesh_gate')
def curve(points,t):
    a,b,c,d=map(Vector,points)
    return a*(1-t)**3+3*b*t*(1-t)**2+3*c*t*t*(1-t)+d*t**3

# Curved ribs on two levels
for level in [0,upper]:
    for i,(outside,inside,y0,y1) in enumerate([
            (-2.981,-2.079,2.033,2.285),(-1.993,-1.388,2.001,2.242),
            (-.837,-.564,1.953,2.2),(.375,.254,1.945,2.193),
            (1.467,1.022,1.993,2.221),(2.272,1.586,1.993,2.263),
            (3.119,2.123,2.033,2.301)]):
        if level:
            y0,y1=[(2.28,2.34),(2.014,2.018),(1.824,1.828),(1.771,1.813),
                   (1.974,1.998),(2.385,2.331),(2.43,2.46)][i]
        hub_y=level+(2.61 if level else 2.495)
        p=[(outside,level+1.25,13.21),(outside,level+y0+.183,13.08),
           (inside,level+y1+.127,11.95),(-.16+.125*outside,hub_y,11.1)]
        # Roll the web over the shoulder before it flattens beneath the hub.
        p[1]=(outside,level+y0+.38,13.18)
        p[2]=(inside*.81,hub_y-.025,12.68)
        path=[curve(p,t) for t in np.linspace(0,1,12)]
        tube('rib',path,.069,n=7)
        if not level or i in (0,2,4,6):
            line=[(x+.082,y+.012,z-.027) for x,y,z in path]
            tube('pipe',line,.023,n=6)
        a=Vector((outside,level+y0,12.83))
        b=Vector((inside,level+y1,11.86))
        for j,t in enumerate([0,1]):
            bar('iron',curve(p,.33+.33*t),[a,b][j],.071)
        bar('iron',a,b,.089,.044)
        # A rounded socket and a parallel return pipe sit behind each diffuser.
        for pt in (a,b):
            rod('pipe',pt,.048,.047,'y',6)
        if i in [0,1,4,5,6]:
            arch=[(outside,level+.38,12.84),(outside,level+1.44,12.84)]
            arch.extend((outside+(inside-outside)*(1-cos(t)),level+1.44+.58*sin(t),
                         12.84-.51*(1-cos(t))) for t in np.linspace(.13,pi/2,6))
            tube('pipe',arch,.04,n=6)
            tube('iron',[(x+.068,y,z) for x,y,z in arch],.019,n=6)
            for h in [1.09,1.43]:
                rod('alloy',(outside,level+h,12.84),.051,.041,'y',6)
        inset=Vector((0,-.019,-.028))
        if i<6:
            end=b+inset
            if level and i==5:
                end=a.lerp(b,.336)+inset
            start=a+inset
            # Use the longer diagonal only on the outermost socket.
            if not level and i==2:
                start=a.lerp(b,.212)+inset
                end=b+Vector((0,-.058,-.024))
            if not level and i==4:
                end=b+Vector((0,-.072,-.024))
            if level and i in [2,3,4]:
                start+=Vector((-.108,.046,0))
                end+=Vector((-.109,.067,0))
            if not level and i==0:
                end=b+Vector((-.067,-.043,-.026))
            elif level and i==4:
                end+=Vector((-.05,.041,.005))
            bar('lampIce',start,end,.05,.023)
            light((start+end)/2+Vector((0,-.091,-.132)),8,.24,(.15,.47,.76))
        box('rib',outside,level+.68,13.21,.135,1.36,.16)
    hub=level+2.492 if level==0 else level+2.602
    for j in range(3):
        rod('iron',(-.16,hub+.115-j*.054,11.1),.37-j*.082,.058,'y',16)
    if level:
        # Pendant hangs clear of the curved return pipe.
        rod('pipe',(-.385,5.298,12.195),.096,.168,'y',16)
        rod('lampWhite',(-.385,5.205,12.195),.033,.04,'y',18)
        light((-.385,5.155,12.079),11,.131,(.66,.827,1))
    else:
        box('lampPearl',-.16,hub-.109,11.1,.36,.032,.102)
        rod('lampWhite',(.001,hub-.133,10.905),.026,.032,'y',16)
    light((-.16,hub-.164,11.1),7,.33,(1,.865,.657))
    box('rib',0,level+1.952,12.97,6,.085,.11)
    for x in [-1.81,-.86,.88,1.84]:
        for h in [1.23,1.47,1.702]:
            rod('iron',(x,level+h,12.89),.081,.802,'x',10)
            for dx in [-.31,.31]:
                rod('shadow',(x+dx,level+h,12.89),.093,.032,'x',10)
        if x>0:
            box('iron',x,level+1.061,12.92,.303,.054,.12)
    for s in [-1,1]:
        # Layered hoops and flanges on either side of the centre bay.
        for dz,r,m in [(0,.06,'rib'),(.135,.04,'iron'),(.198,.023,'pipe')]:
            path=[(s*3.31,level+.12,12.67+dz),(s*2.89,level+1.316,12.67+dz)]
            path.extend((s*(2.22+.67*cos(t)),level+1.316+.88*sin(t),12.67+dz)
                        for t in np.linspace(.18,pi/2,6))
            tube(m,path,r,n=8)
    for x in [-1.334,1.031]:
        box('rib',x,level+.484,12.96,1.13,.92,.72)
        box('iron',x,level+.978,12.96,1.2,.07,.85)
        box('iron',x,level+1.018,12.68,1.05,.018,.025)
        for j in [-1,0,1]:
            box('rib' if level else 'lampBlue',x+.348*j,level+.45,12.49,.046,.812,.032)
        light((x,level+.702,12.207),58,.48,(.019,.39,.96))
    for s in [-1,1]:
        x=s*2.967
        face('lampPearl',[(x+s*u,level+h,13.293) for u,h in
                          [(-.499,.716),(.443,.716),(.142,1.514),
                           (-.068,1.746),(-.505,1.746)]])
        # The perforations stop at the angled webs of the end windows.
        for k in range(9):
            for t in range(9):
                u=.09*(k-4)+s*.014
                v=.091*(t-4)+.043*(k%2)
                face('iron',[(x+u+.036*cos(t),level+1.237+v+.036*sin(t),13.204)
                             for t in np.arange(6)*pi/3])
        bar('rib',(s*3.48,level,13),(s*2.49,level+1.77,13),.19)
        if not level:
            face('pipe',[(x+s*dx,h,13.038) for dx,h in
                         [(-.49,1.62),(.23,1.62),(.251,1.687),(-.439,1.732)]])
        bar('rib',(s*3.611,level+.559,13.087),(s*2.483,level+.697,13.087),.083)
        for dx in [-.176,.174]:
            rod('iron',(x+dx,level+.911,13.077),.141,.097,'z',12)
            rod('pipe',(x+dx,level+.911,13.025),.114,.034,'z',12)
            rod('shadow',(x+dx,level+.911,12.99),.101,.049,'z',12)
box('alloy',-.071,.923,10.8,1.063,.13,1.46)
box('iron',0,.47,10.8,.72,.94,1.1)
rod('iron',(0,1.32,10.8),.23,.57)
box('iron',0,1.515,11.12,1.14,.66,.07)
front('screenGlass',0,1.515,11.08,1.08,.6,'screen_mill')
for i in range(10):
    for x,w in [(-.414,.09),(-.115,.396),(.209,.157),(.42,.12)]:
        if x<0 and x>-.25:
            for j in range(6):
                front('screenData',x+.065*j-.176,1.278+.05*i,11.075,.03,.024,'screen_mill')
        else:
            front('screenData',x,1.278+.05*i,11.075,w,.01 if i%3 else .023,'screen_mill')

light((3.09,3.35,7.04),17,1)
light((-.77,2.91,7.04),31,.72,(.06,.38,.94))
light((.3,3.8,5.32),36,1.2,(.086,.41,.97))
box('iron',3.43,1.74,7.47,.59,1.0,.51)
box('iron',3.37,1.84,7.14,.61,1.22,.36)
box('rubber',2.836,2.026,7.551,.56,1.36,.278,'seat_F8',.096)
box('iron',2.94,1.57,7.17,.68,.15,.69,'seat_F8')


# Repair station, local z increases into the wall
bay=True
box('panel_map',-1.49,2.85,2.75,.1,5.7,5.5)
box('panel_map',2.55,2.85,1.858,.1,5.7,3.716)
box('panel_map',.47,3.14,3.99,4.1,1.62,.18)
box('panel_map',-.45,1.1,3.99,2,2.2,.18)
box('plate_map',1.748,-.075,4.55,1.492,.15,1.3)
box('iron',1.753,1.25,5.25,1.505,2.5,.16)
box('iron',1.753,2.511,4.57,1.505,.076,1.235)
box('iron',1.033,1.25,4.587,.106,2.5,1.22)
box('panel_map',.768,1.1,3.998,.478,2.2,.18)
box('panel_map',1.738,4.944,3.99,1.48,1.512,.18)
box('panel_map',.47,4.944,3.99,1.06,1.512,.18)
box('panel_map',-.74,4.944,3.99,1.35,1.512,.18)
box('rib',1.5,2.25,3.85,2.0,.15,.18)
box('rib',.63,1.1,3.85,.88,2.2,.18)
box('iron',.515,1.415,3.75,.45,1.1,.02)
box('lampRed',1.845,2.065,3.65,1.308,.012,.019)
for y in [1.223,1.413]:
    box('lampWhite',1.851,y+.019,3.987,1.31,.006,.022)
    light((1.99,y+.025,3.976),11,.33,(.47,.68,1))

box('alloy',.055,.951,2.416,2.007,.15,.664)
box('shadow',0,1.015,2.425,2.05,.012,.603)
box('lampWhite',.11,1.017,2.706,1.935,.024,.043)
box('lampWhite',.116,1.026,2.673,1.939,.021,.047)
box('lampWhite',1.062,1.022,2.42,.026,.017,.608)
for x in [-.88,.88]:
    box('iron',x,.425,2.46,.21,.85,.7)
light((0,1.143,2.66),64,.65,(.97,.81,.8))
light((.879,1.313,3.473),3,.352,(.14,.89,.57))
light((-1.18,1.62,2.65),9,.72,(.61,.76,1))
light((1.66,1.91,3.54),10,.65,(1,.018,.045))
light((1.68,1.3,4.31),9,.42)

# Recessed channels, raised border and individual screws
for y in [.882,1.001]:
    box('alloy',.03,y,2.064,2.018,.009,.014)
for i in range(13):
    front('iron',-.91+i*.155,.979,2.056,.013,.013,cut=.003)
for s in [-1,1]:
    for i in range(4):
        rod('rubber',(s*.982,.94,2.16+.153*i),.022,.044,'x')
light((.04,1.113,2.131),9,.65,(1,.26,.24))
# Offset sockets on the two outer trays
for a in [-.71,-.16,.61]:
    for i in range(4):
        front('alloy',a+i*.033,.985,2.059,.018,.006)
for x,z in [(-.44,2.48),(.36,2.37),(.903,2.504)]:
    rod('pipe',(x,1.041,z),.017,.114,'x',8)
    for side in [-1,1]:
        rod('iron',(x+.051*side,1.041,z),.023,.012,'x',8)
# Bench tool tray. Separate lip, inset channels, clamps, sockets and hand tools.
for z in [2.102,2.774]:
    box('pipe',.066,1.001,z,1.988,.031,.038)
for x in [-.983,1.035]:
    box('alloy',x,1.012,2.46,.056,.038,.75)
    for y in [.857,.97]:
        box('pipe',x,y,2.46,.084,.017,.755)
for i in range(4):
    box('pipe',-.48,.908+i*.022,2.075,.993,.019,.037)
box('rib',.537,.956,2.082,1.031,.116,.027)
for i in range(7):
    x=-.767+i*.269
    box('rubber',x,1.023,2.414,.246,.009,.539)
    for s in [-1,1]:
        box('pipe',x+s*.124,1.029,2.414,.015,.015,.549)
    for z in [2.202,2.57]:
        rod('shadow',(x,1.033,z),.049,.009,'y',6)
        rod('alloy',(x,1.039,z),.032,.017,'y',12)
        rod('iron',(x,1.05,z),.018,.009,'y',5)
    lean=.071*sin(i*4+1)
    drift=.027*sin(3*i)
    bar('pipe',(x-lean,1.033,2.24+drift),(x+lean,1.033,2.54+drift),.024,.02)
    if i in (1,3,5):
        tube('rubber',[(x-.08,1.04,2.225),(x-.06,1.062,2.321),
                       (x+.07,1.062,2.483),(x+.07,1.039,2.553)],.015)
        rod('alloy',(x-.003,1.079,2.378),.029,.014,'y',10)
    else:
        for k in range(4):
            bar('iron',(x-.106,1.04,2.24+k*.035),(x-.097,1.04,2.262+k*.035),.013)
    bar('case' if i%3==0 else 'iron',(x-lean,1.035,2.24),(x,1.035,2.41),.053,.034)
    bar('alloy',(x+lean-.04,1.037,2.55),(x+lean+.04,1.037,2.55),.021)
    box('red',x,1.035,2.15,.114,.014,.031)
for i in range(3):
    rod('lampRed',(-1+i*.035,1.063,2.77),.009,.031)
for x in [-.88,.88]:
    box('rib',x,.09,2.46,.35,.18,.83,bevel=.03)
    bar('pipe',(x,.24,2.26),(x*.48,.85,2.26),.062)
    for j in range(5):
        front('rubber',x,.24+j*.11,2.083,.165,.075)

# Headlight, double surround, exposed roller and drive link on the left.
box('iron',-1.448,1.535,2.79,.022,1.04,.84)
# Every neighbouring pair shares one recessed wall.
for i in range(11):
    for j in range(15):
        z=2.397+i*.055
        y=1.042+j*.06351+(i%2)*.031755
        def cell(x,r):
            return [(x,y+r*sin(k*pi/3),z+r*cos(k*pi/3)) for k in range(6)]
        rim=cell(-1.346,.03667)
        lens_ring=cell(-1.359,.0364)
        for k in range(6):
            if k>=3 and i>0 and 0<j<14:
                continue
            face('rib' if k in (2,3) else 'pipe',[rim[k-1],rim[k],lens_ring[k],lens_ring[k-1]])
        face('lampLens' if (i+2*j)%7 else 'lampPearl',lens_ring[::-1])
        if j%3==1:
            face('alloy',[lens_ring[2],lens_ring[3],(-1.358,y+.005,z-.019)])
for y in [1.01,2.039]:
    box('rib',-1.355,y,2.8,.163,.084,1.05)
box('iron',-1.38,2.183,2.8,.13,.221,1.91)
box('red',-1.304,2.085,2.8,.024,.014,1.87)
for z in [2.283,3.249]:
    box('alloy',-1.386,1.445,z,.108,1.26,.102)
for z in [2.212,3.349]:
    lift=.016 if z<3 else -.117
    box('iron',-1.292,2.216+lift,z,.082,.112,.839,bevel=.019)
    rod('lampWhite',(-1.24,2.219+lift,z),.031,.734,'z',24)
    for d in [-1,1]:
        rod('pipe',(-1.24,2.218+lift,z+d*.383),.048,.026,'z',12)
        rod('iron',(-1.24,2.218+lift,z+d*.405),.043,.019,'z',12)
    light((-1.112,2.039,z),14,.29,(.66,.78,1))
for z in [3.266,3.634]:
    rod('rib',(-1.301,2.465,z),.107,.046,'x',20)
    rod('pipe',(-1.262,2.465,z),.086,.047,'x',20)
    rod('iron',(-1.215,2.465,z),.037,.065,'x',10)
    for i in range(4):
        rod('iron',(-1.235,2.465+.068*sin(i*pi/4),z+.068*cos(i*pi/4)),.006,.01,'x',5)
rod('pipe',(-1.185,2.465,3.52),.023,.39,'z')
for j in range(4):
    box('panel_map',-1.405,1.17+.221*j,3.56,.06,.206,.324)
    box('iron',-1.36,1.165+.221*j,3.5,.062,.04,.105)
box('iron',-.99,.899,3.51,.42,.79,.5,bevel=.036)
for i in range(7):
    box('pipe',-1.02,.97+i*.043,3.252,.37,.014,.026)
for x in [-1.16,-.93]:
    box('rubber',x,1.016,3.232,.044,.65,.045)

# Repair reader and stores portal
panel(-.413,.992,3.85,1.108,1.787,'shadow')
box('iron',.537,1.31,3.78,.742,1.683,.145)
box('alloy',.537,1.31,3.756,.715,1.645,.118)
box('rib',.551,1.31,3.713,.703,1.634,.059)
box('iron',.516,1.415,3.672,.449,1.113,.044)
front('screenGlass',.516,1.415,3.645,.416,1.056,'screen_repair')
text('screenText','AUTOMATED SYSTEM REPAIR',.485,1.901,3.633,.015,'screen_repair',.91)
for j in range(2):
    for i in range(16):
        y=1.116+j*.444+.021*i
        for x,w in [(.348,.058),(.432,.082),(.55,.121),(.665,.059)]:
            front('screenText' if x>.6 else 'screenData',x,y,3.64,w*(.7+.28*sin(i*x*5)**2),
                  .016 if x>.6 else .005,'screen_repair')
front('screenData',.515,1.515,3.639,.383,.076,'screen_repair')
front('screenGlass',.515,1.515,3.638,.375,.068,'screen_repair')
text('screenData','MACHINE 03-02',.494,1.516,3.632,.018,'screen_repair')
for i in range(4):
    box('pipe',.82,1.69+i*.074,3.664,.124,.058,.042)
    rod('iron',(.793,1.69+i*.074,3.636),.009,.022,'z',6)
front('red',.305,2.009,3.68,.116,.026)
front('shadow',.826,1.293,3.68,.078,.063)
for i in range(4):
    front('chalk',.826,1.27+i*.012,3.678,.066,.003)
# Radiused cabinet mouldings and gasket
def surround(x,y,z,w,h,r,width,depth,m):
    def loop(offset):
        a,b=w/2-r,h/2-r
        return [(x+sx*a+(r-offset)*cos(t),y+sy*b+(r-offset)*sin(t))
                for i,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)])
                for t in np.linspace(i*pi/2,(i+1)*pi/2,6)]
    outer,inner=loop(0),loop(width)
    for i,q in enumerate(outer):
        face(m,[(*outer[i-1],z),(*inner[i-1],z),(*inner[i],z),(*q,z)])
        face(m,[(*inner[i-1],z),(*inner[i-1],z+depth),(*inner[i],z+depth),(*inner[i],z)])
        face(m,[(*q,z),(*q,z+depth),(*outer[i-1],z+depth),(*outer[i-1],z)])
surround(.558,1.271,3.678,.821,1.759,.156,.055,.089,'pipe')
surround(.558,1.271,3.682,.715,1.653,.103,.017,.037,'iron')
for i,m in enumerate(['pipe','shadow','rib','iron']):
    surround(1.793,1.087,3.657+i*.048,1.428-i*.068,2.232-i*.068,.196-i*.028,.036,.102,m)
box('iron',1.581,2.25,3.84,1.84,.19,.19)
grip(1.455,2.325,3.72,.519)
front('shadow',2.041,2.305,3.728,.534,.064)
text('chalk','A4-TCHI 5-299-RD',2.048,2.298,3.724,.024,'shop',1.31)
front('warning',1.772,2.305,3.719,.055,.048)
strip('shadow',(1.752,2.285,3.717),(1.792,2.325,3.717),.018)
tube('iron',[(.18,2.35,3.84),(.18,2.415,3.84),(.25,2.445,3.84),(2.4,2.445,3.84)],.055)
rod('pipe',(-.596,1.91,3.72),.043,.374,'x')
rod('iron',(-.315,1.91,3.72),.027,.21,'x')
for k in range(7):
    rod('alloy',(-.746+k*.051,1.91,3.72),.048,.011,'x')
bar('pipe',(-.22,1.91,3.72),(-.17,2.065,3.72),.017)
bar('alloy',(-.25,1.975,3.72),(-.16,1.958,3.72),.013)

# Store rack label plates and wire basket stops
for j in range(5):
    y=1.557+j*.059
    box('pipe',1.799,y,4.311,1.394,.012,.046)
    if j%2==0:
        front('chalk',1.675+j*.115,y+.018,4.284,.216,.009)
for i in range(6):
    x=1.21+.219*i
    box('rib',x,1.512,4.462,.199,.056,.179)
    front('case',x,1.512,4.364,.176,.043)
light((1.71,2.011,3.541),19,.68,(1,.023,.038))
# Plant trays, feed pipes, perforated header and strapped luggage
box('iron',1.789,1.25,4.82,1.418,.71,.2)
for j in range(3):
    y=.823+j*.189
    box('pipe',1.785,y,4.29,1.42,.021,.43)
    box('red',1.785,y,4.06,1.42,.012,.025)
    for h in (.024,.084):
        rod('alloy',(1.785,y+h,4.028),.006,1.42,'x')
    for i in range(16):
        x=1.116+.09*i
        front('iron',x,y+.052,4.018,.008,.104)
        tone=['green','case','shadow','leaf','shadow'][(i*3+j)%5]
        front(tone,x,y+.085,4.087,.084,.128)
        face(tone,[(x+dx,y+.149,4.158+dz) for dx,dz in [(-.042,-.071),(-.042,.071),(.042,.071),(.042,-.071)]])
        face(tone,[(x-.042,y+.085+dy,4.158+dz) for dy,dz in [(-.064,-.071),(-.064,.071),(.064,.071),(.064,-.071)]])
        for k in range(4):
            a=i+j*3+pi*k*.5
            side=Vector((cos(a),.6,sin(a)))
            edge=Vector((-side.z,0,side.x))
            base=Vector((x,y+.109,4.105))
            top=base+.105*side+Vector((0,.035+.02*sin(i+k),0))
            mid=(base+top)/2
            face('leaf' if k%3 else 'green',[base,mid+edge*.031,top,mid-edge*.031])
for j in range(2):
    for i in range(33):
        front('lampWhite',1.192+i*.039,1.22+j*.184+.007*sin(i*4),3.956,.016,.011)
        if i%2:
            front('leaf',1.204+i*.039,1.211+j*.185+.014*cos(i*2),3.939,.022,.032)
for i in range(7):
    rod('pipe',(1.72,.12+i*.247,4.96),.027,1.46,'x',6)
for z in [4.2,4.48,4.77]:
    rod('rib',(1.7,1.86,z),.031,1.42,'x',8)
box('pipe',1.343,1.898,4.21,.455,.14,.047)
for i in range(9):
    for j in range(3):
        front('shadow',1.151+i*.047,1.825+j*.04,4.182,.024,.018)
for x,y,z,w,h in [(1.758,.223,4.05,.539,.39),(1.758,.625,4.05,.52,.39),
                  (2.206,.3,4.1,.635,.6),(-.53,.68,1.51,.607,.458)]:
    box('case',x,y,z,w,h,.55,bevel=.046)
    for i in [-1,1]:
        box('rubber',x+w*.31*i,y,z,.034,h+.011,.56)
        box('pipe',x+w*.31*i,y,z-.288,.07,.05,.022)
        box('case',x,y+h*.286*i,z-.269,w+.018,.039,.058)
    grip(x,y,z-.28,w*.28,'iron')
box('lampRed',1.896,.554,3.717,.113,.072,.039)
tube('case',[(-.73,.826,1.231),(-.53,.681,1.122),(-.338,.612,1.11),
             (-.264,.81,1.192),(-.205,.864,1.432)],.028)
box('rib',-.53,.423,1.51,.632,.064,.624)
box('iron',-.53,.21,1.51,.514,.42,.429)
light((-.26,.996,1.72),9,.55,(.89,.59,.65))
# The round tool in 45 has no visible resting place. An inferred dock
# holds it above the last row of the tray. The whole tool can be lifted out.
node='reel_tool'
rod('case',(.523,1.392,3.141),.129,.082,'z',32,node)
for r,z,m in [(.135,3.095,'red'),(.052,3.081,'shadow'),(.032,3.065,'iron')]:
    rod(m,(.523,1.392,z),r,.024,'z',24,node)
for j in range(5):
    a=2*pi*j/5+.28
    strip('case',(.523+.09*cos(a),1.396+.09*sin(a),3.079),
          (.523+.106*cos(a+.407),1.396+.106*sin(a+.407),3.079),.012,node)
for j,m in enumerate(['iron','pipe','red','rubber']):
    y=1.35-j*.074
    bar(m,(.577+.059*j,y,3.131),(.636+.059*j,y-.074,3.131),.099,.096,node)
box('iron',.84,1.044,3.129,.156,.089,.164,bevel=.019)
bar('pipe',(.841,1.066,3.115),(.952,.843,2.771),.037)
# The red indicator on the wall behind the tall technician and the lens over
# the monitor port. They are part of the repair station.
box('lampRed',.067,1.462,3.746,.012,.034,.018)
light((.035,1.46,3.681),3.7,.059,(1,.009,.031))
rod('iron',(1.49,2.405,3.75),.046,.061,'z',8)
rod('lampRed',(1.49,2.405,3.718),.018,.014,'z',8)
bay=False
# Relief in metres on a one-metre repeat. Integrate horizon slopes in eight
# directions for a wrapped contact shade, baked into the diffuse tile.
def bake_tile(name):
    n=1024
    y,x=np.indices((n,n),dtype=np.float32)/n
    noise=np.random.default_rng(44).normal(0,1,(n,n)).astype('f')
    grain=noise*.00004
    if name=='panel':
        sx,sy=abs(x-.5),abs(y-.5)
        dist=np.minimum(.5-np.maximum(sx,sy),(.968-sx-sy)*.707)
        h=.0025*np.clip(dist/.008,0,1)
        h+=.0013*np.exp(-((dist-.016)/.003)**2)
        h-=.0019*(np.hypot(sx-.466,sy-.466)<.007)
        tint=.92+.08*np.cos(2*pi*x)*np.sin(2*pi*y)
    elif name=='plate':
        u,v=(x+y)*10,(x-y)*10
        a,b=(u%.5-.25)*.071,(v%.5-.25)*.071
        vert=(np.floor(u*2)+np.floor(v*2))%2
        t=np.where(vert,a,b)
        s=np.where(vert,b,a)
        h=.0024*np.maximum(0,1-abs(t)/.0045-abs(s)/.015)
        tint=.87+.31*h/.0024
    else:
        a,b=abs((x*12)%1-.5)/12,abs((y*6)%1-.5)/6
        d=np.hypot(a,np.maximum(0,b-.025))
        h=-.007*np.clip((.012-d)/.004,0,1)
        tint=1-.965*np.clip((.012-d)/.003,0,1)
    h+=grain
    occlusion=0
    for a,b in [(0,1),(1,0),(1,1),(-1,1)]:
        for sign in (-1,1):
            horizon=0
            for k in (2,5,11,20):
                slope=(np.roll(h,(a*k*sign,b*k*sign),(0,1))-h)*n/(k*math.hypot(a,b))
                horizon=np.maximum(horizon,slope)
            occlusion+=horizon/np.hypot(1,horizon)
    dy,dx=[(np.roll(h,-1,i)-np.roll(h,1,i))*n*.5 for i in [0,1]]
    normals=np.stack([-dx,-dy,np.ones_like(dx)],-1)
    normals/=np.linalg.norm(normals,axis=-1,keepdims=True)
    edge=np.clip(1.6*np.hypot(dx,dy),0,1)
    # Store the relief in a neutral carrier. The paint is supplied once by
    # the PBR base colour, including in the no-texture game path.
    color=np.repeat((.88*tint*(1-occlusion*.105)+.106*edge+.027*noise)[:,:,None],3,axis=2)
    for kind,pixels in [('color',color),('normal',normals*.5+.5)]:
        img=bpy.data.images.new(name+kind,n,n)
        img.pixels.foreach_set(np.dstack((np.clip(pixels,0,1),np.ones_like(x))).astype('f').ravel())
        img.filepath_raw=str(HERE/f'shop-{name}-{kind}.jpg')
        img.file_format='JPEG'
        img.save(quality=93)
        bpy.data.images.remove(img)

for tile in ['panel','plate','slot']:
    if 'maps' in args or any(not (HERE/f'shop-{tile}-{k}.jpg').exists() for k in ['color','normal']):
        bake_tile(tile)

# Shallow drilled slots and stamped kick plates around the front deck.
for x in [.935,1.596]:
    for i in range(6):
        xx=x-.206+i*.083
        for z in [5.62,5.78,5.98,6.13,6.265]:
            for m,dz,w,d in [('shadow',0,.024,.068),('pipe',.037,.026,.006)]:
                face(m,[(xx+u*w/2,deck+.001,z+dz+v*d/2)
                        for u,v in [(-1,-1),(-1,1),(1,1),(1,-1)]])
# Correct the rail drop at the right edge and carry the bars clear of the table below.
for u in [0,1]:
    bar('rib',gate(u,0),gate(u,1),.026,.038,'mesh_gate')
    bar('pipe',gate(0,u),gate(1,u),.025,.038,'mesh_gate')
light((1.11,2.26,6.74),6,.45,(.89,.72,.64))

# Joggled frames over the overhead strips. The lower light bars sit below the
# rib instead of disappearing in it. The two splayed ends continue to the deck.
for level in [0,upper]:
    for i in range(-3,4):
        x=i*.98

        box('panel_map',x+.47,level+1.332,13.312,.86,.393,.118)
        box('iron',x+.47,level+1.331,13.218,.71,.32,.114)
        for j in [-1,1]:
            front('rubber',x+.465+j*.163,level+1.338,13.095,.252,.122)
        if i%2:
            grip(x+.47,level+1.278,13.085,.21)
        if i==0 and level:
            box('iron',x+.049,level+.974,11.71,.84,.54,.118)
            front('screenGlass',x+.049,level+.974,11.641,.79,.464,'screen_gallery')
            for j in range(8):
                front('screenData',x+.046,level+.806+j*.048,11.628,.579,.018,'screen_gallery')
                front('screenText',x-.312,level+.806+j*.048,11.625,.059,.021,'screen_gallery')
    for s in [-1,1]:
        x=s*2.967
        for r,m in [(.205,'iron'),(.161,'rib'),(.133,'shadow')]:
            rod(m,(x,level+1.198,13.093+r*.22),r,.058,'z',12)
        for k in [-1,1]:
            rod('shadow',(x+k*.157,level+1.214,13.196),.12,.088,'z',10)
            rod('rib',(x+k*.157,level+1.214,13.142),.07,.039,'z',10)
        arc=[(s*3.48,level,12.82),(s*2.98,level+1.48,12.82)]
        arc.extend((s*(2.22+.76*cos(t)),level+1.48+.69*sin(t),12.82) for t in np.linspace(.19,pi/2,8))
        tube('rib',arc,.094)
        tube('red',[(x,y,z-.097) for x,y,z in arc[1:7]],.018)
        tube('pipe',[(s*3.52,level,11.63),(s*3.52,level+1.9,11.63),
                     (s*3.44,level+2.25,11.63),(s*3.2,level+2.55,11.63),(s*2.94,level+2.69,11.63)],.078)
    for x in [-1.334,1.031]:
        for j in [-1,0,1]:
            box('rib',x+.36*j,level+.483,12.548,.338,.856,.049)
            box('iron',x+.36*j,level+.784,12.515,.172,.038,.021)
            front('red',x+.36*j+.11,level+.84,12.509,.045,.022)
        box('lampLens',x,level+1.009,12.49,.942,.016,.088)



    light((0,level+1.78,12.72),7,.64,(.34,.49,.72))
    for x in [-.6,.6]:
        box('pipe',x,level+.81,12.01,.09,1.62,.143)
        for y in [.405,.842,1.372]:
            box('rib',x,level+y,12.01,.128,.086,.201)
        bar('pipe',(x,level+.88,11.95),(x*1.56,level+1.31,11.95),.047)
    for y in [.414,.895,1.29]:
        box('iron',0,level+y,12.052,1.22,.084,.506)
        for x in [-.37,0,.37]:
            box('green',x,level+y+.114,12.021,.32,.166,.341)
            rod('rib',(x,level+y+.207,12.012),.113,.035,'y',10)
            for j in range(5):
                a=2*pi*j/5
                face('leaf',[(x,level+y+.219,12),(x+.12*cos(a),level+y+.245,12+.12*sin(a)),
                             (x+.18*cos(a+.46),level+y+.339,12+.18*sin(a+.46))])

# Paired scaffold collars, gussets and bolt heads
for x in (-.97,1.038):
    for z in (10.671,):
        for h in (upper+.06,upper+.924,upper+1.043):
            box('rib',x,h,z,.112,.043,.069)
            for dx in (-.033,.033):
                rod('iron',(x+dx,h,z-.041),.01,.018,'z',6)
for x in (-.392,.392):
    for z in [7.63,7.882,8.053]:
        y=deck+(z-foot)*1.56/.9
        rod('pipe',(x,y,z),.028,.011,'x',8,'stair')
for j in range(4):
    box('rib',.061,upper-.258,8.48+j*.407,1.169,.027,.022)
for x in [-.451,.723]:
    angle=[(x,upper-.211,8.262),(x,upper-.254,8.647),
           (x*.856,upper-.298,9.696),(x*.781,upper-.272,10.575)]
    tube('pipe',angle,.016,n=6)
light((.916,deck+.272,5.9),12,.54,(.055,.246,.58))
# Rotary mill, spindle stack, forearm and two independent readouts
for y,r,h,m in [(1.064,.335,.048,'iron'),(1.097,.276,.029,'alloy'),(1.167,.258,.087,'panel_map'),
                (1.231,.283,.037,'pipe'),(1.372,.224,.041,'alloy'),(1.47,.242,.092,'rib')]:
    rod(m,(0,y,10.8),r,h,'y',14)
for i in range(10):
    a=2*pi*i/10
    x,z=.3*cos(a),10.8+.3*sin(a)
    rod('pipe',(x,1.101,z),.022,.082,'y',6)
    rod('iron',(x,1.159,z),.032,.047,'y',6)
for s in [-1,1]:
    box('rib',s*.502,1.044,10.81,.064,.041,1.546)
    box('lampWhite',s*.521,1.069,10.81,.022,.012,1.52)
    rod('pipe',(s*.362,1.297,10.858),.024,.529)
    tube('rubber',[(s*.374,1.445,10.879),(s*.39,1.57,10.88),(s*.45,1.64,10.91),
                   (s*.535,1.659,11.016),(s*.565,1.529,11.03)],.025)
    for j in range(8):
        front('screenText',s*.421,1.281+j*.061,11.07,.095,.029,'screen_mill')
for i in range(3):
    rod('pipe',(-.301,1.013,10.223+i*.135),.061,.431,'z',12)
    rod('alloy',(-.301,1.013,10.001+i*.135),.055,.024,'z',12)
tube('pipe',[(.331,1.061,10.371),(.331,1.374,10.371),(.448,1.53,10.269)],.028)
def arm_point(x,y,z):
    return (x-.158,y+.038,z)
def arm_line(m,a,b,w,node):
    strip(m,arm_point(*a),arm_point(*b),w,node)
for a,b in [((.27,1.153,10.142),(.51,1.76,10.142)),((.45,1.2,10.141),(.624,1.716,10.141))]:
    arm_line('screenHot',a,b,.023,'screen_arm')
arm_line('screenHot',(.45,1.196,10.141),(.27,1.153,10.141),.023,'screen_arm')
arm_line('screenHot',(.508,1.756,10.141),(.624,1.716,10.141),.023,'screen_arm')
arm_line('screenGlass',(.388,1.233,10.132),(.559,1.699,10.132),.102,'screen_arm')
for i in [-1,1]:
    arm_line('screenData',(.369+i*.024,1.282,10.126),(.504+i*.024,1.677,10.126),.03,'screen_arm')
    arm_line('screenText',(.394+i*.024,1.365,10.123),(.473+i*.024,1.621,10.123),.008,'screen_arm')
for i in range(6):
    arm_line('screenText',(.345+i*.024,1.31+i*.065,10.122),(.428+i*.024,1.33+i*.065,10.122),.009,'screen_arm')
light((.41,1.752,10.016),5,.245,(1,.095,.025))
light((-.05,1.676,10.771),37,.29,(.23,.73,.85))
for i in range(3):
    rod('pipe',(.289,1.121+i*.123,10.42),.068,.112,'y',12)
    rod('iron',(.289,1.17+i*.123,10.42),.076,.026,'y',12)
for i in range(4):
    dx=.013*i
    tube('rubber',[(.34+dx,1.252,10.215),(.377+dx,1.341,10.322),
                   (.388+dx,1.623,10.604),(.232+dx,1.697,10.784)],.01)
for i in range(7):
    x=-.458+.146*i
    box('iron',x,1.012,10.299,.085,.036,.18)
    rod('alloy',(x,1.046,10.26),.027,.033,'y',8)

# Brushed control housing, threaded collars and panel screws
for y in [2.701,2.874]:
    for x in [3.199,3.602]:
        rod('iron',(x,y,7.251),.011,.009,'z',6)
for i in range(4):
    box('iron',3.542,2.34-i*.077,7.33,.211,.031,.083)
for i in range(5):
    box('alloy',1.985+i*.146,1.881,7.269,.096,.015,.021)
light((2.836,2.68,6.623),13,.46,(.54,.76,1))
light((2.88,3.624,7.487),12,.74,(.33,.49,.58))
light((.275,deck+.62,6.758),7,.42,(.074,.34,.8))
light((-.18,2.409,9.11),9,.48,(.42,.58,.8))
light((-1.56,3.21,9.83),36,.68,(.039,.55,.94))
light((-.17,1.165,10.162),4,.25,(.32,.71,1))
for i in range(4):
    rod('iron',(3.271+i*.106,2.437,7.307),.011,.014,'z',6)
# F8 control housing
box('rib',3.575,2.86,7.57,.728,3.22,.41)
for x in (3.29,3.827):
    box('pipe',x,2.86,7.356,.019,2.95,.017)
box('iron',3.383,2.792,7.33,.521,.239,.086)
box('alloy',3.383,2.792,7.278,.484,.194,.036)
front('screenGlass',3.265,2.794,7.253,.143,.079,'screen_F8')
strip('screenData',(3.227,2.775,7.25),(3.293,2.816,7.25),.021,'screen_F8')
for x in [3.405,3.51]:
    rod('shadow',(x,2.802,7.243),.038,.064,'z',18)
    rod('pipe',(x,2.802,7.205),.024,.019,'z',18)
text('red','F8',3.28,2.589,7.249,.114,'shop',1.32)
box('iron',3.105,1.826,6.897,.123,1.06,.13)
for j in range(10):
    strip('warning',(3.057,1.349+j*.098,6.828),(3.117,1.446+j*.098,6.828),.029)
# Steel scuff plates and a latch surround on the rolling locker.
for h in [1.446,1.672,2.043,2.13]:
    box('pipe',3.253,h,6.947,.278,.018,.029)
grip(3.279,2.338,6.957,.137,'iron')
for h in [1.386,1.715,2.105]:
    rod('pipe',(2.992,h,6.892),.016,.034,'z',8)
seat='seat_F8'
# Upholstery is a tapered stack, with a kicked-back pad on top of each bolster.
for y,w,h,lean in [(2.027,.556,.677,.022),(2.453,.543,.209,.033),(2.684,.382,.312,.19)]:
    sections=[]
    for t,k in [(-.50,.69),(-.377,.986),(.239,1),(.43,.917),(.50,.674)]:
        sections.append(dict(cx=2.914,cz=7.311+lean*t,y=y+h*t,rx=w*k*.5,rz=.085*k,n=3.42))
    add('panel_map',kit.loft(sections,segments=18),seat)
    for side in [-1,1]:
        tube('rubber',[(2.914+side*.428*w*k,y+t*h,7.258+lean*t)
                       for t,k in [(-.43,.858),(.28,1),(.45,.84)]],.02,seat)
for s in [-1,1]:
    x=2.886+s*.278
    tube('pipe',[(x,1.514,7.21),(x,1.832,7.22),(x,1.897,7.184),(x,1.897,6.877)],.024,seat)
    box('rubber',x,1.912,7.015,.086,.071,.316,seat,.024)
    tube('iron',[(x,2.543,7.272),(x-s*.08,2.382,7.192),(x-s*.094,1.85,7.121),
                 (x-s*.174,1.616,7.114)],.034,seat)
    box('pipe',x-s*.086,2.091,7.127,.078,.124,.033,seat,.01)
    rod('alloy',(x,1.785,7.225),.067,.11,'x',10,seat)
rod('iron',(2.94,1.39,7.246),.157,.28,'y',12,seat)
rod('pipe',(2.94,1.299,7.246),.248,.081,'y',12,seat)
# Recess the gate controls behind the wire. Leave room to see the headrest.
box('iron',2.264,1.738,7.653,.328,1.0,.734,bevel=.045)
tube('rubber',[(2.18,2.166,7.537),(2.215,2.276,7.494),(2.36,2.471,7.551),
               (2.542,2.526,7.71),(2.676,2.487,7.848)],.133,n=12)
tube('pipe',[(2.26,2.241,7.223),(2.31,2.329,7.193),(2.42,2.38,7.182),
             (2.548,2.356,7.237),(2.482,2.212,7.327)],.022,n=8)
for i in range(5):
    for j in range(2):
        rod('lampBlue',(2.222+i*.034,2.004+j*.043,7.225),.008,.013,'z',6)
for x in [2.073,2.47]:
    box('pipe',x,1.744,7.27,.043,.99,.044)
# Paneled side wall and the two long tool carriers
for s in [-1,1]:
    for z in [5.59,8.76,10.78,12.99]:
        box('rib',s*3.799,2.85,z,.215,5.7,.151)
        bar('rib',(s*3.79,4.94,z),(s*3.1,5.632,z),.21,.134)
    for j in range(6):
        z=6.2+j*1.223
        for y in [1.068,2.862,4.66]:
            box('panel_map',s*3.872,y,z,.117,1.772,1.201)
            for k in [-1,1]:
                box('red',s*3.808,y+.792*k,z,.022,.012,.893)
                box('iron',s*3.805,y,z+.413*k,.035,1.55,.022)
    for i in range(4 if s>0 else 5):
        z=9.374+i*.907 if s>0 else 7.53+i*1.04
        box('iron',s*3.684,4.042,z,.126,.203,1.01)
        if s>0 and i<3:
            centre,length=[(9.374,.734),(10.128,.537),(11.012,.967)][i]
            box('lampIce',s*3.608,4.053,centre,.036,.056,length)
            for end in [-1,1]:
                box('pipe',s*3.616,4.053,centre+end*(length/2+.019),.061,.08,.032)
            light((s*3.468,4.037,centre),7,.325,(.216,.62,.995))
        box('red',s*3.61,3.921,z,.044,.014,1.01)
    for y in [2.41,2.94]:
        rod('iron',(s*3.566,y,9.54),.105,1.78,'z',12)
        for z in [8.683,8.886,9.958,10.348]:
            rod('pipe',(s*3.566,y,z),.117,.068,'z',10)
        for k in range(4):
            z=9.08+.236*k
            rod('rubber',(s*3.493,y,z),.072,.202,'x',8)
        tube('rubber',[(s*3.54,y,8.69),(s*3.434,y-.078,8.25),(s*3.419,y-.321,8.198),
                       (s*3.44,y-.449,8.534),(s*3.512,y-.396,9.38)],.035)
    for j in range(3):
        rod('pipe',(s*3.548,4.974+j*.093,9.641),.042,7.36,'z',8)
# Work lights and paired handwheels at the upper level
for s in [-1,1]:
    x=s*2.356
    for y in [3.163,3.792]:
        for dx in (-.137,.137):
            box('rib',x+dx,y,11.621,.056,.288,.061)
            for dy in [-.103,.103]:
                rod('iron',(x+dx,y+dy,11.586),.013,.013,'z',6)
    tube('pipe',[(x-.211,2.83,11.76),(x-.211,3.26,11.76),(x+.185,3.83,11.76),
                 (x+.185,4.69,11.76)],.024)
    light((x,3.5,11.245),26,.51,(.05,.35,.74))
    box('rib',x,4.106,11.854,.18,2.612,.177)
    for y in [3.763,4.519,4.986]:
        ring=[(x+.223*cos(t*pi/7),y+.223*sin(t*pi/7),11.697) for t in range(15)]
        tube('pipe',ring,.022,n=6)
        rod('iron',(x,y,11.683),.076,.16,'z',10)
        for i in range(3):
            a=i*2*pi/3
            bar('alloy',(x,y,11.693),(x+.224*cos(a),y+.224*sin(a),11.693),.029)
        bar('rib',(x,y-.196,11.67),(x-s*.237,y+.217,11.67),.045)
    box('iron',x,5.392,11.861,1.036,.154,.411)
    bar('rib',(x,5.294,11.651),(x+s*.501,4.593,11.651),.051)
    for i in range(6):
        front('shadow',x-.078+.03*i,5.372,11.641,.018,.018)
# The unseen pressure shell and working access.
box('panel_map',-3.96,H/2,2.75,.12,H,5.5)
box('panel_map',3.96,H/2,4.8,.12,H,1.4)
box('panel_map',3.96,4.87,2.05,.12,1.66,4.1)
box('panel_map',3.96,1.94,3.172,.12,3.88,1.85)
# Splay the reveal into the shop so the light rails clear the right jamb.
# Vertical jamb with its return entirely outside the crop.
box('panel_map',4.03,1.94,.184,.16,3.88,.257)
box('iron',4.59,1.275,.004,1.39,2.55,.098)
box('panel_map',4.59,1.275,1.485,1.39,2.55,.104)
box('iron',3.96,3.357,1.39,.12,1.374,1.69)
box('iron',3.844,3.94,2.013,.108,.13,4.08)
for x in [-3.831,3.831]:
    for z in [1.42,4.74,8.91,11.86]:
        box('rib',x,.56,z,.128,1.12,.134)
for x in [-.626,.626]:
    box('pipe',x,1.18,.074,.094,2.36,.161)
box('pipe',0,2.255,.07,1.23,.124,.16)
for y in [.36,1.865]:
    box('red',0,y,.084,.915,.021,.016,'entry')
box('rib',-.397,1.125,.104,.056,.364,.074,'entry')
box('plate_map',0,.002,.317,1.18,.011,.633)
for z in [1.395,3.804,6.1,8.81]:
    box('rib',0,H-.126,z,7.824,.224,.211)
    for x in [-2.42,0,2.42]:
        box('iron',x,H-.251,z,1.001,.051,.332)
        box('alloy',x,H-.283,z,.886,.019,.108)


# Annotate the model with each lamp extent for lighting in the hangar.
count=model.finish()
print('TRIS',sum(count.values()),count,flush=True)
sc=bpy.context.scene
for m,mat in model.mats.items():
    tree=mat.node_tree
    bs=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
    if m.startswith(('lamp','screen')):
        bs.inputs['Emission Color'].default_value=(*linear(palette[m]),1)
        bs.inputs['Emission Strength'].default_value={
            'lampLens':.36,'lampPearl':.29,'lampWhite':8,'lampIce':3.36,
            'lampBlue':4,'screenData':1.23,'screenHot':1.08,'screenText':.61,
        }.get(m,3.2 if m.startswith('lamp') else .7)
    if m.endswith('_map'):
        tile=m[:-4]
        for kind in ['color','normal']:
            tex=tree.nodes.new('ShaderNodeTexImage')
            tex.image=bpy.data.images.load(str(HERE/f'shop-{tile}-{kind}.jpg'))
            if kind=='normal':
                tex.image.colorspace_settings.name='Non-Color'
                norm=tree.nodes.new('ShaderNodeNormalMap')
                tree.links.new(tex.outputs[0],norm.inputs['Color'])
                tree.links.new(norm.outputs[0],bs.inputs['Normal'])
            else:
                diffuse=tex.outputs[0]
                tree.links.new(diffuse,bs.inputs['Base Color'])
    if round_no and not m.startswith(('lamp','screen')):
        vc=tree.nodes.new('ShaderNodeVertexColor')
        vc.layer_name='shade'
        mix=tree.nodes.new('ShaderNodeMixRGB')
        mix.blend_type='MULTIPLY'
        mix.inputs[0].default_value=1
        mix.inputs[1].default_value=(*linear(palette[m]),1)
        if m.endswith('_map'):
            paint=tree.nodes.new('ShaderNodeMixRGB')
            paint.blend_type='MULTIPLY'
            paint.inputs[0].default_value=1
            paint.inputs[1].default_value=(*linear(palette[m]),1)
            tree.links.new(diffuse,paint.inputs[2])
            tree.links.new(paint.outputs[0],mix.inputs[1])
        tree.links.new(vc.outputs[0],mix.inputs[2])
        tree.links.new(mix.outputs[0],bs.inputs['Base Color'])
if not round_no or 'pack' in args:
    if sum(count.values())>45000:
        raise RuntimeError('Room exceeds the extended triangle allowance')
    # Linked image inputs export with an implicit white factor. Supply the
    # paint multiplier explicitly before meshopt packs the binary streams.
    path=HERE.parent/'shop.glb'
    # Preview shade is already exported via COLOR_0. Restore simple image
    # links for the glTF material graph.
    preview_links=[]
    for name,mat in model.mats.items():
        if name.startswith(('lamp','screen')):
            continue
        tree=mat.node_tree
        base=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Base Color']
        for link in list(base.links):
            preview_links.append((tree,link.from_socket,base))
            tree.links.remove(link)
        base.default_value=(*linear(palette[name]),1)
        if name.endswith('_map'):
            tex=next(n for n in tree.nodes if n.type=='TEX_IMAGE' and '-color.jpg' in n.image.name)
            tree.links.new(tex.outputs[0],base)
    model.export(str(path))
    for tree,source,destination in preview_links:
        tree.links.new(source,destination)
    doc,body=kit.pack.opened(str(path))
    for mat in doc['materials']:
        name=mat['name']
        if not name.startswith('lamp'):
            mat['pbrMetallicRoughness']['baseColorFactor']=[*linear(palette[name]),1]
    header=json.dumps(doc,separators=(',',':')).encode()
    header+=b' '*(-len(header)%4)
    path.write_bytes(struct.pack('<5I',0x46546C67,2,28+len(header)+len(body),len(header),0x4E4F534A)
                     +header+struct.pack('<2I',len(body),0x004E4942)+body)
    print(kit.pack.pack(str(path)))
    final,_=kit.pack.opened(str(path))
    for mat in final['materials']:
        name=mat['name']
        pbr=mat['pbrMetallicRoughness']
        if name.startswith('lamp'):
            assert any(mat['emissiveFactor'])
        else:
            assert np.allclose(pbr['baseColorFactor'][:3],linear(palette[name]))
        if name.endswith('_map'):
            assert 'normalTexture' in mat and 'baseColorTexture' in pbr
    assert set(m['name'] for m in final['nodes'])==set(model.nodes)
    assert 'EXT_meshopt_compression' in final['extensionsRequired']
    (OUT/'lamps.json').write_text(json.dumps(lamps,indent=1))
if round_no:
    sc.render.engine='BLENDER_EEVEE'
    sc.eevee.taa_render_samples=24 if 'pack' in args else 7
    sc.view_settings.view_transform='AgX'
    sc.view_settings.exposure=-.4
    sc.render.resolution_percentage=100
    sc.render.resolution_x=1600
    sc.world=bpy.data.worlds.new('shop sky')
    if not sc.world.node_tree:
        sc.world.use_nodes=True
    bg=sc.world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value=(.132,.177,.245,1)
    bg.inputs[1].default_value=.226
    convert=lambda p:Vector((p[0],-p[2],p[1]))
    # Eevee's glare pass models lens scatter around the actual emitters.
    tree=bpy.data.node_groups.new('Shop optics','CompositorNodeTree')
    sc.compositing_node_group=tree
    tree.interface.new_socket(name='Image',in_out='OUTPUT',socket_type='NodeSocketColor')
    layers=tree.nodes.new('CompositorNodeRLayers')
    glow=tree.nodes.new('CompositorNodeGlare')
    glow.inputs['Type'].default_value='Fog Glow'
    glow.inputs['Quality'].default_value='High'
    glow.inputs['Threshold'].default_value=.88
    glow.inputs['Strength'].default_value=.67
    glow.inputs['Size'].default_value=.48
    out=tree.nodes.new('NodeGroupOutput')
    tree.links.new(layers.outputs['Image'],glow.inputs['Image'])
    tree.links.new(glow.outputs['Image'],out.inputs['Image'])
    for p,power,size,c in emitters:
        d=bpy.data.lights.new('bounce','POINT')
        d.energy=power
        d.use_shadow=power>=60 or abs(p[0]+1.18)<.01
        d.shadow_soft_size=size
        d.color=c
        o=bpy.data.objects.new('bounce',d)
        sc.collection.objects.link(o)
        o.location=convert(p)
    cam=bpy.data.objects.new('view',bpy.data.cameras.new('view'))
    sc.collection.objects.link(cam)
    sc.camera=cam
    cam.data.clip_start=.024
    cameras=[('44-machine-shop-wide',900,(.831,1.633,4.160),5.096,2.815,2.010,1082),
             ('45-machine-shop-bench',800,(1.495,1.535,-.255),-20.60,-2.43,-.48,1340)]
    for label,h,eye,yaw,pitch,roll,focal in cameras:
        bay=h==800
        a,b,r=map(radians,(yaw,pitch,roll))
        f=Vector((sin(a)*cos(b),sin(b),cos(a)*cos(b)))
        right=Vector((cos(a),0,-sin(a)))
        up=f.cross(right)
        basis=[right*cos(r)+up*sin(r),up*cos(r)-right*sin(r),-f]
        zero=Vector(world((0,0,0)))
        mat=Matrix([convert(Vector(world(v))-zero) for v in basis]).transposed().to_4x4()
        mat.translation=convert(world(eye))
        cam.matrix_world=mat
        # The bay has two high-output work tubes. In the stair shot only
        # the rib lamps, inspection spots and window returns light the room.
        bg.inputs[1].default_value=.086 if bay else .129
        sc.view_settings.exposure=-.69 if bay else -.445
        cam.data.lens=focal*36/1600
        sc.render.resolution_y=h
        suffix=round_no+'-'+label[:2]+'.png'
        sc.render.filepath=str(OUT/('round'+suffix))
        bpy.ops.render.render(write_still=True)
        def read(path):
            img=bpy.data.images.load(str(path))
            assert tuple(img.size)==(1600,h)
            px=np.empty(1600*h*4,np.float32)
            img.pixels.foreach_get(px)
            return px
        blend=bpy.data.images.new('overlay',1600,h)
        reference=read(ROOT.parent/'refs/rocinante/frames'/(label+'.jpg')).reshape(h,1600,4)
        rendered=read(sc.render.filepath).reshape(h,1600,4)
        blend.pixels.foreach_set(((reference+rendered)*.5).ravel())
        if not bay:
            side=bpy.data.images.new('pair',3200,h)
            side.pixels.foreach_set(np.concatenate([reference,rendered],axis=1).ravel())
            side.filepath_raw=str(OUT/('side'+suffix))
            side.file_format='PNG'
            side.save()
        blend.filepath_raw=str(OUT/('overlay'+suffix))
        blend.file_format='PNG'
        blend.save()

