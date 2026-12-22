# The saucer of the USS Enterprise NCC-1701 (Star Trek, 2009): the primary hull. A thin disc
# turned about the vertical axis through x 0, z M.CORE, its stepped double-banded rim with lit
# window clusters, hairline ring-and-grid seams top and bottom, three grey terrace risers underneath, the
# registry in two arcs on the top, the stepped teardrop bridge block with grille slats, a metal
# ring and the framed lit dome, the spine aft to the two red honeycomb impulse ports in their
# hull-coloured housing, the stepped dark sensor housing with its glass dome and lit crown underneath, floodlamps, running lights, the registry hatch and the
# two deck recesses. Everything is on node 'body'.
#
# Frame: metres, +z the bow, +y up, the deck at y 0, +x the ship's own left. Profiles are
# (radius, y above M.LEVEL) about x 0, z M.CORE.
#
# For the page:
# - The registry ("U.S.S. ENTERPRISE", "NCC-1701") is geometry here, in paint 'ink', on the top's
#   forward side (M.SAUCER_NAME, M.SAUCER_NUMBER); the small "NCC-1701" on the bridge block's
#   front is geometry too, middle (0, LEVEL + 0.756, CORE + 0.74), 0.49 m wide, facing (0, 0.71,
#   0.71). The top between radius 3.2 and 5.3 over the forward 120 degrees is left smooth.
# - Floodlamp lenses on the top at M.DECK_LAMPS and under the saucer at M.BELLY_LAMPS; running
#   lights at M.NAV_LAMPS (red +x, green -x); the bridge dome's crown at LEVEL + 1.066 and the lower
#   dome's at LEVEL - 0.952, both lit 'lamp_white' (below, only the crown inside r 0.18).
# - The impulse ports' lit faces are centred on M.IMPULSE, facing -z, M.IMPULSE_SIZE each; their
#   lips stand 5 cm aft of the faces, so a flare 1 cm aft of M.IMPULSE sits inside the lip.
# - The underside between z 1.97 and 4.93, |x| <= 1.06 has no fittings and lies at most 1.5 cm under
#   the profile (the terrace steps): the neck sinks in there.
import math

import bmesh
from mathutils import Matrix, Vector

import kit
import shipkit
import measures as M

SEGMENTS = 72                                                                  # the disc's sides: 5.6 mm off a true circle
LIP = M.RIM_HALF                                                               # the rim's lips reach this far above and below LEVEL
FLOOR = M.RIM - M.RIM_STEP                                                     # radius of the recessed band floor
BAND = 0.012                                                                   # the pale ridge stands this far proud of the band floor
STEPS = [4.95, 5.20, 5.45]                                                     # the underside's three ring stripes: 5 cm grey risers of terraces
STEP_W = 0.05                                                                  # each riser's width across the radius
STEP_H = 0.015                                                                 # the drop of each terrace's inner edge under the profile
STRIPE = 'metal'                                                               # the risers' paint: a grey a step darker than the hull, never 'band'


def _p(r):
    return M.profile_y(M.SAUCER_BOTTOM, r)


HOUSING = [(0.0, -0.845), (0.70, -0.835), (0.73, -0.77), (1.12, -0.71), (1.16, -0.655)]  # the dark stepped sensor housing, centre out
OUTER = ([(1.60, _p(1.60)), (2.0, _p(2.0)), (4.6, _p(4.6))]
         + [q for s in STEPS for q in ((s - STEP_W / 2, _p(s - STEP_W / 2) - STEP_H), (s + STEP_W / 2, _p(s + STEP_W / 2)))]
         + [(5.55, _p(5.55))])                                                 # the 5.55 knot is dropped by disc() for one ring fewer
BOTTOM = HOUSING + OUTER                                                       # the stepped underside, centre to just inside the rim


def _at(bm, dy=0.0):
    """A shape built about the saucer's axis moved onto it."""
    kit.move(bm, 0.0, M.LEVEL + dy, M.CORE)
    return bm


