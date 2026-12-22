# The Trident's measures for its Blender hull: metres at true size in the contract's frame (+z the
# nose, +y up, the hangar deck at y = 0, the ship centred on x = 0, +x port: the red lamp, the crew
# hatch). Every number is today's hull's (plan.js and hull.js beside this folder), so the new hull
# keeps its bounds (sizes.json: fore 10.71, aft 12.45, half 5.77, tall 8), its stance, and every
# point the page relies on. Every part builds to these, so the parts meet.
#
# The rooms inside are in these same coordinates at scale 1 and the hull is drawn in what their
# windows show: the hull is a shell seen only from outside. Nothing of it may stand inside the
# rooms (INNER below), close an opening the owner looks or walks through (OPENINGS), or face into
# the dome's drum.
import math

TAU = math.tau

# The after block: a box from its belly to its roof, front bulkhead to aft face.
BLOCK_HALF = 3.4    # half width, outside
BLOCK_BELLY = 1.55  # its underside
BLOCK_ROOF = 4.35   # its roof
BLOCK_FRONT = -2.3  # the front bulkhead's outer face: the prongs and the crew hatch
BLOCK_BACK = -10.9  # the aft face: the engines
BLOCK_EDGE = 0.14   # the radius its twelve edges are rounded to
BULKHEAD = 0.4      # the front bulkhead's thickness: the crew hatch's hollow
DECK_MAIN = 1.85    # the main deck's floor: the hatch's sill, the porch
DECK_DOME = 4.35    # the dome deck's floor
INNER = {           # the rooms: no geometry of the hull inside these boxes
    'block': {'x': 3.1, 'z': (-2.6, -10.6), 'y': (1.85, 4.05)},
    'housing': {'x': 1.55, 'z': (-3.15, -6.85), 'y': (4.35, 6.25)},
    'dome': {'at': (0.0, -4.7), 'r': 1.38, 'y': (6.25, 7.0)},
}

# The bridge housing on the block's roof: its front slopes back from FOOT on the roof to BROW.
HOUSING_HALF = 1.75                                                   # half width, outside
HOUSING_INNER = 1.55                                                  # and inside: the forward windows span this
HOUSING_FOOT = -2.55                                                  # the sloping front's foot, on the block's roof
HOUSING_BROW = -3.05                                                  # and its top edge
HOUSING_BACK = -7.0                                                   # its back face
HOUSING_ROOF = 6.25                                                   # its roof
WINDOW_SILL = 4.8                                                     # the forward windows, sill to head, up the slope
WINDOW_HEAD = 6.05
MULLION = 0.517                                                       # three panes: mullions at x +- this
WINDOW_BAR = 0.08                                                     # the frames' bar; the port pane's frame (x > MULLION) is orange
SIDE_PANE = {'z': -3.42, 'y': 5.45, 'w': 0.6, 'h': 0.78, 'r': 0.1}    # the housing's side window, both sides
SIDE_BROW = {'z': -3.52, 'y': 6.07, 'w': 0.42, 'h': 0.13, 'r': 0.04}  # and the eyebrow over it


def housing_front(y):
    """The housing's sloping front face: its z at height y."""
    return HOUSING_FOOT + (y - BLOCK_ROOF) / (HOUSING_ROOF - BLOCK_ROOF) * (HOUSING_BROW - HOUSING_FOOT)


# The survey dome on the housing's roof: a skirt, six trapezoid windows round a round crown window.
DOME_AT = (0.0, -4.7)           # its axis, (x, z)
DOME_R = 1.5                    # the drum's corner radius at its foot
DOME_SIDES = 6                  # facet i faces the angle i * TAU / 6 from +z toward +x
DOME_BASE = 6.25                # its foot, on the housing's roof
DOME_LIP = 6.35                 # the skirt's top: the facets' sills, the shutters' hinges
DOME_SHOULDER = 6.97            # the facets' top
DOME_RIM = 0.72                 # the facets' top corners' radius
DOME_RING = 0.56                # the crown window's frame, outer radius
DOME_CROWN = 0.42               # the crown pane's radius
DOME_TOP = 7.05                 # the crown frame's top
DOME_FRAME = 0.09               # a facet's frame round its pane
SHUTTER_SWING = 140.0           # each shutter hangs out and down from its sill, degrees
CROWN_LID = (0.0, 7.57, -5.40)  # the top shutter's middle, open on its arm; a disc of r 0.46, top under y 8

