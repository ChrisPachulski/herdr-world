# The Kestrel's hull as Blender builds it: the frame, every measure two parts share, the nodes the
# page turns, the paints, the parts and the views. Taken from today's code-built hull
# (../plan.js, ../hull.js, ../boarding.js), so the new hull keeps its bounds, its stance on the
# deck and every point the page relies on. Each part (body.py, canopy.py, wings.py, tail.py,
# gear.py beside this file) builds to these and to nothing else, so the parts meet.
#
# The frame is the contract's (../../contract.md): metres, +z the nose, +y up, the deck at y = 0,
# the ship centred on x = 0, +x the ship's own left (the side the owner boards from).
#
# REST: every node is modelled as today's hinge group stands at rotation 0: the canopy shut, the
# cargo door shut, the gear doors shut, the ladder stowed along -z in its bay with its bay door
# shut, the wing grip sunk, the legs down; the kick steps alone are modelled folded OUT (today
# rotation 0 is out, a quarter turn about z is folded flush). POSES['berth'] is the ship as it
# stands in the hangar (gear doors open, kick steps folded): preview with --pose berth.
import math

try:
    from mathutils import Vector
except ImportError:  # read outside Blender (a check, a test)
    Vector = tuple

BUDGET = 40000
SHARES = {'body': 12500, 'canopy': 6000, 'wings': 8500, 'tail': 7000, 'gear': 6000}  # triangles a part may spend
PARTS = ['body', 'canopy', 'wings', 'tail', 'gear']

# The hull's own box, which must not change (../../sizes.json: fore 7.95, aft 7.35, tall 5.17).
# sizes.json's half width 7.55 is wider than the hull (6.75): the page's own tip lamps are in it.
BOUNDS = {'fore': 7.95, 'aft': 7.35, 'half': 6.75, 'tall': 5.17}

PAINTS = {                                         # name: ((r, g, b), roughness, metalness)
    'hull': ((0.83, 0.84, 0.82), 0.42, 0.0),       # the white painted skin: body top, wings, nacelles, gear doors' outside
    'plate': ((0.58, 0.60, 0.63), 0.50, 0.0),      # grey painted panels: access doors, the odd plate, the struts' paint
    'seam': ((0.10, 0.10, 0.11), 0.70, 0.0),       # the skin under the plates, seen in the seams
    'accent': ((0.80, 0.19, 0.03), 0.40, 0.0),     # the operator's orange: fins, tip tanks
    'shield': ((0.020, 0.023, 0.028), 0.72, 0.0),  # heat-shield tiles under the body, gloves and inner wings
    'grout': ((0.008, 0.009, 0.011), 0.85, 0.0),   # the gaps between the tiles
    'glare': ((0.008, 0.009, 0.011), 0.80, 0.0),   # matt black: the anti-glare panel's frame, the canopy's frames
    'dark': ((0.027, 0.033, 0.040), 0.75, 0.0),    # recesses, vents, wells, the duct's throat, rubber seals
    'tyre': ((0.012, 0.012, 0.013), 0.92, 0.0),    # tyres, the ladder's feet and treads
    'glass': ((0.03, 0.09, 0.13), 0.04, 0.0),      # the canopy and the windscreen: tinted, the page draws it see-through
    'metal': ((0.27, 0.30, 0.33), 0.38, 1.0),      # bare metal: hinges, latches, lips, clamps, torque links
    'bright': ((0.88, 0.89, 0.90), 0.12, 1.0),     # polished: the oleo pistons, the pitot, the intake lips
    'heat': ((0.21, 0.17, 0.14), 0.45, 1.0),       # heat-stained metal: the nozzle petals, the lift ports' rims
    'soot': ((0.012, 0.011, 0.010), 0.95, 0.0),    # the nozzles' and the lift ports' insides
    'structure': ((0.21, 0.24, 0.27), 0.70, 0.2),  # grey primed structure: the cargo door's inside, the wells, the bays
    'yellow': ((0.88, 0.54, 0.03), 0.50, 0.0),     # the ladder's rails and the grab handles, painted to be seen
}
# No lamp paint: the nav lamps, strobes, beacons and the landing lamp change with what the ship is
# doing and stay the page's (../markings.js); the hull only makes their recesses and housings.

