# The Lancer's measures for its hull as Blender builds it (world/ships/blender/README.md): the
# frame, the skin every part hangs on, every point two parts share, the nodes, the paints, the
# parts and their triangle shares, the poses and the cameras. Taken from the ship's own floor plan
# (../plan.js) and from what ../hull.js, ../bays.js, ../boarding.js and ../burn.js build today, so
# the new hull keeps today's bounds, stance, pivots and livery faces. A part reads its numbers here
# and changes none of them.
#
# The frame is the contract's: metres, +z the nose, +y up, the deck at y = 0, the ship centred on
# x = 0, +x the ship's own left (port, "_l"), -x starboard ("_r"). The model stands as it does on
# its berth: gear down, gear doors hanging open, the spine's access panel standing open, the canopy
# and the ladder's door shut, the nozzle's petals closed down cold, the canards and elevons level.
# The shade is baked in that stance; the page turns the nodes from there.
#
# The Lancer is an original design: nothing here copies a film's craft, and no real air arm's
# emblem or code is modelled. Its marks (LN-03, the lance badge, the stencils) are drawn by the page.
import math

TAU = math.tau

###############
# The skin
###############

# Sections from tail to nose: (z, cy, a, up, down, n_up, n_down). Each is a superellipse: half-width
# a at the height cy of its widest point, up to its top and down to its belly, with exponent n_up
# over the top half and n_down under it (2 an ellipse, higher squarer). shipkit.fuselage() takes
# one exponent a section, so the body is lofted through ring() below, not through fuselage().
BODY = [
    (-8.60, 2.12, 0.76, 0.72, 0.72, 2.8, 2.8),  # the nozzle shroud's lip
    (-7.60, 2.11, 0.82, 0.78, 0.76, 3.0, 3.0),
    (-6.20, 2.09, 0.90, 0.84, 0.78, 3.2, 3.2),
    (-4.40, 2.06, 0.98, 0.88, 0.80, 3.2, 3.4),  # over the main gear
    (-2.60, 2.04, 1.00, 0.88, 0.80, 3.2, 3.4),  # the compressor face; the intake ducts have merged
    (-1.40, 2.04, 0.88, 0.86, 0.80, 3.4, 3.2),  # the wing root's leading edge
    (0.30, 2.05, 0.76, 0.83, 0.80, 4.0, 3.0),   # the waist, inboard of the intakes
    (1.30, 2.06, 0.78, 0.80, 0.82, 5.0, 3.0),   # the intake lips
    (2.40, 2.08, 0.80, 0.74, 0.84, 6.0, 3.2),   # the seat
    (3.30, 2.10, 0.80, 0.72, 0.84, 6.0, 3.2),   # the windscreen arch
    (4.25, 2.08, 0.72, 0.62, 0.78, 3.6, 3.0),   # the windscreen's foot
    (5.00, 2.06, 0.66, 0.54, 0.70, 2.8, 2.8),   # over the nose gear
    (5.90, 2.04, 0.57, 0.48, 0.58, 2.3, 2.4),   # the radome's break line
    (6.70, 2.04, 0.46, 0.40, 0.46, 2.0, 2.2),
    (7.50, 2.05, 0.32, 0.28, 0.32, 2.0, 2.0),
    (8.30, 2.06, 0.14, 0.13, 0.14, 2.0, 2.0),
    (8.80, 2.07, 0.01, 0.01, 0.01, 2.0, 2.0),  # the radome's tip
]
NOSE = 8.80                                # the radome's tip
TAIL = -8.60                               # the shroud's lip, where the nozzle's petals start
RADOME = 5.90                              # the radome's break line: radome paint ahead of it
BURNT = -7.60                              # burnt metal from here aft
PITOT = (8.62, 9.55, 0.022)                # the probe on the radome's tip: from z, to z, radius (9.55 is the hull's fore bound)
RINGS = (5.90, 4.70, -1.40, -4.40, -6.20)  # the station joints drawn round the body today: keep a seam on each


