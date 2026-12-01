# The Milano's engines and gear, modelled in Blender (part 'engines' of world/ships/milano/blender).
#
# Builds: the four engine pods' fixed housings (round 32-sided nacelles with a thick rounded
# intake lip, a dark throat and a glowing face set back inside, an orange hoop) and the pylons
# that hang them off the flanks (lofted aerofoil struts with a saddle, a clamped conduit, and a
# brace on the long rear pylon); the four swivelling nozzles (a dark neck, a tapering barrel, an
# orange hoop, a rib hoop, a rounded lip, a scorched liner and the glowing face sunk inside); the
# six lift rings under the belly; the four landing legs (sleeve, bright piston, torque links,
# forked ankle with its pin, long skid foot on a rubber sole); the forward legs' cheek fairings;
# and the belly hatch's ribbed door.
#
# Frame: metres, +z the nose, +y up, the hangar deck at y = 0, +x port. Port is built and copied
# mirrored to starboard. Every piece is given where it stands at rest; the page turns each node
# about its pivot (measures.NODES).
#
# For the page:
# - Nozzle pivots are exactly measures.PODS[k]['at'] (mirrored); nothing of a nozzle stands nearer
#   the pivot than 0.12 m behind it or wider than its 'nozzle_r'.
# - Intake glow faces: centred on each pod's axis at z = at.z + fore - 0.6 r (sunk 0.6 r behind
#   the lip, behind a spinner and 12 stator vanes), facing +z, radius 0.66 r, its lit ring to 0.74 r.
#   Nozzle glow faces: on the axis 1.31 m behind the pivot (0.5 m inside the lip), facing -z.
# - Lift ring glow faces: under each measures.BODY_RINGS point, 0.035 m below its y (6 cm inside
#   the lip), facing -y, radius 0.63 r, the lit ring 0.63..0.86 r round it.
# - Gear: each leg alone on its node, pivot measures.GEAR[k]['top']; foot middle GEAR[k]['foot'].
# - Hatch door: node 'hatch', pivot measures.HATCH_HINGE; the door's underside middle at
#   (-1.25, 1.755, 6.6), facing -y. No face is left free for livery in this part.
import math
import kit
import shipkit
import measures as M
from mathutils import Vector

TALLY = {}
PART = {}


def _count(bm):
    return sum(len(f.verts) - 2 for f in bm.faces)


def _add(stand, node, paint, bm, group, smooth=35):
    TALLY[group] = TALLY.get(group, 0) + _count(bm)
    PART[group + '.' + paint] = PART.get(group + '.' + paint, 0) + _count(bm)
    stand.add(node, paint, bm, smooth=smooth)


def _both(stand, node_p, node_s, paint, bm, group, smooth=35):
    """The port piece and its mirrored starboard copy (node_s None: the same node)."""
    other = kit.mirror(kit.copy(bm), 'x')
    _add(stand, node_p, paint, bm, group, smooth)
    _add(stand, node_s or node_p, paint, other, group, smooth)


def _on_axis(bm, at, aft=False):
    """A lathe built round +y laid along +z (or -z when aft) through at."""
    kit.turn(bm, 'x', -90 if aft else 90)
    return kit.move(bm, *at)


def _lathe(profile, seg, at=None, aft=False, closed=False):
    bm = kit.lathe(profile, segments=seg, closed=closed)
    return bm if at is None else _on_axis(bm, at, aft)


def _flute(bm, seg, k=0.955):
    """Pulls every other spoke of a lathe in toward its axis: ribs or petals for no triangles."""
    for v in bm.verts:
        r = math.hypot(v.co.x, v.co.z)
        if r > 1e-6 and round(math.atan2(v.co.z, v.co.x) / (math.tau / seg)) % 2:
            v.co.x *= k
            v.co.z *= k
    return bm


