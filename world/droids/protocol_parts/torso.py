# The protocol droid's torso: the deep chest with its sternum V, full pectoral swells and ringed chest
# disc on a raised arched bib, its top sloping up like shoulders into the five stacked collar rings
# and their two cable struts, the shoulder axles, the vent plate standing proud on the back, the band
# of exposed wiring at the midriff and the pelvis shell round the hip axle: a front scoop whose lower
# edge sweeps in one S from each hip to the crotch point, ribbed with swooping ridges, flaring at the
# hips, and a rounded seat plate behind with a V-shaped upper edge. Node "torso", pivot
# (0, HIP_Y, 0). Frames: a-new-hope-011218 and 001859 (front), empire-002949 and 003144 (disc, wire
# band, pelvis), the studio front and rear photographs and a-new-hope-002813 (pelvis, seat, back
# plate), jedi-001546 and a-new-hope-004737 (back plate, depth).
import math
import random

import bmesh
from mathutils import Vector

import kit
from protocol_parts import measures as M

NODE = 'torso'
TOP_Y = 1.465                                               # the collar's top: the head begins here
CHEST_N = 3.2                                               # the chest's front section: a rounded square
CHEST_BACK_N = 2.6                                          # its back: rounder
WAIST_SECTION = (0.122, 0.086, 3.0)                         # the midriff's dark core: half width, half depth, power

# The chest's sections, bottom to top: y, half width, half depth to the front, half depth to the back.
# About 0.25 deep at the pecs; the top rows slope in and up to the collar like shoulders.
CHEST = [(1.130, 0.130, 0.098, 0.096),
         (1.160, 0.140, 0.106, 0.103),
         (1.200, 0.150, 0.113, 0.110),
         (1.250, 0.158, 0.118, 0.116),
         (1.300, 0.163, 0.121, 0.120),
         (1.340, 0.166, 0.122, 0.121),
         (1.370, 0.166, 0.120, 0.119),
         (1.390, 0.160, 0.115, 0.114),
         (1.405, 0.147, 0.105, 0.104),
         (1.416, 0.126, 0.092, 0.090),
         (1.424, 0.100, 0.079, 0.077),
         (1.429, 0.074, 0.066, 0.064)]


def smooth(t):
    """0 to 1 eased at both ends, held outside [0, 1]."""
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def table(rows, y, col):
    """A column of a table of sections, read at y (straight between rows, held past the ends)."""
    if y <= rows[0][0]:
        return rows[0][col]
    for lo, hi in zip(rows, rows[1:]):
        if y <= hi[0]:
            t = (y - lo[0]) / (hi[0] - lo[0])
            return lo[col] + (hi[col] - lo[col]) * t
    return rows[-1][col]


def pecs(x, y):
    """How far the pectoral swells stand out in front of the plain section at (x, y)."""
    return 0.014 * math.exp(-((abs(x) - 0.072) / 0.05) ** 2 - ((y - 1.31) / 0.065) ** 2)


def chest_z(x, y, back=False):
    """The chest's skin at (x, y): z of its front (or back) face."""
    rx = table(CHEST, y, 1)
    rz = table(CHEST, y, 3 if back else 2)
    n = CHEST_BACK_N if back else CHEST_N
    f = max(0.0, 1.0 - min(1.0, abs(x) / rx) ** n) ** (1.0 / n)
    return -rz * f if back else rz * f + pecs(x, y) * f


def back_off(x, y, d):
    """A point d out from the chest's back skin (d > 0 stands proud of it): its z."""
    return chest_z(x, y, back=True) - d


