# The Invisible Jet's fuselage, as Blender builds it: the dark radome and the pitot probe, the
# forward fuselage with the cockpit's shoulders and its open well, the two raked cheek intakes with
# their splitters and dark ducts, the spine and engine box closing to the flat end plate round the
# nozzles, the gear bays' recesses, the lamp bezels, the nose's vanes and blade antenna, the ladder
# bay's door, hairline seams with fastener rows on the forward flanks, and the shimmer's shell.
#
# Frame (measures.py): metres, +z the nose, +y up, the deck at y 0, +x port. The probe's tip is at
# z = M.NOSE['probe'] exactly; the skin ends at z = M.END in a flat end plate ('burnt').
#
# For the page:
# - the serial's faces: both flanks, z 5.55 to 6.55, y 1.86 to 2.34 (M.SERIAL_BOX), facing +-x; the
#   skin there is the stations' exactly (M.half_at), with no seam, rivet or fitting on it.
# - the lamps: a bezel ring open round each of NAV_LAMPS port (1.49, 2.6, 1.6) and starboard
#   (-1.49, 2.6, 1.6), on the intakes' outer walls (move the page's red and green lenses there from
#   M.LAMPS 'port' and 'starboard', now inside the ducts), and M.LAMPS belly and landing; inner
#   radius 0.055 (> M.LAMP_R); nothing over the point.
# - the probe: 'leg' paint, 1.5 cm across at its root to 6 mm at the tip, from a short cone fairing.
# - the top line: z 8.78 to 4.80 is M.top_at(z) exactly; z 1.25 to 1.62 is lowered to the deck by
#   the shoulder's fairing (up to 0.17 m under top_at at z 1.57), from z 1.25 aft it is top_at.
# - the well: open for |x| <= 0.86, y >= 2.15, z 2.39 to 4.46; the deck inside the rails is at
#   M.opening(z)['sill'] - 0.05, the rail line at x = M.opening(z)['half'] + 0.03, y = sill.
# - the ladder's rail plate (M.LADDER['plate']) is left clear; the ladder bay's door is outlined on
#   the port flank, z 2.8 to 3.3, y 1.9 to 3.0.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
SEGS = 40                                             # round the fuselage
SHOULDER = (1.25, 1.62, 4.78, 5.1)                    # z: the fairing starts, is whole, is whole, ends
NAV_LAMPS = {'port': (1.49, 2.6, 1.6), 'starboard': (-1.49, 2.6, 1.6)}   # red, green: on the intakes' outer walls
GRID = []                                             # (us, zs) of the fuselage's loft, set by build()
SPLIT = 0.10                                          # the splitter's gap off the fuselage's side (clears the nav lamps' lenses)


def smooth(k):
    k = M.clamp(k)
    return k * k * (3 - 2 * k)


def st(z):
    return shipkit.station_at(M.STATIONS, z)


def shoulder_w(z):
    a, b, c, d = SHOULDER
    if z < a or z > d:
        return 0.0
    if z < b:
        return smooth((z - a) / (b - a))
    if z > c:
        return smooth((d - z) / (d - c))
    return 1.0


def skin(z, u):
    """The fuselage's surface at z and angle u (0 the top, toward +x): the stations' section, its
    upper half drawn over a shoulder to the canopy's rail line where the cockpit is."""
    s = st(z)
    p = shipkit.section_point(s, u)
    w = shoulder_w(z)
    if w > 0 and math.cos(u) > 0:
        zc = min(max(z, 1.62), 4.78)
        o = M.opening(zc)
        hx, sill, rx, cy, n2 = o['half'] + 0.03, o['sill'], s['rx'], s['cy'], 3.5
        f = max(0.05, 1 - (hx / rx) ** n2) ** (1 / n2)
        h = (sill - cy) / f
        sn, cs = math.sin(u), math.cos(u)
        qx = math.copysign(abs(sn) ** (2 / n2), sn) * rx
        qy = cy + h * abs(cs) ** (2 / n2)
        if abs(qx) < hx:
            qy = min(qy, sill - 0.05 * smooth((hx - abs(qx)) / 0.04))
        p = p.lerp(Vector((qx, qy, z)), w)
    return p


