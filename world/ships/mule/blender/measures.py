# The Mule's measures for its Blender hull: metres at true size in the contract's frame (+z the
# nose, +y up, the deck at y = 0, the ship centred on x = 0, +x port, the pilot's left). Every
# number here is today's hull's, read off world/ships/mule/plan.js, hull.js, cargo.js and
# stair.js, so the new hull keeps its bounds (world/ships/sizes.json: fore 13.9, aft 12.35, half
# 7.57, tall 8.8), its stance, and every point the page moves, lights, draws on or walks
# through. plan.js stays the page's source; a number changed there is changed here by hand.
#
# The four parts (PARTS) build to these and meet on real joints: cab (the cab, the neck and the
# load station under it), spine (the beam, what rides on it and the carry frame under it), drive
# (the three engines, the four lift thrusters, the four landing legs) and cargo (the six pods and
# the ground kit). What stays built in code by the page: the crew stair and its shaft (stair.js),
# the hoisted pod's four cables, every picture (names, numbers, stencils, seams' weathering),
# halos, pools of light, plumes and the beacon's glow.
import math


def rgb(code):  # '#RRGGBB' as the linear triple Blender's Base Color takes
    def lin(v):
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return tuple(round(lin(int(code[i:i + 2], 16) / 255.0), 4) for i in (1, 3, 5))


def toned(code, by):  # a paint darkened to by of itself: seams, ribs, cores
    return tuple(round(c * by, 4) for c in rgb(code))


# ---------------------------------------------------------------------------------------------
# Paints: name: ((r, g, b), roughness, metalness). The colours are mule/kit.js's PAL, by the same
# names where it has one; the page paints each name with the ship's own material (hullMats).
# Names starting "lamp" or "lit" glow in the previews; nothing else does.
# ---------------------------------------------------------------------------------------------
PAINTS = {
    'hull': (rgb('#B9B6AC'), 0.72, 0.05),                # the working grey (PAINT.hull): cab, neck, spine
    'seam': (toned('#B9B6AC', 0.6), 0.75, 0.0),          # hairline seams on the hull grey
    'plate': (rgb('#8F8D86'), 0.72, 0.05),               # access panels, cowls, housings, the load station (PAINT.plate)
    'seam_plate': (toned('#8F8D86', 0.6), 0.75, 0.0),    # seams on the plate grey
    'under': (rgb('#8F8D86'), 0.7, 0.05),                # the undersides the floods light; the page gives it a warm glow
    'dark': (rgb('#2E3236'), 0.72, 0.05),                # structure: frames, pylons, strongbacks, leg trusses (PAINT.dark)
    'band': (rgb('#D9A21B'), 0.6, 0.0),                  # the ochre band (ACCENT)
    'glare': (rgb('#202326'), 0.95, 0.0),                # the matt anti-glare panel ahead of the brow
    'steel': (rgb('#7E8388'), 0.5, 0.6),                 # bare steel: struts, rails, pipes, castings
    'chrome': (rgb('#AEB3B8'), 0.25, 0.9),               # oleo pistons, mirror faces
    'bell': (rgb('#7E8388'), 0.45, 0.7),                 # the nozzle bells
    'heat': (rgb('#5A4A40'), 0.5, 0.7),                  # heat-stained metal: bell lips and liners
    'soot': (rgb('#1A1A1A'), 1.0, 0.0),                  # exhaust soot rings
    'throat_mains': (rgb('#2A1C12'), 0.9, 0.0),          # the two big engines' throats: the page lights them together
    'throat_centre': (rgb('#2A1C12'), 0.9, 0.0),         # the centre engine's throat: lights last
    'throat_lifts': (rgb('#2A1C12'), 0.9, 0.0),          # the four lift thrusters' throats
    'rubber': (rgb('#17181A'), 0.95, 0.0),               # tyres, seals, hoses, wiper blades
    'tread': (rgb('#3F4347'), 0.7, 0.4),                 # tread plate and grating: walkway, steps
    'hazard': (rgb('#E8B21C'), 0.6, 0.0),                # hazard yellow: trunk collar, latch bars, dolly, cart, chocks, cones
    'danger': (rgb('#C8261C'), 0.6, 0.0),                # red: the hook block, the hoist frames
    'white': (rgb('#ECEBE6'), 0.55, 0.1),                # the dish
    'pod_fleet': (rgb('#4F6577'), 0.8, 0.1),             # the fleet's pod blue: P1 P2 P3 P5 and the spare
    'pod_fleet_rib': (toned('#4F6577', 0.6), 0.8, 0.1),  # its corrugation, rails and seams
    'pod_rust': (rgb('#8A3A28'), 0.8, 0.1),              # P4, a borrowed rust-red container
    'pod_rust_rib': (toned('#8A3A28', 0.6), 0.8, 0.1),
    'pod_faded': (rgb('#66735C'), 0.8, 0.1),             # P6, a faded green container
    'pod_faded_rib': (toned('#66735C', 0.6), 0.8, 0.1),
    'liner': (rgb('#C9C5B6'), 0.8, 0.0),                 # P1's hold seen through its open end: cream wall panels
    'wrap': (rgb('#1C1D1F'), 0.6, 0.0),                  # the two sheeted loads in P1
    'lit_glass': (rgb('#8A6E4A'), 0.1, 0.4),             # the cab's and the load station's glass, warm from behind (page: PAL.glass with its glow)
    'lit_port': (rgb('#FFD9A0'), 0.3, 0.0),              # the spine's porthole panes, P1's strip lamp (PAL.glow)
    'lamp_work': (rgb('#FFF4DE'), 0.3, 0.0),             # flood lenses, landing lamps, leg lamps, the tail lamp (PAL.lamp)
    'lamp_amber': (rgb('#FFB627'), 0.3, 0.0),            # the five roof marker lamps
    'lamp_red': (rgb('#FF3B30'), 0.3, 0.0),              # the port navigation lamp
    'lamp_green': (rgb('#3BFF7A'), 0.3, 0.0),            # the starboard navigation lamp, the pods' latch lamps
    'lamp_p2': (rgb('#3BFF7A'), 0.3, 0.0),               # P2's two latch lamps: the page turns them amber as it lowers
}

