# The station's solar wings and its docking arms, in the hall's own frame at true size (metres,
# +y up; measures.py WING, ARMS, HUB). Two nodes:
#   'wings': both solar wings either side of the hub along x. Each wing: a rotary joint (the
#            gimbal that sets the wing's tilt about x) and a mast canister at x = 22 to 40, a square
#            lattice mast out to 480 with a tip fitting, and four panels from 205 to 480 tipped
#            WING['tilt'] about x through the hub. A panel is two blankets either side of the mast,
#            8 by 4 cell sections in all between battens and rails, held by a header bar at each
#            end (yoked to the mast), with tensioning canisters on the header ends and hinge
#            knuckles across the 6 m gaps between panels.
#   'arms':  both docking arms: a 5 m square lattice truss from each ARMS root on the hall's flank
#            to its tip (braced every ~9 m), a utility run on standoffs along its outboard side,
#            a node frame and wall plate at the root, lamp saddles under the page's nav lights; at
#            the tip a dock module along the arm (6 m before the tip to 34 past it, radius 9): a
#            hull in plated rings with inset windows, berthing ports on its sides, an antenna
#            below, a strobe boom on top and a docking ring with a lit collar and guide petals.
#
# For the page:
#   - No flat face is left free for a picture.
#   - Nav lights stay where station.js puts them: wing tips at HUB + (s * 482, 0, 0) and
#     (s * 482, 3, 0) sit just off a lamp housing; the arm's four port lights at
#     root.lerp(tip, k / 4.2) + 3.5 up sit 0.15 m over a lamp saddle on the truss's top; the
#     strobe at dock1 + 4 * out + 9.5 up sits 0.15 m over the lamp at the strobe boom's end.
#   - Lit pieces: 'collar' (the docking ring, mid radius 6.2, from 36.5 to 37.45 m past the tip,
#     where station.js put its torus) and the windows ('window', 'window_cool'; 'window_off' dark).
#   - The masts start at x = +-22 as today: 4 m clear of the hub drum (radius 18), which turns.
#   - The page's own wing panels, masts, arm trusses, docks, collar tori and dark collar cans are
#     what this replaces; the nav light points stay.
import math
import random

import bmesh
from mathutils import Matrix, Vector

import kit

Y = Vector((0.0, 1.0, 0.0))


class Pile:
    """Pieces gathered per (node, material, smooth) into one bmesh each, then handed to the stand."""

    def __init__(self):
        self.bms = {}

    def bm(self, node, mat, smooth=35.0):
        key = (node, mat, smooth)
        if key not in self.bms:
            self.bms[key] = bmesh.new()
        return self.bms[key]

    def put(self, node, mat, shape, matrix=None, smooth=35.0):
        if matrix is not None:
            bmesh.ops.transform(shape, matrix=matrix, verts=shape.verts)
        kit.join(self.bm(node, mat, smooth), shape)


def frame(origin, x, y, z):
    """The 4x4 matrix taking a local (x, y, z) to origin + x * X + y * Y + z * Z."""
    m = Matrix((x, y, z)).transposed().to_4x4()
    m.translation = Vector(origin)
    return m


