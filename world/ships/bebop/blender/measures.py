"""The Bebop's Blender hull: the frame, the measures its parts share, the nodes and the split.

Frame (world/ships/contract.md): metres, +z the nose, +y up, the berth's deck at y = 0, centred on
x = 0, +x the ship's own left (port). Every number here is today's hull as world/ships/bebop/plan.js
and world/ships/bebop/hull.js build it, so the new hull keeps its bounds (world/ships/sizes.json:
fore 13.95, aft 12.4, half 7.7, tall 8.61), its stance on the cradles and every point the page
relies on. She has no landing legs: she rests on three cradles, which are ground equipment.

What stays drawn by the page, on the faces left clean for it (see FACES): the planking canvas of
the flight deck, the BeBop marking canvas on both flanks of the head, the gate's 22 slats and the
hollow behind them, the bridge bay's three panes with the console and lamps behind them, the
nozzles' glow and exhaust beams, the fin-tip lamps and halos, the rocket anchors, the sea pylons.
"""
import math

# name: ((r, g, b), roughness, metalness). The colours are hull.js's own hexes (each /255), named as
# hull.js names its materials, so the page lane maps a paint to the ship's material of the same name.
PAINTS = {
    'hull': ((0.557, 0.478, 0.369), 0.82, 0.05),        # #8E7A5E the warm tan plate (hull.js PAINT.hull)
    'plate': ((0.424, 0.361, 0.278), 0.82, 0.05),       # #6C5C47 the darker brown plate (PAINT.plate)
    'belly': ((0.357, 0.294, 0.239), 0.82, 0.05),       # #5B4B3D the underside and the stern face
    'head': ((0.725, 0.655, 0.514), 0.82, 0.05),        # #B9A783 the head's pale sand (frames 14, 15, 18)
    'belt': ((0.38, 0.345, 0.275), 0.82, 0.05),         # #615846 the olive-brown marking panel on the head's flanks (frame 10)
    'channel': ((0.776, 0.784, 0.784), 0.5, 0.3),       # #C6C8C8 the pale channel down the aft hull's top (frame 04)
    'drum': ((0.431, 0.4, 0.502), 0.82, 0.05),          # #6E6680 the turning drum's purple-grey ribbing (frames 06, 41)
    'crane': ((0.788, 0.796, 0.776), 0.6, 0.15),        # #C9CBC6 the deck cranes' light grey (frame 11)
    'crane_in': ((0.557, 0.565, 0.549), 0.7, 0),        # #8E908C the floors of the cranes' openings
    'turret': ((0.208, 0.224, 0.263), 0.35, 0.25),      # #353943 the ball turrets' near-black (frame 01)
    'frame': ((0.231, 0.208, 0.188), 0.5, 0.23),        # #3B3530 the bridge bay's heavy dark frames (frame 24)
    'window': ((0.192, 0.286, 0.388), 0.36, 0.16),      # #314963 the two blue windows on the head's brow (frame 09)
    'dark': ((0.169, 0.145, 0.125), 0.7, 0),            # #2B2520 throats, slots and recesses (PAINT.dark), never black
    'red': ((0.761, 0.188, 0.165), 0.6, 0),             # #C2302A the faded red deck mark on the head (ACCENT)
    'orange': ((0.824, 0.392, 0.165), 0.6, 0),          # #D2642A the airlock rim's rust-red
    'bulkhead': ((0.541, 0.165, 0.141), 0.7, 0),        # #8A2A24 the red patch round the airlock hatch (frame 40)
    'grey': ((0.486, 0.502, 0.494), 0.55, 0.3),         # #7C807E hatch grey: the airlock door, bosses, hubs
    'iron': ((0.341, 0.322, 0.294), 0.48, 0.24),        # #57524B the wheel hatch, gantry, ladders, grab rails, masts (frame 10)
    'nozzle_rim': ((0.345, 0.345, 0.337), 0.76, 0.24),  # #585856 the nozzles' lips and throats (the page lights them at a burn)
    'core': ((0.102, 0.11, 0.125), 0.8, 0),             # #1A1C20 the nozzles' cores, cold (the page swaps in its own glowing material)
    'blade': ((0.29, 0.322, 0.376), 0.5, 0.4),          # #4A5260 the nacelles' fan blades (frame 06)
    'lilac': ((0.553, 0.522, 0.592), 0.7, 0),           # #8D8597 the deck bed under the planking and the gate's slats (kit.js COLOURS.lilac)
    'steel': ((0.494, 0.51, 0.498), 0.55, 0.4),         # #7E827F the dock stair's treads and the cradles
    'stand': ((0.357, 0.376, 0.365), 0.5, 0.45),        # #5B605D the dock stair's stringers, posts and brace
    'rail': ((0.557, 0.569, 0.549), 0.45, 0.5),         # #8E918C the dock stair's pipe handrails
    'pad': ((0.173, 0.165, 0.149), 0.95, 0),            # #2C2A26 the cradles' padding
    'seam': ((0.334, 0.287, 0.221), 0.85, 0.0),         # 0.6 of hull: hairline seams on hull paint
    'seam_plate': ((0.254, 0.217, 0.167), 0.85, 0.0),   # 0.6 of plate and belly
    'seam_head': ((0.435, 0.393, 0.308), 0.85, 0.0),    # 0.6 of head
    'seam_crane': ((0.473, 0.478, 0.466), 0.8, 0.0),    # 0.6 of crane
    'lamp_gate': ((1, 0.945, 0.839), 0.3, 0.0),         # the three lamps under the gate's lintel (frame 18)
    'lamp_tip': ((1, 0.227, 0.18), 0.3, 0.0),           # the fin tips' lamp housings (the page blinks its own lamps on them)
}

