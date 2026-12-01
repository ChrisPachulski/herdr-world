# The Ebon Hawk's drive, in Blender: everything that stands on the disc's top (node body).
# Builds the raised spine on the centre line from the stern to the body's front face (z -11.0 to
# 2.8, ending on measures.SPINE_JOIN and running SINK past it), the two engine trunks that start
# narrow beside the turret and sweep outboard aft into round nozzle housings, the two big nozzles
# (thick rounded lip, hoops, actuator rods, a liner and a deep dark bore), the bolted collar where
# each barrel leaves its trunk, the hub bar and its cones across the nozzles, the machinery block
# between the barrels, the dome turret with its twin barrels, framed louvred vents on the spine's
# top and the trunks' sides, and a service-grey foot bead where the spine and trunks meet the disc.
# Frame (world/ships/contract.md): metres, +z the nose, +y up, the deck at y 0, +x port.
#
# Sections are chamfered boxes (octagons with every corner rounded over three points), so the
# long edges catch the light; the trunks keep flat tops and sharp shoulders to z -10.46, where a
# lofted fairing (rings resampled at even angles) blends the box into the round barrel. Paint goes on as separate skins: a pale solid and a rust cladding 12 mm proud over its top
# and upper chamfers; hairline seams (shipkit.seamed) on rust and pale.
#
# For the page:
# - Rust tops left clean for the worked rust plating: the spine's top, y 4.36 to 5.0 + 0.012,
#   |x| < 1.25, z -11.0 to 2.83, facing up; each trunk's top over its centre line M.TRUNKS,
#   facing up. Pale sides left clean: the spine's sides at |x| = half (M.SPINE_SECTIONS) and the
#   trunks' outer sides, facing outboard.
# - The fire: each bore is open and dark at radius 1.072 or more from the lip (z M.ENGINE_FACE) to
#   0.72 m deep along the splayed axis (a steel throat step at 0.26 to 0.36 m in, a dark liner
#   behind it), closed there by a dark wall; nothing inside it.
# - Turret: dome centre (0, M.TURRET['top'], -5.45), base ring y 5.0 radius 1.1; muzzles at
#   x 0.43 and 0.63, y 5.27, z -3.26.
# - Hub bar z -12.385 to -12.215 at y 3.3 between the nozzle axes, ending flush in a round hub
#   boss (radius 0.14) on each axis whose aft face is at z -12.392 (M.AFT -12.40); a frame
#   bracket clamps it where it crosses each inboard lip, x +-1.76.
# - Each trunk's box ends at z -10.46 (FAIR_Z) and a service-grey fairing turns it round into its
#   barrel, under a narrow bolted collar (radius 1.43) 1.2 to 1.3 m in from the lip.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
CORNERS = 8                                                     # octagon corners, three points each
PTS = CORNERS * 3                                               # points round every section
DU = TAU / PTS                                                  # u step between section points
ROUND = 0.07                                                    # the fillet on every chamfer corner
CLAD = 0.012                                                    # the rust and dark claddings stand this proud
CAP = (1, 10)                                                   # section points under the rust cladding
SIDE_IDX = (10, 13)                                             # the port side's points (the starboard mirrors)


def disc_y(x, z):
    """The disc's top at (x, z): the profile about the disc's middle, flat 4.2 over the body."""
    r = math.hypot(x, z - M.DISC_Z) if z < M.DISC_Z else abs(x)
    prof = M.DISC_TOP_PROFILE
    if r >= prof[-1][0]:
        return prof[-1][1]
    for (r0, y0), (r1, y1) in zip(prof, prof[1:]):
        if r <= r1:
            y = y0 + (y1 - y0) * (r - r0) / (r1 - r0)
            return min(y, M.DISC_TOP) if z >= M.DISC_Z else y
    return prof[-1][1]


