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
             twine='493922', rope='54452b', cord='352b19', plate='232322',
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
    box('leaf',-.055,1.04,.90,.038,2.08,1.18,.005,'door_quarters')
    for v in (a,b):
        box('ink',-.019,1.05,v,.06,2.09,.033,.003)
        box('jamb',-.039,1.05,v,.09,2.09,.021,.003)
    slab('jamb',[(a,2.05),(b,2.065),(b,2.149),(a,2.149)],-.015,.09,plane='zy')
    box('trim',-.01,2.145,.9,.067,.016,b-a)
    slab('jamb',[(a,2.05),(a+.071,2.065),(a,1.99)],.014,.034,plane='zy')
    slab('jamb',[(b,2.065),(b-.064,2.062),(b,2.013)],.014,.034,plane='zy')
    for v in (.962,1.089):
        box('glint',-.015,2.083,v,.014,.122,.025)
    # Inside face of the lintel, inset channel and rounded returns.
    slab('jamb',[(a,2.050),(b,2.060),(b,2.067),(a,2.008)],.009,.02,plane='zy')
    path('ink',[(.019,2.013,.31),(.019,2.032,.38),(.019,2.049,1.366),
                (.019,2.038,1.46),(.019,1.98,1.486)],.008,7,steps=4)
    box('trim',-.032,1.01,1.448,.018,2.02,.027)
    for v in (.533,.682):
        box('trim',-.025,2.039,v,.022,.093,.039,.004)
    # Curved corner ribs, paired foot seams and recessed heads.
    for u,s in ((.018,1),(W-.018,-1)):
        path('trim',[(u,0,.035),(u,2.55,.035),(u+s*.012,2.68,.035),
                     (u+s*.10,2.96,.035),(u+s*.16,H,.035)],.046,12,steps=3)
        box('glint',u+s*.033,1.30,.070,.008,2.60,.006)
        for i in range(6):
            y=.39+i*.416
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
        oval('ink',u,.065,.055,.013,.018,8)
        oval('glint',u+.003,.065,.058,.006,.012,8)
    # The deck plate returns just below the wall. Each narrow stripe has a dark partner.
    for u in (.096,W-.096):
        box('ink',u,.009,.08,.012,.012,.06)
    for u in (.52,2.44):
        box('trim',u,.061,D-.02,.08,.104,.04,.003)
    # Ceiling ladder
    for u in (.295,.810):
        box('rail',u,1.686,.190,.058,2.748,.075,.009)
        box('rung',u-.013,1.686,.229,.012,2.728,.003)
        for y in (.363,2.89):
            cyl('rail',u,y,.09,.024,.18,'z',10)
            cyl('trim',u,y,.015,.047,.03,'z',12)
    for k in range(8):
        cyl('rung',.55,.694+.336*k+.011*sin(k*pi/6),.197,.027,.50,'x',18)
    # Desk intruding at lower left. Teal oval plate on the opposite wall.
    cabinet=kit.box(.474,.76,.523,(.238,.38,2.615),bevel=.009)
    for point in cabinet.verts:
        point.co.x-=.090*(point.co.z-2.3535)/.523*point.co.x/.475
    add('desk',cabinet)
    # The leading edge of the writing surface flares toward the door.
    for m,y,h in (('lip',.784,.036),('ink',.764,.008)):
        top=kit.box(.516,h,.555,(.258,y,2.601),bevel=min(.009,h*.32))
        for point in top.verts:
            point.co.x-=.112*(point.co.z-2.3235)/.555*point.co.x/.516
        add(m,top)
    path('ink',[(.516,.781,2.334),(.405,.781,2.87)],.0045,6)
    cyl('trim',W-.012,.98,1.198,.191,.024,'x',44)
    for y in (.837,1.126):
        cyl('ink',W-.026,y,1.198,.012,.006,'x',8)
    for u in (.295,.810):
        for y in (.356,2.89):
            cyl('glint',u,y,.038,.033,.011,'z',18)
            cyl('ink',u,y,.045,.013,.006,'z',10)
    # Wall paper, tape at the corners. The graphic and lettering are relief.
    slab('board',[(.994,2.01),(1.54,1.99),(1.58,2.92),(1.04,2.94)],.009,.012)
    for x,s in ((.996,-1),(1.54,1),(1.035,1),(1.573,-1)):
        add('tape',kit.move(kit.turn(kit.box(.023,.084,.006,bevel=.001),'z',s*-39),x,2.014 if x in (.996,1.54) else 2.925,.020))
    slab('flag',[(1.869,1.76),(1.895,1.441),(2.60,1.669)],.019,.009)
    path('braid',[(1.863,1.757,.03),(1.894,1.445,.03)],.018,8)
    for x,y in ((1.863,1.757),(1.894,1.445)):
        path('braid',[(x,y,.03),(x-.039,y,.03),(x-.05,y-.073,.035),(x-.064,y-.093,.03)],.008,6,steps=3)
    for i in range(2):
        hammock(i)
    extras32()