# ---------------------------------------------------------------------------------------------
# The body, fore to aft (plan.js CAB, NECK, LOWER, SPINE)
# ---------------------------------------------------------------------------------------------
CAB_AFT = 8.45                                                      # the back of the cab, against the neck
CAB_BELLY = 3.0                                                     # its underside
CAB_ROOF = 5.9                                                      # its flat roof
CAB_HALF = 1.6                                                      # half its width aft of the face
CAB_WALL = 0.15                                                     # the room's walls stand this far in from the skin
CAB_BROW = (11.7, 5.9)                                              # (z, y): the windscreen's top edge
CAB_SILL = (12.9, 4.4)                                              # its bottom edge, where the chin begins
CAB_CHIN = (13.15, 3.65)                                            # the chin's most forward point
CAB_FOOT = (13.1, 3.0)                                              # the nose's foot on the belly line
FACE_HALF = {'brow': 1.55, 'sill': 1.35, 'chin': 1.2, 'foot': 1.1}  # half widths as the face narrows
# (z, y) round the side view
CAB_PROFILE = [(CAB_AFT, CAB_ROOF), CAB_BROW, CAB_SILL, CAB_CHIN, CAB_FOOT, (CAB_AFT, CAB_BELLY)]
CAB_EDGE = {'roof': 0.18, 'belly': 0.10, 'face': 0.05}              # radii to round today's knife edges to; the face's stay small so the panes keep their place


def on_face(u, v):
    """A point on the windscreen's flat face: u -1 (starboard edge) to 1 (port edge), v 0 at the
    brow to 1 at the sill. The room's windows are placed by the same rule (plan.js onFace), so
    the glass must lie on this plane."""
    half = FACE_HALF['brow'] + (FACE_HALF['sill'] - FACE_HALF['brow']) * v
    return (u * half, CAB_BROW[1] + (CAB_SILL[1] - CAB_BROW[1]) * v, CAB_BROW[0] + (CAB_SILL[0] - CAB_BROW[0]) * v)


def on_chin(u, v):
    """The same on the chin's face, v 0 at the sill to 1 at the chin's forward point."""
    half = FACE_HALF['sill'] + (FACE_HALF['chin'] - FACE_HALF['sill']) * v
    return (u * half, CAB_SILL[1] + (CAB_CHIN[1] - CAB_SILL[1]) * v, CAB_SILL[0] + (CAB_CHIN[0] - CAB_SILL[0]) * v)


