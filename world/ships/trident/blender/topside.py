"""The Trident's topside: everything above the after block's roof (y 4.35), on node 'hull'.

Builds the bridge housing as an open shell seen only from outside (its five livery faces, rounded
edges, slim plate cappings, three forward windows and a side window and eyebrow each side, every
one a real opening with a 'glass' pane set back in it), the survey dome on its roof (a blanketed
skirt, six bolted facet frames with glass, six shutters swung out on hinges and stays, the crown
ring, its glass and gold handrails, the round top shutter open on its arm), and the roof's
fittings (escape hatch and its rails, two antenna blades, four thruster quads, the sensor dish on
its jointed boom, the whip mast and its radome, the beacon's base).

Frame: the contract's (metres, +z the nose, +y up, deck at y 0, +x port), every number from
measures.py.

For the page:
- housing_port: middle (1.75, 5.30, -4.78), about 4.45 x 1.9 m, facing +x (side pane and eyebrow
  cut through it at SIDE_PANE and SIDE_BROW).
- housing_stbd: middle (-1.75, 5.30, -4.78), the same, facing -x.
- housing_front: middle (0, 5.30, -2.80), 3.5 x 1.96 m along the slope, facing (0, 0.25, 0.97);
  the three forward panes cut through it from y 4.8 to 6.05.
- housing_roof: middle (0, 6.25, -5.03), 3.5 x 3.95 m, facing +y, with the hexagon hole under the
  dome (corner radius 1.48 about DOME_AT).
- housing_back: middle (0, 5.30, -7.0), 3.5 x 1.9 m, facing -z.
- The beacon's cup at BEACONS[0] (0, 6.25, -6.62): its lens sits on top at y 6.30.
- The top shutter's disc middle at CROWN_LID; its arm's root at (0, 7.05, -5.28).
- The dish's focus: vertex + 0.55 along DISH facing; the radome's top at y 6.73.
"""
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
UP = Vector((0, 1, 0))


# ---------------------------------------------------------------------------------------------
# Small builders.

def loft_rings(rings, loop=False, cap=True):
    """A solid through rings of 3D points (all the same count): quads between neighbours, the ends
    capped, or the last ring joined back to the first when loop (a frame's section)."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(rings[0])
    pairs = list(zip(vs, vs[1:])) + ([(vs[-1], vs[0])] if loop else [])
    for a, b in pairs:
        for j in range(n):
            bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
    if cap and not loop:
        bm.faces.new(vs[0])
        bm.faces.new(list(reversed(vs[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def plane_map(origin, xa, ya):
    """A map from (u, v, t) on a plane to space: u along xa, v along ya, t along their normal."""
    o, x, y = Vector(origin), Vector(xa).normalized(), Vector(ya).normalized()
    n = x.cross(y).normalized()
    return lambda u, v, t: o + x * u + y * v + n * t, n


def prism(loop, at, t0, t1):
    """A slab of the 2D outline loop on a plane map, from t0 to t1 along its normal."""
    return loft_rings([[at(u, v, t0) for u, v in loop], [at(u, v, t1) for u, v in loop]])


def annulus(outer, inner, at, t0, t1):
    """A frame: the band between outlines outer and inner (same count), t0 to t1 thick."""
    return loft_rings([[at(u, v, t0) for u, v in outer], [at(u, v, t1) for u, v in outer],
                       [at(u, v, t1) for u, v in inner], [at(u, v, t0) for u, v in inner]], loop=True)


def rounded(poly, r, seg=3):
    """A convex polygon (anticlockwise (u, v) corners) with each corner rounded to r."""
    out, n = [], len(poly)
    for i in range(n):
        p, a, b = Vector(poly[i]), Vector(poly[i - 1]), Vector(poly[(i + 1) % n])
        da, db = (a - p).normalized(), (b - p).normalized()
        half = math.acos(max(-1.0, min(1.0, da.dot(db)))) / 2
        d = r / math.tan(half)
        c = p + (da + db).normalized() * (r / math.sin(half))
        s, e = p + da * d - c, p + db * d - c
        a0, a1 = math.atan2(s.y, s.x), math.atan2(e.y, e.x)
        while a1 - a0 > math.pi:
            a1 -= TAU
        while a0 - a1 > math.pi:
            a1 += TAU
        for k in range(seg + 1):
            t = a0 + (a1 - a0) * k / seg
            out.append((c.x + r * math.cos(t), c.y + r * math.sin(t)))
    return out


def inset(poly, d):
    """A convex polygon's corners moved in by d from every edge (out when d < 0)."""
    n, lines = len(poly), []
    for i in range(n):
        a, b = Vector(poly[i]), Vector(poly[(i + 1) % n])
        e = (b - a).normalized()
        nrm = Vector((-e.y, e.x))                           # inward for an anticlockwise polygon
        lines.append((a + nrm * d, e))
    out = []
    for i in range(n):
        (p1, e1), (p2, e2) = lines[i - 1], lines[i]
        den = e1.x * e2.y - e1.y * e2.x
        t = ((p2.x - p1.x) * e2.y - (p2.y - p1.y) * e2.x) / den
        q = p1 + e1 * t
        out.append((q.x, q.y))
    return out


