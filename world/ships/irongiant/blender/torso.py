# The Iron Giant's body from the collar to the hips, as Blender builds it for his hull
# (world/ships/blender/README.md): the chest's two thick plates with the overlapping step at the
# break, the collar's dark well with its notch, lip, seven barred uprights and toothed rim, the flank
# vents, the S in its ring, the three bands and the riveted belly pot, the waist column with its skirt,
# the hip axle and its finned drums, and each shoulder's layered pauldron over its rounded cap, the
# standing disc and the four upright plates. Every figure is from measures.py (today's torso.js).
#
# Frame: metres, +z his front, +y up, +x his own left, soles on y = 0, standing at rest. Pieces are
# built in hull coordinates; a node only says what turns together.
#   pelvis  the column, its skirt and rivets, the axle, the hip drums
#   waist   the three bands, the belly pot and its 22 rivets
#   chest   both chest plates, the well, notch, lip, bars, teeth, vents, seams, rivets, the S (breathes)
#   cap_r / cap_l  shell, layer, cap, disc, upright plates, the shell's rivets (cap_r mirrors cap_l)
#
# For the page:
#   - the S: ring 's_ring' and letter 's_red', middle (0, 12.27, 1.207), facing (0, 0.115, 1) (the
#     upper plate's normal), ring outer r 0.44; the page names them ig-s-ring and ig-s-mark.
#   - the upper plate's front is the one flat plane measures.upper_front(y) from the break to the
#     notch; nothing on it within r 0.6 of the S's middle.
#   - the collar's well: open over its dark floor at y 12.85, x -1.05..1.05, z -0.6..1.1, clear r 0.6
#     round (x 0, z 0.1); the neck's lowest ring stands on that floor.
#   - each shoulder's top is flat and level at y 13.20; nothing stands on it 1.62 to 2.34 from the
#     middle; the owner stands at measures.SPOT.
#   - the shoulder shell is open underneath, r 0.5 round the arm's rod below measures.shoulder_at.
#   - the thigh rods pass through the hip drums at (+-1.6, 8.15, 0).
import math

import bmesh
from mathutils import Matrix, Vector

import kit
import shipkit
import measures as M

C = M.CHEST
TOP = C['top']
FLOOR = TOP - M.COLLAR['notch']                                  # the well's floor and the notch's foot: 12.85
NOTCH = M.COLLAR['half']
FLAT = M.COLLAR['flat']
CH = C['chamfer']
BEV = 0.03                                                       # the plates' chamfer
STEP = 0.05                                                      # the lower plate tucks this far under the upper at the break
NORMAL = Vector((0.0, (C['front'][1] - C['front'][0]) / (TOP - C['break'][0]), 1.0)).normalized()
UP_PLANE = Vector((0.0, 1.0, 0.0)) - NORMAL * NORMAL.y
UP_PLANE.normalize()
ACROSS = Vector((1.0, 0.0, 0.0))
PITCH = 0.25                                                     # rivets along an edge
RIVET_R = 0.068                                                  # half again the first round's: each head catches a highlight from 20 m


def lerp(a, b, t):
    return a + (b - a) * t


def across(a, b, step):
    n = max(1, int(round((b - a) / step)))
    return [a + (b - a) * i / n for i in range(n + 1)]


def break_at(x):
    return lerp(C['break'][1], C['break'][0], min(1.0, abs(x) / (C['half'][1] - CH)))


def foot_at(x):
    return lerp(C['bottom'][1], C['bottom'][0], min(1.0, abs(x) / (C['half'][2] - CH)))


def lower_front(x, y):
    """The z of the lower plate's face at (x, y), between its foot and the break."""
    f, b = foot_at(x), break_at(x) + 0.06
    return lerp(C['front'][2], M.upper_front(b) - STEP, (y - f) / (b - f))


