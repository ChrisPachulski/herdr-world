# The Manta's canopy part: the framed canopy over the cockpit well in the hump (node 'canopy'), and on
# the fixed hull (node 'body') the sill round the cut, the hinge barrels, the three flank windows
# and the boarding step on the starboard shoulder.
#
# Frame: measures.py's (+z the nose, +y up, deck y = 0, +x port), metres, ship coordinates. The
# canopy is modelled shut; its node pivots on M.CANOPY_HINGE and the page turns it about x
# (rotation.x = -0.96 open). The glass lies on the hump's own skin lifted M.GLASS_LIFT, so shut it
# continues the hump; every frame member is swept along that surface in a rounded section.
#
# For the page:
# - paint 'canopy_glass' is the canopy's glass alone, one single-sided sheet (its outer face, normals
#   out) over the whole opening (z 2.98 to 6.45): draw it clear and double-sided so the well, seat and
#   consoles are seen through it; one surface, so its tint is laid on once, as today's.
# - the well inside the coaming (|x| < M.WELL_X) is left open: the page builds it.
# - the ram's rod pins under the port frame near (0.7, z 3.25 to 3.85): nothing of this part is there.
# - the RESCUE stencil faces on the shoulders at (-1.2, 3.95) and (1.2, 4.35) are left clear: the
#   coaming's lip stands at most 4 cm outside the cut.
# - the step's top is at y = M.STEP['y'] (3.42) exactly, x -1.35 to -1.2, z 4.919 +- 0.45, facing up:
#   free for the page's STEP stencil.
# - the flank windows' panes (paint 'glass') face along M.normal_at at M.PORTS.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

GLASS_T = 0.012                                     # the glass's thickness
Z0, Z1 = M.CANOPY_HINGE[2] + 0.03, M.CANOPY_FORE     # the glass's aft and fore edges (2.98, 6.45)


def half(z):
    """Half the cut's width at z: straight behind the bow, narrowing to the windscreen's foot."""
    if z <= M.CANOPY_BOW:
        return M.CANOPY_HALF
    k = (z - M.CANOPY_BOW) / (M.CANOPY_FORE - M.CANOPY_BOW)
    return M.CANOPY_HALF + (M.CANOPY_FRONT - M.CANOPY_HALF) * min(1.0, k)


def skin(x, z):
    return Vector((x, M.top_y(x, z), z))


def glass(x, z):
    return Vector((x, M.top_y(x, z) + M.GLASS_LIFT, z))


def normal(x, z):
    return Vector(M.normal_at(x, z))


def sweep(points, ups, profile, closed=False, away=None, profiles=None):
    """A closed solid: profile [(a, h)] swept along points, a across the path (toward away when
    given: a point the a side faces from), h along ups; mitred at the corners, capped if open.
    profiles: one profile per point (same length each) in place of profile, for a section that grows."""
    n = len(points)
    segs = n if closed else n - 1
    sides = []
    for i in range(segs):
        p0, p1 = points[i], points[(i + 1) % n]
        u = (ups[i] + ups[(i + 1) % n]).normalized()
        sides.append((p1 - p0).normalized().cross(u).normalized())
    if away is not None:
        lean = sum(s.dot(points[i] - Vector(away)) for i, s in enumerate(sides))
        if lean < 0:
            sides = [-s for s in sides]
    bm = bmesh.new()
    rings = []
    for i in range(n):
        a = sides[i - 1] if (closed or i > 0) else sides[0]
        b = sides[i % segs] if (closed or i < segs) else sides[-1]
        u = ups[i].normalized()
        side = a + b
        side = (side - u * side.dot(u)).normalized()
        k = 1.0 / max(0.4, side.dot((b - u * b.dot(u)).normalized()))
        rings.append([bm.verts.new(points[i] + side * (p * k) + u * h) for p, h in (profiles[i] if profiles else profile)])
    m = len(profiles[0] if profiles else profile)
    for i in range(segs):
        r0, r1 = rings[i], rings[(i + 1) % n]
        for j in range(m):
            bm.faces.new((r0[j], r0[(j + 1) % m], r1[(j + 1) % m], r1[j]))
    if not closed:
        bm.faces.new(rings[0])
        bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def on_glass(xz):
    """Points and normals on the glass for a path of (x, z)."""
    return [glass(x, z) for x, z in xz], [normal(x, z) for x, z in xz]


