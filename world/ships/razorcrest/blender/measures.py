# The Razor Crest's hull as Blender builds it: the frame, the paints, the nodes, the parts and
# every measure two parts share. Modelled on the Razor Crest (The Mandalorian). Every number is
# today's, from plan.js and hull.js in the folder above, so the new hull keeps its bounds
# (world/ships/sizes.json), its stance on the deck and every point the page relies on.
#
# The frame is the contract's: metres, +z the nose, +y up, the hangar deck at y = 0, the ship
# centred on x = 0, +x the ship's own port (the pilot's left). Bounds to keep: z from TAIL_Z
# (-12.43) to the cannons' muzzles (12.9), y from 0 (the pads) to 9.44 (the top of the engines'
# widest band), |x| no more than 6.86 (the engines' outer flanks).
#
# Not in hull.glb, kept as the page builds them today: the stern ramp, its rams and steam vents
# (ramp.js outside()), the exhaust's glow sprites and the jump's flare, and the nose lamps' halo.
import math

TAU = math.pi * 2


def rgb(code):
    """A paint's colour from the page's hex, as the previews want it."""
    return tuple(round(int(code[i:i + 2], 16) / 255.0, 3) for i in (0, 2, 4))


def lerp(a, b, k):
    return a + (b - a) * k


def mix(p, q, k):
    return (lerp(p[0], q[0], k), lerp(p[1], q[1], k))


def clamp(k):
    return min(1.0, max(0.0, k))


def ease(k):
    k = clamp(k)
    return k * k * (3 - 2 * k)


###############
# Paints: name: ((r, g, b), roughness, metalness). The page paints by the ship's own palette
# (kit.js HULL and LAMPS, hull.js build()'s looks); these are the same colours for the previews.
###############

PAINTS = {
    'hull': (rgb('767672'), 0.50, 0.50),          # bare worn alloy: the skin (HULL.hull)
    'plate': (rgb('666660'), 0.55, 0.50),         # a darker plate: fairings, collars, leg struts (HULL.plate)
    'plate2': (rgb('7D7A74'), 0.52, 0.45),        # a warm mismatched panel (HULL.patches)
    'plate3': (rgb('6E7270'), 0.52, 0.45),        # a cool mismatched panel (HULL.patches)
    'seam': ((0.278, 0.278, 0.268), 0.70, 0.20),  # the hairline joints, 0.6 of the hull's colour
    'ochre': (rgb('A78A43'), 0.72, 0.05),         # the thin yellow-ochre paint (HULL.yellow)
    'frame': (rgb('45443F'), 0.61, 0.44),         # the canopy's heavy frames
    'sash': (rgb('555853'), 0.62, 0.50),          # lips, collars, the hatch's rim, the cannons' receivers
    'trim': (rgb('363532'), 0.55, 0.45),          # the nose panel's stepped rim and its cleats
    'tube': (rgb('4E4D49'), 0.50, 0.45),          # the twin tubes along the top
    'inner': (rgb('3C3A33'), 0.72, 0.45),         # what shows behind the glass and inside the hatch's reveal
    'den': (rgb('151717'), 0.90, 0.00),           # the passage behind the side hatch
    'dark': (rgb('2A2B2D'), 0.80, 0.20),          # slots, wells, rubber, the lower leg struts (HULL.dark)
    'soot': (rgb('1E1C1A'), 0.95, 0.10),          # the cannons' muzzles, the nozzles' liners (HULL.scorch)
    'glass': ((0.14, 0.18, 0.19), 0.20, 0.00),    # the canopy's panes, dark from outside
    'drum': (rgb('62625E'), 0.45, 0.48),          # the engine drums' plates
    'drum2': (rgb('555754'), 0.45, 0.48),         # a second tone of drum plate
    'band': (rgb('46443F'), 0.50, 0.50),          # the drums' raised ribbed bands
    'throat': (rgb('141516'), 0.85, 0.30),        # the intake's throat and the nozzle's cone
    'fan': (rgb('2C2D2F'), 0.60, 0.40),           # the intake's fan blades
    'hub': (rgb('3B3A37'), 0.55, 0.55),           # the fan's hub and stators
    'chrome': (rgb('B9BCBE'), 0.25, 0.90),        # oleo pistons
    'tread': (rgb('3E3F3D'), 0.80, 0.45),         # the side hatch ramp's treads
    'closure': (rgb('666A65'), 0.64, 0.43),       # the gear wells' doors
    'lamp_nose': (rgb('FF3A2A'), 0.30, 0.00),     # the two red lamps low on the nose (LAMPS.nose)
    'lamp_ring': (rgb('FFB878'), 0.30, 0.00),     # the lamps round each nozzle (LAMPS.ring); the page dims them cold
    'lit_rim': (rgb('F4F8FF'), 0.30, 0.00),       # the white rim round each intake (LAMPS.rim); the page shows it in flight only
    'lit_core': (rgb('FFF8EC'), 0.30, 0.00),      # the nozzle's white-hot core (LAMPS.core); the page shows it burning only
}

