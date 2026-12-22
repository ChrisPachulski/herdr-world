# Anvil's hull in Blender: the measures every part shares. An original dropship; her identity is
# today's hull (world/ships/anvil/hull.js, drive.js, ramp.js, plan.js), and every number here is
# taken from those files so the new hull keeps her bounds, her stance and every point the page
# relies on. The frame is the contract's: metres, +z the nose, +y up, the deck at y = 0, centred
# on x = 0, +x the ship's own left (port).
#
# The parts (PARTS) and what each owns:
#   body   the fuselage from the sill (z -5.2) to the flight deck joint (z 3.9): skin and seams,
#          the wing root fairing, both sponsons with the main gear's bay pockets, the side doors
#          (nodes), the flank windows, the roof's and the belly's fittings
#   nose   the flight deck section forward of z 3.9: skin cut for the glazing, the panes, their
#          frames, what is seen through them (node through), the chin ball, the probe, the nose
#          gear's bay pocket
#   stern  everything aft of the sill: the stern's flanks and roof over the ramp, the stern well,
#          the door frame, the ramp, its toe plates and the upper door (nodes), the tail cone, the
#          tailplane, the fins, the lamp housings
#   drive  the beam and its flaperons, the tip fairings, both pods and their fans (nodes), the
#          three landing legs and the six bay doors (nodes), the bays' red rims
import math

TAU = math.pi * 2