def flank_at(y):
    if y >= C['break'][0]:
        return lerp(C['half'][1], C['half'][0], (y - C['break'][0]) / (TOP - C['break'][0]))
    return lerp(C['half'][2], C['half'][1], (y - C['bottom'][0]) / (C['break'][0] - C['bottom'][0]))


# ---- shapes ----

def solid(rings):
    """A closed solid lofted through rings of points (each the same count, bottom first), the two
    ends closed by one face each."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(rings[0])
    for low, high in zip(vs, vs[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((low[j], low[k], high[k], high[j]))
    bm.faces.new(vs[0])
    bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def ring(half, y, ymid, zf, back, xs):
    """The chest's outline at one level: front points at xs (their height on the chevron from ymid
    in the middle to y at the corner), the four chamfered corners, the back."""
    def front(x):
        yy = lerp(ymid, y, min(1.0, abs(x) / (half - CH)))
        return (x, yy, zf(yy))
    pts = [front(x) for x in xs if 0 <= x < half - CH - 0.01]
    pts += [front(half - CH), (half, y, zf(y) - CH), (half, y, back + CH), (half - CH, y, back)]
    pts += [(-(half - CH), y, back), (-half, y, back + CH), (-half, y, zf(y) - CH), front(-(half - CH))]
    pts += [front(-x) for x in reversed(xs) if 0 < x < half - CH - 0.01]
    return pts


def orient(bm, at, u, v, n):
    """Puts a shape built in a local frame (x along u, y along v, z along n) at at."""
    m = Matrix((u, v, n)).transposed()
    for vert in bm.verts:
        vert.co = Vector(at) + m @ vert.co
    if m.determinant() < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


def obox(at, u, n, size, lo, hi, bevel=0.0):
    """A box on a surface facing n: size (along u, across), from lo to hi along n."""
    u = Vector(u).normalized()
    n = Vector(n).normalized()
    u = (u - n * u.dot(n)).normalized()
    v = n.cross(u)
    bm = kit.box(size[0], size[1], hi - lo, at=(0, 0, (lo + hi) / 2), bevel=bevel)
    return orient(bm, at, u, v, n)


def ribbon(p0, p1, n, width=0.008):
    """A hairline seam from p0 to p1 lying on a face of normal n: 3 mm proud, sunk 1 cm."""
    a, b = Vector(p0), Vector(p1)
    return obox((a + b) / 2, b - a, n, ((b - a).length, width), -0.01, 0.003)


_RIVET = None


def rivet(at, n, r=RIVET_R, h=0.035):
    """A low domed rivet head of 8 sides (16 triangles), its foot sunk 1.2 cm."""
    bm = kit.lathe([(0.0, -0.012), (r, 0.0), (0.0, h)], segments=8)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    shipkit.along(bm, Vector(n))
    return kit.move(bm, *at)


def rivets(points):
    """Many rivets as one piece: points are (at, normal)."""
    return kit.join(*[rivet(a, n) for a, n in points]) if points else bmesh.new()


def x_lathe(profile, segments, x):
    """A lathe about the x axis, the profile's y running along +x, centred at x."""
    bm = kit.lathe(profile, segments)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    kit.turn(bm, 'z', -90)
    return bm


