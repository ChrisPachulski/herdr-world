# Duck Dodgers' ship (the Protectorate cruiser of the series, 2003-2005): the measures every
# Blender part of its hull shares. Read by world/ships/blender/build.py and by each part beside
# this file (import measures as M). Every number is taken from the hull the page builds in code
# today (plan.js and hull.js in the folder above), so the new hull keeps its bounds, its stance
# and every point the page relies on. Nothing here may be changed by a part.
#
# The frame is the contract's: metres, +z the nose, +y up, +x the ship's own left (port), the
# deck at y = 0. A point along the body is t, its share of the length from the tail (0) to the
# nose (1). A bearing round the body is measured from the crown: 0 the top line, pi / 2 the
# flank, pi the keel; the port side is +bearing (x = r sin b), starboard its mirror.
import math

TAU = math.tau


def rgb(hex6):
    """'#RRGGBB' as the (r, g, b) a paint takes."""
    return tuple(round(int(hex6[i:i + 2], 16) / 255, 3) for i in (1, 3, 5))


###############
# Paints: the ship's own colours, as kit.js (PAL) and hull.js have them today
###############

PAINTS = {                                                  # name: ((r, g, b), roughness, metalness)
    'hull': (rgb('#D9DBD8'), 0.6, 0.1),                     # the silver-grey body, PAL.hull
    'seam': (rgb('#82837F'), 0.7, 0.0),                     # hairline seams, 0.6 of the hull
    'plate2': (rgb('#CCD1D2'), 0.6, 0.1),                   # the odd panel and the square flank panel
    'belly': (rgb('#BBC9CC'), 0.65, 0.05),                  # the pale grey-blue belly panel aft
    'teal': (rgb('#0F93B2'), 0.55, 0.0),                    # the top field, the canopies' trim, PAL.teal
    'teal_deep': (rgb('#0B5465'), 0.55, 0.0),               # the stern cap, the fin's strip, panels, PAL.tealDeep
    'teal_flank': (rgb('#126A7C'), 0.55, 0.0),              # the lamp panel low on each flank
    'teal_pale': (rgb('#8FE3EA'), 0.5, 0.0),                # the pylons' upper face, the nacelles' panels
    'teal_seam': (rgb('#095A6D'), 0.7, 0.0),                # seams on teal, 0.6 of it
    'cone': (rgb('#72B9C0'), 0.45, 0.2),                    # the bow's cone cap
    'collar': (rgb('#08798C'), 0.5, 0.1),                   # the bolted collar behind it
    'pod': (rgb('#71AFB5'), 0.5, 0.1),                      # the fin's teardrop pod, the spikes
    'fin': (rgb('#B1B7B9'), 0.6, 0.1),                      # the tail fin's grey
    'steel': (rgb('#42758F'), 0.5, 0.3),                    # the two small swept strakes
    'white': (rgb('#F2F2ED'), 0.55, 0.0),                   # the nacelle drums, the turret's ball
    'pink': (rgb('#DDAFC4'), 0.5, 0.0),                     # the rim round each nacelle's bowl
    'violet': (rgb('#7F729B'), 0.5, 0.1),                   # the nacelles' exhaust collar
    'window': (rgb('#5C53D4'), 0.25, 0.0),                  # the nacelles' square windows
    'window_frame': (rgb('#322C64'), 0.5, 0.0),
    'throat': (rgb('#473F60'), 0.6, 0.2),                   # inside the exhaust
    'slot': (rgb('#1A2333'), 0.8, 0.0),                     # the flank slot's floor: dark blue, not black
    'pipe': (rgb('#8393A4'), 0.45, 0.4),                    # the tube in the slot
    'sleeve': (rgb('#A9B6C4'), 0.4, 0.5),                   # its bands
    'well': (rgb('#344A63'), 0.7, 0.0),                     # the turret well's walls
    'joint': (rgb('#36576B'), 0.5, 0.3),                    # the turret's dark joints
    'turret': (rgb('#357C8B'), 0.5, 0.2),                   # its stalk, crown and gun pods
    'barrel': (rgb('#ACC0C2'), 0.4, 0.5),
    'gear': (rgb('#B7BDBF'), 0.5, 0.2),                     # the legs' housings
    'gear_dark': (rgb('#3E4852'), 0.6, 0.3),                # their joints and feet
    'chrome': (rgb('#C5CFD1'), 0.2, 1.0),                   # the pistons
    'pad': (rgb('#0B5465'), 0.5, 0.2),                      # the transporter pad's rim on the deck
    'pad_face': (rgb('#4A8A8C'), 0.5, 0.0),
    'glass': (rgb('#203844'), 0.15, 0.0),                   # dark ports (the nacelles' side ports, unlit)
    'lit_cream': (rgb('#E7E2B2'), 0.3, 0.0),                # portholes, flank lamps, canopy windows
    'lit_bowl': (rgb('#F2B13A'), 0.3, 0.0),                 # each nacelle's front bowl
    'lit_red': (rgb('#FF251F'), 0.3, 0.0),                  # the roof beacon, the port navigation light
    'lit_green': (rgb('#51C653'), 0.3, 0.0),                # the starboard navigation light, the nacelle face light
    'lit_cyan': (rgb('#67D2D8'), 0.3, 0.0),                 # the turret's face
}

