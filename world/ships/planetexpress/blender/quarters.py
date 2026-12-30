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
             flag='263711', braid='302d0c', printRed='892f24', spar='3a3c37',
             twine='40321e', rope='51422b', cord='352b19', plate='232322',
             rack='1e222e', bay='191d28', deep='12151e', shelf='202736',
             door='1b1a18', casing='171b1c', edge='24292d', box='21333f',
             boxEnd='11282d', lilac='343956', plume='43344b', paper='343a50',
             fold='292d40', roll='35384b', rollLow='2e3142', carton='2c272d',
             tapeEnd='404053', cap='18213a', label='371429', rose='432e31',
             ochre='383526', aqua='1a323c', wine='381f26', gun='2b323e',
             ocean='192747', mint='1b3516', copper='493325', foam='334355',
             timber='372e24', grain='201916', shaft='172931', steelBlue='263b44',
             lampTip='788f36', cloth='471525', denim='1b2732', glass='172a29',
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
    add(m,kit.cylinder(r,h,(x,y,z),axis,n,b),node)


def path(m,points,r,n=6,node=None,steps=1):
    add(m,kit.tube(points,r,n,steps),node,65)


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
    box('leaf',-.0565,1.04,.90,.035,2.08,1.18,.005,'door_quarters')
    box('leaf',-.0375,.965,.9,.003,1.922,1.168,.0005,'door_quarters')
    for v in (a,b):
        box('ink',-.024,1.05,v,.06,2.09,.033,.003)
        box('jamb',-.046,1.05,v,.09,2.09,.021,.003)
    slab('jamb',[(a,2.05),(b,2.065),(b,2.149),(a,2.149)],-.015,.09,plane='zy')
    box('trim',-.01,2.145,.9,.067,.016,b-a)
    slab('jamb',[(a,2.05),(a+.071,2.065),(a,1.99)],.014,.034,plane='zy')
    slab('jamb',[(b,2.065),(b-.064,2.062),(b,2.013)],.014,.034,plane='zy')
    for v in (.35,.56):
        box('glint',-.015,2.083,v,.014,.122,.025)
    # Inside face of the lintel, inset channel and rounded returns.
    slab('jamb',[(a,2.050),(b,2.060),(b,2.067),(a,2.008)],.009,.02,plane='zy')
    path('ink',[(.019,2.013,.31),(.019,2.032,.38),(.019,2.049,1.366),
                (.019,2.038,1.46),(.019,1.98,1.486)],.008,7,steps=3)
    # Recess within the moving leaf, with the two exposed stops.
    slab('jamb',[(.315,1.928),(1.48,1.928),(1.48,2.043),(.315,1.936)],
         -.038,.0014,plane='zy',node='door_quarters')
    path('ink',[(-.038,1.926,.32),(-.038,1.926,1.373),(-.038,1.92,1.421),
                (-.038,1.89,1.45),(-.038,.88,1.45)],.002,6,'door_quarters',3)
    for v in (1.156,1.254):
        box('trim',-.037,1.946,v,.0018,.039,.041,0,'door_quarters')
    # Curved corner ribs, paired foot seams and recessed heads.
    for u,s in ((.018,1),(W-.018,-1)):
        path('trim',[(u,0,.035),(u,2.51,.035),(u+s*.012,2.62,.035),
                     (u+s*.10,2.96,.035),(u+s*.16,H-.003094,.035)],.046,12,steps=3)
        box('glint',u+s*.033,1.30,.070,.008,2.60,.006)
        for i in range(6):
            y=.414+i*.416
            oval('ink',u,y,.083,.012,.018,8)
            oval('glint',u+.003,y,.086,.005,.013,8)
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
        oval('ink',u,.080,.055,.013,.018,8)
        oval('glint',u+.003,.080,.058,.006,.012,8)
    # The deck plate returns just below the wall. Each narrow stripe has a dark partner.
    for u in (.096,W-.096):
        box('ink',u,.009,.08,.012,.012,.06)
    for u in (.52,2.44):
        box('trim',u,.061,D-.02,.08,.104,.04,.003)
    # Ceiling ladder
    for u in (.284,.803):
        box('rail',u,1.687,.190,.058,2.746,.075,.009)
        box('rung',u-.013,1.686,.229,.012,2.728,.003)
        for y in (.363,2.89):
            cyl('rail',u,y,.09,.024,.18,'z',10)
            cyl('trim',u,y,.015,.047,.03,'z',12)
    for k in range(8):
        cyl('rung',.544,(.694,.999,1.311,1.651,1.993,2.331,2.67,3.01)[k],.197,.027,.50,'x',18)
    # Desk intruding at lower left. Teal oval plate on the opposite wall.
    cabinet=kit.box(.481,.76,.523,(.2415,.38,2.615),bevel=.009)
    for point in cabinet.verts:
        point.co.x-=.090*(point.co.z-2.3535)/.523*point.co.x/.475
    add('desk',cabinet)
    # The leading edge of the writing surface flares toward the door.
    for m,y,h in (('lip',.784,.036),('ink',.764,.008)):
        top=kit.box(.522,h,.555,(.261,y,2.601),bevel=min(.009,h*.32))
        for point in top.verts:
            point.co.x-=.13*(point.co.z-2.3235)/.555*point.co.x/.522
        add(m,top)
    path('ink',[(.522,.781,2.334),(.393,.781,2.87)],.0045,6)
    cyl('trim',W-.012,.977,1.177,.206,.024,'x',44)
    for y in (.837,1.126):
        cyl('ink',W-.026,y,1.177,.012,.006,'x',8)
    for u in (.284,.803):
        for y in (.356,2.89):
            cyl('glint',u,y,.038,.033,.011,'z',18)
            cyl('ink',u,y,.045,.013,.006,'z',10)
    # Wall paper, tape at the corners. The graphic and lettering are relief.
    slab('board',[(.994,2.01),(1.54,1.99),(1.58,2.92),(1.04,2.94)],.009,.012)
    for x,s in ((.996,-1),(1.54,1),(1.035,1),(1.573,-1)):
        add('tape',kit.move(kit.turn(kit.box(.023,.084,.006,bevel=.001),'z',s*-39),x,2.014 if x in (.996,1.54) else 2.925,.020))
    slab('flag',[(1.869,1.76),(1.895,1.441),(2.604,1.669)],.019,.009)
    path('braid',[(1.863,1.757,.03),(1.894,1.445,.03)],.018,8)
    for x,y in ((1.863,1.757),(1.894,1.445)):
        path('braid',[(x,y,.03),(x-.039,y,.03),(x-.05,y-.073,.035),(x-.064,y-.093,.03)],.008,6,steps=3)
    path('braid',[(1.898,1.74,.026),(2.505,1.666,.026),(1.918,1.465,.026)],.005,5)
    path('braid',[(1.9,1.446,.033),(1.868,1.415,.034),(1.885,1.367,.034),
                  (1.872,1.343,.034)],.008,6,steps=3)
    for i in range(2):
        hammock(i)
    extras32()