def rect(cu, cv, w, h):
    return [(cu - w / 2, cv - h / 2), (cu + w / 2, cv - h / 2), (cu + w / 2, cv + h / 2), (cu - w / 2, cv + h / 2)]


def rod(p0, p1, r, segments=6):
    """A plain round rod from p0 to p1, flat ends: 4 * segments triangles."""
    a, b = Vector(p0), Vector(p1)
    L = (b - a).length
    return lathe_at([(0, 0.0), (r, 0.0), (r, L), (0, L)], segments, tuple(a), axis=tuple(b - a))


def bolt(at, normal, r=0.009, h=0.006):
    """A fastener head: a low three-sided pyramid standing on a surface, its base sunk 2 mm."""
    n = Vector(normal).normalized()
    a = n.orthogonal().normalized()
    b = n.cross(a)
    p = Vector(at) - n * 0.002
    base = [p + (a * math.cos(k * TAU / 3) + b * math.sin(k * TAU / 3)) * r for k in range(3)]
    bm = bmesh.new()
    vs = [bm.verts.new(q) for q in base]
    tip = bm.verts.new(p + n * (h + 0.002))
    for k in range(3):
        bm.faces.new((vs[k], vs[(k + 1) % 3], tip))
    bm.faces.new(list(reversed(vs)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def along_loop(loop, pitch, inset_by=0.0):
    """Points every pitch round a closed 2D loop (an outline), as (u, v)."""
    pts = [Vector(p) for p in loop]
    segs = [(pts[i], pts[(i + 1) % len(pts)]) for i in range(len(pts))]
    total = sum((b - a).length for a, b in segs)
    count = max(3, int(total / pitch))
    out, step, acc, k = [], total / count, 0.0, 0
    for a, b in segs:
        L = (b - a).length
        while k * step < acc + L - 1e-9 and k < count:
            out.append(tuple(a + (b - a) * ((k * step - acc) / L)))
            k += 1
        acc += L
    return out


def lathe_at(profile, segments, at, axis=(0, 1, 0), closed=False):
    """kit.lathe() turned onto axis and moved to at."""
    bm = kit.lathe(profile, segments, closed=closed)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if Vector(axis).normalized().dot(UP) < 0.9999:
        shipkit.along(bm, Vector(axis))
    return kit.move(bm, *at)


class Paints:
    """Pieces gathered by paint, joined into one shape per paint at the end."""

    def __init__(self):
        self.parts = {}

    def add(self, paint, bm):
        self.parts.setdefault(paint, []).append(bm)

    def put(self, stand):
        shapes = {p: kit.join(*bms) for p, bms in self.parts.items()}
        stand.add('hull', {p: p for p in shapes}, shapes)


# ---------------------------------------------------------------------------------------------
# The housing.

H, HB, HF, HR, R0 = M.HOUSING_HALF, M.HOUSING_BACK, M.HOUSING_FOOT, M.HOUSING_ROOF, M.BLOCK_ROOF
FOOT_Y = R0 - 0.01                                          # the shell's foot, sunk 1 cm into the roof
WALL = 0.10                                                 # the reveals' depth: the windows' wall
EDGE = 0.08                                                 # the edges' radius
SLOPE_UP = Vector((0, HR - R0, M.HOUSING_BROW - HF)).normalized()
SLOPE_N = Vector((1, 0, 0)).cross(SLOPE_UP).normalized()    # out of the sloping front
SLOPE_AT = Vector((0, R0, HF))
PLANES = {                                                  # the livery faces: (normal, a point on it)
    'housing_port': (Vector((1, 0, 0)), Vector((H, 0, 0))),
    'housing_stbd': (Vector((-1, 0, 0)), Vector((-H, 0, 0))),
    'housing_front': (SLOPE_N, SLOPE_AT),
    'housing_roof': (Vector((0, 1, 0)), Vector((0, HR, 0))),
    'housing_back': (Vector((0, 0, -1)), Vector((0, 0, HB))),
}


def slope_v(y):
    """Distance up the sloping front from its foot to height y."""
    return (y - R0) / SLOPE_UP.y


FRONT, _ = plane_map(SLOPE_AT, (1, 0, 0), SLOPE_UP)          # u = x, v up the slope, t out of it


def housing_profile(d):
    """The housing's side profile (z, y) moved in by d: foot front, brow, back top, back foot."""
    fz = HF - d / SLOPE_N.z                                  # the slope moved in by d, at the foot
    return [(fz, FOOT_Y - 0.3 * (d > 0)), (fz + (HR - d - (FOOT_Y - 0.3 * (d > 0))) * (M.HOUSING_BROW - HF) / (HR - R0), HR - d),
            (HB + d, HR - d), (HB + d, FOOT_Y - 0.3 * (d > 0))]


def side_prism(profile, half):
    """The profile (z, y) pushed out across x from -half to half."""
    return loft_rings([[Vector((-half, y, z)) for z, y in profile], [Vector((half, y, z)) for z, y in profile]])


def window_loops():
    """The forward panes' openings, (u, v) on the slope: starboard, middle, port."""
    xs = [-M.HOUSING_INNER, -M.MULLION, M.MULLION, M.HOUSING_INNER]
    v0, v1 = slope_v(M.WINDOW_SILL), slope_v(M.WINDOW_HEAD)
    b = M.WINDOW_BAR / 2
    return [rounded(rect((xs[i] + xs[i + 1]) / 2, (v0 + v1) / 2, xs[i + 1] - xs[i] - 2 * b, v1 - v0 - 2 * b), 0.06) for i in range(3)], xs, v0, v1


def side_map(sign):
    """The housing's side as a plane: u along +z (or -z on starboard, so outward stays +t), v up."""
    return plane_map((sign * H, 0, 0), (0, 0, sign), (0, 1, 0))


def side_loops(seg=2):
    out = []
    for w in (M.SIDE_PANE, M.SIDE_BROW):
        out.append(rounded(rect(w['z'], w['y'], w['w'], w['h']), w['r'], seg))
    return out


def housing(P):
    outer = side_prism(housing_profile(0.0), H)
    edges = [e for e in outer.edges if not all(v.co.y < FOOT_Y + 0.01 for v in e.verts)]
    bmesh.ops.bevel(outer, geom=edges, offset=EDGE, segments=2, affect='EDGES', profile=0.5)
    inner = side_prism(housing_profile(WALL), H - WALL)
    shell = kit.carve(outer, inner)
    cutters = []
    loops, xs, v0, v1 = window_loops()
    for lp in loops:
        cutters.append(prism(lp, FRONT, -0.3, 0.1))
    for sign in (1, -1):
        at, _ = side_map(sign)
        for lp in side_loops(2):
            sl = [(sign * u, v) for u, v in lp] if sign < 0 else lp
            sl = [(u * sign, v) for u, v in lp]
            cutters.append(prism(lp if sign > 0 else [(-u, v) for u, v in reversed(lp)], at, -0.3, 0.1))
    hexr = 1.48
    hexl = [(M.DOME_AT[0] + hexr * math.sin((k + 0.5) * TAU / 6), M.DOME_AT[1] + hexr * math.cos((k + 0.5) * TAU / 6)) for k in range(6)]
    cutters.append(loft_rings([[Vector((x, HR - 0.3, z)) for x, z in hexl], [Vector((x, HR + 0.1, z)) for x, z in hexl]]))
    shell = kit.carve(shell, kit.join(*cutters))
    # Drop the floor and every face looking into the room; paint what is left by its face.
    gone, groups = [], {}
    for f in shell.faces:
        c, n = f.calc_center_median(), f.normal
        if n.y < -0.7 and c.y < FOOT_Y + 0.02:
            gone.append(f)
            continue
        depth = max(nn.dot(c - pp) for nn, pp in PLANES.values())
        best = max(PLANES, key=lambda k: PLANES[k][0].dot(n))
        if depth < -WALL + 0.004 and PLANES[best][0].dot(n) < 0.7:
            gone.append(f)                                  # the inner wall: faces the room
            continue
        if depth < -0.035:
            near = max(PLANES, key=lambda k: PLANES[k][0].dot(c - PLANES[k][1]))
            if PLANES[near][0].dot(n) < -0.5:
                gone.append(f)
                continue
            groups.setdefault('dark', []).append(f.index)   # a reveal: an opening's wall
        else:
            groups.setdefault(best, []).append(f.index)
    for f in shell.faces:                                   # the hex hole's own reveal: the dome deck's eye walks under it
        c, n = f.calc_center_median(), f.normal
        if f not in gone and abs(n.y) < 0.3 and c.y > HR - WALL - 0.01 and math.hypot(c.x - M.DOME_AT[0], c.z - M.DOME_AT[1]) < 1.5:
            gone.append(f)
    bmesh.ops.delete(shell, geom=gone, context='FACES')
    shell.faces.ensure_lookup_table()
    groups = {}
    for f in shell.faces:
        c, n = f.calc_center_median(), f.normal
        depth = max(nn.dot(c - pp) for nn, pp in PLANES.values())
        key = 'dark' if depth < -0.035 else max(PLANES, key=lambda k: PLANES[k][0].dot(n))
        groups.setdefault(key, []).append(f)
    for key, fs in groups.items():
        part = shell.copy()
        keep = set(f.index for f in fs)
        part.faces.ensure_lookup_table()
        bmesh.ops.delete(part, geom=[f for f in part.faces if f.index not in keep], context='FACES')
        P.add(key, part)
    shell.free()
    cappings(P)


def cappings(P):
    """Slim plate cappings along the housing's rounded edges, half sunk into the round."""
    def mid(n1, n2, corner):
        c = corner - (n1 + n2) * (EDGE / (1 + n1.dot(n2)))
        return c + (n1 + n2).normalized() * EDGE
    brow = Vector((0, HR, M.HOUSING_BROW))
    nx, ny, nb = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, -1))
    runs = []
    for s in (1, -1):
        sx = nx * s
        runs.append((mid(sx, ny, Vector((s * H, HR, HB))), mid(sx, ny, Vector((s * H, HR, M.HOUSING_BROW)))))
        runs.append((mid(sx, nb, Vector((s * H, FOOT_Y + 0.02, HB))), mid(sx, nb, Vector((s * H, HR, HB)))))
        runs.append((mid(sx, SLOPE_N, Vector((s * H, FOOT_Y + 0.02, HF))), mid(sx, SLOPE_N, Vector((s * H, HR, M.HOUSING_BROW)))))
    runs.append((mid(ny, nb, Vector((-H, HR, HB))), mid(ny, nb, Vector((H, HR, HB)))))
    runs.append((mid(ny, SLOPE_N, Vector((-H, HR, M.HOUSING_BROW))), mid(ny, SLOPE_N, Vector((H, HR, M.HOUSING_BROW)))))
    for a, b in runs:
        P.add('plate', rod(a, b, 0.018, 6))


