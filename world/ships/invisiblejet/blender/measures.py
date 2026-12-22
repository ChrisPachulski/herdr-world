# The Invisible Jet's hull as Blender builds it: the frame, every measure two parts share, the
# nodes the page turns or treats apart, the paints, the parts and the views. Taken from today's
# code-built hull (../plan.js, ../hull.js, ../kit.js), so the new hull keeps its bounds, its stance
# on the deck and every point the page relies on. Each part (body.py, canopy.py, wings.py,
# machinery.py beside this file) builds to these and to nothing else, so the parts meet.
#
# The jet is the one Wonder Woman 1984 (2020) flies out of the museum: a swing-wing strike jet
# with the wings spread, polished dark grey, its cockpit the film's (two seats side by side under
# one long canopy). The ship's own files say what it is modelled on (../../invisiblejet.js).
#
# The frame is the contract's (../../contract.md): metres, +z the nose, +y up, the deck at y = 0,
# the ship centred on x = 0, +x the ship's own left (port: the side the owner boards from).
# A picture with the nose to the RIGHT is taken from -x and shows the starboard flank.
#
# REST: every node is modelled as it stands on the berth with nobody near: the canopy shut, the
# legs down with their doors open, the chocks under the wheels. The page turns the canopy about
# its node and folds the legs itself.
#
# What stays the page's and is NOT modelled here: the seats, the centre column and the hoods seen
# through the canopy (hull.js cockpit()), the boarding ladder with its treads and the rail plate,
# every lamp's lit lens and glow, the red serial, the museum's placard, the edge glints, the
# afterburners' lit cores, flames and plume. The measures below say where each of them sits, so
# the hull leaves them room.
import math

BUDGET = 40000
SHARES = {'body': 12500, 'canopy': 5000, 'wings': 10000, 'machinery': 8500}   # triangles a part may spend: 36000 in all
PARTS = ['body', 'canopy', 'wings', 'machinery']

# The hull's own box, which must not change (../../sizes.json: fore 9.75, aft 8.25, half 6.95,
# tall 5.95, below 0). The probe's tip is the foremost point, the wing tips the widest, the fin's
# top the highest, each exactly; sizes.json's aft is the page's plume, 1 m behind the nozzles.
BOUNDS = {'fore': 9.75, 'aft': 7.55, 'half': 6.95, 'tall': 5.95, 'below': 0.0}

