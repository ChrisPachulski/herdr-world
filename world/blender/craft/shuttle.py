# The station's shuttle: the small orbital transfer craft world/station.js flies on its rounds
# outside the glass (five of them, passing within 100 m). An original design: a lofted pressure
# hull with panel breaks, a wraparound cockpit canopy forward, a side hatch each side, a stripe of
# accent along each flank, a dark belly, a docking collar on top, a strobe mast and an antenna,
# two engine pods aft on pylons over ribbed radiator winglets, RCS quads at nose and tail, and
# conduits running back along the shoulders to the pods.
#
# Frame: node 'shuttle', about its own middle; nose toward +z (tip at z = 8.6), top +y, the
# engines' bells ending at z = -6.4; 4.2 across over the pods and winglets, from y = -0.95 (belly)
# to y = 1.55 (antenna tip), so inside measures.SHUTTLE.
#
# For the page:
#   - The lit faces ('engine') are the two discs deep in the bells, centred on (+-1.5, 0.1, -6.1),
#     radius 0.41, facing -z; the bells' rims are at z = -6.4. The plume point at (0, 0, -6.5) sits
#     between and behind them; it could be split into two at (+-1.5, 0.1, -6.6).
#   - The strobe point (0, 1.6, 0) stands just above the strobe mast's lamp housing (top y = 1.55).
#   - No flat face is left for a picture.
#   - The old body was a box 4.2 x 2.6 x 11 and a four-sided cone; this one is narrower (the hull
#     2.6 across, the pods and winglets bring it to 4.2) and rounder.
import kit

PROFILE = [                                                 # z, half width, half height, middle height, squareness
    (-5.0, 0.95, 0.80, 0.10, 3.0),
    (-4.2, 1.20, 1.00, 0.05, 3.2),
    (0.0, 1.30, 1.05, 0.05, 3.2),
    (3.0, 1.30, 1.05, 0.05, 3.2),
    (4.6, 1.22, 1.02, 0.08, 3.0),
    (6.0, 1.02, 0.90, 0.02, 2.8),
    (7.3, 0.72, 0.62, -0.10, 2.5),
    (8.2, 0.38, 0.34, -0.22, 2.2),
    (8.6, 0.10, 0.08, -0.28, 2.0),
]
SAMPLES = [-5.0, -4.85, -4.6, -4.2, 3.0, 4.6, 5.3, 6.0, 6.7, 7.3, 7.8, 8.2, 8.45, 8.6]
GROOVES = [-3.6, -1.2, 2.4, 4.95]                           # panel breaks round the hull
POD_X, POD_Y = 1.5, 0.1                                     # the engine pods' axes


def at(z):
    """The hull's section at z, between the PROFILE keys."""
    for a, b in zip(PROFILE, PROFILE[1:]):
        if a[0] <= z <= b[0]:
            t = (z - a[0]) / (b[0] - a[0])
            return tuple(a[i] + (b[i] - a[i]) * t for i in range(1, 5))
    return PROFILE[-1][1:]


def hull(grow=0.0, grooves=True):
    """The pressure hull lofted nose-forward; grow swells it (for plates that lie on it), grooves
    sinks a V-groove at each panel break."""
    zs = sorted(set(SAMPLES + ([g + d for g in GROOVES for d in (-0.05, 0.0, 0.05)] if grooves else [])))
    sections = []
    for z in zs:
        rx, rz, cy, n = at(z)
        s = 0.985 if grooves and z in GROOVES else 1.0
        sections.append({'y': z, 'rx': rx * s + grow, 'rz': rz * s + grow, 'cz': -cy, 'n': n, 'front': 0.95})
    return kit.turn(kit.loft(sections, segments=28), 'x', 90)


def plate(grow, lo, hi, bevel=0.02):
    """The part of the swollen hull inside the box lo..hi: a plate standing grow proud of the hull."""
    size = [h - l for l, h in zip(lo, hi)]
    middle = [(l + h) / 2 for l, h in zip(lo, hi)]
    return kit.carve(hull(grow, grooves=False), kit.box(*size, at=middle, bevel=bevel), 'INTERSECT')


def canopy():
    """The cockpit glazing wrapped over the nose, split into panes by the frame between them."""
    glass = kit.extrude([(5.3, 0.62), (7.45, 0.05), (7.45, 2.0), (5.3, 2.0)], 4.0, bevel=0.0, plane='zy')
    panes = kit.carve(hull(0.02, grooves=False), glass, 'INTERSECT')
    for cut in (kit.box(0.07, 3, 0.07, at=(0, 0, 6.35), bevel=0), kit.box(0.08, 3, 3, at=(0, 0, 6.4), bevel=0),
                kit.box(3, 3, 0.07, at=(0, 0, 5.85), bevel=0)):
        panes = kit.carve(panes, cut)
    return panes


def rcs(x, y, z, side, fore):
    """An RCS quad: a block with four thrusters, up, down, outboard and fore (or aft)."""
    block = kit.box(0.26, 0.3, 0.3, at=(x, y, z), bevel=0.03)
    cones = []
    for axis, angle in (('x', 0), ('x', 180), ('z', -90 * side), ('x', 90 * fore)):
        cone = kit.lathe([(0, 0.14), (0.045, 0.14), (0.07, 0.26), (0, 0.26)], 6)
        cones.append(kit.move(kit.turn(cone, axis, angle), x, y, z))
    return block, kit.join(*cones)


