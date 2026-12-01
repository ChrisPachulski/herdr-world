# The Manta's outer skin, modelled for its Blender hull: the flying wing and its deep centre body
# with the hump, the drooped beak, the tail's cut walls, the tip pods, the canted fins, the tip
# lamps, the beacons, the blade antenna, the fuel hatch and the static ports, all on node 'body'.
# Frame: measures.py's (metres, +z the nose, +y up, deck y = 0, +x port). The surface is
# M.top_y(x, z) and M.bottom_y(x, z) sampled on one grid of columns in x and rows along the
# chord, so the leading and trailing edges of 'back' and 'belly' share their vertices.
#
# For the page:
# - 'back' is the whole upper skin and 'belly' the whole lower one: the page lays paintBack and
#   paintBelly on them by planform position (x, z), nothing else uses those paints.
# - Left smooth and clear for the livery: MANTA on the nose top round (0, 7.0); MT-18 on the
#   wing tops round (5.9, -0.9) and (-5.9, -2.75) with the house mark; MT-18 under the port wing
#   round (5.9, -0.9); the walkway up the starboard root from (-2.316, 6.13) to (-1.5, 4.934),
#   0.42 either side; RESCUE on the hump's shoulders round (-1.2, 3.95) and (1.2, 4.35); both
#   faces of each fin between z -2.84 and -1.98, 12 to 40 % of its height (canted 0.26 rad).
# - Openings left for the other parts, each with a 4 cm rim in 'plate': the canopy cut (|x| <=
#   0.95 from z 3.0 to 5.0, narrowing to 0.5 at 6.45); the intake slots in the leading edge,
#   |x| 2.55 to 4.15; the jet-pipe bays, 1.15 <= |x| <= 3.75 aft of z -6.5; the ramp's opening,
#   |x| <= 1.1, in the belly aft of z -7.0 and in the tail face at z -7.4.
# - The beak's top inside |x| < 0.18 ahead of z 6.45 is rounded (up to 3 cm under today's ridge).
# - Only the elevons' gaps are modelled seams (paintBack draws the rest); tip lamps at M.TIP_LAMPS,
#   beacons at M.BEACONS, the fuel hatch at M.FUEL_HATCH, static ports at M.STATIC_PORTS.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

RIM = 0.04                                                                  # the openings' rims, metres deep
TIP_R = 0.12                                                                # the tip pod's radius: measures' 0.085 left the lamp no body
POD_OUT = 0.62                                                              # the pod's outboard half pressed in: no wider than sizes.json's span
COLS = [0.0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.85, 0.95, 1.1, 1.15, 1.27, 1.4, 1.6, 1.8, 1.95, 2.1, 2.3,
        2.55, 2.8, 3.05, 3.35, 3.6, 3.75, 3.9, 4.15, 4.35, 4.6, 4.9, 5.4,
        5.9, 6.9, 7.3, 7.5, 8.4, 9.7, 9.9, 10.4]                       # |x| of the columns: dense over the beak and root, the first nine follow the canopy's edge
INNER = 0.95                                                                # columns at or inside this bend round the canopy cut
F_CANOPY = [(M.NOSE - M.CANOPY_FORE) / 15.6, (M.NOSE - M.CANOPY_BOW) / 15.6, (M.NOSE - M.CANOPY_CUT[0]) / 15.6]
F_CUT = (M.NOSE - M.CUT) / 15.6                                             # the row on the bays' bulkhead
F_HINGE = (M.NOSE - M.RAMP_HINGE[2]) / 15.6                                 # the row on the ramp's hinge
ROWS = sorted(set([0.0, 0.003, 0.009, 0.018, 0.03, 0.045, 0.063, 0.085, F_CANOPY[0], 0.15, F_CANOPY[1], 0.25,
                   F_CANOPY[2], 0.39, 0.45, 0.51, 0.58, 0.65, 0.72, 0.8, 0.86,
                   0.91, F_CUT, F_HINGE, 0.988, 1.0]))
