# The berth of the USS Enterprise NCC-1701 (Star Trek, 2009): what stays on the deck when the ship
# leaves. The cradle the hull lies in (it has no gear and never touches the deck): a low steel base
# frame and two trestles, each a curved I-section saddle beam (top flange, web, bottom flange, ends
# rounded) under a dark liner that follows the secondary hull's belly 1 cm short of its skin, on a
# chamfered column with a bolted flange foot and a clevis and pin under the beam, splayed tube legs
# with gussets at both ends, pins through their heads and bolted feet, and a tube cross-tie. The
# front saddle's band ends GAP (10 cm) aft of the deflector housing's ring, so it is centred aft of
# its measure (M.SADDLES z 0.79); the rear one is centred on its measure.
# The transporter pad: a 48-sided disc with a bevelled rim, a socket groove where the page's lamps
# sit, a bolt circle and the flat top plate. Its control stand: a bolted foot, a bevelled housing,
# a vent on its back, a grab rail, a cable gland, the desk, and a cable in clamps along the deck
# from the pad to the stand.
#
# Frame: the ship's (metres, +z the bow, +y up, the deck at y 0, +x the ship's own left). All three
# nodes are built in ship coordinates: 'cradle' about (0, 0, 0), 'pad' about M.PAD, 'stand' about
# M.STAND, the stand turned M.STAND_FACING about y so its front (+z before turning) faces the pad.
#
# For the page:
# - pad top plate: middle (M.PAD x, M.PAD_TOP 0.15, M.PAD z), radius 0.72, facing +y, flat and
#   clear for the ring markings (y 0.152); the six lamps (radius 0.74, 30 + 60 i degrees, y 0.135)
#   sit over the socket groove between radius 0.725 and 0.765, whose floor is y 0.105.
# - desk top: the stand's local (0, 1.0, 0) turned -0.35 rad about x, 0.0425 above the desk's
#   middle, 0.72 x 0.42, facing up and toward the pad; one clean plane for lettering and sliders.
# - accent strips across the base: z 3.5 and z -4.1, 3.38 x 0.041 x 0.18, top y 0.23.
# - saddle bands: front z 0.39 to 0.87, rear z -2.91 to -2.43; their liners 1 cm under the belly.
# - guide marks (amber): (+-1.46, top 0.22, saddle z + 0.25), (+-1.6, 0.22, 3.9), (+-1.6, 0.22, -4.5).
import math

import bmesh
from mathutils import Matrix, Vector

import kit
import shipkit
import measures as M

TOP = 0.20                                                   # the base frame's top
PLATE_TOP = 0.16                                             # the deck plate between its beams, sunk below them
X0, Z0 = M.PLINTH['at'][0], M.PLINTH['at'][2]
HALF_X, HALF_Z = M.PLINTH['size'][0] / 2, M.PLINTH['size'][2] / 2
EDGE_X = HALF_X - 0.15                                       # the middle of each long edge beam
ARC = math.radians(52)                                       # half the saddle's arc either side of the keel
SAMPLES = 8                                                  # facets along a saddle's arc
HOUSING_AFT = M.FORE - 0.30                                  # the aft face of the deflector housing's ring
GAP = 0.10                                                   # the front saddle stops this far aft of it
BAND = 0.24                                                  # half a saddle's width along the hull


def _box(w, h, d, at, bevel=0.0):
    return kit.box(w, h, d, at=at, bevel=bevel)


def _prism(r, h, at, axis='y', sides=6):
    """A plain n-sided prism r round and h long along axis, centred on at: bolt heads, pins, the jack."""
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.cos(math.tau * k / sides), y, r * math.sin(math.tau * k / sides))) for k in range(sides)] for y in (-h / 2, h / 2)]
    for k in range(sides):
        bm.faces.new([rings[0][k], rings[1][k], rings[1][(k + 1) % sides], rings[0][(k + 1) % sides]])
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[1])))
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if axis == 'z':
        kit.turn(bm, 'x', 90)
    elif axis == 'x':
        kit.turn(bm, 'z', 90)
    return kit.move(bm, *at)


def _bolts(points, r=0.022, h=0.022, axis='y'):
    """Hex bolt heads, each sunk a third into what it sits on."""
    return kit.join(*[_prism(r, h, p, axis) for p in points])


