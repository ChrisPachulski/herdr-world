# The USS Enterprise NCC-1701 of Star Trek (2009), as a hull built in Blender: every measure the
# parts share, taken from the hull as the page builds it today (hull.js and plan.js beside this
# folder), so the new hull keeps its bounds, its place in the cradle and every point the page
# relies on. The frame is the contract's: metres, +z the bow, +y up, the deck at y = 0, +x the
# ship's own left. The ship is a display model 11.7 m across its saucer; it has no landing gear and
# never touches the deck: it lies in a cradle that stays on the berth when it leaves.
import math

TAU = math.tau

###############
# The frame
###############

SCALE = 0.09                                                          # hull metres to one metre of the rooms inside (plan.js)
BOW = 13.65                                                           # z of the rooms' origin, just inside the saucer's forward rim
LEVEL = 7.8                                                           # y of the saucer's rim plane
CORE = BOW - 63.5 * SCALE                                             # z of the saucer's axis, 7.935
BOUNDS = {'fore': 13.78, 'aft': 12.22, 'half': 10.46, 'tall': 10.22}  # sizes.json today; half is the control stand, not the hull
HULL_HALF = 4.05                                                      # the hull's own half width: the nacelles' flanks (the saucer is 5.85)

###############
# The saucer (part: saucer), a body of revolution about x = 0, z = CORE
###############

RIM = 5.85                                                                                                                                                # the saucer's radius
RIM_HALF = 0.14                                                                                                                                           # the rim band is this far above and below LEVEL
RIM_STEP = 0.046                                                                                                                                          # the band's middle is recessed this deep between y -0.092 and +0.090
SAUCER_TOP = [(RIM, 0.14), (5.72, 0.202), (5.50, 0.224), (4.50, 0.30), (3.31, 0.397), (2.08, 0.51), (1.12, 0.59), (0.0, 0.60)]                            # (radius, y above LEVEL), rim to centre
SAUCER_BOTTOM = [(0.0, -0.86), (0.61, -0.82), (1.05, -0.72), (1.44, -0.59), (2.00, -0.48), (3.07, -0.373), (4.60, -0.293), (5.55, -0.219), (RIM, -0.14)]  # centre to rim
TEARDROP = [(1.38, 0.552), (1.32, 0.612), (1.22, 0.675), (1.05, 0.70), (0.72, 0.75), (0.55, 0.85), (0.39, 0.875), (0.0, 0.885)]                           # the bridge superstructure today, a plain lathe
VENT_BAND = ((0.75, 0.750), (0.61, 0.831))                                                                                                                # the cone of grille slats round the superstructure
DOME = [(0.37, 0.875), (0.334, 0.95), (0.26, 1.011), (0.13, 1.052), (0.0, 1.066)]                                                                         # the bridge dome, lit from inside; its crown is y 8.866
LOWER_DOME = [(0.43, -0.831), (0.39, -0.873), (0.30, -0.918), (0.18, -0.945), (0.0, -0.952)]                                                              # the lit sensor dome under the centre
DECK_LAMPS = [(-1.8, 0.365, 3.21), (0.0, 0.383, 3.46), (1.8, 0.365, 3.21)]                                                                                # floodlamps on the top, (x, y above LEVEL, z ahead of CORE); they light the registry
BELLY_LAMPS = [(-0.99, -0.61, 0.66), (0.99, -0.61, 0.66)]                                                                                                 # floodlamps under the saucer, same frame
NAV_LAMPS = {'lamp_port': (RIM - 0.012, 0.037, 0.0), 'lamp_starboard': (-(RIM - 0.012), 0.037, 0.0)}                                                      # red on +x, green on -x, on the rim abeam the axis
DECK_RECESS = [(-2.34, 0.49, -0.42), (2.34, 0.49, -0.42)]                                                                                                 # long shallow slots with two lamps each, aft of abeam (frame 46)
REGISTRY_HATCH = (0.0, 0.73 * RIM)                                                                                                                        # (x, z ahead of CORE): the small dark hatch with two lit ports, between the two arcs of the registry (frame 02)

