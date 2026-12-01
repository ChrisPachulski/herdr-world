# The Kestrel's fuselage as Blender builds it (node 'body'): the skin lofted through the page's own
# sections (measures.body_ring) as one continuous skin, white over a clean curved border and the
# heat-shield paint under it (the page's tile material draws the tiles' grid), hairline seams and
# flush fastener rows on the white (shipkit.seamed), a soft chine along the nose, the rounded nose tip and the pitot on its
# stepped boss; the cockpit well, the cargo door's cut with its pocket, and the nose gear well, each
# a real hole lined inside; the dorsal hatch with piano hinges and latches; the belly lift ports,
# the nose attitude ports, access doors ringed with fasteners, antennas, vents, a drain mast, a
# tie-down ring, static ports, the power receptacle's door and the tail cap's vent and lamp housing.
#
# Frame: metres, +z the nose, +y up, the deck at y = 0, +x the ship's own left (measures.py).
#
# For the page:
# - wordmark: both hump sides, x 1.2 .. 1.5, y 2.70 .. 3.20, z -2.25 .. -0.45, facing +-x: smooth
#   white skin, hairline seams 7 mm wide and 2.5 mm proud.
# - registration: both nose sides, y 1.95 .. 2.40, z 4.60 .. 5.70, facing +-x: smooth skin, no fittings.
# - stencils: under the canopy rail, x 0.9 .. 1.3, y 1.90 .. 2.82, z 1.60 .. 4.20, facing +-x; the
#   kick steps' two recesses lie in it on +x (1 cm deep, lined 'structure').
# - antiglare: the nose top, |x| < 0.75, z 4.30 .. 7.00, facing +y: smooth skin, seams only.
# - beware: by the nose ports (z 6.0 .. 6.8, y 2.30 .. 2.60), facing +-x: kept free.
# - points: pitot tip (0, PITOT_Y, PITOT_TIP); lift ports at M.LIFTS, their glow face 3 cm inside
#   the belly's skin; RCS ports at (+-width_at(6.4, 2.42), 2.42, 6.4) facing outward (the page's
#   M.RCS x of 0.30 lies inside the skin there); the tail lamp housing on the tail cap at
#   (0, 2.78, TAIL).
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

PI = math.pi
SHIELD = M.SHIELD_Y
SKIN_OFF = 0.002                                              # the skin stands 2 mm out of the page's section, so no facet dips inside it
BANDS = (14, 8)                                               # faces across the white band and the tiled band, each side
PIECES = {}                                                   # paint: [bmesh]


def put(paint, *shapes):
    for s in shapes:
        for bm in (s if isinstance(s, list) else [s]):
            if bm is not None and len(bm.verts):
                PIECES.setdefault(paint, []).append(bm)


# The sill's pocket (x0, x1, y0, y1, z0, z1): the tread plate's footprint, its floor under the plate's rim.
SILL_POCKET = (0.80, M.SILL['x'][1] + 0.01, M.SILL['y'] - 0.025, M.SILL['y'] + 0.5, M.SILL['z'][0] - 0.01, M.SILL['z'][1] + 0.01)


def clear(bm, box):
    """Drop the faces of bm whose centres lie strictly inside box, above its floor."""
    x0, x1, y0, y1, z0, z1 = box
    inside = [f for f in bm.faces if (lambda c: x0 < c.x < x1 - 0.001 and M.SILL['y'] + 0.001 < c.y < y1 and z0 + 0.001 < c.z < z1 - 0.001)(f.calc_center_median())]
    if inside:
        bmesh.ops.delete(bm, geom=inside, context='FACES')


def put_all(roles, shapes):
    for role, bm in shapes.items():
        put(roles[role], bm)


# ---------------------------------------------------------------------------------------------
# The skin: the page's section, a soft chine along the nose, the tip rounded.

def chine(u, z):
    """How far the chine crease stands out at angle u (either side) and station z."""
    if z < 4.0 or z > 6.5:
        return 0.0
    fz = min(1.0, (z - 4.0) / 0.4) * max(0.0, 1.0 - max(0.0, (z - 4.6) / 1.9)) ** 1.5
    u = math.atan2(math.sin(u), math.cos(u))                 # either side, whichever way u was counted
    d = (abs(u) - PI / 2) / 0.16
    return 0.06 * fz * max(0.0, 1.0 - d * d) ** 2