def octagon(s):
    """The 24 points of a section {z, cx, half, y0, y1, ch, w, R, cy}: a chamfered box with its
    corners rounded, blended by w toward a circle of radius R about (cx, cy). Starts at the
    upper starboard chamfer's lower end and runs over the top toward port."""
    h, y0, y1, c, cx = s['half'], s['y0'], s['y1'], s['ch'], s.get('cx', 0.0)
    corners = [(-h, y1 - c), (-h + c, y1), (h - c, y1), (h, y1 - c), (h, y0 + c), (h - c, y0), (-h + c, y0), (-h, y0 + c)]
    pts = []
    for i, (x, y) in enumerate(corners):
        px, py = corners[i - 1]
        nx, ny = corners[(i + 1) % CORNERS]
        a = Vector((px - x, py - y)).normalized()
        b = Vector((nx - x, ny - y)).normalized()
        v = Vector((x, y))
        rd = s.get('rd', ROUND)
        mid = v + (a + b).normalized() * rd * 0.29 if (a + b).length > 1e-6 else v
        pts += [v + a * rd, mid, v + b * rd]
    w = s.get('w', 0.0)
    if w > 0:
        cy = s.get('cy', (y0 + y1) / 2)
        o = Vector((0.0, cy))
        pts = [p.lerp(o + (p - o).normalized() * s['R'], w) for p in pts]
    return [Vector((cx + p.x, p.y, s['z'])) for p in pts]


def normals(ring):
    """Outward normals in the section's plane, one a point (from its neighbours)."""
    out = []
    n = len(ring)
    centre = sum(ring, Vector()) / n
    for i, p in enumerate(ring):
        d = ring[(i + 1) % n] - ring[i - 1]
        nv = Vector((d.y, -d.x, 0.0)).normalized()
        if nv.dot(p - centre) < 0:
            nv = -nv
        out.append(nv)
    return out


