# The mandibles, as Blender builds them: the two forward arms either side of the 2 m slot, and the
# notch's back wall between them. Each arm thins toward its tip: its half thickness about MID falls
# from JAW_TOP (0.82) at JAW_ROOT, where its lips meet the rim's, to TIP_HALF (0.45) at the slabs'
# end, and its top plate falls a further DROP (0.15) toward the outer edge, as a continuation of
# the saucer's cone. A top and a bottom plate lip, LIP_T thick, are lofted over that section; the
# 'machine' core between them is set in TRENCH_IN behind the outer edge (the machinery trench,
# continuous with the rim's, packed end to end with bays of units, ribs, tanks and two pipe runs)
# and SLOT_IN behind the inner face (the slot's shallower trench of panels, a pipe and a pair of
# service ports). The top is the pale skin with 25 mm seams in 'plate' following its slope, a
# raised band along the inboard edge, raised panels, two grey and one rust-red toned panel and two
# round wells with a bolted bezel and a cross-braced fitting; the belly has stepped panels, seams,
# a long slot recess and two floodlamps in deep bezels; the tip ends in a recess of small bevelled
# units in two rows with pipes across them under the overhanging lips, a bolted step plate and
# forked prongs that reach JAW_TIP exactly. The port arm (+x) is built; the starboard one is built
# by the same code with another variant and mirrored, so its bays, its pipe heights, its wells'
# bracing, a missing top plate, its toned panels and its tip boxes differ.
#
# Frame: the ship's (measures.py): metres, +z the nose, +y up, deck y = 0, +x port. Node 'hull'.
#
# For the page:
# - Free flat faces for markings: each arm's top, middle about (+-3.2, 3.62, 6.4), 1.4 x 1.6 m,
#   facing +y, tilted about 2.5 degrees forward and 2 degrees outboard (aft of the big well, no
#   seam crosses it).
# - The lamps: lit discs at (+-3.05, 2.27, 8.75) and (+-2.54, 2.41, 11.86), radius 0.15, facing -y.
# - The tips' prongs end at z = JAW_TIP (13.85); nothing of the arms is below y 2.0.
import math
import random

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M
import trim

ZS = M.JAW_TIP - 0.30             # the slabs end here; the tip fittings reach JAW_TIP
TIP_HALF = 0.45                   # the arm's half thickness at ZS
DROP = 0.15                       # how far the top falls toward the outer edge
DROP_RUN = 1.5                    # over this length forward of JAW_ROOT the outward fall grows in
STEP_X = 1.55                     # the stepped notch on the inboard corner of each tip
STEP_Z = ZS - 0.45                # how far back that notch goes
TRENCH_IN = 0.28                  # the outer trench's back wall, inside the plate edges
SLOT_IN = 0.10                    # the slot-side trench's depth
WELL_D = 0.20                     # the top wells' depth
BAND_X = M.JAW_INNER + 0.30       # the raised band along the inboard edge ends here
CORE_END = STEP_Z - 0.02          # the core stops here: the tip's recess goes back under the lips
DIR = (M.EDGE_TIP - M.EDGE_ROOT, M.JAW_TIP - M.JAW_ROOT)
_L = math.hypot(*DIR)
DIR = (DIR[0] / _L, DIR[1] / _L)  # along the skewed outer edge, forward
OUT = (DIR[1], 0.0, -DIR[0])      # the outer edge's normal (port arm): out and a little forward
SEG = 16                          # sides of the wells, lamps and ports
SEAM_W = 0.026                    # a top seam's width
STATIONS = [M.JAW_START, M.JAW_ROOT] + [M.JAW_ROOT + DROP_RUN * k / 2 for k in (1, 2)] + \
    [M.JAW_ROOT + DROP_RUN + (STEP_Z - M.JAW_ROOT - DROP_RUN) * k / 7 for k in range(1, 8)]


def edge(z):
    return M.jaw_edge(z)


def core_x(z):
    return edge(z) - TRENCH_IN


