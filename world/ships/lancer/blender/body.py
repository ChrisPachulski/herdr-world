# The Lancer's fuselage as Blender builds it (world/ships/blender/README.md, part "body").
#
# Builds, from the tail lip (z -8.60) to the radome's tip (z 8.80) and the pitot (to z 9.55): one
# continuous smooth skin lofted through measures.ring() with its cuts left open (the cockpit, the
# ladder's well, the nose and main gear wells), hairline seams, a few toned panels and fastener rows
# near eye height; the radome's joint ring, pitot and angle-of-attack vanes; the dorsal spine with its
# walkway, airbrake, two access panels and the open avionics bay; the closed rear bulkhead behind the seat; the windscreen and the canopy (glass
# shell, arches, sill rails, orange seal, hinge knuckles, lock hooks); the ladder's well recess and its
# door; the nose bay doors; the beacon and strobe bosses, blade antennas, drain masts, grilles and the
# ground power hatch.
#
# Frame: the contract's. Metres, +z the nose, +y up, the deck at y 0, +x port. Nodes: body, canopy
# (modelled shut, pivot measures.CANOPY_HINGE, turns about z), door (modelled shut, pivot
# measures.DOOR_HINGE, turns about y), hatch_spine (modelled standing open 71.6 degrees about its port
# edge, pivot as measures.NODES). Every shape is placed in ship coordinates.
#
# For the page:
#   - rescue arrow face: port flank, middle (z 3.30, y 2.36), 0.80 x 0.30, facing +x: left clean.
#   - seat triangle face: port flank, middle (z 1.72, y 2.46), 0.26 x 0.30, facing +x: left clean.
#   - soot faces: both tail flanks, middle (z -7.82, y 2.12), 1.50 x 0.82, facing +x and -x: clean.
#   - the ladder door's outside face: middle (z 2.45, y 2.13), 0.60 x 1.10, facing +x; a red band
#     across it at y 2.02..2.24 (paint accent), the rest hull.
#   - the walkway: z 0.85 to -4.40, half-width 0.13 on the spine's crown, 8 mm proud, paint walk.
#   - beacon boss top (0, ridge top, -0.60) and strobe boss foot (0, belly, -1.60): no bulbs here.
#   - the cockpit opening is open where measures.opening(x, z) and y > 2.6; nothing is built in the
#     tub volume (|x| < 0.54, y 1.86..glass, z 1.42..3.30).
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
COLS = 40                                                         # vertices round each ring of the skin
EPS = 1e-6


# ---------------------------------------------------------------------------------------------
# Small helpers.

def lin(a, b, n):
    return [a + (b - a) * k / n for k in range(n + 1)]


def loft(sections, cap=True, closed=True):
    """A closed solid through sections (lists of points, the same count each), capped at both ends."""
    bm = bmesh.new()
    rings = [[bm.verts.new(Vector(p)) for p in sec] for sec in sections]
    n = len(sections[0])
    span = n if closed else n - 1
    for a, b in zip(rings, rings[1:]):
        for j in range(span):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    if cap:
        bm.faces.new(rings[0])
        bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bar_along(points, w, h, normal_of):
    """A rectangular bar w wide and h tall along points, its section turned by normal_of(p) (up)."""
    secs = []
    for i, p in enumerate(points):
        p = Vector(p)
        a = Vector(points[max(0, i - 1)])
        b = Vector(points[min(len(points) - 1, i + 1)])
        t = (b - a).normalized()
        up = Vector(normal_of(p)).normalized()
        side = t.cross(up).normalized()
        up = side.cross(t).normalized()
        secs.append([p + side * w / 2, p + side * w / 2 + up * h, p - side * w / 2 + up * h, p - side * w / 2])
    return loft(secs)


def drop(bm, keep):
    """Removes the faces whose middle fails keep(point)."""
    gone = [f for f in bm.faces if not keep(f.calc_center_median())]
    if gone:
        bmesh.ops.delete(bm, geom=gone, context='FACES')
    return bm


def turn_for_y(z, y, side=1):
    """The turn round the section at z where the skin is at height y on one side (+1 port)."""
    s = M.section(z)
    if y >= s['cy']:
        c = min(1.0, ((y - s['cy']) / s['up'])) ** (s['n_up'] / 2)
        t = math.acos(c)
    else:
        c = min(1.0, ((s['cy'] - y) / s['down'])) ** (s['n_down'] / 2)
        t = math.pi - math.acos(c)
    return t if side > 0 else TAU - t


def turn_for_x(z, x, top=True):
    """The turn where the skin is at |x| on the top (or the belly), port side."""
    s = M.section(z)
    k = min(1.0, abs(x) / s['a'])
    t = math.asin(k ** ((s['n_up'] if top else s['n_down']) / 2))
    return t if top else math.pi - t