def forward_windows(P):
    loops, xs, v0, v1 = window_loops()
    b = M.WINDOW_BAR / 2
    v0o, v1o = v0 - b, v1 + b
    # the starboard and port panes' whole frames, the middle's sill and head bars between them
    for i, paint in ((0, 'black'), (2, 'orange')):
        outer = rounded(rect((xs[i] + xs[i + 1]) / 2, (v0 + v1) / 2, xs[i + 1] - xs[i] + 2 * b, v1 - v0 + 2 * b), 0.09)
        P.add(paint, annulus(outer, loops[i], FRONT, -0.012, 0.05))
    for vv in (v0, v1):
        u0, u1 = xs[1] + b - 0.004, xs[2] - b + 0.004
        bar = [(u0, vv - b), (u1, vv - b), (u1, vv + b), (u0, vv + b)]
        P.add('black', prism(bar, FRONT, -0.012, 0.048))
    for i, lp in enumerate(loops):
        P.add('glass', prism(inset(rect((xs[i] + xs[i + 1]) / 2, (v0 + v1) / 2, xs[i + 1] - xs[i] - 2 * b, v1 - v0 - 2 * b), -0.03), FRONT, -0.045, -0.037))
        for u, v in along_loop(inset(rect((xs[i] + xs[i + 1]) / 2, (v0 + v1) / 2, xs[i + 1] - xs[i], v1 - v0), 0.0), 0.24):
            P.add('metal', bolt(FRONT(u, v, 0.05), SLOPE_N))


