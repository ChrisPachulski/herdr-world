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
palette = dict(halo='bad7e6', bench='aa8194', padding='414d59', bulkhead='222833', night='11151a', graphite='161d22', wine='66203a', basil='152e23', shoot='193c30', newGrowth='3c744e', signal='c01c3e', recess='42627f', lampGrow='acecff', lampStrip='a6d5ee', panel_map='92a6b8', plate_map='8197ac', slot_map='475768',
               iron='1c2632', shadow='0c111a', rib='667b8d', alloy='acbfca',
               pipe='738598', red='932332', warning='e1bd43', case='733245',
               rubber='161d26', chalk='d4dce1', green='175346', leaf='26623a',
               lampCove='6293be', lampLens='93c4ed', lampPearl='96caee', lampIce='6cdcff', lampWhite='e1edff', lampBlue='239aff', lampRed='ef0c33',
               screenGlass='07171b', screenData='5fdbcc', screenHot='fd4434',
               screenText='d0ffcf')
# Service enamel and oxide red share the panel relief, with their own
# minimum reflectance under the worktops and beside the stair.
palette.update(panel_map_gunmetal_map='8191a4', panel_map_oxide_map='a84c57', enamel='738497',
               joint='4c6071', lip='a2b5c5', lacquer='994251', panel_map_wall_map='5c6773')
# Blue fill falls off above the lockers. Preserve the light machining
# finishes and retain a separate minimum for edges in contact shadow.
palette.update(panel_map_bulk_map='374556', panel_map_casing_map='647484')
for column in range(9):
    palette['lampHex'+str(column)]=bytes((174-12*column,218-13*column,255-12*column)).hex()
def linear(h):
    return tuple(((c/255+.055)/1.055)**2.4 for c in bytes.fromhex(h))
model = kit.Model('shop',{k:(linear(h),.35 if k in ('alloy','pipe') else .97 if k=='graphite' else .53,
                             .55 if k in ('alloy','pipe','rib') else 0 if k=='graphite' else .18) for k,h in palette.items()},
                  dict(rays=18 if not round_no or 'pack' in args else 5, reach=.36,floor=0))
for name in ['shop','hatch','reel_tool','stair','mesh_gate','seat_F8','entry','screen_mill','screen_gallery','screen_arm','screen_repair','screen_F8']:
    model.node(name)
bay=False
def world(p):
    x,y,z=p
    return (-z,y,2.55-x) if bay else (-x,y,z)

lamps=[]
def service_paint(m,centre):
    x,y,z=centre
    if bay:
        service=(z<1.84 and x<0 and y<.99) or (z>3.22 and y<.855 and x>1.28)
    else:
        service=(10.03<z<11.56 and abs(x)<.62 and y<1) or (
            11.7<z<13.37 and y<1.58) or (6.88<z<7.98 and x>1.95 and y<2.46)
    if not bay and 10.03<z<11.1 and abs(x)<.62 and 1<=y<1.8 and m in ('iron','shadow'):
        # The machine's spindle, clamps and display case stand against the dark hall.
        return 'panel_map_gunmetal_map' if m=='iron' else 'joint'
    if service:
        if m=='night' and z>7 and y>1:
            return 'joint'
        # The seat's station and the stores by the end wall take the darker panel, as frame 44 has them.
        if not bay and not 10.03<z<11.56 and m in ('iron','night'):
            return 'panel_map_wall_map'
        return {'red':'lacquer','graphite':'joint','iron':'panel_map_gunmetal_map','night':'panel_map_gunmetal_map','shadow':'joint',
                'rubber':'joint','padding':'enamel','case':'panel_map_oxide_map',
                'rib':'lip','pipe':'lip','wine':'lacquer'}.get(m,m)
    return m

def add(m,b,node='shop'):
    if m in ('iron','night','shadow','rubber','padding','case','rib','pipe','wine','red','graphite'):
        m=service_paint(m,sum((v.co for v in b.verts),Vector())/len(b.verts))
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
    # Orient the printed part number in the viewer's frame. The kit's
    # planar projection swaps height and depth on the side bulkheads.
    # Blend narrow conduit runs. Keep the flats on hardware.
    model.add(node,m,b,smooth=83 if m in ('pipe','iron','rubber','rib') and len(b.verts)>12 else 35)
    if m.startswith('panel_map'):
        mesh=model.nodes[node]['pieces'][-1].data
        uv=mesh.uv_layers.active.data
        for poly in mesh.polygons:
            nx,ny,nz=poly.normal
            for idx in poly.loop_indices:
                x,y,z=mesh.vertices[mesh.loops[idx].vertex_index].co
                if abs(nx)>.9:
                    uv[idx].uv=(-math.copysign(1,nx)*z,y)
                elif abs(nz)>.9:
                    uv[idx].uv=(math.copysign(1,nz)*x,y)
                elif abs(ny)>.9:
                    uv[idx].uv=(x,-math.copysign(1,ny)*z)


solids=[]
def box(m,x,y,z,w,h,d,node='shop',bevel=0):
    if not bay and m in ('red','iron') and abs(x)>3.78 and w<.04:
        face(m,[(x-math.copysign(w/2,x),y+i*h/2,z+j*d/2)
                for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]][::1 if x<0 else -1],node)
        return
    # Bonded cabinet trim and thin wear shims share a backing plate.
    if node=='shop' and not bevel and not m.startswith('lamp'):
        if not bay and abs(x)>3.74 and w<.04:
            side=-1 if x>0 else 1
            face(m,[(x+side*w*.5,y+u*h*.5,z+v*d*.5)
                    for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)][::side]])
            return
        if bay and d<=.026 and z>2 and w>d and h>d:
            front(m,x,y,z-d*.5,w,h)
            return
    # Extruded stock carries a continuous chamfer along its four
    # long corners. Keep the full perimeter bevel on cast housings.
    dims=(w,h,d)
    if bevel and max(dims)>2.7*min(dims) and node not in ('stair','seat_F8','reel_tool'):
        shape=kit.box(w,h,d,(x,y,z),0)
        axis=dims.index(max(dims))
        rails=[e for e in shape.edges if abs(e.verts[0].co[axis]-e.verts[1].co[axis])>.5*max(dims)]
        bmesh.ops.bevel(shape,geom=rails,offset=min(bevel,min(dims)*.44),segments=1,affect='EDGES')
        shape.normal_update()
        add(m,shape,node)
        return
    add(m,kit.box(w,h,d,(x,y,z),bevel),node)
    if not bevel and node=='shop':
        solids.append(model.nodes[node]['pieces'][-1])

def bar(m,a,b,w,d=None,node='shop'):
    v=Vector(b)-Vector(a)
    centre=(Vector(a)+Vector(b))/2
    shape=kit.box(w,d or w,v.length,bevel=0)
    shape.transform(v.to_track_quat('Z','Y').to_matrix().to_4x4())
    add(m,kit.move(shape,*centre),node)

def rod(m,p,r,length,axis='y',n=8,node='shop'):
    # Small flush fasteners are stamped into the face. Preserve hex heads
    # on the actual clamping hardware.
    if not bay and p[1]==1.087 and r==.032:
        face(m,[(p[0]+r*cos(t),p[1]+length/2,p[2]-r*sin(t)) for t in np.arange(24)*pi/12])
        return
    if r<=.016 and length<.018 and node=='shop' and axis in ('z','y') and not m.startswith('lamp'):
        centre=Vector(p)
        normal=Vector((0,1,0) if axis=='y' else (0,0,-1))
        edge=Vector((1,0,0))
        across=normal.cross(edge)
        face(m,[centre+normal*(length/2)+r*(edge*cos(i*pi/3)+across*sin(i*pi/3)) for i in range(6)])
        return
    sides=n if n>=18 else min(n,5 if r<.026 else 6 if r<.061 else 8 if r<.124 else 12)
    spindle=not bay and axis=='y' and abs(p[2]-10.8)<.001
    carrier=not bay and axis=='z' and abs(p[0])>3 and r>=.10
    # The caulking gun, reel, mill and reachable shafts share a fine profile.
    if bay and ((axis=='x' and 2.1<p[2]<2.6) or p[2]==3.75 or (r==.018 and p[2]==3.718)):
        sides=24
    if not bay and axis=='z' and p[2]==13.138:
        sides=24
    if not bay and axis=='y' and r==.022 and p[2]==10.715:
        sides=24
    if spindle or carrier or (node=='seat_F8' and r>=.15) or (bay and r>=.03 and axis in ('x','z')):
        sides=max(24,n)

    # Turn the socket knobs, reel dock, burner tube and shaft journals.
    if (bay and (p[2]==3.72 or p[1]==2.438 or 2.17<p[2]<2.59 and r>=.027 and n!=6)
            or not bay and 10<p[2]<11.25 and r>=.024 and n!=6):
        sides=max(24,n)
    # Each manifold is inset halfway through its pressed backing pan.
    # The return behind the pan is enclosed throughout its length.
    if not bay and p[2]==12.89 and axis=='x':
        for i in range(12,24):
            face(m,[(p[0]+d,p[1]+r*cos(a),p[2]+r*sin(a))
                    for a,d in [(i*pi/12,-length/2),((i+1)*pi/12,-length/2),
                                ((i+1)*pi/12,length/2),(i*pi/12,length/2)]])
        return
    if not bay and axis=='y' and r==.026 and p[2]>10 and p[2]!=11.1:
        sides=24
    if not bay and axis=='x' and r==.026 and p[2]>10:
        sides=24
    if not bay and r==.023 and axis=='y':
        sides=24
    # A straight manifold terminates behind its stamped saddle.
    if not bay and r==.047 and p[2]==12.711:
        sides=24
    bm=kit.cylinder(r,length,p,axis,sides,0)
    # The zero bevel leaves two coincident rings in each cap.
    bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.000001)
    bm.normal_update()
    # No rear cap where the post meets the foot of the table lamp.
    if not bay and axis=='y' and p[2]==10.858 and r==.024:
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.normal.y<-.99],context='FACES_ONLY')
    # Collars wrap a continuous shaft. Nested socket rings have just
    # one exposed cap, at the smallest radius in each stack.
    collar = (axis=='x' and abs(p[2]-12.89)<.01) or (axis=='z' and 13.1<p[2]<13.31 and r>=.07)
    if bay:
        collar |= axis=='x' and p[1]==2.438 and r==.086
    # The service panel screw shanks disappear in their panels.
    if not bay and p[2]>10 and axis=='z' and r<.015 and node=='shop':
        caps=[f for f in bm.faces if f.normal.z>.99]
        bmesh.ops.delete(bm,geom=caps,context='FACES_ONLY')
    if bay and axis=='y' and p[2]==2.282 and r==.029:
        # Press the circular button flush into the raised grip seat.
        bm.free()
        face(m,[(p[0]+r*cos(t),p[1]+length/2,p[2]-r*sin(t)) for t in np.arange(24)*pi/12])
        return
    if bay and p[1]==2.438 and r>.037:
        # The outer rim of the paired rollers seats against the wall.
        back=[f for f in bm.faces if f.normal.x<-.99]
        bmesh.ops.delete(bm,geom=back,context='FACES_ONLY')
    if not bay and axis=='y' and p[2]==10.42 and r==.068:
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.normal.y<-.99],context='FACES_ONLY')
    if not bay and axis=='y' and p[2]==11.1:
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.normal.y>.99],context='FACES_ONLY')

    # Backed detents, status lamps and collars only expose their end face.
    if (not bay and axis=='y' and p[2]==10.26 and r==.027):
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.normal.y<-.99],context='FACES_ONLY')
    if spindle and r in (.198,.276,.335):
        # The bottom end is seated on the plinth or the lower flange.
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.normal.y<-.99],context='FACES_ONLY')
    if not bay and axis=='z' and abs(p[2]-11.683)<.001:
        caps=[f for f in bm.faces if f.normal.z>.99]
        bmesh.ops.delete(bm,geom=caps,context='FACES_ONLY')
    if not bay and axis=='z' and p[2]>12.94 and r>.065:
        # The rear side of the manifold is let into the bulkhead.
        caps=[f for f in bm.faces if f.normal.z>.99]
        bmesh.ops.delete(bm,geom=caps,context='FACES_ONLY')

    if not bay and r==.028 and length==.011:
        # Coined brace fasteners and shutoff identification discs.
        normal=Vector((0,0,-1) if axis=='z' else (math.copysign(1,p[0]),0,0))
        tangent=Vector((0,1,0))
        across=normal.cross(tangent)
        face(m,[Vector(p)+normal*length*.5+r*(tangent*cos(a)+across*sin(a))
                for a in np.arange(8)*pi/4],node)
        bm.free()
        return
    if not bay and axis=='y' and p[2]==10.26 and r==.027:
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.normal.y<-.99],context='FACES_ONLY')

    # Continuous pins seat in the jaw foot.
    if not bay and axis=='y' and p[2]==10.546:
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.normal.y<-.99],context='FACES_ONLY')
    if bay and axis=='z' and p[0]==-1.24 and .03<r<.049:
        # Fluorescent pins and caps meet flush inside the diffuser channel.
        end=1 if p[2]>3.58 or 2.6<p[2]<2.8 else -1
        caps=[f for f in bm.faces if abs(f.normal.z)>.99 and (r!=.043 or f.normal.z*end<0)]
        bmesh.ops.delete(bm,geom=caps,context='FACES_ONLY')

    if bay and axis=='x' and 2.17<p[2]<2.59 and r==.016:
        # The shank sits inside the two socket heads.
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if abs(f.normal.x)>.99],context='FACES_ONLY')
    if not bay and r==.047 and p[2]==12.711:
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.normal.z>.99],context='FACES_ONLY')
    if bay and axis=='z' and p[2] in (3.095,3.082,3.065):
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.normal.z>.99],context='FACES_ONLY')
    if not bay and axis=='y' and r==.023 and p[2]<8:
        collar=True
    if (length>r*4 or collar or (axis=='z' and abs(p[0])>3 and r<.12)) and m in ('pipe','rib','iron','rubber','alloy') and r>.004:
        caps=[f for f in bm.faces if abs(f.normal['xyz'.index(axis)])>.99]
        bmesh.ops.delete(bm,geom=caps,context='FACES_ONLY')
    add(m,bm,node)

def tube(m,ps,r,node='shop',n=8):
    sides=min(n,4 if r<.024 else 12 if node=='stair' else 7 if r<.1 else 12)
    spoke=not bay and ps[0][2]==11.697 and r==.019
    if n>=24 or spoke or (bay and r==.055):
        sides=24
    if r>=.12 and not bay:
        sides=24
    if m=='pipe' and r>=.015 and len(ps)==2 and node=='shop':
        sides=24
    # The moulded tray grips retain their raised end returns.
    if bay and r in (.012,.018):
        sides=24
    if node.startswith('seat_') and m=='pipe' and r==.022:
        sides=24
    if node=='stair' and r>=.024:
        # Reuse the original guard extrema, including the bent rail's
        # high point. Packing quantises the stair as a single moving part.
        old=kit.tube(ps,r,sides,1)
        original=np.asarray([v.co[:] for v in old.verts])
        old.free()
        shape=kit.tube(ps,r,24,1)
        current=np.asarray([v.co[:] for v in shape.verts])
        adjusted=original.min(0)+(current-current.min(0))*np.ptp(original,0)/np.maximum(np.ptp(current,0),1e-9)
        for v,q in zip(shape.verts,adjusted):
            v.co=q
        shape.normal_update()
    elif not bay and ps[0][2]==11.63:
        # A single swept crown, running tangent to the wall and roof.
        shape=kit.tube([ps[0],ps[1],ps[3],ps[-1]],r,24,1)
    elif not bay and ps[0][2] in (12.687,8.69,11.76):
        # Fair the steering line as well as the cross section.
        # The hose turns tightly over the middle three stations only.
        # Leave the tangent legs straight to avoid longitudinal ripples.
        path=[Vector(ps[0])]
        for start,bend,end in zip(ps,ps[1:],ps[2:]):
            a,b,c=map(Vector,(start,bend,end))
            distance=min((a-b).length,(c-b).length)*.43
            incoming=b+(a-b).normalized()*distance
            outgoing=b+(c-b).normalized()*distance
            # End tangents meet the two intermediate rings on the fillet.
            if ps[0][2]==8.69:
                # A continuous sweep, with the extra station on the hairpin.
                path.append(b)
                if b.z==8.198:
                    path[-1:]=[incoming*.55+b*.45,outgoing*.55+b*.45]
            elif ps[0][2]==11.76:
                for t in np.linspace(0,1,4):
                    path.append(incoming*(1-t)**2+2*b*t*(1-t)+outgoing*t*t)
            else:
                path.extend([incoming*.69+b*.28+outgoing*.03,outgoing*.69+b*.28+incoming*.03])
        path.append(Vector(ps[-1]))
        shape=kit.tube(path,r,24,1)
    else:
        shape=kit.tube(ps,r,sides,1)
    # Harness ends terminate inside their ferrules.
    buried=(bay and r in (.009,.012,.018,.021) and ps[0][2]<2.6) or spoke or (ps[0][2]==11.67 and r==.0225)
    buried |= node.startswith('seat_') and m=='pipe' and r==.022
    if buried or (node=='shop' and len(ps)>2 and m=='rubber') or (
            not bay and ps[0][2] in (11.63,12.687,11.76,12.84)):
        caps=[f for f in shape.faces if len(f.verts)>4]
        bmesh.ops.delete(shape,geom=caps,context='FACES_ONLY')
    add(m,shape,node)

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
        # Combine contiguous strokes before triangulating the lettering.
        cells={(k,i) for k,bits in enumerate(alphabet[ch]) for i in range(3) if int(bits)&(4>>i)}
        while cells:
            k,i=min(cells)
            width=height=1
            while (k,i+width) in cells:
                width+=1
            while all((k+height,u) in cells for u in range(i,i+width)):
                height+=1
            cells.difference_update((v,u) for v in range(k,k+height) for u in range(i,i+width))
            front(m,x+(4*j+i-2*len(title)+(width+1)/2)*w,y+(.4-.2*k-.1*(height-1))*h,
                  z,width*w,h*(height*.2+.001),node)

