# The ship stores' face and its great door (world/deck.js buildStoresBlock and buildDoor draw
# them today): the fixed face of the stores block with its deep portal, chamfered jambs and
# heavy lintel, the buttresses at its corners, the coping up to the roof the tower stands on,
# and the door's two sliding leaves, framed and ribbed, with their seals, windows and rollers.
#
# Frame: the middle of the doorway's sill (the page's (0, 0, NEAR)), metres, +y up, +z back into
# the stores; the face is seen from the plaza looking toward +z, so its front faces -z. The
# doorway's clear opening is x -13..13, y 0..23 (DOOR). The block's outline is x -21..21 (DOOR.w
# + 16), up to y 43.5 (station.js ROOF) where the coping caps it. The leaves stand in the
# door's plane, z 0.5, as they stand shut (deck.js buildDoor), each 13.3 wide from the middle,
# and slide outward behind the face (z -0.25..0.95 is kept free for them from x 13 out to 21).
#
# For the page:
# - The chart's field (chart.js CHART, hung at (0, WALL.y + 1.5, -0.5)): the face behind it is
#   flat at z -0.35 over x -17.8..17.8, y 26.6..42.0, nothing stands in front of it there;
#   the chart's bezel (z -0.7..-0.3) sinks 5 cm into it.
# - The SHIP STORES sign: a flat field on the lintel's front, middle (0, 25.4, -2.2), 15.6 by 2.0,
#   facing -z. The page's sign must move from z -0.5 to z -2.25 (the lintel stands in front
#   of its old place).
# - The two amber beacons: their lenses' middles at (+-15.2, 24.6, -2.75); the page's glow for
#   each goes there (deck.js puts it at (+-15.2, 24.2, -0.4) today, which is now inside the lintel).
# - The status light bar over the door (material lamp): x -11..11, y 23.84..24.1, at z -2.5.
# - The lit trim along the coping's front (material trim) replaces deck.js's '#BFE0FF' line at
#   y 44.25; the page drops that line and the face boxes of buildStoresBlock (the block's sides,
#   roof and back wall stay the page's, as do the stores room behind the door).
# - The door: door_left and door_right are built where they stand shut, so the page puts each
#   node at the stores' frame and slides it along x by its open offset only (the leaf's own
#   shut offset, w / 4, is in the model): left by -k * (DOOR.w / 2 + 0.4), right by +k * that.
#   Open, a leaf reaches x 26.7, 5.7 m past the block's side (the page's own travel); the
#   wiring lane may want the travel cut to 8.0 so the leaves stay in the face's pocket.
# - The sill: a steel threshold 3 cm proud of the floor over x -13..13, z -2.2..1.0, and the
#   guide rail along z 0.5 over x -21..21.
import kit

DOORW = 13.0                    # half the clear opening
DOORH = 23.0                    # the opening's height
FRONT = -2.2                    # the portal's front: jambs and lintel
EDGE = 21.0                     # half the block's width
TOP = 43.3                      # where the face meets the coping
POCKET = (-0.25, 0.95)          # the leaves' slot behind the face
LEAF = (0.06, 13.3)             # a leaf's span out from the middle, shut


def slab(x0, x1, y0, y1, z0, z1, bevel=0.04):
    """A box between two corners."""
    return kit.box(x1 - x0, y1 - y0, z1 - z0, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), bevel)


def both(stand, node, material, make, smooth=35.0):
    """make(side) built for the right side (+1) and the left (-1)."""
    for side in (1, -1):
        stand.add(node, material, make(side), smooth)


def at(side, x0, x1):
    return (x0, x1) if side > 0 else (-x1, -x0)


