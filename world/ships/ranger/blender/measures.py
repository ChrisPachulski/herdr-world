# The Ranger's measures for its Blender hull: metres in the contract's frame (+z the nose, +y up,
# the deck at y = 0, the ship centred on x = 0, +x its own left, port). Every number is today's
# hull (hull.js AIRFRAME, plan.js LAYOUT, boarding.js) so the new hull keeps its bounds, its stance
# and every point the page moves or looks at. Where the film's frames show today's form wrong the
# number is corrected and the comment says so: the wing tips droop to the legs (frames 16, 17, 22)
# and the deck ahead of the windscreen is flat (frames 10, 11). Every part builds to these.
import math

NOSE = 11.6                                          # the point of the wedge
STERN = -10.6                                        # the stern face
TIP = 7.2                                            # half span at the wing tips
TIP_Z = -9.45                                        # where the tips are; aft of it the edge runs in to the stern
STERN_HALF = 4.55                                    # half width of the stern face at the ridge
DECK = 0.54                                          # the floor inside, and the door sill
KEEL = 0.40                                          # the belly over the hangar deck
Z_JOIN = TIP_Z                                       # the wing part ends and the stern part begins: a real panel joint
SHELF_AFT = -11.62                                   # the top-stern radiator shelves' tail: the ship's measured aft reach
BOUNDS = ((-7.33, 0.0, -11.62), (7.33, 3.36, 11.6))  # nothing may reach outside this box

# One row a station: z, crown y, white deck edge (x, y), ridge y, belly chine (x, y), keel y.
# The ridge is the sharp dark edge, at x = span(z). Today has it 1.69, 1.19, 1.28, 1.39, 1.49
# from the stern forward: the tips hung 1.2 m up on stilts. The film has them drooping to the legs.
AIRFRAME = [
    (STERN, 2.76, 3.63, 2.39, 1.45, 3.94, 0.57, 0.46),
    (TIP_Z, 2.84, 3.42, 2.13, 0.95, 3.94, 0.55, 0.46),  # the tip: its underside is at the leg pivot
    (-7.25, 2.88, 2.93, 2.05, 1.12, 3.50, 0.54, 0.44),
    (-4.25, 2.93, 2.72, 2.01, 1.30, 2.91, 0.51, 0.42),
    (0.48, 2.91, 1.94, 1.77, 1.42, 2.20, 0.60, 0.33),   # the cab begins: the crown ramps down under it
    (4.10, 1.50, 1.72, 1.49, 1.44, 1.72, 0.71, 0.41),   # the windscreen foot: the deck is flat from here on
    (6.40, 1.56, 1.18, 1.32, 1.42, 1.10, 0.95, 0.69),
    (8.80, 1.50, 0.61, 1.36, 1.44, 0.56, 1.20, 1.09),
    (NOSE, 1.45, 0.012, 1.45, 1.45, 0.012, 1.45, 1.45),
]


def span(z):
    """Half width of the planform at z: the sharp edge."""
    if z < TIP_Z:
        return STERN_HALF + (TIP - STERN_HALF) * (z - STERN) / (TIP_Z - STERN)
    return TIP * (NOSE - z) / (NOSE - TIP_Z)


def row(z):
    """The AIRFRAME row at any z, straight between the stations."""
    z = max(STERN, min(NOSE, z))
    for a, b in zip(AIRFRAME, AIRFRAME[1:]):
        if a[0] <= z <= b[0]:
            t = (z - a[0]) / (b[0] - a[0])
            return tuple(p + (q - p) * t for p, q in zip(a, b))
    return AIRFRAME[-1]


