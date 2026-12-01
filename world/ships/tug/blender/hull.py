# The Tug's hull box, modelled for the Blender hull (node 'body'): the closed steel shell of the box
# with its radiused chine and deck edge, the raked bow with its chamfered corners and the stairwell
# slot, the half-round fender belt with its moulded ribs and yellow top band, the tyres hung under
# it, the rub rails, the side strakes and web frames, the forefoot grille and the four leg wells as
# real recesses, the belly's ribs, lift mounts, plumbing and drain plugs, and the aft deck's rails,
# bollards, roller fairlead, hatch coaming and navigation lamps.
#
# Frame: the contract's (world/ships/contract.md): metres, +z the nose, +y up, the hangar deck at
# y 0, +x the ship's own left (port). Every number comes from measures.py.
#
# For the page:
# - each black side, z -2.0..3.2, y 2.5..4.3, facing +x and -x: flat and clean for the TG-16 name
#   (NAME), no seams, ribs or rivets on it;
# - the pushing face, z 11.6, y KNEE 3.3..BELT foot 4.2, x -3.8..-1.42 and -0.08..3.8, facing +z:
#   flat for the chevrons (the tyres hang 0.14 in front of it);
# - the chamfer plate backings, 1.1 by 0.5, middle (+-4.4, 3.94, 11.0) less 0.04 out, facing
#   (+-1, 0, 1): 'dark', flat, for the TG-16 plates;
# - the well mouths' frames, 0.25 wide round each 2 m mouth at (+-5.0, 3.08, 7.6 / -6.6), facing
#   +-x: flat, for the chevron paint;
# - the deck top, y 5.0, the whole of it: flat for the deck picture;
# - the belly, y 2.0, between the ribs (every 2.4 m from z -9.0): flat for the belly picture;
# - the nav lamp lenses at M.NAV and the bow lamp lenses at M.BOW_LAMPS, for the glows.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TH = 0.24                                                                      # the shell's plate, outer face to the cavity
ST = 0.14                                                                      # the stern wall: the engine room starts at z -9.85
FORE = M.BOW - M.CHAMFER                                                       # 10.4: where the chamfers begin
NOSE = math.sqrt(0.5)


def rect(w, yb, yt, rb, rt, nb=6, nt=2):
    """The box's section at one z: a rectangle x -w..w, y yb..yt, its belly corners rounded rb and its
    deck corners rt, anticlockwise seen from +z."""
    pts = []
    for cx, cy, r, a0, n in ((w - rt, yt - rt, rt, 0, nt), (-w + rt, yt - rt, rt, 90, nt), (-w + rb, yb + rb, rb, 180, nb), (w - rb, yb + rb, rb, 270, nb)):
        for k in range(n + 1):
            a = math.radians(a0 + 90.0 * k / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def width(z):
    return M.HALF - max(0.0, z - FORE)


def bottom(z):
    return M.BELLY + max(0.0, z - M.FOREFOOT) * (M.KNEE - M.BELLY) / (M.BOW - M.FOREFOOT)


def shell():
    """One closed hollow solid: the outer skin lofted through sections from the stern to the bow face
    (true planes on the chamfers and the rake) and a cavity TH inside it."""
    bm = bmesh.new()
    zo = [M.STERN, FORE, M.FOREFOOT, M.BOW]
    zi = [M.STERN + ST, FORE, M.FOREFOOT, M.BOW - TH]
    def rings(zs, inner):
        out = []
        for z in zs:
            if inner:
                pts = rect(width(z) - TH, bottom(z) + TH, M.DECK - TH, 0.08, 0.03, 1, 1)
            else:
                pts = rect(width(z), bottom(z), M.DECK, 0.25, 0.06)
            out.append([bm.verts.new((x, y, z)) for x, y in pts])
        return out
    for inner, zs in ((False, zo), (True, zi)):
        rs = rings(zs, inner)
        n = len(rs[0])
        for a, b in zip(rs, rs[1:]):
            for k in range(n):
                q = (a[k], a[(k + 1) % n], b[(k + 1) % n], b[k])
                bm.faces.new(q[::-1] if inner else q)
        first, last = rs[0], rs[-1]
        bm.faces.new(first if inner else first[::-1])
        bm.faces.new(last[::-1] if inner else last)
    bm.normal_update()
    return bm


def prism(outline, x0, x1):
    """A side outline (z, y) made solid from x0 to x1, unbevelled."""
    return kit.extrude(outline, x1 - x0, bevel=0.0, plane='zy', at=((x0 + x1) / 2, 0, 0))


def slab(x0, y0, z0, x1, y1, z1, bevel=0.0):
    x0, x1 = sorted((x0, x1))
    y0, y1 = sorted((y0, y1))
    z0, z1 = sorted((z0, z1))
    if max(x1 - x0, y1 - y0, z1 - z0) < 1.0:
        bevel = 0.0                                                            # small pieces: square edges, the budget's
    return kit.box(x1 - x0, y1 - y0, z1 - z0, at=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), bevel=bevel)