def _lin(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def colour(code, k=1.0):
    """A paint's colour from the page's hex code, as Blender wants it (linear), times k."""
    return tuple(round(_lin(int(code[i:i + 2], 16) / 255) * k, 4) for i in (1, 3, 5))


HULL = '#8A8F86'                                            # hull.js PAINT.hull
PLATE = '#787D74'                                           # hull.js PAINT.plate: belly, lower flanks, sponsons, lips, control surfaces
PAINTS = {                                                  # name: ((r, g, b), roughness, metalness); the page paints each by name
    'hull': (colour(HULL), 0.78, 0.05),                     # the grey skin: flanks, roof, beam, fins, nacelles
    'plate': (colour(PLATE), 0.78, 0.05),                   # the darker grey: belly, lower flanks, sponsons, intake lips, flaperons, rudders, elevator
    'seam': (colour(HULL, 0.6), 0.8, 0.0),                  # hairline seams on hull paint
    'seam_plate': (colour(PLATE, 0.6), 0.8, 0.0),           # hairline seams on plate paint
    'tone': (colour(HULL, 0.9), 0.8, 0.05),                 # a touched-up panel on hull paint
    'dark': (colour('#2F3331'), 0.7, 0.2),                  # hull.js PAINT.dark and INK.dark: trims, antennas, hinge pins, gear arms
    'frame': (colour('#1E2221'), 0.6, 0.2),                 # the glazing's frames and posts, the windows' rings
    'seal': (colour('#3C413E'), 0.7, 0.1),                  # door seals and tracks, vent surrounds
    'black': (colour('#151716'), 0.6, 0.1),                 # the chin collar, the probe's base, door openings, the pods' fans and spinners
    'accent': (colour('#8C9A3E'), 0.7, 0.05),               # hull.js ACCENT, olive: only where today's hull has it as form (none; the stripe is livery)
    'glass': (colour('#1C2C34'), 0.06, 0.35),               # the flight deck's panes: seen through, the seats behind them
    'window': (colour('#10181C'), 0.1, 0.5),                # the bay's portholes and the doors' windows: dark, not seen through
    'red': (colour('#B0261E'), 0.6, 0.05),                  # fittings by the portholes, the probe's bands, the gear bays' edging
    'white': (colour('#E4E1D6'), 0.6, 0.0),                 # the probe's cover
    'metal': (colour('#A2A7A3'), 0.4, 0.6),                 # the probe's nozzle, handles, grab rails, the ramp's bars
    'grey': (colour('#80857F'), 0.45, 0.25),                # the chin ball, the dish fairing
    'lens': (colour('#0F161B'), 0.08, 0.3),                 # the chin ball's lens
    'clear': (colour('#C3CDD0'), 0.2, 0.2),                 # unlit lamp lenses set in the skin (sponsons, belly)
    'tread': (colour('#383C39'), 0.9, 0.05),                # step treads; the ramp's walking face (ramp.js #33362F)
    'pod_dark': (colour('#2C2E2D'), 0.5, 0.45),             # drive.js dark: nozzles, ducts, pivot collars
    'casing': (colour('#9A9E98'), 0.45, 0.35),              # the oleos' casings
    'chrome': (colour('#E4E8E8'), 0.18, 0.9),               # the oleos' pistons
    'tyre': (colour('#2E3031'), 0.82, 0.0),
    'hub': (colour('#B4B8B4'), 0.45, 0.35),                 # wheel discs
    'well': (colour('#4A4E4A'), 0.8, 0.1),                  # inside the gear bays
    'primer': (colour('#6F7A68'), 0.8, 0.1),                # the stern well's lining, grey-green (kit.js COLOURS.primer)
    'rib': (colour('#5A6157'), 0.7, 0.35),                  # the well's ribs, the door frame, the upper door's inner ribs
    'pipe': (colour('#8A8E86'), 0.5, 0.4),                  # the well's pipes
    'steel': (colour('#B9BDB4'), 0.3, 0.75),                # hinge pins, jack rods
    'deck_wall': (colour('#3E4442'), 0.8, 0.1),             # through the glass: the flight deck's lining, floor, bulkhead
    'deck_panel': (colour('#2B2F2F'), 0.8, 0.1),            # its panel, pedestal, overhead
    'deck_shield': (colour('#151717'), 0.9, 0.0),           # its glare shield, the hatch
    'deck_seat': (colour('#5A5A52'), 0.9, 0.0),             # both seats
    'lit_screens': (colour('#3FAF6A'), 0.4, 0.0),           # the panel's displays, lit
    'throat': (colour('#121516'), 0.5, 0.2),                # the nozzles' throats: the page lights them as the drive runs
    'flood': (colour('#4A463C'), 0.4, 0.0),                 # the door floods' lenses: the page lights them as the ramp opens
    'beacon': (colour('#4A1410'), 0.3, 0.0),                # the red beacon's lens on the port fin: the page flashes it
    'lamp_tail': (colour('#F4F2E8'), 0.3, 0.0),             # the tail's white lamp
    'lamp_port': (colour('#FF4B3E'), 0.3, 0.0),             # the port pod's nav lamp
    'lamp_starboard': (colour('#52FF8A'), 0.3, 0.0),        # the starboard pod's nav lamp
}

BUDGET = 40000
SHARES = {'body': 9500, 'nose': 7500, 'stern': 8000, 'drive': 11000}  # triangles a part may spend; 36000 in all, 4000 kept back
PARTS = ['body', 'nose', 'stern', 'drive']

# ---------------------------------------------------------------------------------------------
# The body's lines, as plan.js has them: eight-sided sections, each row
# [z, keel y, keel half, chine y, chine half, shoulder y, shoulder half, roof y, roof half].

DECK = 0.95                                                 # the bay's floor
BELLY = 0.70                                                # the body's underside: her stance, 0.70 m over the deck
SILL_Z = -5.2                                               # the ramp's hinge line; the body / stern joint
SILL = (0.0, DECK, SILL_Z)
NOSE_JOINT = 3.9                                            # the body / nose joint: a frame line just aft of the side windows, ahead of ANVIL
BULKHEAD = 3.6                                              # the flight deck's aft bulkhead, inside
UP = 1.25                                                   # the flight deck's floor over the bay's: y = DECK + UP
NOSE_TIP = (0.0, 1.88, 7.95)
OUTER = [
    [SILL_Z, 0.70, 1.60, 1.25, 1.90, 3.35, 1.90, 3.95, 1.15],
    [0.9, 0.70, 1.60, 1.25, 1.90, 3.35, 1.90, 3.95, 1.15],
    [1.9, 0.70, 1.60, 1.25, 1.88, 3.95, 1.86, 4.55, 1.05],
    [4.9, 0.70, 1.60, 1.25, 1.88, 3.92, 1.82, 4.55, 1.02],
    [5.5, 0.75, 1.30, 1.40, 1.72, 3.70, 1.66, 4.38, 1.00],
    [6.45, 0.88, 1.00, 1.62, 1.40, 2.95, 1.30, 3.10, 0.88],
    [7.05, 1.02, 0.66, 1.76, 0.95, 2.62, 0.86, 2.74, 0.52],
    [7.55, 1.28, 0.30, 1.86, 0.52, 2.36, 0.46, 2.46, 0.27],
    [7.85, 1.62, 0.06, 1.86, 0.12, 2.08, 0.10, 2.12, 0.05],
]
TAIL = [
    [-8.2, 3.55, 1.25, 3.60, 1.58, 3.80, 1.58, 4.05, 1.00],
    [-10.4, 3.70, 0.70, 3.75, 0.95, 4.10, 0.95, 4.35, 0.60],
    [-12.0, 3.95, 0.25, 4.00, 0.45, 4.28, 0.45, 4.40, 0.30],
]
TAIL_TIP = (0.0, 4.18, -12.28)


def _row(rows, z):
    i = 0
    while i < len(rows) - 2 and z > rows[i + 1][0]:
        i += 1
    a, b = rows[i], rows[i + 1]
    k = min(1.0, max(0.0, (z - a[0]) / (b[0] - a[0])))
    return [z] + [a[j] + (b[j] - a[j]) * k for j in range(1, 9)]


def section_at(z):
    """Today's eight-sided section at z: {keel, chine, shoulder, roof}, each (y, half width)."""
    r = _row(OUTER, z) if z >= SILL_Z else _row(sorted([OUTER[0]] + TAIL, key=lambda q: q[0]), z)
    return {'z': z, 'keel': (r[1], r[2]), 'chine': (r[3], r[4]), 'shoulder': (r[5], r[6]), 'roof': (r[7], r[8])}


def corners(z):
    """Its port corners, keel first, as (x, y)."""
    s = section_at(z)
    return [(s[k][1], s[k][0]) for k in ('keel', 'chine', 'shoulder', 'roof')]


def half_at(z, y):
    """Today's half width at z and height y (0 outside the section)."""
    ring = corners(z)
    if y < ring[0][1] or y > ring[3][1]:
        return 0.0
    for (x0, y0), (x1, y1) in zip(ring, ring[1:]):
        if y0 <= y <= y1:
            return max(x0, x1) if y1 == y0 else x0 + (x1 - x0) * (y - y0) / (y1 - y0)
    return 0.0


def on_facet(z, facet, side, t):
    """A point on a facet of today's section, as plan.js onFacet: 'belly' and 'roof' run from
    starboard to port, 'lower', 'side', 'upper' from their lower corner up, on side (1 port)."""
    ring = corners(z)
    if facet == 'roof':
        a, b = (-ring[3][0], ring[3][1]), ring[3]
    elif facet == 'belly':
        a, b = (-ring[0][0], ring[0][1]), ring[0]
    else:
        i = {'lower': 0, 'side': 1, 'upper': 2}[facet]
        a, b = (side * ring[i][0], ring[i][1]), (side * ring[i + 1][0], ring[i + 1][1])
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z)


