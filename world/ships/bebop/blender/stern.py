"""The Bebop's stern: everything aft of the head except the nacelles and the cranes.

Builds, in the ship's frame (metres, +z the nose, +y up, the deck at y = 0, +x port):
- body: the fairing collar from the head's section at z -4.0 down to the drum's circle, with a
  bolted flange ring where it meets the drum; the aft hull's barrel (M.AFT), upper half 'hull',
  lower half 'belly', hairline seams; the pale channel down the spine with its raised lips and
  the webs curling out to the bar's shoulders; the starboard airlock (M.AIRLOCK) in its red patch;
  pipe runs and an access hatch on the flanks; the engine bar lofted across x through M.BAR's
  stations (top 'hull', front and rear 'plate', underside 'belly'); four six-sided housings with
  a broad chamfered rim, a grey inner step and a 'plate' back wall; four nozzles (lip, bell, throat, a flat
  'core' disc and a vane bar); seven vents across the waist's rear; four tapered, notched fins
  with their lamp sockets.
- drum: the turning drum about (0, 2.73) along z: a closed 'plate' core, two flanged collars
  and a joint ring in 'drum', and two rows of 28 cushion blocks in 'drum'.

For the page:
- cores: four flat discs, paint 'core', facing aft, at (+-5.77, 3.3) r 0.45 and (+-4.43, 3.3)
  r 0.29, 0.9 r forward of the exit plane z = M.engine_z(x) (M.FACES['cores']).
- nozzle lips and throats: paint 'nozzle_rim', exit plane z = M.engine_z(x); nothing stands
  aft of it.
- fin lamps: sockets in 'lamp_tip' at M.FIN_LAMPS.
- channel floor: paint 'channel', smooth, z -6.42 to -11.95 along M.CHANNEL, facing up.
- the bar's front face between |x| 4.6 and 6.9 is left plain for the nacelles' tails.
"""
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
CY = M.DRUM['y']                                                 # the drum's axis height


# ---------------------------------------------------------------------------------------------
# Helpers.


def cyl(r, h, at=(0, 0, 0), axis='y', segments=32, bevel=0.0):
    """kit.cylinder without the zero-height chamfer bands a bevel of 0 leaves: two caps and a side."""
    if bevel > 0:
        return kit.cylinder(r, h, at=at, axis=axis, segments=segments, bevel=bevel)
    bm = kit.lathe([(0.0, -h / 2), (r, -h / 2), (r, h / 2), (0.0, h / 2)], segments)
    if axis != 'y':
        kit.turn(bm, 'z' if axis == 'x' else 'x', 90)
    return kit.move(bm, *at)

