"""The Bebop's bow: the lower hull from the head's aft end (z -4.0) to the beak (z 13.95), the flight
deck's bed, the bulwarks, their handle fittings, the two ball turrets in their collars, the chevron
castings, the slot banks, the bow slits and louvre, the flank hatches and the rubbing strake.

Frame (measures.py): metres, +z the nose, +y up, the berth's deck at y 0, +x port. The hull is one
smooth loft through M.BOW's points (a centripetal spline across each section, a monotone cubic
along z), so the flank swells and rolls over at the shoulder without chines. Its lowest third and
the stretch under the head are 'plate', the rest 'hull'; seams are hairlines laid on the skin.

For the page:
- deck: the bed is flat at y M.DECK - 0.02 (2.78) from z 3.0 to M.DECK_END 12.9 between the
  bulwarks' inner faces (half width M.bow_at(z)[1]), facing +y, paint 'lilac'; nothing stands on it.
- port_rail: the bulwark piece z 3.35 to 5.6 on port (the stair's gap), its own node.
- turret_p / turret_s: the balls round M.TURRET_P / M.TURRET_S, barrels forward.
- the aft end at z -4.0 is M.BOW[0]'s outline closed by a flat cap facing -z (the stern's fairing
  covers it); the top under the head (z -4 to 3) is closed at about y 2.78 to 2.8 for the head.
"""
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

KNOTS = [2, 3, 4, 3, 4, 3]                                  # loft vertices per span: keel-bilge, bilge-V, V-V, V-widest, widest-shoulder, shoulder-edge
STATIONS = [s[0] for s in M.BOW]


def _pchip(xs, ys):
    """A monotone cubic through (xs, ys): no overshoot, flat where the data are flat."""
    n = len(xs)
    h = [xs[i + 1] - xs[i] for i in range(n - 1)]
    d = [(ys[i + 1] - ys[i]) / h[i] for i in range(n - 1)]
    m = [0.0] * n
    m[0], m[-1] = d[0], d[-1]
    for i in range(1, n - 1):
        if d[i - 1] * d[i] <= 0:
            m[i] = 0.0
        else:
            w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])

    def f(x):
        x = max(xs[0], min(xs[-1], x))
        for i in range(n - 1):
            if x <= xs[i + 1] or i == n - 2:
                t = (x - xs[i]) / h[i]
                t2, t3 = t * t, t * t * t
                return ((2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i]
                        + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1])
    return f


_CURVES = {}
for _k in range(8):
    for _c in range(2):
        _CURVES[(_k, _c)] = _pchip(STATIONS, [s[5][_k][_c] for s in M.BOW])
_HALF = _pchip(STATIONS, [s[2] for s in M.BOW])


def section(z):
    """The 8 points of the port half section at z, smooth along z."""
    return [(_CURVES[(k, 0)](z), _CURVES[(k, 1)](z)) for k in range(8)]


def half_planking(z):
    return _HALF(z)


def _cr(p0, p1, p2, p3, t):
    """Centripetal Catmull-Rom between p1 and p2."""
    def tj(ti, a, b):
        return ti + max(1e-6, math.hypot(b[0] - a[0], b[1] - a[1])) ** 0.5
    t0 = 0.0
    t1 = tj(t0, p0, p1)
    t2 = tj(t1, p1, p2)
    t3 = tj(t2, p2, p3)
    tt = t1 + (t2 - t1) * t

    def lerp(a, b, ta, tb):
        w = (tt - ta) / (tb - ta)
        return (a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w)
    a1 = lerp(p0, p1, t0, t1)
    a2 = lerp(p1, p2, t1, t2)
    a3 = lerp(p2, p3, t2, t3)
    b1 = lerp(a1, a2, t0, t2)
    b2 = lerp(a2, a3, t1, t3)
    return lerp(b1, b2, t1, t2)


def curve(z, u):
    """(x, y) on the port half section at z, u from 0 at the keel to 6 at the deck edge."""
    s = section(z)
    pts = [(-s[1][0], s[1][1])] + s[:7] + [(s[6][0] - (s[5][0] - s[6][0]), s[6][1])]
    u = max(0.0, min(6.0, u))
    k = min(5, int(u))
    x, y = _cr(pts[k], pts[k + 1], pts[k + 2], pts[k + 3], u - k)
    return (min(x, s[4][0] + 0.002), min(y, max(s[5][1], s[6][1]) + 0.004))


