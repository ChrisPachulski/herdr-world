# The Ranger's fittings, modelled for the Blender hull: everything fitted to the skin the wing,
# cab and stern parts build. The two landing legs (strut out of a slot in the edge block's
# underside, a forked knuckle on a pin, a round lower strut with a bright sleeve, a side link, an
# ankle bobbin in a clevis, a riveted wedge pad with its landing lamp) and their slot doors, hung
# open; the top docking port (a pale square frame filleted down into the deck round a round
# opening with a dark floor, a shoulder ring, four hinged over-centre latches, the amber lamp, the
# mating lip and its three sector petals filling the ring); each side's dark tiled wing-root panel,
# 8 mm over the band with a chamfered rim, and its four dark cups with rounded lips (the skin is not
# cut, so they are only as deep as the plate); the dial plates (octagonal wells cut through the
# plate onto a dark floor, a T-handle in each); the ridge nav lamps,
# the belly lamps and the four ringed jet ports. It cuts nothing in the skin: every base sinks
# 1 cm into the surface measures.py gives (deck_y, band_y, belly_y).
#
# Frame: the contract's. Metres, +z the nose, +y up, the deck at y 0, +x port. '_l' nodes are
# port (+x); '_r' are their mirror images. Every vertex is written in the ship's frame; build.py
# hangs each node on its pivot from measures.NODES.
#
# For the page:
# - petal_1's top: flat 'hull' plate, middle about (-0.21, 3.105, -5.96), 0.5 across, facing +y
#   (tilted with the petal): the NASA roundel.
# - the collar frame's top at (-0.39, 3.06, -6.44), a band about 0.10 deep between the opening
#   (r 0.90) and the frame's aft edge, facing +y: the DOCKING PORT placard.
# - each dial plate's forward strip: 0.70 x 0.08 along its +z edge, middle (+-2.34, deck + 0.04,
#   -5.95 + 0.30), facing the deck's normal: the PROPULSION SERVICE words.
# - lamps (lit paints): DOCK_LAMP lens at (0.64, 3.16, -6.33) facing +y; FOOT_LAMP lenses on each
#   pad facing -z (aft) at the pad's foot + (0.04, 0.093, -0.276); nav lenses at
#   (+-(span(-8.6) - 0.07), ridge + 0.06, -8.6); belly lenses at BELLY_LAMPS, y belly - 0.085,
#   facing -y.
# - jets: hang under AFT_JETS and FORE_JETS at y belly_y - 0.03 (the ring's lower face).
import math

import bmesh
from mathutils import Matrix, Vector

import kit
import shipkit
import measures as M

V = Vector
UP = V((0.0, 1.0, 0.0))


# Collecting: pieces per (node, paint), joined once at the end.

class Pieces:
    def __init__(self):
        self.parts = {}

    def put(self, node, paint, bm):
        self.parts.setdefault((node, paint), []).append(bm)

    def add_to(self, stand):
        for (node, paint), bms in self.parts.items():
            stand.add(node, paint, kit.join(*bms) if len(bms) > 1 else bms[0], smooth=40)


# Small shapes and placing.

def ring(r0, r1, y0, y1, s, chamfer=0.0):
    """A closed ring from r0 to r1 between y0 and y1, its outer top edge chamfered."""
    if chamfer > 0:
        return kit.lathe([(r0, y0), (r1, y0), (r1, y1 - chamfer), (r1 - chamfer, y1), (r0, y1)], s, closed=True)
    return kit.lathe([(r0, y0), (r1, y0), (r1, y1), (r0, y1)], s, closed=True)


def rim(r0, r1, y0, y1, s):
    """A rim ring of triangular section: inner foot, outer foot, a crest nearer the inside."""
    return kit.lathe([(r0, y0), (r1, y0), (r0 + (r1 - r0) * 0.35, y1)], s, closed=True)


def disc(r, y0, y1, s):
    return kit.lathe([(0.0, y0), (r, y0), (r, y1), (0.0, y1)], s)


