# The police box's eight door leaves for its Blender hull (hull.glb), all from one leaf: a board,
# two stiles and five rails with softened arrises, three sunk panels each ringed by a mitred ovolo
# moulding, two board joints in each panel, and a window over them: side fillets, a rebated
# surround with a putty bevel, real glazing bars standing in front of the glass, a sloped sill
# with a drip, and the lit pane the page draws on. The front two leaves are nodes 'left' and
# 'right' on their hinges; the six on the sides and back are the front's, turned, on 'body'.
#
# Frame: ship metres, +y up, the deck at y = 0, the front doors toward +z, the box centred on
# x = z = 0. A leaf is built in its own measures, d from its hinge toward the face's middle and
# o out from the hinges' plane (M.FACE), then put on the front left (d along +x from x = -1.04),
# mirrored for the front right, and turned 90, 180 and 270 degrees about y for the other faces.
# Every leaf stays inside d 0 to 1.04, y 0.20 to 4.06 and o -0.06 to 0.124; the board's back is
# splayed at the hinge so that the front leaves swing 80 degrees in clear of the posts.
#
# For the page:
# - lit_window: one flat quad a leaf, 0.71 across and 0.86 high, facing out, its middle at
#   d 0.535, y 3.505, o 0.0132 (M.PANE, M.PANE_AT): on the front at x = -0.505 (left) and +0.505
#   (right), z = 1.2132; on the other faces the same turned about y. The glazing bars stand over
#   the drawn frame and bars (M.PANE_BARS): the picture is laid as it is today.
# - Clean and flat, for the worked paint: the sunk panels' floors (o 0.01, between the board
#   joints), the broad faces of stiles and rails (o 0.08), the front-left leaf's top panel
#   (d 0.12 to 0.95, y 2.206 to 2.95, under the telephone hatch) and the front-right leaf's
#   meeting stile face (d 0.95 to 1.04, o 0.08, where the lock and handle sit at y 2.44, 2.12).
# - The leaves' backs (o -0.06) are one finished face in 'panel', seen with the doors open.
import math

import bmesh
import kit
import measures as M

D_LEAF = M.HINGE_X                          # a leaf's width, hinge to the face's middle
SWING = 80.0                                # degrees the front leaves must clear (POSES 'doors-open')
FRAME_BEVEL = 0.008                         # the stiles' and rails' paint-softened arrises
MOULD_PROFILE = [(-0.003, 0.006), (-0.003, M.MOULD[1])] + [
    (0.005 + 0.02 * math.cos(math.radians(a)), 0.014 + 0.02 * math.sin(math.radians(a)))
    for a in (90, 70, 50, 30, 10)
] + [(0.025, 0.014), (M.MOULD[0], 0.011), (M.MOULD[0], 0.006)]  # (in from the frame, out): an ovolo sloping into the panel
SURROUND_PROFILE = [(-0.006, 0.004), (-0.006, 0.048), (0.008, 0.048), (0.012, 0.044), (0.012, 0.032),
                    (0.020, 0.032), (M.PANE_BARS['inset'], 0.0175), (M.PANE_BARS['inset'], 0.004)]  # rebate, then the putty bevel to the glass
BAR_PROFILE = [(-0.020, 0.008), (-0.020, 0.0165), (-0.015, 0.0235), (-0.015, 0.0325), (-0.0128, 0.035),
               (0.0128, 0.035), (0.015, 0.0325), (0.015, 0.0235), (0.020, 0.0165), (0.020, 0.008)]  # (across, out): putty bevel on a 4 cm foot, a flat 3 cm face 2.2 cm proud of the glass
CROSS_PROFILE = [(a, o - 0.001 if o > 0.03 else o) for a, o in BAR_PROFILE]  # the cross bars 1 mm under the uprights they run into
SILL_PROFILE = [(0.07, 3.044), (0.07, 3.084), (0.115, 3.074), (0.121, 3.071), (0.124, 3.066), (0.124, 3.052),
                (0.121, 3.046), (0.116, 3.044), (0.108, 3.044), (0.108, 3.05), (0.102, 3.05), (0.102, 3.044)]  # (out, up): weathered slope, rounded nose, drip groove


def slab(d0: float, d1: float, y0: float, y1: float, o0: float, o1: float, bevel: float = 0.0, segments: int = 1) -> bmesh.types.BMesh:
    """A box between leaf measures."""
    return kit.box(d1 - d0, y1 - y0, o1 - o0, ((d0 + d1) / 2, (y0 + y1) / 2, (o0 + o1) / 2), bevel=bevel, segments=segments)


def ring(d0: float, d1: float, y0: float, y1: float, profile: list) -> bmesh.types.BMesh:
    """A closed profile (in from the rectangle's edge, out) swept round a rectangle, mitred at its corners."""
    bm = bmesh.new()
    loops = []
    for w, o in profile:
        corners = [(d0 + w, y0 + w), (d1 - w, y0 + w), (d1 - w, y1 - w), (d0 + w, y1 - w)]
        loops.append([bm.verts.new((d, y, o)) for d, y in corners])
    n = len(loops)
    for i in range(n):
        a, b = loops[i], loops[(i + 1) % n]
        for j in range(4):
            k = (j + 1) % 4
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def pane() -> bmesh.types.BMesh:
    """The one sheet: the lit glass the page draws on, facing out."""
    bm = bmesh.new()
    d, y, o = M.PANE_AT
    w, h = M.PANE[0] / 2, M.PANE[1] / 2
    bm.faces.new([bm.verts.new(p) for p in ((d - w, y - h, o), (d + w, y - h, o), (d + w, y + h, o), (d - w, y + h, o))])
    return bm


