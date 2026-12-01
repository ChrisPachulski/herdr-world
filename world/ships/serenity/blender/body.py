# Serenity's mid-body for her Blender hull: the deep cargo box, the dome over it, the two shuttle
# casings in its shoulders, the gill belt and skirt under the dome's rim, the dome's windows and the
# cargo door's face round a true opening. Node 'body' only. Frame: ship metres, +z the nose, +y up,
# the deck at y 0, +x the port side; angle a round a section: 0 the port side's middle, M.MID the top.
#
# For the page:
#   - NAME_FACE on M.dome_point both sides (a 0.25 to 0.93, z -0.79 to 2.49, its middle about
#     dome_point(0.59, 0.85), facing out and up): left clean, hairline seams only; the roundel and
#     SERENITY sit 3.4 cm off it.
#   - The door's opening: 2.8 wide, 2.6 tall from M.SILL (0, 0.9, 3.5) in the front face, and M.HOLLOW
#     behind it left empty (cut 3 cm larger all round so the page's bay walls stand clear of ours).
#   - The rams' lugs: clevis pins at (+-M.RAM_ACROSS, M.RAM_ANCHOR[0], M.RAM_ANCHOR[1]).
#   - Lamps: M.CROWN_LAMP ('lamp_white'), M.FLANK_LAMPS and M.DOOR_LAMPS ('lamp').
#   - Pylon roots: the flank patch at x 3.06, y 2.82 to 3.63, z -1.12 to 1.71 is left plain.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU, MID, PI = math.tau, math.pi / 2, math.pi
ARMOUR = False                                              # the big flank armour panel: not yet good enough to show


def frange(a, b, step):
    n = max(1, round((b - a) / step))
    return [a + (b - a) * i / n for i in range(n + 1)]


def rings_z(z0, z1, step, extra=()):
    zs = sorted(set([round(z, 4) for z in frange(z0, z1, step)] + [z for z in extra if z0 < z < z1]))
    out = [zs[0]]
    for z in zs[1:]:
        if z - out[-1] > 0.08:
            out.append(z)
    out[-1] = z1
    return out


def arc_angles(lo, hi, dense, sparse):
    """Angles round a section: dense of them over the seen arc lo..hi, sparse over the hidden rest."""
    seen = [lo + (hi - lo) * i / dense for i in range(dense)]
    rest = [hi + (lo + TAU - hi) * i / sparse for i in range(sparse)]
    return [a % TAU for a in seen + rest]


def loft(point, zs, n):
    """A closed solid through rings point(a, z) for z in zs, n round (or a list of angles), capped
    flat with a fan."""
    bm = bmesh.new()
    angles = [TAU * i / n for i in range(n)] if isinstance(n, int) else list(n)
    n = len(angles)
    rings = [[bm.verts.new(point(a, z)) for a in angles] for z in zs]
    for r0, r1 in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
    for ring in (rings[0], rings[-1]):
        c = sum((v.co for v in ring), Vector()) / n
        mid = bm.verts.new(c)
        for i in range(n):
            bm.faces.new((ring[i], ring[(i + 1) % n], mid))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm, angles


def resample(poly, k):
    out = []
    for p, q in zip(poly, poly[1:] + poly[:1]):
        for t in range(k):
            out.append((p[0] + (q[0] - p[0]) * t / k, p[1] + (q[1] - p[1]) * t / k))
    return out


def shrink(poly, d):
    """A polygon in (a, z) moved d toward its centroid (a and z treated alike, near enough)."""
    ca = sum(p[0] for p in poly) / len(poly)
    cz = sum(p[1] for p in poly) / len(poly)
    out = []
    for a, z in poly:
        da, dz = a - ca, z - cz
        l = math.hypot(da, dz) or 1.0
        out.append((a - da / l * d, z - dz / l * d))
    return out


