# The Halo's canopy and landing gear for its Blender hull: the moving parts. The one-seat canopy shell
# (node canopy, turning about measures.CANOPY['hinge'] on its back lower edge) as a thin smooth glass
# bubble set into a dark frame (rails, glass-edge rails, two windscreen posts, bow and aft arches,
# fasteners along the bow), a metal back and sill band in hull white, the back lined in quilt set
# back behind the aft arch so only the dark frame meets the glass, latch hooks,
# a grab handle, two mirrors and two hinge arms; on body the hinge's knuckle rod with its brackets
# and the knuckle for the code-built stay's foot. The nose leg (node gear_nose): a stepped sleeve (an
# upper housing 1.5 times the lower's radius, tapering) with a trunnion up in the well, a gland, a bright piston, scissor torque links, a forged fork and axle,
# twin treaded tyres on dished hubs, two drag braces on lugs, a hydraulic line clipped down the
# sleeve and the two well doors hung open on arms, curved to the belly with an inner pan. The two ring legs (gear_port, gear_starboard): a
# trunnion housing (a flange curved to the ring's skin, bolted, two cheeks and a pin along z), a raked
# strut, gland and oleo, a brace with a clevis at each end to a lug on the ring's outer skin, and a
# formed steel skid shoe (a channel 50 mm thick with turned-up side flanges, curled toe and heel, a
# deep centre rib) on a forked pivot.
# Frame: the contract's, metres, +z the nose, +y up, +x port, deck y = 0; every piece is built in
# place round its node's pivot.
#
# For the page:
# - paint 'glass' is the canopy's glazing alone: one closed 10 mm shell from the windscreen's foot
#   (z 3.55) to the aft arch (z 0.65), 1.38 rad each way from the top; draw it see-through. Nothing
#   of this part stands inside the shell's volume but the latch hooks at the rails, the grab handle
#   under the bow's top (y 7.40, z 2.10) and the mirrors at the bow's sides.
# - paint 'quilt' is the canopy's lining alone (inside the metal back, z 0.10 to about 0.55, no
#   more): canopy.js drawings().quilt as a tile.
# - paint 'shoe' is the two skid shoes alone, 1.9 m along z centred on z -3.40 at x +-5.10, top
#   faces left clean for ring.js shoeDrawing (along the shoe). Its UVs are the kit's planar ones (x, z
#   in metres on the top faces): stand.add lays them, so v 0 heel to 1 toe is the page's to map.
# - the stay's foot knuckle on body at measures.STAY['foot'] (-0.54, 6.83, 0.60), pin along x.
# - the nose wheels' axle at (0, 0.30, 5.20) along x; the ring legs' foot pivots at (+-5.10, 0.24,
#   -3.40), pins along x.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
HX, HY, HZ = M.CANOPY['hinge']
SH = M.SHELL
LAST = len(SH) - 1
SIDE = M.GLASS_SIDE
DOWN = math.pi / 2
AFT = 6                                                    # the aft arch's section
BOW = 3


###############
# Small shapes
###############

