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
    use &= (z >= -6.001) & (z < 11.1999) & (y > .59) & (y < 6.31)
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
    # Bilinear lookup in the original section chart. A trim vertex keeps
    # its small normal offset from the frame underneath it.
    q = points[ids].copy()
    q[:,0] = abs(q[:,0])
    j = np.clip(np.searchsorted(rows,q[:,2])-1,0,len(rows)-2)
    u = ((q[:,2]-rows[j])/(rows[j+1]-rows[j]))[:,None]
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

