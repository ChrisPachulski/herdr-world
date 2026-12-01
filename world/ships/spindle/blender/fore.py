# Spindle's fore part, modelled in Blender: the white fore spine and drooping nose cone with the lift's
# hole cut in its belly, the dark tile blanket under it, the separate black nose cap at its joint
# ring of fasteners, the probe with its stepped collar and bronze point, the canopy blister (fairing,
# one see-through sheet of glass, black frames of real section, a knuckled hinge and a latch) with
# the pilot's tub, seat and panel under it, the ring frames, eight ports in recessed surrounds, four
# service hatches, the umbilical plate and the whip antenna. Everything is on node 'body'.
#
# Frame: the contract's (world/ships/contract.md): metres, +z the nose, +y up, the deck at y 0, +x
# port. Every number comes from measures.py beside this file (import measures as M).
#
# For the page:
#   - 'skin' (white), 'belly' (dark tiles below y 4.1) and 'cap' (black, from z 11.4) are smooth,
#     continuous surfaces for the drawn canvas (hull.js skinFace), laid on by position along z
#     (12.5 aft to 3.05) and round by bearing. Relief sits only on drawn things: ports at bearing
#     +-M.PORT_BEARING, z M.PORT_ZS (surround 0.31 square, pane 0.24 recessed); hatches M.HATCHES
#     except the fifth (z 5.4 to 6.0), left to the canvas; the umbilical M.UMBILICAL; the cap's
#     joint ring at M.CAP_Z.
#   - Left clean for the drawn name and registry: both flanks from y 4.45 to 5.1, z 6.5 to 8.9
#     (M.NAME_BOX, M.REGISTRY_BOX, facing +-x), and the cap.
#   - 'glass' is the one open piece: a single outward sheet over z 7.1 to 9.75, drawn see-through.
#   - 'lit_port': the eight panes, facing out along the spine's radius at bearing +-1.258.
#   - Points: the probe's point (0, M.TIP_Y, M.PROBE_Z1); the lift's hole radius M.LIFT_CUT_R
#     about (0, M.LIFT_Z) through the belly only; the whip's tip M.WHIP[2]; the leg roots
#     (+-0.7, 4.0, 8.0) and braces (+-0.35, 3.75, 7.0) left plain (ring frame 8.0 open there).
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
CANOPY_A = math.pi / 2 + 0.08                               # the canopy's sections run this far round from the crown, into the spine


###############
# Helpers
###############

def solid(rings, closed_path=False):
    """A closed solid through rings of points (each a closed loop of the same count): quads between
    rings, flat caps at both ends unless the path closes on itself; normals made outward."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(rings[0])
    pairs = list(zip(vs, vs[1:])) + ([(vs[-1], vs[0])] if closed_path else [])
    for a, b in pairs:
        for k in range(n):
            bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    if not closed_path:
        bm.faces.new(vs[0])
        bm.faces.new(list(reversed(vs[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def sweep(path, normals, section, closed_path=False):
    """A bar of section [(s, h)] along path: s across (perpendicular to the path and the normal), h
    out along the normal."""
    rings = []
    count = len(path)
    for i, (p, nrm) in enumerate(zip(path, normals)):
        a = path[(i + 1) % count] if closed_path or i + 1 < count else p
        b = path[i - 1] if closed_path or i > 0 else p
        t = (Vector(a) - Vector(b)).normalized()
        n = Vector(nrm).normalized()
        side = t.cross(n).normalized()
        rings.append([Vector(p) + side * s + n * h for s, h in section])
    return solid(rings, closed_path)


def spine_normal(stations, u, z):
    s = shipkit.station_at(stations, z)
    return (shipkit.section_point(s, u, 1.0) - shipkit.section_point(s, u, 0.0)).normalized()


def on_skin(u, z, off=0.0):
    """A point on the fore spine or nose at bearing u and z, raised off, and its outward normal."""
    s = shipkit.station_at(M.STATIONS_NOSE, z)
    return shipkit.section_point(s, u, off), spine_normal(M.STATIONS_NOSE, u, z)


def rounded_square(w, r, k=3):
    """A square w across with corners of radius r, k + 1 points a corner, anticlockwise."""
    h = w / 2 - r
    out = []
    for cx, cy, a0 in ((h, h, 0.0), (-h, h, 90.0), (-h, -h, 180.0), (h, -h, 270.0)):
        for j in range(k + 1):
            a = math.radians(a0 + 90.0 * j / k)
            out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return out


def frame_ring(outer, inner, z0, z1):
    """A flat ring between two loops of the same count, from z0 to z1 in the local frame."""
    bm = bmesh.new()
    lo = [[bm.verts.new((x, y, z)) for x, y in loop] for loop, z in ((outer, z0), (outer, z1), (inner, z1), (inner, z0))]
    n = len(outer)
    for a, b in zip(lo, lo[1:] + lo[:1]):
        for k in range(n):
            bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def lathe_along_z(profile, at, segments):
    """kit.lathe's profile [(radius, z)] turned round a line parallel to z through at (x, y)."""
    bm = kit.lathe([(r, z) for r, z in profile], segments=segments)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    kit.turn(bm, 'x', 90)                                   # y onto z
    kit.move(bm, at[0], at[1], 0.0)
    return bm