def section(z, side=1):
    """The seven corners of the hull's section at z on one side (+1 port, -1 starboard), as (x, y):
    crown, white (the pale deck's edge), cloth (the weave band's outer edge), ridge (the sharp
    edge), bevel (the edge block's lower corner), chine, keel. Parts meet on these."""
    _, top, white, shoulder, ridge, chine, under, low = row(z)
    wide = max(white + 0.001, span(z))
    band = wide - white
    blend = min(0.82, 0.43 + band * 0.09)
    cloth = white + band * (0.58 + 0.12 * math.sin(0.24 * (z + 7)))
    bevel = min(0.32, band * 0.53)
    return [
        (0.0, top),
        (side * white, shoulder),
        (side * cloth, shoulder + (ridge - 0.16 - shoulder) * blend),
        (side * wide, ridge),
        (side * (wide - bevel), ridge - 0.26 * min(1.0, band / 0.6)),
        (side * chine, under),
        (0.0, low),
    ]


def deck_y(x, z):
    """The pale upper deck's height at (x, z), inside the white edge: a soft crown."""
    _, top, white, shoulder = row(z)[:4]
    across = min(1.0, abs(x) / max(white, 0.001))
    return top + (shoulder - top) * across * (0.59 + 0.41 * across)


def band_y(x, z):
    """The weave band's height at (x, z), between the white edge and the cloth edge."""
    s = section(z, 1 if x >= 0 else -1)
    (x0, y0), (x1, y1) = s[1], s[2]
    return y0 + (y1 - y0) * (x - x0) / (x1 - x0)


def belly_y(x, z):
    """The belly's height at (x, z), between the keel and the chine."""
    r = row(z)
    return r[7] + (r[6] - r[7]) * min(1.0, abs(x) / max(r[5], 0.001))


def mirror(points):
    """A port outline as its starboard twin, wound the same way round."""
    return [(-x, *rest) for x, *rest in reversed(points)]


# The cab: the cockpit blister between z 0.30 and 4.10. Its ten panes are planes in space, the
# same corners the cockpit inside is cut to (plan.js LAYOUT.panes): port ones here, mirror() the
# rest. Glass lies in these planes; the cab skin passes 20 mm under them.
CAB = (0.30, 4.10)
CAB_CROWN = [(0.48, 2.91), (0.95, 2.92), (1.85, 2.92), (2.72, 2.83), (3.07, 2.71), (3.89, 2.09), (4.10, 1.50)]  # (z, y) on x = 0
PANES = {
    'roof-aft': [(0.24, 2.78, 0.78), (1.01, 2.68, 0.94), (0.97, 2.75, 1.76), (0.26, 2.83, 1.84)],
    'roof-fore': [(0.25, 2.83, 1.96), (0.96, 2.75, 1.88), (0.91, 2.72, 2.67), (0.27, 2.78, 2.74)],
    'front-high': [(0.28, 2.66, 3.08), (1.10, 2.56, 3.14), (1.20, 2.10, 3.83), (0.23, 2.05, 3.91)],
    'shoulder': [(1.12, 2.54, 2.46), (1.37, 2.35, 2.59), (1.45, 2.08, 3.46), (1.18, 2.17, 3.60)],
    'front-low': [(0.46, 1.96, 3.90), (0.97, 1.97, 3.91), (0.96, 1.51, 4.06), (0.49, 1.51, 4.06)],
}

# The dorsal windows on the pale deck, port ones as (x, z) corners; y is deck_y(x, z).
DORSAL = [
    [(1.37, -9.21), (2.02, -9.11), (1.94, -8.03), (1.38, -7.94)],
    [(1.39, -6.90), (1.89, -6.76), (1.87, -5.86), (1.41, -5.96)],
    [(0.33, -3.62), (1.22, -3.66), (1.08, -2.40), (0.39, -2.27)],
    [(1.44, -2.42), (2.18, -2.24), (1.96, -1.07), (1.43, -0.96)],
    [(0.30, -1.67), (1.21, -1.83), (1.20, -0.38), (0.24, -0.34)],
    [(0.48, 4.55), (1.34, 4.43), (1.22, 4.94), (0.39, 5.16)],
    [(0.33, 5.43), (1.04, 5.25), (0.88, 5.86), (0.29, 5.99)],
]
WINDOW_FRAME = 0.025  # a frame stands this proud of the skin
WINDOW_GLASS = 0.008  # the glass lies this far over the skin, inside the frame

