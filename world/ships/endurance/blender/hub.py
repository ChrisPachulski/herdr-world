# The Endurance's hub: the drum at the wheel's centre with its machinery, the two receiving rings
# on its aft and fore faces, the junction port and its three arms, the two side ports, the spoke
# down to module 0 with its red lamps, and the two Landers. Everything goes on node 'hub'.
#
# Frame: the ship's own (measures.py): +z fore, +y up, the hub's axis along z through (0, 10).
# The drum (r M.HUBBOX['drum']) runs from M.AFT_FACE to M.FORE_FACE; a closed band of bevelled
# housings packs round it out to r 2.05..2.32, carrying hairline seams and framed plates, the
# lower ones a panelled underside. The spoke is a stack of open lathe runs (24 sides) that meet
# edge to edge into one closed skin, from the hub's band down to module 0's inner end (r 5.63,
# 3 cm into it). The Landers are convex cut-stone solids with a framed panel on every facet.
#
# For the page:
# - 'scales' panels, flat, 3.08 by 2.48, centred on the axis: aft face at z 2.982 facing -z, fore
#   face at z 5.018 facing +z (the fore one under the white flange plate, the ring over both).
# - The middle white spoke run is r 0.62 (WIDE), not M's 0.50, for the two diameters of frames 06
#   and 08; the page's plates on it are laid by metres round r 0.62.
# - 'fitting' cell faces r 0.66 of the receiving rings, at z 3.0 - 0.028 facing -z and z 5.0 +
#   0.053 facing +z: the page lays its cell picture there; the mouth (r 0.73) is left open to them.
# - 'white' spoke runs smooth round: r 0.50 from r 2.52 to 3.13, r 0.62 from 3.49 to 4.42, r 0.535 from
#   4.73 to 5.63 (out from the hub's axis, straight down at x 0, z 4), seams laid on them.
# - The red lamps: lens centres exactly at M.SPOKE_LAMPS, (0.16, 7.28, 4.49) facing +z and
#   (0.16, 7.28, 3.51) facing -z. The ring frames at r 2.70 and 5.18 are the stepped flanges at
#   r 2.52 and 4.73; the one at r 3.77 stands.
# - The junction's face: (-0.06, 12.05, 5.52) facing +z, r 0.68; arm ports at its arm ends.
# - The Landers' facets flat: centres (-2.06, 10 +- 2.42, 5.64), half (0.96, 0.68, 0.72), turned
#   7 degrees toward the hub about z.
import math
import random

import bmesh
from mathutils import Vector, Matrix

import kit
import shipkit
import measures as M

TAU = math.tau
HX, HY, HZ = M.HUB
AFT, FORE = M.AFT_FACE, M.FORE_FACE
SEG = 24                                                    # sides of every round thing on the hub


class Pieces:
    def __init__(self):
        self.bms = {}

    def add(self, paint, bm):
        self.bms.setdefault(paint, []).append(bm)

    def put(self, stand, smooth=35):
        for paint, bms in self.bms.items():
            stand.add('hub', paint, kit.join(*bms), smooth=smooth)


def polar(r, deg, z):
    a = math.radians(deg)
    return Vector((HX + r * math.cos(a), HY + r * math.sin(a), z))


def flat(origin, u, v):
    """A flat surface for seamed(): origin + a u + b v, raised along u x v."""
    o, u, v = Vector(origin), Vector(u).normalized(), Vector(v).normalized()
    n = u.cross(v).normalized()
    return lambda a, b, off: o + u * a + v * b + n * off


def laid(bm, at, d):
    """A lathe built along +y, turned onto direction d and moved to at."""
    shipkit.along(bm, d)
    return kit.move(bm, *at)


def ring_tube(profile, segments=SEG):
    """An open lathe through profile (no caps): a run of the spoke, meeting its neighbours."""
    return kit.lathe(profile, segments)


def disc(r, y0, y1, segments=SEG):
    return kit.lathe([(0, y0), (r, y0), (r, y1), (0, y1)], segments)


