# The Planet Express Ship's measures for its Blender hull, in the contract's frame
# (world/ships/contract.md): metres, +z the nose, +y up, the deck at y = 0, the ship centred on
# x = 0, +x to port. Interface stations follow shape.js and hull.js. Keep the bounds
# (sizes.json: fore 10.35, aft 12.32, half 4.02, tall 8.71), its stance and every point the page
# relies on. The keel and forward shoulder relief are applied to the envelope below.
# The doorway and glazing stations are fixed to the original registration surfaces.
#
# A point of the skin is named by z along the hull (the SHAPE's z: forward of the window's sill the
# bow is drawn in, so the tip named z = 11.2 stands at z = 10.26) and an angle a round the section:
# 0 toward +x (port), pi / 2 up, pi toward -x (starboard), -pi / 2 down.
import math

TAU = 2 * math.pi

###############
# The profile (shape.js)
###############

C = 3.9    # the stripe's height aft over the deck, and the main deck's
ZN = 11.2  # the nose's tip, as the shape names it (it stands at NOSE_TIP_Z)
ZM = 1.5   # the fattest section
ZT = -6.0  # where the body ends and the engine's bell begins
# The top's depth over the stripe: fattest, at ZT, how it closes forward, its fullness
TOP = {'max': 2.35, 'end': 1.8, 'p': 2.0, 'n': 2.6}
# The belly's depth under the stripe, the same, and how it tapers aft
BELLY = {'max': 2.6, 'end': 1.66, 'p': 1.8, 'k': 1.4, 'n': 2.2}
WIDE = {'max': 2.75, 'end': 1.94, 'p': 2.4}  # the half width at the stripe, before the envelope
DROOP = 0.59                                 # how far the stripe falls from ZT to the nose's tip
NOSE_TIP_Z = 10.26                           # where the tip stands once the bow is drawn in; the stripe's lip reaches 10.35
# Sizes.json; nothing may reach past these
BOUNDS = {'fore': 10.35, 'aft': 12.32, 'half': 4.02, 'tall': 8.71}


def _clamp(v):
    return min(1.0, max(0.0, v))


def _smooth(v):
    return v * v * (3 - 2 * v)


def _lerp(a, b, t):
    return a + (b - a) * t


def _close(t, p):
    return max(0.0, 1 - t ** p) ** (1 / p)


def _pow(c, e):
    return math.copysign(abs(c) ** e, c)


def _fwd(z):
    return _clamp((z - ZM) / (ZN - ZM))


def _aft(z):
    return _clamp((ZM - z) / (ZM - ZT))


def top(z):
    """The top's depth over the stripe at z."""
    if z >= ZM:
        return TOP['max'] * _close(_fwd(z), TOP['p'])
    return TOP['max'] - (TOP['max'] - TOP['end']) * _aft(z) ** 2


def belly(z):
    """The belly's depth under the stripe at z."""
    if z >= ZM:
        return BELLY['max'] * _close(_fwd(z), BELLY['p'])
    return BELLY['max'] - (BELLY['max'] - BELLY['end']) * _aft(z) ** BELLY['k']


def half(z):
    """The half width at the stripe at z, before the envelope."""
    if z >= ZM:
        return WIDE['max'] * _close(_fwd(z), WIDE['p'])
    return WIDE['max'] - (WIDE['max'] - WIDE['end']) * _aft(z) ** 2


def stripe_y(z):
    """The stripe's height at z: level aft, falling toward the tip."""
    return C - DROOP * _clamp((z - ZT) / (ZN - ZT)) ** 2.2


def _point(z, a):
    c, s = math.cos(a), math.sin(a)
    up = s >= 0
    n = TOP['n'] if up else BELLY['n']
    return (half(z) * _pow(c, 2 / n), stripe_y(z) + (top(z) if up else belly(z)) * _pow(s, 2 / n), z)


WIN = {'head': 7.6, 'sill': 9.6, 'half': 1.3, 'mid': 0.6, 'rake': 0.5}  # the window strip on the shape (shape.js WIN)


