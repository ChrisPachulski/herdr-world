# The police box's measures for its Blender hull (hull.glb): metres at the size it stands in the
# hangar, in the contract's frame (+y up, the deck at y = 0, the front doors toward +z, the box
# centred on x = 0 and z = 0). Taken from today's box (tardis/box.js and box.py beside this file), which
# are measured at the 2005 prop's size and stood at SIZE = 2 (tardis/plan.js): every number here
# is the prop's times S, so the new hull keeps today's bounds (3.0 m square, 5.836 m to the
# finial), its stance, its hinges and every face the page draws on. Left and right are as seen
# from outside facing the front: the left leaf (the telephone hatch and its plate) hinges at
# x = -HINGE_X, the right leaf (the lock and the handle) at x = +HINGE_X. Every part builds to
# these, so the parts meet.
import math

S = 2.0  # the box stands at twice the prop's size (SIZE in tardis/plan.js)


def s(*prop):
    """Prop-size measures (as box.py has them) in the hull's metres."""
    return prop[0] * S if len(prop) == 1 else tuple(v * S for v in prop)


# The plinth, in two steps (frames 02, 04, 11), and the sill the owner steps over.
HALF = s(0.75)          # half the lower step: the hull's half width and depth (sizes.json: 1.5)
PLINTH_Y1 = s(0.05)     # the top of the lower step
PLINTH2_HALF = s(0.72)  # half the upper step
SILL_Y = s(0.12)        # the top of the upper step: the floor of the doorway (THRESHOLD.ship y = 0.24)

# The corner posts (01, 03, 04): square, a raised strip down each outer face, a foot block.
POST_AT = s(0.6)                         # a post's middle, out from the box's middle along x and along z
POST_W = s(0.16)                         # a post, across; its outer faces stand at POST_AT + POST_W / 2 = 1.36
POST_Y = (s(0.05), s(2.35))              # a post, foot to head
POST_STRIP = (s(0.09), s(0.014))         # the raised strip on each outer face: wide, proud
POST_STRIP_Y = (s(0.09), s(2.27))        # the strip, foot to head
POST_FOOT = (s(0.18), s(0.13), s(0.17))  # the foot block: across, foot, head

# A face (all four alike; the front alone opens): the plane the leaves hang in, and a leaf.
FACE = s(0.6)                                                                             # the hinges' plane: z = FACE on the front, the same distance out on the other three
HINGE_X = s(0.52)                                                                         # a leaf's hinge, either side of a face's middle; the leaf reaches the middle
LEAF_Y = (s(0.1), s(2.03))                                                                # a leaf, foot to head
BOARD_Z = (s(-0.03), s(0.005))                                                            # the board behind the panels, back and front, from the hinges' plane
FRAME_Z = s(0.04)                                                                         # the front of the stiles and rails, out from the hinges' plane
STILE_HINGE = s(0.06)                                                                     # the hinge stile, across (0 to this from the hinge)
STILE_MEET = (s(0.475), s(0.52))                                                          # the meeting stile, from the hinge
RAILS = [s(0.1, 0.24), s(0.612, 0.672), s(1.043, 1.103), s(1.475, 1.535), s(1.97, 2.03)]  # the five rails, foot to head
PANEL_X = (s(0.06), s(0.475))                                                             # a sunk panel and the window's opening, across, from the hinge
PANEL_MID = s(0.2675)                                                                     # their middle, from the hinge
PANELS = [(RAILS[i][1], RAILS[i + 1][0]) for i in range(3)]                               # the three sunk panels, foot to head each
MOULD = (s(0.014), s(0.017))                                                              # the moulding round a sunk panel: wide, its front out from the hinges' plane
WINDOW_Y = (RAILS[3][1], RAILS[4][0])                                                     # the window's opening between the top rails
PANE = s(0.355, 0.43)                                                                     # the window the page draws: across, high (PANE in tardis/box.js)
PANE_AT = (PANEL_MID, (WINDOW_Y[0] + WINDOW_Y[1]) / 2, s(0.0066))                         # its middle: from the hinge, up, out from the hinges' plane
PANE_BARS = {'inset': 0.0334, 'bar': 0.0191, 'upright': 0.1104, 'cross': 0.0}             # the drawn window's dark frame and bars (drawWindow at 420 px a metre): frame width, bar width, the two uprights either side of the middle, the cross bar at the middle
WINDOW_SILL = (s(0.45), s(0.02), s(0.062))                                                # the sill under a window: across, high, its front out from the hinges' plane

