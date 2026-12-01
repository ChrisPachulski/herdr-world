# The protocol droid's legs: the thigh and knee (node "leg_<side>", turning at the hip) and the
# shin, ankle and foot (node "shin_<side>", bending at the knee). The left leg is built standing
# straight at x = +HIP_X, then copied across for the right; the right shin's plates are bare silver.
# Shaped on the film's head-on and rear views of the 3PO unit: full rounded thighs that nearly meet
# under the pelvis, a wide ribbed knee drum with a disc on its outer side, a real calf and a
# rounded boot on a thick sole.
import math

from mathutils import Vector

import kit
from protocol_parts import measures as M

X = M.HIP_X                                                 # the leg's own line, left side
SEAM = 0.10                                                 # the gap between two plates, as an angle round the limb
PLATE_UP = 0.0025                                           # how far a plate stands proud of the core under it
OUTER = math.pi / 2                                         # u of the leg's outer side (+x on the left leg)

THIGH_TOP = 0.93                                            # the rounded top, up inside the pelvis
THIGH_N = 2.3                                               # a rounded-square section
THIGH_FIT_Y = 0.75                                          # above this the thigh keeps within THIGH_R of its line
STRAP_HALF = 0.18                                           # the ribbed side strap's half width, as an angle
STRAP_Y0, STRAP_Y1 = 0.60, 0.86                             # and its extent up the thigh
STRAP_RIBS = 4

KNEE_R = 0.061                                              # the knee drum's radius about its axle along x
KNEE_HALF = 0.066                                           # half its width across, about the leg's line
KNEE_RIBS = 6                                               # raised rings round the drum
DISC_R = 0.040                                              # the round disc on the knee's outer side
DISC_T = 0.0095                                             # and its thickness, keeping the leg within |x| = 0.18
SHIN_TOP = 0.52                                             # the shin's closed top, inside the knee drum
PLATE_LO, PLATE_HI = 0.165, 0.445                           # the shin plating's lower and upper edges
ANKLE_LO, ANKLE_HI = 0.088, 0.16                            # the ribbed ankle ring
SOLE_H = 0.024                                              # the sole's thickness
FOOT_CZ = (0.19 - 0.08) / 2                                 # the middle of the foot, front to back
FOOT_RZ = M.FOOT_L / 2


def lerp(a, b, t):
    return a + (b - a) * t


def section_at(sections, y):
    """The section of a loft at height y, its numbers taken in a straight line between the two
    sections either side."""
    low = sections[0]
    for high in sections[1:]:
        if y <= high['y'] or high is sections[-1]:
            t = 0.0 if high['y'] == low['y'] else min(1.0, max(0.0, (y - low['y']) / (high['y'] - low['y'])))
            return {k: lerp(low.get(k, d), high.get(k, d), t) for k, d in (('rx', 0), ('rz', 0), ('cx', 0), ('cz', 0), ('n', 2.0))}
        low = high
    return dict(low)


def on_loft(sections):
    """For kit.shell(): u is the angle round +y from the front, v is y, on the skin kit.loft() puts
    over the same sections; off is taken along the skin's own normal."""
    def point(u, v):
        s = section_at(sections, v)
        x, z = kit.superpoint(s['rx'], s['rz'], u, s['n'])
        return Vector((s['cx'] + x, v, s['cz'] + z)), Vector((s['cx'], v, s['cz']))

    def surface(u, v, off):
        p, middle = point(u, v)
        if off == 0.0:
            return p
        du = point(u + 1e-4, v)[0] - point(u - 1e-4, v)[0]
        dv = point(u, v + 1e-4)[0] - point(u, v - 1e-4)[0]
        normal = du.cross(dv).normalized()
        if normal.dot(p - middle) < 0:
            normal = -normal
        return p + normal * off
    return surface


def shrunk(sections, by):
    return [dict(s, rx=s['rx'] - by, rz=s['rz'] - by) for s in sections]


