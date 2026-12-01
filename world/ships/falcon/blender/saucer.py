# The Millennium Falcon's saucer, both faces: the lens-shaped main body from the hump at the centre
# out to the two plate lips at the rim, built by world/ships/blender/build.py on node 'hull'.
# One smooth lathe of measures.SECTION in 'hull' (the belly stepped 5 to 6 cm in rings at BELLY_RINGS)
# carries hairline seams laid on it (shipkit.seamed(): radial seams staggered ring to ring, a fifth
# of the upper panels toned 'plate'), grime streaks out from the hub, two narrow faded red strips
# and four darker odd panels; recessed radial service trenches with pipe runs, a raised spine from
# the hub to the notch, six heat vents cut as real pits (dark floor, three thin louvres sunk under
# a sloped collar), five gear wells lined in 'machine', two dark ribbed belly bays, the ramp's
# opening and eight round floodlamps in bezels.
#
# Frame (measures.py): metres, +z the nose, +y up, deck y = 0, +x port. A bearing is the angle
# round the saucer's centre (0, ZC), 0 at the nose, growing toward port; a radius is from there.
#
# For the page:
# - the turret seats: flat discs of radius 1.6 centred on (0, ZC), top face y 4.735 (upper) and
#   bottom face y 1.065 (belly); the turrets stand 5 mm into them.
# - the ramp's opening: measures.HOLE cut from y 1.0 to y 2.75, walls bare 'seam'; the page lines it.
# - the gear wells: at each of measures.LEGS, 0.5 m deep along the belly's normal, opening
#   measures.WELL, floor 'machine'.
# - free flat faces for markings: the spine's top plates on bearing 0, middle about (0, 4.5, 2.0),
#   0.9 m wide, 1.6 to 2.0 m long each, facing up; the two belly hatches' doors (see HATCHES_BELLY).
import math
import random

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M
import trim

TAU = math.tau
SEGMENTS = 56                                                   # round the body (the lips, 56 sides, make the silhouette)
BELLY_RINGS = [(2.6, 0.05), (5.45, -0.06), (9.03, -0.11)]   # (outer radius, offset): each belly ring stands this far proud of SECTION (minus: sunk), so the belly steps 5 to 6 cm at 2.6, 4.15 and 5.45 and the lip stands 11 cm proud
STEP_RUN = 0.04                                                 # each step's chamfer, along the radius
LIP_IN = 8.95                                                   # the lips' inner edge: a raised band from here out to RIM
TRENCH_W = 0.4                                                  # the deck trenches' width
TRENCH_D = 0.08                                                 # and depth
TRENCH_SPAN = (2.5, 8.9)                                        # radii they run between: from just outside the hub's hatch ring to the lip
SPINE_HALF = 0.8                                                # the spine's half width
SPINE_SPAN = (1.66, 7.92)                                       # radii it runs between, on bearing 0
LAMPS = [(0.32, 4.6), (-0.32, 4.6), (1.25, 5.05), (-1.1, 3.4), (2.45, 4.9), (-2.45, 4.9), (2.95, 3.0), (-2.9, 3.0)]  # (bearing, radius) of the belly's floodlamps
BAYS = [(1.75, 4.6, 1.3), (-2.6, 3.2, 1.0)]                     # (bearing, radius, half length round the saucer) of the dark ribbed belly bays
HATCHES_BELLY = []                                              # (bearing, radius) of the belly's access hatches: none, for the budget
GRILLES = [(2.6, 4.2)]                                          # (bearing, radius) of small grilles on the upper deck
ACCENTS = [(0.36, 2.45, 3.25, 0.24), (-0.38, 2.6, 3.4, 0.22), (1.0, 2.6, 3.5, 0.3), (1.3, 3.6, 4.5, 0.28)]   # (bearing, r0, r1, half width) of the faded red panels, forward of the turret and to port
ODD_PANELS = 0                                                  # small darker 'plate' panels scattered over the upper face, at most 1.2 m
PITS = [(1.25, 5.2), (-1.05, 4.6), (math.pi + 0.32, 3.3), (math.pi - 0.36, 3.3)]   # (bearing, radius) of the equipment pits in the upper face
PIT = (0.4, 0.25, 0.1)                                          # a pit's half opening round the saucer and along the radius, and its depth
LIP_JOINT = 3.0                                                 # the plate lips' butt joints, about this far apart round the rim
STREAKS = 14                                                    # grime streaks running out from the hub


def slope(r):
    e = 0.01
    return (M.half_at(r + e) - M.half_at(r - e)) / (2 * e)


def normal(a, r, side):
    """The outward normal of a face (side 1 upper, -1 belly) at bearing a, radius r."""
    s = slope(r)
    return Vector((-s * math.sin(a), side, -s * math.cos(a))).normalized()


def face(side):
    """surface(u, v, off) on a face: u a bearing, v a radius, off along the normal."""
    return lambda u, v, off: Vector(M.on_face(u, v, side, 0.0)) + normal(u, v, side) * off


def radial(a):
    return (math.sin(a), 0.0, math.cos(a))


def put(bm, a, r, side, off=0.0):
    """Places a shape built in the local frame (x round the saucer, y out along the radius, z out of
    the face) on a face at bearing a, radius r, raised off."""
    n = normal(a, r, side)
    at = Vector(M.on_face(a, r, side, 0.0)) + n * (off + step(side, r))
    return shipkit.place(bm, at, n, radial(a))


