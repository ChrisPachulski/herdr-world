# Spindle's aft part: the foil-wrapped aft spine with its ring frames and SP-09 placards, the
# flared skirt into the flat tail ring, the tail face as a closed ribbed and bolted thrust wall,
# three main bells with their powerheads and feed lines, two small nozzles, two thruster blocks,
# the dish antenna on its boom and the white strobe. Everything on node 'body'.
#
# Frame: the ship's (measures.py): metres, +z the nose, +y up, deck at y 0, +x port. The spine's
# axis runs along z at y M.AXIS_Y. Bells are lathed along +y (distance aft of the tail face) and
# turned onto -z.
#
# For the page:
# - 'foil': the aft spine, radius M.R about (0, M.AXIS_Y), z M.AFT_Z0 to M.AFT_Z1, and the skirt
#   flaring to M.TAIL_R at z -9.4: smooth, for hull.js foilFace by position.
# - 'placard': three clean plates 6 mm proud: each side at bearing +-1.57 (y 4.66 to 5.34),
#   z -7.34 to -6.06, facing out (+-x); one on top, bearing -0.615 to 0.615, z -7.06 to -6.34,
#   facing up. SP-09 is lettered on them.
# - 'tail': the tail face, a flat wall at z -9.6 facing aft (-z), radius 1.5 about the axis, and
#   the ring's side z -9.4 to -9.6: for hull.js tailFace by x and y. Its relief (12 ribs every 30
#   degrees from the top, 32 bolt heads at radius 1.43) stands 4 cm proud where the canvas draws.
# - 'bell': each bell's outside, a surface of revolution about its axis at M.ENGINES, throat at
#   z M.BELL_Z0, mouth at M.BELL_Z1: for hull.js bellFace.
# - 'bell_inside': throat to mouth, lit by the page from the throat; 'lit_throat' discs of radius
#   M.THROAT_DISC[0] at z M.THROAT_DISC[1] facing aft; plumes start at M.FLAME_Z on each axis.
# - 'lamp_white': the strobe ball at M.STROBE.
import math

import bmesh
import kit
import shipkit
import measures as M

S_BELL = 32                                                 # sides round a bell's outside, lip and hoops
S_LINER = 16                                                # sides round its dark liner
NECK_R, NECK_Y = 0.16, 0.30                                 # the bells' narrow throat and how far aft of the wall it stands
AY = M.AXIS_Y


def along_z(profile, segments):
    """A lathe of (radius, z) points turned round the spine's axis."""
    bm = kit.lathe(profile, segments)
    kit.turn(bm, 'x', 90)                                   # the lathe's y becomes z
    return kit.move(bm, 0.0, AY, 0.0)


def closed_z(profile, segments):
    bm = kit.lathe(profile, segments, closed=True)
    kit.turn(bm, 'x', 90)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return kit.move(bm, 0.0, AY, 0.0)