###############
# The body
###############

# Stations from tail to nose (plan.js BODY): z, half-width at the widest line, height of the widest
# line, top, belly, and the superellipse's power above and below that line.
BODY = [
    (-7.10, 0.42, 2.62, 2.95, 2.30, 2.2, 2.4),
    (-6.40, 0.80, 2.58, 3.32, 1.95, 2.2, 2.6),
    (-5.40, 1.18, 2.52, 3.70, 1.50, 2.2, 2.8),
    (-4.40, 1.38, 2.48, 3.84, 1.34, 2.2, 3.0),
    (-2.60, 1.46, 2.46, 3.88, 1.28, 2.2, 3.0),
    (-0.50, 1.44, 2.48, 3.88, 1.28, 2.2, 3.0),
    (0.60, 1.32, 2.56, 3.80, 1.30, 2.0, 3.0),
    (1.25, 1.20, 2.70, 3.64, 1.34, 1.7, 3.0),
    (2.20, 1.14, 2.80, 2.92, 1.38, 8.0, 3.0),
    (3.40, 1.08, 2.80, 2.94, 1.44, 8.0, 2.8),
    (4.30, 0.94, 2.72, 3.06, 1.52, 3.0, 2.6),
    (5.20, 0.74, 2.54, 3.00, 1.64, 2.4, 2.4),
    (6.20, 0.50, 2.40, 2.76, 1.88, 2.2, 2.2),
    (7.00, 0.24, 2.30, 2.50, 2.08, 2.0, 2.0),
    (7.40, 0.02, 2.28, 2.30, 2.26, 2.0, 2.0),
]
NOSE = 7.40             # the nose cone's tip
TAIL = -7.10            # the tail cap, between the nozzles
PITOT_TIP = 7.95        # the probe's tip: the hull's foremost point
PITOT_Y = 2.28          # on the nose tip's middle
HOLD_Z = (-5.10, 1.05)  # the hold inside: between these the skin is never inside the stations' line
RAIL = 2.86             # the canopy rail and the cockpit's sill
SHIELD_Y = 2.30         # about where white paint gives way to the tiles on the body side (the lower half)


def section_at(z):
    """The body's section at z, straight between the stations as the page's rooms have it:
    {z, hw, mid, top, belly, pa, pb}."""
    rows = BODY
    if z <= rows[0][0]:
        row = rows[0]
    elif z >= rows[-1][0]:
        row = rows[-1]
    else:
        i = next(k for k in range(1, len(rows)) if rows[k][0] > z)
        a, b = rows[i - 1], rows[i]
        k = (z - a[0]) / (b[0] - a[0])
        row = tuple(a[j] + (b[j] - a[j]) * k for j in range(7))
    return dict(zip(('z', 'hw', 'mid', 'top', 'belly', 'pa', 'pb'), (z,) + tuple(row[1:])))


def width_at(z, y):
    """The body's half-width at height y and station z (0 over the top and under the belly)."""
    s = section_at(z)
    if y >= s['top'] or y <= s['belly']:
        return 0.0
    up = y >= s['mid']
    t = (y - s['mid']) / (s['top'] - s['mid']) if up else (s['mid'] - y) / (s['mid'] - s['belly'])
    p = s['pa'] if up else s['pb']
    return s['hw'] * (1 - t ** p) ** (1 / p)