def hammock(i):
    name='hammock_'+str(i+1)
    # Both nets run from the far wall to an unseen spreader.
    y=.702+1.604*i
    box('trim',2.415,y+.36,3.41,.93,.062,.060,.006)
    for z in (0,3.42):
        box('plate',1.960,y+.366-.046*i,z+.018,.115,.16,.036,.006)
        cyl('braid',1.960,y+.366-.046*i,z+.055,.029,.06,'z',12)
    for z,end in ((.42,0),(2.94,3.42)):
        cyl('spar',2.052+(.384 if end else 0),y,z,.036,.897,'x',28,name,.004)
        for x in (1.688,2.455):
            path('rope',[(1.960,y+.366-.046*i,.08 if not end else end+.055),(x+(.384 if end else 0),y,z)],.015,8,name)
    def net(t,w):
        s=4*t*(1-t)
        return (1.688+.783*w+.384*t+(-.11*(1-t)+.084*w+.40*i*(1-w)*(1-t)**2)*s,
                y-(.419+.19*i+.036*w+.095*4*w*(1-w)-.38*i*(1-w)*(1-t)**2+.046*i*t*(1-w))*s, .42+2.52*t)
    for edge in (0,1):
        path('rope',[net(k/32,edge) for k in range(33)],.0165,8,name)
    # Both families of cords cross the bed obliquely.
    for direction in (1,-1):
        for j in range(-3,23):
            start=max(0,-j/3.5) if direction==1 else max(0,(j-19)/3.5)
            stop=min(1,(19-j)/3.5) if direction==1 else min(1,j/3.5)
            if stop-start < .05:
                continue
            row=[]
            for k in range(9):
                w=start+(stop-start)*k/8
                row.append(net((j+direction*w*3.5)/19,w))
            path('twine',row,.010,5,name)
    for k in range(1,7):
        x=1.685+.783*k/7
        path('rope',[(x-.022,y-.09,.513),(x,y-.029,.451),(x+.02,y-.072,.502)],.009,6,name)
    # The first row loops up around the spar, the outer lines are doubled.
    for j in range(8):
        u=1.688+.767*j/7
        for d,side in ((.42,1),(2.94,-1)):
            x=u+(.384 if side<0 else 0)
            path('rope',[(x-.013,y-.024,d+side*.025),(x,y+.032,d+side*.024),
                         (x+.012,y+.031,d-side*.031),(x,y-.028,d-side*.024)],.008,5,name,2)