def _rod(p0, p1, r, segments=8):
    """A plain round rod from p0 to p1, flat ends: half the faces of shipkit.beam."""
    a, b = Vector(p0), Vector(p1)
    h = (b - a).length / 2
    bm = kit.lathe([(0, -h), (r, -h), (r, h), (0, h)], segments=segments)
    shipkit.along(bm, b - a)
    return kit.move(bm, *((a + b) / 2))


def _bar(p0, p1, r):
    """A square bar r either side from p0 to p1, sharp edged (12 triangles)."""
    return shipkit.beam(p0, p1, r, bevel=0.0, square=True)


def _bolt(r, h, at, down=True):
    """A hex bolt head (6 sides, its open root sunk in what it holds) pointing -y (or +y)."""
    s = -1 if down else 1
    prof = [(0, s * h), (r, s * h), (r, -s * 0.01)] if down else [(r, -0.01), (r, h), (0, h)]
    return kit.move(kit.lathe(prof, segments=6), *at)


###############
# Pods
###############

def _pod(stand, key):
    P = M.PODS[key]
    R, F, A = P['r'], P['fore'], P['aft']
    at = P['at']
    g = 'pods'
    s = lambda pts: [(r * R, y) for r, y in pts]                # profile in radii of the pod
    D = 0.6 * R                                                 # how deep the glowing face sits behind the lip
    housing = _lathe(s([(0, -A), (0.72, -A), (0.95, 0.22), (1.0, F - 0.42)]), 32, at)
    _both(stand, 'body', None, 'plant', housing, g)
    # the intake lip: a raised flange ring at its root, a thick rounded lip, its inner face 0.90 r
    lip = _lathe(s([(0.97, F - 0.44), (1.035, F - 0.40), (0.975, F - 0.015), (0.895, F - 0.06)]), 32, at)
    _both(stand, 'body', None, 'rib', lip, g)
    # the throat going in to the face, the lit ring and the domed glowing face
    throat = _lathe(s([(0.905, F - 0.03), (0.74, F - D)]), 24, at)
    ring = _lathe(s([(0.74, F - D), (0.66, F - D + 0.006)]), 24, at)
    face = _lathe(s([(0.66, F - D + 0.006), (0, F - D + 0.04)]), 24, at)
    _both(stand, 'body', None, 'gap', throat, g)
    _both(stand, 'body', None, 'lit_ring', ring, g)
    _both(stand, 'body', None, 'lit_engine', face, g)
    # a centre spinner and twelve twisted stator vanes standing ahead of the glow
    yv = F - D + 0.16
    spin = _lathe([(0.17 * R, F - D + 0.03), (0.15 * R, yv), (0.07 * R, yv + 0.13), (0, yv + 0.17)], 8)
    vanes = []
    for k in range(12 if key == 'f' else 8):
        v = kit.box(0.66 * R, 0.09, 0.022, at=(0.48 * R, yv, 0), bevel=0.0)
        kit.turn(v, 'x', 25, about=(0.48 * R, yv, 0))
        vanes.append(kit.turn(v, 'y', (360 / (12 if key == 'f' else 8)) * k + 15))
    _both(stand, 'body', None, 'plant', _on_axis(kit.join(spin, *vanes), at), g)
    b0, b1 = M.POD_BANDS['fore']
    hoop = _lathe(s([(0.995, b0), (1.024, (b0 + b1) / 2), (0.995, b1)]), 24, at)
    _both(stand, 'body', None, 'edge', hoop, g)