# The spine: the raised fairing from the bridge aft to the rim, ending astride the impulse engines.
SPINE = [  # (z, half width, y of its middle, height above, depth below), aft to fore
    (2.065, 0.91, 7.791, 0.137, 0.142),
    (2.345, 0.91, 7.833, 0.168, 0.18),
    (2.855, 0.76, 7.919, 0.145, 0.16),
    (4.205, 0.53, 8.17, 0.14, 0.12),
    (6.385, 0.40, 8.31, 0.18, 0.13),
    (7.115, 0.41, 8.31, 0.20, 0.13),
]
IMPULSE = [(-0.46, 7.795, 2.041), (0.46, 7.795, 2.041)]  # the middle of each red port's face, on the aft rim; the page's flares sit 1 cm aft of it
IMPULSE_SIZE = (0.78, 0.27)                              # each port, across and high: an oval wedge, blunt inboard, pointed outboard

###############
# The secondary hull, the neck and the bay (part: engineering)
###############

AXIS = 4.6                 # y of the secondary hull's axis
STERN = BOW - 222 * SCALE  # z of the bay's sill, -6.33
FORE = STERN + 7.6         # z of the deflector's rim, 1.27
BEAM = 1.45                # the secondary hull's greatest half width, at z -1.18


def _keel(z, r, cy, up, down, power):
    return {'z': z, 'rx': r, 'ry': up, 'cy': cy, 'n': 2.0 / power, 'bottom': down / up}


SECONDARY = [  # shipkit.fuselage() stations, stern to deflector
    _keel(STERN - 0.045, 1.05, AXIS - 0.141, 0.86, 0.85, 0.66),
    _keel(STERN + 0.30, 1.10, AXIS - 0.108, 0.91, 0.81, 0.78),
    _keel(STERN + 0.86, 1.16, AXIS - 0.06, 0.93, 0.91, 0.81),
    _keel(STERN + 1.72, 1.22, AXIS + 0.01, 0.91, 0.98, 0.85),
    _keel(STERN + 2.66, 1.32, AXIS + 0.015, 1.02, 1.16, 0.89),
    _keel(STERN + 3.9, 1.41, AXIS + 0.015, 1.16, 1.35, 0.94),
    _keel(STERN + 5.15, BEAM, AXIS - 0.015, 1.37, 1.42, 0.96),
    _keel(FORE - 0.92, 1.39, AXIS - 0.014, 1.33, 1.35, 0.98),
    _keel(FORE - 0.25, 1.32, AXIS, 1.22, 1.22, 1.0),
    _keel(FORE - 0.08, 1.21, AXIS, 1.18, 1.18, 1.0),
]
DEFLECTOR = (0.0, AXIS, FORE)  # the middle of the dish's rim plane
DEFLECTOR_R = 0.95             # the lit dish; its housing ring is 1.21 across the outside
DEFLECTOR_SPIKE = 0.326        # the hub's emitter stands this far ahead of FORE
DEFLECTOR_RIBS = 40            # radial ribs in the teal ring (frames 01, 17)

# The neck: one swept fin from the secondary hull's back up to the saucer's underside.
NECK = [  # kit.loft() sections, bottom first: rz is the half chord along z about cz
    {'y': 4.96, 'rx': 0.72, 'rz': 2.24, 'cz': -1.80, 'n': 2.25},
    {'y': 5.42, 'rx': 0.91, 'rz': 2.36, 'cz': -1.53, 'n': 2.4},
    {'y': 5.74, 'rx': 1.02, 'rz': 2.20, 'cz': -1.05, 'n': 2.5},
    {'y': 5.97, 'rx': 0.89, 'rz': 1.96, 'cz': -0.42, 'n': 2.55},
    {'y': 6.45, 'rx': 0.75, 'rz': 1.66, 'cz': 0.64, 'n': 2.75},
    {'y': 6.91, 'rx': 0.66, 'rz': 1.36, 'cz': 1.60, 'n': 2.9},
    {'y': 7.25, 'rx': 0.77, 'rz': 1.54, 'cz': 2.62, 'n': 2.8},
    {'y': 7.49, 'rx': 0.89, 'rz': 1.31, 'cz': 3.10, 'n': 2.75},
    {'y': 7.68, 'rx': 1.06, 'rz': 1.48, 'cz': 3.45, 'n': 2.75},
]
NECK_LAMPS = [(-0.34, 7.414, 1.577), (0.0, 7.414, 1.495), (0.34, 7.414, 1.577)]  # three floodlamps at the neck's head, shining down its aft face

