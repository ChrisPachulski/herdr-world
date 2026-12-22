"""The TIE Fighter's two solar wings (wings.py, node 'body'), modelled on the TIE fighter (Star Wars).

Builds one wing standing in the plane x = +M.WX and mirrors it for -x. Outer face = +x on this
wing (away from the ball), inner face = -x (toward the ball). In the wing's plane a point is
(z, y) about the hub at y = M.CY; offsets across the plane are measured from x = M.WX.

What it is, layer by layer:
- a dark seam web in the middle plane, seen down the gaps round every sector;
- six solar sectors, each its own chamfered slab (x +-0.05) set down inside the frame, a low bead
  round each face just inside its edge, and fine horizontal ribs ('solar_rib', ridges 0.4 cm proud
  and 1.2 cm wide, two sloped faces each, their ends run under the bead) at one 0.07 m pitch on
  both faces, each row cut to its sector's outline;
- the rim: one closed sweep round the outline, a bevelled box section (face x +-0.085) whose inner
  side slopes down at 45 degrees toward the panels; it turns every corner as one mitre; mitred,
  bolted joint plates over the four top and bottom corners of the outer face and two bolted access
  plates on the bottom edge's outer face;
- six spars, each one flat bar (x +-0.078) with a raised centre ridge (x +-0.11), wider at the
  root, easing down at the rim to pass under its face and stop inside it; on both faces a tapered
  shoe clamps each root onto the hub, and a gusset laps each spar's end onto the rim's corner and
  caps its mitre (the outer face's shoes and gussets bolted);
- the hub: a hex base plate through the wing (corners at M.HUB on the spar lines, x +-0.118);
  outside, two stepped hex tiers with lugs and blocks, a flat hexagonal cap with an eight-bolt
  circle and a round 24-sided centre boss, nothing past x = M.WX + 0.157; inside, two stepped hex
  tiers with lugs and the twelve-sided seat whose face is flat at x = M.SEAT_X.

For the page:
- no marking faces: the wings carry no markings.
- the seat for the pylon's shoe: flat face at x = +-M.SEAT_X, centre (y M.CY, z 0), a twelve-sided
  plate 0.58 in corner radius (0.56 in its flats, 0.55 inside its chamfer), facing the ball;
  nothing on it.
- the flat bottom edges: y = M.REST_Y, z -M.TOP to +M.TOP, x M.WX +- 0.073 between the chamfers.
- the outermost point: x = +-(M.WX + 0.157), the cap's bolt heads, under M.HUB_OUT.
"""
import math

import bmesh

import kit
import shipkit
import measures as M

GAP = 0.025                       # the dark gap between a sector and the spars, rim and hub
SECTOR_HALF = M.PANEL / 2         # a sector slab's half thickness: its faces at x +-0.05
RIB_W, RIB_PROUD = 0.012, 0.004   # a rib's width across its row and its height over the sector
PITCH = 0.07                      # the ribs' pitch, the same on both faces
BEAD_W, BEAD_UP = 0.022, 0.007    # the bead round each sector's face that the ribs' ends run into
BAR = 0.078                       # a spar's flat bar, half depth
RIDGE = M.SPAR_HALF               # the crown of its centre ridge
LIP = M.RIM_HALF                  # the rim's face, half depth
CHAMFER = (0.115, 0.16, 0.04)     # the rim's inner chamfer: from t to t, down to this half depth
BOLT_R, BOLT_H = 0.016, 0.011     # a hex bolt head's corner radius and height


# ---------------------------------------------------------------------------------------------
# Plane geometry in the wing: points (z, y) about the hub.

def sub(a, b):
    return (a[0] - b[0], a[1] - b[1])


def add(a, b, k=1.0):
    return (a[0] + b[0] * k, a[1] + b[1] * k)


def dot(a, b):
    return a[0] * b[0] + a[1] * b[1]


def unit(a):
    n = math.hypot(a[0], a[1])
    return (a[0] / n, a[1] / n)


def half_plane(a, b, inside):
    """(n, c): the line through a and b as n . q = c, n pointing toward the point inside."""
    d = unit(sub(b, a))
    n = (-d[1], d[0])
    if dot(n, sub(inside, a)) < 0:
        n = (-n[0], -n[1])
    return n, dot(n, a)


EDGES = [half_plane(M.HEX[i], M.HEX[(i + 1) % 6], (0.0, 0.0)) for i in range(6)]


