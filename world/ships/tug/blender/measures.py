# The Tug's measures for its Blender hull: metres in the contract's frame (world/ships/contract.md):
# +z the nose, +y up, the hangar deck at y = 0, the ship centred on x = 0, +x the ship's own left
# (port: the tank, the arm and the red lamps; the cab, the deckhouse and the green lamps are at
# -x). Every number is today's, taken from world/ships/tug/plan.js (the source of record) and from
# hull.js, engines.js, grapple.js and boarding.js beside it, so the new hull keeps its bounds
# (world/ships/sizes.json: fore 13.85, aft 11.92, half 7.47, tall 10.73), its stance, and every
# point the page relies on. The Tug is an original design: its identity is today's hull, made real.
#
# The rooms inside (cab, mess, bunks, engine room) are built by the page in these same coordinates
# and are seen through the hull's real openings, so the windows, the cab door and the stairwell
# stay open and nothing here may stand inside ROOMS or over the way aboard (CLEAR).
import math

DECK = 5.0         # plan.js LEVEL.deck: the deck's top, the aft working deck
UPPER = 5.4        # LEVEL.upper: the catwalk, the cab's and the deckhouse's floor
BELLY = 2.0        # LEVEL.belly: the hull's underside
HALF = 5.0         # HULL.half: the side shell, either side
SKIRT = 5.25       # HULL.skirt: the rub rails' outer face, the widest of the hull box
BOW = 11.6         # HULL.bow: the upright bow face, from the deck down to KNEE
KNEE = 3.3         # HULL.knee: under it the forefoot rakes back
FOREFOOT = 10.6    # HULL.forefoot: where the raked forefoot meets the belly
CHAMFER = 1.2      # HULL.chamfer: the bow's corners cut back this far, in plan (45 degrees)
FENDER = 12.1      # HULL.fender: the fender belt's front, round the bow
STERN = -10.0      # HULL.stern: the stern face
BELT = (4.2, 5.0)  # the fender belt's bottom and top; its yellow band lies on top, 0.09 thick
RUB = 4.3          # the rub rails' foot along the sides (they run up to the deck)
WEB_PITCH = 1.8    # the web frames proud of the side plating: every 1.8 m from STERN + 0.9
SHELL = 0.3        # no hull solid reaches further in than this from the box's outer faces

CAB = {'x0': -5.0, 'x1': -2.0, 'z0': 7.0, 'z1': 10.8, 'wall': 0.15}   # plan.js CAB: the glazed cab on the starboard bow
CAB_ROOF = (8.3, 8.75)                                                # the roof's top at z0 and at z1: it rises to the windscreen; 0.1 thick
CAB_SILL = 6.35                                                       # the window sill all round
CAB_HEAD = 8.45                                                       # the windscreen's head, leaning 0.15 out past its sill
CAB_CHIN = 11.2                                                       # the raked lower front: z at the floor (UPPER), rising back to z1 at the sill
HOUSE = {'x0': -5.0, 'x1': -2.0, 'z0': -3.2, 'z1': 7.0, 'roof': 7.8}  # DECKHOUSE: the mess and the bunk room behind the cab
WALL = 0.12                                                           # the most a wall of the cab or the deckhouse may be thick: the rooms' own linings start at 0.15

