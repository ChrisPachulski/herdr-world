# The Wasp's flying surfaces, all on node 'body': the cross beam swept forward from behind the cockpit
# to the engine nacelles on both sides (a flat-topped wing section, white 'hull' on top and grey
# 'plate' underneath, its root fillet flaring into the pod's flank under the strake and a fairing
# strip along the strake's outboard edge), the bracing strut under each side (streamlined, with a
# forked end fitting, bolt and fairing plate at each end), and the tail: the yellow fin on the boom
# with its dorsal fillet, the rudder hung on three hinge brackets behind a 1 cm gap with a trim tab,
# the T tailplane with its elevators, the bullet fairing on the junction and the red beacon on it.
# Rivet rows along the spars and the fin's ribs, static wicks on the trailing edges, a fuel cap on
# the starboard beam top.
#
# Frame: metres, +z the nose, +y up, the deck at y 0, +x port. Built port side and mirrored.
#
# For the page:
# - the fin's two flat sides: from z -3.81 to -4.80 (fin) and -4.81 to -5.17 (rudder), y 1.55 to
#   2.70, facing +x and -x at x = +-0.040 (root) to +-0.028 (top): WASP 01 and the black band go here;
#   only fastener heads (2 mm) and the spar, rib and root seams (5 mm wide, 1.2 mm proud) stand on them.
# - the beam's tops: flat and level on M.beam_top(x) within 1 cm, facing +y, x 0.80 to 3.06 each
#   side, crossed by hairline panel seams 1.5 mm proud and a tip joint ring 3 mm proud at x 2.995 to
#   3.035; the port one is the walk (M.WALK); the starboard one carries a flush fuel cap at
#   (-1.90, z on the front spar) standing 1.5 mm proud.
# - the beam's undersides, facing -y, x 1.28 to 2.62 (curved, the lettering lies within 3 cm).
# - the last 0.35 m of each beam tip is left plain for the page's yellow.
# - the tailplane's tips |x| 0.65 to 0.85 are plain for the page's paint.
# - the beacon's lens: centred on M.LAMPS['beacon'] (0, 2.80, -4.85).
import math

import bmesh
from mathutils import Matrix, Vector

import kit
import shipkit
import measures as M


# ---------------------------------------------------------------------------------------------
# Small helpers.

def piecewise(points, x):
    """Linear through (x, v) points ordered by x, held at the ends."""
    if x <= points[0][0]:
        return points[0][1]
    for (x0, v0), (x1, v1) in zip(points, points[1:]):
        if x <= x1:
            return v0 + (v1 - v0) * (x - x0) / (x1 - x0)
    return points[-1][1]


def rings_solid(rings):
    """A closed solid through rings of points (each the same count, a closed loop), capped at both ends."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(rings[0])
    for a, b in zip(vs, vs[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bm.faces.new(list(reversed(vs[0])))
    bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def naca(s):
    """A symmetric section's half thickness at chord share s, 1 at its thickest (s 0.3), sharp at 1."""
    s = min(1.0, max(0.0, s))
    yt = 5 * (0.2969 * math.sqrt(s) - 0.1260 * s - 0.3516 * s * s + 0.2843 * s ** 3 - 0.1036 * s ** 4)
    return max(0.0, yt / 0.5)


def framed(bm, at, across, up, out):
    """Puts a shape built in a local frame (x across, y up, z out) at a point with the given axes."""
    m = Matrix((Vector(across).normalized(), Vector(up).normalized(), Vector(out).normalized())).transposed()
    for v in bm.verts:
        v.co = Vector(at) + m @ v.co
    return bm


