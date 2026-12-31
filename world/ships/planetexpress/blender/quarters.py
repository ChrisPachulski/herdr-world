"""Crew quarters and supply closet, after the Planet Express ship (Futurama).
Blender background, factory startup. Metres in game axes. References 32 and 33.
The drawing coordinates below are survey points for physical surfaces, in
room-local axes u (camera right), y (height), v (from far wall toward eye).
"""
import math
import os
import sys
from pathlib import Path
import bpy
import bmesh
from mathutils import Matrix, Vector
from math import sin, cos, pi, tau
sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2] / 'droids'))
import kit


def linear(text):
    parts = [int(text[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4 for c in parts)


# Sampled from the two frames in their night colours.
paint = dict(steel='1b1e27', rear='141720', trim='202c2a', glint='344440',
             ink='050608', rail='080f0c', rung='0c1714', deck='0e0d0f', desk='111224',
             lip='1b2e1b', leaf='172623', jamb='10191a', board='282c32', tape='514f34',
             flag='263711', braid='302d0c', printRed='762a20', spar='3a3c37',
             twine='382c1a', rope='382d1b', cord='160f08', plate='232322',
             rack='1e222e', bay='191d28', deep='12151e', shelf='202736',
             door='1b1a18', casing='171b1c', edge='24292d', box='21333f',
             boxEnd='11282d', lilac='343956', plume='43344b', paper='343a50',
             fold='292d40', roll='35384b', rollLow='2e3142', carton='2c272d',
             tapeEnd='404053', cap='18213a', label='371429', rose='302226',
             ochre='383526', aqua='1a323c', wine='381f26', gun='2b323e',
             ocean='192747', mint='1b3516', copper='493325', foam='334355',
             timber='372e24', grain='201916', shaft='172931', steelBlue='263b44',
             lampTip='788f36', cloth='3b1220', denim='1b2732', glass='172a29',
             felt='161719', hole='202537', chalk='4a5264', plum='241e40',
             stripe='1a304e', pin='55615a', crease='260c13',
             foldEdge='1f2235',boxEndShade='15212c',band='243540',bucket='233449',wire='303954',grip='141929')
kit.reset()
model = kit.Model('quarters', {k:(linear(v),.8,0.) for k,v in paint.items()},
                  {'rays':24,'reach':.35,'floor':0.})
for name in ('quarters','closet','door_quarters','door_closet','hammock_1','hammock_2'):
    model.node(name)

# Back wall u=0..2.88, v=0. Door midpoint v=.90. The pantry
# is seen along +Z, its u origin on the centreline of the doorway.
room = 'quarters'
def add(m, bm, node=None, smooth=42):
    if room == 'quarters':
        kit.move(kit.turn(bm,'y',90),-.90,0,2.88)
    else:
        kit.move(kit.turn(bm,'y',180),6,0,1.91)
    # The kit's unbevelled cylinder profile has coincident rings at both caps.
    # Weld before shading so the exporter sees no zero-area strips.
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.000001)
    bm.normal_update()
    model.add(node or room,m,bm,smooth)


def box(m,x,y,z,w,h,d,b=0,node=None):
    add(m,kit.box(w,h,d,(x,y,z),bevel=b),node)


def cyl(m,x,y,z,r,h,axis='y',n=16,node=None,b=0):
    if r<=.014 and h<=.006 and axis in ('x','z'):
        # Flat inked rivet centres in recessed stations.
        disc=bmesh.new()
        def point(a):
            if axis=='z':
                return (x+r*cos(a),y+r*sin(a),z+h*.5)
            sign=1 if x<1 else -1
            return (x+sign*h*.5,y+r*cos(a),z+sign*r*sin(a))
        disc.faces.new([disc.verts.new(point(i*tau/24)) for i in range(24)])
        add(m,disc,node)
        return
    shape=kit.cylinder(r,h,(x,y,z),axis,max(24,n),b)
    if room=='closet' and axis=='y' and not b and (r>=.032 or m in ('cap','label','gun','rose','mint','wine','copper','roll')):
        shape.normal_update()
        bmesh.ops.delete(shape,geom=[f for f in shape.faces if f.normal.y<-.999],context='FACES')
    if m=='rung' or (m=='rail' and axis=='z'):
        # End faces inside solid sockets.
        shape.normal_update()
        idx='xyz'.index(axis)
        bmesh.ops.delete(shape,geom=[face for face in shape.faces
                         if abs(face.normal[idx]) > .999],context='FACES')
    add(m,shape,node)


def path(m,points,r,n=6,node=None,steps=1):
    if (m in ('ink','lilac','crease','steel','copper') and r<=.0065
            and min(p[1] for p in points)>1.98 and max(p[2] for p in points)<.08
            and min(p[0] for p in points)>1):
        stroke(points,2*r,m)
        return
    if room=='closet' and m in ('ink','grain','fold','bay','deep') and r<=.0031 and steps==1:
        stroke(points,2*r,m)
        return
    tube=kit.tube(points,r,n,steps)
    if m=='twine':
        # Both cut ends terminate inside the bound edge.
        bmesh.ops.delete(tube,geom=tube.faces[:][-2:],context='FACES_ONLY')
    add(m,tube,node,85)


def slab(m,points,z,d=.004,node=None,plane='xy',b=0):
    loc = {'xy':(0,0,z),'xz':(0,z,0),'zy':(z,0,0)}[plane]
    add(m,kit.extrude(points,d,b,plane,loc),node)


def oval(m,x,y,z,w,h,n=26,plane='xy'):
    disc=bmesh.new()
    outline=[(x+w*cos(i*tau/n),y+h*sin(i*tau/n)) for i in range(n)]
    if plane=='xz':
        disc.faces.new([disc.verts.new((u,z,v)) for u,v in reversed(outline)])
    else:
        disc.faces.new([disc.verts.new((u,v,z)) for u,v in outline])
    add(m,disc)


def portal(c,width,height,v,node):
    # Sill in the plane of the door. Kit uses local object origins at zero.
    box('door' if room=='closet' else 'leaf',c,height/2,v,width,height,.038,.005,node)
    for x in (c-width/2-.027,c+width/2+.027):
        box('ink',x,height/2,v,.058,height,.10,.006)
        box('casing',x,height/2,v-.012,.047,height,.092,.004)
        box('edge',x,height/2,v-.060,.012,height,.005)
    box('casing',c,height+.03,v,width+.11,.06,.10,.005)


def writing_desk():
    # The cabinet narrows towards the wall. Apply the same shear to all
    # the parts on the long face, including the mounting feet of the handles.
    def tapered(mat,centre,size,radius,slope=.174):
        mesh=kit.box(*size,centre,bevel=radius)
        for v in mesh.verts:
            v.co.x-=slope*(v.co.z-2.3535)
        add(mat,mesh)

    tapered('rail',(.224,.045,2.612),(.329,.090,.365),.006,.074)
    body=kit.box(.481,.677,.523,(.2485,.4215,2.615),bevel=.010)
    for point in body.verts:
        # The rear relief clears the existing 104 mm skirting return.
        if point.co.z>2.803 and point.co.y<.100:
            point.co.y+=.027
        point.co.x-=.090*(point.co.z-2.3535)/.523*point.co.x/.475
    add('desk',body)
    # Green rubber bullnose with a black gasket under the overhang.
    for m,y,h in (('lip',.784,.036),('ink',.764,.008)):
        top=kit.box(.522,h,.555,(.261,y,2.601),bevel=min(.012,h*.38),segments=2)
        for point in top.verts:
            point.co.x-=.13*(point.co.z-2.3235)/.555*point.co.x/.522
        add(m,top)
    path('ink',[(.5228-.13*t,.778,2.3235+.555*t) for t in (.017,.972)],.0025,5)
    box('ink',.26,.778,2.323,.493,.005,.002)
    # Stamped fronts and bridge pulls, with a matching bank of shallow
    # card drawers under the short edge visible beside the doorway.
    for y in (.204,.421,.638):
        tapered('rail',(.490,y,2.615),(.009,.212,.476),0)
        tapered('desk',(.497,y,2.615),(.014,.203,.465),.005)
        for z in (2.533,2.697):
            tapered('trim',(.527,y+.021,z),(.052,.022,.019),.004)
        tapered('edge',(.553,y+.021,2.615),(.025,.026,.192),.006)
        box('rail',.245,y,2.351,.435,.212,.009)
        box('desk',.245,y,2.343,.427,.203,.016,.005)
        for x in (.172,.318):
            box('trim',x,y+.021,2.315,.018,.022,.044,.004)
        box('edge',.245,y+.021,2.292,.178,.025,.023,.006)
        box('ink',.245,y-.035,2.333,.109,.037,.005)
        box('steel',.245,y-.035,2.330,.094,.024,.002)
    # Binding strip under the worktop and shadow line over the toe space.
    for y in (.091,.747):
        tapered('steel',(.491,y,2.615),(.012,.009,.506),.002)
        box('steel',.247,y,2.351,.46,.009,.008,.002)



def quarters():
    H,W,D=3.06,2.88,5.13
    box('rear',W/2,H/2,-.02,W,H,.04)
    box('steel',W+.02,H/2,D/2,.04,H,D)
    box('steel',W/2,H/2,D+.02,W,H,.04)
    box('deck',W/2,-.012,D/2,W,.024,D)
    box('rear',W/2,H+.012,D/2,W,.024,D)
    # The clipped head of the side door and recessed green sliding leaf.
    a,b=.31,1.49
    for l,r in ((0,a),(b,D)):
        box('steel',-.02,H/2,(l+r)/2,.04,H,r-l)
    slab('steel',[(a,2.09),(b,2.09),(b,H),(a,H)],-.02,.04,plane='zy')
    # Same sliding leaf envelope. A shallow step leaves the reveal flush with its face.
    box('jamb',-.0565,1.04,.90,.035,2.08,1.18,.005,'door_quarters')
    # The panel rises behind the recess at constant pitch.
    slab('leaf',[(.316,.004),(1.484,.004),(1.484,1.739),(.553,1.991),
                 (.516,2.002),(.492,1.995),(.477,1.970),(.460,1.918),
                 (.433,1.32),(.409,.637),(.316,.610)],
         -.0375,.003,plane='zy',node='door_quarters')
    for v in (a,b):
        box('steel',-.024,1.05,v,.06,2.09,.033,.003)
        box('steel',-.046,1.05,v,.09,2.09,.021,.003)
        box('ink',-.012,1.010,v,.040,2.01,.034,.004)
    slab('jamb',[(a,2.05),(b,2.065),(b,2.149),(a,2.149)],-.036,.018,plane='zy')
    box('trim',-.055,2.145,.9,.067,.016,b-a)
    slab('jamb',[(a,2.05),(a+.071,2.065),(a,1.99)],-.034,.012,plane='zy')
    slab('jamb',[(b,2.065),(b-.064,2.062),(b,2.013)],-.034,.012,plane='zy')
    # The corner stops sit inside the reveal behind the panel.
    slab('jamb',[(.316,.605),(.425,.63),(.463,1.994),(1.483,1.741),
                 (1.483,2.075),(.316,2.075)],-.038,.0014,plane='zy',node='door_quarters')
    slab('steel',[(.316,2.061),(.448,2.002),(1.369,1.921),(1.425,1.920),
                  (1.46,1.929),(1.48,1.912),(1.483,2.074),(.316,2.074)],
         -.037,.001,plane='zy',node='door_quarters')
    path('ink',[(-.039,1.93,1.470),(-.039,1.948,1.451),(-.039,1.952,1.409),
                (-.039,1.973,1.26),(-.039,2.035,.45)],.002,5,'door_quarters',2)
    for v in (1.207,1.290):
        box('trim',-.037,1.873,v,.0016,.074,.028,0,'door_quarters')
    # Return of the steel brow into the sliding track.
    slab('jamb',[(.316,2.070),(.454,2.018),(1.41,1.924),(1.48,1.886),
                 (1.48,1.859),(1.405,1.898),(.454,1.994),(.316,2.049)],
         -.013,.043,plane='zy')
    # Paired reveal rules around the rounded steel head.
    path('jamb',[(.009,2.032,.365),(.009,2.002,.47),(.009,1.908,1.306),
                 (.009,1.900,1.410),(.009,1.894,1.468),(.009,1.856,1.480)],.005,6,steps=2)
    path('ink',[(.008,2.009,.40),(.008,1.900,1.306),(.008,1.892,1.41),
                 (.008,1.891,1.47),(.008,1.829,1.479)],.004,5)
    # Curved corner ribs, paired foot seams and recessed heads.
    for u,s in ((.018,1),(W-.018,-1)):
        path('trim',[(u,0,.035),(u,2.51,.035),(u+s*.012,2.62,.035),
                     (u+s*.10,2.96,.035),(u+s*.16,H-.003094,.035)],.046,12,steps=3)
        box('glint',u+s*.033,1.30,.070,.008,2.60,.006)
        for i in range(6):
            y=.414+i*.416
            oval('ink',u,y,.080,.012,.018,8)
            oval('glint',u+.003,y,.0815,.005,.013,8)
    for u in (0,W):
        for a0,b0 in ([(0,a),(b,D)] if not u else [(0,D)]):
            box('trim',abs(u-.031),.052,(a0+b0)/2,.062,.104,b0-a0,.005)
            box('glint',abs(u-.065),.03,(a0+b0)/2,.006,.013,b0-a0)
            for i in range(1,int((b0-a0)/.35)+1):
                cyl('ink',abs(u-.068),.062,a0+i*.35,.012,.005,'x',8)
    box('trim',W/2,.052,.026,W,.10,.052,.005)
    box('glint',W/2,.022,.054,W,.017,.005)
    box('ink',W/2,.093,.054,W,.009,.006)
    for u in (.32,.67,1.05,1.40,1.85,2.23,2.60):
        oval('ink',u,.080,.055,.013,.018,12)
        oval('glint',u+.003,.080,.056,.006,.012,10)
    for x in (.29,.80):
        stroke([(x,.325,.229),(x,3.015,.229)],.007)
    # The deck plate returns just below the wall. Each narrow stripe has a dark partner.
    for u in (.096,W-.096):
        box('ink',u,.009,.08,.012,.012,.06)
    for u in (.52,2.44):
        box('trim',u,.061,D-.02,.08,.104,.04,.003)
    # Ceiling ladder
    for u in (.288,.798):
        box('rail',u,1.687,.190,.055,2.746,.075,.009)
        box('rung',u-.013,1.686,.229,.012,2.728,.003)
        for y in (.363,2.89):
            cyl('rail',u,y,.09,.024,.18,'z',24)
            cyl('trim',u,y,.015,.047,.03,'z',24)
    treads=(.694,1.009,1.319,1.665,2.005,2.377,2.67,3.01)
    for y in treads:
        cyl('rung',.543,y,.197,.027,.455,'x',24)
    # Desk intruding at lower left. Teal oval plate on the opposite wall.
    writing_desk()
    # Rolled inspection bezel. Its left tangent just enters the camera matte.
    cyl('trim',W-.012,.977,1.351,.206,.024,'x',32)
    bezel=kit.lathe([(.184,-.001),(.195,.004),(.205,-.001)],32)
    add('ink',kit.move(kit.turn(bezel,'z',90),W-.024,.977,1.351))
    for y in (.837,1.126):
        cyl('ink',W-.026,y,1.351,.012,.006,'x',24)
    for u in (.288,.798):
        for y in (.363,2.89):
            oval('glint',u,y,.031,.033,.033,24)
            oval('ink',u,y,.032,.013,.013,24)
    # Paired foot seams and ladder tread edges.
    for y in treads:
        for side in (-1,1):
            stroke([(x,y+side*.024,.2096) for x in (.315,.771)],.006)
        for x in (.327,.759):
            shoulder=[(.033,-.012),(.033,.012)]
            shoulder.insert(2 if x<.54 else 0,(.027,.012 if x<.54 else -.012))
            sleeve=kit.lathe(shoulder,24)
            add('rail',kit.move(kit.turn(sleeve,'z',90),x,y,.197))
    for x in (.288,.798):
        stroke([(x-.026,.321,.229),(x-.026,3.04,.229)],.008)
        for y in (.363,2.89):
            cyl('trim',x,y,.145,.035,.020,'z',24)
            cyl('rail',x,y,.228,.011,.005,'z',24)

    for h in (.12,2.061):
        box('edge',-.037,h,.90,.0016,.012,1.08,0,'door_quarters')
    for v in (a,b):
        for y in (.164,1.04,1.96):
            cyl('ink',.008,y,v,.011,.004,'x',24)
    for y in (.138,1.086,2.117):
        box('edge',1.44,y,5.116,2.88,.006,.014)
        box('ink',1.44,y-.006,5.116,2.88,.005,.014)
    # Wall paper, tape at the corners. The graphic and lettering are relief.
    slab('board',[(1.002,2.001),(1.552,2.001),(1.584,2.92),(1.046,2.94)],.009,.012)
    for x,s in ((.996,-1),(1.552,1),(1.035,1),(1.574,-1)):
        add('tape',kit.move(kit.turn(kit.box(.023,.084,.006,bevel=0),'z',s*-39),x,(2.014 if x==.996 else 1.996) if x in (.996,1.552) else 2.925,.020))
    slab('flag',[(1.869,1.76),(1.895,1.441),(2.604,1.669)],.019,.009)
    path('braid',[(1.863,1.757,.03),(1.894,1.445,.03)],.018,8)
    for x,y in ((1.863,1.757),(1.894,1.445)):
        path('braid',[(x,y,.03),(x-.039,y,.03),(x-.05,y-.073,.035),(x-.064,y-.093,.03)],.008,6,steps=2)
    path('braid',[(1.898,1.74,.026),(2.505,1.666,.026),(1.918,1.465,.026)],.005,5)
    path('braid',[(1.9,1.446,.033),(1.868,1.415,.034),(1.885,1.367,.034),
                  (1.872,1.343,.034)],.008,6,steps=2)
    for i in range(2):
        hammock(i)
    first_piece=len(model.nodes['quarters']['pieces'])
    extras32()
    # Flatten the illustration and lettering into shallow print layers.
    for piece in model.nodes['quarters']['pieces'][first_piece:]:
        for vert in piece.data.vertices:
            p=vert.co
            if 1.0<p.x<1.6 and p.y>1.95:
                p.z=.0153+(p.z-.015)*.082
            elif 1.79<p.x<2.62 and p.y>1.33:
                p.z=.024+(p.z-.024)*.16
    box('board',1.28,2.459,.002,.49,.88,.004)
    for x,y in ((1.019,2.024),(1.537,2.011),(1.052,2.91),(1.558,2.904)):
        box('tape',x,y,.010,.018,.022,.020)
    for x,y in ((1.878,1.744),(1.901,1.454)):
        cyl('braid',x,y,.012,.011,.024,'z',24)


def hammock(i):
    name='hammock_'+str(i+1)
    # Both nets run from the far wall to an unseen spreader.
    y=.703+1.604*i
    # Cantilever carried by a diagonal stay from the side wall.
    box('trim',2.395,y+.36,3.454,.97,.062,.068,.006)
    box('plate',2.862,y+.267,3.454,.036,.275,.126,.005)
    path('trim',[(2.866,y+.159,3.454),(2.063,y+.345,3.454)],.021,24)
    for z in (0,3.42):
        box('plate',1.969,y+.360,z+(.018 if not z else -.018),.115,.16,.036,.006)
        cyl('braid',1.969,y+.360,z+(.055 if not z else -.055),.029,.06,'z',12)
    bridles=[]
    for z,end in ((.437,0),(2.94,3.42)):
        cyl('spar',2.473 if end else 2.222,y,z,.032,.761 if not end else .813,'x',18,name,.004)
        for x in (1.858,2.481):
            path('rope',[(1.969,y+.323,(.105 if not end else 3.304)),(x+(.298 if end else 0),y,z)],.0125,12,name)
            bridles.append((model.nodes[name]['pieces'][-1],end))
    # Sections interpolate the two traced edges of each unloaded bed.
    # Each station gives (left, right, left drop, right drop, internal sag).
    stations = [
        (1.858,2.481,0,0,0),
        (1.872,2.588,.224,.225,.014),
        (1.954,2.669,.387,.367,.017),
        (2.054,2.698,.480,.432,.012),
        (2.168,2.728,.523,.453,.012),
        (2.286,2.764,.501,.418,.01),
        (2.482,2.798,.414,.324,.008),
        (2.670,2.825,.295,.237,.017),
        (2.65,2.85,.216,.183,.032),
        (2.33,2.85,.17,.16,.023),
        (2.156,2.805,0,0,0)]
    if i:
        stations = [
            (1.858,2.481,0,0,0),
            (1.931,2.501,.157,.271,.049),
            (2.063,2.554,.294,.417,.073),
            (2.174,2.604,.382,.507,.086),
            (2.258,2.66,.473,.568,.068),
            (2.319,2.722,.557,.608,.033),
            (2.339,2.791,.605,.611,.010),
            (2.324,2.842,.644,.594,.009),
            (2.286,2.85,.615,.545,.012),
            (2.218,2.85,.452,.456,.034),
            (2.156,2.805,0,0,0)]

    def net(t,w):
        k=min(9,int(t*10))
        f=t*10-k
        a,b,c,d=(Vector(stations[max(0,min(10,k+j))]) for j in (-1,0,1,2))
        l,r,p,q,bow=b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))
        drop=p*(1-w)+q*w+bow*4*w*(1-w)
        depth=.437+2.503*t+(.130 if not i else -.115)*sin(t*pi)

        # Carry the outside rim past the centre before the return rises.
        if i:
            drop+=.019*math.exp(-((t-.424)/.13)**2)
            drop-=.012*math.exp(-((t-.39)/.124)**2)*(1-w)
            drop-=.003*math.exp(-((t-.49)/.09)**2)*w
            drop-=.032*math.exp(-((t-.502)/.102)**2)*(1-w)**2
            drop+=.010*math.exp(-((t-.612)/.078)**2)*(1-w)**2
            drop-=.020*math.exp(-((t-.49)/.110)**2)*4*w*(1-w)
            drop-=.068*math.exp(-((t-.411)/.138)**2)*w
            drop+=.024*math.exp(-((t-.337)/.079)**2)*w
        else:
            l+=.085*sin(min(1,t/.40)*pi)
            # Spread the rim as the weave flattens out above the deck.
            l+=.034*math.exp(-((t-.326)/.077)**2)
            l+=.022*sin(min(1,t/.135)*pi)
            r-=.022*sin(min(1,t/.51)*pi)
            drop+=.019*w*sin(t*pi)
            drop+=.005*math.exp(-((t-.488)/.088)**2)*(1-w)**2
            drop-=.026*math.exp(-((t-.43)/.12)**2)*(1-w)**2
            drop-=.022*math.exp(-((t-.41)/.095)**2)*w
        return (l+(r-l)*w,y-drop,depth)

    for edge in (0,1):
        path('rope',[net(k/28,edge) for k in range(29)],.0123,7,name)
        # A darker return under the rolled edge gives the folded hem depth.
        hem=[]
        for k in range(21):
            x,h,z=net(k/20,edge)
            hem.append((x+.008*(1-2*edge),h-.012*sin(k*pi/20),z))
        path('cord',hem,.0045,4,name)
    # Clip each diagonal at the selvage and at the spreader bar.
    pitch = 26 if i else 23
    across = 10 if i else 6
    for direction in (1,-1):
        for j in range(-across,pitch+across+1):
            start=max(0,-j/across) if direction==1 else max(0,(j-pitch)/across)
            stop=min(1,(pitch-j)/across) if direction==1 else min(1,j/across)
            if stop<=start:
                continue
            row=[]
            samples=(5 if i else 6) if j<10 else 3 if j<16 else 2
            for k in range(samples+1):
                w=start+(stop-start)*k/samples
                t=(j+direction*w*across)/pitch
                # Projected diamond spacing increases toward the near spar.
                if not i:
                    t-=.006*sin(t*tau)
                    t+=.002*sin(t*pi)*sin(2*pi*w)
                    w+=.009*sin(pi*w)*(1-1.5*t)
                    t+=.005*w*sin(pi*t)
                    t+=.008*sin(pi*t)*(w-.5)
                    w-=.009*sin(pi*w)*sin(pi*t)
                else:
                    # Let the top diamonds turn over the lip together.
                    t-=.018*sin(pi*t)**2*(w-.5)
                # Interlace alternating strands at the crossings.
                u,h,v=net(t,w)
                row.append((u,h+.004*direction*sin(across*tau*w+pi/2),v))
            path('twine',row,.00755 if i else .00715,4,name)
    # The ends of the mesh are hitched to the spar at the diamond pitch.
    for j in range(1,across):
        for t,side in ((0,1),(1,-1)):
            u,height,z=net(t,j/across)
            path('rope',[(u-.014,height-.026,z),(u,height-.039,z+side*.015),
                         net(t+side*.5/pitch,(j-.5)/across)],.0065,4,name)
    # Rolled binding at either end of the far bar and the cut end grain.
    for u in (1.891,2.566):
        band=kit.lathe([(.032,-.0075),(.037,-.0075),(.037,.0075),(.032,.0075)],24)
        add('rope',kit.move(kit.turn(band,'z',90),u,y,.437),name)
    cyl('spar',1.849,y,.437,.032,.014,'x',24,name)
    for offset in (-.030,.030):
        path('ink',[(1.858,y+offset,.449),(2.574,y+offset,.449)],.003,4,name)
    for u in (1.891,2.53):
        path('ink',[(u,y+.033*cos(a),.437+.033*sin(a)) for a in
                    (0,.42,.86,1.3,1.7,2.09,2.5,2.95,3.4)],.003,4,name)
    # The first row loops up around the spar, the outer lines are doubled.
    for j in range(across+1):
        u=1.858+.623*j/across
        if j<across:
            path('rope',[(u,y-.035,.448),net(.5/pitch,(j+.5)/across)],.006,4,name)
        for d,side in ((.437,1),(2.94,-1)):
            if side<0 and j%2:
                continue
            x=u+(.298 if side<0 else 0)
            path('rope',[(x-.013,y-.031,d+side*.016),(x-.005,y+.021,d+side*.036),
                         (x,y+.041,d),(x+.007,y+.016,d-side*.036),
                         (x+.011,y-.03,d-side*.027),(x-.013,y-.035,d+side*.016)],.0065,4,name)


    for u in (1.858,2.481):
        path('cord',[(u-.019,y-.035,.449),(u-.010,y+.032,.464),
                     (u,y+.044,.440),(u+.016,y+.012,.398)],.005,4,name)
    # Two turns over the load-bearing end hitches and a short tucked tail.
    for x,sign in ((1.858,1),(2.481,-1)):
        wrap=[(x+sign*(.012+.026*k/16),y+.041*cos(tau*k/8),.437+.041*sin(tau*k/8))
              for k in range(17)]
        path('rope',wrap,.007,4,name)
        path('cord',[wrap[-1],(x+sign*.043,y-.022,.472),(x+sign*.06,y-.051,.502)],.007,5,name)
    # A short return from the keeper to the bridle closes the eye splice.
    path('braid',[(1.969,y+.317,.116),(1.975,y+.324,.119),(1.983,y+.335,.122)],.011,6)

    # Open eye and curled keeper on both wall plates. Leave the throat
    # open so that the two bridle legs seat against the lower bend.
    for z,sign in ((0,1),(3.42,-1)):
        eye=[(1.969+.036*cos(a),y+.35+.036*sin(a),z+sign*.104)
             for a in (tau*j/24 for j in range(25))]
        path('plate',eye,.010,6)
        path('braid',[(1.969,y+.36,z+sign*.051),(1.969,y+.376,z+sign*.105),
                      (1.969,y+.352,z+sign*.155),(1.969,y+.314,z+sign*.15),
                      (1.969,y+.317,z+sign*.116)],.012,8)
    # Register each eye to the mounted plate in fitted space. A global
    # lateral rescale otherwise leaves the near bridle beside the hook.
    # Keep the original movable mesh bounds, including the unseen spreader.
    # Fit the cords in mesh space before baking, retaining identity pivots.
    points=[v.co for ob in model.nodes[name]['pieces'] for v in ob.data.vertices]
    low,high=((.17452021,1.07612181), (1.64356065,2.68012166))[i]
    for axis,(lo,hi) in enumerate(((-.83212638,2.58769894),(low,high),(-.0021858,1.3095))):
        first=min(p[axis] for p in points)
        scale=(hi-lo)/(max(p[axis] for p in points)-first)
        for p in points:
            p[axis]=lo+(p[axis]-first)*scale
    for piece,end in bridles:
        # Place the first section in the eye after fitting. In the kit's
        # game coordinates the Y rotation has already been applied.
        ring=piece.data.vertices[:12]
        centre=sum((v.co for v in ring),Vector())/12
        diff=Vector((2.416 if end else -.796,0,.911))-centre
        for v in ring:
            v.co.x+=diff.x
            v.co.z+=diff.z
    # The eye defines the highest and rearmost points of the fitted node.
    for axis,lo,hi in ((0,-.83212638,2.58769894),(1,low,high),(2,-.0021858,1.3095)):
        a=min(p[axis] for p in points)
        b=max(p[axis] for p in points)
        for p in points:
            p[axis]=lo+(hi-lo)*(p[axis]-a)/(b-a)


