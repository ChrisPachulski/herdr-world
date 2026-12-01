# The Halo's ring: the ring wing of airfoil section standing round the spine, coaxial with it, its
# four faired spokes and their root fillets, the hub collar on the spine, the four control vanes on
# their hinge posts across the exit, the four thruster pods on faired pylons off the outer skin with
# their reaction nozzles, the six downward lift nozzles under the port, bottom and starboard pods,
# the two nav lamp lenses, the panel seams and access panels on the outer skin, and the doubler
# pads the ring legs' housings and braces sit on. Built from today's ring.js (halfThick, PROFILE,
# outside()) and measures.py, at today's numbers.
#
# Frame: the contract's (+z the nose, +y up, +x port, the deck at y = 0). The ring's axis is the
# spine's, y = M.AXIS along z; an angle a round it runs from the top toward port (M.around). x
# below is the distance aft of the ring's leading edge along its chord (0 at z M.RING['lead'],
# 2.60 at the trailing edge); d is the distance out from the chord line at radius M.RING['r'].
#
# For the page:
# - 'ring_outer': the outer skin, x 0.20 to 2.60 at every angle and the 18 mm trailing edge band;
#   a smooth surface of revolution, u round the axis from the top, v along the chord from the lead.
#   It starts 5 mm proud of the lip at x 0.20 (the lap joint's step) with a fastener row every 5
#   degrees at x 0.218 ('alloy_seam'). Raised on it: four access doors ('alloy' plates 4 mm proud,
#   a 'steel' hinge forward and two 'steel' latches aft, fasteners round the edge) over
#   outerDrawing's ACCESS 1 to 4: centred at 55, 125, 235 and 305 degrees, 4.04 degrees either
#   side, x 1.00 to 1.50 (the doors at 125 and 235 stop 0.4 degrees short of the leg roots'
#   doublers); and four doubler pads (below). The seams every 15 degrees and on the spar lines,
#   the blue band and NO STEP are the page's to draw (none modelled, none doubled).
# - 'ring_inner': the inner skin, x 0.20 to 2.60; 'ring_lip': the lip, the first 0.20 of the chord
#   on both sides round the leading edge. Smooth surfaces of revolution, nothing raised on them.
# - 'pod': each pod's nose fairing (z -2.45 to -2.930) and body (z -2.935 to the tail lip at
#   -4.40), surfaces of revolution about the pod's axis at radius 5.00, u round the pod, v tail to
#   nose. Between them a 5 mm hairline groove in 'seam'; the tail lip (z -4.40, radius 0.24 to
#   0.205) is 'pod' too, for the drawing's dark tail; inside it a graphite throat. Four reaction
#   ports per pod at z -3.70 on the diagonals off the pylon. The pods' blue ring is the page's.
# - Spokes (root fairings swelling over 0.35 m at both ends), pylons and collar carry their seams, root fastener rows and one access panel per
#   spoke (on the face toward rising angle a) as 'alloy_seam' relief 2.5 mm proud; nothing for the page.
# - Lift nozzle exits: under the port, bottom and starboard pods at z -3.05 and -3.85, each exit
#   0.16 below its pod's belly (M.LIFT), facing down, radius 0.10: the page stands its jets there.
# - Nav lenses: 'lamp_port' on the port pod's outer side about (5.33, 6.20, -3.45), 'lamp_starboard'
#   mirrored at -x; teardrops 0.075 across, 0.13 long, pointing aft.
# - Doubler pads (0.30 round by 0.70 along z, 5 mm proud): the ring legs' roots at 120 degrees either
#   side of the top (M.RING_GEAR['root']) and their braces at M.RING_BRACE either side of the
#   bottom, all centred at z -3.40.
# - Vanes: each blade on its own node (vane_top, vane_port, vane_bottom, vane_starboard), built
#   round M.NODES' pivot on the hinge line z -4.15, with its hinge knuckles ('steel') and its trim
#   tab's outline ('alloy_seam'); the hinge posts and their lugs stay on 'body'.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
R0 = M.RING['r']                                  # the chord line's radius, 4.30
LEAD = M.RING['lead']                             # z of the leading edge
CHORD = M.RING['lead'] - M.RING['trail']          # 2.60
LIP = M.RING['lip']                               # 0.20: the lip's radius, and where the lip paint ends
PEAK = M.RING['peak']                             # 0.86: the thickest station
HALF = M.RING['thick'] / 2                        # 0.22
TE = 0.009                                        # half the trailing edge's finite thickness (18 mm)
LAP = 0.005                                       # the outer skin's edge stands this proud of the polished lip: the joint's step
SEGS = 96                                         # round the ring
LIFT_SEAM = 0.0025                                # seams stand this proud
C = Vector((0.0, M.AXIS, 0.0))

