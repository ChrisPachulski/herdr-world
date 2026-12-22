# The Milano's measures for its hull as Blender models it: metres at true size in the contract's
# frame (world/ships/contract.md): +z the nose, +y up, the hangar deck at y = 0, the ship centred on
# x = 0, +x its own left (port, the pilot's side). Every number here is today's hull's
# (world/ships/milano/hull.js and plan.js beside it), so the Blender hull keeps its bounds, its
# stance on its four legs, every pivot the page turns and every opening the rooms inside look
# through. Each part (PARTS) builds to these and to nothing else, so the parts meet.
#
# The .glb is written as the ship stands on its berth: wings raised in a V (WING_REST), blades
# stowed along the wings' trailing edges, nozzles level, legs down, belly hatch shut. A node's
# pieces are given in the ship's frame as they stand at rest; the page turns each node about its
# pivot from there.
import math

def _hex(code):
    """A paint from the hex today's code uses: sRGB to the linear values Blender's colours are."""
    c = [int(code[i:i + 2], 16) / 255.0 for i in (1, 3, 5)]
    return tuple(round(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4, 4) for v in c)

def _dim(rgb, k=0.6):
    return tuple(round(v * k, 4) for v in rgb)

def mix(a, b, t):
    return a + (b - a) * t

def smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)

def row_at(rows, z):
    """A row of a table of rows [z, ...] in rising z, at any z: straight between the rows either
    side, the end rows beyond the ends (plan.js rowAt)."""
    if z >= rows[-1][0]:
        return [z, *rows[-1][1:]]
    if z <= rows[0][0]:
        return [z, *rows[0][1:]]
    for a, b in zip(rows, rows[1:]):
        if z <= b[0]:
            return [v + (w - v) * (z - a[0]) / (b[0] - a[0]) for v, w in zip(a, b)]
    return list(rows[-1])

###############
# The paints
###############

# name: ((r, g, b), roughness, metalness). The colours are today's hull's own (hull.js paints(),
# its wing and badge canvases); the page paints each piece by its paint's name.
GOLD = _hex('#BE8346')
SLATE = _hex('#465769')
BLUE = _hex('#4E627B')
PAINTS = {
    'gold': (GOLD, 0.57, 0.19),                   # the orange-gold down the spine, over the nose and round the canopy
    'gold_shade': (_hex('#94643D'), 0.57, 0.19),  # the darker gold: nose cone flanks, canopy surround panels, stern keel
    'slate': (SLATE, 0.57, 0.19),                 # the slate band under the gold, the canopy's frames, the stern
    'blue': (BLUE, 0.57, 0.19),                   # the flanks, the blades, the shoulder plates
    'blue_light': (_hex('#65778A'), 0.57, 0.19),  # the lower flank, frame highlights
    'wing': (_hex('#4D627A'), 0.57, 0.19),        # the wings' upper faces
    'stripe': (_hex('#D4CEBF'), 0.6, 0.13),       # cream: the pinstripe along the gold, the wings' diagonal stripes and rings
    'edge': (_hex('#B56A38'), 0.57, 0.19),        # orange: the wings' leading edges and tips, the bands round the pods
    'navy': (_hex('#243449'), 0.6, 0.1),          # the marking's panel
    'red': (_hex('#843C37'), 0.6, 0.1),           # the marking's disc
    'yellow': (_hex('#B69A60'), 0.55, 0.1),       # the marking's chevrons and glyph
    'seam': (_dim(BLUE), 0.7, 0.1),               # hairline seams on blue and slate skin: 0.6 of the paint, never black
    'seam_gold': (_dim(GOLD), 0.7, 0.1),          # hairline seams on gold skin
    'dark': (_hex('#3C4750'), 0.6, 0.19),         # the belly, the wings' undersides near the leading edge, housings
    'gap': (_hex('#28343E'), 0.7, 0.07),          # recesses: vent wells, intake throats, muzzles (the darkest paint there is)
    'plant': (_hex('#72777A'), 0.55, 0.28),       # grey machinery: pods, pylons, underwing plates, gear
    'rib': (_hex('#9A9D9D'), 0.5, 0.26),          # lighter grey: ribs, lips, fasteners, clamp bands
    'chrome': (_hex('#B5BCC2'), 0.25, 1.0),       # bare bright metal: pistons, grips, hinge pins
    'heat': (_hex('#6E5F55'), 0.45, 0.6),         # scorched metal inside the nozzles, behind the glow
    'glass': (_hex('#425C70'), 0.1, 0.0),         # the canopy's panes (the page makes them see-through)
    'window': (_hex('#527084'), 0.2, 0.25),       # the stern window's panes of triangles
    'seal': (_hex('#263440'), 0.7, 0.1),          # the rubber seal under every canopy frame
    'floor': (_hex('#535D67'), 0.6, 0.19),        # the cockpit's floor and seat pedestals, seen through the glass
    'leather': (_hex('#996344'), 0.62, 0.03),     # the seats' orange-brown rolls
    'harness': (_hex('#405978'), 0.7, 0.04),      # the seats' blue straps
    'lamp': (_hex('#E7C095'), 0.3, 0.0),          # lit, warm: the cockpit's console rows and crown lamps
    'lit_engine': (_hex('#9BD2FF'), 0.3, 0.0),    # lit, blue-white: the glowing face in every intake, nozzle and lift ring
    'lit_ring': (_hex('#74889D'), 0.3, 0.0),      # lit, dimmer: the ring round each glowing face
}