def skin(u, z, off=0.0):
    """The hull's outer surface: u from the top toward +x (negative toward -x), z the station."""
    if z > 7.0:                                              # the tip: an elliptic cap over the 7.0 section, outward of the straight one
        s = min(1.0, (z - 7.0) / (M.NOSE - 7.0))
        k = max(0.04, math.sqrt(max(0.0, 1.0 - s * s)))
        p = M.body_point(7.0, u, 0.0)
        c = Vector((0.0, 2.29, z))
        q = Vector((p.x * k, c.y + (p.y - c.y) * k, z))
        if off:
            n = (M.body_point(7.0, u, 1.0) - p)
            n = Vector((n.x * k, n.y * k, s * 0.9)).normalized()
            q += n * off
        return q
    return M.body_point(z, u, off + SKIN_OFF + chine(u, z))


def u_top(z, x):
    """The angle on +x where the skin's top is |x| out."""
    s = M.section_at(z)
    f = min(0.999, abs(x) / s['hw'])
    return math.asin(f ** (s['pa'] / 2))


def u_low(z, x):
    s = M.section_at(z)
    f = min(0.999, abs(x) / s['hw'])
    return PI - math.asin(f ** (s['pb'] / 2))


def u_y(z, y):
    return M.angle_at(z, y)


def strip(ua, ub, side=1):
    """A surface over the band between angles ua(z) and ub(z) on one side: t 0..1 across, v = z."""
    return lambda t, v, off: skin(side * (ua(v) + (ub(v) - ua(v)) * t), v, off)


def border_y(z):
    """The one clean curved line where the white gives way to the tiles: level along the hull,
    climbing round the chin."""
    return SHIELD + 0.12 * min(1.0, max(0.0, (z - 5.0) / 1.6))


def border_u(z):
    return min(PI - 0.35, max(1.2, u_y(z, border_y(z))))


def ring_us(z, bands=BANDS):
    """A ring's angles: the white band and the tiled band each evenly split, with a vertex line
    on the border so the paint changes along a clean curve."""
    ub = border_u(z)
    nt, nb = bands
    half = [ub * k / nt for k in range(nt)] + [ub + (PI - ub) * k / nb for k in range(nb)]
    return half + [PI] + [-t for t in reversed(half[1:])]


def depth_in(c):
    """How far the point c lies inside the page's section (negative outside); 0 past the nose's last station."""
    if c.z > 6.9 or c.z < M.TAIL + 0.02:
        return 0.0
    s = M.section_at(c.z)
    up = c.y >= s['mid']
    p = s['pa'] if up else s['pb']
    ry = (s['top'] - s['mid']) if up else (s['mid'] - s['belly'])
    dx, dy = abs(c.x) / s['hw'], abs(c.y - s['mid']) / ry
    f = dx ** p + dy ** p
    if f < 1e-9:
        return 1.0
    k = f ** (-1.0 / p)
    return math.hypot(c.x, c.y - s['mid']) * (k - 1.0)


def pick(bm, faces):
    """A new bmesh of the given faces of bm."""
    out = bmesh.new()
    vs = {}
    for f in faces:
        ring = []
        for v in f.verts:
            if v.index not in vs:
                vs[v.index] = out.verts.new(v.co)
            ring.append(vs[v.index])
        out.faces.new(ring)
    return out