def extras32():
    # Hand-built pennant lettering, outlines under the red strokes.
    letters = {
        'M': [[(0,0),(0,1),(.48,.32),(1,1),(1,0)]],
        'A': [[(0,0),(.5,1),(1,0)],[(.22,.42),(.78,.42)]],
        'R': [[(0,0),(0,1),(.7,1),(1,.78),(.74,.50),(0,.50)],[(.45,.5),(1,0)]],
        'S': [[(.97,.82),(.72,1),(.19,.94),(.02,.68),(.94,.33),(.82,.05),(.23,0),(0,.22)]],
        'U': [[(0,1),(0,.23),(.25,.03),(.70,.03),(1,.26),(1,1)]]}
    for j,ch in enumerate('MARSU'):
        u=1.936+j*.095+.017*(j==4)
        h=.106-.009*j
        for line in letters[ch]:
            for mat,r,z in [('ink',.016,.035),('printRed',.009,.054)]:
                stroke([(u+t*.053-.009*k,1.547+.013*j+h*k,z) for t,k in line],r*2,mat)
    path('ink',[(1.865,1.757,.035),(2.597,1.67,.035),(1.898,1.438,.035),
                (1.865,1.757,.035)],.006,5)
    path('ink',[(1.004,2.014,.025),(1.555,1.992,.025),(1.588,2.907,.025)],.005,5)
    for x,y in ((1.878,1.744),(1.901,1.454)):
        cyl('braid',x,y,.043,.014,.008,'z',14)
        cyl('glint',x,y,.048,.007,.004,'z',10)
    # Tape, dots and raised segments of the print.
    path('lilac',[(1.011,2.035,.029),(1.207,2.087,.029),(1.542,2.028,.029)],.0065,5)
    for x,y in ((1.172,2.796),(1.183,2.818),(1.197,2.848)):
        oval('crease',x,y,.069,.021,.018,8)
    for x,y in ((1.232,2.526),(1.287,2.395),(1.312,2.30),(1.341,2.208),(1.35,2.15)):
        path('crease',[(x-.020,y,.069),(x+.020,y+.013,.069)],.005,5)
    slab('fold',[(1.019,2.084),(1.213,2.122),(1.520,2.054),(1.53,2.015),(1,2.033)],.019)
    slab('steel',[(1.19,2.12),(1.13,2.45),(1.15,2.63),(1.11,2.77),(1.20,2.89),
                  (1.272,2.65),(1.28,2.41),(1.34,2.116)],.020)
    for u in (1.10,1.203,1.394,1.475):
        oval('rail',u,2.107-.2*abs(1.29-u),.023,.009,.012,8)
    path('ink',[(1.21,2.86,.025),(1.30,2.63,.025),(1.26,2.47,.025),(1.328,2.27,.025),(1.353,2.066,.025)],.035,8)
    path('crease',[(1.26,2.48,.035),(1.421,2.381,.035),(1.308,2.293,.035)],.022,8)
    for x,y,w,h in ((1.22,2.72,.06,.055),(1.294,2.58,.044,.055),(1.249,2.479,.052,.043),
                    (1.273,2.40,.040,.053),(1.31,2.291,.028,.052),(1.334,2.208,.026,.046),(1.35,2.121,.022,.050)):
        oval('cloth',x,y,.065,w,h,12)
    for x,y in ((1.202,2.725),(1.246,2.725),(1.42,2.383)):
        oval('lilac',x,y,.069,.011,.014,12)
    # Paired ruled bars and shoe highlights.
    path('crease',[(1.146,2.707,.073),(1.18,2.669,.073),(1.257,2.679,.073)],.005,5)
    path('copper',[(1.305,2.519,.074),(1.34,2.573,.074),(1.40,2.561,.074)],.006,6)
    path('copper',[(1.248,2.50,.072),(1.209,2.563,.072),(1.186,2.65,.072)],.006,6)
    # Curved shoe, segmented narrow leg, print shadows and pin heads.
    slab('crease',[(1.202,2.845),(1.234,2.817),(1.305,2.695),(1.285,2.626),
                   (1.269,2.564),(1.23,2.562),(1.192,2.676),(1.155,2.71)],.043)
    for j in range(6):
        cx=1.285+j*.014
        cy=2.324-.037*j
        oval('crease',cx,cy,.066,.028-.001*j,.024,12)
        oval('cloth',cx+.002,cy+.003,.069,.02-.001*j,.014,12)
    for k in range(4):
        path('ink',[(1.302+.028*k,2.452-.014*k,.068),(1.284+.03*k,2.386-.006*k,.068),
                    (1.314+.026*k,2.332+.011*k,.068)],.004,4)
    path('ink',[(1.192,2.651,.074),(1.169,2.702,.075),(1.155,2.737,.075),
                (1.174,2.768,.075),(1.18,2.805,.075)],.006,5,steps=2)
    for x in (1.16,1.213,1.252):
        oval('copper',x,2.77+.025*cos(x*38),.077,.018,.033,12)
    for j,ch in enumerate('MARSU'):
        x=1.936+j*.095+.017*(j==4)
        for t in (0,1):
            bottom=1.547+.013*j
            if ch!='U':
                box('printRed',x+t*.053,bottom,.05,.033,.013,.008)
            box('printRed',x+t*.053-.009,bottom+.106-.009*j,.05,.032,.012,.008)
    path('ink',[(1.865,1.756,.044),(1.843,1.744,.044),(1.828,1.664,.044)],.005,4)
    # A second pale rule inside the taped lower edge.
    path('steel',[(1.030,2.022,.025),(1.203,2.037,.025),(1.522,2.008,.025)],.004,4)
    path('ink',[(1.87,1.748,.052),(1.9,1.448,.052)],.006,5)
    path('ink',[(1.89,1.472,.035),(2.50,1.666,.035),(1.90,1.738,.035)],.004,4)
    path('ink',[(1.033,2.852,.024),(1.010,2.045,.024),(1.547,2.021,.024)],.004,4)
    # Laundry on the floor. Folds over a shaped low mound.
    add('cloth',kit.loft([dict(y=y,cx=1.491+o,cz=1.728,rx=w,rz=d,n=3)
       for y,w,d,o in ((.003,.155,.112,0),(.04,.165,.111,-.008),(.104,.134,.09,.03),(.18,.065,.051,.05))],14))
    for x,y,z in ((1.47,.107,1.731),(1.575,.136,1.680),(1.531,.133,1.713)):
        path('cloth',[(x-.045,.033,z+.076),(x,y,z+.034),(x+.017,y-.04,z-.033)],.025,8,steps=2)
    for x,y in ((1.418,.14),(1.624,.177),(1.528,.176)):
        path('cloth',[(1.482,.049,1.797),(x,y,1.733),(x+.016,.032,1.712)],.028,8,steps=2)
        path('crease',[(1.492,.049,1.846),(x,y,1.7960),(x+.016,.032,1.762)],.0045,5,steps=2)
    slab('denim',[(.689,1.05),(.741,1.006),(.782,1.015),(.746,1.073),(.724,1.061),(.712,1.084)],.004,plane='xz')
    # Litter visible through the lower net.
    cyl('glass',2.555,.0825,1.116,.061,.165,'y',14,b=.009)
    cyl('chalk',2.555,.151,1.116,.052,.009,'y',12)
    cyl('glass',2.541,.171,1.117,.023,.052,'y',10)
    cyl('mint',2.541,.195,1.117,.023,.012,'y',10)
    oval('foam',2.55,.081,1.178,.022,.033,10)
    slab('copper',[(2.568,.516),(2.66,.507),(2.618,.427),(2.506,.512)],.004,plane='xz')
    for x,v in ((2.59,1.032),(2.626,1.18),(2.72,1.23)):
        add('rollLow',kit.ball(.031,(x,.029,v),8,4))
    path('wire',[(2.522,.078,1.17),(2.494,.04,1.17),(2.544,.018,1.172)],.006,6,steps=3)
    for i in range(4):
        x=2.64+.017*i
        oval('rollLow',x,1.456+.016*sin(4*i),.004,.014,.009,7,'xz')
    # The end fixings have eyelets and two keeper turns.
    for i in range(2):
        y=.703+1.604*i
        cyl('plate',1.961,y+.360,.083,.018,.012,'z',18)
        for u in (1.931,2.007):
            for side in (-1,1):
                oval('crease',u,y+.360+.056*side,.037,.007,.007,12)
        for x in (1.858,2.481):
            cuff=kit.lathe([(.032,-.010),(.048,-.010),(.048,.010),(.032,.010)],24)
            add('rope',kit.move(kit.turn(cuff,'z',90),x,y,.437),'hammock_'+str(i+1))


