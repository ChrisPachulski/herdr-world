# Duck Dodgers' cruiser: the body (node 'body'), the fuselage part of the Blender hull.
#
# Builds: the smooth silver-grey skin lofted through M.STATIONS (48 sides) with hairline seams,
# a few toned panels and flush rivets low on the flanks; the teal livery fields as thin panels
# standing a few millimetres proud of the skin with a hairline teal_seam chamfer (the top field,
# the pointed silver band, the lamp, middle, bow and aft belly panels, the deep teal stern cap);
# the bolted teal collar and the cone cap at the bow; the flank slot each side as a framed tray
# with its jointed pipe; lamps, portholes and the navigation lights; the aft housing with its
# lit windscreen and windows; the forward ridge, the roof lenses and the red beacon.
#
# Frame: the contract's (metres, +z the nose, +y up, +x port, the deck at y 0); measures.py's
# t (share of the length from the tail) and bearing (0 the crown, pi / 2 the port flank).
#
# For the page:
# - no face is left free for a drawn livery: every field is modelled; the page paints by these
#   paints (measures.PAINTS) and keeps its own glows over the lit pieces;
# - points: M.BEACON (+ 0.09 up: the red ball's middle), the lamps at M.LAMPS / M.PIN_LAMPS /
#   M.KEEL_LAMP / M.PORTS / M.NAV on the skin (M.skin(t, bearing, 0.0)), the housing's windows
#   at M.HOUSING['windows'] on its sides, the windscreen across its front (shares 0.77 to 0.99).
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
SEG, RING = 48, 1.0                                         # the skin's sides and ring spacing
SURF = shipkit.on_fuselage(M.STATIONS)
GRID_U = [TAU * j / SEG for j in range(-SEG, 2 * SEG)]      # the skin's own bearings, a turn either way
ROW = 0.9                                                   # metres between a field's rows
LIFT = 0.005                                                # a livery field over the skin
RING_T = sorted(M.t_at(z) for z in shipkit.fuselage_lines(M.STATIONS, SEG, RING)[1])   # the skin's own rings, as t
EDGE = 0.006                                                # its chamfer, out along the skin


# The teal top with its forward end closed to a point on the crown just aft of the collar (46,
# before/07-high): M.TEAL_TOP's first curve, its tip moved from t 0.91 forward to 0.948.
TEAL_TOP = M._bezier([(0.948, 0.0), (0.90, 0.80), (0.81, 1.21), (0.67, 1.21)]) + list(M.TEAL_TOP[13:])


def S(u, t, off=0.0):
    return SURF(u, M.at_t(t), off)


def body_ref(c):
    return Vector((0.0, M.axis_at(M.t_at(c.z)), c.z))


def newell(cos):
    n = Vector()
    for a, b in zip(cos, cos[1:] + cos[:1]):
        n.x += (a.y - b.y) * (a.z + b.z)
        n.y += (a.z - b.z) * (a.x + b.x)
        n.z += (a.x - b.x) * (a.y + b.y)
    return n


def face(bm, vs, ref):
    """A face out of vs, wound to look away from ref(centre)."""
    out = []
    for v in vs:
        if v not in out:
            out.append(v)
    if len(out) < 3:
        return
    cos = [v.co for v in out]
    c = sum(cos, Vector()) / len(cos)
    if newell(cos).dot(c - ref(c)) < 0:
        out.reverse()
    try:
        bm.faces.new(out)
    except ValueError:
        pass


def mirror_x(bm):
    m = bm.copy()
    for v in m.verts:
        v.co.x = -v.co.x
    bmesh.ops.reverse_faces(m, faces=m.faces[:])
    return m


def span(poly, t):
    """The bearings where the row t crosses the outline poly: (low, high) or None."""
    hits = []
    for (t0, b0), (t1, b1) in zip(poly, poly[1:] + poly[:1]):
        if (t0 - t) * (t1 - t) <= 0 and abs(t1 - t0) > 1e-9:
            hits.append(b0 + (b1 - b0) * (t - t0) / (t1 - t0))
    return (min(hits), max(hits)) if len(hits) >= 2 else None