def half(z):
    """The arm's half thickness about MID at z: the rim's to JAW_ROOT, then falling to TIP_HALF."""
    t = min(max((z - M.JAW_ROOT) / (ZS - M.JAW_ROOT), 0.0), 1.0)
    return M.JAW_TOP + (TIP_HALF - M.JAW_TOP) * t


def drop(x, z):
    ramp = min(max((z - M.JAW_ROOT) / DROP_RUN, 0.0), 1.0)
    u = min(max((x - BAND_X) / (edge(z) - BAND_X), 0.0), 1.0)
    return DROP * ramp * u


def top_y(x, z):
    return M.MID + half(z) - drop(x, z)


def bot_y(z):
    return M.MID - half(z)


def top_normal(x, z, e=0.02):
    gx = (top_y(x + e, z) - top_y(x - e, z)) / (2 * e)
    gz = (top_y(x, z + e) - top_y(x, z - e)) / (2 * e)
    return Vector((-gx, 1.0, -gz)).normalized()


def belly_normal(z, e=0.02):
    gz = (bot_y(z + e) - bot_y(z - e)) / (2 * e)
    return Vector((0.0, 1.0, -gz)).normalized()         # the belly's up: its outward face looks the other way


def trench_span(z):
    """The outer trench's opening at z, from the bottom lip's top to the top lip's underside at the edge."""
    return M.MID - half(z) + M.LIP_T, top_y(edge(z), z) - M.LIP_T


def slot_span(z):
    return M.MID - half(z) + M.LIP_T, M.MID + half(z) - M.LIP_T


def wall(z, y, out=0.0):
    """A point on the outer trench's back wall at z, out metres toward the lips."""
    return (core_x(z) + out * OUT[0], y, z + out * OUT[2])


def orient(bm, at, n):
    """A shape built round its local +y turned so +y lies along n, then moved to at."""
    q = Vector((0, 1, 0)).rotation_difference(Vector(n).normalized())
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=q.to_matrix())
    return kit.move(bm, *at)


def rings_solid(rings):
    """A closed solid through rings of points (the same count each), capped at both ends."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(rings[0])
    for a, b in zip(vs, vs[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bm.faces.new(list(reversed(vs[0])))
    bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def top_section(z, xi, xo, lift=0.0, thick=M.LIP_T):
    xm = max(BAND_X, xi + 0.05)
    return [(xi, top_y(xi, z) + lift - thick, z), (xm, top_y(xm, z) + lift - thick, z), (xo, top_y(xo, z) + lift - thick, z),
            (xo, top_y(xo, z) + lift, z), (xm, top_y(xm, z) + lift, z), (xi, top_y(xi, z) + lift, z)]


def lip_pieces(section, chamfer=0.15):
    """The arm's plan lofted with section(z, xi, xo): the long body, and the tip forward of the
    stepped inboard notch cut square with its outer corner chamfered."""
    body = rings_solid([section(z, M.JAW_INNER, edge(max(z, M.JAW_ROOT))) for z in STATIONS])
    zc = ZS - chamfer
    tipz = [(STEP_Z, edge(STEP_Z)), (zc, edge(zc)), (ZS, edge(ZS) - chamfer)]
    nose = rings_solid([section(z, STEP_X, xo) for z, xo in tipz])
    return body, nose


def ribbon(p0, p1, w, surf, n=4, up=0.004, down=0.006):
    """A seam strip w wide from p0 to p1 (x, z) laid on the surface surf(x, z), up proud of it."""
    dx, dz = p1[0] - p0[0], p1[1] - p0[1]
    ll = math.hypot(dx, dz)
    ax, az = -dz / ll * w / 2, dx / ll * w / 2
    rings = []
    for i in range(n + 1):
        t = i / n
        x, z = p0[0] + dx * t, p0[1] + dz * t
        y = surf(x, z)
        rings.append([(x - ax, y - down, z - az), (x + ax, y - down, z + az), (x + ax, y + up, z + az), (x - ax, y + up, z - az)])
    return rings_solid(rings)


def patch(x0, x1, z0, z1, lift, thick, surf, bevel=0.01, n=2):
    """A panel conformed to surf over x0..x1, z0..z1, standing lift proud, thick deep, chamfered."""
    rings = []
    for i in range(n + 1):
        z = z0 + (z1 - z0) * i / n
        rings.append([(x0, surf(x0, z) + lift - thick, z), (x1, surf(x1, z) + lift - thick, z),
                      (x1, surf(x1, z) + lift, z), (x0, surf(x0, z) + lift, z)])
    bm = rings_solid(rings)
    if bevel > 0:
        kit.bevel(bm, bevel)
    return bm


def clear_of_wells(p0, p1, pad=0.09):
    """The pieces of the line p0..p1 that keep pad clear of every top well's rim."""
    cuts = [(0.0, 0.0), (1.0, 1.0)]
    dx, dz = p1[0] - p0[0], p1[1] - p0[1]
    ll = dx * dx + dz * dz
    for x, z, r in M.JAW_WELLS:
        t = ((x - p0[0]) * dx + (z - p0[1]) * dz) / ll
        d = math.hypot(p0[0] + dx * t - x, p0[1] + dz * t - z)
        rr = r + 0.06 + pad
        if d < rr:
            h = math.sqrt(rr * rr - d * d) / math.sqrt(ll)
            cuts.append((t - h, t + h))
    cuts.sort()
    out, t = [], 0.0
    for a, b in cuts[1:]:
        if a > t + 0.02:
            out.append(((p0[0] + dx * t, p0[1] + dz * t), (p0[0] + dx * min(a, 1.0), p0[1] + dz * min(a, 1.0))))
        t = max(t, b)
    return out