def rod(p0, p1, r, segments=8):
    """A plain round bar from p0 to p1: 4 * segments triangles."""
    a, b = Vector(p0), Vector(p1)
    bm = kit.lathe([(0, -(b - a).length / 2), (r, -(b - a).length / 2), (r, (b - a).length / 2), (0, (b - a).length / 2)], segments)
    shipkit.along(bm, b - a)
    return kit.move(bm, *((a + b) / 2))


def split(bm, key):
    """bm's faces sorted by key(face) into one bmesh each: {key: bmesh}."""
    bm.faces.index_update()
    groups = {}
    for f in bm.faces:
        groups.setdefault(key(f), set()).add(f.index)
    out = {}
    for k, keep in groups.items():
        c = bm.copy()
        c.faces.index_update()
        bmesh.ops.delete(c, geom=[f for f in c.faces if f.index not in keep], context='FACES')
        out[k] = c
    return out


def paint_of(f):
    n, c = f.normal, f.calc_center_median()
    if abs(c.x) < width(c.z) - TH + 0.01 and bottom(c.z) + TH - 0.01 < c.y < M.DECK - TH + 0.01 and M.STERN + ST - 0.01 < c.z < M.BOW - TH + 0.01:
        return 'inside'                                                        # the cavity, seen nowhere
    if n.y > 0.7:
        return 'deck' if c.y > M.DECK - 0.05 else 'inside'                     # the hatch's well floor below the deck
    if n.y < -0.9 and c.y < M.BELLY + 0.05:
        return 'belly'
    if c.y < M.BELLY + 0.24 and c.z < M.FOREFOOT and n.z < 0.5:
        return 'rust'                                                          # the chine
    return 'side'


