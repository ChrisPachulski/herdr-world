# The Ebon Hawk's bow (part bow, node body): the cockpit block, its glazing and probe, the neck
# that carries it, the spine's forward run over the neck, and the two flank tube housings with
# their tubes. Frame: the contract's, metres; +z the nose, +y up, the deck at y = 0, +x port.
# Every fixed point comes from measures.py (M); nothing here moves one.
#
# Shapes: the boxes, the neck and the spine are superellipse sections lofted along z (n 4 to 5:
# chamfered boxes with softly rounded edges), each in its base paint, with laps 4 to 8 mm proud
# for the second colour (rust over pale on the crown, brown over pale on the lower box), joined
# on a diagonal a third of the way back as the reference frames show. Hairline seams by
# shipkit.seamed(); no plated(), no dark core, no decimation.
#
# For the page:
#   - the crown's front face: middle (0, 4.84, 11.8), 3.8 m wide by 2.6 m high, facing +z (rust)
#   - the crown's sides: middle (+-2.22, 4.84, 10.2), 3.2 m long by 2.6 m high, facing +-x
#   - the lower box's front face: middle (0, 1.62, 11.8), 3.6 m wide by 1.3 m high, facing +z
#   - the box sections are flat faces with edges rounded at 0.08 to 0.12 m (four sides in each corner)
#   - the glazing: one closed solid in 'glass' (y 2.455 to 3.405, the five panes of M.GLASS_*);
#     M.SEAT_EYE is inside it and nothing else is built inside it
#   - the landing lamp housing ring at M.LANDING_LAMPS[2], bore 0.26 m open, no lens
#   - the nose leg's point M.GEAR['gear_nose'] under the lower box's flat bottom at y 0.8
#   - the tubes are 16-sided with five broad modelled ribs in 'ribbed': the page's ribbed paint adds the fine ones
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M


QS = (0.0, 0.3, 0.4, 0.5, 0.6, 0.7)                              # where a quadrant's vertices sit: flat to 0.3, the corner 0.3..0.7, flat on
Q = math.pi / 2
US = sorted({q * Q for q in QS} | {math.pi - q * Q for q in QS} | {math.pi + q * Q for q in QS} | {shipkit.TAU - q * Q for q in QS if q} | {Q, 3 * Q})
SANK = 0.005                                                    # how far a fitting sinks into what it sits on


def st(z, half, low, high, rc=0.12):
    """A box section: half width, bottom and top, its four edges rounded at radius rc (a flat face
    each side, the corner's four sides all in the corner)."""
    return {'z': z, 'rx': half, 'ry': (high - low) / 2, 'cx': 0.0, 'cy': (high + low) / 2, 'rc': rc}


def corner_point(s, u):
    """The point at angle-parameter u round a box section (0 the top, toward +x, as shipkit's)."""
    a = u % shipkit.TAU
    sx = 1.0 if a <= math.pi else -1.0
    sy = 1.0 if (a <= Q or a >= 3 * Q) else -1.0
    w = a if a <= Q else (math.pi - a if a <= math.pi else (a - math.pi if a <= 3 * Q else shipkit.TAU - a))
    q = min(1.0, max(0.0, w / Q))
    rx, ry = s['rx'], s['ry']
    rc = min(s['rc'], rx * 0.9, ry * 0.9)
    if q <= 0.3:
        x, y = (rx - rc) * q / 0.3, ry
    elif q <= 0.7:
        t = (q - 0.3) / 0.4 * Q
        x, y = rx - rc + rc * math.sin(t), ry - rc + rc * math.cos(t)
    else:
        x, y = rx, (ry - rc) * (1.0 - q) / 0.3
    return Vector((s['cx'] + sx * x, s['cy'] + sy * y, s['z']))


def section_point(s, u, off=0.0):
    """corner_point raised off along the section's outward normal."""
    p = corner_point(s, u)
    if off:
        d = 1e-3
        a, b = corner_point(s, u - d), corner_point(s, u + d)
        n = Vector((a.y - b.y, b.x - a.x, 0.0))
        p += n.normalized() * off
    return p


def at(stations, z):
    """The section at z, straight between the stations (no overshoot)."""
    ss = stations
    z = min(max(z, ss[0]['z']), ss[-1]['z'])
    for a, b in zip(ss, ss[1:]):
        if z <= b['z']:
            t = (z - a['z']) / max(1e-9, b['z'] - a['z'])
            return {k: (a[k] + (b[k] - a[k]) * t) if k != 'z' else z for k in a}
    return dict(ss[-1])


