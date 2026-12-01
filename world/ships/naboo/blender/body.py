# Naboo Royal Starship, the body part: the ship's one mirror-chrome skin. The lens-section body from
# the nose tip (z = M.NOSE) to where it closes between the wings (z = M.TAIL), the bridge dome on its
# spine and the wings sweeping out into the swan necks, as ONE closed solid in 'chrome'. The skin is
# the page's own height field (measures over() and under(), hull.js line for line) laid on a grid of
# rows in z and columns as fractions of width(z), bunched where the section bends (the dome's
# shoulders, the necks, the chine); upper and lower sheets meet in a rolled chine about 2 cm thick
# that runs all round the planform (aft of z 1.5; forward of z 3 it tightens to a 3 mm crease, the
# knife chine of the frames), so the trailing edges and the tail have thickness too. Columns keep
# their place within each stretch eased along z, so no column zigzags and the mirror shows no
# ripple of the mesh's own. The fore panel is a sheet 5 mm proud of the crown, its edge a wall in
# 'seam' with a 12 mm joint and 7 mm fasteners round it, so it reads as a real step. Two
# openings are left in it, each rim turned 6 cm inward: the ramp's opening in the belly (M.HOLE,
# M.HOLE_HALF) and the astromech trench in the starboard wing's upper skin (M.SLOT). Hairline joints
# in 'seam' (7 mm wide, 2.5 mm proud) and flush fasteners in 'fitting' are the only marks on it.
# Node 'ramp_closed' is the belly's skin over the ramp's opening, flush with the belly, with its own
# hairline round the outline.
#
# Frame: metres, +z the nose, +y up, the deck at y = 0, +x port. Pivots 0, 0, 0.
#
# For the page:
# - The whole crown and belly are the livery (the live mirror): no seam crosses the dome's forward
#   face (x within 1.6 of the middle, z 0.4 to 2.2), the flank ports (M.FLANK_PORTS), the belly lamps
#   (M.BELLY_LAMPS) or the nose leg's bay (hip at M.LEGS['gear_nose']['hip']).
# - Openings, open rims (the only open edges): the ramp's, z 1.0 to 6.6, |x| <= 0.96, facing -y,
#   its lip reaching 6 cm up into the hull; the trench's, x -4.39 to -3.25 (the outer edge follows
#   the chine 4 cm in where the wing is narrower aft of z -6.2), z -6.45 to -3.76, facing +y, its lip
#   reaching 6 cm down.
# - ramp_closed: the door, 3 mm inside the ramp's opening, 4 cm thick, its underside on under().
import math

import bmesh
from mathutils import Vector

import measures as M

ROLL = 0.012                                                # how far in from the chine the rolled edge starts, aft
CREASE = 0.003                                              # the same forward of z 3: a single creased edge
LIP = 0.06                                                  # how far the openings' rims turn inward
GAP = 0.003                                                 # the shut ramp door's clearance in its opening
UP_N = (10, 5, 3)                                           # crown columns a side: to the trench, across it, to the chine
LO_N = (4, 9)                                               # belly columns a side: to the ramp's edge, to the chine
SEAM_HALF = 0.0035                                          # a hairline joint's half width
SEAM_LIFT = 0.0025                                          # how proud it stands
RIVET_R = 0.005                                             # a flush fastener's radius
PANEL_HALF = 0.006                                          # the fore panel's outline: a 12 mm joint
PANEL_STEP = 0.005                                          # how far the fore panel stands proud of the skin
PANEL_RIVET = 0.007                                         # the fore panel's fastener radius
SMOOTH_Z = 0.45                                             # columns are eased along z over this many metres
PITCH = 0.1                                                 # fasteners apart


