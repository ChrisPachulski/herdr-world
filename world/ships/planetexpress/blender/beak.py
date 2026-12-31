"""Bow frames in metres. In this chart z is the final run, not the mould station."""
import numpy as np
from fairing import curve

# Longitudinal levels in the side drawing, with allowance for pitch in 05.
# The lower return passes the fixed sill and turns into the red lip.
PROFILE = [
    # z, half beam, crown, waist, keel
    (3.10, 3.14, 6.14, 3.58, 1.34),
    (4.30, 3.06, 6.04, 3.54, 1.32),
    (5.30, 2.98, 5.93, 3.54, 1.37),
    (6.30, 2.80, 5.65, 3.51, 1.58),
    (7.30, 2.50, 5.28, 3.46, 2.29),
    (8.30, 2.22, 4.78, 3.40, 2.82),
    (9.30, 1.66, 4.22, 3.34, 3.13),
    (9.95, 0.79, 3.65, 3.29, 3.18),
    (10.26, 0.00, 3.25, 3.25, 3.25),
]


def frame(z):
    data = np.array(PROFILE)
    values = [curve(z, list(zip(data[:,0],column))) for column in data.T[1:]]
    # Put a finite radius on the width return without blunting the profile.
    # The last stations match the band by construction.
    u=np.maximum(10.26-z,0)
    radius=1.59*np.sqrt(u)
    t=sweep((z-9.34)/.91)
    values[0]+=t*(radius-values[0])
    return values


def sweep(t):
    """Smooth splice, with zero first and second derivatives at both ends."""
    t = np.clip(t,0,1)
    return t*t*t*(10+t*(-15+6*t))


def station(rows):
    # Carry the section spacing right through the old cap station.
    return rows - .94*sweep((rows-6.0)/5.2)


def replace(rows, angles, fitted):
    z = station(rows)
    width, top, rail, keel = frame(z)
    co = np.maximum(0,np.cos(angles))
    sn = np.sin(angles)
    section = fitted.copy()
    section[:,:,0] = width[:,None]*co
    depth = np.where(sn>0,(top-rail)[:,None],(rail-keel)[:,None])
    section[:,:,1] = rail[:,None] + depth*sn
    section[:,:,2] = z[:,None]
    # Keep the well's vertical sides and the existing tread clearance.
    w = sweep((rows-5.25)/1.46)[:,None]
    # Lock the head of the slot. Its side returns follow the new keel.
    jamb = 1-sweep((np.abs(fitted[:,:,0])-.69)/.34)
    lock = (angles[None,:]<-.58)*jamb*(1-sweep((rows[:,None]-5.32)/.66))
    w = w*(1-lock)
    fitted += w[:,:,None]*(section-fitted)
    fitted[-1] = (0.,PROFILE[-1][3],10.26)


def rail():
    """Plan tangent guides the bumper's outward offset, including the turn at the point."""
    import measures as M
    from sections import loft
    # The run closes on the centre plane, with one short eased return.
    rows = np.r_[M.ZT-.15,M.ZT-.075,np.linspace(M.ZT,4.2,25),
                 np.linspace(4.3,10.9,48),11.,11.07,11.13,11.155,11.175,11.187,11.195,11.2]
    pts = loft(np.array([M.skin(max(t,M.ZT),0) for t in rows]))
    pts[:2,2] += [-.15,-.075]
    run = station(rows)
    width, _, height, _ = frame(run)
    blend = sweep((rows-4.15)/2.55)
    pts += blend[:,None]*(np.column_stack([width,height,run])-pts)
    pts[-1]=(0,PROFILE[-1][3],10.26)
    return pts


def roll(bm, section):
    from mathutils import Vector
    import bmesh
    spine=rail()
    mirror=spine[-2::-1]*[-1,1,1]
    path=np.vstack((spine,mirror))
    loops=[]
    for i,(x,y,z) in enumerate(path):
        dx,_,dz=path[min(i+1,len(path)-1)]-path[max(0,i-1)]
        normal=Vector((dz,0,-dx)).normalized()
        fade=.31+.69*np.clip((z+6.4)/.65,0,1)
        # Maintain full height until the final rounding under the ink.
        rounding=float(sweep((z-10.17)/.09))
        row=[]
        for h,d in section:
            p=Vector((x,y+h*.143*(1-.26*rounding),z))+normal*(d*.094*fade)
            if z>10.18:
                p.z=min(p.z,10.34888)
            row.append(bm.verts.new(p))
        loops.append(row)
    for a,b in zip(loops,loops[1:]):
        for j in range(len(a)):
            bm.faces.new((a[j-1],a[j],b[j],b[j-1]))
    bm.faces.new(loops[0])
    bm.faces.new(loops[-1])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    return bm