def body_point(z, u, off=0.0):
    """A point of the body's skin at station z, u radians round from the top toward +x (as
    shipkit's sections count it: pi / 2 the widest line on +x, pi the belly), raised off along
    the outward normal."""
    s = section_at(z)
    sn, cs = math.sin(u), math.cos(u)
    up = cs >= 0
    p = s['pa'] if up else s['pb']
    ry = (s['top'] - s['mid']) if up else (s['mid'] - s['belly'])
    sx = math.copysign(abs(sn) ** (2 / p), sn)
    sy = math.copysign(abs(cs) ** (2 / p), cs)
    x, y = s['hw'] * sx, s['mid'] + ry * sy
    if off:
        nx = math.copysign(abs(sx) ** (p - 1), sn) / max(s['hw'], 1e-6)
        ny = math.copysign(abs(sy) ** (p - 1), cs) / max(ry, 1e-6)
        length = math.hypot(nx, ny) or 1.0
        x, y = x + off * nx / length, y + off * ny / length
    return Vector((x, y, z))


def body_surface(u, v, off=0.0):
    """The body's skin for shipkit.plated() and kit.shell(): u the angle from the top toward +x,
    v the station z."""
    return body_point(v, u, off)


def body_ring(z, segments=48, off=0.0):
    """A ring of points round the body at z, from the top toward +x: loft the body through these."""
    return [body_point(z, math.tau * j / segments, off) for j in range(segments)]


def angle_at(z, y):
    """The angle u on +x at which the skin is at height y."""
    s = section_at(z)
    up = y >= s['mid']
    p = s['pa'] if up else s['pb']
    ry = (s['top'] - s['mid']) if up else (s['mid'] - s['belly'])
    t = min(1.0, abs(y - s['mid']) / ry)
    return math.acos(math.copysign(t ** (p / 2), y - s['mid']))


def belly_at(z, x):
    """The skin's height under |x| at z."""
    s = section_at(z)
    k = min(1.0, abs(x) / s['hw'])
    return s['mid'] - (s['mid'] - s['belly']) * (1 - k ** s['pb']) ** (1 / s['pb'])


def top_at(z, x):
    """The skin's height over |x| at z."""
    s = section_at(z)
    k = min(1.0, abs(x) / s['hw'])
    return s['mid'] + (s['top'] - s['mid']) * (1 - k ** s['pa']) ** (1 / s['pa'])


# The cockpit's well: the body is open on top between these (the canopy part closes it); the tub
# inside is the page's (../cockpit.js). The body part cuts the well a little larger than the tub
# so nothing of the hull lies in a face of it.
COCKPIT_OPEN_Z = (1.30, 3.55)                                       # the canopy's aft frame to the windscreen's arch
COCKPIT_WELL = {'x': 0.90, 'floor': 2.22, 'z': (1.16, 3.94)}        # the tub: half-width 0.86, floor 2.28, bulkhead 1.20, footwell 3.90
SEAT_EYE = (0.44, 3.32, 2.25)                                       # the owner's eye in the left seat, looking toward +z
SPINE = {'z': (-4.30, -0.40), 'half': 0.62}                         # the dorsal hatch's two doors along the hump's top
LIFTS = [(0.55, -1.2), (-0.55, -1.2), (0.55, -3.8), (-0.55, -3.8)]  # the belly lift ports, (x, z); the page lights them
LIFT_R = 0.16                                                       # a lift port's radius
RCS = [(0.30, 2.42, 6.4), (-0.30, 2.42, 6.4)]                       # the nose's attitude ports; the page lights them

###############
# The canopy and the cargo door
###############

BUBBLE = [  # the canopy: z, half-width at the rail, rail, crown
    (1.30, 0.80, RAIL, 3.60),
    (1.90, 0.88, RAIL, 3.70),
    (2.45, 0.90, RAIL, 3.72),
    (3.00, 0.90, RAIL, 3.69),
    (3.55, 0.88, RAIL, 3.62),
]
ARCH = 2.3                                                                            # the canopy's section: a superellipse of this power
WINDSCREEN = {'base': (4.30, 0.80, 3.06), 'arch': (3.55, 0.88, 3.62), 'post': 0.035}  # (z, half-width, crown)
BOW = 1.62                                                                            # the canopy's one bow, behind the headboxes
CANOPY_HINGE = (-0.90, RAIL, 0.0)                                                     # along z on the -x rail; the page turns the node about z
CANOPY_OPEN = 94.5                                                                    # degrees, swung over to -x
CANOPY_HINGES_Z = (1.75, 3.15)                                                        # the two hinge arms
CANOPY_LATCHES_Z = (1.95, 3.05)                                                       # the two latches on the +x rail
CANOPY_STAY = {'from': (-0.98, RAIL + 0.03, 1.42), 'to_u': 2.25, 'to_z': 1.35}        # the page's own telescoping stay: keep both ends clear

