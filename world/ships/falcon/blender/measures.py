# The Millennium Falcon's hull as Blender builds it: YT-1300 light freighter, modelled on the
# Millennium Falcon (Star Wars). Every measure two parts share is here, taken from the hull the
# page built before (plan.js and hull.js beside this folder), so the parts meet, the hull keeps
# its bounds (world/ships/sizes.json: fore 13.85, aft 12.42, half 9.77, tall 7.79) and every point
# the page relies on stays where it is.
#
# The frame is the contract's (world/ships/contract.md): metres, +z the nose (the mandibles), +y
# up, the deck at y = 0, the ship centred on x = 0, +x the ship's own left (port). The cockpit pod,
# its tube and the boarding ramp are to starboard, -x. The ship is built at three quarters of the
# real one: the saucer 19.2 m across, 26 m from the stern to the tips of the mandibles.
#
# A bearing is an angle round the saucer's centre, 0 at the nose, growing toward port (+x):
# pol(a, r) is the point at bearing a and radius r. Dead astern is pi; starboard beam is -pi / 2.
import math

TAU = math.tau

# The saucer
MID = 2.9                                                                                            # height of the saucer's middle plane over the deck
ZC = -2.6                                                                                            # the saucer's centre along the ship (x = 0)
RIM = 9.6                                                                                            # the saucer's radius, to the edge of the plate lips
SECTION = [(0, 1.75), (2.2, 1.72), (3.2, 1.62), (5.8, 1.25), (8.4, 0.95), (9.25, 0.85), (9.6, 0.8)]  # (radius, half thickness): both faces, mirrored about MID
LIP_T = 0.18                                                                                         # thickness of the upper and lower plate lips at the rim
BAND = 0.62                                                                                          # half height of the trench between the lips (0.8 - LIP_T)
TRENCH = RIM - 0.28                                                                                  # the machinery band's back wall, set in behind the lips: radius 9.32
GROOVE = RIM - 0.45                                                                                  # the floor of the groove the saucer part leaves for the rim part: radius 9.15
NOTCH = 8.0                                                                                          # between the mandibles the saucer stops at this radius (z = 5.4)
NOTCH_HALF = 1.0                                                                                     # half the notch's width: the mandibles' inner faces are at x = +-1.0
CLEAR = 1.82                                                                                         # outside radius LOW nothing under the belly hangs lower than this
LOW = 7.37                                                                                           # the owner walks under the belly outside this radius


def half_at(r):
    """Half the saucer's thickness at radius r (straight between SECTION's points)."""
    r = max(0.0, min(RIM, r))
    for (r0, h0), (r1, h1) in zip(SECTION, SECTION[1:]):
        if r <= r1:
            return h0 + (h1 - h0) * (r - r0) / (r1 - r0)
    return SECTION[-1][1]


def pol(a, r):
    """(x, z) at bearing a and radius r from the saucer's centre."""
    return (r * math.sin(a), ZC + r * math.cos(a))


def radius_of(x, z):
    return math.hypot(x, z - ZC)


def top_at(x, z):
    """Height of the upper face over (x, z)."""
    return MID + half_at(radius_of(x, z))


def belly_at(x, z):
    """Height of the lower face over (x, z)."""
    return MID - half_at(radius_of(x, z))


def rim_frame(a):
    """At bearing a: (round the saucer, up, out), unit vectors (x, y, z)."""
    return ((math.cos(a), 0.0, -math.sin(a)), (0.0, 1.0, 0.0), (math.sin(a), 0.0, math.cos(a)))


def on_face(a, r, side=1, off=0.0):
    """A point on the upper (side 1) or lower (side -1) face at bearing a, radius r, off metres proud."""
    x, z = pol(a, r)
    return (x, MID + side * (half_at(r) + off), z)


# The bounds the hull keeps (sizes.json must not change)
FORE = 13.85       # the mandibles' tips
AFT = ZC - RIM     # the stern lip, z = -12.2; the page's drive halo is what reaches -12.42
HALF = RIM + 0.17  # the docking collars' mouths, x = +-9.77: nothing else is wider
TALL = 7.79        # the top of the dish's rim: nothing else is taller
LOWEST = 0.45      # the lower turret's dome and guns stay this high or higher; only the pads touch the deck

