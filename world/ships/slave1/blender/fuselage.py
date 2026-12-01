"""Slave I's fuselage: the green beam along its front face, modelled for the Blender hull.

Builds, all on node 'body': one closed smooth skin (roof, both flanks with the shoulders that swell
round the wing sockets, the underside, the slanted tip and its cap) with hairline seams and no
toned panels; the two round wing-socket housings (a swelling bowl, a flat bolted flange, a dark
well); the canopy (a see-through glass shell, the tub under it, an ochre edge, a heavy rolled sill
with a ribbed vent at each end of each side); the tip's service plates, louvres and round port, the
ochre strips down its lower edges, the bundled conduits under the beam and the lit window; the two
twin-barrelled guns on ball mounts; raised, latched access panels on the flanks and roof.

Frame: the contract's, the ship on its back: +y up, deck y = 0, +x port, the broad end toward +z,
the tip toward -z (z = -11.0). u runs along the ship from the broad end's apex: z = 10.5 - u.

For the page:
- the glass: paint 'glass', a 2 cm shell over the oval canopy_loop(t) about u 6.4 (z 4.1), its rim
  0.095 over the roof and its crown 0.67 over that; nothing under it above y 5.15 but the tub's
  floor at y 5.15 (paint 'pod'), where the page stands the seats.
- livery faces left clean: the flat roof aft of the sill, u 10.4 to 20.2 (z 0.1 to -9.7), about
  1.4 m wide, facing +y; each flank aft of the sockets, u 10.5 to 20 (z 0 to -9.5), y 4.5 to 6.6,
  facing +x and -x; the tip's cap, u 21.3 to 21.5, paint 'band'.
- the magazine's pocket in the port flank: u 15.45 to 17.35 (z -4.95 to -6.85), y 4.925 to 6.275,
  1.55 m deep from x = M.BAY_X (the aft part lines it).
- the tunnel under the beam: no face of this part inside |x| <= 1.1, y < 4.1, z -2.1 to 0.4.
- the lit window: paint 'lamp_window', under the beam at u 19.8 (z -9.3), 0.64 x 0.4 m, facing -y.
- the gun muzzles: (+/-1.62, 8.62, -9.9 +/- 0.14), facing +y.
"""
import math
import bmesh
from mathutils import Vector
import kit
import shipkit
import measures as M

TAU = math.tau

###############
# The skin's surface: a from -1 (starboard foot) over the roof (|a| <= 0.5) to +1 (port foot)
###############

ROOF_N = 8                                                          # points from the roof's middle to each edge
FLANK_T = [0.06, 0.16, 0.3, 0.55, 1.0]                              # down each flank from the edge
UNDER_N = 1                                                         # points across the underside, inside its two feet


def _roof_s(k):
    """Roof parameter (0 middle, 1 edge) for a fraction k of the half width: dense at the roll."""
    return 1 - (1 - k) ** (1 / 2.2)


def point(a, u):
    """A point of the skin at (a, u)."""
    s = M.section(u)
    side = 1.0 if a >= 0 else -1.0
    q = abs(a)
    if q <= 0.5:
        k = 1 - (1 - q / 0.5) ** 2.2
        x = side * s['half'] * k
        return Vector((x, M.roof_y(x, u), M.z_at(u)))
    t = (q - 0.5) / 0.5
    y = s['edge'] - t * (s['edge'] - s['base'])
    return Vector(M.flank_point(u, y, side))


def normal(a, u):
    d = 1e-3
    pa = point(min(a + d, 1.0), u) - point(max(a - d, -1.0), u)
    pv = point(a, u + d) - point(a, u - d)
    n = pa.cross(pv)
    return n.normalized() if n.length > 1e-12 else Vector((0, 1, 0))


def surface(a, v, off):
    p = point(a, v)
    return p + normal(a, v) * off if off else p


def ring_as():
    """The a of every vertex round a section, starboard foot to port foot (the underside apart)."""
    roof = [0.5 * j / ROOF_N for j in range(ROOF_N + 1)]
    flank = [0.5 + 0.5 * t for t in FLANK_T]
    half = roof + flank
    return [-a for a in reversed(half[1:])] + half


