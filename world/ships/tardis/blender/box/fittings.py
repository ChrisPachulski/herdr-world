# The police box's door furniture (part fittings of the Blender box's hull.glb), on the two front leaves.
# On node 'left': the telephone hatch, a small door standing proud in the leaf's top sunk panel,
# a flat field the page lays the plate on, framed by four mitred members with a countersunk
# screw at each corner, a dark gap line all round it, two cranked hinges with knuckles and pins
# on its left edge and a chromed D pull on two feet with rosettes on its right edge. On node
# 'right': the strip over the meeting stiles with a rounded front, the Yale rim lock (a turned
# brass cylinder with a rim, a face ring, a plug and a recessed key slot) and the door knob under
# it (a flat rose no wider than the knob, a neck and one round knob). On both leaves: three butt hinge knuckles at the
# hinge stile's outer front corner, painted over. Nothing on 'body'.
#
# Frame: ship metres, +y up, the deck at y = 0, the front toward +z, centred on x = z = 0. Each
# piece is built in its leaf's own frame (d from the leaf's hinge toward the middle, y up, o out
# from the hinges' plane z = M.FACE) and laid on the leaf by leaf(): left x = -M.HINGE_X + d,
# right x = M.HINGE_X - d, z = M.FACE + o. Everything stays within d 0 to 1.04 and o under 0.16,
# so it swings with its leaf without cutting the other leaf, the posts or the lintel.
#
# For the page:
# - The plate's field: the hatch's front face, flat and clean at o = M.HATCH_FACE = 0.036
#   (z = 1.236), facing +z, its middle at (x = -1.04 + M.PANEL_MID = -0.505, y = M.HATCH_Y =
#   2.578) on node 'left'; nothing stands in front of the plate's rectangle (M.PLATE, 0.67 by
#   0.636): the frame's inner edges stand 1 mm outside it. Lay the plate at o = 0.037.
# - The plate's own screws are the page's to draw; the four modelled screw heads are the frame's,
#   at its corners outside the plate.
# - The lock's face at (x = 1.04 - 0.98 = 0.06, y = 2.44, z = 1.2 + 0.0935), the knob's tip at
#   (0.06, 2.12, z = 1.2 + 0.154), both on node 'right', facing +z.
import math

import bmesh

import kit
import shipkit
import measures as M

TURNED = 28                                                 # sides of the lock and the knob: round at arm's length
SMALL = 16                                                  # sides of rosettes and screw heads
KNUCKLE = 12                                                # sides of a hinge knuckle
SINK = 0.003                                                # how far a fitting sinks into what it sits on

FRAME_O = M.FRAME_Z                                         # 0.08: the front of the stiles and rails
MOULD_O = M.MOULD[1]                                        # 0.034: the panel mouldings' front
FLOOR_O = 0.01                                              # the sunk panels' floor
FIELD_O = M.HATCH_FACE                                      # 0.036: the hatch's flat front, the plate's ground
HATCH_W, HATCH_H = M.HATCH                                  # 0.74 by 0.684
HATCH_D, HATCH_Y = M.PANEL_MID, M.HATCH_Y                   # its middle: d 0.535, y 2.578
FRAME_FRONT = FIELD_O + 0.010                               # the hatch frame's members stand 1 cm proud of the field
INNER_W = M.PLATE[0] / 2 + 0.001                            # the frame's inner edge: 1 mm outside the plate
INNER_H = M.PLATE[1] / 2 + 0.001


def leaf(bm, side):
    """A piece built in a leaf's frame (d along +x, o along +z) laid on that leaf in ship metres."""
    if side == 'right':
        kit.mirror(bm, 'x')
        return kit.move(bm, M.HINGE_X, 0.0, M.FACE)
    return kit.move(bm, -M.HINGE_X, 0.0, M.FACE)


def turned(profile, segments, at):
    """A lathe of (r, h) points turned about an axis pointing out of the leaf (+o), its h = 0 at at."""
    bm = shipkit.aim(kit.lathe(profile, segments), '+z')
    return kit.move(bm, *at)


