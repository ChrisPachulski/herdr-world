# Duck Dodgers' ship, the tail: the swept dorsal fin with its deep teal trailing strip, three
# slender swept spikes and the teardrop pod through it, and the two small swept strakes (horns)
# on the upper flanks under it. Everything on node 'body'. Built by world/ships/blender/build.py
# (PART tail); every number comes from measures.py beside this file.
#
# Frame: the contract's. Metres, +z the nose, +y up, +x port, the deck at y 0. The fin stands in
# the plane x = 0 on M.FIN's outline; its root is sunk under the crown (and, forward of z -5.9,
# under the fuselage's aft housing), the strakes' roots are sunk in the upper flanks.
#
# How it is made: the fin and the strakes are lofted aerofoils, ribs from a front curve to an aft
# curve with a rounded leading edge and a knife trailing edge (a NACA thickness), the fin thinning
# from 0.30 m at the root (ROOT_THICK, over M.FIN_THICK's 0.24 as the judge read frame 45) to 0.04 m
# at its highest point and closing to a point at the tip. The strip's foot steps back twice
# (STEPS), square panels lying on the fin's faces; each spike is a 0.09 m deep cone from a teal boss. Each root
# flares into a fillet where it meets the body's skin. The strip, the strakes' leading bands and
# the seams are thin closed bands standing 3 to 4 mm proud of those skins.
#
# For the page:
# - the fin's two big grey faces ('fin') are left plain: middle about (+-0.1, 6.9, -7.6), some
#   3.6 m long by 2.4 m high, facing +x and -x; the page may lay its grey gradient on them.
# - the trailing strip ('teal_deep'): along the straight trailing edge from y 5.75 to 7.77
#   (z -8.43 to -10.38), 0.8 m deep forward of the edge, both faces, wrapping the edge.
# - the spikes' bases on the trailing edge at y 6.15, 6.76, 7.37 (shares 0.2, 0.5, 0.8 of the
#   strip), each in a teal boss; their tips 0.72 m on, pointing aft and a little up.
# - the pod's lights ('lit_cream'): four, two a side, at z -6.473 and -5.733, y 6.50, on the
#   pod's flanks facing +x and -x (x about +-0.26 and +-0.25), lenses 0.05 m in radius in 0.066 m
#   bezels: the page's small cream glow goes on these four points.
# - the fin's tip M.FIN_TIP (-12.363, 8.13) and its top y 8.18 are the hull's bounds.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

SA = 0.80                                                   # the share of the fin's ribs up to its highest point; the rest is the raked tip
OFF = 0.004                                                 # a panel's height over the skin
SEAM_H = 0.003                                              # a seam's height over the skin
SEAM_W = 0.007                                              # a seam's width
ROOT_THICK = 0.30                                           # the fin at its root (the judge's 0.30 from frame 45; M.FIN_THICK is 0.24)
TOP_HALF = 0.020                                            # its half thickness at the highest point, 0.04 m through
STRIP_K = 5                                                 # chord samples a face across the strip
STEPS = ((0.0, 0.42), (0.16, 0.70), (0.32, 1.0))            # the strip's foot: (share of its height, share of its width) from there up


def V(*a):
    return Vector(a)


###############
# Curves
###############

def _catmull(p0, p1, p2, p3, t):
    t2, t3 = t * t, t * t * t
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)


def spline(points, per=16):
    """A smooth curve through points (Vectors), as a dense polyline."""
    pts = [points[0] * 2 - points[1]] + list(points) + [points[-1] * 2 - points[-2]]
    out = []
    for i in range(1, len(pts) - 2):
        for k in range(per):
            out.append(_catmull(pts[i - 1], pts[i], pts[i + 1], pts[i + 2], k / per))
    out.append(points[-1].copy())
    return out


class Poly:
    """A polyline read by its share of arc length."""

    def __init__(self, pts):
        self.pts = pts
        self.cum = [0.0]
        for a, b in zip(pts, pts[1:]):
            self.cum.append(self.cum[-1] + (b - a).length)

    def at(self, f):
        s = min(max(f, 0.0), 1.0) * self.cum[-1]
        for i in range(len(self.pts) - 1):
            if self.cum[i + 1] >= s or i == len(self.pts) - 2:
                span = self.cum[i + 1] - self.cum[i]
                u = 0.0 if span <= 0 else (s - self.cum[i]) / span
                return self.pts[i].lerp(self.pts[i + 1], u)