PAINTS = {                                            # name: ((r, g, b), roughness, metalness); colours as ../kit.js PAL has them (sRGB shares)
    'hull': ((0.314, 0.341, 0.361), 0.30, 0.45),      # PAL.hull #50575C: the fuselage, intakes, wings, tailerons, gear doors: polished dark grey
    'seam': ((0.188, 0.205, 0.217), 0.45, 0.30),      # 0.6 of hull: the hairline panel seams on it
    'store': ((0.392, 0.420, 0.439), 0.34, 0.45),     # PAL.belly #646B70: the drop tanks, their pylons and fins, the belly pods
    'radome': ((0.173, 0.188, 0.204), 0.24, 0.45),    # PAL.radome #2C3034: the nose cone, darker than the fuselage
    'fin': ((0.549, 0.573, 0.588), 0.36, 0.45),       # PAL.fin #8C9296: the fin, pale grey (the page lays its patched paint on it)
    'seam_fin': ((0.330, 0.344, 0.353), 0.50, 0.30),  # 0.6 of fin: the seams on the fin
    'frame': ((0.118, 0.133, 0.149), 0.40, 0.45),     # PAL.frame #1E2226: the canopy's bows and rails, the windscreen's arch
    'glass': ((0.686, 0.769, 0.800), 0.05, 0.60),     # PAL.glass #AFC4CC: the canopy's panes and the windscreen; the page draws them see-through
    'tub': ((0.278, 0.298, 0.290), 0.85, 0.15),       # PAL.tub #474C4A: the cockpit well's worn grey metal, a little green
    'wall': ((0.322, 0.341, 0.333), 0.80, 0.15),      # PAL.wall #525755: the bulkhead and the shelf behind the seats
    'dark': ((0.051, 0.059, 0.067), 0.95, 0.0),       # #0D0F11: the intake ducts' depth, wells, the nozzles' liners
    'burnt': ((0.227, 0.243, 0.259), 0.42, 0.45),     # #3A3E42: the nozzles' pipes and the tail's end plate, heat-darkened
    'petal': ((0.494, 0.518, 0.537), 0.34, 0.45),     # #7E8489: the nozzles' petals; the page makes them glow with the burn
    'leg': ((0.235, 0.255, 0.267), 0.50, 0.35),       # PAL.gear #3C4144: the gear legs, struts and hubs, the pitot's root (frames 01, 03, 11 show them paler: the page's choice)
    'bright': ((0.800, 0.815, 0.830), 0.15, 1.0),     # polished: the oleo pistons, the pitot probe, the intake lips' edge
    'metal': ((0.420, 0.440, 0.460), 0.40, 1.0),      # bare metal: hinges, latches, lamp bezels, clamps, torque links, fasteners
    'tyre': ((0.078, 0.082, 0.086), 0.85, 0.0),       # PAL.tyre #141516
    'tag': ((0.827, 0.149, 0.122), 0.70, 0.0),        # PAL.tag #D3261F: the red tags on the stores, the gear doors' red inner edges (11)
    'chock': ((0.886, 0.698, 0.102), 0.70, 0.0),      # PAL.chock #E2B21A: the yellow chocks left on the berth
    'shell': ((0.455, 0.400, 1.000), 0.50, 0.0),      # PAL.violet #7466FF: node 'shell' only; the page draws it as the invisible jet's shimmer
}
# No lamp paint: every lamp's lit lens and glow is the page's (they go out with the vanish); the
# hull only makes their bezels and housings, open where the page's lens sits.


def lerp(a, b, k):
    return a + (b - a) * k


def clamp(v, a=0.0, b=1.0):
    return min(b, max(a, v))


###############
# The fuselage
###############

NOSE = {'probe': 9.75, 'tip': 8.8, 'radome': 7.05, 'r': 0.025}   # z of the pitot's tip, the radome's tip, the joint where the dark radome meets the grey fuselage; the probe's radius
# Nose to nozzles (plan.js BODY): z, height of its middle, half-width, half-height, squareness
# (the power of a superellipse: 2 round, 3 to 4.5 slab-sided).
BODY = [
    (8.8, 2.30, 0.0, 0.0, 2.0),
    (8.4, 2.33, 0.20, 0.19, 2.0),
    (7.8, 2.38, 0.42, 0.40, 2.0),
    (7.05, 2.43, 0.62, 0.60, 2.0),
    (6.2, 2.46, 0.80, 0.76, 2.3),
    (5.3, 2.47, 0.92, 0.82, 2.6),
    (4.4, 2.45, 0.98, 0.84, 2.8),
    (3.2, 2.43, 1.00, 0.84, 3.0),
    (2.0, 2.45, 1.02, 0.86, 3.2),
    (0.5, 2.50, 1.05, 0.88, 3.5),
    (-1.5, 2.55, 1.08, 0.86, 4.0),
    (-3.5, 2.58, 1.12, 0.82, 4.5),
    (-5.5, 2.58, 1.12, 0.74, 4.5),
    (-7.25, 2.55, 1.08, 0.62, 4.0),
]
END = -6.85                                           # where the fuselage's skin ends round the nozzles (a flat end plate)
TAPER = (-5.0, 1.06, 0.52, 3.0)                       # where the boat-tail starts; its half-width, half-height and squareness at END
NOZZLES = {'x': 0.5, 'y': 2.52, 'r': 0.44, 'exit': -7.25, 'petals': 12}   # two round nozzles side by side; r the pipe's bore at its lip


def _spline(p0, p1, p2, p3, s):
    return 0.5 * (2 * p1 + (p2 - p0) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s * s + (3 * p1 - p0 - 3 * p2 + p3) * s ** 3)


