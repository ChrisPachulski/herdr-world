# Serenity's measures for her Blender hull: metres in the contract's frame (+z the nose, +y up, the
# deck at y = 0, the ship centred on x = 0, +x her own port side). Every number is today's hull's
# (../hull.js, ../lines.js, ../ramp.js), so the new hull keeps her bounds (fore 14, aft 12.45, half
# beam 8.31, 9.29 tall), her stance on the deck and every point the page turns, lights or draws
# on. Every part builds to these, so the parts meet. Nothing here is drawn.
import math

TAU = math.tau
MID = math.pi / 2


def rgb(code):
    """A paint's colour from the page's hex: linear, as Blender's Base Color wants it."""
    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(round(lin(int(code[i:i + 2], 16) / 255), 4) for i in (1, 3, 5))


PAINTS = {                                                  # name: (colour, roughness, metalness); the page paints each by name
    'hull': (rgb('#a7abaf'), 0.54, 0.24),                   # the skin: PAINT.hull
    'plate': (rgb('#868c8f'), 0.56, 0.24),                  # second-tone panels and laps: PAINT.plate
    'seam': (rgb('#646669'), 0.70, 0.10),                   # hairline seams, 0.6 of the hull
    'iron': (rgb('#646361'), 0.62, 0.30),                   # frames, collars, struts, the door's bulkhead
    'belly': (rgb('#756f67'), 0.60, 0.20),                  # the warm grey under the body
    'duct': (rgb('#434a50'), 0.67, 0.29),                   # recessed machinery, gills, vanes
    'dark': (rgb('#2a2e31'), 0.80, 0.10),                   # the bottoms of recesses, intake and nozzle throats
    'silver': (rgb('#c1c5c6'), 0.35, 0.80),                 # bare bright metal: pistons, lips, rubbed edges
    'brass': (rgb('#aa9473'), 0.50, 0.40),                  # latches and the door's small plates
    'rust': (rgb('#8b564a'), 0.70, 0.05),                   # the red-brown band on the neck's top (ACCENT #8C4D3D)
    'glass': (rgb('#3b4e5b'), 0.20, 0.25),                  # every window: dark, a soft sheen
    'rim': (rgb('#e5d49e'), 0.48, 0.15),                    # the ring of pale panels round the stern (lit by the burn)
    'louver': (rgb('#686252'), 0.52, 0.19),                 # the stern cage's louvers (lit by the burn)
    'spill': (rgb('#969b9d'), 0.54, 0.24),                  # the two collars either side of the rim (lit by the burn)
    'lamp': (rgb('#ffdfad'), 0.30, 0.0),                    # the warm running lamps
    'lamp_orange': (rgb('#ff863e'), 0.30, 0.0),             # the pods' two lamps each
    'lamp_white': (rgb('#ffffff'), 0.30, 0.0),              # the one lamp on the dome's crown
}
SEAM_WIDTH = 0.012                                          # a seam's ribbon at her size (kit default 7 mm is for a fighter)

