# The Rocinante's measures for her Blender hull: metres, in the ship's own frame as the page has
# it today (world/ships/rocinante/hull.js). She stands on her tail: +y is the NOSE (the deck is
# y = 0, the tallest prong's tip y = 19.96), +z is DORSAL, -x is PORT (the airlock's side), +x
# starboard. The contract's "+z nose" does not hold for her: she is a tower, and every part is
# built upright in these axes. Every table below is copied from hull.js so the new hull keeps her
# bounds (world/ships/sizes.json: half 7.7 and fore 9.36 are the berth's gangway, which stays
# code-built in boarding.js; aft 3.06 is a ventral foot pad's edge; tall 19.96 the red prong), her
# stance and every point the page relies on. The parts build to these, so they meet.
import math

# ---- the armour's sections, tail to nose: (y, half beam, dorsal z, ventral z, chamfer) --------
# An eight-sided section: flat flanks, flat dorsal and ventral faces, four chamfers. hull.js SKIN.
SKIN = [
    (2.94, 2.30, 1.85, -1.75, 0.72),                        # the engineering block's aft bevel
    (3.20, 2.75, 2.08, -2.02, 0.66),                        # the engineering block, the widest
    (5.63, 2.75, 2.08, -2.02, 0.66),
    (5.84, 2.43, 2.08, -1.84, 0.57),                        # the step in, forward of the airlock
    (7.51, 2.43, 2.08, -1.84, 0.57),
    (7.82, 1.79, 1.64, -1.61, 0.51),                        # the waist: the recessed flank bays
    (10.12, 1.76, 1.56, -1.53, 0.47),
    (10.63, 2.04, 1.68, -1.60, 0.56),                       # the crew block, the name band on its flanks
    (13.02, 1.94, 1.59, -1.42, 0.51),
    (13.45, 1.31, 1.10, -1.08, 0.42),                       # the neck
    (15.05, 1.24, 1.03, -1.17, 0.36),
    (15.48, 1.63, 1.23, -1.39, 0.44),                       # the bow block, painted red
    (16.92, 1.23, 0.73, -1.29, 0.43),
    (17.48, 0.46, 0.01, -0.85, 0.18),                       # the chisel
    (17.74, 0.22, -0.22, -0.69, 0.13),
]
TAIL = SKIN[0][0]                                           # 2.94: the armour's aft end, capped; the cage hangs below
NOSE = SKIN[-1][0]                                          # 17.74: the armour's fore end, capped; the prongs go on
TOP = 19.96                                                 # the red prong's tip: the hull's height (sizes.json tall)
BENDS = [row[0] for row in SKIN]

# The eight faces, by the corner each starts at (hull.js corners()): 0 starboard-dorsal chamfer,
# 1 STARBOARD flank, 2 starboard-ventral chamfer, 3 VENTRAL, 4 port-ventral chamfer, 5 PORT flank,
# 6 port-dorsal chamfer, 7 DORSAL.
STARBOARD, VENTRAL, PORT, DORSAL = 1, 3, 5, 7
CHAMFERS = (0, 2, 4, 6)


def outer(y):
    """The armour's section at height y: (half beam, dorsal z, ventral z, chamfer), straight
    between the rows of SKIN and held at its ends."""
    i = 0
    while i < len(SKIN) - 2 and y > SKIN[i + 1][0]:
        i += 1
    a, b = SKIN[i], SKIN[i + 1]
    p = min(1.0, max(0.0, (y - a[0]) / (b[0] - a[0])))
    return tuple(a[k] + (b[k] - a[k]) * p for k in range(1, 5))


def corners(y, grow=0.0):
    """The section's eight corners at y as (x, z), from the starboard-dorsal one round by
    starboard, ventral and port. grow pushes every face out that far."""
    hw, zf, zb, c = outer(y)
    w, front, back = hw + grow, zf + grow, zb - grow
    return [(w - c, front), (w, front - c), (w, back + c), (w - c, back),
            (-w + c, back), (-w, back + c), (-w, front - c), (-w + c, front)]


