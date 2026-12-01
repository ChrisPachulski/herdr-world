# Anvil's stern in Blender: everything aft of the ramp's sill (z -5.2). The stern's flanks and
# roof sweeping up over the ramp as a hollow 10 cm shell lined in primer with ribs, pipes and a
# lamp plate inside, the doorway's frame at the sill with its floods and hinge blocks, the ramp
# (node ramp: a stiffened plate under, cleated tread between kerbs inside), its toe plates (node
# ramp_toes), the upper door (node upper_door), the tail cone with a rounded tip, the tailplane
# with its elevator, an H-tail fin at each tip with its rudder, the tail lamp, the beacon, two
# antennas and hairline seams. Built with the ramp and upper door SHUT.
#
# Frame: the contract's: metres, +z the nose, +y up, deck y 0, +x port.
#
# For the page:
# - fin livery (flash, 04, ANVIL, AV-04): both faces of both fins, middle (x +-3.0, y 5.35,
#   z -11.52), 1.46 high by 0.64 long, facing +-x; left smooth (straight lofts, no seams)
# - olive stripe band: each flank, y 3.0 at the sill to 3.64 at z -8.2 and 3.76 by z -9.6,
#   15 cm tall, facing +-x; no seams laid below y 3.85 on the stern shell or on the cone's flanks
# - hazard edging: 8 cm strip above each flank's lower edge (the ramp's line) and down its aft
#   edge at z -8.2; smooth
# - upper door outer skin, facing aft and down; a 1.6 by 0.1 strip along its lower edge (NO STEP)
# - tailplane top at x +-1.6 between 0.3 and 0.6 of the chord (z -10.88 to -11.36, y 4.51), NO STEP
# - hinges: the ramp's knuckle row and pin lie on M.SILL's axis, the toes' on M.RAMP_LIP's, the
#   upper door's on M.UPPER_HINGE's, so each turns cleanly about its pivot
# - points: tail lamp M.TAIL_LAMP, beacon M.BEACON (lens r 0.085), floods M.FLOODS (lens faces
#   aft and down the ramp), strut brackets M.STRUT_TOP (x mirrored), jack bracket M.JACK_TOP
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

S0 = M.SILL_Z - 0.01                                        # the shell's fore ring, just aft of the body's step
S1 = M.STERN_END                                            # the shell / cone line
WALL = 0.10
SKIN = 0.05                                                 # the hull's share of the wall; the primer lining takes the rest


