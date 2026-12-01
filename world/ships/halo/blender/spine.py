# The Halo's spine for its Blender hull: the long slim body from the ball nose (z 9.70) to the engine
# mounting station (z -6.40), lofted through measures.STATIONS (today's BODY), with the cockpit tub cut
# into its top, the nose-gear well into its belly and the ladder bay into its port flank, and the
# fittings today's hull only inks: probes, landing lamps, beacon, keel, blades, drains, fill cap, vents,
# grab handles and exhaust louvres. Nodes: body (all of it) and bay_door (the ladder bay's door on
# measures.BAY_HINGE). Frame: the contract's, metres, +z the nose, +y up, +x port, deck y = 0; an angle
# u round the spine runs from the top toward +x, as shipkit's.
#
# For the page:
# - paint 'spine' is the skin alone, one smooth surface: hull.js drawSkin wraps round it by position.
#   Left free for livery (smooth skin, hairline seams only): both flanks y 5.7 to 6.8 from z -2.0 to
#   7.0 (cheat line, roundel at z 6.55 facing +-x, HALO / RS-07 at z -1.15), the top ahead of the
#   windscreen z 3.5 to 5.05 (anti-glare panel, facing +y), under the port sill z 2.0 to 3.4 (rescue
#   arrow and plates, facing +x), the flanks z -5.0 to -6.0 (tail stencils).
# - the seams lie on measures.FRAMES (ring seams) and measures.LONGERONS (long seams): the page may drop
#   the drawn frame and longeron lines. Rings between z 3.40 and 5.45 stop short of the drawn anti-glare
#   panel over the top (hull.js glare(), plus 0.05 m). No toned sheets lie over the skin anywhere.
# - the radome joint: a band in 'hull' 4 mm proud, z 8.222 to 8.292 all round, just aft of the drawn red
#   line at z 8.30, with 24 fastener heads ('steel') on it at z 8.258.
# - the nose-gear well's rim ('hull'): 35 mm wide round the cut, 6 mm out of the belly.
# - the ladder bay's frame ('hull'): 35 mm wide, 5 mm proud, along the door's top, bottom and aft edges.
# - the side probes: dark booms 0.022 to 0.013 with a red band 0.07 long at the tip, a dark vane.
# - the tub opening |x| < 0.60, z 0.20 to 3.45, open down to the 'tub' floor at y 5.82; the sill at y 6.80.
# - the nose-gear well |x| < 0.21, z 4.55 to 5.85, its roof at y 5.88, its rim flush in the belly; the
#   leg's top at (0, 5.71, 5.20). Its doors are the gear lane's (node gear_nose), none here.
# - bay_door's skin is paint 'spine', so the drawn cheat line, wear and seams run across it.
# - the ladder bay behind bay_door: x 0.63 to the flank, z 1.05 to 1.75, y 5.80 to 6.74, kept clear.
# - landing lamp lenses at measures.LANDING_LAMPS (paint lamp_landing), the beacon dome at
#   measures.BEACON (lamp_beacon), for the glows.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

ST = M.STATIONS
SKIN = shipkit.on_fuselage(ST)
TAU = math.tau


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def flank_u(z, y, port=True):
    """The angle round the section at z where the skin stands at height y, on port (or starboard)."""
    s = shipkit.station_at(ST, z)
    lo, hi = 0.0, math.pi
    up = shipkit.section_point(s, lo).y > y
    for _ in range(40):
        mid = (lo + hi) / 2
        if (shipkit.section_point(s, mid).y > y) == up:
            lo = mid
        else:
            hi = mid
    u = (lo + hi) / 2
    return u if port else TAU - u


def belly_y(z, x):
    """The skin's height under the belly at z, x across (|x| under the half-width)."""
    s = shipkit.station_at(ST, z)
    lo, hi = math.pi / 2, math.pi
    for _ in range(40):
        mid = (lo + hi) / 2
        if abs(shipkit.section_point(s, mid).x) > abs(x):
            lo = mid
        else:
            hi = mid
    return shipkit.section_point(s, (lo + hi) / 2).y