def rows():
    """The z of every row, nose to tail, with a row on each edge of both openings."""
    legs = [(M.NOSE, 13.3, 0.1), (13.3, 11.0, 0.3), (11.0, M.HOLE[1], 0.62), (M.HOLE[1], 3.0, 0.6),
            (3.0, M.HOLE[0], 0.25), (M.HOLE[0], M.SLOT['fore'], 0.25), (M.SLOT['fore'], M.SLOT['aft'], 0.28),
            (M.SLOT['aft'], M.TAIL + 0.04, 0.3)]
    zs = []
    for a, b, step in legs:
        n = max(1, round(abs(a - b) / step))
        zs += [a + (b - a) * k / n for k in range(n)]
    return zs[1:] + [M.TAIL + 0.04]                         # the nose tip is a pole, the tail closes on one


def spread(f, a, b, n):
    """n intervals over a..b, closer where the profile y = f(x) bends."""
    if b - a < 1e-6:
        return [a] * (n + 1)
    m = 48
    xs = [a + (b - a) * k / m for k in range(m + 1)]
    ys = [f(x) for x in xs]
    ang = [math.atan2(ys[k + 1] - ys[k], xs[k + 1] - xs[k]) for k in range(m)]
    turn = [0.0] + [abs(ang[k] - ang[k - 1]) for k in range(1, m)] + [0.0]
    span = b - a
    cum = [0.0]
    for k in range(m):
        ds = math.hypot(xs[k + 1] - xs[k], ys[k + 1] - ys[k])
        cum.append(cum[-1] + ds + 0.35 * span * (turn[k] + turn[k + 1]))
    out = []
    for i in range(n + 1):
        s = cum[-1] * i / n
        k = 0
        while k < m - 1 and cum[k + 1] < s:
            k += 1
        t = (s - cum[k]) / max(cum[k + 1] - cum[k], 1e-12)
        out.append(xs[k] + (xs[k + 1] - xs[k]) * min(1.0, max(0.0, t)))
    out[0], out[-1] = a, b
    return out


def roll_w(z):
    """How far in the rolled chine starts: a crisp crease forward of z 3, a rolled edge aft of z 1.5."""
    return CREASE + (ROLL - CREASE) * M.smooth((3.0 - z) / 1.5)


def columns(z):
    """The half crown's and half belly's column x (0 to the roll's start), and the width."""
    w = M.width(z)
    e = max(w - roll_w(z), 0.75 * w)
    k1 = min(-M.SLOT['inner'], 0.76 * e)
    k2 = min(-M.SLOT['outer'], max(k1 + 0.5 * (e - k1), e - 0.04))
    fu = lambda x: M.over(x, z)
    up = spread(fu, 0, k1, UP_N[0]) + spread(fu, k1, k2, UP_N[1])[1:] + spread(fu, k2, e, UP_N[2])[1:]
    fl = lambda x: (M.under(x, z) + M.under(-x, z)) / 2
    c = min(M.HOLE_HALF, 0.55 * e)
    lo = spread(fl, 0, c, LO_N[0]) + spread(fl, c, e, LO_N[1])[1:]
    return up, lo, w, e


def roll(z, s, w, e):
    """Three points round the rolled chine on side s (1 port, -1 starboard), crown to belly."""
    pu = Vector((s * e, M.over(s * e, z), z))
    pl = Vector((s * e, M.under(s * e, z), z))
    apex = Vector((s * w, (M.over(s * w, z) + M.under(s * w, z)) / 2, z))
    ctrl = 2 * apex - (pu + pl) / 2
    pts = [(1 - t) ** 2 * pu + 2 * t * (1 - t) * ctrl + t * t * pl for t in (0.25, 0.5, 0.75)]
    return pts if s < 0 else pts[::-1]


def ring(z, cols):
    up, lo, w, e = cols
    pts = [Vector((x, M.over(x, z), z)) for x in reversed(up[1:])]
    pts.append(Vector((0.0, M.over(0.0, z), z)))
    pts += [Vector((-x, M.over(-x, z), z)) for x in up[1:]]
    pts += roll(z, -1, w, e)
    pts += [Vector((-x, M.under(-x, z), z)) for x in reversed(lo[1:])]
    pts.append(Vector((0.0, M.under(0.0, z), z)))
    pts += [Vector((x, M.under(x, z), z)) for x in lo[1:]]
    pts += roll(z, 1, w, e)
    return pts


