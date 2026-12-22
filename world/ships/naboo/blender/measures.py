# Naboo Royal Starship: what every part of its Blender hull shares. Modelled on the Naboo royal
# starship (Star Wars). The numbers are today's code-built hull's (../lines.js, ../hull.js), so the
# new hull keeps its bounds (sizes.json: fore 13.9, aft 12.2, half 5.98, tall 4.02), its stance and
# every point the page relies on.
#
# Frame (world/ships/contract.md): metres, +z the nose, +y up, the deck at y = 0, the ship centred
# on x = 0, +x the ship's own left (port).
#
# The hull is ONE mirror-chrome skin: a lens-section body with a sharp chine all round, a bridge
# dome on the spine, wings sweeping out of the body into swan necks, an engine pod on each. There
# is no fuselage of round stations: every part takes the skin from over(x, z) and under(x, z)
# below, which are the page's own (hull.js over, under) line for line, so parts meet on it.
import math

###############
# The lines (../lines.js, ../hull.js)
###############

KEEL = [(13.9, 2.28), (13.4, 2.2), (12.0, 2.14), (9.0, 2.0), (6.3, 1.88), (3.8, 1.83), (1.4, 1.75), (-0.7, 1.72), (-3.5, 1.75), (-5.8, 1.86), (-7.6, 2.08), (-8.4, 2.26)]
SPINE = [(13.9, 2.28), (13.65, 2.36), (12.0, 2.53), (9.0, 2.83), (6.3, 3.12), (3.8, 3.25), (1.4, 3.33), (-0.7, 3.36), (-3.5, 3.26), (-5.8, 3.02), (-7.6, 2.62), (-8.4, 2.3)]
CHINE = [(13.9, 2.28), (9.0, 2.25), (3.8, 2.24), (-3.5, 2.27), (-8.4, 2.28)]
SPAN = [(13.9, 0), (13.86, 0.09), (13.72, 0.24), (13.42, 0.43), (12.65, 0.74), (11.5, 1.13), (10.0, 1.55), (8.0, 1.82), (6.0, 2.07), (4.0, 2.32), (2.0, 2.56), (0.0, 2.8),
        (-1.35, 3.08), (-2.45, 3.58), (-3.44, 4.48), (-4.19, 5.02), (-5.02, 5.13), (-5.73, 5.02), (-6.23, 4.7), (-6.58, 4.15), (-6.94, 3.14), (-7.33, 2.22), (-7.82, 1.33), (-8.24, 0.54), (-8.4, 0)]
NOSE = 13.9                                                 # z of the nose tip
TAIL = -8.4                                                 # z where the body closes between the wings
DOME = {'from': 3.0, 'crest': -0.58, 'to': -3.8, 'half': 2.3, 'rise': 0.66}
BULGES = [                                                  # the two round fairings under the belly
    {'x': 0.64, 'z': -1.55, 'across': 0.88, 'along': 1.53, 'depth': 0.24},
    {'x': -0.57, 'z': -3.42, 'across': 0.76, 'along': 1.32, 'depth': 0.21},
]
POD_X = 4.9                                                 # the pods' axes: x = +-POD_X, y = POD_Y, along z
POD_Y = 2.5
POD_CONE = -1.54                                            # z of the seam between the front cone and the bulb
POD_SEAM = -7.35                                            # z of the seam ahead of the stern collar
STERN = -8.54                                               # z where the pod's fairing ends and the nozzle collar sits
SPIKE_TIP = -12.2                                           # z of the spike's point: the hull's aft bound
POD_PROFILE = [(-0.16, 0), (-0.21, 0.21), (-0.43, 0.46), (-0.82, 0.72), (POD_CONE, 0.94), (-2.28, 1.035), (-3.18, 1.075),
               (-4.15, 0.98), (-5.18, 0.86), (-6.15, 0.68), (-7.26, 0.47), (-8.06, 0.33), (STERN, 0.29)]


