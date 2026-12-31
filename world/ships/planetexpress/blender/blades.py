"""Lower wings in the fitted hull's metre chart. Both forks share one saddle."""
import math
import bpy
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def wing(shell):
    # Cage sections run from the socket down to the crook, then aft.
    # Twelve edges divide into two octagons sharing a two-edge diameter.
    verts, faces, colours, seat = [], [], [], []

    def point(p, anchor=-1):
        seat.append(anchor)
        verts.append(p)
        return len(verts)-1

    # Mark intermediate longitudinal rows on gently changing spans.
    # The evaluated limit surface keeps its full section sampling there.
    spans=[]
    def join(a, b, colour='fin'):
        assert len(a)==len(b)
        spans.append((a,b))
        for i in range(len(a)):
            faces.append([a[i-1],a[i],b[i],b[i-1]])
            colours.append(colour)
        return b

    def section(x, y, fore, aft, radius, tilt=0, slope=0, anchor=-1):
        row=[]
        for i in range(12):
            a=math.pi*i/6
            w=math.sin(a)*radius
            z=(fore+aft)/2+(fore-aft)/2*math.cos(a)
            row.append(point((x+w*math.cos(tilt)+.16*slope*(z+3.05),
                              y+w*math.sin(tilt)+slope*(z+3.05),z),anchor))
        return row

    # In the first rows the span coordinate is distance along the
    # mounting ray from the actual shell. The strip and return are
    # material intervals on the loft, with one common rolled edge.
    row=None
    for grow,depth in [(.212,-.082),(.181,.067),(.032,.088),
                       (-.024,.17)]:
        new=section(2.34,2.475,-1.05+grow,-4.87-grow,.426+grow,.91,.083,depth)
        if row is not None:
            join(row,new,'cream' if grow>.01 else 'fin')
        row=new
    # Rounded leading edge, swept trailing edge, continuous washout.
    for station in [(2.861,2.043,-1.16,-4.728,.421,.61,.079),
                    (3.118,1.695,-1.184,-4.818,.339,.33,.055),
                    (3.413,1.406,-1.416,-4.664,.296,.12,.025),
                    (3.68,1.156,-1.64,-4.39,.292,.04,.0)]:
        row=join(row,section(*station))
    # Pull the last two corners back to form the smaller lobe.
    for i,z in [(4,-3.85),(5,-4.30),(6,-4.58),(7,-4.30),(8,-3.85)]:
        x,y,_=verts[row[i]]
        verts[row[i]]=(x,y,z)
    crotch=point((3.68,.978,-3.89))
    large=row[:5]+[crotch]+row[8:]
    small=row[4:9]+[crotch]

    def oval(x,y,z,height,width,angle,n):
        loop=[]
        for i in range(n):
            a=2*math.pi*i/n
            r=height*math.cos(a)
            loop.append(point((x+width*math.sin(a),y+r*math.sin(angle),z+r*math.cos(angle))))
        return loop

    # The lower loop runs from the nose edge round the outside to the
    # notch. The upper loop starts at the centre of the shared bridge.
    for station in [(3.797,.872,-2.97,1.19,.256,-.083),
                    (3.79,.544,-3.372,1.125,.225,-.186),
                    (3.692,.357,-4.15,.466,.195,-1.19),
                    (3.601,.201,-5.10,.195,.179,-1.51),

                    (3.506,.231,-6.89,.183,.168,-1.53)]:
        large=join(large,oval(*station,10))
    small=[crotch]+small[:-1]
    for station in [(3.69,1.117,-4.388,.222,.176,-1.04),
                    (3.73,1.054,-4.822,.165,.14,-1.39),
                    (3.765,.99,-5.108,.129,.129,-1.45)]:
        small=join(small,oval(*station,6))

    def cap(loop, stations):
        for paint,x,y,z,r in stations:
            loop=join(loop,oval(x,y,z,r,r,-math.pi/2,len(loop)),paint)
        pole=point((x,y,z-.018))
        for i in range(0,len(loop),2):
            faces.append([loop[i-1],loop[i],loop[(i+1)%len(loop)],pole])
            colours.append('stripe')

    cap(large,[('cream',3.492,.201,-7.018,.197),('cream',3.48,.181,-7.17,.179),
               ('stripe',3.45,.041,-7.697,.028)])
    cap(small,[('cream',3.78,.968,-5.17,.134),('cream',3.795,.942,-5.285,.128),
               ('stripe',3.833,.832,-5.65,.017)])

    # One Catmull-Clark step on the full cage, including both red ends.
    mesh=bpy.data.meshes.new('Blade control net')
    mesh.from_pydata(verts,[],faces)
    keys=['fin','cream','stripe']
    for key in keys:
        mesh.materials.append(bpy.data.materials[key])
    mesh.polygons.foreach_set('material_index',[keys.index(c) for c in colours])
    station=[0.]*len(verts)
    for i,(prev,loop) in enumerate(spans,1):
        for k in loop:
            station[k]=float(i)
    mesh.attributes.new('loft','FLOAT','POINT').data.foreach_set('value',station)
    mesh.attributes.new('seat','FLOAT','POINT').data.foreach_set('value',seat)
    obj=bpy.data.objects.new('Fork loft',mesh)
    bpy.context.scene.collection.objects.link(obj)
    mod=obj.modifiers.new('Fair blade','SUBSURF')
    mod.levels=1
    bpy.context.view_layer.update()
    bm=bmesh.new()
    bm.from_object(obj,bpy.context.evaluated_depsgraph_get())
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.meshes.remove(mesh)
    height=bm.verts.layers.float['seat']
    axis=Vector((1,-.84,0)).normalized()
    for v in bm.verts:
        depth=v[height]
        if depth>-.2:
            hit=shell.ray_cast(v.co+axis*3,-axis)[0]
            assert hit, v.co
            v.co=hit+axis*depth
    # Relax the unequal station spacing either side of the branch.
    for _ in range(7):
        edits={}
        for v in bm.verts:
            if v.co.y>.47 and v.co.y<1.9 and v.co.z>-4.78 and v[height]<-.35:
                others=[e.other_vert(v).co for e in v.link_edges]
                edits[v]=v.co.lerp(sum(others,Vector())/len(others),.29)
        for v,p in edits.items():
            v.co=p
    # Turn the heel through a continuous arc without a flat on the knee.
    for _ in range(3):
        changes={}
        for v in bm.verts:
            x,y,z=v.co
            if y<.95 and -5.42<z<-2.24:
                mean=sum((e.other_vert(v).co for e in v.link_edges),Vector())/len(v.link_edges)
                changes[v]=v.co.lerp(mean,.245)
        for v,p in changes.items():
            v.co=p
    # Ease the extremal tangent back to the breadth datum.
    high=max(v.co.x for v in bm.verts)
    for v in bm.verts:
        x,y,z=v.co
        w=min(1,max(0,(x-3)/.50))*min(1,y/.52)
        v.co.x+=(4.01965-high)*w*w*(3-2*w)
    # The heel must clear the deck ahead of the support rectangle.
    for v in bm.verts:
        x,y,z=v.co
        if z>-5.65:
            v.co.y=max(.24 if z>-4.59 else .023,y)
        elif z<-7.14:
            t=min(1,(-7.14-z)/.56)
            v.co.y=max(.004,y-.016*t)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    assert all(len(f.verts)==4 for f in bm.faces)
    level=bm.verts.layers.float['loft']
    for span in [15,18]:
        hoop=[e for e in bm.edges if all(abs(v[level]-span+.5)<.005 for v in e.verts)]
        if hoop and all(sum(e in hoop for e in v.link_edges)==2 for e in hoop for v in e.verts):
            bmesh.ops.dissolve_edges(bm,edges=hoop,use_verts=True)
    # Set precise contact vertices on the evaluated surface, after thinning.
    end=min(bm.verts,key=lambda v:v.co.z)
    end.co=Vector((3.45,.025,-7.70))
    contacts=[v for v in bm.verts if v.co.y<.14 and -7.56<v.co.z<-6.34]
    min(contacts,key=lambda v:v.co.y).co.y=0.
    max(bm.verts,key=lambda v:v.co.x).co.x=4.01965
    bm.verts.index_update()
    assert all(len(f.verts)==4 for f in bm.faces)
    chart=BVHTree.FromPolygons([v.co[:] for v in bm.verts],[[v.index for v in f.verts] for f in bm.faces])
    bm.faces.ensure_lookup_table()
    crossings=[(a,b) for a,b in chart.overlap(chart) if a<b and not set(bm.faces[a].verts).intersection(bm.faces[b].verts)]
    print('Non-adjacent intersections',len(crossings),flush=True)
    if crossings:
        print('Check saddle',[(tuple(bm.faces[a].calc_center_median()),tuple(bm.faces[b].calc_center_median())) for a,b in crossings[:4]],flush=True)
    assert not crossings, 'Folded loft'
    print('NET',len(bm.faces),sum(len(f.verts)!=4 for f in bm.faces))
    return bm,keys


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

    import beak
    import measures as M
    lower, bevel, waist, shoulder, upper, back = M.STRIPE_SECTION
    for key, profile in [('stripe',[waist,shoulder,upper,back,(0,-1.3)]),
                         ('stripe_under',[lower,bevel,waist,(-.5,-1.3)])]:
        band=beak.roll(bmesh.new(),profile)
        mapping={v:skin.verts.new(v.co) for v in band.verts}
        for face in band.faces:
            f=skin.faces.new([mapping[v] for v in face.verts])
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
    blade,keys=wing(shell)
    # Seat each flush rivet on the evaluated centre of a trim quad.
    blade.normal_update()
    outer=[f for f in blade.faces if f.material_index==1 and f.calc_center_median().y>1.88 and f.normal.dot(Vector((1,-.84,0)))>.4]
    for j in range(7):
        a=(j+.5)*math.pi/7
        z=-3+2*math.cos(a)
        pad=min(outer,key=lambda f:abs(f.calc_center_median().z-z)-.15*f.calc_center_median().y)
        p=pad.calc_center_median()
        n=pad.normal
        u=n.orthogonal().normalized()
        w=n.cross(u)
        head=bmesh.new()
        lip=[head.verts.new(p+n*.004+.042*(u*math.cos(i*math.pi/3)+w*math.sin(i*math.pi/3))) for i in range(6)]
        centre=head.verts.new(p+n*.019)
        for i in range(6):
            head.faces.new((lip[i-1],lip[i],centre))
        append(head,['rim'])
    append(blade,keys)
    print('BLADE total',sum(len(f.verts)-2 for f in skin.faces),flush=True)
    skin.transform(world.inverted())
    skin.to_mesh(mesh)
    skin.free()
    mesh.update()

