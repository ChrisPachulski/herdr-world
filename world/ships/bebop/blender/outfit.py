"""The Bebop's outfit: what is hung on her and stood under her.

Builds the four bell-mouthed nacelles (shells, lips, splitters and shields, stator rings and dark
back walls on 'body'; each fan's blades and spinner on its own node), the swept fairing that joins
each large bell to the hull, the two deck cranes on their pedestals ('body'), the two outrigger
masts ('masts'), and the ground equipment: three padded cradles ('cradles') and the dock stair
('dock').

Frame (world/ships/contract.md): metres, +z the nose, +y up, the berth's deck at y = 0, +x port.
Every number comes from measures.py (import measures as M); the shapes are today's hull.js lines
1316 to 1530 and 1572 to 1632 remodelled.

For the page:
- Fans: the nodes fan_pu, fan_su, fan_pl, fan_sl hold only the blades and the spinner, built round
  their pivots (M.FAN_*); they turn about z. Stator vanes, back walls and bells are on 'body'.
- Rocket anchors: the gap between each crane's two beams (0.27 wide, x = +-M.CRANES['x']) is
  left open along its whole length from the clamp head (y 5.71, z -8.08) to the beams' ends.
- Dock stair: tread k's top is at y = 2.8 * k / 13, z = M.DOCK['foot'] - (k - 0.5) * run; the
  platform's top is flat at y 2.83, x 1.95 to 5.05, z 3.35 to 5.6. The outboard rail (x 5.05)
  stops 0.45 m aft of where the straight way from M.PORCH to M.SILL crosses it.
- No livery faces: nothing here carries the page's canvases.
"""
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau


# ---------------------------------------------------------------------------------------------
# Helpers


def cyl(r, h, at=(0, 0, 0), axis='y', segments=32, bevel=0.0):
    """kit.cylinder without the zero-height chamfer bands a bevel of 0 leaves: two caps and a side."""
    if bevel > 0:
        return kit.cylinder(r, h, at=at, axis=axis, segments=segments, bevel=bevel)
    bm = kit.lathe([(0.0, -h / 2), (r, -h / 2), (r, h / 2), (0.0, h / 2)], segments)
    if axis != 'y':
        kit.turn(bm, 'z' if axis == 'x' else 'x', 90)
    return kit.move(bm, *at)

