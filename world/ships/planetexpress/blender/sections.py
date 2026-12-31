"""Symmetric section changes in game coordinates, applied to shell and attached trim together."""
import numpy as np

def stations(p):
    x, y, z = p.T

    def ease(t):
        t=np.clip(t,0,1)
        return t*t*(3-2*t)
    # Blend into the fixed contact patches and allow both sides to move equally.
    active=ease((y-.38)/1.12)
    upper=ease((y-3.25)/1.4)
    lower=1-upper
    nose=ease((z-5)/5)
    mid=ease((z+6.5)/2)
    keel=ease((3.92-y)/1.85)
    aft=ease((-z-5.8)/1.3)*(1-ease((y-5.56)/.72))
    dorsal=ease((y-5.58)/1.05)*ease((-z-1)/2)
    wing=ease((abs(x)-1.52)/1.5)*ease((-z-.8)/1.1)*ease((3.8-y)/1.55)
    free=1-wing
    width=active*x/3*free
    # Distinct controls for the swept contact fins and the nose return.

    # Station offsets in metres. Move the shell and all its paired trim in
    # the same field so the glazing, bumper, panel rims and fasteners stay seated.
    across, rise, run = np.zeros_like(p.T)

    # Beam at the waist, shoulder and bow
    across -= 0.235000 * (width)
    across += 0.203617 * (width * nose)
    across -= 0.289998 * (width * ease((2 - z) / 7))
    rise += 0.285000 * (keel * active * free * (1 - 0.6 * nose))
    rise += 0.075209 * (keel * active * nose)
    rise -= 0.105487 * (mid * active * upper * (1 - nose))
    rise -= 0.479177 * (upper * nose)
    rise -= 0.059586 * (nose)
    rise -= 0.152845 * (active * (1 - mid) * free)
    # Bell and throat
    run += 0.330001 * (aft)
    rise -= 0.239999 * (aft * (y - 3.97) / 1.66)
    across -= 0.170000 * (aft * x / 1.66)
    # Vertical stabiliser, lower blades and turret
    rise += 0.029999 * (dorsal)
    run -= 0.244597 * (dorsal * ease((z + 12.32) / 4))
    across -= 0.058842 * (np.sign(x) * wing * active)
    run += 0.339998 * (wing * active)
    rise -= 0.229999 * (wing * active)
    rise -= 0.021979 * (ease((y - 6.05) / 0.4) * ease((z - 1.9) / 0.8))
    run += 0.052630 * (ease((y - 6.05) / 0.45) * ease((z - 1.9) / 0.8))
    # Keel, roof return and stern sweep
    rise -= 0.134790 * (keel * free * active * ease((z - 1) / 3) * (1 - nose))
    run -= 0.203522 * (ease((z - 5) / 3) * ease((10.34 - z) / 1.75))
    across += 0.044999 * (width * lower)
    rise -= 0.177757 * (active * free * ease((z + 6) / 2) * (1 - nose) * lower)
    rise += 0.003097 * (dorsal * ease((-z - 6) / 5))
    run -= 0.320759 * (dorsal * ease((z + 12.32) / 2) * ease((-z - 6) / 2))
    # Turret aim, windscreen and underside
    rise += 0.141942 * (ease((z - 3.84) / 1.1) * ease((y - 6.06) / 0.25))
    across += 0.367021 * (ease((z - 3.84) / 1.1) * ease((y - 6.06) / 0.25))
    rise += 0.087551 * (ease((z - 5.3) / 2.65) * keel * active)
    rise += 0.113415 * (keel * ease((z - 3) / 2) * (1 - ease((z - 6) / 2)))
    rise += 0.030113 * (ease((y - 3.45) / 1.4) * ease((z - 4) / 3) * (1 - nose))
    run += 0.122728 * (ease((z - 7.4) / 2) * ease((10.345 - z) / 0.87))
    rise += 0.039286 * (ease((y - 2.8) / 1.1) * ease((z - 7) / 2))
    rise -= 0.353388 * (keel * ease((-z - 1) / 3) * free * active)
    rise -= 0.021209 * (upper * ease((-z - 2) / 3) * (1 - aft))
    # Dorsal and engine transitions
    run += 0.159327 * (ease((y - 7.1) / 1.25) * ease((-z - 2) / 2) * ease((z + 12.32) / 4))
    rise -= 0.200000 * (ease((y - 5.7) / 0.7) * ease((-z - 7) / 4))
    rise += 0.211811 * (active * ease((-z - 5) / 1.5) * ease((3.9 - y) / 1.5) * (1 - wing))
    rise -= 0.120562 * (ease((z - 8) / 2) * (y - 3.5))
    rise -= 0.364868 * (ease((y - 6.75) / 0.61) * ease((z - 2) / 0.5))
    rise += 0.010481 * (ease((z - 3.3) / 0.8) * ease((y - 5.7) / 0.45) * (1 - ease((z - 5) / 2)))
    run += 0.333709 * (ease((y - 5.9) / 0.54) * ease((z - 3.28) / 1.5))
    # Lower chine, rake and wing roots
    rise -= 0.249624 * (keel * ease((z - 1) / 3) * (1 - ease((z - 4.7) / 1.8)))
    rise -= 0.001459 * (ease((y - 4.1) / 1.4) * ease((z - 4) / 2) * (1 - ease((z - 7) / 2)))
    rise -= 0.119001 * (keel * ease((z - 7.8) / 1.8))
    rise -= 0.163326 * (upper * ease((z - 7.7) / 2))
    run -= 0.459999 * (ease((-z - 5.45) / 0.48) * (1 - ease((-z - 6.55) / 1.65)) * (1 - ease((y - 5.4) / 0.7)) * free)
    run += 0.180639 * (wing * ease((y - 0.23) / 0.4) * ease((2.4 - y) / 1.2))
    rise -= 0.104688 * (active * ease((-z - 6.3) / 1.2) * (1 - ease((y - 5.55) / 0.55)))
    rise += 0.105609 * (wing * ease((y - 0.39) / 0.8) * ease((2.6 - y) / 1.4))
    rise += 0.313875 * (ease((y - 6.06) / 0.27) * ease((z - 2) / 0.56) * (1 - ease((z - 4) / 1.2)))
    run += 0.241657 * (ease((z - 5) / 2) * (1 - ease((z - 7.2) / 1.65)))
    # Roof profile, foredeck and centre section
    rise += 0.188379 * (-ease((-z - 5.9) / 0.57) * ease((z + 7.94) / 1.32) * free * (y - 3.97) / 1.45)
    rise -= 0.238100 * (ease((-z - 7.1) / 1.05) * free * (1 - ease((y - 5.55) / 0.56)))
    rise -= 0.170000 * (free * keel * ease((-z - 3) / 2) * (1 - ease((-z - 5) / 1.1)))
    run -= 0.064265 * (wing * ease((y - 0.04) / 0.55) * ease((1.9 - y) / 1.1) * ease((-z - 2.1) / 1.3))
    rise -= 0.311991 * (keel * active * free * ease((z - 1) / 2) * (1 - ease((z - 3) / 1.7)))
    rise += 0.077362 * (keel * active * free * ease((z - 3.1) / 2) * (1 - ease((z - 5.2) / 1.7)))
    rise += 0.044720 * (ease((z - 5.28) / 1.75) * ease((9.92 - z) / 1.4) * keel * active)
    rise += 0.068008 * (ease((y - 3.1) / 1.6) * ease((z - 5) / 2) * (1 - ease((z - 7.7) / 1.65)))
    # Spine and forward shoulder
    run += 0.312079 * (ease((y - 5.9) / 0.54) * ease((z - 3.28) / 1.5))
    rise += 0.037414 * (ease((y - 6.35) / 0.68) * ease((z - 1.85) / 0.6) * ease((4.1 - z) / 0.55))
    run += 0.243174 * (ease((y - 6) / 1.6) * ease((-z - 4) / 3) * ease((z + 12.32) / 2))
    rise += 0.056830 * (ease((y - 5.85) / 0.45) * ease((-z - 1.1) / 1.15) * ease((5.5 + z) / 2))
    rise -= 0.247595 * (ease((y - 5.56) / 0.55) * ease((z + 1.92) / 1.15) * ease((2.4 - z) / 1.45))
    rise += 0.075567 * (ease((y - 4.1) / 1.2) * ease((z - 3) / 2) * ease((8.5 - z) / 2.2))
    rise += 0.153110 * (ease((y - 3) / 1.3) * ease((z - 8.28) / 1.9))
    # Bay, tail and landing fins
    rise -= 0.179998 * (keel * free * active * ease((-z - 1.3) / 1.4) * ease((z + 4.2) / 1.65))
    rise -= 0.190000 * (keel * free * active * ease((z - 1.3) / 1.4) * ease((4.5 - z) / 1.6))
    rise -= 0.052684 * (ease((-z - 3.65) / 1.7) * ease((z + 7.45) / 1.6) * ease((y - 6) / 1.7))
    rise += 0.026484 * (wing * ease((y - 0.04) / 0.42) * ease((1.34 - y) / 0.7))
    run += 0.168839 * (wing * ease((y - 0.05) / 0.35) * ease((2.14 - y) / 1.28))
    rise -= 0.056906 * (ease((y - 6.1) / 0.45) * ease((z - 3.7) / 0.85))
    run -= 0.189287 * (ease((y - 5.95) / 0.35) * ease((z - 3.8) / 1.1))
    rise += 0.337154 * (ease((-z - 5.7) / 0.7) * ease((z + 7.65) / 1.5) * free)
    run += 0.027685 * (ease((z + 6.6) / 1.27) * ease((-z - 1.05) / 1.53) * wing * active)
    rise -= 0.155427 * (ease((z + 6.6) / 1.27) * ease((-z - 1.05) / 1.53) * wing * active)
    # Aft blade root, engine and fairing return
    rise += 0.256316 * (ease((-z - 6.6) / 1.47) * free * ease((4.4 - y) / 1.65))
    run += 0.239570 * (ease((-z - 6.6) / 1.47) * free * ease((5.6 - y) / 3.14))
    rise += 0.222495 * (ease((z - 7.65) / 1.8) * ease((10.27 - z) / 1.32))
    rise -= 0.285308 * (ease((z - 8.2) / 1.65) * ease((4.3 - y) / 1.17))
    rise += 0.043943 * (ease((z - 4.35) / 1.4) * ease((8.4 - z) / 1.35) * keel)
    rise += 0.163689 * (ease((y - 5.7) / 1.45) * ease((z + 4.55) / 1.25) * ease((1.6 - z) / 1.21))
    # Local station tangents
    rise -= 0.160000 * (free * ease((-z - 5.1) / 1.35) * ease((z + 7.75) / 1.55) * (1 - ease((y - 5.55) / 0.53)) * (y - 3.97))
    rise += 0.073012 * (free * ease((-z - 5.4) / 1.22) * ease((z + 7.6) / 1.05) * ease((5.9 - y) / 1.3))
    rise += 0.175093 * (ease((y - 6.5) / 0.7) * ease((z - 1.9) / 0.5) * ease((3.85 - z) / 0.64) * (y - 6.45))
    run += 0.399808 * (ease((-z - 6) / 1.7) * ease((y - 6.4) / 1.6) * ease((z + 12.32) / 4))
    rise -= 0.170000 * (keel * ease((z + 1.2) / 1.25) * ease((5.1 - z) / 1.42) * ease((abs(x) - 0.72) / 1.6))
    across += 0.300952 * (wing * np.sign(x) * ease((y - 0.15) / 1.3))
    rise -= 0.112729 * (wing * ease((y - 0.3) / 1.05) * ease((-z - 1.95) / 1.25))
    run += 0.191323 * (wing * ease((y - 0.28) / 1.3) * ease((-z - 1.95) / 1.25))
    rise -= 0.215000 * (keel * active * free * ease((-z - 0.3) / 1.12) * ease((4.1 + z) / 1.1))
    rise -= 0.249595 * (keel * active * free * ease((z + 1.5) / 1.25) * ease((1.45 - z) / 1.25))
    rise += 0.207069 * (keel * active * free * ease((z - 6.85) / 2.15))

    # The door sill, stair pivot, feet and both longitudinal extremes are datums.
    sill = (ease((z - 4.9) / .37) * (1 - ease((z - 5.33) / .85))
            * (1 - ease((abs(x) - .71) / .72)) * (1 - ease((y - 1.78) / .75)))
    blend = (1 - sill) * (y >= .04)
    # Ease the outer wing skin into the original width limit.
    across *= 1 - ease((np.abs(x) - 2.8) / 1.17)
    blend *= ease((y - .16) / .88)
    return np.column_stack((across, rise, run)) * blend[:, None]