def _nozzle(stand, key):
    P = M.PODS[key]
    N = P['nozzle_r']
    at = P['at']
    g = 'nozzles'
    s = lambda pts: [(r * N, y) for r, y in pts]
    neck = _lathe(s([(0, 0.12), (0.66, 0.12), (0.975, 0.89)]), 24, at, aft=True)
    # the barrel, a raised flange at the neck join, tapering to 0.92 r at the exit
    barrel = _lathe(s([(0.96, 0.86), (1.0, 0.88), (0.925, 1.63)]), 24, at, aft=True)
    hoop = _lathe(s([(0.975, 0.90), (1.005, 0.94), (0.975, 0.98)]), 24, at, aft=True)
    # a lip with wall thickness, its outer face cut into twelve petals, rolling in to the liner
    lip = _flute(_lathe(s([(0.925, 1.60), (0.92, 1.81), (0.86, 1.79)]), 24), 24, 0.975)
    # the scorched liner, ribbed, half a metre deep, down to the lit ring and the glowing face
    liner = _flute(_lathe(s([(0.90, 1.80), (0.78, 1.31)]), 24), 24, 0.95)
    ring = _lathe(s([(0.78, 1.31), (0.66, 1.315)]), 24, at, aft=True)
    face = _lathe(s([(0.66, 1.315), (0, 1.28)]), 24, at, aft=True)
    _on_axis(lip, at, True)
    _on_axis(liner, at, True)
    for paint, bm, sm in (('dark', neck, 35), ('plant', barrel, 35), ('edge', hoop, 35), ('rib', lip, 20),
                          ('heat', liner, 20), ('lit_ring', ring, 35), ('lit_engine', face, 35)):
        _both(stand, 'nozzle_p' + key, 'nozzle_s' + key, paint, bm, g, sm)


def _pylon(stand, key):
    P = M.PODS[key]
    R, at, mount = P['r'], Vector(P['at']), Vector(P['mount'])
    g = 'pylons'
    a = math.radians(-40)                                       # the pod's top-inboard quarter
    out = Vector((math.sin(a), math.cos(a), 0))
    base = at + out * (R * 0.55)
    top = Vector((mount.x, mount.y, at.z))
    d = top - base
    L = d.length + 0.18                                         # runs on into the flank
    chord = 1.25 if key == 'f' else 1.05
    secs = [
        {'y': 0.0, 'rx': 0.30, 'rz': chord * 1.0, 'n': 2.2},
        {'y': R * 0.42, 'rx': 0.20, 'rz': chord * 0.95, 'n': 2.2, 'front': 0.85, 'back': 1.15},
        {'y': L - 0.16, 'rx': 0.16, 'rz': chord * 0.92, 'n': 2.1, 'front': 0.8, 'back': 1.2},
        {'y': L, 'rx': 0.26, 'rz': chord * 1.02, 'n': 2.4},
    ]
    strut = kit.loft(secs, segments=12)
    # the bolted foot flanges: a plate on the flank, eight bolt heads on its underside; a saddle
    # plate where the strut meets the pod, four bolts a side
    yf = L - 0.14
    plate = kit.box(0.52, 0.05, chord * 1.7, at=(0, yf, 0), bevel=0.0)
    bolts = [_bolt(0.026, 0.03, (bx, yf - 0.025, bz)) for bx in (-0.2, 0.2) for bz in (-chord * 0.7, 0.0, chord * 0.7)]
    ys = R * 0.40
    saddle = kit.box(0.48, 0.05, chord * 2.1, at=(0, ys, 0), bevel=0.0)
    feet = kit.join(plate, saddle)
    fit = kit.join(*bolts)
    # the hinge knuckle and seam mid-strut: a barrel along the chord on the strut's outer face
    ym = L * 0.52
    knuckle = _rod((0.0, ym, -chord * 0.85), (0.0, ym, chord * 0.85), 0.075, segments=6)
    seam = kit.loft([{'y': ym - 0.01, 'rx': 0.185, 'rz': chord * 0.945, 'n': 2.2, 'front': 0.83, 'back': 1.17},
                     {'y': ym + 0.01, 'rx': 0.185, 'rz': chord * 0.945, 'n': 2.2, 'front': 0.83, 'back': 1.17}], segments=12, cap=False)
    for bm in (strut, feet, fit, knuckle, seam):
        shipkit.along(bm, d)
        kit.move(bm, *(base + Vector((0, 0, 0.05))))
    _both(stand, 'body', None, 'plant', strut, g)
    _both(stand, 'body', None, 'rib', kit.join(feet, knuckle), g)
    _both(stand, 'body', None, 'chrome', fit, g)
    _both(stand, 'body', None, 'gap', seam, g)
    side = d.cross(Vector((0, 0, 1))).normalized()
    off = Vector((0, 0, chord * 0.55))
    run = [base + d * 0.10 + off + side * 0.02, base + d * 0.55 + off, top + off - d.normalized() * 0.05]
    pipe = shipkit.pipe_run([tuple(p) for p in run], 0.045, clamp_every=max(1.0, d.length * 0.9), segments=6, steps=2)
    _both(stand, 'body', None, 'rib', pipe['pipe'], g)
    _both(stand, 'body', None, 'rib', pipe['clamps'], g)
    if key == 'r':                                              # the long rear pylon's brace, aft of the strut, clevis ends
        p0 = at + Vector((-R * 0.62, R * 0.50, -0.45))
        p1 = base + d * 0.80 + Vector((0, -0.05, -chord * 0.62))
        u = (p1 - p0).normalized()
        brace = _rod(tuple(p0 + u * 0.12), tuple(p1 - u * 0.12), 0.12, segments=10)
        clev = kit.join(*[_bar(tuple(p - u * 0.14), tuple(p + u * 0.14), 0.085) for p in (p0 + u * 0.08, p1 - u * 0.08)])
        pins = kit.join(*[_rod(tuple(p + Vector((0, 0, -0.13))), tuple(p + Vector((0, 0, 0.13))), 0.035, segments=6) for p in (p0 + u * 0.05, p1 - u * 0.05)])
        _both(stand, 'body', None, 'plant', brace, g)
        _both(stand, 'body', None, 'rib', clev, g)
        _both(stand, 'body', None, 'chrome', pins, g)