# The fork: three prongs out of the front bulkhead at FORK_Y. (x, width, height, root z, end z).
FORK_Y = 3.0
PRONGS = [(0.0, 1.6, 1.5, -2.4, 9.6), (2.5, 1.3, 1.2, -2.4, 6.6), (-2.5, 1.3, 1.2, -2.4, 6.6)]
PRONG_TAPER = (0.25, 0.30)                                   # the tip's width and height as shares of the root's
PRONG_TIP = 0.8                                              # the share of a prong's length before its blue tip
CHEAT = {'y': 3.1, 'h': 0.08}                                # the blue cheat line along each side of each prong
YOKE = {'z': 1.2, 'w': 5.6, 'h': 0.3, 'd': 0.5}              # the yoke bar across the three prongs
PITOT_TIP = 10.71                                            # the middle pitot's point: the hull's foremost; none further
SIDE_PITOT_TIP = 7.56                                        # the side pitots' points
NAV = [(2.75, 3.0, 5.9, 'red'), (-2.75, 3.0, 5.9, 'green')]  # the page's own lamps: leave their seats clean


def prong_at(i, z):
    """Prong i at z as today's hull has it: (x, half width, underside, top). The new prongs keep
    inside this rectangle and touch it at the middle of each of its four sides."""
    x, w, h, z0, z1 = PRONGS[i]
    k = min(1.0, max(0.0, (z - z0) / (z1 - z0)))
    half = w / 2 * (1 - (1 - PRONG_TAPER[0]) * k)
    tall = h * (1 - (1 - PRONG_TAPER[1]) * k)
    return x, half, FORK_Y - tall / 2, FORK_Y + tall / 2


def prong_stations(i, n_root=5.0, n_tip=3.0, steps=6):
    """Prong i as shipkit.fuselage() stations: today's straight taper, its section a rounded
    rectangle at the root growing rounder toward the tip."""
    x, w, h, z0, z1 = PRONGS[i]
    out = []
    for j in range(steps + 1):
        k = j / steps
        _, half, under, over = prong_at(i, z0 + (z1 - z0) * k)
        out.append({'z': z0 + (z1 - z0) * k, 'rx': half, 'ry': (over - under) / 2, 'cx': x, 'cy': FORK_Y, 'n': n_root + (n_tip - n_root) * k})
    return out


# The engines on the aft face, the lift jets in the belly, the thruster quads.
ENGINE = {'x': 1.9, 'y': 2.95, 'r': 0.75, 'throat': 0.42, 'mount': -11.2, 'lip': -12.25}  # both sides; the bell runs from mount to lip
STING = -12.38                                                                            # the tail sting's end, on the middle at the engines' height; the page's lamp is at -12.40
AFT_LIMIT = -12.45                                                                        # nothing reaches further aft
FUEL = (-2.85, 2.15)                                                                      # the fuelling point's cap on the aft face, (x, y)
JETS = [(2.3, -3.6), (-2.3, -3.6), (2.3, -9.6), (-2.3, -9.6)]                             # the lift jets, (x, z): throat radius 0.24, ring 0.32
JET_LIP = 1.43                                                                            # a jet's nozzle ends here: the page's plume starts at this height
QUADS = [(3.4, -2.6), (-3.4, -2.6), (3.4, -10.6), (-3.4, -10.6)]                          # the thruster quads' corners, (x, z); each 0.27 outboard, 0.33 under the roof

