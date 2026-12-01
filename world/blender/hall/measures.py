# The hall's own fixtures (world/deck.js builds the hall): the ship podium in the middle of the
# plaza and the face of the ship stores with its great door. What the parts here share. Each is
# built in its own frame, in metres, on the floor (y = 0): the podium about its own middle, the
# stores' face about the middle of its doorway's sill with +z going back into the stores, so its
# front, seen from the plaza, faces -z.

DAIS = 10.6                    # the podium's radius at the floor (bowl.js DAIS)
EMIT = 1.95                    # the top of the podium's emitter column (deck.js EMIT): the projection stands over it
DOOR = (26.0, 23.0, 34.0)      # the stores' doorway: wide, high, and how far the stores go back (bowl.js DOOR)

PAINTS = {
    'plate': ((0.07, 0.09, 0.12), 0.35, 0.6),       # the hall's dark polished plating
    'plate_light': ((0.30, 0.34, 0.40), 0.3, 0.7),  # lighter plating: treads, top faces
    'frame': ((0.16, 0.19, 0.24), 0.45, 0.7),       # structural frames and ribs
    'steel': ((0.62, 0.64, 0.67), 0.25, 1.0),       # bright bare metal: trims, fasteners, rails
    'dark': ((0.015, 0.02, 0.025), 0.8, 0.1),       # recesses, grilles, gaps
    'glass': ((0.01, 0.012, 0.016), 0.05, 0.0),     # dark glass: lenses, emitter faces
    'lamp': ((1.0, 1.0, 1.0), 0.3, 0.0),            # lit strips and lamps, white (the page makes it glow)
    'trim': ((0.35, 0.72, 1.0), 0.3, 0.0),          # lit trim in the hall's own blue (the page makes it glow)
    'yellow': ((0.80, 0.60, 0.08), 0.5, 0.2),       # hazard yellow
    'rubber': ((0.03, 0.03, 0.035), 0.9, 0.0),
    'repulsor': ((0.49, 0.80, 1.0), 0.3, 0.0),      # a lifter's lit repulsor face and eye (the page makes it glow)
    'beacon': ((1.0, 0.35, 0.21), 0.3, 0.0),        # a lifter's beacon (the page makes it glow)
}
NODES = [
    ('podium', (0, 0, 0), None),
    ('stores', (0, 0, 0), None),                    # the stores' fixed face: its portal, frame and plating
    ('door_left', (0, 0, 0), None),                 # the door's two leaves, each in the stores' frame as it stands shut:
    ('door_right', (0, 0, 0), None),                # the page slides them (deck.js buildDoor, tow.js)
    ('lifter', (0, 0, 0), None),                    # one of the two droids that carry a ship on a tow (tow.js), about its drum's middle
]
SPOTS = {'podium': (0, 0, 0), 'stores': (60.0, 0, 0), 'door_left': (60.0, 0, 0), 'door_right': (60.0, 0, 0), 'lifter': (-30.0, 0, 0)}
PARTS = ['podium', 'stores', 'lifter']
SHADE = {'rays': 20, 'reach': 1.2, 'floor': 0.0}
