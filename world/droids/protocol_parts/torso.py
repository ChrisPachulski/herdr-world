# The protocol droid's torso: the deep chest with its sternum V, full pectoral swells and ringed chest
# disc on a raised arched bib, its top sloping up like shoulders into the five stacked collar rings
# and their two cable struts, the shoulder axles, the vent plate standing proud on the back, the band
# of exposed machinery at the midriff (dark core, spine column, two pistons, wires hanging straight in
# fringed bunches) and the pelvis girdle round the hip axle: a thick armoured shell with a hard waist
# ring, a rolled rim along its low wavy lower edge, a keel plate down the middle, panel seams and bolts,
# dark inside its leg openings, and a full rounded seat plate behind with a V seam. Node "torso", pivot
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
WAIST_SECTION = (0.110, 0.078, 3.0)                         # the midriff's dark core: half width, half depth, power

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
    return 0.009 * math.exp(-((abs(x) - 0.072) / 0.05) ** 2 - ((y - 1.31) / 0.065) ** 2)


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
    g = w + 0.0035                                          # just outside the plate's edge
    outline = [(-g, BACK_Y0 - 0.0035), (g, BACK_Y0 - 0.0035), (g, BACK_Y1 + 0.0035), (-g, BACK_Y1 + 0.0035), (-g, BACK_Y0 - 0.0035)]
    edge = []
    for (x0, y0), (x1, y1) in zip(outline, outline[1:]):
        edge += [(x0 + (x1 - x0) * i / 6, y0 + (y1 - y0) * i / 6) for i in range(6)]
    edge.append(outline[-1])
    model.add(NODE, 'dark', kit.tube([(x, y, back_off(x, y, 0.0015)) for x, y in edge], 0.0028, segments=5, steps=1))   # the shadow line under its rim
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
    def line(a, b, r, count=8, lift=0.0004):
        pts = []
        for i in range(count + 1):
            x = a[0] + (b[0] - a[0]) * i / count
            y = a[1] + (b[1] - a[1]) * i / count
            pts.append((x, y, chest_z(x, y) + lift))
        return kit.tube(pts, r, segments=6, steps=1)
    v = kit.join(line((-0.100, 1.402), (0.0, 1.330), 0.0019), line((0.100, 1.402), (0.0, 1.330), 0.0019),
                 line((-0.100, 1.402), (-0.148, 1.386), 0.0019, count=4), line((0.100, 1.402), (0.148, 1.386), 0.0019, count=4),
                 *[kit.tube([(sx * 0.86 * table(CHEST, y, 1), y, chest_z(sx * 0.86 * table(CHEST, y, 1), y) + 0.0004) for y in (1.150, 1.190, 1.230, 1.270, 1.300)], 0.0017, segments=5, steps=2) for sx in (-1, 1)])
    model.add(NODE, 'dark', v)                              # the sternum V and side seams, cut dark

    sx, sy = -0.074, 1.335                                  # the droid's right pec: a port, not a stud
    sz = chest_z(sx, sy)
    rim = face_front(kit.lathe([(0, -0.004), (0.0125, -0.004), (0.0125, 0.0045), (0.0105, 0.0065), (0.0065, 0.0065), (0.0065, 0.002), (0.0, 0.002)], 16))
    model.add(NODE, 'joint', kit.move(rim, sx, sy, sz))
    model.add(NODE, 'dark', kit.move(face_front(kit.cylinder(0.0066, 0.004, segments=12, bevel=0.0)), sx, sy, sz + 0.003))

    model.add(NODE, 'plate', slab(bib_point, 24, 5, BIB_PROUD + 0.003))
    edge = [bib_point(i / 24, 1.0, -BIB_PROUD + 0.0006) for i in range(25)]
    edge = [bib_point(0.0, 0.0, -BIB_PROUD + 0.0006)] + edge + [bib_point(1.0, 0.0, -BIB_PROUD + 0.0006)]
    model.add(NODE, 'dark', kit.tube(edge, 0.0018, segments=5, steps=1))       # the seam round the bib
    def foot(s, v, off):                                                       # the bib's flat foot: its own stepped plate
        x, y = -0.104 + 0.208 * s, BIB_FOOT - 0.002 + 0.016 * v
        return Vector((x, y, chest_z(x, y) + BIB_PROUD + 0.004 + off))
    model.add(NODE, 'plate', slab(foot, 12, 1, 0.008))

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
        b = (s * 0.008, land[1] + 0.004, lz - 0.001)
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
    bm = kit.loft([sec(1.124, 0.0), sec(1.127, 0.006), sec(1.150, 0.006), sec(1.153, 0.0)], 32)
    model.add(NODE, 'plate', bm)


