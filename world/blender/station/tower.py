# The station's tower and its spine, for world/station.js. Built in the hall's own frame, in
# metres at true size (measures.py): the hall's floor is y = 0, the tower stands on the stores'
# roof (y = ROOF) about the vertical axis x = 0, z = TOWER_Z, and the spine runs from inside the
# tower's top module, SPINE[0], back along +z to the hub, HUB. Both nodes pivot on the origin, so
# the page places them where they are, as it places today's cans.
#
# 'tower': three stacked pressure hulls at LEVELS (radii 13, 10, 15), each in decks 3.5 m apart
#   with a recessed band of windows per deck, plated belts, girdling collars, service risers, a
#   glazed observation gallery round the middle module, docking ports, foil-wrapped tanks on the
#   lower module's shoulder, a roof housing with dishes, an antenna farm and a railed deck, and a
#   lattice mast with two crosstrees and aerials up to TOWER_TOP + 46.
# 'spine': a trunk of radius 6.5 in ring frames from SPINE[0] to HUB, with longerons, pipe runs and
#   a cable tray; four modules (radius 10, 18 long) at each fifth of the way, each with two rows of
#   windows and a plated belt; at each module a pair of radiator fins out to x = +-56 on rotary
#   joints, each a panel in a frame with coolant headers; collars where it leaves the tower and
#   before the hub's drum.
#
# For the page:
#   - No flat face is left free for a picture: the tower's drawn window texture (skin()) is
#     replaced by real windows in 'window', 'window_cool' and 'window_off'; 'collar' (lit) rings
#     the docking ports' mouths.
#   - The blinking lights keep their places: the strobe at (0, TOWER_TOP + 46.5, TOWER_Z) sits
#     just above the mast's cap (top at TOWER_TOP + 46); the red light at (0, TOWER_TOP + 30,
#     TOWER_Z) sits in the lamp housing on the mast's axis (a box 1.2 m wide round it, so the
#     page may want to nudge it out to the housing's face, z = TOWER_Z + 0.7, to be seen); each
#     fin's light at (+-56, p.y, p.z + 16) is on the middle of that fin's outer frame bar.
#   - Docking ports (lit 'collar' rings) face +-x at y = 101 on the top module, their mouths at
#     x = +-19 (z = TOWER_Z): places a shuttle could dock.
#   - Nothing goes below y = ROOF or forward of z = 50 (the top module's -z face is at z = 52,
#     its plates at 51.7).
import math
import random

import bmesh
from mathutils import Matrix, Vector

import kit

TAU = math.tau
LIT = (('window', 0.5), ('window_cool', 0.22), ('window_off', 0.28))   # how often each pane is


def strut(a, b, r, segments=6):
    """A plain round bar from a to b (no bevel: masts, braces, aerials, pipes)."""
    a, b = Vector(a), Vector(b)
    d = b - a
    bm = kit.lathe([(0, 0), (r, 0), (r, d.length), (0, d.length)], segments)
    q = Vector((0, 1, 0)).rotation_difference(d.normalized())
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=q.to_matrix())
    return kit.move(bm, *a)


def ring(r_in, r_out, y0, y1, segments=40, chamfer=0.0):
    """A closed ring of rectangular section about the y axis (collars, frames, bands), its outer
    edges chamfered."""
    c = min(chamfer, (r_out - r_in) * 0.45, (y1 - y0) * 0.45)
    pts = [(r_in, y0), (r_out - c, y0), (r_out, y0 + c), (r_out, y1 - c), (r_out - c, y1), (r_in, y1)]
    if c <= 0:
        pts = [(r_in, y0), (r_out, y0), (r_out, y1), (r_in, y1)]
    return kit.lathe(pts, segments, closed=True)


def capsule(r, h, at, segments=16):
    """A tank: a cylinder with round ends, h tall overall, standing on y."""
    pts = [(0, -h / 2)]
    for i in range(1, 4):
        t = math.pi / 2 * i / 4
        pts.append((r * math.sin(t), -h / 2 + r - r * math.cos(t)))
    pts += [(r, -h / 2 + r), (r, h / 2 - r)]
    for i in range(1, 4):
        t = math.pi / 2 * i / 4
        pts.append((r * math.cos(t), h / 2 - r + r * math.sin(t)))
    pts.append((0, h / 2))
    return kit.move(kit.lathe(pts, segments), *at)