J_FORE, J_BOW, J_BACK = (ROWS.index(f) for f in F_CANOPY)
J_CUT, J_HINGE = ROWS.index(F_CUT), ROWS.index(F_HINGE)


def _width(z):
    """Where the outermost inner column stands at z: on the canopy's edge over the cut."""
    if z <= M.CANOPY_BOW:
        return M.CANOPY_HALF
    if z <= M.CANOPY_FORE:
        return M.mix(M.CANOPY_HALF, M.CANOPY_FRONT, (z - M.CANOPY_BOW) / (M.CANOPY_FORE - M.CANOPY_BOW))
    return M.mix(M.CANOPY_FRONT, M.CANOPY_HALF, M.smooth(M.CANOPY_FORE, 7.7, z))


def _remap(f, u):
    """The chord fraction row f stands at in the column at |x| = u: rows bent to meet the canopy's
    edges, the bays' bulkhead and the ramp's hinge exactly, straight again further out."""
    def natural(g):
        return M.le(u) - g * M.chord(u)
    near = M.smooth(1.0, 2.55, u)
    anchors = [(0.0, 0.0)]
    for fc, z in zip(F_CANOPY, (M.CANOPY_FORE, M.CANOPY_BOW, M.CANOPY_CUT[0])):
        anchors.append((fc, M.mix(z, natural(fc), near)))
    anchors.append((F_CUT, M.mix(M.CUT, natural(F_CUT), M.smooth(3.75, 5.2, u))))
    anchors.append((F_HINGE, M.mix(M.RAMP_HINGE[2], natural(F_HINGE), M.smooth(1.15, 2.55, u))))
    anchors = [(0.0, 0.0)] + [(a, (M.le(u) - z) / M.chord(u)) for a, z in anchors[1:]]
    anchors.append((1.0, 1.0))
    for (a0, g0), (a1, g1) in zip(anchors, anchors[1:]):
        if a0 <= f <= a1:
            return M.mix(g0, g1, (f - a0) / (a1 - a0))
    return f


def _point(c, f):
    """(x, z) of column base c (signed) and row fraction f."""
    s = 1.0 if c >= 0 else -1.0
    a = abs(c)
    x = a
    for _ in range(8):
        z = M.le(x) - _remap(f, x) * M.chord(x)
        if a > INNER + 1e-9:
            break
        x = a * _width(z) / INNER
    return s * x, z


def _face(bm, verts, out):
    """A face on verts, turned to look along out."""
    f = bm.faces.new(verts)
    f.normal_update()
    if f.normal.dot(Vector(out)) < 0:
        f.normal_flip()
    return f


def _band(bm, pts, offs, out):
    """A strip from the points pts to pts + offs (one offset each), each quad facing out(mid)."""
    a = [bm.verts.new(p) for p in pts]
    b = [bm.verts.new(Vector(p) + Vector(o)) for p, o in zip(pts, offs)]
    for i in range(len(pts) - 1):
        quad = [a[i], a[i + 1], b[i + 1], b[i]]
        mid = sum((v.co for v in quad), Vector()) / 4
        _face(bm, quad, out(mid))


def _crown(x, z, t):
    """The beak's spine rounded: today's top_y comes to a ridge along x = 0 ahead of the canopy, a
    crease the light broke on; inside |x| < 0.18 it is replaced by a parabola meeting it in height
    and slope, fading in from the canopy's front and out again before the nose's tip."""
    w = 0.18
    u = abs(x)
    k = M.smooth(M.CANOPY_FORE, 6.9, z) * (1 - M.smooth(M.le(w) - 0.4, M.le(w) - 0.05, z))
    if k <= 0 or u >= w:
        return t
    yw = M.top_y(w, z)
    s = (M.top_y(w + 0.01, z) - yw) / 0.01
    b = s / (2 * w)
    return M.mix(t, yw - b * w * w + b * u * u, k)