###############
# The whole
###############

ENVELOPE = {'fore': 12.0, 'aft': 7.14, 'half': 9.35, 'tall': 9.89, 'below': 0.0}  # world/ships/sizes.json; nothing may reach past it
EYE = 2.3                                                                         # the owner's eye over the hangar deck
BELLY = 1.85                                                                      # the body's flat underside, z STERN_WALL to CHIN: the owner walks under it
DECK = 2.2                                                                        # the main deck's floor inside
WAIST = 3.4                                                                       # where the body is broadest
ROOF = 4.7                                                                        # the main deck's ceiling
COCKPIT = 4.85                                                                    # the cockpit's floor, under the canopy
SKIN = 0.2                                                                        # the skin stands at least this far outside the rooms' lining (LINING)
NOSE = (0.0, 1.06, 12.0)                                                          # the tip of the pointed nose
STERN = -5.4                                                                      # the after end of the body; its face rakes aft by up to 0.27 (stern_rake)
STERN_WALL = -4.6                                                                 # the lounge's aft wall; the flat belly begins here
QUARTERS_END = 8.4                                                                # the rooms end here; forward of it the prow is solid
CHIN = 8.6                                                                        # forward of this the belly sweeps up to the nose

# The rooms' lining inside: [z, half-width at DECK, at WAIST, at ROOF]. The skin stays SKIN outside.
LINING = [
    [-4.6, 2.3, 2.7, 1.6],
    [-3.0, 2.8, 3.1, 1.9],
    [2.0, 2.95, 3.2, 2.1],
    [4.6, 2.8, 3.0, 2.0],
    [6.5, 2.5, 2.65, 1.8],
    [8.4, 2.05, 2.2, 1.5],
]

###############
# The body
###############

# [z, waist half-width, chine half-width, chine y, shoulder half-width, shoulder y, spine y].
BODY = [
    [-5.4, 1.52, 0.80, 2.02, 1.42, 4.40, 4.68],
    [-5.1, 1.87, 1.17, 1.91, 1.56, 4.18, 4.70],
    [-4.6, 2.70, 1.71, 1.85, 1.91, 4.40, 4.83],
    [-3.2, 3.13, 2.06, 1.85, 2.30, 4.55, 4.91],
    [-1.3, 3.38, 2.18, 1.85, 2.58, 4.67, 5.02],
    [0.7, 3.56, 2.34, 1.85, 3.14, 4.65, 5.15],
    [2.5, 3.61, 2.39, 1.85, 3.39, 4.76, 5.36],
    [3.5, 3.54, 2.39, 1.85, 3.34, 4.86, 5.93],
    [4.4, 3.40, 2.36, 1.85, 3.14, 4.83, 5.96],
    [5.4, 3.24, 2.31, 1.85, 2.96, 4.79, 5.65],
    [6.6, 3.04, 2.21, 1.85, 2.75, 4.69, 5.52],
    [7.8, 2.68, 1.92, 1.85, 2.49, 4.60, 5.40],
    [8.4, 2.40, 1.53, 1.85, 2.20, 4.59, 5.39],
    [9.2, 1.79, 0.96, 1.88, 1.86, 4.46, 5.35],
    [9.9, 1.34, 0.65, 1.74, 1.51, 4.20, 5.26],
    [10.55, 0.91, 0.44, 1.48, 1.12, 3.71, 5.04],
    [10.95, 0.59, 0.29, 1.26, 0.80, 3.08, 4.29],
    [11.5, 0.28, 0.14, 1.13, 0.42, 2.22, 2.91],
    [11.86, 0.12, 0.09, 1.10, 0.18, 1.55, 1.76],
    [12.0, 0.025, 0.02, 1.06, 0.025, 1.12, 1.18],
]

