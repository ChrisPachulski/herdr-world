# The Ranger's cab: the cockpit blister between z 0.30 and 4.10 with its ten panes, and the fourteen
# dorsal windows on the pale deck: every window of the ship, on node 'body'.
# Frame: the contract's (+z the nose, +y up, the deck at y 0, +x port), metres; measures.py has every
# fixed point (CAB, CAB_CROWN, PANES, DORSAL, WINDOW_FRAME, WINDOW_GLASS, deck_y).
# The cab skin is one smooth solid: each half section is a radial height field round a line under
# the deck, so the steep step between the windscreen and the side panes is a real face. Inside every
# pane's frame the skin lies 20 mm under the pane's plane; outside the frames it blends into a
# rounded blister whose crown is CAB_CROWN and whose foot sinks 5 cm into the deck. Every window is
# a frame 25 mm proud of the skin, a rubber gasket sloping from the frame's lip down to the glass, a
# flat 6 mm glass slab (top on the pane's plane, or 8 mm over the deck) and a row of bolt heads.
#
# For the page:
# - 'glass': 24 flat slabs, each top face one plane: the ten cab panes on M.PANES (mirrored), the
#   fourteen dorsal ones on the plane fitted over M.DORSAL's corners at M.deck_y, 8 mm up.
# - 'hull': the cab skin, left plain for today's warm plating; free faces: the spine between the
#   roof panes (x 0, z 0.5 to 3.0, about 0.3 m wide, facing up) and the side walls below the
#   shoulder panes (x about 1.5, z 1.0 to 3.6, facing out).
# - No livery points of its own; the sills under the front-low panes sit on the deck at z 4.10.
import math

import bmesh
from mathutils import Vector

import kit
import measures as M

K = 0.035                                          # how far blends reach between neighbouring forms
SKIN = -0.02                                       # the cab skin under a pane's plane
GLASS_T = 0.006                                    # the glass slab's thickness
LIP = 0.02                                         # the frame's inner lip outside the pane edge
BOLT_R = 0.006                                     # bolt head radius
BOLT_PITCH = 0.13


def _smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def _lerp(table, z):
    if z <= table[0][0]:
        return table[0][1]
    for (a, p), (b, q) in zip(table, table[1:]):
        if a <= z <= b:
            return p + (q - p) * (z - a) / (b - a)
    return table[-1][1]


# ---------------------------------------------------------------------------------------------
# The panes as planes.

class Pane:
    """A window: corners projected onto their own plane, in-plane frame (e1, e2, n), 2D outline."""

    def __init__(self, corners, width, sides=None):
        pts = [Vector(c) for c in corners]
        n = Vector((0, 0, 0))
        for a, b in zip(pts, pts[1:] + pts[:1]):
            n += a.cross(b)
        n.normalize()
        if n.y < 0:
            n = -n
        c = sum(pts, Vector()) / len(pts)
        e1 = (pts[1] - pts[0])
        e1 = (e1 - n * e1.dot(n)).normalized()
        e2 = n.cross(e1)
        self.n, self.c, self.e1, self.e2 = n, c, e1, e2
        self.poly = [((p - c).dot(e1), (p - c).dot(e2)) for p in pts]
        if _area(self.poly) < 0:                   # anticlockwise seen from outside
            self.e2 = -e2
            self.poly = [(u, -v) for u, v in self.poly]
        self.width = width
        self.sides = sides or [width] * len(self.poly)

    def at(self, u, v, h):
        return self.c + self.e1 * u + self.e2 * v + self.n * h

    def local(self, p):
        d = Vector(p) - self.c
        return d.dot(self.e1), d.dot(self.e2), d.dot(self.n)


def _area(poly):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(poly, poly[1:] + poly[:1])) / 2