def skin_n(z, turn):
    """The skin's outward normal at z and turn (in the section's plane)."""
    a, b = Vector(M.on_skin(z, turn - 1e-3)), Vector(M.on_skin(z, turn + 1e-3))
    n = Vector((a.y - b.y, b.x - a.x, 0.0))
    return n.normalized() if n.length > 1e-9 else Vector((math.sin(turn), math.cos(turn), 0.0))


# ---------------------------------------------------------------------------------------------
# The skin's lines: rings and the turns of its columns (some moved onto the cuts' edges).

def ring_zs():
    zs = {r[0] for r in M.BODY}
    zs |= {round(1.10 + 0.3 * k, 3) for k in range(11)}           # the cockpit, every 0.3
    zs |= {1.15, 4.20, 2.15, 2.75, 4.30, 5.70, -4.30, -2.50, M.BURNT, M.RADOME}
    zs |= set(M.RINGS)
    zs |= {0.80, 5.45, 7.10}
    return sorted(z for z in zs if M.TAIL - EPS <= z <= M.NOSE + EPS)


ZS = ring_zs()
US = [TAU * j / COLS for j in range(COLS)]


def inside(z, a, b):
    return a - EPS <= z <= b + EPS


def col_turn(j, z):
    """Column j's turn at ring z: the base turn, or moved onto a cut's edge."""
    u = US[j]
    if inside(z, 1.15, 4.20):                                     # the cockpit opening's edges
        x = max(0.05, M.glass_half(z) - 0.03)
        t = turn_for_x(z, x, True)
        if j in (2, COLS - 2):
            return t if j == 2 else TAU - t
        if j in (1, COLS - 1):
            return t / 2 if j == 1 else TAU - t / 2
    if inside(z, M.WELL['z0'], M.WELL['z1']):                     # the ladder's well, port
        if j == 7:
            return turn_for_y(z, M.WELL['y1'] - 0.01)
        if j == 13:
            return turn_for_y(z, M.WELL['y0'])
    if inside(z, M.WELL_NOSE['z0'], M.WELL_NOSE['z1']):           # the nose gear well
        t = turn_for_x(z, M.WELL_NOSE['x'], False)
        if j == 18:
            return t
        if j == 22:
            return TAU - t
    if inside(z, M.WELL_MAIN['z0'], M.WELL_MAIN['z1']):           # the main wells' inboard strips
        t_in = turn_for_x(z, M.WELL_MAIN['x0'], False)
        t_out = turn_for_y(z, M.WELL_MAIN['ceil'] + 0.02)
        if j == 16:
            return t_in
        if j == 12:
            return t_out
        if j == 24:
            return TAU - t_in
        if j == 28:
            return TAU - t_out
    return u


def cut(p):
    """True where the skin is left open."""
    x, y, z = p
    if y > 2.6 and M.opening(x, z):
        return True
    if x > 0 and M.WELL['z0'] < z < M.WELL['z1'] and M.WELL['y0'] < y < M.WELL['y1']:
        return True
    if abs(x) < M.WELL_NOSE['x'] and M.WELL_NOSE['z0'] < z < M.WELL_NOSE['z1'] and y < 2.0:
        return True
    if abs(x) > M.WELL_MAIN['x0'] and M.WELL_MAIN['z0'] < z < M.WELL_MAIN['z1'] and y < M.WELL_MAIN['ceil'] + 0.04:
        return True
    return False


def skin_piece(z0, z1):
    """The skin between rings z0 and z1, outward faces, cuts left out."""
    zs = [z for z in ZS if z0 - EPS <= z <= z1 + EPS]
    bm = bmesh.new()
    grid = [[bm.verts.new(M.on_skin(z, col_turn(j, z))) for j in range(COLS)] for z in zs]
    for i in range(len(zs) - 1):
        cy = M.section((zs[i] + zs[i + 1]) / 2)['cy']
        for j in range(COLS):
            k = (j + 1) % COLS
            quad = (grid[i][j], grid[i][k], grid[i + 1][k], grid[i + 1][j])
            mid = sum((v.co for v in quad), Vector()) / 4
            if cut(mid):
                continue
            if (quad[1].co - quad[0].co).length < 1e-7 and (quad[2].co - quad[3].co).length < 1e-7:
                continue
            f = bm.faces.new(quad)
            f.normal_update()
            if f.normal.dot(Vector((mid.x, mid.y - cy, 0.0))) < 0:
                f.normal_flip()
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bm.normal_update()
    return bm