def _at(x, z, j, under):
    """The skin's point at grid row j: on the leading edge the top and the belly meet exactly at
    yle (or stand apart by the intake's gape), at the knife trailing edge they meet halfway."""
    if j == 0:
        return (x, M.yle(x) + (-1 if under else 1) * M.gape(x), M.le(x))
    t, b = _crown(x, z, M.top_y(x, z)), M.bottom_y(x, z)
    if j == len(ROWS) - 1 and t - b < 0.004:
        t = b = (t + b) / 2
    return (x, b if under else t, z)


def _skins():
    cols = [-c for c in reversed(COLS[1:])] + COLS
    grid = [[_point(c, f) for f in ROWS] for c in cols]
    back, belly = bmesh.new(), bmesh.new()
    top = [[back.verts.new(_at(x, z, j, False)) for j, (x, z) in enumerate(col)] for col in grid]
    bot = [[belly.verts.new(_at(x, z, j, True)) for j, (x, z) in enumerate(col)] for col in grid]

    def gone_top(c0, c1, j):
        inner = abs(c0) <= INNER + 1e-9 and abs(c1) <= INNER + 1e-9
        bay = min(abs(c0), abs(c1)) >= M.BAY_X[0] - 1e-9 and max(abs(c0), abs(c1)) <= M.BAY_X[1] + 1e-9 and c0 * c1 > 0
        return (inner and J_FORE <= j < J_BACK) or (bay and j >= J_CUT)

    def gone_bot(c0, c1, j):
        bay = min(abs(c0), abs(c1)) >= M.BAY_X[0] - 1e-9 and max(abs(c0), abs(c1)) <= M.BAY_X[1] + 1e-9 and c0 * c1 > 0
        ramp = abs(c0) <= M.RAMP_HALF + 1e-9 and abs(c1) <= M.RAMP_HALF + 1e-9
        return (bay and j >= J_CUT) or (ramp and j >= J_HINGE)

    for i in range(len(cols) - 1):
        for j in range(len(ROWS) - 1):
            if not gone_top(cols[i], cols[i + 1], j):
                back.faces.new([top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]])
            if not gone_bot(cols[i], cols[i + 1], j):
                belly.faces.new([bot[i][j], bot[i][j + 1], bot[i + 1][j + 1], bot[i + 1][j]])
    for bm in (back, belly):
        loose = [v for v in bm.verts if not v.link_faces]
        bmesh.ops.delete(bm, geom=loose, context='VERTS')
    return cols, grid, back, belly


