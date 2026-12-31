"""Rocinante / suit store and pressure lock. Blender background, factory startup.
Default exports the packed room. -- maps regenerates the metric tiles.
-- round NUMBER renders each frame. World coordinates throughout are Three metres.
"""
import os, sys, math
from math import sin, cos, pi, radians
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.abspath(os.path.join(HERE, '../../../droids')))
import kit

kit.reset()
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
scratch = os.path.abspath(os.path.join(HERE, '../../../../../renders/lockers'))
sc = bpy.context.scene
sc.world = bpy.data.worlds.new('umbra')
sc.world.use_nodes = True

def save(name, rgb):
    h,w = rgb.shape[:2]
    im = bpy.data.images.new(name,w,h)
    im.pixels.foreach_set(np.concatenate([np.clip(rgb,0,1),np.ones((h,w,1))],2).astype('f').ravel())
    im.filepath_raw = os.path.join(HERE,'lockers-'+name+'.jpg')
    im.file_format='JPEG'
    im.save(quality=94)
    bpy.data.images.remove(im)

# View 22 rectified onto the steel receiver. Positive V points at the
# camera (decreasing room X). Opposite ends have different terminations.
DECK=[(.798,[(-.948,-.454),(-.415,.12),(.399,.946),(1.112,1.647)]),
      (-.039,[(-.694,-.186),(-.032,.257),(.209,.646),(1.035,1.566)]),
      (-.587,[(-.721,-.283),(-.236,.168),(.268,.819),(.966,1.519)])]

def tiles():
    # Millimetre relief on repeatable metre squares. Cavity darkening at two radii.
    y,x = (np.mgrid[:1024,:1024].astype('f')+.5)/1024
    rng=np.random.default_rng(1729)
    def grain(n,m):
        a=rng.normal(size=(n,m)).astype('f')
        i,j=y*n,x*m
        def blend(p,q,u): return p+(q-p)*u
        def at(k):
            return blend(a[(i.astype(int)+k)%n,j.astype(int)],a[(i.astype(int)+k)%n,(j.astype(int)+1)%m],j%1)
        return blend(at(0),at(1),i%1)
    haze=grain(14,14)+.6*grain(38,38)
    brush=grain(512,5)+.6*grain(896,36)
    cut=lambda t:np.clip(t,0,1)
    for name in ['plate','panel','lens']:
        if name=='lens' and 'metal' in args:continue
        if 'lens' in args and name!='lens':continue
        value=.00005*grain(768,768)+.00016*grain(98,98)
        albedo=.39+.021*haze+.011*brush
        if name=='panel':
            seam=np.minimum(abs((x+.25)%.5-.25),abs((y+.5)%1-.5))
            value-=.002*cut((.003-seam)*550)
            albedo+=.08*np.exp(-((seam-.005)*540)**2)-.19*np.exp(-seam*350)
            for a in (.024,.476,.524,.976):
                for b in (.025,.975):
                    d=np.hypot(x-a,y-b)
                    value+=.0013*cut((.006-d)*700)-.0015*cut((.001-abs(x-a))*1100)*(d<.004)
                    albedo-=.16*np.exp(-((d-.006)*800)**2)
            # Drawn service flange, countersunk hex sockets and rubbed lip.
            for offset in (.011,.489):
                u=abs((x-offset+.25)%.5-.25)
                v=abs((y-offset+.5)%1-.5)
                line=np.minimum(u,v)
                value-=.00072*cut((.002-line)*670)
                albedo+=.055*np.exp(-((line-.0025)*840)**2)
            for a in (.024,.476,.524,.976):
                for b in (.025,.975):
                    u=abs(x-a)
                    v=abs(y-b)
                    hexagon=np.maximum(u,.5*u+.866*v)
                    albedo-=.19*cut((.0036-hexagon)*1350)
                    value-=.0011*cut((.0036-hexagon)*1350)
            # Brushed press lines, edge roll and staggered inspection dimples.
            roll=abs(seam-.016)
            albedo+=.009*grain(980,4)+.013*brush+.045*np.exp(-roll*620)
            value+=.00044*cut((.002-roll)*680)
            u=abs((x+.25)%.5-.25)
            slot=np.hypot(np.maximum(abs((y+.0625)%.125-.0625)-.003,0),u-.012)
            albedo-=.165*cut((.003-slot)*940)
            value-=.0006*cut((.003-slot)*940)
            # Wiped returns on the pressed borders with a burnished outer arris.
            land=abs(seam-.009)
            albedo+=.05*np.exp(-land*860)+.004*grain(8,1000)
            value+=.00028*cut((.0019-land)*710)
        if name=='plate':
            # Brushed stainless access plates with paired rolled butt joints,
            # interrupted edge polish and recessed slotted fasteners.
            seam=np.minimum(abs((x+.25)%.5-.25),abs((y+.5)%1-.5))
            albedo-=.27*cut((.003-seam)*450)
            albedo+=(.092+.022*haze)*np.exp(-((seam-.006)*490)**2)
            value-=.00165*cut((.004-seam)*380)
            for a in (.026,.474,.526,.974):
                for b in (.028,.972):
                    d=np.hypot(x-a,y-b)
                    value+=.001*cut((.008-d)*700)-.0017*(d<.005)*(abs(x-a+y-b)<.002)
                    albedo-=.25*np.exp(-((d-.009)*550)**2)+.22*(d<.005)*(abs(x-a+y-b)<.002)
            value+=.000066*brush
            albedo+=.02*brush+.06
            # Paired embossed lozenges on 40 mm centres. The half-course
            # alternates direction, leaving a service margin beside each seam.
            row=np.floor(y*50)
            u=(x*25+.5*(row%2))%1-.5
            v=(y*50)%1-.5
            tooth=abs(u-.23*(1-2*(row%2))*v)*5+abs(v)*2.55
            relief=cut((1-tooth)*2)*cut((seam-.021)*240)
            value+=.0018*relief
            albedo+=.10*relief-.055*cut((1.3-tooth)*4)*(1-relief)

            for k in range(55):
                a,b=rng.random(2)
                cutline=cut(1-abs((y-b+.034*(x-a)+.5)%1-.5)*640)*cut(1-abs(x-a)*9)
                value-=.00016*cutline
                albedo+=.095*cutline
        if name=='lens':
            # A metric 3.56 x 1.90 m illuminated tread below a separate
            # 1 x .46 m repeating chamber insert in the upper quarter.
            u=(x-.5)*3.56+.90
            v=((y-.025)/.69-.5)*1.9
            wash=np.zeros_like(u)
            holes=np.zeros_like(u)
            wells=np.zeros_like(u)
            for cy,spans in DECK:
                for col,(start,end) in enumerate(spans):
                    cx=(start+end)/2
                    width=end-start
                    across=(u-cx)/width
                    long=v-cy+.068*math.exp(-(cy/.35)**2)-(.056 if cy>.6 and col>1 else 0)
                    # Each cassette has its own pressed pitch and a stepped blank
                    # at its plug end. The centre course is wired in two banks.
                    pitch=.043 if cy<-.2 else .0445
                    # Column offset and switch-box notch measured in the
                    # projected grid. The near bank ends in the outer seam.
                    step=(long-.004*(col-1))/pitch
                    row=np.floor(step)
                    columns=round(width/.056)
                    across_slot=across*columns+.5*(row%2)
                    # Two staggered sub-arrays. A shadow land splits the
                    # service row where a terminal block takes two places.
                    phase=(col+2*int(cy<0))%4
                    along_edge=across+.038*(row%2)
                    notch=(row==phase-2)&(along_edge<-.23)
                    tab=(row>=1)&(row<3)&(along_edge>.34)
                    du=(across_slot%1-.5)
                    dv=step-row-.5
                    dist=np.hypot(du*1.52,np.maximum(0,abs(dv)-.211))
                    active=(abs(across_slot-du)<columns/2)&(abs(row+.5)<4)
                    if col in (1,3):
                        # Diagonal breaks on the termination strips.
                        active &= (abs(across+.34*long) < .46) | (row%3!=0)
                    active &= ~(notch | tab)
                    if abs(cy)<.2:
                        active &= row!=-1
                    if col==3:
                        active &= (across<.39)|(row%2==0)
                    # A steel blank retains its dark rubber insert after the
                    # last illuminated column of each cassette.
                    end_column=columns/2+.5
                    terminal=(abs(across_slot-du-end_column)<.01)&(row%2==0)&(abs(row+.5)<4)
                    wells=np.maximum(wells,terminal*cut((.336-dist)*19))
                    wells=np.maximum(wells,active*cut((.353-dist)*17))
                    holes=np.maximum(holes,active*cut((.3-dist)*22))
                    wash+=np.exp(-((across/.69)**2+(long/.33)**2))
            # Brushed receiver, reflected bay light and the cyan kick at the sill.
            teal=.46*wash+.63*np.exp(-((v-.907)/.119)**2-((u-1.54)/1.04)**2)
            silver=np.exp(-((v+.572)/.243)**2-((u-.633)/1.232)**2)
            grain_line=.012*brush+.008*haze
            rgb=np.stack([.022+.009*teal+.207*silver+grain_line,
                          .082+.114*teal+.193*silver+grain_line,
                          .099+.133*teal+.115*silver+grain_line],2)
            reflection=np.exp(-((u-1.748)/.226)**2-((v-.05)/.59)**2)
            rim=np.exp(-((v-.925)/.065)**2-((u-1.1)/1.32)**2)
            rgb+=(reflection+.82*rim)[:,:,None]*np.array([.014,.164,.154])
            # Reflected uprights across the brushed steel.
            blade=np.exp(-((v+.568)/.245)**2)
            glints=sum(np.exp(-((u-t)/.054)**2) for t in (.248,.312,.636,.794,.947,1.243,1.361))
            rgb+=(blade*glints)[:,:,None]*np.array([.117,.106,.096])
            # A long cyan reflection at the foot of the vertical wall lamp,
            # with a narrow hot core and brushed halo beyond its centre.
            foot=np.exp(-((u-1.701)/.219)**2-((v-.114)/.832)**2)
            rgb+=foot[:,:,None]*np.array([.057,.182,.156])
            # A turned end ring catches the reflection along one side
            # of each terminal pocket, including the unused positions.
            lip=np.maximum(0,np.roll(wells,2,axis=1)-wells)
            rgb+=lip[:,:,None]*np.array([.115,.145,.141])
            # Teal grazing reflections persist under game lighting. Keep the
            # far course silvery and the narrow annuli around the wells dark.
            spill=.12+.72*np.exp(-((v-.63)/.46)**2)
            streak=.013*brush+.014*haze
            rgb+=spill[:,:,None]*np.array([.002,.081,.089])
            rgb+=streak[:,:,None]*np.array([.46,.91,1.])
            rgb*=1-.84*wells[:,:,None]
            rgb+=holes[:,:,None]*np.array([1,1,1])
            value-=.0032*wells
            # Preserve the higher frequency of the through-lock rows.
            pitch=(y-.75)*4
            q=(x-.75)*67.79661
            d=np.hypot((q%1-.5)*1.25,((pitch*8+.5*(np.floor(q)%2))%1-.5)*.86)
            zone=(y>.75)&(y<.989)&(x>.5)
            rgb[zone]=(.041+.955*cut((.365-d[zone])*32))[:,None]*np.array([.86,.98,1])
            # Backlit cabinet diffusers share the top course of the lamp atlas.
            # Recess shadows, two longitudinal channels and a shaded boot tray.
            bay=(y>.735)&(x<.5)
            across=(x-.25)/.465
            height=(y-.755)/.224
            edge=np.abs(across)
            flux=.68+.34*height+.24*np.exp(-((edge-.28)/.14)**2)
            flux*=1-.225*np.exp(-height.clip(0)/.24)-.38*cut((edge-.39)*10)
            flux*=1-.32*np.exp(-((edge-.445)/.006)**2)
            rgb[bay]=flux[bay,None]*np.array([.95,1.,.90])
            value[zone]-=.003*cut((.355-d[zone])*14)
        size=1/1024
        dx,dy=[(np.roll(value,1,a)-np.roll(value,-1,a))/(2*size) for a in (1,0)]
        normal=np.stack([dx,dy,np.ones_like(x)],2)
        shade=sum(np.maximum(0,np.roll(value,k,a)-value)/abs(k) for k in (-7,-2,2,7) for a in (0,1))
        color=albedo*np.exp(-shade*170)
        save(name+'-color',rgb if name=='lens' else color[:,:,None]*np.array([.83,.96,1.]))
        save(name+'-normal',.5+.5*normal/np.linalg.norm(normal,axis=2,keepdims=True))

# Compact block alphabet for the engraved legends and pressure display.
glyphs=dict(zip("ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-/%.:",
"699f999 e99e99e 7888887 e99999e f88e88f f88e888 788b997 999f999 e44444e 1111196 9ac8ca9 888888f 9ff9999 9ddbb99 6999996 e99e888 69999b7 e99ea99 788611e f444444 9999996 9999966 9999ff9 9966699 9964444 f12448f 6999996 4c4444e e11248f e11611e 999f111 f88e11e 688e996 f112244 6996996 6997116 000f000 1122448 9912449 0000066 0600060".split()))

markings=['MCRN TACHI','CORVETTE CLASS','O2','MACHINE SHOP','ACCESS',
          '36-A','MCRN','TACHI','C3','LOCKED','STORES - SEALED']