def pane(bm, a, y, r_face, w, h, depth):
    """One window into bm: a box w across, h high, its face at r_face from the y axis at angle a."""
    m = Matrix.Rotation(a, 4, 'Y') @ Matrix.Translation((0, y, r_face - depth / 2)) @ Matrix.Diagonal((w, h, depth, 1))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)


def windows(bins, rng, r_face, y, spacing, skip=lambda a: False, w=1.2, h=1.4, depth=0.6, start=0.0, lit=LIT):
    """A deck's row of windows round the y axis, each pane's paint drawn from rng."""
    n = max(4, int(TAU * r_face / spacing))
    names, weights = zip(*lit)
    for j in range(n):
        a = (start + TAU * j / n) % TAU
        if skip(a):
            continue
        pane(bins[rng.choices(names, weights)[0]], a, y, r_face, w, h, depth)


def near(a, b, half):
    return abs((a - b + math.pi) % TAU - math.pi) < half


def hull(r, y0, y1, bands, bottom, top, notch=0.9, band=1.0):
    """A module's pressure hull: a solid of revolution from bottom (points up to radius r) through a
    recessed band at each deck in bands to top. Gives back the profile for lathe()."""
    pts = list(bottom)
    for yb in bands:
        pts += [(r, yb - band), (r - notch, yb - band), (r - notch, yb + band), (r, yb + band)]
    return pts + list(top)


