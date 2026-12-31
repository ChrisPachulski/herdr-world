"""Cut a six-light ribbon in the upper nose's existing section grid."""
import bmesh
from mathutils import Vector


def inlay(bm, slot):
    hull=slot('hull')
    frame=slot('visor_frame')
    glass=slot('visor_glass')
    wall=slot('visor_wall')
    bm.normal_update()
    patch={f for f in bm.faces if f.material_index==hull and
           any(6.23 < v.co.z < 9.44 and v.co.y>3.68 and abs(v.co.x)<2.12 and
               v.co.z<=9.43-1.4*max(0,abs(v.co.x)-.87) for v in f.verts)}

    def cut(faces,origin,axis):
        edges={e for f in faces for e in f.edges}
        verts={v for e in edges for v in e.verts}
        result=bmesh.ops.bisect_plane(bm,geom=list(faces)+list(edges)+list(verts),
                                      plane_co=origin,plane_no=axis,dist=.00035)
        faces.update(f for f in result['geom'] if isinstance(f,bmesh.types.BMFace))

    # Fold the chart back at each mullion. The forward rail sweeps
    # farther aft than the brow, shortening both quarter lights.
    for x in [-1.91,1.91]:
        cut(patch,(x,0,0),(1,0,0))
    patch={f for f in patch if abs(f.calc_center_median().x)<1.91}
    for x in [-.87,.87]:
        cut(patch,(x,0,0),(1,0,0))

    def outline(x):
        turn=max(0,abs(x)-.87)
        return 7.68-.87*turn,9.24-1.4*turn

    def horizontal(faces,inset):
        for sign in [-1,0,1]:
            strip={f for f in faces if f.is_valid and
                   (0 if abs(f.calc_center_median().x)<.87 else (1 if f.calc_center_median().x>0 else -1))==sign}
            for z,slope in [(7.68+inset,.87),(9.24-inset,1.4)]:
                cut(strip,(sign*.87,0,z),(sign*slope,0,1))
            faces.update(strip)
        return {f for f in faces if f.is_valid and
                outline(f.calc_center_median().x)[0]+inset < f.calc_center_median().z <
                outline(f.calc_center_median().x)[1]-inset}

    def corners(faces,half,inset):
        for side in (-1,1):
            shoulder={f for f in faces if side*f.calc_center_median().x>.87}
            for i,slant in enumerate((.87,1.4)):
                z=outline(half)[i]+(1-2*i)*inset
                axis=(side*(slant+(2*i-1)*1.2),0,1)
                cut(shoulder,(side*half,0,z+(1-2*i)*.067),axis)
            faces.update(shoulder)
        def inside(p):
            x=abs(p.x)
            a,b=outline(half)
            return x<half-.14 or (a+inset+.067+(x-half)*.33<p.z<
                                    b-inset-.067-(x-half)*2.60)
        return {f for f in faces if inside(f.calc_center_median())}

    strip=corners(horizontal(patch,0),1.91,0)
    for f in strip:
        f.material_index=frame
    for x in [-1.835,-1.51,-1.44,-.901,-.839,-.035,.035,.839,.901,1.44,1.51,1.835]:
        cut(strip,(x,0,0),(1,0,0))
    panes={f for f in strip if abs(f.calc_center_median().x)<1.835
           and abs(f.calc_center_median().x)>.035
           and abs(abs(f.calc_center_median().x)-1.475)>.035
           and abs(abs(f.calc_center_median().x)-.87)>.031}
    panes=corners(horizontal(panes,.078),1.835,.078)
    # Select the glazing patch containing each optical centre. Tiny
    # disconnected corner cuts belong to the surrounding green frame.
    lights=set()
    for x in (-1.69,-1.18,-.43,.43,1.18,1.69):
        seed=min(panes,key=lambda f:(f.calc_center_median().x-x)**2+
                 (f.calc_center_median().z-sum(outline(x))/2)**2)
        todo=[seed]
        while todo:
            f=todo.pop()
            if f in lights:
                continue
            lights.add(f)
            todo.extend(g for e in f.edges for g in e.link_faces if g in panes and g not in lights)
    panes=lights
    # Duplicate just the inner loop. Its 15 mm return faces into the
    # glazing. Every green face retains its unmodified shell elevation.
    bm.normal_update()
    rim=[(loop.vert,loop.link_loop_next.vert) for f in panes for loop in f.loops
         if any(g not in panes for g in loop.edge.link_faces)]
    lower={}
    for f in panes:
        for v in f.verts:
            if v not in lower:
                lower[v]=bm.verts.new(v.co-.015*v.normal)
    def fill(verts,key,smooth):
        face=bm.faces.new(verts)
        face.material_index=key
        face.smooth=smooth
        for loop in face.loops:
            for layer in bm.loops.layers.float_color.values():
                loop[layer]=(.99,.99,.99,1.)
    for f in panes:
        fill([lower[v] for v in f.verts],glass,True)
    for a,b in rim:
        fill((a,b,lower[b],lower[a]),wall,False)
    bmesh.ops.delete(bm,geom=list(panes),context='FACES')
    # A pane is one continuous patch, so the runtime can assign its
    # reflection strip by connected component.
    bm.normal_update()
    islands={f for f in bm.faces if f.material_index==glass}
    count=0
    while islands:
        todo=[islands.pop()]
        count+=1
        while todo:
            f=todo.pop()
            for e in f.edges:
                for g in e.link_faces:
                    if g in islands:
                        islands.remove(g)
                        todo.append(g)
    assert count==6, count
    print('Visor boundary',len(rim),'pane faces',len(panes),flush=True)