def rivets(spots, r=0.0045, h=0.006):
    """Fastener heads as one shape: spots are (point on the skin, outward normal); each a low
    three-sided head, its base sunk h/2 under the skin and its top h/2 proud (4 triangles)."""
    bm = bmesh.new()
    for at, normal in spots:
        x, y, n = shipkit.frame(normal)
        at = Vector(at)
        base = [bm.verts.new(at + (x * math.cos(a) + y * math.sin(a)) * r - n * h / 2) for a in (0.3, 2.394, 4.489)]
        top = bm.verts.new(at + n * h / 2)
        bm.faces.new((base[2], base[1], base[0]))
        for i in range(3):
            bm.faces.new((base[i], base[(i + 1) % 3], top))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def ribbon(points, normal, w=0.006, h=0.0015):
    """A hairline seam lying on a skin along points (each with its outward normal, or one normal
    for all): a closed strip w wide, h sunk and h proud, so it reads as a joint, not a slab."""
    rings = []
    for i, p in enumerate(points):
        p = Vector(p)
        n = Vector(normal[i] if isinstance(normal, list) else normal).normalized()
        q = Vector(points[min(i + 1, len(points) - 1)]) - Vector(points[max(i - 1, 0)])
        a = q.cross(n).normalized() * (w / 2)
        rings.append([p - a - n * h, p + a - n * h, p + a + n * h, p - a + n * h])
    return rings_solid(rings)


# ---------------------------------------------------------------------------------------------
# The beam.

# the planform of M.BEAM outboard of x 1.10; inboard of it both edges flare out in a concave root
# fillet, so the root grows out of the pod and the strake's front sits on the beam, not past it
LE = [(0.40, 0.46), (0.55, 0.42), (0.65, 0.36), (0.75, 0.295), (0.85, 0.24), (0.97, 0.20), (1.10, 0.18), (3.06, 0.32)]
TE = [(0.40, -1.34), (0.55, -1.28), (0.65, -1.21), (0.75, -1.14), (0.85, -1.07), (0.97, -1.01), (1.10, -0.975), (1.40, -0.92), (3.06, -0.30)]
STATIONS_X = [M.BEAM['inner'], 0.55, 0.65, 0.75, 0.85, 0.97, 1.10, 1.40, 1.80, 2.20, 2.60, 2.85, 3.06, M.BEAM['outer']]
PANEL_X = (1.12, 1.80, 2.45)                            # the access panels' chordwise joints, top and bottom
TIP_X = (2.995, 3.035)                                  # the tip's joint ring, just short of the nacelle's skin
SPAN_S = [1 - math.cos(math.pi / 2 * i / 10) for i in range(11)]   # chord shares, close at the nose
INNER_S = (0.82, 0.50, 0.16)                                       # the inside line the two skins meet on


def fillet(x):
    """Extra depth under the root as the beam's underside flares into the pod's flank."""
    return 0.11 * (1 - M.ease(0.56, 0.95, x))


def beam_section(x):
    """(upper(s), lower(s), z(s)) of the port beam at x: flat top, round nose, curved underside."""
    zl, zt = piecewise(LE, x), piecewise(TE, x)
    top = M.beam_top(x)
    t = M.beam_thick(x)
    tl = t + fillet(x)

    def z(s):
        return zl + (zt - zl) * s

    def upper(s):
        u = min(1.0, s / 0.14)
        return top - 0.42 * t * (1 - math.sqrt(u)) ** 2

    def lower(s):
        if s <= 0:
            return top - 0.42 * t
        nose = 0.42 * t
        depth = nose + (tl - nose) * naca(s) if s < 0.3 else tl * naca(s)
        return min(top - 0.004, top - depth)
    return upper, lower, z


def beam_rings(x):
    upper, lower, z = beam_section(x)
    mid = lambda s: (upper(s) + lower(s)) / 2
    gap = lambda s: min(0.003, 0.25 * (upper(s) - lower(s)))
    top = [Vector((x, upper(s), z(s))) for s in SPAN_S]
    top.append(Vector((x, lower(1.0), z(1.0))))
    top += [Vector((x, mid(s) - gap(s), z(s))) for s in INNER_S]
    under = [Vector((x, lower(s), z(s))) for s in SPAN_S[:-1]]
    under += [Vector((x, mid(s) + gap(s), z(s))) for s in INNER_S]
    return top, under


