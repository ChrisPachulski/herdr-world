# Duck Dodgers' ship: the engines. The two nacelle drums, each on its own node (nacelle_l to port,
# +x, and nacelle_r to starboard, pivots on the middle of each exhaust, M.NACELLE_L and
# M.NACELLE_R), and the two flat swept pylons that carry them from the body's flanks (node body).
# The port side is built and mirrored to starboard.
#
# Frame: the contract's (metres, +z nose, +y up, +x port, deck y 0). Each drum's axis is parallel
# to z at x +-M.NAC_X, y M.NAC_Y, from its rear (the exhaust, z M.NAC_Z[0]) to its front (the
# bowl, z M.NAC_Z[1]). Round the drum a bearing is measured from the top toward the outboard side.
#
# Each drum: a white 48-sided lathe after M.DRUM with a violet exhaust collar and a teal ring at
# its rear, a dark throat cup under a rounded violet lip in the collar, ring seams, a thick pink
# rim with a rounded lip round a smooth dome bulging forward of it (lit_bowl, an ogive standing
# to 1.07 of the length), six window pits sunk in the barrel (a dark frame flush with the skin
# with a hairline lip, its walls going down, the pane 6 cm below the skin), a deep teal outboard
# panel with three flush round ports, pale teal panels top and bottom, the green face light in a
# bezel, a bolted cuff where the pylon enters.
# Each pylon: a flat plank lofted through M.PYLON with fully rounded edges (thickness HT here:
# one continuous flare at the root fairing that wraps the body's flank, 0.24 m thick outboard),
# a pod-coloured band wrapping its leading and trailing edges, one broad deep teal band a face
# and two chordwise seams.
#
# For the page:
# - the bowls: 'lit_bowl' domes facing +z, base (+-4.3, 3.6, M.NAC_Z[0] + 0.966 * NAC_LONG),
#   radius M.BOWL['r'], its dome's tip at NAC_Z[0] + 1.07 * NAC_LONG (z -1.728); the page lights them amber in flight and keeps them dark warm brown cold.
# - the exhausts: a dark 'throat' cup under a violet lip, mouth r 0.387 at z NAC_Z[0] - 0.045,
#   facing -z, on each nacelle node's pivot (the flame hangs there).
# - the side ports: flush 'glass' discs r 0.063 (no rings) on the outboard faces at 0.34, 0.45, 0.56 of the length,
#   facing +-x (the page lights them in flight).
# - the green face light: 'lit_green' at M.DRUM_LIGHT, facing up and out.
# - left free for the page's shading: the drum's white barrel between the fittings and the pylons'
#   broad faces.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

X, Y, Z0, L, R = M.NAC_X, M.NAC_Y, M.NAC_Z[0], M.NAC_LONG, M.NAC_R
SEG = 48                                                    # the drum and the seams on it
RING = 32                                                   # the collar, lip, teal ring, rim and bowl: proud of it or apart
OUT = math.pi / 2                                           # the outboard bearing


def _pchip(xs, ys):
    """A smooth curve through the points that never overshoots them (Fritsch-Carlson)."""
    n = len(xs)
    d = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(n - 1)]
    m = [d[0]] + [0.0 if d[i - 1] * d[i] <= 0 else 2 / (1 / d[i - 1] + 1 / d[i]) for i in range(1, n - 1)] + [d[-1]]

    def f(x):
        x = min(max(x, xs[0]), xs[-1])
        i = max(0, min(n - 2, next((k for k in range(n - 1) if x <= xs[k + 1]), n - 2)))
        h = xs[i + 1] - xs[i]
        t = (x - xs[i]) / h
        h00, h10, h01, h11 = 2 * t ** 3 - 3 * t ** 2 + 1, t ** 3 - 2 * t ** 2 + t, -2 * t ** 3 + 3 * t ** 2, t ** 3 - t ** 2
        return h00 * ys[i] + h10 * h * m[i] + h01 * ys[i + 1] + h11 * h * m[i + 1]
    return f


