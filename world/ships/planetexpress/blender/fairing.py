"""Fair the lower shell in the section chart used to lay out its fittings."""
import math
import numpy as np


def curve(z, controls):
    """Natural cubic through the keel heights. Continuous slopes and curvatures."""
    t, h = np.array(controls).T
    lengths = np.diff(t)
    system = np.diag(2*(lengths[:-1]+lengths[1:]))
    system += np.diag(lengths[1:-1], 1) + np.diag(lengths[1:-1], -1)
    second = np.r_[0, np.linalg.solve(system, 6*np.diff(np.diff(h)/lengths)), 0]
    i = np.clip(np.searchsorted(t,z)-1,0,len(lengths)-1)
    u = (z-t[i])/lengths[i]
    v = 1-u
    return (v*h[i]+u*h[i+1] + lengths[i]**2/6 *
            ((v**3-v)*second[i]+(u**3-u)*second[i+1]))


def fair(mesh, points, moved):
    """Use the stripe as sheer. Replace radial offsets with elliptical frames.
    Transfer the bay, bolts and slot returns using their rest-surface offsets.
    """
    import measures as M
    from sections import loft

    materials = {'hull','belly','bay','dark','bronze','ink','rim','seam','cream','fin','metal'}
    use = np.zeros(len(points), bool)
    for face in mesh.polygons:
        if mesh.materials[face.material_index].name in materials:
            use[list(face.vertices)] = True
    x,y,z = points.T
    use &= (z >= -6.001) & (z <= 11.2001) & (y > .59) & (y < 6.31)
    ids = np.flatnonzero(use)
    if not len(ids):
        return
    # Original surface coordinates of the fasteners, landing collars and bay.
    # Include the actual mesh rows in the chart to avoid interpolation drift.
    rows = np.unique(np.r_[M.ring_zs(44),np.linspace(-6,11.2,141)])
    angles = np.linspace(-math.pi/2,math.pi/2,65)
    original = np.array([[M.skin(t,a) for a in angles] for t in rows])
    fitted = loft(original.reshape(-1,3)).reshape(original.shape)
    beam,waist,run = fitted[:,32].T
    # Taper monotonically into the foremost stripe station.
    run = np.where(rows>7.3,np.interp(rows,[7.3,8.,9.,9.6,10.,10.5,11.,11.2],
                                    [7.38,7.96,8.95,9.58,9.87,10.09,10.23,10.26]),run)
    keel = curve(run, [
        (-6.42,2.98),(-5.75,2.52),(-5,2.04),(-3.5,1.68),(-1,1.54),
        (1.5,1.43),(3.5,1.33),(4.7,1.34),(5.3,1.40),(6.1,1.64),
        (7.1,2.03),(8.3,2.48),(9.2,2.78),(9.9,2.95),(10.26,3.14)])
    c,s = np.cos(angles),np.sin(angles)
    ellipse = fitted.copy()
    # A slightly fuller turn at the chine (Lamé exponent 2.24).
    ellipse[:,:,0] = beam[:,None]*c**(2/2.24)
    ellipse[:,:,1] = waist[:,None]+(waist-keel)[:,None]*s
    ellipse[:,:,2] = run[:,None]
    ellipse[:,:33,1] = waist[:,None]-(waist-keel)[:,None]*abs(s[:33])**(2/2.24)
    # Carry the shoulder vertically across the rail then return tangentially
    # to the existing band of portholes and cockpit moulding.
    upper = angles>0
    blend = np.clip(angles/.61,0,1)
    blend = blend**2*(3-2*blend)
    ellipse[:,upper] = ((1-blend[upper,None])*ellipse[:,upper] +
                        blend[upper,None]*fitted[:,upper])
    # Run the nose to a common pole, drawing in the keel as the beam vanishes.
    nose = np.clip((rows-10.3)/.9,0,1)
    ellipse[:, :33,1] -= ((keel-waist)*nose**3)[:,None]*abs(s[:33])**(2/2.24)
    # Diffuse the rapid changes of curvature over the crown. Keep the
    # registration surfaces for the door and port row above the shoulder.
    crown = ellipse[:,32:].copy()
    for _ in range(9):
        left = np.pad(crown,((0,0),(1,1),(0,0)),mode='reflect')
        crown[:,:,:2] = (.5*left[:,1:-1,:2]+.25*(left[:,:-2,:2]+left[:,2:,:2]))
        crown[:,-1,0] = 0
    strength = np.clip((angles[32:]-.48)/.7,0,1)[None,:,None]
    ellipse[:,32:] += strength*(crown-ellipse[:,32:])
    # A short longitudinal filter runs out before the mounting flanges.
    # Blend the two forwardmost frames into the same tangent at the nose.
    for _ in range(7):
        low,mid,high=ellipse[:-2],ellipse[1:-1],ellipse[2:]
        gap = np.diff(rows)
        proportion = (gap[:-1]/(gap[:-1]+gap[1:]))[:,None,None]
        average = low+(high-low)*proportion
        rate = np.clip((rows[1:-1]-5.6)/2,0,1)
        rate = np.maximum(rate[:,None],.66*np.clip((angles[None,:]-.53)/.85,0,1))
        rate *= np.clip((rows[1:-1,None]+5.75)/2.4,0,1)
        mid[:,:,:2] += (.39*rate[:,:,None])*(average-mid)[:,:,:2]
    ellipse[:,32] = fitted[:,32]
    ellipse[-1] = fitted[-1]
    import beak
    beak.replace(rows, angles, ellipse)
    # Bilinear lookup in the original section chart. A trim vertex keeps
    # its small normal offset from the frame underneath it.
    q = points[ids].copy()
    q[:,0] = abs(q[:,0])
    # The rest envelope has already pulled the last 1.6 m aft.
    # Invert that monotone map before interpolating in station space.
    chart = original[:,32,2]
    j = np.clip(np.searchsorted(chart,q[:,2])-1,0,len(rows)-2)
    u = ((q[:,2]-chart[j])/np.maximum(chart[j+1]-chart[j],1e-8))[:,None]
    def row(grid):
        return grid[j]*(1-u[:,:,None])+grid[j+1]*u[:,:,None]
    source = row(original)
    theta = np.arctan2(source[:,:,1]-source[:,32:33,1],source[:,:,0])
    a = np.arctan2(q[:,1]-source[:,32,1],q[:,0])
    k = np.clip((theta<a[:,None]).sum(1)-1,0,len(angles)-2)
    ix = np.arange(len(ids))
    f = np.clip((a-theta[ix,k])/np.maximum(theta[ix,k+1]-theta[ix,k],1e-8),0,1)
    def lookup(grid):
        return grid[ix,k]*(1-f[:,None])+grid[ix,k+1]*f[:,None]
    gap = np.linalg.norm(q-lookup(source),axis=1)
    weight = np.clip((.24-gap)/.15,0,1)
    delta = lookup(row(ellipse-fitted))
    delta[:,0] *= np.sign(x[ids])
    moved[ids] += (weight*weight*(3-2*weight))[:,None]*delta


    # Write the loft samples directly. Keep the cutter intersections in
    # the interpolated chart above. Inner webs end at the same rail.
    import body
    from mathutils.kdtree import KDTree
    grid = M.ring_zs(body.ROWS)
    index = KDTree(len(grid)*(body.SPANS+2)*2)
    targets=[]
    for t in grid:
        if t < .18:
            continue
        at=np.searchsorted(rows,t)
        run=beak.station(np.array([t]))
        beam,top,edge,keel=beak.frame(run)
        for sign in (-1,1):
            for k in range(body.SPANS+1):
                angle=(0 if sign==1 else math.pi)+math.pi*k/body.SPANS
                rest=M.skin(t,angle)
                fraction=min(k,body.SPANS-k)/body.SPANS
                arc=32+sign*fraction*64
                lo=int(arc)
                hi=min(lo+1,64)
                target=ellipse[at,lo]*(1-arc+lo)+ellipse[at,hi]*(arc-lo)
                target[0]=math.copysign(abs(target[0]),rest[0])
                # The two halves share one equator. Fade into the aft
                # mould behind the turret, before reaching the side hatch.
                trigonometric = np.array([beam[0]*math.cos(angle),
                    edge[0]+(top[0]-edge[0] if sign>0 else edge[0]-keel[0])*math.sin(angle),
                    run[0]])
                if sign > 0 and t < 6.6:
                    # Contract one continuous shoulder arc to the four
                    # aperture seats. Its derivative vanishes at the crown.
                    inset=curve(run,[(0.,.063),(1.,.066),(2.1,.024),
                        (3.2,-.022),(4.3,-.067),(5.4,-.035),(6.6,.0)])[0]
                    depth=trigonometric[1]-edge[0]
                    trigonometric[1]-=inset*depth*math.cos(angle)**2
                if sign < 0 and t < 6.9:
                    power=2./(2.+.21*(1.-beak.sweep((run[0]-4.6)/2.3)))
                    trigonometric[0]=beam[0]*math.copysign(abs(math.cos(angle))**power,math.cos(angle))
                    trigonometric[1]=edge[0]-(edge[0]-keel[0])*abs(math.sin(angle))**power
                mix=beak.sweep((t-.20)/1.65)
                target+=mix*(trigonometric-target)
                index.insert(rest,len(targets))
                targets.append(target)
            right=np.array(M.skin(t,0.))
            mid=right.copy()
            mid[0]=0
            mid[1]+=sign*body.LIP_RAISE*min(1.,2*right[0])
            level=ellipse[at,32,1]+sign*min(.04,ellipse[at,32,0]*.05)
            index.insert(mid,len(targets))
            targets.append([0.,level,ellipse[at,32,2]])
    index.balance()
    # Sample both arcs without height gating. The old mould is taller
    # than the new crown immediately in front of the turret.
    shell=np.unique([v for face in mesh.polygons
                     if mesh.materials[face.material_index].name in ('hull','belly')
                     for v in face.vertices]).astype(int)
    for i in shell[z[shell]>.18]:
        _,which,distance=index.find(points[i])
        if distance<.0003:
            moved[i]=targets[which]


    # The boolean also produces a return on each side of the stair
    # cut. Project those intersection points onto the lower half frames.
    low=np.unique([v for face in mesh.polygons if mesh.materials[face.material_index].name=='belly'
                   for v in face.vertices]).astype(int)
    from measures import WELL
    region=low[(z[low]>3.1)&(y[low]<3.75)]
    run=beak.station(z[region])
    outer=beak.underside(moved[region,0],run)
    # Use the intersection with the actual Boolean, including the two
    # triangles between each section and the cut, on the same metre chart.
    cut=(abs(x[region])<WELL['half']+.004)&(z[region]>=5.295)&(z[region]<8.36)
    depth=beak.sweep((3.49-y[region])/.57)
    weight=beak.sweep((z[region]-3.1)/1.85)*depth
    moved[region,1]+=weight*(outer-moved[region,1])
    moved[region[cut],2]=run[cut]
    # The original cutter widens into the taper. Keep a constant inner
    # clearance and fair the first free longitude past the cut.
    moved[region[cut],0]=x[region[cut]]
    moved[region[cut],1]+=weight[cut]*(beak.underside(x[region[cut]],run[cut])-outer[cut])


