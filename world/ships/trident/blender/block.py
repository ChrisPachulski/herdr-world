"""The Trident's after block: the white two-deck box that is the ship's body, made a pressure hull.

Builds, in the contract's frame (+z the nose, +y up, the deck at y 0, +x port):
- node 'hull': the block's open shell, x +-3.4, y 1.55 to 4.35, z -10.9 to -2.3, its twelve edges
  rounded to 0.14 m; each of its six faces (and the rounded strips and corners nearest it) in its
  own livery paint; holes left open for the crew hatch, the housing on the roof and the two main
  wells in the belly; edge cappings in the faces' own paint (split by where each face sits, so
  the bands run round the rolled edge unbroken; no corner castings) with fastener rows; the hatch's
  hollow through the bulkhead, its black bolted surround, hinge brackets, amber lamp and porch
  flood; eight near-flush flank windows (a doubler plate in the flank's paint, a thin metal lip,
  the pane 5 mm proud); the access panels the pictures draw, raised 5 mm; hinge pairs and
  latches on the GEAR door and the three lower flank doors forward of it.
- node 'porch' (pivot (1.32, 1.85, -2.3)): the porch deck built out, nosing, slide channels and
  rails, the inboard handrail and the outboard grab post.
- node 'ladder' (pivot M.LADDER_PIVOT, child of porch): rails, head brackets, foot pads, nine rungs.

The block is a shell seen only from outside: nothing stands inside M.INNER['block'] but the hatch's
hollow (z -2.3 to -2.7), which the brief asks for.

For the page:
- 'flank_port': x +3.4, middle (3.4, 2.95, -6.6), 8.6 long (z) by 2.8 high, facing +x.
- 'flank_stbd': x -3.4, middle (-3.4, 2.95, -6.6), 8.6 by 2.8, facing -x.
- 'front': z -2.3, middle (0, 2.95, -2.3), 6.8 wide by 2.8 high, facing +z; hole x 0.89 to 1.75,
  y 1.85 to 3.80 (the hatch).
- 'aft': z -10.9, middle (0, 2.95, -10.9), 6.8 by 2.8, facing -z.
- 'roof': y 4.35, middle (0, 4.35, -6.6), 6.8 by 8.6, facing +y; hole x +-1.75, z -7.0 to -2.55.
- 'belly': y 1.55, middle (0, 1.55, -6.6), 6.8 by 8.6, facing -y; holes x 2.05 to 3.05 and
  mirrored, z -9.3 to -7.9.
- Each face's flat region stops 0.14 short of the box's edges; the rounded strips and corners take
  the paint of the face their normal is nearest (four segments a round: no 45 degree tie); the
  cappings split the same way, so the line where two paints meet runs down a capping's crown.
- Each flank window's doubler plate (0.64 x 0.72, middle PORTS['at'], 4 mm proud) is in the
  flank's paint: the drawn doubler tone (0.58 x 0.66) lands on it.
- Points: M.HATCH_HINGE (the leaf hangs here; no leaf is built), M.HATCH_LAMP (lens centre
  (1.32, 3.92, -2.255), facing +z), M.FLOOD (head tilted 31 degrees down toward the porch, lens
  underneath), the porch's top at y 1.85 (x 0.92 to 1.72, z -2.27 to -1.55: the tread picture).
"""
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

H = M.BLOCK_HALF                                                       # 3.4
LO, HI = M.BLOCK_BELLY, M.BLOCK_ROOF                                   # 1.55, 4.35
BACK, FRONT = M.BLOCK_BACK, M.BLOCK_FRONT                              # -10.9, -2.3
R = M.BLOCK_EDGE                                                       # 0.14
IN = {'x': (-H + R, H - R), 'y': (LO + R, HI - R), 'z': (BACK + R, FRONT - R)}  # the inner box the edges round about
PAINT_OF = {(0, 1): 'flank_port', (0, -1): 'flank_stbd', (1, 1): 'roof', (1, -1): 'belly', (2, 1): 'front', (2, -1): 'aft'}
TIE = (2e-3, 0.0, 1e-3)                                                # a tie at a corner: flank first, then front/aft


