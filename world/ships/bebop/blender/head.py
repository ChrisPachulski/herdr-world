"""The Bebop's head: the swelling arched superstructure on the flight deck, built on node 'head'.

Frame: metres, +z the nose, +y up, +x port; the deck at y = DECK (2.8). The shell is a loft of
HEAD_BODY's arch from z -4.0 (closed flat, the stern's fairing starts from it) to z 1.3, tapering to
HEAD_DOOR at the face (z 3.0), its foot sunk 1.5 cm into the bow's deck. The face is built as a
frame of solids round the gate's tunnel; the bridge bay sits under a peaked hood that runs aft
into the crown. Everything here goes on node 'head' (the page hides it for an eye inside).

For the page:
- marking: both flanks, LIVERY z -3.7 to 1.1, 0.18 to 2.03 m over the deck, HEAD_BODY's arch
  exactly, facing out along the arch's normal; nothing on it inside u 0.47 to 2.9.
- gate: the opening x -1.46 to 1.46, y 2.785 to 5.01 is open from z 3.0 back to z 0.97 (the
  hollow's 2 m); the jamb's posts stand at |x| 1.45 to 1.87, z 2.75 to 3.33, the lintel y 5.0 to 5.17.
- panes: PANES are left clear; their frames, mullions and wheel frames stand round them, the bay
  floor tops out at y 5.36 under the sill, the hood's underside runs 2 cm over the panes' tops; the bay
  floor, the hood's underside and a backing at z 0.99 are painted 'dark' so the glass reads as a dim room.
- the hood: a low raked visor, brow at BROW, crown 6.66 at z 2.0, faring into the arch's crown by z -1.0;
  the two blue windows lie on its forward shoulders at about x +-1.18, z 2.12, facing up and out.
- the gate lamps' lenses: x -0.6, 0, 0.6 at y 4.955, z 3.2, facing down.
"""
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

FOOT = M.DECK - 0.015                                       # the shell's foot, sunk into the bow's deck
CLIP = 5.30                                                 # the forward block's top under the bay floor
GATE_X = M.GATE['half'] + 0.01                              # the tunnel, 1 cm clear of the page's hollow
GATE_Y = M.GATE['high'] + 0.01
FACE_BACK = 0.97                                            # where the main shell ends and the tunnel's back wall stands
N_ARC = 48


def section(z):
    """The arch section (half, rise) at z: HEAD_BODY aft of the shoulder, easing to HEAD_DOOR at the face."""
    if z <= M.HEAD_SHOULDER_Z:
        return dict(M.HEAD_BODY)
    t = min(1.0, (z - M.HEAD_SHOULDER_Z) / (M.FACE_Z - M.HEAD_SHOULDER_Z))
    t = t * t * (3 - 2 * t)
    b, d = M.HEAD_BODY, M.HEAD_DOOR
    return {'half': b['half'] + (d['half'] - b['half']) * t, 'rise': b['rise'] + (d['rise'] - b['rise']) * t}


def angle_at(sec, h):
    """The arch's angle (from the port foot) at h over the deck."""
    s = max(0.0, min(1.0, h / sec['rise'])) ** (1 / 0.84)
    return math.asin(s)


def normal_at(sec, a):
    """The arch's outward normal (x, y) at angle a."""
    sa = max(math.sin(a), 1e-4)
    dx, dy = -sec['half'] * math.sin(a), sec['rise'] * 0.84 * sa ** -0.16 * math.cos(a)
    n = Vector((dy, -dx))
    return n.normalized()


def arc(sec, a0, a1, n):
    return [a0 + (a1 - a0) * k / n for k in range(n + 1)]