def grip(x,y,z,w,m='red'):
    # Folded pull, deep return legs and rectangular mounting feet.
    for u in (x-w/2,x+w/2):
        front('pipe',u,y,z-.016,.062,.055)
        box(m,u,y,z-.038,.029,.024,.072)
    box(m,x,y,z-.075,w+.029,.030,.031,bevel=.006)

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
box('panel_map',0,1.1,0,1.2,2.2,.06,'entry')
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
        grating(.542,1.453,6.447,6.659,deck-.056,17,3)
box('shadow',0,deck-.139,6.965,1.05,.049,.63)
box('red',0,deck-.027,7.219,1.05,.032,.033)
grating(-.598,.521,6.668,7.259,deck-.09,10,3)
grating(-.59,.52,6.67,7.259,deck+.002,23,10)
box('red',0,deck-.042,7.20,1.054,.073,.043)
for i in range(12):
    front('pipe',-.465+i*.084,deck-.033,7.184,.014,.014)
box('shadow',0,deck-.105,6.05,1.042,.027,1.192,'hatch')
box('pipe',.491,deck-.04,6.05,.061,.08,1.19,'hatch')
for x in [-.476,.376]:
    for z in [5.527,6.337]:
        rod('alloy',(x,deck-.049,z),.016,.009,'y',8,'hatch')
for x in [-.51,.444]:
    box('iron',x,deck-.035,6.05,.019,.07,1.19,'hatch')
for z in [5.465,6.397,6.632]:
    box('iron',0,deck-.035,z,1.038,.07,.033,'hatch')
grating(-.49,.426,5.47,6.62,deck-.081,7,3,'hatch')
box('rubber',0,deck-.086,5.927,1.029,.007,.945,'hatch')
for x in [-.538,.538]:
    box('red',x,deck-.079,6.05,.026,.152,1.2)
for z in [5.435,6.665]:
    box('red',0,deck-.08,z,1.048,.146,.03)
box('plate_map',1.86,deck-.066,5.943,.78,.13,.97)
box('pipe',1.862,deck+.001,6.468,.772,.006,.018)
for i in range(6):
    x=1.524+.132*i
    face('alloy',[(x+u*.006,deck+.005,6.468+v*.006)
                  for u,v in [(-1,-1),(-1,1),(1,1),(1,-1)]])
for z in (5.76,5.887,6.169,6.284):
    for x in (1.511,1.594,1.677,1.76,1.843):
        face('night',[(x+u*.009,deck+.001,z+v*.03) for u,v in [(-1,-1),(-1,1),(1,1),(1,-1)]])
for a,b in [(-2.25,-.614),(1.47,2.25)]:
    start=6.43 if a>0 else 5.462
    for x in np.linspace(a,b,int((b-a)*21)):
        face('rib',[(x+u*.005,deck+.0016,(start+7.268)/2+v*(7.268-start)/2) for u,v in [(-1,-1),(-1,1),(1,1),(1,-1)]])
        face('iron',[(x,deck-.023+u*.023,(start+7.268)/2+v*(7.268-start)/2) for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]])
    for z in np.linspace(start+.004,7.26,8 if a>0 else 16):
        face('iron',[(u,deck-.004,z+v*.006) for u,v in [(a,-1),(a,1),(b,1),(b,-1)]])
        face('iron',[(u,deck-.025+v*.021,z-.006) for u,v in [(a,-1),(a,1),(b,1),(b,-1)]])
    for x in (a,b):
        box('rib',x,deck-.03,(start+7.268)/2,.045,.085,7.268-start)
for a,b in [(-2.25,-.549),(.549,2.25)]:
    box('pipe',(a+b)/2,deck,5.517,b-a,.016,.035)
for z in [4.18,4.69,5.18,7.259]:
    box('pipe',0,deck,z,4.5,.011,.029)
box('rib',1.393,deck,6.418,1.707,.018,.034)
# The raised border stops at the coaming so the inset can travel unimpeded.
# Staggered pierced rows in the slotted upper plate.
for z0 in (5.758,6.195):
    for row in range(2):
        for col in range(5):
            x=.742+col*.071+.014*row
            z=z0+row*.076
            face('shadow',[(x+u*.009,deck+.003,z+v*.033)
                         for u,v in [(-1,-1),(-1,1),(1,1),(1,-1)]])
for x in [.597,1.457]:
    box('rib',x,deck+.002,5.942,.016,.008,.961)
    for z in [5.579,6.346]:
        rod('iron',(x,deck+.007,z),.006,.004,'y',5)
for x in [-1.58,-.427,1.58]:
    box('iron' if x<0 else 'rib',x,deck-.012,4.801,.036,.042,1.302)
for x in [.393,.893,.947,1.002,1.056,1.112,1.337,1.39,1.443,1.496,1.549]:
    face('lampLens',[(x+u*.008+v*(-.016 if x<.42 else -.001 if x<1.2 else -.007),deck+.004,5.275+v*.042)
                      for u,v in [(-1,-1),(-1,1),(1,1),(1,-1)]])
for x in [-2.19,2.19]:
    box('rib',x,.57,5.1,.118,1.14,1.82)
    for i in range(3):
        box('rubber',x,.54+i*.22,5.1,.163,.094,1.62)

for i in range(6):
    box('plate_map',-1.3,(i+1)*deck/6-.04,2.78+i*.25,1.04,.08,.273,'stair')
    box('rib',-1.3,(i+1)*deck/6-.016,2.655+i*.25,1.028,.041,.015,'stair',.004)
for x in [-1.81,-.79]:
    bar('rib',(x,.07,2.69),(x,deck,4.16),.076,.12,'stair')
    tube('pipe',[(x,0,2.7),(x,.96,2.7),(x,deck+.98,4.21),(x,deck,4.21)],.026,'stair')
for x in [-2.03,-.6,.6,2.04]:
    bar('rib',(x,0,4.192),(x,deck-.13,4.192),.106)
for x in [-1.55,-.6,.6,1.55]:
    box('rib',x,deck-.17,5.715,.092,.1,3.12)

balcony=10.74
box('plate_map',0,upper-.094,(L+balcony)/2,7.8,.188,L-balcony)
box('iron',.297,upper-.084,(8.12+balcony)/2,1.478,.168,balcony-8.12)
for x,dx in [(-.442,.032),(1.036,.226)]:
    bar('rib',(x,upper-.257,8.12),(x+dx,upper-.257,8.915),.029)
    bar('pipe',(x+dx,upper-.257,8.915),(x+dx,upper-.257,10.76),.023)
    if x>0:
        # Dog-leg return, shown in profile beyond the warning band.
        p=Vector((x,upper-.175,8.12))
        q=Vector((1.654,upper-.175,10.703))
        face('rib',[(x-.059,upper-.24,8.12),(q.x-.059,upper-.24,10.703),
                    (q.x-.059,upper-.105,10.703),(x-.059,upper-.105,8.12)])
        bar('rib',p,q,.074,.071)
        for h in (-.072,.072):
            bar('pipe',p+Vector((0,h,0)),q+Vector((0,h,0)),.023)
        for i in range(14):
            a=p.lerp(q,.027+.066*i)
            v=Vector((-.065,0,0))
            face('red',[a+v+Vector(d) for d in [(0,.036,0),(.014,.036,.058),(.027,-.039,.115),(.013,-.039,.057)]])
        face('iron',[(x,upper-.152,8.119),(q.x,upper-.152,q.z),
                      (1.033,upper-.152,q.z)])
        for y in [upper-.105,upper-.226]:
            bar('rib',(x,y,8.12),(x+dx,y,8.915),.026)
        for z in (8.18,8.598,8.992):
            bar('pipe',(x,upper-.25,z),(x+.236*(z-8.12),upper-.127,z),.026)
    box('alloy',x,upper-.192,8.057,.024,.175,.021)
bar('pipe',(-.375,2.519,8.145),(-.064,2.369,9.32),.023)
bar('rib',(.366,2.391,8.205),(.866,2.4,8.524),.016)
for x in [-.45,.417]:
    box('rib',x,upper-.306,9.41,.032,.044,2.64)
for z in [8.25,8.94,9.63,10.32]:
    box('iron',.296+.119*(z-8.12),upper-.297,z,1.49+.238*(z-8.12),.019,.022)
# Recessed grating with exposed cross-stays and a continuous lower rim.
for x in np.linspace(-.41,.99,21):
    face('iron',[(x,upper-h,z) for z,h in [(8.15,.174),(8.15,.209),(8.56,.209),(8.56,.174)]])
bar('rib',(-.45,2.47,10.69),(1.65,2.47,10.69),.053)
bar('pipe',(.417,2.476,8.125),(.417,2.408,10.69),.021)
for z in (8.38,8.79,9.21,9.64,10.06):
    box('iron',.212,2.466,z,1.24,.014,.017)
for x in (-.314,.321):
    bar('pipe',(x,2.479,8.12),(x,2.319,10.74),.014)
for s in [-1,1]:
    x=-.328 if s<0 else .331
    bar('rib',(x,deck,foot),(x,upper,head),.043,.056,'stair')
    bar('alloy',(x+.031,deck+.01,foot-.034),(x+.031,upper,head-.034),.013,.011,'stair')
    if s<0:
        # Bent left rail follows the outside of the caution plate.
        rail=[(-.54,deck,foot),(-.639,2.211,foot)]
        rail.extend((-.574-.065*cos(t),2.211+.079*sin(t),foot+.037*sin(t))
                    for t in np.linspace(.25,pi/2,6))
        rail.extend([(-.498,2.298,7.45),(-.459,2.308,7.495),
                     (-.433,2.335,7.55),(-.415,2.38,7.59),
                     (-.408,2.456,7.64),(-.37,upper+.977,head+.12),
                     (x,upper+1.035,head+.22),(x,upper+1.035,balcony)])
    else:
        reach=.054
        lx=x-.013
        rail=[(x,deck,foot),(lx,deck+.952,foot)]
        rail.extend((lx,deck+.954+.088*sin(t),foot+.078*(1-cos(t))) for t in np.linspace(.32,pi/2,5))
        rail.extend([(lx+.024*(x-lx),deck+1.038,foot+reach+.05),
                     (lx+.232*(x-lx),deck+1.038,foot+reach+.11),
                     (lx+.624*(x-lx),deck+1.049,foot+reach+.132),
                     (x,deck+1.092,foot+reach+.158),
                     (x-.007,deck+1.138,foot+reach+.165),
                     (x-.046,upper+.977,head+.12),
                     (x,upper+1.035,head+.22),(x,upper+1.035,balcony)])
    # Lift the elbow locally. Transporting a new tube frame all the way
    # to the landing changes the packed high point of the moving stair.
    start=len(model.nodes['stair']['pieces'])
    tube('alloy',rail,.024,'stair',12)


    if s<0:
        for segment in model.nodes['stair']['pieces'][start:]:
            for vertex in segment.data.vertices:
                y=vertex.co.y
                vertex.co.y+=.005*max(0,1-abs(y-2.25)/.125)
    for z in [8.28,9.48,10.68]:
        rod('pipe',(x,upper+.51,z),.024,1.02,'y',8,'stair')
        rod('pipe',(x,upper+.045,z),.036,.075,'y',6,'stair')
    bar('rib',(x,deck+.09,foot+.16),(x,upper-.095,head+.16),.039,.043,'stair')
for i in range(1,5):
    y,z=deck+i*(upper-deck)/4-.003,foot+i*.229+.044
    box('plate_map',.012+.005*i,y-.023,z,.728,.04,.287,'stair')
    bar('pipe',(-.38+.007*i,y,z-.15),(.374+.007*i,y,z-.15),.01,node='stair')
    if i==1:
        box('lampPearl',.365,y-.03,z-.066,.062,.012,.04,'stair')
    for j in range(10):
        a=j*.068-.329+.005*i
        face('warning' if j%2 else 'shadow',[(a,y,z-.147),(a+.068,y,z-.147),
            (a+.11,y-.04,z-.147),(a+.042,y-.04,z-.147)],'stair')
    for k in [-1,1]:
        rod('pipe',(k*.38,y-.03,z-.028),.039,.101,'x',8,'stair')
# A fixed end upright stops short of the separate gate leaf.
tube('pipe',[(1.89,deck,foot),(1.89,deck+.993,foot)],.015,n=6)
# The right socket leans back slightly toward the gate.
def post_x(base,h):
    return base+.041*h if base>1 else base

for x in [.327,1.592]:
    tube('pipe',[(x,deck,foot),(post_x(x,1.01),deck+1.01,foot)],.020)
for h in [.536,1.008]:
    tube('pipe',[(.318,deck+h+.006,foot),(1.89,deck+h-.016,foot)],.016,n=10)
    tube('alloy',[(.318,deck+h+.018,foot-.012),(1.89,deck+h-.004,foot-.012)],.005)
    for base in [.327,1.592]:
        x=post_x(base,h)
        rod('pipe',(x,deck+h-.010,foot),.023,.048,'y',10)
        rod('iron',(x,deck+h-.010,foot-.022),.009,.011,'z',6)
for x in [-3.64,-2.25,-.54,.54,1.86,2.795,3.55]:
    rod('pipe',(x,upper+.52,balcony),.026,1.04)
    box('rib',x,upper+.031,balcony,.09,.062,.093)
    front('lip',x,upper+.03,balcony-.048,.052,.011)
for a,b in [(-3.86,-.53),(.53,3.84)]:
    for y in [upper+.434,upper+1.048]:
        rod('pipe',((a+b)/2,y,balcony),.026,b-a,'x')
for a,b,z in [(-3.9,-.61,balcony),(.61,3.9,balcony),(-.442,1.036,8.12)]:
    box('rib',(a+b)/2,upper-.189 if z<9 else upper-.15,z,b-a,.148,.08)
    if z<9:
        box('pipe',(a+b)/2,upper-.265,z-.031,b-a,.046,.057)
    for y in [upper-.09,upper-.244]:
        box('pipe',(a+b)/2,y,z-.04,b-a,.034,.026)
    for i in range(int((b-a)/.12)):
        x=a+.03+i*.12
        strip('red',(x,upper-.137,z-.042),(x+.056,upper-.207,z-.042),.039)
# Bridge lip, corner plates, underside conduit and bolt rows.
for x in (-.438,1.031):
    for y in (upper-.113,upper-.218):
        front('iron',x,y,8.039,.024,.023,cut=.005)
    box('pipe',x,upper-.276,8.44,.035,.017,.623)
for i in range(13):
    x=-.384+i*.113
    front('iron',x,upper-.093,8.023,.01,.01)
    face('rubber',[(x+u,upper-.2615,z) for u,z in [(-.006,8.1425),(.006,8.1425),(.006,8.4655),(-.006,8.4655)]])
# Hazard paint over the two bridge cheeks.
box('rib',-.442,upper-.192,9.43,.042,.166,2.62)
for i in range(19):
    z=8.174+i*.135
    face('red',[(-.419,upper-y,z+t) for y,t in [(.12,0),(.12,.054),(.203,.117),(.203,.063)]])
box('iron',-.748,upper-.196,8.072,.259,.231,.02,bevel=.015)
text('red','CAUTION',-.748,upper-.2,8.059,.041)
text('red','EDGE',-.748,upper-.255,8.059,.028)
for h in [.11,.285]:
    for k in range(5):
        a=-.844+.04*k
        strip('case',(a,upper-h,8.057),(a+.019,upper-h-.018,8.057),.013)
# Raised deck bridge returns, with the two independent service lines.
for s in [-1,1]:
    for h in [.024,.091]:
        box('pipe',s*.571,upper-h,9.68,.037,.023,2.17)
    for j in range(5):
        bar('pipe',(s*.532,upper-.18,8.31+j*.46),(s*.624,upper-.18,8.31+j*.46),.023)