def ribbed_drum(r, half, ribs, groove, end, segments):
    """A drum about the x axis, 2 * half wide, plain bands of width end at both ends and raised
    rings between, each ring standing groove proud of the hollows beside it."""
    b = 0.004
    profile = [(0, -half), (r - b, -half), (r, -half + b), (r, -half + end)]
    pitch = (2 * half - 2 * end) / ribs
    for i in range(ribs):
        y0 = -half + end + i * pitch
        profile += [(r - groove, y0 + pitch * 0.25), (r, y0 + pitch * 0.55), (r, y0 + pitch * 0.85)]
    profile += [(r - groove, half - end), (r, half - end + 0.001), (r, half - b), (r - b, half), (0, half)]
    bm = kit.lathe(profile, segments=segments)
    kit.turn(bm, 'z', -90)                                  # its axis from y round onto x
    return bm


# ---------------------------------------------------------------------------------------------
# The thigh: full and rounded, nearly meeting its fellow under the pelvis, tapering to the knee;
# a front plate and a back plate with a ribbed strap down each side between them.

THIGH = [                                                   # the plating's skin, bottom first, about the leg's line
    {'y': 0.52, 'rx': 0.060, 'rz': 0.054, 'n': THIGH_N},
    {'y': 0.60, 'rx': 0.0625, 'rz': 0.057, 'n': THIGH_N},
    {'y': 0.70, 'rx': 0.068, 'rz': 0.062, 'n': THIGH_N},
    {'y': 0.80, 'rx': 0.0735, 'rz': 0.066, 'n': THIGH_N},
    {'y': 0.89, 'rx': 0.0755, 'rz': 0.067, 'n': THIGH_N},
]
THIGH_CAP = [                                               # the rounded top above the plating
    {'y': 0.905, 'rx': 0.071, 'rz': 0.063, 'n': 2.2},
    {'y': 0.918, 'rx': 0.058, 'rz': 0.052, 'n': 2.1},
    {'y': 0.926, 'rx': 0.038, 'rz': 0.034, 'n': 2.0},
    {'y': THIGH_TOP, 'rx': 0.012, 'rz': 0.012, 'n': 2.0},
]


def thigh():
    """The core, the plates with seams between them, the ribbed straps down both sides and the hip
    axle. Gives back [(material, bmesh)] about x = 0."""
    core = kit.loft(shrunk(THIGH, 0.003), segments=20)
    pieces = [('joint', core)]                              # shows in the seams and the side channels
    pieces.append(('plate', kit.loft(THIGH[-1:] + THIGH_CAP, segments=20)))   # the rounded top
    skin = on_loft(THIGH)
    front = (-OUTER + STRAP_HALF + SEAM / 2, OUTER - STRAP_HALF - SEAM / 2)
    back = (OUTER + STRAP_HALF + SEAM / 2, 3 * OUTER - STRAP_HALF - SEAM / 2)
    for u0, u1 in (front, back):                            # the long front and back plates
        pieces.append(('plate', kit.shell(skin, u0, u1, 0.545, 0.889, depth=PLATE_UP, sink=0.006, chamfer=0.002, nu=8, nv=3)))
    u0, u1 = front                                          # the upper front plate, lapped over the long one below the hip
    pieces.append(('plate', kit.shell(skin, u0 + 0.22, u1 - 0.22, 0.775, 0.889, depth=PLATE_UP + 0.0012, sink=0.006, chamfer=0.002, nu=6, nv=1)))
    for u in (OUTER, -OUTER):                               # the ribbed strap in the dark channel down each side
        side = 1 if u > 0 else -1
        for i in range(STRAP_RIBS):
            y = STRAP_Y0 + 0.014 + i * (STRAP_Y1 - STRAP_Y0 - 0.028) / (STRAP_RIBS - 1)
            s = section_at(THIGH, y)
            pieces.append(('plate', kit.box(0.007, 0.0085, 2 * s['rz'] * math.sin(STRAP_HALF) * 1.1, at=(side * (s['rx'] - 0.001), y, 0), bevel=0.0015)))
    pieces.append(('joint', kit.cylinder(0.026, 0.118, at=(0, M.HIP_Y, 0), axis='x', segments=12, bevel=0.003)))   # hip axle
    return pieces