def closet():
    # Built-in cupboard, two large openings. Back is 0.49 m past the shelf lip.
    H,W,D=2.53,1.19,1.91
    box('rack',0,H/2,-.02,2*W,H,.04)
    box('deep',0,-.014,D/2,2*W,.028,D)
    box('deep',0,H+.014,D/2,2*W,.028,D)
    for s in (-1,1):
        box('deep',s*(W+.02),H/2,D/2,.04,H,D)
        box('casing',s*.90,1.10,D,.58,2.2,.06)
    box('casing',0,(2.2+H)/2,D,2*W,H-2.2,.06)
    portal(0,1.22,2.2,D,'door_closet')
    for x in (-.829,.857):
        box('rack',x,H/2,.272,.075,H,.544,.004)
    for a,b in ((0,.55),(1.31,1.40),(2.31,H)):
        box('rack',.012,(a+b)/2,.272,1.601,b-a,.544,.003)
    def low_rise(z):
        return (min(z,1.39)-1.264)*.277 + max(0,z-1.39)*.084

    for y,slope,thickness in ((1.009,.284,.078),(1.488,.186,.086)):
        shelf=kit.box(.31,thickness,1.074,(-1.035,y,1.222),bevel=.003)
        # The near end of the low lip levels out above the taped carton.
        if y<1.2:
            bmesh.ops.bisect_plane(shelf,geom=shelf.verts[:]+shelf.edges[:]+shelf.faces[:],
                                   plane_co=(0,0,1.39),plane_no=(0,0,1))
        for vert in shelf.verts:
            vert.co.y+=low_rise(vert.co.z) if y<1.2 else (vert.co.z-1.264)*slope
        add('shelf',shelf)
        path('bay',[(-.878,y-thickness*.5+(low_rise(z) if y<1.2 else slope*(z-1.264))+.006,z)
                    for z in (.688,1.39,1.756)],.0025,5)
    # Carry the high towel stack and carton back to the hull.
    box('shelf',-1.040,1.996,.974,.300,.025,.511,.004)
    for z in (1.26,1.65):
        height=.116-.252*(z-1.455)
        box('trim',-1.111,2.014+height/2,z,.154,height,.038,.004)
    box('shelf',-1.070,2.002,1.45,.24,.024,.437,.003)
    # Extend a narrow seat up to the underside of the sloped box.
    for z in (1.26,1.65):
        box('trim',-1.111,2.014+.116-.252*(z-1.455),z,.139,.014,.038,.002)
    for y in (.154,1.123,2.09):
        for x in (-.635,.635):
            oval('edge',x,y,1.849,.014,.014,16)
    for y in (.554,1.403):
        box('edge',.011,y,.548,1.607,.009,.009,.001)
        for x in (-.73,.748):
            oval('ink',x,y-.024,.545,.010,.010,16)
    for z in (.79,1.175):
        box('edge',-1.164,1.926,z,.052,.116,.036,.003)
        slab('shelf',[(-1.15,1.885),(-1.15,1.984),(-.968,1.984),
                      (-.968,1.966)],z,.016,b=.003)
    # Fine line on the lip and a rule down the outer carton return.
    path('bay',[(-.877,1.529+.186*(z-1.264),z) for z in (.69,1.29,1.754)],.0022,5)
    path('ink',[(-.875,.775,1.741),(-.875,1.070,1.741)],.003,5)
    # The visible fascia is angled. Matching pads keep the bottle bases level.
    for height,slope,z0,centres in (
        (1.534,.186,1.264,(1.549,1.371,1.161,.984)),
        (1.056,.284,1.264,(1.785,1.573,1.388,1.123))):
        for z in centres:
            top=height+(low_rise(z) if height<1.2 else slope*(z-z0))
            pad=kit.box(.235,.047,.15,(-1.011,top-.0235,z))
            for v in pad.verts:
                if v.co.y<top-.01:
                    v.co.y+= (low_rise(v.co.z)-low_rise(z) if height<1.2 else slope*(v.co.z-z))
            add('shelf',pad)
    # The last cleaner and pads extend beyond the lip in perspective.
    box('shelf',-1.032,1.034,1.831,.3,.078,.145,.004)
    # Stepped fascia with a pale folded return along each shelf.
    for upper in (False,True):
        last=1.756
        for left,right in ((.688,1.39),(1.39,last)):
            def lip_y(v):
                return 1.531+.186*(v-1.264) if upper else 1.048+low_rise(v)
            mesh=kit.box(.012,.011,right-left,(-.877,0,(left+right)/2),bevel=.0015)
            for v in mesh.verts:
                v.co.y+=lip_y(v.co.z)-.007
            add('bay',mesh)
    # Side of entrance
    box('door',.972,1.1,1.537,.49,2.20,.06,.004)
    box('edge',.972,.045,1.573,.48,.08,.014,.003)
    box('edge',.972,2.155,1.573,.48,.08,.014,.003)
    # Splayed upper return of the dark jamb beside the shelves.
    for mat,x,d in [('casing',.654,1.55),('edge',.736,1.557)]:
        slab(mat,[(x,0),(x+.021,0),(x+.021,1.89),(x+.078,2.16),(x+.078,2.53),
                  (x+.056,2.53),(x+.056,2.16),(x,1.89)],d,.018)
    slab('casing',[(.656,0),(.744,0),(.744,1.89),(.801,2.16),(.801,2.53),
                   (.713,2.53),(.713,2.16),(.656,1.89)],1.521,.063)
    stores(low_rise)