BAY_FLOOR = LEVEL - 43.8 * SCALE                                                                        # y of the shuttlebay's deck, 3.858
BAY_SILL = STERN                                                                                        # z of its sill
BAY_MOUTH = {'half': 1.011, 'high': 1.47, 'floor': BAY_FLOOR - 0.057, 'z': BAY_SILL - 0.122}            # the lip of the opening: an arch, 22 % of its height below its widest line
BAY_THROAT = {'half': 0.941, 'high': 1.36, 'floor': BAY_FLOOR + 0.004, 'z': BAY_SILL - 0.062}           # the inner edge of the lip
BAY_BACK = BAY_SILL + 2.60                                                                              # z of the hangar's back wall; its deck is 1.66 wide
BAY_PARKED = [(0.43, BAY_FLOOR + 0.142, BAY_SILL + 0.66), (-0.43, BAY_FLOOR + 0.142, BAY_SILL + 1.16)]  # two parked shuttles, 1.35 of SHUTTLE's size, noses out, toed 14 degrees in
BAY_DOME = 0.326                                                                                        # the shut clamshell bulges this far aft of the sill
STERN_REGISTRY = (0.0, BAY_FLOOR - 0.105, BAY_SILL - 0.159)                                             # the middle of "NCC-1701" under the opening, 1.21 m wide, facing aft (frame 04)
SHUTTLE = {'long': 0.47, 'wide': 0.29, 'high': 0.14, 'rest': (0.0, BAY_FLOOR + 0.39, BAY_SILL)}         # one shuttle at the hull's scale, bow +z, built about its own middle

###############
# The pylons and nacelles (part: nacelles), the same either side: build +x and mirror
###############

POD_X = 3.0            # a nacelle's axis is this far off the centreline
POD_Y = 9.2            # and this high
POD_AFT = -12.1        # z of its aft face
POD_FORE = 1.7         # z of the collector's rim plane (the dome bulges 0.16 ahead of it)
SLOT = (-7.0, -1.6)    # the long recessed slot in each flank runs this far along z, at the flank's widest line, aft of the cowling (frames 06, 48)
STRIP_U = 0.65         # the light strip runs along the top edge, this many radians off the crown, on both sides


def _pod(z, r, h, dy, flair):
    return {'z': z, 'rx': r, 'ry': h - flair, 'cy': POD_Y + dy, 'n': 2.3, 'bottom': (h + flair) / (h - flair)}