# ---- The lofts -------------------------------------------------------------------------------
# Sections tail to nose, as ../lines.js has them: (z, centre height, half beam, rise above the
# centre, drop below it, squareness above, squareness below). Squareness 2 is an ellipse.
HEAD = [                                                    # z 7.4 to 14: the wedge, lines.js HEAD
    (7.4, 6.97, 1.97, 1.75, 1.33, 2.6, 4.0),
    (8.6, 7.10, 2.14, 1.98, 1.37, 2.35, 4.0),
    (10.0, 7.20, 2.09, 1.70, 1.19, 2.7, 3.8),
    (11.4, 7.00, 1.85, 1.57, 0.83, 2.45, 2.35),
    (12.6, 6.74, 1.54, 1.36, 0.71, 2.15, 2.25),
    (13.4, 6.36, 1.16, 0.91, 0.59, 2.0, 2.4),
    (13.85, 6.01, 0.74, 0.51, 0.37, 1.8, 2.5),
    (14.0, 5.91, 0.48, 0.24, 0.20, 2.0, 2.6),
]
NECK = [                                                    # z 0.6 to 8.95: deep, wide, flat-topped, lines.js NECK
    (0.6, 5.85, 2.7, 2.05, 2.05, 4.0, 4.0),
    (2.2, 5.95, 2.45, 2.05, 2.1, 4.0, 4.0),
    (3.5, 6.0, 2.3, 2.1, 2.2, 4.0, 4.0),
    (5.5, 6.3, 2.1, 2.05, 1.98, 3.4, 3.3),
    (6.6, 6.55, 1.84, 1.96, 1.77, 3.0, 3.1),
    (7.8, 6.87, 1.71, 1.82, 2.12, 3.0, 2.5),
    (8.52, 7.0, 1.72, 1.79, 1.80, 3.0, 2.5),
    (8.95, 7.02, 1.77, 1.60, 1.05, 2.8, 2.7),
]
CARGO = [                                                   # z -4.6 to 3.5: the deep cargo body, hull.js CARGO
    (-4.6, 3.25, 2.90, 2.38, 2.47, 3.0, 3.5),
    (-3.45, 3.38, 3.35, 2.53, 2.83, 2.8, 3.4),
    (-1.7, 3.39, 3.48, 2.52, 2.98, 2.8, 3.6),
    (0.5, 3.40, 3.5, 2.45, 3.04, 2.7, 3.7),
    (2.35, 3.42, 3.38, 2.25, 3.01, 2.7, 3.5),
    (3.5, 3.40, 2.66, 2.2, 2.99, 2.8, 4.0),
]
SHOULDERS = [                                               # z -4.48 to 3.5: the dome over the body, hull.js SHOULDERS
    (-4.48, 5.13, 2.77, 1.54, 0.72, 2.0, 2.05),
    (-3.66, 5.29, 3.82, 2.57, 0.82, 2.20, 2.05),
    (-2.42, 5.44, 4.18, 3.39, 0.89, 2.32, 2.05),
    (-0.84, 5.53, 4.28, 3.43, 1.00, 2.36, 2.05),
    (0.52, 5.48, 4.17, 3.32, 0.94, 2.29, 2.05),
    (1.56, 5.35, 3.80, 2.60, 0.85, 2.17, 2.05),
    (2.72, 5.25, 2.65, 1.31, 0.79, 2.10, 2.05),
    (3.5, 5.20, 2.43, 0.76, 0.62, 2.94, 2.05),
]
TAIL = [                                                    # z -12.2 to -3.0: the round rear section, hull.js TAIL
    (-12.20, 3.85, 0.70, 0.70, 0.67, 2, 2),
    (-11.82, 3.86, 1.47, 1.47, 1.44, 2, 2),
    (-11.15, 3.87, 2.23, 2.27, 2.05, 2.0, 2.07),
    (-10.30, 3.89, 2.48, 2.55, 2.46, 2.05, 2.1),
    (-9.40, 3.91, 2.72, 2.81, 2.73, 2.07, 2.15),
    (-8.55, 3.94, 2.93, 3.03, 3.01, 2.11, 2.17),
    (-7.56, 3.94, 3.16, 3.26, 3.26, 2.13, 2.23),
    (-6.15, 3.92, 3.38, 3.51, 3.48, 2.15, 2.30),
    (-5.15, 3.90, 3.27, 3.33, 3.45, 2.21, 2.52),
    (-4.21, 3.90, 2.96, 2.89, 3.33, 2.32, 2.77),
    (-3.00, 3.85, 3.24, 3.12, 3.30, 2.43, 3.12),
]
SHUTTLE = [                                                 # each shuttle's casing, about x = SHUTTLE_X either side
    (-0.63, 4.54, 0.77, 0.59, 0.57, 3.1, 3.1),
    (0.02, 4.48, 1.15, 0.93, 0.79, 3.0, 3.0),
    (1.48, 4.46, 1.20, 0.91, 0.78, 2.85, 2.85),
    (2.41, 4.43, 1.06, 0.78, 0.64, 2.7, 2.7),
    (2.99, 4.41, 0.41, 0.32, 0.30, 2.4, 2.4),
]
SHUTTLE_X = 3.37
SHUTTLE_WINDOW = {'a': (0.19, 0.59), 'z': (1.54, 2.42)}     # the long narrow window in each casing


def clamp(v):
    return min(1.0, max(0.0, v))


def ring_at(rings, z):
    """The section of a loft at z, straight between its listed sections (lines.js ringAt)."""
    i = 0
    while i < len(rings) - 2 and z > rings[i + 1][0]:
        i += 1
    a, b = rings[i], rings[i + 1]
    k = clamp((z - a[0]) / (b[0] - a[0]))
    return (z,) + tuple(a[j] + (b[j] - a[j]) * k for j in range(1, 7))


