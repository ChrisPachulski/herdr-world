# The Arwing's blades for its Blender hull: on each side an upright slab of kite section in the
# blades' blue, cut into the three pieces the page moves apart (the upper blade, the shin plate and
# the sliding plate), each a closed solid with its own stepped lap collar and end face at the joints.
#
# Frame: metres, +z the nose, +y up, +x the ship's own left, deck at y = 0, the FLIGHT pose. Every
# piece is built in ship coordinates; the nodes (blade_upper_*, blade_lower_*, blade_slide_*) carry
# the pivot M.BLADE_PIVOT. The left side (+x) is built and mirrored for the right.
#
# Each piece: a body in the pale edge blue whose ten-point section (measures.blade_ring) has every
# corner chamfered, so a pale bevel runs round the outline of every face; over the big faces flat
# plates in the blade's blue stand 1.2 cm proud, inset from the edges with clipped corners, and a
# second step in the lighter ridge blue (upper faces) or the inset blue (lower faces) stands on
# them; hairline grooves cross the plates. Each upper face (outer and inner) of the upper blade
# and the shin plate has a grey slot over M.SLOTS cut 9 cm into the body: a steel liner with wall
# thickness and a lip, a dark floor and pale ribbed bars across it. The upper blade carries the
# diffuser at M.DIFFUSER: a faired cowl that grows out of the flank, a rolled lip about 3 cm thick,
# a throat 11 cm deep facing aft with cold vanes across it and a lit face on its floor.
#
# Shading: every flat paint shades flat (smooth 10) so each face of the kite stays a plane with a
# crisp crease; only the round slot bars and the diffuser's rounded cowl shade smooth (SMOOTH).
#
# For the page:
# - No livery face is left free: the blades carry no marking.
# - Diffuser outlet lit face (paint lit_engine): middle (+/-1.95, 1.42, -2.79), 0.12 x 0.08, facing -z,
#   at the floor of the throat whose mouth is at z -2.90.
# - Joints: the upper blade ends and the shin plate starts at z M.BLADE_JOIN, the shin plate ends
#   and the sliding plate starts at z M.BLADE_SLIDE; each end is a closed face with two rails.
import bmesh
from mathutils import Vector

import kit
import measures as M

CHAMFER = 0.022          # the pale bevel at every corner of the section
MARGIN = 0.022           # how far a plate stands in from a face's edge lines
PLATE = 0.012            # a plate's height over its face
STEP = 0.010             # the second step's height over the plate
SINK = 0.020             # how far plates and liners go down into what they sit on
COLLAR = (0.012, 0.025)  # the lap collar at a joint: how far it steps in, how long it is
SMOOTH = {'lip': 35, 'metal': 35}  # paints with round parts; every flat face elsewhere shades flat at 10
SPAN = 1.10              # the longest a row of the body may be along z
SLOT_U = 0.42            # the slot's middle across its face, as a share from the widest line's side
SLOT_HALF = 0.065        # half the slot's width
SLOT_DEEP = 0.09         # the slot's depth
LINER = 0.012            # the liner's wall


def ring(z):
    """The blade's ten points at z, left side, in ship coordinates."""
    row = M.row_at(M.BLADE, z)
    return [Vector((M.BLADE_X + x, y, z)) for x, y in M.blade_ring(row)]


def face_surface(k, flip=False):
    """Face k of the section (from point k to point k+1) as surface(u, z, off): u across the face
    (0 at point k, or at point k+1 when flip), off along its outward normal."""
    def at(u, z):
        r = ring(z)
        a, b = r[k], r[(k + 1) % 10]
        if flip:
            a, b = b, a
        return a.lerp(b, u)

    def surface(u, z, off=0.0):
        p = at(u, z)
        if off == 0.0:
            return p
        du = at(min(u + 0.01, 1.0), z) - at(max(u - 0.01, 0.0), z)
        dz = at(u, z + 0.01) - at(u, z - 0.01)
        n = du.cross(dz) if not flip else dz.cross(du)
        n.normalize()
        return p + n * off
    return surface


def face_width(k, z):
    r = ring(z)
    return (r[(k + 1) % 10] - r[k]).length


def zs_between(lo, hi, span=SPAN):
    """The rows from lo to hi: every section of M.BLADE between, and more so no span is longer than span."""
    marks = [lo] + [r[0] for r in M.BLADE if lo < r[0] < hi] + [hi]
    out = [marks[0]]
    for a, b in zip(marks, marks[1:]):
        n = max(1, int((b - a) / span + 0.999))
        out += [a + (b - a) * i / n for i in range(1, n + 1)]
    return out