def envelope(x, y, z):
    """hull.js's envelope over the shape: the shoulder fuller under the port row, the stern pinched
    into the bell, the belly tucked toward the nose and the bow forward of the visor drawn in."""
    dy = y - stripe_y(z)
    neck = _smooth(_clamp((z - ZT) / 1.65))
    amid = _smooth(_clamp((z - ZT) / 3.7)) * _smooth(_clamp((9.0 - z) / 4.7))
    shoulder = _smooth(_clamp(1 - abs(dy - 0.08) / 1.24))
    lower = _smooth(_clamp(-dy / 2.5))
    clear_stair = 1 - _smooth(_clamp((z - 4.35) / 0.95))
    bow = _clamp((z - WIN['sill']) / (ZN - WIN['sill']))
    tuck = 1 - 0.49 * _smooth(_clamp((z - 5.05) / (ZN - 5.05)))
    # Broaden the forward plan below the glazing.
    fore = _smooth(_clamp((z - 6.85) / 2.7))
    keel = _smooth(_clamp((z + 5.3) / 3.2)) * _smooth(_clamp((5.25 - z) / 2.25))
    # Blend the sides into the keel and keep the tops of the leg sleeves registered.
    bridge = _smooth(_clamp((z + 5.85) / 3.6)) * _smooth(_clamp((5.29 - z) / 2.15))
    relief = lower * (0.41 * keel + bridge * 0.25)
    # Carry the underside past the bay to the back edge of the stair well.
    # Runtime leaves and lining use the original slot return along both jambs.
    relief += lower * 0.42 * _smooth(_clamp((z - 2.45) / 1.7)) * _smooth(_clamp((7.9 - z) / 2.65))
    # Ease the bilges into the coaming without raising its forward seat.
    chine = _smooth(_clamp((abs(x) - .91) / .95))
    relief += lower * chine * 0.18 * _smooth(_clamp((z - 3.6) / 1.9)) * _smooth(_clamp((8.8 - z) / 1.95))
    # Tangent return from the forward edge of the opening to the lip.
    relief += lower * 0.24 * _smooth(_clamp((z - 5.3) / 1.25)) * _smooth(_clamp((10.85 - z) / 2.25))
    # Skin stations use the width before the shoulder is flared.
    slot = _smooth(_clamp((z - 4.25) / 0.85)) * _smooth(_clamp((8.49 - z) / 0.14))
    slot *= 1 - _smooth(_clamp((abs(x) - 1.01) / 1.09))
    relief *= 1 - slot
    relief += 0.19 * lower * _smooth(_clamp((z - 8.45) / 1.2)) * (1 - bow)
    # Blend out at the lower edge of the outermost visor pane. Preserve the
    # original surface normals across the glazing and the bow window boss.
    fore *= 1 - _smooth(_clamp((dy - .20) / .46))
    # Raise the crown between the hatch and glazing.
    canopy = _smooth(_clamp((z - 1.97) / 1.8)) * _smooth(_clamp((7.05 - z) / 1.6))
    relief += 0.13 * canopy * _smooth(_clamp((dy - 1.62) / 0.56))
    return (
        x * (1 + 0.115 * fore * shoulder) * (0.65 + 0.35 * neck + amid * (0.20 * shoulder + 0.12 * lower)),
        stripe_y(z) + dy * (0.72 + 0.28 * neck) * (tuck if dy < 0 else 1) - amid * lower * clear_stair * 0.22 + relief,
        z - 0.94 * bow * (0.57 + 0.43 * bow),
    )


def _surface(z, a):
    return envelope(*_point(z, a))


def normal(z, a):
    """The skin's outward normal at z and angle a."""
    eps = 0.001
    zz = min(z, ZN - 2 * eps)
    p, q = _surface(zz, a + eps), _surface(zz, a - eps)
    r, s = _surface(zz + eps, a), _surface(zz - eps, a)
    t = (p[0] - q[0], p[1] - q[1], p[2] - q[2])
    w = (r[0] - s[0], r[1] - s[1], r[2] - s[2])
    n = (t[1] * w[2] - t[2] * w[1], t[2] * w[0] - t[0] * w[2], t[0] * w[1] - t[1] * w[0])
    size = math.sqrt(n[0] ** 2 + n[1] ** 2 + n[2] ** 2) or 1.0
    return (n[0] / size, n[1] / size, n[2] / size)