def rim(ring, a, inset=0.0):
    """A point of a section at angle a round it: 0 the port side's middle, MID the top."""
    z, cy, hw, top, bottom, above, below = ring
    c, s = math.cos(a), math.sin(a)
    n = above if s >= 0 else below
    x = (hw - inset) * math.copysign(abs(c) ** (2 / n), c)
    y = cy + ((top - inset) if s >= 0 else (inset - bottom)) * abs(s) ** (2 / n)
    return (x, y, z)


def on_skin(rings, a, z, out=0.0):
    """A point on a loft's skin, out metres beyond it (lines.js onSkin)."""
    return rim(ring_at(rings, z), a, -out)


WINDSCREEN_SWEEP = [(10.15, 0.0), (11.8, 0.67), (12.51, 0.43), (13.82, 0.31), (14.0, 0.0)]


def windscreen_at(a, station, out=0.0):
    """The head's skin with its stations swept aft at the sides round the one peaked windscreen
    (lines.js windscreenAt): the bridge's panes inside lie on this very surface."""
    z = station
    for i in range(1, len(WINDSCREEN_SWEEP)):
        z1, d1 = WINDSCREEN_SWEEP[i]
        if station > z1:
            continue
        z0, d0 = WINDSCREEN_SWEEP[i - 1]
        if station <= z0:
            break
        k = (station - z0) / (z1 - z0)
        z -= abs(math.cos(a)) ** 1.25 * (d0 + (d1 - d0) * k)
        break
    x, y, zz = on_skin(HEAD, a, z, out)
    ridge = clamp((station - 12.4) / 1.42) * clamp((14 - station) / 0.18)
    return (x, y + 0.19 * ridge * max(0.0, math.sin(a)) ** 2, zz)


def head_point(a, z, out=0.0):
    """The head as drawn (hull.js headSurface): the windscreen's sweep, and below the glass a
    chine carrying the cheek into the chin."""
    x, y, zz = windscreen_at(a, z, out)
    below = max(0.0, -math.sin(a))
    reach = clamp((z - 9.1) / 2.0) * clamp((14 - z) / 0.46)
    chine = clamp((below - 0.09) / 0.18)
    x += math.copysign(1.0, x) * reach * chine * (0.16 - 0.49 * clamp((below - 0.27) / 0.66)) if x else 0.0
    return (x, y - 0.14 * reach * chine * below, zz)


def neck_point(a, z, out=0.0):
    return on_skin(NECK, a, z, out)


def cargo_point(a, z, out=0.0):
    """The cargo body (hull.js cargoSurface): its front corners set back either side of the door."""
    x, y, zz = on_skin(CARGO, a, z, out)
    return (x, y, zz - max(0.0, abs(x) - DOOR_HALF) * 0.29 * clamp((z - 2.35) / 1.15))


def dome_point(a, z, out=0.0):
    """The dome (hull.js domeSurface): its brow swept, fore and aft, toward the crown. The name is
    painted on this surface: keep to it within 2 cm inside NAME_FACE."""
    slope = math.sin(math.pi * clamp((z + 4.48) / 5))
    return on_skin(SHOULDERS, a, z + slope * (z + 2.25) * 0.28 * max(0.0, math.sin(a)), out)


def tail_point(a, z, out=0.0):
    return on_skin(TAIL, a, z, out)


def shuttle_point(side, a, z, out=0.0):
    x, y, zz = on_skin(SHUTTLE, a, z, out)
    return (x + side * SHUTTLE_X, y, zz)


def skin(point):
    """One of the surfaces above as shipkit wants it for seamed(), plated() and kit.shell():
    surface(u, v, off), u the angle from the top toward +x, v the distance along z."""
    from mathutils import Vector
    return lambda u, v, off=0.0: Vector(point(MID - u, v, off))


