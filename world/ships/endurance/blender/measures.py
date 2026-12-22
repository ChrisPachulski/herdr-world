# The Endurance's measures for its Blender hull: metres in the ship's own frame (contract.md):
# +z the nose (toward the aisle), +y up, the deck at y = 0, the ship centred on x = 0. Every number
# is today's (world/ships/endurance/plan.js and hull.js), so the new hull keeps its bounds
# (sizes.json), its stance on the cradle and every point the page relies on. Every part builds to
# these, so the parts meet. Modelled on the Endurance (Interstellar).
#
# The ship is a wheel standing on its edge across the berth, facing the aisle: twelve box modules
# round a hub, the hub's middle HUB over the deck, the ring's mid-plane z = HUB[2]. Module k sits
# k * 30 degrees round from the bottom of the wheel toward +x. The whole wheel (ring, hub, docked
# craft) turns about the hub's axis in orbit; on the berth a cradle holds it, and a gantry stair
# behind it leads to the hatch in the top of the Ranger docked across the hub's aft face.
import math

TAU = math.tau

###############
# Bounds (world/ships/sizes.json: these must not change)
###############

BOUNDS = {'x': (-9.7, 9.7), 'y': (0.0, 19.7), 'z': (-12.07, 6.84)}   # the gantry's foot is the aft end, the fore craft's crown the fore end

###############
# The wheel
###############

HUB = (0.0, 10.0, 4.0)                                      # the middle of the hub; the ring's mid-plane is z = 4
AXIS = (0.0, 10.0, 0.0)                                     # the point the page's spin group stands on (the same axis)
RING = {
    'ro': 9.6,                                              # a module's outer end, from the hub's axis
    'ri': 5.6,                                              # its inner end
    'wide': 2.6,                                            # a striped module along the ring
    'deep': 2.0,                                            # and fore and aft
    'plain_wide': 2.8,                                      # the four plain (engine) modules, a little fatter
    'plain_deep': 2.3,
    'joint': 6.76,                                          # the radius the joints run round, and the line a module cants about
    'joint_r': 0.42,                                        # a joint's own radius (its boss is 1.05 of this)
    'chamfer': 0.55,                                        # the slope cut off the fore and aft edges of each outer end (frame 11)
    'heel': (0.16, 0.10),                                   # the small bevel at the inner end: out from it, in from each side
}
ROLES = ['habitat', 'engine', 'pod', 'habitat', 'pod', 'engine', 'command', 'engine', 'pod', 'cryolab', 'pod', 'engine']
PLAIN = [k for k in range(12) if ROLES[k] == 'engine']      # 1, 5, 7, 11: plain white fore faces, nozzles aft
CANT = [0, 3, -2, 0, 4, -2, 0, 2.5, -4, 0, 2, -2.5]         # degrees each module leans fore or aft about its joint line (frame 01)
WALKED = [0, 1, 11]                                         # the modules the rooms are in: hidden from inside them
GLAZED = {3: 1, 9: -1}                                      # module: the side (+1 toward k + 1, -1 toward k - 1) whose windows are real glass
FLAGGED = [3, 9]                                            # the modules whose side bands carry the flag
CARDINAL = [0, 3, 6, 9]                                     # these carry the outboard inspection plate, 0.10 proud: the hull's furthest reach
AIRLOCKS = [1, 4, 7, 10]                                    # the joints with an airlock stub standing outward


def module_size(k):
    """(wide along the ring, deep fore and aft) of module k."""
    plain = k in PLAIN
    return (RING['plain_wide'] if plain else RING['wide'], RING['plain_deep'] if plain else RING['deep'])