def meet(l0, l1):
    """Where two lines n . q = c meet."""
    (a, b), c = l0
    (d, e), f = l1
    det = a * e - b * d
    return ((c * e - b * f) / det, (a * f - c * d) / det)


def inset(t):
    """The outline moved t inward: corner i between edge i - 1 and edge i."""
    lines = [(n, c + t) for n, c in EDGES]
    return [meet(lines[i - 1], lines[i]) for i in range(6)]


def clip(poly, n, c):
    """The part of a convex polygon where n . q >= c."""
    out = []
    for i, p in enumerate(poly):
        q = poly[(i + 1) % len(poly)]
        dp, dq = dot(n, p) - c, dot(n, q) - c
        if dp >= 0:
            out.append(p)
        if dp * dq < 0:
            out.append(add(p, sub(q, p), dp / (dp - dq)))
    return out


def exit_along(q0, d, t):
    """How far from q0 along d until the outline inset by t is left."""
    best = 1e9
    for n, c in EDGES:
        nd = dot(n, d)
        if nd < -1e-9:
            best = min(best, (c + t - dot(n, q0)) / nd)
    return best


def P(q, x):
    """A point of the wing: (z, y) about the hub, x across from the middle plane."""
    return (M.WX + x, M.CY + q[1], q[0])


# ---------------------------------------------------------------------------------------------
# Solids.