def extras32():
    # Hand-built pennant lettering, outlines under the red strokes.
    letters = {
        'M': [[(0,0),(0,1),(.48,.32),(1,1),(1,0)]],
        'A': [[(0,0),(.5,1),(1,0)],[(.22,.42),(.78,.42)]],
        'R': [[(0,0),(0,1),(.7,1),(1,.78),(.74,.50),(0,.50)],[(.45,.5),(1,0)]],
        'S': [[(.97,.82),(.72,1),(.19,.94),(.02,.68),(.94,.33),(.82,.05),(.23,0),(0,.22)]],
        'U': [[(0,1),(0,.23),(.25,.03),(.70,.03),(1,.26),(1,1)]]}
    for j,ch in enumerate('MARSU'):
        u=1.942+j*.089+.027*(j==4)
        h=.116-.008*j
        for stroke in letters[ch]:
            for mat,r,z in [('ink',.015,.037),('printRed',.0095,.049)]:
                path(mat,[(u+t*.053-.009*k,1.555+.012*j+h*k,z) for t,k in stroke],r,5)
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
    # Laundry on the floor. Folds over a shaped low mound.
    add('cloth',kit.loft([dict(y=y,cx=1.512+o,cz=1.728,rx=w,rz=d,n=3)
       for y,w,d,o in ((.003,.146,.096,0),(.04,.153,.108,-.008),(.10,.088,.074,.03),(.183,.046,.041,.038))],14))
    for x,y,z in ((1.47,.107,1.731),(1.575,.136,1.680),(1.531,.133,1.713)):
        path('cloth',[(x-.045,.033,z+.076),(x,y,z+.034),(x+.017,y-.04,z-.033)],.025,8,steps=3)
    for x,y in ((1.437,.16),(1.637,.177),(1.566,.176)):
        path('cloth',[(1.492,.049,1.797),(x,y,1.733),(x+.016,.032,1.712)],.028,8,steps=4)
        path('crease',[(1.492,.049,1.824),(x,y,1.760),(x+.016,.032,1.739)],.004,5,steps=4)
    slab('denim',[(.689,1.05),(.741,1.006),(.782,1.015),(.746,1.073),(.724,1.061),(.712,1.084)],.004,plane='xz')
    # Litter visible through the lower net.
    cyl('glass',2.511,.086,1.116,.061,.165,'y',14,b=.009)
    cyl('chalk',2.511,.166,1.116,.052,.009,'y',12)
    cyl('glass',2.497,.186,1.117,.023,.052,'y',10)
    cyl('mint',2.497,.21,1.117,.023,.012,'y',10)
    oval('foam',2.51,.096,1.178,.022,.033,10)
    slab('copper',[(2.568,.516),(2.66,.507),(2.618,.427),(2.506,.512)],.004,plane='xz')
    for x,v in ((2.59,1.032),(2.626,1.18),(2.72,1.23)):
        add('rollLow',kit.ball(.031,(x,.029,v),10,6))
    path('wire',[(2.478,.093,1.17),(2.45,.055,1.17),(2.50,.033,1.172)],.006,6,steps=3)
    for i in range(4):
        x=2.64+.017*i
        oval('rollLow',x,1.456+.016*sin(4*i),.004,.014,.009,7,'xz')
    # The end fixings have eyelets and two keeper turns.
    for i in range(2):
        y=.702+1.604*i
        cyl('plate',1.960,y+.366-.046*i,.083,.018,.012,'z',18)
        for u in (1.922,1.998):
            for side in (-1,1):
                cyl('crease',u,y+.366-.046*i+.056*side,.039,.007,.006,'z',10)
        for x in (1.688,2.455):
            for off in (-.014,.014):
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
    for y in (.930,1.461,2.090):
        shelf=kit.box(.31,.079,1.158,(-1.035,y,1.264),bevel=.004)
        for vert in shelf.verts:
            vert.co.y+=(vert.co.z-1.264)*(.219 if y==1.461 else (.053 if y<1 else 0))
        add('shelf',shelf)
    # The visible fascia is angled. Matching pads keep the bottle bases level.
    for height,slope,z0,centres in (
        (1.5005,.219,1.264,(1.497,1.355,1.212,1.069)),
        (.9695,.053,1.264,(1.65,1.517,1.376,1.233))):
        for z in centres:
            top=height+slope*(z-z0)
            box('shelf',-1.003,top-.011,z,.195,.022,.138)
    # Side of entrance
    box('door',.947,1.1,1.522,.486,2.20,.06)
    box('edge',.658,1.1,1.728,.094,2.20,.364,.006)
    stores()