def portal(stand):
    """The jambs with their chamfered inner corners, the lintel, hazard bands on the jambs."""
    def jamb(side):
        outline = [(13.0, -0.25), (15.8, -0.25), (15.8, FRONT), (13.75, FRONT), (13.0, -1.45)]
        if side < 0:
            outline = [(-x, z) for x, z in reversed(outline)]
        return kit.extrude(outline, DOORH + 0.1, bevel=0.05, plane='xz', at=(0, (DOORH + 0.1) / 2 - 0.05, 0))
    both(stand, 'stores', 'frame', jamb)
    lintel = [(-0.25, DOORH - 0.05), (-1.5, DOORH - 0.05), (FRONT, DOORH + 0.7), (FRONT, 26.5), (-0.25, 26.5)]
    stand.add('stores', 'frame', kit.extrude(lintel, 31.6, bevel=0.05, plane='zy'))
    for side in (1, -1):                                        # face plates down each jamb's front, a joint between
        for y0 in (0.0, 7.7, 15.4):
            x0, x1 = at(side, 13.85, 15.7)
            stand.add('stores', 'plate', slab(x0, x1, y0 + 0.15, y0 + 7.6, FRONT - 0.07, FRONT + 0.2, 0.04))
        for k in range(13):                                     # hazard bands on the jamb's inner face
            y = 0.1 + k * 1.75
            x0, x1 = at(side, 12.94, 13.06)
            stand.add('stores', 'yellow' if k % 2 == 0 else 'dark', slab(x0, x1, y, y + 1.7, -1.4, -0.35, 0.02))
        for k in range(13):                                     # hazard bands on the jamb's chamfer
            y = 0.1 + k * 1.75
            band = kit.box(1.0, 1.7, 0.08, (0, 0, 0), 0.0 if k % 2 else 0.015)
            kit.turn(band, 'y', 45)
            kit.move(band, 13.375 - 0.02, y + 0.85, -1.825 - 0.02)
            if side < 0:
                kit.mirror(band, 'x')
            stand.add('stores', 'yellow' if k % 2 == 0 else 'dark', band)
        x0, x1 = at(side, 13.0, 14.5)                           # a steel kick plate at the jamb's foot
        stand.add('stores', 'steel', slab(x0, x1, 0.0, 0.9, -1.75, -0.3, 0.03))
    for x in (-12.6, -9.0, 9.0, 12.6):                          # bolted flange plates at the lintel's ends
        stand.add('stores', 'plate', slab(x - 1.4, x + 1.4, 24.25, 26.25, FRONT - 0.08, FRONT + 0.2, 0.04))
        for bx in (x - 1.1, x + 1.1):
            for by in (24.5, 26.0):
                stand.add('stores', 'steel', kit.cylinder(0.06, 0.12, (bx, by, FRONT - 0.1), axis='z', segments=6, bevel=0.015))
    stand.add('stores', 'steel', slab(-15.8, 15.8, 26.35, 26.6, FRONT - 0.1, -0.3, 0.03))   # cap flashing on the lintel


def beacons(stand):
    """The amber beacons at the lintel's ends and the status light bar over the door."""
    for x in (-15.2, 15.2):
        stand.add('stores', 'dark', kit.cylinder(0.42, 0.4, (x, 24.6, FRONT - 0.15), axis='z', segments=16, bevel=0.04))
        stand.add('stores', 'steel', kit.cylinder(0.5, 0.08, (x, 24.6, FRONT - 0.33), axis='z', segments=16, bevel=0.02))
        lens = kit.ball(0.34, (x, 24.6, FRONT - 0.4), segments=16, rings=8, squash=(1, 1, 0.9))
        stand.add('stores', 'yellow', lens, 60)                 # amber glass, unlit: the page's glow flashes over it while the leaves move
        for gx in (-0.36, 0.0, 0.36):                           # the guard bars over the lens
            stand.add('stores', 'steel', kit.box(0.05, 0.86, 0.05, (x + gx, 24.6, FRONT - 0.74), 0.01))
    stand.add('stores', 'dark', slab(-11.3, 11.3, 23.75, 24.2, FRONT - 0.25, FRONT + 0.1, 0.05))
    for k in range(15):
        x = -10.5 + k * 1.5
        stand.add('stores', 'lamp' if k % 7 else 'trim', slab(x - 0.6, x + 0.6, 23.84, 24.1, FRONT - 0.3, FRONT - 0.15, 0.02))