def side_windows(P):
    for sign in (1, -1):
        at, n = side_map(sign)
        for w, sg in ((M.SIDE_PANE, 6), (M.SIDE_BROW, 4)):
            lp = rounded(rect(w['z'], w['y'], w['w'], w['h']), w['r'], sg)
            loop = lp if sign > 0 else [(-u, v) for u, v in reversed(lp)]
            cu = w['z'] * sign
            outer = rounded(rect(cu, w['y'], w['w'] + 0.07, w['h'] + 0.07), w['r'] + 0.035, sg)
            P.add('black', annulus(outer, loop, at, -0.01, 0.012))        # a slim frame, 3.5 cm wide
            P.add('glass', prism(rounded(rect(cu, w['y'], w['w'] + 0.03, w['h'] + 0.03), w['r'] + 0.015, 2), at, -0.035, -0.028))


# ---------------------------------------------------------------------------------------------
# The dome.

DX, DZ = M.DOME_AT


def corner(k, r, y):
    a = (k + 0.5) * TAU / 6
    return Vector((DX + r * math.sin(a), y, DZ + r * math.cos(a)))


def facet_map(i):
    """Facet i's plane: u along its sill (toward the next corner), v up its slant, t outward."""
    b0, b1 = corner(i - 1, M.DOME_R, M.DOME_LIP), corner(i, M.DOME_R, M.DOME_LIP)
    t0, t1 = corner(i - 1, M.DOME_RIM, M.DOME_SHOULDER), corner(i, M.DOME_RIM, M.DOME_SHOULDER)
    bm_, tm = (b0 + b1) / 2, (t0 + t1) / 2
    at, n = plane_map(bm_, b0 - b1, tm - bm_)
    slant = (tm - bm_).length
    return at, n, slant, (b0 - b1).length, (t0 - t1).length