NU = sum(UP_N)                                              # crown columns a side
NL = sum(LO_N)
CU = NU                                                     # ring index of the crown's middle
CL = 2 * NU + 3 + NL                                        # ring index of the belly's middle
HOLE_J = (CL - LO_N[0], CL + LO_N[0])                       # belly quads across the ramp's opening
SLOT_J = (CU + UP_N[0], CU + UP_N[0] + UP_N[1])             # crown quads across the trench (starboard)


def eased(zs):
    """Every row's columns, each column's place within its stretch eased along z, so no column
    zigzags from row to row (a mirror shows a zigzag as ripples). The stretch ends stay exact,
    so the openings' edges keep their lines."""
    raw = [columns(z) for z in zs]
    cuts_up = (0, UP_N[0], UP_N[0] + UP_N[1], NU)
    cuts_lo = (0, LO_N[0], NL)

    def fractions(xs, cuts):
        out = []
        for a, b in zip(cuts, cuts[1:]):
            x0, x1 = xs[a], xs[b]
            out.append([(xs[k] - x0) / (x1 - x0) if x1 - x0 > 1e-9 else k / max(b - a, 1) for k in range(a, b + 1)])
        return out

    fu = [fractions(c[0], cuts_up) for c in raw]
    fl = [fractions(c[1], cuts_lo) for c in raw]

    def ease(fr, r):
        z = zs[r]
        wts = [(q, math.exp(-((zs[q] - z) / SMOOTH_Z) ** 2)) for q in range(len(zs)) if abs(zs[q] - z) < 2.5 * SMOOTH_Z]
        tot = sum(w for _, w in wts)
        return [[sum(fr[q][s][k] * w for q, w in wts) / tot for k in range(len(fr[r][s]))] for s in range(len(fr[r]))]

    def rebuild(xs, cuts, fr):
        out = list(xs)
        for s, (a, b) in enumerate(zip(cuts, cuts[1:])):
            x0, x1 = xs[a], xs[b]
            for k in range(a + 1, b):
                out[k] = x0 + (x1 - x0) * fr[s][k - a]
        return out

    done = []
    for r, (up, lo, w, e) in enumerate(raw):
        done.append((rebuild(up, cuts_up, ease(fu, r)), rebuild(lo, cuts_lo, ease(fl, r)), w, e))
    return done


def skin():
    zs = rows()
    bm = bmesh.new()
    rings = [[bm.verts.new(p) for p in ring(z, c)] for z, c in zip(zs, eased(zs))]
    n = len(rings[0])
    nose = bm.verts.new((0.0, M.over(0.0, M.NOSE), M.NOSE))
    tail = bm.verts.new((0.0, (M.over(0.0, M.TAIL) + M.under(0.0, M.TAIL)) / 2, M.TAIL))
    for j in range(n):
        bm.faces.new((nose, rings[0][(j + 1) % n], rings[0][j]))
        bm.faces.new((tail, rings[-1][j], rings[-1][(j + 1) % n]))
    eps = 1e-6
    for r in range(len(zs) - 1):
        za, zb = zs[r], zs[r + 1]
        in_hole = M.HOLE[0] - eps <= zb and za <= M.HOLE[1] + eps
        in_slot = M.SLOT['aft'] - eps <= zb and za <= M.SLOT['fore'] + eps
        for j in range(n):
            if in_hole and HOLE_J[0] <= j < HOLE_J[1]:
                continue
            if in_slot and SLOT_J[0] <= j < SLOT_J[1]:
                continue
            k = (j + 1) % n
            bm.faces.new((rings[r][j], rings[r][k], rings[r + 1][k], rings[r + 1][j]))
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum(f.normal.y * f.calc_area() for f in bm.faces if f.calc_center_median().y > 3.0) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    rim = [e for e in bm.edges if len(e.link_faces) == 1]
    made = bmesh.ops.extrude_edge_only(bm, edges=rim)
    for v in [g for g in made['geom'] if isinstance(g, bmesh.types.BMVert)]:
        crown = v.co.x < -3.0 and v.co.z < -3.0
        _, nrm = M.skin(1 if crown else -1)(v.co.x, v.co.z)
        v.co -= Vector(nrm) * LIP
    bm.normal_update()
    under_slot(bm)
    return bm, zs


