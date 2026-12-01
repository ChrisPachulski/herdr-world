"""The secondary hull of the USS Enterprise NCC-1701 (Star Trek, 2009): the hull, the swept neck up to
the saucer, the deflector dish on its front, the stern fairing round the shuttlebay's mouth with the
stern registry, the open bay (lip, lamps, clamshell leaves, hangar, two parked shuttles), the shut
clamshell, and one shuttle.

Frame: the ship's (metres, +z the bow, +y up, deck y 0, +x the ship's own left). Every coordinate
here is the ship's, whatever node it goes to; the nodes' pivots are measures.py's.

For the page:
- 'NCC-1701' is modelled ink on the stern fairing under the bay, middle M.STERN_REGISTRY lowered
  1.8 cm (the mouth's foot is at y 3.801), about 1.15 m wide, 0.12 high, facing -z, lifted 6 mm
  along the skin's normal.
- bay_open and bay_closed share the pivot (0, M.BAY_FLOOR, M.BAY_SILL); the page shows one.
- shuttle is built about M.SHUTTLE['rest'], bow +z, 0.47 long, 0.29 wide, 0.14 high.
- M.NECK_LAMPS: three lamp lenses at those points, facing down and aft.
- The deflector's lit ribs are 'lamp_deflector' about M.DEFLECTOR, radius 0.50 to 0.93, 6 to 12 cm
  wide, over a dish floor in 'accent' from r 0.50 to 0.965; the hub inside r 0.5 is 'cowl'.
- The bay's lip carries a lit strip ('lamp_window') round the inside of its arch, shoulder to
  shoulder, and lamp clusters ('lamp_white', 9.5 cm lenses): four at the crown, two each side.
- Two framed hatches each flank at u 1.78 rad, z -1.45 and 0.05 ('trim' frame, 'plate2' door).
"""
import math

import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

import kit
import shipkit
import measures as M

TAU = math.tau
SEG = 48                                                  # the hull's own segments (fuselage default)
CX, CY = 0.0, 4.40                                        # the stern's polar centre, for matching outlines
SILL, FLOOR = M.BAY_SILL, M.BAY_FLOOR


###############
# Small builders
###############