def surface(u, v, off):
    """skin() as a surface(u, v, off) for seamed() and kit.shell(): v is z."""
    p = skin(v, u)
    if not off:
        return p
    a, b = skin(v, u - 1e-3), skin(v, u + 1e-3)
    n = Vector((a.y - b.y, b.x - a.x, 0.0))
    if n.length < 1e-9:
        n = Vector((math.sin(u), math.cos(u), 0.0))
    return p + n.normalized() * off


def rings_z():
    _, zs = shipkit.fuselage_lines(M.BODY_STATIONS, SEGS, 0.6)
    extra = [M.END + 0.02, 1.25, 1.44, 1.62, 4.78, 4.94, 5.1]
    zs = sorted(set(round(z, 4) for z in zs + extra if M.END + 0.02 <= z <= M.NOSE['radome']))
    out = []
    for z in zs:
        if not out or z - out[-1] > 0.2 or z in (1.25, 1.44, 1.62, 4.78, 4.94, 5.1, round(M.END + 0.02, 4)):
            out.append(z)
    return out


def loft_rings(rings, cap=True):
    """A closed skin through rings of points (lists of equal length), capped at both ends."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(rings[0])
    for low, high in zip(vs, vs[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((low[j], low[k], high[k], high[j]))
    if cap:
        bm.faces.new(list(reversed(vs[0])))
        bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def tube_rings(outer, inner):
    """A closed thick-walled tube: outer rings front to back, inner rings the same z."""
    bm = bmesh.new()
    vo = [[bm.verts.new(p) for p in r] for r in outer]
    vi = [[bm.verts.new(p) for p in r] for r in inner]
    n = len(outer[0])
    for rings in (vo, vi):
        for low, high in zip(rings, rings[1:]):
            for j in range(n):
                k = (j + 1) % n
                bm.faces.new((low[j], low[k], high[k], high[j]))
    for a, b in ((vo[0], vi[0]), (vo[-1], vi[-1])):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


###############
# The intake (port; the starboard one is its mirror)
###############

I = M.INTAKE


def shear(y, zn):
    """The lip's rake: the top lip I['rake'] ahead of the bottom one, fading out aft."""
    fade = smooth((zn + 0.8) / (I['lip'] + 0.8))
    return -I['rake'] * (I['top'] - y) / (I['top'] - I['bottom']) * fade


def rrect(x0, x1, y0, y1, r_in, r_out, nper):
    pts = []
    for (cx, cy, r, a0) in ((x1 - r_out, y1 - r_out, r_out, 0), (x0 + r_in, y1 - r_in, r_in, 90),
                            (x0 + r_in, y0 + r_in, r_in, 180), (x1 - r_out, y0 + r_out, r_out, 270)):
        for i in range(nper):
            a = math.radians(a0 + 90 * i / (nper - 1))
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def ring_at(zn, x0, x1, y0, y1, r_in, r_out, nper):
    return [Vector((x, y, zn + shear(y, zn))) for x, y in rrect(x0, x1, y0, y1, r_in, r_out, nper)]


def fus_half(z):
    return M.half_at(z, 2.4)


INTAKE_Z = [I['lip'], 2.2, 2.0, 1.75, 1.5, 1.0, 0.4, -0.3, -1.0, -1.6, -2.2, -2.6, -2.9, I['end']]


def intake_section(zn, pull=0.0):
    """x inner, x outer, y bottom, y top of the intake's outer skin at nominal z zn."""
    k = smooth((-1.0 - zn) / (-1.0 - I['end']))
    xo = M.lerp(I['outer'], M.half_at(I['end'], 2.5) - 0.03, k)
    xi = fus_half(zn) + SPLIT if zn >= I['lip'] - 0.6 else 0.90
    yt = I['top'] if zn >= -2.6 else M.lerp(I['top'], 2.80, smooth((-2.6 - zn) / 0.6))
    yb = M.lerp(I['bottom'], 2.15, smooth((-1.6 - zn) / (-1.6 - I['end'])))
    return xi + pull, xo - pull, yb + pull, yt - pull