# The openings, each a real hole through its wall. Corners are plan.js WINDOWS, as (lo, hi) boxes.
WINDOWS = {
    'front': [((x0, CAB_SILL), (x1, CAB_HEAD)) for x0, x1 in ((-4.85, -4.03), (-3.97, -3.03), (-2.97, -2.15))],  # three panes, (x, y); sill at z 10.8, head at z 10.95
    'chin': ((-4.8, 5.6, 11.15), (-4.05, 6.2, 10.86)),                                                           # the raked lower pane on the starboard side of the chin
    'inboard': [((8.55, CAB_SILL), (9.5, 8.1)), ((9.6, CAB_SILL), (10.55, 8.1))],                                # (z, y) in the wall x = -2.0, toward the catwalk
    'outboard': [((7.4, CAB_SILL), (8.9, 8.1)), ((9.0, CAB_SILL), (10.55, 8.1))],                                # (z, y) in the wall x = -5.0, over the TG-16 CAB-1 lettering
    'aft': ((-4.8, 7.92), (-2.2, 8.2)),                                                                          # (x, y) in the wall z = 7.0, a strip over the deckhouse roof
    'roof': ((-3.0, 9.2), (-2.25, 10.6)),                                                                        # (x, z) in the cab roof, on its inboard half
    'mess': ((6.6, 4.75), 0.32),                                                                                 # a round window, (y, z) and radius, in the wall x = -5.0
    'bunks': [((6.77, 0.3), 0.22), ((6.77, 1.6), 0.22)],                                                         # two square ones, (y, z) and half side, in the wall x = -5.0
}
DOOR = {'x': -2.0, 'z0': 7.4, 'z1': 8.3, 'sill': 5.4, 'head': 7.45, 'leaf': 0.09}                                # the cab door's opening in the inboard wall
DOOR_HINGE = (-1.86, 0.0, 7.32)                                                                                  # its upright hinge line, on its aft edge; it swings 172 degrees out and round aft
HATCH = {'x0': -3.35, 'x1': -2.35, 'z0': -3.9, 'z1': -3.2}                                                       # the companionway's hatch in the aft deck: a coaming and a lid stood open

# Nothing of the hull may stand inside these: the rooms the page builds, (lo, hi) corners.
ROOMS = [
    ((-4.85, 5.4, 7.0), (-2.15, 8.15, 10.65)),  # the cab
    ((-4.85, 5.4, -3.05), (-2.15, 7.65, 7.0)),  # the mess and the bunk room
    ((-4.65, 2.5, -9.85), (4.65, 4.75, -3.2)),  # the engine room and the thrust bay under the aft deck
]

STAIR = {'x0': -1.3, 'x1': -0.2, 'foot': 13.5, 'head': 9.0, 'rise': 0.3, 'going': 0.25, 'risers': 18, 'drop': 2.0}  # plan.js STAIR: climbs aft from the hangar deck to the catwalk
STAIR_FOLD = (-0.75, 2.1, 11.83)                                                                                    # the lowest flight (below y 2.0) folds up into the bow about here
SLOT = {'x0': -1.42, 'x1': -0.08, 'z0': 9.0, 'z1': 12.1}                                                            # the stairwell: a slot through the bow and the deck, open to the sky
CATWALK = {'x0': -2.0, 'x1': -0.2, 'z0': -3.2, 'z1': 9.0, 'y': 5.4}                                                 # the grated walkway between the house and the tank
LANDING = {'x0': -0.2, 'x1': 0.28, 'z0': 7.2, 'z1': 9.0}                                                            # the catwalk widened to port at the cab door
CLEAR = 7.3                                                                                                         # nothing stands over the catwalk and the landing below this height

def soffit(z):  # the stair's underside at z: inside SLOT the hull is cut away above this line
    return (STAIR['foot'] - z) * STAIR['rise'] / STAIR['going'] - 0.5

TANK = {'x': 2.7, 'y': 7.6, 'r': 2.2, 'z0': -6.0, 'z1': 3.6, 'dome': 0.8, 'saddles': (-4.6, -1.2, 2.2)}  # plan.js TANK: the furnace tank along the port side
FORGE = {'at': (2.7, 7.3, 4.4), 'r': 0.62, 'lip': 5.0}                                                   # the furnace mouth on the forward dome: its centre, bore and the collar's lip (z)
BILLET = (0.34, 1.4)                                                                                     # the hot billet: square side and length

