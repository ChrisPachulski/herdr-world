# The Iron Giant's measures for his hull as Blender builds it (world/ships/blender/README.md).
# Metres at his true size, in the contract's frame: +z his front, +y up, +x his own left, his
# soles on the deck at y = 0, standing at rest with his arms hanging. Every figure is today's, from
# plan.js beside this folder (which reads the studio's elevation and the film's frames), so the new
# hull keeps his height, his stance and every point the page stands the owner on. He is a puppet:
# pose.js turns his joints, so every joint is a node on its true pivot (skeleton.js), and each
# part builds its steel on the node of the joint it turns with. The scrap heap on his left stays
# drawn by scrap.js; nothing of it is in the model.
import math

TALL = 15.24                   # deck to the tip of the crest's fin
HIP = 8.15                     # the hip axle
WAIST = 1.0                    # the waist joint over it: 9.15
ARM = (3.0, 3.5)               # a shoulder joint: out from the middle, up from the waist joint: 12.65
NECK = 4.05                    # the neck joint over the waist joint, at the collar's rim: 13.20
HEAD = (0.81, 0.2)             # the head joint (the jaw's hinge) over the neck joint, and forward: 14.01
SIZE = 1.16                    # the head's own figures are scaled by this
LEGS_X = 1.6                   # a hip joint, out from the middle
ANKLE = 1.22                   # an ankle hub over the deck
THIGH = 2.95                   # hip to knee: the knee at 5.20
SHIN = HIP - THIGH - ANKLE     # knee to ankle: 3.98
UPPER = 2.67                   # shoulder to elbow: 9.98
FORE = 2.74                    # elbow to wrist: 7.24
SIDES = (('r', -1), ('l', 1))  # his right is -x, his left +x

# ---- the joints, standing at rest ----
PELVIS_AT = (0.0, HIP, 0.0)
WAIST_AT = (0.0, HIP + WAIST, 0.0)
NECK_AT = (0.0, HIP + WAIST + NECK, 0.0)
HEAD_AT = (0.0, HIP + WAIST + NECK + HEAD[0], HEAD[1])
HEAD_Y = HEAD_AT[1]


def shoulder_at(side):
    return (side * ARM[0], HIP + WAIST + ARM[1], 0.0)


def elbow_at(side):
    return (side * ARM[0], HIP + WAIST + ARM[1] - UPPER, 0.0)


def wrist_at(side):
    return (side * ARM[0], HIP + WAIST + ARM[1] - UPPER - FORE, 0.0)


def hip_at(side):
    return (side * LEGS_X, HIP, 0.0)


def knee_at(side):
    return (side * LEGS_X, HIP - THIGH, 0.0)


def ankle_at(side):
    return (side * LEGS_X, ANKLE, 0.0)


# ---- the hand (limbs.js hand, digit, fingertip) ----
# A hand hangs along -y from its wrist, its palm toward his middle (toward +x * p, p = -side) and
# its thumb on the +z edge. The owner walks up the right hand's fingers into its palm as it lies
# open on the deck, so the palm's face is one flat plane and each finger's palm side is a plain
# round bar of its radius, nothing standing proud of it.
KNUCKLES = 0.95                                                                            # wrist to the knuckle line
FINGERS = ((0.37, 0.33, 0.45, 0.16), (0.0, 0.35, 0.47, 0.165), (-0.37, 0.33, 0.43, 0.16))  # each: z across the knuckles, first joint's length, last joint's (two segments), radius
THUMB = (0.3, 0.32, 0.16)                                                                  # its two joints' lengths and its radius
PALM = {'thick': 0.4, 'long': 0.95, 'wide': 1.15, 'back': 0.04}                            # across its face, wrist to knuckles, side to side; the back plate
FINGER_X = 0.03                                                                            # a finger's axis, toward the palm side of the wrist's axis
THUMB_OFF = (0.12, -0.32, 0.52)                                                            # the thumb's base from the wrist: (toward the palm, down, toward +z)
WRIST_R = 0.42                                                                             # the cuff ring between forearm and hand


def finger_at(side, i):
    """A finger's knuckle and its middle joint, (base, tip), for the hand of side."""
    w = wrist_at(side)
    z, a, _, _ = FINGERS[i]
    base = (w[0] - side * FINGER_X, w[1] - KNUCKLES, w[2] + z)
    return base, (base[0], base[1] - a, base[2])


def thumb_at(side):
    """The thumb's base and its joint, (base, tip)."""
    w = wrist_at(side)
    base = (w[0] - side * THUMB_OFF[0], w[1] + THUMB_OFF[1], w[2] + THUMB_OFF[2])
    return base, (base[0], base[1] - THUMB[0], base[2])