def sweep(rings, loop=False):
    """A closed solid through rings of points (each the same count, each a closed section)."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    pairs = list(zip(vs, vs[1:])) + ([(vs[-1], vs[0])] if loop else [])
    for a, b in pairs:
        k = len(a)
        for j in range(k):
            bm.faces.new((a[j], a[(j + 1) % k], b[(j + 1) % k], b[j]))
    if not loop:
        bm.faces.new(list(reversed(vs[0])))
        bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def slab(outline, x0, x1, bevel=0.0):
    """An outline (z, y about the hub) as a slab from x0 to x1 across the wing."""
    pts = [(q[0], M.CY + q[1]) for q in outline]
    return kit.extrude(pts, x1 - x0, bevel=bevel, plane='zy', at=(M.WX + (x0 + x1) / 2, 0.0, 0.0))


def shrink(outline, c):
    """A convex outline moved c inward all round."""
    mid = (sum(q[0] for q in outline) / len(outline), sum(q[1] for q in outline) / len(outline))
    lines = [half_plane(outline[i], outline[(i + 1) % len(outline)], mid) for i in range(len(outline))]
    lines = [(n, k + c) for n, k in lines]
    return [meet(lines[i - 1], lines[i]) for i in range(len(outline))]


def plate(outline, x0, x1, chamfer=0.008, ends=1):
    """A slab from x0 to x1 whose face away from the wing's middle (or both faces, ends=2) is
    chamfered: cheaper than a slab bevelled on every edge, and the edges that show catch the light."""
    small = shrink(outline, chamfer)
    lo, hi = min(x0, x1), max(x0, x1)
    ring = lambda pts, x: [P(q, x) for q in pts]
    if ends == 2:
        rings = [ring(small, lo), ring(outline, lo + chamfer), ring(outline, hi - chamfer), ring(small, hi)]
    elif hi > 0 and abs(hi) >= abs(lo):
        rings = [ring(outline, lo), ring(outline, hi - chamfer), ring(small, hi)]
    else:
        rings = [ring(small, lo), ring(outline, lo + chamfer), ring(outline, hi)]
    return sweep(rings)


def rect(centre, along, length, width):
    """A rectangle in the plane: length along the unit direction along, width across it."""
    a = along
    p = (-a[1], a[0])
    return [add(add(centre, a, s * length / 2), p, u * width / 2) for s, u in ((-1, -1), (1, -1), (1, 1), (-1, 1))]


def bolt(q, face, r=BOLT_R, h=BOLT_H, sink=0.003):
    """A bolt head standing on a face at x = face (its sign says which side)."""
    s = 1.0 if face > 0 else -1.0
    sides = 6 if M.CY + q[1] < 2.6 and face > 0 else 4                       # hex heads where the eye comes close, square elsewhere
    hexagon = [(q[0] + r * math.cos(math.tau / sides * k), q[1] + r * math.sin(math.tau / sides * k)) for k in range(sides)]
    lo, hi = abs(face) - sink, abs(face) + h
    return slab(hexagon, s * lo, s * hi) if s > 0 else slab(hexagon, -hi, -lo)


def both(x0, x1):
    """The x ranges of a piece on the outer face and its twin on the inner."""
    return [(x0, x1), (-x1, -x0)]


# ---------------------------------------------------------------------------------------------
# The parts of one wing.

def rim(paint):
    """The frame: one closed sweep round the outline, a bevelled box section whose inner side slopes
    down to the panels; mitred joint plates over the four top and bottom corners; access plates."""
    t0, t1, low = CHAMFER
    half = [(0.0, LIP - 0.012), (0.012, LIP), (t0, LIP), (t1, low), (M.RIM_W, low)]
    section = half + [(t, -x) for t, x in reversed(half)]
    corners = [inset(t) for t, _ in section]
    rings = [[P(corners[j][i], section[j][1]) for j in range(len(section))] for i in range(6)]
    paint['hull'].append(sweep(rings, loop=True))
    outer, inner, line = inset(0.024), inset(0.100), inset(0.062)
    for i in (0, 1, 3, 4):                                                   # the side points are capped by the spars' gussets
        for side in (-1, 1):
            d = unit(sub(M.HEX[(i + side) % 6], M.HEX[i]))
            quad = [add(outer[i], d, 0.004), add(outer[i], d, 0.42), add(inner[i], d, 0.42), add(inner[i], d, 0.004)]
            paint['plate'].append(plate(quad, LIP - 0.006, LIP + 0.010, chamfer=0.005))  # on the outer face
            paint['metal'].append(bolt(add(line[i], d, 0.24), LIP + 0.010))  # the outer face's plates bolted
    bottom_d = unit(sub(M.HEX[3], M.HEX[4]))
    for z in (-1.30, 1.30):                                                  # access plates on the bottom edge's outer face
        mid = (z, -M.RV + 0.062)
        paint['plate'].append(plate(rect(mid, bottom_d, 0.36, 0.070), LIP - 0.006, LIP + 0.009, chamfer=0.004))
        for s in (-1, 1):
            paint['metal'].append(bolt((z + s * 0.15, mid[1]), LIP + 0.009, r=0.010, h=0.007))


def spar(paint, corner):
    """A spar from inside the hub to a corner: one flat bar with a raised centre ridge on both faces,
    tapering outward, easing down at its far end to slide under the rim's face and stop inside it."""
    d = unit(corner)
    p = (-d[1], d[0])

    def section(w, rw, bar, ridge):
        h, r = w / 2, rw / 2
        face = [(-h, bar - 0.010), (-h + 0.010, bar), (-r - 0.022, bar), (-r, ridge)]
        face = face + [(-o, x) for o, x in reversed(face)]
        return face + [(o, -x) for o, x in reversed(face)]

    def end(o, back):
        q0 = add((0, 0), p, o)
        return exit_along(q0, d, 0.060) - back

    def ring(s, w, rw, bar, ridge, back=None):
        pts = []
        for o, x in section(w, rw, bar, ridge):
            ss = s if back is None else end(o, back)
            pts.append(P(add(add((0, 0), d, ss), p, o), x))
        return pts

    tip = end(0.0, 0.0)
    rings = [
        ring(0.85, M.SPAR_W + 0.04, 0.105, BAR, RIDGE),
        ring(tip - 0.75, M.SPAR_W - 0.01, 0.090, BAR, RIDGE),
        ring(0, M.SPAR_W - 0.025, 0.085, BAR - 0.004, LIP - 0.004, back=0.16), # eased down to pass under the rim's face
        ring(0, M.SPAR_W - 0.03, 0.084, BAR - 0.006, LIP - 0.006, back=0.0),
    ]
    paint['hull'].append(sweep(rings))


def hexagon(r, turn=0.0):
    """A hexagon of corner radius r about the hub, corners on the spars' lines (or turned)."""
    out = []
    for c in M.HEX:
        a = math.atan2(c[1], c[0]) + turn
        out.append((r * math.cos(a), r * math.sin(a)))
    return out


def polygon(r, n, turn=0.0):
    return [(r * math.cos(turn + math.tau / n * k), r * math.sin(turn + math.tau / n * k)) for k in range(n)]


def block(paint, name, q, along, length, width, x0, x1, bolts=0):
    """A small chamfered block on a hub tier; bolts at its two ends."""
    paint[name].append(plate(rect(q, along, length, width), x0, x1, chamfer=0.006))
    s = 1.0 if x1 > 0 else -1.0
    top = x1 if abs(x1) > abs(x0) else x0
    for k in range(bolts):
        paint['metal'].append(bolt(add(q, along, (k - (bolts - 1) / 2) * (length - 0.04)), top, r=0.011, h=0.008))


