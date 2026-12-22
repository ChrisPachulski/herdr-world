# Ship-scale shapes and the ship's model, for hulls built in Blender (world/ships/blender/build.py).
# The droid kit (world/droids/kit.py) makes things a metre high; a ship is 5 to 70 m long, so its
# bevels, its baked shade and its previews are scaled here. Every shape gives back a closed solid,
# a new bmesh in the ship's coordinates (world/ships/contract.md): metres, +z the nose, +y up, the
# deck at y = 0, centred on x = 0. A shape of several materials gives back {role: bmesh}, and
# stand.add(node, {role: material}, shapes) adds them all. Shapes placed on a surface are built in
# a local frame (x across, y up the surface, z out of it, z = 0 on it) and put there with place().
# Nothing here is random without a seed. Triangle counts are for the default arguments.
import math
import os
import random
import shutil
import subprocess
import sys
import time

import bmesh
import bpy
from mathutils import Matrix, Vector

import kit

TAU = math.tau
UP = Vector((0, 1, 0))


# ---------------------------------------------------------------------------------------------
# Putting a shape where it belongs.

def aim(bm, axis):
    """Turns a shape built along +y to lie along axis, one of '+x' '-x' '+y' '-y' '+z' '-z'."""
    turns = {'+y': None, '-y': ('X', 180), '+z': ('X', 90), '-z': ('X', -90), '+x': ('Z', -90), '-x': ('Z', 90)}
    if turns[axis]:
        a, d = turns[axis]
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(d), 3, a))
    return bm


def along(bm, direction):
    """Turns a shape built along +y to lie along any direction (a vector), about the origin."""
    q = UP.rotation_difference(Vector(direction).normalized())
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=q.to_matrix())
    return bm


def frame(normal, up=(0, 1, 0)):
    """The local frame on a surface: (across, up, out) unit vectors for a face whose normal is
    normal, its up as near the given up as the face allows."""
    n = Vector(normal).normalized()
    u = Vector(up)
    if abs(n.dot(u.normalized())) > 0.95:
        u = Vector((0, 0, 1))
    x = u.cross(n).normalized()
    return x, n.cross(x), n


def place(bm, at, normal, up=(0, 1, 0)):
    """Puts a shape built in the local frame (x across, y up, z out, z = 0 on the surface) at the
    point at on a surface facing normal."""
    x, y, n = frame(normal, up)
    m = Matrix((x, y, n)).transposed()
    for v in bm.verts:
        v.co = Vector(at) + m @ v.co
    return bm


def place_all(shapes, at, normal, up=(0, 1, 0)):
    """place() for every bmesh of a {role: bmesh}."""
    for bm in shapes.values():
        place(bm, at, normal, up)
    return shapes


def beam(p0, p1, r, segments=8, bevel=None, square=False):
    """A rod from p0 to p1 of radius r (square: a bar r either side), ends chamfered. 8 segments:
    about 40 triangles; square: 44."""
    a, b = Vector(p0), Vector(p1)
    length = (b - a).length
    bev = r * 0.25 if bevel is None else bevel
    bm = kit.box(2 * r, length, 2 * r, bevel=bev) if square else kit.cylinder(r, length, segments=segments, bevel=bev)
    along(bm, b - a)
    return kit.move(bm, *((a + b) / 2))


# ---------------------------------------------------------------------------------------------
# The hull.

FIELDS = ('rx', 'ry', 'cx', 'cy', 'n', 'top', 'bottom')
DEFAULTS = {'cx': 0.0, 'cy': 0.0, 'n': 2.0, 'top': 1.0, 'bottom': 1.0}


def _catmull(p0, p1, p2, p3, t):
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t)


def station_at(stations, z):
    """The section of a fuselage at z: its fields smoothly between the stations (see fuselage)."""
    ss = sorted(stations, key=lambda s: s['z'])
    z = min(max(z, ss[0]['z']), ss[-1]['z'])
    i = max(0, min(len(ss) - 2, next((k for k in range(len(ss) - 1) if z <= ss[k + 1]['z']), len(ss) - 2)))
    t = (z - ss[i]['z']) / max(1e-9, ss[i + 1]['z'] - ss[i]['z'])
    q = [ss[max(i - 1, 0)], ss[i], ss[i + 1], ss[min(i + 2, len(ss) - 1)]]
    out = {'z': z}
    for f in FIELDS:
        vals = [s.get(f, DEFAULTS.get(f)) for s in q]
        out[f] = _catmull(*vals, t)
    out['rx'], out['ry'] = max(out['rx'], 1e-4), max(out['ry'], 1e-4)
    out['n'] = max(out['n'], 1.2)
    return out


def section_point(s, u, off=0.0):
    """The point at angle u round a section (0 the top, toward +x), raised off along its normal."""
    sn, cs = math.sin(u), math.cos(u)
    e = 2.0 / s['n']
    x = math.copysign(abs(sn) ** e, sn) * s['rx']
    y = math.copysign(abs(cs) ** e, cs) * s['ry'] * (s['top'] if cs >= 0 else s['bottom'])
    p = Vector((s['cx'] + x, s['cy'] + y, s['z']))
    if off:
        d = 1e-3
        a = section_point(s, u - d)
        b = section_point(s, u + d)
        n = Vector((a.y - b.y, b.x - a.x, 0.0))              # u runs clockwise seen from the nose, so this is outward
        if n.length < 1e-9:
            n = Vector((math.sin(u), math.cos(u), 0.0))
        p += n.normalized() * off
    return p


def fuselage_lines(stations, segments=48, ring=0.4):
    """The lines fuselage() puts its vertices on: (us, zs), the angles round it and the z of each
    ring. Give them to seamed() as grid, so its seams follow the skin's own facets."""
    ss = sorted(stations, key=lambda s: s['z'])
    zs = []
    for a, b in zip(ss, ss[1:]):
        steps = max(1, math.ceil((b['z'] - a['z']) / ring))
        zs.extend(a['z'] + (b['z'] - a['z']) * k / steps for k in range(steps))
    zs.append(ss[-1]['z'])
    if kit.FAR is not None:                                 # the rings its outline needs, seen from above and from the side
        segments = max(8, kit.around(segments, max(max(s['rx'], s['ry']) for s in ss)))
        at = [station_at(ss, z) for z in zs]
        kept = set()
        for line in (lambda s: (s['z'], s['cx'] + s['rx'], 0), lambda s: (s['z'], s['cx'] - s['rx'], 0), lambda s: (s['z'], s['cy'] + s['ry'] * s['top'], 0), lambda s: (s['z'], s['cy'] - s['ry'] * s['bottom'], 0)):
            kept.update(p[0] for p in kit.thinned([line(s) for s in at]))
        zs = [z for z in zs if z in kept]
    return [TAU * j / segments for j in range(segments)], zs


