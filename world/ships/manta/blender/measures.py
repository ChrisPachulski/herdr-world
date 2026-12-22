# The Manta's measures for its Blender hull: metres, the contract's frame (world/ships/contract.md):
# +z the nose, +y up, the deck at y = 0, the ship centred on x = 0, +x the pilot's left (port).
# Every number is today's hull's (plan.js, hull.js, gear.js, boarding.js beside this folder), so
# the new hull keeps its bounds (sizes.json: fore 8.2, half 10.48, tall 4.82), its stance and
# every point the page relies on. The skin is one pair of functions, top_y(x, z) and
# bottom_y(x, z): every part takes the surface from them, so the parts meet.
import math

TAU = math.pi * 2


def clamp(v, low=0.0, high=1.0):
    return min(high, max(low, v))


def smooth(a, b, v):
    k = clamp((v - a) / (b - a))
    return k * k * (3 - 2 * k)


def mix(a, b, k):
    return a + (b - a) * k


def curve(ts, ys):
    """A smooth curve through (ts, ys) that never overshoots (stock.js timing())."""
    last = len(ts) - 1
    lean = [(ys[i + 1] - ys[i]) / (ts[i + 1] - ts[i]) for i in range(last)]
    slope = [0.0] * len(ts)
    for i in range(1, last):
        if lean[i - 1] * lean[i] > 0:
            before, after = ts[i] - ts[i - 1], ts[i + 1] - ts[i]
            a, b = 2 * after + before, after + 2 * before
            slope[i] = (a + b) / (a / lean[i - 1] + b / lean[i])

    def at(t):
        t = clamp(t, ts[0], ts[-1])
        i = max(0, min(last - 1, max(j for j in range(len(ts)) if ts[j] <= t)))
        h = ts[i + 1] - ts[i]
        s = (t - ts[i]) / h
        return ((2 * s ** 3 - 3 * s ** 2 + 1) * ys[i] + (s ** 3 - 2 * s ** 2 + s) * h * slope[i]
                + (-2 * s ** 3 + 3 * s ** 2) * ys[i + 1] + (s ** 3 - s ** 2) * h * slope[i + 1])
    return at


# The planform (plan.js): a pointed beak, a leading edge swept 42.7 degrees, a straight trailing
# edge across the centre body, the outer trailing edge swept forward to a short tip chord.
NOSE = 8.2                                 # z of the beak's point
TAIL = -7.4                                # z of the centre body's trailing edge
TIP = 10.4                                 # x of each wing tip, where the fin stands
BODY = 3.9                                 # half width of the centre body: where the trailing edge turns forward
BEAK_A, BEAK_B, BEAK_X = 0.7, 0.0925, 1.2  # le = NOSE - a x - b x^2 out to BEAK_X, then straight
SWEEP = BEAK_A + 2 * BEAK_B * BEAK_X       # metres aft for a metre out along the leading edge (0.922)
TIP_CHORD = 1.8


def le(x):
    """z of the leading edge at x."""
    u = min(abs(x), TIP)
    if u <= BEAK_X:
        return NOSE - BEAK_A * u - BEAK_B * u * u
    return NOSE - BEAK_A * BEAK_X - BEAK_B * BEAK_X * BEAK_X - SWEEP * (u - BEAK_X)


TIP_LE = le(TIP)             # -1.256
TIP_TE = TIP_LE - TIP_CHORD  # -3.056


def te(x):
    """z of the trailing edge at x."""
    u = min(abs(x), TIP)
    if u <= BODY:
        return TAIL
    return TAIL + (TIP_TE - TAIL) * (u - BODY) / (TIP - BODY)


def chord(x):
    return le(x) - te(x)


# The section (plan.js): a deep flat-topped centre body with a drooped beak and a blunt beaver
# tail, blending over x 1.4 to 4.6 into a thin wing (11 % of chord at the root, 8 % at the tip),
# round at the leading edge and a knife at the trailing edge; the hump on top over the cockpit.
DECK_TOP = 3.45  # the flat top of the centre body
BELLY = 0.62     # its flat underside
BEAK_Y = 1.75    # the beak's point: low, so the nose droops
HUMP_Z = [-7.4, -5.5, -3.5, -1.5, 0.5, 2.0, 3.4, 4.6, 5.5, 6.4, 7.3, 8.2]
_hump_rise = curve(HUMP_Z, [0, 0.06, 0.24, 0.48, 0.78, 1.05, 1.28, 1.35, 1.1, 0.55, 0.08, 0])
_hump_half = curve(HUMP_Z, [0.8, 0.9, 1.0, 1.35, 1.6, 1.6, 1.6, 1.6, 1.5, 1.3, 0.9, 0.6])