def _walls(cols, grid):
    """The rims round the openings in 'plate'; the tail's blunt walls, the tip caps and the walls'
    fastener rows in 'hull', the back's own slate, so the walls read as closed fairings."""
    walls_fit = []
    rims, caps, walls = bmesh.new(), bmesh.new(), bmesh.new()
    ci = {round(c, 4): i for i, c in enumerate(cols)}
    T = lambda i, j: Vector(_at(grid[i][j][0], grid[i][j][1], j, False))
    B = lambda i, j: Vector(_at(grid[i][j][0], grid[i][j][1], j, True))
    nT = lambda p: Vector(M.normal_at(p.x, p.z, False))
    nB = lambda p: Vector(M.normal_at(p.x, p.z, True))
    last = len(ROWS) - 1
    # the canopy cut: its edge loop, a band down into the hump facing the cut's middle
    i0, i1 = ci[-INNER], ci[INNER]
    loop = [T(i, J_BACK) for i in range(i0, i1 + 1)] + [T(i1, j) for j in range(J_BACK - 1, J_FORE - 1, -1)]
    loop += [T(i, J_FORE) for i in range(i1 - 1, i0 - 1, -1)] + [T(i0, j) for j in range(J_FORE + 1, J_BACK + 1)]
    mid = Vector((0.0, 3.8, (M.CANOPY_CUT[0] + M.CANOPY_FORE) / 2))
    _band(rims, loop, [-nT(p) * RIM for p in loop], lambda m: Vector((mid.x - m.x, 0.0, mid.z - m.z)))
    for s in (1, -1):
        # the intake slot: a band in from each lip, facing forward
        ia, ib = ci[s * M.INTAKE_X[0]], ci[s * M.INTAKE_X[1]]
        rng = range(min(ia, ib), max(ia, ib) + 1)
        up = [T(i, 0) for i in rng]
        dn = [B(i, 0) for i in rng]
        _band(rims, up, [Vector((0, -RIM, -RIM * 0.5)) for _ in up], lambda m: Vector((0, -0.3, 1)))
        _band(rims, dn, [Vector((0, RIM, -RIM * 0.5)) for _ in dn], lambda m: Vector((0, 0.3, 1)))
        # the bays' bulkhead at CUT: a band down from the top's edge and up from the belly's, facing aft
        ia, ib = ci[s * M.BAY_X[0]], ci[s * M.BAY_X[1]]
        rng = range(min(ia, ib), max(ia, ib) + 1)
        up = [T(i, J_CUT) for i in rng]
        dn = [B(i, J_CUT) for i in rng]
        _band(rims, up, [-nT(p) * RIM for p in up], lambda m: Vector((0, 0, -1)))
        _band(rims, dn, [-nB(p) * RIM for p in dn], lambda m: Vector((0, 0, -1)))
        # the walls of the bays at |x| 1.15 (facing outboard) and 3.75 (facing inboard), CUT to the trailing edge
        for xb, face in ((M.BAY_X[0], s), (M.BAY_X[1], -s)):
            i = ci[s * xb]
            for j in range(J_CUT, last):
                q = [walls.verts.new(T(i, j)), walls.verts.new(T(i, j + 1)), walls.verts.new(B(i, j + 1)), walls.verts.new(B(i, j))]
                _face(walls, q, (face, 0, 0))
            wx = s * xb                                                     # a row of fasteners along the wall's middle
            z = M.CUT - 0.08
            while z > M.te(xb) + 0.06:
                t, b = M.top_y(wx, z), M.bottom_y(wx, z)
                if t - b > 0.07:
                    nut = kit.cylinder(0.009, 0.006, segments=6, bevel=0.0)
                    shipkit.aim(nut, '+z')
                    walls_fit.append(shipkit.place(nut, Vector((wx + face * 0.0025, (t + b) / 2, z)), Vector((face, 0, 0))))
                z -= 0.16
        # the tail's upright strip beside the ramp, 1.1 to 1.15
        ia, ib = ci[s * M.RAMP_HALF], ci[s * M.BAY_X[0]]
        q = [walls.verts.new(T(ia, last)), walls.verts.new(T(ib, last)), walls.verts.new(B(ib, last)), walls.verts.new(B(ia, last))]
        _face(walls, q, (0, 0, -1))
        # the blunt trailing edge outboard of the bays, while it still has a thickness
        i = ci[s * M.BAY_X[1]]
        while True:
            k = i + s
            a, b = T(i, last), B(i, last)
            c, d = T(k, last), B(k, last)
            if (a - b).length < 0.002:
                break
            if (c - d).length < 0.002:
                _face(walls, [walls.verts.new(a), walls.verts.new(c), walls.verts.new(b)], (0, 0, -1))
                break
            _face(walls, [walls.verts.new(a), walls.verts.new(c), walls.verts.new(d), walls.verts.new(b)], (0, 0, -1))
            i = k
        # the ramp's opening: a band up from the belly's edge, and down from the tail's top edge
        ih = ci[s * M.RAMP_HALF]
        side = [B(ih, j) for j in range(J_HINGE, last + 1)]
        _band(rims, side, [-nB(p) * RIM for p in side], lambda m: Vector((-s, 0, 0)))
        # the tip's end, closed (inside the tip pod)
        it = ci[s * M.TIP]
        ring = [T(it, j) for j in range(last + 1)] + [B(it, j) for j in range(last - 1, 0, -1)]
        _face(caps, [caps.verts.new(p) for p in ring], (s, 0, 0))
    ia, ib = ci[-M.RAMP_HALF], ci[M.RAMP_HALF]
    fore = [B(i, J_HINGE) for i in range(ia, ib + 1)]
    _band(rims, fore, [-nB(p) * RIM for p in fore], lambda m: Vector((0, 0, -1)))
    aft = [T(i, last) for i in range(ia, ib + 1)]
    _band(rims, aft, [Vector((0, -RIM, RIM)) for _ in aft], lambda m: Vector((0, -0.4, -1)))
    return rims, caps, walls, kit.join(*walls_fit)