def wedge(at, along_x, long, tall, thick):
    """A toothed tab: a foot long by thick, a ridge half as long, tall up."""
    bm = bmesh.new()
    l, t = long / 2, thick / 2
    pts = [(-l, -0.02, -t), (l, -0.02, -t), (l, -0.02, t), (-l, -0.02, t),
           (-l / 2, tall, -t * 0.45), (l / 2, tall, -t * 0.45), (l / 2, tall, t * 0.45), (-l / 2, tall, t * 0.45)]
    v = [bm.verts.new(p if along_x else (p[2], p[1], p[0])) for p in pts]
    for f in ((0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        bm.faces.new([v[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return kit.move(bm, *at)


def on_plane(x, y, proud=0.0):
    """A point on the upper plate's face."""
    return Vector((x, y, M.upper_front(y))) + NORMAL * proud


# ---- the chest ----

def chest_plates():
    xs_up = [0.0, NOTCH]
    xs_lo = [0.0, 0.95, 1.75]
    h0, h1, h2 = C['half']
    back = C['back']
    upper = solid([ring(h1, C['break'][0], C['break'][1], M.upper_front, back, xs_up),
                   ring(h0, TOP, TOP, M.upper_front, back, xs_up)])
    kit.bevel(upper, BEV)
    # The well (a little wider than the liner that lines it) and the notch through the front.
    upper = kit.carve(upper, kit.box(2 * NOTCH + 0.08, 1.0, C['front'][0] + 0.6 + 0.04 - 0.14, at=(0, FLOOR - 0.04 + 0.5, (-0.64 + C['front'][0] - 0.1) / 2), bevel=0.0))
    upper = kit.carve(upper, notch_cutter(0.04))
    lb = break_at(0)
    def tuck(p):                                                 # the lower plate's top, 6 cm up under the upper and 5 cm behind its face
        x = p[0] * (h1 - 0.04) / h1 if abs(p[0]) > 2.0 else p[0]
        y = p[1] + 0.06
        if p[2] < 0:                                             # the back and its chamfers: closed plate wall, 4 cm inside the upper's back
            return (x, y, p[2])
        if abs(p[0]) <= h1 - CH + 1e-6:
            return (x, y, lower_front(p[0], y))
        return (x, y, p[2] - STEP)
    lower = solid([ring(h2, C['bottom'][0], C['bottom'][1], lambda y: C['front'][2], back + 0.04, xs_lo),
                   [tuck(p) for p in ring(h1, C['break'][0], lb, M.upper_front, back + 0.04, xs_lo)]])
    bmesh.ops.triangulate(lower, faces=list(lower.faces))        # its quads are twisted: fix every diagonal before the bevel
    kit.bevel(lower, BEV)
    return upper, lower


def notch_cutter(grow=0.0):
    """The notch cut down through the front: sides sloping in from the rim to the flat floor."""
    out = [(-(NOTCH + 0.12 + grow), TOP + 0.4), (-(NOTCH + grow), TOP), (-(FLAT + grow), FLOOR - grow),
           (FLAT + grow, FLOOR - grow), (NOTCH + grow, TOP), (NOTCH + 0.12 + grow, TOP + 0.4)]
    return kit.extrude(out, 1.2, bevel=0.0, plane='xy', at=(0, 0, 1.0))


def well_liner():
    """The dark tub lining the well and the notch's cut faces: 4 cm walls, its floor at 12.85."""
    outer = kit.box(2 * NOTCH + 0.08, TOP - 0.01 - (FLOOR - 0.04), C['front'][0] + 0.64 - 0.12, at=(0, (TOP - 0.01 + FLOOR - 0.04) / 2, (-0.64 + C['front'][0] - 0.12) / 2), bevel=0.0)
    inner = kit.box(2 * NOTCH, 1.0, 2.0, at=(0, FLOOR + 0.5, -0.6 + 1.0), bevel=0.0)
    liner = kit.carve(outer, inner)
    return liner


def collar_bars():
    """Seven upright bars across the notch with a pin through each, the raised lip round the notch,
    the toothed tabs round the rim of the sides and back."""
    bars, pins = [], []
    span = 2 * NOTCH - 0.3
    z = M.upper_front(FLOOR) - 0.16
    high = TOP - 0.04
    for i in range(M.COLLAR['bars']):
        x = -span / 2 + span * i / (M.COLLAR['bars'] - 1)
        bars.append(kit.box(0.12, high - FLOOR + 0.03, 0.1, at=(x, (high + FLOOR - 0.03) / 2, z), bevel=0.015))
        pins.append(((x, high - 0.1, z + 0.045), (0, 0, 1)))
    wide, proud = M.COLLAR['lip']
    edge = [(-(NOTCH + 0.06), TOP), (-FLAT, FLOOR), (FLAT, FLOOR), (NOTCH + 0.06, TOP)]
    lips = []
    for (x0, y0), (x1, y1) in zip(edge, edge[1:]):
        a, b = on_plane(x0, y0), on_plane(x1, y1)
        d = (b - a).normalized()
        out = NORMAL.cross(d)
        if out.dot(Vector((0, -1 if abs(x1 - x0) > 1 else 0, 0)) + Vector((-math.copysign(1, x0 + x1) if abs(x1 - x0) < 1 else 0, 0, 0))) < 0:
            out = -out
        mid = (a + b) / 2 + out * (wide / 2)
        lips.append(obox(mid, d, NORMAL, ((b - a).length + wide, wide), -0.02, proud, bevel=0.012))
    lip = kit.join(*lips)
    lip = kit.carve(lip, kit.box(8, 1, 8, at=(0, TOP + 0.5, 0), bevel=0.0))
    tl, tt, tk = M.COLLAR['tooth']
    teeth = []
    for side in (-1, 1):
        for zz in across(M.COLLAR['back'] + 0.1, C['front'][0] - 0.25, M.COLLAR['pitch']):
            teeth.append(wedge((side * (NOTCH + 0.04 + tk / 2 + 0.01), TOP, zz), False, tl, tt, tk))
    for x in across(-NOTCH + 0.1, NOTCH - 0.1, M.COLLAR['pitch']):
        teeth.append(wedge((x, TOP, M.COLLAR['back'] - 0.04 - tk / 2 - 0.01), True, tl, tt, tk))
    return kit.join(*bars), kit.join(*[rivet(a, n, r=0.035, h=0.02) for a, n in pins]), lip, kit.join(*teeth)


def vents():
    """Three slats each flank under the shoulder shell, in a framed recess."""
    v = M.VENTS
    y = (v['low'] + v['high']) / 2
    h = v['high'] - v['low']
    w = v['z'][1] - v['z'][0]
    h1, h2 = C['half'][1] * (C['half'][1] - 0.04) / C['half'][1], C['half'][2]   # the lower plate's flank (its top ring is drawn in 4 cm)
    y0, y1 = C['bottom'][0], C['break'][0] + 0.06
    slope = (h1 - h2) / (y1 - y0)
    out = {'frame': [], 'slats': [], 'back': []}
    for side in (-1, 1):
        g = shipkit.grille(w, h, slats=v['count'], depth=0.07, rim=0.06, tilt=35.0)
        n = Vector((side, -slope, 0.0)).normalized()
        at = Vector((side * (h2 + slope * (y - y0) - 0.012), y, (v['z'][0] + v['z'][1]) / 2))
        shipkit.place_all(g, at, n, (0, 1, 0))
        for k in out:
            out[k].append(g[k])
    return {k: kit.join(*b) for k, b in out.items()}


def seams():
    """Hairline seams: the upper plate's at the notch line, the lower plates' at 0 and +-0.95,
    +-1.75, and down the back."""
    out = []
    for side in (-1, 1):
        x = side * (NOTCH + 0.2)
        out.append(ribbon(on_plane(x, TOP - 0.25, 0.0), on_plane(x, break_at(x) + 0.02, 0.0), NORMAL))
    for x in (-1.75, -0.95, 0.0, 0.95, 1.75):
        f, b = foot_at(x) + 0.03, break_at(x) + 0.02
        p0 = Vector((x, f, lower_front(x, f)))
        p1 = Vector((x, b, lower_front(x, b)))
        n = (p1 - p0).cross(ACROSS).normalized()
        if n.z < 0:
            n = -n
        out.append(ribbon(p0, p1, n))
    for x in (-1.5, -0.6, 0.6, 1.5):
        out.append(ribbon((x, TOP - 0.04, C['back']), (x, C['break'][0] + 0.02, C['back']), (0, 0, -1)))
        out.append(ribbon((x, C['break'][0] - 0.01, C['back'] + 0.04), (x, C['bottom'][0] + 0.04, C['back'] + 0.04), (0, 0, -1)))
    return kit.join(*out)


def chest_rivets():
    s = Vector(M.S_MARK['at'])
    free = lambda x, y: math.hypot(x - s.x, y - s.y) > 0.62
    pts = []
    for side in (-1, 1):
        for x in across(NOTCH + 0.28, 2.15, PITCH):
            pts.append((on_plane(side * x, TOP - 0.11), NORMAL))
        for x in across(0.7, 2.1, PITCH):
            y = break_at(x) + 0.1
            if free(side * x, y):
                pts.append((on_plane(side * x, y), NORMAL))
        for y in across(break_at(NOTCH + 0.2) + 0.3, TOP - 0.36, PITCH):
            pts.append((on_plane(side * (NOTCH + 0.2 + 0.0), y), NORMAL))
        # lower plates: under the step, along the foot, beside the seams
        for x in across(0.12, 2.05, PITCH):
            for y in (break_at(x) - 0.06, foot_at(x) + 0.13):
                if y < foot_at(x) + 0.1 and x > 1.85:
                    continue
                if x > C['half'][2] - CH - 0.05 and y < break_at(x) - 0.1:
                    continue
                pts.append(((side * x, y, lower_front(side * x, y)), (0, 0.15, 1)))
    for x in across(-2.0, 2.0, 0.5):
        pts.append(((x, TOP - 0.13, C['back']), (0, 0, -1)))
    return rivets(pts)


def s_mark():
    """The S in its ring, lying on the upper plate: the ring an annulus, the letter a strip."""
    m = M.S_MARK
    at = Vector(m['at'])
    ring = kit.lathe([(m['ring'] - m['band'], -0.012), (m['ring'], -0.012), (m['ring'], m['proud']), (m['ring'] - m['band'], m['proud'])], segments=40, closed=True)
    orient(ring, at, ACROSS, NORMAL, -UP_PLANE)
    bmesh.ops.recalc_face_normals(ring, faces=ring.faces)
    path = [(0.44, 0.86), (0.2, 0.99), (-0.2, 0.97), (-0.43, 0.8), (-0.35, 0.61), (-0.04, 0.52), (0.3, 0.43), (0.45, 0.24), (0.27, 0.04), (-0.12, 0.0), (-0.46, 0.13)]
    wide = (m['ring'] - m['band']) * 1.1
    pts = [Vector((u * wide, (v - 0.5) * m['tall'], 0)) for u, v in path]
    smooth = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for k in range(3):
            t = k / 3
            smooth.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t))
    smooth.append(pts[-1])
    bm = bmesh.new()
    half = m['strip'] / 2
    rows = []
    for i, p in enumerate(smooth):
        d = (smooth[min(i + 1, len(smooth) - 1)] - smooth[max(i - 1, 0)]).normalized()
        side = Vector((-d.y, d.x, 0))
        rows.append([bm.verts.new(p + side * half + Vector((0, 0, z))) for z in (-0.012, m['proud'] + 0.004)] +
                    [bm.verts.new(p - side * half + Vector((0, 0, z))) for z in (m['proud'] + 0.004, -0.012)])
    for a, b in zip(rows, rows[1:]):
        for j in range(4):
            k = (j + 1) % 4
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bm.faces.new(rows[0])
    bm.faces.new(list(reversed(rows[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    orient(bm, at, ACROSS, UP_PLANE, NORMAL)
    return ring, bm


# ---- the waist: bands and belly ----

def bands():
    b = M.BANDS
    pitch = (b['high'] - b['low']) / b['count']
    r = lambda y: lerp(b['r'][0], b['r'][1], (y - b['low']) / (b['high'] - b['low']))
    plates = []
    for i in range(b['count']):
        y0 = b['low'] + i * pitch
        y1 = y0 + pitch * 0.74
        r0, r1 = r(y0), r(y1)
        e = 0.025
        plates.append(kit.lathe([(0.0, y0), (r0 - e, y0), (r0, y0 + e), (r1, y1 - e), (r1 - e, y1), (0.0, y1)], segments=28))
    core = kit.lathe([(0.0, b['low'] - 0.05), (b['r'][1] - 0.07, b['low'] - 0.05), (b['r'][1] - 0.07, b['high'] + 0.06), (0.0, b['high'] + 0.06)], segments=24)
    out = kit.join(*plates)
    bmesh.ops.recalc_face_normals(out, faces=out.faces)
    # their back stays inside the chest's lower back plate (they are wider than the chest is deep)
    out = kit.carve(out, kit.box(4.0, 2.0, 1.0, at=(0, (b['low'] + b['high']) / 2, C['back'] + 0.08 - 0.5), bevel=0.0))
    bmesh.ops.recalc_face_normals(core, faces=core.faces)
    return out, core


def belly():
    b = M.BELLY
    R, F = b['r'], b['foot']
    lo = b['low']
    rr = R - F                                                   # a tight radius from the flat bottom up into the wall
    prof = [(0.0, lo), (F, lo)]
    for k in range(1, 5):
        a = k / 4 * math.pi / 2
        prof.append((F + rr * math.sin(a), lo + rr * (1 - math.cos(a))))
    band0, band1 = lo + rr + 0.13, b['high'] - 0.27              # the straight band that carries the ring of rivets
    prof += [(R, band0 - 0.11), (R + 0.04, band0 - 0.09), (R + 0.04, band0 - 0.02), (R, band0),
             (R, band1), (R + 0.04, band1 + 0.02), (R + 0.04, band1 + 0.08), (R, band1 + 0.1),
             (1.36, b['high']), (1.36, b['high'] + 0.05), (0.0, b['high'] + 0.05)]
    pot = kit.lathe(prof, segments=32)
    bmesh.ops.recalc_face_normals(pot, faces=pot.faces)
    pts = []
    for i in range(b['rivets']):
        a = math.tau * (i + 0.5) / b['rivets']
        n = Vector((math.sin(a), 0, math.cos(a)))
        pts.append((n * (R - 0.004) + Vector((0, (band0 + band1) / 2, 0)), n))
    return pot, kit.join(*[rivet(a, n, r=0.06, h=0.045) for a, n in pts])


# ---- the pelvis: column, axle, drums ----

def pelvis():
    c = M.COLUMN
    r = c['r']
    col = kit.lathe([(0.0, c['low'] - 0.02), (r + 0.05, c['low'] - 0.02), (r + 0.07, c['low'] + 0.02), (r + 0.07, c['low'] + 0.13), (r, c['low'] + 0.16),
                     (r, 8.66), (0.85, 8.68), (0.85, 8.88), (1.0, 8.9), (1.0, 9.12), (0.0, 9.12)], segments=28)
    bmesh.ops.recalc_face_normals(col, faces=col.faces)
    pts = [((0.0, 7.72 + i * 0.22, r - 0.004), (0, 0, 1)) for i in range(c['rivets'])]
    ribs = []
    for deg in (-140, -90, -40, 40, 90, 140):                    # panel ribs down the column either side of the rivet row
        rib = kit.box(0.06, 8.64 - 7.64, 0.07, at=(0, (8.64 + 7.64) / 2, r + 0.01), bevel=0.0)
        kit.turn(rib, 'y', deg)
        ribs.append(rib)
    ax = M.AXLE
    axle = kit.cylinder(ax['r'], 2 * M.HIP_DRUM['x'], at=(0, ax['y'], 0), axis='x', segments=24, bevel=0.0)
    drums, fins, hubs, bolts = [], [], [], []
    d = M.HIP_DRUM
    w, R = d['wide'], d['r']
    for side in (-1, 1):
        prof = [(0.0, -w / 2), (R + 0.06, -w / 2), (R + 0.06, -w / 2 + 0.07), (R, -w / 2 + 0.08),
                (R, w / 2 - 0.08), (R + 0.06, w / 2 - 0.07), (R + 0.06, w / 2), (0.0, w / 2)]
        drum = x_lathe(prof, 28, 0)
        kit.move(drum, side * d['x'], M.HIP, 0)
        drums.append(drum)
        hp = [(0.0, -w / 2 - 0.14), (0.23, -w / 2 - 0.14), (0.23, -w / 2 - 0.08), (0.37, -w / 2 - 0.08), (0.37, -w / 2 - 0.02),
              (0.37, w / 2 + 0.02), (0.37, w / 2 + 0.08), (0.23, w / 2 + 0.08), (0.23, w / 2 + 0.14), (0.0, w / 2 + 0.14)]
        hub = x_lathe(hp, 24, 0)                                 # the stepped hub through both faces
        hubs.append(kit.move(hub, side * d['x'], M.HIP, 0))
        for k in range(d['fins']):
            a = math.tau * (k + 0.5) / d['fins']
            # radial fins standing off the barrel, the rims' full width
            fin = kit.box(w + 0.02, 0.2, 0.07, at=(0, R + 0.03, 0), bevel=0.0)
            kit.turn(fin, 'x', math.degrees(a))
            fins.append(kit.move(fin, side * d['x'], M.HIP, 0))
            for f in ((side,) if k % 2 else ()):                 # bolts on the outer face only
                bolts.append(((side * d['x'] + f * (w / 2 + 0.03 - 0.004), M.HIP + 0.56 * math.cos(a + math.pi / 8), 0.56 * math.sin(a + math.pi / 8)), (f, 0, 0)))
    return col, axle, kit.join(*drums, *hubs), kit.join(*fins, *ribs), kit.join(*[rivet(a, n, r=0.075, h=0.05) for a, n in pts], rivets(bolts))


# ---- a shoulder (built on his left, +x) ----

def shoulder():
    p = M.PAULDRON
    sx, sy, _ = M.shoulder_at(1)
    def hollow(bm):                                              # the rod's channel and the ball's pocket as one cutter, r 0.52 from under the shell up past the ball
        return kit.carve(bm, kit.cylinder(0.52, 2.52, at=(sx, sy - 1.0 + 0.26, 0), segments=20, bevel=0.0))
    z0, z1 = p['z']
    shell = kit.extrude(p['shell'], z1 - z0, bevel=0.035, plane='xy', at=(0, 0, (z0 + z1) / 2))
    shell = hollow(shell)
    lz0, lz1 = p['layer_z']
    layer = kit.extrude(p['layer'], lz1 - lz0, bevel=0.025, plane='xy', at=(0, 0, (lz0 + lz1) / 2))
    (cx, cy), cr = p['cap']
    cap = kit.cylinder(cr, z1 - z0 - 0.12, at=(cx, cy, (z0 + z1) / 2), axis='z', segments=24, bevel=0.03)
    cap = kit.carve(cap, kit.box(3, 2, 3, at=(cx, cy + 1.0 + 0.05, 0), bevel=0.0))
    cap = hollow(cap)
    dd = M.DISC
    r, t = dd['r'], dd['thick']
    rim = kit.lathe([(r - 0.18, -t / 2), (r - 0.03, -t / 2), (r, -t / 2 + 0.03), (r, t / 2 - 0.03), (r - 0.03, t / 2), (r - 0.18, t / 2)], segments=40, closed=True)
    bmesh.ops.recalc_face_normals(rim, faces=rim.faces)
    kit.turn(rim, 'z', -90)
    face = x_lathe([(0.0, -(t - 0.07) / 2), (r - 0.17, -(t - 0.07) / 2), (r - 0.17, (t - 0.07) / 2), (0.0, (t - 0.07) / 2)], 40, 0)
    hub = x_lathe([(0.0, -t / 2 - 0.04), (0.29, -t / 2 - 0.04), (0.32, -t / 2 - 0.01), (0.32, t / 2 + 0.01), (0.29, t / 2 + 0.04), (0.0, t / 2 + 0.04)], 24, 0)
    for b in (rim, face, hub):
        kit.move(b, dd['x'], dd['y'], dd['z'])
    bolts = []
    for s in (-1,):                                              # the inner face's bolts; the outer face is inside the shell
        for k in range(6):
            a = math.tau * k / 6
            bolts.append(((dd['x'] + s * (t / 2 + 0.04 - 0.005), dd['y'] + 0.22 * math.cos(a), dd['z'] + 0.22 * math.sin(a)), (s, 0, 0)))
    ups = []
    pl = M.PLATES
    for i, x in enumerate(pl['at']):                             # flat-topped slabs running most of the top's depth, a slanted leading edge, stepping down outward
        t = pl['tall'] - 0.07 * i
        out = [(-0.95, -0.03), (0.85, -0.03), (0.85, 0.07), (0.42, t), (-0.88, t), (-0.95, t - 0.07)]
        ups.append(kit.extrude(out, pl['thick'], bevel=0.012, plane='zy', at=(x, TOP, pl['z'])))
    a, b, c = p['shell'][:3]
    heads = [(lerp(a[0], b[0], k), lerp(a[1], b[1], k) - 0.1) for k in (0.15, 0.4, 0.65, 0.9)]
    heads += [(lerp(b[0], c[0], k) + 0.02, lerp(b[1], c[1], k) - 0.12) for k in (0.35, 0.7)]
    heads += [(3.62, y) for y in across(12.2, 13.05, PITCH)]
    pts = [((x, y, z1 - 0.004), (0, 0, 1)) for x, y in heads]
    return {'hull': kit.join(shell, rim), 'plate': kit.join(layer, cap, hub, *ups), 'dark': face, 'rivet': rivets(pts + bolts)}


def build(stand):
    upper, lower = chest_plates()
    stand.add('chest', 'hull', upper)
    stand.add('chest', 'plate', lower)
    stand.add('chest', 'dark', well_liner())
    bars, pins, lip, teeth = collar_bars()
    stand.add('chest', 'plate', bars)
    stand.add('chest', 'rivet', pins)
    stand.add('chest', 'hull', lip)
    stand.add('chest', 'plate', teeth)
    v = vents()
    stand.add('chest', 'plate', v['frame'])
    stand.add('chest', 'plate', v['slats'])
    stand.add('chest', 'dark', v['back'])
    stand.add('chest', 'seam', seams())
    stand.add('chest', 'rivet', chest_rivets())
    ring, letter = s_mark()
    stand.add('chest', 's_ring', ring)
    stand.add('chest', 's_red', letter)
    b, core = bands()
    stand.add('waist', 'plate', b)
    stand.add('waist', 'seam', core)                             # the gaps' floor: a shade under the bands, never a black core
    pot, heads = belly()
    stand.add('waist', 'plate', pot)
    stand.add('waist', 'rivet', heads)
    col, axle, drums, fins, heads = pelvis()
    stand.add('pelvis', 'plate', col)
    stand.add('pelvis', 'bare', axle)
    stand.add('pelvis', 'plate', drums)
    stand.add('pelvis', 'plate', fins)
    stand.add('pelvis', 'rivet', heads)
    for key, side in M.SIDES:
        for paint, bm in shoulder().items():
            if side < 0:
                kit.mirror(bm, 'x')
            stand.add('cap_' + key, paint, bm)