def yle(x):
    """The height of the leading edge at x: the beak's point, then the wing's chine."""
    u = abs(x)
    return BEAK_Y + 0.6 * smooth(0, 1.6, u) + 0.03 * max(0.0, u - 1.6)


def _section(x):
    u = abs(x)
    w = smooth(1.4, 4.6, u)
    t = (0.11 + (0.08 - 0.11) * clamp((u - BODY) / (TIP - BODY))) * chord(u)
    y0 = yle(u)
    keep = 1 - smooth(3.4, 4.3, u)
    return {'y0': y0, 'up': (DECK_TOP - y0) * (1 - w) + 0.58 * t * w, 'down': (y0 - BELLY) * (1 - w) + 0.42 * t * w,
            'rise': 0.3 - 0.02 * w, 'fall': 0.9 - 0.52 * w, 'sharp': 1 - w, 'top': 0.82 * keep, 'bottom': 1.0 * keep}


def _depth(s, sec, keep):
    r = clamp(s / sec['rise'])
    pointed = 1 - (1 - r) * (1 - r)
    rounded = math.sqrt(max(0.0, 1 - (1 - r) * (1 - r)))
    q = clamp((s - sec['fall']) / (1 - sec['fall']))
    return (pointed * sec['sharp'] + rounded * (1 - sec['sharp'])) * (1 - (1 - keep) * q ** 1.7)


def along(x, z):
    """Where (x, z) is along the chord: 0 at the leading edge, 1 at the trailing edge; None off the wing."""
    a, b = le(x), te(x)
    if abs(x) > TIP or z > a or z < b:
        return None
    return (a - z) / (a - b)


def hump(x, z):
    """How high the hump stands over the centre body's top at (x, z)."""
    k = abs(x) / _hump_half(z)
    return 0.0 if k >= 1 else _hump_rise(z) * (1 - k * k) ** 2


def skin_top(x, z):
    """plan.js's upper skin (the rooms' and the walkway's floor are placed by it)."""
    s = along(x, z)
    if s is None:
        return None
    sec = _section(x)
    return sec['y0'] + sec['up'] * _depth(s, sec, sec['top']) + hump(x, z)


def skin_bottom(x, z):
    s = along(x, z)
    if s is None:
        return None
    sec = _section(x)
    return sec['y0'] - sec['down'] * _depth(s, sec, sec['bottom'])


# What only the outside has (hull.js): the nacelles standing proud over and under the engines, a
# cap over the tail the shut ramp tucks under, the skin closing round the jet pipes from FAIR to
# CUT, and the intakes' mouths held open in the leading edge.
ENGINE_X = [1.8, 3.1]                           # the four engines' |x|: two pairs, either side of the ramp
ENGINE_Y = 1.95                                 # the jet pipes' axis
BORE = 0.42                                     # a jet pipe's radius at its mouth
PIPE_MOUTH = TAIL - 0.12                        # z of each pipe's lip (-7.52): the hull's aft end
NACELLE_FROM = -2.2                             # where the nacelle bulges begin on top (under: the outer one at -3.3)
CUT = TAIL + 0.9                                # the bays round the jet pipes are cut back to here (-6.5)
FAIR = TAIL + 3.0                               # and the nacelles start closing round the pipes here (-4.4)
SEAM_X = 1.15                                   # where the centre body ends and the bays begin, |x|
BAY_X = (SEAM_X, 3.75)                          # the bays' inner and outer walls, |x|
HUG = BORE + 0.1                                # how close the nacelle's skin comes round a pipe at the cut
INTAKE_X = (2.55, 4.15)                         # an intake's inner and outer lips, |x|
INTAKE_HALF = 0.25                              # half its mouth's height at its middle
INTAKE_DUCT = 0.38                              # how far today's duct is seen to run back (go deeper: 1.2 m or more)
INTAKE_SPLIT = (INTAKE_X[0] + INTAKE_X[1]) / 2  # the splitter between an intake's two engines (3.35)
EDGE = 1e-4