BUDGET = 40000
SHARES = {'bow': 9500, 'head': 8500, 'stern': 9500, 'outfit': 8500}   # 36000 in all; the rest is headroom

# ---------------------------------------------------------------------------------------------
# Main measures (plan.js)
# ---------------------------------------------------------------------------------------------
PROW = 13.95            # the beak's tip
STERN = -12.332         # the engine bar's rear face at its ends
DECK = 2.8              # the flight deck, the gate's sill and the head's foot
KEEL = 0.25             # the keel under the head (0.17 clear of the berth with the cradle pads)
FACE_Z = 3.0            # the head's forward face, where the gate is
DECK_END = 12.9         # the planking's forward end
BEAM = 3.7              # half beam of the lower hull from z -4 to 3
DECK_HALF = 1.95        # half width of the planking aft of z 8
BULWARK = {'high': 0.32, 'thick': 0.22}
HEAD = {'fore': 3.0, 'aft': -4.0}
BROW = 6.81             # the hood's highest line over the bridge bay

# The lower hull's port half section at each station of today's loft, keel to middle line:
# (z, half beam, half planking, keel y, top y, [(x, y) * 8]). Points: keel, bilge, V, V, the widest
# line, the shoulder, the deck edge (outside the bulwark), the deck's middle. Mirror for starboard.
# The real section is a smooth curve THROUGH these (today's hard chines are the loft's facets).
BOW = [
    (-4, 3.7, 1.95, 0.25, 2.8, [(0, 0.25), (0.592, 0.339), (1.702, 0.964), (2.997, 1.78), (3.7, 2.392), (3.626, 2.8), (2.17, 2.795), (0, 2.775)]),
    (3, 3.7, 1.95, 0.25, 2.8, [(0, 0.25), (0.592, 0.339), (1.702, 0.964), (2.997, 1.78), (3.7, 2.392), (3.626, 2.8), (2.17, 2.795), (0, 2.775)]),
    (5.4, 3.32, 1.95, 0.31, 2.8, [(0, 0.31), (0.531, 0.397), (1.527, 1.007), (2.689, 1.804), (3.32, 2.402), (3.254, 2.476), (2.17, 2.795), (0, 2.775)]),
    (7.4, 2.838, 1.95, 0.493, 2.8, [(0, 0.493), (0.454, 0.574), (1.306, 1.139), (2.299, 1.877), (2.838, 2.431), (2.782, 2.5), (2.17, 2.795), (0, 2.775)]),
    (8.4, 2.564, 1.95, 0.641, 2.8, [(0, 0.641), (0.41, 0.717), (1.179, 1.246), (2.077, 1.937), (2.564, 2.455), (2.513, 2.519), (2.17, 2.795), (0, 2.775)]),
    (9.6, 2.211, 1.617, 0.874, 2.8, [(0, 0.874), (0.354, 0.941), (1.017, 1.413), (1.791, 2.029), (2.211, 2.492), (2.166, 2.55), (1.837, 2.795), (0, 2.775)]),
    (10.8, 1.834, 1.283, 1.169, 2.8, [(0, 1.169), (0.293, 1.226), (0.844, 1.626), (1.485, 2.148), (1.834, 2.539), (1.797, 2.588), (1.503, 2.795), (0, 2.775)]),
    (11.8, 1.504, 1.006, 1.466, 2.8, [(0, 1.466), (0.241, 1.513), (0.692, 1.84), (1.218, 2.266), (1.504, 2.587), (1.474, 2.627), (1.226, 2.795), (0, 2.775)]),
    (12.5, 1.265, 0.811, 1.703, 2.8, [(0, 1.703), (0.202, 1.741), (0.582, 2.01), (1.024, 2.361), (1.265, 2.624), (1.239, 2.657), (1.031, 2.795), (0, 2.775)]),
    (12.9, 1.125, 0.7, 1.849, 2.8, [(0, 1.849), (0.18, 1.882), (0.518, 2.115), (0.912, 2.419), (1.125, 2.648), (1.103, 2.676), (0.92, 2.795), (0, 2.775)]),
    (13.45, 0.93, 0.7, 2.062, 2.751, [(0, 2.062), (0.149, 2.086), (0.428, 2.255), (0.754, 2.475), (0.93, 2.641), (0.912, 2.729), (0.905, 2.746), (0, 2.726)]),
    (13.63, 0.866, 0.7, 2.136, 2.725, [(0, 2.136), (0.139, 2.156), (0.398, 2.301), (0.701, 2.489), (0.866, 2.63), (0.848, 2.703), (0.841, 2.72), (0, 2.7)]),
    (13.95, 0.75, 0.7, 2.27, 2.67, [(0, 2.27), (0.12, 2.284), (0.345, 2.382), (0.608, 2.51), (0.75, 2.606), (0.735, 2.649), (0.725, 2.665), (0, 2.645)]),
]