###############
# The body's lines (plan.js BODY, hull.js section() and ring())
###############

DECK = 2.05          # the hold's deck: the sills of both doorways
AFT_Z = -10.6        # the stern doorway's plane
TAIL_Z = -12.43      # the squared end of the overhang
NOSE_Z = 11.0        # the nose's flat face
RAMP_FLAP = 0.95
RAMP_TREAD = 2.85
RAMP_THICK = 0.08
RAMP_HALF = 1.2
RAMP_TILT = math.asin((DECK - RAMP_THICK) / RAMP_TREAD)
RAMP_SHUT = math.radians(100)
SHUT_Y = DECK - RAMP_TREAD * math.sin(RAMP_TILT) * math.cos(RAMP_SHUT) + (RAMP_FLAP + RAMP_TREAD * math.cos(RAMP_TILT)) * math.sin(RAMP_SHUT)
SHUT_Z = AFT_Z - RAMP_TREAD * math.sin(RAMP_TILT) * math.sin(RAMP_SHUT) - (RAMP_FLAP + RAMP_TREAD * math.cos(RAMP_TILT)) * math.cos(RAMP_SHUT)
TAIL_UNDER = SHUT_Y  # the overhang's underside, where the shut ramp's lip meets it

# Stations from the stern to the nose: (z, keel, chine, shoulder, top), each corner a
# (half-width, y): the flat keel's edge, the chine where the lower flank sloping out from the keel
# meets the upright flank, the shoulder where the flank turns in, and the edge of the flat top.
BODY = [
    (TAIL_Z, (1.24, SHUT_Y), (1.43, SHUT_Y + 0.06), (1.51, SHUT_Y + 0.16), (1.43, SHUT_Y + 0.27)),
    (AFT_Z - 0.02, (1.44, 4.48), (2.15, 4.6), (2.26, 5.43), (1.97, 5.81)),
    (AFT_Z, (1.43, DECK - 0.06), (2.21, 4.30), (2.28, 5.44), (1.97, 5.83)),
    (-9.0, (1.35, 2.18), (2.31, 4.22), (2.50, 5.43), (2.08, 5.89)),
    (-6.0, (1.53, 1.8), (2.63, 3.91), (2.83, 5.42), (2.27, 6.02)),
    (0.0, (1.73, 1.06), (2.95, 3.25), (2.95, 5.45), (2.3, 6.14)),
    (1.6, (1.5, 1.02), (2.86, 3.1), (2.86, 5.44), (2.3, 6.17)),
    (3.5, (1.45, 0.82), (2.17, 2.55), (2.17, 5.15), (1.75, 6.34)),
    (4.8, (1.35, 0.76), (1.75, 2.15), (1.75, 5.02), (1.3, 6.56)),
    (5.4, (1.19, 1.04), (1.55, 1.99), (1.55, 4.95), (1.0, 6.65)),
    (10.6, (1.07, 1.08), (1.55, 2.05), (1.55, 4.95), (1.0, 6.65)),
    (11.0, (1.02, 1.21), (1.44, 2.09), (1.50, 4.95), (1.15, 5.25)),
]