for x in [-.97,1.038,2.6]:
    for dx in [-.082,.082]:
        rod('pipe',(x+dx,upper+1.293,10.715),.022,2.566)
    face('rib',[(x-.11,upper+1.138,10.657),(x+.11,upper+1.138,10.657),
                (x+.027,upper+.923,10.657),(x-.027,upper+.923,10.657)])
    box('panel_map',x,upper+1.422,10.72,.068,2.85,.068,bevel=.007)
    front('joint',x,upper+.56,10.684,.044,.705)
    front('lip',x,upper+.564,10.682,.011,.64)
    front('warning',x,upper+.826,10.68,.036,.054)
    for off in (-.023,.023):
        front('alloy',x+off,upper+.18,10.682,.009,.009)
    box('iron',x,upper+.054,10.72,.145,.108,.153)
    front('lip',x,upper+.056,10.641,.128,.011)
    for y in [upper+.08,upper+1,upper+2.51]:
        # A two-part square locking cleat seats over the square scaffold post.
        box('alloy',x,y,10.72,.11,.08,.11)
        front('iron',x,y,10.663,.092,.006)
        for dx in (-.035,.035):
            front('pipe',x+dx,y+.018,10.661,.012,.012)
for x in [-3.3,3.3]:
    box('rib',x,upper*.476,10.88,.125,upper*.952,.16)
    bar('pipe',(x,upper-.19,10.83),(x*.739,upper-.19,11.61),.096)
    for y in [upper-.247,upper-.31]:
        box('iron',x*.528,y,10.821,2.05,.032,.122)

def gate(u,v):
    # The top rail terminates inside the bearing, the foot kicks toward the deck.
    return (1.867+.80*u+(.087-.026*u)*v-(.006+.008*u)*4*v*(1-v),
            deck+.014+v*(.915+.083*u)-.008*u*(1-v),7.31-.375*u+(.047+.010*u)*v)
for i in range(24):
    for u,v,du,dv in [(i/23,0,.0039,0),(0,i/23,0,.0043)]:
        edge=(0,1) if du else (1,0)
        a,b=Vector(gate(u,v)),Vector(gate(u+edge[0],v+edge[1]))
        t=Vector((du,dv,-.46*du))
        face('pipe' if du else 'rib',[a-t,b-t,b+t,a+t],'mesh_gate')
        thick=Vector((0,0,.007))
        face('iron',[a+t,b+t,b+t+thick,a+t+thick],'mesh_gate')
def return_channel(path,half,material):
    # The distant roof webs are folded U sections, with the open side
    # towards the ceiling. Share bends between adjacent runs.
    last=None
    for i,point in enumerate(path):
        along=(Vector(path[min(i+1,len(path)-1)])-Vector(path[max(0,i-1)])).normalized()
        across=along.cross(Vector((0,1,0)) if abs(along.y)<.9 else Vector((0,0,1))).normalized() if last is None else (width-along*width.dot(along)).normalized()
        width=across
        outward=along.cross(width)
        if last is None and outward.y>0:
            width=-width
            outward=-outward
        station=[Vector(point)+half*(width*u+outward*v) for u,v in ((-1,-1),(-1,1),(1,1),(1,-1))]
        if last:
            for j in range(3):
                face(material,[last[j],station[j],station[j+1],last[j+1]])
        last=station

def curve(points,t):
    a,b,c,d=map(Vector,points)
    return a*(1-t)**3+3*b*t*(1-t)**2+3*c*t*t*(1-t)+d*t**3