def frame(deg, cant=0.0):
    """The frame at deg degrees round the wheel from its bottom toward +x, leaning cant degrees:
    {'out', 'along', 'z'} unit vectors (radial, along the ring toward k + 1, fore) and at(u, r, w):
    the point u along the ring, r out from the hub's axis, w fore of the ring's plane. hull.js
    frame() to the letter; every module, joint, engine and the spoke is placed by it."""
    t = math.radians(deg)
    out = (math.sin(t), -math.cos(t), 0.0)
    along = (math.cos(t), math.sin(t), 0.0)
    c, s = math.cos(math.radians(cant)), math.sin(math.radians(cant))
    j = RING['joint']

    def at(u, r, w=0.0):
        radial = j + (r - j) * c - w * s
        axial = (r - j) * s + w * c
        return (HUB[0] + out[0] * radial + along[0] * u, HUB[1] + out[1] * radial + along[1] * u, HUB[2] + axial)

    return {'out': (out[0] * c, out[1] * c, s), 'along': along, 'z': (-out[0] * s, -out[1] * s, c), 'at': at}


def module_frame(k):
    return frame(k * 30.0, CANT[k])


def joint_frame(j):
    """Joint j lies between module j and module j + 1, uncanted."""
    return frame((j + 0.5) * 30.0)


def joint_centre(j):
    """How far out from the hub's axis joint j's boss stands (they are not all alike, frame 01)."""
    return RING['joint'] + 0.09 + (j % 4 - 1.5) * 0.045


def joint_long(j):
    """How far fore and aft of the ring's plane joint j's boss reaches."""
    return 1.28 + (j % 3) * 0.062


# A module's faces, for the page's livery (hull.js skinSheet lays them on one sheet per kind):
# fore and aft faces: x out from the inner end 0..(ro - chamfer - ri), y along the ring 0..wide;
#   striped modules carry two strips, x 0.5..3.3, each 0.62 across, centred 0.42 either side of
#   the middle, 11 pairs of panes 0.215 by 0.25 at 0.247 pitch from x 0.58, standing 0.035 proud.
# sides: x out from the inner end, y fore from the aft edge 0..deep; the access band x 0.73..3.15,
#   y 0.2..(deep - SIDE_ACCESS), 0.035 proud, four hinged panels 0.605 apart; the windows above it.
STRIP = {'x': (0.5, 3.3), 'half': 0.31, 'off': 0.42, 'panes': 11, 'pane': (0.215, 0.25), 'pitch': 0.247, 'first': 0.58, 'proud': 0.035}
SIDE_ACCESS = 0.96                                          # the band of the side kept for the windows, from the fore edge
ACCESS = {'x': (0.73, 3.15), 'y0': 0.2, 'panels': 4, 'pitch': 0.605, 'proud': 0.035}
WINDOW_INSET = 0.065                                        # how deep a real window's glass sits in its well


def side_windows(deep):
    """The eight window panes of a module's side as [x out from the inner end, y fore from the aft
    edge] outlines (frame 11: rounded trapezoids along the top, two triangles at the outer end)."""
    high = deep - 0.14
    low = high - 0.41
    return [
        [(3.23, low + 0.02), (3.17, high), (2.96, high - 0.01), (2.95, low + 0.04)],
        [(3.19, low - 0.06), (2.95, low - 0.09), (3.15, low - 0.39), (3.24, low - 0.24)],
        [(2.83, high - 0.02), (2.36, high), (2.44, high - 0.14), (2.8, low + 0.02)],
        [(2.63, low - 0.05), (2.13, high - 0.23), (2.08, low - 0.2), (2.50, low - 0.22)],
        [(1.72, high), (1.28, high - 0.01), (1.25, low + 0.04), (1.68, low + 0.22)],
        [(1.80, low - 0.21), (1.54, high - 0.28), (1.33, low - 0.04), (1.4, low - 0.2)],
        [(1.07, high - 0.10), (0.77, low + 0.08), (1.08, low + 0.06)],
        [(1.10, low - 0.06), (0.83, low - 0.06), (0.83, low - 0.33), (1.10, low - 0.2)],
    ]


###############
# The engines (frame 12): on the aft face of each plain module
###############