def hexa(bm, corners):
    """A closed six-faced solid from 8 corners: the first four round one end, the last four the same way round the other."""
    vs = [bm.verts.new(c) for c in corners]
    for f in ((0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        bm.faces.new([vs[i] for i in f])


def block(bm, c, ax, ay, az, hx, hy, hz):
    """A plain box about c with half sizes along the unit axes ax, ay, az."""
    c = Vector(c)
    pts = []
    for sz in (-1, 1):
        for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            pts.append(c + ax * (sx * hx) + ay * (sy * hy) + az * (sz * hz))
    hexa(bm, pts)


def prism(bm, a, b, r, sides=4, twist=0.0, ref=None):
    """A few-sided member from a to b, its corners r from the line."""
    a, b = Vector(a), Vector(b)
    d = (b - a).normalized()
    ref = ref or (Y if abs(d.y) < 0.9 else Vector((1.0, 0.0, 0.0)))
    u = d.cross(ref).normalized()
    v = u.cross(d)
    ra, rb = [], []
    for k in range(sides):
        t = twist + math.tau * k / sides
        off = u * (math.cos(t) * r) + v * (math.sin(t) * r)
        ra.append(bm.verts.new(a + off))
        rb.append(bm.verts.new(b + off))
    for k in range(sides):
        j = (k + 1) % sides
        bm.faces.new((ra[k], ra[j], rb[j], rb[k]))
    bm.faces.new(ra)
    bm.faces.new(rb)


def chamfered(w, h, d, c, ax, ay, az, bevel):
    """A bevelled box w x h x d along the axes ax, ay, az about c."""
    return _placed(kit.box(w, h, d, bevel=bevel), frame(c, ax, ay, az))


def _placed(shape, m):
    bmesh.ops.transform(shape, matrix=m, verts=shape.verts)
    return shape


X3, Y3, Z3 = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))