###############
# Lift rings
###############

def _rings(stand):
    g = 'rings'
    for x, y, z, r in M.BODY_RINGS:
        at = (x, 0, z)
        house = kit.move(kit.lathe([(0.86 * r, y - 0.095), (r, y - 0.095), (1.23 * r, y + 0.17), (0, y + 0.17)], segments=16), *at)
        wall = kit.move(kit.lathe([(0.86 * r, y - 0.035), (0.86 * r, y - 0.095)], segments=16), *at)
        ring = kit.move(kit.lathe([(0.63 * r, y - 0.036), (0.86 * r, y - 0.035)], segments=16), *at)
        face = kit.move(kit.lathe([(0, y - 0.028), (0.63 * r, y - 0.036)], segments=16), *at)
        _both(stand, 'body', None, 'plant', house, g)
        _both(stand, 'body', None, 'gap', wall, g)
        _both(stand, 'body', None, 'lit_ring', ring, g)
        _both(stand, 'body', None, 'lit_engine', face, g)


###############
# Gear
###############

def _leg(key):
    """One leg (port side), standing from its node's top down to its foot: {paint: bmesh}."""
    x, top, z = M.GEAR[key]['top']
    seg = 16
    ybot = 0.60 if key[0] == 'f' else 0.74                      # the sleeve's foot
    ytop = top + (0.40 if key[0] == 'f' else 0.10)              # up inside the fairing or the skid
    sleeve = kit.move(kit.lathe([(0, ybot), (0.26, ybot), (0.25, ybot + 0.14), (0.22, ybot + 0.18),
                                 (0.22, ytop), (0, ytop)], segments=seg), x, 0, z)
    piston = kit.move(kit.lathe([(0, 0.20), (0.13, 0.20), (0.13, ybot + 0.06)], segments=seg), x, 0, z)
    # torque links on the outboard side, from a lug on the sleeve's collar to a lug on the ankle
    d = Vector((1, 0, 0))
    up = Vector((x, ybot + 0.06, z)) + d * 0.24
    lo = Vector((x, 0.30, z)) + d * 0.16
    knee = (up + lo) / 2 + d * 0.22
    links = kit.join(_bar(tuple(up), tuple(knee), 0.04),
                     _bar(tuple(knee), tuple(lo), 0.04))
    # the forked ankle: two cheeks either side of the foot's lug, a pin through them
    fork = kit.join(kit.box(0.06, 0.20, 0.24, at=(x + 0.14, 0.19, z), bevel=0.0),
                    kit.box(0.06, 0.20, 0.24, at=(x - 0.14, 0.19, z), bevel=0.0),
                    kit.box(0.34, 0.06, 0.24, at=(x, 0.27, z), bevel=0.0))
    pins = _rod((x - 0.19, 0.16, z), (x + 0.19, 0.16, z), 0.04, segments=6)
    # the skid foot, a side outline with upturned ends, 0.36 wide; a rubber sole under it
    o = [(-0.45, 0.10), (-0.43, 0.055), (-0.37, 0.025), (0.37, 0.025), (0.43, 0.055), (0.45, 0.10),
         (0.40, 0.115), (0.12, 0.13), (0.0, 0.17), (-0.12, 0.13), (-0.40, 0.115)]
    foot = kit.extrude(o, 0.36, bevel=0.0, plane='zy', at=(x, 0, z))
    sole = kit.box(0.33, 0.04, 0.76, at=(x, 0.01, z), bevel=0.0)
    plant = [sleeve, fork, foot]
    if key[0] == 'r':                                           # the drag brace from the collar up and forward into the skid
        p0 = Vector((x, ybot + 0.14, z + 0.24))
        p1 = Vector((x - 0.05, top + 0.02, z + 0.95))
        plant.append(_rod(tuple(p0), tuple(p1), 0.065, segments=8))
    return {'plant': kit.join(*plant), 'chrome': kit.join(piston, pins), 'rib': links, 'gap': sole}