class Bin:
    def __init__(self):
        self.parts = {}

    def add(self, paint, bm):
        self.parts.setdefault(paint, []).append(bm)

    def addall(self, shapes, paints):
        for role, bm in shapes.items():
            if len(bm.verts):
                self.add(paints[role], bm)
            else:
                bm.free()


def wells_cutter():
    cut = []
    for x, z, r in M.JAW_WELLS:
        c = kit.cylinder(r, 0.6, at=(0, 0.3 - WELL_D + 0.01, 0), segments=SEG, bevel=0)
        cut.append(orient(c, (x, top_y(x, z), z), top_normal(x, z)))
    return kit.join(*cut)


def top(b, rng, variant):
    """The top: the pale lip lofted on the falling section, 25 mm seams in 'plate' laid on it fore
    and aft and across, the inboard band, raised panels, toned panels and the bolted step plate."""
    body, nose = lip_pieces(top_section)
    lip = kit.join(body, nose)
    kit.bevel(lip, 0.015)
    b.add('hull', kit.carve(lip, wells_cutter()))
    seam = lambda x, z: top_y(x, z)
    xs = (2.0, 2.85, 3.75) if variant == 0 else (2.1, 3.0, 3.85)          # fore-and-aft seams
    for x in xs:
        z1 = min(STEP_Z - 0.1, M.JAW_TIP - (x + 0.15 - M.EDGE_TIP) / (M.EDGE_ROOT - M.EDGE_TIP) * (M.JAW_TIP - M.JAW_ROOT))
        for p0, p1 in clear_of_wells((x, M.JAW_ROOT), (x, z1)):
            b.add('plate', ribbon(p0, p1, SEAM_W, seam, n=max(1, round((p1[1] - p0[1]) / 1.6))))
    zs = [M.JAW_ROOT + 0.05]                                              # seams across, from the band to the edge
    z = zs[0]
    while z < ZS - 1.2:
        z += rng.uniform(0.8, 1.1)
        zs.append(z)
    for z in zs:
        for p0, p1 in clear_of_wells((BAND_X + 0.01, z), (edge(z) - 0.05, z)):
            b.add('plate', ribbon(p0, p1, SEAM_W, seam, n=1))
    a, c = M.JAW_ROOT + 0.3, ZS - 0.7                                     # a seam following the outer edge
    off = 0.32
    pa, pc = (edge(a) - off * OUT[0], a - off * OUT[2]), (edge(c) - off * OUT[0], c - off * OUT[2])
    b.add('plate', ribbon(pa, pc, SEAM_W, seam, n=4))
    b.add('hull', patch(M.JAW_INNER + 0.02, BAND_X - 0.02, M.JAW_START, STEP_Z - 0.04, 0.05, 0.08, seam, bevel=0.012, n=2))
    for k in range(0):                                                    # the band's cross ribs (none: the budget)
        z = 6.1 + k * 1.75 + rng.uniform(-0.2, 0.2)
        b.add('plate', patch(M.JAW_INNER + 0.06, BAND_X - 0.06, z - 0.025, z + 0.025, 0.075, 0.04, seam, bevel=0, n=1))
    raised = [(2.05, 2.75, 9.4, 10.7), (3.1, 3.6, 10.9, 11.6), (3.0, 4.2, 5.2, 5.9)] if variant == 0 else \
        [(2.95, 3.7, 6.0, 7.3), (2.2, 2.75, 10.2, 11.3), (1.45, 1.9, 9.3, 10.4)]
    for x0, x1, z0, z1 in raised:                                         # raised panels: the light finds their chamfers
        b.add('hull', patch(x0, x1, z0, z1, 0.025, 0.04, seam, bevel=0, n=1))
    toned = [(4.1, 4.5, 5.6, 6.2, 'plate'), (1.9, 2.3, 6.3, 6.8, 'plate'), (2.6, 3.1, 6.9, 7.5, 'accent')] if variant == 0 else \
        [(3.3, 3.7, 9.6, 10.0, 'plate'), (4.3, 4.7, 5.3, 6.0, 'plate'), (1.6, 2.0, 7.0, 7.7, 'accent')]
    for x0, x1, z0, z1, p in toned:                                       # toned panels: grey, and one faded red
        b.add(p, patch(x0, x1, z0, z1, 0.008, 0.016, seam, bevel=0, n=1))
    if variant == 1:                                                      # a plate off: the frame and ribs under it
        x0, x1, z0, z1 = 3.05, 3.7, 7.6, 8.5
        b.add('machine', patch(x0, x1, z0, z1, 0.008, 0.016, seam, bevel=0, n=1))
        for k in range(3):
            zz = z0 + 0.2 + k * 0.25
            b.add('metal', patch(x0 + 0.03, x1 - 0.03, zz - 0.018, zz + 0.018, 0.03, 0.03, seam, bevel=0, n=1))
    za = ZS - 0.62                                                        # the bolted step plate on the nose
    tq = [(STEP_X + 0.05, za), (edge(za) - 0.06, za), (edge(ZS - 0.16) - 0.04, ZS - 0.16), (edge(ZS) - 0.2, ZS - 0.02), (STEP_X + 0.05, ZS - 0.02)]
    plate = kit.extrude(tq, 0.04, bevel=0.012, plane='xz', at=(0, 0, 0))
    for v in plate.verts:
        v.co.y += top_y(v.co.x, v.co.z) + 0.012
    b.add('hull', plate)
    x0, x1 = STEP_X + 0.15, edge(ZS) - 0.35                               # its bolt row
    for k in range(5):
        x = x0 + (x1 - x0) * k / 4
        b.add('metal', kit.box(0.026, 0.02, 0.026, at=(x, top_y(x, ZS - 0.5) + 0.035, ZS - 0.5), bevel=0))