def skin(z, a, lift=0.0):
    """A point of the hull's skin at z and angle a, moved lift out along the normal. THE surface:
    everything that sits on the hull is placed with this or one of the four below."""
    p = _surface(z, a)
    if not lift:
        return p
    n = normal(z, a)
    return (p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift)


def surface(u, v, off=0.0):
    """The skin for shipkit.seamed() and kit.shell(): u the angle from the top toward +x, v the
    shape's z. Returns a mathutils Vector (imported here so this file loads outside Blender too)."""
    from mathutils import Vector
    return Vector(skin(v, math.pi / 2 - u, off))


def angle_at(z, y, side=1):
    """The angle where the upper skin stands at the shape's height y, port (1) or starboard (-1)."""
    s = _clamp((y - stripe_y(z)) / top(z))
    a = math.asin(s ** (TOP['n'] / 2))
    return a if side > 0 else math.pi - a


def low_at(z, y, side=1):
    """The same under the stripe."""
    s = _clamp((stripe_y(z) - y) / belly(z))
    a = -math.asin(s ** (BELLY['n'] / 2))
    return a if side > 0 else math.pi - a


def side_angle(z, y, side=1):
    return angle_at(z, y, side) if y >= stripe_y(z) else low_at(z, y, side)


def flank(z, y, side=1, lift=0.0):
    """A point on a flank at z and the SHAPE's height y (the envelope moves it a little: read the
    point's own y back if the true height matters), lift off the skin."""
    return skin(z, side_angle(z, y, side), lift)


def flank_normal(z, y, side=1):
    return normal(z, side_angle(z, y, side))


def roof_at(x, z):
    """The shape's roof over x across at z (the true roof on the middle line forward of z = -4.35)."""
    w = half(z)
    if abs(x) >= w:
        return stripe_y(z)
    return stripe_y(z) + top(z) * (1 - abs(x / w) ** TOP['n']) ** (1 / TOP['n'])


def belly_at(x, z):
    """Shape-space underside before the envelope and ventral relief."""
    w = half(z)
    if abs(x) >= w:
        return stripe_y(z)
    return stripe_y(z) - belly(z) * (1 - abs(x / w) ** BELLY['n']) ** (1 / BELLY['n'])


def on_top(x, z, lift=0.0):
    """A point on the roof over the shape's x across at z (x = 0 is the spine)."""
    return skin(z, angle_at(z, roof_at(x, z), 1 if x >= 0 else -1), lift)


def bottom_angle(x, z):
    if half(z) < 0.001:
        return -math.pi / 2
    lo, hi = -math.pi / 2, 0.0
    for _ in range(14):
        mid = (lo + hi) / 2
        if _surface(z, mid)[0] < abs(x):
            lo = mid
        else:
            hi = mid
    return lo if x >= 0 else math.pi - lo


def on_belly(x, z, lift=0.0):
    """A point on the belly at the TRUE x across and z."""
    return skin(z, bottom_angle(x, z), lift)


def ring_zs(rows=40):
    """The stations a skin's rings stand on: close together toward the nose, as today's, with a
    ring on each edge of the stair's slot and of the belly's bay so they can be cut clean."""
    edges = [OPENING['z0'], OPENING['z1'], BAY['z'][0], BAY['z'][1]]
    zs = [ZT + (ZN - ZT) * (1 - (1 - k / rows) ** 1.65) for k in range(rows + 1)]
    if rows == 44:
        # Keep the old well edges. The forward chart uses closer frames.
        zs = [z for z in zs if z < 5.16] + [5.3 + i*(ZN-5.3)/40 for i in range(41)]
    return sorted([z for z in zs if all(abs(e - z) > 0.045 for e in edges)] + edges)