# The prow's keel under the nose, on the centre line: [z, y]. Forward of CHIN the underside falls
# from the chine to this line.
KEEL = [[8.4, 1.85], [8.85, 1.51], [9.2, 1.19], [9.9, 0.91], [10.55, 0.85], [10.95, 0.87], [11.5, 0.93], [11.86, 1.01], [12.0, 1.06]]

# The canopy's arches, aft to fore: [z, half-width at the sill, sill y, crown y] (see "The canopy").
CANOPY = [
    [3.8, 0.9, 6.06, 6.45],
    [4.4, 1.35, 5.78, 6.7],
    [5.4, 1.65, 5.59, 6.95],
    [6.6, 1.74, 5.47, 7.05],
    [7.8, 1.75, 5.38, 7.05],
    [8.8, 1.73, 5.28, 6.94],
    [9.6, 1.58, 5.19, 6.67],
    [10.2, 1.18, 5.12, 6.30],
    [10.55, 0.77, 5.03, 5.82],
    [10.75, 0.31, 4.92, 5.23],
]
GLASS_AFT, GLASS_FORE = 3.8, 10.75

def stern_rake(x, y):
    """How far aft of STERN the stern's face stands at (x, y): it rakes out of the belly."""
    return min(0.27, abs(x) * 0.21 + 0.25 * max(0.0, 3.1 - y) + 0.22 * max(0.0, y - 4.1))

def section(z):
    """Today's skin at z, port side: nine (x, y) points from the top down. 0 the spine (the
    canopy's sill where it is glazed), 2 the edge of the gold (the cowl line), 2 to 3 the cream
    pinstripe, 3 to 4 slate, 5 the shoulder, 6 the waist, 7 the turn of the bilge, 8 the chine,
    where the flat belly begins. Starboard mirrors. A smooth skin goes THROUGH these, rounded;
    the paints change on the lines the points draw along the hull (BANDS)."""
    _, w, chine, low, shoulder, shoulder_y, spine = row_at(BODY, z)
    glazed = GLASS_AFT <= z <= GLASS_FORE
    _, sill_w, sill_y, _ = row_at(CANOPY, z)
    lip = sill_w if glazed else 0.0
    top = sill_y if glazed else spine
    space = shoulder - lip
    cowl = lip + space * (mix(0.33, 0.72, smooth(8.4, 10.7, z)) if glazed else 0.36 if z < GLASS_AFT else 0.78)
    band = cowl + min(0.029, space * 0.035)
    _, floor_w, waist_w, roof_w = row_at(LINING, z)
    clear = STERN_WALL <= z <= QUARTERS_END
    floor = max(chine, w * mix(0.77, 0.45, smooth(7.8, 10.55, z)), floor_w + SKIN if clear else 0.0)
    waist = max(w, waist_w + SKIN if clear else 0.0)
    roof = max(shoulder, mix(waist_w, roof_w, (shoulder_y - WAIST) / (ROOF - WAIST)) + SKIN if clear else 0.0)
    waist_y = WAIST - 0.87 * smooth(8.4, 10.55, z)
    return [
        (lip, top),
        (lip + space * (0.15 if z <= 5.4 else 0.23), top - (0.023 if glazed else 0.02)),
        (cowl, mix(top, shoulder_y, 0.26 if glazed else 0.16)),
        (band, mix(top, shoulder_y, 0.29 if glazed else 0.22)),
        (lip + space * 0.79, mix(top, shoulder_y, 0.58)),
        (roof, shoulder_y),
        (waist, min(waist_y, shoulder_y - 0.025)),
        (floor, mix(DECK, low + 0.025, smooth(8.6, NOSE[2], z))),
        (chine, low),
    ]

