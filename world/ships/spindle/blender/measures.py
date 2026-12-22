# Spindle's measures: metres in the contract's frame (world/ships/contract.md): +z the nose, +y up,
# the deck at y = 0, the ship centred on x = 0, +x the ship's own left (port). Every number is
# today's hull's, from plan.js HULL and hull.js beside this folder, so the Blender hull keeps its
# bounds (sizes.json: fore 13.9, aft 11.5, half 4.62 with the nav lamps' halos, tall 8.9), its
# stance on the deck and every point the page relies on. Every part builds to these, so the parts
# meet; nothing here is to be changed by a part.
#
# The hull front to back: the probe and the drooping nose cone with its black cap; the round fore
# spine with the canopy blister on top and the lift's opening in its belly; five platters I to V
# turning in their hub collars round the lit core; the foil aft spine; the flat tail face with
# three bells, two small nozzles and their thruster ports. It stands on two skids under the
# platters and two splayed fore legs on dish pads.
#
# What the page keeps making itself and no part models: the core's lit shells between the
# collars (a solid drum of radius 0.92, a white rod along its crown, a sheath of radius 1.24, a
# halo of radius 1.48), the lift's three threads, every flame, glow and halo, and the wash on the
# deck. A part leaves their room free (CORE_KEEP_OUT).
import math

TAU = math.tau