def rod(p0, p1, r, s=12, bevel=0.0):
    """A round rod from p0 to p1, flat ends, chamfered by bevel when given."""
    a, b = V(p0), V(p1)
    h = (b - a).length / 2
    if bevel > 0:
        profile = [(0.0, -h), (r - bevel, -h), (r, -h + bevel), (r, h - bevel), (r - bevel, h), (0.0, h)]
    else:
        profile = [(0.0, -h), (r, -h), (r, h), (0.0, h)]
    bm = kit.lathe(profile, s)
    shipkit.along(bm, b - a)
    return kit.move(bm, *((a + b) / 2))


def bar(p0, p1, r, bevel=None):
    return shipkit.beam(p0, p1, r, square=True, bevel=bevel)


def pin(at, axis, r, length, s=16):
    """A cylinder of radius r and length along axis, centred on at; flat ends."""
    a = V(axis).normalized()
    return rod(V(at) - a * length / 2, V(at) + a * length / 2, r, s)


def basis(n, fore=(0.0, 0.0, 1.0)):
    """(across, normal, along) for a surface facing n, along as near fore as the surface allows."""
    n = V(n).normalized()
    t = V(fore) - n * V(fore).dot(n)
    t.normalize()
    return n.cross(t), n, t


def onto(bm, at, n, fore=(0.0, 0.0, 1.0)):
    """Puts a shape built with y out of the surface (x across, z along) at the point at."""
    tx, ny, tz = basis(n, fore)
    m = Matrix(((tx.x, ny.x, tz.x, at[0]), (tx.y, ny.y, tz.y, at[1]), (tx.z, ny.z, tz.z, at[2]), (0, 0, 0, 1)))
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    return bm


def up_normal(f, x, z, e=0.02):
    """The upward normal of the surface y = f(x, z)."""
    fx = (f(x + e, z) - f(x - e, z)) / (2 * e)
    fz = (f(x, z + e) - f(x, z - e)) / (2 * e)
    return V((-fx, 1.0, -fz)).normalized()


def rounded(points, cuts=2):
    """A plan outline with its corners rounded by corner cutting."""
    for _ in range(cuts):
        out = []
        for i, p in enumerate(points):
            q = points[(i + 1) % len(points)]
            out.append((p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25))
            out.append((p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75))
        points = out
    return points


def slab(outline, y0, y1, bevel=0.0):
    """A plan outline (x, z) as a slab from y0 to y1."""
    bm = kit.extrude(outline, y1 - y0, bevel=bevel, plane='xz')
    return kit.move(bm, 0.0, (y0 + y1) / 2, 0.0)


def mirrored(bm):
    return kit.mirror(kit.copy(bm), 'x')


# 1. The gear, port, then mirrored.