def skin_normals(mesh):
    """Average the tangent planes over the shell only. Keep the cut returns sharp.

    At Boolean cuts, an area-weighted average leans toward long diagonals.
    Accumulate the corner normals by section adjacency, leaving the holes,
    painted stripe and detached trim out of the stencil.
    """
    mesh.update()
    normals = np.array([tuple(n.vector) for n in mesh.corner_normals])
    vertices = np.array([loop.vertex_index for loop in mesh.loops])
    spans = [list(face.loop_indices) for face in mesh.polygons
             if mesh.materials[face.material_index].name in ('hull','belly')
             and face.area > .004]
    if not spans:
        return
    loops = np.concatenate(spans)
    following = np.concatenate([span[1:]+span[:1] for span in spans])
    left, right = vertices[loops],vertices[following]
    # A crease is a panel edge or coaming. Don't blur across it.
    vectors = np.zeros((len(mesh.vertices),3))
    np.add.at(vectors,left,normals[loops])

    def unit(v):
        return v/np.maximum(np.linalg.norm(v,axis=1,keepdims=True),1e-9)

    vectors = unit(vectors)
    permitted = (vectors[left]*vectors[right]).sum(1)>.88
    a,b = left[permitted],right[permitted]
    count = np.bincount(np.r_[a,b],minlength=len(vectors))
    for _ in range(2):
        smoothed = np.zeros_like(vectors)
        np.add.at(smoothed,a,vectors[b])
        np.add.at(smoothed,b,vectors[a])
        vectors = unit(vectors*count[:,None]+smoothed)
    good = (normals[loops]*vectors[left]).sum(1)>.93
    normals[loops[good]] = vectors[left[good]]
    mesh.normals_split_custom_set(normals.tolist())
