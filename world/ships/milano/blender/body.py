# The Milano's fuselage, modelled for the Blender hull: the long arrow-shaped body from the
# pointed nose (z 12.0) to the raked stern (z -5.4, raking aft up to 0.27), one smooth skin lofted
# through measures.section(z) and rounded across it (a centripetal spline through its nine points),
# painted band by band as measures.BANDS and BAND_NOTES say: separate sheets per paint sharing
# their edge points, so no gap and no overlap. The marking's navy panel is painted into the port
# skin itself (its fore and aft rings lean, so its ends are slanted); the disc, the chevrons and the
# glyph stand on it. The belly, the skids and the prow's after underside are machinery grey (plant).
# On it: hairline seams (shipkit.seamed) with fasteners in the seams' own darker paint, the
# three slot vents each side behind the canopy (a gold lip round a well), two pistons on each nose cheek, the marking on the port
# flank, the shoulder fairing over each wing hinge, the skids under the belly with the after legs'
# socket collars, the flat belly with the hatch's hole cut through it, the stern face with its
# window of triangles, and a rolled coaming along the canopy's sill.
#
# Frame: metres, +z the nose, +y up, the hangar deck y = 0, +x port. Everything is on node 'body'.
#
# For the page:
# - The canopy's hole: open inside the sill from z 3.8 to 10.75 (sill = section(z) point 0); the
#   canopy part fills it.
# - The belly hatch's hole: radius 0.558 round (-1.25, 1.85, 6.6), open; the belly flat at y 1.85
#   within 0.85 m of its middle (the page's collar and ladder sit there).
# - The pods' pylon landings, port (2.95, 4.37, 1.26) and (4.11, 4.03, -5.18), mirrored: plain skin.
# - The forward gear fairings' landing on each cheek, x 1.72..2.66, y 0.93..2.82, z 8.66..9.82:
#   plain skin.
# - The after legs' sockets: collars round (+-2.55, keel of the skid, -2.2), facing down.
import math
import bmesh
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
import kit
import shipkit
import measures as M

TAU = math.tau
SUBS = [3, 3, 1, 2, 3, 2, 3, 2]                             # samples per band of section(z), top down
US = 0.1                                                    # seamed()'s u is t * US, so its turn never lands inside


def _cr(p0, p1, p2, p3, s):
    """Centripetal Catmull-Rom between p1 and p2 at s in 0..1 (no loops at the thin pinstripe)."""
    def knot(a, b):
        return max(1e-5, ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** 0.25)
    t0 = 0.0
    t1 = t0 + knot(p0, p1)
    t2 = t1 + knot(p1, p2)
    t3 = t2 + knot(p2, p3)
    t = t1 + (t2 - t1) * s
    def lerp(a, b, ta, tb):
        k = (t - ta) / (tb - ta)
        return (a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)
    a1, a2, a3 = lerp(p0, p1, t0, t1), lerp(p1, p2, t1, t2), lerp(p2, p3, t2, t3)
    b1, b2 = lerp(a1, a2, t0, t2), lerp(a2, a3, t1, t3)
    return lerp(b1, b2, t1, t2)


_cache = {}


def _sec(z):
    key = round(z, 6)
    if key not in _cache:
        pts = M.section(z)
        glazed = M.GLASS_AFT <= z <= M.GLASS_FORE
        before = (pts[0][0] * 2 - pts[1][0], pts[1][1]) if glazed else (-pts[1][0], pts[1][1])
        after = (2 * pts[8][0] - pts[7][0], 2 * pts[8][1] - pts[7][1])
        _cache[key] = [before] + pts + [after]
    return _cache[key]


def flank(t, z):
    """The port skin at t (0 spine or sill, 8 chine) and z: (x, y)."""
    if z >= M.NOSE[2] - 1e-6:
        return (0.0, M.NOSE[1])
    p = _sec(z)
    i = min(7, max(0, int(t)))
    return _cr(p[i], p[i + 1], p[i + 2], p[i + 3], t - i)


def surface(u, v, off=0.0):
    """The port flank for seamed() and kit.shell(): u is t * US, v is z, off along the normal."""
    t, z = u / US, v
    x, y = flank(t, z)
    p = Vector((x, y, z))
    if off == 0.0:
        return p
    dt, dz = 1e-3, 1e-3
    a = Vector((*flank(min(8.0, t + dt), z), z)) - Vector((*flank(max(0.0, t - dt), z), z))
    b = Vector((*flank(t, z + dz), z + dz)) - Vector((*flank(t, z - dz), z - dz))
    n = b.cross(a)
    if n.length < 1e-9:
        n = Vector((x, y - 3.0, 0.0))
    return p + n.normalized() * off