def _gear(stand):
    g = 'gear'
    for key in ('f', 'r'):
        for paint, bm in _leg(key + 'p').items():
            _both(stand, 'gear_' + key + 'p', 'gear_' + key + 's', paint, bm, g)
    # the after legs' gear-well rims, 5 cm deep, where each leg enters the skid
    x, y, z = M.GEAR['rp']['top']
    rim = kit.move(kit.lathe([(0.30, y - 0.07), (0.38, y - 0.03), (0.29, y - 0.01)], segments=12, closed=True), x, 0, z)
    _both(stand, 'body', None, 'rib', rim, g)


def _cheek_x(y, z=9.2):
    """The body skin's half width at height y at z (today's section, straight between its points)."""
    pts = sorted(((py, px) for px, py in M.section(z)))
    for (y0, x0), (y1, x1) in zip(pts, pts[1:]):
        if y0 <= y <= y1:
            return x0 + (x1 - x0) * (y - y0) / max(y1 - y0, 1e-9)
    return pts[0][1] if y < pts[0][0] else pts[-1][1]


def _fairing(stand):
    """The forward legs' cheek fairing (port): a slim gear door out of the cheek down to a round
    socket over the leg, blue above and plant below (the paint change its hairline), a split line
    and two hinge knuckles, a rib collar at the socket; the oleo shows below it."""
    g = 'fairings'
    x0, y0, z0 = M.GEAR['fp']['top']
    zc = 9.22
    yt = 2.6
    cx_top = _cheek_x(yt) + 0.30 - 0.12                        # its inboard side sunk 12 cm into the cheek
    low = kit.loft([
        {'y': 1.50, 'rx': 0.25, 'rz': 0.30, 'cx': x0, 'cz': zc, 'n': 2.0},
        {'y': 1.80, 'rx': 0.28, 'rz': 0.38, 'cx': x0 - 0.02, 'cz': zc, 'n': 2.1, 'front': 1.0, 'back': 1.12},
        {'y': 1.98, 'rx': 0.29, 'rz': 0.40, 'cx': x0 - 0.04, 'cz': zc, 'n': 2.2, 'front': 1.0, 'back': 1.1},
    ], segments=12)
    high = kit.loft([
        {'y': 1.97, 'rx': 0.292, 'rz': 0.402, 'cx': x0 - 0.04, 'cz': zc, 'n': 2.2, 'front': 1.0, 'back': 1.1},
        {'y': 2.35, 'rx': 0.30, 'rz': 0.40, 'cx': (x0 - 0.04 + cx_top) / 2, 'cz': zc, 'n': 2.2, 'front': 0.95, 'back': 1.1},
        {'y': yt, 'rx': 0.26, 'rz': 0.34, 'cx': cx_top, 'cz': zc, 'n': 2.2},
    ], segments=12)
    # the doors' split line down the outboard face, two hinge knuckles on its aft edge
    split = kit.box(0.012, 0.44, 0.012, at=(x0 + 0.275, 1.74, zc), bevel=0.0)
    knuck = kit.join(*[_rod((x0 + 0.24, yk - 0.05, zc - 0.40), (x0 + 0.24, yk + 0.05, zc - 0.40), 0.03, segments=6) for yk in (1.66, 1.88)])
    collar = kit.move(kit.lathe([(0.225, 1.45), (0.29, 1.50), (0.225, 1.56)], segments=16, closed=True), x0, 0, z0)
    _both(stand, 'body', None, 'plant', low, g)
    _both(stand, 'body', None, 'blue', high, g)
    _both(stand, 'body', None, 'gap', split, g)
    _both(stand, 'body', None, 'chrome', knuck, g)
    _both(stand, 'body', None, 'rib', collar, g)