CARGO = {'z': (-3.80, -2.30), 'sill': 1.72, 'head': 3.25}  # the cargo door on +x: its band, its sill and its head
CARGO_MID = (CARGO['z'][0] + CARGO['z'][1]) / 2
CARGO_HINGE = (width_at(CARGO_MID, CARGO['head']), CARGO['head'], CARGO_MID)   # along z on the door's head
CARGO_OPEN = 100.3                                                             # degrees, up and out
CARGO_POCKET = {'x': -0.64, 'floor': 1.60, 'roof': 3.40, 'z': (-3.92, -2.18)}  # the dark box seen through the open door, to the far wall

###############
# The wing
###############

WING = {'root': 1.0, 'tip': 6.45, 'fairing': 6.75, 'le': (2.15, 0.88), 'te': (-1.75, -0.62), 'top': 1.62,
        'thick': (0.34, 0.13), 'dihedral': 0.07, 'flap': (0.08, 0.5), 'elevon': (0.52, 0.94), 'hinge': 0.26}
ABOVE = 0.58    # the share of the thickness over the chord line
PLATEAU = 0.32  # the top is level from the leading edge back to this share of the chord


def _span(x):
    return (abs(x) - WING['root']) / (WING['tip'] - WING['root'])


def le_at(x):
    return WING['le'][0] + (WING['le'][1] - WING['le'][0]) * _span(x)


def te_at(x):
    return WING['te'][0] + (WING['te'][1] - WING['te'][0]) * _span(x)


def wing_top(x):
    return WING['top'] + WING['dihedral'] * (abs(x) - WING['root'])


def wing_thick(x):
    return WING['thick'][0] + (WING['thick'][1] - WING['thick'][0]) * min(1.0, max(0.0, _span(x)))


def wing_bottom(x):
    return wing_top(x) - wing_thick(x)


def wing_y(x, f, lower=False):
    """The wing's height at |x|, chord share f from the leading edge (0) to the trailing edge (1):
    the top level at wing_top from 6 % to PLATEAU (the walkway lies on it), the leading edge round,
    the trailing edge sharp on the chord line."""
    top, thick = wing_top(x), wing_thick(x)
    chord = top - ABOVE * thick
    nose = math.sqrt(min(1.0, max(0.0, f) / 0.06))
    if not lower:
        fall = 0.0 if f <= PLATEAU else ((f - PLATEAU) / (1 - PLATEAU)) ** 1.6
        return chord + (top - chord) * nose * (1 - fall)
    back = 0.0 if f <= 0.45 else ((f - 0.45) / 0.55) ** 1.4
    return chord - (chord - (top - thick)) * nose * (1 - back)


TANK = {'x': 6.60, 'r': 0.15, 'y': wing_top(6.45) - ABOVE * wing_thick(6.45), 'nose': le_at(6.45) + 0.34, 'tail': te_at(6.45) - 0.14}
TIP_LAMP = (TANK['x'] + 0.117, TANK['y'], TANK['nose'] + 0.15 * (TANK['tail'] - TANK['nose']))  # the lamp recess on each tank's nose, outboard; mirrored on -x