def station(z):
    """The fuselage's section at z exactly as the page has it (hull.js station()): BODY smoothed,
    closing in round the two nozzles aft of TAPER. {z, cy, rx, ry, n}: shipkit's station fields."""
    last = len(BODY) - 1
    i = 0
    while i < last - 1 and BODY[i + 1][0] > z:
        i += 1
    s = clamp((BODY[i][0] - z) / (BODY[i][0] - BODY[i + 1][0]))
    rows = [BODY[max(0, i - 1)], BODY[i], BODY[i + 1], BODY[min(last, i + 2)]]
    cy, a, b, n = (_spline(rows[0][c], rows[1][c], rows[2][c], rows[3][c], s) for c in (1, 2, 3, 4))
    a, b, n = max(0.012, a), max(0.012, b), max(2.0, n)
    k = clamp((TAPER[0] - z) / (TAPER[0] - END))
    if k > 0:
        e = k * k * (3 - 2 * k)
        cy, a, b, n = lerp(cy, NOZZLES['y'], e), lerp(a, TAPER[1], e), lerp(b, TAPER[2], e), lerp(n, TAPER[3], e)
    return {'z': z, 'cy': cy, 'rx': a, 'ry': b, 'n': n}


# The rings today's hull lofts through (hull.js RADOME and BODYZ); shipkit.fuselage(STATIONS)
# passes through the same skin, so the page's serial, glints and blocks still lie on it.
RADOME_Z = [8.8, 8.7, 8.55, 8.35, 8.1, 7.8, 7.45, 7.05]
BODY_Z = [7.05, 6.75, 6.45, 6.15, 5.8, 5.45, 5.1, 4.78, 4.5, 4.22, 3.9, 3.55, 3.2, 2.85, 2.5, 2.15, 1.88, 1.62, 1.25, 0.8, 0.3,
          -0.25, -0.8, -1.4, -2.0, -2.6, -3.2, -3.8, -4.4, -5.0, -5.6, -6.2, END]
RADOME_STATIONS = [station(z) for z in RADOME_Z]
BODY_STATIONS = [station(z) for z in BODY_Z]
STATIONS = RADOME_STATIONS + BODY_STATIONS[1:]


def top_at(z, x=0.0):
    """The skin's height over |x| at z (hull.js skinY)."""
    s = station(z)
    return s['cy'] + s['ry'] * max(0.0, 1 - abs(x / s['rx']) ** s['n']) ** (1 / s['n'])


def belly_at(z, x=0.0):
    """The skin's height under |x| at z (hull.js underY)."""
    s = station(z)
    return s['cy'] - s['ry'] * max(0.0, 1 - abs(x / s['rx']) ** s['n']) ** (1 / s['n'])


def half_at(z, y):
    """The skin's half-width at height y, at z (hull.js skinX)."""
    s = station(z)
    return s['rx'] * max(0.0, 1 - abs((y - s['cy']) / s['ry']) ** s['n']) ** (1 / s['n'])


def angle_at(z, y, lower=False):
    """The angle u round the section (0 the top, toward +x, as shipkit counts it) where the skin
    on +x is at height y."""
    s = station(z)
    t = clamp((y - s['cy']) / s['ry'], -1.0, 1.0)
    return math.acos(math.copysign(abs(t) ** (s['n'] / 2), t))


# The cheek intakes on the shoulders behind the cockpit, under the wing glove: boxy, slab-sided,
# their lips raked (the top lip rake metres ahead of the bottom one), fairing into the engine box
# by z end. x inner to outer, y bottom to top.
INTAKE = {'lip': 2.35, 'rake': 0.45, 'inner': 0.98, 'outer': 1.48, 'top': 2.98, 'bottom': 1.72, 'end': -3.2}
# The fairing under the fin's overhang, between the nozzles (today a block 0.24 x 0.32 x 0.7).
TAIL_FAIRING = {'x': 0.12, 'y': (2.84, 3.16), 'z': (-7.5, -6.8)}

