# The Twinhull's bridge: the body that joins her two hulls over the arched tunnel the owner walks
# into to board. The tunnel's roof (one smooth vault with fillets into the hulls), its nine curved
# cross-beams, the ribs down the hulls' inboard faces with their light strips, the eight belly lamps
# set into the vault, the airstair's well (walls, rolled coaming, hazard band, strut brackets, hinge
# lugs), the bridge's aft and front faces with round plan fillets into the hulls, its roof plate,
# the foredeck between the bows with a rounded nosing, and on the roof aft of the pod the walkway
# with its rails, the mast and the dish. Everything is on node 'body'.
#
# Frame: the contract's: metres, +z the nose, +y up, the hangar deck at y = 0, +x her port side.
# Rooms are drawn inside this hull by the page, so the bridge is shells: its faces 0.08 thick, no
# side walls (the hulls' inboard faces are its sides), nothing in the bay doors' line. The one thick
# piece is the arch slab, its top at y 2.98 under the bay floor at M.MAIN.
#
# For the page:
# - the emblem field on the front face: middle (0, 4.2, 4.8), 1.4 m square kept clear, facing +z
# - the tunnel's roof (paint 'tunnel'): one smooth face between the beams, z -6.55 to 7.5, its
#   underside M.arch(x, M.tunnel_half(z)), filleted 0.3 into the hulls down to y 2.1
# - the airstair's well: open |x| < 0.7, z -1.2 to 1.685, empty from y 2.66 to 3.0; hinge line the
#   x axis through (0, 3.0, -1.2); strut brackets at (+-0.67, 2.94, -0.95)
# - the hazard band round the well on the arch: 0.085 to 0.215 outside the opening, facing down
# - the belly lamps' lenses (lamp_belly): at M.BELLY_LAMPS, 0.40 by 0.13, facing down
# - the rib strips (lamp_strip): 0.04 wide down each rib's face at each of M.BEAMS, haunch to foot
# - the roof plate (paint 'deck'): top at ROOF + ROOF_PLATE, |x| <= 2.45, z -6.62 to 4.82, plain
#   under the pod (z -2.0 forward) and under the bridge drives' pylons (x +-1.35, z -6.25 to -4.2)
# - the foredeck (paint 'deck'): top at M.MAIN, z 4.8 to 7.6 (a 7 cm bullnose), half width M.foredeck_half(z) + 0.03;
#   the vault's end under it, z 7.5, stays 'tunnel' grey
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

W0 = M.BRIDGE_INNER
FILLET = 0.3                                    # the vault's fillet into the hulls: across
FILLET_LOW = M.HAUNCH - 0.1                     # and the height where it meets the wall
SINK = 0.05                                     # how far a piece goes into the hulls
SLAB_TOP = 2.98
ARCH_STEPS = 24                                 # the vault's steps across between the fillets
FILLET_STEPS = 6


def slope(x, w):
    """The arch's slope dy/dx at x."""
    return -(M.BELLY - M.HAUNCH) * math.pi / (2 * w) * math.sin(min(1.0, abs(x) / w) * math.pi / 2) * (1 if x >= 0 else -1)


def underside(w, steps=ARCH_STEPS, fsteps=FILLET_STEPS):
    """The tunnel's roof across, left to right: [(x, y)], the vault and a fillet into each hull,
    each end sunk SINK into the hull's face."""
    x0 = w - FILLET
    y0 = M.arch(x0, w)
    cy = y0 + slope(x0, w) * FILLET
    right = []
    for k in range(1, fsteps + 1):
        t = k / fsteps
        a, b, c = (1 - t) ** 2, 2 * t * (1 - t), t * t
        right.append((a * x0 + (b + c) * w, a * y0 + b * cy + c * FILLET_LOW))
    right.append((w + SINK, FILLET_LOW))
    mid = [(-x0 + 2 * x0 * k / steps, M.arch(-x0 + 2 * x0 * k / steps, w)) for k in range(steps + 1)]
    left = [(-x, y) for x, y in reversed(right)]
    return left + mid + right


def normals(pts):
    """Each point's normal into the tunnel (down and in) on a left-to-right underside line."""
    out = []
    for i in range(len(pts)):
        a, b = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]
        tx, ty = b[0] - a[0], b[1] - a[1]
        n = math.hypot(tx, ty)
        out.append((ty / n, -tx / n))
    return out