def prism(rings, cap_front=True, cap_back=True):
    """A closed solid through rings of 3D points (each a closed polygon, same count), caps triangulated."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(rings[0])
    for lo, hi in zip(vs, vs[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((lo[j], lo[k], hi[k], hi[j]))
    caps = []
    if cap_back:
        caps.append(bm.faces.new(list(reversed(vs[0]))))
    if cap_front:
        caps.append(bm.faces.new(vs[-1]))
    bmesh.ops.triangulate(bm, faces=caps)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


# ---------------------------------------------------------------------------------------------
# The shell.

def a_belt(sec):
    return angle_at(sec, M.BELT_Y - M.DECK)


def belt_count(sec):
    return 9


def mid_count():
    return 30


def outline(sec, part, z, gate=False, clip=None):
    """The section's polygon for one piece: 'port' and 'star' the belt bands, 'mid' the rest."""
    ab = a_belt(sec)
    P = lambda a: M.arch(sec, a)
    if part == 'port':
        pts = [(sec['half'], FOOT)] + [P(a) for a in arc(sec, 0.0, ab, belt_count(sec))]
    elif part == 'star':
        pts = [P(a) for a in arc(sec, math.pi - ab, math.pi, belt_count(sec))] + [(-sec['half'], FOOT)]
    else:
        top = [P(a) for a in arc(sec, math.pi - ab, ab, mid_count())]
        if clip is not None:
            top = [(x, min(y, clip)) for x, y in top]
        if gate:
            base = [(sec['half'], FOOT), (GATE_X, FOOT), (GATE_X, GATE_Y), (-GATE_X, GATE_Y), (-GATE_X, FOOT), (-sec['half'], FOOT)]
        else:
            base = [(sec['half'], FOOT), (-sec['half'], FOOT)]
        pts = base + top
    return [Vector((x, y, z)) for x, y in pts]


MAIN_Z = [-4.0 + 0.4975 * k for k in range(10)] + [FACE_BACK]
FORE_Z = [FACE_BACK - 0.01, 1.3, 1.64, 1.98, 2.32, 2.66, M.FACE_Z]


def shell(stand):
    for part, paint in (('port', 'belt'), ('star', 'belt'), ('mid', 'head')):
        stand.add('head', paint, prism([outline(section(z), part, z) for z in MAIN_Z]))
        stand.add('head', paint, prism([outline(section(z), part, z, gate=True, clip=CLIP) for z in FORE_Z]))


def surface(a, z, off):
    sec = section(z)
    x, y = M.arch(sec, a)
    n = normal_at(sec, a)
    return Vector((x + n.x * off, y + n.y * off, z))


def spot(s, u, h, off):
    """A point on the flank at canvas u (from the forward end on port, aft end on starboard), h over
    the deck, off out along the normal; with the normal."""
    sec = M.HEAD_BODY
    a = angle_at(sec, h)
    x, y = M.arch(sec, a)
    n = normal_at(sec, a)
    z0, z1 = M.LIVERY['z']
    z = z1 - u if s > 0 else z0 + u
    nn = Vector((s * n.x, n.y, 0.0))
    return Vector((s * x, y, z)) + nn * off, nn


def seams(stand):
    sec = M.HEAD_BODY
    a0 = angle_at(sec, 2.32)
    ab = a_belt(sec)
    us = arc(sec, math.pi - ab, ab, mid_count())
    us = sorted(us)
    grid = (us, MAIN_Z)
    s = shipkit.seamed(surface, a0, math.pi - a0, -4.0, FACE_BACK - 0.05, grid=grid, panel_size=(1.6, 1.5), seed=11, tones=0.08)
    stand.add('head', {'seams': 'seam_head', 'tones': 'hull', 'rivets': 'seam_head'}, s)


def flank_arcs(stand):
    """The raised curved seams of frame 10 sweeping up over the shoulder, with rivet rows."""
    for s in (1, -1):
        for u in (2.97, 4.7):
            pts = []
            for h in (0.05, 0.9, 1.8, 2.55, 3.1):
                p, n = spot(s, u, h, 0.008)
                pts.append(p)
            for p, q in zip(pts, pts[1:]):
                stand.add('head', 'seam_plate', rod(p, q, 0.016, 4))
            heads = []
            for h in [0.22 + 0.25 * k for k in range(8)]:
                for du in (-0.045, 0.045):
                    p, n = spot(s, u + du, h, 0.0)
                    heads.append(shipkit._rivet(p, n, Vector((0, 1, 0)), 0.009, 0.004))
            stand.add('head', 'seam_plate', kit.join(*heads))


# ---------------------------------------------------------------------------------------------
# The face: rim band, jamb, lintel, lamps, ladder, control box, low hatch.