###############
# The body: a circular section all the way, flat on top, the belly sweeping up aft
###############

NOSE, TAIL, AXIS, R = 13.8, -8.6, 3.6, 1.85                # the nose's tip, the tail's end, the axis over the deck, the fullest radius
LENGTH = NOSE - TAIL                                        # 22.4 m: 6 to 1
BOW, BLUNT, SWEEP, TAIL_BELLY, CAP = 0.22, 1.7, 0.35, -0.12, 0.045
BOW_T = 0.956                                               # where the skin ends and the collar and cone begin
TOP = AXIS + R                                              # the flat top line, 5.45, from the tail's cap to the bow


def at_t(t):
    """z at t."""
    return TAIL + t * LENGTH


def t_at(z):
    return (z - TAIL) / LENGTH


def _lines(t):
    t = min(max(t, 0.0), 1.0)
    w = min(1.0, max(0.0, (SWEEP - t) / SWEEP))
    down = 1 - (1 - TAIL_BELLY) * w * w
    if t > 1 - BOW:
        u = min(1.0, (t - (1 - BOW)) / BOW)
        closing = (1 - u ** BLUNT) ** (1 / BLUNT)
    elif t < CAP:
        closing = math.sqrt(max(0.0, 1 - ((CAP - t) / CAP) ** 2))
    else:
        closing = 1.0
    mid, half = (1 - down) / 2, (1 + down) / 2 * closing
    return R * (mid + half), R * (mid - half)


def radius_at(t):
    """The body's radius at t (its section is a circle about axis_at(t))."""
    up, down = _lines(t)
    return 0.0 if t <= 0 or t >= 1 else (up - down) / 2


def axis_at(t):
    """The height of the section's middle at t: AXIS forward, rising aft of t 0.35."""
    up, down = _lines(t)
    return AXIS + (up + down) / 2


def skin(t, bearing, lift=0.0):
    """The point of the skin at t and a bearing, lifted off it along the radius."""
    r = radius_at(t) + lift
    return (r * math.sin(bearing), axis_at(t) + r * math.cos(bearing), at_t(t))


def keel(t):
    return axis_at(t) - radius_at(t)


def normal(bearing):
    return (math.sin(bearing), math.cos(bearing), 0.0)


# The rings the skin is lofted through, nose to tail, for shipkit.fuselage(STATIONS).
STATION_T = [BOW_T, 0.94, 0.92, 0.895, 0.865, 0.83, 0.78, 0.70, 0.62, 0.50, 0.42, 0.35, 0.31, 0.26, 0.21,
             0.16, 0.12, 0.085, 0.06, CAP, 0.03, 0.018, 0.008, 0.002]
STATIONS = [{'z': round(at_t(t), 4), 'rx': round(radius_at(t), 4), 'ry': round(radius_at(t), 4),
             'cy': round(axis_at(t), 4)} for t in STATION_T]

# The bow: a bolted collar and a cone cap, lathed about z through (0, BOW_Y). (z, radius) pairs.
BOW_Y = axis_at(BOW_T) + 0.025
_B, _BR = at_t(BOW_T), radius_at(BOW_T)
COLLAR = [(_B - 0.021, _BR - 0.018), (_B, _BR + 0.019), (_B + 0.17, _BR + 0.004), (_B + 0.21, _BR - 0.057)]
CONE = [(_B + 0.19, _BR - 0.06), (_B + 0.27, _BR - 0.077), (_B + 0.5, _BR * 0.68), (NOSE - 0.11, _BR * 0.25),
        (NOSE - 0.025, _BR * 0.08), (NOSE, 0.0)]