def _ribbon(line, under, width=0.008, lift=0.004, step=0.35, keep=None):
    """A hairline seam along a planform polyline [(x, z), ...] on the skin: a thin strip lift proud,
    cut into pieces wherever keep(x, z) says no."""
    f = M.bottom_y if under else M.top_y
    pts = []
    for (x0, z0), (x1, z1) in zip(line, line[1:]):
        n = max(1, math.ceil(math.hypot(x1 - x0, z1 - z0) / step))
        pts += [(M.mix(x0, x1, k / n), M.mix(z0, z1, k / n)) for k in range(n)]
    pts.append(line[-1])
    bm = bmesh.new()
    runs, run = [], []
    for x, z in pts:
        if keep is None or keep(x, z):
            run.append((x, z))
        elif run:
            runs.append(run)
            run = []
    if run:
        runs.append(run)
    for run in runs:
        if len(run) < 2:
            continue
        ps = [Vector((x, f(x, z), z)) for x, z in run]
        ns = [Vector(M.normal_at(x, z, under)) for x, z in run]
        left, right = [], []
        for k, (p, n) in enumerate(zip(ps, ns)):
            t = (ps[min(k + 1, len(ps) - 1)] - ps[max(k - 1, 0)]).normalized()
            side = n.cross(t).normalized() * (width / 2)
            left.append(bm.verts.new(p + n * lift + side))
            right.append(bm.verts.new(p + n * lift - side))
        for k in range(len(ps) - 1):
            _face(bm, [left[k], left[k + 1], right[k + 1], right[k]], ns[k])
    return bm


def _open(x, z, under):
    """Whether (x, z) is on skin that is there (not in a cut) and clear of the edges."""
    u = abs(x)
    if z > M.le(u) - 0.02 or z < M.te(u) + 0.02:
        return False
    if M.BAY_X[0] - 0.01 <= u <= M.BAY_X[1] + 0.01 and z < M.CUT + 0.02:
        return False
    if not under and M.CANOPY_CUT[0] - 0.03 <= z <= M.CANOPY_FORE + 0.03 and u <= _width(z) + 0.03:
        return False
    if under and u <= M.RAMP_HALF + 0.02 and z < M.RAMP_HINGE[2] + 0.02:
        return False
    return True


def _spanwise(x0, x1, back, tail=False, n=16):
    return [(M.mix(x0, x1, i / n), (M.te(abs(M.mix(x0, x1, i / n))) + back) if tail else (M.le(abs(M.mix(x0, x1, i / n))) - back)) for i in range(n + 1)]


def _seams():
    """The elevons' gaps as hairlines on both faces. Every other panel line (the leading edge's skin
    line, the spars, the ribs, the centre body's and the nose's seams) the page already draws in
    paintBack and paintBelly; a modelled seam beside a drawn one read as two lines, so none is laid."""
    gaps_t, gaps_u = [], []
    for s in (-1, 1):
        for a, b in M.ELEVONS:
            line = [(s * a, M.te(a) + 0.01)] + _spanwise(s * a, s * b, 0.9, True, 6) + [(s * b, M.te(b) + 0.01)]
            keep = lambda x, z: z > M.te(abs(x)) + 0.005
            gaps_t.append(_ribbon(line, False, width=0.014, lift=0.0025, step=0.15, keep=keep))
            gaps_u.append(_ribbon(line, True, width=0.014, lift=0.0025, step=0.15, keep=keep))
    return kit.join(*gaps_t), kit.join(*gaps_u)


