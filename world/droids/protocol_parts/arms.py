# The protocol droid's arms: the round shoulder pauldrons, the ribbed upper arms with their ladder
# strips and wires, the elbow joints with their rods, the forearms with their cuffs, and the
# black-gloved hands with gold fingers. The left arm is built at +x hanging straight down and
# mirrored for the right. Taken off the 3PO unit in A New Hope (a-new-hope-011753, 011218,
# 001611, 001859, 003215), Empire (empire-012751) and the studio's rear photograph.
import math

import bmesh
from mathutils import Matrix, Vector

import kit
from protocol_parts import measures as M

X = M.SHOULDER_X                                            # the arm's own axis, left side
SY = M.SHOULDER_Y                                           # the shoulder axle
EY = M.ELBOW_Y                                              # the elbow axle
WY = M.WRIST_Y                                              # the cuff's lower edge
CAP_R = 0.068                                               # the pauldron's dome radius across
CAP_H = 0.056                                               # and its height along its own axis: a little flattened
CAP_T = 0.004                                               # the thickness of its shell; it is hollow underneath
CAP_SKIRT = 0.024                                           # the ribbed rim below the dome's widest line
CAP_TILT = 30.0                                             # degrees its axis leans out from straight up
CAP_AT = (0.234, 1.362)                                     # the dome's middle (x, y)
CAP_TOP = 1.435                                             # the limits the torso builds to
CAP_OUT = 0.300
CAP_CUT = 0.179                                             # the flat inner face where it meets the chest
RIB = 0.0028                                                # how far the rim ribs stand proud
UPPER_R0 = 0.048                                            # the upper arm under the pauldron
UPPER_R1 = 0.046                                            # and above the elbow
UPPER_Y0 = 1.352                                            # its top, up inside the pauldron
UPPER_Y1 = 1.186                                            # its foot, over the elbow joint
ELBOW_R = 0.050                                             # the forearm's round top: a ball on the elbow axle
FORE_R = 0.050                                              # the forearm below the elbow
FORE_R1 = 0.043                                             # and at the cuff
FORE_TOP = EY - 0.018                                       # where the forearm's tube leaves the ball
CUFF_H = 0.042                                              # the bracelet cuff, up from the wrist
CUFF_R = 0.0445                                             # its band
CUFF_RIB = 0.0498                                           # and its bold ribs
PALM_Y = 0.800                                              # the knuckle line, where the fingers start
GLOVE_W = 0.084                                             # the hand front to back
GLOVE_T = 0.030                                             # and palm to back
FINGER_R = 0.0094                                           # a finger's ring radius at the knuckle
FINGER_ZS = (0.0290, 0.0097, -0.0097, -0.0290)              # the four fingers front to back, almost touching


# ---------------------------------------------------------------------------------------------
# Helpers the kit lacks.