###############
# Body: the stripe, the decks, the way in, the belly
###############

STRIPE = {'half': 0.143, 'proud': 0.094}  # the red bumper's lip: half its height, how far it stands off the skin (0.31 of that at ZT)
# (height / half, depth / proud): the first three its dark underside
STRIPE_SECTION = [(-1.06, -0.28), (-0.92, 0.55), (-0.42, 1), (0.54, 1), (0.96, 0.60), (1.05, -0.25)]
LOW = C - 2.1375  # the hold's floor and the stair's head
# The nose stair: it climbs aft from its foot to its head
STAIR = {'head': 5.3, 'risers': 7, 'tread': 0.3, 'half': 0.55, 'foot': 7.4, 'rise': (C - 2.1375) / 7}
OPENING = {'half': 0.66, 'z0': 5.3, 'z1': 8.35}                          # the slot in the belly the stair comes down out of: a real hole
SHAFT = {'half': 0.66, 'top': C - 2.1375 + 2.02}                         # the lit shaft over it (the page builds its lining, doors and leaves)
WELL = {'half': 0.68, 'z0': 5.28, 'z1': 8.37, 'top': C - 2.1375 + 2.04}  # what the body carves out: 2 cm clear of the page's lining all round
DOOR = {'z': 5.3, 'half': 0.6, 'high': 1.95}                             # the sliding doors at the stair's head (page built)
# The belly's dark-teal bay door, recessed, in a bolted cream rim: half width aft and forward
BAY = {'z': (-1.35, 3.28), 'half': (1.22, 0.86), 'deep': 0.12}
# Round plates outlined on the belly: x, z, radius (0.69 as wide as long)
PLATES = [(-1.48, 0.62, 0.31), (1.48, 0.62, 0.31), (0, 8.85, 0.22)]
FAIRING = {'z': (3.72, 5.03), 'half': 0.61, 'deep': 0.18}  # the squared fairing under the belly, aft of the stair's slot
# The flush door on each flank; z leans by lean * (y - its middle)
SIDE_DOOR = {'z': -0.2, 'y': (4.21, 5.67), 'half': 0.35, 'lean': 0.16, 'round': 0.13, 'window': 0.189, 'lock_y': 4.87}
SERVICE = {'z': 0.53, 'y': (4.29, 4.93), 'half': 0.15, 'round': 0.072}  # the small cream service plate forward of it
# The black rung marks over and under the stripe, each flank
RUNGS = {'z': 0.53, 'ys': (4.17, 4.03, 3.55, 3.42, 3.29), 'long': 0.25, 'high': 0.035}
# The three upright stencil ticks by the tail, each flank
TICKS = {'z': (-5.4, -5.505, -5.61), 'ys': (4.17, 3.55), 'long': 0.03, 'high': 0.105}


def stair_y(z):
    """The tread's height at z along the stair."""
    return STAIR['rise'] * min(STAIR['risers'], max(0, math.ceil((STAIR['foot'] - z) / STAIR['tread'] - 1e-9)))


def bay_half(z):
    return _lerp(BAY['half'][0], BAY['half'][1], _clamp((z - BAY['z'][0]) / (BAY['z'][1] - BAY['z'][0])))


###############
# Tail: the three fins and the engine
###############

# The tail fin's outline, (z, y) round it
MAIN_FIN = [(-1.44, 5.76), (-2.28, 6.36), (-3.42, 7.01), (-4.61, 7.81), (-5.43, 8.18), (-7.62, 8.29), (-9.8, 8.38), (-11.7, 8.59), (-11.85, 8.45), (-11.74, 8.22), (-10.08, 7.60), (-8.91, 7.27), (-7.92, 6.94), (-7.14, 6.56), (-6.42, 5.44), (-6.15, 4.94), (-4.0, 5.31), (-2.17, 5.6)]
MAIN_TIP = {'collar': (-11.67, -11.95), 'y': 8.44, 'r': 0.18, 'spike': -12.32}  # its cream collar and red spike; the spike's point is the hull's aftmost
MAIN_ROOT = {'z': (-1.36, -5.86), 'x': (0.22, 0.56)}                            # the bolted cream strip along each side of its root, on the roof
LOGO = {'z': -5.2, 'y': 7.01, 'size': 2.32, 'x': 0.272}                         # the roundel the page lays on each face, 2.32 m square, standing at |x| = 0.272