# The ramp, shut: its hinge at the sill, its lip up under the tail; the upper door hangs from its
# hinge under the tail cone down to that lip.
RAMP_LONG = 3.3
RAMP_WIDE = 3.2                                             # edge to edge; the stern's opening
RAMP_TREAD = 1.42                                           # half the tread, inside the kerbs
RAMP_THICK = 0.12
RAMP_SHUT = math.radians(32)                                # the hinge's angle shut, lip up
RAMP_DOWN = -math.asin(DECK / RAMP_LONG)                    # and down, the lip on the deck: -16.7 degrees
RAMP_LIP = (0.0, DECK + RAMP_LONG * math.sin(RAMP_SHUT), SILL_Z - RAMP_LONG * math.cos(RAMP_SHUT))
RAMP_TOE = 0.3                                              # the hinged toe plates past the lip
UPPER_HINGE = (0.0, 3.55, -8.2)
UPPER_LONG = math.hypot(UPPER_HINGE[1] - RAMP_LIP[1], UPPER_HINGE[2] - RAMP_LIP[2])
UPPER_SHUT = math.atan2(UPPER_HINGE[2] - RAMP_LIP[2], UPPER_HINGE[1] - RAMP_LIP[1])
UPPER_OPEN = -1.45
STERN_END = UPPER_HINGE[2]                                  # the stern / tail cone line
STERN_TOP = UPPER_HINGE[1]
STRUT_TOP = (1.5, 2.66, -7.95)                              # where each ramp strut meets the door frame (port; the page draws the struts)
JACK_TOP = (0.0, 3.86, -7.05)                               # the upper door's jack on the well's ceiling (the page draws the jack)
FLOODS = [(1.25, 2.45 + DECK, SILL_Z - 0.17), (-1.25, 2.45 + DECK, SILL_Z - 0.17)]  # the door floods on the frame's upper corners
FRAME = {'half': 1.45, 'high': 2.6, 'deep': 0.18, 'aft': 0.1}  # the doorway at the sill: inner half width, height over DECK, depth, how far its face stands aft
HOLLOW = {'wide': 3.1, 'high': 2.68, 'deep': BULKHEAD - SILL_Z - 0.4}  # plan.js THRESHOLD.hollow: the space behind the doorway that shows the room, from the sill forward over DECK; no face of the hull may stand in it