NACELLE = [  # shipkit.fuselage() stations about x = 0; move the loft to +POD_X or -POD_X
    _pod(POD_AFT + 0.08, 0.49, 0.475, -0.075, 0.035),
    _pod(POD_AFT + 0.28, 0.55, 0.527, -0.066, 0.032),
    _pod(POD_AFT + 0.85, 0.552, 0.521, -0.061, 0.027),
    _pod(POD_AFT + 2.05, 0.565, 0.549, -0.045, 0.025),
    _pod(-7.24, 0.600, 0.551, -0.054, 0.031),
    _pod(-4.62, 0.674, 0.619, -0.032, 0.05),
    _pod(-2.02, 0.855, 0.786, 0.007, 0.058),
    _pod(-0.81, 0.968, 0.884, 0.015, 0.030),
    _pod(0.13, 1.024, 0.929, 0.009, 0.022),
    _pod(0.71, 1.05, 0.932, 0.0, 0.016),
    _pod(1.16, 0.964, 0.88, -0.014, 0.012),
    _pod(POD_FORE - 0.26, 0.793, 0.737, -0.019, 0.003),
    _pod(POD_FORE - 0.14, 0.755, 0.713, -0.025, 0.002),
    _pod(POD_FORE - 0.048, 0.705, 0.665, -0.004, 0.0),
    _pod(POD_FORE, 0.638, 0.597, 0.0, 0.0),
]
COWL_FROM = 0.71                                                                                                          # from this z forward the nacelle is the dark cowling, not hull paint
COLLECTOR_R = 0.546                                                                                                       # the collector dome's glass; its seat ring is 0.627 outside
COLLECTOR_RIBS = 16                                                                                                       # radial ribs round the bright emitter (frames 14, 49)
AFT_CAP = {'at': (0.0, POD_Y - 0.075, POD_AFT), 'r': 0.374, 'ring': 0.49, 'vanes': 16}                                    # the lit disc and its ring of vanes, about the nacelle's own axis
FIN = [(0.714, 0.15, -0.22, 0.64), (0.824, 0.11, -0.13, 0.49), (0.946, 0.067, -0.08, 0.31), (1.018, 0.014, -0.20, 0.08)]  # the short fin on top: (y above POD_Y, half width, z, half chord); its tip is the hull's highest point
POD_REGISTRY = {'z': (-4.9, -1.9), 'high': 0.28}                                                                          # "NCC-1701" on each nacelle's outer flank above the slot's forward half, read from abeam (frame 48)

PYLON = [  # kit.loft() sections for +x, bottom first; mirror cx for -x
    {'y': 4.84, 'cx': 0.78, 'cz': -4.47, 'rx': 0.25, 'rz': 1.23, 'n': 2.6},
    {'y': 5.04, 'cx': 0.89, 'cz': -4.52, 'rx': 0.26, 'rz': 1.42, 'n': 2.6},
    {'y': 5.29, 'cx': 1.13, 'cz': -4.63, 'rx': 0.23, 'rz': 1.50, 'n': 2.6},
    {'y': 5.59, 'cx': 1.48, 'cz': -4.75, 'rx': 0.21, 'rz': 1.33, 'n': 2.6},
    {'y': 5.98, 'cx': 1.88, 'cz': -4.91, 'rx': 0.196, 'rz': 1.14, 'n': 2.6},
    {'y': 6.65, 'cx': 2.22, 'cz': -5.18, 'rx': 0.180, 'rz': 1.02, 'n': 2.6},
    {'y': 7.35, 'cx': 2.52, 'cz': -5.42, 'rx': 0.168, 'rz': 0.94, 'n': 2.6},
    {'y': 8.14, 'cx': 2.82, 'cz': -5.63, 'rx': 0.165, 'rz': 0.92, 'n': 2.6},
    {'y': 8.81, 'cx': POD_X, 'cz': -5.79, 'rx': 0.208, 'rz': 1.04, 'n': 2.6},
]
PYLON_ROOT = 5.3  # below this y the pylon is inside the secondary hull: the joint between the two parts

###############
# What stays on the berth (part: berth)
###############

PLINTH = {'at': (0.0, 0.1, -0.3), 'size': (3.4, 0.2, 8.6)}       # the cradle's base slab on the deck
SADDLES = [(0.79, 4.51, 1.29), (-2.67, 4.53, 1.29)]              # (z, y of the arc's centre, its radius): two saddles cup the secondary hull's belly
SADDLE_FOOT = 1.44                                               # a trestle's outer legs stand this far either side of the centreline
PAD = (8.2, 0.0, 11.4)                                           # the transporter pad on the deck, 0.84 in radius
PAD_TOP = 0.15                                                   # y of its top face: the page lays its rings, lamps and halo on it
STAND = (10.1, 0.0, 12.4)                                        # the pad's control stand
STAND_FACING = math.atan2(PAD[0] - STAND[0], PAD[2] - STAND[2])  # it is turned this far about y, to face the pad
DESK = {'y': 1.0, 'tilt': -0.35, 'size': (0.72, 0.085, 0.42)}    # the stand's sloped desk; the page lays its lettering and three sliders on the top