# The root glove, the trunk and the nacelle on each side are one run of rings (hull.js POD), given
# here for +x (mirror for -x): z, inner x, outer x, bottom, top, the section's power. The wings part
# builds it from the intake's lip aft to POD_JOINT, the tail part from POD_JOINT aft; both end on
# that ring exactly, and a band covers the joint.
GLOVE = {'x': 2.0, 'fore': 2.85, 'low': 1.24}
INTAKE = {'x': (1.10, 1.86), 'y': (1.33, 1.62), 'lip': 0.03, 'splitter': 0.06}
SLANT = (GLOVE['fore'] - le_at(GLOVE['x'])) / (GLOVE['x'] - WING['root'])  # the mouth's rake: z falls this much a metre outboard
LIP = GLOVE['fore'] - (sum(INTAKE['x']) / 2 - WING['root']) * SLANT        # the lip's front at the mouth's middle
NACELLE = {'x': 1.30, 'y': 2.05, 'r': 0.48, 'z0': -3.6, 'z1': -7.05}
NOZZLE = {'r': 0.42, 'throat': 0.24, 'long': 0.55, 'petals': 12}  # the exit at NACELLE z1; the page's flame sits in it
UNDER = CARGO['sill'] - 0.04                                      # the trunk keeps under the cargo door's sill
POD = [
    (LIP - 0.05, 1.07, 1.89, 1.30, 1.65, 2.4),  # the lip's outside (raked by SLANT)
    (LIP - 0.42, 0.99, 1.95, 1.28, 1.64, 2.6),  # (raked)
    (1.60, 0.85, 2.00, 1.24, 1.60, 3.0),        # (half raked)
    (0.00, 0.75, 2.03, 1.24, 1.58, 3.0),
    (-1.75, 1.00, 1.68, 1.23, UNDER, 3.0),  # POD_JOINT: the wing's trailing edge at the root
    (-3.40, 0.96, 1.66, 1.30, UNDER + 0.01, 3.0),
    (-3.90, 0.94, 1.70, 1.36, UNDER + 0.05, 2.8),
    (-4.55, 0.84, 1.76, 1.55, 2.41, 2.3),
    (-5.20, 0.82, 1.78, 1.57, 2.53, 2.0),
    (-6.50, 0.845, 1.755, 1.595, 2.505, 2.0),  # the nozzle's root: NACELLE z1 + NOZZLE long
]
POD_JOINT = -1.75


def pod_stations(z0, z1):
    """The pod's rings between z0 and z1 as shipkit.fuselage() stations, on +x."""
    return [{'z': z, 'rx': (b - a) / 2, 'ry': (t - lo) / 2, 'cx': (a + b) / 2, 'cy': (lo + t) / 2, 'n': n}
            for z, a, b, lo, t, n in POD if z0 - 1e-6 <= z <= z1 + 1e-6]


FIN = {'at': (1.02, 3.42), 'cant': 0.35, 'outline': ((-4.2, 0.0), (-6.95, 0.0), (-7.35, 1.85), (-6.35, 1.85)), 'thick': 0.16, 'rudder': 0.32}


def fin_point(side, across, up, z):
    """A point of a fin's own frame (across its thickness, up its span from the root, z along the
    ship) in the hull's coordinates; side +1 the +x fin, -1 the -x."""
    c, s = math.cos(FIN['cant']), math.sin(FIN['cant'])
    return Vector((side * (FIN['at'][0] + up * s + across * c), FIN['at'][1] + up * c - across * s, z))


###############
# The landing gear
###############

# Where each wheel stands on the deck, and the top of each strut: the pivot its node turns about.
NOSE_WHEEL = {'at': (0.0, 5.30), 'r': 0.28, 'w': 0.19}
MAIN_WHEEL = {'at': (2.45, -0.95), 'r': 0.37, 'w': 0.25}                      # the +x main; the -x by mirroring
NOSE_LEG = (0.0, 1.72, 5.32)                                                  # the strut's top, in the nose well
MAIN_LEG = (2.255, 1.48, -0.83)                                               # the strut's top, under the wing; the wheel is outboard of it on a stub axle
NOSE_WELL = {'x': 0.17, 'z': (4.82, 5.60), 'roof': 2.00}                      # the body part cuts it; the gear part lines it and hangs its two doors
MAIN_WELL = {'x': (1.38, 2.60), 'z': (-1.33, -0.57), 'roof_under_top': 0.07}  # the wings part cuts it up to 7 cm under the wing's top
MAIN_DOOR_X = (1.38, 1.92)                                                    # the main door's leaf, hinged on its outboard edge
NOSE_DOOR_L = (NOSE_WELL['x'], belly_at(5.21, NOSE_WELL['x']) - 0.006, 5.21)
MAIN_DOOR_L = (MAIN_DOOR_X[1], 1.23, -0.95)
DOOR_OPEN = {'nose': 84.6, 'main': 86.4}  # degrees about z; +x doors positive, -x negative