def section(z):
    """The section at z, every column a Catmull-Rom curve through BODY's rows (as plan.js section())."""
    rows = BODY
    last = len(rows) - 1
    at = min(max(z, rows[0][0]), rows[last][0])
    i = 0
    while i < last - 1 and at > rows[i + 1][0]:
        i += 1
    p0, p1, p2, p3 = rows[max(0, i - 1)], rows[i], rows[i + 1], rows[min(last, i + 2)]
    s = (at - p1[0]) / (p2[0] - p1[0])

    def mix(c):
        return 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * s + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * s * s + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * s ** 3)

    lo, hi = min(p1[2], p2[2]), max(p1[2], p2[2])
    return {'z': at, 'cy': mix(1), 'a': max(0.005, min(hi + 0.06, max(lo - 0.06, mix(2)))), 'up': max(0.005, mix(3)), 'down': max(0.005, mix(4)), 'n_up': max(2.0, mix(5)), 'n_down': max(2.0, mix(6))}


def on_skin(z, turn):
    """A point of the skin at z, turn round the section: 0 on top, TAU / 4 the port side (+x), TAU / 2 the belly."""
    s = section(z)
    sn, cs = math.sin(turn), math.cos(turn)
    top = cs >= 0
    n = s['n_up'] if top else s['n_down']
    x = s['a'] * math.copysign(abs(sn) ** (2 / n), sn)
    y = s['cy'] + (s['up'] if top else s['down']) * math.copysign(abs(cs) ** (2 / n), cs)
    return (x, y, s['z'])


def ring(z, n=40):
    """n points round the body at z from the top toward +x: the loft's rings. Leave out the faces over the cuts below."""
    return [on_skin(z, TAU * j / n) for j in range(n)]


def skin(u, v, off=0.0):
    """The body's skin as shipkit.seamed() and kit.shell() take a surface: u the turn from the top toward +x, v = z, off out along the normal."""
    from mathutils import Vector
    p = Vector(on_skin(v, u))
    if off:
        a, b = on_skin(v, u - 1e-3), on_skin(v, u + 1e-3)
        n = Vector((a[1] - b[1], b[0] - a[0], 0.0))
        if n.length < 1e-9:
            n = Vector((math.sin(u), math.cos(u), 0.0))
        p += n.normalized() * off
    return p


def half_at(z, y):
    """The skin's half-width at height y at z (0 above the top or under the belly)."""
    s = section(z)
    k = (y - s['cy']) / s['up'] if y >= s['cy'] else (s['cy'] - y) / s['down']
    n = s['n_up'] if y >= s['cy'] else s['n_down']
    return 0.0 if k >= 1 else s['a'] * (1 - k ** n) ** (1 / n)


def top_at(z, x):
    """The height of the skin's top at z and x (None outside the section)."""
    s = section(z)
    k = abs(x) / s['a']
    return None if k > 1 else s['cy'] + s['up'] * (1 - k ** s['n_up']) ** (1 / s['n_up'])


def belly_at(z, x):
    """The height of the belly at z and x (None outside the section)."""
    s = section(z)
    k = abs(x) / s['a']
    return None if k > 1 else s['cy'] - s['down'] * (1 - k ** s['n_down']) ** (1 / s['n_down'])


# The dorsal spine: a narrow rounded fairing on the body's top from the canopy's rear arch into the
# fin's root, (z, top, half-width at its foot). Its section is the canopy's (BUBBLE), so it carries
# the bubble on aft. The walkway (non-slip, 0.26 m wide, z 0.85 to -4.40) lies along its crown.
SPINE = [(1.10, 3.20, 0.48), (0.40, 3.12, 0.42), (-1.40, 3.06, 0.36), (-3.20, 3.03, 0.32), (-4.70, 3.00, 0.26), (-5.30, 2.975, 0.14), (-5.70, 2.96, 0.10)]
WALK = (0.85, -4.40, 0.13)  # the walkway on the spine: from z, to z, half-width