def chamfered(points, c):
    """A closed ring with every corner cut c back along both edges."""
    out = []
    n = len(points)
    for i, p in enumerate(points):
        prev, nxt = points[i - 1], points[(i + 1) % n]
        a, b = prev - p, nxt - p
        cc = min(c, 0.3 * a.length, 0.3 * b.length)
        out.append(p + a.normalized() * cc)
        out.append(p + b.normalized() * cc)
    return out


def shrunk(points, d):
    """A section drawn in by d all round (about the middle of its corners)."""
    mid = sum(points, Vector()) / len(points)
    return [mid + (p - mid) * max(0.0, 1.0 - d / max(0.02, (p - mid).length)) for p in points]


def loft(rings):
    """A closed solid through rings of the same count, capped at both ends."""
    bm = bmesh.new()
    made = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(made[0])
    for a, b in zip(made, made[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bm.faces.new(made[0])
    bm.faces.new(list(reversed(made[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def body(lo, hi, collar_lo, collar_hi):
    """A piece's body from z lo to hi in the pale edge blue, its corners chamfered, with a stepped
    lap collar at each end that meets another piece."""
    rings = []
    step, long = COLLAR
    if collar_lo:
        rings.append(chamfered(shrunk(ring(lo), step), CHAMFER * 0.6))
        rings.append(chamfered(shrunk(ring(lo + long), step), CHAMFER * 0.6))
        lo += long
    for z in zs_between(lo, hi - (long if collar_hi else 0.0)):
        rings.append(chamfered(ring(z), CHAMFER))
    if collar_hi:
        rings.append(chamfered(shrunk(ring(hi - long), step), CHAMFER * 0.6))
        rings.append(chamfered(shrunk(ring(hi), step), CHAMFER * 0.6))
    return loft(rings)


def strip(surface, rows, top, bottom):
    """A closed solid on a face: rows of (z, u_lo, u_hi), its top top over the face, its bottom
    bottom (negative: under it)."""
    bm = bmesh.new()
    up, dn = [], []
    for z, a, b in rows:
        up.append((bm.verts.new(surface(a, z, top)), bm.verts.new(surface(b, z, top))))
        dn.append((bm.verts.new(surface(a, z, bottom)), bm.verts.new(surface(b, z, bottom))))
    for i in range(len(rows) - 1):
        (a0, b0), (a1, b1) = up[i], up[i + 1]
        (c0, d0), (c1, d1) = dn[i], dn[i + 1]
        bm.faces.new((a0, b0, b1, a1))
        bm.faces.new((c1, d1, d0, c0))
        bm.faces.new((c0, a0, a1, c1))
        bm.faces.new((b0, d0, d1, b1))
    bm.faces.new((up[0][1], up[0][0], dn[0][0], dn[0][1]))
    bm.faces.new((up[-1][0], up[-1][1], dn[-1][1], dn[-1][0]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def band(k, flip, z0, z1, lo, hi, clip=0.04, zs=None):
    """Rows for a plate on face k from z0 to z1 between lo(z, w) and hi(z, w) (shares of the face
    across), its corners clipped by clip; None where the face is too narrow for it."""
    rows = []
    for z in (zs or zs_between(z0, z1, 0.9)):
        w = face_width(k, z)
        a, b = lo(z, w), hi(z, w)
        if (b - a) * w < 0.04:
            if rows:
                break
            continue
        rows.append((z, a, b))
    if len(rows) < 2:
        return None
    for i in (0, -1):
        z, a, b = rows[i]
        w = face_width(k, z)
        c = min(clip / w, (b - a) * 0.3)
        rows[i] = (z, a + c, b - c)
    za, zb = rows[0][0], rows[-1][0]
    a0, b0 = rows[0][1], rows[0][2]
    rows.insert(1, (za + clip, *band_at(k, za + clip, lo, hi)))
    rows.insert(-1, (zb - clip, *band_at(k, zb - clip, lo, hi)))
    return rows


def band_at(k, z, lo, hi):
    w = face_width(k, z)
    return lo(z, w), hi(z, w)


# The faces with plates: (face, flip) so that u = 0 lies at the widest line's side.
UPPER = [(1, False), (3, True)]   # outer and inner upper faces, from the high line to the ridge
LOWER = [(9, True), (5, False)]   # outer and inner lower faces, from the widest line down


def wing_band(z):
    return -1.62 < z < 1.37


def plates(lo, hi, slot):
    """The stepped plates, grooves and slots of a piece's faces between z lo and hi."""
    out = {'blade': [], 'ridge': [], 'blade_inset': [], 'blade_line': [], 'steel': [], 'slot': [], 'lip': [], 'cut': []}
    z0, z1 = lo + 0.07, hi - 0.07
    m = MARGIN
    for k, flip in UPPER:
        s = face_surface(k, flip)
        below = lambda z, w: (SLOT_U - (SLOT_HALF + 0.03) / w)
        above = lambda z, w: (SLOT_U + (SLOT_HALF + 0.03) / w)
        lower = band(k, flip, z0, z1, lambda z, w: m / w, below)
        upper = band(k, flip, z0, z1, above, lambda z, w: 1 - m / w)
        for rows in (lower, upper):
            if rows:
                out['blade'].append(strip(s, rows, PLATE, -SINK))
        inner = band(k, flip, z0 + 0.12, z1 - 0.12, lambda z, w: SLOT_U + (SLOT_HALF + 0.08) / w, lambda z, w: 1 - (m + 0.06) / w)
        if inner:
            out['ridge'].append(strip(s, inner, PLATE + STEP, PLATE - 0.004))
        for rows in (lower, upper):
            if rows:
                for z in grooves(rows):
                    lo_u, hi_u = (m + 0.01) / face_width(k, z), (rows is lower and (SLOT_U - (SLOT_HALF + 0.04) / face_width(k, z))) or 1 - (m + 0.01) / face_width(k, z)
                    if rows is upper:
                        lo_u = SLOT_U + (SLOT_HALF + 0.04) / face_width(k, z)
                    if hi_u - lo_u > 0.02:
                        out['blade_line'].append(strip(s, [(z, lo_u, hi_u), (z + 0.007, lo_u, hi_u)], PLATE + 0.0025, PLATE - 0.003))
        if slot:
            out_slot(out, s, k, slot)
    for k, flip in LOWER:
        s = face_surface(k, flip)
        top = lambda z, w: 1 - m / w
        if k == 9:
            top = lambda z, w: (0.40 if wing_band(z) else 1 - m / w)
        rows = band(k, flip, z0, z1, lambda z, w: m / w, top)
        if rows:
            out['blade'].append(strip(s, rows, PLATE, -SINK))
            inner = band(k, flip, z0 + 0.12, z1 - 0.12, lambda z, w: (m + 0.11) / w, lambda z, w: top(z, w) - 0.07 / w)
            if inner:
                out['blade_inset'].append(strip(s, inner, PLATE + STEP * 0.6, PLATE - 0.004))
            for z in grooves(rows):
                w = face_width(k, z)
                a, b = (m + 0.01) / w, top(z, w) - 0.01 / w
                if b - a > 0.02:
                    out['blade_line'].append(strip(s, [(z, a, b), (z + 0.007, a, b)], PLATE + 0.0025, PLATE - 0.003))
    return out


def grooves(rows):
    """Where hairline grooves cross a plate: a third and two thirds along it."""
    za, zb = rows[0][0], rows[-1][0]
    if zb - za < 0.5:
        return []
    return [za + (zb - za) / 3, za + 2 * (zb - za) / 3]


def out_slot(out, s, k, slot):
    """A slot in face k from z slot[0] to slot[1]: the cutter, the liner, the floor and the bars."""
    za, zb = slot
    zs = zs_between(za, zb, 0.9)
    half = lambda z, extra: (SLOT_HALF + extra) / face_width(k, z)
    edge = lambda extra, clip: [(za, SLOT_U - half(za, extra) + clip / face_width(k, za), SLOT_U + half(za, extra) - clip / face_width(k, za))] + [
        (z, SLOT_U - half(z, extra), SLOT_U + half(z, extra)) for z in zs[1:-1]] + [
        (zb, SLOT_U - half(zb, extra) + clip / face_width(k, zb), SLOT_U + half(zb, extra) - clip / face_width(k, zb))]
    out['cut'].append(strip(s, edge(0.003, 0.0), 0.06, -SLOT_DEEP))
    t = LINER
    side_lo = [(z, SLOT_U - half(z, 0.0), SLOT_U - half(z, -t)) for z in zs]
    side_hi = [(z, SLOT_U + half(z, -t), SLOT_U + half(z, 0.0)) for z in zs]
    for rows in (side_lo, side_hi):
        out['steel'].append(strip(s, rows, 0.006, -SLOT_DEEP - 0.002))
    for z, d in ((za, 1), (zb, -1)):
        a, b = SLOT_U - half(z, -t), SLOT_U + half(z, -t)
        out['steel'].append(strip(s, [(z, a, b), (z + d * t, a, b)] if d > 0 else [(z - t, a, b), (z, a, b)], 0.006, -SLOT_DEEP - 0.002))
    inner = [(z, SLOT_U - half(z, -t - 0.002), SLOT_U + half(z, -t - 0.002)) for z in zs_between(za + t + 0.002, zb - t - 0.002, 0.9)]
    out['slot'].append(strip(s, inner, -SLOT_DEEP + 0.012, -SLOT_DEEP - 0.01))
    n = 2
    for i in range(n):
        z = za + (zb - za) * (i + 1) / (n + 1)
        a, b = SLOT_U - half(z, -t - 0.001), SLOT_U + half(z, -t - 0.001)
        out['lip'].append(_bar(s, a, b, z))


def _bar(s, a, b, z):
    import shipkit
    return shipkit.beam(tuple(s(a, z, -0.045)), tuple(s(b, z, -0.045)), 0.016, segments=12)


def rounded(x, y, z, hw, hh, r, s=1.0, corner=3):
    """A rounded rectangle about (x, y) at z, half sizes hw, hh, corner radius r, all scaled by s."""
    import math
    out = []
    hw, hh, r = hw * s, hh * s, r * s
    for cx, cy, a0 in ((hw - r, hh - r, 0.0), (-hw + r, hh - r, 90.0), (-hw + r, -hh + r, 180.0), (hw - r, -hh + r, 270.0)):
        for i in range(corner + 1):
            a = math.radians(a0 + 90.0 * i / corner)
            out.append(Vector((x + cx + r * math.cos(a), y + cy + r * math.sin(a), z)))
    return out


def diffuser():
    """The outlet housing at the back of the upper blade, facing aft: a faired cowl that grows out of
    the blade's flank, a rolled lip, a recessed throat with a floor, cold vanes and a lit face:
    {paint: bmesh}."""
    x, y, z = M.DIFFUSER
    hw, hh, r = 0.135, 0.15, 0.05
    back = z - 0.19                                      # the outlet's plane, as today's box
    deep = 0.11                                          # how far the throat goes in
    rings = [
        rounded(x, y, z + 0.34, hw, hh, r, 0.55),        # fairing root, sunk in the blade
        rounded(x, y, z - 0.02, hw, hh, r, 1.0),
        rounded(x, y, back + 0.025, hw, hh, r, 1.0),
        rounded(x, y, back, hw, hh, r, 0.93),            # the lip's rolled outer edge
        rounded(x, y, back, hw, hh, r, 0.72),            # the lip's face: wall thickness about 3 cm
        rounded(x, y, back + 0.02, hw, hh, r, 0.66),     # into the throat
        rounded(x, y, back + deep, hw, hh, r, 0.62),     # the throat's floor
    ]
    house = loft(rings)
    face = kit.box(0.12, 0.08, 0.02, at=(x, y, back + deep - 0.004), bevel=0.003)
    vanes = kit.join(*[kit.box(0.17, 0.010, 0.07, at=(x, y + dy, back + 0.05), bevel=0.0) for dy in (-0.05, 0.0, 0.05)])
    return {'metal': house, 'lit_engine': face, 'cold': vanes}


def rails(z, d):
    """Two steel rails on a joint's end face at z, standing d along z into the next piece."""
    row = M.row_at(M.BLADE, z)
    _, w, keel, mid, ridge = row
    bars = []
    for y in (keel + (mid - keel) * 0.55, mid + (ridge - mid) * 0.25):
        bars.append(kit.box(0.05, 0.035, abs(d) * 2, at=(M.BLADE_X, y, z), bevel=0.004))
    return kit.join(*bars)


PIECES = [  # (node, z from, z to, collar at the start, collar at the end, slot)
    ('blade_upper', M.BLADE[0][0], M.BLADE_JOIN, False, True, M.SLOTS['upper']),
    ('blade_lower', M.BLADE_JOIN, M.BLADE_SLIDE, True, True, M.SLOTS['lower']),
    ('blade_slide', M.BLADE_SLIDE, M.BLADE[-1][0], True, False, None),
]


def side():
    """The left blade's pieces: {node: [(paint, bmesh)]}."""
    made = {}
    for node, lo, hi, c_lo, c_hi, slot in PIECES:
        parts = []
        b = body(lo, hi, c_lo, c_hi)
        p = plates(lo, hi, slot)
        for cut in p.pop('cut'):
            b = kit.carve(b, cut)
        parts.append(('blue_edge', b))
        for paint, shapes in p.items():
            if shapes:
                parts.append((paint, kit.join(*shapes)))
        if c_hi:
            parts.append(('steel', rails(hi, 0.012)))
        if node == 'blade_upper':
            parts += [(paint, bm) for paint, bm in diffuser().items()]
        made[node] = parts
    return made


def build(stand):
    left = side()
    for node, parts in left.items():
        for paint, bm in parts:
            right = kit.mirror(kit.copy(bm))
            smooth = SMOOTH.get(paint, 10)
            stand.add(node + '_l', paint, bm, smooth=smooth)
            stand.add(node + '_r', paint, right, smooth=smooth)