# The front leaves' furniture (01, 07, 08, 12). x from the leaf's own hinge toward the middle.
HATCH_Y = (RAILS[2][1] + RAILS[3][0]) / 2    # the middle of the top panel: the telephone hatch on the left leaf
HATCH = (s(0.37), s(0.342))                  # the hatch's door: across, high, centred on PANEL_MID
HATCH_FACE = s(0.018)                        # its front, out from the hinges' plane: flat and clean, the page lays the plate on it
PLATE = (s(0.335), s(0.318), s(0.0185))      # the plate the page draws: across, high, out from the hinges' plane
HATCH_HINGES = (s(0.09), s(0.11))            # the hatch's two hinges: from the leaf's hinge, above and below HATCH_Y
HATCH_PULL = (s(0.448), s(0.03))             # the D pull on the hatch: from the leaf's hinge, its radius
MEET_STRIP = (s(0.516), s(0.008), s(0.042))  # the strip on the right leaf over the meeting stiles: from the hinge, wide, its front out
LOCK = (s(0.49), s(1.22), s(0.016))          # the Yale lock on the right leaf: from the hinge, up, radius
HANDLE = (s(0.49), s(1.06), s(0.02))         # the handle under it: from the hinge, up, the rose's radius
OPEN = 1.4                                   # how far each front leaf swings in, radians (OPEN in tardis/box.js)

# The sign box on every face (01, 05, 06), the lintel under it and the sill under the leaves.
SIGN_BOX = (s(1.04), s(2.03), s(2.30), s(0.6), s(0.7))  # across, foot, head, back, front (out from the box's middle)
SIGN = (s(0.96), s(0.14))                               # the lit strip the page draws: across, high
SIGN_AT = (s(2.19), s(0.7012))                          # its middle, up; its plane, out from the box's middle
SIGN_MOULD = (s(0.018), s(0.712))                       # the moulding round the strip: wide, its front out from the box's middle
LINTEL = (s(2.005), s(2.055), s(0.665))                 # the lintel between the posts under the sign box: foot, head, front
DOOR_SILL = (s(0.10), s(0.14), s(0.67))                 # the sill between the posts under the leaves: foot, head, front

# The cornice and the stepped roof (04, 05).
CORNICE = (s(0.73), s(2.30), s(2.40))                                    # half, foot, head
CORNICE_BAND = (s(0.735), s(2.30), s(2.32))                              # the band at its foot: half, foot, head
ROOF_STEPS = [(s(0.66), s(2.40), s(2.48)), (s(0.58), s(2.48), s(2.55))]  # the two steps: half, foot, head
ROOF_PYRAMID = (s(0.56), s(2.55), s(0.2), s(2.64))                       # the shallow pyramid: half at its foot, foot, half of its flat top, top

# The lamp (05): a square base, a dark ring, ribbed glass behind four bars, a cap and a finial.
LAMP_BASE = (s(0.11), s(2.64), s(2.675))               # half, foot, head
LAMP_RING = (s(0.1), s(0.092), s(2.675), s(2.705))     # radius at foot, at head, foot, head
LENS = s(2.788)                                        # the middle of the glass (LENS in tardis/box.js): the page hangs the halo here
LAMP_GLASS = (s(0.075), s(0.15))                       # the glass: radius, height
LAMP_BANDS = (s(0.084), s(0.012), s(2.711), s(2.865))  # the two bands: radius, height, the middle of each
LAMP_BARS = (s(0.08), s(0.013), s(0.15))               # the four bars, on the diagonals: out, across, high
LAMP_CAP = (s(0.096), s(0.052), s(2.871), s(2.901))    # the cap: radius at foot, at head, foot, head
TOP = s(2.918)                                         # the finial's tip: the top of the hull