def wells(b, variant):
    """Each well a pit WELL_D deep, square to the sloping top: a bolted bezel, a 'machine' cup and a
    cross-braced fitting with a hub and a unit standing in it."""
    turn = 0.0 if variant == 0 else math.pi / 4
    for x, z, r in M.JAW_WELLS:
        at, n = (x, top_y(x, z), z), top_normal(x, z)
        y0 = -WELL_D
        prof = [(0.0, y0), (r + 0.055, -0.006), (r + 0.055, 0.008), (r - 0.014, 0.016), (r - 0.014, y0 + 0.02), (0.0, y0 + 0.02)]
        cup = kit.move(kit.lathe([(px, py - y0) for px, py in prof], SEG, closed=True), 0, y0, 0)
        b.add('machine', orient(cup, at, n))
        y = y0 + 0.09
        for k in range(2):                                                # the cross-braced fitting
            a = turn + k * math.pi / 2
            dx, dz = math.cos(a) * (r - 0.02), math.sin(a) * (r - 0.02)
            b.add('metal', orient(shipkit.beam((-dx, y, -dz), (dx, y, dz), 0.018, square=True, bevel=0.0), at, n))
        hub = kit.box(r * 0.4, 0.07, r * 0.4, at=(0, y, 0), bevel=0)
        b.add('plate', orient(hub, at, n))
        a = turn + math.pi / 4
        unit = kit.box(r * 0.3, 0.06, r * 0.24, at=(math.cos(a) * r * 0.55, y0 + 0.05, math.sin(a) * r * 0.55), bevel=0)
        b.add('machine', orient(unit, at, n))