def beam_port():
    rings = [beam_rings(x) for x in STATIONS_X]
    return rings_solid([r[0] for r in rings]), rings_solid([r[1] for r in rings])


def strake_fairing():
    """A shallow ramp from the strake's outboard edge down onto the beam's top along its length, its
    reach easing to nothing at both ends so it lies on the beam as a rounded fairing, not a block."""
    s = M.STRAKE
    rings = []
    x0 = s['out']
    za, zb = s['z1'] - 0.01, s['z0'] + 0.01
    for k, f in ((0.0, 0.08), (0.04, 0.45), (0.12, 0.85), (0.25, 1.0), (0.75, 1.0), (0.88, 0.85), (0.96, 0.45), (1.0, 0.08)):
        z = za + (zb - za) * k
        reach = 0.03 + 0.10 * f
        xr = x0 + reach
        rings.append([Vector(p) for p in (
            (x0 - 0.03, s['y'] - 0.03, z), (xr, M.beam_top(xr) - 0.006, z),
            (xr, M.beam_top(xr) + 0.0006, z), (x0 + 0.3 * reach, s['y'] - 0.004 * f, z),
            (x0 - 0.005, s['y'] + 0.0012 * f, z), (x0 - 0.03, s['y'] + 0.0012 * f, z))])
    return rings_solid(rings)


def fairing_spots(side):
    """The fastener strip along the strake fairing's outer edge."""
    s = M.STRAKE
    out = []
    z = s['z1'] - 0.12
    while z > s['z0'] + 0.1:
        x = s['out'] + 0.105
        out.append(((side * x, M.beam_top(x) + 0.0006, z), (0, 1, 0)))
        z -= 0.26
    return out


def beam_spots(x0, x1, step, s_line, side):
    out = []
    x = x0
    while x <= x1 + 1e-6:
        upper, lower, z = beam_section(x)
        out.append(((side * x, upper(s_line), z(s_line)), (0, 1, 0)))
        x += step
    return out


# ---------------------------------------------------------------------------------------------
# The braces.

def pod_normal(z, y):
    e = 0.01
    dx = (M.flank(z, y + e) - M.flank(z, y - e)) / (2 * e)
    return Vector((1.0, -dx, 0.0)).normalized()


def beam_under(x, z):
    upper, lower, zf = beam_section(x)
    zl, zt = piecewise(LE, x), piecewise(TE, x)
    return lower((zl - z) / (zl - zt))


def strut_body(p0, p1, half=0.034, thick=0.016, ends=0.05):
    """A streamlined strut from p0 to p1: a teardrop section, its chord along the flight path,
    rounding down to a rod at each end."""
    d = (p1 - p0).normalized()
    c = Vector((0, 0, 1)) - d * d.z
    c.normalize()
    w = d.cross(c).normalized()
    length = (p1 - p0).length
    rings = []
    for t, k in ((0.0, 0.0), (ends * 0.5, 0.35), (ends, 0.85), (ends * 2, 1.0), (length - ends * 2, 1.0), (length - ends, 0.85), (length - ends * 0.5, 0.35), (length, 0.0)):
        p = p0 + d * t
        rh = 0.010
        hc = rh + (half - rh) * k
        ht = rh + (thick - rh) * k
        ring = []
        for a in range(10):
            ang = math.tau * a / 10
            sa, ca = math.sin(ang), math.cos(ang)
            along = hc * ca if ca > 0 else hc * ca * (1.0 + 0.9 * k)   # longer tail aft
            along -= hc * 0.25 * k
            ring.append(p + c * along + w * ht * sa)
        rings.append(ring)
    return rings_solid(rings), c, w


