# The bay's storage: the pallet rack against the back wall (node 'rack') and the loose stock the page
# puts on its shelves: six crates ('crate_a' to 'crate_f') and two open parts bins ('bin_a', 'bin_b').
#
# Frame: the bay's prop frame (measures.py): metres, y up from the floor, +x along the gallery, +z
# toward the back wall, the front (the side the owner walks past) toward -z. The rack stands about
# the middle of its footprint, RACK = 3.2 wide, 0.7 deep, 3.4 high; each crate and bin is built about
# its own origin: the middle of its footprint, standing on y = 0, front toward -z.
#
# The rack: two end frames of blue channel uprights (open toward the frame's middle, a row of
# punched slots up each front face) on bolted base plates, with horizontal and diagonal bracing
# bolted into the channels; at each shelf a yellow step beam front and back, welded end plates
# hooked onto the uprights with steel safety clips; three plated deck panels sitting in the beams'
# steps; label holders on the front beams; a load notice on the left end frame; a top tie with an
# accent strip, and the case of the page's sign on two posts over it.
#
# For the page:
#   - the sign: a flat place 2.24 x 0.24 centred on (0, 3.57, -0.33), facing -z; the sign's case
#     stands behind it (its front face at z = -0.325, 2.30 x 0.30), nothing in front of it.
#   - shelf tops (deck panels' tops, where stock stands) at SHELVES = 0.175, 1.025, 1.875, 2.725,
#     clear from x = -1.51 to 1.51 and z = -0.31 to 0.31; the beams' lips are flush with them.
#   - label holders: 'label' plates 0.14 x 0.05 on the front beams, front face at z = -0.348,
#     centred at y = shelf - 0.06 and x = -1.25, -0.70, -0.15, 0.40, 0.95 (the page may draw on them).
#   - the load notice: a 'label' plate 0.26 (z) x 0.18 (y) on the left end frame, centred on
#     (-1.588, 1.45, 0), facing -x.
#   - crates (front toward -z, standing on y = 0): a flat place for the stencilled number in the
#     middle of each front, 60% of the width by 45% of the height, centred on (0, h / 2, zf):
#       crate_a 0.40 x 0.26 moulded transit case, 'crate_grey', zf = -0.280
#       crate_b 0.55 x 0.34 ribbed metal ammunition-style box, 'crate_green', zf = -0.270
#       crate_c 0.70 x 0.42 framed wooden crate on skids, 'crate_tan', zf = -0.265 (sunk 15 mm in its frame)
#       crate_d 0.80 x 0.60 stacking tote with a lid, 'crate_blue', zf = -0.265
#       crate_e 0.36 x 0.50 tall moulded transit case, 'crate_green', zf = -0.280
#       crate_f 0.62 x 0.24 low ribbed metal box, 'crate_grey', zf = -0.270
#     All are 0.56 deep (0.52 to 0.56 with their ribs and lids); handles stand up to 0.035 over h
#     on the transit cases (a, e) only.
#   - bins: bin_a 0.40 and bin_b 0.60 wide, 0.30 high, 0.52 deep, in 'crate_blue'; a 'label' plate
#     0.4 w x 0.05 on the front lip, front face at z = -0.2635, centred at y = 0.08. The rods in them
#     stand up to y = 0.33.
import math

import kit

D = 0.56                                                    # every crate's depth, front to back
STOCK = {                                                   # name: (width, height)
    'crate_a': (0.40, 0.26), 'crate_b': (0.55, 0.34), 'crate_c': (0.70, 0.42),
    'crate_d': (0.80, 0.60), 'crate_e': (0.36, 0.50), 'crate_f': (0.62, 0.24),
}
BIN_H, BIN_D = 0.30, 0.52


def rod(r, h, at=(0, 0, 0), axis='y', segments=6):
    """A cheap solid cylinder: no chamfer, few sides (rods, bolts, fittings)."""
    bm = kit.lathe([(0, -h / 2), (r, -h / 2), (r, h / 2), (0, h / 2)], segments)
    if axis == 'x':
        kit.turn(bm, 'z', -90)
    elif axis == 'z':
        kit.turn(bm, 'x', 90)
    return kit.move(bm, *at)