def facet(face, y, u, off=0.0):
    """A point (x, y, z) on face 0..7 at height y, u from 0 to 1 across it (corner face to corner
    face + 1), off metres out along the face's outward normal. hull.js facet(): the page lays the
    drawn livery on the armour by exactly this (face, y, u), so the armour is built from it."""
    pts = corners(y)
    x, z = pts[face]
    x1, z1 = pts[(face + 1) % 8]
    dx, dz = x1 - x, z1 - z
    length = math.hypot(dx, dz)
    return (x + dx * u - dz / length * off, y, z + dz * u + dx / length * off)


def on_facet(face):
    """Face 0..7 as a surface(u, v, off) for shipkit.seamed(), plated(), panel() and kit.shell():
    v is the height y, u runs 0 to 1 across the face BACKWARDS (u here is 1 - facet()'s u), which
    winds the sheets as shipkit.on_fuselage does. Not yet proved in a render: if a sheet shows
    hot pink, it is wound inside out, and the part swaps its u range."""
    from mathutils import Vector
    return lambda u, v, off: Vector(facet(face, v, 1.0 - u, off))


# ---- openings and steps in the armour (hull.js armour(), in facet() terms) --------------------
DOOR = {'y0': 3.3, 'y1': 5.4, 'half': 0.62}                 # the airlock's doorway in the PORT face, centred on z = 0
SILL = (-2.75, 3.3, 0.0)                                    # the doorway's sill on the port face: the gangway's floor meets it
DOOR_DEPTH = 0.55                                           # how far the doorway's walls go in before the leaves
SOCKET = (PORT, 3.74, 0.03)                                 # the berth umbilicals' socket (face, y, u), aft of the doorway
CARGO_HATCH = {'x': 0.56, 'y': 6.68, 'z': 2.08, 'width': 1.37, 'length': 1.62, 'depth': 0.91}   # the dorsal cargo well
CARGO_HINGE = (0.56, 6.68 + 1.62 / 2, 2.08 + 0.033)         # the lid's hinge line (along x) at its fore edge
CARGO_SWING = -2.7                                          # radians about x, shut to open
BAY = {'y0': 7.89, 'y1': 9.99, 'u0': 0.13, 'u1': 0.90, 'depth': 0.29}      # the flank bay, PORT and STARBOARD, floored
TRENCH = {'y0': 10.67, 'y1': 14.85, 'u0': 0.09, 'u1': 0.25, 'depth': 0.13}  # the handrail trench, PORT and STARBOARD
BOW_WELL = {'y0': 16.91, 'y1': 17.67, 'u0': 0.30, 'u1': 0.70, 'depth': 0.26}  # DORSAL, between the prongs' roots
RAISED = [                                                  # (faces, y0, y1, u0, u1, proud): the blocks standing off the armour
    ((PORT, STARBOARD), 10.66, 12.86, 0.28, 0.98, 0.28),    # the name band's block: ROCINANTE is drawn on its face
    ((PORT, STARBOARD), 12.96, 13.56, 0.30, 0.94, 0.24),
    ((PORT,), 5.42, 5.93, 0.03, 0.95, 0.43),                # the overhang above the airlock (reference frame 13)
    ((STARBOARD,), 5.42, 5.93, 0.03, 0.95, 0.27),
    ((PORT,), 3.35, 5.30, 0.04, 0.25, 0.12),                # beside the doorway: a badge is drawn on it
    ((STARBOARD,), 3.35, 5.30, 0.12, 0.88, 0.16),           # the big aft panel: the season-2 badge and the horse
    (CHAMFERS, 3.24, 5.57, 0.02, 0.98, 0.15),               # the engineering block's corner panels (frame 03)
    (CHAMFERS, 6.02, 7.38, 0.08, 0.92, 0.12),
    (CHAMFERS, 10.66, 12.91, 0.05, 0.95, 0.21),
    (CHAMFERS, 15.58, 16.85, 0.08, 0.94, 0.09),
    ((DORSAL,), 10.78, 12.91, 0.15, 0.88, 0.74),            # the dorsal block over the crew section
    ((VENTRAL,), 10.28, 12.97, 0.07, 0.93, 0.98),           # the ventral pod (frame 06)
    ((VENTRAL,), 14.02, 14.69, 0.09, 0.88, 0.43),
    ((DORSAL,), 14.07, 14.94, 0.21, 0.79, 0.14),
]

