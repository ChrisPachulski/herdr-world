# The Heron's measures for its hull as Blender models it: metres, in the frame the page stands the
# ship in. The Heron is a tail-sitter, so its nose is up: +y is up and toward the nose, the hangar
# deck is y = 0, the ship's axis is x = 0, z = 0, +z is the face with the canopy (the ship's front on
# its berth), -x the face with the crew hatch and the lift, +x the face with the docking port, and
# -z the face with the two radiators. Every number is taken from the code that builds today's hull
# (heron/plan.js, hull.js, engine.js, lift.js), so the new hull keeps its bounds, its stance and
# every point the page relies on; a part builds to these and to nothing of its own, so the parts
# meet. A bearing is atan2(x, z): 0 is the canopy's face, pi / 2 the dock's.
import math

PI = math.pi

###############
# The body: a square with chamfered corners, eight flat sides, narrowing as it rises
###############

PROFILE = [(1.55, 2.05), (4.0, 1.9), (9.3, 1.8), (15.8, 1.6), (16.35, 1.42), (16.95, 1.12), (17.55, 0.8), (18.1, 0.5), (18.5, 0.28), (18.65, 0.2)]  # (height, half width of a face from the axis)
CHAMFER = 0.3                                                                                                                                       # of the half width, cut from each corner along both faces
SECTIONS = {'thrust': (1.55, 4.0), 'tank': (4.0, 9.3), 'crew': (9.3, 15.8), 'nose': (15.8, 18.65)}
BAND = 0.08                                                                                                                                         # the joint ring at 4.0, 9.3 and 15.8: its height
BAND_PROUD = 0.035                                                                                                                                  # and how far it stands off the sides today
FILLET = 0.07                                                                                                                                       # the radius the eight long edges are rounded to; the flats between stay flat
WALL = 0.14                                                                                                                                         # the crew section's wall, skin to the rooms' lining
K = (2 - CHAMFER) / math.sqrt(2)                                                                                                                    # a chamfer's distance from the axis, in half widths


def half_at(y):
    """The half width of a face at height y (plan.js halfAt)."""
    if y <= PROFILE[0][0]:
        return PROFILE[0][1]
    if y >= PROFILE[-1][0]:
        return PROFILE[-1][1]
    i = 0
    while y > PROFILE[i + 1][0]:
        i += 1
    (y0, h0), (y1, h1) = PROFILE[i], PROFILE[i + 1]
    return h0 + (h1 - h0) * (y - y0) / (y1 - y0)


def reach_at(y, a):
    """How far the body's surface stands from the axis at height y on bearing a (plan.js reachAt)."""
    h = half_at(y)
    c, s = abs(math.cos(a)), abs(math.sin(a))
    return min(h / max(c, s), h * (2 - CHAMFER) / (c + s))


def side(i):
    """Side i of the eight, going round from the canopy's face (0) by the dock's (2), the
    radiators' (4) and the hatch's (6); odd sides are the chamfers. Gives its outward normal n,
    its tangent t (to the right, seen from outside), its distance from the axis and its half
    width, both in half widths of the section (hull.js SIDES)."""
    a = i * PI / 4
    face = i % 2 == 0
    return {'i': i, 'a': a, 'face': face, 'n': (math.sin(a), 0.0, math.cos(a)), 't': (math.cos(a), 0.0, -math.sin(a)),
            'out': 1.0 if face else K, 'half': 1 - CHAMFER if face else CHAMFER / math.sqrt(2)}


def on_side(i, u, y, o=0.0):
    """The point u along side i (metres, along its tangent) at height y, o metres out from it
    (hull.js onSide). Side 0: u is +x. Side 2: u is -z. Side 4: u is -x. Side 6: u is +z."""
    s = side(i)
    d = s['out'] * half_at(y) + o
    return (s['n'][0] * d + s['t'][0] * u, y, s['n'][2] * d + s['t'][2] * u)


def polar(r, a, y):
    """A point r from the axis on bearing a at height y."""
    return (r * math.sin(a), y, r * math.cos(a))


