# The Wasp's hull as Blender builds it: the frame, every measure two parts share, the nodes the page
# moves, the paints, the parts and the cameras. Metres, the contract's frame: +z the nose, +y up,
# the deck at y = 0, the ship centred on x = 0, +x port (the pilot's left). Every number is today's
# hull's (plan.js, kit.js, hull.js, aboard.js, bays.js beside this folder), so the Blender hull keeps
# its bounds, its stance, and every point the page relies on. Parts build in ship coordinates; a
# node's pivot is where the page turns it. The model is written parked: gear down, gear doors
# hanging open, canopy, hatch and cowl shut, ladder, chocks and covers in place.
import math

TAU = math.tau
SQUARE = 2.6  # the pod's section: |x / hw|^2.6 + |y / h|^2.6 = 1, fuller in the shoulders than an ellipse


def srgb(code):
    """A '#RRGGBB' paint as the linear (r, g, b) Blender wants."""
    def one(v):
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return tuple(round(one(int(code[i:i + 2], 16) / 255), 4) for i in (1, 3, 5))


def clamp(v, a=0.0, b=1.0):
    return min(b, max(a, v))


def smooth(k):
    return k * k * (3 - 2 * k)


def ease(a, b, x):
    return smooth(clamp((x - a) / (b - a)))


def lerp(a, b, k):
    return a + (b - a) * k


def through(rows, z):
    """The values at z of rows [z, values...] ordered by z either way: a Catmull-Rom curve through
    them, held at the ends (kit.js through)."""
    rows = rows if rows[0][0] < rows[-1][0] else rows[::-1]
    if z <= rows[0][0]:
        return list(rows[0][1:])
    if z >= rows[-1][0]:
        return list(rows[-1][1:])
    i = 0
    while z > rows[i + 1][0]:
        i += 1
    at = lambda k: rows[min(len(rows) - 1, max(0, k))]
    s = (z - rows[i][0]) / (rows[i + 1][0] - rows[i][0])
    out = []
    for n in range(1, len(rows[i])):
        p0, p1, p2, p3 = at(i - 1)[n], at(i)[n], at(i + 1)[n], at(i + 2)[n]
        out.append(0.5 * (2 * p1 + (p2 - p0) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s * s + (3 * p1 - p0 - 3 * p2 + p3) * s ** 3))
    return out


# ---- the overall box (world/ships/sizes.json, which must not change) ----
BOUNDS = {'fore': 4.07, 'aft': 5.30, 'half': 3.96, 'tall': 3.08, 'below': 0.01}  # nothing reaches past z 4.07, z -5.30, |x| 3.96, y 3.08 (canopy shut) or under y -0.01
BELLY_Y = 0.70                                                                   # the pod's belly over the deck at the seat
SILL = 1.65                                                                      # the cockpit's sill, the ladder's head
WALK_Y = 1.42                                                                    # the top of the strakes and of the beam: the wing walk