def aft_at(bm, x, y, z0):
    """A shape lathed along +y (distance aft) put on an axis at (x, y), its y 0 at z0."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    shipkit.aim(bm, '-z')
    return kit.move(bm, x, y, z0)


###############
# The spine, the skirt and the tail ring
###############

def spine():
    r, t = M.R, M.TAIL_R
    prof = [(t - 0.005, -9.41), (r + 0.03, -9.29), (r, -9.22), (r, M.AFT_Z1), (0.0, M.AFT_Z1)]   # aft end sunk in the tail ring; fore end capped flat, inside collar V
    return along_z(prof, M.SEGMENTS)


def ring_frames():
    hw, up = M.RING_FRAME[0] / 2, M.RING_FRAME[1]
    r0 = M.R - 0.01                                         # sunk 1 cm
    frames = [closed_z([(r0, z - hw), (M.R + up, z - hw + 0.025), (M.R + up, z + hw - 0.025), (r0, z + hw)], 36)
              for z in M.RING_FRAMES_AFT]
    return kit.join(*frames)


def tail_ring():
    t = M.TAIL_R
    ring = along_z([(0.0, M.TAIL_Z0), (t, M.TAIL_Z0), (t, -9.38), (1.44, -9.38)], M.SEGMENTS)   # its fore edge tucked inside the skirt
    lip = closed_z([(1.47, -9.618), (1.53, -9.6), (1.47, -9.582)], 40)
    return ring, lip


###############
# The tail wall's relief
###############

KEEP = [(0.0, M.ENGINES[0][1] - AY, 0.55), (M.ENGINES[1][0], M.ENGINES[1][1] - AY, 0.55),
        (M.ENGINES[2][0], M.ENGINES[2][1] - AY, 0.55),
        (M.OMS[0][0], M.OMS[0][1] - AY, 0.22), (M.OMS[1][0], M.OMS[1][1] - AY, 0.22),
        (M.RCS[0][0], M.RCS[0][1] - AY, 0.27), (M.RCS[1][0], M.RCS[1][1] - AY, 0.27)]


def free(x, y):
    return all(math.hypot(x - cx, y - cy) > r for cx, cy, r in KEEP)


def ribs():
    out = []
    z = M.TAIL_Z0 - 0.015                                   # 4 cm proud, sunk 1 cm
    for k in range(12):
        a = math.radians(30 * k)
        s, c = math.sin(a), math.cos(a)
        rs = [0.1 + 1.33 * i / 120 for i in range(121)]
        runs, start = [], None
        for r in rs:
            ok = free(r * s, r * c)
            if ok and start is None:
                start = r
            if (not ok or r == rs[-1]) and start is not None:
                if r - start > 0.06:
                    runs.append((start, r))
                start = None
        for r0, r1 in runs:
            m = (r0 + r1) / 2
            bm = kit.box(0.035, r1 - r0, 0.05, bevel=0.0)
            kit.turn(bm, 'z', -math.degrees(a))
            out.append(kit.move(bm, m * s, AY + m * c, z))
    return kit.join(*out)


def hexhead(r, h):
    return kit.lathe([(r, 0.0), (r, h), (0.0, h)], 4, start=math.pi / 4)   # its foot sunk in the wall


def bolts():
    out = []
    for k in range(32):
        a = math.tau * (k + 0.5) / 32
        if k % 2:
            continue                                        # every other head: the canvas draws the rest
        x, y = 1.43 * math.sin(a), 1.43 * math.cos(a)
        if not free(x, y):
            continue
        out.append(aft_at(hexhead(0.022, 0.05), x, AY + y, M.TAIL_Z0 + 0.01))
    return kit.join(*out)


###############
# The bells
###############

def contour(re, rt, length, neck, chamber):
    """A bell's inner radius at y (distance aft of the tail face): a chamber converging to a narrow
    throat at y neck, then a bell flaring hard out of the throat and flattening to re at the mouth."""
    def f(y):
        if y <= neck:
            return rt + (chamber - rt) * ((neck - max(y, 0.0)) / neck) ** 1.6
        return rt + (re - rt) * (min(y - neck, length - neck) / (length - neck)) ** 0.5
    return f


def bell(re, length, rt, w, hoops, at, ys, neck, chamber, segments, inner_segments, plate_y=None):
    """A bell lathed along +y from the tail face (y 0) to its mouth (y length): the outside a smooth
    open contour of wall w (its root sunk in the wall, its mouth tucked in the lip), the inside a
    dark liner of its own from the mouth down to a floor behind the injector plate, a rolled lip in
    light metal, hoop bands standing proud, and in the throat a dark plate with a lit disc on it."""
    f = contour(re, rt, length, neck, chamber)             # the liner's rim stands 6 mm into the lip, so no edge shows
    L = length
    outer = kit.lathe([(f(y) + w, y) for y in ys], segments)                # up the outside: faces look out
    py = plate_y if plate_y is not None else neck * 0.4
    lys = [y for y in ys if py + 0.02 < y < L - 0.02]
    liner = kit.lathe([(f(L - 0.012) + 0.006, L - 0.012)] + [(f(y), y) for y in reversed(lys)] +
                      [(f(py - 0.014), py - 0.014), (0.0, py - 0.014)], inner_segments)   # down the inside: faces look into the bore
    lip = kit.lathe([(f(L - 0.03) - 0.006, L - 0.03), (re + w + 0.010, L - 0.022), (re + w * 0.4, L)], segments, closed=True)
    bands = []
    for y in hoops:
        hh = 0.03 * L / 1.9 + 0.004
        a, b = f(y - hh) + w, f(y + hh) + w
        bands.append(kit.lathe([(a - 0.004, y - hh), ((a + b) / 2 + 0.014, y), (b - 0.004, y + hh)], segments))
    pr = f(py) + 0.004
    parts = {'bell': outer, 'inside': liner, 'lip': lip,
             'plate': kit.lathe([(pr, py - 0.016), (pr, py), (0.0, py)], 12),
             'disc': kit.lathe([(0.0, py - 0.004), (M.THROAT_DISC[0] if plate_y is not None else f(py) * 0.55, py - 0.004),
                                (M.THROAT_DISC[0] if plate_y is not None else f(py) * 0.55, py + 0.005), (0.0, py + 0.005)], 12)}
    if bands:
        parts['hoops'] = kit.join(*bands)
    for bm in parts.values():
        shipkit.aim(bm, '-z')                                   # a turn keeps each face's facing; no recalc on the open skins
        kit.move(bm, at[0], at[1], at[2])
    return parts, f


def powerhead(x, y, f, w, out):
    """What stands round each neck between the wall and the bell: a dark mounting collar on the
    wall, a manifold ring round the bell's root, three feed lines from the wall to it and two
    gimbal actuators from the wall to a lug on the bell."""
    from mathutils import Vector
    z0 = M.TAIL_Z0
    collar = aft_at(kit.lathe([(0.36, -0.012), (0.36, 0.03), (f(0.06) + w - 0.004, 0.07)], 16), x, y, z0)
    ym = 0.42                                                    # the manifold just aft of the throat
    rm = f(ym) + w + 0.028
    manifold = aft_at(kit.lathe([(rm - 0.032, ym - 0.025), (rm + 0.028, ym), (rm - 0.032, ym + 0.025)], 16, closed=True), x, y, z0)
    u, v = out
    feeds, struts = [], []
    for k, da in enumerate((-0.75, 0.0, 0.75)):
        a = math.atan2(u, v) + da
        s, c = math.sin(a), math.cos(a)
        p0 = (x + 0.5 * s, y + 0.5 * c, z0 + 0.02)
        p1 = (x + 0.46 * s, y + 0.46 * c, z0 - 0.16)
        p2 = (x + (rm + 0.03) * s, y + (rm + 0.03) * c, z0 - ym)
        feeds.append(kit.tube([p0, p1, p2], 0.026, segments=5, steps=1))
    for da in (math.pi * 0.5, -math.pi * 0.5):
        a = math.atan2(u, v) + da
        s, c = math.sin(a), math.cos(a)
        foot = Vector((x + 0.44 * s, y + 0.44 * c, z0 + 0.01))
        lug = Vector((x + (f(0.62) + w + 0.02) * s, y + (f(0.62) + w + 0.02) * c, z0 - 0.62))
        body = foot + (lug - foot) * 0.55
        struts.append(shipkit.beam(foot, lug, 0.024, segments=5))
    return collar, manifold, kit.join(*feeds), kit.join(*struts)


###############
# The thruster blocks, the placards, the dish, the strobe
###############

def thruster_block(x, y):
    zt = M.TAIL_Z0 - 0.03                                   # the plate's face, 3 cm proud
    plate = kit.box(0.42, 0.30, 0.04, at=(x, y, zt + 0.02), bevel=0.006)
    cuts = []
    wells = []
    for row in (-0.065, 0.065):
        for col in (-0.12, 0.0, 0.12):
            cuts.append(kit.box(0.075, 0.075, 0.08, at=(x + col, y + row, zt), bevel=0.0))
            wells.append(kit.box(0.08, 0.08, 0.03, at=(x + col, y + row, zt + 0.04), bevel=0.0))
    plate = kit.carve(plate, kit.join(*cuts))
    return plate, kit.join(*wells)


def placard_surface():
    return lambda u, v, off: (math.sin(u) * (M.R + off), AY + math.cos(u) * (M.R + off), v)


def placards():
    from mathutils import Vector
    srf = lambda u, v, off: Vector(placard_surface()(u, v, off))
    z0, z1, y0, y1 = M.PLACARD_SIDES
    ua, ub = math.acos((y1 - AY) / M.R), math.acos((y0 - AY) / M.R)
    plates, studs = [], []
    boxes = [(ua, ub, z0, z1), (-ub, -ua, z0, z1), (-M.PLACARD_TOP[2], M.PLACARD_TOP[2], M.PLACARD_TOP[0], M.PLACARD_TOP[1])]
    for u0, u1, v0, v1 in boxes:
        plates.append(kit.shell(srf, u0, u1, v0, v1, depth=0.006, sink=0.004, chamfer=0.002, nu=3, nv=1))
        du, dv = 0.035 / M.R, 0.035
        for u in (u0 + du, u1 - du):
            for v in (v0 + dv, v1 - dv):
                p = srf(u, v, 0.0)
                n = Vector((math.sin(u), math.cos(u), 0.0))
                studs.append(shipkit.place(kit.lathe([(0.009, 0.0), (0.009, 0.004), (0.0, 0.0085)], 4), p + n * 0.002, n))
    return kit.join(*plates), kit.join(*studs)


def dish():
    from mathutils import Vector
    foot, head, rad, aim = M.DISH
    n = Vector((foot[0], foot[1] - AY, 0.0)).normalized()
    base = shipkit.place(kit.lathe([(0.0, -0.01), (0.07, -0.01), (0.07, 0.03), (0.045, 0.06), (0.0, 0.06)], 12), Vector(foot), n)
    hd = Vector(head)
    d = Vector(aim).normalized()
    boom = shipkit.beam(Vector(foot) + n * 0.04, hd - d * 0.0, 0.035, segments=10)
    k = 0.06 / rad ** 2
    prof = [(0.0, -0.01), (0.12, k * 0.0144 - 0.008), (0.25, k * 0.0625 - 0.006), (rad, k * rad * rad - 0.004),
            (rad + 0.004, k * rad * rad + 0.004), (rad - 0.004, k * rad * rad + 0.010),
            (0.25, k * 0.0625 + 0.007), (0.12, k * 0.0144 + 0.006), (0.0, 0.005)]
    plate = shipkit.along(kit.lathe(prof, 16), d)
    kit.move(plate, *hd)
    strut = shipkit.beam(hd + d * 0.0, hd + d * 0.20, 0.01, segments=6)
    feed = shipkit.along(kit.lathe([(0.0, 0.0), (0.03, 0.0), (0.03, 0.05), (0.018, 0.065), (0.0, 0.065)], 8), d)
    kit.move(feed, *(hd + d * 0.19))
    return base, boom, plate, kit.join(strut, feed)


def strobe():
    x, y, z = M.STROBE
    base = kit.lathe([(0.0, M.TOP_Y - 0.02), (0.065, M.TOP_Y - 0.02), (0.06, y - 0.03), (0.035, y - 0.01), (0.0, y - 0.01)], 8)
    kit.move(base, x, 0.0, z)
    ball = kit.ball(0.05, at=(x, y, z), segments=8, rings=5)
    return base, ball


###############
# The part
###############

def build(stand):
    add = lambda paint, bm: stand.add('body', paint, bm)
    add('foil', spine())
    add('plate', ring_frames())
    ring, lip = tail_ring()
    add('tail', ring)
    add('plate', lip)
    add('tail', ribs())
    add('tail', bolts())
    L = M.BELL_Z0 - M.BELL_Z1
    outs = {0: (0.0, 1.0), 1: (0.6, -0.8), 2: (-0.6, -0.8)}  # away from the ship's middle: where the feeds come in
    w = 0.018
    ys = (-0.02, 0.22, 0.4, 0.8, 1.35, L - 0.018)
    for i, (x, y) in enumerate(M.ENGINES):
        b, f = bell(M.BELL_EXIT_R - w, L, NECK_R, w, (1.12,), (x, y, M.BELL_Z0), ys, NECK_Y, 0.24,
                    S_BELL, S_LINER, plate_y=M.TAIL_Z0 - M.THROAT_DISC[1] - 0.004)
        add('bell', b['bell'])
        add('bell_inside', b['inside'])
        add('plate', b['lip'])
        add('strap', b['hoops'])
        add('dark', b['plate'])
        add('lit_throat', b['disc'])
        collar, manifold, feeds, struts = powerhead(x, y, f, w, outs[i])
        add('dark', collar)
        add('steel', manifold)
        add('metal', feeds)
        add('steel', struts)
    Lo = M.TAIL_Z0 - M.OMS_Z1
    for x, y in M.OMS:
        b, f = bell(M.OMS_R - 0.01, Lo, 0.08, 0.01, (), (x, y, M.TAIL_Z0), (-0.02, 0.1, 0.24, Lo - 0.01),
                    0.08, 0.11, 14, 12, plate_y=0.05)
        add('bell', b['bell'])
        add('bell_inside', b['inside'])
        add('plate', b['lip'])
        add('dark', b['plate'])
        b['disc'].free()
    for x, y in M.RCS:
        plate, wells = thruster_block(x, y)
        add('backing', plate)
        add('dark', wells)
    plates, studs = placards()
    add('placard', plates)
    add('metal', studs)
    base, boom, plate, feed = dish()
    add('dark', base)
    add('metal', boom)
    add('hull', plate)
    add('dark', feed)
    base, ball = strobe()
    add('dark', base)
    add('lamp_white', ball)
