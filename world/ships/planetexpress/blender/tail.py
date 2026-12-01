"""The Planet Express Ship's tail, node 'body': the tail fin on the roof with its bolted cream root
fairing, cream tip collar and red spike; the two lower fins, each a swept aerofoil blade seated in a
bolted cream root ring on the flank, ending in a cream heel collar and a red spike on the deck; the
engine: the cream bell flaring to a rolled rim with a raised hoop, the dark green neck with its
bolted joint flange, the dark face disc and the twenty nozzles (black tube, rolled tan collar, deep
bore with a floor).

Frame: the contract's (metres, +z the nose, +y up, deck y = 0, +x port). Every point on the hull is
placed through measures.py (on_top, fin_root, flank); nothing stands aft of z = -12.32, above
y = 8.71, wider than |x| = 4.02 or under the deck.

For the page:
- the roundel: each face of the tail fin is flat inside the square M.LOGO (middle z -5.2, y 7.01,
  2.32 m a side), standing at |x| = 0.246 (between 0.23 and 0.262); the page lays it at |x| = 0.272,
  facing +x on port and -x on starboard. No seam, bolt or step inside it.
- the burn: each nozzle's bore is open aft and at least 0.158 m in radius at z = -8.37 (the burn
  disc, facing aft, at M.nozzle_mouths()); its floor stands at z = -8.34 to -8.345.
- the PILOT LIGHT sign: nozzle index 10's bore is 0.171 m in radius at z = -8.52.
- the face: paint 'nozzle_face' is used by the face disc alone (aft face at z = -8.31, radius 1.565).
- nozzle mouths (the black tubes' rolled crowns) at z = -8.642; the tan collars sit at their feet on the face.
"""
import math

import bmesh
from mathutils import Vector

import kit
import measures as M

TAU = 2 * math.pi
NOZ = 24             # sides of a nozzle's visible rings
HID = 6              # sides of the tube's hidden inner ring (lip and bore use NOZ: 8 dented their shading)
BELL_SIDES = 40      # sides of the bell, the neck and the face
FIN_PTS = 7          # cosine stations per side of an aerofoil section (2 * FIN_PTS points a section)
FIN_TS = [0.0, 0.035, 0.12, 0.35, 0.6, 0.78, 0.9, 1.0]  # chord stations of a lower fin's section: flat faces, crisp edges
ENGINE = Vector((0.0, M.BELL_Y, 0.0))


def _smooth(v):
    v = min(1.0, max(0.0, v))
    return v * v * (3 - 2 * v)


def _basis(axis):
    w = Vector(axis).normalized()
    up = Vector((0, 1, 0)) if abs(w.y) < 0.9 else Vector((1, 0, 0))
    u = up.cross(w).normalized()
    return u, w.cross(u), w


def _zip(bm, a, b):
    """Faces between two rings (lists of verts, the same start angle); a pole is a one-vert ring."""
    na, nb = len(a), len(b)
    if na == 1 and nb == 1:
        return
    if na == nb:
        for j in range(na):
            k = (j + 1) % na
            bm.faces.new((a[j], a[k], b[k], b[j]))
        return
    if na == 1 or nb == 1:
        pole, ring = (a[0], b) if na == 1 else (b[0], a)
        for j in range(len(ring)):
            bm.faces.new((pole, ring[j], ring[(j + 1) % len(ring)]))
        return
    i = j = 0
    while i < na or j < nb:
        if j >= nb or (i < na and (i + 1) / na <= (j + 1) / nb):
            bm.faces.new((a[i % na], a[(i + 1) % na], b[j % nb]))
            i += 1
        else:
            bm.faces.new((a[i % na], b[(j + 1) % nb], b[j % nb]))
            j += 1


