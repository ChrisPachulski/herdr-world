# The Rocinante's armoured body for her Blender hull (part 'armour', node 'body'): everything that
# is armour plate between y = M.TAIL (2.94) and y = M.NOSE (17.74). Frame: measures.py's, she stands
# on her tail: +y the NOSE, deck y = 0, +z DORSAL, -x PORT (the airlock's side), +x starboard.
#
# What it builds:
# - eight closed slabs, one per face of the eight-faced section (M.facet faces 0..7), 0.25 m thick,
#   their outer surface on M.facet(N, y, u, 0) or a few cm proud of it at the shoulders, rows at
#   M.BENDS, each painted 'skin_N' so the page lays its drawn atlas (tile courses, the name band,
#   the pinstripes, the red bow, the aft panels, wear) on them by (face, y, u);
# - a crisp two-stage shoulder at every step of the tower (held wide section, slope, a 3.5 cm lip,
#   slope), always outside the straight slope between the SKIN rows;
# - the RAISED blocks as deep solids with steep cheeks, clipped corners and bevelled edges, in their
#   face's skin paint; a second inner step (a framed, clipped-corner panel) on the engineering
#   block's panels on every face and on the name block;
# - openings with wall thickness, depth and a framed rim: the doorway (walls only), the dorsal cargo
#   well (walls only), the flank bays and handrail trenches (floored), the bow well (floored);
# - end caps at the tail ('frame') and the nose ('tread'); under the tail cap the thrust structure
#   (frame 03): a hub, a thrust ring over the bell's top, eight radial ribs toward the cage's top
#   nodes, four tank domes; fastener heads round the bays and the well.
#
# For the page:
# - every 'skin_N' piece lies on M.facet(N, y, u, off) with off >= 0 (blocks: off = proud on top), so
#   the atlas is laid by (face, y, u) as today; nothing that is not armour uses a skin paint;
# - faces left flat for the drawn livery: the name block's top on PORT and STARBOARD (y 10.66 to
#   12.86, u 0.28 to 0.98, 0.28 proud, facing +-x; its inner panel stands 0.022 more, inset 0.2 m); the pinstripe lines on flanks and dorsal (no
#   relief crosses u 0.25 to 0.76 on the flanks outside the blocks and recesses measures.py names);
#   the bow block (y 15.74 to 17.74, the slabs and the 0.09 chamfer panels only); the aft flank
#   panels (y 3.43 to 5.45: the RAISED panels' flat tops); the strip over the doorway (PORT y 5.40
#   to 5.42 under the overhang, whose underside faces -y); the dorsal face near y 13.7;
# - the doorway: PORT, y 3.3 to 5.4, |z| <= 0.62, walls 0.55 deep from x -2.75, no floor or back;
# - the cargo well: centre (0.56, 6.68), 1.37 x 1.62, 0.91 deep under z 2.08, walls only, no lid;
# - the flank bays' floors BAY_DEPTH 0.45 under the face (M.BAY says 0.29: BAY_HARDWARE at off
#   -0.244 now stands 0.2 m off the floor, room for layered machinery), trench floors 0.35 under.
import math

import bmesh
from mathutils import Vector

import kit
import measures as M

THICK = 0.25                                                # the slabs' thickness
LEDGE = 0.05                                                # a shoulder's held height before the ledge
LIP = 0.035                                                 # the held lip between a step's two stages
BAY_DEPTH = 0.45                                            # the flank bays sunk deep for layered machinery (M.BAY 0.29)
TRENCH_DEPTH = 0.35                                         # the handrail trenches likewise (M.TRENCH 0.13)
SKIN_PAINT = ['skin_%d' % f for f in range(8)]