###############
# Small geometry
###############

def radial(a):
    return Vector((math.sin(a), math.cos(a), 0.0))


def tangent(a):
    return Vector((math.cos(a), -math.sin(a), 0.0))


def solid(rows, paints, caps=None, loop_rows=False):
    """A closed solid on rows of points (each a closed loop, all of one length): faces between
    row i and i + 1 in paints[i], the end rows capped in caps (first, last) unless loop_rows joins
    the last row to the first. Gives {paint: bmesh}, normals outward."""
    bm = bmesh.new()
    tag = bm.faces.layers.int.new('paint')
    names = []
    def index(p):
        if p not in names:
            names.append(p)
        return names.index(p)
    vs = [[bm.verts.new(p) for p in row] for row in rows]
    n = max(len(r) for r in rows)
    pairs = list(range(len(rows) - 1)) + ([len(rows) - 1] if loop_rows else [])
    for i in pairs:
        lo, hi = vs[i], vs[(i + 1) % len(rows)]
        k = index(paints[i])
        for j in range(n):
            corners = []
            for v in (lo[j % len(lo)], lo[(j + 1) % len(lo)], hi[(j + 1) % len(hi)], hi[j % len(hi)]):
                if v not in corners:                  # a row of one point is a pole
                    corners.append(v)
            f = bm.faces.new(corners)
            f[tag] = k
    if caps and not loop_rows:
        for row, p in ((vs[0], caps[0]), (vs[-1], caps[1])):
            if len(row) > 2:
                f = bm.faces.new(row)
                f[tag] = index(p)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    out = {}
    for k, p in enumerate(names):
        c = bm.copy()
        t = c.faces.layers.int['paint']
        bmesh.ops.delete(c, geom=[f for f in c.faces if f[t] != k], context='FACES_ONLY')
        bmesh.ops.delete(c, geom=[e for e in c.edges if not e.link_faces], context='EDGES')
        bmesh.ops.delete(c, geom=[v for v in c.verts if not v.link_edges], context='VERTS')
        bmesh.ops.triangulate(c, faces=[f for f in c.faces if len(f.verts) > 4])
        out[p] = c
    bm.free()
    return out


def sheet(quads, out_of):
    """Thin top-only strips (seams): quads of four points, each faced away from out_of(point)."""
    bm = bmesh.new()
    for q in quads:
        f = bm.faces.new([bm.verts.new(p) for p in q])
        f.normal_update()
        mid = sum(q, Vector()) / 4
        if f.normal.dot(mid - out_of(mid)) < 0:
            f.normal_flip()
    return bm


def hexhead(at, normal, r, top, sides=6):
    bm = bmesh.new()
    n = Vector(normal).normalized()
    x = n.cross(Vector((0, 0, 1)))
    if x.length < 1e-6:
        x = n.cross(Vector((1, 0, 0)))
    x.normalize()
    y = n.cross(x)
    f = bm.faces.new([bm.verts.new(Vector(at) + n * top + (x * math.cos(k * TAU / sides) + y * math.sin(k * TAU / sides)) * r) for k in range(sides)])
    f.normal_update()
    if f.normal.dot(n) < 0:
        f.normal_flip()
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    return bm


def foil(n):
    """A symmetric airfoil's loop as (xi along the chord from 0 at the nose to 1, side +-1, NACA
    half thickness per unit thickness, 0.5 at its thickest), nose rounded, trailing edge finite."""
    xs = [(1 - math.cos(math.pi * k / (n - 1))) / 2 for k in range(n)]
    f = lambda x: 5 * (0.2969 * math.sqrt(x) - 0.1260 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4)
    up = [(x, 1, f(x)) for x in reversed(xs)]
    down = [(x, -1, f(x)) for x in xs[1:]]
    return up + down