# The roof's and the belly's fittings.
DISH = {'foot': (2.3, 4.35, -8.3), 'vertex': (2.62, 5.38, -8.5), 'facing': (0.45, 0.75, -0.5), 'r': 0.75, 'focal': 0.55}
MAST = {'foot': (-2.3, 4.35, -9.4), 'tall': 2.2}                                                          # the whip mast, a small radome on top (to y 6.73)
ESCAPE = (0.0, -8.4)                                                                                      # the escape hatch on the roof, (x, z): ring r 0.45, lid r 0.34
BEACONS = [(0.0, 6.25, -6.62), (0.0, 1.55, -7.2)]                                                         # the beacons' bases (the page's own lenses sit on them)
TURRET = {'at': (0.0, 1.55, -3.4), 'r': 0.42}                                                             # the chin turret under the front of the block
FLOOR_PORT = (-1.2, 1.55, -7.9)                                                                           # the launch tube's port in the belly: flange r 0.24, port r 0.15
SOCKET = (-2.92, 1.55, -10.05)                                                                            # the ground power socket in the belly
PORTS = {'w': 0.42, 'h': 0.5, 'r': 0.12, 'at': [(-3.6, 3.15), (-5.55, 3.05), (-6.6, 3.05), (-9.9, 3.2)]}  # the flank windows, (z, y), both sides

# The way in: the crew hatch in the front bulkhead, in the slot between the middle and port prongs.
HATCH = {'x': 1.32, 'half': 0.43, 'sill': 1.85, 'high': 1.95, 'r': 0.16}
HATCH_HINGE = (1.82, 1.85, -2.3)                                          # the leaf's hinge line (the page's own leaf swings out on it)
HATCH_LAMP = (1.32, 3.92, -2.3)                                           # the amber lamp over the hatch, under its hood
FLOOD = (1.65, 4.11, -2.2)                                                # the porch floodlight's head, tilted down at the porch
PORCH = {'x': (0.92, 1.72), 'z': (-2.3, -1.55), 'y': 1.85}                # the porch, out; it stows 0.8 m aft, under the sill
PORCH_STOW = (0.0, 0.0, -0.8)
LADDER = {'x': (0.97, 1.67), 'head': -1.55, 'foot': -0.65, 'risers': 10}  # rails from the deck to the porch; rung k at z foot - (k + 0.25) * 0.09, top at y k * 0.185
LADDER_PIVOT = (1.32, 1.77, -1.55)                                        # it hangs on the porch's front edge
LADDER_STOW = 117.2                                                       # and folds this far about x, flat under the porch

# The gear: two main legs splayed out from the flanks, the nose leg under the middle prong.
PAD_R = 0.5                                               # a foot pad: a shallow round dish on a ball joint
MAIN_TOP = (3.25, 2.3, -8.6)                              # where a main strut meets the block (port; starboard mirrors)
MAIN_FOOT = (4.3, 0.22, -8.6)                             # its ball joint; the pad stands under it on the deck
MAIN_BRACES = [(3.42, 1.62, -9.45), (3.42, 1.62, -7.75)]  # the two braces' feet on the belly's edge; they meet the strut 0.6 of the way down
MAIN_WELL = (2.55, 1.55, -8.6)                            # the well a main leg folds into: 1.0 across, 1.4 long
NOSE_TOP = (0.0, 2.556, 4.6)                              # the nose leg's top, under the middle prong (twin struts from x +-0.18)
NOSE_KNEE = (0.0, 0.78, 4.6)                              # where the twin struts meet the oleo
NOSE_FOOT = (0.0, 0.22, 4.6)
NOSE_DRAG = [(0.0, 2.50, 3.7), (0.0, 1.3, 4.56)]          # the drag brace, from the prong to the oleo
NOSE_WELL = (0.0, 2.53, 4.0)                              # the nose well in the prong's underside: 0.6 across, 1.2 long
WELL_SWING = 84.8                                         # the wells' doors hang open on the berth, degrees
LANDING_LAMPS = [(3.607, 1.593, -8.6), (-3.607, 1.593, -8.6), (0.12, 1.97, 4.68), (-0.12, 1.97, 4.68)]

# What stands on the berth, and what is pulled before flight.
CART = {'at': (-5.4, -10.6), 'size': (0.7, 0.5, 1.15), 'y': 0.4}                     # the ground power cart: its outer wheels reach x -5.77, the hull's widest
TAGS = [(0.0, 3.0, 10.41), (2.5, 3.02, 7.26), (-2.5, 3.02, 7.26), (0.3, 1.3, -3.4)]  # the page's own remove-before-flight tags hang here