def leg(put):
    P, A, F = V(M.GEAR[0]), V(M.ANKLES[0]), V(M.FEET[0])
    d = A - P
    u = d.normalized()
    ax = V((-u.z, 0.0, u.x)).normalized()                                       # the knuckle pin: level, square to the strut
    side = ax.cross(u).normalized()
    K = P + d * 0.55                                                            # the knuckle
    put('gear', 'steel', bar(P - u * 0.06, K - u * 0.09, 0.07, bevel=0.022))    # the upper strut, chamfered square
    put('gear', 'frame', bar(P - u * 0.03, P + u * 0.015, 0.082, bevel=0.012))  # a slim root collar in the slot
    put('gear', 'trim', pin(P, (0, 0, 1), 0.042, 0.30, 8))                     # the trunnion, fore and aft
    put('gear', 'frame', bar(K - u * 0.13, K - u * 0.07, 0.085, bevel=0.0))   # the fork's collar
    for s in (-1, 1):                                                           # the fork's two cheeks with round eyes
        put('gear', 'frame', bar(K - u * 0.10 + ax * s * 0.07, K + ax * s * 0.07, 0.032, bevel=0.0))
        put('gear', 'frame', pin(K + ax * s * 0.07, ax, 0.068, 0.03, 8))
    put('gear', 'trim', pin(K, ax, 0.034, 0.20, 16))                            # the knuckle pin
    put('gear', 'steel', pin(K, ax, 0.058, 0.10, 12))                           # the lower strut's eye
    put('gear', 'steel', rod(K + u * 0.03, A, 0.055, 12))           # the lower strut
    put('gear', 'trim', rod(K + u * 0.07, K + u * 0.20, 0.067, 12))  # its bright sleeve
    put('gear', 'frame', rod(K + u * 0.20, K + u * 0.225, 0.074, 12))           # the gland nut
    hi, lo = P + u * 0.10 + side * 0.13, K - u * 0.04 + side * 0.11              # the side link's two ends
    put('gear', 'steel', rod(hi, lo, 0.023, 8))
    for e, root in ((hi, P + u * 0.10), (lo, K - u * 0.04)):
        put('gear', 'frame', pin(e, ax, 0.034, 0.06, 6))
        put('gear', 'frame', bar(root, e, 0.022, bevel=0.0))
    # the ankle: a bobbin across in a clevis on the pad
    put('pad', 'steel', pin(A, (1, 0, 0), 0.07, 0.15, 16))
    for s in (-1, 1):
        put('pad', 'frame', kit.box(0.03, 0.08, 0.14, at=(A.x + s * 0.105, 0.095, A.z), bevel=0.0))
        put('pad', 'trim', pin(A + V((s * 0.125, 0, 0)), (1, 0, 0), 0.026, 0.016, 6))
    # the pad: a dark wedge, toe and heel tapered and bevelled up, sole, riveted plate, treads
    w, l, t = M.PAD
    plan = [(0.06, -l / 2), (w / 2, -l / 2 + 0.10), (w / 2, l / 2 - 0.13), (0.07, l / 2), (-0.07, l / 2), (-w / 2, l / 2 - 0.13), (-w / 2, -l / 2 + 0.10), (-0.06, -l / 2)]
    plan = [(F.x + x, F.z + z) for x, z in rounded(plan, 1)]
    body = slab(plan, 0.006, t - 0.012)
    for v in body.verts:                                                        # the ends bevel up underneath
        dz = abs(v.co.z - F.z)
        if v.co.y < 0.02 and dz > l / 2 - 0.14:
            v.co.z = F.z + (v.co.z - F.z) * (l / 2 - 0.08) / dz
    put('pad', 'edge', kit.bevel(body, 0.009))
    sole = [(F.x + (x - F.x) * 0.92, F.z + (z - F.z) * 0.80) for x, z in plan]
    put('pad', 'rubber', slab(sole, 0.0, 0.012))
    top = [(F.x + x * 0.66, F.z + 0.03 + z * 0.62) for x, z in rounded([(0.05, -l / 2), (w / 2, -l / 2 + 0.10), (w / 2, l / 2 - 0.13), (0.05, l / 2), (-0.05, l / 2), (-w / 2, l / 2 - 0.13), (-w / 2, -l / 2 + 0.10), (-0.05, -l / 2)], 1)]
    put('pad', 'frame', slab(top, t - 0.016, t))
    for x, z in ((-0.07, -0.13), (0.07, -0.13), (-0.08, 0.0), (0.08, 0.0), (-0.07, 0.15), (0.07, 0.15), (-0.03, 0.21), (0.03, 0.21)):
        put('pad', 'trim', kit.move(kit.lathe([(0.0, t - 0.004), (0.011, t - 0.004), (0.0, t + 0.007)], 4), F.x + x, 0, F.z + z))
    for z in (-0.22, 0.22):                                        # tread bars under the toe and heel
        put('pad', 'rubber', kit.box(0.20 if abs(z) > 0.22 else 0.24, 0.022, 0.022, at=(F.x, 0.012 + (abs(z) - 0.20) * 0.3, F.z + z), bevel=0.0))
    L = V(M.FOOT_LAMP)
    put('pad', 'frame', kit.box(0.13, 0.06, 0.10, at=(F.x + L.x, L.y, F.z + L.z), bevel=0.012))
    put('pad', 'lamp_warm', kit.box(0.10, 0.036, 0.012, at=(F.x + L.x, L.y + 0.004, F.z + L.z - 0.05), bevel=0.0))
    # the slot in the edge block's underside, laid on the underside's own slope: a frame lip, a recess floor
    sec = M.section(M.GEAR[0][2], 1)
    (ox, oy), (ix, iy) = sec[4], sec[5]
    slope = (oy - iy) / (ox - ix)
    def under(x):
        return iy + (min(x, ox) - ix) * slope
    tilt = math.degrees(math.atan(slope))
    sx, sz = M.SLOT
    gx, gz = M.GEAR[0][0], M.GEAR[0][2]
    gy = under(gx)
    lips = [kit.box(0.04, 0.04, sz + 0.08, at=(gx + s * (sx / 2 + 0.02), gy - 0.01, gz), bevel=0.0) for s in (-1, 1)] \
        + [kit.box(sx, 0.04, 0.04, at=(gx, gy - 0.01, gz + s * (sz / 2 + 0.02)), bevel=0.0) for s in (-1, 1)]
    floor = kit.box(sx - 0.01, 0.02, sz - 0.01, at=(gx, gy + 0.004, gz), bevel=0.0)
    lip = kit.join(*lips)
    for bm in (lip, floor):
        kit.turn(bm, 'z', tilt, about=(gx, gy, gz))
    put('body', 'frame', lip)
    put('body', 'recess', floor)
    # the slot door, open: folded flat against the underside inboard of its hinge line
    H = V(M.GEAR_DOORS[0])
    dw, dl = sx + 0.03, sz + 0.03
    hy = under(H.x)
    door = kit.box(dw, 0.018, dl, at=(H.x - 0.02 - dw / 2, hy - 0.03, H.z + 0.02), bevel=0.006)
    ribs = [kit.box(dw - 0.06, 0.014, 0.03, at=(H.x - 0.02 - dw / 2, hy - 0.045, H.z + 0.02 + dz), bevel=0.0) for dz in (-0.15, 0.15)]
    for bm in [door] + ribs:
        kit.turn(bm, 'z', tilt, about=(H.x, hy, H.z))
    knuckles = [pin((H.x, H.y, H.z + 0.02 + dz), (0, 0, 1), 0.02, 0.10, 8) for dz in (-0.15, 0.15)]
    arms = [bar((H.x, H.y, H.z + 0.02 + dz), (H.x - 0.05, hy - 0.035, H.z + 0.02 + dz), 0.014, bevel=0.0) for dz in (-0.15, 0.15)]
    put('door', 'flank', door)
    for bm in ribs + arms:
        put('door', 'frame', bm)
    for bm in knuckles:
        put('door', 'steel', bm)