def under_slot(bm):
    """The trench's bed stands below the thin wing's lower skin (fittings closes it with a pan), so the
    belly under the trench is cut away: its back would show inside the trench. Cut on the trench's
    long edges first, then the belly faces inside are removed; the open edge hides in the pan."""
    S = M.SLOT
    pick = lambda f: (S['aft'] - 1e-4 <= f.calc_center_median().z <= S['fore'] + 1e-4
                      and f.normal.y < -0.3 and f.calc_center_median().x < -3.0)
    for x in (S['inner'], S['outer'] + 0.06):
        faces = [f for f in bm.faces if pick(f)]
        geom = list({e for f in faces for e in f.edges}) + list({v for f in faces for v in f.verts}) + faces
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(x, 0, 0), plane_no=(1, 0, 0))
    bm.normal_update()
    gone = [f for f in bm.faces if pick(f) and S['outer'] + 0.06 - 1e-4 <= f.calc_center_median().x <= S['inner'] + 1e-4]
    bmesh.ops.delete(bm, geom=gone, context='FACES')
    bm.normal_update()


def door(zs):
    """The shut ramp: the belly's skin over the opening, 3 mm inside it, 4 cm thick."""
    bm = bmesh.new()
    xs = [-M.HOLE_HALF + GAP + (2 * (M.HOLE_HALF - GAP)) * k / 6 for k in range(7)]
    zr = [z for z in zs if M.HOLE[0] < z < M.HOLE[1]]
    zr = [M.HOLE[1] - GAP] + zr + [M.HOLE[0] + GAP]
    bot = [[bm.verts.new((x, M.under(x, z), z)) for x in xs] for z in zr]
    top = [[bm.verts.new((x, M.under(x, z) + 0.04, z)) for x in xs] for z in zr]
    for r in range(len(zr) - 1):
        for c in range(len(xs) - 1):
            bm.faces.new((bot[r][c], bot[r + 1][c], bot[r + 1][c + 1], bot[r][c + 1]))
            bm.faces.new((top[r][c], top[r][c + 1], top[r + 1][c + 1], top[r + 1][c]))
    edge = [(r, 0) for r in range(len(zr))] + [(len(zr) - 1, c) for c in range(1, len(xs))]
    edge += [(r, len(xs) - 1) for r in range(len(zr) - 2, -1, -1)] + [(0, c) for c in range(len(xs) - 2, 0, -1)]
    for (r0, c0), (r1, c1) in zip(edge, edge[1:] + edge[:1]):
        bm.faces.new((bot[r0][c0], top[r0][c0], top[r1][c1], bot[r1][c1]))
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def dense(pts, step, closed=False):
    """The polyline through (x, z) points, cut every step metres or less."""
    pts = list(pts) + ([pts[0]] if closed else [])
    out = []
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
        n = max(1, math.ceil(math.hypot(x1 - x0, z1 - z0) / step))
        out += [(x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n) for k in range(n)]
    return out + [pts[-1]]


def _frame(face, x, z, dx, dz):
    surf = M.skin(face)
    p, n = surf(x, z, SEAM_LIFT)
    l = math.hypot(dx, dz) or 1.0
    e = 1e-3
    a, _ = surf(x + dx / l * e, z + dz / l * e)
    b, _ = surf(x - dx / l * e, z - dz / l * e)
    t = (Vector(a) - Vector(b)).normalized()
    return Vector(p), Vector(n), t