def line(a, b, n):
    return [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n + 1)]


def across(z, n, reach=0.985):
    return [(-reach * half(z) + 2 * reach * half(z) * k / n, z) for k in range(n + 1)]


def stud(at, out, r=0.006, h=0.005, sides=6):
    """A fastener head standing h on a surface facing out, sunk 2 mm."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r, radius2=r * 0.75, depth=h + 0.002)
    kit.turn(bm, 'x', -90)
    kit.move(bm, 0, 0, (h - 0.002) / 2)
    return shipkit.place(bm, at, out)


# The frame's sections (a across, h along the glass's normal from its top face; the glass is h -0.012 to 0).
TURN = 50                                           # degrees: frame faces meeting at less than this shade as one, so light rolls round the edges


def cap(w, t=0.03, r=0.014):
    """A frame bar's outer section w wide standing t proud, its top edges rolled over to r in two
    faces that turn 30 degrees each."""
    a = w / 2
    k = 0.366 * r
    return [(-a, -0.006), (a, -0.006), (a, t - r), (a - k, t - k), (a - r, t), (-a + r, t),
            (-a + k, t - k), (-a, t - r)]


def rib(w):
    """The bar's inner (green) face under the glass, narrower than its cap so none shows past it from outside."""
    a = w / 2 - 0.006
    return [(-a, -0.04), (a, -0.04), (a, -0.006), (-a, -0.006)]


CAP, RIB = cap(0.056), rib(0.056)                     # the aft bow and the spine
SPINE = cap(0.056, 0.04, 0.016)                       # the spine stands a little higher: the hump's top, as berthed
HEAVY, HEAVY_RIB = cap(0.09, 0.034, 0.02), rib(0.09)  # the windscreen's bow and the middle arch
POST, POST_RIB = cap(0.07, 0.032, 0.018), rib(0.07)   # the windscreen's posts
SILL = [(-0.03, -0.004), (0.002, -0.004), (0.004, 0.005), (0.044, 0.005), (0.046, -0.016), (0.056, -0.016),
        (0.057, 0.002), (0.036, 0.026), (0.028, 0.031), (-0.02, 0.031), (-0.027, 0.028), (-0.03, 0.022)]
SILL_RIB = [(-0.026, -0.06), (-0.007, -0.06), (-0.007, -0.009), (-0.026, -0.009)]
SILL_LINE = [(0.0565, -0.0145), (0.0595, -0.0145), (0.0595, -0.006), (0.0565, -0.006)]
# The coaming's sections (a outward from the cut's edge, h along the skin's normal, or up for the wall).
LIP = [(-0.002, -0.012), (0.04, -0.012), (0.04, 0.007), (0.033, 0.015), (-0.002, 0.015)]
WALL = [(0.0, -0.12), (0.014, -0.12), (0.014, 0.0), (0.0, 0.0)]
SEAL = [(0.007, 0.012), (0.03, 0.012), (0.019, 0.022)]


def edge_path():
    """The cut's edge as an open U: up the starboard side, across the windscreen's foot, down the port side."""
    star = line((-half(Z0), Z0), (-M.CANOPY_HALF, M.CANOPY_BOW), 6)[:-1] + line((-M.CANOPY_HALF, M.CANOPY_BOW), (-M.CANOPY_FRONT, Z1), 4)
    front = line((-M.CANOPY_FRONT, Z1), (M.CANOPY_FRONT, Z1), 3)[1:-1]
    port = [(-x, z) for x, z in reversed(star)]
    return star + front + port