def loft(rings, cap=True):
    """A closed solid through rings of points (each a closed loop, all the same count)."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(rings[0])
    for a, b in zip(vs, vs[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    if cap:
        bm.faces.new(vs[0])
        bm.faces.new(list(reversed(vs[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def ring_loop(anchors, section, height):
    """A ring round the well: anchors [(x, z, dx, dz)] round a closed path, section [(d, h)] a closed
    loop, d out from the path along (dx, dz), h up from the vault's underside there."""
    rings = []
    for ax, az, dx, dz in anchors:
        ring = []
        for d, h in section:
            x, z = ax + dx * d, az + dz * d
            ring.append(Vector((x, height(x) + h, z)))
        rings.append(ring)
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(section)
    for i in range(len(vs)):
        a, b = vs[i], vs[(i + 1) % len(vs)]
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def well_path(corner_steps=3, edge_steps=4):
    """The well's opening as a closed path of anchors: straight sides, round corners when offset."""
    ax, z0, z1 = M.WELL, M.STAIR_HINGE[2], M.STAIR_END
    corners = [(ax, z1, 0), (-ax, z1, 90), (-ax, z0, 180), (ax, z0, 270)]
    out = []
    for i, (cx, cz, a0) in enumerate(corners):
        for k in range(corner_steps):
            a = math.radians(a0 + 90 * k / (corner_steps - 1))
            out.append((cx, cz, math.cos(a), math.sin(a)))
        nx, nz, _ = corners[(i + 1) % 4]
        a = math.radians(a0 + 90)
        if abs(nz - cz) < 1e-6:                  # an end: along x over the vault's curve
            for k in range(1, edge_steps + 1):
                t = k / (edge_steps + 1)
                out.append((cx + (nx - cx) * t, cz, math.cos(a), math.sin(a)))
    return out


def arch_slab():
    """The vault: the arch's section lofted from the aft face to the foredeck's nosing, the well cut out."""
    zs = [-6.55, -6.0, -3.0, 0.0, 3.0, 4.5, 4.8, 5.6, 6.5, 7.5]
    rings = []
    for z in zs:
        w = M.tunnel_half(z)
        pts = underside(w)
        top = SLAB_TOP if z < 4.79 else M.MAIN - 0.03
        ring = [Vector((x, y, z)) for x, y in pts] + [Vector((w + SINK, top, z)), Vector((-w - SINK, top, z))]
        rings.append(ring)
    bm = loft(rings)
    cut = kit.box(2 * 0.76, 0.9, M.STAIR_END - M.STAIR_HINGE[2] + 0.12, at=(0, 2.85, (M.STAIR_END + M.STAIR_HINGE[2]) / 2), bevel=0)
    return kit.carve(bm, cut)


def well():
    """The well's walls, coaming, hazard band and fittings: {paint: bmesh}."""
    z0, z1 = M.STAIR_HINGE[2], M.STAIR_END
    face, t = 0.015, 0.07                       # the walls' inner faces stand this far back; thick
    low = lambda x: M.arch(x) - 0.012
    walls = []
    for s in (1, -1):
        xi = s * (M.WELL + face)
        walls.append(kit.box(t, 3.0 - 0.01 - low(M.WELL + face + t / 2), z1 - z0 + 2 * (face + t),
                             at=(xi + s * t / 2, (2.99 + low(M.WELL + face + t / 2)) / 2, (z0 + z1) / 2), bevel=0))
    for zf, s in ((z1, 1), (z0, -1)):
        xs = [-(M.WELL + face + t) + 2 * (M.WELL + face + t) * k / 6 for k in range(7)]
        outline = [(x, low(x)) for x in xs] + [(M.WELL + face + t, 2.99), (-(M.WELL + face + t), 2.99)]
        walls.append(kit.extrude(outline, t, bevel=0, plane='xy', at=(0, 0, zf + s * (face + t / 2))))
    path = well_path()
    coaming = ring_loop(path, [(0.0, 0.02), (0.0, -0.02), (0.012, -0.04), (0.04, -0.05), (0.068, -0.04),
                               (0.08, -0.02), (0.08, 0.02)], M.arch)
    hazard = ring_loop(path, [(0.085, 0.015), (0.085, -0.006), (0.215, -0.006), (0.215, 0.015)], M.arch)
    fittings = []
    for s in (1, -1):                           # the strut brackets: a plate on the side wall, a pin
        fittings.append(kit.box(0.085, 0.09, 0.12, at=(s * 0.6875, 2.94, -0.95), bevel=0))
        fittings.append(kit.tube([(s * 0.655, 2.93, -1.0), (s * 0.655, 2.93, -0.9)], 0.016, segments=8, steps=1))
    for x in (-0.48, 0.0, 0.48):                # the hinge lugs on the aft wall
        fittings.append(kit.box(0.03, 0.08, 0.07, at=(x, 2.95, z0 - face + 0.03), bevel=0))
    fittings.append(kit.tube([(-0.53, 2.95, z0 - face + 0.045), (0.53, 2.95, z0 - face + 0.045)], 0.014, segments=8, steps=1))
    return {'wellwall': kit.join(*walls), 'trim': kit.join(coaming, *fittings), 'yellow': hazard}