def main_fin_thick(z):
    """The tail fin's thickness at z: 0.56 m at its root's front, 0.16 m at the tip."""
    return _lerp(0.56, 0.16, _clamp((-1.5 - z) / 10.4))


# A lower fin's root on the flank: an oval, half long by half high, climbing forward
ROOT = {'z': -3.1, 'y': 2.59, 'long': 1.86, 'high': 0.58, 'slope': 0.13, 'bolts': 9}
FIN_SECTIONS = [  # a lower fin, port: centre x, y, z, chord, thickness, pitch (radians) of each section
    (2.65, 2.59, -3.10, 3.45, 0.90, 0.10),
    (3.08, 2.36, -3.08, 3.60, 0.67, 0.16),
    (3.42, 2.03, -3.23, 3.26, 0.57, 0.18),
    (3.67, 1.58, -3.55, 3.02, 0.50, 0.25),
    (3.82, 1.02, -3.99, 2.49, 0.40, 0.45),
    (3.84, 0.79, -4.64, 1.47, 0.33, 0.77),
    (3.77, 0.39, -5.54, 0.61, 0.29, 1.37),
    (3.62, 0.23, -6.31, 0.39, 0.29, 1.49),
    (3.51, 0.21, -6.95, 0.38, 0.29, 1.50),
]
FIN_COLLAR = (3.49, 0.169, -7.08)                                                # where a lower fin's cream collar ends and its red spike begins (r 0.17)
TIPS = [(-3.45, -7.7), (3.45, -7.7)]                                             # the red spikes' points on the deck (x, z): the hull's aft feet
RESTS = [((-3.615, -6.165), (0.345, 1.595)), ((3.615, -6.165), (0.345, 1.595))]  # where each fin lies on the deck: middle (x, z), half (x, z)
PIVOT = (0.0, 0.0, -7.7)                                                         # where the whole airframe tips nose up on its cradle


def fin_root(a, grow=0.0, lift=0.0, side=1):
    """A point of a lower fin's root oval on the flank at angle a round it, grown and lifted: the
    fin's first section is fin_root(a, -0.09, -0.014), its cream collar runs from grow 0.12 to -0.05."""
    z = ROOT['z'] + (ROOT['long'] + grow) * math.cos(a)
    y = ROOT['y'] + (ROOT['high'] + grow) * math.sin(a) + ROOT['slope'] * (z - ROOT['z'])
    return flank(z, y, side, lift)


BELL_Y = C + 0.07  # the engine's axis
# The bell's outside, (radius, z), from its rolled rim forward
BELL = [(1.57, -8.30), (1.61, -8.38), (1.67, -8.34), (1.66, -8.20), (1.57, -7.90), (1.41, -7.48), (1.21, -6.93), (1.16, -6.56), (1.17, -6.03)]
BELL_NECK = [(1.17, -6.65), (1.24, -6.49), (1.22, -6.02)]  # the dark green neck ring where the bell meets the body's stern
BELL_FACE = {'z': -8.31, 'r': 1.57}                        # the dark disc the nozzles stand on
# A nozzle: its mouth's radius, how far it stands off the face, its bore (of r), where the page's burn disc stands
NOZZLE = {'r': 0.242, 'out': 0.31, 'bore': 0.61, 'burn_z': -8.37}
NOZZLE_RINGS = [(0.0, 1), (0.62, 6), (1.18, 13)]  # (radius from the axis, how many): twenty in all