# The faces the livery is drawn on. The page lays one drawn picture on each, by the flat UVs the
# kit gives (metres, the two axes across the face), so each of these paints is one face of the
# hull, flat or crowned by 3 cm at most, every face of it looking mostly along 'normal', and 'box'
# is the rectangle the picture covers: ((x0, x1), (y0, y1), (z0, z1)).
LIVERY = {
    'flank_port': {'normal': '+x', 'box': ((3.4, 3.4), (1.55, 4.35), (-10.9, -2.3))},
    'flank_stbd': {'normal': '-x', 'box': ((-3.4, -3.4), (1.55, 4.35), (-10.9, -2.3))},
    'front': {'normal': '+z', 'box': ((-3.4, 3.4), (1.55, 4.35), (-2.3, -2.3))},
    'aft': {'normal': '-z', 'box': ((-3.4, 3.4), (1.55, 4.35), (-10.9, -10.9))},
    'roof': {'normal': '+y', 'box': ((-3.4, 3.4), (4.35, 4.35), (-10.9, -2.3))},
    'belly': {'normal': '-y', 'box': ((-3.4, 3.4), (1.55, 1.55), (-10.9, -2.3))},
    'housing_port': {'normal': '+x', 'box': ((1.75, 1.75), (4.35, 6.25), (-7.0, -2.55))},
    'housing_stbd': {'normal': '-x', 'box': ((-1.75, -1.75), (4.35, 6.25), (-7.0, -2.55))},
    'housing_front': {'normal': '+z', 'box': ((-1.75, 1.75), (4.35, 6.25), (-3.05, -2.55))},
    'housing_roof': {'normal': '+y', 'box': ((-1.75, 1.75), (6.25, 6.25), (-7.0, -3.05))},
    'housing_back': {'normal': '-z', 'box': ((-1.75, 1.75), (4.35, 6.25), (-7.0, -7.0))},
}
# What the pictures draw, so relief can sit under it: the access panels on each flank (z, y, w, h),
# on the aft face and the front (x, y, w, h); raise one 5 mm in its face's own paint, never move it.
# The two wells in OPENINGS are recesses 0.25 m up into the belly, closed at the top.
PANELS = {
    'flank': [(-3.4, 2.2, 0.36, 0.26), (-5.6, 2.18, 0.5, 0.24), (-7.55, 2.25, 0.4, 0.3), (-8.6, 2.2, 0.66, 0.5), (-10.1, 2.3, 0.3, 0.32), (-2.72, 3.25, 0.22, 0.4)],
    'aft': [(3.0, 3.09, 0.44, 0.62), (-3.0, 3.09, 0.44, 0.62), (0.0, 3.65, 0.48, 0.4)],
    'front': [(-1.34, 2.94, 0.62, 0.72)],
}
BANDS = {'boot': 1.83, 'pin': (1.9, 1.97), 'fine': (3.85, 3.88), 'stripe': (3.91, 4.03)}  # the paint bands round the block, by height
OPENINGS = {                                                                              # holes through the shell: nothing behind them
    'hatch': {'x': (0.89, 1.75), 'y': (1.85, 3.80), 'z': (-2.7, -2.3)},
    'under_housing': {'x': (-1.75, 1.75), 'z': (-7.0, -2.55)},
    'under_dome': {'at': DOME_AT, 'r': DOME_R},
    'well_port': {'x': (2.05, 3.05), 'z': (-9.3, -7.9), 'y': (1.55, 1.80)},
    'well_stbd': {'x': (-3.05, -2.05), 'z': (-9.3, -7.9), 'y': (1.55, 1.80)},
}

