# The Hail Mary's measures for her Blender hull: metres, in the frame the page builds her in today
# (hull.js and plan.js beside this folder). She stands on her tail in her berth, so the frame is the
# berth's and not a flying ship's: +y is up AND is the ship's own forward (drive at the deck, docking
# ring at the top), the deck is y = 0, +z is toward the aisle (the gantry, the lift car and the
# airlock face it; the contract calls this side the nose), +x is the ship's own left, and her long
# axis is the line x = 0, z = 0. A bearing is an angle round that axis from +z toward +x, the way
# kit.ring_point(r, a, y) and kit.lathe() count it. Every number here is today's (plan.js, hull.js),
# so the new hull keeps her bounds, her stance in the cradle and every point the page relies on;
# where the film's frames say today's shape is wrong the comment says so. Every part builds to
# these, so the parts meet; no part changes them.
import math

TAU = math.tau


def paint(code, rough, metal):
    """A paint from the page's own hex colour, as Blender wants it (linear light)."""
    def linear(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (tuple(round(linear(int(code[i:i + 2], 16) / 255), 4) for i in (1, 3, 5)), rough, metal)


def at(bearing, r, y=0.0):
    """The point r off the ship's axis at a bearing and a height."""
    return (r * math.sin(bearing), y, r * math.cos(bearing))


# ---------------------------------------------------------------------------------------------
# Bounds (world/ships/sizes.json: fore 5.3, aft 2.91, half 10.2, tall 19.81, below 0). Nothing may
# pass them, and what sets each today must still reach it.

HALF = 10.2      # the radiators' tips, both sides along x
TALL = 19.81     # the docking ring's forward face
FORE = 5.3       # the step plate's edge before the lift car, toward +z
AFT = -2.91      # the rear tank's widest ring joint, toward -z
AFT_FACE = 0.35  # the lowest metal of the ship herself: the nozzles' mouths (the cradle carries her)
NOSE = 19.75     # the docking ring's datum; its lip stands 0.06 over it

# ---------------------------------------------------------------------------------------------
# Paints: named by what they are, in the colours hull.js paints them today (its COLOURS and
# materials()). The previews use these; the page paints each name with the ship's own material.

PAINTS = {
    'hull': paint('#DFDACF', 0.62, 0.04),       # the white of the tank barrels and the spine's white modules
    'hull2': paint('#D8D3C6', 0.62, 0.04),      # every other barrel section, a little warmer (seamed()'s tones too)
    'grime': paint('#C9C2B2', 0.66, 0.04),      # the elbows' scorched, streaked white
    'module': paint('#D0CABD', 0.62, 0.04),     # the big crew module's ribbed plating
    'plate': paint('#B9B6AA', 0.62, 0.04),      # the spine's grey modules
    'seam': paint('#91897A', 0.7, 0.0),         # panel seams: hull.js's own seam colour, about 0.65 of the white
    'joint': paint('#929086', 0.5, 0.35),       # ring joints, flanges, collars: grey metal
    'machine': paint('#625E53', 0.63, 0.28),    # machinery: boxes, struts, brackets
    'teeth': paint('#A39780', 0.58, 0.29),      # the toothed ring, pipes, light fittings
    'frame': paint('#888378', 0.69, 0.32),      # truss members, cap braces
    'dark': paint('#3B3B38', 0.68, 0.26),       # dark machinery and recesses; never under a white skin
    'gasket': paint('#363533', 0.84, 0.0),      # rubber: seals inside the docking ring and the tank caps
    'grille': paint('#57534A', 0.84, 0.0),      # slatted vents (dark back, pale slats in the page)
    'nose': paint('#676358', 0.62, 0.04),       # a tank's flat forward cap between its radial ribs
    'foil': paint('#C27C2A', 0.32, 0.34),       # the orange-gold blanket: tank bands, patches, the drive's wrap
    'belt': paint('#DFDAD0', 0.52, 0.15),       # the pale studded band on the tanks and round each Beetle
    'quilt': paint('#E6E2D8', 0.8, 0.0),        # the airlock's white quilted padding
    'hatch': paint('#DCD7CB', 0.55, 0.05),      # the airlock's door dish
    'cover': paint('#E6E2D8', 0.5, 0.05),       # round white port covers, the Beetles' fins and clamps
    'dish': paint('#D2CFC6', 0.5, 0.2),         # the two dish antennas by the docking ring
    'lens': paint('#475960', 0.24, 0.18),       # glass: camera lenses, the hatch's port, the Beetles' windows
    'cell': paint('#2E3236', 0.72, 0.15),       # a radiator cell's dark face
    'cellframe': paint('#77766D', 0.72, 0.15),  # the radiators' light frame between the cells
    'lug': paint('#625E53', 0.63, 0.28),        # the drive's block and four lugs: the page makes these glow with the burn
    'mouth': paint('#482A18', 0.9, 0.0),        # the inside of each nozzle: the page turns it from cold to orange
    'steel': paint('#474C52', 0.6, 0.4),        # yard steel: cradle, gantry, the car's floor and bars
    'yellow': paint('#D8A21C', 0.55, 0.15),     # yard yellow: the car's frame, the gate, the cradle's columns
    'red': paint('#A7352C', 0.6, 0.0),          # small red marks, only where a part's brief says so
    'lamp_amber': paint('#FFB627', 0.3, 0.0),   # the head frame's lamp (lit)
}

# ---------------------------------------------------------------------------------------------
# The three tanks (node 'stack'). Each is a body of revolution about its OWN vertical axis, 2.05 m
# off the ship's: build one about the y axis with kit.lathe(), move it out along +z by TANK_AT,
# turn it about y to its bearing (kit.turn(bm, 'y', degrees)).

TANK_BEARINGS = (math.radians(60), math.radians(180), math.radians(300))  # two toward the aisle, one behind
TANK_AT = 2.05                                                            # a tank's axis off the ship's
TANK_Y0 = 6.0                                                             # the barrel's aft end, where the elbow's knuckle begins
TANK_END = 16.28                                                          # the flat forward cap's rim
TANK_SECTIONS = (6.0, 8.3, 10.6, 12.9, 15.26, 16.28)                      # the ring joints between barrel sections
TANK_RADII = (0.809, 0.793, 0.818, 0.797, 0.809)                          # each section's radius, aft to forward (the steps are real, 06, 09)
TANK_COLLARS = (0.17, 0.087, 0.13, 0.21, 0.10)                            # each joint's raised grey ring, its width along y
COLLAR_PROUD = 0.041                                                      # that ring over the wider of the two sections it joins; no more, or AFT is passed
TANK_RECESS = ((8.33, 8.69, 'grille'), (10.64, 10.75, 'dark'))            # two waists sunk 0.084 under the skin, just forward of a joint
TANK_BELT = (8.42, 8.59)                                                  # the pale studded band in the first waist
TANK_BAND = (13.68, 14.48)                                                # the wide foil band, all round, 0.017 proud (09)
TANK_PATCH = (15.67, 16.02)                                               # the foil patch near the nose: 120 degrees of arc, facing away from the ship's axis
ELBOW_PATCH = (4.57, 4.87)                                                # and one on the elbow, the same arc
TANK_SHOULDER = 15.91                                                     # the nose rounds in from here to the cap's rim
TANK_LIP = 0.717                                                          # the cap's rim radius; the ribbed face is sunk 0.096 inside it
TANK_RAIL = (6.46, 15.86)                                                 # the conduit along each barrel, 0.024 off the skin, 17 + 6 * i degrees round from outward
DAMAGE = (TANK_BEARINGS[0], 8.7, -0.54)                                   # the page lays the Adrian tank cut here (tank, height, angle from outward): plain skin at 0.793

# A tank's aft end (01, 04): a knuckle where the axis bends in, then one STRAIGHT cone to the tip
# beside the drive. Today's hull bends it in four faceted steps; the film's is a mitred knuckle
# with a ring and a straight taper. (height, axis off the ship's, radius), tip first:
ELBOW_TIP = (0.8, 0.95, 0.395)   # the tip's aft face: the cradle's saddle sits under it
ELBOW_KNEE = (5.6, 2.05, 0.809)  # the knuckle's middle; the barrel's own radius
ELBOW = (ELBOW_TIP, (2.1, 1.248, 0.507), (3.9, 1.660, 0.662), (5.15, 1.947, 0.770), ELBOW_KNEE, (TANK_Y0, TANK_AT, 0.809))


def tank_at(y):
    """A tank's (axis off the ship's, radius) at height y, elbow and barrel: where its skin is."""
    if y >= TANK_Y0:
        for top, r in zip(TANK_SECTIONS[1:], TANK_RADII):
            if y < top:
                return TANK_AT, r
        return TANK_AT, TANK_RADII[-1]
    for (y0, off0, r0), (y1, off1, r1) in zip(ELBOW, ELBOW[1:]):
        if y <= y1:
            k = max(0.0, (y - y0) / (y1 - y0))
            return off0 + (off1 - off0) * k, r0 + (r1 - r0) * k
    return TANK_AT, TANK_RADII[0]


def on_tank(bearing, x, z, y, proud=0.02):
    """The point on that tank's skin nearest (x, z) at height y: where a brace from there lands."""
    off, r = tank_at(y)
    cx, _, cz = at(bearing, off)
    d = math.hypot(x - cx, z - cz)
    return (cx + (x - cx) / d * (r + proud), y, cz + (z - cz) / d * (r + proud))


# The dark strut frame that ties the three tanks to the spine's hub at the crew module's forward
# end (10, 13): it belongs to the tanks (it stays with them when the crew spine parts).
STRUTS = {'y': (7.6, 8.1), 'hub': 0.66, 'reach': 1.276}  # an arm at each tank's bearing, hub radius to the tank's skin

# ---------------------------------------------------------------------------------------------
# The drive cluster and the radiators (node 'stack'), on the ship's axis.

DRIVE_Y = (0.35, 3.9)                                                           # aft face to the crew module's aft end
DRIVE_R = 0.78                                                                  # its widest drum; the elbows' tips stand round it
DRIVE_BLOCK = (0.6, 1.0, 0.898)                                                 # the square aft block: y0, y1, its side; a nozzle under each corner
NOZZLES = {'at': 0.55, 'r': 0.13, 'y': (0.35, 0.75), 'bearings': tuple(math.radians(45 + 90 * i) for i in range(4))}
DRIVE_DRUMS = ((1.0, 1.5, 0.59, 'machine'), (1.5, 1.69, 0.64, 'joint'), (1.69, 2.65, 0.59, 'grille'), (2.65, 2.82, 0.75, 'frame'), (2.82, 3.29, 0.68, 'dark'), (3.41, 3.45, 0.74, 'dark'))
DRIVE_LUGS = {'y': (1.875, 2.425), 'r': 0.66, 'bearings': NOZZLES['bearings']}  # four, over the nozzles; paint 'lug'
RING = {'y': 3.35, 'r': 0.95, 'teeth': 36, 'high': 0.13}                        # the toothed ring (01): the film's most telling small form
DRIVE_FOIL = (3.45, 3.9)                                                        # the foil wrap over it, r 0.80, up to the crew module
BURN = (0.0, 0.30, 0.0)                                                         # the page lays the burn's disc of light here, 2.25 m across: nothing under y 0.35 inside r 0.5

# The two radiator strips (02, 04, 14): flat ladders of square cells in a light frame, in the plane
# z = RAD_Z, out both sides along x, one over the other along y. The aft strip's outer six cells
# are open frame with no dark face (02, 04).
RAD_STRIPS = ((0.9, 2.75), (2.85, 4.7))  # each strip's y0, y1: three cells across
RAD_X = (0.9, 10.2)                      # root and tip, mirrored on -x
RAD_Z = -0.12                            # the cells' plane: behind the two aisle-side elbows, before the rear one
RAD_THICK = 0.05                         # a cell panel's thickness; the edge truss is 0.275 deep
RAD_COLS = 16                            # cells along x (0.58 m each); the aft strip has faces on the inner 10 only
RAD_ROOT = (0.46, 1.77)                  # the root struts run from the drive at |x| 0.46 out to the strips at 1.77

# ---------------------------------------------------------------------------------------------
# The crew spine (node 'crew'): the big ribbed module over the drive, then the string of forward
# modules to the docking ring. All bodies of revolution about the ship's axis.

MODULE = {'y': (3.9, 7.6), 'r': 0.88}                                                                                                   # the ribbed crew module (10)
MODULE_RINGS = ((3.95, 0.10), (5.0, 0.07), (5.25, 0.06), (6.2, 0.033), (7.535, 0.08))                                                   # raised ring joints: y, width; 0.022 proud
MODULE_TRACKS = (5.02, 5.23)                                                                                                            # the paired toothed tracks round it (10), between the two rings there
LOGO = {'at': (2.30, 6.97), 'bearings': (1.74, 3.10), 'y': (6.60, 7.20)}                                                                # the page draws the agency mark in this box: smooth clean skin there (john's cradle overlaps its top edge, as in 10)
MODULE_MARKS = ((-0.95, 5.45), (0.9, 4.25), (2.04, 5.12), (1.92, 5.22), (2.46, 6.4), (-2.2, 4.55), (1.55, 7.3))                         # the page's red triangles: bearing, y
MODULE_COVERS = ((1.96, 6.06), (2.15, 6.06), (1.87, 4.49), (-1.6, 6.6), (0.7, 6.4), (-2.6, 5.7))                                        # round white port covers, r 0.08
MODULE_GRILLE = (1.98, 5.72)                                                                                                            # the dark rectangular grille, 0.17 by 0.24
MODULE_RAIL = (2.57, 5.415, 6.465)                                                                                                      # the long handrail: bearing, y0, y1
SPINE = (                                                                                                                               # (name, y0, y1, radius, paint): forward of the crew module, each thinner than a tank
    ('frame', 7.6, 8.1, 0.66, 'dark'),
    ('node', 8.1, 9.7, 0.55, 'hull'),
    ('boxes', 9.7, 11.1, 0.46, 'plate'),
    ('hab', 11.1, 13.7, 0.66, 'hull'),
    ('neck', 13.7, 14.25, 0.44, 'dark'),
    ('lock', 14.25, 16.0, 0.62, 'hull'),
    ('rings', 16.0, 18.6, 0.45, 'dark'),
    ('dock', 18.6, 19.53, 0.6, 'hull'),
)
SPINE_RINGS = ((16.42, 0.63, 0.32, 'grime'), (16.99, 0.54, 0.45, 'grille'), (17.52, 0.67, 0.26, 'joint'), (18.1, 0.57, 0.62, 'hull2'))  # the ring-framed drums on the 'rings' module (13): y, r, length, paint
HAB_FOIL = (11.4, 12.2, math.radians(180), math.radians(72))                                                                            # a foil patch on the hab: y0, y1, its middle's bearing, its arc
DOCK = {'y': (19.20, 19.81), 'r': 0.833, 'bore': 0.728, 'lugs': 8}                                                                      # the docking ring (13): hollow, cross-braced 0.24 under its lip
DISHES = {'r': 0.196, 'at': 1.01, 'y': 19.43, 'bearings': (math.radians(45), math.radians(225))}                                        # the two dish antennas
CREW_PIVOT = (0.0, 11.8, 0.0)                                                                                                           # the crew spine turns about z here once it has parted from the tanks
TETHERS = ((0.82, 5.7, -0.05), (-0.82, 5.7, -0.05))                                                                                     # the tether lugs on the stack (the page stretches the cables itself)
AIRLOCK = {'y': 15.11, 'r': 0.53, 'z': 0.78}                                                                                            # the flight collar on the lock module's +z face: its hatch ring's face
SIDECAM = (1.72, 15.15, 2.07)                                                                                                           # the flank camera's eye: its housing here, nothing forward of it in its way
AFTCAM = (2.25, 19.2, -1.3)                                                                                                             # the aft camera's eye, looking down the spine: nothing new between it and the drive


def spine_r(y):
    """The crew spine's radius at height y (0 off it): the module, then the forward modules."""
    if MODULE['y'][0] <= y < MODULE['y'][1]:
        return MODULE['r']
    for _, y0, y1, r, _ in SPINE:
        if y0 <= y <= y1:
            return r
    return 0.0


# The four Beetles, stowed nose out on the crew module in the gap between two tanks (10, 11): each
# its own node, on the middle of its body. (name, bearing, y).
BEETLES = (('john', 2.014, 7.19), ('paul', 2.254, 6.36), ('george', 2.304, 5.92), ('ringo', -2.094, 6.67))
BEETLE = {'r': 0.104, 'long': 0.42, 'at': 1.171}  # body radius and length; its middle off the ship's axis

# ---------------------------------------------------------------------------------------------
# Ground equipment: it stays on the berth when she flies. Yard steel and yard yellow.

CRADLE = {'bearings': TANK_BEARINGS, 'foot': 1.7, 'top': 0.75, 'pad': 0.9, 'saddle': (0.77, 1.15)}  # a column and pad under each elbow tip; the saddle's y and radius
RAILS = {'x': 1.05, 'z': 3.95, 'top': 15.6, 'braces': (4.4, 7.4, 10.4, 13.2, 14.9)}                 # the gantry's two rails; braced to the two aisle-side tanks (on_tank)
CAR = {'x': 0.75, 'z': (2.95, 4.95), 'floor': 0.32, 'high': 2.2}                                    # the lift car the owner walks into: half width, depth, floor, headroom
GATE = {'half': 0.68, 'high': 2.1, 'z': 4.93}                                                       # the gate's two leaves, each 0.68 wide, shut across the car's +z face
SILL = (0.0, 0.32, 4.95)                                                                            # where the owner's feet cross into the car: the floor's edge, exactly here
STEP = {'half': 0.8, 'z': (4.95, 5.3), 'y': 0.16}                                                   # the step plate before the car, striped
HEAD = {'y': (15.6, 15.82), 'half': 1.2, 'lamp': (0.0, 15.89, 3.95)}                                # the head frame across the rails' tops, and its amber lamp
SLEEVE = {'y': 15.11, 'z': (0.76, 2.95), 'r': (0.53, 0.745), 'hatch': 0.755}                        # the quilted boarding sleeve from the flight collar out to its hatch

# ---------------------------------------------------------------------------------------------
# What the page finds by name. Parents first; a node turns or slides about its pivot.

NODES = [
    ('stack', (0, 0, 0), None),                  # the thrust stack: tanks, elbows, strut frame, drive cluster, radiators
    ('crew', CREW_PIVOT, None),                  # the crew spine: module, forward modules, docking ring, flight collar
    ('cradle', (0, 0, 0), None),                 # ground: the three columns, saddles and deck beams
    ('gantry', (0, 0, 0), None),                 # ground: rails, braces, step plate
    ('car', (0.0, 0.32, 3.95), 'gantry'),        # the lift car, its rollers, call box, head frame and lamp (hidden from inside the shaft)
    ('gate_left', (0.34, 0.32, 4.93), 'car'),    # the +x leaf: slides 0.68 toward +x
    ('gate_right', (-0.34, 0.32, 4.93), 'car'),  # the -x leaf: slides 0.68 toward -x
    ('sleeve', (0.0, 15.11, 0.76), 'gantry'),    # the boarding sleeve and its hatch (hidden from inside the decks)
] + [('beetle_' + name, at(bearing, BEETLE['at'], y), 'crew') for name, bearing, y in BEETLES]

PARTS = ['tanks', 'spine', 'drive', 'yard']                             # blender/tanks.py, spine.py, drive.py, yard.py
SHARES = {'tanks': 13000, 'spine': 10000, 'drive': 7500, 'yard': 5500}  # triangles each may spend: 36000 of the 40000
BUDGET = 40000

# She has no landing gear (gear: 'none'): the cradle carries her, so there is no gear-up pose.
FAR = 0.06  # the far version (build.py --far): how many metres it may be off

POSES = {
    'gate-open': {'gate_left': ('x', 0, (0.68, 0, 0)), 'gate_right': ('x', 0, (-0.68, 0, 0))},
    'parting': {'crew': ('z', 0, (0, 4.0, 0))},    # the crew spine drawn 4 m out of the tanks: what was hidden must be closed
    'parted': {'crew': ('z', -90, (0, 13.0, 0))},  # as she spins in orbit (07, 08)
}

# Cameras that match the film's frames (camera, target, field of view), beside the kit's own. The
# film shows her lying along the picture; here she stands, so a frame is the view turned a quarter.
VIEWS = {
    'ref-01-profile': ((0.0, 9.9, 40.0), (0.0, 9.9, 0.0), 30),   # frame 01: two tanks, the spine between, radiators face on
    'ref-10-module': ((5.196, 6.0, -3.0), (0.0, 6.0, 0.0), 38),  # frame 10: the crew module through the gap between two tanks
    'ref-13-nose': ((4.2, 24.0, 6.0), (0.0, 17.2, 0.0), 45),     # frame 13: the docking ring, the dishes, the tanks' flat noses
    'ref-04-drive': ((7.0, 0.6, 9.0), (0.0, 2.6, 0.0), 50),      # frames 01 and 04: elbows converging on the drive, the radiators
    'lift-ride': ((0.0, 9.0, 3.9), (0.25, 9.8, 0.0), 75),        # what the owner sees from the car as it climbs: arm's reach
    'car': ((2.2, 2.3, 8.2), (0.0, 1.6, 4.0), 60),               # on foot before the car's gate
}
