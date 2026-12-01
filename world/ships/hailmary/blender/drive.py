# The Hail Mary's drive end and radiators (node 'stack'): the short dark drive cluster on the ship's
# axis at the deck (a square block with a bell nozzle under each corner, a bolted underside, the
# barred lower drum, a bolted flange, the slatted band, the pale toothed ring over the orange foil
# wrap, lugs with pipes up to the ring) and the two ladder radiators that cross her foot and set
# her width (a light frame of square bars over inset dark cells, a truss rail along each long edge,
# a hinge fitting and root struts at the root, an end frame at the tip), plus the two tether lugs.
#
# Frame: the berth's (measures.py). She stands on her tail: +y is up and the ship's forward, the
# drive's aft face looks down at the deck, deck y = 0, +z the aisle side, +x her left, axis x = 0,
# z = 0. The cluster is a body of revolution about the y axis; a bearing is an angle round it from
# +z toward +x. The radiators lie in the plane z = M.RAD_Z, out to |x| = M.RAD_X[1].
#
# For the page:
# - the block (paint 'lug', y 0.6 to 1.0, 0.898 square with 0.09 corner chamfers, faces toward +-x,
#   +-z and the four bearings) and the four lugs
#   ('lug', 0.14 wide by 0.55 high on bearings 45, 135, 225, 315 at r 0.66 to 0.73, facing out):
#   flat clean faces that glow evenly with the burn;
# - the inside of each nozzle (paint 'mouth'): one smooth shell from the mouth (y 0.356, r 0.115)
#   up to its crown (y 0.50), axes at r 0.55 on bearings 45, 135, 225, 315, mouths facing -y;
# - the foil wrap (paint 'foil'): a smooth band y 3.45 to 3.88 at r 0.80, six thin rails on it;
# - the radiator cells (paint 'cell'): one flat slab a strip and side, 0.05 thick, faces toward +z
#   and -z in the plane z = M.RAD_Z, set 1 cm behind the frame on both sides; the aft strip's slab
#   covers its inner ten cells (|x| 0.9 to 6.71), the forward strip's all sixteen (to 10.2);
# - the burn's disc of light at M.BURN: nothing under y 0.35, inside r 0.5 under y 0.6 only the
#   block's bolted underside;
# - the tether lugs' eyes: the cables hang from TETHER_EYES (see below), each 2 cm clear of the
#   crew module (r 0.88), on the line from the arm's root to M.TETHERS (which lies inside r 0.88).
import math

import bmesh

import kit
import shipkit
import measures as M

SEG = 32                                                  # the cluster's drums
NOZ_SEG = 24                                              # each nozzle and its lip
CELL_BACK = 0.01                                          # a cell's faces behind the frame's
BAR = 0.035                                               # a frame bar's width across
DEPTH = M.RAD_THICK + 2 * CELL_BACK                       # the frame's depth along z: 0.07
TRUSS = 0.12                                              # the edge truss's chords off the plane


def solid(profile, y0, y1, segments=SEG):
    """A body of revolution closed at both ends: profile is (radius, y) up the outside."""
    return kit.lathe([(0.0, y0)] + list(profile) + [(0.0, y1)], segments)


def ring(r_in, r_out, y0, y1, segments=SEG, chamfer=0.0):
    """A closed ring of rectangular section, its outer edges chamfered."""
    c = chamfer
    pts = [(r_in, y0), (r_out - c, y0), (r_out, y0 + c), (r_out, y1 - c), (r_out - c, y1), (r_in, y1)]
    return kit.lathe([p for i, p in enumerate(pts) if c > 0 or i not in (2, 4)], segments, closed=True)


def bar(x0, x1, y0, y1, z0, z1):
    """An axis-aligned square bar, unbevelled: 12 triangles."""
    return kit.box(x1 - x0, y1 - y0, z1 - z0, at=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), bevel=0)