PAINTS = {                                            # what the previews show; the page paints each by name, in these colours
    'hull': ((0.894, 0.902, 0.910), 0.55, 0.0),       # the white paint: prongs, the bulkhead's hollow, fairings
    'seam': ((0.536, 0.541, 0.546), 0.6, 0.0),        # hairline seams in the white: 0.6 of it
    'plate': ((0.725, 0.745, 0.769), 0.55, 0.0),      # grey trim: edge cappings, the yoke, booms, the porch's deck
    'dark': ((0.169, 0.188, 0.220), 0.6, 0.0),        # dark fittings: brackets, housings, hoods
    'accent': ((0.298, 0.490, 1.0), 0.45, 0.0),       # the blue: the prongs' tips, cheat lines, the ladder's rails
    'accent_seam': ((0.179, 0.294, 0.60), 0.5, 0.0),  # seams in the blue: 0.6 of it
    'under': ((0.788, 0.808, 0.831), 0.6, 0.0),       # the underside's darker white: well doors, the turret's fairing
    'metal': ((0.557, 0.588, 0.620), 0.4, 0.6),       # bare metal: bells, struts, collars, window rings, bolts
    'bright': ((0.86, 0.87, 0.88), 0.15, 1.0),        # the oleos' polished pistons
    'burnt': ((0.231, 0.212, 0.192), 0.7, 0.2),       # inside the bells, the jets' throats
    'black': ((0.102, 0.110, 0.125), 0.5, 0.3),       # the bolted window frames
    'orange': ((0.847, 0.341, 0.165), 0.5, 0.0),      # the port bridge pane's frame
    'foil': ((0.788, 0.588, 0.180), 0.4, 0.25),       # gold blanket: the gear's sleeves, braces and pads
    'blanket': ((0.914, 0.906, 0.875), 0.85, 0.0),    # white quilted blanket: the dome's skirt and shutters
    'gold': ((0.788, 0.588, 0.180), 0.35, 0.35),      # the gold handrails round the dome's crown
    'handle': ((0.949, 0.761, 0.188), 0.45, 0.0),     # yellow grab rails and handles
    'yellow': ((0.898, 0.710, 0.149), 0.6, 0.0),      # ground equipment: the cart, the chocks
    'rubber': ((0.106, 0.114, 0.125), 0.9, 0.0),      # tyres, hoses
    'well': ((0.051, 0.063, 0.078), 1.0, 0.0),        # the gear wells' insides, the jets' pits
    'turret': ((0.894, 0.902, 0.910), 0.35, 0.0),     # glossy white: radomes, sensor balls
    'aperture': ((0.039, 0.055, 0.071), 0.1, 0.6),    # black glass: the sensors' eyes
    'dish': ((0.914, 0.922, 0.925), 0.5, 0.0),        # the sensor dish
    'glass': ((0.227, 0.353, 0.439), 0.05, 0.2),      # see-through panes: the bridge windows, the dome
    'port': ((0.220, 0.357, 0.478), 0.2, 0.0),        # the flank windows' panes, blue and not seen through
    'lamp_landing': ((1.0, 0.957, 0.863), 0.3, 0.0),  # the landing lamps' lenses, lit
    'lamp_amber': ((1.0, 0.714, 0.153), 0.3, 0.0),    # the lamp over the crew hatch, lit
    'flank_port': ((0.894, 0.902, 0.910), 0.5, 0.0),  # the livery's faces (LIVERY): white in the previews
    'flank_stbd': ((0.894, 0.902, 0.910), 0.5, 0.0),
    'front': ((0.894, 0.902, 0.910), 0.5, 0.0),
    'aft': ((0.894, 0.902, 0.910), 0.5, 0.0),
    'roof': ((0.882, 0.890, 0.898), 0.5, 0.0),
    'belly': ((0.788, 0.808, 0.831), 0.5, 0.0),
    'housing_port': ((0.894, 0.902, 0.910), 0.5, 0.0),
    'housing_stbd': ((0.894, 0.902, 0.910), 0.5, 0.0),
    'housing_front': ((0.894, 0.902, 0.910), 0.5, 0.0),
    'housing_roof': ((0.882, 0.890, 0.898), 0.5, 0.0),
    'housing_back': ((0.894, 0.902, 0.910), 0.5, 0.0),
}