def palm_face_x(side):
    """The x of the palm's flat face, hanging: the owner's floor when the hand lies open."""
    return wrist_at(side)[0] - side * PALM['thick'] / 2


# ---- the head and neck, in the head joint's frame unless said (head.js) ----
SKULL_WIDE = 1.14 * SIZE                                                                                                                                   # the dome's width
SKULL_DEEP = 1.3 * SIZE                                                                                                                                    # its depth front to back
CROWN = 0.91 * SIZE                                                                                                                                        # the dome's top over the head joint: 15.07 in the hull
DOME_LOW = -0.11 * SIZE                                                                                                                                    # the dome's foot, the jaw's top
DOME_FLAT = 0.5                                                                                                                                            # how far up (0 to 1) the dome runs straight before it rounds over
FIN = TALL - HEAD_Y - CROWN                                                                                                                                # the crest's hooked fin over the crown: 0.17
CREST = {'wide': 0.055 * SIZE, 'proud': 0.045 * SIZE, 'from': 0.25 * SIZE}                                                                                 # the ridge from between the eyes over the crown and down the back
EYE = {'x': 0.26 * SIZE, 'y': 0.37 * SIZE, 'r': 0.12 * SIZE, 'socket': 0.17 * SIZE, 'deep': 0.135 * SIZE}                                                  # the lamp's radius, the socket's, the socket's depth
EYE_LOOK = 0.51                                                                                                                                            # each socket faces this far out from straight ahead, radians
LID_OPEN = 1.45                                                                                                                                            # a shutter swings this far back into its socket, radians; the model has them open
JAW = {'wide': 1.32 * SIZE, 'deep': 1.45 * SIZE, 'jut': 0.18 * SIZE, 'top': -0.11 * SIZE, 'bottom': -0.48 * SIZE, 'open': 0.32}                            # a squared bucket wider than the dome, jutting forward; open: the most it drops, radians
JAW_Z = SKULL_DEEP / 2 + JAW['jut'] - JAW['deep'] / 2                                                                                                      # the jaw's middle
EAR = {'x': 0.6 * SIZE, 'y': 0.0, 'z': -0.05, 'plate': (0.12 * SIZE, 0.3 * SIZE, 0.3 * SIZE), 'bolt': 0.06 * SIZE, 'rod': (0.4 * SIZE, 0.03 * SIZE, 0.6)}  # the plate the jaw hangs on, its bolt, its rod (long, r, lean back in radians)
SLOTS = {'count': 4, 'low': 0.25 * SIZE, 'high': 0.75 * SIZE, 'wide': 0.55 * SIZE, 'tall': 0.05 * SIZE}                                                    # across the back of the dome
NECK_RINGS = ((0.47, -0.5, 0.26), (0.45, -0.24, 0.26), (0.43, 0.02, 0.26))                                                                                 # in the neck joint's frame: radius, foot, height; their middle at z = HEAD[1] / 2
NECK_CORE = (0.36, 0.2, HEAD[0] - 0.2 + 0.12)                                                                                                              # radius, foot, height, at z = HEAD[1]
DENT = {'around': 2.3, 'high': 0.58 * SIZE, 'wide': 0.19, 'deep': 0.075}                                                                                   # the dish in the dome's left: radians round from straight ahead toward +x, its height, radius and depth


def bullet(y):
    """The dome's half width and half depth at height y in the head's frame."""
    t = min(1.0, max(0.0, (y - DOME_LOW) / (CROWN - DOME_LOW)))
    k = 1.0 if t <= DOME_FLAT else math.sqrt(max(0.0, 1 - ((t - DOME_FLAT) / (1 - DOME_FLAT)) ** 2))
    return SKULL_WIDE / 2 * k, SKULL_DEEP / 2 * k


def jaw_edge(a):
    """The jaw's outline at its widest, a radians round from straight ahead: (x, z) in the head's frame."""
    c, s = math.cos(a), math.sin(a)
    k = (abs(s) ** 5 + abs(c) ** 5) ** (-1 / 5)
    return JAW['wide'] / 2 * k * s, JAW_Z + JAW['deep'] / 2 * k * c


def eye_at(side):
    """The back of an eye's socket in the hull, and the way it faces: the lamp lies EYE['deep'] out along it."""
    rx, rz = bullet(EYE['y'])
    x = side * EYE['x']
    out = (math.sin(EYE_LOOK) * side, 0.0, math.cos(EYE_LOOK))
    z = rz * math.sqrt(1 - (x / rx) ** 2)
    back = 0.12 * SIZE
    return (x - out[0] * back, HEAD_Y + EYE['y'], HEAD[1] + z - out[2] * back), out