def surface(u, z, off=0.0):
    """The port flank as a surface for seamed() and shell(): u 0..6 keel to deck edge, v = z."""
    x, y = curve(z, u)
    p = Vector((x, y, z))
    if off == 0.0:
        return p
    e = 1e-3
    a, b = Vector((*curve(z, u + e), z)), Vector((*curve(z, u - e), z))
    du = a - b
    if du.length < 1e-9:
        du = Vector((*curve(z, u + 2 * e), z)) - p
    c, d = Vector((*curve(z + e, u), z + e)), Vector((*curve(z - e, u), z - e))
    n = du.cross(c - d)
    flat = Vector((du.y, -du.x, 0.0))
    if n.dot(flat) < 0:
        n = -n
    return p + n.normalized() * off


def normal(u, z):
    return (surface(u, z, 1.0) - surface(u, z, 0.0)).normalized()


def u_at_y(z, y, lo=1.0, hi=4.9):
    """The u on the flank at z where the height is y (the flank rises with u there)."""
    for _ in range(40):
        mid = (lo + hi) / 2
        if curve(z, mid)[1] < y:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def mirrored(bm):
    return kit.mirror(kit.copy(bm), 'x')


def both(stand, node, paint, bm):
    """bm on port and its mirror on starboard."""
    stand.add(node, paint, mirrored(bm))
    stand.add(node, paint, bm)


# ---------------------------------------------------------------------------------------------
# The loft.

def ring_zs():
    zs = [-4.0, 0.0, 2.2, 3.0] + [round(3.6 + 0.6 * k, 3) for k in range(10)]   # 0.6 apart where the section changes slowly
    z = 9.5
    while z < 12.51:
        zs.append(round(z, 3))
        z += 0.5
    return zs + [12.75, 13.0, 13.2, 13.4, 13.55, 13.7, 13.82, 13.9, 13.95]


def us():
    out = []
    for k, n in enumerate(KNOTS):
        out += [k + j / n for j in range(n)]
    return out + [6.0]


def ring(z):
    """The whole ring at z as (x, y): keel, port up to the deck edge, the top, starboard down."""
    port = [curve(z, u) for u in us()]
    s = section(z)
    if z <= 3.0:
        mid = s[7][1]
        inner = (half_planking(z) + 0.1, s[6][1] + (mid - s[6][1]) * (s[6][0] - half_planking(z) - 0.1) / s[6][0])
    else:
        mid = min(M.DECK - 0.04, s[7][1] - 0.015)
        inner = (min(half_planking(z) + 0.1, s[6][0] - 0.08), mid)   # under the bulwark, inside the deck edge
    top = [inner, (0.0, mid), (-inner[0], inner[1])]
    star = [(-x, y) for x, y in reversed(port[1:])]
    pts = port + top + star
    if z >= M.PROW - 1e-6:                                   # the beak's face: drawn in a little for a rounded edge
        cy = (s[0][1] + mid) / 2
        pts = [(x * 0.9, cy + (y - cy) * 0.9) for x, y in pts]
    return pts


def loft():
    """{paint: bmesh} of the hull skin, split hull / plate by face."""
    zs = ring_zs()
    rings = [ring(z) for z in zs]
    n = len(rings[0])
    nport = len(us())
    whole = bmesh.new()
    grid = [[whole.verts.new((x, y, zs[i])) for x, y in r] for i, r in enumerate(rings)]
    tags = []
    for i in range(len(zs) - 1):
        zm = (zs[i] + zs[i + 1]) / 2
        for j in range(n):
            side = j if j < nport else (n - j if j > nport + 2 else 99)
            low = side < sum(KNOTS[:3])                       # under the second V point
            whole.faces.new((grid[i][j], grid[i][(j + 1) % n], grid[i + 1][(j + 1) % n], grid[i + 1][j]))
            tags.append('plate' if (low or zm < 3.0 or zm > 13.6) else 'hull')
    whole.faces.new(grid[0])
    whole.faces.new(grid[-1])
    tags += ['plate', 'plate']
    bmesh.ops.recalc_face_normals(whole, faces=whole.faces)  # one closed solid: outward everywhere
    bms = {}
    for paint in ('hull', 'plate'):
        part = kit.copy(whole)
        part.faces.ensure_lookup_table()
        bmesh.ops.delete(part, geom=[part.faces[k] for k, t in enumerate(tags) if t != paint], context='FACES')
        bms[paint] = part
    whole.free()
    return bms