###############
# Hatch
###############

def _hatch(stand):
    g = 'hatch'
    hx, _, hz = M.HATCH['at']
    R = M.HATCH_DOOR['r']
    lo, hi = M.HATCH_DOOR['y']
    door = kit.move(kit.lathe([(0, lo + 0.012), (0.50, lo + 0.026), (0.50, hi - 0.004), (0, hi - 0.004)], segments=32), hx, 0, hz)
    rim = kit.move(kit.lathe([(0.48, lo + 0.03), (R, lo + 0.045), (0.50, hi - 0.003)], segments=32, closed=True), hx, 0, hz)
    ribs = kit.join(*[kit.box(0.05, 0.022, 0.82 if dx == 0 else 0.70, at=(hx + dx, lo + 0.014, hz), bevel=0.0) for dx in (-0.22, 0.0, 0.22)])
    knuckles = kit.join(*[_rod((hx + dx - 0.07, lo + 0.06, hz - R + 0.02), (hx + dx + 0.07, lo + 0.06, hz - R + 0.02), 0.04, segments=6)
                          for dx in (-0.38, 0.38)],
                        kit.box(0.16, 0.025, 0.10, at=(hx, lo + 0.02, hz + R - 0.06), bevel=0.0))
    pins = _rod((hx - 0.47, lo + 0.06, hz - R + 0.02), (hx + 0.47, lo + 0.06, hz - R + 0.02), 0.018, segments=6)
    _add(stand, 'hatch', 'plant', door, g)
    _add(stand, 'hatch', 'rib', kit.join(rim, ribs, knuckles), g)
    _add(stand, 'hatch', 'chrome', pins, g)


def build(stand):
    TALLY.clear()
    for key in ('f', 'r'):
        _pod(stand, key)
        _nozzle(stand, key)
        _pylon(stand, key)
    _rings(stand)
    _gear(stand)
    _fairing(stand)
    _hatch(stand)
    print('ENGINES', TALLY, sum(TALLY.values()))
    print('ENGINES PART', PART)