# Curved ribs on two levels
for level in [0,upper]:
    for i,(outside,inside,y0,y1) in enumerate([
            (-2.981,-2.079,2.033,2.285),(-1.993,-1.388,2.001,2.242),
            (-.837,-.564,1.953,2.2),(.363,.254,1.945,2.193),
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
        path=[curve(p,t) for t in (0,.22,.48,.74,1)]
        return_channel(path,.069,'rib')
        if not level or i in (0,2,4,6):
            line=[(x+.082,y+.012,z-.027) for x,y,z in path]
            for first,last in zip(line,line[1:]):
                face('pipe',[(x+u,y-.02,z) for (x,y,z),u in
                             ((first,-.022),(last,-.022),(last,.022),(first,.022))])
        a=Vector((outside,level+y0,12.83))
        b=Vector((inside,level+y1,11.86))
        for j,t in enumerate([0,1]):
            start=Vector(curve(p,.33+.33*t))
            end=(a,b)[j]
            face('iron',[pos+Vector((u,0,0)) for pos,u in ((start,-.036),(end,-.036),(end,.036),(start,.036))])
        bar('iron',a,b,.089,.044)
        # A rounded socket and a parallel return pipe sit behind each diffuser.
        for pt in (a,b):
            box('pipe',*pt,.079,.047,.082)
        if i in [0,1,4,5,6]:
            arch=[(outside,level+.38,12.84),(outside,level+1.44,12.84)]
            arch.extend((outside+(inside-outside)*(1-cos(t)),level+1.44+.58*sin(t),
                         12.84-.51*(1-cos(t))) for t in np.linspace(.15,pi/2,4))
            return_channel(arch,.04,'pipe')
            # A square cable race sits inside the return of each arch.
            for first,last in zip(arch,arch[1:]):
                face('iron',[(x+u,y,z-.019) for (x,y,z),u in
                             ((first,.05),(last,.05),(last,.086),(first,.086))])
            for h in [1.09,1.43]:
                front('alloy',outside,level+h,12.794,.091,.041)
        inset=Vector((0,-.019,-.028))
        if i<6:
            start=a+inset
            end=b+inset
            if level and i==5:
                start=Vector((1.864,5.062,12.83))
                end=Vector((1.927,4.833,12.32))
            # Use the longer diagonal only on the outermost socket.
            if not level and i==2:
                start=a.lerp(b,.212)+inset
                end=b+Vector((0,-.058,-.024))
            if not level and i==4:
                end=b+Vector((0,-.072,-.024))
            if level and i in (1,2,3,4):
                # Independent sockets sit proud of the rolled rib.
                # Top sockets are on the underside of the truss.
                # The back plate and LEDs share a centre line in plan.
                a1,b1=[((-1.957,4.861),(-1.396,4.874)),
                       ((-.821,4.678),(-.535,4.701)),
                       ((.39,4.647),(.317,4.682)),
                       ((2.272,5.118),(2.041,5.036))][i-1]
                start=Vector((*a1,12.83))
                end=Vector((*b1,11.86))
                # Keep diffusers below both the spine and its crossing ties.
                if i in (2,3):
                    start.z-=.954
                    end.z-=.847
                    start.x+=.181 if i==2 else .049
                    end.x+=.15 if i==2 else .057
                    start.y-=.334
                    end.y-=.337
                    # Out along the filmed lines of sight, past the end deck's walk,
                    # which they crossed at the height of a face.
                    lens=Vector((.831,1.633,4.16))
                    start=lens+(start-lens)*1.086
                    end=lens+(end-lens)*1.086
                bar('iron',start,end,.078,.043)
                start.y-=.057 if i in (1,4) else .049
                end.y-=.057 if i in (1,4) else .049
                start.z-=.037
                end.z-=.037
                for socket in (start,end):
                    front('rib',socket.x,socket.y+.017,socket.z-.011,.070,.057,cut=.012)
            if not level and i in (4,5):
                end+=Vector((.142,-.062,0))
                start+=Vector((.145,-.006,0))
            if level and i==0:
                start+=Vector((.055,.054,0))
                end+=Vector((.072,.068,0))
            if not level and i==0:
                end=b+Vector((-.026,-.025,-.026))

            if not level and i in (4,5):
                socket_a=start-inset
                socket_b=end-inset
                bar('iron',socket_a,socket_b,.085,.04)
            if level and i in (1,2):
                start+=Vector((.034 if i==1 else .012,0,0))
            bar('lampIce',start,end,.043,.022)
            light((start+end)/2+Vector((0,-.091,-.132)),8,.24,(.15,.47,.76))
        box('rib',outside,level+.68,13.21,.135,1.36,.16)
    hub=level+2.492 if level==0 else level+2.602
    for j in range(3):
        rod('iron',(-.16,hub+.115-j*.054,11.1),.37-j*.082,.058,'y',24)
    if level:
        # Pendant hangs clear of the curved return pipe.
        rod('pipe',(-.385,5.298,12.195),.096,.168,'y',16)
        rod('lampWhite',(-.407,5.205,12.195),.033,.04,'y',18)
        light((-.407,5.155,12.079),14,.131,(.66,.827,1))
    else:
        box('lampPearl',-.16,hub-.109,11.1,.36,.032,.102)
        rod('lampWhite',(.001,hub-.133,10.905),.026,.032,'y',16)
    light((-.16,hub-.164,11.1),7,.33,(1,.865,.657))
    box('rib',0,level+1.952,12.97,6,.085,.11)
    for x in [-1.81,-.86,.88,1.84]:
        box('panel_map_bulk_map',x,level+1.464,13.138,.804,.666,.5)
        # One folded mounting plate supports all three stacked pipes.
        for dx in (-.31,.31):
            # The pressing has only two exposed flanks and the visible lip.
            for u in (-.014,.014):
                face('rib',[(x+dx+u,level+v,z) for v,z in
                             [(1.145,12.803),(1.145,12.89),(1.787,12.89),(1.787,12.803)][::1 if u<0 else -1]])
            front('shadow',x+dx,level+1.466,12.8015,.032,.649)

        for h in [1.23,1.47,1.702]:
            rod('iron',(x,level+h,12.89),.081,.802,'x',24)
        if x>0:
            box('iron',x,level+1.061,12.92,.303,.054,.12)
    for s in [-1,1]:
        # Layered hoops and flanges on either side of the centre bay.
        for dz,r,m in [(0,.06,'rib'),(.135,.04,'iron'),(.198,.023,'pipe')]:
            path=[(s*3.31,level+.12,12.67+dz),(s*2.89,level+1.316,12.67+dz)]
            path.extend((s*(2.22+.67*cos(t)),level+1.316+.88*sin(t),12.67+dz)
                        for t in np.linspace(.18,pi/2,4))
            return_channel(path,r,m)
    for x in [-1.334,1.031]:
        box('rib',x,level+.484,12.96,1.13,.92,.72)
        box('iron',x,level+.978,12.96,1.2,.07,.85)
        front('iron',x,level+1.018,12.6675,1.05,.018)
        for j in [-1,0,1]:
            box('rib' if level else 'lampBlue',x+.348*j,level+.45,12.49,.052,.812,.032)
        light((x,level+.702,12.207),10,.48,(.019,.39,.96))
    for s in [-1,1]:
        x=s*2.967
        # Continuous opal glazing under the pierced bezel. Its four edges
        # tuck under the frame. Keep the mounting skin clear of the pipes.
        face('lampPearl',[(x+s*u,level+h,13.235) for u,h in
                          [(-.483,.727),(.449,.727),(.449,1.06),(.098,1.774),(-.483,1.774)]][::-s])
        for row in range(7):
            for col in range(5):
                u=.121*(col-2)+.048*(row%2)
                if s*u+.045*row>.335 or (col+row*2)%7==0:
                    continue
                front('iron',x+u,level+1.05+.096*row,13.231,.065,.053)
        front('rib',x-s*.492,level+1.246,13.186,.043,1.088)
        front('rib',x-s*.016,level+.725,13.186,.962,.039)
        strip('rib',(x+s*.447,level+1.04,13.186),(x+s*.095,level+1.784,13.186),.044)
        front('rib',x-s*.18,level+1.764,13.212,.643,.056)
        bar('rib',(s*3.48,level,13),(s*2.49,level+1.77,13),.19)
        if not level:
            face('pipe',[(x+s*dx,h,13.038) for dx,h in
                         [(-.49,1.62),(.23,1.62),(.251,1.687),(-.439,1.732)]])
        bar('rib',(s*3.611,level+.559,13.087),(s*2.483,level+.697,13.087),.083)
        for dx in [-.176,.174]:
            # The eight backs are recessed into a single end plate.
            face('iron',[(x+dx+.141*cos(t),level+.911+.141*sin(t),13.0285)
                         for t in -np.arange(24)*pi/12])
            # Recessed socket and plug sit on the stamped face of each port.
            for radius,z,m in ((.106,13.025,'shadow'),):
                face(m,[(x+dx+radius*cos(t),level+.911+radius*sin(t),z)
                        for t in -np.arange(24)*pi/12])
box('alloy',-.071,.923,10.8,1.063,.13,1.46)
# Recess the plinth between four load-bearing boots and folded corner rails.
box('panel_map_casing_map',0,.492,10.8,.72,.834,1.1,bevel=.016)
box('joint',0,.062,10.8,.624,.082,.95)
for sign in (-1,1):
    for end in (-1,1):
        box('joint',sign*.304,.045,10.8+end*.467,.1,.09,.14)
        box('lip',sign*.349,.466,10.8+end*.519,.029,.766,.052)
    for y in (.154,.733):
        box('joint',sign*.376,y,10.8,.014,.038,.946)
    for y in (.276,.497):
        box('lip',sign*.382,y,10.8,.018,.021,.198)
    for i in range(6):
        y=.572+i*.022
        face('shadow',[(sign*.375,y+v,10.8+u) for u,v in
                       [(-.153,-.006),(-.153,.006),(.153,.006),(.153,-.006)][::sign]])
box('joint',0,.859,10.8,.952,.031,1.334)
for x in (-.482,.328):
    box('rib',x,.918,10.061,.052,.11,.031,bevel=.005)
box('joint',-.074,.921,10.069,.801,.062,.016)
front('lip',-.074,.947,10.06,.698,.005)
for i in range(8):
    front('joint',.335,.892+i*.009,10.044,.035,.004)

# Paired service drawers sit under the continuous alloy table.
# Recessed task lamp under the table nose washes the drawer fronts.
box('joint',0,.84,10.181,.606,.041,.09,bevel=.006)
box('lampStrip',0,.821,10.164,.54,.009,.031)
light((0,.759,10.075),1.65,.25,(.44,.67,.88))
for y in (.24,.636):
    front('joint',0,y,10.248,.65,.366,cut=.025)
    front('panel_map_gunmetal_map',0,y,10.246,.626,.34,cut=.021)
    front('lip',0,y+.162,10.244,.574,.006)
    front('joint',0,y+.078,10.242,.234,.044)
    box('lip',0,y+.081,10.232,.199,.019,.024,bevel=.004)
    for end in (-1,1):
        box('joint',end*.088,y+.081,10.245,.019,.019,.022)
    front('warning',.24,y+.117,10.241,.062,.017)
    for side in (-1,1):
        front('lip',side*.274,y-.138,10.243,.015,.012)
    front('lip',-.179,y-.036,10.241,.187,.005)
    for j in range(3):
        front('joint',-.179,y-.058-.022*j,10.243,.18,.011)
for side in (-1,1):
    box('lip',side*.34,.454,10.248,.021,.793,.018)
    box('joint',side*.362,.46,10.8,.009,.706,.922)
    box('rib',side*.374,.342,10.8,.021,.012,.882)
    for y in (.066,.391,.745):
        box('lip',side*.372,y,10.8,.016,.011,.876)
    for end in (-1,1):
        box('joint',side*.369,.456,10.8+end*.446,.016,.691,.017)
    box('panel_map_gunmetal_map',side*.368,.46,10.8,.009,.678,.892)
    box('lip',side*.373,.78,10.8,.004,.009,.868)
rod('iron',(0,1.32,10.8),.23,.57)
box('panel_map',.023,1.515,11.12,1.034,.62,.07,bevel=.012)
box('panel_map_casing_map',.023,1.504,11.148,.49,.452,.018)
for sign in (-1,1):
    for y in (1.296,1.707):
        face('lip',[(.023+sign*.214+u,y+v,11.158) for u,v in
                    [(-.007,-.007),(.007,-.007),(.007,.007),(-.007,.007)]])
# Hemmed screen surround, lower key rail and removable rear fan cassette.
for sign in (-1,1):
    box('joint',.023+sign*.511,1.515,11.095,.019,.607,.044)
    box('lip',.023,1.515+sign*.303,11.091,1.004,.014,.031)
    box('joint',.023+sign*.253,1.515,11.172,.022,.55,.037)
    for height in (1.25,1.78):
        front('rib',.023+sign*.483,height,11.078,.011,.011)
box('joint',.023,1.264,11.16,.463,.033,.022)
box('rib',.023,1.715,11.16,.463,.016,.02)
box('joint',.023,1.227,11.079,.39,.024,.046,bevel=.005)
for i in range(5):
    front('lip',-.11+.049*i,1.226,11.055,.034,.008)
front('red',.179,1.226,11.055,.016,.008)
for x in [-.46,.506]:
    box('pipe',x,1.096,11.115,.048,.24,.048,bevel=.005)
    front('shadow',x,1.13,11.089,.014,.099)
    box('rib',x,1.016,11.115,.086,.059,.103)
for x in [-.328,.374]:
    box('rib',x,1.51,11.174,.048,.496,.048)
    box('pipe',x,1.46,11.156,.172,.082,.036)
for i in range(8):
    face('shadow',[(.023+u,1.396+i*.027+v,11.158) for u,v in [(-.228,-.006),(.228,-.006),(.228,.006),(-.228,.006)]])
bar('rib',(.331,1.374,10.371),(.31,1.47,10.16),.047)
box('iron',.31,1.47,10.157,.133,.169,.023,bevel=.008)
bar('pipe',(.31,1.47,10.157),(.26,1.47,10.14),.053)
box('shadow',.315,1.475,10.15,.26,.588,.014,bevel=.006)
for edge in (-1,1):
    box('joint',.315+edge*.121,1.475,10.169,.018,.553,.031)
    box('rib',.315,1.475+edge*.281,10.167,.238,.011,.019)
box('joint',.315,1.494,10.16,.198,.34,.009)
for row in range(6):
    face('graphite',[(.315+u,1.398+row*.023+v,10.165) for u,v in
                     [(-.076,-.006),(.076,-.006),(.076,.006),(-.076,.006)]])
for y in (1.235,1.704):
    box('rib',.315,y,10.16,.219,.026,.022)
front('screenGlass',.023,1.515,11.08,.998,.569,'screen_mill')
for i in range(10):
    for x,w in [(-.414,.09),(-.115,.396),(.209,.157),(.396,.12)]:
        if x<0 and x>-.25:
            for j in range(5):
                front('screenData',x+.077*j-.169,1.278+.05*i,11.075,.036,.024,'screen_mill')
        else:
            front('screenData',x+.019,1.278+.05*i,11.075,w,.01 if i%3 else .023,'screen_mill')

light((3.09,3.35,7.04),23,1)
light((-.77,2.91,7.04),27,.72,(.06,.38,.94))
light((.3,3.8,5.32),22,1.2,(.086,.41,.97))
box('iron',3.43,1.74,7.47,.59,1.0,.51)
box('iron',3.37,1.84,7.14,.61,1.22,.36,bevel=.012)
front('joint',3.37,1.84,6.957,.535,1.051,cut=.032)
front('panel_map_wall_map',3.37,1.84,6.954,.511,1.024,cut=.024)
front('lip',3.37,1.341,6.952,.449,.009)
front('joint',3.365,1.941,6.952,.472,.011)
front('lip',3.365,1.929,6.951,.472,.004)
front('joint',3.34,2.229,6.951,.281,.051)
for i in range(6):
    front('joint',3.362,1.458+.027*i,6.951,.321,.015)
    front('lip',3.362,1.466+.027*i,6.951,.321,.004)
for y in (1.414,2.18):
    box('lip',3.613,y,6.949,.026,.096,.032)

box('padding',2.836,2.026,7.551,.56,1.36,.278,'seat_F8',.096)
box('iron',2.94,1.57,7.17,.68,.15,.69,'seat_F8')


# Repair station, local z increases into the wall
bay=True
# The end wall, which the approach stair runs beside: panelled, with a kick plate and a rail along it.
box('panel_map_wall_map',-1.485,2.85,2.75,.1,5.7,5.5)
box('joint',-1.429,.09,2.0,.012,.18,4.0)
box('lip',-1.429,1.12,2.0,.012,.022,4.0)
# Its room side stands 3 mm before the shell's own wall, which lies in the same place.
box('panel_map_wall_map',2.5485,2.85,1.858,.103,5.7,3.716)
box('panel_map_wall_map',.47,3.255,3.985,4.1,1.85,.18)
box('panel_map_wall_map',-.447,2.331,3.989,1.997,.020,.176)
box('graphite',-.447,1.1,3.988,1.997,2.2,.18)
box('graphite',-.447,2.265,3.988,1.997,.130,.18)
box('plate_map',1.748,-.075,4.55,1.492,.15,1.3)
box('iron',1.753,1.25,5.25,1.505,2.5,.16)
box('iron',1.753,2.511,4.57,1.505,.076,1.235)
box('iron',1.033,1.25,4.587,.106,2.5,1.22)
box('graphite',.781,1.1,3.988,.459,2.2,.18)
box('panel_map',1.738,4.944,3.99,1.48,1.512,.18)
box('panel_map',.47,4.944,3.99,1.06,1.512,.18)
box('panel_map',-.74,4.944,3.99,1.35,1.512,.18)
box('rib',1.5,2.25,3.85,2.0,.15,.18)
box('night',.63,1.1,3.85,.88,2.2,.18)
box('iron',.515,1.415,3.75,.45,1.1,.02)
box('lampRed',1.845,2.065,3.65,1.308,.012,.019)
for y in [1.214,1.403]:
    box('lampGrow',1.851,y+.009,3.987,1.31,.007,.022)
    light((1.99,y+.014,3.925),3.3,.33,(.47,.68,1))

box('alloy',.055,.948,2.416,2.007,.144,.664,bevel=.008)
# The dark liner under the trays, clear of the frame's own top at 1.020.
box('shadow',0,1.0145,2.386,2.05,.016,.519)
box('pipe',.06,.995,2.692,1.996,.011,.052)
# A single raised opal extrusion clears the sockets along the rear of the tray.
bar('alloy',(-.855,.997,2.714),(1.067,1.012,2.714),.030,.046)
for x in [-.842,1.055]:
    box('rib',x,1.003+.01*x,2.674,.04,.063,.108,bevel=.008)
bar('lampWhite',(-.844,1.000,2.674),(1.061,1.010,2.674),.037,.025)
bar('lampWhite',(-.844,1.016,2.691),(1.061,1.026,2.691),.014,.042)
box('lampWhite',1.015,1.029,2.481,.02,.012,.404)
for x in [-.88,.88]:
    box('panel_map',x,.425,2.46,.21,.85,.7,bevel=.013)
    box('rubber',x,.858,2.46,.19,.035,.589)
    box('rib',x,.799,2.46,.227,.057,.658)
    # Folded cassette has a solid back and two turned rails.
    box('iron',x,.519,2.104,.139,.452,.016,bevel=.003)
    for side in (-1,1):
        box('rib',x+side*.066,.519,2.095,.009,.441,.01)
    for k in range(6):
        front('pipe',x,.568+.023*k,2.095,.11,.009)
    box('iron',x,.046,2.46,.24,.075,.736,bevel=.012)
light((0,1.143,2.66),27,.65,(.78,.83,.99))
light((.879,1.313,3.473),2.7,.352,(.14,.89,.57))
light((-1.18,1.62,2.65),3.3,.75,(.61,.76,1))
light((1.66,1.91,3.54),3,.65,(1,.018,.045))
light((1.68,1.3,4.31),3,.42)

# Recessed channels, raised border and individual screws
for y in [.876,.994]:
    box('alloy',-.006,y,2.064,2.09,.009,.014)
# A rolled bead replaces the free-standing line of screw marks.
box('rib',-.534,.979,2.057,1.066,.012,.010)
for s in [-1,1]:
    for i in range(4):
        # Flush turned nuts in the two side channels. The six flats are
        # the drive recess. The circular outside follows 24 stations.
        face('rubber',[(s*1.005,.94+.022*cos(t),2.16+.153*i+.022*sin(t))
                       for t in np.arange(24)*s*pi/12])
        face('alloy',[(s*1.006,.94+.011*cos(t),2.16+.153*i+.011*sin(t))
                      for t in np.arange(6)*s*pi/3])
light((.04,1.113,2.131),12,.65,(1,.52,.66))
# Offset sockets on the two outer trays
for a in [-.71,-.16,.61]:
    for i in range(4):
        front('alloy',a+i*.033,.985,2.059,.018,.006)
for x,z in [(-.44,2.278),(.36,2.337),(.903,2.295)]:
    rod('pipe',(x,1.037,z),.016,.114,'x',6)
    for side in [-1,1]:
        rod('iron',(x+.051*side,1.038,z),.021,.012,'x',24)
        face('alloy',[(x+.057*side,1.038+.011*cos(t),z+.011*sin(t)) for t in np.arange(6)*side*pi/3])
# Bench tool tray. Separate lip, inset channels, clamps, sockets and hand tools.
for z in [2.102,2.784]:
    box('pipe',.066,.989 if z>2.5 else .993,z,1.988,.03,.038)
for x in [-.983,1.035]:
    box('alloy',x,1.012,2.46,.056,.038,.75)
    for y in [.857,.97]:
        box('pipe',x,y,2.46,.084,.017,.755)
for i in range(4):
    box('alloy',-.534,.892+i*.021,2.075,1.083,.017,.037)
box('bench',.525,.947,2.082,1.041,.126,.027,bevel=.006)
box('bench',.512,.946,2.063,1.016,.081,.008)
front('wine',.524,.949,2.058,.969,.068)
for x in [.022,.99]:
    front('pipe',x,.946,2.057,.014,.055)
front('rib',.233,.952,2.057,.278,.003)
light((.513,1.168,1.906),5.1,.7,(1,.44,.53))
for y in (.894,.997):
    strip('padding',(.027,y,2.06),(1.024,y,2.06),.006)
# Seat a single release channel on the front moulding.
box('iron',-.534,.922,2.056,1.078,.064,.009)
for x in (-.993,-.055):
    front('alloy',x,.922,2.05,.034,.017)
    front('joint',x,.922,2.049,.018,.005)
box('iron',.044,1.0245,2.35,1.895,.006,.492)
for i in range(7):
    x=-.767+i*.269
    face('rubber',[(x+u,1.0285,2.36+v) for u,v in [(-.123,-.2405),(-.123,.2405),(.123,.2405),(.123,-.2405)]])
    for s in [-1,1]:
        face('pipe',[(x+s*.124+u,1.0365,z) for u,z in [(-.0075,2.114),(-.0075,2.57),(.0075,2.57),(.0075,2.114)]])
    for z in [2.208,2.374]:
        face('joint',[(x+u,1.0295,z+v) for u,v in [(-.043,-.043),(-.043,.043),(.043,.043),(.043,-.043)]])
        # Stamped 64 mm socket seat recessed in a clipped rectangular saddle.
        # One flush disk, rounded at 24 stations, and the six-flat drive.
        face('alloy',[(x+.032*cos(a),1.0305,z-.032*sin(a)) for a in np.arange(24)*pi/12])
        face('iron',[(x+.018*cos(t),1.0315,z-.018*sin(t)) for t in np.arange(6)*pi/3])
    lean=.071*sin(i*4+1)
    drift=.027*sin(3*i)
    tube('pipe',[(x+lean*.54,1.04,2.39+drift),(x+lean,1.04,2.44+drift)],.012,n=24)
    if i in (1,3,5):
        # Fold the bail forward into the socket pocket.
        for end,landing in [(-.065,2.154),(.07,2.374)]:
            bar('iron',(x+end,1.029,landing),(x+end,1.048,landing-math.copysign(.059,end)),.025,.019)
        tube('rubber',[(x-.065,1.048,2.213),(x+.07,1.048,2.315)],.012,n=24)
        box('rubber',x-.003,1.047,2.282,.065,.035,.063)
        face('alloy',[(x-.003+.029*cos(t),1.0649,2.282-.029*sin(t)) for t in np.arange(24)*pi/12])
        face('iron',[(x+u,1.0655,2.282+v) for u,v in
                     [(-.019,-.003),(-.019,.003),(.014,.003),(.014,-.003)]])
    else:
        for k in range(4):
            z=2.24+k*.035
            face('iron',[(x+u,1.047,z+v) for u,v in [(-.112,0),(-.103,.022),(-.091,.022),(-.1,0)]])
    tube('case' if i%3==0 else 'iron',[(x-lean,1.039,2.24+drift),(x+lean*.68,1.04,2.404+drift)],.021,n=24)
    # Return the T bar into the raised catches at each end.
    tube('alloy',[(x+lean-.04,1.04,2.44+drift),(x+lean+.04,1.04,2.44+drift)],.009,n=24)
    for side in (-1,1):
        # The ends are crimped into the stamped outer moulding.
        face('iron',[(x+lean+side*.04,y,2.44+drift+z) for y,z in
                     [(1.026,-.013),(1.026,.013),(1.049,.013),(1.049,-.013)][::-side]])
    face('red',[(x+u,1.029,2.15+v) for u,v in [(-.057,-.0155),(-.057,.0155),(.057,.0155),(.057,-.0155)]])
for i in range(3):
    rod('lampRed',(-.987+i*.018,1.043,2.72),.005,.022)
# Pocket lips and release catches along the end of the white return.
for i in range(6):
    x=-.767+i*.269
    front('rib',x,1.03,2.114,.204,.012)
    front('rubber',x,1.032,2.111,.068,.008)
    front('alloy',x+.084,1.033,2.109,.009,.009)
for x in [-.88,.88]:
    box('rib',x,.09,2.46,.35,.18,.83,bevel=.03)
    bar('pipe',(x,.24,2.26),(x*.48,.85,2.26),.062)
    box('joint',x,.462,2.097,.157,.514,.03)
    for j in range(5):
        front('rubber',x,.24+j*.11,2.081,.126,.046)

# Headlight, double surround, exposed roller and drive link on the left.
box('night',-1.448,1.535,2.79,.022,1.04,.84)
box('recess',-1.356,1.513,2.636,.016,.951,.822)
box('iron',-1.321,1.511,2.843,.014,.913,.069)
# Every neighbouring pair shares one recessed wall.
def cell(x,y,z,r):
    return [(x,y+r*cos(k*pi/3),z-r*sin(k*pi/3)) for k in range(6)]

# Flat sides of the cells meet the upright. A continuous row of lenses
# fades into the recess, with the bright edge on the lamp side.
pitch=.0386
for j in range(16):
    for i in range(8):
        z=2.318+(i+.5*(j%2))*pitch*math.sqrt(3)
        y=1.069+j*1.5*pitch
        rim=cell(-1.318,y,z,pitch)
        lens_ring=cell(-1.333,y,z,pitch)
        # The long reveal facing the lamp is lit, the opposite half is in shadow.
        for k in (0,4,5):
            wall=('lampCove','recess','night','recess','lampCove','lampCove')[k]
            face(wall,[rim[k-1],lens_ring[k-1],lens_ring[k],rim[k]])

# A shared opal sheet seats against the back rims of the open cells.
for i in range(8):
    z=2.318+(i+.25)*pitch*math.sqrt(3)
    w=pitch*math.sqrt(3)
    for j in range(4):
        y=1.069+(1.5+4*j)*1.5*pitch
        shade=round(i*.98+.045*(4*j-5.5)**2+1.15*sin(i*8.4+j*4.1))
        face('lampHex'+str(max(0,min(8,shade))),[(-1.333,y+u*3*pitch,z+v*w*.5)
             for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]])

box('padding',-1.304,1.518,2.255,.054,.99,.065)
box('pipe',-1.305,1.521,2.875,.016,.887,.009)
box('rib',-1.309,1.518,2.94,.038,.963,.141)
box('pipe',-1.303,1.519,2.879,.027,.959,.009)
# Channel under the lip closes the half cells on the cut rows.
for y in (1.041,1.967):
    box('recess',-1.317,y,2.575,.037,.048,.641)
for y in [1.01,2.013]:
    box('rib',-1.355,y,2.8,.163,.09,1.05)
box('iron',-1.38,2.183,2.8,.13,.221,1.91)
box('red',-1.304,2.085,2.8,.024,.014,1.87)
for z in [2.243,3.249]:
    box('padding',-1.386,1.445,z,.095,1.26,.102)
# Lens carrier reveal and its two captured fasteners.
for h in (1.146,1.89):
    for z in (2.273,3.2):
        rod('iron',(-1.301,h,z),.008,.007,'x',5)
for z in [2.247,3.327]:
    lift=.001 if z<3 else -.108
    box('iron',-1.292,2.216+lift,z,.082,.112,.796,bevel=.019)
    box('alloy',-1.249,2.164+lift,z,.024,.01,.818)
    box('rubber',-1.256,2.257+lift,z,.015,.016,.781)
    for end in (-1,1):
        rod('pipe',(-1.251,2.179+lift,z+end*.389),.005,.008,'x',5)
    rod('lampWhite',(-1.24,2.209+lift,z-.004),.031,.698,'z',24)
    for d in [-1,1]:
        rod('pipe',(-1.24,2.209+lift,z-.004+d*.354),.048,.026,'z',12)
        rod('iron',(-1.24,2.209+lift,z-.004+d*.375),.043,.019,'z',12)
    light((-1.112,2.039,z),3,.29,(.66,.78,1))
for z in [3.144,3.51]:
    rod('rib',(-1.301,2.438,z),.107,.046,'x',20)
    rod('pipe',(-1.262,2.438,z),.086,.047,'x',24)
    rod('iron',(-1.215,2.438,z),.037,.065,'x',24)

rod('pipe',(-1.185,2.438,3.327),.022,.389,'z',24)
bar('iron',(-1.169,2.415,3.139),(-1.169,2.412,3.505),.013)
bar('alloy',(-1.172,2.421,3.496),(-1.172,2.342,3.529),.009)
for z in (3.144,3.51):
    for i in range(8):
        a=pi*i/4
        face('padding',[(-1.233,2.438+r*cos(a+t),z+r*sin(a+t))
                        for r,t in [(.075,0),(.08,0),(.08,.51),(.075,.51)]])
for z in (3.144,3.51):
    for k in range(12):
        a=k*pi/6
        face('shadow',[(-1.234,2.438+.065*sin(a)+du,z+.065*cos(a)+dv)
                       for du,dv in [(-.006,0),(0,.006),(.006,0),(0,-.006)]])
    box('alloy',-1.194,2.439,z,.045,.056,.061)
    bar('iron',(-1.164,2.433,z),(-1.164,2.38,z+.04),.008)
box('iron',-1.294,2.136,2.843,.102,.062,.15,bevel=.008)
box('lampWhite',-1.24,2.136,2.843,.066,.019,.124)
light((-1.223,2.103,2.783),3,.109,(.28,.6,.99))
light((-.856,1.954,3.472),14.2,.56,(.38,.51,.65))
light((-1.274,1.644,2.44),3,.49,(.33,.55,.81))
for j in range(4):
    box('iron',-1.405,1.17+.221*j,3.56,.06,.206,.324)
    for side in (-1,1):
        box('bulkhead',-1.368,1.17+.221*j,3.56+.081*side,.017,.194,.151)
    box('rubber',-1.349,1.17+.221*j,3.50,.034,.056,.133)
    box('iron',-1.36,1.165+.221*j,3.5,.062,.04,.105)
box('enamel',-.99,.255,3.51,.398,.51,.455,bevel=.012)
box('iron',-.99,.899,3.51,.42,.79,.5,bevel=.036)
for i in range(7):
    box('pipe',-1.02,.97+i*.043,3.252,.37,.014,.026)
for i in range(6):
    front('bench',-.882,.926+.041*i,3.226,.088,.011)
for x in [-1.16,-.93]:
    box('rubber',x,1.016,3.232,.044,.65,.045)

# Repair reader and stores portal
# Shallow stepped returns, latch rails and recessed catch pockets.
for x in [-1.07,-.302]:
    for y in [1.089,1.488,1.887]:
        front('bulkhead',x,y,3.875,.753,.389)
        front('panel_map_bulk_map',x,y,3.871,.739,.373,cut=.023)
        for side in [-1,1]:
            front('iron',x+side*.332,y+.153,3.868,.012,.012)
        front('shadow',x+.25,y-.085,3.867,.143,.052)
        for edge in (-1,1):
            strip('iron',(x+edge*.32,y-.156,3.861),(x+edge*.32,y+.127,3.861),.005)
            strip('iron',(x+edge*.32,y+.127,3.861),(x+edge*.297,y+.149,3.861),.005)
        front('pipe',x+.23,y+.149,3.859,.014,.005)
        front('padding',x+.25,y-.09,3.864,.105,.013)
        front('iron',x-.11,y-.146,3.864,.205,.009)
        front('rib',x-.18,y-.146,3.861,.029,.004)
        front('iron',x+.242,y+.089,3.864,.123,.072,cut=.012)
        front('night',x+.242,y+.089,3.861,.104,.048,cut=.007)
        front('pipe',x+.242,y+.089,3.858,.073,.01)
        front('wine',x-.268,y+.149,3.864,.104,.006)
        front('iron',x,y-.183,3.872,.506,.009)
        # Retained service cassette, double rebate and load tabs.
        front('iron',x+.297,y-.091,3.87,.029,.015)
        front('night',x-.206,y+.026,3.865,.214,.118)
        front('graphite',x-.206,y+.026,3.863,.197,.105)
        for k in range(4):
            front('rib',x-.206,y+.001+k*.017,3.861,.135,.006)
        for side in (-1,1):
            front('iron',x+side*.345,y+.047,3.864,.014,.058)
            front('rib',x+side*.345,y+.052,3.86,.007,.009)
# Formed cover plates above the bank. A cable trough turns under the head.
for x in (-1.064,-.299):
    box('panel_map_wall_map',x,2.473,3.909,.754,.768,.068)
    front('joint',x,2.124,3.871,.716,.008)
    for side in (-1,1):
        front('rib',x+side*.323,2.15,3.868,.011,.011)
    front('shadow',x,2.313,3.871,.257,.087)
    for j in range(4):
        front('pipe',x,2.284+j*.019,3.869,.214,.006)
    front('red',x+.246,2.163,3.87,.082,.009)
    for i in range(2):
        front('rib',x-.291+i*.083,2.159,3.869,.071,.004)
    front('joint',x,2.586,3.869,.689,.009)
box('joint',-.68,2.839,3.842,1.536,.05,.121)
box('iron',.537,1.31,3.78,.742,1.683,.145)
box('alloy',.537,1.31,3.756,.715,1.645,.118)
box('rib',.551,1.31,3.713,.703,1.634,.059)
box('iron',.516,1.415,3.672,.449,1.113,.044)
front('screenGlass',.516,1.415,3.645,.416,1.056,'screen_repair')
text('screenText','AUTOMATED SYSTEM REPAIR',.485,1.901,3.633,.015,'screen_repair',.91)
for j in range(2):
    for i in range(12):
        y=1.116+j*.444+.028*i
        for x,w in [(.344,.058),(.429,.091),(.551,.124),(.668,.061)]:
            front('screenText' if x>.6 else 'screenData',x,y,3.64,w*(.7+.28*sin(i*x*5)**2),
                  .017 if x>.6 else .006,'screen_repair')
front('screenData',.515,1.515,3.639,.383,.076,'screen_repair')
front('screenData',.661,1.519,3.627,.045,.047,'screen_repair',cut=.006)
for j in range(12):
    a=j*pi/6
    strip('screenText',(.349+.017*cos(a),1.519+.017*sin(a),3.627),
          (.349+.017*cos(a+pi/6),1.519+.017*sin(a+pi/6),3.627),.004,'screen_repair')
    for x in [.297,.746]:
        front('iron',x,.978+.086*j,3.642,.006,.006)
front('screenGlass',.515,1.515,3.638,.375,.068,'screen_repair')
text('screenData','MACHINE 03-02',.494,1.516,3.632,.018,'screen_repair')
for x in (.31,.714):
    front('screenData',x,1.886,3.632,.021,.005,'screen_repair')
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
                for t in np.linspace(i*pi/2,(i+1)*pi/2,5)]
    outer,inner=loop(0),loop(width)
    for i,q in enumerate(outer):
        face(m,[(*outer[i-1],z),(*inner[i-1],z),(*inner[i],z),(*q,z)])
        face(m,[(*inner[i-1],z),(*inner[i-1],z+depth),(*inner[i],z+depth),(*inner[i],z)])
        # Successive rings seat against the preceding reveal. The
        # innermost moulding shares its exterior with the sealing return.
        if m=='pipe':
            face(m,[(*q,z),(*q,z+depth),(*outer[i-1],z+depth),(*outer[i-1],z)])
