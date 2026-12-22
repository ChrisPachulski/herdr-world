# Slave I's measures for its Blender hull. Modelled on Slave I, the Firespray-31 (Star Wars).
# Metres at true size in the contract's frame (world/ships/contract.md): +y up, the deck at y = 0,
# the ship centred on x = 0, +x its own port side. It lies on its berth as it lands, on its back
# face (the engines), 0.55 m over the deck on four legs: the broad red end toward +z (the aisle),
# the narrow tip toward -z, the canopy and the green fuselage up. u is measured along the ship
# from the broad end's apex (u = 0, z = 10.5) to the tip (u = 21.5, z = -11.0), as plan.js beside
# this folder has it; every number here is taken from plan.js, hull.js and gear.js so the Blender
# hull keeps today's bounds (sizes.json: fore 10.6, aft 11.01, half 10.5, tall 8.62), its stance
# and every point the page turns, lights or walks on. Every part builds to these, so they meet.
import math

###############
# The envelope (plan.js)
###############

LONG = 21.5                                                        # apex of the broad end to the tip
APEX = 10.5                                                        # z of the broad end's apex
TIP = APEX - LONG                                                  # z of the narrow tip: -11.0
BASE = 0.55                                                        # the flat back plate over the deck
RIM_TOP = 0.79                                                     # the top of the hard rim round the skirt
RIM_IN = 0.35                                                      # how far in from the rim the back plate stops
SQUARE = 5                                                         # the fuselage's superelliptic section: slab sides, rounded edges
BOUNDS = {'fore': 10.6, 'aft': 11.01, 'half': 10.5, 'tall': 8.62}  # sizes.json today: stay inside, reach it


def z_at(u):
    return APEX - u


def u_at(z):
    return APEX - z


def clamp(v, lo=0.0, hi=1.0):
    return min(hi, max(lo, v))


def ease(a, b, v):
    t = clamp((v - a) / (b - a))
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a + (b - a) * t