# ---- Where the parts meet --------------------------------------------------------------------
HEAD_JOINT_Z = 8.95                                         # the neck's last section, inside the head's first 1.5 m
NECK_ROOT_Z = 0.6                                           # the neck's aft face, sunk in the dome (the body's lane closes round it)
BODY_FACE_Z = 3.5                                           # the body's flat front face under the neck: the cargo door's wall
WAIST_Z = -4.5                                              # the dark collar where body and stern meet (the stern's lane makes the collars)
BODY_AFT_Z = -4.6                                           # the body's skin ends here, inside the stern's big collar
STERN_FORE_Z = -5.57                                        # the stern's skin starts at its first collar; its loft runs on to -3.0 inside the body
COLLARS = [(-4.50, 0.13, 0.77, 'dark'), (-5.03, 0.55, 0.80, 'plate'), (-5.57, 0.17, 0.33, 'duct'),
           (-7.91, 0.20, 0.33, 'iron'), (-8.80, 0.10, 0.24, 'plate')]  # (z, rise, width, paint) round the tail
BELLY_Y = 0.37                                              # her belly's lowest skin over the deck

# ---- The cargo door and the ramp (the way aboard) --------------------------------------------
SILL = (0.0, 0.9, 3.5)                                      # the ramp's hinge line and the room's origin: never move it
DOOR_HALF = 1.4                                             # the opening: 2.8 wide
DOOR_HIGH = 2.6                                             # and 2.6 tall, from the sill
HOLLOW = {'wide': 3.8, 'high': 4.0, 'deep': 5.8}            # behind the door the hull is empty: the page draws the bay there
RAMP_WIDE = 2.7                                             # the leaf, 5 cm clear of each jamb
RAMP_LEAF = 2.6                                             # as tall as the door; shut it stands on the sill from y 0.9 to 3.5
RAMP_THICK = 0.12                                           # from z 3.5 (the walked face, local z = 0) out to 3.62
RAMP_REACH = 0.35                                           # the tread runs this far out of the leaf's free end
RAMP_TILT = math.asin((SILL[1] - 0.1) / (RAMP_LEAF + RAMP_REACH))
RAMP_OPEN = math.degrees(MID + RAMP_TILT)                   # the leaf's swing about x from shut: 105.7 degrees
RAM_ACROSS = 1.62                                           # the rams' x either side (drawn by ../ramp.js, stretched as the leaf moves)
RAM_ANCHOR = (SILL[1] + DOOR_HIGH - 0.2, SILL[2] + 0.1)     # (y, z) of each ram's lug on the door frame
RAM_LUG = (1.9, 0.06)                                       # (along the leaf, out of it) of each ram's lug on the leaf's edge
DOOR_LAMPS = [(s * 1.58, 3.19, 3.81) for s in (-1, 1)]      # one lamp each side of the door's head

# ---- The engine pods ---------------------------------------------------------------------------
POD_PIVOT = (6.86, 3.22, 0.40)                              # the port pod's trunnion; starboard at -x. It turns about x
POD_AXIS_Y = -0.92                                          # the drum's own axis hangs this far under the trunnion (y 2.30)
POD_PROFILE = [                                             # (z from the pivot, radius): exhaust aft, intake forward
    (-2.65, 0.62), (-2.65, 0.78), (-2.50, 0.92), (-2.25, 1.12),
    (-2.09, 1.19), (-1.92, 1.19), (-1.87, 1.08), (-1.72, 1.16),
    (-1.55, 1.30), (-1.36, 1.31), (-1.27, 1.22),
    (-0.99, 1.44), (-0.40, 1.45), (-0.35, 1.40), (-0.29, 1.45),
    (0.89, 1.43), (0.94, 1.37), (1.04, 1.43), (2.02, 1.36),
    (2.62, 1.21), (3.02, 1.04), (3.31, 0.92), (3.45, 0.82),
    (3.43, 0.73), (3.30, 0.70), (3.14, 0.70), (3.11, 0.61), (2.93, 0.60),
]
POD_R = 1.45                                                # her half beam is POD_PIVOT x + POD_R = 8.31: no wider
POD_INTAKE = {'z': 3.20, 'r': 0.70, 'back': 2.945}          # the grille's plane, the lip's inner radius, the dark back
POD_EXHAUST = {'z': -2.17, 'r': 0.49, 'lip_z': -2.66}       # where the page hangs its exhaust disc and glow: leave it open
POD_LAMPS = [((0.62, POD_AXIS_Y - 0.43, 3.20), (0.48, -0.24, 1.0)), ((1.18, POD_AXIS_Y + 0.50, 2.43), (1.0, 0.27, 0.46))]  # (from the pivot, facing), port's; mirror x
PYLON = {'root_x': 3.06, 'tip_x': 5.68, 'y': (2.82, 3.63), 'z': (-1.12, 1.71), 'trunnion_r': 0.50}  # the fixed arm from body to pod
POD_STAND = -90.0                                           # degrees about x: thrust down to lift and land; 0 level on the berth