surround(.558,1.271,3.678,.821,1.759,.156,.055,.089,'pipe')
surround(.558,1.271,3.682,.715,1.653,.103,.017,.037,'iron')
for i,m in enumerate(['pipe','shadow','rib','iron']):
    surround(1.793,1.087,3.657+i*.048,1.428-i*.068,2.232-i*.068,.196-i*.034,.034,.048 if i<3 else .102,m)
box('iron',1.581,2.25,3.84,1.84,.19,.19)
grip(1.455,2.325,3.72,.519)
front('shadow',2.041,2.305,3.728,.534,.064)
text('chalk','A4-TCHI 5-299-RD',2.03,2.29,3.724,.024,'shop',1.11)
front('warning',1.728,2.296,3.719,.055,.048)
strip('shadow',(1.708,2.276,3.717),(1.748,2.316,3.717),.018)
tube('iron',[(.18,2.35,3.84),(.18,2.415,3.84),(.25,2.445,3.84),(2.4,2.445,3.84)],.055)
for x in (-.624,-.342):
    box('iron',x,1.906,3.798,.032,.046,.157)
rod('pipe',(-.487,1.906,3.72),.034,.396,'x',24)
rod('iron',(-.221,1.914,3.72),.021,.203,'x')
for k in range(7):
    # Axial cooling fins stamped from sheet and swaged to the barrel.
    face('alloy',[(-.65+k*.051,1.906+.048*cos(t),3.72+.048*sin(t)) for t in np.arange(24)*pi/12])
tube('pipe',[(-.183,1.895,3.72),(-.132,2.031,3.72)],.009,n=24)
tube('alloy',[(-.257,1.914,3.72),(-.147,1.947,3.72)],.0065,n=24)

# Store rack label plates and wire basket stops
for j in range(5):
    y=1.557+j*.059
    front('pipe',1.799,y,4.288,1.394,.012)
    if j%2==0:
        front('chalk',1.675+j*.115,y+.018,4.284,.216,.009)
box('rib',1.7575,1.512,4.462,1.294,.056,.179)
for i in range(6):
    x=1.21+.219*i
    front('shadow',x,1.513,4.371,.156,.031)
    front('case',x,1.512,4.364,.176,.043)
light((1.71,2.011,3.541),6,.68,(1,.023,.038))
# Plant trays, feed pipes, perforated header and strapped luggage
box('iron',1.789,1.25,4.82,1.418,.71,.2)
box('shadow',1.81,1.243,4.069,1.36,.529,.012)
# A leaf widens at the shoulder and curls away at its tip. Orient the
# transverse axis in the shelf plane, then twist the two margins in depth.
rng=np.random.default_rng(783)
def blade(root,angle,length,width,colour):
    along=Vector((cos(angle),sin(angle),rng.uniform(-.32,.14)))*length
    edge=Vector((-sin(angle),cos(angle),rng.uniform(-.5,.5)))*width
    shoulder=root+along*rng.uniform(.32,.65)
    tip=root+along+Vector((0,-length*.1,-width))
    # Ridge lifted off the two splayed margins, darker under the fold.
    ridge=shoulder+Vector((0,width*.35,-width*1.3))
    points=[root,shoulder-edge,tip,shoulder+edge*.91,ridge]
    for point in points:
        point.x=min(2.49,point.x)
    root,left,tip,right,ridge=points
    # All blades have a central fold. The growing tip narrows after
    # a second, swept-back shoulder on the larger leaves.
    if length<.04:
        face(colour,[root,left,tip])
        face('shoot',[root,tip,right-Vector((0,0,width*.71))])
        return
    if length<.093:
        face(colour,[root,left,tip,ridge])
        face('basil' if colour=='leaf' else colour,[root,ridge,tip,right])
        return
    for side,margin,shade in ((1,left,colour),(-1,right,'shoot')):
        flank=margin*.58+tip*.42+Vector((0,width*.14,width*.09))
        face(shade,[root,margin,flank,ridge][::side])
        face(shade,[ridge,flank,tip][::side])
for j in range(3):
    y=.823+j*.189
    box('pipe',1.785,y,4.29,1.42,.021,.43)
    box('red',1.785,y,4.06,1.42,.012,.025)
    for h in (.024,.084):
        rod('alloy',(1.785,y+h,4.028),.006,1.42,'x')
    # A single folded pan runs behind the vertical cage wires.
    front('shadow',1.771,y+.085,4.087,1.408,.128)
    face('basil',[(a,y+.149,b) for a,b in [(1.067,4.087),(1.067,4.229),(2.475,4.229),(2.475,4.087)]])
    for i in range(16):
        x=1.111+.088*i
        front('shadow',x,y+.052,4.018,.008,.104)
        if i==0:
            face('shadow',[(x-.042,y+.085+dy,4.158+dz) for dy,dz in [(-.064,-.071),(-.064,.071),(.064,.071),(.064,-.071)]])
        blade(Vector((x,y+.114,4.078)),rng.uniform(.12,3.05),
              rng.uniform(.032,.072),rng.uniform(.008,.016),rng.choice(['basil','green','shadow']))
for j in range(2):
    level=1.242+j*.181
    for side in (-1,1):
        # Shoulder of the folded planter comes forward beneath every leaf root.
        box('basil',1.791,level+side*.056,3.88,1.298,.090,.174)
        front('green',1.791,level+side*.044,3.792,1.298,.056)
        face('basil',[(x,level+side*.016,z) for x,z in [(1.142,3.792),(1.142,3.801),(2.44,3.801),(2.44,3.792)][::side]])
    for x in (1.16,2.406):
        box('iron',x,level,3.954,.034,.063,.27)
    light((1.91,level-.032,3.599),2.7,.29,(.22,.285,.81))
    for i in range(33):
        x=1.192+i*.038
        twist=.004*sin(i*5.28+j*3)
        strip('lampGrow',(x-.015,level+twist,3.826),(x+.023,level-.7*twist,3.826),max(.004,.017+.014*sin(i*3.51+j)+.006*cos(i*7)))
        # Rosettes overlap in depth around the two white tubes.
        for k in (0,4):
            sign=1 if k<4 else -1
            root=Vector((x+rng.uniform(-.026,.026),level+sign*rng.uniform(.017,.058),3.793))
            angle=sign*rng.uniform(.21,2.96)
            blade(root,angle,rng.uniform(.025,.069),rng.uniform(.011,.022),
                  rng.choice(['shoot','basil','leaf','green','newGrowth']))
    # Dark clumps project through the white line at irregular intervals.
    for i in rng.choice(32,size=14+3*(1-j),replace=False):
        root=Vector((1.19+i*.038+.013*j,level+rng.choice([-1,1])*.017,3.793))
        for t in (.64,2.72):
            blade(root,t+rng.uniform(-.42,.42),rng.uniform(.032,.066),rng.uniform(.008,.016),rng.choice(['basil','green','leaf']))
    # Fine drooping tips and new shoots give the mature leaves a broken edge.
    for i in range(9):
        start=Vector((rng.uniform(1.16,2.406),level+rng.choice([-1,1])*.066,3.793))
        blade(start,rng.uniform(-pi,pi),rng.uniform(.016,.044),rng.uniform(.004,.012),
              rng.choice(['basil','green','leaf','newGrowth','case']))
for i in range(7):
    rod('pipe',(1.72,.12+i*.247,4.96),.027,1.46,'x',6)
for z in [4.2,4.48,4.77]:
    rod('rib',(1.7,1.86,z),.031,1.42,'x',8)
for x in (1.22,2.28):
    bar('rib',(x,1.471,4.391),(x,1.471,5.196),.043)
    bar('iron',(x,1.466,4.431),(x,1.184,5.19),.032)
box('pipe',1.343,1.874,4.21,.455,.14,.047)
for j in range(4):
    front('shadow',1.334,1.829+j*.029,4.182,.394,.010)
    for i in range(5):
        front('pipe',1.164+i*.085,1.829+j*.029,4.181,.009,.010)
box('iron',1.758,.014,4.05,.54,.028,.548)
box('rubber',1.758,.424,4.05,.462,.015,.503)
for x,y,z,w,h in [(1.758,.223,4.05,.539,.39),(1.758,.625,4.05,.52,.39),
                  (2.206,.3,4.1,.635,.6),(-.53,.68,1.51,.607,.458)]:
    box('case',x,y,z,w,h,.55,bevel=.046)
    front('joint',x,y,z-.277,w*.51,h*.47,cut=.021)
    front('panel_map_oxide_map',x,y,z-.279,w*.48,h*.42,cut=.019)
    for sign in (-1,1):
        front('lip',x+sign*w*.31,y,z-.301,.049,.017)
        front('joint',x+sign*w*.31,y,z-.302,.035,.008)
        front('lip',x,y+sign*h*.31,z-.299,w*.84,.004)
    if x<0:
        # Flat webbing folds round the corner and returns under the lid catch.
        web=[(-.351,.934,1.311),(-.297,.911,1.287),(-.243,.893,1.281),
             (-.226,.85,1.285),(-.226,.718,1.305),(-.226,.683,1.342)]
        for a,b in zip(web,web[1:]):
            face('case',[(x,y,z+u) for (x,y,z),u in [(a,-.018),(a,.018),(b,.018),(b,-.018)]])
            for v in (-.018,.018):
                face('case',[(x+dx,y+dy,z+v) for (x,y,z),dx,dy in
                             [(a,0,0),(b,0,0),(b,-.005,-.005),(a,-.005,-.005)]])
        box('iron',-.233,.683,1.342,.039,.029,.074)
        box('lip',-.212,.683,1.342,.005,.011,.047)
        # Broad writing pad under a stepped stack. Keep the loose loop
        # against the buckle side of the case.
        box('joint',-.557,.91,1.574,.324,.002,.283)
        for i in range(3):
            a=-.673+.008*i
            top=.911+.0013*i
            z=1.701-.013*i
            face('chalk' if i%2==0 else 'pipe',[(a,top,z),(a-.044,top,z-.143),
                    (a+.245,top,z-.24),(a+.27,top,z-.083)])
            for j in range(3):
                face('iron',[(u,top+.00065,v-j*.018+h) for u,v,h in [(a+.025,z-.09,0),(a+.172,z-.133,0),(a+.172,z-.133,.006),(a+.025,z-.09,.006)]])
        for i in range(4):
            face('iron',[(x,.921,1.312+i*.03+z) for x,z in [(-.67,0),(-.67,.01),(-.557,.011),(-.557,.001)]])
        box('rubber',-.358,.913,1.305,.029,.018,.246)
        box('alloy',-.358,.926,1.304,.041,.008,.048)
        for a,b in zip([(-.65,1.247),(-.37,1.274),(-.279,1.36),(-.318,1.54)],
                       [(-.37,1.274),(-.279,1.36),(-.318,1.54),(-.374,1.423)]):
            face('case',[(x,.921,z+v) for (x,z),v in [(a,-.011),(a,.011),(b,.011),(b,-.011)]])
        for i in range(3):
            face('pipe',[(x,.917,1.272+.028*i+z) for x,z in
                         [(-.726+i*.112,-.013),(-.726+i*.112,.013),(-.621+i*.112,.013),(-.621+i*.112,-.013)]])
    for i in [-1,1]:
        box('rubber',x+w*.31*i,y,z,.034,h+.011,.56)
        box('pipe',x+w*.31*i,y,z-.288,.07,.05,.022)
        box('case',x,y+h*.286*i,z-.269,w+.018,.039,.058)
    grip(x,y,z-.28,w*.28,'iron')