def fitting(pin, surface, normal, d, w):
    """A forked end fitting: a fairing plate on the skin, a foot, two lugs either side of the
    strut's tongue, the bolt through all three with its head and nut."""
    n = Vector(normal).normalized()
    w = Vector(w).normalized()
    t = n.cross(w).normalized()
    reach = (Vector(pin) - Vector(surface)).dot(n)
    parts = {'strut': [], 'metal': [], 'plate': []}
    plate = kit.box(0.075, 0.13, 0.010, bevel=0.003)
    parts['plate'].append(framed(plate, surface, w, t, n))
    for side in (-1, 1):
        lug = kit.box(0.007, 0.038, reach + 0.018, bevel=0.0)
        at = Vector(surface) + n * ((reach + 0.018) / 2 - 0.0) + w * side * 0.0115
        parts['strut'].append(framed(lug, at, w, t, n))
    tongue = kit.box(0.012, 0.026, 0.075, bevel=0.002)
    parts['strut'].append(framed(tongue, Vector(pin) + d * 0.030, w, d.cross(w), d))
    bolt = kit.cylinder(0.0085, 0.042, segments=6, bevel=0.0015)                  # the bolt with its head and nut, standing past both lugs
    shipkit.along(bolt, w)
    parts['metal'].append(kit.move(bolt, *pin))
    return parts


def brace_port():
    a, b = Vector(M.BRACE['from']), Vector(M.BRACE['to'])
    d = (b - a).normalized()
    # the top pin hangs where the line has dropped 4 cm clear of the beam's underside
    k = 0.0
    while k < 1.0:
        p = a + (b - a) * k
        if beam_under(p.x, p.z) - p.y > 0.04:
            break
        k += 0.01
    top_pin = a + (b - a) * k
    top_surface = Vector((top_pin.x, beam_under(top_pin.x, top_pin.z) + 0.002, top_pin.z))
    n_pod = pod_normal(b.z, b.y)
    low_pin = b + n_pod * 0.05
    body, c, w = strut_body(top_pin - d * 0.0, low_pin, ends=0.06)
    out = {'strut': [body], 'metal': [], 'plate': []}
    for pin, surface, normal, dd in ((top_pin, top_surface, Vector((0, -1, 0)), d), (low_pin, b - n_pod * 0.004, n_pod, -d)):
        wfit = dd.cross(normal).normalized()
        for key, shapes in fitting(pin, surface, normal, dd, wfit).items():
            out[key] += shapes
    return out


# ---------------------------------------------------------------------------------------------
# The tail.

FIN = M.FIN
HINGE_Z = FIN['rudder']
ROOT_Y = 1.48                   # the fin's root, sunk into the boom
TOP_Y = 2.71                    # into the tailplane


def fin_le(y):
    (z0, y0), (z1, y1) = FIN['outline'][0], FIN['outline'][3]
    return z0 + (y - y0) * (z1 - z0) / (y1 - y0)


def fin_te(y):
    (z0, y0), (z1, y1) = FIN['outline'][1], FIN['outline'][2]
    return z0 + (y - y0) * (z1 - z0) / (y1 - y0)


def fin_half(y):
    k = M.clamp((y - ROOT_Y) / (TOP_Y - ROOT_Y))
    return FIN['thick'] / 2 * (1 - 0.3 * k)


def fin_ring(y):
    """The fixed fin's section: round nose, flat sides, a squared aft face 5 mm ahead of the hinge."""
    h = fin_half(y)
    za = HINGE_Z + 0.005
    c = fin_le(y) - h
    ring = [Vector((h - 0.003, y, za)), Vector((h, y, za + 0.003))]
    for i in range(11):
        a = math.pi * i / 10
        ring.append(Vector((h * math.cos(a), y, c + h * math.sin(a))))
    ring += [Vector((-h, y, za + 0.003)), Vector((-h + 0.003, y, za))]
    return ring