def _box(c, ax, ay, w, h, d):
    """A closed box (12 triangles) centred on c, w along ax, h along ay, d along ax x ay."""
    ax, ay = Vector(ax).normalized(), Vector(ay).normalized()
    az = ax.cross(ay).normalized()
    ay = az.cross(ax).normalized()
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    m = Matrix.Identity(4)
    for i in range(3):
        m[i][0], m[i][1], m[i][2], m[i][3] = ax[i] * w, ay[i] * h, az[i] * d, c[i]
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    return bm


def _join(parts):
    return kit.join(*parts) if parts else bmesh.new()


def _y(profile, r):
    return M.profile_y(profile, r)


def _top_point(r, a, lift=0.0):
    return Vector((r * math.sin(a), M.LEVEL + _y(M.SAUCER_TOP, r) + lift, M.CORE + r * math.cos(a)))


def _bottom_point(r, a, lift=0.0):
    return Vector((r * math.sin(a), M.LEVEL + _y(BOTTOM, r) - lift, M.CORE + r * math.cos(a)))


def _top_normal(r, a):
    dy = (_y(M.SAUCER_TOP, r + 0.01) - _y(M.SAUCER_TOP, r - 0.01)) / 0.02
    return Vector((-dy * math.sin(a), 1.0, -dy * math.cos(a))).normalized()


def _bottom_normal(r, a):
    dy = (_y(M.SAUCER_BOTTOM, r + 0.01) - _y(M.SAUCER_BOTTOM, r - 0.01)) / 0.02
    return Vector((dy * math.sin(a), -1.0, dy * math.cos(a))).normalized()


###############
# The disc: one closed surface of five rings, split where the paint changes
###############

def disc(stand):
    rim_low = [(M.RIM, -LIP), (M.RIM, -0.092), (FLOOR, -0.088)]
    ridge = [(FLOOR, -0.026), (FLOOR + BAND, 0.0), (FLOOR, 0.026)]
    rim_high = [(FLOOR, 0.086), (M.RIM, 0.090)]
    top = [p for p in M.SAUCER_TOP if p[0] not in (1.12, 5.50)]                 # 1.12 hides under the bridge, 5.50 lies 4 mm off the line
    pieces = [('trim', HOUSING), ('hull', HOUSING[-1:] + OUTER[:-1 - 2 * len(STEPS)])]
    run = OUTER[-1 - 2 * len(STEPS):]
    for k in range(len(STEPS)):
        pieces[-1] = (pieces[-1][0], pieces[-1][1] + [run[2 * k]])
        pieces.append((STRIPE, [run[2 * k], run[2 * k + 1]]))
        pieces.append(('hull', [run[2 * k + 1]]))
    pieces[-1] = ('hull', pieces[-1][1] + rim_low)                              # 5.55 lies 7 mm off the line to the rim
    pieces.append(('band', [(FLOOR, -0.088), (FLOOR, -0.026)]))
    pieces.append(('hull', ridge))
    pieces.append(('band', [(FLOOR, 0.026), (FLOOR, 0.086)]))
    pieces.append(('hull', rim_high + top))
    for paint, profile in pieces:
        stand.add('body', paint, _at(kit.lathe(profile, segments=SEGMENTS)))


def skin(stand):
    us = [i * M.TAU / SEGMENTS for i in range(SEGMENTS + 1)]
    top_r = sorted(p[0] for p in M.SAUCER_TOP)
    bottom_r = [p[0] for p in OUTER[:-1]] + [M.RIM - 0.2]
    paints = {'seams': 'seam', 'tones': 'plate2', 'rivets': 'metal'}
    top = M.on_saucer()
    clear = math.radians(62)                                                    # no tones over the registry
    stand.add('body', paints, shipkit.seamed(top, -clear, clear, 1.5, 5.68, grid=(us + [-u for u in us], top_r), panel_size=(1.3, 0.9), seed=3))
    stand.add('body', paints, shipkit.seamed(top, clear, M.TAU - clear, 1.5, 5.68, grid=(us, top_r), panel_size=(1.3, 0.9), seed=5, tones=0.07))
    under = lambda u, v, off: M.on_saucer(BOTTOM[:-1] + [(M.RIM, -0.14)])(-u, v, -off)
    stand.add('body', paints, shipkit.seamed(under, 0.0, M.TAU, 1.6, 5.45, grid=(us, bottom_r), panel_size=(1.8, 1.2), seed=9))


