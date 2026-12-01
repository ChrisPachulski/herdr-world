# The Ebon Hawk's after body in Blender: the half-disc lens round astern, the forward body between
# the pods carrying the disc's section forward, the rim band with its machinery trench, the whole
# belly with its service wells, keel and shoulder fairings and landing-jet ports, the two service
# channels across the top, the ramp's slot through the forward body and the well ahead of it.
# Node 'body' only. Frame: the contract's (+z the nose, +y up, deck y 0, +x port); measures.py
# holds every point (DISC_*, RIM_*, BELLY*, BODY_*, SLOT, WELL, JETS, CHANNELS).
#
# For the page:
# - top: every upward face of the disc and the body, one smooth sheet (crown 4.37 at (0, -1.5),
#   falling to 3.15 at r 10.2), free for the planform painting (stripes, arc band r 6.65..8.17);
#   hairline seams lie on it as rings at r 1.6, 3.0, 4.55, 5.7, 6.65, 8.17, 9.17 and radial joints.
# - belly: every downward face, flat at y 1.2 out to r 6.0 and across the body, then a straight
#   chamfer to the rim's bottom (10.2, 2.15): flight.js bellyAt() reads these heights.
# - the slot: x -5.8..-4.2, z 0.35..2.8, open from the belly to its roof at y 3.9 and forward
#   through the body's front face; nothing inside it, the ramp hangs on M.HINGE, lamps at
#   M.SLOT_LAMPS.
# - the jet ports: a steel lip 0.26 across round a dark bore at every M.JETS point.
# - the body's front face at z 2.8 (|x| <= 6.1, y 1.2..top) is a plain closed wall for the bow.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M


DEG = math.pi / 180
COLS = 64                                                                  # steps round the half circle
RT = M.DISC_R                                                              # the rim's radius
LIP_TOP = M.RIM_Y[1] - M.RIM_LIP                                           # the upper lip's underside, 3.01
LIP_LOW = M.RIM_Y[0] + M.RIM_LIP                                           # the lower lip's top, 2.29
BAND = RT - 0.18                                                           # the band face behind the lips
BACK = RT - M.RIM_DEEP                                                     # the trench's back wall, 9.69
CH_HALF = 0.15 / RT                                                        # a channel's half width at the rim, radians
CH_DEPTH = 0.08                                                            # how deep a channel is cut
CH_R0 = 3.65                                                               # where a channel starts
CH_BEARINGS = [120.9 * DEG, 239.1 * DEG]                                   # from the nose toward port
TOP_RS = [0.0, 3.55, 3.65, 6.1, 6.65, 8.17, 9.72, 10.16]
BELLY_RS = [0.0, 6.0, 6.1, 10.16]
SEAM_RINGS = [1.6, 3.0, 4.55, 5.7, 6.65, 8.17, 9.17]


def top_y(r):
    """The top's height at radius r: a smooth curve through M.DISC_TOP_PROFILE."""
    pts = M.DISC_TOP_PROFILE
    if r <= 0:
        return pts[0][1]
    for (r0, y0), (r1, y1) in zip(pts, pts[1:]):
        if r <= r1:
            t = (r - r0) / (r1 - r0)
            i = pts.index((r0, y0))
            s0 = (y1 - pts[i - 1][1]) / (r1 - pts[i - 1][0]) if i > 0 else (y1 - y0) / (r1 - r0) * 0.3
            s1 = (pts[i + 2][1] - y0) / (pts[i + 2][0] - r0) if i + 2 < len(pts) else (y1 - y0) / (r1 - r0)
            h = r1 - r0
            return (2 * t ** 3 - 3 * t ** 2 + 1) * y0 + (t ** 3 - 2 * t ** 2 + t) * h * s0 + (-2 * t ** 3 + 3 * t ** 2) * y1 + (t ** 3 - t ** 2) * h * s1
    return pts[-1][1]


def belly_y(r):
    """The belly's height at radius r: flat to M.BELLY_R, then straight up to the rim's bottom."""
    return M.BELLY if r <= M.BELLY_R else M.BELLY + (min(r, RT) - M.BELLY_R) / (RT - M.BELLY_R) * (M.RIM_Y[0] - M.BELLY)