# ---- fittings on the armour, as (face, y, u, off) in facet() terms ----------------------------
PRONGS = [                                                  # (x, z, root y, tip y, tip): the nose's sensor booms
    (-0.84, 0.03, 17.02, 19.96, 'red'),                     # red lamp at the tip; the hull's highest point
    (0.88, -0.96, 16.94, 19.91, 'spade'),                   # a flat spade head
    (0.03, -0.49, 17.72, 19.45, 'white'),                   # the short one, white lamp
]
CAMERA_ARRAYS = [(PORT, 16.57, 0.51), (STARBOARD, 16.57, 0.51), (VENTRAL, 16.57, 0.51)]   # three triangular wells each
PDC_MOUNTS = [(6, 5.08), (0, 9.76), (4, 9.71), (2, 13.25), (6, 13.25), (4, 5.16)]         # (chamfer face, y), u 0.5
RAIL_GUN = (DORSAL, 4.83, 0.79)                             # the long barrel on the engineering block, pointing to the nose
LAUNCHER = (VENTRAL, 15.09, 0.48, 0.21)                     # the torpedo tube's mouth; the page flies the torpedo from here
BAY_HARDWARE = (8.94, 0.515, -0.244)                        # (y, u, off) in each flank BAY: the framed machinery
BELLY_HATCH = (VENTRAL, 11.56, 0.5, 0.904)                  # the framed service hatch on the ventral pod (frame 08)
DORSAL_FRAME = (DORSAL, 11.77, 0.50, 0.454)                 # the framed panel on the dorsal block (frame 09)
MAZE = (DORSAL, 9.58, 0.50, 0.03)                           # the maze-pattern panel amidships, 1.2 m square (frame 09)

# ---- the drive ---------------------------------------------------------------------------------
BELL = {'lip': 0.25, 'radius': 2.04, 'top': 1.88, 'top_r': 1.65}   # the Epstein bell: its mouth 0.25 over the deck
BELL_PROFILE = [(0.25, 2.04), (0.68, 2.00), (1.05, 1.94), (1.47, 1.86), (1.88, 1.65)]      # (y, radius) outside
BELL_INSIDE = [(0.298, 1.875), (0.47, 1.81), (0.70, 1.67), (1.09, 1.40), (1.45, 0.92)]     # the chamber narrowing
IGNITION = {'y': 1.46, 'r': 0.89}                           # the disc the page lights: paint 'ignition', one piece
DRIVE_AT = (0.0, 0.225, 0.0)                                # where the page hangs the plume (drive.js driveAt), radius 1.86
CAGE_Y = (1.29, 3.18)                                       # the lattice cage: from the bell's shoulder up to the hull
CAGE_HULL = [(2.15, 1.73), (2.66, 1.02), (2.66, -1.01), (2.15, -1.73), (-2.15, -1.73), (-2.66, -1.01), (-2.66, 1.02), (-2.15, 1.73)]
CAGE_BASE = [(1.63, 1.59), (2.19, 0.81), (2.19, -0.81), (1.63, -1.59), (-1.63, -1.59), (-2.19, -0.81), (-2.19, 0.81), (-1.63, 1.59)]
RCS_VENTS = [(sx * 2.29, 2.56, sz * 1.61) for sx in (-1, 1) for sz in (-1, 1)]   # the corner jets' mouths, lamps beside them

