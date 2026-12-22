# The Arwing's measures for its Blender hull: metres in the contract's frame (+z the nose, +y up,
# +x the ship's own left, the deck at y = 0), in the FLIGHT pose, legs folded, exactly as hull.js
# builds the fighter before pose() stands it up. Every number is taken from today's code
# (arwing/plan.js and arwing/hull.js) so the new hull keeps its bounds and every pivot the page
# turns; the reference frames decide the forms between those points. Modelled on the Arwing
# (Star Fox), the Star Fox Zero design; the frames are named in the lane's plan, outside the repo.
#
# At the berth the page stands the ship up as a Walker (hull.js pose(parts, 0)): the pod rises
# WALKER_RISE on its neck, the nose folds under about NOSE_HINGE, the tail tips up, the upper blades
# lift to the shoulders, the wings sweep back, and each lower blade becomes the armour of a shin.
# That is the stance the owner sees in the hangar, so every moving piece is its own node on the
# pivot hull.js turns it about, and POSES['walker'] is that stance for the previews.
import math

###############
# Paints
###############

def rgb(code, tone=1.0):
    """A paint from the hex colour today's code gives the same surface, as the linear values the
    previews and the .glb take; tone darkens it (0.6 for a seam in that paint)."""
    def linear(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(round(tone * linear(int(code[i:i + 2], 16) / 255), 3) for i in (0, 2, 4))

PAINTS = {                                          # name: ((r, g, b), roughness, metalness); the page paints each name with today's own material
    'hull': (rgb('EEF0F2'), 0.40, 0.05),            # the white airframe (kit.js PAINT.hull)
    'panel': (rgb('DCE3EC'), 0.48, 0.0),            # raised white panels on pod, fin and wing
    'plate': (rgb('C3C9D0'), 0.40, 0.05),           # inset grey plates (PAINT.plate)
    'seam': (rgb('EEF0F2', 0.6), 0.64, 0.0),        # hairline seams: 0.6 of the hull's white, never black
    'metal': (rgb('9BAAC0'), 0.42, 0.31),           # bare fittings: axles, struts, hinge bars
    'steel': (rgb('64738C'), 0.33, 0.36),           # darker machined steel: hinge barrels, slot liners
    'ram_metal': (rgb('9BAAC0'), 0.42, 0.31),       # a ram's barrel: metal, a mesh of its own so its box stays its own
    'ram_steel': (rgb('64738C'), 0.33, 0.36),       # a ram's end lugs: steel, likewise
    'lip': (rgb('B9CEE4'), 0.36, 0.20),             # bright lips: nozzle rim, slot bars, hinge collars
    'rim': (rgb('DDE7EE'), 0.31, 0.12),             # the canopy's frame
    'cap': (rgb('98A3B0'), 0.38, 0.22),             # the nose's bare grey cap
    'recess': (rgb('283447'), 0.72, 0.0),           # openings: the nose mouth, the nozzle's throat, the neck
    'slot': (rgb('243751'), 0.78, 0.0),             # the floor of a blade's slot
    'dark': (rgb('363C46'), 0.60, 0.10),            # leg links and joint housings (PAINT.dark)
    'blade': (rgb('294FA8'), 0.57, 0.0),            # the blades' royal blue
    'ridge': (rgb('4272BE'), 0.46, 0.0),            # the lighter raised blue: blade ridge panels, the claws
    'blade_inset': (rgb('3158AA'), 0.51, 0.0),      # the sunk blue panels of a blade's faces
    'blade_line': (rgb('294FA8', 0.6), 0.58, 0.0),  # the blades' seams and grooves: 0.6 of their blue
    'blue_edge': (rgb('5E81C8'), 0.40, 0.18),       # the pale bevel round a blade's edge
    'gold': (rgb('E2B630'), 0.47, 0.12),            # the wing-tip spikes
    'orange': (rgb('F08A1E'), 0.53, 0.0),           # the flank discs and the nose dashes
    'red': (rgb('D8262C'), 0.55, 0.0),              # the plain mark on each side of the fin
    'cold': (rgb('4C6587'), 0.47, 0.17),            # cool vanes in the nozzle and the diffuser outlets
    'glass': (rgb('10284A'), 0.20, 0.13),           # the canopy; the page draws it see-through
    'lamp_green': (rgb('3DFF7A'), 0.30, 0.0),       # the canopy's lamp strip, the Walker gun's muzzle
    'lit_engine': (rgb('283A50'), 0.30, 0.0),       # the engine's throat disc and the diffuser outlets, cold
}

###############
# The pod
###############

NOSE = 7.50               # the nose's grey tip
TAIL = -4.62              # the fin's trailing spike
CAP = 6.54                # the bare metal cap runs from here to the tip
NECK = (0.0, 2.64, 0.35)  # the pod's pivot: it rises and pitches about this
WALKER_RISE = 1.60        # how far the pod stands up at the berth
# The pod's sections as hull.js draws them (its BODY rows), tail to nose: z, then half-width and
# height of the keel, the lower chine, the shoulder chine and the edge of the flat top. A section is
# nine points (pod_ring): over the top from the left shoulder to the right, down the right flank and
# under the keel. The chines are hard edges; the faces between them are flat or gently crowned.
POD = [
    [-4.400, 0.100, 1.000, 0.169, 1.120, 0.192, 1.450, 0.140, 1.800],
    [-3.400, 0.220, 0.550, 0.404, 0.950, 0.459, 1.620, 0.340, 2.300],
    [-2.250, 0.300, 0.494, 0.800, 0.900, 1.000, 1.820, 0.520, 2.600],
    [-1.000, 0.340, 0.481, 0.920, 0.920, 1.105, 1.920, 0.700, 2.640],
    [0.400, 0.350, 0.475, 0.950, 0.950, 1.105, 1.950, 0.740, 2.640],
    [1.450, 0.340, 0.473, 0.930, 0.950, 1.105, 1.940, 0.720, 2.620],
    [1.850, 0.330, 0.464, 0.920, 0.940, 1.105, 1.920, 0.680, 2.560],
    [3.200, 0.300, 0.431, 0.800, 0.860, 1.086, 1.700, 0.520, 2.180],
    [4.450, 0.260, 0.410, 0.620, 0.760, 0.791, 1.420, 0.380, 1.800],
    [5.600, 0.200, 0.389, 0.420, 0.640, 0.515, 1.120, 0.240, 1.400],
    [6.540, 0.170, 0.340, 0.270, 0.550, 0.330, 0.870, 0.190, 1.060],
    [6.600, 0.165, 0.349, 0.262, 0.549, 0.318, 0.855, 0.183, 1.037],
    [7.200, 0.118, 0.440, 0.177, 0.543, 0.203, 0.710, 0.118, 0.806],
    [7.500, 0.095, 0.485, 0.135, 0.540, 0.145, 0.637, 0.085, 0.690],
]
SPINE = 0.04                                                    # how far the top's centre line stands over its edges
POD_AFT = -3.60                                                 # the pod's skin starts here (the nozzle's cowling is aft of it)
NOSE_HINGE = (0.0, 1.63, 1.88)                                  # the nose folds under about this line across the pod
NOSE_JOINS = (1.88, 3.76, 5.56)                                 # where the nose's three shells start; each slides into the one behind
WELL = {'half': 0.66, 'z0': -1.00, 'z1': 1.45, 'y': 2.64}       # the cockpit well, left open in the pod's top
FAIRING = {'half': 0.22, 'z0': -0.80, 'z1': 1.60, 'low': 0.06}  # the small fairing under the pod
MOUTH = {'z': NOSE, 'half': 0.10, 'y0': 0.56, 'y1': 0.611}      # the dark opening at the foot of the nose
GUN = (0.12, 0.36, 7.22)                                        # the nose recess the flight's bolts leave from, either side
FIGHTER_MUZZLE = (2.03, 0.53, 4.28)                             # the launch point on each flank in flight

# The canopy, aft end to front edge: z, half-width at the sill, sill height, height of the flat top
# over the sill, the top's half-width as a share of the sill's. Glass from GLASS[0] to GLASS[1]; the
# frame's solid ends lie outside that.
BUBBLE = [
    [-2.25, 0.40, 2.62, 0.68, 0.72],
    [-1.20, 0.52, 2.64, 0.69, 0.61],
    [0.20, 0.65, 2.64, 0.70, 0.51],
    [0.95, 0.52, 2.64, 0.68, 0.50],
    [1.40, 0.35, 2.60, 0.38, 0.57],
    [1.85, 0.20, 2.54, 0.02, 0.75],
]
GLASS = (-1.83, 1.58)
BROW = 0.95                                     # the band across where the flat top breaks down into the front pane
CANOPY_HINGE = (0.0, 3.30, -2.25)               # across its aft top; it lifts about this
CANOPY_OPEN = 45.8                              # degrees (plan.js OPEN 0.80 rad): the front lifts about 2.2 m
LAMP = {'at': (0.0, 3.29, 1.07), 'wide': 0.31}  # the green strip under the brow, in a dark recess 0.38 wide
SEAT_EYE = (0.0, 3.08, 0.35)                    # the seated eye; the glass and the well's rim must not hide the view from here

# The tail: one white fin on the centre line behind the canopy, its outline as (z, y). Today's code
# has it a card (0.36 at the root, 0.048 at the top). The frames (03, 04, 06) show a wedge housing
# that carries the canopy's flat roof aft and narrows to the spike: its flanks rise from the edges
# of the pod's flat top (so pod and fin read as one faceted form) to a top FIN_TOP_HALF wide where
# it meets the canopy, drawn in to the point (fin_half below).
TAILFIN = [(-2.25, 2.60), (-2.32, 3.37), (-4.62, 3.48), (-4.16, 2.33), (-3.55, 1.88)]
FIN_TOP_HALF = 0.26                                     # at the canopy's back; drawn in to 0.03 at the spike
TAIL_HINGE = (0.0, 2.66, -2.29)                         # the fin tips up about this at the berth
FIN_MARK = {'at': (2.92, -3.05), 'size': (0.96, 0.44)}  # (y, z) of the red mark's middle on each side, and its room
# The engine: a hexagonal outlet in a pale cowling under the fin. The page hangs its own lit disc
# (0.24 across the flats, at z + 0.245) and two glows here; leave the throat open down the axis.
OUTLET = {'at': (0.0, 1.32, -3.89), 'r': 0.24, 'cowl': 0.65, 'lip': 0.46, 'aft': -0.34, 'fore': 0.66}

# The marks, plain shapes in the source's places and colours, on the pilot's left; mirror for the right.
ROUNDEL = {'at': (0.889, 2.306, 1.53), 'across': 0.25, 'along': 0.25}                                  # an orange disc on the shoulder face
DASHES = [((0.878, 1.855, 3.25), (0.690, 2.007, 3.27)), ((0.834, 1.797, 3.48), (0.656, 1.943, 3.50))]  # each 0.10 along z

###############
# The blades
###############

BLADE_X = 2.0                        # each blade's middle, either side
BLADE_PIVOT = (BLADE_X, 1.44, 0.55)  # all three pieces of a blade move about this point
BLADE_JOIN = 0.55                    # the upper blade ends and the shin plate starts
BLADE_SLIDE = 2.22                   # the shin plate ends and the sliding plate starts
# A blade's sections, aft point to fore point: z, half its thickness, and the heights of its blunt
# keel, its widest line and its top ridge. In plan a long lozenge sharp at both ends (03), from
# ahead a kite pointed at the top and blunt below (01), its ridge highest near the aft end (02, 06).
BLADE = [
    [-3.78, 0.016, 3.63, 3.67, 3.70],
    [-3.49, 0.160, 2.65, 2.98, 3.65],
    [-2.95, 0.350, 1.43, 2.38, 3.40],
    [-1.66, 0.670, 0.48, 1.87, 2.89],
    [-0.48, 0.810, 0.25, 1.55, 2.50],
    [0.55, 0.790, 0.23, 1.38, 2.11],
    [1.55, 0.570, 0.235, 1.13, 1.70],
    [2.22, 0.440, 0.24, 0.94, 1.39],
    [3.53, 0.230, 0.22, 0.56, 0.75],
    [4.33, 0.025, 0.22, 0.28, 0.33],
]
SLOTS = {'upper': (-2.33, -0.53), 'lower': (0.73, 2.10)}  # the grey slot let into each face, z from and to
DIFFUSER = (1.95, 1.42, -2.71)                            # the small outlet at the back of each upper blade, facing aft

###############
# The wings
###############

WING_SHIFT = 0.36   # plan.js draws the wing this far outboard of where it is hung
WING_PITCH = 0.24   # the wing's fall for every metre toward the nose
WING_DATUM = -1.52  # z where the middle heights below are true
# The left wing seen from above, as (x, z) round each panel: the inner panel from the blade to the
# gull kink, the outer panel beyond it, and the gold spike. The trailing edge is notched twice.
WING_INNER = [(1.94, 1.27), (2.78, 1.27), (5.84, -1.01), (5.84, -2.26), (5.36, -2.20), (5.24, -2.02), (4.02, -1.90), (3.89, -1.58), (2.78, -1.52), (1.94, -1.52)]
WING_OUTER = [(5.84, -1.01), (6.64, -1.61), (6.64, -2.42), (5.84, -2.26)]
WING_SPIKE = [(6.64, -1.61), (8.03, -2.86), (6.64, -2.42)]
WING_ROOT = (1.94, 1.44, 0.29)                                                               # x, middle height, thickness at the root
WING_KINK = (5.84, 0.55, 0.13)                                                               # at the gull kink: the wing has fallen to here and turns up
WING_TIP = (8.03, 0.95, 0.03)                                                                # at the spike's point
WING_HINGE = (1.94, 1.44, -0.13)                                                             # the wing sweeps back about this at the berth
KINK_HINGE = (5.84, 0.576, -1.63)                                                            # the outer panel and spike fold about this
TEETH = {'at': [(3.69, -1.38), (4.39, -1.72), (5.04, -1.85)], 'size': (0.20, 0.26, 0.16)}    # three small fins on each wing's top
ROOT_JOINT = {'at': (2.47, 1.20, -0.61), 'r': 0.27, 'long': 0.93, 'from': 0.94, 'to': 2.92}  # the hinge barrel and its bars, pod to wing

###############
# The Walker
###############

HIP = (1.47, 0.99, -0.29)                                                                     # where each leg folds away to
THIGH_LEN = 1.95                                                                              # a thigh is modelled this long along +z from its node; the page stretches it to the stance
SHIN_LEN = 2.90                                                                               # and a shin (the left stands 3.10 long, the right 2.72)
FOOT_Y = 0.32                                                                                 # the ankle's height over the sole: a foot's sole is at -FOOT_Y under its node
CLAWS = {'x': (-0.25, 0.0, 0.25), 'reach': (1.01, 1.15, 1.01), 'spur': -0.65, 'half': 0.112}  # three claws ahead, a spur behind
# The stance at the berth, in the ship's frame with the pod raised: hip, knee and ankle of the left
# leg; the right mirrors x and its foot stands at z -0.06.
STANCE = {'hip': (1.55, 3.36, -0.47), 'knee': (2.13, 2.24, -1.96), 'ankle_l': (2.43, 0.32, 0.45), 'ankle_r': (-2.43, 0.32, -0.06)}
STOWED = {'hip': (1.48, 0.96, -0.24), 'knee': (1.53, 0.74, 0.58), 'ankle': (1.56, 0.61, -1.10)}  # the nodes at rest (hidden in flight)
CENTRE = {'z0': -1.36, 'z1': 1.60, 'hip': (1.52, 1.12, -0.08)}                                   # the belly body between the hips, its arms out to them
NECK_COLUMN = {'z0': -1.71, 'z1': 0.91, 'y0': 0.95, 'y1': 2.48}                                  # the spine that shows between belly and raised pod
FIREWALL = {'z': 1.88, 'half': 0.69, 'y0': 0.82, 'y1': 1.90}                                     # the pod's front face, bared when the nose folds
WALKER_GUN = (0.0, 1.77, 1.65)                                                                   # the gun's node; its barrel runs 1.116 m forward to a green muzzle

###############
# Shared shapes
###############

def row_at(rows, z):
    """The section at z, in line between the rows either side of it."""
    for a, b in zip(rows, rows[1:]):
        if z <= b[0]:
            t = min(1.0, max(0.0, (z - a[0]) / (b[0] - a[0])))
            return [p + (q - p) * t for p, q in zip(a, b)]
    return list(rows[-1])


def pod_ring(row):
    """A pod section's nine (x, y) points: left shoulder, top's left edge, the spine, top's right edge,
    right shoulder, right chine, the keel's two corners, left chine."""
    _, b, yb, c, yc, s, ys, t, yt = row
    return [(s, ys), (t, yt), (0.0, yt + SPINE * min(1.0, t / 0.3)), (-t, yt), (-s, ys), (-c, yc), (-b, yb), (b, yb), (c, yc)]


def blade_ring(row):
    """A blade section's ten (x, y) points about the blade's own middle (add or subtract BLADE_X)."""
    _, w, keel, mid, ridge = row
    high = mid + (ridge - mid) * 0.29
    low = keel + (mid - keel) * 0.32
    return [(w, mid), (0.79 * w, high), (0.08 * w, ridge), (-0.08 * w, ridge), (-0.79 * w, high), (-w, mid), (-0.80 * w, low), (-0.24 * w, keel), (0.24 * w, keel), (0.80 * w, low)]


def wing_at(x):
    """The left wing's middle height (at z = WING_DATUM) and its thickness at x along the span."""
    (x0, y0, t0), (x1, y1, t1), (x2, y2, t2) = WING_ROOT, WING_KINK, WING_TIP
    if x <= x1:
        k = (x - x0) / (x1 - x0)
        return y0 + (y1 - y0) * k, t0 + (t1 - t0) * k
    k = (x - x1) / (x2 - x1)
    return y1 + (y2 - y1) * k, t1 + (t2 - t1) * k


def wing_y(x, z, up=0.0):
    """The height of the wing at (x, z): up 1 its top skin, -1 its underside, 0 its middle."""
    y, thick = wing_at(x)
    return y - WING_PITCH * (z - WING_DATUM) + up * thick / 2


def fin_half(z, y):
    """The fin's half-thickness at (z, y): at its foot the half-width of the pod's flat top at that
    z (aft of the pod's last section, drawn in to the spike), FIN_TOP_HALF at its top by the canopy,
    drawn in to 0.03 at the spike."""
    aft = POD[0][0]
    k = min(1.0, max(0.0, (z - TAIL) / (TAILFIN[0][0] - TAIL)))
    root = row_at(POD, z)[7] if z >= aft else 0.03 + (POD[0][7] - 0.03) * (z - TAIL) / (aft - TAIL)
    top = 0.03 + (FIN_TOP_HALF - 0.03) * k
    foot = row_at(POD, max(z, aft))[8]
    return root + (top - root) * min(1.0, max(0.0, (y - foot) / max(0.2, 3.42 - foot)))

###############
# Nodes, parts, poses, views
###############

def sided(name, pivot, parent=None):
    """The left (+x) and right nodes of a mirrored pair."""
    x, y, z = pivot
    return [(name + '_l', (x, y, z), parent and parent + '_l'), (name + '_r', (-x, y, z), parent and parent + '_r')]

NODES = [                                               # (name, pivot, parent): parents first
    ('pod', NECK, None),                                # the fixed hull: the pod from POD_AFT to the nose joint, the nozzle, the marks
    ('tail', TAIL_HINGE, 'pod'),                        # the fin
    ('canopy', CANOPY_HINGE, 'pod'),                    # glass and frame; the owner boards under it
    ('nose', NOSE_HINGE, 'pod'),                        # the first nose shell, z 1.88 to 3.76
    ('nose_2', NOSE_HINGE, 'nose'),                     # the second, z 3.76 to 5.56; slides back along the nose
    ('nose_3', NOSE_HINGE, 'nose'),                     # the third and the grey cap, z 5.56 to the tip
    ('firewall', NOSE_HINGE, 'pod'),                    # the bared front face, shown only with the nose folded
    ('gun', WALKER_GUN, 'pod'),                         # the Walker's gun, shown only with the nose folded
    ('centre', (0, 0, 0), None),                        # the belly body and hip arms; drops away from the pod at the berth
    ('spine', (0, 0, 0), None),                         # the neck column, shown only at the berth
    *sided('blade_upper', BLADE_PIVOT),                 # z -3.78 to 0.55, with the diffuser outlet
    *sided('blade_lower', BLADE_PIVOT),                 # the shin plate, z 0.55 to 2.22
    *sided('blade_slide', BLADE_PIVOT, 'blade_lower'),  # the sliding plate, z 2.22 to 4.33
    *sided('wing', WING_HINGE),                         # the inner panel, its teeth and the root joint
    *sided('wingtip', KINK_HINGE, 'wing'),              # the outer panel and the gold spike
    *sided('thigh', STOWED['hip']),                     # each leg link is its own node, modelled along +z from it
    *sided('shin', STOWED['knee']),
    *sided('foot', STOWED['ankle']),
]
PARTS = ['pod', 'blades', 'wings', 'walker']
SHARES = {'pod': 13000, 'blades': 9000, 'wings': 7000, 'walker': 7000}  # triangles; 36000 of the 40000
BUDGET = 40000

def _stance(side):
    """One side's Walker stance for the previews: a turn about x and a slide for each node. The
    page also splays the thigh outward and squeezes the folded pieces, which a preview cannot."""
    s = 1 if side == 'l' else -1
    shin = 38.5 if side == 'l' else 45.3
    ankle = STANCE['ankle_' + side]
    return {
        'blade_upper_' + side: ('x', 19.5, (-0.20 * s, 1.42, -1.80)),
        'blade_lower_' + side: ('x', shin, (0.30 * s, 0.74, -2.38)),
        'blade_slide_' + side: ('x', 0.0, (0.0, 0.24, -0.54)),
        'wing_' + side: ('y', 47.0 * s, (0.01 * s, 1.29, -1.01)),
        'wingtip_' + side: ('y', 29.8 * s),
        'thigh_' + side: ('x', 143.1, (0.07 * s, 2.40, -0.23)),
        'shin_' + side: ('x', shin, (0.60 * s, 1.50, -2.54)),
        'foot_' + side: ('x', 0.0, (ankle[0] - STOWED['ankle'][0] * s, ankle[1] - STOWED['ankle'][1], ankle[2] - STOWED['ankle'][2])),
    }

WALKER = {
    'pod': ('x', 0.0, (0.0, WALKER_RISE, 0.0)),
    'tail': ('x', 28.6),
    'nose': ('x', 129.5),
    'nose_2': ('x', 0.0, (0.0, 0.0, -1.70)),
    'nose_3': ('x', 0.0, (0.0, 0.0, -3.40)),
    'centre': ('x', 13.8, (0.0, 1.63, -0.37)),
    'spine': ('x', 13.8, (0.0, 1.63, -0.37)),
    **_stance('l'),
    **_stance('r'),
}
FAR = 0.06  # the far version (build.py --far): how many metres it may be off

POSES = {                                                   # {pose: {node: (axis, degrees[, (dx, dy, dz) slide])}}
    'gear-up': {},                                          # the fighter, as the .glb is written
    'walker': WALKER,                                       # the stance at the berth, legs down
    'canopy-open': {'canopy': ('x', -CANOPY_OPEN)},         # the fighter with the canopy up
    'boarding': {**WALKER, 'canopy': ('x', -CANOPY_OPEN)},  # at the berth with the canopy up
}
VIEWS = {                                                     # {name: (camera, target, fov degrees)}; the flat front and top views match frames 01 and 03
    'ref-02': ((16.0, 5.5, -5.0), (0.0, 1.6, 1.0), 40),       # left side from a little above and behind
    'ref-04': ((10.0, 15.0, 9.0), (0.0, 1.5, 0.0), 40),       # from high off the left bow
    'ref-06': ((-11.0, 3.2, 13.0), (0.0, 1.6, 0.5), 40),      # right front three-quarter, low
    'ref-08': ((4.5, 2.6, 10.5), (0.3, 1.6, 2.5), 45),        # close on the nose and canopy from the left bow
    'walker-front': ((9.0, 2.3, 12.0), (0.0, 3.2, 0.0), 50),  # on foot off the left bow (use --pose walker; frame 16)
    'walker-side': ((-16.0, 2.3, 0.5), (0.0, 3.2, 0.0), 45),  # on foot, the right side, nose to the right (frame 18)
}