def smooth(k):
    k = min(max(k, 0.0), 1.0)
    return k * k * (3 - 2 * k)

###############
# The ring's section
###############

def half(x, side):
    """How far the skin stands off the chord line x aft of the lead: a full round lip, a smooth
    swell to the thickest at PEAK, a convex run to a finite trailing edge; the outer skin (side 1)
    fuller aft, the inner (side -1) flatter."""
    if x <= LIP:
        return math.sqrt(max(0.0, LIP * LIP - (LIP - x) ** 2))
    lap = LAP if side > 0 else 0.0
    if x <= PEAK:
        return lap + LIP + (HALF - LIP) * smooth((x - LIP) / (PEAK - LIP))
    s = min((x - PEAK) / (CHORD - PEAK), 1.0)
    p = 0.85 if side > 0 else 1.3
    return lap + TE + (HALF - TE) * math.cos(s * math.pi / 2) ** p


def skin_r(x, side):
    return R0 + side * half(min(max(x, 0.0), CHORD), side)


def skin_normal(x, side):
    """The skin's outward normal in the section as (along the chord aft, out from the axis)."""
    e = 1e-3
    x0, x1 = max(x - e, LIP), min(x + e, CHORD)
    dr = skin_r(x1, side) - skin_r(x0, side)
    t = Vector((x1 - x0, dr)).normalized()
    n = Vector((-t.y, t.x)) * side
    return n


def at(a, x, d):
    """The point at angle a, chord station x and offset d off the chord line."""
    return C + radial(a) * (R0 + d) + Vector((0, 0, LEAD - x))


def on_outer(a, x, off=0.0):
    n = skin_normal(x, 1)
    r = skin_r(x, 1) + n.y * off
    return C + radial(a) * r + Vector((0, 0, LEAD - x - n.x * off))

LIP_STEPS = [-90, -60, -30, 0, 30, 60, 90]         # round the lip, inner to outer (degrees)
OUTER_X = [0.48, 0.98, 1.42, 1.98, CHORD]          # outer skin stations aft of the lip, off the spar seams (a seam over a vertex shades it dark)
INNER_X = [0.62, 1.40, CHORD]                      # the flatter inner skin

def section():
    """The ring's section as a loop of (x, d, paint of the face after it): from the trailing edge
    forward along the inner skin, round the lip, aft along the outer skin, then across the edge."""
    pts = []
    for x in reversed(INNER_X):
        pts.append((x, -half(x, -1), 'ring_inner'))
    for k, deg in enumerate(LIP_STEPS):
        t = math.radians(deg)
        pts.append((LIP - LIP * math.cos(t), LIP * math.sin(t), 'ring_lip' if k < len(LIP_STEPS) - 1 else 'ring_outer'))
    pts.append((LIP, LIP + LAP, 'ring_outer'))        # the skin's edge: a 5 mm step where it laps over the lip
    for x in OUTER_X:
        pts.append((x, half(x, 1), 'ring_outer'))
    return pts


def ring(stand):
    pts = section()
    rows = [[at(TAU * j / SEGS, x, d) for j in range(SEGS)] for x, d, _ in pts]
    paints = [p for _, _, p in pts]
    stand.add('body', {p: p for p in set(paints)}, solid(rows, paints, loop_rows=True), smooth=40)

###############
# Seams, access panels, doubler pads
###############

def ribbon(points, across, w=0.007):
    return [(p0 - a0 * w / 2, p1 - a1 * w / 2, p1 + a1 * w / 2, p0 + a0 * w / 2) for (p0, a0), (p1, a1) in zip(zip(points, across), zip(points[1:], across[1:]))]


def inside(p):
    """A point inside the ring's section near p, for facing the seams out."""
    a = math.atan2(p.x, p.y - M.AXIS)
    return at(a, LEAD - p.z, 0.0)

PANELS = [math.radians(d) for d in (55.0, 125.0, 235.0, 305.0)]    # ring.js outerDrawing's ACCESS 1 to 4
PANEL_X = (1.00, 1.50)                                            # the drawn panels' chord span
PANEL_HALF = math.radians(360.0 * 46 / 4096)                      # 46 px either side of 4096 round
ROOT_A = math.atan2(M.RING_GEAR['root'][0], M.RING_GEAR['root'][1] - M.AXIS)
PADS = [ROOT_A, -ROOT_A, math.pi - M.RING_BRACE, math.pi + M.RING_BRACE]
PAD_X = LEAD - M.RING_GEAR['root'][2]
PAD_HALF = 0.15 / 4.51                                            # half a doubler's width round the skin (radians)