# ---- the pod ----
# Sections nose to boom: z, the middle's height, half-width, height above and below the middle.
BODY = [
    [3.05, 1.12, 0.03, 0.03, 0.03],   # the nose tip, the pitot's root
    [2.85, 1.12, 0.19, 0.18, 0.20],
    [2.50, 1.14, 0.34, 0.32, 0.35],
    [2.00, 1.17, 0.48, 0.45, 0.45],
    [1.45, 1.20, 0.56, 0.58, 0.50],   # the windscreen's foot: the coaming at 1.78
    [0.80, 1.17, 0.62, 0.48, 0.47],   # the sill at 1.65, the belly at 0.70
    [0.20, 1.18, 0.62, 0.47, 0.48],
    [-0.45, 1.21, 0.58, 0.59, 0.46],  # the canopy's hinge: the turtle deck at 1.80
    [-1.10, 1.26, 0.46, 0.48, 0.40],
    [-1.75, 1.32, 0.30, 0.32, 0.27],  # the waist
    [-2.30, 1.36, 0.19, 0.19, 0.18],  # into the boom
]
NOSE = 3.05
# The same sections as shipkit.fuselage() and on_fuselage() take them.
STATIONS = [{'z': z, 'cy': cy, 'rx': hw, 'ry': up, 'bottom': down / up, 'n': SQUARE} for z, cy, hw, up, down in BODY]
OPENING = {'z0': -0.45, 'z1': 1.45, 'sill': SILL}  # the cockpit opening in the pod's top, shut by the canopy
BLEND = 0.25                                       # how far past the opening's ends the raised shoulders ease back into the section
# The canopy's foot back to front: z, half-width at the sill, sill height, crown over the sill.
BUBBLE = [
    [-0.45, 0.40, 1.80, 0.04],
    [-0.20, 0.52, 1.72, 0.32],
    [0.20, 0.58, 1.665, 0.62],
    [0.55, 0.58, 1.65, 0.69],
    [0.95, 0.56, 1.66, 0.52],
    [1.25, 0.50, 1.70, 0.30],
    [1.45, 0.40, 1.78, 0.04],
]
HINGE = (0.0, 1.80, -0.45)                                                                      # the canopy's hinge line, along x at its back edge
CANOPY_OPEN = 77.3                                                                              # degrees it swings up
HOOP = 0.55                                                                                     # z of the canopy's one hoop
LATCH_Z = (0.05, 1.05)                                                                          # the latch hooks along each sill
STRUT = {'foot': (0.30, 1.74, -0.40), 'head': (0.32, 1.92, 0.25)}                               # the gas struts either side (the page stretches its own rods between these; leave both points clear, mirrored in x)
TUB = {'floor': 0.93, 'half': 0.52, 'z0': -0.17, 'z1': 1.62, 'shelf': 1.72, 'shelf_z0': -0.45}  # the hollow under the opening the page's tub, seat and panel stand in (2 cm bigger than theirs): floor, half-width, back and front walls, and the deck behind the seat


def section(z):
    """The pod at z: (cy, hw, up, down)."""
    cy, hw, up, down = through(BODY, z)
    return cy, max(0.01, hw), max(0.01, up), max(0.01, down)


def bubble(z):
    """The canopy's foot at z: (half-width, sill height, crown over the sill)."""
    hw, sill, crown = through(BUBBLE, z)
    return max(0.01, hw), sill, max(0.0, crown)


def skin(z, turn):
    """A point of the pod's plain section at z, turn radians round from the top toward +x (pi / 2
    the port flank, pi the keel)."""
    cy, hw, up, down = section(z)
    s, c = math.sin(turn), math.cos(turn)
    k = 2 / SQUARE
    return [hw * math.copysign(abs(s) ** k, s), cy + (up if c >= 0 else down) * math.copysign(abs(c) ** k, c), z]


def skin_at(z, turn):
    """The pod's skin as built: the section with its shoulders raised to the canopy's sill along the
    opening, eased back within BLEND of its ends (hull.js skinAt). The page's paint, lids and floors
    are laid on this surface: the modelled skin stays within 1 cm of it."""
    p = skin(z, turn)
    z0, z1 = OPENING['z0'], OPENING['z1']
    f = ease(z0 - BLEND, z0, z) if z < z0 else 1 - ease(z1, z1 + BLEND, z)
    if f <= 0 or math.cos(turn) <= 0:
        return p
    cy, hw, up, down = section(z)
    bhw, sill, _ = bubble(clamp(z, z0, z1))
    edge = min(bhw, hw * 0.999)
    top = cy + up * (1 - (edge / hw) ** SQUARE) ** (1 / SQUARE)
    out = abs(p[0])
    raised = max(p[1], sill) if out <= edge else p[1] + max(0.0, sill - top) * (1 - smooth(clamp((out - edge) / (hw - edge))))
    p[1] += f * (raised - p[1])
    return p