# The rim: a deep upright trench of machinery between the two plate lips, all the way round
DOCK = (math.pi / 2, -math.pi / 2)  # the docking rings' bearings, one in each beam
DOCK_CUT = 0.125                    # half the sector each docking fairing takes out of the trench
DOCK_R = 0.74                       # the ring's radius in its fairing (it fills the band's height and stands 0.12 over the lips)
DOCK_FLOOR = RIM - 0.27             # the bottom of the ring's recess, along its axis
DOCK_MOUTH = RIM + 0.17             # the outer edge of the docking collar: HALF
BOXES = (-1.2, 0.86)                # the box fairings' bearings: aft of the tube's root, and to port by the mandible
DRIVE_HALF = 0.95                   # the sublight drive's grille: this far either side of dead astern
DRIVE_HIGH = 0.5                    # and this high, centred on MID
BURN_R = RIM + 0.062                # the page's lit band (flight.js) is a cylinder of this radius: the grille stays inside RIM
JAW_BEARING = math.asin(6.0 / RIM)  # the trench stops here (0.675) each side of the nose, where the mandibles leave the saucer
TUBE_BEARING = (-1.01, -0.69)       # the cockpit tube crosses the rim between these bearings: no trench there

# The mandibles: the two forward arms, rim-deep, the trench along their outer sides
JAW_TIP = FORE                                        # the tips' fittings reach this; the slabs end 0.30 short
JAW_START = 4.0                                       # the arms begin inside the saucer here (z); the saucer covers them back to the rim
JAW_ROOT = 4.9                                        # where an arm's outer edge leaves the rim circle (x = 6.0)
JAW_INNER = NOTCH_HALF                                # the inner faces, either side of the slot
JAW_TOP = 0.82                                        # half thickness of an arm about MID: a plate LIP_T thick top and bottom, the trench between
EDGE_ROOT = 6.0                                       # an arm's outer edge across the ship at JAW_ROOT
EDGE_TIP = 3.4                                        # and at JAW_TIP
JAW_WELLS = ((2.32, 8.4, 0.47), (2.15, 12.24, 0.34))  # (x, z, radius) of the two round wells in each arm's top, mirrored in x
JAW_LAMPS = ((3.05, 8.75), (2.54, 11.86))             # (x, z) of the round lamps under each arm, mirrored in x


def jaw_edge(z):
    """An arm's outer edge across the ship at z (mirror for starboard)."""
    if z < JAW_ROOT:
        return EDGE_ROOT
    return EDGE_TIP + (EDGE_ROOT - EDGE_TIP) * (JAW_TIP - z) / (JAW_TIP - JAW_ROOT)


# The cockpit: a tube out of the saucer to starboard and the pod on its end, one girth
AX = -8.06                                # the pod's axis: x (it points along +z)
AY = MID + 0.2                            # and its height
POD_R = 1.45                              # the pod's and the tube's radius
POD_BACK = 5.6                            # where the pod's cylinder starts (z)
CONE = 8.3                                # where the cone of framed panes starts
TIP = 9.45                                # the round pane at the cone's tip
NOSE = 0.57                               # that pane's radius
YAW = -0.34                               # the tube's heading off +z, radians: it runs back and inboard from the pod
TUBE_FROM = 7.2                           # the tube starts this far back along its line from (AX, AY, 6.0), inside the saucer
TUBE_TO = 0.85                            # and ends this far back, just behind the pod, at the banded collar
SEAT_EYE = (AX + 0.52, MID + 0.72, 7.75)  # the page looks out of the pod from here, toward +z: nothing solid ahead of it but canopy frames
PANE_ANGLES = (0.27, 0.48, 0.82)          # side glazing: the lower band and the narrow upper panes, radians up from the pod's beam


def along(s, y=None, off=0.0):
    """A point on the tube's line, s back from (AX, 6.0) toward the saucer, off metres toward the saucer's middle."""
    dx, dz = math.sin(YAW), math.cos(YAW)
    return (AX - s * dx + off * dz, AY if y is None else y, 6.0 - s * dz - off * dx)


