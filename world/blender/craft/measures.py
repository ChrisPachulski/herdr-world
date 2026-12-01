# Small things that fly outside the glass: the station's shuttle (world/station.js flies five of
# them on their rounds) and the rocks of every belt and stream (world/heavens.js rockSwarm draws
# them by the thousand). What the parts here share. Each is built in its own frame, in metres,
# about its own middle: the shuttle's nose toward +z, its top +y.

SHUTTLE = (4.2, 2.6, 15.0)     # across, high, and long from its engines' faces (z = -6.4) to its nose (z = 8.6)
ROCKS = 6                      # rock_1 .. rock_6: each about a unit sphere (radius 1 at its widest), the page scales them
ROCK_TRIS = 420                # the most triangles one rock may have: thousands are drawn

PAINTS = {
    'shell': ((0.80, 0.82, 0.85), 0.4, 0.6),        # the shuttle's pale hull
    'shell_dark': ((0.22, 0.25, 0.30), 0.5, 0.6),   # its darker panels and underside
    'frame': ((0.42, 0.45, 0.50), 0.5, 0.7),
    'dark': ((0.015, 0.02, 0.025), 0.8, 0.1),
    'window': ((0.01, 0.012, 0.016), 0.05, 0.0),    # its cockpit glass
    'engine': ((0.56, 0.84, 1.0), 0.3, 0.0),        # lit engine faces (the page makes them glow)
    'accent': ((0.85, 0.35, 0.10), 0.5, 0.2),       # a stripe of colour
    'rock': ((0.42, 0.40, 0.38), 0.9, 0.0),
}
NODES = [('shuttle', (0, 0, 0), None)] + [('rock_%d' % (i + 1), (0, 0, 0), None) for i in range(ROCKS)]
SPOTS = {name: (i * 30.0 if i == 0 else 30.0 + i * 4.0, 0, 0) for i, (name, _, _) in enumerate(NODES)}
PARTS = ['shuttle', 'rocks']
SHADE = {'rays': 24, 'reach': 0.9, 'floor': 0.0}