def closed(bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def grid_solid(top, bottom):
    """A closed solid between two grids of points (rows along one way, the same shape)."""
    bm = bmesh.new()
    a = [[bm.verts.new(p) for p in row] for row in top]
    b = [[bm.verts.new(p) for p in row] for row in bottom]
    ni, nj = len(a), len(a[0])
    for i in range(ni - 1):
        for j in range(nj - 1):
            bm.faces.new((a[i][j], a[i][j + 1], a[i + 1][j + 1], a[i + 1][j]))
            bm.faces.new((b[i][j], b[i + 1][j], b[i + 1][j + 1], b[i][j + 1]))
    for i in range(ni - 1):
        for j in (0, nj - 1):
            bm.faces.new((a[i][j], a[i + 1][j], b[i + 1][j], b[i][j]))
    for j in range(nj - 1):
        for i in (0, ni - 1):
            bm.faces.new((a[i][j], b[i][j], b[i][j + 1], a[i][j + 1]))
    return closed(bm)


def loft_rings(rings, pole_front=None, pole_back=None):
    """A closed solid through rings of points (each a closed loop, the same count)."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(rings[0])
    for r0, r1 in zip(vs, vs[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((r0[j], r0[k], r1[k], r1[j]))
    for ring, pole in ((vs[0], pole_front), (vs[-1], pole_back)):
        if pole is None:
            bm.faces.new(ring)
        else:
            p = bm.verts.new(pole)
            for j in range(n):
                bm.faces.new((ring[j], ring[(j + 1) % n], p))
    return closed(bm)


# ---------------------------------------------------------------------------------------------
# The stern's skin: the fuselage's sections, their lower flanks swept down to meet the ramp's
# edges at x +-1.6. a runs -1 (starboard edge) over the roof to 1 (port edge).

def edge_y(z):
    if z >= -8.0:
        return M.ramp_line(z) + 0.005
    k = (z + 8.0) / (S1 + 8.0)
    return M.ramp_line(-8.0) + (M.STERN_TOP - M.ramp_line(-8.0)) * k


def _edge_u(s):
    xe = min(M.RAMP_WIDE / 2, s['rx'] - 0.03)
    lo, hi = math.pi / 2, math.pi
    for _ in range(30):
        mid = (lo + hi) / 2
        if shipkit.section_point(s, mid).x > xe:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def _raw(a, z):
    s = shipkit.station_at(M.STATIONS, z)
    ue = _edge_u(s)
    u = a * ue
    p = shipkit.section_point(s, u)
    au = abs(u)
    if au > math.pi / 2:
        t = (au - math.pi / 2) / (ue - math.pi / 2)
        w = t * t * (3 - 2 * t)
        y_edge = shipkit.section_point(s, ue).y
        p.y += w * (edge_y(z) - y_edge)
    return p


def shell_point(a, z, off=0.0):
    p = _raw(a, z)
    if off:
        d = 1e-3
        q0, q1 = _raw(a - d, z), _raw(a + d, z)
        n = Vector((q0.y - q1.y, q1.x - q0.x, 0.0))
        p = p + n.normalized() * off
    return p


def span(a, b, n):
    return [a + (b - a) * k / n for k in range(n + 1)]


def stern_shell(stand):
    As = span(-1.0, 1.0, 26)
    zs_out = span(S0, -8.0, 9) + [-8.1, S1 - 0.02]
    zs_in = span(S0, -8.0, 3) + [S1 - 0.02]
    # the hull's skin: outer face fine, inner face (hidden behind the lining) coarse in z
    outer = [[shell_point(a, z) for a in As] for z in zs_out]
    inner = [[shell_point(a, z, -SKIN) for a in As] for z in zs_in]
    stand.add('body', 'hull', ragged_solid(outer, inner), smooth=40)
    # the primer lining, its face the well's wall
    Al = span(-1.0, 1.0, 16)
    zl = span(S0, -8.0, 6) + [S1 - 0.02]
    lin_out = [[shell_point(a, z, -SKIN + 0.005) for a in Al] for z in span(S0, -8.0, 2) + [S1 - 0.02]]
    lin_in = [[shell_point(a, z, -WALL) for a in Al] for z in zl]
    stand.add('body', 'primer', ragged_solid(lin_in, lin_out), smooth=40)


def ragged_solid(fine, coarse):
    """A closed solid between a fine grid (rows by z) and a coarser one with the same columns: the
    side rims are fans, the end rims quad strips."""
    bm = bmesh.new()
    a = [[bm.verts.new(p) for p in row] for row in fine]
    b = [[bm.verts.new(p) for p in row] for row in coarse]
    nj = len(a[0])
    for grid, flip in ((a, False), (b, True)):
        for i in range(len(grid) - 1):
            for j in range(nj - 1):
                f = (grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j])
                bm.faces.new(tuple(reversed(f)) if flip else f)
    for j in range(nj - 1):
        bm.faces.new((a[0][j], b[0][j], b[0][j + 1], a[0][j + 1]))
        bm.faces.new((a[-1][j], a[-1][j + 1], b[-1][j + 1], b[-1][j]))
    for j in (0, nj - 1):
        fa, fb = [row[j] for row in a], [row[j] for row in b]
        i = k = 0
        while i < len(fa) - 1 or k < len(fb) - 1:      # zip the two edges by z: no folded fans
            step_a = k == len(fb) - 1 or (i < len(fa) - 1 and fa[i + 1].co.z >= fb[k + 1].co.z)
            if step_a:
                bm.faces.new((fa[i], fa[i + 1], fb[k]))
                i += 1
            else:
                bm.faces.new((fa[i], fb[k + 1], fb[k]))
                k += 1
    return closed(bm)


def band(a0, a1, z0, z1, off0, off1, na=14):
    """A rib round the well: the wall between a0..a1, z0..z1, from off0 to off1 along its normal."""
    As = span(a0, a1, na)
    top = [[shell_point(a, z, off1) for a in As] for z in (z0, z1)]
    bot = [[shell_point(a, z, off0) for a in As] for z in (z0, z1)]
    return grid_solid(top, bot)


def well(stand):
    for z in (-5.9, -6.6, -7.4):
        stand.add('body', 'rib', band(-0.97, 0.97, z + 0.035, z - 0.035, -WALL + 0.01, -WALL - 0.05, na=10))
    # two pipe runs along the ceiling with clamps
    for x in (0.45, -0.45):
        a = math.copysign(0.13, x)
        ys = [shell_point(a, z, -WALL).y - 0.06 for z in (-5.45, -7.9)]
        y = min(ys)
        run = shipkit.pipe_run([(x, y, -5.45), (x, y, -6.7), (x, y, -7.9)], 0.028, clamp_every=1.25, segments=8, steps=2)
        stand.add('body', {'pipe': 'pipe', 'clamps': 'rib'}, run)
    # the lamp plate and its flood lens
    yc = shell_point(0.0, -6.4, -WALL).y
    stand.add('body', 'rib', kit.box(0.5, 0.05, 0.4, at=(0, yc - 0.015, -6.4), bevel=0.008))
    stand.add('body', 'flood', kit.box(0.34, 0.02, 0.22, at=(0, yc - 0.045, -6.4), bevel=0.0))
    # brackets the page hangs the struts and the jack from
    for x in (1, -1):
        p = M.STRUT_TOP
        stand.add('body', 'dark', kit.box(0.1, 0.12, 0.12, at=(x * p[0], p[1], p[2]), bevel=0.0))
    stand.add('body', 'dark', kit.box(0.16, 0.08, 0.16, at=(0, M.JACK_TOP[1] + 0.03, M.JACK_TOP[2]), bevel=0.0))


def opening_outline(inset, n_side=5, n_top=6):
    """The doorway's edge plus inset outward: up the port jamb, the cut corner, across, down."""
    h, top, low, cut = M.FRAME['half'] + inset, M.DECK + M.FRAME['high'] + inset, M.DECK - 0.1, 0.2
    pts = [(h, low + (top - cut - low) * k / n_side) for k in range(n_side + 1)]
    pts += [(h - cut, top)]
    pts += [(h - cut - (2 * (h - cut)) * k / n_top, top) for k in range(1, n_top + 1)]
    pts += [(-h, top - cut - (top - cut - low) * k / n_side) for k in range(n_side + 1)]
    return pts


def doorway(stand):
    z_face = M.SILL_Z - M.FRAME['aft']
    inner = opening_outline(0.0)
    band_out = opening_outline(0.12)
    # the bulkhead from the band to the wall, in primer: each outline point pushed out to the wall
    centre = Vector((0.0, 2.2))
    outer_pts = []
    for x, y in band_out:
        d = (Vector((x, y)) - centre).normalized()
        best, bd = None, 1e9
        for a in span(-1.0, 1.0, 160):
            p = shell_point(a, z_face, -WALL + 0.03)
            q = Vector((p.x, p.y)) - centre
            ang = q.normalized().dot(d)
            if 1 - ang < bd:
                best, bd = p, 1 - ang
        outer_pts.append((best.x, best.y))
    def ring_solid(pa, pb, z0, z1):
        top = [[Vector((x, y, z)) for (x, y) in pts] for pts, z in ((pa, z0), (pb, z0))]
        bot = [[Vector((x, y, z)) for (x, y) in pts] for pts, z in ((pa, z1), (pb, z1))]
        return grid_solid(top, bot)
    stand.add('body', 'primer', ring_solid(band_out[1:-1], outer_pts[1:-1], M.SILL_Z - 0.01, M.SILL_Z - 0.06))
    stand.add('body', 'rib', ring_solid(inner, band_out, M.SILL_Z - 0.005, z_face))
    # floods on the upper corners, aimed down the ramp
    for fx, fy, fz in M.FLOODS:
        stand.add('body', 'dark', kit.box(0.22, 0.13, 0.12, at=(fx, fy + 0.02, fz + 0.03), bevel=0.012))
        lens = kit.cylinder(0.05, 0.03, at=(0, 0, 0), axis='z', segments=12, bevel=0.004)
        kit.turn(lens, 'x', -30)
        stand.add('body', 'flood', kit.move(lens, fx, fy - 0.0, fz - 0.035))
    # hinge blocks under the sill and the pin across
    # the hinge blocks under the sill are the body's knuckle lugs, built with the ramp


# ---------------------------------------------------------------------------------------------
# The ramp, built lying flat (hinge on the origin, walking face at y 0, lip toward -z), then
# turned up to shut and set on the sill.

def ramp_place(bm):
    kit.turn(bm, 'x', math.degrees(M.RAMP_SHUT))
    return kit.move(bm, 0.0, M.DECK, M.SILL_Z)


def knuckle(x0, x1, y, z, r, segments=8):
    """A hinge knuckle: a short barrel along x."""
    ring = lambda x: [Vector((x, y + r * math.cos(shipkit.TAU * j / segments), z + r * math.sin(shipkit.TAU * j / segments))) for j in range(segments)]
    return loft_rings([ring(x0), ring(x1)])


def stiffener(c, a0, a1, along, y0, depth, w=0.09, w2=0.05, end=0.12):
    """A hat-section stiffener on a face at y0, standing depth proud (toward -y), running along z
    (c its x) or along x (c its z) from a0 to a1, its ends rounded down into the face."""
    n_end = 2
    ds = [end * (1 - math.cos(math.radians(90 * k / n_end))) for k in range(n_end + 1)]
    run = abs(a1 - a0)
    sgn = 1 if a1 > a0 else -1
    offs = ds + [run - d for d in reversed(ds)]
    rings = []
    for d in offs:
        e = min(d, run - d)
        k = max(0.15, math.sqrt(max(0.0, 1 - ((end - min(e, end)) / end) ** 2)))
        a = a0 + sgn * d
        sec = [(-w, y0 + 0.004), (w, y0 + 0.004), (w2, y0 - depth * k), (-w2, y0 - depth * k)]
        if along == 'z':
            rings.append([Vector((c + u, v, a)) for u, v in sec])
        else:
            rings.append([Vector((a, v, c + u)) for u, v in sec])
    return loft_rings(rings)


def ramp(stand):
    L, W, T, K = M.RAMP_LONG, M.RAMP_WIDE / 2, M.RAMP_THICK, M.RAMP_TREAD
    add = lambda paint, bm: stand.add('ramp', paint, ramp_place(bm))
    add('plate', kit.box(2 * W, T - 0.004, L - 0.06, at=(0, -T / 2, -L / 2 - 0.03), bevel=0.012))
    # the underside: a doubler round the edge, two hat stiffeners along, four ribs across, 4 cm proud
    for x in (W - 0.08, -(W - 0.08)):
        add('plate', kit.box(0.14, 0.024, L - 0.14, at=(x, -T - 0.004, -L / 2 - 0.04), bevel=0.004))
    add('plate', kit.box(2 * W - 0.3, 0.024, 0.14, at=(0, -T - 0.004, -L + 0.2), bevel=0.004))
    for x in (0.8, -0.8):
        add('plate', stiffener(x, -0.25, -L + 0.3, 'z', -T, 0.042))
    for s in (0.75, 1.4, 2.05, 2.7):
        add('plate', stiffener(-s, -0.68, 0.68, 'x', -T, 0.04, w=0.06, w2=0.035, end=0.1))
    # the walking face: kerbs, tread panels with cleats, lugs
    for x in (1, -1):
        add('plate', kit.box(W - K, 0.09, L - 0.06, at=(x * (W + K) / 2, 0.035, -L / 2 - 0.03), bevel=0.01))
        add('dark', kit.box(0.05, 0.1, 0.1, at=(x * (K + 0.06), 0.1, -L + 0.12), bevel=0.0))
    for x in (K / 2, -K / 2):
        for k in range(3):
            s0, s1 = 0.12 + k * 0.99, 0.12 + (k + 1) * 0.99 - 0.03
            add('tread', kit.box(K - 0.04, 0.016, s1 - s0, at=(x, 0.004, -(s0 + s1) / 2), bevel=0.0))
    cleats = [kit.box(2 * K - 0.12, 0.014, 0.03, at=(0, 0.016, -s), bevel=0) for s in [0.25 + 0.24 * i for i in range(12)]]
    add('tread', kit.join(*cleats))
    # the hinge at the sill: the ramp's knuckles on the pivot, the body's between them on lugs
    xs = [-1.4 + 0.35 * i for i in range(9)]
    for i, x in enumerate(xs):
        if i % 2 == 0:
            add('plate', knuckle(x - 0.165, x + 0.165, 0.0, 0.0, 0.048))
        else:
            stand.add('body', 'dark', knuckle(x - 0.165, x + 0.165, M.DECK, M.SILL_Z, 0.046))
            stand.add('body', 'dark', kit.box(0.3, 0.16, 0.08, at=(x, M.DECK - 0.09, M.SILL_Z + 0.03), bevel=0.0))
    stand.add('body', 'steel', knuckle(-1.6, 1.6, M.DECK, M.SILL_Z, 0.02))
    # the lip: a heavy plate proud of both faces, the toes' pins along it
    add('plate', kit.box(2 * W, T + 0.04, 0.12, at=(0, -T / 2, -L + 0.08), bevel=0.01))
    for x in (-1.45, 0.0, 1.45):
        add('dark', knuckle(x - 0.1, x + 0.1, 0.0, -L, 0.032))
    # the toe plates standing on the lip, square to the walking face, each on two knuckles
    for x in (0.73, -0.73):
        bm = kit.box(1.3, M.RAMP_TOE, 0.02, at=(x, M.RAMP_TOE / 2 + 0.03, -L - 0.01), bevel=0.0)
        stand.add('ramp_toes', 'plate', ramp_place(bm))
        cl = [kit.box(1.2, 0.012, 0.012, at=(x, 0.08 + 0.07 * i, -L + 0.004), bevel=0) for i in range(4)]
        stand.add('ramp_toes', 'tread', ramp_place(kit.join(*cl)))
        kn = kit.join(knuckle(x - 0.5, x - 0.2, 0.0, -L, 0.03), knuckle(x + 0.2, x + 0.5, 0.0, -L, 0.03))
        stand.add('ramp_toes', 'dark', ramp_place(kn))


def upper_door(stand):
    L, W = M.UPPER_LONG, 1.52
    tilt = -math.degrees(math.atan2(M.UPPER_HINGE[2] - M.RAMP_LIP[2], M.UPPER_HINGE[1] - M.RAMP_LIP[1])) * -1
    def place(bm):
        kit.turn(bm, 'x', -math.degrees(math.asin((M.RAMP_LIP[2] - M.UPPER_HINGE[2]) / L)))
        return kit.move(bm, *M.UPPER_HINGE)
    stand.add('upper_door', 'hull', place(kit.box(2 * W, L - 0.02, 0.025, at=(0, -L / 2, -0.008), bevel=0.008)))
    stand.add('upper_door', 'plate', place(kit.box(2 * W - 0.06, L - 0.08, 0.02, at=(0, -L / 2, 0.012), bevel=0.005)))
    for x in (-0.95, 0.0, 0.95):
        stand.add('upper_door', 'rib', place(kit.box(0.05, L - 0.14, 0.04, at=(x, -L / 2, 0.035), bevel=0.0)))
    # the hinge under the tail cone: the door's knuckles on the pivot with arms down its inside,
    # the body's between them on lugs up into the cone
    for x in (-1.3, -0.45, 0.45, 1.3):
        stand.add('upper_door', 'dark', place(knuckle(x - 0.13, x + 0.13, 0.0, 0.0, 0.04)))
        stand.add('upper_door', 'dark', place(kit.box(0.05, 0.24, 0.07, at=(x, -0.13, 0.045), bevel=0.0)))
    hx, hy, hz = M.UPPER_HINGE
    for x in (-0.87, 0.0, 0.87):
        stand.add('body', 'dark', knuckle(x - 0.15, x + 0.15, hy, hz, 0.038))
        stand.add('body', 'dark', kit.box(0.26, 0.12, 0.08, at=(x, hy + 0.06, hz - 0.03), bevel=0.0))
    stand.add('body', 'steel', knuckle(-1.5, 1.5, hy, hz, 0.016))


# ---------------------------------------------------------------------------------------------
# The tail cone: the fuselage's sections from the well's head to a rounded tip.

def cone(stand):
    n = 24
    us = [shipkit.TAU * j / n for j in range(n)]
    rings = []
    for z in span(S1 + 0.02, -12.0, 8):
        s = shipkit.station_at(M.STATIONS, z)
        rings.append([shipkit.section_point(s, u) for u in us])
    s = shipkit.station_at(M.STATIONS, -12.0)
    for phi in (30, 55, 75):
        k = math.cos(math.radians(phi))
        z = -12.0 - 0.28 * math.sin(math.radians(phi))
        t = dict(s, rx=s['rx'] * k, ry=s['ry'] * k, z=z, cy=s['cy'] + (M.TAIL_TIP[1] - s['cy']) * (1 - k))
        rings.append([shipkit.section_point(t, u) for u in us])
    stand.add('body', 'hull', loft_rings(rings, pole_back=Vector(M.TAIL_TIP)), smooth=50)
    # the lamp in its bezel, at the tip
    lx, ly, lz = M.TAIL_LAMP
    stand.add('body', 'dark', kit.cylinder(0.075, 0.08, at=(lx, ly, lz + 0.05), axis='z', segments=16, bevel=0.01))
    stand.add('body', 'lamp_tail', kit.ball(0.055, at=(lx, ly, lz + 0.005), segments=12, rings=6, squash=(1, 1, 0.7)))
    # seams on the cone's top
    surf = shipkit.on_fuselage(M.STATIONS)
    sm = shipkit.seamed(surf, -0.9, 0.9, -11.6, -8.3, panel_size=(1.0, 1.5), seed=4)
    stand.add('body', {'seams': 'seam', 'tones': 'tone', 'rivets': 'dark'}, sm)


# ---------------------------------------------------------------------------------------------
# Aerofoils: a section as (f along the chord, half thickness) points round it.

FS = [0.0, 0.0015, 0.006, 0.015, 0.03, 0.06, 0.12, 0.22, 0.35, 0.5, 0.65]


def section_flap(t, chord, f0):
    h = lambda f: max(M.foil(f, t) * chord, 0.005)
    r = h(f0) * 0.92
    fc = f0 + r / chord
    fs = [fc + (1.0 - fc) * k / 4 for k in range(1, 5)]
    up = [(f, min(h(f), r)) for f in reversed(fs)]
    nose = [(fc - r / chord * math.sin(math.radians(a)), r * math.cos(math.radians(a))) for a in (0, 45, 90, 135, 180)]
    lo = [(f, -min(h(f), r)) for f in fs]
    return up + nose + lo


STAB_T = (0.125, 0.09)                                      # the tailplane's thickness share, root and tip: 0.2 m deep at the root
FIN_T = (0.088, 0.11)
FS_FIN = [0.0, 0.003, 0.012, 0.03, 0.07, 0.15, 0.3, 0.5]  # the fins' stations: seven round the nose                                       # the fins' share, foot and top: 0.18 m and 0.12 m


def section_main(t, chord, f1, te=0.005, stations=FS):
    """The fixed part of a surface to f1 of the chord; at f1 1.0 a trailing edge te half thick."""
    h = lambda f: max(M.foil(f, t) * chord, te if f > 0.7 else 0.0)
    fs = list(stations) + [f1]
    up = [(f, h(f)) for f in reversed(fs)]
    lo = [(f, -h(f)) for f in fs[1:]]
    return up + lo


def tailplane(stand):
    st = M.STAB
    le, chord, y = st['z'][0], st['z'][0] - st['z'][1], st['y']
    put = lambda f, th, x: Vector((x, y + th, le - f * chord))
    gap = 0.015 / chord
    xs = (-st['half'] + 0.02, 0.0, st['half'] - 0.02)
    ts = lambda x: STAB_T[0] + (STAB_T[1] - STAB_T[0]) * abs(x) / st['half']
    rings = [[put(f, th, x) for f, th in section_main(ts(x), chord, st['elevator'])] for x in xs]
    stand.add('body', 'hull', loft_rings(rings), smooth=60)
    xs = (-st['half'] + 0.1, 0.0, st['half'] - 0.1)
    rings = [[put(f, th, x) for f, th in section_flap(ts(x), chord, st['elevator'] + gap)] for x in xs]
    stand.add('body', 'plate', loft_rings(rings), smooth=60)
    hz = le - (st['elevator'] + gap / 2) * chord
    for x in (-2.1, -1.2, 1.2, 2.1):
        stand.add('body', 'dark', kit.ball(1.0, at=(x, y - 0.06, hz - 0.02), segments=6, rings=4, squash=(0.03, 0.035, 0.13)))
    # the fillet under its root, swept from the stab's underside down onto the cone's flanks
    rows = []
    for f in (0.0, 0.06, 0.2, 0.4, 0.6, 0.76):
        z = le + 0.04 - f * (chord + 0.06)
        s = shipkit.station_at(M.STATIONS, z)
        h = M.foil(max(f, 0.004), ts(0.0)) * chord
        w = 0.05 + 1.7 * h
        q = shipkit.section_point(s, 1.05, -0.01)
        p0 = Vector((q.x + w, y - 0.3 * h, z))
        c = Vector((q.x + 0.15 * w, y - 0.3 * h - 0.9 * w, z))
        side = [p0, p0.lerp(c, 0.5).lerp(c.lerp(q, 0.5), 0.5), c.lerp(q, 0.6), q]
        mirror = [Vector((-p.x, p.y, p.z)) for p in reversed(side)]
        rows.append(side + [Vector((0.0, s['cy'], z))] + mirror)
    stand.add('body', 'hull', loft_rings(rows), smooth=60)


def fins(stand):
    fn = M.FIN
    lo, hi = fn['low'], fn['high']
    gap = 0.015
    R, Rb = 0.3, 0.14                                       # the top's and the foot's leading corner radii
    yr0, yr1 = lo + 0.2, hi - R - 0.05                      # the rudder's foot and top
    def chord_at(y):
        k = (y - lo) / (hi - lo)
        le = fn['root'][0] + (fn['top'][0] - fn['root'][0]) * k
        te = fn['root'][1] + (fn['top'][1] - fn['root'][1]) * k
        t = FIN_T[0] + (FIN_T[1] - FIN_T[0]) * k
        return le, le - te, t
    # levels: (y, leading edge inset, trailing edge inset, thickness scale, f1)
    levels = []
    for a in (65, 30, 0):
        r = math.radians(a)
        levels.append((lo + Rb - Rb * math.sin(r), Rb * (1 - math.cos(r)), 0.02 * (1 - math.cos(r)), max(0.3, math.cos(r) ** 0.5), 0.995))
    levels += [(yr0 - 0.015, 0.0, 0.0, 1.0, 0.995), (yr0, 0.0, 0.0, 1.0, fn['hinge'])]
    levels += [(yr1, 0.0, 0.0, 1.0, fn['hinge']), (yr1 + 0.015, 0.0, 0.0, 1.0, 0.995)]
    for a in (0, 35, 62, 82):
        r = math.radians(a)
        levels.append((hi - R + R * math.sin(r), R * (1 - math.cos(r)), 0.05 * (1 - math.cos(r)), max(0.35, math.cos(r) ** 0.5), 0.995))
    for side in (1, -1):
        cx = side * M.STAB['half']
        rings = []
        for y, li, ti, k, f1 in levels:
            le, chord, t = chord_at(y)
            le2, ch2 = le - li, chord - li - ti
            rings.append([Vector((cx + th * k, y, le2 - f * ch2)) for f, th in section_main(t * chord / ch2, ch2, f1, stations=FS_FIN)])
        stand.add('body', 'hull', loft_rings(rings), smooth=60)
        flaps = []
        for y in (yr0 + 0.006, yr1 - 0.006):
            le, chord, t = chord_at(y)
            flaps.append([Vector((cx + th, y, le - f * chord)) for f, th in section_flap(t, chord, fn['hinge'] + gap / chord)])
        stand.add('body', 'plate', loft_rings(flaps), smooth=60)
        # three hinge fairings on the rudder line
        for y in (yr0 + 0.35, (yr0 + yr1) / 2, yr1 - 0.3):
            le, chord, t = chord_at(y)
            zh = le - (fn['hinge'] + gap / 2 / chord) * chord
            th = M.foil(fn['hinge'], t) * chord
            stand.add('body', 'dark', kit.ball(1.0, at=(cx, y, zh - 0.02), segments=6, rings=4, squash=(th + 0.025, 0.06, 0.13)))
        # the fillet where it crosses the tailplane: the fin's own section swollen at the junction
        ys = M.STAB['y']
        rows = []
        for dy, kk, kc in ((-0.2, 0.96, 0.99), (0.0, 2.2, 1.0), (0.2, 0.96, 0.99)):
            le, chord, t = chord_at(ys + dy)
            ch = chord * kc
            sec = section_main(t, ch, fn['hinge'] - 0.02, stations=FS_FIN)
            rows.append([Vector((cx + th * kk, ys + dy, le - 0.004 - f * ch)) for f, th in sec])
        stand.add('body', 'hull', loft_rings(rows), smooth=60)
    # the beacon on the port fin's tip
    bx, by, bz = M.BEACON
    stand.add('body', 'dark', kit.cylinder(0.06, 0.1, at=(bx, M.FIN['high'] + 0.01, bz), segments=14, bevel=0.01, r2=0.09))
    stand.add('body', 'beacon', kit.ball(0.085, at=(bx, by + 0.0, bz), segments=12, rings=6, squash=(1, 0.9, 1)))


def antennas(stand):
    z = -9.4
    top = shipkit.station_at(M.STATIONS, z)
    yr = top['cy'] + top['ry'] * top.get('top', 1.0)
    d = Vector((0.0, 0.75, -0.5))
    base = Vector((0.0, yr - 0.01, z))
    tip = base + d
    ring = lambda c, r: [c + Vector((r * math.cos(shipkit.TAU * j / 6), 0.0, r * math.sin(shipkit.TAU * j / 6))) for j in range(6)]
    stand.add('body', 'dark', loft_rings([ring(base, 0.012), ring(base.lerp(tip, 0.5), 0.008)], pole_back=tip))
    stand.add('body', 'dark', kit.cylinder(0.03, 0.04, at=(0.0, yr, z), segments=10, bevel=0.0))
    z = -6.35
    yr = shell_point(0.0, z).y
    blade = kit.extrude([(0.12, -0.02), (-0.12, -0.02), (-0.16, 0.26), (-0.08, 0.26)], 0.02, bevel=0.003, plane='zy')
    stand.add('body', 'dark', kit.move(blade, -0.01, yr, z))


def roof_seams(stand):
    surf = lambda a, z, off: shell_point(a, z, off)
    sm = shipkit.seamed(surf, -0.34, 0.34, -8.15, -5.3, panel_size=(1.0, 1.0), seed=9, tones=0.12)
    stand.add('body', {'seams': 'seam', 'tones': 'tone', 'rivets': 'dark'}, sm)


class _Tally:
    def __init__(self, stand):
        self.stand, self.counts, self.label = stand, {}, ''

    def add(self, node, material, shape, smooth=35.0):
        shapes = shape.values() if isinstance(shape, dict) else [shape]
        n = sum(sum(len(f.verts) - 2 for f in bm.faces) for bm in shapes)
        self.counts[self.label] = self.counts.get(self.label, 0) + n
        self.stand.add(node, material, shape, smooth)


def build(stand):
    tally = _Tally(stand)
    for job in (stern_shell, well, doorway, ramp, upper_door, cone, tailplane, fins, antennas, roof_seams):
        tally.label = job.__name__
        job(tally)
    print('STERN PARTS', tally.counts)                      # triangles by job, against the lane's shares