def hammock(i):
    name='hammock_'+str(i+1)
    # Both nets run from the far wall to an unseen spreader.
    y=.702+1.604*i
    box('trim',2.415,y+.36,3.41,.93,.062,.060,.006)
    for z in (0,3.42):
        box('plate',1.966,y+.375,z+.018,.115,.16,.036,.006)
        cyl('braid',1.966,y+.375,z+.055,.029,.06,'z',12)
    for z,end in ((.42,0),(2.94,3.42)):
        cyl('spar',2.103+(.374 if end else 0),y,z,.035,.863,'x',18,name,.004)
        for x in (1.713,2.446):
            path('rope',[(1.966,y+.375,.08 if not end else end+.055),(x+(.384 if end else 0),y,z)],.015,8,name)
    # Sections interpolate the two traced edges of each unloaded bed.
    # Each station gives (left, right, left drop, right drop, internal sag).
    stations = [
        (1.713,2.446,0,0,0),
        (1.762,2.581,.266,.183,.021),
        (1.873,2.642,.418,.294,.024),
        (2.013,2.728,.513,.357,.012),
        (2.211,2.822,.513,.408,.012),
        (2.41,2.836,.482,.395,.01),
        (2.531,2.853,.433,.369,.008),
        (2.55,2.852,.411,.361,.017),
        (2.44,2.85,.32,.292,.041),
        (2.26,2.85,.17,.16,.023),
        (2.097,2.83,0,0,0)]
    if i:
        stations = [
            (1.713,2.446,0,0,0),
            (1.938,2.445,.123,.331,.015),
            (2.178,2.464,.229,.493,.011),
            (2.309,2.513,.329,.608,.008),
            (2.387,2.565,.41,.641,.004),
            (2.467,2.761,.465,.566,.004),
            (2.55,2.803,.491,.565,.007),
            (2.626,2.838,.450,.527,.021),
            (2.54,2.85,.384,.390,.023),
            (2.26,2.85,.244,.198,.026),
            (2.097,2.83,0,0,0)]

    def net(t,w):
        k=min(9,int(t*10))
        f=t*10-k
        a,b,c,d=(Vector(stations[max(0,min(10,k+j))]) for j in (-1,0,1,2))
        l,r,p,q,bow=b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))
        drop=p*(1-w)+q*w+bow*4*w*(1-w)
        depth=.42+2.52*t+(.132 if not i else -.14)*sin(t*pi)
        # The upper net hangs more deeply along the wall. The unseen tail
        # carries the last fraction of its vertical fall before the return.
        if i:
            drop+=.068*w*max(0,1-abs(t-.68)*5)
        return (l+(r-l)*w,y-drop,depth)

    for edge in (0,1):
        path('rope',[net(k/36,edge) for k in range(37)],.016,8,name)
    # Clip each diagonal at the selvage and at the spreader bar.
    for direction in (1,-1):
        for j in range(-6,34):
            start=max(0,-j/6) if direction==1 else max(0,(j-27)/6)
            stop=min(1,(27-j)/6) if direction==1 else min(1,j/6)
            if stop<=start:
                continue
            row=[]
            samples=8 if j<14 else 4
            for k in range(samples+1):
                w=start+(stop-start)*k/samples
                t=(j+direction*w*6)/27
                row.append(net(t,w))
            path('twine',row,.0095,5,name)
    # The ends of the mesh are hitched to the spar at the diamond pitch.
    for j in range(1,6):
        for t,side in ((0,1),(1,-1)):
            u,height,z=net(t,j/6)
            path('rope',[(u-.014,height-.026,z),(u,height-.039,z+side*.015),
                         net(t+side/27,(j+.5)/6)],.0095,5,name)
    # The first row loops up around the spar, the outer lines are doubled.
    for j in range(7):
        u=1.713+.733*j/6
        for d,side in ((.42,1),(2.94,-1)):
            x=u+(.384 if side<0 else 0)
            path('rope',[(x-.013,y-.031,d+side*.016),(x-.005,y+.021,d+side*.036),
                         (x,y+.041,d),(x+.007,y+.016,d-side*.036),
                         (x+.011,y-.03,d-side*.027),(x-.013,y-.035,d+side*.016)],.008,5,name)


    # Keep the original movable mesh bounds, including the unseen spreader.
    # Fit the cords in mesh space before baking, retaining identity pivots.
    points=[v.co for ob in model.nodes[name]['pieces'] for v in ob.data.vertices]
    low,high=((.17452021,1.07612181), (1.64356065,2.68012166))[i]
    for axis,(lo,hi) in enumerate(((-.83212638,2.58769894),(low,high),(-.0021858,1.3095))):
        first=min(p[axis] for p in points)
        scale=(hi-lo)/(max(p[axis] for p in points)-first)
        for p in points:
            p[axis]=lo+(p[axis]-first)*scale