def cut_loop():
    """The cut's edge as a closed loop on the skin, starboard aft corner first."""
    zc = M.CANOPY_CUT[0]
    star = line((-M.CANOPY_HALF, zc), (-M.CANOPY_HALF, M.CANOPY_BOW), 6)[:-1] + line((-M.CANOPY_HALF, M.CANOPY_BOW), (-M.CANOPY_FRONT, Z1), 4)
    front = line((-M.CANOPY_FRONT, Z1), (M.CANOPY_FRONT, Z1), 2)[1:-1]
    port = [(-x, z) for x, z in reversed(star)]
    back = line((M.CANOPY_HALF, zc), (-M.CANOPY_HALF, zc), 2)[1:-1]
    return star + front + port + back


def glass_sheet(nu=10):
    """The glass's outer face alone: one surface so the page's clear tint is laid on once (a closed
    slab doubled it and read milky); its edges are tucked under the frame's rails and bows."""
    zs = [Z0 + (M.CANOPY_BOW - Z0) * k / 9 for k in range(9)] + [M.CANOPY_BOW + (Z1 - M.CANOPY_BOW) * k / 6 for k in range(7)]
    bm = bmesh.new()
    top, bot = [], []
    for z in zs:
        rt, rb = [], []
        for i in range(nu + 1):
            x = -half(z) + 2 * half(z) * i / nu
            p, n = glass(x, z), normal(x, z)
            rt.append(bm.verts.new(p))
            rb.append(bm.verts.new(p - n * GLASS_T))
        top.append(rt)
        bot.append(rb)
    for j in range(len(zs) - 1):
        for i in range(nu):
            bm.faces.new((top[j][i], top[j][i + 1], top[j + 1][i + 1], top[j + 1][i]))
    bmesh.ops.delete(bm, geom=[v for row in bot for v in row], context='VERTS')
    for f in bm.faces:                                                                     # normals out, away from the well
        c = f.calc_center_median()
        if f.normal.dot(normal(c.x, c.z)) < 0:
            f.normal_flip()
    return bm


def bar(stand, xz, outer=None, inner=None):
    pts, ups = on_glass(xz)
    stand.add('canopy', 'frame', sweep(pts, ups, outer or CAP), smooth=TURN)
    if inner:
        stand.add('canopy', 'frame_in', sweep(pts, ups, inner))


def canopy(stand):
    stand.add('canopy', 'canopy_glass', glass_sheet())
    pts, ups = on_glass(edge_path())
    centre = (0.0, 4.0, 4.2)
    stand.add('canopy', 'frame', sweep(pts, ups, SILL, away=centre), smooth=TURN)
    stand.add('canopy', 'frame_in', sweep(pts, ups, SILL_RIB, away=centre))
    stand.add('canopy', 'accent', sweep(pts, ups, SILL_LINE, away=centre))
    bar(stand, across(Z0 + 0.03, 8), CAP, RIB)                                             # the aft bow
    bar(stand, across(M.CANOPY_ARCH, 8), HEAVY, HEAVY_RIB)                                 # the arch
    bar(stand, across(M.CANOPY_BOW, 8), HEAVY, HEAVY_RIB)                                  # the main bow
    bar(stand, line((0.0, Z0 + 0.03), (0.0, M.CANOPY_BOW), 8), SPINE, RIB)                 # the spine
    bar(stand, line((0.0, M.CANOPY_BOW), (0.0, Z1 - 0.01), 6), POST, POST_RIB)             # the windscreen's centre post
    for s in (-1, 1):
        bar(stand, line((s * 0.6, M.CANOPY_BOW), (s * 0.31, Z1 - 0.01), 6), POST)          # a side post
    for z in (Z0 + 0.03, M.CANOPY_BOW):                                                    # fastener rows along the bows
        for k in range(4):
            x = (-0.66 + 1.32 * k / 3) * half(z) / M.CANOPY_HALF
            out = normal(x, z)
            stand.add('canopy', 'chrome', stud(glass(x, z) + out * (0.028 if z < 4.0 else 0.034), out, sides=4))
    for s in (-1, 1):                                                                      # latch hooks on the sill rail
        for z in (3.15, 4.4, 5.55):
            x = s * half(z)
            out = normal(x, z)
            side = Vector((s, 0, 0))
            side = (side - out * side.dot(out)).normalized()
            at = glass(x, z) + side * 0.05 + out * 0.004
            hook = kit.join(kit.box(0.05, 0.02, 0.026, at=(0, 0.0, 0.013), bevel=0.0),
                            kit.box(0.012, 0.03, 0.012, at=(0, -0.02, 0.006), bevel=0.0))
            stand.add('canopy', 'chrome', shipkit.place(hook, at, side, up=(0, 0, 1)))
    hx, hy, hz = M.CANOPY_HINGE
    for s in (-1, 1):                                                                      # goose-neck hinge arms
        x = s * 0.6
        top = glass(x, Z0 + 0.03) - normal(x, Z0 + 0.03) * 0.03
        arm = kit.tube([(x, hy, hz), (x, hy + 0.16, hz + 0.16), (x, top.y - 0.12, top.z + 0.12), (x, top.y, top.z)], 0.022, segments=6, steps=2)
        stand.add('canopy', 'metal', arm)