def _offset(poly, ds):
    """A convex anticlockwise polygon with each edge pushed out by its own distance."""
    lines = []
    for i, (a, b) in enumerate(zip(poly, poly[1:] + poly[:1])):
        dx, dy = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(dx, dy)
        nx, ny = dy / ln, -dx / ln
        d = ds[i] if isinstance(ds, (list, tuple)) else ds
        lines.append(((a[0] + nx * d, a[1] + ny * d), (dx, dy)))
    out = []
    for i in range(len(lines)):
        (p, r), (q, s) = lines[i - 1], lines[i]
        den = r[0] * s[1] - r[1] * s[0]
        t = ((q[0] - p[0]) * s[1] - (q[1] - p[1]) * s[0]) / den
        out.append((p[0] + r[0] * t, p[1] + r[1] * t))
    return out


def _rounded(poly, frac=0.16):
    """Every corner cut at frac of its edges and rounded: three points a corner."""
    out = []
    m = len(poly)
    for i in range(m):
        p, c, q = poly[i - 1], poly[i], poly[(i + 1) % m]
        a = (c[0] + (p[0] - c[0]) * frac, c[1] + (p[1] - c[1]) * frac)
        b = (c[0] + (q[0] - c[0]) * frac, c[1] + (q[1] - c[1]) * frac)
        mid = (0.25 * a[0] + 0.5 * c[0] + 0.25 * b[0], 0.25 * a[1] + 0.5 * c[1] + 0.25 * b[1])
        out += [a, mid, b]
    return out


def _cut(poly, frac=0.16):
    """Every corner cut at frac of its edges: two points a corner (the gasket's and glass's edge)."""
    out = []
    m = len(poly)
    for i in range(m):
        p, c, q = poly[i - 1], poly[i], poly[(i + 1) % m]
        out += [(c[0] + (p[0] - c[0]) * frac, c[1] + (p[1] - c[1]) * frac),
                (c[0] + (q[0] - c[0]) * frac, c[1] + (q[1] - c[1]) * frac)]
    return out


def _outside(poly, u, v):
    """Distance of (u, v) outside a convex anticlockwise polygon (negative inside)."""
    worst = -1e9
    for a, b in zip(poly, poly[1:] + poly[:1]):
        dx, dy = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(dx, dy)
        worst = max(worst, ((u - a[0]) * dy - (v - a[1]) * dx) / ln)
    return worst


def _cab_panes():
    """The ten cab panes. Frames are narrower where the windscreen steps down to the shoulder."""
    wide = {'roof-aft': 0.085, 'roof-fore': 0.085, 'front-high': 0.08, 'shoulder': 0.07, 'front-low': 0.065}
    panes = []
    for name, corners in M.PANES.items():
        for side in (1, -1):
            pts = corners if side == 1 else M.mirror(corners)
            p = Pane(pts, wide[name])
            sides = [p.width] * 4
            if name in ('front-high', 'shoulder', 'front-low'):
                sides = [min(s, 0.05) for s in sides]
            p.sides = sides
            p.name = name
            panes.append(p)
    return panes


# ---------------------------------------------------------------------------------------------
# The cab skin.

FOOT = [(0.30, 1.30), (0.80, 1.40), (2.00, 1.58), (3.00, 1.68), (3.60, 1.70), (3.95, 1.45), (4.10, 1.20)]


def _crown(z):
    pts = M.CAB_CROWN
    if z < pts[0][0]:
        t = (z - M.CAB[0]) / (pts[0][0] - M.CAB[0])
        lo = M.deck_y(0.0, M.CAB[0]) - 0.05
        return lo + (pts[0][1] + 0.015 - lo) * _smooth(t)
    if z >= pts[-1][0]:
        return M.deck_y(0.0, z) - 0.05
    return max(_lerp(pts, z), M.deck_y(0.0, z) + 0.015)


def _env_y(x, z):
    """The blister without its panes: a flat-roofed section with rounded shoulders standing on the
    foot's level, faired down into the deck over its aft 0.4 m and its fore 0.2 m."""
    w = _lerp(FOOT, z)
    deck = M.deck_y(x, z) - 0.05
    foot = M.deck_y(w, z) - 0.05
    u = min(1.0, abs(x) / w)
    full = foot + (max(_crown(z), foot) - foot) * (1 - u ** 4) ** (1 / 2.2)
    fair = _smooth((z - M.CAB[0]) / 0.40) * _smooth((M.CAB[1] - z) / 0.20)
    return max(deck, deck + fair * (full - deck)) if u < 1 else deck