def columns(lo, hi):
    step = TAU / SEG
    inner = [g for g in GRID_U if lo + 0.2 * step < g < hi - 0.2 * step]
    return [lo] + inner + [hi]


def rows_of(poly, row=ROW):
    """The field's rows: its ends, the skin's own rings between them (so no face of the field
    spans a ring of the skin and dips under it) and a pair either side of every step."""
    ts = [p[0] for p in poly]
    lo, hi = min(ts), max(ts)
    out = [lo + 1e-4] + [t for t in RING_T if lo + 2e-4 < t < hi - 2e-4] + [hi - 1e-4]
    for (t0, _), (t1, _) in zip(poly, poly[1:] + poly[:1]):       # a step: rows either side keep it crisp
        if abs(t1 - t0) < 1e-7 and lo + 1e-3 < t0 < hi - 1e-3:
            out += [t0 - 6e-4, t0 + 6e-4]
    return sorted(set(round(t, 6) for t in out))


def field(poly, mode='side', lift=LIFT, row=ROW, rows=None):
    """A livery field over the outline poly ((t, bearing) on the port side): its top sheet
    following the skin's own bearings, lift proud, and its chamfered skirt sunk into the skin.
    mode 'crown' joins it with its mirror over the crown, 'keel' under the keel, 'side' keeps it
    to port. Gives (top, skirt): open sheets whose open sides are sunk inside the skin."""
    top, skirt = bmesh.new(), bmesh.new()
    grid = []
    for t in (rows or rows_of(poly, row)):
        s = span(poly, t)
        if not s:
            continue
        lo, hi = s
        if mode == 'crown':
            lo, hi = -hi, hi
        elif mode == 'keel':
            lo, hi = lo, TAU - lo
        if hi - lo < 1e-4:
            continue
        grid.append((t, [(u, top.verts.new(S(u, t, lift))) for u in columns(lo, hi)]))
    for (ta, a), (tb, b) in zip(grid, grid[1:]):
        i = j = 0
        while i < len(a) - 1 or j < len(b) - 1:
            if j == len(b) - 1 or (i < len(a) - 1 and a[i + 1][0] <= b[j + 1][0]):
                face(top, [a[i][1], a[i + 1][1], b[j][1]], body_ref)
                i += 1
            else:
                face(top, [a[i][1], b[j + 1][1], b[j][1]], body_ref)
                j += 1
    loop = [(u, grid[0][0]) for u, _ in grid[0][1]]
    loop += [(r[-1][0], t) for t, r in grid[1:]]
    loop += [(u, grid[-1][0]) for u, _ in reversed(grid[-1][1][:-1])]
    loop += [(r[0][0], t) for t, r in reversed(grid[1:-1])]
    clean = []
    for p in loop:
        if not clean or abs(p[0] - clean[-1][0]) + abs(p[1] - clean[-1][1]) > 1e-7:
            clean.append(p)
    if len(clean) > 1 and abs(clean[0][0] - clean[-1][0]) + abs(clean[0][1] - clean[-1][1]) < 1e-7:
        clean.pop()
    loop = clean
    xy = [(u * M.radius_at(t), t * M.LENGTH) for u, t in loop]
    area = sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(xy, xy[1:] + xy[:1]))
    sign = 1.0 if area > 0 else -1.0
    upper, lower, inner = [], [], []
    for k, (u, t) in enumerate(loop):
        (x0, y0), (x1, y1) = xy[k - 1], xy[(k + 1) % len(xy)]
        dx, dy = x1 - x0, y1 - y0
        ln = math.hypot(dx, dy) or 1.0
        nx, ny = sign * dy / ln, -sign * dx / ln                  # outward in (across, along)
        r = max(M.radius_at(t), 0.2)
        upper.append(skirt.verts.new(S(u, t, lift)))
        lower.append(skirt.verts.new(S(u + nx * EDGE / r, t + ny * EDGE / M.LENGTH, -0.008)))
        inner.append(S(u - nx * 0.03 / r, t - ny * 0.03 / M.LENGTH, lift - 0.03))
    for k in range(len(loop)):                                    # wound away from a point inside the field, under it
        k2 = (k + 1) % len(loop)
        p = (inner[k] + inner[k2]) / 2
        face(skirt, [upper[k], upper[k2], lower[k2], lower[k]], lambda c, p=p: p)
    return top, skirt