###############
# The way aboard
###############

LADDER = {'x': 3.0, 'half': 0.21, 'hinge': (3.0, 1.62, 1.70), 'foot': 2.55, 'rungs': 6, 'bay': (0.62, 1.70), 'sections': (1.0, 1.0)}
LADDER_LONG = math.hypot(LADDER['foot'] - LADDER['hinge'][2], LADDER['hinge'][1])                             # 1.83: hinge to feet, down
LADDER_DOWN = -119.6                                                                                          # degrees about x: stowed it lies along -z from the hinge
LADDER_SLIDE = LADDER_LONG - LADDER['sections'][0]                                                            # 0.83: the lower section slides this far along the ladder's own -z
LADDER_BAY_X = (LADDER['x'] - LADDER['half'] - 0.04, LADDER['x'] + LADDER['half'] + 0.04)                     # the bay the wings part cuts under the +x wing
BAY_DOOR = (LADDER_BAY_X[1], wing_bottom(LADDER_BAY_X[1]) - 0.01, (LADDER['bay'][0] + LADDER['bay'][1]) / 2)  # hinged on its outboard edge
BAY_OPEN = 100.3
WALKWAY = {'x': (1.12, 3.22), 'z': (0.95, 1.693)}                                                              # on the +x wing's top: kept flat and bare for the page's non-slip marking
KICK = [{'x': (1.12, 1.42), 'z': (1.69, 2.05), 'y': 2.04}, {'x': (1.12, 1.42), 'z': (2.05, 2.40), 'y': 2.45}]  # the owner's feet land on these
KICK_HINGE = [(k['x'][0], k['y'], (k['z'][0] + k['z'][1]) / 2) for k in KICK]
SILL = {'x': (0.88, 1.12), 'z': (1.70, 2.60), 'y': RAIL}  # the landing on the coaming the owner steps over
GRIP = (2.68, wing_top(3.0), 1.45)                        # the grab handle that rises 0.5 m out of the wing at the ladder's head
RAIL_GRIP = (1.0, RAIL + 0.08, 2.75)                      # the fixed grab handle on the canopy rail by the sill

# Faces the page draws its markings on (../markings.js casts each picture onto the skin as built
# and lays it 6 mm proud): keep them free of fittings and of relief over 4 mm, and no seam wider
# than 8 mm across them. (x0, x1, y0, y1, z0, z1), +x side; the -x side the same unless said.
MARKS = {
    'wordmark': (1.2, 1.5, 2.70, 3.20, -2.25, -0.45),    # the operator's name on the hump, both sides
    'registration': (0.5, 0.9, 1.95, 2.40, 4.60, 5.70),  # KS-07 on the nose, both sides
    'stencils': (0.9, 1.3, 1.90, 2.82, 1.60, 4.20),      # rescue arrow, warning triangle, chevron, placards, the crew's roles
    'antiglare': (-0.75, 0.75, 2.50, 3.10, 4.30, 7.00),  # the black panel over the nose
    'walkway': (1.12, 3.22, 1.60, 1.80, 0.95, 1.70),     # +x wing only; NO STEP on both wings' tops outboard
    'beware': (1.6, 1.8, 1.90, 2.30, -6.40, -5.60),      # BEWARE OF BLAST on each nacelle's outer side, and by the nose ports
}
# The fins' faces too (the registration outside, the operator inside): plain between the leading
# edge's cap and the rudder's hinge line.

###############
# Nodes, poses and views
###############