# ---- the landing gear: four legs, each its own node -------------------------------------------
GEAR = {                                                    # name: (top, foot): the pivot on the hull, the pad's middle
    'gear_pd': ((-2.3, 3.8, 1.65), (-3.3, 0.0, 2.55)),      # port dorsal
    'gear_pv': ((-2.3, 3.8, -1.65), (-3.3, 0.0, -2.55)),    # port ventral
    'gear_sd': ((2.3, 3.8, 1.65), (3.3, 0.0, 2.55)),        # starboard dorsal
    'gear_sv': ((2.3, 3.8, -1.65), (3.3, 0.0, -2.55)),      # starboard ventral
}
PAD = {'wide': 1.16, 'deep': 1.02, 'high': 0.30}            # a foot pad: its edge at |x| 3.88, |z| 3.06 is the hull's box
GEAR_BRACE = ((1.73, 2.56, 1.33), (2.99, 1.30, 2.27))       # the drag brace, hull to leg, for sx = sz = +1; mirror it
FAIRING = ((0.61, 3.17, 2.46), (2.28, 2.66, 2.04))          # the red fairing on a leg, (y, |x|, |z|) low and high

# ---- the berth's gangway: NOT in the model (boarding.js dock() builds it), a neighbour only ---
GANTRY = {'x': (-7.64, -6.46), 'foot': 9.15, 'head': 1.2, 'platform_y': 3.3, 'tube_x': (-7.64, -2.85), 'tube_half': 1.03, 'tube_high': 2.16}

# ---- where the livery is drawn: leave these faces flat and clean ------------------------------
# The page lays today's drawn atlas (plates, bands, the name, the pinstripes, wear) on the armour
# by (face, y, u): every armour piece of face N is painted 'skin_N', and nothing else is.
LIVERY = {
    'name_flank': ((PORT, STARBOARD), 10.05, 14.0, 0.29, 0.71),   # ROCINANTE on the pale band, on the RAISED name block
    'name_dorsal': (DORSAL, 13.2, 14.2, 0.3, 0.7),                # ROCINANTE, small, near the top of the dorsal face
    'pinstripes': ((PORT, STARBOARD, DORSAL), 3.34, 15.5, 0.25, 0.76),   # two red lines the hull's length
    'bow_red': (tuple(range(8)), 15.74, 17.89, 0.07, 0.93),       # the bow block, solid red
    'aft_red': ((PORT, STARBOARD), 3.43, 5.45, 0.09, 0.91),       # the engineering block's red panels
    'badge_bow': ((PORT, STARBOARD), 15.95, 0.47, 0.94, 1.36),    # (faces, y, u, wide, high): season-2 octagon badge
    'badge_aft_port': (PORT, 4.32, 0.17, 0.96, 0.76),
    'badge_aft_starboard': (STARBOARD, 4.32, 0.53, 1.55, 1.68),
    'horse_port': (PORT, 4.37, 0.83, 0.67, 0.76),                 # the horse's head and its red name bar (frame 14)
    'horse_starboard': (STARBOARD, 4.37, 0.62, 0.67, 0.76),
    'airlock_sign': (PORT, 5.64, 0.5, 0.57, 0.14),                # "36-A / AIRLOCK" over the doorway
    'belly_sign': (VENTRAL, 11.56, 0.5, 0.91, 1.45),              # "SERVICE 04" on the belly hatch
}

# ---- the model ---------------------------------------------------------------------------------
PAINTS = {                                                  # name: ((r, g, b), roughness, metalness); hull.js finishes()
    'seam': ((0.22, 0.23, 0.25), 0.7, 0.3),                 # joints: 0.6 of the armour's colour, never black
    'plate': ((0.27, 0.29, 0.33), 0.64, 0.3),               # a second tone of armour (#444B53)
    'frame': ((0.27, 0.31, 0.35), 0.68, 0.40),              # structure: frames, collars, the cage, the bell (#464F58)
    'edge': ((0.46, 0.51, 0.54), 0.52, 0.48),               # worn bright edges, rails, pistons (#75828A)
    'tread': ((0.20, 0.25, 0.28), 0.76, 0.28),              # dark worked metal: pads, the bell's inside (#343F48)
    'void': ((0.15, 0.19, 0.23), 0.86, 0.19),               # recess floors and backs (#26313B), never black
    'alloy': ((0.51, 0.52, 0.50), 0.68, 0.44),              # bare alloy: hoops, hinges, collars (#838480)
    'red': ((0.57, 0.26, 0.27), 0.73, 0.24),                # the ship's red: leg fairings, latches (#924346)
    'warning': ((0.76, 0.63, 0.40), 0.72, 0.22),            # the doorway's hazard strips (#C2A167)
    'lip': ((0.46, 0.51, 0.54), 0.52, 0.48),                # the bell's lip: the page makes it glow with the burn
    'ignition': ((0.07, 0.09, 0.11), 0.8, 0.0),             # the bell's ignition disc: the page lights it
    'lamp_blue': ((0.61, 0.84, 1.0), 0.3, 0.0),             # running lamps (#9CD6FF)
    'lamp_white': ((0.91, 0.95, 0.98), 0.3, 0.0),           # the doorway's lamps, the white prong tip (#E8F3F9)
    'lamp_mark': ((0.95, 0.46, 0.40), 0.3, 0.0),            # red marker lamps: the red prong, the belly hatch (#F27567)
}
for _face in range(8):                                      # the armour, a paint for each face so the page can lay the
    PAINTS['skin_%d' % _face] = ((0.36, 0.39, 0.41), 0.64, 0.3)   # drawn livery on it by (face, y, u) (#5C6369)