def dome(P):
    # the skirt: a blanketed hexagonal band on the roof, the facets' sills on its top
    ring_o = [corner(k, M.DOME_R + 0.02, 0) for k in range(6)]
    ring_i = [corner(k, M.DOME_R - 0.04, 0) for k in range(6)]
    lvl = lambda pts, y: [Vector((p.x, y, p.z)) for p in pts]
    P.add('blanket', loft_rings([lvl(ring_o, M.DOME_BASE - 0.01), lvl(ring_o, M.DOME_LIP), lvl(ring_i, M.DOME_LIP), lvl(ring_i, M.DOME_BASE - 0.01)], loop=True))
    for i in range(6):
        at, n, slant, wb, wt = facet_map(i)
        tri = [(-wb / 2, 0.0), (wb / 2, 0.0), (wt / 2, slant), (-wt / 2, slant)]
        trap = [(-u, v) for u, v in tri]
        trap = list(reversed(trap))
        trap = [(-wb / 2, 0.0), (wb / 2, 0.0), (wt / 2, slant), (-wt / 2, slant)]
        if (at(1, 0, 0) - at(0, 0, 0)).cross(at(0, 1, 0) - at(0, 0, 0)).dot(n) < 0:
            trap = list(reversed(trap))
        fr = M.DOME_FRAME
        opening = rounded(inset(trap, fr), 0.05, 1)
        outer = rounded(trap, 0.008, 1)
        P.add('black', annulus(outer, opening, at, -0.015, 0.03))
        lip_o = rounded(inset(trap, fr - 0.025), 0.06, 1)
        P.add('black', annulus(lip_o, opening, at, 0.02, 0.048))
        P.add('glass', prism(rounded(inset(trap, fr - 0.02), 0.06, 1), at, -0.008, 0.0))
        path = inset(trap, 0.035)                           # a bolt row along each bar's middle
        for j in range(4):
            a0, a1 = Vector(path[j]), Vector(path[(j + 1) % 4])
            for k in range(5):
                q = a0 + (a1 - a0) * ((k + 0.5) / 5)
                P.add('metal', bolt(at(q.x, q.y, 0.03), n, r=0.013, h=0.009))
        shutter(P, i)
    crown(P)


SHUTTER_DROP = 10.5      # degrees below level: the most the roof 10 cm under the hinge allows a 0.92 m leaf