def skin_x(z, y):
    return shipkit.section_point(shipkit.station_at(ST, z), flank_u(z, y)).x


def loft_z(profiles):
    """A closed solid through profiles [(z, [(x, y), ...])], each the same count of points, capped."""
    bm = bmesh.new()
    rings = [[bm.verts.new((x, y, z)) for x, y in pts] for z, pts in profiles]
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def rod(r, h, at=(0, 0, 0), axis='y', segments=16, r2=None):
    """A plain solid cylinder (a frustum with r2 its top radius), no chamfer: for small round parts."""
    top = r if r2 is None else r2
    bm = kit.lathe([(0, -h / 2), (r, -h / 2), (top, h / 2), (0, h / 2)], segments)
    if axis == 'z':
        kit.turn(bm, 'x', 90)
    return kit.move(bm, *at)


def oriented(bm, at, direction):
    """A shape built along +y, turned onto direction and moved to at."""
    shipkit.along(bm, Vector(direction).normalized())
    kit.move(bm, *at)
    return bm


def grid_between(values, a, b):
    return [a] + [g for g in values if a < g < b] + [b]


def seam_ring(z, u0, u1, us):
    return shipkit._strip(SKIN, grid_between(us, u0, u1), z, True, 0.0035, 0.0025)


def seam_long(u, z0, z1, zs):
    return shipkit._strip(SKIN, grid_between(zs, z0, z1), u, False, 0.0035, 0.0025)


def rivet_row(u0, u1, v0, v1, pitch=0.1):
    """Flush fasteners along a line from (u0, v0) to (u1, v1), set 14 mm off it either side."""
    out = []
    p0, p1 = SKIN(u0, v0, 0.0), SKIN(u1, v1, 0.0)
    count = max(1, int((p1 - p0).length / pitch))
    for i in range(count + 1):
        t = (i + 0.5) / (count + 1)
        u, v = u0 + (u1 - u0) * t, v0 + (v1 - v0) * t
        p = SKIN(u, v, 0.0)
        n = (SKIN(u, v, 1.0) - p).normalized()
        ahead = (p1 - p0).normalized()
        side = n.cross(ahead).normalized() * 0.014
        for q in (p + side, p - side):
            out.append(shipkit._rivet(q, n, ahead, 0.005, 0.002))
    return out


def skin_and_cuts():
    body = shipkit.fuselage(ST, segments=40, ring=0.4)
    o = M.OPENING
    body = kit.carve(body, kit.box(o['half'] * 2, 2.0, o['z1'] - o['z0'], at=(0, 5.82 + 1.0, (o['z0'] + o['z1']) / 2), bevel=0.0))
    w0, w1 = M.NOSE_GEAR['well']
    h = M.NOSE_GEAR['half']
    body = kit.carve(body, kit.box(h * 2, 1.0, w1 - w0, at=(0, 5.88 - 0.5, (w0 + w1) / 2), bevel=0.0))
    b = M.BAY
    body = kit.carve(body, kit.box(0.6, b['top'] - b['bottom'], b['z1'] - b['z0'], at=(0.63 + 0.3, (b['top'] + b['bottom']) / 2, (b['z0'] + b['z1']) / 2), bevel=0.0))
    return body


def glare_half(z):
    """Half the drawn anti-glare panel's width across the top at z (hull.js drawSkin's glare())."""
    t = max(0.0, min(1.0, (z - 3.50) / 1.55))
    return 0.60 * math.sqrt(max(0.0, 1 - t ** 2.2))


