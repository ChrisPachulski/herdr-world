# The Iron Giant's head and neck, modelled for his Blender hull (world/ships/blender/README.md).
# Builds the nodes neck, head, jaw and the four eye shutters (lid_r_top, lid_r_low, lid_l_top,
# lid_l_low), each on its true pivot from measures.py, to today's figures (head.js, plan.js SKULL):
# - neck: a bellows of four thin discs of alternating radius with chamfered edges and dark gaps
#   between, on a dark sleeve, and the dark core that runs up past the jaw's hinge.
# - head: one unbroken bullet dome (its own piece, 'hull', smooth, no seam across the face) with a
#   dark mouth slit over the jaw's lip that rises toward the ears, the dent high on its left in fine cells,
#   the crest tapering up from between the eyes over the crown and down the back, hooked at the top
#   into the fin whose tip is the top of him (M.TALL), two deep sockets with a stepped rim, a lamp
#   each, tall round-topped ear plates with a stepped boss, a ringed bolt and a stout leaning rod, four slots
#   sunk into the back of the dome over dark inserts, and a dark floor under the dome.
# - jaw: a deep squared bucket hugging the dome (3.5 cm proud each side), its lip rising from the
#   chin to the ears, a 3 cm wall at its top lip, a dark floor inside, a closed bottom, two seams
#   down the chin panel and a hinge cheek each side under the ear plate.
# - lid_*: each shutter a half shell of r 0.187 in its socket, modelled open (swung M.LID_OPEN back
#   into the socket about the socket's own across axis); the page shuts them by turning the nodes.
# Frame: metres, the hull's (+z his front, +y up, +x his own left). The head's figures are built in
# the head joint's frame and moved by M.HEAD_AT; the neck's in the neck joint's frame, moved by M.NECK_AT.
# For the page:
# - no livery face: he is plain steel; the dome's face is clean from the mouth line to the crown.
# - eye lamps: middle M.eye_at(side)[0] + out * (EYE['deep'] + 0.003), radius EYE['r'], facing out
#   (sin 0.51 * side, 0, cos 0.51); the halo hangs a little in front of it.
# - dent: middle M.dent_at() in the head frame, radius DENT['wide'], DENT['deep'] at its middle.
# - jaw hinge: the jaw node's pivot (M.HEAD_AT), the ear bolts at (+-(EAR x + plate / 2), 14.01, 0.15).
import math

import bmesh
from mathutils import Vector

import kit
import measures as M

HX, HY, HZ = M.HEAD_AT
NX, NY, NZ = M.NECK_AT
LOW, HIGH = M.DOME_LOW, M.CROWN
RX, RZ = M.SKULL_WIDE / 2, M.SKULL_DEEP / 2
TAU = 2 * math.pi
# The judge's figures for this round, kept here because measures.py is shared and read-only to the
# head's lane; the pivots, the crown, the eyes and the fin's tip are measures.py's, unchanged.
FLAT = 0.6                                  # the dome runs straight this share of its height (measures: 0.5)
ROUND = LOW + FLAT * (HIGH - LOW)           # where the dome starts to round over
JAW_W = 1.2 * M.SIZE                        # the jaw's width: a 3.5 cm lip proud of the dome each side
JAW_FRONT = RZ + 0.06                       # the jaw's front, just proud of the face (measures jut: 0.21)
JAW_BACK = -(RZ + 0.03)                     # its back, just proud of the dome's
JAW_D = JAW_FRONT - JAW_BACK
JAW_ZC = (JAW_FRONT + JAW_BACK) / 2
JAW_BOTTOM = -0.56 * M.SIZE                 # a deep chin (measures: -0.48 * SIZE)
SMILE = 0.10                                # the jaw's lip rises this much from the chin to the ears
NECK_DISCS = 4                              # the neck's stack of thin discs between the old rings' foot and top


