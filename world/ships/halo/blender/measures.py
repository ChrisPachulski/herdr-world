# The Halo's measures for its Blender hull: metres in the contract's frame (+z the nose, +y up, the
# deck at y = 0, the ship centred on x = 0, +x the pilot's left, port). Every number is taken from
# today's code (halo/plan.js, hull.js, ring.js, engines.js, canopy.js, boarding.js) so the new hull
# keeps its bounds, its stance on three legs, and every point the page turns, lights or stands the
# owner on. The Halo is an original design, a ring scout; real aerospace hardware sets how real it
# is, and today's hull sets what it is.
#
# An angle round the spine, a, runs from the top (+y) toward port (+x), as plan.js has it and as
# shipkit's u does: the point at radius r is (r sin a, AXIS + r cos a).
#
# What stays built in code, outside the .glb: the telescoping ladder, the sill step and the tongue
# (boarding.js: six sliding sections the tests measure), the canopy's stay strut (canopy.js: two
# rods laid again every time the doors move), every glow, plume and lamp pool, and the cockpit seen
# through the glass (cockpit.js). The tub is therefore a real open recess in the spine's top.
import math

TAU = math.pi * 2

###############
# Paints
###############

def rgb(code, tone=1.0):
    """A paint from the hex colour today's code gives the same surface (halo/kit.js PAL), as the
    linear values the previews and the .glb take; tone darkens it (0.6 for a seam in that paint)."""
    def linear(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(round(tone * linear(int(code[i:i + 2], 16) / 255), 3) for i in (0, 2, 4))

# Each surface today's code draws a picture on has a paint name of its own, used by nothing else,
# so the page can lay that same drawing back on it (LIVERY below says which and how it wraps).
PAINTS = {                                         # name: ((r, g, b), roughness, metalness)
    'spine': (rgb('E3E6E9'), 0.35, 0.1),           # the spine's gloss off-white skin, alone: hull.js drawSkin wraps it
    'hull': (rgb('E3E6E9'), 0.35, 0.1),            # the same white on everything else painted white: chines, keel, turtledeck, doors
    'plate': (rgb('C9CED4'), 0.45, 0.1),           # panels a shade darker, probe fairings, the tone seamed() gives a few panels
    'seam': (rgb('E3E6E9', 0.6), 0.6, 0.0),        # hairline seams on white: 0.6 of the hull's colour, never black
    'dark': (rgb('2E3339'), 0.6, 0.2),             # trim, the canopy's frame, glands
    'graphite': (rgb('262A2F'), 0.8, 0.1),         # the anti-glare black, well roofs, bezels, the bay's opening
    'ring_outer': (rgb('B7BDC4'), 0.38, 0.65),     # the ring's outer skin, bare brushed alloy, alone: ring.js outerDrawing
    'ring_inner': (rgb('A4AAB1'), 0.42, 0.6),      # the ring's inner skin, a shade darker, alone: ring.js innerDrawing
    'ring_lip': (rgb('D9DDE2'), 0.2, 0.85),        # the ring's polished leading lip, alone: ring.js lipDrawing
    'alloy': (rgb('B7BDC4'), 0.38, 0.65),          # spokes, hub collar, pylons, vanes: ring.js strutDrawing
    'alloy_seam': (rgb('B7BDC4', 0.6), 0.5, 0.4),  # seams on the bare alloy: 0.6 of it
    'pod': (rgb('E3E6E9'), 0.35, 0.1),             # the four pods' bodies, alone: ring.js podDrawing
    'accent': (rgb('5FB8FF'), 0.4, 0.1),           # the Halo's blue: raised trim only, the band itself is drawn
    'steel': (rgb('3A3E44'), 0.45, 0.7),           # nozzles, engine bodies, the mounting ring, pivots
    'heat': (rgb('8A6A4A'), 0.4, 0.75),            # heat tint toward a nozzle's exit
    'ceramic': (rgb('ECEAE3'), 0.7, 0.0),          # the ring engines' white channel rings
    'channel': (rgb('30343A'), 0.8, 0.0),          # the floor of a ring engine's channel, alone: engines.js lights it cyan
    'bell_inside': (rgb('4A4038'), 0.6, 0.5),      # the main bell's fluted inside, alone: engines.js lights it
    'gear': (rgb('C8CDD3'), 0.5, 0.3),             # landing gear in light grey
    'chrome': (rgb('E6EAEE'), 0.12, 0.95),         # oleo pistons, the nose ball, probes, caps
    'tyre': (rgb('1E2124'), 0.9, 0.0),             # the nose wheels' rubber
    'shoe': (rgb('5A5E64'), 0.55, 0.7),            # the skid shoes' scored steel, alone: ring.js shoeDrawing
    'red': (rgb('C8322B'), 0.5, 0.0),              # vane tips, door edges, the fill cap's centre
    'yellow': (rgb('F2C21B'), 0.5, 0.0),           # warning edges
    'tub': (rgb('7D8A97'), 0.7, 0.1),              # the cockpit tub's blue-grey lining
    'quilt': (rgb('C9C6BC'), 0.85, 0.0),           # the quilted lining inside the canopy's metal back: canopy.js drawings
    'glass': (rgb('9CC8E6'), 0.08, 0.4),           # the canopy's glazing: the page draws it see-through (kit.js glazing, 0.32)
    'lamp_landing': (rgb('FFF1D6'), 0.3, 0.0),     # the two landing lamps' lenses (lit)
    'lamp_beacon': (rgb('FF3B30'), 0.3, 0.0),      # the belly beacon's dome (lit)
    'lamp_port': (rgb('FF4B3E'), 0.3, 0.0),        # the nav lamp on the port pod (+x), red (lit)
    'lamp_starboard': (rgb('52FF8A'), 0.3, 0.0),   # the nav lamp on the starboard pod (-x), green (lit)
}

###############
# The spine
###############

AXIS = 6.2  # the height of the spine's axis, which is the ring's axis too

# plan.js BODY: [z, half-width, centre height, height above the centre, depth below it, squareness].
BODY = [
    (9.70, 0.07, 6.12, 0.07, 0.07, 2.0),   # the nose tip, behind the ball
    (9.30, 0.20, 6.13, 0.19, 0.18, 2.0),
    (8.60, 0.37, 6.14, 0.34, 0.32, 2.1),
    (7.80, 0.53, 6.16, 0.46, 0.43, 2.3),
    (6.90, 0.67, 6.18, 0.55, 0.50, 2.6),
    (5.90, 0.78, 6.19, 0.61, 0.53, 3.1),
    (5.00, 0.84, 6.20, 0.64, 0.55, 3.6),
    (4.40, 0.86, 6.20, 0.645, 0.55, 4.0),  # the ogive ends: the parallel mid-body begins
    (3.50, 0.86, 6.20, 0.645, 0.55, 4.0),
    (0.20, 0.86, 6.20, 0.645, 0.55, 4.0),
    (-0.90, 0.85, 6.20, 0.62, 0.55, 3.6),
    (-2.00, 0.83, 6.20, 0.58, 0.54, 3.2),
    (-5.00, 0.82, 6.20, 0.57, 0.54, 3.2),  # the boat-tail begins
    (-5.70, 0.74, 6.20, 0.52, 0.50, 2.8),
    (-6.40, 0.60, 6.20, 0.43, 0.42, 2.4),  # the engine mounting ring
]
# The same sections as shipkit.fuselage() takes them (top and bottom scale ry above and below cy).
STATIONS = [{'z': z, 'rx': w, 'ry': up, 'cy': cy, 'n': n, 'bottom': down / up} for z, w, cy, up, down, n in BODY]

NOSE = {'tip': 9.70, 'ball': 0.085, 'radome': 8.30, 'ogive': 4.40}                               # the ball tip, the radome's joint line, where the ogive ends
STERN = {'boat': -5.0, 'mount': -6.40}                                                           # where the boat-tail starts; the mounting ring at the spine's end
CHINE = {'fore': 3.40, 'aft': -5.20, 'y': AXIS - 0.04, 'out': 0.16, 'thick': 0.13, 'fade': 1.2}  # the fairing along each flank, broken on port round BAY
PROBES = [                                                                                       # where each leaves the skin, and its length forward
    ((0.0, 6.12, 9.70), 1.15),                                                                   # the pitot on the nose ball: its tip at z 10.85 is the hull's fore bound
    ((0.42, 6.06, 7.70), 0.85),
    ((-0.42, 6.06, 7.70), 0.85),
]
LANDING_LAMPS = [(0.24, 5.72, 7.0), (-0.24, 5.72, 7.0)]                                          # under the nose, aimed down and ahead (0.12 out, -0.78, 0.60)
BEACON = (0.0, 5.65, 0.60)                                                                       # the red belly beacon, on the keel line
KEEL = {'fore': -1.0, 'aft': -5.0, 'deep': 0.18, 'thick': 0.05}                                  # the ventral keel under the belly
BLADES = [(-4.95, 0.0, 0.17), (2.75, math.pi, 0.15)]                                             # antenna blades: (z, angle round the spine, height)
DRAINS = [(3.70, 0.12), (-0.30, -0.14), (-5.20, 0.10)]                                           # drain pipes under the belly: (z, x)
FILL = {'z': -1.98, 'y': 6.62}                                                                   # the fill cap on the port flank and the vent pipe on the starboard, at this station
HATCH = {'fore': -0.40, 'aft': -1.60, 'half': 0.30}                                              # the equipment bay's hatch on top behind the cockpit (drawn; a flush seam at most)

# The frames and longerons hull.js draws as panel lines; seams may follow them, the page then drops the drawn ones.
FRAMES = [9.05, 7.55, 6.80, 6.05, 5.30, 4.40, 3.55, 0.05, -0.45, -1.65, -2.10, -3.10, -4.05, -4.95, -5.55, -6.05]
LONGERONS = [(1.10, -5.9, 7.5), (-1.10, -5.9, 7.5), (2.20, -5.9, 6.0), (-2.20, -5.9, 6.0), (0.0, -5.9, -1.75)]  # (angle, z aft, z fore)

###############
# The cockpit and the canopy
###############

SILL = 6.80                                                                                                   # the canopy rail: the top of the spine at the cockpit
TUB = {'floor': 5.85, 'half': 0.50, 'z0': 0.20, 'z1': 3.45}                                                   # the room's tub: nothing of the hull may stand inside it
OPENING = {'half': 0.60, 'z0': 0.20, 'z1': 3.45}                                                              # the hole in the spine's top, lined in 'tub' down to y 5.82
CANOPY = {'hinge': (0.0, SILL, 0.10), 'front': 3.55, 'rail': 0.62, 'crown': 7.50, 'open': 1.2, 'deck': -1.2}  # open: radians up and back
# The shell's sections from the hinge: (z ahead of the hinge, half-width, height over the sill, squareness).
SHELL = [
    (3.45, 0.42, 0.05, 2.4),                                                                                  # the windscreen's foot, on the anti-glare panel
    (3.05, 0.53, 0.29, 2.6),
    (2.55, 0.60, 0.52, 2.8),
    (2.00, 0.62, 0.655, 3.0),                                                                                 # the bow
    (1.40, 0.62, 0.70, 3.0),                                                                                  # the crown, over the eye
    (0.95, 0.62, 0.68, 3.0),
    (0.55, 0.62, 0.56, 3.0),                                                                                  # the aft arch: the glass ends, the metal back begins
    (0.25, 0.60, 0.32, 2.8),
    (0.00, 0.56, 0.12, 2.6),                                                                                  # the hinge line
]
GLASS_SIDE = 1.38                                                                                             # how far round the glass runs each way from the top (radians); below it the metal sill band
EYE = (0.0, 7.19, 1.15)                                                                                       # the pilot's eye: the bow, posts and mirrors must not stand across its look ahead
STAY = {'foot': (-0.54, SILL + 0.03, 0.60), 'head': (-0.54, 0.05, 1.50)}                                      # the code-built stay: its foot on the starboard sill, its head on the shell (from the hinge)

###############
# The way in (port flank)
###############

BAY = {'z0': 1.05, 'z1': 1.75, 'top': 6.74, 'bottom': 5.80}    # the ladder bay's door in the port flank under the sill
BAY_HINGE = (0.872, 6.27, 1.75)                                # its hinge line, upright along its forward edge; it swings out and forward 1.9 radians
THRESHOLD = (0.62, SILL, 1.40)                                 # the doorway over the port sill; a grab handle on the shoulder at z 0.90 and 1.90, x 0.74
LADDER = {'z0': 1.12, 'z1': 1.68, 'head': 1.00, 'foot': 3.56}  # the code-built ladder's band and where it meets sill and deck: keep clear

###############
# The ring
###############

RING = {'z': -3.40, 'r': 4.30, 'lead': -2.10, 'trail': -4.70, 'thick': 0.44, 'lip': 0.20, 'peak': 0.86}                        # chord 2.6; lip radius; thickest 0.86 aft of the lead
RING_OUTER = RING['r'] + RING['thick'] / 2                                                                                     # 4.52: the outer skin at its thickest
RING_INNER = RING['r'] - RING['thick'] / 2                                                                                     # 4.08
SPOKES = {'angles': [0.0, TAU / 4, TAU / 2, 3 * TAU / 4], 'z': -3.30, 'chord': 1.5, 'thick': 0.22}                             # top, port, bottom, starboard
COLLAR = {'fore': -2.13, 'aft': -4.43, 'proud': (0.08, 0.20)}                                                                  # the hub collar on the spine where the spokes meet it: proud 0.08 at top and bottom, 0.20 at the flanks, over the chines
VANES = {'z': -4.15, 'chord': 0.75, 'thick': 0.08, 'r0': 0.75, 'r1': 4.02, 'tip': 0.42}                                        # hinge line; the blade from r0 to r1, its outer 0.42 red
PODS = {'angles': SPOKES['angles'], 'r': 5.00, 'z': -3.45, 'long': 2.0, 'rad': 0.34, 'lift': [TAU / 4, TAU / 2, 3 * TAU / 4]}  # the top pod's crown is the hull's height, 11.54
LIFT = {'dz': (0.40, -0.40), 'r': 0.10, 'drop': 0.16}                                                                          # two downward nozzles under each lift pod: engines.js stands its jets on their exits
NAV = {'port': (5.40, AXIS, -3.45), 'starboard': (-5.40, AXIS, -3.45)}                                                         # lenses on the side pods' outer tips; |x| stays under 5.9

def around(a, r, z):
    """The point at angle a round the axis (from the top toward port) and radius r, at z."""
    return (r * math.sin(a), AXIS + r * math.cos(a), z)

###############
# The engines
###############

RING_ENGINES = {'angles': [TAU / 8, 3 * TAU / 8, 5 * TAU / 8, 7 * TAU / 8], 'at': RING['r'], 'r': 0.55, 'z0': -4.06, 'face': -5.35}                 # on the trailing edge at the diagonals
ENGINE_FACE = {'z': -5.35, 'rim': 0.515, 'outer': (0.43, 0.40), 'channel': (0.395, 0.315), 'inner': (0.305, 0.25), 'floor': -5.29, 'proud': -5.39}  # radii across a face: the rim, the outer ceramic ring, the sunk channel, the inner ring; the channel floor and the rings' tops along z
CATHODE = {'off': 0.64, 'r': 0.055, 'z0': -5.02, 'z1': -5.36}                                                                                       # the hollow cathode on a bracket off the rim, outboard
MAIN = {'mount': -6.40, 'throat': 0.34, 'exit': 0.70, 'end': -7.55, 'lip': -7.60, 'pipes': [(0.78, AXIS + 0.08), (-0.78, AXIS + 0.08)]}             # the bell's lip is the hull's aft bound
PIPE = {'from': -5.95, 'to': -6.98, 'r': 0.042}                                                                                                     # the reaction-jet pipe each side of the bell

###############
# The landing gear
###############

NOSE_GEAR = {'at': (0.0, 5.20), 'top': 5.65, 'wheel': 0.30, 'track': 0.36, 'well': (4.55, 5.85), 'half': 0.21}  # twin wheels on the deck at x 0, z 5.20
NOSE_STRUT = {'r': 0.10, 'collar': 1.55, 'brace': 3.25, 'piston': 0.065, 'fork': 0.46, 'tyre': 0.15}            # heights up the strut; the tyre's width
RING_GEAR = {'root': (3.91, 3.94, -3.40), 'foot': (5.10, 0.0, -3.40), 'shoe': (1.9, 0.34, 0.16)}                # port; starboard mirrors it. Shoe: long, wide, high
RING_BRACE = 0.45                                                                                               # the brace meets the ring's outer skin this far round from the bottom (radians), at the root's station

###############
# Nodes, parts, budget
###############

NODES = [                                                                       # (name, pivot, parent): parents first
    ('body', (0.0, 0.0, 0.0), None),                                            # everything fixed: spine, ring, pods, engines
    ('canopy', CANOPY['hinge'], 'body'),                                        # the shell, turning about x on its back lower edge
    ('bay_door', BAY_HINGE, 'body'),                                            # the ladder bay's door, turning about y on its forward edge
    ('vane_top', around(0.0, 2.4, VANES['z']), 'body'),                         # each vane trims about its own radius, on its hinge post
    ('vane_port', around(TAU / 4, 2.4, VANES['z']), 'body'),
    ('vane_bottom', around(TAU / 2, 2.4, VANES['z']), 'body'),
    ('vane_starboard', around(3 * TAU / 4, 2.4, VANES['z']), 'body'),
    ('gear_nose', (0.0, NOSE_GEAR['top'], NOSE_GEAR['at'][1]), 'body'),         # the point plan.js GEAR.nose.into folds it into
    ('gear_port', RING_GEAR['root'], 'body'),                                   # each ring leg folds into its root on the ring's lower arc
    ('gear_starboard', (-RING_GEAR['root'][0], RING_GEAR['root'][1], RING_GEAR['root'][2]), 'body'),
]
PARTS = ['spine', 'ring', 'engines', 'canopy_gear']                             # blender/<part>.py, each with build(stand)
SHARES = {'spine': 10500, 'ring': 10000, 'engines': 8500, 'canopy_gear': 7000}  # triangles each part may spend: 36000 together
BUDGET = 40000

###############
# Livery: the faces today's drawings go back on
###############

# Each is a paint name used by one smooth surface only, and how the page finds the drawing's place
# on it from a vertex's position (the .glb's own UVs are metres laid flat). Keep these surfaces
# smooth and unbroken; raised detail on them is hairline seams and flush fittings only.
LIVERY = {
    'spine': 'hull.js drawSkin: u the share of the girth round the section at z (from the bottom by way of starboard, the top and port), v from STERN.mount to NOSE.tip',
    'ring_outer': 'ring.js outerDrawing: u round the axis from the top toward starboard, v along the chord from the lead',
    'ring_inner': 'ring.js innerDrawing: as the outer skin',
    'ring_lip': 'ring.js lipDrawing: u round the axis, v over the first 0.20 of the chord',
    'pod': 'ring.js podDrawing: u round the pod, v from its tail to its nose',
    'alloy': 'ring.js strutDrawing: a brushed tile, no placing',
    'shoe': 'ring.js shoeDrawing: along the shoe',
    'quilt': 'canopy.js drawings().quilt: a tile',
}

###############
# Poses and views
###############

FAR = 0.06             # the far version (build.py --far): how many metres it may be off
EXACT = ('POSITION',)  # packed without rounding: the page picks a side's picture by where a corner stands, and some lie on the line between two

POSES = {                                                                                       # {pose: {node: (axis, degrees[, slide])}}: previews only
    'gear-up': {'gear_nose': ('x', 90), 'gear_port': ('z', -47), 'gear_starboard': ('z', 47)},  # the page shrinks each leg into its pivot; this lays them along belly and ring
    'canopy-open': {'canopy': ('x', -68.75)},                                                   # 1.2 radians up and back
    'bay-open': {'bay_door': ('y', -108.9), 'canopy': ('x', -68.75)},                           # the door out and forward 1.9 radians, the canopy up
}
VIEWS = {                                                                                       # {name: (camera, target, fov)}: each matches a frame of the lane's reference board, by number
    'ref-01': ((8.0, 12.5, 13.5), (0.0, 6.3, 2.5), 40),                                         # 01: the spine and canopy from the front port quarter, above
    'ref-02': ((-34.0, 5.2, 1.6), (0.0, 5.2, 1.6), 30),                                         # 02: true side profile, starboard, nose to the right, landed
    'ref-03': ((3.4, 1.3, 9.4), (0.0, 3.4, 5.4), 55),                                           # 03: low off the port bow: the nose leg, the belly, the radome
    'ref-05': ((3.4, 5.0, -10.8), (0.0, 6.1, -6.6), 40),                                        # 05: the stern close from the port quarter: bell, mounting ring, pipes
    'ref-13': ((9.5, 3.6, 2.2), (3.2, 6.6, -3.4), 48),                                          # 13: the ring's airfoil section, lip and a pod from ahead on foot
    'ref-16': ((3.9, 2.5, -8.0), (3.04, 3.16, -5.35), 36),                                      # 16: a ring engine's face square on (the lower port one)
}
SHADE = {}