def rolls(x,y,z,count,r=.11,h=.21,colour='roll'):
    # Elliptical top rim around a recessed core.
    for j in range(count):
        yy=y+h*j
        if j==count-1 and z>.4:
            h+=-.020 if x>.6 else .002
        rim=[(r,0),(r,h-.012),(.91*r,h)]
        if z<.4:
            rim=[(r,0),(r,h)]
        if j==count-1:
            if z<.4:
                rim.append((0,h))
            else:
                rim.extend([(.29*r,h),(.28*r,h-.021),(0,h-.021)])

        if not j and z>.4:
            rim.insert(0,(0,0))
        add(colour,kit.move(kit.lathe(rim,24),x,yy,z),smooth=55)
        # Follow the perspective of each paper cylinder around the crown.
        angle=math.atan2(-x,3.535-z)
        for a in (angle-1.50,angle+1.50):
            stroke([(x+r*sin(a),level,z+r*cos(a)) for level in (yy,yy+h-.01)],.0055)
        stroke([(x+(r+.002)*sin(angle+a*.19),yy+h-.009,z+(r+.002)*cos(angle+a*.19))
                for a in range(-8,9)],.005)
        if j and z>.4 and x>.6:
            path('fold',[(x+(r+.001)*sin(a),yy+.005+.007*cos(a*2+x*20),z+(r+.001)*cos(a)) for a in (-1.3,-.8,-.4,0,.4,.8,1.3)],.0025,4)
        if z<.4 or j==2:
            continue
        if x>.6:
            continue
        path('ink',[(x-.77*r,yy+.052,z+.65*r),(x-.79*r,yy+.099,z+.62*r)],.0027,4)
        path('ink',[(x-.68*r,yy+.054,z+.74*r),(x-.69*r,yy+.067,z+.73*r)],.0025,4)