def skin_at(z, t):
    """A point of today's skin at z, t running down section(z): 0 the spine to 8 the chine."""
    pts = section(z)
    i = min(7, max(0, int(t)))
    (ax, ay), (bx, by) = pts[i], pts[i + 1]
    return (mix(ax, bx, t - i), mix(ay, by, t - i), z)

# The paint of each band of section(z), top down, and where it differs (hull.js shell()).
BANDS = ['gold', 'gold', 'stripe', 'slate', 'blue', 'blue', 'blue_light', 'dark']
BAND_NOTES = {
    'canopy surround': 'z 5.4 to 8.8: band 0 gold_shade, band 1 slate',
    'aft spine': 'band 1 gold_shade for z -3.2 to 0.7, slate aft of -3.2',
    'nose cone': 'bands 4 to 6 gold_shade forward of z 10.67, band 7 forward of 9.9; the prow under the nose gold on the keel, gold_shade then slate out to the chine, all gold forward of 10.95',
    'stern': 'the raked stern face slate, gold_shade low in the middle (|x| < 0.48, y < 3.02), a gold keel fan under the window',
}

# What the owner walks under and must not hit: over the boarding lane (starboard, x -1.70 to -0.80,
# z 6.0 to 10.25) nothing of the hull hangs lower than 1.72 m; the deep prow keeps to FORE_KEEL.
BOARDING_LANE = {'x': (-1.70, -0.80), 'z': (6.0, 10.25), 'clear': 1.72}
FORE_KEEL = {'x': (-0.56, 1.02), 'z': (8.0, 12.0)}

# The three slanted slot vents each side on the gold behind the canopy (frames 02, 09): on band 1
# of section(z), z 4.4 to 5.4.
VENTS = {'z': (4.4, 5.4), 'band': 1, 'slots': 3, 'well': 0.08}

# The pair of pistons on each nose cheek (frame 02): from skin_at(8.62, 4.6) to skin_at(9.58, 4.0),
# the second 0.19 further forward; sleeve r 0.062 over the after half, bright rod r 0.031.
PISTONS = {'from': (8.62, 4.6), 'to': (9.58, 4.0), 'step': 0.19, 'sleeve': 0.062, 'rod': 0.031}

# The marking (frame 03), on the PORT flank only: a navy panel from z 8.48 (its forward edge) to
# 6.38, from just under the shoulder (t 4.55) down to the bilge (t 7.41); on it two yellow
# chevrons pointing down over a red disc with the yellow angular "A", and a black slot in the
# disc. Places are (u from the forward edge aft, v from the top down), 0 to 1 of the panel.
BADGE = {
    'z': (8.48, 6.38), 't': (4.55, 7.41),
    'disc': {'at': (0.533, 0.627), 'r': 0.52},              # metres; round, as the frame has it
    'chevrons': [[(0.361, 0.121), (0.521, 0.223), (0.668, 0.121)], [(0.361, 0.248), (0.521, 0.350), (0.668, 0.248)]],
    'glyph': [[(0.408, 0.737), (0.557, 0.469), (0.676, 0.737)], [(0.498, 0.730), (0.551, 0.654), (0.605, 0.654)]],
    'stroke': 0.09,                                         # metres: the chevrons' and the glyph's line
    'slot': {'at': (0.453, 0.641), 'half': (0.13, 0.055)},  # metres: the black port in the disc, framed in plant
}

# The stern's window of triangles (frames 32, 33): corners (x, y) on the stern's face, the rim's
# order, the ten panes by corner, and the one pane (INSERT) that is a gold_shade plate, not glass.
AFT_WINDOW = {
    'points': [(-0.92, 4.4), (-0.12, 4.26), (0.92, 4.4), (-1.3, 3.65), (-0.47, 3.55), (0.50, 3.70), (1.3, 3.65), (-0.38, 2.6), (0.0, 2.6), (0.38, 2.6)],
    'rim': [0, 1, 2, 6, 9, 8, 7, 3],
    'panes': [(0, 3, 4), (0, 4, 1), (1, 4, 5), (1, 5, 2), (2, 5, 6), (3, 7, 4), (7, 8, 4), (4, 8, 5), (8, 9, 5), (5, 9, 6)],
    'insert': 7,
    'sunk': 0.10,  # the panes stand this far inside the rim
}