def keel_y(z):
    return M.row_at(M.KEEL, z)[1] if z > M.QUARTERS_END else M.row_at(M.BODY, z)[3]


def belly(f, z, side):
    """The underside from the chine (f 0) in to the centre line (f 1), on side 1 port or -1."""
    cx, cy = flank(8.0, z)
    k = keel_y(z)
    ease = 1.0 - (1.0 - f) ** (0.9 if side < 0 else 1.1)  # the boarding lane's side keeps up longer
    return (side * cx * (1.0 - f), cy + (k - cy) * ease, z)


def mix(a, b, t):
    return a + (b - a) * t


def _rings():
    marks = [-5.4, -4.6, -3.2, 0.7, 3.5, 3.8, 4.4, 5.4, 8.4, 8.8, 9.9, 10.67, 10.75, 10.95, 12.0]
    zs, z = [], -5.4
    while z < 12.0 - 1e-6:
        zs.append(z)
        z += 0.2 if z < -4.6 or z > 10.0 else 0.3 if z > 8.4 else 0.55
    zs = sorted(set([round(v, 4) for v in zs + marks]))
    out = []
    for v in zs:
        if out and v - out[-1] < 0.08 and v not in marks:
            continue
        out.append(v)
    clean = []
    for v in out:
        if clean and v - clean[-1] < 0.06 and v in marks and clean[-1] not in marks:
            clean[-1] = v
        else:
            clean.append(v)
    i = clean.index(3.8)
    clean.insert(i, 3.795)                                  # the canopy's aft end: the top jumps to the sill
    return clean


ZS = _rings()
TS = [k + s / n for k, n in enumerate(SUBS) for s in range(n)] + [8.0]


def flank_paint(k, z):
    """The paint of band k of section(z) between rings, z the middle of the cell."""
    if k == 0 and 5.4 <= z <= 8.8:
        return 'gold_shade'
    if k == 1 and 5.4 <= z <= 8.8:
        return 'slate'
    if k == 1 and -3.2 <= z <= 0.7:
        return 'gold_shade'
    if k == 1 and z < -3.2:
        return 'slate'
    if 4 <= k <= 6 and z > 10.67:
        return 'gold_shade'
    if k == 7 and z > 9.9:
        return 'gold_shade'
    return M.BANDS[k]


class Sheets:
    """Faces sorted into one bmesh per paint, each with its own copies of the shared points."""
    def __init__(self):
        self.bms, self.verts = {}, {}

    def face(self, paint, points):
        bm = self.bms.setdefault(paint, bmesh.new())
        vs = self.verts.setdefault(paint, {})
        corners = []
        for p in points:
            key = (round(p[0], 6), round(p[1], 6), round(p[2], 6))
            if key not in vs:
                vs[key] = bm.verts.new(p)
            if vs[key] not in corners:
                corners.append(vs[key])
        if len(corners) >= 3:
            try:
                bm.faces.new(corners)
            except ValueError:
                pass


NAVY_T = (4.0 + 2.0 / 3.0, 7.5)                            # the marking's panel between these sample lines of t
NAVY_Z = (6.4, 8.4)                                         # and these rings, port only
NAVY_SLANT = 0.16                                           # its fore and aft edges lean forward this far at the foot


def _warp(t, z, side):
    """The ring's z at t: the port rings bounding the navy panel lean, so its ends are slanted."""
    if side > 0 and NAVY_T[0] - 1e-6 <= t <= NAVY_T[1] + 1e-6 and any(abs(z - e) < 1e-6 for e in NAVY_Z):
        return z + NAVY_SLANT * ((t - NAVY_T[0]) / (NAVY_T[1] - NAVY_T[0]) - 0.5) * 2.0
    return z


def _navy(side, ta, tb, zm):
    return side > 0 and ta >= NAVY_T[0] - 1e-6 and tb <= NAVY_T[1] + 1e-6 and NAVY_Z[0] < zm < NAVY_Z[1]


