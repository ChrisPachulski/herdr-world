# The Twinhull's measures for its Blender hull: metres at true size in the contract's frame (+z the
# nose, +y up, the hangar deck at y = 0, the ship centred on x = 0, +x her own left, port). Every
# number is today's (twinhull/plan.js and twinhull/hull.js), so the new hull keeps her bounds, her
# stance, and every point the page relies on. Each part builds to these and to nothing else, so the
# parts meet. What differs from plan.js is said where it differs: the keel's line and the pod's
# lines are smooth curves through the same stations, and the bilge is a smooth curve through the
# same section points; the slab sides and the hulls' widths along z are exactly plan.js's, because
# the page lays her lettering on the flanks by plan.js's numbers.
#
# Kept in code by the page, and so NOT modelled here: the airstair and its struts (twinhull/kit.js
# airstair, shared with the bay's flight), the drives' glowing discs and halos, the lift nozzles'
# glowing faces, columns and haze, the nav lamps' beads and glows, the lettering and emblems (a
# canvas sheet on quads), and the seat, panel and pedestal seen under the canopy.
import math

TAU = math.pi * 2


def lin(code):
    """A paint's colour from the hex the page uses: sRGB to the linear values Blender takes."""
    def one(v):
        v /= 255.0
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return tuple(round(one(int(code[i:i + 2], 16)), 4) for i in (1, 3, 5))


HULL_HEX = '#D3D6D1'
SEAM = tuple(round(c * 0.6, 4) for c in lin(HULL_HEX))

# name: ((r, g, b), roughness, metalness). Named as hull.js names its materials, so the page can
# hand each the material it has today. The page lays the painted sheets (plating, weathering,
# stencils) on flank, inner, deck, tunnel, pod and fin by each vertex's place, as hull.js does.
PAINTS = {
    'flank': (lin(HULL_HEX), 0.55, 0.14),      # the hulls' outboard skins over the boot line, the transoms, the bridge's faces
    'inner': (lin('#5A6168'), 0.55, 0.14),     # the hulls' inboard faces over the boot line: the tunnel's grime grey
    'boot': (lin('#2C3136'), 0.6, 0.14),       # the boot band and the bilge, under y = BOOT, both faces
    'deck': (lin('#A4A8A3'), 0.75, 0.1),       # the hulls' decks, the bridge's roof, the foredeck: non-slip grey
    'tunnel': (lin('#5A6168'), 0.7, 0.15),     # the tunnel's arched roof, panelled and stencilled
    'pod': (lin(HULL_HEX), 0.5, 0.12),         # the crew pod's skin and skirt
    'fin': (lin(HULL_HEX), 0.55, 0.12),        # the fins under their teal tips
    'door': (lin(HULL_HEX), 0.5, 0.15),        # the side hatch's door, the stem-head fairings
    'cowl': (lin('#A8ACA7'), 0.55, 0.12),      # the drives' cowls and pylons (the ship's plate colour)
    'seam': (SEAM, 0.7, 0.0),                  # hairline seams, 0.6 of the hull's colour
    'stripe': (lin('#2FB8A0'), 0.55, 0.12),    # the teal stripe down each flank, the fins' tips (the ship's accent)
    'pin': (lin('#17504A'), 0.5, 0.0),         # the dark pin-stripe over it, and under the fins' tips
    'glare': (lin('#1A1D20'), 0.55, 0.2),      # the anti-glare panel on the pod's nose
    'glass': (lin('#CFE9FF'), 0.1, 0.0),       # the canopy: clear in the page, the seat seen through it
    'window': (lin('#24384A'), 0.18, 0.55),    # dark panes: the cabin's windows, the ports, the pod's windows
    'rim': (lin('#9AA0A5'), 0.45, 0.3),        # window and hatch rims, the lift nozzles' rims
    'frame': (lin('#3C4248'), 0.45, 0.4),      # the canopy's frames and bows, the aft door's frame
    'trim': (lin('#4A5057'), 0.5, 0.45),       # dark metal: keel bars, stem bars, strakes, beams, hinges, the mast
    'lining': (lin('#3A4046'), 0.8, 0.1),      # the pod's inside under the glass, the gear wells' walls
    'carpet': (lin('#2F4466'), 0.9, 0.0),      # the pod's floor seen through the canopy
    'wellwall': (lin('#7E858B'), 0.8, 0.0),    # the airstair well's walls, lit grey
    'bezel': (lin('#202428'), 0.5, 0.4),       # lamp housings
    'petal': (lin('#6B655D'), 0.38, 0.65),     # the nozzles' heat-stained petals
    'shroud': (lin('#26221E'), 0.6, 0.4),      # inside the nozzles
    'shield': (lin('#5C5954'), 0.65, 0.3),     # exhaust shields and heat plates
    'chrome': (lin('#C4C9CE'), 0.28, 0.75),    # oleo pistons, handles, spinners
    'strut': (lin('#D8DBD6'), 0.45, 0.2),      # the legs' painted struts, braces and hubs
    'tyre': (lin('#2B2F33'), 0.85, 0.0),       # tyres
    'gearbay': (lin('#B3B8B4'), 0.6, 0.2),     # the gear doors' inner faces
    'yellow': (lin('#E8C21E'), 0.6, 0.05),     # grab rails, corner marks, the well's hazard edge
    'tread': (lin('#7E7D76'), 0.8, 0.3),       # tread plate: the walkway, the hatch's step
    'rail': (lin('#9EA4A8'), 0.4, 0.55),       # handrails, whips, the dish
    'lamp_belly': (lin('#FFE7B8'), 0.3, 0.0),  # lit: the tunnel's belly lamps, the gear wells' lamps
    'lamp_strip': (lin('#CFE4EA'), 0.3, 0.0),  # lit: the light strips down the tunnel's ribs
}