def beam_at(z, xlimit=None):
    """A cross-beam under the vault at z: a T section (web over a broader flange) following the
    underside, its top sunk into the slab. xlimit cuts it into two halves stopping at |x| xlimit."""
    w = M.tunnel_half(z)
    pts = underside(w)
    n = len(pts)
    a0 = FILLET_STEPS + 1                       # the vault's first point after the fillet
    idx = [0, 1, 4, a0] + list(range(a0 + 4, n - a0 - 2, 4)) + [n - a0 - 1, n - 5, n - 2, n - 1]
    idx = sorted(set(idx))
    line = [pts[i] for i in idx]
    ns = normals(line)
    sec = [(-0.055, -0.03), (0.055, -0.03), (0.06, 0.10), (0.08, 0.14), (-0.08, 0.14), (-0.06, 0.10)]

    def run(points, nrm):
        rings = []
        for (x, y), (nx, ny) in zip(points, nrm):
            rings.append([Vector((x + nx * d, y + ny * d, z + dz)) for dz, d in sec])
        return loft(rings)
    if xlimit is None:
        return [run(line, ns)]
    out = []
    for side in (1, -1):
        keep = [(p, n) for p, n in zip(line, ns) if side * p[0] >= xlimit]
        cut = (side * xlimit, M.arch(xlimit, w))
        pairs = ([(cut, normals([(cut[0] - 0.01, M.arch(cut[0] - 0.01, w)), cut, (cut[0] + 0.01, M.arch(cut[0] + 0.01, w))])[1])] if side < 0 else []) + keep
        if side > 0:
            pairs = [(cut, normals([(cut[0] - 0.01, M.arch(cut[0] - 0.01, w)), cut, (cut[0] + 0.01, M.arch(cut[0] + 0.01, w))])[1])] + keep
        else:
            pairs = keep + [(cut, normals([(cut[0] - 0.01, M.arch(cut[0] - 0.01, w)), cut, (cut[0] + 0.01, M.arch(cut[0] + 0.01, w))])[1])]
        out.append(run([p for p, n in pairs], [n for p, n in pairs]))
    return out


def rib_at(z, side):
    """A rib under a beam: a straight tapering post down the hull's inboard face, its back sunk into
    the skin at the haunch and standing clear of the bilge below, as a frame's inner flange does, and
    its light strip the post's whole length on the face toward the tunnel: (rib, strip)."""
    low = M.hull_at(z)[1]
    foot = max(low + 0.25, 1.1)
    top = M.HAUNCH - 0.02
    wall = M.HULL_X - M.half_at(z, top)           # the inboard skin at the haunch
    front = wall - 0.10                         # the post's face toward the tunnel: vertical
    rib = []
    for y, hw, back in ((top, 0.08, wall + 0.03), (foot, 0.05, front + 0.07)):
        rib.append([Vector((side * x, y, z + dz)) for x, dz in ((back, -hw), (back, hw), (front, hw * 0.7), (front, -hw * 0.7))])
    rib[1] = [p + Vector((0, 0, 0)) for p in rib[1]]
    strip = []
    for y in (top - 0.05, foot + 0.05):
        strip.append([Vector((side * x, y, z + dz)) for x, dz in ((front + 0.004, -0.02), (front + 0.004, 0.02), (front - 0.005, 0.02), (front - 0.005, -0.02))])
    return loft(rib), loft(strip)