def stack(x,y,z,count,w=.36,depth=.25,thick=.036):
    for j in range(count):
        level=y+thick*(j+.5)
        # Sweep a folded edge around the front corner. Keep the roll of
        # cloth tangent to the top and bottom faces of each layer.
        side=x<-.8
        reach=(depth if side else w)*.5
        half=(w if side else depth)*.5
        radi=thick*.495
        front=half+.006*sin(j*3.9)+(.014 if side else 0)
        sections=[(-reach,-half),(-reach,front-.012),(-reach*.64,front),
                  (reach*.36,front),(reach*.70,front-.003),(reach,front-.011)]
        if side:
            sections=[(-reach,-half),(reach,-half),(reach,front-.010),
                      (.070,front-.002),(-.060,front-.002),(-reach,front-.019)]
        mesh=bmesh.new()
        rings=[]
        for k in range(5):
            a=k*pi/4
            ring=[]
            for t,d in sections:
                nose=d-radi*(1-sin(a)) if d>0 else d
                height=level+radi*cos(a)+.004*sin(18*t+j*.74)+.002*cos(31*t+j*.44)
                if side:
                    pos=(x+nose-.010+.076*t,height-.144*t,z+t)
                else:
                    pos=(x+t,height,z+nose)
                ring.append(mesh.verts.new(pos))
            rings.append(ring)
        if j==0:
            mesh.faces.new(rings[-1][::-1])
        if j==count-1:
            mesh.faces.new(rings[0])
        for top,bot in zip(rings,rings[1:]):
            for k in range(len(top)):
                if k==1 and not side or k==0 and side:
                    # Rear face rests against the panel.
                    continue
                mesh.faces.new((top[k-1],bot[k-1],bot[k],top[k]))
        bmesh.ops.recalc_face_normals(mesh,faces=mesh.faces[:])
        add('paper',mesh,smooth=78)
        # Short wrinkles alternate at the folded corners. The crease
        # sits just proud of the curved front at the middle of the roll.
        crease=[]
        for t,d in sections[2:5]:
            height=level+.004*sin(18*t+j*.74)+.002*cos(31*t+j*.44)
            if side:
                crease.append((x+d-.009+.076*t,height-.144*t,z+t))
            else:
                crease.append((x+t,height,z+d+.001))
        if j%3==0:
            crease=crease[:2]
        elif j%3==1:
            crease=crease[1:]
        stroke(crease,.0028,'fold')
        if side:
            stroke([(x+d-.008+.076*t,level-.144*t,z+t) for t,d in sections[2:]],
                   .0028,'fold')
        else:
            stroke([(x+t,level+.004*sin(18*t+j*.74),z+d+.002) for t,d in sections[1:]],
                   .0025,'fold')


def tissue(x,y,w,h,vertical=False,pull=False):
    z=.423
    box('box',x,y+h/2,z,w,h,.206,.004)
    box('boxEnd',x+w/2+.001,y+h/2,z,.004,h-.005,.20)
    front=z+.107
    stroke([(x-w/2,y,front),(x-w/2,y+h,front),(x+w/2,y+h,front),(x+w/2,y,front)],.006)
    stroke([(x+w/2,y+h,front),(x+w/2,y+h,z-.102)],.005)
    if pull:
        oval('ink',x,y+h*.49,z+.104,w*.37+.005,h*.39+.005)
        oval('plume',x,y+h*.49,z+.105,w*.37,h*.39)
        slab('lilac',[(x-w/2,y+h*.48),(x-.017,y+h*.73),(x+.002,y+h*.50),
                      (x+.026,y+h*.58),(x+w/2,y+h*.72),(x+w/2,y+h*.92),(x+.005,y+h*.65),
                      (x-.011,y+h*.72),(x-w/2,y+h*.285)],z+.109,.006)
    else:
        a,b=(.051,.09) if vertical else (.09,.051)
        oval('ink',x,y+h*.49,z+.104,a+.005,b+.005)
        oval('lilac',x,y+h*.49,z+.105,a,b)
        for off in (-.023,.023):
            path('fold',[(x+off,y+h*.49-.077,z+.108),(x+off,y+h*.49+.077,z+.108)] if vertical
                 else [(x-.079,y+h*.49+off,z+.108),(x+.079,y+h*.49+off,z+.108)],.0018,4)


def stroke(points,width=.004,material='ink'):
    # Painted lines are narrow strips on the actual surfaces. Wind toward the aisle.
    mesh=bmesh.new()
    pts=list(map(Vector,points))
    prev=None
    for j,p in enumerate(pts):
        tangent=pts[min(j+1,len(pts)-1)]-pts[max(0,j-1)]
        normal=(Vector((0,1.4,3.535))-p).normalized()
        across=normal.cross(tangent).normalized()*(width*.5)
        pair=[mesh.verts.new(p+sign*across) for sign in (-1,1)]
        if prev:
            mesh.faces.new((prev[0],pair[0],pair[1],prev[1]))
        prev=pair
    add(material,mesh)