def nozzle_mouths():
    """Each nozzle's middle, (x, y), on the face. The page lays its burn, jet and plume on these;
    the eleventh (index 10) carries the PILOT LIGHT sign."""
    return [(r * math.cos(TAU * (k + 0.25) / n), BELL_Y + r * math.sin(TAU * (k + 0.25) / n)) for r, n in NOZZLE_RINGS for k in range(n)]


###############
# Fittings: glass, grilles, the turret and the spine
###############

# The window strip: five panes between x = -half, -shoulder, -center, center, shoulder, half
VISOR = {'half': 1.65, 'center': 0.80, 'shoulder': 1.36, 'rise': 0.067, 'frame': 0.104}
# Six portholes a flank: flank(z, y, side, 0.012); rim to 1.035 r, glass 0.795 r
PORTS = {'z': (4.3, 3.2, 2.1, 1.0), 'y': C + 1.24, 'r': 0.262}
BOW_PORT = {'z': 10.40, 'a': math.pi / 2, 'r': 0.168}                            # the small porthole forward of the window strip, on the middle line
GRILLE = {'z': (-4.89, -1.72), 'y': (4.28, 5.45), 'louvres': 11, 'round': 0.18}  # the long cream louvred grille on each aft flank
TURRET = {'z': 3.1, 'r': 0.96, 'dome': 0.417}                                    # the dome turret on the spine, its gun toward the nose
SPINE = {'vent': -1.16, 'panel': -0.14, 'band': 0.66, 'hatch': 1.45}             # along the roof: the louvred vent, the cream panel and its three hooks, the red band, the top hatch
HATCH = {'collar': 0.70, 'well': 0.41, 'lid': 0.446}                             # the top hatch: its collar's foot radius, the well's, the bubble lid's
HATCH_PIVOT = (0.0, roof_at(0.0, 1.45) + 0.265, 1.45 - 0.47)                     # the lid's hinge, aft of the well; the lid's middle is 0.47 forward of it


def win_at(x, t):
    """shape.js's window strip: the shape's z at x across, t from 0 at its head to 1 at its sill."""
    back = WIN['rake'] * _clamp((abs(x) - WIN['mid']) / (WIN['half'] - WIN['mid'])) ** 1.5
    return WIN['head'] + (WIN['sill'] - WIN['head']) * t - back * (1 - 0.6 * t)


def visor_point(x, t, lift=0.0):
    """A point of the window strip as hull.js draws it: x across (to VISOR half), t from 0 at its
    head (aft) to 1 at its sill, lift off the skin. The glass stands at lift VISOR rise, the frame's
    crown at VISOR frame."""
    wing = _clamp((abs(x) - VISOR['center']) / (VISOR['half'] - VISOR['center']))
    z = win_at(x * WIN['half'] / VISOR['half'], t) + 0.84 - 0.63 * t - 0.54 * wing ** 1.6
    return on_top(x, z, lift)


###############
# Gear and ground
###############

STRUTS = [(-1.25, -2.75), (1.25, 0.2)]  # the two cream struts' feet on the deck (x, z)
# Radii, and where the sleeve ends over the deck
STRUT = {'sleeve': 0.24, 'rod': 0.125, 'dish': 0.48, 'knuckle_y': 0.30, 'sleeve_y': 0.75}
# Game pivots are measured on the original shell. The collars follow the new skin.
STRUT_TOPS = [(-1.25, 2.121183156967163, -2.75), (1.25, 1.7155539989471436, 0.2)]
STAIR_PIVOT = (0.0, LOW, STAIR['head'])                          # the stair's node, and the hood lips': the stair's head, at the hold's doors
SKID_Z = STAIR['foot'] - 0.58                                    # the green skid's heel on the deck; its toe turns up 0.6 m forward
# Everything that touches the deck
FEET = [(-1.25, 0.0, -2.75), (1.25, 0.0, 0.2), (-3.45, 0.0, -7.7), (3.45, 0.0, -7.7), (0.0, 0.0, STAIR['foot'] - 0.58)]
DEFLECTOR = {'at': (0.0, 0.47, -9.35), 'wide': 3.2, 'deep': 2.4, 'tilt': -0.25}  # the blast deflector behind the engine (radians about x)
TANKS = [(-1.6, 0.45, -5.2), (1.6, 0.45, -5.2)]                                  # the two launch tanks' middles: r 0.21 to 0.25, 0.9 m tall, a yellow band at y 0.53
DECK_LAMPS = [(x, 0.0, z) for x in (-2.0, 2.0) for z in (-8.6, -3.8)]            # the red deck lamps: a 0.26 m base, a 0.16 m lit cap