# The turrets, the dish and the vents
TURRET_TOP = (0.0, MID + 1.83, ZC)                # the upper turret's seat on the hump; housing radius 1.46, dome 0.95, crown at y 5.39
TURRET_BELLY = (0.0, MID - 1.83, ZC)              # the lower turret's seat; ring radius 1.58, glazed dome 1.13, its lowest point at LOWEST or above
GUN_SPAN = 0.82                                   # the twin cannon either side of a dome, x = +-0.82, pointing +z, muzzles at z = ZC + 2.1
DISH_AT = (0.58, 4.3)                             # (bearing, radius) of the dish's foot on the upper face: port, forward of the turret
DISH_R = 1.65                                     # the bowl's radius
DISH_PIVOT = (2.356, 6.134, 0.746)                # the bowl's pivots in the yoke: it leans back 0.23 rad and faces bearing 2.40 (port and aft)
VENTS = (-0.86, -0.52, -0.18, 0.18, 0.52, 0.86)   # the six heat vents on the rear deck: bearings off dead astern
VENT_AT = 6.3                                     # their radius from the centre
VENT_R = 0.46                                     # and their own radius
DECK_RUNS = (0.65, 1.98, 3.86, 4.42, TAU - 0.65)  # bearings of the recessed radial service runs in the upper face

# The landing gear: five short boxy legs in a ring under the belly, each its own node
LEGS = {
    'gear_port_fore': pol(0.62, 6.2),   # (x, z) of each leg's axis: (3.602, 2.446)
    'gear_star_fore': pol(-0.62, 6.2),  # (-3.602, 2.446)
    'gear_port_aft': pol(2.15, 6.9),    # (5.775, -6.377)
    'gear_star_aft': pol(-2.15, 6.9),   # (-5.775, -6.377)
    'gear_stern': pol(math.pi, 6.4),    # (0, -9.0)
}
PAD_R = 0.625                           # a pad's radius on the deck; its sole is at y = 0 (sink it 1 cm)
WELL = (0.61, 0.52)                     # half a gear well's opening in the belly: round the saucer, and along the radius


def leg_top(name):
    """Where a leg leaves the belly, the point it folds up into: its node's pivot."""
    x, z = LEGS[name]
    return (x, belly_at(x, z), z)


# The boarding ramp, under the starboard side aft of the cockpit tube
RAMP_HEADING = -1.396                                                                    # it points out to starboard and a little forward (a bearing)
HINGE = (-4.9243, 1.5715, -3.4666)                                                       # the hinge line's middle, at the ramp's top end: the ramp node's pivot
OUT = (math.sin(RAMP_HEADING), 0.0, math.cos(RAMP_HEADING))                              # down the ramp, seen from above
ACROSS = (-math.cos(RAMP_HEADING), 0.0, math.sin(RAMP_HEADING))                          # the hinge line, toward the stern: the axis the board turns about
STOW = 0.1165                                                                            # the board's tilt shut (radians, foot up): flush with the belly; the .glb is written like this
DOWN = -0.438                                                                            # its tilt lowered, foot on the deck
LIFT = 0.3                                                                               # its top end rises this far as it comes down
RAMP_LONG = 4.2204                                                                       # hinge to toe
RAMP_WIDE = 1.3                                                                          # across; the way in between the walls is 1.24
RAMP_FACE = -0.09                                                                        # the walked face is this far under the hinge line (board's own y); the page lays its tread on it
HOLE = ((-4.8792, -2.8653), (-8.9093, -2.1536), (-9.1180, -3.3353), (-5.0879, -4.0470))  # (x, z) corners of the opening in the belly the ramp closes
RAM_AT = (3.63, 0.72)                                                                    # the page's rams take hold of the board here: this far down it, this far either side


def ramp_point(u, y, v, tilt=STOW, lift=0.0):
    """The ship's point for the board's own (u down its length, y up from the hinge line, v toward the stern)."""
    a = u * math.cos(tilt) - y * math.sin(tilt)
    h = u * math.sin(tilt) + y * math.cos(tilt) + lift
    return (HINGE[0] + OUT[0] * a + ACROSS[0] * v, HINGE[1] + h, HINGE[2] + OUT[2] * a + ACROSS[2] * v)