# ---- the section, with shoulders ---------------------------------------------------------------
def _rows():
    """The slabs' rows as (y, source y, grow): the section of 'source y' grown by 'grow' put at y.
    Every step of the tower is a two-stage staircase that stays outside the straight slope between
    its rows (so off >= 0 for the atlas): the wide section held LEDGE, a short slope to the halfway
    section, a LIP of it held, a short slope to the narrow section (mirrored for a growing step)."""
    rows = []
    sk = M.SKIN
    for i, row in enumerate(sk):
        y = row[0]
        rows.append((y, y, 0.0))
        if i + 1 < len(sk) and 0.15 < sk[i + 1][0] - y < 0.6 and abs(sk[i + 1][1] - row[1]) > 0.2 and 3.0 < y < 16.0:
            y1 = sk[i + 1][0]
            g = y1 - y
            mid = y + g / 2                                 # the source of the halfway section
            run = (g - LEDGE - LIP) / 2                     # each of the two short slopes
            if sk[i + 1][1] < row[1]:                       # stepping in: hold wide, slope, lip, slope
                rows.append((y + LEDGE, y, 0.0))
                rows.append((y + LEDGE + run, mid, 0.0))
                rows.append((y + LEDGE + run + LIP, mid, 0.0))
            else:                                           # stepping out: slope, lip, slope, hold wide
                rows.append((y + run, mid, 0.0))
                rows.append((y + run + LIP, mid, 0.0))
                rows.append((y1 - LEDGE, y1, 0.0))
    return sorted(rows)


ROWS = _rows()
ROW_YS = [r[0] for r in ROWS]


def _fp(face, row, u, off):
    """A point on face at a row (y, source y, grow), u across, off out along the face's normal."""
    y, src, grow = row
    pts = M.corners(src, grow)
    x, z = pts[face]
    x1, z1 = pts[(face + 1) % 8]
    dx, dz = x1 - x, z1 - z
    length = math.hypot(dx, dz)
    return (x + dx * u - dz / length * off, y, z + dz * u + dx / length * off)


def _width(face, y):
    a, b = Vector(M.facet(face, y, 0.0)), Vector(M.facet(face, y, 1.0))
    return (a - b).length


# ---- solids ------------------------------------------------------------------------------------
def _loft(rings, cap=True):
    """A closed solid through rings of points (each the same count, each a closed loop)."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(rings[0])
    for a, b in zip(vs, vs[1:]):
        for k in range(n):
            bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    if cap:
        bm.faces.new(vs[0])
        bm.faces.new(list(reversed(vs[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _span(y0, y1):
    return [y0] + [y for y in ROW_YS if y0 + 1e-3 < y < y1 - 1e-3] + [y1]


def _facet_solid(face, y0, y1, u0, u1, lo, hi):
    """A solid on face over y0..y1, u0..u1, from off lo to off hi, following the facet's bends."""
    return _loft([[M.facet(face, y, u0, lo), M.facet(face, y, u1, lo), M.facet(face, y, u1, hi), M.facet(face, y, u0, hi)] for y in _span(y0, y1)])


def _slab(face):
    rings = []
    for row in ROWS:
        hw, zf, zb, c = M.outer(row[1])
        t = min(THICK, 0.4 * min(hw, (zf - zb) / 2))
        rings.append([_fp(face, row, 0.0, 0.0), _fp(face, row, 1.0, 0.0), _fp(face, row, 1.0, -t), _fp(face, row, 0.0, -t)])
    return _loft(rings)


def _bevel_top(bm, width, base_off_test):
    """Bevels the edges that are not on the buried base."""
    edges = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > math.radians(25)
             and not all(base_off_test(v) for v in e.verts)]
    if edges:
        bmesh.ops.bevel(bm, geom=edges, offset=width, segments=1, affect='EDGES', profile=0.5, clamp_overlap=True)
    return bm


def _block(face, y0, y1, u0, u1, proud, sink=0.07, clip=0.16, slope=68.0, bevel=0.02):
    """A raised block: a clipped-corner outline sunk under the face, steep cheeks up to a top
    proud of it, every exposed edge bevelled."""
    ym = (y0 + y1) / 2
    w = _width(face, ym) * (u1 - u0)
    h = y1 - y0
    c = clip * min(w, h)
    inset = min(proud / math.tan(math.radians(slope)), 0.3 * min(w, h))

    ys = _span(y0 + c, y1 - c)                              # the sides' rows: the base's, squeezed for the top
    full = max(1e-6, y1 - y0 - 2 * c)

    def ring(off, ins):
        a0, a1, b0, b1 = y0 + ins, y1 - ins, u0, u1
        side = [a0 + c + (y - y0 - c) * (a1 - a0 - 2 * c) / full for y in ys]
        ring_uy = []
        wid = lambda y: max(1e-3, _width(face, y))
        du = lambda y, m: m / wid(y)
        ins_u = lambda y: du(y, ins)
        cu = lambda y: du(y, c)
        ring_uy.append((b0 + ins_u(a0) + cu(a0), a0))
        ring_uy.append((b1 - ins_u(a0) - cu(a0), a0))
        for y in side:
            ring_uy.append((b1 - ins_u(y), y))
        ring_uy.append((b1 - ins_u(a1) - cu(a1), a1))
        ring_uy.append((b0 + ins_u(a1) + cu(a1), a1))
        for y in reversed(side):
            ring_uy.append((b0 + ins_u(y), y))
        return [M.facet(face, y, u, off) for u, y in ring_uy]

    base = ring(-sink, 0.0)
    top = ring(proud, inset)
    bm = _loft([base, top])
    depth_of = lambda v: (Vector(v.co) - Vector(M.facet(face, v.co.y, 0.5, 0.0))).dot(_normal(face, v.co.y))
    return _bevel_top(bm, bevel, lambda v: depth_of(v) < -0.01)


