# The Kestrel's closures: everything that shuts the body's openings. The fixed two-pane windscreen
# with its arch, base frame, side frames, centre post and the fairing strip onto the nose; the
# side-hinged canopy bubble (one bow, bolted side straps, seal, latches, hinge arms, inner grab
# handle, the stay's lug); the cargo door on +x standing in its cut (hull skin over a band of
# shield tiles, a ribbed inner pan, a recessed handle, two gooseneck hinges, the strut's lug); the
# sill tread plate on the +x coaming and the fixed grab handle on the rail; the tub and the two
# seats (cushions, headboxes, straps, firing handles) that read through the glass. Every frame
# of the glass is 'glare' (near-black), as today's.
#
# Frame: the contract's: metres, +z the nose, +y up, the deck at y = 0, +x the ship's left. Every
# piece is given in ship coordinates whatever node it goes on; everything is modelled SHUT.
# Nodes: 'body' (windscreen, sill, rail grip, the fixed hinge halves and pins, the body-side lugs),
# 'canopy' (bubble, frames, rails, seal, latches, moving hinge arms, inner handle, stay lug),
# 'cargo' (door skin, tiles, inner pan, handle, moving gooseneck halves, strut lug).
#
# For the page:
#   - no flat face is left for a marking; the stencil band M.MARKS['stencils'] is kept free (the
#     latches' hooks stop at y 2.83, the sill plate at y 2.835 and over).
#   - the canopy release panel and the cargo door's placards are the page's markings: the door's
#     upper skin (hull paint) is plain between z -3.70 and -2.40, y 2.40 to 3.15, facing +x.
#   - sill tread plate: top exactly y 2.86, x 0.88 .. 1.12, z 1.70 .. 2.60, facing +y.
#   - canopy stay: body lug eye at M.CANOPY_STAY['from']; canopy lug eye at the aft frame's
#     inside, bubble(u = M.CANOPY_STAY['to_u'], z = M.CANOPY_STAY['to_z'], off -0.03).
#   - cargo strut: door lug eye near (z -3.70, 45 % up the door, 5 cm inside the skin); body lug
#     eye at z -3.87 just aft of the cut, at y 2.75, 4 cm inside the skin.
#   - the canopy's latch handles at z 1.95 and 3.05 stand on the +x rail's outer face.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

P = M.ARCH                                    # the sections' superellipse power
RAIL = M.RAIL
H = 1e-4                                      # the step of the surfaces' numeric normals


# ---------------------------------------------------------------------------------------------
# Surfaces

def _arch(hw, crown, u):
    """A point of the canopy section rule: u from 0 at the +x rail over the top to pi at -x."""
    c, s = math.cos(u), math.sin(u)
    x = hw * math.copysign(abs(c) ** (2 / P), c)
    y = RAIL + (crown - RAIL) * abs(s) ** (2 / P)
    return x, y


def _catmull(rows, z, k):
    zs = [r[0] for r in rows]
    z = min(max(z, zs[0]), zs[-1])
    i = max(0, min(len(rows) - 2, next((j for j in range(len(rows) - 1) if z <= zs[j + 1]), len(rows) - 2)))
    t = (z - zs[i]) / (zs[i + 1] - zs[i])
    p = [rows[max(i - 1, 0)][k], rows[i][k], rows[i + 1][k], rows[min(i + 2, len(rows) - 1)][k]]
    return 0.5 * (2 * p[1] + (p[2] - p[0]) * t + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * t * t + (3 * p[1] - p[0] - 3 * p[2] + p[3]) * t ** 3)


def _surface(point):
    """surface(u, v, off) from point(u, v): the normal taken numerically, turned away from the
    axis under the crown; one-sided at the rails, where the section stands vertical."""
    def surface(u, v, off=0.0):
        p = Vector(point(u, v))
        if not off:
            return p
        du = (Vector(point(u + H, v)) - p) if u < math.pi / 2 else (p - Vector(point(u - H, v)))
        dv = Vector(point(u, v + H)) - Vector(point(u, v - H))
        n = du.cross(dv)
        if n.length < 1e-12:
            n = Vector((math.copysign(1.0, p.x), 0.0, 0.0))
        n.normalize()
        if n.dot(p - Vector((0.0, RAIL - 0.4, v))) < 0:
            n = -n
        return p + n * off
    return surface