def paint(hexed, rough, metal=0.0):
    """A paint from the page's own hex colour: ((r, g, b) linear, roughness, metalness)."""
    def linear(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (tuple(round(linear(int(hexed[i:i + 2], 16) / 255.0), 4) for i in (1, 3, 5)), rough, metal)


###############
# Paints
###############

# Named by what they are, in the colours hull.js paints them (PAINT, COLOURS and materials()
# there). The page lays its drawn canvases on the paints marked "canvas": their faces stay smooth
# and whole (LIVERY below says where), and the previews show only their ground colour.
PAINTS = {
    'skin': paint('#E6E7E3', 0.55, 0.05),                   # canvas: the fore spine's white panels, seams, name and registry
    'belly': paint('#2A2F36', 0.70),                        # canvas: the dark tile blanket under the fore spine, below y 4.1
    'cap': paint('#17191C', 0.50),                          # canvas: the black nose cap, from z 11.4
    'hull': paint('#E6E7E3', 0.55, 0.05),                   # plain white paint: the canopy's fairing, the dish
    'seam': paint('#8A8B88', 0.60),                         # hairline seams on white paint, 0.6 of the hull's colour
    'plate': paint('#B8BDC0', 0.50, 0.15),                  # plate grey: ring frames, lips, doublers, the pad's side
    'dark': paint('#2A2F36', 0.60),                         # dark fittings: housings, the keel, brackets, the tub under the canopy
    'frame': paint('#17191C', 0.50),                        # the canopy's black frames and the ports' surrounds
    'glass': paint('#1B3A55', 0.04, 0.75),                  # the canopy's panes: see-through in the page
    'lit_port': paint('#C9B48A', 0.30),                     # the eight ports, lit warm from inside
    'tan': paint('#B8946A', 0.85),                          # the pilot's seat cushion, seen through the canopy
    'steel': paint('#59616B', 0.45, 0.50),                  # dark steel: the core's cage, the consoles under the canopy
    'metal': paint('#8E969E', 0.40, 0.35),                  # bare metal: the probe's collar, gantries, booms, hinges
    'bright': paint('#DADDE0', 0.15, 1.0),                  # polished metal: pistons, the reels' cable
    'gear': paint('#9AA1A8', 0.45, 0.30),                   # the skids, the cross tubes and the legs
    'gold': paint('#B8923F', 0.35, 0.35),                   # the footpads, the reels' drums, the probe's bronze tip, the latch
    'platter': paint('#3B4452', 0.50, 0.12),                # canvas: a platter's two faces (tracks, seams, numerals, leading arc)
    'band': paint('#F2F2EE', 0.50, 0.05),                   # a platter's white rim band
    'collar': paint('#B8BDC0', 0.55, 0.15),                 # canvas: the hub collars (bolt rows, a darker belt, soot)
    'foil': paint('#C3C8CD', 0.38, 0.25),                   # canvas: the aft spine's crinkled silver foil
    'tape': paint('#9C7C4A', 0.45, 0.30),                   # the foil's gold tape
    'placard': paint('#EEEEEA', 0.55),                      # the three SP-09 placards' plates on the foil
    'tail': paint('#7A838C', 0.70),                         # canvas: the tail face's thrust structure
    'backing': paint('#D5DADF', 0.60),                      # the pale backing plates of the thruster ports
    'bell': paint('#CDD1D4', 0.45, 0.20),                   # canvas: the bells' frosted skin
    'strap': paint('#2A2D31', 0.60),                        # the bells' hoop bands and straps
    'bell_inside': paint('#15171B', 0.80),                  # inside a bell: the page lights it from the throat
    'lit_throat': paint('#C8852E', 0.50),                   # the ember disc in each throat
    'tray': paint('#23272D', 0.75),                         # canvas: the lift's surround under the belly (chevrons, placards)
    'shaft': paint('#C9CDD0', 0.60),                        # the lift shaft's wall
    'roof': paint('#30353C', 0.60),                         # the shaft's roof
    'padtop': paint('#7E858C', 0.70),                       # canvas: the pad's tread plate
    'lit_core': paint('#8FE9FF', 0.30),                     # the lit rings of the shaft, its roof and the pad's underside
    'lit_flood': paint('#5C5A52', 0.30),                    # the floodlamps' lenses: dim until the pad lowers
    'lamp_red': paint('#FF3B30', 0.30),                     # the port nav lamp, and the beacon under the keel
    'lamp_green': paint('#3BFF6A', 0.30),                   # the starboard nav lamp
    'lamp_white': paint('#FFFFFF', 0.30),                   # the strobe on the aft spine
}

###############
# The spine
###############

AXIS_Y = 5.0                                                # the spine's axis
R = 1.3                                                     # the spine's radius: fore spine, core and aft spine alike
TOP_Y = AXIS_Y + R                                          # 6.3
BELLY_Y = AXIS_Y - R                                        # 3.7
SEGMENTS = 64                                               # sides round the spine, for every part that meets it

FORE_Z0, FORE_Z1 = 3.05, 9.7                                # the fore spine: collar I's forward face to the nose cone's root
NOSE_Z1 = 12.5                                              # the nose cone's tip, where the probe's collar sits
CAP_Z = 11.4                                                # the black cap starts here, at a ring of fasteners
NOSE_DROOP = 0.27                                           # the cone's middle falls this far by its tip
NOSE_TIP_R = 0.09
TIP_Y = AXIS_Y - NOSE_DROOP                                 # 4.73, the probe's axis
PROBE_Z1 = 13.9                                             # the probe's point: the hull's foremost
PROBE_R = 0.05                                              # the dark rod
PROBE_COLLAR = (12.48, 12.66, 0.09)                         # the fastener collar: z from, z to, radius
PROBE_TIP = 0.18                                            # the bronze point's length

AFT_Z0, AFT_Z1 = -9.4, -5.2                                 # the aft spine, in foil
RING_FRAMES_FORE = (3.2, 4.8, 6.4, 8.0, 9.6)                # the ring frames' middles along z
RING_FRAMES_AFT = (-5.9, -7.5, -9.1)
RING_FRAME = (0.14, 0.035)                                  # a frame's width along z and how proud it stands
RING_FRAME_GAPS = {4.8: (math.pi, 0.62), 6.4: (0.0, 0.55), 8.0: (0.0, 0.70), 9.6: (0.0, 0.70)}  # z: (bearing, half gap): left open for the lift and the canopy


def nose_at(z):
    """The nose cone at z (FORE_Z1 to NOSE_Z1): (radius, the section's middle y). It droops, so its
    top line runs down below the pilot's eye."""
    t = min(1.0, max(0.0, (z - FORE_Z1) / (NOSE_Z1 - FORE_Z1)))
    return max(NOSE_TIP_R, R * (1.0 - t) ** 0.82), AXIS_Y - NOSE_DROOP * t ** 1.25


def spine_at(z):
    """The fore spine and nose at z: (radius, middle y)."""
    return nose_at(z) if z > FORE_Z1 else (R, AXIS_Y)


def bearing(a, r=R, cy=AXIS_Y):
    """The point (x, y) at bearing a round a section: 0 the top, toward +x (port), radians. The
    same angle shipkit's u is and hull.js revolve() uses."""
    return (r * math.sin(a), cy + r * math.cos(a))


def _stations(z0, z1):
    zs = [3.05, 6.4, 9.0, 9.7, 9.9, 10.1, 10.4, 10.75, 11.1, 11.4, 11.7, 12.0, 12.25, 12.4, 12.5]
    out = []
    for z in zs:
        if z0 - 1e-9 <= z <= z1 + 1e-9:
            r, cy = spine_at(z)
            out.append({'z': z, 'rx': r, 'ry': r, 'cy': cy})
    return out


STATIONS_SKIN = _stations(FORE_Z0, CAP_Z)                   # shipkit.fuselage(): the white fore spine and nose, to the cap's joint
STATIONS_CAP = _stations(CAP_Z, NOSE_Z1)                    # the black cap, a piece of its own
STATIONS_NOSE = _stations(FORE_Z0, NOSE_Z1)                 # both as one surface, for shipkit.on_fuselage()

###############
# The livery on the fore spine: where the page's canvas draws, so relief lands on the drawing
###############

# The page lays one canvas (hull.js skinFace) on 'skin', 'belly' and 'cap' by position: along z
# from NOSE_Z1 aft to FORE_Z0, round by bearing. What it draws, for a part to put its relief
# exactly under, or to leave smooth:
SEAM_ZS = tuple(round(FORE_Z0 + 0.8 * k, 3) for k in range(12))    # drawn ring seams, every 0.8 m from 3.05
SEAM_BEARINGS = tuple(math.pi + TAU * k / 12 for k in range(12))   # drawn long seams: twelve rows, from the belly
BELLY_EDGE_Y = 4.1                                          # the tiles' crisp edge: below it the belly is dark
BELLY_BEARING = math.acos((BELLY_EDGE_Y - AXIS_Y) / R)      # 2.335 rad either side of the top
PORT_Y = 5.4                                                # the row of ports
PORT_BEARING = math.acos((PORT_Y - AXIS_Y) / R)             # 1.258 rad, both sides
PORT_ZS = (5.75, 6.2, 6.65, 7.1)                            # four a side
PORT_SIZE = 0.24                                            # square, round corners 0.04, in a black surround 0.035 wide
NAME_Y = 4.78                                               # SPINDLE and SP-09, both sides, painted: the faces stay smooth
NAME_BOX = (6.52, 7.88, 0.40)                               # SPINDLE: z from, z to, letter height
REGISTRY_BOX = (8.15, 8.85, 0.20)                           # SP-09 ahead of it
DOUBLER = (1.42, 3.4, 9.3, 0.16)                            # the cheek doublers: bearing (both sides), z from, z to, width
HATCHES = (                                                 # service hatches drawn as outlines with corner latches: (z0, z1, bearing0, bearing1)
    (3.5, 4.3, 1.75, 2.05),
    (3.5, 4.3, -1.75, -2.05),
    (8.75, 9.4, 0.95, 1.2),
    (8.75, 9.4, -0.95, -1.2),
    (5.4, 6.0, -0.55, -0.85),
)
UMBILICAL = (1.95, 5.4, 5.75, 0.36)                         # the umbilical plate low on the port side: bearing, z0, z1, height round; three sockets

###############
# The canopy
###############

CANOPY_Z0 = 6.4                                             # the opaque fairing rises out of the spine here
CANOPY_GLASS = 7.1                                          # the glass starts
CANOPY_HOOP = 8.4                                           # the thin middle hoop
CANOPY_SCREEN = 9.35                                        # the windscreen's hoop; ahead of it the glass rakes down
CANOPY_Z1 = 9.75                                            # the windscreen's foot on the nose
CANOPY_CY = 6.0                                             # the blister is the upper half of an ellipse about this height
CANOPY_HALF = 0.8                                           # its half width
CANOPY_TOP = 7.0                                            # its crown
CANOPY_BARS = 0.62                                          # the windscreen's two bars, bearing either side of the crown
CANOPY_HINGE = (CANOPY_HALF + 0.03, CANOPY_CY + 0.02)       # the hinge line along the port sill (x, y); the latch mirrors it at z 8.9
SEAT = {                                                    # what shows through the glass, where cockpit.js has it
    'tub': ((0.0, 6.185, 8.38), (1.4, 0.27, 2.45)),         # centre, (width, height, length): the dark floor over the spine's top
    'back': ((0.0, 6.6, 8.56), (0.46, 0.5, 0.08)),          # the seat's black shell, leant back 0.2 rad
    'headrest': ((0.0, 6.93, 8.51), (0.26, 0.16, 0.09)),
    'cushion': ((0.0, 6.4, 8.8), (0.42, 0.08, 0.4)),        # tan
    'console': ((0.5, 6.38, 8.7), (0.18, 0.12, 0.9)),       # one each side, steel
    'panel': ((0.0, 6.52, 9.36), (0.5, 0.28, 0.06)),        # the panel's middle wing, raked 0.5 rad; the outer wings at x 0.38, z 9.26, turned in 0.6
}


def canopy_rise(z):
    """The blister's height over CANOPY_CY at z: the fairing swells up to the glass, the glass runs
    level to the windscreen's hoop, the windscreen rakes down onto the nose."""
    full = CANOPY_TOP - CANOPY_CY
    if z <= CANOPY_GLASS:
        return full * (0.3 + 0.7 * math.sin((z - CANOPY_Z0) / (CANOPY_GLASS - CANOPY_Z0) * math.pi / 2))
    if z <= CANOPY_SCREEN:
        return full
    return full * (1.0 - 0.72 * ((z - CANOPY_SCREEN) / (CANOPY_Z1 - CANOPY_SCREEN)) ** 1.3)


WHIP = ((-0.623, 6.141, 4.1), (-0.85, 7.15, 3.85), (-0.98, 7.95, 3.6))  # the whip antenna: its root on the spine, the boom's head, the whip's tip

###############
# The platters, their collars and the core
###############

PLATTERS = (                                                # numbered from the nose aft: (numeral, z, radius)
    ('I', 2.775, 2.4),
    ('II', 0.825, 3.3),
    ('III', -1.125, 3.9),
    ('IV', -3.075, 3.3),
    ('V', -5.025, 2.4),
)
PLATTER_THICK = 0.3                                         # at the rim band and at the hub ring: never thicker
PLATTER_HOLE = 1.48                                         # a platter's inner edge, inside its collar
PLATTER_BAND = 0.16                                         # the white rim band's width on each face
PLATTER_WEB = (0.20, 0.26)                                  # the face's thickness just inside the band and at the hub ring: a shallow lens
PLATTER_TRACKS = (1.72, 0.62)                               # the drawn tracks run from this radius to the rim less this
PLATTER_BOLTS = (1.66, 24)                                  # the drawn bolt ring round the hub: radius, count (one at the top)
PLATTER_NUMERAL = (0.42, (90, 180, 270))                    # numerals drawn this far inside the rim at these bearings (degrees from the top)
PLATTER_ARC = 0.42                                          # the white leading arc: a crescent this deep at the top of each face
PLATTER_SIDES = (48, 56, 64, 56, 48)                        # sides round each platter, I to V: a chord under 0.4 m on every rim

HUB_R = 1.6                                                 # a collar's radius
HUB_THICK = 0.6                                             # and its length along z, centred on its platter
HUB_INNER = 1.32                                            # its bore
CORE_Z0, CORE_Z1 = -5.2, 2.95                               # the lit core, collar V to collar I
CORE_R = 1.34
CORE_KEEP_OUT = (1.25, 1.50)                                # between collars only the cage may stand between these radii, and nothing inside 1.25
CAGE_R = 1.30                                               # the cage's ribs and longerons
CAGE_LONGERONS = tuple(math.radians(30 + 60 * k) for k in range(6))
KEEL = (0.32, 0.12, AXIS_Y - CORE_R - 0.04)                 # the keel under the core, collar to collar: width, depth, middle y (3.62)
KEEL_Y = AXIS_Y - CORE_R - 0.06                             # 3.60: where the cross tubes leave it
GAPS = tuple((PLATTERS[i + 1][1] + HUB_THICK / 2, PLATTERS[i][1] - HUB_THICK / 2) for i in range(4))  # the open runs between collars: (z0, z1), 1.35 m each
CAGE_RIBS = (0.45, 0.90)                                    # a rib ring this far aft of each gap's forward end

GANTRY_Y = AXIS_Y + HUB_R                                   # 6.6: the read-arms' gantries lie along the collars' tops
ARM_PIVOT_Y = GANTRY_Y + 0.2
ARM_BEARING = 0.62                                          # an arm reaches out at this bearing, port and starboard by turns from gap I-II
ARM_INSET = 0.35                                            # its head sits this far inside the smaller neighbour's rim

LIFTERS = (                                                 # the lift thrusters' tops: under collars II and IV, on their open faces
    (1.1, 3.77, 1.255), (-1.1, 3.77, 1.255),
    (1.1, 3.77, -3.505), (-1.1, 3.77, -3.505),
)
LIFTER_TILT = 20.0                                          # degrees outboard from straight down
LIFTER_BELL = (0.07, 0.13, 0.27)                            # throat radius, mouth radius, length: the page's flame leaves the mouth


def lifter_mouth(x, y, z):
    """Where a lift thruster's flame leaves it, and the way it points."""
    s = math.copysign(math.sin(math.radians(LIFTER_TILT)), x)
    c = math.cos(math.radians(LIFTER_TILT))
    return (x + LIFTER_BELL[2] * s, y - LIFTER_BELL[2] * c, z), (s, -c, 0.0)


NAV_LAMPS = ((4.02, AXIS_Y, -1.125, 'lamp_red'), (-4.02, AXIS_Y, -1.125, 'lamp_green'))  # at platter III's rim: red to port, green to starboard; the page's halo is centred here
NAV_LAMP_R = 0.06
NAV_SHOE = (0.14, 0.2, 0.46)                                # the lamp's housing straddling the rim: no solid beyond |x| 4.08
BEACON = (0.0, AXIS_Y - CORE_R - 0.16, -2.1)                # the red beacon under the keel
STROBE = (0.0, TOP_Y + 0.12, -8.4)                          # the white strobe on the aft spine's top

###############
# The tail
###############

TAIL_Z0, TAIL_Z1 = -9.6, -9.4                               # the flat tail ring the engines stand in: its aft face at Z0
TAIL_R = 1.5
ENGINES = ((0.0, 5.62), (0.68, 4.55), (-0.68, 4.55))        # one high on the centreline, two low: (x, y) of each bell's axis
BELL_EXIT_R = 0.62
BELL_THROAT_R = 0.28
BELL_Z0, BELL_Z1 = -9.6, -11.5                              # throat at the tail face, mouth: the hull's aftmost
THROAT_DISC = (0.12, -9.725)                                # the lit ember disc: radius, z
FLAME_Z = -11.45                                            # the page's plumes start here, on each bell's axis
OMS = ((1.15, 5.7), (-1.15, 5.7))                           # the two small nozzles
OMS_R = 0.2
OMS_Z1 = -10.02                                             # their mouths
RCS = ((1.22, 5.22), (-1.22, 5.22))                         # the thruster blocks: a backing plate 0.42 x 0.30 with two rows of three 0.075 square ports
PLACARD_SIDES = (-7.34, -6.06, 4.66, 5.34)                  # SP-09 on a white placard each side of the foil: z0, z1, y0, y1
PLACARD_TOP = (-7.06, -6.34, 0.615)                         # and one across the top: z0, z1, half bearing
DISH = ((0.734, 6.073, -7.9), (1.55, 7.35, -8.25), 0.36, (0.5, 0.8, -0.2))  # the dish: its boom's foot, its head, the dish's radius, where it points


def bell_r(z, exit_r=BELL_EXIT_R):
    """A bell's inner radius at z, throat to mouth."""
    t = min(1.0, max(0.0, (z - BELL_Z0) / (BELL_Z1 - BELL_Z0)))
    return BELL_THROAT_R + (exit_r - BELL_THROAT_R) * t ** 0.6


###############
# The stance
###############

SKID_X = 2.75                                               # each skid's middle, port and starboard
SKID_R = 0.09                                               # its tube: it lies on the deck, its axis at y 0.09
SKID_Z0, SKID_Z1 = -6.0, 3.4                                # its run; forward of Z1 the toe turns up to (x, 0.31, 3.67)
SKID_CROSS = (1.8, -4.05)                                   # the cross tubes' z: through the gaps I-II and IV-V
SKID_ROOT_X = 0.25                                          # where a cross tube leaves the keel, at KEEL_Y
SKID_PADS = (-4.8, 2.0)                                     # wear pads under the skid, 0.7 long
SKID_PIVOT = (0.4, KEEL_Y, -1.125)                          # the skids' nodes, mirrored: the page folds each skid toward this point
LEG_ROOT = (0.7, 4.0, 8.0)                                  # a fore leg's root in the belly, mirrored: its node's pivot
LEG_FOOT = (1.7, 0.0, 8.6)                                  # its footpad's middle on the deck
LEG_BRACE = (0.35, 3.752, 7.0)                              # the drag brace's root on the belly, running to the knee
LEG_KNEE = tuple(LEG_ROOT[k] + ((LEG_FOOT[0], 0.16, LEG_FOOT[2])[k] - LEG_ROOT[k]) * 0.52 for k in range(3))
LEG_PAD_R = 0.35                                            # the dish footpad
FOOT_SINK = 0.01                                            # pads and skids go this far under the deck, no further

###############
# The lift
###############

LIFT_Z = 4.6                                                # the lift's axis, on the centreline under the fore spine
LIFT_OPENING_R = 0.62                                       # the lit opening in the belly
LIFT_CUT_R = 0.66                                           # the hole the fore spine's skin is cut with; the shaft's liner fills it
LIFT_LINER_R = 0.70                                         # the liner's outer radius: wider than the cut, so no gap shows
LIFT_FLOOR_Y = 4.5                                          # the shaft's roof: the main floor inside
PAD_R = 0.55
PAD_STOW_Y = 3.72                                           # the pad's top, stowed: the node's pivot
PAD_SILL_Y = 0.1                                            # the pad's top, resting on the deck
PAD_THICK = 0.08
PAD_DROP = PAD_STOW_Y - PAD_SILL_Y                          # 3.62
TRAY = (0.78, 3.62, 3.92)                                   # the surround under the belly: half its square, its lettered under face's y, its top's y
SHAFT_RINGS = (3.66, 4.12)                                  # two lit rings round the shaft's wall
REEL_R = 0.57                                               # the three reels stand this far from the lift's axis
REEL_Y = 3.92
REEL_BEARINGS = (1.22, -1.22, math.pi)                      # round the pad from +z toward +x: (sin a, cos a) in (x, z)
THREAD_TOP_Y = REEL_Y - 0.05                                # the page's threads run from the pad's rim (radius 0.51) up to here
FLOODS = ((0.98, 4.086, 4.7), (-0.98, 4.086, 4.7))          # the floodlamps' housings on the belly; their lenses face down

###############
# Nodes, parts, budget
###############

NODES = [                                                   # (name, pivot, parent): what the page moves or treats apart today
    ('body', (0.0, 0.0, 0.0), None),                        # everything fixed
    ('platter_1', (0.0, AXIS_Y, PLATTERS[0][1]), 'body'),   # each platter turns about z on the spine's axis
    ('platter_2', (0.0, AXIS_Y, PLATTERS[1][1]), 'body'),
    ('platter_3', (0.0, AXIS_Y, PLATTERS[2][1]), 'body'),
    ('platter_4', (0.0, AXIS_Y, PLATTERS[3][1]), 'body'),
    ('platter_5', (0.0, AXIS_Y, PLATTERS[4][1]), 'body'),
    ('shaft', (0.0, BELLY_Y, LIFT_Z), 'body'),              # the lift's shaft and reels: left out of pictures taken from inside the lift
    ('pad', (0.0, PAD_STOW_Y, LIFT_Z), 'body'),             # the lift pad: slides down PAD_DROP to the deck
    ('skid_l', SKID_PIVOT, 'body'),                         # port skid with its two cross tubes
    ('skid_r', (-SKID_PIVOT[0], SKID_PIVOT[1], SKID_PIVOT[2]), 'body'),
    ('leg_l', LEG_ROOT, 'body'),                            # port fore leg with its brace and pad
    ('leg_r', (-LEG_ROOT[0], LEG_ROOT[1], LEG_ROOT[2]), 'body'),
]

PARTS = ['fore', 'platters', 'aft', 'gear']                 # blender/fore.py, platters.py, aft.py, gear.py
SHARES = {'fore': 9500, 'platters': 13000, 'aft': 7900, 'gear': 5600}  # triangles each part may spend: 36000, the rest is headroom
BUDGET = 40000

FAR = 0.027            # the far version (build.py --far): how many metres it may be off
EXACT = ('POSITION',)  # packed without rounding: the page picks a side's picture by where a corner stands, and some lie on the line between two

POSES = {                                                   # previews only: {pose: {node: (axis, degrees[, slide])}}
    'gear-up': {
        'leg_l': ('x', -75), 'leg_r': ('x', -75),
        'skid_l': ('z', 0, (-1.6, 2.4, 0.0)), 'skid_r': ('z', 0, (1.6, 2.4, 0.0)),
    },
    'pad-down': {'pad': ('y', 0, (0.0, -PAD_DROP, 0.0))},
    'platters-turned': {'platter_1': ('z', 15), 'platter_2': ('z', 30), 'platter_3': ('z', 45), 'platter_4': ('z', 60), 'platter_5': ('z', 75)},
}

VIEWS = {                                                   # {name: (camera, target, fov degrees)}, each matched to a reference frame
    'ref-side': ((24.0, 1.6, -3.0), (0.0, 4.8, 0.8), 38),              # 01: near profile from the port side, a little below, nose left
    'ref-above': ((13.0, 17.0, 15.0), (0.0, 4.6, 0.5), 40),            # 02: from above, port front three-quarter
    'ref-front': ((0.0, 2.3, 27.0), (0.0, 4.4, 0.0), 30),              # 03: head-on from the deck
    'ref-nose': ((2.7, 4.1, 15.4), (0.0, 4.85, 11.4), 45),             # 14: the needle nose close, cap, collar and probe
    'ref-engines': ((1.8, 2.6, -17.5), (0.0, 5.0, -10.4), 34),         # 10: the tail from behind and below, three bells
    'ref-stance': ((8.5, 1.0, 10.5), (0.0, 2.4, 2.0), 55),             # 16, 17: legs, pads, skids and the lift's surround from low on the port bow
}