def outer_normal(u, x):
    n = skin_normal(x, 1)
    return radial(u) * n.y + Vector((0, 0, -n.x))


def tab(u, x, w, l, h):
    """A small closed block on the outer skin: w round, l along the chord, standing h proud and
    sunk 3 mm, its top following the skin's normal there (a latch, a plate)."""
    n = outer_normal(u, x)
    t = tangent(u)
    c = n.cross(t).normalized()
    p = on_outer(u, x, 0.0)
    corners = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    rows = [[p + n * d + t * (i * w / 2) + c * (j * l / 2) for i, j in corners] for d in (-0.003, h)]
    return solid(rows, ['steel'], caps=('steel', 'steel'))['steel']


def seams(stand):
    # The seams every 15 degrees and on the spar lines are the page's drawing alone (modelled ones
    # beside them read doubled). Modelled: the lap joint's fastener row just aft of the lip, and the
    # four access doors as raised plates over the drawn ones, each hinged forward and latched aft.
    heads = []
    for j in range(72):                               # the lap joint's fastener row, every 5 degrees
        u = TAU * (j + 0.5) / 72
        heads.append(hexhead(on_outer(u, 0.218, 0.0), outer_normal(u, 0.218), 0.0065, 0.0016, sides=4))
    plates, steel = [], []
    surf = lambda u, v, off: on_outer(u, v, off)
    D = 0.004                                         # the doors stand this proud
    for a0 in PANELS:
        x0, x1 = PANEL_X
        ua, ub = a0 - PANEL_HALF, a0 + PANEL_HALF
        for p in PADS:                                # a door beside a leg root's doubler stops short of it
            edge = PAD_HALF + math.radians(0.4)
            if abs(p - a0) < PANEL_HALF + edge:
                ua, ub = (max(ua, p + edge), ub) if p < a0 else (ua, min(ub, p - edge))
        plates.append(shipkit.panel(surf, ua, ub, x0, x1, depth=D, sink=0.015, nu=3, nv=2))
        inset_a, inset_x = 0.03 / 4.5, 0.03
        for k in range(5):                            # fasteners round the door's edge, on the plate
            u = ua + inset_a + (ub - ua - 2 * inset_a) * k / 4
            for x in (x0 + inset_x, x1 - inset_x):
                heads.append(hexhead(on_outer(u, x, D), outer_normal(u, x), 0.0055, 0.0014, sides=4))
        for x in (x0 + 0.17, x0 + 0.33):
            for u in (ua + inset_a, ub - inset_a):
                heads.append(hexhead(on_outer(u, x, D), outer_normal(u, x), 0.0055, 0.0014, sides=4))
        # the hinge along the forward edge, and two flush latches over the aft edge
        u0, u1 = ua + (ub - ua) * 0.2, ua + (ub - ua) * 0.8
        steel.append(shipkit.beam(on_outer(u0, x0 + 0.004, 0.007), on_outer(u1, x0 + 0.004, 0.007), 0.009, segments=6))
        for u in (ua + (ub - ua) * 0.25, ua + (ub - ua) * 0.75):
            steel.append(tab(u, x1 - 0.035, 0.045, 0.075, D + 0.003))
    stand.add('body', 'alloy', kit.join(*plates))
    stand.add('body', 'steel', kit.join(*steel))
    stand.add('body', 'alloy_seam', kit.join(*heads))
    pads = []
    for a in PADS:
        da = PAD_HALF
        pads.append(shipkit.panel(surf, a - da, a + da, PAD_X - 0.35, PAD_X + 0.35, depth=0.005, sink=0.02, nu=2, nv=2))
    stand.add('body', 'alloy', kit.join(*pads))

###############
# The hub collar and the spokes
###############

def proud(a):
    return M.COLLAR['proud'][0] + (M.COLLAR['proud'][1] - M.COLLAR['proud'][0]) * math.sin(a) ** 2