def tail_cap():
    """The flat annulus closing the tail at z -8.60 down to r 0.70 round (0, 2.12)."""
    z = M.TAIL
    bm = bmesh.new()
    outer = [bm.verts.new(M.on_skin(z, u)) for u in US]
    inner = [bm.verts.new((0.70 * math.sin(u), 2.12 + 0.70 * math.cos(u), z)) for u in US]
    for j in range(COLS):
        k = (j + 1) % COLS
        f = bm.faces.new((outer[j], inner[j], inner[k], outer[k]))
        f.normal_update()
        if f.normal.z > 0:
            f.normal_flip()
    return bm


def nose_tip():
    """A fan closing the radome's last ring."""
    z = M.NOSE
    bm = bmesh.new()
    rim = [bm.verts.new(M.on_skin(z, u)) for u in US]
    tip = bm.verts.new((0.0, M.section(z)['cy'], z + 0.004))
    for j in range(COLS):
        f = bm.faces.new((rim[j], rim[(j + 1) % COLS], tip))
        f.normal_update()
        if f.normal.z < 0:
            f.normal_flip()
    return bm


# ---------------------------------------------------------------------------------------------
# Seams, tones and fasteners on the skin.

LIVERY_BOXES = [(+1, 3.30, 2.36, 0.80, 0.30), (+1, 1.72, 2.46, 0.26, 0.30), (+1, -7.82, 2.12, 1.50, 0.82), (-1, -7.82, 2.12, 1.50, 0.82)]


def in_livery(p, pad=0.04):
    for side, z, y, w, h in LIVERY_BOXES:
        if p.x * side > 0.3 and abs(p.z - z) < w / 2 + pad and abs(p.y - y) < h / 2 + pad:
            return True
    return False


def under_spine(p):
    if M.SPINE[-1][0] < p.z < M.SPINE[0][0] and p.y > 2.6:
        top, half = M.ridge(p.z)
        return abs(p.x) < half - 0.02
    return False


def near_cut(p, pad=0.02):
    for dx, dy, dz in ((0, 0, 0), (pad, 0, 0), (-pad, 0, 0), (0, pad, 0), (0, -pad, 0), (0, 0, pad), (0, 0, -pad)):
        if cut((p.x + dx, p.y + dy, p.z + dz)):
            return True
    return False


def keep_skin_mark(p):
    if near_cut(p) or in_livery(p) or under_spine(p):
        return False
    if M.WELL['z0'] - 0.03 < p.z < M.WELL['z1'] + 0.03 and p.x > 0.3 and M.WELL['y0'] - 0.03 < p.y < M.WELL['y1'] + 0.03:
        return False                                              # the door covers it
    if M.RADOME < p.z:
        return False
    return True


def rivet_here(p):
    if p.x > 0 and 1.5 < p.z < 4.5 and 1.85 < p.y < 2.75:
        return True
    if p.x > 0 and 4.55 < p.z < 5.75 and 1.80 < p.y < 2.40:
        return True
    return False


def skin_marks(stand):
    grid = (US + [TAU], ZS)
    marks = shipkit.seamed(M.skin, 0.0, TAU, M.TAIL, M.RADOME, grid=grid, panel_size=(1.3, 1.9), width=0.009, seed=11, tones=0.0, rivets=rivet_here, pitch=0.20, rivet_r=0.005)
    rings = []
    for v in M.RINGS[1:]:
        rings.append(shipkit._strip(M.skin, US + [TAU], v, True, 0.006, 0.0025))
    marks['seams'] = kit.join(marks['seams'], *rings)
    for k in marks:
        drop(marks[k], keep_skin_mark)
    marks.pop('tones', None)                                      # one paint: no quilt of toned panels
    stand.add('body', {'seams': 'seam', 'rivets': 'metal'}, marks, smooth=60)


# ---------------------------------------------------------------------------------------------
# The radome's joint, the pitot and the vanes.