def lamps():
    """The belly lamps: a dark housing sunk into the vault, its lit lens a centimetre inside the rim."""
    houses, lenses = [], []
    for x, z in M.BELLY_LAMPS:
        w = M.tunnel_half(z)
        y = M.arch(x, w)
        ang = math.degrees(math.atan(slope(x, w)))
        h = kit.box(0.48, 0.07, 0.2, at=(0, 0.035 - 0.012, 0), bevel=0)
        h = kit.carve(h, kit.box(0.40, 0.06, 0.13, at=(0, -0.012, 0), bevel=0))
        lens = kit.box(0.396, 0.03, 0.126, at=(0, 0.01 + 0.015 - 0.012, 0), bevel=0)
        for bm in (h, lens):
            kit.turn(bm, 'z', ang)
            kit.move(bm, x, y, z)
        houses.append(h)
        lenses.append(lens)
    return kit.join(*houses), kit.join(*lenses)


def corner(cx, cz, sz, y0, y1, steps=6):
    """A plan fillet where a face meets a hull: the quarter round between the face (z = cz - sz * 0.3)
    and the wall, as a vertical solid from y0 to y1. sz -1 the aft face's corners, 1 the front's;
    cx the wall's side."""
    sx = 1 if cx > 0 else -1
    zc = cz + sz * FILLET                       # the arc's centre, out in the air
    xc = sx * (W0 - FILLET)
    arc = [(xc + sx * FILLET * math.sin(math.radians(90 * k / steps)), zc - sz * FILLET * math.cos(math.radians(90 * k / steps))) for k in range(steps + 1)]
    pts = arc + [(sx * (W0 + SINK), zc), (sx * (W0 + SINK), cz - sz * 0.02), (xc, cz - sz * 0.02)]
    bm = kit.extrude([(x, z) for x, z in pts], y1 - y0, bevel=0, plane='xz', at=(0, (y0 + y1) / 2, 0))
    return bm


def seam_box(x, y, z, w, h, face):
    """A hairline seam on a face at z facing face (+1 or -1): 7 mm wide, 2.5 mm proud."""
    return kit.box(w, h, 0.006, at=(x, y, z + face * 0.0005), bevel=0)


def faces():
    """The aft and front faces, their plan fillets, seams and access panels: {paint: bmesh}."""
    za, zf = M.BRIDGE_AFT, M.BRIDGE_FORE
    top = M.ROOF - 0.005
    bottom = [(x, y - 0.012) for x, y in underside(W0)]
    aft = kit.extrude(bottom + [(W0 + SINK, top), (-W0 - SINK, top)], 0.08, bevel=0, plane='xy', at=(0, 0, za + 0.04))
    front = kit.box(2 * (W0 + SINK), top - 2.99, 0.08, at=(0, (top + 2.99) / 2, zf - 0.04), bevel=0)
    front = kit.carve(front, kit.box(2 * (W0 - 0.12), 0.3, 0.06, at=(0, 3.27, zf), bevel=0))
    stiff = []                                  # vertical stiffeners clear of the emblem's field
    for x in (-1.55, -0.95, 0.95, 1.55):
        stiff.append(kit.box(0.07, top - 3.05, 0.1, at=(x, (top + 3.05) / 2, zf - 0.04 + 0.03), bevel=0))
    fillets = [corner(s * 1, za, -1, 2.32, top) for s in (1, -1)] + [corner(s * 1, zf, 1, 2.99, top) for s in (1, -1)]
    seams = []
    for s in (1, -1):                           # the front: two butts and a strake line clear of the emblem
        seams.append(seam_box(s * 1.25, 4.25, zf, 0.007, 2.4, 1))
        seams.append(seam_box(s * 1.25, 4.1, za, 0.007, 2.6, -1))
    seams.append(seam_box(0, 4.65, za, 2 * W0 - 0.1, 0.007, -1))
    panels, latches = [], []
    hinges = []
    for px, py, pz, f, pw, ph in ((1.85, 4.45, zf, 1, 0.42, 0.62), (-1.8, 3.6, za, -1, 0.55, 0.5)):
        for dy in ((-ph * 0.32, ph * 0.32) if f > 0 else ()):
            hinges.append(kit.tube([(px - pw / 2 - 0.004, py + dy - 0.05, pz + f * 0.012), (px - pw / 2 - 0.004, py + dy + 0.05, pz + f * 0.012)], 0.012, segments=6, steps=1))
        panels.append(kit.box(pw, ph, 0.012, at=(px, py, pz + f * 0.003), bevel=0.004))
        for dy in (-ph * 0.3, ph * 0.3):
            latches.append(kit.box(0.05, 0.03, 0.016, at=(px + pw / 2 - 0.05, py + dy, pz + f * 0.006), bevel=0))
    return {'flank': kit.join(aft, front, *fillets, *panels, *stiff), 'seam': kit.join(*seams), 'trim': kit.join(*latches, *hinges)}