def fuselage(stations, segments=48, ring=0.4, inset=0.0):
    """A fuselage lofted along z through stations, each {z, rx, ry} with optional cx, cy (the
    section's middle), n (superellipse power: 2 round, 3 to 6 squarer, a flat-sided hull) and
    top, bottom (multiply ry above and below the middle: bottom 0.5 a flatter belly). Rings are
    put about ring metres apart along a smooth curve through the stations (fuselage_lines()).
    inset sinks the whole skin that far under the stations' surface: the core under plated()
    (pass plated() the same inset). Ends are capped flat; give an end station a small rx and ry
    for a pointed nose. About 2 * segments * length / ring triangles (12 m: 2900)."""
    ss = sorted(stations, key=lambda s: s['z'])
    us, zs = fuselage_lines(ss, segments, ring)
    segments = len(us)
    bm = bmesh.new()
    rings = []
    for z in zs:
        s = station_at(ss, z)
        rings.append([bm.verts.new(section_point(s, u, -inset)) for u in us])
    for low, high in zip(rings, rings[1:]):
        for j in range(segments):
            k = (j + 1) % segments
            bm.faces.new((low[j], low[k], high[k], high[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def on_fuselage(stations):
    """For plated() and kit.shell(): the fuselage's skin, u the angle round it from the top toward
    +x (radians), v the distance along z."""
    return lambda u, v, off: section_point(station_at(stations, v), u, off)


def _arc(f, a, b, samples=96):
    """Where a curve f(t) for t in a..b has gone by each arc length: (lengths, ts)."""
    ts = [a + (b - a) * k / samples for k in range(samples + 1)]
    lengths = [0.0]
    for t0, t1 in zip(ts, ts[1:]):
        lengths.append(lengths[-1] + (f(t1) - f(t0)).length)
    return lengths, ts


def _at_length(lengths, ts, s):
    """The t at arc length s along a curve measured by _arc."""
    s = min(max(s, 0.0), lengths[-1])
    for k in range(1, len(lengths)):
        if lengths[k] >= s:
            f = (s - lengths[k - 1]) / max(1e-12, lengths[k] - lengths[k - 1])
            return ts[k - 1] + (ts[k] - ts[k - 1]) * f
    return ts[-1]


def panel(surface, u0, u1, v0, v1, depth=0.004, sink=0.02, nu=4, nv=4, closed=True, inset=None):
    """One skin panel: the surface between u0..u1 and v0..v1 lifted depth off it on a grid of nu
    by nv faces that follows its curve, with square sides going sink under it and an underside
    that follows the curve too (closed=False leaves the underside off: for a panel whose sides
    go down into a solid, where nothing can see it). Given inset (how far the core under it is
    sunk under the surface), nu and nv are raised as far as needed that no face of the panel dips
    under that core. About 4 * nu * nv + 4 * (nu + nv) triangles, 2 * nu * nv + 4 * (nu + nv) open."""
    if kit.FAR is not None:
        nu, nv = kit.chords(surface, u0, u1, v0, v1, nu, nv)
        depth += kit.proud()
    elif inset is not None:
        room = _room(depth, inset)
        nu = max(nu, _faces_for(surface, u0, u1, [v0, (v0 + v1) / 2, v1], True, 0.0, room, 1e9))
        nv = max(nv, _faces_for(surface, v0, v1, [u0, (u0 + u1) / 2, u1], False, 0.0, room, 1e9))
    bm = bmesh.new()
    us = [u0 + (u1 - u0) * i / nu for i in range(nu + 1)]
    vs = [v0 + (v1 - v0) * j / nv for j in range(nv + 1)]
    top = [[bm.verts.new(surface(u, v, depth)) for v in vs] for u in us]
    tops = [bm.faces.new((top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1])) for i in range(nu) for j in range(nv)]
    rim = [(i, 0) for i in range(nu + 1)] + [(nu, j) for j in range(1, nv + 1)] + [(i, nv) for i in range(nu - 1, -1, -1)] + [(0, j) for j in range(nv - 1, 0, -1)]
    under = [[bm.verts.new(surface(u, v, -sink)) for v in vs] for u in us]
    low = {(i, j): under[i][j] for i, j in rim}
    for (i, j), (k, l) in zip(rim, rim[1:] + rim[:1]):
        bm.faces.new((top[k][l], top[i][j], low[(i, j)], low[(k, l)]))
    if not closed:
        for row in under:
            for v in row:
                if not v.link_faces:
                    bm.verts.remove(v)
        bm.normal_update()
        f = tops[0]
        out = surface((us[0] + us[1]) / 2, (vs[0] + vs[1]) / 2, 1.0) - surface((us[0] + us[1]) / 2, (vs[0] + vs[1]) / 2, 0.0)
        if f.normal.dot(out) < 0:         # an open shell cannot be righted by recalc: face it out by the surface's own normal
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        return bm
    for i in range(nu):                                     # a curved underside, not one bent n-gon that pokes through
        for j in range(nv):
            bm.faces.new((under[i][j], under[i][j + 1], under[i + 1][j + 1], under[i + 1][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _room(depth, inset):
    """How far a panel's flat faces may cut under the curve before they dip under its core: its
    height over the surface and the core's depth under it, less 2 mm for the core's own facets."""
    return max(0.0005, depth + inset - 0.002)


def _faces_for(surface, a, b, others, along_u, length, tol, longest):
    """How many faces a panel needs across a..b so that no chord sinks more than tol under the
    surface, checked along several lines across the panel (others: the other parameter's values)."""
    point = (lambda t, o: surface(t, o, 0.0)) if along_u else (lambda t, o: surface(o, t, 0.0))
    n = max(1, math.ceil(length / longest))
    while n < 64:
        worst = 0.0
        for o in others:
            for k in range(n):
                t0, t1 = a + (b - a) * k / n, a + (b - a) * (k + 1) / n
                for f in (0.25, 0.5, 0.75):
                    chord = point(t0, o).lerp(point(t1, o), f)
                    worst = max(worst, (point(t0 + (t1 - t0) * f, o) - chord).length)
        if worst <= tol:
            return n
        n += 1
    return n


def plated(surface, u0, u1, v0, v1, panel_size=(1.2, 1.2), gap=0.008, depth=0.004, inset=0.006, seed=1, stagger=0.5, jitter=0.25, odd=0.12, tol=None, longest=1.0):
    """Armour: the surface between u0..u1 and v0..v1 cut into separate plates about panel_size
    (across u, along v) metres with real gaps gap wide between them, each depth proud of the
    surface and following its curve. For flat or gently curved armour where the gaps are meant
    to show; most hulls want seamed() instead, which is cheaper and can never show a core.
    Rows are staggered by stagger of a panel and every seam moves up to jitter of a panel; a share
    odd stand 3 mm prouder or sit 2.5 mm lower, chosen by seed. Lay it on a core of a paint about
    0.6 of the plates' colour (never black) sunk inset under the surface (fuselage(...,
    inset=0.006)), and pass the same inset here. No plate ever dips under that core: each has as
    many faces as keep its chords within depth + inset - 2 mm of the curve whatever tol says
    (tol only asks for a tighter fit; asking a looser one than the inset allows prints a
    WARNING: line and is not done). Gives {'plates', 'odd'}, open underneath (their sides go down
    into the core). Cost, at depth 4 mm, inset 6 mm and 1.2 m plates: a face spans
    sqrt(8 * R * 0.008) m across a curve of radius R, and a plate takes 2 * nu * nv + 4 * (nu + nv)
    triangles; per square metre that is about 17 flat, 22 on a cylinder of R 5 m, 28 at R 2 m,
    33 at R 1 m, and on a doubly curved surface (a sphere) 29 at R 5 m, 44 at R 2 m, 63 at R 1 m.
    The demo's 12 m fuselage skinned all round: about 13000 triangles of plates."""
    room = _room(depth, inset)
    if tol is not None and tol > room:
        print(f'WARNING: plated tol {tol} is looser than depth {depth} + inset {inset} can carry; fitting to {round(room, 4)}')
    rng = random.Random(seed)
    sink = depth + inset + 0.01
    mid_u = (u0 + u1) / 2
    lv, tv = _arc(lambda v: surface(mid_u, v, 0.0), v0, v1)
    rows = max(1, round(lv[-1] / panel_size[1]))
    row_edges = [0.0] + [lv[-1] * r / rows + (rng.random() - 0.5) * jitter * panel_size[1] for r in range(1, rows)] + [lv[-1]]
    out = {'plates': [], 'odd': []}
    for r, (s0, s1) in enumerate(zip(row_edges, row_edges[1:])):
        a0, a1 = _at_length(lv, tv, s0 + gap / 2), _at_length(lv, tv, s1 - gap / 2)
        vmid = (a0 + a1) / 2
        lu, tu = _arc(lambda u: surface(u, vmid, 0.0), u0, u1, samples=192)
        cols = max(1, round(lu[-1] / panel_size[0]))
        width = lu[-1] / cols
        shift = (stagger * (r % 2)) % 1.0
        cuts = [width * (c + shift) + (rng.random() - 0.5) * jitter * width for c in range(cols + 1)]
        cuts = [0.0] + [c for c in cuts if 0.35 * width < c < lu[-1] - 0.35 * width] + [lu[-1]]
        for c0, c1 in zip(cuts, cuts[1:]):
            b0, b1 = _at_length(lu, tu, c0 + gap / 2), _at_length(lu, tu, c1 - gap / 2)
            roll = rng.random()
            kind = 'odd' if roll < odd else 'plates'
            d = depth + 0.003 if roll < odd / 2 else (max(0.001, depth - 0.0025) if roll < odd else depth)
            fit = min(_room(d, inset), tol if tol is not None else 1.0)
            nu = _faces_for(surface, b0, b1, [a0, vmid, a1], True, c1 - c0, fit, longest)
            nv = _faces_for(surface, a0, a1, [b0, (b0 + b1) / 2, b1], False, s1 - s0, fit, longest)
            out[kind].append(panel(surface, b0, b1, a0, a1, depth=d, sink=sink, nu=nu, nv=nv, closed=False))
    return {k: kit.join(*v) if v else bmesh.new() for k, v in out.items()}


def _lines(grid, a, b, periodic=False):
    """The grid values strictly between a and b (and a turn either way when periodic)."""
    found = set()
    for g in grid:
        for k in ((-1, 0, 1) if periodic else (0,)):
            x = g + k * TAU
            if a + 1e-9 < x < b - 1e-9:
                found.add(x)
    return [a] + sorted(found) + [b]


def _fine(surface, a, b, other, along_u, height):
    """Lines for a seam with no grid given: close enough that its chords stay within half its
    height of the curve."""
    n = _faces_for(surface, a, b, [other], along_u, 0.0, height * 0.5, 1e9)
    return [a + (b - a) * k / n for k in range(n + 1)]


def _strip(surface, line, fixed, along_u, half, lift):
    """A thin strip lying lift over the surface along line (values of u, or of v), half wide either
    side: its top only, facing out."""
    bm = bmesh.new()
    at = (lambda t, off: surface(t, fixed, off)) if along_u else (lambda t, off: surface(fixed, t, off))
    across = (lambda t: surface(t, fixed + 1e-4, 0.0) - surface(t, fixed - 1e-4, 0.0)) if along_u else (lambda t: surface(fixed + 1e-4, t, 0.0) - surface(fixed - 1e-4, t, 0.0))
    pairs = []
    for t in line:
        c, w = at(t, lift), across(t).normalized() * half
        pairs.append((bm.verts.new(c - w), bm.verts.new(c + w)))
    faces = [bm.faces.new((a, b, d, c)) for (a, b), (c, d) in zip(pairs, pairs[1:])]
    bm.normal_update()
    if faces and faces[0].normal.dot(at(line[0], 1.0) - at(line[0], 0.0)) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


def _sheet(surface, us, vs, lift):
    """A thin sheet lift over the surface on the lines us by vs: its top only, facing out."""
    bm = bmesh.new()
    grid = [[bm.verts.new(surface(u, v, lift)) for v in vs] for u in us]
    faces = [bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1])) for i in range(len(us) - 1) for j in range(len(vs) - 1)]
    bm.normal_update()
    if faces and faces[0].normal.dot(surface(us[0], vs[0], 1.0) - surface(us[0], vs[0], 0.0)) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


def _rivet(at, normal, along, r, top):
    """A flush fastener: a hexagonal head top proud of the surface at at, its top only, facing
    out. 4 triangles."""
    n = Vector(normal).normalized()
    x = Vector(along).normalized()
    y = n.cross(x)
    bm = bmesh.new()
    ring = [x * math.cos(k * TAU / 6) * r + y * math.sin(k * TAU / 6) * r for k in range(6)]
    face = bm.faces.new([bm.verts.new(Vector(at) + n * top + p) for p in ring])
    bm.normal_update()
    if face.normal.dot(n) < 0:
        bmesh.ops.reverse_faces(bm, faces=[face])
    return bm


def seamed(surface, u0, u1, v0, v1, grid=None, panel_size=(1.2, 1.2), width=0.007, height=0.0025, seed=1, stagger=0.5, jitter=0.25, tones=0.0, rivets=None, pitch=0.1, rivet_r=0.005):
    """The skin most hulls want: seams laid ON one continuous smooth skin as thin ribbons, width
    wide and height proud, in the panel layout plated() uses (panels about panel_size metres
    measured along the surface, rows staggered by stagger, every seam moved up to jitter of a
    panel, all from seed). The skin is yours: fuselage() or any solid on the same surface, in
    the hull's paint; give its vertex lines as grid ((us, vs), fuselage_lines() for a fuselage)
    so the seams follow its facets and never sink into it; without grid they are cut fine enough
    to follow the true curve. Paint the seams about 0.6 of the hull's colour, never black: a
    joint, not an outline. tones is the share of panels laid over with a sheet 0.6 of height
    proud, for a second paint a little off the hull's. rivets, a test of a point (for example
    lambda p: p.y < 3.5, where the eye comes close), puts a row of flush fasteners pitch apart
    either side of every seam where it holds. Gives {'seams', 'tones', 'rivets'}; the seams and
    tones are thin sheets seen only from outside, so nothing can show through them. height is
    2.5 mm so that the page's depth buffer keeps them over the skin out to 60 m. Cost on the
    demo's 12 m fuselage skinned all round with its grid: about 1000 triangles of seams; tones
    two triangles a grid cell; rivets 20 each (a 1 m seam with rivets both sides: 660)."""
    rng = random.Random(seed)
    periodic = abs((u1 - u0) - TAU) < 1e-6
    unseen = kit.FAR is not None                            # a far version has the toned panels, no seams and no rivets
    half = width / 2
    gu = (lambda a, b, fixed: _lines(grid[0], a, b, True)) if grid else (lambda a, b, fixed: _fine(surface, a, b, fixed, True, height))
    gv = (lambda a, b, fixed: _lines(grid[1], a, b)) if grid else (lambda a, b, fixed: _fine(surface, a, b, fixed, False, height))
    mid_u = (u0 + u1) / 2
    lv, tv = _arc(lambda v: surface(mid_u, v, 0.0), v0, v1)
    rows = max(1, round(lv[-1] / panel_size[1]))
    row_s = [0.0] + [lv[-1] * r / rows + (rng.random() - 0.5) * jitter * panel_size[1] for r in range(1, rows)] + [lv[-1]]
    row_v = [_at_length(lv, tv, s) for s in row_s]
    out = {'seams': [], 'tones': [], 'rivets': []}
    marks = []                                              # (point, normal, along) of every seam, for the rivets
    for v in row_v[1:-1]:                                   # the seams between rows, the whole way across
        line = gu(u0, u1, v)
        out['seams'].append(_strip(surface, line, v, True, half, height))
        marks.append((line, v, True))
    for r in range(rows):
        a0, a1 = row_v[r], row_v[r + 1]
        vmid = (a0 + a1) / 2
        lu, tu = _arc(lambda u: surface(u, vmid, 0.0), u0, u1, samples=192)
        cols = max(1, round(lu[-1] / panel_size[0]))
        wd = lu[-1] / cols
        shift = (stagger * (r % 2)) % 1.0
        cuts = [wd * (c + shift) + (rng.random() - 0.5) * jitter * wd for c in range(cols + 1)]
        cuts = [c for c in cuts if 0.35 * wd < c < lu[-1] - 0.35 * wd]
        cut_u = [_at_length(lu, tu, c) for c in cuts]
        if periodic and cut_u:
            cut_u = [u0] + cut_u                            # all the way round: the seam where it closes
        lo = _at_length(lv, tv, row_s[r] + half) if r > 0 else a0    # stop at the row seams' edges
        hi = _at_length(lv, tv, row_s[r + 1] - half) if r < rows - 1 else a1
        for u in cut_u:
            line = gv(lo, hi, u)
            out['seams'].append(_strip(surface, line, u, False, half, height))
            marks.append((line, u, False))
        edges = [u0] + [u for u in cut_u if u > u0] + [u1]
        for b0, b1 in zip(edges, edges[1:]):
            if rng.random() < tones:
                out['tones'].append(_sheet(surface, gu(b0, b1, vmid), gv(a0, a1, (b0 + b1) / 2), height * 0.6))
    if rivets and not unseen:
        for line, fixed, along_u in marks:
            at = (lambda t: surface(t, fixed, 0.0)) if along_u else (lambda t: surface(fixed, t, 0.0))
            ls, ts = _arc(at, line[0], line[-1], samples=max(16, len(line) * 4))
            k = pitch / 2
            while k < ls[-1]:
                t = _at_length(ls, ts, k)
                p = at(t)
                ahead = at(min(t + 1e-3, line[-1])) - at(max(t - 1e-3, line[0]))
                n = ((surface(t, fixed, 1.0) if along_u else surface(fixed, t, 1.0)) - p).normalized()
                side = n.cross(ahead).normalized() * (half + rivet_r * 3)
                for q in (p + side, p - side):
                    if rivets(q):
                        out['rivets'].append(_rivet(q, n, ahead, rivet_r, height * 0.8))
                k += pitch
    if unseen:
        out.update(seams=[], rivets=[])
    return {k: kit.join(*v) if v else bmesh.new() for k, v in out.items()}


def blister(r, h, segments=20, rings=5, base=None):
    """A sensor blister or canopy bubble: a dome r across and h high on a flat base ring, in the
    local frame (out along z; sinks 0.1 h into the surface). About 2 * segments * (rings + 2)
    triangles (280)."""
    lip = base or r * 0.08
    profile = [(0.0, -h * 0.1), (r + lip, -h * 0.1), (r + lip, h * 0.04)]
    profile += [(r * math.cos(a), h * 0.04 + h * 0.96 * math.sin(a)) for a in (k / rings * math.pi / 2 for k in range(rings + 1))]
    profile[-1] = (0.0, h)
    bm = kit.lathe(profile, segments)
    return aim(bm, '+z')


def antenna(length, r=0.02, segments=8, tip=None):
    """A whip or mast along local z: a base boss, a tapering rod and a ball at the tip. About 120
    triangles."""
    bm = kit.cylinder(r * 3.5, r * 2.5, at=(0, 0, 0), segments=segments, bevel=r * 0.6)
    rod = kit.cylinder(r, length, at=(0, length / 2, 0), segments=segments, bevel=r * 0.3, r2=r * 0.5)
    ball = kit.ball(tip or r * 1.6, at=(0, length, 0), segments=segments, rings=5)
    return aim(kit.join(bm, rod, ball), '+z')


# ---------------------------------------------------------------------------------------------
# Machinery.

def nozzle(r_exit, length, r_throat=None, wall=None, hoops=2, segments=32, at=(0, 0, 0), axis='-z'):
    """A rocket or jet nozzle whose mouth points along axis: a chamber, a throat, a bell flaring to
    r_exit at length from the throat, a lip of wall thickness, stiffening hoops round the bell and
    a dark liner inside it. at is the throat's middle. Gives {'bell', 'inside', 'hoops'}. About
    40 * segments triangles (1300)."""
    rt = r_throat or r_exit * 0.45
    w = wall or r_exit * 0.04
    c = length * 0.3
    rc = rt * 1.35
    bell = lambda y: rt + (r_exit - rt) * (max(y, 0.0) / length) ** 0.62
    ys = [length * (k / 8) ** 1.3 for k in range(1, 9)]
    outside = [(0.0, -c), (rc, -c), (rc, -c * 0.35), (rt + w, 0.0)] + [(bell(y) + w, y) for y in ys]
    inside = [(r_exit, length)] + [(bell(y), y) for y in reversed(ys[:-1])] + [(rt, 0.0), (0.0, 0.0)]
    shell = kit.lathe(outside + inside, segments)
    g, t = r_exit * 0.012, r_exit * 0.01                    # the liner stands off the bell's inner wall
    y0, y1 = length * 0.02, length * 0.97
    lys = [y0 + (y1 - y0) * (k / 7) ** 1.3 for k in range(8)]
    liner = kit.lathe([(0.0, y0 - t)] + [(bell(y) - g, y) for y in lys] + [(bell(y) - g - t, y) for y in reversed(lys)][:-1] + [(0.0, y0)], segments)
    bands = []
    for k in range(hoops):
        y = length * (0.35 + 0.5 * k / max(1, hoops - 1)) if hoops > 1 else length * 0.6
        ro, hh = bell(y) + w, length * 0.025
        bands.append(kit.lathe([(ro - w * 0.5, y - hh), (ro + w * 1.6, y - hh), (ro + w * 1.6, y + hh), (ro - w * 0.5, y + hh)], segments, closed=True))
    parts = {'bell': shell, 'inside': liner, 'hoops': kit.join(*bands) if bands else bmesh.new()}
    for bm in parts.values():
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        aim(bm, axis)
        kit.move(bm, *at)
    return parts


def flange(r_out, r_in, thick, bolts=12, bolt_r=None, segments=48, at=(0, 0, 0), axis='+y'):
    """A flanged ring with a bolt circle: a ring from r_in to r_out, thick along axis, its top face
    toward axis, hex bolt heads round its middle radius sunk a little into it. at is the middle of
    its bottom face. About 4 * segments + 24 * bolts triangles (480)."""
    b = min(thick * 0.2, (r_out - r_in) * 0.15)
    ring = kit.lathe([(r_in, 0.0), (r_out - b, 0.0), (r_out, b), (r_out, thick - b), (r_out - b, thick), (r_in + b, thick), (r_in, thick - b)], segments, closed=True)
    br = bolt_r or (r_out - r_in) * 0.14
    heads = [kit.cylinder(br, br * 1.2, at=tuple(kit.ring_point((r_out + r_in) / 2, TAU * k / bolts, thick + br * 0.4)), segments=6, bevel=br * 0.15) for k in range(bolts)]
    bm = kit.join(ring, *heads)
    aim(bm, axis)
    return kit.move(bm, *at)


def grille(w, h, slats=7, depth=None, rim=None, tilt=35.0):
    """A vent: a frame w by h standing out of the surface, slats across it tilted by tilt degrees
    with gaps you see through, and a dark back plate behind them; in the local frame, so place()
    it. Gives {'frame', 'slats', 'back'}. About 60 + 12 * slats triangles (150)."""
    d = depth or min(w, h) * 0.12
    f = rim or min(w, h) * 0.08
    sink = d * 0.3
    bars = [kit.box(w, f, d + sink, at=(0, (h - f) / 2, (d - sink) / 2), bevel=f * 0.2),
            kit.box(w, f, d + sink, at=(0, -(h - f) / 2, (d - sink) / 2), bevel=f * 0.2),
            kit.box(f, h - 2 * f + f * 0.2, d + sink, at=((w - f) / 2, 0, (d - sink) / 2), bevel=f * 0.2),
            kit.box(f, h - 2 * f + f * 0.2, d + sink, at=(-(w - f) / 2, 0, (d - sink) / 2), bevel=f * 0.2)]
    back = kit.box(w - f, h - f, sink + d * 0.15, at=(0, 0, (d * 0.15 - sink) / 2), bevel=0.0)
    pitch = (h - 2 * f) / slats
    blades = []
    for k in range(slats):
        y = -(h - 2 * f) / 2 + pitch * (k + 0.5)
        blade = kit.box(w - 2 * f + f * 0.3, pitch * 0.12 + 0.004, pitch * 0.9, bevel=0.0)
        kit.turn(blade, 'x', tilt)
        blades.append(kit.move(blade, 0, y, d * 0.6))
    return {'frame': kit.join(*bars), 'slats': kit.join(*blades), 'back': back}


def pipe_run(points, r, clamp_every=1.2, segments=10, steps=6):
    """A pipe or cable run through points (a smooth curve through them) with clamp bands every
    clamp_every metres along it. Gives {'pipe', 'clamps'}. About 2 * segments * steps per span
    plus 40 a clamp."""
    pipe = kit.tube(points, r, segments=segments, steps=steps)
    pts = [Vector(p) for p in points]
    clamps = []
    walked, next_at = 0.0, clamp_every * 0.5
    for a, b in zip(pts, pts[1:]):
        seg = (b - a).length
        while next_at <= walked + seg:
            t = (next_at - walked) / max(seg, 1e-9)
            p = a + (b - a) * t
            clamps.append(beam(p - (b - a).normalized() * r * 0.7, p + (b - a).normalized() * r * 0.7, r * 1.45, segments=segments, bevel=r * 0.2))
            next_at += clamp_every
        walked += seg
    return {'pipe': pipe, 'clamps': kit.join(*clamps) if clamps else bmesh.new()}


def oleo(top, r, foot_y=0.0, pad=None, links='+z', segments=16):
    """A landing-gear leg standing straight down from top (x, y, z) to the deck: a sleeve, a bright
    piston, scissor torque links on the links side, and a foot pad sunk 1 cm into the deck. Gives
    {'sleeve', 'piston', 'links', 'pad'}. About 600 triangles."""
    x, y, z = top
    height = y - foot_y
    pr = pad or r * 3.2
    pad_h = r * 0.9
    s0 = y - height * 0.52                                  # the sleeve's foot
    sleeve = kit.join(kit.cylinder(r, y - s0, at=(x, (y + s0) / 2, z), segments=segments, bevel=r * 0.15),
                      kit.cylinder(r * 1.25, r * 0.6, at=(x, s0 + r * 0.3, z), segments=segments, bevel=r * 0.12),
                      kit.cylinder(r * 1.3, r * 0.8, at=(x, y - r * 0.4, z), segments=segments, bevel=r * 0.15))
    p1 = foot_y + pad_h * 0.9
    piston = kit.cylinder(r * 0.62, s0 - p1 + r * 0.4, at=(x, (s0 + p1) / 2 + r * 0.2, z), segments=segments, bevel=r * 0.08)
    pad_bm = kit.join(kit.cylinder(pr, pad_h * 0.55, at=(x, foot_y - 0.01 + pad_h * 0.275, z), segments=segments * 2, bevel=pad_h * 0.12, r2=pr * 0.92),
                      kit.cylinder(r * 0.9, pad_h * 0.7, at=(x, foot_y + pad_h * 0.7, z), segments=segments, bevel=r * 0.1))
    d = Vector({'+z': (0, 0, 1), '-z': (0, 0, -1), '+x': (1, 0, 0), '-x': (-1, 0, 0)}[links])
    upper = Vector((x, s0 + r * 0.2, z)) + d * r * 1.1
    lower = Vector((x, p1 + r * 0.4, z)) + d * r * 0.8
    knee = (upper + lower) / 2 + d * r * 1.6
    lugs = [beam(upper - d * r * 0.6, upper, r * 0.22, square=True), beam(lower - d * r * 0.6, lower, r * 0.22, square=True)]
    arms = [beam(upper, knee, r * 0.2, square=True), beam(knee, lower, r * 0.2, square=True)]
    pin = beam(knee - Vector((d.z, 0, d.x)) * r * 0.35, knee + Vector((d.z, 0, d.x)) * r * 0.35, r * 0.15, segments=8)
    return {'sleeve': sleeve, 'piston': piston, 'links': kit.join(*lugs, *arms, pin), 'pad': pad_bm}


def hatch(w, h, rim=None, depth=None, latches=2):
    """An access hatch in the local frame (place() it): a raised frame, the door panel just inside
    and below the frame's top, a hinge barrel along its top edge and latches along its foot.
    Gives {'frame', 'door', 'hardware'}. About 200 triangles."""
    f = rim or min(w, h) * 0.07
    d = depth or f * 0.6
    sink = d * 0.6
    z = (d - sink) / 2
    bars = [kit.box(w, f, d + sink, at=(0, (h - f) / 2, z), bevel=f * 0.25), kit.box(w, f, d + sink, at=(0, -(h - f) / 2, z), bevel=f * 0.25),
            kit.box(f, h - 1.9 * f, d + sink, at=((w - f) / 2, 0, z), bevel=f * 0.25), kit.box(f, h - 1.9 * f, d + sink, at=(-(w - f) / 2, 0, z), bevel=f * 0.25)]
    door = kit.box(w - 2 * f + f * 0.1, h - 2 * f + f * 0.1, d * 0.55 + sink, at=(0, 0, (d * 0.55 - sink) / 2), bevel=f * 0.15)
    hinge = kit.cylinder(f * 0.35, w * 0.7, at=(0, h / 2 - f * 1.3, d * 0.55 + f * 0.2), axis='x', segments=10, bevel=f * 0.05)
    bits = [hinge] + [kit.box(f * 1.1, f * 0.5, f * 0.5, at=(w * (k + 1) / (latches + 1) - w / 2, -h / 2 + f * 1.4, d * 0.55 + f * 0.15), bevel=f * 0.08) for k in range(latches)]
    return {'frame': kit.join(*bars), 'door': door, 'hardware': kit.join(*bits)}


# ---------------------------------------------------------------------------------------------
# The ship's model: kit.Model with a shade and previews made for a hull.

def lit(name):
    """Whether a paint is a light: its name starts with "lamp" or "lit" (lamp_nav, lit_window)."""
    return name.startswith('lamp') or name.startswith('lit')


class ShipModel(kit.Model):
    """kit.Model at ship scale. SHADE {rays, reach, floor} works as kit's shade_in, but anything not
    given is scaled from the hull's bounds: reach 5 % of its largest measure (0.25 to 3.5 m),
    floor 12 % of its height (0.3 to 1.2 m), 16 rays."""

    def shade_in(self, rays=None, reach=None, floor=None):
        pts = [v.co for node in self.nodes.values() for ob in node['pieces'] for v in ob.data.vertices]
        if not pts:
            return
        lo = Vector((min(p[i] for p in pts) for i in range(3)))
        hi = Vector((max(p[i] for p in pts) for i in range(3)))
        span = max(hi - lo)
        if rays == 0:                                       # SHADE {'rays': 0}: no shade, every vertex white
            self.shade_used = {'rays': 0}
            for node in self.nodes.values():
                for ob in node['pieces']:
                    layer = ob.data.color_attributes.new('shade', 'BYTE_COLOR', 'CORNER')
                    layer.data.foreach_set('color', [1.0] * (4 * len(ob.data.loops)))
                    ob.data.color_attributes.active_color = layer
                    ob.data.color_attributes.render_color_index = 0
            return
        self.shade_used = {'rays': rays or 16, 'reach': reach or min(3.5, max(0.25, span * 0.05)), 'floor': floor if floor is not None else min(1.2, max(0.3, hi.y * 0.12))}
        kit.Model.shade_in(self, **self.shade_used)

    def write(self, path, exact=()):
        """kit's .glb, then repacked: the shade as bytes (it is grey from 0.3 to 1), every accessor
        in a plain packed view of its own; then compressed (world/blender/pack.py), the attributes
        in `exact` without rounding. Gives {attribute: bytes} before the compression."""
        self.export(path)
        shares = repack(path)
        print(kit.pack.pack(path, exact))
        return shares

    def bounds(self):
        corners = [ob.matrix_world @ Vector(c) for ob in self.made.values() if ob.type == 'MESH' for c in ob.bound_box]
        lo = Vector((min(c[i] for c in corners) for i in range(3)))
        hi = Vector((max(c[i] for c in corners) for i in range(3)))
        inv = kit.TO_BLENDER.inverted()                       # back to the ship's axes
        a, b = inv @ lo, inv @ hi
        return Vector((min(a.x, b.x), min(a.y, b.y), min(a.z, b.z))), Vector((max(a.x, b.x), max(a.y, b.y), max(a.z, b.z)))

    def pose(self, pose):
        for node, (axis, degrees, *slide) in (pose or {}).items():
            if node not in self.made:
                raise KeyError(f'pose: no node {node}')
            self.made[node].rotation_euler = (kit.TO_BLENDER @ Matrix.Rotation(math.radians(degrees), 4, axis.upper()) @ kit.TO_BLENDER.inverted()).to_euler()
            if slide:
                self.made[node].location = self.made[node].location + kit.TO_BLENDER @ Vector(slide[0])
        bpy.context.view_layer.update()

    def views(self, extra=None):
        """The preview views, {name: (camera, target, field of view in degrees or None for flat)}
        in the ship's axes: four flat ones, a three-quarter, and three on foot at eye height."""
        lo, hi = self.bounds()
        mid, size = (lo + hi) / 2, hi - lo
        far = max(size) * 4 + 20
        radius = size.length / 2
        eye = 2.3
        def standoff(direction, fov):
            d = Vector(direction).normalized()
            dist = radius / math.sin(math.radians(fov) / 2) * 0.92
            p = mid + d * dist
            return Vector((p.x, eye, p.z))
        out = {
            'front': (mid + Vector((0, 0, far)), mid, None),
            'side': (mid + Vector((far, 0, 0)), mid, None),
            'top': (mid + Vector((0, far, 0)), mid, None),
            'back': (mid + Vector((0, 0, -far)), mid, None),
            'quarter': (mid + Vector((0.8, 0.55, 1.0)).normalized() * radius * 3.0, mid, 40.0),
            'walk-front': (standoff((0.75, 0, 1), 62), Vector((mid.x, mid.y * 0.8, mid.z)), 62.0),
            'walk-rear': (standoff((-0.8, 0, -1), 62), Vector((mid.x, mid.y * 0.8, mid.z)), 62.0),
            'walk-close': (Vector((hi.x + 0.9, eye, mid.z + size.z * 0.12)), Vector((hi.x * 0.4, min(eye, hi.y * 0.6), mid.z - size.z * 0.3)), 75.0),
        }
        for name, (cam, target, fov) in (extra or {}).items():
            out[name] = (Vector(cam), Vector(target), fov)
        return out

    def ship_preview(self, outdir, views=None, size=720, samples=16, prefix=None):
        """Renders every view to <outdir>/<prefix>-<view>.png on a plain deck under hangar light
        (a soft overhead key, a cool fill, a rim), and tiles them as <prefix>-sheet.png. Faces
        seen from behind show hot pink. Gives (sheet or None, {view: png})."""
        os.makedirs(outdir, exist_ok=True)
        prefix = prefix or self.name
        scene = bpy.context.scene
        for key, m in self.mats.items():
            tree = m.node_tree
            out = next(n for n in tree.nodes if n.type == 'OUTPUT_MATERIAL')
            bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
            if any(n.type == 'MIX_SHADER' for n in tree.nodes):
                continue
            if lit(key):
                bsdf.inputs['Emission Color'].default_value = bsdf.inputs['Base Color'].default_value
                bsdf.inputs['Emission Strength'].default_value = 4.0
            mix, facing, pink = tree.nodes.new('ShaderNodeMixShader'), tree.nodes.new('ShaderNodeNewGeometry'), tree.nodes.new('ShaderNodeEmission')
            pink.inputs['Color'].default_value = (1.0, 0.0, 0.6, 1.0)
            pink.inputs['Strength'].default_value = 3.0
            shade = tree.nodes.new('ShaderNodeVertexColor')          # the baked shade, as the page multiplies it in
            shade.layer_name = 'shade'
            times = tree.nodes.new('ShaderNodeMix')
            times.data_type = 'RGBA'
            times.blend_type = 'MULTIPLY'
            times.inputs[0].default_value = 1.0
            times.inputs[6].default_value = bsdf.inputs['Base Color'].default_value
            tree.links.new(shade.outputs['Color'], times.inputs[7])
            tree.links.new(times.outputs[2], bsdf.inputs['Base Color'])
            path = tree.nodes.new('ShaderNodeLightPath')         # pink only where the camera looks straight at a back face, not
            only = tree.nodes.new('ShaderNodeMath')               # its glow bounced off what is near it (thin sheets have backs)
            only.operation = 'MULTIPLY'
            tree.links.new(facing.outputs['Backfacing'], only.inputs[0])
            tree.links.new(path.outputs['Is Camera Ray'], only.inputs[1])
            tree.links.new(only.outputs['Value'], mix.inputs[0])
            tree.links.new(bsdf.outputs['BSDF'], mix.inputs[1])
            tree.links.new(pink.outputs['Emission'], mix.inputs[2])
            tree.links.new(mix.outputs['Shader'], out.inputs['Surface'])
        lo, hi = self.bounds()
        span = max(hi - lo)
        deck_mat = bpy.data.materials.new('preview-deck')
        deck_mat.use_nodes = True
        db = next(n for n in deck_mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        db.inputs['Base Color'].default_value = (0.11, 0.115, 0.12, 1.0)
        db.inputs['Roughness'].default_value = 0.5
        db.inputs['Metallic'].default_value = 0.4
        deck_mesh = bpy.data.meshes.new('preview-deck')
        r = max(span * 20, 500.0)
        deck_mesh.from_pydata([(-r, -r, 0), (r, -r, 0), (r, r, 0), (-r, r, 0)], [], [(0, 1, 2, 3)])
        deck_mesh.materials.append(deck_mat)
        deck = bpy.data.objects.new('preview-deck', deck_mesh)  # previews only: never in the .glb
        scene.collection.objects.link(deck)
        scene.render.engine = 'CYCLES'
        scene.cycles.samples = samples
        scene.cycles.use_denoising = True
        scene.cycles.device = 'CPU'
        try:                                               # the GPU when there is one
            prefs = bpy.context.preferences.addons['cycles'].preferences
            prefs.compute_device_type = 'METAL' if sys.platform == 'darwin' else 'NONE'
            prefs.get_devices()
            gpus = [d for d in prefs.devices if d.type != 'CPU']
            for d in prefs.devices:
                d.use = d.type != 'CPU'
            if gpus and prefs.compute_device_type != 'NONE':
                scene.cycles.device = 'GPU'
        except (KeyError, TypeError, AttributeError) as error:
            print('WARNING: rendering on the CPU:', error)
        print('DEVICE', scene.cycles.device)
        scene.render.resolution_x = scene.render.resolution_y = size
        scene.render.image_settings.file_format = 'PNG'
        world = bpy.data.worlds.new('preview')
        world.use_nodes = True
        back = world.node_tree.nodes.get('Background') or world.node_tree.nodes.new('ShaderNodeBackground')
        back.inputs[0].default_value = (0.20, 0.22, 0.26, 1.0)
        back.inputs[1].default_value = 0.55
        scene.world = world
        lights = (((0.15, -0.2, 1.0), 3.2, (1.0, 0.97, 0.92), 35),     # the key, high and soft
                  ((-1.0, 0.6, 0.35), 0.9, (0.70, 0.80, 1.0), 20),     # a cool fill off the other side
                  ((0.3, 1.0, 0.45), 1.8, (0.95, 0.95, 1.0), 6))       # a rim from behind (Blender's +y is the ship's -z)
        for at, energy, colour, soft in lights:
            sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
            sun.data.energy = energy
            sun.data.color = colour
            sun.data.angle = math.radians(soft)
            sun.rotation_euler = Vector(at).to_track_quat('Z', 'Y').to_euler()
            scene.collection.objects.link(sun)
        cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
        scene.collection.objects.link(cam)
        scene.camera = cam
        corners = [Vector((x, y, z)) for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]
        shots = {}
        for name, (pos, target, fov) in (views or self.views()).items():
            d = (pos - target).normalized()                 # toward the camera, in the ship's axes
            hint = Vector((0, 0, 1)) if abs(d.y) > 0.95 else Vector((0, 1, 0))
            right = hint.cross(d).normalized()
            up = d.cross(right)
            if fov is None:
                xs = [c.dot(right) for c in corners]
                ys = [c.dot(up) for c in corners]
                cam.data.type = 'ORTHO'
                cam.data.ortho_scale = max(max(xs) - min(xs), max(ys) - min(ys)) * 1.08
                centre = right * (max(xs) + min(xs)) / 2 + up * (max(ys) + min(ys)) / 2 + d * d.dot(target)
                pos = centre + d * (span * 4 + 20)
            else:
                cam.data.type = 'PERSP'
                cam.data.sensor_fit = 'AUTO'
                cam.data.angle = math.radians(fov)
            basis = Matrix((kit.TO_BLENDER @ right, kit.TO_BLENDER @ up, kit.TO_BLENDER @ d)).transposed()
            cam.matrix_world = Matrix.Translation(kit.TO_BLENDER @ pos) @ basis.to_4x4()
            cam.data.clip_start = 0.05
            cam.data.clip_end = span * 12 + 200
            scene.render.filepath = os.path.join(outdir, f'{prefix}-{name}.png')
            bpy.ops.render.render(write_still=True)
            shots[name] = scene.render.filepath
        bpy.data.objects.remove(deck)
        magick = shutil.which('magick') or ('/opt/homebrew/bin/magick' if os.path.exists('/opt/homebrew/bin/magick') else None)
        sheet = os.path.join(outdir, f'{prefix}-sheet.png')
        try:
            if not magick:
                raise OSError('no magick')
            fonts = [f for f in ('/System/Library/Fonts/Menlo.ttc', '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf') if os.path.exists(f)]
            labelled = [part for view, shot in shots.items() for part in ('-label', view, shot)]
            subprocess.run([magick, 'montage', *(labelled if fonts else shots.values()), *(['-font', fonts[0], '-pointsize', '22'] if fonts else []), '-tile', f'{min(4, len(shots))}x', '-geometry', '+4+4', '-background', '#222', '-fill', '#ddd', sheet], check=True)
        except (OSError, subprocess.CalledProcessError) as error:
            print('WARNING: no contact sheet:', error)
            sheet = None
        return sheet, shots


def repack(path):
    """Rewrites a .glb with its COLOR_0 accessors as normalized bytes (5121) instead of shorts or
    floats, each accessor in its own packed buffer view. Gives {attribute: bytes} after."""
    import json
    import struct
    import numpy
    data = open(path, 'rb').read()
    jlen = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20 + jlen])
    bin_at = 20 + jlen
    blen = struct.unpack_from('<I', data, bin_at)[0]
    blob = data[bin_at + 8:bin_at + 8 + blen]
    if doc.get('images') or len(doc.get('buffers', [])) != 1:
        print('WARNING: not repacked: the .glb carries images or several buffers')
        return {}
    dtype = {5120: numpy.int8, 5121: numpy.uint8, 5122: numpy.int16, 5123: numpy.uint16, 5125: numpy.uint32, 5126: numpy.float32}
    width = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
    colours = {p['attributes']['COLOR_0'] for m in doc.get('meshes', []) for p in m['primitives'] if 'COLOR_0' in p['attributes']}
    role = {}
    for m in doc.get('meshes', []):
        for p in m['primitives']:
            for k, i in p['attributes'].items():
                role[i] = k
            if 'indices' in p:
                role[p['indices']] = 'INDICES'
    views, out, sizes = [], bytearray(), {}
    for i, acc in enumerate(doc['accessors']):
        view = doc['bufferViews'][acc['bufferView']]
        n = width[acc['type']]
        kind = dtype[acc['componentType']]
        item = numpy.dtype(kind).itemsize * n
        stride = view.get('byteStride', item)
        start = view.get('byteOffset', 0) + acc.get('byteOffset', 0)
        rows = numpy.frombuffer(blob, dtype=numpy.uint8, count=stride * (acc['count'] - 1) + item, offset=start)
        arr = numpy.lib.stride_tricks.as_strided(rows, shape=(acc['count'], item), strides=(stride, 1)).copy().view(kind).reshape(acc['count'], n)
        if i in colours and acc['componentType'] != 5121:
            scale = 65535.0 if acc['componentType'] == 5123 else 1.0
            arr = numpy.clip(numpy.rint(arr.astype(numpy.float64) / scale * 255.0), 0, 255).astype(numpy.uint8)
            acc['componentType'] = 5121
            acc['normalized'] = True
        raw = arr.tobytes()
        while len(out) % 4:
            out.append(0)
        v = {'buffer': 0, 'byteOffset': len(out), 'byteLength': len(raw)}
        if 'target' in view:
            v['target'] = view['target']
        views.append(v)
        out.extend(raw)
        acc['bufferView'] = len(views) - 1
        acc.pop('byteOffset', None)
        sizes[role.get(i, 'other')] = sizes.get(role.get(i, 'other'), 0) + len(raw)
    while len(out) % 4:
        out.append(0)
    doc['bufferViews'] = views
    doc['buffers'] = [{'byteLength': len(out)}]
    text = json.dumps(doc, separators=(',', ':')).encode('utf8')
    text += b' ' * ((4 - len(text) % 4) % 4)
    whole = 12 + 8 + len(text) + 8 + len(out)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, whole))
        f.write(struct.pack('<II', len(text), 0x4E4F534A))
        f.write(text)
        f.write(struct.pack('<II', len(out), 0x004E4942))
        f.write(bytes(out))
    return sizes


def side_by_side(reference, render, out, height=720):
    """reference on the left and render on the right at the same height, written to out (a .jpg):
    ImageMagick when it is on the PATH, Blender's own image functions when not."""
    magick = shutil.which('magick') or ('/opt/homebrew/bin/magick' if os.path.exists('/opt/homebrew/bin/magick') else None)
    if magick:
        subprocess.run([magick, reference, render, '-resize', f'x{height}', '-background', '#222', '+append', '-quality', '90', out], check=True)
        return out
    import numpy
    images = []
    for path in (reference, render):
        im = bpy.data.images.load(path)
        w, h = im.size
        im.scale(max(1, round(w * height / h)), height)
        px = numpy.array(im.pixels[:], dtype=numpy.float32).reshape(height, im.size[0], 4)
        images.append(px)
        bpy.data.images.remove(im)
    both = numpy.concatenate(images, axis=1)
    im = bpy.data.images.new('compare', both.shape[1], height)
    im.pixels.foreach_set(both.ravel())
    im.filepath_raw = out
    im.file_format = 'JPEG'
    im.save()
    bpy.data.images.remove(im)
    return out