def bow_at(z):
    """(half beam, half planking, keel y, top y, section) at z, straight between BOW's stations."""
    z = max(BOW[0][0], min(BOW[-1][0], z))
    for a, b in zip(BOW, BOW[1:]):
        if z <= b[0]:
            t = (z - a[0]) / (b[0] - a[0])
            mix = lambda p, q: p + (q - p) * t
            return (mix(a[1], b[1]), mix(a[2], b[2]), mix(a[3], b[3]), mix(a[4], b[4]),
                    [(mix(p[0], q[0]), mix(p[1], q[1])) for p, q in zip(a[5], b[5])])
    return BOW[-1][1:]


# The head: an arch standing on the deck from z -4 to 3, y = DECK + rise * sin(a) ** 0.84 at
# x = half * cos(a). HEAD_BODY is its section from the aft end to the shoulder (z 1.3); it tapers to
# HEAD_DOOR at the forward face. The marking canvas lies on HEAD_BODY's flank: keep that exactly.
HEAD_BODY = {'half': 3.66, 'rise': 3.16}
HEAD_DOOR = {'half': 3.48, 'rise': 2.55}
HEAD_SHOULDER_Z = FACE_Z - 1.7


def arch(section, a):
    """(x, y) on a head section at angle a, 0 at the port foot, pi / 2 at the crown."""
    return (section['half'] * math.cos(a), DECK + section['rise'] * math.sin(a) ** 0.84)


def arch_top(x, section=HEAD_BODY):
    """The arch's height over x."""
    return DECK + section['rise'] * math.sqrt(max(0.0, 1 - (x / section['half']) ** 2)) ** 0.84


# The hangar gate in the head's face: the page's slats fill x -1.5 to 1.5, y 2.8 to 5.0 at z 2.9
# to 3.0 and roll up behind the lintel; behind them the page draws the hollow. Leave it open.
GATE = {'half': 1.45, 'low': 2.8, 'high': 5.0, 'slats': 22}
JAMB = {'half': 1.87, 'lintel': 5.17, 'proud': 0.33}       # the pale jamb and lintel stand 0.33 out of the face
HOLLOW = {'wide': 2.9, 'high': 2.2, 'deep': 2.0}           # the page's hangar seen behind the gate
SILL = (0.0, 2.8, 3.0)                                     # where the owner steps in off the deck