def ramp_line(z):
    """The shut ramp's underside at z: the stern's lower edge."""
    return DECK - RAMP_THICK / math.cos(RAMP_SHUT) + max(0.0, SILL_Z - z) * math.tan(RAMP_SHUT)


# ---------------------------------------------------------------------------------------------
# The skin every part builds on: today's sections made round, as shipkit.fuselage() stations.
# Each keeps today's keel and roof heights and greatest half width, its middle halfway between
# keel and roof (so the keel line stays true between stations); n is how square it is. The
# flanks stay near flat and upright, the belly flattish, the roof's corners round. Take the skin
# from shipkit.on_fuselage(STATIONS) or station_at(STATIONS, z) and nowhere else, so the parts
# meet at NOSE_JOINT and SILL_Z on one ring. Aft of the sill the underside is the shut ramp's.

def _station(z, n, low=None):
    s = section_at(z)
    bottom = s['keel'][0] if low is None else low
    top = s['roof'][0]
    return {'z': z, 'rx': max(s['chine'][1], s['shoulder'][1]), 'ry': (top - bottom) / 2, 'cy': (top + bottom) / 2, 'n': n}


STATIONS = [
    {'z': -12.28, 'rx': 0.06, 'ry': 0.05, 'cy': 4.18, 'n': 2.0},
    _station(-12.0, 2.4),
    _station(-10.4, 2.8),
    _station(STERN_END, 3.2),
    _station(-7.2, 3.4, ramp_line(-7.2)),
    _station(-6.2, 3.6, ramp_line(-6.2)),
    _station(SILL_Z - 0.02, 3.6, ramp_line(SILL_Z - 0.02)),
    _station(SILL_Z, 3.6),
    _station(-3.0, 3.6),
    _station(-0.8, 3.6),
    _station(0.9, 3.6),
    _station(1.4, 3.5),
    _station(1.9, 3.4),
    _station(3.0, 3.4),
    _station(NOSE_JOINT, 3.4),
    _station(4.9, 3.3),
    _station(5.5, 3.0),
    _station(6.45, 2.6),
    _station(7.05, 2.4),
    _station(7.55, 2.2),
    _station(7.85, 2.0),
    {'z': NOSE_TIP[2], 'rx': 0.02, 'ry': 0.02, 'cy': NOSE_TIP[1], 'n': 2.0},
]
FRAMES = [-12.0, -11.3, -10.4, -9.6, -8.9, -8.2, -7.4, -6.6, -5.9, -5.2, -4.4, -3.6, -2.8, -1.9, -1.0, -0.1, 0.9, 1.9, 2.9, 3.95, 4.9, 5.5, 6.45, 7.05, 7.55]  # hull.js FRAMES: where today's panel lines run round the body

# ---------------------------------------------------------------------------------------------
# The glazing, as plan.js GLAZING: each pane by the facet of today's section it lies on, its z
# and its share t across the facet. PANES gives each pane's four corners in the ship's metres
# (pane_corners), which the room's own panes are placed by: the openings stay there.

GLAZING = [
    {'id': 'screen-port', 'facet': 'roof', 'side': 1, 'z': (5.53, 6.42), 't': (0.52, 0.97)},
    {'id': 'screen-starboard', 'facet': 'roof', 'side': -1, 'z': (5.53, 6.42), 't': (0.03, 0.48)},
    {'id': 'quarter-port', 'facet': 'upper', 'side': 1, 'z': (5.53, 6.42), 't': (0.06, 0.94)},
    {'id': 'quarter-starboard', 'facet': 'upper', 'side': -1, 'z': (5.53, 6.42), 't': (0.06, 0.94)},
    {'id': 'eyebrow-port', 'facet': 'roof', 'side': 1, 'z': (4.95, 5.46), 't': (0.53, 0.95)},
    {'id': 'eyebrow-starboard', 'facet': 'roof', 'side': -1, 'z': (4.95, 5.46), 't': (0.05, 0.47)},
    {'id': 'side-port', 'facet': 'side', 'side': 1, 'z': (3.95, 5.45), 't': (0.62, 0.9)},
    {'id': 'side-starboard', 'facet': 'side', 'side': -1, 'z': (3.95, 5.45), 't': (0.62, 0.9)},
    {'id': 'low-port', 'facet': 'side', 'side': 1, 'z': (4.55, 5.95), 't': (0.4, 0.58)},
    {'id': 'low-starboard', 'facet': 'side', 'side': -1, 'z': (4.55, 5.95), 't': (0.4, 0.58)},
    {'id': 'chin-port', 'facet': 'side', 'side': 1, 'z': (6.5, 7.0), 't': (0.5, 0.95)},
    {'id': 'chin-starboard', 'facet': 'side', 'side': -1, 'z': (6.5, 7.0), 't': (0.5, 0.95)},
]