# The box she fills today (world/ships/sizes.json, which must not change): nothing built here
# reaches past it, and the hulls, fins and drives reach to within 0.1 m of where they do today.
ENVELOPE = {'fore': 9.25, 'aft': 10.3, 'half': 5.77, 'tall': 9.25}

# Heights.
KEEL = 1.15              # the keels over the deck, standing on the gear
BOOT = 1.95              # the boot band's top: dark under, light over (level, not with the sheer)
HAUNCH = 2.2             # the tunnel's roof where it meets the hulls' inner faces
BELLY = 2.75             # the tunnel's roof on the middle line
MAIN = 3.0               # the main deck inside; the foredeck between the bows
ROOF = 5.5               # the hulls' decks and the bridge's roof
POD = 5.55               # the pod's floor inside
SEAMS = (2.9, 3.9, 4.8)  # the plating's seam lines up the flanks, as the sheet paints them
BUTT = 1.5               # the butt seams' pitch along z; band b starts at -8.3 - 0.55 * b

# The two hulls: port at +x, starboard at -x. Stations from the transom to the stem head: k scales
# the section across, low is the section's bottom there. SECTION is the section at k = 1 as plan.js
# has it, [x from the hull's middle line, y], from the keel's edge up to the deck edge.
HULL_X = 3.8
HULL_HALF = 1.42
STERN = -8.2
STEM = 9.15
STATIONS = [(-8.2, 0.86, 1.35), (-7.6, 0.98, 1.22), (-6.8, 1.0, KEEL), (5.0, 1.0, KEEL), (6.2, 0.92, 1.3),
            (7.2, 0.74, 1.65), (8.1, 0.46, 2.3), (8.75, 0.22, 3.4), (9.15, 0.05, 4.6)]
SECTION = [(0.34, KEEL), (0.9, 1.31), (1.26, 1.67), (1.4, 2.2), (1.42, 3.58), (1.45, ROOF)]


def _slopes(xs, ys):
    """A monotone curve's slopes through points (Fritsch and Carlson): flat runs stay flat."""
    h = [b - a for a, b in zip(xs, xs[1:])]
    d = [(b - a) / w for a, b, w in zip(ys, ys[1:], h)]
    m = [d[0]] + [0.0] * (len(xs) - 2) + [d[-1]]
    for i in range(1, len(xs) - 1):
        if d[i - 1] * d[i] > 0:
            w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    return m


def _curve(xs, ys):
    m = _slopes(xs, ys)

    def at(x):
        x = min(max(x, xs[0]), xs[-1])
        i = max(0, min(len(xs) - 2, next((j for j in range(len(xs) - 1) if x <= xs[j + 1]), len(xs) - 2)))
        h = xs[i + 1] - xs[i]
        t = (x - xs[i]) / h
        return ((2 * t ** 3 - 3 * t ** 2 + 1) * ys[i] + (t ** 3 - 2 * t ** 2 + t) * h * m[i]
                + (-2 * t ** 3 + 3 * t ** 2) * ys[i + 1] + (t ** 3 - t ** 2) * h * m[i + 1])
    return at