def columns():
    """The bearings of the disc's vertex columns: COLS even steps from 90 to 270 degrees, and four
    more at each channel (its outer edges and its floor's edges)."""
    us = [math.pi / 2 + math.pi * j / COLS for j in range(COLS + 1)]
    for b in CH_BEARINGS:
        us += [b - CH_HALF, b - CH_HALF * 0.8, b + CH_HALF * 0.8, b + CH_HALF]
    us = sorted(us)
    out = [us[0]]
    for u in us[1:]:
        if u - out[-1] > 0.15 * DEG:
            out.append(u)
    return out


def channel(u, r):
    """How far the top is let down at bearing u and radius r by the service channels."""
    if r < CH_R0 - 0.01:
        return 0.0
    for b in CH_BEARINGS:
        d = abs(u - b)
        if d <= CH_HALF * 0.8 + 1e-6:
            return CH_DEPTH
        if d < CH_HALF:
            return CH_DEPTH * (CH_HALF - d) / (CH_HALF * 0.2)
    return 0.0


def P(u, r, y):
    return Vector((r * math.sin(u), y, M.DISC_Z + r * math.cos(u)))


def top_point(u, r):
    dip = channel(u, r) if r <= 10.16 else 0.0
    return P(u, r, top_y(r) - dip)


def surface_of(point, up):
    """A seamed() surface over point(u, v): off lifts it along the normal, up giving its side."""
    def surface(u, v, off):
        p = point(u, v)
        if off == 0.0:
            return p
        a = point(u + 1e-4, v) - point(u - 1e-4, v)
        b = point(u, v + 1e-4) - point(u, v - 1e-4)
        n = a.cross(b).normalized()
        if n.y * up < 0:
            n = -n
        return p + n * off
    return surface


class Faces:
    """Faces by paint on shared vertices, each turned to face the way it is told."""

    def __init__(self):
        self.verts = {}
        self.faces = []

    def face(self, pts, out, paint):
        pts = [Vector(p) for p in pts]
        clean = []
        for p in pts:
            if not clean or (p - clean[-1]).length > 1e-6:
                clean.append(p)
        if len(clean) > 2 and (clean[0] - clean[-1]).length < 1e-6:
            clean.pop()
        if len(clean) < 3:
            return
        n = Vector((0, 0, 0))
        for i in range(len(clean)):
            a, b = clean[i], clean[(i + 1) % len(clean)]
            n += Vector(((a.y - b.y) * (a.z + b.z), (a.z - b.z) * (a.x + b.x), (a.x - b.x) * (a.y + b.y)))
        if n.dot(Vector(out)) < 0:
            clean.reverse()
        self.faces.append((clean, paint))

    def meshes(self):
        out = {}
        keys = {}
        for pts, paint in self.faces:
            bm = out.setdefault(paint, bmesh.new())
            vs = keys.setdefault(paint, {})
            loop = []
            for p in pts:
                k = (round(p.x, 5), round(p.y, 5), round(p.z, 5))
                if k not in vs:
                    vs[k] = bm.verts.new(p)
                if vs[k] not in loop:
                    loop.append(vs[k])
            if len(loop) >= 3:
                try:
                    bm.faces.new(loop)
                except ValueError:
                    pass
        for bm in out.values():                                     # concave caps cut by ear clipping, never fanned
            bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4], ngon_method='EAR_CLIP')
            bm.normal_update()
        return out


def rim_section():
    """The rim's section outside r 10.16 from the top's edge down to the belly's: (r, y, paint of
    the band from the point before it)."""
    y0, y1 = M.RIM_Y
    t0, t1 = M.RIM_TRENCH
    return [
        (10.2, y1 - 0.03, 'pale'), (10.2, LIP_TOP + 0.025, 'pale'), (RT - 0.02, LIP_TOP, 'pale'),
        (BAND, t1, 'frame'), (BACK, t1, 'dark'), (BACK, t0, 'vent'),
        (BAND, t0, 'dark'), (RT - 0.02, LIP_LOW, 'frame'),
        (RT, LIP_LOW - 0.025, 'pale'), (RT, y0 + 0.03, 'pale'), (10.16, belly_y(10.16), 'pale'),
    ]


