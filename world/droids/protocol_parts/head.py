# The protocol droid's head, after the 3PO unit in A New Hope: the egg-shaped skull, the face
# sculpted into it (flat cheeks running down in a wedge to a narrow chin), the faceplate's stepped
# edge arching over each eye as a heavy brow and running back to the band, the band over the skull
# from ear to ear with its notches and the two pins on top, the eyes (a bold raised rim, a dark
# socket inside it and a small lit lamp deep in the socket behind slat bars), the nose ridge, the
# deep black mouth slot, the jaw line, the ear discs with their brackets, the disc on the back of
# the skull, and the ribbed neck plug the head turns on. Built on node "head", which turns about
# (0, NECK_Y, 0). Frames: a-new-hope-000646 (front), 002823 (three-quarter), 011044 (profile),
# the studio's head photograph (side), empire-012751 (from below, the two pins), web rear
# photo (back disc).
import math

import bmesh
from mathutils import Vector

import kit
from protocol_parts import measures as M

NODE = 'head'
CROWN_Y = M.H                                               # top of the dome
DOME_Y = 1.648                                              # the widest ring; the dome rises from here
DOME_RISE = CROWN_Y - DOME_Y
HALF_W = M.HEAD_W / 2                                       # 0.10 across the temples
FRONT_R = 0.118                                             # the face's reach forward of the axis at the brow
BACK_R = 0.128                                              # the skull's reach behind it; 0.25 deep with the eye rims
BOTTOM_Y = 1.478                                            # the middle of the head's underside, over the neck plug
BACK_N = 2.2                                                # the superellipse power of the skull behind the ears
SEGS = 36                                                   # round the head
BAND_Z = -0.024                                             # the band over the skull, ear to ear
BAND_W = 0.013                                              # the band's width
BAND_UP = 0.0028                                            # how far the band stands proud of the skull
EYE_X = 0.039                                               # either side of the centre line
EYE_Y = 1.632
SOCKET_R = 0.0165                                           # the dark socket inside the rim
RIM_R = 0.0255                                              # the raised rim's outer edge
RIM_UP = 0.0065                                             # how far the rim stands out of the face
SOCKET_D = 0.016                                            # how deep the socket goes behind the rim's lip
LAMP_R = SOCKET_R * 0.4                                     # the lit lamp: 40% of the socket across
BROW_R = 0.0042                                             # the brow ridge's thickness over each eye
SEAM_Y = 1.638                                              # the faceplate's top edge along the temple, back to the band
STEP = 0.0065                                               # how far the faceplate sits in under the skull cap there
MOUTH_Y = 1.553
MOUTH_W, MOUTH_H, MOUTH_D = 0.030, 0.0078, 0.014            # the black slot: across, high, deep
JAW_Y = 1.538                                               # the line between the face and the chin plate
EAR_Y = 1.528                                               # the jaw hinge discs
PLUG_R = 0.040                                              # the neck plug's core
PLUG_RIB_R = 0.048                                          # its ribs, inside the torso's collar (foot radius 0.05 at most)
LOW_Y = 1.465                                               # nothing of the head goes below this
PIN_X = 0.011                                               # the two crown pins, either side of the centre line

# Below the widest ring the head is given section by section: y, half width at the back (the jaw
# hinge and skull), half width at the front (the face narrowing to the chin), reach forward,
# reach back, and the superellipse power (higher is squarer, for the flat cheeks).
LOWER = [
    (1.496, 0.040, 0.022, 0.086, 0.058, 2.2),
    (1.502, 0.050, 0.025, 0.099, 0.080, 2.5),
    (1.512, 0.058, 0.028, 0.106, 0.100, 2.9),
    (1.526, 0.066, 0.033, 0.110, 0.114, 3.2),
    (1.545, 0.073, 0.040, 0.112, 0.122, 3.4),
    (1.570, 0.081, 0.050, 0.114, 0.126, 3.4),
    (1.595, 0.088, 0.063, 0.116, 0.128, 3.1),
    (1.620, 0.095, 0.082, 0.118, 0.128, 2.7),
    (DOME_Y, HALF_W, HALF_W, FRONT_R, BACK_R, 2.3),
]
DOME_STEPS = [8, 17, 26, 35, 44, 53, 62, 71, 79, 86]        # degrees up the dome, for its rings