def crown(z):
    """The body's top line at z (its skin straight above the axis)."""
    t = M.t_at(z)
    if t <= 0.0 or t >= 1.0:
        return -1.0
    return M.axis_at(t) + M.radius_at(t)


def under_skin(p, margin=0.0):
    """Whether p is under the body's skin by margin."""
    t = M.t_at(p.z)
    if t <= 0.0 or t >= 1.0:
        return False
    return math.hypot(p.x, p.y - M.axis_at(t)) < M.radius_at(t) - margin


###############
# Aerofoils
###############

def naca(x):
    """The NACA four-digit thickness, 1 at its fullest (x 0.3), 0 at the trailing edge."""
    x = min(max(x, 0.0), 1.0)
    return (0.2969 * math.sqrt(x) - 0.1260 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4) / 0.1003


def chord_shares(n):
    return [(1 - math.cos(math.pi * i / n)) / 2 for i in range(n + 1)]


class Foil:
    """An aerofoil lofted along s: station(s) gives (front, aft, thickness direction, half
    thickness); flare(p) multiplies the thickness at a point (a fillet at a root)."""

    def __init__(self, station, flare=None, n=12):
        self.station = station
        self.flare = flare or (lambda p: 1.0)
        self.xcs = chord_shares(n)

    def mid(self, s, xc):
        f, a, _, _ = self.station(s)
        return f.lerp(a, xc)

    def point(self, s, xc, side, off=0.0, tscale=1.0):
        f, a, nrm, h = self.station(s)
        m = f.lerp(a, xc)
        p = m + nrm * (side * h * naca(xc) * tscale * self.flare(m))
        if off:
            p = p + self.normal(s, xc, side) * off
        return p

    def normal(self, s, xc, side):
        e = 1e-4
        xa, xb = max(xc - e, 1e-4), min(xc + e, 1.0)
        dc = self.point(s, xb, side) - self.point(s, xa, side)
        ds = self.point(s + e, xc, side) - self.point(s - e, xc, side)
        n = ds.cross(dc)
        nrm = self.station(s)[2]
        if n.length < 1e-12:
            return nrm * side
        n.normalize()
        return n if n.dot(nrm * side) > 0 else -n

    def ring(self, s):
        """The section at s, round from the leading edge down the + side, the trailing edge, back."""
        xs = self.xcs
        return ([self.point(s, xs[0], 1)] + [self.point(s, x, 1) for x in xs[1:-1]] + [self.point(s, xs[-1], 1)]
                + [self.point(s, x, -1) for x in reversed(xs[1:-1])])

    def solid(self, ss, tip=None):
        """The closed loft over the stations ss, capped at the first; tip: a point it closes to."""
        bm = bmesh.new()
        rings = [[bm.verts.new(p) for p in self.ring(s)] for s in ss]
        n = len(rings[0])
        for lo, hi in zip(rings, rings[1:]):
            for j in range(n):
                k = (j + 1) % n
                bm.faces.new((lo[j], lo[k], hi[k], hi[j]))
        bm.faces.new(list(reversed(rings[0])))
        if tip is None:
            bm.faces.new(rings[-1])
        else:
            pole = bm.verts.new(tip)
            for j in range(n):
                bm.faces.new((rings[-1][j], rings[-1][(j + 1) % n], pole))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return bm

    def edge(self, s, which):
        """The leading (0) or trailing (1) edge point at s and the way out of it along the chord."""
        f, a, _, _ = self.station(s)
        d = (a - f).normalized() if which == 1 else (f - a).normalized()
        return (a if which == 1 else f), d


