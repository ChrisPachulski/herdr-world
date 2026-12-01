# The crew bay's things (world/bays.js stands them in every machine's bay, where bowl.js BAY_PARTS
# says): what the parts here share. Every prop is built in its own frame, in metres, standing on
# the floor (y = 0) about the middle of its footprint: +x along the gallery, +z toward the back
# wall, so its front, the side the owner walks past and sees first, faces -z. The thruster and
# the hoist are built in the cradle's frame, so all three go down on the same origin.
#
# The page keeps a few flat faces of its own on these (drawn pictures: signs, screens, hazard
# stripes, stencilled numbers); a part leaves the place for each clear and flat and says where
# it is in its own header.

BAY_D = 9.0                    # the gallery's depth, glass to back wall
BAY_H = 6.65                   # its height, floor to ceiling

# name: (width along x, depth along z, height) of its footprint, from bowl.js BAY_PARTS
CONSOLE = (2.8, 1.0, 1.05)     # the sloped top's height. The console alone faces the other way: it stands by the glass, its screen on its -z edge facing +z, into the gallery, where the owner reads it
BENCH = (2.6, 1.0, 0.95)       # the worktop's height; the tool board stands behind it on the wall
RACK = (3.2, 0.7, 3.4)         # four shelves, their tops at 0.175, 1.025, 1.875 and 2.725
CRADLE = (3.0, 2.0, 0.25)      # the plinth; the thruster lies over it
SHELVES = [0.175, 1.025, 1.875, 2.725]

THRUSTER_Y = 1.15              # the thruster's axis over the floor; it lies along x, its nozzle toward +x
THRUSTER_X = -0.12             # the middle of its barrel
THRUSTER_R = 0.62              # its barrel's radius; the barrel is 2.2 long, the whole thing about 3.2
SADDLES = (-0.78, 0.78)        # the two saddles' x

HOIST_Y = BAY_H - 0.95         # the hoist beam's middle
HOIST_Z = (-4.4, 3.7)          # the beam's ends, glass side and wall side, in the cradle's frame (the cradle stands 5 m in from the glass)
HOOK_Y = 2.55                  # the hook block; the spreader bar hangs at 2.19, slings down to the barrel's top at 1.8

SCREEN = (2.5, 1.25, 0.28)     # the console's screen: width, height, lean back from upright (radians); the page draws it

# material: ((r, g, b), roughness, metalness): the colours are for the previews; the page paints each by name.
PAINTS = {
    'body': ((0.10, 0.13, 0.18), 0.55, 0.3),        # painted cabinet panels, dark blue-grey
    'frame': ((0.20, 0.23, 0.28), 0.5, 0.6),        # structural steel, mid grey
    'case': ((0.30, 0.33, 0.38), 0.45, 0.5),        # equipment casings, lighter grey
    'top': ((0.42, 0.45, 0.50), 0.35, 0.7),         # worktops: brushed metal
    'dark': ((0.02, 0.025, 0.03), 0.8, 0.1),        # recesses, vents, black anodised
    'steel': ((0.62, 0.64, 0.67), 0.3, 1.0),        # bare bright steel: tools, rods, fasteners
    'chain': ((0.28, 0.30, 0.33), 0.45, 0.9),       # the hoist's chain, dark oiled steel
    'brass': ((0.72, 0.50, 0.22), 0.35, 1.0),       # warm fittings: unions, valves, copper lines
    'yellow': ((0.80, 0.60, 0.08), 0.5, 0.2),       # safety yellow: the hoist, shelf beams, guards
    'blue': ((0.10, 0.22, 0.42), 0.5, 0.3),         # the racks' uprights
    'rubber': ((0.03, 0.03, 0.035), 0.9, 0.0),      # pads, tyres, grips, cable
    'strap': ((0.75, 0.45, 0.10), 0.8, 0.0),        # the cradle's ratchet straps, orange webbing
    'sling': ((0.16, 0.46, 0.22), 0.8, 0.0),        # the hoist's lifting slings, in the green of a 2 t sling
    'hull': ((0.80, 0.82, 0.84), 0.4, 0.5),         # the thruster's white enamelled skin
    'heat': ((0.16, 0.11, 0.09), 0.5, 0.9),         # heat-stained nozzle metal
    'accent': ((0.20, 0.70, 0.95), 0.4, 0.3),       # trim in the machine's own colour (the page sets it)
    'lamp': ((1.0, 1.0, 1.0), 0.3, 0.0),            # anything lit: lamp faces, indicator lights (the page makes it glow)
    'glass': ((0.01, 0.012, 0.016), 0.05, 0.0),     # dark glass: gauge faces, small screens
    'crate_grey': ((0.36, 0.39, 0.45), 0.6, 0.2),
    'crate_green': ((0.30, 0.36, 0.28), 0.6, 0.1),
    'crate_tan': ((0.62, 0.42, 0.18), 0.6, 0.1),
    'crate_blue': ((0.16, 0.36, 0.60), 0.55, 0.1),
    'label': ((0.85, 0.87, 0.90), 0.6, 0.0),        # label plates and tags
}

# name, pivot (in its prop's own frame), parent
NODES = [
    ('thruster', (0, 0, 0), None),
    ('cradle', (0, 0, 0), None),
    ('hoist', (0, 0, 0), None),
    ('bench', (0, 0, 0), None),
    ('console', (0, 0, 0), None),
    ('rack', (0, 0, 0), None),
    ('crate_a', (0, 0, 0), None), ('crate_b', (0, 0, 0), None), ('crate_c', (0, 0, 0), None),
    ('crate_d', (0, 0, 0), None), ('crate_e', (0, 0, 0), None), ('crate_f', (0, 0, 0), None),
    ('bin_a', (0, 0, 0), None), ('bin_b', (0, 0, 0), None),
]
# where each prop stands as the set is built, clear of the others
SPOTS = {name: (i * 8.0, 0, 0) for i, (name, _, _) in enumerate(NODES)}
SPOTS['thruster'] = SPOTS['cradle']                 # the thruster lies in its cradle and shades it
SPOTS['hoist'] = SPOTS['cradle']
PARTS = ['thruster', 'cradle', 'bench', 'console', 'rack']   # cradle.py builds the hoist too, rack.py the crates and bins
SHADE = {'rays': 20, 'reach': 0.35, 'floor': 0.25}