# --- small builders -------------------------------------------------------------------------------

def rrect(cu, cv, w, h, r, seg=6):
    """A rounded rectangle's outline (u, v), anticlockwise, seg segments a corner."""
    pts = []
    corners = [(cu + w / 2 - r, cv - h / 2 + r, -90), (cu + w / 2 - r, cv + h / 2 - r, 0),
               (cu - w / 2 + r, cv + h / 2 - r, 90), (cu - w / 2 + r, cv - h / 2 + r, 180)]
    for x, y, a0 in corners:
        for k in range(seg + 1):
            a = math.radians(a0 + 90 * k / seg)
            pts.append((x + r * math.cos(a), y + r * math.sin(a)))
    return pts


def rect(cu, cv, w, h):
    return [(cu + w / 2, cv - h / 2), (cu + w / 2, cv + h / 2), (cu - w / 2, cv + h / 2), (cu - w / 2, cv - h / 2)]


def loops_solid(loops, world, ring=False):
    """A closed solid through loops [(outline, h)], each outline (u, v) of one count mapped by
    world(u, v, h). ring: the loops close on themselves (an annulus' section); else end caps."""
    bm = bmesh.new()
    vs = [[bm.verts.new(world(u, v, h)) for u, v in o] for o, h in loops]
    n = len(vs[0])
    last = len(vs) if ring else len(vs) - 1
    for i in range(last):
        a, b = vs[i], vs[(i + 1) % len(vs)]
        for j in range(n):
            bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
    if not ring:
        bm.faces.new(vs[0])
        bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def prism(outline, h0, h1, world, chamfer=0.0):
    """A slab on a face from h0 to h1 off it; chamfer pulls the top in."""
    if chamfer <= 0:
        return loops_solid([(outline, h0), (outline, h1)], world)
    cu = sum(p[0] for p in outline) / len(outline)
    cv = sum(p[1] for p in outline) / len(outline)
    top = []
    for u, v in outline:
        du, dv = u - cu, v - cv
        top.append((u - math.copysign(chamfer, du) if abs(du) > 1e-6 else u, v - math.copysign(chamfer, dv) if abs(dv) > 1e-6 else v))
    return loops_solid([(outline, h0), (top, h1)], world)


def hexo(cu, cv, r):
    return [(cu + r * math.cos(math.tau * k / 6), cv + r * math.sin(math.tau * k / 6)) for k in range(6)]


def face_map(name):
    """world(u, v, h) for a face of the block: h out from the face."""
    return {
        'front': lambda u, v, h: (u, v, FRONT + h),
        'aft': lambda u, v, h: (u, v, BACK - h),
        'flank_port': lambda u, v, h: (H + h, v, u),
        'flank_stbd': lambda u, v, h: (-H - h, v, u),
    }[name]


def solid_box(x0, x1, y0, y1, z0, z1, bevel=0.0):
    return kit.box(x1 - x0, y1 - y0, z1 - z0, at=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), bevel=bevel)


def bar(p0, p1, w, d, bevel=0.003):
    """A rectangular bar from p0 to p1, w across x, d across the rest."""
    a, b = Vector(p0), Vector(p1)
    bm = kit.box(w, (b - a).length, d, bevel=bevel)
    shipkit.along(bm, b - a)
    return kit.move(bm, *((a + b) / 2))


def rod(p0, p1, r, sides=10):
    """A round bar from p0 to p1: a prism of sides faces, flat ends (cheaper than beam's chamfers)."""
    a, b = Vector(p0), Vector(p1)
    d = (b - a).normalized()
    s = Vector((1, 0, 0)) if abs(d.x) < 0.9 else Vector((0, 1, 0))
    e1 = d.cross(s).normalized()
    e2 = d.cross(e1)
    ring = [(r * math.cos(math.tau * k / sides), r * math.sin(math.tau * k / sides)) for k in range(sides)]
    ends = {0.0: a, 1.0: b}
    return loops_solid([(ring, 0.0), (ring, 1.0)], lambda u, v, h: tuple(ends[h] + e1 * u + e2 * v))


def joined(parts):
    parts = [p for p in parts if p is not None]
    return kit.join(*parts) if len(parts) > 1 else parts[0]