# Where the pictured livery has its seams, so a modelled hairline lies under each painted one
# (hull.js seams): the rows across every side, and where a face is cut down its height, as shares
# of its half width (a chamfer has no cut).
SEAM_ROWS = {
    'thrust': (1.55, 2.35, 3.1, 4.0),
    'tank': (4.0, 5.33, 6.66, 7.99, 9.3),
    'crew': (9.3, 10.62, 12.0, 13.5, 14.35, 15.8),
    'nose': (15.8, 16.35, 16.95, 17.55, 18.1, 18.65),
}
SEAM_CUTS = (0.0,)                                                 # every face, down its middle
SEAM_CUTS_FRONT = (-0.42, 0.58)                                    # but the crew section's canopy face (side 0), off its middle
ACCENT_RING = (15.56, 15.62)                                       # the purple line all round under the nose's shoulder, 1 cm proud
ACCENT_BAR = {'side': 0, 'u': (-0.95, 0.95), 'y': (10.97, 11.02)}  # and the purple bar under the name

###############
# Openings in the crew section: what is glass inside is glass outside (hull.js openings)
###############

# Each window: the side it is in, its outline (u, y) on that side going round, how wide its frame
# is, how far the frame stands proud and how deep its reveal runs back to the room behind it.
WINDOWS = {
    'canopy': {'side': 0, 'outline': ((-0.573, 14.486), (0.573, 14.486), (0.565, 15.43), (-0.564, 15.43)), 'frame': 0.05, 'proud': 0.03, 'deep': 0.141},
    'quarter_b': {'side': 1, 'outline': ((-0.267, 14.509), (0.229, 14.509), (0.228, 15.34), (-0.261, 15.34)), 'frame': 0.045, 'proud': 0.03, 'deep': 0.171},
    'quarter_c': {'side': 7, 'outline': ((-0.227, 14.509), (0.268, 14.509), (0.262, 15.34), (-0.228, 15.34)), 'frame': 0.045, 'proud': 0.03, 'deep': 0.171},
    'chin_b': {'side': 0, 'outline': ((0.66, 13.889), (1.061, 13.889), (1.052, 14.454), (0.653, 14.454)), 'frame': 0.035, 'proud': 0.022, 'deep': 0.16},
    'chin_c': {'side': 0, 'outline': ((-1.061, 13.889), (-0.659, 13.889), (-0.653, 14.454), (-1.051, 14.454)), 'frame': 0.035, 'proud': 0.022, 'deep': 0.16},
    'overhead': {'side': 0, 'outline': ((-0.48, 16.43), (0.48, 16.43), (0.42, 16.79), (-0.42, 16.79)), 'frame': 0.04, 'proud': 0.025, 'deep': 0.34},
}
PORTS = {'side': 0, 'u': (-0.185, 0.556), 'y': 12.726, 'r': 0.148, 'frame': 0.04, 'proud': 0.026, 'deep': 0.141}  # the mid deck's two round ports
GLASS_SUNK = 0.035                                                                                                # a pane lies this far inside its side's plane
SILL = 11.652                                                                                                     # the crew hatch's sill, level with the mid deck
HATCH = {'side': 6, 'u': (-0.45, 0.45), 'y': (SILL, SILL + 1.6), 'corner': 0.15, 'deep': 0.16}                    # the opening the owner boards by; lift.js lays its frame and hangs its door
RECESS = {'side': 6, 'u': (-0.75, 0.75), 'y': (9.35, 11.5), 'deep': 0.3, 'lip': 0.04}                             # the pocket under the hatch the lift's cage folds into
BOOM = {'y': 13.95, 'z': 0.62, 'off': 0.14, 'stay': 12.45}                                                        # lift.js hangs its two booms on this face: hinge pins, and the stays' feet under them
HELM_EYE = (0.0, 14.741, -0.222)                                                                                  # the pilot's eye behind the canopy; the windows are cut on its lines of sight

###############
# Fittings on the body
###############