def knuckle(r, length, at, segments):
    """A hinge knuckle: a short barrel along z centred on at."""
    z0, z1 = at[2] - length / 2, at[2] + length / 2
    profile = [(0.0, z0), (r, z0), (r, z1), (0.0, z1)]
    return lathe_along_z(profile, (at[0], at[1]), segments)


def head(r, h, at, normal):
    """A flush fastener: a hexagonal head h proud of the surface at at, its top only, facing out
    (as shipkit's seamed() rivets are). 4 triangles."""
    x, y, n = shipkit.frame(normal, up=(0, 0, 1))
    c = Vector(at) + n * h
    bm = bmesh.new()
    bm.faces.new([bm.verts.new(c + (x * math.cos(a) + y * math.sin(a)) * r) for a in (TAU * k / 6 for k in range(6))])
    bmesh.ops.triangulate(bm, faces=bm.faces)
    return bm


###############
# The canopy's surface
###############

def canopy_point(a, z, off=0.0):
    """A point on the blister at angle a from its crown (toward +x) and z, raised off along its
    normal: x = HALF sin a, y = CY + rise(z) cos a."""
    rise = M.canopy_rise(z)
    p = Vector((M.CANOPY_HALF * math.sin(a), M.CANOPY_CY + rise * math.cos(a), z))
    return p + canopy_normal(p) * off


def canopy_normal(p):
    z = p.z
    rise = M.canopy_rise(z)
    d = (M.canopy_rise(min(z + 1e-3, M.CANOPY_Z1)) - M.canopy_rise(max(z - 1e-3, M.CANOPY_Z0))) / 2e-3
    dy = p.y - M.CANOPY_CY
    return Vector((p.x / M.CANOPY_HALF ** 2, dy / rise ** 2, -dy * dy / rise ** 3 * d)).normalized()


def canopy_arc(z, n=32, a=CANOPY_A):
    return [-a + 2 * a * i / n for i in range(n + 1)]


###############
# The parts
###############

def skin(stand):
    body = shipkit.fuselage(M.STATIONS_SKIN, segments=M.SEGMENTS, ring=3.4)   # the round spine is straight: rings where the nose bends
    cutters = [kit.cylinder(M.LIFT_CUT_R, 1.0, at=(0, 3.9, M.LIFT_Z), axis='y', segments=32, bevel=0.0)]
    for side in (1, -1):
        for z in M.PORT_ZS:
            at, n = on_skin(side * M.PORT_BEARING, z)
            cutters.append(shipkit.place(kit.box(M.PORT_SIZE, M.PORT_SIZE, 0.05, at=(0, 0, -0.005), bevel=0.0), at, n, up=(0, 0, 1)))
    body = kit.carve(body, kit.join(*cutters))
    stand.add('body', 'skin', body)


def belly(stand):
    surf = shipkit.on_fuselage(M.STATIONS_NOSE)
    u0, u1 = M.BELLY_BEARING, TAU - M.BELLY_BEARING
    for z0, z1, nv in ((M.FORE_Z0, M.FORE_Z1, 2), (M.FORE_Z1, M.CAP_Z - 0.015, 4)):
        tiles = kit.shell(surf, u0, u1, z0, z1, depth=0.008, sink=0.004, chamfer=0.002, nu=8, nv=nv)
        if z0 < M.LIFT_Z < z1:
            tiles = kit.carve(tiles, kit.cylinder(M.LIFT_CUT_R, 1.0, at=(0, 3.9, M.LIFT_Z), axis='y', segments=32, bevel=0.0))
        stand.add('body', 'belly', tiles)