def build(stand):
    M = stand.measures
    rng = random.Random(1977)
    z0 = M.TOWER_Z
    top = M.TOWER_TOP
    (l1y0, l1y1, r1), (l2y0, l2y1, r2), (l3y0, l3y1, r3) = M.LEVELS

    def add(material, bm, smooth=35.0, node='tower'):
        stand.add(node, material, kit.move(bm, 0, 0, z0), smooth)

    bins = {k: bmesh.new() for k, _ in LIT}
    dark = []                                         # the dark window bands, joined at the end
    risers = [TAU / 8 + TAU / 4 * k for k in range(4)]

    def riser_skip(r):
        return lambda a: any(near(a, b, 2.0 / r) for b in risers)

    # The lowest module: a flared plinth on the roof, three decks of windows between two plated
    # belts, a shoulder up to the middle module with tanks on it.
    bands1 = [50.5, 54.0, 61.0]
    p1 = hull(r1, l1y0, l1y1, bands1,
              [(0, l1y0), (r1 + 1.6, l1y0), (r1 + 1.6, l1y0 + 0.8), (r1 + 0.6, l1y0 + 1.8), (r1, l1y0 + 2.6)],
              [(r1, 63.2), (r1 - 0.6, l1y1), (0, l1y1)])
    add('hull', kit.lathe(p1, 28), 30)
    for yb in bands1:
        dark.append(ring(r1 - 1.2, r1 - 0.5, yb - 0.95, yb + 0.95, 16))
        windows(bins, rng, r1 - 0.3, yb, 3.0, lambda a: riser_skip(r1)(a) or near(a, TAU / 4, 0.32) and abs(yb - 56) < 4 or near(a, 3 * TAU / 4, 0.32) and abs(yb - 56) < 4)

    # The middle module: a chamfered foot in the lower one's shoulder, decks below and above a
    # glazed observation gallery that stands out to radius 12.
    bands2 = [69.5, 72.5, 83.0, 87.0]
    p2 = hull(r2, l2y0, l2y1, bands2[:2],
              [(0, l1y1 - 0.6), (r2 - 0.5, l1y1 - 0.6), (r2 - 0.5, l2y0 - 0.2), (r2, l2y0 + 0.3)],
              [(r2, 75.0), (r2 + 2.0, 75.8), (r2 + 2.0, 76.1), (r2 + 1.3, 76.1), (r2 + 1.3, 79.1), (r2 + 2.0, 79.1),
               (r2 + 2.0, 79.5), (r2, 80.4)])
    p2 = p2 + hull(r2, 0, 0, bands2[2:], [], [(r2, 91.0), (r2 - 0.6, l2y1 + 0.6), (0, l2y1 + 0.6)])[0:]
    add('hull', kit.lathe(p2, 24), 30)
    for yb in bands2:
        dark.append(ring(r2 - 1.2, r2 - 0.5, yb - 0.95, yb + 0.95, 16))
        windows(bins, rng, r2 - 0.3, yb, 3.0, riser_skip(r2), start=0.1)
    windows(bins, rng, r2 + 1.75, 77.6, 2.5, w=1.6, h=2.8, depth=0.8,
            lit=(('window_cool', 0.55), ('window', 0.3), ('window_off', 0.15)))
    for yg in (75.95, 79.3):                              # the gallery's sill and lintel, darker
        dark.append(ring(r2 + 1.6, r2 + 2.2, yg - 0.12, yg + 0.12, 24))

    # The top module: a coned underside, eight decks, a plated machinery belt where the spine
    # leaves it, and a roof deck with a raised housing.
    bands3 = [97.5, 101.0, 104.5, 108.0, 120.0, 123.5, 127.0]
    p3 = hull(r3, l3y0, l3y1, bands3,
              [(0, l3y0 - 0.5), (r2 - 0.5, l3y0 - 0.5), (r3 - 2.5, l3y0), (r3, l3y0 + 2.0)],
              [(r3, 130.6), (r3 - 0.7, top), (8.5, top), (8.5, top + 2.6), (7.6, top + 3.4), (0, top + 3.4)])
    add('hull', kit.lathe(p3, 32), 30)
    for yb in bands3:
        dark.append(ring(r3 - 1.2, r3 - 0.5, yb - 0.95, yb + 0.95, 16))
        windows(bins, rng, r3 - 0.3, yb, 3.3,
                lambda a, yb=yb: riser_skip(r3)(a) or (abs(yb - 101) < 3 and (near(a, TAU / 4, 0.26) or near(a, 3 * TAU / 4, 0.26))) or (abs(yb - 114) < 9.5 and near(a, 0, 0.62)))

    # Plated belts: plates standing proud of the hull in two shades, with gaps between.
    def belt(r, v0, v1, count, start=0.0):
        for k in range(count):
            u0 = start + TAU * k / count + 0.012 * TAU / count * 4
            u1 = start + TAU * (k + 1) / count - 0.012 * TAU / count * 4
            light = k % 2 == 0
            add('hull_light' if light else 'hull_dark',
                kit.shell(kit.on_cylinder(r), u0, u1, v0, v1, depth=0.35 if light else 0.2, sink=0.3, chamfer=0.15, nu=2, nv=1))
    belt(r3, 110.0, 118.0, 14, 0.05)
    belt(r1, 45.6, 48.4, 16, 0.02)
    belt(r1, 56.0, 59.0, 16, 0.2)

    # Girdling collars where the decks change.
    for r, y in ((r1, 63.4), (r2, 80.8), (r2, 91.2), (r3, 95.6), (r3, 118.9)):
        add('hull_dark', ring(r - 0.6, r + 0.9, y - 0.6, y + 0.6, 24))

    # Service risers: four ducts up each module between the windows.
    for r, ya, yb in ((r1, l1y0 + 2.8, 63.0), (r2, l2y0 + 0.5, 74.9), (r2, 80.5, l2y1 - 0.6), (r3, l3y0 + 2.2, 130.4)):
        for b in risers:
            bm = kit.box(1.6, yb - ya, 1.6, at=(0, (ya + yb) / 2, r), bevel=0.25)
            add('hull_light', kit.turn(bm, 'y', math.degrees(b)))

    # Docking ports facing +-x: a drum out of the hull, a lit collar round its mouth, a hatch.
    for y, r in ((101.0, r3),):
        for s in (-1, 1):
            reach = r + 4.0
            drum = kit.cylinder(2.6, reach - r + 1.5, at=(s * (r + (reach - r - 1.5) / 2), y, 0), axis='x', segments=16, bevel=0.3)
            add('hull_light', drum)
            add('hull_dark', kit.cylinder(3.3, 0.9, at=(s * (r + 0.5), y, 0), axis='x', segments=16, bevel=0.2))
            add('collar', kit.move(kit.turn(ring(2.0, 3.0, -0.3, 0.3, 16), 'z', -90), s * (reach - 0.1), y, 0))
            add('hull_dark', kit.cylinder(2.1, 0.5, at=(s * (reach - 0.05), y, 0), axis='x', segments=16, bevel=0.0))

    # Foil-wrapped tanks on the lower module's shoulder.
    for k in range(6):
        a = TAU / 12 + TAU / 6 * k
        cx, cz = 11.35 * math.sin(a), 11.35 * math.cos(a)
        add('gold', capsule(0.95, 4.4, (cx, l1y1 + 2.1, cz), 8))

    # The roof deck: a rail round its edge, dishes, an antenna farm, the mast's foot.
    rail_r = r3 - 1.4
    add('frame', kit.lathe([(rail_r - 0.15, top + 1.05), (rail_r + 0.15, top + 1.05), (rail_r + 0.15, top + 1.35), (rail_r - 0.15, top + 1.35)], 32, closed=True))
    for k in range(12):
        a = TAU * k / 12
        p = kit.ring_point(rail_r, a)
        add('frame', strut((p.x, top - 0.2, p.z), (p.x, top + 1.3, p.z), 0.15, 5))

    def dish(rad, at, tilt, face):
        k = 0.4 / rad
        pts = [(0, 0)] + [(rad * i / 5, k * (rad * i / 5) ** 2) for i in range(1, 6)] + [(rad, k * rad * rad + 0.35)] + \
              [(rad * i / 5, k * (rad * i / 5) ** 2 + 0.35) for i in range(4, 0, -1)] + [(0, 0.35)]
        bm = kit.lathe(pts, 16)
        feed = strut((0, 0.3, 0), (0, rad * 0.75, 0), 0.18, 6)
        for k3 in range(3):                           # the feed's three legs
            e = kit.ring_point(rad * 0.85, TAU * k3 / 3, k * (rad * 0.85) ** 2 + 0.2)
            feed = kit.join(feed, strut(e, (0, rad * 0.75, 0), 0.15, 5))
        horn = kit.cylinder(0.45, 0.9, at=(0, rad * 0.75, 0), segments=10, bevel=0.1)
        for piece in (bm, feed, horn):
            kit.turn(piece, 'z', -tilt)
            kit.turn(piece, 'y', face)
            kit.move(piece, *at)
        add('hull_light', bm, 40)
        add('frame', feed)
        add('hull_dark', horn)
        x, y, z = at
        add('hull_dark', kit.cylinder(0.7, y - top + 0.4, at=(x, (y + top - 0.4) / 2, z), segments=12, bevel=0.15))   # the pylon
        add('hull_dark', kit.box(2.2, 0.8, 2.2, at=(x, top + 0.3, z), bevel=0.2))                                       # its base
    dish(4.2, (9.0, top + 3.2, 3.0), 50, 90)
    dish(2.6, (-9.5, top + 2.4, 4.5), 40, -70)
    for k, (a, h) in enumerate(((150, 7.0), (175, 9.5), (200, 6.0), (230, 8.0), (125, 5.0))):
        p = kit.ring_point(11.5, math.radians(a))
        add('frame', strut((p.x, top - 0.2, p.z), (p.x, top + h, p.z), 0.18, 6))
        add('hull_dark', kit.cylinder(0.45, 0.8, at=(p.x, top + 0.3, p.z), segments=8, bevel=0.1))
        if k % 2 == 0:                                # a yagi's elements across the whip
            for t in (0.55, 0.7, 0.85):
                add('frame', strut((p.x - 1.2, top + h * t, p.z), (p.x + 1.2, top + h * t, p.z), 0.15, 5))

    # The mast: a four-legged lattice tapering from the roof housing, a pole to its cap, two
    # crosstrees with aerials, and a lamp housing at TOWER_TOP + 30.
    base, head = top + 3.0, top + 38.0
    half = lambda y: 2.6 + (0.7 - 2.6) * (y - base) / (head - base)
    bays = 8
    ys = [base + (head - base) * i / bays for i in range(bays + 1)]
    corners = [(1, 1), (-1, 1), (-1, -1), (1, -1)]
    mast = []
    for cx, cz in corners:
        mast.append(strut((cx * half(base - 0.4), base - 0.4, cz * half(base - 0.4)), (cx * half(head), head, cz * half(head)), 0.32, 6))
    for i, y in enumerate(ys):
        for j in range(4):
            (ax, az), (bx, bz) = corners[j], corners[(j + 1) % 4]
            h0 = half(y)
            mast.append(strut((ax * h0, y, az * h0), (bx * h0, y, bz * h0), 0.2, 5))
            if i < bays:
                y1 = ys[i + 1]
                h1 = half(y1)
                if (i + j) % 2:
                    mast.append(strut((ax * h0, y, az * h0), (bx * h1, y1, bz * h1), 0.17, 5))
                else:
                    mast.append(strut((bx * h0, y, bz * h0), (ax * h1, y1, az * h1), 0.17, 5))
    mast.append(strut((0, head - 1.0, 0), (0, top + 45.6, 0), 0.35, 8))
    add('frame', kit.join(*mast))
    add('hull_dark', kit.cylinder(1.4, 1.0, at=(0, base + 0.3, 0), segments=16, bevel=0.2))
    add('hull_dark', kit.cylinder(0.55, 0.8, at=(0, top + 45.6, 0), segments=10, bevel=0.15))     # the strobe's seat
    add('hull_dark', kit.box(1.4, 1.6, 1.4, at=(0, top + 29.6, 0), bevel=0.2))                     # the red lamp's housing
    for y, span, along in ((top + 18.0, 6.0, 'x'), (top + 33.0, 3.6, 'z')):
        a, b = ((-span, y, 0), (span, y, 0)) if along == 'x' else ((0, y, -span), (0, y, span))
        add('frame', strut(a, b, 0.25, 6))
        for e in (a, b):
            add('frame', strut((e[0], y - 3.0, e[2]), (e[0], y + 2.0, e[2]), 0.15, 5))
            add('hull_dark', kit.cylinder(0.35, 0.6, at=e, segments=8, bevel=0.08))

    add('hull_dark', kit.join(*dark))
    for name, bm in bins.items():
        if bm.faces:
            add(name, bm, 10)

    build_spine(stand, M)