def radome_joint(stand):
    z = M.RADOME
    stand.add('body', 'seam', shipkit._strip(M.skin, US + [TAU], z + 0.016, True, 0.003, 0.0015), smooth=60)
    secs = []                                                     # the joint ring itself, 14 mm wide and 3.5 mm proud
    for u in US:
        p, n = Vector(M.on_skin(z, u)), skin_n(z, u)
        secs.append([p + n * 0.0035 + Vector((0, 0, -0.007)), p + n * 0.0035 + Vector((0, 0, 0.007)), p - n * 0.006 + Vector((0, 0, 0.007)), p - n * 0.006 + Vector((0, 0, -0.007))])
    bm = bmesh.new()
    rows = [[bm.verts.new(q) for q in s] for s in secs]
    for j in range(COLS):
        a, b = rows[j], rows[(j + 1) % COLS]
        for m in range(4):
            l = (m + 1) % 4
            bm.faces.new((a[m], a[l], b[l], b[m]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    stand.add('body', 'seam', bm, smooth=60)


def pitot(stand):
    z0, z1, r = M.PITOT
    cy = M.section(z0)['cy']
    prof = [(0.0, -0.12), (0.052, -0.12), (0.036, 0.04), (r, 0.20), (r * 0.8, z1 - z0 - 0.012), (r * 0.45, z1 - z0), (0.0, z1 - z0)]
    bm = kit.lathe(prof, 12)
    shipkit.aim(bm, '+z')
    kit.move(bm, 0.0, cy, z0)
    stand.add('body', 'metal', bm, smooth=40)
    for side in (1, -1):                                          # angle-of-attack vanes
        z, y = 5.45, 2.24
        x = M.half_at(z, y)
        base = kit.cylinder(0.028, 0.03, at=(side * (x - 0.005), y, z), axis='x', segments=8, bevel=0.0)
        vane = kit.extrude([(0.0, 0.03), (0.075, -0.01), (0.075, -0.035), (0.0, -0.025)], 0.008, bevel=0.0, plane='xz')
        kit.move(vane, 0, y, z)
        if side < 0:
            kit.mirror(vane, 'x')
            kit.move(vane, -x + 0.005, 0, 0)
        else:
            kit.move(vane, x - 0.005, 0, 0)
        stand.add('body', 'metal', kit.join(base, vane), smooth=30)


# ---------------------------------------------------------------------------------------------
# The spine, its walkway, airbrake, panels and the open avionics bay.

BAY = (M.HATCH_SPINE['z1'], M.HATCH_SPINE['z0'])                 # fore, aft
SPINE_F = [-1.0, -0.82, -0.55, -0.25, 0.0, 0.25, 0.55, 0.82, 1.0]


def spine_section(z, notch=False):
    top, half = M.ridge(z)
    pts = []
    xs = [half * f for f in SPINE_F]
    hb = M.HATCH_SPINE['half'] + 0.005
    if notch:
        xs = [x for x in xs if abs(x) > hb + 0.03]
        left = [x for x in xs if x < 0]
        right = [x for x in xs if x > 0]
        floor = M.ridge_y(z, hb) - 0.08
        pts = [(x, M.ridge_y(z, x), z) for x in left] + [(-hb, M.ridge_y(z, hb), z), (-hb, floor, z), (hb, floor, z), (hb, M.ridge_y(z, hb), z)] + [(x, M.ridge_y(z, x), z) for x in right]
    else:
        pts = [(x, M.ridge_y(z, x), z) for x in xs]
    foot = M.ridge_y(z, half)
    pts += [(half * 0.6, foot - 0.07, z), (-half * 0.6, foot - 0.07, z)]
    return pts


def spine(stand):
    fore = [1.09, 0.80, 0.40, 0.0, -0.40, -0.80, -1.20, -1.60, -2.06]
    aft = [-2.94, -3.30, -3.70, -4.10, -4.50, -4.90, -5.30, -5.50, -5.70]
    bay = [-2.04, -2.50, -2.96]
    bms = [loft([spine_section(z) for z in fore]), loft([spine_section(z) for z in aft]), loft([spine_section(z, True) for z in bay])]
    stand.add('body', 'hull', kit.join(*bms), smooth=50)
    z, half, base, crown = CAN_ROWS[0]                            # the bulkhead behind the seat: a closed wall in the rear arch
    rim = arc(half - 0.012, base - 0.05, crown - 0.012, 24)
    wall = loft([[(x, y, zz) for x, y in rim] for zz in (1.06, 1.104)])
    stand.add('body', 'dark', wall, smooth=40)
    walk_z0, walk_z1, wh = M.WALK                                 # the walkway, broken over the bay
    for a, b in ((walk_z0, BAY[0] + 0.03), (BAY[1] - 0.03, walk_z1)):
        zs = lin(a, b, max(2, int(abs(b - a) / 0.6)))
        secs = []
        for z in zs:
            xs = lin(-wh, wh, 4)
            secs.append([(x, M.ridge_y(z, x) + 0.008, z) for x in xs] + [(wh, M.ridge_y(z, wh) - 0.01, z), (-wh, M.ridge_y(z, -wh) - 0.01, z)])
        stand.add('body', 'walk', loft(secs), smooth=40)
        for s in (1, -1):                                         # its two ink edges
            edge = [(s * (wh + 0.004), M.ridge_y(z, wh + 0.004) + 0.003, z) for z in zs]
            stand.add('body', 'seam', bar_along(edge, 0.008, 0.009, lambda p: (0, 1, 0)), smooth=40)
    spine_surf = lambda u, v, off: Vector((u, M.ridge_y(v, u) + off, v))
    brake = kit.shell(spine_surf, -0.27, 0.27, -1.75, -0.85, depth=0.006, sink=0.006, chamfer=0.003, nu=5, nv=1)
    stand.add('body', 'plate', brake, smooth=40)
    hz = -0.85                                                    # the airbrake's hinge fairing
    fair = kit.cylinder(0.022, 0.40, at=(0, M.ridge_y(hz, 0) - 0.004, hz + 0.01), axis='x', segments=12, bevel=0.0)
    stand.add('body', 'plate', fair, smooth=40)
    for z0, z1 in ((-3.95, -3.35),):                 # two more access panels, each side of the walk
        for s in (1, -1):
            u0, u1 = (0.15, 0.27) if s > 0 else (-0.27, -0.15)
            hw = M.ridge(z1)[1]
            u1c = min(u1, hw * 0.75) if s > 0 else u1
            u0c = u0 if s > 0 else max(u0, -hw * 0.75)
            pan = kit.shell(spine_surf, u0c, u1c, z0, z1, depth=0.0025, sink=0.005, chamfer=0.002, nu=2, nv=1)
            stand.add('body', 'plate', pan, smooth=40)
    # the bay's floor, its boxes and the loom
    floor_y = lambda z: M.ridge_y(z, M.HATCH_SPINE['half']) - 0.08
    fl = kit.box(0.33, 0.012, 0.88, at=(0, floor_y(-2.5) + 0.004, -2.5), bevel=0.002)
    stand.add('body', 'dark', fl, smooth=30)
    for x, z, w, h, d in ((-0.07, -2.25, 0.14, 0.05, 0.22), (0.07, -2.50, 0.12, 0.045, 0.26), (-0.05, -2.75, 0.18, 0.04, 0.16)):
        stand.add('body', 'metal', kit.box(w, h, d, at=(x, floor_y(z) + 0.008 + h / 2, z), bevel=0.0), smooth=30)
    loom = [(0.13, floor_y(-2.1) + 0.02, -2.1), (0.12, floor_y(-2.4) + 0.025, -2.4), (0.13, floor_y(-2.7) + 0.02, -2.7), (0.10, floor_y(-2.9) + 0.02, -2.9)]
    stand.add('body', 'dark', kit.tube(loom, 0.012, segments=6, steps=3), smooth=60)
    # the hatch, shut, then stood open about its port edge
    pz = -2.50
    pivot = (M.HATCH_SPINE['half'], round(M.ridge_y(pz, M.HATCH_SPINE['half']), 3), pz)
    hh = M.HATCH_SPINE['half']
    hatch = kit.shell(spine_surf, -hh + 0.004, hh - 0.004, BAY[1] + 0.004, BAY[0] - 0.004, depth=0.006, sink=0.006, chamfer=0.002, nu=6, nv=2)
    ribs = [kit.box(0.02, 0.02, 0.80, at=(x, M.ridge_y(pz, x) - 0.012, pz), bevel=0.0) for x in (-0.09, 0.09)]
    ribs.append(kit.box(0.30, 0.018, 0.02, at=(0, M.ridge_y(pz, 0) - 0.013, pz), bevel=0.0))
    hinge = kit.cylinder(0.011, 0.84, at=(hh - 0.004, pivot[1], pz), axis='z', segments=10, bevel=0.002)
    for bm in (hatch, *ribs):
        kit.turn(bm, 'z', -M.HATCH_SPINE['open'], about=pivot)
    stand.add('hatch_spine', 'hull', hatch, smooth=40)
    stand.add('hatch_spine', 'plate', kit.join(*ribs), smooth=30)
    stand.add('body', 'metal', hinge, smooth=40)


# ---------------------------------------------------------------------------------------------
# The glass, its frames and hardware.

def glass_rows(rows, base, between=3):
    out = []
    for i in range(len(rows) - 1):
        a, b = rows[i], rows[i + 1]
        for k in range(between + 1):
            s = k / (between + 1)
            ease = 0.5 - 0.5 * math.cos(math.pi * s)
            z = a[0] + (b[0] - a[0]) * s
            half = a[1] + (b[1] - a[1]) * s
            crown = a[2] + (b[2] - a[2]) * (math.sin(math.pi / 2 * s) if b[2] > a[2] else ease)
            out.append((z, half, base(z, half), crown))
    z, half, crown = rows[-1]
    out.append((z, half, base(z, half), crown))
    return out


def arc(half, base, crown, n=12):
    pts = []
    for k in range(n + 1):
        t = -math.pi / 2 + k * math.pi / n
        s, c = math.sin(t), math.cos(t)
        pts.append((half * math.copysign(abs(s) ** (2 / M.BUBBLE), s), base + (crown - base) * abs(c) ** (2 / M.BUBBLE)))
    return pts


def screen_base(z, half):
    t = M.top_at(z, half)
    return min(M.SILL, t if t is not None else M.SILL)


CAN_ROWS = glass_rows(M.CANOPY, lambda z, h: M.SILL, 2)
SCR_ROWS = glass_rows(M.WINDSCREEN, screen_base, 2)


def glass(rows, z_lo, z_hi):
    secs = []
    for z, half, base, crown in rows:
        z = min(max(z, z_lo), z_hi)
        outer = arc(half, base, crown)
        inner = arc(half - 0.008, base, crown - 0.008)
        secs.append([(x, y, z) for x, y in outer] + [(x, y, z) for x, y in reversed(inner)])
    return loft(secs)


def arch(row, z0, z1, out=0.02, under=0.012, n=24):
    z, half, base, crown = row
    pts = arc(half, base, crown, n)
    secs = []
    for i, (x, y) in enumerate(pts):
        a, b = pts[max(0, i - 1)], pts[min(n, i + 1)]
        t = Vector((b[0] - a[0], b[1] - a[1])).normalized()
        nn = Vector((t.y, -t.x))
        if nn.dot(Vector((x, y - base))) < 0:                     # always away from the arch's middle
            nn = -nn
        p = Vector((x, y))
        o, ii = p + nn * out, p - nn * under
        secs.append([(o.x, o.y, z0), (o.x, o.y, z1), (ii.x, ii.y, z1), (ii.x, ii.y, z0)])
    return loft(secs)


def canopy(stand):
    stand.add('canopy', 'glass', glass(CAN_ROWS, 1.10, 3.35), smooth=50)
    rear, front = CAN_ROWS[0], CAN_ROWS[-1]
    frames = [arch(rear, 1.10, 1.155, 0.022, 0.03), arch(front, 3.302, 3.347, 0.02, 0.02)]
    for s in (1, -1):                                             # the base rails
        pts = [(s * (h + 0.004), M.SILL + 0.0, z) for z, h, b, c in CAN_ROWS]
        frames.append(bar_along(pts, 0.045, 0.034, lambda p: (0, 1, 0)))
    stand.add('canopy', 'frame', kit.join(*frames), smooth=60)
    seal = []
    for s in (1, -1):
        pts = [(s * (h + 0.006), M.SILL - 0.012, z) for z, h, b, c in CAN_ROWS]
        seal.append(bar_along(pts, 0.05, 0.0135, lambda p: (0, 1, 0)))
    stand.add('canopy', 'seal', kit.join(*seal), smooth=35)
    hooks = []
    for z in (1.60, 2.45, 3.10):                                  # lock hooks, port rail
        h = M.glass_half(z)
        hooks.append(kit.box(0.022, 0.035, 0.05, at=(h + 0.025, M.SILL + 0.012, z), bevel=0.0))
    stand.add('canopy', 'metal', kit.join(*hooks), smooth=30)


def windscreen(stand):
    stand.add('body', 'glass', glass(SCR_ROWS, 3.35, 4.25), smooth=50)
    frames = [arch(SCR_ROWS[0], 3.351, 3.396, 0.02, 0.02)]
    for s in (1, -1):                                             # base rails on the skin
        pts = [(s * (h + 0.006), b - 0.012, z) for z, h, b, c in SCR_ROWS]
        pts.append((s * 0.02, screen_base(4.30, 0.02) - 0.012, 4.30))
        frames.append(bar_along(pts, 0.04, 0.03, lambda p: (0, 1, 0)))
    stand.add('body', 'frame', kit.join(*frames), smooth=60)
    sills = []                                                    # the opening's sill rails on the body
    for s in (1, -1):
        pts = [(s * (M.glass_half(z) - 0.02), M.SILL - 0.045, z) for z in lin(1.12, 3.35, 8)]
        sills.append(bar_along(pts, 0.08, 0.032, lambda p: (0, 1, 0)))
    stand.add('body', 'frame', kit.join(*sills), smooth=35)
    knuckles = [kit.cylinder(0.024, 0.085, at=(M.CANOPY_HINGE[0] - 0.02, M.SILL + 0.005, z), axis='z', segments=8, bevel=0.0) for z in (1.45, 2.35, 3.20)]
    stand.add('body', 'metal', kit.join(*knuckles), smooth=40)


# ---------------------------------------------------------------------------------------------
# The ladder's well and its door.

def well(stand):
    W = M.WELL
    back = 0.545
    z0, z1, y0, y1 = W['z0'] - 0.01, W['z1'] + 0.01, W['y0'] - 0.01, W['y1'] + 0.01
    zm = (z0 + z1) / 2
    hx = lambda y: M.half_at(zm, y) - 0.006
    ys = lin(y0, y1, 8)
    walls = []
    for zz in (z0, z1):                                           # fore and aft walls
        outline = [(back, y) for y in (y1, y0)] + [(hx(y), y) for y in ys]
        w = kit.extrude(outline, 0.012, bevel=0.0, plane='xy')
        kit.move(w, 0, 0, zz)
        walls.append(w)
    walls.append(kit.box(0.02, y1 - y0, z1 - z0 + 0.01, at=(back + 0.0, (y0 + y1) / 2, zm), bevel=0.0))
    for yy, sgn in ((y0, -1), (y1, 1)):
        xo = hx(yy)
        walls.append(kit.box(xo - back, 0.012, z1 - z0 - 0.004, at=((xo + back) / 2 + 0.002, yy + sgn * 0.0, zm), bevel=0.0))
    stand.add('body', 'well', kit.join(*walls), smooth=30)
    rails = [kit.box(0.018, y1 - y0 - 0.08, 0.03, at=(back + 0.018, (y0 + y1) / 2, z), bevel=0.004) for z in (zm - 0.16, zm + 0.16)]
    stand.add('body', 'metal', kit.join(*rails), smooth=30)


def door(stand):
    W = M.WELL
    gap = 0.004
    z0, z1 = W['z0'] + gap, W['z1'] - gap
    t0, t1 = turn_for_y(2.45, W['y1'] - 0.01 - gap * 1.5), turn_for_y(2.45, W['y0'] + gap * 1.5)
    panel = kit.shell(M.skin, t0, t1, z0, z1, depth=0.003, sink=0.009, chamfer=0.002, nu=8, nv=4)
    stand.add('door', 'hull', panel, smooth=40)
    b0, b1 = turn_for_y(2.45, 2.24), turn_for_y(2.45, 2.02)       # the red band
    band = kit.shell(M.skin, b0, b1, z0 + 0.004, z1 - 0.004, depth=0.0045, sink=0.002, chamfer=0.001, nu=3, nv=3)
    stand.add('door', 'accent', band, smooth=40)
    frame = []                                                    # the inner frame and the latch
    zm = (z0 + z1) / 2
    xi = lambda y: M.half_at(zm, y) - 0.03
    for y in (W['y0'] + 0.06, W['y1'] - 0.08):
        frame.append(kit.box(0.025, 0.03, z1 - z0 - 0.08, at=(xi(y), y, zm), bevel=0.003))
    for z in (z0 + 0.04, z1 - 0.04):
        ys = lin(W['y0'] + 0.06, W['y1'] - 0.08, 4)
        frame.append(bar_along([(xi(y) - 0.0125, y, z) for y in ys], 0.03, 0.025, lambda p: (1, 0, 0)))
    stand.add('door', 'plate', kit.join(*frame), smooth=30)
    latch = kit.box(0.03, 0.08, 0.035, at=(xi(2.13) - 0.01, 2.13, z1 - 0.03), bevel=0.004)
    stand.add('door', 'metal', latch, smooth=30)


# ---------------------------------------------------------------------------------------------
# Small fittings.

def fittings(stand):
    # the nose bay doors each flank: a panel, its outline and four latches
    for s in (1, -1):
        t0, t1 = turn_for_y(5.15, 2.35, s), turn_for_y(5.15, 1.87, s)
        a, b = min(t0, t1), max(t0, t1)
        stand.add('body', 'hull', kit.shell(M.skin, a, b, 4.75, 5.55, depth=0.003, sink=0.006, chamfer=0.002, nu=3, nv=2), smooth=40)
        edges = [shipkit._strip(M.skin, lin(a, b, 4), v, True, 0.004, 0.0035) for v in (4.745, 5.555)]
        edges += [shipkit._strip(M.skin, lin(4.745, 5.555, 4), u, False, 0.004, 0.0035) for u in (a - 0.004, b + 0.004)]
        stand.add('body', 'seam', kit.join(*edges), smooth=60)
        latches = []
        for u, v in ((a + 0.15 * (b - a), 4.80), (a + 0.85 * (b - a), 4.80), (a + 0.15 * (b - a), 5.50), (a + 0.85 * (b - a), 5.50)):
            p, n = M.skin(u, v, 0.0), skin_n(v, u)
            lb = kit.box(0.03, 0.014, 0.008, bevel=0.0)
            shipkit.place(lb, p + n * 0.003, n, (0, 0, 1))
            latches.append(lb)
        stand.add('body', 'metal', kit.join(*latches), smooth=30)
    # the beacon's and the strobe's bosses
    bz = M.LAMPS['beacon'][2]
    stand.add('body', 'dark', kit.cylinder(0.03, 0.03, at=(0, M.ridge_y(bz, 0) + 0.002, bz), segments=12, bevel=0.0), smooth=40)
    sz = M.LAMPS['belly'][2]
    stand.add('body', 'dark', kit.cylinder(0.03, 0.03, at=(0, M.belly_at(sz, 0) - 0.002, sz), segments=12, bevel=0.0), smooth=40)
    # blade antennas: spine and under the nose
    def blade(h, chord):
        return kit.extrude([(chord / 2, 0.0), (-chord / 2, 0.0), (-chord / 2 - h * 0.45, h), (-chord / 2 - h * 0.45 + chord * 0.4, h)], 0.01, bevel=0.002, plane='zy')
    sp = blade(0.16, 0.12)
    kit.move(sp, 0, M.ridge_y(-3.0, 0) - 0.01, -3.0)
    stand.add('body', 'dark', sp, smooth=30)
    bl = blade(0.12, 0.10)
    kit.scale(bl, 1, -1, 1)
    bl = bmesh_fix(bl)
    kit.move(bl, 0, M.belly_at(3.70, 0) + 0.01, 3.70)
    stand.add('body', 'dark', bl, smooth=30)
    # drain masts under the belly aft
    for z in (-5.6, -6.3):
        d = blade(0.07, 0.05)
        kit.scale(d, 1, -1, 1)
        d = bmesh_fix(d)
        kit.move(d, 0, M.belly_at(z, 0) + 0.008, z)
        stand.add('body', 'metal', d, smooth=30)
    # a grille each flank under the sill
    for s, z, y in ((1, 4.05, 2.28), (-1, 3.05, 2.40)):
        g = grille(0.16, 0.09, 4)
        u = turn_for_y(z, y, s)
        shipkit.place_all(g, M.skin(u, z, -0.002), skin_n(z, u), (0, 1, 0))
        stand.add('body', {'frame': 'plate', 'slats': 'metal', 'back': 'dark'}, g, smooth=30)
    # the ground power receptacle, starboard, low
    u = turn_for_y(3.70, 1.62, -1)
    h = small_hatch(0.16, 0.13)
    shipkit.place_all(h, M.skin(u, 3.70, -0.002), skin_n(3.70, u), (0, 1, 0))
    stand.add('body', {'frame': 'plate', 'door': 'hull', 'hardware': 'metal'}, h, smooth=30)


def grille(w, h, slats):
    """A flush vent in the local frame: a frame 6 mm proud, tilted slats, a dark back 3 cm in."""
    f, d = 0.012, 0.006
    bars = [kit.box(w, f, d + 0.01, at=(0, s * (h - f) / 2, d / 2 - 0.005), bevel=0.0) for s in (1, -1)]
    bars += [kit.box(f, h - 2 * f + 0.002, d + 0.01, at=(s * (w - f) / 2, 0, d / 2 - 0.005), bevel=0.0) for s in (1, -1)]
    back = kit.box(w - f, h - f, 0.01, at=(0, 0, -0.03), bevel=0.0)
    pitch = (h - 2 * f) / slats
    blades = []
    for k in range(slats):
        b = kit.box(w - 2 * f + 0.002, 0.004, pitch * 0.95, bevel=0.0)
        kit.turn(b, 'x', 40)
        blades.append(kit.move(b, 0, -(h - 2 * f) / 2 + pitch * (k + 0.5), -0.006))
    return {'frame': kit.join(*bars), 'slats': kit.join(*blades), 'back': back}


def small_hatch(w, h):
    """A small flush hatch in the local frame: a frame ring 4 mm proud, the door inside it 2 mm, a hinge and a latch."""
    f = 0.012
    bars = [kit.box(w, f, 0.012, at=(0, s * (h - f) / 2, -0.002), bevel=0.0) for s in (1, -1)]
    bars += [kit.box(f, h - 2 * f + 0.002, 0.012, at=(s * (w - f) / 2, 0, -0.002), bevel=0.0) for s in (1, -1)]
    door = kit.box(w - 2 * f - 0.004, h - 2 * f - 0.004, 0.008, at=(0, 0, -0.002), bevel=0.0)
    bits = [kit.cylinder(0.005, w * 0.6, at=(0, h / 2 - f * 1.4, 0.004), axis='x', segments=6, bevel=0.0), kit.box(0.03, 0.01, 0.006, at=(0, -h / 2 + f * 1.6, 0.003), bevel=0.0)]
    return {'frame': kit.join(*bars), 'door': door, 'hardware': kit.join(*bits)}


def bmesh_fix(bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


# ---------------------------------------------------------------------------------------------

def build(stand):
    stand.add('body', 'burnt', skin_piece(M.TAIL, M.BURNT), smooth=60)
    stand.add('body', 'burnt', tail_cap(), smooth=20)
    stand.add('body', 'hull', skin_piece(M.BURNT, M.RADOME), smooth=60)
    stand.add('body', 'radome', kit.join(skin_piece(M.RADOME, M.NOSE), nose_tip()), smooth=60)
    for f in (skin_marks, radome_joint, pitot, spine, canopy, windscreen, well, door, fittings):
        f(stand)