def cap(stand):
    stand.add('body', 'cap', shipkit.fuselage(M.STATIONS_CAP, segments=40, ring=0.3))
    ring = []
    for z in (M.CAP_Z - 0.015, M.CAP_Z + 0.015):
        r, cy = M.spine_at(z)
        ring.append({'z': z, 'rx': r + 0.004, 'ry': r + 0.004, 'cy': cy})
    stand.add('body', 'metal', shipkit.fuselage(ring, segments=40, ring=0.05))
    heads = []
    for k in range(24):
        u = TAU * (k + 0.5) / 24
        at, n = on_skin(u, M.CAP_Z, 0.004)
        heads.append(head(0.0065, 0.0025, at, n))
    stand.add('body', 'metal', kit.join(*heads))


def probe(stand):
    at = (0.0, M.TIP_Y)
    z0, z1, _ = M.PROBE_COLLAR
    collar = [(0.0, z0 - 0.06), (0.096, z0 - 0.06), (0.096, 12.575), (0.074, 12.59), (0.074, z1), (0.0, z1)]
    stand.add('body', 'metal', lathe_along_z(collar, at, 32))
    # The seating ring the collar sits on: a flat-faced turned ring closing the cap's end, its aft
    # half sunk into the cone, lathed on the cap's own middle so the two meet in one round line.
    seat_cy = M.spine_at(12.36)[1]
    ring = [(0.0, 12.29), (0.13, 12.29), (0.13, z0 - 0.07), (0.118, z0 - 0.058), (0.0, z0 - 0.058)]
    stand.add('body', 'metal', lathe_along_z(ring, (0.0, seat_cy), 48))
    heads = []
    for k in range(8):
        u = TAU * (k + 0.5) / 8
        n = Vector((math.sin(u), math.cos(u), 0.0))
        heads.append(head(0.007, 0.003, Vector((0, M.TIP_Y, 12.535)) + n * 0.096, n))
    stand.add('body', 'metal', kit.join(*heads))
    tip0 = M.PROBE_Z1 - M.PROBE_TIP
    rod = [(0.0, z1 - 0.02), (M.PROBE_R, z1 - 0.02), (0.0425, tip0 + 0.01), (0.0, tip0 + 0.01)]
    stand.add('body', 'dark', lathe_along_z(rod, at, 32))
    point = [(0.0, tip0), (0.046, tip0), (0.046, tip0 + 0.025), (0.036, tip0 + 0.06), (0.02, tip0 + 0.12),
             (0.007, M.PROBE_Z1 - 0.006), (0.0, M.PROBE_Z1)]
    stand.add('body', 'gold', lathe_along_z(point, at, 20))


