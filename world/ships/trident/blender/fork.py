# The Trident's fork, built in Blender: the three prongs reaching forward out of the front
# bulkhead, white with blue tips, the cheat line along each side, hairline seams all round with
# flush access panels and fastener rows, the concave root fillets faring each prong on to the
# bulkhead with a fastener row, the yoke bar with its grey saddle clamps, end caps and cable
# run, the middle prong's ogive radome with its eye and pitot, the side prongs' nose cones with their slung sensor turrets and pitots, and the
# nose gear's well in the middle prong's underside with its two doors (built shut).
#
# Frame: the contract's (metres, +z the nose, +y up, +x port, the deck at y = 0). Every number
# comes from measures.py (PRONGS, PRONG_TAPER, PRONG_TIP, CHEAT, YOKE, PITOT_TIP, NOSE_WELL, NAV,
# TAGS); the prongs stay inside today's tapering rectangles (prong_at()).
#
# For the page:
# - No livery face: the prongs' paint (white 'hull', blue 'accent', the cheat line) is modelled.
#   The prongs' outboard faces round M.NAV (x +-2.75, y 3.0, z 5.9, facing +-x) are left plain
#   for the page's red and green lamps.
# - The pitots end at (0, 3.0, 10.71) and (+-2.5, 3.02, 7.56); their probes are bare from the
#   boss to the tip for the remove-before-flight tags at M.TAGS.
# - Node 'well_nose_port' hinges on (0.3, 2.51, 4.0), 'well_nose_stbd' on (-0.3, 2.51, 4.0), both
#   along z, built shut; the page turns them by +-M.WELL_SWING about z.
# - The nose well is open below the middle prong from z 3.4 to 4.6, x -0.3 to 0.3, 0.2 m deep.
# - The middle prong's underside from z 4.5 to 4.75 is plain for the nose leg (M.NOSE_TOP).
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
SEG = 32                                           # round the prongs
RING = 2.0                                         # metres between the prongs' rings: the taper is straight
COLLAR_SEG = 20                                    # round the collars and bands


def _stations(i):
    return M.prong_stations(i)


def _split(i):
    """Prong i's stations for its white root and for its blue tip, and where they meet."""
    st = _stations(i)
    z0, z1 = st[0]['z'], st[-1]['z']
    zb = z0 + M.PRONG_TIP * (z1 - z0)
    mid = shipkit.station_at(st, zb)
    white = [s for s in st if s['z'] < zb - 1e-6] + [mid]
    blue = [mid] + [s for s in st if s['z'] > zb + 1e-6]
    return st, white, blue, zb


def ring_solid(stations, profile, segments=COLLAR_SEG):
    """A closed ring following a prong's section: profile is a closed loop of (z, off) points,
    off the height over the section (negative: sunk into the prong)."""
    bm = bmesh.new()
    us = [TAU * j / segments for j in range(segments)]
    rings = []
    for z, off in profile:
        s = shipkit.station_at(stations, z)
        s = dict(s, z=z)
        rings.append([bm.verts.new(shipkit.section_point(s, u, off)) for u in us])
    for a, b in zip(rings, rings[1:] + rings[:1]):
        for j in range(segments):
            k = (j + 1) % segments
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def collar(stations, z0, z1, proud, sink=0.02, chamfer=None, segments=COLLAR_SEG):
    c = min(proud * 0.6, (z1 - z0) * 0.25) if chamfer is None else chamfer
    if c <= 0:
        return ring_solid(stations, [(z0, -sink), (z0, proud), (z1, proud), (z1, -sink)], segments)
    return ring_solid(stations, [(z0, -sink), (z0, proud - c), (z0 + c, proud), (z1 - c, proud), (z1, proud - c), (z1, -sink)], segments)