# --- the shell ------------------------------------------------------------------------------------

def shell():
    """The rounded box, cut where its holes go, split into one bmesh per livery face."""
    bm = kit.box(2 * H, HI - LO, FRONT - BACK, at=(0.0, (LO + HI) / 2, (FRONT + BACK) / 2), bevel=R, segments=4)
    cuts = [
        (lambda c: c.z > FRONT - R - 0.01, [((0.89, 0, 0), (1, 0, 0)), ((1.75, 0, 0), (1, 0, 0)), ((0, 1.85, 0), (0, 1, 0)), ((0, 3.80, 0), (0, 1, 0))]),
        (lambda c: c.y > HI - R - 0.01, [((s, 0, 0), (1, 0, 0)) for s in (-1.75, 1.75)] + [((0, 0, z), (0, 0, 1)) for z in (-7.0, -2.55)]),
        (lambda c: c.y < LO + R + 0.01, [((s, 0, 0), (1, 0, 0)) for s in (-3.05, -2.05, 2.05, 3.05)] + [((0, 0, z), (0, 0, 1)) for z in (-9.3, -7.9)]),
    ]
    for near, planes in cuts:
        for co, no in planes:
            faces = [f for f in bm.faces if near(f.calc_center_median())]
            edges = list({e for f in faces for e in f.edges})
            verts = list({v for f in faces for v in f.verts})
            bmesh.ops.bisect_plane(bm, geom=faces + edges + verts, dist=1e-5, plane_co=co, plane_no=no)
    bm.normal_update()
    grid = [((x, 0, 0), (1, 0, 0)) for x in (-2.6, -0.4, 0.4, 2.6)]          # a coarse grid on the flat faces:
    grid += [((0, y, 0), (0, 1, 0)) for y in (2.45, 3.25)]                     # the baked shade needs vertices
    grid += [((0, 0, z), (0, 0, 1)) for z in (-3.9, -5.3, -6.3, -8.6, -10.0)]  # to fall off toward the edges
    for co, no in grid:
        faces = [f for f in bm.faces if max(abs(c) for c in f.normal) > 0.999 and abs(Vector(no).dot(f.normal)) < 0.5]
        edges = list({e for f in faces for e in f.edges})
        verts = list({v for f in faces for v in f.verts})
        bmesh.ops.bisect_plane(bm, geom=faces + edges + verts, dist=1e-5, plane_co=co, plane_no=no)
        bm.normal_update()
    holes = []
    for f in bm.faces:
        c = f.calc_center_median()
        if c.z > FRONT - 0.005 and 0.89 < c.x < 1.75 and 1.85 < c.y < 3.80:
            holes.append(f)
        elif c.y > HI - 0.005 and abs(c.x) < 1.75 and -7.0 < c.z < -2.55:
            holes.append(f)
        elif c.y < LO + 0.005 and 2.05 < abs(c.x) < 3.05 and -9.3 < c.z < -7.9:
            holes.append(f)
    bmesh.ops.delete(bm, geom=holes, context='FACES')
    bm.normal_update()
    flat = lambda f: max(abs(c) for c in f.normal) > 0.999
    rim = [e for e in bm.edges if len(e.link_faces) == 2 and flat(e.link_faces[0]) != flat(e.link_faces[1])]
    bmesh.ops.split_edges(bm, edges=rim)                               # the flat faces shade flat; the rounds round
    bm.normal_update()
    owner = {}
    for f in bm.faces:
        n = f.normal
        i = max(range(3), key=lambda k: abs(n[k]) + TIE[k])
        owner[f.index] = PAINT_OF[(i, 1 if n[i] > 0 else -1)]
    out = {}
    bm.faces.index_update()
    for paint in PAINT_OF.values():
        part = bm.copy()
        part.faces.ensure_lookup_table()
        drop = [f for f in part.faces if owner[f.index] != paint]
        bmesh.ops.delete(part, geom=drop, context='FACES')
        out[paint] = part
    bm.free()
    return out


# --- edge cappings and corner castings ------------------------------------------------------------

