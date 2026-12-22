# The TIE Fighter's hull as Blender builds it: the frame, the measures every part shares, the
# nodes the page moves, the paints, the parts and the views. Modelled on the TIE fighter (Star
# Wars). Every number is the one the code-built hull stands on today (plan.js, hull.js and
# gantry.js beside this folder), so the new hull keeps its bounds, its stance in the cradles and
# every point the page relies on. Each part (ball.py, pylons.py, wings.py, gantry.py, arm.py)
# builds to these and none changes them.
#
# Frame (world/ships/contract.md): metres, +z the nose, +y up, the deck at y = 0, the ship centred
# on x = 0, +x the ship's own left (port). The gantry stands on the starboard quarter (-x, -z).
# Bounds, which world/ships/sizes.json holds and must keep: x -8.89 to 8.89 (the stair's foot and
# its newels), y 0 to 8.92 (the wings' top edges), z -5.70 (the platform's after parapet) to 3.60
# (the wings' forward points). The flying hull alone: x -3.41 to 3.41, y 0.12 to 8.92, z -3.60 to 3.60.
#
# At rest (as the .glb is written, and as the shade is baked) the ship is docked and shut: the lid
# down, the boarding arm drawn back into its housing, the seal up, the door closed.
import math

BUDGET = 40000                                                                         # triangles, all parts together
SHARES = {'ball': 10500, 'pylons': 4500, 'wings': 12500, 'gantry': 8000, 'arm': 4500}  # each part's share of BUDGET

# The ball (ball.py)
CY = 4.52                                                                                                                                                       # height of the ball's centre and of both wing hubs
R = 1.27                                                                                                                                                        # the ball's outer radius
RI = 1.20                                                                                                                                                       # the cockpit lining's radius (built by the page): nothing of the hull comes inside 1.215
SHELL_IN = 1.215                                                                                                                                                # the inner face of the ball's shell, where a hole shows its thickness
WINDOW_R = 0.85                                                                                                                                                 # the round forward viewport's opening on the ball
WINDOW_Z = math.sqrt(R * R - WINDOW_R ** 2)                                                                                                                     # z of the opening's plane, 0.944
WINDOW_COLLAR = 0.97                                                                                                                                            # the raised collar's outer radius
WINDOW_PROUD = 0.045                                                                                                                                            # how far the collar's face stands ahead of the opening's plane
OCTAGON = 0.46                                                                                                                                                  # the central pane's circumradius
OCTAGON_TURN = math.pi / 8                                                                                                                                      # a flat side of the octagon on top
STRUT = 0.05                                                                                                                                                    # a strut's and an octagon bar's width
MUZZLE_A, MUZZLE_B = 0.92, 0.45                                                                                                                                 # a muzzle's polar angle from the nose, and its bearing either side of straight down
MUZZLES = [(side * R * math.sin(MUZZLE_A) * math.sin(MUZZLE_B), CY - R * math.sin(MUZZLE_A) * math.cos(MUZZLE_B), R * math.cos(MUZZLE_A)) for side in (-1, 1)]  # the page's bolts leave from these: (+-0.44, 3.61, 0.77)
MUZZLE_R, MUZZLE_COLLAR = 0.05, 0.085                                                                                                                           # a muzzle's bore and the collar round it
CROWN_SLOTS = 12                                                                                                                                                # dark slots in a ring round the hatch
CROWN_FROM, CROWN_TO = 0.56, 0.74                                                                                                                               # the ring's top and foot, radians down from straight up
CROWN_SLOT_W = 0.06                                                                                                                                             # a slot's width
RIBS = {'a': 2.05, 'b': 0.95, 'w': 0.34, 'h': 0.24, 'count': 5}                                                                                                 # the rib panel on each upper after flank: polar angle from the nose, bearing from straight up, size
STERN_BOSS = 0.51                                                                                                                                               # the after face's raised round boss, its radius
STERN_RISE = 0.08                                                                                                                                               # how far it stands off the ball: its face at z = -(R + STERN_RISE)
STERN_BORE = 0.23                                                                                                                                               # the six-sided dark opening's corner radius; open 0.25 m deep
STERN_LAMPS = [(side * 0.42, CY - 0.72, -math.sqrt(R * R - 0.42 ** 2 - 0.72 ** 2)) for side in (-1, 1)]                                                         # the two red lamps; the page's glow sprites sit on these
STERN_LAMP_R = 0.035                                                                                                                                            # a lamp's radius
FUEL_CAP = {'y': CY - R, 'r': 0.37}                                                                                                                             # the round cap under the ball, on its lowest point