def duct_section(zn, grow=0.0):
    """The duct's bore at nominal z zn: 3 cm inside the lip, narrowing and turning in as it goes."""
    k = smooth((I['lip'] - zn) / 1.3)
    xi = fus_half(I['lip']) + SPLIT + 0.03
    return (xi - grow, M.lerp(I['outer'] - 0.03, I['outer'] - 0.12, k) + grow,
            M.lerp(I['bottom'] + 0.03, I['bottom'] + 0.16, k) - grow, M.lerp(I['top'] - 0.03, I['top'] - 0.12, k) + grow)


def intake():
    nper = 5
    rings = [ring_at(z, *intake_section(z), 0.03, 0.085, nper) for z in INTAKE_Z]
    outer = loft_rings(rings)
    cz = [I['lip'] + 0.3, I['lip'], 1.8, 1.4, I['lip'] - 1.3]
    cutter = loft_rings([ring_at(z, *duct_section(z), 0.03, 0.06, nper) for z in cz])
    bay = kit.box(0.40, 0.30, 1.05, at=(M.GEAR['main']['leg_x'], I['bottom'] - 0.0, -0.725), bevel=0.02)
    outer = kit.carve(outer, kit.join(cutter, bay))
    lz = [1.95, 1.8, 1.4, I['lip'] - 1.28]
    liner = tube_rings([ring_at(z, *duct_section(z, 0.012), 0.03, 0.06, nper) for z in lz],
                       [ring_at(z, *duct_section(z, -0.006), 0.03, 0.06, nper) for z in lz])
    back = loft_rings([ring_at(z, *duct_section(z, -0.006), 0.03, 0.06, nper) for z in (I['lip'] - 1.22, I['lip'] - 1.31)])
    xi, xo, yb, yt = intake_section(I['lip'])
    lip = [p for p in ring_at(I['lip'] + 0.002, xi + 0.015, xo - 0.015, yb + 0.015, yt - 0.015, 0.02, 0.07, nper)]
    edge = kit.tube(lip + lip[:2], 0.017, segments=6, steps=1)
    gx = M.GEAR['main']['leg_x']
    roof = kit.box(0.38, 0.03, 1.03, at=(gx, I['bottom'] + 0.135, -0.725), bevel=0.005)
    return {'outer': outer, 'dark': kit.join(liner, back, roof), 'lip': edge}


def intake_shell():
    rings = [ring_at(z, *intake_section(z, 0.03), 0.02, 0.06, 2) for z in (I['lip'] - 1.35, 0.0, -1.6, -2.6, I['end'])]
    for r in rings[1:]:
        for p in r:
            p.x = max(p.x, 0.93) if p.x < 1.0 else p.x
    return loft_rings(rings)


###############
# Small fittings
###############


def bezel(at, axis, r_in=0.055, r_out=0.08, h=0.03, cup=0.0):
    """A ring round a lamp's point, its face h out along axis from at - cup."""
    prof = [(r_in, h * 0.4), (r_out - 0.006, h * 0.5), (r_out, h * 0.2), (r_out, -0.06 - cup), (r_in, -0.06 - cup)]
    bm = kit.lathe(list(reversed(prof)), segments=24, closed=True)
    bm = shipkit.along(bm, Vector(axis))
    return kit.move(bm, *at)