def strut(y0, z0, y1, z1, x, w=0.035, t=0.03, bevel=0.004):
    """A brace in an end frame (the plane x), from (y0, z0) to (y1, z1)."""
    length = math.hypot(y1 - y0, z1 - z0)
    bm = kit.box(w, length, t, bevel=bevel)
    kit.turn(bm, 'x', math.degrees(math.atan2(z1 - z0, y1 - y0)))
    return kit.move(bm, x, (y0 + y1) / 2, (z0 + z1) / 2)


# ---------------------------------------------------------------------------------------------
# The rack.

def rack(stand, M):
    w, d, h = M.RACK
    xu = w / 2 - 0.04                                       # the uprights' middles, 0.08 x 0.07
    zu = d / 2 - 0.035
    t = 0.006                                               # the channel's wall
    for sx in (-1, 1):
        for sz in (-1, 1):
            # The upright: a lipped channel, its web outward (front or back), open toward the frame's middle.
            c = [(-0.04, -0.035), (0.04, -0.035), (0.04, 0.035), (0.022, 0.035), (0.022, 0.035 - t), (0.04 - t, 0.035 - t),
                 (0.04 - t, -0.035 + t), (-0.04 + t, -0.035 + t), (-0.04 + t, 0.035 - t), (-0.022, 0.035 - t), (-0.022, 0.035), (-0.04, 0.035)]
            up = kit.extrude([(x, z * -sz) for x, z in c], h, bevel=0, plane='xz')
            stand.add('rack', 'blue', kit.move(up, sx * xu, h / 2, sz * zu))
            # Its base plate, bolted down by two anchors, sunk 2 mm into the floor.
            stand.add('rack', 'frame', kit.box(0.11, 0.012, 0.15, at=(sx * (w / 2 - 0.055), 0.004, sz * (d / 2 - 0.075)), bevel=0.003))
            for bx, bz in ((w / 2 - 0.095, d / 2 - 0.02), (w / 2 - 0.04, d / 2 - 0.12)):
                stand.add('rack', 'steel', rod(0.009, 0.02, at=(sx * bx, 0.014, sz * bz)))
            # The punched slots up the front face, one every 0.1 m.
            if sz < 0:
                for k in range(31):
                    y = 0.3 + k * 0.1
                    stand.add('rack', 'dark', kit.box(0.014, 0.045, 0.006, at=(sx * xu, y, -d / 2 + 0.002), bevel=0))
        # The end frame's bracing: a horizontal at foot and head, diagonals zig-zag between.
        x = sx * xu
        zi = zu - 0.025                                     # sunk into the channels
        heights = [0.12 + k * (3.18 / 4) for k in range(5)]
        stand.add('rack', 'blue', strut(heights[0], -zi, heights[0], zi, x))
        stand.add('rack', 'blue', strut(heights[-1], -zi, heights[-1], zi, x))
        for k in range(4):
            za, zb = (-zi, zi) if k % 2 == 0 else (zi, -zi)
            stand.add('rack', 'blue', strut(heights[k] + 0.02, za, heights[k + 1] - 0.02, zb, x))
        for k, y in enumerate(heights):                     # the bolts through channel and brace, on the outer face
            for sz in (-1, 1):
                stand.add('rack', 'steel', rod(0.008, 0.012, at=(sx * (w / 2 + 0.002), y, sz * zu), axis='x'))
    # The beams at each shelf: step beams, the deck sitting in the step, the lip flush with the deck.
    span = 2 * (xu - 0.04) + 0.01                           # between the uprights' inner faces, sunk 5 mm into each
    for Y in M.SHELVES:
        for sz in (-1, 1):
            outline = [(-0.345, Y - 0.13), (-0.295, Y - 0.13), (-0.295, Y - 0.027), (-0.32, Y - 0.027), (-0.32, Y), (-0.345, Y)]
            beam = kit.extrude([(z * -sz, y) for z, y in outline], span, bevel=0.004, plane='zy')
            stand.add('rack', 'yellow', beam)
            for sx in (-1, 1):                              # the end plates hooked on the upright, and the safety clip
                stand.add('rack', 'yellow', kit.box(0.009, 0.17, 0.06, at=(sx * (xu - 0.043), Y - 0.075, sz * 0.32), bevel=0.002))
                stand.add('rack', 'steel', kit.box(0.014, 0.03, 0.022, at=(sx * (xu - 0.05), Y - 0.005, sz * 0.335), bevel=0))
        for k in (-1, 0, 1):                                # three plated deck panels, their flanges turned down
            stand.add('rack', 'frame', kit.box(1.0, 0.03, 0.62, at=(k * 1.0133, Y - 0.015, 0), bevel=0.005))
            stand.add('rack', 'dark', kit.box(0.04, 0.03, 0.6, at=(k * 1.0133, Y - 0.04, 0), bevel=0))   # its stiffener under
        for x in (-1.25, -0.70, -0.15, 0.40, 0.95):         # label holders on the front beam
            stand.add('rack', 'label', kit.box(0.14, 0.05, 0.004, at=(x, Y - 0.06, -0.346), bevel=0))
    # The load notice on the left end frame, on a backing plate bolted to the bracing.
    stand.add('rack', 'frame', kit.box(0.008, 0.22, 0.3, at=(-(xu + 0.022), 1.45, 0), bevel=0.003))
    stand.add('rack', 'label', kit.box(0.004, 0.18, 0.26, at=(-(xu + 0.027), 1.45, 0), bevel=0))
    # The top tie across the front uprights, its accent strip, and the sign's case on two posts.
    stand.add('rack', 'blue', kit.box(2 * xu, 0.05, 0.05, at=(0, h - 0.02, -0.32), bevel=0.004))
    stand.add('rack', 'accent', kit.box(2 * xu - 0.08, 0.018, 0.01, at=(0, h - 0.02, -0.347), bevel=0))
    for sx in (-1, 1):
        stand.add('rack', 'frame', kit.box(0.05, 0.1, 0.03, at=(sx * 0.8, h + 0.04, -0.3), bevel=0.003))
    stand.add('rack', 'body', kit.box(2.30, 0.30, 0.05, at=(0, 3.57, -0.30), bevel=0.012))
    stand.add('rack', 'frame', kit.box(2.36, 0.02, 0.07, at=(0, 3.57 + 0.155, -0.30), bevel=0.004))   # its rain hood
    stand.add('rack', 'rubber', kit.tube([(1.10, 3.50, -0.28), (1.25, 3.45, -0.27), (1.44, 3.42, -0.30), (xu, 3.30, -0.30)], 0.012, segments=6, steps=4))


