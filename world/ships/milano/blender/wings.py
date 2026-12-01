# The Milano's wings and blades, modelled for the Blender hull (world/ships/blender/build.py).
#
# Builds, for each side, the main wing with everything fixed to it (node wing_p port, wing_s
# starboard) and the three long blades stowed along its trailing edge (blade_p1..3, blade_s1..3):
#   - the skin: one smooth aerofoil lofted through M.WING_STATIONS, 19 points round every section
#     (a thin rounded leading edge, thin closed trailing edge), a station at most 0.6 m apart, a
#     chamfered tip; painted by face: 'wing' above, an 'edge' orange band BAND wide on the upper
#     face round the nose (from out 0.38), an orange tip patch outboard of TIP_PATCH and the tip,
#     'plant' all under;
#   - the livery on the upper face as thin closed ribbons 4 mm proud on the curve: the two cream
#     stripes of M.WING_STRIPES widened 30 %, the orange dash, the cream ring M.WING_RING, all
#     clipped at the outline; 26 hairline 'seam' lines parallel to the sweep, a root fastener row;
#   - under it: deep chordwise ribs with a flange cap ('plant'), box housings ('rib'), two fat
#     actuator rams from the hinge to the first rib, a duct run with clamps, three large rounded
#     gun pods (M.GUNS, keel where today's is) lofted into the wing by a saddle fairing, each with
#     a rounded lip and a 'gap' bore sunk 0.25 m, two lift rings (M.WING_RINGS) with a lipped
#     housing, a 'lit_ring' ring and a 'lit_engine' face, hinge knuckles with 'chrome' pins;
#   - each blade: a flat tapering feather plate by M.BLADE_ROWS, an orange leading strip, a seam
#     along it, a 'dark' pivot boss on a 'chrome' hanger post up to the wing (on the pivot axis).
#
# Frame: modelled in the wing's own frame (x out from the hinge, y up off the chord plane, z the
# ship's z), every vertex then put in the ship by M.wing_to_ship (side 1: the wing raised
# M.WING_REST, as it stands on the berth). Starboard is the port pieces mirrored in x.
#
# For the page:
#   - the upper face is the livery's canvas and is left clean but for stripes, ring and seams;
#   - wing pivot M.WING_ROOT (turns about +z), blade pivots M.blade_pivot(i, side) (turn about
#     the wing's normal); nothing of a wing node is fixed to the body;
#   - lift ring faces (glow 'lit_engine', r 0.63 of the lip) look down the wing's -up at
#     M.WING_RINGS; gun muzzles look along +z at M.GUNS.
import math

import bmesh
from mathutils import Matrix, Vector

import kit
import shipkit
import measures as M

UPPER_C = [1.0, 0.76, 0.55, 0.38, 0.24, 0.14, 0.065, 0.03, 0.01]
LOWER_C = list(reversed(UPPER_C))
NOSE = 0.065                                            # the chord the orange leading edge wraps


def _slopes(xs, ys):
    """Fritsch-Carlson slopes: a smooth curve through the table that never overshoots."""
    d = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(len(xs) - 1)]
    m = [d[0]] + [0.0 if d[i - 1] * d[i] <= 0 else (d[i - 1] + d[i]) / 2 for i in range(1, len(d))] + [d[-1]]
    for i, s in enumerate(d):
        if s == 0:
            m[i] = m[i + 1] = 0.0
            continue
        a, b = m[i] / s, m[i + 1] / s
        h = a * a + b * b
        if h > 9:
            t = 3 / math.sqrt(h)
            m[i], m[i + 1] = t * a * s, t * b * s
    return m


SLOPES = {True: _slopes(M.CHORD, M.UPPER), False: _slopes(M.CHORD, M.LOWER)}