# The stern: two engine bays either side of the pale door module.
ENGINES = [(-2.65, 1.47, STERN + 0.12), (2.65, 1.47, STERN + 0.12)]                                                              # the bays' mouths; the page hangs its flames here
BAY = (2.9, 1.55, 0.62, 0.90)                                                                                                    # a bay: wide, high, corner radius, deep
MODULE = [(-1.19, 0.42), (-1.19, 2.47), (-1.02, 2.72), (1.02, 2.72), (1.19, 2.47), (1.19, 0.42), (0.89, 0.225), (-0.89, 0.225)]  # the pale module's face, (x, y)
MODULE_Z = STERN - 0.031                                                                                                         # and how far aft it stands
DOORWAY = (0.9, 2.0, 0.32)                                                                                                       # half width, height over DECK, depth of the hollow
DOOR_HINGE = (0.9, DECK, STERN - 0.065)                                                                                          # the door swings out about an upright line here
DOOR_SLAB = (1.772, 1.964, 0.15)                                                                                                 # wide, high, thick: it reaches from the hinge toward -x
PRESSURE = (0.0, 1.32, STERN - 0.111)                                                                                            # the round spoked face seated on the door, r 0.54
PRESSURE_R = 0.54
STEPS = (0.0, DECK, STERN)                                                                                                       # the two steps fold about the sill; modelled let down
STEP = (0.77, 0.34, 0.27)                                                                                                        # half width, run and rise of each
LOBES = [(-5.16, 1.17, STERN + 0.20), (5.16, 1.17, STERN + 0.20)]                                                                # the port pods on the stern face, 1.38 x 0.66
LOBE_TURN = (0.40, 0.13)                                                                                                         # each turned this far (radians) about y and z, outboard edge forward
LOBE_PORTS = [(-0.46, 0.157), (-0.08, 0.141), (0.24, 0.068), (0.44, 0.054)]                                                      # (x along the pod, radius) of its four ports
REGISTRY = [(-2.32, 2.405, STERN - 0.008), (2.32, 2.405, STERN - 0.008)]                                                         # pale tiles 1.64 x 0.155 over the bays: RF-31D
AFT_BANDS = ((-9.69, 2.75, 0.49), (-10.23, 2.75, 0.49))                                                                          # on top either side at x 1.42: ribbed grilles, then pale slats (z, long, wide)

# The top docking port.
COLLAR = (0.0, 3.21, -5.6)                                                              # the mating lip's top, on the cabin's throat
COLLAR_R = 0.75                                                                         # clear radius
COLLAR_SQUARE = (2.03, 1.91, 0.32, 3.06)                                                # the pale square frame: wide, long, corner radius, top y
PETAL_Y = 3.09                                                                          # the three cover petals lie at this height
PETALS = [(0.65, PETAL_Y, -5.6), (-0.325, PETAL_Y, -6.163), (-0.325, PETAL_Y, -5.037)]  # each hinges at its outer end, 0.65 from the middle
DOCK_LAMP = (0.64, 3.16, -6.33)                                                         # the amber lamp by the frame

# The landing gear: one leg under each wing tip, out of a slot in the edge block.
GEAR = [(6.74, 0.65, -9.25), (-6.74, 0.65, -9.25)]        # port, starboard: the pivot in the slot
FEET = [(7.18, 0.0, -9.55), (-7.18, 0.0, -9.55)]          # the pads' middles on the deck
ANKLES = [(7.18, 0.13, -9.55), (-7.18, 0.13, -9.55)]      # the pin a pad turns about
PAD = (0.30, 0.57, 0.075)                                 # a pad: wide, long, thick; a wedge, long way fore and aft
GEAR_DOORS = [(6.57, 0.62, -9.27), (-6.57, 0.62, -9.27)]  # the slot door's hinge line, fore and aft, inboard of the slot
SLOT = (0.39, 0.47)                                       # the slot: across, fore and aft
FOOT_LAMP = (0.04, 0.093, -0.226)                         # the landing lamp on each pad, from the foot (x toward the tip)