def _orient(bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def revolve(profile, centre, axis=(0, 0, 1), closed=False):
    """A solid turned about axis through centre: profile is (radius, distance along axis, sides);
    sides 1 (or radius 0) is a pole. closed joins the last ring to the first; otherwise an end that
    is not a pole is capped flat."""
    c = Vector(centre)
    u, v, w = _basis(axis)
    bm = bmesh.new()
    rings = []
    for r, h, n in profile:
        if n == 1 or r < 1e-9:
            rings.append([bm.verts.new(c + w * h)])
        else:
            rings.append([bm.verts.new(c + w * h + u * (r * math.cos(TAU * j / n)) + v * (r * math.sin(TAU * j / n))) for j in range(n)])
    for a, b in zip(rings, rings[1:]):
        _zip(bm, a, b)
    if closed:
        _zip(bm, rings[-1], rings[0])
    else:
        for ring in (rings[0], rings[-1]):
            if len(ring) > 2:
                bm.faces.new(ring)
    return _orient(bm)


def skin_rows(rows, closed_rows=False, cap=True):
    """A solid over rows of points (each a closed loop, all of one count)."""
    bm = bmesh.new()
    rings = [[bm.verts.new(Vector(p)) for p in row] for row in rows]
    for a, b in zip(rings, rings[1:]):
        _zip(bm, a, b)
    if closed_rows:
        _zip(bm, rings[-1], rings[0])
    elif cap:
        bm.faces.new(rings[0])
        bm.faces.new(rings[-1])
    return _orient(bm)


def rivet(at, normal, r=0.04, sink=0.02):
    """A domed rivet head standing proud along normal, its foot sunk: 12 sides rounding over into a
    low dome (the shading draws the ring under it)."""
    return revolve([(r, -sink, 12), (0.66 * r, 0.024, 12), (0.0, 0.031, 1)], at, normal)


def _aerofoil(t):
    """A thickness shape from 0 at the leading edge to 1 a third back, thin at the trailing edge."""
    y = 0.2969 * math.sqrt(t) - 0.1260 * t - 0.3516 * t * t + 0.2843 * t ** 3 - 0.1036 * t ** 4
    return y / 0.1001


def _ts():
    return [(1 - math.cos(math.pi * i / FIN_PTS)) / 2 for i in range(FIN_PTS + 1)]


def _slab(t):
    """A flat-faced blade's thickness: full over the middle, broken to a crisp leading edge over the
    first 12 % and tapered to a thin trailing edge over the last 28 %."""
    return min(1.0, (t / 0.12) ** 0.5, ((1 - t) / 0.28) ** 0.8)


def _section(points_on, half_at, ts=None):
    """A closed aerofoil loop: points_on(t, side) gives a point at chord t on face side (+1, -1)
    lifted by half_at(t)."""
    ts = ts or _ts()
    loop = [points_on(t, 1, half_at(t)) for t in ts]
    loop += [points_on(t, -1, half_at(t)) for t in reversed(ts[1:-1])]
    return loop


def _resample(points, count):
    """count points evenly along a polyline (smoothed by Catmull-Rom first)."""
    dense = []
    pts = [points[0]] + list(points) + [points[-1]]
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = (Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[i + 1]), Vector(pts[i + 2]))
        for k in range(8):
            t = k / 8
            dense.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    dense.append(Vector(points[-1]))
    lengths = [0.0]
    for a, b in zip(dense, dense[1:]):
        lengths.append(lengths[-1] + (b - a).length)
    out = []
    for k in range(count):
        s = lengths[-1] * k / (count - 1)
        i = max(1, min(len(dense) - 1, next((j for j, L in enumerate(lengths) if L >= s), len(dense) - 1)))
        f = (s - lengths[i - 1]) / ((lengths[i] - lengths[i - 1]) or 1.0)
        out.append(dense[i - 1].lerp(dense[i], f))
    return out


###############
# The tail fin
###############

def main_fin():
    rows = 10
    le = _resample(M.MAIN_FIN[0:8], rows)
    te = _resample([M.MAIN_FIN[i] for i in (15, 14, 13, 12, 11, 10, 9)], rows)
    le = [Vector((p.x, p.y + 0.12 * min(1.0, k / 3))) for k, p in enumerate(le)]  # the top edge stands 0.12 m over the outline, as today's rounded fin: tall 8.71
    logo = Vector((M.LOGO['z'], M.LOGO['y']))
    flat = 0.246                                                  # the roundel's face, half the fin's thickness
    out = []
    for k in range(rows):
        a, b = le[k], te[k]
        chord = (b - a).length

        def half_at(t, a=a, b=b, chord=chord):
            p = a.lerp(b, t)
            base = M.main_fin_thick(p.x) / 2 * max(_aerofoil(t), 0.0)
            base = max(base, 0.012 if t > 0.5 else 0.0)                      # a trailing edge 2.4 cm thin
            guard = _smooth(t * chord / 0.22) * _smooth((1 - t) * chord / 0.22)
            w = 1 - _smooth(((p - logo).length - 1.05) / 0.45)
            return base + (base * (1 - guard) + flat * guard - base) * w

        def on(t, side, h, a=a, b=b, k=k):
            p = a.lerp(b, t)
            z, y = p.x, p.y
            if k == 0:
                y = min(y, M.on_top(0.0, max(z, M.ZT))[1] - 0.35) if z > M.ZT else y
            return (side * h, y, z)

        out.append(_section(on, half_at))
    fin = skin_rows(out)
    tip = M.MAIN_TIP
    z0, z1 = tip['collar']
    collar = revolve([(tip['r'] - 0.016, z0 + 0.012, 24), (tip['r'], z0 - 0.01, 24), (tip['r'] - 0.012, z1 - 0.012, 24)],
                     (0.0, tip['y'], 0.0))
    spike = revolve([(tip['r'] - 0.016, z1 - 0.008, 24), (0.018, tip['spike'] + 0.018, 24), (0.0, tip['spike'], 1)], (0.0, tip['y'], 0.0))
    return fin, collar, spike