def ribbon(face, pts, half=SEAM_HALF):
    """A hairline joint lying SEAM_LIFT over the skin along (x, z) points: its top only, facing out."""
    bm = bmesh.new()
    pairs, norms = [], []
    for i, (x, z) in enumerate(pts):
        x0, z0 = pts[max(0, i - 1)]
        x1, z1 = pts[min(len(pts) - 1, i + 1)]
        p, n, t = _frame(face, x, z, x1 - x0, z1 - z0)
        side = n.cross(t).normalized() * half
        pairs.append((bm.verts.new(p - side), bm.verts.new(p + side)))
        norms.append(n)
    for i in range(len(pairs) - 1):
        (a, b), (c, d) = pairs[i], pairs[i + 1]
        f = bm.faces.new((a, b, d, c))
        f.normal_update()
        if f.normal.dot(norms[i]) < 0:
            f.normal_flip()
    return bm


def rivets(face, pts, sides, off, radius=RIVET_R, lift=lambda x, z: SEAM_LIFT * 0.8):
    """Flush fasteners PITCH apart along (x, z) points (already cut at PITCH), off metres to each side in sides."""
    bm = bmesh.new()
    surf = M.skin(face)
    for i, (x, z) in enumerate(pts):
        x0, z0 = pts[max(0, i - 1)]
        x1, z1 = pts[min(len(pts) - 1, i + 1)]
        _, n, t = _frame(face, x, z, x1 - x0, z1 - z0)
        side = n.cross(t).normalized()
        for s in sides:
            q = Vector((x, 0, z)) + side * (s * off)
            p, nn = surf(q.x, q.z, lift(q.x, q.z))
            nn = Vector(nn)
            u = t
            v = nn.cross(u).normalized()
            ring = [Vector(p) + u * math.cos(k * math.tau / 6) * radius + v * math.sin(k * math.tau / 6) * radius for k in range(6)]
            f = bm.faces.new([bm.verts.new(c) for c in ring])
            f.normal_update()
            if f.normal.dot(nn) < 0:
                f.normal_flip()
    return bm


def panel_half(z):
    """The fore panel's half width at z (its outline is mirrored in x)."""
    pts = sorted((pz, px) for px, pz in M.FORE_PANEL if px > 0)
    if z <= pts[0][0]:
        return pts[0][1]
    for (z0, x0), (z1, x1) in zip(pts, pts[1:]):
        if z <= z1:
            return x0 + (x1 - x0) * (z - z0) / (z1 - z0)
    return pts[-1][1]


def inside_panel(x, z):
    zs = [pz for _, pz in M.FORE_PANEL]
    return min(zs) < z < max(zs) and abs(x) < panel_half(z)


def fore_panel():
    """The long shallow panel on the forward upper face: a sheet PANEL_STEP proud of the skin, its
    edge a wall that sinks 2 mm into the skin, so it reads as a real step from far off."""
    surf = M.skin(1)
    zs = sorted({pz for _, pz in M.FORE_PANEL})
    rz = [zs[0]]
    for a, b in zip(zs, zs[1:]):
        n = max(1, math.ceil((b - a) / 0.25))
        rz += [a + (b - a) * k / n for k in range(1, n + 1)]
    cols = 10
    top, bot = bmesh.new(), bmesh.new()
    grid = []
    for z in rz:
        h = panel_half(z)
        grid.append([top.verts.new(surf(-h + 2 * h * c / cols, z, PANEL_STEP)[0]) for c in range(cols + 1)])
    for r in range(len(rz) - 1):
        for c in range(cols):
            top.faces.new((grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]))
    top.normal_update()
    if sum(f.normal.y for f in top.faces) < 0:
        bmesh.ops.reverse_faces(top, faces=top.faces)
    rim = [(r, 0) for r in range(len(rz))] + [(len(rz) - 1, c) for c in range(1, cols + 1)]
    rim += [(r, cols) for r in range(len(rz) - 2, -1, -1)] + [(0, c) for c in range(cols - 1, 0, -1)]
    up = [bot.verts.new(grid[r][c].co) for r, c in rim]
    down = []
    for r, c in rim:
        z = rz[r]
        h = panel_half(z)
        down.append(bot.verts.new(surf(-h + 2 * h * c / cols, z, -0.002)[0]))
    m = len(rim)
    for i in range(m):
        j = (i + 1) % m
        bot.faces.new((up[i], up[j], down[j], down[i]))
    bot.normal_update()
    centre = Vector((0.0, M.over(0.0, 9.7), 9.7))
    for f in bot.faces:
        if f.normal.dot(f.calc_center_median() - centre) < 0:
            f.normal_flip()
    return top, bot