def bottle(x,y,z,r,h,body,cap,label,style='round',angle=0):
    # Contour, shoulder, crimp collar, separate label following the curve.
    neck=h*.82
    prof=[(0,0),(r,0),(r,h*.69),(r*.974,h*.745),(r*.87,h*.785),(r*.6,neck),(0,neck)]
    if style=='spray':
        prof=[(0,0),(r,0),(r,h*.58),(.89*r,h*.671),(.945*r,h*.68),
              (.92*r,h*.728),(.75*r,h*.773),(.44*r,neck),(0,neck)]
    if style=='pump':
        prof=[(0,0),(r,0),(r,h*.64),(.94*r,h*.714),(.74*r,h*.778),(.48*r,neck),(0,neck)]
    if x>0:
        prof=[(0,0),(r,0),(r,h*.60),(.98*r,h*.64),(.85*r,h*.70),(.59*r,h*.747),(.43*r,h*.755),(0,h*.755)]
        prof[2:4]=[(r,h*.607),(r*1.026,h*.612),(r,h*.617)]
    if x>0 and z<.4:
        prof=[(0,0),(r,0),(r,h*.64),(.59*r,h*.747),(.43*r,h*.755),(0,h*.755)]
    add(body,kit.move(kit.lathe(prof[1:],24),x,y,z),smooth=65)
    cyl(cap,x,y+h*(.84 if x>0 else .866),z,(.37 if style=='pump' else .46)*r,h*(.18 if x>0 else .103),'y',14)
    if x>0:
        # The little cans have a raised seam and a deeply ribbed lid.
        for a in (-1.24,-.77,-.42,0,.51,.96,1.24):
            stroke([(x+.031*sin(a),y+t*h,z+.031*cos(a)) for t in (.75,.928)])
    # Shoulder contours, cap rim and side edges.
    def arc(radius,height):
        stroke([(x+radius*sin(a),y+height,z+radius*cos(a))
                for a in (-1.52,-1.15,-.78,-.39,0,.39,.78,1.15,1.52)],.0045)
    if x>0:
        arc(r*1.04,h*.612)
        arc(r*1.01,h*.655)
    elif style!='spray':
        arc(r*1.02,h*.69)
    arc(r*.48,h*(.93 if x>0 else .917))
    bearing=math.atan2(-x,3.535-z)
    for sign in (-1,1):
        a=bearing+sign*1.42
        stroke([(x+rad*sin(a),y+level,z+rad*cos(a)) for rad,level in prof[1:-1]],.005)
    if x<0:
        for sign in (-1,1):
            a=bearing+sign*1.45
            stroke([(x+.46*r*sin(a),y+h*t,z+.46*r*cos(a)) for t in (.81,.919)])
        if style=='pump':
            stroke([(x+u,y+h*t,z+.011) for u,t in
                    ((-.006,.91),(-.024,.987),(-.015,1.014),(.026,1.01),(.07,.93),(.057,.89),(.023,.946),(.006,.934))])
    if style=='spray':
        cyl('gun',x+.009,y+h*.91,z,.024,.035,'y',18)
        cyl('deep',x+.009,y+h*.87,z,.032,.008,'y',20)
    elif style=='pump':
        path('gun',[(x,y+h*.90,z),(x-.010,y+h*.982,z),(x+.022,y+h*.981,z),(x+.063,y+h*.92,z)],.012,24)
        cyl('deep',x+.063,y+h*.912,z,.012,.006,'y',24)
    elif x<0:
        cyl(cap,x,y+h*.931,z,r*.36,.072*h,'y',14)
    if x<0 and y<1.4:
        radius=(.37 if style=='pump' else .46)*r+.001
        for a in (.34,.83,1.29,1.72):
            stroke([(x+radius*sin(a),y+h*t,z+radius*cos(a)) for t in (.816,.914)],.003)
    if x<0 and (style in ('spray','round') or body=='aqua') and z>.40:
        for a in range(-2,3):
            stroke([(x+r*.466*sin(.39*a+angle),y+h*t,z+r*.466*cos(.39*a+angle)) for t in (.825,.911)],.003,'deep')
    if style=='round' and x<0:
        # Nest the lip against the narrowed shoulder.
        path('deep',[(x+r*.992*sin(a),y+h*.711+.005*cos(2*a-1),
                      z+r*.992*cos(a)) for a in (.32,.54,.80,1.06,1.31,1.53)],.002,4)
    if style=='spray':
        # Tapered front panel wrapped round the curved spray reservoir.
        mesh=bmesh.new()
        previous=None
        for j in range(11):
            theta=.471+.128*j
            u,v=x+(r+.0015)*sin(theta),z+(r+.0015)*cos(theta)
            upper=y+h*(.580-.019*j-.054*max(0,1-j/1.45)**2)
            lower=y+h*(.131-.005*j)
            pair=[mesh.verts.new((u,level,v)) for level in (lower,upper)]
            if previous:
                mesh.faces.new([previous[0],pair[0],pair[1],previous[1]])
            previous=pair
        stroke([v.co+Vector((.002,0,0)) for v in mesh.verts[:][::2]]+
               [v.co+Vector((.002,0,0)) for v in mesh.verts[:][1::2][::-1]]+
               [mesh.verts[:][0].co+Vector((.002,0,0))])
        add('gun',mesh)
    else:
        # Label wrapped round a cylindrical bottle, u angle measured from +v.
        mesh=bmesh.new()
        prev=None
        border=[]
        for j in range(13):
            t=-1+j/6
            theta=angle+(.48 if style=='pump' else .486 if x<0 else .61)*t
            # Squarer radii on the moulded label recesses.
            power=3.4 if x<0 else 2
            dh=(.253 if y>1.4 else .305 if x<0 else .183)*h*max(0.,1-abs(t)**power)**(1/power)
            centre=.451 if y>1.4 else .383 if x<0 else .296
            offsets=(-dh,dh) if dh else (0,)
            pair=[mesh.verts.new((x+(r+.002)*sin(theta),y+h*centre+v,z+(r+.002)*cos(theta)))
                  for v in offsets]
            border.append([v.co.copy() for v in pair])
            if prev:
                mesh.faces.new(prev[:1]+pair+prev[1:])
            prev=pair
        add(label,mesh)
        outline=[p[0] for p in border]+[p[-1] for p in border[-2::-1]]
        stroke([(u+.001*sin(angle),v,d+.001*cos(angle)) for u,v,d in outline],.0042)