ENGINE = {
    'r': RING['ro'] - 1.53,                                 # the block's middle, out from the hub's axis
    'half': (1.09, 1.10, 0.18),                             # the block: along the ring, radially, fore and aft
    'w': -RING['plain_deep'] / 2 - 0.17,                    # the block's middle, aft of the ring's plane (in the module's frame)
    'nozzles': [(-0.51, -0.34), (0.51, -0.34), (0.0, 0.57)],  # (along the ring, out from 'r') of each bell
    'r_exit': 0.50,                                         # a bell's lip
    'r_throat': 0.35,
    'base_w': -RING['plain_deep'] / 2 - 0.35,               # where a bell leaves the block
    'lip_w': -RING['plain_deep'] / 2 - 0.62,                # its lip: the furthest aft the ring reaches
    'flame_w': -RING['plain_deep'] / 2 - 0.68,              # where the page hangs the burn's glow
}


def nozzles():
    """Every main nozzle: (module, lip centre, flame point, axis pointing aft)."""
    found = []
    for k in PLAIN:
        f = module_frame(k)
        aft = tuple(-v for v in f['z'])
        for du, dr in ENGINE['nozzles']:
            found.append((k, f['at'](du, ENGINE['r'] + dr, ENGINE['lip_w']), f['at'](du, ENGINE['r'] + dr, ENGINE['flame_w']), aft))
    return found


###############
# The hub, the spoke and the docked craft
###############

HUBBOX = {'r': 2.2, 'deep': 2.0, 'drum': 1.76}              # the cluster's reach, its depth, the drum inside it
AFT_FACE = HUB[2] - HUBBOX['deep'] / 2                      # z 3: the Ranger docks here
FORE_FACE = HUB[2] + HUBBOX['deep'] / 2                     # z 5: the white craft docks here
RECEIVER = {'panel': (1.54, 1.24), 'r_out': 1.13, 'r_mouth': 0.73, 'r_port': 0.66, 'proud': 0.095, 'blocks': 16, 'block_r': 0.916}
SPOKE = {'module': 0, 'r': 0.5, 'r_thin': 0.36, 'from': 2.02, 'to': 5.63}   # straight down from the hub to module 0
SPOKE_RUNS = [                                              # (from, to, r0, r1, paint) out from the hub's axis (frame 07)
    (2.02, 2.40, 0.58, 0.57, 'charcoal'), (2.40, 2.52, 0.57, 0.50, 'grey'), (2.52, 3.13, 0.50, 0.50, 'white'),
    (3.13, 3.21, 0.50, 0.36, 'grey'), (3.21, 3.41, 0.36, 0.36, 'ribbed'), (3.41, 3.49, 0.36, 0.50, 'grey'),
    (3.49, 4.42, 0.50, 0.50, 'white'), (4.42, 4.50, 0.50, 0.395, 'grey'), (4.50, 4.65, 0.395, 0.395, 'ribbed'),
    (4.65, 4.73, 0.395, 0.535, 'grey'), (4.73, 5.63, 0.535, 0.535, 'white'),
]
SPOKE_LAMPS = [(0.16, 7.28, 4.49), (0.16, 7.28, 3.51)]      # the red lamp at the spoke's head, fore and aft; the page's glow sits at z 4.5
JUNCTION = {'at': (-0.06, 12.05, 4.82), 'r': 0.68, 'long': 0.70,   # the big round port of cells off the fore face (frame 14)
            'arms': [((1, 0, 0), 1.25), ((-1, 0, 0), 1.0), ((0, 1, 0), 0.8)]}
LANDERS = [{'at': (-2.06, 10.0 + s * 2.42, 5.64), 'half': (0.96, 0.68, 0.72), 'side': s} for s in (-1, 1)]   # the faceted pods (08, 09)