def _fix(bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def ringloft(rings, closed=False, cap=True):
    """A skin through rings of points (lists of equal length; a single point is a pole). closed joins
    the last ring to the first (a solid section swept round); otherwise cap closes the open ends."""
    bm = bmesh.new()
    n = max(len(r) for r in rings if isinstance(r, list))
    vs = []
    for r in rings:
        if isinstance(r, list):
            vs.append([bm.verts.new(Vector(p)) for p in r])
        else:
            v = bm.verts.new(Vector(r))
            vs.append([v] * n)
    pairs = list(zip(vs, vs[1:])) + ([(vs[-1], vs[0])] if closed else [])
    for low, high in pairs:
        for j in range(n):
            k = (j + 1) % n
            quad = []
            for v in (low[j], low[k], high[k], high[j]):
                if v not in quad:
                    quad.append(v)
            if len(quad) >= 3:
                bm.faces.new(quad)
    if not closed and cap:
        for ring in (vs[0], vs[-1]):
            if len(set(ring)) == n:
                bm.faces.new(ring)
    return _fix(bm)


def revolve(profile, segments, centre, phase=0.0, closed=True):
    """profile [(r, dz)] turned round the z axis through centre; r 0 is a pole."""
    c = Vector(centre)
    rings = []
    for r, dz in profile:
        if r < 1e-6:
            rings.append(tuple(c + Vector((0, 0, dz))))
        else:
            rings.append([tuple(c + Vector((r * math.cos(phase + TAU * j / segments), r * math.sin(phase + TAU * j / segments), dz)))
                          for j in range(segments)])
    return ringloft(rings, closed=closed)


def obox(centre, ax, ay, az):
    """A closed box about centre with half extents along the three vectors."""
    c, ax, ay, az = Vector(centre), Vector(ax), Vector(ay), Vector(az)
    bm = bmesh.new()
    v = {}
    for i in (-1, 1):
        for j in (-1, 1):
            for k in (-1, 1):
                v[i, j, k] = bm.verts.new(c + ax * i + ay * j + az * k)
    for f in [[(-1, -1, -1), (-1, 1, -1), (1, 1, -1), (1, -1, -1)], [(-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)],
              [(-1, -1, -1), (1, -1, -1), (1, -1, 1), (-1, -1, 1)], [(-1, 1, -1), (-1, 1, 1), (1, 1, 1), (1, 1, -1)],
              [(-1, -1, -1), (-1, -1, 1), (-1, 1, 1), (-1, 1, -1)], [(1, -1, -1), (1, 1, -1), (1, 1, 1), (1, -1, 1)]]:
        bm.faces.new([v[k] for k in f])
    return _fix(bm)


def frustum(p0, p1, across, up, w0, w1, h):
    """A closed box from p0 to p1, w0 wide at p0 and w1 at p1 (along across), h high along up."""
    p0, p1, a, u = Vector(p0), Vector(p1), Vector(across).normalized(), Vector(up).normalized()
    bm = bmesh.new()
    corners = [[bm.verts.new(p + a * s * w / 2 + u * t * h / 2) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
               for p, w in ((p0, w0), (p1, w1))]
    lo, hi = corners
    for j in range(4):
        k = (j + 1) % 4
        bm.faces.new((lo[j], lo[k], hi[k], hi[j]))
    bm.faces.new(lo)
    bm.faces.new(list(reversed(hi)))
    return _fix(bm)


def stud(at, normal, along, w, l, proud=0.01, sink=0.012):
    """A small box standing proud of a skin: w across, l along, proud above it and sink below."""
    n = Vector(normal).normalized()
    a = (Vector(along) - n * Vector(along).dot(n)).normalized()
    x = a.cross(n).normalized()
    centre = Vector(at) + n * (proud - sink) / 2
    return obox(centre, x * w / 2, n * (proud + sink) / 2, a * l / 2)


def join(*parts):
    return kit.join(*[p for p in parts if p is not None])


def transform(bm, mat):
    bm.transform(mat)
    return bm


###############
# The stern's outlines
###############

def arch(spec, a, k=0.22, z=True):
    """A point of the bay's arch (measures' formula) at angle a; 0 is the widest point on +x."""
    half, high, floor = spec['half'], spec['high'], spec['floor']
    c, s = math.cos(a), math.sin(a)
    x = half * math.copysign(abs(c) ** 0.84, c)
    y = floor + high * (k + (1 - k) * s) if s >= 0 else floor + high * (k + k * s)
    return Vector((x, y, spec.get('z', 0.0) + 0.086 * (x / half) ** 2 if z else 0.0))


def _polar(p):
    return math.atan2(p.y - CY, p.x - CX)


def arch_by_angle(spec):
    """For an outline matched by polar angle: theta -> the arch's point at that angle about (CX, CY)."""
    table = sorted((_polar(arch(spec, a)), a) for a in [TAU * i / 2000 for i in range(2000)])
    ths = [t for t, _ in table]

    def at(theta):
        import bisect
        i = bisect.bisect_left(ths, theta) % len(ths)
        t0, a0 = table[i - 1]
        t1, a1 = table[i]
        if t1 < t0:
            t1 += TAU
        if theta < t0:
            theta += TAU
        if a1 < a0 - math.pi:
            a1 += TAU
        f = 0 if abs(t1 - t0) < 1e-9 else (theta - t0) / (t1 - t0)
        return arch(spec, a0 + (a1 - a0) * f)
    return at


STATIONS = sorted(M.SECONDARY, key=lambda s: s['z'])
US, ZS = shipkit.fuselage_lines(STATIONS)
STERN_RING = [shipkit.section_point(shipkit.station_at(STATIONS, ZS[0]), u) for u in US]
MOUTH_AT = arch_by_angle(M.BAY_MOUTH)
MOUTH_RING = [MOUTH_AT(_polar(p)) for p in STERN_RING]


def outward(p, d):
    """p moved d out from the stern's polar centre, in its own plane."""
    r = Vector((p.x - CX, p.y - CY, 0)).normalized()
    return p + r * d


###############
# body
###############

def hull():
    bm = shipkit.fuselage(M.SECONDARY)
    zmin = min(v.co.z for v in bm.verts)
    aft = [f for f in bm.faces if len(f.verts) > 8 and all(abs(v.co.z - zmin) < 1e-6 for v in f.verts)]
    bmesh.ops.delete(bm, geom=aft, context='FACES_ONLY')
    return bm


def fairing():
    """The stern from the hull's last ring round to the bay's mouth: a rolled shoulder, deepest under
    the bay (the ledge that carries the registry), 3 cm thick, a closed solid."""
    z0 = ZS[0]
    rings = []
    for t in (0.0, 0.3, 0.62, 1.0):
        ring = []
        for u, o, m in zip(US, STERN_RING, MOUTH_RING):
            bulge = 0.07 * max(0.0, -math.cos(u)) ** 2.5
            xy = o.lerp(m, t)
            z = z0 + (m.z - z0) * math.sin(t * math.pi / 2) - bulge * math.sin(math.pi * t) ** 0.7
            ring.append((xy.x, xy.y, z))
        rings.append(ring)
    inner_mouth = [(m.x, m.y, m.z + 0.03) for m in MOUTH_RING]
    inner_stern = [tuple(outward(o, -0.03) + Vector((0, 0, 0.03))) for o in STERN_RING]
    return ringloft(rings + [inner_mouth, inner_stern], closed=True)


def neck_sections():
    """measures' NECK with a section between each pair (Catmull-Rom on every field)."""
    s = M.NECK
    keys = ['y', 'rx', 'rz', 'cz', 'n']
    out = []
    for i in range(len(s) - 1):
        p0, p1, p2, p3 = s[max(i - 1, 0)], s[i], s[i + 1], s[min(i + 2, len(s) - 1)]
        for t in (0.0, 0.5):
            d = {}
            for k in keys:
                a, b, c, e = p0[k], p1[k], p2[k], p3[k]
                d[k] = 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (-a + 3 * b - 3 * c + e) * t ** 3)
            out.append(d)
    out.append(dict(s[-1]))
    return out


NECK = neck_sections()


def neck_at(y):
    for a, b in zip(NECK, NECK[1:]):
        if a['y'] <= y <= b['y']:
            f = (y - a['y']) / (b['y'] - a['y'])
            return {k: a[k] + (b[k] - a[k]) * f for k in ('y', 'rx', 'rz', 'cz', 'n')}
    return dict(NECK[-1])


def neck_point(y, side, f):
    """A point on the neck's flank at height y, chord fraction f (+1 the leading edge), and its normal."""
    s = neck_at(y)
    n = s['n']
    x = s['rx'] * max(0.0, 1 - abs(f) ** n) ** (1 / n)
    nx = n * x ** (n - 1) / s['rx'] ** n
    nz = math.copysign(n * abs(f) ** (n - 1) / s['rz'], f)
    return Vector((side * x, y, s['cz'] + f * s['rz'])), Vector((side * nx, 0, nz)).normalized()


def deflector():
    c = M.DEFLECTOR
    tip = M.DEFLECTOR_SPIKE
    housing = revolve([(1.215, -0.30), (1.215, 0.0), (1.175, 0.06), (1.03, 0.066), (0.97, 0.032), (0.955, -0.30)], 48, c)
    dish_profile = [(0.96, -0.01), (0.75, -0.09), (0.5, -0.155), (0.24, -0.20)]
    glow = revolve([(0.965, -0.012), (0.75, -0.092), (0.5, -0.157), (0.5, -0.30), (0.965, -0.30)], 40, c)  # the ring's floor between the ribs
    dish = revolve([(0.51, -0.153), (0.24, -0.20), (0.24, -0.32), (0.51, -0.32)], 24, c)                 # the dark inner dish round the hub

    def dish_z(r):
        pts = sorted(dish_profile)
        for (r0, z0), (r1, z1) in zip(pts, pts[1:]):
            if r0 <= r <= r1:
                return z0 + (z1 - z0) * (r - r0) / (r1 - r0)
        return pts[-1][1]
    ribs = []
    centre = Vector(c)
    for j in range(M.DEFLECTOR_RIBS):
        a = TAU * (j + 0.5) / M.DEFLECTOR_RIBS
        radial, across = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
        p0 = centre + radial * 0.50 + Vector((0, 0, dish_z(0.50)))
        p1 = centre + radial * 0.93 + Vector((0, 0, dish_z(0.93)))
        along = (p1 - p0)
        up = along.cross(across).normalized()
        if up.z < 0:
            up = -up
        ribs.append(frustum(p0 + up * 0.004, p1 + up * 0.004, across, up, 0.062, 0.118, 0.026))  # wide and nearly touching
    hub = revolve([(0.0, -0.105), (0.13, -0.125), (0.27, -0.19), (0.27, -0.27), (0.0, -0.27)], 16, c)
    spike = revolve([(0.0, -0.13), (0.055, -0.11), (0.032, 0.12), (0.009, tip - 0.01), (0.0, tip)], 12, c)
    vanes = []
    for j in range(6):
        a = TAU * j / 6
        radial, across = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
        p0 = centre + radial * 0.03 + Vector((0, 0, 0.06))
        p1 = centre + radial * 0.42 + Vector((0, 0, -0.15))
        along = p1 - p0
        side = along.cross(across).normalized()
        vanes.append(obox((p0 + p1) / 2, across * 0.007, side * 0.009, along / 2))  # thin spokes, not blades
    return {'trim': housing, 'cowl': join(dish, hub), 'accent': glow, 'lamp_deflector': join(*ribs), 'metal': join(spike, *vanes)}


def hull_windows():
    out = []
    for side in (1, -1):
        for u, z0, z1 in ((1.10, -2.95, 0.55), (1.27, -2.85, 0.45), (1.44, -2.15, 0.25)):
            z = z0
            while z <= z1 + 1e-6:
                if all(abs(z - s[0]) > 0.45 for s in M.SADDLES):
                    sec = shipkit.station_at(STATIONS, z)
                    p = shipkit.section_point(sec, side * u)
                    q = shipkit.section_point(sec, side * u, 0.1)
                    out.append(stud(p, q - p, (0, 0, 1), 0.045, 0.09))
                z += 0.30
    return join(*out)


def hatches():
    """Two framed hatches each flank, low on the side clear of the saddles and the pylons."""
    frames, doors = [], []
    for side in (1, -1):
        for z in (-1.45, 0.05):
            sec = shipkit.station_at(STATIONS, z)
            p = shipkit.section_point(sec, side * 1.78)
            q = shipkit.section_point(sec, side * 1.78, 0.1)
            frames.append(stud(p, q - p, (0, 0, 1), 0.30, 0.44, proud=0.006, sink=0.02))
            doors.append(stud(p, q - p, (0, 0, 1), 0.24, 0.38, proud=0.010, sink=0.004))
    return join(*frames), join(*doors)


def neck_windows():
    out = []
    for side in (1, -1):
        y = 6.06
        while y <= 7.45:
            p, n = neck_point(y, side, 0.42)
            out.append(stud(p, n, (0, 1, 0), 0.05, 0.028))
            y += 0.17
    return join(*out)


def neck_lamps():
    housings, lenses = [], []
    face = Vector((0, -0.55, -0.83)).normalized()
    for x, y, z in M.NECK_LAMPS:
        p = Vector((x, y, z))
        housings.append(stud(p - face * 0.02, face, (1, 0, 0), 0.15, 0.12, proud=0.035, sink=0.04))
        lenses.append(stud(p + face * 0.012, face, (1, 0, 0), 0.115, 0.09, proud=0.006, sink=0.006))
    return join(*housings), join(*lenses)


def registry(bodies):
    tree = BVHTree.FromBMesh(bodies)
    rx, ry, rz = M.STERN_REGISTRY
    ry -= 0.018                                                            # the mouth's foot is at 3.801: keep the letters' tops under it

    def facing(p):
        n = tree.find_nearest(Vector(p))[1]
        return tuple(n if n.z < 0 else -n)                                 # outward: aft and down, on the ledge or the belly's turn

    def to_point(x, y):
        hit = tree.ray_cast(Vector((-x, ry + y, rz - 0.4)), Vector((0, 0, 1)), 0.6)  # short: a long ray ran under the stern onto the belly far forward
        if hit[0] is None:
            hit = tree.find_nearest(Vector((-x, ry + y, rz)))
        n = hit[1] if hit[1].z < 0 else -hit[1]                            # the skin's outward normal there
        return tuple(hit[0] + n * 0.006)                                   # lifted along the normal: under the bay the skin turns toward the belly
    return M.ink('NCC-1701', 0.12, to_point, track=0.02, weight=0.25, step=0.045, facing=facing)


###############
# bay_open
###############

THROAT_AT = arch_by_angle(M.BAY_THROAT)


def lip_section(theta):
    m, t = MOUTH_AT(theta), THROAT_AT(theta)
    mid = m.lerp(t, 0.45)
    return [outward(m, 0.018) + Vector((0, 0, 0.035)), outward(m, 0.006) + Vector((0, 0, -0.02)),
            mid + Vector((0, 0, -0.04)), t + Vector((0, 0, -0.012)), t + Vector((0, 0, 0.10)),
            outward(t, 0.03) + Vector((0, 0, 0.10))]


def lip(n=32):
    thetas = [_polar(arch(M.BAY_MOUTH, TAU * j / n)) for j in range(n)]
    secs = [lip_section(th) for th in thetas]
    rings = [[tuple(s[i]) for s in secs] for i in range(6)]
    return ringloft(rings, closed=True), thetas


def crown(theta):
    return lip_section(theta)[2]


def lip_lamps():
    housings, lenses = [], []
    spots = []
    for side in (1, -1):
        for y in (FLOOR + 0.40, FLOOR + 0.50):
            m = arch(M.BAY_MOUTH, 0.0)
            th = _polar(Vector((side * 0.95, y, 0)))
            spots.append(crown(th))
    for x in (-0.21, -0.07, 0.07, 0.21):
        spots.append(crown(_polar(Vector((x, FLOOR + 1.6, 0)))))
    for p in spots:
        housings.append(stud(p, (0, 0, -1), (0, 1, 0), 0.12, 0.12, proud=0.03, sink=0.02))
        lenses.append(stud(p + Vector((0, 0, -0.03)), (0, 0, -1), (0, 1, 0), 0.095, 0.095, proud=0.006, sink=0.006))
    return join(*housings), join(*lenses)


def lip_strip(n=16):
    """A lit strip round the inside of the lip's arch, from shoulder to shoulder."""
    rings = []
    for i in range(n + 1):
        a = 0.06 * math.pi + 0.88 * math.pi * i / n
        t = arch(M.BAY_THROAT, a)
        rings.append([tuple(outward(t, d) + Vector((0, 0, dz))) for d, dz in ((-0.004, 0.02), (0.012, 0.02), (0.012, 0.055), (-0.004, 0.055))])
    return ringloft(rings)


def wall_ring(half, high, z, floor, n=24, grow=0.0):
    spec = {'half': half + grow, 'high': high + 2 * grow, 'floor': floor - grow, 'z': 0.0}  # grown all round, the crown too
    out = []
    for j in range(n):
        p = arch(spec, TAU * j / n, z=False)
        out.append((p.x, p.y, z + 0.086 * 0 * p.x))
    return out


def enclose(p, q, d, z):
    """A point d outside both p and q (arch points at the same angle), in the plane z: the bulkhead's
    outer rim. The opening is higher than the walls at the crown and lower at the sill, wider nowhere."""
    x = math.copysign(max(abs(p[0]), abs(q[0])) + d, p[0] if abs(p[0]) > 1e-9 else q[0])
    up = p[1] + q[1] > 2 * (FLOOR + 0.3)
    y = max(p[1], q[1]) + d if up else min(p[1], q[1]) - d
    return (x, y, z)


def clamp_inside(tree, ring, margin):
    """Every point of ring pulled in toward the bay's middle line until it lies margin inside the skin."""
    out = []
    for p in (ring if isinstance(ring, list) else [ring]):
        p = Vector(p)
        o = Vector((0.0, FLOOR + 0.55, p.z))
        d = p - o
        if d.length < 1e-6:
            out.append(tuple(p))
            continue
        hit = tree.ray_cast(o, d.normalized(), d.length + margin + 0.5)
        if hit[0] is not None and hit[3] < d.length + margin:
            p = o + d.normalized() * (hit[3] - margin)
        out.append(tuple(p))
    return out if isinstance(ring, list) else out[0]


def liner(tree):
    """The hangar: walls with thickness from the bulkhead behind the lip to the back wall, kept wholly
    inside the hull's skin (the outer shell pulled in where the hull tapers to the stern)."""
    f = FLOOR - 0.06
    th = M.BAY_THROAT
    a = wall_ring(th['half'] + 0.02, th['high'] + 0.02, SILL + 0.035, f - 0.01)  # the opening's edge on the bulkhead's face
    b = wall_ring(0.97, 1.23, SILL + 0.075, f)                                     # the wall starts 4 cm deeper, so the section never folds
    c = wall_ring(0.97, 1.23, SILL + 0.47, f)
    d = wall_ring(0.81, 1.08, M.BAY_BACK, f)
    pole_in = (0.0, f + 0.55, M.BAY_BACK)
    pole_out = (0.0, f + 0.55, M.BAY_BACK + 0.05)
    d2 = wall_ring(0.81, 1.08, M.BAY_BACK + 0.05, f, grow=0.04)
    c2 = wall_ring(0.97, 1.23, SILL + 0.47, f, grow=0.04)
    t = wall_ring(th['half'], th['high'], SILL + 0.035, th['floor'], grow=0.05)       # past the lip's back, so no gap shows behind it
    a2 = [enclose(enclose(p, q, 0.04, SILL + 0.035), r, 0.0, SILL + 0.035) for p, q, r in zip(a, b, t)]  # the face's outer rim
    mid = wall_ring(0.89, 1.155, (SILL + 0.47 + M.BAY_BACK) / 2, f)                   # a ring between, so the long wall follows the hull's taper
    mid2 = wall_ring(0.89, 1.155, (SILL + 0.47 + M.BAY_BACK) / 2, f, grow=0.04)
    b, c, mid, d = (clamp_inside(tree, r, 0.06) for r in (b, c, mid, d))
    d2, mid2, c2, a2 = (clamp_inside(tree, r, 0.025) for r in (d2, mid2, c2, a2))
    return ringloft([a, b, c, mid, d, pole_in, pole_out, d2, mid2, c2, a2], closed=True)


def deck():
    parts = [obox((0, FLOOR - 0.025, (SILL + 0.01 + M.BAY_BACK) / 2), (0.83, 0, 0), (0, 0.025, 0), (0, 0, (M.BAY_BACK - SILL - 0.01) / 2))]
    marks = []
    for x in (-0.28, 0.28):
        marks.append(obox((x, FLOOR + 0.002, (SILL + 0.12 + M.BAY_BACK - 0.12) / 2), (0.012, 0, 0), (0, 0.004, 0), (0, 0, (M.BAY_BACK - SILL - 0.24) / 2)))
    marks.append(obox((0, FLOOR + 0.002, SILL + 0.2), (0.27, 0, 0), (0, 0.004, 0), (0, 0, 0.012)))
    return join(*parts), join(*marks)


def trusses():
    beams = []
    for z in (SILL + 0.95, SILL + 1.85):
        f = (z - SILL - 0.47) / (M.BAY_BACK - SILL - 0.47)
        half, high = 0.97 + (0.81 - 0.97) * f, 1.23 + (1.08 - 1.23) * f
        for s in (1, -1):
            foot = Vector((s * (half - 0.14), FLOOR, z))
            knee = Vector((s * (half - 0.26), FLOOR + 0.62 * high, z))
            top = Vector((s * 0.22, FLOOR + high - 0.02, z))
            wall = Vector((s * (half - 0.03), FLOOR + 0.82 * high, z))
            beams += [shipkit.beam(foot - Vector((0, 0.02, 0)), knee, 0.028, segments=4),
                      shipkit.beam(knee, top + Vector((0, 0.03, 0)), 0.022, segments=4),
                      shipkit.beam(knee, wall + Vector((s * 0.03, 0, 0)), 0.022, segments=4)]
    return join(*beams)


def pipes():
    out = {'pipe': [], 'clamps': []}
    for s in (1, -1):
        run = shipkit.pipe_run([(s * 0.80, FLOOR + 0.98, SILL + 0.12), (s * 0.74, FLOOR + 0.92, SILL + 1.3), (s * 0.62, FLOOR + 0.84, M.BAY_BACK - 0.06)],
                               0.02, clamp_every=2.4, segments=6, steps=2)
        out['pipe'].append(run['pipe'])
        out['clamps'].append(run['clamps'])
    return join(*out['pipe']), join(*out['clamps'])


def leaves():
    out = []
    f = FLOOR - 0.06
    for side in (1, -1):
        rings = []
        for z, inset in ((SILL + 0.06, 0.05), (SILL + 0.25, 0.06), (SILL + 0.44, 0.07)):
            lo, hi = (0.5 * math.pi + 0.16, 0.95 * math.pi) if side < 0 else (0.05 * math.pi, 0.5 * math.pi - 0.16)
            row_out, row_in = [], []
            for i in range(9):
                a = lo + (hi - lo) * i / 8
                p = arch({'half': 0.97 - inset, 'high': 1.23 - inset, 'floor': f + inset * 0.5, 'z': 0}, a, z=False)
                q = arch({'half': 0.97 - inset - 0.025, 'high': 1.23 - inset - 0.025, 'floor': f + inset * 0.5, 'z': 0}, a, z=False)
                row_out.append((p.x, p.y, z))
                row_in.append((q.x, q.y, z))
            rings.append((row_out, row_in))
        bm = bmesh.new()
        grid = [[bm.verts.new(p) for p in r[0]] for r in rings] + [[bm.verts.new(p) for p in r[1]] for r in reversed(rings)]
        loop = grid + [grid[0]]
        for g0, g1 in zip(loop, loop[1:]):
            for i in range(8):
                bm.faces.new((g0[i], g0[i + 1], g1[i + 1], g1[i]))
        for g in (0, len(grid) - 1):
            pass
        for col in (0, 8):
            ring = [g[col] for g in grid]
            bm.faces.new(ring if col == 0 else list(reversed(ring)))
        out.append(_fix(bm))
    return join(*out)


###############
# The shuttle
###############

def shuttle_shape(withskids=False):
    """One shuttle about its own middle, bow +z: 0.47 long, 0.29 wide, 0.14 high. {paint: bm}."""
    def sec(z, rx, ry, cy, n=3.2, k=10):
        pts = []
        for j in range(k):
            a = TAU * (j + 0.5) / k
            s, c = math.sin(a), math.cos(a)
            pts.append((math.copysign(abs(s) ** (2 / n), s) * rx, cy + math.copysign(abs(c) ** (2 / n), c) * ry, z))
        return pts
    body = ringloft([sec(-0.235, 0.07, 0.05, 0.005), sec(-0.15, 0.085, 0.064, 0.005), sec(0.06, 0.085, 0.066, 0.004),
                     sec(0.17, 0.068, 0.05, -0.008), sec(0.235, 0.032, 0.024, -0.022)])
    pods = []
    for s in (1, -1):
        pods.append(revolve([(0.0, -0.23), (0.028, -0.205), (0.031, 0.03), (0.018, 0.085), (0.0, 0.09)], 8, (s * 0.112, -0.022, 0.0)))
    screen = obox((0, 0.042, 0.168), (0.045, 0, 0), (0, 0.012, -0.008), (0, 0.012, 0.03))
    glow = obox((0, 0.004, -0.236), (0.045, 0, 0), (0, 0.025, 0), (0, 0, 0.004))
    out = {'hull': body, 'trim': join(*pods), 'cowl': screen, 'lamp_window': glow}
    if withskids:
        out['metal'] = join(*[obox((s * 0.05, -0.085, 0.0), (0.008, 0, 0), (0, 0.025, 0), (0, 0, 0.12)) for s in (1, -1)])
    return out


def placed(shapes, at, scale, degrees):
    mat = Matrix.Translation(Vector(at)) @ Matrix.Rotation(math.radians(degrees), 4, 'Y') @ Matrix.Scale(scale, 4)
    for bm in shapes.values():
        bm.transform(mat)
        if scale < 0:
            _fix(bm)
    return shapes


###############
# bay_closed
###############

def dome_point(a, s, off=0.0):
    m = arch(M.BAY_MOUTH, a)
    m = outward(m, 0.012)
    c = Vector((0.0, M.BAY_MOUTH['floor'] + 0.42 * M.BAY_MOUTH['high'], M.BAY_MOUTH['z']))
    w = math.sin(s * math.pi / 2)
    xy = c.lerp(m, math.cos(s * math.pi / 2))
    z = m.z + (c.z - m.z) * w + 0.012 - M.BAY_DOME * w
    p = Vector((xy.x, xy.y, z))
    if off:
        q = dome_point(a + 0.01, s) - dome_point(a - 0.01, s)
        r = dome_point(a, min(1, s + 0.01)) - dome_point(a, max(0, s - 0.01))
        n = q.cross(r).normalized()
        if n.z > 0:
            n = -n
        p = p + n * off
    return p


def dome(n=28):
    rings = []
    for s in (0.0, 0.2, 0.42, 0.62, 0.8, 0.93):
        rings.append([tuple(dome_point(TAU * j / n, s)) for j in range(n)])
    rings.append(tuple(dome_point(0.0, 1.0)))
    shell = ringloft(rings)
    back = [tuple(dome_point(TAU * j / n, 0.0) + Vector((0, 0, 0.04))) for j in range(n)]
    bm = ringloft([back] + rings[:1], cap=True)
    return join(shell, bm)


def dome_seam():
    bm = bmesh.new()
    path = [(math.pi / 2, s) for s in (0.0, 0.2, 0.42, 0.62, 0.8, 0.93)] + [(math.pi / 2, 0.999)] + \
           [(1.5 * math.pi, s) for s in (0.93, 0.8, 0.62, 0.42, 0.2, 0.0)]
    pts = [dome_point(a, s, 0.0025) for a, s in path]
    for p, q in zip(pts, pts[1:]):
        w = Vector((0.0035, 0, 0))
        f = bm.faces.new([bm.verts.new(v) for v in (p - w, q - w, q + w, p + w)])
        f.normal_update()
        if f.normal.z > 0:
            f.normal_flip()
    return bm


def dome_lamps():
    out = []
    for k in range(-3, 4):
        a = math.pi / 2 + k * 0.36
        p = dome_point(a, 0.16)
        nrm = dome_point(a, 0.16, 0.01) - p
        out.append(stud(p, nrm, (0, 1, 0), 0.035, 0.035, proud=0.008, sink=0.01))
    return join(*out)


###############
# The part
###############

def build(stand):
    body_hull = hull()
    stern = fairing()
    probe = kit.join(kit.copy(stern), kit.copy(body_hull))
    stand.add('body', 'hull', body_hull)
    stand.add('body', 'hull', stern)
    skin = shipkit.on_fuselage(STATIONS)
    stand.add('body', {'seams': 'seam', 'tones': 'plate2', 'rivets': 'metal'},
              shipkit.seamed(skin, 0.0, TAU, ZS[0] + 0.15, M.FORE - 0.35, grid=(US, ZS), panel_size=(1.0, 1.3), seed=11, tones=0.07))
    neck = _fix(kit.loft(NECK, segments=32))
    stand.add('body', 'hull', neck)
    for paint, bm in deflector().items():
        stand.add('body', paint, bm)
    stand.add('body', 'lamp_window', join(hull_windows(), neck_windows()))
    hf, hd = hatches()
    stand.add('body', 'trim', hf)
    stand.add('body', 'plate2', hd)
    housings, lenses = neck_lamps()
    stand.add('body', 'trim', housings)
    stand.add('body', 'lamp_white', lenses)
    stand.add('body', 'ink', registry(probe), smooth=0)

    ring, _ = lip()
    stand.add('bay_open', 'trim', ring)
    lh, ll = lip_lamps()
    stand.add('bay_open', 'trim', lh)
    stand.add('bay_open', 'lamp_white', ll)
    stand.add('bay_open', 'lamp_window', lip_strip())
    stand.add('bay_open', 'bay', liner(BVHTree.FromBMesh(probe)))
    floor, marks = deck()
    stand.add('bay_open', 'bay_deck', floor)
    stand.add('bay_open', 'guide', marks)
    stand.add('bay_open', 'bay_frame', trusses())
    pipe, clamps = pipes()
    stand.add('bay_open', 'bay_pipe', pipe)
    stand.add('bay_open', 'metal', clamps)
    stand.add('bay_open', 'metal', leaves())
    for (x, y, z), deg in zip(M.BAY_PARKED, (194.0, 166.0)):
        for paint, bm in placed(shuttle_shape(), (x, y, z), 1.35, deg).items():
            stand.add('bay_open', paint, bm)

    stand.add('bay_closed', 'hull', dome())
    stand.add('bay_closed', 'seam', dome_seam(), smooth=0)
    stand.add('bay_closed', 'lamp_white', dome_lamps())

    for paint, bm in placed(shuttle_shape(), M.SHUTTLE['rest'], 1.0, 0.0).items():
        stand.add('shuttle', paint, bm)