# panes (u0, u1, v0, v1) on_face
WINDSCREEN = [(-0.95, -0.36, 0.05, 0.95), (-0.32, 0.32, 0.05, 0.95), (0.36, 0.95, 0.05, 0.95)]
CHIN_PANES = [(-0.85, -0.12, 0.1, 0.9), (0.12, 0.85, 0.1, 0.9)]            # panes on_chin
SIDE_PANE = {'z0': 10.0, 'z1': 11.55, 'y0': 4.25, 'y1': 5.5, 'rake': 0.3}  # on each flank x = +/-CAB_HALF; the lower forward corner is rake aft of z1
EYEBROW = {'z0': 11.05, 'z1': 11.6, 'x0': 0.25, 'x1': 1.15}                # a pane in the roof over each seat, mirrored
GLASS_PROUD = 0.006                                                        # the panes stand this far off the skin, as single sheets facing out (see ROOMS)
GLARE = {'z0': 10.95, 'z1': 11.65, 'half': 1.5}                            # the anti-glare panel on the roof ahead of the brow
# five amber markers
ROOF_LAMPS = [(x, CAB_ROOF + 0.075, 11.66) for x in (-1.1, -0.55, 0.0, 0.55, 1.1)]
LANDING_LAMPS = [(0.78, 3.72, 13.24), (-0.78, 3.72, 13.24)]                # in the chin, looking forward, lens r 0.15
MIRRORS = [(2.06, 5.38, 11.68), (-2.06, 5.38, 11.68)]                      # a mirror head on an arm from (+/-1.55, 5.78, 11.3)
PITOT = ((-1.38, 4.5, 12.55), (-1.38, 4.5, 13.45))                         # on the starboard flank; its tip is the hull's most forward point
BUMPER = {'y': 3.02, 'z': 13.14, 'half': 1.15}                             # the nose foot's bar, hazard striped on its face
SIDE_DOOR = {'z0': 8.75, 'z1': 9.75, 'y0': 3.2, 'y1': 5.3}                 # drawn on the port flank by the page; its rail at z 9.88, y 3.5 to 5.2
# the step plate under it and its ladder down
SIDE_STEP = {'x': CAB_HALF + 0.08, 'y': 3.2, 'z0': 8.89, 'z1': 9.51, 'foot': 1.85}
CAB_BAND = {'y0': 3.89, 'y1': 4.21, 'z0': CAB_AFT, 'z1': 11.7}             # the ochre band on each cab flank

NECK = {'aft': 4.7, 'fore': CAB_AFT, 'half': 1.5, 'under': 3.3, 'top': 7.3}
LOWER = {'aft': 5.65, 'fore': 8.35, 'half': 1.4, 'belly': 1.0, 'top': 3.3}  # the load station hung under the neck
LOWER_PANE = {'half': 1.15, 'y0': 1.45, 'y1': 3.05, 'z': 5.65 - 0.016}      # its aft window, facing aft down the slot
PLUG = (-1.4, 3.4, 7.6)                                                     # the ground power socket the cart's cable runs to