def main_root():
    """One cream saddle across the roof under the fin's root, 5 cm proud, filleted up the fin."""
    z0, z1 = M.MAIN_ROOT['z']
    rows = []
    for k in range(10):
        z = z0 + (z1 - z0) * k / 9
        w = 0.28 + 0.28 * math.sin(math.pi * k / 9) ** 0.55
        prof = [(-w, -0.03), (-w, 0.022), (-(w - 0.035), 0.05), (-0.15, 0.055), (-0.06, 0.13),
                (0.06, 0.13), (0.15, 0.055), (w - 0.035, 0.05), (w, 0.022), (w, -0.03)]
        rows.append([M.on_top(x, z, lift) for x, lift in prof])
    strip = skin_rows(rows)
    bolts = []
    for side in (1, -1):
        for i in range(3):
            z = -2.05 - 1.4 * i
            k = (z - z0) / (z1 - z0) * 9
            w = 0.28 + 0.28 * math.sin(math.pi * k / 9) ** 0.55
            x = side * (0.15 + (w - 0.035)) / 2
            at = M.on_top(x, z, 0.05)
            n = M.normal(z, M.angle_at(z, M.roof_at(x, z), side))
            bolts.append(rivet(at, n, 0.036))
    return strip, kit.join(*bolts)


###############
# The lower fins
###############

def _cr(a, b, c, d, t):
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)


FIN_OUT = 0.048  # how far the thinned blade's elbow stands out past FIN_SECTIONS, to keep today's span


def _fin_at(s):
    """A port lower fin's section at s (0 to 8 along FIN_SECTIONS), smoothly in between."""
    S = M.FIN_SECTIONS
    i = min(int(s), len(S) - 2)
    t = s - i
    q = [S[max(0, i - 1)], S[i], S[i + 1], S[min(len(S) - 1, i + 2)]]
    out = [_cr(q[0][j], q[1][j], q[2][j], q[3][j], t) for j in range(6)]
    out[0] += FIN_OUT * _smooth((s - 1.5) / 1.5) * (1 - _smooth((s - 4.3) / 0.9))  # the blade's elbow out to today's span, half 4.02; its foot stays on its rest
    return out


def _fin_tangent(s):
    a, b = _fin_at(max(0.0, s - 0.05)), _fin_at(min(8.0, s + 0.05))
    return Vector((b[0] - a[0], b[1] - a[1], b[2] - a[2])).normalized()


def _fin_loop(s):
    x, y, z, chord, thick, pitch = _fin_at(s)
    thick *= 0.72 + 0.28 * _smooth((s - 5.5) / 2.0)                    # a blade, not a trunk; full where the heel collar takes it
    c = Vector((0.0, math.sin(pitch), -math.cos(pitch)))
    t = _fin_tangent(s)
    t = (t - c * t.dot(c)).normalized()
    n = c.cross(t).normalized()
    mid = Vector((x, y, z))

    def on(tt, side, h):
        p = mid + c * (chord * (tt - 0.5)) + n * (side * h)
        return (p.x, max(p.y, 0.004), p.z)
    return _section(on, lambda tt: max(thick / 2 * _slab(tt), 0.012 if tt > 0.5 else 0.0), FIN_TS)


def _root_zy(a, grow):
    R = M.ROOT
    z = R['z'] + (R['long'] + grow) * math.cos(a)
    return z, R['y'] + (R['high'] + grow) * math.sin(a) + R['slope'] * (z - R['z'])


def lower_fin():
    """The port lower fin: blade, cream root ring and bolts, heel collar, red spike."""
    R = M.ROOT
    first = _fin_loop(0.0)
    root = []
    for p in first:                                               # the root row: the section's points carried onto the sunk oval
        dz = (p[2] - R['z']) / R['long']
        dy = (p[1] - R['y'] - R['slope'] * (p[2] - R['z'])) / R['high']
        root.append(M.fin_root(math.atan2(dy, dz), -0.09, -0.014, 1))
    rows = [root] + [_fin_loop(0.25 + (8.0 - 0.25) * (k / 8) ** 0.9) for k in range(9)]
    blade = skin_rows(rows)
    sect = [(0.135, -0.035), (0.12, 0.014), (0.046, 0.10), (-0.05, 0.035), (-0.06, -0.035)]
    ring = [[M.fin_root(TAU * k / 18, g, lift, 1) for g, lift in sect] for k in range(18)]
    flange = skin_rows(ring, closed_rows=True)
    bolts = []
    for i in range(R['bolts']):
        a = TAU * (i + 0.4) / R['bolts']
        z, y = _root_zy(a, 0.045)
        bolts.append(rivet(M.fin_root(a, 0.045, 0.085, 1), M.flank_normal(z, y, 1), 0.04, 0.03))
    end = Vector(M.FIN_SECTIONS[-1][:3])
    col = Vector(M.FIN_COLLAR)
    tip = Vector((M.TIPS[1][0], 0.025, M.TIPS[1][1]))
    axis = (col - end).normalized()
    L = (col - end).length
    collar = revolve([(0.170, -0.02, 24), (0.183, 0.012, 24), (0.170, L + 0.006, 24)], end, axis)
    ax2 = (tip - col).normalized()
    L2 = (tip - col).length
    spike = revolve([(0.158, -0.004, 24), (0.022, L2 - 0.012, 24), (0.0, L2, 1)], col, ax2)
    return blade, flange, kit.join(*bolts), collar, spike