def flank(z, y):
    """How far out the plain section's port skin stands at z and height y (0 above or below it)."""
    cy, hw, up, down = section(z)
    v = (y - cy) / (up if y >= cy else down)
    return 0.0 if abs(v) >= 1 else hw * (1 - abs(v) ** SQUARE) ** (1 / SQUARE)


def top_y(z, x):
    """The plain section's top skin at z, x out from the middle."""
    cy, hw, up, down = section(z)
    k = min(0.999, abs(x) / hw)
    return cy + up * (1 - k ** SQUARE) ** (1 / SQUARE)


def belly_y(z):
    cy, hw, up, down = section(z)
    return cy - down


PITOT = {'root': (0.0, 1.12, 3.05), 'tip': (0.0, 1.12, 4.05), 'r': 0.022, 'collar': 0.07}         # the pitot boom from the nose tip
NOSE_WINDOW = {'z0': 2.05, 'z1': 2.70, 'y0': 0.86, 'y1': 1.06}                                    # the glazed band low round the chin, both sides
NOSE_BAY = {'z0': 1.86, 'z1': 2.84, 'scale': 0.95}                                                # the hollow behind the chin window the page fills with the bay's works: the section shrunk to this share
NOSE_WELL = {'z0': 1.90, 'z1': 2.40, 'half': 0.10}                                                # the nose leg's well under the chin
GLARE = {'z0': 1.45, 'z1': 2.55}                                                                  # the anti-glare panel on the nose's top, painted by the page
STRAKE = {'y': WALK_Y, 'out': 0.80, 'z0': -1.10, 'z1': 0.20, 'thick': 0.06}                       # the shelf along each flank; its top is walked on (port)
GROOVES = (-1.10, -0.45, 1.45)                                                                    # the pod's three production breaks: the waist, the canopy's back, the windscreen's foot
BOOM = {'z0': -2.30, 'z1': -5.05, 'r0': 0.18, 'r1': 0.11, 'y0': 1.36, 'y1': 1.46, 'cone': -5.25}  # the tail boom, rising a little, and the tail cone's end


def boom(z):
    """The boom at z: (middle's height, radius); the tail cone's ogive aft of BOOM z1."""
    k = clamp((BOOM['z0'] - z) / (BOOM['z0'] - BOOM['z1']))
    cy = lerp(BOOM['y0'], BOOM['y1'], k)
    if z >= BOOM['z1']:
        return cy, lerp(BOOM['r0'], BOOM['r1'], k)
    c = clamp((BOOM['z1'] - z) / (BOOM['z1'] - BOOM['cone']))
    return cy, BOOM['r1'] * math.sqrt(max(0.0, 1 - c * c))


# The avionics hatch on the turtle deck, hinged along its starboard edge, and the bay under it.
HATCH = {'z0': -1.45, 'z1': -0.80, 'half': 0.28, 'deep': 0.38, 'open': 109.0, 'lid': 0.014}
HATCH_PIVOT = (-HATCH['half'], round(top_y(-1.125, HATCH['half']) + 0.004, 4), -1.125)
# The canopy release on the port flank: a small square door hinged on its aft edge, a T-handle behind.
RELEASE = {'y': 1.36, 'z': 1.22, 'size': 0.12, 'open': 109.0, 'pull': 0.08}
RELEASE_DOOR = (round(flank(1.16, 1.36) + 0.002, 4), 1.36, 1.16)
RELEASE_HANDLE = (round(flank(1.16, 1.36), 4), 1.36, 1.22)
BELLY_PANELS = ((0.40, 0.42, 0.34), (-0.95, 0.36, 0.28))  # access panels on the keel: z, length, width
BELLY_BLADE = -1.75                                       # z of the antenna blade under the waist
BELLY_STROBE = -1.40                                      # z of the strobe under the turtle deck