def _normal(face, y):
    a, b = Vector(M.facet(face, y, 0.5, 0.0)), Vector(M.facet(face, y, 0.5, 1.0))
    return (b - a).normalized()


def _puck(at, normal, r=0.02, h=0.025, n=8):
    """A fastener head: an n-sided disc on a surface, sunk half its height."""
    nrm = Vector(normal).normalized()
    side = nrm.orthogonal().normalized()
    other = nrm.cross(side)
    base = Vector(at) - nrm * h * 0.5
    rings = [[base + nrm * dh + (side * math.cos(k * math.tau / n) + other * math.sin(k * math.tau / n)) * rr for k in range(n)] for dh, rr in ((0, r), (h, r * 0.8))]
    return _loft(rings)


# ---- openings ----------------------------------------------------------------------------------
def _u_of(face, y, along):
    """u on face at y nearest a point given by (x, z)."""
    a, b = Vector(M.facet(face, y, 0.0)), Vector(M.facet(face, y, 1.0))
    p = Vector((along[0], y, along[1]))
    return (p - a).dot(b - a) / (b - a).length_squared


def _opening(stand, slabs, face, y0, y1, u0, u1, depth, floor, rim=0.05, wall=0.035, studs=0):
    """Cuts an opening into a face's slab and lines it: walls of 'frame', a floor of 'void' (when
    floor), a framed rim 2 cm proud round its mouth, and studs fastener heads on the rim."""
    slabs[face] = kit.carve(slabs[face], _facet_solid(face, y0, y1, u0, u1, -depth - 0.4, 0.3))
    ym = (y0 + y1) / 2
    wid = _width(face, ym)
    du, dr = wall / wid, rim / wid
    lo = -depth - (0.03 if floor else 0.0)
    for (a0, a1, b0, b1) in ((y0, y1, u0, u0 + du), (y0, y1, u1 - du, u1), (y0, y0 + wall, u0 + du, u1 - du), (y1 - wall, y1, u0 + du, u1 - du)):
        stand.add('body', 'frame', _facet_solid(face, a0, a1, b0, b1, lo, -0.004))
    if floor:
        stand.add('body', 'void', _facet_solid(face, y0 + wall, y1 - wall, u0 + du, u1 - du, -depth - 0.03, -depth))
    rim_parts = [_facet_solid(face, y0 - rim, y1 + rim, u0 - dr, u0 + du, -0.02, 0.02),
                 _facet_solid(face, y0 - rim, y1 + rim, u1 - du, u1 + dr, -0.02, 0.02),
                 _facet_solid(face, y0 - rim, y0 + wall, u0 + du, u1 - du, -0.02, 0.019),
                 _facet_solid(face, y1 - wall, y1 + rim, u0 + du, u1 - du, -0.02, 0.019)]
    rimbm = kit.join(*rim_parts)
    stand.add('body', 'frame', _bevel_top(rimbm, 0.006, lambda v: False))
    if studs:
        pts = []
        per = max(1, studs // 4)
        for k in range(per):
            t = (k + 0.5) / per
            yy = y0 - rim * 0.45 + (y1 - y0 + rim * 0.9) * t
            pts += [(yy, u0 - dr * 0.45), (yy, u1 + dr * 0.45)]
            uu = u0 + (u1 - u0) * t
            pts += [(y0 - rim * 0.45, uu), (y1 + rim * 0.45, uu)]
        heads = [_puck(M.facet(face, yy, uu, 0.02), _normal(face, yy), r=0.013, h=0.018) for yy, uu in pts]
        stand.add('body', 'alloy', kit.join(*heads))


def _framed(face, y0, proud):
    """The RAISED blocks that take a framed inner panel: the chamfer panels of the step and the crew
    block, the starboard overhang and the ventral block under the neck. The name blocks, the port
    overhang (the airlock sign), the aft panels, the bow, the dorsal block (DORSAL_FRAME), the
    ventral pod (BELLY_HATCH) and the dorsal block near the small name stay flat for the page."""
    if face in M.CHAMFERS:
        return 6.0 < y0 < 13.0
    return (face, round(y0, 2)) in ((M.STARBOARD, 5.42), (M.VENTRAL, 14.02))


def _inner_step(face, y0, y1, u0, u1, proud, frame=0.07, rise=0.022):
    """A second step on a raised block: a clipped-corner panel 'rise' proud of the block's top,
    inset 'frame' metres inside the top's edge, so the block reads as a framed rim round a panel.
    Its top stays on M.facet(face, y, u, proud + rise) so the drawn livery lies on it."""
    wid = _width(face, (y0 + y1) / 2)
    edge = proud / math.tan(math.radians(68.0)) + 0.02      # the block's top edge inside its outline
    m = edge + frame
    if y1 - y0 < 4 * m or (u1 - u0) * wid < 4 * m:
        return None
    du = m / wid
    return _block(face, y0 + m, y1 - m, u0 + du, u1 - du, proud + rise, sink=rise + 0.03, clip=0.18, slope=60.0, bevel=0.01)


def _thrust_frame(stand):
    """The thrust structure under the tail cap (frame 03): a hub, a thrust ring over the bell's
    top, eight radial ribs out to the cage's top nodes and four tank domes inside the ring."""
    yc = M.TAIL - 0.025                                     # just inside the cap's underside
    top_r = M.BELL['top_r']
    parts = [kit.cylinder(0.42, 0.14, at=(0, yc - 0.05, 0), segments=20, bevel=0.015)]
    ring = kit.lathe([(top_r - 0.09, yc - 0.16), (top_r + 0.09, yc - 0.16), (top_r + 0.09, yc + 0.01), (top_r - 0.09, yc + 0.01)], segments=32, closed=True)
    stand.add('body', 'alloy', ring)
    domes = []
    for sx in (-1, 1):
        for sz in (-1, 1):
            d = kit.lathe([(0.0, yc - 0.27), (0.2, yc - 0.24), (0.33, yc - 0.15), (0.4, yc - 0.03), (0.4, yc + 0.01), (0.0, yc + 0.01)], segments=16)
            domes.append(kit.move(d, sx * 0.72, 0.0, sz * 0.72))
            domes.append(kit.move(kit.lathe([(0.37, yc - 0.06), (0.45, yc - 0.06), (0.45, yc + 0.01), (0.37, yc + 0.01)], segments=16, closed=True), sx * 0.72, 0.0, sz * 0.72))
    stand.add('body', 'edge', kit.join(*domes))
    ribs = []
    for nx, nz in M.CAGE_HULL:
        r = math.hypot(nx, nz)
        ax, az = nx / r, nz / r                             # the rib's direction
        px, pz = -az, ax                                    # across it
        rings = []
        for rr, d, w in ((0.38, 0.13, 0.09), (top_r, 0.15, 0.09), (r * 0.8, 0.07, 0.07)):
            cx, cz = ax * rr, az * rr
            rings.append([(cx - px * w / 2, yc + 0.01, cz - pz * w / 2), (cx + px * w / 2, yc + 0.01, cz + pz * w / 2),
                          (cx + px * w / 2, yc - d, cz + pz * w / 2), (cx - px * w / 2, yc - d, cz - pz * w / 2)])
        ribs.append(_loft(rings))
    parts += ribs
    stand.add('body', 'frame', kit.join(*parts))


def build(stand):
    slabs = {f: _slab(f) for f in range(8)}

    # the doorway in PORT: walls 0.55 deep, no floor, a framed rim
    # cut a wall's thickness wider and lower than the doorway, so its lining leaves |z| <= half and the
    # sill at y0 clear for the feet and the eye; the head stays at y1, under the overhang
    yd = (M.DOOR['y0'] + M.DOOR['y1']) / 2
    lining = 0.05
    ux0 = _u_of(M.PORT, yd, (-2.75, -M.DOOR['half'] - lining))
    ux1 = _u_of(M.PORT, yd, (-2.75, M.DOOR['half'] + lining))
    _opening(stand, slabs, M.PORT, M.DOOR['y0'] - lining, M.DOOR['y1'], min(ux0, ux1), max(ux0, ux1), M.DOOR_DEPTH, False, rim=0.06, wall=lining)

    # the dorsal cargo well: walls only, no lid
    ch = M.CARGO_HATCH
    cy0, cy1 = ch['y'] - ch['length'] / 2, ch['y'] + ch['length'] / 2
    ca = _u_of(M.DORSAL, ch['y'], (ch['x'] - ch['width'] / 2, ch['z']))
    cb = _u_of(M.DORSAL, ch['y'], (ch['x'] + ch['width'] / 2, ch['z']))
    _opening(stand, slabs, M.DORSAL, cy0, cy1, min(ca, cb), max(ca, cb), ch['depth'], False, studs=16)

    # the flank bays (floored, deepened), the handrail trenches, the bow well
    for f in (M.PORT, M.STARBOARD):
        b = M.BAY
        _opening(stand, slabs, f, b['y0'], b['y1'], b['u0'], b['u1'], BAY_DEPTH, True, studs=16)
        t = M.TRENCH
        _opening(stand, slabs, f, t['y0'], t['y1'], t['u0'], t['u1'], TRENCH_DEPTH, True, rim=0.03, wall=0.025)
    w = M.BOW_WELL
    _opening(stand, slabs, M.DORSAL, w['y0'], w['y1'], w['u0'], w['u1'], w['depth'], True, rim=0.03, wall=0.03)

    for f, bm in slabs.items():
        stand.add('body', SKIN_PAINT[f], bm)

    # the raised blocks: deep, clipped, bevelled
    for faces, y0, y1, u0, u1, proud in M.RAISED:
        for f in faces:
            stand.add('body', SKIN_PAINT[f], _block(f, y0, y1, u0, u1, proud))
            if f in M.CHAMFERS and y0 < 4.0:                # the engineering block's panels: a second inner step (frame 03)
                stand.add('body', SKIN_PAINT[f], _block(f, y0 + 0.35, y1 - 0.35, u0 + 0.22, u1 - 0.22, proud + 0.05, clip=0.2, bevel=0.015))
            elif y0 < 4.0 or (f in (M.PORT, M.STARBOARD) and round(y0, 2) == 10.66):
                inner = _inner_step(f, y0, y1, u0, u1, proud)   # the aft panels and the name block: a framed inner panel
                if inner:
                    stand.add('body', SKIN_PAINT[f], inner)
            elif _framed(f, y0, proud):                     # blocks with no livery or fitting on top: a framed inner panel
                mu = 0.09 * (u1 - u0) + 0.06 / max(0.2, _width(f, (y0 + y1) / 2))
                stand.add('body', SKIN_PAINT[f], _block(f, y0 + 0.12, y1 - 0.12, u0 + mu, u1 - mu, proud + 0.025, sink=proud * 0.5 + 0.02, clip=0.2, bevel=0.012))

    # the engineering block's dorsal and ventral sub-plates: real 1 cm steps at their joints
    for f in (M.DORSAL, M.VENTRAL):
        for a0, a1 in ((3.26, 4.37), (4.43, 5.58)):
            for b0, b1 in ((0.05, 0.495), (0.505, 0.95)):
                plate = _facet_solid(f, a0, a1, b0, b1, -0.03, 0.01)
                stand.add('body', SKIN_PAINT[f], _bevel_top(plate, 0.005, lambda v: False))

    # end caps
    for y, grow, h, paint in ((M.TAIL, -0.04, 0.07, 'frame'), (M.NOSE, -0.02, 0.06, 'tread')):
        ring = M.corners(y, grow)
        cap = _loft([[(x, y - h / 2, z) for x, z in ring], [(x, y + h / 2, z) for x, z in ring]])
        stand.add('body', paint, kit.bevel(cap, 0.012))
    _thrust_frame(stand)