# The lamps: the page's lit lens (a ball of r 0.045) and glow sit at each point. The hull gives
# each a bezel or housing round it, open at the point, nothing proud over it.
LAMPS = {
    'port': (1.06, 2.6, 2.1),                         # red, on the port flank below the wing root
    'starboard': (-1.06, 2.6, 2.1),                   # green
    'belly': (0.0, 1.62, -1.2),                       # red, under the fuselage
    'landing': (-1.48, 1.62, -0.1),                   # white, the landing light, under the starboard intake's outer corner
    'nose_leg': (0.0, 1.05, 6.72),                    # white, on the nose leg (node gear_nose)
}
LAMP_R = 0.05                                         # the clear radius round each lamp's point
# The serial: 0889 in red stencil, drawn by the page on a sheet 6 mm off the skin (half_at) on
# both sides. The skin under it stays the stations' exactly: no seam, rivet or fitting in the box.
SERIAL = {'z': 6.05, 'y': 2.1, 'high': 0.3}
SERIAL_BOX = {'z': (5.55, 6.55), 'y': (1.86, 2.34)}
# The glints: the page's thin lines of light lie 12 mm over the skin's top line (top_at(z, 0))
# from the radome's tip to the windscreen's foot and from the canopy's back to the fin's foot.
# The top line there stays the stations' (nothing proud of it by more than 8 mm).
GLINT_TOP = [(8.78, 4.80), (1.57, -2.6)]

###############
# The cockpit
###############

SILL = 3.22                                           # the canopy rail: the top of the cockpit's sides
CANOPY = {'front': 4.22, 'rear': 1.62, 'half': 0.86, 'crown': 4.18, 'crownAt': 3.1, 'open': 1.0, 'foot': 4.78, 'footY': 3.27}
HINGE = (0.0, 3.3, 1.62)                              # the canopy's hinge line, along its back edge: node 'canopy'
FOOT = 0.55                                           # the windscreen's half-width where it meets the fuselage
BOWS = {'front': 4.22, 'rear': 1.68, 'section': (0.08, 0.06), 'rail': 0.07}   # the heavy front bow, the rear bow, each bow's section (along z, deep), the rails' width


def canopy_at(z):
    """The canopy's half-width at the rail and its top at z (plan.js canopyAt): a cross-section is
    the upper half of an ellipse through those, standing on the rail at SILL + 0.04. The room
    inside (../cockpit.js) draws the same canopy from within, so this shape is kept exactly."""
    k = clamp((z - CANOPY['rear']) / (CANOPY['front'] - CANOPY['rear']))
    kc = (CANOPY['crownAt'] - CANOPY['rear']) / (CANOPY['front'] - CANOPY['rear'])
    if k < kc:
        top = 3.36 + (CANOPY['crown'] - 3.36) * math.sin((math.pi / 2) * (k / kc))
    else:
        top = CANOPY['crown'] - 0.08 * ((k - kc) / (1 - kc)) ** 2
    half = 0.5 + (CANOPY['half'] - 0.5) * math.sin((math.pi / 2) * min(1.0, k / 0.45))
    return {'half': half, 'top': top}


def opening(z):
    """The cockpit's opening in the top of the fuselage at z (CANOPY rear to foot): its half-width
    (the canopy's at the rail, narrowing under the windscreen to FOOT) and its sill's height."""
    if z <= CANOPY['front']:
        return {'half': canopy_at(z)['half'], 'sill': SILL}
    k = clamp((z - CANOPY['front']) / (CANOPY['foot'] - CANOPY['front']))
    return {'half': lerp(canopy_at(CANOPY['front'])['half'], FOOT, k), 'sill': lerp(SILL, top_at(CANOPY['foot'], FOOT), k)}


def windscreen_top(z):
    """The windscreen's crown at z, from the front bow down to its foot (hull.js screenRows)."""
    k = clamp((z - CANOPY['front']) / (CANOPY['foot'] - CANOPY['front']))
    return lerp(canopy_at(CANOPY['front'])['top'], CANOPY['footY'], k ** 0.9)


