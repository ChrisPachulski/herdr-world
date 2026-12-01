# The Razor Crest's body (node 'body'): the whole fuselage skin from the squared stern overhang
# (z = TAIL_Z) to the flat nose face (z = NOSE_Z) with rolled 9 cm edges at the keel, the chine,
# the shoulder and the top chamfer; the canopy dome as heavy frames with the glass set
# PANE_INSET deep in separate closed panes and dark blocks behind them; the nose face bowed by
# bow_back() with the recessed panel's opening (the fittings part fills it); the stern plate
# round the open doorway and the tapering overhang; the flat bay in the port flank round the side
# hatch's octagonal opening, its raised lip, reveal and dark passage; hairline seams, toned
# panels, fasteners by the hatch and the nose; small hatches and grilles low on the flanks; and
# the yellow-ochre livery as thin sheets on the skin.
#
# Frame: metres, +z the nose, +y up, the deck at y = 0, +x the ship's port. The skin is one
# surface(u, v, off): v is z, u runs round the outline from the keel's middle (0) up the port
# side (1 the keel's edge, 2 the chine, 3 the shoulder) to the crown (4) and on down the
# starboard side (u < 0 or u > 4 mirrored), so it is periodic in u with period 8.
#
# For the page:
# - the stern doorway is left open: x -1.3 to 1.3, y from the keel to 4.35, at z -10.6 (ramp.js).
# - the side hatch's opening: octagon() in the plane x 2.1, its passage closed at x 1.66.
# - the nose panel's opening: rounded rectangle |x| 0.53, y 1.42 to 4.63, corner 0.225, at the
#   bowed face, 0.3 deep to a dark back.
# - the canopy's glass: separate pieces in paint 'glass' (make them see-through).
# - the livery is modelled (paint 'ochre'): no face is left for the page to paint.
import math
import random

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

EDGE = 0.09                                                                    # the rolled edges' run either side of a corner (m)
HOOD = (4.27, 4.35)                                                            # the bay's head and where the flank stands out again (y)
CROWN_LOW = 0.34                                                               # the share of the dome's rise left at the nose: the crown rounds over
# The canopy's glass, widened from measures.PANES (frames 03, 24): the big side pane and the big
# curved front pane each run from the shoulder nearly to the crown, one long top pane each side
# runs aft from the side pane, and the crown strip spans the top over the bow.
PANES = [
    {'from': 8.72, 'to': 9.72, 'cols': (4.3, 9.0)},                            # the big side pane
    {'from': 7.62, 'to': 8.6, 'cols': (5.7, 9.0)},                             # the long top pane running aft
    {'from': 9.88, 'to': 10.95, 'cols': (4.3, 9.0)},                           # the big curved front pane, each side
    {'from': 9.88, 'to': 10.985, 'cols': (9.6, 9.6)},                          # the crown strip
]


def col_s(c):
    """section() column c (4 the shoulder, 11 the crown) as s over the top."""
    c = min(11.0, max(4.0, c))
    i = int(math.floor(c)) - 4
    if i >= 7:
        return 1.0
    k = c - math.floor(c)
    return (M.PHI[i] + (M.PHI[i + 1] - M.PHI[i]) * k) / (math.pi / 2)


def _upper_s():
    """s over the top of every vertex line: the panes' edges, the flat top's corner and enough
    between them that the dome is smooth."""
    ss = {0.04, 0.45, 0.5, 1.0}
    for p in PANES:
        for c in p['cols']:
            ss.add(round(col_s(c), 4))
    for c in (5.0, 7.5, 10.3):
        ss.add(round(col_s(c), 4))
    out = []
    for v in sorted(ss):
        if not out or v - out[-1] > 0.012:
            out.append(v)
    return out