ARM_BASE = (3.0, 5.0, 7.6)                                               # plan.js ARM.base: the turret's foot on the deck; it slews about the upright here
ARM_TURRET = (1.0, 1.3)                                                  # the turret drum's radius and height
ARM_SHOULDER = (3.0, 6.6, 7.6)                                           # the boom's pin, across the ship (the x axis)
ARM_BOOM = 3.6                                                           # shoulder pin to elbow pin
ARM_FOREARM = 3.8                                                        # elbow pin to wrist pin
ARM_WRIST = 0.7                                                          # wrist pin to the end effector's face
ARM_TONGS = 1.1                                                          # the tongs' length past that
ARM_ELBOW = (3.0, 6.6, 7.6 + ARM_BOOM)                                   # THE ARM IS MODELLED STRAIGHT (every joint at 0): along +z from the shoulder
ARM_WRIST_AT = (3.0, 6.6, 7.6 + ARM_BOOM + ARM_FOREARM)                  # the wrist's pin with the arm straight
JAW_Z = ARM_WRIST_AT[2] + ARM_WRIST + 0.32                               # the jaws' upright hinges with the arm straight; each jaw 0.78 long toward +z
JAW_X = 0.22                                                             # either side of the arm's middle
BILLET_AT = (3.0, 6.6, ARM_WRIST_AT[2] + ARM_WRIST + 0.85)               # the billet's middle in the jaws with the arm straight; its length lies along y
STOW = {'lift': 0.96, 'bend': 1.69, 'pitch': 0.84}                       # ARM.poses.stow, radians: how it stands on the berth (POSES 'stow')
ARM_REST = (3.0, 5.5, 12.4)                                              # the claw rest on the port bow: where the stowed tongs set the billet
RAM_LIFT = ((3.0, 5.95, 8.5), (3.0, 6.18, 9.0), 1.2, 1.25, 0.11, 0.33)   # barrel foot, rod eye (arm straight), barrel and rod lengths, radius, twin half spacing in x
RAM_ELBOW = ((3.0, 7.02, 9.6), (3.0, 7.02, 11.0), 1.3, 1.35, 0.10, 0.0)  # the same for the forearm's one ram
FIXTURE = (3.42, 0.0, 13.15)                                             # hangar equipment: the grapple fixture's post on the hangar deck, its face at y 4.93

WINCH = {'x0': -4.4, 'x1': -1.2, 'z0': -6.1, 'z1': -4.5, 'axis': (-2.8, 6.0, -5.3), 'drum': 0.55, 'flange': 0.85}  # plan.js WINCH: drum athwartships on the aft deck
FAIRLEAD = ((-2.8, 5.0, -9.6), (0.6, 0.3))                                                                         # the roller fairlead on the stern: centre and half size
BOLLARDS = ((-4.3, -8.4), (4.3, -8.4), (-4.3, -3.9))                                                               # (x, z) on the deck

BELLS = ((-3.0, 3.5, -10.0), (0.0, 3.5, -10.0), (3.0, 3.5, -10.0))                      # plan.js BELLS: each main engine's centre on the thrust frame's face
BELL_R = 0.9                                                                            # a bell's exit radius
BELL_LONG = 1.9                                                                         # thrust frame face to the bell's lip (z -11.9: the hull's aft bound)
POWERHEAD = (0.5, 0.55)                                                                 # the powerhead aft of the face: length and radius; the throat is at its end
THRUST_FRAME = (2.4, 4.6, 4.25)                                                         # the frame on the stern face: bottom beam, top beam (y), half span (x)
PODS = ((4.25, 5.65, -9.0), (-4.25, 5.65, -9.0))                                        # the manoeuvring pods on the stern corners: the front of each; 2.2 long toward -z, r 0.5
QUADS = ((5.15, 4.5, 10.2), (-5.15, 4.5, 10.2), (5.15, 4.5, -9.4), (-5.15, 4.5, -9.4))  # the thruster quads on the side shell
LIFT = ((2.4, -0.6), (-2.4, -0.6))                                                      # the two ducted lift thrusters under the belly, (x, z)
LIFT_R = 1.0                                                                            # a duct's bore
DUCT = (1.0, 1.6, 0.1)                                                                  # a duct's bottom, top (y) and wall
ROTOR_Y = 1.22                                                                          # the rotors turn about the upright here

