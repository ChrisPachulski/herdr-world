# The Ebon Hawk's hull in Blender: the measures every part builds to, so the parts meet.
# Modelled on the Ebon Hawk (Star Wars: Knights of the Old Republic), as ebonhawk.js beside this
# folder says. Metres in the contract's frame (world/ships/contract.md): +z the nose, +y up, the
# deck at y = 0, the ship centred on x = 0, +x the ship's own left (port). The boarding ramp is in
# the starboard side, at negative x. Every number is today's code-built hull's (ebonhawk/plan.js
# FORM, ebonhawk/hull.js, ebonhawk/ramp.js, ebonhawk/flight.js), so the Blender hull keeps its
# bounds (world/ships/sizes.json: fore 11.8, aft 12.48, half 10.9, tall 6.26), its stance on the
# deck and every point the page hangs something on. A part may refine a surface between these
# points; it may not move one of them.
import math


# The hull's bounds. Nothing solid goes outside them, and one thing reaches each of them.
FORE = 11.8  # the cockpit block's front face
AFT = -12.4  # the hub bar between the nozzles; the page's burn halo sits at -12.48
HALF = 10.9  # the beam guns' outer sides
TALL = 6.26  # the cockpit block's crown
BELOW = 0.0  # the pads stand on the deck (sunk 1 cm into it)


# The half-disc after body: a flat lens, round astern, its straight edge forward at DISC_Z.
DISC_X = 0.0                                                                              # the middle of the disc
DISC_Z = -1.5                                                                             # and of its straight forward edge
DISC_R = 10.2                                                                             # the rim's radius
DISC_TOP = 4.2                                                                            # the top's height where the spine and the trunks stand on it
DISC_CROWN = 4.37                                                                         # the top at the middle: it falls 0.21 m to r 6.55, then faster
DISC_TOP_PROFILE = [(0.0, 4.37), (3.65, 4.33), (6.55, 4.16), (9.72, 3.36), (10.2, 3.15)]  # (r, y) of the top, middle to rim
RIM_Y = (2.15, 3.15)                                                                      # the rim's bottom and top
RIM_LIP = 0.14                                                                            # each lip's height, over and under the trench
RIM_TRENCH = (2.33, 2.92)                                                                 # the machinery trench between the lips, bottom and top
RIM_DEEP = 0.51                                                                           # how far the trench's back wall stands in from the rim
RIM_STEPS = 32                                                                            # today's facets round the half circle; build 64 or more
BELLY = 1.2                                                                               # the flat belly
BELLY_R = 6.0                                                                             # flat out to here, then it rises straight to the rim's bottom
CHANNELS = (5, 26)                                                                        # the two service channels across the top: facets of 32, at bearings 120.9 and 239.1 degrees from the nose toward port


# The forward body between the pods: the disc's section carried forward to BODY_Z1.
BODY_HALF = 6.1       # to the pods' inner faces
BODY_Z = (-1.5, 2.8)  # from the disc's straight edge to the body's front face
BODY_Y = (1.2, 4.2)   # belly and top


# The joints between the parts.
BODY_FRONT = 2.8                                                                # disc | bow: the body's front face; the neck, the housings and the spine's forward run start here
POD_INNER = 6.1                                                                 # disc | pods: the pods' inner faces, on the body's sides
SPINE_BASE = 3.97                                                               # disc | drive: the spine and the trunks sink 0.23 m into the disc's top
SPINE_JOIN = {'z': 2.8, 'half': 1.45, 'y0': 3.97, 'y1': 4.86, 'chamfer': 0.24}  # drive | bow: the spine's section at the body's front
SINK = 0.03                                                                     # how far a part runs on into its neighbour at a joint, so no gap shows


# The outboard pods (part pods): chamfered hexagonal boxes, tallest two thirds of the way forward.
POD_X = (6.1, 10.2)                                                                                                                                                                                            # inner and outer faces, either side
POD_Z = (-1.74, 7.9)                                                                                                                                                                                           # the after end, lapped onto the disc, and the nose
POD_Y = (0.95, 4.6)                                                                                                                                                                                            # bottom and shoulder; the ridge rises to 4.97 at z 3.95
POD_SECTIONS = [(-1.74, 6.18, 9.74, 1.07, 4.24), (-0.96, 6.1, 10.2, 0.95, 4.69), (3.95, 6.1, 10.2, 0.95, 4.97), (6.02, 6.22, 9.86, 1.03, 4.79), (7.36, 6.34, 8.62, 1.09, 4.02), (7.9, 6.54, 8.22, 1.26, 3.8)]  # (z, inner x, outer x, low, high) today
POD_GROOVE = (2.47, 2.89)                                                                                                                                                                                      # the dark band round each pod's waist, sunk 0.18 m
POD_NOSE_X = 7.72                                                                                                                                                                                              # the nose fitting's axis, at y 2.66, out to z 8.89
GUN = {'x': 10.75, 'y': 2.9, 'z': -0.4, 'half': 0.15, 'breech': (-1.31, 0.13), 'muzzle': 1.76}                                                                                                                 # each beam gun: twin barrels fore and aft on a stub out of the pod's side