_DOOR_Y = (DOOR['y0'] + DOOR['y1']) / 2
NODES = [                                                   # (name, pivot, parent): parents first
    ('body', (0, 0, 0), None),                              # the fixed hull: armour, fittings, the cage
    ('bell', DRIVE_AT, 'body'),                             # the Epstein bell with its lip and ignition disc
    ('door_fore', (SILL[0] + 0.40, _DOOR_Y, DOOR['half'] / 2), 'body'),    # the airlock's leaves: each slides 0.42 m
    ('door_aft', (SILL[0] + 0.40, _DOOR_Y, -DOOR['half'] / 2), 'body'),    # along z away from the other
    ('lock_shut', SILL, 'body'),                            # the dark back seen through the leaves' joint: shown shut
    ('lock_open', SILL, 'body'),                            # the lit chamber behind the leaves: shown once ajar
    ('cargo_lid', CARGO_HINGE, 'body'),                     # turns about x by CARGO_SWING
] + [(name, top, 'body') for name, (top, foot) in GEAR.items()]   # a leg folds into its own top

PARTS = ['armour', 'fittings', 'drive', 'gear']             # blender/armour.py, fittings.py, drive.py, gear.py
SHARES = {'armour': 12000, 'fittings': 9500, 'drive': 9500, 'gear': 5000}   # triangles: 36000, 4000 of headroom
BUDGET = 40000

FAR = 0.06           # the far version (build.py --far): how many metres it may be off
EXACT = ('NORMAL',)  # packed without rounding: the page picks a side's picture by which way it faces, and some lie on the line between two

POSES = {                                                   # previews only; the page moves the nodes itself
    'gear-up': {'gear_pd': ('z', 35), 'gear_pv': ('z', 35), 'gear_sd': ('z', -35), 'gear_sv': ('z', -35)},
    'doors-open': {'door_fore': ('z', 0, (0, 0, 0.42)), 'door_aft': ('z', 0, (0, 0, -0.42))},
    'cargo-open': {'cargo_lid': ('x', math.degrees(CARGO_SWING))},
}
VIEWS = {                                                   # {name: (camera, target, fov degrees)}, matched to reference frames
    'ref14-stance': ((-20.0, 7.5, 13.0), (-1.0, 5.0, 0.0), 30),     # 14: landed, the lower hull, the doorway and a foot
    'ref03-bell': ((-7.0, 0.6, -6.0), (0.0, 3.2, 0.0), 50),         # 03: the bell, the cage and the engineering block
    'ref06-side': ((30.0, 10.0, 0.0), (0.0, 10.0, 0.0), 40),        # 06: the whole profile, dorsal to the right
    'ref09-dorsal': ((3.0, 22.0, 9.0), (0.0, 6.0, 1.5), 45),        # 09: down the dorsal face to the stern
    'ref08-bow': ((-5.0, 23.0, -8.0), (0.0, 15.0, -1.0), 45),       # 08: the prongs and the belly hatch from off the nose
    'ref12-up': ((-4.5, 1.8, -3.5), (-1.5, 14.0, 0.0), 60),         # 12: on foot, looking up the armour's courses
}