def lay(stand, poly, mode, paint, edge='teal_seam', lift=LIFT, row=ROW):
    top, skirt = field(poly, mode, lift, row)
    if mode == 'side':
        add2(stand, paint, top)
        add2(stand, edge, skirt)
    else:
        stand.add('body', paint, top)
        stand.add('body', edge, skirt)


def add2(stand, paint, bm):
    """bm and its mirror to starboard (stand.add frees a bmesh, so mirror first)."""
    m = mirror_x(bm)
    stand.add('body', paint, bm)
    stand.add('body', paint, m)


def rect(t0, t1, b0, b1):
    return [(t0, b0), (t1, b0), (t1, b1), (t0, b1)]


###############
# Small round fittings, in place() 's local frame (z out of the skin)
###############

def lens(r, h, segments=16, squash=(1.0, 1.0)):
    """A domed lens: a short wall sunk into what it sits on and a dome h high; open underneath."""
    bm = kit.lathe([(r, -0.006), (0.0, h)], segments)               # one smooth-shaded dome row
    shipkit.aim(bm, '+z')
    return kit.scale(bm, squash[0], squash[1], 1.0)


def bezel(r, segments=24, squash=(1.0, 1.0)):
    """A slim ring round a lens (45: flush discs, no fat rim): a lip r * 1.08 across standing 5 mm,
    its foot sunk into what it sits on and its inner edge meeting the lens."""
    bm = kit.lathe([(r * 1.08, -0.012), (r * 1.08, 0.005), (r * 0.96, 0.005)], segments)
    shipkit.aim(bm, '+z')
    return kit.scale(bm, squash[0], squash[1], 1.0)


def on_skin(bm, t, b, lift=0.0):
    p = S(b, t, lift)
    return shipkit.place(bm, p, M.normal(b), up=(0, 0, 1))


def both(stand, paint, make, t, b, lift=0.0):
    add2(stand, paint, on_skin(make(), t, b, lift))


###############
# The parts
###############

def skin(stand):
    stand.add('body', 'hull', shipkit.fuselage(M.STATIONS, segments=SEG, ring=RING))
    wells = [(M.WELL[0], M.WELL[2], 0.6)] + [(M.leg(i)['top'][0], M.leg(i)['top'][2], 0.45) for i in range(3)]

    def rivet(p):
        if not (p.y < 1.6 or p.z > 12.4):
            return False
        return all(abs(p.x - x) > d or abs(p.z - z) > d for x, z, d in wells)
    z0, z1 = M.at_t(0.04), M.at_t(M.BOW_T) - 0.05
    stand.add('body', {'seams': 'seam', 'tones': 'plate2', 'rivets': 'pipe'},
              shipkit.seamed(SURF, 1.0, TAU - 1.0, z0, z1, grid=shipkit.fuselage_lines(M.STATIONS, SEG, RING),
                             panel_size=(2.2, 1.6), seed=11, tones=0.0, rivets=rivet, pitch=1.0))


def livery(stand):
    lay(stand, TEAL_TOP, 'crown', 'teal')
    lay(stand, M.SILVER_BAND, 'side', 'hull', lift=LIFT + 0.003, row=0.8)
    lay(stand, M.LAMP_PANEL, 'keel', 'teal_flank')
    lay(stand, M.MID_PANEL, 'keel', 'teal')
    lay(stand, M.BOW_PANEL, 'keel', 'teal')
    lay(stand, M.AFT_PANEL, 'keel', 'belly', edge='seam')
    sq = M.SQUARE
    h = sq['size'] / 2 / M.radius_at(sq['t'])
    w = sq['size'] * sq['long'] / 2 / M.LENGTH
    lay(stand, rect(sq['t'] - w, sq['t'] + w, sq['bearing'] - h, sq['bearing'] + h), 'side', 'hull', edge='seam', lift=0.003)
    stern(stand)


