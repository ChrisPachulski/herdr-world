# Anvil's nose, the flight deck section: modelled in Blender for world/ships/anvil/hull.glb.
#
# What it builds: the skin forward of the body joint (M.NOSE_JOINT, z 3.9) to the tip
# (M.NOSE_TIP, z 7.95) as one hollow solid, the cabin carved out of it with a 6 cm wall, the
# twelve pane openings cut through that wall (sills), the nose leg's bay pocket in the belly;
# the panes (glass) in their openings; radiused frames round every opening, the windscreen's
# centre post, fastener rows, two parked wipers; hairline seams (a radome joint at z 7.05, frame
# lines low on the cheeks); the chin ball in its louvred collar; the refuelling probe on its
# faired base; two landing lamps under the belly. Node 'through': the flight deck seen through
# the glass (floor, aft bulkhead with its hatch, panel, glare shield, displays, pedestal,
# overhead, both seats, both sticks).
#
# Frame: the contract's. Metres, +z the nose, +y up, the deck at y 0, +x port.
#
# For the page:
#   - The anti-glare panel (M.GLARE): the nose's top from z 6.5 to 7.5, middle about
#     (0, 2.9, 7.0), about 1.0 m along by 1.6 m round, facing up and forward: left smooth, no
#     seams, rivets or fittings on it.
#   - The skin from the side windows' aft edge to the joint (z 3.9 to 3.95) is smooth.
#   - The panes: paint 'glass', 8 mm slabs 1.5 cm under the skin at M.PANES (within 2 cm).
#   - The displays: paint 'lit_screens', five faces on the panel's aft face at z 5.29,
#     y 2.75 to 3.05, middles x -0.62, -0.31, 0, 0.31, 0.62, facing aft.
#   - Chin lens middle: M.CHIN['at'] + 0.3 m along M.CHIN['look']; probe tip at z 10.17.
#   - Landing lamps (paint 'clear'): (0.55, 0.70, 4.6) and (-0.55, 0.70, 4.6), facing down.
import math

import bmesh
from mathutils import Matrix, Vector

import kit
import measures as M
import shipkit

def _stations():
    """M.STATIONS aft of z 7.3 as they are (the joint ring at z 3.9 is the body's), the nose a
    little rounder forward of z 6.45 so the chin narrows toward the keel, and a blunt radome cap
    of about 0.35 m radius from z 7.55 to the tip in place of the point."""
    out = []
    for s in M.STATIONS:
        if s['z'] > 7.3:
            continue
        s = dict(s)
        if abs(s['z'] - 6.45) < 1e-6:
            s['n'] = 2.45
        elif abs(s['z'] - 7.05) < 1e-6:
            s['n'] = 2.2
        out.append(s)
    cy = M.NOSE_TIP[1]
    for z, rx, ry, n in ((7.55, 0.52, 0.59, 2.05), (7.72, 0.42, 0.48, 2.0), (7.85, 0.29, 0.33, 2.0), (7.92, 0.16, 0.18, 2.0), (M.NOSE_TIP[2], 0.03, 0.03, 2.0)):
        out.append({'z': z, 'rx': rx, 'ry': ry, 'cy': cy, 'n': n})
    return out


ST = _stations()
Z0 = M.NOSE_JOINT
ZT = M.NOSE_TIP[2]
FLOOR = M.DECK + M.UP                                       # the flight deck's floor, 2.20
CUT_LOW = FLOOR - 0.10                                      # the cabin's carved floor under it
WALL = 0.06                                                 # the skin's thickness


# --- the skin as a surface ------------------------------------------------------------------

def S(u, z, off=0.0):
    return shipkit.section_point(shipkit.station_at(ST, z), u, off)