def ridge(z):
    """The spine's (top, half-width) at z, straight between SPINE's rows."""
    for a, c in zip(SPINE, SPINE[1:]):
        if a[0] >= z >= c[0]:
            k = (a[0] - z) / (a[0] - c[0])
            return (a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k)
    end = SPINE[0] if z > SPINE[0][0] else SPINE[-1]
    return (end[1], end[2])


def ridge_y(z, x):
    """The spine's height at x across it at z: its foot on the sill at the canopy, a little into the skin aft."""
    top, half = ridge(z)
    foot = SILL if z >= SPINE[0][0] - 1e-6 else (top_at(z, half) or SILL) - 0.03
    return foot + (top - foot) * (1 - min(1.0, abs(x) / half) ** BUBBLE) ** (1 / BUBBLE)


###############
# The canopy, the windscreen and the cockpit opening
###############

SILL = 2.80                                                                                # the cockpit sill, both sides: the canopy's base and the ladder's top
CANOPY = [(1.10, 0.48, 3.20), (1.70, 0.58, 3.50), (2.50, 0.60, 3.56), (3.35, 0.58, 3.44)]  # the hinged bubble: (z, half-width at the sill, crown)
WINDSCREEN = [(3.35, 0.58, 3.44), (3.85, 0.52, 3.12), (4.25, 0.36, 2.73)]                  # the fixed screen: its base lies on the skin (top_at)
ARCH = 3.35                                                                                # the windscreen's arch, where the bubble closes on it
BUBBLE = 2.4                                                                               # the glass's section from base to crown: a superellipse of this exponent
CANOPY_HINGE = (-0.60, SILL, 0.0)                                                          # the canopy node's pivot: it turns about z, up and over to starboard
CANOPY_OPEN = 100.3                                                                        # degrees (1.75 rad), a little past upright
TUB = {'floor': 1.86, 'rear': 1.42, 'front': 3.30, 'wall': 0.54, 'rail': (0.52, 0.60)}     # the cockpit tub the page builds under the glass: build nothing inside it
HEADBOX_TOP = 3.36                                                                         # the seat's headbox, seen through the glass: the crown clears it


def glass_half(z):
    """The glass's half-width at z along the canopy and the windscreen (0 outside them)."""
    rows = CANOPY + WINDSCREEN[1:]
    if z < rows[0][0] or z > rows[-1][0]:
        return 0.0
    i = 0
    while i < len(rows) - 2 and z > rows[i + 1][0]:
        i += 1
    k = (z - rows[i][0]) / (rows[i + 1][0] - rows[i][0])
    return rows[i][1] + (rows[i + 1][1] - rows[i][1]) * k


def opening(x, z):
    """True where the body's top is open under the glass: leave the skin's faces out here above y 2.6."""
    return CANOPY[0][0] + 0.05 < z < WINDSCREEN[2][0] - 0.05 and abs(x) < glass_half(z) - 0.03


###############
# The way in: the ladder's well and its door in the port flank
###############

WELL = {'z0': 2.15, 'z1': 2.75, 'y0': 1.58, 'y1': 2.68, 'deep': 0.30}  # the recess under the port sill; the page's ladder stows in it
DOOR_HINGE = (0.803, 2.13, 2.138)                                      # the door node's pivot, on its aft edge: it turns about y
DOOR_OPEN = 111.7                                                      # degrees (1.95 rad)

###############
# The intakes
###############

INTAKE = {'lip': 1.30, 'x0': 0.90, 'x1': 1.50, 'y0': 1.32, 'y1': 2.40, 'gap': 0.08, 'diverter': 0.90, 'merge': -2.40, 'wall': 0.06}
FACE = (-2.90, 2.06, 0.52)                                        # the one compressor face both ducts run to: z, y, radius
DEE = {'cx': 0.90, 'cy': 1.86, 'rx': 0.60, 'ry': 0.54, 'n': 2.6}  # the mouth: a D, its flat side the splitter plate at x0