def bot_section(z, xi, xo):
    yb = bot_y(z)
    return [(xi, yb, z), (xo, yb, z), (xo, yb + M.LIP_T, z), (xi, yb + M.LIP_T, z)]


def belly(b, rng, variant):
    """The belly: the bottom lip with a long slot recess and the two lamps, seams under it and
    stepped panels."""
    body, nose = lip_pieces(bot_section)
    lip = kit.join(body, nose)
    kit.bevel(lip, 0.012)
    sx, sz0, sz1 = 1.75, 5.6, 10.6                                         # the long slot recess
    rec = rings_solid([[(sx - 0.17, bot_y(z) - 0.05, z), (sx + 0.17, bot_y(z) - 0.05, z), (sx + 0.17, bot_y(z) + 0.12, z),
                        (sx - 0.17, bot_y(z) + 0.12, z)] for z in (sz0, sz1)])
    b.add('hull', kit.carve(lip, rec))
    for k in range(3):                                                     # ribs across the recess
        z = sz0 + 0.3 + k * (sz1 - sz0 - 0.6) / 2
        b.add('machine', kit.box(0.33, 0.05, 0.05, at=(sx, bot_y(z) + 0.105, z), bevel=0))
    b.add('metal', shipkit.beam((sx, bot_y(sz0) + 0.07, sz0 + 0.05), (sx, bot_y(sz1) + 0.07, sz1 - 0.05), 0.025, segments=6, bevel=0.0))
    for x, z in M.JAW_LAMPS:                                               # floodlamps: a deep bezel, the lit disc set up inside it
        at, n = (x, bot_y(z), z), belly_normal(z)
        bez = kit.lathe([(0.15, 0.01), (0.15, -0.035), (0.215, -0.035), (0.215, 0.01)], SEG, closed=True)
        b.add('metal', orient(bez, at, n))
        b.add('lamp', orient(kit.cylinder(0.15, 0.03, at=(0, -0.005, 0), segments=SEG, bevel=0), at, n))
    panels = [(3.3, 5.0, 7.6), (2.1, 9.6, 11.0)] if variant == 0 else [(3.4, 5.2, 7.2), (2.3, 9.4, 11.2)]
    belly_s = lambda x, z: bot_y(z)
    for x0, z0, z1 in panels:                                              # stepped panels under the belly
        b.add('hull', patch(x0, edge(z1) - 0.1, z0, z1, 0.0, 0.03, lambda x, z: bot_y(z) - 0.02, bevel=0, n=1))
    for z in ((7.9, 10.2, 12.4) if variant == 0 else (7.6, 9.1, 12.2)):     # seams across the belly
        b.add('plate', ribbon((2.0, z), (edge(z) - 0.06, z), SEAM_W, belly_s, n=1, up=0.006, down=0.004))
    b.add('plate', ribbon((2.25, 5.0), (2.25, 13.3), SEAM_W, belly_s, n=4, up=0.006, down=0.004))


