# The Endurance's craft: the dark Ranger docked across the hub's aft face (node 'hub') with the
# hatch opening cut through its top, the white craft on the fore face (node 'ranger_fore'), both
# docking sleeves, the hatch leaf (node 'hatch'), and the ground equipment: the cradle the wheel
# stands in (node 'cradle') and the gantry stair to the hatch (node 'gantry').
#
# Frame: the ship's own (measures.py): +z fore, +y up, deck y 0, hub middle (0, 10, 4). A craft is
# built in its section frame (x along the craft, v across from y 10, h up from the belly) and
# mapped by place(): the Ranger (x, 10 + v, 2.7 - h), the white craft (0.8 x, 10 + 0.75 v,
# 5.75 + 0.72 h). Its body is one closed loft through M.RANGER_SECTIONS, smoothed between them,
# each section a rounded outline: a crowned top, sloped flanks, a thin chine blade, a shallow V
# belly. The window wells and the hatch opening are carved out of it; the carved walls are painted
# 'reveal' (or 'dark' in the hatch), the wells' floors are the glass.
#
# For the page:
# - The Ranger's cabin top, 'ranger_top', flat at z 1.4 over x -0.64..0.66, y 8.86..11.14, facing
#   -z, round the hatch opening (x -0.42..0.42, y 9.025..10.975, open to z 2.55).
# - The white craft's crown, 'ranger_top', between the window wells, facing +z, x -1.14..1.03,
#   y 9.4..10.6, crown under z 6.84.
# - The hatch leaf's outer face at z 1.29 (facing -z) and inner face at z 1.35 (facing +z),
#   x -0.47..0.47, y 8.975..11.025; the docking port's centre (0, 10.0975, 1.262), radius 0.36.
# - The sleeves' smooth bands: aft r 0.68 z 2.76..3.0; fore r 1.0 z 5.43..5.75; the fore
#   sleeve's 'fitting' face r 0.585 at z 5.01 facing -z (shows when the white craft detaches).
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

SECTIONS = M.RANGER_SECTIONS
TAIL, NOSE = M.RANGER['tail'], M.RANGER['nose']
WELL = 0.07                                                 # a window well's depth, in section h
SUBS = 1                                                    # rings between two sections
TOP_SAMPLES = [0.0, 0.55, 0.85, 0.97]                       # across the flat top, as a share of the shoulder
DOME_SAMPLES = [0.0, 0.3, 0.55, 0.75, 0.9, 0.97]             # across a crowned top