def dee(phi, out=0.0):
    """A point (x, y) of the port mouth at phi, from -TAU / 4 (its foot on the splitter) through 0 (outboard) to TAU / 4 (its head), grown by out."""
    sn, cs = math.sin(phi), math.cos(phi)
    return (DEE['cx'] + (DEE['rx'] + out) * abs(cs) ** (2 / DEE['n']), DEE['cy'] + (DEE['ry'] + out) * math.copysign(abs(sn) ** (2 / DEE['n']), sn))


def _smooth(k):
    c = min(1.0, max(0.0, k))
    return c * c * (3 - 2 * c)


def cowl_at(z, phi):
    """A point of the port cowl's outer skin at z and phi: the mouth's D at the lip, faired into the body's flank by INTAKE merge."""
    x, y = dee(phi, INTAKE['wall'])
    pull = _smooth((INTAKE['lip'] - 0.6 - z) / (INTAKE['lip'] - 0.6 - INTAKE['merge']))
    return (x + (half_at(z, y) - 0.02 - x) * pull, y, z)


###############
# The flying surfaces
###############

CANARD = {'y': 2.44, 'root': 1.02, 'tip': 2.90, 'rootLE': 1.00, 'rootTE': -0.38, 'tipLE': -0.15, 'tipTE': -0.70, 'thick': (0.10, 0.04), 'dihedral': 0.035}
WING = {'root': 0.88, 'tip': 5.80, 'y': 1.82, 'anhedral': 0.052, 'rootLE': -1.60, 'rootTE': -6.30, 'tipLE': 1.00, 'tipTE': -0.55, 'thick': (0.34, 0.10), 'chord': 0.55}
STRAKE = ((1.50, 0.20), (1.95, -1.05), (1.02, -1.55))                                                                                            # the root strake's corners (x, z): apex on the cowl, where it meets the leading edge, its inner foot
FIN = {'rootLE': (-4.70, 3.00), 'rootTE': (-8.40, 2.88), 'tipLE': (-7.60, 5.55), 'tipTE': (-8.80, 5.55), 'thick': (0.22, 0.08), 'rudder': 0.30}  # (z, y) corners
ELEVONS = ((0.05, 0.47), (0.50, 0.95))                                                                                                           # each elevon's span, as shares of the wing's from root to tip
RUDDER = (0.10, 0.90)                                                                                                                            # the rudder's span, as shares of the fin's height


def naca(v):
    """An aerofoil's half-thickness at chord share v for a thickness of 1 (greatest, 0.5, at 0.3; closed trailing edge)."""
    v = min(1.0, max(0.0, v))
    return 5 * (0.2969 * math.sqrt(v) - 0.126 * v - 0.3516 * v ** 2 + 0.2843 * v ** 3 - 0.1036 * v ** 4)


def wing_y(x):
    """The wing's chord plane at x out along the span."""
    return WING['y'] - (abs(x) - WING['root']) * math.tan(WING['anhedral'])


def _lerp(a, b, k):
    return a + (b - a) * k


def wing_at(u, v, s=0, side=1):
    """A point of the wing at span share u and chord share v (0 the leading edge): on the chord plane (s 0), the upper (1) or lower (-1) skin."""
    x = _lerp(WING['root'], WING['tip'], u)
    le, te = _lerp(WING['rootLE'], WING['tipLE'], u), _lerp(WING['rootTE'], WING['tipTE'], u)
    h = s * _lerp(*WING['thick'], u) * naca(v)
    return (side * (x + math.sin(WING['anhedral']) * h), wing_y(x) + math.cos(WING['anhedral']) * h, le + (te - le) * v)