def core(b):
    """The 'machine' core between the lips, the trenches' back walls: set in under the outer
    trench and the slot, and stopping at CORE_END so the lips overhang the tip's recess. Its top
    sinks into the top lip; the wells are cut out of it too."""
    zs = [z for z in STATIONS if z < CORE_END - 0.05] + [CORE_END]

    def sec(z):
        xi, xo = M.JAW_INNER + SLOT_IN, core_x(max(z, M.JAW_ROOT))
        lo = bot_y(z) + M.LIP_T - 0.01
        return [(xi, lo, z), (xo, lo, z), (xo, top_y(xo, z) - M.LIP_T + 0.01, z), (BAND_X, top_y(BAND_X, z) - M.LIP_T + 0.01, z),
                (xi, top_y(xi, z) - M.LIP_T + 0.01, z)]
    b.add('machine', kit.carve(rings_solid([sec(z) for z in zs]), wells_cutter()))


def bay_unit(b, rng, z, span, lo, hi):
    """One bay of the outer trench, span long at z, between heights lo and hi."""
    mid = z + span / 2
    h = hi - lo
    kind = rng.random()
    if kind < 0.3:                                                         # a stack of two or three units
        n = 2 if h < 0.7 else 3
        hh = (h - 0.04) / n - 0.02
        y = lo + 0.02
        for k in range(n):
            p = rng.choice(('plate', 'machine', 'machine', 'metal'))
            b.add(p, shipkit.place(kit.box(span - 0.06, hh, rng.uniform(0.1, 0.2), at=(0, 0, 0.0), bevel=0), wall(mid, y + hh / 2), OUT))
            y += hh + 0.02
    elif kind < 0.5:                                                       # a pair of tanks along the arm in a cradle
        for k in range(2):
            y = lo + h * (0.3 + 0.4 * k)
            b.add('machine', shipkit.place(kit.cylinder(min(0.09, h * 0.18), span - 0.08, at=(0, 0, 0.12), axis='x', segments=6, bevel=0), wall(mid, y), OUT))
        b.add('plate', shipkit.place(kit.box(0.05, h - 0.06, 0.1, at=(0, 0, 0.03), bevel=0), wall(mid, (lo + hi) / 2), OUT))
    elif kind < 0.75:                                                      # a pack of ribs with a cross bar
        for k in range(2):
            zz = z + span * (k + 0.5) / 2
            b.add('machine', shipkit.place(kit.box(0.03, h * rng.uniform(0.7, 0.95), rng.uniform(0.12, 0.2), at=(0, 0, 0.0), bevel=0), wall(zz, (lo + hi) / 2), OUT))
        b.add('plate', shipkit.place(kit.box(span - 0.06, 0.05, 0.08, at=(0, 0, 0.0), bevel=0), wall(mid, lo + h * 0.65), OUT))
    else:                                                                  # a valve block with its stubs
        yv = lo + h * rng.uniform(0.35, 0.65)
        b.add('plate', shipkit.place(kit.box(span - 0.1, min(0.3, h * 0.5), 0.16, at=(0, 0, 0.0), bevel=0), wall(mid, yv), OUT))
        for k in (-1, 1):
            b.add('metal', shipkit.place(kit.cylinder(0.025, 0.14, at=(0, 0, 0.13), axis='z', segments=6, bevel=0), wall(mid + k * span * 0.25, yv), OUT))
    b.add('plate', shipkit.place(kit.box(0.04, h + 0.02, 0.05, at=(0, 0, 0.0), bevel=0), wall(z + span + 0.012, (lo + hi) / 2), OUT))  # the frame between bays


def trench(b, rng, variant):
    """The outer trench: bays back to back on the back wall under the lips, 0.3 to 0.5 m long, a
    frame rib between each, two pipe runs the arm's length and hose loops."""
    z = M.JAW_ROOT + 0.05
    end = CORE_END - 0.05
    while z < end - 0.2:
        span = min(rng.uniform(1.6, 2.0), end - z)
        lo, hi = trench_span(z + span)
        lo, hi = lo + 0.01, hi - 0.03
        if rng.random() < 0.08:                                            # a rare gap: the back wall shows
            z += span + 0.025
            continue
        bay_unit(b, rng, z, span, lo, hi)
        if rng.random() < 0.0:                                             # a hose loop over the bay (none: the budget)
            pts = [wall(z + 0.05, hi - 0.06, 0.12), wall(z + span / 2, lo + 0.12, 0.22), wall(z + span - 0.05, hi - 0.08, 0.12)]
            b.add('hose', kit.tube(pts, 0.018, segments=6, steps=2))
        z += span + 0.025
    for f, r in ((0.78, 0.04),) if variant == 0 else ((0.3, 0.045),):  # the pipes the arm's length
        pts = []
        for k in range(6):
            zz = M.JAW_ROOT - 0.2 + (end - 0.1 - M.JAW_ROOT + 0.2) * k / 5
            lo, hi = trench_span(zz)
            pts.append(wall(zz, lo + (hi - lo) * f, 0.24))
        b.addall(shipkit.pipe_run(pts, r, clamp_every=2.8, segments=6, steps=1), {'pipe': 'metal', 'clamps': 'machine'})