def midriff(model):
    """The dark core, the spine column and two pistons behind it, and the wires hanging straight down
    over it in bunches, sagging a little and fringed at their feet."""
    rx, rz, n = WAIST_SECTION
    core = kit.loft([{'y': y, 'rx': rx, 'rz': rz, 'n': n} for y in (0.975, 1.145)], 32)
    model.add(NODE, 'dark', core)
    model.add(NODE, 'joint', rod((0, 1.020, -rz + 0.004), (0, 1.140, -rz + 0.004), ribbed(0.014, 0.12, 6, dip=0.004), segments=8))
    for sx in (-1, 1):                                      # the pistons: barrel up, rod down
        model.add(NODE, 'joint', rod((sx * (rx - 0.004), 1.138, -0.030), (sx * (rx - 0.006), 1.085, -0.036), [(0, 0), (0.009, 0), (0.009, 0.053), (0, 0.053)], segments=8))
        model.add(NODE, 'joint', rod((sx * (rx - 0.006), 1.085, -0.036), (sx * (rx - 0.008), 1.030, -0.040), [(0, 0), (0.0045, 0), (0.0045, 0.055), (0, 0.055)], segments=6))

    def at(u, y, out):
        x, z = kit.superpoint(rx + out, rz + out, u, n)
        return (x, y, z)

    rng = random.Random(5)
    wires = {'wire_a': [], 'wire_b': []}
    bunches = [-2.25, -1.55, -0.95, -0.40, 0.15, 0.75, 1.30, 2.00]   # gaps of dark core between them; the spine clear at the back
    for c in bunches:
        count = rng.choice((2, 3, 3, 4))
        for k in range(count):
            u = c + (k - (count - 1) / 2) * 0.045 + rng.uniform(-0.01, 0.01)
            foot = 1.030 + rng.uniform(-0.006, 0.014)
            sag = 0.004 + (rng.uniform(0.010, 0.018) if rng.random() < 0.25 else rng.uniform(0, 0.004))   # a few belly out
            r = rng.uniform(0.0011, 0.0021)                                                               # 2 to 4 mm across
            pts = [at(u, 1.142, 0.001), at(u, 1.10, sag * 0.7), at(u, 1.075, sag), at(u, 1.05, sag * 0.6), at(u, foot + 0.006, 0.003), at(u + 0.03, foot, 0.004)]
            mat = 'wire_a' if rng.random() < 0.45 else 'wire_b'
            wires[mat].append(kit.tube(pts, r, segments=4, steps=1))
    for mat, parts in wires.items():
        model.add(NODE, mat, kit.join(*parts))


# The pelvis: one ring of plate round the hips, angles round +y from the front. Its lower edge
# is a function of x alone (empire-002949, the studio front photograph): lowest at the keel, an arch
# over each thigh for the leg's swing room, and down again at the outer hip as a side tab.
PELVIS_N = 4.0                                              # squarer than the chest: a box of plate
PELVIS_TOP = 1.036                                          # the girdle's top, under the wiring
ARCH_Y = 0.880                                              # the arch's peak over each leg's axis
TAB_Y = 0.848                                               # the side tabs' lower edge
ARCH_HALF = 0.080                                           # the arch's half width about x = +-HIP_X
SEAT_LOW_Y = 0.81                                           # the seat's lowest point on the centre line
PELVIS_T = 0.006                                            # the plates' thickness
RIM_R = 0.0038                                              # the rolled rim along the lower edge
PLATE_SEAM_X = 0.148                                        # where the front and rear plates meet the side plates


def pelvis_rx(y):
    """Half width: near vertical, the side plates just inside TORSO_OUT."""
    return 0.164 + 0.004 * smooth((1.03 - y) / 0.08)


def pelvis_rz(y, back):
    """Half depth to the front (or back): close round the thighs, fuller toward the waist."""
    low = 0.083 if back else 0.081
    return low + 0.022 * smooth((y - 0.93) / 0.10)