def lens(F, us):
    """The half-disc: the top, the rim band and the belly, swept round the half circle, and its
    straight edge closed outside the body (under the pods)."""
    rim = rim_section()
    for a, b in zip(us, us[1:]):
        mid = (a + b) / 2
        up = (0, 1, 0)
        for r0, r1 in zip(TOP_RS, TOP_RS[1:]):
            F.face([top_point(a, r0), top_point(b, r0), top_point(b, r1), top_point(a, r1)], up, 'top')
        last = top_point(a, 10.16), top_point(b, 10.16)
        last_r, last_y = 10.16, top_y(10.16)
        for r, y, paint in rim:
            dip = 0.06 if (r == 10.2 and y > 3.1 and channel(a, 10.0) + channel(b, 10.0) > 0) else 0.0
            pa, pb = P(a, r, y - (dip if channel(a, 10.0) else 0)), P(b, r, y - (dip if channel(b, 10.0) else 0))
            pr, py = (last_r, last_y)
            hint = (P(mid, 1.0, 0) - P(mid, 0.0, 0)) * (-(y - py)) + Vector((0, 1, 0)) * (r - pr)
            F.face([last[0], last[1], pb, pa], hint, paint)
            last_r, last_y = r, y
            last = pa, pb
        down = (0, -1, 0)
        for r0, r1 in zip(BELLY_RS, BELLY_RS[1:]):
            F.face([P(a, r0, belly_y(r0)), P(b, r0, belly_y(r0)), P(b, r1, belly_y(r1)), P(a, r1, belly_y(r1))], down, 'belly')
    for u, side in ((us[0], 1), (us[-1], -1)):                      # the straight edge outside |x| 6.1
        loop = [P(u, r, top_y(r)) for r in TOP_RS if r >= 6.1] + [P(u, r, y) for r, y, _ in rim]
        loop += [P(u, r, belly_y(r)) for r in reversed(BELLY_RS) if r >= 6.1]
        F.face(loop, (0, 0, 1), 'pale')