QUADS = {'sides': (1, 3, 5, 7), 'y': 15.98, 'out': 0.3, 'half': (0.11, 0.13, 0.08), 'reach': 0.07, 'bell': (0.1, 0.022, 0.05), 'mount': 15.68}  # a thruster quad on each chamfer: its housing's middle, half sizes (across, up, out), each bell (long, throat, exit)
SPIKE = {'y': (18.65, 19.1), 'collar': (0.11, 0.085), 'r': (0.035, 0.012), 'lamp': 19.15, 'lamp_r': 0.05}
DISH = {'side': 3, 'y': 16.2, 'r': 0.32, 'boom': 0.8, 'deep': 0.11}                                                                             # the small dish on its boom, looking up and out
WHIPS = {'bearings': (-PI / 2 + 0.3, PI / 2), 'y': 16.6, 'long': 0.9, 'lean': 0.32}
RADAR = {'side': 0, 'y': (13.2, 13.6), 'u': (-0.35, 0.35), 'out': (0.1, 0.3)}                                                                   # the landing radar's wedge under the canopy: out at its foot and at its top
LANDING = {'side': 0, 'u': (-0.95, 0.95), 'y': (12.42, 12.9), 'w': 0.12, 'deep': 0.17, 'lip': 0.08, 'lens': 0.055}                              # the two landing lights' fairings, lens in the underside
DOCK = {'side': 2, 'y': 12.6, 'r': 0.5, 'ring': 0.62, 'proud': 0.13, 'target': 13.54}                                                           # the docking port and the target over it
RADIATORS = {                                                                                                                                   # fold-flat panels on the tank section, each hinged on its outer edge
    'y': (5.0, 8.4), 'off': 0.03, 'thick': 0.035, 'open': 51.6,
    'panels': {'radiator_aft_a': (4, 0.22, 0.8, 0.8), 'radiator_aft_b': (4, -0.22, -0.8, -0.8), 'radiator_dock': (2, -0.8, 0.8, 0.8)},          # node: (side, u0, u1, hinge u)
}


def radiator_pivot(name):
    """The foot of a radiator's hinge line, which runs up its side from here."""
    i, _, _, hinge = RADIATORS['panels'][name]
    return on_side(i, hinge, RADIATORS['y'][0], RADIATORS['off'])


###############
# The three fins, which are the legs
###############

FIN_BEARINGS = {'a': PI, 'b': PI / 3, 'c': -PI / 3}                                                 # registry HN-7 A (aft), B (the dock's side), C (the hatch's side)
FIN_ROOT = {'r': 1.95, 'y': (1.4, 7.6)}                                                             # in a fin's own plane: r out from the axis, y up; (trailing, leading) edge
FIN_TIP = {'r': 4.35, 'y': (0.95, 2.6)}
FIN_THICK = (0.36, 0.12)                                                                            # at the root and at the tip; the section along the chord (top edge down) is NACA 00xx
FIN_STRIPE = (3.92, 4.06)                                                                           # the purple line down each side, by the tip
FIN_EDGE = 0.24                                                                                     # the dark leading edge's band
FIN_SPARS = (0.35, 0.65)                                                                            # the two spar seams, as shares of the span
FIN_FAIRING = {'y': (1.46, 3.5), 'out': (0.38, 0.1), 'in': 0.14, 'half': (0.27, 0.2)}               # the foil-wrapped fairing at a root: (foot, top)
FIN_NOZZLES = {'y': 2.3, 'out': 0.18, 'w': 0.25, 'long': 0.09, 'r': (0.022, 0.04)}                  # a nozzle either side of each root, firing across
FIN_LAMP = {'r': 2.3, 'y': 2.3, 'lens': 0.05}                                                       # a landing light on each root, aimed down and out
NAV = {'r': 4.33, 'y': 2.61, 'lens': 0.055, 'a': 'lamp_white', 'b': 'lamp_green', 'c': 'lamp_red'}  # at each tip's leading corner
STRUT = {'r': 4.5, 'top': 1.02, 'knee': (4.54, 0.46), 'sleeve': 0.1, 'piston': 0.062}               # the oleo under each tip: the foil-wrapped sleeve is the fin's
PAD = {'r': 4.6, 'dish': 0.25, 'high': 0.13, 'joint': 0.15}                                         # the dish pad on the deck; chocks stand 0.27 outboard of its middle
STROKE = 0.07                                                                                       # a leg's piston and pad drop this far as the weight comes off