def _bubble_point(u, z):
    x, y = _arch(_catmull(M.BUBBLE, z, 1), _catmull(M.BUBBLE, z, 3), u)
    return (x, y, z)


WS0, WS1 = M.WINDSCREEN['arch'], M.WINDSCREEN['base']


def _screen_point(u, z):
    k = (z - WS0[0]) / (WS1[0] - WS0[0])
    x, y = _arch(WS0[1] + (WS1[1] - WS0[1]) * k, WS0[2] + (WS1[2] - WS0[2]) * k, u)
    return (x, y, z)


bubble = _surface(_bubble_point)
screen = _surface(_screen_point)
DOOR_Y = (M.CARGO['head'] - 0.01, M.CARGO['sill'] + 0.01)    # the door's edges: 1 cm inside the cut
DOOR_Z = (M.CARGO['z'][0] + 0.01, M.CARGO['z'][1] - 0.01)


def door(t, z, off=0.0):
    """The body's skin over the cargo door: t 0 at the door's head to 1 at its sill."""
    y = DOOR_Y[0] + (DOOR_Y[1] - DOOR_Y[0]) * t
    return M.body_point(z, M.angle_at(z, y), off)


def _tile_seams():
    """Heights inside the door's tile band where the body's heat tiles beside it have a row seam:
    the body lays them from the shield line round to the belly about 0.70 m apart along the skin."""
    z = M.CARGO_MID
    u0 = M.angle_at(z, M.SHIELD_Y)
    us = [u0 + (math.pi - u0) * i / 400 for i in range(401)]
    pts = [M.body_point(z, u) for u in us]
    run = [0.0]
    for p, q in zip(pts, pts[1:]):
        run.append(run[-1] + (q - p).length)
    rows = max(1, round(run[-1] / 0.70))
    seams = []
    for r in range(1, rows):
        at = run[-1] * r / rows
        i = next(k for k in range(len(run)) if run[k] >= at)
        if M.CARGO['sill'] + 0.05 < pts[i].y < M.SHIELD_Y - 0.05:
            seams.append(pts[i].y)
    return seams


def _t_at(y):
    return (y - DOOR_Y[0]) / (DOOR_Y[1] - DOOR_Y[0])