# ---------------------------------------------------------------------------------------------
# The crates. Each keeps the middle of its front (60% of w by 45% of h) flat for its number.

def transit_case(stand, node, mat, w, h):
    """A moulded transit case: base and lid on a dark seam, ribs on its ends, corner caps that are its
    feet, two draw latches and a carrying handle."""
    seam = h * 0.8
    stand.add(node, mat, kit.box(w, seam - 0.012, D, at=(0, (seam + 0.012) / 2, 0), bevel=0.015), 30)
    stand.add(node, mat, kit.box(w, h - seam - 0.008, D, at=(0, (h + seam + 0.008) / 2, 0), bevel=0.015), 30)
    stand.add(node, 'dark', kit.box(w - 0.02, 0.016, D - 0.02, at=(0, seam + 0.004, 0), bevel=0))
    for sx in (-1, 1):
        for z in (-0.12, 0.12):                             # the end ribs
            stand.add(node, mat, kit.box(0.012, seam - 0.06, 0.03, at=(sx * (w / 2 + 0.002), seam / 2 + 0.01, z), bevel=0))
        for sz in (-1, 1):                                  # corner caps, top and bottom
            for y in (0.0225, h - 0.0225):
                stand.add(node, 'dark', kit.box(0.045, 0.045, 0.045, at=(sx * (w / 2 - 0.018), y, sz * (D / 2 - 0.018)), bevel=0))
        stand.add(node, 'steel', kit.box(0.04, 0.06, 0.012, at=(sx * w * 0.39, seam, -D / 2 - 0.003), bevel=0))
        stand.add(node, 'dark', kit.box(0.03, 0.035, 0.04, at=(sx * 0.09, h + 0.012, 0), bevel=0))
    stand.add(node, 'dark', kit.box(0.22, 0.022, 0.032, at=(0, h + 0.024, 0), bevel=0))