def hatch():
    """The hatch: field slab, four mitred frame members, the gap line under its edge, four screws."""
    w, h = HATCH_W / 2, HATCH_H / 2
    field = kit.box(HATCH_W, HATCH_H, FIELD_O - FLOOR_O + SINK + 0.003, at=(HATCH_D, HATCH_Y, (FIELD_O + FLOOR_O - SINK - 0.003) / 2), bevel=0.003)
    depth = FRAME_FRONT - (FIELD_O - 0.006)
    mid_o = FRAME_FRONT - depth / 2
    members = []
    for outline in (
        [(-w, h), (-INNER_W, INNER_H), (INNER_W, INNER_H), (w, h)],          # top
        [(-w, -h), (w, -h), (INNER_W, -INNER_H), (-INNER_W, -INNER_H)],      # foot
        [(-w, -h), (-INNER_W, -INNER_H), (-INNER_W, INNER_H), (-w, h)],      # hinge side
        [(w, -h), (w, h), (INNER_W, INNER_H), (INNER_W, -INNER_H)],          # pull side
    ):
        members.append(kit.extrude(outline, depth, bevel=0.0025, plane='xy', at=(HATCH_D, HATCH_Y, mid_o)))
    frame = kit.join(*members)
    gw, gh, gap_top = w + 0.008, h + 0.006, FLOOR_O + 0.006          # the dark gap: 8 mm round the hatch, 6 mm over the floor
    gap_o = (gap_top + FLOOR_O - 0.006) / 2
    gap_d = gap_top - (FLOOR_O - 0.006)
    gap = kit.join(
        kit.box(gw * 2, 0.02, gap_d, at=(HATCH_D, HATCH_Y + gh - 0.01, gap_o), bevel=0.0),
        kit.box(gw * 2, 0.02, gap_d, at=(HATCH_D, HATCH_Y - gh + 0.01, gap_o), bevel=0.0),
        kit.box(0.02, gh * 2 - 0.04, gap_d, at=(HATCH_D - gw + 0.01, HATCH_Y, gap_o), bevel=0.0),
        kit.box(0.02, gh * 2 - 0.04, gap_d, at=(HATCH_D + gw - 0.01, HATCH_Y, gap_o), bevel=0.0),
    )
    screws = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            at = (HATCH_D + sx * (w + INNER_W) / 2, HATCH_Y + sy * (h + INNER_H) / 2, FRAME_FRONT)
            screws.append(turned([(0.0, -0.002), (0.0048, -0.002), (0.0048, 0.0004), (0.0032, 0.0011), (0.0, 0.0013)], 10, at))
    return field, frame, gap, kit.join(*screws)


def hatch_hinge(y):
    """A cranked hinge on the hatch's left edge: a knuckle with pin heads, a strap on the hatch's
    frame and a strap on the panel's moulding."""
    kd, ko = HATCH_D - HATCH_W / 2 - 0.002, 0.042                    # the knuckle's axis: on the hatch's edge
    knuckle = kit.lathe([(0.0, -0.042), (0.0042, -0.042), (0.0055, -0.0398), (0.0055, -0.0375), (0.0075, -0.0375),
                         (0.0075, 0.0375), (0.0055, 0.0375), (0.0055, 0.0398), (0.0042, 0.042), (0.0, 0.042)], KNUCKLE)
    kit.move(knuckle, kd, y, ko)
    on_hatch = kit.box(0.032, 0.064, 0.004, at=(kd + 0.017, y, FRAME_FRONT + 0.0015), bevel=0.0008)
    on_leaf = kit.box(0.026, 0.064, 0.004, at=(kd - 0.014, y, MOULD_O + 0.0005), bevel=0.0008)
    return kit.join(knuckle, on_hatch, on_leaf)


def hatch_pull():
    """The D pull: a chromed bar on two feet standing out of the hatch's frame, a rosette under each."""
    d, y, r = M.HATCH_PULL[0], HATCH_Y, M.HATCH_PULL[1]
    o0 = FRAME_FRONT - SINK
    bar = kit.tube([(d, y - r, o0), (d, y - r + 0.001, FRAME_FRONT + 0.02), (d, y - r + 0.014, FRAME_FRONT + 0.03),
                    (d, y + r - 0.014, FRAME_FRONT + 0.03), (d, y + r - 0.001, FRAME_FRONT + 0.02), (d, y + r, o0)],
                   0.0052, segments=10, steps=3)
    rose = [(0.0, -0.003), (0.0082, -0.003), (0.0082, 0.0012), (0.0062, 0.0036), (0.0, 0.0042)]
    roses = kit.join(*(turned(rose, SMALL, (d, y + s * r, FRAME_FRONT)) for s in (-1, 1)))
    return kit.join(bar, roses)