def _arc_solid(inner, outer, z0, z1, round_ends=False, arc=None):
    """A curved bar: inner(t) and outer(t) give (x, y) points for t in 0..1 (its two curved faces),
    swept between z0 and z1; inner may take z too (inner(t, z)) to follow a changing hull. round_ends
    pulls the outer face down to the inner one over the last stretch of each end, a rounded tip."""
    bm = bmesh.new()
    rings = []
    for i in range(SAMPLES + 1):
        t = i / SAMPLES
        f = 1.0
        if round_ends:
            d = min(t, 1 - t) * SAMPLES / 1.6                   # 0 at a tip, 1 a stretch and a half in
            f = 1.0 if d >= 1 else max(0.3, math.sqrt(1 - (1 - d) ** 2))
        a0, a1 = inner(t, z0), inner(t, z1)
        b0, b1 = outer(t, z0), outer(t, z1)
        b0 = (a0[0] + (b0[0] - a0[0]) * f, a0[1] + (b0[1] - a0[1]) * f)
        b1 = (a1[0] + (b1[0] - a1[0]) * f, a1[1] + (b1[1] - a1[1]) * f)
        rings.append([bm.verts.new((a0[0], a0[1], z0)), bm.verts.new((a1[0], a1[1], z1)),
                      bm.verts.new((b1[0], b1[1], z1)), bm.verts.new((b0[0], b0[1], z0))])
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(4):
            bm.faces.new([r0[k], r0[(k + 1) % 4], r1[(k + 1) % 4], r1[k]])
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _belly(z, u, off):
    p = shipkit.section_point(shipkit.station_at(M.SECONDARY, z), u, off)
    return (p.x, p.y)


def _u(t, arc=None):
    a = ARC if arc is None else arc
    return math.pi - a + 2 * a * t                           # 0 the top, pi the keel


def _band_middle(z):
    """Where a saddle's band is centred: on its measure, but the front one shifted aft so its band
    ends GAP aft of the deflector housing's ring."""
    return min(z, HOUSING_AFT - GAP - BAND)


def _base(stand):
    """The base frame in the plinth's outline: chamfered edge and cross beams, a sunk deck plate."""
    steel = []
    for s in (-1, 1):
        steel.append(_box(0.30, TOP + 0.01, 2 * HALF_Z, (s * EDGE_X, (TOP - 0.01) / 2, Z0), bevel=0.02))
    for z in (3.5, -4.1):
        steel.append(_box(2 * EDGE_X - 0.02, TOP - 0.015, 0.22, (X0, (TOP - 0.025) / 2, z), bevel=0.0))   # under the accent strips
    for z, y, r in M.SADDLES:
        steel.append(_box(2 * EDGE_X - 0.02, TOP + 0.005, 0.56, (X0, (TOP - 0.015) / 2, _band_middle(z)), bevel=0.0))
    steel.append(_box(2 * EDGE_X, PLATE_TOP + 0.01, 2 * HALF_Z - 0.1, (X0, (PLATE_TOP - 0.01) / 2, Z0), bevel=0.0))
    stand.add('cradle', 'cradle', kit.join(*steel))
    strips = [_box(2 * HALF_X - 0.02, 0.041, 0.18, (X0, 0.23 - 0.0205, z), bevel=0.0) for z in (3.5, -4.1)]
    stand.add('cradle', 'accent', kit.join(*strips))
    marks = [(s * 1.46, z + 0.25) for s in (-1, 1) for z, _, _ in M.SADDLES]
    marks += [(s * 1.6, z) for s in (-1, 1) for z in (3.9, -4.5)]
    stand.add('cradle', 'guide', kit.join(*[_box(0.12, 0.03, 0.12, (x, 0.22 - 0.015, z), bevel=0.0) for x, z in marks]))


def _gusset(a, b, c, zc, thick=0.016):
    """A triangular plate in the x-y plane through the points a, b, c (x, y), centred on zc."""
    return kit.extrude([a, b, c], thick, bevel=0.0, plane='xy', at=(0, 0, zc - thick / 2))