# Lamps, jets and the faces the page draws on (keep these clean and smooth).
NAV_Z = -8.6                                                                                          # a lamp on each ridge here: port warm red, starboard green
BELLY_LAMPS = [(-2.83, -9.93), (2.83, -9.93)]                                                         # (x, z) under the belly, y = belly_y
AFT_JETS = [(-3.25, -9.51), (3.25, -9.51)]                                                            # ringed ports under the belly; the page hangs a jet at each
FORE_JETS = [(-1.16, 7.4), (1.16, 7.4)]
BELLY_WELLS = [-8.55, -7.68, -6.68, -5.68, -4.78, -3.62, -2.56, -1.34, -0.12, 1.4, 2.95, 3.77, 5.29]  # z of each row of dark recessed rectangles
TILE_PANEL = (-7.12, -4.62)                                                                           # the dark tiled wing-root panel on the weave band, z from and to
TILE_WELLS = [(-6.82, 0.13, 0.14), (-6.39, 0.22, 0.19), (-5.70, 0.29, 0.34), (-5.03, 0.19, 0.19)]     # its ringed wells: z, radius across, radius along
BAND_OVALS = [(-3.38, 0.27, 0.40), (-1.59, 0.16, 0.30)]                                               # two more ovals on the band ahead of it
DIALS = [(-2.34, -5.95), (2.34, -5.95)]                                                               # the service dial plate, 0.77 x 0.72, on the deck
CHECKER = [(-4.75, -8.97), (4.75, -8.97)]                                                             # a 0.83 m black-and-pale checker drawn on the band
PLACARDS = [(0.52, 6.24), (1.82, -3.52), (1.23, -7.04)]                                               # yellow 0.38 x 0.12 placards drawn on the deck, both sides

PAINTS = {                                            # name: ((r, g, b), roughness, metalness); the page paints by today's materials
    'hull': ((0.851, 0.824, 0.765), 0.72, 0.14),      # the pale ceramic deck, warm off-white (#D9D2C3)
    'hull2': ((0.800, 0.775, 0.720), 0.74, 0.14),     # a few panels a tone off it
    'seam': ((0.51, 0.49, 0.46), 0.8, 0.0),           # hairline joints in the pale skin, 0.6 of it
    'belly': ((0.765, 0.796, 0.816), 0.78, 0.14),     # the light grey underside (#C3CBD0)
    'weave': ((0.549, 0.561, 0.529), 0.93, 0.04),     # the woven tile band along the edge (#8C8F87)
    'edge': ((0.220, 0.243, 0.255), 0.36, 0.54),      # the sharp dark leading edge and stern (#383E41)
    'flank': ((0.220, 0.243, 0.255), 0.40, 0.54),     # the edge block's underside, the same dark
    'seam_dark': ((0.132, 0.146, 0.153), 0.8, 0.0),   # joints in the dark edge and the tiles, 0.6 of them
    'frame': ((0.337, 0.369, 0.376), 0.47, 0.36),     # window frames, rims, gear castings (#565E60)
    'glass': ((0.090, 0.137, 0.153), 0.23, 0.14),     # the panes, dark and glossy (#172327)
    'fastener': ((0.675, 0.671, 0.627), 0.55, 0.32),  # bolt heads round the frames
    'rubber': ((0.090, 0.106, 0.110), 0.94, 0.0),     # gaskets, the door's bands, the sill, pad soles
    'throat': ((0.094, 0.110, 0.122), 0.84, 0.0),     # inside the engine bays
    'recess': ((0.129, 0.153, 0.161), 0.85, 0.0),     # the floors of wells and recesses
    'ribs': ((0.286, 0.314, 0.333), 0.68, 0.22),      # ribbed grilles and the exchanger in the bays
    'wrap': ((0.671, 0.686, 0.663), 0.65, 0.16),      # the bays' pale upper lips, the stern's pale slats
    'trim': ((0.710, 0.678, 0.627), 0.58, 0.35),      # pale metal: the door jamb, spokes, pin caps
    'steel': ((0.467, 0.486, 0.478), 0.44, 0.52),     # bare steel: struts, hinges, the pressure plate
    'handle': ((0.910, 0.698, 0.110), 0.58, 0.12),    # hazard yellow grab bars
    'lamp_warm': ((1.0, 0.94, 0.76), 0.3, 0.0),       # landing and belly lamps
    'lamp_amber': ((1.0, 0.76, 0.34), 0.3, 0.0),      # the docking lamp
    'lamp_port': ((0.85, 0.49, 0.40), 0.3, 0.0),      # the port ridge lamp
    'lamp_stbd': ((0.56, 0.80, 0.73), 0.3, 0.0),      # the starboard ridge lamp
}