def buttresses(stand):
    """The stepped buttresses at the block's corners, with vents, lit slits and plinths."""
    side_profile = [(-0.2, 0.0), (-3.2, 0.0), (-3.2, 9.5), (-2.4, 11.5), (-2.4, 28.5), (-1.5, 30.5), (-1.5, TOP + 0.1), (-0.2, TOP + 0.1)]
    for side in (1, -1):
        x0, x1 = at(side, 18.0, EDGE)
        mid = (x0 + x1) / 2
        stand.add('stores', 'frame', kit.extrude(side_profile, 3.0, bevel=0.08, plane='zy', at=(mid, 0, 0)))
        stand.add('stores', 'plate', slab(x0 - 0.15, x1 + 0.05, 0.0, 1.3, -3.55, -0.1, 0.08))           # plinth
        stand.add('stores', 'dark', slab(mid - 1.0, mid + 1.0, 3.0, 8.0, -3.25, -2.9, 0.03))           # vent
        for k in range(8):
            stand.add('stores', 'steel', kit.box(1.9, 0.12, 0.3, (mid, 3.3 + k * 0.62, -3.3), 0.02))
        stand.add('stores', 'steel', slab(mid - 1.15, mid + 1.15, 2.8, 2.95, -3.35, -3.0, 0.02))
        stand.add('stores', 'steel', slab(mid - 1.15, mid + 1.15, 8.05, 8.2, -3.35, -3.0, 0.02))
        stand.add('stores', 'trim', slab(mid - 0.12, mid + 0.12, 13.0, 27.0, -2.47, -2.3, 0.02))       # lit slit
        for y0, y1, z in ((11.9, 12.4, -2.4), (28.9, 29.4, -2.4), (31.0, 31.5, -1.5)):                 # flange bands at the steps
            stand.add('stores', 'steel', slab(x0 - 0.06, x1 + 0.06, y0, y1, z - 0.1, -0.15, 0.03))
        for y0 in (12.8, 20.1):                                 # face plates either side of the slit
            for px0, px1 in ((x0 + 0.15, mid - 0.3), (mid + 0.3, x1 - 0.15)):
                stand.add('stores', 'plate', slab(px0, px1, y0, y0 + 7.0, -2.48, -2.3, 0.04))
        for y0 in (31.9, 37.6):
            stand.add('stores', 'plate', slab(x0 + 0.15, x1 - 0.15, y0, y0 + 5.4, -1.58, -1.4, 0.04))
        # the outer side's plating and its trim line, where the buttress turns the corner
        ox = x1 if side > 0 else x0
        for y0 in (1.6, 12.6, 20.6, 31.4):
            stand.add('stores', 'plate', slab(ox - 0.05, ox + 0.05, y0, y0 + 7.6, -2.25 if y0 < 29 else -1.35, -0.4, 0.02))