def _norm(p):
    """Where p lies against the skin: under 1 inside, over 1 outside; and its angle u."""
    s = shipkit.station_at(ST, p[2])
    k = s['top'] if p[1] >= s['cy'] else s['bottom']
    x = (p[0] - s['cx']) / s['rx']
    y = (p[1] - s['cy']) / (s['ry'] * k)
    n = s['n']
    r = (abs(x) ** n + abs(y) ** n) ** (1.0 / n)
    u = math.atan2(math.copysign(abs(x) ** (n / 2), x), math.copysign(abs(y) ** (n / 2), y))
    return r, u


def hit(p, d, reach=0.4):
    """The skin's point on the line through p along d: (u, z)."""
    p, d = Vector(p), Vector(d).normalized()
    a, b = -reach, reach
    if _norm(p + d * a)[0] > 1 or _norm(p + d * b)[0] < 1:
        q = p
    else:
        for _ in range(40):
            m = (a + b) / 2
            if _norm(p + d * m)[0] < 1:
                a = m
            else:
                b = m
        q = p + d * ((a + b) / 2)
    return _norm(q)[1], q.z


def u_at_y(z, y, side, off=0.0):
    """The angle on side (1 port) where the skin at z stands at height y."""
    a, b = 0.02, math.pi - 0.02
    for _ in range(40):
        m = (a + b) / 2
        if S(m, z, off).y > y:
            a = m
        else:
            b = m
    return side * (a + b) / 2


def u_at_x(z, x, top=True):
    """The angle on the top (or the bottom) of the skin at z where it stands at x."""
    a, b = (0.0, math.pi / 2) if top else (math.pi, math.pi / 2)
    s = 1 if x >= 0 else -1
    for _ in range(40):
        m = (a + b) / 2
        if S(m, z).x < abs(x):
            a = m
        else:
            b = m
    return s * (a + b) / 2


def outward(z, u):
    return (S(u, z, 0.01) - S(u, z)).normalized()


# --- small solids ---------------------------------------------------------------------------