def slot_face(b, rng, variant):
    """The slot side: a shallow trench of panels and ribs back to back, a pipe along it and a pair
    of round service ports."""
    xw = M.JAW_INNER + SLOT_IN
    z = M.ZC + M.NOTCH + 0.1
    spot = 7.4 if variant == 0 else 10.2
    while z < STEP_Z - 0.3:
        span = min(rng.uniform(1.6, 2.0), STEP_Z - 0.1 - z)
        mid = z + span / 2
        lo, hi = slot_span(z + span)
        lo, hi = lo + 0.02, hi - 0.02
        if abs(mid - spot) < 0.45 or rng.random() < 0.08:
            z += span + 0.03
            continue
        h = hi - lo
        if rng.random() < 0.55:                                            # a panel with a rib across it
            hh = h * rng.uniform(0.6, 0.9)
            y = lo + (h - hh) * rng.random() + hh / 2
            b.add(rng.choice(('plate', 'machine', 'machine')), kit.box(0.06, hh, span - 0.04, at=(xw - 0.025, y, mid), bevel=0))
            if rng.random() < 0.4:
                b.add('metal', kit.box(0.04, 0.04, span - 0.08, at=(xw - 0.065, y + hh * 0.3, mid), bevel=0))
        else:                                                              # two stacked boxes
            for k in range(2):
                hh = h / 2 - 0.04
                b.add(rng.choice(('plate', 'machine')), kit.box(0.07, hh, span - 0.05, at=(xw - 0.03, lo + 0.02 + hh / 2 + k * (hh + 0.04), mid), bevel=0))
        b.add('plate', kit.box(0.05, h + 0.02, 0.04, at=(xw - 0.02, (lo + hi) / 2, z + span + 0.015), bevel=0))
        z += span + 0.03
    f = 0.75 if variant == 0 else 0.25
    pts = []
    for k in range(5):
        zz = M.ZC + M.NOTCH + 0.1 + (STEP_Z - 0.3 - M.ZC - M.NOTCH - 0.1) * k / 4
        lo, hi = slot_span(zz)
        pts.append((xw - 0.11, lo + (hi - lo) * f, zz))
    b.addall(shipkit.pipe_run(pts, 0.03, clamp_every=3.5, segments=6, steps=1), {'pipe': 'metal', 'clamps': 'machine'})
    lo, hi = slot_span(spot)
    for k in (-1, 1):                                                      # the paired service ports: a bolted ring, a dark socket
        pass                                                               # the ports are left out for the budget