###############
# The rim's window lights: clusters on the two dark bands, denser forward
###############

def windows(stand):
    fore_low = [0, 22, -22, 44, -44, 66, -66]                                   # cluster middles, degrees from the bow
    fore_high = [11, -11, 33, -33, 55, -55, 77, -77]
    aft_low = [100, 140, 180, 220, 260]
    aft_high = [120, 160, 200, 240]
    clusters = [(d, -0.057, 5 if abs(d) < 40 else 4) for d in fore_low] + [(d, 0.056, 5 if abs(d) < 40 else (3 if abs(d) > 70 else 4)) for d in fore_high]
    clusters += [(d, -0.057, 2) for d in aft_low] + [(d, 0.056, 2) for d in aft_high]
    parts = []
    for deg, y, count in clusters:
        a0 = math.radians(deg)
        for k in range(count):
            a = a0 + (k - (count - 1) / 2) * 0.14 / FLOOR
            out = Vector((math.sin(a), 0.0, math.cos(a)))
            c = Vector((0.0, M.LEVEL + y, M.CORE)) + out * (FLOOR - 0.002)
            across = Vector((math.cos(a), 0.0, -math.sin(a)))
            parts.append(_box(c, across, (0, 1, 0), 0.10, 0.045, 0.014))     # outer face 5 mm proud of the band
    stand.add('body', 'lamp_window', _join(parts))
    return len(parts)


###############
# The registry
###############

def registry(stand):
    up = lambda p: (0, 1, 0)
    for spec in (M.SAUCER_NAME, M.SAUCER_NUMBER):
        bm = M.ink(spec['words'], spec['height'], M.on_saucer_arc(spec['radius']), spec['track'], spec['weight'], step=0.2, facing=up)
        stand.add('body', 'ink', bm, near=True)


###############
# The bridge: the stepped teardrop, its slats, the ring and the lit dome
###############

def _drawn_aft(bm):
    """The teardrop: the turned block drawn aft, more so toward its foot."""
    for v in bm.verts:
        dz = v.co.z - M.CORE
        if dz < 0.0:
            r = math.hypot(v.co.x, dz)
            s = min(1.0, max(0.0, (r - 0.45) / 0.8))
            v.co.z = M.CORE + dz * (1.0 + 0.38 * s * s * (3 - 2 * s))
    return bm


SIGN_TILT = math.radians(45)
SIGN = Vector((0.0, M.LEVEL + 0.756, M.CORE + 0.74))
SIGN_N = Vector((0.0, math.sin(SIGN_TILT), math.cos(SIGN_TILT)))
SIGN_UP = Vector((0.0, math.cos(SIGN_TILT), -math.sin(SIGN_TILT)))