def fin_at(key, r, y, w=0.0):
    """A point of fin 'a', 'b' or 'c': r out from the axis, y up, w across its plane."""
    a = FIN_BEARINGS[key]
    return (math.sin(a) * r + math.cos(a) * w, y, math.cos(a) * r - math.sin(a) * w)


def leg_pivot(key):
    """Where a leg's piston leaves its sleeve: what strokes hangs from here."""
    return fin_at(key, STRUT['knee'][0], STRUT['knee'][1])


###############
# The engine end and the ground equipment
###############

BASE = 1.54                                                                                                                    # the base plate's face under the thrust section
SKIRT = {'deep': 0.14, 'inset': 0.05}                                                                                          # the lip the sides end in, hanging round the base plate
BELL = {'throat': 1.5, 'exit': 0.75, 'r': (0.3, 0.78), 'wall': 0.025, 'lip': 0.815}                                            # the main bell; it turns about its throat on the axis
GIMBAL = {'ring': (0.36, 0.4), 'trunnions': 0.42, 'actuators': (PI / 4, -PI / 4), 'top': (1.0, 1.52), 'foot': (0.55, 1.18)}
MANIFOLD = {'r': (0.5, 0.56), 'y': 1.49}                                                                                       # the ring manifold round the throat, a feed line out to each fin
VERNIERS = {'bearings': (0.0, 2 * PI / 3, -2 * PI / 3), 'r': 1.25, 'exit': 1.2, 'size': 0.17}
BLAST = {'r': 1.76, 'high': 0.06}                                                                                              # the blast plate on the deck under the bell
CHOCK = {'r': (4.87, 5.11), 'wide': 0.5, 'high': 0.15}                                                                         # a chock outboard of each pad
MAST = {'a': 2 * PI / 3, 'r': 3.55, 'side': 0.34, 'high': 3.6, 'head': 0.32, 'arm': 3.3, 'plug': (2.32, 3.05), 'swing': 71.6}  # the umbilical mast; its arm swings clear about the mast's middle
CART = {'at': (6.85, 0.0, -0.6), 'long': 1.5, 'wide': 0.8, 'high': 0.7, 'wheel': 0.17, 'x_max': 7.28}                          # the ground power cart, its control face toward +z; nothing past x_max
RING = (5.65, 5.88)                                                                                                            # the keep-out ring the page paints on the deck: nothing of the hull or its kit beyond it but the cart


def bell_r(s):
    """The bell's inner radius, s from 0 at the throat to 1 at the exit (engine.js bellR)."""
    return BELL['r'][0] + (BELL['r'][1] - BELL['r'][0]) * (0.55 * s + 0.45 * (1 - (1 - s) ** 2.5))


MAST_AT = polar(MAST['r'], MAST['a'], 0.0)

###############
# Paints, nodes, parts, views
###############


def rgb(value):
    """0xRRGGBB as the three shares a paint takes."""
    return (round((value >> 16) / 255, 3), round((value >> 8 & 255) / 255, 3), round((value & 255) / 255, 3))


def toned(value, k=0.6):
    """A colour k times as bright: the seam in that paint."""
    return tuple(round(v * k, 3) for v in rgb(value))