def extras32():
    # Hand-built pennant lettering, outlines under the red strokes.
    letters = {
        'M': [[(0,0),(0,1),(.48,.32),(1,1),(1,0)]],
        'A': [[(0,0),(.5,1),(1,0)],[(.22,.42),(.78,.42)]],
        'R': [[(0,0),(0,1),(.7,1),(1,.78),(.74,.50),(0,.50)],[(.45,.5),(1,0)]],
        'S': [[(.97,.82),(.72,1),(.19,.94),(.02,.68),(.94,.33),(.82,.05),(.23,0),(0,.22)]],
        'U': [[(0,1),(0,.23),(.25,.03),(.70,.03),(1,.26),(1,1)]]}
    for j,ch in enumerate('MARSU'):
        u=1.942+j*.089+.028*(j==4)
        h=.106-.009*j
        for stroke in letters[ch]:
            for mat,r,z in [('ink',.015,.037),('printRed',.0095,.049)]:
                path(mat,[(u+t*.053-.009*k,1.547+.013*j+h*k,z) for t,k in stroke],r,5)
    for x,y in ((1.878,1.744),(1.901,1.454)):
        cyl('braid',x,y,.043,.014,.008,'z',14)
        cyl('glint',x,y,.048,.007,.004,'z',10)
    # Tape, dots and raised segments of the print.
    path('lilac',[(1.011,2.035,.029),(1.207,2.091,.029),(1.522,2.028,.029)],.0065,5)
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
        x=1.942+j*.089+.028*(j==4)
        for t in (0,1):
            bottom=1.547+.013*j
            if ch!='U':
                box('printRed',x+t*.053,bottom,.05,.033,.013,.008)
            box('printRed',x+t*.053-.009,bottom+.106-.009*j,.05,.032,.012,.008)
    # Laundry on the floor. Folds over a shaped low mound.
    add('cloth',kit.loft([dict(y=y,cx=1.491+o,cz=1.728,rx=w,rz=d,n=3)
       for y,w,d,o in ((.003,.155,.112,0),(.04,.165,.111,-.008),(.104,.134,.09,.03),(.18,.065,.051,.05))],14))
    for x,y,z in ((1.47,.107,1.731),(1.575,.136,1.680),(1.531,.133,1.713)):
        path('cloth',[(x-.045,.033,z+.076),(x,y,z+.034),(x+.017,y-.04,z-.033)],.025,8,steps=3)
    for x,y in ((1.418,.14),(1.624,.177),(1.528,.176)):
        path('cloth',[(1.482,.049,1.797),(x,y,1.733),(x+.016,.032,1.712)],.028,8,steps=3)
        path('crease',[(1.492,.049,1.846),(x,y,1.7960),(x+.016,.032,1.762)],.0045,5,steps=4)
    slab('denim',[(.689,1.05),(.741,1.006),(.782,1.015),(.746,1.073),(.724,1.061),(.712,1.084)],.004,plane='xz')
    # Litter visible through the lower net.
    cyl('glass',2.555,.071,1.116,.061,.165,'y',14,b=.009)
    cyl('chalk',2.555,.151,1.116,.052,.009,'y',12)
    cyl('glass',2.541,.171,1.117,.023,.052,'y',10)
    cyl('mint',2.541,.195,1.117,.023,.012,'y',10)
    oval('foam',2.55,.081,1.178,.022,.033,10)
    slab('copper',[(2.568,.516),(2.66,.507),(2.618,.427),(2.506,.512)],.004,plane='xz')
    for x,v in ((2.59,1.032),(2.626,1.18),(2.72,1.23)):
        add('rollLow',kit.ball(.031,(x,.029,v),10,6))
    path('wire',[(2.522,.078,1.17),(2.494,.04,1.17),(2.544,.018,1.172)],.006,6,steps=3)
    for i in range(4):
        x=2.64+.017*i
        oval('rollLow',x,1.456+.016*sin(4*i),.004,.014,.009,7,'xz')
    # The end fixings have eyelets and two keeper turns.
    for i in range(2):
        y=.702+1.604*i
        cyl('plate',1.966,y+.375,.083,.018,.012,'z',18)
        for u in (1.928,2.004):
            for side in (-1,1):
                cyl('crease',u,y+.375+.056*side,.039,.007,.006,'z',10)
        for x in (1.713,2.446):
            for off in (-.012,.012):
                add('rope',kit.move(kit.turn(kit.lathe([(.048,-.01),(.048,.01),(.038,.01),(.038,-.01)],12,closed=True),'z',90),x+off,y,.42),'hammock_'+str(i+1))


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
    for x in (-.838,.857):
        box('rack',x,H/2,.272,.075,H,.544,.004)
    for a,b in ((0,.55),(1.31,1.40),(2.31,H)):
        box('rack',.0075,(a+b)/2,.272,1.61,b-a,.544,.003)
    def low_rise(z):
        return (min(z,1.39)-1.264)*.284 + max(0,z-1.39)*.13

    for y,slope,thickness in ((1.027,.284,.046),(1.510,.174,.065)):
        shelf=kit.box(.31,thickness,1.158,(-1.035,y,1.264),bevel=.003)
        # The near end of the low lip levels out above the taped carton.
        if y<1.2:
            bmesh.ops.bisect_plane(shelf,geom=shelf.verts[:]+shelf.edges[:]+shelf.faces[:],
                                   plane_co=(0,0,1.39),plane_no=(0,0,1))
        for vert in shelf.verts:
            vert.co.y+=low_rise(vert.co.z) if y<1.2 else (vert.co.z-1.264)*slope
        add('shelf',shelf)
        path('bay',[(-.878,y-thickness*.5+(low_rise(z) if y<1.2 else slope*(z-1.264))+.006,z)
                    for z in (.688,1.39,1.838)],.0025,5)
    box('shelf',-1.042,2.04,1.325,.294,.017,.18,.003)
    # The visible fascia is angled. Matching pads keep the bottle bases level.
    for height,slope,z0,centres in (
        (1.5425,.174,1.264,(1.535,1.375,1.209,1.034)),
        (1.05,.284,1.264,(1.785,1.573,1.388,1.123))):
        for z in centres:
            top=height+(low_rise(z) if height<1.2 else slope*(z-z0))
            box('shelf',-1.003,top-.011,z,.195,.022,.138)
    # Side of entrance
    box('door',.972,1.1,1.537,.49,2.20,.06)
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
            h+=.011 if x>.6 else -.007
        rim=[(0,0),(r,0),(r,h-.012),(.976*r,h-.005),(.91*r,h)]
        if j==count-1:
            rim.extend([(.29*r,h),(.28*r,h-.021),(0,h-.021)])
        else:
            rim.append((0,h))
        add(colour,kit.move(kit.lathe(rim,12 if z<.4 else 28),x,yy,z))
        if j:
            path('fold',[(x+r*sin(a),yy,z+r*cos(a)) for a in (-1.3,-.8,-.4,0,.4,.8,1.3)],.0025,4)
        if z<.4 and j<2:
            continue
        path('fold',[(x-.77*r,yy+.052,z+.65*r),(x-.79*r,yy+.099,z+.62*r)],.0027,4)
        path('fold',[(x-.68*r,yy+.054,z+.74*r),(x-.69*r,yy+.067,z+.73*r)],.0025,4)