glyphs[' ']='0000000'
def graphic():
    # Drawn in Blender from the controls and readings of 18. Bottom-to-top scanlines.
    pic=np.zeros((1024,512,3),'f')
    base=(.05,.174,.241)
    white=(.76,1,1)
    pink=(.82,.462,.648)
    dim=(.572,.244,.411)
    lime=(.68,.84,.56)
    def fill(x,y,w,h,c):
        pic[1024-y-h:1024-y,x:x+w]=c
    def outline(x,y,w,h,c,d=3):
        fill(x,y,w,h,c)
        fill(x+d,y+d,w-d*2,h-d*2,base)
    def printat(t,x,y,n,c=white):
        for j,ch in enumerate(t):
            for i,row in enumerate(glyphs.get(ch,'')):
                for k in range(4):
                    if int(row,16)&(8>>k):
                        fill(int(x+(j*5+k-len(t)*2.5)*n),int(y+i*n),math.ceil(n),math.ceil(n),c)
    fill(0,0,512,1024,base)
    for v,word in [(91,'INNER'),(766,'OUTER')]:
        printat('AIRLOCK '+word+' DOORS',256,v,3.44)
        for i,t in enumerate(['OPEN','CLOSE']):
            x=35+i*292
            outline(x,v+39,140,136,pink)
            fill(x+3,v+42,134,130,dim)
            printat(t,x+70,v+89,4.4)
            for dy in (55,152): fill(x+49,v+dy,42,2,white)
            for j in range(6):
                fill(17+i*461+abs(j-3)*3,v+30+j*25,5,26,pink)
            if i:fill(492,v+36,7,166,(.096,.48,.62))
        for j in range(9):
            a,b=188+47*(j%3),v+39+47*(j//3)
            outline(a,b,39,41,lime,2)
            if j%2:fill(a+1,b+1,37,39,pink)
            printat('R'+str(j+1),a+20,b+15,1.8)
    printat('AIRLOCK INNER DOORS STATUS',249,291,2.78)
    outline(79,330,409,129,lime,4)
    fill(87,338,393,113,pink)
    printat('LOCKED',292,367,5.95)
    for y,label,result,f in [(493,'OXYGEN/CO2','0.8 ATMOSPHERE',.8),(618,'PRESSURE','0.85% EQUALIZED',.92)]:
        printat(label,90,y,2.2,lime)
        fill(30,y+22,450,3,pink)
        fill(30,y+18,183,4,lime)
        fill(209,y+10,4,11,white)
        printat('01' if y<510 else '02',464,y,2.1,lime)
        for j in range(64):fill(30+j*7,y+28,2,4+5*(j%5==0),lime)
        outline(30,y+47,450,65,pink)
        fill(35,y+51,int(440*f),57,dim)
        printat(result,261,y+67,3.27)
    # Shift the outer bank inside the bezel. Keep the outer keys intact.
    bank=pic[42:260].copy()
    pic[42:260]=base
    pic[42:260,64:512]=bank[:,8+np.arange(448)*492//448]

    # Fine optically bonded protective film, lit by the LCD backplane.
    yy,xx=np.mgrid[:1024,:512]
    pic+=np.exp(-((xx-85)/300)**2-((yy-85)/200)**2)[:,:,None]*np.array([.006,.071,.072])
    # The passive half shares storage with the LCD, but has its own
    # non-emitting material. Each boss is a 24-sided turned part with
    # machined grooves, recessed lock ring and radial grit on its face.
    pic=np.pad(pic,((0,0),(0,512),(0,0)))
    y,x=np.mgrid[:240,:240]-.5
    x=(x-119)/116
    y=(119-y)/116
    r=np.hypot(x,y)
    for j in range(4):
        center=.07 if j!=1 else .69
        a=np.where(r<.46,center,np.where(r<.61,.42,.24))
        if j==2:a=np.where(r<.49,.125,.48)
        if j==3:a=np.where(r<.56,.48,.21)
        for k in (.39,.455,.61,.81,.965):
            a+=.18*np.exp(-((r-k-.016)*65)**2)-.22*np.exp(-((r-k)*72)**2)
        a+=.019*np.cos(164*r)+.068*y
        for k in range(6):
            u=x-.715*cos(k*pi/3)
            v=y-.715*sin(k*pi/3)
            a[np.hypot(u,v)<.063]=.085
            a[np.hypot(u,v)<.034]=.52
        if j==3:a[(abs(y)<.062)&(abs(x)<.46)]=.04
        a=np.where(r>.98,.126,a)
        rgb=a[:,:,None]*np.array([.82,.96,1.])
        if j==1:rgb[r<.46]=[.74,.082,.107]
        u,v=520+j%2*250,8+j//2*250
        pic[v:v+240,u:u+240]=rgb
    for i,word in enumerate(markings):
        y=12+i*44
        fill(518,y,499,42,(.091,.125,.157))
        ink=(.88,.93,.95) if word in ('STORES - SEALED','MACHINE SHOP','ACCESS','LOCKED') else (.57,.74,.79)
        printat(word,766,y+5,min(4.5,95/len(word)),ink)
    save('status',pic)

if 'display' in args and 'maps' not in args:
    graphic()

if 'maps' in args:
    tiles()
    if 'lens' not in args and 'metal' not in args:graphic()
    print('tiles saved')
    sys.exit(0)

colors=dict(fitting_map='ffffff',panel_map='516778',plate_map='92cfd4',steel='899fa5',gun='3b5161',edge='627887',
    black='090f19',gap='101c28',rubber='16212a',shell='293741',armor='344659',trim='4d6273',
    locker_glazing='305863',glass='061220',chrome='93acb2',ivory='677989',red='ae3042',yellow='e7b43e',gold='959145',
    paper='adcbd2',tape='626d48',wine='8b102e',moss='393f30',blue='15314a',
    lamp_bay='effff9',lamp_strip='d6f5ff',lamp_deck='dbfaff',lamp_red='fa123f',lamp_pin='2cdeff',
    screen_status='ffffff',screen_pad='e03764',screen_ink='98eafb',screen_green='a8e272')
def lin(rgb):
    return tuple((int(rgb[k:k+2],16)/255)**2.2 for k in (0,2,4))
paints={k:(lin(t),.41,.28) for k,t in colors.items()}
for k in ['lamp_deck','screen_status']:paints[k]=((1,1,1),.49,.31)
for k in ['chrome','steel','glass','armor','shell']:
    paints[k]=(paints[k][0],{'glass':.135,'chrome':.19,'armor':.3}.get(k,.34),.72)
model=kit.Model('lockers',paints,dict(rays=16,reach=.32,floor=0))
for k in ['lockers','door_outer','door_outer_R','door_inner','door_inner_R','screen_status','screen_keypad','screen_gangway','screen_access']+['suit_'+str(i) for i in range(1,6)]:
    model.node(k)
for k in ['floor_hatch','screen_suits']+['pane_'+str(i) for i in range(1,6)]:
    model.node(k)
for k,m in model.mats.items():
    t=m.node_tree
    bs=t.nodes.get('Principled BSDF')
    if k=='locker_glazing':
        bs.inputs['Alpha'].default_value=.063
        bs.inputs['Roughness'].default_value=.19
        m.surface_render_method='BLENDED'
        m.use_backface_culling=True
    if k.startswith(('lamp','screen')):
        bs.inputs['Emission Color'].default_value=(*lin(colors[k]),1)
        bs.inputs['Emission Strength'].default_value=dict(screen_pad=.48,screen_green=.75,lamp_strip=3.02,lamp_deck=6.9,lamp_bay=1.06,screen_status=8.7).get(k,1.7)
    # The gunmetal swatch uses the pressed stock relief at reduced strength.
    if k=='gun':
        n=t.nodes.new('ShaderNodeTexImage')
        n.image=bpy.data.images.load(os.path.join(HERE,'lockers-panel-normal.jpg'),check_existing=True)
        n.image.colorspace_settings.name='Non-Color'
        relief=t.nodes.new('ShaderNodeNormalMap')
        relief.inputs['Strength'].default_value=.48
        t.links.new(n.outputs[0],relief.inputs['Color'])
        t.links.new(relief.outputs[0],bs.inputs['Normal'])
    if k in ('plate_map','panel_map','lamp_deck','lamp_bay','screen_status','fitting_map'):
        name={'fitting_map':'status','plate_map':'plate','panel_map':'panel','lamp_bay':'lens','lamp_deck':'lens','screen_status':'status'}[k]
        def tex(suffix):
            n=t.nodes.new('ShaderNodeTexImage')
            n.image=bpy.data.images.load(os.path.join(HERE,'lockers-'+name+suffix+'.jpg'), check_existing=True)
            return n
        img=tex('' if name=='status' else '-color')
        t.links.new(img.outputs[0],bs.inputs['Base Color'])
        if k!='fitting_map' and name in ('status','lens'):t.links.new(img.outputs[0],bs.inputs['Emission Color'])
        if name!='status' and k!='lamp_bay':
            relief=tex('-normal')
            relief.image.colorspace_settings.name='Non-Color'
            nm=t.nodes.new('ShaderNodeNormalMap')
            t.links.new(relief.outputs[0],nm.inputs['Color'])
            t.links.new(nm.outputs[0],bs.inputs['Normal'])


# All joinery is drawn face-on (+z out), then carried to the relevant wall.
from contextlib import contextmanager
from collections import defaultdict
at=Matrix.Identity(4)
node='lockers'
pieces=defaultdict(list)

@contextmanager
def local(p=(0,0,0),angle=0,part=None,axis='Y'):
    global at,node
    old=at,node
    at=at @ Matrix.Translation(p) @ Matrix.Rotation(radians(angle),4,axis)
    node=part or node
    yield
    at,node=old

def add(m,b):
    b.transform(at)
    pieces[node,m].append(b)

solids=defaultdict(list)
def box(m,x,y,z,w,h,d,b=0):
    # Fold the long edges of small extruded grips. The ends seat
    # against their shoes and need no compound corner bevel there.
    if b and node.startswith('suit_'):
        # Pressed armour with clipped corners and a flat mounting back.
        points=octo(x,y,w,h,b)
        cover=kit.extrude(points,d,0,'xy',(0,0,z))
        if z>0 or abs(x)<.01 and z<-.1:
            for f in list(cover.faces):
                if len(f.verts)>4 and (f.calc_center_median().z-z)*z<0:
                    cover.faces.remove(f)
        add(m,cover)
        return
    # Small sockets below the grip are folded flat.
    if b and max(w,h,d)<=.071 and b<=.003:
        b=0
    if b and h>w*1.3 and h>d*1.3:
        body=kit.extrude(octo(0,0,w,d,b),h,0,'xz',(x,y,z))
    elif b and w>h*1.3 and w>d*1.3:
        body=kit.extrude(octo(0,0,d,h,b),w,0,'zy',(x,y,z))
    elif b and d>h*1.3 and d>w*1.3:
        body=kit.extrude(octo(0,0,w,h,b),d,0,'xy',(x,y,z))
    else:
        # Short castings have a folded perimeter on their broad face.
        # Only the exposed profile needs the full clipped corners.
        if b and d<=min(w,h):
            body=kit.extrude(octo(0,0,w,h,b),d,0,'xy',(x,y,z))
        elif b and h<=min(w,d):
            body=kit.extrude(octo(0,0,w,d,b),h,0,'xz',(x,y,z))
        else:
            body=kit.box(w,h,d,(x,y,z),b)
    add(m,body)
    if not b and all(max(abs(v) for v in col)>.99999 for col in at.to_3x3().col):
        solids[node].append(body)

def buried_faces():
    # Internal walls of joined square stock. Require strict containment
    # of every corner in a single solid on the same moving part.
    for part,blocks in solids.items():
        bounds=np.array([[v.co[:] for v in bm.verts] for bm in blocks])
        low,high=bounds.min(1),bounds.max(1)
        for i,bm in enumerate(blocks):
            candidates=np.flatnonzero(((low<high[i]) & (high>low[i])).all(1))
            for j in candidates:
                if j==i:continue
                for f in list(bm.faces):
                    if all(all(low[j,k]+.0002<v.co[k]<high[j,k]-.0002 for k in range(3)) for v in f.verts):
                        bm.faces.remove(f)
        # Cull trim which is fully bedded into square stock, even when the
        # trim itself is sloped, tubular or has an eased perimeter.
        stock=set(blocks)
        for (owner,paint),group in pieces.items():
            if owner!=part or paint=='fitting_map':continue
            for body in group:
                if body in stock or not body.verts:continue
                pos=np.array([v.co[:] for v in body.verts])
                ids=np.flatnonzero(((low<pos.max(0)) & (high>pos.min(0))).all(1))
                if not len(ids):continue
                body.verts.index_update()
                for j in ids:
                    inside=((pos>low[j]+.0001)&(pos<high[j]-.0001)).all(1)
                    if inside.sum()>=3:
                        for face in list(body.faces):
                            if all(inside[v.index] for v in face.verts):body.faces.remove(face)


# UVs on details survive the kit's metre projection via part-local keys.
stamps={}
def stamp(points,uvs):
    bm=bmesh.new()
    face=bm.faces.new([bm.verts.new(p) for p in points])
    add('fitting_map',bm)
    for v,uv in zip(face.verts,uvs):
        stamps[node,*[round(a,4) for a in v.co]]=uv

def dial(x,y,z,r,style=0):
    # A proud collar needs a clipped inlay. Leave stamped screws and
    # square recesses on the backing sheet.
    if r>=.065 and (style!=3 or .08<r<.082):
        # Form four quadrants with a shared centre. A single large
        # convex ngon creates long thin triangles across the stamped UVs.
        for j in range(4):
            sector=[(0,0)]+[(cos(i*pi/12),sin(i*pi/12)) for i in range(6*j,6*j+7)]
            stamp([(x+r*u,y+r*v,z) for u,v in sector],
                  [(640+250*(style%2)+116*u,128+250*(style//2)+116*v) for u,v in sector])
        return
    loop=[(-1,-1),(1,-1),(1,1),(-1,1)]
    stamp([(x+r*u,y+r*v,z) for u,v in loop],
          [(640+250*(style%2)+116*u,128+250*(style//2)+116*v) for u,v in loop])

def pin(m,x,y,z,r,l,axis='z',n=24,open_ends=False):
    # Flush screw heads are stamped into the backing plate.
    if axis=='z' and r<=.018:
        dial(x,y,z+l*.5,r,3)
        return
    # Turned hardware uses at least 24 sides around its shaft.
    if axis=='z' and l<.018 and not m.startswith('lamp'):
        dial(x,y,z+l/2,r,3 if r<.04 else 0)
        return
    bm=kit.cylinder(r,l,(x,y,z),axis,max(n,24),0)
    # The kit's zero-width bevel produces three coincident edge loops.
    bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.00001)
    bmesh.ops.dissolve_limit(bm,angle_limit=.0001,verts=bm.verts[:],edges=bm.edges[:])
    if node=='lockers' and axis=='z':
        for f in list(bm.faces):
            if len(f.verts)>4 and f.calc_center_median().z<z:bm.faces.remove(f)
    if open_ends or (node.startswith('suit_') and axis=='y'):
        for f in list(bm.faces):
            if len(f.verts)>4:bm.faces.remove(f)
    add(m,bm)

def path(m,pts,r,n=6,k=1):
    # The oxygen feed is turned hose. The narrow visor and breast bead
    # use an angular pressed section with a flat seat against the armour.
    body=kit.tube(pts,r,24 if m in ('chrome','rubber') else n,k)
    if node.startswith('suit_') or m=='chrome':
        for face in list(body.faces):
            if len(face.verts)>4:body.faces.remove(face)
    add(m,body)

def bar(m,a,b,w,h=None):
    p,q=Vector(a),Vector(b)
    bm=kit.box(w,h or w,(q-p).length,(0,0,0),0)
    if node.startswith('suit_'):
        # Conceal the ends of the connecting strips under the captured returns.
        if m in ('armor','gun','chrome','edge') and min(a[1],b[1])>1.75:
            for face in list(bm.faces):
                face.normal_update()
                if abs(face.normal.z)>.999:bm.faces.remove(face)
        # Strapping cut square where it beds into the mounting blocks.
        for face in list(bm.faces):
            face.normal_update()
            if face.normal.y<-.99 and w>=.04:bm.faces.remove(face)
    bm.transform(Matrix.Translation((p+q)*.5) @ (q-p).to_track_quat('Z','Y').to_matrix().to_4x4())
    add(m,bm)

def poly(m,pts,z,t=0,bevel=0):
    if t:
        add(m,kit.extrude(pts,t,bevel,'xy',(0,0,z)))
    else:
        mesh=bmesh.new()
        f=mesh.faces.new([mesh.verts.new((x,y,z)) for x,y in pts])
        f.normal_update()
        if f.normal.z<0:f.normal_flip()
        add(m,mesh)

def rect(m,x,y,z,w,h):
    poly(m,[(x-w/2,y-h/2),(x+w/2,y-h/2),(x+w/2,y+h/2),(x-w/2,y+h/2)],z)

def octo(x,y,w,h,r):
    a,b=x-w/2,x+w/2
    u,v=y-h/2,y+h/2
    return [(a+r,u),(b-r,u),(b,u+r),(b,v-r),(b-r,v),(a+r,v),(a,v-r),(a,u+r)]

def ring(m,pts,z,d,w):
    # Mitred opening, positive w cuts inwards, depth goes behind the lip.
    p=list(map(Vector,pts))
    if sum(a.x*b.y-a.y*b.x for a,b in zip(p,p[1:]+p[:1]))<0:p.reverse()
    inner=[]
    for i,b in enumerate(p):
        l=(b-p[i-1]).normalized()
        r=(p[(i+1)%len(p)]-b).normalized()
        inner.append(b+Vector((-l.y-r.y,l.x+r.x))*(w/max(.16,1+l.dot(r))))
    bm=bmesh.new()
    rings=[[bm.verts.new((*q,h)) for q in loop] for loop,h in [(p,z-d),(p,z),(inner,z),(inner,z-d)]]
    for low,high in zip(rings,rings[1:]+rings[:1]):
        if d==0 and low is not rings[1]:continue
        for i in range(len(p)):bm.faces.new((low[i-1],low[i],high[i],high[i-1]))
    add(m,bm)

def label(t,x,y,z,h,m='paper',stretch=1):
    if m!='screen_ink':
        row=markings.index(t)
        a,b=h*len(t)*stretch*2.5/7,h/2
        y0=1024-12-row*44-5
        ink=min(4.5,95/len(t))
        c=len(t)*ink*2.5
        stamp([(x-a,y-b,z),(x+a,y-b,z),(x+a,y+b,z),(x-a,y+b,z)],
              [(766-c,y0-7*ink),(766+c,y0-7*ink),(766+c,y0),(766-c,y0)])
        return
    # Merge matching scanline runs into solid strokes on the painted surface.
    s=h/7
    for j,ch in enumerate(t):
        runs={}
        for i,row in enumerate(glyphs.get(ch,'')):
            bits=f'{int(row,16):04b}0'
            start=0
            for k,c in enumerate(bits):
                if c=='0':
                    if k>start:
                        bands=runs.setdefault((start,k),[])
                        if bands and bands[-1][1]==i-1:bands[-1][1]=i
                        else:bands.append([i,i])
                    start=k+1
        for (a,b),bands in runs.items():
            u=x+(j*5+(a+b)/2-len(t)*2.5+.5)*s*stretch
            for first,last in bands:
                rect(m,u,y+(3-(first+last)/2)*s,z,(b-a)*s*stretch,(last-first+1)*s)

def pad(x,y,z,w,h,d=.03,r=.04,m='panel_map',border='gun'):
    a=octo(x,y,w,h,r)
    poly(m,a,z+d/2)
    bm=bmesh.new()
    f=[bm.verts.new((*v,z+d/2)) for v in a]
    b=[bm.verts.new((*v,z-d/2)) for v in a]
    for i in range(len(a)):bm.faces.new((b[i-1],b[i],f[i],f[i-1]))
    add(m,bm)
    ring(border,a,z+d/2+.0007,0,min(.023,r*.55))

def keypad(x,y,z,n):
    box('black',x,y,z-.012,.161,.31,.077,.009)
    # Recessed cassette with captive corners behind the touch layer.
    box('edge',x,y,z-.056,.181,.332,.051,.006)
    for s in (-1,1):
        box('edge',x+s*.073,y,z+.026,.009,.295,.008,.002)
    with local((x,y,z+.028),part=n):
        rect('wine',0,0,0,.135,.27)
        for j in range(6):
            for i in range(3):
                rect('screen_pad' if j<5 else 'screen_ink',.037*(i-1),.105-.043*j,.001,.027,.029 if j!=4 else .008)
        rect('screen_ink',0,.104,.002,.053,.006)

def floor_lights(x,z,w,d,ys):
    # Flush steel plates, seams and paired rows of recessed lamp lenses.
    box('plate_map',x,-.022,z,w,.038,d)
    with local((x,.001,z),-90,axis='X'):
        if w>3:
            # Run the same brushed substrate through the spaces between
            # lights. Each removable half plate has a continuous falloff.
            for b in (.633,0,-.633):
                rect('gun',0,b,.002,w-.004,.633)
                for u in (-w/4,w/4):
                    rect('lamp_deck',u,b,.003,w/2-.007,.626)
            return
        groups=2
        pitch=(w-.36)/groups
        for b in ys:
            for i in range(groups):
                u=pitch*(i-(groups-1)*.5)
                width=pitch-.039
                rect('gun',u,b,.002,pitch-.006,.613)
                rect('plate_map',u,b,.003,pitch-.015,.604)
                for j in (-1,1):
                    for sign in (-1,1):
                        cx=u+sign*width*.251
                        y=b+j*.166
                        loop=octo(cx,y,width*.476,.228,.018)
                        ring('edge',loop,.004,0,.008)
                        poly('lamp_deck',[(cx+(x-cx)*.975,y+(v-y)*.91) for x,v in loop],.0045)

def arch(z,w,h,lo,hi,r,th,depth,paint='steel',strip=None):
    for s in (-1,1):
        p=[(s*(w-lo),0,z),(s*w,lo,z),(s*w,h-hi,z),(s*(w-hi),h,z),(0,h,z)]
        for i,(a,b) in enumerate(zip(p,p[1:])):
            bar(paint,a,b,th,depth)
            if z<0 and i in (0,2):
                for d in (-1,1):
                    pts=[(v[0]+d*s*th*.284,v[1]+(1 if i==2 else -1)*d*th*.284,z-depth*.51) for v in (a,b)]
                    bar('edge' if d>0 else 'black',*pts,.012,.012)
            if strip and i!=3:
                bar(strip,(a[0],a[1],z+depth*.51),(b[0],b[1],z+depth*.51),r,.009)
        if z<0 or z>2:
            dial(s*(w-hi*.25),h-hi*.68,z+depth/2+.002,.084)

def plate_group(side):
    # Rear-mounted articulated arms, removable helmet, sealed boots, ribbed bellows.
    def skin(m,sections,n=6,power=2.5):
        rings=[]
        for y,x,depth,w,h in sections:
            rings.append(dict(y=y,rx=w,rz=h,cx=x,cz=depth,n=2.5 if y==.24 else power))
        # The outer rings of the articulated joints are turned on 24 stations.
        n=max(n,24 if abs(sections[0][1])>.20 else 16)
        bm=kit.loft(rings,n)
        # End caps buried within the adjacent part.
        if sections[-1][0]==1.676:
            for f in list(bm.faces):
                if len(f.verts)==n and f.calc_center_median().y>1.675:bm.faces.remove(f)
            # Radiused crown landing on the top of the sleeve.
            crown=bm.verts.new((sections[-1][1],1.692,.012))
            for edge in list(bm.edges):
                if min(v.co.y for v in edge.verts)>1.675:
                    v,w=edge.link_loops[0].vert,edge.link_loops[0].link_loop_next.vert
                    bm.faces.new((w,v,crown))
        if sections[0][0]==.101:
            # The single tread-to-boot boundary is shared. Close the sole only.
            for f in list(bm.faces):
                if len(f.verts)==n and f.calc_center_median().y>.12:bm.faces.remove(f)
        if sections[0][0]>.12:
            for face in list(bm.faces):
                if len(face.verts)!=n:continue
                # Keep the crown, palm tips, and the underside of the pelvis.
                h=face.calc_center_median().y
                if min(abs(h-cap) for cap in (2.051,.906,.97))>.0001:
                    bm.faces.remove(face)
        # Only the outward half of the applied abdominal and breast
        # pressings sits above the undersuit. Let their ends return into it.
        if .0<sections[0][2] and sections[0][1]==0 and 1.18<sections[0][0]<1.65:
            for f in list(bm.faces):
                f.normal_update()
                if f.normal.z < -.01:bm.faces.remove(f)
        # The backing of each applied pressing is buried under the shell.
        # Preserve its two return flanges, but omit the inside of the pressing.
        if sections[0][1]==0 and sections[0][2]>0 and (sections[0][0]<1.7 or sections[0][0]==1.757):
            for f in list(bm.faces):
                if all(v.co.z<.088 for v in f.verts):bm.faces.remove(f)
        add(m,bm)
    def shield(m,centre,radii):
        # Three spun stations normal to the knee; the perimeter passes
        # under the flexible fabric so the rolled edge has no open back.
        with local(centre,90,axis='X'):
            w,h,d=radii
            cap=kit.loft([dict(y=d*t,rx=w*f,rz=h*f) for t,f in
                          ((-.34,.92),(.26,1),(.82,.66))],24,False)
            point=cap.verts.new((0,d,0))
            for edge in list(cap.edges):
                if min(v.co.y for v in edge.verts)>.8*d:
                    cap.faces.new((edge.verts[1],edge.verts[0],point))
            bmesh.ops.recalc_face_normals(cap,faces=cap.faces[:])
            if max(cap.faces,key=lambda f:f.calc_center_median().y).normal.y<0:
                bmesh.ops.reverse_faces(cap,faces=cap.faces[:])
            add(m,cap)
    skin('rubber',[(.97,0,0,.095,.09),(1.06,0,0,.167,.117),(1.16,0,0,.142,.102),
                   (1.50,0,0,.204,.142),(1.62,0,0,.211,.11),(1.70,0,0,.10,.092)],10)
    skin('armor',[(1.12,0,0,.167,.112),(1.165,0,0,.168,.12),(1.19,0,0,.144,.117)],8)
    for j in range(2):
        skin('shell',[(1.19+j*.078,0,.089,.127,.04),(1.235+j*.078,0,.081,.145,.058),(1.25+j*.078,0,.075,.133,.053)],6)
    skin('armor',[(1.34,0,.065,.124,.083),(1.48,0,.058,.181,.119),(1.585,0,.05,.192,.102),(1.647,0,.041,.119,.087)],10,3.4)
    box('gun',0,1.496,.169,.132,.137,.034,.008)
    # Flush gas socket with a recessed valve in the chest plate.
    dial(0,1.497,.1866,.035,2)
    for side_x in (-1,1):
        for level in (1.536,1.558,1.58):
            rect('steel',side_x*.086,level,.159,.031,.009)
    box('shell',0,1.424,-.152,.34,.46,.15,.009)
    for i in (-1,1):
        x=i*.099
        # Thighs, knee bells, calves, gaiters and flared tread
        # Common boundary rings along each material change avoid the
        # overlapping second leg inside the shin, knee and thigh shells.
        shin=(.24,x,.013,.07,.092)
        knee=(.516,x,.031,.069,.092)
        thigh=(.666,x,.023,.079,.097)
        hip=(.94,x,0,.108,.128)
        skin('shell',[shin,(.427,x,.004,.082,.101),knee])
        skin('armor',[knee,(.594,x,.048,.078,.09),thigh])
        skin('shell',[thigh,(.84,x,.018,.101,.116),hip])
        skin('rubber',[hip,(1.062,x,0,.071,.094)])
        skin('rubber',[(.131,x,.065,.088,.155),(.186,x,.03,.075,.125),shin],16,3.2)
        skin('armor',[(.101,x,.065,.087,.154),(.131,x,.065,.088,.155)],16,3.2)
        # Matched pressings over the outer thigh. Darts return under
        # the fabric at each end. The inboard rail follows the flex seam.
        with local((x,0,0),i*39):
            panel=kit.extrude(octo(0,.796,.111,.203,.022),.043,0,'xy',(0,0,.108))
            for face in list(panel.faces):
                if face.calc_center_median().z<.088:panel.faces.remove(face)
            add('armor',panel)
            rect('gap',i*.035,.795,.130,.005,.148)
            rect('steel',i*.027,.814,.130,.006,.092)
            rect('steel',-i*.004,.872,.130,.042,.008)
        with local((x,0,0),-i*4):
            box('gun',0,.788,.123,.101,.128,.05,.013)
            rect('rubber',0,.812,.1486,.089,.009)
            poly('trim',[(-.045,.85),(-.045,.827),(-.022,.811),(.034,.811),
                         (.045,.822),(.045,.85)],.15,.004)
            rect('steel',0,.83,.1525,.025,.009)
            rect('gap',0,.749,.1485,.077,.006)
            rect('steel',0,.757,.1485,.057,.004)
        # Angular retainers pressed over the calf and hip plates.
        for y,z in ((.222,.096),(.471,.102),(1.134,.117)):
            rect('gun',x,y,z,.104,.023)
        # Jointed sleeves: slightly different glove positions per bay.
        hand=i*(.251+.005*side)
        elbow=i*.275
        cuff=(.997,hand,.041,.064,.071)
        wrist=(1.045,hand,.041,.065,.071)
        joint=(1.215,elbow,.01,.066,.071)
        # Recessed palm web and five pressed leather stalls.
        # Flat gussets between the knuckle pads; the tips curl inboard.
        skin('rubber',[(.906,hand,.055,.042,.051),(.934,hand,.053,.053,.064),cuff])
        def digit(roots):
            # A folded gusset under each finger pad. The pressure seam is
            # pinched on the edge facing the next stall, not a surface stripe.
            body=bmesh.new()
            loops=[]
            for y,u,z,w,d in roots:
                loop=[]
                for a,b in ((-w,-d*.55),(0,-d),(w,-d*.55),(w,d*.58),(0,d),(-w,d*.58)):
                    curl=i*u+a
                    spread=z+b-.054
                    loop.append(body.verts.new((hand+.544*curl-i*.839*spread,y,
                                                 .054+i*.839*curl+.544*spread)))
                loops.append(loop)
            body.faces.new(loops[0])
            for lower,upper in zip(loops,loops[1:]):
                for j in range(6):
                    body.faces.new((lower[j-1],lower[j],upper[j],upper[j-1]))
            bmesh.ops.recalc_face_normals(body,faces=body.faces[:])
            if next(f for f in body.faces if len(f.verts)==6).normal.y>0:
                bmesh.ops.reverse_faces(body,faces=body.faces[:])
            add('shell',body)
        for j,length in enumerate((.077,.084,.077,.061)):
            reach=.93-length
            z=.054+(1.5-j)*.023
            digit([(reach,.008,z,.011,.008),
                   (reach+.021,-.006,z,.019,.0105),
                   (.93,-.009,z,.036,.011)])
        digit([(.879,-.019,.103,.011,.009),(.901,-.041,.107,.017,.016),
               (.958,-.013,.068,.018,.018)])
        # Form both halves of the elbow around a common rolled bearing.
        skin('shell',[wrist,(1.18,elbow,.019,.077,.08),joint])
        # A continuous sleeve under the shoulder. Its own turned crown
        # forms the cap, avoiding a second, intersecting upper arm.
        skin('rubber',[joint,(1.26,elbow,-.002,.069,.073),
                       (1.448,i*.238,.003,.085,.096)])
        skin('armor',[(1.448,i*.238,.003,.085,.096),(1.49,i*.225,.012,.094,.115),
                      (1.55,i*.215,.012,.098,.125),(1.61,i*.215,.012,.09,.114),
                      (1.676,i*.215,.012,.046,.059)])
        skin('gun',[cuff,wrist],16,2.5)
        box('gun',i*.149,1.153,.111,.055,.087,.068,.006)
        bar('black',(i*.167,1.604,.097),(i*.108,1.368,.161),.041,.021)
        rect('steel',i*.146,1.549,.157,.036,.019)
        rect('red',i*.225,1.506,.130,.038,.023)

        # Secondary strap stitched flush to the high side of the harness.
        # Narrow reflective insert laid in the centre of the webbing.
        poly('steel',[(i*.161,1.60),(i*.17,1.60),(i*.113,1.37),(i*.104,1.37)],.164)
        # Raised segmented flex joints and umbilical collar.
        rect('shell',x,.365,.087,.091,.016)
        rect('shell',elbow,1.281,.058,.081,.019)
        for y in (1.387,1.454,1.521):
            rect('gun',i*.148,y,.171,.044,.02)
        path('rubber',[(i*.104,1.692,-.034),(i*.203,1.505,.086),
                       (i*.152,1.174,.119)],.022,24,1)
        for y in (1.319,1.397,1.478):
            rect('edge',i*.108,y,.176,.019,.007)
        # The hose lands in a flat socket plate captured by the waist lug.
        rect('chrome',i*.149,1.158,.146,.043,.021)
        rect('rubber',i*.149,1.158,.147,.029,.009)
        # Compound knee shell with a rolled rim and an embedded back.
        shield('gun',(x,.592,.108),(.065,.067,.048))

    pin('chrome',0,1.692,0,.128,.041,'y',24)
    pin('rubber',0,1.725,0,.093,.098,'y',24)
    # Offset just the head on its neck ring. Feet and body keep the moving
    # suit's datum, shoulder clearance and original maximum crown height.
    lean=(-.09,.032,.003,-.03,.113)[side+2]
    with local((lean,0,0)):
        skin('shell',[(1.727,0,.02,.074,.092),(1.78,0,.018,.104,.137),(1.855,0,0,.123,.139),
                      (1.948,0,-.01,.125,.126),(2.025,0,0,.091,.103),(2.051,0,0,.043,.061)],24)
        # Roll under the visor rim. Its back is embedded in the shell.
        glass=kit.ball(1,(0,1.929,.064),24,8,(.122,.129,.128))
        for face in list(glass.faces):
            if all(v.co.z<.068 for v in face.verts):glass.faces.remove(face)
        add('glass',glass)
        skin('gun',[(1.757,0,.035,.077,.105),(1.817,0,.052,.113,.13),(1.86,0,.034,.119,.119)],24)
        for i in (-1,1):
            with local((i*.149,1.894,0),90*i):
                box('armor',0,0,-.028,.107,.113,.054,.009)
                dial(0,0,.001,.053,2)
            bar('edge',(i*.07,1.795,.163),(i*.09,1.831,.153),.009)
            bar('armor',(i*.115,1.866,.084),(i*.102,1.948,.142),.019,.018)
            bar('armor',(i*.102,1.948,.142),(0,2.035,.062),.019,.018)
            bar('gun',(0,1.854,.183),(i*.076,1.871,.163),.019,.018)
            bar('gun',(i*.076,1.871,.163),(i*.112,1.912,.081),.019,.018)
        # Spring clip over the upper visor gasket.
        for i in (-1,1):
            bar('chrome',(i*.069,1.937,.18),(i*.069,1.937,.145),.005,.01)
        box('steel',0,1.791,.154,.026,.048,.065)

        # The two cool highlights sit inside the projected visor edge.
        for j in (-1,1):
            poly('steel',[(j*.062,1.951),(j*.057,1.951),(j*.034,1.982),(j*.039,1.982)],.173)

        for k in (-1,1):
            # Locking dogs and arcs of reflected cabinet light.
            rect('edge',k*.106,1.946,.146,.006,.048)
            dial(k*.112,1.865,.122,.012,3)
            poly('edge',[(k*.028,1.999),(k*.068,1.984),(k*.087,1.967),(k*.051,1.976)],.163)
            bar('armor',(k*.088,1.799,.147),(k*.129,1.897,.085),.023)
    for k in (-1,1):
        rect('steel',k*.136,1.534,.161,.05,.011)
        rect('ivory',k*.13,1.515,.162,.023,.009)
        rect('gun',k*.104,.842,.118,.079,.021)
    bar('edge',(-.157,1.616,.116),(-.051,1.563,.16),.02)
    bar('edge',(.157,1.616,.116),(.051,1.563,.16),.02)

    rect('red',-.024,1.444,.1865,.035,.009)

suit_frames={}
skin_cache={}
def lockers():
    # Seen along -local z in 22. U is world Z, V is height, normal is -X.
    bays=[(-1.321,.078,17,.935),(-.428,0,0,.81),(.382,0,0,.825),(1.207,0,0,.85),(2.057,0,-35,.835)]
    for i,(a,b,angle,w) in enumerate(bays):
        with local((a,0,b),angle):
            box('gun',w/2,1.217,-.616,w,2.434,.08)
            for u in (.1,w-.1):
                box('steel',u,2.287,-.24,.043,.03,.48)
            box('lamp_bay',w/2,1.222,-.565,w-.04,2.235,.017)
            with local(part='pane_'+str(i+1)):
                rect('locker_glazing',w/2,1.219,.015,w-.055,2.227)
            for side in (.025,w-.025):
                box('black',side,1.21,.031,.048,2.41,.049)
                rect('steel',side,1.21,.056,.009,2.39)
                for y in (.36,1.86):
                    # Brushed hinge plate screws into the mullion.
                    rect('chrome',side,y,.061,.037,.093)
                    for sign in (-1,1):
                        dial(side,y+.033*sign,.0615,.006,3)
            for x in (.018,w-.018):
                box('panel_map',x,1.21,-.29,.034,2.42,.59)
                box('edge',x,1.21,.01,.033,2.42,.048)
                rect('black',x,1.21,.0465,.033,2.42)
                poly('edge',[(x-.018,.806),(x-.038,.852),(x-.038,1.127),(x-.018,1.182),
                     (x+.018,1.182),(x+.038,1.127),(x+.038,.852),(x+.018,.806)],.049,.019)
            for y in (.048,2.368):
                box('edge',w/2,y,-.28,w,.095,.636)
            for x in (.049,w-.049):
                for y in (.234,1.902):
                    rect('gun',x,y,.0485,.035,.126)
                    for h in (-.046,.046):pin('steel',x,y+h,.046,.008,.007)
            box('steel',w/2,.087,-.26,w-.061,.025,.535)
            for x in (.024,w-.024):
                for y in (.162,2.214):
                    pin('gun',x,y,.043,.009,.014)
                box('trim',x,.997,.094,.018,.318,.019,.004)
                for y in (.85,1.144):
                    box('gun',x,y,.073,.032,.034,.065,.003)
                    for side in (-1,1):dial(x+side*.011,y,.106,.004,3)
                for y in (1.997,):
                    box('black',x,y,-.085,.046,.137,.16)
                    box('steel',x,y,-.011,.019,.114,.019)
            # Steel cradle is fixed to the back, clear when a suit is removed.
            box('gap',w/2,1.308,-.485,.043,.738,.153)
            box('gun',w/2,1.572,-.452,.259,.056,.11)
            box('black',w/2,.118,-.203,.34,.038,.26)
            with local((w/2+[-.077,.161,.12,.103,.125][i],.005,-.189 if i==4 else -.228),[3,3,-5,-6,-3][i],'suit_'+str(i+1)):
                with local((0,.029+i*.001,0)):
                    global at
                    at=at @ Matrix.Diagonal((.965 if i==0 else .999,1.03 if i in (1,2,3) else 1.017,1,1))
                    suit_frames[node]=at.copy()
                    plate_group(i-2)
    # Brushed folded steel seat with rolled lips and two continuous bent legs.
    with local((.138,0,.643),-1):
        box('chrome',0,.476,0,1.44,.042,.385,.01)
        with local((0,.4974,0),-90,axis='X'):
            for x in (-.588,-.493,.493,.588):
                rect('steel',x,0,0,.012,.36)
            for x in (-.65,.65):
                for y in (-.135,.135):
                    pin('gap',x,y,-.0002,.008,.002)
        for z in (-.172,.172):
            bar('steel',(-.698,.489,z),(.698,.489,z),.009)
            for x in (-.644,-.564,.564,.644):
                pin('gap',x,.465,z*1.059,.007,.004)
        for j in range(12):
            rect('steel',-.64+j*.117,.462,.182,.09,.008)
        for end in (-1,1):
            box('chrome',end*.576,.408,0,.064,.076,.292,.006)
            box('edge',end*.576,.41,0,.085,.044,.061,.005)

        for s in (-1,1):
            box('chrome',0,.456,s*.17,1.396,.022,.017)
            bar('gun',(-.67,.428,s*.128),(.67,.428,s*.128),.03)
            x=.573*s
            path('chrome',[(x,.018,-.167),(x,.237,-.16),(x,.35,-.102),(x,.389,0),
                           (x,.35,.102),(x,.237,.16),(x,.018,.167)],.025,24,1)
            box('steel',x,.409,0,.047,.096,.047,.005)
            for z in (-.167,.167):
                box('rubber',x,.015,z,.069,.029,.067,.006)
        for x in (-.573,.573):
            box('gun',x,.448,0,.097,.022,.32,.004)
    # A folded long arm on the deck to the right of the seat.
    with local((2.142,0,.418),5):
        box('panel_map',0,.049,0,.71,.068,.124,.007)
        box('edge',-.286,.024,0,.124,.045,.173,.004)
        box('edge',.277,.024,0,.122,.045,.164,.004)
        box('steel',.235,.084,0,.24,.033,.14)
        box('armor',-.115,.088,0,.21,.054,.172)
        for z in (-.043,.043):
            # Two faceted receiver skids mortised into the fore-end.
            box('steel',-.282,.084,z,.27,.032,.032,.006)
            box('red',-.168,.106,z,.22,.014,.016)
        box('black',.066,.09,0,.10,.045,.058)
        for i in range(5):
            box('black',.065+.024*i,.124,0,.009,.016,.106)
        for x in (-.173,-.047):
            with local((x,.1175,-.041),-90,axis='X'):
                dial(0,0,0,.014,3)
        bar('gun',(-.045,.064,.017),(.082,.056,.135),.05,.036)
        box('gun',-.012,.134,0,.066,.028,.043)
        box('steel',.257,.107,.046,.168,.018,.019)

def store_room():
    with local((2.65,0,5.15),-90):
        lockers()
        # Builder's plate. Transcribe the markings on the photographed hatch.
        with local((2.036,1.493,5.811),180):
            box('gun',0,0,-.007,.67,.252,.06,.004)
            rect('steel',0,0,.023,.642,.225)
            ring('gun',octo(0,0,.624,.207,.012),.024,0,.004)
            label('MCRN TACHI',0,.036,.026,.055,'gap',1.24)
            label('CORVETTE CLASS',0,-.039,.026,.026,'gap',1.46)
            for x in (-.294,.294):
                for y in (-.087,.087):pin('black',x,y,.028,.009,.005)
        # Five seal, battery and oxygen readings on a replaceable display.
        box('gun',-1.475,1.55,1.563,.192,.235,.169,.009)
        box('edge',-1.49,1.55,1.481,.206,.284,.036,.006)
        with local((-1.39,1.55,1.563),73):
            box('gun',0,0,0,.663,.43,.063,.014)
            ring('edge',octo(0,0,.639,.41,.009),.033,0,.009)
            with local(part='screen_suits'):
                rect('glass',0,0,.034,.614,.39)
                label('SUIT STATUS',-.101,.151,.036,.044,'screen_ink')
                for i in range(5):
                    y=.082-.058*i
                    label('0'+str(i+1),-.249,y,.036,.032,'screen_ink')
                    for j in range(3):
                        x=-.136+.16*j
                        rect('blue',x,y,.036,.135,.027)
                        rect('screen_green',x-.009,y,.037,.117,.014)
        # Footwear in the shadow under the bench.
        for x in (-.278,-.123,.167,.322):
            with local((x,0,.198),x*23):
                # Continuous toe, instep and flexible cuff.
                for material,profile in [
                    ('black',[(.004,.025,.069,.151),(.047,.025,.068,.144)]),
                    ('rubber',[(.042,.024,.066,.145),(.104,.016,.065,.128),
                               (.161,-.036,.063,.081),(.24,-.051,.067,.067)])]:
                    add(material,kit.loft([dict(y=y,cz=z,rx=w,rz=d,n=3.2) for y,z,w,d in profile],16))
                # Shared raised rim and recessed empty cuff. The metal band
                # continues the leather upper. The boot skin closes the base.
                cuff=kit.loft([dict(y=y,cz=-.051,rx=r,rz=r) for y,r in
                               [(.219,.071),(.255,.071),(.257,.051)]],24,False)
                add('trim',cuff)
                with local((0,.257,-.051),-90,axis='X'):
                    poly('black',[(.051*cos(k*pi/12),.051*sin(k*pi/12)) for k in range(24)],0)
                for y,z in ((.133,.108),(.158,.05),(.194,.022)):
                    box('trim',0,y,z-.013,.104,.015,.03)
                for j in range(3):
                    rect('gun',-.036+j*.036,.023,.1767,.018,.019)
        with local((2.036,0,5.81),180):
            box('gap',0,.623,0,.82,1.246,.046)
            box('gun',0,.025,.159,.829,.05,.314)
            for h in (.321,.824):
                for x in (-.396,.396):
                    box('gun',x,h,.141,.024,.053,.276)
                    pin('edge',x,h,.28,.011,.004)
            for x in (-.255,0,.255):
                box('rubber',x,.335,.066,.146,.059,.108)
                box('rubber',x,.842,.066,.146,.059,.108)
                profile=[(.056,.108),(.975,.108),
                         (1.028,.067),(1.044,.039)]
                tank=kit.loft([dict(y=y,cx=x,cz=.155,rx=r,rz=r) for y,r in profile],24,False)
                add('steel',tank)
                # The exposed valve seat laps the neck by 6 mm.
                with local((x,1.176,.155),-90,axis='X'):
                    poly('steel',[(.027*cos(k*pi/12),.027*sin(k*pi/12)) for k in range(24)],0)
                for y,r,h,c in [(.061,.116,.116,'gun'),(.924,.11,.069,'red'),
                                (1.046,.053,.021,'chrome'),(1.088,.037,.064,'gun'),(1.143,.027,.066,'steel')]:
                    pin(c,x,y,.155,r,h,'y',24,open_ends=True)
                # Knurled rectangular oxygen tap with a radiused rim.
                box('gold',x,1.16,.155,.119,.032,.032,.009)
                rect('paper',x,.68,.2634,.091,.166)
                label('O2',x,.68,.2639,.043,'gun')
            for y in (.321,.824):
                box('rubber',0,y,.27,.809,.053,.026,.006)
                rect('steel',0,y+.017,.284,.728,.006)
                for u in (-.26,0,.26):
                    dial(u,y,.285,.012,3)
        box('gap',.59,-.062,1.418,4.37,.083,4.376)
        # Dogged maintenance blank on the solid landing beside the return.
        # All moving access hardware stays on floor_hatch.
        with local((.725,.002,5.53),-90,axis='X'):
            pad(0,0,-.011,1.13,.536,.023,.057,'panel_map','black')
            ring('steel',octo(0,0,1.085,.491,.051),.003,0,.009)
            ring('yellow',octo(0,0,1.041,.447,.049),.004,0,.007)
            with local(angle=180,axis='Z'):
                label('LOCKED',0,0,.005,.053,stretch=1.34)
            for x in (-.398,0,.398):
                for sign in (-1,1):
                    with local((x,.197*sign,.004),90-sign*90,axis='Z'):
                        pad(0,0,.003,.117,.088,.012,.014,'gun','edge')
                        box('steel',0,.018,.016,.041,.091,.016)
                        dial(0,-.006,.0245,.019,3)
                        rect('red',0,.044,.025,.041,.014)
        # Separate sections around the service shaft, including the subfloor.
        for x,w in [(-1.0375,1.095),(1.64,2.24)]:
            box('gap',x,-.062,4.707,w,.083,2.202)
            box('plate_map',x,-.012,4.707,w,.024,2.202)
        for z,d in [(3.908,.604),(5.515,.586)]:
            box('plate_map',.015,-.04,z,1.01,.08,d)
        for sign in (-1,1):
            with local((.015,.0004,4.716),-90,axis='X'):
                for t in (-.562,.562):
                    rect('black',sign*.566,t/2,0,.004,.562)
                for u in (-.824,.824):
                    rect('edge',u,sign*.575,0,.51,.006)
                for v in (-.78,.78):
                    dial(sign*.601,v,0,.011,3)
        with local((.015,.0005,4.716),-90,axis='X'):
            for sign in (-1,1):
                for u in (-.845,.845):
                    for v in (-.295,.295):
                        dial(u,sign*.791+v,.0001,.012,3)
                for x in (-.601,.601):
                    for v in (-.448,.448):
                        dial(x,v,0,.013,3)
        with local((.015,0,4.716),-90,axis='X'):
            ring('edge',octo(0,0,1.12,1.12,.044),.002,0,.061)
            with local(part='floor_hatch'):
                box('gun',0,0,-.037,1.002,1.002,.072)
                pad(0,0,-.009,.944,.944,.024,.094,'plate_map','black')
                ring('yellow',octo(0,0,.892,.892,.084),.005,0,.013)
                dial(0,0,.009,.155,0)
                pin('steel',0,0,.028,.058,.042,'z',24)
                for i in range(3):
                    with local(angle=i*120,axis='Z'):
                        box('chrome',0,.108,.0415,.024,.154,.021)
                ring('red',[(.194*cos(i*pi/12),.194*sin(i*pi/12)) for i in range(24)],.0098,0,.023)
                # Read from the airlock on approach to the landing.
                with local(angle=180,axis='Z'):
                    label('MACHINE SHOP',0,.314,.008,.076)
                    label('ACCESS',0,-.315,.008,.053)
                for side in (-1,1):
                    for y in (-.345,.345):
                        dial(side*.371,y,.007,.021,3)
        box('plate_map',.59,-.012,.831,4.36,.024,1.74)
        floor_lights(.90,2.655,3.56,1.9,[])
        # Two-part expansion joint and hold-down screws along each row of plates.
        for z in (1.733,2.181,2.809,3.432):
            for i in range(8):
                with local((-.721+.46*i,.0045,z),-90,axis='X'):
                    pin('steel',0,0,0,.008,.003)
        for side in (-1,1):
            box('edge',.886,.0038,1.716+.018*side,3.478,.002,.005)
        for x in (-.67,1.025):
            box('lamp_strip',x,.003,1.709,.325,.002,.004)
        for i in range(7):
            box('edge',-.696+.52*i,.0025,1.708,.024,.005,.024)
        for x,w in [(-1.205,.65),(2.724,.082)]:
            box('plate_map',x,-.012,2.655,w,.024,1.9)

        box('gun',.59,2.853,2.54,4.36,.088,6.68)
        for x in (-.64,.61,1.86):
            for z in (.84,2.60,4.36):
                box('panel_map',x,2.791,z,1.225,.046,1.734)
                box('gun',x,2.752,z,1.042,.036,.432)
                for t in (-1,1):box('lamp_strip',x,2.73,z+t*.172,.93,.009,.033)
        # Keep the return clear through both skins at the landing.
        for x,w in [(-.775,1.51),(2.13,1.33)]:
            box('panel_map',x,1.406,6.34,w,2.82,.115)
        box('panel_map',.725,2.55,6.34,1.51,.52,.115)
        box('gun',.65,2.628,-.314,4.26,.464,.84)
        box('gun',.692,1.201,-.674,4.32,2.41,.041)
        box('gun',.65,.032,-.32,4.27,.065,.763)
        for a,b in [(-1.55,-1.19),(2.695,2.77)]:
            box('panel_map',(a+b)/2,1.2,-.154,b-a+.035,2.49,.42)
        with local((2.794,0,0),-90):
            box('gun',2.81,1.41,-.07,6.2,2.82,.132)
            for z in (.954,1.819,4.46,5.086):
                for y in (.6,1.91):
                    pad(z,y,.013,.61,1.18,.05,.084)
            # The chamfered return visible through the inner hatch.
            cx=3.138
            a=octo(cx,1.272,1.623,2.544,.364)
            poly('black',a,.018)
            ring('trim',a,.089,.065,.057)
            ring('steel',a,.093,0,.016)
            b=octo(cx,1.155,.846,1.897,.077)
            ring('edge',b,.116,.082,.05)
            poly('glass',b,.055)
            for h,span in ((1.134,.386),(1.885,.353)):
                box('lamp_strip',cx+.245,h,.039,.132,span,.041)
            rect('edge',cx+.208,1.18,.062,.39,.013)
            box('lamp_strip',cx+.037,1.893,.045,.049,.372,.042)
            box('steel',cx-.159,1.719,.087,.213,.657,.084)
            box('edge',cx-.316,1.677,.091,.096,.536,.079)
            rect('gun',cx-.101,1.695,.111,.044,.90)
            box('gun',cx-.34,1.172,.106,.068,.127,.116)
            rect('lamp_pin',cx-.34,1.172,.166,.039,.098)
            for x in (cx-.757,cx+.689):
                box('gun',x,1.12,.108,.114,1.802,.108)
                box('black',x,1.316,.163,.078,1.548,.002)
                rect('lamp_strip',x,1.316,.1643,.059 if x>cx else .04,1.51)
            for x in (cx-.757,cx+.689):
                for h in (.332,2.12):
                    box('edge',x,h,.136,.124,.031,.074)
                    for i in (-1,1):pin('gun',x+.044*i,h,.177,.007,.008)
                # Twin folded channels capture each luminous length.
                for sign in (-1,1):
                    u=x+sign*(.041 if x>cx else .032)
                    box('edge',u,1.316,.163,.013,1.568,.019,.002)
                for h in (.548,2.084):
                    box('black',x,h,.164,.11,.032,.018)
                    rect('steel',x,h,.174,.082,.009)
                for y in (.408,1.916):
                    for sign in (-1,1):
                        dial(x+sign*.046,y,.1626,.006,3)
                for y in (.718,1.254,1.79):
                    box('edge',x,y,.168,.114,.017,.014,.002)
                    for u in (-.046,.046):dial(x+u,y,.1755,.006,3)
                # Split toe casting and narrow service cap under the lamp.
                box('panel_map',x,.178,.106,.143,.163,.13,.012)
                rect('gap',x,.181,.1714,.094,.113)
                for h in (.15,.18,.21):rect('steel',x,h,.1719,.071,.009)
            # Outboard rebate carries a second wide blade facing the bench.
            box('gun',cx-.961,1.211,.106,.234,2.206,.132)
            for h in (.43,2.108):
                rect('rubber',cx-.961,h,.1724,.187,.133)
                rect('edge',cx-.961,h,.1729,.163,.108)
                for sign in (-1,1):
                    dial(cx-.961+sign*.064,h,.1734,.011,3)
                rect('gap',cx-.961,h,.1736,.08,.069)
                for j in (-1,0,1):rect('steel',cx-.961,h+j*.018,.174,.067,.006)
            for side in (-1,1):
                u=cx-.961+side*.055
                box('edge',u,1.358,.174,.014,1.196,.012,.002)
                for h in (.818,1.358,1.898):
                    dial(u,h,.1804,.006,3)
            for h in (.769,1.947):
                box('black',cx-.961,h,.174,.122,.024,.015,.003)
                rect('steel',cx-.961,h,.182,.089,.006)
            rect('chrome',cx-.961,1.358,.173,.091,1.152)
            rect('steel',cx-.869,1.23,.173,.011,2.103)
            rect('gap',cx+.082,1.198,.119,.031,2.366)
            box('gun',cx,2.147,.088,.143,.059,.131)
            box('lamp_pin',cx,2.147,.161,.111,.033,.022)
            # Set the lock into the narrow break between the lamps.
            keeper=cx+.246
            box('gun',keeper,1.526,.106,.341,.336,.131,.012)
            pad(keeper,1.489,.181,.319,.221,.033,.015,'gun','edge')
            rect('black',keeper,1.487,.199,.269,.161)
            for y in (1.444,1.486,1.528):
                rect('steel',keeper,y,.201,.227,.008)
            box('edge',keeper,1.611,.181,.146,.049,.048,.006)
            box('trim',cx-.149,1.646,.108,.129,.967,.095)
            for i in range(4):
                y=1.351+i*.223
                rect('gap',cx-.244,y,.159,.525,.025)
                box('gun',cx-.244,y,.102,.525,.028,.111)
                for j in range(4):
                    rect('yellow',cx-.053-j*.144,y,.16,.054,.024)
        # Two lamps and a shallow truss suspended over the opening behind the header.
        with local((-.486,.061,2.731),90):
            box('panel_map',0,2.397,0,1.316,.148,1.092)
            for x in (-.543,.43):
                box('gun',x,2.321,0,.232,.053,.928)
                box('lamp_strip',x,2.285,-.019,.18,.022,.505)
                box('edge',x,2.295,-.019,.211,.033,.549)
                box('gun',x,2.277,-.019,.198,.007,.526)
                bar('edge',(-.062,2.252,-.047),(x*.76,2.202,-.047),.044,.061)
                box('steel',x*.717,2.282,.002,.058,.124,.863)
            for z in (-.41,.301):
                box('edge',-.05,2.241,z,1.188,.047,.054)
        # Opening to the next passage, directly opposite the pressure lock.
        for x,w in [(-.775,1.51),(2.13,1.33)]:
            box('panel_map',x,1.4,5.896,w,2.80,.13)
        box('panel_map',.725,2.54,5.896,1.51,.52,.13)
        with local((.725,0,0)):arch(5.80,.826,2.334,.22,.24,.042,.155,.21,'edge','lamp_strip')
        # Line the return between both skins. The adjacent deck supplies the floor.
        for u in (-.035,1.48):
            box('gun',u,1.146,6.124,.035,2.292,.459)
            for y in (.36,1.85):
                box('edge',u,y,6.156,.044,.016,.342)
        box('gun',.724,2.301,6.124,1.49,.042,.459)
        for u in (-.008,1.454):
            box('edge',u,1.11,6.379,.041,2.22,.052)
        # End the threshold in a countersunk tread rather than open space.
        box('plate_map',.725,-.015,6.083,1.51,.03,.55)
        # Two underside stiffeners of the sill lamp, returned into the liners.
        for side in (-1,1):
            u=.725+side*.691
            box('steel',u,.026,6.086,.068,.052,.452,.009)
            with local((u,.026,5.859),180):
                rect('edge',0,0,0,.044,.035)
                dial(0,0,.001,.012,3)
        with local((.725,.0006,6.083),-90,axis='X'):
            ring('edge',octo(0,0,1.426,.465,.036),.001,0,.012)
            for side in (-1,1):
                for t in (-.176,.176):
                    dial(.668*side,t,.002,.016,3)
        for u in (.016,1.434):
            # Fit a replaceable heel cap to the top of the diagonal.
            # The plate normal points into the opening and upwards. It
            # shares the mitre angle, with a 1 mm seat inside the web.
            slope=1 if u<.7 else -1
            centre=.725-slope*(.826-.22+.11)
            with local((centre,.11,5.8),-45*slope,axis='Z'):
                with local((0,.084,0),-90,axis='X'):
                    box('gun',0,0,-.003,.224,.186,.009,.014)
                    rect('steel',0,0,.002,.209,.166)
                    rect('gap',0,0,.0026,.186,.14)
                    for sign in (-1,1):
                        dial(sign*.072,0,.003,.021,3)
                        rect('yellow',sign*.032,0,.003,.011,.097)
                    for t in (-.056,.056):
                        rect('edge',0,t,.003,.134,.007)
            # The flanges sit on the solid sides of the closed landing.
            with local((u,0,5.80)):
                box('gun',0,.014,.006,.211,.028,.306,.019)
                box('steel',0,.032,.006,.195,.016,.29,.014)
                # Raised side cheeks bearing on a tapered, cast-in web.
                box('panel_map',0,.094,0,.164,.116,.225,.015)
                box('edge',0,.148,.003,.174,.028,.239,.009)
                for sign in (-1,1):
                    with local((sign*.081,0,0),90*sign):
                        poly('steel',[(-.096,.041),(.093,.041),(.055,.137),(-.053,.137)],.005,.012)
                        rect('gap',0,.082,.012,.098,.052)
                        for t in (-.029,.029):
                            dial(t,.082,.014,.012,3)
                    # Triangular reinforcing rib under the overhang.
                    with local((sign*.052,0,0),90):
                        poly('edge',[(.1,.039),(.14,.039),(.11,.134)],0,.014)
                with local((0,.041,.006),-90,axis='X'):
                    for j in (-1,1):
                        for k in (-1,1):
                            rect('chrome',j*.075,k*.123,0,.029,.031)
                            dial(j*.075,k*.123,.0007,.013,3)
                with local((0,0,-.113),180):
                    rect('gap',0,.094,0,.089,.084)
                    rect('steel',0,.094,.001,.077,.062)
                    for j in (-1,1):dial(.022*j,.094,.002,.013,3)
                    rect('yellow',0,.065,.002,.046,.006)


def door_face(outer,s):
    # Canted viewport in the inner leaf and a matching blind recess in the outer.
    # Distances measured from the meeting stile.
    pts=[(0,0),(1.24,0),(1.24,2.27),(0,2.27)]
    window=[(.18,1.458),(.245,1.458),(.94,1.592),(.94,1.81),
            (.83,1.926),(.18,1.926),(.18,1.858),(.56,1.608),(.56,1.508)]
    if not outer:
        window=[(.465,1.401),(.564,1.409),(1.063,1.557),(1.063,1.693),
                (.822,1.813),(.137,1.813),(.137,1.787),(.465,1.556),(.465,1.452)]
        if s<0:
            window=[(.434,1.351),(.507,1.344),(1.06,1.481),(1.06,1.693),
                    (.84,1.813),(.171,1.813),(.171,1.756),(.424,1.444),(.424,1.386)]
    if outer:
        poly('ivory',pts,0,.105)
    else:
        # Through cut with the stepped lower return meeting the glazing.
        a,b,c,d,e,f,g,h,i=window
        for rim in [[(0,0),(1.24,0),(1.24,a[1]),a,(0,a[1])],
                    [(0,f[1]),(1.24,f[1]),(1.24,2.27),(0,2.27)],
                    [(0,a[1]),a,g,f,(0,f[1])],
                    [c,(c[0],a[1]),(1.24,a[1]),(1.24,f[1]),(c[0],f[1]),d],
                    [b,(c[0],a[1]),c],[d,(d[0],f[1]),e],[a,b,i,h,g]]:
            poly('ivory',rim,0,.105)
    for t in (-1,1):
        # Use the same coordinates from either side, with legible printing.
        z=.054*t
        if outer:
            poly('gap',window,z)
            if t==s:
                top=[(0,1.416),(.329,1.502),(.346,1.65),(.204,1.868),(.109,1.919),(0,1.927)]
                poly('black',top,z+.041*t)
                ring('red',top,z+.043*t,0,.029)
                ring('edge',[(x*.91,1.671+(y-1.671)*.87) for x,y in top],z+.045*t,0,.009)
                ring('steel',top,z+.044*t,0,.008)
        if outer and t==s:
            if s>0:
                poly('gun',[(.07,1.126),(.393,1.221),(.393,1.38),(.07,1.645)],z+.019*t)
            for j in range(6):
                y=1.10+j*.071
                rect('gap',.148,y,z+.023*t,.185,.016)
            continue
        ring('red' if s<0 else 'black',window,z+.009*t,.009*t if not outer and s>0 else 0,-.033)
        ring('edge',window,z+.01*t,0,.01)
        corner=[(.004,1.017),(.36,1.105),(.36,1.207),(.072,1.556),(.004,1.60)]
        poly('gun',corner,z+.006*t)
        ring('gap',corner,z+.008*t,0,.011)
        for j in range(5):
            poly('gap',[(.103,1.128+j*.05),(.33-.048*j,1.188+j*.036),(.33-.048*j,1.206+j*.036),(.103,1.146+j*.05)],z+.009*t)
            if outer:
                bar('black',(.103,1.15+j*.058,z+.019*t),(.33-.048*j,1.204+j*.043,z+.019*t),.016,.012)
        lower=[(.131,1.002),(.96,1.327),(1.136,1.202),(1.136,.918),(.908,.726),(.50,.691),(.131,.901)]
        if not outer:
            lower=[(.164,1.193),(.992,1.418),(1.075,1.33),(1.075,1.078),(.654,.898),(.573,.898),(.164,1.104)]
        if outer:
            lower=[(.12,.98),(.616,1.114),(.646,1.066),(.646,.875),(.423,.728),(.32,.728),(.12,.866)]
        if not outer and s<0:
            lower=[(.119,1.069),(.941,1.355),(1.073,1.282),(1.073,1.083),(.645,.874),(.563,.874),(.146,1.013)]
        poly('gap',lower,z+.011*t)
        ring('red',lower,z+.013*t,0,.032)
        ring('steel',lower,z+.014*t,0,.005)
        poly('gun',[(0,0),(1.24,0),(1.24,.758),(.389,.622),(.226,.696),(0,.687)],z+.009*t)
        rect('red',.62,.594,z+.012*t,1.224,.096)
        if not outer and s>0 and t<0:
            with local((.495,.003,z-.024),180):
                label('36-A',-.032,1.116,0,.067,stretch=1.38)
        rect('gap',.048,1.583,z+.014*t,.091,1.084)
        rect('gap',.048,.273,z+.014*t,.09,.546)
        for j in range(16):
            h=j*.135+.015
            if .51<h<1.05 or h>2.04:continue
            if outer or h<.51:
                poly('yellow',[(.022,h),(.068,h+.034),(.068,h+.098),(.022,h+.064)],z+.016*t)
        for j in range(3):
            x=.105+j*.072
            poly('yellow',[(x,.557),(x+.034,.557),(x+.071,.594),(x+.034,.635),(x,.635),(x+.036,.594)],z+.016*t)
        with local((.568,0,z+.031*t),180 if t<0 else 0):
            if t*s<0 and s<0 and outer:
                label('MCRN',.083,1.083,0,.03)
                label('TACHI',.083,1.046,0,.03)
                label('C3',.179,1.067,0,.071)

        if not outer and t<0 and s<0:
            with local((.49,-.008,.085)):
                label('MCRN',-.062,1.074,0,.026,stretch=1.48)
                label('TACHI',-.062,1.042,0,.024,stretch=1.24)
                label('C3',.075,1.067,0,.067,stretch=1.48)
        if not outer and t<0:
            # Recessed crown, continuous meeting-edge gasket and pressure shoulder.
            poly('gun',[(0,2.027),(.764,2.027),(.881,2.139),(1.24,2.139),(1.24,2.26),(0,2.26)],-.079,.026)
            rect('gap',.011,1.054,-.071,.022,2.106)
            if s<0:
                # Solid recess on the starboard leaf. The port leaf has the sight glass.
                poly('black',window,.049)
                ring('red',window,.066,0,.027)
                ring('edge',window,.068,0,.005)
                poly('gun',[(.093,1.09),(.384,1.163),(.384,1.281),(.093,1.579)],-.079,.017)
                for j in range(5):
                    h=1.194+j*.049
                    poly('gap',[(.112,h),(.342-.046*j,h+.038),(.342-.046*j,h+.055),(.112,h+.017)],-.091)
                # The angled pressure flange carries a dark sliding seal.
                seal=[(.009,1.059),(.009,1.562),(.068,1.839),(.066,1.957),(.033,2.234)]
                poly('gun',[(0,1.059),(0,2.234)]+seal[::-1],.132,.077)
                skin=[(.004,1.018),(.005,1.523),(.04,1.834),(.04,1.954),(.018,2.197)]
                poly('gun',skin+[(.126,2.197),(.105,1.849),(.124,1.56),(.132,1.157)],.172,.017)
                # Five dark recessed ports directly under the red-edged blind panel.
                fin=[(.117,1.205),(.308,1.232),(.308,1.296),(.117,1.533)]
                poly('gun',fin,.18,.017)
                for i in range(5):
                    y=1.233+i*.044
                    b=.298-.04*i
                    poly('gap',[(.111,y),(b,y+.025),(b,y+.039),(.111,y+.014)],.229)
                for base,w,d,m in [(0,.042,.196,'wine'),(.043,.052,.184,'steel'),(.095,.013,.187,'gap')]:
                    poly(m,[(x+base,y) for x,y in skin]+[(x+base+w,y) for x,y in reversed(skin)],d,.011)
                pin('black',.286,1.843,.193,.018,.018,'z',24)
            else:
                # Split gasket beside the pressure display. Both contact faces
                # terminate inside their own leaf when the doors shut.
                lip=[(.001,2.245),(.002,2.207),(.001,1.052)]
                rim=[(.61,2.245),(.488,2.049),(.323,1.931),(.224,1.787),(.009,1.198)]
                poly('panel_map',lip+rim[::-1],-.077,.043)
                poly('edge',[(.33,2.245),(.262,2.211),(.141,1.953),(.037,1.787),(.217,1.943),(.413,2.245)],-.092)
                poly('lamp_red',[(.003,2.215),(.148,2.215),(.15,2.223),(.003,2.223)],-.1)
                poly('wine',[(.003,2.211),(.169,2.211),(.081,2.01),(.001,1.963)],-.094)
                poly('lamp_red',[(.158,2.21),(.164,2.21),(.082,2.01),(.075,2.01)],-.099)
                # Recessed shoulder behind the locking seal.
                poly('gun',[(0,1.07),(.12,1.087),(.095,1.832),(.132,2.243),(0,2.243)],-.081,.021)
                poly('wine',[(0,1.083),(.026,1.128),(.052,1.865),(.033,2.191),(0,2.21)],-.096)
            if s<0:
                # Broad black return and contoured pressure seal on the blind leaf.
                poly('black',[(.003,1.041),(.124,1.26),(.127,2.206),(.003,2.206)],.218,.032)
                pts=[(.051,2.205),(.093,1.976),(.13,1.906),(.139,1.797),(.116,1.708),(.01,1.022)]
                for offset,width,m,d in [(-.041,.024,'edge',.245),(-.004,.061,'wine',.25),(.042,.029,'edge',.258),(.06,.009,'gap',.251)]:
                    # Mitre the ends without breaks in the gasket.
                    # Terminate inside the leaf. The parked clear span also applies at the toe.
                    first=[(max(.001,x+offset-width/2),y) for x,y in pts]
                    last=[(max(.002,x+offset+width/2),y) for x,y in reversed(pts)]
                    poly(m,first[:-1]+[(.002,1.075)]+last[1:],d,.025)
                for i in range(4):
                    h=1.212+i*.039
                    poly('black',[(.151,h),(.333-.043*i,h+.033),(.333-.043*i,h+.047),(.151,h+.014)],.227)
                # Three ceramic telltales recessed into the bevel below the port.
                box('gap',.032,1.447,.26,.061,.166,.039)
                for j in range(3):
                    height=1.433+.045*j
                    rect('lamp_strip',.029,height,.281,.044,.032)
                bar('lamp_red',(.012,2.196,.266),(.077,2.196,.266),.009)
                pin('gap',.313,1.876,.25,.016,.019)
                for yy in (1.454,1.889,2.098):
                    pin('black',.216,yy,.27,.009,.009)
                # A narrow rubber lip protects the closed edge of the warning band.
                poly('gun',[(.061,1.076),(.068,1.108),(.036,1.757),(.027,1.818),(.021,2.194),(.012,2.194)],.275,.049)
                # The compressed knee of the gasket is broadside to the
                # pressure display. Two continuous flanges fold round the seal.
                spine=[(.083,2.217),(.119,1.947),(.154,1.854),(.165,1.802),
                       (.127,1.652),(.054,1.144)]
                def lip(material,offset,width,depth):
                    inside=[(max(.001,x+offset),y) for x,y in spine]
                    outside=[(max(.002,x+offset+width),y) for x,y in spine]
                    poly(material,inside+outside[::-1],depth,.018 if material=='gun' and width>.35 else 0)
                # The seal web seats the shallow flanges on the door skin.
                poly('gun',[(.003,1.151),(.244,1.187),(.361,1.773),(.303,1.979),(.201,2.212),(.003,2.212)],.166,.224)
                box('gun',.073,2.219,.136,.112,.063,.112)
                lip('gun',-.192,.383,.2855)
                # A captive header shoe carries the original far throw. Its
                # full depth begins above the top of the replaceable display.
                box('gun',.081,2.247,.17575,.132,.029,.2475)
                lip('black',-.134,.156,.288)
                lip('wine',-.132,.137,.291)
                lip('lamp_red',-.051,.009,.293)
                lip('rubber',0,.094,.2958)
                lip('edge',.094,.013,.2995)
                lip('gap',.107,.031,.294)
                lip('gun',.138,.054,.295)
                rect('lamp_red',.048,2.206,.29948,.092,.009)
                poly('wine',[(.137,1.795),(.184,1.798),(.077,1.148),(.027,1.148)],.2988)
                poly('wine',[(.001,2.19),(.082,2.19),(.184,1.824),(.169,1.799),(.001,1.837)],.296)
                poly('gap',[(.001,1.864),(.074,1.823),(.17,1.81),(.163,1.797),(.001,1.812)],.297)
                # Stepped stainless guide down the exposed reveal.
                bar('edge',(.218,1.84,.294),(.166,1.182,.294),.011,.007)
                # Keep the blind well behind the vent bank and above the stencil.
                poly('rubber',[(.125,2.169),(.157,2.169),(.182,1.972),(.191,1.554),
                               (.161,1.44),(.143,1.553),(.118,1.638)],.111)
                # Continuous bevel below the blind port. The return stops
                # above the lettering so the body number stays exposed.
                rect('gap',.234,1.185,.282,.192,.013)
                # The front rubber return bears the matching caution stripe.
                for j in range(9):
                    h=1.134+j*.116
                    t0=.033+min(.071,max(0,(h-1.35)*.28))
                    # The yellow tabs sit on an oblique inner reveal. The
                    # continuous lip hides their ends from the opposite side.
                    with local((t0,h,.253),-29):
                        poly('yellow',[(0,0),(.067,-.029),(.067,.023),(0,.062)],0)
                # The guide doubles as the captive strip for the fasteners.
                for x,y in ((.261,1.612),(.313,1.785),(.232,2.048)):
                    pin('black',x,y,.295,.009,.005)
            if s>0:
                for j in range(8,16):
                    h=j*.135-.037
                    poly('yellow',[(.022,h),(.068,h+.034),(.068,h+.098),(.022,h+.064)],-.104)
        if not outer and t>0 and s<0:
            # Continuous sprung leading shoe on the starboard door.
            rect('black',.047,1.604,.204,.091,.961)
            # The recessed running rail protects the edge of the applied chevrons.
            box('gun',.106,1.601,.223,.024,.99,.076)
            for j in range(8,16):
                y=j*.142-.105
                poly('yellow',[(.014,y+.038),(.076,y),(.076,y+.063),(.014,y+.101)],.209)
        if outer and t!=s:
            for j in range(5):
                h=1.221+j*.043
                rect('black',.216+j*.018,h,z+.034*t,.201-.038*j,.019)
            band=[(.12,1.467),(.444,1.563),(.47,1.594),(.47,1.975),(.536,1.975),(.536,1.35),(.12,1.117)]
            poly('ivory',band,z+.026*t)
            path('black',[(u,v,z+.033*t) for u,v in band[:4]],.007,4)
        if t>0:
            poly('red',[(.103,.877),(.103,.942),(.137,.909)],z+.018)
        rect('red',.324,.411,z+.016*t,.403,.057)

def bulkhead(outer):
    # The fixed portals and their two sliding leaves. At rest both locks are passable.
    z=0 if outer else 3.55
    prefix='door_outer' if outer else 'door_inner'
    for s in (-1,1):
        with local((s*(.918 if outer else .919),0,z),0 if s>0 else 180,prefix+('_R' if s<0 else '')):
            door_face(outer,s)
        box('gun',s*1.69,1.405,z-.146 if not outer else z-.128,.97,2.81,.109 if not outer else .136)
        box('panel_map',s*1.69,1.405,z+.143,.97,2.81,.116)
        for t in [-1,1]:
            with local((0,0,z),180 if t==-1 else 0):
                pad(s*1.53,.571,.193,.61,.956,.036,.069)
                pad(s*1.53,1.651,.193,.61,1.088,.036,.064)
                if (t==1 and s>0) or (t==-1 and s<0 and outer):
                    keypad(s*(2.319 if not outer else 1.408),1.59,.242,('screen_keypad' if t==1 else 'screen_gangway') if outer else 'screen_access')
                    box('gun',s*1.916,.684,.192,.19,.195,.085,.009)
                    box('edge',s*1.913,1.127,.136,.154,1.169,.118)
                    box('gap',s*2.067,1.559,.132,.537,.313,.162)
                    if not outer:
                        box('edge',s*2.235,1.58,.108,.414,.365,.098,.01)
                    dial(s*1.916,.684,.236,.075,1)
        for t in [-1,1]:
            with local((0,0,z),180 if t==-1 else 0):
                # Profiled sill, angled jamb and its top recesses, cf. 20 & 22
                # Set back the upper trim behind the status bezel on the lock side.
                recess = not outer and t<0 and s>0
                edge=[(1.215,0),(1.217,.314),(1.364,1.435),(1.067,2.161)]
                if not outer and t<0 and s<0:
                    poly('gun',[(1.134,.18),(1.43,.18),(1.43,2.29),(1.213,2.29),(1.213,2.01),(1.24,1.815),(1.24,1.21)],.241,.062)
                    continue
                if recess:continue
                for a,b in zip(edge,edge[1:]):
                    bar('gun',(s*a[0],a[1],.132),(s*b[0],b[1],.132),.244,.13)
                    bar('steel',(s*a[0],a[1],.226),(s*b[0],b[1],.226),.081,.086)
                for i in range(0 if recess else 3):
                    with local((s*((1.789 if not outer and s<0 and t<0 else 1.304)-i*.081),1.606+i*.189,.272),s*23,axis='Z'):
                        rect('gap',0,0,0,.056,.133)
                        rect('steel',0,.073,.002,.066,.012)
                box('gun',s*1.261,.141,.219,.313,.276,.20)
                dial(s*1.238,.141,.32,.08,3)
                pts=[(s*1.446,.575,.235),(s*1.446,.924,.235),(s*1.387,1.007,.235),(s*1.446,1.267,.235)]
                if not outer and t<0 and s<0:
                    pts=[(-1.521,.29,.265),(-1.56,.479,.265),(-1.641,.655,.265),(-1.659,.887,.265)]
                for a,b in zip(pts,pts[1:]):
                    bar('gun',a,b,.107,.048)
                    bar('lamp_strip',(*a[:2],a[2]+.031),(*b[:2],b[2]+.031),.039,.016)
                if outer:
                    for h in (.456,1.075,1.568,1.946):
                        pin('gap',s*1.371,h,.271,.012,.013)
    if not outer:
        # Pocket liner backs the angled trim without reaching into the slide.
        for sign in (-1,1):
            box('gun',sign*1.726,1.193,z-.21,.836,1.913,.019)
    box('gun',0,2.49,z,2.58,.66,.212)
    for t in (-1,1):
        box('edge',0,2.225,z+t*.142,2.28,.127,.103)
        box('gap',0,2.157,z+t*.164,1.877,.04,.059)
    box('steel',0,-.003,z,2.396,.015,.227)
    for sign in (-1,1):
        for t in (-1,1):
            for j in range(5):
                with local((sign*(.493+j*.093),.005,z+.077*t),-90,axis='X'):
                    dial(0,0,0,.009,3)

def station():
    # Pressure controls are canted towards the centre of the chamber.
    # Red live edge in the deep return beside the status unit.
    with local((-1.532,0,3.30),-161):
        throat=[(-.21,.149),(-.21,1.159),(-.153,1.246),(-.153,1.986),(-.092,2.138),(.08,2.138),
                (.151,1.973),(.151,1.434),(.061,1.244),(.061,.026),(-.171,.026)]
        poly('gun',throat,0,.064)
        for a,b in [((.089,2.107),(.089,1.5)),((.089,1.5),(-.016,1.28)),((-.016,1.28),(-.016,.342))]:
            bar('red',(*a,.039),(*b,.039),.068,.021)
            bar('lamp_red',(*a,.054),(*b,.054),.027,.012)
            bar('wine',(a[0]-.025,a[1],.05),(b[0]-.025,b[1],.05),.024,.012)
        # Rubber lands on the narrow shoulder beside the live strip.
        for a,b in [((.049,2.094),(.049,1.511)),((.049,1.511),(-.056,1.29)),((-.056,1.29),(-.056,.342))]:
            bar('rubber',(*a,.035),(*b,.035),.031,.017)
        for height in (.396,1.108,1.605,2.034):
            u=.121 if height>1.4 else .019
            dial(u,height,.033,.009,3)

    # Stationary pocket skin, from sill to lintel. The sliding leaf
    # runs behind it, including the chevron tip below the monitor.
    box('panel_map',-1.129,1.116,3.338,.419,2.232,.036)
    box('gun',-.971,1.116,3.329,.039,2.232,.026)
    # Carry the pocket right back to the machining clearance of the
    # pressure flange. The parked edge must be invisible from below.
    box('rubber',-.926,1.111,3.357,.015,2.222,.032)
    # The fixed bottom bracket shields the chevrons on oblique approach.
    # End it on the chamber side of the track and clear of the glass.
    box('gun',-.921,.955,3.334,.144,.445,.041,.006)
    box('rubber',-.857,.955,3.31,.016,.438,.014)
    # Matching folded head, tucked between the upper bezel and guide.
    # Clear the shoe at 3.2505 m with a separate, shallower cap.
    box('gun',-.938,2.122,3.341,.194,.139,.048,.005)
    box('edge',-1.115,2.227,3.218,.423,.065,.042)
    box('gap',-1.097,2.226,3.266,.358,.053,.07)
    for h in (.791,1.097):
        with local((-.881,h,3.313),180):
            dial(0,0,0,.008,3)
    for y,h in ((.58,1.158),(2.162,.108)):
        box('gun',-.987,y,3.302,.138,h,.056)
        box('rubber',-.929,y,3.267,.019,h,.017)
    for y in (.161,.958,2.168):
        box('gun',-1.136,y,3.299,.315,.065,.046)
        for x in (-1.257,-1.023):
            with local((x,y,3.2755),180):dial(0,0,0,.019,3)
    # The four-step light trap and red seal run along the fixed header.
    box('gap',-.417,2.27,3.299,.776,.072,.073)
    box('gun',-.465,2.244,3.32,.931,.041,.082)
    box('black',-.061,2.23,3.23,.144,.029,.035)
    box('wine',-.505,2.274,3.251,.852,.033,.045)
    box('lamp_red',-.061,2.23,3.211,.123,.019,.012)
    with local((-1.453,0,3.364),-17):
        box('panel_map',0,1.66,0,.102,1.002,.086)
        box('wine',.029,1.66,-.048,.017,.976,.016)
        for y in (1.28,1.871):
            pin('black',.019,y,-.056,.014,.008)
        for y in (1.311,1.99):
            box('steel',.001,y,-.047,.094,.028,.019,.004)
            for u in (-.034,.034):
                with local((u,y,-.057),180):dial(0,0,0,.006,3)
    with local((-1.336,1.192,3.197),-194.8):
        box('gap',-.234,.426,-.051,.544,.905,.097,.008)
        box('black',-.234,.426,-.008,.519,.883,.014)
        # Machined bezel around the replaceable glass, with a folded return
        # to the backplate and flush spanner screws in the captive corners.
        box('gun',-.234,.426,-.109,.49,.84,.042)
        # Fixed returns behind the screen protect the blind side of the seal.
        box('gap',-.427,.425,-.117,.145,.874,.044)
        for y in (.096,.742):
            box('edge',-.23,y,-.156,.398,.052,.054,.005)
        for x in (-.488,.023):
            rect('steel',x,.424,.003,.003,.817)
        # Machined lip seats on the continuous rubber surround.
        box('black',-.23,.424,-.008,.5,.878,.014)
        ring('edge',octo(-.23,.424,.505,.878,.011),.002,.011,.009)
        for x in (-.475,.015):
            for y in (.02,.828):
                pin('steel',x,y,.005,.005,.003)
        with local(part='screen_status'):
            # Trapezoidal face inside the return, calibrated from the four glass corners.
            def ends(i):
                v=i/8
                return [(-.448-.011*v,.848*v),(.012-.013*v,.848*v)]
            for row in range(8):
                poly('screen_status',ends(row)+ends(row+1)[::-1],.001)

def shell():
    floor_lights(0,1.78,2.406,3.51,[-1.16,-.475,.21,.898])
    for side in (-1,1):
        box('plate_map',side*1.40,-.026,1.775,.412,.049,3.55)
        with local((side*1.596,0,1.775),-side*90):
            box('gap',0,1.42,-.041,3.554,2.842,.077)
            for x in (-1.16,0,1.16):
                pad(x,1.28,.022,1.141,1.895,.042,.069)
                pad(x,2.478,.022,1.141,.467,.042,.069)
                box('gun',x,.157,.047,1.13,.286,.104)
                for j in range(5):
                    with local((x-.5075+j*.225,.158,.101),-19,axis='Z'):
                        rect('gap',0,0,0,.034,.232)
                        rect('steel',.016,0,.001,.003,.224)
            # Recessed utilities, twin pressure feed sockets and manual cutoff.
            with local((.01,-.055,0)):
                pad(-.866,1.538,.095,.492,.234,.073,.025,'edge')
                for x in [-.99,-.75]:
                    dial(x,1.552,.201 if side>0 else .161,.068)
                    for s in (-1,1):
                        for j in (-1,1):pin('gap',x+s*.088,1.552+j*.086,.138,.009,.012)
                    # Socket shoulders seat the two feed pipes in the casting.
                    pin('gun',x,1.552,.165 if side>0 else .125,.068,.069,'z',24,open_ends=True)
                for y in (1.437,1.657):rect('red',-.842,y,.1319,.194,.01)
                box('edge',-.852,1.38,.089,.224,.132,.107,.007)
                for x in (-.892,-.813):
                    pin('black',x,1.191,.09,.034,.234,'y',open_ends=True)
                    pin('edge',x,1.011,.09,.04,.028,'y',open_ends=True)
                    for y in (1.049,1.304):
                        box('edge',x,y,.069,.069,.034,.108)
                    bar('black',(x,.989,.09),(x,1.076,.09),.048)
                    bar('edge',(x,1.31,.09),(x,1.396,.09),.052)
            for x in ((-.072,1.253) if side>0 else (.319,1.247)):
                box('black',x,.356,.178,.201,.712,.254)
                pts=[(x,.035,.191),(x,1.08,.191),(x,1.425,.295),(x,1.90,.194),(x,2.314,.194),(x,2.593,.52),(x,2.593,1.62)]
                for a,b in zip(pts,pts[1:]):bar('edge',a,b,.177,.24)
                box('gun',x,2.375,.356,.153,.158,.202)
                pin('gun',x,2.36 if x<.5 else 2.331,.455,.09,.076,'z',24)
                dial(x,2.36 if x<.5 else 2.331,.494,.086)
                if side>0 and x<.5:
                    pin('steel',x-.095,2.329,.452,.073,.035,'z',24)
                    pin('black',x-.095,2.329,.473,.036,.011,'z',24)
                # Recessed pivot on the web facing the chamber.
                if side>0 and x>.5:
                    axle=x+.041
                    # Tangent support behind the outboard bearing.
                    box('gun',x-.003,2.403,.246,.252,.189,.13,.013)
                    rect('edge',x-.013,2.305,.34,.154,.017)
                    pin('gap',axle,2.36,.342,.08,.097,'z',24,open_ends=True)
                    dial(axle,2.36,.3915,.08,2)
                    for j in range(6):
                        angle=j*pi/3
                        pin('gap',axle+.045*cos(angle),2.36+.045*sin(angle),.3916,.005,.001)
                if side>0 and x>.5:
                    # Folded support under the bearing. Its lip belongs behind
                    # the stem of the diffuser, not across the lens.
                    for step in (-1,1):
                        bar('steel',(x+.08*step,2.315,.344),(x+.08*step,2.262,.337),.024,.018)
                        bar('edge',(x+.08*step,2.262,.337),(x+.08*step,2.195,.366),.024,.018)
                for j in range(3):
                    h=1.686+j*.167
                    box('gap',x,h,.349-j*.042,.106,.116,.13)
                    if side>0:
                        for dy in (-.033,0,.033):
                            rect('gun',x,h+dy,.415-j*.042,.104,.008)
                if side>0:
                    for y in (1.546,2.146):
                        box('steel',x,y,.274,.133,.021,.15)
                        for dx in (-.048,.048):
                            pin('black',x+dx,y,.357,.006,.01)
                for y in (.314,1.096,2.29):
                    for j in (-1,1):pin('gap',x+j*.056,y,.342,.01,.014)
                for j in (-1,1):
                    bar('steel',(x+j*.067,1.15,.219),(x+j*.067,1.428,.319),.018)
                    bar('gun',(x+j*.067,1.428,.319),(x+j*.067,2.291,.23),.018)
                if side>0 and x<0:
                    poly('lamp_strip',[(x-.055,.08),(x+.058,.08),(x+.059,1.13),(x+.024,1.546),(x-.064,1.424)],.361,.022)
                else:
                    box('lamp_strip',x,.671,.359,.096,1.206,.025,.004)
                for i in (-1,1):bar('trim',(x+i*.069,.166,.329),(x+i*.069,1.317,.329),.024)
                box('gun',x,2.54,.927,.116,.038,.493)
                if side>0:
                    bar('edge',(x,2.284,.355),(x,2.417,.382),.13,.144)
                    bar('edge',(x,2.416,.382),(x,2.447,.533),.147,.16)
            pad(.91,1.351,.09,.36,.468,.093,.049,'gun')
            for j in range(2):pin('lamp_red',.809+.14*j,1.472,.157,.03,.046)
            pin('gap',.884,1.291,.164,.081,.054,'z',24,open_ends=True)
            dial(.884,1.291,.192,.081,3)
            for s in (-1,1):
                ring('steel',octo(.809 if s<0 else .949,1.472,.082,.082,.021),.152,.013,.012)
            for x in (-1.3,1.3):
                pad(x,.159,.093,.413,.291,.089,.037,'gun')
                rect('tape',x,.155,.141,.184,.051)
    box('gun',0,2.828,1.775,3.26,.09,3.55)
    for z in (.624,1.78,2.942):
        box('panel_map',0,2.768,z,2.936,.071,1.145)
        for s in (-1,1):
            box('black',.806*s,2.723,z,.621,.04,.117)
            box('gun',.806*s,2.697,z,.592,.013,.086)
    # Relief in the chamber's port side and heavy ring next to the inner door.
    for s in (-1,1):
        box('gun',s*1.54,1.37,2.822,.172,2.742,.176)
        box('steel',s*1.447,1.37,2.822,.041,2.74,.177)
        with local((s*1.422,1.555,2.821),-90*s):
            a=octo(0,0,.202,.895,.078)
            ring('red',a,0,.035,.033)
            poly('wine',[(x*.75,y*.915) for x,y in a],-.019)
            ring('lamp_red',a,.001,0,.006)
    arch(2.864,1.467,2.598,.27,.343,.027,.111,.157,'edge')
    arch(.138,1.445,2.764,.39,.366,.024,.094,.129,'edge')
    # Canted duplex feed and scalloped hatch carry the paired overhead slots of 19.
    for s in (-1,1):
        for z,x in ((.979,.965),(2.313,1.327)):
            box('black',s*x,2.656,z,.232,.166,.804)
            with local((s*x,2.576 if z>1.5 else 2.568,z),9*s):
                box('gun',0,0,0,.173,.089 if z<1.5 else .068,.796)
                for end in (-1,1):
                    box('edge',0,-.017,.394*end,.184,.062,.027)
            with local((s*x,2.495 if z<1.5 else 2.534,z),9*s):
                box('rubber',0,.018,0,.149,.038,.784)
                for sign in (-1,1):
                    box('gap',sign*.043,-.002,0,.006,.018,.703)

                box('lamp_strip',0,-.006,0,.079,.014,.711 if z<1.5 else .748)
                for edge in (-1,1):
                    box('steel',.052*edge,0,0,.014,.026,.724 if z<1.5 else .792)
                    box('gun',0,-.004,edge*(.366 if z<1.5 else .374),.128,.029,.019)
                    with local((0,-.019,edge*(.366 if z<1.5 else .374)),-90,axis='X'):
                        rect('chrome',0,0,0,.067,.006)
                        for u in (-.048,.048):
                            dial(u,0,.0006,.007,3)
                for h in (-.351,.351) if z<1.5 else (-.37,.37):
                    box('trim',0,-.009,h,.086,.007,.006)
        # Three-section pressure hoop flanking the station, including the step in 20
        with local((0,0,2.772)):
            if s<0:continue
            # Mitred ring with a recessed optical channel and a solid backing web.
            profile=[(.858,.076),(.873,1.04),(1.008,1.524),(1.008,1.554),(.736,2.046)]
            for left,right,depth,thick,paint in [
                (0,.403,.031,.217,'gun'),(.008,.042,-.094,.031,'chrome'),
                (.043,.103,-.105,.048,'edge'),(.103,.116,-.102,.029,'gun'),
                (.116,.243,-.099,.035,'steel'),(.243,.249,-.106,.015,'gap'),(.249,.265,-.099,.035,'edge'),(.265,.378,-.086,.021,'gun')]:
                def rail(offset):
                    return [(x+offset,y) for x,y in profile]
                poly(paint,rail(left)+rail(right)[::-1],depth,thick)
            for i in range(3):
                with local((1.142-i*.068,1.575+i*.144,-.133),26,axis='Z'):
                    rect('gap',0,0,0,.074,.117)
                    rect('edge',0,-.058,.002,.076,.009)
            track=[(1.133,.844),(1.129,.954),(1.177,1.011),(1.174,1.15)]
            for m,w,z in [('black',.089,-.145),('lamp_strip',.042,-.159)]:
                poly(m,[(x-w/2,y) for x,y in track]+[(x+w/2,y) for x,y in reversed(track)],z,.024)
            poly('lamp_strip',[(1.145,1.717),(1.149,1.769),(1.177,1.757),(1.163,1.721)],-.143)
            pad(1.452,1.452,-.098,.181,.449,.069,.022,'gun')
            rect('gap',1.453,1.466,-.135,.14,.41)
            for i in range(4):rect('steel',1.447,1.349+i*.034,-.136,.089,.007)
            pin('gold',1.433,1.31,-.139,.024,.01)
            rect('lamp_pin',1.433,1.31,-.146,.027,.015)
            poly('gun',[(1.039,.59),(1.554,.59),(1.554,1.27),(1.164,1.27),(1.044,1.042)],-.092,.069)
            box('gun',1.411,1.406,-.035,.305,.554,.094)
            # Captive outer trim screws and a set of stepped louvres.
            for j in range(6):
                y=1.02+j*.077
                for x in (1.241,1.384):
                    pin('steel',x,y,-.139,.008,.018)
            for j in range(3):
                with local((1.121-.068*j,1.581+.144*j,-.136),26,axis='Z'):
                    for q in (-1,1):
                        rect('gun',0,q*.036,.001,.067,.008)
    # Maintenance bin at the return of the wall in 19.
    with local((1.264,0,2.634),-90):
        box('panel_map',.005,.356,.013,.54,.711,.339,.011)
        box('edge',0,.619,.204,.254,.047,.053,.007)
        rect('gap',0,.616,.232,.211,.015)
        pad(0,.351,.184,.469,.606,.013,.061,'gun')
        rect('paper',0,.502,.201,.206,.063)
        for i in range(8):rect('gap',-.081+i*.022,.501,.203,.009,.044)
        dial(0,.339,.204,.087,3)
    bulkhead(False)
    bulkhead(True)
    station()
    box('gun',-1.514,1.399,3.167,.255,2.79,.16)
    box('edge',-1.404,1.442,3.095,.071,2.801,.067)
    # Caution plaque and manual override beside the inner door.
    with local((1.694,1.054,3.797)):
        box('gun',0,0,-.024,.275,.21,.092,.009)
        a=octo(0,0,.308,.251,.043)
        poly('gun',a,.023)
        ring('red',a,.024,0,.014)
        label('MCRN',0,.032,.027,.045)
        label('TACHI',0,-.03,.027,.045)
    # Three-dimensional airlock stores in the blind corner at +X.
    with local((.851,0,1.055),-2):
        for row in range(2):
            for col in range(2):
                with local((.473*col,.397*row,0)):
                    box('panel_map',0,.198,0,.461,.391,.473,.009)
                    box('edge',0,.27,.244,.231,.092,.021)
                    box('gap',0,.27,.256,.187,.052,.009)
                    box('gun',0,.293,.264,.16,.016,.018,.004)
                    for y in (.048,.336):
                        box('gun',0,y,0,.47,.046,.477)
                    rect('steel',0,.291,.274,.136,.003)
                    rect('tape',0,.111,.243,.218,.069)
        for j in range(6):
            box('rubber',-.207+.178*j,.389,.26,.015,.785,.016)
    for i in range(2):
        with local((1.077,.13+i*.222,2.523),-8):
            for x in (-.36,.36):
                box('rubber',x,-.116,0,.101,.042,.46,.004)
            box('tape',0,0,0,.93,.204,.631,.022)
            box('panel_map',0,.064,0,.947,.064,.647)
            box('blue',0,.108,0,.905,.036,.619)
            for x in (-.394,-.056,.052,.394):
                box('red',x,.133,0,.027,.014,.618)
            for x in (-.221,.221):
                box('wine',x,.134,0,.075,.008,.062)
            # Webbing passes through the two latch keepers on the near lip.
            with local((0,0,.319)):
                for x in (-.241,.241):
                    pad(x,.002,.001,.165,.115,.022,.013,'gun','steel')
                    box('black',x,.012,.014,.106,.044,.012)
                    box('edge',x,.026,.023,.09,.021,.018,.004)
                    rect('tape',x,-.028,.014,.06,.013)

def collar():
    for z in (-.364,-.89):
        arch(z,1.612,2.629,.774,.569,.022,.158,.164,'gun')
        arch(z-.084,1.587,2.604,.762,.551,.024,.059,.042,'steel')
    box('plate_map',0,-.037,-.53,3.18,.073,1.07)
    for sign in (-1,1):
        # Captive flanges either side of the concertina.
        for h in (.601,1.803):
            rect('steel',sign*1.513,h,-1.175,.029,.429)
            for end in (-1,1):
                rect('gap',sign*1.513,h+end*.189,-1.18,.033,.013)
        # Fluted blue return and captive clamp plates inside the docking rail.
        box('edge',sign*1.968,1.279,-1.112,.743,2.486,.028)
        box('edge',sign*1.649,1.269,-1.145,.038,2.33,.038)
        for yy in (.717,1.297,1.972):
            box('gun',sign*1.679,yy,-1.17,.064,.048,.031)
            pin('chrome',sign*1.679,yy,-1.195,.012,.024,'z',24)
        for i in range(3):
            x=sign*(1.71+i*.277)
            box('gun',x,1.258,-1.136,.019,2.447,.014)
            for y in (.371,1.119,1.836):
                rect('edge',x,y,-1.16,.055,.04)
                pin('black',x,y,-1.164,.009,.01)
        # Dark rubber expansion pleats, return panels and red rails at the docking lip.
        for j in range(4):
            box('gap',1.407*sign,1.173,-.134-j*.227,.043,1.777,.021)
        for j in range(4):
            box('gap',sign*(1.98+j*.17),1.269,-1.012,.05,2.55,.127)
        box('panel_map',sign*2.76,1.319,-1.034,.621,2.642,.066)
        box('edge',sign*2.474,1.343,-1.098,.038,2.67,.06)
        box('chrome',sign*2.517,1.343,-1.098,.019,2.67,.057)
        for x in (1.834,2.263):
            box('edge',sign*x,1.33,-1.097,.055,2.406,.049)
            rect('black',sign*x,1.33,-1.124,.014,2.395)
            for y in (.56,1.334,2.112):
                pin('gun',sign*x,y,-1.13,.013,.012)
        for y in (.292,.524,2.184):
            box('gun',sign*2.632,y,-1.097,.714,.023,.087)
    with local((0,0,-1.158),180):
        for s in (-1,1):
            for y,ye in [(1.663,1.739),(.877,.243)]:
                # Shift the inner saddle along its return, keeping the
                # runner, the screws and the diagonal socket on one datum.
                root_x=1.411 if y>1 else 1.315
                a,b=(s*root_x,y,.018),(s*2.81,ye,.018)
                box('gap',s*root_x,y,.029,.146,.152,.076)
                for dy in (-.051,.051):
                    rect('steel',s*root_x,y+dy,.068,.104,.008)
                    for dd in (-1,1):pin('gun',s*(root_x-.003)+.038*dd,y+dy,.069,.008,.004)
                bar('steel',a,b,.111,.105)
                # Back each docking bar at the folded sheet return.
                for step in (.11,.88):
                    u=s*(root_x+(2.81-root_x)*step)
                    height=y+(ye-y)*step
                    box('gun',u,height,-.046,.122,.134,.048,.007)

                # Retaining straps across the socket and its replaceable runner.
                for step in (0,.38,.81):
                    h=y+(ye-y)*step
                    u=s*(root_x+(2.81-root_x)*step)
                    # A spring clip folds around the full width of the runner.
                    box('edge',u,h,.072,.037,.122,.014)
                    rect('chrome',u,h,.0795,.019,.107)
                    for dy in (-.037,.037):
                        pin('black',u,h+dy,.08,.006,.003)
                bar('red',(a[0],y,.074),(b[0],ye,.074),.035,.012)
                bar('wine',(a[0],y-.013,.082),(b[0],ye-.013,.082),.006,.002)
                bar('steel',(a[0],y-.041,.078),(b[0],ye-.041,.078),.012,.009)
                bar('gap',(a[0],y+.036,.074),(b[0],ye+.036,.074),.009,.007)
                for k in range(4):
                    for offset in (-.043,.043):
                        pin('gap',s*(root_x+(2.81-root_x)*(.134+.145*k)),y+offset+(ye-y)*(.08+.15*k),.08,.009,.009)
    arch(-1.04,1.66,2.843,.814,.761,.021,.142,.09,'steel')
    arch(-1.119,1.66,2.843,.814,.761,.022,.032,.069,'edge')
    for t in (-1,1):
        box('panel_map',t*1.892,1.265,-.932,.535,2.54,.257)
        for x in (1.404,1.468):
            box('edge',x*t,1.24,-.147,.071,2.483,.18)
        rect('lamp_strip',t*1.455,1.204,-1.063,.036,1.038)
    box('gun',0,2.864,-.52,6.7,.62,1.05)
    box('edge',0,2.877,-1.026,6.11,.424,.094)
    box('panel_map',0,2.604,-.51,2.563,.066,.94)
    box('edge',0,2.512,-.044,2.845,.106,.125)
    for side in (-1,1):
        box('gap',side*.593,2.412,-.144,1.081,.026,.034)
        box('steel',side*.478,2.364,-.144,.801,.014,.035)
        for i in range(4):
            pin('gun',side*(.193+i*.223),2.451,-.137,.014,.031)
    box('black',0,2.603,-1.153,1.556,.26,.054)
    box('plate_map',0,2.589,-1.184,1.397,.18,.022)
    box('red',0,2.589,-1.196,.033,.185,.009)
    box('gun',0,2.404,-.123,1.938,.041,.043)
    for s in (-1,1):
        for m,y in [('black',2.224),('steel',2.245)]:
            a=[(0,y+.118),(.664,y+.118),(.735,y+.051),(1.343,y-.067),(1.52,y-.214)]
            for p,q in zip(a,a[1:]):bar(m,(p[0]*s,p[1],-.168),(q[0]*s,q[1],-.168),.017,.022)
    rect('steel',0,2.388,-.147,1.267,.012)
    for s in (-1,1):
        box('edge',s*1.649,1.6,-1.068,.116,2.616,.162)
        box('edge',s*1.359,1.242,-.141,.085,1.604,.087)
        box('gun',s*1.381,1.218,-.192,.044,1.337,.044)
        box('gun',s*1.462,1.312,-.718,.07,2.393,.718)
        box('chrome',s*1.421,1.185,-.716,.018,2.331,.712)
        for y in (1.635,1.322,.598,.238):
            with local((s*1.603,y,-1.17),180):
                dial(0,0,0,.035,3)
        bar('steel',(s*1.392,1.747,-1.178),(s*2.032,2.517,-1.181),.039,.038)
        bar('steel',(s*1.39,.664,-1.178),(s*1.901,.126,-1.181),.039,.038)
        with local((s*1.61,0,-.522),90*s):
            for y in (.37,.941,1.756,2.231):
                rect('gap',0,y,.015,.902,.019)
        for p,q in [((1.383,1.747,-1.121),(2.012,2.51,-1.136)),((1.366,.644,-1.121),(1.88,.101,-1.136))]:
            bar('edge',(s*p[0],p[1],p[2]),(s*q[0],q[1],q[2]),.094,.116)
    box('panel_map',0,2.702,-.52,3.24,.175,1.05)
    for s in [-1,1]:
        box('edge',s*2.28,1.33,-.5,1.48,2.94,.973)
        box('gun',s*1.609,1.29,-.52,.133,2.774,1.044)
        for x in (.041,1.544):
            box('red',x*s,2.565,-.53,.055,.031,.971)


store_room()
# Outboard bench light, flared lens and folded sheet return. In room
# coordinates so the housing registers to the lip of the illuminated deck.
box('gun',-.407,1.453,7.751,.311,1.836,.208,.018)
# Put the interlock on the aisle face of the projecting store upright.
# A rubber bed and two pairs of captive screws seat against the blade.
with local((-.407,1.494,7.647),180):
    box('rubber',0,.025,.006,.293,.284,.017,.008)
    pad(0,-.039,.026,.306,.109,.029,.016,'gun','edge')
    rect('black',0,-.039,.042,.285,.081)
    label('STORES - SEALED',0,-.039,.043,.023,stretch=1.055)
    for u in (-.136,.136):
        for height in (-.073,-.006):
            dial(u,height,.043,.006,3)
    box('gun',0,.087,.022,.183,.117,.032,.009)
    box('black',0,.087,.036,.156,.083,.014,.006)
    box('lamp_red',0,.087,.05,.119,.038,.019,.005)
    for u in (-.121,.121):
        for height in (.07,.109):
            dial(u,height,.015,.008,3)

    # Flush reveal lands on the chamfer. The escutcheon covers its centre.
    for y,span in ((.961,.808),(1.992,.68)):
        pad(0,y-1.494,.002,.267,span,.009,.023,'panel_map','edge')
        for u in (-.112,.112):
            for sign in (-1,1):
                dial(u,y-1.494+sign*(span/2-.026),.008,.009,3)
    for side in (-1,1):
        box('steel',side*.137,-.04,.009,.012,1.798,.018,.003)
    for cy in (.731,2.167):
        with local((-.143,cy-1.494,.017)):
            box('gun',.036,0,-.003,.096,.142,.022,.006)
            for sign in (-1,1):
                dial(.057,sign*.046,.009,.009,3)
            pin('chrome',0,0,0,.014,.165,'y',24)
            pin('black',0,0,0, .017,.067,'y',24,open_ends=True)
            for sign in (-1,1):
                box('edge',-.025,sign*.052,-.019,.052,.033,.054,.004)
        with local((.109,cy-1.494,.015)):
            box('black',0,0,-.005,.039,.109,.019,.005)
            rect('edge',0,0,.005,.019,.088)
            for t in (-.035,.035):
                dial(0,t,.006,.006,3)
    # Manual release in a recessed, clipped housing below the indicator.
    pad(0,-.284,.012,.204,.289,.025,.026,'gun','steel')
    rect('black',0,-.284,.026,.147,.229)
    for h in (-.37,-.2):
        box('edge',0,h,.043,.089,.031,.038,.005)
    box('trim',0,-.285,.062,.042,.197,.033,.008)
    rect('yellow',0,-.255,.079,.041,.012)
    for j in range(3):
        rect('black',0,-.298-j*.017,.079,.039,.006)
    for u in (-.079,.079):
        for v in (-.393,-.175):
            dial(u,v,.026,.008,3)
    for sign in (-1,1):
        box('steel',0,-.284+sign*.066,.080,.041,.005,.002)


for h in (1.144,1.969):
    box('black',-.564,h,7.733,.025,.051,.185)
    box('steel',-.577,h,7.733,.011,.019,.184)
# Inset bezel and paired clips. Keep them behind the diffuser.
for sign in (-1,1):
    box('edge',-.564,1.54,7.751+.085*sign,.022,.894,.021)
    for y in (1.21,1.89):
        with local((-.576,y,7.751+.084*sign),-90):
            dial(0,0,0,.011,3)
box('edge',-.569,1.514,7.741,.027,1.114,.161)
with local((-.587,0,7.738),-90):
    poly('lamp_strip',[(-.048,1.114),(.024,1.114),(.074,1.997),(.002,1.997)],.006,.009)
    for side in (-1,1):
        bar('edge',(.048*side-.021,1.077,.008),(.048*side+.04,1.994,.008),.009)
    for h in (.977,2.059):
        rect('steel',0,h,.008,.156,.023)
        for i in (-1,1):pin('black',i*.059,h,.009,.007,.002)
# Undercut foot: the upright folds back into a stainless toe shoe, leaving
# the last cells visible. The concealed marker lights the outer margin.
box('gun',-.359,.222,7.797,.175,.427,.121)
box('steel',-.457,.207,7.802,.028,.018,.141)
# Cast foot under the projecting store stile. The tongue ties back to
# the inner frame. The front lip stops short of the illuminated cells.
box('rubber',-.356,.008,7.819,.307,.016,.237,.018)
box('edge',-.356,.024,7.819,.303,.018,.233,.017)
box('gun',-.357,.066,7.797,.202,.074,.146,.019)
box('steel',-.357,.102,7.797,.207,.014,.155,.013)
with local((-.356,.034,7.819),-90,axis='X'):
    for i in (-1,1):
        for j in (-1,1):
            box('gun',i*.124,j*.089,.004,.039,.036,.011)
            dial(i*.124,j*.089,.010,.017,3)
with local((-.357,.069,7.7236),180):
    for i in (-1,1):dial(i*.064,0,0,.014,3)
    rect('yellow',0,0,.001,.054,.009)

box('lamp_strip',-.414,.071,7.753,.045,.014,.056)
with local((-.458,0,7.73),-90):
    poly('edge',[(.012,.12),(.105,.135),(.105,.534),(-.065,.894),(-.069,.771),(.012,.47)],.006,.017)
    for h in (.167,.412):
        pin('black',.066,h,.017,.01,.012)

box('edge',-.566,1.519,7.65,.031,1.22,.035)
box('gun',-.303,1.36,7.916,.177,2.282,.108)
box('edge',-.405,1.37,7.904,.03,2.294,.037)
shell()
collar()
# Return strip on each sloping collar member, facing the approaching ship.
with local((0,0,-1.19),180):
    for side in (-1,1):
        for a,b in [((1.336,1.688),(1.99,2.47)),((1.39,.626),(1.846,.108))]:
            bar('edge',(side*a[0],a[1],-.098),(side*b[0],b[1],-.098),.016,.009)
        # Inner collar cheeks, with a stepped bearing and two horizontal keys.
        # The thin panels sit outboard of the slider and behind the docking bars.
        rect('gun',side*1.27,1.1875,.012,.209,1.095)
        for y0 in (1.056,1.178):
            rect('gap',side*1.27,y0,.017,.209,.027)
            rect('edge',side*1.27,y0+.015,.018,.209,.005)
        poly('gun',[(side*u,v) for u,v in [(1.237,1.679),(1.876,2.451),(.847,2.451),(.717,2.328),(1.241,2.328)]],.006)
        rect('gun',side*1.349,2.131,.008,.38,.49)
        poly('gap',[(side*u,v) for u,v in [(1.157,1.666),(1.699,2.31),(1.172,2.31),(1.128,2.226)]],.013)
        for y0 in (1.249,1.41,1.571):
            rect('gap',side*1.137,y0,.023,.033,.028)
        # Return leading into the upper and lower chamfer.
        for a,b,h in [((1.173,1.651),(1.808,2.385),.124),((1.173,.749),(1.671,.201),.125)]:
            bar('gun',(side*a[0],a[1],-.046),(side*b[0],b[1],-.046),h,.097)
        for paint,radius,z0 in [('gap',.067,-.032),('edge',.042,-.019),('black',.027,-.007)]:
            if paint=='gap':dial(side*1.41,2.282,.021,radius)
        for y in (.833,1.654):
            box('steel',side*1.461,y,-.036,.141,.136,.102,.009)
            dial(side*1.461,y,.0165,.044,3)
        # Inboard mitre on the other face of the joint. A docking bar
        # terminates between two inclined webs at each cheek.
        for u,v,x1,y1 in [(1.465,1.654,.956,2.265),(1.469,.833,.937,.274)]:
            bar('gun',(side*u,v,-.051),(side*x1,y1,-.051),.099,.078)
            bar('edge',(side*u,v,-.002),(side*x1,y1,-.002),.067,.019)
            # Polished folds on the paired channels.
            bar('chrome',(side*(u-.035),v,.025),(side*(x1-.035),y1,.025),.014,.007)
            bar('steel',(side*(u+.037),v+.005,.015),(side*(x1+.037),y1,.015),.014,.009)
            bar('gap',(side*(u-.035),v,-.002),(side*(x1-.035),y1,-.002),.013,.009)
        for h in (1.541,.923):
            rect('rubber',side*1.48,h,.021,.098,.066)
            rect('steel',side*1.48,h+.022,.022,.089,.008)
        # Removable diagonal stiffeners with folded flanges and two end saddles.
        for x,y,dx,dy in [(1.461,1.697,.622,.74),(1.465,.827,.574,-.586)]:
            with local((side*x,y,.024),-side*math.degrees(math.atan2(dx,dy)),axis='Z'):
                length=math.hypot(dx,dy)
                rect('steel',.028,length/2,.019,.007,length)
                box('edge',0,length/2,0,.141,length,.029)
                rect('gap',0,length/2,.016,.081,length)
                rect('chrome',-.064,length/2,.017,.014,length)
                for u in (-.072,.072):
                    rect('steel',u,length/2,.016,.009,length)
                for v in (.09,length-.09):
                    box('edge',0,v,.016,.127,.036,.014)
                    for u in (-.048,.048):
                        pin('black',u,v,.025,.009,.006)
buried_faces()

def remove_boxed_faces():
    # Only sample within a single rigid assembly. Doors, lids, glazing and
    # neighbouring parts can all move away and must never serve as occluders.
    from mathutils.bvhtree import BVHTree
    directions=[Vector((a,b,c)).normalized() for a in (-1,0,1)
                for b in (-1,0,1) for c in (-1,0,1) if a or b or c]
    for owner in ('lockers',*suit_frames):
        surfaces=[body for (part,m),group in pieces.items() if part==owner
                  and not m.startswith(('lamp','screen','fitting','glass','locker_'))
                  for body in group if body.faces]
        vertices=[]
        polygons=[]
        for body in surfaces:
            body.normal_update()
            body.verts.index_update()
            start=len(vertices)
            vertices.extend(v.co.copy() for v in body.verts)
            polygons.extend([start+v.index for v in f.verts] for f in body.faces)
        tree=BVHTree.FromPolygons(vertices,polygons)
        def exposed(face):
            n=face.normal
            centre=face.calc_center_median()
            offset=n*.000035
            for pt in [centre]+[v.co.lerp(centre,.03) for v in face.verts]:
                start=pt+offset
                for d in directions:
                    if d.dot(n)>.02 and tree.ray_cast(start,d,.65 if owner=='lockers' else .35)[0] is None:
                        return True
            return False
        for body in surfaces:
            # Collect before removal so a cut does not mask its neighbours.
            hidden=[f for f in body.faces if not all(len(e.link_faces)==1 for e in f.edges)
                    and not exposed(f)]
            for f in hidden:body.faces.remove(f)

remove_boxed_faces()
# Build each ray index before kit.join consumes the component meshes.
for part,frame in suit_frames.items():
    from mathutils.bvhtree import BVHTree
    inv=frame.inverted()
    verts=[]
    faces=[]
    for (owner,paint),bodies in pieces.items():
        if owner!=part:continue
        for body in bodies:
            for face in body.faces:
                if all(len(e.link_faces)==1 for e in face.edges):continue
                faces.append(list(range(len(verts),len(verts)+len(face.verts))))
                verts.extend([inv @ v.co for v in face.verts])
    skin_cache[part]=BVHTree.FromPolygons(verts,faces)
# Moving clearance envelopes from the round 100 packed accessors. Fit the
# connected skin, including its atlas coordinates, before projecting decals.
limits=[[2.664794921875,3.8203125,3.173583984375,4.466796875],[2.653076171875,4.94091796875,3.113525390625,5.63525390625],[2.6502685546875,5.71826171875,3.118896484375,6.410888671875],[2.64892578125,6.539306640625,3.1214599609375,7.230712890625],[2.22259521484375,7.44775390625,2.777099609375,8.048583984375]]
for i,(x0,z0,x1,z1) in enumerate(limits):
    owner='suit_'+str(i+1)
    vertices=[v for (n,_),group in pieces.items() if n==owner for bm in group for v in bm.verts]
    xz=np.array([(v.co.x,v.co.z) for v in vertices])
    left,bottom=xz.min(0)
    right,top=xz.max(0)
    for v in vertices:
        x,y,z=v.co
        v.co.x=x0+(x-left)*(x1-x0)/(right-left)
        v.co.z=z0+(z-bottom)*(z1-z0)/(top-bottom)
        key=(owner,round(x,4),round(y,4),round(z,4))
        if key in stamps:
            stamps[owner,*[round(t,4) for t in v.co]]=stamps[key]

for (part,material),parts in pieces.items():
    bm=kit.join(*parts)
    if part.startswith('suit_') and material!='fitting_map':
        # Clip decals to the actual surface, including the side bays where
        # a flat stripe spanning a curved shoulder otherwise hangs in air.
        for f in bm.faces:
            if all(len(e.link_faces)==1 for e in f.edges):
                for v in f.verts:
                    u=suit_frames[part].inverted() @ v.co
                    hit=skin_cache[part].ray_cast(Vector((u.x,u.y,.34)),Vector((0,0,-1)),.59)[0]
                    if hit is not None and abs(hit.z-u.z)<.062:
                        u.z=hit.z+.001
                        v.co=suit_frames[part] @ u
    if part=='door_inner_R':
        # The parked seal must slide behind the canted screen even at
        # the near corner. Keep full throw at the overhead guide only.
        for v in bm.verts:
            depth=3.55-v.co.z
            if depth>.061 and v.co.y<2.226:
                # Keep the flush screw impressions on the compressed skin.
                key=(part,*[round(a,4) for a in v.co])
                v.co.z=3.55-(.061+.40*(depth-.061))
                if v.co.x>-.926 and v.co.y<1.25:
                    # The service shoe is shallower here. Retain the order
                    # of its separate face details instead of flattening them.
                    v.co.z=3.404+.48*(v.co.z-3.379)
                if material=='fitting_map':
                    stamps[part,*[round(a,4) for a in v.co]]=stamps[key]
    # Reverse the flat decals facing the other side of each sliding panel.
    if part.startswith('door'):
        for f in bm.faces:
            f.normal_update()
            if all(len(e.link_faces)==1 for e in f.edges) and f.normal.z*(f.calc_center_median().z-(3.55 if 'inner' in part else 0))<0:
                f.normal_flip()
    model.add(part,material,bm,smooth=58 if part.startswith('suit_') else 38)
count=model.finish()
print('TRIANGLES',sum(count.values()),count,flush=True)
for ob in model.made.values():
    mesh=ob.data
    if mesh is None:continue
    data=mesh.color_attributes['shade'].data
    uv=mesh.uv_layers.active.data
    for face in mesh.polygons:
        m=mesh.materials[face.material_index]
        if m.name=='screen_status':
            xs=[mesh.vertices[i].co.x for i in face.vertices]
            # Separate horizontal scales for the two edges of each tapered band.
            left=max(xs)
            right=min(xs)
        for k in face.loop_indices:
            s=1 if m.name.startswith(('lamp','screen')) else .29+.71*data[k].color[0]
            color=(s,s,s,1.)
            if m.name in ('plate_map','gun','rubber','steel','edge','trim','panel_map','chrome','red'):
                x,depth,y=mesh.vertices[mesh.loops[k].vertex_index].co
                z=-depth
                # Same satin steel on the fixed apron, cut-outs and lift-out plate.
                if m.name=='plate_map' and 3.54 < -face.center.y < 6.407 and y<.01 and face.center.x<-.90:
                    s=.94
                    color=(s*.77,s*.92,s,1.)
                    if z>6.405:color=(.82,.98,1.,1.)

                elif z>3.55 and y<2.45:
                    # Reflected light from the upright diffusers and lens groups.
                    rail=math.exp(-((x-1.26)**2+(z-3.97)**2)/.49)+math.exp(-((x-.12)**2+(z-7.74)**2)/.54)
                    wash=math.exp(-((x-.014)/1.48)**2-((z-5.94)/1.68)**2-y*3)
                    glow=min(1,rail+.85*wash)
                    if m.name=='plate_map':
                        # Nearest edge of each paired array, in room coordinates.
                        dx=max(0,-.86-x,x-1.47)
                        dz=min(abs(z-a) for a in (5.574,6.205,6.841))
                        glow=min(1,rail+1.24*math.exp(-dx*dx/.69-dz*dz/.24))
                        # Soft falloff across the bright rim at the bench rail.
                        apron=math.exp(-((x+.475)/.55)**2-((z-6.83)/1.49)**2)
                        s=min(1,s*(1+.78*glow+.64*apron))
                    color=(s*(1-.67*glow),min(1,s*(1+.43*glow)),min(1,s*(1+.78*glow)),1.)
                if y<.012 and 4.97<z<7.16 and -1.15<x<1.67:
                    color=(s*.19,min(1,s*2.13),min(1,s*2.3),1.)
                if -1.243 <= z < -.25:
                    color=(max(.31,s*.68),max(.72,s),max(.89,s),1.)
                if m.name in ('red','steel','chrome') and -1.243<=z<-1.08 and abs(x)>1.38:
                    color=(.93,.83,.865,1.)
            if m.name=='wine' and ob.name=='door_inner_R':
                color=(max(.86,s),.35,.52,1.)
            if m.name=='yellow' and ob.name.startswith('door_inner'):
                color=(s*.96,s*.85,s*.645,1.)
            if m.name=='ivory' and ob.name.startswith('door_inner'):
                color=(s*.287,s*.801,s,1.)
            if ob.name.startswith('suit_') and m.name in ('shell','glass','chrome','edge','steel'):
                s*=.62
            if ob.name.startswith('suit_') and m.name in ('armor','shell','gun','edge','steel','trim'):
                # Cold edge return around the pauldron and helmet rings.
                normal=mesh.vertices[mesh.loops[k].vertex_index].normal
                high=mesh.vertices[mesh.loops[k].vertex_index].co.z
                rim=max(0,normal.z)*max(0,min(1,(high-1.22)*3))
                color=(s*(.14+.53*rim),s*(.29+.71*rim),s*(.32+.65*rim),1.)
            if ob.name.startswith('suit_') and m.name in ('shell','armor','gun','trim','steel'):
                # Cold bounce from each light tray down to the knee.
                h=mesh.vertices[mesh.loops[k].vertex_index].co.z
                gain=1+.68*math.exp(-((h-.885)/.198)**2)
                color=(color[0]*gain,color[1]*gain,color[2]*gain,1.)
            data[k].color=color
            if m.name=='fitting_map':
                x,d,y=mesh.vertices[mesh.loops[k].vertex_index].co
                key=(ob.name,round(x,4),round(y,4),round(-d,4))
                if key not in stamps:
                    # The kit joins float32 meshes and may cross a rounding
                    # boundary. Only accept vertices within 120 microns.
                    match=min((k for k in stamps if k[0]==ob.name),
                              key=lambda k:math.dist(k[1:],(x,y,-d)))
                    assert math.dist(match[1:],(x,y,-d))<.00012,(key,match)
                    key=match
                uv[k].uv=tuple(a/1024 for a in stamps[key])
            if m.name=='lamp_bay':
                pos=mesh.vertices[mesh.loops[k].vertex_index].co
                along=Vector((-face.normal.y,face.normal.x,0))
                uv[k].uv=(.25+.54*(pos-face.center).dot(along),.755+.224*(pos.z-.1045)/2.235)
            if m.name=='lamp_deck':
                a=mesh.vertices[mesh.loops[k].vertex_index].co
                if -a.y>3.55:
                    uv[k].uv=((.90+(-a.y-6.05))/3.56,.025+.69*(.5+(2.65-a.x)/1.9))
                else:
                    # Wrap at the centre of a dark land between adjacent wells.
                    cy=face.center.y
                    uv[k].uv=(.75+.236*a.x,.75+.25*((a.y-cy)/.46+.5))
            if m.name=='screen_status':
                pos=mesh.vertices[mesh.loops[k].vertex_index].co
                v=(pos.z-1.192)/.848
                u=float(pos.x<(left+right)*.5)
                uv[k].uv=(.5*(.021+.955*u-.044*(1-v)**2),.012+.984*v-.008*math.sin(pi*v))

if 'round' not in args or 'pack' in args:
    # Keep the paint swatch available to the game's untextured material path.
    import json,struct
    from pathlib import Path
    output=Path(HERE).parent/'lockers.glb'
    model.write(str(output))
    blob=output.read_bytes()
    end=20+struct.unpack_from('<I',blob,12)[0]
    doc=json.loads(blob[20:end])
    for mat in doc['materials']:
        key=mat['name']
        if not key.startswith(('lamp','screen')):
            pbr=mat.setdefault('pbrMetallicRoughness',{})
            alpha=pbr.get('baseColorFactor',[1]*4)[3]
            pbr['baseColorFactor']=[*lin(colors[key]),alpha]
    chunk=json.dumps(doc,separators=(',',':')).encode()
    chunk+=b' '*(-len(chunk)%4)
    output.write_bytes(struct.pack('<4sIII4s',b'glTF',2,20+len(chunk)+len(blob)-end,len(chunk),b'JSON')+chunk+blob[end:])
if 'round' in args:
    # eye, yaw from -Z, pitch, roll (radians), focal length on the 1600x900 sensor
    cameras={
        22:((-2.749,2.202,7.261),pi/2-.330,-.47034,.01029,866.24),
        20:((.235,1.452,1.578),2.988,-.061,.071,915),
        19:((-.426,1.201,2.801),.822,.224,-.022,975),
        18:((-1.403,.938,2.063),2.689,.485,.2176,1319),
        17:((0,1.435,-8.73),pi,-.016,0,2365)}
    refs={22:'locker-room-suits',20:'airlock-inner-door',19:'airlock-inner',18:'airlock-status-panel',17:'gangway-tube-inside'}
    sc.render.engine='BLENDER_EEVEE'
    sc.render.resolution_x,sc.render.resolution_y,sc.render.resolution_percentage=1600,900,100
    sc.view_settings.view_transform='Standard'
    sc.eevee.taa_render_samples=3 if 'quick' in args else 10
    sc.eevee.shadow_pool_size='1024'
    sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.008,.016,.032,1)
    for k,m in model.mats.items():
        if k.startswith(('lamp','screen')):continue
        t=m.node_tree
        bs=t.nodes.get('Principled BSDF')
        vc=t.nodes.new('ShaderNodeVertexColor')
        vc.layer_name='shade'
        mix=t.nodes.new('ShaderNodeMixRGB')
        mix.blend_type='MULTIPLY'
        mix.inputs[0].default_value=1
        col=bs.inputs['Base Color']
        if col.links:t.links.new(col.links[0].from_socket,mix.inputs[1])
        else:mix.inputs[1].default_value=col.default_value
        t.links.new(vc.outputs[0],mix.inputs[2])
        t.links.new(mix.outputs[0],col)
    def B(v):
        x,y,z=v
        return Vector((x,-z,y))
    def area(p,aim,w,h,power,c=(.43,.79,1)):
        l=bpy.data.lights.new('area','AREA')
        l.shape='RECTANGLE'
        l.size=w
        l.size_y=h
        l.energy=power*.43
        l.use_shadow=power>68
        l.color=c
        if p[0]>2.61:l.specular_factor=.24
        ob=bpy.data.objects.new('preview',l)
        sc.collection.objects.link(ob)
        ob.location=B(p)
        ob.rotation_euler=(B(aim)-B(p)).to_track_quat('-Z','Y').to_euler()
        return ob
    area((2.03,1.33,5.917),(1.741,.492,5.94),1.41,.33,3,(.72,1,.86)).data.specular_factor=.05
    for z in (4.28,5.12,5.95,6.77,7.58):
        area((2.718,1.42,z),(1.51,1.123,z),.58,1.69,7,(.56,.88,.76))
        area((2.127,2.31,z),(2.4,.44,z),.57,.35,3,(.67,1,.96))
    # Broad landing bounce from the passage diffusers.
    area((-3.45,.86,5.846),(-3.47,.018,5.874),.22,.88,9,(.42,.77,.93))
    area((-.66,2.44,4.86),(-2.25,.08,5.12),.72,.99,14,(.39,.78,.98))
    area((-2.44,2.58,6.92),(-3.13,1.25,7.05),.71,.83,23,(.46,.84,1))
    for z in (4.53,5.1,5.71,6.47,7.53):
        area((.62,.58,z),(-.22,0,z),.55,1.19,5,(.11,.81,.98))
        area((-.034,.11,z),(.11,1.52,z),.58,.54,.21)
    area((1.27,1.178,4.197),(2.37,1.39,6.7),.214,1.61,8,(.06,.61,.88))
    area((-.225,1.131,7.51),(-.18,.033,6.89),.091,1.24,14,(.08,.64,1))
    area((.12,1.354,7.39),(-1.332,1.17,6.40),.126,1.26,13,(.23,.84,1))
    area((-1.46,2.67,5.91),(1.16,.62,5.19),1.01,1.73,32,(.071,.58,.84))
    area((2.011,.134,5.29),(-.56,.082,5.73),.21,1.26,19,(.08,.46,.67))
    area((.106,.313,6.823),(.239,0,6.81),.087,1.029,7,(.022,.79,1))
    area((.278,.339,5.043),(.38,0,5.09),.136,.88,8,(.064,.79,1))
    area((-.561,.19,7.651),(-.476,0,7.528),.061,.348,12,(.072,.89,1))
    area((.17,.28,7.322),(.32,0,6.747),.47,.317,17,(.03,.83,1))
    area((.15,.27,4.666),(.14,0,4.932),.47,.754,12,(.052,.65,.99))
    area((1.904,.977,5.336),(1.85,.07,5.382),.145,1.409,5,(.61,.96,.99))
    area((.843,1.051,7.191),(.251,.092,7.73),.17,1.53,12,(.049,.89,1))
    area((-.414,.32,4.265),(-.376,.02,4.407),.17,1.12,10,(.1,.78,1))
    area((-.697,1.918,7.646),(-.579,.02,7.344),.24,.69,11,(.105,.79,1))
    area((-.824,.42,6.923),(-.808,0,6.862),.18,1.96,1,(.031,.874,1))
    area((-.744,.32,7.444),(-.653,0,7.385),.48,.68,2,(.12,.81,1))
    area((-.44,.58,5.834),(.62,0,5.822),1.22,2.115,13,(.068,.74,.91))
    area((-.712,.418,6.883),(-.548,0,6.395),.415,.65,10,(.027,.683,1))
    area((-.705,.33,5.292),(-.618,0,5.583),.446,.63,9,(.051,.712,.983))
    area((.024,.315,5.075),(.04,0,5.143),.162,.938,1.4,(.023,.778,1))
    area((1.03,1.877,3.983),(.46,.006,5.44),.071,.802,3,(.087,.44,.71))
    for z in (.72,2.81):
        for s in [-1,1]:
            area((s*1.017,2.435,z),(s*.246,.65,z),.18,.543,21,(.32,.67,1))
            area((s*1.03,.899,z),(s*.355,1.28,z+.36),.096,.612,12)
    area((.312,1.438,.692),(.584,1.458,.124),.279,.419,4,(.57,.287,.329))
    area((1.026,2.308,1.808),(.79,.996,.339),.47,.297,12,(.29,.69,1))
    area((-.254,2.032,7.69),(-.16,1.35,7.859),.124,.08,6,(.14,.79,1))
    area((.843,1.023,2.401),(1.163,1.377,2.69),.26,.639,2,(.102,.68,1))
    area((-.619,1.217,2.921),(-.79,1.465,3.444),.17,.461,4,(.212,.714,1))
    area((-.68,1.88,2.93),(-.472,1.63,3.54),.42,.69,6,(.51,.77,1))
    area((-.538,.739,7.561),(-.432,.432,7.719),.145,.423,17,(.19,.73,1))
    area((-.648,.44,7.678),(-.53,.311,7.784),.142,.47,8,(.095,.716,.99))
    area((-.146,1.127,7.578),(-.899,.103,7.39),.29,.69,3,(.21,.91,1))
    for z in (4.17,5.21,6.03,6.814,7.499):
        area((2.193,2.314,z-.203),(2.406,1.932,z),.061,.333,3.5,(.36,.84,.91))
    area((2.039,1.563,6.01),(1.64,.002,6.117),.29,2.51,12,(.57,.93,.94))
    area((.328,2.239,1.82),(.987,2.489,1.245),.68,.39,8,(.31,.77,1))
    area((-.757,1.393,2.49),(-.24,1.653,3.48),.72,.87,6,(.33,.72,1))
    area((.804,1.715,2.97),(.814,1.505,3.515),.46,.707,7,(.23,.64,1))
    area((-.431,1.915,5.721),(1.462,.028,5.467),1.25,2,11,(.29,.71,.85))
    area((.012,.09,1.86),(0,2.4,1.86),1.46,1.84,17)
    area((1.04,1.017,1.69),(1.362,1.266,1.629),.154,.522,4,(.28,.714,1))
    area((1.019,.987,1.651),(1.187,1.34,1.706),.152,.66,3,(.24,.698,1))
    area((.894,1.344,1.315),(1.355,1.552,.945),.188,.407,3,(.266,.61,1))
    area((-.491,1.457,3.10),(-1.039,1.439,3.44),.5,.714,2,(.28,.65,1))
    area((1.39,1.01,3.158),(1.663,1.324,3.511),.23,.863,5,(.086,.598,1))
    area((1.53,.865,4.134),(.62,.991,5.123),.13,.884,5,(.068,.564,.91))
    area((1.047,1.173,4.463),(.821,.061,5.312),1.238,1.285,25,(.248,.916,.975))
    area((.959,2.197,1.677),(1.369,2.504,1.824),.268,.377,5,(.149,.448,.96))
    area((1.158,1.024,2.467),(.938,1.242,2.677),.112,.37,2,(.072,.763,1))
    area((.916,1.474,2.281),(1.093,1.49,2.666),.17,1.258,3,(.097,.642,1))
    area((.641,1.965,2.62),(.17,1.37,3.51),.76,.612,7,(.12,.574,.79))
    area((.782,1.42,2.321),(1.25,1.45,2.693),.283,.982,6,(.16,.63,1))
    area((-.105,2.13,4.333),(-.13,2.315,4.764),.912,.522,12,(.198,.737,1))
    area((.806,1.57,4.463),(.88,1.724,5.408),.46,.53,6,(.6,.97,1))
    area((-.455,2.009,6.93),(-.51,2.03,7.88),1.21,1.217,23,(.28,.74,.81))
    area((1.19,1.399,4.107),(1.42,1.52,5.846),.55,1.417,59,(.436,.942,1))
    area((1.48,1.775,4.243),(1.87,1.903,5.7),.49,1.201,43,(.374,.86,1))
    area((1.232,1.83,4.619),(1.997,1.585,5.639),.362,.753,66,(.393,.932,1))
    area((-.483,1.429,3.04),(-.701,1.535,3.466),.439,.723,7,(.176,.631,1))
    area((.518,1.45,4.774),(1.491,1.572,6.0),.95,1.71,36,(.18,.76,.89))
    area((-.45,2.327,4.07),(-.47,1.12,5.45),.536,.94,61,(.18,.81,1))
    area((1.098,.834,2.43),(1.41,1.321,2.77),.155,.96,11,(.24,.69,1))
    area((.015,.911,-1.205),(1.75,1.55,-.81),.28,1.34,14,(.126,.58,.98))
    area((.015,.911,-1.205),(-1.75,1.55,-.81),.28,1.34,14,(.126,.58,.98))
    area((1.49,.194,5.186),(-.25,.004,5.24),.448,1.45,14,(.094,.85,1))
    for side in (-1,1):
        area((.06*side,1.752,-2.19),(2.01*side,1.47,-.883),.62,2.19,10,(.12,.69,1))
    area((-.385,1.742,4.108),(.154,1.596,5.197),.245,.56,6,(.32,.89,1))
    for side in (-1,1):
        area((side*1.17,.449,-1.936),(side*2.018,.547,-1.188),.09,1.16,13,(.47,.74,1))
        area((side*1.04,1.61,-1.68),(side*1.68,1.44,-1.08),.17,1.52,5,(.18,.66,1))
    area((.03,1.578,-3.47),(.02,1.323,.2),2,1.29,182)
    area((.05,2.404,-.916),(0,1.087,.35),1.1,.34,25)
    work_lights=[(light,light.energy) for light in bpy.data.lights if light.type=='AREA']
    red=area((-.255,1.924,3.115),(-.097,1.843,3.29),.21,.35,0,(1,.008,.077))
    # Reflected light across the chamfer when the lock is under pressure.
    for x,z,power in ((1.,6.69,8),(.95,5.4,8),(-.416,6.42,13),(-.419,5.56,12)):
        area((x,.19,z),(x-.22,.003,z+.065),.36,.81,power*.64,(.12,.91,1))
    pilot=area((-.264,1.802,3.014),(-.172,1.83,3.31),.146,.53,0,(.68,.69,1))
    cam=bpy.data.objects.new('eye',bpy.data.cameras.new('eye'))
    sc.collection.objects.link(cam)
    sc.camera=cam
    cam.data.sensor_fit='VERTICAL'
    cam.data.clip_start=.023
    import json
    with open(os.path.join(scratch,'cameras'+args[1]+'.json'),'w') as out:
        json.dump(cameras,out)
    for frame,(eye,y,p,r,f) in cameras.items():
        model.mats['screen_status'].node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=6.14 if frame==18 else .39
        model.mats['lamp_red'].node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=4.3 if frame==18 else 1.7
        # Local interlock cuts the white indicators on the stationary leaf.
        model.mats['lamp_strip'].node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=0 if frame==18 else (2.59 if frame==22 else 1.54)
        for s,k in [(-1,'door_outer_R'),(1,'door_outer')]:
            model.made[k].location.x=s*((0 if frame==19 else .918)-.918)
        if len(args)>2 and 'quick' not in args and 'pack' not in args and str(frame) not in args[2:]:continue
        # Red interlock illumination takes over from white work lamps when sealed.
        for light,energy in work_lights:
            light.energy=energy*(.173 if frame==18 else 1)
        pilot.data.energy=1.05 if frame==18 else 0
        red.data.energy=3.25 if frame==18 else 0
        sc.view_settings.exposure={20:-1.56,19:-1.81,18:-2.53,17:-1.36,22:-.68}[frame]
        for s,k in [(-1,'door_inner_R'),(1,'door_inner')]:
            model.made[k].location.x=s*({20:.376,18:0,17:.954}.get(frame,.919)-.919)
        look=Vector((sin(y)*cos(p),sin(p),-cos(y)*cos(p)))
        rt=Vector((cos(y),0,sin(y)))
        up=rt.cross(look)
        mat=Matrix([B(rt*cos(r)+up*sin(r)),B(up*cos(r)-rt*sin(r)),B(-look)]).transposed().to_4x4()
        mat.translation=B(eye)
        cam.matrix_world=mat
        cam.data.clip_start=.09 if frame==22 else .023
        ref=os.path.abspath(os.path.join(scratch,'../../../refs/rocinante/frames',str(frame)+'-'+refs[frame]+'.jpg'))
        photo=bpy.data.images.load(ref)
        w,h=photo.size
        sc.render.resolution_x,sc.render.resolution_y=w,h
        cam.data.angle_y=2*math.atan(h/(2*f))
        suffix=args[1]+'-'+str(frame)+'.png'
        sc.render.filepath=os.path.join(scratch,'round'+suffix)
        bpy.ops.render.render(write_still=True)

        def pixels(im):
            buf=np.empty((h,w,4),'f')
            im.pixels.foreach_get(buf.ravel())
            return buf
        def write_pixels(name,buf):
            im=bpy.data.images.new(name,buf.shape[1],h)
            im.pixels.foreach_set(buf.ravel())
            im.filepath_raw=os.path.join(scratch,name+suffix)
            im.file_format='PNG'
            im.save()
            bpy.data.images.remove(im)
        shot=bpy.data.images.load(sc.render.filepath)
        plain=pixels(shot)
        if frame==17:
            plain[:115,:,:3]=0
            plain[-116:,:,:3]=0
            write_pixels('round',plain)
        write_pixels('overlay',.5*(plain+pixels(photo)))
        write_pixels('pair',np.concatenate((pixels(photo),plain),axis=1))
        bpy.data.images.remove(photo)
        bpy.data.images.remove(shot)
