# The protocol droid's legs: the hip drum, thigh and knee (node "leg_<side>", turning at the hip)
# and the shin, ankle and foot (node "shin_<side>", bending at the knee). The left leg is built
# standing straight at x = +HIP_X, then copied across for the right; the right shin's plates are
# the accent finish. Shaped on the studio's front and rear photographs of the 3PO unit and
# a-new-hope-000326: a dark hip drum showing under the pelvis, a boxy tapered thigh of flat plates
# split by dark seams with a ribbed strap down the outer side and rods in an open channel on the
# inner, a knee block strapped across the front with a ringed disc outside and ribbing behind,
# tall seamed shin plates over a ribbed ankle ring, and a boot with a toe cap on a thick sole.
import math

from mathutils import Vector

import kit
from protocol_parts import measures as M

X = M.HIP_X                                                 # the leg's own line, left side
OUTER = math.pi / 2                                         # u of the leg's outer side (+x on the left leg)
GAP = 0.03                                                  # half a seam between two plates, as an angle (4 mm wide)
PLATE_UP = 0.004                                            # how far a plate stands proud of its skin
DEEP = 0.007                                                # how far the dark core sits under the skin

THIGH_N = 3.2                                               # a squared section with hard rounded corners
THIGH_LO, THIGH_HI = 0.555, 0.836                           # the plating's lower and upper edges
THIGH_BAND = 0.776                                          # the cross seam below the upper band of plates
THIGH_FIT_Y = 0.75                                          # above this the thigh keeps near THIGH_R of its line
FIT_SLACK = 0.004                                           # the room the pelvis leaves past THIGH_R
CHANNEL_IN = (-OUTER - 0.25, -OUTER + 0.25)                 # the open channel on the inner side, with rods
STRAP_OUT = (OUTER - 0.27, OUTER + 0.27)                    # the ribbed strap channel on the outer side
STRAP_RIBS = 7

HIP_DRUM_R = 0.045                                          # the hip drum about its axle along x
HIP_DRUM_HALF = 0.050

KNEE_R = 0.056                                              # the knee drum's radius about its axle along x
KNEE_HALF = 0.064                                           # half its width across, about the leg's line
KNEE_RIBS = 5                                               # rings round the drum, seen behind the knee
DISC_R = 0.042                                              # the ringed disc on the knee's outer side
DISC_T = 0.013                                              # and its thickness, keeping the leg within |x| = 0.18
SHIN_TOP = 0.52                                             # the shin's closed top, inside the knee drum
PLATE_LO, PLATE_HI = 0.172, 0.448                           # the shin plating's lower and upper edges
SHIN_BAND = 0.392                                           # the cross seam under the shin's upper band
ANKLE_LO, ANKLE_HI = 0.080, 0.158                           # the ribbed ankle ring
SOLE_H = 0.030                                              # the sole's thickness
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


def plates_round(skin, cuts, v0, v1, material, depth=PLATE_UP, nu=6, nv=2):
    """Plates on a skin between the angles in cuts, a seam 2 * GAP wide at every cut; a pair
    (a, b) in cuts leaves an open channel from a to b instead."""
    spans = []
    for (a, b) in zip(cuts, cuts[1:]):
        if not isinstance(a, tuple) and not isinstance(b, tuple):
            spans.append((a + GAP, b - GAP))
        else:
            spans.append(((a[1] if isinstance(a, tuple) else a) + GAP, (b[0] if isinstance(b, tuple) else b) - GAP))
    return [(material, kit.shell(skin, u0, u1, v0, v1, depth=depth, sink=DEEP + 0.001, chamfer=0.003, nu=nu, nv=nv)) for u0, u1 in spans]


def bolt(p, axis):
    """A hex bolt head standing on a plate at p."""
    return ('joint', kit.cylinder(0.0055, 0.008, at=tuple(p), axis=axis, segments=6, bevel=0.0012))


# ---------------------------------------------------------------------------------------------
# The hip: a dark ribbed drum on the hip axle, showing between the pelvis rim and the thigh.