def stores(low_rise):
    # Dark and pale lines either side of each recessed bay.
    for a,b in ((.55,1.31),(1.4,2.31)):
        for x in (-.792,.813):
            box('ink',x,(a+b)/2,.543,.006,b-a,.005)
            box('shelf',x+(.006 if x>0 else -.006),(a+b)/2,.545,.005,b-a,.003)
        box('ink',.006,a,.544,1.612,.005,.005)
        box('bay',.006,b,.544,1.612,.006,.005)
    # Back: tightly packed toilet tissue, folded towels and tissue dispensers.
    for x,y,count in ((.481,1.40,3),(.703,1.40,3)):
        rolls(x,y,.431,count,.1105,.222)
    for x in (.308,.522,.711):
        rolls(x,1.40,.19,3,.094,.269,'rollLow')
    stack(-.568,2.129,.25,6,.355,.32,.026)
    cyl('paper',-.589,2.004,.245,.125,.32,'z',28)
    cyl('fold',-.589,2.004,.411,.033,.012,'z',14)
    for x,yy,w,h,vert,pull in ((-.653,1.40,.229,.249,True,False),(-.606,1.649,.241,.230,False,False),
                              (-.365,1.40,.245,.283,False,True),(-.328,1.683,.248,.225,False,True)):
        tissue(x,yy,w,h,vert,pull)
    for x in (-.115,.049,.21):
        box('plum',x,1.64,.36,.15,.48,.26,.007)
    for x in (-.115,.049,.21):
        oval('lilac',x,1.64,.4905,.043,.115)
        box('label',x,1.64,.492,.060,.011,.003)
    for x,y,h in ((-.365,1.4,.283),(-.328,1.683,.225)):
        stroke([(x-.122,y+.285*h,.536),(x-.011,y+.72*h,.536),(x+.005,y+.65*h,.536),
                (x+.122,y+.92*h,.536),(x+.122,y+.72*h,.536),(x+.026,y+.58*h,.536),
                (x+.002,y+.50*h,.536),(x-.017,y+.73*h,.536),(x-.122,y+.48*h,.536)],.004)
    # Lower bay: taped carton with spare cans sitting on its lid.
    box('carton',.364,.752,.34,.78,.43,.39,.006)
    slab('tapeEnd',[(.263,.785),(.439,.83),(.46,.746),(.419,.73),(.408,.71),(.383,.705),(.377,.692),(.287,.677)],.537)
    stack(.189,.967,.322,8,.254,.284,.029)
    for z,xx in ((.264,(.370,.512,.645)),(.447,(.454,.585,.705))):
        for j,x in enumerate(xx):
            front=z>.4
            height=(.286,.275,.26)[j] if front else .290-j*.018
            centre=z+(.028 if j==1 and front else 0)
            bottle(x,.968,centre,.066,height,'rose','cap','label',angle=(-.54,.094,-.658)[j])
            if z>.40:
                path('ink',[(x-.042,.968+.183-j*.01,z+.05),(x+.034,.968+.179-j*.01,z+.054)],.002,4)
    box('paper',-.643,.973,.332,.246,.034,.22,.012)
    cyl('paper',-.634,1.122,.335,.132,.28,'z',32)
    cyl('fold',-.634,1.122,.480,.042,.014,'z',14)
    cyl('paper',-.654,.748,.323,.135,.416,'y',32)
    wrap=bmesh.new()
    prev=None
    for k in range(15):
        a=-1.50+k*.21
        u,v=-.654+.136*sin(a),.323+.136*cos(a)
        pair=[wrap.verts.new((u,y,v)) for y in (.541,.650+.126*sin(a+.2))]
        if prev:
            wrap.faces.new((prev[0],pair[0],pair[1],prev[1]))
        prev=pair
    add('stripe',wrap)
    stroke([(-.634+.134*cos(k*tau/32),1.122+.134*sin(k*tau/32),.475)
            for k in range(33)],.0035,'fold')
    # A torn diagonal stripe on the wrapper and the loose paper edge.
    path('fold',[(-.706,1.137,.477),(-.677,1.176,.477),(-.619,1.188,.477)],.003,5)
    # Follow the sheet surface so the little rolled seams stay attached.
    for y0 in (1.409,1.623):
        path('fold',[(.709+.116*sin(a),y0+.016*cos(a),.431+.116*cos(a))
                     for a in (-1.05,-.60,-.18,.28,.74,1.13)],.0022,5)
    for y0 in (1.654,1.875):
        path('fold',[(.632,y0+.062,.518),(.631,y0,.517),(.639,y0-.003,.524)],.0023,5)
    path('fold',[(.751,2.032,.539),(.718,2.039,.546),(.703,2.033,.547)],.002,5)
    for x in (-.115,.049,.21):
        stroke([(x-.075,1.4,.493),(x-.075,1.88,.493),(x+.075,1.88,.493),
                (x+.075,1.4,.493)],.005)
        oval('ink',x,1.64,.4903,.048,.12)
    for x in (-.791,.813):
        for y0 in (1.31,2.31):
            stroke([(x,y0,.545),(x,y0,.02)],.005)
    stroke([(.757,.549,.537),(.757,.962,.537),(-.023,.962,.537),(-.023,.55,.537)],.006)
    stroke([(.263,.785,.539),(.439,.83,.539),(.46,.746,.539),(.419,.73,.539),
            (.408,.71,.539),(.383,.705,.539),(.377,.692,.539),(.287,.677,.539),(.263,.785,.539)])
    stroke([(-.654+.136*sin(a),.955-.016*cos(a),.323+.136*cos(a))
            for a in (-1.35,-.99,-.55,-.12,.38,.86,1.40)],.0035,'fold')
    for x,y0 in ((.455,2.058),(.66,2.03),(.736,2.018),(.656,1.83)):
        stroke([(x-.012,y0-.013,.547),(x-.006,y0-.004,.548),(x+.009,y0,.549)],.004)
    # Exposed sheet curls on the back roll and the lower can flutes.
    path('fold',[(.376,1.863,.503),(.374,1.908,.499),(.378,1.925,.506)],.002,5)
    path('fold',[(.734,1.54,.548),(.727,1.606,.548)],.0026,4)
    for x,y0 in ((.481,1.622),(.702,1.622),(.702,1.844),(.481,2.066),(.702,2.043)):
        stroke([(x+.118*sin(a),y0-.008+delta,.431+.118*cos(a)) for a,delta in
                ((-.69,-.013),(-.58,-.002),(-.36,.001),(-.31,-.009),(-.24,0),(.12,.003),(.42,0),(.60,-.008))],.004)
    for x,y0 in ((.419,1.435),(.643,1.685),(.641,1.89),(.419,1.687)):
        stroke([(x,y0+.052,.533),(x-.002,y0,.533),(x+.003,y0-.009,.536)],.0045)
    for x,h,z in ((.454,.286,.447),(.585,.275,.475),(.705,.260,.447)):
        for j in range(-2,3):
            a=.45*j
            path('deep',[(x+.032*sin(a),.968+h*t,z+.032*cos(a))
                         for t in (.758,.920)],.002,4)
    # Visible front corners of the two shelf bays.
    for y0 in (.55,1.40):
        stroke([(-.794,y0,.541),(.812,y0,.541)],.0045)
    for y0 in (1.31,2.31):
        stroke([(-.792,y0,.545),(.813,y0,.545)],.005)
    # Short split seams on the exposed sheet ends.
    for x,y0 in ((.44,1.595),(.701,1.826),(.482,1.831),(.709,1.405)):
        path('fold',[(x-.028,y0+.009,.544),(x-.009,y0+.016,.546),
                     (x+.013,y0+.017,.546),(x+.028,y0+.018,.543)],.0022,5)
    stroke([(.350,.952,.539),(.567,.952,.539)],.004,'ink')
    for x,z,h in ((.454,.447,.286),(.585,.475,.275),(.705,.447,.260)):
        for side in (-1,1):
            a=side*1.54
            stroke([(x+.031*sin(a),.968+t*h,z+.031*cos(a)) for t in (.753,.932)],.0045)
        stroke([(x+.031*sin(a),.968+.933*h,z+.031*cos(a))
                for a in (-1.5,-1.08,-.62,-.18,.27,.71,1.14,1.50)],.004)
    # A pair of crimp marks on the front cleaner.
    for line in (1.133,1.14):
        stroke([(.594,line,.55),(.609,line+.002,.547),(.62,line-.002,.540)],.0035)
    # Side stores face across the aisle.
    topcase=kit.box(.308,.324,.425,(-1.073,2.292,1.455),bevel=.005)
    for v in topcase.verts:
        v.co.y-=.252*(v.co.z-1.455)
    add('carton',topcase)
    box('ink',-1.073,2.081,1.669,.299,.005,.004)
    stack(-1.015,2.009,.959,8,.275,.453,.028)
    carton=kit.box(.306,.383,.678,(-1.03,.868,1.407),bevel=.003)
    bmesh.ops.bisect_plane(carton,geom=carton.verts[:]+carton.edges[:]+carton.faces[:],
                           plane_co=(0,0,1.39),plane_no=(0,0,1))
    for v in carton.verts:
        v.co.y+=low_rise(v.co.z)-.024
    add('carton',carton)
    slab('tapeEnd',[(.951,1.013),(1.175,1.002),(1.175,.902),(1.110,.913),(1.087,.901),
                    (1.067,.911),(1.045,.901),(.951,.891)],-.874,plane='zy')
    # Split painter's tape: the carton edge catches the exposed flap.
    path('crease',[(-.872,.913,1.110),(-.872,.901,1.087),(-.872,.911,1.067)],.002,4)
    # Fluted cap emerging above the left stack and the carton seam.
    cyl('rollLow',-1.046,2.307,1.17,.031,.042,'x',14)
    box('rollLow',-1.053,2.274,1.173,.053,.044,.043,.003)
    for j in range(-2,3):
        path('ink',[(-1.068,2.307+.032*sin(j*.48),1.17+.032*cos(j*.48)),
                    (-1.026,2.307+.032*sin(j*.48),1.17+.032*cos(j*.48))],.002,4)
    path('deep',[(-.916,2.214,1.247),(-.916,2.272,1.247),(-.916,2.393,1.247)],.0025,4)
    for z,h,body,cap,label,style in ((1.716,.441,'aqua','rail','foam','plain'),(1.531,.466,'ochre','label','label','round'),
                    (1.322,.539,'aqua','gun','gun','spray'),(1.146,.538,'ocean','gun','foam','round')):
        offset={'plain':.013,'round':.006 if body=='ochre' else .008,'spray':.007}[style]
        base=1.534+(z-.154-offset-1.264)*.186
        height=h-.059+(.014 if body=='ochre' else .017 if style=='spray' else .014 if style=='plain' else .013)
        centre={'aqua':-.939 if style=='spray' else -.985,'ochre':-.979,'ocean':-.958}[body]
        if style=='spray':
            height-=.062
        elif body=='ocean':
            height-=.014
        bottle(centre,base,z-.154-offset,.075,height,body,cap,label,style,
               -1.20 if style=='plain' else .755 if body=='ochre' else .89)
    # Moulded handle and collar of the smaller dark blue decanter.
    cyl('gun',-.944,1.889,.984,.031,.033,'y',24)
    path('ocean',[(-.920,1.822,1.018),(-.875,1.787,1.045),(-.856,1.764,1.030),
                  (-.862,1.723,1.035),(-.913,1.691,1.023)],.018,24,steps=1)
    stroke([(-.891,1.807,1.047),(-.861,1.790,1.05),(-.841,1.763,1.04),
            (-.842,1.728,1.044),(-.866,1.696,1.05),(-.904,1.676,1.041)],.005)
    box('gun',-.939,1.906,1.063,.032,.020,.156,.004)
    for x,z in ((-.980,1.371),(-.943,1.161)):
        for k in range(5):
            a=.39+k*.43
            stroke([(x+.036*sin(a),height,z+.036*cos(a)) for height in
                    ((1.776,1.826) if z<1.1 else (1.84,1.876) if z<1.25 else (1.873,1.928))],.003)
    # Store spray head positions relative to the shelf clearance. The collar,
    # moulded trigger, handle and ink all move as a single casting.
    first_head=len(model.nodes['closet']['pieces'])
    # The trigger neck has its own fluted collar and an overhanging lip.
    cyl('gun',-.925,1.891,1.161,.034,.033,'y',18)
    for yy in (1.875,1.907):
        stroke([(-.925+.035*sin(a),yy,1.161+.035*cos(a))
                for a in (-.71,-.27,.08,.46,.84,1.19,1.52,1.88,2.20)])
    stroke([(-.873,1.597,1.191),(-.872,1.66,1.19),(-.872,1.745,1.19)],.0038)
    # Shoulder seam running toward the trigger stem.
    path('ink',[(-.889,1.771,1.225),(-.888,1.806,1.220),
                (-.901,1.849,1.215),(-.924,1.882,1.211)],.0024,4)
    stroke([(-.949,1.91,1.2),(-.956,1.979,1.20),(-.977,2.003,1.20),
            (-.967,2.02,1.20),(-.942,2.027,1.20),(-.907,2.015,1.20),
            (-.87,1.979,1.20),(-.867,1.96,1.20),(-.876,1.95,1.2),(-.891,1.955,1.20)])
    stroke([(-.946,1.828,1.201),(-.927,1.850,1.201),(-.911,1.856,1.203)],.003)
    # A single trigger casting with separate finger lever and nozzle lip.
    slab('gun',[(-.948,1.904),(-.954,1.979),(-.972,1.989),(-.978,2.005),
                (-.969,2.020),(-.946,2.026),(-.907,2.015),(-.871,1.979),
                (-.861,1.960),(-.872,1.950),(-.891,1.955),(-.915,1.904)],1.181,.046,b=.003)
    path('gun',[(-.891,1.963,1.185),(-.87,1.927,1.181),(-.884,1.904,1.170),
                (-.904,1.887,1.164)],.008,8,steps=2)
    path('deep',[(-.961,2.007,1.199),(-.942,2.004,1.199),(-.93,2.00,1.199)],.002,4)
    path('deep',[(-.906,1.995,1.208),(-.886,1.978,1.208),(-.876,1.956,1.199)],.002,4)
    for piece in model.nodes['closet']['pieces'][first_head:]:
        for v in piece.data.vertices:
            v.co.y-=.051
    for z,h,body,cap,label,style in ((1.855,.166,'wine','cap','gun','round'),(1.458,.275,'plume','copper','copper','pump'),
                    (1.256,.274,'mint','mint','aqua','round'),(1.014,.360,'wine','roll','roll','plain')):
        body_x={'plain':-.964,'pump':-.982,'round':-.985 if body=='mint' else -.977}[style]
        panel_angle={'plain':.750,'pump':.941,'round':.865}[style]
        bottle(body_x,1.056+low_rise(z-.033),z-.033,.072,
               h+(.008 if z>1.5 else .001),body,cap,label,style,panel_angle)
    # Seat the pole in the wringer and bend under the shelf return.
    path('timber',[(-.731,.205,1.136),(-.762,.89,1.055),(-.839,1.422,.993),
                   (-.874,1.565,.976)],.032,24)
    # Return of the printed paper stock behind the foreground rack.
    box('rack',-1.012,2.414,.955,.326,.018,.524,.004)
    # Jagged tape and scored carton corners.
    path('ink',[(-.872,.993,1.173),(-.872,.936,1.173),(-.872,.903,1.171)],.002,4)
    path('crease',[(-.875,.67,1.24),(-.875,.74,1.23),(-.875,.901,1.24)],.002,4)
    path('grain',[(-.948,2.243,1.165),(-.948,2.260,1.165)],.002,4)
    for y,slope,thick in ((1.009,.284,.078),(1.488,.186,.086)):
        for off in (-thick/2,thick/2):
            stroke([(-.876,y+off+(low_rise(z) if y<1.2 else (z-1.264)*slope),z)
                    for z in (.685,1.39,1.756)],.004)
    for delta in (-.024,.018):
        stroke([(-.874+.024,1.565,.976+delta*.65),
                (-.841+.029,1.43,1.160-.117*1.43+delta*.65),
                (-.810+.029,1.22,1.160-.117*1.22+delta*.65)],.003,'grain')
    stroke([(-.872,1.013,.951),(-.872,.891,.951),(-.872,.901,1.045),(-.872,.911,1.067),
            (-.872,.901,1.087),(-.872,.913,1.11),(-.872,.902,1.175),(-.872,1.003,1.175)])
    stroke([(-.875,1.009,z) for z in (.938,1.02,1.10,1.18)],.0035)
    # Ink follows the timber around the bullnose.
    stroke([(-.874+.032*sin(t),1.565+.032*cos(t),.976)
            for t in (-1.6,-1.18,-.68,-.3,0,.41,.84,1.23,1.64)],.003,'grain')
    # Handle and wringer
    closet_detail()