def _bez(a, b, c, t):
    return ((1 - t) ** 2 * a[0] + 2 * (1 - t) * t * b[0] + t * t * c[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * b[1] + t * t * c[1])


def _dist(p, q):
    return math.hypot(q[0] - p[0], q[1] - p[1])


def _crown(z, shoulder, top):
    if z > M.BOW:
        k = M.clamp((z - M.BOW) / M.BOW_RUN)
        return shoulder[1] + (M.CANOPY['crown'] - shoulder[1]) * max(CROWN_LOW, math.sqrt(1 - k * k))
    return top[1]


def _upper(s, z, lines):
    """The top from the shoulder (s 0) to the crown (s 1): the chamfered flat top, rolled at its
    edge, blended into the dome's arch by dome_at(z)."""
    keel, chine, shoulder, top = lines
    d = M.dome_at(z)
    crown = _crown(z, shoulder, top)

    def flat(t):
        return M.mix(shoulder, top, t * 2) if t <= 0.5 else M.mix(top, (0.0, top[1]), (t - 0.5) * 2)
    lo, hi = 0.45, 0.5 + (0.5 - 0.45) * 0.82
    if lo < s < hi:
        f = _bez(flat(lo), flat(0.5), flat(hi), (s - lo) / (hi - lo))
    else:
        f = flat(s)
    phi = s * math.pi / 2
    arch = (shoulder[0] * max(0.0, math.cos(phi)) ** (2 / 3), shoulder[1] + (crown - shoulder[1]) * max(0.0, math.sin(phi)) ** (2 / 3))
    p = M.mix(f, arch, d)
    return (0.0 if s >= 1.0 else p[0], p[1])


def _base(u, z, lines):
    keel, chine, shoulder, top = lines
    if u <= 1:
        return M.mix((0.0, keel[1]), keel, u)
    if u <= 2:
        return M.mix(keel, chine, u - 1)
    if u <= 3:
        return M.mix(chine, shoulder, u - 2)
    return _upper(u - 3, z, lines)


def _runs(z, lines):
    """How far (in u) each rolled edge runs either side of knots 1, 2, 3."""
    keel, chine, shoulder, top = lines
    segs = [_dist((0.0, keel[1]), keel), _dist(keel, chine), _dist(chine, shoulder)]
    up = max(0.05, _dist(_upper(0.0, z, lines), _upper(0.2, z, lines)) / 0.2)
    runs = {}
    for k in (1, 2):
        runs[k] = (min(0.4, EDGE / max(segs[k - 1], 1e-3)), min(0.4, EDGE / max(segs[k], 1e-3)))
    runs[3] = (min(0.4, EDGE / max(segs[2], 1e-3)), 0.04)
    return runs


def outline(u, z, lines=None):
    """One side's outline point (x, y) at u in 0..4, z: rolled edges at knots 1, 2, 3."""
    lines = lines or M.body_at(z)
    runs = _runs(z, lines)
    for k, (a, b) in runs.items():
        if k - a < u < k + b:
            return _bez(_base(k - a, z, lines), _base(k, z, lines), _base(k + b, z, lines), (u - (k - a)) / (a + b))
    return _base(u, z, lines)


def _hood(x, y, z, u):
    """The port flank brought in to the hatch's flat bay at x 2.1."""
    if u <= 0:
        return x
    bay = M.BAY
    wz = min(M.clamp((z - (bay['from'] - 0.1)) / 0.1), M.clamp(((bay['to'] + 0.1) - z) / 0.1))
    wy = M.clamp((HOOD[1] - y) / (HOOD[1] - HOOD[0])) if y > 1.5 else 0.0
    w = min(wz, wy)
    if w <= 0 or x <= M.HATCH['x']:
        return x
    return x - (x - M.HATCH['x']) * w


def _point(u, v, lines=None, hood=True):
    u = ((u + 4) % 8) - 4
    side = 1 if u >= 0 else -1
    a = abs(u)
    z = min(M.NOSE_Z, max(M.TAIL_Z, v))
    x, y = outline(a, z, lines)
    if hood:
        x = _hood(x, y, z, u)
    k = M.ease((z - 9.8) / 1.2)
    return Vector((side * x, y, z - M.bow_back(x, y) * k))


def surface(u, v, off=0.0):
    p = _point(u, v)
    if off == 0.0:
        return p
    e = 1e-3
    du = _point(u + e, v) - _point(u - e, v)
    dv = _point(u, v + e) - _point(u, v - e)
    n = du.cross(dv)
    if n.length < 1e-12:
        n = Vector((p.x, p.y - 3.6, 0.0))
    n.normalize()
    if n.dot(Vector((p.x, p.y - 3.6, 0.0))) < 0:
        n = -n
    return p + n * off


def ring_us(z, lines=None):
    """The u of every vertex round one side, keel's middle to crown, at z."""
    lines = lines or M.body_at(z)
    r = _runs(z, lines)
    keel, chine, shoulder, top = lines
    span = shoulder[1] - chine[1]
    flank = []
    for y in HOOD:
        flank.append(2 + (y - chine[1]) / span if span > 1e-6 else 2.5)
    us = [0.0, 0.5, 1 - r[1][0], 1.0, 1 + r[1][1], 2 - r[2][0], 2.0, 2 + r[2][1]] + flank + [3 - r[3][0], 3.0] + [3 + s for s in _upper_s()]
    out = []
    lo = -1.0
    for i, u in enumerate(us):
        fixed = i < 8 or i >= 10
        if not fixed:
            u = min(max(u, us[7] + 0.02), us[10] - 0.02)
        u = max(u, lo + 0.005)
        out.append(u)
        lo = u
    return out


def _zs():
    zs = set(round(z, 4) for z in M.ROWS)
    zs |= {1.5, 3.8, -10.2, 11.0, M.FRAMES_FROM}
    for p in PANES:
        zs |= {p['from'], p['to']}
    zs = sorted(zs)
    out = [zs[0]]
    for z in zs[1:]:
        step = 1.0 if z < 3.5 else 0.6
        n = int(math.ceil((z - out[-1]) / step - 1e-6))
        for i in range(1, n):
            out.append(out[-1] + (z - out[-1]) * i / (n - i + 1) if False else None)
        out = [q for q in out if q is not None]
        prev = out[-1]
        for i in range(1, n):
            out.append(prev + (z - prev) * i / n)
        out.append(z)
    return out


def _full_ring(z, lines=None, shrink=1.0, about=None):
    """The whole ring at z: (points, us) keel's middle up the port side, over and down starboard."""
    us = ring_us(z, lines)
    full = us + [8 - u for u in reversed(us[:-1])]
    pts = []
    for u in full[:-1]:
        p = _point(u, z, lines)
        if shrink != 1.0:
            p = Vector((p.x * shrink, about + (p.y - about) * shrink, p.z))
        pts.append(p)
    return pts, full[:-1]


def _mesh(quads):
    bm = bmesh.new()
    cache = {}

    def vert(p):
        key = (round(p[0], 5), round(p[1], 5), round(p[2], 5))
        if key not in cache:
            cache[key] = bm.verts.new(key)
        return cache[key]
    for q in quads:
        vs = [vert(p) for p in q]
        if len(set(vs)) < 3:
            continue
        vs2 = []
        for v in vs:
            if v not in vs2:
                vs2.append(v)
        try:
            bm.faces.new(vs2)
        except ValueError:
            pass
    bm.normal_update()
    return bm


def _orient(bm, test):
    """Turn every face of bm so that test(face centre, normal) holds for most faces."""
    good = sum(1 for f in bm.faces if test(f.calc_center_median(), f.normal))
    if good < len(bm.faces) / 2:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


def _drop(bm, test):
    gone = [v for v in bm.verts if test(v.co)]
    if gone:
        bmesh.ops.delete(bm, geom=gone, context='VERTS')
    return bm


def _in_octagon(z, y, grow):
    pts = M.octagon(grow)
    inside = True
    for (z0, y0), (z1, y1) in zip(pts, pts[1:] + pts[:1]):
        if (z1 - z0) * (y - y0) - (y1 - y0) * (z - z0) < 0:
            inside = False
    return inside


def _panes():
    """Each pane as (u0, u1, z0, z1) on the port side (the crown strip across the crown)."""
    out = []
    for p in PANES:
        a, b = p['cols']
        if a == b:
            out.append((3 + col_s(a), 8 - (3 + col_s(a)), p['from'], p['to']))
        else:
            out.append((3 + col_s(a), 3 + col_s(b), p['from'], p['to']))
            out.append((-(3 + col_s(b)), -(3 + col_s(a)), p['from'], p['to']))
    return out


def _in_pane(u, z, panes):
    u = ((u + 4) % 8) - 4
    for u0, u1, z0, z1 in panes:
        if z0 < z < z1:
            uu = u if u1 <= 4 else (u if u > 0 else u + 8)
            if u0 < uu < u1:
                return True
    return False


def _rrect(half, low, high, corner, n=64):
    """A rounded rectangle (x, y) anticlockwise from its bottom middle, n points."""
    pts = []
    cy = (low + high) / 2
    hy = (high - low) / 2
    for i in range(n * 4):
        a = -math.pi / 2 + math.tau * i / (n * 4)
        dx, dy = math.cos(a), math.sin(a)
        best = None
        for t in [j * 0.004 for j in range(1, 800)]:
            x, y = dx * t, dy * t
            ox = max(0.0, abs(x) - (half - corner))
            oy = max(0.0, abs(y) - (hy - corner))
            if math.hypot(ox, oy) > corner:
                best = (x, cy + y)
                break
        pts.append(best)
    return pts


def _strip_surface(ua, za, ub, zb):
    """A surface along a diagonal: u the share along it, v the offset in z across it."""
    return lambda t, w, off=0.0: surface(ua + (ub - ua) * t, za + (zb - za) * t + w, off)


def _sheet(surf, length, width, nu, depth=0.007):
    return shipkit.panel(surf, 0.0, 1.0, width[0], width[1], depth=depth, sink=0.012, nu=nu, nv=1, closed=False)


def _wave(seed, size):
    """A smooth noise field over (a, b) in metres, about -1..1, features about size across."""
    rng = random.Random(seed)
    waves = []
    for _ in range(5):
        ang = rng.uniform(0.0, math.pi)
        f = rng.uniform(0.7, 1.6) * math.tau / size
        waves.append((math.cos(ang) * f, math.sin(ang) * f, rng.uniform(0.0, math.tau)))
    return lambda a, b: sum(math.sin(fa * a + fb * b + ph) for fa, fb, ph in waves) / 2.2


def _field(surf, a0, a1, b0, b1, na, nb, keep, lift=0.006, jitter=0.3, seed=1):
    """A thin top-only sheet lift over surf(a, b, off) on an na by nb grid, the cells where
    keep(a, b) holds; its inner vertices jittered so the kept edge reads ragged, not stepped."""
    rng = random.Random(seed)
    da, db = (a1 - a0) / na, (b1 - b0) / nb
    pts = {}

    def at(i, j):
        if (i, j) not in pts:
            ja = 0.0 if i in (0, na) else (rng.random() - 0.5) * jitter * da
            jb = 0.0 if j in (0, nb) else (rng.random() - 0.5) * jitter * db
            pts[(i, j)] = (a0 + i * da + ja, b0 + j * db + jb)
        return pts[(i, j)]
    quads = []
    for i in range(na):
        for j in range(nb):
            am, bm_ = a0 + (i + 0.5) * da, b0 + (j + 0.5) * db
            if not keep(am, bm_):
                continue
            q = [surf(*at(i, j), lift), surf(*at(i + 1, j), lift), surf(*at(i + 1, j + 1), lift), surf(*at(i, j + 1), lift)]
            n = surf(am, bm_, 1.0) - surf(am, bm_, 0.0)
            if (q[1] - q[0]).cross(q[3] - q[0]).dot(n) < 0:
                q.reverse()
            quads.append(q)
    return _mesh(quads)


def _split(bm, k, seed):
    """bm's linked islands dealt at random into k new bmeshes."""
    rng = random.Random(seed)
    outs = [bmesh.new() for _ in range(k)]
    seen = set()
    for f in bm.faces:
        if f.index in seen:
            continue
        isl, todo = [], [f]
        seen.add(f.index)
        while todo:
            g = todo.pop()
            isl.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in seen:
                        seen.add(h.index)
                        todo.append(h)
        out = outs[rng.randrange(k)]
        for g in isl:
            vs = [out.verts.new(v.co) for v in g.verts]
            out.faces.new(vs)
    for out in outs:
        bmesh.ops.remove_doubles(out, verts=out.verts, dist=1e-5)
        out.normal_update()
    return outs


def _pane_loop(u0, u1, z0, z1, g, radius=0.1, step=0.9):
    """A pane's rounded outline grown g (m) as (u, z), anticlockwise, the same count of points
    for every g: corners of radius + g on the pane's rectangle, sides cut step apart."""
    uc, zc = (u0 + u1) / 2, (z0 + z1) / 2
    e = 1e-3
    mu = (_point(uc + e, zc) - _point(uc - e, zc)).length / (2 * e)
    hu, hz = (u1 - u0) / 2 * mu, (z1 - z0) / 2
    r = radius
    nu_ = max(1, int(math.ceil((2 * hu - 2 * r) / step)))
    nz_ = max(1, int(math.ceil((2 * hz - 2 * r) / step)))
    rr = max(0.015, r + g)
    out = []
    corners = ((hu - r, -(hz - r), -math.pi / 2), (hu - r, hz - r, 0.0), (-(hu - r), hz - r, math.pi / 2), (-(hu - r), -(hz - r), math.pi))
    for c, (cx, cz, a0) in enumerate(corners):
        for s in range(3):
            a = a0 + (math.pi / 2) * s / 2
            out.append((cx + math.cos(a) * rr, cz + math.sin(a) * rr))
        nx, nz2 = corners[(c + 1) % 4][0], corners[(c + 1) % 4][1]
        a1 = a0 + math.pi / 2
        px, pz = cx + math.cos(a1) * rr, cz + math.sin(a1) * rr
        qx, qz = nx + math.cos(a1) * rr, nz2 + math.sin(a1) * rr
        m = nz_ if c % 2 == 0 else nu_
        for s in range(1, m):
            t = s / m
            out.append((px + (qx - px) * t, pz + (qz - pz) * t))
    def local(u):
        return max(1e-4, (_point(u + e, zc) - _point(u - e, zc)).length / (2 * e))
    mu0, mu1 = local(u0 + 1e-3), local(u1 - 1e-3)
    res = []
    for x, z in out:
        if x >= 0:
            res.append((u1 + (x - hu) / mu1, zc + z))                                  # each side's offset in its own metres per u
        else:
            res.append((u0 + (x + hu) / mu0, zc + z))
    return res, (uc, zc)


def _pane_frame(u0, u1, z0, z1):
    """The frame round one pane: a closed ring swept round its rounded outline, an inner wall
    down to the glass, a step, a rounded top and a bevel back under the skin."""
    prof = ((-0.03, -(M.PANE_INSET + 0.03)), (-0.03, -0.012), (0.0, 0.014), (0.05, 0.02), (0.095, -0.03))
    loops = []
    for g, off in prof:
        lp, _ = _pane_loop(u0, u1, z0, z1, g)
        loops.append([surface(u, z, off) for u, z in lp])
    quads = []
    n = len(loops[0])
    for i in range(len(loops)):
        a, b2 = loops[i], loops[(i + 1) % len(loops)]
        for j in range(n):
            k = (j + 1) % n
            quads.append((a[j], a[k], b2[k], b2[j]))
    bm = _mesh(quads)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _pane_glass(u0, u1, z0, z1):
    """The glass: a thin closed slab PANE_INSET under the skin, inside the frame's inner wall."""
    lp, (uc, zc) = _pane_loop(u0, u1, z0, z1, -0.03)
    quads = []
    rings = []
    for off in (-M.PANE_INSET, -M.PANE_INSET - 0.015):
        rings.append(([surface(u, z, off) for u, z in lp], surface(uc, zc, off)))
    n = len(lp)
    for (edge, c) in rings:
        for j in range(n):
            k = (j + 1) % n
            quads.append((edge[j], edge[k], c))
    for j in range(n):
        k = (j + 1) % n
        quads.append((rings[0][0][j], rings[0][0][k], rings[1][0][k], rings[1][0][j]))
    bm = _mesh(quads)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def build(stand):
    import os
    if os.environ.get('BODY_TRIS'):
        add0, tally = stand.add, {}

        def add(node, paint_, bm):
            bms = bm.values() if isinstance(bm, dict) else [bm]
            key = str(paint_) if not isinstance(paint_, dict) else 'mix'
            tally[key] = tally.get(key, 0) + sum(len(f.verts) - 2 for b in bms for f in b.faces)
            print('BODYPARTS', key, tally[key])
            return add0(node, paint_, bm)
        stand.add = add
    zs = _zs()
    panes = _panes()

    ###############
    # The skin: rings from the stern doorway's plane to the nose, then the nose's face as a band
    # in to the panel's opening, its recess and the recess's back.
    ###############
    rings, rus = [], None
    rus_all = []
    for z in zs:
        pts, us = _full_ring(z)
        rings.append(pts)
        rus = us
        rus_all.append(us)
    n = len(rings[0])
    hull_q, frame_q = [], []
    for i in range(len(rings) - 1):
        zm = (zs[i] + zs[i + 1]) / 2
        for j in range(n):
            k = (j + 1) % n
            um = (rus[j] + (rus[k] if k else 8.0)) / 2
            q = (rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j])
            if _in_pane(um, zm, panes):
                continue
            if zm > M.FRAMES_FROM and min(p.y for p in q) > 4.9:
                frame_q.append(q)                                                     # the dome forward of FRAMES_FROM is the canopy's frame
            else:
                hull_q.append(q)
    nose = rings[-1]
    pnl = M.NOSE['panel']
    cyp = (pnl['low'] + pnl['high']) / 2
    rect = _rrect(pnl['half'], pnl['low'], pnl['high'], pnl['corner'], 32)
    ang = [math.atan2(y - cyp, x) for x, y in rect]

    def toward(p):
        a = math.atan2(p.y - cyp, p.x)
        best = min(range(len(rect)), key=lambda m: abs(math.atan2(math.sin(ang[m] - a), math.cos(ang[m] - a))))
        x, y = rect[best]
        return Vector((x, y, M.NOSE_Z - M.bow_back(x, y)))
    face = [toward(p) for p in nose]
    back = [Vector((p.x, p.y, p.z - 0.3)) for p in face]
    face_q, recess_q = [], []

    def on_face(a, b, t):
        x, y = a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t
        return Vector((x, y, M.NOSE_Z - M.bow_back(x, y)))
    steps = 4                                                                          # the face cut along each spoke so the bow is curved
    for j in range(n):
        k = (j + 1) % n
        for i in range(steps):
            t0, t1 = i / steps, (i + 1) / steps
            face_q.append((on_face(nose[j], face[j], t0), on_face(nose[k], face[k], t0), on_face(nose[k], face[k], t1), on_face(nose[j], face[j], t1)))
        recess_q.append((face[j], face[k], back[k], back[j]))
    mid = Vector((0.0, cyp, back[0].z))
    for j in range(n):
        k = (j + 1) % n
        recess_q.append((back[j], back[k], mid))

    def outward(c, nrm):
        if c.z > M.NOSE_Z - 0.7 and abs(c.x) < 1.2:
            return nrm.z > -0.2
        return nrm.dot(Vector((c.x, c.y - 3.6, 0.0))) > 0
    skin = _orient(_mesh(hull_q + face_q), outward)
    dome = _orient(_mesh(frame_q), outward)
    stand.add('body', 'frame', dome)
    skin_flip = sum(1 for f in skin.faces if outward(f.calc_center_median(), f.normal)) >= 0

    ###############
    # The side hatch: the octagon cut out of the bay, a raised rounded lip round it, the reveal
    # back to x = inner and the dark passage's plate there.
    ###############
    oct_cut = M.octagon(0.0)
    cutter = bmesh.new()
    a = [cutter.verts.new((1.9, y, z)) for z, y in oct_cut]
    b = [cutter.verts.new((2.5, y, z)) for z, y in oct_cut]
    cutter.faces.new(a)
    cutter.faces.new(list(reversed(b)))
    for j in range(8):
        k = (j + 1) % 8
        cutter.faces.new((a[j], a[k], b[k], b[j]))
    bmesh.ops.recalc_face_normals(cutter, faces=cutter.faces)
    try:
        skin = kit.carve(skin, cutter)
    except Exception as err:
        print('WARNING: body: the side hatch was not cut:', err)

    def ring_solid(inner, outer, x0, x1):
        bm = bmesh.new()
        ia = [bm.verts.new((x0, y, z)) for z, y in inner]
        ib = [bm.verts.new((x1, y, z)) for z, y in inner]
        oa = [bm.verts.new((x0, y, z)) for z, y in outer]
        ob = [bm.verts.new((x1, y, z)) for z, y in outer]
        m = len(inner)
        for j in range(m):
            k = (j + 1) % m
            bm.faces.new((ia[j], ia[k], ib[k], ib[j]))
            bm.faces.new((oa[k], oa[j], ob[j], ob[k]))
            bm.faces.new((ib[j], ib[k], ob[k], ob[j]))
            bm.faces.new((ia[k], ia[j], oa[j], oa[k]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return bm
    hx = M.HATCH['x']
    lip = ring_solid(M.octagon(0.0), M.octagon(0.05), hx - 0.04, hx + 0.014)
    kit.bevel(lip, 0.006, segments=1, sharper_than=30)
    reveal = ring_solid(M.octagon(-0.001), M.octagon(0.06), M.HATCH['inner'], hx - 0.02)
    den = bmesh.new()
    dv = [den.verts.new((M.HATCH['inner'] - 0.03, y, z)) for z, y in M.octagon(0.05)]
    dw = [den.verts.new((M.HATCH['inner'] + 0.01, y, z)) for z, y in M.octagon(0.05)]
    den.faces.new(dv)
    den.faces.new(list(reversed(dw)))
    for j in range(8):
        k = (j + 1) % 8
        den.faces.new((dv[j], dv[k], dw[k], dw[j]))
    bmesh.ops.recalc_face_normals(den, faces=den.faces)
    stand.add('body', 'sash', lip)
    stand.add('body', 'inner', reveal)
    stand.add('body', 'den', den)

    stand.add('body', 'hull', skin)
    stand.add('body', 'inner', _mesh(recess_q))

    ###############
    # The stern: a plate round the open doorway, and the overhang tapering aft to TAIL_Z.
    ###############
    first = rings[0]
    door = M.STERN
    poly = [Vector((door['half'], first[0].y, M.AFT_Z))]
    for p in first[1:]:
        if not (abs(p.x) < door['half'] + 0.02 and p.y < door['lintel']):
            poly.append(p)
    poly += [Vector((-door['half'], first[0].y, M.AFT_Z)), Vector((-door['half'], door['lintel'], M.AFT_Z)), Vector((door['half'], door['lintel'], M.AFT_Z))]
    plate = bmesh.new()
    fa = [plate.verts.new((p.x, p.y, M.AFT_Z - 0.06)) for p in poly]
    fb = [plate.verts.new((p.x, p.y, M.AFT_Z + 0.03)) for p in poly]
    plate.faces.new(fa)
    plate.faces.new(list(reversed(fb)))
    for j in range(len(poly)):
        k = (j + 1) % len(poly)
        plate.faces.new((fa[j], fa[k], fb[k], fb[j]))
    bmesh.ops.recalc_face_normals(plate, faces=plate.faces)
    stand.add('body', 'hull', plate)

    over_z = [M.AFT_Z - 0.02, -11.2, -11.9, M.TAIL_Z]
    l0 = M.body_at(M.AFT_Z - 0.02)
    orings = [_full_ring(M.AFT_Z + 0.05, l0, 0.97, (l0[0][1] + l0[3][1]) / 2)[0]]
    orings[0] = [Vector((p.x, p.y, M.AFT_Z + 0.05)) for p in orings[0]]
    for z in over_z:
        pts, _ = _full_ring(z, M.body_at(z))
        orings.append([Vector((p.x, p.y, z)) for p in pts])
    oq = []
    m = len(orings[0])
    for i in range(len(orings) - 1):
        for j in range(m):
            k = (j + 1) % m
            oq.append((orings[i][j], orings[i][k], orings[i + 1][k], orings[i + 1][j]))
    tail = orings[-1]
    tc = sum((p for p in tail), Vector()) / len(tail)
    rim = [tc + (p - tc) * 0.93 for p in tail]
    sunk = [Vector((p.x, p.y, p.z + 0.07)) for p in rim]
    sc = Vector((tc.x, tc.y, tc.z + 0.07))
    for j in range(m):
        k = (j + 1) % m
        oq.append((tail[k], tail[j], rim[j], rim[k]))
        oq.append((rim[k], rim[j], sunk[j], sunk[k]))
        oq.append((sunk[k], sunk[j], sc))
    over = _mesh(oq)
    bmesh.ops.recalc_face_normals(over, faces=over.faces)
    stand.add('body', 'hull', over)
    low_y = min(p.y for p in tail)
    hinges = [kit.box(0.34, 0.16, 0.12, at=(sx, low_y + 0.2, M.TAIL_Z + 0.08), bevel=0.02) for sx in (-0.85, 0.85)]
    stand.add('body', 'plate', kit.join(*hinges))

    ###############
    # The canopy: heavy frame bars round every pane, the glass set PANE_INSET deep, and dark
    # blocks behind it.
    ###############
    bars = [_pane_frame(*p) for p in panes]
    glass = [_pane_glass(*p) for p in panes]
    stand.add('body', 'frame', kit.join(*bars))
    stand.add('body', 'glass', kit.join(*glass))
    cab_dark = [
        kit.box(2.4, 0.08, 2.6, at=(0.0, 4.8, 8.5), bevel=0.0),                               # the floor
        kit.box(2.4, 1.6, 0.1, at=(0.0, 5.6, 7.45), bevel=0.0),                               # the back wall, aft of the top panes
    ]
    cab_light = [
        kit.box(2.3, 0.22, 0.55, at=(0.0, 5.12, 9.62), bevel=0.04),                            # the console sill under the front pane
        kit.box(0.5, 0.1, 0.5, at=(0.0, 5.3, 8.65), bevel=0.03),                               # the pilot's seat pan
        kit.box(0.5, 0.1, 0.5, at=(-0.72, 5.2, 7.95), bevel=0.03),                             # the second seat's pan
    ]
    cab_seat = [
        kit.box(0.48, 0.75, 0.14, at=(0.0, 5.72, 8.38), bevel=0.04),                           # the pilot's seat back
        kit.box(0.3, 0.36, 0.2, at=(0.0, 6.28, 8.36), bevel=0.05),                             # its tall blocky headrest
        kit.box(0.46, 0.68, 0.13, at=(-0.72, 5.58, 7.7), bevel=0.04),                          # the second seat's back
        kit.box(0.28, 0.24, 0.16, at=(-0.72, 6.04, 7.68), bevel=0.04),                         # its headrest
    ]
    stand.add('body', 'inner', kit.join(*cab_dark))
    stand.add('body', 'sash', kit.join(*cab_light))
    stand.add('body', 'trim', kit.join(*cab_seat))

    ###############
    # Seams, toned panels and fasteners on the skin.
    ###############
    def near(p):
        return 1.8 < p.y < 4.6 and ((p.x > 1.8 and 1.2 < p.z < 4.1) or p.z > 10.4)

    def hole(p):
        if p.x > 1.95 and 1.5 < p.z < 3.8 and 1.9 < p.y < 4.35:
            return True
        if p.z > M.FRAMES_FROM - 0.05 and p.y > 4.9:
            return True
        return p.z > M.NOSE_Z - 0.6 and abs(p.x) < 0.75 and 1.3 < p.y < 4.8
    gus = ring_us(0.0)
    grid = (sorted(set([-u for u in gus] + gus + [8 - u for u in gus])), zs)
    low = shipkit.seamed(surface, -3.0, 3.0, M.AFT_Z + 0.08, M.NOSE_Z - 0.12, grid=grid, panel_size=(1.2, 1.7), seed=11, tones=0.1)
    top = shipkit.seamed(surface, 3.0, 5.0, M.AFT_Z + 0.08, M.FRAMES_FROM - 0.1, grid=grid, panel_size=(2.2, 3.0), seed=12, tones=0.1)
    for part in (low, top):
        for key in part:
            _drop(part[key], hole)
    tone_paints = ('plate2', 'plate2', 'plate3')                                         # warm mismatched panels, a few cool ones: small steps off the hull
    for part, seed in ((low, 21), (top, 22)):
        stand.add('body', {'seams': 'seam', 'rivets': 'plate'}, {'seams': part['seams'], 'rivets': part['rivets']})
        for paint_name, bm in zip(tone_paints, _split(part['tones'], len(tone_paints), seed)):
            if bm.faces:
                stand.add('body', paint_name, bm)

    ###############
    # Small access hatches and grilles low on the flanks.
    ###############
    smalls = []
    for side in (1, -1):
        for z, kind in (((-1.6, 'grille'),) if side > 0 else ()):
            at = surface(side * 1.55, z)
            nrm = (surface(side * 1.55, z, 1.0) - at).normalized()
            shape = shipkit.grille(0.7, 0.32, slats=4) if kind == 'grille' else shipkit.hatch(0.55, 0.45)
            smalls.append(shipkit.place_all(shape, at, nrm, up=(0, 0, 1)))
    for shape in smalls:
        paints = {'frame': 'sash', 'slats': 'plate', 'back': 'dark', 'door': 'plate2', 'hardware': 'plate'}
        stand.add('body', {k: paints[k] for k in shape}, shape)

    ###############
    # The nose face's panel lines and fasteners: seams on the bowed face round the panel's
    # opening, and a row of fasteners round the opening.
    ###############
    ring_xy = [(p.x, p.y) for p in nose]
    rc = (sum(x for x, _ in ring_xy) / len(ring_xy), sum(y for _, y in ring_xy) / len(ring_xy))

    def in_poly(x, y, poly):
        inside = False
        for (x0, y0), (x1, y1) in zip(poly, poly[1:] + poly[:1]):
            if (y0 > y) != (y1 > y) and x < x0 + (y - y0) * (x1 - x0) / (y1 - y0):
                inside = not inside
        return inside
    shrunk = [(rc[0] + (x - rc[0]) * 0.95, rc[1] + (y - rc[1]) * 0.96) for x, y in ring_xy]

    def in_rect(x, y, grow):
        cy = (pnl['low'] + pnl['high']) / 2
        ox = max(0.0, abs(x) - (pnl['half'] - pnl['corner']))
        oy = max(0.0, abs(y - cy) - ((pnl['high'] - pnl['low']) / 2 - pnl['corner']))
        return math.hypot(ox, oy) < pnl['corner'] + grow

    def nose_surf(a, b, off=0.0):
        return Vector((a, b, M.NOSE_Z - M.bow_back(a, b) + off))
    nseam = shipkit.seamed(nose_surf, -1.5, 1.5, 1.2, 4.95, panel_size=(0.55, 0.62), seed=41, tones=0.35)
    for key in nseam:
        _drop(nseam[key], lambda p: (not in_poly(p.x, p.y, shrunk)) or in_rect(p.x, p.y, 0.07))
    stand.add('body', 'seam', nseam['seams'])
    if nseam['tones'].faces:
        stand.add('body', 'plate2', nseam['tones'])
    studs = []
    rim = _rrect(pnl['half'] + 0.12, pnl['low'] - 0.12, pnl['high'] + 0.12, pnl['corner'] + 0.12, 8)
    for x, y in rim[::3]:
        if not in_poly(x, y, shrunk):
            continue
        studs.append(kit.box(0.026, 0.026, 0.014, at=(x, y, M.NOSE_Z - M.bow_back(x, y)), bevel=0.0))
    if studs:
        stand.add('body', 'plate', kit.join(*studs))

    ###############
    # The ochre livery: thin worn paint, continuous bodies with ragged edges along their run.
    ###############
    def faceted(u, v, off=0.0):
        """surface() laid on the loft's own facets, so thin paint never sinks into a chord."""
        v = min(zs[-1] - 1e-6, max(zs[0] + 1e-6, v))
        i = max(0, min(len(zs) - 2, next((m for m in range(len(zs) - 1) if zs[m + 1] >= v), len(zs) - 2)))
        f = (v - zs[i]) / (zs[i + 1] - zs[i])
        uu = u % 8

        def on_ring(m):
            us8 = rus_all[m] + [8.0]
            pts = rings[m] + [rings[m][0]]
            j = max(0, min(len(us8) - 2, next((q for q in range(len(us8) - 1) if us8[q + 1] >= uu), len(us8) - 2)))
            g = (uu - us8[j]) / max(1e-9, us8[j + 1] - us8[j])
            return pts[j].lerp(pts[j + 1], g)
        p = on_ring(i).lerp(on_ring(i + 1), f)
        if off == 0.0:
            return p
        return p + (surface(u, v, 1.0) - surface(u, v, 0.0)).normalized() * off

    def fstrip(ua, za, ub, zb):
        return lambda t, w, off=0.0: faceted(ua + (ub - ua) * t, za + (zb - za) * t + w, off)
    paint = []
    s65 = 3 + col_s(6.5)
    chip = _wave(7, 0.35)

    def stripe(surf, nu, w0, w1, seed, rag=0.035, lift=0.007):
        """A worn stripe: one continuous strip nu cells along its run, its two edges ragged by a
        noise along the run (rag the share of the width), its ends chipped and a few scratches
        across it."""
        lo_n, hi_n = _wave(seed * 3 + 1, 0.22), _wave(seed * 3 + 2, 0.22)
        ww = w1 - w0
        quads = []
        prev = None
        for i in range(nu + 1):
            t = i / nu
            end = min(t, 1 - t)
            a = w0 + ww * (rag * (1.0 + lo_n(t * 9.0, seed)) + max(0.0, 0.06 - end) * 4.0 * (0.5 + 0.5 * chip(t * 13, seed)))
            b = w1 - ww * (rag * (1.0 + hi_n(t * 9.0, seed * 2)) + max(0.0, 0.06 - end) * 4.0 * (0.5 + 0.5 * chip(seed, t * 13)))
            if b - a < ww * 0.15:
                b = a + ww * 0.15
            cur = (t, a, b)
            if prev is not None and chip(t * 23 + seed, seed * 0.7) < 1.7:
                (pt, pa, pb) = prev
                q = [surf(pt, pa, lift), surf(t, a, lift), surf(t, b, lift), surf(pt, pb, lift)]
                nrm = surf((pt + t) / 2, (a + b) / 2, 1.0) - surf((pt + t) / 2, (a + b) / 2, 0.0)
                if (q[1] - q[0]).cross(q[3] - q[0]).dot(nrm) < 0:
                    q.reverse()
                quads.append(q)
            prev = cur
        return _mesh(quads)
    for i, apex in enumerate((5.9, 5.05)):
        for end in (s65, 8 - s65):
            paint.append(stripe(fstrip(4.0, apex, end, apex - 2.2), 22, -0.42, 0.0, 3 + i))
    for side in (1, -1):
        for i, z in enumerate((8.1, 7.2)):
            paint.append(stripe(fstrip(side * 1.62, z, side * (3 + col_s(4.05)), z - 2.7), 30, -0.52, 0.0, 9 + i))
    paint.append(stripe(fstrip(-1.05, 4.9, 1.05, 6.0), 24, 0.0, 0.34, 13))
    flake = _wave(17, 0.9)
    cracks = _wave(19, 0.55)

    def bay_clear(p):
        if p.x < 1.9:
            return True
        if _in_octagon(p.z, p.y, 0.16):
            return False
        if 4.05 < p.y < 4.55 and 1.3 < p.z < 4.0:
            return False
        return not ((1.4 < p.z < 1.7 or 3.6 < p.z < 3.9) and 1.8 < p.y < 4.4)

    def patch(z0, z1, u0, u1, cut):
        def keep(u, z):
            p = surface(u, z)
            if not bay_clear(p):
                return False
            if abs(u - 2.0) < 0.03:
                return False
            d = min((z - z0) / (z1 - z0), (z1 - z) / (z1 - z0), (u - u0) / (u1 - u0), (u1 - u) / (u1 - u0))
            if flake(p.y, z) * 0.45 + min(1.0, d * 5.0) < cut:
                return False
            return abs(cracks(p.y * 1.2, z)) > 0.09                                   # thin bare cracks between the flaking pieces
        return keep
    paint.append(_field(surface, 1.15, 3.0, 0.7, 4.6, 22, 24, patch(0.7, 4.6, 1.15, 3.0, 0.42), jitter=0.55, seed=31))
    paint.append(_field(surface, 2.45, 3.0, 3.9, 5.6, 10, 14, patch(3.9, 5.6, 2.45, 3.0, 0.6), jitter=0.55, seed=32))
    stand.add('body', 'ochre', kit.join(*paint))