###############
# Paints: the ship's own colours as hull.js has them. The page paints each by name.
###############

PAINTS = {                                               # name: ((r, g, b), roughness, metalness)
    'hull': ((0.737, 0.769, 0.784), 0.47, 0.26),         # the pale grey-white plating
    'plate2': ((0.690, 0.725, 0.741), 0.50, 0.26),       # a panel a tone off the hull
    'seam': ((0.44, 0.46, 0.47), 0.6, 0.1),              # panel joints, 0.6 of the hull
    'band': ((0.20, 0.25, 0.29), 0.5, 0.2),              # the rim's two dark bands and the saucer's ring stripes
    'trim': ((0.329, 0.392, 0.427), 0.42, 0.21),         # grey fittings: housings, lips, lamp bodies
    'metal': ((0.604, 0.667, 0.690), 0.35, 0.6),         # bare metal: rings, vanes, clamshell leaves, saddles
    'cowl': ((0.188, 0.224, 0.267), 0.32, 0.21),         # the dark cowlings and engine surrounds
    'ink': ((0.141, 0.153, 0.173), 0.6, 0.0),            # the registry lettering
    'glass': ((0.21, 0.24, 0.32), 0.15, 0.0),            # the collector domes: dark glass over the lit ribs
    'bay': ((0.224, 0.231, 0.216), 0.65, 0.0),           # the hangar's walls
    'bay_frame': ((0.557, 0.537, 0.424), 0.46, 0.0),     # its pale gold-green trusses
    'bay_pipe': ((0.333, 0.443, 0.502), 0.35, 0.4),      # its pipes
    'bay_deck': ((0.204, 0.231, 0.216), 0.63, 0.0),      # its deck
    'cradle': ((0.188, 0.239, 0.278), 0.6, 0.1),         # the cradle's dark frame
    'cradle_plate': ((0.608, 0.651, 0.675), 0.5, 0.2),   # its pale columns
    'guide': ((0.871, 0.706, 0.443), 0.5, 0.0),          # amber guide marks on the berth
    'accent': ((0.439, 0.776, 0.875), 0.45, 0.0),        # the ship's accent: the two strips across the cradle's base
    'lamp_window': ((0.514, 0.902, 1.0), 0.3, 0.0),      # lit windows, blue-white
    'lamp_white': ((0.898, 0.976, 1.0), 0.3, 0.0),       # floodlamps, the bridge dome, the lower dome
    'lamp_impulse': ((0.965, 0.278, 0.208), 0.3, 0.0),   # the impulse ports
    'lamp_deflector': ((0.31, 0.90, 0.93), 0.3, 0.0),    # the dish's teal ribs
    'lamp_collector': ((0.52, 0.77, 0.94), 0.3, 0.0),    # the nacelles' front emitters and ribs
    'lamp_strip': ((0.467, 0.80, 0.90), 0.3, 0.0),       # the strips along the nacelles' top edges
    'lamp_aft': ((0.70, 0.93, 1.0), 0.3, 0.0),           # the nacelles' aft discs
    'lamp_port': ((0.929, 0.365, 0.325), 0.3, 0.0),      # the red running light, +x
    'lamp_starboard': ((0.384, 0.718, 0.60), 0.3, 0.0),  # the green one, -x
}

###############
# Nodes, parts, budget
###############

