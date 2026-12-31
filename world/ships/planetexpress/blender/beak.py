"""Bow frames in metres. In this chart z is the final run, not the mould station."""
import numpy as np
from fairing import curve

# Longitudinal levels in the side drawing, with allowance for pitch in 05.
# The lower return passes the fixed sill and turns into the red lip.
PROFILE = [
    # run, half width, crown, stripe centre, keel
    (0.,3.04,5.85,3.692,1.50),
    (1.,3.044,5.81,3.666,1.456),
    (2.,3.012,5.775,3.632,1.40),
    (3.1,2.984,5.71,3.58,1.34),
    (4.3,2.938,5.65,3.54,1.225),
    (5.3,2.857,5.485,3.54,1.335),
    (6.3,2.708,5.245,3.51,1.76),
    (7.3,2.468,4.904,3.46,2.735),
    (8.3,2.155,4.489,3.40,3.035),
    (9.3,1.615,3.981,3.34,3.144),
    (9.94,.91,3.61,3.29,3.194),
    (10.26,0.,3.25,3.25,3.25),
]


def crown_drop(z):
    # Height correction at the centre of each mould frame, in metres.
    return curve(np.clip(z,.3,10.26), [
        (-1.,0.),(.3,0.),(1.7,.13),(3.2,.428),(4.4,.454),
        (5.5,.40),(6.5,.365),(7.5,.344),(8.4,.354),(9.3,.201),
        (9.9,.021),(10.26,0.)])


CABIN = np.asarray([
    # z, half beam, crown, waist, keel
    (3.10, 3.14, 6.14, 3.58, 1.16),
    (4.30, 3.06, 5.94, 3.54, 1.13),
    (5.30, 2.98, 5.73, 3.54, 1.31),
    (6.30, 2.80, 5.50, 3.51, 1.76),
    (7.30, 2.49, 5.26, 3.46, 2.735),
    (8.30, 2.22, 4.85, 3.40, 3.15),
    (9.30, 1.66, 4.22, 3.34, 3.171),
    (9.95, 0.79, 3.65, 3.29, 3.21),
    (10.26, 0.00, 3.25, 3.25, 3.25),
])

def seat(z):
    """Cabin chart for trim and glazing before remoulding the skin."""
    data = CABIN
    values = [curve(z, list(zip(data[:,0],column))) for column in data.T[1:]]
    # Put a finite radius on the width return without blunting the profile.
    # The last stations match the band by construction.
    u=np.maximum(10.26-z,0)
    radius=1.59*np.sqrt(u)
    t=sweep((z-9.34)/.91)
    values[0]+=t*(radius-values[0])
    values[1]-=crown_drop(z)
    # Plan taper drawn through the 46 and 50 rail turns.
    values[0]*=1-.052*sweep((z-4.32)/2.85)*(1-sweep((z-6.9)/1.8))
    return values


def lower_roof(points):
    """Keep all rigid fittings on the pre-fairing datum."""
    x,y,z=points.T
    run=np.clip(z,0,10.26)
    _,crown,rail,_=seat(run)
    depth=crown+crown_drop(run)-rail
    fraction=np.clip((y-rail)/np.maximum(depth,.05),0,1)
    side=sweep((abs(x)-1.48)/.37)*sweep((5.77-z)/1.06)
    mount=side*sweep((y-3.7)/.66)*(1-sweep((y-5.14)/.49))
    points[:,1]-=crown_drop(run)*fraction*(1-mount)


def frame(z):
    """Fair the crown and half-beam to a common vertical tangent."""
    data = np.array(PROFILE)
    run, beam, roof, rail, base = data.T
    def interpolate(h):
        return curve(z, list(zip(run,h)))
    # Arc length becomes proportional to the square root of the
    # remaining run near the cap. Fit both radii in that parameter to
    # keep the plan and the roof turning continuously through the tip.
    arc=np.sqrt(np.maximum(10.26-z,0.))
    knots=np.sqrt(10.26-run[::-1])
    def radius(column):
        return curve(arc, list(zip(knots,column[::-1])))
    return radius(beam),radius(roof),interpolate(rail),interpolate(base)


def sweep(t):
    """Smooth splice, with zero first and second derivatives at both ends."""
    t = np.clip(t,0,1)
    return t*t*t*(10+t*(-15+6*t))


def station(rows):
    # Carry the section spacing right through the old cap station.
    # Close up the last few rings so the end fan meets the lip inside
    # its return. Both the shell and the visor clearance use this chart.
    run=rows - .94*sweep((rows-6.0)/5.2)
    return run+.62*(10.26-run)*sweep((run-9.26)/1.)


def replace(rows, angles, fitted):
    z = station(rows)
    # The bilinear chart is also the jig for the cabin rings and
    # muzzle saddle. Only shell vertices take the exact loft in fair().
    width, top, rail, keel = seat(z)
    top+=crown_drop(z)
    co = np.maximum(0,np.cos(angles))
    sn = np.sin(angles)
    section = fitted.copy()
    section[:,:,0] = width[:,None]*co
    depth = np.where(sn>0,(top-rail)[:,None],(rail-keel)[:,None])
    section[:,:,1] = rail[:,None] + depth*sn
    section[:,:,2] = z[:,None]
    w = sweep((rows-4.12)/2.58)[:,None]
    fitted += w[:,:,None]*(section-fitted)
    fitted[-1] = (0.,PROFILE[-1][3],10.26)


def underside(x, z):
    """Height on the same half-section for the ring points and both slot edges.
    The chine blends into an ellipse before reaching the rubber bumper.
    """
    width, _, waist, base = frame(z)
    t = np.clip(abs(x)/np.maximum(width,1.e-7),0.,1.)
    exponent=2.+.21*(1.-sweep((z-4.6)/2.3))
    return waist-(waist-base)*(1.-t**exponent)**(1./exponent)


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
    blend = sweep((rows-.25)/2.65)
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
        rounding=float(sweep((z-9.97)/.29))
        row=[]
        for h,d in section:
            p=Vector((x,y+h*.143*(1-.09*rounding),z))+normal*(d*.094*fade)
            if z>9.86:
                # Tilt the upper land into the shell before the final
                # ink stroke so it meets the tangent of the green cap.
                turn=float(sweep((z-9.86)/.4))
                p.y-=turn*max(0.,h-.20)*.031
                p.z-=turn*max(0.,h-.18)**2*.118
            if z>10.18:
                # Roll both ink edges towards a semicircular leading
                # face. Keep the maximum reach on the middle red land.
                p.z=min(p.z,10.34888-.21*max(0.,abs(h)-.54)**2)
            row.append(bm.verts.new(p))
        loops.append(row)
    for a,b in zip(loops,loops[1:]):
        for j in range(len(a)):
            bm.faces.new((a[j-1],a[j],b[j],b[j-1]))
    bm.faces.new(loops[0])
    bm.faces.new(loops[-1])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    return bm