def lower_edge(x, back, side=0.0):
    """The shell's lower edge at x: the keel (or the seat's foot), the arch, and on the side plate
    (side = 1) the tab coming down again."""
    t = (abs(x) - M.HIP_X) / ARCH_HALF
    bump = math.cos(0.5 * math.pi * t) ** 0.7 if abs(t) < 1.0 else 0.0
    rim = TAB_Y + (ARCH_Y - TAB_Y) * bump * (1.0 - side)
    low = SEAT_LOW_Y if back else M.CROTCH_Y
    return low + (rim - low) * smooth(abs(x) / 0.046)


def pelvis_point(s, v, off):
    """For slab(): the ring, s once round from the back's middle, v from the lower edge up."""
    a = math.pi * (2.0 * s - 1.0) + math.pi
    a0 = a
    xs, zs = kit.superpoint(1.0, 1.0, a0, PELVIS_N)
    lo = lower_edge(xs * pelvis_rx(0.9), zs < 0.0, 1.0 - smooth((abs(zs) - 0.10) / 0.22))
    y = lo + (PELVIS_TOP - lo) * v
    x, z = kit.superpoint(pelvis_rx(y) + off, pelvis_rz(y, zs < 0.0) + off, a0, PELVIS_N)
    return Vector((x, y, z))


def pelvis_z(x, y, back=False, off=0.0):
    """The shell's outer skin (off = 0) at (x, y): its z, toward the back if back."""
    rx = pelvis_rx(y) + off
    z = (pelvis_rz(y, back) + off) * max(0.0, 1.0 - min(1.0, abs(x) / rx) ** PELVIS_N) ** (1.0 / PELVIS_N)
    return -z if back else z


def keel_point(s, v, off):
    """For slab(): the keel plate standing proud down the front's middle to the crotch point."""
    y = M.CROTCH_Y + 0.006 + (1.000 - M.CROTCH_Y - 0.006) * v
    half = 0.034 * (0.25 + 0.75 * smooth((y - M.CROTCH_Y) / 0.07))
    x = (2.0 * s - 1.0) * half
    return Vector((x, y, pelvis_z(x, y) + 0.005 + off))


def lined(point, t):
    """A point function for the dark lining just inside a plate built by slab(point, ..., t)."""
    return lambda s, v, off: point(s, v, off - t - 0.0005)


def seam_up(x, back, y0, y1, count=6):
    """A 3 mm dark seam up the shell at x from y0 to y1."""
    pts = [(x, y0 + (y1 - y0) * i / count, pelvis_z(x, y0 + (y1 - y0) * i / count, back) * 1.0) for i in range(count + 1)]
    return kit.tube([(px, py, pz + (-0.0004 if back else 0.0004)) for px, py, pz in pts], 0.0016, segments=5, steps=1)