def _trestle(stand, z0):
    """One trestle: a padded I-section saddle beam under the belly, on a chamfered column with a
    bolted flange foot and a clevis, splayed tube legs with gussets, pins and bolted feet."""
    z = _band_middle(z0)
    zl0, zl1 = z - BAND, z + BAND
    pad = _arc_solid(lambda t, zz: _belly(zz, _u(t), 0.01), lambda t, zz: _belly(zz, _u(t), 0.075), zl0, zl1)
    flange = _arc_solid(lambda t, zz: _belly(z, _u(t, ARC * 0.97), 0.07), lambda t, zz: _belly(z, _u(t, ARC * 0.97), 0.11),
                        zl0 + 0.03, zl1 - 0.03, round_ends=True)
    web = _arc_solid(lambda t, zz: _belly(z, _u(t, ARC * 0.93), 0.10), lambda t, zz: _belly(z, _u(t, ARC * 0.93), 0.33),
                     z - 0.07, z + 0.07, round_ends=True)
    lower = _arc_solid(lambda t, zz: _belly(z, _u(t, ARC * 0.90), 0.32), lambda t, zz: _belly(z, _u(t, ARC * 0.90), 0.36),
                       z - 0.16, z + 0.16, round_ends=True)
    stand.add('cradle', 'cradle', pad)                       # the dark liner where it touches the hull
    stand.add('cradle', 'metal', kit.join(flange, web, lower))
    keel = Vector(_belly(z, math.pi, 0.36))                  # the beam's underside at the keel
    pin_y = keel.y - 0.13
    col_top = pin_y - 0.16
    col = _box(0.44, col_top - TOP + 0.02, 0.34, (0, (col_top + TOP - 0.02) / 2, z), bevel=0.05)
    cap = _box(0.52, 0.05, 0.42, (0, col_top + 0.015, z), bevel=0.0)
    foot = _box(0.66, 0.05, 0.54, (0, TOP + 0.015, z), bevel=0.012)
    stand.add('cradle', 'cradle_plate', kit.join(col, cap, foot))
    clevis = [_box(0.045, 0.27, 0.30, (s * 0.115, col_top + 0.135, z), bevel=0.0) for s in (-1, 1)]
    lug = _box(0.17, keel.y - pin_y + 0.06, 0.20, (0, (keel.y + pin_y) / 2 + 0.01, z), bevel=0.0)
    stand.add('cradle', 'cradle', kit.join(*clevis, lug))
    bolts = [_prism(0.03, 0.36, (0, pin_y, z), axis='x', sides=10)]                      # the clevis pin
    bolts += [_prism(0.02, 0.022, (dx, TOP + 0.045, z + dz), sides=6) for dx in (-0.27, 0.27) for dz in (-0.2, 0.2)]
    dark, gussets = [], []
    for s in (-1, 1):
        u_top = next(u for u in (_u(0.16, ARC * 0.90), _u(0.84, ARC * 0.90)) if _belly(z, u, 0.35)[0] * s > 0)
        top = Vector(_belly(z, u_top, 0.35))
        if top.x * s < 0:
            top = Vector(_belly(z, _u(0.5 - s * 0.34, ARC * 0.90), 0.35))
        fx = s * min(M.SADDLE_FOOT, HALF_X - 0.17)
        foot_p = Vector((fx, TOP + 0.06, z))
        head = Vector((top.x, top.y - 0.03, z))
        axis = (head - foot_p).normalized()
        dark.append(shipkit.beam(foot_p - axis * 0.03, head, 0.075, segments=12, bevel=0.0))
        dark.append(_box(0.30, 0.04, 0.34, (fx, TOP + 0.01, z), bevel=0.0))                  # the foot plate
        bolts += [_prism(0.02, 0.022, (fx + dx, TOP + 0.035, z + dz), sides=6) for dx in (0.0,) for dz in (-0.13, 0.13)]
        bolts.append(_prism(0.028, 0.20, (head.x - axis.x * 0.08, head.y - axis.y * 0.08, z), axis='z', sides=10))   # the pin through its head
        g = foot_p + axis * 0.32
        gussets.append(_gusset((fx + s * 0.13, TOP + 0.02), (g.x, g.y), (fx - s * 0.10, TOP + 0.02), z))
        h = head - axis * 0.34
        under = Vector(_belly(z, u_top + (math.pi - u_top) * 0.45, 0.35))                     # along the beam's underside toward the keel
        gussets.append(_gusset((h.x, h.y), (head.x, head.y + 0.02), (under.x, under.y), z))
    stand.add('cradle', 'cradle', kit.join(*dark, *gussets))
    stand.add('cradle', 'metal', kit.join(*bolts))
    return z, col_top


def _cradle(stand):
    _base(stand)
    mids = [_trestle(stand, z) for z, _, _ in M.SADDLES]
    (za, ya), (zb, yb) = mids
    y = 1.30
    tie = shipkit.beam((0, y, za - 0.17), (0, y, zb + 0.17), 0.06, segments=10, bevel=0.0)
    stand.add('cradle', 'cradle', tie)