def stack(x,y,z,count,w=.36,depth=.25,thick=.036):
    for j in range(count):
        shift=.008*sin(j*3.7)
        level=y+thick*(j+.5)
        # Rounded folded ends, with a short straight section at the crease.
        towel=kit.box(w,thick,depth,bevel=thick*.449)
        for v in towel.verts:
            v.co.y+=.004*sin(6*v.co.x+j)*cos(4*v.co.z)
            if x<-.8:
                v.co.y-=.21*v.co.z
        add('roll',kit.move(kit.turn(towel,'y',2*cos(j*5)),x+shift,level,z))
        path('fold',[(x+shift+w*t,level+.003*sin(9*t+j)-(.21*depth*.5 if x<-.8 else 0),z+depth*.5+.006) for t in (-.41,-.17,.06,.28)],.0025,4)


def tissue(x,y,w,h,vertical=False,pull=False):
    z=.423
    box('box',x,y+h/2,z,w,h,.206,.004)
    box('boxEnd',x+w/2+.001,y+h/2,z,.004,h-.005,.20)
    if pull:
        oval('plume',x,y+h*.49,z+.105,w*.37,h*.39)
        slab('lilac',[(x-w/2,y+h*.48),(x-.017,y+h*.73),(x+.002,y+h*.50),
                      (x+.026,y+h*.58),(x+w/2,y+h*.72),(x+w/2,y+h*.92),(x+.005,y+h*.65),
                      (x-.011,y+h*.72),(x-w/2,y+h*.285)],z+.128,.006)
    else:
        a,b=(.051,.09) if vertical else (.09,.051)
        oval('lilac',x,y+h*.49,z+.105,a,b)
        for off in (-.023,.023):
            path('fold',[(x+off,y+h*.49-.077,z+.108),(x+off,y+h*.49+.077,z+.108)] if vertical
                 else [(x-.079,y+h*.49+off,z+.108),(x+.079,y+h*.49+off,z+.108)],.0018,4)