NODES = [                                                # (name, pivot, parent): parents first
    ('body', (0.0, 0.0, 0.0), None),                     # everything that flies
    ('bay_open', (0.0, BAY_FLOOR, BAY_SILL), 'body'),    # the open bay: lip lamps, leaves, hangar, parked shuttles; the page hides it under way
    ('bay_closed', (0.0, BAY_FLOOR, BAY_SILL), 'body'),  # the shut clamshell; the page shows it only under way
    ('shuttle', SHUTTLE['rest'], 'body'),                # the arriving shuttle; the page moves it and copies it for the escort
    ('cradle', (0.0, 0.0, 0.0), None),                   # ground equipment: plinth and trestles
    ('pad', PAD, None),                                  # ground equipment: the transporter pad
    ('stand', STAND, None),                              # ground equipment: its control stand
]
PARTS = ['saucer', 'engineering', 'nacelles', 'berth']
SHARES = {'saucer': 10500, 'engineering': 11500, 'nacelles': 10500, 'berth': 3500}  # triangles each part may spend: 36000 of the 40000
BUDGET = 40000
FAR = 0.06  # the far version (build.py --far): how many metres it may be off

POSES = {                                                   # the .glb holds both bays in place (the page shows one); previews of the stern want bay-open
    'bay-open': {'bay_closed': ('z', 0, (0.0, 0.0, 3.2))},  # the shut shell slid out of sight inside the hull
}
VIEWS = {                                                       # name: (camera, target, fov), each matched to a reference frame
    'ref-17': ((-6.0, 1.0, 24.0), (0.0, 6.2, 4.0), 40),         # from ahead and below: deflector, neck, saucer underside
    'ref-18': ((0.0, 8.7, 36.0), (0.0, 8.4, 6.0), 28),          # head-on just above the saucer: registry, dome, collectors
    'ref-01': ((16.0, 1.2, 12.0), (0.0, 6.5, 1.0), 45),         # the whole ship from below and to one side
    'ref-04': ((0.0, 4.4, -13.5), (0.0, 4.3, -6.3), 40),        # the stern square on: bay, registry, pylon roots
    'ref-48': ((7.5, 3.5, -16.0), (1.5, 7.5, -3.0), 45),        # from astern and below: nacelle flank, slot, impulse, rim bands
    'ref-49': ((5.2, 7.2, 5.5), (POD_X, POD_Y, POD_FORE), 40),  # a collector from below and ahead
    'ref-05': ((2.5, 11.5, -1.5), (0.0, 8.2, 5.5), 50),         # the saucer's top from astern: spine, dome, plating
}

###############
# The registry: the ship's own stroke letters (hull.js draws the same strokes on its canvas)
###############

STROKES = {  # each glyph in a unit square, x right, y down; None lifts the pen
    'U': [(0, 0), (0, 0.87), (0.12, 1), (0.88, 1), (1, 0.87), (1, 0)],
    'S': [(0.98, 0), (0.13, 0), (0, 0.13), (0, 0.36), (0.13, 0.48), (0.87, 0.48), (1, 0.60), (1, 0.87), (0.87, 1), (0, 1)],
    'E': [(1, 0), (0, 0), (0, 1), (1, 1), None, (0, 0.49), (0.82, 0.49)],
    'N': [(0, 1), (0, 0), (1, 1), (1, 0)],
    'T': [(0, 0), (1, 0), None, (0.5, 0), (0.5, 1)],
    'R': [(0, 1), (0, 0), (0.87, 0), (1, 0.12), (1, 0.37), (0.87, 0.49), (0, 0.49), None, (0.55, 0.49), (1, 1)],
    'P': [(0, 1), (0, 0), (0.87, 0), (1, 0.13), (1, 0.39), (0.87, 0.51), (0, 0.51)],
    'I': [(0.5, 0), (0.5, 1)],
    'C': [(1, 0.12), (0.87, 0), (0.14, 0), (0, 0.15), (0, 0.85), (0.14, 1), (0.87, 1), (1, 0.88)],
    '1': [(0.23, 0.24), (0.64, 0), (0.64, 1)],
    '7': [(0, 0), (1, 0), (0.40, 1)],
    '0': [(0.15, 0), (0.85, 0), (1, 0.16), (1, 0.84), (0.85, 1), (0.15, 1), (0, 0.84), (0, 0.16), (0.15, 0)],
    '-': [(0.17, 0.51), (0.83, 0.51)],
    '.': [(0.44, 1), (0.56, 1)],
}
NARROW = {'.': 0.24, 'I': 0.24, ' ': 0.48, '1': 0.72, '-': 0.68}                                                      # a glyph's width in heights; the rest are 1.21
SAUCER_NAME = {'words': 'U.S.S. ENTERPRISE', 'radius': 0.64 * RIM, 'height': 0.187, 'track': 0.040, 'weight': 0.105}  # the inner arc on the saucer's top, forward
SAUCER_NUMBER = {'words': 'NCC-1701', 'radius': 0.82 * RIM, 'height': 0.398, 'track': 0.135, 'weight': 0.213}         # the outer arc, much larger