def solid(verts, faces):
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in verts]
    for f in faces:
        bm.faces.new([vs[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def hexa(bottom, top):
    """A six-faced solid from four bottom and four top corners."""
    return solid(list(bottom) + list(top), [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])


def block(x0, x1, y0, y1, z0, z1):
    return hexa([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], [(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)])


def prism(outline, a, b, plane):
    """A flat outline pushed from a to b: plane 'xy' takes (x, y) along z, 'xz' (x, z) along y."""
    n = len(outline)
    if plane == 'xy':
        vs = [(x, y, a) for x, y in outline] + [(x, y, b) for x, y in outline]
    else:
        vs = [(x, a, z) for x, z in outline] + [(x, b, z) for x, z in outline]
    faces = [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return solid(vs, faces)


def turned(profile, segments, axis, at):
    """A lathe along axis (a direction), its y = 0 at at."""
    bm = kit.lathe(profile, segments)
    shipkit.along(bm, Vector(axis))
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(at))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


# --- the skin -------------------------------------------------------------------------------

def samples(z0, z1, step):
    zs, z = [], z0
    while z < z1 - 1e-6:
        zs.append(z)
        z += step
    zs.append(z1)
    return [shipkit.station_at(ST, z) for z in zs]


SKIN = samples(Z0, 7.4, 0.25)[:-1] + [shipkit.station_at(ST, z) for z in (7.4, 7.56, 7.7, 7.82, 7.91, ZT)]


def pane_frame(pid):
    """A pane's plane: (corners on the skin, normal, centre, across, up) and its 2D corners."""
    cs = [Vector(c) for c in M.PANES[pid]]
    n = Vector((0, 0, 0))
    for a, b in zip(cs, cs[1:] + cs[:1]):
        n += a.cross(b)
    n.normalize()
    mid = sum(cs, Vector()) / 4
    s = shipkit.station_at(ST, mid.z)
    if n.dot(mid - Vector((s['cx'], s['cy'], mid.z))) < 0:
        n = -n
    qs = []
    for c in cs:
        u, z = hit(c, n)
        qs.append(S(u, z))
    mid = sum(qs, Vector()) / 4
    e1 = qs[1] - qs[0]
    e1 = (e1 - n * e1.dot(n)).normalized()
    e2 = n.cross(e1)
    flat = [((q - mid).dot(e1), (q - mid).dot(e2)) for q in qs]
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(flat, flat[1:] + flat[:1]))
    return {'q': qs, 'n': n, 'mid': mid, 'e1': e1, 'e2': e2, 'flat': flat, 'ccw': area > 0}


def offset(f, d):
    """The pane's 2D outline moved d outward (negative: inward), corners mitred."""
    pts, out = f['flat'], []
    sgn = 1 if f['ccw'] else -1
    lines = []
    for a, b in zip(pts, pts[1:] + pts[:1]):
        dx, dy = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(dx, dy)
        nx, ny = sgn * dy / ln, -sgn * dx / ln
        lines.append(((a[0] + nx * d, a[1] + ny * d), (dx, dy)))
    for i in range(4):
        (p, r), (q, s) = lines[i - 1], lines[i]
        den = r[0] * s[1] - r[1] * s[0]
        t = ((q[0] - p[0]) * s[1] - (q[1] - p[1]) * s[0]) / den
        out.append((p[0] + r[0] * t, p[1] + r[1] * t))
    return out


def lift(f, p2):
    return f['mid'] + f['e1'] * p2[0] + f['e2'] * p2[1]


def on_skin(f, p2, off):
    u, z = hit(lift(f, p2), f['n'])
    return S(u, z, off)


def bilerp(q, a, b):
    """A point of the 2D quad q (corners 0, 1, 2, 3) at a along 0-1 and b along 0-3."""
    p = [q[0][k] + (q[1][k] - q[0][k]) * a for k in (0, 1)]
    r = [q[3][k] + (q[2][k] - q[3][k]) * a for k in (0, 1)]
    return (p[0] + (r[0] - p[0]) * b, p[1] + (r[1] - p[1]) * b)


def slab(top, bottom):
    """A closed sheet between two grids of points (rows of columns): faces, backs and edges."""
    bm = bmesh.new()
    T = [[bm.verts.new(p) for p in row] for row in top]
    B = [[bm.verts.new(p) for p in row] for row in bottom]
    nu, nv = len(T) - 1, len(T[0]) - 1
    for i in range(nu):
        for j in range(nv):
            bm.faces.new((T[i][j], T[i + 1][j], T[i + 1][j + 1], T[i][j + 1]))
            bm.faces.new((B[i][j], B[i][j + 1], B[i + 1][j + 1], B[i + 1][j]))
    rim = [(i, 0) for i in range(nu)] + [(nu, j) for j in range(nv)] + [(i, nv) for i in range(nu, 0, -1)] + [(0, j) for j in range(nv, 0, -1)]
    for (i, j), (k, l) in zip(rim, rim[1:] + rim[:1]):
        bm.faces.new((T[i][j], T[k][l], B[k][l], B[i][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def cutter(f):
    qs = [lift(f, p) for p in f['flat']]
    return hexa([q - f['n'] * 0.3 for q in qs], [q + f['n'] * 0.2 for q in qs])


def build_skin(stand, frames):
    hull = shipkit.fuselage(SKIN, ring=10.0)
    cab = shipkit.fuselage(samples(Z0 - 0.05, 7.2, 0.3), segments=32, ring=10.0, inset=WALL)
    cab = kit.carve(cab, block(-3, 3, CUT_LOW, 6, Z0 - 0.2, 7.4), keep='INTERSECT')
    hull = kit.carve(hull, cab)
    (bx0, bx1), (bz0, bz1), (by0, by1) = M.bay_box('gear_nose')
    top = min(by0, by1) + M.BAY['deep']
    cuts = [block(bx0, bx1, 0.2, top, bz0, bz1), louvre_cutter()] + [cutter(f) for f in frames.values()]
    hull = kit.carve(hull, kit.join(*cuts))
    stand.add('body', 'hull', hull)
    stand.add('body', 'well', block(bx0 + 0.01, bx1 - 0.01, top - 0.012, top + 0.02, bz0 + 0.01, bz1 - 0.01))


# --- glazing --------------------------------------------------------------------------------

BIG = {'screen-port', 'screen-starboard', 'quarter-port', 'quarter-starboard', 'side-port', 'side-starboard'}
RIVETED = {'screen-port', 'screen-starboard'}


def build_glazing(stand, frames):
    for i, (pid, f) in enumerate(sorted(frames.items())):
        big = pid in BIG
        # the pane: 8 mm, 1.5 cm under the skin and curved with it, its edges 1.2 cm into the sill
        out = offset(f, 0.012)
        nu = max(1, round(math.dist(out[0], out[1]) / 1.0))
        nv = max(1, round(math.dist(out[1], out[2]) / 1.0))
        grid = [[bilerp(out, i / nu, j / nv) for j in range(nv + 1)] for i in range(nu + 1)]
        stand.add('body', 'glass', slab([[on_skin(f, p, -0.015) for p in row] for row in grid], [[on_skin(f, p, -0.023) for p in row] for row in grid]))
        # the frame: a radiused band 2.5 cm wide and 1 cm proud, its edges laid on the skin
        h = 0.010
        rows = [(-0.004, -0.02), (-0.004, h), (0.025, h * 0.4), (0.025, -0.012)]
        rings = {d: offset(f, d) for d in set(r[0] for r in rows)}
        bm = bmesh.new()
        loop = []
        for e in range(4):
            a0, b0 = rings[0.025][e], rings[0.025][(e + 1) % 4]
            k = max(1, round(math.dist(a0, b0) / 0.6))
            for j in range(k):
                t = j / k
                sec = []
                for d, off in rows:
                    a, b = rings[d][e], rings[d][(e + 1) % 4]
                    sec.append(bm.verts.new(on_skin(f, (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), off)))
                loop.append(sec)
        for a, b in zip(loop, loop[1:] + loop[:1]):
            for m in range(len(rows)):
                bm.faces.new((a[m], a[(m + 1) % len(rows)], b[(m + 1) % len(rows)], b[m]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        stand.add('body', 'frame', bm, smooth=50)
        w = 0.025
        if pid in RIVETED:
            mid = offset(f, w * 0.45)
            for e in range(4):
                a, b = mid[e], mid[(e + 1) % 4]
                ln = math.hypot(b[0] - a[0], b[1] - a[1])
                count = max(2, int(ln / 0.34))
                for j in range(count):
                    t = (j + 0.5) / count
                    p2 = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
                    u, z = hit(lift(f, p2), f['n'])
                    stand.add('body', 'metal', shipkit._rivet(S(u, z, h - 0.001), outward(z, u), f['e1'] * (b[0] - a[0]) + f['e2'] * (b[1] - a[1]), 0.006, 0.002))
    # the centre post down the windscreen's middle, 9 cm wide
    zs = [5.44, 5.7, 5.95, 6.2, 6.48]
    prof = [(-0.045, -0.01), (-0.045, 0.012), (-0.03, 0.019), (0.03, 0.019), (0.045, 0.012), (0.045, -0.01)]
    bm = bmesh.new()
    secs = [[bm.verts.new(S(u_at_x(z, x), z, off)) for x, off in prof] for z in zs]
    for a, b in zip(secs, secs[1:]):
        for m in range(len(prof)):
            bm.faces.new((a[m], a[(m + 1) % len(prof)], b[(m + 1) % len(prof)], b[m]))
    bm.faces.new(secs[0])
    bm.faces.new(list(reversed(secs[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    stand.add('body', 'frame', bm, smooth=50)
    # two wipers parked along the windscreen's lower sill, pivots by the post
    for pid in ('screen-port', 'screen-starboard'):
        f = frames[pid]
        mid = offset(f, 0.02)
        glass = offset(f, -0.045)
        a, b = mid[1], mid[2]
        ga, gb = glass[1], glass[2]
        near_post = (a, ga) if abs(lift(f, a).x) < abs(lift(f, b).x) else (b, gb)
        far = (b, gb) if near_post[0] is a else (a, ga)
        pivot = on_skin(f, near_post[0], 0.03)
        lean = 0.12
        end = on_skin(f, (near_post[1][0] + (far[1][0] - near_post[1][0]) * 0.78, near_post[1][1] + (far[1][1] - near_post[1][1]) * 0.78), 0.0)
        start = on_skin(f, (near_post[1][0] + (far[1][0] - near_post[1][0]) * lean, near_post[1][1] + (far[1][1] - near_post[1][1]) * lean), 0.0)
        stand.add('body', 'dark', shipkit.beam(pivot, end + f['n'] * 0.012, 0.007, segments=4))
        stand.add('body', 'dark', shipkit.beam(start + f['n'] * 0.004, end + f['n'] * 0.004, 0.006, segments=4))
        stand.add('body', 'dark', turned([(0, -0.02), (0.022, -0.02), (0.016, 0.02), (0, 0.02)], 8, f['n'], on_skin(f, near_post[0], 0.012)))


# --- through the glass ----------------------------------------------------------------------

def build_through(stand):
    # the floor, inside the wall
    zs = [3.93 + 0.25 * k for k in range(13)] + [7.05]
    zs = [z for z in zs if z <= 7.05]
    port = [(S(u_at_y(z, FLOOR, 1, -WALL - 0.02), z, -WALL - 0.02).x, z) for z in zs]
    outline = port + [(-x, z) for x, z in reversed(port)]
    stand.add('through', 'deck_wall', prism(outline, FLOOR - 0.08, FLOOR, 'xz'))
    # the aft bulkhead and its hatch
    u = abs(u_at_y(3.93, CUT_LOW + 0.02, 1, -WALL - 0.015))
    us = [-u + 2 * u * k / 12 for k in range(13)]
    ring = [(S(a, 3.93, -WALL - 0.015).x, S(a, 3.93, -WALL - 0.015).y) for a in us]
    stand.add('through', 'deck_wall', prism(ring, 3.93, 3.97, 'xy'))
    stand.add('through', 'deck_shield', block(-0.45, 0.45, FLOOR, FLOOR + 1.9, 3.96, 3.985))
    # the panel under its glare shield, displays on its aft face
    p = M.PANEL
    hw = p['half']
    shape = [(hw, p['top']), (-hw, p['top']), (-hw, p['top'] - 0.06), (-0.5, p['bottom']), (0.5, p['bottom']), (hw, p['top'] - 0.06)]
    stand.add('through', 'deck_panel', prism(shape, p['z'][0], p['z'][1], 'xy'))
    stand.add('through', 'deck_shield', kit.box(2 * hw + 0.06, 0.05, p['z'][1] - p['z'][0] + 0.06, at=(0, p['top'] + 0.02, (p['z'][0] + p['z'][1]) / 2 - 0.03), bevel=0.012))
    for x in (-0.62, -0.31, 0.0, 0.31, 0.62):
        w = 0.2 if abs(x) < 0.5 else 0.14
        stand.add('through', 'lit_screens', block(x - w / 2, x + w / 2, 2.75, 3.05, p['z'][0] - 0.006, p['z'][0] + 0.01))
    # the pedestal and the overhead
    (px, pz), (hx, hz) = M.PEDESTAL['at'], M.PEDESTAL['half']
    stand.add('through', 'deck_panel', kit.box(2 * hx, M.PEDESTAL['top'] - FLOOR + 0.02, 2 * hz, at=(px, (M.PEDESTAL['top'] + FLOOR - 0.02) / 2, pz), bevel=0.02))
    o = M.OVERHEAD
    stand.add('through', 'deck_panel', kit.box(o['x'][1] - o['x'][0], 0.4, o['z'][1] - o['z'][0] - 0.07, at=(0, o['low'] + 0.2, (o['z'][0] + o['z'][1]) / 2 + 0.035), bevel=0.02))
    # both seats, each with its stick
    for x, z in (M.PILOT, M.COPILOT):
        stand.add('through', 'dark', kit.box(0.22, 0.42, 0.3, at=(x, FLOOR + 0.2, z), bevel=0.0))
        stand.add('through', 'deck_seat', kit.box(0.52, 0.1, 0.5, at=(x, FLOOR + 0.45, z + 0.02), bevel=0.03))
        back = kit.box(0.5, 0.82, 0.11, at=(0, 0.41, 0), bevel=0.03)
        kit.turn(back, 'x', -14)
        kit.move(back, x, FLOOR + 0.45, z - 0.22)
        stand.add('through', 'deck_seat', back)
        head = kit.box(0.3, 0.22, 0.12, at=(0, 0.92, 0.02), bevel=0.0)
        kit.turn(head, 'x', -14)
        kit.move(head, x, FLOOR + 0.45, z - 0.22)
        stand.add('through', 'deck_seat', head)
        stand.add('through', 'black', shipkit.beam((x, FLOOR - 0.01, z + 0.42), (x, FLOOR + 0.58, z + 0.36), 0.016, segments=8))
        stand.add('through', 'black', kit.box(0.04, 0.1, 0.045, at=(x, FLOOR + 0.62, z + 0.355), bevel=0.0))


# --- the chin ball --------------------------------------------------------------------------

def belly_y(x, z):
    return S(u_at_x(z, x, top=False), z).y


def build_chin(stand):
    cx, cy, cz = M.CHIN['at']
    r = M.CHIN['r']
    by = belly_y(0, cz)
    slope = math.atan2(belly_y(0, cz + 0.3) - belly_y(0, cz - 0.3), 0.6)
    collar = kit.lathe([(0, cy), (0.31, cy), (0.31, by + 0.12), (0, by + 0.12)], 24)
    stand.add('body', 'black', kit.move(collar, cx, 0, cz))
    # a flange where the collar meets the belly, tilted to it
    fl = kit.lathe([(0, -0.06), (0.4, -0.06), (0.38, -0.015), (0, -0.015)], 24)
    kit.turn(fl, 'x', -math.degrees(slope))
    stand.add('body', 'dark', kit.move(fl, cx, by + 0.02, cz))
    # eighteen louvre slats round the collar
    top = by - 0.07
    for k in range(18):
        a = math.tau * (k + 0.5) / 18
        slat = kit.box(0.016, top - (cy + 0.07), 0.04, at=(0, 0, 0), bevel=0.0)
        kit.turn(slat, 'y', 30)
        kit.move(slat, 0, (top + cy + 0.07) / 2, 0.315)
        kit.turn(slat, 'y', math.degrees(a))
        stand.add('body', 'dark', kit.move(slat, cx, 0, cz))
    # the ball, with one seam round it
    prof = [(0, cy - r)]
    for deg in (26, 50):
        a = math.radians(deg)
        prof.append((r * math.sin(a), cy - r * math.cos(a)))
    g = math.radians(62)
    prof += [(r * math.sin(g) - 0.004, cy - r * math.cos(g)), (r * math.sin(g) - 0.004, cy - r * math.cos(g) + 0.008)]
    for deg in (76, 90):
        a = math.radians(deg)
        prof.append((r * math.sin(a), cy - r * math.cos(a)))
    prof += [(r - 0.01, cy + 0.08), (0, cy + 0.08)]
    stand.add('body', 'grey', kit.move(kit.lathe(prof, 24), cx, 0, cz))
    # the lens in its bezel, looking along CHIN['look']
    look = Vector(M.CHIN['look']).normalized()
    at = Vector((cx, cy, cz)) + look * (r - 0.03)
    stand.add('body', 'black', turned([(0, 0), (0.15, 0), (0.14, 0.045), (0, 0.048)], 16, look, at))
    stand.add('body', 'lens', turned([(0, 0.04), (M.CHIN['lens'], 0.04), (0.08, 0.06), (0, 0.065)], 16, look, at))


# --- the probe ------------------------------------------------------------------------------

def build_probe(stand):
    x, y = M.PROBE['x'], M.PROBE['y']
    z0, z1, r0, r1 = M.PROBE['base']
    seg = 16
    axis = Vector((x, y, 0.0))
    inboard = (Vector((0.0, M.NOSE_TIP[1], 0.0)) - axis).normalized()  # toward the nose's middle: where the boot meets the cheek
    # the boot: round about the probe's axis, swelling aft and inboard into the cheek it grows from
    bm = bmesh.new()
    rings = []
    zs = [z0 - 0.1, z0 + 0.2, z0 + 0.45, z0 + 0.68, z1 - 0.02]
    for z in zs:
        k = (z - zs[0]) / (zs[-1] - zs[0])
        r = r0 + (r1 - r0) * (k ** 0.8)
        swell = 0.32 * (1 - k) ** 1.6                       # how far it reaches toward the cheek
        ring = []
        for j in range(seg):
            a = math.tau * j / seg
            d = Vector((math.cos(a), math.sin(a), 0.0))
            lean = max(0.0, d.dot(inboard)) ** 2
            ring.append(bm.verts.new(axis + d * (r + swell * lean) + Vector((0, 0, z))))
        rings.append(ring)
    for lo, hi in zip(rings, rings[1:]):
        for j in range(seg):
            k = (j + 1) % seg
            bm.faces.new((lo[j], lo[k], hi[k], hi[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    stand.add('body', 'black', bm, smooth=40)
    # the dark ring where the cover leaves the boot
    stand.add('body', 'dark', turned([(0, -0.01), (r1 + 0.012, -0.01), (r1 + 0.008, 0.045), (0, 0.045)], seg, (0, 0, 1), (x, y, z1 - 0.03)))
    # the white cover, closed both ends, its aft end rounded into the ring
    t = M.PROBE['tube']
    lo, hi = z1 + 0.01, 9.86
    stand.add('body', 'white', turned([(0, 0), (t, 0.015), (t, hi - lo), (0, hi - lo)], seg, (0, 0, 1), (x, y, lo)))
    first, pitch, long, count = M.PROBE['bands']
    for k in range(count):
        zb = first + k * pitch                              # 0.22 from one band's start to the next
        stand.add('body', 'red', turned([(0, 0.003), (t + 0.006, 0.003), (t + 0.006, long - 0.003), (0, long - 0.003)], seg, (0, 0, 1), (x, y, zb)))
    tip = M.PROBE['tip']
    noz = [(0, 0), (0.05, 0), (0.036, 0.12), (0.036, 0.2), (0.026, 0.25), (0, tip - 9.84 + 0.035)]
    stand.add('body', 'metal', turned(noz, seg, (0, 0, 1), (x, y, 9.84)))


def build_fittings(stand):
    # a pitot tube on a short swept pylon low on each cheek
    for side in (1, -1):
        z = 6.78
        u = u_at_y(z, 1.5, side)
        root = S(u, z, -0.01)
        out = outward(z, u)
        tip = S(u, z, 0.075) + Vector((0, 0, 0.05))
        stand.add('body', 'dark', shipkit.beam(root, tip, 0.012, segments=6))
        stand.add('body', 'metal', turned([(0, -0.06), (0.011, -0.06), (0.011, 0.13), (0.005, 0.16), (0, 0.16)], 10, (0, 0, 1), tip))
    # the lamp lens in the belly ahead of the nose leg's bay
    z = 6.13
    at = Vector((0.0, belly_y(0.0, z), z))
    stand.add('body', 'black', turned([(0, -0.04), (0.075, -0.04), (0.07, 0.013), (0, 0.013)], 12, (0, -1, 0), at))
    stand.add('body', 'clear', turned([(0, 0.0), (0.058, 0.0), (0.045, 0.02), (0, 0.028)], 12, (0, -1, 0), at))
    # the louvre's slats in its pocket on the port cheek
    p, n, a, b = louvre_axes()
    for k in range(5):
        c = p - n * 0.02 + b * (-0.064 + k * 0.032)
        tilt = (n * 0.55 - b * 0.84).normalized()
        q = [c + a * sa * 0.115 + tilt * st * 0.016 for sa, st in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        stand.add('body', 'dark', hexa(q, [v + n.cross(a).normalized() * 0.005 for v in q]))
    stand.add('body', 'black', hexa([p - n * 0.04 + a * sa * 0.12 + b * sb * 0.09 for sa, sb in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [p - n * 0.034 + a * sa * 0.12 + b * sb * 0.09 for sa, sb in ((-1, -1), (1, -1), (1, 1), (-1, 1))]))


LOUVRE = (6.12, 1.3)                                        # the louvre's middle on the port cheek: z, y


def louvre_axes():
    z, y = LOUVRE
    u = u_at_y(z, y, 1)
    p = S(u, z)
    n = outward(z, u)
    a = (Vector((0, 0, 1)) - n * n.z).normalized()          # along the ship
    b = n.cross(a).normalized()                             # round the skin
    if b.y < 0:
        b = -b
    return p, n, a, b


def louvre_cutter():
    p, n, a, b = louvre_axes()
    q = [p + a * sa * 0.13 + b * sb * 0.1 for sa, sb in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return hexa([v - n * 0.042 for v in q], [v + n * 0.12 for v in q])


# --- lamps and seams ------------------------------------------------------------------------

def build_lamps(stand):
    for x in (0.55, -0.55):
        y = belly_y(x, 4.6)
        at = Vector((x, y, 4.6))
        stand.add('body', 'black', turned([(0, -0.05), (0.1, -0.05), (0.094, 0.016), (0, 0.016)], 10, (0, -1, 0), at))
        stand.add('body', 'clear', turned([(0, 0.0), (0.078, 0.0), (0.06, 0.028), (0, 0.04)], 10, (0, -1, 0), at))


def strip_u(z, u0, u1, steps):
    return shipkit._strip(on_skin_uv, [u0 + (u1 - u0) * k / steps for k in range(steps + 1)], z, True, 0.0035, 0.0025)


def strip_z(u, z0, z1, steps):
    return shipkit._strip(on_skin_uv, [z0 + (z1 - z0) * k / steps for k in range(steps + 1)], u, False, 0.0035, 0.0025)


on_skin_uv = shipkit.on_fuselage(ST)


def build_seams(stand):
    seams = []
    # the radome joint at z 7.05: round the bottom, clear of the glare panel
    ug = abs(u_at_y(7.05, 2.45, 1)) - 0.05
    seams.append(strip_u(7.05, ug, math.tau - ug, 20))
    # frame lines low on the cheeks at z 4.9 and 6.05, from under the low panes to the bay
    for z in (4.9, 6.05):
        ub = abs(u_at_x(z, 0.36, top=False))
        uh = abs(u_at_y(z, 2.15, 1))
        seams.append(strip_u(z, uh, ub, 8))
        seams.append(strip_u(z, -ub, -uh, 8))
    # a long seam under the windows each side
    for side in (1, -1):
        u = u_at_y(5.0, 2.12, side)
        seams.append(strip_z(u, Z0 + 0.06, 6.95, 12))
    stand.add('body', 'seam', kit.join(*seams))


def build(stand):
    frames = {pid: pane_frame(pid) for pid in M.PANES}
    build_skin(stand, frames)
    build_glazing(stand, frames)
    build_through(stand)
    build_chin(stand)
    build_probe(stand)
    build_lamps(stand)
    build_fittings(stand)
    build_seams(stand)