def tip(b, rng, variant):
    """The built end: under the overhanging lips a recess of small bevelled units in two rows with
    pipes across them, forked prongs on yokes and a box standing forward of it to JAW_TIP."""
    zb = CORE_END
    x0, x1 = M.JAW_INNER + SLOT_IN + 0.02, core_x(zb) - 0.02
    lo, hi = trench_span(ZS)
    lo, hi = lo + 0.015, hi - 0.015
    rows = 2
    rh = (hi - lo) / rows
    for r in range(rows):
        x = x0
        while x < x1 - 0.1:
            w = min(rng.uniform(0.6, 0.8), x1 - x)
            uh = min(0.25, rh - 0.03) * rng.uniform(0.8, 1.0)
            d = rng.uniform(0.1, 0.22)
            y = lo + rh * (r + 0.5)
            b.add(rng.choice(('plate', 'machine', 'machine')), kit.box(w - 0.03, uh, d, at=(x + w / 2, y, zb + d / 2 - 0.01), bevel=0))
            x += w
    for f, r in ((0.5, 0.028), (0.08, 0.02)):                              # pipes across the units
        y = lo + (hi - lo) * f
        pts = [(x0 + 0.05, y, zb + 0.26), (x1 - 0.05, y, zb + 0.26)]
        b.addall(shipkit.pipe_run(pts, r, clamp_every=2.0, segments=6, steps=1), {'pipe': 'metal', 'clamps': 'machine'})
    xa = edge(ZS) - 0.5
    xb = 2.05 if variant == 0 else 2.3
    for x in (xa, xb):                                                     # the forked prongs and their yokes
        for dy in (-0.17, 0.05):
            b.add('metal', shipkit.beam((x, M.MID + dy, zb + 0.3), (x, M.MID + dy, M.JAW_TIP), 0.035, square=True, bevel=0.0))
        b.add('machine', kit.box(0.16, 0.34, 0.14, at=(x, M.MID - 0.06, ZS - 0.03), bevel=0))
    bw = 0.32 if variant == 0 else 0.22
    b.add('plate', kit.box(bw, 0.24, 0.3, at=((xa + xb) / 2, M.MID - 0.04, ZS + 0.02), bevel=0.012))
    b.add('dark', kit.box(bw * 0.7, 0.07, 0.02, at=((xa + xb) / 2, M.MID - 0.0, ZS + 0.17), bevel=0))


def arm(variant):
    rng = random.Random(41 + variant * 17)
    b = Bin()
    core(b)
    top(b, rng, variant)
    wells(b, variant)
    belly(b, rng, variant)
    trench(b, rng, variant)
    slot_face(b, rng, variant)
    tip(b, rng, variant)
    return b


def notch_wall(b):
    """The back of the slot: a recessed face of machinery at NOTCH, x -1 to 1."""
    zw = M.ZC + M.NOTCH
    hz = half(zw)
    b.add('machine', kit.box(2.1, 2 * hz - 0.04, 0.3, at=(0, M.MID, zw - 0.1), bevel=0))
    for y in (M.MID + hz - 0.1, M.MID - hz + 0.1):                         # the lips round it
        b.add('hull', kit.box(2.06, 0.18, 0.4, at=(0, y, zw + 0.03), bevel=0.015))
    b.add('plate', kit.box(1.1, 0.7, 0.3, at=(-0.2, M.MID + 0.05, zw + 0.16), bevel=0.012))
    b.add('machine', kit.box(0.9, 0.06, 0.04, at=(-0.2, M.MID + 0.25, zw + 0.32), bevel=0))
    for k in range(3):                                                     # the box's latches
        b.add('metal', kit.box(0.06, 0.08, 0.03, at=(-0.6 + k * 0.4, M.MID - 0.1, zw + 0.32), bevel=0))
    for k in range(4):                                                     # a louvre beside the box
        b.add('heat', kit.box(0.5, 0.04, 0.06, at=(0.62, M.MID - 0.2 + k * 0.1, zw + 0.06), bevel=0))
    for y in (M.MID + 0.5, M.MID - 0.48):
        b.addall(shipkit.pipe_run([(-1.05, y, zw + 0.12), (1.05, y, zw + 0.12)], 0.04, clamp_every=1.4, segments=6, steps=1), {'pipe': 'metal', 'clamps': 'machine'})


def build(stand):
    port = arm(0)
    star = arm(1)
    for paint, bms in port.parts.items():
        for bm in bms:
            stand.add('hull', paint, bm)
    for paint, bms in star.parts.items():
        for bm in bms:
            stand.add('hull', paint, kit.mirror(bm))
    nb = Bin()
    notch_wall(nb)
    for paint, bms in nb.parts.items():
        for bm in bms:
            stand.add('hull', paint, bm)


build = trim.lean('mandibles', build, 1.0)       # flat runs merged only: nothing is decimated
