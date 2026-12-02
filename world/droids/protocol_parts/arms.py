# The protocol droid's arms: the big ribbed shoulder drums, the ribbed upper arms with their ladder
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
CAP_R = 0.0745                                              # the cap's radius about its axle (along x), at its crown
CAP_R_IN = 0.063                                            # and at its inner face: the crown falls toward the chest
CAP_ARC = 0.045                                             # the quarter round of its outer top corner
CAP_IN = 0.182                                              # its flat inner face, beside the chest
CAP_OUT = 0.282                                             # its outer edge, just past the arm's outer face
CAP_LOW = 0.030                                             # how far below the axle it wraps down front and back
CAP_TOP = 1.435                                             # the limit the torso builds to
RIB = 0.005                                                 # how far the drum's rim ribs stand proud
REACH = 0.300                                               # nothing of an arm goes further out than this
UPPER_R0 = 0.048                                            # the upper arm under the pauldron
UPPER_R1 = 0.046                                            # and above the elbow
UPPER_Y0 = 1.352                                            # its top, up inside the pauldron
UPPER_Y1 = 1.186                                            # its foot, over the elbow joint
ELBOW_R = 0.039                                             # the dark elbow ball on the axle: thinner than the arm
FORE_R = 0.050                                              # the forearm below the elbow: wider than the upper arm
FORE_R1 = 0.046                                             # and at the cuff
FORE_TOP = EY - 0.030                                       # where the forearm's tube leaves the ball
CUFF_H = 0.042                                              # the bracelet cuff, up from the wrist
CUFF_R = 0.0455                                             # its dark band
CUFF_RIB = 0.0500                                           # and its three bold raised ribs
PALM_Y = 0.800                                              # the knuckle line, where the fingers start
GLOVE_W = 0.084                                             # the hand front to back
GLOVE_T = 0.036                                             # and palm to back
FINGER_R = 0.0098                                           # a finger's ring radius at the knuckle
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
        last = i == len(lengths) - 1
        tip = ri * (0.88 if not last else 0.80)
        end = [(0, -seg), (tip * 0.60, -seg + 0.0012), (tip, -seg + 0.0045)] if last else [(0, -seg + 0.0020), (tip, -seg + 0.0020)]
        piece = kit.lathe(end + [(ri, -0.0060), (ri * 1.14, -0.0045), (ri * 1.14, -0.0030), (0, -0.0025)], segments=6)
        kit.scale(piece, x=0.90)                            # a little flat palm to back
        aim(piece, d)
        put('plate', kit.move(piece, *at))
        at = at + Vector(d).normalized() * seg
        path.append(at.copy())
    put('dark', kit.tube([p for p in path[:-1]] + [path[-1] + (path[-2] - path[-1]).normalized() * 0.012], r * 0.66, segments=4, steps=1))


# ---------------------------------------------------------------------------------------------
# The upper arm node: pauldron, ribbed arm, ladder strip, wire, elbow hub and rods.

def bell(off, lo=0.0):
    """The cap's outline as (radius about the axle, x from its inner face): crowned over the arm,
    falling toward the inner face, its outer top corner a quarter circle bearing the three rim
    ribs. off(phi) moves the surface along its normal at phi degrees round the corner; points
    before lo degrees are left out."""
    # The corner's centre.
    cx, rc = CAP_OUT - CAP_ARC - RIB - CAP_IN, CAP_R - CAP_ARC
    crown = []
    for k in range(5):                                      # the crown, inner face to the corner
        x = cx * k / 4
        fall = max(0.0, (X - CAP_IN - x) / (X - CAP_IN))
        crown.append((CAP_R - (CAP_R - CAP_R_IN) * fall * fall, x))
    arc = []
    for phi, d in off:
        if phi >= lo:
            a = math.radians(phi)
            arc.append((rc + (CAP_ARC + d) * math.cos(a), cx + (CAP_ARC + d) * math.sin(a)))
    return crown, arc, cx + CAP_ARC


def rim(depth):
    """The corner's surface offsets: three raised ribs RIB proud with grooves sunk depth between,
    each step taken as a pair of points at one angle."""
    out = [(phi, 0.0) for phi in range(0, 42, 7)]
    for k in range(3):                                      # rib, then groove: 9 and 5 degrees
        p = 42 + 14 * k
        out += [(p, -depth), (p + 0.4, RIB), (p + 8.6, RIB), (p + 9, -depth), (p + 13.6, -depth)]
    return out + [(84, 0.0), (90, 0.0)]