def by_paint(bm):
    """Split a mesh into one bmesh per livery paint, each face to the face its normal is nearest."""
    bm.normal_update()
    bm.faces.index_update()
    owner = {}
    for f in bm.faces:                                                 # by where the face sits round the inner box,
        c = f.calc_center_median()                                     # so the hidden underside goes with its top
        n = [c[k] - min(max(c[k], IN['xyz'[k]][0]), IN['xyz'[k]][1]) for k in range(3)]
        i = max(range(3), key=lambda k: abs(n[k]) + TIE[k])
        owner[f.index] = PAINT_OF[(i, 1 if n[i] > 0 else -1)]
    out = {}
    for paint in set(owner.values()):
        part = bm.copy()
        part.faces.ensure_lookup_table()
        bmesh.ops.delete(part, geom=[f for f in part.faces if owner[f.index] != paint], context='FACES')
        out[paint] = part
    bm.free()
    return out


def edges():
    """The twelve edges: (length axis, (axis a, sign a), (axis b, sign b))."""
    out = []
    for L, (a, b) in ((2, (0, 1)), (0, (1, 2)), (1, (0, 2))):
        for sa in (1, -1):
            for sb in (1, -1):
                out.append((L, (a, sa), (b, sb)))
    return out


def lim(axis, sign):
    lo, hi = IN['xyz'[axis]]
    return hi if sign > 0 else lo


def edge_point(L, ea, eb, t, ang, r):
    """A point round an edge: t along its length axis, ang from face a's normal toward face b's."""
    p = [0.0, 0.0, 0.0]
    p[L] = t
    p[ea[0]] = lim(*ea) + ea[1] * r * math.cos(ang)
    p[eb[0]] = lim(*eb) + eb[1] * r * math.sin(ang)
    return p