def _centre(z):
    w = _lerp(FOOT, z) + 0.1
    return min(M.deck_y(0.0, z) - 0.35, M.deck_y(w, z) - 0.3)


def _ray(theta, z):
    return Vector((math.sin(theta), math.cos(theta), 0.0))


def _cross(f, lo, hi, steps=28):
    """The first r in [lo, hi] where f(r) changes sign from positive (inside) to negative."""
    a, b = lo, hi
    if f(b) > 0:
        return b
    for _ in range(steps):
        m = (a + b) / 2
        if f(m) > 0:
            a = m
        else:
            b = m
    return (a + b) / 2


def _skin_r(theta, z, panes):
    o = Vector((0.0, _centre(z), z))
    d = _ray(theta, z)

    def below_env(r):
        p = o + d * r
        return _env_y(p.x, z) - p.y

    def below_deck(r):
        p = o + d * r
        return M.deck_y(p.x, z) - 0.05 - p.y

    r_env = _cross(below_env, 0.0, 3.5)
    best_w, best_r = 0.0, 0.0
    for p in panes:
        dn = d.dot(p.n)
        if dn <= 1e-4:
            continue
        r = (p.c + p.n * SKIN - o).dot(p.n) / dn
        if r <= 0:
            continue
        u, v, _ = p.local(o + d * r)
        out = _outside(_offset(p.poly, p.sides), u, v)
        w = 1.0 - _smooth((out - 0.005) / 0.06)
        if w > best_w + 1e-6 or (w > 0 and abs(w - best_w) <= 1e-6 and r > best_r):
            best_w, best_r = w, r                  # where two frames overlap the outer pane wins: a step
    r = best_w * best_r + (1 - best_w) * r_env
    r_deck = _cross(below_deck, 0.0, 3.5)
    return max(r, r_deck)


ZS = [0.30, 0.42, 0.56, 0.72, 0.90, 1.10, 1.32, 1.55, 1.75, 1.86, 1.96, 2.15, 2.38, 2.58, 2.74, 2.92, 3.10,
      3.28, 3.46, 3.62, 3.76, 3.86, 3.92, 3.98, 4.03, 4.07, 4.10]
HALF = 13                                          # columns each side of the crown


def _theta_max(z):
    w = _lerp(FOOT, z) + 0.08
    return math.atan2(w, M.deck_y(w, z) - 0.05 - _centre(z))


def cab_skin(panes):
    bm = bmesh.new()
    rows = []
    for z in ZS:
        tm = _theta_max(z)
        ring = []
        for j in range(-HALF, HALF + 1):
            t = j / HALF
            th = tm * math.copysign(abs(t) ** 0.9, t)
            if z in (ZS[0], ZS[-1]) or abs(j) == HALF:
                o = Vector((0.0, _centre(z), z))
                d = _ray(th, z)
                r = _cross(lambda r: M.deck_y((o + d * r).x, z) - 0.05 - (o + d * r).y, 0.0, 3.5)
            else:
                r = _skin_r(th, z, panes)
            p = Vector((0.0, _centre(z), z)) + _ray(th, z) * r
            ring.append(bm.verts.new(p))
        rows.append(ring)
    for a, b in zip(rows, rows[1:]):
        for j in range(len(a) - 1):
            bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    out = sum(f.normal.dot(f.calc_center_median() - Vector((0.0, _centre(f.calc_center_median().z), f.calc_center_median().z))) for f in bm.faces)
    if out < 0:                                    # open underneath (the deck opens under it for the cockpit):
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])  # recalc on an open skin may face it inward
    return bm


# ---------------------------------------------------------------------------------------------
# A window.

def _ring(bm, pane, pts, h):
    return [bm.verts.new(pane.at(u, v, h)) for u, v in pts]