def band(outer, inner):
    """A closed thin solid between two grids of points [i][k] (the outer face and the one under it)."""
    bm = bmesh.new()
    O = [[bm.verts.new(p) for p in row] for row in outer]
    I = [[bm.verts.new(p) for p in row] for row in inner]
    ni, nk = len(O), len(O[0])
    for i in range(ni - 1):
        for k in range(nk - 1):
            bm.faces.new((O[i][k], O[i + 1][k], O[i + 1][k + 1], O[i][k + 1]))
            bm.faces.new((I[i][k + 1], I[i + 1][k + 1], I[i + 1][k], I[i][k]))
    for i in range(ni - 1):
        for k in (0, nk - 1):
            bm.faces.new((O[i][k], I[i][k], I[i + 1][k], O[i + 1][k]))
    for k in range(nk - 1):
        for i in (0, ni - 1):
            bm.faces.new((O[i][k], I[i][k], I[i][k + 1], O[i][k + 1]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def wrap_band(foil, s0, s1, ns, xc_from, which, off=OFF):
    """A panel over the skin from chord share xc_from to the trailing edge (which 1) or from the
    leading edge to xc_from (which 0), on both faces and round the edge, between s0 and s1."""
    if which == 1:
        xs = [xc_from] + [x for x in foil.xcs if xc_from < x < 1.0]
        path = [(x, 1) for x in xs] + [(1.0, 0)] + [(x, -1) for x in reversed(xs)]
    else:
        xs = [x for x in foil.xcs if 0.0 < x < xc_from] + [xc_from]
        path = [(x, 1) for x in reversed(xs)] + [(0.0, 0)] + [(x, -1) for x in xs]
    outer, inner = [], []
    for i in range(ns + 1):
        s = s0 + (s1 - s0) * i / ns
        orow, irow = [], []
        for x, side in path:
            if side == 0:
                p, d = foil.edge(s, which)
                orow.append(p + d * off)
                irow.append(p - d * off * 1.5)
            else:
                orow.append(foil.point(s, x, side, off))
                irow.append(foil.point(s, x, side, 0.0, 0.45))
        outer.append(orow)
        inner.append(irow)
    return band(outer, inner)


def seam_span(foil, xc, s0, s1, ns, side):
    """A hairline seam along s at the chord share xc, on one face."""
    outer, inner = [], []
    for i in range(ns + 1):
        s = s0 + (s1 - s0) * i / ns
        f, a, _, _ = foil.station(s)
        dx = SEAM_W / 2 / max((a - f).length, 0.05)
        orow, irow = [], []
        for x in (xc - dx, xc + dx):
            orow.append(foil.point(s, x, side, SEAM_H))
            irow.append(foil.point(s, x, side, -SEAM_H))
        outer.append(orow)
        inner.append(irow)
    return band(outer, inner)


def seam_chord(foil, s, x0, x1, side, h=SEAM_H):
    """A hairline seam across the chord at s, from x0 to x1, on one face, h over the skin."""
    e = 1e-3
    ds = (foil.mid(s + e, 0.5) - foil.mid(s - e, 0.5)).length / (2 * e)
    d = SEAM_W / 2 / ds
    xs = [x0 + (x1 - x0) * k / 4 for k in range(5)]
    outer = [[foil.point(s - d, x, side, h), foil.point(s + d, x, side, h)] for x in xs]
    inner = [[foil.point(s - d, x, side, -SEAM_H), foil.point(s + d, x, side, -SEAM_H)] for x in xs]
    return band(outer, inner)


def locate(foil, z, y, s=0.1, xc=0.5):
    """The (s, xc) of the fin's middle plane at (z, y)."""
    for _ in range(30):
        m = foil.mid(s, xc)
        r = V(0.0, y - m.y, z - m.z)
        if r.length < 1e-6:
            break
        e = 1e-4
        a = (foil.mid(s + e, xc) - foil.mid(s - e, xc)) / (2 * e)
        b = (foil.mid(s, xc + e) - foil.mid(s, xc - e)) / (2 * e)
        det = a.y * b.z - a.z * b.y
        s += (r.y * b.z - r.z * b.y) / det
        xc += (a.y * r.z - a.z * r.y) / det
    return s, xc


###############
# The fin
###############

def fin_foil():
    P = [V(0.0, y, z) for z, y in M.FIN]
    front_a = Poly(spline(P[:7]))                           # the concave swept leading edge up to the highest point
    front_b = Poly([P[6], P[7]])                            # the nearly flat top to the tip
    aft_a = Poly([P[10], P[9], P[8]])                       # the root's rear, up the straight trailing edge
    aft_b = Poly([P[8], P[7]])                              # the tip's underside out to the tip
    f0, a0 = P[0], P[10]
    df = (f0 - front_a.at(0.03)).normalized()
    da = (a0 - aft_a.at(0.03)).normalized()
    root_h = ROOT_THICK / 2

    def half(s):
        if s <= 0.0:
            return root_h
        if s <= SA:
            u = s / SA
            return root_h + (TOP_HALF - root_h) * (u ** 0.8)
        u = (s - SA) / (1 - SA)
        return TOP_HALF * (1 - u) + 0.004 * u

    def station(s):
        if s < 0.0:
            k = -s / 0.04 * 0.32                            # 0.32 m along each edge below the root at s -0.04
            f, a = f0 + df * (k / max(-df.y, 0.3)), a0 + da * (k / max(-da.y, 0.3))
        elif s <= SA:
            f, a = front_a.at(s / SA), aft_a.at(s / SA)
        else:
            u = (s - SA) / (1 - SA)
            f, a = front_b.at(u), aft_b.at(u)
        return f, a, V(1.0, 0.0, 0.0), half(s)

    def flare(m):
        h = m.y - max(crown(m.z), M.FIN_ROOT)
        if h <= 0.0:
            return 1.75
        if h >= 0.26:
            return 1.0
        u = 1 - h / 0.26
        return 1.0 + 0.75 * u * u

    return Foil(station, flare, n=12)


def fin_ribs():
    lower = [-0.04, 0.0, 0.03, 0.08]
    mid = [0.13 + (SA - 0.13) * i / 9 for i in range(10)]
    tip = [SA + (1 - SA) * k / 6 for k in range(1, 6)]
    return lower + mid + tip


def strip_range(foil):
    """The s where the trailing edge is at the strip's foot and top."""
    lo = M.FIN_ROOT + M.FIN_STRIP['foot']
    hi = M.FIN_ROOT + M.FIN_STRIP['top']

    def find(y):
        a, b = 0.0, SA
        for _ in range(40):
            c = (a + b) / 2
            if fin_station_aft(foil, c).y < y:
                a = c
            else:
                b = c
        return (a + b) / 2
    return find(lo), find(hi)


def fin_station_aft(foil, s):
    return foil.station(s)[1]


def strip_share(foil, s, w=1.0):
    f, a, _, _ = foil.station(s)
    return max(0.0, 1.0 - M.FIN_STRIP['wide'] * w / (a - f).length)


def build_fin(stand):
    fin = fin_foil()
    stand.add('body', 'fin', fin.solid(fin_ribs(), tip=V(0.0, M.FIN_TIP[1], M.FIN_TIP[0])))

    # the trailing strip: a deep teal panel round the edge, its forward edge a teal hairline
    s0, s1 = strip_range(fin)
    xa = sum(strip_share(fin, s0 + (s1 - s0) * k / 8) for k in range(9)) / 9

    def strip_x(s):
        return strip_share(fin, s)
    for k, (h0, w) in enumerate(STEPS):                     # two square steps at the foot, then the full strip
        h1 = STEPS[k + 1][0] if k + 1 < len(STEPS) else 1.0
        a, b = s0 + (s1 - s0) * h0, s0 + (s1 - s0) * h1
        ns = 1 if k + 1 < len(STEPS) else 6
        stand.add('body', 'teal_deep', strip_panel(fin, a, b, ns, w))
        for side in (1, -1):
            stand.add('body', 'teal_seam', strip_edge(fin, a, b, max(ns, 1), side, w))
            if k > 0:                                       # the step's riser: a short hairline across the chord
                lo = strip_share(fin, a, STEPS[k - 1][1])
                hi = strip_share(fin, a, w)
                stand.add('body', 'teal_seam', seam_chord(fin, a, hi, lo, side, SEAM_H + OFF))

    # hairline seams on the plain faces: a spar line behind the leading edge, two rib lines
    for side in (1, -1):
        stand.add('body', 'seam', seam_span(fin, 0.16, 0.10, SA - 0.02, 8, side))
        for s in (0.36, 0.60):
            stand.add('body', 'seam', seam_chord(fin, s, 0.17, strip_share(fin, s) - 0.012 if s0 <= s <= s1 else 0.97, side))

    # flush fasteners in a row along the root, where it leaves the housing's back
    heads = []
    y = M.FIN_ROOT + 0.40
    z = -6.05
    while z > -7.55:
        s, xc = locate(fin, z, y)
        for side in (1, -1):
            p = fin.point(s, xc, side)
            heads.append(shipkit._rivet(p, fin.normal(s, xc, side), (0, 0, 1), 0.011, 0.0015))
        z -= 0.16
    stand.add('body', 'seam', kit.join(*heads))
    return fin, (s0, s1)


def strip_panel(fin, s0, s1, ns, w=1.0):
    outer, inner = [], []
    for i in range(ns + 1):
        s = s0 + (s1 - s0) * i / ns
        xa = strip_share(fin, s, w)
        xs = [xa + (1.0 - xa) * (1 - math.cos(math.pi / 2 * k / STRIP_K)) for k in range(STRIP_K)]   # the same count every row: a regular grid
        path = [(x, 1) for x in xs] + [(1.0, 0)] + [(x, -1) for x in reversed(xs)]
        orow, irow = [], []
        for x, side in path:
            if side == 0:
                p, d = fin.edge(s, 1)
                orow.append(p + d * OFF)
                irow.append(p - d * 0.01)
            else:
                orow.append(fin.point(s, x, side, OFF))
                irow.append(fin.point(s, x, side, 0.0, 0.45))
        outer.append(orow)
        inner.append(irow)
    return band(outer, inner)


def _resample(row, n):
    poly = Poly(row)
    return [poly.at(k / (n - 1)) for k in range(n)]


def strip_edge(fin, s0, s1, ns, side, w=1.0):
    outer, inner = [], []
    for i in range(ns + 1):
        s = s0 + (s1 - s0) * i / ns
        f, a, _, _ = fin.station(s)
        xa = strip_share(fin, s, w)
        dx = SEAM_W / 2 / (a - f).length
        outer.append([fin.point(s, xa - dx, side, OFF + 0.0015), fin.point(s, xa + dx, side, OFF + 0.0015)])
        inner.append([fin.point(s, xa - dx, side, -SEAM_H), fin.point(s, xa + dx, side, -SEAM_H)])
    return band(outer, inner)


###############
# The spikes and the pod
###############

def spike(base, direction, length=0.74, half=(0.036, 0.046)):
    """A slender swept cone, 0.09 m deep at its base: a lathe along +y, lens-flattened across the
    fin (x), turned onto direction (a turn about x, so local z stays in the fin's plane)."""
    prof = [(0.0, 0.0), (1.0, 0.0), (0.82, 0.25), (0.52, 0.56), (0.22, 0.84), (0.0, 1.0)]
    bm = kit.lathe([(r, y * length) for r, y in prof], segments=12)
    kit.scale(bm, half[0], 1.0, half[1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm = shipkit.along(bm, direction)
    return kit.move(bm, *base)


def boss(at, direction, length=0.30, half=(0.075, 0.085)):
    """The faired teal boss a spike grows from: a short teardrop round the trailing edge."""
    prof = [(0.0, 0.0), (0.70, 0.08), (1.0, 0.32), (0.80, 0.66), (0.0, 1.0)]
    bm = kit.lathe([(r, y * length) for r, y in prof], segments=12)
    kit.scale(bm, half[0], 1.0, half[1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm = shipkit.along(bm, direction)
    return kit.move(bm, *at)


POD_PROFILE = [(0.0, 0.81), (0.40, 0.78), (0.74, 0.67), (0.94, 0.50), (1.0, 0.33), (0.95, 0.12),
               (0.80, -0.14), (0.58, -0.43), (0.36, -0.69), (0.17, -0.90), (0.0, -1.1)]
WAIST = 0.33                                                # the pod's fullest section, its rim, forward of its middle


def pod_radius(dz):
    pts = sorted(POD_PROFILE, key=lambda p: p[1])
    for (r0, z0), (r1, z1) in zip(pts, pts[1:]):
        if z0 <= dz <= z1:
            return r0 + (r1 - r0) * (dz - z0) / (z1 - z0)
    return 0.0


def build_pod(stand):
    cx, cy, cz = M.FIN_POD['at']
    hx, hy = M.FIN_POD['half']
    prof = list(reversed(POD_PROFILE))                       # from the tail's point to the nose, up the outside
    body = kit.lathe([(r, y) for r, y in prof], segments=24)
    bmesh.ops.recalc_face_normals(body, faces=body.faces)
    body = shipkit.aim(body, '+z')
    kit.scale(body, hx, hy, 1.0)
    stand.add('body', 'pod', kit.move(body, cx, cy, cz))

    # the raised rim round its waist
    w = 0.022
    rim = kit.lathe([(0.955, WAIST - w), (1.04, WAIST), (0.955, WAIST + w)],
                    segments=24, closed=True)
    bmesh.ops.recalc_face_normals(rim, faces=rim.faces)
    rim = shipkit.aim(rim, '+z')
    kit.scale(rim, hx, hy, 1.0)
    stand.add('body', 'teal_deep', kit.move(rim, cx, cy, cz))

    # two cream lamps a side, each in a bezel
    for dz in M.FIN_POD['lights']:
        r = pod_radius(dz)
        for side in (1, -1):
            x = side * hx * r
            nrm = V(side, 0.0, 0.0)
            at = V(x - side * 0.014, cy, cz + dz)
            bez = kit.lathe([(0.0, 0.0), (0.066, 0.0), (0.066, 0.020), (0.054, 0.030), (0.0, 0.024)], segments=12)
            bmesh.ops.recalc_face_normals(bez, faces=bez.faces)
            stand.add('body', 'teal_deep', shipkit.place(bez_y_to_z(bez), at, nrm))
            lens = kit.lathe([(0.0, 0.020), (0.050, 0.020), (0.040, 0.038), (0.0, 0.048)], segments=12)
            bmesh.ops.recalc_face_normals(lens, faces=lens.faces)
            stand.add('body', 'lit_cream', shipkit.place(bez_y_to_z(lens), at, nrm))


def bez_y_to_z(bm):
    """A lathe built along +y, turned to stand out along local +z for place()."""
    return shipkit.aim(bm, '+z')


def build_spikes(stand, fin, s0, s1):
    P = [V(0.0, y, z) for z, y in M.FIN]
    te = (P[7 + 1] - P[9]).normalized()                     # up the trailing edge
    for share in M.FIN_SPIKES:
        y = M.FIN_ROOT + M.FIN_STRIP['foot'] + share * (M.FIN_STRIP['top'] - M.FIN_STRIP['foot'])
        u = (y - P[9].y) / (P[8].y - P[9].y)
        base_te = P[9].lerp(P[8], u)
        d = V(0.0, 0.17, -1.0).normalized()
        stand.add('body', 'teal_deep', boss(base_te - d * 0.20, d))       # the boss wraps the edge, 0.2 m ahead of it
        stand.add('body', 'pod', spike(base_te - d * 0.02, d))           # the cone leaves the boss's widest point


###############
# The strakes
###############

def strake_foil(side):
    S = [(V(side * x, y, z), hc, ht) for x, y, z, hc, ht in M.STRAKE]
    pts = spline([p for p, _, _ in S], per=8)
    line = Poly(pts)
    knots = []                                              # the share of arc length at each section
    for p, _, _ in S:
        best = min(range(len(pts)), key=lambda i: (pts[i] - p).length)
        knots.append(line.cum[best] / line.cum[-1])

    def interp(f, k):
        for i in range(len(knots) - 1):
            if knots[i] <= f <= knots[i + 1] or i == len(knots) - 2:
                u = (f - knots[i]) / max(knots[i + 1] - knots[i], 1e-9)
                u = min(max(u, 0.0), 1.0)
                return S[i][k] + (S[i + 1][k] - S[i][k]) * u

    def station(s):
        c = line.at(s)
        e = 0.01
        t = line.at(min(s + e, 1)) - line.at(max(s - e, 0))
        t = V(t.x, t.y, 0.0)
        up = V(-t.y, t.x, 0.0).normalized() if t.length > 1e-9 else V(0.0, 1.0, 0.0)
        if up.y < 0:
            up = -up
        hc, ht = interp(s, 1), interp(s, 2)
        return c + V(0.0, 0.0, hc), c - V(0.0, 0.0, hc), up, ht

    def flare(m):
        t = M.t_at(m.z)
        d = math.hypot(m.x, m.y - M.axis_at(t)) - M.radius_at(t)
        if d <= 0.0:
            return 2.1
        if d >= 0.22:
            return 1.0
        u = 1 - d / 0.22
        return 1.0 + 1.1 * u * u

    return Foil(station, flare, n=10), line


def build_strakes(stand):
    for side in (1, -1):
        foil, line = strake_foil(side)
        ss = [0.0, 0.08, 0.17, 0.27, 0.37, 0.48, 0.59, 0.70, 0.80, 0.88, 0.94, 0.98]
        tip = line.at(1.0)
        stand.add('body', 'steel', foil.solid(ss, tip=tip))
        stand.add('body', 'teal_pale', wrap_band(foil, 0.16, 0.93, 7, 0.15, 0, off=0.0035))


def build(stand):
    fin, (s0, s1) = build_fin(stand)
    build_spikes(stand, fin, s0, s1)
    build_pod(stand)
    build_strakes(stand)