def foredeck():
    """The foredeck's plate between the bows, 7 cm thick, its front edge a bullnose on the plate's
    own edge, its sides sunk 0.03 into the bows. The vault's end under it stays the tunnel's grey,
    set 6 cm back from the nosing so the mouth reads dark up to a thin deck edge."""
    t, r = 0.07, 0.035                          # the plate's thickness; the nosing's radius
    z0 = M.FOREDECK - r - 0.005                 # the nosing's centre line
    cy = M.MAIN - r
    stations = [(z, M.MAIN - t, M.MAIN) for z in (4.78, 5.4, 6.0, 6.6, 7.1, z0 - 0.06)]
    for phi in (90, 65, 40, 18):                # the bullnose: a half round in the plate's section
        a = math.radians(phi)
        stations.append((z0 + r * math.cos(a), cy - r * math.sin(a), cy + r * math.sin(a)))
    rings = []
    for z, y0, y1 in stations:
        h = M.foredeck_half(z) + 0.03
        rings.append([Vector((-h, y0, z)), Vector((h, y0, z)), Vector((h, y1, z)), Vector((-h, y1, z))])
    return {'deck': loft(rings)}


def walkway():
    """The walkway's tread and its rails: {paint: bmesh}."""
    deck = M.ROOF + M.ROOF_PLATE
    treads = []
    for x0, z0, x1, z1 in M.WALKWAY:
        treads.append(kit.box(abs(x1 - x0), 0.045, abs(z1 - z0), at=((x0 + x1) / 2, deck + 0.0175, (z0 + z1) / 2), bevel=0.008))
    r1, r2 = M.WALKWAY
    outer = [(r1[2], r1[1]), (r1[2], r1[3]), (r2[0] + 0.02, r2[3])]    # along the walkway's aft and port edges
    inner = [(r1[0], r1[1]), (r1[0], r2[1]), (r2[0] + 0.02, r2[1])]
    rails, posts = [], []
    top = deck + 0.04 + 0.95
    for line in (outer, inner):
        for hy in (top, deck + 0.04 + 0.5):
            rails.append(kit.tube([(x, hy, z) for x, z in line], 0.019, segments=8, steps=1))
        for (ax, az), (bx, bz) in zip(line, line[1:]):
            n = max(1, round(math.hypot(bx - ax, bz - az) / 0.9))
            for k in range(n + (1 if (bx, bz) == line[-1] else 0)):
                t = k / n
                px, pz = ax + (bx - ax) * t, az + (bz - az) * t
                posts.append(kit.tube([(px, deck + 0.02, pz), (px, top + 0.01, pz)], 0.017, segments=8, steps=1))
    return {'tread': kit.join(*treads), 'rail': kit.join(*rails, *posts)}


def mast():
    """The mast: bolted base flange, tapered tube, yard, two whips: {paint: bmesh}."""
    mx, mz = M.MAST['at']
    deck = M.ROOF + M.ROOF_PLATE
    ring = kit.lathe([(0.05, 0.0), (0.17, 0.0), (0.17, 0.026), (0.155, 0.04), (0.05, 0.04)], 12, closed=True)
    kit.move(ring, mx, deck - 0.006, mz)
    collar = kit.cylinder(0.085, 0.12, at=(mx, deck + 0.09, mz), segments=12, bevel=0, r2=0.066)
    bolts = [kit.box(0.026, 0.016, 0.026, at=(mx + 0.125 * math.cos(math.pi / 4 + k * math.pi / 2), deck + 0.04, mz + 0.125 * math.sin(math.pi / 4 + k * math.pi / 2)), bevel=0) for k in range(4)]
    base = kit.join(ring, collar, *bolts)
    tube = kit.cylinder(0.06, M.MAST['high'], at=(mx, deck + M.MAST['high'] / 2, mz), segments=12, bevel=0, r2=0.04)
    yy = deck + M.MAST['yard']
    yard = kit.tube([(mx - M.MAST['half'], yy, mz), (mx + M.MAST['half'], yy, mz)], 0.022, segments=10, steps=1)
    clamp = kit.cylinder(0.05, 0.09, at=(mx, yy, mz), segments=12, bevel=0)
    cap = kit.cylinder(0.05, 0.05, at=(mx, deck + M.MAST['high'] + 0.02, mz), segments=12, bevel=0, r2=0.03)
    base = kit.join(base, clamp, cap)
    whips = []
    for s in (1, -1):
        wbm = shipkit.antenna(M.MAST['whips'] - M.MAST['yard'], r=0.012, segments=6)
        kit.turn(wbm, 'x', -90)
        kit.move(wbm, mx + s * (M.MAST['half'] - 0.04), yy + 0.01, mz)
        whips.append(wbm)
    return {'trim': kit.join(base, tube), 'rail': kit.join(yard, *whips)}