def shutter(P, i):
    """Shutter i: a blanketed tray, dark inside, hung on two brackets outside facet i's sill and
    swung out past level until it hangs just clear of the roof, the gaps between leaves open."""
    a = i * TAU / 6
    out = Vector((math.sin(a), 0, math.cos(a)))
    along = Vector((math.cos(a), 0, -math.sin(a)))
    apo = M.DOME_R * math.cos(math.pi / 6)
    sill = Vector((DX, M.DOME_LIP, DZ)) + out * (apo - 0.02)
    hinge = Vector((DX, M.DOME_LIP + 0.11, DZ)) + out * (apo + 0.07)
    ang = -math.radians(SHUTTER_DROP)                       # the leaf's direction from the outward level
    d = out * math.cos(ang) + UP * math.sin(ang)
    nrm = along.cross(d).normalized()
    if nrm.y < 0:
        nrm = -nrm                                          # the inner face, dark, looks up and out
    at = lambda u, v, t: hinge + along * u + d * v + nrm * t
    L, wh, wf = 0.92, 0.62, 0.31
    leaf = [(-wh, 0.0), (wh, 0.0), (wf, L), (-wf, L)]           # anticlockwise in (u, v), as inset() needs
    o = rounded(leaf, 0.04, 1)
    n_ = rounded(inset(leaf, 0.05), 0.03, 1)
    rings = [[at(u, v, -0.03) for u, v in o], [at(u, v, 0.05) for u, v in o],
             [at(u, v, 0.05) for u, v in n_], [at(u, v, 0.006) for u, v in n_]]
    P.add('blanket', loft_rings(rings))                     # the tray: underside, rim, floor in one
    P.add('dark', prism(rounded(inset(leaf, 0.052), 0.03, 1), at, 0.0, 0.012))
    for u in (-0.42, 0.42):                                 # two hinge brackets off the skirt, a knuckle each
        root = sill + along * u
        knee = hinge + along * u
        P.add('metal', rod(root - UP * 0.04, knee, 0.022, 4))
        P.add('metal', rod(knee - along * 0.06, knee + along * 0.06, 0.026, 6))
    fat, fn, slant, wb, wt = facet_map(i)
    s0 = fat(-0.55 if (fat(1, 0, 0) - fat(0, 0, 0)).dot(along) < 0 else 0.55, 0.18, 0.03)
    s1 = at(0.5, 0.35, 0.05)
    P.add('metal', rod(s0, s1, 0.011, 4))                   # the stay


def crown(P):
    y = M.DOME_SHOULDER
    n = 24
    hexr = lambda t: M.DOME_RIM * math.cos(math.pi / 6) / math.cos(((t + math.pi / 6) % (math.pi / 3)) - math.pi / 6) + 0.015
    outer = [(DX + hexr(TAU * j / n) * math.sin(TAU * j / n), DZ + hexr(TAU * j / n) * math.cos(TAU * j / n)) for j in range(n)]
    inner = [(DX + 0.55 * math.sin(TAU * j / n), DZ + 0.55 * math.cos(TAU * j / n)) for j in range(n)]
    at = lambda u, v, t: Vector((u, y + t, v))
    P.add('plate', annulus(list(reversed(outer)), list(reversed(inner)), at, -0.02, 0.012))
    # the frame's bore is chamfered out below its lip, so nothing of it stands inside the drum's slope
    P.add('black', lathe_at([(0.53, y - 0.01), (M.DOME_RING, y - 0.01), (M.DOME_RING, M.DOME_TOP), (M.DOME_CROWN, M.DOME_TOP), (M.DOME_CROWN, M.DOME_TOP - 0.007)], 32, (DX, 0, DZ), closed=True))
    P.add('glass', lathe_at([(0, 0.0), (M.DOME_CROWN + 0.005, 0.0), (M.DOME_CROWN + 0.005, 0.006), (0, 0.006)], 32, (DX, M.DOME_TOP - 0.007, DZ)))
    for k in range(12):
        a = TAU * (k + 0.5) / 12
        P.add('metal', bolt((DX + 0.49 * math.sin(a), M.DOME_TOP, DZ + 0.49 * math.cos(a)), UP, r=0.011))
    for i in range(6):                                      # gold handrails on standoffs
        mid = i * TAU / 6
        ends = [Vector((DX + 0.645 * math.sin(a), y + 0.075, DZ + 0.645 * math.cos(a))) for a in (mid - 0.26, mid + 0.26)]
        P.add('gold', rod(ends[0], ends[1], 0.014, 6))      # a straight bar across the facet's top
        for k in (0.12, 0.88):
            top = ends[0] + (ends[1] - ends[0]) * k
            P.add('gold', rod(top - UP * 0.075, top, 0.012, 4))
    # the top shutter: a deep-rimmed pan standing open on a stout arm from the crown's aft edge, its
    # dark inner face turned toward the crown it closes on
    lid = Vector(M.CROWN_LID)
    tilt = math.radians(32)
    face = Vector((0, math.sin(tilt), math.cos(tilt)))
    P.add('blanket', lathe_at([(0, -0.03), (0.46, -0.03), (0.46, 0.075), (0.43, 0.075), (0.43, 0.0), (0, 0.0)], 24, tuple(lid), axis=tuple(face)))
    P.add('dark', lathe_at([(0, -0.006), (0.432, -0.006), (0.432, 0.008), (0, 0.008)], 24, tuple(lid), axis=tuple(face)))
    root = Vector((0.0, M.DOME_TOP, -5.28))
    down = (root - lid) - face * (root - lid).dot(face)
    clevis = lid - face * 0.05 + down.normalized() * 0.3
    P.add('metal', kit.box(0.16, 0.06, 0.12, at=tuple(root), bevel=0.012))
    P.add('metal', rod(root + Vector((-0.09, 0.03, 0)), root + Vector((0.09, 0.03, 0)), 0.03, 10))
    P.add('metal', rod(root + UP * 0.03, clevis, 0.034, 8))
    P.add('metal', kit.box(0.1, 0.06, 0.08, at=tuple(clevis), bevel=0.01))