box('lampRed',1.909,.543,3.747,.094,.062,.039)
# Carry handle runs between reinforced studs on the front seam.
tube('case',[(-.718,.826,1.219),(-.59,.742,1.184),(-.442,.742,1.184),
             (-.342,.826,1.219)],.018,n=24)
for x in (-.718,-.342):
    box('iron',x,.826,1.222,.057,.043,.036)
    front('lip',x,.826,1.203,.022,.009)
# Carry the open parts pan on two folded cantilevers off the bench.
for x in (-.74,-.32):
    bar('rib',(x,.739,1.788),(x,.739,2.211),.035,.045)
    bar('pipe',(x,.74,1.854),(x,.636,2.21),.024)
    box('iron',x,.747,2.208,.054,.278,.041)
box('iron',-.53,.767,1.927,.504,.021,.282)
for x in (-.776,-.284):
    box('rib',x,.814,1.927,.014,.092,.283)
box('rib',-.53,.814,2.054,.49,.092,.024)
box('lip',-.53,.789,1.79,.504,.032,.014)
box('rib',-.53,.423,1.51,.632,.064,.624)
box('panel_map_gunmetal_map',-.53,.219,1.51,.514,.376,.429,bevel=.012)
box('rib',-.53,.037,1.51,.591,.049,.534,bevel=.009)
for x in (-.759,-.301):
    box('rubber',x,.009,1.51,.113,.018,.507)
front('joint',-.53,.225,1.294,.431,.26,cut=.018)
for j in range(5):
    front('rib',-.53,.23+j*.018,1.292,.274,.009)
front('warning',-.678,.142,1.292,.052,.027)
light((-.26,.996,1.72),7,.55,(.89,.59,.65))
# The round tool in 45 has no visible resting place. An inferred dock
# holds it above the last row of the tray. The whole tool can be lifted out.
node='reel_tool'
rod('case',(.512,1.396,3.1395),.135,.081,'z',32,node)
for r,z,m in [(.116,3.095,'signal'),(.044,3.082,'shadow'),(.024,3.065,'iron')]:
    rod(m,(.531,1.39,z),r,.024,'z',24,node)
for j in range(5):
    a=2*pi*j/5+.28
    strip('iron',(.531+.082*cos(a),1.39+.082*sin(a),3.078),
          (.531+.101*cos(a+.36),1.39+.101*sin(a+.36),3.078),.005,node)
    strip('case',(.531+.09*cos(a),1.39+.09*sin(a),3.081),
          (.531+.106*cos(a+.407),1.39+.106*sin(a+.407),3.081),.012,node)
# Registration marks sit proud of the stamped rear face.
for j,m in enumerate(['iron','pipe','red','rubber']):
    y=1.35-j*.074
    # Rolled edges on the continuous grip, with a flush ferrule at each change of paint.
    a=Vector((.558+.058*j,y,3.133))
    b=a+Vector((.058,-.074,0))
    v=(b-a).normalized()
    across=Vector((-v.y,v.x,0))
    outline=[(.038,.045),(-.038,.045),(-.0495,.036),(-.0495,-.036),
             (-.038,-.045),(.038,-.045),(.0495,-.036),(.0495,.036)]
    section=[across*u+Vector((0,0,d)) for u,d in outline]
    if j==3:
        # Match the die depth of the old heel where it seats in the cradle.
        heel=min((b+u).y for u in section)
        correction=(b.y-1.02411)/(b.y-heel)
        # The outer corner of the return is also the X datum of the tool.
        span=max(t.x for t in section)
        section=[Vector((u.x*(.82746-b.x)/span,u.y*correction,u.z)) for u in section]
    if j==0:
        start_section=section
    for i,t in enumerate(section):
        q=section[i-1]
        # Reuse the preceding ring exactly at each paint change.
        face(m,[a+start_section[i-1],a+start_section[i],b+t,b+q],node)
    start_section=section
    if j==3:
        face(m,[b+u for u in section[::-1]],node)
box('rubber',.782,1.092,3.128,.069,.057,.087,bevel=.011,node=node)
box('iron',.84,1.044,3.129,.156,.089,.164,bevel=.019)
box('pipe',.859,.947,3.118,.062,.207,.061,bevel=.006)
bar('iron',(.859,.85,3.108),(.95,.85,2.735),.048)
box('rib',.95,.857,2.739,.114,.079,.109,bevel=.008)
box('iron',.969,.942,2.724,.075,.174,.078,bevel=.007)
# Bearing on the back face of the reel. Leave the rear envelope on the
# original stamped case and cut the register slots into the bearing plate.
face('iron',[(.512+.080*cos(t),1.396+.080*sin(t),3.181) for t in np.arange(24)*pi/12][::-1],node)
for j in range(6):
    a=j*pi/3
    face('pipe',[(.512+.073*cos(a)+u,1.396+.073*sin(a)+v,3.182) for u,v in [(-.004,-.006),(.004,-.006),(.004,.006),(-.004,.006)]],node)
for i in range(6):
    a=i*pi/3
    face('iron',[(.512+.094*cos(a)+u,1.396+.094*sin(a)+v,3.182) for u,v in [(-.013,-.008),(-.013,.008),(.013,.008),(.013,-.008)]],node)
bar('pipe',(.841,1.066,3.115),(.952,.87,2.771),.037)
# Face plate register screws and a slotted boss around the rewind spindle.
for i in range(5):
    a=i*2*pi/5+.311
    for radius,offset in ((.081,.0),(.086,.086),(.091,.172)):
        front('iron',.531+radius*cos(a+offset),1.39+radius*sin(a+offset),3.075,.007,.012,node)
for i in range(8):
    a=i*pi/4
    front('joint',.531+.033*cos(a),1.39+.033*sin(a),3.069,.005,.005,node)
for i in range(7):
    u=.136+.127*i
    front('shadow',u,.95,2.064,.012,.008)
    front('alloy',u,.948,2.063,.007,.002)
for x in (.012,1.024):
    box('iron',x,.947,2.061,.009,.123,.014)
    for y in (.905,.943,.981):
        front('pipe',x,y,2.05,.011,.011)
for i in range(8):
    front('shadow',-.88+i*.126,.908,2.053,.013,.01)
# The red indicator on the wall behind the tall technician and the lens over
# the monitor port. They are part of the repair station.
box('lampRed',.086,1.462,3.746,.012,.034,.018)
light((-.222,1.93,3.356),6,.72,(.48,.68,.77))
light((.048,1.46,3.739),11,.07,(1,.009,.031))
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
    # Directional rolled grain and rubbed-through high edges, all periodic.
    brushed=sum(np.roll(noise,i,1) for i in range(25))/5
    mottled=sum(np.roll(brushed,i,0) for i in range(13))/3.606
    tint=tint*(.98+.038*brushed+.035*mottled)
    if name=='panel':
        tint+=np.exp(-((dist-.018)/.004)**2)*(.18+.084*mottled)
        tint-=.37*np.clip(1-dist/.006,0,1)
        # Countersinks, split at the screwdriver slot, and a faded red keyline.
        fastener=np.hypot(sx-.466,sy-.466)
        h+=.0012*(fastener<.005)
        h-=.001*((fastener<.005)&(abs(sx-sy)<.0015))
        tint-=.52*(fastener<.007)
        # Rolled paint catches the light on the lip and breaks into small
        # scratches across the grain. Keep the deep seam and its red key.
        chips=(abs(dist-.014)<.0025)&(brushed+.72*mottled>.98)
        h-=.00056*chips
        tint+=.15*chips
        tint+=.022*np.sin(2*pi*y*327)*brushed
    h+=grain+.000026*brushed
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
    if name=='panel':
        border=(abs(dist-.027)<.002)&(sy>.449)&(sx<.375)
        color[border]*=(.65,.16,.20)
    if name=='panel':
        # Screen-printed service bar, part number and red status square.
        mark=(x>.116)&(x<.259)&(y>.819)&(y<.849)
        color[mark]*=(.25,.28,.31)
        for j,char in enumerate('A4-TCHI'):
            for row,bits in enumerate(alphabet[char]):
                for col in range(3):
                    if int(bits)&(4>>col):
                        px=.125+.004*(4*j+col)
                        py=.841-row*.004
                        color[(abs(x-px)<.00165)&(abs(y-py)<.0017)]=(.74,.78,.79)
        color[(abs(x-.246)<.009)&(abs(y-.834)<.009)]*=(1.7,.22,.29)
    for kind,pixels in [('color',color),('normal',normals*.5+.5)]:
        img=bpy.data.images.new(name+kind,n,n)
        img.pixels.foreach_set(np.dstack((np.clip(pixels,0,1),np.ones_like(x))).astype('f').ravel())
        img.filepath_raw=str(HERE/f'shop-{name}-{kind}.jpg')
        img.file_format='JPEG'
        img.save(quality=93)
        bpy.data.images.remove(img)

for tile in ['panel','plate','slot']:
    if ('maps' in args and tile=='panel') or any(not (HERE/f'shop-{tile}-{k}.jpg').exists() for k in ['color','normal']):
        bake_tile(tile)

# Shallow drilled slots and stamped kick plates around the front deck.
for x in [.768,1.217]:
    for i in range(6):
        xx=x+i*.062
        for z in [5.81,5.981,6.254,6.426]:
            for m,dz,w,d in [('shadow',0,.016,.042),('alloy',-.023,.015,.004)]:
                face(m,[(xx+u*w/2+.005*v,deck+.002,z+dz+v*d/2)
                        for u,v in [(-1,-1),(-1,1),(1,1),(1,-1)]])
# Correct the rail drop at the right edge and carry the bars clear of the table below.
for u in [0,1]:
    bar('iron',gate(u,0),gate(u,1),.018,.038,'mesh_gate')
    bar('rib',gate(u,0),gate(u,1),.006,.041,'mesh_gate')
    # The outer rim catches the cold cabinet light in front of the wire.
    a,b=(Vector(gate(u,k))-Vector((0,0,.021)) for k in (0,1))
    strip('pipe',a,b,.005,'mesh_gate')
    bar('iron',gate(0,u),gate(1,u),.012,.032,'mesh_gate')
    for j in range(6):
        x,y,z=gate(.073+j*.17,u)
        front('rib',x,y,z-.019,.007,.007,'mesh_gate')
    for v in (.175,.814):
        x,y,z=gate(u,v)
        box('iron',x,y,z-.022,.034,.059,.014,'mesh_gate')
        rod('pipe',(x,y,z-.033),.007,.012,'z',6,'mesh_gate')
# Keep the original outer shoe and hinge crown inside the leaf envelope.
box('iron',2.734,2.239275,6.992,.05,.04,.034,'mesh_gate')
box('iron',2.655,1.2655,6.93331,.034,.04,.038,'mesh_gate')
# Flush-cut the ends against the existing deck socket and upper hinge stop.
for rail in model.nodes['mesh_gate']['pieces']:
    for vertex in rail.data.vertices:
        vertex.co.z=min(7.376,max(6.91431,vertex.co.z))
        vertex.co.x=min(-1.85791,vertex.co.x)
        vertex.co.y=min(2.25928,max(1.2455,vertex.co.y))
# Recessed kick plate behind the bottom wire.
face('iron',[(x,1.24,z) for x,z in [(1.859,7.305),(1.86,7.348),(2.69,6.976),(2.69,6.923)]])
box('joint',2.22,1.76,7.40,.43,.942,.027)
for y in (1.322,1.667,2.188):
    front('lip',2.22,y,7.385,.397,.008)
    front('joint',2.22,y+.009,7.385,.397,.009)
for i in range(8):
    x=1.89+i*.107
    z=7.30-.489*(x-1.89)
    face('pipe',[(x+dx,deck+.004,z+dz) for dx,dz in [(-.013,0),(.003,.011),(.013,0),(-.003,-.011)]])
light((1.11,2.26,6.74),6,.45,(.89,.42,.4))
light((1.97,1.71,6.846),5,.71,(.47,.69,.87))

# Joggled frames over the overhead strips. The lower light bars sit below the
# rib instead of disappearing in it. The two splayed ends continue to the deck.
for level in [0,upper]:
    box('iron',.47,level+1.332,13.322,6.786,.409,.142)
    for i in range(-3,4):
        x=i*.98

        # A folded rail carries a single thickness of inset service lids.
        front('panel_map',x+.47,level+1.332,13.249,.81,.393)
        front('iron',x+.47,level+1.331,13.161,.63,.32)
        for sign in [-1,1]:
            face('iron',[(x+.47+sign*.315,level+1.331+u,z)
                         for u,z in [(-.16,13.161),(.16,13.161),(.16,13.253),(-.16,13.253)]])
            face('rib',[(x+.47+u,level+1.331+sign*.16,z)
                         for u,z in [(-.315,13.253),(-.315,13.161),(.315,13.161),(.315,13.253)]])
        for j in [-1,1]:
            front('rubber',x+.465+j*.163,level+1.338,13.159,.252,.122)
        if i%2:
            # The return legs seat on the inset door skin.
            for end in (-1,1):
                box('iron',x+.47+end*.105,level+1.278,13.131,.035,.034,.065)
            box('red',x+.47,level+1.278,13.092,.232,.033,.033)
        if i==0 and level:
            box('iron',x-.07,level+.918,11.71,.84,.54,.118)
            front('screenGlass',x-.07,level+.918,11.641,.79,.464,'screen_gallery')
            for j in range(8):
                front('screenData',x-.073,level+.75+j*.048,11.628,.579,.018,'screen_gallery')
                front('screenText',x-.409,level+.75+j*.048,11.625,.059,.021,'screen_gallery')
    for s in [-1,1]:
        x=s*2.967
        rod('iron',(x,level+1.198,13.138),.205,.058,'z',8)
        face('shadow',[(x+.133*cos(t),level+1.198+.133*sin(t),13.071+.02926*sin(t))
                       for t in -np.arange(24)*pi/12])
        for k in [-1,1]:
            front('shadow',x+k*.157,level+1.214,13.15,.197,.17)
            front('rib',x+k*.157,level+1.214,13.149,.125,.103)
        arc=[(s*3.48,level,12.82),(s*2.98,level+1.48,12.82)]
        arc.extend((s*(2.22+.76*cos(t)),level+1.48+.69*sin(t),12.82) for t in np.linspace(.19,pi/2,6))
        return_channel(arc,.076,'rib')
        return_channel([(x,y,z-.097) for x,y,z in arc[1:7]],.018,'red')
        tube('pipe',[(s*3.52,level,11.63),(s*3.52,level+1.9,11.63),
                     (s*3.44,level+2.25,11.63),(s*3.2,level+2.55,11.63),(s*2.94,level+2.69,11.63)],.078)
    for x in [-1.334,1.031]:
        for j in [-1,0,1]:
            front('padding',x+.36*j,level+.483,12.5235,.338,.856)
            front('iron',x+.36*j,level+.784,12.5045,.172,.038)
            front('red',x+.36*j+.11,level+.84,12.509,.045,.022)
        box('lampLens',x,level+1.009,12.49,.942,.02,.088)

    light((0,level+1.78,12.72),3.8,.64,(.34,.49,.72))
    for x in [-.6,.6]:
        box('panel_map',x,level+.81,12.01,.09,1.62,.143)
        for h in (.055,1.57):
            box('rib',x,level+h,12.01,.135,.089,.176)
            front('joint',x,level+h,11.921,.077,.008)
        for y in [.405,.842,1.372]:
            front('rib',x,level+y,11.9095,.128,.086)
        bar('pipe',(x,level+.88,11.95),(x*1.56,level+1.31,11.95),.047)
    for y in [.414,.895,1.29]:
        box('iron',0,level+y,12.052,1.22,.084,.506)
        for x in [-.37,0,.37]:
            # Fold the exposed front corners in a single pressing. Its base
            # and back seat in the common shelf and supply block.
            front('panel_map_wall_map',x,level+y+.114,11.85,.32,.166,cut=.014)
            for side in (-1,1):
                face('green',[(x+side*.16,level+y+v,z) for v,z in
                              [(.044,11.85),(.044,12.19),(.184,12.19),(.184,11.85)][::-side]])
            front('rib',x,level+y+.193,11.843,.344,.026)
            face('rib',[(x+u,level+y+.206,z) for u,z in [(-.172,11.843),(-.172,12.2),(.172,12.2),(.172,11.843)]])
            front('shadow',x,level+y+.118,11.849,.217,.058)
            front('lip',x,level+y+.118,11.847,.142,.016)
            for u in (-.117,.117):
                front('pipe',x+u,level+y+.118,11.849,.011,.012)
            for j in range(4):
                a=2*pi*j/4
                face('leaf',[(x,level+y+.219,12),(x+.12*cos(a),level+y+.245,12+.12*sin(a)),
                             (x+.18*cos(a+.46),level+y+.339,12+.18*sin(a+.46))])