def slab(point, nu, nv, t):
    """A closed curved plate: point(s, v, off) gives the outer skin at s, v in [0, 1] (off = 0) and
    the inner one (off = -t)."""
    bm = bmesh.new()
    outer = [[bm.verts.new(point(i / nu, j / nv, 0.0)) for j in range(nv + 1)] for i in range(nu + 1)]
    inner = [[bm.verts.new(point(i / nu, j / nv, -t)) for j in range(nv + 1)] for i in range(nu + 1)]
    for i in range(nu):
        for j in range(nv):
            bm.faces.new((outer[i][j], outer[i + 1][j], outer[i + 1][j + 1], outer[i][j + 1]))
            bm.faces.new((inner[i][j + 1], inner[i + 1][j + 1], inner[i + 1][j], inner[i][j]))
    rim = [(i, 0) for i in range(nu)] + [(nu, j) for j in range(nv)] + [(i, nv) for i in range(nu, 0, -1)] + [(0, j) for j in range(nv, 0, -1)]
    for (i, j), (k, l) in zip(rim, rim[1:] + rim[:1]):
        bm.faces.new((outer[k][l], outer[i][j], inner[i][j], inner[k][l]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def face_front(bm):
    """Turns something lathed round +y to face +z (its +y becomes +z)."""
    return kit.turn(bm, 'x', 90)


def rod(a, b, profile, segments=8):
    """A lathe profile (radius, distance along) stood on the line from a to b."""
    a, b = Vector(a), Vector(b)
    bm = kit.lathe(profile, segments)
    way = (b - a).normalized()
    rot = Vector((0, 1, 0)).rotation_difference(way).to_matrix()
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=rot)
    return kit.move(bm, *a)


def ribbed(r, length, ribs, dip=0.0015):
    """A rod's profile with ribs along it, ends closed."""
    pts = [(0, 0), (r - dip, 0)]
    for i in range(ribs):
        y0 = length * i / ribs
        pts += [(r, y0 + length * 0.2 / ribs), (r, y0 + length * 0.7 / ribs), (r - dip, y0 + length / ribs)]
    return pts + [(0, length)]


# ---------------------------------------------------------------------------------------------

def chest(model):
    """The chest shell: a rounded-square loft swelling at the pecs, rounder at the back."""
    segments = 32
    rows = [(1.130 + 0.025 * i) for i in range(11)] + [1.390, 1.399, 1.405, 1.411, 1.416, 1.420, 1.424, 1.427, 1.429]
    sections = []
    for y in sorted(set(round(r, 4) for r in rows)):
        sections.append({'y': y, 'rx': table(CHEST, y, 1), 'rz': table(CHEST, y, 2), 'n': CHEST_N,
                         'back': table(CHEST, y, 3) / table(CHEST, y, 2)})
    bm = kit.loft(sections, segments)
    for v in bm.verts:
        v.co.z = chest_z(v.co.x, v.co.y, back=v.co.z < 0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    model.add(NODE, 'plate', bm)


BACK_W = 0.236                                              # the back plate across
BACK_Y0, BACK_Y1 = 1.215, 1.398                             # its foot and head
BACK_PROUD = 0.018                                          # it stands this far off the back (a-new-hope-004737)
VENT_XS = [-0.084, -0.042, 0.0, 0.042, 0.084]               # the five tall vents
VENT_W = 0.028
VENT_Y0, VENT_Y1 = 1.283, 1.382                             # their feet and the tops of their arches
VENT_DEPTH = 0.013                                          # how deep they sink into the plate
RIBS_X, RIBS_Y0, RIBS_Y1 = 0.100, 1.230, 1.270              # the window of fine ribs under the vents
RIBS_DEPTH = 0.009


def vent_point(xc, half, lift):
    """For slab(): a tall vent with an arched top, its floor (off = -t) lift out from the skin."""
    def point(s, v, off):
        x = xc - half * math.cos(math.pi * s)
        top = VENT_Y1 - half + math.sqrt(max(0.0, half * half - (x - xc) ** 2))
        y = VENT_Y0 + (top - VENT_Y0) * v
        return Vector((x, y, back_off(x, y, lift + off)))
    return point


def window_point(x0, x1, y0, y1, lift):
    """For slab(): a rectangle laid on the back, its outer face lift out from the skin."""
    def point(s, v, off):
        x, y = x0 + (x1 - x0) * s, y0 + (y1 - y0) * v
        return Vector((x, y, back_off(x, y, lift + off)))
    return point


def back_plate(model):
    """The plate standing proud between the shoulder blades, following the back's curve: its rim
    frames five tall arched vents sunk into it (dark at the floor) over a sunk window of fine ribs."""
    w = BACK_W / 2
    plate = slab(window_point(-w, w, BACK_Y0, BACK_Y1, BACK_PROUD), 12, 6, BACK_PROUD + 0.004)
    plate = kit.bevel(plate, 0.002)
    out = BACK_PROUD + 0.01
    for x in VENT_XS:
        plate = kit.carve(plate, slab(vent_point(x, VENT_W / 2, out), 6, 1, out - (BACK_PROUD - VENT_DEPTH)))
    plate = kit.carve(plate, slab(window_point(-RIBS_X, RIBS_X, RIBS_Y0, RIBS_Y1, out), 10, 2, out - (BACK_PROUD - RIBS_DEPTH)))
    model.add(NODE, 'plate', plate)
    floor = BACK_PROUD - VENT_DEPTH
    backs = kit.join(*[slab(vent_point(x, VENT_W / 2 - 0.0006, floor + 0.0015), 4, 1, 0.0015) for x in VENT_XS])
    model.add(NODE, 'dark', backs)
    count, floor = 13, BACK_PROUD - RIBS_DEPTH
    ribs = []
    for i in range(count):
        x = -RIBS_X + 0.008 + (2 * RIBS_X - 0.016) * i / (count - 1)
        y = (RIBS_Y0 + RIBS_Y1) / 2
        ribs.append(kit.box(0.0065, RIBS_Y1 - RIBS_Y0 - 0.006, 0.008, at=(x, y, back_off(x, y, floor + 0.003)), bevel=0.0))
    model.add(NODE, 'plate', kit.join(*ribs))


BIB_R = 0.097                                               # the bib's arch round the disc
BIB_FOOT = 1.136                                            # its flat lower edge
BIB_PROUD = 0.006                                           # how far it stands off the chest


def bib_point(s, v, off):
    x = -BIB_R * math.cos(math.pi * s)
    top = M.CHEST_DISC_Y + math.sqrt(max(0.0, BIB_R * BIB_R - x * x))
    y = BIB_FOOT + (top - BIB_FOOT) * v
    return Vector((x, y, chest_z(x, y) + BIB_PROUD + off))


def front_details(model):
    """The sternum V, the stud on the right pec, the arched bib and the ringed disc it holds."""
    def bead(a, b, r=0.0021, count=8):
        pts = []
        for i in range(count + 1):
            x = a[0] + (b[0] - a[0]) * i / count
            y = a[1] + (b[1] - a[1]) * i / count
            pts.append((x, y, chest_z(x, y) + 0.0004))
        return kit.tube(pts, r, segments=6, steps=1)
    v = kit.join(bead((-0.100, 1.402), (0.0, 1.330)), bead((0.100, 1.402), (0.0, 1.330)),
                 bead((-0.100, 1.402), (-0.148, 1.386), count=4), bead((0.100, 1.402), (0.148, 1.386), count=4))
    model.add(NODE, 'plate', v)

    sx, sy = -0.074, 1.335                                  # the droid's right pec
    sz = chest_z(sx, sy)
    stud = face_front(kit.lathe([(0, -0.004), (0.0105, -0.004), (0.0105, 0.004), (0.0085, 0.0062), (0.0, 0.0068)], 16))
    model.add(NODE, 'dark', kit.move(stud, sx, sy, sz))

    model.add(NODE, 'plate', slab(bib_point, 24, 5, BIB_PROUD + 0.003))

    # The disc: five bold raised rings stepping down to a dimple, lathed and turned to face +z.
    top = chest_z(0, M.CHEST_DISC_Y) + BIB_PROUD
    prof = [(0, -0.010), (0.080, -0.010), (0.080, 0.002), (0.0785, 0.0035)]
    crest = [0.0090, 0.0080, 0.0070, 0.0060, 0.0050]
    radii = [0.0745, 0.0605, 0.0465, 0.0330, 0.0205]
    for c, rr in zip(crest, radii):
        prof += [(rr + 0.0015, c - 0.001), (rr - 0.004, c), (rr - 0.005, c - 0.0045), (rr - 0.0085, c - 0.0045)]
    prof += [(0.010, 0.0045), (0.008, 0.0045), (0.004, 0.0005), (0.0, 0.0005)]
    disc = face_front(kit.lathe(prof, 26))
    model.add(NODE, 'plate', kit.move(disc, 0, M.CHEST_DISC_Y, top))


COLLAR_Y0 = 1.405                                           # the collar's foot, inside the chest's top
COLLAR_R = [0.056, 0.060, 0.064, 0.067, 0.070]              # its five rings, bottom to top


def collar(model):
    """Five bold stacked rings widening up to the head, the two ribbed struts hanging in a V and the
    stud where they land."""
    h = (TOP_Y - COLLAR_Y0) / len(COLLAR_R)
    prof = [(0, COLLAR_Y0), (COLLAR_R[0] - 0.008, COLLAR_Y0)]
    for i, r in enumerate(COLLAR_R):
        b = COLLAR_Y0 + h * i
        prof += [(r - 0.008, b + 0.0004), (r, b + h * 0.3), (r, b + h * 0.62), (r - 0.008, b + h)]
    prof += [(0.0, TOP_Y)]
    model.add(NODE, 'plate', kit.lathe(prof, 26))

    land = (0.0, 1.372)
    lz = chest_z(*land)
    for s in (-1, 1):
        a = (s * 0.046, 1.428, 0.058)
        b = (s * 0.010, land[1] + 0.006, lz + 0.004)
        L = (Vector(b) - Vector(a)).length
        model.add(NODE, 'plate', rod(a, b, ribbed(0.0055, L, 6), segments=6))
    stud = face_front(kit.lathe([(0, -0.004), (0.014, -0.004), (0.014, 0.002), (0.011, 0.0035), (0.008, 0.0035), (0.007, 0.0055), (0.0035, 0.0055), (0.0, 0.004)], 14))
    model.add(NODE, 'plate', kit.move(stud, land[0], land[1], lz))


def shoulders(model):
    """The axles the arms swing on, out of the chest's sides."""
    for s in (-1, 1):
        model.add(NODE, 'joint', kit.cylinder(0.035, 0.05, at=(s * 0.175, M.SHOULDER_Y, 0), axis='x', segments=18, bevel=0.003))


def waist_ring(model):
    """The flat band round the chest's foot."""
    sec = lambda y, grow: {'y': y, 'rx': table(CHEST, y, 1) + grow, 'rz': table(CHEST, y, 3) + grow, 'n': CHEST_N,
                           'front': table(CHEST, y, 2) / table(CHEST, y, 3)}
    bm = kit.loft([sec(1.128, 0.0), sec(1.131, 0.003), sec(1.150, 0.003), sec(1.153, 0.0)], 32)
    model.add(NODE, 'plate', bm)


def midriff(model):
    """The dark core of the wire band and the thirty-odd wires hanging over it."""
    rx, rz, n = WAIST_SECTION
    core = kit.loft([{'y': y, 'rx': rx, 'rz': rz, 'n': n} for y in (0.975, 1.145)], 32)
    model.add(NODE, 'dark', core)

    def at(u, y, out):
        x, z = kit.superpoint(rx + out, rz + out, u, n)
        return (x, y, z)

    rng = random.Random(3)
    wires = {'wire_a': [], 'wire_b': []}
    count = 22
    for i in range(count):
        u = kit.TAU * (i + rng.uniform(-0.25, 0.25)) / count
        back = math.cos(u) < -0.4
        foot = (0.990 if back else 1.034) + rng.uniform(-0.004, 0.006)
        r = rng.uniform(0.0021, 0.003)
        sway = rng.uniform(-0.05, 0.05)
        pts = [at(u, 1.142, 0.0), at(u + sway * 0.3, 1.11, 0.003 + rng.uniform(0, 0.003)),
               at(u + sway * 0.7, 1.06, 0.004 + rng.uniform(0, 0.004)), at(u + sway, foot, 0.0025)]
        wires['wire_a' if rng.random() < 0.45 else 'wire_b'].append(kit.tube(pts, r, segments=4, steps=1))
    for a, b, mat in ((-0.5, 0.15, 'wire_a'), (0.35, -0.2, 'wire_b'), (2.6, 3.3, 'wire_a'), (-2.4, -3.0, 'wire_b')):     # crossing
        wires[mat].append(kit.tube([at(a, 1.135, 0.007), at((a + b) / 2, 1.085, 0.009), at(b, 1.04, 0.007)], 0.0024, segments=5, steps=3))
    for u, mat in ((0.22, 'wire_a'), (-0.12, 'wire_b'), (0.6, 'wire_b')):                                                 # hanging loose
        wires[mat].append(kit.tube([at(u, 1.13, 0.004), at(u + 0.05, 1.075, 0.016), at(u + 0.1, 1.05, 0.02), at(u + 0.14, 1.07, 0.008)], 0.0025, segments=5, steps=2))
    for mat, parts in wires.items():
        model.add(NODE, mat, kit.join(*parts))


# The pelvis: angles are round +y from the front; xn (0 on the centre line, 1 at the hip) places
# the lower edges, so they stay smooth however the columns fall.
PELVIS_N = 3.0
PELVIS_TOP = 1.036                                          # the scoop's top, under the wiring
HIP_EDGE_Y = 0.975                                          # where the lower edges reach the hips
HIP_EDGE_XN = 0.95                                          # how far out (as xn) they get there
SEAT_LOW_Y = 0.80                                           # the seat's rounded foot on the centre line
FRONT_SPAN = math.radians(100)                              # the scoop wraps this far round either side
SEAT_SPAN = math.radians(80)                                # the seat this far round from the back
SEAT_TOP_LOW, SEAT_TOP_HIGH = 0.988, 1.045                  # its V-shaped upper edge: centre, hips
RIB_FRACTIONS = (0.26, 0.48, 0.70)                          # the scoop's swooping ribs, up from its lower edge
PELVIS_T = 0.008                                            # the plates' thickness


def pelvis_rx(y):
    """Half width: flaring out toward the hips' lower edge."""
    return 0.156 + 0.012 * smooth((1.03 - y) / 0.06)


def pelvis_front_rz(y):
    """Half depth to the front: full over the hips, curling under toward the crotch point."""
    return 0.106 + 0.024 * smooth((y - M.CROTCH_Y) / 0.11) - 0.006 * smooth((y - 0.92) / 0.11)


def pelvis_back_rz(y):
    """Half depth to the back: the seat's round, curling under at its foot."""
    return 0.104 + 0.024 * smooth((y - SEAT_LOW_Y) / 0.10) - 0.008 * smooth((y - 0.93) / 0.10)


def ease_v(t):
    """Half straight, half eased: a lower edge that comes to a point yet runs into the hip level."""
    return 0.35 * t + 0.65 * smooth(t)


def front_edge(xn):
    """The scoop's lower edge: one S from the hip down to the crotch point."""
    return M.CROTCH_Y + (HIP_EDGE_Y - M.CROTCH_Y) * ease_v(min(1.0, xn / HIP_EDGE_XN))


def seat_edge(xn):
    """The seat's lower edge: a round U."""
    return SEAT_LOW_Y + (HIP_EDGE_Y - SEAT_LOW_Y) * smooth(xn / HIP_EDGE_XN)


def seat_top(xn):
    """The seat's upper edge: a V low in the middle."""
    return SEAT_TOP_LOW + (SEAT_TOP_HIGH - SEAT_TOP_LOW) * ease_v(min(1.0, xn / 0.7))


def spread(s, span):
    """Column s in [0, 1] to an angle from the middle, closer together near the middle so the
    columns fall evenly across x there."""
    u = 2.0 * s - 1.0
    return math.copysign(span * abs(u) ** 1.5, u)


def front_point(s, v, off):
    a = spread(s, FRONT_SPAN)
    xn = abs(math.sin(a)) ** (2.0 / PELVIS_N)
    lo = front_edge(xn)
    y = lo + (PELVIS_TOP - lo) * v
    x, z = kit.superpoint(pelvis_rx(y) + off, pelvis_front_rz(y) + off, a, PELVIS_N)
    return Vector((x, y, z))


def seat_point(s, v, off):
    a = math.pi + spread(s, SEAT_SPAN)
    xn = abs(math.sin(a)) ** (2.0 / PELVIS_N)
    lo, hi = seat_edge(xn), seat_top(xn)
    y = lo + (hi - lo) * v
    x, z = kit.superpoint(pelvis_rx(y) - 0.002 + off, pelvis_back_rz(y) + off, a, PELVIS_N)
    return Vector((x, y, z))


def pelvis(model):
    """The front scoop with its swooping ribs and the seat plate, a shell round the thighs, the thin
    web between them, the plug that closes it under the wiring and the hip axle."""
    for point, nu, nv in ((front_point, 40, 8), (seat_point, 28, 6)):
        model.add(NODE, 'plate', slab(point, nu, nv, PELVIS_T))
    ribs = []
    for k in RIB_FRACTIONS:
        pts = [front_point(0.04 + 0.92 * i / 16, k, 0.0005) for i in range(17)]
        ribs.append(kit.tube(pts, 0.0026, segments=5, steps=1))
    lip = [front_point(0.03 + 0.94 * i / 20, 0.02, 0.0012) for i in range(21)]           # the rolled lip along the lower edge
    ribs.append(kit.tube(lip, 0.0022, segments=5, steps=1))
    model.add(NODE, 'plate', kit.join(*ribs))
    # the waist bead along the scoop's top edge
    bead = kit.loft([{'y': y, 'rx': pelvis_rx(y) + g, 'rz': pelvis_front_rz(y) + g, 'n': PELVIS_N} for y, g in ((1.026, 0.0), (1.029, 0.0025), (1.039, 0.0025), (1.042, 0.0))], 32)
    model.add(NODE, 'plate', bead)
    model.add(NODE, 'dark', kit.loft([{'y': y, 'rx': 0.148, 'rz': 0.114, 'n': PELVIS_N} for y in (0.985, 1.03)], 24))
    model.add(NODE, 'joint', kit.box(0.022, 0.17, 0.15, at=(0, 0.895, 0), bevel=0.003))                 # the web between the thighs
    model.add(NODE, 'joint', kit.cylinder(0.04, 0.32, at=(0, M.HIP_Y, 0), axis='x', segments=18, bevel=0.003))


THIGH_TOP = 0.95                                            # under this the thighs swing
THIGH_REACH = 0.083                                         # their columns: this far about x = +-HIP_X
THIGH_HALF_DEPTH = 0.09                                     # between z = -0.09 and +0.09


def check(model):
    """Warns of anything of the torso where the other parts are."""
    for ob in model.nodes[NODE]['pieces']:
        if ob.name.startswith('torso-joint'):
            continue
        for v in ob.data.vertices:
            x, y, z = v.co
            if abs(x) > M.TORSO_OUT + 1e-4 or y > TOP_Y + 1e-4 or y < M.CROTCH_Y - 1e-4:
                print('WARNING: torso out of bounds', ob.name, tuple(round(c, 3) for c in v.co))
                break
            if y < THIGH_TOP and -THIGH_HALF_DEPTH + 1e-4 < z < THIGH_HALF_DEPTH - 1e-4 and abs(abs(x) - M.HIP_X) < THIGH_REACH:
                print('WARNING: torso in a thigh column', ob.name, tuple(round(c, 3) for c in v.co))
                break


def build(model):
    chest(model)
    back_plate(model)
    front_details(model)
    collar(model)
    shoulders(model)
    waist_ring(model)
    midriff(model)
    pelvis(model)
    check(model)
