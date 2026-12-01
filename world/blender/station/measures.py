# The station the hangar belongs to, seen through its glass (world/station.js): what the parts
# here share. Everything is in the hall's own frame, in metres: the hall's floor is y = 0, the
# plaza's middle is at z = -88, the stores' door is in the wall at z = 40, and the station rises
# behind the stores (+z) and to both flanks. Nothing may stand where the ships fly out, toward -z
# past the hall, or inside the hall itself (a cylinder of radius 130 about x = 0, z = -88, up to
# y = 50, and the stores block behind its door: |x| < 20, z from 40 to 77, up to y = 43.5).

BACK = 77.0                    # the stores' back wall (z)
ROOF = 43.5                    # the stores block's roof (y): the tower stands on it
TOWER_Z = 67.0                 # the tower's axis (x = 0)
TOWER_R = 10.0                 # its middle module's radius (the lowest 13, the top one 15)
TOWER_TOP = 132.0              # the top of its top module; a mast goes 46 higher
LEVELS = [(43.5, 65.5, 13.0), (66.5, 91.5, 10.0), (92.5, 132.0, 15.0)]   # each module: from y, to y, radius
HUB = (0.0, 118.0, 387.0)      # the habitat ring's hub; the ring lies in the plane z = 387 and turns about z
RING_R = 175.0                 # the ring's radius, to the middle of its tube
RING_TUBE = 12.0               # the tube's radius
SPOKES = 6                     # spokes from the hub's drum (radius 18, 28 long on z) out to the ring
SPINE = ((0.0, 114.0, 67.0), HUB, 6.5)              # from the tower to the hub: a trunk of radius 6.5 with four modules along it
WING = {'from': 205.0, 'to': 480.0, 'wide': 74.0, 'gap': 6.0, 'panels': 4, 'tilt': -0.35}   # each side of the hub along x: a mast from 22 to 480, four panels tipped about x
ARMS = [((s * 122.7, 16.0, -48.2), (s * 280.0, 70.0, -18.0)) for s in (-1, 1)]   # each docking arm: root at the hall's flank, tip; a dock 40 long, radius 9, on from the tip

PAINTS = {
    'hull': ((0.36, 0.39, 0.44), 0.5, 0.6),         # plated hull, mid grey
    'hull_light': ((0.55, 0.58, 0.62), 0.45, 0.6),  # lighter plates and panels
    'hull_dark': ((0.16, 0.18, 0.22), 0.6, 0.6),    # collars, recesses, machinery
    'frame': ((0.42, 0.45, 0.50), 0.5, 0.7),        # trusses, masts, struts
    'window': ((1.0, 0.85, 0.63), 0.3, 0.0),        # lit windows, warm (the page makes them glow)
    'window_cool': ((0.66, 0.86, 1.0), 0.3, 0.0),   # lit windows, cool
    'window_off': ((0.05, 0.06, 0.08), 0.1, 0.0),   # dark windows
    'cells': ((0.04, 0.09, 0.22), 0.3, 0.6),        # solar cells, dark blue
    'cell_grid': ((0.54, 0.60, 0.69), 0.35, 0.9),   # the silver grid and frames round them
    'radiator': ((0.79, 0.81, 0.85), 0.3, 0.8),     # radiator fins
    'gold': ((0.72, 0.55, 0.20), 0.4, 1.0),         # foil-wrapped tanks and fittings
    'collar': ((0.49, 0.80, 1.0), 0.3, 0.0),        # lit docking collars (the page makes them glow)
    'dark': ((0.015, 0.02, 0.025), 0.8, 0.1),
}
NODES = [
    ('tower', (0, 0, 0), None),                     # the tower on the stores' roof and its mast
    ('spine', (0, 0, 0), None),                     # the trunk back to the hub, its modules and radiators
    ('wheel', HUB, None),                           # the habitat ring, its spokes and the hub's drum: turns about z through HUB
    ('wings', (0, 0, 0), None),                     # both solar wings and their masts
    ('arms', (0, 0, 0), None),                      # both docking arms and their docks
]
PARTS = ['tower', 'wheel', 'wings']                 # tower.py builds the spine too, wings.py the arms
SHADE = {'rays': 16, 'reach': 9.0, 'floor': 0.0}