def body_at(z):
    """The body's outline at z, between stations: (keel, chine, shoulder, top)."""
    at = min(BODY[-1][0], max(BODY[0][0], z))
    i = 0
    while i < len(BODY) - 2 and BODY[i + 1][0] < at:
        i += 1
    a, b = BODY[i], BODY[i + 1]
    k = 0.0 if b[0] == a[0] else (at - a[0]) / (b[0] - a[0])
    return tuple(mix(a[n], b[n], k) for n in (1, 2, 3, 4))


def half_at(z, y):
    """The body's half-width at (z, y), outside; 0 above the top or below the keel."""
    keel, chine, shoulder, top = body_at(z)
    if y < keel[1] or y > top[1]:
        return 0.0
    for p, q in ((keel, chine), (chine, shoulder), (shoulder, top)):
        if y <= q[1] and q[1] != p[1]:
            return p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1])
    return top[0]


CANOPY = {
    'spring': 4.95,                                       # the dome springs from the neck's flanks here (y)
    'crown': 6.65,                                        # its crown (y)
    'half': 1.55,                                         # half-width at the spring
    'aft': 7.0,                                           # z of the cockpit's back wall
    'top': 7.6,                                           # the small top panes run from here ...
    'glass': 8.6,                                         # ... to here, where the big side panes begin
    'arch': 9.7,                                          # the big arch the pilot looks out through
    'front': 10.6,                                        # where the dome has bowed down to the nose's top
}
PHI = [0, 0.12, 0.3, 0.55, 0.85, 1.1, 1.35, math.pi / 2]  # the points over the top, shoulder to crown
FLARE = (3.5, 5.4)                                        # the after body's chamfered top rounds into the dome between these z
BOW = 9.8                                                 # where the dome starts to bow down to the nose
BOW_RUN = 1.22                                            # and how far it runs
HEAD = 3.85                                               # a point up the upright flank, level with the side hatch's head
ROWS = [-10.6, -9.0, -7.8, -6.6, -6.0, -4.5, -3.0, -1.5, 0.0, 1.6, 3.5, 3.7, 4.2, 4.8, 5.4, 6.2, 7.0, 7.6, 8.0, 8.18, 8.6, 8.78, 9.25, 9.7, 9.88, 10.1, 10.3, 10.5, 10.72, 10.85, 10.95, 10.985, NOSE_Z]


def dome_at(z):
    """The dome's share of the top at z: 0 the after body's chamfered top, 1 the canopy's dome."""
    return ease((z - FLARE[0]) / (FLARE[1] - FLARE[0]))


def section(z, lines=None, dome=True):
    """One side's outline at z as 12 (x, y), from the keel's edge to the crown: 0 the keel's edge,
    1 the middle of the lower flank, 2 the chine, 3 the flank at HEAD, 4 the shoulder, 5 to 10
    over the top, 11 the crown on x = 0. dome False keeps the after body's chamfered top."""
    keel, chine, shoulder, top = lines or body_at(z)
    y = min(shoulder[1], max(chine[1], HEAD))
    head = mix(chine, shoulder, 0.0 if shoulder[1] == chine[1] else (y - chine[1]) / (shoulder[1] - chine[1]))
    d = dome_at(z) if dome else 0.0
    k = clamp((z - BOW) / BOW_RUN)
    crown = shoulder[1] + (CANOPY['crown'] - shoulder[1]) * max(0.17, math.sqrt(1 - k * k)) if z > BOW else top[1]
    upper = []
    for phi in PHI:
        t = phi / (math.pi / 2)
        flat = mix(shoulder, top, t * 2) if t <= 0.5 else mix(top, (0.0, top[1]), (t - 0.5) * 2)
        arch = (shoulder[0] * max(0.0, math.cos(phi)) ** (2 / 3), shoulder[1] + (crown - shoulder[1]) * math.sin(phi) ** (2 / 3))
        upper.append(mix(flat, arch, d))
    upper[-1] = (0.0, upper[-1][1])
    return [keel, mix(keel, chine, 0.5), chine, head] + upper