def sweep(path, section, grooves=None):
    """A moulding along a plan path [(x, z)...] (outward to the path's right as it runs from +x...):
    section (out, y) points, out measured along each leg's outward normal, mitred at the corners.
    grooves: (pitch, depth, out_min): upright notches cut into the points with out >= out_min."""
    legs = []
    for (ax, az), (bx, bz) in zip(path, path[1:]):
        d = Vector((bx - ax, bz - az))
        legs.append((Vector((ax, az)), Vector((bx, bz)), d.length, Vector((d.y, -d.x)).normalized()))
    stations = []                                                             # (point, normal, scale, notch)
    for i, (a, b, length, n) in enumerate(legs):
        def corner(j):
            if j == 0 or j == len(legs):
                return legs[min(j, len(legs) - 1)][3], 1.0
            m = (legs[j - 1][3] + legs[j][3]).normalized()
            return m, 1.0 / m.dot(legs[j][3])
        m0, s0 = corner(i)
        stations.append((a, m0, s0, False))
        if grooves:
            pitch, depth, omin = grooves
            k = pitch / 2
            while k < length - 0.06:
                for dk, notch in ((-0.025, False), (0.0, True), (0.025, False)):
                    stations.append((a + (b - a) * ((k + dk) / length), n, 1.0, notch))
                k += pitch
    m, s = corner(len(legs))
    stations.append((legs[-1][1], m, s, False))
    bm = bmesh.new()
    rings = []
    for p, n, s, notch in stations:
        ring = []
        for o, y in section:
            oo = o - (grooves[1] if notch and o >= grooves[2] else 0.0)
            q = p + n * oo * s
            ring.append(bm.verts.new((q.x, y, q.y)))
        rings.append(ring)
    k = len(section)
    for a, b in zip(rings, rings[1:]):
        for j in range(k):
            bm.faces.new((a[j], a[(j + 1) % k], b[(j + 1) % k], b[j]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


COUNT = {}


def build(stand):
    tag = ['shell']
    def add(node, paint, shape, smooth=35.0):
        parts = shape.values() if isinstance(shape, dict) else [shape]
        COUNT[tag[0]] = COUNT.get(tag[0], 0) + sum(len(f.verts) - 2 for p in parts for f in p.faces)
        stand.add(node, paint, shape, smooth)
    _build(stand, add, tag)
    print('PARTCOUNT', COUNT)


def _build(stand, add, tag):
    hull = shell()

    # The stairwell: cut through the deck, the bow face and the forefoot above the stair's soffit.
    sx0, sx1, sz0 = M.SLOT['x0'], M.SLOT['x1'], M.SLOT['z0']
    zs = [sz0 + 0.25 * k for k in range(16)]
    hull = kit.carve(hull, prism([(z, M.soffit(z)) for z in zs] + [(zs[-1], 6.5), (sz0, 6.5)], sx0, sx1))

    # The leg wells: 2 m square, 0.28 deep, at each hard point.
    for hx, hy, hz in M.LEG_HARD:
        s = 1 if hx > 0 else -1
        hull = kit.carve(hull, kit.box(0.6, M.WELL, M.WELL, at=(s * (M.HALF - 0.28 + 0.3), 3.08, hz), bevel=0.0))

    # The forefoot grille recesses, 0.12 deep in the rake either side of the slot.
    rake = Vector((0.0, -(M.BOW - M.FOREFOOT), M.KNEE - M.BELLY)).normalized()
    mid = Vector((0.0, (M.BELLY + M.KNEE) / 2, (M.FOREFOOT + M.BOW) / 2))
    grilles = ((1.81, 3.38), (-2.56, 1.88))
    for gx, gw in grilles:
        cut = kit.box(gw, 1.2, 0.24, bevel=0.0)
        hull = kit.carve(hull, shipkit.place(cut, mid + Vector((gx, 0, 0)), rake))

    # The hatch's well: 0.2 below the deck inside the coaming.
    h = M.HATCH
    hull = kit.carve(hull, slab(h['x0'] + 0.06, M.DECK - 0.2, h['z0'] + 0.06, h['x1'] - 0.06, M.DECK + 0.3, h['z1'] - 0.06))

    for paint, part in split(hull, paint_of).items():
        add('body', paint, part)

    tag[0] = 'lining'
    # Lining of the stairwell's walls and its soffit, so no void shows down the slot.
    knee_z = (15.7 - 2.0 + 1.3 * M.FOREFOOT) / 2.5                            # where the soffit meets the forefoot's underside
    side = [(z, M.soffit(z)) for z in zs if z < knee_z] + [(knee_z, bottom(knee_z)), (M.BOW, M.KNEE), (M.BOW - 0.005, M.KNEE), (M.BOW - 0.005, M.DECK - 0.01), (sz0, M.DECK - 0.01)]
    side = [(z, y) for z, y in side]
    add('body', 'dark', prism(side[:-4] + [(M.BOW - 0.005, M.KNEE), (M.BOW - 0.005, M.DECK - 0.01), (sz0, M.DECK - 0.01)], sx0 - 0.14, sx0 - 0.005))
    add('body', 'dark', prism(side[:-4] + [(M.BOW - 0.005, M.KNEE), (M.BOW - 0.005, M.DECK - 0.01), (sz0, M.DECK - 0.01)], sx1 + 0.005, sx1 + 0.14))
    soff = [(z, M.soffit(z) - 0.004) for z in zs if z < knee_z] + [(knee_z, M.soffit(knee_z) - 0.004)]
    add('body', 'dark', prism(soff + [(p[0], p[1] - 0.16) for p in reversed(soff)], sx0 - 0.13, sx1 + 0.13))

    tag[0] = 'wells'
    # Leg wells: closed back, lined sides, a flat frame round the mouth and the socket boss.
    for hx, hy, hz in M.LEG_HARD:
        s = 1 if hx > 0 else -1
        X = lambda a, b: (min(s * a, s * b), max(s * a, s * b))
        def box(a, b, y0, y1, z0, z1, paint, bevel=0.0):
            x0, x1 = X(a, b)
            add('body', paint, slab(x0, y0, z0, x1, y1, z1, bevel))
        box(4.66, 4.72, 2.05, 4.12, hz - 1.04, hz + 1.04, 'inside')
        box(4.70, 4.99, 4.04, 4.12, hz - 1.04, hz + 1.04, 'dark')
        box(4.70, 4.93, 2.05, 2.12, hz - 1.04, hz + 1.04, 'dark')
        for e in (-1, 1):
            box(4.70, 4.99, 2.05, 4.12, hz + e * 0.96, hz + e * 1.05, 'dark')
            box(4.97, 5.04, 2.1, M.RUB + 0.01, hz + e * 0.96 if e > 0 else hz - 1.25, hz + 1.25 if e > 0 else hz - 0.96, 'side')
        box(4.97, 5.04, 4.04, M.RUB + 0.01, hz - 0.96, hz + 0.96, 'side')
        box(4.86, 5.04, 2.04, 2.12, hz - 0.96, hz + 0.96, 'side')
        add('body', 'steel', rod((s * 4.7, 3.3, hz), (s * 4.95, 3.3, hz), 0.24, 12))

    tag[0] = 'grille'
    # The forefoot grille: a closed dark back, a dense field of bars, a frame round the mouth.
    for gx, gw in grilles:
        at = mid + Vector((gx, 0, 0))
        pieces = {'inside': [kit.box(gw - 0.02, 1.18, 0.03, at=(0, 0, -0.1), bevel=0.0)], 'dark': [], 'rib': []}
        for e in (-1, 1):
            pieces['rib'].append(kit.box(gw + 0.16, 0.08, 0.05, at=(0, e * 0.64, 0.0), bevel=0.012))
            pieces['rib'].append(kit.box(0.08, 1.2, 0.05, at=(e * (gw / 2 + 0.04), 0, 0.0), bevel=0.012))
        for q in range(1, 4):
            pieces['rib'].append(kit.box(0.04, 1.18, 0.07, at=(-gw / 2 + gw * q / 4, 0, -0.05), bevel=0.0))
        for paint, bms in pieces.items():
            if bms:
                add('body', paint, shipkit.place(kit.join(*bms), at, rake))

    tag[0] = 'belt'
    # The fender belt round the bow face and chamfers, split at the slot, its yellow band on top.
    belt = [(-0.02, M.BELT[0]), (0.36, M.BELT[0] + 0.08), (0.5, 4.55), (0.42, 4.88), (-0.02, M.BELT[1])]  # a half-round fender, its crown under the band
    band = [(-0.02, M.DECK - 0.03), (0.3, M.DECK - 0.03), (0.32, M.DECK + 0.06), (0.29, M.DECK + 0.09), (-0.02, M.DECK + 0.09)]
    paths = ([(sx1, M.BOW), (M.HALF - M.CHAMFER, M.BOW), (M.HALF, FORE)],
             [(-M.HALF, FORE), (-M.HALF + M.CHAMFER, M.BOW), (sx0, M.BOW)])
    for path in paths:
        add('body', 'rubber', sweep(path, belt, grooves=(0.24, 0.12, 0.3)), 50.0)
        add('body', 'yellow', sweep(path, band))

    tag[0] = 'tyres'
    # The tyres hung on chains under the belt.
    tyre = [(0.2, -0.1), (0.3, -0.145), (0.39, -0.075), (0.39, 0.075), (0.3, 0.145), (0.2, 0.1)]  # rounded shoulders, a bead at the rim
    for tx in (-3.1, -2.15, 1.0, 2.15):
        t = shipkit.aim(kit.lathe(tyre, 24, closed=True), '+z')
        add('body', 'rubber', kit.move(t, tx, 3.72, 11.74))
        for e in (-1, 1):
            add('body', 'dark', rod((tx + e * 0.14, 4.07, 11.74), (tx + e * 0.12, M.BELT[0] + 0.02, 11.66), 0.018, 3))

    tag[0] = 'plates'
    # On each chamfer: the TG-16 plate's backing and the lamp pair in its housing under it.
    for bx, by, bz in M.BOW_LAMPS:
        s = 1 if bx > 0 else -1
        n = Vector((s * NOSE, 0, NOSE))
        add('body', 'dark', shipkit.place(kit.box(1.1, 0.5, 0.06, at=(0, 0, 0.01), bevel=0.0), (bx, 3.94, bz), n))
        add('body', 'dark', shipkit.place(kit.box(0.7, 0.26, 0.12, at=(0, 0, 0.04), bevel=0.02), (bx, by, bz), n))
        add('body', 'plate', shipkit.place(kit.box(0.74, 0.04, 0.16, at=(0, 0.15, 0.06), bevel=0.0), (bx, by, bz), n))
        for e in (-1, 1):
            add('body', 'lamp_warm', shipkit.place(kit.box(0.24, 0.13, 0.03, at=(e * 0.16, 0, 0.1), bevel=0.0), (bx, by, bz), n))

    tag[0] = 'rub'
    # Rub rails: a half-round rubber section along each side, its yellow strip on top, steel knees under it.
    for s in (-1, 1):
        rail = [(s * x, y) for x, y in ((4.98, M.RUB), (5.14, M.RUB), (M.SKIRT, M.RUB + 0.14), (M.SKIRT, 4.78), (5.14, 4.92), (4.98, 4.92))]
        add('body', 'rubber', kit.extrude(rail, FORE - M.STERN, bevel=0.0, plane='xy', at=(0, 0, (FORE + M.STERN) / 2)))
        x0, x1 = sorted((s * 4.99, s * M.SKIRT))
        add('body', 'yellow', slab(x0, 4.92, M.STERN, x1, M.DECK, FORE))
        for z in [M.STERN + 0.9 + 3.6 * k for k in range(6)]:
            if abs(z - M.NAME[0]) < M.NAME[1] + 0.1 or any(abs(z - hz) < M.WELL / 2 + 1.25 for _, _, hz in M.LEG_HARD):
                continue                                                       # the name and the wells stay clean
            x0, x1 = sorted((s * 4.98, s * 5.17))
            add('body', 'rib', slab(x0, M.RUB - 0.16, z - 0.03, x1, M.RUB + 0.01, z + 0.03, 0.006))

    tag[0] = 'seams'
    # Side plating: three strakes, butts staggered 1.8 m, rivets at eye height; web frames.
    wells = [hz for _, _, hz in M.LEG_HARD[::2]]
    spans = [(M.STERN + 0.02, wells[1] - 1.25), (wells[1] + 1.25, M.NAME[0] - M.NAME[1]), (M.NAME[0] + M.NAME[1], wells[0] - 1.25), (wells[0] + 1.25, FORE - 0.02)]
    for s in (-1, 1):
        surf = (lambda s: lambda u, v, off: Vector((s * (M.HALF + off), v, u)))(s)
        for i, (u0, u1) in enumerate(spans):
            sh = shipkit.seamed(surf, u0, u1, M.BELLY + 0.27, M.RUB - 0.01, panel_size=(3.6, 0.68), jitter=0.0, seed=3 + i,
                                rivets=lambda p: 2.0 < p.y < 3.5, pitch=2.4, width=0.008)
            add('body', {'seams': 'side_seam', 'tones': 'rib', 'rivets': 'rib'}, sh)
        for k in range(12):
            z = M.STERN + 0.9 + M.WEB_PITCH * k
            if z > FORE - 0.3 or any(abs(z - w) < 2.25 for w in wells) or M.NAME[0] - M.NAME[1] - 0.1 < z < M.NAME[0] + M.NAME[1] + 0.1:
                continue
            t = [(4.99, -0.015), (5.06, -0.015), (5.06, -0.07), (5.08, -0.07), (5.08, 0.07), (5.06, 0.07), (5.06, 0.015), (4.99, 0.015)]
            add('body', 'rib', kit.extrude([(s * x, z + dz) for x, dz in t], M.RUB - 2.32, bevel=0.003, plane='xz', at=(0, (M.RUB + 2.32) / 2, 0)))

    tag[0] = 'belly'
    # Belly: transverse ribs, the lift mounts, the two plumbing runs and the drain plugs.
    for lx, lz in M.LIFT:
        add('body', 'plate', slab(lx - 1.45, M.BELLY - 0.035, lz - 1.45, lx + 1.45, M.BELLY + 0.01, lz + 1.45, 0.01))
        ring = kit.lathe([(1.16, M.BELLY - 0.2), (1.2, M.BELLY - 0.2), (1.2, M.BELLY - 0.03), (1.16, M.BELLY - 0.03)], 24, closed=True)
        add('body', 'dark', kit.move(ring, lx, 0, lz))
    for k in range(9):
        z = -9.0 + 2.4 * k
        if any(abs(z - lz) < 1.6 for _, lz in M.LIFT) or z > M.FOREFOOT - 0.3:
            continue
        add('body', 'rust', slab(-4.55, M.BELLY - 0.1, z - 0.06, 4.55, M.BELLY + 0.01, z + 0.06))
    for s in (-1, 1):
        x = s * 3.7
        run = shipkit.pipe_run([(x, 2.12, -8.6), (x, 1.88, -8.35), (x, 1.88, 5.95), (x, 2.12, 6.2)], 0.06, clamp_every=5.0, segments=6, steps=1)
        add('body', {'pipe': 'plate', 'clamps': 'dark'}, run)
        branch = shipkit.pipe_run([(x, 1.88, -0.6), (s * 3.45, 1.88, -0.6), (s * 3.25, 1.88, -0.6)], 0.045, clamp_every=9.0, segments=6, steps=1)
        add('body', {'pipe': 'plate', 'clamps': 'dark'}, branch)
    for x in (-1.2, 1.2):
        for z in (-7.6, 2.4, 8.2):
            add('body', 'chrome', rod((x, M.BELLY + 0.01, z), (x, M.BELLY - 0.04, z), 0.05, 6))

    tag[0] = 'rails'
    # The aft deck's rails: yellow tube, posts on bolted feet, a mid rail and a toe board.
    def railing(p0, p1):
        a, b = Vector(p0), Vector(p1)
        n = max(1, round((b - a).length / 1.4))
        posts = [a + (b - a) * (k / n) for k in range(n + 1)]
        for p in posts:
            add('body', 'yellow', rod((p.x, M.DECK - 0.01, p.z), (p.x, M.DECK + 1.0, p.z), 0.025, 6))
            add('body', 'dark', slab(p.x - 0.07, M.DECK - 0.01, p.z - 0.07, p.x + 0.07, M.DECK + 0.02, p.z + 0.07, 0.005))
        for y in (M.DECK + 0.5, M.DECK + 1.0):
            add('body', 'yellow', rod((a.x, y, a.z), (b.x, y, b.z), 0.025))
        d = (b - a).normalized()
        o = Vector((d.z, 0, -d.x)) * 0.004
        lo, hi = a + o, b + o
        add('body', 'yellow', slab(min(lo.x, hi.x) - 0.006, M.DECK - 0.01, min(lo.z, hi.z) - 0.006, max(lo.x, hi.x) + 0.006, M.DECK + 0.1, max(lo.z, hi.z) + 0.006))
    railing((-4.95, 0, -3.3), (-4.95, 0, -8.85))
    railing((4.95, 0, -8.85), (4.95, 0, 6.3))
    railing((-2.05, 0, -9.85), (3.55, 0, -9.85))

    tag[0] = 'bollards'
    # Bollards: twin posts on a base.
    for bx, bz in M.BOLLARDS:
        add('body', 'dark', slab(bx - 0.42, M.DECK - 0.01, bz - 0.2, bx + 0.42, M.DECK + 0.07, bz + 0.2, 0.015))
        for e in (-1, 1):
            post = kit.lathe([(0, M.DECK), (0.12, M.DECK), (0.13, M.DECK + 0.38), (0.16, M.DECK + 0.46), (0, M.DECK + 0.46)], 12)
            add('body', 'dark', kit.move(post, bx + e * 0.22, 0, bz))

    tag[0] = 'fairlead'
    # The roller fairlead on the stern.
    (fx, fy, fz), (hw, hd) = M.FAIRLEAD
    add('body', 'dark', slab(fx - hw, fy - 0.01, fz - hd, fx + hw, fy + 0.06, fz + hd))
    for e in (-1, 1):
        add('body', 'dark', slab(fx + e * hw - 0.05, fy, fz - hd + 0.04, fx + e * hw + 0.05, fy + 0.42, fz + hd - 0.04, 0.01))
        add('body', 'steel', rod((fx + e * (hw - 0.17), fy + 0.05, fz), (fx + e * (hw - 0.17), fy + 0.42, fz), 0.08, 10))
    add('body', 'steel', rod((fx - hw + 0.05, fy + 0.14, fz - 0.12), (fx + hw - 0.05, fy + 0.14, fz - 0.12), 0.08, 10))

    tag[0] = 'hatch'
    # The hatch coaming, its lid stood open on its hinge.
    for x0, z0, x1, z1 in ((h['x0'], h['z0'], h['x1'], h['z0'] + 0.06), (h['x0'], h['z1'] - 0.06, h['x1'], h['z1']), (h['x0'], h['z0'], h['x0'] + 0.06, h['z1']), (h['x1'] - 0.06, h['z0'], h['x1'], h['z1'])):
        add('body', 'yellow', slab(x0, M.DECK - 0.22, z0, x1, M.DECK + 0.32, z1, 0.01))
    add('body', 'yellow', kit.turn(slab(h['x0'] + 0.02, M.DECK + 0.32, h['z0'] - 0.07, h['x1'] - 0.02, M.DECK + 0.32 + (h['z1'] - h['z0']), h['z0'] - 0.03, 0.01), 'x', -12, (0, M.DECK + 0.32, h['z0'] - 0.05)))
    add('body', 'dark', rod((h['x0'] + 0.05, M.DECK + 0.33, h['z0'] - 0.03), (h['x1'] - 0.05, M.DECK + 0.33, h['z0'] - 0.03), 0.03, 6))

    tag[0] = 'nav'
    # Navigation lamps: a lens in a dark housing under a hood.
    for i, (nx, ny, nz) in enumerate(M.NAV):
        lens = ('lamp_red', 'lamp_green', 'lamp_red', 'lamp_green', 'lamp_warm')[i]
        face = Vector((0, 0, -1)) if i == 4 else Vector((1 if nx > 0 else -1, 0, 0))
        if i in (0, 4):                                               # the green lamp (1) hangs on the cab's side wall at x -5.0
            foot = M.DECK - 0.01
            add('body', 'dark', rod((nx, foot, nz), (nx, ny - 0.1, nz), 0.035, 6))
        add('body', 'dark', shipkit.place(kit.box(0.24, 0.2, 0.16, at=(0, 0, -0.02), bevel=0.0), (nx, ny, nz), face))
        add('body', 'dark', shipkit.place(kit.box(0.28, 0.03, 0.2, at=(0, 0.12, 0.02), bevel=0.0), (nx, ny, nz), face))
        add('body', lens, shipkit.place(kit.box(0.16, 0.12, 0.04, at=(0, 0, 0.07), bevel=0.0), (nx, ny, nz), face))