def face(stand):
    sec = M.HEAD_DOOR
    rings = []
    for z in (2.93, M.FACE_Z + 0.07):
        outer = [M.arch(sec, a) for a in arc(sec, 0.0, math.pi, 24)]
        inner_sec = {'half': sec['half'] - 0.3, 'rise': sec['rise'] - 0.3}
        inner = [M.arch(inner_sec, a) for a in arc(sec, math.pi, 0.0, 24)]
        pts = [(sec['half'] + 0.03, FOOT)] + [(x + 0.03 * math.copysign(1, x) * (1 if abs(x) > 0.1 else 0), y + 0.03) for x, y in outer[1:-1]] + [(-sec['half'] - 0.03, FOOT)]
        pts += [(-inner_sec['half'], FOOT)] + inner[1:-1] + [(inner_sec['half'], FOOT)]
        pts = [(x, min(y, CLIP + 0.04)) for x, y in pts]
        rings.append([Vector((x, y, z)) for x, y in pts])
    stand.add('head', 'head', prism(rings))
    # Big panel joints either side of the gate: two flat plates a side, 3 cm proud, fine chamfers.
    for sx in (1, -1):
        for x0, x1, y0, y1 in ((2.0, 2.75, 2.85, 3.9), (2.0, 2.65, 3.98, 4.75)):
            w, hh = x1 - x0, y1 - y0
            stand.add('head', 'head', kit.box(w, hh, 0.05, at=(sx * (x0 + w / 2), y0 + hh / 2, M.FACE_Z + 0.025), bevel=0.008))
    # The jamb: one steel post a side, 0.33 proud with the reveal 0.25 deep behind the face, a flange
    # strip on the opening's edge, plate joints and fastener rows; the lintel over them (frames 15, 18).
    zb, zf = M.FACE_Z - 0.25, M.FACE_Z + M.JAMB['proud']
    depth = zf - zb
    w = M.JAMB['half'] - M.GATE['half']
    heads = []
    for sx in (1, -1):
        cx = sx * (M.GATE['half'] + M.JAMB['half']) / 2
        stand.add('head', 'head', kit.box(w, M.GATE['high'] - FOOT, depth, at=(cx, (FOOT + M.GATE['high']) / 2, zb + depth / 2), bevel=0.01))
        xf = sx * (M.GATE['half'] + 0.035)
        stand.add('head', 'head', kit.box(0.06, M.GATE['high'] - FOOT - 0.02, 0.04, at=(xf, (FOOT + M.GATE['high']) / 2, zf + 0.01), bevel=0.008))
        for y in (3.62, 4.42):
            stand.add('head', 'seam_head', kit.box(w - 0.1, 0.008, 0.006, at=(cx + sx * 0.02, y, zf + 0.001), bevel=0.0))
        for xr in (cx - 0.13, cx + 0.15):
            for k in range(9):
                y = 2.95 + 0.23 * k
                heads.append(shipkit._rivet(Vector((xr, y, zf)), Vector((0, 0, 1)), Vector((1, 0, 0)), 0.011, 0.004))
    stand.add('head', 'head', kit.box(2 * M.JAMB['half'] + 0.04, M.JAMB['lintel'] - M.GATE['high'] + 0.01, depth + 0.02, at=(0, (M.JAMB['lintel'] + M.GATE['high']) / 2, zb + (depth + 0.02) / 2), bevel=0.01))
    for k in range(8):
        x = -1.7 + 3.4 * k / 7
        heads.append(shipkit._rivet(Vector((x, (M.JAMB['lintel'] + M.GATE['high']) / 2, zf + 0.02)), Vector((0, 0, 1)), Vector((1, 0, 0)), 0.011, 0.004))
    stand.add('head', 'seam_head', kit.join(*heads))
    # The lamps under the lintel.
    for x in (-0.6, 0.0, 0.6):
        stand.add('head', 'iron', puck(0.075, 0.07, 8, at=(x, M.GATE['high'] - 0.025, 3.2)))
        stand.add('head', 'lamp_gate', puck(0.055, 0.02, 8, at=(x, M.GATE['high'] - 0.065, 3.2)))
    # The steel ladder on the starboard post, deck to past the lintel.
    xl = -(M.GATE['half'] + M.JAMB['half']) / 2
    zl = zf + 0.1
    for dx in (-0.2, 0.2):
        stand.add('head', 'iron', rod((xl + dx, FOOT, zl), (xl + dx, 5.5, zl), 0.022, 6))
        for y in (3.4, 5.2):
            stand.add('head', 'iron', rod((xl + dx, y, zf - 0.02), (xl + dx, y, zl), 0.015, 4))
    for k in range(8):
        y = 3.05 + 0.3 * k
        stand.add('head', 'grey', rod((xl - 0.2, y, zl), (xl + 0.2, y, zl), 0.014, 4))
    # The grey control box with its conduit, on the face outboard of the starboard jamb.
    stand.add('head', 'grey', kit.box(0.34, 0.46, 0.16, at=(-2.25, 3.85, M.FACE_Z + 0.08), bevel=0.015))
    stand.add('head', 'iron', kit.tube([(-2.25, 3.6, 3.1), (-2.25, 3.3, 3.12), (-2.2, 2.95, 3.13), (-2.1, FOOT + 0.02, 3.13)], 0.025, segments=8, steps=3))
    # The door-sized hatch low on the face (frame 14), a riveted plate with a handle.
    stand.add('head', 'head', kit.box(0.5, 0.8, 0.05, at=(-2.95, 3.25, M.FACE_Z + 0.02), bevel=0.015))
    stand.add('head', 'iron', kit.box(0.04, 0.16, 0.05, at=(-2.78, 3.25, M.FACE_Z + 0.06), bevel=0.008))