def door_outline(u0, u1, z0, z1, w=0.007, lift=0.003):
    """A door's outline as four thin strips on the skin, w wide, abutting at the corners: along u
    on the loft's own angles (so it follows the facets), along z on its rings."""
    us, zs = GRID
    du = w / 0.6                                      # the same width round the side (radius about 0.6)
    lu = shipkit._lines(us, u0, u1, True)
    lz = shipkit._lines(zs, z0 + w, z1 - w)
    parts = [shipkit._strip(surface, lu, z0 + w / 2, True, w / 2, lift),
             shipkit._strip(surface, lu, z1 - w / 2, True, w / 2, lift),
             shipkit._strip(surface, lz, u0 + du / 2, False, w / 2, lift),
             shipkit._strip(surface, lz, u1 - du / 2, False, w / 2, lift)]
    return kit.join(*parts)


def door_fasteners(u0, u1, z0, z1, w, pitch=0.075, r=0.0045):
    """A row of flush fasteners just inside a door's outline, all round it."""
    du = w / 0.6
    inset_z, inset_u = w + 0.014, du + 0.014 / 0.6
    pts = []
    for z in (z0 + inset_z, z1 - inset_z):
        n = max(2, round(abs(u1 - u0) * 0.6 / pitch))
        pts += [(M.lerp(u0 + inset_u, u1 - inset_u, k / n), z, True) for k in range(n + 1)]
    for u in (u0 + inset_u, u1 - inset_u):
        n = max(2, round((z1 - z0) / pitch))
        pts += [(u, M.lerp(z0 + inset_z, z1 - inset_z, k / n), False) for k in range(1, n)]
    out = []
    for u, z, _ in pts:
        p = surface(u, z, 0.0)
        nrm = (surface(u, z, 1.0) - p).normalized()
        out.append(shipkit._rivet(p, nrm, Vector((0.0, 0.0, 1.0)), r, 0.002))
    return kit.join(*out)


def frame_ribbon(z, spans, w=0.017, lift=0.003):
    """A main frame station's seam, w wide, round the arcs of u in spans, on the loft's own angles."""
    return kit.join(*[shipkit._strip(surface, shipkit._lines(GRID[0], a, b, True), z, True, w / 2, lift) for a, b in spans])


def u_at(z, y):
    """The angle u of the skin at height y on +x (searched on skin())."""
    best, bu = 9.0, 0.0
    for i in range(1, 200):
        u = math.pi * i / 200
        d = abs(skin(z, u).y - y)
        if d < best:
            best, bu = d, u
    return bu