def put_all(shapes, a, r, side, off=0.0):
    for bm in shapes.values():
        put(bm, a, r, side, off)
    return shapes


def xz_of(a, r):
    return M.pol(a, r)


# ---------------------------------------------------------------------------------------------
# Cutters: each a closed solid and a footprint test in plan (x, z).

def in_poly(x, z, poly):
    inside = False
    for (x0, z0), (x1, z1) in zip(poly, poly[1:] + poly[:1]):
        if (z0 > z) != (z1 > z) and x < x0 + (x1 - x0) * (z - z0) / (z1 - z0):
            inside = not inside
    return inside


def local_rect(a, r, hu, hv, margin):
    """Footprint of a rectangle hu round the saucer by hv along the radius, centred at (a, r)."""
    cx, cz = xz_of(a, r)
    t = (math.cos(a), -math.sin(a))
    o = (math.sin(a), math.cos(a))
    def test(x, z):
        dx, dz = x - cx, z - cz
        return abs(dx * t[0] + dz * t[1]) < hu + margin and abs(dx * o[0] + dz * o[1]) < hv + margin
    return test


def cutters():
    """{'top': [(solid maker, test)], 'belly': [...], 'lips': [...]}."""
    top, belly, lips = [], [], []
    for b in M.VENTS:
        a = math.pi + b
        cx, cz = xz_of(a, M.VENT_AT)
        make = (lambda a=a: put(disc(M.VENT_R, 0.45, -0.13, 24), a, M.VENT_AT, 1))   # a clean lathe: a cylinder of bevel 0 has doubled rings and the boolean skipped it
        top.append((make, lambda x, z, cx=cx, cz=cz: math.hypot(x - cx, z - cz) < M.VENT_R + 0.06))
    for a, r in PITS:
        make = (lambda a=a, r=r: put(kit.box(2 * PIT[0], 2 * PIT[1], 0.4, at=(0, 0, 0.2 - PIT[2]), bevel=0.0), a, r, 1))
        top.append((make, local_rect(a, r, PIT[0], PIT[1], 0.05)))
    for name, (x, z) in M.LEGS.items():
        a, r = math.atan2(x, z - M.ZC), M.radius_of(x, z)
        make = (lambda a=a, r=r: put(kit.box(2 * M.WELL[0], 2 * M.WELL[1], 0.8, at=(0, 0, 0.15), bevel=0.0), a, r, -1))
        belly.append((make, local_rect(a, r, M.WELL[0], M.WELL[1], 0.05)))
    for a, r, hu in BAYS:
        make = (lambda a=a, r=r, hu=hu: put(kit.box(2 * hu, 0.56, 0.4, at=(0, 0, 0.08), bevel=0.0), a, r, -1))
        belly.append((make, local_rect(a, r, hu, 0.28, 0.05)))
    hole = [tuple(p) for p in M.HOLE]
    def hole_solid():
        outline = hole[::-1] if sum((x1 - x0) * (z1 + z0) for (x0, z0), (x1, z1) in zip(hole, hole[1:] + hole[:1])) > 0 else hole
        return kit.extrude(outline, 1.75, bevel=0.0, plane='xz', at=(0, 1.0 + 0.875, 0))
    belly.append((hole_solid, lambda x, z: in_poly(x, z, hole) or any(math.hypot(x - px, z - pz) < 0.05 for px, pz in hole)))
    lips.append(hole_solid)
    notch = lambda: kit.box(2 * M.NOTCH_HALF + 0.02, 3.0, 3.0, at=(0, M.MID, M.ZC + M.NOTCH + 1.5), bevel=0.0)
    lips.append(notch)
    return {'top': top, 'belly': belly, 'lips': lips, 'notch': notch}


# ---------------------------------------------------------------------------------------------
# The body: one smooth lathe at the true skin, the belly stepped in rings at BELLY_RINGS.

def step(side, r):
    """How far the face stands proud of SECTION at radius r: the belly's inner rings step down."""
    if side > 0:
        return 0.0
    for at, h in BELLY_RINGS:
        if r < at:
            return h
    return 0.0


def profile_rs(side):
    """The radii the body's profile has points at on a face (the seams' grid along the radius)."""
    rs = [p[0] for p in M.SECTION if p[0] < M.GROOVE] + [M.GROOVE]
    if side < 0:
        for at, _ in BELLY_RINGS:
            rs += [at - STEP_RUN, at]
    return sorted(set(rs))


def body(cut):
    top = [(r, M.MID + M.half_at(r)) for r in profile_rs(1)]
    bottom = []
    for r in profile_rs(-1):
        bottom.append((r, M.MID - M.half_at(r) - step(-1, r)))
    bm = kit.move(kit.lathe(bottom + top[::-1], segments=SEGMENTS), z=M.ZC)
    bm = cut_all(bm, [make() for make, _ in cut['top']])        # the vents first, on the clean lathe
    pieces = [make() for make, _ in cut['belly']] + [cut['notch']()]
    for a in M.DECK_RUNS:                                       # the deck's recessed service runs
        pieces.append(trench_solid(face(1), a))
    return cut_all(bm, pieces)


