"""The Planet Express Ship's tail, node 'body': the tail fin on the roof with its bolted cream root
fairing, cream tip collar and red spike; the two lower fins, each a swept aerofoil blade seated in a
bolted cream root ring on the flank, ending in a cream heel collar and a red spike on the deck; the
engine: the short cream dome turning over a rolled rim, the dark green neck with an
inked edge, the dark face disc and the twenty nozzles (black tube, shaded inner lip, deep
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
- nozzle mouths (the black tubes' rolled crowns) at z = -8.642; the lip returns inside the bore.
"""
import math
import numpy as np

import bmesh
from mathutils import Vector

import kit
import measures as M

TAU = 2 * math.pi
NOZ = 20             # sides of a nozzle's visible rings
BELL_SIDES = 52      # sides of the bell, the neck and the face
FIN_PTS = 7          # cosine stations per side of an aerofoil section (2 * FIN_PTS points a section)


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
    leading = [(-1.46,5.85),(-2.70,6.51),(-4.48,7.67),(-5.43,8.064),
               (-6.60,8.154),(-8.3,8.235),(-10.1,8.308),(-11.76,8.36914)]
    trailing = [(-6.12,4.96),(-6.52,5.4),(-7.09,6.18),(-7.97,6.58),
                (-8.94,6.95),(-9.90,7.325),(-10.94,7.706),(-11.76,8.075)]
    rows = []
    for i in range(28):
        span = 7*i/27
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
    centre = (0,8.215,-11.69)
    collar = revolve([(.149,0,16),(.152,.04,16),(.145,.206,16),(.135,.243,16)],centre,axis)
    spike = revolve([(.135,.24,16),(.123,.34,16),(.090,.49,16),(.044,.595,16),(0,.63,1)],centre,axis)
    bands = [revolve([(.154,d,16),(.154,d+.021,16),(.143,d+.021,16),(.143,d,16)],
                      centre,axis,closed=True) for d in (.012,.211)]
    return fin, collar, spike, kit.join(*bands)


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

def lathe(profile, sides, x=0.0, y=M.BELL_Y):
    """Turn a skin, following the outside aft then returning down the bore.

    Split only at a paint change. Adjacent colours meet on identical vertices.
    Heights on the bell chart let the arch bend from the body to the jet axis.
    """
    theta = TAU * np.arange(sides) / sides
    cosine, sine = np.cos(theta), np.sin(theta)
    pieces = {}
    previous = None
    prior_paint = None
    prev = None
    for paint, radius, z, *height in profile:
        centre = height[0] if height else y
        points = [(x + radius*u, centre + radius*v, z)
                  for u,v in zip(cosine, sine)] if radius else [(x, centre, z)]
        if paint not in pieces:
            pieces[paint] = bmesh.new()
        bm = pieces[paint]
        if previous is not None:
            if prev is None or paint != prior_paint:
                prev = [bm.verts.new(point) for point in previous]
            row = [bm.verts.new(point) for point in points]
            if radius:
                _zip(bm, row, prev)
            else:
                for i,vertex in enumerate(prev):
                    bm.faces.new((vertex, row[0], prev[(i+1) % sides]))
            prev = row
        previous = points
        prior_paint = paint
    for bm in pieces.values():
        bm.normal_update()
    return pieces


def engine():
    # The common loft lifts the stern at its junction with the crown. Drop the
    # forward shoulder in the section chart to meet the low row of jets.
    # Carry the band across the green throat and turn the enamel around the
    # disc with an ink line on either side of the cream lip.
    profile = [
        ('neck', 1.18, -5.82, 3.84),
        ('neck', 1.24, -6.00, 3.78),
        ('ink', 1.239, -6.035, 3.76),
        ('neck', 1.21, -6.18, 3.63),
        ('neck', 1.151, -6.37, 3.40),
        ('ink', 1.159, -6.41, 3.37),
        ('bell', 1.285, -6.60, 3.355),
        ('bell', 1.51, -6.87, 3.385),
        ('bell', 1.636, -7.17, 3.50),
        ('bell', 1.697, -7.50, 3.68),
        ('bell', 1.714, -7.84, 3.815),
        ('bell', 1.695, -8.085, 3.91),
        ('ink', 1.693, -8.113, 3.92),
        ('bell', 1.684, -8.20, 3.95),
        ('bell', 1.672, -8.30),
        ('bell', 1.632, -8.361),
        ('bell', 1.585, -8.364),
        ('ink', 1.561, -8.356),
        ('ink', 1.556, -8.31),
        ('nozzle_face', 0., M.BELL_FACE['z']),
    ]
    return lathe(profile, 28 if kit.FAR else BELL_SIDES)


def nozzles():
    # The outer barrel's first and last stations define its bounding centre.
    # Both LODs retain those mounts. Ink rolls onto the lip, then a drawn
    # dark return leads down the throat to a flat recessed floor.
    foot = (1.010, -8.30)
    crown = (.96, -8.642)
    profile = [
        ('nozzle', *foot), ('nozzle', 1.000, -8.56), ('nozzle', .952, -8.615),
        ('nozzle', *crown), ('ink', .914, -8.642),
        ('nozzle_lip', .789, -8.636),
        ('nozzle_lip', .702, -8.415),
        ('nozzle_bore', .692, -8.345), ('nozzle_bore', 0, -8.345)
    ]
    if kit.FAR:
        profile = [profile[i] for i in (0, 3, 4, 6, 8)]
    scale = M.NOZZLE['r']
    sections = [(key, scale*r, z) for key,r,z in profile]
    parts = {}
    for x,y in M.nozzle_mouths():
        for paint, bm in lathe(sections, 9 if kit.FAR else NOZ, x, y).items():
            parts.setdefault(paint, []).append(bm)
    return {name:kit.join(*pieces) for name,pieces in parts.items()}


def build(stand):
    fin, collar, spike, keyline = main_fin()
    stand.add('body', 'ink', keyline)
    stand.add('body', 'fin', fin, smooth=82)
    stand.add('body', 'cream', collar)
    stand.add('body', 'stripe', spike)
    for paint, mesh in engine().items():
        stand.add('body', paint, mesh, smooth=45)
    for paint, mesh in nozzles().items():
        stand.add('body', paint, mesh, smooth=40, near=True)