SPINE = {'aft': -10.8, 'fore': 4.7, 'half': 1.4, 'under': 4.6, 'top': 7.3}
SPINE_EDGE = 0.12                                                           # the radius of its two top edges (and the neck's); the flanks stay flat from 4.6 to 7.18
RIBS = [SPINE['fore'] - 0.75 - i * 1.4 for i in range(11)]                  # the frames' stations: seams and rivet rows fall here
SPINE_BAND = {'y0': 6.14, 'y1': 6.46}                                       # the ochre band along each flank, the whole length
# in the band on both flanks
PORTHOLES = {'y': 6.5, 'z': (3.0, 0.0, -3.0, -6.0), 'pane': 0.22, 'frame': 0.34}
# one each flank on two saddles
TANK = {'x': SPINE['half'] + 0.45, 'y': 5.3, 'z': -4.0, 'r': 0.45, 'length': 1.8}
FLANK_HATCHES = [(3.0, 5.65, 0.5, 0.45), (-7.0, 5.7, 1.0, 0.6)]             # (z, y, wide, high) each flank
LOUVRES = [(1.9, 5.7), (-9.6, 5.7)]                                         # (z, y) each flank, three slats 0.5 long
# runs on over the neck
WALKWAY = {'half': 0.45, 'z0': -8.35, 'z1': 7.95, 'rail_x': 0.5, 'rail_y': 0.85, 'rail_z0': -7.9, 'rail_z1': 7.5}
RADIATORS = {'x': 1.0, 'z': -9.7, 'wide': 0.78, 'long': 1.8, 'tilt': 16.0}  # one each side aft, tipped outward
BERTHING = {'at': (0.0, SPINE['top'], -9.7), 'r': 0.42}                     # the ring on the roof aft
AERIAL = {'at': (-1.1, SPINE['top'], 6.6), 'tall': 1.5}                     # the whip on the neck: its tip (y 8.8) is the hull's highest point
DISH = {'at': (1.05, SPINE['top'], 5.8), 'r': 0.5, 'head': 0.85}            # on a pedestal and yoke, tipped aft and skyward
BEACON = (0.0, 7.45, -0.5)                                                  # the page's red glow sits here; the body has only its base
AFT_HATCH = {'x': -1.07, 'y': 5.95, 'wide': 0.5, 'high': 0.9}               # on the spine's aft face, starboard of the centre engine
RCS = [(1.15, 4.85), (-1.15, 4.85), (1.15, 7.05), (-1.15, 7.05)]            # (x, y) small thruster blocks on the aft face

# ---------------------------------------------------------------------------------------------
# Where the eye goes: no face may stand in these, and none may face into them
# ---------------------------------------------------------------------------------------------
# The rooms are built by the page at true size inside the hull, and the hull is drawn while the
# owner is in them. A skin is seen only from outside, so every body is a closed skin with nothing
# inside it; where the owner walks from one body into the next there is no face at all:
ROOMS = {
    'cab': ((-1.45, 1.45), (3.5, 5.6), (CAB_AFT, 12.9)),                  # (x), (y), (z): the flight deck
    'crew': ((-1.35, 1.35), (3.5, 5.7), (NECK['aft'], CAB_AFT)),          # the crew room in the neck
    'lower': ((-1.25, 1.25), (1.25, 3.25), (5.65, 8.35)),                 # the load station
    'spine': ((-1.25, 1.25), (4.8, 7.0), (-10.8, 4.7)),                   # the passage along the spine
    'p1': ((0.49, 2.81), (1.67, 3.85), (0.66, 4.0)),                      # the walked-in pod: its liner (cargo part) stands on these planes, nothing inside them
}
HATCH = {'z0': 9.1, 'z1': 10.45, 'half': 0.55}                            # the opening in the cab's belly the crew stair folds into and climbs through
WELL = {'half': 0.6, 'z0': 8.5, 'z1': 10.5, 'top': 5.75}                  # carve this out of the cab from below: the page's shaft (stair.js) lines it
STAIR_HINGE = (0.0, 3.35, 9.1)                                            # the stair's hinge, across the hatch's aft edge; its foot meets the deck at z 11.1
JOIN_Z = NECK['aft']                                                      # the joint of the cab part and the spine part: the spine's fore end is open here,
JOIN_LAP = 0.03                                                           # laps this far into the neck, and the neck's aft face is cut away inside the spine's section
P1_DOOR = {'z': 4.2, 'x0': 0.6, 'x1': 2.7, 'y0': 1.65, 'y1': 3.65}        # the opening in P1's forward end, its leaves folded back
TRUNK = {'at': (0.82, 2.35), 'half': (0.33, 0.35), 'y0': 4.0, 'y1': 4.6}  # (x, z): the drop trunk from the spine into P1, a collar outside