def walls(stand):
    """The face's plating: the wall over the portal (the chart's field), the walls between jamb and
    buttress with the leaves' pocket behind, the header and its track, the coping."""
    stand.add('stores', 'plate', slab(-EDGE, EDGE, 26.0, TOP, -0.35, 1.2, 0.05))
    for side in (1, -1):
        x0, x1 = at(side, 15.75, 18.05)
        stand.add('stores', 'plate', slab(x0, x1, 0.0, 26.1, -0.9, POCKET[0], 0.05))
        for y0 in (0.1, 6.6, 13.1, 19.6):                       # panels with joints
            stand.add('stores', 'frame', slab(x0 + 0.08, x1 - 0.08, y0 + 0.06, y0 + 6.4, -0.98, -0.85, 0.03))
        x0, x1 = at(side, 13.2, EDGE)
        stand.add('stores', 'plate', slab(x0, x1, 0.0, 24.25, POCKET[1], 1.45, 0.04))      # the pocket's back
    stand.add('stores', 'plate', slab(-EDGE, EDGE, 24.2, 26.2, POCKET[1], 1.7, 0.05))      # the header over the door
    stand.add('stores', 'steel', slab(-EDGE, EDGE, 23.2, 23.48, 0.98, 1.3, 0.03))         # the head track
    for x in (-11.0, -5.5, 0.0, 5.5, 11.0):                     # straps hanging the track from the header
        stand.add('stores', 'frame', slab(x - 0.15, x + 0.15, 23.3, 24.4, 1.28, 1.42, 0.02))
    # the chart's field framed: the cornice over it
    stand.add('stores', 'frame', slab(-18.05, 18.05, 42.15, TOP + 0.1, -1.2, -0.2, 0.08))
    stand.add('stores', 'trim', slab(-17.6, 17.6, 42.05, 42.18, -1.0, -0.6, 0.02))
    # the coping where the face meets the roof, and its lit trim
    stand.add('stores', 'frame', slab(-EDGE - 0.35, EDGE + 0.35, TOP - 0.2, 44.75, -1.7, 1.6, 0.15))
    stand.add('stores', 'plate', slab(-EDGE - 0.2, EDGE + 0.2, 44.7, 45.0, -1.5, 1.4, 0.06))
    stand.add('stores', 'trim', slab(-EDGE - 0.3, EDGE + 0.3, 44.05, 44.3, -1.8, -1.6, 0.02))
    for k in range(15):                                         # brackets under the coping's lip
        x = -19.6 + k * 2.8
        if abs(x) < 18.0:
            stand.add('stores', 'frame', kit.extrude([(-0.2, TOP - 1.2), (-0.2, TOP - 0.15), (-1.55, TOP - 0.15)], 0.3, bevel=0.03, plane='zy', at=(x, 0, 0)))


def fittings(stand):
    """Pipes and ladders between jamb and buttress, the sill and its guide rail."""
    for side in (1, -1):
        px = side * 16.3
        stand.add('stores', 'steel', kit.cylinder(0.16, 25.0, (px, 12.7, -1.25), segments=12, bevel=0.02), 50)
        for y in range(2, 26, 4):                               # pipe flanges and wall brackets
            stand.add('stores', 'frame', kit.cylinder(0.24, 0.16, (px, y, -1.25), segments=12, bevel=0.03), 50)
            stand.add('stores', 'frame', slab(px - 0.08, px + 0.08, y - 0.4, y - 0.2, -1.25, -0.85, 0.02))
        stand.add('stores', 'frame', kit.cylinder(0.3, 0.5, (px, 0.25, -1.25), segments=12, bevel=0.04), 50)  # its foot
        lx = side * 17.25                                       # the ladder
        for sx in (-0.28, 0.28):
            stand.add('stores', 'steel', slab(lx + sx - 0.04, lx + sx + 0.04, 0.0, 25.9, -1.5, -1.36, 0.01))
        for k in range(1, 74):
            stand.add('stores', 'steel', kit.box(0.56, 0.04, 0.04, (lx, k * 0.35, -1.43), 0.0))
        for y in (1.0, 9.0, 17.0, 25.0):
            stand.add('stores', 'frame', slab(lx - 0.36, lx + 0.36, y, y + 0.12, -1.42, -0.85, 0.02))
    stand.add('stores', 'steel', slab(-DOORW, DOORW, -0.15, 0.03, FRONT, 1.0, 0.02))       # the threshold
    stand.add('stores', 'yellow', slab(-DOORW, DOORW, -0.1, 0.045, FRONT - 0.02, FRONT + 0.3, 0.015))
    stand.add('stores', 'dark', slab(-EDGE, EDGE, -0.12, 0.04, 0.38, 0.62, 0.0))           # the rail's slot
    stand.add('stores', 'steel', slab(-EDGE, EDGE, -0.1, 0.07, 0.46, 0.54, 0.01))           # the guide rail