def fluted(r0, r1, y0, y1, flutes=10, depth=0.0018, segments=30, chamfer=0.003):
    """A tapered tube along y made of lengthwise ribbed segments: flutes raised staves with a
    V groove between each, the ends chamfered and closed."""
    per = segments // flutes
    rows = [(y0, 0.0, -chamfer), (y0 + chamfer, 0.0, 0.0), (y1 - chamfer, 1.0, 0.0), (y1, 1.0, -chamfer)]
    bm = bmesh.new()
    rings = []
    for y, t, off in rows:
        base = r0 + (r1 - r0) * t + off
        ring = []
        for j in range(segments):
            a = kit.TAU * j / segments
            r = base - (depth if j % per == 0 else 0.0)
            ring.append(bm.verts.new(kit.ring_point(r, a, y)))
        rings.append(ring)
    for low, high in zip(rings, rings[1:]):
        for j in range(segments):
            k = (j + 1) % segments
            bm.faces.new((low[j], low[k], high[k], high[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def aim(bm, direction):
    """Turns a shape built hanging down -y so that -y points along direction."""
    q = Vector((0, -1, 0)).rotation_difference(Vector(direction).normalized())
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=q.to_matrix())
    return bm


def digit(put, start, directions, lengths, r):
    """A finger or a thumb: gold ring segments down a chain of directions, each a tapered tube
    with a raised lip at its top, the last pointed, over a dark core that shows at the joints."""
    at = Vector(start)
    path = [at.copy()]
    for i, (d, seg) in enumerate(zip(directions, lengths)):
        ri = r * (1.0 - 0.10 * i)
        tip = ri * (0.90 if i < len(lengths) - 1 else 0.50)
        piece = kit.lathe([(0, -seg + 0.0004), (tip, -seg + 0.0004), (ri, -0.0035), (ri * 1.12, -0.0022),
                           (0, -0.0006)], segments=6)
        kit.scale(piece, x=0.82)                            # a little flat palm to back
        aim(piece, d)
        put('plate', kit.move(piece, *at))
        at = at + Vector(d).normalized() * seg
        path.append(at.copy())
    put('dark', kit.tube([p for p in path[:-1]] + [path[-1] + (path[-2] - path[-1]).normalized() * 0.012], r * 0.62, segments=4, steps=1))


# ---------------------------------------------------------------------------------------------
# The upper arm node: pauldron, ribbed arm, ladder strip, wire, elbow hub and rods.

def pauldron():
    """The round shoulder cap: a flattened dome shell over the top and outer side of the shoulder,
    leaning out, with three raised ribs round its lower rim and the arm coming out from under it.
    Its inner side is cut flat where it meets the chest."""
    lo = -CAP_SKIRT
    outer = [(CAP_R - 0.0015, lo)]
    for k in range(3):                                      # the three rim ribs, each a rounded band
        y = lo + 0.002 + 0.0078 * k
        outer += [(CAP_R + RIB, y + 0.0012), (CAP_R + RIB, y + 0.0040), (CAP_R, y + 0.0058)]
    steps = 9
    for i in range(steps + 1):                              # the dome, rim to crown
        t = math.radians(2.0 + 88.0 * i / steps)
        outer.append((CAP_R * math.cos(t) if i < steps else 0.0, CAP_H * math.sin(t)))
    ri, hi = CAP_R - CAP_T, CAP_H - CAP_T
    inner = []
    for i in range(5):                                      # the hollow inside, crown to rim
        t = math.radians(90.0 - 88.0 * i / 4)
        inner.append((ri * math.cos(t) if i > 0 else 0.0, hi * math.sin(t)))
    inner.append((ri, lo))
    cap = kit.lathe(outer + inner, segments=24, closed=True)
    bmesh.ops.remove_doubles(cap, verts=cap.verts, dist=1e-7)
    bmesh.ops.recalc_face_normals(cap, faces=cap.faces)
    kit.turn(cap, 'z', -CAP_TILT)                          # lean its crown out over the arm
    kit.move(cap, CAP_AT[0], CAP_AT[1], 0)
    lo_x = CAP_CUT
    cutter = kit.box(CAP_OUT - lo_x, 0.30, 0.30, at=((CAP_OUT + lo_x) / 2, CAP_TOP - 0.15, 0), bevel=0.0)
    return kit.carve(cap, cutter, keep='INTERSECT')


def upper(put):
    put('plate', pauldron())
    # The shoulder's own neck under the pauldron, from the arm up toward the torso's axle.
    put('joint', kit.cylinder(0.030, 0.030, at=(X, 1.352, 0), segments=12, bevel=0.002))

    # The upper arm: a slightly tapered tube of lengthwise ribbed staves.
    put('plate', kit.move(fluted(UPPER_R0, UPPER_R1, UPPER_Y0, UPPER_Y1), X))
    # A band at its foot, and the dark ribbed joint below it sinking into the forearm's ball.
    put('plate', kit.cylinder(UPPER_R1 + 0.0025, 0.010, at=(X, UPPER_Y1 + 0.004, 0), segments=20, bevel=0.0018))
    put('joint', kit.cylinder(0.041, 0.030, at=(X, UPPER_Y1 - 0.014, 0), segments=14, bevel=0.002))
    put('joint', kit.cylinder(0.0435, 0.005, at=(X, UPPER_Y1 - 0.013, 0), segments=16, bevel=0.0014))

    # The ladder strip: two rails and five rungs on the outer face, framing four dark slots.
    face = X + UPPER_R0 - 0.002
    ys = [1.300 - 0.019 * i for i in range(5)]
    mid = (ys[0] + ys[-1]) / 2
    put('dark', kit.box(0.004, ys[0] - ys[-1] + 0.004, 0.013, at=(face + 0.0012, mid, 0.002), bevel=0.0006))
    for z in (-0.0050, 0.0090):
        put('plate', kit.box(0.0075, ys[0] - ys[-1] + 0.010, 0.0036, at=(face + 0.0026, mid, z), bevel=0.0008))
    for y in ys:
        put('plate', kit.box(0.0068, 0.0042, 0.017, at=(face + 0.0024, y, 0.002), bevel=0.0008))

    # The thin wire running down the back of the outer face, clipped at top and foot.
    wire = [(X + 0.036, 1.322, -0.038), (X + 0.039, 1.27, -0.039), (X + 0.038, 1.22, -0.038), (X + 0.035, 1.19, -0.036)]
    put('joint', kit.tube(wire, 0.0022, segments=5, steps=3))
    for y in (1.30, 1.215):
        put('joint', kit.box(0.006, 0.005, 0.006, at=(X + 0.036, y, -0.036), bevel=0.001))

    # The elbow hub on the outer side, on the axle, with its stud: it stays put as the forearm turns.
    put('joint', kit.cylinder(0.021, 0.008, at=(X + ELBOW_R + 0.002, EY, 0), axis='x', segments=16, bevel=0.0015))
    put('plate', kit.cylinder(0.009, 0.005, at=(X + ELBOW_R + 0.0075, EY, 0), axis='x', segments=12, bevel=0.0012))
    # The short rods (pistons) on the outer side, from a bracket on the arm down to the hub.
    put('joint', kit.box(0.008, 0.010, 0.044, at=(X + UPPER_R1 + 0.003, 1.228, 0), bevel=0.0015))
    for z in (-0.014, 0.014):
        put('joint', kit.cylinder(0.0034, 0.080, at=(X + UPPER_R1 + 0.006, 1.186, z), segments=6, bevel=0.0008))
        put('plate', kit.cylinder(0.0054, 0.020, at=(X + UPPER_R1 + 0.006, 1.210, z), segments=6, bevel=0.0008))


# ---------------------------------------------------------------------------------------------
# The forearm node: the elbow ball, forearm, cuff and hand.

def lower(put):
    # The forearm's round top: a ball on the elbow axle, so it shows no gap however far it bends.
    put('plate', kit.ball(ELBOW_R, at=(X, EY, 0), segments=20, rings=10))
    # The forearm: a cylinder a little wider than the upper arm, tapering toward the cuff.
    fore_low = WY + CUFF_H - 0.004
    put('plate', kit.move(kit.lathe([(0, fore_low), (FORE_R1, fore_low), (FORE_R, fore_low + 0.10), (FORE_R, FORE_TOP - 0.003),
                                     (FORE_R - 0.003, FORE_TOP), (0, FORE_TOP)], segments=28), X))
    # A raised panel over its outer face, its edges the seams.
    panel = kit.shell(kit.on_cone(FORE_R1 + 0.0002, fore_low + 0.014, FORE_R - 0.0002, fore_low + 0.10), math.radians(35), math.radians(145),
                      fore_low + 0.014, FORE_TOP - 0.016, depth=0.0018, sink=0.002, chamfer=0.0012, nu=8, nv=3)
    put('plate', kit.move(panel, X))
    # The long diagonal seam across the front: a sunk dark line.
    seam = []
    for i in range(9):
        t = i / 8
        a = math.radians(-50 + 90 * t)
        y = FORE_TOP - 0.02 - 0.12 * t
        r = FORE_R if y > fore_low + 0.10 else FORE_R1 + (FORE_R - FORE_R1) * (y - fore_low) / 0.10
        seam.append(kit.ring_point(r - 0.0002, a, y) + Vector((X, 0, 0)))
    put('dark', kit.tube(seam, 0.0011, segments=4, steps=1))
    # The rod along the outer face, held by three little collars (empire-012751).
    put('joint', kit.cylinder(0.0024, 0.150, at=(X + FORE_R + 0.004, 1.012, 0.012), segments=6, bevel=0.0005))
    for y in (1.072, 1.012, 0.952):
        put('plate', kit.cylinder(0.0045, 0.007, at=(X + FORE_R + 0.004, y, 0.012), segments=6, bevel=0.0009))

    # The bracelet cuff at the wrist: three bold ribs over a band.
    put('plate', kit.cylinder(CUFF_R, CUFF_H, at=(X, WY + CUFF_H / 2, 0), segments=20, bevel=0.003))
    for y in (WY + 0.007, WY + 0.021, WY + 0.035):
        put('plate', kit.cylinder(CUFF_RIB, 0.0075, at=(X, y, 0), segments=24, bevel=0.0028))

    # The hand, hanging straight down, the palm toward the thigh (-x). The black glove: wrist,
    # then the back of the hand, flat across and wide front to back.
    put('dark', kit.cylinder(0.028, 0.020, at=(X, WY - 0.004, 0), segments=16, bevel=0.003))
    glove = kit.loft([
        {'y': WY - 0.010, 'rx': 0.016, 'rz': 0.028, 'n': 2.4},
        {'y': WY - 0.032, 'rx': GLOVE_T / 2, 'rz': GLOVE_W / 2 - 0.002, 'n': 3.0},
        {'y': PALM_Y + 0.010, 'rx': GLOVE_T / 2 - 0.001, 'rz': GLOVE_W / 2, 'n': 3.2},
        {'y': PALM_Y - 0.002, 'rx': GLOVE_T / 2 - 0.005, 'rz': GLOVE_W / 2 - 0.004, 'n': 3.2},
    ], segments=20)
    bmesh.ops.recalc_face_normals(glove, faces=glove.faces)
    put('dark', kit.move(glove, X - 0.002))
    # The gold bars over the glove's back (+x): a long bar down each finger's bone and a short
    # separate block over each knuckle, black glove showing between them.
    back = X - 0.002 + GLOVE_T / 2
    for z in FINGER_ZS:
        put('plate', kit.box(0.005, 0.034, 0.0105, at=(back, 0.838, z), bevel=0.0014))
        put('plate', kit.box(0.0055, 0.011, 0.0115, at=(back - 0.001, PALM_Y + 0.006, z), bevel=0.0016))
    # Four fingers close together, gently curled toward the palm, the middle ones longest.
    lengths = (0.078, 0.088, 0.085, 0.072)
    for z, length in zip(FINGER_ZS, lengths):
        curl = [math.radians(a) for a in (8, 22, 36)]
        dirs = [(-math.sin(a), -math.cos(a), 0) for a in curl]
        digit(put, (X - 0.002, PALM_Y + 0.002, z), dirs, [length * s for s in (0.40, 0.33, 0.27)], FINGER_R)
    # The thumb, seated in the palm's front edge, lying down and in toward the fingers.
    seat = Vector((X - 0.010, 0.846, GLOVE_W / 2 - 0.004))
    put('dark', kit.move(kit.ball(0.014, segments=10, rings=6, squash=(0.75, 1.35, 0.85)), *seat))
    dirs = [(-0.34, -0.93, 0.08), (-0.50, -0.84, -0.14)]
    digit(put, seat + Vector((-0.002, -0.010, 0.004)), dirs, (0.034, 0.030), FINGER_R * 1.05)


def check(node, pieces):
    """Warns of anything of an arm nearer the body's axis than ARM_IN (the pauldron's hollow
    underside aside), and of a pauldron past its limits."""
    for mat, bm in pieces:
        lo, hi = kit.bounds(bm)
        if lo.x < M.ARM_IN - 1e-4:
            print('WARNING: arms:', node, mat, 'reaches in to x =', round(lo.x, 4))
        if hi.y > CAP_TOP + 1e-4 or hi.x > CAP_OUT + 1e-4:
            print('WARNING: arms:', node, mat, 'reaches', round(hi.x, 4), round(hi.y, 4))


def build(model):
    for node, maker in (('arm', upper), ('forearm', lower)):
        pieces = []
        maker(lambda mat, bm: pieces.append((mat, bm)))
        check(node, pieces)
        for mat, bm in pieces:
            right = kit.mirror(kit.copy(bm), 'x')
            model.add(node + '_left', mat, bm)
            model.add(node + '_right', mat, right)