def _bridge(bm, rings, close=True):
    m = len(rings[0])
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if close else [])
    for a, b in pairs:
        for i in range(m):
            k = (i + 1) % m
            bm.faces.new((a[i], a[k], b[k], b[i]))


def window(pane, skin_h, glass_top, bottom):
    """{'frame', 'gasket', 'glass', 'bolts'} round one pane: frame top skin_h + 25 mm."""
    top = skin_h + M.WINDOW_FRAME
    ch = 0.008
    sides = pane.sides
    outer = _rounded(_offset(pane.poly, sides), 0.2)
    lip = _rounded(_offset(pane.poly, LIP), 0.18)
    edge = _rounded(pane.poly, 0.16)

    fr = bmesh.new()
    rings = [_ring(fr, pane, outer, bottom), _ring(fr, pane, outer, top - ch),
             _ring(fr, pane, lip, top), _ring(fr, pane, lip, bottom)]  # the top slopes 8 mm out to its rim
    _bridge(fr, rings)
    bmesh.ops.recalc_face_normals(fr, faces=fr.faces)

    ga = bmesh.new()
    rings = [_ring(ga, pane, _cut(_offset(pane.poly, LIP + 0.008), 0.18), top - 0.004),
             _ring(ga, pane, _cut(_offset(pane.poly, -0.006), 0.16), glass_top - 0.0015),
             _ring(ga, pane, _cut(_offset(pane.poly, LIP + 0.008), 0.18), glass_top - 0.012)]
    _bridge(ga, rings)
    bmesh.ops.recalc_face_normals(ga, faces=ga.faces)

    gl = bmesh.new()
    g = _cut(_offset(pane.poly, 0.012), 0.16)
    t = _ring(gl, pane, g, glass_top)
    b = _ring(gl, pane, g, glass_top - GLASS_T)
    gl.faces.new(t)
    gl.faces.new(b[::-1])
    _bridge(gl, [t, b], close=False)
    bmesh.ops.recalc_face_normals(gl, faces=gl.faces)

    bo = bmesh.new()
    mid = _offset(pane.poly, (LIP + sum(sides) / len(sides)) / 2)
    for i, (a, c) in enumerate(zip(mid, mid[1:] + mid[:1])):
        ln = math.hypot(c[0] - a[0], c[1] - a[1])
        n = max(2, min(6, round(0.62 * ln / BOLT_PITCH) + 1))
        for k in range(n):
            s = 0.19 + 0.62 * k / (n - 1)
            u, v = a[0] + (c[0] - a[0]) * s, a[1] + (c[1] - a[1]) * s
            _bolt(bo, pane, u, v, top)
    bmesh.ops.recalc_face_normals(bo, faces=bo.faces)
    return {'frame': fr, 'gasket': ga, 'glass': gl, 'bolts': bo}


def _bolt(bm, pane, u, v, top):
    """A low three-sided head: reads as a round boss at arm's reach, four triangles."""
    tip = bm.verts.new(pane.at(u, v, top + 0.004))
    base = [bm.verts.new(pane.at(u + BOLT_R * math.cos(a), v + BOLT_R * math.sin(a), top - 0.002))
            for a in (0.3, 0.3 + math.tau / 3, 0.3 + 2 * math.tau / 3)]
    for i in range(3):
        bm.faces.new((base[i], base[(i + 1) % 3], tip))
    bm.faces.new(base[::-1])


def _deepest(pane, pts, h_ref, skin):
    """How far below h_ref the skin goes under the points (in the pane's own frame)."""
    low = 0.0
    for u, v in pts:
        p = pane.at(u, v, 0.0)
        y = skin(p.x, p.z)
        low = min(low, (y - p.y) * pane.n.y - h_ref)
    return low


# ---------------------------------------------------------------------------------------------
# Dorsal windows.