def stern(stand):
    """The deep teal cap over the tail's end, all round, plain (02, 45), on the skin's own columns
    and rings so no facet of it cuts one of the skin's; its fore edge a chamfered teal_seam lip."""
    ts = [M.STERN_CAP_T] + [t for t in reversed(RING_T) if t < M.STERN_CAP_T - 2e-4]
    cap, edge = bmesh.new(), bmesh.new()
    rings = [[cap.verts.new(S(TAU * j / SEG, t, LIFT)) for j in range(SEG)] for t in ts]
    tip = cap.verts.new(Vector((0.0, M.axis_at(ts[-1]), M.at_t(ts[-1]) - 0.004)))
    for a, b in zip(rings, rings[1:]):
        for j in range(SEG):
            k = (j + 1) % SEG
            face(cap, [a[j], a[k], b[k], b[j]], body_ref)
    for j in range(SEG):
        face(cap, [rings[-1][j], rings[-1][(j + 1) % SEG], tip], lambda c: Vector((0.0, M.axis_at(ts[-1]), c.z + 1.0)))
    stand.add('body', 'teal_deep', cap)
    t = M.STERN_CAP_T
    up = [edge.verts.new(S(TAU * j / SEG, t, LIFT)) for j in range(SEG)]
    dn = [edge.verts.new(S(TAU * j / SEG, t + EDGE / M.LENGTH, -0.008)) for j in range(SEG)]
    ref = lambda c: Vector((0.0, M.axis_at(M.t_at(c.z)), c.z - 1.0))   # the cap's lip faces the nose
    for j in range(SEG):
        k = (j + 1) % SEG
        face(edge, [up[j], up[k], dn[k], dn[j]], ref)
    stand.add('body', 'teal_seam', edge)


def bow(stand):
    b, br = M.COLLAR[1][0], M.radius_at(M.BOW_T)
    prof = [(br - 0.25, M.COLLAR[0][0]), (M.COLLAR[0][1], M.COLLAR[0][0]), (M.COLLAR[1][1], M.COLLAR[1][0]),
            (br + 0.026, b + 0.085), (M.COLLAR[2][1], M.COLLAR[2][0]), (M.COLLAR[3][1], M.COLLAR[3][0]),
            (br - 0.25, M.COLLAR[3][0])]
    collar = kit.lathe(prof, 48, closed=True)
    bmesh.ops.recalc_face_normals(collar, faces=collar.faces)
    stand.add('body', 'collar', kit.move(shipkit.aim(collar, '+z'), 0, M.BOW_Y, 0))
    pts = [(0.0, M.CONE[0][0])] + [(r, z) for z, r in M.CONE]
    fine = [pts[0], pts[1]]
    for (r0, z0), (r1, z1) in zip(pts[1:], pts[2:]):                # more rings where the cone curves
        for k in range(1, 2):
            s = k / 1
            fine.append((r0 + (r1 - r0) * s, z0 + (z1 - z0) * s))
    cone = kit.lathe(fine, 48)
    bmesh.ops.recalc_face_normals(cone, faces=cone.faces)
    stand.add('body', 'cone', kit.move(shipkit.aim(cone, '+z'), 0, M.BOW_Y, 0))
    zs, rs = M.CONE[1][0] + 0.12, None                              # the cone's fine ring seam
    z0, r0 = M.CONE[1]
    z1, r1 = M.CONE[2]
    rs = r0 + (r1 - r0) * (zs - z0) / (z1 - z0)
    ring = kit.lathe([(rs - 0.01, zs - 0.006), (rs + 0.003, zs), (rs - 0.01, zs + 0.006)], 48)
    stand.add('body', 'teal_seam', kit.move(shipkit.aim(ring, '+z'), 0, M.BOW_Y, 0))
    heads = []
    for k in range(M.COLLAR_BOLTS):
        a = TAU * (k + 0.5) / M.COLLAR_BOLTS
        n = Vector((math.sin(a), math.cos(a), 0.0))
        head = shipkit.aim(kit.lathe([(0.026, -0.01), (0.026, 0.012), (0.0, 0.019)], 6), '+z')
        heads.append(shipkit.place(head, Vector((0, M.BOW_Y, b + 0.085)) + n * (br + 0.024), n, up=(0, 0, 1)))
    for k in range(4):
        a = TAU * (k + 0.125) / 4
        n = Vector((math.sin(a), math.cos(a), 0.0))
        zf = M.CONE[1][0] + 0.06
        head = shipkit.aim(kit.lathe([(0.016, -0.01), (0.0, 0.01)], 6), '+z')
        heads.append(shipkit.place(head, Vector((0, M.BOW_Y, zf)) + n * (M.CONE[1][1] - 0.005), n, up=(0, 0, 1)))
    stand.add('body', 'pipe', kit.join(*heads))