FORE_WINDOWS = [                                            # the white craft's field, [x, v] (hull.js WINDOWS)
    [(-1.23, 0.11), (-1.21, 0.28), (-1.01, 0.33), (-0.98, 0.16)],
    [(-1.20, -0.28), (-1.19, -0.11), (-0.99, -0.13), (-1.01, -0.32)],
    [(-0.90, 0.19), (-0.96, 0.47), (-0.66, 0.57), (-0.40, 0.22), (-0.47, 0.12)],
    [(-0.96, -0.42), (-0.89, -0.16), (-0.48, -0.11), (-0.39, -0.30), (-0.68, -0.56)],
    [(-0.75, 0.65), (-0.45, 0.66), (-0.58, 0.49)],
    [(-0.73, -0.65), (-0.44, -0.68), (-0.57, -0.50)],
    [(-0.19, 0.15), (-0.22, 0.43), (0.11, 0.52), (0.20, 0.40), (0.13, 0.12)],
    [(-0.23, -0.43), (-0.19, -0.15), (0.08, -0.12), (0.22, -0.37), (0.12, -0.53)],
    [(-0.11, 0.66), (0.15, 0.70), (0.18, 0.59), (-0.08, 0.56)],
    [(-0.12, -0.69), (0.16, -0.68), (0.17, -0.57), (-0.06, -0.56)],
    [(0.25, 0.16), (0.28, 0.38), (0.54, 0.50), (0.47, 0.25)],
    [(0.25, -0.16), (0.47, -0.24), (0.55, -0.48), (0.32, -0.42)],
    [(0.54, 0.18), (0.57, 0.32), (0.72, 0.47), (0.72, 0.25)],
    [(0.53, -0.18), (0.70, -0.25), (0.73, -0.44), (0.60, -0.35)],
    [(0.67, 0.030), (0.85, 0.045), (0.87, 0.10), (0.68, 0.105)],
    [(0.66, -0.10), (0.85, -0.10), (0.87, -0.043), (0.66, -0.038)],
    [(0.80, 0.17), (0.76, 0.43), (1.05, 0.51), (1.13, 0.25), (1.07, 0.15)],
    [(0.80, -0.17), (1.10, -0.16), (1.15, -0.25), (1.08, -0.49), (0.76, -0.43)],
    [(0.69, 0.60), (0.83, 0.62), (0.85, 0.50), (0.70, 0.49)],
    [(0.94, 0.62), (1.06, 0.59), (1.05, 0.50), (0.93, 0.52)],
    [(0.70, -0.60), (0.83, -0.63), (0.85, -0.53), (0.71, -0.48)],
    [(0.93, -0.62), (1.03, -0.60), (1.07, -0.50), (0.92, -0.52)],
]
FORE_WINDOWS = [[(0.15 + 1.3 * x, max(-0.86, min(0.86, 1.2 * v))) for x, v in w] for w in FORE_WINDOWS]   # spread over the deck (10)
FORE_LIT = [8, 13, 17, 19]
FORE_PORTS = [(x, s * v) for s in (-1, 1) for x, v in ((-1.26, 0.80), (-1.04, 0.82))]   # two clusters of round ports by the base
FORE_RAISE = [(-2.55, 0.0), (-1.62, 0.0), (-0.9, 0.15), (0.0, 0.17), (0.9, 0.16), (1.9, 0.08), (3.75, 0.0)]


###############
# Smooth sections
###############

def _pchip(xs, ys):
    """A shape-keeping cubic through (xs, ys): no overshoot, flat at a local top."""
    n = len(xs)
    d = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(n - 1)]
    m = [d[0]] + [0.0 if d[i - 1] * d[i] <= 0 else 2.0 / (1.0 / d[i - 1] + 1.0 / d[i]) for i in range(1, n - 1)] + [d[-1]]

    def at(x):
        x = min(max(x, xs[0]), xs[-1])
        i = max(j for j in range(n - 1) if xs[j] <= x) if x < xs[-1] else n - 2
        h = xs[i + 1] - xs[i]
        t = (x - xs[i]) / h
        if xs[i] >= 1.66 - 1e-6:                            # the nose's top stays where the sections put it
            return ys[i] + (ys[i + 1] - ys[i]) * t
        h00, h10, h01, h11 = 2 * t ** 3 - 3 * t ** 2 + 1, t ** 3 - 2 * t ** 2 + t, -2 * t ** 3 + 3 * t ** 2, t ** 3 - t ** 2
        return h00 * ys[i] + h10 * h * m[i] + h01 * ys[i + 1] + h11 * h * m[i + 1]
    return at


XS = [s[0] for s in SECTIONS]
PARAM = [_pchip(XS, [s[k] for s in SECTIONS]) for k in range(1, 6)]   # shoulder, chine, belly, top, base


def params(x):
    return tuple(f(x) for f in PARAM)


def crown(t):
    """The crowned top's rise at a share t of the shoulder: a gentle dome, flat at the middle."""
    return 1 - t ** 2


def profile(x, raise_at, samples=TOP_SAMPLES):
    """The section at x as a closed loop of (v, h), from the top's middle round by +v."""
    sh, ch, be, ht, base = params(x)
    r = raise_at(x)
    f = min(1.0, (ht - base) / 0.62)
    side = [(t * sh, ht + r * crown(t)) for t in samples[1:]]
    side += [(sh + 0.012, ht - 0.03 * f), (sh + 0.03, ht - 0.17 * f), (ch, ht - 0.222 * f),
             (ch - 0.02, ht - 0.242 * f), (sh + 0.015, ht - 0.30 * f), (be, base), (be * 0.55, base * 0.4)]
    loop = [(0.0, ht + r)] + side + [(0.0, 0.0)] + [(-v, h) for v, h in reversed(side)]
    return loop