# The well the page's seats, column and hoods stand in (hull.js cockpit(), ../cockpit.js). The
# body is cut open to at least this box and nothing of the hull comes inside it: x within
# +-half, y above floor, z between the bulkhead and the front. Behind the bulkhead a shelf runs
# back to the canopy's rear end; ahead of the front a deck under the windscreen.
WELL = {'half': 0.83, 'floor': 2.18, 'z': (2.42, 4.43)}
BULKHEAD = {'z': 2.42, 'top': 3.36, 'half': 0.6}      # the grey wall behind the seats, under the canopy arch
SHELF = {'half': 0.5, 'y': 3.29, 'z': (1.60, 2.42)}   # the shelf behind the bulkhead, under the canopy's tail
HOODS_FOOT = 4.36                                     # where the page's glareshield hoods meet the sill; the deck under the windscreen runs on from here
SEAT_EYE = (-0.36, 3.6, 2.98)                         # the owner's eye in the pilot's (starboard) seat, looking along +z
SEAT_TOP = 3.8                                        # the seat backs' top; the red headrests' middle is at y 3.64, z 2.77, x +-0.36
# The canopy's pieces stay within this much outside and inside the surface canopy_at() gives, so
# the raised canopy clears the owner standing on the rail and the seated heads.
CANOPY_SKIN = {'out': 0.03, 'in': 0.06}
# The boarding ladder (the page's): its head lands on the rail plate, a plate 0.52 x 0.05 x 0.84
# at (0.86, SILL - 0.027, 3.05); it folds out of the port flank over z 2.8 to 3.3 down to x 2.7 on
# the deck. The hull shows its bay as a seamed door on the port flank and keeps that band clear.
LADDER = {'z': (2.8, 3.3), 'head': 1.1, 'foot': 2.7, 'plate': {'x': (0.60, 1.12), 'y': SILL, 'z': (2.63, 3.47)}}

###############
# Wings, tail and stores
###############

# The wings, spread. Plan points (x, z) for the port side (starboard mirrors them): root leading
# edge, tip leading edge, tip trailing edge, root trailing edge. y the wing's middle at root and
# tip; thick its depth at root and tip. The glove is fixed on the shoulder over the intake; the
# outer wing turns on the pivot (it is modelled spread and never moves).
WING = {
    'glove': [(1.0, 2.2), (1.95, 0.75), (1.95, -1.9), (1.0, -2.6)],
    'outer': [(1.95, 0.75), (6.95, -1.58), (6.95, -2.58), (1.95, -1.9)],
    'y': (3.0, 2.96),
    'thick': (0.2, 0.07),
    'glove_thick': 0.26,
    'pivot': (1.95, -0.55),
}
# The tailerons, all-moving, level with the nozzles and drooping toward their tips.
TAIL = {'plane': [(1.05, -4.6), (3.45, -6.55), (3.45, -7.4), (1.05, -7.1)], 'y': (2.52, 2.2), 'thick': (0.12, 0.05)}
# The one fin on the spine over the nozzles: (z, y) round its edge from the dorsal fillet's foot,
# up the leading edge to the tip and down the rudder; the fairing near its top; its thickness at
# the root (0.32 of it at the tip). Its root is sunk 4 cm into the spine (top_at(z) - 0.04).
FIN = {
    'edge': [(-2.6, 3.42), (-4.4, 3.62), (-6.3, 5.95), (-7.35, 5.95), (-7.55, 3.45)],
    'fairing': {'z': (-6.15, -7.5), 'y': 5.62, 'r': 0.11},
    'thick': 0.2,
    'rudder': [(-7.0, 3.45), (-6.95, 5.95)],          # the rudder's hinge line, (z, y), as the page's fin paint draws it
    'seams': (3.9, 4.6, 5.3),                         # heights of the seams the page's fin paint draws: modelled seams go on these
}
# One long drop tank with three small tail fins on a pylon under each wing (port given); two
# small pods under the fuselage's shoulders, a red tag hanging under each.
TANK = {'x': 3.15, 'y': 2.2, 'r': 0.4, 'nose': 2.6, 'tail': -2.3, 'fins': 3, 'pylon': (-1.4, 0.9)}
PODS = {'x': 0.95, 'y': 1.42, 'r': 0.17, 'nose': 1.6, 'tail': -1.6}

###############
# The landing gear
###############