def rudder_ring(y, cut=0.0):
    """The rudder's section: a round nose 5 mm behind the hinge, flat sides, tapering to its
    trailing edge; cut moves the trailing edge forward (the trim tab's notch)."""
    h = fin_half(y) * 0.93
    nose = HINGE_Z - 0.005
    c = nose - h
    zt = fin_te(y)
    ring = []
    for i in range(9):
        a = math.pi * i / 8
        ring.append(Vector((-h * math.cos(a), y, c + h * math.sin(a))))
    ring.reverse()
    if cut:
        tail = [Vector((-h, y, zt + cut + 0.003)), Vector((-h * 0.9, y, zt + cut)), Vector((h * 0.9, y, zt + cut)), Vector((h, y, zt + cut + 0.003))]
    else:
        tail = [Vector((-h, y, zt + 0.06)), Vector((-h * 0.3, y, zt)), Vector((h * 0.3, y, zt)), Vector((h, y, zt + 0.06))]
    # ring runs port side forward round the nose to starboard; then aft along starboard, across, back up port
    return ring[::-1][::-1] + [tail[0], tail[1], tail[2], tail[3]]


def rudder():
    tab0, tab1, cut = 1.62, 1.92, 0.075
    rows = [(1.585, 0), (1.605, 0), (1.606, cut), (tab1 + 0.006, cut), (tab1 + 0.007, 0), (2.10, 0), (2.68, 0)]
    body = rings_solid([rudder_ring(y, c) for y, c in rows])
    tab_rings = []
    for y in (tab0 - 0.009, tab1 - 0.0):
        h = fin_half(y) * 0.93 * 0.75
        zt = fin_te(y)
        z0 = zt + cut - 0.006
        ring = [Vector((h, y, z0 - 0.004)), Vector((h * 0.6, y, z0)), Vector((-h * 0.6, y, z0)), Vector((-h, y, z0 - 0.004)), Vector((-h * 0.35, y, zt + 0.003)), Vector((h * 0.35, y, zt + 0.003))]
        tab_rings.append(ring)
    tab = rings_solid(tab_rings)
    return body, tab


def hinge_brackets():
    out = []
    for y in (1.70, 2.12, 2.55):
        h = fin_half(y)
        out.append(kit.box(h * 0.9, 0.032, 0.05, at=(0, y, HINGE_Z + 0.012), bevel=0.003))
    pins = [kit.cylinder(0.0055, 0.046, at=(0, y, HINGE_Z), segments=8, bevel=0.0) for y in (1.70, 2.12, 2.55)]
    return out, pins


def dorsal():
    """The dorsal fillet: a concave fairing that grows out of the boom's top a metre ahead of the fin
    and rises into its leading edge, its foot wrapped round the boom and sunk 2 cm into it."""
    rings = []
    z_start, z_meet = -3.76, -3.98                                    # aft of the boom's bands (z -3.75)
    for k in (0.0, 0.3, 0.6, 0.85, 1.0):
        z = z_start + (z_meet - z_start) * k
        cy, r = M.boom(z)
        h = 0.002 + 0.16 * k ** 2.0                                  # crest over the boom's top
        w = 0.008 + 0.026 * k                                        # crest's half width, the fin's at the meet
        wb = min(r * 0.62, w + 0.004 + 0.075 * k)                    # foot's half width on the boom
        ys = cy + math.sqrt(max(0.0, r * r - wb * wb)) - 0.004       # where the foot meets the skin
        b = cy + r
        crest = b + h
        half = [(wb, ys - 0.025), (wb, ys)]
        for t in (0.22, 0.45, 0.7):
            half.append((w + (wb - w) * (1 - t) ** 2.2, ys + (crest - w - ys) * t))
        half += [(w, crest - w), (w * 0.72, crest - 0.3 * w), (0.0, crest)]
        rings.append([Vector((x, y, z)) for x, y in half] + [Vector((-x, y, z)) for x, y in reversed(half[:-1])])
    return rings_solid(rings)


PLANE = FIN['plane']