# ---- The gear -----------------------------------------------------------------------------------
GEAR_X = 2.48                                               # every leg's top, either side
GEAR = {                                                    # each leg: its top (the node's pivot), knee and foot, port's; mirror x
    'front': {'top': (GEAR_X, 1.38, 2.20), 'knee': (2.96, 0.54, 2.68), 'foot': (3.22, 0.195, 2.51)},
    'rear': {'top': (GEAR_X, 1.62, -4.55), 'knee': (2.96, 0.54, -4.74), 'foot': (3.22, 0.195, -5.01)},
}
PAD_R = 0.58                                                # a foot's three toes reach this far; soles on y = 0
SKID_PIVOT = (0.0, 3.2, -9.0)                               # the stern skid folds into this
SKID_PATH = [(-4.65, 0.58, 2.16), (-6.35, 0.22, 2.40), (-8.05, 0.10, 2.46), (-9.55, 0.23, 2.35),
             (-10.65, 0.55, 2.11), (-11.67, 1.02, 1.82), (-12.32, 1.50, 1.53)]  # (z, underside y, x) of each rail, port's
SKID_RAIL = (0.34, 0.27)                                    # a rail's width and depth
SKID_STRUTS = [1, 3, 4]                                     # the path points a strut rises from, to 0.51 inboard and 1.16 up

# ---- The stern's drive ---------------------------------------------------------------------------
DRIVE_Y = 3.85                                              # the drive's axis
HUB = {'z': (-12.45, -12.17), 'r': 0.74, 'nozzles': [(0, 0, 0.17), (-0.32, 0.13, 0.127), (0.32, 0.13, 0.127), (-0.18, -0.30, 0.12), (0.18, -0.30, 0.12)]}
CAGE = {'z': (-12.2, -8.55), 'ribs': 8, 'slats': [-11.69, -11.28, -10.84, -10.41, -9.96, -9.48]}  # ribs at TAU * (i + 0.5) / 8
RIM_LAMPS = {'z': (-9.35, -8.85), 'count': 18, 'out': 0.119}  # the pale panels, paint 'rim'
SPILL = [(-9.62, 0.15, 0.51), (-8.58, 0.13, 0.48)]          # (z, rise, width) of the two collars in paint 'spill'
STERN_WINDOWS = {'a': (0.18, 0.30), 'z0': -7.76, 'pitch': 0.285, 'count': 8}  # a row each side
BLOOM_RING = (-9.1, 0.37)                                   # the page's twelve glows sit at tail_point(a, z, out): nothing may stand prouder there

# ---- Glass ---------------------------------------------------------------------------------------
def _panes():
    out = []
    for side in (1, -1):
        def a(lo, hi):
            return (MID - hi, MID - lo) if side > 0 else (MID + lo, MID + hi)
        out.append({'a': a(0.045, 0.63), 'z': (12.51, 13.82), 'side': side})  # the low front panes
        out.append({'a': a(0.63, 1.66), 'z': (12.51, 13.82), 'side': side})   # into the cheek's slope
        out.append({'a': a(0.045, 0.63), 'z': (11.8, 12.51), 'side': side})   # the upper panes, over the seats
        out.append({'a': a(0.63, 1.66), 'z': (11.8, 12.51), 'side': side})
    return out


BRIDGE_PANES = _panes()                                     # patches of windscreen_at(): the bridge inside looks through these
BRIDGE_POST = {'a': (MID - 0.045, MID + 0.045), 'z': (11.8, 13.82)}
PILOT_EYE = (-0.633, 7.333, 12.1)                           # the pilot's eye in the hull: nothing may poke inside the head near it
CANOPY = {'a': (MID - 0.42, MID + 0.42), 'z': (3.4, 6.9), 'bars': (4.52, 5.72)}  # the long window on the neck's top, three panes
NECK_PANE = [(0.48, 6.63), (0.37, 6.15), (0.43, 4.72), (0.15, 4.80), (0.09, 5.83)]  # (a, z) on the neck's flank, port's
DOME_WINDOW = {'a': (0.19, 0.68), 'z': (-3.66, -0.84), 'bar_z': -2.42}  # the big trapezoid window each side of the dome

