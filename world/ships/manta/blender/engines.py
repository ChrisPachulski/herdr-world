# The Manta's engines, modelled in Blender: everything the air goes through and the tail between.
# Builds, on node 'body': the two leading-edge intakes (a thin rolled pale lip round the slot the
# skin leaves open, a duct curving inboard 1.5 m whose walls darken bay, pipe, dark toward a closed
# back with two engine faces, each a spinner in a fan of ten blades, a splitter with a rounded edge),
# the four jet pipes (a bolted flange where each leaves its cowl, a bell necking to a waist and
# flaring to a rolled lip, three hoops, a feed line, a liner narrowing to a throat and a turbine
# face 0.9 m in), a cowl round each pipe pair drawing the nacelles' skin in from CUT to the flanges
# (slate above the axis, belly grey below), the bulkheads at CUT filling the corners, a fairing web
# between each pair, the sill under the ramp's hinge, the recess sides with edge seals and the
# header following the upper skin and rolling down to its drip lip.
# On node 'ramp' (pivot M.RAMP_HINGE), modelled shut: the leaf, its tail and tread faces, its
# chamfered rim, three hinge knuckles, two latch pockets and the white tail lamp in a bezel.
# Frame: the contract's, metres, +z the nose, +y up, deck y = 0, +x port; built on the port side
# and mirrored in x.
#
# For the page:
# - The beaver tail: the ramp's outer face, one flat 'tail' rectangle centred (0, 2.14, -7.41),
#   2.10 wide by 2.26 tall, facing -z (aft); the lamp sits on it at M.TAIL_LAMP, nothing else.
# - The tread: the ramp's inner face, one flat 'tread' rectangle 2.10 wide by 2.30 long along the
#   leaf from 0.03 above the hinge, facing forward and up (into the hold when shut, up when down).
# - Each jet pipe's bell ('pipe') from 0.28 to 1.0 m aft of CUT, radius 0.392 to 0.428: the
#   drawn fine tubes; the burn core sits inside the mouth at z = M.PIPE_MOUTH + 0.05, the walls
#   round it from the lip (-7.52) to the turbine face 0.9 m in (z -6.62).
# - The tail lamp's lens: M.TAIL_LAMP, radius 0.06, facing -z; its pool and glow are the page's.
# - The skin behind each intake at (3.35, le - 0.62) is left to the DANGER JET INTAKE stencil:
#   the lip rolls back at most 0.10 m over the skin.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

SEG = 24                                       # sides of every round thing on the pipes
LOOP = 28                                      # stations round an intake's mouth
DUCT_LONG = 1.5                                # how far the duct runs back, square to the edge
DUCT_STEPS = 3                                 # rings along it
SHROUD = 0.25                                  # how far each pipe pair's cowl runs aft of CUT
TONES = ((0.34, 'bay'), (0.67, 'pipe'), (9.0, 'dark'))   # the duct's walls darken toward the back: (fraction along, paint)
INTO = Vector((-0.6779, 0.0, -0.7352))         # square into the port leading edge (inboard-aft)
EDGE_T = Vector((0.7352, 0.0, -0.6779))        # along the port leading edge, outboard