def _skin(sheets, vents):
    rim = []
    for side in (1, -1):
        grid = []
        for i, z in enumerate(ZS):
            row = []
            for t in TS:
                zw = _warp(t, z, side)
                x, y = flank(t, zw)
                row.append((side * x, y, zw if i else M.STERN - M.stern_rake(x, y)))
            grid.append(row)
        for i in range(len(ZS) - 1):
            zm = (ZS[i] + ZS[i + 1]) / 2
            for j in range(len(TS) - 1):
                k = int(TS[j] + 1e-6)
                if vents(TS[j], zm):
                    continue
                q = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]]
                paint = 'navy' if _navy(side, TS[j], TS[j + 1], zm) else flank_paint(k, zm)
                sheets.face(paint, q if side > 0 else q[::-1])
        rim.append(grid)
    # the hole's forward tip: the sills at GLASS_FORE meet the spine one ring ahead, a triangle no cell covers
    i = ZS.index(M.GLASS_FORE)
    a, b = rim[0][i][0], rim[1][i][0]
    c = rim[0][i + 1][0]
    sheets.face(flank_paint(0, (ZS[i] + ZS[i + 1]) / 2), [a, b, c])
    # the belly fore and aft of the flat slab, and the prow underside
    F = [0.0, 0.34, 0.67, 1.0]
    for side in (1, -1):
        for i in range(len(ZS) - 1):
            za, zb = ZS[i], ZS[i + 1]
            if za >= M.STERN_WALL - 1e-6 and zb <= M.QUARTERS_END + 1e-6:
                continue
            zm = (za + zb) / 2
            for j in range(len(F) - 1):
                fm = (F[j] + F[j + 1]) / 2
                paint = 'plant'
                if zm > M.QUARTERS_END:
                    paint = 'gold' if zm > 10.95 or fm > 0.7 else 'gold_shade' if fm > 0.35 else 'slate'
                q = [_raked(belly(F[j], za, side), i), belly(F[j], zb, side), belly(F[j + 1], zb, side), _raked(belly(F[j + 1], za, side), i)]
                sheets.face(paint, q if side > 0 else q[::-1])
    return rim


def _raked(p, i):
    return (p[0], p[1], M.STERN - M.stern_rake(p[0], p[1])) if i == 0 else p


def _slab_belly():
    """The flat belly from STERN_WALL to QUARTERS_END as a 3 cm slab, the hatch's hole cut through."""
    rows = [r[0] for r in M.BODY if M.STERN_WALL <= r[0] <= M.QUARTERS_END]
    F = [-1.0, -0.6, -0.2, 0.2, 0.6, 1.0]
    bm = bmesh.new()
    lo = [[bm.verts.new((f * flank(8.0, z)[0], M.BELLY, z)) for f in F] for z in rows]
    hi = [[bm.verts.new((f * (flank(8.0, z)[0] - 0.02), M.BELLY + 0.03, z)) for f in F] for z in rows]
    n, m = len(rows), len(F)
    for i in range(n - 1):
        for j in range(m - 1):
            bm.faces.new((lo[i][j], lo[i][j + 1], lo[i + 1][j + 1], lo[i + 1][j]))
            bm.faces.new((hi[i][j], hi[i + 1][j], hi[i + 1][j + 1], hi[i][j + 1]))
        for j in (0, m - 1):
            a, b = (lo, hi) if j == 0 else (hi, lo)
            bm.faces.new((a[i][j], a[i + 1][j], b[i + 1][j], b[i][j]))
    for i, flip in ((0, False), (n - 1, True)):
        for j in range(m - 1):
            q = (lo[i][j], hi[i][j], hi[i][j + 1], lo[i][j + 1])
            bm.faces.new(q[::-1] if flip else q)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    hx, hy, hz = M.HATCH['at']
    cutter = kit.cylinder(M.HATCH['hole'], 0.4, at=(hx, hy, hz), axis='y', segments=40, bevel=0.0)
    return kit.carve(bm, cutter)