def cut_all(bm, pieces):
    """kit.carve with every piece: the boolean leaves the first solid of a join uncut, so a spare
    box far off the ship goes first."""
    spare = kit.box(0.1, 0.1, 0.1, at=(0.0, -40.0, 0.0), bevel=0.0)
    return kit.carve(bm, kit.join(spare, *pieces))


def disc(r, h, z0, segments=16):
    """A plain closed disc in the local frame, r across, from z0 out to z0 + h."""
    return shipkit.aim(kit.lathe([(0.0, z0), (r, z0), (r, z0 + h), (0.0, z0 + h)], segments), '+z')


def ring(r_out, r_in, h, z0, segments=20, lip=None):
    """A closed ring in the local frame; given lip, a sloped collar: its inner wall upright, its top
    edge lip out from it."""
    prof = [(r_in, z0), (r_out, z0), (r_in + lip, z0 + h)] if lip else [(r_in, z0), (r_out, z0), (r_out, z0 + h), (r_in, z0 + h)]
    bm = kit.lathe(prof, segments, closed=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return shipkit.aim(bm, '+z')


def trench_rs():
    """The radii a trench's sections stand at: the profile's own breaks and about every 0.8 m."""
    r0, r1 = TRENCH_SPAN
    rs = [r0, r1] + [p[0] for p in M.SECTION if r0 < p[0] < r1] + [r0 + (r1 - r0) * k / 4 for k in range(1, 4)]
    return sorted(set(round(r, 4) for r in rs))


def trench_solid(surf, a, w=TRENCH_W / 2, lo=-TRENCH_D, hi=0.3):
    """A closed strip w either side of bearing a (in metres, not bearing), from lo to hi off the face."""
    bm = bmesh.new()
    rows = []
    for r in trench_rs():
        rows.append([surf(a + s * w / r, r, off) for s in (-1, 1) for off in (lo, hi)])
    sec = []
    for pts in rows:                                            # (left low, left high, right low, right high) as a ring
        sec.append([bm.verts.new(pts[0]), bm.verts.new(pts[2]), bm.verts.new(pts[3]), bm.verts.new(pts[1])])
    for s0, s1 in zip(sec, sec[1:]):
        for i in range(4):
            bm.faces.new((s0[i], s0[(i + 1) % 4], s1[(i + 1) % 4], s1[i]))
    bm.faces.new(sec[0])
    bm.faces.new(sec[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def lips(cut):
    out = []
    for side in (1, -1):
        y_in = M.MID + side * M.BAND
        def y(r, extra=0.0):
            return M.MID + side * (M.half_at(r) + 0.012 + extra)
        e = 0.06                                            # the plate edge seen from the side
        c = 0.16                                            # the face slopes down this far in to it
        prof = [(LIP_IN, y_in), (M.RIM, y_in), (M.RIM, y_in + side * e), (M.RIM - c, y(M.RIM - c) - side * 0.01), (LIP_IN, y(LIP_IN))]
        if side < 0:
            prof = prof[::-1]
        bm = kit.lathe(prof, segments=56, closed=True)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        kit.move(bm, z=M.ZC)
        rng = random.Random(31 if side > 0 else 32)
        notches = []
        for k in range(4):                                  # square notches broken into the plate edge
            a = TAU * (k + rng.uniform(0.2, 0.8)) / 7
            w = rng.uniform(0.15, 0.4)
            d = rng.uniform(0.07, 0.15)
            cx, cz = xz_of(a, M.RIM)
            bx = kit.box(w, 0.5, 2 * d, at=(0, M.MID + side * (M.BAND + 0.04 + 0.25), 0), bevel=0.0)
            kit.turn(bx, 'y', math.degrees(a))
            notches.append(kit.move(bx, cx, 0, cz))
        bm = cut_all(bm, [make() for make in cut['lips']])
        notched = cut_all(bm.copy(), notches)
        if len(notched.faces) > len(bm.faces) // 2:         # a failed boolean leaves the plain lip rather than nothing
            bm = notched
        out.append(bm)
    return kit.join(*out)


def lip_joints(stand):
    """Butt joints across both plate lips about LIP_JOINT apart: dark ribbons 2.8 cm wide laid 3 mm
    proud over the lip's top, its chamfer and its outer edge, like the seams (sheets seen from outside)."""
    out = []
    n = round(TAU * M.RIM / LIP_JOINT)
    for side in (1, -1):
        rng = random.Random(61 if side > 0 else 62)
        y_in = M.MID + side * M.BAND
        c, e, lift, hw = 0.16, 0.06, 0.003, 0.014
        prof = [(LIP_IN + 0.02, M.MID + side * (M.half_at(LIP_IN + 0.02) + 0.012 + lift)),
                (M.RIM - c, M.MID + side * (M.half_at(M.RIM - c) + 0.002 + lift)),
                (M.RIM + lift, y_in + side * (e - 0.004)),
                (M.RIM + lift, y_in + side * 0.012)]
        for k in range(n):
            a = TAU * (k + rng.uniform(-0.2, 0.2)) / n
            if abs(math.sin(a)) * M.RIM < M.NOTCH_HALF + 0.6 and math.cos(a) > 0:
                continue                                    # the notch between the mandibles
            bm = bmesh.new()
            rows = []
            for r, y in prof:
                ab = hw / r
                rows.append([bm.verts.new((r * math.sin(a + s), y, M.ZC + r * math.cos(a + s))) for s in (-ab, ab)])
            for p, q in zip(rows, rows[1:]):
                f = bm.faces.new((p[0], p[1], q[1], q[0]))
                f.normal_update()
                mid = sum((v.co for v in f.verts), Vector()) / 4
                outward = Vector((math.sin(a), 0.0, math.cos(a))) * 0.5 + Vector((0.0, side, 0.0))
                if f.normal.dot(outward) < 0:
                    f.normal_flip()
            out.append(bm)
    stand.add('hull', 'seam', kit.join(*out))


# ---------------------------------------------------------------------------------------------
# The skin's seams, tones and the few odd panels.

def keep_out(side):
    """Tests in plan (x, z) of where no seam lies: the holes, the trenches, the spine, the seats."""
    tests = [t for _, t in cutters()['top' if side > 0 else 'belly']]
    tests.append(lambda x, z: abs(x) < M.NOTCH_HALF + 0.03 and M.radius_of(x, z) > M.NOTCH - 0.1 and z > M.ZC)
    tests.append(lambda x, z: M.radius_of(x, z) < 1.64)
    if side > 0:
        r0, r1 = TRENCH_SPAN
        for a in M.DECK_RUNS:
            tests.append(lambda x, z, a=a: r0 - 0.05 < M.radius_of(x, z) < r1 + 0.05
                         and abs((math.atan2(x, z - M.ZC) - a + math.pi) % TAU - math.pi) * M.radius_of(x, z) < TRENCH_W / 2 + 0.012)
        tests.append(lambda x, z: abs(x) < SPINE_HALF - 0.02 and SPINE_SPAN[0] + 0.05 < z - M.ZC < SPINE_SPAN[1] - 0.05)
    return tests


def drop(bm, tests):
    """Deletes the faces of a sheet with its middle or a corner over a hole."""
    gone = []
    for f in bm.faces:
        pts = [f.calc_center_median()] + [v.co for v in f.verts]
        if any(t(p.x, p.z) for p in pts for t in tests):
            gone.append(f)
    if gone:
        bmesh.ops.delete(bm, geom=gone, context='FACES')
    return bm


def skin_surface(side):
    """The body's own face as surface(u, v, off): u a bearing, v a radius, off along the normal."""
    def surf(u, v, off):
        base = Vector(M.on_face(u, v, side, step(side, v)))
        return base + normal(u, v, side) * off
    return surf


def seams(stand, side, seed):
    us = [TAU * k / SEGMENTS for k in range(SEGMENTS)]
    vs = profile_rs(side)
    vs = sorted(set(vs + [1.62 + 1.6 * k for k in range(5)]))    # lines between the profile's own, on its flat faces: small cells to clear the holes by
    v1 = LIP_IN - 0.03
    if side > 0:
        size, width = (1.0, 0.85), 0.027                    # a seam about every 0.6 m, wide enough to read from the high stand
    else:
        size, width = (2.6, 2.2), 0.022
    tones = 0.0                                             # the odd panels are laid one by one (accents())
    s = shipkit.seamed(skin_surface(side), 0.0, TAU, 1.62, v1, grid=(us, vs), panel_size=size, width=width,
                       seed=seed, stagger=0.45, jitter=0.4, tones=tones)
    tests = keep_out(side)
    stand.add('hull', {'seams': 'plate', 'tones': 'plate', 'rivets': 'metal'},
              {k: drop(bm, tests) for k, bm in s.items() if len(bm.faces)})


def top_free(a, r, hu, hv, margin=0.08):
    """Whether a panel hu round the saucer by hv along the radius at (a, r) on the upper face clears
    every hole, trench, the spine, the hub's hatch ring, the vents and the dish."""
    test = local_rect(a, r, hu, hv, 0.0)
    if r - hv < 1.9 or r + hv > LIP_IN - 0.1:
        return False
    cx, cz = xz_of(a, r)
    t = (math.cos(a), -math.sin(a))
    o = (math.sin(a), math.cos(a))
    pts = [(cx + t[0] * hu * i + o[0] * hv * j, cz + t[1] * hu * i + o[1] * hv * j) for i in (-1, 0, 1) for j in (-1, 0, 1)]
    tests = keep_out(1)
    tests.append(lambda x, z: abs(x) < SPINE_HALF + margin and z > M.ZC)
    dx, dz = xz_of(*M.DISH_AT)
    tests.append(lambda x, z: math.hypot(x - dx, z - dz) < 0.9)
    for k in range(6):
        hx, hz = xz_of(TAU * (k + 0.5) / 6, 2.1)
        tests.append(lambda x, z, hx=hx, hz=hz: math.hypot(x - hx, z - hz) < 0.5)
    for b in M.VENTS:
        vx, vz = xz_of(math.pi + b, M.VENT_AT)
        tests.append(lambda x, z, vx=vx, vz=vz: math.hypot(x - vx, z - vz) < M.VENT_R + 0.25)
    for pa, pr in PITS:
        tests.append(local_rect(pa, pr, PIT[0], PIT[1], margin))
    return not any(t(x, z) for x, z in pts for t in tests)


def accents(stand):
    """Three or four faded red panels forward of the turret and to port, and a dozen small darker
    'plate' panels scattered over the face, none over 1.2 m."""
    surf = face(1)
    out = {'accent': [], 'plate': []}
    taken = []
    for a, r0, r1, hw in ACCENTS:
        if top_free(a, (r0 + r1) / 2, hw, (r1 - r0) / 2, 0.0):
            out['accent'].append(shipkit.panel(surf, a - hw / r0, a + hw / r0, r0, r1, depth=0.006, sink=0.02, nu=2, nv=2, closed=True))
            taken.append(xz_of(a, (r0 + r1) / 2))
    rng = random.Random(71)
    tries = 0
    while len(out['plate']) < ODD_PANELS and tries < 800:
        tries += 1
        a, r = rng.uniform(0, TAU), rng.uniform(2.4, 8.4)
        hu, hv = rng.uniform(0.25, 0.6), rng.uniform(0.25, 0.55)
        x, z = xz_of(a, r)
        if any(math.hypot(x - px, z - pz) < 2.2 for px, pz in taken) or not top_free(a, r, hu, hv):
            continue
        taken.append((x, z))
        out['plate'].append(shipkit.panel(surf, a - hu / r, a + hu / r, r - hv, r + hv, depth=rng.choice((0.006, 0.01)), sink=0.02, nu=2, nv=2, closed=True))
    for paint, bms in out.items():
        if bms:
            stand.add('hull', paint, kit.join(*bms))


def pits(stand):
    """Each equipment pit: a 'machine' tray lining it with a framed lip 1.2 cm proud, a closed floor
    carrying a pump body, two junction boxes and a short pipe across."""
    hu, hv, d = PIT
    trays, gear, pipes = [], [], []
    rng = random.Random(81)
    for a, r in PITS:
        tray = kit.box(2 * hu + 0.1, 2 * hv + 0.1, d + 0.032, at=(0, 0, -(d + 0.02) / 2 + 0.006), bevel=0.0)
        tray = kit.carve(tray, kit.box(2 * hu, 2 * hv, 0.4, at=(0, 0, 0.2 - d + 0.02), bevel=0.0))
        trays.append(put(tray, a, r, 1))
        for k, x in enumerate((0.18, 0.31)):
            h = rng.uniform(0.05, 0.07)
            gear.append(put(kit.box(0.1, rng.uniform(0.18, 0.3), h, at=(x, (-1) ** k * 0.06, -d + 0.02 + h / 2 - 0.005), bevel=0.006), a, r, 1))
        run = shipkit.pipe_run([tuple(Vector(p)) for p in ((-hu + 0.005, -0.15, -d + 0.06), (hu - 0.005, -0.15, -d + 0.06))], 0.03, clamp_every=10.0, segments=6, steps=1)
        pipes.append(put(run['pipe'], a, r, 1))
    stand.add('hull', 'machine', kit.join(*trays, *gear))
    stand.add('hull', 'metal', kit.join(*pipes))


def belly_panels(stand):
    """Eleven sector panels 3 cm proud on the belly rings, radiating from the turret ring: closed
    relief over the seams, clear of the wells, bays, hatch, lamps and the ramp's opening."""
    surf = skin_surface(-1)
    tests = keep_out(-1)
    for a, r in LAMPS + HATCHES_BELLY:
        lx, lz = xz_of(a, r)
        tests.append(lambda x, z, lx=lx, lz=lz: math.hypot(x - lx, z - lz) < 0.6)
    rings = [(2.65, 4.1), (4.2, 5.4), (1.7, 2.55)]
    rng = random.Random(91)
    out = []
    tries = 0
    while len(out) < 11 and tries < 600:
        tries += 1
        r0, r1 = rings[len(out) % 3] if tries < 400 else rng.choice(rings[:2])
        r0 += rng.uniform(0.0, 0.15)
        r1 -= rng.uniform(0.0, 0.15)
        a = rng.uniform(0, TAU)
        span = rng.uniform(0.9, 1.7) / ((r0 + r1) / 2)
        pts = [xz_of(a + span * i / 4, r0 + (r1 - r0) * j / 3) for i in range(-2, 3) for j in range(4)]
        if any(t(x, z) for x, z in pts for t in tests):
            continue
        nu = max(2, math.ceil(span * r1 / 0.6))
        tests.append(lambda x, z, a=a, span=span, r0=r0, r1=r1: r0 - 0.15 < M.radius_of(x, z) < r1 + 0.15
                     and abs((math.atan2(x, z - M.ZC) - a + math.pi) % TAU - math.pi) < span / 2 + 0.15 / max(1.0, r0))
        out.append(shipkit.panel(surf, a - span / 2, a + span / 2, r0, r1, depth=0.03, sink=0.03, nu=nu, nv=2, closed=True))
    if out:
        stand.add('hull', 'hull', kit.join(*out))


def streaks(stand):
    """Grime: thin darker sheets running out from the hub along the upper face, flush-laid 1 mm
    over the skin (under the seams' height so the seams still read)."""
    rng = random.Random(51)
    surf = face(1)
    out = []
    for k in range(STREAKS):
        a = TAU * (k + rng.uniform(0.1, 0.9)) / STREAKS
        if any(abs((a - t + math.pi) % TAU - math.pi) < 0.1 for t in M.DECK_RUNS) or abs((a + math.pi) % TAU - math.pi) < 0.2:
            continue
        r0 = rng.uniform(1.8, 2.6)
        r1 = r0 + rng.uniform(1.6, 3.6)
        hw = rng.uniform(0.06, 0.16)
        bm = bmesh.new()
        n = 5
        rows = []
        for i in range(n + 1):
            r = r0 + (r1 - r0) * i / n
            w = hw * (1 - 0.7 * i / n)
            rows.append([bm.verts.new(surf(a + s * w / r, r, 0.0012)) for s in (-1, 1)])
        for p, q in zip(rows, rows[1:]):
            bm.faces.new((p[0], q[0], q[1], p[1]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if sum(f.normal.y for f in bm.faces) < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        out.append(bm)
    bm = drop(kit.join(*out), keep_out(1))
    stand.add('hull', 'plate', bm)


def depth_at(plates, a, r):
    return 0.0


def vents(stand):
    """Each vent a real pit: a dark floor, three thin louvres sunk well below a raised collar."""
    floors, louvres, seats = [], [], []
    for b in M.VENTS:
        a = math.pi + b
        floors.append(put(disc(M.VENT_R + 0.05, 0.06, -0.18, 12), a, M.VENT_AT, 1))   # its edge is under the skin: 12 sides do
        for k in range(3):
            x = -M.VENT_R + 2 * M.VENT_R * (k + 0.5) / 3
            chord = 2 * math.sqrt(max(0.0, (M.VENT_R + 0.01) ** 2 - x ** 2))
            blade = kit.box(0.014, chord, 0.05, bevel=0.0)
            kit.turn(blade, 'y', 25)
            louvres.append(put(kit.move(blade, x, 0, -0.1), a, M.VENT_AT, 1))
        seats.append(put(ring(M.VENT_R + 0.16, M.VENT_R - 0.005, 0.16, -0.05, 16, lip=0.035), a, M.VENT_AT, 1, 0.004))   # a raised collar
    stand.add('hull', 'dark', kit.join(*floors))
    stand.add('hull', 'heat', kit.join(*louvres))
    stand.add('hull', 'metal', kit.join(*seats))


def wells(stand):
    liners, frames, ribs, bolts = [], [], [], []
    hu, hv = M.WELL
    for name, (x, z) in M.LEGS.items():
        a, r = math.atan2(x, z - M.ZC), M.radius_of(x, z)
        tray = kit.box(2 * hu + 0.08, 2 * hv + 0.08, 0.52, at=(0, 0, -0.29), bevel=0.0)
        tray = kit.carve(tray, kit.box(2 * hu, 2 * hv, 0.6, at=(0, 0, 0.0), bevel=0.0))
        liners.append(put(tray, a, r, -1))
        lo = M.MID - M.half_at(r + hv + 0.1)
        proud = max(0.012, min(0.045, lo - M.CLEAR - 0.003))
        f = 0.08
        bars = [kit.box(2 * hu + 2 * f, f, proud + 0.06, at=(0, s * (hv + f / 2 - 0.01), (proud - 0.06) / 2), bevel=0.0) for s in (-1, 1)]
        bars += [kit.box(f, 2 * hv, proud + 0.06, at=(s * (hu + f / 2 - 0.01), 0, (proud - 0.06) / 2), bevel=0.0) for s in (-1, 1)]
        frames.append(put(kit.join(*bars), a, r, -1))
        for k in (-1, 1):
            ribs.append(put(kit.box(2 * hu + 0.02, 0.06, 0.1, at=(0, k * hv * 0.45, -0.45), bevel=0.0), a, r, -1))
        ribs.append(put(kit.box(0.08, 2 * hv + 0.02, 0.07, at=(hu * 0.55, 0, -0.46), bevel=0.0), a, r, -1))
        for s in (-1, 1):                                   # a bolt at each corner of the frame
            for bx in (-hu - f / 2, hu + f / 2):
                bolts.append(put(kit.box(0.035, 0.035, 0.02, at=(bx, s * (hv + f / 2), proud + 0.004), bevel=0.0), a, r, -1))
    stand.add('hull', 'machine', kit.join(*liners, *ribs))
    stand.add('hull', 'plate', kit.join(*frames))
    stand.add('hull', 'metal', kit.join(*bolts))


def bays(stand):
    floors, ribs, frames = [], [], []
    for a, r, hu in BAYS:
        floors.append(put(kit.box(2 * hu + 0.04, 0.6, 0.06, at=(0, 0, -0.15), bevel=0.0), a, r, -1))
        n = int(hu / 0.22)
        for k in range(n + 1):
            x = -hu + 0.1 + (2 * hu - 0.2) * k / n
            ribs.append(put(kit.box(0.04, 0.6, 0.1, at=(x, 0, -0.09), bevel=0.0), a, r, -1))
        f = 0.05
        bars = [kit.box(2 * hu + 2 * f, f, 0.05, at=(0, s * (0.28 + f / 2 - 0.008), 0.0), bevel=0.0) for s in (-1, 1)]
        bars += [kit.box(f, 0.56, 0.05, at=(s * (hu + f / 2 - 0.008), 0, 0.0), bevel=0.0) for s in (-1, 1)]
        frames.append(put(kit.join(*bars), a, r, -1))
    stand.add('hull', 'dark', kit.join(*floors))
    stand.add('hull', 'machine', kit.join(*ribs))
    stand.add('hull', 'plate', kit.join(*frames))


def hole_edge(stand):
    """Bolt rows along the ramp opening's long edges."""
    bolts = []
    hole = [Vector((x, 0, z)) for x, z in M.HOLE]
    for p0, p1 in ((hole[0], hole[1]), (hole[3], hole[2])):
        d = (p1 - p0)
        out = (p0 - (hole[0] + hole[1] + hole[2] + hole[3]) / 4)
        across = Vector((-d.z, 0, d.x)).normalized()
        if across.dot(out) < 0:
            across = -across
        for k in range(7):
            q = p0 + d * (k + 0.5) / 7 + across * 0.1
            y = M.belly_at(q.x, q.z)
            bolts.append(kit.box(0.04, 0.03, 0.04, at=(q.x, y + 0.006, q.z), bevel=0.0))
    stand.add('hull', 'metal', kit.join(*bolts))


def lamps(stand, plates):
    lights, bezels = [], []
    for a, r in LAMPS:
        lights.append(put(disc(0.12, 0.05, -0.035, 12), a, r, -1))
        bezels.append(put(ring(0.2, 0.115, 0.06, -0.03, 12, lip=0.025), a, r, -1))
    stand.add('hull', 'lamp', kit.join(*lights))
    stand.add('hull', 'metal', kit.join(*bezels))


def hatches(stand, top_plates, belly_plates):
    parts = {'frame': [], 'door': [], 'hardware': []}
    for k in range(6):
        a = TAU * (k + 0.5) / 6
        r = 2.1
        parts['door'].append(put(kit.box(0.55, 0.42, 0.05, at=(0, 0, 0.0), bevel=0.0), a, r, 1, depth_at(top_plates, a, r)))
    for a, r in HATCHES_BELLY:
        h = shipkit.hatch(0.9, 0.7, latches=2)
        put_all(h, a, r, -1, depth_at(belly_plates, a, r))
        for role, bm in h.items():
            parts[role].append(bm)
    paints = {'frame': 'plate', 'door': 'plate', 'hardware': 'metal'}
    for role, bms in parts.items():
        if bms:
            stand.add('hull', paints[role], kit.join(*bms))


def grilles(stand, plates):
    parts = {'frame': [], 'slats': [], 'back': []}
    for a, r in GRILLES:
        g = shipkit.grille(0.7, 0.4, slats=6)
        put_all(g, a, r, 1, depth_at(plates, a, r))
        for role, bm in g.items():
            parts[role].append(bm)
    paints = {'frame': 'plate', 'slats': 'heat', 'back': 'dark'}
    for role, bms in parts.items():
        stand.add('hull', paints[role], kit.join(*bms))


def trenches(stand):
    """Each deck trench lined with a closed 'machine' floor, ribs across it about every 0.7 m, a
    pipe along it (two in two of them) in clamps and a few junction boxes standing to the skin."""
    surf = face(1)
    rng = random.Random(41)
    liners, ribs, boxes, pipes, clamps = [], [], [], [], []
    r0, r1 = TRENCH_SPAN
    for i, a in enumerate(M.DECK_RUNS):
        liners.append(trench_solid(surf, a, TRENCH_W / 2 - 0.004, -TRENCH_D - 0.03, -TRENCH_D + 0.012))
        r = r0 + 0.35
        while r < r1 - 0.2:
            ribs.append(put(kit.box(TRENCH_W - 0.012, 0.05, 0.05, at=(0, 0, -TRENCH_D + 0.03), bevel=0.0), a, r, 1))
            r += rng.uniform(1.5, 1.9)
        for s in (-0.07,):
            pts = [tuple(surf(a + s / r, r, -TRENCH_D + 0.052)) for r in (r0 + 0.15, 4.6, 6.2, 7.6, r1 - 0.15)]
            run = shipkit.pipe_run(pts[::2], 0.04, clamp_every=3.2, segments=6, steps=1)
            pipes.append(run['pipe'])
            clamps.append(run['clamps'])
        r = r0 + 0.8
        while r < r1 - 0.8:                                 # junction boxes on the open side of the pipe
            ln = rng.uniform(0.25, 0.5)
            hgt = TRENCH_D - rng.uniform(0.01, 0.03)
            bx = kit.box(0.11, ln, hgt + 0.02, at=(0.1, 0, -TRENCH_D + 0.012 + (hgt + 0.02) / 2 - 0.02), bevel=0.0)
            boxes.append(put(bx, a, r + ln / 2, 1))
            r += ln + rng.uniform(1.2, 2.2)
    stand.add('hull', 'machine', kit.join(*liners, *ribs, *clamps))
    stand.add('hull', 'plate', kit.join(*boxes))
    stand.add('hull', 'metal', kit.join(*pipes))


def detail_layer(stand, plates, seed):
    """A second layer of smaller raised panels, strips and hatch plates over the base plating,
    densest near the hub and beside the trenches."""
    rng = random.Random(seed)
    vents = [M.pol(math.pi + b, M.VENT_AT) for b in M.VENTS]
    keep = {'hull': [], 'plate': []}
    placed = []
    def free(a, r, hu, hv):
        x, z = M.pol(a, r)
        if r < 1.85 or r > 8.7:
            return False
        if abs(math.sin(a) * r) < SPINE_HALF + hu + 0.1 and math.cos(a) > 0:
            return False
        if any(math.hypot(x - vx, z - vz) < M.VENT_R + 0.35 + max(hu, hv) for vx, vz in vents):
            return False
        if any(abs((a - t + math.pi) % TAU - math.pi) * r < TRENCH_W / 2 + hu + 0.04 for t in M.DECK_RUNS):
            return False
        if abs(r - 2.1) < 0.4 and any(abs((a - TAU * (k + 0.5) / 6 + math.pi) % TAU - math.pi) * r < 0.5 for k in range(6)):
            return False
        return all(math.hypot(x - px, z - pz) > max(hu, hv) + ps for px, pz, ps in placed)
    tries = 0
    while len(placed) < 18 and tries < 3000:
        tries += 1
        if rng.random() < 0.45:                             # beside a trench
            t = rng.choice(M.DECK_RUNS)
            r = rng.uniform(3.1, 8.5)
            hu, hv = rng.uniform(0.1, 0.18), rng.uniform(0.2, 0.5)
            a = t + rng.choice((-1, 1)) * (TRENCH_W / 2 + hu + rng.uniform(0.05, 0.25)) / r
        else:                                               # round the hub, thinning outward
            r = 1.9 + abs(rng.gauss(0, 1.8))
            a = rng.uniform(0, TAU)
            hu, hv = rng.uniform(0.12, 0.35), rng.uniform(0.1, 0.3)
        if not free(a, r, hu, hv):
            continue
        x, z = M.pol(a, r)
        placed.append((x, z, max(hu, hv)))
        h = rng.choice((0.025, 0.035, 0.05))
        d = depth_at(plates, a, r)
        bm = kit.box(2 * hu, 2 * hv, h + 0.02, at=(0, 0, d + (h + 0.02) / 2 - 0.02), bevel=0.0)
        keep['plate' if rng.random() < 0.12 else 'hull'].append(put(bm, a, r, 1))
    for paint, bms in keep.items():
        if bms:
            stand.add('hull', paint, kit.join(*bms))


def deck_machinery(stand):
    """Machinery packed between the heat vents: low boxes and a manifold between each pair."""
    out = []
    for b0, b1 in zip(M.VENTS, M.VENTS[1:]):
        a = math.pi + (b0 + b1) / 2
        out.append(put(kit.box(0.34, 0.6, 0.14, at=(0, 0, 0.03), bevel=0.0), a, M.VENT_AT, 1))
    stand.add('hull', 'machine', kit.join(*out))


def spine(stand):
    """The raised spine from the hub toward the notch: a base slab and three plates on it."""
    def surf(u, v, off):                                    # u across (x), v along +z from the centre
        n = normal(0.0, v, 1) if abs(u) < 1e-9 else (normal(math.atan2(u, v), math.hypot(u, v), 1))
        return Vector((u, M.top_at(u, M.ZC + v), M.ZC + v)) + n * off
    r0, r1 = SPINE_SPAN
    base = shipkit.panel(surf, -SPINE_HALF, SPINE_HALF, r0, r1, depth=0.06, sink=0.08, nu=2, nv=6, closed=True)
    stand.add('hull', 'hull', kit.bevel(base, 0.015, sharper_than=40))
    tops = []
    cuts = [r0 + 0.1, 3.3, 5.1, r1 - 0.25]
    for c0, c1 in zip(cuts, cuts[1:]):
        tops.append(shipkit.panel(surf, -SPINE_HALF + 0.12, SPINE_HALF - 0.12, c0 + 0.02, c1 - 0.02, depth=0.11, sink=0.03, nu=1, nv=3, closed=True))
    stand.add('hull', 'plate', kit.bevel(kit.join(*tops), 0.012, sharper_than=40))


def seats(stand):
    y0, y1 = M.TURRET_TOP[1] + 0.005, M.TURRET_BELLY[1] - 0.005
    top = kit.move(kit.lathe([(0.0, y0 - 0.25), (1.6, y0 - 0.25), (1.6, y0), (0.0, y0)], 36), z=M.ZC)
    low = kit.move(kit.lathe([(0.0, y1), (1.6, y1), (1.6, y1 + 0.25), (0.0, y1 + 0.25)], 36), z=M.ZC)
    stand.add('hull', 'plate', kit.join(top, low))


def build(stand):
    cut = cutters()
    stand.add('hull', 'hull', body(cut), smooth=20)
    stand.add('hull', 'hull', lips(cut), smooth=20)
    seams(stand, 1, seed=11)
    seams(stand, -1, seed=21)
    accents(stand)
    pits(stand)
    belly_panels(stand)
    lip_joints(stand)
    spine(stand)
    seats(stand)
    vents(stand)
    wells(stand)
    bays(stand)
    hole_edge(stand)
    lamps(stand, None)
    hatches(stand, None, None)
    grilles(stand, None)
    trenches(stand)
    deck_machinery(stand)


build = trim.lean('saucer', build, 1.0)