# ---- the tail ----
FIN = {
    'outline': [(-3.85, 1.55), (-5.05, 1.55), (-5.17, 2.70), (-4.55, 2.70)],                           # (z, y): leading edge swept back
    'thick': 0.08,
    'rudder': -4.80,                                                                                   # the rudder's hinge line
    'plane': {'y': 2.72, 'half': 0.85, 'root': (-4.45, -5.17), 'tip': (-4.78, -5.10), 'thick': 0.05},  # the T tailplane across its top
}

# ---- the beam ----
# Swept forward from behind the cockpit to the nacelles: the port planform as (x, z), root round
# the leading edge to the tip and back along the trailing edge; starboard is its mirror.
BEAM = {
    'plan': [(0.55, 0.20), (1.10, 0.18), (3.06, 0.32), (3.06, -0.30), (1.40, -0.92), (0.55, -1.10)],
    'root': {'x': 0.55, 'y': 1.30, 'thick': 0.24},
    'tip': {'x': 3.06, 'y': 1.36, 'thick': 0.13},
    'inner': 0.40,                                                                                                                                                                       # x the root runs to, inside the pod's skin
    'outer': 3.12,                                                                                                                                                                       # x the tip runs to, inside the nacelle's skin
}
BRACE = {'from': (2.20, 1.27, -0.02), 'to': (0.50, 0.92, -0.45), 'r': 0.035}                                                                                                             # the strut under each side, beam to the pod's lower flank
WALK = {'strake': [(0.72, 0.16), (1.0, 0.16), (1.4, -0.26), (1.4, -0.88), (0.82, -1.0), (0.72, -1.0)], 'beam': ((1.2, -0.618), (3.0, 0.017), 0.2), 'end': ((2.6, 3.02), (-0.26, 0.26))}  # where boots go on the port side, (x, z): kept flat, level at WALK_Y within 1 cm, nothing standing on it


def beam_top(x):
    """The beam's flat top at x out from the middle."""
    k = clamp((abs(x) - 0.55) / (3.06 - 0.55))
    return lerp(1.30 + 0.12, 1.36 + 0.065, k) - 0.01 * (1 - ease(0.80, 1.10, abs(x)))


def beam_thick(x):
    return lerp(0.24, 0.13, clamp((abs(x) - 0.55) / (3.06 - 0.55)))


# ---- the nacelles ----
POD = {'x': 3.40, 'y': 1.36, 'r': 0.34, 'z0': -0.85, 'z1': 2.05, 'lip': 0.27, 'fan': 0.30, 'throat': 0.21, 'petals': 12}  # middle, radius, nozzle exit and intake lip, the lip's inner radius, the fan face's depth, the throat
COWL = {'z0': -0.20, 'z1': 1.30, 'from': 0.0, 'to': math.pi / 2, 'open': 89.0, 'out': 0.343, 'in': 0.329}                 # the port cowl: round the pod from its top to its inboard side, hinged along the top
COWL_PIVOT = (POD['x'], POD['y'] + COWL['out'], 0.55)
ENGINE_BAY = {'z0': -0.22, 'z1': 1.32, 'r': 0.325}                                                                        # the hollow under the port cowl the page fills with the engine
MAIN_WELL = {'z0': -0.25, 'z1': 0.45, 'half': 0.13}                                                                       # each main leg's well in its nacelle's belly
PLUME = (POD['x'], POD['y'], POD['z0'])                                                                                   # where the page hangs each plume (mirrored): the nozzle's exit plane, its throat disc 0.12 inside


def pod_r(z):
    """A nacelle's outer radius at z: fullest amidships, easing in to the intake and the nozzle."""
    if z >= 0:
        return POD['r'] * (1 - 0.16 * smooth(clamp((z - 0.55) / (POD['z1'] - 0.55))))
    return POD['r'] * lerp(1, 0.885, smooth(clamp(-z / 0.55)))