def bridge(stand):
    lower = [(0.0, 0.50), (1.46, 0.50), (1.42, 0.548), (1.32, 0.612), (1.22, 0.672), (1.10, 0.694), (0.75, 0.748)]
    vent = [(0.75, 0.748), (0.61, 0.831)]
    upper = [(0.61, 0.831), (0.55, 0.849), (0.42, 0.868), (0.0, 0.868)]
    stand.add('body', 'hull', _drawn_aft(_at(kit.lathe(lower, segments=30))))
    stand.add('body', 'cowl', _drawn_aft(_at(kit.lathe(vent, segments=30))))
    stand.add('body', 'hull', _drawn_aft(_at(kit.lathe(upper, segments=30))))
    slats = []
    count = 16
    (r0, y0), (r1, y1) = M.VENT_BAND
    for i in range(count):
        a = math.pi + (i + 0.5) * M.TAU / count
        if math.cos(a) > 0.93:
            continue                                                            # the lettered sign
        out = Vector((math.sin(a), 0.0, math.cos(a)))
        p0 = Vector((0.0, M.LEVEL + y0 + 0.004, M.CORE)) + out * (r0 + 0.004)
        p1 = Vector((0.0, M.LEVEL + y1 - 0.004, M.CORE)) + out * (r1 - 0.004)
        mid = (p0 + p1) / 2
        along = (p1 - p0).normalized()
        across = Vector((math.cos(a), 0.0, -math.sin(a)))
        normal = across.cross(along).normalized()
        slats.append(_box(mid + normal * 0.006, along, normal, (p1 - p0).length, 0.026, 0.012))
    stand.add('body', 'metal', _drawn_aft(_join(slats)))
    stand.add('body', 'metal', _at(kit.lathe([(0.37, 0.858), (0.43, 0.862), (0.43, 0.884), (0.37, 0.893)], segments=24, closed=True)))
    dome = [(0.0, 0.87)] + [(r, y) for r, y in M.DOME[1:]]
    dome.insert(1, (0.372, 0.87))
    stand.add('body', 'lamp_white', _at(kit.lathe(dome, segments=24)))
    ribs = []
    for i in range(4):
        a = i * M.TAU / 4 + M.TAU / 8
        pts = [Vector((r * 1.012 * math.sin(a), M.LEVEL + y + 0.004, M.CORE + r * 1.012 * math.cos(a))) for r, y in M.DOME[:4]]
        for p, q in zip(pts, pts[1:]):
            ribs.append(_box((p + q) / 2, q - p, (math.cos(a), 0, -math.sin(a)), (q - p).length + 0.01, 0.014, 0.012))
    stand.add('body', 'trim', _join(ribs))
    sign = _box(SIGN - SIGN_N * 0.010, (1, 0, 0), SIGN_UP, 0.57, 0.085, 0.026)
    stand.add('body', 'plate2', sign)
    to_point = lambda x, y: tuple(SIGN + Vector((x, 0, 0)) + SIGN_UP * y + SIGN_N * 0.006)
    stand.add('body', 'ink', M.ink('NCC-1701', 0.052, to_point, 0.008, 0.15, step=0.2, facing=lambda p: tuple(SIGN_N)))


###############
# The spine and the impulse engines
###############

def _oval(cx, cy, w, h, n, outboard):
    """An oval wedge, blunt inboard and pointed outboard, n points anticlockwise seen from aft."""
    pts = []
    for i in range(n):
        t = i * M.TAU / n
        x = math.cos(t)
        k = 1.0 - 0.42 * max(0.0, x * outboard) ** 1.5
        pts.append((cx + x * w / 2, cy + math.sin(t) * h / 2 * k))
    return pts