def _bulge(u, z, under):
    rise = 0.0
    for xe in ENGINE_X:
        k = abs(u - xe) / 0.62
        if k >= 1:
            continue
        start = -3.3 if under and xe > 2.5 else NACELLE_FROM
        rise = max(rise, (0.08 if under else 0.12) * smooth(start, start - 1.2, z) * (1 - k * k) ** 2)
    return rise


def _hug(u):
    h = 0.25
    for xe in ENGINE_X:
        d = abs(u - xe)
        if d < HUG:
            h = max(h, math.sqrt(HUG * HUG - d * d))
    return h


def _closing(u, z):
    return smooth(FAIR, CUT, z) * smooth(BAY_X[0] - 0.05, BAY_X[0] + 0.5, u) * (1 - smooth(BAY_X[1] - 0.25, BAY_X[1], u))


def gape(x):
    """Half the height of an intake's mouth at x: an oval, 0 outside the lips."""
    t = (abs(x) - INTAKE_SPLIT) / ((INTAKE_X[1] - INTAKE_X[0]) / 2)
    return 0.0 if abs(t) >= 1 else INTAKE_HALF * (1 - t * t) ** 0.45


def _within(u, z):
    return clamp(z, te(u) + EDGE, le(u) - EDGE)


def top_y(x, z):
    """The hull's upper skin at (x, z): the surface every part builds on. z is held on the planform."""
    u = min(abs(x), TIP)
    zz = _within(u, z)
    y = mix(skin_top(u, zz) + _bulge(u, zz, False) + 0.24 * smooth(-5.6, TAIL, zz) * (1 - smooth(1.0, 1.45, u)), ENGINE_Y + _hug(u), _closing(u, zz))
    o = gape(u)
    return max(y, yle(u) + o) if o > 0 else y


def bottom_y(x, z):
    """The hull's lower skin at (x, z)."""
    u = min(abs(x), TIP)
    zz = _within(u, z)
    y = mix(skin_bottom(u, zz) - _bulge(u, zz, True), ENGINE_Y - _hug(u), _closing(u, zz))
    o = gape(u)
    return min(y, yle(u) - o) if o > 0 else y


def normal_at(x, z, under=False):
    """The skin's normal at (x, z), out of the hull."""
    f = bottom_y if under else top_y
    h = 0.01
    y = f(x, z)
    n = (-(f(x + h, z) - y) / h, 1.0, -(f(x, z + h) - y) / h)
    d = math.sqrt(sum(v * v for v in n)) * (-1 if under else 1)
    return tuple(v / d for v in n)


def on_skin(under=False):
    """The skin as a surface(u = x, v = z, off) for shipkit.seamed() and kit.shell()."""
    def surface(u, v, off=0.0):
        n = normal_at(u, v, under)
        y = (bottom_y if under else top_y)(u, v)
        return (u + n[0] * off, y + n[1] * off, _within(min(abs(u), TIP), v) + n[2] * off)
    return surface


# The bounds the whole hull keeps (world/ships/sizes.json must not change): nothing fixed to the
# hull goes outside them. The lowered ramp and the burn reach further aft; they are the page's.
BOUNDS = {'x': (-10.48, 10.48), 'y': (0.0, 4.82), 'z': (PIPE_MOUTH, NOSE)}