def bullet(y):
    """The dome's half width and half depth at height y in the head's frame (M.bullet with FLAT)."""
    t = min(1.0, max(0.0, (y - LOW) / (HIGH - LOW)))
    k = 1.0 if t <= FLAT else math.sqrt(max(0.0, 1 - ((t - FLAT) / (1 - FLAT)) ** 2))
    return RX * k, RZ * k


def lip(a):
    """The jaw's top lip (and the mouth's line) at a radians round from straight ahead."""
    c = max(0.0, math.cos(a))
    return LOW + SMILE * (1 - c ** 3)


def jaw_edge(a):
    """The jaw's outline at its fullest: (x, z) in the head's frame, a squared superellipse."""
    c, s = math.cos(a), math.sin(a)
    k = (abs(s) ** 5 + abs(c) ** 5) ** (-1 / 5)
    return JAW_W / 2 * k * s, JAW_ZC + JAW_D / 2 * k * c


_DR = bullet(M.DENT['high'])
DENT_AT = Vector((_DR[0] * math.sin(M.DENT['around']), M.DENT['high'], _DR[1] * math.cos(M.DENT['around'])))


def head(bm):
    return kit.move(bm, HX, HY, HZ)


def tidy(bm):
    """Merges points that coincide (a grid's pole) and turns every face outward."""
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def grid_solid(point, us, vs, periodic=False):
    """A closed solid between two sheets over the grid us x vs: point(u, v, s) with s 0 the inner
    sheet and 1 the outer. periodic closes u round on itself."""
    bm = bmesh.new()
    sheets = [[[bm.verts.new(point(u, v, s)) for v in vs] for u in us] for s in (0, 1)]
    nu, nv = len(us), len(vs)
    ui = range(nu) if periodic else range(nu - 1)
    for s in (0, 1):
        g = sheets[s]
        for i in ui:
            k = (i + 1) % nu
            for j in range(nv - 1):
                q = (g[i][j], g[k][j], g[k][j + 1], g[i][j + 1])
                bm.faces.new(q if s else q[::-1])
    a, b = sheets
    for i in ui:  # the v ends
        k = (i + 1) % nu
        bm.faces.new((a[i][0], a[k][0], b[k][0], b[i][0]))
        bm.faces.new((b[i][-1], b[k][-1], a[k][-1], a[i][-1]))
    if not periodic:  # the u ends
        for j in range(nv - 1):
            bm.faces.new((b[0][j], b[0][j + 1], a[0][j + 1], a[0][j]))
            bm.faces.new((a[-1][j], a[-1][j + 1], b[-1][j + 1], b[-1][j]))
    return tidy(bm)


def _along_z(bm):
    return kit.turn(bm, 'x', 90)  # +y onto +z


def shaped(profile, segments):
    """A lathe of profile (radius, y) turned onto +z: built along +y, y becomes z."""
    return _along_z(kit.lathe(profile, segments))


# ---------------------------------------------------------------------------------------------
# The dome.

def spaced(count, centre, near, fine):
    """count angles round a circle, twice as close within near of centre."""
    steps = [fine if abs(((i + 0.5) / count - centre + 0.5) % 1.0 - 0.5) < near else 1.0 for i in range(count)]
    out, at, total = [], 0.0, sum(steps)
    for v in steps:
        out.append(TAU * at / total)
        at += v
    return out


def dome_point(a, y, off=0.0):
    rx, rz = bullet(y)
    p = Vector((rx * math.sin(a), y, rz * math.cos(a)))
    if rx > 1e-6 and off:
        n = Vector((math.sin(a) / rx, 0.0, math.cos(a) / rz)).normalized()
        p += n * off
    return p


def dent_depth(p):
    d = (p - DENT_AT).length / M.DENT['wide']
    return 0.0 if d >= 1 else M.DENT['deep'] * (1 - d * d) ** 2