def ring(z, lines=None, dome=True):
    """The whole outline at z, 25 (x, y): the keel's middle, up the port side (+x) to the crown,
    down the starboard side and back to the keel's middle."""
    side = section(z, lines, dome)
    port = side[:11]
    return [(0.0, side[0][1])] + port + [side[11]] + [(-x, y) for x, y in reversed(port)] + [(0.0, side[0][1])]


def bow_back(x, y):
    """How far the nose's face and the dome's front are swept back at (x, y): the face is bowed."""
    return 0.49 * (x / NOSE['half']) ** 2 + 0.22 * ((y - 3.25) / 2.1) ** 2


def skin_ring(z, lines=None, dome=True):
    """ring(z) as (x, y, z) on the skin, the bow's sweep taken off z forward of 9.8."""
    k = ease((z - 9.8) / 1.2)
    return [(x, y, z - bow_back(x, y) * k) for x, y in ring(z, lines, dome)]


def stern_z(y):
    """The stern's lower face, z at height y: the shut ramp's line, upright up the flap and raked
    aft up the tread to the overhang."""
    crank_y = DECK + RAMP_FLAP * math.sin(RAMP_SHUT)
    crank_z = AFT_Z - RAMP_FLAP * math.cos(RAMP_SHUT)
    if y <= crank_y:
        return AFT_Z + (crank_z - AFT_Z) * (y - DECK) / (crank_y - DECK)
    return crank_z + (SHUT_Z - crank_z) * min(1.0, (y - crank_y) / (SHUT_Y - crank_y))


# The canopy's glass, as runs of z and of points across one side of section() (4 the shoulder, 11
# the crown): the big side pane, two small panes along the top behind it, the big curved front
# pane over the bow, and the strip at the crown. Between them the dome's heavy frames.
PANES = [
    {'from': 8.78, 'to': 9.7, 'cols': (5, 8)},
    {'from': 7.6, 'to': 8.0, 'cols': (6, 9)},
    {'from': 8.18, 'to': 8.6, 'cols': (6, 9)},
    {'from': 9.88, 'to': 10.95, 'cols': (5, 8)},
    {'from': 9.88, 'to': 10.985, 'cols': (10, 10)},
]
PANE_INSET = 0.118  # how deep the glass sits in its frames
FRAMES_FROM = 7.55  # forward of this, above the shoulder, the skin is the dome's frame

###############
# The nose, the stern, the side hatch
###############

NOSE = {
    'z': NOSE_Z,                                                                         # the face
    'half': 1.5,                                                                         # its half-width
    'low': 1.21,                                                                         # its foot
    'high': 4.95,                                                                        # its top, where the canopy's front pane sits
    'panel': {'half': 0.53, 'low': 1.42, 'high': 4.63, 'deep': 0.165, 'corner': 0.225},  # the recessed panel down its middle
    'cleats': ((0.39, 1.84), (0.39, 2.8), (0.39, 3.6), (0.39, 4.29)),                    # (|x|, y) of the small cleats on the panel, both sides
    'lamps': ((0.34, 1.53), (-0.34, 1.53)),                                              # (x, y) of the two red lamps, recessed in round cups 0.157 in radius
}
STERN = {'z': AFT_Z, 'y': DECK, 'half': 1.3, 'lintel': DECK + 2.3}                       # the stern doorway: leave it open, ramp.js closes it
RAMP = {'half': RAMP_HALF, 'flap': RAMP_FLAP, 'tread': RAMP_TREAD, 'tilt': RAMP_TILT, 'shut': RAMP_SHUT, 'top': (SHUT_Y, SHUT_Z)}
RAMS = {'across': 1.27, 'mount': (3.2, -10.7)}                                           # the rams' mounts on the jambs (y, z) at x = +-across: keep them clear
VENTS = {'x': 1.58, 'y': DECK + 0.25, 'z': AFT_Z - 0.06}                                 # ramp.js's steam vents either side of the doorway: keep the face flat there