LEG_HARD = ((4.95, 3.3, 7.6), (-4.95, 3.3, 7.6), (4.95, 3.3, -6.6), (-4.95, 3.3, -6.6))  # plan.js LEGS: each leg's hard point on the side shell
LEG_FOOT = ((6.8, 0.0, 9.2), (-6.8, 0.0, 9.2), (6.8, 0.0, -8.2), (-6.8, 0.0, -8.2))      # the middle of each dish foot on the hangar deck
PAD = 0.7                                                                                # a dish foot's radius: the ship's half width is 6.8 + 0.7
ANKLE_Y = 0.44                                                                           # the strut meets the foot's ball here
WELL = 2.0                                                                               # each leg's well mouth on the side plating: a 2 m square about (y 3.08, the hard point's z)

NAV = ((4.55, 5.62, 10.5), (-5.1, 6.0, 10.55), (5.08, 4.05, -10.06), (-5.08, 4.05, -10.06), (0.0, 6.16, -9.86))  # hull.js NAV: red, green, red, green, white
BOW_LAMPS = ((4.4, 3.52, 11.0), (-4.4, 3.52, 11.0))                                                              # a lamp pair on each bow chamfer, under the TG-16 plate (y 3.94)
MAST = (-3.5, 7.55, 10.5)                                                                                        # the lamp mast on the cab roof: x, z, and the beacon's top
STACKS = ((-4.1, -2.15), (-3.0, -2.15))                                                                          # the two raked stacks on the deckhouse roof, (x, z) at their feet; tops at y 9.55, z -2.75
NAME = (0.6, 2.6, 3.4, 1.7)                                                                                      # the TG-16 name on each black side: its middle z, half length, middle y, height: kept flat and clean

