"""Continuous hull skin, stair slot, cargo hatch and side doors in game metres.
The raised waist is built on the fitted sections in blades.install.
"""
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

SPANS = 28                                          # spans across each half of the section
ROWS = 44                                           # ring rows along the hull
LIP_RAISE = 0.05                                    # how far each half's inner membrane bows away from the other


def V(p):
    return Vector(p)


###############
# Small builders
###############

def outline_solid(surf, outline, depth, sink=0.01, chamfer=0.004, rings=2, base=0.0):
    """A closed solid on a surface over a closed outline of (p, q) surface coordinates (metres):
    its top depth proud of base, a chamfered rim, sides sunk below the surface, and inner rings
    toward the middle so a large top follows the curve."""
    n = len(outline)
    cp = sum(p for p, q in outline) / n
    cq = sum(q for p, q in outline) / n

    def toward(p, q, d):
        dp, dq = cp - p, cq - q
        size = math.hypot(dp, dq) or 1.0
        d = min(d, size * 0.5)
        return p + dp / size * d, q + dq / size * d

    bm = bmesh.new()
    low = [bm.verts.new(surf(p, q, base - sink)) for p, q in outline]
    edge = [bm.verts.new(surf(p, q, base + depth - chamfer)) for p, q in outline]
    loops = [low, edge]
    first = [toward(p, q, chamfer) for p, q in outline]
    loops.append([bm.verts.new(surf(p, q, base + depth)) for p, q in first])
    for k in range(1, rings):
        f = 1 - k / rings
        loops.append([bm.verts.new(surf(cp + (p - cp) * f, cq + (q - cq) * f, base + depth)) for p, q in first])
    for a, b in zip(loops, loops[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    mid = bm.verts.new(surf(cp, cq, base + depth))
    last = loops[-1]
    for i in range(n):
        bm.faces.new((last[i], last[(i + 1) % n], mid))
    bm.faces.new(list(reversed(low)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def rrect(p0, p1, q0, q1, r, n=4):
    """A rounded rectangle's outline in (p, q), corners of radius r with n steps each."""
    r = min(r, (p1 - p0) / 2, (q1 - q0) / 2)
    pts = []
    for cx, cy, a0 in ((p1 - r, q1 - r, 0.0), (p0 + r, q1 - r, math.pi / 2), (p0 + r, q0 + r, math.pi), (p1 - r, q0 + r, 1.5 * math.pi)):
        for k in range(n + 1):
            a = a0 + (math.pi / 2) * k / n
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def ellipse(cp, cq, rp, rq, n=24):
    return [(cp + rp * math.cos(TAU * k / n), cq + rq * math.sin(TAU * k / n)) for k in range(n)]


def flank_surf(side, lean=None):
    """The flank as surf(z, y, off): z along, y the shape's height; lean tips z with height."""
    if lean is None:
        return lambda z, y, off: V(M.flank(z, y, side, off))
    k, mid = lean
    return lambda z, y, off: V(M.flank(z + k * (y - mid), y, side, off))


def belly_surf(x, z, off):
    return V(M.on_belly(x, z, off))


def half_shell(upper, zs):
    """One half of the section lofted along the rings: upper (a 0 to pi) or lower (pi to 2 pi),
    closed inside by a membrane between its two stripe edges, fanned to the tip, capped at the stern."""
    a0 = 0.0 if upper else math.pi
    sign = 1.0 if upper else -1.0
    bm = bmesh.new()
    rings = []
    for z in zs[:-1]:
        arc = [M.skin(z, a0 + math.pi * j / SPANS) for j in range(SPANS + 1)]
        p, q = V(arc[-1]), V(arc[0])
        bow = min(1.0, (p - q).length) * min(1.0, (z - M.ZT) / 0.6)
        mid = (p + q) / 2 + Vector((0, sign * LIP_RAISE * bow, 0))
        rings.append([bm.verts.new(c) for c in arc] + [bm.verts.new(mid)])
    tip = bm.verts.new(M.skin(zs[-1], a0))
    n = len(rings[0])
    for low, high in zip(rings, rings[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((low[j], low[k], high[k], high[j]))
    last = rings[-1]
    for j in range(n):
        bm.faces.new((last[j], last[(j + 1) % n], tip))
    bm.faces.new(list(reversed(rings[0])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def well_cutter():
    w = M.WELL
    y0 = 0.4
    return kit.box(2 * w['half'], w['top'] - y0, w['z1'] - w['z0'], at=(0.0, (w['top'] + y0) / 2, (w['z0'] + w['z1']) / 2), bevel=0.0)


###############
# The bay hatch
###############

def bay():
    z0, z1 = M.BAY['z']
    W = 0.13
    # Hull.js translates the green leaf and its seal as complete paint groups.
    # Use the underside paint for the flush flange so the cream adjustment
    # cannot catch half a ring across the y=1.6 threshold on the new keel.
    H = 0.027

    def scaled(inset):
        return lambda u, v, off: belly_surf(u * (M.bay_half(v) - inset), v, off)

    def side_strip(s):
        return lambda u, v, off: belly_surf(s * (M.bay_half(v) - u), v, off)

    rim = [
        kit.shell(scaled(0.0), -1, 1, z0, z0 + W, depth=H, sink=0.02, chamfer=0.012, nu=4, nv=1),
        kit.shell(scaled(0.0), -1, 1, z1 - W, z1, depth=H, sink=0.02, chamfer=0.012, nu=3, nv=1),
        kit.shell(side_strip(1), 0, W, z0 + W - 0.01, z1 - W + 0.01, depth=H - 0.001, sink=0.02, chamfer=0.012, nu=1, nv=4),
        kit.shell(side_strip(-1), 0, W, z0 + W - 0.01, z1 - W + 0.01, depth=H - 0.001, sink=0.02, chamfer=0.012, nu=1, nv=4),
    ]
    dark = kit.shell(scaled(W - 0.02), -1, 1, z0 + W - 0.02, z1 - W + 0.02, depth=0.045, sink=0.03, chamfer=0.002, nu=6, nv=7)
    door = kit.shell(scaled(W + 0.05), -1, 1, z0 + W + 0.05, z1 - W - 0.05, depth=0.053, sink=0.024, chamfer=0.006, nu=6, nv=7)
    return {'belly': kit.join(*rim), 'dark': dark, 'bay': door}


def side_door(side):
    d = M.SIDE_DOOR
    y0, y1 = d['y']
    mid = (y0 + y1) / 2
    surf = flank_surf(side, (d['lean'], mid))
    leaf_out = rrect(d['z'] - d['half'], d['z'] + d['half'], y0, y1, d['round'], n=3)
    seal_out = rrect(d['z'] - d['half'] - 0.026, d['z'] + d['half'] + 0.026, y0 - 0.026, y1 + 0.026, d['round'] + 0.026, n=3)
    # Subdivide the two long edges in height. A straight 1.2 m chord sinks
    # into the rounded flank leaving a break beside the latch.
    def stations(path):
        result = []
        for a, b in zip(path, path[1:] + path[:1]):
            result.append(a)
            if abs(a[1] - b[1]) > 0.8:
                result.extend((a[0], a[1] + f * (b[1] - a[1])) for f in (.25, .5, .75))
        return result

    # Run the gasket around the opening only. A seal disc would break through the
    # shallow door face at grazing angles.
    inner = rrect(d['z'] - d['half'] + .018, d['z'] + d['half'] - .018,
                  y0 + .018, y1 - .018, d['round'] - .018, n=3)
    seal = bmesh.new()
    loops = [[seal.verts.new(surf(z, y, h)) for z, y in stations(path)]
             for path, h in ((seal_out, -.034), (seal_out, .011), (inner, .011), (inner, -.034))]
    for a, b in zip(loops, loops[1:] + loops[:1]):
        for i in range(len(a)):
            seal.faces.new((a[i-1], a[i], b[i], b[i-1]))
    bmesh.ops.recalc_face_normals(seal, faces=seal.faces[:])
    leaf = outline_solid(surf, stations(leaf_out), 0.012, sink=0.01, chamfer=0.005, rings=2)
    lz, ly = d['z'] + 0.16, d['lock_y']
    lock = slab(surf, rect(lz - 0.095, lz + 0.095, ly - 0.04, ly + 0.04), 0.006, sink=0.004, base=0.012)
    a = surf(lz - 0.06, ly, 0.016)
    b = surf(lz + 0.06, ly, 0.016)
    n = (surf(lz, ly, 1.0) - surf(lz, ly, 0.0)).normalized()
    handle = kit.join(
        shipkit.beam(a + n * 0.035, b + n * 0.035, 0.011, segments=5, bevel=0.0),
        shipkit.beam(a, a + n * 0.04, 0.008, square=True, bevel=0.0),
        shipkit.beam(b, b + n * 0.04, 0.008, square=True, bevel=0.0),
    )
    return {'ink': kit.join(seal, lock), 'door': leaf, 'metal': handle}


def slab(surf, outline, depth, sink=0.006, base=0.0):
    """A thin closed slab on the surface over a small convex outline: top and bottom faces only."""
    bm = bmesh.new()
    low = [bm.verts.new(surf(p, q, base - sink)) for p, q in outline]
    top = [bm.verts.new(surf(p, q, base + depth)) for p, q in outline]
    n = len(outline)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((low[i], low[j], top[j], top[i]))
    bm.faces.new(top)
    bm.faces.new(list(reversed(low)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def rect(p0, p1, q0, q1):
    return [(p1, q1), (p0, q1), (p0, q0), (p1, q0)]


def build(stand):
    zs = M.ring_zs(ROWS)
    upper = half_shell(True, zs)
    lower = half_shell(False, zs)
    upper = kit.carve(upper, well_cutter())
    lower = kit.carve(lower, well_cutter())
    stand.add('body', 'hull', upper, smooth=60)
    stand.add('body', 'belly', lower, smooth=60)

    # The dark outline and inset handle use the registered trim paints.
    for side in (1,-1):
        trim = side_door(side)
        stand.add('body','seam',trim['ink'],smooth=40)
        stand.add('body','door',trim['door'],smooth=40)
        stand.add('body','metal',trim['metal'],smooth=40)
        stand.add('body','hull2',
                  slab(flank_surf(side),rect(-.26,-.11,4.38,4.46),.021),smooth=40)

    for paint, bm in bay().items():
        stand.add('body', paint, bm, smooth=30)