def closet_detail():
    for x,z in ((-.958,1.29),(-.958,1.046)):
        path('ink',[(x+.048,1.862,z+.049),(x+.063,1.870,z+.023),(x+.07,1.869,z-.011)],.002,4)
    # Ink each spacer in the plane normal to the stem.
    def rim(t,rad):
        p=Vector((.918+.358*t,1.195+.934*t,1.655))
        right=Vector((.934,-.358,0))
        front=Vector((0,0,1))
        stroke([p+rad*(right*sin(a)+front*cos(a)) for a in
                (-1.72,-1.30,-.90,-.43,0,.45,.88,1.21,1.68)],.0036)
    for t,rad in ((-.183,.030),(-.156,.030),(-.129,.030),(-.103,.029),
                  (.104,.022),(.121,.022),(.144,.022),(.170,.022),(-.009,.045)):
        rim(t,rad)
    for sign in (-1,1):
        stroke([(.918+.358*t+sign*r,1.195+.934*t-.38*sign*r,1.655)
                for t,r in ((-.254,.023),(-.19,.029),(-.17,.034),(-.116,.034),(-.10,.023),(-.012,.036),
                            (.003,.058),(.019,.064),(.033,.059),(.051,.036),(.051,.006),(.215,.006))])
    for t,rad,half in ((-.17,.039,.014),(-.143,.039,.014),(-.116,.039,.014),
                       (.112,.03,.009),(.135,.03,.009),(.161,.03,.009)):
        for sign in (-1,1):
            stroke([(.918+.358*(t+dt)+sign*r*.934,1.195+.934*(t+dt)-.358*sign*r,1.655)
                    for dt,r in ((-half,rad*.71),(-half*.62,rad*.94),(0,rad),(half*.62,rad*.94),(half,rad*.71))],.003)

    for sign in (-1,1):
        stroke([(.918+.358*t+sign*.934*rad,1.195+.934*t-.358*sign*rad,1.655)
                for t,rad in ((-.010,.045),(.001,.062),(.012,.067),(.026,.065),(.045,.052),(.051,.039))],.0045)
    rim(.051,.040)
    rim(.026,.066)
    rim(-.01,.046)
    # Right-hand floor tool: flared hand grip, spacers, stem and indicator.
    def part(m,lo,hi,r,top):
        mid=(lo+hi)/2
        half=(hi-lo)/2
        if m=='steelBlue':
            inner=.022
            shape=kit.lathe([(inner,-half),(r,0),(inner,half)],24)
        else:
            shape=kit.cylinder(r,hi-lo,segments=24,bevel=0,r2=top)
        add(m,kit.move(kit.turn(shape,'z',-21),.918+.358*mid,1.195+.934*mid,1.655))
    part('shaft',-1.255,-.170,.025,.031)
    add('shaft',kit.move(kit.turn(kit.cylinder(.025,.064,segments=24,bevel=0),'z',-21),.456,.039,1.655))
    for a in (-.170,-.143,-.116):
        part('steelBlue',a-.014,a+.014,.039,.039)
    part('shaft',-.128,-.006,.020,.040)
    collar=kit.lathe([(0,-.010),(.045,-.010),(.062,.001),(.067,.012),
                      (.065,.026),(.052,.045),(.039,.051),(0,.051)],24)
    add('steelBlue',kit.move(kit.turn(collar,'z',-21),.919,1.195,1.655))
    part('fold',.049,.218,.007,.005)
    profile=[(.006,.102)]
    for centre in (.112,.135,.161):
        profile.extend([(.021,centre-.009),(.030,centre),(.021,centre+.009),(.006,centre+.010)])
        rim(centre,.0305)
    add('steelBlue',kit.move(kit.turn(kit.lathe(profile,24),'z',-21),.918,1.195,1.655))
    add('lampTip',kit.ball(.011,(.997,1.402,1.655),24,4))
    stroke([(.997+.011*cos(k*pi/10),1.402+.011*sin(k*pi/10),1.655)
            for k in range(21)],.0028)
    for offset in (-.023,.013):
        path('grain',[(-.762-.145*(y-.89)+offset*.32,y,1.160-y*.117+offset) for y in (.71,1.13,1.32,1.53)],.002,4)
    path('grain',[(-.862,1.48,.999),(-.852,1.388,1.007),(-.845,1.34,1.017)],.002,5)
    # Cap on the timber handle.
    add('timber',kit.ball(.032,(-.874,1.565,.976),24,4))
    for sign in (-1,1):
        stroke([(-.874+.031*sign,1.565,.976-.008*sign),(-.754+.031*sign,.71,1.160-.117*.71-.008*sign)],.005)
    # Mop strands, bucket, wire bail and grip, below the crop.
    for k in range(8):
        a=tau*k/8
        path('roll', [(-.731,.194,1.136),(-.731+.075*cos(a),.105,1.136+.085*sin(a)),
                       (-.731+.13*cos(a),.012,1.136+.153*sin(a))],.018,5,steps=1)
    cyl('band',-.731,.193,1.136,.058,.062,'y',12)
    add('bucket',kit.move(kit.lathe([(0,0),(.145,0),(.19,.32),(.194,.322),(.194,.336),(.176,.336),
                              (.13,.019),(0,.019)],24),-.72,0,.78))
    path('wire',[(-.906,.29,.78),(-.875,.41,.78),(-.768,.49,.78),(-.672,.49,.78),(-.565,.41,.78),(-.534,.29,.78)],.006,6,steps=2)
    cyl('grip',-.72,.49,.78,.013,.107,'x',24)
    for x in (-.906,-.534):
        cyl('wire',x,.29,.78,.014,.032,'x',24)
    # Highlights and torn tape edges
    path('fold',[(.37,.961,.54),(.572,.961,.54)],.002,4)
    path('fold',[(.708,.558,.54),(.696,.771,.54)],.002,4)
    stroke([(-.710,2.048,.409),(-.666,2.075,.409),(-.629,2.077,.409)],.005,'chalk')
    stroke([(-.751,1.093,.476),(-.753,1.123,.476),(-.746,1.14,.476)],.006,'chalk')


quarters()
room = 'closet'
closet()
tris = sum(model.finish().values())
print('TRIS',tris,'of 45000',flush=True)
for ob in model.made.values():
    for each in ob.data.color_attributes['shade'].data:
        s=min(1.,.62+.38*(each.color[0]-.3)/.7)
        each.color=(s,s,s,1.)
    # Bake the dark edges of the lay into the cords, including the return
    # seen through the net. No extra line pass is needed at runtime.
    if ob.name.startswith('hammock'):
        mesh=ob.data
        shade=mesh.color_attributes['shade'].data
        for face in mesh.polygons:
            material=mesh.materials[face.material_index].name
            if material not in ('twine','rope','spar'):
                continue
            edge=abs(face.normal.x)
            factor=.115+.885*min(1,max(0,(edge-.25)*2.10))
            if material=='twine':
                factor*=1-.84*max(0,min(1,(face.center.y+.16)*3))
            for index in face.loop_indices:
                c=shade[index].color
                shade[index].color=(*[v*factor for v in c[:3]],1)
def panel_maps():
    """Painted steel plate in the same metre UVs that the kit uses for shade."""
    import numpy as np
    size=512
    y,x=np.indices((size,size))
    seam=np.minimum(x,y)
    dark=(seam<2)
    lip=(seam==3)
    radius=np.hypot(np.minimum(x,size-x)-14,np.minimum(y,size-y)-14)
    height=np.zeros_like(x,dtype=float)
    height[dark]=-.8
    height[lip]=.25
    height[radius<4]=.55
    height[(radius>=4)&(radius<5)]=-.6
    # Lapped paint, a short chipped highlight and a recessed screw slot.
    # Use a periodic brush profile so light follows the rolled plate edge.
    brush=.009*np.sin(tau*(y*73+x*2)/size)+.005*np.sin(tau*(y*119-x)/size)
    wear=(seam==4)&((x+3*y)%113<21)
    drive=(radius<3.8)&(abs(np.minimum(x,size-x)-14)<1)
    height+=brush
    height[wear]=.33
    height[drive]=-.25
    dy,dx=np.gradient(height)
    normal=np.stack((-dx,-dy,np.ones_like(dx)),axis=-1)
    normal/=np.linalg.norm(normal,axis=-1,keepdims=True)
    def bake(name,rgb,is_normal=False):
        img=bpy.data.images.new(name,size,size,alpha=False)
        img.colorspace_settings.name='Non-Color' if is_normal else 'sRGB'
        rgba=np.ones((size,size,4),dtype='f')
        rgba[:,:,:3]=rgb if is_normal else np.where(rgb<=.0031308,12.92*rgb,1.055*rgb**(1/2.4)-.055)
        img.pixels.foreach_set(rgba.ravel())
        img.update()
        img.pack()
        return img
    relief=bake('quarters-panel-normal',.5+.5*normal,True)
    for name in ('steel','rear','deck','leaf','rack','door','deep','desk','shelf','casing'):
        tint=np.ones_like(height)
        tint+=brush
        tint[wear]=1.32
        tint[dark]=.72
        tint[lip]=1.14
        tint[radius<5]=.4
        tint[(radius<3)&(x%256<16)]=1.38
        tint[drive]=.32
        colour=bake('quarters-'+name,tint[:,:,None]*np.array(linear(paint[name])))
        tree=model.mats[name].node_tree
        bs=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
        def texture(img):
            tex=tree.nodes.new('ShaderNodeTexImage')
            tex.image=img
            return tex.outputs['Color']
        tree.links.new(texture(colour),bs.inputs['Base Color'])
        bump=tree.nodes.new('ShaderNodeNormalMap')
        bump.inputs['Strength'].default_value=.48
        tree.links.new(texture(relief),bump.inputs['Color'])
        tree.links.new(bump.outputs[0],bs.inputs['Normal'])


panel_maps()

if '--preview' not in sys.argv:
    counts={k:len(v.data.loop_triangles) for k,v in model.made.items()}
    assert counts['closet']+counts['door_closet']<=22500
    assert tris-counts['closet']-counts['door_closet']<=27000
    assert tris <= 45000
    model.write(str(HERE.parent/'quarters.glb'))