# ---------------------------------------------------------------- the solar wings
def wing(tilted, upright, M):
    """One wing on +x, about the hub, before its tilt (tilted) or as it stands (upright)."""
    W = M.WING
    n = 'wings'
    lat = tilted.bm(n, 'frame', 20.0)

    # The rotary joint: a fixed race on the hub side, a turning drum, split ring and canister.
    drum = kit.lathe([(0, 22.0), (6.6, 22.0), (7.0, 22.4), (7.0, 23.6), (5.6, 24.0), (5.6, 32.6),
                      (6.0, 33.0), (6.0, 34.0), (4.6, 34.4), (4.2, 35.6), (0, 35.6)], 20)
    tilted.put(n, 'hull', kit.turn(drum, 'z', -90))
    for x0, x1 in ((27.4, 28.8), (31.2, 31.7)):
        band = kit.lathe([(5.45, x0), (6.3, x0), (6.45, x0 + 0.15), (6.45, x1 - 0.15), (6.3, x1), (5.45, x1)], 20, closed=True)
        tilted.put(n, 'hull_dark', kit.turn(band, 'z', -90))
    for x, z in ((25.9, 6.0), (30.4, -6.0)):                             # drive motors on the drum
        tilted.put(n, 'hull_dark', chamfered(2.6, 2.6, 1.8, (x, 0, z), X3, Y3, Z3, 0.3))
    tilted.put(n, 'hull_light', chamfered(6.0, 6.0, 6.0, (38.0, 0, 0), X3, Y3, Z3, 0.45))  # mast canister
    tilted.put(n, 'hull_dark', chamfered(1.0, 7.0, 7.0, (40.6, 0, 0), X3, Y3, Z3, 0.25))   # canister lid ring

    # The mast: a square lattice, 4 m across, from the canister to the tip fitting.
    h = 2.0
    corners = [(-h, -h), (h, -h), (h, h), (-h, h)]
    x0, x1 = 40.5, 478.5
    bays = 32
    for cy, cz in corners:
        prism(lat, (x0, cy, cz), (x1, cy, cz), 0.45, 4, math.pi / 4)
    for k in range(bays + 1):
        x = x0 + (x1 - x0) * k / bays
        for i in range(4):
            a, b = corners[i], corners[(i + 1) % 4]
            prism(lat, (x, a[0], a[1]), (x, b[0], b[1]), 0.3, 3)
            if k < bays:
                xn = x0 + (x1 - x0) * (k + 1) / bays
                prism(lat, (x, a[0], a[1]), (xn, b[0], b[1]), 0.24, 3)
    tilted.put(n, 'hull_dark', chamfered(4.0, 5.4, 5.4, (479.4, 0, 0), X3, Y3, Z3, 0.35))  # tip fitting
    tilted.put(n, 'hull_light', kit.cylinder(0.45, 0.6, (481.5, 0, 0), 'x', 10, 0.1))      # tip lamp
    upright.put(n, 'frame', kit.cylinder(0.25, 2.2, (480.4, 1.6, 0), 'y', 8, 0.05))        # second lamp's post
    upright.put(n, 'frame', chamfered(1.7, 0.35, 0.35, (481.15, 2.6, 0), X3, Y3, Z3, 0.05))
    upright.put(n, 'hull_light', kit.cylinder(0.35, 0.3, (481.95, 2.7, 0), 'y', 10, 0.08))

    # The panels.
    each = (W['to'] - W['from'] - W['gap'] * (W['panels'] - 1)) / W['panels']
    half = W['wide'] / 2
    grid = tilted.bm(n, 'cell_grid', 20.0)
    cells = tilted.bm(n, 'cells', 20.0)
    inner, mid = 3.8, (3.8 + half - 0.3) / 2
    outer = half - 0.3
    for p in range(W['panels']):
        a = W['from'] + p * (each + W['gap'])
        b = a + each
        for x in (a + 0.6, b - 0.6):                                    # header bars, yoked to the mast
            tilted.put(n, 'hull_light', chamfered(1.2, W['wide'], 1.6, (x, 0, 0), X3, Y3, Z3, 0.22))
            for sy in (-1, 1):
                for sx in (-1, 1):
                    block(tilted.bm(n, 'hull_dark', 20.0), (x + sx * 0.75, sy * 2.6, 0), X3, Y3, Z3, 0.2, 0.8, 1.6)
                if x > (a + b) / 2:                                     # tensioning canisters on the outer header
                    tilted.put(n, 'gold', kit.cylinder(0.6, 3.4, (x - 1.5, sy * (half + 0.25), 0), 'x', 8, 0.15))
        ra, rb = a + 0.9, b - 0.9
        for sy in (-1, 1):
            for y, wy, wz, bev in ((outer, 0.6, 0.8, 0.12), (inner, 0.6, 0.8, 0.12)):
                tilted.put(n, 'cell_grid', chamfered(rb - ra, wy, wz, ((ra + rb) / 2, sy * y, 0), X3, Y3, Z3, bev), smooth=20.0)
            block(grid, ((ra + rb) / 2, sy * mid, 0), X3, Y3, Z3, (rb - ra) / 2, 0.2, 0.25)
            span = (b - a - 2.4) / 8
            for j in range(1, 8):                                       # battens between the sections
                x = a + 1.2 + j * span
                block(grid, (x, sy * (inner + outer) / 2, 0), X3, Y3, Z3, 0.18, (outer - inner) / 2, 0.24)
            for j in range(8):
                xa = a + 1.1 + j * span + (0.08 if j else 0)
                xb = a + 1.2 + (j + 1) * span - 0.08 - (0.0 if j < 7 else -0.1)
                for r, (ya, yb) in enumerate(((inner + 0.2, mid - 0.12), (mid + 0.12, outer - 0.2))):
                    lift = 0.04 * (1 if (j + r) % 2 else -1)              # each section a little off the next
                    block(cells, ((xa + xb) / 2, sy * (ya + yb) / 2, lift), X3, Y3, Z3, (xb - xa) / 2, (yb - ya) / 2, 0.1)
        if p + 1 < W['panels']:                                         # hinge line across the gap
            xm = b + W['gap'] / 2
            for y in (-28.0, -9.0, 9.0, 28.0):
                tilted.put(n, 'hull_dark', kit.cylinder(0.6, 4.2, (xm, y, 0), 'y', 8, 0.12))
                block(tilted.bm(n, 'hull_dark', 20.0), ((b - 0.6 + xm + 0.3) / 2, y - 1.3, 0), X3, Y3, Z3, (xm + 0.3 - b + 0.6) / 2, 0.22, 0.5)
                block(tilted.bm(n, 'hull_dark', 20.0), ((xm - 0.3 + b + W['gap'] + 0.6) / 2, y + 1.3, 0), X3, Y3, Z3, (b + W['gap'] + 0.6 - xm + 0.3) / 2, 0.22, 0.5)


# ---------------------------------------------------------------- the docking arms
def ring_frame(a, r):
    """Radial, tangent at angle a round +y (from +z), as in kit.ring_point."""
    return Vector((math.sin(a), 0, math.cos(a))), Vector((math.cos(a), 0, -math.sin(a)))