def capping(L, ea, eb):
    """A slim grey strip about 6 cm wide and 4 mm proud along the middle of one rounded edge."""
    half = 0.03 / (R + 0.004)
    mid = math.pi / 4
    outer = [(mid - half + 2 * half * k / 2, R + 0.004) for k in range(3)]
    inner = [(mid + half, R - 0.015), (mid - half, R - 0.015)]
    section = outer + inner
    t0, t1 = IN['xyz'[L]]
    bm = bmesh.new()
    ends = [[bm.verts.new(edge_point(L, ea, eb, t, a, r)) for a, r in section] for t in (t0, t1)]
    n = len(section)
    for j in range(n):
        bm.faces.new((ends[0][j], ends[0][(j + 1) % n], ends[1][(j + 1) % n], ends[1][j]))
    bm.faces.new(ends[0])
    bm.faces.new(ends[1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def rivet_row(L, ea, eb, pitch, margin=0.1):
    """Square fastener heads down the middle of one capping."""
    t0, t1 = IN['xyz'[L]]
    count = int((t1 - t0 - 2 * margin) / pitch) + 1
    step = (t1 - t0 - 2 * margin) / (count - 1)
    parts = []
    for k in range(count):
        t = t0 + margin + k * step
        p = Vector(edge_point(L, ea, eb, t, math.pi / 4, R + 0.004))
        c = Vector(edge_point(L, ea, eb, t, math.pi / 4, 0.0))
        bm = kit.box(0.013, 0.008, 0.013, bevel=0.0)
        shipkit.along(bm, p - c)
        parts.append(kit.move(bm, *p))
    return joined(parts)


def corner_casting(sx, sy, sz):
    """A cast corner cap over a rounded corner: a sphere cap 7 mm proud, round the diagonal."""
    r = R + 0.007
    prof = [(0.0, r * math.cos(math.radians(55)) - 0.03)]
    for a in (55, 38, 20):
        prof.append((r * math.sin(math.radians(a)), r * math.cos(math.radians(a))))
    prof.append((0.0, r))
    bm = kit.lathe(prof, segments=8)
    shipkit.along(bm, Vector((sx, sy, sz)))
    c = (lim(0, sx), lim(1, sy), lim(2, sz))
    return kit.move(bm, *c)


# --- the hatch ------------------------------------------------------------------------------------

def hatch_parts():
    hx0, hx1, s, head = 0.89, 1.75, M.HATCH['sill'], M.HATCH['sill'] + M.HATCH['high']
    walls = joined([
        solid_box(0.86, 1.78, s - 0.05, s, -2.69, FRONT - 0.02),                  # sill
        solid_box(0.86, 1.78, head, head + 0.05, -2.69, FRONT - 0.02),            # head
        solid_box(hx0 - 0.05, hx0, s - 0.06, head + 0.06, -2.70, FRONT - 0.015),  # inboard jamb
        solid_box(hx1, hx1 + 0.05, s - 0.06, head + 0.06, -2.70, FRONT - 0.015),  # outboard jamb
    ])
    w, hh, r, bw = hx1 - hx0, head - s, M.HATCH['r'], 0.07
    cx, cy = M.HATCH['x'], s + hh / 2
    world = face_map('front')
    outer = rrect(cx, cy, w + 2 * bw, hh + 2 * bw, r + bw)
    inner = rrect(cx, cy, w, hh, r)
    frame = loops_solid([(outer, -0.01), (rrect(cx, cy, w + 2 * bw - 0.02, hh + 2 * bw - 0.02, r + bw - 0.01), 0.04),
                         (inner, 0.04), (inner, -0.08)], world, ring=True)
    bolts = []
    per = [(cx + (w / 2 + bw / 2) * sx, cy + dy) for sx in (-1, 1) for dy in (-0.75, -0.25, 0.25, 0.75)]
    per += [(cx + dx, cy + (hh / 2 + bw / 2) * sy) for sy in (-1, 1) for dx in (-0.2, 0.2)]
    for u, v in per:
        bolts.append(prism(rect(u, v, 0.02, 0.02), 0.03, 0.048, world, chamfer=0.004))
    hinges, pins = [], []
    for y in (2.3, 3.4):
        hinges.append(solid_box(1.79, 1.89, y - 0.08, y + 0.08, FRONT - 0.01, FRONT + 0.06, bevel=0.008))
        pins.append(kit.cylinder(0.016, 0.22, at=(1.86, y, FRONT + 0.075), axis='y', segments=10, bevel=0.003))
    return walls, frame, joined(bolts + pins), joined(hinges)


def lamp_parts():
    x, y, z = M.HATCH_LAMP
    body = solid_box(x - 0.17, x + 0.17, y - 0.04, y + 0.04, z - 0.01, z + 0.06, bevel=0.008)
    hood = solid_box(x - 0.21, x + 0.21, y + 0.04, y + 0.055, z - 0.01, z + 0.10, bevel=0.004)
    lens = solid_box(x - 0.14, x + 0.14, y - 0.025, y + 0.025, z + 0.05, z + 0.068, bevel=0.004)
    fx, fy, fz = M.FLOOD
    arm = solid_box(fx - 0.025, fx + 0.025, fy + 0.02, fy + 0.07, FRONT - 0.01, fz + 0.02, bevel=0.006)
    head = kit.box(0.18, 0.08, 0.14, bevel=0.01)
    glass = kit.cylinder(0.06, 0.012, at=(0.0, -0.042, 0.0), axis='y', segments=12, bevel=0.002)
    for bm in (head, glass):
        kit.turn(bm, 'x', -31)
        kit.move(bm, fx, fy, fz + 0.03)
    return joined([body, hood]), lens, joined([arm, head]), glass


# --- the windows and panels -----------------------------------------------------------------------

def window(side, z, y):
    """A flank window: a low bolted doubler plate in the flank's own paint under the drawn doubler
    (0.64 x 0.72, 4 mm proud, chamfered), a thin metal lip 0.025 wide standing 12 mm proud round the
    pane, the pane 5 mm proud: near-flush, centred on PORTS['at']."""
    world = face_map(side)
    w, h, r = M.PORTS['w'], M.PORTS['h'], M.PORTS['r']
    seg = 3
    flange = rrect(z, y, 0.64, 0.72, r + 0.08, seg=seg)
    bevel = rrect(z, y, 0.62, 0.70, r + 0.07, seg=seg)
    lip_o = rrect(z, y, w + 0.05, h + 0.05, r + 0.025, seg=seg)
    lip_t = rrect(z, y, w + 0.038, h + 0.038, r + 0.019, seg=seg)
    inner = rrect(z, y, w, h, r, seg=seg)
    plate = loops_solid([(flange, -0.01), (bevel, 0.004), (inner, 0.004), (inner, -0.01)], world, ring=True)  # in the flank's paint
    ring = loops_solid([(lip_o, -0.002), (lip_t, 0.012), (inner, 0.012), (inner, -0.002)], world, ring=True)
    pane = prism(rrect(z, y, w + 0.004, h + 0.004, r + 0.002, seg=seg), -0.01, 0.005, world)
    bolts = []
    for k in range(8):
        a = math.tau * (k + 0.5) / 8
        u = z + 0.285 * math.copysign(min(1.0, abs(math.cos(a)) * 1.5), math.cos(a))
        v = y + 0.325 * math.copysign(min(1.0, abs(math.sin(a)) * 1.5), math.sin(a))
        bolts.append(prism(rect(u, v, 0.016, 0.016), 0.0, 0.009, world, chamfer=0.003))
    return plate, ring, pane, joined(bolts)


def door_hardware():
    """A hinge pair along the forward edge and a flush latch on the aft edge of the GEAR door and the
    three lower flank doors forward of it, both flanks: metal, standing on the raised panel."""
    parts = []
    for side in ('flank_port', 'flank_stbd'):
        world = face_map(side)
        for z, y, w, h in M.PANELS['flank'][:4]:
            fwd, aft = z + w / 2, z - w / 2
            for dv in (-0.3, 0.3):
                v = y + dv * h
                parts.append(prism(rect(fwd - 0.02, v, 0.05, 0.05 if h > 0.3 else 0.04), 0.0, 0.012, world, chamfer=0.003))  # leaf
                parts.append(prism(rect(fwd + 0.006, v, 0.016, 0.07 if h > 0.3 else 0.055), 0.0, 0.02, world, chamfer=0.005))  # knuckle
            parts.append(prism(rect(aft + 0.045, y, 0.03, 0.09 if h > 0.3 else 0.07), 0.0, 0.011, world, chamfer=0.004))       # latch plate
            parts.append(prism(rect(aft + 0.045, y, 0.012, 0.04), 0.0, 0.016, world, chamfer=0.003))                            # its button
    return joined(parts)


def panels():
    out = {}
    for side in ('flank_port', 'flank_stbd'):
        world = face_map(side)
        out[side] = joined([prism(rect(z, y, w, h), -0.01, 0.005, world, chamfer=0.006) for z, y, w, h in M.PANELS['flank']])
    for face in ('aft', 'front'):
        world = face_map(face)
        out[face] = joined([prism(rect(x, y, w, h), -0.01, 0.005, world, chamfer=0.006) for x, y, w, h in M.PANELS[face]])
    return out


# --- the porch and ladder -------------------------------------------------------------------------

def porch_parts():
    (x0, x1), (z0, z1), top = M.PORCH['x'], M.PORCH['z'], M.PORCH['y']
    deck = solid_box(x0, x1, top - 0.06, top, -2.27, z1 - 0.045, bevel=0.006)
    nosing = solid_box(x0, x1, top - 0.065, top + 0.003, z1 - 0.05, z1, bevel=0.006)
    channels = joined([solid_box(x - 0.025, x + 0.025, top - 0.13, top - 0.055, -2.27, z1 - 0.06, bevel=0.005) for x in (x0 + 0.025, x1 - 0.025)])
    rails = joined([shipkit.beam((x, top - 0.09, -2.27), (x, top - 0.09, z1 - 0.08), 0.016, segments=10) for x in (x0 + 0.16, x1 - 0.16)])
    pr = 0.018
    hy0, hy1 = top - 0.005, top + 1.0
    hand = [
        rod((0.95, hy0, -2.2), (0.95, hy1, -2.2), pr),
        rod((0.95, hy0, -1.61), (0.95, hy1, -1.61), pr),
        rod((0.95, hy1, -2.2 - pr), (0.95, hy1, -1.61 + pr), pr),
        rod((0.95, top + 0.5, -2.2), (0.95, top + 0.5, -1.61), pr * 0.85),
        rod((1.62, hy0, -1.61), (1.62, hy1, -1.61), pr),
        rod((1.62, hy1, -1.61 + pr), (1.62, hy1, -1.85), pr),
    ]
    bases = joined([solid_box(x - 0.035, x + 0.035, top - 0.004, top + 0.018, z - 0.035, z + 0.035)
                    for x, z in ((0.95, -2.2), (0.95, -1.61), (1.62, -1.61))])
    return deck, nosing, joined([channels, bases]), rails, joined(hand)


def ladder_parts():
    (xa, xb), foot, head = M.LADDER['x'], M.LADDER['foot'], M.LADDER['head']
    rails, pads, brackets, rungs = [], [], [], []
    for x in (xa, xb):
        rails.append(bar((x, 0.02, foot), (x, 1.79, head), 0.035, 0.05))
        pads.append(solid_box(x - 0.04, x + 0.04, -0.01, 0.04, foot - 0.06, foot + 0.06))
        brackets.append(solid_box(x - 0.03, x + 0.03, 1.72, 1.81, head - 0.03, head + 0.025))
    for k in range(1, 10):
        z = foot - (k + 0.25) * 0.09
        y = k * 0.185 - 0.017
        rungs.append(rod((xa + 0.012, y, z), (xb - 0.012, y, z), 0.017, sides=10))
    return joined(rails), joined(pads + brackets), joined(rungs)


# --- the part -------------------------------------------------------------------------------------

def build(stand):
    for paint, bm in shell().items():
        stand.add('hull', paint, bm, smooth=30)
    for paint, bm in panels().items():
        stand.add('hull', paint, bm, smooth=20)

    caps, riv = [], []
    for L, ea, eb in edges():
        caps.append(capping(L, ea, eb))
        post = L == 1
        low_flank = L == 2 and eb == (1, -1)
        if post:
            riv.append(rivet_row(L, ea, eb, 0.5))
        elif low_flank:
            riv.append(rivet_row(L, ea, eb, 0.6, margin=0.2))
    for paint, bm in by_paint(joined(caps)).items():                   # the cappings in the faces' own paint:
        stand.add('hull', paint, bm, smooth=40)                         # the bands run round the rolled edge unbroken
    stand.add('hull', 'metal', joined(riv), smooth=20)

    walls, frame, bolts, hinges = hatch_parts()
    stand.add('hull', 'hull', walls, smooth=20)
    stand.add('hull', 'black', joined([frame, hinges]), smooth=40)
    stand.add('hull', 'metal', bolts, smooth=40)
    body, lens, flood, glass = lamp_parts()
    stand.add('hull', 'black', body, smooth=30)
    stand.add('hull', 'lamp_amber', lens, smooth=30)
    stand.add('hull', 'dark', flood, smooth=30)
    stand.add('hull', 'glass', glass, smooth=40)

    rings, panes, bolts = [], [], []
    for side, sign in (('flank_port', 1), ('flank_stbd', -1)):
        plates = []
        for z, y in M.PORTS['at']:
            d, r, p, b = window(side, z, y)
            plates.append(d)
            rings.append(r)
            panes.append(p)
            bolts.append(b)
        stand.add('hull', side, joined(plates), smooth=20)
    stand.add('hull', 'metal', joined(rings), smooth=40)
    stand.add('hull', 'port', joined(panes), smooth=40)
    stand.add('hull', 'metal', joined(bolts + [door_hardware()]), smooth=20)

    deck, nosing, dark, rails, hand = porch_parts()
    stand.add('porch', 'plate', deck, smooth=30)
    stand.add('porch', 'handle', joined([nosing, hand]), smooth=40)
    stand.add('porch', 'dark', dark, smooth=30)
    stand.add('porch', 'metal', rails, smooth=40)

    lrails, lfit, lrungs = ladder_parts()
    stand.add('ladder', 'accent', lrails, smooth=30)
    stand.add('ladder', 'dark', lfit, smooth=30)
    stand.add('ladder', 'plate', lrungs, smooth=40)