def build_spine(stand, M):
    a, hub, radius = M.SPINE
    a, hub = Vector(a), Vector(hub)
    d = hub - a
    length = d.length
    q = Vector((0, 1, 0)).rotation_difference(d.normalized()).to_matrix()   # local y along the trunk, local x stays x

    def add(material, bm, smooth=35.0):
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=q)
        stand.add('spine', material, kit.move(bm, *a), smooth)

    # In the spine's own frame local -z is up (world +y), so a = pi is the trunk's top.
    rng = random.Random(4242)
    stations = [length * k / 5 for k in range(1, 5)]
    in_module = lambda t: any(abs(t - s) < 11.0 for s in stations)
    collar_out, drum_face = 17.2, (M.HUB[2] - 14.0 - a.z) / (d.z / length)

    # The trunk, in ring frames every 16 m where no module covers it.
    pts = [(0, 0.0), (radius, 0.0)]
    t = 24.0
    while t < drum_face - 10:
        if not in_module(t):
            pts += [(radius, t - 0.5), (radius + 0.7, t - 0.25), (radius + 0.7, t + 0.25), (radius, t + 0.5)]
        t += 16.0
    pts += [(radius, length), (0, length)]
    add('hull', kit.lathe(pts, 20), 30)

    # Collars where it leaves the tower and before the hub's drum.
    add('hull_dark', kit.lathe([(radius - 0.4, 12.5), (8.8, 12.5), (8.8, 16.0), (7.8, collar_out), (radius - 0.4, collar_out)], 32, closed=True))
    add('hull_dark', kit.lathe([(radius - 0.4, drum_face - 9.0), (7.8, drum_face - 9.0), (8.8, drum_face - 8.0), (8.8, drum_face - 2.0), (radius - 0.4, drum_face - 2.0)], 32, closed=True))

    # Longerons, pipe runs and a cable tray along the trunk.
    run0, run1 = collar_out - 0.5, drum_face - 8.5
    for k in range(4):
        p = kit.ring_point(radius + 0.25, TAU / 8 + TAU / 4 * k)
        add('frame', strut((p.x, run0, p.z), (p.x, run1, p.z), 0.4, 6))
    for ang, mat in ((math.radians(160), 'gold'), (math.radians(200), 'hull_light'), (math.radians(-18), 'hull_light'), (math.radians(18), 'gold')):
        p = kit.ring_point(radius + 0.35, ang)
        add(mat, strut((p.x, run0, p.z), (p.x, run1, p.z), 0.45, 8))
    add('hull_dark', kit.box(1.8, run1 - run0, 0.7, at=(0, (run0 + run1) / 2, -(radius + 0.45)), bevel=0.15))

    bins = {k: bmesh.new() for k, _ in LIT}
    for n, s in enumerate(stations):
        # The module: coned ends, two decks of windows, a plated belt, a collar at each end.
        r = 10.0
        prof = [(radius - 0.5, s - 10.6), (7.6, s - 10.6), (9.4, s - 9.0), (r, s - 8.2)]
        for yb in (s - 4.6, s + 4.2):
            prof += [(r, yb - 1.0), (r - 0.9, yb - 1.0), (r - 0.9, yb + 1.0), (r, yb + 1.0)]
        prof += [(r, s + 8.2), (9.4, s + 9.0), (7.6, s + 10.6), (radius - 0.5, s + 10.6)]
        add('hull', kit.lathe(prof, 28, closed=True), 30)
        for yb in (s - 4.6, s + 4.2):
            add('hull_dark', ring(r - 1.2, r - 0.5, yb - 0.95, yb + 0.95, 20))
            windows(bins, rng, r - 0.3, yb, 2.6, lambda ang: near(ang, TAU / 4, 0.2) or near(ang, 3 * TAU / 4, 0.2), start=0.05 * n)
        for k in range(8):
            u0, u1 = TAU * k / 8 + 0.03, TAU * (k + 1) / 8 - 0.03
            light = k % 2 == 0
            add('hull_light' if light else 'hull_dark', kit.shell(kit.on_cylinder(r), u0, u1, s - 2.4, s + 2.0, depth=0.35 if light else 0.2, sink=0.3, chamfer=0.15, nu=2, nv=1))
        for yc in (s - 8.6, s + 8.6):
            add('hull_dark', ring(r - 0.8, r + 0.5, yc - 0.45, yc + 0.45, 28))

        # Its pair of radiator fins on rotary joints: a panel in a frame of coolant headers,
        # ribs across it, and a manifold at its root.
        y0, y1, mid = s + 9.0, s + 23.0, s + 16.0
        for side in (-1, 1):
            x0, x1 = 11.0, 56.0
            parts = {'radiator': [], 'frame': [], 'hull_light': [], 'hull_dark': []}
            parts['radiator'].append(kit.box(x1 - x0 - 0.6, y1 - y0 - 0.9, 0.22, at=((x0 + x1) / 2, mid, 0), bevel=0.05))
            for yy in (y0 + 0.3, y1 - 0.3):                  # the coolant headers along its edges
                parts['hull_light'].append(kit.cylinder(0.42, x1 - x0, at=((x0 + x1) / 2, yy, 0), axis='x', segments=10, bevel=0.1))
            for i in range(5):                                # ribs across it
                x = x0 + 0.25 + (x1 - x0 - 0.5) * i / 4
                parts['frame'].append(kit.box(0.5, y1 - y0 - 0.2, 0.6, at=(x, mid, 0), bevel=0.12))
            parts['hull_dark'].append(kit.cylinder(0.9, y1 - y0 + 1.0, at=(x0 - 0.4, mid, 0), axis='y', segments=12, bevel=0.2))   # root manifold
            parts['hull_dark'].append(kit.cylinder(1.7, x0 - radius + 0.4, at=((x0 + radius - 0.6) / 2, mid, 0), axis='x', segments=16, bevel=0.3))   # rotary joint
            parts['hull_light'].append(kit.cylinder(2.1, 1.0, at=(x0 - 2.2, mid, 0), axis='x', segments=16, bevel=0.2))     # its drive flange
            for yy in (y0 + 0.3, y1 - 0.3):                  # coolant feeds from the trunk to the manifold
                parts['hull_light'].append(strut((radius - 0.2, mid + (yy - mid) * 0.4, -0.9), (x0 - 0.4, yy, 0), 0.3, 6))
            for k, bms in parts.items():
                if side < 0:
                    for bm in bms:
                        kit.mirror(bm, 'x')
                if bms:
                    add(k, kit.join(*bms))

    for name, bm in bins.items():
        if bm.faces:
            add(name, bm, 10)