def slot(stand):
    s = M.SLOT
    t0, t1 = s['t']
    r = M.radius_at((t0 + t1) / 2)
    h = s['high'] / 2 / r
    lip = 0.05 / r
    b = s['bearing']
    lay(stand, rect(t0, t1, b - h, b + h), 'side', 'slot', edge='plate2', lift=0.012, row=1.2)   # the tray, its chamfered lip a frame
    p = M.SLOT_PIPE
    ts = [t0 + 0.012 + (t1 - t0 - 0.03) * k / 4 for k in range(5)]
    pts = [S(b, t, p['lift']) for t in ts]
    pipe = kit.tube(pts, p['r'], segments=24, steps=1)
    ahead = (pts[-1] - pts[-2]).normalized()
    cap = kit.lathe([(p['r'], -0.01), (p['r'] * 0.86, 0.058), (0.0, 0.082)], 24)
    pipe = kit.join(pipe, kit.move(shipkit.along(cap, ahead), *pts[-1]))
    bands, sleeves, feet = [], [], []

    def band(t, w, out):
        c = S(b, t, p['lift'])
        d = (S(b, t + 0.002, p['lift']) - S(b, t - 0.002, p['lift'])).normalized()
        ring = kit.lathe([(p['r'] - 0.01, -w / 2), (p['r'] + 0.016, 0.0), (p['r'] - 0.01, w / 2)], 12)
        return kit.move(shipkit.along(ring, d), *c)
    for k in (1, 2, 3):                                             # the joints
        bands.append(band(ts[k], 0.06, bands))
    bands.append(band(ts[-1] - 0.004, 0.05, bands))                 # the muzzle's flange
    for f in p['bands']:
        t = t0 + (t1 - t0) * f
        sleeves.append(band(t, 0.16, sleeves))
        n = Vector(M.normal(b))
        feet.append(shipkit.place(kit.box(0.26, 0.11, 0.10, at=(0, 0, 0.02), bevel=0.0), S(b, t, 0.0), n, up=(0, 0, 1)))
    for paint, bm in (('pipe', pipe), ('pipe', kit.join(*bands)), ('sleeve', kit.join(*sleeves)), ('plate2', kit.join(*feet))):
        add2(stand, paint, bm)