# The cockpit block (part bow): two stacked boxes, the glazed band recessed between them.
BLOCK_Z = (6.0, 11.8)                                                                                                 # back and front
BLOCK_LOW = (0.8, 2.45)                                                                                               # the lower box, bottom and top (the glazing's sill)
BLOCK_LOW_HALF = 2.04                                                                                                 # its half width from z 8.61 forward (1.5 at its back)
GLASS_Y = (2.45, 3.45)                                                                                                # the glazed band, sill and lintel
BLOCK_CROWN = (3.41, 6.26)                                                                                            # the upper box from z 8.73 forward; it overhangs the glazing
BLOCK_CROWN_HALF = 2.22                                                                                               # its half width
BLOCK_SHOULDER = [(6.0, 1.59, 4.94), (7.8, 1.77, 5.42), (8.73, 2.22, 5.98), (11.58, 2.18, 6.26), (11.8, 1.91, 6.14)]  # (z, half, top) of the upper box, rising from the spine
ROOF_SLOT = (9.03, 10.21, 0.16)                                                                                       # the dark slot in the crown's top: z0, z1, half width
GLASS_FRONT = (1.61, 11.2)                                                                                            # the front pane: half width, z; 0.6 m behind the block's front
GLASS_CORNER = (1.91, 10.76)                                                                                          # where the angled panes meet the side panes
GLASS_BACK = (1.78, 8.6)                                                                                              # the side panes' after edge
NECK = [(2.68, 2.2, 1.2, 4.67), (4.05, 1.62, 1.28, 4.76), (6.24, 1.42, 1.16, 4.94)]                                   # (z, half, low, high): the neck from the body to the block
PROBE = (0.0, 0.4, 11.3)                                                                                              # the probe's foot under the bow; it hangs from the block's bottom at 0.8
SEAT_EYE = (1.05, 2.7, 10.0)                                                                                          # the pilot's eye inside the glazing; nothing may face it from within


# The flank tube housings (part bow): a U in the fore-and-aft plane each side, its round cap forward.
HOUSING_X = (2.64, 5.98)                          # inner and outer cheek, either side; each cheek 0.53 m thick
HOUSING_Z = (2.72, 7.0)                           # from the body's front to the cap's front
HOUSING_TURN = (6.1, 3.04)                        # the cap's centre, (z, y)
HOUSING_R = (0.58, 0.9)                           # the U's inner and outer radius
TUBES = [(3.58, 2.78, 0.31), (4.03, 3.42, 0.35)]  # (x, y, r) of the two ribbed tubes each side, z 2.72 to 5.68


# The spine, the engines and the turret (part drive).
SPINE_Z = (-11.0, 2.8)                                                                                                                                                            # the drive's run of the spine; the bow carries it on to 6.09
SPINE_SECTIONS = [(-11.0, 0.67, 3.32, 4.36), (-7.5, 1.2, 3.97, 4.86), (-5.9, 1.29, 3.97, 5.0), (-3.97, 1.23, 3.97, 5.0), (1.9, 1.48, 3.97, 4.84), (6.09, 1.35, 3.97, 4.93)]       # (z, half, low, high) today
SPINE_VENTS = [(-6.32, -5.95, 4.98), (-2.05, -0.93, 4.95), (0.8, 1.64, 4.87), (3.0, 4.42, 4.93)]                                                                                  # (z0, z1, y) of the dark vents on its top, 0.92 m wide; the last is the bow's
ENGINE_X = 3.04                                                                                                                                                                   # each nozzle's axis at its face, either side
ENGINE_Y = 3.3                                                                                                                                                                    # the axis' height
ENGINE_FACE = -12.205                                                                                                                                                             # the nozzle's lip
ENGINE_R = 1.11                                                                                                                                                                   # the bore; the lip's outer radius is 1.30
ENGINE_SPLAY = 0.105                                                                                                                                                              # radians each barrel turns outboard about its face, tail out
ENGINE_FIRE = 0.49                                                                                                                                                                # how deep in the bore the page's fire stands; keep the bore open and dark to there
TRUNKS = [(-11.29, 2.95, 1.41, 2.08, 4.82), (-10.46, 2.91, 1.42, 2.73, 4.86), (-8.29, 2.33, 1.27, 3.43, 4.94), (-5.87, 1.72, 0.94, 3.87, 4.99), (-4.24, 1.32, 0.63, 4.08, 4.68)]  # (z, x, half, low, high): each trunk, converging on the turret
HUB_BAR = (-12.3, 3.3)                                                                                                                                                            # the bar between the two hubs, (z, y), ahead of the fire
TURRET = {'x': 0.0, 'z': -5.45, 'y': 5.0, 'r': 1.0, 'top': 5.75, 'guns': (0.43, 0.63, 5.27, -3.26)}                                                                               # the dome on the spine; its twin barrels (x, x, y, muzzle z)