def _stern(rim):
    """The raked stern face, slate, with its window of triangles sunk in a thick rim."""
    out = {}
    outline = []
    port, star = rim[0][0], rim[1][0]
    outline += [p[:2] for p in port]
    outline += [belly(f, ZS[0], 1)[:2] for f in (0.34, 0.67, 1.0)]
    outline += [belly(f, ZS[0], -1)[:2] for f in (0.67, 0.34)]
    outline += [p[:2] for p in reversed(star)]
    clean = []
    for p in outline:
        if not clean or (Vector(p) - Vector(clean[-1])).length > 1e-4:
            clean.append(p)
    if (Vector(clean[0]) - Vector(clean[-1])).length < 1e-4:
        clean.pop()
    W = M.AFT_WINDOW
    wp = W['points']
    rim2 = [wp[i] for i in W['rim']]
    zf = lambda x, y, d=0.0: M.STERN - M.stern_rake(x, y) + d
    # the face itself between the outline and the window's rim, at the outline's own z
    zs = {}
    for (x, y), p in zip(outline, port + [belly(f, ZS[0], 1) for f in (0.34, 0.67, 1.0)] + [belly(f, ZS[0], -1) for f in (0.67, 0.34)] + list(reversed(star))):
        zs[(round(x, 5), round(y, 5))] = p[2]
    rim_out = [(x * 1.0, y) for x, y in rim2]
    tris = tessellate_polygon([[Vector((x, y, 0)) for x, y in clean], [Vector((x, y, 0)) for x, y in rim_out]])
    allpts = clean + rim_out
    face = bmesh.new()
    vs = [face.verts.new((x, y, zf(x, y))) for x, y in allpts]
    for a, b, c in tris:
        try:
            f = face.faces.new((vs[a], vs[b], vs[c]))
        except ValueError:
            continue
    face.normal_update()
    for f in face.faces:
        if f.normal.z > 0:
            f.normal_flip()
    out['slate'] = face
    # the window: a well from the face to the panes, the rim proud round it, panes, mullions
    sunk = W['sunk']
    well = bmesh.new()
    a = [well.verts.new((x, y, zf(x, y))) for x, y in rim2]
    b = [well.verts.new((x, y, zf(x, y, sunk))) for x, y in rim2]
    for i in range(len(a)):
        k = (i + 1) % len(a)
        well.faces.new((a[i], a[k], b[k], b[i]))
    well.normal_update()
    cx = sum(p[0] for p in rim2) / len(rim2)
    cy = sum(p[1] for p in rim2) / len(rim2)
    well.faces.ensure_lookup_table()
    f0 = well.faces[0]
    mid = f0.calc_center_median()
    if f0.normal.dot(Vector((cx, cy, mid.z)) - mid) < 0:
        bmesh.ops.reverse_faces(well, faces=well.faces)
    plant = [well]
    for i in range(len(rim2)):
        p, q = rim2[i], rim2[(i + 1) % len(rim2)]
        plant.append(shipkit.beam((p[0], p[1], zf(*p, -0.01)), (q[0], q[1], zf(*q, -0.01)), 0.05, segments=6, square=True, bevel=0.0))
    panes = bmesh.new()
    gold = bmesh.new()
    for n, (i, j, k) in enumerate(W['panes']):
        tgt = gold if n == W['insert'] else panes
        v = [tgt.verts.new((wp[c][0], wp[c][1], zf(*wp[c], sunk - 0.01))) for c in (i, j, k)]
        f = tgt.faces.new(v)
        f.normal_update()
        if f.normal.z > 0:
            f.normal_flip()
        back = [tgt.verts.new((wp[c][0], wp[c][1], zf(*wp[c], sunk + 0.01))) for c in (i, j, k)]
        fb = tgt.faces.new(back)
        fb.normal_update()
        if fb.normal.z < 0:
            fb.normal_flip()
    edges = set()
    for i, j, k in W['panes']:
        for e in ((i, j), (j, k), (k, i)):
            edges.add(tuple(sorted(e)))
    rimset = set(tuple(sorted((W['rim'][i], W['rim'][(i + 1) % len(W['rim'])]))) for i in range(len(W['rim'])))
    mull, bead = [], []
    for i, j in edges - rimset:
        p, q = wp[i], wp[j]
        mull.append(shipkit.beam((p[0], p[1], zf(*p, sunk - 0.02)), (q[0], q[1], zf(*q, sunk - 0.02)), 0.028, segments=6, square=True, bevel=0.0))
    for i in range(len(rim2)):
        p, q = rim2[i], rim2[(i + 1) % len(rim2)]
        for s in (0.5,):
            x, y = p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s
            bead.append(kit.cylinder(0.014, 0.03, at=(x, y, zf(x, y, -0.06)), axis='z', segments=6, bevel=0.0))
    out['plant'] = kit.join(*plant)
    out['window'] = panes
    out['gold_shade'] = gold
    out['dark'] = kit.join(*mull)
    out['rib'] = kit.join(*bead)
    # the low gold_shade plate and the gold keel fan, a little proud of the face
    lowp = [(-0.48, 1.95), (0.48, 1.95), (0.48, 2.45), (0.3, 2.62), (-0.3, 2.62), (-0.48, 2.45)]
    fan = [(-0.3, 2.62), (0.3, 2.62), (0.0, 2.95)]
    out['gold_shade_low'] = _flat_slab(lowp, zf, 0.008)
    out['gold_fan'] = _flat_slab(fan, zf, 0.014)
    return out