def _table(c, upper):
    ys = M.UPPER if upper else M.LOWER
    m = SLOPES[upper]
    xs = M.CHORD
    k = max(i for i in range(len(xs) - 1) if xs[i] <= c or i == 0)
    h = xs[k + 1] - xs[k]
    t = (c - xs[k]) / h
    return ((2 * t ** 3 - 3 * t ** 2 + 1) * ys[k] + (t ** 3 - 2 * t ** 2 + t) * h * m[k]
            + (-2 * t ** 3 + 3 * t ** 2) * ys[k + 1] + (t ** 3 - t ** 2) * h * m[k + 1])


def _row(out):
    _, trail, lead, hi, lo = M.row_at(M.WING_STATIONS, out)
    return trail, lead, hi, lo


def skin_y(out, c, upper):
    """The smooth skin's height at (out, c): the table's curve, rounded into a thin leading edge."""
    trail, lead, hi, lo = _row(out)
    mid = (hi * M.UPPER[0] + lo * M.LOWER[0]) / 2
    if c < NOSE:
        far = (hi if upper else lo) * _table(NOSE, upper)
        y = mid + (far - mid) * math.sqrt(max(0.0, c) / NOSE)
    else:
        y = (hi if upper else lo) * _table(c, upper)
    k = 1 - 0.4 * max(0.0, 1 - c / 0.16)                 # the nose 40 % thinner, eased back by c 0.16
    return mid + (y - mid) * k


def chord_of(out, z):
    trail, lead, _, _ = _row(out)
    return (lead - z) / (lead - trail)


def point(out, c, upper, lift=0.0):
    trail, lead, _, _ = _row(out)
    return Vector((out, skin_y(out, c, upper) + (lift if upper else -lift), lead + (trail - lead) * c))


def surf(out, z, upper, lift=0.0):
    c = chord_of(out, z)
    return Vector((out, skin_y(out, c, upper) + (lift if upper else -lift), z))


BAND = 0.14                                             # the orange leading-edge band's width on the upper face, m
TIP_PATCH = 6.85                                        # the orange tip patch: the upper face outboard of this


def band_c(out):
    trail, lead, _, _ = _row(out)
    return min(0.05, BAND / (lead - trail))


def ring_cs(out):
    """The section's points round at a station: (c, upper) from the upper trailing edge over the nose."""
    cb = band_c(out)
    up = [1.0, 0.76, 0.55, 0.38, 0.24, 0.14, 0.075, cb, cb * 0.35]
    return [(c, True) for c in up] + [(0.0, None)] + [(c, False) for c in LOWER_C]


def section(out, thin=1.0, inset=0.0):
    trail, lead, hi, lo = _row(out)
    pts = []
    for c, up in ring_cs(out):
        cc = inset + c * (1 - 2 * inset)
        if up is None:
            y = (skin_y(out, 0.0, True) + skin_y(out, 0.0, False)) / 2
        else:
            y = skin_y(out, cc, up)
        mid = (skin_y(out, cc, True) + skin_y(out, cc, False)) / 2
        pts.append(Vector((out, mid + (y - mid) * thin, lead + (trail - lead) * cc)))
    return pts


class Pieces:
    """Faces sorted by paint into one bmesh each; shared corners are copied per paint."""
    def __init__(self):
        self.bms, self.maps = {}, {}

    def face(self, paint, coords, ref=None):
        if ref is not None:
            normal = Vector((0, 0, 0))
            for a, b in zip(coords, coords[1:] + coords[:1]):
                normal += a.cross(b)
            mid = sum(coords, Vector((0, 0, 0))) / len(coords)
            if normal.dot(mid - ref) < 0:
                coords = list(reversed(coords))
        bm = self.bms.setdefault(paint, bmesh.new())
        vmap = self.maps.setdefault(paint, {})
        vs = []
        for co in coords:
            key = (round(co.x, 6), round(co.y, 6), round(co.z, 6))
            if key not in vmap:
                vmap[key] = bm.verts.new(co)
            vs.append(vmap[key])
        try:
            bm.faces.new(vs)
        except ValueError:
            pass


def stations():
    outs = [s[0] for s in M.WING_STATIONS]
    out = []
    for a, b in zip(outs, outs[1:]):
        n = max(1, math.ceil((b - a) / 0.6 - 1e-6))
        out += [a + (b - a) * i / n for i in range(n)]
    return out