# Tricycle. Each wheel's foot on the deck (x, z), the height each leg meets the hull, each
# wheel's radius and width; the nose leg has twin wheels gap apart and a lamp. The tyres' lowest
# point is y = 0 exactly (sizes.json: below 0): nothing of the hull goes under the deck.
GEAR = {
    'nose': {'at': (0.0, 6.57), 'leg': (0.0, 6.55), 'top': 1.86, 'r': 0.25, 'w': 0.15, 'gap': 0.12},
    'main': {'at': (1.55, -0.7), 'leg_x': 1.36, 'top': 1.72, 'r': 0.46, 'w': 0.24},
}
NOSE_GEAR = (0.0, 1.95, 5.95)                         # node 'gear_nose': what the nose leg folds about
MAIN_GEAR = (1.2, 1.82, -0.4)                         # node 'gear_left' (+x); 'gear_right' mirrors it
# On the deck the owner walks up to these and no closer (plan.js PORCH.blocks): below y 2.2
# everything of the hull stays inside them. (x, z) middle, half sizes.
BLOCKS = {
    'nose_leg': {'at': (0.0, 6.55), 'r': 0.35},
    'main_leg': {'at': (1.55, -0.75), 'half': (0.5, 0.65)},   # and its mirror
    'fuselage': {'at': (0.0, 5.4), 'half': (1.0, 3.6)},
    'engines': {'at': (0.0, -2.6), 'half': (1.48, 4.95)},
    'tank': {'at': (3.15, 0.15), 'half': (0.55, 2.55)},       # and its mirror
}

###############
# Nodes, poses and views
###############

NODES = [                                             # (name, pivot, parent): parents first
    ('body', (0.0, 0.0, 0.0), None),                  # the fixed hull
    ('shell', (0.0, 0.0, 0.0), 'body'),               # a lighter, smooth copy of the big forms, 3 cm inside the skin: the page draws it as the shimmer
    ('burners', (0.0, 0.0, 0.0), 'body'),             # the nozzles' petals alone (paint 'petal'): the page makes them glow
    ('canopy', HINGE, 'body'),                        # swings up about x by CANOPY['open'] radians
    ('gear_nose', NOSE_GEAR, 'body'),                 # each leg with its wheels, struts, lamp housing and doors
    ('gear_left', MAIN_GEAR, 'body'),
    ('gear_right', (-MAIN_GEAR[0], MAIN_GEAR[1], MAIN_GEAR[2]), 'body'),
    ('chocks', (0.0, 0.0, 0.0), 'body'),              # ground equipment: stays on the berth when the jet leaves
]
FAR = 0.045  # the far version (build.py --far): how many metres it may be off

POSES = {                                             # {pose: {node: (axis, degrees[, (dx, dy, dz) slide])}}: previews only
    'canopy-open': {'canopy': ('x', -57.3)},
    'gear-up': {'gear_nose': ('x', 88), 'gear_left': ('x', -88), 'gear_right': ('x', -88), 'chocks': ('x', 0, (0, -3, 0))},
    'shell': {'shell': ('x', 0, (0, 7, 0))},          # lifts the shimmer's shell clear of the hull, to look at it
}
VIEWS = {                                             # {name: (camera, target, fov degrees)}, each matching a reference frame
    'ref01': ((-22.0, 1.6, 9.5), (0.0, 2.7, 0.8), 34),     # 01, 02: the whole jet from the apron, nose right
    'ref03': ((-8.5, 1.0, 9.5), (-0.3, 2.3, 3.0), 50),     # 03, 04: low and close off the bow, nose right
    'ref05': ((0.0, 1.7, 12.0), (0.0, 2.3, 6.0), 45),      # 05, 06: under the nose, looking aft
    'ref09': ((0.0, 1.4, -15.5), (0.0, 2.5, -7.25), 45),   # 09, 10: straight astern, the twin nozzles
    'ref11': ((-4.5, 0.45, 9.8), (-0.4, 0.9, 5.2), 42),    # 11: along the wheels from low off the bow
    'seat': (SEAT_EYE, (-0.36, 3.3, 22.98), 70),           # the pilot's seat: the hull as the owner sees it from inside
}
SHADE = {}
