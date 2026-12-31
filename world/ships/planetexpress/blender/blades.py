"""Lower wings in the fitted hull's metre chart. One continuous runner per side."""
import math
import bpy
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def wing(shell):
    """Single cambered runner. From saddle to heel the section turns through
    ninety degrees. Its long axis finishes vertical inside the tip ferrule.
    """
    mesh=bmesh.new()
    paints=['fin','cream','stripe','neck','ink']
    def ring(x,y,z,reach,depth,pitch,bank=0):
        row=[]
        for i in range(24):
            a=math.tau*i/24
            t=math.cos(a)*reach
            w=math.sin(a)*depth
            v=Vector((x+w*math.cos(bank),y+t*math.sin(pitch)+w*math.sin(bank),z+t*math.cos(pitch)))
            row.append(mesh.verts.new(v))
        return row

    def bridge(a,b,paint):
        for i in range(len(a)):
            f=mesh.faces.new((a[i-1],a[i],b[i],b[i-1]))
            f.material_index=paints.index(paint)
        return b

    # The mounting saddle wraps the shoulder at both ends. In side view
    # the arch on 05 drops 0.29 m aft and 0.39 m forward from its crest.
    # Give the bottom return its own curvature so the band swells at the turn.
    def saddle(reach,depth,offset):
        hoop=[]
        for i in range(24):
            angle=math.tau*i/24
            t=reach*math.cos(angle)
            w=depth*math.sin(angle)
            x=2.83-.09*t-.014*t*t+.48*w+.025*max(t,0)**2
            y=2.648+.023*t-.044*t*t-.012*max(t,0)**3+.35*w
            p=Vector((x,y,t-2.935+.10*max(0,t/reach)**2))
            normal=Vector((.78,-.62,0))
            if offset is None:
                # Extend the foot back into the skin, including the narrow
                # tail stations where the saddle projects beyond the shell.
                hit=shell.ray_cast(p+normal*2,-normal)[0]
                p=(hit-normal*.08 if hit is not None else p-normal*2.38)
            else:
                p+=normal*offset
            hoop.append(mesh.verts.new(p))
        return hoop

    row=saddle(2.425,.688,None)
    web=[]
    for colour,reach,depth,offset in [
            ('neck',2.425,.688,-.056),
            ('ink',2.411,.67,-.042),
            ('cream',2.4,.651,-.013),
            ('cream',2.302,.44,.069),
            ('ink',2.28,.403,.078)]:
        row=bridge(row,saddle(reach,depth,offset),colour)
        web.append(row)

    # Fore and aft tangencies picked off 01 and 05. At the heel the long
    # axis swings down, leaving a single smooth concave trailing edge.
    for x,y,fore,aft,radius,bank in [
        (2.88,2.24,-.535,-5.17,.46,.68),
        (3.02,2.05,-.51,-5.03,.415,.53),
        (3.22,1.8,-.697,-4.82,.37,.37),
        (3.39,1.54,-.87,-4.52,.33,.24),
        (3.55,1.30,-1.045,-4.36,.299,.11),
        (3.68,1.12,-1.18,-4.28,.28,.05),
        (3.77,.94,-1.34,-4.30,.268,0),
        (3.81,.80,-1.49,-4.49,.25,0)]:
        row=bridge(row,ring(x,y,(fore+aft)/2,(fore-aft)/2,radius,.01,bank),'fin')
    for x,y,z,h,w,theta in [
        (3.81,.655,-3.10,1.464,.213,-.076),
        (3.80,.56,-3.35,1.41,.194,-.129),
        (3.74,.464,-4.04,1.68,.172,-.145),
        (3.65,.33,-4.58,1.554,.16,-.198),
        (3.59,.27,-5.085,1.26,.149,-.197),
        (3.56,.23,-5.635,.985,.142,-.207),
        (3.53,.208,-6.14,.752,.14,-.25),
        (3.51,.20,-6.62,.404,.136,-.43),
        (3.49,.171,-7.03,.171,.134,-1.48)]:
        row=bridge(row,ring(x,y,z,h,w,theta),'fin')
    for colour,x,y,z,r in [('ink',3.49,.169,-7.055,.169),
                            ('cream',3.48,.158,-7.265,.158),
                            ('ink',3.476,.15,-7.29,.15),
                            ('stripe',3.46,.11,-7.46,.095),
                            ('stripe',3.45,.032,-7.68,.032)]:
        row=bridge(row,ring(x,y,z,r,r,-math.pi/2),colour)
    end=mesh.verts.new((3.45,0,-7.70))
    for i in range(len(row)):
        mesh.faces.new((row[i-1],row[i],end)).material_index=2
    # Preserve the fixed tip and breadth planes. Roll the shoe clear
    # of the floor between the two permanent red contacts.
    beam=max(v.co.x for v in mesh.verts)
    for v in mesh.verts:
        x,y,z=v.co
        v.co.x+=max(0,(x-3.78)/(beam-3.78))*(4.01965-beam)
        if z < -5.4:
            v.co.y=max(.027*min(1,(-z-5.4)), y-.017*min(1,(-z-5.4)/.95))
        if z < -7.29:
            v.co.y=max(.0,(z+7.70)*.052,y)
        if z < -7.69:
            v.co.y=0
    # Round each station change in the sweep without moving the deck.
    for _ in range(4):
        updates={}
        for v in mesh.verts:
            if .34 < v.co.y < 2.08 and v.co.z> -5.25:
                near=[e.other_vert(v).co for e in v.link_edges if abs(e.other_vert(v).co.x-v.co.x)>.045]
                if len(near)>1:
                    updates[v]=v.co.lerp(sum(near,Vector())/len(near),.11)
        for v,point in updates.items():
            v.co=point
    # Limit-surface relaxation in the bend only. Keep the trim
    # boundary, contact points and both ends of the taper registered.
    for _ in range(3):
        belt=[v for v in mesh.verts if .22<v.co.y<2.19 and v.co.z>-6.73]
        bmesh.ops.smooth_vert(mesh,verts=belt,factor=.28,use_axis_x=True,
                             use_axis_y=True,use_axis_z=True)
    for v in mesh.verts:
        x,y,z=v.co
        if x>3.1 and .2<y<1.48 and z> -2.85:
            v.co.z+=.083*min(1,1.48-y)*min(1,z+2.85)
    # The two rightmost stations under the saddle have a rolled lip.
    for v in mesh.verts:
        if v.co.z>-.85 and v.co.y>1.55:
            v.co.z+=.058*min(1,(v.co.z+.85)/.3)
            v.co.y-=.064*min(1,(v.co.z+.85)/.3)
    # Mid-spans are evaluated from the section tangents. This rounds
    # the change of slope at the heel while keeping the painted rings.
    rings=[v for v in mesh.verts if v.co.z>-6.7 and .22<v.co.y<2.2]
    bmesh.ops.smooth_vert(mesh,verts=rings,factor=.18,use_axis_x=True,
                          use_axis_y=True,use_axis_z=True)
    for v in mesh.verts:
        if v.co.z < -7.59 and v.co.y<.025 and v.co.z> -7.695:
            v.co.y=.018
    # The loader tests the lower 200 mm against the aft bearing strips.
    # Keep the heel tangent above that slab until it reaches the strip.
    for v in mesh.verts:
        x,y,z=v.co
        # The drawing has a flat, gently tapered runner. Lift the inner
        # edge before the end of the registered Z interval at -4.57 m.
        h=max(0,min(1,(z+6.61)/1.84))
        v.co.y=max(y,.208*h*h*(3-2*h))
        v.co.z+=.118*max(0,min(1,(z+4.91)/1.41))*max(0,min(1,(.84-y)/.58))
    max(mesh.verts,key=lambda v:v.co.x).co.x=4.01965
    # Cut two 22 mm borders into the outer side of the swept blade.
    # The heel and extreme beam stay on the same registration stations.
    vertices=list(mesh.verts)
    for index,direction in [(0,1),(12,-1)]:
        for station in range(5,23):
            i=station*24+index
            edge=mesh.edges.get((vertices[i],vertices[i+direction]))
            _,point=bmesh.utils.edge_split(edge,vertices[i],min(.8,.022/edge.calc_length()))
            if station>5:
                face=next(f for f in point.link_faces if previous in f.verts)
                bmesh.utils.face_split(face,previous,point)
                border=next(f for f in point.link_faces if previous in f.verts and vertices[i] in f.verts)
                border.material_index=paints.index('ink')
            previous=point
    bmesh.ops.recalc_face_normals(mesh,faces=list(mesh.faces))
    return mesh,paints,web[2:4]