def meet_strip():
    """The strip over the meeting stiles, a rounded front, the leaf's whole height (right leaf)."""
    d0 = M.MEET_STRIP[0] - M.MEET_STRIP[1] / 2
    d1 = min(M.MEET_STRIP[0] + M.MEET_STRIP[1] / 2, 1.04) - 0.0005
    back, front = FRAME_O - SINK, M.MEET_STRIP[2]
    mid = (d0 + d1) / 2
    half = (d1 - d0) / 2
    outline = [(d0, back), (d1, back), (d1, front - half * 0.5)]
    for i in range(1, 6):
        a = math.pi * i / 6
        outline.append((mid + half * math.cos(a), front - half * 0.5 + half * 0.5 * math.sin(a)))
    outline.append((d0, front - half * 0.5))
    y0, y1 = 0.20, M.LEAF_Y[1]
    bm = kit.extrude(outline, y1 - y0, bevel=0.0, plane='xz', at=(0.0, (y0 + y1) / 2, 0.0))
    return bm


def lock():
    """The Yale rim cylinder: a rim on the stile, a chamfered collar, a face ring, the plug and its
    recessed key slot (the slot's floor in black)."""
    d, y, r = M.LOCK
    prof = [(0.0, -0.004), (r, -0.004), (r, 0.003), (r - 0.0018, 0.0058), (r - 0.0048, 0.0068), (r - 0.0058, 0.0098),
            (r - 0.0085, 0.0118), (0.0175, 0.0118), (0.0158, 0.0102), (0.0148, 0.0126), (0.0138, 0.0135), (0.0, 0.0135)]
    body = turned(prof, TURNED, (d, y, FRAME_O))
    cut = kit.box(0.0034, 0.0150, 0.012, at=(d, y + 0.0015, FRAME_O + 0.0135), bevel=0.0)
    body = kit.carve(body, cut)
    slot = kit.box(0.0046, 0.0162, 0.004, at=(d, y + 0.0015, FRAME_O + 0.0080), bevel=0.0)
    return body, slot


def knob():
    """The door knob under the lock: a flat rose 4 mm proud of the stile, a waisted neck, one round knob."""
    d, y, r = M.HANDLE
    rr = min(r, 0.028)                                                # the rose: a flat disc no wider than the knob
    prof = [(0.0, -0.004), (rr, -0.004), (rr, 0.0022), (rr - 0.0016, 0.0036), (rr - 0.0040, 0.0040), (0.0120, 0.0040),
            (0.0095, 0.0062), (0.0088, 0.0100), (0.0088, 0.0335), (0.0125, 0.0395), (0.0235, 0.0455), (0.0290, 0.0520),
            (0.0302, 0.0580), (0.0272, 0.0650), (0.0180, 0.0712), (0.0, 0.0738)]
    return turned(prof, TURNED, (d, y, FRAME_O))


def leaf_hinges():
    """Three butt hinge knuckles at the hinge stile's outer front corner, pins capped, painted over."""
    out = []
    for y in (0.75, 2.15, 3.55):
        k = kit.lathe([(0.0, -0.058), (0.006, -0.058), (0.0085, -0.0545), (0.01, -0.05),
                       (0.01, 0.05), (0.0085, 0.0545), (0.006, 0.058), (0.0, 0.058)], KNUCKLE)
        out.append(kit.move(k, 0.012, y, FRAME_O))
    return kit.join(*out)


def build(stand):
    field, frame, gap, screws = hatch()
    stand.add('left', 'blue', leaf(field, 'left'))
    stand.add('left', 'blue', leaf(frame, 'left'))
    stand.add('left', 'seam', leaf(gap, 'left'))
    stand.add('left', 'steel', leaf(screws, 'left'))
    hinges = kit.join(*(hatch_hinge(HATCH_Y + s * M.HATCH_HINGES[1]) for s in (-1, 1)))
    stand.add('left', 'black', leaf(hinges, 'left'))
    stand.add('left', 'steel', leaf(hatch_pull(), 'left'))
    stand.add('left', 'blue', leaf(leaf_hinges(), 'left'))

    stand.add('right', 'black', leaf(meet_strip(), 'right'))
    body, slot = lock()
    stand.add('right', 'brass', leaf(body, 'right'))
    stand.add('right', 'black', leaf(slot, 'right'))
    stand.add('right', 'brass', leaf(knob(), 'right'))
    stand.add('right', 'blue', leaf(leaf_hinges(), 'right'))