def canopy(stand):
    # The fairing: closed, swelling out of the spine's top from z 6.3 (buried) to the glass at 7.1.
    rings = []
    for z in (6.3, 6.4, 6.55, 6.75, 6.95, M.CANOPY_GLASS):
        if z < M.CANOPY_Z0:
            loop = [Vector((0.72 * math.sin(a), M.CANOPY_CY + 0.2 * math.cos(a), z)) for a in canopy_arc(z, 20)]
        else:
            loop = [canopy_point(a, z) for a in canopy_arc(z, 20)]
        rings.append(loop)
    stand.add('body', 'hull', solid(rings))

    # The glass: one sheet facing out, its feet buried in the spine.
    zs = [M.CANOPY_GLASS, M.CANOPY_SCREEN, 9.45, 9.55, 9.65, M.CANOPY_Z1]
    arc = canopy_arc(0, 24, math.pi / 2 + 0.05)
    bm = bmesh.new()
    grid = [[bm.verts.new(canopy_point(a, z, -0.004)) for a in arc] for z in zs]
    for i in range(len(zs) - 1):
        for j in range(len(arc) - 1):
            quad = (grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j])
            f = bm.faces.new(quad)
            f.normal_update()
            c = f.calc_center_median()
            if f.normal.dot(canopy_normal(c)) < 0:
                f.normal_flip()
    stand.add('body', 'glass', bm)

    # The frames: black members 4 cm wide standing 2.8 cm proud, chamfered, their feet 8 mm under the glass.
    member = [(-0.035, -0.008), (0.035, -0.008), (0.026, 0.03), (-0.026, 0.03)]     # 7 cm, 3 cm proud, chamfered
    thin = [(-0.026, -0.008), (0.026, -0.008), (0.018, 0.026), (-0.018, 0.026)]      # the middle hoop: 5 cm
    bow = [(-0.045, -0.008), (0.045, -0.008), (0.034, 0.034), (-0.034, 0.034)]       # the windscreen's bow: 9 cm
    sill_sec = [(-0.04, -0.008), (0.04, -0.008), (0.03, 0.03), (-0.03, 0.03)]        # the sills: 8 cm
    frames = []
    for z, sec in ((M.CANOPY_GLASS + 0.035, member), (M.CANOPY_HOOP, thin), (M.CANOPY_SCREEN, bow)):
        pts = [canopy_point(a, z) for a in canopy_arc(z, 26)]
        frames.append(sweep(pts, [canopy_normal(p) for p in pts], sec))
    along = lambda a, z0, z1, n: [canopy_point(a, z0 + (z1 - z0) * i / n) for i in range(n + 1)]
    crown = along(0.0, M.CANOPY_GLASS, M.CANOPY_SCREEN, 2)
    frames.append(sweep(crown, [canopy_normal(p) for p in crown], member))
    for s in (1, -1):
        sill = along(s * (math.pi / 2 - 0.05), M.CANOPY_GLASS, M.CANOPY_Z1, 6)
        frames.append(sweep(sill, [canopy_normal(p) for p in sill], sill_sec))
        bar = along(s * M.CANOPY_BARS, M.CANOPY_SCREEN, M.CANOPY_Z1, 4)
        frames.append(sweep(bar, [canopy_normal(p) for p in bar], member))
    # The windscreen's foot: a black bar closing the glass onto the nose.
    foot = []
    for z in (M.CANOPY_Z1 - 0.03, M.CANOPY_Z1 + 0.04):
        loop = [canopy_point(a, M.CANOPY_Z1, 0.02) + Vector((0, 0, z - M.CANOPY_Z1)) for a in canopy_arc(0, 24)]
        loop += [Vector((0.6, 5.9, z)), Vector((-0.6, 5.9, z))]
        foot.append(loop)
    frames.append(solid(foot))
    stand.add('body', 'frame', kit.join(*frames))

    # The hinge along the port sill: a pin and three knuckles; the latch at starboard.
    hx, hy = M.CANOPY_HINGE
    hinge = [shipkit.beam((hx, hy, 7.25), (hx, hy, 9.4), 0.018, segments=8)]
    for z in (7.4, 8.4, 9.2):
        hinge.append(knuckle(0.032, 0.16, (hx, hy, z), 12))
    stand.add('body', 'metal', kit.join(*hinge))
    stand.add('body', 'dark', kit.box(0.05, 0.07, 0.13, at=(-hx - 0.005, hy + 0.01, 8.9), bevel=0.006))
    stand.add('body', 'gold', shipkit.beam((-hx - 0.04, hy + 0.02, 8.85), (-hx - 0.04, hy + 0.02, 8.97), 0.009, segments=8))


def seat(stand):
    S = M.SEAT
    (c, size) = S['tub']
    z0 = c[2] - size[2] / 2 + 0.05
    z1 = 9.5                                                # clipped from 9.605: the windscreen comes down over its front corners
    parts = [kit.box(1.3, size[1], z1 - z0, at=(0, c[1], (z0 + z1) / 2), bevel=0.0)]
    c, size = S['back']
    back = kit.box(*size, at=c, bevel=0.03)
    kit.turn(back, 'x', -math.degrees(0.2), about=c)
    parts.append(back)
    c, size = S['headrest']
    parts.append(kit.box(*size, at=c, bevel=0.03))
    stand.add('body', 'dark', kit.join(*parts))
    c, size = S['cushion']
    stand.add('body', 'tan', kit.box(*size, at=c, bevel=0.025))
    steel = []
    c, size = S['console']
    for s in (1, -1):
        steel.append(kit.box(*size, at=(s * c[0], c[1], c[2]), bevel=0.0))
    c, size = S['panel']
    mid = kit.box(*size, at=c, bevel=0.01)
    kit.turn(mid, 'x', math.degrees(0.5), about=c)
    steel.append(mid)
    for s in (1, -1):
        at = (s * 0.38, c[1] - 0.02, 9.26)
        wing = kit.box(0.26, 0.24, 0.05, at=at, bevel=0.01)
        kit.turn(wing, 'x', math.degrees(0.5), about=at)
        kit.turn(wing, 'y', s * math.degrees(0.6), about=at)
        steel.append(wing)
    stand.add('body', 'steel', kit.join(*steel))
    coaming = kit.box(0.92, 0.035, 0.16, at=(0.0, 6.68, 9.42), bevel=0.012)
    stand.add('body', 'dark', coaming)