# Paired scaffold collars, gussets and bolt heads
for x in (-.97,1.038):
    for z in (10.671,):
        for h in (upper+.06,upper+.924,upper+1.043):
            box('rib',x,h,z,.112,.043,.069)
            for dx in (-.033,.033):
                front('iron',x+dx,h,z-.05,.016,.016)
for x in (-.392,.392):
    for z in [7.63,7.882,8.053]:
        y=deck+(z-foot)*1.56/.9
        rod('pipe',(x,y,z),.028,.011,'x',8,'stair')
light((.36,2.218,8.966),5,.71,(.28,.53,.82))
for x in (-.414,.423):
    for z in (8.258,8.94,9.63,10.32):
        face('alloy',[(x+u*.019,upper-.333,z+v*.021)
                      for u,v in [(-1,-1),(-1,1),(1,1),(1,-1)]])
        face('iron',[(x+u*.006,upper-.334,z+v*.007)
                     for u,v in [(-1,-1),(-1,1),(1,1),(1,-1)]])
for j in range(4):
    box('rib',.299+j*.046,upper-.259,8.48+j*.407,1.478+.092*j,.02,.022)
for x in [-.451,.422]:
    angle=[(x,upper-.272,8.262),(x+.003,upper-.276,8.647),
           (x+.034,upper-.269,9.696),(x+.068,upper-.268,10.575)]
    tube('pipe',angle,.016,n=6)
light((.916,deck+.272,5.9),10,.54,(.021,.327,.773))
# Rear wall manifold, red shutoffs, stowage cases and worktop clamps.
for x in (-1.31,1.24):
    for i in range(3):
        z=12.596
        u=x-.29+i*.29
        box('iron',u,.469,z-.131,.268,.851,.09)
        front('rib',u,.48,z-.18,.243,.814)
        front('shadow',u,.813,z-.185,.082,.022)
        front('red',u+.064,.872,z-.185,.034,.013)
        for dx in (-.105,.105):
            front('pipe',u+dx,.85,z-.185,.013,.013)
    box('joint',x-.029,1.44,12.782,.653,.168,.096)
    for k in range(4):
        front('rubber',x-.29+.174*k,1.44,12.733,.131,.168)
        front('pipe',x-.29+.174*k,1.454,12.73,.067,.012)
    for h in (1.143,1.476,1.688):
        # Boss seated in the pipe crown, keyed grip forward of it.
        box('rib',x+.168,h,12.788,.055,.063,.101)
        rod('case',(x+.168,h,12.711),.047,.087,'z',24)
        strip('red',(x+.131,h-.041,12.667),(x+.205,h+.041,12.667),.014)
    tube('rubber',[(x-.266,1.47,12.687),(x-.301,1.243,12.652),
                   (x-.224,1.117,12.67),(x-.103,1.239,12.732)],.012)
for x in (1.655,-2.944):
    box('iron',x,1.256,11.976,.381,.495,.399,bevel=.028)
    front('lip',x,1.461,11.775,.302,.006)
    front('joint',x,1.407,11.775,.297,.011)
    front('joint',x,1.086,11.775,.293,.011)
    front('warning',x+.074,1.193,11.771,.062,.024)
    box('rib',x,.984,12.046,.435,.069,.36)
    bar('iron',(x,.957,12.143),(x,1.099,12.875),.088,.14)
    for i in range(5):
        front('rubber',x,1.257+i*.037,11.773,.274,.018)
    front('pipe',x-.097,1.199,11.768,.096,.048)
    grip(x,1.446,11.774,.209,'rubber')
for x in (-.312,.216):
    # One through pin carries the jaw stack down to a table foot.
    box('rib',x,1.098,10.546,.082,.232,.082,bevel=.008)
    box('joint',x,1.061,10.546,.121,.043,.121,bevel=.006)
    for sign in (-1,1):
        front('lip',x+sign*.043,1.06,10.484,.01,.012)
    front('lip',x,1.119,10.504,.048,.016)
    rod('pipe',(x,1.414,10.546),.064,.402,'y',24)
    for k in range(3):
        height=1.282+k*.134
        # Pressed jaw, with a bevelled nose and folded lower stiffener.
        front('panel_map_gunmetal_map',x,height,10.4095,.121,.055,cut=.009)
        for sign in (-1,1):
            face('rib',[(x+u,height+sign*.0275,z) for z,u in
                        [(10.4095,-.0515),(10.49,-.0515),(10.49,.0515),(10.4095,.0515)][::sign]])
            face('iron',[(x+sign*.0605,height+u,z) for u,z in
                         [(-.0185,10.4095),(-.0185,10.49),(.0185,10.49),(.0185,10.4095)][::-sign]])
            for edge in (-1,1):
                face('alloy',[(x+sign*u,height+edge*v,z) for u,v,z in
                              [(.0515,.0275,10.4095),(.0605,.0185,10.4095),(.0605,.0185,10.49),(.0515,.0275,10.49)][::-edge*sign]])
        front('lip',x,height,10.408,.089,.031)
        front('joint',x,height,10.407,.056,.009)
    tube('rubber',[(x,1.582,10.547),(x*1.157,1.674,10.411),
                   (x*1.351,1.252,10.487),(x*1.418,1.048,10.296)],.016)
light((1.514,1.51,11.463),4,.438,(.55,.685,.746))
# Rotary mill, spindle stack, forearm and two independent readouts
# A through spindle ties all six stepped rings to the drive motor.
box('joint',0,1.013,10.8,.57,.054,.533,bevel=.009)
rod('iron',(0,1.306,10.8),.198,.529,'y',24)
for y,r,h,m in [(1.064,.335,.048,'iron'),(1.097,.276,.029,'alloy'),(1.167,.258,.087,'panel_map'),
                (1.231,.283,.037,'pipe'),(1.372,.224,.041,'alloy'),(1.47,.242,.092,'rib')]:
    rod(m,(0,y,10.8),r,h,'y',14)
for i in range(8):
    a=2*pi*i/8
    x,z=.3*cos(a),10.8+.3*sin(a)
    # Flush split-drive heads in the lower counterbore of the flange.
    face('iron',[(x+.032*cos(t),1.0888,z-.032*sin(t)) for t in np.arange(24)*pi/12])
    face('shadow',[(x+u,1.0896,z+v) for u,v in [(-.017,-.004),(-.017,.004),(.017,.004),(.017,-.004)]])
for s in [-1,1]:
    box('rib',s*.502,1.044,10.81,.064,.041,1.546)
    box('lampWhite',s*.521,1.069,10.81,.022,.012,1.52)
    box('joint',s*.362,1.01,10.858,.067,.052,.089,bevel=.006)
    front('lip',s*.362,1.014,10.812,.041,.012)
    rod('pipe',(s*.362,1.297,10.858),.024,.529)
    tube('rubber',[(s*.374,1.445,10.879),(s*.39,1.57,10.88),(s*.45,1.64,10.91),
                   (s*.535,1.659,11.016),(s*.499,1.529,11.099)],.025)
    for j in range(8):
        front('screenText',s*.421,1.297+j*.061,11.07,.085,.022,'screen_mill')
rod('pipe',(-.301,1.013,10.358),.061,.701,'z',24)
rod('alloy',(-.301,1.013,10.001),.055,.024,'z',24)
for z in (10.136,10.271):
    box('panel_map_gunmetal_map',-.301,1.024,z,.139,.114,.021,bevel=.004)
    front('joint',-.301,1.024,z-.011,.108,.078,cut=.011)
    front('lip',-.301,1.024,z-.012,.067,.011)
    for side in (-1,1):
        front('pipe',-.301+side*.047,1.024,z-.012,.009,.011)
tube('pipe',[(.331,1.061,10.371),(.331,1.374,10.371),(.339,1.53,10.269),(.29,1.53,10.16)],.028,n=24)
def arm_point(x,y,z):
    return (x-.138,y+.029,z)

def arm_line(m,a,b,w,node):
    strip(m,arm_point(*a),arm_point(*b),w,node)
for a,b in [((.286,1.18,10.142),(.455,1.764,10.142)),((.426,1.144,10.141),(.574,1.733,10.141))]:
    arm_line('screenHot',a,b,.023,'screen_arm')
arm_line('screenHot',(.426,1.144,10.141),(.286,1.18,10.141),.023,'screen_arm')
arm_line('screenHot',(.455,1.764,10.141),(.574,1.733,10.141),.023,'screen_arm')
# Register the face and its overlays to the same trapezoid. Leave the
# original bezel's four outermost vertices as the moving part's datum.
def display_edge(t,u,z):
    x=.286+.169*t
    y=1.18+.584*t
    return arm_point(x+u*(.14-.021*t),y-u*(.036-.005*t),z)

def readout(material,u,v,w,h,z):
    face(material,[display_edge(u+du,v+dv,z) for du,dv in
                  [(0,0),(0,h),(w,h),(w,0)]],'screen_arm')

readout('screenGlass',.058,.011,.884,.976,10.130)
for u in (.244,.57):
    readout('screenData',u,.184,.169,.648,10.127)
    readout('screenText',u+.021,.298,.054,.432,10.125)
for i in range(6):
    readout('screenText',.216,.237+i*.103,.564,.014,10.122)
light((.41,1.752,10.016),5,.245,(1,.095,.025))
light((-.05,1.676,10.771),19,.29,(.23,.73,.85))
box('rib',.289,1.025,10.42,.144,.079,.136)
rod('pipe',(.289,1.244,10.42),.068,.369,'y',24)
for i in range(3):
    rod('iron',(.289,1.17+i*.123,10.42),.076,.026,'y',24)
for i in range(2):
    dx=.039*i
    tube('rubber',[(.311+dx,1.252,10.157),(.377+dx,1.341,10.322),
                   (.388+dx,1.623,10.604),(.177+dx,1.53,10.784)],.01)
for i in range(7):
    x=-.458+.146*i
    box('iron',x,1.009,10.299,.085,.042,.18)
    # Raised round detents are let into the blocks. Retain the top faces.
    # Square keyed pushbutton over the sprung contact.
    box('alloy',x,1.045,10.26,.046,.035,.046)
    face('lip',[(x+u,1.063,10.26+v) for u,v in [(-.014,-.002),(-.014,.002),(.014,.002),(.014,-.002)]])

# Brushed control housing, threaded collars and panel screws
for y in [2.701,2.874]:
    for x in [3.199,3.602]:
        rod('iron',(x,y,7.251),.011,.009,'z',6)
for i in range(4):
    box('iron',3.542,2.34-i*.077,7.33,.211,.031,.083)
for i in range(5):
    box('alloy',1.985+i*.146,1.881,7.269,.096,.015,.021)
light((2.836,2.68,6.623),3,.46,(.7,.82,1))
light((2.88,3.624,7.487),12,.74,(.33,.49,.58))
light((.275,deck+.62,6.758),22,.42,(.074,.34,.8))
light((-.18,2.409,9.11),3,.48,(.42,.58,.8))
light((-.48,1.916,7.031),8,.41,(.062,.275,.665))
light((.255,1.314,10.03),4,.411,(.44,.682,.731))
light((2.69,2.418,6.869),3,.445,(.412,.614,.753))
light((-1.56,3.21,9.83),36,.68,(.039,.55,.94))
light((-.17,1.165,10.162),4,.25,(.32,.71,1))
for h in (2.716,2.867):
    for x in (3.176,3.465):
        front('iron',x,h,7.248,.018,.018)
for j in range(6):
    front('pipe',3.566,2.737+.022*j,7.244,.012,.009)
for i in range(4):
    rod('iron',(3.271+i*.106,2.437,7.307),.011,.014,'z',6)
# F8 control housing
box('panel_map',3.575,2.86,7.57,.728,3.22,.41)
for x in (3.29,3.827):
    box('pipe',x,2.86,7.356,.019,2.95,.017)
# Seat the bezel on the angled control plate.
plate_start=len(model.nodes['shop']['pieces'])
box('iron',3.383,2.792,7.33,.521,.239,.086)
box('chalk',3.383,2.792,7.278,.484,.194,.036)
for piece in model.nodes['shop']['pieces'][plate_start:]:
    for v in piece.data.vertices:
        v.co.y+=.235*(-v.co.x-3.316)
for h in (2.697,2.903):
    strip('alloy',(3.143,h-.041,7.255),(3.622,h+.071,7.255),.014)
for j in range(3):
    front('lampStrip',3.587,2.775+.029*j,7.255,.025,.014)
front('screenGlass',3.265,2.794,7.253,.143,.079,'screen_F8')
strip('screenData',(3.227,2.775,7.25),(3.293,2.816,7.25),.021,'screen_F8')
for x in [3.405,3.51]:
    knob_y=2.82+.249*(x-3.405)
    rod('shadow',(x,knob_y,7.243),.038,.064,'z',24)
    rod('pipe',(x,knob_y,7.205),.024,.019,'z',24)
    strip('chalk',(x-.003,knob_y+.004,7.194),(x+.007,knob_y+.021,7.194),.005)
# The stencil follows the rise of the control strip.
first_letter=len(model.nodes['shop']['pieces'])
text('case','F8',3.307,2.589,7.249,.108,'shop',1.24)
for piece in model.nodes['shop']['pieces'][first_letter:]:
    for v in piece.data.vertices:
        v.co.y+=.256*(-v.co.x-3.405)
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
box('iron',2.855,1.586,7.18,.65,.091,.623,seat,.018)
for x in (2.663,3.047):
    box('rib',x,1.78,7.33,.062,.416,.082,seat)
    box('padding',x,1.667,7.076,.277,.126,.431,seat,.035)
# Upholstery is a tapered stack, with a kicked-back pad on top of each bolster.
for y,w,h,lean in [(2.027,.556,.677,.022),(2.453,.496,.209,.033),(2.678,.375,.293,.081)]:
    sections=[]
    for t,k in [(-.50,.69),(-.377,.986),(.239,1),(.43,.917),(.50,.674)]:
        sections.append(dict(cx=2.844-lean*t*.29,cz=7.314+lean*t,y=y+h*t,rx=w*k*.5,rz=.085*k,n=3.42))
    add('padding',kit.loft(sections,segments=16),seat)
    for side in [-1,1]:
        tube('rubber',[(2.844-lean*t*.29+side*.428*w*k,y+t*h,7.218+lean*t)
                       for t,k in [(-.43,.858),(.28,1),(.45,.84)]],.02,seat)
for h in (2.258,2.324):
    strip('bulkhead',(2.641,h,7.209),(3.047,h,7.209),.005,seat)
for s in [-1,1]:
    x=2.855+s*.278
    tube('pipe',[(x,1.514,7.21),(x,1.832,7.22),(x,1.897,7.184),(x,1.897,6.877)],.024,seat)
    box('rubber',x,1.912,7.015,.086,.071,.316,seat,.024)
    box('iron',x,1.732,6.89,.033,.315,.042,seat)
    tube('iron',[(x,2.543,7.272),(x-s*.08,2.382,7.192),(x-s*.094,1.85,7.121),
                 (x-s*.174,1.616,7.114)],.034,seat)
    box('pipe',x-s*.086,2.091,7.127,.078,.124,.033,seat,.01)
    rod('alloy',(x,1.785,7.225),.067,.11,'x',10,seat)
rod('iron',(2.94,1.39,7.246),.157,.28,'y',12,seat)
rod('pipe',(2.94,1.299,7.246),.248,.081,'y',12,seat)
# Recess the gate controls behind the wire. Leave room to see the headrest.
box('night',2.264,1.738,7.653,.328,1.0,.734,bevel=.045)
for i in range(6):
    box('iron',2.097+i*.059,1.464,7.258,.014,.413,.021)
tube('rubber',[(2.18,2.166,7.537),(2.215,2.276,7.494),(2.36,2.471,7.551),
               (2.542,2.526,7.71),(2.676,2.487,7.848)],.133,n=12)
tube('pipe',[(2.26,2.241,7.223),(2.31,2.329,7.193),(2.42,2.38,7.182),
             (2.548,2.356,7.237),(2.482,2.212,7.327)],.022,n=8)