def lid_at(side, top):
    """A shutter's hinge in the hull: it turns about the socket's own across axis, which is
    (cos EYE_LOOK, 0, -side * sin EYE_LOOK)."""
    at, _ = eye_at(side)
    return (at[0], at[1] + (0.014 if top else -0.014) * SIZE, at[2])


def dent_at():
    """The middle of the dent on the dome, in the head's frame."""
    rx, rz = bullet(DENT['high'])
    return (rx * math.sin(DENT['around']), DENT['high'], rz * math.cos(DENT['around']))


# ---- the body, in the hull (torso.js) ----
CHEST = {'top': 13.2, 'break': (11.9, 11.75), 'bottom': (10.2, 11.1), 'half': (2.6, 2.62, 2.15), 'front': (1.1, 1.25, 0.95), 'back': -1.3, 'chamfer': 0.35}                                                                                                                                                                       # break and bottom: at the flanks, at the front middle; half and front: at the top, the break, the bottom
VENTS = {'count': 3, 'low': 10.45, 'high': 11.2, 'z': (-0.3, 0.55)}                                                                                                                                                                                                                                                               # slats across each flank, under the shoulder's shell
COLLAR = {'half': 1.05, 'back': -0.6, 'notch': 0.35, 'flat': 0.62, 'lip': (0.11, 0.05), 'bars': 7, 'tooth': (0.11, 0.17, 0.07), 'pitch': 0.25}                                                                                                                                                                                    # the well round the neck and the notch cut down through the chest's front
PAULDRON = {'shell': ((2.75, 13.25), (3.2, 13.42), (3.55, 13.8), (3.75, 13.25), (3.75, 12.2), (3.5, 11.95), (2.75, 11.95)), 'layer': ((2.9, 13.35), (3.21, 13.5), (3.6, 13.9), (3.83, 13.28), (3.83, 12.5), (3.68, 12.5), (3.68, 13.2), (3.2, 13.33)), 'z': (-0.75, 0.7), 'layer_z': (-0.62, 0.58), 'cap': ((3.3, 11.95), 0.55)}  # outlines (x, y) across a shoulder, front to back over z; the rounded cap's axis and radius
DISC = {'x': 2.68, 'y': 12.8, 'z': -0.05, 'r': 1.35, 'thick': 0.2}                                                                                                                                                                                                                                                                # the disc standing at each shell's inner edge, its face to the side
BALL = 0.4                                                                                                                                                                                                                                                                                                                        # the ball an upper arm hangs from, at the shoulder joint
PLATES = {'at': (1.26, 1.41, 1.56, 2.4), 'thick': 0.08, 'long': 0.95, 'tall': 0.55, 'z': 0.05}                                                                                                                                                                                                                                    # the upright plates along each shoulder's top, by distance from the middle
BANDS = {'count': 3, 'low': 10.48, 'high': 11.13, 'r': (1.32, 1.26)}                                                                                                                                                                                                                                                              # the three bands under the chest
BELLY = {'low': 9.1, 'bowl': 9.7, 'high': 10.45, 'r': 1.55, 'foot': 1.1, 'rivets': 22}                                                                                                                                                                                                                                            # the belly pot with its bowl bottom
COLUMN = {'low': 7.45, 'high': 9.1, 'r': 0.62, 'rivets': 5}                                                                                                                                                                                                                                                                       # the waist column
AXLE = {'y': HIP, 'r': 0.2}
HIP_DRUM = {'x': 1.66, 'r': 0.72, 'wide': 0.57, 'fins': 8}                                                                                                                                                                                                                                                                        # a finned drum at each end of the axle, its axis across
S_MARK = {'at': (0.0, 12.27, 1.207), 'ring': 0.44, 'band': 0.07, 'tall': 0.56, 'strip': 0.1, 'proud': 0.025}                                                                                                                                                                                                                      # the S in its ring, lying on the upper plate


def upper_front(y):
    """The z of the upper chest plate's face at height y: one flat plane, leaning back as it rises.
    The S lies on it; leave it flat and clean from the break up to the collar's notch."""
    return CHEST['front'][0] + (CHEST['top'] - y) * (CHEST['front'][1] - CHEST['front'][0]) / (CHEST['top'] - CHEST['break'][0])


# ---- where the owner is, on his right shoulder (plan.js SPOT, SEAT) ----
SPOT = (-1.85, CHEST['top'], -0.05)            # they stand here: the shoulder's top is flat and level at 13.20 for 0.3 m round it
SEAT_EYE = (-1.85, CHEST['top'] + 0.8, -0.05)  # their eye, seated: nothing of him within 0.25 m of it in any pose
CLEAR_X = (1.62, 2.34)                         # no upright plate, tooth or fitting on either shoulder's top between these distances from the middle