def ringloft(rings, cap=True):
    """A closed solid through rings of points (lists of equal length), capped at both ends."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(rings[0])
    for a, b in zip(vs, vs[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    if cap:
        bm.faces.new(list(reversed(vs[0])))
        bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def split_loft(rings, paint_of, cap_paint):
    """ringloft() whose faces go to one bmesh per paint: paint_of(j) for the strip from point j."""
    out = {}
    cache = {}
    n = len(rings[0])

    def vert(p, i, j):
        bm = out.setdefault(p, bmesh.new())
        key = (p, i, j % n)
        if key not in cache:
            cache[key] = bm.verts.new(rings[i][j % n])
        return cache[key]
    for i in range(len(rings) - 1):
        for j in range(n):
            p = paint_of(j)
            out.setdefault(p, bmesh.new()).faces.new((vert(p, i, j), vert(p, i, j + 1), vert(p, i + 1, j + 1), vert(p, i + 1, j)))
    out.setdefault(cap_paint, bmesh.new())
    out[cap_paint].faces.new([vert(cap_paint, 0, j) for j in reversed(range(n))])
    out[cap_paint].faces.new([vert(cap_paint, len(rings) - 1, j) for j in range(n)])
    for bm in out.values():
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return out


def lathe_z(profile, segments, start=0.0, closed=True, y=CY):
    """kit.lathe of (r, z) points turned about the line x 0, y y along z."""
    bm = kit.lathe(profile, segments, start=start, closed=closed)
    kit.turn(bm, 'x', 90)                                        # the lathe's y becomes z
    kit.move(bm, 0, y, 0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bend(bm, radius, step=0.1):
    """Bends a shape built flat in the local frame onto a skin curving away along local y."""
    ys = [v.co.y for v in bm.verts]
    y = math.floor(min(ys) / step) * step + step
    while y < max(ys) - 1e-6:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, y, 0), plane_no=(0, 1, 0))
        y += step
    for v in bm.verts:
        v.co.z -= v.co.y ** 2 / (2 * radius)
    return bm


def halves(bm, y):
    """A solid cut at height y into its top and bottom, each closed again."""
    top = bm.copy()
    out = []
    for b, inner in ((top, True), (bm, False)):
        bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=(0, y, 0), plane_no=(0, 1, 0),
                               clear_inner=inner, clear_outer=not inner)
        bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary], sides=0)
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
        out.append(b)
    return out


def add(stand, node, shapes):
    """Adds {paint: bmesh} with each piece in its own paint."""
    stand.add(node, {p: p for p in shapes}, shapes)


# ---------------------------------------------------------------------------------------------
# The fairing behind the head.

def _outline():
    """The head's arch over the deck joined to the bow's section under it at z -4.0, round."""
    pts = [M.arch(M.HEAD_BODY, math.pi * k / 24) for k in range(25)]
    low = M.BOW[0][5][:5]                                        # keel, bilge, V, V, widest
    pts += [(-x, y) for x, y in reversed(low)][:-1] + [(x, y) for x, y in low[1:]]
    return pts


def _ray(poly, phi):
    """How far from (0, CY) a ray at angle phi (0 up, toward +x) meets the closed outline."""
    d = Vector((math.sin(phi), math.cos(phi)))
    best = 0.0
    for (ax, ay), (bx, by) in zip(poly, poly[1:] + poly[:1]):
        a, e = Vector((ax, ay - CY)), Vector((bx - ax, by - ay))
        den = d.x * e.y - d.y * e.x
        if abs(den) < 1e-9:
            continue
        t = (a.x * e.y - a.y * e.x) / den
        s = (a.x * d.y - a.y * d.x) / den
        if t > 0 and -1e-6 <= s <= 1 + 1e-6:
            best = max(best, t)
    return best


def fairing(stand):
    poly = _outline()
    seg = 32
    phis = [TAU * j / seg for j in range(seg)]
    r0 = [_ray(poly, p) for p in phis]
    r1 = M.DRUM['r'] - 0.02
    rings = []
    for z, f in ((-3.985, 0.0), (-4.10, 0.32), (-4.26, 0.75), (-4.50, 1.0)):
        rings.append([(math.sin(p) * (r + (r1 - r) * f), CY + math.cos(p) * (r + (r1 - r) * f), z) for p, r in zip(phis, r0)])
    stand.add('body', 'plate', ringloft(rings))
    ring = lathe_z([(2.2, -4.36), (2.5, -4.36), (2.55, -4.43), (2.5, -4.50), (2.2, -4.50)], 32)
    bolts = [cyl(0.025, 0.03, at=(2.47 * math.sin(TAU * k / 24), CY + 2.47 * math.cos(TAU * k / 24), -4.355), axis='z', segments=6, bevel=0.0) for k in range(0, 24, 3)]
    stand.add('body', 'grey', kit.join(ring, *bolts))


# ---------------------------------------------------------------------------------------------
# The drum.

def _cushion(theta, z0, z1, w, r_base, r_top, inset=0.035, c=0.05):
    rad = Vector((math.sin(theta), math.cos(theta), 0))
    tan = Vector((math.cos(theta), -math.sin(theta), 0))
    zc, hd = (z0 + z1) / 2, (z1 - z0) / 2
    rings = []
    for r, hw, hdd, cc in ((r_base, w / 2, hd, c), (r_top, w / 2 - inset, hd - inset, c * 0.7)):
        corners = [(hw - cc, hdd), (hw, 0.0), (hw - cc, -hdd), (-hw + cc, -hdd), (-hw, 0.0), (-hw + cc, hdd)]
        o = Vector((0, CY, 0)) + rad * r
        rings.append([tuple(o + tan * a + Vector((0, 0, zc + b))) for a, b in corners])
    return ringloft(rings)


def drum(stand):
    d = M.DRUM
    core = lathe_z([(0.0, -4.46), (2.31, -4.46), (2.31, -6.42), (0.0, -6.42)], 32, closed=False)
    stand.add('drum', 'plate', core)
    col = []
    for z0, z1, r in ((-4.48, -4.70, d['r']), (-5.50, -5.585, d['r'] - 0.025), (-6.18, -6.40, d['r'])):
        b = 0.025
        col.append(lathe_z([(2.25, z0), (r - b, z0), (r, z0 - b), (r, z1)], 32))
    stand.add('drum', 'drum', kit.join(*col))
    blocks = []
    w = TAU * 2.33 / d['ribs'] * 0.8
    for k in range(d['ribs']):
        th = TAU * (k + 0.5) / d['ribs']
        blocks.append(_cushion(th, -5.47, -4.73, w, 2.28, 2.385))
        blocks.append(_cushion(th, -6.15, -5.615, w, 2.28, 2.385))
    stand.add('drum', 'drum', kit.join(*blocks))


# ---------------------------------------------------------------------------------------------
# The aft hull's barrel, its channel, webs, airlock and flank fittings.

STATIONS = [{'z': z, 'rx': rx, 'ry': ry, 'cy': cy, 'n': 2.0} for z, rx, ry, cy in M.AFT]
SEG, RING = 28, 0.8


def _skin_y(x, z):
    s = shipkit.station_at(STATIONS, z)
    q = max(0.0, 1 - (x / s['rx']) ** 2)
    return s['cy'] + s['ry'] * math.sqrt(q)


def barrel(stand):
    top = shipkit.fuselage(STATIONS, segments=SEG, ring=RING)
    bottom = top.copy()                                          # split along the equator's edges, no caps
    bmesh.ops.delete(top, geom=[f for f in top.faces if f.normal.y <= 1e-4], context='FACES')
    bmesh.ops.delete(bottom, geom=[f for f in bottom.faces if f.normal.y > 1e-4], context='FACES')
    stand.add('body', 'hull', top)
    stand.add('body', 'belly', bottom)
    skin = shipkit.on_fuselage(STATIONS)
    grid = shipkit.fuselage_lines(STATIONS, SEG, RING)
    for u0, u1, seam, seed in ((0.0, TAU / 4, 'seam', 3), (3 * TAU / 4, TAU, 'seam', 4), (TAU / 4, 3 * TAU / 4, 'seam_plate', 5)):
        s = shipkit.seamed(skin, u0, u1, -11.4, -6.45, grid=grid, panel_size=(1.9, 1.6), seed=seed, tones=0.1)
        stand.add('body', {'seams': seam, 'tones': 'plate', 'rivets': 'grey'}, s)


def channel(stand):
    pts = list(M.CHANNEL)                                        # from its pointed tip over the drum
    zs = []
    for a, b in zip(pts, pts[1:]):
        n = max(1, math.ceil((a[0] - b[0]) / 1.3))
        zs += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, a[2] + (b[2] - a[2]) * k / n) for k in range(n)]
    zs.append(pts[-1])
    floor, lips = [], {1: [], -1: []}
    for z, hw, y in zs:
        under = min(y - 0.6, _skin_y(hw + 0.2, z) - 0.12)
        if z > M.DRUM['aft'] - 0.05:                             # over the turning drum: a thin tongue clear of it
            under = min(max(under, CY + M.DRUM['r'] + 0.025), y - 0.04)
        if z < M.CHANNEL[-2][0]:                              # thin at the tail so no slab shows over the bar
            f = (M.CHANNEL[-2][0] - z) / (M.CHANNEL[-2][0] - M.CHANNEL[-1][0])
            under = under + (y - 0.08 - under) * f
        floor.append([(hw + 0.01, under, z), (hw + 0.01, y, z), (-hw - 0.01, y, z), (-hw - 0.01, under, z)])
        for s in (1, -1):
            lips[s].append([(s * (hw + 0.22), under, z), (s * (hw + 0.2), y + 0.1, z), (s * (hw + 0.04), y + 0.1, z), (s * hw, under, z)])
    stand.add('body', 'channel', ringloft(floor))
    stand.add('body', 'plate', kit.join(ringloft(lips[1]), ringloft(lips[-1])))
    webs = []
    for s in (1, -1):
        p = [(s * x, y - 0.05, z) for z, x, y in M.WEB]
        webs.append(kit.tube(p, 0.13, segments=6, steps=3))
    stand.add('body', 'hull', kit.join(*webs))


def airlock(stand):
    x, y, z = M.AIRLOCK
    s = shipkit.station_at(STATIONS, z)
    n = Vector((x / s['rx'] ** 2, (y - s['cy']) / s['ry'] ** 2, 0)).normalized()
    R = 2.2
    patch = cyl(0.8, 0.36, axis='z', segments=8, bevel=0.0)
    kit.turn(patch, 'z', 22.5)
    kit.move(patch, 0, 0, -0.165)
    stand.add('body', 'bulkhead', shipkit.place(patch, (x, y, z), n))
    segs = {'orange': [], 'dark': []}
    for k in range(16):
        a0, a1 = TAU * k / 16, TAU * (k + 1) / 16
        pts = []
        for a in (a0, a1):
            pts.append([(r * math.cos(a), r * math.sin(a), h) for r, h in ((0.47, 0.0), (0.58, 0.0), (0.58, 0.04), (0.47, 0.04))])
        seg = ringloft([[Vector(p) for p in pts[0]], [Vector(p) for p in pts[1]]])
        kit.move(seg, 0, 0, 0.005 - (0.52 ** 2 * 0.5) / (2 * R))
        segs['orange' if k % 2 == 0 else 'dark'].append(shipkit.place(seg, (x, y, z), n))
    for p, bms in segs.items():
        stand.add('body', p, kit.join(*bms))
    door = cyl(0.47, 0.09, at=(0, 0, 0.0), axis='z', segments=20, bevel=0.0)
    boss = kit.join(cyl(0.24, 0.05, at=(0, 0, 0.06), axis='z', segments=16, bevel=0.0),
                    cyl(0.13, 0.05, at=(0, 0, 0.1), axis='z', segments=12, bevel=0.0),
                    kit.box(0.42, 0.05, 0.04, at=(0.12, 0, 0.14), bevel=0.01))
    rivets = [cyl(0.018, 0.03, at=(0.39 * math.cos(TAU * k / 12), 0.39 * math.sin(TAU * k / 12), 0.045), axis='z', segments=6, bevel=0.0) for k in range(0, 12, 3)]
    stand.add('body', 'grey', shipkit.place(kit.join(door, boss, *rivets), (x, y, z), n))


def fittings(stand):
    for s in ():
        pts = []
        for z in (-6.7, -7.6, -8.6, -9.5):
            st = shipkit.station_at(STATIONS, z)
            yy = 3.45
            xx = st['rx'] * math.sqrt(max(0.0, 1 - ((yy - st['cy']) / st['ry']) ** 2)) + 0.06
            pts.append((s * xx, yy, z))
        stand.add('body', {'pipe': 'iron', 'clamps': 'grey'}, shipkit.pipe_run(pts, 0.045, clamp_every=1.4, segments=6, steps=3))
    z, yy = -8.9, 2.3
    st = shipkit.station_at(STATIONS, z)
    xx = st['rx'] * math.sqrt(max(0.0, 1 - ((yy - st['cy']) / st['ry']) ** 2))
    n = Vector((xx / st['rx'] ** 2, (yy - st['cy']) / st['ry'] ** 2, 0)).normalized()
    h = shipkit.hatch(0.7, 0.55, latches=2)
    shipkit.place_all(h, (xx, yy, z), n)
    stand.add('body', {'frame': 'plate', 'door': 'hull', 'hardware': 'iron'}, h)


# ---------------------------------------------------------------------------------------------
# The engine bar, housings, nozzles, vents and fins.

def _station(x):
    """(height, sweep, camber) at |x|, smoothly between M.BAR_STATIONS."""
    ax = min(abs(x), M.BAR['half'])
    st = M.BAR_STATIONS
    for a, b in zip(st, st[1:]):
        if ax <= b[0]:
            t = (ax - a[0]) / (b[0] - a[0])
            t = t * t * (3 - 2 * t)
            return tuple(a[i] + (b[i] - a[i]) * t for i in (1, 2, 3))
    return st[-1][1:]


def _bar_section(x):
    h, sweep, camber = _station(x)
    yc = M.BAR['y'] + camber
    zf = M.BAR['fore'] + sweep
    zr = M.engine_z(x) + 0.08                                    # the housings stand 0.08 proud of it
    top, bot = yc + h / 2, yc - h / 2
    rc = min(0.16, h * 0.28)
    centres = [(zf - rc, top - rc, 0), (zr + rc, top - rc, 90), (zr + rc, bot + rc, 180), (zf - rc, bot + rc, 270)]
    mids = [((zf + zr) / 2, top), (zr, yc), ((zf + zr) / 2, bot), (zf, yc)]
    pts = []
    for (cz, cyy, a0), mid in zip(centres, mids):
        for k in range(3):
            a = math.radians(a0 + 45 * k)
            pts.append((x, cyy + rc * math.sin(a), cz + rc * math.cos(a)))
        pts.append((x, mid[1], mid[0]))
    return pts


def bar(stand):
    xs = set()
    for s in M.BAR_STATIONS:
        xs.add(s[0])
    for a, b in zip(M.BAR_STATIONS, M.BAR_STATIONS[1:]):
        n = max(1, math.ceil((b[0] - a[0]) / 1.0))
        xs.update(a[0] + (b[0] - a[0]) * k / n for k in range(1, n))
    xs = sorted(xs)
    allx = [-x for x in reversed(xs) if x > 0] + xs
    rings = [_bar_section(x) for x in allx]

    def paint(j):
        if 1 <= j <= 5:
            return 'hull'
        if 6 <= j <= 7:
            return 'plate'                                       # the rear face, tan like the top (frame 04)
        if 8 <= j <= 13:
            return 'belly'
        return 'plate'
    add(stand, 'body', split_loft(rings, paint, 'plate'))
    # long seams on the top: two ribbons at a third of the chord each side of the middle
    seams = []
    for f in (0.3, 0.7):
        strip = []
        for x in allx:
            h, sweep, camber = _station(x)
            zf, zr = M.BAR['fore'] + sweep, M.engine_z(x) + 0.08
            y = M.BAR['y'] + camber + h / 2 + 0.003
            z = zf + (zr - zf) * f
            strip.append([(x, y - 0.02, z + 0.006), (x, y, z + 0.004), (x, y, z - 0.004), (x, y - 0.02, z - 0.006)])
        seams.append(ringloft(strip))
    stand.add('body', 'seam', kit.join(*seams))


def _hex_frame(ri, rim_w, z_aft, depth, x, y):
    ro = ri + rim_w
    b = rim_w * 0.4                                              # the 45 degree chamfer round the outer edge
    za = z_aft
    zf = z_aft + depth
    rim = lathe_z([(ri, zf), (ro, zf), (ro, za + b), (ro - b, za), (ri + 0.02, za), (ri, za + 0.02)], 6, y=y)
    kit.move(rim, x, 0, 0)
    step = lathe_z([(ri - 0.1, zf), (ri + 0.01, zf), (ri + 0.01, za + 0.04), (ri - 0.1, za + 0.04)], 6, y=y)
    kit.move(step, x, 0, 0)
    back = lathe_z([(0.0, za + 0.1), (ri - 0.05, za + 0.1), (ri - 0.05, za + 0.16), (0.0, za + 0.16)], 6, closed=False, y=y)
    kit.move(back, x, 0, 0)
    return rim, step, back


def _nozzle(r, x, y, ze, segments, vane_deg):
    w = r * 0.07
    prof = [(r, ze), (r * 0.84, ze + 0.3 * r), (r * 0.72, ze + 0.3 * r), (r * 0.58, ze + 0.92 * r),
            (r * 0.7, ze + 1.0 * r), (r + w, ze + 0.32 * r), (r + w, ze + 0.015)]
    bell = lathe_z(prof, segments, y=y)
    kit.move(bell, x, 0, 0)
    core = cyl(r * 0.6, 0.03, at=(x, y, ze + 0.9 * r), axis='z', segments=12, bevel=0.0)
    vane = kit.box(r * 1.72, 0.07 * max(1, r / 0.6), 0.06, at=(0, 0, 0), bevel=0.01)
    kit.turn(vane, 'z', vane_deg)
    kit.move(vane, x, y, ze + 0.3 * r)
    return bell, core, vane


def engines(stand):
    rims, steps, backs, bells, cores, vanes = [], [], [], [], [], []
    y = M.BAR['y']
    for s in (1, -1):
        for nz in M.NOZZLES:
            x = s * nz['x']
            ze = M.engine_z(x)
            big = nz['r'] > 0.6
            ri = (nz['r'] + 0.09) / math.cos(math.pi / 6)
            rim, step, back = _hex_frame(ri, 0.30 if big else 0.2, ze, 0.3, x, y)
            rims.append(rim)
            steps.append(step)
            backs.append(back)
            b, c, v = _nozzle(nz['r'], x, y, ze, 24, (60 * s) if big else 0)
            bells.append(b)
            cores.append(c)
            vanes.append(v)
    stand.add('body', 'plate', kit.join(*rims))
    stand.add('body', 'grey', kit.join(*steps))
    stand.add('body', 'plate', kit.join(*backs))
    stand.add('body', 'nozzle_rim', kit.join(*bells))
    stand.add('body', 'core', kit.join(*cores))
    stand.add('body', 'grey', kit.join(*vanes))
    vents = []
    slat_bars = []
    for k in range(7):
        x = -1.65 + 0.55 * k
        h, _, camber = _station(x)
        yc = M.BAR['y'] + camber
        vents.append(kit.box(0.44, min(0.24, h * 0.5), 0.1, at=(x, yc, M.engine_z(x) + 0.125), bevel=0.0))
        for dy in (0.0,):
            slat_bars.append(kit.box(0.42, 0.035, 0.05, at=(x, yc + dy, M.engine_z(x) + 0.1), bevel=0.0))
    stand.add('body', 'dark', kit.join(*vents))
    stand.add('body', 'grey', kit.join(*slat_bars))
    # the louvre bank on the underside of the waist: dark slats between plate frames
    slats = []
    for k in range(5):
        z = -10.05 - 0.13 * k
        _, sweep, camber = _station(0.6)
        slats.append(kit.box(1.5, 0.05, 0.07, at=(0, M.BAR['y'] + camber - 0.23 - 0.01, z - 0.1 * k), bevel=0.0))
    stand.add('body', 'dark', kit.join(*slats))


def fins(stand):
    f = M.FINS
    lead0 = f['lead']
    trail0 = lead0 - f['root']
    for up in (True, False):
        y0 = f['root_up'] if up else f['root_down']
        y1 = f['up'] if up else f['down']
        span = abs(y1 - y0)
        # (fraction of span, lead offset aft, chord, thickness)
        st = [(-0.12, 0.0, f['root'], 0.25), (0.0, 0.0, f['root'], 0.25),
              (0.32, 0.2, f['root'] * 0.86, 0.16), (0.335, 0.62, f['root'] * 0.66, 0.11),
              (0.7, 1.25, f['root'] * 0.38, 0.09), (1.0, f['rake'], f['tip'], 0.05)]
        for s in (1, -1):
            rings = []
            for fr, off, chord, t in st:
                h = fr * span
                y = y0 + (h if up else -h)
                x = s * (f['x'] + f['lean'] * h)
                zl = lead0 - off
                zt = zl - chord
                c = chord
                sec = [(0.012, zl), (t * 0.5, zl - 0.12 * c), (t * 0.5, zt + 0.25 * c), (0.01, zt), (-0.01, zt), (-t * 0.5, zt + 0.25 * c), (-t * 0.5, zl - 0.12 * c), (-0.012, zl)]
                rings.append([(x + dx, y, z) for dx, z in sec])
            stand.add('body', 'hull', ringloft(rings))
    for (x, y, z) in M.FIN_LAMPS:
        stand.add('body', 'lamp_tip', cyl(0.05, 0.12, at=(x, y, z), axis='y', segments=12))


def build(stand):
    for step in (fairing, drum, barrel, channel, airlock, fittings, bar, engines, fins):
        step(stand)