def bolted(r_out, r_in, y, thick, bolts, segments, down=False):
    """A flanged ring with a circle of hex bolt heads on its open face (down: the face toward -y),
    its bottom face at y (down: its top face at y)."""
    y0 = y - thick if down else y
    c = min(thick * 0.25, 0.006)
    flange = kit.lathe([(r_in, y0), (r_out, y0 + (c if down else 0.0)), (r_out, y0 + thick - (0.0 if down else c)), (r_in, y0 + thick)], segments, closed=True)
    br = (r_out - r_in) * 0.13
    face, h = (y0, -br) if down else (y0 + thick, br)
    heads = []
    for k in range(bolts):
        a = math.tau * (k + 0.5) / bolts
        p = kit.ring_point((r_out + r_in) / 2, a, face - h * 0.3)
        heads.append(nut((p.x, p.y, p.z), a, br * 2, h * 1.3))
    return flange, kit.join(*heads)


def prism(outline, y0, y1):
    """A closed upright prism: an outline of (x, z) points, anticlockwise seen from above, from y0 to y1."""
    bm = bmesh.new()
    low = [bm.verts.new((x, y0, z)) for x, z in outline]
    high = [bm.verts.new((x, y1, z)) for x, z in outline]
    bm.faces.new(low)
    bm.faces.new(list(reversed(high)))
    n = len(outline)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((low[i], low[j], high[j], high[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def gear(r_root, r_tip, y0, y1, teeth, land=0.5):
    """A gear ring with square teeth: a flat disc out to r_root and teeth to r_tip with radial
    flanks, closed by a fan at each face (4 triangles a tooth a face, 4 a tooth round the side)."""
    bm = bmesh.new()
    pitch = math.tau / teeth
    outline = []
    for k in range(teeth):
        a = k * pitch
        outline += [(r_tip, a), (r_tip, a + pitch * land), (r_root, a + pitch * land), (r_root, a + pitch)]
    rims = []
    for y in (y0, y1):
        rims.append([bm.verts.new(kit.ring_point(r, a, y)) for r, a in outline])
    c0, c1 = bm.verts.new((0.0, y0, 0.0)), bm.verts.new((0.0, y1, 0.0))
    n = len(outline)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((c0, rims[0][j], rims[0][i]))
        bm.faces.new((c1, rims[1][i], rims[1][j]))
        bm.faces.new((rims[0][i], rims[0][j], rims[1][j], rims[1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def nut(p, bearing, s, h):
    """A square nut s across and h high, its foot at p, turned to a bearing."""
    bm = kit.box(s, abs(h), s, at=(0, h / 2, 0), bevel=0)
    kit.turn(bm, 'y', math.degrees(bearing))
    return kit.move(bm, p[0], p[1], p[2])


def placed(bm, bearing, r, y=0.0):
    """A shape built about the y axis moved out r along +z and turned to a bearing."""
    kit.move(bm, 0.0, y, r)
    return kit.turn(bm, 'y', math.degrees(bearing))


# ---------------------------------------------------------------------------------------------
# The cluster

def nozzle(stand, bearing):
    """A bell nozzle standing off a chamfered corner of the block: a dark bell with a throat and a
    neck up into the block, a 'mouth' shell lining it (its seen face the bell's inside), a deep
    rolled 'joint' lip at the mouth, a gusset from the block's underside to the neck and a feed
    line from the block's chamfer face down into the bell's shoulder."""
    y0 = M.NOZZLES['y'][0]                                # 0.35: the mouth
    re = M.NOZZLES['r']                                   # 0.13: the exit
    bell = kit.lathe([(re - 0.004, 0.37), (0.098, 0.47), (0.064, 0.545), (0.064, 0.605), (0.0, 0.605)], NOZ_SEG, closed=True)
    cup = kit.lathe([(0.0, 0.50), (0.060, 0.49), (re - 0.015, y0 + 0.006), (re - 0.009, y0 + 0.01), (0.0, 0.70)], NOZ_SEG, closed=True)
    lip = kit.lathe([(re - 0.018, y0 + 0.002), (re + 0.011, y0), (re + 0.006, y0 + 0.042)], NOZ_SEG, closed=True)
    r = M.NOZZLES['at']
    for paint, bm in (('dark', bell), ('mouth', cup), ('joint', lip)):
        stand.add('stack', paint, placed(bm, bearing, r))
    web = kit.extrude([(0.585, 0.605), (0.66, 0.605), (0.60, 0.50)], 0.018, bevel=0.0)
    stand.add('stack', 'machine', placed(web, bearing, 0.0))

    def P(u, t, y):
        return (u * math.sin(bearing) + t * math.cos(bearing), y, u * math.cos(bearing) - t * math.sin(bearing))
    feed = [P(0.56, 0.075, 0.86), P(0.65, 0.075, 0.80), P(0.67, 0.07, 0.62), P(0.60, 0.05, 0.50)]
    stand.add('stack', 'teeth', kit.tube(feed, 0.016, segments=6, steps=1))


def cluster(stand):
    y0, y1, side = M.DRIVE_BLOCK
    h, c = side / 2, 0.09                                  # half side, corner chamfer
    octa = [(h, -h + c), (h, h - c), (h - c, h), (-h + c, h), (-h, h - c), (-h, -h + c), (-h + c, -h), (h - c, -h)]
    stand.add('stack', 'lug', prism(list(reversed(octa)), y0, y1))
    ring_, heads = bolted(0.40, 0.22, 0.603, 0.024, 4, 24, down=True)
    stand.add('stack', 'joint', solid([(0.40, 0.579), (0.40, 0.603)], 0.579, 0.603, 24))   # the machined underside plate
    stand.add('stack', 'machine', heads)
    for b in M.NOZZLES['bearings']:
        nozzle(stand, b)

    # The drums, aft to forward, each a little into the next.
    for d0, d1, r, paint in M.DRIVE_DRUMS:
        if paint == 'grille':
            continue
        lo = d0 - (0.01 if d0 > 1.0 else 0.0)
        stand.add('stack', paint, solid([(r, lo), (r, d1)], lo, d1, 24))

    # The slatted band: a straight dark wall with fourteen vertical slats standing off it, between
    # the joint hoop under it and the frame drum over it.
    g0, g1, gr = next((d0, d1, r) for d0, d1, r, p in M.DRIVE_DRUMS if p == 'grille')
    stand.add('stack', 'dark', solid([(gr - 0.035, g0 - 0.01), (gr - 0.035, g1 + 0.01)], g0 - 0.01, g1 + 0.01, 24))
    slats = [placed(kit.box(0.034, g1 - g0 + 0.01, 0.04, at=(0, (g0 + g1) / 2, 0), bevel=0.0), math.tau * (k + 0.5) / 14, gr - 0.03) for k in range(14)]
    stand.add('stack', 'grille', kit.join(*slats))

    # The flange between the lower drum and the slats, bolted.
    ring_, heads = bolted(0.69, 0.56, 1.57, 0.035, 8, 24)
    stand.add('stack', 'joint', ring_)
    stand.add('stack', 'machine', heads)

    # Ten bars round the lower drum, block top to flange.
    for k in range(10):
        a = math.tau * (k + 0.5) / 10
        stand.add('stack', 'dark', placed(kit.box(0.045, 0.56, 0.05, at=(0, 1.295, 0), bevel=0.0), a, 0.605))

    # The four lugs over the nozzles: a chamfered body on a bolted base plate, a cap on top, and a
    # pipe from the cap with an elbow out and up to the toothed ring's lower joint ring, clamped.
    l0, l1 = M.DRIVE_LUGS['y']
    lr = M.DRIVE_LUGS['r']
    for b in M.DRIVE_LUGS['bearings']:
        stand.add('stack', 'lug', placed(kit.box(0.14, l1 - l0, 0.16, at=(0, (l0 + l1) / 2, 0), bevel=0.028), b, lr))
        stand.add('stack', 'joint', placed(kit.box(0.20, 0.035, 0.07, at=(0, l0 - 0.012, 0), bevel=0.0), b, lr - 0.01))
        for t in (-0.075, 0.075):
            p = M.at(b, lr + 0.005, l0 + 0.004)
            stand.add('stack', 'machine', nut((p[0] + t * math.cos(b), p[1], p[2] - t * math.sin(b)), b, 0.022, 0.018))
        stand.add('stack', 'joint', placed(kit.box(0.10, 0.04, 0.06, at=(0, l1 + 0.015, 0), bevel=0.0), b, lr + 0.01))
        pts = [tuple(M.at(b, r, y)) for r, y in ((0.69, l1 + 0.02), (0.72, l1 + 0.2), (0.81, 2.95), (0.80, 3.28))]
        stand.add('stack', 'teeth', kit.tube(pts, 0.022, segments=6, steps=1))
        for y in (2.73, 3.12):                            # clamp straps to the frame drum and the dark drum
            stand.add('stack', 'joint', placed(kit.box(0.075, 0.03, 0.06, at=(0, y, 0), bevel=0.0), b, 0.80))

    # The toothed ring between two thin joint rings.
    ry, rr = M.RING['y'], M.RING['r']
    rh = 0.09                                             # the gear's thickness along y (the measure's 0.13 made saw teeth)
    stand.add('stack', 'teeth', gear(rr - 0.05, rr, ry - rh / 2, ry + rh / 2, 64), smooth=10)
    stand.add('stack', 'joint', solid([(0.905, ry - rh / 2 - 0.022), (0.91, ry - rh / 2 + 0.003)], ry - rh / 2 - 0.022, ry - rh / 2 + 0.003, 24))
    stand.add('stack', 'joint', solid([(0.91, ry + rh / 2 - 0.003), (0.905, ry + rh / 2 + 0.022)], ry + rh / 2 - 0.003, ry + rh / 2 + 0.022, 24))

    # The foil wrap up to the crew module, closed by a dark disc with a raised docking collar.
    f0, f1 = M.DRIVE_FOIL
    stand.add('stack', 'foil', solid([(0.80, f0 - 0.01), (0.80, f1 - 0.018)], f0 - 0.01, f1 - 0.018, 32))
    stand.add('stack', 'dark', solid([(0.76, f1 - 0.024), (0.76, f1 - 0.007)], f1 - 0.024, f1 - 0.007, 24))
    stand.add('stack', 'joint', kit.lathe([(0.42, f1 - 0.012), (0.50, f1 - 0.012), (0.46, f1 + 0.025)], 24, closed=True))
    for k in range(6):
        a = math.tau * (k + 0.5) / 6
        stand.add('stack', 'teeth', placed(kit.box(0.03, f1 - f0 - 0.08, 0.035, at=(0, (f0 + f1) / 2 - 0.01, 0), bevel=0.0), a, 0.81))


# ---------------------------------------------------------------------------------------------
# The tether lugs

def tether_eye(sx):
    """Where the eye of the tether lug on side sx stands: on the line from the arm's root to
    M.TETHERS, 2 cm clear of the crew module (r 0.88) plus the eye's own radius."""
    tx, ty, tz = M.TETHERS[0]
    ax, ay, az = 1.49, 5.6, 0.55
    clear = M.MODULE['r'] + 0.02 + 0.05
    lo, hi = 0.0, 1.0
    for _ in range(40):
        t = (lo + hi) / 2
        x, z = ax + (tx - ax) * t, az + (tz - az) * t
        lo, hi = (t, hi) if math.hypot(x, z) > clear else (lo, t)
    return (sx * (ax + (tx - ax) * lo), ay + (ty - ay) * lo, az + (tz - az) * lo)


TETHER_EYES = (tether_eye(1), tether_eye(-1))


def tethers(stand):
    for sx, eye in zip((1, -1), TETHER_EYES):
        root = (sx * 1.49, 5.6, 0.55)
        stand.add('stack', 'machine', shipkit.beam(root, eye, 0.035, square=True, bevel=0.0))
        pin = kit.move(solid([(0.05, -0.035), (0.05, 0.035)], -0.035, 0.035, 8), *eye)
        stand.add('stack', 'joint', pin)


# ---------------------------------------------------------------------------------------------
# The radiators

def strip(stand, sx, y0, y1, faces):
    """One ladder: the frame (rails and cross members), the inset cell slab under it, the edge
    trusses and the root fitting, on the side sx (1 or -1)."""
    zc = M.RAD_Z
    x0, x1 = M.RAD_X
    w = (x1 - x0) / M.RAD_COLS
    zf0, zf1 = zc - DEPTH / 2, zc + DEPTH / 2

    def X(a, b):
        return (min(sx * a, sx * b), max(sx * a, sx * b))

    pieces = []
    rows = 3
    h = (y1 - y0) / rows
    for k in range(rows + 1):                             # long rails
        y = y0 + k * h
        hw = BAR * (0.75 if k in (0, rows) else 0.5)
        pieces.append(bar(*X(x0, x1), y - hw, y + hw, zf0, zf1))
    for c in range(M.RAD_COLS + 1):                       # cross members, the tip's heavier
        x = x0 + c * w
        hw = BAR * (0.9 if c in (0, M.RAD_COLS) else 0.5)
        xa, xb = (x1 - 2 * hw, x1) if c == M.RAD_COLS else (x - hw, x + hw)
        if c == 0:
            xa, xb = x0, x0 + 2 * hw
        pieces.append(bar(*X(xa, xb), y0 - BAR * 0.75, y1 + BAR * 0.75, zf0 - 0.004, zf1 + 0.004))
    stand.add('stack', 'cellframe', kit.join(*pieces))

    cx1 = x0 + faces * w
    stand.add('stack', 'cell', bar(*X(x0 + 0.005, cx1 - 0.005), y0 + 0.004, y1 - 0.004, zc - M.RAD_THICK / 2, zc + M.RAD_THICK / 2))

    # The edge trusses: a chord either side of the plane along each long edge, zig-zag diagonals.
    truss = []
    for ye in (y0, y1):
        for zz in (zc - TRUSS, zc + TRUSS):
            truss.append(bar(*X(x0, x1 - 0.06), ye - 0.016, ye + 0.016, zz - 0.016, zz + 0.016))
        step = 8 * w
        n = int(round((x1 - x0) / step))
        for i in range(0, n, 2):
            xa, xb = x0 + i * step, x0 + (i + 1) * step - 0.03
            za, zb = (zc - TRUSS, zc + TRUSS) if i % 2 == 0 else (zc + TRUSS, zc - TRUSS)
            truss.append(kit.box(0.022, 0.022, math.hypot(xb - xa, zb - za), bevel=0))
            bm = truss[-1]
            kit.turn(bm, 'y', math.degrees(math.atan2(sx * (xb - xa), zb - za)))
            kit.move(bm, sx * (xa + xb) / 2, ye, (za + zb) / 2)
    stand.add('stack', 'frame', kit.join(*truss))

    # The root fitting: a hinge block on the root cross member with its pin along y.
    ye = (y0 + y1) / 2
    stand.add('stack', 'joint', bar(*X(x0 - 0.06, x0 + 0.05), ye - 0.12, ye + 0.12, zc - 0.07, zc + 0.07))
    stand.add('stack', 'machine', kit.move(solid([(0.03, -0.17), (0.03, 0.17)], -0.17, 0.17, 10), sx * (x0 - 0.06), ye, zc))

    # Root struts from the cluster to the strip.
    r0, r1 = M.RAD_ROOT
    ym = (y0 + y1) / 2
    for ye in (y0 + 0.06, y1 - 0.06):
        stand.add('stack', 'frame', shipkit.beam((sx * r0, ym, zc), (sx * r1, ye, zc), 0.03, square=True, bevel=0.0))


def radiators(stand):
    (a0, a1), (b0, b1) = M.RAD_STRIPS
    for sx in (1, -1):
        strip(stand, sx, a0, a1, 10)
        strip(stand, sx, b0, b1, M.RAD_COLS)


def build(stand):
    cluster(stand)
    radiators(stand)
    tethers(stand)