def body(F):
    """The forward body: the disc's section carried forward to the front face, the slot cut up
    through it from the belly and out through the front face."""
    z0, z1 = M.BODY_Z
    sx, sh = M.SLOT['x'], M.SLOT['half']
    sz0, roof = M.SLOT['z'][0], M.SLOT['roof']
    xs_top = sorted({s * r for r in TOP_RS if r <= M.BODY_HALF for s in (1, -1)})
    for a, b in zip(xs_top, xs_top[1:]):
        F.face([(a, top_y(abs(a)), z0), (b, top_y(abs(b)), z0), (b, top_y(abs(b)), z1), (a, top_y(abs(a)), z1)], (0, 1, 0), 'top')
    xs_bel = sorted({s * r for r in BELLY_RS if r <= M.BODY_HALF for s in (1, -1)} | {sx - sh, sx + sh})
    for a, b in zip(xs_bel, xs_bel[1:]):
        hole = sx - sh <= a < sx + sh
        for c, d in ((z0, sz0), (sz0, z1)):
            if hole and c >= sz0:
                continue
            F.face([(a, belly_y(abs(a)), c), (b, belly_y(abs(b)), c), (b, belly_y(abs(b)), d), (a, belly_y(abs(a)), d)], (0, -1, 0), 'belly')
    for s in (1, -1):                                               # the sides, under the pods
        x = s * M.BODY_HALF
        F.face([(x, belly_y(6.1), z0), (x, belly_y(6.1), sz0), (x, belly_y(6.1), z1), (x, top_y(6.1), z1), (x, top_y(6.1), z0)], (s, 0, 0), 'pale')
    def top_at(x):
        return top_y(abs(x))
    xl, xr = sx - sh, sx + sh
    lo = belly_y(6.1)
    left = [(-6.1, lo), (-M.BELLY_R, M.BELLY), (xl, M.BELLY), (xl, top_at(xl))] + [(x, top_at(x)) for x in reversed(xs_top) if x < xl]
    F.face([(x, y, z1) for x, y in left], (0, 0, 1), 'pale')
    F.face([(xl, roof, z1), (xr, roof, z1), (xr, top_at(xr), z1)] + [(x, top_at(x), z1) for x in reversed(xs_top) if xl < x < xr] + [(xl, top_at(xl), z1)], (0, 0, 1), 'pale')
    right = [(xr, M.BELLY), (M.BELLY_R, M.BELLY), (6.1, lo), (6.1, top_at(6.1))] + [(x, top_at(x)) for x in reversed(xs_top) if xr < x < 6.1] + [(xr, top_at(xr))]
    F.face([(x, y, z1) for x, y in right], (0, 0, 1), 'pale')
    F.face([(xr, roof, z1), (xr, top_at(xr), z1), (xr, M.BELLY, z1)], (0, 0, 1), 'pale')
    F.face([(xl, M.BELLY, z1), (xl, top_at(xl), z1), (xl, roof, z1)], (0, 0, 1), 'pale')
    F.face([(xl, M.BELLY, sz0), (xl, M.BELLY, z1), (xl, roof, z1), (xl, roof, sz0)], (1, 0, 0), 'dark')   # the slot's walls, inside out of the solid
    F.face([(xr, M.BELLY, sz0), (xr, M.BELLY, z1), (xr, roof, z1), (xr, roof, sz0)], (-1, 0, 0), 'dark')
    F.face([(xl, M.BELLY, sz0), (xr, M.BELLY, sz0), (xr, roof, sz0), (xl, roof, sz0)], (0, 0, 1), 'dark')
    F.face([(xl, roof, sz0), (xr, roof, sz0), (xr, roof, z1), (xl, roof, z1)], (0, -1, 0), 'dark')


def prism(loop, normal, depth, sink=0.0):
    """A closed slab: a flat outline loop (points) pushed depth out along normal, sunk sink under."""
    n = Vector(normal).normalized()
    bm = bmesh.new()
    lo = [bm.verts.new(Vector(p) - n * sink) for p in loop]
    hi = [bm.verts.new(Vector(p) + n * depth) for p in loop]
    bm.faces.new(lo)
    bm.faces.new(hi)
    for i in range(len(loop)):
        j = (i + 1) % len(loop)
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def chamfered(cx, cy, w, h, c):
    """A rectangle w by h about (cx, cy) with its corners cut c: eight (a, b) points."""
    return [(cx - w / 2 + c, cy - h / 2), (cx + w / 2 - c, cy - h / 2), (cx + w / 2, cy - h / 2 + c), (cx + w / 2, cy + h / 2 - c),
            (cx + w / 2 - c, cy + h / 2), (cx - w / 2 + c, cy + h / 2), (cx - w / 2, cy + h / 2 - c), (cx - w / 2, cy - h / 2 + c)]