def _solid(rings, closed_ring=True, cap_first=True, cap_last=True):
    """A skin through rings of equal size (lists of Vectors), each ring a closed loop, capped."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(rings[0])
    for a, b in zip(vs, vs[1:]):
        for j in range(n if closed_ring else n - 1):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    if cap_first:
        bm.faces.new(list(reversed(vs[0])))
    if cap_last:
        bm.faces.new(vs[-1])
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _hex(r, h, segments=6):
    """A plain bolt head or screw: a prism of segments sides, h tall along y from y = 0, no bevel;
    its foot is open, so sink it into what it sits on."""
    bm = kit.lathe([(r, 0.0), (r, h), (0.0, h)], segments)                 # open underneath: sunk into what it sits on
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _both(bm):
    """bm and its starboard copy, as one."""
    other = kit.mirror(kit.copy(bm), 'x')
    return kit.join(bm, other)


# ---- intakes ---------------------------------------------------------------------------------

def _mouth():
    """The oval of the port intake's mouth at the skin's edge: [(point, outward in its plane)]."""
    half = (M.INTAKE_X[1] - M.INTAKE_X[0]) / 2
    pts = []
    for i in range(LOOP):
        t = math.tau * i / LOOP
        x = M.INTAKE_SPLIT - half * math.cos(t)
        s = math.sin(t)
        g = M.INTAKE_HALF * abs(s) ** 0.9
        pts.append(Vector((x, M.yle(x) + math.copysign(g, s), M.le(x))))
    middle = Vector((M.INTAKE_SPLIT, M.yle(M.INTAKE_SPLIT), M.le(M.INTAKE_SPLIT)))
    out = []
    for i, p in enumerate(pts):
        tangent = pts[(i + 1) % LOOP] - pts[i - 1]
        n = tangent.cross(INTO).normalized()
        if n.dot(p - middle) < 0:
            n = -n
        out.append((p, n))
    return out, middle


def _clamp_in(p, room=0.03):
    """p held room inside the skins at its x, z."""
    top, bottom = M.top_y(p.x, p.z) - room, M.bottom_y(p.x, p.z) + room
    if top < bottom:
        return Vector((p.x, (top + bottom) / 2, p.z))
    return Vector((p.x, min(top, max(bottom, p.y)), p.z))


def _duct_at(mouth, middle, f, off):
    """The duct's ring at fraction f along it, off outward of its inner face."""
    s = DUCT_LONG * f
    k = 1 - 0.2 * f
    bend = Vector((-0.28 * f * f, 0.0, 0.0))
    ring = []
    for p, n in mouth:
        q = middle + (p - middle) * k + n * (-0.05 + off) + INTO * (0.03 + s) + bend
        ring.append(_clamp_in(q))
    return ring