# ---------------------------------------------------------------------------------------------
# The bridge bay and the hood.

def bay(stand):
    # The bay floor under the sill, down into the face block.
    outline = [(-1.6, 2.55), (-1.6, FACE_BACK), (1.6, FACE_BACK), (1.6, 2.55), (0.62, 3.32), (-0.62, 3.32)]
    rings = [[Vector((x, y, z)) for x, z in outline] for y in (5.04, 5.36)]
    stand.add('head', 'dark', prism(rings))
    # A dark backing over the shell's forward cap behind the bay, so the glass reads as a dim room.
    stand.add('head', 'dark', kit.box(3.1, 0.75, 0.03, at=(0.0, 5.66, FACE_BACK + 0.02), bevel=0.004))
    # Frames: heavy dark surround on outer edges, mullions on shared ones, sill along the bottom.
    edges = {}
    for pane in M.PANES:
        for p, q in zip(pane, pane[1:] + pane[:1]):
            key = tuple(sorted((tuple(round(c, 3) for c in p), tuple(round(c, 3) for c in q))))
            edges[key] = edges.get(key, 0) + 1
    for (p, q), count in edges.items():
        bottom = p[1] < 5.4 and q[1] < 5.4
        r = 0.05 if count > 1 else 0.065
        if bottom:
            r = 0.075
        a, b = Vector(p), Vector(q)
        d = (b - a).normalized()
        stand.add('head', 'frame', shipkit.beam(a - d * r, b + d * r, r, square=True))
    # Wheel frames: a ring nearly as wide as the pane, a stout bar across and a hub, 3 cm outside the pane.
    for pane in M.PANES:
        pts = [Vector(p) for p in pane]
        n = (pts[1] - pts[0]).cross(pts[-1] - pts[0]).normalized()
        if n.z < 0:
            n = -n
        c, room = incentre(pts, n)
        r = min(0.45, room - 0.035)
        ring = kit.lathe([(r - 0.05, -0.02), (r, -0.02), (r, 0.02), (r - 0.05, 0.02)], segments=24, closed=True)
        shipkit.along(ring, n)
        at = c + n * 0.03
        stand.add('head', 'frame', kit.move(ring, *at))
        across = Vector((1, 0, 0)) - n * n.x
        across.normalize()
        stand.add('head', 'frame', rod(at - across * (r - 0.02), at + across * (r - 0.02), 0.03, 8))
        hub = kit.lathe([(0, -0.035), (0.07, -0.035), (0.07, 0.03), (0, 0.045)], 12)
        shipkit.along(hub, n)
        stand.add('head', 'frame', kit.move(hub, *(at + n * 0.005)))
    hood(stand)


def incentre(pts, n):
    """The point of a flat polygon farthest from its edges (a grid search in its plane), and that distance."""
    e1 = Vector((1, 0, 0)) - n * n.x
    e1.normalize()
    e2 = n.cross(e1)
    o = pts[0]
    flat = [((p - o).dot(e1), (p - o).dot(e2)) for p in pts]
    def edge_d(x, y):
        best = 9.0
        for (ax, ay), (bx, by) in zip(flat, flat[1:] + flat[:1]):
            dx, dy = bx - ax, by - ay
            t = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
            best = min(best, math.hypot(x - ax - t * dx, y - ay - t * dy))
        return best
    xs, ys = [p[0] for p in flat], [p[1] for p in flat]
    best = (0.0, 0.0, 0.0)
    for i in range(41):
        for j in range(41):
            x = min(xs) + (max(xs) - min(xs)) * i / 40
            y = min(ys) + (max(ys) - min(ys)) * j / 40
            d = edge_d(x, y)
            if d > best[0]:
                best = (d, x, y)
    d, x, y = best
    return o + e1 * x + e2 * y, d