_drum = _pchip([s for s, _ in M.DRUM], [k for _, k in M.DRUM])


def rad(s):
    """The drum's radius in metres at share s of its length from the rear."""
    return _drum(s) * R


def slope(s):
    """dr/da of the drum's surface (metres per metre along the axis) at s."""
    e = 0.004
    return (rad(s + e) - rad(s - e)) / (2 * e * L)


def drum_point(b, s, off=0.0):
    """The point at bearing b and share s, lifted off along the surface's normal."""
    k = slope(s)
    n = 1 / math.hypot(1, k)
    r = rad(s) + off * n
    return Vector((X + r * math.sin(b), Y + r * math.cos(b), Z0 + s * L - off * k * n))


def drum_normal(b, s):
    k = slope(s)
    return Vector((math.sin(b), math.cos(b), -k)).normalized()


def lathe_z(profile, segments=SEG, closed=False, start=0.0):
    """kit.lathe of (radius, metres from the drum's rear) about the drum's own axis."""
    bm = kit.lathe([(r, a) for r, a in profile], segments, start=start, closed=closed)
    shipkit.aim(bm, '+z')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return kit.move(bm, X, Y, Z0)


def ribbon_z(s0, s1, lift, segments=SEG):
    """A thin seam band round the drum from s0 to s1, lift proud: its top only, facing out."""
    bm = kit.lathe([(rad(s0) + lift, s0 * L), (rad(s1) + lift, s1 * L)], segments)
    shipkit.aim(bm, '+z')
    return kit.move(bm, X, Y, Z0)


CORNERS = ((-1, -1), (0, -1), (1, -1), (1, 1), (0, 1), (-1, 1))   # a rectangle, its edges across the drum halved to follow its curve


def rect_ring(profile, hw, hl):
    """A closed rectangular ring: each (inset, height) of the profile a rectangle hw by hl (half
    sizes) shrunk by inset, at that height along local z; local x across, y along."""
    bm = bmesh.new()
    rings = []
    for inset, z in profile:
        w, l = hw - inset, hl - inset
        rings.append([bm.verts.new((sx * w, sy * l, z)) for sx, sy in CORNERS])
    for a, b in zip(rings, rings[1:] + (rings[:1] if len(rings) > 2 else [])):   # two rings: a slab, capped by the caller
        for j in range(len(CORNERS)):
            k = (j + 1) % len(CORNERS)
            bm.faces.new((a[j], a[k], b[k], b[j]))
    return bm


# ---------------------------------------------------------------------------------------------
# The drum.

WA, WB = 2, 4                                               # window pits: steps along and across (7.5 degrees, the barrel's own)
WHALF = math.radians(15)                                    # each pit's half width as a bearing
BOWL_TO = 1.07                                              # the dome stands forward of the rim (measures' 1.003 read as a hole)


def _win_centres():
    return [math.radians(30 + 60 * i) for i in range(M.DRUM_WINDOWS['n'])]


def _in_window(b, s):
    w0, w1 = M.DRUM_WINDOWS['from'], M.DRUM_WINDOWS['to']
    return w0 < s < w1 and any(abs((b - c + math.pi) % math.tau - math.pi) < WHALF for c in _win_centres())


def barrel(ss):
    """The white barrel on rings ss, closed at both ends, with a square hole for each window pit."""
    bm = bmesh.new()
    grid = [[bm.verts.new(drum_point(math.tau * j / SEG, s)) for j in range(SEG)] for s in ss]
    for i in range(len(ss) - 1):
        for j in range(SEG):
            k = (j + 1) % SEG
            if _in_window(math.tau * (j + 0.5) / SEG, (ss[i] + ss[i + 1]) / 2):
                continue
            f = bm.faces.new((grid[i][j], grid[i][k], grid[i + 1][k], grid[i + 1][j]))
            f.normal_update()
            c = f.calc_center_median()
            if f.normal.dot(Vector((c.x - X, c.y - Y, 0.0))) < 0:
                f.normal_flip()
    for ring, dz in ((grid[0], -1), (grid[-1], 1)):
        f = bm.faces.new(ring)
        f.normal_update()
        if f.normal.z * dz < 0:
            f.normal_flip()
    return bm