def loft_rings(rings, caps=True):
    """A closed solid through rings of equal length."""
    bm = bmesh.new()
    vr = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(rings[0])
    for a, b in zip(vr, vr[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    if caps:
        bm.faces.new(vr[0])
        bm.faces.new(vr[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def cladding(rings, i0, i1, out=CLAD, sink=0.03):
    """A skin over section points i0..i1 of every ring, out proud and sink under: closed, its
    ends closed by quad strips."""
    bm = bmesh.new()
    rows = []
    for ring in rings:
        ns = normals(ring)
        idx = [i % PTS for i in range(i0, i1 + 1)]
        outer = [ring[i] + ns[i] * out for i in idx]
        inner = [ring[i] - ns[i] * sink for i in idx]
        rows.append([bm.verts.new(p) for p in outer + list(reversed(inner))])
    n = len(rows[0])
    for a, b in zip(rows, rows[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    m = n // 2
    for row in (rows[0], rows[-1]):
        for j in range(m - 1):
            bm.faces.new((row[j], row[j + 1], row[n - 2 - j], row[n - 1 - j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def surface_of(sections, out=0.0):
    """surface(u, v, off) over a run of sections: u round the section by point index, v = z."""
    zs = [s['z'] for s in sections]
    rings = [octagon(s) for s in sections]

    def ring_at(z):
        z = min(max(z, zs[0]), zs[-1])
        for k in range(len(zs) - 1):
            if z <= zs[k + 1]:
                t = (z - zs[k]) / max(1e-9, zs[k + 1] - zs[k])
                return [a.lerp(b, t) for a, b in zip(rings[k], rings[k + 1])]
        return rings[-1]

    def surface(u, v, off):
        ring = ring_at(v)
        ns = normals(ring)
        f = u / DU
        k = int(math.floor(f)) % PTS
        t = f - math.floor(f)
        p = ring[k].lerp(ring[(k + 1) % PTS], t)
        nv = ns[k].lerp(ns[(k + 1) % PTS], t).normalized()
        return p + nv * (out + off)
    return surface


def seams(stand, sections, seed, joint=1.6):
    """Hairlines on the rust top and the pale sides of a run of sections."""
    zs = [s['z'] for s in sections]
    us = [DU * k for k in range(PTS)]
    grid = (us, zs)
    top = surface_of(sections, CLAD)
    stand.add('body', {'seams': 'line_rust', 'tones': 'tone_rust', 'rivets': 'frame'},
              shipkit.seamed(top, CAP[0] * DU, CAP[1] * DU, zs[0] + 0.05, zs[-1] - 0.05, grid=grid, panel_size=(0.9, joint), seed=seed, tones=0.1))
    side = surface_of(sections, 0.0)
    for i, (a, b) in enumerate((SIDE_IDX, (PTS - SIDE_IDX[1] + 1, PTS - SIDE_IDX[0] + 1))):
        stand.add('body', {'seams': 'line_pale', 'tones': 'tone_pale', 'rivets': 'frame'},
                  shipkit.seamed(side, a * DU, b * DU, zs[0] + 0.05, zs[-1] - 0.05, grid=grid, panel_size=(1.0, joint), seed=seed + 10 + i, tones=0.1))


def vent(w, h, slats=5, depth=0.06, rim=0.06, tilt=38.0):
    """A louvred vent in the local frame (place() it): a frame w by h standing depth out of the
    surface and sunk as deep under it, unbevelled slats tilted across it and a dark back. Gives
    {'frame', 'slats', 'back'}. About 44 + 12 * slats triangles."""
    bm = bmesh.new()
    rows = []
    for z in (-depth, depth):
        outer = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
        inner = [(-w / 2 + rim, -h / 2 + rim), (w / 2 - rim, -h / 2 + rim), (w / 2 - rim, h / 2 - rim), (-w / 2 + rim, h / 2 - rim)]
        rows.append(([bm.verts.new((x, y, z)) for x, y in outer], [bm.verts.new((x, y, z)) for x, y in inner]))
    (ob, ib), (ot, it) = rows
    for j in range(4):
        k = (j + 1) % 4
        bm.faces.new((ot[j], ot[k], it[k], it[j]))
        bm.faces.new((ob[j], ob[k], ot[k], ot[j]))
        bm.faces.new((it[j], it[k], ib[k], ib[j]))
        bm.faces.new((ib[j], ib[k], ob[k], ob[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    pitch = (h - 2 * rim) / slats
    blades = []
    for k in range(slats):
        y = -(h - 2 * rim) / 2 + pitch * (k + 0.5)
        blade = kit.box(w - 2 * rim + 0.01, 0.012, pitch * 0.95, bevel=0.0)
        kit.turn(blade, 'x', tilt)
        blades.append(kit.move(blade, 0, y, -depth * 0.2))
    back = kit.box(w - rim, h - rim, depth * 0.6, at=(0, 0, -depth * 0.9), bevel=0.0)
    return {'frame': bm, 'slats': kit.join(*blades), 'back': back}


def bolt(r, h, at, sides=6):
    """A hex bolt head along +y from at: 24 triangles."""
    return kit.move(kit.lathe([(0.0, 0.0), (r, 0.0), (r, h), (0.0, h)], sides), *at)


# ---------------------------------------------------------------------------------------------
# The spine.

def spine_sections():
    j = M.SPINE_JOIN
    rows = [(-11.0, 0.62, 3.36, 4.30, 0.16), (-10.94, 0.67, 3.32, 4.36, 0.2)] + [(z, h, lo, hi, 0.24) for z, h, lo, hi in M.SPINE_SECTIONS if -10.9 < z < j['z']]
    rows += [(j['z'], j['half'], j['y0'], j['y1'], j['chamfer']), (j['z'] + M.SINK, j['half'], j['y0'], j['y1'], j['chamfer'])]
    out = []
    for z, h, lo, hi, ch in rows:
        lo = min(lo, disc_y(h, z) - 0.2)
        out.append({'z': z, 'half': h, 'y0': lo, 'y1': hi, 'ch': ch})
    return out


def spine(stand):
    ss = spine_sections()
    rings = [octagon(s) for s in ss]
    stand.add('body', 'pale', loft_rings(rings))
    stand.add('body', 'rust', cladding(rings[1:], *CAP))
    seams(stand, ss[1:], 21)
    for z0, z1, y in M.SPINE_VENTS:
        if z1 > M.SPINE_JOIN['z']:
            continue
        g = vent(0.92, z1 - z0, slats=max(3, round((z1 - z0) / 0.26)), depth=0.04, rim=0.06, tilt=40)
        top = surface_of(ss)(4 * DU + DU * 0.5, (z0 + z1) / 2, CLAD).y
        stand.add('body', {'frame': 'frame', 'slats': 'vent', 'back': 'dark'},
                  shipkit.place_all(g, (0.0, top, (z0 + z1) / 2), (0, 1, 0), (0, 0, 1)))


# ---------------------------------------------------------------------------------------------
# The trunks and nozzles.

TRUNK_ROUND = 0.04                                              # the trunks' sharper shoulder fillet
FAIR_Z = -10.46                                                 # the trunk's box ends here; the fairing turns it round
FAIR_N = 24                                                     # points round the fairing's rings


def trunk_sections(side):
    """The trunk's box sections from its fairing forward: flat rust tops, sharp chamfered shoulders."""
    out = []
    for z, x, h, lo, hi in M.TRUNKS:
        if z < FAIR_Z - 1e-6:
            continue
        out.append({'z': z, 'cx': side * x, 'half': h, 'y0': lo, 'y1': hi, 'ch': 0.22, 'rd': TRUNK_ROUND})
    z, x, h, lo, hi = M.TRUNKS[-1]
    out.append({'z': z + 0.3, 'cx': side * (x - 0.08), 'half': h * 0.8, 'y0': lo, 'y1': hi - 0.15, 'ch': 0.18, 'rd': TRUNK_ROUND})
    for s in out:                                                   # chamfers that leave the sides room for their fillets, or the section folds
        s['ch'] = min(s['ch'], (s['y1'] - s['y0']) / 2 - s['rd'] - 0.01)
    return sorted(out, key=lambda s: s['z'])


def barrel_frame(side):
    """(face, fwd, right, up) of a barrel: its lip's middle, its axis forward, and its section axes."""
    s = M.ENGINE_SPLAY
    fwd = Vector((-side * math.sin(s), 0.0, math.cos(s)))
    up = Vector((0.0, 1.0, 0.0))
    return Vector((side * M.ENGINE_X, M.ENGINE_Y, M.ENGINE_FACE)), fwd, up.cross(fwd).normalized(), up


def ray_ring(sec, centre, n=FAIR_N):
    """The section's outline resampled at n even angles about centre (x, y): where each ray leaves it."""
    poly = [(p.x, p.y) for p in octagon(sec)]
    cx, cy = centre
    out = []
    for k in range(n):
        a = TAU * k / n
        dx, dy = math.cos(a), math.sin(a)
        best = 0.0
        for (x0, y0), (x1, y1) in zip(poly, poly[1:] + poly[:1]):
            ex, ey = x1 - x0, y1 - y0
            den = dx * ey - dy * ex
            if abs(den) < 1e-9:
                continue
            t = ((x0 - cx) * ey - (y0 - cy) * ex) / den
            u = ((x0 - cx) * dy - (y0 - cy) * dx) / den
            if t > 0 and -1e-6 <= u <= 1 + 1e-6:
                best = max(best, t)
        out.append(Vector((cx + dx * best, cy + dy * best, sec['z'])))
    return out


def fairing(side, box):
    """The shoulder that turns the trunk's chamfered box into its round barrel: rings of FAIR_N points
    lerped from the box's outline (resampled at even angles) to a circle on the barrel's axis, over
    four steps, the last inside the barrel's forward end. A closed solid."""
    face, fwd, right, up = barrel_frame(side)
    c = face + fwd * 1.4
    start = ray_ring(box, (box['cx'], M.ENGINE_Y + 0.25))
    circle = lambda d, r: [face + fwd * d + (right * math.cos(TAU * k / FAIR_N) + up * math.sin(TAU * k / FAIR_N)) * r for k in range(FAIR_N)]
    end = circle(1.25, 1.366)
    rings = [[p * 1.006 + Vector((box['cx'] * -0.006, (M.ENGINE_Y + 0.25) * -0.006, box['z'] * -0.006)) for p in start]]
    for t in (0.4, 0.8):
        e = t * t * (3 - 2 * t)
        rings.append([a.lerp(b, e) for a, b in zip(start, end)])
    rings.append(end)
    return loft_rings(rings)


def nozzle(side):
    """One barrel in its local frame (built along +y, y the depth in from the lip), then turned
    along its splayed axis onto its face. Gives {paint: [bmesh]}: a thick rounded lip in dark frame
    metal with a thin brass face ring, a bright stepped throat ring 0.28 m in, a dark liner, a dark
    back wall 0.72 m in (the bore open at radius 1.072 or more to there), a steel barrel with three
    frame hoops, eight bare actuator rods over the lip band and a narrow bolted flange where the
    barrel meets its fairing."""
    seg = 32
    ring = lambda prof, s=seg: kit.lathe(prof, s, closed=True)
    parts = {
        'frame': [ring([(1.09, 0.30), (1.09, 0.04), (1.15, 0.0), (1.29, 0.04), (1.15, 0.30)])],
                'steel': [ring([(1.14, 0.1), (1.312, 0.1), (1.362, 1.3), (1.14, 1.3)]),
                  ring([(1.072, 0.30), (1.15, 0.26), (1.15, 0.36)], 20)],
        'dark': [kit.lathe([(0.0, 0.72), (1.085, 0.72), (1.085, 0.34), (1.13, 0.34), (1.13, 0.78), (0.0, 0.80)], 24)],
        'bare': [],
    }
    for y in (0.5, 0.95):
        r = 1.312 + 0.05 * (y - 0.1) / 1.2
        parts['frame'].append(ring([(r - 0.02, y - 0.045), (r + 0.035, y), (r - 0.02, y + 0.045)], 20))
    for k in range(8):
        a = TAU * (k + 0.5) / 8
        rod = kit.box(0.04, 0.3, 0.03, at=(0, 0.15, 0), bevel=0.0)
        kit.move(rod, 0, 0.13, 1.335)
        kit.turn(rod, 'y', math.degrees(a))
        parts['bare'].append(rod)
    parts['collar'] = [ring([(1.33, 1.2), (1.43, 1.21), (1.43, 1.30), (1.33, 1.30)])]
    heads = [bolt(0.022, 0.02, (0, 0, 0), sides=4) for _ in range(8)]
    for k, h in enumerate(heads):
        kit.turn(h, 'x', -90)
        kit.move(h, *kit.ring_point(1.39, TAU * (k + 0.25) / 8, 1.205))
    parts['bare'].append(kit.join(*heads))
    face, fwd, _, _ = barrel_frame(side)
    for bms in parts.values():
        for bm in bms:
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            shipkit.along(bm, fwd)
            kit.move(bm, *face)
    return parts


def trunks(stand):
    for side in (1, -1):
        ss = trunk_sections(side)
        rings = [octagon(s) for s in ss]
        stand.add('body', 'pale', loft_rings(rings))
        stand.add('body', 'rust', cladding(rings[:-1], *CAP))
        seams(stand, ss[:-1], 40 + side)
        stand.add('body', 'service', fairing(side, ss[0]))
        for paint, bms in nozzle(side).items():
            for bm in bms:
                stand.add('body', paint, bm)
        for z0, z1, inner in ((-10.4, -8.3, False),):
            zc = (z0 + z1) / 2
            a = _at(ss, z0, side, inner)
            b = _at(ss, z1, side, inner)
            d = (b - a)
            d.y = 0
            d.normalize()
            nv = Vector((d.z, 0, -d.x)) * (side * (-1 if inner else 1))
            if nv.x * side * (-1 if inner else 1) < 0:
                nv = -nv
            at = (a + b) / 2
            at.y = 4.0
            g = vent((b - a).length, 0.58, slats=4, depth=0.05, rim=0.06, tilt=38)
            stand.add('body', {'frame': 'frame', 'slats': 'vent', 'back': 'dark'}, shipkit.place_all(g, tuple(at), tuple(nv), (0, 1, 0)))
        pts = []
        for k in range(5):
            z = -10.3 + (-4.6 + 10.3) * k / 4
            s = _section(ss, z)
            x = side * (abs(s['cx']) + s['half'])
            y = disc_y(x, z)
            if y < s['y0'] + s['ch']:
                x -= side * (s['y0'] + s['ch'] - y)
            pts.append((x + side * 0.01, y, z))
        stand.add('body', 'service', kit.tube(pts, 0.045, segments=4, steps=2))


def _section(ss, z):
    for a, b in zip(ss, ss[1:]):
        if a['z'] <= z <= b['z']:
            t = (z - a['z']) / (b['z'] - a['z'])
            return {k: a.get(k, 0.0) + (b.get(k, 0.0) - a.get(k, 0.0)) * t for k in ('cx', 'half', 'y0', 'y1', 'ch')}
    return ss[-1]


def _at(ss, z, side, inner):
    s = _section(ss, z)
    x = s['cx'] + (-side if inner else side) * s['half']
    return Vector((x, 4.0, z))


# ---------------------------------------------------------------------------------------------
# Between the barrels and on the spine.

def stern(stand):
    y, zb = M.ENGINE_Y, M.HUB_BAR[0]
    stand.add('body', 'steel', kit.box(2 * M.ENGINE_X, 0.14, 0.17, at=(0, y, zb), bevel=0.02))
    stand.add('body', 'bare', kit.box(2 * M.ENGINE_X - 0.3, 0.02, 0.11, at=(0, y + 0.075, zb), bevel=0.0))
    for side in (1, -1):
        boss = kit.lathe([(0.0, 0.0), (0.14, 0.0), (0.14, 0.16), (0.12, 0.182), (0.0, 0.182)], 16)
        kit.turn(boss, 'x', -90)                                # the hub: the bar ends flush in it
        stand.add('body', 'steel', kit.move(boss, side * M.ENGINE_X, y, M.AFT + 0.19))
        clamp = kit.box(0.14, 0.28, 0.19, at=(side * 1.76, y, zb), bevel=0.02)
        stand.add('body', 'frame', clamp)                       # the bracket where the bar enters the bell
    stand.add('body', 'collar', kit.box(1.14, 0.49, 1.0, at=(0, 3.295, -11.65), bevel=0.04))
    g = vent(0.96, 0.4, slats=4, depth=0.04, rim=0.05, tilt=35)
    stand.add('body', {'frame': 'frame', 'slats': 'vent', 'back': 'dark'}, shipkit.place_all(g, (0, 3.295, -12.15), (0, 0, -1), (0, 1, 0)))
    ss = spine_sections()
    for side in (1, -1):
        pts = []
        for k in range(5):
            z = -10.8 + (M.SPINE_JOIN['z'] - 0.05 + 10.8) * k / 4
            s = _section(ss, z)
            x = s['half']
            y = disc_y(x, z)
            if y < s['y0'] + s['ch']:
                x -= (s['y0'] + s['ch'] - y)
            pts.append((side * (x + 0.01), y, z))
        stand.add('body', 'service', kit.tube(pts, 0.045, segments=4, steps=2))


def turret(stand):
    t = M.TURRET
    x, z = t['x'], t['z']
    stand.add('body', 'steel', kit.move(kit.lathe([(0.9, 4.95), (1.1, 4.95), (1.1, 5.08), (0.9, 5.1)], 28, closed=True), x, 0, z))
    stand.add('body', 'brown', kit.move(kit.lathe([(0.8, 5.06), (0.97, 5.06), (0.97, 5.2), (0.8, 5.2)], 20, closed=True), x, 0, z))
    rise = t['top'] - 5.18
    prof = [(0.0, 5.12)] + [(0.91 * math.cos(a), 5.18 + rise * math.sin(a)) for a in [k * math.pi / 2 / 5 for k in range(5)]] + [(0.0, t['top'])]
    stand.add('body', 'rust', kit.move(kit.lathe(prof, 24), x, 0, z))
    heads = [bolt(0.03, 0.035, sides=4, at=tuple(Vector((x, 0, z)) + kit.ring_point(1.0, TAU * (k + 0.5) / 8, 5.09))) for k in range(8)]
    stand.add('body', 'bare', kit.join(*heads))
    ribs = []
    for k in range(4):
        a = TAU * k / 4 + math.pi / 4
        pts = [tuple(Vector((x, 0, z)) + kit.ring_point(0.915 * math.cos(b), a, 5.18 + rise * math.sin(b) + 0.006)) for b in (0.05, 0.6, 1.25)]
        ribs.append(kit.tube(pts, 0.022, segments=3, steps=2))
    stand.add('body', 'frame', kit.join(*ribs))
    gx0, gx1, gy, gz = t['guns']
    stand.add('body', 'frame', kit.box(0.42, 0.24, 0.34, at=((gx0 + gx1) / 2, gy, -4.70), bevel=0.03))
    stand.add('body', 'steel', kit.box(0.34, 0.18, 0.2, at=((gx0 + gx1) / 2, gy, -4.45), bevel=0.025))
    for gx in (gx0, gx1):
        barrel = kit.lathe([(0.0, 0.0), (0.045, 0.0), (0.045, gz + 4.4), (0.0, gz + 4.4)], 10)
        kit.turn(barrel, 'x', 90)
        stand.add('body', 'steel', kit.move(barrel, gx, gy, -4.4))
        sleeve = kit.lathe([(0.0, 0.0), (0.062, 0.0), (0.062, 0.2), (0.05, 0.22), (0.0, 0.22)], 8)
        kit.turn(sleeve, 'x', 90)
        stand.add('body', 'bare', kit.move(sleeve, gx, gy, gz - 0.21))


def build(stand):
    spine(stand)
    trunks(stand)
    stern(stand)
    turret(stand)