def ring_head(u, z):
    """A fastener head on a ring frame's crown at bearing u."""
    n = Vector((math.sin(u), math.cos(u), 0.0))
    return head(0.0085, 0.003, Vector(M.bearing(u, M.R + M.RING_FRAME[1]) + (z,)), n)


def ring_frames(stand):
    w, proud = M.RING_FRAME
    section = [(-w / 2, -0.01), (w / 2, -0.01), (0.045, proud), (-0.045, proud)]   # flat crown, chamfered shoulders, sunk 1 cm
    extra = {6.4: [(M.PORT_BEARING, 0.14), (-M.PORT_BEARING, 0.14)],    # round the ports' surrounds
             8.0: [(2.53, 0.22), (-2.53, 0.22)]}                        # where the fore legs' roots sink in
    pieces, heads = [], []
    for z in M.RING_FRAMES_FORE:
        gaps = ([M.RING_FRAME_GAPS[z]] if z in M.RING_FRAME_GAPS else []) + extra.get(z, [])
        spans = sorted(((c - h) % TAU, (c + h) % TAU) for c, h in gaps)
        if not spans:
            n = 36
            pts = [Vector(M.bearing(TAU * k / n) + (z,)) for k in range(n)]
            nrm = [Vector((math.sin(TAU * k / n), math.cos(TAU * k / n), 0.0)) for k in range(n)]
            pieces.append(sweep(pts, nrm, section, closed_path=True))
            heads += [ring_head(TAU * (k + 0.5) / n, z) for k in range(0, n, 2)]
            continue
        for k, (g0, g1) in enumerate(spans):
            a0 = g1
            a1 = spans[(k + 1) % len(spans)][0]
            if a1 <= a0:
                a1 += TAU
            n = max(2, math.ceil(36 * (a1 - a0) / TAU))
            us = [a0 + (a1 - a0) * i / n for i in range(n + 1)]
            pts = [Vector(M.bearing(u) + (z,)) for u in us]
            nrm = [Vector((math.sin(u), math.cos(u), 0.0)) for u in us]
            pieces.append(sweep(pts, nrm, section))
            heads += [ring_head((us[i] + us[i + 1]) / 2, z) for i in range(1, n - 1, 2)]
    stand.add('body', 'plate', kit.join(*pieces))
    stand.add('body', 'metal', kit.join(*heads))       # one row of 1.5 cm heads along each crown


def ports(stand):
    outer = rounded_square(0.31, 0.06, k=1)
    inner = rounded_square(0.232, 0.035, k=1)
    surrounds, panes = [], []
    for side in (1, -1):
        for z in M.PORT_ZS:
            at, n = on_skin(side * M.PORT_BEARING, z)
            surrounds.append(shipkit.place(frame_ring(outer, inner, -0.012, 0.012), at, n, up=(0, 0, 1)))
            panes.append(shipkit.place(kit.box(0.236, 0.236, 0.02, at=(0, 0, -0.025), bevel=0.0, segments=1), at, n, up=(0, 0, 1)))
    stand.add('body', 'frame', kit.join(*surrounds))
    stand.add('body', 'lit_port', kit.join(*panes))