# The bridge bay's three panes (plan.js HULL_PANES): the page keeps the glass and what is behind
# it; the head's frames, mullions, sill and hood meet these corners and never cross a pane.
PANES = [
    [(-1.55, 5.38, 2.6), (-0.6, 5.38, 3.3), (-0.398, 6.525, 3.026), (-1.348, 6.525, 2.326)],
    [(-0.6, 5.38, 3.3), (0.6, 5.38, 3.3), (0.6, 6.525, 2.96), (0.0, 6.14, 3.074), (-0.6, 6.525, 2.96)],
    [(0.6, 5.38, 3.3), (1.55, 5.38, 2.6), (1.348, 6.525, 2.326), (0.398, 6.525, 3.026)],
]
HULL_SEAT = (0.0, 5.775, 1.8)                              # the helm's eye behind the middle pane

# The marking on each flank of the head (hull.js livery): a canvas 4.8 m long, 1.85 m high, lying
# on HEAD_BODY's arch from 0.18 to 2.03 m over the deck, z -3.7 to 1.1. Its fittings are placed by
# u (metres along the canvas from its forward end on port, its aft end on starboard) and h (over the deck).
LIVERY = {'z': (-3.7, 1.1), 'h': (0.18, 2.03), 'wide': 4.8, 'high': 1.85}
BELT_Y = DECK + 1.94                                       # the belt panel's upper edge
WHEEL_HATCH = {'u': -0.03, 'h': 0.63, 'r': 0.34}           # the dark spoked wheel hatch, eight-sided rim
GANTRY = {'u': (0.05, 1.75), 'h': 2.15}                    # the lattice gantry, its ladder at u 0.95 to 1.42
GRAB_RAILS = [((2.9, 4.5), 2.08), ((3.3, 4.6), 0.26)]      # (u0, u1), h
STRUT = ((3.0, 0.2), (4.48, 1.16))                         # the grey diagonal bar, (u, h) at each end

# The flight deck: the planking canvas lies at y = DECK from z 3.0 to 12.9, DECK_HALF wide aft of
# z 8 and narrowing as BOW says. The deck bed under it is flat at DECK - 0.02.
RING_Z = 10.2                                              # the painted circle's middle (drawn by the page)
HANDLES_Z = (6.92, 9.96)                                   # the raised handle fittings on each bulwark (frame 09)
TURRETS = {'z': 10.8, 'y': 2.6, 'r': 0.42, 'collar': 0.56}
TURRET_P = (2.001, 2.65, 10.865)                          # the ball's centre, 0.22 out of the flank along its normal
TURRET_S = (-2.001, 2.65, 10.865)
TURRET_NORMAL = (0.928, 0.228, 0.294)                  # the port flank's normal there

# The drum and what is aft of it.
DRUM = {'fore': -4.48, 'aft': -6.4, 'y': 2.73, 'r': 2.41, 'ribs': 28}
DRUM_AXIS = (0.0, 2.73, 0.0)
# The aft hull's sections (z, half width, half height, centre y): a barrel narrowing under the bar.
AFT = [(-6.38, 2.39, 2.4, 2.73), (-7.45, 2.26, 2.19, 2.71), (-8.82, 2.27, 1.93, 2.75),
       (-10.5, 2.28, 1.57, 2.66), (-11.64, 1.24, 0.92, 2.73), (-12.04, 0.42, 0.30, 2.79)]
# The pale channel down the spine (z, half width, y) and the web that curls out to each shoulder
# (z, x, y), today's lines.
CHANNEL = [(-4.73, 0.04, 5.265), (-5.7, 0.52, 5.24), (-6.75, 0.98, 5.18), (-8.7, 1.5, 4.77),
           (-10.72, 1.78, 4.37), (-11.95, 1.5, 4.02)]
WEB = [(-6.1, 2.12, 4.1), (-7.6, 3.27, 4.19), (-9.58, 5.43, 4.79), (-11.75, 6.53, 4.88)]
AIRLOCK = (-2.25, 2.07, -7.57)                             # the outer hatch on the starboard flank, r 0.58