# What the previews show. The page paints each name itself: the four sections and the fins in
# today's pictured liveries, laid by where each face is, and the rest in the ship's own materials.
PAINTS = {                                            # name: ((r, g, b), roughness, metalness)
    'crew': (rgb(0xECEBE6), 0.55, 0.05),              # the crew section's white skin
    'nose': (rgb(0xECEBE6), 0.55, 0.05),              # the nose cone's
    'tank': (rgb(0x9CA2A9), 0.42, 0.38),              # the tank section, bare brushed metal
    'thrust': (rgb(0x34322F), 0.8, 0.15),             # the thrust section, dark and heat-stained
    'fin': (rgb(0xE8E7E1), 0.6, 0.05),                # the fins' white
    'white': (rgb(0xE9E8E2), 0.55, 0.1),              # painted fittings: fairings, the dish, the quads' housings
    'plate': (rgb(0xA9AFB5), 0.55, 0.1),              # mounts, brackets and the recess's lining
    'metal': (rgb(0xA9AFB5), 0.35, 0.7),              # bare metal: struts, rods, hinges, bolts, the dock's ring
    'piston': (rgb(0xC9CED3), 0.15, 1.0),             # the oleo pistons, bright
    'dark': (rgb(0x2B2D31), 0.55, 0.1),               # window frames, housings, knuckles
    'band': (rgb(0x24262A), 0.6, 0.3),                # the joint rings at the sections' breaks
    'gasket': (rgb(0x1C1E21), 0.95, 0.0),             # rubber: window and hatch seals
    'soot': (rgb(0x1C1A18), 0.95, 0.0),               # scorched plates and nozzle throats
    'foil': (rgb(0xC9962E), 0.3, 0.6),                # gold foil on the fin roots and the strut sleeves
    'copper': (rgb(0xA8552E), 0.35, 0.5),             # copper-red foil at the foil's edges, the manifold
    'pad': (rgb(0x6E6A62), 0.9, 0.2),                 # the dish pads, scuffed
    'accent': (rgb(0xB58CFF), 0.5, 0.1),              # the Heron's purple
    'glass': (rgb(0x2E4250), 0.06, 0.25),             # the glazing, seen through by the page
    'bell': (rgb(0xC4C9CE), 0.4, 0.25),               # the quads' and the fin roots' small bells, satin
    'heat': (rgb(0x6B5F66), 0.5, 0.35),               # the main bell's outside, heat-tinted
    'bell_in': (rgb(0x2A2624), 0.7, 0.3),             # its inside, which the page makes glow
    'injector': (rgb(0x55504A), 0.8, 0.3),            # the injector face up in the throat
    'nozzle': (rgb(0x3A3C42), 0.5, 0.6),              # the verniers
    'base': (rgb(0x8A6A2A), 0.45, 0.55),              # the base plate, foil under soot, which the page lights with the burn
    'radiator': (rgb(0xD9DCDD), 0.4, 0.3),            # a radiator panel's face
    'seam': (toned(0xE9E8E2), 0.6, 0.05),             # a seam in white paint
    'seam_tank': (toned(0x9CA2A9), 0.5, 0.3),         # a weld seam in the bare metal
    'seam_thrust': (toned(0x34322F), 0.8, 0.1),       # a seam in the dark plate
    'steel': (rgb(0xC4C8CC), 0.45, 0.55),             # ground equipment: the mast's lattice
    'yellow': (rgb(0xD9A21B), 0.6, 0.1),              # the mast's head and arm, the cart's body
    'hazard': (rgb(0xE8B020), 0.7, 0.0),              # the chocks
    'hose': (rgb(0x1E2124), 0.85, 0.0),               # hoses, cables, tethers
    'tyre': (rgb(0x1A1A1C), 0.9, 0.0),                # the cart's tyres
    'plinth': (rgb(0x8A8780), 0.95, 0.0),             # the mast's plinth
    'blast': (rgb(0x6E6E70), 0.6, 0.45),              # the blast plate
    'lamp_landing': ((1.0, 0.957, 0.863), 0.3, 0.0),  # lit: the landing lights' lenses
    'lamp_red': ((1.0, 0.23, 0.19), 0.3, 0.0),        # lit: the navigation lamp on fin C
    'lamp_green': ((0.23, 1.0, 0.48), 0.3, 0.0),      # lit: on fin B
    'lamp_white': ((1.0, 1.0, 1.0), 0.3, 0.0),        # lit: on fin A
    'lamp_beacon': ((1.0, 0.165, 0.1), 0.3, 0.0),     # lit: the beacon on the spike
}