# The Ranger (frame 07): dark grey, docked by its belly to the hub's aft face, nose toward +x,
# its top (the window field and the hatch) facing aft. The owner boards by the hatch in its top.
RANGER = {
    'at': (0.4, 10.0, 2.05), 'belly': 2.7, 'top': 1.4, 'thick': 1.3, 'collar': 0.3,
    'tail': -2.55, 'nose': 3.75,                            # x of its stern and of its nose's tip
}
# Its sections: (x, half width at the shoulder, at the chine, at the belly, height of the top over
# the belly, height of the belly's edge). The chine sits 0.23 under the top. hull.js ranger().
RANGER_SECTIONS = [
    (-2.55, 0.99, 1.16, 0.90, 0.73, 0.13), (-1.57, 1.09, 1.34, 1.02, 1.07, 0.11), (-0.64, 1.14, 1.44, 1.06, 1.30, 0.12),
    (0.66, 1.10, 1.35, 0.95, 1.30, 0.16), (1.66, 0.93, 1.13, 0.77, 1.18, 0.22), (3.75, 0.18, 0.30, 0.14, 0.78, 0.56),
]
RANGER_NOSE_PANES = [                                       # the aft Ranger's four cockpit panes, [x, y - 10] on its nose's top
    [(1.76, 0.15), (1.78, 0.44), (2.32, 0.48), (2.49, 0.22)], [(1.75, -0.47), (1.79, -0.15), (2.48, -0.21), (2.42, -0.40)],
    [(2.63, 0.11), (2.54, 0.31), (2.84, 0.30), (2.98, 0.16)], [(2.60, -0.34), (2.63, -0.12), (2.88, -0.09), (2.98, -0.24)],
]
RANGER_JETS = [(-2.52, 10.0 + s * 0.53, 2.25) for s in (-1, 1)]   # its two stern nozzles, r 0.25 to 0.30, facing -x
# The white craft on the fore face (08, 09, 10): the same sections at 0.80 along x, 0.75 across
# and 0.72 in height, on a taller ribbed collar, its top (the field of window cut-outs) facing fore.
FORE_CRAFT = {'belly': 5.75, 'collar': 0.75, 'scale': (0.80, 0.75, 0.72), 'crown_z': 6.84}
COLLAR = {'r_sleeve': 0.68, 'r_skirt': 1.00, 'r_face': 0.59}   # a craft's docking sleeve, its wider skirt, the cell face inside

# The way aboard: the hatch in the Ranger's top, facing aft. The opening is a real hole.
OPENING = {'half': 0.42, 'high': 1.95, 'corner': 0.3, 'foot': 0.08}
SILL = (0.0, 9.025, 1.4)                                    # the middle of the sill, on the Ranger's top
HATCH = {'hinge': (0.48, 9.025, 1.35), 'open': 100.0, 'thick': 0.06, 'grow': 0.05}   # the leaf swings out about y at its +x jamb
BOARDING_PORT = {'y': 1.0725, 'radius': 0.36, 'lip': 0.038, 'depth': 0.028}   # the round port on the leaf's outer face, y over the sill
HULL_SEAT = (2.75, 10.025, 1.817)                           # the pilot's eye in the Ranger's nose, looking +x through the panes

###############
# Ground equipment: left on the berth when she flies
###############

CRADLE = {'post': (2.4, 0.4, 0.85), 'at': (0.0, 0.2, 4.0),  # the block under module 0, the deck up to the rim
          'saddles': [-30, 30]}                             # degrees round: a saddle 1.4 by 0.14 by 1.0 at ro + 0.07, on a 0.4 by 0.8 post
GANTRY = {
    'deck': 9.025,                                          # the platform's top, level with the sill
    'platform': {'x': (-1.0, 1.2), 'z': (-3.2, 1.4)},
    'head': (0.2, -2.9), 'foot': (8.6, -11.6),              # the flight on the deck's plan (x, z)
    'wide': 1.2, 'risers': 34, 'landing': 0.7, 'rail': 1.05,
}

###############
# Nodes, paints, parts
###############