def pane_corners(pane):
    """A pane's corners on today's skin: (z0, t0), (z1, t0), (z1, t1), (z0, t1)."""
    (z0, z1), (t0, t1) = pane['z'], pane['t']
    return [on_facet(z, pane['facet'], pane['side'], t) for z, t in ((z0, t0), (z1, t0), (z1, t1), (z0, t1))]


PANES = {pane['id']: pane_corners(pane) for pane in GLAZING}
SCREEN_POST = [(0.0, section_at(z)['roof'][0], z) for z in (5.48, 6.0, 6.46)]  # the windscreen's centre post, along the roof's middle
GLARE = {'z': (6.5, 7.5)}                                   # the anti-glare panel: the nose's top ahead of the windscreen, roof and the upper facets' inner half; leave it smooth

# Through the glass (hull.js through): the flight deck's floor at DECK + UP, both seats, the
# panel under its glare shield, the pedestal, the overhead.
PILOT = (0.55, 4.55)                                        # the pilot's seat (x, z), port; the owner's
COPILOT = (-0.55, 4.55)
PANEL = {'z': (5.3, 5.62), 'half': 0.82, 'top': 2.25 + DECK, 'bottom': 1.5 + DECK}
PEDESTAL = {'at': (0.0, 4.95), 'half': (0.18, 0.5), 'top': 2.0 + DECK}
OVERHEAD = {'x': (-0.3, 0.3), 'z': (3.9, 5.0), 'low': 3.12 + DECK}
SEAT_EYE = (0.55, DECK + UP + 1.2, 4.55)                    # hullSeat: nothing of the hull may stand between this eye and the panes

# The chin ball and the probe.
CHIN = {'at': (0.0, 0.62, 6.6), 'r': 0.3, 'look': (0.0, -0.45, 1.0), 'lens': 0.11}  # a louvred collar from the belly down to the ball's middle
PROBE = {'x': -0.62, 'y': 2.45, 'z': (6.85, 10.14), 'base': (6.85, 7.75, 0.15, 0.075), 'tube': 0.06, 'bands': (8.0, 0.22, 0.11, 8), 'tip': 10.14}  # off the starboard cheek; bands: first z, pitch, length, count

# ---------------------------------------------------------------------------------------------
# The flanks: windows, side doors, sponsons.

FLANK_WINDOWS = [                                           # centre (x on today's flank, y, z) and size
    {'id': 'port-fore', 'side': 1, 'at': (1.9, 1.55 + DECK, 0.85), 'r': 0.2},
    {'id': 'port-aft', 'side': 1, 'at': (1.9, 1.55 + DECK, -1.65), 'r': 0.2},
    {'id': 'starboard-aft', 'side': -1, 'at': (-1.9, 1.55 + DECK, -1.9), 'w': 0.4, 'h': 0.42},
]
DOOR_LOW = 1.27                                             # the leaves' sill
DOOR_HIGH = DECK + 1.9                                      # and their head
DOOR_THICK = 0.04
DOOR_SLIDE = (0.07, 1.08)                                   # out of the frame, then along the track
DOORS = {                                                   # way: the direction along z the leaf slides
    'crew': {'side': -1, 'z': (0.45, 1.45), 'way': -1, 'window': {'y': 1.45 + DECK, 'z': 0.95, 'w': 0.36, 'h': 0.4}},
    'jump': {'side': 1, 'z': (-4.65, -3.65), 'way': 1, 'window': {'y': 1.45 + DECK, 'z': -4.15, 'w': 0.3, 'h': 0.36}},
}
DOOR_MID = (DOOR_LOW + DOOR_HIGH) / 2