def bottle(x,y,z,r,h,body,cap,label,style='round',angle=0):
    # Contour, shoulder, crimp collar, separate label following the curve.
    neck=h*.82
    prof=[(0,0),(r,0),(r,h*.69),(r*.974,h*.745),(r*.87,h*.785),(r*.6,neck),(0,neck)]
    if style in ('pump','spray'):
        prof=[(0,0),(r,0),(r,h*.61),(.98*r,h*.653),(.88*r,h*.70),(.60*r,h*.76),(.34*r,neck),(0,neck)]
    if x>0:
        prof=[(0,0),(r,0),(r,h*.60),(.98*r,h*.64),(.85*r,h*.70),(.59*r,h*.747),(.43*r,h*.755),(0,h*.755)]
        cyl(body,x,y+h*.612,z,r*1.026,.012,'y',20,b=.002)
    add(body,kit.move(kit.lathe(prof,14 if z<.4 else 24),x,y,z))
    cyl(cap,x,y+h*(.84 if x>0 else .866),z,.46*r,h*(.18 if x>0 else .103),'y',14)
    if style=='spray':
        cyl('gun',x+.009,y+h*.91,z,.024,.035,'y',18)
        cyl('deep',x+.009,y+h*.87,z,.032,.008,'y',20)
        path('gun',[(x+.016,y+h*.928,z),(x+.031,y+h*.974,z+.002),
                    (x+.02,1.947,z+.007)],.022,10,steps=3)
    elif style=='pump':
        path('gun',[(x,y+h*.90,z),(x-.004,y+h*1.005,z),(x+.024,y+h*1.014,z),(x+.045,y+h*.977,z)],.011,7,steps=3)
    elif x<0:
        cyl(cap,x,y+h*.931,z,r*.36,.072*h,'y',14)
    if (style in ('spray','round') or body=='aqua') and z>.40:
        for a in range(-2,3):
            box('deep',x+r*.47*sin(.39*a+angle),y+h*(.84 if x>0 else .87),z+r*.47*cos(.39*a+angle),.003,h*(.15 if x>0 else .09),.003)
    if style=='round' and x<0:
        path('deep',[(x+(r+.002)*sin(a),y+h*.701,z+(r+.002)*cos(a))
                     for a in (.1,.52,.94,1.36,1.78,2.2)],.002,4)
    if style=='spray':
        # The flat in the moulding keeps the panel on the aisle side.
        slab('gun',[(z-r*.48,y+h*.10),(z+r*.75,y+h*.10),(z+r*.75,y+h*.59),
                    (z+r*.62,y+h*.60),(z-r*.48,y+h*.49)],x+r+.006,.004,plane='zy')
    else:
        # Label wrapped round a cylindrical bottle, u angle measured from +v.
        mesh=bmesh.new()
        prev=None
        for j in range(13):
            t=-1+j/6
            theta=angle+(.79 if x<0 else .82)*t
            dh=(.274 if x<0 else .20)*h*max(0.,1-t*t)**.5
            pair=[mesh.verts.new((x+(r+.002)*sin(theta),y+h*(.39 if x<0 else .32)+v,z+(r+.002)*cos(theta))) for v in ([-dh,dh] if dh else [0])]
            if prev:
                mesh.faces.new(prev[:1]+pair+prev[1:])
            prev=pair
        add(label,mesh)