def solid(bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def grid_solid(rows, thick):
    """A closed solid from a grid of points (rows of equal length) and the same grid moved by
    thick (a vector): top, bottom and the four rims."""
    bm = bmesh.new()
    t = Vector(thick)
    a = [[bm.verts.new(Vector(p)) for p in row] for row in rows]
    b = [[bm.verts.new(Vector(p) + t) for p in row] for row in rows]
    n, m = len(rows), len(rows[0])
    for i in range(n - 1):
        for j in range(m - 1):
            bm.faces.new((a[i][j], a[i][j + 1], a[i + 1][j + 1], a[i + 1][j]))
            bm.faces.new((b[i][j], b[i + 1][j], b[i + 1][j + 1], b[i][j + 1]))
    for i in range(n - 1):
        for j in (0, m - 1):
            bm.faces.new((a[i][j], a[i + 1][j], b[i + 1][j], b[i][j]))
    for j in range(m - 1):
        for i in (0, n - 1):
            bm.faces.new((a[i][j], b[i][j], b[i][j + 1], a[i][j + 1]))
    return solid(bm)


def bar(p0, p1, w, h, bevel=0.0):
    """A box from p0 to p1, w across x and h in the plane of its run (p0, p1 in a plane x = c)."""
    a, b = Vector(p0), Vector(p1)
    bm = kit.box(w, (b - a).length, h, bevel=bevel)
    shipkit.along(bm, b - a)
    return kit.move(bm, *((a + b) / 2))


def wedge(points, thick):
    """A thin closed blade from a quad of points and the same quad moved by thick."""
    bm = bmesh.new()
    t = Vector(thick)
    a = [bm.verts.new(Vector(p)) for p in points]
    b = [bm.verts.new(Vector(p) + t) for p in points]
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    k = len(a)
    for i in range(k):
        j = (i + 1) % k
        bm.faces.new((a[j], a[i], b[i], b[j]))
    return solid(bm)


# ---------------------------------------------------------------------------------------------
# Nacelles

def wall_profile(r, length, big):
    """The bell's closed wall as (radius, depth aft of the mouth), anticlockwise (radius right,
    depth up): a thin rolled lip at the widest hoop, a long concave trumpet flare drawing in to
    the waist at 0.72 r about 40 percent of the way aft, a flanged joint band, the straight duct,
    then back up the inside past the fan to the lip. Bands: [(paint, i0, i1)]."""
    rho = 0.035                                                  # the rolled lip, 7 cm thick
    top = 1.025 * r                                              # the widest hoop, at the lip
    rc = top - rho
    flare = 0.4 * length
    waist = 0.72 * r
    tail = length + 0.12
    lip = [(rc, 0.0), (rc + 0.72 * rho, 0.3 * rho), (top, rho)]
    bell = []
    for t in (0.08, 0.22, 0.45, 1.0):
        d = rho + (flare - rho) * t
        bell.append((waist + (top - waist) * (1.0 - t) ** 2.8, d))
    if big:
        j = flare + 0.55
        band = [(waist + 0.022 * r, j), (waist + 0.022 * r, j + 0.14), (waist, j + 0.16)]
    else:
        band = [(waist - 0.004 * r, flare + 0.5)]
    duct = [(waist, tail), (0.62 * r, tail)]
    inner = [(0.62 * r, 0.62), (0.76 * r, 0.42), (0.88 * r, 0.15), (rc - rho, rho)]
    pts = lip + bell + band + duct + inner
    i_band = len(lip) + len(bell) - 1
    i_duct = len(lip) + len(bell) + len(band)
    i_inner = i_duct + 1
    if big:
        bands = [('plate', 0, 2), ('hull', 2, i_band), ('plate', i_band, i_band + 3),
                 ('hull', i_band + 3, i_inner), ('plate', i_inner, len(pts))]
    else:
        bands = [('plate', 0, 2), ('hull', 2, i_inner), ('plate', i_inner, len(pts))]
    return pts, bands


def inner_radius(r, d):
    """The bell's inner wall's radius at depth d (for fittings inside the mouth)."""
    pts = [(0.035, 0.99 * r - 0.035), (0.15, 0.88 * r), (0.42, 0.76 * r), (0.62, 0.62 * r), (9.0, 0.62 * r)]
    if d <= pts[0][0]:
        return pts[0][1]
    for (d0, r0), (d1, r1) in zip(pts, pts[1:]):
        if d <= d1:
            return r0 + (r1 - r0) * (d - d0) / (d1 - d0)
    return pts[-1][1]


def duct_radius(r, length, d):
    """The outer skin's radius at depth d aft of the flare (the waist and the straight duct)."""
    return 0.72 * r


def loft(sections):
    """A closed solid through equal rings of points (each a list, anticlockwise seen from the
    first towards the last), capped at both ends."""
    bm = bmesh.new()
    rings = [[bm.verts.new(Vector(p)) for p in ring] for ring in sections]
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return solid(bm)


def place_axis(bm, cx, cy, mouth):
    """A shape built round +y with y the depth aft of the mouth, laid on the nacelle's axis."""
    shipkit.aim(bm, '-z')
    return kit.move(bm, cx, cy, mouth)


def nacelle(stand, s, spec, fan_node, fan_at, big):
    r, length = spec['r'], spec['length']
    cx, cy, mouth = s * spec['x'], spec['y'], spec['mouth']
    sides = 32 if big else 28
    pts, bands = wall_profile(r, length, big)
    ring = pts + [pts[0]]
    for paint, i0, i1 in bands:
        stand.add('body', paint, place_axis(kit.lathe(ring[i0:i1 + 1], sides), cx, cy, mouth))

    # Seams on the duct: four lengthwise and a few rings, hairlines on the hull paint.
    us = [TAU * k / sides for k in range(sides)]
    d0, d1 = 0.4 * length + 0.75, length - 0.25

    def duct_r(d):
        return 0.72 * r

    surface = lambda u, v, off: Vector((cx + (duct_r(mouth - v) + off) * math.sin(u),
                                        cy + (duct_r(mouth - v) + off) * math.cos(u), v))
    if not big:
        zs = None
    else:
        zs = [mouth - d0 - (d1 - d0) * k / 3 for k in range(4)][::-1]
    if zs is None:
        seams = None
    else:
        seams = shipkit.seamed(surface, 0.0, TAU, mouth - d1, mouth - d0, grid=(us, zs),
                               panel_size=(TAU * 0.72 * r / 4, 2.2), stagger=0.0, jitter=0.0, seed=3)
        stand.add('body', {'seams': 'seam', 'tones': 'plate', 'rivets': 'grey'}, seams)

    # The dark back wall, closed, its rim sunk into the duct.
    fz = fan_at[2]
    back_d = mouth - fz + 0.21
    back = cyl(max(0.69 * r, inner_radius(r, back_d) + 0.03), 0.04, segments=12, bevel=0.0)
    stand.add('body', 'dark', place_axis(kit.move(back, 0, back_d, 0), cx, cy, mouth))

    # The stator: thin dark-blue vanes from the spinner's root to the duct, between fan and back.
    vanes = []
    count = 24 if big else 16
    for k in range(count):
        a = TAU * (k + 0.5) / count
        ca, sa = math.cos(a), math.sin(a)
        rad = lambda rr, da: (cx + rr * sa + 0.035 * ca * da, cy + rr * ca - 0.035 * sa * da, fz - 0.08 - 0.1 * da)
        rout = inner_radius(r, mouth - fz + 0.14) + 0.02
        tri = [rad(0.2 * r, 0.5), rad(rout, 0), rad(rout, 1)]
        vanes.append(wedge(tri, (0.016 * ca, -0.016 * sa, 0)))
    stand.add('body', 'blade', kit.join(*vanes))

    # The fan: 15 twisted blades (closed thin wedges) and a conical spinner round the hub.
    blades = []
    tip = inner_radius(r, mouth - fz + 0.04) - 0.03
    for k in range(15):
        a = TAU * k / 15
        at = lambda rr, turn, dz: (fan_at[0] + rr * math.cos(a + turn), fan_at[1] + rr * math.sin(a + turn), fz + dz)
        quad = [at(0.2 * r, -0.05, 0.07), at(tip, 0.07, 0.05), at(tip, 0.27, -0.06), at(0.2 * r, 0.15, -0.02)]
        blades.append(wedge(quad, (0, 0, -0.022)))
    stand.add(fan_node, 'blade', kit.join(*blades))
    hub_d = mouth - fz
    spin = kit.lathe([(0.0, hub_d - 0.3), (0.1 * r, hub_d - 0.21), (0.2 * r, hub_d - 0.07),
                      (0.235 * r, hub_d + 0.04), (0.0, hub_d + 0.12)], 10)
    stand.add(fan_node, 'grey', place_axis(spin, cx, cy, mouth))

    # The splitter across the inboard third and the curved shield behind it, scooping aft to the wall.
    chord = 0.33 * r
    xs = cx - s * chord
    h = math.sqrt((0.955 * r) ** 2 - chord ** 2)
    secs = []
    for d, half in ((0.0, 0.018), (0.05, 0.05), (0.16, 0.065), (0.34, 0.045), (0.52, 0.012)):
        hh = math.sqrt(max(0.01, (inner_radius(r, max(d, 0.04)) + 0.05) ** 2 - chord ** 2))
        z = mouth - d
        secs.append([(xs - half, cy - hh, z), (xs + half, cy - hh, z), (xs + half, cy + hh, z), (xs - half, cy + hh, z)])
    stand.add('body', 'hull', loft(secs))
    rows = []
    for t in (0.0, 0.55, 1.0):
        row = []
        for j in range(5):
            phi = -math.pi / 2 + math.pi * j / 4
            y = h * 0.97 * math.sin(phi)
            d_rim = 0.06 + 0.5 * math.cos(phi) ** 1.2
            rr = inner_radius(r, d_rim) + 0.015
            x_rim = max(chord, math.sqrt(max(0.0, rr * rr - y * y)))
            d = 0.06 + (d_rim - 0.06) * t ** 1.5
            xi = chord + (x_rim - chord) * t
            row.append((cx - s * xi, cy + y, mouth - d))
        rows.append(row)
    stand.add('body', 'hull', grid_solid(rows, (0, 0, -0.05)))


def nacelles(stand):
    big, small = M.NACELLES
    for s, fu, fl, nu, nl in ((1, M.FAN_PU, M.FAN_PL, 'fan_pu', 'fan_pl'), (-1, M.FAN_SU, M.FAN_SL, 'fan_su', 'fan_sl')):
        nacelle(stand, s, big, nu, fu, True)
        nacelle(stand, s, small, nl, fl, False)
        # The swept fairing from the hull's shoulder across to the large bell, thick and rounded.
        # A broad web, triangular in plan, its flattened section filleted out at both ends.
        secs = []
        for t in (0.0, 0.12, 0.35, 0.65, 0.88, 1.0):
            x = 2.3 + (4.75 - 2.3) * t
            fil = 1.0 + 0.45 * max(0.0, 1.0 - t / 0.12) + 0.35 * max(0.0, (t - 0.88) / 0.12)
            chord = (1.75 + (0.7 - 1.75) * t) * (1.0 + 0.25 * (fil - 1.0))
            thick = (0.25 + (0.2 - 0.25) * t) * fil
            mid = -6.75 - 0.15 * t
            y = 2.86 + 0.12 * t - 0.04 * math.sin(math.pi * t)
            ring = []
            for k in range(8):
                a = TAU * k / 8
                ring.append((s * x, y + 0.5 * thick * math.sin(a) * (1.0 if math.sin(a) > 0 else 0.6),
                             mid + 0.5 * chord * math.cos(a) * s))
            secs.append(ring)
        stand.add('body', 'hull', loft(secs))


# ---------------------------------------------------------------------------------------------
# Cranes

def rounded(l, r, lo, hi, c):
    """A rounded rectangle (a, b) from l to r along and lo to hi up, corners cut by c."""
    return [(l + c, lo), (r - c, lo), (r, lo + c), (r, hi - c), (r - c, hi), (l + c, hi), (l, hi - c), (l, lo + c)]


def crane_beam(wide, deep, length, holes, outward):
    """One beam in its own frame: x across, y up, z along (0 at the clamp end, length forward);
    the openings sunk 0.13 into its outward face. Gives (frame, floors)."""
    sink = 0.13
    core = kit.box(wide - sink, deep, length, at=(-outward * sink / 2, 0, length / 2), bevel=0.02)
    floor = kit.box(0.02, deep - 0.06, length - 0.1, at=(outward * (wide / 2 - sink + 0.005), 0, length / 2), bevel=0.0)
    xw = outward * (wide / 2 - sink / 2)
    webs = [core]
    weights = [0.86, 0.85, 0.87, 1.13, 1.46, 0.83] if holes == 6 else [1.79, 0.93, 0.91, 0.74, 0.86, 0.91, 0.86]
    first, last = 0.55, length - 0.32
    span = (last - first) / sum(weights)
    edge = first
    prev = 0.0
    rails = []
    for k, w in enumerate(weights):
        l = edge + 0.05
        edge += w * span
        r = edge - 0.05
        lo, hi = (-deep * 0.33, deep * 0.33) if holes == 6 else (-deep * 0.35, deep * (0.33 if k == 0 else 0.24))
        webs.append(kit.box(sink + 0.01, deep - 0.02, max(0.06, l - prev), at=(xw, 0, (prev + l) / 2), bevel=0.0))
        rails.append((l, r, lo, hi))
        prev = r
    webs.append(kit.box(sink + 0.01, deep - 0.02, length - prev, at=(xw, 0, (prev + length) / 2), bevel=0.0))
    top = min(h for _, _, _, h in rails)
    low = max(lo for _, _, lo, _ in rails)
    webs.append(kit.box(sink + 0.01, deep / 2 - top, length, at=(xw, (deep / 2 + top) / 2, length / 2), bevel=0.0))
    webs.append(kit.box(sink + 0.01, deep / 2 + low, length, at=(xw, (-deep / 2 + low) / 2, length / 2), bevel=0.0))
    return kit.join(*webs), floor


def cranes(stand):
    wide, deep = M.CRANES['beam']
    gap = M.CRANES['gap']
    py, pz = M.CRANES['pivot'][0] - 0.02, M.CRANES['pivot'][1] + 0.31
    ty, tz = py + (M.CRANES['tip'][0] - M.CRANES['pivot'][0]), pz + (M.CRANES['tip'][1] - M.CRANES['pivot'][1])
    length = math.hypot(ty - py, tz - pz)
    pitch = -math.degrees(math.atan2(ty - py, tz - pz))
    along = Vector((0, ty - py, tz - pz)).normalized()
    up = Vector((0, along.z, -along.y))
    for s in (1, -1):
        cx = s * M.CRANES['x']
        head = Vector((cx, py, pz))
        for side in (1, -1):
            holes = 6 if side > 0 else 7
            x = cx + s * side * (wide + gap) / 2
            lift, slide = (0.16, 0.0) if holes == 6 else (-0.28, 0.13)
            frame, floors = crane_beam(wide, deep, length + 0.3, holes, s)
            cap = kit.lathe([(0.0, 0.0), (0.2, 0.0), (0.215, 0.015), (0.215, 0.1), (0.18, 0.115),
                             (0.16, 0.19), (0.0, 0.19)], 10)
            shipkit.aim(cap, '+z')
            kit.move(cap, 0, 0, length + 0.3 - 0.02)
            for bm, paint in ((frame, 'crane'), (floors, 'crane_in'), (cap, 'crane')):
                kit.move(bm, 0, 0, -0.3 + slide)
                kit.move(bm, 0, lift, 0)
                kit.turn(bm, 'x', pitch)
                kit.move(bm, x, py, pz)
                stand.add('body', paint, bm, smooth=30)
        # The forged yoke round both beams' aft ends, a ring on its outboard cheek, a post and stay.
        yoke_w = 2 * wide + gap + 0.24
        yoke = kit.box(yoke_w, deep + 0.32, 1.0, bevel=0.05)
        kit.turn(yoke, 'x', pitch)
        kit.move(yoke, *(head + along * 0.05))
        stand.add('body', 'crane', yoke)
        collar = kit.box(yoke_w - 0.1, deep + 0.14, 0.2, bevel=0.0)
        kit.turn(collar, 'x', pitch)
        kit.move(collar, *(head + along * 0.65))
        stand.add('body', 'crane', collar)
        cheek = head + Vector((s * yoke_w / 2, 0, 0)) + up * 0.09 - along * 0.08
        ring = kit.lathe([(0.21, -0.03), (0.27, -0.03), (0.27, 0.18), (0.21, 0.18)], 24, closed=True)
        shipkit.aim(ring, '+x' if s > 0 else '-x')
        stand.add('body', 'crane', kit.move(ring, *cheek))
        socket = cyl(0.2, 0.06, axis='x', segments=12, bevel=0.0)
        stand.add('body', 'dark', kit.move(socket, *(cheek + Vector((s * 0.0, 0, 0)))))
        for k in range(0):
            a = TAU * (k + 0.5) / 4
            bolt = kit.cylinder(0.025, 0.03, axis='x', segments=6, bevel=0.004)
            at = head + Vector((s * (yoke_w / 2 + 0.005), 0, 0)) + up * (0.09 + 0.38 * math.sin(a)) - along * (0.08 - 0.38 * math.cos(a))
            stand.add('body', 'grey', kit.move(bolt, *at))
        hinge = cyl(0.11, yoke_w + 0.06, axis='x', segments=10)
        stand.add('body', 'grey', kit.move(hinge, *(head - along * 0.45 - up * (deep / 2 + 0.05))))
        post_top = head + up * 0.95 - along * 0.2
        stand.add('body', 'crane', shipkit.beam(head + up * (deep / 2 + 0.1), post_top, 0.07, segments=8))
        stand.add('body', 'grey', shipkit.beam(post_top, head + along * (length * 0.72) + up * (deep / 2 + 0.2), 0.027, segments=6))
        # The pedestal: a brown plinth from the spine side up into the yoke, sunk 5 cm at its foot.
        foot = 4.25
        top = py - (deep + 0.32) / 2 + 0.05
        ped = kit.box(0.95, top - foot, 1.05, at=(cx, (top + foot) / 2, pz - 0.05), bevel=0.04)
        stand.add('body', 'hull', ped)


# ---------------------------------------------------------------------------------------------
# Masts

def masts(stand):
    outline = [(-0.6, 3.73), (0.21, 4.17), (0.08, 5.18), (0.04, 8.38),
               (-0.05, 8.61), (-0.14, 8.48), (-0.2, 5.46), (-0.39, 4.78)]
    z0 = M.NACELLES[0]['mouth'] - 0.59
    for s in (1, -1):
        blade = kit.extrude([(z0 + a, b) for a, b in outline], M.MASTS['thick'], bevel=0.0, plane='zy', at=(s * M.MASTS['x'], 0, 0))
        stand.add('masts', 'iron', blade)
        fair = [(z0 - 0.75, M.MASTS['foot'] - 0.05), (z0 + 0.35, M.MASTS['foot'] - 0.05), (z0 + 0.05, M.MASTS['foot'] + 0.3),
                (z0 - 0.45, M.MASTS['foot'] + 0.25)]
        foot = kit.extrude(fair, 0.22, bevel=0.0, plane='zy', at=(s * M.MASTS['x'], 0, 0))
        stand.add('masts', 'iron', foot)


# ---------------------------------------------------------------------------------------------
# Ground equipment

def cradles(stand):
    for c in M.CRADLES:
        z, top, x = c['z'], c['top'], c['x']
        post_top = top - 0.2
        half = x + (0.25 if x > 0.6 else 0.5)                    # the aft saddle stays inside the belly
        # One saddle across both posts, its top rising outward a little to cup the keel.
        outline = [(-half, post_top - 0.02), (half, post_top - 0.02)]
        for k in range(4, -1, -1):
            u = -half + 2 * half * k / 4
            outline.append((u, top + 0.06 * (abs(u) / half) ** 1.6))
        saddle = kit.extrude(outline, 0.62, bevel=0.0, plane='xy', at=(0, 0, z))
        stand.add('cradles', 'pad', saddle)
        strap = kit.box(0.08, top - post_top + 0.06, 0.66, at=(0, (top + post_top) / 2 + 0.005, z), bevel=0.0)
        stand.add('cradles', 'stand', strap)
        plate = kit.box(2 * half - 0.1, 0.05, 0.56, at=(0, post_top - 0.045, z), bevel=0.0)
        stand.add('cradles', 'steel', plate)
        wide_feet = 2 * x >= 1.02
        for sx in (1, -1):
            px = sx * x
            post = kit.box(0.34, post_top - 0.25, 0.46, at=(px, (post_top - 0.07 + 0.18) / 2, z), bevel=0.0)
            stand.add('cradles', 'steel', post)
            screw = cyl(0.045, 0.16, at=(px, post_top - 0.09, z), segments=6, bevel=0.0)
            stand.add('cradles', 'grey', screw)
            if wide_feet:
                stand.add('cradles', 'steel', kit.box(0.96, 0.12, 0.9, at=(px, 0.05, z), bevel=0.0))
        if not wide_feet:
            stand.add('cradles', 'steel', kit.box(0.96 + 2 * x, 0.12, 0.9, at=(0, 0.05, z), bevel=0.0))
        tie = kit.box(max(0.2, 2 * x - 0.3), 0.12, 0.16, at=(0, 0.17, z), bevel=0.0)
        stand.add('cradles', 'stand', tie)


def way_z(x):
    """Where the straight way from M.PORCH to M.SILL crosses x."""
    (ax, _, az), (bx, _, bz) = M.PORCH, M.SILL
    t = (ax - x) / (ax - bx)
    return az + (bz - az) * t


def dock(stand):
    x0, x1 = M.DOCK['x']
    tx0, tx1 = M.DOCK['top']['x']
    tz0, tz1 = M.DOCK['top']['z']
    foot, head, n, run = M.DOCK['foot'], M.DOCK['head'], M.DOCK['risers'], M.DOCK['run']
    deck = M.DECK
    treads, nosings = [], []
    for k in range(1, n + 1):
        z = foot - (k - 0.5) * run
        y = deck * k / n
        treads.append(kit.box(x1 - x0 - 0.1, 0.05, run + 0.02, at=((x0 + x1) / 2, y - 0.025, z), bevel=0.0))
        nosings.append(kit.box(x1 - x0 - 0.12, 0.035, 0.025, at=((x0 + x1) / 2, y - 0.024, z + run / 2 + 0.022), bevel=0.0))
    stand.add('dock', 'steel', kit.join(*treads))
    stand.add('dock', 'grey', kit.join(*nosings))
    stand.add('dock', 'steel', kit.box(tx1 - tx0, 0.11, tz1 - tz0, at=((tx0 + tx1) / 2, deck + 0.03 - 0.055, (tz0 + tz1) / 2), bevel=0.0))
    frame = []
    for x in (x0 + 0.04, x1 - 0.04):
        frame.append(bar((x, -0.05, foot), (x, deck - 0.05, head), 0.08, 0.28))
    beam_x = M.bow_at(tz0)[0] + 0.12
    posts = [(x0 + 0.06, head + 0.1), (x1 - 0.06, head + 0.1), (x1 - 0.06, tz0 + 0.1), (beam_x, tz0 + 0.1)]
    plates = []
    for x, z in posts:
        frame.append(kit.box(0.1, deck - 0.1, 0.1, at=(x, (deck - 0.1) / 2 + 0.02, z), bevel=0.0))
        plates.append(kit.box(0.28, 0.03, 0.28, at=(x, 0.005, z), bevel=0.0))
        for dx, dz in ((0.1, 0.1), (-0.1, -0.1)):
            plates.append(kit.box(0.035, 0.025, 0.035, at=(x + dx, 0.03, z + dz), bevel=0.0))
    frame.append(bar((x1 - 0.06, 0.25, tz0 + 0.12), (x1 - 0.06, deck - 0.2, head + 0.04), 0.06, 0.06))
    stand.add('dock', 'stand', kit.join(*frame))
    stand.add('dock', 'stand', kit.join(*plates))

    high = M.DOCK['rail']
    rise = lambda z: deck * min(1.0, max(0.0, (foot - z) / (foot - head)))
    rails = []

    def handrail(x, z0, z1):
        a = Vector((x, rise(z0) + high, z0))
        b = Vector((x, rise(z1) + high, z1))
        rails.append(shipkit.beam(a, b, 0.03, segments=6))
        rails.append(shipkit.beam(a - Vector((0, high / 2, 0)), b - Vector((0, high / 2, 0)), 0.022, segments=6))
        count = max(2, round(abs(z0 - z1) / 1.2) + 1)
        for k in range(count):
            q = a + (b - a) * (k / (count - 1))
            rails.append(shipkit.beam(q + Vector((0, 0.02, 0)), Vector((q.x, rise(q.z) - 0.02, q.z)), 0.026, segments=6))
    handrail(x0 + 0.03, foot - 0.05, head)
    handrail(x1 - 0.03, foot - 0.05, way_z(x1) + 0.45)
    stand.add('dock', 'rail', kit.join(*rails))


def build(stand):
    for fn in (nacelles, cranes, masts, cradles, dock):
        fn(stand)