def plane_chord(x):
    k = M.clamp(abs(x) / PLANE['half'])
    zl = M.lerp(PLANE['root'][0], PLANE['tip'][0], k)
    zt = M.lerp(PLANE['root'][1], PLANE['tip'][1], k)
    return zl, zt


def plane_rings(x, part):
    """The tailplane at x: a thin symmetric section; part 'fixed' runs nose to 4 mm ahead of the
    elevator's hinge (30 percent chord), 'elevator' from 4 mm behind it to the trailing edge."""
    zl, zt = plane_chord(x)
    ch = zl - zt
    tip = M.clamp((abs(x) - 0.78) / (PLANE['half'] - 0.78))
    shrink = math.sqrt(max(0.0, 1 - tip * tip)) * 0.92 + 0.08
    half = PLANE['thick'] / 2 * shrink
    zl -= ch * 0.06 * tip * tip
    ch2 = zl - zt
    y0 = PLANE['y']
    sh = 0.70 - 0.004 / ch2
    se = 0.70 + 0.004 / ch2
    if part == 'fixed':
        ss = [sh * (1 - math.cos(math.pi / 2 * i / 7)) for i in range(8)]
        up = [Vector((x, y0 + half * naca(s), zl - ch2 * s)) for s in ss]
        down = [Vector((x, y0 - half * naca(s), zl - ch2 * s)) for s in reversed(ss[1:])]
        return up + down
    he = half * naca(se) * 0.92
    c = zl - ch2 * se - he
    ring = []
    for i in range(7):
        a = math.pi * i / 6
        ring.append(Vector((x, y0 + he * math.cos(a), c + he * math.sin(a))))
    for s in (0.82, 0.93):
        ring.append(Vector((x, y0 - half * naca(s) * 0.95, zl - ch2 * s)))
    ring.append(Vector((x, y0 - 0.0015, zt)))
    ring.append(Vector((x, y0 + 0.0015, zt)))
    for s in (0.93, 0.82):
        ring.append(Vector((x, y0 + half * naca(s) * 0.95, zl - ch2 * s)))
    return ring


def tailplane():
    xs = [-0.85, -0.835, -0.81, -0.78, -0.55, -0.28, 0.0, 0.28, 0.55, 0.78, 0.81, 0.835, 0.85]
    fixed = rings_solid([plane_rings(x, 'fixed') for x in xs])
    elevators = []
    for side in (-1, 1):
        ex = [side * x for x in (0.045, 0.28, 0.55, 0.78, 0.80)]
        if side < 0:
            ex.reverse()
        elevators.append(rings_solid([plane_rings(x, 'elevator') for x in ex]))
    return fixed, elevators


BULLET = {'y': 2.735, 'r': 0.052, 'z': -4.80, 'length': 0.70}


def bullet_r(u):
    """The bullet fairing's radius at u (0 its tail, 1 its nose): a blunt ogive nose, a long taper aft."""
    if u > 0.62:
        k = (u - 0.62) / 0.38
        return BULLET['r'] * math.sqrt(max(0.0, 1 - k ** 2.2))
    k = (0.62 - u) / 0.62
    return BULLET['r'] * (1 - k ** 1.8 * 0.82)


def bullet():
    """The streamlined fairing over the fin and tailplane's junction, nose forward."""
    length = BULLET['length']
    prof = [(BULLET['r'] * 0.18, -length / 2)]
    for u in (0.08, 0.2, 0.35, 0.5, 0.62, 0.74, 0.84, 0.92, 0.97):
        prof.append((bullet_r(u), -length / 2 + length * u))
    prof.append((0.0, length / 2))
    prof.insert(0, (0.0, -length / 2 - 0.004))
    bm = kit.lathe(prof, 10)
    kit.turn(bm, 'x', 90)
    return kit.move(bm, 0.0, BULLET['y'], BULLET['z'])