def _pad(stand):
    px, _, pz = M.PAD
    profile = [(0.0, -0.01), (0.84, -0.01), (0.79, 0.12), (0.765, 0.125), (0.765, 0.105), (0.0, 0.105)]
    base = kit.lathe(profile, segments=48, closed=False)
    stand.add('pad', 'trim', kit.move(base, px, 0, pz))
    top = _prism(0.725, M.PAD_TOP - 0.09, (px, (M.PAD_TOP + 0.09) / 2, pz), sides=48)
    stand.add('pad', 'metal', top)
    ring = [(px + 0.805 * math.sin(a), 0.115, pz + 0.805 * math.cos(a)) for a in (math.radians(60 * i) for i in range(6))]
    stand.add('pad', 'metal', _bolts(ring, r=0.016, h=0.03))


def _local(stand_point):
    """A point of the stand's own frame in the ship's."""
    rot = Matrix.Rotation(M.STAND_FACING, 3, 'Y')
    return Vector(M.STAND) + rot @ Vector(stand_point)


def _stand(stand):
    housing = _box(0.27, 0.96, 0.22, (0, 0.50, 0), bevel=0.015)
    foot = _box(0.62, 0.075, 0.48, (0, 0.0275, 0))                                                    # its corner is the hull's widest point (sizes.json half 10.46)
    bolts = _bolts([(x, 0.065 + 0.006, z) for x in (-0.25, 0.25) for z in (-0.19, 0.19)], r=0.018, h=0.02)
    rail = kit.tube([(-0.10, 0.76, -0.10), (-0.10, 0.78, -0.165), (0.10, 0.78, -0.165), (0.10, 0.76, -0.10)], 0.014, segments=8, steps=2)
    gland = _prism(0.035, 0.05, (0, 0.16, 0.12), axis='z', sides=12)
    vent = {'frame': kit.join(_box(0.03, 0.30, 0.03, (-0.07, 0.46, -0.115)), _box(0.03, 0.30, 0.03, (0.07, 0.46, -0.115))),
            'back': _box(0.12, 0.28, 0.02, (0, 0.46, -0.105)),                                   # the dark back, 1.5 cm in
            'slats': None}
    slats = [kit.move(kit.turn(_box(0.125, 0.008, 0.035, (0, 0, 0)), 'x', -35), 0, 0.36 + 0.066 * k, -0.117) for k in range(4)]
    vent['slats'] = kit.join(*slats)
    desk = _box(M.DESK['size'][0], M.DESK['size'][1], M.DESK['size'][2], (0, M.DESK['y'], 0), bevel=0.008)
    kit.turn(desk, 'x', math.degrees(M.DESK['tilt']), about=(0, M.DESK['y'], 0))
    pieces = [('trim', housing), ('cradle', foot), ('metal', bolts), ('metal', rail), ('metal', gland),
              ('trim', vent['frame']), ('metal', vent['slats']), ('cradle', vent['back']), ('cradle_plate', desk)]
    rot = Matrix.Translation(Vector(M.STAND)) @ Matrix.Rotation(M.STAND_FACING, 4, 'Y')
    for paint, bm in pieces:
        bmesh.ops.transform(bm, matrix=rot, verts=bm.verts)
        stand.add('stand', paint, bm)
    pad = Vector(M.PAD)
    a = _local((0, 0.0, 0.30))
    d = (a - pad); d.y = 0; d.normalize()
    start = pad + d * 0.86
    cable = kit.tube([(start.x, 0.018, start.z), (a.x, 0.018, a.z), tuple(_local((0, 0.05, 0.17))), tuple(_local((0, 0.16, 0.135)))],
                     0.02, segments=10, steps=2)
    stand.add('stand', 'cradle', cable)
    clamps = []
    for t in (0.3, 0.7):                                     # deck clamps straddling the cable
        p = start.lerp(a, t)
        c = _box(0.09, 0.05, 0.05, (0, 0.02, 0))
        kit.turn(c, 'y', math.degrees(math.atan2(d.x, d.z)))
        clamps.append(kit.move(c, p.x, 0, p.z))
    stand.add('stand', 'metal', kit.join(*clamps))


def build(stand):
    _cradle(stand)
    _pad(stand)
    _stand(stand)