# ---------------------------------------------------------------------------------------------
# The cargo and what carries it (plan.js POD, PODS, BEAMS; cargo.js)
# ---------------------------------------------------------------------------------------------
POD = {'w': 2.6, 'h': 2.5, 'l': 3.7, 'belly': 1.5, 'x': 1.65, 'top': 4.0}
POD_RIB = 0.04                                                      # how far the corrugation's crests stand off a flank: the page's picture lies 1 cm past it
PODS = [                                                            # (id, node, side, z, paint, what is special)
    ('P1', 'pod_p1', 1, 2.35, 'pod_fleet', 'walked'),               # open at the front on P1_DOOR, the lit hold seen through it
    ('P2', 'pod_p2', -1, 2.35, 'pod_fleet', 'hoist'),               # lowered to the deck on four cables; a spreader frame on its top
    ('P3', 'pod_p3', 1, -1.65, 'pod_fleet', None),
    ('P4', 'pod_p4', -1, -1.65, 'pod_rust', None),
    ('P5', 'pod_p5', 1, -5.65, 'pod_fleet', None),
    ('P6', 'pod_p6', -1, -5.65, 'pod_faded', None),
]
HANG = {'x': 1.0, 'z': POD['l'] / 2 + 0.08}                         # a pod's four hangers, from its own middle: in from the flank, just past each end
# the strongbacks across under the spine
BEAMS = {'z': (4.35, 0.35, -3.65, -7.65), 'half': 3.15, 'y0': 4.3, 'y1': 4.6, 'deep': 0.3}
KEEL = {'half': 0.2, 'y0': 4.0, 'y1': 4.3, 'z0': -10.4, 'z1': 3.5}  # the beam down the slot between the pod rows
HOOK = (0.0, 3.2, 2.35)                                             # the red hook block under the hoist rail's trolley
# P2's two latch bars' pivots
LATCHES = [(-POD['x'], BEAMS['y0'] - 0.2, 2.35 + HANG['z']), (-POD['x'], BEAMS['y0'] - 0.2, 2.35 - HANG['z'])]
# where P2's cables leave
SHEAVES = [(-POD['x'] + sx * HANG['x'], BEAMS['y0'] - 0.13, 2.35 + sz * HANG['z']) for sz in (-1, 1) for sx in (-1, 1)]
HOIST_DROP = 1.5                                                    # how far P2 comes down: to the deck
# work lamps under the spine, looking down
UNDER_FLOODS = [(0.0, SPINE['under'] - 0.04, z) for z in (2.35, -1.65, -5.65, -9.5)]
# and under the cab
BELLY_FLOODS = [(1.15, 2.96, 9.5), (-1.15, 2.96, 9.5), (0.8, 2.96, 12.1), (-0.8, 2.96, 12.1)]
# on the front strongback
BEAM_FLOODS = [(0.9, BEAMS['y0'] - 0.1, 4.33), (-0.9, BEAMS['y0'] - 0.1, 4.33)]
HOIST_MARKS = 4.83                                                  # y of the HOIST POINT plates the page lays on the flanks at each strongback: leave 0.2 high clear there

# ---------------------------------------------------------------------------------------------
# The drive: engines, lift thrusters, lights (plan.js MAINS, LIFTS, LAMPS)
# ---------------------------------------------------------------------------------------------
MAINS = [                                                           # (id, axis x, y, lip z, exit radius, bell length, cowl radius, cowl z0, cowl z1, nose tip z)
    ('port', 4.6, 5.95, -12.0, 1.14, 1.44, 1.296, -10.5, -8.1, -7.4),
    ('starboard', -4.6, 5.95, -12.0, 1.14, 1.44, 1.296, -10.5, -8.1, -7.4),
    ('centre', 0.0, 5.95, -12.35, 0.665, 0.72, 0.77, -11.6, -10.8, None),
]
GIMBAL_Z = -10.8                                                    # the big engines' gimbal ring, round the bell's neck aft of the cowl
# each side; its top carries ML-12
PYLON = {'y': 5.95, 'thick': 0.5, 'z0': -10.5, 'z1': -8.1, 'x0': SPINE['half'], 'x1': 4.6}
# port's two struts, spine to nacelle; mirror for starboard
BRACES = [((1.42, 7.0, -7.6), (3.6, 6.75, -8.2)), ((1.42, 4.85, -10.5), (3.6, 5.4, -10.2))]
# each lift thruster's lip, pointing down
LIFTS = [(1.95, 4.4, 7.0), (-1.95, 4.4, 7.0), (1.85, 4.35, -8.6), (-1.85, 4.35, -8.6)]
LIFT = {'r': 0.32, 'bell': 0.4, 'housing_r': 0.4, 'housing': 0.78}  # its bell, and the housing over it up from the lip
NAV = {'red': (6.0, 5.95, -10.0), 'green': (-6.0, 5.95, -10.0), 'tail': (0.0, 6.85, -12.2)}
# the DANGER arrow on each cowl's outer flank
DANGER_FACE = {'x': 4.6 + 1.296, 'y': 5.95, 'z': -8.75, 'wide': 0.9, 'high': 0.29}
# NO STEP on each cowl's crown
NOSTEP_FACE = {'x': 4.6, 'y': 5.95 + 1.296, 'z': -9.6, 'wide': 0.9, 'high': 0.2}