def across(z, face, x0, x1, step=0.08):
    """A joint straight across the skin at z from x0 to x1."""
    return dense([(x0, z), (x1, z)], step)


def joints():
    """Every hairline joint on the body, and the fasteners round the fore panel and the ramp."""
    seams, heads = [], []
    reach = lambda z: min(M.width(z) - ROLL - 0.01, 3.8)
    fore = dense(M.FORE_PANEL, 0.1, closed=True)
    seams.append(ribbon(1, fore, PANEL_HALF))
    on_panel = lambda x, z: PANEL_STEP + 0.0015 if inside_panel(x, z) else SEAM_LIFT * 0.8
    heads.append(rivets(1, dense(M.FORE_PANEL, PITCH, closed=True), (1, -1), PANEL_HALF + 0.022, PANEL_RIVET, on_panel))
    seams.append(ribbon(1, dense([(0.0, M.FORE_PANEL[0][1]), (0.0, M.NOSE - 0.12)], 0.12)))
    z = 3.3
    seams.append(ribbon(1, across(z, 1, -reach(z), reach(z))))
    for s in (1, -1):
        seams.append(ribbon(-1, across(z, -1, s * (M.HOLE_HALF + 0.0), s * reach(z))))
    z = -4.2
    seams.append(ribbon(1, across(z, 1, M.SLOT['inner'], reach(z))))
    seams.append(ribbon(-1, across(z, -1, -reach(z), reach(z))))
    for s in (1, -1):
        root = dense([(s * 2.6, 1.0), (s * 2.9, -6.9)], 0.15)
        seams.append(ribbon(1, root))
        seams.append(ribbon(-1, root))
        seams.append(ribbon(-1, dense([(s * x, z) for x, z in M.BELLY_SEAM], 0.1)))
    for z in (9.7, 7.2):
        seams.append(ribbon(-1, across(z, -1, -reach(z), reach(z))))
    seams.append(ribbon(-1, across(-6.0, -1, -2.87, 2.87)))
    h, f0, f1 = M.HOLE_HALF, M.HOLE[0], M.HOLE[1]
    outline = [(-h, f0), (-h, f1), (h, f1), (h, f0)]
    heads.append(rivets(-1, dense(outline, PITCH, closed=True), (1,), 0.035))
    return seams, heads, outline


def build(stand):
    bm, zs = skin()
    stand.add('body', 'chrome', bm, smooth=70)
    seams, heads, outline = joints()
    top, wall = fore_panel()
    stand.add('body', 'chrome', top, smooth=70)
    stand.add('body', 'seam', wall, smooth=30)
    for s in seams:
        stand.add('body', 'seam', s, smooth=70)
    for h in heads:
        stand.add('body', 'fitting', h, smooth=70)
    stand.add('ramp_closed', 'chrome', door(zs), smooth=70)
    stand.add('ramp_closed', 'seam', ribbon(-1, dense(outline, 0.25, closed=True)), smooth=70)