def stations():
    us = [1.46, 1.8, 2.2, 2.6, 3.0]
    u = 3.0
    while u < 10.2 - 1e-6:
        u += 0.4
        us.append(round(u, 3))
    us += [8.98, 9.0, 10.9, 11.6, 12.2, 12.58, 12.6, 13.3]
    u = 13.3
    while u < 20.3 - 1e-6:
        u = min(20.3, u + 1.45)
        us.append(round(u, 3))
    us += [20.6, 20.95, 21.18, 21.3, 21.5]
    return sorted(set(us))


def loft(us):
    """A closed solid through the sections at us: roof, flanks, a flat underside, flat end caps."""
    bm = bmesh.new()
    a_s = ring_as()
    rings = []
    for u in us:
        pts = [point(a, u) for a in a_s]
        port, star = pts[-1], pts[0]
        under = [port.lerp(star, (k + 1) / (UNDER_N + 1)) for k in range(UNDER_N)]
        rings.append([bm.verts.new(p) for p in pts + under])
    n = len(rings[0])
    for low, high in zip(rings, rings[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((low[j], low[k], high[k], high[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


###############
# Small makers
###############

def tris(bm):
    return sum(len(f.verts) - 2 for f in bm.faces)


SPENT = {}
DETAIL = []
GROUP = ['skin']


def put(stand, paint, bm):
    """stand.add on node 'body', counting the triangles first (add frees the mesh)."""
    SPENT[GROUP[0]] = SPENT.get(GROUP[0], 0) + tris(bm)
    DETAIL.append((GROUP[0], paint, tris(bm)))
    stand.add('body', paint, bm)


def drop(bm, test):
    """Removes the faces whose middle passes test (seams over a hole or under a housing)."""
    gone = [f for f in bm.faces if test(f.calc_center_median())]
    bmesh.ops.delete(bm, geom=gone, context='FACES')
    return bm


def oval_solid(profile, segments, scale_of=lambda t: 1.0):
    """A closed solid round the canopy's oval: profile (s, y) points, s the oval's scale (0 a pole at
    its middle), y a number or y(x, u); swept round t."""
    bm = bmesh.new()
    zc = M.z_at(M.CANOPY_MID)
    rings = []
    for s, y in profile:
        if s <= 0:
            yy = y if not callable(y) else y(0.0, M.CANOPY_MID)
            v = bm.verts.new((0.0, yy, zc))
            rings.append([v] * segments)
            continue
        ring = []
        for j in range(segments):
            x, _, z = M.canopy_loop(j / segments, M.GLASS_HALF * s, M.CANOPY_LONG * s)
            yy = y if not callable(y) else y(x, M.u_at(z))
            ring.append(bm.verts.new((x, yy, z)))
        rings.append(ring)
    for low, high in zip(rings, rings[1:]):
        for j in range(segments):
            k = (j + 1) % segments
            cs = []
            for v in (low[j], low[k], high[k], high[j]):
                if v not in cs:
                    cs.append(v)
            if len(cs) >= 3:
                bm.faces.new(cs)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def sweep_loop(section, segments, at):
    """A closed ring solid swept round a loop: at(t, d, h) gives the point of section point (d, h)."""
    bm = bmesh.new()
    rings = [[bm.verts.new(at(j / segments, d, h)) for d, h in section] for j in range(segments)]
    m = len(section)
    for j in range(segments):
        a, b = rings[j], rings[(j + 1) % segments]
        for i in range(m):
            k = (i + 1) % m
            bm.faces.new((a[i], a[k], b[k], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def raised(a0, a1, v0, v1, depth=0.01, ch=0.008, sink=0.02, n=1):
    """A raised plate on the skin between a0..a1 and v0..v1: chamfered top, sides going under."""
    p = surface(a0, v0, 0.0)
    ca = ch / max(1e-6, (surface(a0 + 1e-3, v0, 0.0) - p).length / 1e-3)
    cv = ch / max(1e-6, (surface(a0, v0 + 1e-3, 0.0) - p).length / 1e-3)
    bm = bmesh.new()
    ia = [a0 + ca + (a1 - a0 - 2 * ca) * i / n for i in range(n + 1)]
    oa = [a0 + (a1 - a0) * i / n for i in range(n + 1)]
    top = [[bm.verts.new(surface(a, v, depth)) for v in (v0 + cv, v1 - cv)] for a in ia]
    loop = [(i, 0) for i in range(n + 1)] + [(i, 1) for i in range(n, -1, -1)]
    rim = [bm.verts.new(surface(oa[i], (v0, v1)[j], depth - ch)) for i, j in loop]
    low = [bm.verts.new(surface(oa[i], (v0, v1)[j], -sink)) for i, j in loop]
    for i in range(n):
        bm.faces.new((top[i][0], top[i + 1][0], top[i + 1][1], top[i][1]))
    tl = [top[i][j] for i, j in loop]
    m = len(loop)
    for k in range(m):
        q = (k + 1) % m
        bm.faces.new((tl[k], tl[q], rim[q], rim[k]))
        bm.faces.new((rim[k], rim[q], low[q], low[k]))
    bm.faces.new(list(reversed(low)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def gasket(a0, a1, v0, v1, w=0.008, lift=0.003):
    """A thin dark line round a plate, lying on the skin: a sheet seen from outside only."""
    p = surface(a0, v0, 0.0)
    wa = w / max(1e-6, (surface(a0 + 1e-3, v0, 0.0) - p).length / 1e-3)
    wv = w / max(1e-6, (surface(a0, v0 + 1e-3, 0.0) - p).length / 1e-3)
    bm = bmesh.new()
    inner = [(a0, v0), (a1, v0), (a1, v1), (a0, v1)]
    outer = [(a0 - wa, v0 - wv), (a1 + wa, v0 - wv), (a1 + wa, v1 + wv), (a0 - wa, v1 + wv)]
    iv = [bm.verts.new(surface(a, v, lift)) for a, v in inner]
    ov = [bm.verts.new(surface(a, v, lift)) for a, v in outer]
    nrm = normal((a0 + a1) / 2, (v0 + v1) / 2)
    for k in range(4):
        q = (k + 1) % 4
        f = bm.faces.new((iv[k], iv[q], ov[q], ov[k]))
        f.normal_update()
        if f.normal.dot(nrm) < 0:
            f.normal_flip()
    return bm


def stud(at, axis, r, h):
    """A hex bolt head standing h out along axis, open underneath where it sinks into its seat."""
    bm = kit.lathe([(r, 0.0), (r, h), (0.0, h)], 6)
    shipkit.aim(bm, axis)
    return kit.move(bm, *at)


def lathe_x(profile, segments, at):
    """A lathe about an axis along +x, profile (r, x offset), its middle at at."""
    bm = kit.lathe(profile, segments)
    shipkit.aim(bm, '+x')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return kit.move(bm, *at)


def both(bm):
    """The shape and its mirror across x = 0, as one."""
    other = kit.mirror(bm.copy(), 'x')
    return kit.join(bm, other)


###############
# The parts
###############

SX, SY, SZ = M.SOCKET['at']
GX, GY, GZ = M.GUNS['mount']
LIP_X = 5.11


def in_socket(p):
    return abs(p.x) > 2.6 and math.hypot(p.y - SY, p.z - SZ) < 2.25


def in_coaming(p):
    du = (M.u_at(p.z) - M.CANOPY_MID) / (M.COAMING_LONG + 0.05)
    return p.y > 5.5 and du * du + (p.x / (M.COAMING_HALF + 0.05)) ** 2 < 1.0


def in_bay(p):
    return p.x > 0.5 and -6.9 < p.z < -4.9 and 4.88 < p.y < 6.32


def in_tunnel(p):
    return abs(p.x) < 1.15 and p.y < 4.12 and -2.15 < p.z < 0.5


def cutters():
    cut = []
    for side in (1, -1):                                            # the socket wells
        c = kit.cylinder(1.66, 2.6, at=(side * (3.86 + 1.3), SY, SZ), axis='x', segments=40, bevel=0.0)
        cut.append(c)
    cut.append(oval_solid([(0.0, 5.15), (0.92, 5.15), (0.92, 8.7), (0.0, 8.7)], 32))   # the tub
    cut.append(kit.box(2.2, 3.2, 2.62, at=(0.0, 4.1 - 1.6, (-2.12 + 0.5) / 2), bevel=0.0))   # the tunnel
    cut.append(kit.box(1.9, M.CHARGE_BAY['span'][1], 1.9, at=(M.BAY_X - 1.55 + 0.95, 5.6, M.z_at(16.4)), bevel=0.0))
    return kit.join(*cut)


def housing():
    """One socket housing to port: bowl, flange and lip in 'housing', a dark well, bolt heads."""
    x0 = SX
    prof = [(1.72, 3.80 - x0), (1.94, 3.91 - x0), (2.10, 4.22 - x0), (2.16, 4.56 - x0), (2.03, 4.95 - x0),
            (1.97, LIP_X - x0), (1.66, LIP_X - x0), (1.61, 4.60 - x0)]
    ring = kit.lathe(prof, 32, closed=True)
    shipkit.aim(ring, '+x')
    bmesh.ops.recalc_face_normals(ring, faces=ring.faces)
    kit.move(ring, x0, SY, SZ)
    fl = M.SOCKET['floor_x']
    well_p = [(1.38, fl - 0.04 - x0), (1.66, 4.80 - x0), (1.62, 4.80 - x0), (1.34, fl - x0), (0.0, fl - x0)]
    well = kit.lathe(well_p, 32)
    shipkit.aim(well, '+x')
    bmesh.ops.recalc_face_normals(well, faces=well.faces)
    kit.move(well, x0, SY, SZ)
    bolts = []
    for k in range(10):
        a = TAU * (k + 0.5) / 10
        r = 1.84
        bolts.append(stud((LIP_X - 0.01, SY + r * math.cos(a), SZ + r * math.sin(a)), '+x', 0.038, 0.035))
    return ring, well, kit.join(*bolts)


def canopy(stand):
    zc = M.z_at(M.CANOPY_MID)
    yc = M.roof_y(0.0, M.CANOPY_MID) + M.GLASS_LIFT + M.GLASS_RISE
    seg = 32

    def g(t, s, inset):
        x, y, z = M.canopy_loop(t, over=M.GLASS_LIFT)
        if s < 0:
            return Vector((x, y + s, z)) if not inset else Vector((x * (1 - inset / M.GLASS_HALF), y + s, zc + (z - zc) * (1 - inset / M.CANOPY_LONG)))
        f = math.cos(s * math.pi / 2)
        sx = (1 - inset / M.GLASS_HALF) if inset else 1.0
        sz = (1 - inset / M.CANOPY_LONG) if inset else 1.0
        return Vector((x * f * sx, y + (yc - inset - y) * math.sin(s * math.pi / 2), zc + (z - zc) * f * sz))
    bm = bmesh.new()
    ss = [-0.06, 0.0, 0.3, 0.58, 0.82]
    outer = [[bm.verts.new(g(j / seg, s, 0.0)) for j in range(seg)] for s in ss]
    inner = [[bm.verts.new(g(j / seg, s, 0.02)) for j in range(seg)] for s in ss]
    po = bm.verts.new((0.0, yc, zc))
    pi_ = bm.verts.new((0.0, yc - 0.02, zc))
    for rs, pole in ((outer, po), (inner, pi_)):
        for low, high in zip(rs, rs[1:]):
            for j in range(seg):
                k = (j + 1) % seg
                bm.faces.new((low[j], low[k], high[k], high[j]))
        for j in range(seg):
            bm.faces.new((rs[-1][j], rs[-1][(j + 1) % seg], pole))
    for j in range(seg):
        k = (j + 1) % seg
        bm.faces.new((outer[0][j], inner[0][j], inner[0][k], outer[0][k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    put(stand, 'glass', bm)

    roof_less = lambda x, u: M.roof_y(x, u) - 0.006
    tub = oval_solid([(0.0, 5.10), (0.94, 5.10), (0.94, roof_less), (0.90, roof_less), (0.90, 5.15), (0.0, 5.15)], 32)
    put(stand, 'pod', tub)

    W = M.COAMING_HALF - M.GLASS_HALF

    def at(t, d, h):
        H = 0.18 - 0.05 * math.cos(t * TAU)
        hh = h * H if h > 0.002 and h < 1.5 else h
        return Vector(M.canopy_loop(t, M.GLASS_HALF + d, M.CANOPY_LONG + d * 1.11, over=hh))
    # the sill: h above 0 given as a share of its height H (13 cm to 23 cm, highest toward the broad end)
    sill_sec = [(0.068, -0.06), (W, -0.06), (W, 0.0015), (W - 0.07, 0.55), (W - 0.17, 0.95), (0.12, 1.0), (0.068, 0.75)]
    sill = sweep_loop(sill_sec, 32, at)
    put(stand, 'band', sill)
    strip = sweep_loop([(0.012, -0.03), (0.042, 0.0021), (0.012, 0.0021)], 32,
                       lambda t, d, h: Vector(M.canopy_loop(t, M.GLASS_HALF + d, M.CANOPY_LONG + d * 1.11, over=(0.105 if h > 0 else h))))
    put(stand, 'tip', strip)
    d0, d1 = 0.12, W - 0.17                                         # the sill's flat top, across

    def top_at(t, d, lift):
        """A point on the sill's top at d across, lift metres over it (the top falls 5 % to d1)."""
        H = 0.18 - 0.05 * math.cos(t * TAU)
        share = 1.0 - 0.05 * (d - d0) / (d1 - d0)
        return Vector(M.canopy_loop(t, M.GLASS_HALF + d, M.CANOPY_LONG + d * 1.11, over=H * share + lift))
    backs, ribs = [], []
    dm, dw = (d0 + d1) / 2, 0.06                                    # each vent 0.12 across, on the top's middle
    for tm in (0.17, 0.33, 0.67, 0.83):
        span = 0.9 / (TAU * M.GLASS_HALF * 1.6)                     # about 0.9 m of the loop
        ts = [tm - span / 2 + span * i / 4 for i in range(5)]
        # the dark slotted bed, let into the sill's top: 3 mm over it, 3 cm under it
        bed = bmesh.new()
        sec = [(dm - dw, -0.03), (dm + dw, -0.03), (dm + dw, 0.003), (dm - dw, 0.003)]
        rings = [[bed.verts.new(top_at(t, d, h)) for d, h in sec] for t in ts]
        for a, b in zip(rings, rings[1:]):
            for i in range(4):
                k = (i + 1) % 4
                bed.faces.new((a[i], a[k], b[k], b[i]))
        bed.faces.new(list(reversed(rings[0])))
        bed.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(bed, faces=bed.faces)
        backs.append(bed)
        # the ribs across it, 7 mm proud of the sill, sunk into the bed
        for i in range(4):
            t = ts[0] + (ts[-1] - ts[0]) * (i + 0.5) / 4
            p = (top_at(t, dm - dw + 0.008, 0.0) + top_at(t, dm + dw - 0.008, 0.0)) / 2
            across = top_at(t, dm + dw, 0.0) - top_at(t, dm - dw, 0.0)
            rib = kit.box(0.022, across.length - 0.016, 0.03, at=(0.0, 0.0, -0.008), bevel=0.0)
            ribs.append(shipkit.place(rib, p, (0, 1, 0), up=across.normalized()))
    put(stand, 'grille', kit.join(*backs))
    put(stand, 'band', kit.join(*ribs))
    return 0


def gun():
    """One gun to port: trunnion drum, ball, collar, twin barrels with bores."""
    drum = lathe_x([(0.0, 0.0), (0.57, 0.0), (0.57, 0.26), (0.45, 0.34), (0.37, 0.44), (0.37, 0.64), (0.0, 0.64)], 16, (GX - 0.80, GY, GZ))
    ball = kit.ball(M.GUNS['ball'], at=(GX, GY, GZ), segments=20, rings=10)
    collar = kit.lathe([(0.0, GY + 0.30), (0.27, GY + 0.30), (0.27, GY + 0.42), (0.23, GY + 0.46), (0.0, GY + 0.46)], 16)
    kit.move(collar, GX, 0.0, GZ)
    y0 = GY + 0.30
    top = M.BOUNDS['tall']
    bl = top - y0
    prof = [(0.0, y0), (0.10, y0), (0.10, y0 + bl * 0.25), (0.058, y0 + bl * 0.25 + 0.05), (0.058, top - 0.32),
            (0.08, top - 0.29), (0.08, top - 0.004), (0.0, top - 0.004)]
    barrels, bores = [], []
    for dz in (-M.GUNS['barrels'], M.GUNS['barrels']):
        b = kit.lathe(prof, 16)
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
        barrels.append(kit.move(b, GX, 0.0, GZ + dz))
        bore = kit.lathe([(0.0, top - 0.18), (0.042, top - 0.18), (0.042, top), (0.0, top)], 8)   # the dark bore, its mouth at the tip
        bmesh.ops.recalc_face_normals(bore, faces=bore.faces)
        bores.append(kit.move(bore, GX, 0.0, GZ + dz))
    return drum, ball, collar, kit.join(*barrels), kit.join(*bores)


def tip_fittings(stand):
    """The slanted end face's plates and port, its ochre strips, the conduits and the lit window."""
    n = 0
    u0, u1 = M.TIP_FACE['u']
    y0, y1 = M.TIP_FACE['y']
    nrm = Vector((0.0, -(u1 - u0), -(y1 - y0))).normalized()           # the slanted face looks down and aft
    nrm = Vector((0.0, -(u1 - u0), (y1 - y0))) * -1
    nrm = Vector((0.0, -1.2, -2.3)).normalized()

    def face_at(u, x):
        y = y0 + (u - u0) / (u1 - u0) * (y1 - y0)
        return Vector((x, y, M.z_at(u)))
    plates, louvres, wing = [], {'frame': [], 'slats': [], 'back': []}, []
    for x, u, w, h in ((0.5, 20.75, 0.4, 0.62), (-0.5, 20.75, 0.4, 0.62), (0.0, 21.12, 0.48, 0.25)):
        half = M.section(u)['half'] * 0.9
        x = max(-half + w / 2, min(half - w / 2, x))
        p = face_at(u, x)
        plates.append(shipkit.place(kit.box(w, h, 0.05, bevel=0.012), p, nrm, up=(0, 0, -1)))
        if abs(x) > 0.1:
            louvres['back'].append(shipkit.place(kit.box(w * 0.7, h * 0.6, 0.06, bevel=0.0), p + nrm * 0.006, nrm, up=(0, 0, -1)))
            for k in range(4):
                dy = -h * 0.3 + h * 0.6 * (k + 0.5) / 4
                louvres['slats'].append(shipkit.place(kit.box(w * 0.7, 0.025, 0.075, at=(0, dy, 0), bevel=0.0), p + nrm * 0.006, nrm, up=(0, 0, -1)))
    p = face_at(20.45, 0.0)
    port = kit.lathe([(0.0, -0.02), (0.2, -0.02), (0.2, 0.03), (0.17, 0.05), (0.0, 0.05)], 16)
    shipkit.aim(port, '+z')
    wing.append(shipkit.place(port, p, nrm, up=(0, 0, -1)))
    ring_ = kit.lathe([(0.2, -0.02), (0.25, -0.02), (0.25, 0.04), (0.2, 0.04)], 16, closed=True)
    shipkit.aim(ring_, '+z')
    bmesh.ops.recalc_face_normals(ring_, faces=ring_.faces)
    plates.append(shipkit.place(ring_, p, nrm, up=(0, 0, -1)))
    for paint, bms in (('housing', plates), ('wing', wing)):
        bm = kit.join(*bms)
        put(stand, paint, bm)
    for k, paint in (('slats', 'housing'), ('back', 'grille')):
        bm = kit.join(*louvres[k])
        put(stand, paint, bm)
    # ochre strips down both lower edges of the slanted face
    strips = []
    for side in (1, -1):
        pts = []
        for u in (20.3, 21.5 - 0.02):
            s = M.section(u)
            xb = s['half'] * (1 - 0.15 * (1 - s['socket']) / max(s['half'], 0.1)) - 0.005
            pts.append(Vector((side * xb, s['base'], M.z_at(u))))
        for a, b in zip(pts, pts[1:]):
            strips.append(shipkit.beam(a, b, 0.04, square=True, bevel=0.008))
    st = kit.join(*strips)
    put(stand, 'tip', st)
    # the conduits under the beam, two each side
    pipes, clamps = [], []
    for side in (1, -1):
        for off, r in ((0.10, 0.043), (0.20, 0.036)):
            pts = []
            for u in (12.7, 13.0, 13.4, 16.8, 20.25):
                s = M.section(u)
                xb = s['half'] - 0.15 - off
                y = s['base'] - r - 0.004 - (0.5 if u < 13.0 else 0.0)
                pts.append((side * xb, y, M.z_at(u)))
            run = shipkit.pipe_run(pts, r, clamp_every=9.0, segments=6, steps=1)
            pipes.append(run['pipe'])
            clamps.append(run['clamps'])
    for paint, bms in (('wing', pipes), ('steel', clamps)):
        bm = kit.join(*bms)
        put(stand, paint, bm)
    # the lit window under the tip
    u = M.ENGINES['window']['u']
    yb = M.section(u)['base']
    frame_ = kit.box(0.76, 0.05, 0.52, at=(0.0, yb - 0.005, M.z_at(u)), bevel=0.0)
    panes = kit.join(*[kit.box(0.3, 0.03, 0.38, at=(dx, yb - 0.022, M.z_at(u)), bevel=0.0) for dx in (-0.16, 0.16)])
    put(stand, 'grille', frame_)
    put(stand, 'lamp_window', panes)
    return 0


FLANK_PANELS = [[9.65, 4.0, 0.82, 0.68], [10.68, 5.73, 1.03, 0.68], [11.8, 4.64, 0.77, 0.66], [13.42, 5.22, 0.98, 0.54],
                [14.56, 6.1, 0.84, 0.46], [18.02, 5.92, 0.79, 0.58], [19.06, 6.58, 0.83, 0.49]]
ROOF_PANELS = [[10.2, 0.0, 1.2, 0.68], [11.7, -0.48, 0.9, 0.88], [13.2, 0.39, 1.27, 0.92], [14.58, -0.24, 1.58, 0.58],
               [16.24, -0.4, 0.92, 1.25], [17.85, 0.47, 0.73, 1.13], [19.27, -0.11, 1.42, 0.55]]


def a_of_y(u, y, side):
    s = M.section(u)
    return side * (0.5 + 0.5 * M.clamp((s['edge'] - y) / max(0.04, s['edge'] - s['base'])))


def a_of_x(u, x):
    s = M.section(u)
    k = M.clamp(abs(x) / s['half'], 0.0, 0.999)
    return math.copysign(0.5 * _roof_s(k), x) if abs(x) > 1e-6 else 0.0


def panels(stand):
    plates, lines, latches = [], [], []
    spots = []
    for u, y, w, h in FLANK_PANELS:
        for side in (1, -1):
            a0, a1 = sorted((a_of_y(u, y + h / 2, side), a_of_y(u, y - h / 2, side)))
            spots.append((a0, a1, u - w / 2, u + w / 2, 1, side))
    for u, x, w, l in ROOF_PANELS:
        a0, a1 = sorted((a_of_x(u, x - w / 2), a_of_x(u, x + w / 2)))
        spots.append((a0, a1, u - l / 2, u + l / 2, 2, 0))
    for a0, a1, v0, v1, n, side in spots:
        plates.append(raised(a0, a1, v0, v1, n=n))
        lines.append(gasket(a0, a1, v0, v1))
        al = (a1 - 0.22 * (a1 - a0)) if side > 0 else (a0 + 0.22 * (a1 - a0)) if side < 0 else (a0 + a1) / 2
        for f in ((0.28, 0.72) if side else (0.5,)):                # two latches low on a flank plate, one on a roof plate
            vl = v0 + (v1 - v0) * f
            if not side:
                al, vl = a0 + (a1 - a0) * f, v1 - 0.08
            p = surface(al, vl, 0.01)
            latches.append(shipkit.place(kit.box(0.08, 0.035, 0.016, bevel=0.0), p, normal(al, vl), up=(0, 0, 1) if side else (1, 0, 0)))
    out = 0
    for paint, bms in (('panel', plates), ('seam_fuselage', lines), ('wing', latches)):
        bm = kit.join(*bms)
        put(stand, paint, bm)
    return out


def build(stand):
    us = stations()
    split = 21.3
    skin = loft([u for u in us if u <= split])
    cap = loft([u for u in us if u >= split])
    skin = kit.carve(skin, cutters())
    GROUP[0] = 'skin'
    put(stand, 'fuselage', skin)
    put(stand, 'band', cap)

    grid = (ring_as(), us)
    sm = shipkit.seamed(surface, -1.0, 1.0, 2.4, 20.25, grid=grid, panel_size=(2.4, 2.2), seed=31, tones=0.0)
    dead = lambda p: in_socket(p) or in_coaming(p) or in_bay(p) or in_tunnel(p) or p.y < 0.9
    drop(sm['seams'], dead)
    GROUP[0] = 'seams'
    put(stand, 'seam_fuselage', sm['seams'])                       # no tones: the page leaves 'panel' unchipped, so they read as bare plates

    GROUP[0] = 'housings'
    ring, well, bolts = housing()
    put(stand, 'housing', both(ring))
    put(stand, 'soot', both(well))
    put(stand, 'steel', both(bolts))

    GROUP[0] = 'canopy'
    canopy(stand)

    GROUP[0] = 'guns'
    drum, ball, collar, barrels, bores = gun()
    for paint, bm in (('housing', drum), ('housing', ball), ('wing', collar), ('gunmetal', barrels), ('soot', bores)):
        put(stand, paint, both(bm))

    GROUP[0] = 'tip'
    tip_fittings(stand)
    GROUP[0] = 'panels'
    panels(stand)
    print('FUSELAGE PARTS', SPENT, sum(SPENT.values()))