def leaf(stand, node, side):
    """One leaf, shut: framed skin with stiffening ribs, panels, a hazard edge on the meeting stile,
    a rubber seal where they meet, inspection windows, and the rollers that hang it from the head
    track. Built for the right leaf and mirrored for the left."""
    a, b = LEAF
    parts = []

    def put(material, shape, smooth=35.0):
        parts.append((material, shape, smooth))

    put('plate', slab(a, b, 0.15, DOORH, 0.2, 0.8, 0.05))                       # the skin
    put('rubber', slab(0.005, 0.14, 0.15, DOORH - 0.05, 0.28, 0.72, 0.02))      # the meeting seal
    put('rubber', slab(a + 0.05, b - 0.05, 0.075, 0.2, 0.3, 0.7, 0.02))          # the sweep over the rail
    put('frame', slab(a + 0.8, b, DOORH - 0.6, DOORH, -0.3, 0.25, 0.06))       # head rail
    put('frame', slab(a + 0.8, b, 0.15, 0.85, -0.3, 0.25, 0.06))               # bottom rail
    put('frame', slab(b - 0.6, b, 0.85, DOORH - 0.6, -0.3, 0.25, 0.06))        # outer stile
    put('frame', slab(6.4, 6.9, 0.85, DOORH - 0.6, -0.22, 0.25, 0.05))          # middle stile
    ribs = [2.5 + 3.2 * k for k in range(7)]
    for y in ribs:                                                              # stiffening ribs: deep flange and web, read from the plaza
        put('frame', slab(a + 0.8, b - 0.6, y - 0.24, y + 0.24, -0.42, -0.1, 0.05))
        put('frame', slab(a + 0.8, b - 0.6, y - 0.08, y + 0.08, -0.12, 0.25, 0.0))
    rows = [0.85] + ribs + [DOORH - 0.6]
    for y0, y1 in zip(rows, rows[1:]):                                          # panels between, bolted, proud of the skin
        for x0, x1 in ((a + 0.95, 6.25), (7.05, b - 0.75)):
            put('plate', slab(x0, x1, y0 + 0.36, y1 - 0.36, -0.02, 0.22, 0.07))
    for k in range(13):                                                         # the hazard edge
        y = 0.15 + k * 1.75
        put('yellow' if k % 2 == 0 else 'dark', slab(a + 0.08, a + 0.8, y, min(y + 1.75, DOORH), -0.06, 0.24, 0.0))
    for wx, wy, hw, hh in ((3.6, 1.6, 0.62, 0.45), (9.8, 1.6, 0.62, 0.45),
                           (3.6, 10.5, 1.7, 0.95), (9.8, 10.5, 1.7, 0.95)):    # inspection windows: a low row, and a wide one across the middle
        put('steel', slab(wx - hw, wx + hw, wy - hh, wy + hh, -0.1, 0.13, 0.04))
        put('glass', slab(wx - hw + 0.14, wx + hw - 0.14, wy - hh + 0.14, wy + hh - 0.14, -0.12, 0.6, 0.02))
    put('trim', slab(a + 0.95, b - 0.75, 9.32, 9.42, -0.08, 0.1, 0.0))          # a lit line under the middle windows
    for x in (1.8, 6.65, 11.6):                                                 # rollers on the head track
        put('steel', slab(x - 0.35, x + 0.35, DOORH - 0.8, 23.9, 0.8, 0.98, 0.03))
        put('frame', kit.cylinder(0.28, 0.14, (x, 23.76, 1.14), axis='z', segments=12, bevel=0.03), 50)
        put('steel', kit.cylinder(0.08, 0.36, (x, 23.76, 1.0), axis='z', segments=6, bevel=0.015), 50)
    for material, shape, smooth in parts:
        if side < 0:
            kit.mirror(shape, 'x')
        stand.add(node, material, shape, smooth)


def build(stand):
    M = stand.measures
    assert abs(M.DOOR[0] / 2 - DOORW) < 1e-6 and abs(M.DOOR[1] - DOORH) < 1e-6
    portal(stand)
    beacons(stand)
    buttresses(stand)
    walls(stand)
    fittings(stand)
    leaf(stand, 'door_right', 1)
    leaf(stand, 'door_left', -1)