def stores(low_rise):
    # Dark and pale lines either side of each recessed bay.
    for a,b in ((.55,1.31),(1.4,2.31)):
        for x in (-.800,.813):
            box('ink',x,(a+b)/2,.543,.006,b-a,.005)
            box('shelf',x+(.006 if x>0 else -.006),(a+b)/2,.545,.005,b-a,.003)
        box('ink',.006,a,.544,1.612,.005,.005)
        box('bay',.006,b,.544,1.612,.006,.005)
    # Back: tightly packed toilet tissue, folded towels and tissue dispensers.
    for x,y,count in (( .474,1.40,3),(.712,1.40,3)):
        rolls(x,y,.431,count,.115,.217)
    for x in (.327,.549,.74):
        rolls(x,1.40,.19,3,.107,.261,'rollLow')
    for x,j in ((.474,1),(.712,0),(.712,2)):
        yy=1.4+j*.217
        path('fold',[(x+.112*sin(a),yy+.019+.012*sin(2*a),.431+.113*cos(a))
                     for a in (-.93,-.6,-.25,0,.26,.51,.82)],.0025,4)
    stack(-.518,2.016,.25,7,.39,.32,.029)
    cyl('paper',-.579,1.946,.245,.125,.32,'z',28)
    cyl('fold',-.579,1.946,.411,.033,.012,'z',14)
    for x,yy,w,h,vert,pull in ((-.653,1.40,.229,.249,True,False),(-.606,1.649,.241,.230,False,False),
                              (-.365,1.40,.245,.283,False,True),(-.328,1.683,.248,.225,False,True)):
        tissue(x,yy,w,h,vert,pull)
    for x in (-.115,.049,.21):
        box('plum',x,1.64,.36,.15,.48,.26,.007)
    for x in (-.115,.049,.21):
        oval('lilac',x,1.64,.494,.043,.115)
        box('label',x,1.64,.497,.060,.011,.003)
    # Lower bay: taped carton with spare cans sitting on its lid.
    box('carton',.364,.752,.34,.78,.43,.39,.006)
    slab('tapeEnd',[(.263,.785),(.439,.83),(.46,.746),(.419,.73),(.408,.71),(.383,.705),(.377,.692),(.287,.677)],.537)
    stack(.225,.967,.371,8,.219,.278,.031)
    for z,xx in ((.264,(.405,.54,.663)),(.447,(.436,.567,.667))):
        for j,x in enumerate(xx):
            bottle(x,.968,z,.063,((.295,.276,.254)[j] if z>.4 else .253-j*.006),'rose','cap','label',angle=(-.73,.57,-.891)[j])
            if z>.40:
                path('ink',[(x-.042,.968+.183-j*.01,z+.05),(x+.034,.968+.179-j*.01,z+.054)],.002,4)
    cyl('paper',-.642,1.122,.335,.132,.28,'z',32)
    cyl('fold',-.642,1.122,.480,.042,.014,'z',14)
    cyl('paper',-.654,.748,.323,.135,.416,'y',32)
    oval('stripe',-.623,.618,.465,.128,.166)
    # A torn diagonal stripe on the wrapper and the loose paper edge.
    path('fold',[(-.706,1.137,.477),(-.677,1.176,.477),(-.619,1.188,.477)],.003,5)
    path('fold',[(.564,1.412,.506),(.618,1.427,.522),(.713,1.433,.545),(.78,1.417,.524)],.002,5)
    path('deep',[(.624,1.853,.508),(.636,1.87,.519),(.651,1.873,.530)],.002,4)
    path('deep',[(.55,1.588,.537),(.553,1.683,.537)],.0025,5)
    for yy in (1.42,1.635):
        path('fold',[(.599,yy,.494),(.643,yy+.017,.529),(.712,yy+.025,.548),
                     (.776,yy+.019,.527),(.812,yy+.009,.508)],.002,5)
    # Side stores face across the aisle.
    topcase=kit.box(.335,.324,.496,(-1.049,2.263,1.499),bevel=.005)
    for v in topcase.verts:
        v.co.y-=.07*(v.co.z-1.499)
    add('carton',topcase)
    box('ink',-1.048,2.084,1.746,.329,.005,.004)
    stack(-1.03,1.986,.949,10,.275,.42,.030)
    carton=kit.box(.28,.395,.702,(-1.03,.838,1.407),bevel=.003)
    bmesh.ops.bisect_plane(carton,geom=carton.verts[:]+carton.edges[:]+carton.faces[:],
                           plane_co=(0,0,1.39),plane_no=(0,0,1))
    for v in carton.verts:
        v.co.y+=low_rise(v.co.z)-.035
    add('carton',carton)
    slab('tapeEnd',[(1.001,.988),(1.166,1.032),(1.166,.905),(1.136,.912),(1.123,.90),
                    (1.093,.909),(1.074,.895),(1.001,.868)],-.875,plane='zy')
    for z,h,body,cap,label,style in ((1.678,.422,'aqua','rail','foam','plain'),(1.509,.44,'ochre','label','label','round'),
                    (1.319,.507,'aqua','gun','gun','spray'),(1.178,.522,'ocean','gun','foam','round')):
        bottle(-.951,1.5425+(z-1.396)*.174,z-.132,.075,h-.04,body,cap,label,style,-.37 if style=='plain' else 1.48)
    # Moulded handle and collar of the smaller dark blue decanter.
    cyl('gun',-.96,1.883,1.046,.031,.026,'y',18)
    path('ocean',[(-.926,1.817,1.06),(-.872,1.773,1.079),(-.851,1.731,1.076),
                  (-.87,1.676,1.068),(-.914,1.674,1.056)],.020,10,steps=3)
    # Arch of the hand sprayer and return lever.
    path('gun',[(-.93,1.918,1.169),(-.947,2.014,1.165),(-.897,2.011,1.166),
                (-.856,1.951,1.171)],.028,12,steps=3)
    path('gun',[(-.902,1.997,1.199),(-.864,1.951,1.208),(-.858,1.945,1.203)],.009,7,steps=3)
    path('gun',[(-.854,1.944,1.187),(-.881,1.904,1.178),(-.890,1.872,1.177)],.011,8,steps=3)
    for z,h,body,cap,label,style in ((1.818,.189,'wine','cap','gun','round'),(1.606,.235,'plume','copper','copper','pump'),
                    (1.421,.265,'mint','mint','aqua','round'),(1.156,.325,'wine','roll','roll','plain')):
        bottle(-.949,1.05+low_rise(z-.033),z-.033,.072,h+(.008 if z>1.5 else .001),body,cap,label,style,1.38)
    path('timber',[(-.738,.032,1.157),(-.869,1.561,.976)],.034,12)
    # Moulded neck line and the second lower pump finger stop.
    path('gun',[(-.976,1.347,1.590),(-.955,1.355,1.593),
                (-.913,1.334,1.605)],.006,6,steps=3)
    path('ink',[(-.891,1.79,1.157),(-.882,1.82,1.171),(-.875,1.849,1.178)],.002,5)
    # Jagged tape and scored carton corners.
    path('ink',[(-.879,.995,1.146),(-.879,.955,1.146),(-.879,.948,1.13)],.002,4)
    path('crease',[(-.885,.67,1.24),(-.885,.74,1.23),(-.885,.901,1.24)],.002,4)
    path('grain',[(-.887,2.04,1.165),(-.887,2.25,1.165)],.002,4)
    # Handle and wringer
    closet_detail()