def curve(stations):
    """A smooth curve through (z, value) stations that never overshoots them (hull.js curve)."""
    pts = sorted(stations)
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    n = len(xs)
    d = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(n - 1)]
    m = [d[0] if i == 0 else d[n - 2] if i == n - 1 else 0.0 if d[i - 1] * d[i] <= 0 else 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]) for i in range(n)]

    def at(x):
        k = 0
        while k < n - 2 and x > xs[k + 1]:
            k += 1
        h = xs[k + 1] - xs[k]
        t = min(1.0, max(0.0, (x - xs[k]) / h))
        t2, t3 = t * t, t * t * t
        return (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h * m[k] + (3 * t2 - 2 * t3) * ys[k + 1] + (t3 - t2) * h * m[k + 1]
    return at


keel = curve(KEEL)                                          # the underside along the middle line
spine = curve(SPINE)                                        # the top along the middle line, the dome left off
chine = curve(CHINE)                                        # the sharp edge all round the lens
span = curve(SPAN)                                          # half the planform's width: body, then wing out to the pod
pod_r = curve(POD_PROFILE)                                  # a pod's radius about its own axis at ship z


def clamp(t):
    return min(1.0, max(0.0, t))


def smooth(t):
    k = clamp(t)
    return k * k * (3 - 2 * k)


def width(z):
    """Half the planform's width at z: the chine's x."""
    return max(0.0, span(z))


def dome_at(x, z):
    run = DOME['from'] - DOME['crest'] if z > DOME['crest'] else DOME['crest'] - DOME['to']
    axial = math.cos(math.pi / 2 * clamp(abs(z - DOME['crest']) / run))
    cross = max(0.0, 1 - (x / DOME['half']) ** 2)
    return DOME['rise'] * axial ** 1.75 * cross ** 1.45


def section(x, z, face):
    """The skin's height at (x, z): face 1 the crown, -1 the belly; the dome and bulges left off."""
    w = width(z)
    across = abs(x)
    u = clamp(across / max(w, 1e-6))
    wing = smooth((w - 2.95) / 1.5)
    neck = wing * smooth((across - 3.55) / 1.4)
    inner = (1 - u ** 2) ** (0.87 if face > 0 else 0.68)
    faired = (1 - smooth(across / 4.15)) ** 0.78
    height = spine(z) if face > 0 else keel(z) - 0.22 * smooth((1 - z) / 3) * smooth((z + 8.4) / 2.4)
    edge = chine(z)
    return edge + (height - edge) * (inner * (1 - wing) + faired * wing) + neck * (POD_Y - edge) + face * wing * math.sin(math.pi * u) * 0.06


def over(x, z):
    """The upper skin's y at (x, z), the dome on it. Valid for |x| <= width(z), TAIL <= z <= NOSE."""
    return section(x, z, 1) + dome_at(x, z)


def under(x, z):
    """The lower skin's y at (x, z), the two belly fairings on it."""
    fairings = sum(b['depth'] * math.cos(math.pi * clamp(math.hypot((x - b['x']) / b['across'], (z - b['z']) / b['along'])) / 2) ** 2 for b in BULGES)
    return section(x, z, -1) - fairings


def skin(face):
    """The skin as a surface(u, v, off) for shipkit.seamed(): u is x, v is z, off metres out of it."""
    f = over if face > 0 else under

    def surface(u, v, off=0.0):
        e = 0.01
        dx = (f(u + e, v) - f(u - e, v)) / (2 * e)
        dz = (f(u, v + e) - f(u, v - e)) / (2 * e)
        l = math.sqrt(dx * dx + 1 + dz * dz)
        n = (-face * dx / l, face / l, -face * dz / l)
        p = (u, f(u, v), v)
        return (p[0] + n[0] * off, p[1] + n[1] * off, p[2] + n[2] * off), n
    return surface


###############
# Openings in the skin (the body part leaves them out; the fittings part fills them)
###############

HOLE = (1.0, 6.6)                                           # the ramp's opening in the belly, aft and fore z
HOLE_HALF = 0.96                                            # half its width
HOUSING_HALF = 1.12                                         # half the width of the shallow housing round it; its lips reach 1.28
RAMP = HOLE[1] - HOLE[0]                                    # the ramp's length, 5.6
RAMP_HALF = 0.95                                            # half the slab's width
TREAD_HALF = 0.75                                           # half the dark tread between the lit side bands
SLAB = 0.12                                                 # the slab's thickness under its tread
HINGE_Y = keel(HOLE[0]) + 0.1                               # the ramp's hinge line, at the opening's aft edge
RAMP_HINGE = (0.0, HINGE_Y, HOLE[0])
FLUSH = HINGE_Y - SLAB                                      # the housing's flat underside
RAMP_DOWN = math.degrees(math.asin((HINGE_Y - 0.1) / RAMP))  # the turn about +x that sets its foot on the deck
RAMP_FOOT = HOLE[0] + RAMP * math.cos(math.radians(RAMP_DOWN))
RAMP_LAMPS = {'across': 0.85, 'along': (0.55, 1.65, 2.75, 3.85, 4.95), 'r': 0.055}   # metres from the head, both side bands
TREAD_SINK = 0.012                                          # the slab's top lies this far under the tread plane: the page lays the painted tread on it

SLOT = {'outer': -4.39, 'inner': -3.25, 'fore': -3.76, 'aft': -6.45}   # the astromech trench in the starboard wing's upper skin (x, z)
SLOT_RIM = 0.055                                            # its rolled rim
LIFT = {'x': -3.88, 'z': -8.83 / 1.5, 'radius': 0.39, 'deck': 2.21}     # the round service lift in the trench's floor
LIFT_AT = (LIFT['x'], HINGE_Y, LIFT['z'])                   # the platform's node at rest (the page moves its y)

###############
# Glass, lamps, engines
###############

PANES = {'count': 5, 'pitch': 0.62, 'wide': 0.5, 'taper': 0.105, 'top': 0.125, 'tall': 0.365}  # five panes across the dome's forward face: x = i * pitch, from top under the crest's height down tall
SEAT_EYE = (0.45, 3.02, -0.1)                               # the pilot's eye under the dome, looking forward through the panes
FLANK_PORTS = [(1.48, 6.25), (-1.48, 6.25)]                 # dark oval ports in the upper skin (x, z), 0.134 x 0.418
FORE_PANEL = [(-0.37, 11.76), (-0.46, 11.62), (-0.81, 8.12), (-0.81, 7.82), (-0.71, 7.66), (0.71, 7.66), (0.81, 7.82), (0.81, 8.12), (0.46, 11.62), (0.37, 11.76)]  # the long shallow panel on the forward upper face (x, z)
BELLY_SEAM = [(0.34, 0.66), (0.56, -0.45), (1.14, -2.12), (1.64, -3.57), (1.71, -4.6), (1.52, -5.46), (0.96, -6.32)]   # a seam under the belly, mirrored in x
BELLY_LAMPS = [(0.9, -0.45), (-0.9, -0.45), (1.27, -2.6), (-1.27, -2.6), (1.52, -4.64), (-1.52, -4.64)]  # round white lamps set in the belly (x, z), r 0.105 in a 0.118 bezel
GLOW = {'z': STERN - 0.112, 'r': 0.252, 'ring_z': STERN - 0.14, 'ring_r': (0.106, 0.141), 'ring_grow': 1.78}  # the page's own burning disc and igniter ring on each pod: keep them in sight
SPIKE_R = 0.11                                              # the spike's radius at STERN, tapering to a point at SPIKE_TIP

###############
# The landing gear: three legs, each hip > knee > ankle, feet flat on the deck
###############

FEET = [(-1.45, 7.9), (POD_X, -3.9), (-POD_X, -3.9)]        # where the feet stand on the deck (x, z)
FOOT_R = 0.55                                               # how far round each foot the owner keeps clear


def _leg(x, z):
    on_pod = z < 0
    mount = -2.62 if on_pod else z + 0.49
    hip = (x, (POD_Y - pod_r(mount) if on_pod else under(x, mount)) + 0.06, mount)
    knee_y = 0.84 if on_pod else 0.96
    knee = (x, knee_y, mount + (0.26 if on_pod else 0.47))
    ankle = (x, 0.18, z + 0.13)
    return {'hip': hip, 'knee': knee, 'ankle': ankle, 'foot': (x, 0.0, z), 'heel_z': z + 0.29, 'toe_z': z - 1.06, 'on_pod': on_pod}


LEGS = {'gear_nose': _leg(*FEET[0]), 'gear_port': _leg(*FEET[1]), 'gear_star': _leg(*FEET[2])}
RAM = {'anchor': (0.135, -0.1, -0.40), 'side': 0.107}       # the folding ram: from this point off the hip to the shin, drawn by the page (it stretches)
FOLD = {'upper': -55.6, 'shin': 110.6, 'shoe': -41.8}       # degrees about +x each joint turns, gear up (hull.js gearLeg fold)

###############
# What build.py reads
###############

NODES = [                                                   # (name, pivot, parent): parents first
    ('body', (0, 0, 0), None),                              # everything fixed
    ('ramp_closed', (0, 0, 0), 'body'),                     # the belly's skin over the ramp's opening: shown only while the ramp is shut
    ('ramp', RAMP_HINGE, 'body'),                           # the slab, from its hinge toward +z; shown only while it is down
    ('ramp_lamps', RAMP_HINGE, 'ramp'),                     # its round lamps, lit only while it is down
    ('lift', LIFT_AT, 'body'),                              # the service lift's round platform in the trench
]
for _name, _l in LEGS.items():
    NODES += [(_name, _l['hip'], 'body'), (_name + '_shin', _l['knee'], _name), (_name + '_shoe', _l['ankle'], _name + '_shin')]

PAINTS = {                                                  # name: ((r, g, b), roughness, metalness); the page paints each by the ship's own material
    'chrome': ((0.847, 0.863, 0.882), 0.095, 1.0),          # the mirror skin, #D8DCE1 (hull.js mats.chrome)
    'satin': ((0.839, 0.851, 0.875), 0.23, 0.72),           # gear links and mounts, #D6D9DF
    'fitting': ((0.663, 0.690, 0.729), 0.24, 0.72),         # rims, bezels, collars, trench walls, #A9B0BA
    'seam': ((0.508, 0.518, 0.529), 0.3, 0.8),              # hairline joints, 0.6 of the chrome (today's are #636A72)
    'edge': ((0.384, 0.412, 0.439), 0.34, 0.55),            # the ramp's slab and lip, bushings, treads, #626970
    'recess': ((0.271, 0.298, 0.337), 0.43, 0.39),          # bays, the trench's bed, hinge walls, #454C56
    'glass': ((0.075, 0.118, 0.157), 0.36, 0.25),           # the dome's smoked panes, #131E28
    'port': ((0.043, 0.071, 0.098), 0.3, 0.4),              # the flank ports' visor glass, #0B1219
    'throat': ((0.286, 0.204, 0.255), 0.6, 0.3),            # inside the nozzles, cold, #493441
    'lamp': ((0.957, 0.965, 1.0), 0.3, 0.0),                # belly, strut and ramp lamps, #F4F6FF
    'lamp_service': ((0.612, 0.710, 0.847), 0.3, 0.0),      # the trench's indicators, #9CB5D8
}
PARTS = ['body', 'pods', 'fittings', 'gear']                # blender/body.py, pods.py, fittings.py, gear.py
SHARES = {'body': 14000, 'pods': 8500, 'fittings': 7000, 'gear': 6500}   # triangles each part may spend: 36000, the rest of BUDGET is headroom
BUDGET = 40000
FAR = 0.045  # the far version (build.py --far): how many metres it may be off

POSES = {                                                   # {pose: {node: (axis, degrees[, (dx, dy, dz) slide])}}; previews only
    'gear-up': {name + joint: ('x', FOLD[key]) for name in LEGS for joint, key in (('', 'upper'), ('_shin', 'shin'), ('_shoe', 'shoe'))},
    'ramp-down': {'ramp': ('x', RAMP_DOWN), 'ramp_closed': ('x', 0, (0, 0.6, 0))},   # the closing skin put away inside the hull, as the page hides it
}
VIEWS = {                                                   # {name: (camera, target, fov degrees)}, each matched to a reference frame
    'ref-side': ((38.0, 1.6, 0.8), (0.0, 2.4, 0.8), 22),            # frame 01: landed, far profile, nose to the left
    'ref-landing': ((16.0, 9.0, 24.0), (0.0, 2.4, 0.0), 30),        # frame 02: front three-quarter from above
    'ref-liftoff': ((9.5, 1.2, 9.0), (0.5, 2.3, -2.0), 50),         # frame 04: low and close off the near bow, legs and belly
    'ref-pod': ((7.6, 2.0, 4.6), (4.6, 2.5, -2.6), 40),             # frame 08: the near pod from ahead
    'ref-belly': ((1.8, 1.0, -6.5), (0.2, 1.9, 2.0), 60),           # frame 09: under the belly, the lamps overhead
    'ref-trench': ((-1.4, 3.7, -4.0), (-4.6, 2.5, -6.6), 50),       # frame 11: the trench in the upper skin, the pod's fairing and spike behind
}