NODES = [                                   # (name, pivot, parent): parents first
    ('body', (0, 0, 0), None),
    ('door', DOOR_HINGE, 'body'),           # the page turns it about y, 0 shut to -112 degrees
    ('pressure', PRESSURE, 'body'),         # slides 0.96 down, 0.09 forward and tips 76 degrees about x
    ('steps', STEPS, 'body'),               # modelled let down; the page folds them 83 degrees about x and hides them
    ('dock_seal', COLLAR, 'body'),          # the mating lip: rises 35 mm and turns about y
    ('petal_0', PETALS[0], 'body'),         # each slides 0.13 outward and tips up 84 degrees
    ('petal_1', PETALS[1], 'body'),
    ('petal_2', PETALS[2], 'body'),
    ('gear_l', GEAR[0], 'body'),            # port leg: the whole strut turns about the slot pivot
    ('pad_l', ANKLES[0], 'gear_l'),         # its pad stays level on the ankle pin
    ('geardoor_l', GEAR_DOORS[0], 'body'),  # open flat against the wing, shuts 180 degrees about z
    ('gear_r', GEAR[1], 'body'),
    ('pad_r', ANKLES[1], 'gear_r'),
    ('geardoor_r', GEAR_DOORS[1], 'body'),
]

PARTS = ['wing', 'cab', 'stern', 'fittings']                            # blender/wing.py, cab.py, stern.py, fittings.py
SHARES = {'wing': 10500, 'cab': 8000, 'stern': 9500, 'fittings': 8000}  # triangles each may spend: 36000 of the 40000
BUDGET = 40000

FAR = 0.06             # the far version (build.py --far): how many metres it may be off
EXACT = ('POSITION',)  # packed without rounding: the ship's code and its tests measure the model to a hair's breadth

POSES = {  # previews only: {pose: {node: (axis, degrees[, slide])}}
    'gear-up': {'gear_l': ('z', -148), 'gear_r': ('z', 148), 'geardoor_l': ('z', 180), 'geardoor_r': ('z', -180)},
    'door-open': {'door': ('y', -112), 'pressure': ('x', 76, (0, -0.96, 0.091))},
    'dock-open': {'petal_0': ('z', 84, (0.13, 0, 0)), 'dock_seal': ('y', 0, (0, 0.035, 0))},
}

VIEWS = {                                                       # {name: (camera, target, fov)}: each matches a frame of the board
    'ref16-stern': ((0.0, 1.4, -34.0), (0.0, 1.5, STERN), 30),  # 16, 17: square on to the stern, low
    'ref14-front': ((0.0, 6.5, 36.0), (0.0, 1.6, 0.0), 28),     # 14: nose on, a little from above
    'ref03-wing': ((9.5, 3.4, -9.0), (0.5, 2.4, 0.5), 45),      # 03: from beside the port wing, over its edge
    'ref09-top': ((4.6, 3.6, -6.5), (1.2, 2.3, 3.0), 55),       # 01, 09: low over the weave band toward the cab
    'ref22-leg': ((4.6, 0.35, -7.4), (7.0, 0.35, -9.5), 50),    # 22: under the port tip at the leg
    'ref26-dock': ((1.6, 5.2, -4.2), (0.0, 3.1, -5.6), 45),     # 26: down onto the docking port
}