# ---- the gear ----
# Tricycle, short: (x, z) of each wheel on the deck, where its strut meets the hull, the wheel.
GEAR = {
    'nose': {'at': (0.0, 2.20), 'top': 0.78, 'r': 0.17, 'w': 0.10, 'rake': 0.25, 'fold': -77.0},
    'main': {'at': (POD['x'], 0.10), 'top': POD['y'] - POD['r'], 'r': 0.22, 'w': 0.12, 'fold': -69.0},
}
NOSE_GEAR = (0.0, 0.78, round(2.20 - (0.78 - 0.17) * math.tan(0.25), 4))         # the nose leg's pivot: the top of its strut, raked so the wheel stands 0.156 m ahead
MAIN_GEAR = (POD['x'], 1.02, 0.10)                                               # the port main leg's pivot (starboard mirrored)
NOSE_DOOR = (0.10, round((belly_y(1.90) + belly_y(2.40)) / 2 + 0.006, 4), 2.15)  # the port nose door's hinge, along z; 0.10 wide, z 1.90 to 2.40
MAIN_DOOR = (0.13, 1.05, 0.10)                                                   # a main door's hinge: x out from the nacelle's middle either way, y, z; 0.134 wide, z -0.24 to 0.44
DOOR_SPLAY = 11.5                                                                # degrees an open door hangs out from straight down

# ---- the lamps (the page hangs its glows on these points) ----
LAMPS = {
    'port': (POD['x'] + POD['r'] + 0.02, POD['y'], 0.45),          # red
    'starboard': (-(POD['x'] + POD['r'] + 0.02), POD['y'], 0.45),  # green
    'tail': (0.0, 1.46, -5.27),                                    # white, on the tail cone
    'beacon': (0.0, 2.80, -4.85),                                  # red flasher on the tailplane's fairing
    'landing': (0.0, 0.55, 2.30),                                  # on the nose leg
    'strobes': ((3.758, 1.36, -0.40), (-3.758, 1.36, -0.40), (0.0, round(belly_y(-1.40) - 0.05, 4), -1.40)),
}

# ---- the ground kit ----
LADDER = {'z0': 0.38, 'z1': 0.98, 'head': 1.02, 'foot': 1.92, 'risers': 5, 'rise': 0.33, 'tread': 0.18, 'rail': 0.04, 'grip': 0.62}  # hooked on the port sill: its band along z, x of its head platform's edge and of its feet, five risers; tread i's front at x = foot - i * tread, its top at y = i * rise
SILL_PLATE = {'x0': 0.47, 'x1': 1.02, 'z0': 0.18, 'z1': 1.08, 'y': SILL}                                                             # the head platform's grip plate: its top is the floor at the sill, exactly at y 1.65
CHOCKS = ((0.0, 2.20, 0.17, 0.10), (3.40, 0.10, 0.22, 0.12), (-3.40, 0.10, 0.22, 0.12))                                              # a pair at each wheel: x, z, the wheel's radius and width
PLUG = [(0.265, -0.02), (0.30, 0.005), (0.29, 0.035), (0.20, 0.068), (0.0, 0.082)]                                                   # an intake plug as (r, z past the lip)
PINS = ((0.0, 0.52, 2.11), (3.40, 0.62, 0.10), (-3.40, 0.62, 0.10))                                                                  # the gear pins with their streamers

# ---- flat faces the page paints (markings.js lays pictures on the skin within 3 cm): nothing
# stands proud on them, no fitting crosses them; seams and rivets may ----
MARKS = {
    'registration': 'the boom both sides z -3.45 to -2.55; the fin both sides z -5.24 to -3.78, y 1.50 to 2.76 (flat)',
    'bands': 'round the boom at z -3.75 to -3.45 and the waist z -2.45 to -2.25; round each nacelle z 1.70 to 1.95',
    'nose': 'the name and badge z 1.70 to 2.45, y 1.20 to 1.40 both flanks; the glare panel on top z 1.45 to 2.55',
    'rescue': 'port and starboard flank z 0.20 to 2.00, y 1.08 to 1.50, but for the release door (port)',
    'beam': 'the top of the starboard beam and the underside of the port beam x 1.28 to 2.62; the walk (WALK)',
    'nacelle': 'each outboard and upper flank z -0.40 to 1.74; heat stain z -0.52 to -0.24',
}