def hip():
    drum = ribbed_drum(HIP_DRUM_R, HIP_DRUM_HALF, 3, 0.006, 0.008, 12)
    pieces = [('joint', kit.move(drum, 0, M.HIP_Y, 0))]
    pieces.append(('joint', kit.cylinder(0.024, 0.12, at=(0, M.HIP_Y, 0), axis='x', segments=12, bevel=0.003)))  # the axle
    for side in (-1, 1):                                                                                         # the yoke cheeks down onto the thigh
        pieces.append(('dark', kit.box(0.010, 0.05, 0.05, at=(side * (HIP_DRUM_HALF + 0.004), M.HIP_Y - 0.028, 0), bevel=0.003)))
    return pieces


# ---------------------------------------------------------------------------------------------
# The thigh: a tapered squared shell of flat plates over a dark core, split by vertical seams
# front and back and a cross seam under the upper band, a ribbed strap down the outer side and
# rods in an open channel down the inner.

THIGH = [                                                   # the plating's skin, bottom first, about the leg's line
    {'y': THIGH_LO - 0.01, 'rx': 0.056, 'rz': 0.050, 'n': THIGH_N},
    {'y': 0.65, 'rx': 0.061, 'rz': 0.055, 'n': THIGH_N},
    {'y': 0.75, 'rx': 0.066, 'rz': 0.059, 'n': THIGH_N},
    {'y': THIGH_HI + 0.006, 'rx': 0.068, 'rz': 0.061, 'n': THIGH_N},
]
THIGH_CUTS = [CHANNEL_IN, 0.0, STRAP_OUT, math.pi, (CHANNEL_IN[0] + 2 * math.pi, CHANNEL_IN[1] + 2 * math.pi)]


def thigh():
    """The core, the plates with seams between them, the strap ribs, the rods and the bolts.
    Gives back [(material, bmesh)] about x = 0."""
    core = kit.loft(shrunk(THIGH, DEEP), segments=16)
    pieces = [('dark', core)]                               # shows in the seams and the channels
    skin = on_loft(THIGH)
    pieces += plates_round(skin, THIGH_CUTS, THIGH_LO, THIGH_BAND, 'plate', nu=4, nv=2)
    pieces += plates_round(skin, THIGH_CUTS, THIGH_BAND + 0.010, THIGH_HI, 'plate', depth=PLATE_UP + 0.0015, nu=4, nv=1)
    for i in range(STRAP_RIBS):                             # the ribbed strap down the outer side
        y = THIGH_LO + 0.018 + i * (THIGH_HI - THIGH_LO - 0.036) / (STRAP_RIBS - 1)
        s = section_at(THIGH, y)
        pieces.append(('plate', kit.box(0.014, 0.011, 0.036, at=(s['rx'] - 0.003, y, 0), bevel=0.0)))
    for z in (-0.011, 0.011):                               # the rods in the inner channel
        low, high = section_at(THIGH, THIGH_LO), section_at(THIGH, THIGH_HI)
        pieces.append(('joint', kit.tube([(-(low['rx'] - DEEP), THIGH_LO - 0.01, z), (-(high['rx'] - DEEP), THIGH_HI + 0.004, z)], 0.0055, segments=8, steps=1)))
    for u in (-0.55, 0.55):                                 # bolts at the corners of the front plates
        for v in (THIGH_LO + 0.02, THIGH_HI - 0.022):
            pieces.append(bolt(skin(u, v, PLATE_UP + 0.002), 'z'))
    return pieces


# ---------------------------------------------------------------------------------------------
# The knee: a dark ribbed drum on the axle along x, a block strapped across the front by three
# raised bands, a ringed disc with a stud on the outer side and an axle cap on the inner.