# A sponson's section on the port side as (x, y), from where it meets the flank at its top round
# its bulge to under the belly: FULL over the main leg, STEP the low step fairing a side door
# slides over. SPONSONS: each side's stations (z, how far out it stands 0 to 1, FULL 0 to STEP 1).
SPONSON_FULL = [(1.9, 1.85), (2.22, 1.8), (2.4, 1.58), (2.45, 1.25), (2.38, 0.92), (2.15, 0.68), (1.8, 0.62), (1.5, 0.67)]
SPONSON_STEP = [(1.765, 0.99), (2.02, 0.98), (2.2, 0.94), (2.27, 0.85), (2.24, 0.75), (2.08, 0.66), (1.8, 0.62), (1.5, 0.67)]
SPONSONS = {
    1: [(1.0, 0, 0), (0.72, 0.55, 0), (0.4, 1, 0), (-1.4, 1, 0), (-2.45, 1, 0), (-2.58, 1, 1), (-3.4, 1, 1), (-3.8, 0, 1)],
    -1: [(1.0, 0, 1), (0.75, 0.7, 1), (0.5, 1, 1), (-0.68, 1, 1), (-0.8, 1, 0), (-1.4, 1, 0), (-3.0, 1, 0), (-3.4, 0.6, 0), (-3.8, 0, 0)],
}
SPONSON_LOW = 0.62                                          # its underside: the main bays' mouths
SPONSON_HALF = 2.45                                         # its greatest half width
CODE_AT = {1: -1.0, -1: -1.9}                               # AV-04's middle z on each sponson's flank, 1.72 m long, y 1.02 to 1.56: keep that face smooth
SPONSON_LAMP = (2.415, 1.1, -2.15)                          # a lamp lens in the sponson's flank aft of the leg (port; x mirrored)

# ---------------------------------------------------------------------------------------------
# The beam, the root fairing, the tailplane and the fins.

BEAM = {'z': (-1.9, 0.7), 'y': (4.05, 4.47), 'tip': 8.0, 'root': (-2.3, 1.1)}  # trailing and leading edge z, under and upper y, half span, the fairing's z
BEAM_MID = (BEAM['y'][0] + BEAM['y'][1]) / 2
CHORD = BEAM['z'][1] - BEAM['z'][0]
BEAM_T = (BEAM['y'][1] - BEAM['y'][0]) / CHORD              # thickness over chord
FLAP = {'x': (2.4, 7.6), 'hinge': 0.76, 'from': 0.78, 'droop': -0.1}  # the flaperons: span, the hinge's share of the chord, drooped 0.1 rad on the berth
FAIRING = {'top': [(1.5, None), (1.38, 4.12), (1.16, 4.4), (0.72, 4.53), (0.0, 4.56)], 'stations': [(-2.3, 0), (-1.95, 0.75), (-1.6, 1), (0.5, 1), (1.15, 0.8), (1.85, 0)]}  # the root fairing's crest (x, y) and how full it stands at each z
STAB = {'z': (-10.4, -12.0), 'y': 4.43, 'half': 3.0, 't': 0.1, 'elevator': 0.77}
FIN = {'low': 3.25, 'high': 6.3, 'root': (-10.35, -12.38), 'top': (-11.2, -12.3), 't': (0.08, 0.1), 'hinge': 0.78}  # leading and trailing edge z at its foot and its top
FIN_MARK = {'y': (4.62, 6.08), 'z': (-11.2, -11.84)}        # the fin flash, 04, ANVIL, AV-04 on both faces of both fins: keep these faces smooth
BEACON = (STAB['half'], FIN['high'] + 0.08, -11.7)          # the red beacon on the port fin's tip
TAIL_LAMP = (0.0, 4.18, -12.34)


def foil(f, t):
    """An aerofoil's half thickness at f of the chord from its leading edge, as a share of the
    chord, for a section t thick (hull.js thick)."""
    return 5 * t * (0.2969 * math.sqrt(f) - 0.126 * f - 0.3516 * f * f + 0.2843 * f ** 3 - 0.1036 * f ** 4)


# ---------------------------------------------------------------------------------------------
# The pods. Each turns on its pivot: on end on the berth (intake up, nozzle down), level in
# flight. The .glb holds them ON END, as the owner sees them in the hangar; the page turns each
# node by (its angle - POD_UP) about x. Today's profiles are (radius, a) along the pod's own
# axis, a = 0 at the pivot, + toward the intake; pod_point() puts them in the ship on end.