# ---- the limbs (limbs.js) ----
ROD = {'upper': 0.21, 'thigh': 0.28, 'collars': 3}                                                                              # the thin rods' radii, and the segmented collars along each
FOREARM = {'from': -0.15, 'to': -2.55, 'wide': 1.3, 'deep': 1.1, 'ends': 0.72, 'sides': 8}                                      # a coffin prism in the elbow's frame: widest 0.3 of the way down, its ends this share of that
SHIN_PRISM = {'from': -0.2, 'to': -3.6, 'wide': 1.52, 'deep': 1.3, 'ends': 0.72, 'sides': 8, 'fin': 0.6, 'rib': 0.12}           # the same in the knee's frame, with the knee's fin and the rib down its front
FOOT = {'heel': -1.0, 'toe': 2.0, 'wide': 1.7, 'top': -0.46, 'low': -ANKLE, 'sole': 0.24, 'hub': 0.5}                           # in the ankle's frame; low is the deck
TREAD = ((0.0, -0.45, 0.55), (0.0, 1.4, 0.58), (-0.45, 0.5, 0.22), (0.45, 0.5, 0.22), (-0.45, 0.95, 0.18), (0.45, 0.95, 0.18))  # the sole's round pads in the ankle's frame: (x, z, r)
ROCKET = {'at': (0.0, -ANKLE, 0.5), 'r': 0.7}                                                                                   # the rocket in the sole: the page hangs its flame here

# ---- his own box, standing: the new hull stays inside it (sizes.json must not change) ----
BOX = ((-3.9, 0.0, -1.4), (3.9, TALL, 2.05))
LEFT_HAND_X = 3.8  # nothing of his hanging left arm past this: the heap starts at 4.0

# ---- the paints ----
# Named by what they are, in his own colours (kit.js PAL), each hex's own fractions; the page
# paints every name by the ship's palette, these are what the previews show. He is plain dark warm
# steel: no stripe, no number, one marking (the S).
PAINTS = {
    'hull': ((0.306, 0.259, 0.251), 0.85, 0.1),    # his steel, #4E4240: the big plates and shells
    'dome': ((0.306, 0.259, 0.251), 0.85, 0.1),    # the head's dome skin alone, in his steel: the page finds the dent in it
    'plate': ((0.275, 0.227, 0.220), 0.85, 0.1),   # a plate a shade darker, #463A38: lower chest, layers, ribs, hubs
    'dark': ((0.165, 0.122, 0.114), 0.95, 0.0),    # recesses, #2A1F1D: the collar's well, sockets, vents, the soles
    'seam': ((0.184, 0.155, 0.151), 0.9, 0.0),     # hairline joints between plates, 0.6 of hull
    'rivet': ((0.220, 0.180, 0.172), 0.8, 0.15),   # rivet and bolt heads, a little under the plate they sit in
    'bare': ((0.416, 0.369, 0.357), 0.45, 0.8),    # steel rubbed bare, #6A5E5B: journals, pins, the rods inside the collars
    'lid': ((0.227, 0.180, 0.173), 0.85, 0.1),     # the eyes' shutters, #3A2E2C
    's_red': ((0.369, 0.149, 0.125), 0.85, 0.0),   # the S, a dark brick red, #5E2620
    's_ring': ((0.361, 0.314, 0.306), 0.85, 0.1),  # the ring round it, #5C504E
    'ring': ((0.275, 0.227, 0.220), 0.6, 0.1),     # the rocket's ring in each sole: dark at rest, the page makes it burn
    'throat': ((0.078, 0.059, 0.055), 0.85, 0.1),  # the rocket's throat, #140F0E
    'lamp_eye': ((1.0, 0.96, 1.0), 0.3, 0.0),      # the eyes' lamps, white by day
}