def slab(surface, u0, u1, v0, v1, off0, off1, nu=4, nv=1, bev=0.0):
    """A closed solid between off0 and off1 over a patch of a surface, its edges bevelled."""
    bm = shipkit.panel(surface, u0, u1, v0, v1, depth=off1, sink=-off0, nu=nu, nv=nv, closed=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bev:
        kit.bevel(bm, bev, sharper_than=40.0)
    return bm


def stud(at, normal, r, h, segments=6):
    """A bolt head or a stud standing on a surface: a short cylinder along its normal, half sunk."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segments, radius1=r, radius2=r * 0.8, depth=h)
    return shipkit.place(bm, at, normal)


def pin(r, h, at, axis='z', segments=8):
    """A plain round barrel (a hinge knuckle, a pin, a lug's eye): a prism of segments sides."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segments, radius1=r, radius2=r, depth=h)
    shipkit.aim(bm, '+y')
    bm = kit.turn(bm, 'x', -90) if axis == 'z' else (kit.turn(bm, 'z', -90) if axis == 'x' else kit.turn(bm, 'x', 0))
    return kit.move(bm, *at)


def _normal(surface, u, v):
    return (surface(u, v, 0.01) - surface(u, v, 0.0)).normalized()


# ---------------------------------------------------------------------------------------------
# The windscreen (node body)

def windscreen(stand):
    z0, z1 = WS0[0], WS1[0]                                          # 3.55 aft .. 4.30 fore
    g = math.acos(min(1.0, (0.012 / WS1[1]) ** (P / 2)))             # the post's half gap in u
    gu = math.pi / 2 - g
    panes = [slab(screen, 0.0, math.pi / 2 - gu, z0 + 0.012, z1 - 0.012, -0.004, 0.004, nu=8, nv=2),
             slab(screen, math.pi / 2 + gu, math.pi, z0 + 0.012, z1 - 0.012, -0.004, 0.004, nu=8, nv=2)]
    stand.add('body', 'glass', kit.join(*panes), smooth=60)
    arch = slab(screen, 0.0, math.pi, z0 + 0.003, z0 + 0.063, -0.025, 0.025, nu=10, bev=0.007)       # the arch: 6 cm by 5 cm, as today's hoop
    sides = [slab(screen, a, b, z0 + 0.06, z1 - 0.03, -0.012, 0.012, nu=2, nv=2, bev=0.004)
             for a, b in ((0.0, 0.07), (math.pi - 0.07, math.pi))]
    post = shipkit.beam(screen(math.pi / 2, z0 + 0.06, 0.0045), screen(math.pi / 2, z1 - 0.03, 0.0045), 0.0175, square=True, bevel=0.003)
    base = slab(screen, 0.0, math.pi, z1 - 0.035, z1 + 0.004, -0.012, 0.009, nu=10, bev=0.003)       # low base frame in the anti-glare
    fair = slab(M.body_surface, -0.80, 0.80, z1 - 0.03, z1 + 0.06, -0.012, 0.0025, nu=10, nv=1)  # flush strip on the nose: 2.5 mm proud
    stand.add('body', 'glare', kit.join(arch, post, *sides, base, fair), smooth=40)


# ---------------------------------------------------------------------------------------------
# The canopy (node canopy) and its fixed hinge halves (node body)

def _rail_surface(side):
    def surface(u, v, off=0.0):
        hw = _catmull(M.BUBBLE, v, 1)
        return Vector((side * (hw + u), RAIL + 0.002 + off, v))
    return surface


def canopy(stand):
    za, zf = M.BUBBLE[0][0], M.BUBBLE[-1][0]                         # 1.30 aft .. 3.55 fore
    glass = slab(bubble, 0.0, math.pi, za + 0.01, zf - 0.03, -0.004, 0.004, nu=12, nv=4)
    stand.add('canopy', 'glass', glass, smooth=60)
    frames = [slab(bubble, 0.0, math.pi, za - 0.005, za + 0.045, -0.035, 0.016, nu=10, bev=0.006),          # aft frame round z 1.32
              slab(bubble, 0.0, math.pi, M.BOW - 0.0225, M.BOW + 0.0225, -0.030, 0.012, nu=10, bev=0.005),  # the one bow, 4.5 cm
              slab(bubble, 0.0, math.pi, 3.525 - 0.018, 3.525 + 0.02, -0.022, 0.016, nu=10, bev=0.005)]     # front frame
    for side in (1, -1):
        rs = _rail_surface(side)
        a, b = (-0.03, 0.028) if side > 0 else (-0.028, 0.03)
        frames.append(slab(rs, a, b, za - 0.004, 3.545, 0.0, 0.066, nu=1, nv=4, bev=0.006))      # the rail
        u0, u1 = (0.04, 0.14) if side > 0 else (math.pi - 0.14, math.pi - 0.04)
        frames.append(slab(bubble, u0, u1, za + 0.04, 3.51, -0.010, 0.008, nu=1, nv=4, bev=0.003))  # the bolted sill strap
    stand.add('canopy', 'glare', kit.join(*frames), smooth=40)
    metal = []
    for side in (1, -1):                                             # the sill straps' screw rows
        u = 0.09 if side > 0 else math.pi - 0.09
        n = 9
        for i in range(n):
            z = za + 0.08 + (3.48 - za - 0.08) * i / (n - 1)
            metal.append(stud(bubble(u, z, 0.008), _normal(bubble, u, z), 0.005, 0.004, segments=4))
    for z in M.CANOPY_LATCHES_Z:                                     # the latches on the +x rail
        hw = _catmull(M.BUBBLE, z, 1)
        x = hw + 0.028
        metal.append(kit.box(0.022, 0.05, 0.11, at=(x + 0.006, RAIL + 0.036, z), bevel=0.004))   # housing
        metal.append(kit.box(0.014, 0.05, 0.03, at=(x - 0.002, RAIL - 0.008, z + 0.03), bevel=0.003))  # hook
        metal.append(shipkit.beam((x + 0.02, RAIL + 0.05, z - 0.045), (x + 0.024, RAIL + 0.03, z + 0.06), 0.006))  # lever
    for z in M.CANOPY_HINGES_Z:                                      # the moving hinge arms on -x: knuckle, arm, bolted plate
        hx, hy = M.CANOPY_HINGE[0], M.CANOPY_HINGE[1]
        ox = -(_catmull(M.BUBBLE, z, 1) + 0.03)                      # the -x rail's outer face
        metal.append(pin(0.02, 0.05, (hx, hy, z), axis='z', segments=8))
        metal.append(shipkit.beam((hx, hy, z), (ox - 0.012, hy + 0.05, z), 0.012, square=True, bevel=0.003))
        metal.append(kit.box(0.010, 0.05, 0.13, at=(ox - 0.004, hy + 0.04, z), bevel=0.003))
        for dz in (-0.04, 0.04):
            metal.append(stud(Vector((ox - 0.009, hy + 0.04, z + dz)), Vector((-1, 0, 0)), 0.005, 0.004, segments=4))
    sz, su = M.CANOPY_STAY['to_z'] + 0.03, M.CANOPY_STAY['to_u']
    at = bubble(su, sz, -0.045)
    metal.append(kit.box(0.04, 0.03, 0.035, at=at, bevel=0.004))   # the stay's lug on the aft frame
    metal.append(pin(0.012, 0.045, at, axis='z', segments=8))
    stand.add('canopy', 'metal', kit.join(*metal))
    seal_rail = kit.tube([Vector((_catmull(M.BUBBLE, z, 1) + 0.004, RAIL - 0.004, z)) for z in (1.31, 1.8, 2.4, 3.0, 3.54)], 0.009, segments=5, steps=1)
    stand.add('canopy', 'dark', seal_rail)
    hp = [bubble(math.pi / 2 + a, M.BOW + 0.18, -0.004) for a in (-0.32, 0.32)]
    ins = [bubble(math.pi / 2 + a, M.BOW + 0.18, -0.06) for a in (-0.30, 0.30)]
    handle = kit.tube([hp[0], ins[0], ins[1], hp[1]], 0.011, segments=6, steps=2)
    stand.add('canopy', 'yellow', handle)
    fixed = []
    for z in M.CANOPY_HINGES_Z:                                      # the fixed halves and their pins
        hx, hy = M.CANOPY_HINGE[0], M.CANOPY_HINGE[1]
        for dz in (-0.04, 0.04):                                     # the clevis ears either side of the knuckle
            fixed.append(pin(0.02, 0.028, (hx, hy, z + dz), axis='z', segments=8))
            fixed.append(kit.box(0.05, 0.03, 0.028, at=(hx - 0.04, hy - 0.012, z + dz), bevel=0.004))
        fixed.append(kit.box(0.11, 0.014, 0.15, at=(hx - 0.04, hy - 0.003, z), bevel=0.004))   # the base plate on the coaming
    fx = Vector(M.CANOPY_STAY['from'])
    fixed.append(kit.box(0.04, 0.035, 0.04, at=fx - Vector((0, 0.015, 0)), bevel=0.004))  # the stay's body lug
    fixed.append(pin(0.012, 0.05, fx, axis='z', segments=8))
    stand.add('body', 'metal', kit.join(*fixed))
    pins = [pin(0.0075, 0.12, (M.CANOPY_HINGE[0], M.CANOPY_HINGE[1], z), axis='z', segments=6) for z in M.CANOPY_HINGES_Z]
    stand.add('body', 'bright', kit.join(*pins))


# ---------------------------------------------------------------------------------------------
# The cargo door (node cargo) and its fixed halves (node body)

def cargo(stand):
    z0, z1 = DOOR_Z
    ts = _t_at(M.SHIELD_Y)                                           # where the tiles start
    hull = slab(door, 0.0, ts - 0.004, z0, z1, -0.033, 0.004, nu=5, nv=3, bev=0.004)
    stand.add('cargo', 'hull', hull, smooth=40)
    th = _t_at(M.CARGO['sill'] + 0.2 * (M.CARGO['head'] - M.CARGO['sill']))   # the handle a fifth up
    hz = (sum(M.CARGO['z']) / 2 - 0.09, sum(M.CARGO['z']) / 2 + 0.09)
    hole = (th - 0.03, th + 0.03, hz[0], hz[1])
    lower = slab(door, ts + 0.002, 1.0, z0, z1, -0.036, -0.0035, nu=4, nv=4)                # the tiles' bed, seen in the grout
    lower = kit.carve(lower, slab(door, hole[0], hole[1], hole[2], hole[3], -0.06, 0.03))
    bmesh.ops.recalc_face_normals(lower, faces=lower.faces)
    stand.add('cargo', 'grout', lower)
    edges = [ts + 0.004] + [_t_at(y) for y in _tile_seams()] + [1.0]  # the body's tile rows carried across, same heights
    zc = (z0 + z1) / 2                                               # two columns, as wide as the body's tiles
    tiles = []
    for ta, tb in zip(edges, edges[1:]):
        for za, zb in ((z0, zc - 0.005), (zc + 0.005, z1)):
            tile = slab(door, ta + 0.005, tb - 0.005, za, zb, -0.012, 0.011, nu=1, nv=2, bev=0.003)
            if ta < hole[1] and tb > hole[0] and za < hole[3] and zb > hole[2]:
                tile = kit.carve(tile, slab(door, hole[0] - 0.014, hole[1] + 0.014, hole[2] - 0.014, hole[3] + 0.014, -0.06, 0.03))
            tiles.append(tile)
    tiles.append(slab(door, ts - 0.004, ts + 0.004, z0, z1, -0.012, 0.0075, nu=1, nv=3))   # the cap strip on the shield line
    tiles = kit.join(*tiles)
    bmesh.ops.recalc_face_normals(tiles, faces=tiles.faces)
    stand.add('cargo', 'shield', tiles)
    bezel = slab(door, hole[0] - 0.014, hole[1] + 0.014, hole[2] - 0.014, hole[3] + 0.014, -0.012, 0.004, nu=2, nv=2, bev=0.003)
    bezel = kit.carve(bezel, slab(door, hole[0], hole[1], hole[2], hole[3], -0.06, 0.03))
    bar = shipkit.beam(door(th, hz[0] - 0.005, -0.016), door(th, hz[1] + 0.005, -0.016), 0.008)
    stand.add('cargo', 'metal', kit.join(bezel, bar))
    pocket = slab(door, hole[0] - 0.012, hole[1] + 0.012, hole[2] - 0.012, hole[3] + 0.012, -0.05, -0.03, nu=1, nv=1)
    stand.add('cargo', 'dark', pocket)
    inner = [slab(door, 0.03, 0.97, z0 + 0.04, z1 - 0.04, -0.044, -0.03, nu=4, nv=1)]   # the pan
    for t in (0.34, 0.68):                                           # two ribs along z
        inner.append(slab(door, t - 0.012, t + 0.012, z0 + 0.04, z1 - 0.04, -0.075, -0.04, nu=1, nv=2))
    for a, b, c, d in ((0.02, 0.055, z0 + 0.03, z1 - 0.03), (0.945, 0.98, z0 + 0.03, z1 - 0.03),
                       (0.055, 0.945, z0 + 0.03, z0 + 0.06), (0.055, 0.945, z1 - 0.06, z1 - 0.03)):
        inner.append(slab(door, a, b, c, d, -0.07, -0.035, nu=2 if b - a > 0.5 else 1, nv=1 if b - a > 0.5 else 2))
    stand.add('cargo', 'structure', kit.join(*inner))
    hx, hy, _ = M.CARGO_HINGE
    moving, fixed = [], []
    for z in (-3.55, -2.55):                                         # the goosenecks
        moving.append(pin(0.02, 0.04, (hx, hy, z), axis='z', segments=8))
        neck = [Vector((hx, hy, z)), door(0.0, z, -0.03) + Vector((0, 0.012, 0)), door(0.10, z, -0.06), door(0.24, z, -0.06)]
        moving.append(kit.tube(neck, 0.012, segments=6, steps=1))
        moving.append(kit.box(0.03, 0.10, 0.06, at=door(0.20, z, -0.045), bevel=0.004))
        for dz in (-0.036, 0.036):
            fixed.append(pin(0.02, 0.03, (hx, hy, z + dz), axis='z', segments=8))
        fixed.append(slab(M.body_surface, M.angle_at(z, 3.42), M.angle_at(z, 3.262), z - 0.07, z + 0.07, -0.01, 0.01, nu=2, nv=1, bev=0.003))
    lug = door(_t_at(M.CARGO['sill'] + 0.45 * (M.CARGO['head'] - M.CARGO['sill'])), -3.70, -0.06)
    moving.append(kit.box(0.025, 0.04, 0.04, at=lug, bevel=0.004))   # the strut's door lug
    moving.append(pin(0.011, 0.05, lug, axis='x', segments=8))
    stand.add('cargo', 'metal', kit.join(*moving))
    blug = M.body_point(-3.87, M.angle_at(-3.87, 2.75), -0.04)
    fixed.append(kit.box(0.03, 0.04, 0.04, at=blug, bevel=0.004))   # the strut's body lug
    fixed.append(pin(0.011, 0.05, blug, axis='x', segments=8))
    stand.add('body', 'metal', kit.join(*fixed))
    pins = [pin(0.008, 0.12, (hx, hy, z), axis='z', segments=6) for z in (-3.55, -2.55)]
    stand.add('body', 'bright', kit.join(*pins))


# ---------------------------------------------------------------------------------------------
# The sill's tread plate and the rail's grab handle (node body)

def sill(stand):
    x0, x1 = M.SILL['x']
    z0, z1 = M.SILL['z']
    top = M.SILL['y']                                                # 2.86: never higher
    b = 0.018
    rim = [kit.box(x1 - x0, 0.025, b, at=((x0 + x1) / 2, top - 0.0125, z0 + b / 2), bevel=0.0),
           kit.box(x1 - x0, 0.025, b, at=((x0 + x1) / 2, top - 0.0125, z1 - b / 2), bevel=0.0),
           kit.box(b, 0.025, z1 - z0 - 2 * b + 0.002, at=(x0 + b / 2, top - 0.0125, (z0 + z1) / 2), bevel=0.003),
           kit.box(b, 0.025, z1 - z0 - 2 * b + 0.002, at=(x1 - b / 2, top - 0.0125, (z0 + z1) / 2), bevel=0.003)]
    ribs = []
    n = 7
    for i in range(n):
        z = z0 + b + 0.02 + (z1 - z0 - 2 * b - 0.04) * i / (n - 1)
        ribs.append(kit.box(x1 - x0 - 2 * b + 0.004, 0.012, 0.012, at=((x0 + x1) / 2, top - 0.006, z), bevel=0.0))
    stand.add('body', 'metal', kit.join(*rim, *ribs))
    grit = kit.box(x1 - x0 - 2 * b + 0.002, 0.02, z1 - z0 - 2 * b + 0.002, at=((x0 + x1) / 2, top - 0.0035 - 0.01, (z0 + z1) / 2), bevel=0.001)
    stand.add('body', 'tyre', grit)
    gx, gy, gz = M.RAIL_GRIP
    grip = kit.tube([Vector((gx, RAIL - 0.01, gz - 0.14)), Vector((gx, gy, gz - 0.11)), Vector((gx, gy + 0.005, gz)),
                     Vector((gx, gy, gz + 0.11)), Vector((gx, RAIL - 0.01, gz + 0.14))], 0.012, segments=6, steps=2)
    stand.add('body', 'yellow', grip)
    feet = [pin(0.02, 0.012, (gx, RAIL + 0.002, gz + dz), axis='y', segments=8) for dz in (-0.135, 0.135)]
    stand.add('body', 'metal', kit.join(*feet))


# ---------------------------------------------------------------------------------------------
# The tub and the two seats behind the glass (node body): what makes the canopy the ship's face
# from outside (today's hull.js tub). A little inside the page's own cockpit (../cockpit.js),
# which covers it from within; sizes from plan.js COCKPIT and SEATS.

TUB = {'floor': 2.28, 'wall': 0.86, 'z': (M.BUBBLE[0][0] + 0.02, WS0[0] - 0.02)}
SEATS = {'x': 0.44, 'pan': 2.58, 'z': (2.00, 2.48), 'back': 1.90, 'head': 3.58, 'wide': 0.44}


def seats(stand):
    t0, t1 = TUB['z']
    zm, zl = (t0 + t1) / 2, t1 - t0
    fl, wl = TUB['floor'], TUB['wall']
    tub = [kit.box(2 * wl, 0.04, zl, at=(0, fl - 0.03, zm), bevel=0.0)]                      # the floor
    tub += [kit.box(0.03, RAIL - 0.02 - fl, zl, at=(s * (wl + 0.015), (RAIL - 0.02 + fl) / 2, zm), bevel=0.0) for s in (1, -1)]
    stand.add('body', 'dark', kit.join(*tub))
    panel = kit.turn(kit.box(1.44, 0.42, 0.26, bevel=0.0), 'x', -17.0)                        # the panel's back, leaning
    shade = kit.box(1.24, 0.04, 0.55, at=(0, 3.045, 3.72), bevel=0.012)                       # the glare shield over it
    stand.add('body', 'glare', kit.join(kit.move(panel, 0, 2.84, 3.68), shade))
    S = SEATS
    zc, zd = (S['z'][0] + S['z'][1]) / 2, S['z'][1] - S['z'][0]
    w = S['wide']
    frames, cushions, heads, straps, handles = [], [], [], [], []
    for x in (S['x'], -S['x']):
        frames.append(kit.box(w, 0.16, zd - 0.04, at=(x, S['pan'] - 0.1, zc), bevel=0.0))        # the pan's bucket
        frames.append(kit.box(w, S['head'] - 0.32 - S['pan'], 0.10, at=(x, (S['head'] - 0.32 + S['pan']) / 2, S['back'] + 0.02), bevel=0.0))
        cushions.append(kit.box(w - 0.06, 0.08, zd - 0.08, at=(x, S['pan'], zc), bevel=0.025))   # the seat cushion
        cushions.append(kit.box(w - 0.08, S['head'] - 0.44 - S['pan'], 0.05, at=(x, (S['head'] - 0.38 + S['pan']) / 2, S['back'] + 0.09), bevel=0.02))
        heads.append(kit.box(0.36, 0.28, 0.18, at=(x, S['head'] - 0.17, S['back']), bevel=0.03))  # the headbox
        for dx in (-0.1, 0.1):                                                                 # the shoulder straps
            straps.append(kit.box(0.05, 0.5, 0.012, at=(x + dx, S['head'] - 0.56, S['back'] + 0.125), bevel=0.0))
        handles.append(kit.box(0.12, 0.03, 0.03, at=(x, S['pan'] + 0.05, S['z'][1] - 0.03), bevel=0.0))    # the firing handle
    stand.add('body', 'glare', kit.join(*frames))
    stand.add('body', 'plate', kit.join(*cushions))
    stand.add('body', 'structure', kit.join(*heads))
    stand.add('body', 'dark', kit.join(*straps))
    stand.add('body', 'yellow', kit.join(*handles))


def build(stand):
    windscreen(stand)
    seats(stand)
    canopy(stand)
    cargo(stand)
    sill(stand)
