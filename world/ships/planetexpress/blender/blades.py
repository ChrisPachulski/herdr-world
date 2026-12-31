"""Lower wings in the fitted hull's metre chart. One swept paddle per side."""
import math
import bpy
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def wing(shell):
    """A swept web with a rolled heel. The chord turns into the boom."""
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
            x=2.82-.09*t-.014*t*t+.48*w+.025*max(t,0)**2
            y=2.668+.003*t-.048*t*t-.008*max(t,0)**3+.35*w
            p=Vector((x,y,t-2.768+.188*max(0,t/reach)**2))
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

    row=saddle(2.43,.688,None)
    web=[]
    for colour,reach,depth,offset in [
            ('neck',2.43,.688,-.056),
            ('ink',2.411,.67,-.042),
            ('cream',2.405,.651,-.013),
            ('cream',2.25,.288,.163),
            ('ink',2.227,.262,.171)]:
        row=bridge(row,saddle(reach,depth,offset),colour)
        web.append(row)

    # Chords at the lip, shoulder and bend. Change the angle gradually
    # so the leading edge runs uninterrupted from the saddle to the heel.
    for x,y,fore,aft,radius,bank in [
        (2.94,2.23,-.292,-5.035,.39,.58),
        (3.05,2.125,-.248,-4.98,.37,.46),
        (3.16,1.97,-.342,-4.88,.346,.36),
        (3.26,1.79,-.52,-4.74,.32,.24),
        (3.35,1.60,-.662,-4.60,.304,.15),
        (3.42,1.41,-.806,-4.44,.285,.08),
        (3.50,1.25,-.931,-4.29,.265,.04),
        (3.55,1.10,-1.04,-4.199,.248,0)]:
        row=bridge(row,ring(x,y,(fore+aft)/2,(fore-aft)/2,radius,.01,bank),'fin')
    # Each tilted section spans the leading edge and the return inside
    # the notch. Keep the lower silhouette almost straight past the heel.
    for x,fore,low,aft,high,w in [
        (3.585,-1.15,.98,-4.218,1.01,.239),
        (3.594,-1.24,.86,-4.185,.926,.231),
        (3.59,-1.35,.73,-4.315,.874,.219),
        (3.54,-1.495,.542,-4.59,.84,.20),
        (3.52,-1.71,.415,-5.25,.75,.195),
        (3.50,-2.05,.333,-6.03,.672,.178),
        (3.53,-2.57,.329,-6.8,.647,.162),
        (3.61,-4.11,.297,-6.87,.632,.14),
        (3.65,-6.80,.277,-6.9,.659,.146)]:
        pitch=math.atan2(low-high,fore-aft)
        span=math.hypot(fore-aft,high-low)/2
        row=bridge(row,ring(x,(low+high)/2,(fore+aft)/2,span,w,pitch),'fin')
    for colour,y,z,r in [('ink',.594,-6.90,.19),
                         ('cream',.59,-6.94,.196),
                         ('cream',.564,-7.136,.184),
                         ('ink',.56,-7.158,.18),
                         ('stripe',.55,-7.17,.148),
                         ('stripe',.502,-7.36,.099),
                         ('stripe',.462,-7.48,.052)]:
        row=bridge(row,ring(3.65,y-.090,z,r,r,-math.pi/2),colour)
    end=mesh.verts.new((3.65,.346,-7.515))
    for i in range(len(row)):
        mesh.faces.new((row[i-1],row[i],end)).material_index=2

    # Ease the section transitions without rounding off the ferrule.
    belt=list(mesh.verts)[7*24:22*24]
    for _ in range(2):
        bmesh.ops.smooth_vert(mesh,verts=belt,factor=.26,use_axis_x=True,
                              use_axis_y=True,use_axis_z=True)
    # Lift the long low return above the pad. The notch opens
    # tangentially at the cheek, then tapers into a single ferrule.
    for v in list(mesh.verts)[6*24:23*24]:
        x,y,z=v.co
        weight=min(1,max(0,(1.28-y)/.51))
        v.co.y+=weight*(.013+.147*math.exp(-((z+3.14)/1.19)**2))
    beam=max(v.co.x for v in mesh.verts)
    for v in mesh.verts:
        v.co.x+=max(0,(v.co.x-3.73)/(beam-3.73))*(4.01965-beam)
    # Cut two 29 mm borders into the outer side of the swept blade.
    # The heel and extreme beam stay on the same registration stations.
    vertices=list(mesh.verts)
    for index,direction in [(0,1),(12,-1)]:
        for station in range(5,24):
            i=station*24+index
            edge=mesh.edges.get((vertices[i],vertices[i+direction]))
            _,point=bmesh.utils.edge_split(edge,vertices[i],min(.8,.029/edge.calc_length()))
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

    def append(part,keys,sides=(1,-1)):
        for side in sides:
            copy={v:skin.verts.new((side*v.co.x,v.co.y,v.co.z)) for v in part.verts}
            for f in part.faces:
                face=skin.faces.new([copy[v] for v in f.verts][::side])
                face.material_index=slot(keys[f.material_index])
                face.smooth=True
                for loop in face.loops:
                    for layer in skin.loops.layers.float_color.values():
                        loop[layer]=(.96,.96,.96,1.)
        part.free()

    # Install rigid turned parts after fitting the roof. A section warp
    # on a stepped bearing can bury the barrel or shear the glass.
    import fittings
    for paint,shape in fittings.turret():
        shape.normal_update()
        append(shape,[paint],(1,))

    # Seat the dorsal ferrule on the finished spine. Following the actual
    # roof removes the break at the leading edge of the old saddle.
    skin.verts.index_update()
    roof=surface('hull')
    # The cabin portholes are turned on the finished shoulder.
    for paint,shape in fittings.cabin_ports(roof):
        shape.normal_update()
        append(shape,[paint])
    def height(x,z):
        hit=roof.ray_cast((x,9,z),(0,-1,0))[0]
        return hit.y if hit else 4.92

    for side in [1,-1]:
        last=None
        for step in range(25):
            t=step/24
            z=-6.39+5.01*t
            # Ease the forward cap into the roof with zero terminal slope.
            u=min(1.,(1.-t)*6.0)
            fade=u*u*(3-2*u)
            spread=(.495+.098*math.sin(math.pi*t))*(.57+.43*fade)
            row=[]
            for x,dy in [(spread,-.035),(spread,.021),(spread-.02,.046),
                         (spread-.043,.050),(.177,.086),(.154,.098),(.13,.113),(.0,.144)]:
                row.append(skin.verts.new((side*x,height(x,z)+dy*fade-.036*(1-fade),z)))
            if last:
                for j,colour in enumerate(['ink','cream','cream','cream','cream','cream','cream']):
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
    # Two continuous 29 mm inking strips over the bevels. Share the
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
    # The cheek turns inwards below the sill. A common deformation of
    # the rubber, ink and paint leaves the longitudinal profile alone.
    for vertex in skin.verts:
        x,y,z=vertex.co
        if z>5.75 and y<4.06:
            blend=beak.sweep((z-5.75)/2.18)*(1-beak.sweep((z-8.44)/1.72))
            sill=1-beak.sweep((y-3.55)/.51)
            vertex.co.x*=1-.044*blend*sill
    skin.transform(world.inverted())
    skin.to_mesh(mesh)
    skin.free()
    mesh.update()