def pauldron():
    """The shoulder cap: a rounded bell on the shoulder axle (along x), a half round seen from the
    side, crowned over the arm seen from the front, its outer top corner rounded and wrapped by
    three bold ribs with dark grooves between. Returns the plate cap, the dark core showing in
    its grooves, and the dark skin of its underside."""
    crown, arc, end = bell(rim(0.0035))
    first = crown[0][0]
    plate = [(0, 0), (first - 0.006, 0), (first - 0.0015, 0.0035)] + crown[1:] + arc + [(0, end)]
    core_crown, core_arc, _ = bell([(p, -0.0012) for p in range(38, 91, 8)] + [(90, -0.0012)], lo=38)
    core = [(0, core_arc[0][1])] + core_arc + [(0, core_arc[-1][1])]
    # Each piece is built about y and laid with its axis along +x on the shoulder axle.
    place = lambda bm: kit.move(kit.turn(bm, 'z', -90.0), CAP_IN, SY, 0)
    below = lambda h: kit.box(0.14, 0.20, 0.20, at=(X, SY - CAP_LOW + h, 0), bevel=0.0)
    cap = place(kit.lathe(plate, segments=24))
    skin = kit.carve(kit.copy(cap), kit.box(0.14, 0.003, 0.20, at=(X, SY - CAP_LOW + 0.0015, 0), bevel=0.0), keep='INTERSECT')
    kit.scale(skin, x=0.97, z=0.97, about=(X, 0, 0))
    return (kit.carve(cap, below(0.10), keep='INTERSECT'), kit.carve(place(kit.lathe(core, segments=16)), below(0.10), keep='INTERSECT'),
            kit.move(skin, 0, -0.003, 0))


def upper(put):
    cap, grooves, underside = pauldron()
    put('plate', cap)
    put('dark', grooves)
    # The dark underside of the cap and the axle at the armpit, between the cap and the chest.
    put('dark', underside)
    put('joint', kit.cylinder(0.030, 0.026, at=(M.ARM_IN + 0.013, SY, 0), axis='x', segments=14, bevel=0.002))
    put('joint', kit.cylinder(0.036, 0.040, at=(X, SY - 0.030, 0), segments=14, bevel=0.002))

    # The upper arm: eight lengthwise plate staves over a dark core, the core showing in the seams.
    put('dark', kit.cylinder(0.040, UPPER_Y0 - UPPER_Y1, at=(X, (UPPER_Y0 + UPPER_Y1) / 2, 0), segments=16, bevel=0.0))
    gap = math.radians(3.6)
    for k in range(8):
        mid = math.radians(90 + 45 * k)
        stave = kit.shell(kit.on_cone(UPPER_R1 - 0.004, UPPER_Y1 + 0.004, UPPER_R0 - 0.004, UPPER_Y0 - 0.004), mid - math.radians(22.5) + gap,
                          mid + math.radians(22.5) - gap, UPPER_Y1 + 0.004, SY - CAP_LOW + 0.004, depth=0.004, sink=0.003, chamfer=0.0015, nu=3, nv=1)
        put('plate', kit.move(stave, X))
    # A band at its foot, and the dark ribbed joint below it sinking into the forearm's ball.
    put('plate', kit.cylinder(UPPER_R1 + 0.0035, 0.012, at=(X, UPPER_Y1 + 0.002, 0), segments=20, bevel=0.002))
    put('joint', kit.cylinder(0.037, 0.036, at=(X, UPPER_Y1 - 0.018, 0), segments=14, bevel=0.002))
    for y in (UPPER_Y1 - 0.012, UPPER_Y1 - 0.026):
        put('joint', kit.cylinder(0.0405, 0.006, at=(X, y, 0), segments=16, bevel=0.0018))

    # The ladder strip on the outer stave: a dark channel framed by rails, with five rungs leaving
    # four bold rectangular slots.
    face = X + UPPER_R0
    ys = [1.318 - 0.023 * i for i in range(5)]
    mid = (ys[0] + ys[-1]) / 2
    put('dark', kit.box(0.004, ys[0] - ys[-1] + 0.006, 0.020, at=(face + 0.001, mid, 0), bevel=0.0006))
    for z in (-0.0125, 0.0125):
        put('plate', kit.box(0.008, ys[0] - ys[-1] + 0.012, 0.005, at=(face + 0.002, mid, z), bevel=0.0010))
    for y in ys:
        put('plate', kit.box(0.007, 0.006, 0.022, at=(face + 0.0015, y, 0), bevel=0.0010))

    # The wire down the seam behind the outer stave, clipped at top and foot.
    a = math.radians(112.5)
    at = lambda r, y: (X + r * math.sin(a), y, r * math.cos(a))
    put('joint', kit.tube([at(0.049, 1.325), at(0.052, 1.27), at(0.051, 1.22), at(0.048, 1.19)], 0.0030, segments=5, steps=3))
    for y in (1.300, 1.212):
        put('joint', kit.box(0.008, 0.007, 0.008, at=at(0.050, y), bevel=0.0012))

    # The elbow hub on the outer side, on the axle, with its stud: it stays put as the forearm turns.
    put('joint', kit.cylinder(0.022, 0.010, at=(X + ELBOW_R + 0.004, EY, 0), axis='x', segments=16, bevel=0.0018))
    put('plate', kit.cylinder(0.010, 0.006, at=(X + ELBOW_R + 0.011, EY, 0), axis='x', segments=12, bevel=0.0014))
    # The two short piston rods on the outer side, from a bracket on the arm down to the hub.
    put('joint', kit.box(0.009, 0.012, 0.046, at=(X + UPPER_R1 + 0.004, 1.214, 0), bevel=0.0018))
    for z in (-0.015, 0.015):
        put('joint', kit.cylinder(0.0045, 0.075, at=(X + UPPER_R1 + 0.006, 1.172, z), segments=6, bevel=0.0010))
        put('plate', kit.cylinder(0.0072, 0.026, at=(X + UPPER_R1 + 0.006, 1.196, z), segments=6, bevel=0.0012))