def metal_box(stand, node, mat, w, h):
    """A ribbed metal box after an ammunition can: a pressed body, a lid with an overhanging lip, ribs
    round the body, a cam latch and folding handles on the ends, a carrying handle on the lid."""
    lid = h * 0.8
    stand.add(node, mat, kit.box(w - 0.02, lid + 0.01, D - 0.02, at=(0, (lid + 0.01) / 2, 0), bevel=0.006), 30)
    stand.add(node, mat, kit.box(w, h - lid, D, at=(0, (h + lid) / 2, 0), bevel=0.006), 30)
    for y in (h * 0.14, h * 0.76 - 0.012):                  # the pressed ribs round the body
        stand.add(node, mat, kit.box(w - 0.01, 0.018, D - 0.01, at=(0, y, 0), bevel=0))
    for sx in (-1, 1):
        for z in (-0.13, 0.13):                             # the ends' stiffening ribs
            stand.add(node, mat, kit.box(0.012, lid * 0.55, 0.025, at=(sx * (w / 2 - 0.006), lid * 0.45, z), bevel=0))
        stand.add(node, 'dark', kit.box(0.012, 0.022, 0.18, at=(sx * (w / 2 + 0.008), lid * 0.62, 0), bevel=0))
        for z in (-0.08, 0.08):
            stand.add(node, 'dark', kit.box(0.03, 0.03, 0.02, at=(sx * (w / 2 - 0.004), lid * 0.68, z), bevel=0))
    stand.add(node, 'steel', kit.box(0.016, 0.12, 0.06, at=(w / 2 + 0.002, lid - 0.02, 0), bevel=0))   # the cam latch over the lid's lip
    stand.add(node, 'dark', kit.box(0.2, 0.012, 0.028, at=(0, h + 0.004, -0.04), bevel=0))
    for x in (-0.11, 0.11):
        stand.add(node, 'dark', kit.box(0.025, 0.018, 0.04, at=(x, h + 0.002, -0.04), bevel=0))


def wooden_crate(stand, node, mat, w, h):
    """A framed wooden crate on two skids: boarded panels, a frame of battens round the front, planked
    ends and steel corner brackets."""
    stand.add(node, mat, kit.box(w - 0.03, h - 0.04, D - 0.03, at=(0, h / 2 + 0.02, 0), bevel=0))
    for x in (-(w / 2 - 0.12), w / 2 - 0.12):               # the skids, front to back
        stand.add(node, mat, kit.box(0.08, 0.045, D, at=(x, 0.0225, 0), bevel=0))
    zf = -D / 2 + 0.01                                       # the front battens, 15 mm proud of the panel
    stand.add(node, mat, kit.box(w, 0.07, 0.02, at=(0, 0.075, zf), bevel=0.005))
    stand.add(node, mat, kit.box(w, 0.07, 0.02, at=(0, h - 0.035, zf), bevel=0.005))
    for sx in (-1, 1):
        stand.add(node, mat, kit.box(0.07, h - 0.04, 0.02, at=(sx * (w / 2 - 0.035), h / 2 + 0.02, zf - 0.002), bevel=0.005))
        for k in range(3):                                  # the end planks, their gaps dark on the panel behind
            ph = (h - 0.06) / 3
            stand.add(node, mat, kit.box(0.016, ph - 0.012, D - 0.08, at=(sx * (w / 2 - 0.006), 0.05 + ph * (k + 0.5), 0), bevel=0))
        for y in (0.07, h - 0.03):                          # the steel corner brackets
            stand.add(node, 'steel', kit.box(0.06, 0.06, 0.004, at=(sx * (w / 2 - 0.03), y, zf - 0.0115), bevel=0))


def tote(stand, node, mat, w, h):
    """A stacking tote: a body tapering toward its foot, ribbed, a stacking rim, moulded grips on its
    ends, a lid with ribs and two hasps."""
    body = kit.box(w - 0.03, h - 0.05, D - 0.03, at=(0, (h - 0.05) / 2, 0), bevel=0.01)
    for v in body.verts:                                    # narrower at the foot (the ends only: the front stays upright)
        v.co.x *= 1.0 - 0.06 * (1.0 - v.co.y / (h - 0.05))
    stand.add(node, mat, body, 30)
    stand.add(node, mat, kit.box(w, 0.05, D, at=(0, h - 0.035, 0), bevel=0.006), 30)
    for x in (-w * 0.27, w * 0.27):                         # the lid's ribs
        stand.add(node, mat, kit.box(0.04, 0.014, D - 0.08, at=(x, h - 0.006, 0), bevel=0))
    stand.add(node, mat, kit.box(w - 0.02, 0.03, D - 0.01, at=(0, h - 0.09, 0), bevel=0))   # the stacking rim
    stand.add(node, mat, kit.box(w * 0.92, 0.03, D - 0.014, at=(0, 0.03, 0), bevel=0))      # the foot band
    for sx in (-1, 1):
        for x in (w * 0.34, w * 0.42):                      # the ribs at the front's corners
            stand.add(node, mat, kit.box(0.025, h - 0.15, D - 0.006, at=(sx * x, (h - 0.15) / 2 + 0.035, 0), bevel=0))
        stand.add(node, 'dark', kit.box(0.03, 0.04, 0.22, at=(sx * (w / 2 - 0.016), h - 0.15, 0), bevel=0))
        stand.add(node, 'dark', kit.box(0.04, 0.06, 0.012, at=(sx * w * 0.38, h - 0.06, -D / 2 - 0.004), bevel=0))


