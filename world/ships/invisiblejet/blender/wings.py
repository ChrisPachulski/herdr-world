# The Invisible Jet's lifting surfaces and stores, modelled for the Blender hull: the two fixed wing
# gloves, the two outer wings (spread), the two all-moving tailerons, the one tall fin with its
# fillet, rudder hinge line, bullet fairing and scoop, a finned drop tank on an aerofoil pylon under
# each wing, two small pods under the belly with their red tags (node 'body'), and the same big
# forms again, smaller and smooth, as their share of the shimmer's shell (node 'shell').
#
# Frame: the contract's, as measures.py has it: metres, +z the nose, +y up, the deck at y = 0,
# +x port. Every port piece is built once and mirrored to starboard. Fixed points: the wing tips'
# outermost x is +-6.95 and the fin's top y 5.95 exactly; nothing aft of z -7.55.
#
# Sections are symmetric aerofoils (NACA 00xx thickness, the thickest at 30 % of the chord, a
# round leading edge on the plan line at mid-height, a trailing edge 6 mm thick). Seams are
# hairline ribbons 7 mm wide, 2.5 mm proud, laid on each wing's own surface function.
#
# For the page:
# - The fin's two faces stay clean between z -7.7 and -2.5, y 3.0 to 6.1 (facing +x and -x) for
#   its patched fin paint: the only modelled seams there are at y 3.9, 4.6 and 5.3 and along the
#   rudder hinge line (z -7.0, y 3.45) to (-6.95, 5.95), with three hinge fairings on it.
# - The wings' leading edge runs at mid-height on the plan points, (1.95, 3.0, 0.75) to
#   (6.95, 2.96, -1.58) and the glove's (1.0, 3.0, 2.2) to (1.95, 3.0, 0.75): the glint line at
#   y 3.006 lies on it.
# - The red tags hang under the pods at (+-0.95, 0.96 to 1.22, 1.05).
# - The taileron tips' middle is at y 2.225 (not 2.2) so that their underside stays above 2.2.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

US = [0.012, 0.04, 0.08, 0.12, 0.2, 0.3, 0.42, 0.55, 0.7, 0.85, 1.0]      # chord stations: 23 points round
US_SHELL = [0.06, 0.25, 0.5, 0.78, 1.0]                                   # the shell's: 11 points round
US_SMALL = [0.05, 0.25, 0.6, 1.0]                                         # pylons and small blades
TE_HALF = 0.003                                                           # half the trailing edge's 6 mm


def lerp(a, b, k):
    return a + (b - a) * k


def naca(u, t, te=TE_HALF):
    """Half-thickness of a symmetric aerofoil t thick at chord fraction u."""
    u = max(0.0, min(1.0, u))
    return 5 * t * (0.2969 * math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4) + te * u


def section(us, t, te=TE_HALF):
    """(u, signed half-thickness) round the chord: upper surface TE to LE, the leading edge, the
    lower surface LE to TE."""
    up = [(u, naca(u, t, te)) for u in reversed(us)]
    return up + [(0.0, 0.0)] + [(u, -h) for u, h in reversed(up)]


def ring(st, us):
    """One station: st has le, te (z, or the chord's ends), t (thickness) and pos(c, off)."""
    return [st['pos'](lerp(st['le'], st['te'], u), h) for u, h in section(us, st['t'], st.get('te_half', TE_HALF))]