# The openings in the skin, and what moves in them.
CANOPY_HINGE = (0.0, 3.845, 2.95)                                       # the canopy's hinge line along its back edge, across x; y is the sill's
CANOPY_FORE = 6.45                                                      # z of the windscreen's foot
CANOPY_BOW = 5.0                                                        # z of the bow between the windscreen and the bubble
CANOPY_ARCH = 4.15                                                      # z of the arch over the middle of the bubble
CANOPY_HALF = 0.95                                                      # half its width at the sill, behind the bow
CANOPY_FRONT = 0.5                                                      # half the windscreen's width at its foot
CANOPY_OPEN = 55.0                                                      # degrees it tips up about the hinge (the page: rotation.x = -0.96 k)
CANOPY_CUT = (3.0, CANOPY_FORE)                                         # the opening in the hump's skin runs from this z to the windscreen's foot
GLASS_LIFT = 0.02                                                       # the glass lies this far over the hump's skin (top_y + GLASS_LIFT)
WELL_X = 0.82                                                           # the cockpit well's walls inside the cut (the page's own well shows through the glass)
RAMP_HINGE = (0.0, 0.95, -7.0)                                          # the ramp's hinge line at the foot of the hold's aft opening
RAMP_LONG = 2.45                                                        # the leaf's length from the hinge
RAMP_HALF = 1.1                                                         # half its width: it stands between the inner jet pipes
RAMP_FACE_Z = TAIL - 0.005                                              # the shut ramp's outer face, the beaver tail, upright at this z
RAMP_SHUT = math.atan2(TAIL - RAMP_HINGE[2], 3.3 - RAMP_HINGE[1])       # -0.1686 rad: shut, the leaf leans aft from the hinge up into the tail
RAMP_DOWN = -(math.pi / 2 + math.asin(RAMP_HINGE[1] / RAMP_LONG))       # -1.969 rad: its foot on the deck behind
HOLD_ROOF = 3.05                                                        # the header over the ramp's opening hangs down to here
PORTS = [(-1.12, 0.6, 0.5), (-1.12, 3.35, 0.4), (1.12, 3.35, 0.4)]      # the windows in the hump's flanks: (x, z, width); 0.2 tall, on top_y
STEP = {'x': (-1.35, -1.2), 'z': 4.919, 'half': 0.45, 'y': 3.42}        # the boarding step on the hump's starboard shoulder
LADDER_HEAD = (-2.35, 2.3725, 6.1665)                                   # the lip in the starboard leading edge the ladder hooks over
LADDER_OUT = (-0.6779, 0.7352)                                          # unit (x, z) square out from that leading edge
SLOT = {'wide': 0.7, 'tall': 0.22}                                      # the ladder's slot door in the leading edge at LADDER_HEAD (boarding.js builds door and ladder)
WALKWAY = {'from': (-2.316, 6.130), 'to': (-1.5, 4.934), 'half': 0.42}  # the painted walk up the root, on top_y: keep the skin under it smooth

# The gear (gear.js): where each wheel pair stands on the deck, and where each strut meets the hull.
NOSE_WHEELS = {'at': (0.0, 5.6), 'r': 0.3, 'w': 0.18, 'track': 0.13}                  # twin wheels, each this far off the centreline
MAIN_WHEELS = {'at': (3.3, -2.4), 'r': 0.42, 'w': 0.26, 'track': 0.2}                 # a pair each side, mirrored in x
NOSE_TOP = (0.0, 0.843, 5.6)                                                          # the nose strut's head on the belly: its node's pivot
MAIN_TOP = (3.3, 1.383, -1.96)                                                        # a main strut's head: it comes down 0.44 m ahead of the axle to the trailing link's pivot
MAIN_LINK = {'up': 0.68, 'ahead': 0.44}                                               # the trailing link's pivot from the axle
NOSE_BAY = {'half': 0.3, 'z': (4.85, 6.55)}                                           # the nose bay's mouth in the belly
NOSE_DOOR = {'drop': 0.8, 'notch': 0.08, 'split': 5.75, 'leaf': 0.26, 'thick': 0.03}  # the forward door across the bay's front, hung from z 6.55, and a leaf each side behind it
MAIN_BAY = {'x': (2.93, 3.85), 'z': (-3.55, -1.25)}                                   # a main bay's mouth (mirrored in x)
MAIN_DOOR = {'drop': 0.92, 'fore': 0.4, 'aft': 0.18, 'thick': 0.035}                  # the big door standing down from the bay's outboard edge; corners cut back fore and aft