# ---------------------------------------------------------------------------------------------
# The gear (plan.js LEGS; cargo.js landingLeg) and the ground kit (plan.js GROUND)
# ---------------------------------------------------------------------------------------------
LEGS = [                                                           # (node, root: the hinge and the node's pivot, foot: on the deck under the bogie's middle)
    ('leg_fp', (1.5, 4.9, 7.0), (6.2, 0.0, 7.3)),
    ('leg_fs', (-1.5, 4.9, 7.0), (-6.2, 0.0, 7.3)),
    ('leg_rp', (1.4, 5.0, -8.6), (6.2, 0.0, -8.9)),
    ('leg_rs', (-1.4, 5.0, -8.6), (-6.2, 0.0, -8.9)),
]
KNEE_T = 0.55                                                      # the knee lies this share of the way out from root to foot
OLEO_TOP = 1.6                                                     # the knee strut meets the oleo's sleeve here, straight over the foot
# two wheels in tandem, fore and aft of the foot
BOGIE = {'axle_y': 0.34, 'wheel_r': 0.34, 'wheel_w': 0.26, 'spread': 0.36, 'beam': 1.0}
LEG_LAMP_Y = 1.9                                                   # a lit lens on the leg's outer face
DRAG = {'foot_y': 1.5, 'root_y': 4.8, 'root_x': 0.8, 'aft': 1.35}  # the drag brace: from the oleo up to (root x * 0.8, 4.8, root z - 1.35)


def knee(root, foot):
    """A leg's knee, as today's: 55 % of the way out, a little under the straight line."""
    return (root[0] + (foot[0] - root[0]) * KNEE_T, root[1] - 0.4 - (root[1] - 1.9) * 0.45, root[2] + (foot[2] - root[2]) * KNEE_T)


DOLLY = {'at': (4.2, 10.55), 'half': (1.45, 2.0), 'deck': 0.5, 'tow': 1.1}  # (x, z): the spare pod P7's dolly beside the nose to port; the pod on it is 2.0 high
CART = {'at': (-3.6, 10.2), 'half': (0.7, 1.0), 'high': 0.95}               # the power cart to starboard; its cable runs to PLUG
CONES = [(7.4, 12.6), (-7.4, 12.6), (7.4, -11.6), (-7.4, -11.6)]            # 0.6 high, base r 0.17: the hull's widest points
CHOCKS = [(foot[0], foot[2] + math.copysign(0.95, foot[2])) for _, _, foot in LEGS]

# ---------------------------------------------------------------------------------------------
# The faces the page draws on: keep each flat and clear of fittings inside its rectangle
# ---------------------------------------------------------------------------------------------
LIVERY = {  # name: (what, the plane, the rectangle)
    'spine_flank': ('seams, patches, chips, streaks, MULE  ML-12 at z -0.4 y 5.4, MAX LOAD 40 T at z -5.7 y 7.12', 'x = +/-1.447', 'z -10.8..4.7, y 4.6..7.3'),
    'cab_flank': ('seams, the split line at y 3.35, the side door and STEP to port, streaks', 'x = +/-1.63', 'z 8.45..11.7, y 3.0..5.9'),
    'nose': ('ML-12 under a worn ochre cheat line', 'the chin under the panes, z 13.17', 'x -1.05..1.05, y 3.04..3.64'),
    'roof': ('seams, STEP down the walkway, NO STEP and ML-12 either side', 'y = 7.345', 'z -10.8..8.45, x -1.4..1.4'),
    'pylon': ('ML-12', 'the pylon tops, y 6.205', 'x 1.98..2.42 each side, z -9.95..-8.55'),
    'cowl': ('the DANGER arrow on the outer flank, NO STEP on the crown', 'DANGER_FACE, NOSTEP_FACE', 'see those'),
    'hoist_point': ('HOIST POINT, yellow, at each strongback', 'x = +/-1.452', 'y 4.76..4.90, 0.8 long about each BEAMS z'),
    'lift_placard': ('DANGER, yellow, on each lift housing', 'the housing forward face, z + 0.375', '0.3 x 0.12 at lip y + 0.5'),
    'pod_flank': ('seams, wear, the number, MAX LOAD 6.0 T, HOIST POINT, ML-12 CARGO POD', 'outboard, 0.05 off the flank', 'the whole flank'),
    'pod_top': ('the number, NO STEP, wear', 'y = top + 0.012', 'the whole top'),
    'pod_end': ('the number over the doors, the hazard sill, KEEP CLEAR  DOOR SWINGS', 'z = end +/- 0.014', 'the top 0.5 and bottom 0.25 of each end'),
    'spare': ('P7  SPARE', 'the spare pod port flank, x 5.55', '1.6 x 0.4 at y 1.5'),
}