def build(stand):
    # The fuselage: the stations' skin with the cockpit's shoulders, cut open for the well and the nose bay.
    zs = rings_z()
    us = [TAU * j / SEGS for j in range(SEGS)]
    GRID[:] = [us, zs]
    fus = loft_rings([[skin(z, u) for u in us] for z in reversed(zs)])
    o = M.opening(3.4)
    well = kit.box(1.72, 2.0, 4.46 - 2.39, at=(0.0, 2.15 + 1.0, (4.46 + 2.39) / 2), bevel=0.0)
    nose_bay = kit.box(0.52, 0.65, 1.0, at=(0.0, 2.05 - 0.325, 6.35), bevel=0.01)
    fus = kit.carve(fus, kit.join(well, nose_bay))
    stand.add('body', 'hull', fus, smooth=40)
    stand.add('body', 'dark', kit.box(0.50, 0.04, 0.98, at=(0.0, 2.04, 6.35), bevel=0.004))

    # The radome: drooping, pointed, dark, unseamed; a crisp joint ring where it meets the fuselage.
    stand.add('body', 'radome', shipkit.fuselage(M.RADOME_STATIONS[::2] + [M.RADOME_STATIONS[-1]], segments=SEGS, ring=0.3))
    js = [dict(st(z)) for z in (M.NOSE['radome'] - 0.012, M.NOSE['radome'] + 0.012)]
    stand.add('body', 'seam', shipkit.fuselage(js, segments=SEGS, ring=0.05, inset=-0.003))

    # The end plate round the nozzles.
    es = [dict(st(z)) for z in (M.END, M.END + 0.04)]
    stand.add('body', 'burnt', shipkit.fuselage(es, segments=SEGS, ring=0.05, inset=0.004))

    # The probe: a thin dark tube (frames 01, 03: it hardly catches the light) from a short cone
    # fairing in the radome's tip, tapering to its point at z = M.NOSE['probe'] exactly.
    tip = M.NOSE['probe']
    prof = [(0.0, 8.74), (0.015, 8.74), (0.012, 9.10), (0.008, 9.55), (0.006, tip - 0.012), (0.0, tip)]
    probe = kit.turn(kit.lathe(prof, segments=12), 'x', 90)
    probe = kit.join(probe, kit.turn(kit.lathe([(0.0, 8.62), (0.034, 8.62), (0.030, 8.74), (0.016, 8.84), (0.0, 8.84)], segments=16), 'x', 90))
    stand.add('body', 'leg', kit.move(probe, 0.0, 2.30, 0.0))

    # The intakes.
    port = intake()
    star = {k: kit.mirror(kit.copy(v)) for k, v in port.items()}
    for side in (port, star):
        stand.add('body', 'hull', side['outer'], smooth=40)
        stand.add('body', 'dark', side['dark'])
        stand.add('body', 'hull', side['lip'])        # frames 03, 04: a thin lip in the fuselage's grey

    # Seams and fasteners on the grey fuselage; the serial's box and the deck left clean.
    def rivets(p):
        return 1.9 < p.y < 2.8 and 2.4 < p.z < 7.0 and not (5.5 < p.z < 6.6 and 1.82 < p.y < 2.38)
    sb = M.SERIAL_BOX
    ua = min(u_at(z, sb['y'][1]) for z in (sb['z'][0], sb['z'][1])) - 0.06
    ub = max(u_at(z, sb['y'][0]) for z in (sb['z'][0], sb['z'][1])) + 0.06
    grid = (us, list(zs))
    pieces = [(0.0, TAU, M.END + 0.05, 1.2, 3),
              (1.15, TAU - 1.15, 1.2, 5.15, 5),
              (0.0, TAU, 5.15, 5.55, 7),
              (0.0, ua, 5.55, 6.55, 11), (ub, TAU - ub, 5.55, 6.55, 13), (TAU - ua, TAU, 5.55, 6.55, 17),
              (0.0, TAU, 6.55, M.NOSE['radome'] - 0.02, 19)]
    seams, rv = [], []
    for u0, u1, v0, v1, seed in pieces:
        out = shipkit.seamed(surface, u0, u1, v0, v1, grid=grid, panel_size=(1.5, 1.6), seed=seed, rivets=rivets, pitch=0.22)
        seams.append(out['seams'])
        rv.append(out['rivets'])
        out['tones'].free()
    stand.add('body', 'seam', kit.join(*seams))
    stand.add('body', 'metal', kit.join(*rv))

    # The ladder bay's door on the port flank, two flush latches; access doors behind the radome.
    l0, l1 = u_at(3.05, 3.0), u_at(3.05, 1.9)
    stand.add('body', 'seam', door_outline(l0, l1, M.LADDER['z'][0], M.LADDER['z'][1]))
    latches = []
    for y in (2.2, 2.7):
        u = u_at(3.05, y)
        latches.append(kit.shell(surface, u - 0.02, u + 0.02, 3.18, 3.26, depth=0.003, sink=0.004, chamfer=0.001, nu=2, nv=1))
    # The doors that must read from walking distance get 1.7 cm outlines (frames 05, 06: clear
    # panel breaks): the gun bay behind the radome, the avionics doors under the cockpit.
    WIDE = 0.017
    a0, a1 = u_at(6.9, 2.88), u_at(6.9, 2.52)                 # above the widest line, off the front view's silhouette
    b0, b1 = u_at(3.9, 2.72), u_at(3.9, 2.02)
    acc, fas = [], []
    for (u0, u1, z0, z1) in ((a0, a1, 6.62, 7.0), (b0, b1, 3.5, 4.35)):
        d, f = door_outline(u0, u1, z0, z1, WIDE), door_fasteners(u0, u1, z0, z1, WIDE)
        acc += [d, kit.mirror(kit.copy(d))]
        fas += [f, kit.mirror(kit.copy(f))]
    # The main frame stations' seams, as wide: ahead of the cockpit, behind it over the top and
    # under the belly (the intakes cover the sides), and the engine box's break.
    def spans_clear(z):
        ut, ub = u_at(z, I['top'] + 0.02), u_at(z, I['bottom'] - 0.02)
        return [(0.0, ut), (TAU - ut, TAU), (ub, TAU - ub)]
    acc += [frame_ribbon(5.15, [(0.0, TAU)]), frame_ribbon(1.15, spans_clear(1.15)),
            frame_ribbon(-1.6, spans_clear(-1.6)), frame_ribbon(-4.4, [(0.0, TAU)])]
    stand.add('body', 'seam', kit.join(*acc))
    stand.add('body', 'metal', kit.join(*latches, *fas))

    # Lamp bezels.
    L = M.LAMPS
    # The flank lamps stand on the intakes' outer walls (frame 03), 1 cm off the wall: the page
    # moves its lenses from M.LAMPS 'port' and 'starboard' to NAV_LAMPS.
    bz = [bezel(NAV_LAMPS['port'], (1, 0, 0)), bezel(NAV_LAMPS['starboard'], (-1, 0, 0)),
          bezel(L['belly'], (0, -1, 0), h=0.02, cup=0.06), bezel(L['landing'], (0, -1, 0), h=0.02, cup=0.08)]
    stand.add('body', 'metal', kit.join(*bz))

    # The nose's vanes either side, the blade antenna and a hatch plate under it.
    vanes = []
    for sx in (1, -1):
        x = M.half_at(7.3, 2.38)
        v = kit.box(0.10, 0.008, 0.035, at=(sx * (x + 0.045), 2.38, 7.3), bevel=0.002)
        vanes.append(v)
        vanes.append(kit.cylinder(0.018, 0.04, at=(sx * (x + 0.005), 2.38, 7.3), axis='x', segments=8, bevel=0.003))
    stand.add('body', 'metal', kit.join(*vanes))
    yb = M.belly_at(7.55)
    blade = kit.extrude([(7.70, yb + 0.03), (7.50, yb + 0.03), (7.58, yb - 0.10), (7.66, yb - 0.10)], 0.012, bevel=0.002, plane='zy')
    stand.add('body', 'leg', blade)
    hp = kit.shell(surface, math.pi - 0.18, math.pi + 0.18, 7.9 - 0.75, 7.9 - 0.4, depth=0.003, sink=0.005, chamfer=0.002, nu=4, nv=2)
    stand.add('body', 'seam', hp)

    # The shimmer's shell: the stations 3 cm in, each intake's outer box 3 cm in.
    # Rings of skin() itself, so the shell stays under the shoulders; it starts behind the intakes'
    # ducts and is cut clear of the well and the gear bays, so it never shows through an opening.
    sz = [8.5, 7.8, 7.05, 6.15, 5.1, 4.78, 3.55, 2.5, 1.62, 1.25, 0.3, -1.0, -2.5, -4.0, -5.0, -6.0, M.END + 0.03]
    sh = loft_rings([[surface(TAU * j / 22, z, -0.03) for j in range(22)] for z in sz])
    gx = M.GEAR['main']['leg_x']
    holes = kit.join(kit.box(1.80, 2.0, 4.52 - 2.33, at=(0.0, 2.12 + 1.0, (4.52 + 2.33) / 2), bevel=0.0),
                     kit.box(0.58, 0.70, 1.06, at=(0.0, 2.08 - 0.35, 6.35), bevel=0.0),
                     kit.box(0.46, 0.36, 1.11, at=(gx, I['bottom'], -0.725), bevel=0.0),
                     kit.box(0.46, 0.36, 1.11, at=(-gx, I['bottom'], -0.725), bevel=0.0))
    ish = intake_shell()
    stand.add('shell', 'shell', kit.carve(kit.join(sh, ish, kit.mirror(intake_shell())), holes), smooth=60)