# Lamps and fittings.
TIP_LAMPS = {'port': (10.35, 2.664, -1.606), 'starboard': (-10.35, 2.664, -1.606)}                                                     # red to port (+x), green to starboard
TAIL_LAMP = (0.0, 2.1, -7.45)                                                                                                          # white, on the ramp's outer face
BEACONS = [(0.0, 4.354, 1.2), (0.0, 3.576, -4.6)]                                                                                      # red, on the spine
FIN = {'root': (TIP_LE - 0.25, TIP_TE + 0.1), 'tip': (TIP_LE - 1.05, TIP_TE + 0.2), 'tall': 1.0, 'cant': 0.26, 'thick': (0.09, 0.04)}  # each tip's fin: z of its chord at root and tip, canted inboard (radians)
TIP_FAIRING = {'r': 0.085, 'z': (TIP_TE - 0.04, TIP_LE + 0.06)}                                                                        # the pod along each tip the fin stands on
BLADE = {'z': (-2.95, -2.4), 'tall': 0.24}                                                                                             # the blade antenna on the spine aft of the hump
FUEL_HATCH = (3.15, 0.5, 0.6)                                                                                                          # the fuel and service hatch on the port root: (x, z, size)
STATIC_PORTS = (0.98, 6.62)                                                                                                            # two static ports each side of the nose, (|x|, z)
ELEVONS = [(4.6, 7.3), (7.5, 9.9)]                                                                                                     # the elevons along the outer trailing edge, |x| from and to
ENGINE_DOORS = [(1.45, 2.15, -4.1, -2.5), (2.75, 3.45, -4.1, -2.5)]                                                                    # access doors over the engines, |x0|, |x1|, z0, z1 (the paint draws them dark)

# The faces the livery is drawn on: keep them smooth and clear of fittings (hull.js paintBack,
# paintBelly, paintStencils and paintTail; gear.js mainFace and noseFace; boarding.js walkwayPaint).
LIVERY = {
    'MANTA on the nose': (0.0, 7.0, 0.34),           # (x, z, letter height) on top_y
    'MT-18 port wing': (5.9, -0.9, 1.05),
    'MT-18 starboard wing': (-5.9, -2.75, 0.85),     # the house mark ahead of it
    'MT-18 under the port wing': (5.9, -0.9, 1.05),  # on bottom_y
    'MT-18 on each fin': (-2.84, -1.98),             # z from and to, both faces, 0.12 to 0.4 of the fin's height
    'shoulder patches': (4.6, 0.6),                  # about here on each wing, pale
}

PAINTS = {                                                # name: ((r, g, b), roughness, metalness); the previews' colours, today's own (kit.js PAL)
    'back': ((0.204, 0.255, 0.294), 0.62, 0.18),          # #34414B deep slate: the upper skin (the page lays paintBack on it)
    'belly': ((0.494, 0.522, 0.529), 0.70, 0.10),         # #7E8587 the underside (the page lays paintBelly on it)
    'hull': ((0.204, 0.255, 0.294), 0.62, 0.18),          # slate pieces that carry no drawn livery: fins, fairings, lips' backs
    'plate': ((0.169, 0.212, 0.247), 0.66, 0.18),         # #2B363F access panels and cut edges, a shade darker
    'seam': ((0.122, 0.153, 0.176), 0.70, 0.10),          # 0.6 of the slate: hairline seams on the back
    'seam_under': ((0.296, 0.313, 0.317), 0.70, 0.10),    # 0.6 of the belly's grey: seams underneath
    'accent': ((0.239, 0.863, 0.592), 0.50, 0.10),        # #3DDC97 mint: the fins' leading edges, the step's edge, the sill line
    'bay': ((0.235, 0.267, 0.290), 0.80, 0.15),           # #3C444A the jet pipes' bays and the header over the ramp: lit slate, never black
    'dark': ((0.078, 0.098, 0.114), 0.90, 0.10),          # #14191D throats, the inside of ducts and pipes
    'pipe': ((0.165, 0.176, 0.188), 0.45, 0.60),          # #2A2D30 the jet pipes' bells of fine tubes
    'hoop': ((0.765, 0.784, 0.792), 0.60, 0.12),          # #C3C8CA pale stiffener hoops and intake lips
    'metal': ((0.784, 0.804, 0.816), 0.50, 0.35),         # #C8CDD0 the gear's struts and links
    'chrome': ((0.839, 0.855, 0.863), 0.20, 0.90),        # #D6DADC pistons, bezels, static ports
    'tyre': ((0.094, 0.098, 0.102), 0.90, 0.00),          # #18191A
    'bay_lining': ((0.788, 0.804, 0.784), 0.75, 0.10),    # #C9CDC8 the gear bays' pale lining and the doors' inner faces
    'door': ((0.639, 0.663, 0.655), 0.70, 0.10),          # #A3A9A7 the gear doors' outer faces (the page draws the livery on them)
    'tail': ((0.494, 0.522, 0.529), 0.80, 0.05),          # the ramp's outer face, the beaver tail (the page lays paintTail on it)
    'tread': ((0.361, 0.384, 0.400), 0.80, 0.25),         # the ramp's inner face, a tread plate
    'red': ((0.839, 0.227, 0.165), 0.60, 0.05),           # #D63A2A the nose door's edge, lock pin flags, hinge lines
    'frame': ((0.118, 0.149, 0.173), 0.55, 0.30),         # #1E262C the canopy's frame outside
    'frame_in': ((0.243, 0.353, 0.322), 0.70, 0.05),      # #3E5A52 its inner face, green-grey
    'seal': ((0.353, 0.412, 0.443), 0.50, 0.25),          # #5A6971 window frames and the sill's seal
    'glass': ((0.047, 0.075, 0.090), 0.12, 0.70),         # #0C1317 the flank windows' dark panes; the canopy's glass is see-through on the page
    'canopy_glass': ((0.624, 0.788, 0.753), 0.10, 0.00),  # #9FC9C0 the canopy's panes: the page draws them clear over its own well
    'chock': ((0.890, 0.710, 0.133), 0.80, 0.00),         # #E3B522 the wheel chocks
    'lamp_port': ((1.0, 0.231, 0.184), 0.3, 0.0),         # #FF3B2F the port tip's lamp and the beacons
    'lamp_starboard': ((0.231, 1.0, 0.478), 0.3, 0.0),    # #3BFF7A
    'lamp_white': ((1.0, 0.965, 0.910), 0.3, 0.0),        # #FFF6E8 the tail lamp and the nose leg's taxi lamps
}