###############
# The model
###############


def _hex(code, k=1.0):
    """A hex colour as the page has it, as linear rgb for Blender, times k."""
    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(round(k * lin(int(code[i:i + 2], 16) / 255), 4) for i in (1, 3, 5))


PAINTS = {                                        # name: ((r, g, b), roughness, metalness); the hexes are today's code's (hull.js, kit.js)
    'hull': (_hex('#5CE482'), 0.45, 0.0),         # the skin over the stripe, the show's bright mint (SKIN.side; top-lit #97F99A)
    'belly': (_hex('#2F8D51'), 0.5, 0.0),         # the skin under the stripe (SKIN.shoulder; #218655 in its shade)
    'hull2': (_hex('#58DE81'), 0.5, 0.0),         # a few panels a little off the hull (PAL.mucus)
    'seam': (_hex('#63E18A', 0.6), 0.6, 0.0),     # the hairline panel seams: 0.6 of the hull
    'door': (_hex('#60CD83'), 0.45, 0.0),         # the side doors' leaves, a shade off the hull
    'stripe': (_hex('#AD2934'), 0.4, 0.0),        # the red bumper, the fins' spikes, the spine's band
    'stripe_under': (_hex('#79172B'), 0.5, 0.0),  # the bumper's dark lower return
    'fin': (_hex('#077C4F'), 0.45, 0.0),          # the three fins, the turret's skirt, the hatch's collar
    'visor_frame': (_hex('#08775B'), 0.45, 0.0),  # the window strip's raised frame and mullions
    'visor_wall': (_hex('#195B51'), 0.6, 0.0),    # the frame's inner wall down to the glass
    'cream': (_hex('#959C69'), 0.5, 0.0),         # the trim: fin roots, plates, the bay's rim, collars
    'grille': (_hex('#BBB58A'), 0.55, 0.0),       # the grilles' bezels and louvres
    'bell': (_hex('#D7E59F'), 0.45, 0.0),         # the engine's bell
    'rim': (_hex('#ADB28D'), 0.4, 0.0),           # the portholes' rims, the service plates' edges
    'bronze': (_hex('#847D55'), 0.4, 0.6),        # bolts and rivets, the grilles' inner step
    'neck': (_hex('#077D50'), 0.6, 0.0),          # the dark green neck ring between body and bell
    'bay': (_hex('#328F55'), 0.6, 0.0),           # the belly bay's recessed door
    'dark': (_hex('#223730'), 0.8, 0.0),          # vent channels, wells, the gun's root
    'ink': (_hex('#10231E'), 0.7, 0.0),           # the rung marks, the stencil ticks, the doors' outline seals
    'metal': (_hex('#7B8F86'), 0.4, 0.8),         # bare fittings: the antenna, hinges, the vent's slats, the handle
    'gun': (_hex('#495951'), 0.45, 0.6),          # the turret's barrel
    'glass': (_hex('#253C46'), 0.15, 0.0),        # the portholes' dark glass
    'visor_glass': (_hex('#C4EBDE'), 0.12, 0.0),  # the window strip's pale blue panes
    'dome_glass': (_hex('#80B9D8'), 0.18, 0.1),   # the turret's dome
    'lid_glass': (_hex('#8FD8F5'), 0.18, 0.1),    # the top hatch's clear bubble lid (the page draws it see-through)
    'nozzle_face': (_hex('#393326'), 0.7, 0.0),   # the engine's dark olive face (the page warms it as it burns)
    'nozzle': (_hex('#393931'), 0.6, 0.2),        # the nozzles' black tubes
    'nozzle_lip': (_hex('#272625'), 0.5, 0.3),    # their tan collars
    'nozzle_bore': (_hex('#171422'), 0.7, 0.0),   # their bores
    'shaft': (_hex('#7FB495'), 0.75, 0.0),        # the stair well's carved walls, behind the page's lining
    'gear_cream': (_hex('#C3C692'), 0.5, 0.0),    # the struts' sleeves and dishes, the stair's oleo
    'gear_rod': (_hex('#444D4A'), 0.3, 1.0),      # the pistons
    'gear_green': (_hex('#187B52'), 0.5, 0.0),    # the stair's stringers, rails and skid
    'gear_tread': (_hex('#737B78'), 0.7, 0.2),    # the treads
    'gear_edge': (_hex('#36433E'), 0.7, 0.0),     # the hood lips, the stair's feet and pivot
    'ground': (_hex('#30323E'), 0.7, 0.3),        # the deflector and the tanks
    'ground_grate': (_hex('#667573'), 0.6, 0.6),  # the deflector's grate
    'ground_band': (_hex('#C7A942'), 0.5, 0.0),   # the tanks' yellow bands
    'lamp_red': (_hex('#D73F50'), 0.4, 0.0),      # the deck lamps' lit caps
}