NODES = [                                  # (name, pivot, parent): parents first
    ('body', (0, 0, 0), None),             # everything fixed: body, wings, tail, windscreen, wells
    ('canopy', CANOPY_HINGE, 'body'),      # turns about z on the -x rail
    ('cargo', CARGO_HINGE, 'body'),        # turns about z on its head
    ('door_nose_l', NOSE_DOOR_L, 'body'),  # the gear doors: each turns about z on its outboard edge
    ('door_nose_r', (-NOSE_DOOR_L[0], NOSE_DOOR_L[1], NOSE_DOOR_L[2]), 'body'),
    ('door_main_l', MAIN_DOOR_L, 'body'),
    ('door_main_r', (-MAIN_DOOR_L[0], MAIN_DOOR_L[1], MAIN_DOOR_L[2]), 'body'),
    ('gear_nose', NOSE_LEG, 'body'),  # the legs: the page folds each into its well
    ('gear_left', MAIN_LEG, 'body'),
    ('gear_right', (-MAIN_LEG[0], MAIN_LEG[1], MAIN_LEG[2]), 'body'),
    ('ladder', LADDER['hinge'], 'body'),          # the upper section: turns about x
    ('ladder_lower', LADDER['hinge'], 'ladder'),  # slides along the ladder's own -z
    ('ladder_bay', BAY_DOOR, 'body'),             # the bay's door: turns about z
    ('kick_0', KICK_HINGE[0], 'body'),            # the kick steps: each turns about z on the body side
    ('kick_1', KICK_HINGE[1], 'body'),
    ('grip', GRIP, 'body'),  # rises along y
]

BERTH = {
    'door_nose_l': ('z', DOOR_OPEN['nose']), 'door_nose_r': ('z', -DOOR_OPEN['nose']),
    'door_main_l': ('z', DOOR_OPEN['main']), 'door_main_r': ('z', -DOOR_OPEN['main']),
    'kick_0': ('z', 90), 'kick_1': ('z', 90),
}
FAR = 0.02  # the far version (build.py --far): how many metres it may be off

POSES = {  # {pose: {node: (axis, degrees[, slide])}}, previews only
    'berth': BERTH,
    'gear-up': {'gear_nose': ('x', 90), 'gear_left': ('z', -90), 'gear_right': ('z', 90), 'kick_0': ('z', 90), 'kick_1': ('z', 90)},
    'canopy-open': dict(BERTH, canopy=('z', CANOPY_OPEN)),
    'cargo-open': dict(BERTH, cargo=('z', CARGO_OPEN)),
    'boarding': dict(BERTH, canopy=('z', CANOPY_OPEN), ladder=('x', LADDER_DOWN), ladder_lower=('x', 0, (0, 0, -LADDER_SLIDE)),
                     ladder_bay=('z', BAY_OPEN), kick_0=('z', 0), kick_1=('z', 0), grip=('y', 0, (0, 0.5, 0))),
}

VIEWS = {                                                     # {name: (camera, target, fov degrees)}, each matching a reference frame
    'ref-front34': ((9.5, 1.7, 13.5), (0.0, 2.2, 1.0), 35),   # frames 01, 07: front three-quarter from the left, standing
    'ref-rear34': ((8.5, 1.8, -12.5), (0.6, 2.4, -3.5), 35),  # frame 02 (and 25 with --pose cargo-open): nacelle, fins, cargo door
    'ref-below': ((7.0, 0.25, 6.0), (0.0, 2.0, -1.0), 50),    # frame 05: the underside, the gear and its doors
    'ref-canopy': ((5.2, 2.6, 7.4), (0.2, 2.9, 2.6), 40),     # frames 07, 19, 28: canopy, rail, intake, nose leg, close
    'ref-astern': ((0.0, 2.6, -18.0), (0.0, 2.6, -5.0), 35),  # frame 10: dead astern, the nozzles and the tail
    'ref-nosegear': ((3.2, 1.0, 7.4), (0.0, 1.1, 5.2), 45),   # frame 19: the nose leg and its well, close
}