POD = {'x': 8.65, 'y': 4.26, 'z': -0.6, 'r': 0.95}
POD_UP = -math.pi / 2
POD_LIP = [(0.79, 1.0), (0.81, 1.36), (0.9, 1.5), (0.98, 1.42), (0.97, 1.24)]
POD_BODY = [(0.97, 1.24), (0.97, 0.7), (0.95, -0.2), (0.92, -1.0), (0.84, -1.7), (0.72, -2.2), (0.66, -2.42)]
POD_NOZZLE = [(0.66, -2.42), (0.63, -2.58), (0.57, -2.7), (0.51, -2.62), (0.49, -2.42)]
POD_SPINNER = [(0.0, 1.76), (0.15, 1.7), (0.26, 1.54), (0.31, 1.3), (0.32, 1.08)]
POD_FAN = {'a': 1.12, 'root': 0.17, 'tip': 0.77, 'blades': 12}
POD_SCOOP = {'off': 0.93, 'wide': 1.3, 'mouth': 0.82, 'r': 0.37, 'tail': -0.62, 'slant': 0.6}  # the side intake: its axis 0.93 m ahead of the pod's (on end), 1.3 times wider than deep, its lip at a 0.82, faired down to a -0.62
POD_COLLAR = {'r': 0.52, 'x': (0.8, 1.02)}                  # the pivot collar on the inboard face, about the pivot's own axis (x), that far inboard of the pod's middle
POD_STENCIL = {'a': -1.15, 'r': 0.912, 'w': 0.6, 'h': 0.13}  # BEWARE OF BLAST on the outer face (the page's plate): keep it smooth
POD_NAV = {'a': 0.4, 'r': POD['r'] + 0.02}                  # the nav lamp on the outer face
TIP_FAIRING = {'x': BEAM['tip'] - 0.1, 'r': 0.26, 'z': (BEAM['z'][0] - 0.17, BEAM['z'][1] + 0.17)}  # the cap over the beam's tip, fixed to the beam


def pod_point(side, r, a, turn=0.0):
    """A point of a pod's profile in the ship, the pod on end: radius r from its axis at angle
    turn about it (0 the outer face, a quarter turn the forward face), a along it."""
    return (side * (POD['x'] + r * math.cos(turn)), POD['y'] + a, POD['z'] + r * math.sin(turn))


# ---------------------------------------------------------------------------------------------
# The gear: a nose leg under the flight deck and a main leg in each sponson, low. Each is twin
# wheels on an axle, carried on a trailing arm from the foot of an oleo that stands ahead of
# them; the leg's node is on the oleo's top, in its bay's mouth.

WHEEL = {'r': 0.33, 'half': 0.085, 'hub': 0.2, 'gap': 0.2}  # tyre radius, half width, the hub's radius, each wheel's middle from the leg's
OLEO_AHEAD = WHEEL['r'] + 0.07                              # the oleo stands this far ahead of the axle
GEAR = {                                                    # axle (x, z), the bay's mouth y over the leg, the point the leg folds into
    'gear_nose': {'axle': (0.0, 5.4), 'top': section_at(5.4)['keel'][0], 'into': (0.0, section_at(5.4)['keel'][0] + 0.12, 5.175)},
    'gear_port': {'axle': (2.1, -1.4), 'top': SPONSON_LOW, 'into': (2.1, SPONSON_LOW + 0.12, -1.625)},
    'gear_starboard': {'axle': (-2.1, -1.4), 'top': SPONSON_LOW, 'into': (-2.1, SPONSON_LOW + 0.12, -1.625)},
}
BAY = {'fore': 0.55, 'aft': 1.0, 'half': 0.3, 'deep': 0.35}  # each bay from its axle: ahead, aft, half width; how deep its pocket is cut
BAY_OPEN = 90.0 - math.degrees(0.14)                        # the bay doors hang this far open while the leg is out


def gear_top(name):
    """A leg's pivot: the top of its oleo in its bay's mouth."""
    x, z = GEAR[name]['axle']
    return (x, GEAR[name]['top'], z + OLEO_AHEAD)


def bay_box(name):
    """A bay's mouth: (x0, x1), (z0, z1), and its y at z0 and z1 (the nose bay follows the keel)."""
    x, z = GEAR[name]['axle']
    z0, z1 = z - BAY['aft'], z + BAY['fore']
    if name == 'gear_nose':
        return (x - BAY['half'], x + BAY['half']), (z0, z1), (section_at(z0)['keel'][0], section_at(z1)['keel'][0])
    return (x - BAY['half'], x + BAY['half']), (z0, z1), (SPONSON_LOW, SPONSON_LOW)


def bay_hinge(name, way):
    """A bay door's pivot: the middle of the bay's long edge on side way (1 toward +x)."""
    (x0, x1), (z0, z1), (y0, y1) = bay_box(name)
    return (x1 if way > 0 else x0, (y0 + y1) / 2 - 0.02, (z0 + z1) / 2)


# ---------------------------------------------------------------------------------------------
# Nodes: the fixed hull and everything the page moves or treats apart, each on its true pivot.
# The .glb is written at rest, which is the berth: pods on end, legs down and their bay doors
# hanging open, ramp and upper door shut, side doors shut.