def top_u(z, half):
    """The angle from the top at z where the skin stands half across (x = half), on port."""
    s = shipkit.station_at(ST, z)
    lo, hi = 0.0, math.pi / 2
    for _ in range(40):
        mid = (lo + hi) / 2
        if shipkit.section_point(s, mid).x - s['cx'] < half:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def radome_joint(segments=40):
    """The radome's joint: the fuselage skin's lapped edge stands 4 mm proud of the radome just aft of
    the drawn red line at z 8.30, chamfered, with a ring of fastener heads on it."""
    z = M.NOSE['radome']
    rows = [(z - 0.008, 0.0005), (z - 0.014, 0.0042), (z - 0.070, 0.0042), (z - 0.078, 0.0005)]
    profs = []
    for zz, off in rows:
        s = shipkit.station_at(ST, zz)
        profs.append((zz, [tuple(shipkit.section_point(s, TAU * j / segments, off))[:2] for j in range(segments)]))
    band = loft_z(profs)
    heads = []
    zc = z - 0.042
    for k in range(24):
        u = TAU * (k + 0.5) / 24
        p = SKIN(u, zc, 0.0042)
        n = (SKIN(u, zc, 1.0) - SKIN(u, zc, 0.0)).normalized()
        heads.append(shipkit._rivet(p, n, Vector((0, 0, 1)), 0.0075, 0.0018))
    return band, kit.join(*heads)


def well_rim():
    """A flanged rim round the nose-gear well's cut: a doubler 35 mm wide standing 6 mm out of the
    belly, its outer edge chamfered down to the skin."""
    w0, w1 = M.NOSE_GEAR['well']
    h = M.NOSE_GEAR['half']
    wd, up = 0.035, 0.006
    out = []
    zs = [w0 - wd + (w1 - w0 + 2 * wd) * i / 5 for i in range(6)]
    for sx in (1, -1):
        profs = []
        for z in zs:
            xi, xo = h, h + wd
            yi, yo = belly_y(z, xi), belly_y(z, xo)
            pts = [(xi, yi + 0.03), (xi, yi - up), (xo - 0.010, yo - up), (xo, yo - 0.001), (xo, yo + 0.03)]
            profs.append((z, [(sx * x, y) for x, y in pts]))
        out.append(loft_z(profs))
    for z0, z1 in ((w0 - wd, w0), (w1, w1 + wd)):
        profs = []
        for i in range(2):
            z = z0 + (z1 - z0) * i
            xs = [h, h * 0.5, 0.0, -h * 0.5, -h]
            low = [(x, belly_y(z, x) - up) for x in xs]
            high = [(x, belly_y(z, x) + 0.03) for x in reversed(xs)]
            profs.append((z, low + high))
        out.append(loft_z(profs))
    return kit.join(*out)


def bay_frame():
    """A raised frame round the ladder bay's door: a doubler 30 mm wide, 5 mm proud of the flank,
    chamfered, along its top, bottom and aft edges (the piano hinge is the forward edge)."""
    b = M.BAY
    zc = (b['z0'] + b['z1']) / 2
    uz = lambda y, z: flank_u(z, y)
    ut, ub = uz(b['top'], zc), uz(b['bottom'], zc)
    du = 0.035
    edges = [
        (ut - du, ut, b['z0'] - 0.03, b['z1'] + 0.03, 1, 3),
        (ub, ub + du, b['z0'] - 0.03, b['z1'] + 0.03, 1, 3),
        (ut, ub, b['z0'] - 0.03, b['z0'], 4, 1),
    ]
    out = []
    for u0, u1, v0, v1, nu, nv in edges:
        out.append(kit.shell(SKIN, u0, u1, v0, v1, depth=0.005, sink=0.02, chamfer=0.003, nu=nu, nv=nv))
    return kit.join(*out)


def tub_lining():
    o = M.OPENING
    zc, ln = (o['z0'] + o['z1']) / 2, o['z1'] - o['z0']
    top = M.SILL - 0.004
    walls = [
        kit.box(0.03, top - 5.80, ln + 0.02, at=(o['half'] - 0.010, (top + 5.80) / 2, zc), bevel=0.0),
        kit.box(0.03, top - 5.80, ln + 0.02, at=(-o['half'] + 0.010, (top + 5.80) / 2, zc), bevel=0.0),
        kit.box(o['half'] * 2, top - 5.80, 0.03, at=(0, (top + 5.80) / 2, o['z0'] + 0.005), bevel=0.0),
        kit.box(o['half'] * 2, top - 0.06 - 5.80, 0.03, at=(0, (top - 0.06 + 5.80) / 2, o['z1'] - 0.005), bevel=0.0),
        kit.box(o['half'] * 2, 0.03, ln, at=(0, 5.83, zc), bevel=0.0),
    ]
    return kit.join(*walls)