def _flat_slab(poly, zf, proud):
    bm = bmesh.new()
    top = [bm.verts.new((x, y, zf(x, y, -proud))) for x, y in poly]
    low = [bm.verts.new((x, y, zf(x, y, 0.01))) for x, y in poly]
    bm.faces.new(top)
    bm.faces.new(low[::-1])
    for i in range(len(poly)):
        k = (i + 1) % len(poly)
        bm.faces.new((top[k], top[i], low[i], low[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def patch(surf, corners, depth, sink=0.003, n=4, side=1):
    """A thin closed slab on the skin over a quad in (t, z): corners (t, z) in order; side -1 mirrors."""
    bm = bmesh.new()
    def at(a, b, off):
        (t0, z0), (t1, z1), (t2, z2), (t3, z3) = corners
        t = (t0 * (1 - a) + t1 * a) * (1 - b) + (t3 * (1 - a) + t2 * a) * b
        z = (z0 * (1 - a) + z1 * a) * (1 - b) + (z3 * (1 - a) + z2 * a) * b
        p = surf(t * US, z, off)
        return (side * p.x, p.y, p.z)
    g = [[bm.verts.new(at(i / n, j / n, depth)) for j in range(n + 1)] for i in range(n + 1)]
    l = [[bm.verts.new(at(i / n, j / n, -sink)) for j in range(n + 1)] for i in range(n + 1)]
    for i in range(n):
        for j in range(n):
            bm.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]))
            bm.faces.new((l[i][j], l[i][j + 1], l[i + 1][j + 1], l[i + 1][j]))
    ring = [(i, 0) for i in range(n)] + [(n, j) for j in range(n)] + [(i, n) for i in range(n, 0, -1)] + [(0, j) for j in range(n, 0, -1)]
    for (i, j), (k, m) in zip(ring, ring[1:] + ring[:1]):
        bm.faces.new((g[k][m], g[i][j], l[i][j], l[k][m]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def disc(surf, tc, zc, r, mpt, depth, sink=0.003, n=32):
    """A round plate r metres on the skin about (tc, zc); mpt is metres per unit of t there."""
    bm = bmesh.new()
    def at(t, z, off):
        return surf(t * US, z, off)
    rings = 3                                               # concentric rings, so the plate follows the flank's curve
    def ring(f):
        return [(tc + f * r * math.sin(a) / mpt, zc + f * r * math.cos(a)) for a in (TAU * k / n for k in range(n))]
    tops = [[bm.verts.new(at(t, z, depth)) for t, z in ring(f / rings)] for f in range(1, rings + 1)]
    lows = [[bm.verts.new(at(t, z, -sink)) for t, z in ring(f / rings)] for f in range(1, rings + 1)]
    c = bm.verts.new(at(tc, zc, depth))
    cl = bm.verts.new(at(tc, zc, -sink))
    top, low = tops[-1], lows[-1]
    for k in range(n):
        m = (k + 1) % n
        bm.faces.new((c, tops[0][k], tops[0][m]))
        bm.faces.new((cl, lows[0][m], lows[0][k]))
        for i in range(rings - 1):
            bm.faces.new((tops[i][k], tops[i + 1][k], tops[i + 1][m], tops[i][m]))
            bm.faces.new((lows[i][m], lows[i + 1][m], lows[i + 1][k], lows[i][k]))
        bm.faces.new((top[m], top[k], low[k], low[m]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


DISC_R = 0.75                                               # metres: the disc as frame 03 has it, the glyph wholly inside
GLYPH_K = 1.35                                              # the glyph grown about the disc's middle to fill it
CHEVRON_K = 1.2                                             # the chevrons grown about the disc's middle
CHEVRON_SHIFT = (0.0, 0.07)                                 # (u, v) moved, so the lower one's point laps the disc's top


def _marking():
    B = M.BADGE
    z0, z1 = B['z']
    t0, t1 = B['t']
    tm = (t0 + t1) / 2
    zm = (z0 + z1) / 2
    mpt = (surface((tm + 0.01) * US, zm) - surface((tm - 0.01) * US, zm)).length / 0.02
    out = {}
    def uv(u, v):
        return (t0 + (t1 - t0) * v, z0 + (z1 - z0) * u)
    def stroke(p, q, w, d, n=2):
        (ta, za), (tb, zb) = uv(*p), uv(*q)
        da, db = (tb - ta) * mpt, zb - za
        L = math.hypot(da, db)
        nx, nz = -db / L * w / 2, da / L * w / 2
        return patch(surface, [(ta + nx / mpt, za + nz), (tb + nx / mpt, zb + nz), (tb - nx / mpt, zb - nz), (ta - nx / mpt, za - nz)], d, sink=0.01, n=n)
    dc = B['disc']['at']
    dt, dz = uv(*dc)
    out['red'] = disc(surface, dt, dz, DISC_R, mpt, 0.016, sink=0.01, n=24)
    def scaled(p, k, shift=(0.0, 0.0)):
        return (dc[0] + (p[0] - dc[0]) * k + shift[0], dc[1] + (p[1] - dc[1]) * k + shift[1])
    yel = []
    for line in B['chevrons']:
        for p, q in zip(line, line[1:]):
            yel.append(stroke(scaled(p, CHEVRON_K, CHEVRON_SHIFT), scaled(q, CHEVRON_K, CHEVRON_SHIFT), B['stroke'] * 1.15, 0.024))
    for line in B['glyph']:
        for p, q in zip(line, line[1:]):
            yel.append(stroke(scaled(p, GLYPH_K), scaled(q, GLYPH_K), B['stroke'] * 1.2, 0.032, n=3))
    out['yellow'] = kit.join(*yel)
    st, sz = uv(*scaled(B['slot']['at'], GLYPH_K))
    hw, hh = B['slot']['half']
    out['plant'] = patch(surface, [(st - (hh + 0.03) / mpt, sz + hw + 0.03), (st + (hh + 0.03) / mpt, sz + hw + 0.03), (st + (hh + 0.03) / mpt, sz - hw - 0.03), (st - (hh + 0.03) / mpt, sz - hw - 0.03)], 0.03, sink=0.01, n=2)
    out['gap'] = patch(surface, [(st - hh / mpt, sz + hw), (st + hh / mpt, sz + hw), (st + hh / mpt, sz - hw), (st - hh / mpt, sz - hw)], 0.036, sink=0.01, n=2)
    return out


def _loop(quad, n):
    """Points round a quad in (t, z), n a side, in order."""
    out = []
    for k in range(4):
        (ta, za), (tb, zb) = quad[k], quad[(k + 1) % 4]
        out += [(ta + (tb - ta) * i / n, za + (zb - za) * i / n) for i in range(n)]
    return out


def _slot(outer, inner, lip, floor, side, n=3):
    """A slot vent standing on the skin: a lip ring lip proud from outer to inner, its outside sunk
    into the skin, a well inside it from the lip down to a floor floor above the skin.
    Gives (lip solid, well walls, floor)."""
    def at(t, z, off):
        p = surface(t * US, z, off)
        return (side * p.x, p.y, p.z)
    a, b = _loop(outer, n), _loop(inner, n)
    lipbm, wall, flo = bmesh.new(), bmesh.new(), bmesh.new()
    ot = [lipbm.verts.new(at(t, z, lip)) for t, z in a]
    ol = [lipbm.verts.new(at(t, z, -0.01)) for t, z in a]
    it = [lipbm.verts.new(at(t, z, lip)) for t, z in b]
    wt = [wall.verts.new(at(t, z, lip)) for t, z in b]
    wf = [wall.verts.new(at(t, z, floor)) for t, z in b]
    m = len(a)
    for k in range(m):
        j = (k + 1) % m
        lipbm.faces.new((ot[k], ot[j], it[j], it[k]))
        lipbm.faces.new((ol[k], ol[j], ot[j], ot[k]))
        wall.faces.new((wt[k], wt[j], wf[j], wf[k]))
    lipbm.faces.new(ol[::-1])
    c = flo.verts.new(at(sum(t for t, _ in b) / m, sum(z for _, z in b) / m, floor))
    fl = [flo.verts.new(at(t, z, floor)) for t, z in b]
    for k in range(m):
        flo.faces.new((c, fl[k], fl[(k + 1) % m]))
    for bm, inward in ((lipbm, False), (wall, True), (flo, False)):
        bm.normal_update()
        out = Vector(at(1.5, 4.9, 1.0)) - Vector(at(1.5, 4.9, 0.0))
        if inward:
            cen = sum((Vector(at(t, z, 0.0)) for t, z in b), Vector()) / m
            for f in bm.faces:
                if f.normal.dot(cen - f.calc_center_median()) < 0:
                    f.normal_flip()
        elif bm is flo:
            for f in bm.faces:
                if f.normal.dot(out) < 0:
                    f.normal_flip()
        else:
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return lipbm, wall, flo


def _vents():
    """Three slanted slots each side on band 1, z 4.4 to 5.4: each a gold lip standing 4 cm proud
    of the skin round a well whose gold_shade walls run down to a dark floor just over the skin."""
    za, zb = M.VENTS['z']
    out = {'gold': [], 'gold_shade': [], 'gap': []}
    for side in (1, -1):
        for s in range(3):
            c = za + (zb - za) * (s + 0.5) / 3
            inner = [(1.18, c + 0.14), (1.82, c + 0.02), (1.82, c - 0.07), (1.18, c + 0.05)]
            outer = [(1.10, c + 0.19), (1.90, c + 0.05), (1.90, c - 0.12), (1.10, c + 0.02)]
            lip, wall, floor = _slot(outer, inner, 0.04, 0.004, side)
            out['gold'].append(lip)
            out['gold_shade'].append(wall)
            out['gap'].append(floor)
    return {k: kit.join(*v) for k, v in out.items()}


def _pistons():
    P = M.PISTONS
    sleeves, rods, clev = [], [], []
    for side in (1, -1):
        for k in range(2):
            dz = P['step'] * k
            a = surface(P['from'][1] * US, P['from'][0] + dz, 0.09)
            b = surface(P['to'][1] * US, P['to'][0] + dz, 0.09)
            a0 = surface(P['from'][1] * US, P['from'][0] + dz, -0.01)
            b0 = surface(P['to'][1] * US, P['to'][0] + dz, -0.01)
            m = a.lerp(b, 0.5)
            f = lambda p: (side * p.x, p.y, p.z)
            sleeves.append(shipkit.beam(f(a), f(m.lerp(b, 0.08)), P['sleeve'], segments=8))
            rods.append(shipkit.beam(f(m), f(b), P['rod'], segments=6))
            for p, p0 in ((a, a0), (b, b0)):
                clev.append(shipkit.beam(f(p0), f(p), 0.045, segments=6, square=True, bevel=0.0))
                clev.append(shipkit.beam(f(p + Vector((0.07, 0, 0))), f(p - Vector((0.07, 0, 0))), 0.016, square=True, bevel=0.0))
    return {'plant': kit.join(*sleeves), 'chrome': kit.join(*rods), 'rib': kit.join(*clev)}


def _shoulders():
    """A smooth fairing over each wing hinge: three lapped plates on the flank, aft one lowest."""
    plates = []
    spans = [(-4.4, -1.2, 0.03), (-1.4, 1.9, 0.045), (1.7, 4.8, 0.06)]
    for side in (1, -1):
        for z0, z1, d in spans:
            plates.append(patch(surface, [(4.55, z1), (5.75, z1), (5.75, z0), (4.55, z0)], d, sink=0.01, n=3, side=side))
    return kit.join(*plates)


SKID_N = 9                                                  # facets across a skid's rounded keel


def _skids():
    S = M.SKID
    out, collars = [], []
    for side in (1, -1):
        zs = [S[0][0] + (S[-1][0] - S[0][0]) * k / 9 for k in range(10)]
        bm = bmesh.new()
        rings = []
        for i, z in enumerate(zs):
            _, kx, ky = M.row_at(S, z)
            end = min(1.0, (z - zs[0]) / 0.9, (zs[-1] - z) / 1.6)
            hw = 0.6 * max(0.2, end) ** 0.5
            ky2 = M.BELLY - (M.BELLY - ky) * max(0.05, end) ** 0.6
            ring = []
            for j in range(SKID_N + 1):
                a = math.pi * j / SKID_N
                ring.append(bm.verts.new((side * kx + hw * math.cos(a), M.BELLY + 0.04 - (M.BELLY + 0.04 - ky2) * math.sin(a) ** 0.7, z)))
            rings.append(ring)
        for i in range(len(rings) - 1):
            for j in range(SKID_N):
                bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1]))
        for i in range(len(rings) - 1):
            bm.faces.new((rings[i][SKID_N], rings[i + 1][SKID_N], rings[i + 1][0], rings[i][0]))
        bm.faces.new(rings[0])
        bm.faces.new(rings[-1][::-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        out.append(bm)
        _, kx, ky = M.row_at(S, -2.2)
        collars.append(kit.move(kit.lathe([(0.11, ky + 0.12), (0.11, ky - 0.04), (0.18, ky - 0.04), (0.21, ky - 0.01), (0.21, ky + 0.12)], segments=12, closed=True), side * 2.55, 0, -2.2))
    return {'plant': kit.join(*out), 'rib': kit.join(*collars)}


def _coaming():
    """A rolled lip along each sill of the canopy's hole, 4 cm inboard and 3 cm down."""
    zs = [M.GLASS_AFT + (M.GLASS_FORE - 0.05 - M.GLASS_AFT) * k / 7 for k in range(8)]
    tubes = []
    for side in (1, -1):
        pts = []
        for z in zs:
            x, y = flank(0.0, z)
            pts.append(Vector((side * (x - 0.04), y - 0.03, z)))
        tubes.append(kit.tube(pts, 0.035, segments=6, steps=1))
    return kit.join(*tubes)


def _hatches():
    """An access panel with latches low on the starboard flank, clear of the boarding lane."""
    out = {'frame': [], 'door': [], 'hardware': []}
    for side, t, z in ((-1, 6.4, 3.0),):
        p = surface(t * US, z)
        n = surface(t * US, z, 1.0) - p
        p = Vector((side * p.x, p.y, p.z))
        n = Vector((side * n.x, n.y, n.z))
        h = shipkit.hatch(0.7, 0.5, latches=2)
        shipkit.place_all(h, p, n, up=(0, 0, 1))
        for k, v in h.items():
            out[k].append(v)
    return {k: kit.join(*v) for k, v in out.items()}


def _clear(p):
    """No fasteners on the marking, the pylon landings or the gear fairings' cheeks."""
    if p.x > 0 and 6.2 < p.z < 8.7 and p.y < 4.6:
        return False
    return not (8.6 < p.z < 9.9 and p.y < 2.9)


SEAMS = [                                                   # (t from, t to, paint, panel size, rivets, pitch)
    (0.0, 2.0, 'seam_gold', (1.0, 1.2), lambda p: 5.4 < p.z < 10.8, 0.4),
    (3.0, 8.0, 'seam', (1.5, 1.7), lambda p: p.z > 9.9 and p.y < 3.6, 0.3),
]


def build(stand):
    _build(stand)


def _build(stand):
    sheets = Sheets()
    rim = _skin(sheets, lambda t, z: False)
    for paint, bm in sheets.bms.items():
        stand.add('body', paint, bm)
    stand.add('body', 'plant', _slab_belly())
    for paint, bm in _stern(rim).items():
        stand.add('body', {'gold_shade_low': 'gold_shade', 'gold_fan': 'gold'}.get(paint, paint), bm)
    us = [t * US for t in TS]
    for side in (1, -1):
        for u0, u1, paint, size, riv, pitch in SEAMS:
            s = shipkit.seamed(surface, u0 * US, u1 * US, -5.2, 11.4, grid=(us, ZS), panel_size=size, seed=7 if side > 0 else 11,
                               rivets=riv, pitch=pitch)
            for k, bm in s.items():
                if side < 0:
                    kit.mirror(bm, 'x')
                stand.add('body', {'seams': paint, 'tones': 'blue', 'rivets': paint}[k], bm)
    for paint, bm in _marking().items():
        stand.add('body', paint, bm)
    for paint, bm in _vents().items():
        stand.add('body', paint, bm)
    for paint, bm in _pistons().items():
        stand.add('body', paint, bm)
    stand.add('body', 'blue', _shoulders())
    for paint, bm in _skids().items():
        stand.add('body', paint, bm)
    stand.add('body', 'slate', _coaming())
    for paint, bm in zip(('plant', 'blue_light', 'rib'), _hatches().values()):
        stand.add('body', paint, bm)