def curve(xs, ys):
    """A smooth curve through the stations that never overshoots them (plan.js, curve)."""
    n = len(xs)
    d = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(n - 1)]
    m = []
    for i in range(n):
        if i == 0:
            m.append(d[0])
        elif i == n - 1:
            m.append(d[n - 2])
        elif d[i - 1] * d[i] <= 0:
            m.append(0.0)
        else:
            a = 2 * (xs[i + 1] - xs[i]) + (xs[i] - xs[i - 1])
            b = (xs[i + 1] - xs[i]) + 2 * (xs[i] - xs[i - 1])
            m.append((a + b) / (a / d[i - 1] + b / d[i]))

    def at(x):
        if x <= xs[0]:
            return ys[0]
        if x >= xs[-1]:
            return ys[-1]
        k = 0
        while k < n - 2 and x > xs[k + 1]:
            k += 1
        h = xs[k + 1] - xs[k]
        t = (x - xs[k]) / h
        t2, t3 = t * t, t * t * t
        return (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h * m[k] + (3 * t2 - 2 * t3) * ys[k + 1] + (t3 - t2) * h * m[k + 1]
    return at


###############
# The body: the red skirt and the broad end (plan.js body, hull.js skirtHalf and skirtTop)
###############

BODY_U = [0, 0.4, 1.2, 2.4, 4.0, 5.8, 7.8, 10.0, 12.6, 15.0, 17.0, 18.3, 18.98]
BODY_HALF = [0, 2.56, 3.91, 4.77, 5.16, 5.34, 5.22, 4.7, 3.94, 3.05, 2.48, 1.87, 0]
BODY_TOP = [RIM_TOP, 2.65, 4.12, 5.13, 5.45, 5.3, 4.9, 3.6, 2.6, 2.2, 1.75, 1.3, RIM_TOP]
BODY_END = BODY_U[-1]  # u of the tail's rim: z = -8.48
_body_half = curve(BODY_U, BODY_HALF)
_body_top = curve(BODY_U, BODY_TOP)
RAMP_CHANNEL = 1.08                                                 # half the channel the ramp lies in, between the tail's two lobes
DOOR_U = 12.6                                                       # the doorway's station
CHANNEL_START = DOOR_U - 2.5                                        # u where the channel opens in the body, under the fuselage
DOOR_SILL = 2.0                                                     # the doorway's sill over the deck
CHANNEL_BOTTOM = DOOR_SILL - 0.3                                    # the channel's bed at the doorway
RAMP_DOWN = math.atan2(DOOR_SILL, 6.4)                              # the ramp's slope at rest: 17.35 degrees
FLOOR_END = DOOR_U + (CHANNEL_BOTTOM - BASE) / math.tan(RAMP_DOWN)  # u where the channel's bed meets the back plate


def body_half(u):
    """The body's plan half-width at u before the skirt's own swell (plan.js, body().half)."""
    return max(0.0, _body_half(u))


def body_top(u):
    """The body's crest at u (plan.js, body().top)."""
    return max(RIM_TOP, _body_top(u))


def skirt_half(u):
    """The skirt's rim at u: today's drawn outline (hull.js, skirtHalf). Widest 5.73 near u = 5.8."""
    if u >= 17.8:
        t = (u - 17.8) / (BODY_END - 17.8)
        return RAMP_CHANNEL + 1.04 * math.sqrt(max(0.0, 1 - t * t))
    opening = ease(3.25, 4.9, u) * (1 - ease(7.1, 8.8, u))
    lobe = ease(10.6, 13.0, u) * (1 - ease(16.2, 17.8, u))
    belly = 0.49 * ease(0.25, 2.5, u) * (1 - ease(11.0, 17.8, u))
    return body_half(u) + belly - 0.1 * opening + 0.46 * lobe + 0.15 * ease(15, 17.8, u)


def skirt_top(u, x):
    """The skirt's top at (u, |x|): the dome, the wells under the wing sockets and the two tail lobes
    either side of the ramp's channel (hull.js, skirtTop)."""
    x = abs(x)
    half = skirt_half(u)
    k = clamp(x / max(half, 0.001))
    dome = max(0.0, 1 - k * k) ** 0.61
    crown = 0.39 * ease(0, 0.9, u) * (1 - ease(2.2, 4.7, u))
    well = 0.74 * ease(2.8, 4.0, u) * (1 - ease(8.0, 9.8, u)) * (1 - ease(1.23, 2.2, x))
    bed = 0.75 * ease(3.6, 5.1, u) * (1 - ease(7.1, 8.8, u)) * ease(2.45, 4.75, x)
    shoulder = RIM_TOP + max(0.0, (body_top(u) + crown - RIM_TOP) * dome * (1 - 0.39 * k * ease(1.3, 4.3, u)) - well - bed)
    if u <= CHANNEL_START:
        return shoulder
    side = clamp((x - RAMP_CHANNEL) / max(half - RAMP_CHANNEL, 0.001))
    arch = 0.62 * (1 - side) + 0.69 * math.sin(math.pi * side) ** 0.58
    lobe = mix(RIM_TOP, 4.12, 1 - ease(12.3, BODY_END, u))
    return mix(shoulder, RIM_TOP + (lobe - RIM_TOP) * arch, ease(CHANNEL_START, DOOR_U + 0.86, u))


def rim_top(u):
    """The top of the ribbed vent band round the skirt's edge (hull.js, rimTop)."""
    return RIM_TOP + 0.12 + 0.12 * ease(9.4, 13, u)


def plate_half(u):
    """The flat back plate's half-width at u (hull.js, plateHalf)."""
    return max(RAMP_CHANNEL if u >= FLOOR_END else 0.0, skirt_half(u) - 0.25)


def channel_floor(u):
    """The channel's bed under the ramp, from the doorway down to the back plate."""
    return max(BASE, CHANNEL_BOTTOM - (u - DOOR_U) * math.tan(RAMP_DOWN))


RIM_LIP = BASE - 0.27  # the rolled lip under the vent band: the hull's lowest skin, 0.28 over the deck

###############
# The fuselage: the green beam along the front face (plan.js fuselage, hull.js section)
###############

FUSE_U = [2.8, 3.3, 4.2, 5.8, 8.0, 12.6, 17.0, 20.3, LONG]
FUSE_HALF = [1.15, 1.83, 2.17, 2.25, 2.01, 1.72, 1.38, 0.94, 0.83]
FUSE_TOP = [5.0, 6.0, 6.7, 7.1, 7.2, 7.3, 7.4, 7.5, 7.55]
UNDER_U = [12.6, 15.0, 18.0, 20.3]
UNDER = [4.1, 4.4, 4.8, 5.3]
FUSE_START = FUSE_U[0]                           # u where the fuselage leaves the broad end
ROOT = 1.38                                      # u where its skin starts on the broad end's crown
TIP_FACE = {'u': (20.3, LONG), 'y': (5.3, 7.6)}  # the slanted end face: its bottom edge and its top edge
_fuse_half = curve(FUSE_U, FUSE_HALF)
_fuse_top = curve(FUSE_U, FUSE_TOP)
_fuse_under = curve(UNDER_U, UNDER)


def fuselage(u):
    """The beam at u: (half width, top, underside or None where its sides run down into the body)."""
    u = clamp(u, FUSE_START, LONG)
    under = None
    if u >= UNDER_U[0]:
        if u <= TIP_FACE['u'][0]:
            under = _fuse_under(u)
        else:
            under = TIP_FACE['y'][0] + (u - TIP_FACE['u'][0]) / (TIP_FACE['u'][1] - TIP_FACE['u'][0]) * (TIP_FACE['y'][1] - TIP_FACE['y'][0])
    return _fuse_half(u), _fuse_top(u), under


def shoulder(u):
    """How far the green shoulder round the wing socket swells at u, 0 to 1."""
    return ease(ROOT, 5.1, u) * (1 - ease(6.8, 12.5, u))


def section(u):
    """Today's drawn fuselage at u (hull.js, section): half width, top, the edge where the roof
    turns into the flank, the flank's base, and the shoulder's swell."""
    half0, top0, under0 = fuselage(u)
    root = ease(ROOT, FUSE_START + 0.6, u)
    socket = shoulder(u)
    tip = ease(LONG - 0.68, LONG, u)
    lug = 0.13 * math.exp(-(((u - (APEX - GUNS['mount'][2])) / 0.62) ** 2))
    taper = 0.23 * ease(8.2, 20.2, u) * (1 - ease(13.8, 15.45, u) * (1 - ease(17.36, 19.0, u)))
    half = mix(0.0, half0 + 1.25 * socket + lug - taper, root) * (1 - tip * 0.49)
    top = mix(body_top(ROOT), top0, root) - 0.12 * socket - 0.15 * tip
    under = min(under0, top - 0.035) if (under0 is not None and u >= TIP_FACE['u'][0]) else under0
    edge = max(top - (0.68 + 0.53 * socket - 0.59 * tip), (under or 0.0) + 0.02)
    base = under if under is not None else (BASE + 0.12 if u < 9.0 else 2.1)
    return {'half': half, 'top': top, 'edge': edge, 'base': base, 'socket': socket}


def roof_y(x, u):
    """The fuselage's roof at (x, u): flat down the middle, rolling over to the flank's edge."""
    s = section(u)
    k = clamp(abs(x) / max(0.001, s['half']))
    return mix(s['edge'], s['top'], max(0.0, 1 - k ** 2.65) ** 0.65)


def flank_point(u, y, side):
    """A point of the fuselage's flank at height y, side +1 port or -1 starboard (hull.js, flankPoint)."""
    s = section(u)
    t = clamp((s['edge'] - y) / max(0.04, s['edge'] - s['base']))
    reach = ease(3.05, 5.4, u) * (1 - ease(6.8, 10.1, u))
    fair = max(0.0, WING['pivot'][0] + 0.42 - s['half']) * reach * math.sin(math.pi * t * 0.86) ** 0.68
    bevel = (1 - s['socket']) * 0.15 * ease(0.7, 1, t)
    return (side * max(0.0, s['half'] + fair - bevel), y, z_at(u))


###############
# The canopy (plan.js CANOPY, hull.js buildCanopy)
###############

CANOPY = {'u': (3.3, 9.0), 'half': 1.75, 'bulge': 1.0, 'band': 0.25}
CANOPY_MID = (CANOPY['u'][0] + CANOPY['u'][1]) / 2 + 0.25   # u of the glass's middle: 6.4 (z = 4.1)
CANOPY_LONG = (CANOPY['u'][1] - CANOPY['u'][0]) / 2 + 0.55  # half the glass's length along the ship: 3.4
GLASS_HALF = CANOPY['half'] + 0.025                         # half the glass's width at its widest
GLASS_RISE = CANOPY['bulge'] * 0.67                         # how far the glass's crown stands over its rim
GLASS_LIFT = 0.095                                          # the glass's rim over the roof
COAMING_LONG = CANOPY_LONG + CANOPY['band'] + 0.14          # the green band's outer edge, along the ship
COAMING_HALF = GLASS_HALF + CANOPY['band'] + 0.10           # and across
WELL_Y = 5.15                                               # the bottom of the dark well under the glass; the seats the page builds stand in it


def canopy_span(t):
    return max(0.0, 1 - t * t) ** 0.42 * (1 - 0.11 * t)


def canopy_loop(t, half=GLASS_HALF, long=CANOPY_LONG, over=0.0):
    """A point of an oval round the canopy, t 0 to 1 once round, lying over on the roof (hull.js, canopyLoop)."""
    a = t * math.tau
    c = math.cos(a)
    u = CANOPY_MID + long * c
    x = math.copysign(1.0, math.sin(a)) * half * canopy_span(c) if abs(math.sin(a)) > 1e-9 else 0.0
    return (x, roof_y(x, u) + over, z_at(u))


###############
# Wings, guns, engines, the magazine, the legs (plan.js)
###############

WING = {
    'pivot': (4.64, 2.60, z_at(6.0)),  # the pivot's middle to port (mirror x); the blade turns about x here
    'ring': 2.0,                       # the round housing's radius
    'span': (5.3, 10.5),               # the blade from here out to its tip, along x: the tip is the hull's half width
    'chord': 2.6,                      # its depth along z, landed
    'thick': 0.55,                     # its thickness
    'drop': 0.63,                      # the blade's middle lies this far under the pivot, landed
}
ARCH = {'u': (3.9, 8.1), 'high': 4.85}  # the round-arched recess in each flank
SOCKET = {
    'at': (WING['pivot'][0], WING['pivot'][1] + 0.17, WING['pivot'][2]),  # the flange ring's middle, its axis along x
    'r': WING['ring'],                                                    # the ring's outer radius; its lip stands 0.47 out of the flank
    'well_r': 1.62,                                                       # the dark well's mouth inside the ring (0.81 of the ring)
    'floor_x': WING['pivot'][0] - 0.73,                                   # the well's back wall: nothing of the fuselage part comes outboard of it inside the well
    'hub_r': 0.56,                                                        # the hub the blade's root pin turns in; the wings part owns it and all the linkage
}
GUNS = {
    'mount': (1.62, 6.45, z_at(20.4)),  # the ball's middle to port (mirror x)
    'ball': 0.42,
    'barrels': 0.14,  # half the spacing of the twin barrels, along z
    'long': 1.75,     # their length above the ball: the muzzles are the hull's top, y = 8.62
}
ENGINES = {
    'slot': {'u': 5.4, 'half': 2.3, 'wide': 0.8},  # the long slot across the back plate: z = 5.1
    'nozzles': {'u': 8.4, 'x': 1.55, 'r': 0.75},   # the two round nozzles side by side: z = 2.1
    'fitting': {'u': 1.7, 'r': 1.0},               # the round dish fitting at the broad end: z = 8.8
    'window': {'u': 19.8, 'half': (0.32, 0.2)},    # the lit window under the fuselage's tip
    'deep': 0.29,                                  # the cowls stand this far under the back plate, down to y = 0.26: never lower
}
CHARGE_BAY = {
    'u': 16.4,  # the mouth's middle: z = -5.9, in the port flank
    'y': 5.6,
    'span': (1.9, 1.35),  # along the ship, and up the flank
    'depth': 1.52,
    'drum': {'radius': 0.177, 'length': 0.42},
}
BAY_X = _fuse_half(CHARGE_BAY['u']) + 0.013                                                             # the mouth's plane: the flank there
BAY_HINGE = (BAY_X + 0.102, CHARGE_BAY['y'] + CHARGE_BAY['span'][1] / 2 + 0.05, z_at(CHARGE_BAY['u']))  # the cover's hinge line, along z
LEGS = {                                                                                                # each on its own node at its root; the foot's middle on the deck
    'leg_fore_port': {'root': (4.22, 1.37, 1.23), 'foot': (6.55, 0.0, 0.94), 'into': (3.14, 0.99, 1.68)},
    'leg_fore_starboard': {'root': (-4.22, 1.37, 1.23), 'foot': (-6.55, 0.0, 0.94), 'into': (-3.14, 0.99, 1.68)},
    'leg_aft_port': {'root': (3.63, 1.25, -2.98), 'foot': (5.88, 0.0, -3.6), 'into': (2.55, 0.87, -3.34)},
    'leg_aft_starboard': {'root': (-3.63, 1.25, -2.98), 'foot': (-5.88, 0.0, -3.6), 'into': (-2.55, 0.87, -3.34)},
}
FOOT = 0.85  # a foot pad's radius; its sole sinks 1 cm under the deck

###############
# The way aboard (plan.js DOOR, RAMP, LAYOUT)
###############

DOOR = {'u': DOOR_U, 'z': z_at(DOOR_U), 'sill': DOOR_SILL, 'half': 0.85, 'high': 2.1, 'lift': 2.2}
RAMP = {
    'hinge': (0.0, DOOR_SILL, z_at(DOOR_U)),  # the doorway's sill: (0, 2.0, -2.1)
    'foot': z_at(DOOR_U) - 6.4,               # z of its foot on the deck: -8.5
    'down': RAMP_DOWN,                        # its slope at rest, as the hull is modelled
    'stow': 0.166,                            # its slope closed up in flight, radians
    'long': math.hypot(DOOR_SILL, 6.4),       # the plate's length: 6.705
    'wide': 2.0,                              # the plate's width
    'half': 0.62,                             # half the walkable tread, between the lamp strips
    'lamps': 10,                              # lenses down each side, 0.75 from the middle
    'channel': RAMP_CHANNEL,
}


def tread(z):
    """The height of the ramp's walked face at z: the feet and the page's tests stand on this plane."""
    return RAMP['hinge'][1] - (RAMP['hinge'][2] - z) * math.tan(RAMP['down'])


TUNNEL = {'x': 1.0, 'y': (1.95, 4.1), 'z': (z_at(DOOR_U), z_at(CHANNEL_START))}          # the way in behind the door: no face of the hull inside this box
HOOD = {'r': (0.92, 1.66), 'y': DOOR_SILL + DOOR['high'] - 0.11, 'deep': (-0.41, 0.11)}  # the arched hood over the doorway, from z of the door

###############
# Nodes, paints, parts
###############

NODES = [                                  # (name, pivot, parent): parents first
    ('body', (0.0, 0.0, 0.0), None),       # everything fixed: skirt, fuselage, canopy, guns, engines
    ('flame', (0.0, 0.0, 0.0), 'body'),    # the exhausts' emitter faces alone: the page lights them with the burn
    ('wing_port', WING['pivot'], 'body'),  # turns about x on its pivot through the swing
    ('wing_starboard', (-WING['pivot'][0], WING['pivot'][1], WING['pivot'][2]), 'body'),
    ('ramp', RAMP['hinge'], 'body'),                         # modelled resting on the deck; hinged about x at the sill
    ('ramp_fittings', RAMP['hinge'], 'ramp'),                # tread, grips and lamps: the page hides them when the ramp is stowed
    ('door', (0.0, 0.0, 0.0), 'body'),                       # the door leaf, shut; the page slides it up DOOR.lift
    ('charge_cover', BAY_HINGE, 'body'),                     # the magazine's cover; swings up 107 degrees about z
    ('leg_fore_port', LEGS['leg_fore_port']['root'], None),  # each landing leg on its own, on its hip
    ('leg_fore_starboard', LEGS['leg_fore_starboard']['root'], None),
    ('leg_aft_port', LEGS['leg_aft_port']['root'], None),
    ('leg_aft_starboard', LEGS['leg_aft_starboard']['root'], None),
]


def _paint(hexa, rough, metal, k=1.0):
    """A paint from the hex today's code uses, as linear (r, g, b), k times as bright."""
    def linear(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    rgb = tuple(round(k * linear(int(hexa[i:i + 2], 16) / 255), 4) for i in (1, 3, 5))
    return (rgb, rough, metal)


PAINTS = {                                                # name: ((r, g, b), roughness, metalness); the page paints each by name in the livery flown (kit.js LIVERIES)
    'fuselage': _paint('#5F6B52', 0.85, 0.09),            # the beam's sage green (skins.fuselage)
    'panel': _paint('#4A5640', 0.82, 0.16),               # its darker olive access panels (skins.access)
    'band': _paint('#566A4A', 0.85, 0.05),                # the green band round the canopy and the tip's cap (skins.band)
    'housing': _paint('#5C6656', 0.84, 0.13),             # wing housings, the doorway's hood, the tip's plates (skins.housing)
    'body': _paint('#5A2219', 0.87, 0.07),                # the skirt and broad end, rust maroon (skins.body)
    'rim': _paint('#42170F', 0.80, 0.15),                 # its darkest panels, the vent band's ground, the ramp's shell (skins.rim)
    'back': _paint('#2E2924', 0.90, 0.10),                # the back face, near-black grey-brown (skins.back)
    'wing': _paint('#676962', 0.80, 0.20),                # the wings and grey fittings (skins.wing)
    'tip': _paint('#9A793A', 0.86, 0.15),                 # the ochre edge round the glass and down the tip (skins.tip)
    'cover': _paint('#71684D', 0.85, 0.05),               # the magazine's cover (skins.cover)
    'chip': _paint('#8C8E86', 0.80, 0.10),                # grey primer where the paint has gone, as a second tone
    'seam_fuselage': _paint('#5F6B52', 0.90, 0.05, 0.6),  # hairline seams on the green: 0.6 of it
    'seam_body': _paint('#5A2219', 0.90, 0.05, 0.6),      # and on the red
    'seam_back': _paint('#2E2924', 0.90, 0.05, 0.6),      # and on the back face
    'tread': _paint('#3C403D', 0.85, 0.30),               # the ramp's walked face (skins.tread)
    'dark': _paint('#2A2C29', 0.60, 0.40),                # the door leaf, gaskets, rebates (skins.dark)
    'grille': _paint('#2A2B28', 0.70, 0.30),              # vents, louvres, recesses (skins.grille)
    'soot': _paint('#2C2825', 0.91, 0.00),                # the wing wells, engine liners, bores
    'pod': _paint('#141619', 0.80, 0.00),                 # the well under the glass, near black
    'strut': _paint('#BDBBB2', 0.50, 0.30),               # the white piston sleeve in each arch (skins.strut)
    'steel': _paint('#7F7B70', 0.56, 0.25),               # pins, throat rings, pipes, hinge hardware
    'edge': _paint('#565550', 0.68, 0.22),                # clevises, leg sleeves, rails, grip bars
    'gunmetal': _paint('#5C5E5C', 0.52, 0.39),            # the guns, the feet, the drag links
    'bright': _paint('#B9BCBE', 0.18, 1.00),              # the legs' and pistons' polished rods
    'bay': _paint('#4D3A36', 0.68, 0.27),                 # the magazine's walls, rails and drums, lit red from inside
    'glass': _paint('#252D38', 0.24, 0.34),               # the canopy; the page draws it see-through with its own pane material
    'flame': _paint('#2A2622', 0.90, 0.00),               # the exhausts' emitters, cold; the page lights them
    'lamp_ramp': _paint('#FFE7C2', 0.30, 0.00),           # the lenses down the ramp
    'lamp_door': _paint('#FF8A2E', 0.30, 0.00),           # the orange row over the doorway
    'lamp_red': _paint('#FF4527', 0.30, 0.00),            # the doorway's status lamps and the magazine's
    'lamp_window': _paint('#FFD9A6', 0.30, 0.00),         # the lit window under the tip
    'lamp_yellow': _paint('#E9B949', 0.30, 0.00),         # the yellow disc on the back face
}

PARTS = ['body', 'fuselage', 'wings', 'aft']                            # blender/body.py, fuselage.py, wings.py, aft.py
BUDGET = 40000                                                          # triangles for the whole hull
SHARES = {'body': 7000, 'fuselage': 11500, 'wings': 9000, 'aft': 8500}  # 36000: the rest is headroom

FAR = 0.06  # the far version (build.py --far): how many metres it may be off

POSES = {  # {pose: {node: (axis, degrees[, (dx, dy, dz) slide])}}: previews only
    'gear-up': {
        'leg_fore_port': ('z', 25, (-2.2, 0.35, 0.0)),
        'leg_fore_starboard': ('z', -25, (2.2, 0.35, 0.0)),
        'leg_aft_port': ('z', 25, (-2.2, 0.35, 0.0)),
        'leg_aft_starboard': ('z', -25, (2.2, 0.35, 0.0)),
        'ramp': ('x', math.degrees(RAMP_DOWN - RAMP['stow'])),
    },
    'door-open': {'door': ('y', 0, (0.0, DOOR['lift'], 0.0))},
    'bay-open': {'charge_cover': ('z', 107)},
    'stand': {  # as it flies: on its tip, the broad end up, the back face toward +z, the wings level
        'body': ('x', -90, (0.0, 11.1, 0.0)),
        'wing_port': ('x', 90),
        'wing_starboard': ('x', 90),
        'ramp': ('x', math.degrees(RAMP_DOWN - RAMP['stow'])),
    },
}

VIEWS = {                                                        # {name: (camera, target, fov degrees)} in the ship's metres, each matching a reference frame
    'ref01-side': ((34.0, 2.2, -0.5), (0.0, 3.8, -0.5), 36),     # frame 01: true side, broad end left, tip and gun right
    'ref07-tail': ((0.0, 4.6, -27.0), (0.0, 3.0, -3.0), 36),     # frame 07: head-on up the ramp between the lobes
    'ref05-ramp': ((-6.0, 13.0, -27.0), (0.0, 2.0, -2.0), 40),   # frame 05: from above the pad, ramp, legs and wings
    'ref12-front': ((2.5, 27.0, -14.0), (0.0, 4.0, 1.5), 40),    # frame 12: the front face, canopy, shoulders, wings
    'ref36-socket': ((9.5, 2.0, 0.6), (4.6, 2.6, 4.3), 55),      # frame 36: the wing housing, piston and flange, close
    'ref16-canopy': ((5.2, 8.2, 9.6), (0.0, 6.6, 4.6), 50),      # frame 16: the glass, its sill and vents, close
    'ref29-engines': ((7.0, 11.0, 22.0), (0.0, 14.5, 0.5), 42),  # frame 29: the back face; with --pose stand
}