def skin(rings):
    """A closed solid through rings of equal length, its two ends capped flat."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(rings[0])
    for a, b in zip(vs, vs[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bm.faces.new(vs[0])
    bm.faces.new(list(reversed(vs[-1])))
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def ribbon(points, normals, width=0.007, lift=0.0025):
    """A seam: a thin strip lift over the surface through points, facing along normals."""
    bm = bmesh.new()
    pairs = []
    for i, (p, n) in enumerate(zip(points, normals)):
        a = points[max(0, i - 1)]
        b = points[min(len(points) - 1, i + 1)]
        w = (b - a).cross(n).normalized() * (width / 2)
        c = p + n * lift
        pairs.append((bm.verts.new(c - w), bm.verts.new(c + w)))
    for (a, b), (c, d) in zip(pairs, pairs[1:]):
        f = bm.faces.new((a, b, d, c))
    for f, n in zip(bm.faces, normals):
        f.normal_update()
        if f.normal.dot(n) < 0:
            f.normal_flip()
    return bm


# ---------------------------------------------------------------------------------------------
# Plan forms as functions of span

def plan(pts, x):
    """LE and TE z at x on a plan of (root LE, tip LE, tip TE, root TE) points (x, z)."""
    (x0, l0), (x1, l1), (_, t1), (_, t0) = pts
    k = (x - x0) / (x1 - x0)
    return lerp(l0, l1, k), lerp(t0, t1, k), k


def wing_station(pts, ys, ts, x, scale=1.0, inset=0.0):
    le, te, k = plan(pts, x)
    y = lerp(ys[0], ys[1], k)
    return {'le': le - inset, 'te': te + inset, 't': lerp(ts[0], ts[1], k) * scale,
            'pos': lambda c, off, x=x, y=y: Vector((x, y + off, c))}


GLOVE = M.WING['glove']
OUTER = M.WING['outer']
WY = M.WING['y']
WT = M.WING['thick']
GT = (M.WING['glove_thick'], WT[0])
TAIL_Y = (M.TAIL['y'][0], M.TAIL['y'][1] + M.TAIL['thick'][1] / 2)   # the tip's underside on 2.2
TIP = 6.95
CAP = WT[1] / 2                                                       # the tip cap's radius


def glove_station(x, scale=1.0, inset=0.0):
    pts = [GLOVE[0], GLOVE[1], GLOVE[2], GLOVE[3]]
    return wing_station(pts, (WY[0], WY[0]), GT, x, scale, inset)


def outer_station(x, scale=1.0, inset=0.0):
    pts = [OUTER[0], OUTER[1], OUTER[2], OUTER[3]]
    return wing_station(pts, WY, WT, x, scale, inset)


TP = M.TAIL['plane']


def tail_station(x, scale=1.0, inset=0.0):
    return wing_station([TP[0], TP[1], TP[2], TP[3]], TAIL_Y, M.TAIL['thick'], x, scale, inset)


def tipped(fn, xs, x_tip, cap, angles=(35, 65, 84)):
    """Stations at xs, then a half-round cap whose outermost ring is at x_tip."""
    sts = [fn(x) for x in xs]
    base = x_tip - cap
    for a in angles:
        r = math.radians(a)
        x = x_tip if a == angles[-1] else base + cap * math.sin(r)
        sts.append(fn(x, scale=max(0.12, math.cos(r))))
    return sts


def wing_surface(fn, side):
    """For shipkit.seamed(): u the chord fraction, v the span x, off along the outward normal."""
    sign = 1.0 if side > 0 else -1.0

    def at(u, v):
        st = fn(v)
        return st['pos'](lerp(st['le'], st['te'], u), sign * naca(u, st['t']))

    def surface(u, v, off):
        p = at(u, v)
        if off == 0.0:
            return p
        e = 1e-3
        du = at(min(1.0, u + e), v) - at(max(0.0, u - e), v)
        dv = at(u, v + e) - at(u, v - e)
        n = du.cross(dv).normalized()
        if n.y * sign < 0:
            n = -n
        return p + n * off
    return surface


def span_line(surface, u, xs):
    pts = [surface(u, x, 0.0) for x in xs]
    ns = [(surface(u, x, 1.0) - p).normalized() for x, p in zip(xs, pts)]
    return pts, ns


# ---------------------------------------------------------------------------------------------
# The wings

def wings_port():
    out = {'hull': [], 'seam': [], 'metal': []}
    gx = [0.95, 1.45, 1.935]
    ox = [1.965] + [lerp(1.965, TIP - CAP, k / 5) for k in range(1, 6)]
    out['hull'].append(skin([ring(glove_station(x), US) for x in gx]))
    out['hull'].append(skin([ring(st, US) for st in tipped(outer_station, ox, TIP, CAP)]))
    joint = [glove_station(x, scale=0.965, inset=0.004) for x in (1.93, 1.97)]
    out['seam'].append(skin([ring(st, US) for st in joint]))                 # the hairline gap at the joint
    for side in (1, -1):
        for fn, xs, x0, x1 in ((glove_station, gx, 1.0, 1.92), (outer_station, ox, 1.98, TIP - CAP - 0.05)):
            surf = wing_surface(fn, side)
            seams = shipkit.seamed(surf, 0.12, 0.7, x0, x1, grid=(US, xs), panel_size=(1.4, 0.9), seed=11 + side)
            out['seam'].append(seams['seams'])
            for u in (0.12, 0.7):                                          # the slat line, the flap and spoiler line
                line = [x0] + [x for x in xs if x0 < x < x1] + [x1]
                pts, ns = span_line(surf, u, line)
                out['seam'].append(ribbon(pts, ns, width=0.013))
        surf = wing_surface(glove_station, side)
        x = 1.02
        while x < 1.92:                                                    # fasteners along the glove's leading edge
            p = surf(0.05, x, 0.0)
            n = (surf(0.05, x, 1.0) - p).normalized()
            along = surf(0.05, x + 0.01, 0.0) - p
            out['metal'].append(shipkit._rivet(p, n, along, 0.005, 0.002))
            x += 0.09
    # Flap-track fairings: canoes under the outer wing, sunk into its underside, running past the trailing edge.
    surf = wing_surface(outer_station, -1)
    for x in (2.45, 4.25, 5.55):
        st = outer_station(x)
        z0 = lerp(st['le'], st['te'], 0.42)
        z1 = st['te'] - 0.32
        y = surf(0.62, x, 0.0).y - 0.012
        canoe = kit.lathe([(0.0, z1), (0.022, z1 + 0.06), (0.05, z1 + 0.3), (0.062, lerp(z1, z0, 0.55)),
                           (0.05, z0 - 0.25), (0.025, z0 - 0.06), (0.0, z0)], 12)
        kit.turn(canoe, 'x', 90)
        kit.scale(canoe, 0.6, 1, 1)
        out['metal'].append(kit.move(canoe, x, y, 0))
    # The pivot fairing: a low disc above and below at the joint.
    px, pz = M.WING['pivot']
    for side in (1, -1):
        surf = wing_surface(glove_station, side)
        st = glove_station(1.94)
        u = (st['le'] - pz) / (st['le'] - st['te'])
        y = surf(u, 1.94, 0.0).y
        disc = kit.lathe([(0.0, -0.016), (0.3, -0.016), (0.27, 0.006), (0.16, 0.02), (0.0, 0.024)], 20)
        if side < 0:
            kit.scale(disc, 1, -1, 1)
            bmesh.ops.reverse_faces(disc, faces=disc.faces)
        out['hull'].append(kit.move(disc, px, y, pz))
    return out


def tailerons_port():
    out = {'hull': [], 'metal': []}
    xs = [1.0, 1.8, 2.6, 3.45 - M.TAIL['thick'][1] / 2]
    out['hull'].append(skin([ring(st, US) for st in tipped(tail_station, xs, 3.45, M.TAIL['thick'][1] / 2, (50, 80))]))
    spindle = kit.lathe([(0.0, -0.75), (0.05, -0.6), (0.085, -0.3), (0.085, 0.25), (0.05, 0.55), (0.0, 0.68)], 16)
    kit.turn(spindle, 'x', 90)
    out['hull'].append(kit.move(spindle, 1.02, M.TAIL['y'][0], -5.65))
    return out


# ---------------------------------------------------------------------------------------------
# The fin

FE = M.FIN['edge']
KNEE = FE[1]


def fin_le(y):
    (z0, y0), (z1, y1) = FE[1], FE[2]
    return lerp(z0, z1, (y - y0) / (y1 - y0))


def fin_te(y):
    (z0, y0), (z1, y1) = FE[4], FE[3]
    return lerp(z0, z1, (y - y0) / (y1 - y0))


def fin_root_y(z):
    if z >= M.END:
        return M.top_at(z) - 0.04
    return lerp(M.top_at(M.END) - 0.04, FE[4][1] - 0.02, (M.END - z) / (M.END - FE[4][0]))


def fin_thick(y):
    return lerp(M.FIN['thick'], 0.064, (y - KNEE[1]) / (5.95 - KNEE[1]))


def fin_station(y, scale=1.0, inset=0.0, root=False, flare=0.0):
    le = FE[0][0] if root else (lerp(FE[0][0], KNEE[0], flare / (KNEE[1] - FE[0][1])) if flare else fin_le(y))
    te = FE[4][0]
    if not root and not flare:
        te = fin_te(y)
    if root:
        pos = lambda c, off: Vector((off, fin_root_y(c), c))
    elif flare:
        pos = lambda c, off: Vector((off, fin_root_y(c) + flare, c))
    else:
        pos = lambda c, off, y=y: Vector((off, y, c))
    t = 0.23 * 1.6 if root else (0.25 if flare else fin_thick(y))
    return {'le': le - inset, 'te': te + inset, 't': t * scale, 'pos': pos}


FIN_YS = [KNEE[1], M.FIN['seams'][0], M.FIN['seams'][1], M.FIN['seams'][2], 5.95]


def fin_surface(side):
    sign = 1.0 if side > 0 else -1.0

    def surface(u, y, off):
        st = fin_station(y)
        p = st['pos'](lerp(st['le'], st['te'], u), sign * naca(u, st['t']))
        return p + Vector((sign * off, 0, 0))
    return surface


def fin():
    out = {'fin': [], 'seam_fin': [], 'metal': [], 'dark': []}
    sts = [fin_station(0, root=True), fin_station(0, flare=0.07)] + [fin_station(y) for y in FIN_YS]
    out['fin'].append(skin([ring(st, US) for st in sts]))
    for side in (1, -1):
        surf = fin_surface(side)
        for y in M.FIN['seams']:                                           # the seams the page's fin paint draws
            us = [u for u in US if u >= 0.04]
            pts = [surf(u, y, 0.0) for u in us]
            ns = []
            for i, p in enumerate(pts):
                a, b = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]
                t = (b - a).normalized()
                n = Vector((0, 1, 0)).cross(t).normalized()
                if n.x * side < 0:
                    n = -n
                ns.append(n)
            out['seam_fin'].append(ribbon(pts, ns))
        (z0, y0), (z1, y1) = M.FIN['rudder']
        hys = [y0 + 0.08, KNEE[1], 3.9, 4.6, 5.3, y1 - 0.04]
        pts, ns = [], []
        for y in hys:
            z = lerp(z0, z1, (y - y0) / (y1 - y0))
            st = fin_station(max(y, KNEE[1]))
            u = (st['le'] - z) / (st['le'] - st['te'])
            p = surf(u, max(y, KNEE[1]), 0.0)
            p.y = y
            pts.append(p)
            ns.append(Vector((side, 0, 0)))
        out['seam_fin'].append(ribbon(pts, ns, width=0.009))                  # the rudder's hinge line
    (z0, y0), (z1, y1) = M.FIN['rudder']
    for y in (3.72, 4.25, 4.95, 5.6):                                      # hinge fairings astride the line, clear of the seams
        z = lerp(z0, z1, (y - y0) / (y1 - y0))
        st = fin_station(y)
        u = (st['le'] - z) / (st['le'] - st['te'])
        half = naca(u, st['t'])
        out['metal'].append(kit.ball(1.0, at=(0, y, z + 0.03), segments=10, rings=6, squash=(half + 0.022, 0.06, 0.17)))
    f = M.FIN['fairing']
    bullet = kit.lathe([(0.0, f['z'][1]), (0.075, f['z'][1] + 0.005), (f['r'], f['z'][1] + 0.08), (f['r'], -6.8),
                        (0.085, -6.45), (0.045, -6.24), (0.0, f['z'][0])], 16)
    kit.turn(bullet, 'x', 90)
    out['fin'].append(kit.move(bullet, 0, f['y'], 0))
    sz, sy = -4.32, 3.68                                                   # the heat-exchanger scoop on the leading edge's foot
    lip = kit.lathe([(0.055, -0.13), (0.055, 0.07), (0.05, 0.095), (0.04, 0.085), (0.04, -0.13)], 16, closed=True)
    kit.turn(lip, 'x', 90)
    out['metal'].append(kit.move(lip, 0, sy, sz))
    out['dark'].append(kit.cylinder(0.042, 0.02, at=(0, sy, sz - 0.04), axis='z', segments=12, bevel=0.0))
    return out


# ---------------------------------------------------------------------------------------------
# The stores

T = M.TANK


def tank_port():
    out = {'store': [], 'metal': [], 'seam': []}
    nose, tail, r = T['nose'], T['tail'], T['r']
    prof = [(0.0, tail), (0.08, tail + 0.08), (0.19, tail + 0.4), (0.30, tail + 0.8), (0.37, tail + 1.1), (r, tail + 1.4),
            (r, nose - 1.9), (0.37, nose - 1.4), (0.31, nose - 0.95), (0.22, nose - 0.55), (0.11, nose - 0.2),
            (0.03, nose - 0.03), (0.0, nose)]                             # a long pointed ogive nose, as frames 03 and 09
    body = kit.lathe(prof, 24)
    kit.turn(body, 'x', 90)
    out['store'].append(kit.move(body, T['x'], T['y'], 0))
    for z in (0.5, -0.8):                                                  # clamp bands, on the full radius
        band = kit.lathe([(0.392, -0.035), (0.413, 0.0), (0.392, 0.035)], 24, closed=True)
        kit.turn(band, 'x', 90)
        out['metal'].append(kit.move(band, T['x'], T['y'], z))
    for z in (nose - 1.9, tail + 1.4):                                     # the nose and tail cones' joints
        pts = [Vector((T['x'] + r * math.sin(a), T['y'] + r * math.cos(a), z)) for a in [math.tau * k / 24 for k in range(25)]]
        ns = [(p - Vector((T['x'], T['y'], z))).normalized() for p in pts]
        out['seam'].append(ribbon(pts, ns, width=0.008))
    cap = kit.cylinder(0.045, 0.03, at=(T['x'], T['y'] + 0.382 + 0.004, 1.0), segments=12, bevel=0.006)   # filler cap ahead of the pylon
    out['metal'].append(cap)
    for deg, reach in ((0, 0.55), (135, 0.74), (-135, 0.74)):              # tail fins: one up (clear of the wing), two down and out
        blade = skin([ring({'le': -1.52, 'te': -2.3, 't': 0.035, 'te_half': 0.002, 'pos': lambda c, off: Vector((off, 0.06, c))}, US),
                      ring({'le': -2.02, 'te': -2.34, 't': 0.012, 'te_half': 0.001, 'pos': lambda c, off, k=reach: Vector((off, k, c))}, US)])
        kit.turn(blade, 'z', deg)
        out['store'].append(kit.move(blade, T['x'], T['y'], 0))
    surf = wing_surface(outer_station, -1)
    st = outer_station(T['x'])
    under = min(surf(u, T['x'], 0.0).y for u in (0.3, 0.42, 0.55))
    top_y = under + 0.03
    low_y = T['y'] + r - 0.03
    pylon = skin([ring({'le': T['pylon'][1], 'te': T['pylon'][0], 't': 0.07, 'pos': lambda c, off: Vector((T['x'] + off, low_y, c))}, US_SMALL),
                  ring({'le': 0.55, 'te': -1.25, 't': 0.07, 'pos': lambda c, off: Vector((T['x'] + off, top_y, c))}, US_SMALL)])
    out['store'].append(pylon)
    for z in (0.3, -0.6):                                                  # sway braces either side
        for s in (1, -1):
            a = math.radians(38)
            foot = (T['x'] + s * r * math.sin(a) * 0.97, T['y'] + r * math.cos(a) * 0.97, z)
            head = (T['x'] + s * 0.03, T['y'] + r + 0.16, z)
            out['metal'].append(shipkit.beam(head, foot, 0.014, segments=6))
    return out


P = M.PODS


def pod_port():
    out = {'store': [], 'tag': [], 'metal': []}
    body = kit.lathe([(0.0, P['tail']), (0.1, P['tail'] + 0.08), (0.155, P['tail'] + 0.35), (P['r'], -0.9), (P['r'], 0.9),
                      (0.14, P['nose'] - 0.3), (0.08, P['nose'] - 0.08), (0.0, P['nose'])], 16)
    kit.turn(body, 'x', 90)
    out['store'].append(kit.move(body, P['x'], P['y'], 0))
    top = M.belly_at(0.0, P['x']) + 0.04
    out['store'].append(skin([ring({'le': 0.7, 'te': -0.8, 't': 0.05, 'pos': lambda c, off: Vector((P['x'] + off, P['y'] + P['r'] - 0.03, c))}, US_SMALL),
                              ring({'le': 0.8, 'te': -0.9, 't': 0.05, 'pos': lambda c, off: Vector((P['x'] + off, top, c))}, US_SMALL)]))
    low = P['y'] - P['r']
    out['metal'].append(kit.cylinder(0.008, 0.06, at=(P['x'], low - 0.015, 1.05), segments=6, bevel=0.0))
    out['tag'].append(kit.box(0.006, 0.26, 0.05, at=(P['x'], low - 0.04 - 0.13, 1.05), bevel=0.0015))
    return out


# ---------------------------------------------------------------------------------------------
# The shell: the same forms, edges 3 cm in, 0.6 of the thickness, smooth

def shell_port():
    pieces = []
    k, d = 0.6, 0.03
    wing = [glove_station(x, k, d) for x in (0.98, 1.95)] + [outer_station(x, k, d) for x in (4.4, TIP - 0.05)]
    wing[-1]['t'] *= 0.5
    pieces.append(skin([ring(st, US_SHELL) for st in wing]))
    tail = [tail_station(x, k, d) for x in (1.03, 3.4)]
    pieces.append(skin([ring(st, US_SHELL) for st in tail]))
    prof = [(0.0, T['tail'] + 0.05), (0.13, T['tail'] + 0.3), (0.33, T['tail'] + 1.2), (0.37, T['tail'] + 1.6),
            (0.37, T['nose'] - 1.95), (0.34, T['nose'] - 1.4), (0.27, T['nose'] - 0.95), (0.18, T['nose'] - 0.55),
            (0.07, T['nose'] - 0.25), (0.0, T['nose'] - 0.08)]                 # inside the ogive nose by 3 cm or more
    tank = kit.lathe(prof, 20)
    kit.turn(tank, 'x', 90)
    pieces.append(kit.move(tank, T['x'], T['y'], 0))
    return pieces


def fin_shell():
    sts = [fin_station(0, scale=0.6, inset=0.03, flare=0.09)] + [fin_station(y, 0.6, 0.03) for y in (KNEE[1], 4.8, 5.9)]
    sts[0]['t'] = 0.2 * 0.6
    return skin([ring(st, US_SHELL) for st in sts])


# ---------------------------------------------------------------------------------------------

def both(shapes):
    """{paint: [bmesh]} port pieces with their starboard mirrors."""
    for paint, bms in shapes.items():
        bms.extend([kit.mirror(kit.copy(b)) for b in list(bms)])
    return shapes


def build(stand):
    groups = [both(wings_port()), both(tailerons_port()), fin(), both(tank_port()), both(pod_port())]
    smooth = {'hull': 60, 'fin': 60, 'store': 50, 'metal': 40}
    for g in groups:
        for paint, bms in g.items():
            if bms:
                stand.add('body', paint, kit.join(*bms), smooth=smooth.get(paint, 35))
    shell = shell_port()
    shell += [kit.mirror(kit.copy(b)) for b in shell] + [fin_shell()]
    stand.add('shell', 'shell', kit.join(*shell), smooth=60)