def section(y, off=0.0):
    """The head's section at height y, grown by off all round: (rx back, rx front, rz front, rz back, power)."""
    if y >= DOME_Y:
        t = min(1.0, (y - DOME_Y) / DOME_RISE)
        f = max(0.0, 1.0 - t ** 2.2) ** (1 / 2.2)
        rxb, rxf, rzf, rzb, n = HALF_W * f, HALF_W * f, FRONT_R * f, BACK_R * f, 2.3 - 0.3 * t
    else:
        y = max(y, LOWER[0][0])
        for lo, hi in zip(LOWER, LOWER[1:]):
            if lo[0] <= y <= hi[0]:
                k = (y - lo[0]) / (hi[0] - lo[0])
                rxb, rxf, rzf, rzb, n = (a + (b - a) * k for a, b in zip(lo[1:], hi[1:]))
                break
    return rxb + off, rxf + off, rzf + off, rzb + off, n


def base_surf(a, y, off=0.0):
    """The point of the head's surface at angle a round +y from the front, at height y, before the
    faceplate is stepped in under the skull cap."""
    rxb, rxf, rzf, rzb, n = section(y, off)
    s, c = math.sin(a), math.cos(a)
    rx = rxb + (rxf - rxb) * max(0.0, c) ** 1.5
    nb = n if c >= 0 else min(n, BACK_N)                    # the skull behind stays round, only the face is squared
    x = math.copysign(abs(s) ** (2 / nb), s) * rx
    z = math.copysign(abs(c) ** (2 / nb), c) * (rzf if c >= 0 else rzb)
    return Vector((x, y, z))