HATCH_LIP = (4.12, 0.165)                                                                # the door's and its leaf's lip: how far along, how far off the door's face
HATCH_TILT = math.asin(DECK / math.hypot(*HATCH_LIP)) + math.atan2(HATCH_LIP[1], HATCH_LIP[0])
HATCH = {
    'x': 2.1,                                                                            # the flat upright plate the hatch sits in (port)
    'y': DECK,                                                                           # its sill: the hinge
    'from': 1.72,                                                                        # the opening, z
    'to': 3.6,
    'high': 2.1,
    'chamfer': 0.35,                                                                     # the octagon's corners
    'inner': 1.66,                                                                       # x of the back of the passage behind it
    'drop': math.pi / 2 + HATCH_TILT,                                                    # how far the door turns down about its sill (about 122 degrees)
    'slide': 2.1 - 0.055,                                                                # how far the leaf slides out along the door
    'reach': HATCH_LIP[0] * math.cos(HATCH_TILT) + HATCH_LIP[1] * math.sin(HATCH_TILT),  # how far out from the flank its lip lands
}
HATCH_MID = (HATCH['from'] + HATCH['to']) / 2
HATCH_PIVOT = (HATCH['x'], HATCH['y'], HATCH_MID)
BAY = {'from': 1.6, 'to': 3.7, 'low': DECK - 0.18, 'high': DECK + 2.1 + 0.12}            # the flat bay in the port flank round the hatch


def octagon(grow=0.0):
    """The side hatch's opening as 8 (z, y) in the bay's plane, grow out from its edge."""
    z0, z1, y0, y1, c = HATCH['from'] - grow, HATCH['to'] + grow, HATCH['y'] - grow, HATCH['y'] + HATCH['high'] + grow, HATCH['chamfer']
    return [(z0 + c, y0), (z1 - c, y0), (z1, y0 + c), (z1, y1 - c), (z1 - c, y1), (z0 + c, y1), (z0, y1 - c), (z0, y0 + c)]


###############
# The engines, the pylons, the cannons, the fittings on top
###############

ENGINE = {'x': 5.0, 'y': 7.58, 'r': 1.76, 'lip': 3.6, 'exit': -6.6}                                    # both drums' axes are at (+-x, y), along z
ENGINE_FAN = ENGINE['lip'] - 1.32                                                                      # z of the fan's face, deep in the intake
_R = ENGINE['r']
_E = ENGINE['exit']
_L = ENGINE['lip']
# The drum's outline (z, r) from the nozzle's lip forward to the intake's: the lamps' annulus at
# the nozzle's end, its collar, the narrower after section stepped down from the fat forward
# barrel, four raised bands (the widest, r + 0.1, sets the ship's height: 9.44), the intake's
# rounded lip turning in to its throat.
DRUM = [
    (_E, 0.95), (_E, 1.21), (_E + 0.15, 1.23), (_E + 0.62, 1.28),
    (_E + 1.19, 1.41), (-4.45, _R - 0.23), (-4.15, _R - 0.14), (-3.6, _R - 0.18),
    (-3.52, _R - 0.28), (-2.8, _R - 0.2), (-2.62, _R - 0.06),
    (-2.5, _R), (-2.25, _R), (-2.2, _R + 0.07), (-1.55, _R + 0.07), (-1.5, _R),
    (0.05, _R), (0.1, _R + 0.07), (0.75, _R + 0.07), (0.8, _R + 0.01),
    (2.15, _R + 0.01), (2.2, _R + 0.1), (2.95, _R + 0.1), (3.0, _R + 0.02),
    (_L - 0.28, _R), (_L - 0.08, _R - 0.1), (_L, _R - 0.26), (_L - 0.03, _R - 0.38),
]
BANDS = ((-2.2, -1.55), (0.1, 0.75), (2.2, 2.95))                                                      # z of the three raised bands on the fat barrel
NOZZLE = {'r': 0.95, 'lip': 1.21, 'core': (_E + 0.99, 0.3)}                                            # the nozzle's mouth, its lip, the core's disc (z, r)
RING_LAMPS = ((_E - 0.006, 1.05, 1.19, 18), (_E + 0.64, 0.57, 0.67, 24), (_E + 0.85, 0.39, 0.46, 16))  # (z, r0, r1, count) facing aft
RIM = (_L + 0.005, 1.41, 1.50)                                                                         # the intake's white rim (z, r0, r1), facing forward