def surface(stations, lift=0.0):
    return lambda u, v, off: section_point(at(stations, v), u, off + lift)


def solid(rings):
    """A closed solid through rings of the same count, capped at both ends."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(rings[0])
    for a, b in zip(vs, vs[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bm.faces.new(list(reversed(vs[0])))
    bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def loft(stations, zs, lift=0.0, slant=None):
    """The skin through the sections at zs; slant (k, cy) tilts the first ring: z += k (y - cy)."""
    rings = []
    for i, z in enumerate(zs):
        s = at(stations, z)
        ring = [section_point(s, u, lift) for u in US]
        if i == 0 and slant:
            for p in ring:
                p.z += slant * (p.y - s['cy'])
        rings.append(ring)
    return solid(rings)


def band(stations, zs, u0, u1, lift, sink=0.03):
    """A strip of the skin between angles u0 and u1 standing lift proud, sinking sink under it."""
    us = [u for u in [u - shipkit.TAU for u in US] + US if u0 - 1e-3 <= u <= u1 + 1e-3]
    rings = []
    for z in zs:
        s = at(stations, z)
        rings.append([section_point(s, u, lift) for u in us] + [section_point(s, u, -sink) for u in reversed(us)])
    return solid(rings)


def bar(p0, p1, n, w, h, sink=SANK):
    """A frame member lying on a face whose outward normal is n, from p0 to p1: w wide, h proud,
    its sides sinking sink into the face, its edges chamfered, open underneath (no face turned in)."""
    p0, p1, n = Vector(p0), Vector(p1), Vector(n).normalized()
    d = (p1 - p0).normalized()
    a = d.cross(n).normalized()
    c = min(0.012, w * 0.25, h * 0.3)
    prof = [(-w / 2, -sink), (-w / 2, h - c), (-w / 2 + c, h), (w / 2 - c, h), (w / 2, h - c), (w / 2, -sink)]
    bm = bmesh.new()
    ends = [[bm.verts.new(p + a * x + n * y) for x, y in prof] for p in (p0, p1)]
    for j in range(len(prof) - 1):
        bm.faces.new((ends[0][j], ends[0][j + 1], ends[1][j + 1], ends[1][j]))
    bm.faces.new(ends[0])
    bm.faces.new(list(reversed(ends[1])))
    inside = (p0 + p1) / 2 + n * (h * 0.4)
    for f in bm.faces:
        f.normal_update()
        if (f.calc_center_median() - inside).dot(f.normal) < 0:
            f.normal_flip()
    return bm


def mirrored(bm):
    other = kit.copy(bm)
    kit.mirror(other, 'x')
    bmesh.ops.recalc_face_normals(other, faces=other.faces)
    return kit.join(bm, other)


def build(stand):
    add = stand.add
    LOW0, LOW1 = M.BLOCK_LOW
    G0, G1 = M.GLASS_Y
    Z0, Z1 = M.BLOCK_Z
    CROWN_LOW = M.BLOCK_CROWN[0]
    KS = 0.3                                                    # the diagonal of the colour joint: further forward at the top
    JOIN = Z0 + (Z1 - Z0) * 0.67                                # where the rust front third starts, at mid height

    # ---- the crown: pale after body, rust top band, rust front lap ----
    reach = 0.008 + 0.0025                                      # the front lap's lift and its seams' height over the crown
    crown = [st(z, h, CROWN_LOW, min(t, M.TALL - reach)) for z, h, t in M.BLOCK_SHOULDER[:-1]] + [st(Z1, M.BLOCK_SHOULDER[-1][1], CROWN_LOW + 0.03, M.BLOCK_SHOULDER[-1][2])]
    cz = [s['z'] for s in crown]
    j0 = JOIN - KS * crown[2]['ry']                             # the joint's lowest point
    j1 = JOIN + KS * crown[2]['ry']                             # and its highest
    after = [z for z in cz if z < j0] + [j1 + 0.1]
    add('body', 'pale', loft(crown, after))
    add('body', 'rust', band(crown, [Z0 + 0.002] + [z for z in cz if Z0 < z < j1] + [j1 + 0.05], -1.1, 1.1, 0.004))
    front = [JOIN] + [z for z in cz if z > j1 + 0.05]
    add('body', 'rust', loft(crown, front, lift=0.008, slant=KS))
    grid = (US, cz)
    add('body', {'seams': 'line_pale', 'tones': 'tone_pale', 'rivets': 'line_pale'},
        shipkit.seamed(surface(crown), 1.1, shipkit.TAU - 1.1, Z0, j0, grid=grid, seed=11, tones=0.12))
    add('body', {'seams': 'line_rust', 'tones': 'tone_rust', 'rivets': 'line_rust'},
        shipkit.seamed(surface(crown, 0.004), -1.1, 1.1, Z0, j0, grid=grid, seed=12, tones=0.1))
    add('body', {'seams': 'line_rust', 'tones': 'tone_rust', 'rivets': 'line_rust'},
        shipkit.seamed(surface(crown, 0.008), 0.0, shipkit.TAU, j1 + 0.02, crown[-2]['z'], grid=grid, seed=13, tones=0.1,
                       rivets=lambda p: abs(p.x) > 1.9 and p.y < 3.7, pitch=0.16))

    # the roof slot: a dark plate in a frame-paint rim on the crown's top
    sz0, sz1, sh = M.ROOF_SLOT
    top_at = lambda z: at(crown, z)['cy'] + at(crown, z)['ry']
    ym = top_at((sz0 + sz1) / 2)
    up = (0, 1, 0)
    add('body', 'dark', kit.box(2 * sh, 0.03, sz1 - sz0, at=(0, ym - 0.004, (sz0 + sz1) / 2), bevel=0.004))
    rim = kit.join(bar((-sh - 0.03, ym, sz0 - 0.03), (sh + 0.03, ym, sz0 - 0.03), up, 0.06, 0.02),
                   bar((-sh - 0.03, top_at(sz1), sz1 + 0.03), (sh + 0.03, top_at(sz1), sz1 + 0.03), up, 0.06, 0.02),
                   bar((-sh - 0.03, top_at(sz0), sz0 - 0.06), (-sh - 0.03, top_at(sz1), sz1 + 0.06), up, 0.06, 0.02),
                   bar((sh + 0.03, top_at(sz0), sz0 - 0.06), (sh + 0.03, top_at(sz1), sz1 + 0.06), up, 0.06, 0.02))
    add('body', 'frame', rim)

    # ---- the lower box: pale after body, brown front lap ----
    lh = M.BLOCK_LOW_HALF
    lower = [st(Z0, 1.5, LOW0, LOW1, 0.1), st(8.61, lh, LOW0, LOW1, 0.1), st(Z1 - 0.11, lh, LOW0, LOW1, 0.1), st(Z1, lh - 0.05, LOW0 + 0.1, LOW1 - 0.02, 0.08)]
    lz = [s['z'] for s in lower]
    k0 = JOIN - KS * lower[1]['ry']
    k1 = JOIN + KS * lower[1]['ry']
    add('body', 'pale', loft(lower, [z for z in lz if z < k0] + [k1 + 0.1]))
    add('body', 'brown', loft(lower, [JOIN] + [z for z in lz if z > k1 + 0.05], lift=0.008, slant=KS))
    lgrid = (US, lz)
    add('body', {'seams': 'line_pale', 'tones': 'tone_pale', 'rivets': 'line_pale'},
        shipkit.seamed(surface(lower), 0.0, shipkit.TAU, Z0, k0, grid=lgrid, seed=21, tones=0.12))
    add('body', {'seams': 'line_rust', 'tones': 'tone_rust', 'rivets': 'line_rust'},
        shipkit.seamed(surface(lower, 0.008), 0.0, shipkit.TAU, k1 + 0.02, lower[-2]['z'], grid=lgrid, seed=22, tones=0.1,
                       rivets=lambda p: p.y > 2.25 and abs(p.x) > 1.2, pitch=0.16))

    # ---- the glazing: one closed solid, the cabin's volume ----
    fx, fz = M.GLASS_FRONT
    cx_, cz_ = M.GLASS_CORNER
    bx, bz = M.GLASS_BACK
    gy0, gy1 = G0 + 0.005, CROWN_LOW - 0.005
    plan = [(-fx, fz), (fx, fz), (cx_, cz_), (bx, bz), (-bx, bz), (-cx_, cz_)]
    glass = kit.extrude(plan, gy1 - gy0, bevel=0.0, plane='xz', at=(0, (gy0 + gy1) / 2, 0))
    add('body', 'glass', glass)
    # the plain wall behind the glazing, half width 1.61
    add('body', 'pale', kit.box(2 * 1.61, CROWN_LOW + 0.02 - (G0 - 0.02), bz - 0.005 - Z0, at=(0, (CROWN_LOW + G0) / 2, (Z0 + bz - 0.005) / 2), bevel=0.01))

    # the frame members, on the panes' outside: slim rust struts, a corner post mitred on each turn,
    # a sill and a lintel 'frame' running corner to corner
    H = gy1 - gy0
    corners = [(-bx, bz), (-cx_, cz_), (-fx, fz), (fx, fz), (cx_, cz_), (bx, bz)]
    def outward(ax, az, bx2, bz2):
        t = Vector((bx2 - ax, 0, bz2 - az)).normalized()
        n = Vector((t.z, 0, -t.x))
        mid = Vector(((ax + bx2) / 2, 0, (az + bz2) / 2))
        return n if n.dot(Vector((mid.x, 0, mid.z - 9.6))) > 0 else -n
    struts, frame = [], []
    for (ax, az), (bx2, bz2) in zip(corners, corners[1:]):
        A = Vector((ax, gy0, az))
        t = Vector((bx2 - ax, 0, bz2 - az))
        L = t.length
        t.normalize()
        n = outward(ax, az, bx2, bz2)
        P = lambda s_, y: A + t * s_ + Vector((0, y, 0))
        frame.append(bar(P(-0.02, 0.035), P(L + 0.02, 0.035), n, 0.07, 0.05))                 # sill
        frame.append(bar(P(-0.02, H - 0.025), P(L + 0.02, H - 0.025), n, 0.05, 0.025))         # lintel, tucked under the overhang
        if L > 3.0:                                                                         # the front window: mullion, a strut down and out at each end
            struts.append(bar(P(L / 2, 0.06), P(L / 2, H - 0.05), n, 0.06, 0.03))
            struts.append(bar(P(0.5, H - 0.05), P(0.06, 0.06), n, 0.055, 0.03))
            struts.append(bar(P(L - 0.5, H - 0.05), P(L - 0.06, 0.06), n, 0.055, 0.03))
        elif L > 1.0:                                                                       # a side pane: three uprights, a brace in each bay
            cuts = [L * k / 4 for k in range(5)]
            for c in cuts[1:4]:
                struts.append(bar(P(c, 0.06), P(c, H - 0.05), n, 0.05, 0.025))
            for k in range(4):
                a, b = (cuts[k], cuts[k + 1]) if k % 2 == 0 else (cuts[k + 1], cuts[k])
                struts.append(bar(P(a + 0.03, 0.07), P(b - 0.03, H - 0.06), n, 0.035, 0.02))
        else:                                                                               # an angled pane: one brace
            struts.append(bar(P(0.06, H - 0.06), P(L - 0.06, 0.07), n, 0.045, 0.025))
    for i, (px_, pz_) in enumerate(corners):                                                # one post on each turn, along the bisector
        ns = []
        if i > 0:
            ns.append(outward(*corners[i - 1], px_, pz_))
        if i < len(corners) - 1:
            ns.append(outward(px_, pz_, *corners[i + 1]))
        nb = sum(ns, Vector((0, 0, 0))).normalized()
        struts.append(bar((px_, gy0 + 0.03, pz_), (px_, gy1 - 0.02, pz_), nb, 0.09, 0.035, sink=0.02))
    add('body', 'rust', kit.join(*struts))
    add('body', 'frame', kit.join(*frame))

    # cheek vents and a hatch each side of the lower box
    for side in (1, -1):
        zv = 8.455
        hx = at(lower, zv)['rx']
        nv = Vector((side * math.cos(math.atan2(lh - 1.5, 8.61 - Z0)), 0, -math.sin(math.atan2(lh - 1.5, 8.61 - Z0))))
        g = shipkit.grille(0.63, 0.34, slats=4)
        shipkit.place_all(g, (side * (hx - 0.01), 1.47, zv), nv)
        add('body', {'frame': 'frame', 'slats': 'steel', 'back': 'vent'}, g)

    # the landing lamp's housing ring, bore open
    lx, ly, lz2 = M.LANDING_LAMPS[2]
    ringb = kit.lathe([(0.13, -0.06), (0.16, -0.06), (0.16, 0.012), (0.13, 0.012)], segments=24, closed=True)
    kit.move(ringb, lx, ly, lz2)
    add('body', 'frame', ringb)

    # the probe under the bow
    px, py, pz = M.PROBE
    add('body', 'frame', kit.cylinder(0.06, 0.08, at=(px, LOW0 - 0.03, pz), segments=16))
    add('body', 'bare', kit.cylinder(0.022, LOW0 - 0.06 - (py + 0.06), at=(px, (LOW0 - 0.06 + py + 0.06) / 2, pz), segments=12))
    add('body', 'steel', kit.box(0.26, 0.035, 0.05, at=(px, py + 0.07, pz), bevel=0.006))
    add('body', 'brass', kit.join(kit.box(0.025, 0.06, 0.03, at=(px - 0.11, py + 0.03, pz)),
                                  kit.box(0.025, 0.06, 0.03, at=(px + 0.11, py + 0.03, pz))))

    # ---- the neck and the spine's forward run ----
    nz0 = M.BODY_FRONT - M.SINK
    def neck_at(z):
        pts = M.NECK
        for a, b in zip(pts, pts[1:]):
            if z <= b[0]:
                t = (z - a[0]) / (b[0] - a[0])
                return tuple(a[i] + (b[i] - a[i]) * t for i in range(4))
        return pts[-1]
    nzs = [nz0, M.NECK[1][0], M.NECK[2][0]]
    neck = [st(z, neck_at(z)[1], neck_at(z)[2], neck_at(z)[3] - 0.05, rc=0.42 - 0.18 * (z - nz0) / (nzs[-1] - nz0)) for z in nzs]
    add('body', 'pale', loft(neck, nzs))
    add('body', 'rust', band(neck, nzs, -0.79, 0.79, 0.005))
    add('body', 'brown', band(neck, nzs, math.pi - 0.79, math.pi + 0.79, 0.005))
    add('body', {'seams': 'line_pale', 'tones': 'tone_pale', 'rivets': 'line_pale'},
        shipkit.seamed(surface(neck), 0.79, math.pi - 0.79, nz0, nzs[-1] - 0.3, grid=(US, nzs), seed=31, tones=0.12))
    add('body', {'seams': 'line_pale', 'tones': 'tone_pale', 'rivets': 'line_pale'},
        shipkit.seamed(surface(neck), math.pi + 0.79, shipkit.TAU - 0.79, nz0, nzs[-1] - 0.3, grid=(US, nzs), seed=32, tones=0.12))
    sj = M.SPINE_JOIN
    spine = [st(sj['z'] - M.SINK, sj['half'], sj['y0'], sj['y1'], sj['chamfer']), st(M.SPINE_SECTIONS[-1][0], M.SPINE_SECTIONS[-1][1], M.SPINE_SECTIONS[-1][2], M.SPINE_SECTIONS[-1][3], sj['chamfer'])]
    spz = [s['z'] for s in spine]
    add('body', 'pale', loft(spine, spz))
    add('body', 'rust', band(spine, spz, -0.79, 0.79, 0.005))
    vz0, vz1, vy = M.SPINE_VENTS[3]
    vt = at(spine, (vz0 + vz1) / 2)
    gv = shipkit.grille(0.92, vz1 - vz0, slats=6, tilt=30)
    shipkit.place_all(gv, (0, vt['cy'] + vt['ry'] + 0.004, (vz0 + vz1) / 2), (0, 1, 0), up=(0, 0, 1))
    add('body', {'frame': 'frame', 'slats': 'steel', 'back': 'vent'}, gv)
    # the steel strakes along the neck's sides
    for side in (1, -1):
        za, zb = 3.1, 5.85
        add('body', 'steel', bar((side * (neck_at(za)[1] - 0.004), 2.16, za), (side * (neck_at(zb)[1] - 0.004), 2.16, zb),
                                  (side, 0, 0.0), 0.22, 0.06, sink=0.02))

    # ---- the tube housings, each side ----
    hz0 = M.HOUSING_Z[0]
    tz, ty = M.HOUSING_TURN
    r0, r1 = M.HOUSING_R
    STEPS = 16
    def arc(r, a0, a1, steps):
        return [(tz + r * math.cos(a0 + (a1 - a0) * i / steps), ty + r * math.sin(a0 + (a1 - a0) * i / steps)) for i in range(steps + 1)]
    outline = [(hz0, ty + r1)] + arc(r1, math.pi / 2, -math.pi / 2, STEPS) + [(hz0, ty - r1), (hz0, ty - r0)] + arc(r0, -math.pi / 2, math.pi / 2, STEPS) + [(hz0, ty + r0)]
    xi0, xi1, xo0, xo1 = M.HOUSING_X[0], M.HOUSING_X[0] + 0.53, M.HOUSING_X[1] - 0.53, M.HOUSING_X[1]
    for side in (1, -1):
        def X(x):
            return side * x
        for a, b in ((xi0, xi1), (xo0, xo1)):
            cheek = kit.extrude(outline, b - a, bevel=0.0, plane='zy', at=(X((a + b) / 2), 0, 0))
            kit.bevel(cheek, 0.025, 1, sharper_than=30)
            add('body', 'collar', cheek)
        # the elbow round the cap between the cheeks, a thin band set back from their lips; over the
        # service opening (|x| 3.36..4.26) it runs only round the lower half, so the tubes show
        elbow_out = arc(r1 - 0.06, math.pi / 2, -math.pi / 2, STEPS)
        elbow_in = arc(r1 - 0.16, -math.pi / 2, math.pi / 2, STEPS)
        low_out = arc(r1 - 0.06, 0.0, -math.pi / 2, STEPS // 2)
        low_in = arc(r1 - 0.16, -math.pi / 2, 0.0, STEPS // 2)
        for a, b, out_, in_ in ((xi1 - 0.03, 3.36, elbow_out, elbow_in), (3.36, 4.26, low_out, low_in), (4.26, xo0 + 0.03, elbow_out, elbow_in)):
            el = kit.extrude(out_ + in_, b - a, bevel=0.0, plane='zy', at=(X((a + b) / 2), 0, 0))
            add('body', 'collar', el)
        # the top cover, the floor bed and the machinery wall at the back
        wx0 = xi1 - 0.03
        wx1 = xo0 + 0.03 if side > 0 else -M.WALK_CLEAR['x'][1]
        add('body', 'collar', kit.box(xo0 - xi1 + 0.06, 0.18, 3.84 - hz0, at=(X((xi1 + xo0) / 2), 3.83, (hz0 + 3.84) / 2), bevel=0.012))
        add('body', 'service', kit.box(wx1 - wx0, 0.21, tz - hz0, at=(X((wx0 + wx1) / 2), 2.325, (hz0 + tz) / 2), bevel=0.012))
        add('body', 'vent', kit.box(wx1 - wx0, 3.72 - 2.6, 0.14, at=(X((wx0 + wx1) / 2), (2.6 + 3.72) / 2, hz0 + 0.07), bevel=0.01))
        # the two tubes: 16-sided, RIBS broad ribs modelled in the lathe (the page's ribbed paint adds the fine ones),
        # three clamp hoops, a stepped nose cap
        tube_end = 5.68
        RIBS, RIB = 5, 0.045                                            # ribs a tube and how far each stands
        for tx, tyy, tr in M.TUBES:
            x = X(tx)
            run = tube_end - 0.1 - hz0
            per = (run - 0.14) / RIBS                                   # broad ribs from the back wall's face to the cap
            prof = [(0.0, 0.0), (tr, 0.14)]
            for k in range(RIBS):
                z0r = 0.14 + per * k
                prof += [(tr + RIB, z0r + per * 0.5), (tr, z0r + per)]
            prof += [(0.0, run)]
            body = kit.lathe(prof, segments=16)
            shipkit.aim(body, '+z')
            kit.move(body, x, tyy, hz0)
            add('body', 'ribbed', body)
            hoops = []
            for zc in (3.45, 4.65):                                     # two clamp hoops, each sat in a rib's valley
                hp = kit.lathe([(tr - 0.01, 0.0), (tr + RIB + 0.025, 0.0), (tr + RIB + 0.025, 0.07), (tr - 0.01, 0.07)], segments=16)
                shipkit.aim(hp, '+z')
                kit.move(hp, x, tyy, zc)
                hoops.append(hp)
            cap = kit.lathe([(tr - 0.01, 0.0), (tr + 0.02, 0.0), (tr + 0.02, 0.06), (tr * 0.72, 0.1), (0.0, 0.1)], segments=16)
            shipkit.aim(cap, '+z')
            kit.move(cap, x, tyy, tube_end - 0.12)
            hoops.append(cap)
            add('body', 'steel', kit.join(*hoops))
            face = kit.lathe([(tr * 0.5, 0.0), (tr * 0.5, 0.012), (0.0, 0.012)], segments=16)
            shipkit.aim(face, '+z')
            kit.move(face, x, tyy, tube_end - 0.02 + 0.006)
            add('body', 'dark', face)
            fl = kit.lathe([(tr - 0.02, 0.0), (tr + 0.09, 0.0), (tr + 0.07, 0.05), (tr + RIB * 0.5, 0.05)], segments=16)
            shipkit.aim(fl, '+z')
            kit.move(fl, x, tyy, hz0 + 0.13)
            add('body', 'frame', fl)                            # the flange where the tube leaves the back wall