# The top hatch (ball.py): the way aboard. The page climbs the owner down through this hole.
HATCH_HOLE = 0.45                    # the hole's radius: open right through the shell, nothing may cross it
HATCH_LID = 0.48                     # the lid's radius, its middle on the ball's axis
HATCH_HINGE = 0.48                   # z of the hinge line, along the lid's forward edge
LIP = CY + math.sqrt(R * R - 0.25)   # y of the rim the lid shuts on, 5.687: the hinge's height
HATCH_COAMING = 0.51                 # the rim's outer radius: above y = 5.52 nothing of the ball is wider, so the seal drops round it
LID_PIVOT = (0.0, LIP, HATCH_HINGE)  # the lid turns about x here, up and forward
LID_FAR, LID_DOME = 0.08, 0.14       # the most the lid stands over LIP at its after edge, and at its dome 0.30 m in from that edge

# The pylons (pylons.py), mirrored in x. Sizes are [tall (y), deep (z)] about the hub axis y = CY, z = 0.
PYLON_FROM = 0.90                                      # x where a pylon's root starts, inside the ball's skin all round
PYLON_ROOT = (1.50, 0.80)                              # its section where it leaves the ball
PYLON_NECK = (0.34, 0.32)                              # the exposed neck, x 2.34 to 2.71: under 0.30 above the axis at x = 2.51 (a test looks there)
PYLON_BLOCK = {'x': 1.58, 'size': (0.52, 0.12, 0.56)}  # the stepped plates near the ball: (x, y, z)
CUFF_X = (2.71, 2.91)                                  # the round cuff's flat run
CUFF_R = 0.325                                         # its radius: over 0.30 above the axis at x = 2.80 (the same test)
SHOE = {'x': 3.09, 'size': (0.24, 0.76, 0.70)}         # the blocky fitting on the wing's inner hub: (x, y, z)
SIDE_CLEAR = {'x': 0.90, 'y': 0.80, 'z': 0.45}         # the ball's flanks past x, within y of CY and z of 0, belong to the pylon's root: ball.py puts nothing there

# The wings (wings.py), mirrored in x; each stands in the plane x = +-WX.
WX = 3.25                                                                      # a wing's middle plane
HZ = 3.60                                                                      # half its run nose to tail, at the two side points
RV = 4.40                                                                      # hub to the flat top or bottom edge
TOP = 2.40                                                                     # half the top and bottom edges' run
HEX = [(-TOP, RV), (TOP, RV), (HZ, 0.0), (TOP, -RV), (-TOP, -RV), (-HZ, 0.0)]  # the outline as (z, y) about the hub; six spars run from the hub to these corners
PANEL = 0.10                                                                   # the solar slab's thickness
RIM_W, RIM_HALF = 0.18, 0.085                                                  # the rim's width in the wing's plane (its outer edge is HEX), and its half depth across
SPAR_W, SPAR_HALF = 0.29, 0.11                                                 # a spar's width, and how far its crown stands off the middle plane
HUB = 0.90                                                                     # the six-sided hub boss's corner radius, corners on the spars' lines
HUB_OUT = 0.16                                                                 # the most anything stands outside a wing's middle plane: x = +-3.41, the ship's width
HUB_IN = 0.235                                                                 # the most the inner hub stands toward the ball: its seat for the shoe is flat at x = +-(WX - HUB_IN)
SEAT_X = WX - HUB_IN                                                           # 3.015: pylons.py runs its shoe 4 cm past this into the hub; wings.py keeps a flat seat 0.45 m in radius here
REST_Y = CY - RV                                                               # 0.12: the wings' flat bottom edges, which stand on the cradles