# The pylons: thick gull-wing slabs from the after body's shoulders up to the drums' inner
# flanks. 'at' is (x, y) of the slab's middle, port side (mirror for starboard), 'from' and 'to'
# its chord in z; it lifts 0.12 in its middle; its ends are sunk in the body and the drum.
PYLON = {
    'root': {'at': (2.51, 5.84), 'from': 4.2, 'to': -8.0, 'thick': 1.68},
    'tip': {'at': (4.18, 6.48), 'from': 2.38, 'to': -5.66, 'thick': 1.28},
}

CANNON = {'x': 1.65, 'y': 3.57, 'mount': 9.0, 'breech': 9.6, 'muzzle': 12.9, 'r': 0.104}  # the muzzle sets the ship's length forward
CANNON_LINE = (CANNON['x'] + 0.3, CANNON['y'] + 0.05)                                     # (|x|, y) of each barrel's axis
TURRET = {'r': 0.9, 'from': 1.36, 'to': CANNON['x'] + 0.51}                               # the round mount on each cheek: its radius, and |x| it runs between

TUBE_R = 0.135  # the twin tubes along the top's edges
TUBE_ZS = (7.0, 6.2, 5.4, 4.8, 4.2, 3.5, 2.6, 1.6, 0.4)


def tube_path(side=1):
    """A top tube's middle line, canopy to pylon root, on the side given (1 port, -1 starboard)."""
    path = []
    for z in TUBE_ZS:
        lines = body_at(z)
        edge = mix(lines[3], section(z, lines)[8], dome_at(z))
        path.append((side * (edge[0] + 0.06), edge[1] + 0.1, z))
    return path


SLOT = {'z': -2.5, 'half': 0.48, 'long': 1.05, 'rim': 0.05}                                                # the racetrack fitting flush on the spine between the pylons
QUARTER = {'a': (2.82, 3.25, -9.35), 'b': (3.12, 3.25, -10.55), 'r': 0.3, 'bracket': (2.42, 3.25, -9.75)}  # the banded cylinder on the port quarter

###############
# The landing gear
###############

# (name, pad (x, z) on the deck, the pad's half (wide, long), root where the strut meets the belly
# and folds into it). The pads stand ON the deck: their soles at y = 0.
LEGS = [
    ('nose', (0.0, 9.66), (0.59, 0.82), (0.0, 1.82, 8.91)),
    ('port_mid', (4.53, -0.08), (0.72, 0.95), (1.62, 1.53, -0.4)),
    ('star_mid', (-4.53, -0.08), (0.72, 0.95), (-1.62, 1.53, -0.4)),
    ('port_aft', (4.68, -8.66), (0.75, 1.0), (1.61, 2.12, -8.2)),
    ('star_aft', (-4.68, -8.66), (0.75, 1.0), (-1.61, 2.12, -8.2)),
]
PAD_THICK = 0.13
GEAR_SWING = 75.6  # degrees a leg swings up as it folds (the page shrinks it into its well too)