# ---- the nodes: (name, pivot, parent), parents first ----
# One for each joint pose.js turns (skeleton.js), by the same tree; 'chest' is what breathes, the
# caps are the shoulders, which do not turn with the arms, and each shutter is its own node.
NODES = [
    ('giant', (0.0, 0.0, 0.0), None),                       # the whole of him; nothing is built on it
    ('pelvis', PELVIS_AT, 'giant'),                         # the waist column, the axle, the hip drums
    ('waist', WAIST_AT, 'pelvis'),                          # the belly pot and the three bands
    ('chest', WAIST_AT, 'waist'),                           # the chest's plates, collar and S: the page scales it a little front to back as he breathes
    ('cap_r', shoulder_at(-1), 'waist'),                    # a shoulder: shell, layer, cap, disc, upright plates
    ('cap_l', shoulder_at(1), 'waist'),
    ('neck', NECK_AT, 'waist'),                             # the three rings and the core
    ('head', HEAD_AT, 'neck'),                              # the dome, crest, sockets, ears, slots
    ('jaw', HEAD_AT, 'head'),                               # drops about x by up to JAW['open']
    ('lid_r_top', lid_at(-1, True), 'head'),                # each shutter, open at rest
    ('lid_r_low', lid_at(-1, False), 'head'),
    ('lid_l_top', lid_at(1, True), 'head'),
    ('lid_l_low', lid_at(1, False), 'head'),
]
for _key, _side in SIDES:
    NODES += [
        ('arm_' + _key, shoulder_at(_side), 'waist'),       # the ball and the upper rod
        ('fore_' + _key, elbow_at(_side), 'arm_' + _key),   # the elbow, the forearm prism, the wrist's cuff
        ('hand_' + _key, wrist_at(_side), 'fore_' + _key),  # the palm and its back plate
    ]
    for _i in range(3):
        _base, _tip = finger_at(_side, _i)
        NODES += [(f'f{_i}_{_key}', _base, 'hand_' + _key), (f'f{_i}_{_key}_tip', _tip, f'f{_i}_{_key}')]
    _base, _tip = thumb_at(_side)
    NODES += [('thumb_' + _key, _base, 'hand_' + _key), ('thumb_' + _key + '_tip', _tip, 'thumb_' + _key)]
for _key, _side in SIDES:
    NODES += [
        ('thigh_' + _key, hip_at(_side), 'pelvis'),         # the thigh rod
        ('shin_' + _key, knee_at(_side), 'thigh_' + _key),  # the knee, its fin, the shin prism, the ankle hoop
        ('foot_' + _key, ankle_at(_side), 'shin_' + _key),  # the foot, its sole and rocket
    ]

# ---- the parts and their shares of the triangles ----
PARTS = ['torso', 'head', 'arms', 'legs']                            # blender/torso.py, head.py, arms.py, legs.py
SHARES = {'torso': 12000, 'head': 5500, 'arms': 9500, 'legs': 9000}  # 36000 in all; a part over its share is not finished
BUDGET = 40000

# ---- the previews ----
# Cameras in the hull's coordinates, each matching a frame of the film (the board outside the repo).
FAR = 0.06  # the far version (build.py --far): how many metres it may be off

VIEWS = {
    'ref25-front': ((0.0, 3.0, 22.0), (0.0, 10.6, 0.0), 38),        # 25: straight front from low, crown to mid-thigh
    'ref21-quarter': ((-9.0, 6.0, 16.0), (0.0, 11.4, 0.0), 40),     # 21: three-quarter front in daylight, chest plates and collar
    'ref03-head': ((0.6, 12.2, 9.0), (0.3, 13.9, 0.3), 40),         # 03: head and shoulders, straight on from a little below
    'ref31-head-above': ((-4.6, 17.6, 4.4), (0.0, 13.8, 0.2), 36),  # 31: head, neck rings and shoulder top from above his right
    'ref24-foot': ((8.2, 1.5, 1.0), (1.6, 1.1, 0.5), 40),           # 24: a foot from the side at a man's height
    'ref41-hand': ((-7.6, 6.0, 3.2), (-3.0, 6.3, 0.1), 30),         # 41: the hanging right hand close, fingers and bolts
}
POSES = {                                                           # no gear and no doors: these turn joints, to prove each sits on its pivot
    'jaw-open': {'jaw': ('x', 18)},
    'blink': {'lid_r_top': ('x', 83), 'lid_r_low': ('x', -83), 'lid_l_top': ('x', 83), 'lid_l_low': ('x', -83)},
    'look': {'head': ('y', 35), 'jaw': ('x', 10)},
    'reach': {'arm_r': ('x', -70), 'fore_r': ('x', -50), 'hand_r': ('x', -20), 'arm_l': ('z', 25)},
    'fist': {'f0_r': ('z', 70), 'f1_r': ('z', 70), 'f2_r': ('z', 70), 'f0_r_tip': ('z', 80), 'f1_r_tip': ('z', 80), 'f2_r_tip': ('z', 80), 'thumb_r': ('z', 45), 'thumb_r_tip': ('z', 40)},
    'stride': {'thigh_l': ('x', -35), 'shin_l': ('x', 50), 'foot_l': ('x', -15), 'thigh_r': ('x', 15), 'waist': ('x', 8)},
}