def dock(P, m, rng):
    """The dock module about the tip, along +y from the tip (local), placed by m."""
    n = 'arms'
    put = lambda mat, shape, smooth=35.0: P.put(n, mat, _placed(shape, m), None, smooth)
    bands = (-2.5, 5.5, 13.5, 21.5, 29.5)
    prof = [(0, -7.4), (3.5, -7.2), (6.5, -6.6), (8.4, -6.0), (9.0, -5.4)]
    for yb in bands:
        prof += [(9.0, yb - 0.55), (9.35, yb - 0.3), (9.35, yb + 0.3), (9.0, yb + 0.55)]
    prof += [(9.0, 33.0), (8.4, 34.0), (7.6, 34.5), (0, 34.5)]
    put('hull', kit.lathe(prof, 36))
    # The inboard end, seen from the hall down the arm: a hub boss with a hatch, and ribs out
    # over the dome to a dark band where it meets the barrel.
    put('hull_light', kit.cylinder(3.0, 0.8, (0, -7.5, 0), 'y', 24, 0.15))
    put('hull_dark', kit.cylinder(1.6, 0.4, (0, -8.0, 0), 'y', 16, 0.08))
    put('hull_dark', kit.lathe([(8.3, -6.3), (9.15, -5.6), (9.15, -5.1), (8.6, -6.1)], 36, closed=True))
    ribs = bmesh.new()
    for k in range(12):
        nr, tg = ring_frame(math.tau * k / 12, 1)
        along = (nr * 4.9 + Y * 1.2).normalized()
        out = (nr * 1.2 - Y * 4.9).normalized()
        block(ribs, nr * 6.0 + Y * -6.6 + out * 0.15, tg, along, out, 0.3, 2.6, 0.25)
    put('frame', ribs, 20.0)
    # Lighter plates on the lower half of each bay.
    for yc in (1.5, 9.5, 17.5, 25.5):
        for u0, u1 in ((math.radians(100), math.radians(175)), (math.radians(185), math.radians(260))):
            put('hull_light', kit.shell(kit.on_cylinder(9.0), u0, u1, yc - 3.2, yc + 3.2, depth=0.16, sink=0.05, chamfer=0.07, nu=8, nv=1))
    # Windows: a pane set back in a proud frame.
    W = bmesh.new()
    for yc in (1.5, 9.5, 17.5, 25.5):
        for k in range(14):
            a = math.tau * k / 14 + (math.pi / 14 if yc in (9.5, 25.5) else 0)
            deg = math.degrees(a) % 360
            if 95 < deg < 265:
                continue                                                # the plated underside
            if yc == 17.5 and min(abs(deg - 90), abs(deg - 270)) < 30:
                continue                                                # the berthing ports
            nr, tg = ring_frame(a, 9.0)
            c = Vector((0, yc, 0))
            fr = W
            for tc, yy, ht, hy in ((0, 0.65, 1.05, 0.15), (0, -0.65, 1.05, 0.15), (0.9, 0, 0.15, 0.5), (-0.9, 0, 0.15, 0.5)):
                block(fr, c + nr * 9.12 + tg * tc + Y * yy, tg, Y, nr, ht, hy, 0.28)
            pane = rng.choices(('window', 'window_cool', 'window_off'), (0.5, 0.25, 0.25))[0]
            pb = bmesh.new()
            block(pb, c + nr * 9.0, tg, Y, nr, 0.78, 0.52, 0.16)
            put(pane, pb, 20.0)
    put('hull_dark', W, 20.0)
    # Berthing ports on both sides.
    for s in (-1, 1):
        put('hull_dark', kit.cylinder(2.6, 2.6, (s * 9.05, 17.5, 0), 'x', 20, 0.18))
        put('hull_light', kit.cylinder(3.2, 0.5, (s * 9.7, 17.5, 0), 'x', 20, 0.12))
        put('hull_light', kit.cylinder(1.8, 0.4, (s * 10.4, 17.5, 0), 'x', 16, 0.1))
        pb = bmesh.new()
        block(pb, (s * 10.65, 17.5, 0), X3, Y3, Z3, 0.15, 0.25, 1.1)       # hatch handle
        put('hull_dark', pb, 20.0)
    # Antenna below.
    put('frame', kit.cylinder(0.3, 3.0, (0, 25.5, -10.2), 'z', 8, 0.06))
    dish = kit.lathe([(0, 0.0), (1.7, 0.55), (1.7, 0.8), (0, 0.3)], 20)
    put('hull_light', kit.move(kit.turn(dish, 'x', -90), 0, 25.5, -11.3))
    put('frame', kit.cylinder(0.18, 1.2, (0, 25.5, -12.3), 'z', 6, 0.04))
    # Docking ring, lit collar, hatch and guide petals.
    put('hull_dark', kit.lathe([(0, 34.2), (7.8, 34.2), (7.8, 35.0), (7.2, 35.4), (7.2, 36.3), (7.0, 36.6),
                                (5.6, 36.6), (5.3, 36.3), (0, 36.3)], 48))
    put('collar', kit.lathe([(5.7, 36.5), (6.7, 36.5), (6.9, 36.75), (6.9, 37.2), (6.7, 37.45), (5.7, 37.45),
                             (5.5, 37.2), (5.5, 36.75)], 48, closed=True))
    put('hull_light', kit.cylinder(3.6, 0.35, (0, 36.35, 0), 'y', 24, 0.1))
    hb = bmesh.new()
    block(hb, (0, 36.6, 0), X3, Y3, Z3, 1.4, 0.15, 0.2)
    put('hull_dark', hb, 20.0)
    pet = bmesh.new()
    for a in (math.radians(60), math.radians(180), math.radians(300)):
        nr, tg = ring_frame(a, 1)
        pts = []
        for y, rin, rout, w in ((36.4, 6.9, 7.4, 2.0), (39.6, 6.0, 6.4, 0.5)):
            for t, r in ((-w, rin), (w, rin), (w, rout), (-w, rout)):
                pts.append(nr * r + tg * t + Y * y)
        hexa(pet, pts)
    put('hull_light', pet, 20.0)
    # Strobe boom on top, braced from the ring.
    sb = bmesh.new()
    prism(sb, (0, 29.3, 9.0), (0, 41.3, 8.5), 0.35, 4, math.pi / 4)
    prism(sb, (0, 34.6, 7.5), (0, 38.8, 8.5), 0.25, 4, math.pi / 4)
    put('frame', sb, 20.0)
    put('hull_dark', kit.cylinder(0.42, 0.4, (0, 41.04, 8.65), 'z', 10, 0.08))