def drum():
    pieces = []
    # The white barrel, closed at both ends inside the teal ring and the rim.
    w0, w1 = M.DRUM_WINDOWS['from'], M.DRUM_WINDOWS['to']
    ss = [0.098, 0.15, 0.25, 0.64] + [w0 + (w1 - w0) * k / WA for k in range(WA + 1)] + [0.955]
    pieces.append(('white', barrel(ss)))
    # The violet exhaust collar from the rear to 0.066, a lip at its front edge.
    a1 = 0.068 * L
    collar = [(0.40, -0.01), (rad(0.0) + 0.004, 0.0), (rad(0.066) + 0.01, a1), (0.40, a1)]
    pieces.append(('violet', lathe_z(collar, RING, closed=True)))
    # The teal ring on the swell just ahead of it, 5 mm proud.
    t0, t1 = 0.064, 0.105
    ring = [(rad(t0) - 0.05, t0 * L + 0.004), (rad(t0) + 0.003, t0 * L + 0.004), (rad(t1) + 0.005, t1 * L)]
    pieces.append(('teal_deep', lathe_z(ring, 32, closed=True)))
    # Hairline ring seams.
    seams = [ribbon_z(s - 0.0007, s + 0.0007, 0.0025) for s in (0.234, 0.69, 0.922)]
    pieces.append(('seam', kit.join(*seams)))
    # The exhaust: a dark throat cup in the collar under a rounded violet lip, mouth r 0.387.
    mouth, lip = M.EXHAUST['r'], M.EXHAUST['lip']
    m0 = M.EXHAUST['from']
    cup = [(0.0, 0.50), (0.17, 0.50), (0.31, 0.12), (mouth + 0.006, m0 + 0.02), (0.43, m0 + 0.02), (0.43, 0.52),
           (0.0, 0.52)]
    pieces.append(('throat', lathe_z(cup, 32)))
    lipp = [(mouth, m0 + 0.012), (lip - 0.016, m0), (lip, 0.03), (mouth + 0.01, 0.03)]
    pieces.append(('violet', lathe_z(lipp, 32, closed=True)))
    # The pink rim: a thick ring with a rounded lip, its wall reaching down to the bowl.
    f0, f1, ro, ri = M.DRUM_RIM
    rb = f0 * L - 0.03                                      # a square back wall: it meets the barrel in a clean circle
    rr = max(ro * R, rad(rb / L) + 0.012)
    rim = [(ri * R - 0.01, rb), (rr, rb), (rr, f0 * L), (0.75 * R, 0.971 * L), (0.66 * R, f1 * L), (ri * R, 0.964 * L)]
    pieces.append(('pink', lathe_z(rim, RING, closed=True)))
    # The bowl: a smooth shallow dome in the rim.
    br, b0, b1 = M.BOWL['r'], M.BOWL['from'] * L, BOWL_TO * L
    arc = [(br * math.cos(a) ** 0.85, b0 + (b1 - b0) * math.sin(a)) for a in [math.pi / 2 * q / 6 for q in range(6)]]
    dome = [(0.0, b0 - 0.06)] + arc + [(0.0, b1)]
    pieces.append(('lit_bowl', lathe_z(dome, 32)))
    return pieces