def sill_caps():
    """Flat sill rails along the opening's edges, a hair over the skin, for the canopy's rail to sit on."""
    o = M.OPENING
    out = []
    for sx in (1, -1):
        out.append(kit.box(0.07, 0.03, o['z1'] - o['z0'] + 0.04, at=(sx * (o['half'] + 0.030), M.SILL - 0.015, (o['z0'] + o['z1']) / 2), bevel=0.006))
    return kit.join(*out)


def turtledeck():
    z0, z1 = M.CANOPY['hinge'][2], M.CANOPY['deck']
    profs = []
    for i in range(7):
        t = i / 6
        z = z0 + (z1 - z0) * t
        top_skin = shipkit.section_point(shipkit.station_at(ST, z), 0.0).y
        f = smooth(t)
        w = 0.56 * (1 - f) + 0.30 * f
        top = (M.SILL + 0.12) * (1 - f) + (top_skin - 0.01) * f
        base = 6.55
        pts = []
        for k in range(13):
            a = math.pi * k / 12
            c, s = math.cos(a), math.sin(a)
            x = math.copysign(abs(c) ** (2 / 2.6), c) * w
            y = base + (top - base) * abs(s) ** (2 / 2.6)
            pts.append((x, y))
        profs.append((z, pts))
    deck = loft_z(profs)
    seal = loft_z([(z0 + 0.015, [(x * 0.99, y - 0.004) for x, y in profs[0][1]]), (z0 - 0.02, [(x * 0.99, y - 0.004) for x, y in profs[0][1]])])
    return deck, seal


def chine(port):
    """The side fairing: a full rounded tunnel whose root runs into the skin (no undercut), fading to
    nothing over 0.6 m at each end, the port one broken round the ladder bay."""
    c = M.CHINE
    sx = 1 if port else -1
    fade = 0.6
    zs = [c['fore'] - (c['fore'] - c['aft']) * i / 9 for i in range(10)]
    zs += [c['fore'] - fade * 0.5, c['aft'] + fade * 0.5]
    if port:
        zs += [M.BAY['z0'] - 0.06, M.BAY['z1'] + 0.06]
    zs = sorted(set(zs), reverse=True)
    pieces, run = [], []
    for z in zs:
        if port and M.BAY['z0'] - 0.05 < z < M.BAY['z1'] + 0.05:
            if run:
                pieces.append(run)
            run = []
            continue
        run.append(z)
    pieces.append(run)
    out = []
    for run in pieces:
        if len(run) < 2:
            continue
        profs = []
        for z in run:
            f = smooth((c['fore'] - z) / fade) * smooth((z - c['aft']) / fade)
            if port:
                f *= smooth((abs(z - (M.BAY['z0'] + M.BAY['z1']) / 2) - (M.BAY['z1'] - M.BAY['z0']) / 2 - 0.06) / 0.3)
            hh = c['thick'] / 2 * 1.5 * (0.55 + 0.45 * f)
            pts = []
            for k in range(7):
                a = -math.pi / 2 + math.pi * k / 6
                y = c['y'] + hh * math.sin(a)
                x = skin_x(z, y) - 0.006 + c['out'] * f * max(0.0, math.cos(a)) ** 1.3
                pts.append((x, y))
            for y in (c['y'] + hh * 0.5, c['y'] - hh * 0.5):
                pts.append((skin_x(z, y) - 0.05, y))
            profs.append((z, [(sx * x, y) for x, y in pts]))
        out.append(loft_z(profs))
    return kit.join(*out)