def wing_skin():
    p = Pieces()
    outs = sorted(set([round(o, 4) for o in stations()] + [TIP_PATCH, 7.26]))
    secs = [section(o) for o in outs] + [section(M.WING_STATIONS[-1][0], thin=0.45, inset=0.05)]
    outs.append(M.WING_STATIONS[-1][0])
    n = len(ring_cs(0.0))
    for i in range(len(secs) - 1):
        a, b = secs[i], secs[i + 1]
        cs = ring_cs(outs[i])
        cb = band_c(outs[i])
        tip = i >= len(secs) - 2
        for j in range(n):
            k = (j + 1) % n
            c0, u0 = cs[j]
            c1, u1 = cs[k]
            front = outs[i] >= 0.38 - 1e-6
            if k == 0:
                paint = 'plant'                                     # the trailing edge's closing face
            elif tip:
                paint = 'edge'
            elif u0 is None or u1 is None or (u0 is False and u1 is False and max(c0, c1) <= 0.01 + 1e-6):
                paint = 'edge' if front else 'plant'                # round the nose
            elif u0 and u1 and max(c0, c1) <= cb + 1e-6:
                paint = 'edge' if front else 'wing'                 # the band on the upper face
            elif u0 or u1:
                paint = 'edge' if outs[i] >= TIP_PATCH - 1e-6 else 'wing'
            else:
                paint = 'plant'
            ref = (sum(a, Vector((0, 0, 0))) / n + sum(b, Vector((0, 0, 0))) / n) / 2
            p.face(paint, [a[j], b[j], b[k], a[k]], ref)
    p.face('plant', list(secs[0]), sum(secs[0], Vector((0, 0, 0))) / n + Vector((1, 0, 0)))
    p.face('edge', list(secs[-1]), sum(secs[-1], Vector((0, 0, 0))) / n - Vector((1, 0, 0)))
    return p.bms


# ---------------------------------------------------------------------------------------------
# Livery ribbons on the upper face.

def inside(out, z, c0=0.075, c1=0.975):
    return 0.05 <= out <= 7.2 and c0 <= chord_of(out, z) <= c1


def clip(a, b):
    """The part of the segment a-b (in (out, z)) inside the outline, as (t0, t1) or None."""
    ts = [i / 200 for i in range(201)]
    ins = [t for t in ts if inside(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)]
    if not ins:
        return None
    def edge(t_in, t_out):
        for _ in range(30):
            m = (t_in + t_out) / 2
            if inside(a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m):
                t_in = m
            else:
                t_out = m
        return t_in
    t0 = ins[0] if ins[0] == 0 else edge(ins[0], ins[0] - 0.005)
    t1 = ins[-1] if ins[-1] == 1 else edge(ins[-1], ins[-1] + 0.005)
    return t0, t1