# The ramp (node ramp): a plate hinged along its after edge, lying level when shut.
HINGE = (-5.0, 1.5, 0.6)                                                                                               # the hinge line's middle; the plate runs toward +z from it
RAMP_LONG = 3.3                                                                                                        # the plate's length
RAMP_HALF = 0.75                                                                                                       # half its width
RAMP_PLATE = 0.06                                                                                                      # half its thickness: its tread is y = +0.06 from the hinge, flat and clean
RAMP_DOWN = math.degrees(math.asin(HINGE[1] / math.hypot(RAMP_LONG, RAMP_PLATE)) - math.atan2(RAMP_PLATE, RAMP_LONG))  # 25.99: its foot then rests on the deck
SLOT = {'x': -5.0, 'half': 0.8, 'z': (0.35, 2.8), 'roof': 3.9}                                                         # the slot it rises into: open from the deck to the roof, nothing built inside
WELL = {'x': -5.0, 'half': 0.85, 'z': (2.8, 3.99), 'y': (1.36, 3.57)}                                                  # the two guide walls forward of the body, the shut plate between them
WALK_CLEAR = {'x': (-5.8, -4.2), 'z': (0.35, 4.1), 'y': (0.0, 2.14)}                                                   # the owner walks up here under the starboard housing: nothing in it but the ramp


# The landing gear: five legs, each its own node on the point it folds into, 0.12 m over the belly.
GEAR = {
    'gear_port': (8.15, 1.07, 5.2),                                       # under the port pod
    'gear_starboard': (-8.15, 1.07, 5.2),                                 # under the starboard pod
    'gear_nose': (0.0, 0.92, 9.4),                                        # under the cockpit block
    'gear_aft_port': (5.0, 1.73, -7.5),                                   # under the disc's chamfer
    'gear_aft_starboard': (-5.0, 1.73, -7.5),                             # and its fellow
}
PAD = {'long': 1.96, 'half': 0.57, 'thick': 0.15, 'toe': 0.12}            # the sled pad, centred under its node, toe and heel turned up
STRUTS = {'apart': 0.19, 'rake': 0.23, 'piston': 0.062, 'sleeve': 0.104}  # twin struts either side of the leg's middle, raked 0.23 m either way along z


# What the page hangs on the hull by its own code, and where: leave these places as they are.
LANDING_LAMPS = [(7.95, 1.06, 6.78), (-7.95, 1.06, 6.78), (0.0, 0.8, 11.0)]                                                                      # a lens 0.12 m across facing down; build the housing ring, not the lens
JETS = [(8.6, 1.81, -2.7), (-8.6, 1.81, -2.7), (5.9, 1.61, -6.6), (-5.9, 1.61, -6.6), (0.0, 1.57, -9.1), (2.8, 1.57, -8.6), (-2.8, 1.57, -8.6)]  # the landing jets' plumes start at the belly here: a port each, 0.18 m bore
SLOT_LAMPS = [(-5.68, 3.87, 1.12), (-4.32, 3.87, 1.12)]                                                                                          # the slot's two strip lamps, the page's own