def top_h(x, v, raise_at):
    sh, ch, be, ht, base = params(x)
    t = min(abs(v) / sh, 1.0)
    return ht + raise_at(x) * crown(t)


def body(place, raise_at, samples=TOP_SAMPLES):
    xs = []
    for a, b in zip(XS, XS[1:]):
        xs += [a + (b - a) * i / (SUBS + 1) for i in range(SUBS + 1)]
    xs.append(XS[-1])
    bm = bmesh.new()
    rings = [[bm.verts.new(place(x, v, h)) for v, h in profile(x, raise_at, samples)] for x in xs]
    n = len(rings[0])
    for lo, hi in zip(rings, rings[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((lo[j], lo[k], hi[k], hi[j]))
    caps = [bm.faces.new(list(reversed(rings[0]))), bm.faces.new(rings[-1])]
    bmesh.ops.triangulate(bm, faces=caps)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def rounded(points, r=0.035):
    """An outline's corners rounded by r (three points each), or chamfered (two) for a negative r."""
    chamfer, r = r < 0, abs(r)
    out = []
    n = len(points)
    for i, p in enumerate(points):
        p = Vector(p)
        a, b = Vector(points[i - 1]), Vector(points[(i + 1) % n])
        d1, d2 = min(r, (a - p).length * 0.4), min(r, (b - p).length * 0.4)
        q1, q2 = p + (a - p).normalized() * d1, p + (b - p).normalized() * d2
        out += [tuple(q1), tuple(q2)] if chamfer else [tuple(q1), tuple(q1 * 0.25 + p * 0.5 + q2 * 0.25), tuple(q2)]
    return out


def prism(outline, h0, h1, place):
    """A closed prism over an outline of (x, v), from h0 to h1, mapped by place."""
    bm = bmesh.new()
    lo = [bm.verts.new(place(x, v, h0)) for x, v in outline]
    hi = [bm.verts.new(place(x, v, h1)) for x, v in outline]
    bm.faces.new(lo)
    bm.faces.new(list(reversed(hi)))
    n = len(outline)
    for j in range(n):
        k = (j + 1) % n
        bm.faces.new((lo[j], lo[k], hi[k], hi[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def inside(pt, poly):
    x, y = pt
    hit = False
    for i in range(len(poly)):
        (x1, y1), (x2, y2) = poly[i - 1], poly[i]
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            hit = not hit
    return hit


def split(bm, unplace, raise_at, wells, paints):
    """Splits a carved body into {paint: bmesh} by where each face lies and faces.
    wells: [(outline, wall paint, floor paint)]; paints: top, flank, chine, belly."""
    out = {}
    hsign = paints['hsign']
    for f in bm.faces:
        c = f.calc_center_median()
        x, v, h = unplace(c)
        n = f.normal
        nh = n.z * hsign
        paint = None
        for outline, wall, floor in wells:
            if not inside((x, v), outline):
                continue
            depth = top_h(x, v, raise_at) - h
            if nh > 0.7 and depth > WELL * 0.5:
                paint = floor
            elif abs(nh) < 0.5 and depth > 0.002:
                paint = wall
            if paint:
                break
        if paint is None:
            sh, ch, be, ht, base = params(x)
            if abs(n.x) > 0.95 and (x < TAIL + 0.01 or x > NOSE - 0.01):
                paint = paints['flank']
            elif abs(v) > sh + 0.02:
                paint = paints['chine']
            elif nh < -0.3:
                paint = paints['belly']
            elif nh > 0.55:
                paint = paints['top']
            else:
                paint = paints['flank']
        out.setdefault(paint, []).append(f)
    pieces = {}
    for paint, faces in out.items():
        piece = bm.copy()
        keep = set(fc.index for fc in faces)
        bm.faces.ensure_lookup_table()
        piece.faces.ensure_lookup_table()
        drop = [piece.faces[i] for i in range(len(piece.faces)) if i not in keep]
        bmesh.ops.delete(piece, geom=drop, context='FACES')
        pieces[paint] = piece
    bm.free()
    return pieces


def ribs(place, count, x0, x1, raise_at, proud=0.016, wide=0.9, half=0.018):
    """The corrugated stern band: count shallow ribs across the top, proud of it by proud."""
    bms = []
    for i in range(count):
        x = x0 + (x1 - x0) * (i + 0.5) / count
        sh, ch, be, ht, base = params(x)
        w = sh * wide
        h = top_h(x, 0, raise_at)
        pts = [(x - half, -w), (x + half, -w), (x + half, w), (x - half, w)]
        bms.append(prism(pts, h - 0.03, h + proud, place))
    return kit.join(*bms)


def add_pieces(stand, node, pieces):
    for paint, bm in pieces.items():
        stand.add(node, paint, bm)


###############
# The two craft
###############

def aft_place(x, v, h):
    return (x, 10.0 + v, M.RANGER['belly'] - h)


def aft_unplace(p):
    return p.x, p.y - 10.0, M.RANGER['belly'] - p.z


def fore_place(x, v, h):
    sx, sv, shh = M.FORE_CRAFT['scale']
    return (sx * x, 10.0 + sv * v, M.FORE_CRAFT['belly'] + shh * h)


def fore_unplace(p):
    sx, sv, shh = M.FORE_CRAFT['scale']
    return p.x / sx, (p.y - 10.0) / sv, (p.z - M.FORE_CRAFT['belly']) / shh


def hatch_outline(grow=0.0):
    """The opening in (x, v): x -0.42..0.42, v from the sill up 1.95, head corners rounded 0.3."""
    half, high, rc, rf = M.OPENING['half'] + grow, M.OPENING['high'], M.OPENING['corner'] + grow, M.OPENING['foot'] + grow
    v0 = M.SILL[1] - 10.0 - grow
    v1 = v0 + high + 2 * grow
    pts = []
    for cx, cv, r, a0 in ((half - rf, v0 + rf, rf, -90), (half - rc, v1 - rc, rc, 0), (-half + rc, v1 - rc, rc, 90), (-half + rf, v0 + rf, rf, 180)):
        for k in range(4):
            a = math.radians(a0 + 90 * k / 3)
            pts.append((cx + r * math.cos(a), cv + r * math.sin(a)))
    return pts


def ranger_aft(stand):
    flat = lambda x: 0.0
    bm = body(aft_place, flat)
    panes = [rounded(p, 0.04) for p in M.RANGER_NOSE_PANES]
    cut = []
    for p in panes:
        cx = sum(q[0] for q in p) / len(p)
        floor = top_h(cx, 0, flat) - WELL
        cut.append(prism(p, floor, floor + 0.6, aft_place))
    hole = hatch_outline(0.004)
    cut.append(prism(hole, M.RANGER['thick'] - 1.15, M.RANGER['thick'] + 0.5, aft_place))
    bm = kit.carve(bm, kit.join(*cut))
    wells = [(p, 'reveal', 'lit_glass' if i == 1 else 'glass_ranger') for i, p in enumerate(panes)]
    wells.append((hatch_outline(0.01), 'dark', 'dark'))
    add_pieces(stand, 'hub', split(bm, aft_unplace, flat, wells,
                                   {'top': 'ranger_top', 'flank': 'ranger_body', 'chine': 'chine', 'belly': 'charcoal', 'hsign': -1}))
    # the gasketed jamb: a ring round the opening, 0.055 deep, 4 mm proud of the top
    top = M.RANGER['thick']
    jamb = prism(hatch_outline(0.035), top - 0.055, top + 0.004, aft_place)
    jamb = kit.carve(jamb, prism(hatch_outline(0.0), top - 0.2, top + 0.2, aft_place))
    stand.add('hub', 'gasket', jamb)
    stand.add('hub', 'stern', ribs(aft_place, 10, TAIL + 0.08, -1.66, flat))
    # the door's frame: a coaming standing 4 cm past the shut leaf, low on the hinge side so the
    # leaf swings clear
    frame = prism(hatch_outline(0.16), top - 0.02, top + 0.15, aft_place)
    frame = kit.carve(frame, kit.join(prism(hatch_outline(0.075), top - 0.3, top + 0.3, aft_place),
                                      prism([(0.44, -1.2), (0.8, -1.2), (0.8, 1.2), (0.44, 1.2)], top + 0.035, top + 0.3, aft_place)))
    stand.add('hub', 'chine', frame)
    for x, y, z in M.RANGER_JETS:
        shell = kit.lathe([(0.25, 0.03), (0.30, -0.22), (0.283, -0.225), (0.232, 0.03)], 24, closed=True)
        liner = kit.lathe([(0.226, 0.02), (0.277, -0.214)], 24)            # the dark inside, 6 mm in from the shell's wall
        throat = kit.cylinder(0.225, 0.01, at=(0, 0.005, 0), axis='y', segments=24, bevel=0)
        for piece, paint in ((shell, 'chine'), (liner, 'dark'), (throat, 'ranger_nozzle')):
            kit.turn(piece, 'Z', 90)                        # +y onto -x
            kit.move(piece, x, y, z)
            bmesh.ops.recalc_face_normals(piece, faces=piece.faces)
            stand.add('hub', paint, piece)


def port(x, v, r=0.075, sides=12):
    """A round port's outline in (x, v), r in section units across."""
    return [(x + r * math.cos(kit.TAU * k / sides), v + r * math.sin(kit.TAU * k / sides)) for k in range(sides)]


def rails(place, raise_at, x0, x1):
    """The chine rails each side of a crowned deck: a closed bar along x standing proud of the deck
    in two steps, the inner step low, the outer high, sunk into the shoulder."""
    xs = [x0 + (x1 - x0) * i / 8 for i in range(9)]
    out = []
    for s in (-1, 1):
        bm = bmesh.new()
        rings = []
        for x in xs:
            sh, ch, be, ht, base = params(x)
            l1 = top_h(x, sh - 0.15, raise_at) + 0.07
            l2 = l1 + 0.10
            loop = [(sh - 0.15, ht - 0.04), (sh + 0.03, ht - 0.07), (sh + 0.03, l2 - 0.012), (sh + 0.018, l2),
                    (sh - 0.07, l2), (sh - 0.085, l1), (sh - 0.15, l1)]
            rings.append([bm.verts.new(place(x, s * v, h)) for v, h in loop])
        n = len(rings[0])
        for lo, hi in zip(rings, rings[1:]):
            for j in range(n):
                k = (j + 1) % n
                bm.faces.new((lo[j], lo[k], hi[k], hi[j]))
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        out.append(bm)
    return kit.join(*out)


def ranger_fore(stand):
    rz = _pchip([p[0] for p in FORE_RAISE], [p[1] for p in FORE_RAISE])
    bm = body(fore_place, rz, DOME_SAMPLES)
    panes = [rounded(p, -0.035) for p in FORE_WINDOWS] + [port(x, v) for x, v in FORE_PORTS]
    cut = []
    for p in panes:
        cx = sum(q[0] for q in p) / len(p)
        cv = sum(q[1] for q in p) / len(p)
        floor = top_h(cx, cv, rz) - WELL
        cut.append(prism(p, floor, floor + 0.6, fore_place))
    bm = kit.carve(bm, kit.join(*cut))
    lit = set(FORE_LIT) | {len(FORE_WINDOWS) + 1, len(FORE_WINDOWS) + 3}
    wells = [(p, 'reveal', 'lit_glass' if i in lit else 'glass_ranger') for i, p in enumerate(panes)]
    add_pieces(stand, 'ranger_fore', split(bm, fore_unplace, rz, wells,
                                           {'top': 'ranger_top', 'flank': 'ranger_top', 'chine': 'chine', 'belly': 'ranger_top', 'hsign': 1}))
    stand.add('ranger_fore', 'grey', ribs(fore_place, 14, TAIL + 0.08, -1.66, rz, proud=0.028, wide=0.86, half=0.016))
    stand.add('ranger_fore', 'grey', rails(fore_place, rz, TAIL + 0.03, 3.2))
    plates = []
    for s in (-1, 1):                                       # the dotted stencil plate either side at the base
        plates.append(prism([(-1.52, s * 0.62), (-1.38, s * 0.62), (-1.38, s * 0.80), (-1.52, s * 0.80)],
                            top_h(-1.45, 0.71, rz) - 0.02, top_h(-1.45, 0.71, rz) + 0.012, fore_place))
    stand.add('ranger_fore', 'chine', kit.join(*plates))


###############
# The sleeves
###############

def _on_axis(bm):
    kit.turn(bm, 'X', 90)                                   # the lathe's y onto z
    kit.move(bm, 0.0, 10.0, 0.0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def sleeves(stand):
    r, skirt = M.COLLAR['r_sleeve'], M.COLLAR['r_skirt']
    # aft: from the hub's face (z 3) to the Ranger's belly (z 2.7)
    stand.add('hub', 'collar', _on_axis(kit.lathe([(0, 2.75), (r, 2.75), (r, 3.03), (0, 3.03)], 24)))
    stand.add('hub', 'grey', _on_axis(kit.lathe([(0, 2.67), (skirt, 2.67), (skirt, 2.72), (skirt - 0.06, 2.77), (0, 2.77)], 24)))
    stand.add('hub', 'grey', _on_axis(kit.lathe([(0, 2.93), (r + 0.06, 2.93), (r + 0.06, 3.02), (0, 3.02)], 24)))
    # fore: the long ribbed sleeve, r 0.68 for the lower half, then out to r 1.0; its foot (z 5.09)
    # sits in the receiver's mouth at rest and clears its lip once the craft pulls 6 cm away
    face = M.COLLAR['r_face']
    stand.add('ranger_fore', 'collar', _on_axis(kit.lathe(
        [(0, 5.13), (face + 0.005, 5.13), (face + 0.015, 5.09), (r, 5.09), (r, 5.40), (0, 5.40)], 24)))
    stand.add('ranger_fore', 'fitting', _on_axis(kit.lathe([(0, 5.11), (face - 0.005, 5.11), (face - 0.005, 5.14), (0, 5.14)], 24)))
    stand.add('ranger_fore', 'grey', _on_axis(kit.lathe(
        [(0, 5.36), (r + 0.06, 5.36), (r + 0.06, 5.40), (skirt - 0.04, 5.43), (0, 5.43)], 24)))
    stand.add('ranger_fore', 'collar', _on_axis(kit.lathe([(0, 5.42), (skirt, 5.42), (skirt, 5.78), (0, 5.78)], 24)))
    blocks = []
    for k in range(24):
        a = kit.TAU * (k + 0.5) / 24
        b = kit.box(0.13, 0.035, 0.28, at=(0, r + 0.008, 5.19), bevel=0)
        kit.turn(b, 'Z', math.degrees(a))
        blocks.append(kit.move(b, 0.0, 10.0, 0.0))
    stand.add('ranger_fore', 'collar', kit.join(*blocks))


###############
# The hatch leaf
###############

def leaf(stand):
    g = M.HATCH['grow']
    pts = [(x, 10.0 + v) for x, v in hatch_outline(g)]
    zi = M.HATCH['hinge'][2]
    zo = zi - M.HATCH['thick']
    slab = kit.extrude(pts, M.HATCH['thick'], bevel=0.0, plane='xy', at=(0, 0, (zi + zo) / 2))
    stand.add('hatch', 'leaf', slab)
    p = M.BOARDING_PORT
    cy = M.SILL[1] + p['y']
    ring = kit.lathe([(p['radius'] - p['lip'], -0.004), (p['radius'], -0.004), (p['radius'], p['depth']),
                      (p['radius'] - p['lip'], p['depth'])], 24, closed=True)
    kit.turn(ring, 'X', -90)                                # y onto -z
    kit.move(ring, 0.0, cy, zo)
    bmesh.ops.recalc_face_normals(ring, faces=ring.faces)
    hw = []
    hx = M.HATCH['hinge'][0]
    for y in (9.32, 10.0, 10.68):
        hw.append(kit.cylinder(0.032, 0.17, at=(hx, y, zi - 0.03), axis='y', segments=10, bevel=0))
        hw.append(kit.box(0.16, 0.12, 0.012, at=(hx - 0.09, y, zo - 0.004), bevel=0))
    for y in (9.35, 10.85):
        hw.append(kit.box(0.04, 0.22, 0.014, at=(-0.36, y, zo - 0.005), bevel=0))
    hw.append(shipkit.beam((-0.33, 9.85, zo - 0.07), (-0.33, 10.25, zo - 0.07), 0.016, segments=6, bevel=0))   # the latch handle
    for y in (9.85, 10.25):
        hw.append(kit.box(0.03, 0.03, 0.08, at=(-0.33, y, zo - 0.035), bevel=0))
    hw.append(ring)
    stand.add('hatch', 'ring_metal', kit.join(*hw))
    glass = kit.cylinder(p['radius'] - p['lip'] + 0.004, 0.014, at=(0, cy, zo - 0.005), axis='z', segments=24, bevel=0)
    stand.add('hatch', 'glass_ranger', glass)


###############
# The ground: the cradle and the gantry
###############

def saddle(deg, span, cheek_z, pad=True):
    """A welded saddle under the rim at deg round from the bottom: two arched cheeks whose top
    follows the rim, a padded strap, cross tubes and foot plates on the deck."""
    cx, cy = M.HUB[0], M.HUB[1]
    ro = M.RING['ro'] + 0.02
    a0, a1 = math.radians(deg) - span, math.radians(deg) + span
    arc = [(cx + ro * math.sin(a0 + (a1 - a0) * i / 4), cy - ro * math.cos(a0 + (a1 - a0) * i / 4)) for i in range(5)]
    xs = [p[0] for p in arc]
    lo, hi = min(xs), max(xs)
    outline = [(hi + 0.12, -0.004), (lo - 0.12, -0.004)] + arc
    pieces, metal = [], []
    for z in cheek_z:
        pieces.append(kit.extrude(outline, 0.07, bevel=0.0, plane='xy', at=(0, 0, M.HUB[2] + z)))
    if pad:
        band = arc + [(cx + (ro - 0.05) * (p[0] - cx) / ro, cy + (ro - 0.05) * (p[1] - cy) / ro) for p in reversed(arc)]
        pieces.append(kit.extrude(list(reversed(band)), abs(cheek_z[1] - cheek_z[0]) + 0.1, bevel=0.0, plane='xy', at=(0, 0.0, M.HUB[2])))
    zs = (M.HUB[2] + cheek_z[0], M.HUB[2] + cheek_z[1])
    ymid = min(p[1] for p in arc) * 0.5
    for x in (lo + 0.05, hi - 0.05):
        metal.append(shipkit.beam((x, ymid, zs[0]), (x, ymid, zs[1]), 0.05, segments=6, bevel=0))
    for x in (lo - 0.05, hi + 0.05):
        metal.append(kit.box(0.34, 0.03, abs(zs[1] - zs[0]) + 0.3, at=(x, 0.011, M.HUB[2]), bevel=0))
    return pieces, metal


def cradle(stand):
    p0, m0 = saddle(0.0, 0.13, (-0.38, 0.38))
    parts = p0 + m0
    for d in M.CRADLE['saddles']:
        p, m = saddle(d, 0.07, (-0.42, 0.42), pad=False)
        parts += p + m
    stand.add('cradle', 'cradle', kit.join(*parts))


def gantry(stand):
    G = M.GANTRY
    deck = G['deck']
    (hx, hz), (fx, fz) = G['head'], G['foot']
    dx, dz = fx - hx, fz - hz
    length = math.hypot(dx, dz)
    ux, uz = dx / length, dz / length                       # down the flight
    px, pz = -uz, ux                                        # across it
    n = G['risers']
    run = (length - G['landing']) / n
    half = G['wide'] / 2
    treads = []
    ang = math.degrees(math.atan2(ux, uz))
    for k in range(n):
        top = max(deck - (k + 1) * deck / n, 0.03)  # the last tread stands on the deck
        low = max(top - 0.035, -0.004)              # sunk no more than 4 mm: the bounds keep below 0
        s = G['landing'] + (k + 0.5) * run
        b = kit.box(G['wide'], top - low, run + 0.02, at=(0, (top + low) / 2, 0), bevel=0)
        kit.turn(b, 'Y', ang)
        treads.append(kit.move(b, hx + ux * s, 0, hz + uz * s))
    land = kit.box(G['wide'], 0.05, G['landing'] + 0.02, at=(0, deck - 0.025, 0), bevel=0)
    kit.turn(land, 'Y', ang)
    treads.append(kit.move(land, hx + ux * G['landing'] / 2, 0, hz + uz * G['landing'] / 2))
    (x0, x1), (z0, z1) = G['platform']['x'], G['platform']['z']
    treads.append(kit.box(x1 - x0, 0.06, z1 - z0, at=((x0 + x1) / 2, deck - 0.03, (z0 + z1) / 2), bevel=0.01))
    stand.add('gantry', 'tread', kit.join(*treads))
    frame = []
    at = lambda s, off, y: (hx + ux * s + px * off, y, hz + uz * s + pz * off)
    for sgn in (-1, 1):
        off = sgn * (half + 0.06)
        frame.append(shipkit.beam(at(0.0, off, deck - 0.12), at(G['landing'], off, deck - 0.12), 0.06, square=True, bevel=0))
        frame.append(shipkit.beam(at(G['landing'], off, deck - 0.12), at(length - 0.08, off, 0.08), 0.06, square=True, bevel=0))
        frame.append(shipkit.beam(at(G['landing'], off, deck + 0.95), at(length - 0.012, off, 0.95), 0.025, segments=8))
        for s in [G['landing'] + (length - 0.06 - G['landing']) * i / 2 for i in range(3)]:
            y = max(0.0, deck - (s - G['landing']) / (length - G['landing']) * deck)
            frame.append(shipkit.beam(at(s, off, max(0.0, y - 0.1)), at(s, off, y + 0.95), 0.02, segments=6, bevel=0))
        frame.append(shipkit.beam(at(length * 0.5, off, -0.004), at(length * 0.5, off, deck * 0.5 - 0.15), 0.07, square=True, bevel=0))
    for x, z in ((x0 + 0.08, z0 + 0.08), (x0 + 0.08, z1 - 0.3), (x1 - 0.08, z1 - 0.3), (x1 - 0.08, z0 + 0.6)):
        frame.append(shipkit.beam((x, -0.004, z), (x, deck - 0.06, z), 0.07, square=True, bevel=0))
    rail = G['rail']
    for (a, b) in (((x0 + 0.03, z0 + 0.03), (x0 + 0.03, z1 - 0.1)), ((x0 + 0.03, z0 + 0.03), (-0.45, z0 + 0.03))):
        frame.append(shipkit.beam((a[0], deck + rail, a[1]), (b[0], deck + rail, b[1]), 0.025, segments=8))
        frame.append(kit.box(abs(b[0] - a[0]) + 0.02, 0.12, abs(b[1] - a[1]) + 0.02, at=((a[0] + b[0]) / 2, deck + 0.06, (a[1] + b[1]) / 2), bevel=0))
    for x, z in ((x0 + 0.03, z0 + 0.03), (x0 + 0.03, -0.9), (x0 + 0.03, z1 - 0.1), (-0.45, z0 + 0.03)):
        frame.append(shipkit.beam((x, deck - 0.02, z), (x, deck + rail, z), 0.025, segments=6, bevel=0))
    stand.add('gantry', 'gantry', kit.join(*frame))


def build(stand):
    ranger_aft(stand)
    ranger_fore(stand)
    sleeves(stand)
    leaf(stand)
    cradle(stand)
    gantry(stand)