COLLAR_BOLTS = 14                                           # bolt heads round the collar (04, 46)
STERN_CAP_T = 0.036                                         # aft of this the tail's cap is deep teal

###############
# The livery on the body: fields of paint as (t, bearing) outlines on the port side (mirror them)
###############


def _bezier(p, n=12):
    out = []
    for i in range(n + 1):
        u = i / n
        k = len(p) - 1
        c = [math.comb(k, j) * (1 - u) ** (k - j) * u ** j for j in range(k + 1)]
        out.append((sum(c[j] * p[j][0] for j in range(k + 1)), sum(c[j] * p[j][1] for j in range(k + 1))))
    return out


# The teal top field: the crown from t 0.06 to 0.91 and this edge down each flank (01, 46).
TEAL_TOP = (_bezier([(0.91, 0.0), (0.87, 0.83), (0.80, 1.21), (0.67, 1.21)])
            + _bezier([(0.67, 1.21), (0.46, 1.24), (0.27, 1.17), (0.17, 0.85)])[1:]
            + _bezier([(0.17, 0.85), (0.09, 0.57), (0.06, 0.0)])[1:])
# The long pointed silver band inside it on each flank, closed: its upper edge then its lower.
SILVER_BAND = (_bezier([(0.22, 1.045), (0.39, 0.82), (0.70, 0.60), (0.813, 0.68)])
               + _bezier([(0.813, 0.68), (0.845, 0.71), (0.798, 0.88)])[1:]
               + _bezier([(0.798, 0.88), (0.72, 1.025), (0.40, 1.13), (0.22, 1.045)])[1:])
BAND_OVALS = {'t': [0.755, 0.774, 0.793], 'bearing': 0.81, 'half': (0.123, 0.044)}   # three dark oval fittings near its bow end
PI = math.pi
LAMP_PANEL = [(0.257, 2.24), (0.289, 2.24), (0.282, 1.99), (0.371, 1.99), (0.397, PI), (0.25, PI)]     # teal_flank, wraps the keel
MID_PANEL = [(0.45, 2.51), (0.495, 2.51), (0.495, 2.58), (0.55, 2.58), (0.55, 2.91), (0.536, 2.91),
             (0.536, PI), (0.429, PI), (0.429, 2.8), (0.45, 2.8)]                                       # teal, stepped (04)
BOW_PANEL = [(0.71, 2.64), (0.815, 2.64), (0.805, PI), (0.706, PI)]                                     # teal, behind the turret
AFT_PANEL = [(0.064, 2.95), (0.108, 2.55), (0.206, 2.32), (0.244, 2.51), (0.262, PI), (0.079, PI)]     # belly, pale
BELLY_SEAMS = [0.12, 0.204, 0.41, 0.57, 0.68, 0.855]       # raked seams low on the flank at these t, a rivet pair by each (09)

###############
# The flank, per side (01, 02, 45, 46)
###############

SLOT = {'t': (0.25, 0.55), 'bearing': 1.72, 'high': 0.34, 'deep': 0.16}            # the long dark slot
SLOT_PIPE = {'r': 0.098, 'lift': 0.078, 'bands': [0.09, 0.30, 0.58, 0.83]}         # the tube in it, proud of the skin, on four brackets
SQUARE = {'t': 0.585, 'bearing': 1.68, 'size': 0.36, 'long': 1.5}                  # the outlined panel forward of the slot
DOTS = {'t': (0.561, 0.570), 'bearing': 1.88, 'r': 0.034}                          # two tiny studs under the slot's fore end
LAMPS = {'t': (0.308, 0.346), 'bearing': 2.15, 'r': 0.21}                          # two big cream lamps on LAMP_PANEL
PIN_LAMPS = {'t': (0.263, 0.279, 0.294), 'bearing': 2.14, 'r': 0.082}              # three small ones aft of them
KEEL_LAMP = {'t': 0.505, 'bearing': 2.75, 'r': 0.085}
PORTS = {'t': ((0.696, 0.711, 0.726), (0.742, 0.757, 0.772)), 'bearing': (1.51, 1.69), 'r': 0.085}   # six cream portholes, two rows
NAV = {'t': 0.793, 'bearing': 1.70, 'r': 0.08}                                     # red to port (+x), green to starboard
NOSE_OVAL = {'t': 0.905, 'bearing': 2.05, 'half': (0.245, 0.064)}                  # the teal oval low near the bow (46; the page draws it at t 0.955)