###############
# The engine
###############

def engine():
    n = BELL_SIDES
    bell = revolve([(0.0, -6.55, 1), (1.17, -6.62, n), (1.29, -7.10, n),                  # out of the neck
                    (1.345, -7.125, n), (1.355, -7.27, n), (1.335, -7.30, n),                               # the raised band
                    (1.46, -7.64, n), (1.60, -8.06, n), (1.635, -8.10, n),                                  # the flare, the seam step behind the rim
                    (1.672, -8.29, n), (1.645, -8.37, n), (1.575, -8.345, n), (0.0, -8.30, 1)], ENGINE)                   # the rolled rim
    neck = revolve([(1.225, -5.95, n), (1.24, -6.47, n), (1.31, -6.49, n), (1.29, -6.67, n),
                    (1.10, -6.67, 8), (1.10, -5.95, 8)], ENGINE, closed=True)            # stepped: the dark ring, then the joint flange
    bolts = []
    for k in range(4):
        a = TAU * (k + 0.5) / 4
        at = ENGINE + Vector((1.29 * math.cos(a), 1.29 * math.sin(a), -6.565))
        bolts.append(rivet(at, (math.cos(a), math.sin(a), 0), 0.03, 0.03))
    face = revolve([(M.BELL_FACE['r'] - 0.005, -8.24, n), (M.BELL_FACE['r'] - 0.005, M.BELL_FACE['z'], n)], ENGINE)
    return bell, neck, kit.join(*bolts), face


def nozzles():
    r = M.NOZZLE['r']
    tubes, lips, bores = [], [], []
    for x, y in M.nozzle_mouths():
        c = (x, y, 0.0)
        tubes.append(revolve([(1.10 * r, -8.30, NOZ), (0.94 * r, -8.642, NOZ),         # the wall rolling over
                              (0.74 * r, -8.615, NOZ)], c, closed=True))                                      # into the bore, a half round
        lips.append(revolve([(1.16 * r, -8.30, NOZ), (1.155 * r, -8.345, NOZ), (0.96 * r, -8.30, HID)], c, closed=True))                # the narrow tan collar at the foot
        bores.append(revolve([(0.75 * r, -8.63, NOZ), (0.64 * r, -8.345, NOZ), (0.0, -8.34, 1), (0.88 * r, -8.30, HID)], c, closed=True))
    return kit.join(*tubes), kit.join(*lips), kit.join(*bores)


def build(stand):
    fin, collar, spike = main_fin()
    stand.add('body', 'fin', fin, smooth=60)
    stand.add('body', 'cream', collar)
    stand.add('body', 'stripe', spike)
    strip, heads = main_root()
    stand.add('body', 'cream', strip)
    stand.add('body', 'rim', heads, smooth=60)
    for side in (1, -1):
        parts = lower_fin()
        if side < 0:
            for bm in parts:
                kit.mirror(bm, 'x')
                _orient(bm)
        blade, flange, fheads, fcollar, fspike = parts
        stand.add('body', 'fin', blade, smooth=32)                  # the edges crisp, the faces two planes
        stand.add('body', 'cream', flange)
        stand.add('body', 'rim', fheads, smooth=60)
        stand.add('body', 'cream', fcollar)
        stand.add('body', 'stripe', fspike)
    bell, neck, nheads, face = engine()
    stand.add('body', 'bell', bell, smooth=24)
    stand.add('body', 'neck', neck, smooth=30)
    stand.add('body', 'rim', nheads, smooth=60)
    stand.add('body', 'nozzle_face', face, smooth=10)
    tube, lip, bore = nozzles()
    stand.add('body', 'nozzle', tube, smooth=75)
    stand.add('body', 'nozzle_lip', lip, smooth=50)
    stand.add('body', 'nozzle_bore', bore, smooth=50)