def bullet_top(z):
    u = (z - BULLET['z']) / BULLET['length'] + 0.5
    return BULLET['y'] + bullet_r(u)


def beacon():
    bx, by, bz = M.LAMPS['beacon']
    foot = bullet_top(bz)
    base = kit.cylinder(0.034, 0.014, at=(bx, foot + 0.002, bz), segments=12, bevel=0.003)
    lens = shipkit.blister(0.024, 0.036, segments=12, rings=3)
    shipkit.place(lens, (bx, foot + 0.008, bz), (0, 1, 0), (0, 0, 1))
    return base, lens


def fin_spots():
    out = []
    for side in (1, -1):
        y = 1.64
        while y < 2.66:                                             # beside the front spar's seam
            out.append(((side * fin_half(y), y, fin_le(y) - 0.122), (side, 0, 0)))
            y += 0.08
        z = fin_le(1.62) - 0.12
        while z > HINGE_Z + 0.06:                                   # the root joint's row over the boom
            out.append(((side * fin_half(1.622), 1.622, z), (side, 0, 0)))
            z -= 0.08
        for y in (1.94, 2.34):
            z = fin_le(y) - 0.15
            while z > HINGE_Z + 0.04:
                out.append(((side * fin_half(y), y, z), (side, 0, 0)))
                z -= 0.08
        for y in (1.66, 1.95, 2.24, 2.53):
            out.append(((side * fin_half(y) * 0.93, y, HINGE_Z - 0.05), (side, 0, 0)))
    return out


def wick(at, back=0.10):
    p0 = Vector(at) + Vector((0, 0, 0.01))
    return shipkit.beam(p0, p0 + Vector((0, 0, -back)), 0.0028, segments=6)


# ---------------------------------------------------------------------------------------------
# Joints laid on the skins: hairline seams, the tip's joint ring.

def beam_seams():
    """The port beam's panel joints: chordwise on top and underneath at PANEL_X, and the two
    spar lines along the top. Gives (top seams, under seams)."""
    top, under = [], []
    for x in PANEL_X:
        upper, lower, z = beam_section(x)
        top.append(ribbon([(x, upper(s), z(s)) for s in (0.15, 0.97)], (0, 1, 0)))
        ss = (0.05, 0.3, 0.65, 0.93)
        pts, ns = [], []
        for s in ss:
            e = 0.01
            dy, dz = lower(s + e) - lower(s - e), z(s + e) - z(s - e)
            n = Vector((0, -dz, dy)).normalized()
            if n.y > 0:
                n = -n
            pts.append((x, lower(s), z(s)))
            ns.append(n)
        under.append(ribbon(pts, ns))
    for s_line in (0.22, 0.66):
        xs = (1.00, 1.10, 1.40, 2.97)                       # z is straight between the planform's corners
        pts = []
        for x in xs:
            upper, lower, z = beam_section(x)
            pts.append((x, upper(s_line), z(s_line)))
        top.append(ribbon(pts, (0, 1, 0)))
    return top, under


def section_outline(x, grow=0.0):
    """The port beam's section at x as a closed loop in the plane x, pushed out by grow."""
    upper, lower, z = beam_section(x)
    loop = [Vector((upper(s), z(s))) for s in SPAN_S] + [Vector((lower(s), z(s))) for s in reversed(SPAN_S[1:-1])]
    mid = sum(loop, Vector((0, 0))) / len(loop)
    out = []
    for i, p in enumerate(loop):
        t = loop[(i + 1) % len(loop)] - loop[i - 1]
        n = Vector((-t.y, t.x)).normalized()
        if n.dot(p - mid) < 0:
            n = -n
        q = p + n * grow
        out.append(Vector((x, q.x, q.y)))
    return out