def solid(rings, cap=True):
    """A closed solid through rings of points (each a closed loop, all the same count), capped at
    both ends; normals put outward."""
    bm = bmesh.new()
    vs = [[bm.verts.new(Vector(p)) for p in r] for r in rings]
    n = len(rings[0])
    for a, b in zip(vs, vs[1:]):
        for j in range(n):
            bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
    if cap:
        bm.faces.new(vs[0])
        bm.faces.new(list(reversed(vs[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def grid_solid(pt, ni, nj, o_out, o_in):
    """A closed slab between two offsets of a surface pt(a, b, off), a and b in 0..1 on ni by nj faces."""
    bm = bmesh.new()
    O = [[bm.verts.new(pt(i / ni, j / nj, o_out)) for j in range(nj + 1)] for i in range(ni + 1)]
    I = [[bm.verts.new(pt(i / ni, j / nj, o_in)) for j in range(nj + 1)] for i in range(ni + 1)]
    for i in range(ni):
        for j in range(nj):
            bm.faces.new((O[i][j], O[i + 1][j], O[i + 1][j + 1], O[i][j + 1]))
            bm.faces.new((I[i][j], I[i][j + 1], I[i + 1][j + 1], I[i + 1][j]))
    for i in range(ni):
        bm.faces.new((O[i][0], I[i][0], I[i + 1][0], O[i + 1][0]))
        bm.faces.new((O[i][nj], O[i + 1][nj], I[i + 1][nj], I[i][nj]))
    for j in range(nj):
        bm.faces.new((O[0][j], O[0][j + 1], I[0][j + 1], I[0][j]))
        bm.faces.new((O[ni][j], I[ni][j], I[ni][j + 1], O[ni][j + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def section(points, frame_o, u, v):
    return [frame_o + u * a + v * b for a, b in points]


def sweep(path, shape, up=(0, 1, 0)):
    """A bar along path (points), its section shape [(across, up)] in the plane square to the path."""
    path = [Vector(p) for p in path]
    rings = []
    for i, p in enumerate(path):
        d = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        across = d.cross(Vector(up))
        if across.length < 1e-6:
            across = d.cross(Vector((0, 0, 1)))
        across.normalize()
        upv = across.cross(d).normalized()
        rings.append(section(shape, p, across, upv))
    return solid(rings)


def rrect(w, h, c):
    """A chamfered rectangle's corners, w across and h up, centred, corners cut c."""
    a, b = w / 2, h / 2
    return [(-a + c, -b), (a - c, -b), (a, -b + c), (a, b - c), (a - c, b), (-a + c, b), (-a, b - c), (-a, -b + c)]


def rod(p0, p1, r, seg=12, bevel=None):
    """A round bar from p0 to p1, its ends chamfered by bevel (none: square ends, n-gon caps)."""
    p0, p1 = Vector(p0), Vector(p1)
    d = (p1 - p0).normalized()
    u = d.orthogonal().normalized()
    v = d.cross(u)
    circle = lambda c, rr: [c + (u * math.cos(k * TAU / seg) + v * math.sin(k * TAU / seg)) * rr for k in range(seg)]
    ch = min(bevel or 0.0, r * 0.4, (p1 - p0).length * 0.3)
    if ch > 0:
        return solid([circle(p0, r - ch), circle(p0 + d * ch, r), circle(p1 - d * ch, r), circle(p1, r - ch)])
    return solid([circle(p0, r), circle(p1, r)])


def disc(r, h, at, axis, seg=16, bevel=0.003):
    """A short cylinder r round, h long along axis ('x', 'y' or 'z'), centred on at."""
    a = Vector({'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}[axis]) * (h / 2)
    return rod(Vector(at) - a, Vector(at) + a, r, seg, bevel)


def lug(points, thick, x, bevel=0.0):
    """A plate cut to a side outline (z, y), thick along x, centred on x."""
    bm = kit.extrude(points, thick, bevel=bevel, plane='zy')
    lo, hi = kit.bounds(bm)
    kit.move(bm, x=x - (lo[0] + hi[0]) / 2)
    return bm


def arc(cz, cy, r, a0, a1, n):
    return [(cz + r * math.cos(a0 + (a1 - a0) * k / n), cy + r * math.sin(a0 + (a1 - a0) * k / n)) for k in range(n + 1)]


def hexhead(r, h, at, nrm):
    """A hexagonal bolt head standing h along nrm from at (sunk 2 mm)."""
    ring0 = [(r * math.cos(k * TAU / 6), r * math.sin(k * TAU / 6)) for k in range(6)]
    n = Vector(nrm).normalized()
    u = n.orthogonal().normalized()
    v = n.cross(u)
    base = Vector(at) - n * 0.002
    return solid([[base + u * a + v * b for a, b in ring0], [base + n * (h + 0.002) + u * a + v * b for a, b in ring0]])


def link_outline(a, b, wa, wb, n=4):
    """A forged link's side outline (z, y) from pin a to pin b: rounded eyes wa and wb wide, waisted."""
    az, ay = a
    bz, by = b
    d = math.atan2(by - ay, bz - az)
    pts = []
    for k in range(n + 1):
        q = d + math.pi / 2 + math.pi * k / n
        pts.append((az + wa / 2 * math.cos(q), ay + wa / 2 * math.sin(q)))
    for k in range(n + 1):
        q = d - math.pi / 2 + math.pi * k / n
        pts.append((bz + wb / 2 * math.cos(q), by + wb / 2 * math.sin(q)))
    return pts


def mirrored(bm):
    out = kit.copy(bm)
    kit.mirror(out, 'x')
    return out


###############
# The canopy shell's surface
###############

def _cat(p0, p1, p2, p3, t):
    return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)


def ring(s):
    """The section at s (a section index, may fall between): (z from the hinge, half-width, height, n),
    smooth through the sections."""
    s = max(0.0, min(LAST, s))
    i = min(LAST - 1, int(s))
    k = s - i
    P = [SH[max(0, min(LAST, i + d))] for d in (-1, 0, 1, 2)]
    return tuple(_cat(P[0][c], P[1][c], P[2][c], P[3][c], k) for c in range(4))


def _raw(s, t):
    z, w, h, n = ring(s)
    st, ct = math.sin(t), math.cos(t)
    x = math.copysign(abs(st) ** (2 / n), st) * w
    y = max(0.0, math.copysign(abs(ct) ** (2 / n), ct) * h)
    return Vector((HX + x, HY + y, HZ + z))


def normal(s, t):
    e = 1e-3
    along = _raw(s - e, t) - _raw(s + e, t)                # toward the nose
    rnd = _raw(s, t + e) - _raw(s, t - e)
    n = rnd.cross(along)
    if n.length < 1e-9:
        return Vector((0, 1, 0))
    n.normalize()
    p = _raw(s, t)
    if n.dot(Vector((p.x - HX, p.y - HY + 0.3, 0))) < 0:
        n = -n
    return n


def surf(s, t, off=0.0):
    p = _raw(s, t)
    return p + normal(s, t) * off if off else p


def ds_per_m(s):
    e = 1e-3
    return 2 * e / (_raw(s + e, 0.0) - _raw(s - e, 0.0)).length


def dt_per_m(s, t):
    e = 1e-3
    return 2 * e / max(1e-4, (_raw(s, t + e) - _raw(s, t - e)).length)


def patch(s0, s1, t0, t1, ns, nt, o_out, o_in):
    return grid_solid(lambda a, b, off: surf(s0 + (s1 - s0) * a, t0 + (t1 - t0) * b, off), ns, nt, o_out, o_in)


def band_t(s0, s1, t, half, ns, o_out, o_in):
    """A frame member along s at angle t, half metres either side of it round the section."""
    def pt(a, b, off):
        s = s0 + (s1 - s0) * a
        dt = half * dt_per_m(s, t)
        return surf(s, t - dt + 2 * dt * b, off)
    return grid_solid(pt, ns, 1, o_out, o_in)


def band_s(s, t0, t1, half, nt, o_out, o_in):
    """A frame member round the section at s, from t0 to t1, half metres either side along the shell."""
    d = half * ds_per_m(s)
    return grid_solid(lambda a, b, off: surf(s - d + 2 * d * b, t0 + (t1 - t0) * a, off), nt, 1, o_out, o_in)


def canopy(stand):
    add = lambda paint, bm: stand.add('canopy', paint, bm)
    G_OUT, G_IN = 0.005, -0.005                                      # the glass: 10 mm
    F_OUT, F_IN = 0.013, -0.017                                      # the frame stands either side of it
    # The glazing: one smooth bubble from the windscreen's foot to the aft arch.
    add('glass', patch(0.0, AFT, -SIDE, SIDE, 18, 16, G_OUT, G_IN))
    # The frame, the glass set into it.
    for t in (SIDE, -SIDE):                                          # the glass-edge rails over the sill band
        add('dark', band_t(0.0, AFT + 0.1, t, 0.025, 7, F_OUT, F_IN))
    for t in (0.78, -0.78):                                          # the windscreen posts, leaning out in a V
        add('dark', band_t(0.0, BOW, t, 0.02, 4, F_OUT, F_IN))
    add('dark', band_s(BOW, -DOWN, DOWN, 0.0425, 12, F_OUT + 0.012, F_IN - 0.008))   # the bow arch
    add('dark', band_s(AFT, -DOWN, DOWN, 0.03, 12, F_OUT + 0.008, F_IN - 0.006))     # the aft arch
    add('dark', band_s(0.04, -SIDE - 0.05, SIDE + 0.05, 0.025, 8, F_OUT, F_IN))     # the windscreen's foot
    for side in (1, -1):                                             # the rails on the sill
        path = []
        for k in range(7):
            s = LAST * k / 6
            z, w, h, n = ring(s)
            path.append((side * (w + 0.004), HY + 0.019, HZ + z))
        add('dark', sweep(path, [(-0.023, -0.018), (0.023, -0.018), (0.019, 0.018), (-0.019, 0.018)]))
    # Fasteners along the bow arch.
    for k in range(5):
        t = -1.1 + 2.2 * k / 4
        add('steel', button(surf(BOW, t, F_OUT + 0.012), normal(BOW, t), r=0.0085, h=0.005))
    # The metal back and the sill band in hull white, lined in quilt 15 mm inboard.
    # The lining is set back behind the aft arch's inner flange and kept off the sill band, so
    # only the dark frame meets the glass when the shell is seen through.
    add('hull', patch(AFT, LAST, -DOWN, DOWN, 2, 8, 0.004, -0.016))
    add('quilt', patch(AFT + 0.25, LAST - 0.05, -SIDE + 0.12, SIDE - 0.12, 1, 8, -0.021, -0.033))
    for t0, t1 in ((SIDE, DOWN), (-DOWN, -SIDE)):
        add('hull', patch(0.0, AFT + 0.05, t0, t1, 7, 1, 0.004, -0.016))
    # Latch hooks inside each rail.
    for side in (1, -1):
        for zh in (1.0, 2.5):
            z, w, h, n = ring(_s_at(zh))
            hook = lug([(-0.03, -0.012), (0.03, -0.012), (0.03, 0.035), (0.0, 0.045), (0.0, 0.022), (-0.03, 0.008)], 0.016, 0)
            kit.move(hook, x=side * (w - 0.045), y=HY + 0.01, z=HZ + zh)
            add('steel', hook)
    # The grab handle under the bow's top.
    top = surf(BOW, 0.0, F_IN - 0.008)
    hy = top.y - 0.045
    pts = [(-0.11, top.y), (-0.09, hy), (0.09, hy), (0.11, top.y)]
    add('gear', sweep([(x, y, top.z) for x, y in pts], rrect(0.016, 0.016, 0.004), up=(0, 0, 1)))
    # Two small mirrors on the bow's sides, inside.
    for side in (1, -1):
        p = surf(BOW, side * 1.05, F_IN - 0.01)
        housing = kit.box(0.075, 0.045, 0.022, at=(0, 0, 0), bevel=0.0)
        kit.turn(housing, 'y', side * 25)
        kit.move(housing, p.x - side * 0.03, p.y - 0.03, p.z - 0.02)
        add('dark', housing)
        glass = kit.box(0.062, 0.034, 0.004, at=(0, 0, 0), bevel=0.0)
        kit.turn(glass, 'y', side * 25)
        kit.move(glass, p.x - side * 0.03 - side * 0.004, p.y - 0.03, p.z - 0.032)
        add('chrome', glass)
    # Two hinge arms from the back down to the hinge line.
    for side in (1, -1):
        z0 = HZ
        outline = [(z0, HY - 0.012), (z0 + 0.05, HY + 0.02), (z0 + 0.30, HY + 0.20), (z0 + 0.42, HY + 0.29), (z0 + 0.38, HY + 0.34), (z0 + 0.24, HY + 0.25), (z0 - 0.02, HY + 0.05)]
        add('steel', lug([(p[0], p[1]) for p in outline], 0.03, side * 0.43))
        add('steel', disc(0.034, 0.05, (side * 0.43, HY + 0.015, HZ), 'x', seg=8, bevel=0.0))


def _s_at(zh):
    """The section index where the shell is zh ahead of the hinge."""
    lo, hi = 0.0, float(LAST)
    for _ in range(40):
        mid = (lo + hi) / 2
        if ring(mid)[0] > zh:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def hinge_body(stand):
    add = lambda paint, bm: stand.add('body', paint, bm)
    add('steel', rod((-0.5, HY + 0.015, HZ), (0.5, HY + 0.015, HZ), 0.02, seg=10))
    for side in (1, -1):                                             # a bracket each side, bolted to the sill
        add('gear', lug([(HZ - 0.07, HY - 0.01), (HZ + 0.07, HY - 0.01), (HZ + 0.05, HY + 0.02), (HZ + 0.025, HY + 0.045), (HZ - 0.025, HY + 0.045), (HZ - 0.05, HY + 0.02)], 0.03, side * 0.49))
    fx, fy, fz = M.STAY['foot']
    add('gear', lug([(fz - 0.05, HY - 0.01), (fz + 0.05, HY - 0.01), (fz + 0.03, fy + 0.03), (fz - 0.03, fy + 0.03)], 0.04, fx))
    add('steel', disc(0.014, 0.06, (fx, fy, fz), 'x', seg=8, bevel=0.0))


###############
# The nose leg
###############

def tyre(at, r_out, width, seg=28):
    """A treaded tyre round the x axis at at: a torus whose section has a crown, two grooves and
    rounded shoulders, its bead seated on the hub."""
    hw = width / 2
    rb = r_out - 0.13                                                # the bead
    prof = [(rb, -hw * 0.80), (r_out - 0.05, -hw), (r_out - 0.012, -hw * 0.92), (r_out, -hw * 0.62),
            (r_out, -hw * 0.30), (r_out - 0.012, -hw * 0.22), (r_out - 0.012, -hw * 0.08), (r_out, 0.0),
            (r_out, hw * 0.08), (r_out - 0.012, hw * 0.08), (r_out - 0.012, hw * 0.22), (r_out, hw * 0.30), (r_out, hw * 0.62),
            (r_out - 0.012, hw * 0.92), (r_out - 0.05, hw), (rb, hw * 0.80)]
    prof = [(rb, -hw * 0.80), (r_out - 0.04, -hw), (r_out, -hw * 0.55), (r_out - 0.014, -hw * 0.25),
            (r_out - 0.014, hw * 0.25), (r_out, hw * 0.55), (r_out - 0.04, hw), (rb, hw * 0.80)]   # two treads either side of a groove
    bm = kit.lathe(list(reversed(prof)), segments=seg, closed=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    kit.turn(bm, 'z', 90)
    kit.move(bm, *at)
    return bm


def hub(at, r, width, out, seg=24):
    """A dished hub round x: rim lips at the bead, a web dished in to a boss; out is +1 or -1, the
    side the dish faces."""
    hw = width / 2
    prof = [(0.0, -hw * 0.3), (r + 0.012, -hw * 0.82),
            (r + 0.012, hw * 0.82), (r - 0.03, hw * 0.05), (0.0, hw * 0.60)]
    bm = kit.lathe(prof, segments=seg)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    kit.turn(bm, 'z', -90 * out)
    kit.move(bm, *at)
    return bm


def nose_leg(stand):
    add = lambda paint, bm: stand.add('gear_nose', paint, bm)
    zc = M.NOSE_GEAR['at'][1]
    S = M.NOSE_STRUT
    r_s = 0.105
    top_y = 5.93
    r_u = 1.5 * r_s                                                  # the upper housing, tapering to the piston housing
    sleeve = kit.lathe([(0.0, S['collar']), (r_s, S['collar']), (r_s, 3.95), (r_u - 0.012, 4.55), (r_u, 4.62),
                        (r_u, top_y), (0.0, top_y)], segments=16)
    bmesh.ops.remove_doubles(sleeve, verts=sleeve.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(sleeve, faces=sleeve.faces)
    kit.move(sleeve, z=zc)
    add('gear', sleeve)
    add('gear', rod((-0.19, 5.70, zc), (0.19, 5.70, zc), 0.055, seg=12))   # the trunnion in the well
    add('gear', disc(0.135, 0.15, (0, S['brace'], zc), 'y', seg=16, bevel=0.0))     # the brace collar
    add('dark', disc(0.128, 0.11, (0, S['collar'] - 0.03, zc), 'y', seg=16, bevel=0.0))   # the gland
    add('chrome', disc(S['piston'], S['collar'] - S['fork'] - 0.08, (0, (S['collar'] + S['fork'] + 0.08) / 2, zc), 'y', seg=16, bevel=0.0))
    # The forged fork: a crown on the piston's foot and a yoke round the axle.
    add('gear', disc(0.09, 0.08, (0, S['fork'] + 0.06, zc), 'y', seg=12, bevel=0.0))
    yoke = [(zc - 0.075, S['fork'] + 0.05), (zc - 0.06, 0.30)] + arc(zc, 0.30, 0.06, math.pi, 2 * math.pi, 5)[1:] + [(zc + 0.075, S['fork'] + 0.05), (zc + 0.05, S['fork'] + 0.09), (zc - 0.05, S['fork'] + 0.09)]
    add('gear', lug(yoke, 0.13, 0.0))
    tr = M.NOSE_GEAR['track'] / 2
    wy = M.NOSE_GEAR['wheel']
    add('steel', rod((-tr - 0.07, wy, zc), (tr + 0.07, wy, zc), 0.028, seg=8, bevel=0.0))    # the axle
    for side in (1, -1):
        add('tyre', tyre((side * tr, wy, zc), wy, S['tyre'], seg=24))
        add('gear', hub((side * tr, wy, zc), 0.155, S['tyre'] * 0.95, side, seg=24))
        add('chrome', disc(0.042, 0.03, (side * (tr + 0.065), wy, zc), 'x', seg=8, bevel=0.0))
    # Torque links ahead of the strut: two scissor arms with pins.
    knee = (zc + 0.26, 1.08)
    up_pin = (zc + 0.10, S['collar'] - 0.12)
    lo_pin = (zc + 0.08, S['fork'] + 0.10)
    for (a, b, xs) in ((up_pin, knee, (-0.034, 0.034)), (knee, lo_pin, (0.0,))):
        for x in xs:                                                 # the upper link a fork round the lower
            add('gear', lug(link_outline(a, b, 0.045, 0.032), 0.03, x))
    for z, y, w in ((up_pin[0], up_pin[1], 0.12), (knee[0], knee[1], 0.11), (lo_pin[0], lo_pin[1], 0.12)):
        add('steel', disc(0.02, w, (0, y, z), 'x', seg=8, bevel=0.0))
    for z, y in (up_pin, lo_pin):                                   # the lugs the pins sit in
        add('gear', kit.box(0.08, 0.06, 0.09, at=(0, y, z - 0.04), bevel=0.0))
    # Drag braces from the brace collar raked back to lugs on the belly.
    for side in (1, -1):
        foot = Vector((side * 0.12, S['brace'] + 0.02, zc - 0.07))
        head = Vector((side * 0.18, 5.62, 4.45))
        add('gear', rod(foot, head, 0.04, seg=10, bevel=0.0))
        for dx in (-0.032, 0.032):                                   # the clevis on the brace collar
            add('gear', lug([(zc - 0.03, S['brace'] - 0.04), (zc - 0.02, S['brace'] + 0.07), (zc - 0.10, S['brace'] + 0.06), (zc - 0.12, S['brace'] - 0.01)], 0.018, side * 0.12 + dx))
        add('steel', disc(0.016, 0.09, (side * 0.12, S['brace'] + 0.02, zc - 0.07), 'x', seg=6, bevel=0.0))
        add('gear', lug([(4.37, 5.70), (4.53, 5.70), (4.50, 5.60), (4.40, 5.60)], 0.06, side * 0.18))
        add('steel', disc(0.016, 0.09, (side * 0.18, 5.63, 4.45), 'x', seg=6, bevel=0.0))
    # A hydraulic line clipped down the sleeve's port side into the gland.
    run = shipkit.pipe_run([(0.13, 5.80, zc - 0.02), (0.125, 4.2, zc - 0.03), (0.125, 2.2, zc - 0.03), (0.11, S['collar'] + 0.06, zc - 0.03)], 0.013, clamp_every=2.4, segments=6, steps=1)
    add('dark', run['pipe'])
    add('steel', run['clamps'])
    # The well doors hung open either side: each curved to the belly's section, an inner pan, a red
    # lower edge, on two arms.
    w0, w1 = M.NOSE_GEAR['well']
    half = M.NOSE_GEAR['half']
    rb = M.AXIS - M.NOSE_GEAR['top']                                  # the belly's radius over the well
    th_h = math.asin(half / rb)
    for side in (1, -1):
        H = (side * half, M.AXIS - rb * math.cos(th_h))
        def spot(th, r, side=side, H=H):
            x, y = side * r * math.sin(th), M.AXIS - r * math.cos(th)
            c = (side * rb * math.sin(0.0) - H[0], M.AXIS - rb - H[1])
            want = math.atan2(-math.cos(math.radians(8)), side * math.sin(math.radians(8)))
            turn = want - math.atan2(c[1], c[0])
            dx, dy = x - H[0], y - H[1]
            return (H[0] + dx * math.cos(turn) - dy * math.sin(turn), H[1] + dx * math.sin(turn) + dy * math.cos(turn))
        def leaf(t0, t1, r0, r1, za, zb, n):
            rings = []
            for k in range(n + 1):
                th = t0 + (t1 - t0) * k / n
                (xo, yo), (xi, yi) = spot(th, r0), spot(th, r1)
                rings.append([(xo, yo, za), (xo, yo, zb), (xi, yi, zb), (xi, yi, za)])
            return solid(rings)
        add('hull', leaf(0.025, th_h, rb + 0.002, rb - 0.016, w0 + 0.02, w1 - 0.02, 4))
        add('red', leaf(0.0, 0.025, rb + 0.003, rb - 0.017, w0 + 0.019, w1 - 0.019, 1))
        add('gear', leaf(0.06, th_h - 0.07, rb - 0.015, rb - 0.034, w0 + 0.10, w1 - 0.10, 2))   # the inner pan
        mid = spot(th_h * 0.45, rb - 0.03)
        for z in (w0 + 0.22, w1 - 0.22):
            add('steel', rod((side * 0.15, 5.70, z), (mid[0], mid[1], z), 0.016, seg=6, bevel=0.0))


###############
# The ring legs
###############

def button(at, nrm, r=0.012, h=0.008):
    """A domed bolt head: a low six-sided cone standing h along nrm from at (sunk 2 mm)."""
    n = Vector(nrm).normalized()
    u = n.orthogonal().normalized()
    v = n.cross(u)
    base = Vector(at) - n * 0.002
    bm = bmesh.new()
    ring0 = [bm.verts.new(base + (u * math.cos(k * TAU / 6) + v * math.sin(k * TAU / 6)) * r) for k in range(6)]
    tip = bm.verts.new(base + n * (h + 0.002))
    for k in range(6):
        bm.faces.new((ring0[k], ring0[(k + 1) % 6], tip))
    bm.faces.new(list(reversed(ring0)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def rod_end(add, pin, toward, gap, sec=0.024, nut=0.036):
    """A forked rod end on a pin along z at pin: two forged cheeks either side of the lug, a threaded
    neck running toward the brace's body, a lock nut on the neck."""
    pin, toward = Vector(pin), Vector(toward)
    d = (toward - pin).normalized()
    p = d.cross(Vector((0, 0, 1))).normalized()
    eye = [(-0.045, 0.0), (-0.03, 0.038), (0.10, 0.03), (0.10, -0.03), (-0.03, -0.038)]
    for dz in (-gap, gap):
        add('gear', solid([[pin + d * u + p * w + Vector((0, 0, dz + h)) for u, w in eye] for h in (-0.009, 0.009)]))
    add('steel', rod(pin + d * 0.08, pin + d * 0.20, sec, seg=6))   # the threaded neck
    add('dark', hexhead(nut, 0.022, pin + d * 0.13, d))              # the lock nut


def ring_leg(stand, node, sx):
    add = lambda paint, bm: stand.add(node, paint, bm)
    rx, ry, rz = M.RING_GEAR['root']
    R = Vector((sx * rx, ry, rz))
    F = Vector((sx * 5.10, 0.24, rz))
    d = F - R
    dn = d.normalized()
    nrm = Vector((R.x, R.y - M.AXIS, 0)).normalized()
    tng = Vector((nrm.y, -nrm.x, 0))
    Z = Vector((0, 0, 1))
    # Hinge housing: a forged base flange 40 mm proud, chamfered, bolted at its corners and along
    # both long edges; two forged trunnion cheeks 0.12 thick with filleted feet; a 0.07 pin with a
    # nut at each end.
    c = 0.014
    def fl_ring(z, shrink):
        a, lo, hi = 0.17 - shrink, -0.012, 0.04 - shrink
        sec = [(-a + c, lo), (a - c, lo), (a, lo + c), (a, hi - c), (a - c, hi), (-a + c, hi), (-a, hi - c), (-a, lo + c)]
        return [R + tng * u + nrm * v + Z * (z - rz) for u, v in sec]
    add('gear', solid([fl_ring(rz - 0.40, c), fl_ring(rz - 0.40 + c, 0.0), fl_ring(rz + 0.40 - c, 0.0), fl_ring(rz + 0.40, c)]))
    for u in (-0.135, 0.135):
        for dz in (-0.36, 0.36):
            add('steel', button(R + tng * u + nrm * 0.04 + Z * dz, nrm, r=0.014, h=0.01))
    cheek = [(-0.17, -0.02), (0.17, -0.02), (0.125, 0.02)] + [(0.10 * math.cos(q), 0.10 * math.sin(q)) for q in (0.42, 1.12, 2.02, 2.72)] + [(-0.125, 0.02)]
    for dz in (-0.27, 0.27):
        add('gear', solid([[R + tng * u + nrm * v + Z * (dz + h) for u, v in cheek] for h in (-0.06, 0.06)]))
    add('steel', disc(0.07, 0.68, tuple(R), 'z', seg=10, bevel=0.0))
    for dz in (-0.345, 0.345):                                     # the pin's nuts
        add('dark', button(R + Z * (dz - math.copysign(0.012, dz)), Z * math.copysign(1, dz), r=0.075, h=0.03))
    # Strut, gland, oleo: round enough to read round.
    P62 = R + d * 0.62
    add('gear', rod(R, P62, 0.11, seg=14))
    add('dark', rod(P62 - dn * 0.05, P62 + dn * 0.07, 0.128, seg=14))
    ofoot = F - dn * 0.16
    add('chrome', rod(P62, ofoot, 0.072, seg=12))
    # The forked foot: a crown and two cheeks on a pin along x.
    add('gear', rod(ofoot - dn * 0.02, ofoot + dn * 0.06, 0.09, seg=12))
    for dx in (-0.055, 0.055):
        cheek = [(rz - 0.06, 0.34), (rz + 0.06, 0.34), (rz + 0.05, 0.22), (rz, 0.19), (rz - 0.05, 0.22)]
        add('gear', lug(cheek, 0.02, F.x + dx))
    add('steel', disc(0.022, 0.16, tuple(F), 'x', seg=6, bevel=0.0))
    # Brace from 40 % down the strut to a lug on the ring's outer skin: a forked rod end with a
    # threaded neck and lock nut at each pin, the skin lug on a bolted base plate.
    a = math.pi - M.RING_BRACE
    B = Vector((sx * 4.50 * math.sin(a), M.AXIS + 4.50 * math.cos(a), rz))
    P40 = R + d * 0.40
    bn = Vector((B.x, B.y - M.AXIS, 0)).normalized()
    bt = Vector((bn.y, -bn.x, 0))
    base = B
    B = B + bn * 0.07                                                # the brace's pin, up off the skin on its lug
    bd = (P40 - B).normalized()
    cl = P40 - bd * 0.13                                             # the pin on the strut's collar
    add('gear', rod(B + bd * 0.19, cl - bd * 0.19, 0.05, seg=12))
    rod_end(add, B, cl, 0.031)
    rod_end(add, cl, B, 0.031)
    plate = [base + bt * u + bn * v for u, v in ((-0.11, -0.01), (0.11, -0.01), (0.11, 0.02), (-0.11, 0.02))]
    add('gear', solid([[p + Z * h for p in plate] for h in (-0.07, 0.07)]))
    for u in (-0.08, 0.08):
        add('steel', button(base + bt * u + bn * 0.02, bn, r=0.012, h=0.008))
    tongue = [(-0.06, 0.0), (0.06, 0.0), (0.035, 0.07), (0.0, 0.11), (-0.035, 0.07)]
    add('gear', solid([[base + bt * u + bn * v + Z * h for u, v in tongue] for h in (-0.02, 0.02)]))
    add('steel', disc(0.018, 0.10, tuple(B), 'z', seg=6, bevel=0.0))
    add('gear', rod(R + d * 0.37, R + d * 0.43, 0.13, seg=14))                  # the collar
    cp = bd.cross(Z).normalized()
    ctg = [(0.0, -0.05), (0.0, 0.05), (-0.13, 0.03), (-0.15, 0.0), (-0.13, -0.03)]
    add('gear', solid([[cl - bd * 0.0 + bd * (u - 0.0) * -1 + cp * w + Z * h for u, w in ctg] for h in (-0.02, 0.02)]))
    add('steel', disc(0.018, 0.10, tuple(cl), 'z', seg=6, bevel=0.0))
    # The skid shoe: a formed runner with toe and heel curled up, a rib, a bracket, a wear strip.
    L, W, H = M.RING_GEAR['shoe']
    th = 0.05
    rc, ang = 0.175, math.radians(70)
    flat = L / 2 - rc * math.sin(ang)
    path = []
    for k in range(3, 0, -1):
        q = ang * k / 3
        path.append((-flat - rc * math.sin(q), rc * (1 - math.cos(q))))
    path += [(-flat, 0.0), (flat, 0.0)]
    for k in range(1, 4):
        q = ang * k / 3
        path.append((flat + rc * math.sin(q), rc * (1 - math.cos(q))))
    pts = [(F.x, y + th / 2 + 0.002, rz + z) for z, y in path]
    add('shoe', _shoe(pts, W, th))
    add('steel', kit.box(W - 0.06, 0.016, 2 * flat, at=(F.x, 0.008, rz), bevel=0.0))   # the wear strip, its foot on the deck
    rib = kit.extrude([(-flat, 0.04), (flat, 0.04), (flat - 0.30, 0.13), (-flat + 0.30, 0.13)], 0.045, bevel=0.0, plane='zy')
    kit.move(rib, x=F.x, z=rz)
    add('gear', rib)
    add('gear', lug([(rz - 0.16, 0.035), (rz + 0.16, 0.035), (rz + 0.05, 0.24), (rz - 0.05, 0.24)] , 0.07, F.x))


def _shoe(pts, w, th):
    """The runner: a chamfered flat bar swept along its curled path (in the z, y plane)."""
    rings = []
    P = [Vector(p) for p in pts]
    a, b = w / 2, th / 2
    fl, ft = 0.045, 0.02                                           # the turned-up side flanges
    sec = [(-a + 0.008, -b), (a - 0.008, -b), (a, -b + 0.008), (a, b + fl - 0.006), (a - ft, b + fl), (a - ft, b),
           (-a + ft, b), (-a + ft, b + fl), (-a, b + fl - 0.006), (-a, -b + 0.008)]
    for i, p in enumerate(P):
        dvec = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        across = Vector((1, 0, 0))
        up = across.cross(dvec)
        if up.y < 0:
            up = -up
        rings.append([p + across * a + up * b for a, b in sec])
    return solid(rings)


def build(stand):
    canopy(stand)
    hinge_body(stand)
    nose_leg(stand)
    ring_leg(stand, 'gear_port', 1)
    ring_leg(stand, 'gear_starboard', -1)