# 2. The docking port.

def rrect_ray(a, hw, hl, rc):
    """Where a ray from the middle at angle a (in x, z) meets a rounded rectangle hw by hl."""
    c, s = math.cos(a), math.sin(a)
    lo, hi = 0.0, 4.0
    for _ in range(40):
        t = (lo + hi) / 2
        x, z = abs(c * t), abs(s * t)
        qx, qz = x - (hw - rc), z - (hl - rc)
        inside = (qx <= 0 and z <= hl) or (qz <= 0 and x <= hw) or (qx * qx + qz * qz <= rc * rc)
        lo, hi = (t, hi) if inside else (lo, t)
    return lo


def rrect(hw, hl, rc, per_corner=7, per_side=3):
    """A rounded rectangle walked by arc length: [(x, z, nx, nz)], anticlockwise from +x."""
    out = []
    corners = [(1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)]
    for k, (sx, sz, a0) in enumerate(corners):
        cx, cz = sx * (hw - rc), sz * (hl - rc)
        for j in range(per_corner + 1):
            a = math.radians(a0 + 90 * j / per_corner)
            out.append((cx + rc * math.cos(a), cz + rc * math.sin(a), math.cos(a), math.sin(a)))
        a = math.radians(a0 + 90)
        nx, nz = math.cos(a), math.sin(a)
        nsx, nsz, _ = corners[(k + 1) % 4]
        ex, ez = out[-1][0], out[-1][1]
        fx, fz = nsx * (hw - rc) + rc * nx, nsz * (hl - rc) + rc * nz
        for j in range(1, per_side + 1):
            t = j / (per_side + 1)
            out.append((ex + (fx - ex) * t, ez + (fz - ez) * t, nx, nz))
    return out