# ---------------------------------------------------------------------------------------------
# The knee: a wide drum on the axle along x, ribbed all round and standing out past thigh and
# shin, a stepped round disc on its outer side and an axle cap on the inner.

def knee():
    y = M.KNEE_Y
    drum = ribbed_drum(KNEE_R, KNEE_HALF, KNEE_RIBS, 0.0045, 0.014, 18)
    pieces = [('plate', kit.move(drum, 0, y, 0))]
    disc = kit.lathe([(0, 0.0), (DISC_R, 0.0), (DISC_R, 0.003), (DISC_R - 0.005, 0.0045),        # the disc on the outer side
                      (DISC_R - 0.012, 0.0045), (DISC_R - 0.013, 0.0065), (DISC_R - 0.024, 0.0065),  # in concentric steps
                      (0.011, 0.0065), (0.011, 0.0085), (0.007, DISC_T), (0, DISC_T)], segments=20)  # and the stud
    kit.turn(disc, 'z', -90)
    pieces.append(('plate', kit.move(disc, KNEE_HALF - 0.0005, y, 0)))
    pieces.append(('joint', kit.cylinder(0.034, 0.005, at=(-KNEE_HALF - 0.002, y, 0), axis='x', segments=16, bevel=0.0015)))  # axle cap, inner side
    return pieces


# ---------------------------------------------------------------------------------------------
# The shin: a closed top hidden in the knee drum, the calf swelling behind, plating in two halves
# with a ridge down the front and a seam up the back, the ribbed ankle ring and the foot.

SHIN = [                                                    # bottom first; the calf bows out behind
    {'y': ANKLE_HI - 0.005, 'rx': 0.039, 'rz': 0.040, 'cz': 0.000, 'n': 2.3},
    {'y': 0.20, 'rx': 0.043, 'rz': 0.045, 'cz': -0.002, 'n': 2.3},
    {'y': 0.28, 'rx': 0.052, 'rz': 0.056, 'cz': -0.006, 'n': 2.3},
    {'y': 0.36, 'rx': 0.058, 'rz': 0.062, 'cz': -0.008, 'n': 2.3},
    {'y': 0.43, 'rx': 0.057, 'rz': 0.060, 'cz': -0.005, 'n': 2.3},
    {'y': 0.48, 'rx': 0.054, 'rz': 0.056, 'cz': -0.002, 'n': 2.3},
    {'y': SHIN_TOP, 'rx': 0.050, 'rz': 0.051, 'cz': 0.000, 'n': 2.3},
]
RIDGE = 0.045                                               # half the front ridge's width, as an angle


def shin():
    """Gives back [(material or 'shin', bmesh)]; 'shin' is the plating that is silver on the right."""
    pieces = [('joint', kit.loft(shrunk(SHIN, 0.003), segments=20))]
    skin = on_loft(SHIN)
    for u0, u1 in ((RIDGE + 0.02, math.pi - SEAM / 2), (-math.pi + SEAM / 2, -RIDGE - 0.02)):   # the two halves
        pieces.append(('shin', kit.shell(skin, u0, u1, PLATE_LO, PLATE_HI, depth=PLATE_UP, sink=0.004, chamfer=0.002, nu=8, nv=4)))
    pieces.append(('shin', kit.shell(skin, -RIDGE, RIDGE, PLATE_LO + 0.01, PLATE_HI - 0.004, depth=PLATE_UP + 0.0035, sink=0.004, chamfer=0.002, nu=1, nv=4)))  # ridge
    pieces.append(('shin', kit.shell(skin, -math.pi, math.pi, PLATE_LO - 0.012, PLATE_LO - 0.002, depth=PLATE_UP + 0.001, sink=0.004, chamfer=0.0015, nu=12, nv=1)))  # cuff above the ankle
    ribs = [(0.030, ANKLE_LO)]                              # the ribbed ankle ring, a stack of washers
    count = 4
    step = (ANKLE_HI - ANKLE_LO) / count
    for i in range(count):
        y0 = ANKLE_LO + i * step
        ribs += [(0.034, y0 + step * 0.1), (0.041, y0 + step * 0.35), (0.041, y0 + step * 0.7)]
    ribs += [(0.034, ANKLE_HI), (0, ANKLE_HI)]
    pieces.append(('joint', kit.lathe([(0, ANKLE_LO)] + ribs, segments=12)))
    pieces += foot()
    return pieces