def loft(p):
    """Fair displacements in metres, retaining the step between frame and sheet."""
    base = stations(p)
    smooth = base
    for axis, span in ((1, .32), (2, .70), (0, .22)):
        shift = np.zeros(3)
        shift[axis] = span
        smooth = .5 * smooth + .25 * (stations(p + shift) + stations(p - shift))
    delta = .36 * smooth + .64 * base
    delta[(p[:, 2] < -12.319) | (p[:, 2] > 10.34), 2] = 0
    delta[p[:, 1] < .18] = 0
    # Hold the maximum breadth where the blade rolls over the ground pad.
    delta[:, 0] *= np.clip((4.01964 - np.abs(p[:, 0])) / .15, 0, 1)
    # Fair the aft edge of the bay down to the keel tangent. Use the
    # same falloff on the spanning cover, gasket and hinges.
    bay = np.exp(-((p[:, 2] + .85) / 1.29) ** 2)
    delta[:, 1] -= .061 * bay * np.clip((3.0 - p[:, 1]) / 1.1, 0, 1) * np.clip((p[:, 1] - .6) / .75, 0, 1)
    return p + delta


def attachments(mesh, pts, moved):
    """Keep dorsal and turret registration on the fitted shell."""

    def select(*keys):
        return np.unique([i for face in mesh.polygons
                          if mesh.materials[face.material_index].name in keys
                          for i in face.vertices]).astype(int)

    x,y,z = pts.T
    # Dorsal and engine caps are already in their final stations.
    crown = select('fin')
    cap = select('stripe','cream','ink')
    fixed = np.r_[crown[(z[crown]<-1.32)&(y[crown]>4.86)],cap[z[cap]<-11.6]]
    moved[fixed] = pts[fixed]

    # Scale the turret as one assembly around the roof bearing, including
    # the ball mount and muzzle. Centre the gun after the shoulder warp.
    turret = select('fin','cream','neck','dome_glass','gun','metal','dark')
    group = turret[(z[turret]>2.1)&(z[turret]<5.16)&(y[turret]>5.94)]
    moved[group,0] *= .88
    moved[group,1] = 6.23 + (moved[group,1]-6.23)*.945
    moved[group,2] = 3.16 + (moved[group,2]-3.16)*.96
    aerial = group[(y[group]>7.12)&(abs(x[group])<.06)]
    moved[aerial,1] += .145


    # Lay the handle feet on the new crown. Translate as a rigid part.
    grip=select('fin','dark','metal')
    grip=grip[(z[grip]>6.7)&(y[grip]>5.18)&(abs(x[grip])<.82)]
    if len(grip):
        from mathutils.bvhtree import BVHTree
        roof=BVHTree.FromPolygons(moved.tolist(),[list(f.vertices) for f in mesh.polygons
                                  if mesh.materials[f.material_index].name=='hull'])
        contact=grip[moved[grip,1].argmin()]
        u,v,w=moved[contact]
        hit=roof.ray_cast((u,9.,w),(0,-1,0))[0]
        if hit:
            moved[grip,1]+=hit.y-v-.025