def wing_hinge(u):
    """The chord share of the elevons' hinge line at u: WING chord ahead of the trailing edge."""
    return 1 - WING['chord'] / (_lerp(WING['rootLE'], WING['tipLE'], u) - _lerp(WING['rootTE'], WING['tipTE'], u))


def fin_at(u, v, s=0):
    """A point of the fin at height share u and chord share v: on its middle plane (s 0), its port (1) or starboard (-1) skin."""
    root = (_lerp(FIN['rootLE'][0], FIN['rootTE'][0], v), _lerp(FIN['rootLE'][1], FIN['rootTE'][1], v))
    tip = (_lerp(FIN['tipLE'][0], FIN['tipTE'][0], v), _lerp(FIN['tipLE'][1], FIN['tipTE'][1], v))
    return (s * _lerp(*FIN['thick'], u) * naca(v), _lerp(root[1], tip[1], u), _lerp(root[0], tip[0], u))


def canard_at(u, v, s=0, side=1):
    """A point of a canard at span share u and chord share v, as wing_at."""
    x = _lerp(CANARD['root'], CANARD['tip'], u)
    le, te = _lerp(CANARD['rootLE'], CANARD['tipLE'], u), _lerp(CANARD['rootTE'], CANARD['tipTE'], u)
    h = s * _lerp(*CANARD['thick'], u) * naca(v)
    return (side * (x - math.sin(CANARD['dihedral']) * h), CANARD['y'] + (x - CANARD['root']) * math.tan(CANARD['dihedral']) + math.cos(CANARD['dihedral']) * h, le + (te - le) * v)


# The hinge each moving surface turns on, port side: (inner end, outer end). The node's pivot is
# the inner end; the page turns the node about the line. Starboard is the same with x turned over.
CANARD_HINGE = ((1.02, 2.44, 0.655), (2.90, 2.506, 0.655))
ELEVON_HINGES = (((1.126, 1.807, -5.463), (3.192, 1.700, -3.048)), ((3.340, 1.692, -2.875), (5.554, 1.577, -0.288)))
RUDDER_HINGE = ((0.0, 3.179, -7.405), (0.0, 5.287, -8.325))
FIN_TIP = (5.58, -8.925, -7.475)  # the fairing along the fin's tip: y, from z, to z (today a 1.45 m tapered rod)

###############
# The engine, the cannon and the stores
###############

NOZZLE = {'y': 2.12, 'z0': -8.60, 'z1': -9.35, 'r0': 0.70, 'dry': 0.56, 'wet': 0.70, 'petals': 16, 'holder': -8.05, 'turbine': -7.30}
PETAL_TILT = math.degrees(math.asin((0.70 - 0.56) / 0.75))  # 10.8: how far each petal leans in cold, as modelled; the page opens it to 0


def petal_root(i):
    """Petal i's pivot on the shroud's lip, and its turn round the nozzle from the top toward +x (as burn.js places them)."""
    a = (i + 0.5) / NOZZLE['petals'] * TAU
    return (NOZZLE['r0'] * math.sin(a), NOZZLE['y'] + NOZZLE['r0'] * math.cos(a), NOZZLE['z0']), a


CANNON = {'x': 5.95, 'y': 1.56, 'pod': (-0.90, 0.90), 'half': 0.20, 'barrel': (0.90, 3.90), 'r': 0.07, 'brake': 0.28}  # the red pod at each wing tip and its barrel
STORES = {'x': 3.30, 'z': -2.40, 'long': 3.0, 'r': 0.09, 'y': 1.22}                                                    # one missile each side on a rail and a pylon under the wing
HOOK = (0.0, -6.9)                                                                                                     # the arrestor hook stowed under the tail: x, z of its pivot (yellow and black)

###############
# The gear, its doors and its wells
###############