def dock(put):
    cx, cy, cz = M.COLLAR
    hw, hl, rc, top = M.COLLAR_SQUARE[0] / 2, M.COLLAR_SQUARE[1] / 2, M.COLLAR_SQUARE[2], M.COLLAR_SQUARE[3]
    hole = 0.90
    outline = rrect(hw, hl, rc, 4, 2)
    n = len(outline)
    # (out, height): a soft fillet out of the deck, a chamfered top edge, a thin raised rim, the flat top
    profile = [(0.17, None, 0.0), (0.045, None, 0.36),
               (0.0, top - 0.016, None), (-0.010, top + 0.010, None), (-0.040, top + 0.010, None), (-0.050, top, None)]
    bm = bmesh.new()
    rows = []
    for o, y_abs, f in profile:
        row = []
        for x0, z0, nx, nz in outline:
            x, z = cx + x0 + nx * o, cz + z0 + nz * o
            if y_abs is None:
                base = M.deck_y(x, z) - 0.012
                y = base + (top - 0.016 - base) * f / 0.86
            else:
                y = y_abs
            row.append(bm.verts.new((x, y, z)))
        rows.append(row)
    for y in (top, 2.93):
        rows.append([bm.verts.new((cx + hole * math.cos(math.atan2(z0, x0)), y, cz + hole * math.sin(math.atan2(z0, x0)))) for x0, z0, nx, nz in outline])
    for ra, rb in zip(rows, rows[1:] + [rows[0]]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((ra[j], ra[k], rb[k], rb[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bm.calc_volume(signed=True) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    put('body', 'hull', bm)
    put('body', 'recess', kit.move(disc(0.87, 2.93, 2.97, 28), cx, 0, cz))                   # its closed floor
    put('body', 'frame', kit.move(ring(0.775, 0.845, 2.95, 3.12, 24), cx, 0, cz))  # the shoulder ring
    put('body', 'frame', kit.move(disc(0.07, 2.95, 3.07, 24), cx, 0, cz))                    # the iris hub
    for sx in (-1, 1):                                                                        # four hinged over-centre latches
        for sz in (-1, 1):
            bx, bz = cx + sx * 0.92, cz + sz * 0.70
            dirn = V((-sx * 0.92, 0, -sz * 0.70)).normalized()
            acr = dirn.cross(UP)
            put('body', 'frame', onto(kit.box(0.12, 0.014, 0.17, bevel=0.0), (bx, top + 0.009, bz), UP, (dirn.x, 0, dirn.z)))  # foot plate
            pv = V((bx, top + 0.05, bz)) + dirn * 0.03
            for s in (-1, 1):                                                                 # the hinge cheeks
                put('body', 'frame', onto(kit.box(0.012, 0.05, 0.06, bevel=0.0), (pv.x + acr.x * s * 0.032, top + 0.036, pv.z + acr.z * s * 0.032), UP, (dirn.x, 0, dirn.z)))
            put('body', 'trim', pin(pv, acr, 0.012, 0.09, 8))                                  # the hinge pin
            tip = pv + dirn * 0.27 + V((0, 0.10, 0))
            put('body', 'steel', bar(pv, tip, 0.016, bevel=0.0))                             # the over-centre arm
            put('body', 'steel', bar(tip - dirn * 0.012, tip + dirn * 0.02 + V((0, -0.06, 0)), 0.013, bevel=0.0))  # its hook over the lip
    lx, ly, lz = M.DOCK_LAMP
    put('body', 'frame', kit.box(0.11, 0.09, 0.09, at=(lx, top + 0.035, lz), bevel=0.0))
    put('body', 'lamp_amber', kit.box(0.075, 0.04, 0.06, at=(lx, ly, lz), bevel=0.0))
    # the mating lip
    put('dock_seal', 'trim', kit.move(ring(0.74, 0.83, 3.164, 3.204, 48), cx, 0, cz))
    put('dock_seal', 'ribs', kit.move(ring(0.725, 0.75, 3.044, 3.17, 12), cx, 0, cz))
    # the petals: three flat plates filling the ring, a narrow Y of gaps between them
    for i, hinge in enumerate(M.PETALS):
        h = V(hinge)
        out = V((h.x - cx, 0, h.z - cz)).normalized()
        acr = out.cross(UP)
        node = f'petal_{i}'
        put(node, 'frame', petal_plate(cx, cz, out, 0.0, M.PETAL_Y - 0.015, M.PETAL_Y + 0.008))
        put(node, 'hull', petal_plate(cx, cz, out, 0.012, M.PETAL_Y - 0.005, M.PETAL_Y + 0.015))
        put(node, 'steel', pin(h + out * 0.02 + V((0, 0.010, 0)), acr, 0.02, 0.30, 10))     # the hinge barrel
        for s in (-1, 1):                                                                    # paired actuator rods, clevis ends
            a0 = V((cx, M.PETAL_Y + 0.034, cz)) + out * 0.62 + acr * s * 0.25
            a1 = V((cx, M.PETAL_Y + 0.034, cz)) + out * 0.44 + acr * s * 0.25
            put(node, 'ribs', rod(a0, a1, 0.016, 8))
            put(node, 'trim', rod(a0 - out * 0.06, a1 + out * 0.02, 0.011, 6))


def petal_plate(cx, cz, out, inset, y0, y1, gap=0.02, reach=0.70):
    """A petal's plate: a 120 degree sector from near the middle to near the ring, its corners chamfered."""
    acr = out.cross(UP)
    g = gap + inset
    s60, c60 = math.sin(math.pi / 3), math.cos(math.pi / 3)
    r = reach - inset
    tip = (g / s60, 0.0)
    pts = [tip]
    for side in (1, -1):
        # where the side edge (the 60 degree ray moved g inward) meets the circle of radius r
        t = math.sqrt(max(r * r - g * g, 0.0))
        pts.append((t * c60 + g * s60, side * (t * s60 - g * c60)))
    ang = math.atan2(pts[1][1], pts[1][0])
    poly = [pts[0], pts[2]] + [(r * math.cos(-ang + 2 * ang * k / 6), r * math.sin(-ang + 2 * ang * k / 6)) for k in range(1, 6)] + [pts[1]]
    chamfered = []
    for k, p in enumerate(poly):
        if k in (0, 1, len(poly) - 1):
            q0, q1 = poly[k - 1], poly[(k + 1) % len(poly)]
            for q in (q0, q1):
                d = math.hypot(q[0] - p[0], q[1] - p[1])
                f = min(0.03 / d, 0.3)
                chamfered.append((p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f))
        else:
            chamfered.append(p)
    xz = []
    for u, v in chamfered:
        w = out * u + acr * v
        xz.append((cx + w.x, cz + w.z))
    area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(xz, xz[1:] + xz[:1]))
    if area < 0:
        xz.reverse()
    return slab(xz, y0, y1)


# 3. The wing-root panels and wells, port.

def band_at(f, z):
    s = M.section(z, 1)
    return s[1][0] + (s[2][0] - s[1][0]) * f


def sheet(xs, zs, top, bottom):
    """A closed slab over a grid of (x, z): top(x, z, edge) and bottom(x, z) give each vertex's y."""
    bm = bmesh.new()
    nx, nz = len(xs), len(zs)
    def edge(i, j):
        return i in (0, nx - 1) or j in (0, nz - 1)
    T = [[bm.verts.new((xs[i](zs[j]), top(xs[i](zs[j]), zs[j], edge(i, j)), zs[j])) for j in range(nz)] for i in range(nx)]
    B = [[bm.verts.new((xs[i](zs[j]), bottom(xs[i](zs[j]), zs[j]), zs[j])) for j in range(nz)] for i in range(nx)]
    for i in range(nx - 1):
        for j in range(nz - 1):
            bm.faces.new((T[i][j], T[i][j + 1], T[i + 1][j + 1], T[i + 1][j]))
            bm.faces.new((B[i][j], B[i + 1][j], B[i + 1][j + 1], B[i][j + 1]))
    ring_ = [(i, 0) for i in range(nx)] + [(nx - 1, j) for j in range(1, nz)] + [(i, nz - 1) for i in range(nx - 2, -1, -1)] + [(0, j) for j in range(nz - 2, 0, -1)]
    for (i0, j0), (i1, j1) in zip(ring_, ring_[1:] + ring_[:1]):
        bm.faces.new((T[i0][j0], T[i1][j1], B[i1][j1], B[i0][j0]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bm.calc_volume(signed=True) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


def panel(put):
    z0, z1 = M.TILE_PANEL
    fs = [0.1, 0.115, 0.5, 0.865, 0.88]
    zs = [z0, z0 + 0.015] + [z0 + (z1 - z0) * k / 6 for k in range(1, 6)] + [z1 - 0.015, z1]
    xs = [(lambda f: (lambda z: band_at(f, z)))(f) for f in fs]
    plate = sheet(xs, zs, lambda x, z, e: M.band_y(x, z) + (0.001 if e else 0.008), lambda x, z: M.band_y(x, z) - 0.02)
    wells = []
    for wz, ra, rl in M.TILE_WELLS:
        wx = band_at(0.5, wz)
        W_ = V((wx, M.band_y(wx, wz), wz))
        n = up_normal(M.band_y, wx, wz)
        s = 14 if ra > 0.2 else 10
        wells.append((W_, n, ra, rl, s))
    put('body', 'edge', plate)
    for W_, n, ra, rl, s in wells:                                                     # each well: a dark cup with a rounded lip
        k = 0.03 / max(ra, rl)
        cup = kit.lathe([(0.0, -0.004), (1.0 + k, -0.004), (1.0 + k * 0.4, 0.016), (1.0, 0.004), (0.0, 0.004)], s)
        put('body', 'recess', onto(kit.scale(cup, ra, 1.0, rl), W_, n))
    # hairline tile joints: irregular polygons, radiating round the wells
    zm = (z0 + z1) / 2
    lines = [((0.15, -1.25), (0.45, -0.95)), ((0.45, -0.95), (0.75, -1.15)), ((0.45, -0.95), (0.62, -0.55)), ((0.62, -0.55), (0.20, -0.40)),
             ((0.62, -0.55), (0.82, -0.30)), ((0.20, -0.40), (0.30, 0.05)), ((0.82, -0.30), (0.78, 0.25)), ((0.30, 0.05), (0.12, 0.45)),
             ((0.78, 0.25), (0.55, 0.75)), ((0.12, 0.45), (0.35, 0.95)), ((0.55, 0.75), (0.82, 1.05)), ((0.35, 0.95), (0.55, 0.75)),
             ((0.12, -0.75), (0.20, -0.40))]
    def clear(f, z):
        x = band_at(f, z)
        return all(((x - W_.x) / (ra + 0.05)) ** 2 + ((z - W_.z) / (rl + 0.05)) ** 2 > 1.0 for W_, n, ra, rl, s in wells)
    for (f0, v0), (f1, v1) in lines:
        steps = 8
        pts = [(f0 + (f1 - f0) * t / steps, zm + v0 + (v1 - v0) * t / steps) for t in range(steps + 1)]
        segs, cur = [], []
        for f, z in pts:
            if clear(f, z):
                cur.append(V((band_at(f, z), 0.0, z)))
            else:
                if len(cur) > 1:
                    segs.append(cur)
                cur = []
        if len(cur) > 1:
            segs.append(cur)
        for seg in segs:
            for p0, p1 in [(seg[0], seg[-1])]:
                d = p1 - p0
                mid = (p0 + p1) / 2
                j = kit.box(0.006, 0.004, d.length + 0.004, bevel=0.0)
                put('body', 'seam_dark', onto(j, (mid.x, M.band_y(mid.x, mid.z) + 0.008, mid.z), up_normal(M.band_y, mid.x, mid.z), (d.x, 0, d.z)))
    # the two ovals ahead (M.BAND_OVALS) are left to the page's drawing: no triangles left for them


# 4. Dials, lamps and jets, port.

def small(put):
    dx, dz = M.DIALS[1]
    at = (dx, M.deck_y(dx, dz), dz)
    n = up_normal(M.deck_y, dx, dz)
    plate = kit.box(0.77, 0.012, 0.72, at=(0, 0.002, 0), bevel=0.0)                 # the pale plate, 8 mm proud
    dials = []
    for i in range(3):
        for j in range(3):
            u, v = (i - 1) * 0.23, -0.04 + (j - 1) * 0.21
            r = 0.09 if (i, j) == (1, 1) else 0.078
            dials.append((u, v, r, i, j))
            plate = kit.carve(plate, kit.move(kit.lathe([(0.0, -0.02), (r, -0.02), (r, 0.03), (0.0, 0.03)], 8, start=math.pi / 8), u, 0, v))
    pieces = [('trim', plate), ('recess', kit.box(0.74, 0.012, 0.69, at=(0, -0.007, 0), bevel=0.0))]  # the octagonal wells' dark floors
    for u, v, r, i, j in dials:                                                          # a T-handle in each well
        tee = kit.box(r * 1.1, 0.012, 0.022, at=(u, 0.0, v), bevel=0.0)
        kit.turn(tee, 'y', 30 + 40 * i - 25 * j, about=(u, 0, v))
        pieces.append(('steel', tee))
    for u, v in [(-0.355, -0.33), (0.0, -0.33), (0.355, -0.33), (-0.355, -0.03), (0.355, -0.03), (-0.355, 0.25), (0.355, 0.25)]:  # rim bolts, the forward strip left clean
        pieces.append(('steel', kit.move(kit.lathe([(0.0, 0.006), (0.009, 0.006), (0.0, 0.012)], 6), u, 0, v)))
    for paint, bm in pieces:
        put('body', paint, onto(bm, at, n))
    z = M.NAV_Z
    r = M.row(z)
    x, y = M.span(z) - 0.07, r[4]
    put('nav', 'rubber', kit.box(0.12, 0.06, 0.21, at=(x, y + 0.02, z), bevel=0.0))
    put('nav', 'lamp', kit.ball(0.05, at=(x, y + 0.052, z), segments=8, rings=4, squash=(0.9, 0.55, 1.7)))
    bx, bz = M.BELLY_LAMPS[1]
    by = M.belly_y(bx, bz)
    put('body', 'frame', kit.box(0.30, 0.08, 0.16, at=(bx, by - 0.03, bz), bevel=0.0))
    put('body', 'lamp_warm', kit.box(0.24, 0.02, 0.11, at=(bx, by - 0.072, bz), bevel=0.0))
    for (jx, jz), rr in ((M.AFT_JETS[1], 0.20), (M.FORE_JETS[1], 0.19)):
        at = (jx, M.belly_y(jx, jz), jz)
        dn = -up_normal(M.belly_y, jx, jz)
        put('body', 'frame', onto(rim(rr, rr + 0.05, -0.012, 0.03, 12), at, dn))
        put('body', 'recess', onto(disc(rr + 0.01, -0.012, 0.008, 6), at, dn))


def build(stand):
    pieces = Pieces()
    port = {'gear': 'gear_l', 'pad': 'pad_l', 'door': 'geardoor_l', 'body': 'body', 'nav': 'body'}
    star = {'gear': 'gear_r', 'pad': 'pad_r', 'door': 'geardoor_r', 'body': 'body', 'nav': 'body'}
    def both(node, paint, bm):
        if paint == 'lamp':                                                    # the ridge lamps: red to port, green to starboard
            pieces.put('body', 'lamp_port', kit.copy(bm))
            pieces.put('body', 'lamp_stbd', mirrored(bm))
            bm.free()
            return
        pieces.put(port[node], paint, kit.copy(bm))
        pieces.put(star[node], paint, mirrored(bm))
        bm.free()
    leg(both)
    panel(both)
    small(both)
    dock(lambda node, paint, bm: pieces.put(node, paint, bm))
    pieces.add_to(stand)