def keel():
    k = M.KEEL
    out = []
    for a, b in ((k['fore'], M.COLLAR['fore'] + 0.04), (M.COLLAR['aft'] - 0.04, k['aft'])):
        profs = []
        n = 6
        for i in range(n + 1):
            z = a + (b - a) * i / n
            bot = shipkit.section_point(shipkit.station_at(ST, z), math.pi).y
            f = 1.0
            if a == k['fore']:
                f = smooth((a - z) / 0.6) if i < n else 1.0
            else:
                f = smooth((z - b) / 0.5)
            d = k['deep'] * max(f, 0.05)
            hw = k['thick'] / 2
            profs.append((z, [(hw, bot + 0.03), (-hw, bot + 0.03), (-hw, bot - d + 0.015), (-hw * 0.5, bot - d), (hw * 0.5, bot - d), (hw, bot - d + 0.015)]))
        out.append(loft_z(profs))
    return kit.join(*out)


def well_parts():
    w0, w1 = M.NOSE_GEAR['well']
    h = M.NOSE_GEAR['half']
    zc, ln = (w0 + w1) / 2, w1 - w0
    roof = kit.box(h * 2 + 0.02, 0.04, ln + 0.02, at=(0, 5.88, zc), bevel=0.004)
    frames = [kit.box(h * 2, 0.05, 0.04, at=(0, 5.84, z), bevel=0.006) for z in (w0 + ln * 0.33, w0 + ln * 0.67)]
    lines = [shipkit.beam((sx * 0.12, 5.86, w0 + 0.05), (sx * 0.12, 5.86, w1 - 0.05), 0.012, segments=4) for sx in (1, -1)]
    graphite = kit.join(roof, *frames)
    # The well's lining stands just inside the cut, from the roof down to a hair above the belly at
    # its edge, so nothing hangs under the skin; the doors are the gear lane's (node gear_nose).
    low = max(belly_y(z, h) for z in (w0, zc, w1)) + 0.006
    walls = []
    for sx in (1, -1):
        walls.append(kit.box(0.016, 5.89 - low, ln - 0.004, at=(sx * (h - 0.010), (5.89 + low) / 2, zc), bevel=0.0))
    for z in (w0 + 0.010, w1 - 0.010):
        walls.append(kit.box(h * 2 - 0.004, 5.89 - low, 0.016, at=(0, (5.89 + low) / 2, z), bevel=0.0))
    return graphite, kit.join(*walls), kit.join(*lines)