###############
# The canopy
###############

# One tall clear bubble over the whole cockpit, the Vol. 1 canopy (frames 02, 20, 21, 28), its
# arches CANOPY above. Angles run across the glass from the starboard sill (0) over the crown
# (pi / 2) to the port sill (pi).
def canopy_point(z, angle, grow=0.0):
    _, w, sill, crown = row_at(CANOPY, z)
    return (-(w + grow) * math.cos(angle), sill + (crown - sill + grow) * math.sin(angle), z)

HOOP = {'z': 9.80, 'half': 0.15, 'deep': 0.12}  # the heavy blue-grey hoop across the front, outside
RAIL = 0.49                                     # the side rails run along the glass at this angle up from each sill
JUNCTION = 7.8                                  # the hoop amidships, where the rails cross it under a boss

def hoop_z(angle):
    """The front hoop sweeps aft toward the crown, its shoulders on the forward sill."""
    return HOOP['z'] - 0.12 - 0.34 * math.sin(angle) ** 2

# Frames, all slate on a seal: the spine bar along the crown (0.14 wide), a sill rail each side
# (0.20), a side rail each side at RAIL as far forward as the hoop (0.15), and hoops at
# GLASS_AFT (0.19), JUNCTION (0.18), the front hoop (0.43 wide, 0.12 deep) and GLASS_FORE (0.13).
FRAMES = {'spine': 0.14, 'sill': 0.20, 'rail': 0.15, 'aft': 0.19, 'junction': 0.18, 'hoop': 0.43, 'fore': 0.13}

# What is seen through the glass: the five seats (x, floor y, z), the console between the front
# two, the four side consoles with their lamp rows, three lamps under the crown.
SEATS = {
    'pilot': (0.78, COCKPIT, 8.55),
    'copilot': (-0.78, COCKPIT, 8.55),
    'centre': (0.0, COCKPIT + 0.3, 7.25),
    'rear': [(0.9, COCKPIT, 5.9), (-0.9, COCKPIT, 5.9)],
}
CONSOLE = {'z': (9.05, 9.95), 'half': 0.29, 'top': COCKPIT + 0.68}
SIDE_CONSOLES = [-0.83, -0.24, 0.24, 0.83]  # x of each; z = 9.13 + 0.31 |x|, top COCKPIT + 0.62, three lamps on each
CROWN_LAMPS = [4.6, 5.25, 5.95]             # z of each, 0.10 under the crown

###############
# The wings and blades
###############

# Each wing hinges about a line along z through WING_ROOT (port; starboard mirrors) and stands
# raised WING_REST on the berth. The wing's own frame: out from the hinge, up off its chord
# plane, z. The page turns wing_p by (raise - WING_REST) about +z and wing_s the other way.
WING_ROOT = (3.35, 4.1)
WING_REST = 0.78  # radians: the high V on the berth (frames 01, 12)
WING_LIFT = 0.60  # lifting off
WING_FLAT = 0.0   # cruise

# [out, trailing edge z, leading edge z, upper crown, lower crown] and, across the chord from the
# leading edge (CHORD, 0 to 1), how much of each crown the upper and lower skins stand off.
WING_STATIONS = [
    [-0.76, -4.16, 4.82, 0.86, -0.36],
    [0.38, -4.42, 3.91, 0.85, -0.68],
    [1.61, -4.42, 2.35, 0.62, -0.76],
    [2.89, -4.96, 1.07, 0.47, -0.62],
    [4.30, -5.36, -0.35, 0.38, -0.48],
    [5.61, -5.73, -1.95, 0.28, -0.37],
    [6.74, -5.89, -3.31, 0.20, -0.26],
    [7.36, -5.44, -4.54, 0.105, -0.12],
]
CHORD = [0, 0.065, 0.29, 0.61, 0.88, 1]
UPPER = [0.13, 0.61, 1, 0.80, 0.34, 0.04]
LOWER = [0.15, 0.48, 0.86, 1, 0.52, 0.06]

# The wing's box in its own frame with the blades stowed, as today's: nothing of a wing node or
# its blades may reach outside it (the ship's size is measured from this box turned).
WING_BOX = {'out': (-0.76, 7.36), 'up': (-1.09, 0.86), 'z': (-5.89, 4.82)}