def _dorsal_panes():
    panes = []
    for quad in M.DORSAL:
        for side in (1, -1):
            pts = quad if side == 1 else [(-x, z) for x, z in reversed(quad)]
            corners = [(x, M.deck_y(x, z), z) for x, z in pts]
            size = min(math.dist(pts[0], pts[1]), math.dist(pts[1], pts[2]))
            p = Pane(corners, 0.075 if size > 0.75 else 0.06)
            hi = -1.0
            lo = 1.0
            ring = _offset(p.poly, p.width + 0.01)
            for s in range(0, 9):
                for t in range(0, 9):
                    a, b = s / 8, t / 8
                    q = [ring[0][k] * (1 - a) * (1 - b) + ring[1][k] * a * (1 - b) + ring[2][k] * a * b + ring[3][k] * (1 - a) * b
                         for k in (0, 1)]
                    w = p.at(q[0], q[1], 0.0)
                    dy = (M.deck_y(w.x, w.z) - w.y) * p.n.y
                    hi, lo = max(hi, dy), min(lo, dy)
            p.c = p.c + p.n * hi
            p.sag = hi - lo
            panes.append(p)
    return panes


# ---------------------------------------------------------------------------------------------
# Seams and sills.

def _ribbon(points, up=0.0025, width=0.007, sink=0.01):
    """A hairline seam along points lying on the skin: a thin closed strip."""
    bm = bmesh.new()
    rows = []
    for i, p in enumerate(points):
        a = points[max(0, i - 1)]
        b = points[min(len(points) - 1, i + 1)]
        t = (Vector(b) - Vector(a)).normalized()
        n = Vector((0, 1, 0))
        s = t.cross(n).normalized() * (width / 2)
        p = Vector(p)
        rows.append([bm.verts.new(p - s - n * sink), bm.verts.new(p - s + n * up),
                     bm.verts.new(p + s + n * up), bm.verts.new(p + s - n * sink)])
    for a, b in zip(rows, rows[1:]):
        for i in range(4):
            k = (i + 1) % 4
            bm.faces.new((a[i], a[k], b[k], b[i]))
    bm.faces.new(rows[0][::-1])
    bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def build(stand):
    panes = _cab_panes()

    def skin_y(x, z):
        """The skin's height straight above (x, z), found along the cab's own ray."""
        o = Vector((0.0, _centre(z), z))
        th = math.atan2(x, 1.0)
        for _ in range(3):
            r = _skin_r(th, z, panes)
            p = o + _ray(th, z) * r
            th = math.atan2(x, max(0.05, p.y - o.y))
        return p.y

    stand.add('body', 'hull', cab_skin(panes))

    report = []
    for p in panes:
        outer = _offset(p.poly, p.sides)
        low = _deepest(p, outer + p.poly, SKIN, skin_y)
        shapes = window(p, SKIN, 0.0, SKIN + min(-0.012, low - 0.012))
        report.append((p.name, round(low, 3)))
        stand.add('body', {'frame': 'frame', 'gasket': 'rubber', 'glass': 'glass', 'bolts': 'fastener'}, shapes)
    print('CAB FRAMES deepest skin under frame', report)

    for p in _dorsal_panes():
        shapes = window(p, 0.0, M.WINDOW_GLASS, -(p.sag + 0.012))
        stand.add('body', {'frame': 'frame', 'gasket': 'rubber', 'glass': 'glass', 'bolts': 'fastener'}, shapes)

    for side in (1, -1):
        c = M.PANES['front-low']
        x0, x1 = sorted((side * c[3][0], side * c[2][0]))
        sill = kit.box(x1 - x0 + 0.04, 0.045, 0.05, at=((x0 + x1) / 2, M.deck_y((x0 + x1) / 2, 4.12) + 0.012, 4.115), bevel=0.006)
        stand.add('body', 'rubber', sill)

    roof = []
    for i in range(15):
        x = -1.25 + 2.5 * i / 14
        z = 1.90 - 0.10 * max(0.0, abs(x) - 0.25) / 0.71
        roof.append((x, skin_y(x, z), z))
    stand.add('body', 'seam', _ribbon(roof))
    for side in (1, -1):
        line = []
        for i in range(9):
            t = i / 8
            z = 0.85 + 2.0 * t
            x = side * (1.22 + 0.10 * t)
            line.append((x, skin_y(x, z), z))
        stand.add('body', 'seam', _ribbon(line))