def stadium(length, width, k=4):
    """A round-ended outline (x across, y along), anticlockwise."""
    r, h = width / 2, length / 2 - width / 2
    pts = [(r * math.cos(math.pi * j / k), h + r * math.sin(math.pi * j / k)) for j in range(k + 1)]
    pts += [(-r * math.cos(math.pi * j / k), -h - r * math.sin(math.pi * j / k)) for j in range(k + 1)]
    return pts


def plate(outline2d, z0, z1):
    """A flat solid of an outline between local heights z0 and z1."""
    return prism([[Vector((x, y, z)) for x, y in outline2d] for z in (z0, z1)])


def ring_solid(outer2d, inner2d, z0, z1):
    """A closed frame between two outlines of the same count, z0 to z1 high."""
    bm = bmesh.new()
    loops = [[bm.verts.new((x, y, z)) for x, y in pts] for pts, z in ((outer2d, z0), (outer2d, z1), (inner2d, z1), (inner2d, z0))]
    n = len(outer2d)
    for a, b in zip(loops, loops[1:] + loops[:1]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def hood_ring(z_by_x, outer, inner):
    """One hood section: outer [(x, y)] port to starboard over the top, inner [(x, y)] starboard to port."""
    pts = [(x, y) for x, y in outer] + [(x, y) for x, y in inner]
    return [Vector((x, y, z_by_x(x, y, i < len(outer)))) for i, (x, y) in enumerate(pts)]


def hood_solid(rings):
    """The hood's loft with its two end caps built as strips between the outer and inner lines."""
    bm = prism(rings, cap_front=False, cap_back=False)
    vs = list(bm.verts)
    n = len(rings[0])
    O = lambda r, i: vs[r * n + i]
    I = lambda r, i: vs[r * n + 9 + i]
    for r in (0, len(rings) - 1):
        for quad in ((O(r, 8), I(r, 0), I(r, 1), O(r, 7)), (O(r, 7), I(r, 1), I(r, 2), O(r, 6)), (O(r, 6), I(r, 2), O(r, 5)),
                     (O(r, 5), I(r, 2), I(r, 3), O(r, 4)), (O(r, 4), I(r, 3), I(r, 4), O(r, 3)), (O(r, 3), I(r, 4), O(r, 2)),
                     (O(r, 2), I(r, 4), I(r, 5), O(r, 1)), (O(r, 1), I(r, 5), I(r, 6), O(r, 0))):
            bm.faces.new(quad)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def rod(p0, p1, r, segments=6):
    """A plain rod from p0 to p1: segments * 4 triangles (shipkit.beam's chamfers cost twice that)."""
    a, b = Vector(p0), Vector(p1)
    bm = kit.lathe([(0, -(b - a).length / 2), (r, -(b - a).length / 2), (r, (b - a).length / 2), (0, (b - a).length / 2)], segments)
    shipkit.along(bm, b - a)
    return kit.move(bm, *((a + b) / 2))


def puck(r, h, segments=12, at=(0, 0, 0)):
    """A plain disc r across and h thick along y, centred on at: segments * 4 triangles."""
    bm = kit.lathe([(0, -h / 2), (r, -h / 2), (r, h / 2), (0, h / 2)], segments)
    return kit.move(bm, *at)


def catmull(p0, p1, p2, p3, t):
    t2, t3 = t * t, t * t * t
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)