def bolt(at, normal, r=0.013, h=0.014):
    """A hex bolt head, half sunk, standing out along normal: its sides and top (the bottom is
    inside what it sits on). 16 triangles."""
    bm = kit.lathe([(r, -h / 2), (r * 0.85, h / 2), (0.0, h / 2)], 6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    shipkit.aim(bm, '+z')
    return shipkit.place(bm, at, normal)


def bolts_round(stations, z, off, count, skip=None):
    """count bolt heads round a prong's section at z, off over it."""
    s = shipkit.station_at(stations, z)
    out = []
    for k in range(count):
        u = TAU * (k + 0.5) / count
        if skip and skip(u):
            continue
        p = shipkit.section_point(s, u, off)
        n = shipkit.section_point(s, u, off + 0.1) - p
        out.append(bolt(p, n))
    return out


def ogive(base, length, tip_r, steps=9, n_end=2.0):
    """Stations for an ogive nose out of a prong's end section base: a tangent ogive whose
    radius falls from the base's to tip_r over length."""
    R = 1.0
    rho = (R * R + 1.0) / (2 * R)                    # in units of length
    out = []
    for k in range(steps + 1):
        t = k / steps
        f = math.sqrt(max(rho * rho - t * t, 0.0)) + R - rho
        f = max(f, tip_r / base['rx'])
        out.append(dict(base, z=base['z'] + length * t, rx=base['rx'] * f, ry=base['ry'] * f, n=base['n'] + (n_end - base['n']) * min(1.0, t * 2)))
    return out


def lens(at, normal, r_bezel, r_glass, depth=0.03, segments=16):
    """A recessed eye: a black bezel cup and a domed aperture glass in it, facing normal."""
    bez = kit.lathe([(0.0, -depth), (r_bezel, -depth), (r_bezel, 0.004), (r_bezel * 0.88, 0.012), (r_glass * 1.04, 0.004), (r_glass * 1.04, -depth * 0.5), (0.0, -depth * 0.5)], segments)
    glass = kit.lathe([(0.0, -depth * 0.6)] + [(r_glass * math.cos(a), -depth * 0.45 + r_glass * 0.35 * math.sin(a)) for a in (k * math.pi / 6 for k in range(4))][:-1] + [(0.0, -depth * 0.45 + r_glass * 0.35)], segments)
    for bm in (bez, glass):
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        shipkit.aim(bm, '+z')
        shipkit.place(bm, at, normal)
    return bez, glass


def cyl(r, h, at, axis, segments):
    """A plain short cylinder, no chamfer: segments * 4 triangles."""
    bm = kit.lathe([(0.0, -h / 2), (r, -h / 2), (r, h / 2), (0.0, h / 2)], segments)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if axis == 'x':
        kit.turn(bm, 'z', -90)
    elif axis == 'z':
        kit.turn(bm, 'x', 90)
    return kit.move(bm, *at)


def probe(x, y, z0, z_boss, z_tip, r_boss, r0, r1):
    """A pitot: a metal boss from z0 to z_boss, then a probe tapering from r0 to r1 out to z_tip."""
    boss = kit.lathe([(0.0, z0), (r_boss, z0), (r_boss, z_boss - r_boss * 0.4), (r_boss * 0.6, z_boss), (0.0, z_boss)], 8)
    rod = kit.lathe([(0.0, z_boss - 0.01), (r0, z_boss - 0.01), (r0, z_boss + 0.04), (r1, z_tip - 0.006), (r1 * 0.5, z_tip), (0.0, z_tip)], 6)
    out = []
    for bm in (boss, rod):
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        shipkit.aim(bm, '+z')
        kit.move(bm, x, y, 0.0)
        out.append(bm)
    return out


def seams(stations, z0, z1, ring_zs, us_long, skip=None):
    """Hairline seams on a prong's skin: rings at ring_zs, lines along z at the angles us_long
    (skip(u, z): leave that stretch bare)."""
    surf = shipkit.on_fuselage(stations)
    us, zs = shipkit.fuselage_lines(stations, SEG, RING)
    half, lift = 0.0035, 0.0025
    out = []
    for z in ring_zs:
        out.append(shipkit._strip(surf, us + [TAU], z, True, half, lift))
    for u in us_long:
        line = [z for z in [z0] + [q for q in zs if z0 < q < z1] + [z1]]
        cuts = [line]
        if skip:
            cuts, run = [], []
            for z in sorted(set(line + [q for q in (3.35, 3.36, 4.8, 4.81) if z0 < q < z1])):
                if skip(u, z):
                    if len(run) > 1:
                        cuts.append(run)
                    run = []
                else:
                    run.append(z)
            if len(run) > 1:
                cuts.append(run)
        for c in cuts:
            out.append(shipkit._strip(surf, c, u, False, half, lift))
    return kit.join(*out) if out else bmesh.new()


def cheat(stations, z0, z1, side):
    """The cheat line: a ribbon CHEAT h tall at CHEAT y along one side (+1 port, -1 starboard), 3 mm
    proud, a closed thin solid sunk a little into the skin."""
    yc, h = M.CHEAT['y'], M.CHEAT['h']
    steps = max(2, math.ceil((z1 - z0) / 2.0))              # the skin is straight along z
    bm = bmesh.new()
    rings = []
    for k in range(steps + 1):
        z = z0 + (z1 - z0) * k / steps
        s = shipkit.station_at(stations, z)
        pts = []
        for dy, off in ((-h / 2, 0.003), (h / 2, 0.003), (h / 2, -0.004), (-h / 2, -0.004)):
            q = min(0.999, (yc + dy - s['cy']) / s['ry'])
            u = math.acos(q ** (s['n'] / 2))
            pts.append(bm.verts.new(shipkit.section_point(s, side * u, off)))
        rings.append(pts)
    for a, b in zip(rings, rings[1:]):
        for j in range(4):
            k = (j + 1) % 4
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def fillet(stations, limit_side=0, flare=0.11, reach=0.3, z_face=-2.3, limit=0.025):
    """A concave root fillet faring a prong on to the bulkhead's face at z_face: flare proud at the
    face falling to nothing reach forward of it, sunk 0.06 into the bulkhead. On the side limit_side
    (+1 the +x face, -1 the -x face, 0 none) the flare is held to limit, off the hatch slot."""
    prof = [(z_face - 0.06, 0.0, -0.03), (z_face - 0.06, 1.0, 0.0)]
    for d in (reach * 0.4,):                                # the concave curve, smooth-shaded between
        prof.append((z_face + d, (1 - d / reach) ** 2, 0.0))
    prof.append((z_face + reach, 0.0, 0.003))
    us = [TAU * j / SEG for j in range(SEG)]

    def scale(u):
        s = limit_side * math.sin(u)
        t = min(1.0, max(0.0, (s - 0.2) / 0.5))
        t = t * t * (3 - 2 * t)
        return flare + (limit - flare) * t

    bm = bmesh.new()
    rings = []
    for z, frac, ab in prof:
        s = dict(shipkit.station_at(stations, z), z=z)
        rings.append([bm.verts.new(shipkit.section_point(s, u, frac * scale(u) + ab)) for u in us])
    for a, b in zip(rings, rings[1:] + rings[:1]):
        for j in range(SEG):
            k = (j + 1) % SEG
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def access_panel(stations, u0, u1, z0, z1, pitch=0.12):
    """A flush access panel on a prong's skin: its hairline outline (seams), a toned sheet over it
    and a fastener row just inside its edge (rivets)."""
    surf = shipkit.on_fuselage(stations)
    half, lift = 0.0035, 0.0025
    nu = 6
    ul = [u0 + (u1 - u0) * k / nu for k in range(nu + 1)]
    zl = [z0, z1]
    outline = [shipkit._strip(surf, ul, z0, True, half, lift), shipkit._strip(surf, ul, z1, True, half, lift),
               shipkit._strip(surf, zl, u0, False, half, lift), shipkit._strip(surf, zl, u1, False, half, lift)]
    tone = shipkit._sheet(surf, ul, zl, lift * 0.6)
    rivets = []
    inset_z, inset_u = 0.03, 0.03 / max(1e-3, (surf(u1, z0, 0.0) - surf(u0, z0, 0.0)).length / (u1 - u0))
    for z in (z0 + inset_z, z1 - inset_z):                  # rows across
        a, b = u0 + inset_u, u1 - inset_u
        L = (surf(b, z, 0.0) - surf(a, z, 0.0)).length
        n = max(2, round(L / pitch))
        for k in range(n + 1):
            u = a + (b - a) * k / n
            p = surf(u, z, 0.0)
            rivets.append(shipkit._rivet(p, surf(u, z, 1.0) - p, Vector((0, 0, 1)), 0.005, 0.002))
    for u in (u0 + inset_u, u1 - inset_u):                  # rows along
        n = max(2, round((z1 - z0 - 2 * inset_z) / pitch))
        for k in range(1, n):
            z = z0 + inset_z + (z1 - z0 - 2 * inset_z) * k / n
            p = surf(u, z, 0.0)
            rivets.append(shipkit._rivet(p, surf(u, z, 1.0) - p, Vector((0, 0, 1)), 0.005, 0.002))
    return kit.join(*outline), tone, kit.join(*rivets)


def aerofoil(chord, thick, n=14):
    """A symmetric section (z, y) from the leading edge at z = 0 back to the trailing edge at -chord."""
    t = thick / chord
    def yt(x):
        return 5 * t * chord * (0.2969 * math.sqrt(x) - 0.1260 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4)
    xs = [(1 - math.cos(math.pi * k / n)) / 2 for k in range(n + 1)]
    top = [(-x * chord, max(yt(x), 0.012)) for x in xs]
    bottom = [(-x * chord, -max(yt(x), 0.012)) for x in reversed(xs[1:-1])]
    return top + bottom


def build(stand):
    middle_st = _stations(0)

    # The three prongs: white root, blue tip, collars, bands, seams, cheat lines.
    for i, (x, w, h, z0, z1) in enumerate(M.PRONGS):
        st, white, blue, zb = _split(i)
        hull = shipkit.fuselage(white, segments=SEG, ring=RING)
        if i == 0:
            wx, wy, wz = M.NOSE_WELL
            cut = kit.box(0.6, 0.6, 1.2, at=(wx, wy - 0.1, wz), bevel=0.0)
            hull = kit.carve(hull, cut)
        stand.add('hull', 'hull', hull)
        stand.add('hull', 'accent', shipkit.fuselage(blue, segments=SEG, ring=RING))

        # Root: a concave fillet faring the prong on to the bulkhead, then a bolted flange in the
        # grey trim just ahead of it (both held off the hatch slot's side).
        side = 1 if i == 0 else (-1 if i == 1 else 0)
        stand.add('hull', 'hull', fillet(st, side))
        surf = shipkit.on_fuselage(st)
        fz = -2.3 + 0.27                                    # a fastener row along the fillet's forward edge
        rv = []
        for k in range(12):
            u = TAU * (k + 0.5) / 12
            p = surf(u, fz, 0.0)
            rv.append(shipkit._rivet(p, surf(u, fz, 1.0) - p, Vector((0, 0, 1)), 0.006, 0.006))
        stand.add('hull', 'metal', kit.join(*rv))

        # Seams: rings about every 1.2 m, lines along the top, the belly and at +-60 and +-120
        # degrees (clear of the cheat line); the paint line at the blue is a hairline ring.
        longs = [0.0, math.pi / 3, -math.pi / 3, 2 * math.pi / 3, -2 * math.pi / 3, math.pi]
        if i == 0:
            rz, bz = [-0.6, 2.3, 4.85], [8.4]
            skip = lambda u, z: abs(u - math.pi) < 0.1 and 3.35 <= z <= 4.8
        else:
            rz, bz = [-0.6, 2.2], []
            skip = None
        stand.add('hull', 'seam', seams(white, -1.98, zb - 0.012, rz, longs, skip))
        stand.add('hull', 'accent_seam', seams(blue, zb + 0.01, z1 - 0.004, bz, longs))

        # Cheat lines along both sides of the white.
        stand.add('hull', 'accent', kit.join(cheat(st, z0 + 0.12, zb - 0.04, 1), cheat(st, z0 + 0.12, zb - 0.04, -1)))

        # Saddle clamp where the yoke crosses.
        yz = M.YOKE['z']
        stand.add('hull', 'plate', ring_solid(st, [(yz - 0.2, -0.02), (yz - 0.19, 0.025), (yz + 0.19, 0.025), (yz + 0.2, -0.02)], SEG))
        stand.add('hull', 'metal', kit.join(*bolts_round(st, yz + 0.15, 0.025, 4, skip=lambda u: math.cos(u) < 0.5)))

    # Flush access panels with fastener rows: two on the middle prong's upper flanks, one on each
    # side prong's outboard upper flank (clear of the lamps at M.NAV).
    seams_p, tones_p, rivets_p = [], [], []
    for i, u0, u1, a, b in ((0, 0.3, 0.85, 5.0, 5.7), (0, -0.85, -0.3, 1.75, 2.2), (1, 0.3, 0.85, 2.65, 3.25), (2, -0.85, -0.3, 2.65, 3.25)):
        o, t, r = access_panel(_stations(i), u0, u1, a, b)
        seams_p.append(o)
        tones_p.append(t)
        rivets_p.append(r)
    stand.add('hull', 'seam', kit.join(*seams_p))
    stand.add('hull', 'under', kit.join(*tones_p))
    stand.add('hull', 'metal', kit.join(*rivets_p))

    # Flush rivets on the faces toward the hatch slot near the root: the middle prong's port face
    # and the port prong's starboard face.
    rivets = []
    for i, side in ((0, 1), (1, -1)):
        st = _stations(i)
        for z in (-1.10,):
            s = shipkit.station_at(st, z)
            for k in range(13):
                y = 2.45 + k * 0.09
                if abs(y - M.CHEAT['y']) < 0.07:
                    continue
                q = max(-0.999, min(0.999, (y - s['cy']) / s['ry']))
                u = math.acos(math.copysign(abs(q) ** (s['n'] / 2), q))
                p = shipkit.section_point(s, side * u, 0.0)
                n = shipkit.section_point(s, side * u, 0.1) - p
                rivets.append(shipkit._rivet(p, n, Vector((0, 1, 0)), 0.006, 0.002))
    stand.add('hull', 'metal', kit.join(*rivets))

    # The middle prong's radome: a true ogive in glossy white, its eye, its pitot.
    end = shipkit.station_at(middle_st, M.PRONGS[0][4])
    dome = ogive(end, 0.51, 0.035, steps=8)
    stand.add('hull', 'turret', shipkit.fuselage(dome, segments=SEG, ring=0.09))
    look = Vector((0.0, -0.62, 0.78)).normalized()
    best = None
    for k in range(200):                                # the point of the radome's belly facing look
        z = dome[0]['z'] + 0.51 * k / 200
        s = shipkit.station_at(dome, z)
        p = shipkit.section_point(s, math.pi, 0.0)
        nrm = (shipkit.section_point(s, math.pi, 0.05) - p)
        s2 = shipkit.station_at(dome, z + 0.002)
        d = shipkit.section_point(s2, math.pi, 0.0) - p
        nn = Vector((0.0, -d.z, d.y)).normalized()      # outward normal of the belly's profile
        if nn.y > 0:
            nn = -nn
        err = (nn - look).length
        if best is None or err < best[0]:
            best = (err, p, nn)
    bez, glass = lens(best[1] + best[2] * 0.004, best[2], 0.10, 0.075, depth=0.035, segments=16)
    stand.add('hull', 'black', bez)
    stand.add('hull', 'aperture', glass)
    tip_z = dome[-1]['z']
    boss, rod = probe(0.0, M.FORK_Y, tip_z - 0.06, tip_z + 0.07, M.PITOT_TIP, 0.034, 0.016, 0.008)
    stand.add('hull', 'metal', kit.join(boss, rod))

    # The side prongs' heads: nose cone, slung sensor turret in a fork, pitot.
    for i in (1, 2):
        x, w, h, z0, z1 = M.PRONGS[i]
        st = _stations(i)
        end = shipkit.station_at(st, z1)
        cone = ogive(end, 0.38, 0.026, steps=5)
        stand.add('hull', 'turret', shipkit.fuselage(cone, segments=SEG, ring=0.08))
        bc = Vector((x, 2.76, 6.76))
        under = shipkit.station_at(cone, 6.76)
        y_under = under['cy'] - under['ry']
        fair = shipkit.blister(0.15, 0.09, segments=12, rings=2)
        shipkit.place(fair, (x, y_under + 0.06, 6.74), (0, -1, 0), (0, 0, 1))
        stand.add('hull', 'under', fair)
        stand.add('hull', 'turret', kit.ball(0.13, at=tuple(bc), segments=14, rings=7))
        mount = []
        for sx in (-1, 1):
            arm = kit.box(0.02, 0.15, 0.09, at=(x + sx * 0.142, bc.y + 0.06, bc.z), bevel=0.0)
            pin = cyl(0.028, 0.03, (x + sx * 0.14, bc.y, bc.z), 'x', 6)
            mount += [arm, pin]
        stand.add('hull', 'metal', kit.join(*mount))
        eye = Vector((0.0, -0.35, 0.94)).normalized()
        bez, glass = lens(bc + eye * 0.128, eye, 0.07, 0.055, depth=0.025, segments=10)
        stand.add('hull', 'black', bez)
        stand.add('hull', 'aperture', glass)
        boss, rod = probe(x, 3.02, 6.90, 7.03, M.SIDE_PITOT_TIP, 0.026, 0.012, 0.006)
        stand.add('hull', 'metal', kit.join(boss, rod))

    # The yoke: one aerofoil bar through all three prongs, its leading edge toward the nose.
    Y = M.YOKE
    outline = [(Y['z'] + Y['d'] / 2 + zz, M.FORK_Y + yy) for zz, yy in aerofoil(Y['d'], Y['h'])]
    yoke = kit.extrude(outline, Y['w'], bevel=0.0, plane='zy')
    stand.add('hull', 'plate', yoke)
    caps = []
    for sx in (-1, 1):
        cx = sx * 2.958
        caps.append(kit.box(0.05, 0.34, 0.4, at=(cx, M.FORK_Y, Y['z']), bevel=0.0))
        for dy in (0.0,):
            for dz in (-0.14, 0.14):
                caps.append(bolt((cx + sx * 0.025, M.FORK_Y + dy, Y['z'] + dz), (sx, 0, 0)))
    stand.add('hull', 'metal', kit.join(*caps))
    cables, clamps = [], []
    for sx in (-1, 1):
        a, b = sx * 0.5, sx * 2.15
        cables.append(kit.tube([(a, 3.18, 1.12), (b, 3.18, 1.12)], 0.025, segments=10, steps=1))
        for f in (0.5,):
            cxp = a + (b - a) * f
            clamps.append(cyl(0.034, 0.03, (cxp, 3.18, 1.12), 'x', 8))
    stand.add('hull', 'dark', kit.join(*cables))
    stand.add('hull', 'metal', kit.join(*clamps))

    # The nose well: lined, ribbed, 0.2 deep.
    wx, wy, wz = M.NOSE_WELL
    liner = kit.box(0.61, 0.18, 1.21, at=(wx, 2.645, wz), bevel=0.0)
    liner = kit.carve(liner, kit.box(0.58, 0.2, 1.18, at=(wx, 2.62, wz), bevel=0.0))
    stand.add('hull', 'well', liner)
    ribs = [kit.box(0.58, 0.035, 0.03, at=(wx, 2.70, wz + dz), bevel=0.0) for dz in (-0.3, 0.0, 0.3)]
    stand.add('hull', 'dark', kit.join(*ribs))

    # Its two doors, built shut, following the underside's rise toward the nose.
    rise = math.tan(math.radians(2.5))
    for node, px, sx in (('well_nose_port', 0.3, -1), ('well_nose_stbd', -0.3, 1)):
        leaf = kit.box(0.29, 0.025, 1.18, at=(px + sx * 0.145, 2.51, wz), bevel=0.006)
        arms = [kit.box(0.025, 0.07, 0.05, at=(px + sx * 0.03, 2.55, wz + dz), bevel=0.0) for dz in (-0.4, 0.4)]
        for bm in (leaf, *arms):
            for v in bm.verts:
                v.co.y += (v.co.z - wz) * rise
        stand.add(node, 'under', leaf)
        stand.add(node, 'metal', kit.join(*arms))