def knee(name):
    """Where a leg cranks: the upper strut runs root to knee, the lower knee to the pad."""
    _, pad, _, root = next(leg for leg in LEGS if leg[0] == name)
    side = (pad[0] > 0) - (pad[0] < 0)
    if side:
        return (pad[0] - side * 0.67, root[1] * 0.73, pad[1] + 0.45)
    return (0.0, root[1] * 0.72, pad[1] - 0.2)


def well(name):
    """A gear well's door in the keel under a leg: (x, z of its middle, half wide, half long)."""
    _, pad, _, root = next(leg for leg in LEGS if leg[0] == name)
    return (root[0] * 0.74, root[2], 0.38 if pad[0] else 0.42, 0.85)


###############
# Nodes, parts, budget
###############

NODES = [                                                                     # (name, pivot, parent): parents first
    ('body', (0, 0, 0), None),
    ('side_hatch', HATCH_PIVOT, 'body'),                                      # the port door: turns about z down on its sill
    ('side_leaf', HATCH_PIVOT, 'side_hatch'),                                 # the leaf stowed on it: slides out along the door (its +y shut)
    ('well_doors', (0, 0, 0), 'body'),                                        # the wells' doors: the page shows them only with the gear up
]
for _name, _pad, _half, _root in LEGS:
    NODES.append(('gear_' + _name, _root, 'body'))                            # a leg folds about its root
    NODES.append(('pad_' + _name, (_pad[0], 0.0, _pad[1]), 'gear_' + _name))  # its flat pad: hidden for the ice fit
    NODES.append(('ski_' + _name, (_pad[0], 0.0, _pad[1]), 'gear_' + _name))  # its ski: shown for the ice fit only

PARTS = ['body', 'engines', 'fittings', 'gear']
SHARES = {'body': 13500, 'engines': 11000, 'fittings': 6500, 'gear': 5000}  # triangles; 36000 of the 40000
BUDGET = 40000

###############
# Previews
###############

_SWING = GEAR_SWING
FAR = 0.06             # the far version (build.py --far): how many metres it may be off
EXACT = ('POSITION',)  # packed without rounding: the ship's code and its tests measure the model to a hair's breadth

POSES = {
    'gear-up': {'gear_nose': ('x', -_SWING), 'gear_port_mid': ('z', _SWING), 'gear_star_mid': ('z', -_SWING), 'gear_port_aft': ('z', _SWING), 'gear_star_aft': ('z', -_SWING)},
    'hatch-open': {'side_hatch': ('z', -math.degrees(HATCH['drop'])), 'side_leaf': ('y', 0, (0, HATCH['slide'], 0))},
}
VIEWS = {                                                # name: (camera, target, fov degrees), matched to the reference frames
    'ref01': ((17.0, 1.8, 19.0), (0.5, 4.3, 0.5), 38),   # frame 01: landed, front three-quarter on the port side
    'ref03': ((0.0, 1.2, 30.0), (0.0, 5.2, 0.0), 32),    # frame 03: head-on, the engines out on their pylons
    'ref05': ((-26.0, 9.0, 8.0), (0.0, 4.6, 0.0), 30),   # frame 05: the starboard profile, nose to the right
    'ref07': ((1.5, 42.0, 0.3), (0.0, 4.0, 0.2), 32),    # frame 07: the planform from above
    'ref14': ((1.5, 2.0, -27.0), (0.0, 3.8, -8.0), 35),  # frame 14: the stern from behind, landed
    'ref12': ((11.0, 1.8, 4.5), (2.1, 2.7, 2.6), 42),    # frames 12 and 08: the side hatch and the paint round it
}