def loft(zs, off=0.0, bands=BANDS):
    bm = bmesh.new()
    rings = [[bm.verts.new(skin(u, z, off)) for u in ring_us(z, bands)] for z in zs]
    segments = len(rings[0])
    for low, high in zip(rings, rings[1:]):
        for j in range(segments):
            k = (j + 1) % segments
            bm.faces.new((low[j], low[k], high[k], high[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def stations():
    """Ring stations: every page station, at most 0.7 m apart, closer over the nose's tip."""
    marks = sorted({r[0] for r in M.BODY} | {4.0, 4.6, 5.6, 6.5, 7.15, 7.28, 7.36})
    zs = []
    for a, b in zip(marks, marks[1:]):
        n = max(1, math.ceil((b - a) / (0.6 if b > 4.0 else 1.6)))   # straight between the page's stations: rings only where it curves
        zs += [a + (b - a) * k / n for k in range(n)]
    return zs + [marks[-1] - 0.001]


def prism(z0, z1, half, y0, y1, step=0.25):
    """A closed solid along z with |x| < half(z), y0 .. y1."""
    n = max(1, math.ceil((z1 - z0) / step))
    zs = [z0 + (z1 - z0) * k / n for k in range(n + 1)]
    bm = bmesh.new()
    rings = [[bm.verts.new((sx * half(z), y, z)) for sx, y in ((-1, y0), (1, y0), (1, y1), (-1, y1))] for z in zs]
    for low, high in zip(rings, rings[1:]):
        for j in range(4):
            k = (j + 1) % 4
            bm.faces.new((low[j], low[k], high[k], high[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def cube(x0, x1, y0, y1, z0, z1, bevel=0.0):
    return kit.box(x1 - x0, y1 - y0, z1 - z0, at=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), bevel=bevel)


def lining(inner, outer, hull_inset):
    """The lining of a cut: outer less inner, kept inside the hull."""
    return kit.carve(kit.carve(outer, inner), hull_inset, 'INTERSECT')


def drop_islands(bm, inside):
    """Removes every separate piece of bm with a vertex for which inside(co) holds."""
    seen = set()
    doomed = []
    for v in bm.verts:
        if v.index in seen:
            continue
        stack, island = [v], []
        seen.add(v.index)
        while stack:
            w = stack.pop()
            island.append(w)
            for e in w.link_edges:
                o = e.other_vert(w)
                if o.index not in seen:
                    seen.add(o.index)
                    stack.append(o)
        if any(inside(w.co) for w in island):
            doomed += island
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=doomed, context='VERTS')
    return bm


def hexhead(r, h, at, normal):
    """A fastener head: a hex stud r across, h proud, its foot sunk."""
    bm = bmesh.new()
    ring = [(r * math.cos(k * PI / 3), r * math.sin(k * PI / 3)) for k in range(6)]
    low = [bm.verts.new((x, y, -h)) for x, y in ring]
    top = [bm.verts.new((x * 0.8, y * 0.8, h)) for x, y in ring]  # a domed head: its top narrower than its foot
    for k in range(6):
        j = (k + 1) % 6
        bm.faces.new((low[k], low[j], top[j], top[k]))
    bm.faces.new(top)                                         # the foot is sunk in the plate: no underside
    return shipkit.place(bm, at, normal)


def door(surface, t0, t1, z0, z1, paint='hull', depth=0.002, ring=0.48, paints_out=None, heads=True):
    """An access door on a surface: a panel in the hull's own white, 2 mm proud so its outline catches
    the light, with quarter-turn fasteners round it."""
    put(paint, shipkit.panel(surface, t0, t1, z0, z1, depth=depth, sink=0.02, nu=3, nv=3))
    if not heads:
        return
    pts = []
    a, b = surface(t0, z0, 0), surface(t1, z0, 0)
    w = (b - a).length
    nu = max(2, round(w / ring))
    nz = max(2, round((z1 - z0) / ring))
    m = 0.022
    tm, zm = m / max(w, 1e-3) * (t1 - t0), m
    for k in range(nu + 1):
        t = t0 + tm + (t1 - t0 - 2 * tm) * k / nu
        pts += [(t, z0 + zm), (t, z1 - zm)]
    for k in range(1, nz):
        z = z0 + zm + (z1 - z0 - 2 * zm) * k / nz
        pts += [(t0 + tm, z), (t1 - tm, z)]
    heads = []
    for t, z in pts:
        p = surface(t, z, depth)
        n = (surface(t, z, depth + 0.01) - p).normalized()
        heads.append(hexhead(0.0065, 0.0018, p, n))
    put('metal', kit.join(*heads))


def build(stand):
    PIECES.clear()
    zs = stations()

    # ---- the skin: one continuous loft, white above the border and tiled below it, and its cuts ----
    hull = loft(zs)
    inset = lambda: loft(zs, off=-0.003, bands=(9, 5))       # the linings stop under the skin's own facets

    # cockpit well: a box under the rail, open on top at the canopy's width
    bub = [(b[0], b[1]) for b in M.BUBBLE] + [(4.30, M.WINDSCREEN['base'][1])]
    def wopen(z):
        z = min(max(z, bub[0][0]), bub[-1][0])
        for (za, wa), (zb, wb) in zip(bub, bub[1:]):
            if z <= zb:
                return wa + (wb - wa) * (z - za) / (zb - za)
        return bub[-1][1]
    cw = M.COCKPIT_WELL
    oz0, oz1 = M.COCKPIT_OPEN_Z[0], cw['z'][1]
    hull = kit.carve(hull, cube(-cw['x'] - 0.02, cw['x'] + 0.02, cw['floor'] - 0.02, M.RAIL, cw['z'][0] - 0.02, cw['z'][1] + 0.02))
    hull = kit.carve(hull, prism(oz0 - 0.015, oz1 + 0.015, lambda z: wopen(z) + 0.015, 2.5, 4.6))
    big = kit.carve(cube(-cw['x'] - 0.05, cw['x'] + 0.05, cw['floor'] - 0.05, M.RAIL, cw['z'][0] - 0.05, cw['z'][1] + 0.05),
                    prism(oz0 - 0.03, oz1 + 0.03, lambda z: wopen(z) + 0.03, 2.5, 4.6), 'UNION')
    small = kit.carve(cube(-cw['x'], cw['x'], cw['floor'], M.RAIL - 0.02, cw['z'][0], cw['z'][1]),
                      prism(oz0, oz1, wopen, 2.4, 4.7), 'UNION')
    put('dark', kit.carve(lining(small, big, inset()), cube(*SILL_POCKET)))

    # the sill's pocket: the skin outboard of the opening stands over the rail, so the coaming is let
    # down round the tread plate (canopy.py) to its top at the rail, the plan's sill landing
    hull = kit.carve(hull, cube(*SILL_POCKET))

    # cargo door: the opening on +x and the pocket behind it
    cz0, cz1 = M.CARGO['z']
    sill, head = M.CARGO['sill'], M.CARGO['head']
    cp = M.CARGO_POCKET
    hull = kit.carve(hull, cube(0.3, 2.0, sill - 0.004, head + 0.004, cz0 - 0.004, cz1 + 0.004))
    hull = kit.carve(hull, cube(cp['x'] - 0.015, 1.0, cp['floor'] - 0.015, cp['roof'] + 0.015, cp['z'][0] - 0.015, cp['z'][1] + 0.015))
    big = kit.carve(cube(cp['x'] - 0.04, 1.05, cp['floor'] - 0.04, cp['roof'] + 0.04, cp['z'][0] - 0.04, cp['z'][1] + 0.04),
                    cube(0.3, 2.0, sill - 0.03, head + 0.03, cz0 - 0.03, cz1 + 0.03), 'UNION')
    small = kit.carve(cube(cp['x'], 1.02, cp['floor'], cp['roof'], cp['z'][0], cp['z'][1]),
                      cube(0.3, 2.1, sill, head, cz0, cz1), 'UNION')
    put('structure', lining(small, big, inset()))
    put('dark', cube(cp['x'] - 0.006, cp['x'] + 0.012, cp['floor'] + 0.03, cp['roof'] - 0.03, cp['z'][0] + 0.03, cp['z'][1] - 0.03, bevel=0.004))
    for z in (cp['z'][0] + 0.45, cp['z'][1] - 0.45):            # two frames' flanges across the pocket's roof and floor
        put('structure', cube(cp['x'], 0.95, cp['roof'] - 0.05, cp['roof'] + 0.01, z - 0.025, z + 0.025, bevel=0.005),
            cube(cp['x'], 0.95, cp['floor'] - 0.01, cp['floor'] + 0.03, z - 0.025, z + 0.025, bevel=0.005))

    # nose gear well
    nw = M.NOSE_WELL
    hull = kit.carve(hull, cube(-nw['x'] - 0.01, nw['x'] + 0.01, 0.8, nw['roof'] + 0.01, nw['z'][0] - 0.01, nw['z'][1] + 0.01))
    big = cube(-nw['x'] - 0.04, nw['x'] + 0.04, 0.8, nw['roof'] + 0.04, nw['z'][0] - 0.04, nw['z'][1] + 0.04)
    small = cube(-nw['x'], nw['x'], 0.7, nw['roof'], nw['z'][0], nw['z'][1])
    put('structure', lining(small, big, inset()))
    for z in (5.0, 5.4):                                      # ribs across the well's roof
        put('structure', cube(-nw['x'], nw['x'], nw['roof'] - 0.05, nw['roof'] + 0.01, z - 0.012, z + 0.012, bevel=0.003))

    # lift ports: recesses in the belly
    for x, z in M.LIFTS:
        yb = M.belly_at(z, x)
        hull = kit.carve(hull, kit.cylinder(M.LIFT_R + 0.01, 0.30, at=(x, yb, z), segments=20, bevel=0.0))

    # kick step recesses on +x: 1 cm deep pockets above the steps' hinge lines
    kick = M.KICK
    for k in kick:
        ks = strip(lambda z, k=k: u_y(z, k['y'] + 0.30), lambda z, k=k: u_y(z, k['y']), 1)
        hull = kit.carve(hull, shipkit.panel(ks, 0.0, 1.0, k['z'][0], k['z'][1], depth=0.06, sink=0.010, nu=3, nv=2))

    # the skin in its paints: white over the border, tiles under it, the cuts' walls as their linings
    painted = {'hull': [], 'shield': [], 'dark': [], 'structure': [], 'soot': []}
    hull.verts.index_update()
    for f in hull.faces:
        c = f.calc_center_median()
        p = 'hull' if c.y >= border_y(c.z) else 'shield'
        if depth_in(c) > 0.004:
            if abs(c.x) < 1.0 and 1.0 < c.z < 4.1 and c.y > 2.1:
                p = 'dark'
            elif c.x > 0.2 and -4.05 < c.z < -2.05:
                p = 'structure'
            elif 4.7 < c.z < 5.75 and abs(c.x) < 0.3:
                p = 'structure'
            elif c.x > 0.9 and 1.6 < c.z < 2.5 and 1.95 < c.y < 2.85:
                p = 'structure'
            elif any((c.x - x) ** 2 + (c.z - z) ** 2 < (M.LIFT_R + 0.05) ** 2 for x, z in M.LIFTS):
                p = 'soot'
            else:
                p = 'dark'
        painted[p].append(f)
    for paint, faces in painted.items():
        if faces:
            put(paint, pick(hull, faces))

    # ---- hairline seams on the white skin, fasteners along them where the eye comes close -------
    bu = lambda z: border_u(z) - 0.012                        # the seams stop short of the tile border
    head_u = lambda z: u_y(z, head + 0.035)
    spine = M.SPINE
    sp_u = lambda z: u_top(z, spine['half'] + 0.03)
    ck_u = lambda z: u_top(z, wopen(z) + 0.04)
    zero = lambda z: 0.0
    kick_u = lambda z: u_y(z, kick[1]['y'] + 0.34)
    zones = [  # (z0, z1, inner, outer for +x, outer for -x)
        (M.TAIL + 0.08, spine['z'][0] - 0.02, zero, bu, bu),
        (spine['z'][0] - 0.02, cz0 - 0.035, sp_u, bu, bu),
        (cz0 - 0.035, cz1 + 0.035, sp_u, head_u, bu),
        (cz1 + 0.035, spine['z'][1] + 0.02, sp_u, bu, bu),
        (spine['z'][1] + 0.02, oz0 - 0.03, zero, bu, bu),
        (oz0 - 0.03, kick[0]['z'][0] - 0.015, ck_u, bu, bu),
        (kick[0]['z'][0] - 0.015, kick[1]['z'][1] + 0.015, ck_u, kick_u, bu),
        (kick[1]['z'][1] + 0.015, oz1 + 0.03, ck_u, bu, bu),
        (oz1 + 0.03, 6.96, zero, bu, bu),
    ]
    close = lambda p: p.z > 4.35 and p.y > 2.50 and abs(p.x) > 0.78 and not (5.9 < p.z < 6.9)
    for i, (z0, z1, ua, ub_l, ub_r) in enumerate(zones):
        for side, ub in ((1, ub_l), (-1, ub_r)):
            got = shipkit.seamed(strip(ua, ub, side), 0.0, 1.0, z0, z1, panel_size=(1.3, 1.5), seed=11 + 2 * i + (side < 0),
                                 tones=0.0, rivets=close, pitch=0.09, rivet_r=0.0045)
            put('plate', got['seams'])
            put('rivet', got['rivets'])
    for side in (1, -1):                                      # the radome's joint ring, on the white only
        ring = strip(zero, lambda z: border_u(z) - 0.012, side)
        put('plate', shipkit.panel(ring, 0.0, 1.0, 6.990, 6.997, depth=0.0025, sink=0.01, nu=8, nv=1, closed=False))

    # ---- frames round the cuts --------------------------------------------------------------------
    fr_u = lambda y: (lambda z: u_y(z, y))
    side_s = lambda ua, ub: strip(ua, ub, 1)
    put('metal',
        shipkit.panel(side_s(fr_u(head + 0.03), fr_u(head)), 0, 1, cz0 - 0.03, cz1 + 0.03, depth=0.007, sink=0.02, nu=1, nv=6),
        shipkit.panel(side_s(fr_u(sill), fr_u(sill - 0.03)), 0, 1, cz0 - 0.03, cz1 + 0.03, depth=0.007, sink=0.02, nu=1, nv=6),
        shipkit.panel(side_s(fr_u(head), fr_u(sill)), 0, 1, cz0 - 0.03, cz0, depth=0.007, sink=0.02, nu=8, nv=1),
        shipkit.panel(side_s(fr_u(head), fr_u(sill)), 0, 1, cz1, cz1 + 0.03, depth=0.007, sink=0.02, nu=8, nv=1))
    gut = side_s(fr_u(head + 0.075), fr_u(head + 0.045))     # the rain gutter: a lip over the head
    put('metal', shipkit.panel(gut, 0, 1, cz0 - 0.10, cz1 + 0.10, depth=0.022, sink=0.02, nu=1, nv=6))
    # the coaming's rim round the cockpit opening
    for side in (1, -1):
        rim = strip(lambda z: u_top(z, wopen(z) + 0.001), lambda z: u_top(z, wopen(z) + 0.034), side)
        put('glare', shipkit.panel(rim, 0, 1, oz0, oz1, depth=0.007, sink=0.02, nu=1, nv=18))
    put('glare', shipkit.panel(lambda t, v, off: skin(-0.9 + 1.8 * t, v, off) if False else skin(u_top(v, (t * 2 - 1) * wopen(v)) * (1 if t >= 0.5 else -1), v, off),
                               0.0, 1.0, oz0 - 0.032, oz0 - 0.002, depth=0.007, sink=0.02, nu=10, nv=1))
    # the nose well's lip
    for sx in (1, -1):
        put('metal', cube(sx * nw['x'] + (0.0 if sx > 0 else -0.03), sx * nw['x'] + (0.03 if sx > 0 else 0.0), 1.55, 1.75, nw['z'][0] - 0.03, nw['z'][1] + 0.03, bevel=0.006))

    # ---- the dorsal hatch ----------------------------------------------------------------------------
    sz0, sz1 = spine['z']
    for side in (1, -1):                                      # the doors' gaps: a dark ground under both leaves
        gap = strip(zero, lambda z: u_top(z, spine['half'] + 0.012), side)
        put('dark', shipkit.panel(gap, 0, 1, sz0 - 0.012, sz1 + 0.012, depth=0.0015, sink=0.01, nu=3, nv=3, closed=False))
    for side in (1, -1):
        leaf = strip(lambda z: u_top(z, 0.006), lambda z: u_top(z, spine['half']), side)
        put('hull', shipkit.panel(leaf, 0, 1, sz0, sz1, depth=0.005, sink=0.01, nu=4, nv=4, closed=False))
        hz = []
        for k in range(5):                                    # piano hinge in knuckles along the outer edge
            a = sz0 + 0.05 + (sz1 - sz0 - 0.1) * k / 5
            p0 = skin(side * u_top(a, spine['half'] + 0.012), a, 0.012)
            p1 = skin(side * u_top(a + 0.5, spine['half'] + 0.012), a + (sz1 - sz0 - 0.1) / 5 - 0.006, 0.012)
            hz.append(shipkit.beam(p0, p1, 0.011, segments=6, bevel=0.0))
        put('metal', kit.join(*hz))
    lat = []
    for k in range(5):                                        # flush latches along the middle seam
        z = sz0 + 0.35 + (sz1 - sz0 - 0.7) * k / 4
        p = skin(0.0, z, 0.007)
        lat.append(cube(-0.035, 0.035, p.y - 0.01, p.y + 0.004, z - 0.06, z + 0.06))
    put('metal', kit.join(*lat))

    # ---- lift ports: heat rim, soot recess, grille bars ----------------------------------------------
    for x, z in M.LIFTS:
        yb = M.belly_at(z, x)
        rim = kit.lathe([(M.LIFT_R - 0.004, 0.030), (M.LIFT_R - 0.004, -0.008), (M.LIFT_R + 0.040, -0.007),
                         (M.LIFT_R + 0.052, 0.012)], segments=20, closed=True)   # a heat-stained lip with wall thickness, its foot sunk
        bmesh.ops.recalc_face_normals(rim, faces=rim.faces)
        put('heat', kit.move(rim, x, yb, z))
        put('soot', kit.cylinder(M.LIFT_R + 0.02, 0.05, at=(x, yb + 0.03 + 0.025, z), segments=20, bevel=0.0))
        bars = [cube(x - M.LIFT_R, x + M.LIFT_R, yb + 0.006, yb + 0.020, z + d - 0.007, z + d + 0.007) for d in (-0.08, 0.0, 0.08)]
        put('heat', kit.join(*bars))

    # ---- attitude ports on the nose -----------------------------------------------------------------
    for side in (1, -1):
        u = side * u_y(6.4, 2.42)
        p = skin(u, 6.4, 0.004)
        n = (skin(u, 6.4, 0.05) - p).normalized()
        lip = kit.lathe([(0.026, -0.012), (0.026, 0.004), (0.036, 0.007), (0.050, 0.002), (0.052, -0.012)], segments=16, closed=True)
        bmesh.ops.recalc_face_normals(lip, faces=lip.faces)
        put('heat', shipkit.place(shipkit.aim(lip, '+z'), p, n))     # the port's lip: a ring with wall thickness, its foot sunk
        put('soot', shipkit.place(shipkit.aim(kit.cylinder(0.027, 0.03, at=(0, -0.012, 0), segments=16, bevel=0.0), '+z'), p, n))

    # ---- the pitot on its stepped boss ---------------------------------------------------------
    py, tip = M.PITOT_Y, M.PITOT_TIP
    prof = [(0.0, 7.22), (0.075, 7.22), (0.072, 7.36), (0.055, 7.46), (0.040, 7.50), (0.030, 7.52), (0.030, 7.545), (0.019, 7.555),
            (0.012, 7.57), (0.012, 7.90), (0.009, 7.93), (0.004, tip - 0.001), (0.0, tip)]
    boss = kit.lathe([p for p in prof[:8]] + [(0.0, 7.555)], segments=20)
    probe = kit.lathe([(0.0, 7.53), (0.019, 7.53)] + prof[8:], segments=12)
    for bm in (boss, probe):
        shipkit.aim(bm, '+z')
        kit.move(bm, 0, py, 0)
    put('plate', boss)
    put('bright', probe)

    # ---- access doors with fasteners ------------------------------------------------------------
    for side in (1, -1):                                      # avionics bays either side of the nose, above the registration
        av = strip(lambda z: u_y(z, 2.66), lambda z: u_y(z, 2.43), side)
        door(av, 0.0, 1.0, 4.62, 5.45)
    pw = strip(lambda z: u_y(z, 3.00), lambda z: u_y(z, 2.76), 1)  # external power receptacle door
    door(pw, 0.0, 1.0, -4.78, -4.42, ring=0.10)
    for side in (1, -1):                                      # aft equipment bays on the hump
        eb = strip(lambda z: u_y(z, 3.30), lambda z: u_y(z, 2.85), side)
        door(eb, 0.0, 1.0, -0.30, 0.55)

    # ---- antennas, vents, drain, tie-down, static ports ----------------------------------------
    def blade(z, top, h, chord, down=False):
        y0 = M.top_at(z, 0.0) if top else M.belly_at(z, 0.0)
        sgn = 1 if top else -1
        outline = [(z + chord / 2, y0 - sgn * 0.02), (z - chord / 2, y0 - sgn * 0.02), (z - chord / 2 - 0.06, y0 + sgn * h), (z - chord / 2 + 0.03, y0 + sgn * h)]
        if not top:
            outline = list(reversed(outline))
        return kit.extrude(outline, 0.014, bevel=0.003, plane='zy')
    put('plate', blade(-4.75, True, 0.20, 0.22), blade(0.45 - 1.4, True, 0.0, 0.0) if False else blade(-0.15, True, 0.16, 0.18), blade(-5.30, False, 0.14, 0.18))
    put('plate', shipkit.flange(0.05, 0.0, 0.012, bolts=0, at=(0.0, M.top_at(-4.75, 0) - 0.004, -4.75), axis='+y', segments=12),
        shipkit.flange(0.045, 0.0, 0.012, bolts=0, at=(0.0, M.top_at(-0.15, 0) - 0.004, -0.15), axis='+y', segments=12))
    wp = skin(0.0, -5.75, 0.0)
    whip = shipkit.antenna(0.55, r=0.008)
    put('metal', shipkit.place(whip, wp, Vector((0, 1, -0.35)).normalized()))
    for side in (1, -1):                                      # vents on the hump's flanks, aft of the hold
        u = side * u_y(-5.4, 3.05)
        p = skin(u, -5.4, 0.003)
        n = (skin(u, -5.4, 0.05) - p).normalized()
        g = shipkit.grille(0.30, 0.14, slats=6, tilt=40)
        put_all({'frame': 'metal', 'slats': 'metal', 'back': 'dark'}, shipkit.place_all(g, p, n, up=(0, 0, 1)))
    dz = 0.80                                                 # drain mast under the belly
    yb = M.belly_at(dz, 0.0)
    put('metal', kit.extrude([(dz + 0.05, yb + 0.02), (dz - 0.05, yb + 0.02), (dz - 0.09, yb - 0.09), (dz - 0.05, yb - 0.10)], 0.012, bevel=0.003, plane='zy'))
    tz_ = 6.15                                                # tie-down ring under the nose
    yb = M.belly_at(tz_, 0.0)
    ring_ = kit.lathe([(0.030, -0.006), (0.042, 0.0), (0.030, 0.006), (0.018, 0.0)], segments=16, closed=True)
    kit.turn(ring_, 'z', 90)
    put('metal', kit.move(ring_, 0, yb - 0.045, tz_), shipkit.flange(0.045, 0.0, 0.012, bolts=0, at=(0, yb + 0.004, tz_), axis='-y', segments=12),
        shipkit.beam((0, yb - 0.004, tz_), (0, yb - 0.035, tz_), 0.010, segments=8))
    for side in (1, -1):                                      # static ports, flush plates with a bright ring
        u = side * u_y(5.95, 2.33)
        p = skin(u, 5.95, 0.003)
        n = (skin(u, 5.95, 0.05) - p).normalized()
        sp = kit.lathe([(0.006, -0.006), (0.006, 0.003), (0.030, 0.002), (0.031, -0.006)], segments=12, closed=True)
        bmesh.ops.recalc_face_normals(sp, faces=sp.faces)
        put('bright', shipkit.place(shipkit.aim(sp, '+z'), p, n))

    # ---- the tail cap: an off-centre recessed service panel, a small vent, the lamp housing --------
    tz0 = M.TAIL
    sv = cube(0.04, 0.30, 2.40, 2.70, tz0 - 0.03, tz0 + 0.012)   # recess on the +x half: receptacle, cap, placard
    put('structure', kit.carve(cube(0.02, 0.32, 2.38, 2.72, tz0 - 0.004, tz0 + 0.03, bevel=0.004), sv))
    put('dark', cube(0.04, 0.30, 2.40, 2.70, tz0 + 0.008, tz0 + 0.02))
    put('metal', kit.cylinder(0.035, 0.03, at=(0.11, 2.56, tz0 + 0.0), axis='z', segments=12, bevel=0.004),
        kit.cylinder(0.026, 0.035, at=(0.21, 2.49, tz0 + 0.0), axis='z', segments=12, bevel=0.004))
    put('dark', kit.cylinder(0.018, 0.012, at=(0.11, 2.56, tz0 - 0.014), axis='z', segments=12, bevel=0.002))
    put('plate', cube(0.15, 0.27, 2.60, 2.67, tz0 - 0.002, tz0 + 0.012, bevel=0.002))
    put('metal', cube(-0.065, 0.065, 2.74, 2.82, tz0 - 0.03, tz0 + 0.01, bevel=0.012))  # the lamp housing: a low faired box
    put('dark', cube(-0.045, 0.045, 2.755, 2.805, tz0 - 0.036, tz0 - 0.02, bevel=0.004))

    # ---- small flush doors and a vent per side at eye height -------------------------------------
    for side, spots in ((1, ((0.05, 0.45, 2.38, 2.64), (-4.65, -4.25, 2.38, 2.62), (-1.55, -1.25, 2.36, 2.58))),
                        (-1, ((0.05, 0.45, 2.38, 2.64), (-3.70, -3.15, 2.38, 2.66), (-1.55, -1.25, 2.36, 2.58)))):
        for z0, z1, y0, y1 in spots:
            door(strip(lambda z, y1=y1: u_y(z, y1), lambda z, y0=y0: u_y(z, y0), side), 0.0, 1.0, z0, z1, heads=False)

    for shapes in PIECES.values():                            # nothing laid on the skin floats over the sill's pocket
        for bm in shapes:
            clear(bm, SILL_POCKET)
    for paint, shapes in PIECES.items():
        stand.add('body', paint, kit.join(*shapes) if len(shapes) > 1 else shapes[0])
