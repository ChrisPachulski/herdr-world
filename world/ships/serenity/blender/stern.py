# Serenity's stern for her Blender hull: the round rear section from z -12.45 to -4.5 on node
# 'body' (the drum, its five collars, the window rows, the ribbed cage with its louvers, the ring
# of rim panels between the two spill collars, the hub and its five nozzles, the fairings, a
# hatch, two grilles and a pipe run) and the stern skid on node 'skid' (two curved sled runners
# shod in silver, three socketed struts each and the cross plate at their aft tips). Frame: the
# contract's, through measures.py: metres, +z the nose, +y up, the deck at y 0, +x port; angle a
# round the tail from the port side's middle (0) to the top (M.MID); every point is on
# M.tail_point(a, z, out).
#
# For the page:
#   - paints 'rim' (the 18 pale panels, z -9.35 to -8.85), 'louver' (the cage's slats) and
#     'spill' (the collars at z -9.62 and -8.58) are used for exactly those pieces: the burn lights them.
#   - nothing stands more than 0.3 proud of the skin near the bloom ring (z -9.1, out 0.37): the
#     rim panels stand 0.089, sunk 3 cm in an iron channel whose lips stand 0.119; the spill
#     collars 0.15; nothing lies aft of z -12.45.
#   - the drive's core glow sits at (0, 3.85, -12.44): the hub's rear face is a dark plate at
#     z -12.32 with five silver nozzle lips standing to z -12.45 round it.
#   - the stern windows: 8 a side at a 0.18 to 0.30, z -7.76 + i * 0.285, glass 1 cm proud of an
#     iron frame strip; no livery face is left on the stern.
#   - the skid's every piece is on node 'skid' (pivot M.SKID_PIVOT); its lowest underside is y 0.10.
import math

import bmesh
from mathutils import Vector

import kit
import measures as M

TAU = math.tau
SEG = 56                                                    # sides of every ring round the tail
CY = M.DRIVE_Y


def P(a, z, out=0.0):
    return Vector(M.tail_point(a, z, out))