# ---------------------------------------------------------------------------------------------
# Solids that follow the flank.

def ribbon(path, half, depth, sink=0.02):
    """A bar lying on the flank along path [(u, z)]: half wide, depth proud, sunk sink."""
    bm = bmesh.new()
    rows = []
    pts = [surface(u, z) for u, z in path]
    for k, (u, z) in enumerate(path):
        p = pts[k]
        t = (pts[min(k + 1, len(pts) - 1)] - pts[max(k - 1, 0)]).normalized()
        nrm = normal(u, z)
        s = nrm.cross(t).normalized()
        b = min(half, depth) * 0.35
        prof = [(-half, -sink), (half, -sink), (half, depth - b), (half - b, depth), (-half + b, depth), (-half, depth - b)]
        rows.append([bm.verts.new(p + s * a + nrm * h) for a, h in prof])
    m = len(rows[0])
    for r0, r1 in zip(rows, rows[1:]):
        for j in range(m):
            bm.faces.new((r0[j], r0[(j + 1) % m], r1[(j + 1) % m], r1[j]))
    bm.faces.new(list(reversed(rows[0])))
    bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def shell(u0, u1, z0, z1, depth, sink=0.02, nu=2, nv=2, chamfer=0.004):
    return kit.shell(surface, u0, u1, z0, z1, depth=depth, sink=sink, chamfer=chamfer, nu=nu, nv=nv)


def sweep(path, prof, base):
    """A rail along a plan path [(x, z)], its profile [(s out, y)] standing on base(z)."""
    bm = bmesh.new()
    rows = []
    for k, (x, z) in enumerate(path):
        a, b = path[max(k - 1, 0)], path[min(k + 1, len(path) - 1)]
        tx, tz = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(tx, tz)
        ox, oz = tz / ln, -tx / ln
        rows.append([bm.verts.new((x + ox * s, base(z) if y is None else y, z + oz * s)) for s, y in prof])
    m = len(prof)
    for r0, r1 in zip(rows, rows[1:]):
        for j in range(m):
            bm.faces.new((r0[j], r0[(j + 1) % m], r1[(j + 1) % m], r1[j]))
    bm.faces.new(list(reversed(rows[0])))
    bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm



def metres_u(u, z):
    """Metres along the flank per unit of u at (u, z)."""
    return (surface(u + 1e-3, z) - surface(u, z)).length / 1e-3