def rolls(x,y,z,count,r=.11,h=.21,colour='roll'):
    # Elliptical top rim around a recessed core.
    for j in range(count):
        yy=y+h*j
        if j==count-1 and z>.4:
            h+=.009 if x>.6 else -.010
        add(colour,kit.move(kit.lathe([(0,0),(r,0),(r,h-.012),
                  (.978*r,h-.005),(.91*r,h),(.29*r,h),(.28*r,h-.021),(0,h-.021)],26),x,yy,z))
        if j:
            path('fold',[(x+r*sin(a),yy,z+r*cos(a)) for a in (-1.3,-.8,-.4,0,.4,.8,1.3)],.0025,4)
        path('fold',[(x-.77*r,yy+.052,z+.65*r),(x-.79*r,yy+.099,z+.62*r)],.0027,4)
        path('fold',[(x-.68*r,yy+.054,z+.74*r),(x-.69*r,yy+.067,z+.73*r)],.0025,4)


def stack(x,y,z,count,w=.36,depth=.25,thick=.036):
    for j in range(count):
        shift=.011*sin(j*3.7)
        level=y+thick*(j+.5)
        add('roll',kit.move(kit.turn(kit.box(w,thick,depth,bevel=thick*.435),'y',3*cos(j*5)),x+shift,level,z))
        path('fold',[(x+shift+w*t,level+.003*sin(9*t+j),z+depth*.5+.006) for t in (-.41,-.17,.06,.28)],.0025,4)


def tissue(x,y,w,h,vertical=False,pull=False):
    z=.423
    box('box',x,y+h/2,z,w,h,.206,.004)
    box('boxEnd',x+w/2+.001,y+h/2,z,.004,h-.005,.20)
    if pull:
        oval('plume',x,y+h*.49,z+.105,w*.37,h*.39)
        slab('lilac',[(x-w/2,y+h*.48),(x-.014,y+h*.72),(x-.005,y+h*.41),
                      (x+.035,y+h*.52),(x+w/2,y+h*.72),(x+w/2,y+h*.92),(x-.006,y+h*.62),
                      (x-.019,y+h*.70),(x-w/2,y+h*.285)],z+.128,.006)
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
    add(body,kit.move(kit.lathe(prof,26),x,y,z))
    cyl(cap,x,y+h*.866,z,.46*r,.103*h,'y',10)
    if style=='spray':
        cyl('gun',x+.009,y+h*.927,z,.026,.052,'y',18)
    elif style=='pump':
        path('gun',[(x,y+h*.90,z),(x-.004,y+h*.954,z),(x+.024,y+h*.97,z),(x+.059,y+h*.945,z)],.011,7,steps=3)
    else:
        cyl(cap,x,y+h*.931,z,r*.36,.072*h,'y',10)
    if style in ('spray','round'):
        for a in range(-2,3):
            box('deep',x+r*.46*sin(.39*a+angle),y+h*.87,z+r*.46*cos(.39*a+angle),.003,h*.09,.003)
    if style=='spray':
        # The flat in the moulding keeps the panel on the aisle side.
        slab('gun',[(z-r*.65,y+h*.12),(z+r*.58,y+h*.12),(z+r*.58,y+h*.60),
                    (z+r*.48,y+h*.61),(z-r*.65,y+h*.49)],x+r+.002,.004,plane='zy')
    else:
        # Label wrapped round a cylindrical bottle, u angle measured from +v.
        mesh=bmesh.new()
        prev=None
        for j in range(13):
            t=-1+j/6
            theta=angle+(.695 if x<0 else .862)*t
            dh=(.262 if x<0 else .19)*h*max(0.,1-t*t)**.5
            pair=[mesh.verts.new((x+(r+.002)*sin(theta),y+h*(.40 if x<0 else .36)+v,z+(r+.002)*cos(theta))) for v in ([-dh,dh] if dh else [0])]
            if prev:
                mesh.faces.new(prev[:1]+pair+prev[1:])
            prev=pair
        add(label,mesh)