def _close(bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def collar_scale(a):
    """Keep the collar full height above the waist and taper it under the belly."""
    return 1 + 0.65 * min(0.0, math.sin(a))


def hoop(profile, segs=SEG, belly=True):
    """A ring round the tail: profile is a list of (z, out) points from one foot sunk in the skin
    over the top to the other; the ring's underside lies under the skin, where nothing sees it, so
    it is left open. out shrinks under the belly as today's collars do (times 1 + 0.65 * min(0,
    sin a)) where it is proud."""
    bm = bmesh.new()
    rings = []
    for z, out in profile:
        ring = []
        for j in range(segs):
            a = TAU * j / segs
            k = collar_scale(a) if belly and out > 0 else 1.0
            ring.append(bm.verts.new(P(a, z, out * k)))
        rings.append(ring)
    faces = []                                              # one winding over the whole profile: walls facing into a channel stay right
    for r0, r1 in zip(rings, rings[1:]):
        faces.append([bm.faces.new((r0[j], r0[(j + 1) % segs], r1[(j + 1) % segs], r1[j])) for j in range(segs)])
    top = max(range(len(faces)), key=lambda b: profile[b][1] + profile[b + 1][1])
    f = faces[top][segs // 4]
    f.normal_update()
    if f.normal.dot(f.calc_center_median() - P(TAU * (segs // 4 + 0.5) / segs, f.calc_center_median().z, -0.5)) < 0:
        for band in faces:
            for g in band:
                g.normal_flip()
    return bm


def loft(stations, segs=SEG):
    """The tail's own skin: rings at (z, out), fore first, capped flat at both ends."""
    bm = bmesh.new()
    rings = [[bm.verts.new(P(TAU * j / segs, z, out)) for j in range(segs)] for z, out in stations]
    for r0, r1 in zip(rings, rings[1:]):
        for j in range(segs):
            k = (j + 1) % segs
            bm.faces.new((r0[j], r0[k], r1[k], r1[j]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1])
    return _close(bm)


def patch(a0, a1, z0, z1, top, bot, nu=1, nv=1, bev=0.0, bevz=0.0):
    """A closed block lying on the tail between angles a0..a1 and z0..z1, its top out top(fu, fv)
    and its bottom out bot(fu, fv) (fractions across and along); bev (radians) and bevz (metres)
    draw the top in from the bottom's edges, so the sides lean like a chamfer."""
    bm = bmesh.new()
    ta0, ta1, tz0, tz1 = a0 + bev, a1 - bev, z0 + bevz, z1 - bevz
    T = [[bm.verts.new(P(ta0 + (ta1 - ta0) * i / nu, tz0 + (tz1 - tz0) * j / nv, top(i / nu, j / nv))) for j in range(nv + 1)] for i in range(nu + 1)]
    B = [[bm.verts.new(P(a0 + (a1 - a0) * i / nu, z0 + (z1 - z0) * j / nv, bot(i / nu, j / nv))) for j in range(nv + 1)] for i in range(nu + 1)]
    for i in range(nu):
        for j in range(nv):
            bm.faces.new((T[i][j], T[i + 1][j], T[i + 1][j + 1], T[i][j + 1]))
            bm.faces.new((B[i][j], B[i][j + 1], B[i + 1][j + 1], B[i + 1][j]))
    for i in range(nu):
        bm.faces.new((T[i][0], B[i][0], B[i + 1][0], T[i + 1][0]))
        bm.faces.new((T[i][nv], T[i + 1][nv], B[i + 1][nv], B[i][nv]))
    for j in range(nv):
        bm.faces.new((T[0][j], T[0][j + 1], B[0][j + 1], B[0][j]))
        bm.faces.new((T[nu][j], B[nu][j], B[nu][j + 1], T[nu][j + 1]))
    return _close(bm)


def flat(v):
    return lambda fu, fv: v


def lathe_z(profile, segs, cx, cy):
    """A solid turned round an axis along z through (cx, cy): profile (r, z) points, closed;
    a point of r 0 is a pole."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r < 1e-6:
            rings.append([bm.verts.new((cx, cy, z))])
        else:
            rings.append([bm.verts.new((cx + r * math.cos(TAU * j / segs), cy + r * math.sin(TAU * j / segs), z)) for j in range(segs)])
    for r0, r1 in zip(rings, rings[1:] + rings[:1]):
        if len(r0) == 1 and len(r1) == 1:
            continue
        if len(r0) == 1:
            for j in range(segs):
                bm.faces.new((r0[0], r1[j], r1[(j + 1) % segs]))
        elif len(r1) == 1:
            for j in range(segs):
                bm.faces.new((r0[j], r0[(j + 1) % segs], r1[0]))
        else:
            for j in range(segs):
                k = (j + 1) % segs
                bm.faces.new((r0[j], r0[k], r1[k], r1[j]))
    return _close(bm)


# ---- The drum and the cage's sunk skin: one loft ----------------------------------------------
def skin(stand):
    stations = [(-3.6, 0.0), (-5.6, 0.0), (-6.15, 0.0), (-6.85, 0.0),
                (-7.56, 0.0), (-8.05, 0.0), (-8.55, 0.0)]
    stand.add('body', 'hull', loft(stations))
    cage = [(-8.45, -0.08), (-10.3, -0.08), (-10.9, -0.08), (-11.4, -0.08), (-11.82, -0.08), (-12.2, -0.04)]
    stand.add('body', 'duct', loft(cage))
    surface = M.skin(M.tail_point)
    us = [TAU * j / SEG for j in range(SEG)]
    zs = sorted(z for z, _ in stations)
    import shipkit
    seams = shipkit.seamed(surface, 0.0, TAU, -8.45, -5.62, grid=(us, zs), panel_size=(1.3, 1.2), width=M.SEAM_WIDTH,
                           height=0.0025, seed=11, tones=0.04, rivets=lambda p: 1.6 < p.y < 3.2 and p.z > -5.75, pitch=0.4)
    stand.add('body', {'seams': 'seam', 'tones': 'plate', 'rivets': 'iron'}, seams)


# ---- The collars -------------------------------------------------------------------------------
def collars(stand):
    for z, rise, width, paint in M.COLLARS:
        h = width / 2
        if rise > 0.4:                                      # the big ring: a stepped base hoop and segmented blocks on it
            big_ring(z, rise, h, paint, stand)
            continue
        if z < -8.7:                                        # the aft collar lies buried between the rim channel and the spill collar
            continue
        else:
            c = min(0.06, h * 0.4)
            if paint == 'dark':                             # the waist: a flat-topped band, half under the body's skin
                stand.add('body', paint, hoop([(z - h, -0.14), (z - h + c * 0.3, rise), (z + h - c * 0.3, rise), (z + h, -0.14)], segs=48))
                continue
            else:                                           # the narrow hoops: a rounded bead
                prof = [(z - h, -0.03), (z, rise), (z + h, -0.03)]
        stand.add('body', paint, hoop(prof))
    for z, rise, width in M.SPILL:
        h = width / 2
        stand.add('body', 'spill', hoop([(z - h, -0.03), (z, rise), (z + h, -0.03)], segs=48))


def big_ring(z, rise, h, paint, stand):
    """The heavy ring that parts body from stern: a continuous iron base hoop stepped down on its
    aft face, and 18 machined blocks on it with 3 cm gaps, each with a flat land and chamfered
    shoulders."""
    base = 0.30
    stand.add('body', 'iron', hoop([(z - h - 0.10, -0.03), (z - h - 0.10, base * 0.55), (z - h + 0.02, base * 0.55),
                                     (z - h + 0.02, base), (z + h, base)], segs=SEG))
    n, gap, c = 18, 0.03, 0.07
    blocks = []
    for i in range(n):
        a0 = TAU * i / n
        a1 = TAU * (i + 1) / n
        # Seat the plate 4 cm into the local hoop and leave at least 8 cm proud.
        # Using the full base here left the lower plates floating below the hoop.
        k = collar_scale((a0 + a1) / 2)
        support = base * k
        r = P(a0, z, 0.0)
        dg = gap / max(1.0, Vector((r.x, r.y - CY)).length)
        blocks.append(patch(a0 + dg / 2, a1 - dg / 2, z - h + 0.10, z + h - 0.02, flat(max(rise * k, support + 0.08)), flat(support - 0.04),
                            nu=2, nv=1, bev=0.012, bevz=c))
    stand.add('body', paint, kit.join(*blocks))


# ---- The cage: eight ribs of two rails each, slatted louvers between them -----------------------
def cage(stand):
    z0, z1 = M.CAGE['z'][0] + 0.02, -9.45                   # aft of the spill collar the rails run to the hub
    rails, slats = [], []
    for i in range(M.CAGE['ribs']):
        mid = TAU * (i + 0.5) / M.CAGE['ribs']
        for s in (-1, 1):
            lo, hi = sorted((mid + s * 0.24, mid + s * 0.33))
            rails.append(patch(lo, hi, z0, z1, flat(0.13), flat(-0.11), nu=1, nv=2, bev=0.025))
        for zs in M.CAGE['slats']:
            if zs > -9.6 or zs < -11.6:                     # under the spill collar, or crowded at the hub: not built
                continue
            slats.append(patch(mid - 0.2, mid + 0.2, zs - 0.08, zs + 0.08,   # a pale leaf tilted in each slot, open round it
                               lambda fu, fv: -0.03 + 0.05 * fv, lambda fu, fv: -0.075 + 0.05 * fv))
    stand.add('body', 'plate', kit.join(*rails))
    stand.add('body', 'louver', kit.join(*slats))


# ---- The ring of rim panels ----------------------------------------------------------------------
def rim(stand):
    n = M.RIM_LAMPS['count']
    z0, z1 = M.RIM_LAMPS['z']
    out = M.RIM_LAMPS['out']
    step = TAU / n
    panels, bars = [], []
    for i in range(n):
        a = step * i
        panels.append(patch(a + 0.02, a + step - 0.02, z0 + 0.03, z1 - 0.03, flat(out - 0.03), flat(0.04)))
    stand.add('body', 'rim', kit.join(*panels))
    stand.add('body', 'iron', hoop([(z0 - 0.05, -0.03), (z0 - 0.03, out), (z0 + 0.03, 0.06), (z1 - 0.03, 0.06),
                                     (z1 + 0.03, out), (z1 + 0.05, -0.03)], segs=36, belly=False))


# ---- The hub: a stepped boss, a dark rear plate and five nozzle lips ------------------------------
def hub(stand):
    zb, ze = M.HUB['z'][1], M.HUB['z'][0]
    r = M.HUB['r']
    boss = lathe_z([(0.0, zb + 0.15), (r, zb + 0.15), (r, zb - 0.06), (r - 0.1, zb - 0.09),
                    (r - 0.1, -12.30), (0.0, -12.30)], 24, 0.0, CY)
    stand.add('body', 'iron', boss)
    stand.add('body', 'dark', lathe_z([(0.0, -12.29), (0.58, -12.29), (0.56, -12.33), (0.0, -12.33)], 24, 0.0, CY))
    lips = []
    for x, y, nr in M.HUB['nozzles']:
        w = 0.035
        lips.append(lathe_z([(nr, -12.31), (nr + w, -12.31), (nr + w, ze), (nr, ze)], 12, x, CY + y))
    stand.add('body', 'silver', kit.join(*lips))


# ---- The window rows, the fairings and the small fittings at eye height ----------------------------
def fittings(stand):
    W = M.STERN_WINDOWS
    a0, a1 = W['a']
    zs = [W['z0'] + i * W['pitch'] for i in range(W['count'])]
    for side in (1, -1):
        def A(a):
            return a if side > 0 else math.pi - a
        lo, hi = sorted((A(a0 - 0.03), A(a1 + 0.03)))
        stand.add('body', 'hull', patch(lo, hi, zs[0] - 0.2, zs[-1] + 0.2, flat(0.025), flat(-0.03), nu=1, nv=1, bev=0.01, bevz=0.015))
        frames, panes = [], []                              # the strake carries a framed upright window at each station
        for z in zs:
            lo, hi = sorted((A(a0 - 0.02), A(a1 + 0.02)))
            frames.append(patch(lo, hi, z - 0.105, z + 0.105, flat(0.065), flat(0.0), bev=0.006, bevz=0.012))
            lo, hi = sorted((A(a0), A(a1)))
            panes.append(patch(lo, hi, z - 0.075, z + 0.075, flat(0.07), flat(0.03)))
        stand.add('body', 'silver', kit.join(*frames))
        stand.add('body', 'glass', kit.join(*panes))
        lo, hi = sorted((A(1.16), A(1.48)))                 # the fairing over each upper quarter
        stand.add('body', 'plate', patch(lo, hi, -10.57, -8.82, lambda fu, fv: 0.13 * math.sin(math.pi * (0.15 + 0.7 * fu)),
                                         flat(-0.1), nu=4, nv=3))
    hatch, grilles, pipes, clamps = [], [], [], []
    for side in (1, -1):                                    # a hatch and two grilles on each flank at eye height
        def A(a):
            return a if side > 0 else math.pi - a
        lo, hi = sorted((A(-0.33), A(-0.11)))
        hatch.append(patch(lo, hi, -6.95, -6.25, flat(0.025), flat(-0.03)))
        lo, hi = sorted((A(-0.31), A(-0.13)))
        hatch.append(patch(lo, hi, -6.92, -6.28, flat(0.04), flat(-0.03)))
        for z in (-7.55, -8.05):
            lo, hi = sorted((A(-0.12), A(0.0)))
            grilles.append(patch(lo, hi, z - 0.17, z + 0.17, flat(0.02), flat(-0.03)))
            for k in range(2):                              # two slats across each grille
                zz = z - 0.06 + k * 0.12
                lo, hi = sorted((A(-0.11), A(-0.01)))
                hatch.append(patch(lo, hi, zz - 0.04, zz + 0.04, lambda fu, fv: 0.025 + 0.03 * fv, lambda fu, fv: 0.012 + 0.03 * fv))
        pa = A(0.08)
        pts = [tuple(P(pa, z, 0.05)) for z in (-5.7, -6.6, -7.6, -8.4)]
        pipes.append(kit.tube(pts, 0.035, segments=8, steps=1))
        for z in (-6.1, -7.1, -8.0):
            lo, hi = sorted((A(0.06), A(0.10)))
            clamps.append(patch(lo, hi, z - 0.04, z + 0.04, flat(0.095), flat(-0.02)))
    stand.add('body', 'plate', kit.join(*hatch))
    stand.add('body', 'dark', kit.join(*grilles))
    stand.add('body', 'iron', kit.join(*pipes))
    stand.add('body', 'silver', kit.join(*clamps))


# ---- The skid ----------------------------------------------------------------------------------
def _spline(points, steps):
    pts = [Vector(p) for p in points]
    out = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for s in range(steps):
            t = s / steps
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t))
    out.append(pts[-1])
    return out


def sweep(path, section):
    """A closed solid: section (across, up) points swept along path, its up kept near +y."""
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(path):
        t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        up = (Vector((0, 1, 0)) - t * t.y).normalized()
        side = t.cross(up).normalized()
        rings.append([bm.verts.new(p + side * sx + up * sy) for sx, sy in section])
    n = len(section)
    for r0, r1 in zip(rings, rings[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((r0[j], r0[k], r1[k], r1[j]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1])
    return _close(bm)


def rod(p0, p1, r0, r1, segs):
    """A capped frustum from p0 (radius r0) to p1 (radius r1)."""
    p0, p1 = Vector(p0), Vector(p1)
    ax = (p1 - p0).normalized()
    side = ax.cross(Vector((0, 1, 0)) if abs(ax.y) < 0.9 else Vector((1, 0, 0))).normalized()
    up = ax.cross(side)
    bm = bmesh.new()
    rings = [[bm.verts.new(c + (side * math.cos(TAU * j / segs) + up * math.sin(TAU * j / segs)) * r) for j in range(segs)] for c, r in ((p0, r0), (p1, r1))]
    for j in range(segs):
        k = (j + 1) % segs
        bm.faces.new((rings[0][j], rings[0][k], rings[1][k], rings[1][j]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[1])
    return _close(bm)


def _crossing(p0, p1):
    """Where the segment p0 (outside) to p1 (inside) goes through the tail's skin."""
    def inside(p):
        a = math.atan2(p.y - CY, p.x)
        q = P(a, p.z, 0.0)
        return (Vector((p.x, p.y - CY)).length < Vector((q.x, q.y - CY)).length)
    lo, hi = 0.0, 1.0
    for _ in range(24):
        m = (lo + hi) / 2
        if inside(p0.lerp(p1, m)):
            hi = m
        else:
            lo = m
    return p0.lerp(p1, (lo + hi) / 2)


def skid(stand):
    w, d = M.SKID_RAIL
    wear = 0.012
    hw, hd, c = w / 2, d / 2, 0.06
    section = [(hw, -hd + c), (hw, hd - c), (hw - c, hd), (-hw + c, hd), (-hw, hd - c), (-hw, -hd + c), (-hw + c, -hd), (hw - c, -hd)]
    sole = [(0.11, -hd - wear), (0.11, -hd + 0.01), (-0.11, -hd + 0.01), (-0.11, -hd - wear)]
    rails, soles, struts, feet, sockets, pins = [], [], [], [], [], []
    for side in (1, -1):
        centre = [(side * x, y + hd + wear, z) for z, y, x in M.SKID_PATH]
        path = _spline(centre, 2)
        low = min(p.y for p in path) - hd - wear
        lift = max(0.0, 0.10 - low)
        path = [p + Vector((0, lift, 0)) for p in path]
        rails.append(sweep(path, section))
        soles.append(sweep(path[::2], sole))
        for k in M.SKID_STRUTS:
            z, y, x = M.SKID_PATH[k]
            foot = Vector((side * x, y + lift + d + wear, z))
            top = Vector((side * (x - 0.51), y + 1.43, z))
            ax = (top - foot).normalized()
            struts.append(rod(foot - ax * 0.03, top, 0.12, 0.12, 8))
            feet.append(rod(foot - ax * 0.02, foot + ax * 0.06, 0.2, 0.17, 6))
            hit = _crossing(foot, top)
            sockets.append(rod(hit - ax * 0.32, hit + ax * 0.1, 0.15, 0.24, 14))
            across = Vector((1, 0, 0))                      # the hinge pin through the socket's foot
            pins.append(rod(hit - ax * 0.22 - across * 0.19, hit - ax * 0.22 + across * 0.19, 0.04, 0.04, 4))
    tip = [Vector((s * M.SKID_PATH[-1][2], M.SKID_PATH[-1][1] + hd + wear, M.SKID_PATH[-1][0])) for s in (1, -1)]
    plate = kit.box(abs(tip[0].x - tip[1].x), 0.1, 0.3, at=(0, tip[0].y, tip[0].z + 0.06), bevel=0.02)
    stand.add('skid', 'iron', kit.join(*rails, plate))
    stand.add('skid', 'silver', kit.join(*soles))
    stand.add('skid', 'iron', kit.join(*struts))
    stand.add('skid', 'iron', kit.join(*feet, *sockets))
    stand.add('skid', 'silver', kit.join(*pins))


def build(stand):
    for step in (skin, collars, cage, rim, hub, fittings, skid):
        step(stand)