BOOT = [                                                    # the boot above the sole, bottom first, about the leg's line
    {'y': SOLE_H - 0.002, 'rx': 0.049, 'rz': FOOT_RZ - 0.006, 'cz': FOOT_CZ, 'n': 2.3},
    {'y': 0.040, 'rx': 0.049, 'rz': FOOT_RZ - 0.008, 'cz': FOOT_CZ - 0.001, 'n': 2.3},
    {'y': 0.058, 'rx': 0.047, 'rz': 0.112, 'cz': 0.036, 'n': 2.3},
    {'y': 0.076, 'rx': 0.043, 'rz': 0.085, 'cz': 0.018, 'n': 2.2},
    {'y': 0.092, 'rx': 0.038, 'rz': 0.058, 'cz': 0.005, 'n': 2.1},
    {'y': 0.104, 'rx': 0.032, 'rz': 0.040, 'cz': 0.000, 'n': 2.0},
    {'y': 0.110, 'rx': 0.018, 'rz': 0.022, 'cz': 0.000, 'n': 2.0},
]


def foot():
    """The boot, its toe cap, a heel counter and the thick sole flat on y = 0."""
    rx, rz = M.FOOT_W / 2, FOOT_RZ
    b = 0.003
    sole = kit.loft([{'y': 0.0, 'rx': rx - b, 'rz': rz - b, 'cz': FOOT_CZ, 'n': 2.6},
                     {'y': b, 'rx': rx, 'rz': rz, 'cz': FOOT_CZ, 'n': 2.6},
                     {'y': SOLE_H - b, 'rx': rx, 'rz': rz, 'cz': FOOT_CZ, 'n': 2.6},
                     {'y': SOLE_H, 'rx': rx - b, 'rz': rz - b, 'cz': FOOT_CZ, 'n': 2.6}], segments=20)
    pieces = [('dark', sole), ('shin_foot', kit.loft(BOOT, segments=24))]
    skin = on_loft(BOOT)
    pieces.append(('shin_foot', kit.shell(skin, -1.2, 1.2, SOLE_H, 0.056, depth=0.0035, sink=0.004, chamfer=0.002, nu=6, nv=2)))       # toe cap
    pieces.append(('shin_foot', kit.shell(skin, math.pi - 0.9, math.pi + 0.9, SOLE_H, 0.05, depth=0.0025, sink=0.004, chamfer=0.002, nu=4, nv=1)))  # heel counter
    return pieces


def fit_check(parts):
    """Warns when the leg leaves the room the other parts leave it."""
    for node, pieces in parts.items():
        for _, bm in pieces:
            for v in bm.verts:
                x, y, z = v.co
                if not 0.012 - 1e-4 <= x <= 0.18 + 1e-4 or y < -1e-6:
                    print('WARNING: legs', node, 'out of bounds at', tuple(round(c, 4) for c in v.co))
                    return
                if node == 'leg' and y > THIGH_FIT_Y and math.hypot(x - X, z) > M.THIGH_R + 1e-4:
                    print('WARNING: legs thigh past THIGH_R at', tuple(round(c, 4) for c in v.co))
                    return


def build(model):
    parts = {'leg': thigh() + knee(), 'shin': shin()}
    for pieces in parts.values():
        for _, bm in pieces:
            kit.move(bm, X, 0, 0)
    fit_check(parts)
    for node, pieces in parts.items():
        for material, bm in pieces:
            right = kit.mirror(kit.copy(bm), 'x')
            left_mat = {'shin': 'plate', 'shin_foot': 'plate'}.get(material, material)
            right_mat = {'shin': 'accent', 'shin_foot': 'plate'}.get(material, material)
            model.add(node + '_left', left_mat, bm)
            model.add(node + '_right', right_mat, right)