###############
# The top line
###############

# The aft housing just ahead of the fin (45): (share of its length, half width, height over TOP).
HOUSING = {'z': (at_t(0.12), at_t(0.12) + 4.36), 'sunk': 0.25,
           'profile': [(0, 0.18, 0.02), (0.10, 0.37, 0.12), (0.24, 0.65, 0.28), (0.45, 0.92, 0.50), (0.65, 1.02, 0.62),
                       (0.78, 0.99, 0.65), (0.86, 0.96, 0.58), (0.94, 0.91, 0.38), (1, 0.75, -0.04)],
           'windows': (0.40, 0.52, 0.64), 'window': (0.11, 0.106),                 # three lit round windows a side, half length and half height
           'screen': (0.77, 0.99)}                                                 # the pale slatted windscreen across its front
RIDGE = {'t': (0.47, 0.68), 'wide': 0.63, 'high': 0.14}                            # the long low forward ridge the bridge lies under
ROOF_LAMPS = {'t': (0.385, 0.415, 0.445), 'half': (0.085, 0.25)}                   # three cream lenses on the crown
BEACON = (0.0, TOP + 0.1, at_t(0.562))                                             # the red beacon's base, a 0.26 x 0.09 x 0.42 box; the ball r 0.085 on it
ROOF_FITTING = {'t': 0.635, 'half': (0.10, 0.18), 'lift': 0.135}

###############
# The tail: the fin, its pod, the two strakes
###############

FIN_ROOT = TOP - 0.10                                       # the fin's outline is measured from here: sunk 0.1 m into the crown
FIN_OUTLINE = [(0.215, 0), (0.16, 0.9), (0.115, 1.63), (0.073, 2.2), (0.036, 2.58), (-0.018, 2.8), (-0.097, 2.83),
               (-0.168, 2.78), (-0.085, 2.55), (0.012, 0.3), (0.045, 0)]           # (t, metres over FIN_ROOT): the first seven a smooth curve, the rest straight
FIN = [(round(at_t(t), 3), round(FIN_ROOT + h, 3)) for t, h in FIN_OUTLINE]        # the same as (z, y)
FIN_THICK = 0.24                                            # at the root; the reference thins it to the tip
FIN_TIP = FIN[7]                                            # (-12.363, 8.13): the hull's aftmost point; FIN[6] its highest, y 8.18
FIN_STRIP = {'foot': 0.4, 'top': 2.42, 'wide': 0.8}         # the deep teal strip along the trailing edge (FIN[8] to FIN[9]), over FIN_ROOT
FIN_SPIKES = (0.2, 0.5, 0.8)                                # three slender spikes on it, shares of the strip's height, pointing aft, 0.7 m long
FIN_POD = {'at': (0.0, FIN_ROOT + 1.15, at_t(0.107)), 'z': (-1.1, 0.81), 'half': (0.27, 0.156),
           'lights': (-0.27, 0.47)}                         # the teardrop pod through the fin, two cream lights a side
# Each strake's sections from root to tip: (x, y, z of mid chord, half chord, half thickness).
STRAKE = [(0.62, 4.83, at_t(0.065) + 0.34, 1.12, 0.13), (1.05, 4.97, at_t(0.068), 0.96, 0.118),
          (1.49, 5.15, at_t(0.05), 0.76, 0.074), (1.87, 5.29, at_t(0.028), 0.46, 0.045),
          (2.16, 5.38, at_t(0.02) - 0.46, 0.22, 0.025), (2.29, 5.40, at_t(0.02) - 0.9, 0.0, 0.0)]

###############
# The engines: a drum each side on a flat pylon
###############