def lamps(stand):
    for t in M.LAMPS['t']:
        r = M.LAMPS['r']
        both(stand, 'teal_flank', lambda: bezel(r), t, M.LAMPS['bearing'], LIFT)
        both(stand, 'lit_cream', lambda: lens(r * 0.97, 0.02, segments=24), t, M.LAMPS['bearing'], LIFT)
    for t in M.PIN_LAMPS['t']:
        both(stand, 'lit_cream', lambda: lens(M.PIN_LAMPS['r'], 0.03, segments=16), t, M.PIN_LAMPS['bearing'], LIFT)
    both(stand, 'lit_cream', lambda: lens(M.KEEL_LAMP['r'], 0.03, segments=16), M.KEEL_LAMP['t'], M.KEEL_LAMP['bearing'], LIFT)
    for row, b in zip(M.PORTS['t'], M.PORTS['bearing']):
        for t in row:
            both(stand, 'seam', lambda: kit.lathe([(M.PORTS['r'] * 1.12, -0.01), (M.PORTS['r'] * 1.04, 0.004)], 12), t, b)
            both(stand, 'lit_cream', lambda: lens(M.PORTS['r'], 0.02, segments=12), t, b)
    nav = on_skin(lens(M.NAV['r'], 0.04), M.NAV['t'], M.NAV['bearing'])
    green = mirror_x(nav)
    stand.add('body', 'lit_red', nav)
    stand.add('body', 'lit_green', green)
    o = M.NOSE_OVAL
    both(stand, 'teal_deep', lambda: lens(1.0, 0.012, segments=16, squash=(o['half'][1], o['half'][0])), o['t'], o['bearing'])
    bo = M.BAND_OVALS
    for t in bo['t']:
        both(stand, 'glass', lambda: lens(1.0, 0.012, segments=16, squash=(bo['half'][1], bo['half'][0])), t, bo['bearing'], LIFT + 0.003)
    for t in M.DOTS['t']:
        both(stand, 'pipe', lambda: lens(M.DOTS['r'], 0.015, segments=8), t, M.DOTS['bearing'])


def housing(stand):
    hs = M.HOUSING
    z0, z1 = hs['z']
    cols = 16
    rings = []
    side, top = bmesh.new(), bmesh.new()
    for share, w, hgt in hs['profile']:
        z = z0 + (z1 - z0) * share
        lo = M.TOP - hs['sunk']
        cy, ry = (M.TOP + hgt + lo) / 2, (M.TOP + hgt - lo) / 2
        rings.append([(j, Vector((kit.superpoint(w, ry, TAU * j / cols, 2.6)[0], cy + kit.superpoint(w, ry, TAU * j / cols, 2.6)[1], z))) for j in range(cols)])
    ref = lambda c: Vector((0.0, M.TOP + 0.1, c.z))
    for a, b in zip(rings, rings[1:]):
        for j in range(cols):
            k = (j + 1) % cols
            a0 = a[j][1].y - M.TOP
            bm = top if (j <= 3 or j >= cols - 4) else side
            vs = [bm.verts.new(p) for p in (a[j][1], a[k][1], b[k][1], b[j][1])]
            face(bm, vs, ref)
    for end, sgn in ((rings[0], -1), (rings[-1], 1)):
        vs = [side.verts.new(p) for _, p in end]
        face(side, vs, lambda c, s=sgn: c - Vector((0, 0, s)))
    stand.add('body', 'teal_deep', side)
    stand.add('body', 'teal_pale', top)
    prof = hs['profile']

    def at(share):
        for (s0, w0, h0), (s1, w1, h1) in zip(prof, prof[1:]):
            if s0 <= share <= s1:
                f = (share - s0) / (s1 - s0)
                return w0 + (w1 - w0) * f, h0 + (h1 - h0) * f
        return prof[-1][1], prof[-1][2]
    s0, s1 = hs['screen']                                         # the windscreen on the forward slope
    sa, sb = s0 + 0.03, s1 - 0.04
    nrow, ncol, half = 4, 10, 0.95                                  # rows down the slope, columns across, its half angle

    def surf(share, a, off):
        w, hh = at(share)
        lo = M.TOP - hs['sunk']
        cy, ry = (M.TOP + hh + lo) / 2, (M.TOP + hh - lo) / 2
        x, y = kit.superpoint(w + off, ry + off, a, 2.6)
        return Vector((x, cy + y, z0 + (z1 - z0) * share))
    glass, bars = bmesh.new(), []
    grid = [[glass.verts.new(surf(sa + (sb - sa) * i / nrow, -half + 2 * half * j / ncol, 0.006)) for j in range(ncol + 1)]
            for i in range(nrow + 1)]
    for i in range(nrow):
        for j in range(ncol):
            face(glass, [grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]], lambda c: Vector((0.0, M.TOP - 0.2, c.z - 0.5)))
    stand.add('body', 'lit_cream', glass)

    def strip(pts_lo, pts_hi):
        """A slat or frame bar: a quad tube between two rails of points, its ends sunk in the housing."""
        bm = bmesh.new()
        rails = [[bm.verts.new(p) for p in r] for r in pts_lo + pts_hi]
        n = len(rails[0])
        for a, b in zip(rails, rails[1:] + rails[:1]):
            for k in range(n - 1):
                face(bm, [a[k], a[k + 1], b[k + 1], b[k]], lambda c: Vector((0.0, M.TOP - 0.2, c.z - 0.5)))
        return bm
    ss = [sa - 0.012 + (sb - sa + 0.024) * i / 3 for i in range(4)]
    for j in range(-5, 6):                                          # five slats a side and the middle bar, down the slope
        a = half * j / 5
        da = 0.018 if abs(j) < 5 else 0.04
        bars.append(strip([[surf(s, a - da, -0.01) for s in ss], [surf(s, a - da, 0.02) for s in ss]],
                          [[surf(s, a + da, 0.02) for s in ss], [surf(s, a + da, -0.01) for s in ss]]))
    for s, ds in ((sa, 0.012), (sb, 0.012)):                        # the frame's top and bottom bars, across
        aa = [-half - 0.04 + (2 * half + 0.08) * k / 8 for k in range(9)]
        bars.append(strip([[surf(s - ds, a, -0.01) for a in aa], [surf(s - ds, a, 0.02) for a in aa]],
                          [[surf(s + ds, a, 0.02) for a in aa], [surf(s + ds, a, -0.01) for a in aa]]))
    stand.add('body', 'teal_deep', kit.join(*bars))
    for share in hs['windows']:
        ww, hh = at(share)
        z = z0 + (z1 - z0) * share
        y = M.TOP + hh * 0.42
        ry = (M.TOP + hh - (M.TOP - hs['sunk'])) / 2
        cy = (M.TOP + hh + M.TOP - hs['sunk']) / 2
        x = ww * (max(0.0, 1 - abs((y - cy) / ry) ** 2.6)) ** (1 / 2.6)
        p = Vector((x - 0.01, y, z))
        hw = hs['window']
        win = shipkit.place(lens(1.0, 0.02, segments=16, squash=(hw[0], hw[1])), p, (1, 0, 0), up=(0, 1, 0))
        rim = shipkit.place(bezel(1.0, segments=12, squash=(hw[0] * 0.95, hw[1] * 0.95)), p, (1, 0, 0), up=(0, 1, 0))
        for paint, bm in (('lit_cream', win), ('teal_deep', rim)):
            add2(stand, paint, bm)