PAINTS = {                                        # name: ((r, g, b), roughness, metalness); the page paints each by name
    'hull': ((0.56, 0.56, 0.52), 0.62, 0.0),      # the pale grey-white skin: faces, pod, mandible tops
    'plate': ((0.38, 0.39, 0.39), 0.60, 0.0),     # the darker grey plates laid over it, and the odd panels
    'seam': ((0.07, 0.07, 0.075), 0.75, 0.0),     # the hull under the plates, seen in the seams and trenches
    'accent': ((0.36, 0.08, 0.04), 0.66, 0.0),    # the faded rust-red panels
    'machine': ((0.20, 0.21, 0.22), 0.68, 0.2),   # the machinery in the rim trench, the wells and the bays: boxes, ribs, manifolds
    'metal': ((0.52, 0.53, 0.55), 0.38, 1.0),     # bare steel: pipes, struts, canopy frames, the dish's yoke
    'bright': ((0.86, 0.87, 0.88), 0.12, 1.0),    # polished ram pistons
    'brass': ((0.72, 0.52, 0.20), 0.34, 1.0),     # the gold-capped joints and glands of the rams
    'heat': ((0.10, 0.085, 0.08), 0.50, 0.7),     # scorched metal: the drive grille's vanes, the vents' louvres
    'hose': ((0.025, 0.025, 0.028), 0.55, 0.0),   # rubber: hoses, cable looms, pad soles
    'dark': ((0.02, 0.02, 0.025), 0.80, 0.0),     # black wells and gaps: behind grilles, inside the docking rings, gun muzzles
    'glass': ((0.012, 0.014, 0.018), 0.05, 0.0),  # the canopy's panes and the turrets' windows
    'lamp': ((1.0, 0.93, 0.80), 0.30, 0.0),       # lit: the warm floodlamps under the rim, the belly and the mandibles
    'lamp_red': ((1.0, 0.10, 0.06), 0.30, 0.0),   # lit: the small red markers low on the flank and the ramp's lamp boxes
}

NODES = [                                                   # (name, pivot, parent): parents first
    ('hull', (0, 0, 0), None),                              # everything fixed: saucer, rim, mandibles, tube and pod, turrets, dish
    ('gear_port_fore', leg_top('gear_port_fore'), 'hull'),  # each leg on the point it folds into (stock.js leg shrinks it toward there)
    ('gear_star_fore', leg_top('gear_star_fore'), 'hull'),
    ('gear_port_aft', leg_top('gear_port_aft'), 'hull'),
    ('gear_star_aft', leg_top('gear_star_aft'), 'hull'),
    ('gear_stern', leg_top('gear_stern'), 'hull'),
    ('ramp', HINGE, 'hull'),                                # the board, built shut (STOW) in the ship's axes; it turns about ACROSS through HINGE
]

PARTS = ['saucer', 'rim', 'mandibles', 'cockpit', 'fittings']                                  # blender/<part>.py, built in this order
BUDGET = 40000                                                                                 # triangles in all
SHARES = {'saucer': 12500, 'rim': 8000, 'mandibles': 6000, 'cockpit': 6500, 'fittings': 7000}  # each part's share of it

POSES = {                                                                   # {pose: {node: (axis, degrees[, (dx, dy, dz) slide])}}: previews only
    'gear-up': {name: ('y', 0, (0, 1.9, 0)) for name in LEGS},              # the legs drawn up into their wells (the page shrinks them; this shows the wells empty)
    'ramp-down': {'ramp': ('z', math.degrees(STOW - DOWN), (0, LIFT, 0))},  # lowered: about the ship's z, 10 degrees off the true hinge line ACROSS, near enough to look at
}

VIEWS = {                                                  # {name: (camera, target, fov degrees)} in the ship's axes, each matched to a frame of the reference board
    'ref-02': ((-12.5, 1.3, 19.5), (-6.5, 3.4, 5.0), 36),  # frame 02: on foot off the starboard bow, the pod's cone toward the camera
    'ref-01': ((-17.0, 12.0, 19.0), (0.0, 3.0, 1.0), 38),  # frames 01 and 48: high off the starboard bow, nose right and near, the whole upper face
    'ref-05': ((-36.0, 1.8, -1.5), (-9.0, 3.2, 0.3), 45),  # frame 05: the starboard side square on, the docking ring left of the pod, nose right
    'ref-39': ((-17.5, 4.6, 6.0), (-8.0, 3.2, 7.4), 36),   # frame 39: the pod from its starboard side and a little behind, the glazing and the cone
    'ref-14': ((0.8, 0.6, 5.5), (0.0, 1.3, -2.6), 60),     # frame 14: from the deck under the nose, the lower turret, the legs and the belly
    'stern': ((7.0, 1.9, -21.0), (0.0, 2.9, -10.5), 44),   # frames 43 and 44: the drive grille along the stern, on foot
}