def stores():
    # Dark and pale lines either side of each recessed bay.
    for a,b in ((.55,1.31),(1.4,2.31)):
        for x in (-.800,.813):
            box('ink',x,(a+b)/2,.543,.006,b-a,.005)
            box('shelf',x+(.006 if x>0 else -.006),(a+b)/2,.545,.005,b-a,.003)
        box('ink',.006,a,.544,1.612,.005,.005)
        box('bay',.006,b,.544,1.612,.006,.005)
    # Back: tightly packed toilet tissue, folded towels and tissue dispensers.
    for x,y,count in ((.477,1.40,3),(.703,1.40,3)):
        rolls(x,y,.431,count,.112,.221)
    for x in (.254,.458,.67):
        rolls(x,1.40,.19,3,.092,.270,'rollLow')
    for x,j in ((.477,1),(.703,0),(.703,2)):
        yy=1.4+j*.221
        path('fold',[(x+.112*sin(a),yy+.019+.012*sin(2*a),.431+.113*cos(a))
                     for a in (-.93,-.6,-.25,0,.26,.51,.82)],.0025,4)
    stack(-.552,2.045,.25,6,.4,.32,.028)
    cyl('paper',-.572,1.932,.245,.104,.32,'z',28)
    cyl('fold',-.572,1.932,.411,.033,.012,'z',14)
    for x,yy,w,h,vert,pull in ((-.653,1.40,.229,.249,True,False),(-.606,1.649,.241,.230,False,False),
                              (-.37,1.40,.245,.283,False,True),(-.328,1.683,.248,.225,False,True)):
        tissue(x,yy,w,h,vert,pull)
    for x in (-.113,.047,.207):
        box('plum',x,1.64,.36,.15,.48,.26,.007)
    for x in (-.113,.047,.207):
        oval('lilac',x,1.64,.494,.043,.115)
        box('label',x,1.64,.497,.060,.011,.003)
    # Lower bay: taped carton with spare cans sitting on its lid.
    box('carton',.364,.752,.34,.78,.43,.39,.006)
    slab('tapeEnd',[(.263,.785),(.439,.83),(.46,.746),(.419,.73),(.408,.71),(.383,.705),(.377,.692),(.287,.677)],.537)
    stack(.224,.967,.291,7,.235,.276,.036)
    for z,xx in ((.264,(.398,.532,.666)),(.447,(.435,.566,.697))):
        for j,x in enumerate(xx):
            bottle(x,.968,z,.063,(.287-j*.008 if z>.4 else .253-j*.010),'rose','cap','label',angle=(-.35,.36,-.42)[j])
            if z>.40:
                path('ink',[(x-.042,.968+.228-j*.008,z+.05),(x+.034,.968+.224-j*.008,z+.054)],.002,4)
    cyl('paper',-.65,1.126,.335,.126,.28,'z',32)
    cyl('fold',-.65,1.126,.480,.042,.014,'z',14)
    cyl('paper',-.65,.762,.323,.128,.424,'y',32)
    oval('stripe',-.62,.618,.458,.128,.166)
    # Side stores face across the aisle.
    box('carton',-1.049,2.202,1.552,.335,.144,.515,.005)
    stack(-1.041,2.130,.911,10,.288,.427,.030)
    box('carton',-1.03,.79,1.398,.28,.395,.612,.003)
    slab('tapeEnd',[(1.204,.994),(1.378,.994),(1.378,.902),(1.348,.917),(1.335,.898),(1.318,.91),(1.204,.899)],-.887,plane='zy')
    for z,h,body,cap,label,style in ((1.629,.399,'aqua','rail','foam','plain'),(1.487,.443,'ochre','label','label','round'),
                    (1.344,.525,'aqua','gun','gun','spray'),(1.201,.571,'ocean','gun','foam','round')):
        bottle(-.966,1.5005+(z-1.396)*.219,z-.132,.068,h-.024,body,cap,label,style,.85 if style=='plain' else 1.08)
    # Arch of the hand sprayer and return lever.
    path('gun',[(-.949,1.911,1.211),(-.933,2.005,1.206),(-.887,1.992,1.206),
                (-.833,1.951,1.208)],.028,12,steps=4)
    path('gun',[(-.89,1.986,1.232),(-.855,1.941,1.241),(-.835,1.932,1.236)],.009,7,steps=4)
    path('gun',[(-.838,1.935,1.220),(-.870,1.895,1.211),(-.894,1.844,1.210)],.011,8,steps=3)
    for z,h,body,cap,label,style in ((1.683,.368,'wine','cap','gun','round'),(1.55,.374,'plume','copper','copper','pump'),
                    (1.409,.340,'mint','mint','aqua','round'),(1.266,.375,'wine','roll','roll','plain')):
        bottle(-.933,.9695+(z-1.297)*.053,z-.033,.067,h+.001,body,cap,label,style,.87)
    path('timber',[(-.696,.032,1.157),(-.858,1.565,.976)],.034,12)
    # Jagged tape and scored carton corners.
    path('ink',[(-.883,.93,1.292),(-.883,.86,1.292),(-.883,.847,1.272)],.0025,4)
    path('crease',[(-.882,.67,1.52),(-.882,.74,1.49),(-.882,.84,1.51)],.002,4)
    path('grain',[(-.887,2.04,1.165),(-.887,2.25,1.165)],.002,4)
    # Handle and wringer
    # The handle is built in local coordinates tilted 21 degrees.
    closet_detail()


