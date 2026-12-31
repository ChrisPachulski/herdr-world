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
import numpy as np

import bmesh
from mathutils import Vector

import kit
import measures as M

TAU = 2 * math.pi
NOZ = 15             # sides of a nozzle's visible rings
HID = 6              # sides of the tube's hidden inner ring (lip and bore use NOZ: 8 dented their shading)
BELL_SIDES = 52      # sides of the bell, the neck and the face
FIN_PTS = 7          # cosine stations per side of an aerofoil section (2 * FIN_PTS points a section)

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
    """A domed rivet head standing proud along normal, its foot sunk: 7 sides rounding over into a
    low dome (the shading draws the ring under it)."""
    return revolve([(r, -sink, 7), (0.66 * r, 0.024, 7), (0.0, 0.031, 1)], at, normal)


def _aerofoil(t):
    """A thickness shape from 0 at the leading edge to 1 a third back, thin at the trailing edge."""
    y = 0.2969 * math.sqrt(t) - 0.1260 * t - 0.3516 * t * t + 0.2843 * t ** 3 - 0.1036 * t ** 4
    return y / 0.1001


def _ts():
    return [(1 - math.cos(math.pi * i / FIN_PTS)) / 2 for i in range(FIN_PTS + 1)]


def _section(points_on, half_at, ts=None):
    """A closed aerofoil loop: points_on(t, side) gives a point at chord t on face side (+1, -1)
    lifted by half_at(t)."""
    ts = ts or _ts()
    loop = [points_on(t, 1, half_at(t)) for t in ts]
    loop += [points_on(t, -1, half_at(t)) for t in reversed(ts[1:-1])]
    return loop


def main_fin():
    # A common span parameter keeps both edges monotone around the badge.
    leading = [(-1.46,5.72),(-2.70,6.59),(-4.48,7.82),(-5.43,8.153),
               (-6.60,8.175),(-8.3,8.24),(-10.1,8.309),(-11.76,8.36914)]
    trailing = [(-6.12,4.96),(-6.68,5.62),(-7.39,6.35),(-8.13,6.78),
                (-9.02,7.12),(-9.90,7.385),(-10.94,7.79),(-11.76,8.075)]
    rows = []
    for i in range(18):
        span = 7*i/17
        front, back = section_at(leading, span), section_at(trailing, span)
        def surface(t, side, h):
            z,y = front+(back-front)*t
            return side*h, y, z

        def thickness(t):
            z,y = front+(back-front)*t
            # Leave the entire printed disc on a planar landing.
            disc = 1-_smooth((math.hypot(z-M.LOGO['z'],y-M.LOGO['y'])-1.13)/.34)
            foil = (.26-.17*span/7)*_aerofoil(t)
            edge = _smooth(min(t,1-t)*np.linalg.norm(back-front)/.24)
            return foil + (.246-foil)*edge*disc
        rows.append(_section(surface, thickness))
    fin = skin_rows(rows)
    tip = M.MAIN_TIP
    axis = (0,0,-1)
    centre = (0,8.217,-11.69)
    collar = revolve([(.15,0,12),(.152,.04,12),(.133,.23,12)],centre,axis)
    spike = revolve([(.133,.225,12),(.079,.405,12),(.011,.614,12),(0,.63,1)],centre,axis)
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
# Span interpolation for the dorsal blade
###############

def _cr(a, b, c, d, t):
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)


def section_at(chart, s):
    i = min(int(s), len(chart)-2)
    a,b,c,d = [np.array(chart[max(0,min(j,len(chart)-1))]) for j in range(i-1,i+3)]
    return _cr(a,b,c,d,s-i)


###############
# The engine
###############