def wing_surface(out, c, upper=True):
    """A point of the wing's skin in its own frame: out along the span, c across the chord (0 the
    leading edge to 1 the trailing), on the upper or the lower face. Straight between CHORD's
    lines, as today's; a modelled wing rounds it."""
    _, trailing, leading, hi, lo = row_at(WING_STATIONS, out)
    k = max(i for i in range(len(CHORD) - 1) if CHORD[i] <= c or i == 0)
    f = (c - CHORD[k]) / (CHORD[k + 1] - CHORD[k])
    table = UPPER if upper else LOWER
    return (out, (hi if upper else lo) * mix(table[k], table[k + 1], f), mix(leading, trailing, c))

def wing_to_ship(point, side=1, raise_=WING_REST):
    """A point (out, up, z) of the wing's frame as it stands in the ship, raised: side 1 port."""
    out, up, z = point
    c, s = math.cos(raise_), math.sin(raise_)
    return (side * (WING_ROOT[0] + out * c - up * s), WING_ROOT[1] + out * s + up * c, z)

# The upper face's livery, in the wing's frame as (out, z) (hull.js wingPaint; frames 04, 05):
# two cream stripes running diagonally from the trailing edge inboard to the leading edge
# outboard, an orange dash near the tip, and the cream ring. A line runs on past the wing's edge:
# cut it at the outline. The leading edge (the first CHORD strip, from out 0.38 to the tip) and
# the tip's end face are 'edge' orange.
WING_STRIPES = [
    {'from': (0.2, -4.6), 'to': (3.9, 2.4), 'wide': 0.50, 'paint': 'stripe'},
    {'from': (1.3, -5.6), 'to': (5.0, 1.4), 'wide': 0.31, 'paint': 'stripe'},
    {'from': (4.15, -5.8), 'to': (6.65, -3.07), 'wide': 0.17, 'paint': 'edge'},
]
WING_RING = {'at': (5.95, -4.2), 'r': 0.78, 'band': 0.18}  # cream, on the upper face near the tip

# Under each wing: three gun barrels (frame 03) along +z, each (out, y under the lower crown,
# how far behind the leading edge its middle is), 1.09 long, r 0.19 to 0.25, muzzle bore 0.093;
# and two lift rings facing down (frame 10): (out, CHORD line, drop under the lower skin, r).
GUNS = {'out': [2.52, 3.26, 4.0], 'under': 0.05, 'behind': 0.62, 'long': (-0.55, 0.54), 'r': 0.253, 'bore': 0.093}
WING_RINGS = [(1.76, 4, 0.54, 0.50), (3.52, 2, 0.49, 0.46)]

# The blades: three each side, pivoted under the wing's tip, stowed on the berth pointing inboard
# along the trailing edge. Pivots in the wing's frame (out, up, z); each blade lies along
# (cos a, 0, -sin a) of the wing's frame from its pivot, a its BLADE_STOW; LONG its length,
# WIDE its chord at the root, 0.28 deep at most. In flight the page turns each about the wing's
# normal through its pivot and fans it.
BLADE_PIVOTS = [(5.73, -0.30, -4.88), (6.10, -0.52, -5.06), (6.47, -0.74, -5.24)]
BLADE_LONG = [5.8, 6.3, 6.8]
BLADE_WIDE = [1.17, 1.06, 0.95]
BLADE_STOW = [3.26, 3.20, 3.14]                                                                                                             # radians about the wing's +up from +out toward -z
BLADE_ROWS = [[0, 0.77, 0.09, 0], [0.16, 1, 0.142, 0.07], [0.67, 0.72, 0.125, 0.01], [0.92, 0.35, 0.075, -0.09], [1, 0.017, 0.013, -0.16]]  # [along 0 to 1, chord, half depth, sweep] of WIDE

def blade_pivot(i, side=1):
    return wing_to_ship(BLADE_PIVOTS[i], side)

###############
# The engines
###############