NODES = [                              # (name, pivot, parent): parents first; each is what the page moves or treats apart today
    ('body', (0, 0, 0), None),         # the fixed hull
    ('canopy', CANOPY_HINGE, 'body'),  # tips up about x on its back hinge (boarding.js doors)
    ('ramp', RAMP_HINGE, 'body'),      # modelled shut; the page turns it about x from there (hull.js rampTo)
    ('gear_nose', NOSE_TOP, 'body'),   # each leg with its bay's lining and its open doors: folded away as one
    ('gear_port', MAIN_TOP, 'body'),
    ('gear_starboard', (-MAIN_TOP[0], MAIN_TOP[1], MAIN_TOP[2]), 'body'),
    ('chocks', (0, 0, 0), 'body'),     # ground equipment: left on the berth
]

PARTS = ['skin', 'engines', 'canopy', 'gear']                            # blender/skin.py, engines.py, canopy.py, gear.py
SHARES = {'skin': 14000, 'engines': 9000, 'canopy': 5000, 'gear': 7000}  # triangles each part may spend: 35000, the rest of BUDGET is headroom
BUDGET = 40000

FAR = 0.06  # the far version (build.py --far): how many metres it may be off

POSES = {  # previews only: {node: (axis, degrees[, slide])}
    'gear-up': {'gear_nose': ('x', 90), 'gear_port': ('x', 90), 'gear_starboard': ('x', 90)},
    'ramp-down': {'ramp': ('x', math.degrees(RAMP_DOWN - RAMP_SHUT))},
    'canopy-open': {'canopy': ('x', -CANOPY_OPEN)},
}

VIEWS = {                                                       # {name: (camera, target, fov degrees)}, each matched to a reference frame (refs/manta/frames)
    'ref-02-front': ((2.6, 0.9, 16.5), (0.0, 2.3, 4.0), 40),    # 02: low and close off the nose, the nose leg and its door
    'ref-03-side': ((27.0, 2.0, 3.0), (0.0, 2.5, 3.0), 28),     # 03: the port flank, nose to the left: beak, hump, main door
    'ref-07-pipes': ((6.8, 0.8, -11.8), (2.4, 2.0, -7.2), 40),  # 07: from below and behind, a pair of jet pipes
    'ref-09-intake': ((3.2, 2.3, 11.5), (3.2, 2.45, 5.3), 35),  # 09: straight into the port intake
    'ref-11-high': ((10.0, 7.5, 17.0), (0.0, 2.5, 0.0), 45),    # 11: high off the port bow, the whole wing landed
    'ref-19-gear': ((7.4, 1.2, 0.9), (3.5, 0.8, -2.4), 40),     # 19: the port main leg and its door
}