def windows():
    """Six window pits sunk in the drum: a dark frame with a hairline lip flush on the skin and walls
    going down, the pane 6 cm below the skin."""
    w0, w1 = M.DRUM_WINDOWS['from'], M.DRUM_WINDOWS['to']
    lip, deep = 0.012, 0.09
    frames, panes = [], []
    for bc in _win_centres():
        per = []                                            # the hole's edge round the pit: (bearing, share, out across, out along)
        for q in range(WB):
            per.append((bc - WHALF + 2 * WHALF * q / WB, w0, -1 if q == 0 else 0, -1))
        for q in range(WA):
            per.append((bc + WHALF, w0 + (w1 - w0) * q / WA, 1, -1 if q == 0 else 0))
        for q in range(WB):
            per.append((bc + WHALF - 2 * WHALF * q / WB, w1, 1 if q == 0 else 0, 1))
        for q in range(WA):
            per.append((bc - WHALF, w1 - (w1 - w0) * q / WA, -1, 1 if q == 0 else 0))
        fr = bmesh.new()
        prof = ((1, -0.006), (1, 0.003), (0, 0.003), (0, -deep))
        rings = [[fr.verts.new(drum_point(b + ob * lip / rad(sh) * o, sh + os * lip / L * o, off)) for (b, sh, ob, os) in per]
                 for o, off in prof]
        n = len(per)
        for a, c in zip(rings, rings[1:] + rings[:1]):
            for j in range(n):
                k = (j + 1) % n
                fr.faces.new((a[j], a[k], c[k], c[j]))
        bmesh.ops.recalc_face_normals(fr, faces=fr.faces)
        frames.append(fr)
        pane = bmesh.new()
        grids = []
        for off in (-0.06, -0.072):
            g = []
            for i in range(3):
                sh = w0 + (w1 - w0) * i / 2 - (lip / 2 / L) * (1 - i)   # half the lip into the walls at either end
                g.append([pane.verts.new(drum_point(bc + (WHALF + lip / 2 / rad(sh)) * (j - 1), sh, off)) for j in range(3)])
            grids.append(g)
        top, bot = grids
        for i in range(2):
            for j in range(2):
                pane.faces.new((top[i][j], top[i][j + 1], top[i + 1][j + 1], top[i + 1][j]))
                pane.faces.new((bot[i][j], bot[i + 1][j], bot[i + 1][j + 1], bot[i][j + 1]))
        edge = [(0, 0), (0, 1), (0, 2), (1, 2), (2, 2), (2, 1), (2, 0), (1, 0)]
        for (a, b), (c, d) in zip(edge, edge[1:] + edge[:1]):
            pane.faces.new((top[a][b], bot[a][b], bot[c][d], top[c][d]))
        bmesh.ops.recalc_face_normals(pane, faces=pane.faces)
        panes.append(pane)
    return [('window_frame', kit.join(*frames)), ('window', kit.join(*panes))]


def panels():
    """The deep teal outboard panel with its three ports, the pale teal panels top and bottom."""
    out = []
    surf = lambda u, v, off: drum_point(u, v, off)
    half = 0.15 / R
    side = kit.shell(surf, OUT - half, OUT + half, 0.21, 0.67, depth=0.004, sink=0.01, chamfer=0.003, nu=4, nv=3)
    out.append(('teal_deep', side))
    ph = M.DRUM_PANELS['half'] * 0.6                        # the drawn panel's half width, as a bearing
    tops = [kit.shell(surf, c - ph, c + ph, M.DRUM_PANELS['from'], M.DRUM_PANELS['to'], depth=0.004, sink=0.01, chamfer=0.003, nu=6, nv=1)
            for c in (0.0, math.pi)]
    out.append(('teal_pale', kit.join(*tops)))
    rings, lenses = [], []
    pr = M.DRUM_PORTS['r']
    for s in M.DRUM_PORTS['at']:
        at, n = drum_point(OUT, s, 0.004), drum_normal(OUT, s)
        lens = kit.lathe([(0.0, -0.01), (pr, -0.01), (pr, 0.0012), (0.0, 0.002)], 16)   # flush in the panel
        for bm, into in ((lens, lenses),):
            shipkit.aim(bm, '+z')
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            into.append(shipkit.place(bm, at, n, (0, 0, 1)))
    # The green face light in its bezel.
    lt = M.DRUM_LIGHT
    s = lt['at']
    b = math.atan2(lt['in'], lt['up'])
    at, n = drum_point(b, s), (Vector((math.sin(b), math.cos(b), 0)) * 0.95 + Vector((0, 0, -0.25))).normalized()
    bez = kit.lathe([(0.035, -0.02), (0.078, -0.02), (0.05, 0.03)], 12, closed=True)
    lamp = kit.lathe([(0.0, -0.02), (0.054, -0.02), (0.0, 0.05)], 12)
    for bm in (bez, lamp):
        shipkit.aim(bm, '+z')
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        shipkit.place(bm, at, n, (0, 0, 1))
    rings.append(bez)
    out += [('sleeve', kit.join(*rings)), ('glass', kit.join(*lenses)), ('lit_green', lamp)]
    return out


