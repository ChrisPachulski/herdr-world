# The Planet Express Ship's fittings for its Blender hull: everything that sits ON the skin above
# the stripe. On node 'body': the window strip on the nose (raised frame with wall thickness, four
# wide mullions, five panes set down inside it), the portholes (six a flank, the bow one and the side
# doors' two: thick rounded rims with the dark glass set below the crown), the two louvred grilles
# on the aft flanks (a stepped bezel following the flank, a bronze step, a dark channel and eleven
# tilted louvres), the dome turret (stepped skirt, cream ring, dome, antenna, banded gun with a
# flared, bored muzzle), and the spine's vent, cream panel, three hooks, red band and the top
# hatch's collar, lip, well, hinge block and latch. On node 'hatch': the clear bubble lid, built
# SHUT (the page swings it -87 degrees about x about M.HATCH_PIVOT).
#
# Frame: the contract's (metres, +z the nose, +y up, deck y = 0, +x port); every piece is placed
# with measures.py's skin functions (flank, on_top, skin, visor_point) so it meets the body.
#
# For the page:
# - visor panes: five smooth surfaces at visor_point(x, t, 0.067) between x = -1.65, -1.36, -0.80,
#   0.80, 1.36, 1.65, t 0 to 1, facing out of the nose (paint 'visor_glass': the page lays its
#   pale glass and streak there)
# - porthole glass: discs of radius 0.755 r, 6 cm under the rim's crown (crown 8 cm off the
#   skin, rim out to 1.2 r), facing M.flank_normal: twelve at M.flank(z, M.PORTS['y'], side, 0.012) r 0.262, the bow
#   one at M.skin(10.40, pi / 2, 0.011) r 0.168, the doors' at M.flank(-0.182, 5.30, side, 0.05)
#   r 0.189 (paint 'glass': the page lays its sky streak there)
# - the turret dome's apex: (0, roof_at(0, 3.1) - 0.012 + 0.63, 3.1); the gun's muzzle
#   (0, roof_at(0, 3.1) - 0.012 + 0.465, 4.76), pointing forward and a little up
# - the bubble lid (node 'hatch'): its middle (0, 6.421, 1.45) shut, dome 0.205 tall, radius 0.446
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

PI = math.pi


###############
# Builders
###############