def body(stand):
    loop = cut_loop()
    pts = [skin(x, z) for x, z in loop]
    ups = [normal(x, z) for x, z in loop]
    centre = (0.0, 4.0, 4.4)
    stand.add('body', 'seal', sweep(pts, ups, LIP, closed=True, away=centre))
    stand.add('body', 'dark', sweep(pts, ups, SEAL, closed=True, away=centre))
    stand.add('body', 'frame_in', sweep(pts, [Vector((0, 1, 0))] * len(pts), WALL, closed=True, away=centre))
    collar(stand)
    for s in (-1, 1):                                                                      # hinge fairings behind the aft bow
        fairing(stand, s * 0.6)
    hx, hy, hz = M.CANOPY_HINGE
    for s in (-1, 1):                                                                      # hinge barrels and their brackets
        stand.add('body', 'metal', shipkit.beam((s * 0.6 - 0.065, hy, hz), (s * 0.6 + 0.065, hy, hz), 0.04, segments=8))
        stand.add('body', 'hull', kit.box(0.1, 0.16, 0.06, at=(s * 0.6, hy - 0.08, hz - 0.03), bevel=0.0))
    for x, z, w in M.PORTS:                                                                # the flank windows
        window(stand, x, z, w)
    step(stand)


def collar(stand):
    """The windscreen's coaming collar: a dark surround outside the lip ahead of the bow, growing from
    the lip's 4 cm at the bow to 12 cm at the windscreen's foot, with a fastener row along it."""
    loop = cut_loop()
    zc = M.CANOPY_BOW - 0.05
    k = next(i for i, p in enumerate(loop) if p[1] >= zc)                                  # starboard first, round the front, to port
    n = sum(1 for p in loop if p[1] >= zc)
    path = loop[k:k + n]

    def width(z):
        return 0.045 + 0.075 * max(0.0, min(1.0, (z - zc) / (Z1 - zc))) ** 0.8
    profiles = [[(0.03, -0.014), (width(z), -0.014), (width(z) + 0.002, 0.001), (width(z) - 0.008, 0.009), (0.03, 0.009)]
                for x, z in path]
    pts = [skin(x, z) for x, z in path]
    ups = [normal(x, z) for x, z in path]
    stand.add('body', 'frame', sweep(pts, ups, None, away=(0.0, 4.0, 5.6), profiles=profiles), smooth=TURN)
    for x, z in line((-M.CANOPY_FRONT * 0.9, Z1), (M.CANOPY_FRONT * 0.9, Z1), 6):          # a fastener row across the foot
        at, out = skin(x, z + 0.085), normal(x, z + 0.085)
        stand.add('body', 'chrome', stud(at + out * 0.007, out, r=0.007, h=0.004, sides=4))