PAINTS = {                                             # name: ((r, g, b) linear, roughness, metalness); the page paints each name with the ship's own material
    'hull': ((0.456, 0.497, 0.552), 0.7, 0.1),         # #B4BBC4 kit.js PAINT.hull: the cab's and the deckhouse's light grey walls and roofs
    'seam': ((0.150, 0.162, 0.181), 0.75, 0.1),        # #6c7076 hairline seams on the light grey, 0.6 of hull
    'plate': ((0.246, 0.279, 0.328), 0.72, 0.12),      # #88909B PAINT.plate: grey structure, pipes, fittings, a second tone of wall panel
    'dark': ((0.030, 0.036, 0.045), 0.72, 0.12),       # #30353C PAINT.dark: saddles, housings, frames of machinery, running gear
    'trim': ((0.023, 0.028, 0.036), 0.6, 0.2),         # #2A2F35 PAL.trim: window frames, mullions, the thrust frame
    'side': ((0.025, 0.030, 0.037), 0.75, 0.15),       # #2C3036 the hull box's black side plating (hull.js sidePaint's ground)
    'side_seam': ((0.012, 0.014, 0.017), 0.8, 0.1),    # #1C1F23 its strake and butt seams, a little darker than the plating
    'rib': ((0.068, 0.080, 0.098), 0.7, 0.2),          # #4A5058 the web frames proud of the side plating
    'deck': ((0.036, 0.041, 0.051), 0.88, 0.1),        # #353940 the deck's dark plate (deckPaint's ground)
    'belly': ((0.254, 0.061, 0.030), 0.9, 0),          # #8A4630 the rust-red belly (bellyPaint's ground)
    'rust': ((0.195, 0.068, 0.027), 0.95, 0),          # #7A4A2E PAL.rust: the chine, belly ribs, the rims of the dish feet
    'rubber': ((0.009, 0.010, 0.012), 0.95, 0),        # #17191C PAL.fender: the fender belt, the tyres, the rub rails, door seals
    'yellow': ((0.807, 0.445, 0.012), 0.6, 0.1),       # #E8B21C PAL.yellow: rails, stair stringers, the fender's top band, coamings, the arm
    'accent': ((1.000, 0.254, 0.042), 0.6, 0.1),       # #FF8A3A ACCENT: the furnace tank's shell and domes (a bay may recolour it)
    'accent_seam': ((0.319, 0.087, 0.017), 0.7, 0.1),  # #995323 the tank's weld seams, 0.6 of accent
    'joint': ((0.042, 0.051, 0.065), 0.6, 0.3),        # #3A4048 the arm's joint blocks, pins and lugs; the turret's slewing ring
    'legpaint': ((0.270, 0.301, 0.342), 0.6, 0.25),    # #8E959E the legs' painted struts and braces
    'chrome': ((0.584, 0.617, 0.658), 0.25, 0.75),     # #C9CED4 bright bare metal: oleo pistons, ram rods, drain plugs
    'steel': ((0.262, 0.292, 0.332), 0.5, 0.6),        # #8C939C bare worked steel: the tongs' jaws, the door leaf, winch wire, bolts
    'heat': ((0.102, 0.068, 0.156), 0.45, 0.6),        # #5A4A6E PAL.heat: heat-blued steel, the bells, the stacks, the furnace mouth's collar
    'soot': ((0.012, 0.010, 0.009), 1, 0),             # #1D1A18 PAL.soot: stack tops, the bells' lips, the flange round the furnace mouth
    'inside': ((0.008, 0.007, 0.005), 0.9, 0),         # #161310 the dark inside of a bell, a duct or a recess (never pure black)
    'grate': ((0.068, 0.078, 0.093), 0.8, 0.3),        # #4A4F56 PAL.grate: the open grating of treads and catwalk
    'chequer': ((0.202, 0.220, 0.250), 0.7, 0.3),      # #7C8189 PAL.chequer: chequer plate landings and walk panels
    'red': ((0.578, 0.021, 0.013), 0.6, 0.1),          # #C8281E PAL.red: the fire box, the winch brake band, handwheels
    'ring': ((0.761, 0.084, 0.013), 0.6, 0),           # #E2521E the life ring
    'lamp_amber': ((1.000, 0.468, 0.020), 0.3, 0),     # #FFB627 PAL.amber: the cab floods, the beacon, the end effector's rim lamps
    'lamp_cool': ((0.807, 0.871, 1.000), 0.3, 0),      # #E8F0FF PAL.cool: work floods, the stair-head lamp, the forearm lamps
    'lamp_warm': ((1.000, 0.880, 0.672), 0.3, 0),      # #FFF1D6 the bow corner lamp pairs and the white stern lamp
    'lamp_red': ((1.000, 0.070, 0.048), 0.3, 0),       # #FF4B3E PAL.lampRed: the port (+x) navigation lamps
    'lamp_green': ((0.084, 1.000, 0.254), 0.3, 0),     # #52FF8A PAL.lampGreen: the starboard (-x) navigation lamps
    'lit_forge': ((1.000, 0.323, 0.027), 0.4, 0),      # #FF9A2E PAL.forge: the billet and the furnace's glowing back, the ship's one hot colour
}