def pelvis(model):
    """The girdle: one ring of plate with a dark lining, a rolled rim along its lower edge, the keel
    plate, the hard waist ring, seams between keel, hip, side and seat plates, a boss over each hip
    axle, bolts, the dark ceiling over the leg openings, the web between the thighs and the axle."""
    nu, nv = 56, 6
    model.add(NODE, 'plate', slab(pelvis_point, nu, nv, PELVIS_T))
    model.add(NODE, 'dark', slab(lined(pelvis_point, PELVIS_T), 28, 2, 0.002))
    model.add(NODE, 'plate', slab(keel_point, 4, 8, 0.007))
    rim = [p + Vector((0.0, RIM_R + 0.0005, 0.0)) for p in (pelvis_point(i / nu, 0.0, -PELVIS_T / 2) for i in range(nu + 1))]
    model.add(NODE, 'plate', kit.tube(rim, RIM_R, segments=6, steps=1))
    ring = kit.loft([{'y': y, 'rx': pelvis_rx(y) + g, 'rz': pelvis_rz(y, False) + g, 'n': PELVIS_N, 'back': pelvis_rz(y, True) / pelvis_rz(y, False)}
                     for y, g in ((1.020, 0.0), (1.023, 0.005), (1.044, 0.005), (1.047, 0.0))], 32)
    model.add(NODE, 'plate', ring)

    seams = []                                              # 3 mm dark seams between the plates
    for sx in (-1, 1):
        seams.append(seam_up(sx * 0.036, False, lower_edge(0.036, False) + 0.008, 1.018))
        for back in (False, True):
            x = sx * PLATE_SEAM_X
            seams.append(seam_up(x, back, lower_edge(x, back) + 0.006, 1.018))
    vee = [pelvis_point(s, v, 0.0004) for s, v in ((0.40, 0.80), (0.455, 0.62), (0.5, 0.52), (0.545, 0.62), (0.60, 0.80))]
    seams.append(kit.tube(vee, 0.0017, segments=5, steps=3))   # the seat's V
    model.add(NODE, 'dark', kit.join(*seams))

    for sx in (-1, 1):                                      # the boss over the hip axle, a dark socket in it
        x = sx * (pelvis_rx(M.HIP_Y) - 0.002)
        model.add(NODE, 'joint', kit.cylinder(0.025, 0.006, at=(x, M.HIP_Y + 0.010, 0), axis='x', segments=16, bevel=0.0015))
        model.add(NODE, 'dark', kit.cylinder(0.014, 0.004, at=(x + sx * 0.0015, M.HIP_Y + 0.010, 0), axis='x', segments=12, bevel=0.0))

    bolts = []
    head = [(0, -0.003), (0.0055, -0.003), (0.0055, 0.0015), (0.0035, 0.0035), (0, 0.004)]
    for x, y in ((-0.075, 1.003), (0.075, 1.003), (0.0, 0.985), (0.0, 0.80)):
        z = pelvis_z(x, y) + (0.005 if x == 0.0 else 0.0)
        bolts.append(kit.move(face_front(kit.lathe(head, 8)), x, y, z))
    for x in (-0.075, 0.075):                               # on the seat, facing back
        bolts.append(kit.move(kit.turn(face_front(kit.lathe(head, 8)), 'y', 180), x, 1.003, pelvis_z(x, 1.003, True)))
    model.add(NODE, 'joint', kit.join(*bolts))

    model.add(NODE, 'dark', kit.loft([{'y': y, 'rx': 0.158, 'rz': 0.080, 'n': PELVIS_N} for y in (0.955, 1.03)], 24))
    model.add(NODE, 'joint', kit.box(0.022, 0.17, 0.15, at=(0, 0.895, 0), bevel=0.003))                 # the web between the thighs
    model.add(NODE, 'joint', kit.cylinder(0.04, 0.32, at=(0, M.HIP_Y, 0), axis='x', segments=18, bevel=0.003))


# The leg as the legs lane builds it: a hip drum on the axle, and the thigh's plated box from its top
# down, kept within THIGH_R of its line; the shell must clear both swung SWING fore and aft.
SWING = 20.0                                                # degrees
THIGH_TOP = 0.842                                           # the thigh plating's top, standing
THIGH_SECTION = (0.068, 0.061, 3.2)                         # its half width, half depth and power there
SLACK = 0.004
DRUM = (0.045, 0.050)                                       # the hip drum's radius and half width


def in_leg(x, y, z, swing):
    """Whether (x, y, z) lies where a leg can be, swung up to swing degrees about the hip axle."""
    dx = abs(abs(x) - M.HIP_X)
    dy, dz = y - M.HIP_Y, z
    if dx < DRUM[1] + SLACK and math.hypot(dy, dz) < DRUM[0] + SLACK:
        return True
    hx, hz, n = THIGH_SECTION
    for deg in (-swing, 0.0, swing):
        a = math.radians(deg)
        ly = dy * math.cos(a) - dz * math.sin(a)            # the point in the swung leg's frame
        lz = dy * math.sin(a) + dz * math.cos(a)
        if ly < THIGH_TOP - M.HIP_Y and (dx / (hx + SLACK)) ** n + (abs(lz) / (hz + SLACK)) ** n < 1.0:
            return True
        if ly < -0.20 and math.hypot(dx, lz) < M.THIGH_R + SLACK:
            return True
    return False


def clear_swing(model):
    """The largest swing (degrees, in steps of 5) the torso's plates leave the legs."""
    verts = [v.co for ob in model.nodes[NODE]['pieces'] if not ob.name.startswith('torso-joint') for v in ob.data.vertices]
    verts = [c for c in verts if c.y < 1.0]
    best = 0
    for deg in range(0, 45, 5):
        if any(in_leg(c.x, c.y, c.z, deg) for c in verts):
            break
        best = deg
    return best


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
            if in_leg(x, y, z, SWING):
                print('WARNING: torso in a leg', ob.name, tuple(round(c, 3) for c in v.co))
                break
    print('TORSO clears a leg swing of', clear_swing(model), 'degrees')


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