# ---------------------------------------------------------------------------------------------
# The parts bins: open at the top, sloping sides down to a low front lip with a label holder.

def parts_bin(stand, node, w, coil):
    h, d = BIN_H, BIN_D
    mat = 'crate_blue'
    stand.add(node, mat, kit.box(w - 0.01, 0.012, d - 0.01, at=(0, 0.006, 0), bevel=0))
    stand.add(node, mat, kit.box(w - 0.012, h - 0.004, 0.01, at=(0, h / 2 - 0.002, d / 2 - 0.007), bevel=0))
    side = [(-d / 2, 0.0), (d / 2, 0.0), (d / 2, h), (-d / 2 + 0.08, 0.14), (-d / 2, 0.14)]
    for sx in (-1, 1):
        stand.add(node, mat, kit.extrude(side, 0.01, bevel=0, plane='zy', at=(sx * (w / 2 - 0.005), 0, 0)))
    stand.add(node, mat, kit.box(w - 0.012, 0.138, 0.012, at=(0, 0.069, -d / 2 + 0.008), bevel=0))
    stand.add(node, mat, kit.box(w + 0.006, 0.016, 0.03, at=(0, 0.14, -d / 2 + 0.012), bevel=0.004))   # the rolled front lip
    stand.add(node, mat, kit.box(w + 0.006, 0.016, 0.03, at=(0, h - 0.004, d / 2 - 0.012), bevel=0))   # the hanging lip at the back
    stand.add(node, 'label', kit.box(w * 0.4, 0.05, 0.004, at=(0, 0.08, -d / 2 - 0.0015), bevel=0))
    # The parts: a heap of small stock filling it to 0.12, rods leaning on the back, fittings and a
    # coil of copper line on the heap.
    stand.add(node, 'dark', kit.box(w - 0.016, 0.11, d - 0.03, at=(0, 0.065, 0.0), bevel=0))
    n = 3 if w < 0.5 else 4
    for k in range(n):
        x = -w / 2 + w * (k + 0.7) / (n + 0.4)
        r = rod(0.008 + 0.003 * (k % 2), 0.42, axis='y')
        kit.turn(r, 'x', 36 + 6 * (k % 2))
        kit.turn(r, 'z', (k - n / 2) * 6)
        stand.add(node, 'steel', kit.move(r, x, 0.17, 0.08))
    for k in range(4 if not coil else 2):
        x = -w / 2 + 0.08 + k * 0.07
        stand.add(node, 'brass', rod(0.022, 0.032, at=(x, 0.13 + 0.008 * (k % 2), -0.15 + 0.03 * (k % 3)), axis='x' if k % 2 else 'y'))
    if coil:
        ring = [(w * 0.18 + 0.075 * math.sin(a), 0.13 + 0.01 * math.sin(2 * a), -0.12 + 0.075 * math.cos(a)) for a in [i * math.tau / 7 for i in range(7)]]
        stand.add(node, 'brass', kit.tube(ring + [ring[0]], 0.011, segments=4, steps=2))


def build(stand):
    M = stand.measures
    rack(stand, M)
    transit_case(stand, 'crate_a', 'crate_grey', *STOCK['crate_a'])
    metal_box(stand, 'crate_b', 'crate_green', *STOCK['crate_b'])
    wooden_crate(stand, 'crate_c', 'crate_tan', *STOCK['crate_c'])
    tote(stand, 'crate_d', 'crate_blue', *STOCK['crate_d'])
    transit_case(stand, 'crate_e', 'crate_green', *STOCK['crate_e'])
    metal_box(stand, 'crate_f', 'crate_grey', *STOCK['crate_f'])
    parts_bin(stand, 'bin_a', 0.40, coil=False)
    parts_bin(stand, 'bin_b', 0.60, coil=True)