def _aerofoil(t, n=6):
    """A symmetric section of thickness t (of chord): (fraction along, half thickness) from the
    leading edge round the upper face to the trailing edge and back under: 2 n points."""
    xs = [(1 - math.cos(math.pi * k / n)) / 2 for k in range(n + 1)]
    half = lambda x: 5 * t * (0.2969 * math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4)
    upper = [(x, half(x)) for x in xs]
    lower = [(x, -half(x)) for x in reversed(xs[1:-1])]
    return upper + lower


def _blade(secs, base, up, across, n=6):
    """A tapered aerofoil blade through the sections secs [((z_le, z_te, thick), h), ...] along up
    from base, its thickness along across: {'face', 'edge'} (the front fifth of its chord)."""
    face, edge = bmesh.new(), bmesh.new()
    rings = []
    for (zl, zt, th), h in secs:
        c = zl - zt
        sec = _aerofoil(th / c, n)
        rings.append([(Vector(base) + Vector(up) * h + Vector(across) * (y * c) + Vector((0, 0, zl - x * c)), x) for x, y in sec])
    vf = [[face.verts.new(p) for p, _ in r] for r in rings]
    ve = [[edge.verts.new(p) for p, _ in r] for r in rings]
    m = len(rings[0])
    for r in range(len(rings) - 1):
        for k in range(m):
            k1 = (k + 1) % m
            front = rings[r][k][1] < 0.2 and rings[r][k1][1] < 0.2
            bm, vs = (edge, ve) if front else (face, vf)
            q = [vs[r][k], vs[r][k1], vs[r + 1][k1], vs[r + 1][k]]
            mid = sum((v.co for v in q), Vector()) / 4
            axis_pt = Vector(base) + Vector((0, 0, mid.z))
            _face(bm, q, mid - axis_pt - Vector(up) * (mid - axis_pt).dot(Vector(up)))
    for r, h in ((vf[0], -1), (vf[-1], 1)):
        _face(face, list(r), Vector(up) * h)
    return {'face': face, 'edge': edge}


def _fin_line(root, tip, base, up, across, f, h0, h1, width=0.008):
    """A hairline on both faces of a blade (root and tip as (z_le, z_te, thick), each at its h) at
    chord fraction f, from height h0 to h1: the rudder's hinge line."""
    bm = bmesh.new()
    (r, hr), (t, ht) = root, tip
    for side in (1, -1):
        rows = []
        for h in (h0, (h0 + h1) / 2, h1):
            k = (h - hr) / (ht - hr)
            zl, zt, th = (M.mix(a, b, k) for a, b in zip(r, t))
            c = zl - zt
            half = 5 * (th / c) * (0.2969 * math.sqrt(f) - 0.126 * f - 0.3516 * f * f + 0.2843 * f ** 3 - 0.1036 * f ** 4) * c
            p = Vector(base) + Vector(up) * h + Vector(across) * (side * (half + 0.0015)) + Vector((0, 0, zl - f * c))
            rows.append([bm.verts.new(p + Vector((0, 0, width / 2))), bm.verts.new(p - Vector((0, 0, width / 2)))])
        for a, b in zip(rows, rows[1:]):
            _face(bm, [a[0], a[1], b[1], b[0]], Vector(across) * side)
    return bm


def _pod(r, z0, z1, at_x, at_y, segments=24, ts=(0.03, 0.08, 0.16, 0.28, 0.45, 0.62, 0.76, 0.86, 0.93, 0.975)):
    """The tip pod: a pointed body of revolution along z from z0 (aft) to z1 (fore)."""
    L = z1 - z0
    prof = [(0.0, 0.0)]
    for t in ts:
        aft = M.smooth(0.0, 0.3, t)
        fore = math.sqrt(max(0.0, 1 - ((t - 0.72) / 0.28) ** 2)) if t > 0.72 else 1.0
        prof.append((r * aft ** 0.6 * fore, t * L))
    prof.append((0.0, L))
    bm = kit.lathe(prof, segments=segments)
    shipkit.aim(bm, '+z')
    kit.move(bm, at_x, at_y, z0)
    return bm