def patch(poly, depth, sink=0.02, bev=0.012, sub=3):
    """A raised plate on the flank over a convex outline poly [(u, z)]: its top depth proud with a
    bevelled rim bev wide, its sides sunk sink. The top is laid on rings toward the middle so its
    chords never dip under the curved skin."""
    perim = []
    for a, b in zip(poly, poly[1:] + poly[:1]):
        perim += [(a[0] + (b[0] - a[0]) * k / sub, a[1] + (b[1] - a[1]) * k / sub) for k in range(sub)]
    cu = sum(p[0] for p in perim) / len(perim)
    cz = sum(p[1] for p in perim) / len(perim)
    span = max(abs(p[1] - cz) for p in perim)
    toward = lambda p, t: (p[0] + (cu - p[0]) * t, p[1] + (cz - p[1]) * t)
    f = bev / max(span, 1e-6)
    bm = bmesh.new()
    low = [bm.verts.new(surface(u, z, -sink)) for u, z in perim]
    r0 = [bm.verts.new(surface(u, z, depth - bev * 0.6)) for u, z in perim]
    r1 = [bm.verts.new(surface(*toward(p, f), depth)) for p in perim]
    r2 = [bm.verts.new(surface(*toward(p, 0.55), depth)) for p in perim]
    mid = bm.verts.new(surface(cu, cz, depth))
    n = len(perim)
    for ra, rb in ((low, r0), (r0, r1), (r1, r2)):
        for j in range(n):
            bm.faces.new((ra[j], ra[(j + 1) % n], rb[(j + 1) % n], rb[j]))
    for j in range(n):
        bm.faces.new((r2[j], r2[(j + 1) % n], mid))
    bm.faces.new(list(reversed(low)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def recess(u0, u1, z0, z1, rim, hood, lip, sink=0.03):
    """A slot sunk into the flank: a dark back on the skin and round it a frame rim wide whose top
    edge (the u1 side) stands hood proud and whose foot stands lip proud, so the opening has walls
    3 to 5 cm deep. Gives (frame, back)."""
    mu, mz = metres_u((u0 + u1) / 2, (z0 + z1) / 2), 1.0
    du, dz = rim / mu, rim / mz
    inner = [(u0, z0), (u0, z1), (u1, z1), (u1, z0)]
    outer = [(u0 - du, z0 - dz), (u0 - du, z1 + dz), (u1 + du * 1.6, z1 + dz), (u1 + du * 1.6, z0 - dz)]
    high = [lip, lip, hood, hood]
    bm = bmesh.new()
    rows = []
    for (iu, iz), (ou, oz), h in zip(inner, outer, high):
        rows.append([bm.verts.new(surface(iu, iz, -sink)), bm.verts.new(surface(iu, iz, h)),
                     bm.verts.new(surface(ou, oz, h * 0.55)), bm.verts.new(surface(ou, oz, -sink))])
    for a, b in zip(rows, rows[1:] + rows[:1]):
        for j in range(4):
            bm.faces.new((a[j], a[(j + 1) % 4], b[(j + 1) % 4], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    back = bmesh.new()
    top = [back.verts.new(surface(u, z, 0.003)) for u, z in inner]
    bot = [back.verts.new(surface(u, z, -sink)) for u, z in inner]
    back.faces.new(top)
    back.faces.new(list(reversed(bot)))
    for j in range(4):
        back.faces.new((top[j], bot[j], bot[(j + 1) % 4], top[(j + 1) % 4]))
    bmesh.ops.recalc_face_normals(back, faces=back.faces)
    return bm, back


def octagon(z, s0, s1, half, cut, base_x, sx=1):
    """A plan octagon (x, z) beside the bulwark: s0..s1 out from base_x(z), z +- half, corners cut."""
    pts = [(s0, z - half + cut), (s0, z + half - cut), (s0 + cut, z + half), (s1 - cut, z + half),
           (s1, z + half - cut), (s1, z - half + cut), (s1 - cut, z - half), (s0 + cut, z - half)]
    return [(base_x(zz) + sx * s, zz) for s, zz in pts]


def tray(z, base_x, low, rim_top, floor, sx=1):
    """A handle tray let into the bulwark: an eight-sided rim (outer wall, top, inner wall) round a
    dark floor at floor, everything standing on low. Gives (rim, floor)."""
    out = octagon(z, 0.0, 0.5, 0.8, 0.14, base_x, sx)
    inn = octagon(z, 0.06, 0.44, 0.74, 0.11, base_x, sx)
    bm = bmesh.new()
    rows = [[bm.verts.new((ox, low, oz)), bm.verts.new((ox, rim_top, oz)), bm.verts.new((ix, rim_top - 0.008, iz)),
             bm.verts.new((ix, floor, iz))] for (ox, oz), (ix, iz) in zip(out, inn)]
    for a, b in zip(rows, rows[1:] + rows[:1]):
        for j in range(4):
            bm.faces.new((a[j], a[(j + 1) % 4], b[(j + 1) % 4], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    fl = bmesh.new()
    top = [fl.verts.new((x, floor + 0.004, zz)) for x, zz in inn]
    bot = [fl.verts.new((x, low, zz)) for x, zz in inn]
    fl.faces.new(top)
    fl.faces.new(list(reversed(bot)))
    for j in range(8):
        fl.faces.new((top[j], bot[j], bot[(j + 1) % 8], top[(j + 1) % 8]))
    bmesh.ops.recalc_face_normals(fl, faces=fl.faces)
    return bm, fl


def top_at(z):
    s = section(z)
    return min(M.DECK - 0.04, s[7][1] - 0.015) if z > 3.0 else s[7][1]


# ---------------------------------------------------------------------------------------------

def build(stand):
    T = M.BULWARK['thick']
    HIGH = M.DECK + M.BULWARK['high']

    # The skin and its seams.
    skin = loft()
    stand.add('body', 'hull', skin['hull'])
    stand.add('body', 'plate', skin['plate'])
    grid = (us(), ring_zs())
    band = lambda p: 2.0 < p.y < 2.75 and 3.0 < p.z < 11.0
    up_hull = shipkit.seamed(surface, 3.0, 6.0, 3.0, 10.0, grid=grid, panel_size=(1.3, 2.6), seed=3, tones=0.1, rivets=band, pitch=0.5)
    up_fwd = shipkit.seamed(surface, 3.0, 6.0, 10.0, 13.6, grid=grid, panel_size=(0.8, 1.4), seed=4, tones=0.1)
    low = shipkit.seamed(surface, 0.0, 3.0, -4.0, 13.6, grid=grid, panel_size=(1.6, 3.2), seed=5)
    aft = shipkit.seamed(surface, 3.0, 6.0, -4.0, 3.0, grid=grid, panel_size=(1.4, 3.0), seed=9)
    for paint, bm in (('seam', up_hull['seams']), ('plate', up_hull['tones']), ('grey', up_hull['rivets']),
                      ('seam', up_fwd['seams']), ('plate', up_fwd['tones']),
                      ('seam_plate', low['seams']), ('seam_plate', aft['seams'])):
        both(stand, 'body', paint, bm)

    # The rubbing strake along the widest line, and a stepped panel break low on the flank.
    strake = ribbon([(4.0, z) for z in [-3.9, 0.0, 3.6, 7.0, 10.2]], 0.035, 0.045, sink=0.03)
    both(stand, 'body', 'plate', strake)

    # The deck bed: flat, lilac, under the page's planking.
    zs = [3.0 + 0.5 * k for k in range(20)] + [12.9]
    outline = [(half_planking(z) + 0.06, z) for z in zs] + [(-(half_planking(z) + 0.06), z) for z in reversed(zs)]
    bed = kit.extrude(outline, 0.03, bevel=0.0, plane='xz', at=(0, M.DECK - 0.035, 0))
    stand.add('body', 'lilac', bed)

    # The bulwarks: a rail of rounded top, its inner face on the planking's edge.
    prof = [(0.0, None), (T, None), (T, HIGH - 0.06), (T - 0.035, HIGH - 0.012), (T * 0.5, HIGH),
            (0.035, HIGH - 0.012), (0.0, HIGH - 0.06)]
    base = lambda z: top_at(z) - 0.05
    side = lambda z0, z1, step=0.7: [z0 + (z1 - z0) * k / max(1, round((z1 - z0) / step)) for k in range(max(1, round((z1 - z0) / step)) + 1)]
    arc = [(0.7 * math.cos(math.pi * k / 12), 12.9 + 0.22 * math.sin(math.pi * k / 12)) for k in range(1, 12)]
    h0, h1 = M.HANDLES_Z
    gaps = [(5.6, h0 - 0.78), (h0 + 0.78, h1 - 0.78), (h1 + 0.78, 12.9)]   # the rail stops 2 cm inside each tray's ends
    for za, zb in gaps[:2]:
        stand.add('body', 'hull', sweep([(half_planking(z), z) for z in side(za, zb)], prof, base))
        stand.add('body', 'hull', sweep([(-half_planking(z), z) for z in reversed(side(za, zb))], prof, base))
    stand.add('body', 'hull', sweep([(-half_planking(z), z) for z in reversed(side(3.0, h0 - 0.78))], prof, base))
    port_fwd = [(half_planking(z), z) for z in side(*gaps[2])]
    star = [(-half_planking(z), z) for z in reversed(side(*gaps[2]))]
    main = sweep(port_fwd + arc + star, prof, base)
    stand.add('body', 'hull', main)
    stand.add('body', 'hull', sweep([(half_planking(z), z) for z in (3.0, 3.34)], prof, base))
    stand.add('port_rail', 'hull', sweep([(half_planking(z), z) for z in side(3.36, 5.59, 0.75)], prof, base))

    # Handle fittings let into the bulwarks (frame 09): a long eight-sided tray widening the rail
    # outboard, its dark floor sunk 7 cm, a bar handle 0.9 m long on two feet in it.
    for z in M.HANDLES_Z:
        for sx in (1, -1):
            bx = lambda zz, sx=sx: sx * half_planking(zz)
            rim, fl = tray(z, bx, base(z) - 0.02, HIGH + 0.012, HIGH - 0.07, sx)
            stand.add('body', 'hull', rim)
            stand.add('body', 'dark', fl)
            xc = bx(z) + sx * 0.25
            bar = kit.lathe([(0, -0.45), (0.024, -0.45), (0.024, 0.45), (0, 0.45)], 8)
            shipkit.along(bar, Vector((0, 0, 1)))
            kit.move(bar, xc, HIGH + 0.02, z)
            feet = kit.join(kit.box(0.05, 0.11, 0.05, at=(xc, HIGH - 0.02, z - 0.4), bevel=0.0),
                            kit.box(0.05, 0.11, 0.05, at=(xc, HIGH - 0.02, z + 0.4), bevel=0.0))
            stand.add('body', 'grey', kit.join(bar, feet))

    # The slot bank: a raised frame low on the flank, a dark back and ten separate vanes.
    zm = 7.3
    ua, ub = u_at_y(zm, 1.88), u_at_y(zm, 2.22)
    z0, z1 = 5.95, 8.65
    back = shell(ua, ub, z0, z1, 0.008, nu=1, nv=3, chamfer=0.0)
    lz = [z0 - 0.06, (z0 + z1) / 2, z1 + 0.06]
    du = 0.035
    rails = kit.join(ribbon([(ua - du, z) for z in lz], 0.04, 0.09),
                     ribbon([(ub + du, z) for z in lz], 0.04, 0.09),
                     ribbon([(ua - du * 2, z0 - 0.03), (ub + du * 2, z0 - 0.03)], 0.035, 0.09),
                     ribbon([(ua - du * 2, z1 + 0.03), (ub + du * 2, z1 + 0.03)], 0.035, 0.09))
    vanes = []
    for k in range(10):
        zk = z0 + (z1 - z0) * (k + 0.5) / 10
        uk = (ua + ub) / 2
        vane = kit.box(0.035, surface(ub, zk).y - surface(ua, zk).y + 0.02, 0.11, at=(0, 0, 0.035), bevel=0.0)
        kit.turn(vane, 'y', 25)
        shipkit.place(vane, surface(uk, zk), normal(uk, zk))
        vanes.append(vane)
    vanes = kit.join(*vanes)
    both(stand, 'body', 'dark', back)
    both(stand, 'body', 'plate', rails)
    both(stand, 'body', 'grey', vanes)

    # The chevron casting forward of the turret (frames 01, 41): one raised arrowhead plate 2.5 cm
    # proud with a bevelled edge, a closed outline rim round it and the V sunk into its face.
    uc = u_at_y(12.0, 2.2)
    dv = 0.34 / metres_u(uc, 12.0)
    shield = [(uc, 12.75), (uc - dv, 12.2), (uc - dv, 11.5), (uc + dv, 11.5), (uc + dv, 12.2)]
    both(stand, 'body', 'hull', patch(shield, 0.025, bev=0.014, sub=2))
    both(stand, 'body', 'plate', ribbon(shield + shield[:1], 0.022, 0.033, sink=0.01))
    vee = ribbon([(uc - dv * 0.62, 11.7), (uc, 12.42), (uc + dv * 0.62, 11.7)], 0.05, 0.0265, sink=0.0)
    both(stand, 'body', 'dark', vee)

    # The turret: a sculpted collar let into the flank, the ball, a faired sleeve and the barrel.
    n = Vector(M.TURRET_NORMAL).normalized()
    c = Vector(M.TURRET_P)
    seat = c - n * 0.22
    col = kit.lathe([(0.40, -0.16), (0.60, -0.16), (0.585, 0.05), (0.53, 0.115), (0.45, 0.135), (0.40, 0.09)], 24, closed=True)
    shipkit.along(col, n)
    kit.move(col, *seat)
    stand.add('body', 'hull', kit.copy(col), smooth=70.0)
    stand.add('body', 'hull', mirrored(col), smooth=70.0)
    # The cowl: a teardrop hood streaming aft from the collar along the flank, its top edge flat.
    cowl = kit.ball(0.46, segments=12, rings=6, squash=(0.5, 0.62, 1.0))
    for v in cowl.verts:
        v.co.z *= 0.9 if v.co.z > 0 else 2.3
        v.co.y = min(v.co.y, 0.2)
    cowl_at = seat + Vector((0, -0.02, -0.25))
    kit.move(cowl, *cowl_at)
    stand.add('body', 'hull', kit.copy(cowl), smooth=70.0)
    stand.add('body', 'hull', mirrored(cowl), smooth=70.0)
    aim = (Vector((0, -0.05, 1)) + n * 0.25).normalized()
    ballp = kit.ball(M.TURRETS['r'], at=tuple(c), segments=24, rings=12)
    sleeve = kit.lathe([(0, -0.05), (0.13, -0.05), (0.125, 0.05), (0.075, 0.15), (0, 0.15)], 12)
    shipkit.along(sleeve, aim)
    kit.move(sleeve, *(c + aim * 0.36))
    gun = kit.lathe([(0, 0.0), (0.04, 0.0), (0.04, 0.24), (0.052, 0.25), (0.052, 0.3), (0.026, 0.3), (0.026, 0.28), (0, 0.28)], 8)
    shipkit.along(gun, aim)
    kit.move(gun, *(c + aim * 0.5))
    sight_dir = (aim + Vector((0, 0.45, 0)) + n * 0.4).normalized()
    sight = kit.cylinder(0.055, 0.04, at=(0, 0, 0), segments=8, bevel=0.0)
    shipkit.along(sight, sight_dir)
    kit.move(sight, *(c + sight_dir * 0.415))
    for node, flip in (('turret_p', False), ('turret_s', True)):
        for paint, bm in (('turret', ballp), ('turret', sleeve), ('dark', gun), ('window', sight)):
            stand.add(node, paint, mirrored(bm) if flip else kit.copy(bm))
    for bm in (ballp, sleeve, gun, sight):
        bm.free()

    # The bow slits (frame 02): seven a side fanned round the upper bow face under the shoulder,
    # each a slot 0.1 wide and about 0.45 tall up the skin, sunk 3 cm to a dark back, its frame
    # standing out to a short hood over its top edge.
    frames, backs = [], []
    for k in range(7):
        zk = 12.9 + 0.135 * k
        ua, ub = u_at_y(zk, 2.13), u_at_y(zk, 2.56)
        fr, bk = recess(ua, ub, zk - 0.05, zk + 0.05, 0.025, 0.05, 0.012)
        frames.append(fr)
        backs.append(bk)
    both(stand, 'body', 'plate', kit.join(*frames))
    both(stand, 'body', 'dark', kit.join(*backs))

    # The louvred panel on the bow's top forward of the bulwark's point.
    lz0, lz1 = 13.2, 13.72
    ty0, ty1 = top_at(lz0), top_at(lz1)
    slope = math.degrees(math.atan2(ty0 - ty1, lz1 - lz0))
    louvre_back = kit.box(0.62, 0.03, lz1 - lz0, at=(0, 0, 0), bevel=0.0)
    frame = kit.join(kit.box(0.72, 0.06, 0.05, at=(0, 0.01, -(lz1 - lz0) / 2 - 0.02), bevel=0.0),
                     kit.box(0.72, 0.06, 0.05, at=(0, 0.01, (lz1 - lz0) / 2 + 0.02), bevel=0.0),
                     kit.box(0.05, 0.06, lz1 - lz0 + 0.09, at=(0.335, 0.01, 0), bevel=0.0),
                     kit.box(0.05, 0.06, lz1 - lz0 + 0.09, at=(-0.335, 0.01, 0), bevel=0.0))
    slats = []
    for k in range(6):
        sl = kit.box(0.62, 0.008, 0.07, bevel=0.0)
        kit.turn(sl, 'x', -35)
        slats.append(kit.move(sl, 0, 0.022, -(lz1 - lz0) / 2 + (lz1 - lz0) * (k + 0.5) / 6))
    slats = kit.join(*slats)
    for bm, paint in ((louvre_back, 'dark'), (frame, 'plate'), (slats, 'grey')):
        kit.turn(bm, 'x', slope)
        kit.move(bm, 0, (ty0 + ty1) / 2 - 0.005, (lz0 + lz1) / 2)
        stand.add('body', paint, bm)

    # Raised access plates on the upper bow below the chevron and the turret.
    for z0, z1, y0, y1 in ((10.15, 10.75, 1.62, 1.95),):
        both(stand, 'body', 'plate', shell(u_at_y((z0 + z1) / 2, y0), u_at_y((z0 + z1) / 2, y1), z0, z1, 0.008, nu=1, nv=1, chamfer=0.004))

    # Access hatches low on the flank between z 0 and 6.
    for z, y in ((4.6, 1.5),):
        u = u_at_y(z, y, 1.0, 3.8)
        at, nn = surface(u, z), normal(u, z)
        h = shipkit.hatch(0.5, 0.6, latches=1)
        shipkit.place_all(h, at, nn)
        for role, paint in (('frame', 'plate'), ('door', 'hull'), ('hardware', 'iron')):
            stand.add('body', paint, h[role])                 # port only: the side the owner walks