def hood(stand):
    """A low raked visor over the panes: sloped cheeks, the brow peaking at BROW with the deep V over the
    middle pane, a pointed cowl faring aft into the arch's crown by z -1.0 (frame 09's teardrop)."""
    def front_z(x, y, out):
        ax = abs(x)
        if ax <= 0.6:
            zz = 3.074 + (2.96 - 3.074) * ax / 0.6
        else:
            zz = 3.026 + (2.326 - 3.026) * min(1.0, (ax - 0.4) / 0.95)
        return zz + (0.12 if out else 0.04)
    # (z of the section, outer half-profile from the foot to the centre, inner the same)
    keys = [
        (front_z, [(1.95, 5.0), (1.62, 6.35), (1.2, 6.68), (0.6, M.BROW), (0.0, 6.32)],
                  [(1.62, 5.0), (1.42, 6.3), (1.37, 6.545), (0.6, 6.545), (0.0, 6.165)]),
        (lambda x, y, o: 2.0, [(1.95, 5.0), (1.42, 6.22), (1.0, 6.5), (0.55, 6.62), (0.0, 6.66)],
                  [(1.62, 5.0), (1.25, 6.08), (0.9, 6.36), (0.5, 6.46), (0.0, 6.5)]),
        (lambda x, y, o: 1.2, [(1.9, 5.0), (1.25, 6.1), (0.85, 6.38), (0.45, 6.5), (0.0, 6.55)],
                  [(1.55, 5.0), (1.08, 5.96), (0.72, 6.24), (0.38, 6.35), (0.0, 6.4)]),
        (lambda x, y, o: 0.2, [(1.5, 5.4), (0.92, 6.0), (0.6, 6.18), (0.3, 6.27), (0.0, 6.31)],
                  [(1.2, 5.4), (0.74, 5.9), (0.47, 6.05), (0.23, 6.13), (0.0, 6.17)]),
        (lambda x, y, o: -1.0, [(0.9, 5.6), (0.55, 5.82), (0.36, 5.88), (0.18, 5.91), (0.0, 5.92)],
                  [(0.7, 5.6), (0.4, 5.76), (0.27, 5.8), (0.13, 5.82), (0.0, 5.83)]),
    ]
    key_rings = []
    for fz, out_h, in_h in keys:
        outer = out_h + [(-x, y) for x, y in reversed(out_h[:-1])]
        inner = [(-x, y) for x, y in in_h] + [(x, y) for x, y in reversed(in_h[:-1])]
        key_rings.append(hood_ring(fz, outer, inner))
    # Smooth the loft between the key sections (Catmull-Rom through each point's line of sections).
    rings = []
    m = len(key_rings)
    for i in range(m - 1):
        steps = 2
        for s in range(steps):
            t = s / steps
            p0, p1, p2, p3 = key_rings[max(i - 1, 0)], key_rings[i], key_rings[i + 1], key_rings[min(i + 2, m - 1)]
            rings.append([catmull(a, b, c, d, t) for a, b, c, d in zip(p0, p1, p2, p3)])
    rings.append(key_rings[-1])
    rings.reverse()                                             # aft to forward
    n_out = 9
    bm = prism(rings)
    bm.verts.index_update()
    n = len(rings[0])
    is_in = lambda f: all(v.index % n >= n_out for v in f.verts) and len({v.index // n for v in f.verts}) > 1
    dark = bm.copy()
    dark.verts.index_update()
    bmesh.ops.delete(dark, geom=[f for f in dark.faces if not is_in(f)], context='FACES')
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if is_in(f)], context='FACES')
    stand.add('head', {'out': 'head', 'in': 'dark'}, {'out': bm, 'in': dark})
    # A brow lip: a dark strip along the hood's front underside edge over the panes.
    # The two blue windows set into the hood's forward shoulders, round ended, in dark frames (frame 09).
    from mathutils.bvhtree import BVHTree
    probe = bmesh.new()
    probe_mesh = prism(rings)
    tree = BVHTree.FromBMesh(probe_mesh)
    for sx in (1, -1):
        hit, nrm, _, _ = tree.ray_cast(Vector((sx * 1.18, 8.0, 2.12)), Vector((0, -1, 0)))
        if hit is None:
            continue
        if nrm.y < 0:
            nrm = -nrm
        up = Vector((0, 0, 1))
        stand.add('head', 'frame', shipkit.place(ring_solid(stadium(0.66, 0.26), stadium(0.54, 0.15), -0.03, 0.03), hit, nrm, up))
        stand.add('head', 'window', shipkit.place(plate(stadium(0.56, 0.17), -0.03, 0.008), hit, nrm, up))
    probe.free()
    probe_mesh.free()
    # The faded red deck mark on the crown aft of the hood.
    stand.add('head', 'red', kit.box(0.42, 0.03, 0.3, at=(0.0, M.arch_top(0.0) + 0.0, -1.55), bevel=0.006))


# ---------------------------------------------------------------------------------------------
# The fittings round the marking (frame 10), both flanks.

def local(bm, at, n):
    return shipkit.place(bm, at, n, (0, 1, 0))