def hull_solid(points):
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in points]
    bmesh.ops.convex_hull(bm, input=vs)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(1.0), verts=bm.verts, edges=bm.edges)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def slab_on(face_pts, normal, inset, proud, sink=0.01):
    """A thin framed panel on a flat facet: the facet's outline shrunk by inset toward its middle,
    a slab from sink under it to proud over it, its rim chamfered."""
    c = sum(face_pts, Vector()) / len(face_pts)
    n = Vector(normal).normalized()
    out = []
    for p in face_pts:
        d = c - p
        k = min(inset / max(d.length, 1e-6), 0.45)
        out.append(p + d * k)
    bm = bmesh.new()
    low = [bm.verts.new(p - n * sink) for p in out]
    high = [bm.verts.new(p + n * proud) for p in out]
    bm.faces.new(high)
    m = len(out)
    for i in range(m):
        j = (i + 1) % m
        bm.faces.new((low[i], low[j], high[j], high[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def box_at(size, at, x, y, bevel=0.0):
    """A box size (across x, along y, out of the face) placed with its middle at at, x and y the
    face's axes (the third is x cross y)."""
    bm = kit.box(*size, bevel=bevel)

    xv, yv = Vector(x).normalized(), Vector(y).normalized()
    zv = xv.cross(yv)
    m = Matrix((xv, yv, zv)).transposed()
    for v in bm.verts:
        v.co = Vector(at) + m @ v.co
    return bm


# ---------------------------------------------------------------------------------------------
# The drum and the band of housings round it.

HOUSINGS = [                                                # (from deg, to deg, outer r, aft z, fore z): counterclockwise seen from fore
    (-110, -70, 2.05, 3.00, 4.99), (-70, -38, 2.22, 3.02, 4.98), (-38, -8, 2.30, 2.99, 4.99),
    (-8, 22, 2.18, 3.01, 4.97), (22, 58, 2.28, 2.99, 4.99), (58, 80, 2.12, 3.02, 4.98),
    (80, 104, 2.05, 3.00, 4.99), (104, 138, 2.26, 3.01, 4.98), (138, 168, 2.15, 2.99, 4.99),
    (168, 205, 2.30, 3.02, 4.97), (205, 232, 2.18, 3.00, 4.99), (232, 250, 2.24, 3.01, 4.98),
]
R_IN = 1.58


def band(p):
    p.add('charcoal', laid(kit.lathe([(0, AFT + 0.01), (M.HUBBOX['drum'], AFT + 0.01),
                                     (M.HUBBOX['drum'], FORE - 0.01), (0, FORE - 0.01)], SEG),
                           (HX, HY, 0), (0, 0, 1)))
    rng = random.Random(11)
    for i, (a0, a1, ro, z0, z1) in enumerate(HOUSINGS):
        pts = [polar(R_IN, a0, 0), polar(ro, a0 + 0.3, 0), polar(ro, a1 - 0.3, 0), polar(R_IN, a1, 0)]
        outline = [(q.x, q.y) for q in pts]
        p.add('grey', kit.extrude(outline, z1 - z0, bevel=0.05, plane='xy', at=(0, 0, (z0 + z1) / 2)))
        oa, ob = polar(ro, a0 + 0.3, 0), polar(ro, a1 - 0.3, 0)
        u = Vector((ob - oa).x, (ob - oa).y, 0) if False else (ob - oa)
        width = u.length
        u.normalize()
        zv = Vector((0, 0, 1))
        mid = (oa + ob) / 2
        mid.z = (z0 + z1) / 2
        outn = u.cross(zv)                                  # out of the housing's outer face
        if outn.dot(mid - Vector((HX, HY, mid.z))) < 0:
            outn = -outn
        # hairline seams on the outer face
        base = mid - u * (width / 2 - 0.05) + Vector((0, 0, z0 - mid.z + 0.05))
        surf = flat(base, u, zv) if u.cross(zv).dot(outn) > 0 else flat(base + u * (width - 0.1), -u, zv)
        s = shipkit.seamed(surf, 0.0, width - 0.1, 0.0, (z1 - z0) - 0.1, panel_size=(0.62, 0.62), seed=31 + i, stagger=0.5)
        p.add('seam_dark', s['seams'])
        # raised framed plates: the underside in rows of plates, the rest one or two plates
        lower = -120 < (a0 + a1) / 2 < -20 or 200 < (a0 + a1) / 2 < 260
        rows = 2 if lower else 1
        cols = 2 if width > 0.9 else 1
        for r in range(rows):
            for c in range(cols):
                if not lower and rng.random() < 0.35:
                    continue
                pw = width / cols - 0.16
                ph = (z1 - z0) / rows - 0.16
                at = mid - u * (width / 2) + u * (width / cols * (c + 0.5)) + Vector((0, 0, z0 - mid.z + (z1 - z0) / rows * (r + 0.5)))
                p.add('chine', box_at((pw, ph, 0.04), at + outn * 0.008, u, zv if u.cross(zv).dot(outn) > 0 else -zv, bevel=0.0))
        # a stepped housing on the fore face's outer edge
        if i % 4 == 0:
            am = (a0 + a1) / 2
            q = polar(ro - 0.2, am, z1)
            t = Vector((-math.sin(math.radians(am)), math.cos(math.radians(am)), 0))
            p.add('chine', box_at((width * 0.55, 0.26, 0.05), q + Vector((0, 0, 0.012)), t, t.cross(Vector((0, 0, 1))).normalized() * -1, bevel=0.0))


# ---------------------------------------------------------------------------------------------
# The receiving rings, one on each face.

def receiver(p, fore):
    sgn = 1 if fore else -1
    face = FORE if fore else AFT
    R = M.RECEIVER
    pw, ph = R['panel']
    top = 0.018
    p.add('scales', box_at((2 * pw, 2 * ph, top + 0.05), (HX, HY, face + sgn * (top - 0.025)), (1, 0, 0), (0, sgn, 0), bevel=0.006))
    base = top
    if fore:
        hx, hy = 1.35, 1.17
        c = 0.42
        octo = [(-hx + c, -hy), (hx - c, -hy), (hx, -hy + c), (hx, hy - c), (hx - c, hy), (-hx + c, hy), (-hx, hy - c), (-hx, -hy + c)]
        p.add('white', kit.extrude(octo, 0.045, bevel=0.008, plane='xy', at=(HX, HY, face + top + 0.0125)))
        base = top + 0.025
    # the ring: lathe along the face's normal, y measured out of the face from base
    ro = 1.30 if fore else 1.13                             # the fore ring's thick dark frame shows round the sleeve's skirt
    prof = [(ro, -0.01), (ro, 0.08), (0.86, 0.08), (0.73, 0.095), (0.73, -0.01)]
    ring = kit.lathe(prof, SEG, closed=True)
    p.add('charcoal', laid(ring, (HX, HY, face + sgn * base), (0, 0, sgn)))
    gasket = kit.lathe([(0.735, 0.085), (0.735, 0.02), (0.655, 0.01)], SEG)
    p.add('gasket', laid(gasket, (HX, HY, face + sgn * base), (0, 0, sgn)))
    p.add('fitting', laid(kit.lathe([(0.665, 0.01), (0, 0.01)], SEG), (HX, HY, face + sgn * base), (0, 0, sgn)))
    br = 1.20 if fore else R['block_r']                     # square bolt blocks round the frame, clear of the sleeve
    for k in range(R['blocks']):
        a = TAU * (k + 0.5) / R['blocks']
        q = Vector((HX + br * math.cos(a), HY + br * math.sin(a), face + sgn * (base + 0.095)))
        t = Vector((-math.sin(a), math.cos(a), 0))
        p.add('grey', box_at((0.11, 0.11, 0.05), q, t, Vector((math.cos(a), math.sin(a), 0)) * sgn, bevel=0.0))


# ---------------------------------------------------------------------------------------------
# The spoke: straight down along -y at x 0, z 4.

def spoke_point(u, v, off, R):
    return Vector((math.sin(u) * (R + off), HY - v, HZ - math.cos(u) * (R + off)))


WIDE = 0.62                                                 # the middle white run, against 0.50 and 0.535 either side (frames 06, 08)
RUNS = [(a, b, (WIDE if (a == 3.49 or a == 4.42) else r0), (WIDE if (a == 3.49 or a == 3.41) else r1), paint)
        for a, b, r0, r1, paint in M.SPOKE_RUNS]


def spoke(p):
    def run(profile, paint):
        bm = ring_tube(profile)
        kit.turn(bm, 'x', 180)
        p.add(paint, kit.move(bm, HX, HY, HZ))
    frames = [3.77]                                         # at r 2.7 and 5.18 the flanges at 2.52 and 4.73 stand for the frames
    for a, b, r0, r1, paint in RUNS:
        if paint == 'white':
            cuts = [a] + [f for f in frames if a < f < b] + [b]
            for x0, x1 in zip(cuts, cuts[1:]):
                lo = x0 + (0.02 if x0 in frames else 0.0)
                hi = x1 - (0.02 if x1 in frames else 0.0)
                run([(r0, lo), (r0, hi)], 'white')
            us = [TAU * j / SEG for j in range(SEG + 1)]
            s = shipkit.seamed(lambda u, v, off: spoke_point(u, v, off, r0), 0.0, TAU, a + 0.02, b - 0.02,
                               grid=(us, [a + 0.02 + (b - a - 0.04) * k / 2 for k in range(3)]), panel_size=(0.5, 0.45), seed=int(a * 10))
            p.add('seam', s['seams'])
        elif paint == 'grey':
            big, small = (r0, r1) if r0 > r1 else (r1, r0)
            if r0 > r1:                                     # a stepped flange collar (r + 0.06, 8 cm) at the wide end
                prof = [(r0, a - 0.04), (r0 + 0.06, a - 0.03), (r0 + 0.06, a + 0.04), (r1, b)]
            else:
                prof = [(r0, a), (r1 + 0.06, b - 0.04), (r1 + 0.06, b + 0.03), (r1, b + 0.04)]
            run(prof, 'grey')
        elif paint == 'charcoal':
            run([(r0 + 0.06, a - 0.3), (r0 + 0.06, a + 0.07), (r0, a + 0.09), (r1, b)], 'charcoal')
        else:
            run([(r0, a), (r1, b)], paint)
            for k in range(9):                              # stringer ribs on the ribbed neck
                u = TAU * (k + 0.5) / 9
                q = spoke_point(u, (a + b) / 2, 0.004, r0)
                n = spoke_point(u, (a + b) / 2, 1.0, r0) - spoke_point(u, (a + b) / 2, 0.0, r0)
                p.add('ribbed', box_at((0.03, b - a, 0.022), q, n.cross(Vector((0, -1, 0))), (0, -1, 0), bevel=0.0))
    for f in frames:
        r = 0.535 if f > 4.73 else (WIDE if 3.49 < f < 4.42 else 0.50)
        run([(r, f - 0.02), (r + 0.045, f - 0.016), (r + 0.045, f + 0.016), (r, f + 0.02)], 'grey')
    last = RUNS[-1]
    run([(last[3], last[1]), (0.0, last[1])], 'white')     # the foot's cap, sunk 3 cm in module 0
    # small boxes on the spoke near the hub
    for sx, sz, y0 in ((-0.52, 4.1, 2.62), (0.45, 3.75, 3.6)):
        p.add('grey', box_at((0.12, 0.22, 0.12), (sx, HY - y0, sz), (0, 0, 1), (0, -1, 0), bevel=0.01))
    # the red lamps, fore and aft
    for x, y, z in M.SPOKE_LAMPS:
        sg = 1 if z > HZ else -1
        surf = HZ + sg * math.sqrt(0.5 ** 2 - x ** 2)
        boss_len = abs(z - surf) + 0.03
        p.add('grey', laid(kit.lathe([(0.075, -0.03), (0.075, boss_len - 0.03), (0, boss_len - 0.03)], 12), (x, y, surf), (0, 0, sg)))
        p.add('lamp_red', laid(kit.lathe([(0.044, -0.01), (0.044, 0.012), (0, 0.012)], 12), (x, y, z), (0, 0, sg)))


# ---------------------------------------------------------------------------------------------
# Ports: the junction, its arms, the two side ports.

def port(p, base, d, r, long, body='grey', segments=SEG, spokes=8, ring=False, lip=True):
    """A round port of cells: a body with a stepped collar under a thick lipped rim, its face
    10 cm deep inside, a dark back and a grille of grey radial bars (4 by 4 cm) round a hub cap."""
    d = Vector(d).normalized()
    w = 0.09                                                # the rim's wall
    if lip:                                                 # a collar stepping out to the rim
        prof = [(r * 0.9, 0.0), (r, long - 0.1), (r, long), (r - w, long), (r - w, long - 0.1)]
    else:
        prof = [(r, 0.0), (r, long), (r - w, long), (r - w, long - 0.1)]
    p.add(body, laid(kit.lathe(prof, segments), base, d))  # its foot sinks into what it stands on
    p.add('dark', laid(kit.lathe([(r - w + 0.004, long - 0.1), (0, long - 0.1)], segments), base, d))
    hub_r = max(0.06, r * 0.16)
    x, y, n = shipkit.frame(d)
    face = Vector(base) + d * (long - 0.1)
    p.add('grey', laid(kit.lathe([(hub_r, -0.01), (hub_r, 0.05), (0, 0.05)], 8), face, d))
    for k in range(spokes):
        a = TAU * k / spokes
        dirv = x * math.cos(a) + y * math.sin(a)
        mid = (hub_r + r - w) / 2
        p.add('grey', box_at((0.04, r - w - hub_r + 0.01, 0.04), face + dirv * mid + d * 0.018, dirv.cross(d), dirv, bevel=0.0))
    if ring:                                                # a middle ring: the bars and it make cells
        rm = (hub_r + r - w) / 2
        p.add('grey', laid(kit.lathe([(rm - 0.02, -0.002), (rm + 0.02, -0.002), (rm + 0.02, 0.038), (rm - 0.02, 0.038)], 16, closed=True), face, d))


def junction(p):
    J = M.JUNCTION
    bx, by, bz = J['at']
    port(p, (bx, by, bz), (0, 0, 1), J['r'], J['long'], 'charcoal', SEG, 9)
    root = Vector((bx, by, bz + 0.28))
    for d, length in J['arms']:
        dv = Vector(d)
        arm = kit.lathe([(0.31, 0.3), (0.31, 0.40), (0.28, 0.44), (0.28, length + 0.05)], 12)   # its ends sink in the port and the hub
        p.add('charcoal', laid(arm, root, dv))
        end = root + dv * (length + 0.2)
        port(p, end - Vector((0, 0, 0.25)), (0, 0, 1), 0.37, 0.55, 'charcoal', 16, 5, lip=False)
    port(p, (-1.67 + 0.4, 8.16, 4.34), (-1, 0, 0), 0.42, 0.98 + 0.4, 'grey', 16, 5)
    port(p, (-0.81, 8.35, 4.87 - 0.1), (0, 0, 1), 0.45, 0.58 + 0.1, 'white', 16, 5)


# ---------------------------------------------------------------------------------------------
# The Landers.

def cut_box(half, cuts, apexes=()):
    """A box of half sizes with every corner cut by its own depth: a convex cut stone."""
    hx, hy, hz = half
    pts = []
    k = 0
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                c = cuts[k % len(cuts)]
                k += 1
                corner = Vector((sx * hx, sy * hy, sz * hz))
                pts.append(corner - Vector((sx * c, 0, 0)))
                pts.append(corner - Vector((0, sy * c * 0.8, 0)))
                pts.append(corner - Vector((0, 0, sz * c * 0.9)))
    pts += [Vector(q) for q in apexes]                      # off-centre apexes: a big face rises to a shallow pyramid
    return hull_solid(pts)


def lander(p, L, seed):
    rng = random.Random(seed)
    s = L['side']
    at = Vector(L['at'])
    rot = Matrix.Rotation(math.radians(-s * 7.0), 3, 'Z')
    hx, hy, hz = L['half']
    rim = hz - 0.12                                         # the fore and aft faces' rims sit back so their apexes keep under z 6.5
    body = cut_box((hx, hy, rim), [0.38, 0.30, 0.42, 0.34, 0.36, 0.40, 0.28, 0.38],
                   [(-0.18, s * 0.1, rim + 0.26), (0.12, -s * 0.08, -rim - 0.26), (-hx - 0.2, s * 0.06, 0.05)])
    small = cut_box((0.51, 0.46, 0.47), [0.22, 0.18, 0.25, 0.2])
    kit.move(small, 1.03 + 0.2, 0.0, -0.05)
    solids = [body, small]
    k = 0
    for solid in solids:
        for f in solid.faces:
            if f.calc_area() < 0.12:
                continue
            pts = [v.co.copy() for v in f.verts]
            paint = ('pod', 'charcoal')[k % 2]
            k += 1
            p.add(paint, slab_on(pts, f.normal, 0.07, 0.014))
        p.add('chine', solid)
    # the square port on the fore face, the round fitting on the outer end, four vents along the outer side
    sz = 0.47 - 0.05                                        # the square port on the second block's flat fore face
    p.add('chine', box_at((0.26, 0.26, 0.05), Vector((1.23, 0, sz + 0.01)), (1, 0, 0), (0, 1, 0), bevel=0.0))
    p.add('dark', box_at((0.17, 0.17, 0.05), Vector((1.23, 0, sz + 0.022)), (1, 0, 0), (0, 1, 0), bevel=0.0))
    p.add('grey', laid(kit.lathe([(0, -0.14), (0.16, -0.14), (0.16, 0.03), (0.12, 0.06), (0, 0.06)], 12), (-hx - 0.2, s * 0.06, 0.05), (-1, 0, 0)))
    for i in range(4):
        x = -0.6 + 0.3 * i
        p.add('dark', box_at((0.16, 0.06, 0.04), Vector((x, s * (L['half'][1] + 0.005), 0.1)), (1, 0, 0), (0, 0, s), bevel=0.0))
    return rot, at


def build(stand):
    p = Pieces()
    band(p)
    receiver(p, False)
    receiver(p, True)
    spoke(p)
    junction(p)
    p.put(stand)
    for i, L in enumerate(M.LANDERS):
        q = Pieces()
        rot, at = lander(q, L, 5 + i)
        for bms in q.bms.values():
            for bm in bms:
                for v in bm.verts:
                    v.co = at + rot @ v.co
        q.put(stand, smooth=1)