def fair(z):
    """How much of its full height the collar stands at z: faired to nothing (a little under the
    spine's skin) at both ends."""
    f0, f1 = M.COLLAR['fore'], M.COLLAR['aft']
    k = min(smooth((f0 - z) / 0.50), smooth((z - f1) / 0.45))
    return -0.15 + 1.15 * k


def spine_extent(e_dir, t_dir, t, z):
    """How far out along e_dir from the axis the spine's skin is, at t along t_dir, at z."""
    s = shipkit.station_at(M.STATIONS, z)
    def inside_of(e):
        px = e_dir.x * e + t_dir.x * t - s['cx']
        py = M.AXIS + e_dir.y * e + t_dir.y * t - s['cy']
        k = s['top'] if py >= 0 else s['bottom']
        return abs(px / s['rx']) ** s['n'] + abs(py / (s['ry'] * k)) ** s['n'] < 1.0
    lo, hi = 0.0, 3.0
    for _ in range(30):
        mid = (lo + hi) / 2
        if inside_of(mid):
            lo = mid
        else:
            hi = mid
    return lo


def collar_r(a, t, z):
    return spine_extent(radial(a), tangent(a), t, z) + proud(a) * max(fair(z), 0.0)


def collar(stand):
    zs = [M.COLLAR['fore'], -2.33, -2.62, -3.98, -4.24, M.COLLAR['aft']]
    n = 32
    rows = []
    for z in zs:
        s = shipkit.station_at(M.STATIONS, z)
        f = fair(z)
        rows.append([shipkit.section_point(s, TAU * j / n, proud(TAU * j / n) * f if f > 0 else -0.012) for j in range(n)])
    stand.add('body', 'alloy', solid(rows, ['alloy'] * (len(rows) - 1), caps=('alloy', 'alloy')), smooth=40)
    seams_q, heads = [], []
    for z in (-3.92,):                                # the collar's joint line where its aft fairing starts, fasteners along it
        s = shipkit.station_at(M.STATIONS, z)
        f = fair(z)
        pts = [shipkit.section_point(s, TAU * j / n, proud(TAU * j / n) * f + LIFT_SEAM) for j in range(n + 1)]
        seams_q += ribbon(pts, [Vector((0, 0, 1))] * len(pts))
        for j in range(n):
            if j % 4 == 2:
                u = TAU * (j + 0.5) / n
                p = shipkit.section_point(s, u, proud(u) * f)
                q = shipkit.section_point(s, u, proud(u) * f + 1.0)
                heads.append(hexhead(p + Vector((0, 0, 0.03 if z > -3.3 else -0.03)), q - p, 0.0065, 0.0018, sides=4))
    stand.add('body', 'alloy_seam', kit.join(sheet(seams_q, lambda p: Vector((0, M.AXIS, p.z))), *heads))


def loop_normals(loop, axis):
    """Outward normals of a closed section loop lying across axis."""
    mid = sum(loop, Vector()) / len(loop)
    out = []
    for j, p in enumerate(loop):
        n = (loop[(j + 1) % len(loop)] - loop[j - 1]).cross(axis).normalized()
        out.append(n if n.dot(p - mid) >= 0 else -n)
    return out


def between(rows, i, s):
    return [a.lerp(b, s) for a, b in zip(rows[i], rows[i + 1])]


def faced(quads):
    """Thin top-only strips from (quad, outward normal) pairs."""
    bm = bmesh.new()
    for q, n in quads:
        f = bm.faces.new([bm.verts.new(p) for p in q])
        f.normal_update()
        if f.normal.dot(n) < 0:
            f.normal_flip()
    return bm