def fairing(stand, x):
    """A hinge fairing: a dark teardrop blister on the skin behind the aft bow at x, its blunt nose a
    chrome hinge knuckle that the canopy's aft bow sits against."""
    zf, length = 2.78, 0.34
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=0.5)
    for v in bm.verts:
        u = v.co.y + 0.5                                                                   # 0 the aft tip .. 1 the nose
        taper = 0.45 + 0.55 * min(1.0, u * 1.8)
        v.co.x *= 0.13 * taper
        v.co.z *= 0.09 * taper
        v.co.y *= length
    at, out = skin(x, zf), normal(x, zf)
    stand.add('body', 'frame', shipkit.place(bm, at - out * 0.012, out, up=(0, 0, 1)))
    zn = zf + length / 2 - 0.03
    kn = shipkit.beam((-0.04, 0, 0), (0.04, 0, 0), 0.022, segments=12)
    stand.add('body', 'chrome', shipkit.place(kn, skin(x, zn) + normal(x, zn) * 0.02, normal(x, zn), up=(0, 0, 1)))


def window(stand, x, z, w, tall=0.2, r=0.06):
    hw, hh = w / 2, tall / 2
    outline = []
    for cx, cy, a0 in ((hw - r, hh - r, 0), (-hw + r, hh - r, 90), (-hw + r, -hh + r, 180), (hw - r, -hh + r, 270)):
        for k in range(3):
            a = math.radians(a0 + 45 * k)
            outline.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    at, out = skin(x, z), normal(x, z)
    pts = [Vector((px, py, 0.0)) for px, py in outline]
    ring = sweep(pts, [Vector((0, 0, 1))] * len(pts), [(0.0, -0.02), (0.05, -0.02), (0.05, 0.009), (0.041, 0.018), (0.0, 0.018)], closed=True, away=(0, 0, 0))
    stand.add('body', 'seal', shipkit.place(ring, at, out))
    pane = bmesh.new()
    big = [(px * (1 + 0.012 / hw), py * (1 + 0.012 / hh)) for px, py in outline]
    top = [pane.verts.new((px, py, 0.004)) for px, py in big]
    bot = [pane.verts.new((px, py, -0.012)) for px, py in big]
    pane.faces.new(top)
    pane.faces.new(list(reversed(bot)))
    for k in range(len(big)):
        pane.faces.new((bot[k], bot[(k + 1) % len(big)], top[(k + 1) % len(big)], top[k]))
    bmesh.ops.recalc_face_normals(pane, faces=pane.faces)
    stand.add('body', 'glass', shipkit.place(pane, at, out))
    for k in range(8):                                                                     # fasteners round the ring
        a = math.tau * (k + 0.5) / 8
        px, py = (hw + 0.025) * math.cos(a), (hh + 0.025) * math.sin(a)
        px = max(-hw - 0.025, min(hw + 0.025, px * 1.25))
        py = max(-hh - 0.025, min(hh + 0.025, py * 1.25))
        s = stud(Vector((px, py, 0.018)), (0, 0, 1), r=0.006, h=0.004, sides=3)
        stand.add('body', 'chrome', shipkit.place(s, at, out))


def step(stand):
    (x0, x1), z, y = M.STEP['x'], M.STEP['z'], M.STEP['y']
    half_z = M.STEP['half']
    mid = (x0 + x1) / 2
    tread = kit.box(x1 - x0, 0.02, 2 * half_z, at=(mid, y - 0.01, z), bevel=0.003)
    trim = kit.box(x1 - x0 + 0.03, 0.024, 2 * half_z + 0.03, at=(mid, y - 0.017, z), bevel=0.003)
    for m in (tread, trim):                                                                # their undersides lie on the block: no face looks down
        m.normal_update()
        bmesh.ops.delete(m, geom=[f for f in m.faces if f.normal.y < -0.1], context='FACES')
    stand.add('body', 'tread', tread)
    stand.add('body', 'accent', trim)
    block = kit.box(x1 - x0 + 0.05, 0.4, 2 * half_z + 0.05, at=(mid, y - 0.028 - 0.2, z), bevel=0.012)
    for v in block.verts:                                                                  # faired: it flares toward the skin
        if v.co.y < y - 0.2:
            k = (y - 0.2 - v.co.y) / 0.2
            v.co.x = mid + (v.co.x - mid) * (1 + 0.5 * k)
            v.co.z = z + (v.co.z - z) * (1 + 0.12 * k)
    stand.add('body', 'hull', block)


def build(stand):
    canopy(stand)
    body(stand)