def leaf() -> dict:
    """One leaf in its own measures (d, y, o) as {paint: [bmesh]}."""
    y_foot, y_head = M.LEAF_Y
    p0, p1 = M.PANEL_X
    rails = M.RAILS
    out = {'blue': [], 'panel': [], 'edge': [], 'seam': [], 'lit_window': []}
    board = kit.extrude([(0.012, -0.002), (0.36, M.BOARD_Z[0]), (D_LEAF, M.BOARD_Z[0]), (D_LEAF, M.BOARD_Z[1]), (0.0, M.BOARD_Z[1]), (0.0, 0.0)],
                        y_head - y_foot, bevel=0.004, plane='xz', at=(0.0, (y_foot + y_head) / 2, 0.0))  # the back splayed at the hinge: clear of the post at 80 degrees
    out['panel'].append(board)
    out['blue'].append(slab(0.0, M.STILE_HINGE, y_foot, y_head, 0.0, M.FRAME_Z, FRAME_BEVEL, 2))
    out['blue'].append(slab(M.STILE_MEET[0], M.STILE_MEET[1], y_foot, y_head, 0.0, M.FRAME_Z, FRAME_BEVEL, 2))
    for y0, y1 in rails:
        out['blue'].append(slab(p0 - 0.001, p1 + 0.001, y0, y1, 0.0, M.FRAME_Z, FRAME_BEVEL, 2))
        for d in (p0, p1):                  # the joint where the rail meets a stile, in the arrises' V
            out['seam'].append(slab(d - 0.0015, d + 0.0015, y0 + 0.01, y1 - 0.01, 0.05, M.FRAME_Z - 0.005))
    for y0, y1 in M.PANELS:
        out['edge'].append(ring(p0, p1, y0, y1, MOULD_PROFILE))
        for k in (1, 2):                    # three boards to a panel
            d = p0 + (p1 - p0) * k / 3
            out['seam'].append(slab(d - 0.002, d + 0.002, y0 + 0.01, y1 - 0.01, 0.006, M.BOARD_Z[1] + 0.0015))
    wy0, wy1 = M.WINDOW_Y
    pd, py, _ = M.PANE_AT
    pw, ph = M.PANE
    g0, g1 = pd - pw / 2, pd + pw / 2       # the glass's sides: the fillets' inner faces
    h0, h1 = py - ph / 2, py + ph / 2
    out['blue'].append(slab(p0 - 0.002, g0, wy0 - 0.004, wy1 + 0.004, 0.0, 0.06, 0.005))
    out['blue'].append(slab(g1, p1 + 0.002, wy0 - 0.004, wy1 + 0.004, 0.0, 0.06, 0.005))
    out['edge'].append(ring(g0, g1, h0, h1, SURROUND_PROFILE))
    inset, bar = M.PANE_BARS['inset'], M.PANE_BARS['bar']
    i0, i1, j0, j1 = g0 + inset, g1 - inset, h0 + inset, h1 - inset
    ups = [pd - M.PANE_BARS['upright'], pd + M.PANE_BARS['upright']]
    for c in ups:
        out['edge'].append(kit.extrude([(c + a, o) for a, o in BAR_PROFILE], j1 - j0 + 0.026, bevel=0.0, plane='xz', at=(0.0, (j0 + j1) / 2, 0.0)))
    cy = py + M.PANE_BARS['cross']
    stops = [i0 - 0.013, ups[0] - 0.013, ups[0] + 0.013, ups[1] - 0.013, ups[1] + 0.013, i1 + 0.013]
    for a, b in zip(stops[0::2], stops[1::2]):  # each end sunk 2 mm into the upright or the surround
        out['edge'].append(kit.extrude([(o, cy + s) for s, o in CROSS_PROFILE], b - a, bevel=0.0, plane='zy', at=((a + b) / 2, 0.0, 0.0)))
    out['edge'].append(kit.extrude(SILL_PROFILE, M.WINDOW_SILL[0], bevel=0.0, plane='zy', at=(pd, 0.0, 0.0)))
    out['lit_window'].append(pane())
    return out


def placed(parts: dict, mirror: bool, turn: float) -> dict:
    """A copy of a leaf put on its face: the front left, mirrored for the right, turned about y."""
    out = {}
    for paint, pieces in parts.items():
        made = []
        for bm in pieces:
            c = kit.copy(bm)
            kit.move(c, -M.HINGE_X, 0.0, M.FACE)
            if mirror:
                kit.mirror(c, 'x')
            if turn:
                kit.turn(c, 'y', turn)
            made.append(c)
        out[paint] = made
    return out


def add(stand, node: str, leaves: list) -> None:
    """Every piece of these leaves on the node, one joined mesh a paint."""
    for paint in leaves[0]:
        pieces = [bm for one in leaves for bm in one[paint]]
        stand.add(node, paint, kit.join(*pieces))


def build(stand) -> None:
    one = leaf()
    add(stand, 'left', [placed(one, False, 0.0)])
    add(stand, 'right', [placed(one, True, 0.0)])
    add(stand, 'body', [placed(one, m, t) for t in (90.0, 180.0, 270.0) for m in (False, True)])
    for pieces in one.values():
        for bm in pieces:
            bm.free()