def closet_detail():
    for x,z in ((-.959,1.337),(-.959,1.06)):
        path('ink',[(x+.048,1.862,z+.049),(x+.063,1.870,z+.023),(x+.07,1.869,z-.011)],.002,4)
    # Right-hand floor tool: flared hand grip, spacers, stem and indicator.
    def part(m,lo,hi,r,top):
        mid=(lo+hi)/2
        half=(hi-lo)/2
        if m=='steelBlue':
            shape=kit.lathe([(0,-half),(.72*r,-half),(.95*r,-.75*half),(r,0),
                             (.95*r,.75*half),(.72*r,half),(0,half)],24)
        else:
            shape=kit.cylinder(r,hi-lo,segments=24,bevel=.002,r2=top)
        add(m,kit.move(kit.turn(shape,'z',-21),.917+.358*mid,1.199+.934*mid,1.655))
    part('shaft',-1.255,-.211,.031,.031)
    for a in (-.204,-.176,-.148):
        part('steelBlue',a-.012,a+.012,.036,.036)
    part('shaft',-.151,-.006,.024,.043)
    collar=kit.lathe([(.034,-.010),(.055,-.010),(.065,-.005),(.066,.009),
                      (.064,.019),(.058,.032),(.035,.038),(0,.039)],32)
    add('steelBlue',kit.move(kit.turn(collar,'z',-21),.917,1.199,1.655))
    part('fold',.028,.218,.007,.005)
    for a in (.107,.129,.151):
        part('steelBlue',a-.010,a+.010,.028,.028)
    add('lampTip',kit.ball(.012,(.995,1.402,1.655),18,10))
    for offset in (-.023,.013):
        path('grain',[(-.668-y*.104+offset*.13,y,1.158-y*.116+offset) for y in (.71,1.13,1.32,1.53)],.002,4)
    # Cap on the timber handle.
    add('timber',kit.ball(.034,(-.858,1.565,.976),20,10))
    # Mop strands, bucket, wire bail and grip, below the crop.
    for k in range(11):
        a=tau*k/11
        path('roll', [(-.731,.194,1.136),(-.731+.075*cos(a),.105,1.136+.085*sin(a)),
                       (-.731+.13*cos(a),.012,1.136+.153*sin(a))],.018,5,steps=2)
    cyl('band',-.731,.193,1.136,.058,.062,'y',12)
    add('bucket',kit.move(kit.lathe([(0,0),(.145,0),(.19,.32),(.194,.322),(.194,.336),(.176,.336),
                              (.13,.019),(0,.019)],22),-.72,0,.78))
    path('wire',[(-.906,.29,.78),(-.875,.41,.78),(-.72,.49,.78),(-.565,.41,.78),(-.534,.29,.78)],.006,6,steps=3)
    cyl('grip',-.72,.49,.78,.013,.107,'x',10)
    # Highlights and torn tape edges
    path('fold',[(.37,.961,.54),(.572,.961,.54)],.002,4)
    path('fold',[(.708,.558,.54),(.696,.771,.54)],.002,4)
    for i in range(2):
        path('chalk',[(-.713,1.960,.418),(-.657,1.998,.418),(-.611,2.007,.418)],.0025,4) if i else path('chalk',[(-.759,1.11,.495),(-.736,1.16,.495),(-.66,1.195,.495)],.003,4)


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