# The engine bar: (x, height, forward sweep, camber) from the middle to the port end. Its front
# face is at z = BAR['fore'] + sweep, its rear at engine_z(x), its middle at y = BAR['y'] + camber.
BAR = {'fore': -9.4, 'aft': -12.332, 'half': 7.2, 'y': 3.3}
BAR_STATIONS = [(0, 0.46, -0.22, 0.25), (2.3, 0.62, -0.04, 0.16), (3.35, 1.14, 0.12, 0.10),
                (3.65, 1.63, 0.1, 0), (4.82, 1.68, 0.24, 0), (5.22, 2.47, 0.42, 0),
                (6.36, 3.15, 0.43, 0.1), (6.88, 2.78, 0.3, 0.12), (7.2, 0.68, 0.14, 0.04)]
NOZZLES = [{'x': 5.77, 'r': 0.78}, {'x': 4.43, 'r': 0.5}]   # each side, at y = BAR['y'], in a six-sided housing
BEAM_LONG = 16.0                                            # the page's exhaust beams run this far aft


def engine_z(x):
    """The rear face of the engine bar at x: the nozzles' exit plane there."""
    across = abs(x)
    return (STERN + 0.70 * (1 - min(1.0, across / BAR['half'])) ** 1.8
            + 0.34 * (1 - min(1.0, across / NOZZLES[0]['x'])) ** 1.65)


# The four fins at the bar's ends: blades 0.14 thick, root chord 2.48 centred on z -10.866, raked
# 1.83 aft, tip chord 0.37, leaning 0.105 outboard a metre. The page's lamps sit on FIN_LAMPS.
FINS = {'x': 6.9, 'up': 8.02, 'down': 0.29, 'root': 2.48, 'tip': 0.37, 'rake': 1.83, 'thick': 0.14,
        'root_up': 3.869, 'root_down': 2.731, 'lead': -9.626, 'lean': 0.105}
FIN_LAMPS = [(7.336, 8.02, -11.604), (7.156, 0.29, -11.604), (-7.336, 8.02, -11.604), (-7.156, 0.29, -11.604)]

# The nacelles: a large bell on each shoulder and a smaller one below and inboard of it. x, y the
# axis, mouth the lip's forward edge, r the lip's radius, length to where it runs into the bar.
NACELLES = [{'x': 5.772, 'y': 2.76, 'mouth': -5.18, 'r': 1.88, 'length': 4.3},
            {'x': 3.38, 'y': 1.41, 'mouth': -6.0, 'r': 1.16, 'length': 2.75}]
# The bell's wall as (radius / r, z - mouth): throat, lip, the widest hoop just aft of it, the taper.
NACELLE_WALL = [(0.62, -0.65), (0.90, -0.11), (0.97, 0.0), (1.025, -0.115), (0.965, -0.34), (0.76, -1.11), (0.72, None)]
FAN_PU = (5.772, 2.76, -5.54)                               # fan hubs, 0.36 inside each mouth; 15 blades to 0.78 r
FAN_SU = (-5.772, 2.76, -5.54)
FAN_PL = (3.38, 1.41, -6.36)
FAN_SL = (-3.38, 1.41, -6.36)

# The two deck cranes: each two box beams 0.5 wide and 0.78 deep, 0.27 apart, rising forward from
# a clamp head at the pivot to rounded ends 3.21 m ahead and 0.45 higher.
CRANES = {'x': 2.75, 'pivot': (5.73, -8.39), 'tip': (6.18, -5.18), 'beam': (0.5, 0.78), 'gap': 0.27}   # (y, z)
MASTS = {'x': 6.61, 'z': -5.99, 'foot': 3.73, 'top': 8.61, 'chord': 0.81, 'thick': 0.105}

# Ground equipment. A cradle: two posts on feet with a pad of top y, a tie between them.
CRADLES = [{'z': 6.0, 'top': 0.35, 'x': 0.28}, {'z': -1.5, 'top': 0.25, 'x': 0.33}, {'z': -8.0, 'top': 0.85, 'x': 1.16}]
# The dock stair beside the port bow: 13 risers up from z 10.02 to the head at z 5.6, x 4.15 to
# 5.05, then a platform x 1.95 to 5.05, z 3.35 to 5.6 at the deck's height through the bulwark's gap.
DOCK = {'x': (4.15, 5.05), 'foot': 10.02, 'head': 5.6, 'risers': 13, 'rise': 0.2154, 'run': 0.34,
        'top': {'x': (1.95, 5.05), 'z': (3.35, 5.6)}, 'rail': 0.95}