# Each leg's node pivots at the top of its strut. The page folds it into "into" (stock.js leg()).
GEAR_NOSE = {'pivot': (0.0, 1.36, 5.00), 'wheels': (-0.17, 0.17), 'r': 0.30, 'w': 0.18, 'into': (0.0, 1.62, 5.30)}     # twin wheels on the deck at z 5.00
GEAR_MAIN = {'pivot': (1.36, 1.66, -3.40), 'wheel': (1.62, -3.40), 'r': 0.42, 'w': 0.26, 'into': (1.05, 1.62, -3.40)}  # port; one wheel on the deck at x 1.62
TAXI_LAMP = (0.0, 0.95, 5.12)                                                                                          # on the nose leg, facing ahead
# The wells: the openings in the belly and the wing roots' undersides. Whoever owns a skin leaves
# these faces out of it; the gear part builds the tubs up to "ceil" behind them, their walls 1 cm
# outside the opening so no edge shows.
WELL_NOSE = {'x': 0.28, 'z0': 4.30, 'z1': 5.70, 'ceil': 1.70}                 # |x| under 0.28
WELL_MAIN = {'x0': 0.70, 'x1': 1.35, 'z0': -4.30, 'z1': -2.50, 'ceil': 1.84}  # port; the body's belly to x 0.90, the wing root's underside beyond
# The doors' hinges (port side; mirror x for starboard) and how far each turns about its hinge
# line from hanging open (as modelled) to shut. The nose pair hinge along the well's edges, which
# rise toward the nose; each main door hinges on its well's inboard edge.
DOOR_NOSE_HINGE = ((0.28, 1.307, 4.30), (0.28, 1.464, 5.70))          # pivot at its middle, (0.28, 1.371, 5.00)
DOOR_NOSE_OPEN = 98.5                                                 # degrees from flush with the belly: hangs a little past straight down
DOOR_MAIN_HINGE = ((0.70, 1.33, -4.30), (0.70, 1.31, -2.50))          # pivot at its middle, (0.70, 1.32, -3.40)
DOOR_MAIN_OPEN = 114.0                                                # degrees from flush: shut it rises 27 degrees outboard to the wing's underside at x 1.35, open it hangs 87 below level
HATCH_SPINE = {'z0': -2.95, 'z1': -2.05, 'half': 0.17, 'open': 71.6}  # the spine's access panel, hinged along its port edge, standing open on the berth

###############
# Lamps
###############

LAMPS = {
    'port': (6.16, 1.56, 0.70),        # red, on the port cannon pod
    'starboard': (-6.16, 1.56, 0.70),  # green
    'tail': (0.0, 5.30, -8.86),        # white, on the fin's trailing tip
    'beacon': (0.0, 3.07, -0.60),      # red, flashing, on the spine: the page keeps its bulb and halo
    'belly': (0.0, 1.23, -1.60),       # white strobe under the belly: the page keeps its bulb and halo
    'taxi': TAXI_LAMP,
}

###############
# The faces the livery is drawn on: keep each smooth and free of fittings
###############

LIVERY = {
    'code': ('cowl flank, both sides', 0.62, 1.86, 0.74, 0.26),                   # LN-03 at cowl_at(0.62, 0): z, y, wide, high
    'danger': ('cowl flank behind the lip, both sides', 1.19, 1.86, 0.20, 0.40),  # the hazard band with DANGER
    'rescue': ('port flank under the sill', 3.30, 2.36, 0.80, 0.30),              # the orange rescue arrow
    'seat': ('port flank under the sill', 1.72, 2.46, 0.26, 0.30),                # the red ejection seat triangle
    'soot': ('tail flanks, both sides', -7.82, 2.12, 1.50, 0.82),                 # soot streaks forward of the nozzle
    'badge': ('fin, both sides', 0.55, 0.42, 0.62, 0.62),                         # the lance badge at fin_at(0.55, 0.42)
    'no_step_wing': ('wing root top, both sides', 1.85, 0.45, 0.46, 0.11),        # at x 1.85, chord share 0.45
    'no_step_canard': ('canard top, both sides', 0.48, 0.45, 0.36, 0.085),        # at canard_at(0.48, 0.45); rides the canard's node
    'door': ('the ladder door, port', 2.45, 2.13, 0.60, 1.10),                    # the red stripe and its stencil
}