def band(point, outer, inner, top, bottom, top_in=None):
    """A closed ring-shaped solid over the surface point(a, z, out) between two polygons in (a, z):
    its top top proud (top_in at the inner edge), its foot bottom under the skin."""
    top_in = top if top_in is None else top_in
    bm = bmesh.new()
    n = len(outer)
    ot = [bm.verts.new(point(a, z, top)) for a, z in outer]
    it = [bm.verts.new(point(a, z, top_in)) for a, z in inner]
    ob = [bm.verts.new(point(a, z, -bottom)) for a, z in outer]
    ib = [bm.verts.new(point(a, z, -bottom)) for a, z in inner]
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((ot[i], ot[j], it[j], it[i]))
        bm.faces.new((ib[i], ib[j], ob[j], ob[i]))
        bm.faces.new((ob[i], ob[j], ot[j], ot[i]))
        bm.faces.new((it[i], it[j], ib[j], ib[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def patch(point, poly, top, bottom, chamfer=0.02, k=3, rings=2):
    """A filled plate over the surface inside poly (a, z): chamfered rim, a fan to the middle."""
    poly = resample(poly, k)
    bm = bmesh.new()
    ca = sum(p[0] for p in poly) / len(poly)
    cz = sum(p[1] for p in poly) / len(poly)
    n = len(poly)
    c = min(0.3, chamfer * 4)
    scales = [1.0, 1.0 - c] + [(1.0 - c) * (1.0 - i / rings) for i in range(1, rings)]
    heights = [top * 0.45] + [top] * rings
    tops = [[bm.verts.new(point(ca + (a - ca) * s, cz + (z - cz) * s, h)) for a, z in poly] for s, h in zip(scales, heights)]
    foot = [bm.verts.new(point(a, z, -bottom)) for a, z in poly]
    c_top = bm.verts.new(point(ca, cz, top))
    c_bot = bm.verts.new(point(ca, cz, -bottom))
    for i in range(n):
        j = (i + 1) % n
        for r0, r1 in zip(tops, tops[1:]):
            bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
        bm.faces.new((tops[-1][i], tops[-1][j], c_top))
        bm.faces.new((foot[j], foot[i], c_bot))
        bm.faces.new((foot[i], foot[j], tops[0][j], tops[0][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def mirrored(bm):
    c = kit.copy(bm)
    kit.mirror(c, 'x')
    return kit.join(bm, c)


def normal_of(point, a, z):
    p = Vector(point(a, z, 0.0))
    return (Vector(point(a, z, 1.0)) - p).normalized(), p


def placed(shape, point, a, z, up=(0, 1, 0), lift=0.0):
    n, p = normal_of(point, a, z)
    if isinstance(shape, dict):
        shipkit.place_all(shape, p + n * lift, n, up)
    else:
        shipkit.place(shape, p + n * lift, n, up)
    return shape


def add_both(stand, paint, bm):
    stand.add('body', paint, mirrored(bm))


def in_name(a, z, pad=0.12):
    na, nz = M.NAME_FACE['a'], M.NAME_FACE['z']
    a = a if a <= MID else PI - a
    return na[0] - pad < a < na[1] + pad and nz[0] - pad < z < nz[1] + pad


def dome(a, z, out=0.0):
    return M.dome_point(a, z, out)


def cargo(a, z, out=0.0):
    return M.cargo_point(a, z, out)


def cargo_a_for_x(x, z, lo=-MID, hi=-0.2):
    """The angle on the cargo's underside (port) whose point has this x."""
    for _ in range(40):
        m = (lo + hi) / 2
        if cargo(m, z)[0] < x:
            lo = m
        else:
            hi = m
    return (lo + hi) / 2


def build(stand):
    # ---- the cargo box -----------------------------------------------------------------------
    czs = rings_z(M.BODY_AFT_Z, M.BODY_FACE_Z, 0.78, extra=(2.35, 3.2))
    box, cang = loft(cargo, czs, arc_angles(PI - 1.0, TAU + 1.0, 34, 3))    # the top, inside the dome, is never seen
    hollow = kit.box(M.HOLLOW['wide'] + 0.06, M.HOLLOW['high'] + 0.06, M.HOLLOW['deep'] - 0.32,
                     at=(0, M.SILL[1] + M.HOLLOW['high'] / 2, M.SILL[2] - 0.35 - (M.HOLLOW['deep'] - 0.32) / 2), bevel=0.0)
    box = kit.carve(box, hollow)
    door = kit.box(2 * M.DOOR_HALF, M.DOOR_HIGH, 0.9, at=(0, M.SILL[1] + M.DOOR_HIGH / 2, M.SILL[2] - 0.2), bevel=0.0)
    box = kit.carve(box, door)
    belly = kit.copy(box)
    bmesh.ops.delete(box, geom=[f for f in box.faces if f.calc_center_median().y < 1.0], context='FACES')
    bmesh.ops.delete(belly, geom=[f for f in belly.faces if f.calc_center_median().y >= 1.0], context='FACES')
    stand.add('body', 'hull', box)
    stand.add('body', 'belly', belly)

    # ---- the dome ------------------------------------------------------------------------------
    w = M.DOME_WINDOW
    dzs = rings_z(-4.48, M.BODY_FACE_Z, 0.85, extra=(w['z'][0], w['z'][1], w['bar_z'], -0.79, 2.49))
    shell, dang = loft(dome, dzs, arc_angles(-0.6, PI + 0.6, 40, 4))    # its underside, inside the box, is never seen
    stand.add('body', 'hull', shell)
    dsurf = M.skin(dome)
    us = [MID - a for a in dang] + [MID - a - TAU for a in dang] + [MID - a + TAU for a in dang]
    top_u = MID - M.NAME_FACE['a'][1] - 0.04                # the top's panels may take tones: the name's face may not
    for (u0, u1), seed, tn, ps in (((-top_u, top_u), 11, 0.18, (1.05, 0.95)), ((top_u, MID + 0.45), 12, 0.0, (1.8, 1.6)),
                                   ((-MID - 0.45, -top_u), 13, 0.0, (1.8, 1.6))):
        sk = shipkit.seamed(dsurf, u0, u1, -4.3, 3.3, grid=(us, dzs), panel_size=ps,
                            width=M.SEAM_WIDTH, seed=seed, tones=tn)
        stand.add('body', 'seam', sk['seams'])
        if tn:
            stand.add('body', 'plate', sk['tones'])
    ribbons = []                                            # bright lap edges along a few panel joints
    for a, (z0, z1) in ((1.2, (-4.0, -0.9)), (1.95, (-2.0, 1.4)), (1.45, (-4.1, -2.35))):
        line = [v for v in dzs if z0 <= v <= z1]
        ribbons.append(shipkit._strip(dsurf, line, MID - a, False, 0.011, 0.0045))
    for z, (a0, a1) in ((-2.35, (0.95, 1.6)), (-0.88, (1.1, 1.9)), (1.4, (1.05, 1.5))):
        line = [MID - a for a in dang if a0 <= a <= a1][::-1]
        if len(line) > 1:
            ribbons.append(shipkit._strip(dsurf, line, z, True, 0.011, 0.0045))
    add_both(stand, 'silver', kit.join(*ribbons))

    # ---- the cargo box's skin --------------------------------------------------------------------
    csurf = M.skin(cargo)
    cus = [MID - a for a in cang] + [MID - a - TAU for a in cang] + [MID - a + TAU for a in cang]
    def rivet_ok(p):
        pylon = abs(p.x) > 2.8 and 2.6 < p.y < 3.85 and -1.4 < p.z < 2.0
        return 1.0 < p.y < 3.2 and not pylon and p.z < 3.3
    for (u0, u1), seed in (((0.75, 2.6), 3), ((-2.6, -0.75), 4)):
        cs = shipkit.seamed(csurf, u0, u1, -4.2, 3.0, grid=(cus, czs), panel_size=(1.1, 1.05), width=M.SEAM_WIDTH,
                            seed=seed, tones=0.12, rivets=rivet_ok, pitch=1.5, rivet_r=0.009)
        stand.add('body', 'seam', cs['seams'])
        stand.add('body', 'plate', cs['tones'])
        stand.add('body', 'iron', cs['rivets'])

    # ---- dome windows: deep faceted frame, glass set back, one mullion ---------------------------
    win = [(0.19, -3.66), (0.19, -0.84), (0.68, -0.84), (0.68, -3.0), (0.47, -3.66)]
    win = [(0.19, -3.5), (0.21, -0.9), (0.66, -0.84), (0.68, -2.95), (0.52, -3.62), (0.24, -3.66)]
    outer = resample(shrink(win, -0.13), 2)
    mid = resample(win, 2)
    inner = resample(shrink(win, 0.05), 2)
    frame = band(dome, outer, mid, 0.24, 0.04, top_in=0.21)        # thick faceted frame, chamfered to its inner edge
    ret = band(dome, mid, inner, 0.21, 0.04, top_in=0.05)         # the return falls 16 cm to the glass
    glass = patch(dome, shrink(win, 0.02), 0.03, 0.04, chamfer=0.01, k=2, rings=1)
    mull = shipkit.beam(dome(0.2, w['bar_z'], 0.07), dome(0.67, w['bar_z'], 0.07), 0.05, square=True)
    gsurf = M.skin(lambda a, z, out=0.0: dome(a, z, out + 0.03))
    grid = []                                               # the pane's fine grid of small squares
    for a, (z0, z1) in ((0.33, (-3.5, -0.9)), (0.47, (-3.45, -0.88)), (0.59, (-3.2, -0.87))):
        grid.append(shipkit._strip(gsurf, frange(z0, z1, 0.6), MID - a, False, 0.012, 0.008))
    for z, (a0, a1) in ((-3.1, (0.21, 0.62)), (-2.8, (0.21, 0.66)), (-2.05, (0.21, 0.67)), (-1.65, (0.21, 0.67)), (-1.25, (0.21, 0.67))):
        grid.append(shipkit._strip(gsurf, [MID - a for a in frange(a1, a0, 0.12)], z, True, 0.012, 0.008))
    add_both(stand, 'plate', frame)
    add_both(stand, 'iron', kit.join(ret, mull, *grid))
    add_both(stand, 'glass', glass)

    # ---- gill belt under the dome's rim: dark recess, nine vanes, two rails -----------------------
    zb0, zb1 = -3.9, 1.35
    back = patch(cargo, [(0.28, zb0), (0.28, zb1), (0.78, zb1), (0.78, zb0)], 0.02, 0.02, chamfer=0.004, k=2, rings=1)
    add_both(stand, 'duct', back)
    floor_ = patch(cargo, [(0.12, zb0), (0.12, zb1), (0.3, zb1), (0.3, zb0)], 0.05, 0.02, chamfer=0.01, k=2, rings=1)
    add_both(stand, 'dark', floor_)
    vanes, vdark = [], []                                   # stepped rectangular vent blocks, upright, 0.5 m apart
    for i in range(9):
        z = -3.14 + 0.5 * i
        if z > -0.75:
            continue                                        # the shuttle casing covers the belt forward of here
        for k, (a, h, d, rise) in enumerate(((0.66, 0.42, 0.34, 0.20), (0.42, 0.36, 0.26, 0.12))):
            n, p = normal_of(cargo, a, z)
            blk = kit.box(h, 0.2, d, bevel=0.0)             # h round the section, 0.2 along z, d out of the box
            shipkit.place(blk, p + n * (rise - d / 2 + 0.09), n, up=(0, 0, 1))
            (vanes if k == 0 else vdark).append(blk)
    rails = [shipkit.beam(dome(-0.38, zb0 + 0.1, 0.0), dome(-0.38, zb1 - 0.1, 0.0), 0.03, square=True),
             shipkit.beam(cargo(0.5, zb0 + 0.1, 0.12), cargo(0.5, zb1 - 0.1, 0.12), 0.025, square=True)]
    add_both(stand, 'plate', kit.join(*vanes))
    add_both(stand, 'duct', kit.join(*vdark))
    add_both(stand, 'iron', kit.join(*rails))

    # ---- skirt: five stepped segments under the dome's rim --------------------------------------
    joints = [-3.66, -2.42, -0.84, 0.52, 1.56, 2.72]
    segs = []
    for i, (z0, z1) in enumerate(zip(joints, joints[1:])):
        rise = 0.05 + 0.035 * (i % 2)
        segs.append(patch(dome, [(-0.5, z0 + 0.03), (-0.5, z1 - 0.03), (0.02, z1 - 0.03), (0.02, z0 + 0.03)], rise, 0.03,
                          chamfer=0.015, k=2, rings=1))
    add_both(stand, 'plate', kit.join(*segs))

    # ---- shuttle casings -------------------------------------------------------------------------
    szs = rings_z(-0.63, 2.99, 0.8, extra=(1.54, 2.42))
    sang = [TAU * (i + 0.5) / 12 for i in range(12)]
    sc = sum((Vector(M.shuttle_point(1, a, 2.99)) for a in sang), Vector()) / 12
    def spod(a, z):                                         # the casing, faceted, closing forward in a flat chisel nose
        if z <= 2.99:
            return M.shuttle_point(1, a, z)
        p = Vector(M.shuttle_point(1, a, 2.99)) - sc
        return (sc.x + p.x * 0.72, sc.y + p.y * 0.38 - 0.06, z)
    sh, _ = loft(spod, szs + [3.27], sang)
    add_both(stand, 'hull', sh)
    sw = M.SHUTTLE_WINDOW
    spt = lambda a, z, out=0.0: M.shuttle_point(1, a, z, out)
    swin = [(sw['a'][0], sw['z'][0]), (sw['a'][0], sw['z'][1]), (sw['a'][1], sw['z'][1] - 0.15), (sw['a'][1], sw['z'][0])]
    add_both(stand, 'iron', band(spt, resample(shrink(swin, -0.05), 2), resample(swin, 2), 0.035, 0.02))
    add_both(stand, 'glass', patch(spt, swin, 0.012, 0.02, chamfer=0.01, k=2, rings=1))

    # ---- flank armour panels ---------------------------------------------------------------------
    corners = [(2.5, 3.9, 3.49), (3.41, 3.71, 1.93), (3.54, 3.37, -1.85), (3.14, 1.51, -3.3), (2.73, 1.09, 2.69), (2.42, 2.38, 3.49)]
    def az(p):
        best = min((((Vector(cargo(a, p[2])) - Vector(p)).length, a) for a in frange(-1.2, 0.9, 0.01)))
        return (best[1], p[2])
    poly = [az(p) for p in corners]
    if ARMOUR:                                              # off: a fan this coarse crumples on the flank's curve
        add_both(stand, 'plate', patch(cargo, poly, 0.05, 0.03, chamfer=0.006, k=2, rings=2))

    # ---- belly hatches ---------------------------------------------------------------------------
    hatch = []
    hz0, hz1 = -0.23 - 2.85, -0.23 + 2.85
    for zc in (0.0,):
        a_in, a_out = cargo_a_for_x(0.76 - 0.725, 0.0, -MID, -0.9), cargo_a_for_x(0.76 + 0.725, 0.0, -MID, -0.9)
        hp = [(a_in, hz0), (a_in, hz1), (a_out, hz1), (a_out, hz0)]
        hatch.append(band(cargo, resample(hp, 1), resample(shrink(hp, 0.06), 1), 0.035, 0.02))
        for z in frange(hz0 + 1.9, hz1 - 1.9, 1.9):
            hatch.append(shipkit.beam(cargo(a_in + 0.02, z, 0.015), cargo(a_out - 0.02, z, 0.015), 0.025, square=True))
        for z in (hz0 + 0.6, hz1 - 0.6):
            hb = kit.box(0.12, 0.08, 0.3, bevel=0.0)
            hatch.append(placed(hb, cargo, a_out, z, up=(0, 0, 1)))
    add_both(stand, 'iron', kit.join(*hatch))

    # ---- gear bays: framed shallow bays over each leg's top -------------------------------------
    bays, floors = [], []
    for (gz0, gz1) in ((1.7, 2.7), (-4.2, -3.5)):
        a0, a1 = cargo_a_for_x(2.48 - 0.35, (gz0 + gz1) / 2), cargo_a_for_x(2.48 + 0.35, (gz0 + gz1) / 2)
        bp = [(a0, gz0), (a0, gz1), (a1, gz1), (a1, gz0)]
        bays.append(band(cargo, resample(bp, 1), resample(shrink(bp, 0.06), 1), 0.05, 0.02))
    add_both(stand, 'iron', kit.join(*bays))

    # ---- the door's face -------------------------------------------------------------------------
    fz = M.BODY_FACE_Z
    sy, dh, hw = M.SILL[1], M.DOOR_HIGH, M.DOOR_HALF
    beam = kit.box(3.55, 0.3, 0.24, at=(0, sy + dh + 0.15, fz + 0.08), bevel=0.02)
    posts = [kit.box(0.23, dh + 0.1, 0.34, at=(s * (hw + 0.115), sy + dh / 2, fz + 0.11), bevel=0.02) for s in (-1, 1)]
    sill = kit.box(2 * hw + 0.5, 0.14, 0.3, at=(0, sy - 0.08, fz + 0.06), bevel=0.015)
    stand.add('body', 'iron', kit.join(beam, *posts, sill))
    lugs, housings = [], []
    for s in (-1, 1):
        x = s * M.RAM_ACROSS
        y, z = M.RAM_ANCHOR
        housings.append(kit.box(0.5, 0.48, 0.2, at=(x, 3.24, fz + 0.04), bevel=0.0))     # the ram's housing, sunk in the face
        lugs.append(kit.box(0.3, 0.2, 0.05, at=(x, y + 0.03, fz + 0.155), bevel=0.01))     # clevis base plate
        for dx in (-0.07, 0.07):
            lugs.append(kit.box(0.04, 0.15, 0.22, at=(x + dx, y + 0.03, fz + 0.27), bevel=0.0))
        lugs.append(kit.cylinder(0.035, 0.22, at=(x, y + 0.03, fz + 0.3), axis='x', segments=8, bevel=0.0))
    for x in (-1.15, -0.38, 0.38, 1.15):                    # hinge knuckles along the sill
        housings.append(kit.cylinder(0.085, 0.3, at=(x, sy - 0.03, fz + 0.14), axis='x', segments=10, bevel=0.0))
    for x in (-1, 1):                                       # the chamfered surround, 15 cm deep
        housings.append(kit.box(0.46, dh + 0.5, 0.15, at=(x * (hw + 0.25), sy + dh / 2 + 0.1, fz - 0.02), bevel=0.04))
    housings.append(kit.box(2 * hw + 0.95, 0.34, 0.15, at=(0, sy + dh + 0.2, fz - 0.02), bevel=0.04))
    for x, y, z in M.DOOR_LAMPS:                            # the head lamps' bezels
        housings.append(kit.cylinder(0.105, 0.1, at=(x, y, z - 0.04), axis='z', segments=10, bevel=0.0))
    stand.add('body', 'iron', kit.join(*housings))
    stand.add('body', 'silver', kit.join(*lugs))
    plates = [kit.box(0.34, 0.12, 0.02, at=(dx, sy + dh + 0.16, fz + 0.205), bevel=0.004) for dx in (-0.55, 0.55)]
    stand.add('body', 'brass', kit.join(*plates))
    rv = []
    for i in range(22):
        x = -1.65 + 3.3 * i / 21
        rv.append(shipkit._rivet(Vector((x, sy + dh + 0.25, fz + 0.2)), Vector((0, 0, 1)), Vector((1, 0, 0)), 0.014, 0.004))
    for s in (-1, 1):
        for j in range(12):
            rv.append(shipkit._rivet(Vector((s * (hw + 0.115), sy + 0.15 + j * 0.21, fz + 0.28)), Vector((0, 0, 1)), Vector((0, 1, 0)), 0.014, 0.004))
    stand.add('body', 'iron', kit.join(*rv))
    side = []
    for s in (1,):
        x = 2.08
        zf = fz - (x - hw) * 0.29
        n = Vector((0.28, 0, 0.96)).normalized()
        pan = kit.box(1.05, 2.55, 0.26, bevel=0.06)             # an angular armour block, chamfered
        shipkit.place(pan, Vector((2.1, 1.95, zf)) + n * 0.02, n)
        side.append(('plate', pan))
        g = shipkit.grille(0.5, 1.8, slats=4)
        shipkit.place_all(g, Vector((2.08, 1.8, zf)) + n * 0.15, n)
        side += [('iron', g['frame']), ('duct', g['slats']), ('dark', g['back'])]
    for paint, bm in side:
        add_both(stand, paint, bm)

    # ---- neck collar: an iron frame where the neck leaves the dome ------------------------------
    def inside_dome(p):
        r = M.ring_at(M.SHOULDERS, p[2])
        _, cy, hw_, top, bottom, above, below = r
        dy = p[1] - cy
        n = above if dy >= 0 else below
        h = top if dy >= 0 else bottom
        return (abs(p[0]) / hw_) ** n + (abs(dy) / h) ** n < 1.0
    col = []
    na = [MID + (i - 7) * 0.17 for i in range(15)]
    zs_exit = []
    for a in na:
        ze = 3.5
        for z in frange(0.6, 3.5, 0.05):
            if not inside_dome(M.neck_point(a, z, 0.0)):
                ze = z
                break
        zs_exit.append(ze)
    cb = bmesh.new()
    rows = []
    for a, ze in zip(na, zs_exit):
        if ze > 3.4:
            continue
        z0 = ze - 0.1
        z1 = min(ze + 0.22, 3.62)
        rows.append([cb.verts.new(M.neck_point(a, z0, 0.07)), cb.verts.new(M.neck_point(a, z1, 0.07)),
                     cb.verts.new(M.neck_point(a, z1, -0.05)), cb.verts.new(M.neck_point(a, z0, -0.05))])
    for r0, r1 in zip(rows, rows[1:]):
        for k in range(4):
            j = (k + 1) % 4
            cb.faces.new((r0[k], r0[j], r1[j], r1[k]))
    cb.faces.new(rows[0]); cb.faces.new(rows[-1][::-1])
    bmesh.ops.recalc_face_normals(cb, faces=cb.faces)
    stand.add('body', 'iron', cb)

    # ---- small fittings on the dome --------------------------------------------------------------
    fit = []
    for a, z in ((1.08, -3.57), (0.68, -2.57), (2.27, 0.37), (1.86, 1.05)):
        if in_name(a, z, 0.05):
            continue
        fit.append(patch(dome, [(a - 0.06, z - 0.18), (a - 0.06, z + 0.18), (a + 0.06, z + 0.18), (a + 0.06, z - 0.18)],
                         0.012, 0.01, chamfer=0.02, k=1, rings=1))
    add_both(stand, 'plate', kit.join(*fit))
    lat = []
    for a, z in ((1.08, -3.3), (1.34, -1.9), (2.11, -1.5), (0.68, -2.3)):
        lat.append(placed(kit.box(0.09, 0.05, 0.03, bevel=0.0), dome, a, z, up=(0, 0, 1), lift=0.005))
    add_both(stand, 'brass', kit.join(*lat))
    rects = []                                              # small recessed hatches on the crown: a raised lip round each
    for a, z, da, dz in ((1.17, -3.15, 0.06, 0.22), (PI - 1.30, -2.55, 0.09, 0.14), (1.12, -1.45, 0.05, 0.3),
                         (1.22, 0.25, 0.07, 0.25), (PI - 1.36, 1.65, 0.1, 0.16)):
        r = [(a - da, z - dz), (a - da, z + dz), (a + da, z + dz), (a + da, z - dz)]
        rects.append(band(dome, r, shrink(r, 0.025), 0.012, 0.01, top_in=0.003))
    stand.add('body', 'seam', kit.join(*rects))             # one set, spread over both sides of the crown

    # ---- lamps -----------------------------------------------------------------------------------
    cl = M.CROWN_LAMP
    n, p = normal_of(dome, cl['a'], cl['z'])
    housing = kit.cylinder(0.2, 0.08, at=(0, 0.0, 0), axis='y', segments=16, bevel=0.0, r2=0.16)
    shipkit.place(kit.turn(housing, 'x', 90) or housing, p, n)
    stand.add('body', 'iron', housing)
    lens = kit.ball(cl['r'], segments=14, rings=5, squash=(1, 1, 0.55))
    shipkit.place(lens, p + n * 0.04, n)
    stand.add('body', 'lamp_white', lens)
    fl = M.FLANK_LAMPS
    hs, ls = [], []
    for z in fl['z']:
        n, p = normal_of(cargo, fl['a'], z)
        h = kit.cylinder(fl['r'] * 1.6, 0.05, axis='z', segments=6, bevel=0.0)
        shipkit.place(h, p, n)
        hs.append(h)
        l = kit.ball(fl['r'], segments=8, rings=3, squash=(1, 1, 0.6))
        shipkit.place(l, p + n * 0.03, n)
        ls.append(l)
    add_both(stand, 'iron', kit.join(*hs))
    add_both(stand, 'lamp', kit.join(*ls))
    dl = []
    for x, y, z in M.DOOR_LAMPS:
        dl.append(kit.ball(0.07, at=(x, y, z), segments=10, rings=4, squash=(1, 1, 0.6)))
    stand.add('body', 'lamp', kit.join(*dl))