def profile_y(profile, r):
    """The height of a (radius, y) profile at radius r, straight between its points."""
    points = sorted(profile)
    for (r0, y0), (r1, y1) in zip(points, points[1:]):
        if r0 <= r <= r1:
            return y0 + (y1 - y0) * (r - r0) / (r1 - r0) if r1 > r0 else y0
    return points[-1][1] if r > points[-1][0] else points[0][1]


def on_saucer(profile=None):
    """The saucer's top (or the profile given) as a surface for shipkit.seamed(): u the angle
    about the axis from the bow toward +x (radians), v the radius, off the lift along +y (use a
    negative off and a mirrored u for the underside)."""
    from mathutils import Vector
    profile = profile or SAUCER_TOP
    return lambda u, v, off: Vector((v * math.sin(u), LEVEL + profile_y(profile, v) + off, CORE + v * math.cos(u)))


def on_saucer_arc(radius, lift=0.003):
    """For ink(): letters round the saucer's top on a circle of this radius, centred on the bow,
    their feet toward the rim, read from ahead of the ship as the film's are."""
    def to_point(x, y):
        r, a = radius - y, x / radius
        return (r * math.sin(a), LEVEL + profile_y(SAUCER_TOP, r) + lift, CORE + r * math.cos(a))
    return to_point


def ink(words, height, to_point, track=None, weight=0.16, step=0.05, facing=None):
    """Lettering as thin ribbons lying on a skin, in the ship's stroke letters: one bmesh, to be
    added in the 'ink' paint. to_point(x, y) gives the point of the skin (already lifted 3 mm or
    so) for x metres along the line from its middle and y metres up from the letters' mid height.
    track is the gap between glyphs (metres), weight the stroke's width in heights, step the
    longest piece of ribbon (shorten it on a tight curve). facing(point) gives the outward
    direction there when the faces would otherwise come out wound the wrong way."""
    import bmesh
    import kit
    from mathutils import Vector
    track = height * 0.3 if track is None else track
    wide = lambda glyph: height * NARROW.get(glyph, 1.21)
    half = height * weight / 2
    bm = bmesh.new()
    cursor = -sum(wide(g) + track for g in words) / 2
    for glyph in words:
        left = cursor + track / 2
        cursor += wide(glyph) + track
        pen = None
        for point in STROKES.get(glyph, []):
            if point is None:
                pen = None
                continue
            here = Vector((left + point[0] * wide(glyph), (0.5 - point[1]) * height))
            if pen is not None and (here - pen).length > 1e-9:
                along = (here - pen).normalized()
                across = Vector((-along.y, along.x)) * half
                a, b = pen - along * half, here + along * half
                pieces = max(1, math.ceil((b - a).length / step))
                for i in range(pieces):
                    p, q = a.lerp(b, i / pieces), a.lerp(b, (i + 1) / pieces)
                    corners = [Vector(to_point(*c)) for c in (p - across, q - across, q + across, p + across)]
                    normal = (corners[1] - corners[0]).cross(corners[3] - corners[0])
                    out = Vector(facing(corners[0])) if facing else None
                    if out is not None and kit.FAR:         # clear of a far version's flatter skin
                        corners = [c + out.normalized() * kit.FAR for c in corners]
                    if out is not None and normal.dot(out) < 0:
                        corners.reverse()
                    bm.faces.new([bm.verts.new(c) for c in corners])
            pen = here
    return bm