# ---- Livery: faces the page paints on, to be left clean ----------------------------------------
NAME_FACE = {'a': (0.25, 0.93), 'z': (-0.79, 2.49), 'out': 0.034}    # on dome_point, both sides: the roundel and SERENITY
EMBLEM_FACE = {'a': (-0.11, 0.31), 'z': (6.42, 7.53), 'out': 0.044}  # on neck_point, both sides: the small round badge
RUST_BAND = {'a': (0.82, 0.97), 'z': (4.75, 7.05)}                   # on neck_point, both sides, paint 'rust'

# ---- Lamps (paint 'lamp' unless said) ------------------------------------------------------------
HEAD_LAMPS = {'a': -0.55, 'z': (10.1, 11.55, 12.82), 'r': 0.09}      # on head_point, both sides
NECK_LAMPS = {'a': -0.55, 'z': (3.0, 4.45, 6.05), 'r': 0.064}        # on neck_point, both sides
CHIN_LAMPS = [(s * 0.46, 5.69, 13.76) for s in (-1, 1)]              # r 0.089, facing ahead and down
CROWN_LAMP = {'a': MID, 'z': -1.85, 'r': 0.126}                      # on dome_point, paint 'lamp_white'
FLANK_LAMPS = {'a': -0.4, 'z': (-3.0, 1.73), 'r': 0.075}             # on cargo_point, both sides

# ---- Nodes, parts, budget -------------------------------------------------------------------------
def _mirror(p):
    return (-p[0], p[1], p[2])


NODES = [                                                   # (name, pivot, parent): parents first
    ('body', (0, 0, 0), None),                              # everything fixed
    ('ramp', SILL, 'body'),                                 # the cargo ramp's leaf: turns about x on the sill
    ('tread', SILL, 'ramp'),                                # slides out of the leaf along the leaf's own y
    ('pod_l', POD_PIVOT, 'body'),                           # port engine pod: turns about x
    ('pod_r', _mirror(POD_PIVOT), 'body'),
    ('gear_fl', GEAR['front']['top'], 'body'),              # each landing leg its own node, on its top
    ('gear_fr', _mirror(GEAR['front']['top']), 'body'),
    ('gear_rl', GEAR['rear']['top'], 'body'),
    ('gear_rr', _mirror(GEAR['rear']['top']), 'body'),
    ('skid', SKID_PIVOT, 'body'),                           # the stern rails: gear too, they fold away with the legs
]
PARTS = ['head', 'body', 'stern', 'pods_gear']              # blender/<name>.py each
SHARES = {'head': 8500, 'body': 10500, 'stern': 8000, 'pods_gear': 9000}  # triangles: 36000 of the 40000
BUDGET = 40000
FAR = 0.06  # the far version (build.py --far): how many metres it may be off

POSES = {                                                   # previews only; the page turns the nodes itself
    'gear-up': {'gear_fl': ('z', 80), 'gear_fr': ('z', -80), 'gear_rl': ('z', 80), 'gear_rr': ('z', -80), 'skid': ('x', 0, (0, 1.2, 0))},
    'ramp-down': {'ramp': ('x', RAMP_OPEN), 'tread': ('x', 0, (0, RAMP_REACH, 0))},
    'pods-down': {'pod_l': ('x', POD_STAND), 'pod_r': ('x', POD_STAND)},
}
VIEWS = {                                                   # {name: (camera, target, fov)}: each matches a reference frame
    'ref-01-head': ((16.0, 5.0, 8.0), (0.0, 6.3, 7.5), 40),         # frames/01: the head and neck's flank, nose left
    'ref-02-profile': ((34.0, 1.8, 8.0), (0.0, 4.2, 0.0), 30),      # frames/02: landed, near profile, from the ground
    'ref-04-door': ((9.0, 2.0, 13.0), (0.0, 2.6, 3.5), 50),         # frames/04: front three-quarter, the door's face and a pod
    'ref-05-top': ((14.0, 16.0, 16.0), (0.0, 5.5, 2.0), 45),        # frames/05 and 10: the upper faces, the dome and its window
    'ref-06-stern-above': ((0.0, 16.0, -26.0), (0.0, 4.0, -4.0), 40),  # frames/06: from above and astern, pods on their pylons
    'ref-07-stern-low': ((9.0, 0.6, -22.0), (0.0, 3.9, -8.0), 40),  # frames/07 and 08: the stern's ribbed shell and hub from low astern
}