# The berth (gantry.py): ground equipment, left behind when the ship flies.
CRADLE = {'high': REST_Y, 'wide': 0.42, 'long': 2 * TOP + 0.4}                                 # a rail under each wing's bottom edge, its top at REST_Y, middle at x = +-WX, z = 0
DECK = LIP + 0.06                                                                              # 5.747: the platform, the housing's floor and the arm's floor
STAIR = {'z0': -5.45, 'z1': -4.45, 'foot': -8.85, 'head': -0.85, 'risers': 28, 'skirt': 0.55}  # treads between two stringers, climbing toward +x; the page walks it
STAIR_RISE = DECK / STAIR['risers']                                                            # 0.205: tread i's top is at i * STAIR_RISE
STAIR_TREAD = (STAIR['head'] - STAIR['foot']) / STAIR['risers']                                # 0.286: tread i runs from foot + i * tread
STRINGER = 1.0                                                                                 # the stringers start this far up the stair; the first treads are bare
PLATFORM = {'x': 0.85, 'z0': -5.65, 'z1': -4.00}                                               # half width and run; top at DECK, 0.14 thick
PARAPET = 1.0                                                                                  # parapets on the after edge, the port edge and the starboard edge either side of the stair's head
PIERS = [{'at': (side * 0.71, -4.825), 'half': (0.09, 0.775)} for side in (-1, 1)]             # the two panelled piers under the platform: (x, z) and half sizes; open between them
BRACES = {'x': 0.55, 'foot': (DECK - 2.2, -4.00), 'head': -2.0}                                # from the piers' forward ends (y, z) up under the housing at z = head
HOUSING = {'z0': -4.00, 'z1': -1.70, 'outer': (1.4, 2.5), 'inner': (1.1, 2.2)}                 # the fixed tube: (wide, tall), inner floor at DECK, open at z1 for the arm
DOOR = {'z': -4.00, 'wide': 1.0, 'high': 2.05, 'travel': -2.1, 'slot': 0.10}                   # the leaf in the housing's after end; slides down into the sill box
SILL = {'size': (1.3, 2.2, 0.22), 'at': (0.0, DECK - 1.18, -3.95)}                             # the box under the platform's forward edge that the door drops into
RED_LAMPS = [(-0.85, DECK + 1.08, -5.65), (0.85, DECK + 1.08, -5.65)]                          # a red lamp on each after corner of the parapet; the page's glows sit here

# The boarding arm (arm.py): telescopes out of the housing over the ball. Built drawn back.
ARM_BACK = 2.25                                                                             # how far it runs out toward +z to stand over the hatch
ARM_OUT = (-1.60, 0.70)                                                                     # its after and forward ends when run out
ARM_REST = (ARM_OUT[0] - ARM_BACK, ARM_OUT[1] - ARM_BACK)                                   # and at rest, as built: -3.85 to -1.55
ARM = {'outer': (1.08, 2.18), 'inner': (1.0, 2.1), 'base': DECK - 0.06, 'head': 0.46}       # (wide, tall), its floor's underside, the radius its roof rounds into the closed front with
ARM_HOLE = {'r': 0.5, 'z': -ARM_BACK}                                                       # the hole in its floor, over the hatch when run out; at rest its middle is here
ARM_SLIT = {'y': DECK + 1.55, 'high': 0.16, 'z0': -1.30 - ARM_BACK, 'z1': 0.30 - ARM_BACK}  # the dark glass slit along each side, at rest
SEAL = {'r': (0.53, 0.63), 'y0': DECK - 0.14, 'drop': -0.08, 'z': -ARM_BACK}                # the ring under the hole: radii, its foot at rest, how far it lowers round the coaming


def lean():
    """How far the lid swings open, radians: as far as keeps it off the arm's front wall."""
    corners = [(LID_FAR, -HATCH_HINGE - HATCH_LID), (LID_DOME, -HATCH_HINGE - 0.30)]
    room = ARM_OUT[1] - 0.05 - HATCH_HINGE
    turn = 1.75
    while turn > math.pi / 2 and max(up * math.sin(turn) + along * math.cos(turn) for up, along in corners) > room:
        turn -= 0.005
    return turn


LEAN = lean()  # about 1.61 (92 degrees); gantry.js works the same turn out