def pipe(paint, q0, q1, x, r=0.011):
    """A pipe lying on a face, its axis x across the wing."""
    paint['metal'].append(shipkit.beam(P(q0, x), P(q1, x), r, segments=6))


def hub(paint):
    """The hub: a hex base plate through the wing, then on each face stepped hexagonal tiers dense
    with small blocks, pipes and bolts; a pale raised cap outside, the flat seat inside."""
    dirs = [unit(c) for c in M.HEX]
    mids = [unit(add(dirs[i], dirs[(i + 1) % 6])) for i in range(6)]
    paint['plate'].append(plate(hexagon(M.HUB), -0.118, 0.118, chamfer=0.016, ends=2))
    # outer face
    paint['hull'].append(plate(hexagon(0.70), 0.108, 0.133, chamfer=0.010))
    paint['plate'].append(plate(hexagon(0.50), 0.126, 0.146, chamfer=0.008))
    paint['hull'].append(plate(hexagon(0.31, math.pi / 6), 0.136, 0.149, chamfer=0.008))    # a flat hexagonal cap, turned to the tier
    paint['plate'].append(plate(polygon(0.17, 24), 0.144, 0.155, chamfer=0.006))              # its round centre boss
    for k in range(8):                                                                         # the cap's bolt circle
        a = math.tau / 8 * k
        paint['metal'].append(bolt((0.225 * math.cos(a), 0.225 * math.sin(a)), 0.149, r=0.012, h=0.008))
    for i in range(6):
        block(paint, 'plate', add((0, 0), dirs[i], 0.60), dirs[i], 0.15, 0.10, 0.126, 0.150)    # a lug where each spar's line crosses the second tier
        block(paint, 'hull', add((0, 0), mids[i], 0.52), mids[i], 0.07, 0.13, 0.126, 0.143)                # a stepped block on each flat of the third tier
        block(paint, 'plate', add((0, 0), mids[i], 0.69), mids[i], 0.08, 0.18, 0.110, 0.131, bolts=2)     # a block on each flat of the base plate
    # inner face: the same tiers, the last one the pylon's seat
    paint['hull'].append(plate(hexagon(0.82), -0.158, -0.108, chamfer=0.010))
    paint['plate'].append(plate(hexagon(0.68), -0.198, -0.150, chamfer=0.008))
    paint['hull'].append(plate(polygon(0.58, 12, math.pi / 12), -M.HUB_IN, -0.190, chamfer=0.010))
    for i in range(6):
        block(paint, 'plate', add((0, 0), dirs[i], 0.75), dirs[i], 0.10, 0.11, -0.178, -0.150)            # lugs on the second tier


def shoe(paint, corner):
    """Where a spar meets the hub: a tapered shoe clamped over its root on both faces, its narrow end
    buried under the hub's first tier, four bolts down through it."""
    d = unit(corner)
    p = (-d[1], d[0])
    r0, r1, w0, w1 = 0.62, 1.10, 0.200, 0.168
    outline = [add(add((0, 0), d, r0), p, -w0), add(add((0, 0), d, r1), p, -w1), add(add((0, 0), d, r1), p, w1), add(add((0, 0), d, r0), p, w0)]
    for x0, x1 in both(0.072, 0.126):
        paint['plate'].append(plate(outline, x0, x1, chamfer=0.012))
    for u in (-1, 1):                                                        # bolted on the outer face
        paint['metal'].append(bolt(add(add((0, 0), d, 1.00), p, u * 0.11), 0.126, r=0.012, h=0.008))


def gusset(paint, i):
    """Where a spar meets the rim at corner i: a clamp plate lapping from the spar onto the rim's face
    and over the corner's mitre, bolted, on both faces."""
    d = unit(M.HEX[i])
    p = (-d[1], d[0])
    s0, s1 = math.hypot(*inset(0.035)[i]), math.hypot(*inset(0.52)[i])
    outline = [add(add((0, 0), d, s1), p, -0.165), add(add((0, 0), d, s0), p, -0.19), add(add((0, 0), d, s0), p, 0.19), add(add((0, 0), d, s1), p, 0.165)]
    for n, c in EDGES:                                                       # a diagonal spar's plate is cut back to the rim's flat face,
        if any(dot(n, q) < c + 0.012 for q in outline):                      # so it never stands over the wing's top or bottom edge
            outline = clip(outline, n, c + 0.012)
    for x0, x1 in both(0.070, 0.101):
        paint['plate'].append(plate(outline, x0, x1, chamfer=0.010))
    for s in (s1 + 0.10, s0 - 0.12):                                         # bolted on the outer face
        paint['metal'].append(bolt(add((0, 0), d, s), 0.101, r=0.012, h=0.007))