def _linear(xs, ys):
    def at(x):
        x = min(max(x, xs[0]), xs[-1])
        i = next((j for j in range(len(xs) - 1) if x <= xs[j + 1]), len(xs) - 2)
        return ys[i] + (ys[i + 1] - ys[i]) * (x - xs[i]) / (xs[i + 1] - xs[i])
    return at


_K = _linear([s[0] for s in STATIONS], [s[1] for s in STATIONS])   # as plan.js: the lettering lies on it
_LOW = _curve([s[0] for s in STATIONS], [s[2] for s in STATIONS])  # smooth: the stem's rake has no kinks


def hull_at(z):
    """A hull's station at z: (k, low)."""
    return _K(z), _LOW(z)


def _fine():
    """SECTION with its bilge a smooth curve through the same points (the keel's flat running into
    it level), the slab side over y = 2.2 exactly plan.js's straight lines."""
    p = [(-SECTION[0][0], KEEL)] + SECTION
    out = []
    for i in range(1, 4):
        p0, p1, p2, p3 = p[i - 1], p[i], p[i + 1], p[i + 2]
        for k in range(6):
            t = k / 6
            out.append(tuple(0.5 * (2 * p1[d] + (p2[d] - p0[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t * t
                                    + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * t ** 3) for d in (0, 1)))
    return out + SECTION[3:]


SECTION_FINE = _fine()  # 21 points, keel edge to deck edge, at k = 1


def half_at(z, y):
    """How far a hull's skin stands off its own middle line at z and height y. Over the bilge
    (section heights above 2.2) this is plan.js halfAt to the millimetre."""
    k, low = hull_at(z)
    sy = KEEL + (max(low, min(ROOF, y)) - low) * (ROOF - KEEL) / (ROOF - low)
    s = SECTION_FINE
    for a, b in zip(s, s[1:]):
        if sy <= b[1]:
            return k * (a[0] + (b[0] - a[0]) * (sy - a[1]) / max(1e-9, b[1] - a[1]))
    return k * s[-1][0]


def hull_outline(z):
    """Half a hull's section at z, from the keel's middle out and up to the deck edge:
    [(x from the hull's middle line, y)]. Mirror it for the other side; the deck is flat at ROOF."""
    k, low = hull_at(z)
    return [(0.0, low)] + [(x * k, low + (y - KEEL) * (ROOF - low) / (ROOF - KEEL)) for x, y in SECTION_FINE]


def sheer(z, y):
    """A height of the amidships section carried along the hull with its sheer: what the stripe
    follows as it rises to the bow."""
    low = hull_at(z)[1]
    return low + (y - KEEL) * (ROOF - low) / (ROOF - KEEL)


def flank(cx, out):
    """A hull's side as a surface(u, v, off) for seamed() and kit.shell(): u the height y, v along
    z. cx is the hull's middle line (+-HULL_X); out 1 its outboard face, -1 its inboard."""
    from mathutils import Vector
    side = out * (1 if cx > 0 else -1)
    return lambda u, v, off=0.0: Vector((cx + side * (half_at(v, u) + off), u, v))


# The bridge: one body over the tunnel joining the hulls, from its aft face to its front face; the
# tunnel's roof an arch across it, HAUNCH at the hulls, BELLY on the middle line, carried on under
# the foredeck (a deck at MAIN between the bows) to the foredeck's own front edge.
BRIDGE_AFT = -6.6
BRIDGE_FORE = 4.8
BRIDGE_INNER = HULL_X - HULL_HALF + 0.02                                                                              # 2.40: the hulls' inner faces
FOREDECK = 7.6
BRIDGE_CORNER = 0.3                                                                                                   # the fillets where the bridge's faces meet the hulls, in plan
ROOF_PLATE = 0.012                                                                                                    # the bridge's roof stands this proud of the hulls' decks, lapping them 0.05
BEAMS = (-6.0, -4.5, -3.0, -1.5, 0.0, 1.5, 3.0, 4.5, 6.0)                                                             # the tunnel's cross-beams (0.16 wide, 0.14 deep) and their ribs
BELLY_LAMPS = ((1.15, -0.55), (1.15, 1.05), (-1.15, -0.55), (-1.15, 1.05), (0, -3.7), (0, -5.7), (0, 3.3), (0, 5.9))  # (x, z), 0.4 by 0.13


def arch(x, w=BRIDGE_INNER):
    """The tunnel's roof at x, between inner faces w off the middle line."""
    return HAUNCH + (BELLY - HAUNCH) * math.cos(min(1.0, abs(x) / w) * math.pi / 2)


def tunnel_half(z):
    """The inner faces' distance off the middle line at z, at the haunch."""
    return BRIDGE_INNER if z <= BRIDGE_FORE else HULL_X - half_at(z, HAUNCH)


def foredeck_half(z):
    """Half the foredeck's width at z: out to the bows' inner faces at MAIN."""
    return HULL_X - half_at(z, MAIN) + 0.01


# The airstair's well in the tunnel's roof (the stair itself is the page's): open from the hinge
# forward, WELL either side of the middle line, its walls up to the bay floor at MAIN.
STAIR_HINGE = (0.0, MAIN, -1.2)
STAIR_END = -1.2 + 9 * math.hypot(MAIN / 16, 0.26)  # 1.685: the well's forward edge
WELL = 0.7
HAZARD = 0.13                                       # the hazard band round the well's opening, on the arch

# The bay's doors through the hulls' inner walls, hidden inside the bridge: NO face of the hull may
# stand in them (z within BAY_DOOR_Z, y within BAY_DOOR_Y, at the inboard skin), or it stands in
# the doorway between the bay and the cabin when the page draws the hull from inside.
BAY_DOOR_Z = (-2.82, -1.98)
BAY_DOOR_Y = (MAIN, MAIN + 2.0)
INSIDE = 0.10  # nothing is built deeper than this inside the outer skin: the rooms' linings start at 0.14

# The crew pod on the bridge's roof: stations (z, half width, top) from its aft face to its nose,
# its floor edge at ROOF, its section a superellipse. Glass forward of CANOPY_AFT and over the
# sill; a bow at each of CANOPY_BOWS; no centre post (the one seat is on the middle line).
POD_STATIONS = [(-2.0, 1.42, 7.3), (-1.6, 1.6, 7.55), (2.0, 1.6, 7.62), (3.6, 1.55, 7.7), (4.8, 1.36, 7.48),
                (5.7, 0.98, 7.0), (6.3, 0.5, 6.48), (6.45, 0.08, 6.12)]
POD_POWER = 2 / (1 + 0.7 * 3)                                                # the section's exponent (a superellipse of n = 3.1)
CANOPY_AFT = 2.3
CANOPY_SILL = 6.25
CANOPY_BOWS = (2.3, 4.8)
GLARE = (5.0, 5.85)                                                          # the anti-glare panel: skin forward of z 5.0 and over y 5.85, under the sill
POD_PORTS = {'r': 0.22, 'z': (1.4, 0.2), 'y': 6.55}                          # two round windows a side, aft of the canopy
POD_AFT_WINDOWS = {'x': 0.55, 'y': 6.85, 'w': 0.36, 'h': 0.5}                # two in the aft face, either side
POD_AFT_DOOR = {'x': -0.85, 'half': 0.38, 'sill': POD + 0.02, 'head': 6.52}  # in the aft face, out onto the walkway
_POD_HALF = _curve([s[0] for s in POD_STATIONS], [s[1] for s in POD_STATIONS])
_POD_TOP = _curve([s[0] for s in POD_STATIONS], [s[2] for s in POD_STATIONS])


def pod_at(z):
    """The pod's (half width, top) at z, outside: smooth through plan.js's stations."""
    return _POD_HALF(z), _POD_TOP(z)


def pod_point(z, a):
    """A point of the pod's skin at z, a of the way round from the floor's port edge (0) over the
    top (0.5) to the starboard edge (1)."""
    half, top = pod_at(z)
    c, s = math.cos(math.pi * a), math.sin(math.pi * a)
    return (half * math.copysign(abs(c) ** POD_POWER, c), ROOF + (top - ROOF) * abs(s) ** POD_POWER, z)


# The roof aft of the pod: the walkway from the pod's aft door across to the starboard hull's deck
# (two runs of tread, rails 0.95 high either side), the mast and the dish.
WALKWAY = ((-1.23, -2.05, -0.47, -3.45), (-2.35, -2.95, -1.23, -3.45))  # (x0, z0, x1, z1)
MAST = {'at': (0.95, -3.0), 'high': 1.9, 'yard': 1.55, 'half': 0.35, 'whips': 2.05}
DISH = {'at': (0.0, -3.1), 'post': 0.42, 'r': 0.36, 'faces': (0.0, 0.8, -0.6)}

# The flanks' openings and fittings (z along the flank; the skin there is half_at).
CABIN_WINDOWS = (-5.85, -4.95, -4.05, -3.15, -0.75, 0.15, 1.05, 1.95, 2.85, 3.75, 4.65)  # port, outboard: 0.4 wide, corners 0.1
WINDOW_BAND = (MAIN + 0.85, MAIN + 1.4)                                                  # their sill and head
PORTS = (-5.6, -4.0, -2.4, -0.8, 0.8, 2.4)                                               # starboard, outboard: round, r 0.18
PORT_Y = 4.1
SIDE_HATCH = {'z': 5.1, 'y': MAIN + 1.05, 'r': 0.5}                                      # starboard, outboard: round, shut
VENTS = ((-7.25, 3.25), (-2.05, 3.25), (6.15, 3.4))                                      # outboard, both hulls: pairs 0.34 by 0.36, 0.42 apart
ACCESS = ((-4.9, 3.0, 0.8, 0.6), (3.0, 3.0, 0.7, 0.6), (-6.4, 4.45, 0.55, 0.3))          # outboard access panels: (z, y, long, high)
BOW_OVAL = {'z': 8.3, 'y': 5.0, 'half': (0.25, 0.1)}                                     # the oval cut-out high on each bow, outboard
FAIRLEADS = {'z': (7.6, 8.2), 'y': 3.55, 'r': 0.09}                                      # round fairleads under it
STERN_HATCH = {'y': 4.15, 'w': 0.72, 'h': 0.9}                                           # on each transom, over the drive
STRIPE = {'y': (2.32, 2.5), 'z': (-7.5, 8.2), 'proud': 0.012}                            # section heights: carry them with sheer()
PIN = {'y': (2.58, 2.62), 'z': (-7.4, 8.1), 'proud': 0.012}
STRAKE_Y = ROOF - 0.14                                                                   # the rubbing strake under the deck edge, outboard

# Where the page lays its lettering: keep each face smooth and clear of fittings, seams and rivets.
# (what, which face, middle, long, high)
LIVERY = [
    ('TW-21', 'each bow, outboard', (HULL_X, 4.55, 6.9), 2.0, 0.67),
    ('TW-21', 'each bow, inboard over the foredeck', (HULL_X, 3.9, 6.05), 1.65, 0.55),
    ('TWINHULL', 'each upper flank, outboard', (HULL_X, 4.88, -1.0), 4.4, 0.55),
    ('emblem', 'each flank astern, outboard', (HULL_X, 4.3, -6.95), 0.8, 0.8),
    ('emblem', "the bridge's front face", (0.0, 4.2, BRIDGE_FORE), 1.15, 1.15),
    ('TWINHULL', "each side of the pod, under its round windows", (1.612, 6.02, 0.25), 2.2, 0.31),
    ('TW-21', 'both faces of each fin, a third back along the chord', (5.02, 6.5, -6.9), 1.05, 0.33),
    ('RESCUE placard', 'starboard flank, aft of the side hatch', (-HULL_X, MAIN + 1.1, 3.85), 0.62, 0.31),
    ('ACCESS - STERN DRIVE', 'each transom, over the stern hatch', (HULL_X, 4.77, STERN), 0.75, 0.15),
]

# The engines: 'at' the middle of the nozzle's exit, r its radius, long the nacelle's length forward
# of the exit. The hull drives leave the transoms through a collar; the bridge drives stand on
# pylons on the roof aft of the pod, an intake lip and a spinner forward. The lift nozzles are in
# the keels. The page lights a disc of 0.82 r just inside each exit, facing aft: leave it clear.
DRIVE_HULL = {'at': (HULL_X, 2.55, -9.9), 'r': 0.72, 'long': 2.4}
DRIVE_BRIDGE = {'at': (1.35, 6.45, -6.4), 'r': 0.42, 'long': 2.5}
PYLON = {'root': (-4.2, -6.0), 'top': (-4.4, -5.8), 'thick': 0.17}  # z of its leading and trailing edges at the roof and under the nacelle
LIFT = {'x': HULL_X, 'y': KEEL, 'z': (4.0, -4.6), 'r': 0.42}        # four: two a hull

# The fins: one on the outboard deck edge of each hull's stern, standing well over the pod.
FIN = {'x': HULL_X + HULL_HALF - 0.2, 'low': ROOF, 'high': 8.8, 'root': (-8.0, -5.4), 'tip': (-8.25, -7.1), 'thick': 0.22, 'taper': 0.55}
FIN_TIP = 0.835  # the teal tip starts this far up the span; the pin-stripe is 0.81 to 0.835
FIN_HINGE = 0.7  # the rudder's hinge line, this far back along the chord

# The nav lamps (the page's beads and glows): model a housing under each, no lamp.
NAV = {
    'port': ((FIN['x'] + 0.12, 8.7, -7.7), (HULL_X + HULL_HALF, ROOF - 0.35, 5.6)),
    'starboard': ((-FIN['x'] - 0.12, 8.7, -7.7), (-HULL_X - HULL_HALF, ROOF - 0.35, 5.6)),
    'stern': ((HULL_X, ROOF - 0.5, STERN - 0.05), (-HULL_X, ROOF - 0.5, STERN - 0.05)),
    'stem': ((HULL_X, ROOF + 0.35, STEM - 0.05), (-HULL_X, ROOF + 0.35, STEM - 0.05)),
}

# The landing legs: two a hull, each standing straight down from its well in the keel, paired
# tyres on the deck. The well is WELL_GEAR across by long, its roof at GEAR_TOP; a door hangs open
# from each long edge.
GEAR_TOP = KEEL + 0.4
WELL_GEAR = (0.62, 1.5)
TYRE = {'r': 0.34, 'wide': 0.24, 'off': 0.26}  # two a leg, their middles off either side of the strut
LEGS = {
    'gear_pf': (HULL_X, GEAR_TOP, 4.3),
    'gear_pa': (HULL_X, GEAR_TOP, -5.4),
    'gear_sf': (-HULL_X, GEAR_TOP, 4.3),
    'gear_sa': (-HULL_X, GEAR_TOP, -5.4),
}
DOOR_OPEN = math.degrees(0.16)                 # a gear door at rest hangs this far out from straight down
DOOR_HIGH = 0.3
DOORS = {}                                     # name: (hinge, side): side 1 the well's +x edge, -1 its -x edge
for _name, (_x, _y, _z) in LEGS.items():
    for _side, _tag in ((1, 'a'), (-1, 'b')):
        DOORS[_name.replace('gear', 'door') + '_' + _tag] = ((_x + _side * WELL_GEAR[0] / 2, KEEL - 0.03, _z), _side)

# (name, pivot, parent): the fixed hull, each leg on the roof of its well, each gear door on its hinge.
NODES = [('body', (0, 0, 0), None)]
NODES += [(name, at, 'body') for name, at in LEGS.items()]
NODES += [(name, hinge, 'body') for name, (hinge, side) in DOORS.items()]

# blender/<part>.py, and the triangles each may spend: 36000 of the 40000 in all.
PARTS = ['hulls', 'bridge', 'topside', 'drivegear']
SHARES = {'hulls': 12500, 'bridge': 6500, 'topside': 7000, 'drivegear': 10000}
BUDGET = 40000

# Previews only: the legs drawn up into their wells and the doors shut over them. She has no door
# in this model to open: the way aboard is the airstair, which the page builds and lowers.
FAR = 0.06  # the far version (build.py --far): how many metres it may be off

POSES = {'gear-up': {**{name: ('x', 0, (0, 1.3, 0)) for name in LEGS},
                     **{name: ('z', -side * (90 + DOOR_OPEN)) for name, (hinge, side) in DOORS.items()}}}

# Cameras that match the reference frames (refs/twinhull/frames): (camera, target, field of view).
VIEWS = {
    'bows': ((15.0, 2.3, 25.0), (0.0, 3.6, 3.0), 40),       # 02: front quarter, the tunnel between the bows
    'flank': ((24.0, 1.6, 7.0), (5.2, 3.6, 4.5), 36),       # 03: the flank from low down, the bow to the left
    'bow-close': ((10.0, 3.0, 14.0), (4.6, 4.3, 8.0), 40),  # 04: one bow close: stem head, oval cut-out, fairleads
    'pod': ((7.5, 9.8, 14.5), (0.0, 6.4, 3.2), 35),         # 09: the pod and canopy from above and ahead
    'gear': ((8.6, 0.6, 9.2), (3.8, 0.9, 0.0), 50),         # 13: the legs and wells from the deck
    'drives': ((10.5, 3.4, -16.5), (2.4, 3.8, -8.4), 40),   # 41, 05: the sterns, the four drives and the fins
}