def frame_ring(outer, inner, y_top, y_bot):
    """A flat frame between two loops of (x, z), from y_top (sunk) down to y_bot (proud)."""
    bm = bmesh.new()
    o_t = [bm.verts.new((x, y_top, z)) for x, z in outer]
    o_b = [bm.verts.new((x, y_bot, z)) for x, z in outer]
    i_t = [bm.verts.new((x, y_top, z)) for x, z in inner]
    i_b = [bm.verts.new((x, y_bot - 0.0, z)) for x, z in inner]
    n = len(outer)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((o_t[i], o_t[j], o_b[j], o_b[i]))
        bm.faces.new((i_t[j], i_t[i], i_b[i], i_b[j]))
        bm.faces.new((o_b[i], o_b[j], i_b[j], i_b[i]))
        bm.faces.new((o_t[j], o_t[i], i_t[i], i_t[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def behind_nozzles(u):
    x, z = RT * math.sin(u), M.DISC_Z + RT * math.cos(u)
    return z < M.DISC_Z - 5 and 1.4 < abs(x) < 4.7


BAYS = [('L', 1), ('L', 1), ('C', 1), ('W', 2), ('L', 1), ('L', 1), ('L', 1), ('M', 1), ('C', 1), ('C', 1),
        ('L', 1), ('O', 1), ('L', 1), ('L', 1), ('C', 1), ('W', 2), ('L', 1), ('L', 1), ('M', 1), ('C', 1),
        ('L', 1), ('L', 1), ('L', 1), ('O', 1), ('C', 1), ('L', 1)]  # louvre, cover, wide service cover, manifold, open bay with valve


def rod(r, h, segments=8):
    """A plain capped rod along y, h long, centred on the origin."""
    bm = kit.lathe([(0, -h / 2), (r, -h / 2), (r, h / 2), (0, h / 2)], segments)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def hexhead(r=0.016, h=0.012):
    """A bolt's hex head standing h out of a face (local z out), sunk 4 mm."""
    bm = kit.lathe([(0, -0.004), (r, -0.004), (r, h), (0, h)], 6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return kit.turn(bm, 'x', 90)


def trench(stand):
    """The machinery in the rim's trench, a closed 'vent' back wall with shallow relief on it: framing
    ribs with head and foot flanges at the bay ends, bays of louvres, bolted covers, wide service
    covers, pipe manifolds and open bays with a valve block in an irregular run, and a pipe along the
    floor with its clamps."""
    t0, t1 = M.RIM_TRENCH
    ym = (t0 + t1) / 2
    h = t1 - t0
    step = math.pi / 32
    got = {'collar': [], 'frame': [], 'vent': [], 'dark': [], 'steel': [], 'bare': []}
    bounds, k = [2], 2
    for kind, span in BAYS:
        k += span
        bounds.append(k)
    k = 2
    for kind, span in BAYS:                                         # the bays
        ua, ub = math.pi / 2 + step * k, math.pi / 2 + step * (k + span)
        k += span
        um = (ua + ub) / 2
        if behind_nozzles(um):
            continue
        d = Vector((math.sin(um), 0, math.cos(um)))
        at = P(um, BACK, ym)
        w = 2 * BACK * math.sin(span * step / 2) - 0.13
        sag = BACK * (1 - math.cos(span * step / 2))
        if kind == 'L':
            n = 5
            for i in range(n):
                blade = kit.turn(kit.box(w, 0.012, h / n * 0.98, bevel=0.0), 'x', 50)
                got['dark'].append(shipkit.place(kit.move(blade, 0, -h / 2 + h / n * (i + 0.5), 0.05), at, d))
        elif kind in ('C', 'W'):
            hh = h - 0.08
            plate = kit.extrude(chamfered(0, 0, w - 0.02, hh, 0.05), 0.055 + sag, bevel=0.0, plane='xy')
            got['vent'].append(shipkit.place(kit.move(plate, 0, 0, (0.045 - sag) / 2), at, d))
            if kind == 'W':                                         # a fastener row round the wide cover's edge
                for a in (-0.42, -0.14, 0.14, 0.42):
                    for b in (-1, 1):
                        got['bare'].append(shipkit.place(kit.move(hexhead(), a * (w - 0.1), b * (hh / 2 - 0.045), 0.05), at, d))
                for a in (-1, 1):
                    got['bare'].append(shipkit.place(kit.move(hexhead(), a * (w / 2 - 0.06), 0, 0.05), at, d))
                for a in (-1, 1):                                   # two lifting handles
                    got['steel'].append(shipkit.place(kit.box(0.16, 0.025, 0.035, at=(a * w * 0.18, 0, 0.065), bevel=0.0), at, d))
        elif kind == 'M':
            for a in (-0.22, 0, 0.22):                              # three risers between two headers
                got['steel'].append(shipkit.place(kit.move(rod(0.035, h - 0.12), a * w, 0, 0.11), at, d))
            for b in (-1, 1):
                got['steel'].append(shipkit.place(kit.move(kit.turn(rod(0.045, w * 0.62), 'z', 90), 0, b * (h / 2 - 0.08), 0.11), at, d))
            got['dark'].append(shipkit.place(kit.box(w * 0.7, h * 0.5, 0.04, at=(0, 0, 0.0), bevel=0.0), at, d))
        else:
            got['collar'].append(shipkit.place(kit.box(0.34, 0.24, 0.16, at=(-0.08, -0.04, 0.07), bevel=0.0), at, d))
            got['steel'].append(shipkit.place(kit.move(kit.turn(rod(0.03, 0.12), 'x', 90), -0.08, -0.04, 0.2), at, d))
            wheel = kit.lathe([(0.065, -0.008), (0.085, -0.008), (0.085, 0.008), (0.065, 0.008)], 8, closed=True)
            bmesh.ops.recalc_face_normals(wheel, faces=wheel.faces)
            got['steel'].append(shipkit.place(kit.move(kit.turn(wheel, 'x', 90), -0.08, -0.04, 0.26), at, d))
            got['steel'].append(shipkit.place(kit.move(rod(0.03, 0.2), 0.2, 0.0, 0.08), at, d))
    for k in bounds:                                                # the ribs at the bays' ends
        u = math.pi / 2 + step * k
        if behind_nozzles(u) and behind_nozzles(u - step) and behind_nozzles(u + step):
            continue
        d = Vector((math.sin(u), 0, math.cos(u)))
        t = Vector((math.cos(u), 0, -math.sin(u)))
        c = P(u, 0, 0)
        loop = [c + d * (BACK - 0.02) + t * 0.045, c + d * (BACK + 0.16) + t * 0.025, c + d * (BACK + 0.16) - t * 0.025, c + d * (BACK - 0.02) - t * 0.045]
        got['collar'].append(prism([p + Vector((0, t0 - 0.01, 0)) for p in loop], (0, 1, 0), h + 0.02))
        for y, s in ((t0 - 0.01, 1), (t1 + 0.01, -1)):              # foot and head flanges on floor and ceiling
            fl = [c + d * (BACK - 0.02) + t * 0.08, c + d * (BACK + 0.2) + t * 0.06, c + d * (BACK + 0.2) - t * 0.06, c + d * (BACK - 0.02) - t * 0.08]
            got['frame'].append(prism([p + Vector((0, y, 0)) for p in fl], (0, s, 0), 0.045))
    for paint, parts in got.items():
        if parts:
            stand.add('body', paint, kit.join(*parts))
    for side in (1, -1):                                            # the pipe along the floor, both halves, in front of the ribs
        us = [math.pi / 2 + step * k for k in (range(2, 16) if side == 1 else range(17, 31))]
        us = [u for u in us if not behind_nozzles(u)]
        pts = [P(u, BACK + 0.25, t0 + 0.05) for u in us]
        run = shipkit.pipe_run(pts, 0.04, clamp_every=4.0, segments=6, steps=1)
        stand.add('body', {'pipe': 'steel', 'clamps': 'frame'}, run)
    seams = []
    for k in range(2, 31, 2):                                       # the lips' radial joints, one every second rib
        u = math.pi / 2 + step * k
        d = Vector((math.sin(u), 0, math.cos(u)))
        for y0, y1 in ((LIP_TOP + 0.02, M.RIM_Y[1] - 0.025), (M.RIM_Y[0] + 0.025, LIP_LOW - 0.02)):
            seams.append(shipkit.place(kit.box(0.009, y1 - y0, 0.005, at=(0, 0, 0.0005), bevel=0.0), P(u, RT, (y0 + y1) / 2), d))
    stand.add('body', 'line_pale', kit.join(*seams))


def belly_fittings(stand):
    """The belly's service wells, fairings and landing-jet ports."""
    frames, floors = [], []
    for x, z, hw, hl in [(-3.48, -3.34, 0.9, 1.12), (3.37, -3.82, 0.91, 1.26), (-1.22, -4.90, 0.71, 1.24), (1.11, -5.69, 0.67, 0.85), (0.61, -2.77, 1.07, 0.67)]:
        outer = chamfered(x, z, 2 * hw + 0.16, 2 * hl + 0.16, 0.14)
        inner = chamfered(x, z, 2 * hw, 2 * hl, 0.1)
        frames.append(frame_ring(outer, inner, M.BELLY + 0.03, M.BELLY - 0.04))
        floors.append(prism([(a, M.BELLY + 0.01, b) for a, b in chamfered(x, z, 2 * hw + 0.02, 2 * hl + 0.02, 0.1)], (0, -1, 0), 0.02))
    stand.add('body', 'steel', kit.join(*frames))
    stand.add('body', 'dark', kit.join(*floors))
    fair = []
    def fairing(x, za, zb, half, proud):
        sec = [(-half, 0.05), (half, 0.05), (half, -proud * 0.6), (half * 0.6, -proud), (-half * 0.6, -proud), (-half, -proud * 0.6)]
        bm = bmesh.new()
        rows = []
        for z, k in ((za, 0.4), (za + 0.6, 1.0), (zb - 0.6, 1.0), (zb, 0.4)):
            rows.append([bm.verts.new((x + a * k, M.BELLY + b * k, z)) for a, b in sec])
        for r0, r1 in zip(rows, rows[1:]):
            for i in range(len(sec)):
                j = (i + 1) % len(sec)
                bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
        bm.faces.new(rows[0])
        bm.faces.new(rows[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return bm
    fair.append(fairing(0.0, -4.2, 0.8, 0.35, 0.18))
    fair += [fairing(s * 4.1, -2.7, 0.3, 0.45, 0.25) for s in (1, -1)]
    stand.add('body', 'collar', kit.join(*fair))
    lips, bores = [], []
    for x, y, z in M.JETS:
        r = math.hypot(x, z - M.DISC_Z)
        u = math.atan2(x, z - M.DISC_Z)
        n = Vector((math.sin(u) * 0.95 / 4.2, -1, math.cos(u) * 0.95 / 4.2)).normalized() if r > M.BELLY_R else Vector((0, -1, 0))
        ring = kit.lathe([(0.09, -0.04), (0.13, -0.04), (0.11, 0.02)], 24, closed=True)
        bore = kit.lathe([(0, -0.03), (0.092, 0.006), (0, 0.006)], 24)
        for bm, out in ((ring, lips), (bore, bores)):
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            out.append(shipkit.place(kit.turn(bm, 'x', 90), (x, y, z), n))
    stand.add('body', 'steel', kit.join(*lips))
    stand.add('body', 'dark', kit.join(*bores))


def slot_and_well(stand):
    """The frame round the slot's mouth in the belly and the front face, and the well's guide walls
    and roof forward of the body."""
    sx, sh = M.SLOT['x'], M.SLOT['half']
    sz0, roof = M.SLOT['z'][0], M.SLOT['roof']
    z1 = M.BODY_FRONT
    xl, xr = sx - sh, sx + sh
    b = M.BELLY
    bars = [kit.box(0.08, 0.06, z1 - sz0 + 0.08, at=(xl - 0.04, b - 0.01, (sz0 + z1) / 2 - 0.04), bevel=0.01),
            kit.box(0.08, 0.06, z1 - sz0 + 0.08, at=(xr + 0.04, b - 0.01, (sz0 + z1) / 2 - 0.04), bevel=0.01),
            kit.box(2 * sh + 0.16, 0.06, 0.08, at=(sx, b - 0.01, sz0 - 0.04), bevel=0.01),
            kit.box(2 * sh + 0.16, 0.08, 0.06, at=(sx, roof + 0.04, z1 + 0.01), bevel=0.01),
            kit.box(0.08, roof - b + 0.08, 0.06, at=(xl - 0.04, (roof + b) / 2, z1 + 0.01), bevel=0.01),
            kit.box(0.08, roof - b + 0.08, 0.06, at=(xr + 0.04, (roof + b) / 2, z1 + 0.01), bevel=0.01)]
    stand.add('body', 'frame', kit.join(*bars))
    w = M.WELL
    wz0, wz1 = w['z']
    wy0, wy1 = w['y']
    walls = [kit.box(0.06, wy1 - wy0, wz1 - wz0 + 0.03, at=(w['x'] + s * w['half'], (wy0 + wy1) / 2, (wz0 + wz1) / 2 - 0.015), bevel=0.0) for s in (1, -1)]
    walls.append(kit.box(2 * w['half'] + 0.06, 0.36, wz1 - wz0 + 0.03, at=(w['x'], 3.74, (wz0 + wz1) / 2 - 0.015), bevel=0.0))
    stand.add('body', 'dark', kit.join(*walls))
    rails = [kit.box(0.05, 0.05, wz1 - wz0, at=(w['x'] + s * (w['half'] + 0.04), wy0 + 0.03, (wz0 + wz1) / 2), bevel=0.0) for s in (1, -1)]
    stand.add('body', 'steel', kit.join(*rails))
    stand.add('body', 'frame', kit.box(2 * w['half'] - 0.1, 0.03, wz1 - wz0 - 0.06, at=(w['x'], 3.555, (wz0 + wz1) / 2), bevel=0.0))


def seams(stand, us):
    """Hairline seams: rings and radial joints on the disc's top and belly, panels on the body."""
    tsurf = surface_of(lambda u, v: top_point(u, v), 1)
    bsurf = surface_of(lambda u, v: P(u, v, belly_y(v)), -1)
    u0, u1 = us[0], us[-1]
    for surf, rings, lines, seam, rs, rivet in ((tsurf, SEAM_RINGS, TOP_RS, 'line_pale', 'top', None), (bsurf, [4.55, 6.0, 8.17], BELLY_RS, 'line_grey', 'belly', None)):
        got = []
        for r in rings:
            line = us if r > 8 else us[::2] + ([us[-1]] if len(us) % 2 == 0 else [])
            got.append(shipkit._strip(surf, line, r, True, 0.0035, 0.0025))
        stand.add('body', seam, kit.join(*got))
        bands = list(zip(rings, rings[1:] + [10.1]))
        for i, (ra, rb) in enumerate(bands):
            s = shipkit.seamed(surf, u0, u1, ra + 0.004, rb - 0.004, grid=(us, lines), panel_size=(max(1.3, 0.22 * (ra + rb)), 99.0), seed=11 + i, tones=0.08 if rs == 'top' else 0.0)
            stand.add('body', {'seams': seam, 'tones': 'tone_pale', 'rivets': 'bare'}, s)
    xs = sorted({s * r for r in TOP_RS if r <= M.BODY_HALF for s in (1, -1)})
    bsurf2 = surface_of(lambda x, z: Vector((x, top_y(abs(x)), z)), 1)
    s = shipkit.seamed(bsurf2, -6.05, 6.05, M.BODY_Z[0] + 0.004, M.BODY_Z[1] - 0.05, grid=(xs, [M.BODY_Z[0], M.BODY_Z[1]]), panel_size=(1.5, 1.4), seed=5, tones=0.08)
    stand.add('body', {'seams': 'line_pale', 'tones': 'tone_pale', 'rivets': 'bare'}, s)
    flat = surface_of(lambda x, z: Vector((x, M.BELLY, z)), -1)
    for xa, za, zb in ((-6.0, M.BODY_Z[0] + 0.004, M.SLOT['z'][0] - 0.1), (M.SLOT['x'] + M.SLOT['half'] + 0.1, M.SLOT['z'][0] - 0.1, M.BODY_Z[1] - 0.05)):
        s = shipkit.seamed(flat, xa, 6.0, za, zb, panel_size=(1.5, 1.3), seed=9)
        stand.add('body', {'seams': 'line_grey', 'tones': 'tone_pale', 'rivets': 'bare'}, s)


def build(stand):
    us = columns()
    F = Faces()
    lens(F, us)
    body(F)
    for paint, bm in F.meshes().items():
        stand.add('body', paint, bm, smooth=20)
    trench(stand)
    belly_fittings(stand)
    slot_and_well(stand)
    seams(stand, us)