# Four pods, fixed to the body under the wings (port; starboard mirrors): the forward, inner,
# bigger pair and the after, outer, lower pair (frames 04, 05, 14). Each is a round nacelle along
# z about 'at': a fixed housing from 'aft' behind 'at' to 'fore' ahead of it, radius r, its
# intake's glowing face looking forward; and a nozzle, its own node pivoted AT 'at', reaching
# from 'nozzle' (from, to) behind 'at', radius 'nozzle_r' at most, its glowing face looking aft.
# The page swings each nozzle 1.2 rad nozzle-down about x: nothing of a nozzle may stand nearer
# 'at' than 'nozzle'[0] behind it or wider than 'nozzle_r', or it rises into the hull.
PODS = {
    'f': {'at': (4.27, 3.16, 1.13), 'r': 1.012, 'fore': 1.63, 'aft': 0.32, 'nozzle': (0.12, 1.81), 'nozzle_r': 0.971, 'mount': (2.95, 4.37, 1.26)},
    'r': {'at': (5.98, 2.30, -5.31), 'r': 0.727, 'fore': 1.70, 'aft': 0.32, 'nozzle': (0.12, 1.81), 'nozzle_r': 0.698, 'mount': (4.11, 4.03, -5.18)},
}
POD_FACE = {'lip': 0.90, 'glow': 0.709, 'ring': (0.67, 0.73), 'sunk': 0.235}  # of the pod's radius; the glow sits 'sunk' m inside the lip
POD_BANDS = {'fore': (0.32, 0.38), 'aft': (0.90, 0.98)}                       # the orange hoop round each housing ahead of 'at' and round each nozzle behind it

# The lift rings under the body, facing down (frame 10), port: (x, y, z, r). Each a shallow housing
# r * 1.23 wide at y + 0.17, its lip r at y - 0.095, its glowing face r * 0.63 inside the lip.
BODY_RINGS = [(1.14, 1.67, 2.15, 0.49), (1.40, 1.48, 0.14, 0.51), (1.66, 1.37, -2.13, 0.54)]

###############
# The gear, the hatch
###############

# Four legs; each foot's middle on the deck, the top of its strut (the node's pivot, inside the
# housing it folds into) and the point in the hull it folds away toward. The forward pair stand
# outboard of the narrow prow under a fairing hung off each cheek; the after pair under the
# skids along the belly. The owner's feet keep 0.55 m off each foot's middle: a foot is no wider.
GEAR = {
    'fp': {'foot': (2.3, 0.0, 9.2), 'top': (2.3, 1.25, 9.2), 'into': (1.82, 2.72, 9.2)},
    'fs': {'foot': (-2.3, 0.0, 9.2), 'top': (-2.3, 1.25, 9.2), 'into': (-1.82, 2.72, 9.2)},
    'rp': {'foot': (2.55, 0.0, -2.2), 'top': (2.55, 1.58, -2.2), 'into': (2.55, 1.58, -2.2)},
    'rs': {'foot': (-2.55, 0.0, -2.2), 'top': (-2.55, 1.58, -2.2), 'into': (-2.55, 1.58, -2.2)},
}
GEAR_FAIRING = {'x': (1.72, 2.66), 'y': (0.93, 2.82), 'z': (8.66, 9.82)}                                                         # the forward legs' fairing, port, fixed to the body
SKID = [[-4.6, 1.48, 1.48], [-3.75, 2.22, 1.24], [-2.15, 2.56, 1.14], [-0.5, 2.57, 1.25], [1.1, 2.09, 1.57], [2.5, 1.52, 1.86]]  # the skid each side under the belly: [z, x of its keel, y of its keel]; 1.2 wide

# The belly hatch, the way aboard (frame 18): a round hole up through the belly on the starboard
# side; its door hinges at the hole's AFT rim and swings down 94.6 degrees. The ladder, the lit
# tube and the collar round the hole are the page's own (ways.js) and stay: leave the belly
# clean and flat within HATCH['clean'] of the hole's middle.
HATCH = {'at': (-1.25, BELLY, 6.6), 'r': 0.55, 'hole': 0.558, 'clean': 0.85}
HATCH_HINGE = (-1.25, BELLY, 6.05)
HATCH_DOOR = {'r': 0.566, 'y': (BELLY - 0.105, BELLY - 0.001)}  # the door's disc under the belly, ribs and all

###############
# The model
###############

def _gear(key):
    return GEAR[key]['top']

def _pod(key, side):
    x, y, z = PODS[key]['at']
    return (side * x, y, z)