# ---------------------------------------------------------------------------------------------
# The pylon.

ARC, FLAT = 8, 3                                            # points on each rounded edge, inside each flat face
PN = 2 * (ARC + FLAT)                                       # points round each section
# Half thickness of each M.PYLON section: one continuous flare at the root, a thin plank outboard
# (measures' 0.64 to 0.125 read as a thick slab with a soap-bar lump at the root).
HT = [0.50, 0.36, 0.23, 0.15, 0.13, 0.12, 0.115, 0.11, 0.10, 0.09]


def _stadium(hc, ht):
    """(chord, thickness) offsets round a flat plank with fully rounded leading and trailing edges."""
    e = max(hc - ht, 0.0)
    pts = []
    for q in range(ARC):                                    # the leading edge, +z, top to bottom
        a = math.pi / 2 - math.pi * q / (ARC - 1)
        pts.append((e + ht * math.cos(a), ht * math.sin(a)))
    for q in range(1, FLAT + 1):                            # the lower face, fore to aft
        pts.append((e - 2 * e * q / (FLAT + 1), -ht))
    for q in range(ARC):                                    # the trailing edge, bottom to top
        a = -math.pi / 2 - math.pi * q / (ARC - 1)
        pts.append((-e + ht * math.cos(a), ht * math.sin(a)))
    for q in range(1, FLAT + 1):                            # the upper face, aft to fore
        pts.append((-e + 2 * e * q / (FLAT + 1), ht))
    return pts


def _section_points(i):
    x, y, zc, hc, _, wrap = M.PYLON[i]
    pts = []
    for cz, cy in _stadium(hc, HT[i]):
        pz, py = zc + cz, y + cy
        if wrap is not None:
            t = M.t_at(pz)
            r, ax = M.radius_at(t), M.axis_at(t)
            px = math.sqrt(max(0.0, r * r - (py - ax) ** 2)) + wrap
        else:
            px = x
        pts.append((px, py, pz))
    return pts


def _strip(surf, u0, u1, v, half, lift, side, n=6):
    """A seam laid on a face: a thin sheet lift over it, half wide either side of v, top only."""
    bm = bmesh.new()
    a = [bm.verts.new(surf(u0 + (u1 - u0) * i / n, v - half, lift)) for i in range(n + 1)]
    b = [bm.verts.new(surf(u0 + (u1 - u0) * i / n, v + half, lift)) for i in range(n + 1)]
    for i in range(n):
        f = bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
        f.normal_update()                                       # a new face's normal is unset until updated
        if f.normal.y * side < 0:
            f.normal_flip()
    return bm