def dome():
    """The bullet dome as its own closed solid: a grid of 48 columns (finer at the dent), rows finer
    through the dent, a pole at the crown, a floor underneath."""
    cols = spaced(48, M.DENT['around'] / TAU, 0.05, 0.5)
    if min(abs((a - M.DENT['around'] + math.pi) % TAU - math.pi) for a in cols) > 0.01:
        cols = sorted(cols + [M.DENT['around']])                         # a column through the dent's middle
    ys = [LOW, 0.40, 0.47, 0.54, ROUND]
    betas = [0.13, 0.26, 0.35, 0.44, 0.54, 0.66, 0.90, 1.22]
    ys += [ROUND + math.sin(b) * (HIGH - ROUND) for b in betas]
    for k in range(-4, 5):                                               # rows every 4 cm through the dent
        y = M.DENT['high'] + 0.04 * k
        if LOW < y < HIGH - 0.02 and all(abs(y - q) > 0.012 for q in ys):
            ys.append(y)
    rows = [(y, 0.0) for y in sorted(ys)]
    bm = bmesh.new()
    ring = []
    for y, inset in rows:
        line = []
        for a in cols:
            p = dome_point(a, y)
            if inset:
                p = dome_point(a, y, -inset)
            d = dent_depth(p)
            if d > 0:
                out = math.hypot(p.x, p.z)
                p.x *= (out - d) / out
                p.z *= (out - d) / out
            line.append(bm.verts.new(p))
        ring.append(line)
    n = len(cols)
    for low, high in zip(ring, ring[1:]):
        for i in range(n):
            k = (i + 1) % n
            bm.faces.new((low[i], low[k], high[k], high[i]))
    pole = bm.verts.new((0.0, HIGH, 0.0))
    for i in range(n):
        bm.faces.new((ring[-1][i], ring[-1][(i + 1) % n], pole))
    bm.faces.new(list(reversed(ring[0])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def on_skin(p):
    """The point of the dome's skin (dent and all) on p's bearing at p's height."""
    rx, rz = bullet(min(HIGH, max(LOW, p.y)))
    if rx < 1e-6 or math.hypot(p.x, p.z) < 1e-6:
        return p.copy()
    ratio = math.hypot(p.x / rx, p.z / rz)
    on = Vector((p.x / ratio, p.y, p.z / ratio))
    d = dent_depth(on)
    out = math.hypot(on.x, on.z)
    return Vector((on.x * (out - d) / out, on.y, on.z * (out - d) / out))


def off_skin(p):
    """How far p lies off the dome's skin (dent and all), along its bearing."""
    rx, rz = bullet(min(HIGH, max(LOW, p.y)))
    out = math.hypot(p.x, p.z)
    if rx < 1e-6 or out < 1e-6:
        return 0.0
    ratio = math.hypot(p.x / rx, p.z / rz)
    on = Vector((p.x / ratio, p.y, p.z / ratio))                         # the skin's point on this bearing, before the dent
    return abs((1 - ratio) * out / ratio - dent_depth(on))


def split_skin(bm, gap=0.005):
    """The carved dome as its skin (and floor) and the walls the sockets and slots cut into it:
    a face with a corner more than gap off the skin is a wall. Corners within gap of it are set on
    it first: a cut's rim lies on a flat cell, short of the round."""
    for v in bm.verts:
        if off_skin(v.co) <= gap:
            v.co = on_skin(v.co)
    bm.faces.ensure_lookup_table()
    wall = {i for i, f in enumerate(bm.faces) if any(off_skin(v.co) > gap for v in f.verts)}
    other = bm.copy()
    other.faces.ensure_lookup_table()
    bmesh.ops.delete(other, geom=[f for i, f in enumerate(other.faces) if i not in wall], context='FACES')
    bmesh.ops.delete(bm, geom=[f for i, f in enumerate(bm.faces) if i in wall], context='FACES')
    return bm, other


def floor_under_dome():
    """The dark floor under the dome, 3 mm below its foot, its edge 12 mm in from the skin."""
    return kit.loft([{'y': LOW - 0.003, 'rx': RX - 0.012, 'rz': RZ - 0.012}, {'y': LOW + 0.02, 'rx': RX - 0.012, 'rz': RZ - 0.012}], segments=16)


def mouth_line():
    """The mouth: a dark slit on the dome just over the jaw's lip, level across the chin and rising
    with the lip toward the ear plates (the smile line of frames 03 and 43)."""
    us = [-1.5 + 3.0 * i / 10 for i in range(11)]
    return grid_solid(lambda u, v, s: dome_point(u, lip(u) - 0.004 + v, -0.012 if s == 0 else 0.003), us, [0.0, 0.034])


# ---------------------------------------------------------------------------------------------
# The eyes.

def socket_frame(side):
    """The back of a socket in the head frame, and its across, up and out vectors."""
    at, out = M.eye_at(side)
    back = Vector(at) - Vector((HX, HY, HZ))
    L = M.EYE_LOOK
    return back, Vector((math.cos(L), 0, -side * math.sin(L))), Vector((0, 1, 0)), Vector(out)


def to_frame(bm, origin, x, y, z):
    for v in bm.verts:
        c = v.co.copy()
        v.co = origin + x * c.x + y * c.y + z * c.z
    return bm


def socket_cutter(side):
    o, x, y, z = socket_frame(side)
    return to_frame(shaped([(0, -0.004), (M.EYE['socket'] + 0.003, -0.004), (M.EYE['socket'] + 0.003, 0.30), (0, 0.30)], 16), o, x, y, z)


def eye(side):
    """The dark socket (a cup with a stepped rim), the dark barrel and the lamp, in the head frame."""
    o, x, y, z = socket_frame(side)
    r, deep = M.EYE['socket'], M.EYE['deep']
    cup = shaped([(0, -0.02), (r, -0.02), (r, deep - 0.035), (r + 0.026, deep + 0.014), (r + 0.006, deep + 0.022),
                  (r - 0.012, deep + 0.038), (r - 0.012, 0.0), (0, 0.0)], 24)
    lamp = shaped([(0, deep - 0.016), (M.EYE['r'], deep - 0.016), (M.EYE['r'], deep + 0.003), (0, deep + 0.003)], 18)
    return [to_frame(s, o, x, y, z) for s in (cup, lamp)]


def lid(side, top):
    """A shutter: a quarter shell of r 0.187 over the top or bottom of the lamp, swung open
    LID_OPEN back into the socket, in the hull."""
    R = M.EYE['socket'] * 0.95
    u0 = 0.0 if top else math.pi
    us = [u0 + math.pi * i / 5 for i in range(6)]
    vs = [0.0, 0.8, math.pi / 2]
    shell = grid_solid(lambda u, v, s: Vector((math.sin(v) * math.cos(u), math.sin(v) * math.sin(u), math.cos(v))) * (R - (0.012 if s == 0 else 0.0)), us, vs)
    kit.turn(shell, 'x', math.degrees(-M.LID_OPEN if top else M.LID_OPEN))
    o, x, y, z = socket_frame(side)
    hinge = Vector(M.lid_at(side, top)) - Vector((HX, HY, HZ))
    return head(to_frame(shell, hinge, x, y, z))


# ---------------------------------------------------------------------------------------------
# The crest and its fin.

def crest():
    """The ridge from between the eyes over the crown and down the back, tapering in at both ends."""
    w, p = M.CREST['wide'], M.CREST['proud']
    cap = HIGH - ROUND
    front = [-0.55, -0.3, 0.0, 0.2, 0.5, 0.8, 1.05, 1.3, math.pi / 2]
    back = [1.3, 1.05, 0.8, 0.55, 0.3, 0.08]
    path = [(b, 1) for b in front] + [(b, -1) for b in back[1:]]
    sec = [(-0.5, -0.012), (0.5, -0.012), (0.5, 0.65), (0.3, 1.0), (-0.3, 1.0), (-0.5, 0.65)]
    bm = bmesh.new()
    rings = []
    n = len(path)
    for i, (b, s) in enumerate(path):
        if b < 0:  # down the straight face, between the eyes
            pt, nrm = Vector((0, ROUND + cap * b, RZ)), Vector((0, 0, 1))
        else:
            pt = Vector((0, ROUND + cap * math.sin(b), s * RZ * math.cos(b)))
            nrm = Vector((0, math.sin(b) / cap, s * math.cos(b) / RZ)).normalized()
        t = min(1.0, i / 3.0, (n - 1 - i) / 2.0)
        ww, pp = w * (0.35 + 0.65 * t), p * (0.25 + 0.75 * t)
        rings.append([bm.verts.new(pt + Vector((sx * ww, 0, 0)) + nrm * (sy * pp if sy > 0 else sy)) for sx, sy in sec])
    for a, b in zip(rings, rings[1:]):
        for j in range(len(sec)):
            k = (j + 1) % len(sec)
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    tidy(bm)
    return bm


def quad(p0, c, p1, steps=6):
    return [tuple((1 - t) ** 2 * p0[i] + 2 * (1 - t) * t * c[i] + t * t * p1[i] for i in range(2)) for t in [k / steps for k in range(1, steps + 1)]]


def fin():
    """The hooked fin on the crown, an outline in (z, y) thickened across, its tip at M.TALL."""
    s = M.SIZE
    tip = M.TALL - HY
    a = (0.13 * s, HIGH - 0.03)
    outline = [a] + quad(a, (0.05 * s, tip - 0.1 * s), (-0.05 * s, tip), 4) + quad((-0.05 * s, tip), (-0.12 * s, tip - 0.05 * s), (-0.15 * s, HIGH - 0.06), 3)[:-1] + [(-0.15 * s, HIGH - 0.06), (-0.10 * s, HIGH - 0.10), (0.08 * s, HIGH - 0.09)]
    bm = kit.extrude(outline, M.CREST['proud'], bevel=0.006, plane='zy')
    top = max(v.co.y for v in bm.verts)
    return kit.move(bm, 0, tip - top, 0)


# ---------------------------------------------------------------------------------------------
# The ears, the slots.

def ear(side):
    """The ear plate: a tall tab with a round top from the jaw's hinge up to the eyes, a stepped
    round boss with a ringed bolt on the hinge, and a stout rod on its own boss leaning back."""
    w = M.EAR['plate'][0]
    x0, z0 = side * M.EAR['x'], M.EAR['z']
    y_low, y_top, d = -0.22, 0.40, 0.42
    rr = d / 2
    outline = [(z0 - d / 2, y_low + 0.04), (z0 - d / 2 + 0.04, y_low), (z0 + d / 2 - 0.04, y_low), (z0 + d / 2, y_low + 0.04)]
    outline += [(z0 + rr * math.cos(math.pi * k / 4), y_top - rr + rr * math.sin(math.pi * k / 4)) for k in range(5)]
    plate = kit.extrude(outline, w, bevel=0.012, plane='zy', at=(x0, 0, 0))
    b = M.EAR['bolt']
    boss = kit.lathe([(0, -0.01), (0.15, -0.01), (0.15, 0.02), (0.11, 0.05), (0, 0.05)], 16)
    bolt = kit.lathe([(0, 0.04), (b, 0.04), (b, 0.07), (b * 0.55, 0.09), (0, 0.09)], 16)
    for bm in (boss, bolt):
        kit.turn(bm, 'z', -90 * side)
        kit.move(bm, x0 + side * w / 2, M.EAR['y'], z0)
    long, _, lean = M.EAR['rod']
    r = 0.045
    foot = Vector((x0, y_top - 0.06, z0 - 0.02))
    rod = kit.lathe([(0, -0.02), (r, -0.02), (r, long - 0.012), (r - 0.01, long), (0, long)], 8)
    kit.turn(rod, 'x', -math.degrees(lean))
    kit.move(rod, *foot)
    return plate, bolt, rod, boss


def slot_cutter(y, grow=0.0, off=(-0.024, 0.06)):
    rx, _ = bullet(y)
    half = math.asin(min(1.0, M.SLOTS['wide'] / 2 / rx)) + grow / rx
    us = [math.pi - half + 2 * half * i / 5 for i in range(6)]
    tall = M.SLOTS['tall'] / 2 + grow
    vs = [y - tall, y + tall]
    return grid_solid(lambda u, v, s: dome_point(u, v, off[s]), us, vs)


def slot_ys():
    c = M.SLOTS['count']
    return [M.SLOTS['low'] + (M.SLOTS['high'] - M.SLOTS['low']) * i / (c - 1) for i in range(c)]


# ---------------------------------------------------------------------------------------------
# The jaw.

def jaw_ring(y, k, inset=0.0, columns=36):
    """The jaw's outline scaled k about its middle and drawn in by inset metres, at height y: a
    number, or a function of the angle round (the lip that rises toward the ears)."""
    out = []
    for i in range(columns):
        a = TAU * i / columns
        x, z = jaw_edge(a)
        x, z = x * k, JAW_ZC + (z - JAW_ZC) * k
        x *= max(0.0, 1 - inset / (JAW_W / 2 * k))
        z = JAW_ZC + (z - JAW_ZC) * max(0.0, 1 - inset / (JAW_D / 2 * k))
        out.append((x, y(a) if callable(y) else y, z))
    return out


def ring_loft(rings, cap_low=True, cap_high=True):
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(rings[0])
    for a, b in zip(vs, vs[1:]):
        for i in range(n):
            k = (i + 1) % n
            bm.faces.new((a[i], a[k], b[k], b[i]))
    if cap_low:
        bm.faces.new(list(reversed(vs[0])))
    if cap_high:
        bm.faces.new(vs[-1])
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def jaw():
    """The jaw: a deep squared bucket hugging the dome, its top lip 3 cm thick rising from the chin
    to the ears, fullest just under the lip, closed below, a dark floor inside it."""
    B, wall = JAW_BOTTOM, 0.03
    T = lip
    rings = [jaw_ring(B, 0.94), jaw_ring(B + 0.08, 0.99),
             jaw_ring(lambda a: T(a) - 0.13, 1.0), jaw_ring(lambda a: T(a) - 0.04, 1.0),
             jaw_ring(lambda a: T(a) - 0.012, 0.995), jaw_ring(T, 0.982),
             jaw_ring(T, 0.982, wall), jaw_ring(LOW - 0.075, 0.982, wall)]
    bowl = ring_loft(rings)
    inner = jaw_ring(LOW - 0.075, 0.982, wall - 0.008, 24)
    floor = ring_loft([[(x, LOW - 0.085, z) for x, _, z in inner], [(x, LOW - 0.066, z) for x, _, z in inner]])
    return bowl, floor


def chin_seams():
    """The two hairline seams down the jaw's front either side of its flat chin panel."""
    out = []
    for x in (-0.3, 0.3):
        def front(u, v, s):
            k = 0.99 + 0.01 * min(1.0, max(0.0, (v - JAW_BOTTOM - 0.09) / 0.2))
            z = JAW_ZC + JAW_D / 2 * k * (1 - abs(u / (JAW_W / 2 * k)) ** 5) ** 0.2
            return Vector((u, v, z + (0.0015 if s else -0.006)))
        out.append(grid_solid(front, [x - 0.005, x + 0.005], [JAW_BOTTOM + 0.10, LOW - 0.03]))
    return out


def cheek(side):
    """The hinge cheek on the jaw's side under the ear plate: a raised pad the plate runs down
    onto, so the jaw hangs from the plate's bolt."""
    zc, d = M.EAR['z'], 0.38
    y0, y1 = JAW_BOTTOM + 0.07, -0.16
    outline = [(zc - d / 2, y0 + 0.05), (zc - d / 2 + 0.05, y0), (zc + d / 2 - 0.05, y0), (zc + d / 2, y0 + 0.05), (zc + d / 2, y1), (zc - d / 2, y1)]
    return kit.extrude(outline, 0.04, bevel=0.01, plane='zy', at=(side * (JAW_W / 2 + 0.002), 0, 0))


# ---------------------------------------------------------------------------------------------
# The neck.

def neck():
    """The neck: a bellows of thin discs of alternating radius with chamfered edges and dark gaps
    between them, over the same span as measures' three rings, on a dark core."""
    (r0, foot, _), (_, _, _), (r2, foot2, high2) = M.NECK_RINGS
    top = foot2 + high2
    gap = 0.035
    tall = (top - foot - gap * (NECK_DISCS - 1)) / NECK_DISCS
    pieces = []
    for i in range(NECK_DISCS):
        f = foot + i * (tall + gap)
        t = f + tall
        r = (r0 + (r2 - r0) * i / (NECK_DISCS - 1)) * (1.0 if i % 2 == 0 else 0.93)
        c = 0.018
        bm = kit.lathe([(0, f), (r - c, f), (r, f + c), (r, t - c), (r - c, t), (0, t)], 20)
        pieces.append(('plate', kit.move(bm, NX, NY, NZ + M.HEAD[1] / 2)))
    sleeve = kit.lathe([(0, foot + 0.01), (0.37, foot + 0.01), (0.37, top - 0.01), (0, top - 0.01)], 20)
    pieces.append(('dark', kit.move(sleeve, NX, NY, NZ + M.HEAD[1] / 2)))
    r, foot, high = M.NECK_CORE
    core = kit.lathe([(0, foot), (r, foot), (r, foot + high), (0, foot + high)], 16)
    pieces.append(('dark', kit.move(core, NX, NY, NZ + M.HEAD[1])))
    return pieces


# ---------------------------------------------------------------------------------------------

def build(stand):
    for paint, bm in neck():
        stand.add('neck', paint, bm)

    skull = dome()
    for side in (-1, 1):
        skull = kit.carve(skull, socket_cutter(side))
    for y in slot_ys():
        skull = kit.carve(skull, slot_cutter(y))
    skin, walls = split_skin(skull)
    stand.add('head', 'dome', head(skin), smooth=40)
    stand.add('head', 'hull', head(walls), smooth=40)
    stand.add('head', 'dark', head(floor_under_dome()))
    stand.add('head', 'dark', head(mouth_line()))
    stand.add('head', 'hull', head(crest()))
    stand.add('head', 'hull', head(fin()))
    for y in slot_ys():
        stand.add('head', 'dark', head(slot_cutter(y, grow=0.012, off=(-0.04, -0.016))))
    for side in (-1, 1):
        cup, lamp = eye(side)
        stand.add('head', 'dark', head(cup))
        stand.add('head', 'lamp_eye', head(lamp))
        plate, bolt, rod, boss = ear(side)
        stand.add('head', 'plate', head(plate))
        stand.add('head', 'rivet', head(bolt))
        stand.add('head', 'rivet', head(rod))
        stand.add('head', 'plate', head(boss))
        stand.add('jaw', 'hull', head(cheek(side)))
        for top in (True, False):
            stand.add(f'lid_{"r" if side < 0 else "l"}_{"top" if top else "low"}', 'lid', lid(side, top))

    bowl, floor = jaw()
    stand.add('jaw', 'hull', head(bowl))
    stand.add('jaw', 'dark', head(floor))
    for seam in chin_seams():
        stand.add('jaw', 'seam', head(seam))