###############
# Paints, nodes, parts
###############


def _rgb(code):
    """A hex colour of the ship's palette (../kit.js PAL) as linear r, g, b."""
    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(round(lin(int(code[i:i + 2], 16) / 255), 4) for i in (1, 3, 5))


def _toned(rgb, k):
    return tuple(round(c * k, 4) for c in rgb)


PAINTS = {                                                    # name: ((r, g, b), roughness, metalness); the page paints each name from the ship's own palette
    'hull': (_rgb('#B7BDC3'), 0.62, 0.05),                    # the light grey skin
    'plate': (_rgb('#9EA5AC'), 0.66, 0.05),                   # the darker panels: canards, elevons, lips, splitters, a tone on the skin
    'radome': (_rgb('#A4AAB0'), 0.55, 0.02),                  # the nose cone ahead of the break line
    'seam': (_toned(_rgb('#B7BDC3'), 0.6), 0.7, 0.05),        # panel joints: 0.6 of the hull, never black
    'accent': (_rgb('#D5312B'), 0.5, 0.0),                    # the Lancer's red: the fin, the rudder, the cannon pods, the door's stripe
    'accent_seam': (_toned(_rgb('#D5312B'), 0.6), 0.6, 0.0),  # joints on the red
    'dark': (_rgb('#3A4047'), 0.7, 0.1),                      # collars, vents, brackets
    'duct': (_rgb('#5B6168'), 0.8, 0.0),                      # inside the intakes
    'well': (_rgb('#B4B9B6'), 0.85, 0.0),                     # the gear wells and the ladder's well, pale as real wells are
    'gear': (_rgb('#C3C8CB'), 0.5, 0.25),                     # the painted legs and wheel hubs
    'metal': (_rgb('#7B8087'), 0.35, 0.7),                    # bare metal: probes, hinges, jacks, fasteners
    'bright': ((0.88, 0.89, 0.90), 0.12, 1.0),                # the oleos' chrome pistons
    'burnt': (_rgb('#6E665F'), 0.38, 0.75),                   # the heat-stained tail and the nozzle's petals
    'liner': (_rgb('#2A2726'), 0.8, 0.3),                     # the nozzle's sooted inside
    'tyre': (_rgb('#1B1C1E'), 0.95, 0.0),                     # rubber
    'frame': (_rgb('#2A2F35'), 0.5, 0.4),                     # the canopy's and the windscreen's frames
    'seal': (_rgb('#C8552E'), 0.8, 0.0),                      # the orange seal along the canopy's base
    'glass': (_rgb('#A9C2D2'), 0.04, 0.5),                    # the canopy and the windscreen: the page draws it clear, the seat seen through it
    'gun': (_rgb('#A2A8AE'), 0.35, 0.25),                     # the cannon's barrels
    'store': (_rgb('#E9ECEE'), 0.45, 0.05),                   # the missiles' white
    'walk': (_rgb('#666D74'), 0.95, 0.05),                    # the non-slip walkway on the spine
    'hazard': (_rgb('#E8C21E'), 0.6, 0.0),                    # the arrestor hook's yellow
    'lamp_red': (_rgb('#FF4B3E'), 0.3, 0.0),                  # the port nav lamp's lens
    'lamp_green': (_rgb('#52FF8A'), 0.3, 0.0),                # the starboard nav lamp's lens
    'lamp_white': ((1.0, 0.92, 0.80), 0.3, 0.0),              # the tail lamp and the taxi lamp
}