def leaf(surface, u0, u1, v0, v1, depth, sink, chamfer, nu, nv):
    """kit.shell's plate with its underside laid on the surface too, sink under it, not one flat
    face across the rim: a door leaf on a curved flank stays a thin curved plate, so when it swings
    open its inner face does not stand a chord's depth (0.15 m on the bay door) proud of the hinge."""
    here = surface(u0, v0, 0.0)
    cu = chamfer / max(1e-6, (surface(u0 + 1e-3, v0, 0.0) - here).length / 1e-3)
    cv = chamfer / max(1e-6, (surface(u0, v0 + 1e-3, 0.0) - here).length / 1e-3)
    us = [u0] + [u0 + cu + (u1 - u0 - 2 * cu) * i / nu for i in range(nu + 1)] + [u1]
    vs = [v0] + [v0 + cv + (v1 - v0 - 2 * cv) * i / nv for i in range(nv + 1)] + [v1]
    bm = bmesh.new()
    edge = lambda i, j: i in (0, len(us) - 1) or j in (0, len(vs) - 1)
    top = [[bm.verts.new(surface(u, v, depth - (chamfer if edge(i, j) else 0.0))) for j, v in enumerate(vs)] for i, u in enumerate(us)]
    low = [[bm.verts.new(surface(u, v, -sink)) for v in vs] for u in us]
    for i in range(len(us) - 1):
        for j in range(len(vs) - 1):
            bm.faces.new((top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]))
            bm.faces.new((low[i][j + 1], low[i + 1][j + 1], low[i + 1][j], low[i][j]))
    rim = [(i, 0) for i in range(len(us))] + [(len(us) - 1, j) for j in range(1, len(vs))] + [(i, len(vs) - 1) for i in range(len(us) - 2, -1, -1)] + [(0, j) for j in range(len(vs) - 2, 0, -1)]
    for (i, j), (k, l) in zip(rim, rim[1:] + rim[:1]):
        bm.faces.new((top[k][l], top[i][j], low[i][j], low[k][l]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bay_parts():
    b = M.BAY
    uz = lambda y, z: flank_u(z, y)
    gap = 0.008
    door = leaf(SKIN, uz(b['top'] - gap, (b['z0'] + b['z1']) / 2), uz(b['bottom'] + gap, (b['z0'] + b['z1']) / 2), b['z0'] + gap, b['z1'] - gap, depth=0.012, sink=0.006, chamfer=0.004, nu=6, nv=3)
    hx, hy, hz = M.BAY_HINGE
    hinge = shipkit.beam((hx - 0.004, b['bottom'] + 0.04, b['z1'] - 0.012), (hx - 0.004, b['top'] - 0.04, b['z1'] - 0.012), 0.008, segments=8)
    back = kit.box(0.03, b['top'] - b['bottom'], b['z1'] - b['z0'], at=(0.63, (b['top'] + b['bottom']) / 2, (b['z0'] + b['z1']) / 2), bevel=0.0)
    return door, hinge, back


def nose_parts():
    tip = M.NOSE['tip']
    ball = kit.ball(M.NOSE['ball'], at=(0, 6.12, tip + 0.02), segments=16, rings=8)
    collar = kit.cylinder(0.078, 0.07, at=(0, 6.12, tip - 0.01), axis='z', segments=12, bevel=0.005)
    plate, chrome, dark, red = [], [ball], [], []
    for (x, y, z), length in M.PROBES:
        end = min(z + length, 10.85) if x == 0 else z + length
        z0 = z + (0.09 if x == 0 else 0.0)
        fair = kit.lathe([(0.0, -0.04), (0.044, -0.04), (0.042, 0.06), (0.030, 0.17), (0.020, 0.24), (0.0, 0.24)], 10)
        kit.turn(fair, 'x', 90)
        kit.move(fair, x, y, z0)
        plate.append(fair)
        b0 = z0 + 0.22
        boom = rod(0.022, end - 0.10 - b0, at=(x, y, (b0 + end - 0.10) / 2), axis='z', segments=10, r2=0.013)
        dark.append(boom)
        red.append(rod(0.0135, 0.07, at=(x, y, end - 0.065), axis='z', segments=10, r2=0.012))
        chrome.append(rod(0.011, 0.03, at=(x, y, end - 0.015), axis='z', segments=8, r2=0.006))
        vz = b0 + (end - b0) * 0.45
        dark.append(kit.extrude([(0.06, 0.0), (-0.06, 0.0), (-0.04, 0.10), (0.02, 0.10)], 0.012, bevel=0.0, plane='zy'))
        kit.move(dark[-1], x, y + 0.012, vz)
    return collar, kit.join(*plate), kit.join(*chrome), kit.join(*dark), kit.join(*red)


def lamps():
    bezels, lenses = [], []
    for x, y, z in M.LANDING_LAMPS:
        d = Vector((0.12 * (1 if x > 0 else -1), -0.78, 0.60)).normalized()
        ring = kit.lathe([(0.052, -0.04), (0.072, -0.04), (0.068, 0.018), (0.052, 0.012)], segments=12, closed=True)
        bezels.append(oriented(ring, (x, y + 0.02, z), d))
        lens = rod(0.053, 0.036, at=(0, -0.012, 0), axis='y', segments=16)  # face at +0.006, flush in the bezel
        lenses.append(oriented(lens, (x, y + 0.02, z), d))
    bx, by, bz = M.BEACON
    base = rod(0.08, 0.04, at=(bx, by + 0.005, bz), axis='y', segments=16)
    dome = kit.ball(0.058, at=(bx, by - 0.012, bz), segments=12, rings=5, squash=(1, 0.7, 1))
    return kit.join(*bezels, base), kit.join(*lenses), dome


def fittings():
    plate, steel, chrome, red = [], [], [], []
    for z, u, height in list(M.BLADES) + [(7.45, math.pi, 0.10)]:                        # the last: under the radome, where the close view lands
        s = shipkit.station_at(ST, z)
        p = shipkit.section_point(s, u)
        n = (shipkit.section_point(s, u, 1.0) - p).normalized()
        blade = kit.extrude([(0.10, 0.0), (-0.10, 0.0), (-0.13, height), (-0.06, height)], 0.012, bevel=0.003, plane='zy')
        kit.move(blade, 0, -0.02, 0)
        if n.y < 0:
            kit.turn(blade, 'z', 180)
        kit.move(blade, p.x, p.y, z)
        plate.append(blade)
        fair = kit.box(0.05, 0.03, 0.26, at=(p.x, p.y + 0.005 * (1 if n.y > 0 else -1), z), bevel=0.008)
        plate.append(fair)
    for z, x in list(M.DRAINS) + [(6.35, 0.10)]:                                         # the last: the nose bay's drain, ahead of the well
        s = shipkit.station_at(ST, z)
        u = math.pi - math.asin(max(-1, min(1, x / s['rx']))) * 0.6
        p = shipkit.section_point(s, u)
        steel.append(shipkit.beam(p + Vector((0, 0.03, 0)), p + Vector((0, -0.09, -0.06)), 0.011, segments=6))
        plate.append(rod(0.028, 0.03, at=(p.x, p.y, p.z), axis='y', segments=6))
    z, y = M.FILL['z'], M.FILL['y']
    up = flank_u(z, y)
    s = shipkit.station_at(ST, z)
    p, n = shipkit.section_point(s, up), (shipkit.section_point(s, up, 1.0) - shipkit.section_point(s, up)).normalized()
    chrome.append(oriented(kit.lathe([(0.03, -0.02), (0.045, -0.02), (0.045, 0.006), (0.04, 0.01), (0.03, 0.008)], segments=12, closed=True), p, n))
    red.append(oriented(kit.cylinder(0.031, 0.02, at=(0, -0.006, 0), axis='y', segments=12, bevel=0.003), p, n))
    us = flank_u(z, y, port=False)
    p2 = shipkit.section_point(s, us)
    n2 = (shipkit.section_point(s, us, 1.0) - p2).normalized()
    steel.append(shipkit.beam(p2 - n2 * 0.02, p2 + n2 * 0.06, 0.016, segments=6))
    steel.append(shipkit.beam(p2 + n2 * 0.06, p2 + n2 * 0.06 + Vector((0, -0.05, -0.05)), 0.016, segments=6))
    plate.append(oriented(kit.cylinder(0.035, 0.02, at=(0, 0, 0), axis='y', segments=8, bevel=0.0), p2, n2))
    s = shipkit.station_at(ST, -5.85)
    p = shipkit.section_point(s, 0.0)
    steel.append(shipkit.beam(p + Vector((0, -0.02, 0)), p + Vector((0, 0.07, -0.05)), 0.018, segments=6))
    plate.append(kit.cylinder(0.04, 0.02, at=(p.x, p.y, p.z), axis='y', segments=8, bevel=0.0))
    for z in (0.90, 1.90):
        s = shipkit.station_at(ST, z)
        ua = flank_u(z, 6.76)
        a = shipkit.section_point(s, ua)
        n = (shipkit.section_point(s, ua, 1.0) - a).normalized()
        pts = [a - n * 0.01 + Vector((0, 0, -0.11)), a + n * 0.035 + Vector((0, 0, -0.08)), a + n * 0.04 + Vector((0, 0, 0.08)), a - n * 0.01 + Vector((0, 0, 0.11))]
        chrome.append(kit.tube(pts, 0.011, segments=6, steps=2))
    grilles = {'frame': [], 'slats': [], 'back': []}
    for port in (True, False):
        z, y = -0.18, 6.66
        u = flank_u(z, y, port)
        s = shipkit.station_at(ST, z)
        p = shipkit.section_point(s, u)
        n = (shipkit.section_point(s, u, 1.0) - p).normalized()
        g = shipkit.grille(0.32, 0.10, slats=3)
        for k, v in shipkit.place_all(g, p, n).items():
            grilles[k].append(v)
    return kit.join(*plate), kit.join(*steel), kit.join(*chrome), kit.join(*red), {k: kit.join(*v) for k, v in grilles.items()}


def seams():
    us, zs = shipkit.fuselage_lines(ST, segments=40, ring=0.4)
    u_open = flank_u(1.8, M.SILL - 0.01)
    u_well = math.pi - 0.42
    collar = (M.COLLAR['aft'] - 0.05, M.COLLAR['fore'] + 0.05)
    out, rivets = [], []
    rings = [z for z in M.FRAMES if not (collar[0] < z < collar[1])] + [M.NOSE['radome']]
    for z in rings:
        if M.OPENING['z0'] - 0.05 < z < M.OPENING['z1'] + 0.12:
            out.append(seam_ring(z, u_open, TAU - u_open, us))
        elif M.NOSE_GEAR['well'][0] - 0.05 < z < M.NOSE_GEAR['well'][1] + 0.05:
            out.append(seam_ring(z, 0.0, u_well, us))
            out.append(seam_ring(z, TAU - u_well, TAU, us))
        elif z > 9.2:
            continue
        elif 3.40 < z < 5.45:                               # stop short of the drawn anti-glare panel over the top
            ug = top_u(z, glare_half(z) + 0.05)
            out.append(seam_ring(z, ug, TAU - ug, us))
        else:
            out.append(seam_ring(z, 0.0, TAU, us))
    for a, z0, z1 in M.LONGERONS:
        u = a % TAU
        for lo, hi in ((z0, collar[0]), (collar[1], z1)):
            if hi <= lo:
                continue
            if a == 0.0:
                hi = min(hi, M.CANOPY['deck'] - 0.05)
                if hi <= lo:
                    continue
            out.append(seam_long(u, lo, hi, zs))
    return kit.join(*out)


def build(stand):
    stand.add('body', 'spine', skin_and_cuts())
    stand.add('body', 'seam', seams())
    band, heads = radome_joint()
    stand.add('body', 'hull', band)
    stand.add('body', 'steel', heads)
    stand.add('body', 'hull', well_rim())
    stand.add('body', 'hull', bay_frame())
    stand.add('body', 'tub', tub_lining())
    stand.add('body', 'hull', sill_caps())
    deck, seal = turtledeck()
    stand.add('body', 'hull', deck)
    stand.add('body', 'dark', seal)
    stand.add('body', 'hull', chine(True))
    stand.add('body', 'hull', chine(False))
    stand.add('body', 'hull', keel())
    graphite, walls, hardware = well_parts()
    stand.add('body', 'graphite', graphite)
    stand.add('body', 'graphite', walls)
    stand.add('body', 'steel', hardware)
    door, hinge, back = bay_parts()
    stand.add('bay_door', 'spine', door)
    stand.add('bay_door', 'steel', hinge)
    stand.add('body', 'graphite', back)
    collar, fair, chrome, boom, band = nose_parts()
    stand.add('body', 'steel', collar)
    stand.add('body', 'plate', fair)
    stand.add('body', 'chrome', chrome)
    stand.add('body', 'dark', boom)
    stand.add('body', 'red', band)
    bez, lens, dome = lamps()
    stand.add('body', 'graphite', bez)
    stand.add('body', 'lamp_landing', lens)
    stand.add('body', 'lamp_beacon', dome)
    plate, steel, chrome2, red, gr = fittings()
    stand.add('body', 'plate', plate)
    stand.add('body', 'steel', steel)
    stand.add('body', 'chrome', chrome2)
    stand.add('body', 'red', red)
    stand.add('body', {'frame': 'hull', 'slats': 'steel', 'back': 'graphite'}, gr)