# Kept empty for the page: with the doors open the owner looks and walks through the doorway
# into the room the page draws there (THRESHOLD in tardis/plan.js). No part puts anything here.
HOLLOW = {'x': s(0.56), 'z': (-s(0.56), s(0.56)), 'y': (SILL_Y, s(2.28))}  # |x| under x, z between, y between
DOORWAY = {'at': (0.0, SILL_Y, FACE), 'half': HINGE_X, 'high': 3.76}       # THRESHOLD.ship, half and high

PAINTS = {                                       # what the previews show; the page paints each by name, in today's worked paint
    'blue': ((0.03, 0.06, 0.12), 0.6, 0.0),      # posts, stiles, rails, plinth, sign boxes, cornice (#2E3F5A under the wear)
    'panel': ((0.02, 0.04, 0.08), 0.66, 0.0),    # the sunk panels and the boards, a step darker (#243347)
    'edge': ((0.07, 0.11, 0.2), 0.5, 0.0),       # the mouldings and strips, a step lighter (#475A78)
    'roof': ((0.2, 0.28, 0.4), 0.85, 0.0),       # the roof, a pale chalky blue-grey (#7E94AE)
    'seam': ((0.018, 0.036, 0.072), 0.7, 0.0),   # joints between boards and frames: 0.6 of blue, never black
    'black': ((0.005, 0.006, 0.008), 0.5, 0.0),  # the lamp's metal, the hatch's hinges, the meeting strip (#0B0D12)
    'brass': ((0.43, 0.25, 0.05), 0.32, 0.45),   # the lock and the handle (#B08A3E)
    'steel': ((0.37, 0.38, 0.35), 0.35, 0.55),   # the hatch's pull, screws, the plate's ground (#A4A6A0)
    'lit_window': ((0.8, 0.75, 0.9), 0.4, 0.0),  # the frosted panes: the page draws them (drawWindow)
    'lit_sign': ((0.96, 0.91, 0.72), 0.5, 0.0),  # the sign strips: the page draws them (drawSign)
    'lamp': ((0.9, 0.95, 1.0), 0.2, 0.0),        # the lamp's glass: the page's own ribbed, untoned glass
}

NODES = [                                     # (name, pivot, parent): parents first
    ('body', (0.0, 0.0, 0.0), None),          # everything fixed
    ('left', (-HINGE_X, 0.0, FACE), 'body'),  # the front's left leaf, on its hinge line (turns about y)
    ('right', (HINGE_X, 0.0, FACE), 'body'),  # the front's right leaf, the one with the lock
]

PARTS = ['frame', 'roof', 'leaves', 'fittings']                            # blender/frame.py, roof.py, leaves.py, fittings.py
SHARES = {'frame': 9500, 'roof': 7000, 'leaves': 14400, 'fittings': 4000}  # triangles each part may spend: 34900 of the 40000
BUDGET = 40000

POSES = {
    'doors-open': {'left': ('y', math.degrees(OPEN)), 'right': ('y', -math.degrees(OPEN))},  # both leaves swung in, as swing() turns them
    'door-right': {'right': ('y', -math.degrees(OPEN))},                                     # the right leaf alone, as frames 04 and 12 show it
}

VIEWS = {                                                       # {name: (camera, target, fov degrees)}, each matched to a frame of the board
    'ref02-front': ((0.0, 1.7, 11.5), (0.0, 2.9, 0.0), 32),     # 02 and 11: square on, full height
    'ref04-quarter': ((-5.6, 1.5, 9.2), (0.0, 2.95, 0.0), 34),  # 04: the front with the left side, from low
    'ref01-quarter': ((4.4, 1.7, 8.6), (0.0, 3.3, 0.0), 36),    # 01: the front with the right side, sign box and windows
    'ref05-roof': ((-3.0, 7.7, 3.0), (0.15, 5.1, -0.15), 50),   # 05: down on the roof and the lamp over one corner
    'ref08-door': ((0.5, 3.0, 3.7), (-0.3, 3.0, 1.2), 50),      # 08 and 07: the front close, the hatch, the windows
    'base': ((2.7, 0.55, 3.5), (0.6, 0.5, 1.2), 50),            # the plinth and the posts' feet from the deck
}