def _lamp(at, normal, paint_lit):
    """A tip lamp: a domed lens in a chrome bezel held by four screws, facing normal."""
    bezel = kit.lathe([(0.03, -0.006), (0.05, -0.006), (0.05, 0.006), (0.042, 0.012), (0.03, 0.008)], segments=20, closed=True)
    lens = kit.ball(0.034, segments=16, rings=6, squash=(1.0, 0.45, 1.0))
    screws = [kit.cylinder(0.0035, 0.006, at=(0.046 * math.cos(a), 0.008, 0.046 * math.sin(a)), segments=6, bevel=0.001)
              for a in (0.785, 2.356, 3.927, 5.498)]
    parts = {'chrome': kit.join(bezel, *screws), paint_lit: lens}
    for bm in parts.values():
        shipkit.aim(bm, '+z')
    return shipkit.place_all(parts, at, normal)


def build(stand):
    cols, grid, back, belly = _skins()
    stand.add('body', 'back', back, smooth=65)
    stand.add('body', 'belly', belly, smooth=65)
    rims, caps, walls, nuts = _walls(cols, grid)
    stand.add('body', 'plate', rims, smooth=30)
    stand.add('body', 'hull', caps, smooth=30)
    stand.add('body', 'hull', walls, smooth=30)
    stand.add('body', 'plate', nuts, smooth=40)
    seams_t, seams_u = _seams()
    stand.add('body', 'seam', seams_t, smooth=80)
    stand.add('body', 'seam_under', seams_u, smooth=80)

    cant = M.FIN['cant']
    for s, lamp in ((1, 'lamp_port'), (-1, 'lamp_starboard')):
        py = M.yle(M.TIP) + 0.01
        pod = _pod(TIP_R, M.TIP_FAIRING['z'][0], M.TIP_FAIRING['z'][1], s * M.TIP, py)
        for v in pod.verts:                                                 # its outboard half oval: the span stays as berthed
            if s * (v.co.x - s * M.TIP) > 0:
                v.co.x = s * M.TIP + (v.co.x - s * M.TIP) * POD_OUT
        stand.add('body', 'hull', pod, smooth=60)
        up = (-s * math.sin(cant), math.cos(cant), 0.0)
        across = (math.cos(cant), s * math.sin(cant), 0.0)
        base = (s * M.TIP + up[0] * 0.06, py + up[1] * 0.06, 0.0)          # sunk half the pod's radius
        root = (M.FIN['root'][0], M.FIN['root'][1], M.FIN['thick'][0])
        tip = (M.FIN['tip'][0], M.FIN['tip'][1], M.FIN['thick'][1])
        fillet = (root[0] + 0.12, root[1] - 0.04, 0.2)                     # the root flared into the pod
        up = tuple(u * M.FIN['tall'] for u in up)                          # heights below are fractions of the fin's height
        fin = _blade([(fillet, 0.0), (root, 0.1), (tip, 1.0)], base, up, across, n=7)
        stand.add('body', 'seam', _fin_line((root, 0.1), (tip, 1.0), base, up, across, 0.72, 0.44, 0.96), smooth=80)   # the rudder's hinge, above MT-18
        zt = M.FIN['tip'][1]                                                # static wicks: the fin's tip and the outer elevon
        tp = Vector(base) + Vector(up) * 0.97
        wicks = [kit.cylinder(0.004, 0.14, at=(tp.x, tp.y, zt - 0.06), axis='z', segments=6, bevel=0.001)]
        for wx in (8.9, 9.6):
            wz = M.te(wx)
            wicks.append(kit.cylinder(0.004, 0.14, at=(s * wx, (M.top_y(s * wx, wz + 0.02) + M.bottom_y(s * wx, wz + 0.02)) / 2, wz - 0.05), axis='z', segments=6, bevel=0.001))
        stand.add('body', 'dark', kit.join(*wicks), smooth=40)
        stand.add('body', 'hull', fin['face'], smooth=50)
        stand.add('body', 'accent', fin['edge'], smooth=50)
        lx, ly, lz = M.TIP_LAMPS['port' if s > 0 else 'starboard']
        n = Vector((s * 0.85, 0.2, 0.5)).normalized()
        at = Vector((s * M.TIP, py, lz)) + n * (TIP_R - 0.006)
        at.x = s * M.TIP + (at.x - s * M.TIP) * POD_OUT - s * 0.012       # on the oval's flank, its bezel inside the span
        for paint, bm in _lamp(at, n, lamp).items():
            stand.add('body', paint, bm, smooth=40)
        for a, b in M.ELEVONS:                                              # hinge fairings under each elevon
            for x in (a + (b - a) * 0.3, a + (b - a) * 0.75):
                z = M.te(x) + 0.9
                p = _pod(0.022, z - 0.34, z + 0.12, s * x, 0.0, segments=8, ts=(0.12, 0.4, 0.75, 0.92))
                y = M.bottom_y(x, z - 0.1) + 0.012
                kit.move(p, 0, y, 0)
                stand.add('body', 'plate', p, smooth=60)
                q = _pod(0.016, z - 0.26, z + 0.08, s * x, 0.0, segments=8, ts=(0.12, 0.4, 0.75, 0.92))
                kit.move(q, 0, M.top_y(x, z - 0.08) - 0.008, 0)                # and a lower one over it, on the back
                stand.add('body', 'plate', q, smooth=60)
        for dx in (2.85, 3.85):                                             # auxiliary intake doors behind the intake, standing proud
            dz = M.le(dx) - 1.2
            p = Vector((s * dx, M.top_y(s * dx, dz), dz))
            nn = Vector(M.normal_at(s * dx, dz))
            door = kit.box(0.30, 0.22, 0.03, bevel=0.008, segments=1)
            stand.add('body', 'plate', shipkit.place(door, p, nn, up=(0, 0, 1)), smooth=40)
        sx, sz = M.STATIC_PORTS                                             # static ports: chrome discs flush on the nose
        p = Vector((s * sx, M.top_y(s * sx, sz), sz))
        nn = Vector(M.normal_at(s * sx, sz))
        disc = kit.cylinder(0.028, 0.006, segments=12, bevel=0.0015)
        shipkit.aim(disc, '+z')
        stand.add('body', 'chrome', shipkit.place(disc, p + nn * 0.0005, nn), smooth=40)

    for bx, by, bz in M.BEACONS:                                            # red beacons on the spine
        y = M.top_y(bx, bz)
        stand.add('body', 'chrome', kit.cylinder(0.075, 0.05, at=(bx, y + 0.005, bz), segments=16, bevel=0.008), smooth=40)
        stand.add('body', 'lamp_port', kit.ball(0.055, at=(bx, y + 0.03, bz), segments=16, rings=6, squash=(1, 0.9, 1)), smooth=60)

    z0, z1 = M.BLADE['z']                                                   # the blade antenna on its boss
    zb = (z0 + z1) / 2
    yb = M.top_y(0, zb)
    boss = kit.cylinder(1.0, 0.04, at=(0, yb, zb), segments=16, bevel=0.01)
    kit.scale(boss, 0.06, 1.0, 0.36, about=(0, yb, zb))
    stand.add('body', 'hull', boss, smooth=40)
    bl = _blade([((z1 + 0.02, z0 + 0.03, 0.026), 0.0), ((z1 - 0.25, z0 - 0.02, 0.012), M.BLADE['tall'])], (0, yb, 0), (0, 1, 0), (1, 0, 0), n=5)
    stand.add('body', 'hull', kit.join(bl['face'], bl['edge']), smooth=40)

    hx, hz, size = M.FUEL_HATCH                                             # the fuel hatch, sunk nearly flush
    p = Vector((hx, M.top_y(hx, hz), hz))
    nn = Vector(M.normal_at(hx, hz))
    h = shipkit.hatch(size, size * 0.7, rim=0.03, depth=0.008, latches=2)
    shipkit.place_all(h, p - nn * 0.003, nn, up=(0, 0, 1))
    for role, paint in (('frame', 'plate'), ('door', 'hull'), ('hardware', 'chrome')):
        stand.add('body', paint, h[role], smooth=30)