NODES = [                                                                                                  # (name, pivot, parent): parents first
    ('body', (0, 0, 0), None),                                                                             # everything fixed
    ('canopy', CANOPY_HINGE, 'body'),                                                                      # turns about z
    ('door', DOOR_HINGE, 'body'),                                                                          # the ladder's door; turns about y
    ('hatch_spine', (HATCH_SPINE['half'], round(ridge_y(-2.50, HATCH_SPINE['half']), 3), -2.50), 'body'),  # turns about z
    ('canard_l', CANARD_HINGE[0], 'body'),
    ('canard_r', (-CANARD_HINGE[0][0],) + CANARD_HINGE[0][1:], 'body'),
    ('elevon_l_in', ELEVON_HINGES[0][0], 'body'),
    ('elevon_l_out', ELEVON_HINGES[1][0], 'body'),
    ('elevon_r_in', (-ELEVON_HINGES[0][0][0],) + ELEVON_HINGES[0][0][1:], 'body'),
    ('elevon_r_out', (-ELEVON_HINGES[1][0][0],) + ELEVON_HINGES[1][0][1:], 'body'),
    ('rudder', RUDDER_HINGE[0], 'body'),
    ('gear_nose', GEAR_NOSE['pivot'], 'body'),
    ('gear_l', GEAR_MAIN['pivot'], 'body'),
    ('gear_r', (-GEAR_MAIN['pivot'][0],) + GEAR_MAIN['pivot'][1:], 'body'),
    ('door_nose_l', (0.28, 1.371, 5.00), 'body'),
    ('door_nose_r', (-0.28, 1.371, 5.00), 'body'),
    ('door_main_l', (0.70, 1.32, -3.40), 'body'),
    ('door_main_r', (-0.70, 1.32, -3.40), 'body'),
] + [('petal_%02d' % i, petal_root(i)[0], 'body') for i in range(NOZZLE['petals'])]

PARTS = ['body', 'surfaces', 'powerplant', 'gear']                            # blender/body.py, surfaces.py, powerplant.py, gear.py
BUDGET = 40000                                                                # triangles, the whole hull
SHARES = {'body': 10500, 'surfaces': 9500, 'powerplant': 8500, 'gear': 7500}  # 36000: the rest is headroom

FAR = 0.06  # the far version (build.py --far): how many metres it may be off

POSES = {  # {pose: {node: (axis, degrees)}}, for previews only
    'gear-up': {
        'gear_nose': ('x', -90), 'gear_l': ('z', -90), 'gear_r': ('z', 90),
        'door_nose_l': ('z', -DOOR_NOSE_OPEN), 'door_nose_r': ('z', DOOR_NOSE_OPEN),
        'door_main_l': ('z', DOOR_MAIN_OPEN), 'door_main_r': ('z', -DOOR_MAIN_OPEN),
        'hatch_spine': ('z', HATCH_SPINE['open']),
    },
    'canopy-open': {'canopy': ('z', CANOPY_OPEN)},
    'door-open': {'door': ('y', DOOR_OPEN)},
    'boarding': {'canopy': ('z', CANOPY_OPEN), 'door': ('y', DOOR_OPEN)},
}

VIEWS = {                                                # {name: (camera, target, fov degrees)}, each matched to a frame of the reference board
    'ref01': ((-11.0, 2.0, 9.0), (0.0, 2.3, -0.5), 40),  # frames/01: starboard front three-quarter, on the gear
    'ref03': ((17.0, 2.6, -0.3), (0.0, 2.6, -0.3), 40),  # frames/03: true port side, nose left
    'ref05': ((0.0, 1.7, -13.5), (0.0, 2.2, -8.6), 35),  # frames/05: dead astern, the nozzle filling the tail
    'ref13': ((3.6, 0.7, -1.2), (1.3, 1.2, -3.4), 60),   # frames/13: under the port wing root at the main leg and its well
    'ref15': ((4.2, 2.6, 3.6), (0.7, 2.5, 2.4), 45),     # frames/15 and 04: the port flank at the cockpit, the sill and the stencils
    'intake': ((3.0, 2.1, 4.6), (1.2, 1.9, 1.2), 40),    # frames/01 and 37: into the port intake under the canard
}