def dish():
    """The dish: a shallow reflector with a rolled rim and a feed on a strut, on a yoke on a post."""
    dx, dz = M.DISH['at']
    deck = M.ROOF + M.ROOF_PLATE
    top = deck + M.DISH['post']
    centre = Vector((dx, top + 0.13, dz))
    face = Vector(M.DISH['faces']).normalized()
    r = M.DISH['r']
    refl = kit.lathe([(0, -0.025), (0.5 * r, 0.0), (r - 0.02, 0.055), (r + 0.025, 0.078), (r + 0.03, 0.105),
                      (r + 0.005, 0.112), (r - 0.03, 0.08), (0, 0.006)], 24)
    feed = [kit.cylinder(0.045, 0.07, at=(0, 0.25, 0), segments=16, bevel=0, r2=0.03)]
    for k in range(3):                          # the feed's tripod from the rim
        a = math.radians(90 + 120 * k)
        feed.append(kit.tube([(0.92 * r * math.cos(a), 0.09, 0.92 * r * math.sin(a)), (0.03 * math.cos(a), 0.23, 0.03 * math.sin(a))], 0.009, segments=6, steps=1))
    feed = kit.join(*feed)
    back = kit.lathe([(0, -0.15), (0.06, -0.14), (0.13, -0.02), (0, 0.0)], 12)
    for bm in (refl, feed, back):
        shipkit.along(bm, face)
        kit.move(bm, *centre)
    post = kit.join(kit.cylinder(0.09, 0.025, at=(dx, deck + 0.005, dz), segments=12, bevel=0),
                    kit.cylinder(0.035, M.DISH['post'], at=(dx, deck + M.DISH['post'] / 2, dz), segments=8, bevel=0.004))
    yoke = kit.join(kit.tube([(dx - 0.40, centre.y, dz), (dx - 0.40, top, dz), (dx + 0.40, top, dz), (dx + 0.40, centre.y, dz)], 0.018, segments=8, steps=1),
                    kit.tube([(dx - 0.42, centre.y, dz), (dx + 0.42, centre.y, dz)], 0.012, segments=6, steps=1))
    return {'rail': kit.join(refl, feed), 'trim': kit.join(back, post, yoke)}


def build(stand):
    stand.add('body', 'tunnel', arch_slab())
    for paint, bm in well().items():
        stand.add('body', paint, bm)
    beams, ribs, strips = [], [], []
    for z in M.BEAMS:
        beams += beam_at(z, 0.75 if z in (0.0, 1.5) else None)
        for side in (1, -1):
            rb, st = rib_at(z, side)
            ribs.append(rb)
            strips.append(st)
    stand.add('body', 'trim', kit.join(*beams, *ribs))
    stand.add('body', 'lamp_strip', kit.join(*strips))
    house, lens = lamps()
    stand.add('body', 'bezel', house)
    stand.add('body', 'lamp_belly', lens)
    for paint, bm in faces().items():
        stand.add('body', paint, bm)
    stand.add('body', 'deck', kit.box(2 * (W0 + SINK), 0.045, M.BRIDGE_FORE - M.BRIDGE_AFT + 0.04,
                                      at=(0, M.ROOF + M.ROOF_PLATE - 0.0225, (M.BRIDGE_FORE + M.BRIDGE_AFT) / 2), bevel=0.012))
    for paint, bm in foredeck().items():
        stand.add('body', paint, bm)
    for part in (walkway(), mast(), dish()):
        for paint, bm in part.items():
            stand.add('body', paint, bm)