# The paints, named as today's hull names its heaps (hull.js paints()), so the page lays each of
# its worked skins on the same faces: (linear rgb), roughness, metalness.
def _paint(code, rough, metal):
    r, g, b = (int(code[i:i + 2], 16) / 255 for i in (1, 3, 5))
    return (tuple(round(((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92, 4) for c in (r, g, b)), rough, metal)


PAINTS = {
    'pale': _paint('#B3AEA2', 0.78, 0.08),       # the weathered white-grey plating: flanks, sides, the rim's lips
    'top': _paint('#B3AEA2', 0.73, 0.08),        # every upward face of the disc and the body: the page's planform painting (stripes, arc band)
    'belly': _paint('#777D80', 0.73, 0.08),      # every downward face of the disc and the body: the page's underside painting
    'rust': _paint('#82513E', 0.78, 0.08),       # rust red: the blocks' tops and ends
    'brown': _paint('#654439', 0.78, 0.08),      # rust brown: the blocks' lower faces and chamfers
    'collar': _paint('#626C65', 0.66, 0.08),     # the grey-green tube housings and service castings
    'service': _paint('#707874', 0.66, 0.08),    # paler grey-green service plating (hull.js calls it seam)
    'vent': _paint('#303638', 0.73, 0.08),       # machinery walls: the rim trench's back, vent faces
    'ribbed': _paint('#5A625F', 0.56, 0.08),     # the ribbed tubes
    'dark': _paint('#343B3E', 0.82, 0.1),        # recesses, wells, bores, the pods' waist band
    'steel': _paint('#707677', 0.63, 0.24),      # steel fittings: barrels, hoops, struts' sleeves
    'frame': _paint('#565453', 0.56, 0.24),      # dark frames: window struts, lips, knuckles
    'bare': _paint('#9D9B91', 0.6, 0.22),        # bare bright metal: pistons, pad tops, lips
    'brass': _paint('#837257', 0.64, 0.31),      # muzzles and the nozzles' inner faces
    'glass': _paint('#1B2630', 0.34, 0.18),      # the cockpit's glazing from outside: dark, a soft sheen
    'ramp': _paint('#2C3034', 0.69, 0.38),       # the ramp's plate
    'line_pale': _paint('#77746C', 0.8, 0.0),    # hairline seams on pale and top: 0.6 of the paint, never black
    'line_rust': _paint('#55362A', 0.8, 0.0),    # hairline seams on rust and brown
    'line_grey': _paint('#4A4E50', 0.8, 0.0),    # hairline seams on belly, collar and service
    'tone_pale': _paint('#8A8882', 0.78, 0.08),  # the odd darker panel on pale and top (the ship's plate grey)
    'tone_rust': _paint('#9B7866', 0.78, 0.08),  # the odd faded panel on rust
}


NODES = [                                                    # (name, pivot, parent): parents first
    ('body', (0, 0, 0), None),                               # the fixed hull
    ('ramp', HINGE, 'body'),                                 # turns about x on its hinge
] + [(name, pivot, 'body') for name, pivot in GEAR.items()]  # each leg on the point it folds into


PARTS = ['disc', 'drive', 'bow', 'pods']                            # blender/disc.py, drive.py, bow.py, pods.py
SHARES = {'disc': 10000, 'drive': 8000, 'bow': 9500, 'pods': 8500}  # triangles each part may spend: 36000 of the 40000
BUDGET = 40000


FAR = 0.06  # the far version (build.py --far): how many metres it may be off

POSES = {  # previews only: {node: (axis, degrees[, slide])}
    'ramp-down': {'ramp': ('x', RAMP_DOWN)},
    'gear-up': {name: ('x', 0, (0, pivot[1] + 0.1, 0)) for name, pivot in GEAR.items()},
}


# Cameras that match the reference frames, in the ship's own metres: (camera, target, fov degrees).
VIEWS = {
    'ref07': ((-22.0, 1.4, 15.0), (-3.0, 2.6, 5.0), 50),    # frame 07: starboard bow, low, ramp side
    'ref13': ((-34.0, 2.2, 6.0), (0.0, 3.0, 2.5), 36),      # frame 13: the starboard side, bow to the right
    'ref11': ((-9.0, 0.8, 16.5), (-0.5, 3.2, 9.5), 58),     # frame 11: under the cockpit block's corner
    'ref10': ((0.5, 1.7, 27.0), (0.0, 3.0, 8.0), 52),       # frame 10: head on from the deck
    'ref02': ((-20.0, 16.0, 26.0), (0.0, 3.0, 1.0), 40),    # frame 02: from above the starboard bow
    'ref03': ((-14.0, 18.0, -26.0), (0.0, 3.0, -2.0), 40),  # frame 03: from above the starboard quarter, the engines
}