def knee():
    y = M.KNEE_Y
    drum = ribbed_drum(KNEE_R, KNEE_HALF, KNEE_RIBS, 0.007, 0.010, 12)
    pieces = [('joint', kit.move(drum, 0, y, 0))]
    pieces.append(('dark', kit.box(2 * KNEE_HALF - 0.006, 0.100, 0.040, at=(0, y, 0.030), bevel=0.006)))                            # the block
    for dy in (-0.032, 0.0, 0.032):                                                                                                 # the strap bands across its front
        pieces.append(('plate', kit.box(2 * KNEE_HALF + 0.002, 0.022, 0.022, at=(0, y + dy, 0.043), bevel=0.004)))
    disc = kit.lathe([(0, 0.0), (DISC_R, 0.0), (DISC_R, 0.004), (DISC_R - 0.004, 0.006),                                            # the outer ring
                      (DISC_R - 0.010, 0.006), (DISC_R - 0.010, 0.002), (DISC_R - 0.016, 0.002),                                    # a sunk groove
                      (DISC_R - 0.016, 0.009), (DISC_R - 0.025, 0.009),                                                             # the inner ring
                      (0.010, 0.009), (0.010, 0.012), (0.006, DISC_T), (0, DISC_T)], segments=14)                                   # and the stud
    kit.turn(disc, 'z', -90)
    pieces.append(('plate', kit.move(disc, KNEE_HALF - 0.0005, y, 0)))
    pieces.append(('dark', kit.cylinder(DISC_R - 0.009, 0.006, at=(KNEE_HALF + 0.002, y, 0), axis='x', segments=14, bevel=0.001)))  # the groove's floor
    pieces.append(('joint', kit.cylinder(0.034, 0.006, at=(-KNEE_HALF - 0.002, y, 0), axis='x', segments=16, bevel=0.0015)))        # axle cap, inner side
    for x in (-0.025, 0.025):                                                                                                       # rods behind the knee
        pieces.append(('joint', kit.cylinder(0.007, 0.07, at=(x, y + 0.045, -0.046), segments=6, bevel=0.002)))
    return pieces


# ---------------------------------------------------------------------------------------------
# The shin: a closed top hidden in the knee drum, the calf swelling behind, plating in two halves
# with a seam up the front and the back and a cross seam under the upper band, the ribbed ankle
# ring and the foot.

SHIN = [                                                    # bottom first; the calf bows out behind
    {'y': ANKLE_HI - 0.005, 'rx': 0.039, 'rz': 0.040, 'cz': 0.000, 'n': 2.6},
    {'y': 0.20, 'rx': 0.043, 'rz': 0.045, 'cz': -0.002, 'n': 2.6},
    {'y': 0.28, 'rx': 0.052, 'rz': 0.056, 'cz': -0.006, 'n': 2.6},
    {'y': 0.36, 'rx': 0.057, 'rz': 0.061, 'cz': -0.008, 'n': 2.6},
    {'y': 0.43, 'rx': 0.056, 'rz': 0.059, 'cz': -0.005, 'n': 2.6},
    {'y': 0.48, 'rx': 0.053, 'rz': 0.055, 'cz': -0.002, 'n': 2.6},
    {'y': SHIN_TOP, 'rx': 0.049, 'rz': 0.050, 'cz': 0.000, 'n': 2.6},
]
SHIN_CUTS = [-math.pi, 0.0, OUTER, math.pi]


def ankle():
    """The ribbed ankle ring, a stack of three fat washers."""
    ribs = [(0.030, ANKLE_LO)]
    count = 3
    step = (ANKLE_HI - ANKLE_LO) / count
    for i in range(count):
        y0 = ANKLE_LO + i * step
        ribs += [(0.031, y0 + step * 0.08), (0.046, y0 + step * 0.3), (0.046, y0 + step * 0.7), (0.031, y0 + step * 0.92)]
    ribs += [(0.031, ANKLE_HI), (0, ANKLE_HI)]
    return ('joint', kit.lathe([(0, ANKLE_LO)] + ribs, segments=10))