def rim(loops):
    """A closed band through loops of the same count (each a closed loop, the last joining the
    first): a picture frame's section swept round its opening."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in loop] for loop in loops]
    n = len(loops[0])
    for a, b in zip(vs, vs[1:] + vs[:1]):
        for k in range(n):
            bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def hatch_loop(u0, u1, z0, z1, off):
    """The rectangle (u0..u1, z0..z1) on the skin raised off: corners and edge middles."""
    um, zm = (u0 + u1) / 2, (z0 + z1) / 2
    uz = ((u0, z0), (um, z0), (u1, z0), (u1, zm), (u1, z1), (um, z1), (u0, z1), (u0, zm))
    return [on_skin(u, z, off)[0] for u, z in uz]


def hatches(stand):
    surf = shipkit.on_fuselage(M.STATIONS_NOSE)
    doors, lips, hardware = [], [], []
    w = 0.03                                                # the lip's width
    for z0, z1, b0, b1 in M.HATCHES[:4]:
        u0, u1 = min(b0, b1), max(b0, b1)
        du, dc = w / M.R, 0.006 / M.R
        # The coaming: a dark lip 3 cm wide standing 2 cm proud round the drawn outline, its outer
        # top edge chamfered; the door sits 1.5 cm down inside it.
        lips.append(rim([hatch_loop(u0 - du, u1 + du, z0 - w, z1 + w, -0.004),
                         hatch_loop(u0 - du, u1 + du, z0 - w, z1 + w, 0.014),
                         hatch_loop(u0 - du + dc, u1 + du - dc, z0 - w + 0.006, z1 + w - 0.006, 0.02),
                         hatch_loop(u0, u1, z0, z1, 0.02),
                         hatch_loop(u0, u1, z0, z1, -0.004)]))
        e = 0.004 / M.R
        doors.append(kit.shell(surf, u0 + e, u1 - e, z0 + 0.004, z1 - 0.004, depth=0.005, sink=0.004, chamfer=0.002, nu=2, nv=1))
        top = b0                                            # the edge nearer the crown carries the hinge
        low = b1
        sgn = math.copysign(1.0, low - top)
        for z in (z0 + 0.12, z1 - 0.12):                    # two hinge knuckles on the coaming's crown-side edge
            at, _ = on_skin(top - sgn * du / 2, z, 0.022)
            hardware.append(knuckle(0.02, 0.1, at, 8))
        for z in (z0 + 0.07, z1 - 0.07):                    # two flush latches on the door's lower edge
            at, n = on_skin(low - sgn * 0.045 / M.R, z, 0.006)
            hardware.append(shipkit.place(kit.box(0.06, 0.035, 0.014, bevel=0.0), at, n, up=(0, 0, 1)))
    stand.add('body', 'skin', kit.join(*doors))
    stand.add('body', 'frame', kit.join(*lips))
    stand.add('body', 'metal', kit.join(*hardware))

    u, z0, z1, h = M.UMBILICAL
    span = h / M.R / 2
    stand.add('body', 'plate', kit.shell(surf, u - span, u + span, z0, z1, depth=0.012, sink=0.004, chamfer=0.003, nu=4, nv=2))
    sockets = []
    for du in (-0.085, 0.0, 0.085):
        at, n = on_skin(u + du, (z0 + z1) / 2, 0.0)
        cup = kit.lathe([(0.0, 0.004), (0.04, 0.004), (0.04, 0.026), (0.028, 0.026), (0.028, 0.017), (0.0, 0.017)], segments=8)
        bmesh.ops.recalc_face_normals(cup, faces=cup.faces)
        kit.turn(cup, 'x', 90)
        sockets.append(shipkit.place(cup, at, n, up=(0, 0, 1)))
    stand.add('body', 'dark', kit.join(*sockets))


def whip(stand):
    root, boom, tip = (Vector(p) for p in M.WHIP)
    n = Vector((root.x, root.y - M.AXIS_Y, 0.0)).normalized()
    boss = kit.lathe([(0.0, -0.025), (0.055, -0.025), (0.055, 0.02), (0.045, 0.025), (0.0, 0.025)], segments=12)
    bmesh.ops.recalc_face_normals(boss, faces=boss.faces)
    kit.turn(boss, 'x', 90)                                 # lathe's y onto the boss's own z, then out along n
    stand.add('body', 'dark', shipkit.place(boss, root, n, up=(0, 0, 1)))
    stand.add('body', 'metal', kit.join(shipkit.beam(root, boom, 0.025, segments=6), kit.ball(0.032, at=boom, segments=6, rings=3)))
    stand.add('body', 'dark', kit.join(shipkit.beam(boom, tip, 0.009, segments=6), kit.ball(0.016, at=tip, segments=6, rings=3)))


def build(stand):
    skin(stand)
    belly(stand)
    cap(stand)
    probe(stand)
    canopy(stand)
    seat(stand)
    ring_frames(stand)
    ports(stand)
    hatches(stand)
    whip(stand)