def _ring_solid(outer, inner, z_out, z_in, z_back):
    """A lip: the outer outline from z_back to z_out, round onto the inner one and back in to z_in."""
    bm = bmesh.new()
    rows = [[(x, y, z_back) for x, y in outer], [(x, y, z_out) for x, y in outer],
            [(x, y, z_out + 0.004) for x, y in inner], [(x, y, z_in) for x, y in inner]]
    rings = [[bm.verts.new(p) for p in row] for row in rows]
    n = len(outer)
    for a, b in zip(rings, rings[1:] + rings[:1]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new([a[i], a[j], b[j], b[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _slab(outline, z0, z1):
    bm = bmesh.new()
    a = [bm.verts.new((x, y, z0)) for x, y in outline]
    b = [bm.verts.new((x, y, z1)) for x, y in outline]
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    n = len(outline)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([a[i], a[j], b[j], b[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    return bm


def spine(stand):
    stations = [{'z': z, 'rx': hw, 'ry': up, 'cy': y, 'n': 6.0, 'bottom': down / up} for z, hw, y, up, down in M.SPINE]
    stand.add('body', 'hull', shipkit.fuselage(stations, segments=16, ring=0.55))  # a keeled fairing: flat deck, hard shoulders
    flank = math.radians(62)                                                    # the channels run high on the flanks, under the shoulders
    channels, lights = [], []
    zs = [2.75 + k * 0.5 for k in range(8)]
    for side in (1, -1):
        for z0, z1 in zip(zs, zs[1:]):
            p0 = shipkit.section_point(shipkit.station_at(stations, z0), side * flank, 0.0)
            p1 = shipkit.section_point(shipkit.station_at(stations, z1), side * flank, 0.0)
            out = Vector((side, 0.35, 0.0)).normalized()
            channels.append(_box((p0 + p1) / 2 + out * 0.002, p1 - p0, out.cross(p1 - p0), (p1 - p0).length + 0.02, 0.016, 0.075))
        for z in (3.05, 3.4, 3.75, 4.85, 5.2, 5.55):
            p = shipkit.section_point(shipkit.station_at(stations, z), side * flank, 0.0)
            out = Vector((side, 0.35, 0.0)).normalized()
            lights.append(_box(p + out * 0.011, (0, 0, 1), out.cross(Vector((0, 0, 1))), 0.10, 0.012, 0.035))
    stand.add('body', 'cowl', _join(channels))
    stand.add('body', 'lamp_window', _join(lights))
    bodies, lenses = [], []
    for z, aim in ((4.6, (0, 0.55, 1)), (2.55, (0, 0.55, -1))):                # a housing at mid length, one at the aft end
        top = shipkit.section_point(shipkit.station_at(stations, z), 0.0, 0.0)
        for side in (1, -1):
            b, l = _lamp(top + Vector((side * 0.17, 0.03, 0)), aim, (0, 1, 0), 0.11, 0.06, 0.10)
            bodies.append(b)
            lenses.append(l)
    stand.add('body', 'trim', _join(bodies))
    stand.add('body', 'lamp_white', _join(lenses))


def impulse(stand):
    w, h = M.IMPULSE_SIZE
    face_z = M.IMPULSE[0][2]
    lips, faces, bars = [], [], []
    for x, y, z in M.IMPULSE:
        side = 1 if x > 0 else -1
        outer = _oval(x, y, w + 0.09, h + 0.08, 16, side)
        inner = _oval(x, y, w, h, 16, side)
        lips.append(_ring_solid(outer, inner, face_z - 0.05, face_z - 0.004, face_z + 0.14))
        faces.append(_slab(_oval(x, y, w + 0.01, h + 0.01, 16, side), face_z, face_z + 0.03))
        for k in range(-2, 3):
            bx = x + k * w / 6
            ys = [py for px, py in inner]
            span = max(abs(py - y) for px, py in inner if abs(px - bx) < w / 9) if any(abs(px - bx) < w / 9 for px, py in inner) else h / 2
            bars.append(_box((bx, y, face_z - 0.012), (0, 1, 0), (1, 0, 0), span * 2, 0.012, 0.016))
        for k in (-1, 0, 1):
            bars.append(_box((x - side * 0.04, y + k * h / 4, face_z - 0.02), (1, 0, 0), (0, 1, 0), w * (0.9 - 0.3 * abs(k)), 0.012, 0.012))
    stand.add('body', 'cowl', _join(lips))
    stand.add('body', 'lamp_impulse', _join(faces))
    stand.add('body', 'cowl', _join(bars))
    housing = kit.extrude([(-0.15, 7.62), (0.15, 7.62), (0.96, 7.65), (1.0, 7.80), (0.92, 7.95), (0.25, 7.985), (-0.25, 7.985), (-0.92, 7.95), (-1.0, 7.80), (-0.96, 7.65)], 0.26, bevel=0.03, plane='xy', at=(0, 0, face_z + 0.165))
    stand.add('body', 'hull', housing)                                          # hull-coloured, faired: dark only inside the lips
    return housing


###############
# Lamps, the registry hatch, the deck recesses
###############

def _lamp(at, normal, up, w, h, d, housing='trim'):
    n = Vector(normal).normalized()
    up = Vector(up)
    across = up.cross(n).normalized()
    up = n.cross(across).normalized()
    body = _box(Vector(at) - n * 0.01, across, up, w, h, d)
    lens = _box(Vector(at) + n * (d / 2 - 0.006), across, up, w * 0.72, h * 0.6, 0.014)
    return body, lens


def lamps(stand):
    bodies, lenses = [], []
    for x, y, z in M.DECK_LAMPS:
        r, a = math.hypot(x, z), math.atan2(x, z)
        p = _top_point(r, a)
        aim = (Vector((math.sin(a), -0.35, math.cos(a)))).normalized()
        b, l = _lamp(p + Vector((0, 0.03, 0)), aim, (0, 1, 0), 0.13, 0.06, 0.09)
        bodies.append(b)
        lenses.append(l)
        bodies.append(_box(p - aim * 0.05, (math.cos(a), 0, -math.sin(a)), _top_normal(r, a), 0.18, 0.04, 0.14))
    for x, y, z in M.BELLY_LAMPS:
        r, a = math.hypot(x, z), math.atan2(x, z)
        p = _bottom_point(r, a)
        aim = (Vector((math.sin(a) * 0.6, -1.0, math.cos(a) * 0.6))).normalized()
        b, l = _lamp(p - Vector((0, 0.012, 0)), aim, (math.sin(a), 0, math.cos(a)), 0.12, 0.08, 0.08)
        bodies.append(b)
        lenses.append(l)
    stand.add('body', 'trim', _join(bodies))
    stand.add('body', 'lamp_white', _join(lenses))
    for paint, (x, y, z) in M.NAV_LAMPS.items():
        side = 1 if x > 0 else -1
        p = Vector((x, M.LEVEL + y, M.CORE + z))
        stand.add('body', 'trim', _box(p - Vector((side * 0.02, 0, 0)), (0, 0, 1), (0, 1, 0), 0.12, 0.05, 0.05))
        stand.add('body', paint, _box(p + Vector((side * 0.012, 0, 0)), (0, 0, 1), (0, 1, 0), 0.07, 0.03, 0.03))
    # the registry hatch with its two lit ports
    hx, hz = M.REGISTRY_HATCH
    r = math.hypot(hx, hz)
    at = _top_point(r, 0.0)
    normal = _top_normal(r, 0.0)
    stand.add('body', 'trim', _box(at, (1, 0, 0), normal, 0.36, 0.024, 0.22))
    stand.add('body', 'cowl', _box(at + normal * 0.006, (1, 0, 0), normal, 0.30, 0.02, 0.16))
    ports = [_box(at + normal * 0.016 + Vector((s * 0.075, 0, 0)), (1, 0, 0), normal, 0.06, 0.03, 0.06) for s in (1, -1)]
    stand.add('body', 'lamp_white', _join(ports))
    # the two deck recesses aft of abeam, each with two lamps
    slots, slot_lamps = [], []
    for x, y, z in M.DECK_RECESS:
        r, a = math.hypot(x, z), math.atan2(x, z)
        p = _top_point(r, a)
        n = _top_normal(r, a)
        tangent = Vector((math.cos(a), 0, -math.sin(a)))
        slots.append(_box(p - n * 0.004, tangent, n, 1.0, 0.02, 0.11))
        for s in (-0.36, 0.36):
            slot_lamps.append(_box(p + tangent * s + n * 0.008, tangent, n, 0.07, 0.016, 0.05))
    stand.add('body', 'cowl', _join(slots))
    stand.add('body', 'lamp_white', _join(slot_lamps))


def lower_dome(stand):
    glass = [(0.17, -0.946), (0.30, -0.918), (0.39, -0.873), (0.43, -0.831), (0.43, -0.80), (0.17, -0.80)]
    stand.add('body', 'glass', _at(kit.lathe(glass, segments=20, closed=True)))
    crown = [(0.0, -0.952), (0.18, -0.944), (0.0, -0.925)]                      # only the crown is lit
    stand.add('body', 'lamp_white', _at(kit.lathe(crown, segments=20)))
    stand.add('body', 'metal', _at(kit.lathe([(0.43, -0.852), (0.50, -0.848), (0.50, -0.83)], segments=20, closed=True)))  # the seat ring


def build(stand):
    disc(stand)
    skin(stand)
    windows(stand)
    registry(stand)
    bridge(stand)
    spine(stand)
    impulse(stand)
    lamps(stand)
    lower_dome(stand)