# ---------------------------------------------------------------------------------------------
# The roof's fittings.

def escape(P):
    x, z = M.ESCAPE
    y = R0 - 0.01
    P.add('plate', lathe_at([(0.35, 0.0), (0.45, 0.0), (0.45, 0.075), (0.43, 0.09), (0.35, 0.09)], 20, (x, y, z), closed=True))
    P.add('hull', lathe_at([(0, 0.0), (0.34, 0.0), (0.34, 0.085), (0.22, 0.11), (0, 0.118)], 20, (x, y, z)))
    P.add('handle', kit.tube([(x - 0.12, y + 0.1, z), (x - 0.1, y + 0.15, z), (x + 0.1, y + 0.15, z), (x + 0.12, y + 0.1, z)], 0.012, segments=6, steps=1))
    for hx in (-0.18, 0.18):
        P.add('dark', kit.box(0.1, 0.06, 0.08, at=(x + hx, y + 0.06, z - 0.47), bevel=0.01))
    for s in (-1, 1):
        rx = s * 0.75
        P.add('handle', kit.tube([(rx, y, -7.95), (rx, y + 0.13, -8.02), (rx, y + 0.14, -8.4), (rx, y + 0.13, -8.78), (rx, y, -8.85)], 0.016, segments=6, steps=1))


def blades(P):
    for s in (-1, 1):
        x, z, y = s * 1.3, -10.35, R0 - 0.01
        outline = [(0.07, 0.0), (-0.07, 0.0), (-0.16, 0.22), (-0.07, 0.22)]
        P.add('plate', kit.extrude(outline, 0.018, bevel=0.0, plane='zy', at=(x, y, z)))
        P.add('plate', kit.box(0.07, 0.025, 0.2, at=(x, y + 0.005, z), bevel=0.006))


def quads(P):
    for qx, qz in M.QUADS:
        s = 1 if qx > 0 else -1
        c = Vector((qx + s * 0.27, 4.02, qz))
        P.add('dark', shipkit.beam((qx - s * 0.1, R0 - 0.08, qz), (c.x - s * 0.06, c.y + 0.02, qz), 0.045, square=True))
        P.add('metal', kit.box(0.17, 0.17, 0.17, at=tuple(c), bevel=0.03, segments=1))
        prof = [(0, -0.01), (0.066, 0.13), (0.058, 0.13), (0, 0.05)]                 # bell wall, lip, throat
        for d in ((0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)):
            dv = Vector(d)
            P.add('dark', lathe_at(prof, 12, tuple(c + dv * 0.07), axis=d))