def closet_detail():
    for x,z in ((-.958,1.29),(-.958,1.046)):
        path('ink',[(x+.048,1.862,z+.049),(x+.063,1.870,z+.023),(x+.07,1.869,z-.011)],.002,4)
    # Right-hand floor tool: flared hand grip, spacers, stem and indicator.
    def part(m,lo,hi,r,top):
        mid=(lo+hi)/2
        half=(hi-lo)/2
        if m=='steelBlue':
            shape=kit.lathe([(0,-half),(.64*r,-half),(.90*r,-.78*half),(r,0),
                             (.90*r,.78*half),(.64*r,half),(0,half)],20)
        else:
            shape=kit.cylinder(r,hi-lo,segments=20,bevel=.002,r2=top)
        add(m,kit.move(kit.turn(shape,'z',-21),.917+.358*mid,1.195+.934*mid,1.655))
    part('shaft',-1.255,-.19,.025,.031)
    for a in (-.175,-.148,-.121):
        part('steelBlue',a-.015,a+.015,.036,.036)
    part('shaft',-.128,-.006,.019,.038)
    collar=kit.lathe([(0,-.010),(.045,-.010),(.062,.001),(.067,.012),
                      (.065,.026),(.056,.04),(.041,.047),(0,.05)],32)
    add('steelBlue',kit.move(kit.turn(collar,'z',-21),.917,1.195,1.655))
    part('fold',.028,.218,.007,.005)
    for a in (.104,.129,.154):
        part('steelBlue',a-.011,a+.011,.029,.028)
    add('lampTip',kit.ball(.011,(.995,1.402,1.655),16,8))
    for offset in (-.023,.013):
        path('grain',[(-.737-y*.087+offset*.32,y,1.160-y*.117+offset) for y in (.71,1.13,1.32,1.53)],.002,4)
    path('grain',[(-.832,1.48,.999),(-.818,1.388,1.007),(-.813,1.34,1.017)],.002,5)
    # Cap on the timber handle.
    add('timber',kit.ball(.034,(-.869,1.561,.976),20,10))
    # Mop strands, bucket, wire bail and grip, below the crop.
    for k in range(9):
        a=tau*k/9
        path('roll', [(-.731,.194,1.136),(-.731+.075*cos(a),.105,1.136+.085*sin(a)),
                       (-.731+.13*cos(a),.012,1.136+.153*sin(a))],.018,5,steps=1)
    cyl('band',-.731,.193,1.136,.058,.062,'y',12)
    add('bucket',kit.move(kit.lathe([(0,0),(.145,0),(.19,.32),(.194,.322),(.194,.336),(.176,.336),
                              (.13,.019),(0,.019)],16),-.72,0,.78))
    path('wire',[(-.906,.29,.78),(-.875,.41,.78),(-.72,.49,.78),(-.565,.41,.78),(-.534,.29,.78)],.006,6,steps=3)
    cyl('grip',-.72,.49,.78,.013,.107,'x',10)
    # Highlights and torn tape edges
    path('fold',[(.37,.961,.54),(.572,.961,.54)],.002,4)
    path('fold',[(.708,.558,.54),(.696,.771,.54)],.002,4)
    for i in range(2):
        path('chalk',[(-.696,1.982,.417),(-.652,2.009,.417),(-.615,2.011,.417)],.0025,4) if i else path('chalk',[(-.751,1.093,.464),(-.753,1.123,.464),(-.746,1.14,.464)],.003,4)


quarters()
room = 'closet'
closet()
tris = sum(model.finish().values())
print('TRIS',tris,'of 45000',flush=True)
for ob in model.made.values():
    for each in ob.data.color_attributes['shade'].data:
        s=min(1.,.62+.38*(each.color[0]-.3)/.7)
        each.color=(s,s,s,1.)
if '--preview' not in sys.argv:
    assert tris <= 45000
    model.write(str(HERE.parent/'quarters.glb'))