def engine():
    n = BELL_SIDES
    # Round the shoulder out of the neck, then turn the lip back over the recessed disc.
    bell = revolve([(0, -6.55, 1), (1.19, -6.61, n), (1.31, -6.87, n),
                    (1.41, -7.21, n), (1.49, -7.60, n), (1.596, -8.08, n),
                    (1.63, -8.14, n), (1.66, -8.245, n), (1.65, -8.33, n),
                    (1.61, -8.37, n), (1.565, -8.36, n), (1.545, -8.26, n),
                    (0, -8.22, 1)], ENGINE)                   # the rolled rim
    neck = revolve([(1.225, -5.95, n), (1.24, -6.47, n), (1.31, -6.49, n), (1.29, -6.67, n),
                    (1.10, -6.67, 8), (1.10, -5.95, 8)], ENGINE, closed=True)            # stepped: the dark ring, then the joint flange
    bolts = []
    for k in range(4):
        a = TAU * (k + 0.5) / 4
        at = ENGINE + Vector((1.29 * math.cos(a), 1.29 * math.sin(a), -6.565))
        bolts.append(rivet(at, (math.cos(a), math.sin(a), 0), 0.03, 0.03))
    face = revolve([(M.BELL_FACE['r'] - 0.005, -8.24, n), (M.BELL_FACE['r'] - 0.005, M.BELL_FACE['z'], n)], ENGINE)
    return bell, neck, kit.join(*bolts), face


def distant_mouths():
    """One continuous section per jet, split at the two paint breaks."""
    rings = ([], [], [])
    n = 9
    for x, y in M.nozzle_mouths():
        for parts, section in zip(rings, (
                [(1.103, -8.355), (.997, -8.642), (.77, -8.642)],
                [(1.15, -8.30), (1.128, -8.36)],
                [(.77, -8.642), (.68, -8.34), (0, -8.34)])):
            bm = bmesh.new()
            prev = None
            for scale, z in section:
                r = M.NOZZLE['r'] * scale
                row = [bm.verts.new((x + r * math.cos(TAU*i/n), y + r * math.sin(TAU*i/n), z))
                       for i in range(n if r else 1)]
                if prev:
                    _zip(bm, row, prev)
                prev = row
            bm.normal_update()
            parts.append(bm)
    return tuple(kit.join(*parts) for parts in rings)


def nozzles():
    r = M.NOZZLE['r']
    tubes, lips, bores = [], [], []
    for x, y in M.nozzle_mouths():
        c = (x, y, 0.0)
        # The mouth has a rolled highlight, a narrow ink line and a recessed cup.
        tubes.append(revolve([(1.075*r, -8.30, NOZ), (1.0*r, -8.60, NOZ),
                              (0.94*r, -8.642, NOZ), (0.76*r, -8.642, NOZ),
                              (0.742*r, -8.61, NOZ)], c, closed=True))
        lips.append(revolve([(1.12*r, -8.30, NOZ), (1.10*r, -8.36, NOZ),
                             (1.02*r, -8.30, HID)], c, closed=True))
        bores.append(revolve([(0.765*r, -8.633, NOZ), (0.672*r, -8.345, NOZ),
                              (0, -8.34, 1), (0.88*r, -8.30, HID)], c, closed=True))
    return kit.join(*tubes), kit.join(*lips), kit.join(*bores)


def build(stand):
    fin, collar, spike = main_fin()
    stand.add('body', 'fin', fin, smooth=82)
    stand.add('body', 'cream', collar)
    stand.add('body', 'stripe', spike)
    strip, heads = main_root()
    stand.add('body', 'cream', strip)
    stand.add('body', 'rim', heads, smooth=60)
    bell, neck, nheads, face = engine()
    stand.add('body', 'bell', bell, smooth=24)
    stand.add('body', 'neck', neck, smooth=30)
    stand.add('body', 'rim', nheads, smooth=60)
    stand.add('body', 'nozzle_face', face, smooth=10)
    tube, lip, bore = distant_mouths() if kit.FAR else nozzles()
    stand.add('body', 'nozzle', tube, smooth=75, near=True)
    stand.add('body', 'nozzle_lip', lip, smooth=50, near=True)
    stand.add('body', 'nozzle_bore', bore, smooth=50, near=True)