def _intake():
    mouth, middle = _mouth()
    lip_section = [(0.012, 0.085), (0.03, 0.0), (0.015, -0.026), (-0.015, -0.026), (-0.03, 0.0), (-0.024, 0.11)]
    rings = [[p + n * a + INTO * b for a, b in lip_section] for p, n in mouth]
    lip = _solid(rings + [rings[0]], closed_ring=True, cap_first=False, cap_last=False)
    bmesh.ops.remove_doubles(lip, verts=lip.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(lip, faces=lip.faces)

    inner = [_duct_at(mouth, middle, k / DUCT_STEPS, 0.0) for k in range(DUCT_STEPS + 1)]
    outer = [_duct_at(mouth, middle, k / DUCT_STEPS, 0.02) for k in range(DUCT_STEPS + 1)]
    back = [p + INTO * 0.02 for p in outer[-1]]
    duct = _solid(list(reversed(inner)) + outer + [back])
    tones, low = {}, -9.0
    for upto, paint in TONES:                      # one closed shell, its faces painted by how deep they lie
        part = kit.copy(duct)
        drop = [f for f in part.faces if not low <= (f.calc_center_median() - middle).dot(INTO) / DUCT_LONG < upto]
        bmesh.ops.delete(part, geom=drop, context='FACES')
        tones[paint], low = part, upto

    # engine faces on the back wall: a 'pipe' disc, a spinner and twelve guide vanes each
    centre = sum(inner[-1], Vector()) / len(inner[-1])
    across = (inner[-1][LOOP // 2] - inner[-1][0]).normalized()
    faces, vanes = [], []
    for side in (-1, 1):
        at = centre + across * side * 0.5
        half = (inner[-1][LOOP // 4].y - inner[-1][3 * LOOP // 4].y) / 2
        r = max(0.1, min(0.2, half - 0.01))
        disc = kit.lathe([(0.0, -0.03), (r + 0.01, -0.03), (r + 0.01, 0.03), (r * 0.33, 0.04), (r * 0.2, 0.11), (0.0, 0.15)], 12)
        bmesh.ops.recalc_face_normals(disc, faces=disc.faces)
        blades = []
        for v in range(10):                        # a fan of broad twisted blades from the spinner to the wall
            b = kit.extrude([(-0.03, r * 0.3), (0.035, r * 0.3), (0.03, r * 0.98), (-0.045, r * 0.98)], 0.008, bevel=0.0, plane='xz', at=(0, 0.045, 0))
            kit.turn(b, 'z', 32, about=(0, 0.045, 0))
            kit.turn(b, 'y', 36 * v)
            blades.append(b)
        vane = kit.join(*blades)
        for bm in (disc, vane):
            shipkit.along(bm, -INTO)
            kit.move(bm, *at)
        faces.append(disc)
        vanes.append(vane)

    # the splitter: a plate down the middle growing to a wedge, its edge rounded
    mid = LOOP // 4
    stations = []
    for f in (0.04, 0.3, 0.6, 1.0):
        s = DUCT_LONG * f
        th = 0.03 + 0.07 * f
        ring_top = _duct_at(mouth, middle, f, 0.015)[mid]
        ring_bot = _duct_at(mouth, middle, f, 0.015)[LOOP - mid]
        c_top = ring_top + INTO * (0.02 if f == 0.04 else 0.0)
        c_bot = ring_bot + INTO * (0.02 if f == 0.04 else 0.0)
        stations.append([c_top + EDGE_T * th / 2, c_top - EDGE_T * th / 2, c_bot - EDGE_T * th / 2, c_bot + EDGE_T * th / 2])
    plate = _solid(stations)
    front_top, front_bot = stations[0][0].lerp(stations[0][1], 0.5), stations[0][3].lerp(stations[0][2], 0.5)
    nose = shipkit.beam(front_bot - INTO * 0.012, front_top - INTO * 0.012, 0.022, segments=12)
    return {'lip': lip, 'duct': tones, 'faces': kit.join(*faces), 'vanes': kit.join(*vanes), 'plate': plate, 'nose': nose}


# ---- jet pipes and their bays ----------------------------------------------------------------

def _pipe(x):
    """One jet pipe along -z from the bulkhead at CUT, its mouth at PIPE_MOUTH: a bolted flange at
    the cowl's end, a bell necking to a waist and flaring to a rolled lip, a liner narrowing to a
    throat and a turbine face 0.9 m in, three hoops and a feed line down its outboard shoulder."""
    L = M.CUT - M.PIPE_MOUTH                       # 1.02
    bell = [(0.425, 0.28), (0.392, 0.44), (0.394, 0.62), (0.41, 0.84), (0.428, L - 0.02)]
    shell = kit.lathe([(0.50, 0.10), (0.50, 0.265)] + bell + [(0.421, L), (0.40, L - 0.025), (0.36, 0.10)], SEG, closed=True)   # the bore stays inside the waist
    bmesh.ops.recalc_face_normals(shell, faces=shell.faces)
    liner = kit.lathe([(0.0, 0.25), (0.1, 0.14), (0.29, 0.12), (0.30, 0.36), (0.402, L - 0.03)], SEG)
    bmesh.ops.reverse_faces(liner, faces=liner.faces)          # an open cup seen from the mouth: faces look in

    def radius(t):
        for (r0, t0), (r1, t1) in zip(bell, bell[1:]):
            if t0 <= t <= t1:
                return r0 + (r1 - r0) * (t - t0) / (t1 - t0)
        return bell[-1][0]
    hoops = []
    for t in (0.40, 0.62, 0.86):
        r = radius(t)
        hoop = kit.lathe([(r - 0.008, t - 0.024), (r + 0.013, t), (r - 0.008, t + 0.024)], SEG)
        hoops.append(hoop)
    bolts = []
    for k in range(6):
        a = math.tau * (k + 0.5) / 6
        p = kit.ring_point(0.47, a, 0.26)
        bolts.append(kit.move(_hex(0.013, 0.02), p.x, p.y, p.z))
    side = 1 if x > 2.5 else -1                    # the feed line rides the shoulder away from the pipe's neighbour
    a = math.radians(90 - side * 50)
    line = shipkit.beam(kit.ring_point(0.452, a, 0.24), kit.ring_point(0.452, a, 0.80), 0.013, segments=6)
    parts = {'pipe': shell, 'dark': liner, 'hoop': kit.join(*hoops), 'metal': kit.join(*bolts, line)}
    for bm in parts.values():
        shipkit.aim(bm, '-z')
        kit.move(bm, x, M.ENGINE_Y, M.CUT)
    return parts


def _shroud():
    """The cowl round the port pipe pair: the nacelles' skin carried aft of CUT and drawn in round
    each pipe like a boat tail, to the flanges at CUT - SHROUD; split at the axis into the upper
    skin's slate and the belly's grey."""
    z = M.CUT
    xs = [M.BAY_X[0] + 0.05 + (M.BAY_X[1] - M.BAY_X[0] - 0.1) * k / 11 for k in range(12)]
    outline = [(x, M.top_y(x, z + 0.02) - 0.006) for x in xs] + [(x, M.bottom_y(x, z + 0.02) + 0.006) for x in reversed(xs)]
    rings = []
    for f in (0.0, 0.4, 0.75, 1.0):
        ring = []
        for x, y in outline:
            xe = min(M.ENGINE_X, key=lambda e: abs(e - x))
            d = Vector((x - xe, y - M.ENGINE_Y, 0.0))
            r = 0.478 + (min(d.length, 0.6) - 0.478) * math.cos(f * math.pi / 2)   # the lobes round the pipes; the bulkhead fills the corners
            q = d.normalized() * r
            ring.append(Vector((xe + q.x, M.ENGINE_Y + q.y, z + 0.03 - (SHROUD + 0.03) * f)))
        rings.append(ring)
    cowl = _solid(rings, cap_first=False)          # its open front is sunk in the bulkhead
    under = kit.copy(cowl)
    bmesh.ops.delete(cowl, geom=[f for f in cowl.faces if f.calc_center_median().y < M.ENGINE_Y], context='FACES')
    bmesh.ops.delete(under, geom=[f for f in under.faces if f.calc_center_median().y >= M.ENGINE_Y], context='FACES')
    return {'hull': cowl, 'belly': under}


def _bulkhead():
    """The wall at CUT across the port bay, to the nacelle's outline there, sunk forward."""
    z = M.CUT
    xs = [M.BAY_X[0] - 0.02 + (M.BAY_X[1] - M.BAY_X[0] + 0.04) * k / 10 for k in range(11)]
    top = [(x, M.top_y(x, z + 0.02) + 0.005) for x in xs]
    bot = [(x, M.bottom_y(x, z + 0.02) - 0.005) for x in reversed(xs)]
    wall = kit.extrude(top + bot, 0.12, bevel=0.0, plane='xy', at=(0, 0, z + 0.055))
    return wall


def _bay_fittings():
    """The fairing web between the port pipes, standing out of the cowl's end."""
    xm = (M.ENGINE_X[0] + M.ENGINE_X[1]) / 2
    z0 = M.CUT - SHROUD + 0.05
    y = M.ENGINE_Y
    web = kit.extrude([(z0, y - 0.3), (z0 - 0.42, y - 0.06), (z0 - 0.42, y + 0.06), (z0, y + 0.3)], 0.04, bevel=0.008, plane='zy', at=(xm, 0, 0))
    return {'web': web}


# ---- the ramp and the tail round it ----------------------------------------------------------

def _ramp():
    hx, hy, hz = M.RAMP_HINGE
    w = 2 * (M.RAMP_HALF - 0.01)
    fz = M.RAMP_FACE_Z + 0.01                      # the core's aft face; the tail plate stands on it
    top = 3.31
    lean = math.tan(-M.RAMP_SHUT)
    core = kit.extrude([(hz - 0.005, hy + 0.02), (fz, hy + 0.02), (fz, top), (fz + 0.06, top)], w, bevel=0.015, plane='zy')
    tail = kit.box(w - 0.08, top - hy - 0.08, 0.012, at=(0, (top + hy + 0.04) / 2, M.RAMP_FACE_Z + 0.004), bevel=0.004)
    tread_len = math.hypot(top - hy, (fz + 0.06) - hz) - 0.08
    tread = kit.box(w - 0.08, tread_len, 0.012, at=(0, tread_len / 2, 0.0), bevel=0.004)
    kit.turn(tread, 'x', math.degrees(math.atan2(-((fz + 0.06) - hz), top - hy)) * -1)
    kit.move(tread, 0, hy + 0.04, hz)
    # the tread sits just forward of the inner face: inner face runs hinge to (top, fz + 0.045)
    d = Vector((0, top - hy, (fz + 0.06) - hz)).normalized()
    n = Vector((0, -d.z, d.y))                     # forward and up out of the inner face
    kit.move(tread, 0, n.y * 0.004, n.z * 0.004)
    knuckles, lugs = [], []
    for x in (-0.75, 0.0, 0.75):
        barrel = kit.lathe([(0.0, -0.08), (0.055, -0.08), (0.055, 0.08), (0.0, 0.08)], 12)
        bmesh.ops.recalc_face_normals(barrel, faces=barrel.faces)
        knuckles.append(kit.move(shipkit.aim(barrel, '+x'), x, hy, hz))
        lugs.append(kit.box(0.12, 0.05, 0.16, at=(x, hy + 0.04, hz - 0.09), bevel=0.008))
    pockets = [kit.box(0.16, 0.08, 0.01, at=(s * 0.78, top - 0.16, M.RAMP_FACE_Z - 0.004), bevel=0.003) for s in (-1, 1)]
    lx, ly, lz = M.TAIL_LAMP
    bezel = kit.lathe([(0.0, -0.01), (0.09, -0.01), (0.09, 0.012), (0.08, 0.022), (0.0, 0.022)], 20)
    bmesh.ops.recalc_face_normals(bezel, faces=bezel.faces)
    shipkit.aim(bezel, '-z')
    kit.move(bezel, lx, ly, M.RAMP_FACE_Z)
    screws = [kit.move(shipkit.aim(_hex(0.008, 0.008), '-z'), lx + 0.075 * math.cos(a), ly + 0.075 * math.sin(a), M.RAMP_FACE_Z - 0.019)
              for a in (math.pi / 4, 3 * math.pi / 4, 5 * math.pi / 4, 7 * math.pi / 4)]
    lens = kit.lathe([(0.0, -0.01), (0.062, -0.01), (0.062, 0.006), (0.04, 0.02), (0.0, 0.024)], 20)
    bmesh.ops.recalc_face_normals(lens, faces=lens.faces)
    shipkit.aim(lens, '-z')
    kit.move(lens, lx, ly, M.RAMP_FACE_Z - 0.018)
    return {'plate': core, 'tail': tail, 'tread': tread, 'metal': kit.join(*(knuckles + lugs)), 'dark': kit.join(*pockets),
            'chrome': kit.join(bezel, *screws), 'lamp_white': lens}


def _tail():
    hx, hy, hz = M.RAMP_HINGE
    belly = M.bottom_y(0.0, hz)
    sill = kit.box(2 * 1.12, hy + 0.015 - belly + 0.04, 0.14, at=(0, (hy + 0.015 + belly - 0.04) / 2, hz + 0.075), bevel=0.015)
    lugs = [kit.box(0.05, 0.09, 0.12, at=(x + s * 0.11, hy - 0.02, hz + 0.02), bevel=0.0) for x in (-0.75, 0.0, 0.75) for s in (-1, 1)]
    roof = M.top_y(0.0, M.TAIL) - 0.012                # just under the skin's top: never flush with it
    sides = []
    for s in (-1, 1):
        sides.append(kit.box(0.06, roof - belly, 0.42, at=(s * 1.123, (roof + belly) / 2, hz - 0.2), bevel=0.02))   # inner face 2 mm off the leaf's edge
    crown = [(z, M.top_y(0.0, z) - 0.012) for z in (-7.18, -7.30, -7.37)]   # under the skin, then rolling down to the drip lip
    header = kit.extrude([(-7.18, M.HOLD_ROOF)] + crown + [(-7.405, 3.362), (-7.42, 3.346), (-7.425, 3.33), (-7.33, 3.318), (-7.30, M.HOLD_ROOF)],
                         2 * 1.12, bevel=0.0, plane='zy')
    seals = [kit.box(0.05, 3.33 - belly, 0.02, at=(s * 1.13, (3.33 + belly) / 2, -7.415), bevel=0.0) for s in (-1, 1)]
    seals.append(kit.box(2 * 1.18, 0.016, 0.05, at=(0, 3.322, -7.39), bevel=0.0))
    return {'bay': kit.join(sill, header, *sides), 'metal': kit.join(*lugs), 'seal': kit.join(*seals)}


def build(stand):
    intake = _intake()
    stand.add('body', 'hoop', _both(kit.join(intake['lip'], intake['nose'])), smooth=60)
    for paint, bm in intake['duct'].items():
        stand.add('body', paint, _both(bm), smooth=60)
    stand.add('body', 'dark', _both(intake['faces']), smooth=50)
    stand.add('body', 'pipe', _both(intake['vanes']), smooth=20)
    stand.add('body', 'hull', _both(intake['plate']))
    for x in M.ENGINE_X:
        parts = _pipe(x)
        stand.add('body', {k: k for k in parts}, {k: _both(v) for k, v in parts.items()}, smooth=50)
    stand.add('body', 'bay', _both(_bulkhead()))
    stand.add('body', {k: k for k in ('hull', 'belly')}, {k: _both(v) for k, v in _shroud().items()}, smooth=60)
    stand.add('body', 'bay', _both(_bay_fittings()['web']))
    tail = _tail()
    stand.add('body', {k: k for k in tail}, tail)
    ramp = _ramp()
    stand.add('ramp', {k: k for k in ramp}, ramp)