NODES = [                                                   # (name, pivot, parent): parents first
    ('body', (0, 0, 0), None),                              # everything fixed: skin, stern, pods' housings, fairings, skids
    ('canopy', (0.0, COCKPIT, 7.3), 'body'),                # the glass, its frames and the cockpit seen through it: hidden while flown from inside
    ('wing_p', (WING_ROOT[0], WING_ROOT[1], 0.0), 'body'),  # turns about +z through its pivot
    ('wing_s', (-WING_ROOT[0], WING_ROOT[1], 0.0), 'body'),
    ('blade_p1', blade_pivot(0, 1), 'wing_p'),              # each turns about its wing's normal through its pivot
    ('blade_p2', blade_pivot(1, 1), 'wing_p'),
    ('blade_p3', blade_pivot(2, 1), 'wing_p'),
    ('blade_s1', blade_pivot(0, -1), 'wing_s'),
    ('blade_s2', blade_pivot(1, -1), 'wing_s'),
    ('blade_s3', blade_pivot(2, -1), 'wing_s'),
    ('nozzle_pf', _pod('f', 1), 'body'),                    # each swings nozzle-down about +x through its pivot
    ('nozzle_pr', _pod('r', 1), 'body'),
    ('nozzle_sf', _pod('f', -1), 'body'),
    ('nozzle_sr', _pod('r', -1), 'body'),
    ('gear_fp', _gear('fp'), 'body'),                       # each leg on its own: the page folds it away
    ('gear_fs', _gear('fs'), 'body'),
    ('gear_rp', _gear('rp'), 'body'),
    ('gear_rs', _gear('rs'), 'body'),
    ('hatch', HATCH_HINGE, 'body'),                         # the belly door: swings down about +x through its hinge
]

PARTS = ['body', 'canopy', 'wings', 'engines']                              # blender/body.py, canopy.py, wings.py, engines.py
BUDGET = 40000
SHARES = {'body': 11000, 'canopy': 5000, 'wings': 10000, 'engines': 10000}  # triangles a part may spend: 36000 in all, the rest headroom

_FLAT = math.degrees(WING_REST)
_LIFT = math.degrees(WING_REST - WING_LIFT)
_DOWN = math.degrees(1.2)
FAR = 0.06  # the far version (build.py --far): how many metres it may be off

POSES = {  # previews only: {node: (axis, degrees[, slide])}
    'gear-up': {'gear_fp': ('x', 0, (-0.48, 1.6, 0)), 'gear_fs': ('x', 0, (0.48, 1.6, 0)), 'gear_rp': ('x', 0, (0, 1.4, 0)), 'gear_rs': ('x', 0, (0, 1.4, 0))},
    'hatch-open': {'hatch': ('x', 94.6)},
    'wings-lift': {'wing_p': ('z', -_LIFT), 'wing_s': ('z', _LIFT)},
    'wings-flat': {'wing_p': ('z', -_FLAT), 'wing_s': ('z', _FLAT)},
    'nozzles-down': {'nozzle_pf': ('x', -_DOWN), 'nozzle_pr': ('x', -_DOWN), 'nozzle_sf': ('x', -_DOWN), 'nozzle_sr': ('x', -_DOWN)},
}

VIEWS = {                                                  # {name: (camera, target, fov degrees)}, each matched to a reference frame (the lane's looks.json has the same)
    'ref-01': ((-8.0, 0.4, 23.0), (0.0, 4.4, 3.0), 32),    # frame 01: from ahead and below, the wings' V over the gold nose
    'ref-02': ((-4.6, 6.9, 3.2), (-0.4, 5.9, 8.6), 45),    # frame 02: along the gold cowl to the canopy, the vents in front
    'ref-03': ((7.6, 3.1, 8.9), (3.0, 3.3, 7.4), 40),      # frame 03: the marking on the port flank, the guns under the wing behind
    'ref-04': ((0.0, 44.0, 1.0), (0.0, 3.0, 1.2), 35),     # frame 04: straight down on the upper face
    'ref-05': ((7.0, 15.0, -23.0), (0.0, 4.0, -1.0), 35),  # frames 05, 14: from above and astern, the four nozzles
    'ref-08': ((4.6, 5.0, 12.6), (0.6, 6.0, 8.2), 40),     # frames 08, 09: the canopy close from low off the port bow
}