def fittings(stand):
    for s in (1, -1):
        # Wheel hatch: eight-sided iron rim, grey inner ring, dark recess, four spokes and a hub.
        c, n = spot(s, M.WHEEL_HATCH['u'], M.WHEEL_HATCH['h'], 0.0)
        r = M.WHEEL_HATCH['r']
        rim = kit.lathe([(r - 0.09, -0.02), (r, -0.02), (r, 0.07), (r - 0.012, 0.085), (r - 0.09, 0.085)], segments=8, start=math.pi / 8, closed=True)
        shipkit.aim(rim, '+z')
        stand.add('head', 'iron', local(rim, c, n))
        ring = kit.lathe([(0.24, 0.0), (0.27, 0.0), (0.27, 0.06), (0.24, 0.06)], segments=16, closed=True)
        shipkit.aim(ring, '+z')
        stand.add('head', 'grey', local(ring, c, n))
        stand.add('head', 'dark', local(shipkit.aim(puck(0.25, 0.04, 24), '+z'), c, n))
        for k in range(4):
            a = math.pi / 4 + k * math.pi / 2
            bm = rod((0, 0, 0.09), (0.235 * math.cos(a), 0.235 * math.sin(a), 0.07), 0.024, 4)
            stand.add('head', 'iron', local(bm, c, n))
        stand.add('head', 'grey', local(shipkit.aim(puck(0.075, 0.08, 12), '+z'), c + n * 0.1, n))
        # The lattice gantry and its short ladder toward the crown.
        hG = M.GANTRY['h']
        u0, u1 = M.GANTRY['u']
        t0, _ = spot(s, u0, hG + 0.14, 0.16)
        t1, _ = spot(s, u1, hG + 0.14, 0.16)
        b0, _ = spot(s, u0, hG - 0.14, 0.18)
        b1, _ = spot(s, u1, hG - 0.14, 0.18)
        stand.add('head', 'iron', shipkit.beam(t0, t1, 0.03, square=True))
        stand.add('head', 'iron', shipkit.beam(b0, b1, 0.03, square=True))
        for k in range(6):
            stand.add('head', 'iron', rod(b0.lerp(b1, k / 6), t0.lerp(t1, (k + 1) / 6), 0.018, 4))
        for k in (0, 3, 6):
            u = u0 + (u1 - u0) * k / 6
            p, _ = spot(s, u, hG - 0.14, 0.18)
            q, _ = spot(s, u, hG - 0.14, -0.01)
            stand.add('head', 'iron', rod(q, p, 0.024, 4))
        rails = [(spot(s, ua, hG + 0.14, 0.15)[0], spot(s, ub, hG + 0.55, 0.06)[0]) for ua, ub in ((0.95, 1.07), (1.3, 1.42))]
        for foot, head in rails:
            stand.add('head', 'iron', rod(foot, head, 0.02, 6))
        for k in range(1, 5):
            stand.add('head', 'iron', rod(rails[0][0].lerp(rails[0][1], k / 5), rails[1][0].lerp(rails[1][1], k / 5), 0.015, 4))
        # Grab rails on three stand-offs each.
        for (ua, ub), h in M.GRAB_RAILS:
            stand.add('head', 'iron', rod(spot(s, ua, h, 0.1)[0], spot(s, ub, h, 0.1)[0], 0.02, 6))
            for u in (ua + 0.1, (ua + ub) / 2, ub - 0.1):
                stand.add('head', 'iron', rod(spot(s, u, h, -0.01)[0], spot(s, u, h, 0.11)[0], 0.026, 4))
        # The grey diagonal strut on end bosses.
        (ua, ha), (ub, hb) = M.STRUT
        stand.add('head', 'grey', rod(spot(s, ua, ha, 0.12)[0], spot(s, ub, hb, 0.12)[0], 0.03, 8))
        for u, h in M.STRUT:
            stand.add('head', 'iron', rod(spot(s, u, h, -0.01)[0], spot(s, u, h, 0.14)[0], 0.045, 6))
        # The riveted hatch plate below the serial, outside the lettering, with a small handle.
        c, n = spot(s, 3.7, 0.55, 0.0)
        plate = kit.box(1.5, 0.66, 0.05, bevel=0.012)
        stand.add('head', 'head' if False else 'belt', local(plate, c + n * 0.008, n))
        stand.add('head', 'iron', local(kit.box(0.12, 0.05, 0.05, bevel=0.01), c + n * 0.03 + Vector((0, 0.15, 0)), n))


def build(stand):
    for step in (shell, seams, flank_arcs, face, bay, fittings):
        step(stand)