def relief(stand, rows, axis, seams_at, rivets_at, panel=None):
    """Shallow relief on a strut's loft rows, all in 'alloy_seam': hairline seams round it at the
    (row, s) stations seams_at, a fastener row round a root fairing at each of rivets_at, and an
    access panel's outline and corner fasteners on its + side (panel: (row, s0, s1, j0, j1), loop
    indices j0..j1 along the chord)."""
    quads, heads = [], []
    for i, s in seams_at:
        loop = between(rows, i, s)
        ns = loop_normals(loop, axis)
        pts = [p + n * LIFT_SEAM for p, n in zip(loop, ns)] + [loop[0] + ns[0] * LIFT_SEAM]
        nn = ns + ns[:1]
        quads += [(q, nn[k]) for k, q in enumerate(ribbon(pts, [axis] * len(pts), w=0.008))]
    for i, s in rivets_at:
        loop = between(rows, i, s)
        for k, (p, n) in enumerate(zip(loop, loop_normals(loop, axis))):
            if k % 2 == 0:
                heads.append(hexhead(p, n, 0.007, 0.002, sides=4))
    if panel:
        i, s0, s1, j0, j1 = panel
        l0, l1 = between(rows, i, s0), between(rows, i, s1)
        n0, n1 = loop_normals(l0, axis), loop_normals(l1, axis)
        for loop, ns in ((l0, n0), (l1, n1)):
            pts = [loop[j] + ns[j] * LIFT_SEAM for j in range(j0, j1 + 1)]
            quads += [(q, ns[j0 + k]) for k, q in enumerate(ribbon(pts, [axis] * len(pts), w=0.008))]
        for j in (j0, j1):
            a, b = l0[j] + n0[j] * LIFT_SEAM, l1[j] + n1[j] * LIFT_SEAM
            acr = n0[j].cross(b - a).normalized()
            quads += [(q, n0[j]) for q in ribbon([a, b], [acr, acr], w=0.008)]
    stand.add('body', 'alloy_seam', kit.join(faced(quads), *heads))


def inner_r(x, t):
    r = skin_r(x, -1) if x >= LIP else R0 - half(x, -1)
    return math.sqrt(max(r * r - t * t, 0.0))


def strut(a, base, tip, spans, chord, thick, zmid, n=7, grow=(0.32, 1.25), fwd=0.5):
    """An airfoil strut at angle a: spans are (end, gap, flare) with end 'base' or 'tip', gap the
    distance off that end's surface (negative: sunk into it) and flare 0..1 the root fillet; base
    and tip give each end's surface as a radius from (t, z); grow is how much chord and thickness
    swell at full flare, fwd the share of the chord's swell carried forward. Gives a closed loft's rows."""
    R, T = radial(a), tangent(a)
    loop = foil(n)
    rows = []
    for end, gap, fl in spans:
        c = chord * (1 + grow[0] * fl)
        h = thick * (1 + grow[1] * fl)
        zm = zmid + (c - chord) * (fwd - 0.5)
        row = []
        for xi, side, f in loop:
            t = side * (h * f + 0.004 * xi)
            z = zm + c / 2 - xi * c
            e = base(t, z) + gap if end == 'base' else tip(t, z) - gap
            row.append(C + R * e + T * t + Vector((0, 0, z)))
        rows.append(row)
    return rows


def spokes(stand):
    sp = M.SPOKES
    spans = [('base', -0.05, 1.0), ('base', 0.07, 0.42), ('base', 0.35, 0.0),
             ('tip', 0.35, 0.0), ('tip', 0.07, 0.42), ('tip', -0.05, 1.0)]
    for a in sp['angles']:
        base = lambda t, z, a=a: collar_r(a, t, z)
        tip = lambda t, z: inner_r(LEAD - z, t)
        rows = strut(a, base, tip, spans, sp['chord'], sp['thick'], sp['z'], n=6, grow=(0.40, 1.9), fwd=0.65)
        stand.add('body', 'alloy', solid(rows, ['alloy'] * (len(rows) - 1), caps=('alloy', 'alloy')), smooth=40)
        relief(stand, rows, radial(a), [(2, 0.0), (3, 0.0)], [(0, 0.6), (4, 0.4)], (2, 0.30, 0.40, 2, 4))

###############
# The vanes and their hinge posts
###############