def dish(P):
    f = Vector(M.DISH['foot'])
    v = Vector(M.DISH['vertex'])
    face = Vector(M.DISH['facing']).normalized()
    elbow = Vector((2.55, 5.05, -8.45))
    P.add('dark', lathe_at([(0, 0.0), (0.2, 0.0), (0.2, 0.03), (0.12, 0.07), (0.11, 0.2), (0, 0.2)], 12, tuple(f - UP * 0.01)))
    P.add('plate', lathe_at([(0, 0.19), (0.15, 0.19), (0.15, 0.25), (0, 0.25)], 20, tuple(f)))
    P.add('plate', rod(f + UP * 0.22, elbow, 0.05, 12))
    P.add('metal', rod(elbow - Vector((0, 0, 0.07)), elbow + Vector((0, 0, 0.07)), 0.075, 16))
    back = v - face * 0.06
    P.add('plate', rod(elbow, back, 0.04, 12))
    P.add('metal', lathe_at([(0, -0.05), (0.12, -0.05), (0.12, 0.0), (0, 0.0)], 16, tuple(back + face * 0.02), axis=tuple(face)))
    r, fl = M.DISH['r'], M.DISH['focal']
    py = lambda q: q * q / (4 * fl)
    prof = [(0, -0.025), (0.4, py(0.4) - 0.025), (0.74, py(0.74) - 0.026),
            (0.772, py(0.75) - 0.005), (0.772, py(0.75) + 0.014), (0.75, py(0.75)), (0.4, py(0.4)), (0, 0.0)]
    P.add('dish', lathe_at(prof, 32, tuple(v), axis=tuple(face)))
    a = face.orthogonal().normalized()
    b = face.cross(a)
    for k in range(3):
        t = k * TAU / 3
        w = a * math.cos(t) + b * math.sin(t)
        pts = [v + w * q + face * (py(q) - 0.045) for q in (0.1, 0.7)]
        P.add('dish', rod(pts[0], pts[1], 0.016, 6))
        rim = v + w * 0.72 + face * (py(0.72) + 0.005)
        P.add('metal', rod(rim, v + face * (fl + 0.06), 0.011, 6))
    P.add('dark', lathe_at([(0, -0.12), (0.05, -0.12), (0.05, -0.02), (0.09, 0.07), (0.08, 0.07), (0, 0.01)], 12, tuple(v + face * fl), axis=tuple(-face)))  # the feed horn at the focus


def mast(P):
    f = Vector(M.MAST['foot'])
    tall = M.MAST['tall']
    P.add('dark', kit.box(0.36, 0.035, 0.36, at=tuple(f + UP * 0.007), bevel=0.008))
    P.add('plate', kit.cylinder(0.05, tall, at=tuple(f + UP * (tall / 2 + 0.02)), segments=12, bevel=0.004, r2=0.025))
    cb = f + UP * 1.8
    P.add('plate', rod(cb - Vector((0.22, 0, 0)), cb + Vector((0.22, 0, 0)), 0.012, 6))
    for sx in (-0.2, 0.2):
        P.add('plate', rod(cb + Vector((sx, -0.01, 0)), cb + Vector((sx, 0.38, 0)), 0.006, 6))
        P.add('plate', kit.ball(0.012, at=tuple(cb + Vector((sx, 0.38, 0))), segments=6, rings=4))
    P.add('turret', kit.ball(0.11, at=(f.x, 6.73 - 0.11, f.z), segments=12, rings=6))
    for k in range(3):
        t = k * TAU / 3 + 0.3
        anchor = f + Vector((0.7 * math.sin(t), 0, 0.7 * math.cos(t)))
        P.add('metal', rod(f + UP * 1.3, anchor + UP * 0.03, 0.005, 4))
        P.add('dark', lathe_at([(0, -0.01), (0.04, -0.01), (0.04, 0.03), (0, 0.03)], 6, tuple(anchor)))


def beacon(P):
    x, y, z = M.BEACONS[0]
    P.add('dark', lathe_at([(0, -0.01), (0.07, -0.01), (0.07, 0.05), (0.055, 0.05), (0.05, 0.04), (0, 0.04)], 12, (x, y, z)))


def build(stand):
    P = Paints()
    housing(P)
    forward_windows(P)
    side_windows(P)
    dome(P)
    escape(P)
    blades(P)
    quads(P)
    dish(P)
    mast(P)
    beacon(P)
    P.put(stand)