for i in range(5):
    for j in range(2):
        rod('lampBlue',(2.218+i*.038,2.006+j*.029+i*.005,7.225),.006,.013,'z',6)
for x in [2.108,2.47]:
    box('iron',x,1.744,7.308,.012,.99,.018)
# Paneled side wall and the two long tool carriers
for s in [-1,1]:
    for z in [5.59,8.76,10.78,12.99]:
        box('panel_map',s*3.799,2.85,z,.215,5.7,.151)
        for y in (.134,1.191,3.926):
            face('rib',[(s*3.689,y+v,z+u) for v,u in
                        [(-.044,-.071),(-.044,.071),(.044,.071),(.044,-.071)][::s]])
            for u in (-.044,.044):
                face('shadow',[(s*3.687,y+v,z+u+d) for v,d in
                               [(-.009,-.009),(-.009,.009),(.009,.009),(.009,-.009)][::s]])
        bar('rib',(s*3.79,4.94,z),(s*3.1,5.632,z),.21,.134)
    for j in range(6):
        z=6.2+j*1.223
        for y in [1.068,2.862,4.66]:
            # The continuous pressure wall backs each removable skin.
            face('panel_map',[(s*3.8135,y+a*.886,z+b*.6005)
                              for a,b in [(-1,1),(1,1),(1,-1),(-1,-1)][::s]])
            for k in [-1,1]:
                box('red',s*3.808,y+.792*k,z,.022,.012,.893)
                box('iron',s*3.805,y,z+.413*k,.035,1.55,.022)
    for i in range(4 if s>0 else 5):
        z=9.374+i*.907 if s>0 else 7.53+i*1.04
        box('iron',s*3.684,4.042,z,.126,.258,1.01)
        if s>0 and i<3:
            centre,length=[(8.936,.889),(9.84,.451),(10.79,1.06)][i]
            height=4.079+[-.029,.002,.056][i]
            box('lampStrip',s*3.608,height,centre,.036,.068,length)
            for end in [-1,1]:
                box('pipe',s*3.616,height,centre+end*(length/2+.019),.061,.08,.032)
            light((s*3.468,4.037,centre),4,.325,(.64,.76,.87))
        box('red',s*3.61,3.892,z,.044,.014,1.01)
    for y in [2.41,2.94]:
        rod('iron',(s*3.566,y,9.54),.105,1.78,'z',24)
        for end in (8.65,10.43):
            box('rib',s*3.668,y,end,.303,.111,.065)
        for z in [8.683,8.886,9.958,10.348]:
            # Rectangular clevises grip the trunk. The visible inner strap
            # follows the 24-station circumference, feet buried in the clamp.
            for a in np.arange(6,18)*pi/12:
                face('pipe',[(s*(3.566+.117*cos(t)),y+.117*sin(t),z+dz)
                             for t,dz in [(a,-.034),(a+pi/12,-.034),(a+pi/12,.034),(a,.034)][::s]])
            box('iron',s*3.707,y,z,.234,.089,.049)
        for k in range(4):
            z=9.08+.236*k
            # A clamping dog bears on the carrier, retained by a hex key.
            # The rubber key bed folds over the long carrier.
            face('rubber',[(s*3.4455,y+dy,z+dz) for dy,dz in
                           [(-.063,-.06),(-.063,.06),(.063,.06),(.063,-.06)][::s]])
            face('pipe',[(s*3.444,y+.042*cos(t),z+.042*sin(t)) for t in np.arange(6)*s*pi/3])
        tube('rubber',[(s*3.54,y,8.69),(s*3.434,y-.078,8.25),(s*3.419,y-.321,8.198),
                       (s*3.44,y-.449,8.534),(s*3.512,y-.396,9.38)],.035)
    for j in range(3):
        rod('pipe',(s*3.548,4.974+j*.093,9.641),.042,7.36,'z',8)
# Recessed carriers with dog-leg access seams under the white strip.
for j in range(4):
    z=8.04+j*.642
    for y in (3.03,3.394,3.758):
        face('panel_map',[(3.778,y+a*.1745,z+b*.3145) for a,b in [(-1,1),(1,1),(1,-1),(-1,-1)]])
        for end in [-1,1]:
            face('iron',[(3.766,y+v,z+end*w) for v,w in [(-.169,.301),(-.092,.263),(-.092,.276),(-.169,.314)]])
            face('iron',[(3.766,y+h,z+end*.269+d) for h,d in [(-.079,.0045),(.109,.0045),(.109,-.0045),(-.079,-.0045)]])
            face('shadow',[(3.765,y-.087+h,z+end*.263+d) for h,d in [(-.01,.023),(.01,.023),(.01,-.023),(-.01,-.023)]])
            face('iron',[(3.769,y+.087+u,z+end*.262+v) for u,v in ((-.01,0),(0,.01),(.01,0),(0,-.01))])
        face('bulkhead',[(3.768,y-.136+h,z+d) for h,d in [(-.013,.168),(.013,.168),(.013,-.168),(-.013,-.168)]])
# Work lights and paired handwheels at the upper level
for s in [-1,1]:
    x=s*2.356
    for y in [3.163,3.792]:
        for dx in (-.137,.137):
            front('rib',x+dx,y,11.5905,.056,.288)
            for side in (-1,1):
                face('iron',[(x+dx+side*.028,y+h,z) for h,z in
                             [(-.144,11.59),(-.144,11.655),(.144,11.655),(.144,11.59)][::-side]])
            for dy in [-.103,.103]:
                front('iron',x+dx,y+dy,11.586,.022,.022)
    tube('pipe',[(x-.211,2.83,11.76),(x-.211,3.26,11.76),(x+.185,3.83,11.76),
                 (x+.185,4.69,11.76)],.024,n=24)
    light((x,3.5,11.245),26,.51,(.05,.35,.74))
    for y in (3.163,3.792):
        box('iron',x,y,11.718,.32,.086,.144)
    box('rib',x,4.106,11.854,.18,2.612,.177)
    bar('iron',(x+.185,4.69,11.76),(x,4.69,11.812),.059)
    for y in [3.763,4.519,4.986]:
        # Share the rolled edge stations so the side highlights flow
        # across all 24 facets. Both shoulders stay crisp.
        for r0,z0,r1,z1,metal in [(.245,11.675,.201,11.675,'pipe'),
                                  (.245,11.719,.245,11.675,'iron'),
                                  (.201,11.675,.201,11.719,'rib')]:
            wheel=bmesh.new()
            rings=[[wheel.verts.new((x+rad*cos(t),y+rad*sin(t),z))
                    for t in np.arange(24)*pi/12] for rad,z in [(r0,z0),(r1,z1)]]
            a,b=rings
            for k in range(24):
                wheel.faces.new((a[k-1],b[k-1],b[k],a[k]))
            wheel.normal_update()
            add(metal,wheel)
        rod('iron',(x,y,11.683),.076,.16,'z',24)
        front('joint',x,y,11.602,.085,.085,cut=.021)
        front('lip',x,y,11.601,.041,.008)
        for i in range(3):
            a=i*2*pi/3
            # Round spokes seat in both the boss and the 44 mm rim.
            tube('alloy',[(x+.064*cos(a),y+.064*sin(a),11.697),
                          (x+.219*cos(a),y+.219*sin(a),11.697)],.019,n=24)
        tube('rib',[(x,y-.196,11.67),(x-s*.223,y+.2,11.67)],.0225,n=24)
        # Offset pad takes the diagonal arm back to the gallery spine.
        box('rib',x-s*.223,y+.2,11.765,.065,.055,.217)
        box('iron',x-s*.125,y+.2,11.84,.21,.047,.059)
        for j in (-1,1):
            front('pipe',x+j*.052,y,11.601,.012,.012)
    box('iron',x,5.392,11.861,1.036,.154,.411)
    tube('rib',[(x,5.322,11.68),(x+s*.501,4.593,11.68)],.0255,n=24)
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
        box('panel_map',x,.56,z,.128,1.12,.134)
        for height in (.074,1.051):
            box('iron',x,height,z,.159,.115,.167)
            front('lip',x,height,z-.085,.095,.013)
        front('rib',x,.555,z-.069,.032,.833)
for x in [-.626,.626]:
    box('rubber',x,1.105,.148,.057,2.19,.024,bevel=.005)
    for y in (.144,1.11,2.078):
        front('alloy',x,y,.162,.038,.064)
        front('iron',x,y,.164,.014,.014)
for x in [-.626,.626]:
    box('pipe',x,1.18,.074,.094,2.36,.161)
    for h in (.12,1.03,2.155):
        box('rib',x,h,.161,.094,.052,.018)
        front('shadow',x,h,.172,.059,.009)
box('pipe',0,2.255,.07,1.23,.124,.16)
for y in [.36,1.865]:
    box('red',0,y,.084,.915,.021,.016,'entry')
box('rib',-.397,1.125,.104,.056,.364,.074,'entry',.009)
for y in (.983,1.267):
    box('iron',-.397,y,.082,.102,.061,.061,'entry',.008)
# Recessed entry reader. The lens and pressure pads ride on the leaf.
box('panel_map',0,1.11,.084,.598,.81,.011,'entry')
box('rib',0,1.264,.099,.386,.246,.029,'entry',.011)
box('shadow',0,1.264,.115,.34,.196,.008,'entry')
box('lampIce',0,1.319,.122,.246,.023,.009,'entry')
for x in (-.09,0,.09):
    box('pipe',x,1.235,.125,.07,.054,.014,'entry')
    box('joint',x,1.235,.133,.039,.007,.002,'entry')
box('red',0,1.052,.093,.312,.016,.009,'entry')
light((0,1.32,.207),1.4,.18,(.12,.61,1))
box('rubber',-.397,1.125,.136,.048,.201,.010,'entry')
box('iron',0,1.11,.066,.672,.886,.021,'entry',.009)
box('bulkhead',0,1.11,.077,.642,.856,.011,'entry',.004)
for i in range(5):
    box('iron',0,.8+.033*i,.091,.47,.013,.005,'entry')
for sign in (-1,1):
    box('pipe',sign*.264,1.11,.091,.009,.706,.007,'entry')
box('plate_map',0,.002,.317,1.18,.011,.633)
for z in [1.395,3.804,6.1,8.81]:
    box('rib',0,H-.126,z,7.824,.224,.211)
    for x in [-2.42,0,2.42]:
        box('iron',x,H-.251,z,1.001,.051,.332)
        box('alloy',x,H-.283,z,.886,.019,.108)


# Discard a fixed face only when all its corners are buried inside
# the same solid box. Moving assemblies retain their mating faces.
bounds=np.asarray([[tuple(p.co) for p in v.data.vertices] for v in solids])
low,high=bounds.min(axis=1),bounds.max(axis=1)
for ob in list(model.nodes['shop']['pieces']):
    mesh=ob.data
    xyz=np.array([v.co[:] for v in mesh.vertices])
    candidates=np.all((low<xyz.max(axis=0)+.00001)&(high>xyz.min(axis=0)-.00001),axis=1)
    if not candidates.any():
        continue
    inside=np.all((low[candidates,None,:]<xyz-.00001)&(high[candidates,None,:]>xyz+.00001),axis=2)
    back=[]
    # Where a panel seats flush against its bearer, test just beyond the
    # mating face. Never drop the opposing face of a coplanar decal.
    for f in mesh.polygons:
        if inside[:,list(f.vertices)].all(axis=1).any():
            back.append(f.index)
        elif len(mesh.polygons)>1:
            sample=xyz[list(f.vertices)]+np.array(f.normal[:])*.000015
            if np.any(np.all((low[candidates]<=sample.min(axis=0)+1e-7)&
                             (high[candidates]>=sample.max(axis=0)-1e-7),axis=1)):
                back.append(f.index)
    if back and len(back)==len(mesh.polygons):
        model.nodes['shop']['pieces'].remove(ob)
        bpy.data.objects.remove(ob,do_unlink=True)
    elif back:
        bm=bmesh.new()
        bm.from_mesh(mesh)
        bm.faces.ensure_lookup_table()
        bmesh.ops.delete(bm,geom=[bm.faces[i] for i in back],context='FACES')
        bm.to_mesh(mesh)
        bm.free()
# Game assembly envelope, measured on the round 24 binary. Check before
# writing the export so outlying hardware cannot change the room extents.
limits=[(min(v.co[axis] for n in model.nodes.values() for ob in n['pieces'] for v in ob.data.vertices),
         max(v.co[axis] for n in model.nodes.values() for ob in n['pieces'] for v in ob.data.vertices))
        for axis in range(3)]
assert np.allclose(limits,[(-5.5,4.02),(-.16,5.82),(-.05,13.56)],atol=.0001),limits
count=model.finish()
# Keep contact shade, but limit its range on painted service hardware.
# The paint tint and the occlusion stream multiply in the packed file.
for obj in model.made.values():
    mesh=obj.data
    if mesh is None:
        continue
    shade=mesh.color_attributes['shade']
    for poly in mesh.polygons:
        paint=mesh.materials[poly.material_index].name
        if paint.startswith(('lamp','screen')):
            continue
        protected=paint in ('panel_map_gunmetal_map','panel_map_oxide_map','panel_map_wall_map','joint','enamel','lip','lacquer')
        for idx in poly.loop_indices:
            sample=shade.data[idx]
            factor=.71 if mesh.vertices[mesh.loops[idx].vertex_index].co.z<4.05 else .56
            floor=.47 if protected else .16
            if paint=='panel_map_wall_map':
                co=mesh.vertices[mesh.loops[idx].vertex_index].co
                if co.x<-3.79 and co.z>0.045 and co.y>-5.5:
                    # Lift the high stair return only. Keep the pressure
                    # wall and the low service panels at their game values.
                    floor=.88 if co.z>3.55 and co.y>-3.3 else .68
                elif co.x<-3.79 and co.y>-5.5:
                    floor=.68
            # Upper return over the approach. Its lower vertices keep
            # the existing floor so the shadow line stays at deck level.
            pos=mesh.vertices[mesh.loops[idx].vertex_index].co
            if paint=='panel_map' and -.065<pos.z<.065 and -3.91<=pos.x<=-.59 and pos.y>2.2:
                floor=max(floor,.82)
            sample.color=(*(max(floor,factor*v) for v in sample.color[:3]),1)
print('TRIS',sum(count.values()),count,flush=True)
sc=bpy.context.scene
for m,mat in model.mats.items():
    tree=mat.node_tree
    bs=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
    if m.startswith(('lamp','screen')):
        if m.startswith(('lampHex','lampCove')):
            bs.inputs['Base Color'].default_value=(*(c*.14 for c in linear(palette[m])),1)
        bs.inputs['Emission Color'].default_value=(*linear(palette[m]),1)
        bs.inputs['Emission Strength'].default_value={
            'lampGrow':6.9,'lampStrip':1.67,'lampCove':.56,'lampLens':.74,'lampPearl':.59,'lampWhite':6.1,'lampIce':3.85,
            'lampBlue':4,'screenData':1.23,'screenHot':.92,'screenText':.61,
        }.get(m,1.06 if m.startswith('lampHex') else 3.2 if m.startswith('lamp') else .7)
    if m.endswith('_map'):
        tile='panel' if m.startswith('panel_map_') else m[:-4]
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
        if name.startswith(('lampHex','lampCove')):
            # Limit diffuse return from the luminous plastic. Keep the
            # backing dark so that the lit well and its edge stay distinct.
            mat['pbrMetallicRoughness']['baseColorFactor']=[*(.14*c for c in linear(palette[name])),1]
        elif not name.startswith('lamp'):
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
            if name.startswith(('lampHex','lampCove')):
                assert np.allclose(pbr['baseColorFactor'][:3],np.array(linear(palette[name]))*.14)
        else:
            assert np.allclose(pbr['baseColorFactor'][:3],linear(palette[name]))
        if name.endswith('_map'):
            assert 'normalTexture' in mat and 'baseColorTexture' in pbr
    assert set(m['name'] for m in final['nodes'])==set(model.nodes)
    assert 'EXT_meshopt_compression' in final['extensionsRequired']
    # Check each moving piece against the installed game asset after quantisation.
    previous=OUT/'contract67.json'
    if previous.exists():
        baseline=json.loads(previous.read_text())
        for n in final['nodes']:
            parts=final['meshes'][n['mesh']]['primitives']
            acc=[final['accessors'][p['attributes']['POSITION']] for p in parts]
            envelope={key:[fn(a[key][i] for a in acc) for i in range(3)]
                      for key,fn in [('min',min),('max',max)]}
            assert envelope==baseline[n['name']],(n['name'],envelope)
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
        sc.view_settings.exposure=-.34 if bay else .21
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
        side=bpy.data.images.new('pair',3200,h)
        side.pixels.foreach_set(np.concatenate([reference,rendered],axis=1).ravel())
        side.filepath_raw=str(OUT/('side'+suffix))
        side.file_format='PNG'
        side.save()
        blend.filepath_raw=str(OUT/('overlay'+suffix))
        blend.file_format='PNG'
        blend.save()