# ---------------------------------------------------------------------------------------------
# Nodes, parts, budget, poses, views
# ---------------------------------------------------------------------------------------------
NODES = [                                                             # (name, pivot, parent): parents first
    ('body', (0, 0, 0), None),                                        # everything fixed: cab, neck, load station, spine, carry frame, engines, lift thrusters
] + [(node, root, 'body') for node, root, _ in LEGS] + [              # each landing leg on its hinge; the page folds it into its root
    # each pod from the middle of its belly: the page sags, swings and lowers them
    (node, (side * POD['x'], POD['belly'], z), 'body') for _, node, side, z, _, _ in PODS
] + [
    ('latch_fore', LATCHES[0], 'body'),                               # P2's latch bars: the page turns them about x as it lowers
    ('latch_aft', LATCHES[1], 'body'),
    ('ground_dolly', (DOLLY['at'][0], 0.0, DOLLY['at'][1]), 'body'),  # the spare pod on its dolly: stays on the berth
    ('ground_cart', (CART['at'][0], 0.0, CART['at'][1]), 'body'),     # the power cart and its cable
    ('ground_marks', (0, 0, 0), 'body'),                              # the four cones and the four chocks
]
PARTS = ['cab', 'spine', 'drive', 'cargo']
BUDGET = 40000
SHARES = {'cab': 8000, 'spine': 9000, 'drive': 10000, 'cargo': 9000}  # triangles; 36000, the rest is headroom
FAR = 0.06                                                            # the far version (build.py --far): how many metres it may be off

POSES = {                                                             # {pose: {node: (axis, degrees[, slide])}}, for previews only
    'gear-up': {'leg_fp': ('x', 80), 'leg_fs': ('x', 80), 'leg_rp': ('x', -80), 'leg_rs': ('x', -80)},
    'hoist-down': {'pod_p2': ('x', 0, (0, -HOIST_DROP, 0)), 'latch_fore': ('x', -63), 'latch_aft': ('x', 63)},
}
VIEWS = {                                                             # {name: (camera, target, fov)}: each stands where a reference frame was taken from
    'nose': ((1.5, 1.7, 19.5), (0.0, 4.4, 12.5), 50),                 # 19-ch54-cab-headon: the cab's face from low ahead
    'ref-01': ((-12.0, 1.5, 19.0), (0.0, 4.2, 4.0), 50),              # 01-mi10-front34-legs: low off the starboard bow
    'ref-04': ((34.0, 3.0, 0.5), (0.0, 3.8, 0.5), 40),                # 04-ch54-side-pod-attached: the port profile
    'ref-05': ((12.0, 1.6, 15.0), (0.0, 5.2, -2.0), 55),              # 05-ch54-side-spine-legs: low and forward to port, along the spine
    'ref-06': ((-2.5, 1.7, 8.8), (-0.4, 4.7, -6.0), 65),              # 06-ch54-spine-underside-hoist: up under the spine from beside the cab, to starboard (mirrored)
    'stern': ((-9.0, 2.3, -19.0), (0.0, 5.4, -9.0), 50),              # the engines from the starboard quarter (no frame shows a hauler from astern)
}