NODES = [                                                   # (name, pivot, parent): parents first
    ('body', (0, 0, 0), None),
    ('through', (0, 0, 0), 'body'),                         # the flight deck seen through the glass: hidden while the owner is aboard
    ('door_crew', (-1.9, DOOR_MID, 0.95), 'body'),          # slides out (-x) then aft
    ('door_jump', (1.9, DOOR_MID, -4.15), 'body'),          # slides out (+x) then forward
    ('ramp', SILL, 'body'),                                 # turns about x on the sill
    ('ramp_toes', RAMP_LIP, 'ramp'),                        # the toe plates, on their pins at the lip
    ('upper_door', UPPER_HINGE, 'body'),                    # turns about x under the tail cone
    ('pod_port', (POD['x'], POD['y'], POD['z']), 'body'),   # turns about x
    ('fan_port', (POD['x'], POD['y'] + POD_FAN['a'], POD['z']), 'pod_port'),  # spins about the pod's axis (y, at rest)
    ('pod_starboard', (-POD['x'], POD['y'], POD['z']), 'body'),
    ('fan_starboard', (-POD['x'], POD['y'] + POD_FAN['a'], POD['z']), 'pod_starboard'),
    ('gear_nose', gear_top('gear_nose'), 'body'),
    ('gear_port', gear_top('gear_port'), 'body'),
    ('gear_starboard', gear_top('gear_starboard'), 'body'),
    ('bay_nose_a', bay_hinge('gear_nose', 1), 'body'),      # a: hinged on the bay's +x edge; b: on its -x edge
    ('bay_nose_b', bay_hinge('gear_nose', -1), 'body'),
    ('bay_port_a', bay_hinge('gear_port', 1), 'body'),
    ('bay_port_b', bay_hinge('gear_port', -1), 'body'),
    ('bay_starboard_a', bay_hinge('gear_starboard', 1), 'body'),
    ('bay_starboard_b', bay_hinge('gear_starboard', -1), 'body'),
]

_DOWN = math.degrees(RAMP_DOWN - RAMP_SHUT)                 # the ramp, shut to down: -48.7 degrees
_LIFT = math.degrees(UPPER_OPEN - UPPER_SHUT)               # the upper door, hanging to raised
_TOES = math.degrees(-RAMP_DOWN - math.pi / 2)              # the toe plates, standing on the lip to flat on the deck
_BAYS = {f'bay_{leg}_{k}': ('z', -way * BAY_OPEN) for leg in ('nose', 'port', 'starboard') for k, way in (('a', 1), ('b', -1))}
FAR = 0.045            # the far version (build.py --far): how many metres it may be off
EXACT = ('POSITION',)  # packed without rounding: the page picks a side's picture by where a corner stands, and some lie on the line between two

POSES = {                                                   # {pose: {node: (axis, degrees[, (dx, dy, dz) slide])}}, for the previews
    'gear-up': {'gear_nose': ('x', 90), 'gear_port': ('x', 90), 'gear_starboard': ('x', 90), **_BAYS},
    'ramp-open': {'ramp': ('x', _DOWN), 'ramp_toes': ('x', _TOES), 'upper_door': ('x', _LIFT)},
    'doors-open': {'door_crew': ('x', 0, (-DOOR_SLIDE[0], 0, -DOOR_SLIDE[1])), 'door_jump': ('x', 0, (DOOR_SLIDE[0], 0, DOOR_SLIDE[1]))},
    'flight': {'pod_port': ('x', 90), 'pod_starboard': ('x', 90), 'gear_nose': ('x', 90), 'gear_port': ('x', 90), 'gear_starboard': ('x', 90), **_BAYS},
}

VIEWS = {                                                   # {name: (camera, target, fov degrees)}, each matching a frame of the reference board
    'ref-04-side': ((38.0, 2.0, -1.0), (0.0, 3.2, -1.0), 40),      # frames/04: the port profile, nose left
    'ref-05-front34': ((14.0, 2.2, 17.0), (0.0, 2.8, 0.0), 48),    # frames/05, 06: port front three-quarter, on foot
    'ref-03-rear34': ((-13.0, 2.0, -21.0), (0.0, 3.0, -3.0), 48),  # frames/03: rear three-quarter, the tail and the ramp
    'ref-12-pod': ((12.0, 2.0, 5.2), (8.65, 4.0, -0.6), 50),       # frames/12: one pod on end, close, from ahead and outboard
    'ref-13-chin': ((2.8, 0.9, 9.8), (0.0, 1.1, 6.1), 50),         # frames/13, 14: the chin ball, the probe's base, the nose leg
    'ref-17-ramp': ((0.0, 1.8, -17.5), (0.0, 2.4, -6.0), 45),      # frames/17: from astern, for --pose ramp-open
}