# The page spins 'wheel' about z (hull.js spun()); under it one node for each group the page shows,
# hides or moves apart today (hull.js build(): ring, walked, helm-rim, drifting-module,
# breakup-joints, hub, detached-ranger; boarding.js: the hatch's hinge). The cradle and the gantry
# stay on the berth (stock.js ground()).
NODES = [                                                   # (name, pivot, parent): parents first
    ('body', (0.0, 0.0, 0.0), None),                        # the fixed frame; nothing is modelled on it
    ('wheel', AXIS, 'body'),                                # everything that turns; nothing is modelled on it
    ('ring', AXIS, 'wheel'),                                # modules 5 to 10 and their joints
    ('walked', AXIS, 'wheel'),                              # modules 0, 1, 11 and joints 0, 11: the rooms' own, hidden from inside
    ('helm_rim', AXIS, 'wheel'),                            # modules 2, 3 and joint 2: across the helm's window
    ('drifting', AXIS, 'wheel'),                            # module 4: the one that tears away in the breakup shots
    ('joints_gap', AXIS, 'wheel'),                          # joints 3 and 4, either side of it
    ('hub', AXIS, 'wheel'),                                 # the hub, the spoke, the Landers and the aft Ranger
    ('ranger_fore', (0.0, 10.0, FORE_FACE), 'wheel'),       # the white craft and its sleeve: detaches fore along z
    ('hatch', HATCH['hinge'], 'wheel'),                     # the Ranger's hatch leaf, swinging about y
    ('cradle', (0.0, 0.0, HUB[2]), 'body'),                 # ground equipment
    ('gantry', (0.0, 0.0, 0.0), 'body'),                    # ground equipment
]
MODULE_NODE = ['drifting' if k == 4 else 'walked' if k in WALKED else 'helm_rim' if 2 <= k <= 4 else 'ring' for k in range(12)]
JOINT_NODE = ['joints_gap' if j in (3, 4) else 'walked' if j in WALKED and (j + 1) % 12 in WALKED else 'helm_rim' if 2 <= j <= 4 else 'ring' for j in range(12)]


def rgb(code, k=1.0):
    """A paint's colour from the page's hex, as Blender wants it (linear), times k."""
    def one(i):
        v = int(code[i:i + 2], 16) / 255.0
        return round((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) * k, 4)
    return (one(1), one(3), one(5))


PAINTS = {                                                  # name: ((r, g, b), roughness, metalness); the page paints each by name (hull.js materials())
    'skin': (rgb('#DAD3C4'), 0.67, 0.05),                   # the modules' warm off-white, finely ribbed (the page lays the ribbing)
    'seam': (rgb('#DAD3C4', 0.6), 0.7, 0.05),               # a hairline seam in it
    'skin2': (rgb('#BEBDB5'), 0.67, 0.05),                  # an odd panel, the plain modules' hatch outline
    'strip': (rgb('#717B80'), 0.6, 0.1),                    # the frame of the double strip (01)
    'pane': (rgb('#AAB6B8'), 0.5, 0.15),                    # its grey panels, and the smooth access panels
    'glass': (rgb('#0C1216'), 0.2, 0.0),                    # a window's dark glass
    'lit_window': (rgb('#37769D'), 0.3, 0.0),               # the blue light inside a window (11)
    'glass_module': (rgb('#7595A1'), 0.27, 0.38),           # the real glazing of modules 3 and 9
    'flag': (rgb('#B9BCC4'), 0.7, 0.0),                     # the flag's patch; the page lays its picture
    'white': (rgb('#E5E1D6'), 0.6, 0.05),                   # joints, spoke, arms: plated white
    'grey': (rgb('#A2A7AA'), 0.55, 0.15),                   # collars, caps, couplings
    'dark': (rgb('#343D44'), 0.7, 0.2),                     # recesses, ports' insides
    'charcoal': (rgb('#505A61'), 0.72, 0.2),                # the hub's plated charcoal, the engine blocks
    'seam_dark': (rgb('#505A61', 0.6), 0.75, 0.2),          # a seam in it
    'scales': (rgb('#858D91'), 0.67, 0.15),                 # the dimpled scale plating round the docking rings (15)
    'pod': (rgb('#75848C'), 0.62, 0.15),                    # the Landers' mid grey
    'chine': (rgb('#647581'), 0.54, 0.27),                  # edges, bells' outsides, the Ranger's chine
    'ribbed': (rgb('#55595E'), 0.55, 0.3),                  # the spoke's thin dark ribbed necks
    'fitting': (rgb('#C9CCCB'), 0.6, 0.1),                  # the round cell faces of joints and ports (06, 07, 14)
    'ranger_body': (rgb('#454E55'), 0.65, 0.1),             # the Ranger's flanks and belly
    'ranger_top': (rgb('#C6C3B9'), 0.65, 0.08),             # its raised cabin and the white craft's crown
    'stern': (rgb('#A8B1B4'), 0.63, 0.16),                  # the corrugated stern band
    'collar': (rgb('#CBD0D1'), 0.62, 0.2),                  # the ribbed docking sleeves (15, 16)
    'gasket': (rgb('#242E36'), 0.76, 0.0),                  # rubber: the hatch's jamb, window gaskets
    'reveal': (rgb('#566773'), 0.56, 0.28),                 # a window well's sides
    'glass_ranger': (rgb('#748A99'), 0.27, 0.38),           # the craft's panes
    'lit_glass': (rgb('#81D5E7'), 0.27, 0.0),               # the few panes lit cyan from inside
    'nozzle': (rgb('#1E1F24'), 0.6, 0.0),                   # a main bell's throat disc: the page burns it white-violet
    'bell': (rgb('#252831'), 0.6, 0.0),                     # a main bell's inside: burns with it
    'ranger_nozzle': (rgb('#16171B'), 0.6, 0.0),            # the Ranger's cold stern nozzles
    'lamp_red': (rgb('#FF3B30'), 0.3, 0.0),                 # the spoke's red lamp (07)
    'leaf': (rgb('#3E4247'), 0.55, 0.25),                   # the hatch leaf
    'ring_metal': (rgb('#8C959A'), 0.45, 0.45),             # the leaf's docking ring, bolts, hinges
    'gantry': (rgb('#8C9196'), 0.7, 0.3),                   # the gantry's frame
    'tread': (rgb('#5E6368'), 0.85, 0.2),                   # its treads and platform
    'cradle': (rgb('#2E3135'), 0.6, 0.05),                  # the cradle (the ship's own dark)
}