NODES = [                                   # (name, pivot, parent): parents first
    ('body', (0.0, 0.0, 0.0), None),        # everything fixed: skin, stripe, fins, engine, glass, fittings
    ('hatch', HATCH_PIVOT, 'body'),         # the bubble lid, built SHUT; the page swings it -87 degrees about x (open on the berth)
    ('stair', STAIR_PIVOT, 'body'),         # the nose stair, the front landing leg: folds up about its head
    ('lips', STAIR_PIVOT, 'body'),          # the grey hood lips beside the slot: fold away with the stair
    ('strut_aft', STRUT_TOPS[0], 'body'),   # the starboard strut, aft
    ('strut_fore', STRUT_TOPS[1], 'body'),  # the port strut, forward
    ('ground', (0.0, 0.0, 0.0), 'body'),    # berth equipment that stays when the ship lifts: deflector, tanks, deck lamps
]

PARTS = ['body', 'tail', 'fittings', 'gear']                             # blender/<part>.py each
SHARES = {'body': 11000, 'tail': 12000, 'fittings': 9000, 'gear': 4000}  # triangles each may spend: 36000, the rest of BUDGET is headroom
BUDGET = 40000

FAR = 0.06  # the far version (build.py --far): how many metres it may be off

POSES = {  # previews only; the page moves the nodes itself
    'gear-up': {'stair': ('x', -30, (0.0, 1.1, 0.0)), 'lips': ('x', -30, (0.0, 1.1, 0.0)), 'strut_aft': ('x', 0, (0.0, 1.6, 0.0)), 'strut_fore': ('x', 0, (0.0, 1.6, 0.0))},
    'hatch-open': {'hatch': ('x', -87)},
}

VIEWS = {                                                        # name: (camera, target, fov degrees), each matched to a frame of the board
    'ref05-side': ((-40.0, 5.5, -1.0), (0.0, 4.0, -1.0), 40),    # 05: landed, side on, nose right
    'ref06-rear': ((11.0, 1.0, -20.0), (0.0, 4.4, -1.5), 50),    # 06: rear three-quarter from low on the port side
    'ref46-front': ((-17.0, 11.0, 25.0), (0.0, 3.5, -1.0), 40),  # 46: front three-quarter from above
    'ref08-top': ((-9.0, 12.0, 21.0), (0.0, 4.0, 2.0), 40),      # 08: the nose and window strip from above
    'ref15-stair': ((6.5, 1.7, 15.5), (0.0, 3.0, 6.0), 50),      # 15: the nose and its stair from the deck
    'ref49-disc': ((2.6, 6.2, -12.6), (0.0, 3.97, -8.3), 45),    # 49: the nozzle disc close
}