def roof(stand):
    rd = M.RIDGE
    ta, tb = rd['t']
    secs = []
    n = 9
    for k in range(n + 1):
        f = k / n
        g = math.sin(math.pi * f) ** 0.45
        secs.append({'y': M.at_t(ta + (tb - ta) * f), 'rx': max(rd['wide'] * g, 0.02), 'rz': max(rd['high'] * g, 0.008) + 0.06,
                     'cz': M.TOP - 0.06 + LIFT})
    bm = kit.loft(secs, segments=12)
    for v in bm.verts:                                              # the loft runs along y: lay it along z
        x, y, z = v.co
        v.co = Vector((x, z, y))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    stand.add('body', 'teal', bm)
    lr = M.ROOF_LAMPS
    for t in lr['t']:
        stand.add('body', 'lit_cream', on_skin(lens(1.0, 0.035, squash=lr['half']), t, 0.0, LIFT))
    bx, by, bz = M.BEACON
    base = kit.box(0.26, 0.14, 0.42, at=(bx, by - 0.025, bz), bevel=0.03)
    stand.add('body', 'hull', base)
    stand.add('body', 'lit_red', kit.ball(0.085, at=(bx, by + 0.09, bz), segments=10, rings=5))
    rf = M.ROOF_FITTING
    stand.add('body', 'teal_pale', shipkit.place(lens(1.0, 0.05, squash=rf['half']), (0, M.TOP + rf['lift'] - 0.02, M.at_t(rf['t'])), (0, 1, 0), up=(0, 0, 1)))


def build(stand):
    for step in (skin, livery, bow, slot, lamps, housing, roof):
        step(stand)