PARTS = ['ring', 'joints', 'hub', 'craft']                  # blender/ring.py, joints.py, hub.py, craft.py
BUDGET = 40000                                              # triangles for the whole hull; the check fails at 45000
SHARES = {'ring': 12600, 'joints': 8800, 'hub': 7200, 'craft': 7400}   # 36000 in all; the rest is headroom
assert sum(SHARES.values()) <= 36000

FAR = 0.06  # the far version (build.py --far): how many metres it may be off

POSES = {                                                   # {pose: {node: (axis, degrees[, (dx, dy, dz) slide])}}; no landing gear: she never lands
    'hatch-open': {'hatch': ('y', -HATCH['open'])},
    'spun': {'wheel': ('z', 40.0)},
    'detached': {'ranger_fore': ('z', 0.0, (0.0, 0.0, 3.0))},
    'breakup': {'drifting': ('z', 6.0, (2.2, 1.4, 0.6))},
}
VIEWS = {                                                   # {name: (camera, target, fov degrees)}, each matching a reference frame
    'ref01-face': ((5.0, 12.0, 44.0), HUB, 28.0),                        # 01: the whole wheel face-on, the spoke down
    'ref06-joint': ((-4.5, 1.6, 9.5), (-1.2, 4.6, 4.0), 50.0),           # 06: under the ring, a joint between two modules, the spoke above
    'ref08-hub': ((-6.0, 13.0, 13.0), (0.0, 10.0, 5.0), 40.0),           # 08: the hub, the white craft across it, the pods
    'ref09-craft': ((1.0, 10.0, 16.0), (0.5, 10.0, 5.6), 35.0),          # 09, 10: the white craft's crown and its window field
    'ref11-module': ((7.6, 14.2, 10.5), (7.6, 11.3, 4.0), 36.0),         # 11: module 3's glazed side: windows, access band, flag
    'ref12-engines': ((-7.5, 1.2, -3.5), (-4.0, 3.0, 2.2), 45.0),        # 12: module 11's three bells from below and behind
    'gantry-hatch': ((-0.6, 10.6, -2.6), (0.3, 10.0, 1.4), 60.0),        # the Ranger's top and hatch as the owner meets them
}