PAINTS = {                                             # name: ((r, g, b), roughness, metalness)
    'hull': ((0.70, 0.73, 0.77), 0.50, 0.05),          # the pale blue-grey painted alloy: ball, pylons, wing frames
    'plate': ((0.56, 0.60, 0.66), 0.56, 0.05),         # the second tone: odd plates, stepped blocks, hub layers
    'seam': ((0.15, 0.18, 0.22), 0.70, 0.10),          # what shows in the gaps between plates and down the spars' channels
    'metal': ((0.52, 0.55, 0.60), 0.38, 1.0),          # bare metal: fasteners, the cuffs' bands, hinges, pipes
    'gunmetal': ((0.10, 0.13, 0.17), 0.45, 0.60),      # the viewport's frame and struts, the muzzles
    'solar': ((0.018, 0.022, 0.040), 0.34, 0.30),      # the solar panels: near black with a blue cast
    'solar_rib': ((0.060, 0.070, 0.100), 0.28, 0.50),  # the fine ribs across them that catch the light
    'glass': ((0.010, 0.015, 0.025), 0.05, 0.0),       # the viewport's panes and the arm's slits: black, glossy
    'dark': ((0.015, 0.017, 0.020), 0.85, 0.0),        # slots, bores, wells, the backs of vents
    'lamp_stern': ((1.0, 0.16, 0.10), 0.30, 0.0),      # the two red lamps aft; the page dims and brightens this one material
    'steel': ((0.19, 0.22, 0.25), 0.60, 0.40),         # the gantry's structure: stringers, frames, piers' edges, the cradles' rails
    'deckplate': ((0.13, 0.15, 0.17), 0.75, 0.30),     # treads and the platform's floor
    'tube': ((0.30, 0.33, 0.37), 0.60, 0.20),          # the gantry's grey panels: housing, arm, parapets
    'rubber': ((0.020, 0.020, 0.022), 0.90, 0.0),      # the cradles' pads, the seal's lip
    'warn': ((0.85, 0.60, 0.05), 0.60, 0.0),           # yellow warning edges
    'bright': ((0.85, 0.86, 0.88), 0.15, 1.0),         # polished rams and slides
    'lit_strip': ((0.95, 0.95, 0.97), 0.30, 0.0),      # the gantry's white light strips and bars
    'lamp_red': ((1.0, 0.12, 0.08), 0.30, 0.0),        # its red corner lamps
}

NODES = [                           # (name, pivot, parent): parents first
    ('body', (0, 0, 0), None),      # the flying hull: ball, pylons, wings
    ('lid', LID_PIVOT, 'body'),     # the top hatch's lid; turns about x on its forward hinge
    ('gantry', (0, 0, 0), None),    # ground: stair, platform, piers, braces, sill, housing
    ('cradles', (0, 0, 0), None),   # ground: the two rails the wings stand in
    ('door', (0, 0, 0), 'gantry'),  # slides along y by DOOR['travel']
    ('arm', (0, 0, 0), 'gantry'),   # slides along z by ARM_BACK
    ('seal', (0, 0, 0), 'arm'),     # slides along y by SEAL['drop']
]

PARTS = ['ball', 'pylons', 'wings', 'gantry', 'arm']  # blender/<part>.py, each with build(stand)

FAR = 0.06  # the far version (build.py --far): how many metres it may be off

POSES = {                                            # {pose: {node: (axis, degrees[, (dx, dy, dz) slide])}}
    'arm-out': {'arm': ('z', 0, (0, 0, ARM_BACK))},  # the arm over the hatch, all else shut
    'boarding': {                                    # the way in open: arm out, seal down, door down, lid up
        'arm': ('z', 0, (0, 0, ARM_BACK)),
        'seal': ('y', 0, (0, SEAL['drop'], 0)),
        'door': ('y', 0, (0, DOOR['travel'], 0)),
        'lid': ('x', math.degrees(LEAN)),
    },
}

VIEWS = {                                                          # {name: (camera, target, fov degrees)}, matched to the reference frames named
    'ref02-front': ((0.0, CY, 30.0), (0.0, CY, 0.0), 22),          # 02: head-on, level with the hubs, the H silhouette
    'ref07-below': ((5.5, 1.2, 9.0), (0.0, CY, 0.0), 42),          # 07: from ahead and below, the pylons and cuffs
    'ref11-wing': ((15.0, 5.4, 6.0), (2.2, CY, 0.0), 40),          # 11: a wing's outer face from the side, the far wing beyond
    'ref09-hub': ((7.2, 5.0, 2.4), (WX, CY, 0.0), 42),             # 09: close on the hub boss and the spars' roots
    'ref14-rear': ((-2.3, 6.4, -3.5), (0.0, CY + 0.1, -0.2), 55),  # 14: the ball from the rear quarter above: boss, slots, ribs, lamps
    'porch': ((-5.3, 2.3, -8.0), (0.0, 4.4, 0.0), 62),             # where boarding stands the owner: gantry, stair, the ball between its wings
}

SHADE = {'reach': 0.6}  # the gantry stands 0.3 m off the ball's after face; a short reach keeps its shade off the hull