def install(model, world):
    mesh=model.made['body'].data
    skin=bmesh.new()
    skin.from_mesh(mesh)
    skin.transform(world)
    names=[m.name for m in mesh.materials]
    def slot(name):
        if name not in names:
            names.append(name)
            mesh.materials.append(model.mats[name])
        return names.index(name)

    def surface(key):
        return BVHTree.FromPolygons([v.co[:] for v in skin.verts],
                [[v.index for v in f.verts] for f in skin.faces if f.material_index==slot(key)])

    def append(part,keys):
        for side in [1,-1]:
            copy={v:skin.verts.new((side*v.co.x,v.co.y,v.co.z)) for v in part.verts}
            for f in part.faces:
                face=skin.faces.new([copy[v] for v in f.verts][::side])
                face.material_index=slot(keys[f.material_index])
                face.smooth=True
                for loop in face.loops:
                    for layer in skin.loops.layers.float_color.values():
                        loop[layer]=(.96,.96,.96,1.)
        part.free()

    # Seat the dorsal ferrule on the finished spine. Following the actual
    # roof removes the break at the leading edge of the old saddle.
    skin.verts.index_update()
    roof=surface('hull')
    def height(x,z):
        hit=roof.ray_cast((x,9,z),(0,-1,0))[0]
        return hit.y if hit else 4.92

    for side in [1,-1]:
        last=None
        for step in range(25):
            t=step/24
            z=-6.31+4.93*t
            spread=.36+.112*math.sin(math.pi*t)
            row=[]
            for x,dy in [(spread,-.035),(spread,.021),(spread-.02,.046),
                         (spread-.043,.050),(.177,.086),(.154,.106),(.13,.107),(.025,.098)]:
                row.append(skin.verts.new((side*x,height(x,z)+dy,z)))
            if last:
                for j,colour in enumerate(['ink','cream','cream','cream','cream','ink','ink']):
                    quad=(last[j],last[j+1],row[j+1],row[j])
                    f=skin.faces.new(quad[::side])
                    f.material_index=slot(colour)
                    f.smooth=True
                    for loop in f.loops:
                        for layer in skin.loops.layers.float_color.values():
                            loop[layer]=(1,1,1,1)
            last=row
        for j in range(6):
            z=-5.97+j*.83
            x=.31
            p=Vector((side*x,height(x,z)+.103,z))
            ring=[skin.verts.new(p+Vector((0,.046*math.cos(i*math.pi/4),.046*math.sin(i*math.pi/4))))
                  for i in range(8)]
            f=skin.faces.new(ring[::side])
            f.material_index=slot('ink')
            for loop in f.loops:
                for layer in skin.loops.layers.float_color.values():
                    loop[layer]=(1,1,1,1)

    import beak
    import measures as M
    lower, bevel, waist, shoulder, upper, back = M.STRIPE_SECTION
    # Two continuous 22 mm inking strips over the bevels. Share the
    # rails across paints so that the return cannot slip through the red.
    profile=[lower,(-.92,.64),(-.77,.81),waist,shoulder,(.80,.79),(.96,.65),upper,back]
    keys=['ink','ink','stripe_under','stripe_under','stripe','stripe','ink','ink','ink']
    band=beak.roll(bmesh.new(),profile)
    band.verts.index_update()
    mapping={v:skin.verts.new(v.co) for v in band.verts}
    for face in band.faces:
        f=skin.faces.new([mapping[v] for v in face.verts])
        segment={v.index%len(profile) for v in face.verts}
        key=keys[max(segment)] if len(segment)==2 else 'ink'
        f.material_index=slot(key)
        f.smooth=True
        for loop in f.loops:
            for layer in skin.loops.layers.float_color.values():
                loop[layer]=(1,1,1,1)
    band.free()
    import windscreen
    windscreen.inlay(skin,slot)
    skin.verts.index_update()
    shell=surface('belly')
    blade,keys,(top,bottom)=wing(shell)
    # Pick the fastener centres on the cream web itself. The round heads
    # are dark enough to read even against the shaded side of the collar.
    blade.normal_update()
    def at(i):
        return bottom[i].co.lerp(top[i].co,.51)

    for j in range(7):
        station=1+j*10/6
        left=int(station)
        p=at(left).lerp(at(left+1),station-left)
        n=(at(left+1)-at(left)).cross(bottom[left].co-top[left].co).normalized()
        if n.x<0:
            n=-n
        u=n.orthogonal().normalized()
        w=n.cross(u)
        head=bmesh.new()
        lip=[head.verts.new(p+n*.009+.05*(u*math.cos(i*math.pi/3)+w*math.sin(i*math.pi/3))) for i in range(6)]
        centre=head.verts.new(p+n*.032)
        for i in range(6):
            head.faces.new((lip[i-1],lip[i],centre))
        append(head,['dark'])
    append(blade,keys)
    print('BLADE total',sum(len(f.verts)-2 for f in skin.faces),flush=True)
    skin.transform(world.inverted())
    skin.to_mesh(mesh)
    skin.free()
    mesh.update()