def pylon():
    bm = bmesh.new()
    rings = [[bm.verts.new(p) for p in _section_points(i)] for i in range(len(M.PYLON))]
    for lo, hi in zip(rings, rings[1:]):
        for j in range(PN):
            k = (j + 1) % PN
            bm.faces.new((lo[j], lo[k], hi[k], hi[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    out = [('teal_pale', bm)]
    plank = M.PYLON[3:]
    # The raised edge bead fore and aft, from where the plank leaves the fairing to the drum.
    beads = []
    for sign in (1, -1):
        b = bmesh.new()
        rr = []
        for i, (x, y, zc, hc, _, _) in enumerate(plank):
            ht = HT[3 + i]
            e = zc + sign * (hc - ht)                       # the middle of the rounded edge
            rb = ht + 0.006                                 # a band 6 mm proud wrapping the edge
            rr.append([b.verts.new((x, y + rb * math.cos(a), e + rb * math.sin(a) * sign)) for a in
                       [math.tau * q / 8 for q in range(8)]])
        for lo, hi in zip(rr, rr[1:]):
            for j in range(8):
                k = (j + 1) % 8
                b.faces.new((lo[j], lo[k], hi[k], hi[j]))
        b.faces.new(list(reversed(rr[0])))
        b.faces.new(rr[-1])
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
        beads.append(b)
    out.append(('pod', kit.join(*beads)))
    # Panels and seams on both faces: a surface over the plank's span (v, from the body to the drum).
    xs = [p[0] for p in plank]

    def at_x(x):
        x = min(max(x, xs[0]), xs[-1])
        i = max(0, min(len(xs) - 2, next((k for k in range(len(xs) - 1) if x <= xs[k + 1]), len(xs) - 2)))
        f = (x - xs[i]) / (xs[i + 1] - xs[i])
        v = [plank[i][q] + (plank[i + 1][q] - plank[i][q]) * f for q in range(1, 4)]
        return v + [HT[3 + i] + (HT[4 + i] - HT[3 + i]) * f, 0]

    x0, x1 = 1.75, X - 0.85

    def face(side):
        def surf(u, v, off):
            x = x0 + (x1 - x0) * v
            y, zc, hc, ht, n = at_x(x)
            d = max(0.0, abs(u) * hc - (hc - ht))           # how far into the rounded edge
            h = math.sqrt(max(0.0, ht * ht - d * d))
            return Vector((x, y + side * (h + off), zc + u * hc))
        return surf

    pans, seams = [], []
    for side in (1, -1):
        surf = face(side)
        for v0, v1 in ((0.2, 0.93),):                       # one broad deep teal band across the plank (frame 04)
            pan = kit.shell(surf, -0.62, 0.62, v0, v1, depth=0.004, sink=0.01, chamfer=0.004, nu=1, nv=2)
            if pan.calc_volume(signed=True) < 0:                    # recalc can turn a thin curved plate inside out
                bmesh.ops.reverse_faces(pan, faces=pan.faces[:])
            pans.append(pan)
        for v in (0.12, 0.97):
            seams.append(_strip(surf, -0.8, 0.8, v, 0.0015, 0.0025, side))
    out += [('teal_deep', kit.join(*pans)), ('teal_seam', kit.join(*seams))]
    # The bolted cuff where the plank enters the drum.
    xc = X - R * 0.97
    cuff = bmesh.new()
    cr = []
    tip = at_x(xc)
    y, zc, hc, ht, n = tip
    for x in (xc - 0.08, xc + 0.08):
        grow = 0.035
        cr.append([cuff.verts.new((x, y + cy, zc + cz)) for cz, cy in _stadium(hc * 0.96 + grow, ht + grow)])
    for lo, hi in zip(cr, cr[1:]):
        for j in range(PN):
            k = (j + 1) % PN
            cuff.faces.new((lo[j], lo[k], hi[k], hi[j]))
    cuff.faces.new(list(reversed(cr[0])))
    cuff.faces.new(cr[-1])
    bmesh.ops.recalc_face_normals(cuff, faces=cuff.faces)
    bolts = []
    for side in (1, -1):
        for q in range(3):
            u = -0.6 + 1.2 * q / 2
            h = ht + 0.035                                  # on the flat face
            bolt = kit.lathe([(0.0, -0.012), (0.018, -0.012), (0.018, 0.01), (0.0, 0.012)], 6)
            bolts.append(kit.move(bolt, xc - 0.02, y + side * (h + 0.004), zc + u * (hc * 0.96 + 0.035)))
    out += [('pod', cuff), ('sleeve', kit.join(*bolts))]
    return out


def build(stand):
    port_nacelle = drum() + windows() + panels()
    port_pylon = pylon()
    for node, other, parts in (('nacelle_l', 'nacelle_r', port_nacelle), ('body', 'body', port_pylon)):
        for paint, bm in parts:
            twin = kit.mirror(kit.copy(bm))                 # stand.add frees what it is given
            stand.add(node, paint, bm)
            stand.add(other, paint, twin)