# ---- what the model is ----
PAINTS = {                                          # name: ((r, g, b), roughness, metalness)
    'hull': (srgb('#E8E4D8'), 0.42, 0.0),           # the upper body, warm white gloss
    'plate': (srgb('#B9B7AF'), 0.50, 0.0),          # the grey belly, access panels, the beam's underside
    'accent': (srgb('#FFD23F'), 0.40, 0.0),         # the Wasp's yellow: cowls, fin, spats, chocks
    'seam': (srgb('#3A3D42'), 0.70, 0.0),           # the skin under the plates, seen in the seams
    'dark': (srgb('#2A2E34'), 0.78, 0.0),           # wells, hollows, the ducts' insides
    'black': (srgb('#16181B'), 0.65, 0.0),          # the canopy's frame, recesses, non-slip
    'strut': (srgb('#8E949B'), 0.45, 0.6),          # painted alloy: gear legs, braces' fittings, hinges
    'metal': (srgb('#A9AFB5'), 0.32, 1.0),          # bare aluminium: intake lips, pitot, fan, fasteners
    'bright': (srgb('#E3E5E8'), 0.12, 1.0),         # chromed oleo pistons, the canopy's struts
    'nozzle': (srgb('#6E7278'), 0.42, 1.0),         # the nozzle's petals, steel
    'heat': (srgb('#7A5F4C'), 0.40, 1.0),           # the petals' ends and the throat's vanes, heat-straw
    'rubber': (srgb('#1C1D1F'), 0.92, 0.0),         # tyres, seals, ladder feet, grips
    'glass': (srgb('#9FC4D8'), 0.06, 0.0),          # the canopy and the chin window: the page draws it tinted and clear
    'lens': (srgb('#30343A'), 0.05, 0.0),           # the unlit lenses: beacon, strobes, landing lamp
    'alloy': (srgb('#B8BDC2'), 0.40, 1.0),          # the ladder
    'red': (srgb('#C8281E'), 0.55, 0.0),            # covers, plugs, pins
    'lamp_port': (srgb('#FF4B3E'), 0.3, 0.0),       # lit: the red navigation lamp
    'lamp_starboard': (srgb('#52FF8A'), 0.3, 0.0),  # lit: the green one
    'lamp_tail': (srgb('#F4F6FF'), 0.3, 0.0),       # lit: the white tail lamp
}


def _latch(side, z):
    hw, sill, _ = bubble(z)
    return (round(side * (hw - 0.045), 4), round(sill + 0.004, 4), z)