NODES = [                                          # (name, pivot, parent): the model is written with every node at rest
    ('hull', (0, 0, 0), None),                     # everything fixed
    ('gear_port', MAIN_TOP, 'hull'),               # each leg on the top of its strut: the page folds it into its well
    ('gear_stbd', (-3.25, 2.3, -8.6), 'hull'),
    ('gear_nose', NOSE_TOP, 'hull'),
    ('well_port_in', (2.05, 1.53, -8.6), 'hull'),  # the wells' doors, each on its hinge line along z, built shut
    ('well_port_out', (3.05, 1.53, -8.6), 'hull'),
    ('well_stbd_in', (-2.05, 1.53, -8.6), 'hull'),
    ('well_stbd_out', (-3.05, 1.53, -8.6), 'hull'),
    ('well_nose_port', (0.3, 2.51, 4.0), 'hull'),
    ('well_nose_stbd', (-0.3, 2.51, 4.0), 'hull'),
    ('porch', (1.32, 1.85, -2.3), 'hull'),         # built out; the page slides it aft by PORCH_STOW and hides it
    ('ladder', LADDER_PIVOT, 'porch'),             # built down, its feet on the deck; the page folds it by LADDER_STOW
    ('riser', SOCKET, 'hull'),                     # the power hose's last length, deck to socket: pulled with the gear
    ('yard', (0, 0, 0), None),                     # what stays on the berth: the cart, its hose, chocks, pad rings
]

PARTS = ['block', 'topside', 'fork', 'under']                            # blender/block.py, topside.py, fork.py, under.py
SHARES = {'block': 8000, 'topside': 9500, 'fork': 8500, 'under': 10000}  # triangles each may spend: 36000 of the 40000
BUDGET = 40000

FAR = 0.045            # the far version (build.py --far): how many metres it may be off
EXACT = ('POSITION',)  # packed without rounding: the ship's code and its tests measure the model to a hair's breadth

POSES = {          # previews only; a door that swings the wrong way is mended here, not in the model
    'berth': {     # as it stands in the hangar: wells open, the way in stowed
        'well_port_in': ('z', -WELL_SWING), 'well_port_out': ('z', WELL_SWING),
        'well_stbd_in': ('z', WELL_SWING), 'well_stbd_out': ('z', -WELL_SWING),
        'well_nose_port': ('z', WELL_SWING), 'well_nose_stbd': ('z', -WELL_SWING),
        'porch': ('x', 0, PORCH_STOW), 'ladder': ('x', LADDER_STOW),
    },
    'boarding': {  # wells open, the porch out and the ladder down
        'well_port_in': ('z', -WELL_SWING), 'well_port_out': ('z', WELL_SWING),
        'well_stbd_in': ('z', WELL_SWING), 'well_stbd_out': ('z', -WELL_SWING),
        'well_nose_port': ('z', WELL_SWING), 'well_nose_stbd': ('z', -WELL_SWING),
    },
    'gear-up': {   # in flight: the legs folded toward their wells, the way in stowed
        'gear_port': ('z', -75), 'gear_stbd': ('z', 75), 'gear_nose': ('x', -85),
        'porch': ('x', 0, PORCH_STOW), 'ladder': ('x', LADDER_STOW),
    },
}

VIEWS = {                                                        # (camera, target, fov degrees), each matched to a frame of the reference board
    'ref-nose': ((-3.6, 1.2, 12.6), (0.0, 3.0, 7.4), 50),        # frame 10: a radome nose from low on the quarter
    'ref-side': ((-27.0, 2.3, -1.0), (0.0, 3.6, -1.0), 42),      # frame 12: the whole side profile, cheat line and registration
    'ref-bridge': ((4.8, 6.0, 0.8), (0.3, 5.3, -3.3), 40),       # frame 15: the bridge windows close, the orange frame, the name band
    'ref-dome': ((3.9, 7.1, -1.4), (0.0, 6.6, -4.7), 40),        # frame 29: the dome, its shutters and handrails
    'ref-gear': ((-8.6, 1.0, -3.8), (-3.7, 1.4, -8.6), 45),      # frames 01 and 20: a splayed foil leg and its pad
    'ref-engines': ((-5.6, 2.2, -16.8), (0.0, 2.9, -11.6), 45),  # frame 09: the bells and the aft face
}