def tip_ring():
    """The joint ring where the beam's skin meets the nacelle's root: a band 4 cm wide standing
    3 mm proud all round the section, and its fastener row on top."""
    ring = rings_solid([section_outline(x, 0.003) for x in TIP_X])
    upper, lower, z = beam_section(TIP_X[0])
    spots = [((TIP_X[0] - 0.012, upper(s), z(s)), (0, 1, 0)) for s in (0.18, 0.3, 0.42, 0.54, 0.66, 0.78, 0.9)]
    return ring, spots


def fin_seams():
    """The fixed fin's joints on both flat sides: the front spar along the leading edge, the rear
    spar ahead of the hinge, two ribs and the root joint over the boom."""
    out = []
    zr = HINGE_Z + 0.035
    lines = [((1.60, fin_le(1.60) - 0.10), (2.67, fin_le(2.67) - 0.10)),
             ((1.60, zr), (2.67, zr)),
             ((1.60, fin_le(1.60) - 0.06), (1.60, HINGE_Z + 0.012))]
    for y in (1.92, 2.32):
        lines.append(((y, fin_le(y) - 0.10), (y, zr)))
    for side in (1, -1):
        for (y0, z0), (y1, z1) in lines:
            out.append(ribbon([(side * fin_half(y0), y0, z0), (side * fin_half(y1), y1, z1)], (side, 0, 0), w=0.005, h=0.0012))
    return out


# ---------------------------------------------------------------------------------------------

def build(stand):
    for side in (1, -1):
        top, under = beam_port()
        fair = strake_fairing()
        braces = brace_port()
        spots = beam_spots(1.00, 2.95, 0.24, 0.24, 1) + beam_spots(1.00, 2.95, 0.24, 0.64, 1)
        spots += fairing_spots(1)
        seams_top, seams_under = beam_seams()
        ring, ring_spots = tip_ring()
        spots += ring_spots
        rv = rivets(spots, r=0.004, h=0.004)
        x = 2.95
        upper, lower, z = beam_section(x)
        w1 = wick((x, lower(1.0) + 0.002, z(1.0)))
        shapes = [('hull', top), ('plate', under), ('hull', fair), ('metal', rv), ('black', w1), ('strut', ring)]
        shapes += [('plate', s) for s in seams_top] + [('seam', s) for s in seams_under]
        for paint, bms in braces.items():
            shapes += [(paint, b) for b in bms]
        if side < 0:
            cap = kit.cylinder(0.045, 0.006, at=(1.90, 0, 0), segments=12, bevel=0.0015)
            upper, lower, z = beam_section(1.90)
            kit.move(cap, 0, upper(0.40) - 0.0015, z(0.40))
            tab = kit.box(0.05, 0.004, 0.012, at=(1.90, upper(0.40) + 0.0025, z(0.40)), bevel=0.001)
            shapes += [('metal', cap), ('strut', tab)]
        for paint, bm in shapes:
            if side < 0:
                kit.mirror(bm, 'x')
            stand.add('body', paint, bm)

    stand.add('body', 'accent', rings_solid([fin_ring(y) for y in (ROOT_Y, 2.10, TOP_Y)]))
    stand.add('body', 'accent', dorsal())
    body, tab = rudder()
    stand.add('body', 'accent', body)
    stand.add('body', 'accent', tab)
    brackets, pins = hinge_brackets()
    for b in brackets:
        stand.add('body', 'strut', b)
    for p in pins:
        stand.add('body', 'metal', p)
    stand.add('body', 'metal', rivets(fin_spots(), r=0.0045, h=0.004))
    for s in fin_seams():
        stand.add('body', 'strut', s)
    fixed, elevators = tailplane()
    stand.add('body', 'hull', fixed)
    for e in elevators:
        stand.add('body', 'hull', e)
    stand.add('body', 'hull', bullet())
    base, lens = beacon()
    stand.add('body', 'strut', base)
    stand.add('body', 'lens', lens)
    for side in (1, -1):
        zl, zt = plane_chord(0.74)
        stand.add('body', 'black', wick((side * 0.74, PLANE['y'], zt), back=0.08))