NODES = [                                         # (name, pivot, parent): parents first
    ('body', (0, 0, 0), None),                    # everything fixed
    ('canopy', HINGE, 'body'),                    # turns about x, -77.3 degrees up
    ('latch_port_aft', _latch(1, 0.05), 'body'),  # each sill latch turns about z, 63 degrees outboard
    ('latch_port_fore', _latch(1, 1.05), 'body'),
    ('latch_starboard_aft', _latch(-1, 0.05), 'body'),
    ('latch_starboard_fore', _latch(-1, 1.05), 'body'),
    ('release_door', RELEASE_DOOR, 'body'),       # turns about y on its aft edge
    ('release_handle', RELEASE_HANDLE, 'body'),   # slides out along +x
    ('hatch_lid', HATCH_PIVOT, 'body'),           # turns about z on its starboard edge
    ('cowl', COWL_PIVOT, 'body'),                 # turns about z on the port nacelle's top
    ('gear_nose', NOSE_GEAR, 'body'),             # each leg folds forward about x at its top
    ('gear_port', MAIN_GEAR, 'body'),
    ('gear_starboard', (-MAIN_GEAR[0], MAIN_GEAR[1], MAIN_GEAR[2]), 'body'),
    ('door_nose_port', NOSE_DOOR, 'body'),        # each gear door turns about z on its hinge
    ('door_nose_starboard', (-NOSE_DOOR[0], NOSE_DOOR[1], NOSE_DOOR[2]), 'body'),
    ('door_port_out', (POD['x'] + MAIN_DOOR[0], MAIN_DOOR[1], MAIN_DOOR[2]), 'body'),
    ('door_port_in', (POD['x'] - MAIN_DOOR[0], MAIN_DOOR[1], MAIN_DOOR[2]), 'body'),
    ('door_starboard_in', (-POD['x'] + MAIN_DOOR[0], MAIN_DOOR[1], MAIN_DOOR[2]), 'body'),
    ('door_starboard_out', (-POD['x'] - MAIN_DOOR[0], MAIN_DOOR[1], MAIN_DOOR[2]), 'body'),
    ('ladder', (0, 0, 0), 'body'),                # ground equipment: stays on the berth
    ('chocks', (0, 0, 0), 'body'),                # ground equipment
    ('covers', (0, 0, 0), 'body'),                # ground equipment the page hides with the master on: plugs, pitot cover, pins
]

PARTS = ['pod', 'canopy', 'airframe', 'nacelles', 'gear']
SHARES = {'pod': 10500, 'canopy': 6500, 'airframe': 6000, 'nacelles': 10000, 'gear': 7000}  # triangles each part may spend
BUDGET = 40000

FAR = 0.035  # the far version (build.py --far): how many metres it may be off

POSES = {  # {pose: {node: (axis, degrees[, (dx, dy, dz) slide])}}
    'gear-up': {
        'gear_nose': ('x', -77), 'gear_port': ('x', -69), 'gear_starboard': ('x', -69),
        'door_nose_port': ('z', -96), 'door_nose_starboard': ('z', 96),
        'door_port_out': ('z', -88), 'door_port_in': ('z', 88),
        'door_starboard_in': ('z', -88), 'door_starboard_out': ('z', 88),
    },
    'canopy-open': {
        'canopy': ('x', -77.3),
        'latch_port_aft': ('z', 63), 'latch_port_fore': ('z', 63),
        'latch_starboard_aft': ('z', -63), 'latch_starboard_fore': ('z', -63),
        'release_door': ('y', 109), 'release_handle': ('x', 0, (0.08, 0, 0)),
    },
    'hatch-open': {'hatch_lid': ('z', 109)},
    'cowl-open': {'cowl': ('z', -89)},
}

VIEWS = {                                                   # {name: (camera, target, fov degrees)}, each matching a frame of the board
    'side-01': ((-15.0, 1.6, -0.6), (0.0, 1.5, -0.6), 30),  # frame 01: true side, nose right
    'quarter-02': ((7.5, 1.7, 8.0), (0.0, 1.3, -0.4), 32),  # frame 02: front three-quarter on foot, port flank
    'nose-04': ((-1.5, 3.3, 6.2), (0.1, 1.3, 0.8), 42),     # frame 04: over the nose at the canopy and both engines
    'high-07': ((-7.5, 6.0, 7.5), (0.0, 1.3, -0.5), 34),    # frame 07: from front-above, panels and canopy
    'rear-09': ((6.0, 1.8, -9.0), (1.2, 1.4, -1.5), 36),    # frame 09: rear three-quarter at the nozzles and tail
    'gear-10': ((-6.0, 0.9, 3.4), (-1.2, 0.9, 0.8), 38),    # frame 10: low on the gear and its hanging doors
    'sill-17': ((-3.6, 2.1, 0.9), (0.0, 1.85, 0.4), 42),    # frame 17: the sill and the canopy's frame (pose canopy-open)
}