NODES = [                                                    # (name, pivot, parent): parents first
    ('body', (0, 0, 0), None),                               # everything fixed
    ('leg_fl', LEG_HARD[0], 'body'),                         # each landing leg alone, on its hard point (hullglb legs())
    ('leg_fr', LEG_HARD[1], 'body'),
    ('leg_rl', LEG_HARD[2], 'body'),
    ('leg_rr', LEG_HARD[3], 'body'),
    ('stair_foot', STAIR_FOLD, 'body'),                      # the stair's lowest flight, which folds up as the ship lifts (a leg group today)
    ('door', DOOR_HINGE, 'body'),                            # the cab door's leaf: turns about y
    ('rotor_l', (LIFT[0][0], ROTOR_Y, LIFT[0][1]), 'body'),  # the lift thrusters' rotors: spin about y
    ('rotor_r', (LIFT[1][0], ROTOR_Y, LIFT[1][1]), 'body'),
    ('arm_yaw', ARM_BASE, 'body'),                           # the turret: turns about y
    ('arm_boom', ARM_SHOULDER, 'arm_yaw'),                   # the boom: turns about x (rotation.x = -lift)
    ('arm_forearm', ARM_ELBOW, 'arm_boom'),                  # the forearm: turns about x (rotation.x = bend)
    ('arm_wrist', ARM_WRIST_AT, 'arm_forearm'),              # the wrist, the end effector: turns about x (rotation.x = pitch)
    ('jaw_l', (3.0 + JAW_X, 6.6, JAW_Z), 'arm_wrist'),       # each jaw: turns about y, 0.5 rad open
    ('jaw_r', (3.0 - JAW_X, 6.6, JAW_Z), 'arm_wrist'),
    ('billet', BILLET_AT, 'arm_wrist'),                      # the hot billet in the jaws; the page hides it and shows a copy on the rest
    ('ram_lift_barrel', RAM_LIFT[0], 'arm_yaw'),             # the rams: each piece built along +y from its pivot; the page re-aims them every frame
    ('ram_lift_rod', RAM_LIFT[1], 'arm_yaw'),
    ('ram_elbow_barrel', RAM_ELBOW[0], 'arm_boom'),
    ('ram_elbow_rod', RAM_ELBOW[1], 'arm_boom'),
    ('fixture', FIXTURE, 'body'),                            # ground equipment: stays on the berth (hullglb grounded())
]

PARTS = ['hull', 'house', 'works', 'gear']                           # blender/hull.py, house.py, works.py, gear.py
SHARES = {'hull': 8500, 'house': 8800, 'works': 9700, 'gear': 9000}  # triangles each may spend: 36000 of BUDGET, the rest is headroom
BUDGET = 40000

_STOW = {           # the arm as it stands on the berth; the rams aimed as grapple.js apply() aims them
    'arm_boom': ('x', -55.0),
    'arm_forearm': ('x', 96.83),
    'arm_wrist': ('x', 48.13),
    'ram_lift_barrel': ('x', 9.0),
    'ram_lift_rod': ('x', 189.0, (0.0, 1.326, -0.253)),
    'ram_elbow_barrel': ('x', 97.56),
    'ram_elbow_rod': ('x', 277.56, (0.0, -0.271, 0.641)),
}
FAR = 0.06  # the far version (build.py --far): how many metres it may be off

POSES = {           # previews only: {pose: {node: (axis, degrees[, slide])}}; the .glb is written with every joint at 0
    'stow': _STOW,  # EVERY preview of the whole ship wants --pose stow
    'gear-up': {**_STOW, 'leg_fl': ('z', 75), 'leg_rl': ('z', 75), 'leg_fr': ('z', -75), 'leg_rr': ('z', -75), 'stair_foot': ('x', -100)},
    'door-open': {**_STOW, 'door': ('y', 172)},
    'reach': {'arm_boom': ('x', -24.0), 'arm_forearm': ('x', 60.0), 'arm_wrist': ('x', 36.0), 'jaw_l': ('y', 28.6), 'jaw_r': ('y', -28.6)},
}

VIEWS = {                                                 # {name: (camera, target, fov degrees)}; the shot rig's looks.json has the same six
    'bow': ((0.0, 2.3, 20.1), (0.0, 5.25, 1.0), 62),      # head-on on foot: frames 02 and 13 (stair, grille, chevrons, fender)
    'cab': ((-9.5, 2.3, 16.0), (-3.5, 7.0, 9.5), 45),     # the cab's corner from below: frame 20
    'stern': ((9.0, 2.6, -17.0), (0.0, 3.8, -10.5), 45),  # the three bells from the port quarter: frame 17
    'arm': ((9.5, 6.5, 15.5), (3.0, 7.0, 10.0), 45),      # the arm, the tongs and the billet: frames 38 and 35
    'leg': ((10.5, 0.8, 11.5), (5.8, 1.8, 8.4), 50),      # a leg from the deck: frames 15 and 16
    'high': ((15.3, 20.6, 16.3), (0.0, 5.25, 1.0), 62),   # from high on the port bow: frames 05 and 08
}