NAC_X, NAC_Y, NAC_R = 4.3, AXIS, 0.9                        # each drum's axis: out from the middle, over the deck; its radius
NAC_Z = (at_t(0.05), at_t(0.29))                            # its rear (the exhaust) and its front (the bowl): -7.48 to -2.104
NAC_LONG = NAC_Z[1] - NAC_Z[0]
NACELLE_L, NACELLE_R = (NAC_X, NAC_Y, NAC_Z[0]), (-NAC_X, NAC_Y, NAC_Z[0])
DRUM = [(0, 0.51), (0.02, 0.56), (0.066, 0.59), (0.102, 0.77), (0.16, 0.91), (0.25, 0.99), (0.43, 1), (0.64, 1),
        (0.76, 0.97), (0.86, 0.92), (0.925, 0.85), (0.955, 0.77)]                  # (share of NAC_LONG from the rear, share of NAC_R)
DRUM_RIM = (0.944, 0.975, 0.79, 0.56)                       # the pink rim: from, to (shares of the length), outer and inner radius (shares of NAC_R)
BOWL = {'r': 0.643 * NAC_R, 'from': 0.966, 'to': 1.003}     # the glowing bowl's dome in the rim
EXHAUST = {'r': 0.43 * NAC_R, 'lip': 0.59 * NAC_R, 'from': -0.045, 'to': 0.102}    # the nozzle at the rear, metres and shares as the drum's
DRUM_WINDOWS = {'n': 6, 'from': 0.74, 'to': 0.883}          # six square violet windows round the drum near its front
DRUM_PORTS = {'at': (0.34, 0.45, 0.56), 'r': 0.063}         # three round ports on each side face, in a teal panel from 0.21 to 0.67
DRUM_PANELS = {'from': 0.25, 'to': 0.64, 'half': 0.115 * TAU}   # pale teal panels on the top, the bottom (bearing 0, pi)
DRUM_LIGHT = {'at': 0.178, 'up': 0.84, 'in': 0.43}          # the green face light, top inboard-outboard as hull.js places it
PYLON_ROOT = (at_t(0.08), at_t(0.28))                       # where its root runs along the body: -6.808 to -2.328
_PC, _PH = (PYLON_ROOT[0] + PYLON_ROOT[1]) / 2, (PYLON_ROOT[1] - PYLON_ROOT[0]) / 2
# Its sections from the body to the drum: (x, y, z of mid chord, half chord, half thickness, wrap).
# With a wrap the section follows the body's flank that far off the skin (x is then not used).
PYLON = [(0, NAC_Y + 0.33, _PC + 0.44, _PH + 0.70, 0.64, -0.032), (0, NAC_Y + 0.32, _PC + 0.38, _PH + 0.62, 0.56, 0.018),
         (0, NAC_Y + 0.29, _PC + 0.29, _PH + 0.48, 0.45, 0.079), (1.96, NAC_Y + 0.23, _PC + 0.18, _PH + 0.31, 0.33, None),
         (2.10, NAC_Y + 0.19, _PC + 0.08, _PH + 0.15, 0.26, None), (2.28, NAC_Y + 0.16, _PC - 0.02, _PH - 0.035, 0.215, None),
         (2.49, NAC_Y + 0.13, _PC - 0.09, _PH - 0.18, 0.19, None), (2.78, NAC_Y + 0.10, _PC - 0.17, _PH - 0.33, 0.18, None),
         (3.42, NAC_Y + 0.03, _PC - 0.28, _PH - 0.48, 0.15, None), (NAC_X, NAC_Y, _PC - 0.30, _PH - 0.63, 0.125, None)]

###############
# Under the belly: the turret, the legs, the pad on the deck
###############

TURRET_T = 0.62
WELL = (0.0, keel(TURRET_T), at_t(TURRET_T))                # the middle of the square hatch on the keel: every turret node's pivot
WELL_SIZE, WELL_DEEP = 0.9, 0.28                            # the hatch's side, the well's depth up into the body
STROKE = 0.95                                               # the stalk slides this far up into the well when stowed
COVER_SLIDE = (0.0, 0.15, -0.44)                            # the cover lifts and slides aft as the turret comes out
HEAD = (WELL[0], WELL[1] - 0.765, WELL[2])                  # the ball's middle, deployed: it nods about x here
BALL_R = 0.357
BARREL = {'x': 0.36, 'y': -0.026, 'from': -0.35, 'to': 1.024}                      # each gun's axis off the ball's middle, along +z
# The three legs (invention: no frame shows the ship landed). (t, x) of each, nose, port, starboard.
LEGS = [(0.8, 0.0), (0.2, 1.15), (0.2, -1.15)]