def vanes(stand):
    v = M.VANES
    zh = v['z']
    xh = LEAD - zh
    for (name, pivot, _), a in zip([nd for nd in M.NODES if nd[0].startswith('vane_')], M.SPOKES['angles']):
        R, T = radial(a), tangent(a)
        rc = collar_r(a, 0.0, zh)
        ri = inner_r(xh, 0.0)
        r0, r1 = rc + 0.06, ri - 0.07
        rm = r1 - v['tip']
        loop = foil(7)
        chord = v['chord'] + 0.045
        def row(r, k=1.0):
            pts = []
            for xi, side, f in loop:
                t = side * (v['thick'] * f * k + 0.0025 * xi)
                pts.append(C + R * r + T * t + Vector((0, 0, zh + 0.045 - xi * chord)))
            return pts
        blade = solid([row(r0), row(rm)], ['alloy'], caps=('alloy', 'alloy'))
        tipb = solid([row(rm), row(r1)], ['red'], caps=('red', 'red'))
        stand.add(name, 'alloy', blade['alloy'], smooth=40)
        stand.add(name, 'red', tipb['red'], smooth=40)
        knuckles = []                                 # the blade's hinge knuckles round the post, root and tip
        for e0, e1 in ((r0 - 0.005, r0 + 0.07), (r1 - 0.07, r1 + 0.005)):
            rows = [[C + R * e + (T * math.cos(TAU * j / 6) + Vector((0, 0, 1)) * math.sin(TAU * j / 6)) * 0.032 + Vector((0, 0, zh)) for j in range(6)] for e in (e0, e1)]
            knuckles.append(solid(rows, ['steel'], caps=('steel', 'steel'))['steel'])
        stand.add(name, 'steel', kit.join(*knuckles), smooth=40)
        tab = []                                      # the trim tab's outline on both faces: the aft quarter between 0.25 and 0.75 of the span
        ta, tb = r0 + (rm - r0) * 0.25, r0 + (rm - r0) * 0.80
        for side_js in ((2, 0), (10, 12)):
            ra, rb = row(ta), row(tb)
            nrm = T * (1 if side_js[0] < 6 else -1)
            j = side_js[0]
            tab += [(q, nrm) for q in ribbon([ra[j] + nrm * 0.002, rb[j] + nrm * 0.002], [Vector((0, 0, 1))] * 2, w=0.007)]
            for rr in (ra, rb):
                pts = [rr[k] + nrm * 0.002 for k in side_js]
                tab += [(q, nrm) for q in ribbon(pts, [R] * 2, w=0.007)]
        stand.add(name, 'alloy_seam', faced(tab))
        post = shipkit.beam(C + R * (rc - 0.04) + Vector((0, 0, zh)), C + R * (ri + 0.03) + Vector((0, 0, zh)), 0.021, segments=6)
        lugs = []
        for e0, e1 in ((rc - 0.03, rc + 0.05), (ri - 0.06, ri + 0.03)):
            lug = kit.box(0.034, e1 - e0, 0.13, bevel=0.0)
            kit.turn(lug, 'z', -math.degrees(a))
            kit.move(lug, *(C + R * ((e0 + e1) / 2) + Vector((0, 0, zh - 0.015))))
            lugs.append(lug)
        stand.add('body', 'steel', kit.join(post, *lugs))

###############
# The pods, their pylons, lift nozzles, reaction nozzles and lamps
###############

POD_PROFILE = [                                    # (z, radius, paint of the band aft of it)
    (-2.45, 0.0, 'pod'), (-2.58, 0.205, 'pod'), (-2.77, 0.305, 'pod'), (-2.930, 0.340, 'seam'), (-2.9325, 0.3375, 'seam'), (-2.935, 0.340, 'pod'), (-3.85, 0.340, 'pod'),
    (-4.12, 0.305, 'pod'), (-4.40, 0.240, 'pod'), (-4.40, 0.205, 'graphite'), (-4.27, 0.180, 'graphite'),
]
POD_N = 24


def pod_r(z):
    for (z0, r0, _), (z1, r1, _) in zip(POD_PROFILE, POD_PROFILE[1:]):
        if z1 <= z <= z0 and z0 != z1:
            return r0 + (r1 - r0) * (z0 - z) / (z0 - z1)
    return 0.0


def saddle(centre, dx):
    """The y of a pod's belly at dx across its axis."""
    rad = M.PODS['rad']
    return centre.y - math.sqrt(max(rad * rad - dx * dx, 0.0))