def arm(P, M, root, tip, s, rng):
    n = 'arms'
    d = tip - root
    L = d.length
    out = d / L
    u = out.cross(Y).normalized()
    v = u.cross(out).normalized()
    m = frame(root, u, out, v)
    lat = bmesh.new()
    h = 2.5
    corners = [(-h, -h), (h, -h), (h, h), (-h, h)]
    for cx, cz in corners:
        prism(lat, (cx, 0.0, cz), (cx, L, cz), 0.42, 4, math.pi / 4, Vector((0, 0, 1)))
    bays = max(1, round(L / 9))
    for k in range(bays + 1):
        y = L * k / bays
        for i in range(4):
            a, b = corners[i], corners[(i + 1) % 4]
            prism(lat, (a[0], y, a[1]), (b[0], y, b[1]), 0.3, 4, math.pi / 4)
            if k < bays:
                yn = L * (k + 1) / bays
                p, q = (a, b) if k % 2 else (b, a)                      # diagonals zig-zag bay to bay
                prism(lat, (p[0], y, p[1]), (q[0], yn, q[1]), 0.24, 3)
    # Utility run on standoffs along the outboard face.
    for k in range(bays):
        y = L * (k + 0.5) / bays
        if y > L - 7:
            break
        block(lat, (3.15, y, -0.3), X3, Y3, Z3, 0.7, 0.2, 1.4)
    P.put(n, 'frame', lat, m, 20.0)
    pipes = bmesh.new()
    prism(pipes, (3.45, 0.4, -0.9), (3.45, L - 6.8, -0.9), 0.42, 6, 0.0, Vector((0, 0, 1)))
    P.put(n, 'hull_light', pipes, m, 30.0)
    cab = bmesh.new()
    prism(cab, (3.4, 0.4, 0.45), (3.4, L - 6.8, 0.45), 0.4, 4, math.pi / 4, Vector((0, 0, 1)))
    P.put(n, 'gold', cab, m, 20.0)
    # Lamp saddles under the page's port lights.
    ls = bmesh.new()
    lamps = bmesh.new()
    for k in range(1, 5):
        y = L * k / 4.2 + 3.5 * Y.dot(out)
        z = 3.5 * Y.dot(v)
        block(ls, (0, y, h), X3, Y3, Z3, h + 0.2, 0.22, 0.22)
        block(ls, (0, y, (h + z) / 2 - 0.1), X3, Y3, Z3, 0.15, 0.15, (z - h) / 2 - 0.1)
        block(lamps, (0, y, z - 0.25), X3, Y3, Z3, 0.25, 0.25, 0.1)
    P.put(n, 'frame', ls, m, 20.0)
    P.put(n, 'hull_light', lamps, m, 20.0)
    # The node frame at the root and its plate on the hall's wall.
    nf = bmesh.new()
    for y in (1.5, 3.2):
        for ax, c, hh in ((X3, (0, y, 3.2), (3.8, 0.5, 0.5)), (X3, (0, y, -3.2), (3.8, 0.5, 0.5)),
                          (Z3, (3.2, y, 0), (0.5, 0.5, 3.8)), (Z3, (-3.2, y, 0), (0.5, 0.5, 3.8))):
            block(nf, c, X3, Y3, Z3, *hh)
    P.put(n, 'hull_dark', nf, m, 20.0)
    axis = Vector((0.0, root.y, -88.0))
    nr = Vector((root.x, 0.0, root.z + 88.0)).normalized()
    tg = Y.cross(nr).normalized()
    pc = axis + nr * 129.7
    P.put(n, 'hull_dark', chamfered(12.0, 12.0, 1.6, pc, tg, Y, nr, 0.35))
    g = bmesh.new()
    for i in (-1, 1):
        for j in (-1, 1):
            a = m @ Vector((i * 3.2, 3.2, j * 3.2))
            prism(g, a, pc + tg * (i * 5.0) + Y * (j * 5.0) + nr * 0.6, 0.4, 4, math.pi / 4)
    for k in range(12):
        a = math.tau * k / 12
        c = pc + nr * 0.6 + tg * (5.3 * math.cos(a)) + Y * (5.3 * math.sin(a))
        prism(g, c, c + nr * 0.5, 0.28, 6)                               # bolt heads
    P.put(n, 'frame', g, None, 20.0)
    dm = frame(tip, u, out, v)
    dock(P, dm, rng)


def build(stand):
    M = stand.measures
    hub = Vector(M.HUB)
    tilted, upright = Pile(), Pile()
    wing(tilted, upright, M)
    tilt = Matrix.Rotation(M.WING['tilt'], 4, 'X')
    P = Pile()
    for pile, m in ((tilted, tilt), (upright, Matrix.Identity(4))):
        for key, bm in pile.bms.items():
            bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
            other = kit.copy(bm)
            kit.scale(other, -1.0, 1.0, 1.0)                              # the other wing, on -x
            kit.join(bm, other)
            kit.move(bm, *hub)
            P.put(*key[:2], bm, None, key[2])
    rng = random.Random(4127)
    for s, (root, tip) in zip((-1, 1), M.ARMS):
        arm(P, M, Vector(root), Vector(tip), s, rng)
    for (node, mat, smooth), bm in P.bms.items():
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        stand.add(node, mat, bm, smooth)