def solid(rings, closed_path=False):
    """A closed solid through rings of points (each ring a closed loop, all the same length):
    joined ring to ring, the ends capped flat unless the rings close on themselves."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n, m = len(rings[0]), len(rings)
    for i in range(m if closed_path else m - 1):
        a, b = vs[i], vs[(i + 1) % m]
        for k in range(n):
            bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    if not closed_path:
        bm.faces.new(vs[0])
        bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def slab(fn, us, vs, top, bot):
    """A closed solid over the grid us by vs of a surface fn(u, v, lift), from lift bot to top."""
    bm = bmesh.new()
    T = [[bm.verts.new(fn(u, v, top)) for v in vs] for u in us]
    B = [[bm.verts.new(fn(u, v, bot)) for v in vs] for u in us]
    nu, nv = len(us), len(vs)
    for i in range(nu - 1):
        for j in range(nv - 1):
            bm.faces.new((T[i][j], T[i + 1][j], T[i + 1][j + 1], T[i][j + 1]))
            bm.faces.new((B[i][j], B[i][j + 1], B[i + 1][j + 1], B[i + 1][j]))
    edge = [(i, 0) for i in range(nu - 1)] + [(nu - 1, j) for j in range(nv - 1)] + \
           [(i, nv - 1) for i in range(nu - 1, 0, -1)] + [(0, j) for j in range(nv - 1, 0, -1)]
    for k in range(len(edge)):
        (i0, j0), (i1, j1) = edge[k], edge[(k + 1) % len(edge)]
        bm.faces.new((T[i0][j0], B[i0][j0], B[i1][j1], T[i1][j1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def lathe(profile, segments, closed=False):
    bm = kit.lathe(profile, segments=segments, closed=closed)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def rrect(hx, hy, rc, nx, ny, kc):
    """A rounded rectangle about the origin: corners of rc in kc steps, nx and ny points inside
    each straight edge. The same count of points for any size, anticlockwise."""
    rc = max(0.004, min(rc, hx - 0.002, hy - 0.002))
    cx, cy = hx - rc, hy - rc
    pts = []
    corners = [(cx, cy), (-cx, cy), (-cx, -cy), (cx, -cy)]
    for q, (ox, oy) in enumerate(corners):
        for k in range(kc + 1):
            a = (q + k / kc) * PI / 2
            pts.append((ox + rc * math.cos(a), oy + rc * math.sin(a)))
        nxt = corners[(q + 1) % 4]
        n = nx if q % 2 == 0 else ny
        a1 = (q + 1) * PI / 2
        p0 = (ox + rc * math.cos(a1), oy + rc * math.sin(a1))
        p1 = (nxt[0] + rc * math.cos(a1), nxt[1] + rc * math.sin(a1))
        for k in range(1, n + 1):
            f = k / (n + 1)
            pts.append((p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f))
    return pts


def ring_of(fn, centre, hx, hy, rc, counts, profile):
    """A frame round a rounded rectangle on a surface fn(u, v, lift): profile is (inset, lift)
    points, a closed section; each becomes a ring at that inset."""
    rings = []
    for d, lift in profile:
        rings.append([fn(centre[0] + x, centre[1] + y, lift)
                      for x, y in rrect(hx - d, hy - d, rc - d, *counts)])
    return solid(rings, closed_path=True)


def sweep(fn, path, profile):
    """A bar along path (values of the surface's v) of profile (du, lift) points, a closed
    section; fn(v, du, lift) gives the point."""
    return solid([[fn(v, du, lift) for du, lift in profile] for v in path])


def on_axis(bm, at, normal, up=(0, 1, 0)):
    """A shape built about the y axis (y out of the surface) set at at facing normal."""
    kit.turn(bm, 'x', 90)
    return shipkit.place(bm, at, normal, up) or bm


def line(a, b, n):
    return [a + (b - a) * k / n for k in range(n + 1)]


###############
# Glass set into depth
###############

def porthole(stand, at, normal, r, base=0.012, sides=24):
    """A thick ring: a foot 1.2 r wide sunk in the skin, a broad rounded shoulder up to a crown
    8 cm proud, a steep inner wall down at 0.75 r; the glass 6 cm below the crown. base: how far
    at stands off the skin."""
    h = 0.08 - base
    rim = lathe([(1.2 * r, -base - 0.035), (1.0 * r, h), (0.75 * r, h - 0.05)], sides, closed=True)
    glass = lathe([(0.0, h - 0.06), (0.755 * r, h - 0.06), (0.0, -base - 0.03)], sides)
    stand.add('body', 'rim', on_axis(rim, at, normal), smooth=70)
    stand.add('body', 'glass', on_axis(glass, at, normal), smooth=30)


def portholes(stand):
    for side in (1, -1):
        for z in M.PORTS['z']:
            porthole(stand, M.flank(z, M.PORTS['y'], side, 0.012), M.flank_normal(z, M.PORTS['y'], side), M.PORTS['r'])
        porthole(stand, M.flank(-0.182, 5.30, side, 0.05), M.flank_normal(-0.182, 5.30, side), M.SIDE_DOOR['window'], base=0.05)
    porthole(stand, M.skin(M.BOW_PORT['z'], PI / 2, 0.011), M.normal(M.BOW_PORT['z'], PI / 2), M.BOW_PORT['r'], base=0.011)


def visor(stand):
    H = M.VISOR['half']
    S = 1.65                                          # t's measure: grow widens t by grow / 1.65

    def fn(x, s, lift):
        return M.visor_point(x, s / S, lift)

    counts = (10, 3, 3)
    frame = [(-0.22, -0.03), (-0.22, 0.022), (-0.09, 0.145), (0.0, 0.128), (0.0, -0.03)]  # inset: negative grows outward
    stand.add('body', 'visor_frame', ring_of(fn, (0.0, S / 2), H, S / 2, 0.095, counts, frame), smooth=40)
    stand.add('body', 'visor_wall', ring_of(fn, (0.0, S / 2), H, S / 2, 0.095, counts,
                                            [(-0.004, 0.126), (0.014, 0.055), (-0.004, -0.03)]), smooth=40)
    edges = [-H - 0.012, -1.36, -0.80, 0.80, 1.36, H + 0.012]
    ss = line(-0.012, S + 0.012, 2)
    for a, b in zip(edges, edges[1:]):
        a2 = a + (0.0 if a < -H else 0.05)
        b2 = b - (0.0 if b > H else 0.05)
        cols = max(2, math.ceil((b2 - a2) * 6))
        stand.add('body', 'visor_glass', slab(fn, line(a2, b2, cols), ss, 0.067, 0.045), smooth=40)
    for xm, w in ((-1.36, 0.12), (-0.80, 0.14), (0.80, 0.14), (1.36, 0.12)):
        prof = [(-w / 2, 0.04), (-w / 2, 0.10), (-w / 2 + 0.035, 0.132), (w / 2 - 0.035, 0.132), (w / 2, 0.10), (w / 2, 0.04)]
        stand.add('body', 'visor_frame', sweep(lambda s, du, lift: fn(xm + du, s, lift), line(-0.03, S + 0.03, 3), prof), smooth=40)


###############
# Grilles
###############

def grilles(stand):
    z0, z1 = M.GRILLE['z']
    y0, y1 = M.GRILLE['y']
    cz, cy, hz, hy = (z0 + z1) / 2, (y0 + y1) / 2, (z1 - z0) / 2, (y1 - y0) / 2
    counts = (6, 1, 3)
    for side in (1, -1):
        def fn(z, y, lift, side=side):
            return M.flank(z, y, side, lift)
        stand.add('body', 'grille', ring_of(fn, (cz, cy), hz, hy, M.GRILLE['round'], counts,
                                            [(0.0, -0.035), (0.0, 0.023), (0.06, 0.112), (0.16, 0.083), (0.16, -0.035)]), smooth=40)
        stand.add('body', 'bronze', ring_of(fn, (cz, cy), hz, hy, M.GRILLE['round'], counts,
                                            [(0.15, 0.074), (0.18, 0.04), (0.165, -0.035)]), smooth=40)
        stand.add('body', 'dark', slab(fn, line(z0 + 0.15, z1 - 0.15, 14), line(y0 + 0.15, y1 - 0.15, 1), 0.03, -0.035))
        zs = line(z0 + 0.26, z1 - 0.26, M.GRILLE['louvres'] - 1)
        slat = [(-0.055, 0.02), (-0.03, 0.112), (0.005, 0.118), (0.06, 0.07), (0.045, 0.02)]  # a steep blade 0.12 wide on a 0.265 pitch
        for zc in zs:
            stand.add('body', 'grille', sweep(lambda y, dz, lift, zc=zc, fn=fn: fn(zc + dz, y, lift),
                                              line(y0 + 0.14, y1 - 0.14, 2), slat), smooth=50)


###############
# Turret and gun
###############

def tube_along(profile, p0, p1, sides, closed=False):
    bm = lathe(profile, sides, closed)
    d = Vector(p1) - Vector(p0)
    shipkit.along(bm, d)
    kit.move(bm, *p0)
    return bm


def turret(stand):
    z = M.TURRET['z']
    y0 = M.roof_at(0.0, z) - 0.012

    def up(bm):
        kit.move(bm, 0.0, y0, z)
        return bm
    stand.add('body', 'fin', up(lathe([(0.0, -0.092), (0.96, -0.092), (0.93, 0.07), (0.80, 0.10), (0.76, 0.19), (0.61, 0.29), (0.0, 0.29)], 32)), smooth=40)
    stand.add('body', 'cream', up(lathe([(0.62, 0.265), (0.585, 0.328), (0.415, 0.347)], 32, closed=True)), smooth=50)
    rd, hd = M.TURRET['dome'], M.TURRET['dome'] * 0.72
    dome = [(0.0, 0.0)] + [(rd * math.cos(a), hd * math.sin(a)) for a in (0.0, 0.5, 0.98, 1.36)] + [(0.0, hd)]
    stand.add('body', 'dome_glass', up(lathe([(rx, ry + 0.33) for rx, ry in dome], 32)), smooth=60)
    stand.add('body', 'metal', shipkit.beam((0.0, y0 + 0.53, z), (0.0, y0 + 0.95, z), 0.02, segments=8))
    stand.add('body', 'cream', kit.ball(0.046, at=(0.0, y0 + 0.96, z), segments=8, rings=4))
    root, shoulder = (0.0, y0 + 0.24, 3.85), (0.0, y0 + 0.30, 4.07)
    tip, mouth = (0.0, y0 + 0.43, 4.62), (0.0, y0 + 0.465, 4.76)
    stand.add('body', 'dark', kit.ball(0.19, at=(0.0, y0 + 0.22, 3.80), segments=14, rings=6), smooth=60)  # the ball mount
    L0 = (Vector(shoulder) - Vector(root)).length
    stand.add('body', 'dark', tube_along([(0.0, -0.06), (0.145, -0.06), (0.145, 0.0), (0.123, L0), (0.0, L0)], root, shoulder, 16))
    L1 = (Vector(tip) - Vector(shoulder)).length
    barrel = [(0.0, -0.03), (0.098, -0.03), (0.094, 0.12 * L1), (0.106, 0.14 * L1), (0.106, 0.22 * L1), (0.091, 0.24 * L1),
              (0.084, 0.55 * L1), (0.097, 0.57 * L1), (0.097, 0.66 * L1), (0.074, L1 + 0.01), (0.0, L1 + 0.01)]
    stand.add('body', 'gun', tube_along(barrel, shoulder, tip, 16), smooth=40)
    L2 = (Vector(mouth) - Vector(tip)).length
    stand.add('body', 'metal', tube_along([(0.06, 0.0), (0.09, 0.0), (0.105, L2), (0.086, L2 + 0.004), (0.06, L2 - 0.01)],
                                          tip, mouth, 16, closed=True), smooth=50)
    stand.add('body', 'dark', tube_along([(0.0, -0.01), (0.064, -0.01), (0.064, 0.05), (0.0, 0.05)], tip, mouth, 16))


###############
# The spine
###############

def roof(x, z, lift):
    return M.on_top(x, z, lift)


def spine(stand):
    zv = M.SPINE['vent']
    stand.add('body', 'cream', ring_of(roof, (0.0, zv), 0.445, 0.405, 0.06, (3, 3, 3),
                                       [(0.0, -0.03), (0.008, 0.12), (0.08, 0.12), (0.09, -0.03)]), smooth=40)
    stand.add('body', 'dark', slab(roof, line(-0.37, 0.37, 3), line(zv - 0.33, zv + 0.33, 2), 0.045, -0.03))
    half_round = [(0.036 * math.cos(a), 0.075 + 0.036 * math.sin(a)) for a in (0.0, 0.8, PI - 0.8, PI)] + [(-0.036, 0.03), (0.036, 0.03)]
    for k in range(5):
        zk = zv + (k - 2) * 0.14
        stand.add('body', 'metal', sweep(lambda x, dz, lift, zk=zk: roof(x, zk + dz, lift), line(-0.38, 0.38, 2), half_round), smooth=50)
    xp, zp = -0.45, M.SPINE['panel']
    stand.add('body', 'cream', panel(roof, (xp, zp), 0.295, 0.485, 0.05))
    cap = kit.ball(0.07, segments=8, rings=4, squash=(1.0, 0.35, 1.4))
    kit.move(cap, *roof(xp, zp + 0.15, 0.05))
    stand.add('body', 'metal', cap)
    hook = [(0.07, -0.03), (0.05, 0.08), (0.0, 0.15), (-0.07, 0.18), (-0.11, 0.165), (-0.06, 0.12), (-0.02, 0.06), (-0.05, -0.03)]
    for zh in (-0.45, -0.14, 0.17):
        bm = kit.extrude(hook, 0.035, bevel=0.0, plane='zy')
        kit.move(bm, *roof(0.37, zh, 0.0))
        stand.add('body', 'dark', bm, smooth=30)
    zb = M.SPINE['band']
    band = [(-0.185, -0.02), (-0.185, 0.012), (-0.172, 0.025), (0.172, 0.025), (0.185, 0.012), (0.185, -0.02)]
    stand.add('body', 'stripe', sweep(lambda a, dz, lift: M.skin(zb + dz, a, lift), line(PI / 2 - 0.5, PI / 2 + 0.5, 6), band), smooth=40)
    zh = M.SPINE['hatch']
    yh = M.roof_at(0.0, zh)

    def at_hatch(bm):
        kit.move(bm, 0.0, yh, zh)
        return bm
    stand.add('body', 'fin', at_hatch(lathe([(0.70, -0.043), (0.69, 0.082), (0.52, 0.242), (0.44, 0.235)], 24, closed=True)), smooth=40)
    stand.add('body', 'cream', at_hatch(lathe([(0.51, 0.218), (0.52, 0.257), (0.423, 0.255)], 24, closed=True)), smooth=50)
    stand.add('body', 'dark', at_hatch(lathe([(0.0, -0.03), (0.41, -0.03), (0.41, 0.07), (0.0, 0.07)], 24)))
    stand.add('body', 'metal', kit.box(0.34, 0.085, 0.095, at=(0.0, yh + 0.247, 0.97), bevel=0.01))
    stand.add('body', 'metal', kit.box(0.12, 0.07, 0.05, at=(0.0, yh + 0.2, zh + 0.55), bevel=0.008))


def panel(fn, centre, hx, hy, proud):
    """A raised plate on a surface: chamfered rim, flat-on-the-curve top on a grid."""
    cx, cz = centre
    xs, zs = line(cx - hx, cx + hx, 3), line(cz - hy, cz + hy, 4)
    top = slab(fn, xs, zs, proud, -0.03)
    return top


###############
# The bubble lid
###############

def lid(stand):
    px, py, pz = 0.0, 6.421, 1.45
    ring = lathe([(0.478, 0.0), (0.468, 0.04), (0.443, 0.0)], 24, closed=True)
    kit.move(ring, px, py, pz)
    stand.add('hatch', 'metal', ring, smooth=40)
    rd, hd = M.HATCH['lid'], M.HATCH['lid'] * 0.46
    prof = [(0.0, 0.03)] + [(rd * math.cos(a), 0.03 + hd * math.sin(a)) for a in (0.0, 0.62, 1.15)] + [(0.0, 0.03 + hd)]
    dome = lathe(prof, 24)
    kit.move(dome, px, py, pz)
    stand.add('hatch', 'lid_glass', dome, smooth=60)
    stand.add('hatch', 'bronze', kit.box(0.25, 0.058, 0.10, at=(0.0, py + 0.02, 1.055), bevel=0.008))


def build(stand):
    visor(stand)
    portholes(stand)
    grilles(stand)
    turret(stand)
    spine(stand)
    lid(stand)