# ---------------------------------------------------------------------------------------------
# The forearm node: the elbow ball, forearm, cuff and hand.

def lower(put):
    # The forearm's round top: a ball on the elbow axle, so it shows no gap however far it bends.
    put('joint', kit.ball(ELBOW_R, at=(X, EY, 0), segments=16, rings=8))
    put('plate', kit.cylinder(ELBOW_R + 0.006, 0.008, at=(X, FORE_TOP + 0.004, 0), segments=20, bevel=0.002))
    # The forearm: a cylinder a little wider than the upper arm, tapering toward the cuff.
    fore_low = WY + CUFF_H - 0.004
    put('plate', kit.move(kit.lathe([(0, fore_low), (FORE_R1, fore_low), (FORE_R, fore_low + 0.10), (FORE_R, FORE_TOP - 0.003),
                                     (FORE_R - 0.003, FORE_TOP), (0, FORE_TOP)], segments=28), X))
    # A raised panel over its outer face, its edges the seams.
    panel = kit.shell(kit.on_cone(FORE_R1 + 0.0002, fore_low + 0.014, FORE_R - 0.0002, fore_low + 0.10), math.radians(35), math.radians(145),
                      fore_low + 0.014, FORE_TOP - 0.016, depth=0.0035, sink=0.002, chamfer=0.0015, nu=8, nv=3)
    put('plate', kit.move(panel, X))
    # The long diagonal seam across the front: a bold dark line.
    seam = []
    for i in range(9):
        t = i / 8
        a = math.radians(-50 + 90 * t)
        y = FORE_TOP - 0.02 - 0.12 * t
        r = FORE_R if y > fore_low + 0.10 else FORE_R1 + (FORE_R - FORE_R1) * (y - fore_low) / 0.10
        seam.append(kit.ring_point(r + 0.0004, a, y) + Vector((X, 0, 0)))
    put('dark', kit.tube(seam, 0.0022, segments=4, steps=1))
    # The rod along the outer face, held by three little collars (empire-012751).
    put('joint', kit.cylinder(0.0032, 0.150, at=(X + FORE_R + 0.004, 1.012, 0.012), segments=6, bevel=0.0005))
    for y in (1.072, 1.012, 0.952):
        put('plate', kit.cylinder(0.0045, 0.007, at=(X + FORE_R + 0.004, y, 0.012), segments=6, bevel=0.0009))

    # The bracelet cuff at the wrist: three bold ribs over a band.
    put('dark', kit.cylinder(CUFF_R, CUFF_H, at=(X, WY + CUFF_H / 2, 0), segments=20, bevel=0.002))
    for y in (WY + 0.006, WY + 0.021, WY + 0.036):
        put('plate', kit.cylinder(CUFF_RIB, 0.0095, at=(X, y, 0), segments=24, bevel=0.003))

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
    # The gold over the glove's back (+x): a bar down each finger's bone, black glove showing
    # between them, and one knuckle bar across all four.
    back = X - 0.002 + GLOVE_T / 2
    for z in FINGER_ZS:
        put('plate', kit.box(0.005, 0.034, 0.0105, at=(back, 0.838, z), bevel=0.0014))
    put('plate', kit.box(0.008, 0.013, GLOVE_W - 0.004, at=(back, PALM_Y + 0.006, 0), bevel=0.002))
    # Four fingers close together, gently curled toward the palm, the middle ones longest.
    lengths = (0.078, 0.088, 0.085, 0.072)
    for z, length in zip(FINGER_ZS, lengths):
        curl = [math.radians(a) for a in (12, 32, 56)]
        dirs = [(-math.sin(a), -math.cos(a), 0) for a in curl]
        digit(put, (X - 0.002, PALM_Y + 0.002, z), dirs, [length * s for s in (0.40, 0.33, 0.27)], FINGER_R)
    # The thumb, seated in the palm's front edge, lying down and in toward the fingers.
    seat = Vector((X - 0.010, 0.846, GLOVE_W / 2 - 0.004))
    put('dark', kit.move(kit.ball(0.014, segments=10, rings=6, squash=(0.75, 1.35, 0.85)), *seat))
    dirs = [(-0.42, -0.90, -0.04), (-0.62, -0.72, -0.30)]
    digit(put, seat + Vector((-0.002, -0.010, 0.004)), dirs, (0.034, 0.030), FINGER_R * 1.05)


def check(node, pieces):
    """Warns of anything of an arm nearer the body's axis than ARM_IN (the pauldron's hollow
    underside aside), and of a pauldron past its limits."""
    for mat, bm in pieces:
        lo, hi = kit.bounds(bm)
        if lo.x < M.ARM_IN - 1e-4:
            print('WARNING: arms:', node, mat, 'reaches in to x =', round(lo.x, 4))
        if hi.y > CAP_TOP + 1e-4 or hi.x > REACH + 1e-4:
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