def lift_rows(o, centre, exit_y):
    """A lift nozzle's rows, 24 round, from the top down and back up inside: a chamfered flange
    sunk into the pod's belly and following its curve, a short bell, a rolled lip whose lowest
    point is exactly the exit (inner radius M.LIFT['r']), and the inside wall up to a dark throat."""
    n = 24
    out = []
    for rr, dy, on_belly in ((0.134, 0.004, True), (0.114, exit_y + 0.03, False),
                             (M.LIFT['r'] + 0.008, exit_y, False), (0.080, exit_y + 0.11, False)):
        row = []
        for j in range(n):
            t = TAU * j / n
            dx = math.sin(t) * rr
            y = saddle(centre, dx) + dy if on_belly else dy
            row.append(o + Vector((dx, y, math.cos(t) * rr)))
        out.append(row)
    return out


def pods(stand):
    P = M.PODS
    for a in P['angles']:
        R, T = radial(a), tangent(a)
        centre = C + R * P['r']
        rows = []
        for z, r, _ in POD_PROFILE:
            if r == 0.0:
                rows.append([centre + Vector((0, 0, z))])
                continue
            rows.append([centre + (R * math.cos(TAU * j / POD_N) + T * math.sin(TAU * j / POD_N)) * r + Vector((0, 0, z)) for j in range(POD_N)])
        paints = [p for _, _, p in POD_PROFILE[:-1]]
        stand.add('body', {p: p for p in set(paints) | {'graphite'}}, solid(rows, paints, caps=('pod', 'graphite')), smooth=50)
        # the pylon: an airfoil from the ring's outer skin to the pod's near side, filleted at both ends
        base = lambda t, z: math.sqrt(max(skin_r(LEAD - z, 1) ** 2 - t * t, 0.0))
        tip = lambda t, z: P['r'] - math.sqrt(max(pod_r(z) ** 2 - t * t, 0.0))
        spans = [('base', -0.035, 1.0), ('base', 0.02, 0.55), ('tip', 0.018, 0.6), ('tip', -0.05, 1.0)]
        rows = strut(a, base, tip, spans, 1.22, 0.16, P['z'] + 0.02, n=6)
        stand.add('body', 'alloy', solid(rows, ['alloy'] * (len(rows) - 1), caps=('alloy', 'alloy')), smooth=40)
        relief(stand, rows, radial(a), [], [(0, 0.6)])
        # a quad of reaction nozzles round the nose joint, at the diagonals off the pylon
        rcs = []
        for k in range(4):
            b = TAU / 8 + TAU * k / 4
            d = R * math.cos(b) + T * math.sin(b)
            o = centre + Vector((0, 0, -3.70))
            base_p = o + d * (P['rad'] - 0.02)
            rows = []
            e1 = Vector((0, 0, 1))
            e2 = d.cross(e1).normalized()
            for rr, h in ((0.020, 0.0), (0.016, 0.022)):
                rows.append([base_p + d * h + (e1 * math.cos(TAU * j / 6) + e2 * math.sin(TAU * j / 6)) * rr for j in range(6)])
            parts = solid(rows, ['steel'], caps=('steel', 'graphite'))
            rcs.append(parts)
        stand.add('body', 'steel', kit.join(*[p['steel'] for p in rcs]))
        stand.add('body', 'graphite', kit.join(*[p['graphite'] for p in rcs]))
        if a in P['lift']:
            belly_y = centre.y - P['rad']
            for dz in M.LIFT['dz']:
                z = P['z'] + dz
                exit_y = belly_y - M.LIFT['drop']
                o = Vector((centre.x, 0.0, z))
                rows = lift_rows(o, centre, exit_y)
                stand.add('body', {'steel': 'steel', 'heat': 'heat', 'graphite': 'graphite'},
                          solid(rows, ['steel', 'heat', 'graphite'], caps=('steel', 'graphite')), smooth=40)
    for side, paint in ((1, 'lamp_port'), (-1, 'lamp_starboard')):
        secs = []
        for y, r in ((0.0, 0.012), (0.02, 0.060), (0.06, 0.075), (0.095, 0.050), (0.13, 0.008)):
            secs.append({'y': y, 'rx': r, 'rz': r})
        lens = kit.loft(secs, segments=8)
        kit.turn(lens, 'x', -90)
        kit.move(lens, side * (M.PODS['r'] + M.PODS['rad'] - 0.012), M.AXIS, M.PODS['z'] + 0.065)
        stand.add('body', paint, lens)


def build(stand):
    ring(stand)
    seams(stand)
    collar(stand)
    spokes(stand)
    vanes(stand)
    pods(stand)