def smooth(e0, e1, v):
    t = min(1.0, max(0.0, (v - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def base_angle(y, x=None, z=None):
    """The angle on the left of the unstepped head where its surface is x across or at depth z."""
    lo, hi = 0.0, math.pi
    for _ in range(40):
        mid = (lo + hi) / 2
        p = base_surf(mid, y)
        lo, hi = (mid, hi) if (p.x < x if x is not None else p.z > z) else (lo, mid)
    return (lo + hi) / 2


TEMPLE_A = base_angle(SEAM_Y, x=EYE_X + RIM_R)              # the step starts just outside the eye rim
BAND_A = base_angle(SEAM_Y, z=BAND_Z)                       # and runs back under the band


def surf(a, y, off=0.0):
    """The point of the head's surface at angle a round +y from the front, at height y: below the
    faceplate's top edge on the temple, the face sits in a step under the skull cap."""
    p = base_surf(a, y, off)
    if y < SEAM_Y:
        b = abs(a)
        w = smooth(TEMPLE_A, TEMPLE_A + 0.15, b) * (1.0 - smooth(BAND_A - 0.035, BAND_A + 0.005, b))
        w *= smooth(LOWER[0][0], LOWER[0][0] + 0.03, y)
        r = math.hypot(p.x, p.z)
        if w > 0 and r > 1e-6:
            k = (r - STEP * w) / r
            p = Vector((p.x * k, p.y, p.z * k))
    return p


def normal(a, y, shape=None):
    """The outward normal of the head's surface (or of shape, a surface like it) at (a, y)."""
    shape = shape or surf
    da = (shape(a + 1e-4, y) - shape(a - 1e-4, y))
    dy = (shape(a, y + 1e-4) - shape(a, y - 1e-4))
    n = dy.cross(da).normalized()
    p = shape(a, y)
    return n if n.dot(Vector((p.x, 0, p.z))) > 0 else -n


def angle_at_x(x, y):
    """The angle on the front of the head where the surface is x across (x >= 0), at height y."""
    lo, hi = 0.0, math.pi / 2
    for _ in range(40):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if surf(mid, y).x < x else (lo, mid)
    return (lo + hi) / 2


def angle_at_z(z, y):
    """The angle on the head's left side where the surface is at depth z, at height y."""
    lo, hi = 0.0, math.pi
    for _ in range(40):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if surf(mid, y).z > z else (lo, mid)
    return (lo + hi) / 2


def on_face(x, y, out=0.0):
    """The point on the front of the head x across (either side) at height y, raised out along its normal."""
    a = math.copysign(angle_at_x(abs(x), y), x) if x else 0.0
    return surf(a, y) + normal(a, y) * out


def face_normal(x, y):
    """The outward normal of the front of the head x across (either side) at height y."""
    a = math.copysign(angle_at_x(abs(x), y), x) if x else 0.0
    return normal(a, y)


def head_solid(off=0.0, segs=SEGS, shape=None):
    """The whole head as one closed egg, grown by off (shape: base_surf for the band, unstepped)."""
    shape = shape or surf
    ys = sorted([row[0] for row in LOWER] + [SEAM_Y - 0.0004, SEAM_Y, 1.585, 1.558]
                + [DOME_Y + DOME_RISE * math.sin(math.radians(d)) for d in DOME_STEPS])
    bm = bmesh.new()
    rings = [[bm.verts.new(shape(kit.TAU * j / segs, y, off)) for j in range(segs)] for y in ys]
    for low, high in zip(rings, rings[1:]):
        for j in range(segs):
            k = (j + 1) % segs
            bm.faces.new((low[j], low[k], high[k], high[j]))
    bottom = bm.verts.new((0.0, BOTTOM_Y - off, -0.01))
    top = bm.verts.new((0.0, CROWN_Y + off, (FRONT_R - BACK_R) * 0.02))
    for j in range(segs):
        k = (j + 1) % segs
        bm.faces.new((rings[0][k], rings[0][j], bottom))
        bm.faces.new((rings[-1][j], rings[-1][k], top))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def orient(bm, at, facing):
    """Turns something built facing +z at the origin to face along facing, standing at at."""
    rot = Vector((0, 0, 1)).rotation_difference(Vector(facing).normalized()).to_matrix()
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=rot)
    return kit.move(bm, *at)


def disc(profile, segs, closed=False):
    """A round part turned about +z from a (radius, height) profile."""
    bm = kit.lathe(profile, segs, closed=closed)
    return kit.turn(bm, 'x', 90)


def ring_disc(radius, rings, height, segs):
    """A concentric ring disc: steps of raised rings down to a centre stud, height tall, base at 0."""
    prof = [(0.0, -0.004), (radius, -0.004)]
    step = radius / (rings + 1)
    h = height * 0.45
    r = radius
    for i in range(rings + 1):
        prof += [(r, h)]
        r -= step * 0.55
        prof += [(r, h), (r, h - 0.0015)]                  # a groove between this ring and the next
        h += (height - height * 0.45) / (rings + 1) * (1.0 if i < rings else 0.6)
        r -= step * 0.45
    prof += [(max(r, 0.0015), height), (0.0, height)]
    return disc(prof, segs)


def hull(points, chamfer=0.0):
    """The closed solid wrapped round points, its edges chamfered."""
    bm = bmesh.new()
    for p in points:
        bm.verts.new(p)
    bmesh.ops.convex_hull(bm, input=bm.verts[:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if chamfer:
        kit.bevel(bm, chamfer, sharper_than=20.0)
    return bm


def eye_frames():
    """Each eye's (centre on the face, the way it looks out), the droid's left eye first."""
    return [(on_face(s * EYE_X, EYE_Y), face_normal(s * EYE_X, EYE_Y)) for s in (1, -1)]


def holes():
    """What is cut out of the head: the eye sockets and the mouth slot."""
    parts = []
    for at, way in eye_frames():
        parts.append(orient(kit.cylinder(SOCKET_R + 0.0012, 0.08, at=(0, 0, 0), axis='z', segments=24, bevel=0.0), at, way))
    parts.append(orient(kit.box(MOUTH_W + 0.002, MOUTH_H + 0.002, 0.06, bevel=0.0), on_face(0, MOUTH_Y), face_normal(0, MOUTH_Y)))
    return kit.join(*parts)


def brow_path(s):
    """The brow on one side (s = 1 the droid's left): the faceplate's top edge from the nose bridge
    up and over the eye, down into the step along the temple."""
    pts = [on_face(0.0, EYE_Y + 0.010, -0.001)]
    rr = RIM_R + 0.0035
    for deg in (150, 120, 92, 64, 38, 14):
        t = math.radians(deg)
        pts.append(on_face(s * (EYE_X + rr * math.cos(t)), EYE_Y + rr * math.sin(t), 0.0))
    pts.append(on_face(s * (EYE_X + rr + 0.006), SEAM_Y, -0.001))
    return pts


def jaw_path():
    """The jaw line under the mouth, round from one ear to the other."""
    a1 = angle_at_z(BAND_Z + 0.004, JAW_Y)
    return [surf(a1 * (k - 10) / 10.0, JAW_Y) for k in range(21)]


def build(model):
    # The skull and face as one shell, with the eye sockets and the mouth slot cut through it.
    model.add(NODE, 'plate', kit.carve(head_solid(), holes()))

    # The faceplate's top edge over the eyes: a heavy brow over each, meeting in a V over the nose.
    # (Along the temple the edge is the step cut into the head itself.)
    for s in (1, -1):
        model.add(NODE, 'plate', kit.tube(brow_path(s), BROW_R, segments=7, steps=2))

    # The cheek's edge: the crease from under the eye down to the chin that makes the face a wedge.
    for s in (1, -1):
        crease = [on_face(s * (EYE_X + 0.012), EYE_Y - 0.026), on_face(s * 0.034, 1.572), on_face(s * 0.022, JAW_Y + 0.002)]
        model.add(NODE, 'plate', kit.tube(crease, 0.0012, segments=5, steps=3))

    # The jaw line: a thin raised seam under the mouth, round to each ear.
    model.add(NODE, 'plate', kit.tube(jaw_path(), 0.0013, segments=5, steps=1))

    # The band over the skull from ear to ear, covering the faceplate's back edge, its notches,
    # and the two pins on its top.
    slab = kit.box(0.3, CROWN_Y + 0.05 - (EAR_Y + 0.006), BAND_W, at=(0, (CROWN_Y + 0.05 + EAR_Y + 0.006) / 2, BAND_Z), bevel=0.0)
    band = kit.carve(head_solid(BAND_UP, 40, base_surf), slab, 'INTERSECT')
    model.add(NODE, 'plate', kit.bevel(band, 0.0007))
    notches = []
    for s in (1, -1):
        for k in range(9):
            y = EAR_Y + 0.020 + k * 0.0205
            a = base_angle(y, z=BAND_Z) * s
            way = normal(a, y, base_surf)
            notch = kit.box(0.0075, 0.0042, 0.003, bevel=0.0)
            notches.append(orient(notch, base_surf(a, y) + way * (BAND_UP - 0.0006), way))
    model.add(NODE, 'dark', kit.join(*notches))
    for s in (1, -1):
        foot_y = CROWN_Y - 0.0035
        model.add(NODE, 'plate', kit.cylinder(0.0022, 0.012, at=(s * PIN_X, foot_y + 0.004, BAND_Z), segments=10, bevel=0.0006))
        model.add(NODE, 'plate', kit.cylinder(0.0034, 0.0022, at=(s * PIN_X, foot_y + 0.0105, BAND_Z), segments=10, bevel=0.0006))

    # The eyes: a bold raised rim, the dark socket inside it, a small lit lamp at the bottom of the
    # socket and slat bars across the socket in front of it.
    for at, way in eye_frames():
        rim = disc([(SOCKET_R, -0.006), (RIM_R, -0.006), (RIM_R, 0.0010), (RIM_R - 0.0018, RIM_UP - 0.0008),
                    (RIM_R - 0.0045, RIM_UP), (SOCKET_R + 0.0022, RIM_UP - 0.0004), (SOCKET_R, RIM_UP - 0.0022)], 24, closed=True)
        model.add(NODE, 'plate', orient(rim, at, way))
        socket = disc([(SOCKET_R - 0.0012, RIM_UP - 0.0025), (SOCKET_R - 0.0012, -SOCKET_D), (SOCKET_R + 0.0004, -SOCKET_D),
                       (SOCKET_R + 0.0004, RIM_UP - 0.0025)], 20, closed=True)
        model.add(NODE, 'dark', orient(socket, at, way))
        floor = disc([(0.0, -SOCKET_D - 0.002), (SOCKET_R + 0.0004, -SOCKET_D - 0.002), (SOCKET_R + 0.0004, -SOCKET_D + 0.0015), (0.0, -SOCKET_D + 0.0015)], 16)
        model.add(NODE, 'dark', orient(floor, at, way))
        lamp = disc([(0.0, -SOCKET_D + 0.001), (LAMP_R, -SOCKET_D + 0.001), (LAMP_R, -SOCKET_D + 0.0035),
                     (LAMP_R * 0.6, -SOCKET_D + 0.0045), (0.0, -SOCKET_D + 0.0048)], 20)
        model.add(NODE, 'lamp', orient(lamp, at, way))
        bars = []
        for i in range(7):
            dy = (i - 3) * 0.0042
            span = 2 * math.sqrt(max(0.0, (SOCKET_R - 0.0008) ** 2 - dy * dy))
            bars.append(kit.box(span, 0.0011, 0.0016, at=(0, dy, -0.0045), bevel=0.0))
        model.add(NODE, 'plate', orient(kit.join(*bars), at, way))

    # The nose: a triangular ridge from between the eyes down to its flat foot over the mouth.
    nose = [on_face(0, EYE_Y - 0.006, -0.003), on_face(0, EYE_Y - 0.006, 0.0015),
            on_face(-0.0135, 1.583, -0.003), on_face(0.0135, 1.583, -0.003),
            on_face(-0.0125, 1.584, 0.0030), on_face(0.0125, 1.584, 0.0030),
            on_face(0, 1.585, 0.0085), on_face(0, 1.606, 0.0050)]
    model.add(NODE, 'plate', hull(nose, 0.0008))

    # The mouth: a black lined slot, deep in the face.
    w, h, d, t = MOUTH_W + 0.0016, MOUTH_H + 0.0016, MOUTH_D, 0.0012
    liner = kit.join(kit.box(w, h, t, at=(0, 0, -d), bevel=0.0),                      # the floor
                     kit.box(w, t, d, at=(0, (h - t) / 2, -d / 2 + 0.001), bevel=0.0),   # the roof
                     kit.box(w, t, d, at=(0, -(h - t) / 2, -d / 2 + 0.001), bevel=0.0),  # the sill
                     kit.box(t, h, d, at=((w - t) / 2, 0, -d / 2 + 0.001), bevel=0.0),   # the left end
                     kit.box(t, h, d, at=(-(w - t) / 2, 0, -d / 2 + 0.001), bevel=0.0))  # the right end
    model.add(NODE, 'dark', orient(liner, on_face(0, MOUTH_Y), face_normal(0, MOUTH_Y)))

    # The ears: a concentric ring disc at each jaw hinge on the band's foot, a bracket from it to
    # the faceplate, and a smaller disc behind and above it on the skull.
    for s in (1, -1):
        a = angle_at_z(BAND_Z, EAR_Y) * s
        model.add(NODE, 'plate', orient(ring_disc(0.0195, 3, 0.010, 14), surf(a, EAR_Y), normal(a, EAR_Y)))
        a2 = angle_at_z(BAND_Z + 0.024, EAR_Y + 0.004) * s
        bracket = kit.box(0.016, 0.012, 0.010, at=(0, 0, 0.0), bevel=0.0012)
        model.add(NODE, 'plate', orient(bracket, surf(a2, EAR_Y + 0.004), normal(a2, EAR_Y + 0.004)))
        a3 = angle_at_z(-0.070, 1.585) * s
        model.add(NODE, 'plate', orient(ring_disc(0.011, 2, 0.006, 12), surf(a3, 1.585), normal(a3, 1.585)))

    # The disc high on the back of the skull.
    back_y = 1.672
    model.add(NODE, 'plate', orient(ring_disc(0.026, 3, 0.008, 16), surf(math.pi, back_y), normal(math.pi, back_y)))

    # The neck: the plug under the head, ribbed like the collar it stands in.
    top = BOTTOM_Y + 0.012
    model.add(NODE, 'joint', kit.cylinder(PLUG_R, top - LOW_Y, at=(0, (top + LOW_Y) / 2, 0), segments=16, bevel=0.0015))
    for k in range(3):
        y = LOW_Y + 0.0035 + k * 0.0085
        model.add(NODE, 'plate', kit.cylinder(PLUG_RIB_R - 0.002 * k, 0.0055, at=(0, y, 0), segments=20, bevel=0.0015))