PORCH = (7.6, 1.7, 7.4)                                     # where the owner is brought to stand, looking at the head

# Faces the page draws on: leave them smooth, without fittings, seams' tones or rivets.
FACES = {
    'deck': 'y = DECK, z 3.0 to 12.9 inside the bulwarks: the planking canvas (hull.js deckPaint)',
    'marking': 'both flanks of the head, LIVERY: the BeBop canvas (hull.js livery)',
    'gate': 'the opening GATE at z 3.0 and HOLLOW behind it: the slats and the hangar (hull.js doors)',
    'panes': 'PANES: the glass and the bridge behind it',
    'cores': 'the nozzles\' cores: one flat disc each, paint core, at the throat',
}

# (name, pivot, parent), parents first.
NODES = [
    ('body', (0, 0, 0), None),         # everything fixed below and aft of the head: lower hull, deck bed, aft hull, engine bar, fins, cranes, nacelle shells
    ('head', (0, 0, 0), 'body'),       # the head above the deck, z -4 to 3.33: the page hides it for an eye inside it (hull.js outerHide)
    ('drum', DRUM_AXIS, 'body'),       # the ribbed gravity drum, turning about z (hull.js parts.rotary)
    ('turret_p', TURRET_P, 'body'),    # the port ball turret on its own centre (parts.turrets[0])
    ('turret_s', TURRET_S, 'body'),    # the starboard one (parts.turrets[1])
    ('fan_su', FAN_SU, 'body'),        # fans in hull.js order (parts.fans): starboard upper, starboard lower, port upper, port lower;
    ('fan_sl', FAN_SL, 'body'),        # each turns about z on its hub
    ('fan_pu', FAN_PU, 'body'),
    ('fan_pl', FAN_PL, 'body'),
    ('masts', (0, 0, 0), 'body'),      # the two outrigger aerials, hidden under way (parts.masts)
    ('port_rail', (0, 0, 0), 'body'),  # the bulwark closing the stair's gap, shown only under way (parts.portRail)
    ('cradles', (0, 0, 0), 'body'),    # ground equipment: the three padded cradles she stands on (parts.cradles)
    ('dock', (0, 0, 0), 'body'),       # ground equipment: the dock stair to the flight deck (parts.dock)
]

PARTS = ['bow', 'head', 'stern', 'outfit']

# Previews only. flying: the ground equipment and the masts gone, as under way. berth: as she
# stands in the hangar (the stair's gap open). drum: the drum a rib and a half round.
AWAY = (0.0, -60.0, 0.0)
FAR = 0.06  # the far version (build.py --far): how many metres it may be off

POSES = {
    'flying': {'cradles': ('y', 0, AWAY), 'dock': ('y', 0, AWAY), 'masts': ('y', 0, AWAY)},
    'berth': {'port_rail': ('y', 0, AWAY)},
    'drum': {'drum': ('z', 19)},
}

# Cameras that match reference frames (board.md's numbers): (camera, target, fov degrees).
VIEWS = {
    'ref01-bow': ((17.0, 3.4, 12.0), (0.0, 2.9, 8.5), 34),          # 01: the port bow, level, the nose to the left
    'ref02-front': ((0.0, 5.2, 31.0), (0.0, 3.6, 0.0), 34),         # 02: head on, a little above
    'ref04-rear': ((13.0, 13.0, -27.0), (0.0, 3.2, -5.0), 38),      # 04: rear three-quarter from above, the clearest whole ship
    'ref06-intakes': ((12.5, 0.7, 2.5), (3.2, 2.7, -6.5), 50),      # 06: from low off the port side into the nacelles' mouths
    'ref09-deck': ((3.5, 23.0, 11.0), (0.0, 2.8, 5.5), 40),         # 09: the flight deck and the head from above
    'ref10-marking': ((9.4, 4.3, -1.3), (3.3, 3.9, -1.3), 46),      # 10: the marking panel on the port flank, close
}