def ribbon(lines, lift=0.004, sink=0.002):
    """A closed thin solid on the upper skin over a grid of (out, z) points: lines[a][n]."""
    bm = bmesh.new()
    top = [[bm.verts.new(surf(o, z, True, lift)) for o, z in row] for row in lines]
    low = [[bm.verts.new(surf(o, z, True, -sink)) for o, z in row] for row in lines]
    A, N = len(lines), len(lines[0])
    for a in range(A - 1):
        for n in range(N - 1):
            bm.faces.new((top[a][n], top[a + 1][n], top[a + 1][n + 1], top[a][n + 1]))
            bm.faces.new((low[a][n + 1], low[a + 1][n + 1], low[a + 1][n], low[a][n]))
    for n in range(N - 1):
        bm.faces.new((top[0][n], top[0][n + 1], low[0][n + 1], low[0][n]))
        bm.faces.new((top[-1][n + 1], top[-1][n], low[-1][n], low[-1][n + 1]))
    for a in range(A - 1):
        bm.faces.new((top[a + 1][0], top[a][0], low[a][0], low[a + 1][0]))
        bm.faces.new((top[a][-1], top[a + 1][-1], low[a + 1][-1], low[a][-1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def stripe(s, step=0.6):
    (ax, az), (bx, bz) = s['from'], s['to']
    d = Vector((bx - ax, bz - az)).normalized()
    side = Vector((-d.y, d.x))
    lines = []
    for f in (-0.5, 0.5):
        a = (ax + side.x * s['wide'] * f, az + side.y * s['wide'] * f)
        b = (bx + side.x * s['wide'] * f, bz + side.y * s['wide'] * f)
        lines.append((a, b, clip(a, b)))
    if any(t is None for _, _, t in lines):
        return None
    length = (Vector((bx, bz)) - Vector((ax, az))).length
    fs = [0.0]                                              # finer where the skin curves hard, near the nose
    while fs[-1] < 1.0:
        a, b, (t0, t1) = lines[0]
        t = t0 + (t1 - t0) * fs[-1]
        c = chord_of(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
        here = step if c > 0.32 else step * 0.3
        fs.append(min(1.0, fs[-1] + here / max(1e-6, length * (t1 - t0))))
    grid = []
    for a, b, (t0, t1) in lines:
        grid.append([(a[0] + (b[0] - a[0]) * (t0 + (t1 - t0) * f), a[1] + (b[1] - a[1]) * (t0 + (t1 - t0) * f)) for f in fs])
    return ribbon(grid)


def ring_livery(segments=32):
    r = M.WING_RING
    co, cz = r['at']
    bm = bmesh.new()
    rad = (r['r'] - r['band'] / 2, r['r'] + r['band'] / 2)
    angs = [math.tau * i / segments for i in range(segments)]
    pts = [[(co + R * math.cos(a), cz + R * math.sin(a)) for a in angs] for R in rad]
    ok = [all(inside(*pts[k][i], c0=0.075, c1=0.985) for k in (0, 1)) for i in range(segments)]
    top = [[bm.verts.new(surf(o, z, True, 0.004)) for o, z in row] for row in pts]
    low = [[bm.verts.new(surf(o, z, True, -0.002)) for o, z in row] for row in pts]
    for i in range(segments):
        j = (i + 1) % segments
        if not (ok[i] and ok[j]):
            continue
        bm.faces.new((top[0][i], top[1][i], top[1][j], top[0][j]))
        bm.faces.new((low[0][j], low[1][j], low[1][i], low[0][i]))
        bm.faces.new((top[1][i], low[1][i], low[1][j], top[1][j]))
        bm.faces.new((top[0][j], low[0][j], low[0][i], top[0][i]))
        for i0, j0 in ((i, (i - 1) % segments), (j, (j + 1) % segments)):
            if not ok[j0] or not (ok[(j0 - 1) % segments] if j0 == (i - 1) % segments else ok[(j0 + 1) % segments]):
                bm.faces.new((top[0][i0], low[0][i0], low[1][i0], top[1][i0]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def seams():
    """Hairline seams along the sweep, thin sheets 3 mm over the skin, and a root fastener row."""
    bm = bmesh.new()
    d = Vector((6.98, -8.45)).normalized()
    across = Vector((-d.y, d.x))
    if across.y > 0:
        across = -across                                    # aft
    base = Vector((0.38, 3.91))
    half = 0.0035
    for k in range(1, 27):
        o = base + across * (0.39 * k)
        a = (o.x - d.x * 12, o.y - d.y * 12)
        b = (o.x + d.x * 12, o.y + d.y * 12)
        t = clip(a, b)
        if t is None:
            continue
        L = 24 * (t[1] - t[0])
        if L < 0.4:
            continue
        n = max(2, int(L / 0.9) + 1)
        row = []
        for i in range(n):
            tt = t[0] + (t[1] - t[0]) * i / (n - 1)
            row.append(Vector((a[0] + (b[0] - a[0]) * tt, a[1] + (b[1] - a[1]) * tt)))
        vs = [(bm.verts.new(surf(p.x - across.x * half, p.y - across.y * half, True, 0.003)), bm.verts.new(surf(p.x + across.x * half, p.y + across.y * half, True, 0.003))) for p in row]
        for (p0, q0), (p1, q1) in zip(vs, vs[1:]):
            bm.faces.new((p0, p1, q1, q0))
    rivets = bmesh.new()
    for i in range(10):
        z = 3.2 - i * 0.6
        if not inside(0.3, z):
            continue
        cen = surf(0.3, z, True, 0.0035)
        q = [rivets.verts.new(cen + Vector(v)) for v in ((-0.012, 0, -0.012), (-0.012, 0, 0.012), (0.012, 0, 0.012), (0.012, 0, -0.012))]
        rivets.faces.new(q)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        if f.normal.y < 0:
            f.normal_flip()
    for f in rivets.faces:
        if f.normal.y < 0:
            f.normal_flip()
    return bm, rivets


# ---------------------------------------------------------------------------------------------
# Under the wing.

def bar(path, wide, proud, sink=0.025, sides=6):
    """A closed bar along a path of (out, z) on the lower skin, wide across, proud below it."""
    bm = bmesh.new()
    pts = [surf(o, z, False) for o, z in path]
    rings = []
    for i, p in enumerate(pts):
        a = pts[max(0, i - 1)]
        b = pts[min(len(pts) - 1, i + 1)]
        t = Vector((b.x - a.x, 0, b.z - a.z)).normalized()
        s = Vector((t.z, 0, -t.x)) * (wide / 2)
        ch = min(0.012, wide * 0.2)
        if sides == 6:
            shape = (-s + Vector((0, sink, 0)), -s + Vector((0, -proud + ch, 0)), -s * 0.75 + Vector((0, -proud, 0)),
                     s * 0.75 + Vector((0, -proud, 0)), s + Vector((0, -proud + ch, 0)), s + Vector((0, sink, 0)))
        else:
            shape = (-s + Vector((0, sink, 0)), -s * 0.8 + Vector((0, -proud, 0)), s * 0.8 + Vector((0, -proud, 0)), s + Vector((0, sink, 0)))
        rings.append([bm.verts.new(p + v) for v in shape])
    for r0, r1 in zip(rings, rings[1:]):
        for j in range(sides):
            k = (j + 1) % sides
            bm.faces.new((r0[j], r0[k], r1[k], r1[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def ring_at(i):
    out, line, drop, r = M.WING_RINGS[i]
    c = M.CHORD[line]
    p = point(out, c, False)
    return out, p.z, r, p.y - drop, p.y


def excluded(o, z, extra=0.08):
    for i in range(len(M.WING_RINGS)):
        ro, rz, r, _, _ = ring_at(i)
        if math.hypot(o - ro, z - rz) < r * 1.23 + extra:
            return True
    for g in M.GUNS['out']:
        _, lead, _, _ = _row(g)
        zc = lead - M.GUNS['behind']
        if abs(o - g) < 0.3 + extra and zc - 0.6 < z < zc + 0.6:
            return True
    return False


def runs(path):
    out, cur = [], []
    for p in path:
        if excluded(*p):
            if len(cur) > 1:
                out.append(cur)
            cur = []
        else:
            cur.append(p)
    if len(cur) > 1:
        out.append(cur)
    return out


def strut(path, prof):
    """A closed bar along a path of (out, z) on the lower skin; prof is its section as (across, down)
    from the skin, listed round, negative down sinking it into the skin."""
    bm = bmesh.new()
    pts = [surf(o, z, False) for o, z in path]
    rings = []
    for i, p in enumerate(pts):
        a = pts[max(0, i - 1)]
        b = pts[min(len(pts) - 1, i + 1)]
        t = Vector((b.x - a.x, 0, b.z - a.z)).normalized()
        s = Vector((t.z, 0, -t.x))
        rings.append([bm.verts.new(p + s * u - Vector((0, d, 0))) for u, d in prof])
    m = len(prof)
    for r0, r1 in zip(rings, rings[1:]):
        for j in range(m):
            k = (j + 1) % m
            bm.faces.new((r0[j], r0[k], r1[k], r1[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


RIB_OUTS = (0.75, 2.2, 4.4, 5.3, 6.2)


def underside():
    ribs, spars, boxes = [], [], []
    for o in RIB_OUTS:
        trail, lead, _, _ = _row(o)
        deep = 0.23 - 0.014 * o
        prof = [(-0.025, -0.03), (-0.06, deep - 0.035), (-0.06, deep), (0.06, deep), (0.06, deep - 0.035), (0.025, -0.03)]
        path = [(o, lead + (trail - lead) * c) for c in (0.1, 0.4, 0.75, 0.93)]
        for run in runs(path):
            ribs.append(strut(run, prof))
    for c in ():
        path = []
        for o in [0.4 + i * 1.04 for i in range(7)]:
            trail, lead, _, _ = _row(o)
            path.append((o, lead + (trail - lead) * c))
        for run in runs(path):
            spars.append(strut(run, [(-0.05, -0.03), (-0.04, 0.05), (0.04, 0.05), (0.05, -0.03)]))
    for o, c in ((1.3, 0.62), (2.6, 0.78), (3.6, 0.8), (4.85, 0.5), (5.75, 0.55)):
        trail, lead, _, _ = _row(o)
        z = lead + (trail - lead) * c
        if excluded(o, z, 0.4):
            continue
        w, d = 0.5, min(0.8, (lead - trail) * 0.2)
        ys = [surf(o + a * w / 2, z + b * d / 2, False).y for a in (-1, 1) for b in (-1, 1)]
        top, bot = max(ys) + 0.03, min(ys) - 0.12
        boxes.append(kit.box(w, top - bot, d, at=(o, (top + bot) / 2, z), bevel=0.015))
    rams_s, rams_r = [], []
    for z in (1.6, -1.9):
        a = surf(0.0, z, False, 0.14)
        b = surf(0.75, z, False, 0.11)
        m = a.lerp(b, 0.55)
        rams_s.append(shipkit.beam(tuple(a), tuple(m), 0.09, segments=12))
        rams_r.append(shipkit.beam(tuple(m - (m - a).normalized() * 0.06), tuple(b), 0.045, segments=8))
    duct = [tuple(point(o, 0.62, False, 0.12)) for o in (0.3, 1.0, 1.9, 2.9, 3.9, 4.9, 5.6)]
    pipes = shipkit.pipe_run(duct, 0.055, clamp_every=2.6, segments=8, steps=1)
    return {'plant': kit.join(*ribs, *spars, *rams_s), 'rib': kit.join(*boxes), 'chrome': kit.join(*rams_r), 'duct': pipes}


POD = [(0, -0.62), (0.24, -0.36), (0.32, 0.05), (0.28, 0.40), (0.215, 0.555), (0.17, 0.545), (0.152, 0.50), (0, 0.27)]
POD_R = 0.32
POD_SIDES = 18


def pod_r(y):
    for (r0, y0), (r1, y1) in zip(POD, POD[1:4]):
        if y0 <= y <= y1:
            return r0 + (r1 - r0) * (y - y0) / (y1 - y0)
    return POD[4][0]


def guns():
    pods, bores, fairs = [], [], []
    g = M.GUNS
    for o in g['out']:
        _, lead, _, lo = _row(o)
        zc = lead - g['behind']
        yc = lo - g['under'] - g['r'] + POD_R                # the pod's keel where today's is
        pod = kit.lathe(POD, POD_SIDES)
        kit.turn(pod, 'x', 90)                               # +y onto +z
        kit.move(pod, o, yc, zc)
        pods.append(pod)
        bore = kit.lathe([(0, 0.285), (0.146, 0.505), (0.138, 0.512), (0, 0.30)], POD_SIDES)
        kit.turn(bore, 'x', 90)
        kit.move(bore, o, yc, zc)
        bores.append(bore)
        fair = bmesh.new()                                   # the saddle lofted from the pod's shoulders up into the wing
        rings = []
        for y in (-0.42, -0.15, 0.15, 0.38):
            r = pod_r(y) * 0.97
            z = zc + y
            w = r * 0.8 + 0.04
            ring = []
            for side in (-1, 1):
                a = math.radians(55)
                pod_pt = Vector((o + side * r * math.sin(a), yc + r * math.cos(a), z))
                sk = surf(o + side * w, z, False).y
                ring.append((side, pod_pt, Vector((o + side * w, sk + 0.03, z)), Vector((o + side * w * 0.8, sk + 0.12, z))))
            (_, pl, sl, il), (_, pr, sr, ir) = ring
            rings.append([fair.verts.new(v) for v in (pl, sl, il, ir, sr, pr)])
        for r0, r1 in zip(rings, rings[1:]):
            for j in range(6):
                k = (j + 1) % 6
                fair.faces.new((r0[j], r0[k], r1[k], r1[j]))
        fair.faces.new(list(reversed(rings[0])))
        fair.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(fair, faces=fair.faces)
        fairs.append(fair)
    return {'plant': kit.join(*pods, *fairs), 'gap': kit.join(*bores)}


def lift_rings():
    houses, rings, faces = [], [], []
    for i in range(len(M.WING_RINGS)):
        o, z, r, yc, skin = ring_at(i)
        top = skin - yc + 0.03
        house = kit.lathe([(0, -0.03), (r * 0.87, -0.03), (r, -0.10), (r * 1.23, 0.15), (0, top)], 24)
        kit.move(house, o, yc, z)
        houses.append(house)
        ring = kit.lathe([(r * 0.66, -0.02), (r * 0.755, -0.05), (r * 0.85, -0.02)], 24, closed=True)
        kit.move(ring, o, yc, z)
        rings.append(ring)
        face = kit.lathe([(0, -0.085), (r * 0.63, -0.065), (0, -0.02)], 24)
        kit.move(face, o, yc, z)
        faces.append(face)
    return {'plant': kit.join(*houses), 'lit_ring': kit.join(*rings), 'lit_engine': kit.join(*faces)}


def hinge():
    barrels, pins = [], []
    for z in (3.0, 0.2, -2.8):
        y = surf(0.05, z, False).y - 0.06
        b = kit.lathe([(0, -0.25), (0.14, -0.25), (0.14, 0.25), (0, 0.25)], 10)
        kit.turn(b, 'x', 90)
        barrels.append(kit.move(b, 0.05, y, z))
        pin = kit.lathe([(0, -0.31), (0.05, -0.31), (0.05, 0.31), (0, 0.31)], 8)
        kit.turn(pin, 'x', 90)
        pins.append(kit.move(pin, 0.05, y, z))
    return {'plant': kit.join(*barrels), 'chrome': kit.join(*pins)}


# ---------------------------------------------------------------------------------------------
# The blades.

BLADE_UP = [1.0, 0.7, 0.3, 0.06]                        # the plate's upper points, trailing edge to nose
BLADE_LO = [0.06, 0.3, 0.7]


def blade(i):
    """Blade i in the wing's frame, stowed: a flat tapering feather plate {paint: bmesh}."""
    l, w, a = M.BLADE_LONG[i], M.BLADE_WIDE[i], M.BLADE_STOW[i]
    rows = M.BLADE_ROWS
    ts = [0.0, 0.1, 0.25, 0.45, 0.67, 0.82, 0.92, 1.0]
    p = Pieces()
    rot = Matrix.Rotation(a, 3, 'Y')
    piv = Vector(M.BLADE_PIVOTS[i])
    cs = [(u, True) for u in BLADE_UP] + [(0.0, None)] + [(u, False) for u in BLADE_LO]
    secs, mids, seam = [], [], []
    for t in ts:
        _, width, hd, sweep = M.row_at(rows, t)
        centre = w * sweep
        le, te = centre + width * w * 0.52, centre - width * w * 0.49
        half = max(0.006, min(0.04, hd * w * 0.3))
        sec = []
        for u, up in cs:
            if up is None:
                y = 0.0
            elif u == 1.0:
                y = 0.004 if up else -0.004
            else:
                f = 0.65 if u < 0.1 else (1.0 if u < 0.5 else 0.75)
                y = half * f * (1 if up else -1)
            sec.append(piv + rot @ Vector((t * l, y, le + (te - le) * u)))
        secs.append(sec)
        mids.append(piv + rot @ Vector((t * l, 0, (le + te) / 2)))
        seam.append((rot @ Vector((t * l, half * 0.88 + 0.003, le + (te - le) * 0.5)), rot @ Vector((0, 0, 1))))
    n = len(cs)
    for si, (s0, s1) in enumerate(zip(secs, secs[1:])):
        ref = (mids[si] + mids[si + 1]) / 2
        for j in range(n):
            k = (j + 1) % n
            u0, up0 = cs[j]
            u1, up1 = cs[k]
            if up0 is None or up1 is None:
                paint = 'edge'
            elif up0 and up1:
                paint = 'blue_light' if max(u0, u1) <= 0.3 + 1e-6 else 'blue'
            else:
                paint = 'dark' if max(u0, u1) <= 0.3 + 1e-6 else 'plant'
            p.face(paint, [s0[j], s1[j], s1[k], s0[k]], ref)
    axis = rot @ Vector((1, 0, 0))
    p.face('dark', list(secs[0]), mids[0] + axis)
    p.face('edge', list(secs[-1]), mids[-1] - axis)
    sm = bmesh.new()                                         # a hairline seam along the plate
    prs = [(sm.verts.new(piv + c - d * 0.006), sm.verts.new(piv + c + d * 0.006)) for c, d in seam[1:-1]]
    for (a0, b0), (a1, b1) in zip(prs, prs[1:]):
        f = sm.faces.new((a0, a1, b1, b0))
        f.normal_update()
        if f.normal.y < 0:
            f.normal_flip()
    boss = kit.move(kit.lathe([(0, -0.07), (0.14, -0.07), (0.14, 0.07), (0, 0.07)], 10), *piv)
    top = surf(piv.x, max(min(piv.z, _row(piv.x)[1] - 0.05), _row(piv.x)[0] + 0.05), False).y + 0.03
    post = shipkit.beam((piv.x, piv.y, piv.z), (piv.x, top, piv.z), 0.05, segments=6)
    out = dict(p.bms)
    out['dark'] = kit.join(out['dark'], boss)
    out['chrome'] = post
    out['seam'] = sm
    return out


# ---------------------------------------------------------------------------------------------

def to_ship(bm):
    for v in bm.verts:
        v.co = Vector(M.wing_to_ship(tuple(v.co), 1))
    return bm


def flat(shapes):
    """{paint: bmesh or {role: bmesh}} to a list of (paint, bmesh)."""
    out = []
    for paint, s in shapes.items():
        if isinstance(s, dict):
            for role, bm in s.items():
                out.append(('rib' if role == 'clamps' else 'plant', bm))
        else:
            out.append((paint, s))
    return out


def build(stand):
    wing = []
    for paint, bm in wing_skin().items():
        wing.append((paint, bm))
    for s in M.WING_STRIPES:
        bm = stripe(dict(s, wide=s['wide'] * 1.3) if s['paint'] == 'stripe' else s)
        if bm is not None:
            wing.append((s['paint'], bm))
    wing.append(('stripe', ring_livery()))
    sm, rv = seams()
    wing += [('seam', sm), ('seam', rv)]
    for name, f in (('under', underside), ('guns', guns), ('lift', lift_rings), ('hinge', hinge)):
        wing += flat(f())
    for paint, bm in wing:
        to_ship(bm)
        other = kit.mirror(kit.copy(bm), 'x')
        stand.add('wing_p', paint, bm)
        stand.add('wing_s', paint, other)
    for i in range(3):
        for paint, bm in blade(i).items():
            to_ship(bm)
            other = kit.mirror(kit.copy(bm), 'x')
            stand.add('blade_p%d' % (i + 1), paint, bm)
            stand.add('blade_s%d' % (i + 1), paint, other)