def pod(side):
    """An engine pod on its axis: the nacelle, the nozzle bell, the lit face deep in it."""
    nacelle = kit.lathe([(0, -5.75), (0.5, -5.75), (0.58, -5.62), (0.58, -3.0), (0.47, -2.1), (0.25, -1.65), (0, -1.55)], 20)
    bell = kit.lathe([(0.48, -6.4), (0.54, -6.4), (0.54, -6.32), (0.37, -5.55), (0.3, -5.55), (0.47, -6.32)], 20, closed=True)
    band = kit.lathe([(0, -4.4), (0.6, -4.4), (0.62, -4.32), (0.62, -4.08), (0.6, -4.0), (0, -4.0)], 20)
    face = kit.cylinder(0.41, 0.04, at=(0, -6.1, 0), segments=20, bevel=0.005)
    return [kit.move(kit.turn(part, 'x', 90), side * POD_X, POD_Y, 0) for part in (nacelle, bell, band, face)]


def build(stand):
    add = lambda material, shape, smooth=35.0: stand.add('shuttle', material, shape, smooth)
    add('shell', hull(), 20)
    add('window', canopy(), 20)
    add('shell_dark', plate(0.015, (-2, -2, -4.9), (2, -0.55, 8.3)), 20)                  # the belly
    add('accent', plate(0.012, (-2, -0.12, -4.6), (2, 0.08, 5.0)), 20)                    # the stripe on both flanks
    add('shell_dark', plate(0.01, (-2, 0.55, -4.9), (2, 2, -3.65)), 20)                   # the aft top panel round the conduits
    for side in (-1, 1):
        hatch_x = (0.6, 2) if side > 0 else (-2, -0.6)
        add('frame', plate(0.03, (hatch_x[0], -0.55, 0.2), (hatch_x[1], 0.55, 1.6), 0.03), 20)
        add('accent', plate(0.04, (hatch_x[0], -0.12, 0.2), (hatch_x[1], 0.08, 1.6)), 20)  # the stripe carried over the hatch
        add('dark', kit.box(0.08, 0.08, 0.36, at=(side * 1.33, 0.25, 1.35), bevel=0.02))   # the hatch's handle well
        for y in (-0.38, 0.38):                                                           # its hinges
            add('frame', kit.cylinder(0.05, 0.16, at=(side * 1.33, y, 0.18), axis='y', segments=10, bevel=0.01))
        for material, shape in zip(('shell', 'dark', 'frame', 'engine'), pod(side)):
            add(material, shape, 30)
        wing = kit.extrude([(0.9, -4.7), (2.1, -4.3), (2.1, -2.9), (0.9, -0.8)], 0.1, bevel=0.025, plane='xz', at=(0, -0.62, 0))
        add('shell', wing if side > 0 else kit.mirror(wing, 'x'))
        for z in (-4.05, -3.7, -3.35, -3.0):                                              # radiator ribs on the winglet
            add('frame', kit.box(0.7, 0.05, 0.05, at=(side * 1.65, -0.555, z), bevel=0.01))
        add('frame', kit.box(0.16, 0.3, 2.4, at=(side * POD_X, -0.43, -3.6), bevel=0.03))  # the pylon down to the winglet
        add('frame', kit.box(0.7, 0.18, 2.2, at=(side * 1.05, 0.35, -3.6), bevel=0.03))   # the pylon in to the hull
        add('frame', kit.tube([(side * 0.75, 0.98, -1.6), (side * 0.9, 0.92, -3.0), (side * 1.12, 0.62, -4.3), (side * POD_X, 0.5, -4.9)], 0.06, 6, 4))  # the conduit aft to the pod
        for z, y, fore in ((6.55, 0.05, 1), (-4.55, 0.72, -1)):
            rx = at(z)[0]
            block, cones = rcs(side * (rx * 0.93 if z > 0 else rx * 0.9), y, z, side, fore)
            add('frame', block)
            add('dark', cones)
    ring = kit.lathe([(0, 0.92), (0.78, 0.92), (0.78, 1.18), (0.9, 1.2), (0.9, 1.3), (0.64, 1.34), (0.58, 1.26), (0, 1.26)], 32)
    add('frame', kit.move(ring, 0, 0, -2.2), 30)                                           # the docking collar
    add('shell_dark', kit.cylinder(0.56, 0.06, at=(0, 1.26, -2.2), segments=32, bevel=0.01))  # its hatch
    for angle in (0, 120, 240):                                                           # its guide petals
        add('accent', kit.move(kit.turn(kit.box(0.14, 0.12, 0.2, at=(0, 1.36, 0.76), bevel=0.02), 'y', angle), 0, 0, -2.2))
    add('shell_dark', kit.box(1.4, 1.0, 0.12, at=(0, 0.1, -5.01), bevel=0.03))                # the aft bulkhead's service panel
    for x in (-0.35, 0.35):                                                               # its two vents
        add('dark', kit.box(0.4, 0.5, 0.1, at=(x, 0.1, -5.06), bevel=0.02))
    add('frame', kit.cylinder(0.07, 0.5, at=(0, 1.25, 0.0), segments=12, bevel=0.01))   # the strobe mast
    add('dark', kit.cylinder(0.1, 0.08, at=(0, 1.51, 0.0), segments=12, bevel=0.015))    # its lamp housing
    add('frame', kit.cylinder(0.025, 0.6, at=(-0.55, 1.25, -4.0), segments=8, bevel=0.005))  # the antenna mast
    add('frame', kit.box(0.02, 0.18, 0.3, at=(-0.55, 1.4, -4.08), bevel=0.005))          # its blade