def leg(i):
    """Leg i: the node's pivot (it folds into this), its hinge under the skin, its ankle, its foot on the deck."""
    t, x = LEGS[i]
    z = at_t(t)
    y = axis_at(t) - math.sqrt(radius_at(t) ** 2 - x * x)
    foot = (x * 1.11, 0.0, z + (0.34 if i == 0 else -0.27))
    return {'top': (x, round(y + 0.13, 4), z), 'hinge': (x, round(y - 0.115, 4), z), 'ankle': (foot[0], 0.24, foot[2]), 'foot': foot}


FOOT_R = 0.41                                               # each foot pad, sunk 1 cm under the deck
DECK_PAD = {'at': (-6.2, 0.0, 7.4), 'r': 0.95, 'rim': 0.04, 'top': 0.05}           # the transporter pad beside the starboard bow; it stays on the berth

###############
# What build.py reads
###############

NODES = [                                                   # (name, pivot, parent): parents first
    ('body', (0, 0, 0), None),                              # the fixed hull: skin, canopies, fin, strakes, pylons
    ('nacelle_l', NACELLE_L, 'body'),                       # each drum on the middle of its exhaust: fixed; the page hangs its flame here
    ('nacelle_r', NACELLE_R, 'body'),
    ('turret', WELL, 'body'),                               # the well's walls and the mount in it: fixed
    ('turret_cover', WELL, 'turret'),                       # the hatch's cover, modelled shut; slides by COVER_SLIDE
    ('turret_stalk', WELL, 'turret'),                       # the stalk, modelled out; slides up by STROKE to stow
    ('turret_head', HEAD, 'turret_stalk'),                  # the ball and its guns: nods about x
    ('gear_n', leg(0)['top'], 'body'),                      # each leg folds into the top of its own socket
    ('gear_l', leg(1)['top'], 'body'),
    ('gear_r', leg(2)['top'], 'body'),
    ('pad', DECK_PAD['at'], 'body'),                        # ground equipment
]
PARTS = ['fuselage', 'tail', 'engines', 'under']            # blender/<part>.py
SHARES = {'fuselage': 13000, 'tail': 5000, 'engines': 10500, 'under': 7500}        # triangles: 36000 of the 40000
BUDGET = 40000
FAR = 0.06  # the far version (build.py --far): how many metres it may be off

POSES = {                                                   # {pose: {node: (axis, degrees[, (dx, dy, dz) slide])}}
    'gear-up': {'gear_n': ('x', 80), 'gear_l': ('x', -80), 'gear_r': ('x', -80)},
    'docked': {'turret_stalk': ('x', 0, (0, STROKE, 0))},   # as it stands in the hangar: the page hides the stowed stalk
    'flight': {'gear_n': ('x', 80), 'gear_l': ('x', -80), 'gear_r': ('x', -80), 'turret_cover': ('x', 0, COVER_SLIDE)},
}
VIEWS = {                                                   # {name: (camera, target, fov degrees)}: each matches a reference frame
    'ref02': ((46.0, 3.2, 0.5), (0.0, 4.6, 0.5), 34),       # 02-low-side: the whole profile, port side, nose left
    'ref46': ((-24.0, 4.5, 26.0), (0.0, 4.4, 2.5), 42),     # 46-run-side: off the starboard bow, the cone cap near
    'ref45': ((9.5, 2.6, -0.5), (2.0, 4.7, -4.6), 52),      # 45-flank-close: the rear flank, slot, lamps, pylon, nacelle, fin
    'ref40': ((17.0, 9.5, -17.0), (0.0, 4.6, -2.5), 40),    # 40-rear34-title: rear three-quarter from above the flank
    'ref07': ((8.2, 1.3, 1.8), (3.4, 4.3, -5.0), 55),       # 07-nacelle-rear: under the pylon, into the nacelle's bowl
    'ref09': ((3.4, 0.45, 8.6), (0.0, 1.25, 5.3), 50),      # 09-turret-under: the belly, the well and the turret
}