def shin():
    """Gives back [(material or 'shin', bmesh)]; 'shin' is the plating in the accent on the right."""
    pieces = [('dark', kit.loft(shrunk(SHIN, DEEP), segments=16))]
    skin = on_loft(SHIN)
    pieces += plates_round(skin, SHIN_CUTS, PLATE_LO, SHIN_BAND, 'shin', nu=4, nv=3)
    pieces += plates_round(skin, SHIN_CUTS, SHIN_BAND + 0.010, PLATE_HI, 'shin', depth=PLATE_UP + 0.0015, nu=4, nv=1)
    pieces.append(('shin', kit.shell(skin, -math.pi, math.pi, PLATE_LO - 0.016, PLATE_LO - 0.004, depth=PLATE_UP + 0.002, sink=DEEP + 0.001, chamfer=0.002, nu=12, nv=1)))  # cuff above the ankle
    for u in (-0.6, 0.6):                                                                                                                                                   # bolts at the upper band's front corners
        pieces.append(bolt(skin(u, SHIN_BAND + 0.028, PLATE_UP + 0.003), 'z'))
    pieces.append(ankle())
    pieces += foot()
    return pieces


BOOT = [                                                    # the boot above the sole, bottom first, about the leg's line
    {'y': SOLE_H - 0.002, 'rx': 0.048, 'rz': FOOT_RZ - 0.008, 'cz': FOOT_CZ, 'n': 2.4},
    {'y': 0.044, 'rx': 0.048, 'rz': FOOT_RZ - 0.010, 'cz': FOOT_CZ - 0.001, 'n': 2.4},
    {'y': 0.060, 'rx': 0.046, 'rz': 0.110, 'cz': 0.036, 'n': 2.3},
    {'y': 0.076, 'rx': 0.043, 'rz': 0.085, 'cz': 0.018, 'n': 2.2},
    {'y': 0.092, 'rx': 0.038, 'rz': 0.058, 'cz': 0.005, 'n': 2.1},
    {'y': 0.104, 'rx': 0.032, 'rz': 0.040, 'cz': 0.000, 'n': 2.0},
    {'y': 0.110, 'rx': 0.018, 'rz': 0.022, 'cz': 0.000, 'n': 2.0},
]


def foot():
    """The boot, its toe cap behind a dark seam across the instep, a heel counter and the thick
    dark sole flat on y = 0."""
    rx, rz = M.FOOT_W / 2, FOOT_RZ
    b = 0.004
    sole = kit.loft([{'y': 0.0, 'rx': rx - b, 'rz': rz - b, 'cz': FOOT_CZ, 'n': 2.6},
                     {'y': b, 'rx': rx, 'rz': rz, 'cz': FOOT_CZ, 'n': 2.6},
                     {'y': SOLE_H - b, 'rx': rx, 'rz': rz, 'cz': FOOT_CZ, 'n': 2.6},
                     {'y': SOLE_H, 'rx': rx - b, 'rz': rz - b, 'cz': FOOT_CZ, 'n': 2.6}], segments=20)
    pieces = [('dark', sole), ('shin_foot', kit.loft(BOOT, segments=20))]
    skin = on_loft(BOOT)
    pieces.append(('shin_foot', kit.shell(skin, -1.25, 1.25, SOLE_H, 0.060, depth=0.006, sink=0.004, chamfer=0.003, nu=8, nv=2)))                   # toe cap
    pieces.append(('dark', kit.shell(skin, -1.05, 1.05, 0.060, 0.066, depth=0.0025, sink=0.004, chamfer=0.001, nu=6, nv=1)))                        # the seam across the instep
    pieces.append(('shin_foot', kit.shell(skin, math.pi - 0.9, math.pi + 0.9, SOLE_H, 0.054, depth=0.004, sink=0.004, chamfer=0.002, nu=4, nv=1)))  # heel counter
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
                if node == 'leg' and y > THIGH_FIT_Y and math.hypot(x - X, z) > M.THIGH_R + FIT_SLACK + 1e-4:
                    print('WARNING: legs thigh past THIGH_R at', tuple(round(c, 4) for c in v.co))
                    return


def build(model):
    parts = {'leg': hip() + thigh() + knee(), 'shin': shin()}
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