def bead(poly, sgn):
    """A low bead round a sector's face, just inside its chamfer: a closed ring the ribs run into."""
    a, b = SECTOR_HALF - 0.004, SECTOR_HALF + BEAD_UP
    section = [(0.004, a), (0.006, b), (BEAD_W - 0.002, b), (BEAD_W, a)]
    rings_t = [shrink(poly, t) for t, _ in section]
    rings = [[P(rings_t[j][k], sgn * section[j][1]) for j in range(len(section))] for k in range(len(poly))]
    return sweep(rings, loop=True)


def sectors(paint):
    """The six solar sectors: slabs set down in the frame, finely ribbed on both faces. The ribs are
    painted as the panel, so they show only as a sheen of fine lines in grazing light."""
    hub_line = [half_plane(add((0, 0), unit(M.HEX[i]), M.HUB), add((0, 0), unit(M.HEX[(i + 1) % 6]), M.HUB), M.HEX[i]) for i in range(6)]
    ribs = bmesh.new()
    for i in range(6):
        a, b = M.HEX[i], M.HEX[(i + 1) % 6]
        poly = [(0.0, 0.0), a, b]
        mid = ((a[0] + b[0]) / 3, (a[1] + b[1]) / 3)
        for line in (half_plane((0, 0), a, mid), half_plane((0, 0), b, mid)):
            poly = clip(poly, line[0], line[1] + M.SPAR_W / 2 + 0.025 + GAP)
        poly = clip(poly, EDGES[i][0], EDGES[i][1] + M.RIM_W + GAP)
        poly = clip(poly, hub_line[i][0], hub_line[i][1] + GAP + 0.02)
        paint['solar'].append(plate(poly, -SECTOR_HALF, SECTOR_HALF, chamfer=0.008, ends=2))
        for sgn in (1, -1):
            paint['solar_rib'].append(bead(poly, sgn))
        lane = shrink(poly, BEAD_W / 2)                                      # the ribs end under the bead
        ys = [q[1] for q in lane]
        for sgn in (1, -1):
            y = min(ys) + PITCH / 2
            while y < max(ys) - 0.02:
                zs = []
                for k, q in enumerate(lane):
                    r = lane[(k + 1) % len(lane)]
                    if (q[1] - y) * (r[1] - y) < 0:
                        zs.append(q[0] + (r[0] - q[0]) * (y - q[1]) / (r[1] - q[1]))
                if len(zs) == 2 and max(zs) - min(zs) > 0.06:
                    z0, z1 = min(zs), max(zs)
                    foot, crown = sgn * (SECTOR_HALF - 0.001), sgn * (SECTOR_HALF + RIB_PROUD)
                    lo = [ribs.verts.new(P((z, y - RIB_W / 2), foot)) for z in (z0, z1)]
                    top = [ribs.verts.new(P((z, y), crown)) for z in (z0, z1)]
                    hi = [ribs.verts.new(P((z, y + RIB_W / 2), foot)) for z in (z0, z1)]
                    f0 = ribs.faces.new((lo[0], lo[1], top[1], top[0]))       # two sloped faces; the foot sits on the slab
                    f1 = ribs.faces.new((top[0], top[1], hi[1], hi[0]))       # and the ends run under the bead
                    for f in (f0, f1):
                        f.normal_update()
                        if f.normal.x * sgn < 0:
                            f.normal_flip()
                y += PITCH
    paint['solar_rib'].append(ribs)
    paint['seam'].append(slab(inset(M.RIM_W - 0.03), -0.02, 0.02))           # the web the gaps look down onto


def build(stand):
    paint = {k: [] for k in ('hull', 'plate', 'seam', 'metal', 'solar', 'solar_rib')}
    rim(paint)
    for i, corner in enumerate(M.HEX):
        spar(paint, corner)
        shoe(paint, corner)
        gusset(paint, i)
    sectors(paint)
    middle = {k: [] for k in paint}
    hub(middle)
    for near, pieces in [(False, paint), (True, middle)] if kit.FAR else [(False, {k: paint[k] + middle[k] for k in paint})]:
        for name in [k for k in paint if pieces[k]]:        # the hub's thin tiers show from afar, by their edges
            one = kit.join(*pieces[name])
            other = kit.mirror(kit.copy(one), 'x')
            stand.add('body', name, kit.join(one, other), near=near)