NODES = [                                                           # (name, pivot, parent): parents first
    ('body', (0, 0, 0), None),                                      # the fixed hull the page sways in flight: the fins and their roots
    ('lower', (0, 0, 0), 'body'),                                   # the thrust and tank sections; put away while the owner is on a deck
    ('crew', (0, 0, 0), 'body'),                                    # the crew section and the nose cone; left out of pictures taken from inside them
    ('fittings', (0, 0, 0), 'body'),                                # the quads, antennas, radar and lights, which the windows show
    ('radiator_aft_a', radiator_pivot('radiator_aft_a'), 'lower'),  # each opens about its hinge line, up its side from the pivot
    ('radiator_aft_b', radiator_pivot('radiator_aft_b'), 'lower'),
    ('radiator_dock', radiator_pivot('radiator_dock'), 'lower'),
    ('leg_a', leg_pivot('a'), 'body'),                              # a leg's piston, ball joint and pad: slides along y by STROKE
    ('leg_b', leg_pivot('b'), 'body'),
    ('leg_c', leg_pivot('c'), 'body'),
    ('engine', (0, 0, 0), 'body'),                                  # the base plate, the lip, the manifold, the verniers
    ('bell', (0, BELL['throat'], 0), 'engine'),                     # the main bell and its actuators, gimballed about the throat
    ('ground', (0, 0, 0), None),                                    # what stays on the berth: blast plate, chocks, mast, cart
    ('arm', MAST_AT, 'ground'),                                     # the umbilical arm, swinging about the mast's middle
]

PARTS = ['body', 'fittings', 'fins', 'aft']                            # blender/body.py, fittings.py, fins.py, aft.py
SHARES = {'body': 11000, 'fittings': 7500, 'fins': 9500, 'aft': 8000}  # triangles each part may spend: 36000, the rest of BUDGET is headroom
BUDGET = 40000

FAR = 0.06                      # the far version (build.py --far): how many metres it may be off
EXACT = ('POSITION', 'NORMAL')  # packed without rounding: the page picks a side's picture by where a corner stands and which way it faces, and some lie on the line between two

POSES = {                                                                                                                     # {pose: {node: (axis, degrees[, (dx, dy, dz) slide])}}
    'gear-up': {'leg_a': ('y', 0, (0, -STROKE, 0)), 'leg_b': ('y', 0, (0, -STROKE, 0)), 'leg_c': ('y', 0, (0, -STROKE, 0))},  # the weight off: the pistons run out
    'radiators-open': {'radiator_aft_a': ('y', 51.6), 'radiator_aft_b': ('y', -51.6), 'radiator_dock': ('y', 51.6)},
    'burn': {'bell': ('x', 6), 'arm': ('y', 71.6)},                                                                           # the bell gimballed and the umbilical arm swung clear
}

VIEWS = {                                                     # {name: (camera, target, fov degrees)}
    'ref-stand': ((25.0, 2.3, 9.0), (0.0, 9.6, 0.0), 44),     # the whole ship standing, from the dock's side (frame 01)
    'ref-base': ((7.5, 0.7, 8.5), (0.0, 6.5, 0.0), 62),       # up the body from low by the base (frames 03, 04)
    'ref-fins': ((8.0, 1.5, -7.5), (0.6, 3.6, -0.6), 50),     # the fins, their roots and legs from the side (frame 05)
    'ref-legs': ((5.2, 0.45, 5.2), (0.0, 1.3, 0.0), 62),      # under the base: the bell, the lip, the legs and pads (frame 09)
    'ref-crew': ((5.5, 18.5, 9.5), (0.0, 14.8, 0.6), 40),     # the canopy's face from above: glazing, quads, dish (frames 10, 11)
    'ref-hatch': ((-9.5, 12.2, 5.5), (-1.7, 12.0, 0.0), 46),  # the hatch's face: the opening, the recess under it, the booms' roots (frames 17, 21)
}