def fit(model, kit):
    """Apply the same rest-space sections to both LODs, retaining local joint axes."""
    import bpy
    from mathutils import Vector

    bpy.context.view_layer.update()
    to_game = kit.TO_BLENDER.inverted()
    for name, obj in model.made.items():
        if name in ('ground', 'stair', 'lips', 'strut_aft', 'strut_fore') or obj.type != 'MESH':
            continue
        mesh = obj.data
        world = to_game @ obj.matrix_world
        inverse = world.inverted()
        pts = np.array([tuple(world @ v.co) for v in mesh.vertices])
        moved = loft(pts)
        if name == 'body':
            from fairing import fair
            fair(mesh, pts, moved)
            attachments(mesh, pts, moved)
            import beak
            # Keep the glazing, coamings and stepped returns on the
            # cabin mounts. Only the continuous shell takes the crown taper.
            ports = np.unique([v for f in mesh.polygons
                               if mesh.materials[f.material_index].name in ('rim','glass','ink')
                               for v in f.vertices]).astype(int)
            ports = ports[(abs(moved[ports,0])>1.75)&(moved[ports,1]>4.1)&
                          (moved[ports,2]>-.65)&(moved[ports,2]<4.86)]
            centres = moved[ports].copy()
            beak.lower_roof(moved)
            moved[ports] = centres
        if name == 'hatch':
            centre = pts.mean(axis=0, keepdims=True)
            moved = pts + (loft(centre) - centre)
        for vertex, point in zip(mesh.vertices, moved):
            vertex.co = inverse @ Vector(point)
        mesh.update()
        if name == 'body':
            import blades
            blades.install(model, world)
    bpy.context.view_layer.update()
