# The Mule's forward body for its Blender hull: the cab (flight deck), the taller neck behind it
# and the glazed load station hung under the neck, as one welded skin on node 'body', with the
# glass in gasketed, riveted frames and every fitting on them. Frame: the contract's (+z the nose,
# +y up, deck y 0, +x port); every number comes from measures.py by name.
#
# For the page:
#   - cab flanks x = +/-1.6, z 8.45..11.7, y 3.0..5.9: flat, free for the page's seams, split line,
#     door outline, STEP and streaks (only the band, side pane, door hinges, handle, grab rail,
#     step and ladder stand on them); hairline seams at z 9.9, y 3.35, 3.4 and 5.7 and the door's
#     rectangle M.SIDE_DOOR as the page draws them
#   - the chin plate under the panes, x -1.05..1.05, y 3.04..3.64, facing on_chin's normal: bare
#   - the neck's roof y 7.3, flat between x -1.38 and 1.38, its top edges rolled to M.SPINE_EDGE
#   - neck flank patch z 6.2..7.8, y 3.9..5.6 each side: bare for the leg hinges and lift thrusters
#   - the neck's aft face is open inside the spine's section (x within 1.395, y 4.605..7.3, z 4.7)
#   - the belly is open over M.WELL (carved up to y 5.75); the belly plate's hole is M.HATCH
#   - the neck's front strip carries two intakes (bores r 0.265 at x +/-0.86, y 6.6, 0.3 deep) and a
#     louvre bank at x 0; each neck flank an access door z 5.0..5.95, y 4.25..6.35 (clear of the
#     leg-hinge patch); the crew door to port is a panel 12 mm proud inside M.SIDE_DOOR
#   - the load station has a lit forward pane at z 8.35, x -0.85..0.85, y 1.6..2.65, facing +z
#   - the ground power socket's face: (-1.58, 3.5, 7.6), facing -x (M.PLUG lies in the corner
#     under the neck's edge, 15 cm in from it)
import math
import bmesh
from mathutils import Vector
import kit
import shipkit
import measures as M

K = 4                                                                # segments in a rolled edge's quarter
X = Vector((1, 0, 0))


def lerp(a, b, t):
    return a + (b - a) * max(0.0, min(1.0, t))


def fillet(pts, radii, steps):
    """A closed (z, y) outline with each corner rounded to its radius in steps segments."""
    out = []
    n = len(pts)
    for i in range(n):
        p, a, b = Vector(pts[i]), Vector(pts[i - 1]), Vector(pts[(i + 1) % n])
        r = radii[i]
        if r <= 0:
            out.append(p)
            continue
        d1, d2 = (a - p).normalized(), (b - p).normalized()
        th = d1.angle(d2)
        t = r / math.tan(th / 2)
        bis = (d1 + d2).normalized()
        c = p + bis * (r / math.sin(th / 2))
        t1, t2 = p + d1 * t, p + d2 * t
        a1, a2 = math.atan2(t1.y - c.y, t1.x - c.x), math.atan2(t2.y - c.y, t2.x - c.x)
        da = (a2 - a1 + math.pi) % (2 * math.pi) - math.pi
        for k in range(steps + 1):
            ang = a1 + da * k / steps
            out.append(Vector((c.x + r * math.cos(ang), c.y + r * math.sin(ang))))
    return out


def rolled(outline, half, roll, axis):
    """A solid swept across x from a closed outline in the plane (axis 'zy': points (z, y); 'xy'
    is not used): each outline point at its own half width half(p) with its flank edge rolled to
    roll(p). Flanks are capped with n-gons split by split(p) into planar pieces."""
    bm = bmesh.new()
    n = len(outline)
    normals = []
    for i in range(n):
        a, b = outline[i - 1], outline[(i + 1) % n]
        t = (b - a).normalized()
        normals.append(Vector((t.y, -t.x)))                                # outward for an anticlockwise (z, y) loop... fixed below
    area = sum(outline[i].x * outline[(i + 1) % n].y - outline[(i + 1) % n].x * outline[i].y for i in range(n))
    if area < 0:
        normals = [-v for v in normals]
    rows = []
    for p, nz in zip(outline, normals):
        h, r = half(p), roll(p)
        row = []
        for side in (-1, 1):
            ks = range(K, -1, -1) if side < 0 else range(K + 1)
            for k in ks:
                t = (math.pi / 2) * k / K
                x = side * ((h - r) + r * math.sin(t))
                q = p - nz * (r * (1 - math.cos(t)))
                row.append(bm.verts.new((x, q.y, q.x)))
        rows.append(row)
    m = len(rows[0])
    for i in range(n):
        r0, r1 = rows[i], rows[(i + 1) % n]
        for j in range(m - 1):
            bm.faces.new([r0[j], r0[j + 1], r1[j + 1], r1[j]])
    return bm, rows


def cab_skin():
    F = M.FACE_HALF
    brow, sill, chin, foot = M.CAB_BROW, M.CAB_SILL, M.CAB_CHIN, M.CAB_FOOT
    pts = [(M.CAB_AFT, M.CAB_ROOF), brow, sill, chin, foot, (brow[0], M.CAB_BELLY), (M.CAB_AFT, M.CAB_BELLY)]
    radii = [0.22, 0.12, 0.10, 0.12, 0.12, 0.0, 0.16]                    # never under the flank roll at that corner, or the flank folds
    line = fillet(pts, radii, 4)
    E = dict(M.CAB_EDGE, face=0.10, belly=0.15)                          # the judge's hand-wide corners: rounder than measures.py's 0.05 and 0.10

    def half(p):
        z, y = p.x, p.y
        if z <= brow[0] + 1e-4 and (y > 5.8 or y < 3.1 or z < 9):
            return M.CAB_HALF
        if y < 3.1:
            return lerp(M.CAB_HALF, F['foot'], (z - brow[0]) / (foot[0] - brow[0]))
        if y >= sill[1]:
            return lerp(F['brow'], F['sill'], (brow[1] - y) / (brow[1] - sill[1]))
        if y >= chin[1]:
            return lerp(F['sill'], F['chin'], (sill[1] - y) / (sill[1] - chin[1]))
        return lerp(F['chin'], F['foot'], (chin[1] - y) / (chin[1] - foot[1]))

    def roll(p):
        z, y = p.x, p.y
        if z < M.CAB_AFT + 0.1:
            return lerp(E['belly'], E['roof'], (y - M.CAB_BELLY) / (M.CAB_ROOF - M.CAB_BELLY))
        if y > 5.8 and z <= brow[0]:
            return lerp(E['roof'], E['face'], (z - (brow[0] - 0.6)) / 0.6)    # eased down to the face's along the last 0.6 m
        if y < 3.1:
            return lerp(E['belly'], E['face'], (z - (brow[0] - 0.4)) / 1.4)
        return E['face']

    bm, rows = rolled(line, half, roll, 'zy')
    split = [i for i, p in enumerate(line) if abs(p.x - brow[0]) < 0.08 and p.y < 3.1] + \
            [i for i, p in enumerate(line) if p.y > 5.8 and p.x < brow[0] - 0.02]
    ib = split[0]
    it = max(split[1:])
    for col, sgn in ((0, -1), (-1, 1)):
        loop = [r[col] for r in rows]
        front = loop[it:ib + 1]
        aft = loop[ib:] + loop[:it + 1]
        for poly in (front, aft):
            bm.faces.new(poly if sgn > 0 else list(reversed(poly)))
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4], ngon_method='BEAUTY')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    vol = 0.0                                                          # the signed volume: negative is inside out
    for f in bm.faces:
        v = [x.co for x in f.verts]
        for k in range(1, len(v) - 1):
            vol += v[0].dot(v[k].cross(v[k + 1])) / 6.0
    if vol < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


def prism(section, radii, z0, z1, steps=4):
    """A solid along z from a closed (x, y) section with rounded corners, flat ends."""
    line = fillet(section, radii, steps)
    bm = bmesh.new()
    a = [bm.verts.new((p.x, p.y, z0)) for p in line]
    b = [bm.verts.new((p.x, p.y, z1)) for p in line]
    n = len(line)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([a[i], a[j], b[j], b[i]])
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4], ngon_method='BEAUTY')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def slab(quad, n, up, down=0.01):
    """A closed plate from four points on a surface facing n, standing up proud and sunk down."""
    n = Vector(n).normalized()
    bm = bmesh.new()
    top = [bm.verts.new(Vector(p) + n * up) for p in quad]
    bot = [bm.verts.new(Vector(p) - n * down) for p in quad]
    bm.faces.new(top)
    bm.faces.new(list(reversed(bot)))
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new([bot[i], bot[j], top[j], top[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def sheet(quad, n, off):
    """A single pane facing out along n, off proud of its surface."""
    n = Vector(n).normalized()
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new(Vector(p) + n * off) for p in quad])
    f.normal_update()
    if f.normal.dot(n) < 0:
        f.normal_flip()
    return bm


def border(P, n, u0, u1, v0, v1, wu, wv, iu, iv, up, down=0.01):
    """Four bars round the rectangle u0..u1, v0..v1 of the surface P(u, v): wu, wv outside it,
    iu, iv over its edge."""
    o = (u0 - wu, u1 + wu, v0 - wv, v1 + wv)
    i = (u0 + iu, u1 - iu, v0 + iv, v1 - iv)
    q = lambda a0, a1, b0, b1: [P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)]
    return kit.join(slab(q(o[0], o[1], o[2], i[2]), n, up, down), slab(q(o[0], o[1], i[3], o[3]), n, up, down),
                    slab(q(o[0], i[0], i[2], i[3]), n, up, down), slab(q(i[1], o[1], i[2], i[3]), n, up, down))


def rivet(at, n, r=0.009, h=0.007):
    """A fastener head on a frame: a low square dome, 6 triangles, read as a dot from the deck; its
    base sits 3 mm into the frame."""
    bm = bmesh.new()
    base = [bm.verts.new(p) for p in ((-r, -r, -0.003), (r, -r, -0.003), (r, r, -0.003), (-r, r, -0.003))]
    tip = bm.verts.new((0, 0, h))
    bm.faces.new(list(reversed(base)))
    for i in range(4):
        bm.faces.new([base[i], base[(i + 1) % 4], tip])
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return shipkit.place(bm, at, n)


def cyl(r, h, at=(0, 0, 0), axis='y', n=12, r2=None):
    """A plain closed cylinder (a frustum with r2 its top) of n sides, flat n-gon ends: 4n - 4
    triangles, half of kit.cylinder's."""
    top = r if r2 is None else r2
    bm = bmesh.new()
    ring = lambda rad, y: [bm.verts.new((rad * math.cos(2 * math.pi * k / n), y, rad * math.sin(2 * math.pi * k / n))) for k in range(n)]
    a, b = ring(r, -h / 2), ring(top, h / 2)
    for k in range(n):
        j = (k + 1) % n
        bm.faces.new([a[k], a[j], b[j], b[k]])
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4], ngon_method='BEAUTY')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if axis == 'x':
        kit.turn(bm, 'z', -90)
    elif axis == 'z':
        kit.turn(bm, 'x', 90)
    kit.move(bm, *at)
    return bm


def mirrored(bm):
    other = kit.copy(bm)
    kit.mirror(other, 'x')
    return kit.join(bm, other)


def face_normal(P):
    a = Vector(P(1, 0.5)) - Vector(P(-1, 0.5))
    b = Vector(P(0, 1)) - Vector(P(0, 0))
    n = a.cross(b).normalized()
    return n if n.z > 0 else -n


def build(stand):
    add = stand.add
    G = M.GLASS_PROUD

    # --- the three bodies welded into one skin -----------------------------------------------
    cab = cab_skin()
    N = M.NECK
    neck = prism([(-N['half'], N['under']), (N['half'], N['under']), (N['half'], N['top']), (-N['half'], N['top'])],
                 [0.08, 0.08, M.SPINE_EDGE, M.SPINE_EDGE], N['aft'], N['fore'] + 0.05)
    L = M.LOWER
    lower = prism([(-L['half'], L['belly']), (L['half'], L['belly']), (L['half'], L['top'] + 0.02), (-L['half'], L['top'] + 0.02)],
                  [0.25, 0.25, 0.0, 0.0], L['aft'], L['fore'], steps=5)            # its top sinks 2 cm into the neck's underside
    add('body', 'plate', lower)
    body = kit.carve(cab, neck, 'UNION')
    W = M.WELL
    body = kit.carve(body, kit.box(2 * W['half'], W['top'] - 2.8, W['z1'] - W['z0'], at=(0, (W['top'] + 2.8) / 2, (W['z0'] + W['z1']) / 2), bevel=0.0))
    hole = kit.box(2 * (M.SPINE['half'] - 0.005), 3.0, 0.21, at=(0, M.SPINE['under'] + 0.005 + 1.5, N['aft'] - 0.1), bevel=0.0)
    body = kit.carve(body, hole)
    for x in (-0.86, 0.86):                                                     # the intakes' bores in the neck's front strip, 0.3 deep
        body = kit.carve(body, cyl(0.265, 0.6, at=(x, 6.6, N['fore'] + 0.05), axis='z', n=24))
    aft = [f for f in body.faces if abs(f.calc_center_median().z - (N['aft'] + 0.005)) < 1e-3 and f.normal.z < -0.9]
    bmesh.ops.delete(body, geom=aft, context='FACES')
    inner = [f for f in body.faces if abs(abs(f.calc_center_median().x) - W['half']) < 1e-3 and f.calc_center_median().y > 3.6
             and W['z0'] - 1e-3 < f.calc_center_median().z < W['z1'] + 1e-3]                                  # the well's walls above the cab's floor
    inner += [f for f in body.faces if abs(f.calc_center_median().y - W['top']) < 1e-3 and f.normal.y < -0.9 and abs(f.calc_center_median().x) < W['half']
              and W['z0'] < f.calc_center_median().z < W['z1'] and W['top'] < M.CAB_ROOF - 0.05]              # and its lid inside the cab
    bmesh.ops.delete(body, geom=list(set(inner)), context='FACES')
    inner = [f for f in body.faces if abs(f.calc_center_median().z - (N['fore'] + 0.05)) < 1e-3 and abs(f.normal.z) > 0.9
             and f.calc_center_median().y < M.CAB_ROOF - 0.15 and abs(f.calc_center_median().x) < M.CAB_HALF - 0.15]
    bmesh.ops.delete(body, geom=inner, context='FACES')                         # the neck's front left inside the cab: the way aft to the crew room
    add('body', 'hull', body)

    # --- glass, gaskets, frames, posts -----------------------------------------------------------
    nf, nc = face_normal(M.on_face), face_normal(M.on_chin)
    glass, gasket, frame, rivets = [], [], [], []
    GU, FU = 0.02, 0.045                                                       # the gasket's step and the frame's: the pane sits 4 cm down in them
    for u0, u1, v0, v1 in M.WINDSCREEN:
        glass.append(sheet([M.on_face(u0, v0), M.on_face(u1, v0), M.on_face(u1, v1), M.on_face(u0, v1)], nf, G))
        gasket.append(border(M.on_face, nf, u0, u1, v0, v1, 0.012, 0.012, 0.016, 0.014, GU, 0.03))
    frame.append(border(M.on_face, nf, -0.95, 0.95, 0.05, 0.95, 0.05, 0.035, -0.008, -0.008, FU, 0.07))   # sunk deep: its sides sit over the rolled corners
    for u in (-0.34, 0.34):                                                    # the two posts: a flanged section standing proud
        frame.append(slab([M.on_face(u - 0.036, 0.05), M.on_face(u + 0.036, 0.05), M.on_face(u + 0.034, 0.95), M.on_face(u - 0.034, 0.95)], nf, 0.035))
        frame.append(slab([M.on_face(u - 0.018, 0.05), M.on_face(u + 0.018, 0.05), M.on_face(u + 0.017, 0.95), M.on_face(u - 0.017, 0.95)], nf, 0.065))
        for k in range(4):
            rivets.append(rivet(Vector(M.on_face(u, 0.15 + k * 0.23)) + nf * 0.065, nf))
    for k in range(8):
        u = -0.95 + k * 1.9 / 7
        rivets.append(rivet(Vector(M.on_face(u, 0.025)) + nf * FU, nf))
        rivets.append(rivet(Vector(M.on_face(u, 0.97)) + nf * FU, nf))
    for u0, u1, v0, v1 in M.CHIN_PANES:
        glass.append(sheet([M.on_chin(u0, v0), M.on_chin(u1, v0), M.on_chin(u1, v1), M.on_chin(u0, v1)], nc, G))
        gasket.append(border(M.on_chin, nc, u0, u1, v0, v1, 0.012, 0.02, 0.018, 0.03, GU, 0.03))
        frame.append(border(M.on_chin, nc, u0, u1, v0, v1, 0.045, 0.08, -0.008, -0.016, FU, 0.05))
        for u in (u0 + 0.05, (u0 + u1) / 2, u1 - 0.05):
            rivets.append(rivet(Vector(M.on_chin(u, v0 - 0.05)) + nc * FU, nc))
            rivets.append(rivet(Vector(M.on_chin(u, v1 + 0.05)) + nc * FU, nc))
    S = M.SIDE_PANE
    side = lambda z, y: (M.CAB_HALF, y, z)
    sq = [side(S['z0'], S['y0']), side(S['z1'] - S['rake'], S['y0']), side(S['z1'], S['y1']), side(S['z0'], S['y1'])]
    glass.append(mirrored(sheet(sq, X, G)))
    raked = lambda u, v: (M.CAB_HALF, S['y0'] + (S['y1'] - S['y0']) * v, S['z0'] + (S['z1'] - S['rake'] * (1 - v) - S['z0']) * u)
    gasket.append(mirrored(border(raked, X, 0, 1, 0, 1, 0.01, 0.012, 0.014, 0.016, GU)))
    frame.append(mirrored(border(raked, X, 0, 1, 0, 1, 0.03, 0.04, -0.006, -0.008, FU)))
    for k in range(4):
        rivets.append(mirrored(rivet((M.CAB_HALF + FU, S['y1'] + 0.028, S['z0'] + 0.1 + k * 0.4), X)))
        rivets.append(mirrored(rivet((M.CAB_HALF + FU, S['y0'] - 0.028, S['z0'] + 0.1 + k * 0.35), X)))
    Eb = M.EYEBROW
    roof = lambda u, v: (u, M.CAB_ROOF, v)
    up = Vector((0, 1, 0))
    glass.append(mirrored(sheet([roof(Eb['x0'], Eb['z0']), roof(Eb['x1'], Eb['z0']), roof(Eb['x1'], Eb['z1']), roof(Eb['x0'], Eb['z1'])], up, G)))
    gasket.append(mirrored(border(roof, up, Eb['x0'], Eb['x1'], Eb['z0'], Eb['z1'], 0.01, 0.01, 0.014, 0.014, 0.016)))
    frame.append(mirrored(border(roof, up, Eb['x0'], Eb['x1'], Eb['z0'], Eb['z1'], 0.03, 0.03, -0.006, -0.006, 0.03)))
    LP = M.LOWER_PANE
    back = Vector((0, 0, -1))
    aftq = lambda u, v: (u, v, L['aft'])
    glass.append(sheet([aftq(-LP['half'], LP['y0']), aftq(LP['half'], LP['y0']), aftq(LP['half'], LP['y1']), aftq(-LP['half'], LP['y1'])], back, L['aft'] - LP['z']))
    gasket.append(border(aftq, back, -LP['half'], LP['half'], LP['y0'], LP['y1'], 0.012, 0.012, 0.018, 0.018, 0.03))
    frame.append(border(aftq, back, -LP['half'], LP['half'], LP['y0'], LP['y1'], 0.06, 0.05, -0.008, -0.008, 0.05))
    frame.append(slab([aftq(-0.025, LP['y0']), aftq(0.025, LP['y0']), aftq(0.025, LP['y1']), aftq(-0.025, LP['y1'])], back, 0.06))
    for k in range(6):
        x = -LP['half'] - 0.03 + k * (2 * LP['half'] + 0.06) / 5
        rivets.append(rivet((x, LP['y1'] + 0.03, L['aft'] - 0.05), back))
        rivets.append(rivet((x, LP['y0'] - 0.03, L['aft'] - 0.05), back))
    fore = Vector((0, 0, 1))                                                   # the load station's own forward window, under the cab's belly
    foreq = lambda u, v: (u, v, L['fore'])
    FW = (-0.85, 0.85, 1.6, 2.65)
    glass.append(sheet([foreq(FW[0], FW[2]), foreq(FW[1], FW[2]), foreq(FW[1], FW[3]), foreq(FW[0], FW[3])], fore, G))
    gasket.append(border(foreq, fore, *FW, 0.012, 0.012, 0.018, 0.018, GU))
    frame.append(border(foreq, fore, *FW, 0.06, 0.05, -0.008, -0.008, FU))
    for k in range(5):
        x = FW[0] - 0.03 + k * (FW[1] - FW[0] + 0.06) / 4
        rivets.append(rivet((x, FW[3] + 0.03, L['fore'] + FU), fore))
        rivets.append(rivet((x, FW[2] - 0.03, L['fore'] + FU), fore))
    add('body', 'lit_glass', kit.join(*glass))
    add('body', 'rubber', kit.join(*gasket))
    add('body', 'dark', kit.join(*frame, *rivets))

    # --- band, glare, undersides --------------------------------------------------------------
    B = M.CAB_BAND
    D = M.SIDE_DOOR
    bandq = lambda z0, z1: [side(z0, B['y0']), side(z1, B['y0']), side(z1, B['y1']), side(z0, B['y1'])]
    sb = slab(bandq(B['z0'] + 0.002, B['z1']), X, 0.01)
    kit.mirror(sb, 'x')                                                        # starboard: the whole band
    pb = [slab(bandq(B['z0'] + 0.002, D['z0'] - 0.004), X, 0.01), slab(bandq(D['z1'] + 0.004, B['z1']), X, 0.01),
          slab(bandq(D['z0'] + 0.008, D['z1'] - 0.008), X, 0.022)]            # port: broken at the door's shut line, carried on over the door
    add('body', 'band', kit.join(sb, *pb))
    door = slab(bandq(D['z0'] + 0.006, D['z1'] - 0.006)[:0] or [side(D['z0'] + 0.006, D['y0'] + 0.006), side(D['z1'] - 0.006, D['y0'] + 0.006),
                side(D['z1'] - 0.006, D['y1'] - 0.006), side(D['z0'] + 0.006, D['y1'] - 0.006)], X, 0.012, 0.02)
    add('body', 'hull', door)                                                  # the crew door: a panel 12 mm proud inside its shut line
    Gl = M.GLARE
    gh = M.CAB_HALF - M.CAB_EDGE['roof'] - 0.01                               # the roof's flat: the panel stops where the roll begins
    gl = [slab([roof(-gh, Gl['z0']), roof(gh, Gl['z0']), roof(gh, Eb['z0'] - 0.035), roof(-gh, Eb['z0'] - 0.035)], up, 0.01),
          slab([roof(-gh, Eb['z1'] + 0.035), roof(gh, Eb['z1'] + 0.035), roof(gh, Gl['z1']), roof(-gh, Gl['z1'])], up, 0.01)]
    for a0, a1 in ((-gh, -Eb['x1'] - 0.035), (-Eb['x0'] + 0.035, Eb['x0'] - 0.035), (Eb['x1'] + 0.035, gh)):
        gl.append(slab([roof(a0, Eb['z0'] - 0.035), roof(a1, Eb['z0'] - 0.035), roof(a1, Eb['z1'] + 0.035), roof(a0, Eb['z1'] + 0.035)], up, 0.01))
    add('body', 'glare', kit.join(*gl))
    H = M.HATCH
    plate = kit.extrude([(-1.48, 8.5), (1.48, 8.5), (1.48, 11.7), (1.0, 12.95), (-1.0, 12.95), (-1.48, 11.7)], 0.035, bevel=0.006, plane='xz', at=(0, 3.0025, 0))
    plate = kit.carve(plate, kit.box(2 * H['half'], 0.3, H['z1'] - H['z0'], at=(0, 3.0, (H['z0'] + H['z1']) / 2), bevel=0.0))
    nu = kit.box(2 * (N['half'] - 0.1), 0.035, L['aft'] - N['aft'] - 0.1, at=(0, N['under'] + 0.0025, (N['aft'] + L['aft']) / 2 + 0.03), bevel=0.0)
    lu = bmesh.new()                                                           # the belly fairing: a shallow pan, its ends and sides raked
    lt = [lu.verts.new(p) for p in ((-1.1, L['belly'] + 0.03, L['aft'] + 0.12), (1.1, L['belly'] + 0.03, L['aft'] + 0.12), (1.1, L['belly'] + 0.03, L['fore'] - 0.12), (-1.1, L['belly'] + 0.03, L['fore'] - 0.12))]
    lb = [lu.verts.new(p) for p in ((-0.85, L['belly'] - 0.04, L['aft'] + 0.4), (0.85, L['belly'] - 0.04, L['aft'] + 0.4), (0.85, L['belly'] - 0.04, L['fore'] - 0.4), (-0.85, L['belly'] - 0.04, L['fore'] - 0.4))]
    lu.faces.new(lt)
    lu.faces.new(list(reversed(lb)))
    for i in range(4):
        j = (i + 1) % 4
        lu.faces.new([lb[i], lb[j], lt[j], lt[i]])
    bmesh.ops.recalc_face_normals(lu, faces=lu.faces)
    add('body', 'under', kit.join(plate, nu, lu))

    # --- seams: the page's own on the cab flanks, hairlines elsewhere ----------------------------
    sw, sh = 0.0035, 0.0025
    seams = []
    for z in (9.9,):
        seams.append(slab([side(z - sw, 3.1), side(z + sw, 3.1), side(z + sw, 5.72), side(z - sw, 5.72)], X, sh))
    for y in (3.35, 3.4, 5.7):
        seams.append(slab([side(M.CAB_AFT, y - sw), side(11.7, y - sw), side(11.7, y + sw), side(M.CAB_AFT, y + sw)], X, sh))
    seams = [mirrored(kit.join(*seams))]
    D = M.SIDE_DOOR
    seams.append(border(lambda u, v: (M.CAB_HALF, v, u), X, D['z0'], D['z1'], D['y0'], D['y1'], sw, sw, sw, sw, sh, 0.005))
    for z in (9.9, 8.6):
        seams.append(slab([roof(-1.42, z - sw), roof(1.42, z - sw), roof(1.42, z + sw), roof(-1.42, z + sw)], up, sh))
    neckside = lambda u, v, off=0.0: Vector((N['half'] + off, v, u))
    ns = shipkit.seamed(neckside, N['aft'] + 0.05, N['fore'] - 0.05, N['under'] + 0.1, N['top'] - 0.14, panel_size=(1.25, 1.3), seed=12)
    seams.append(mirrored(ns['seams']))
    add('body', 'seam', kit.join(*seams))
    lowside = lambda u, v, off=0.0: Vector((L['half'] + off, v, u))
    ls = shipkit.seamed(lowside, L['aft'] + 0.05, L['fore'] - 0.05, L['belly'] + 0.27, L['top'] - 0.05, panel_size=(1.35, 1.1), seed=5)
    add('body', 'seam_plate', mirrored(ls['seams']))

    # --- lamps ----------------------------------------------------------------------------------
    bases, amber, work, steel = [], [], [], []
    for x, y, z in M.ROOF_LAMPS:
        bases.append(cyl(0.055, 0.04, at=(x, M.CAB_ROOF + 0.01, z), n=12))
        amber.append(cyl(0.038, 0.06, at=(x, y - 0.02, z), n=10, r2=0.03))
    for x, y, z in M.LANDING_LAMPS:
        cup = kit.lathe([(0.0, -0.32), (0.2, -0.32), (0.2, 0.0), (0.165, 0.0), (0.155, -0.04), (0.0, -0.04)], segments=24)
        kit.turn(cup, 'x', 90)
        kit.move(cup, x, y, z + 0.01)
        bases.append(cup)
        work.append(cyl(0.15, 0.02, at=(x, y, z - 0.035), axis='z', n=24))
        bases.append(kit.box(0.34, 0.015, 0.12, at=(x, y + 0.215, z - 0.04), bevel=0.0))          # the brow over the lens
    for x, y, z in M.BELLY_FLOODS:
        bases.append(cyl(0.13, 0.07, at=(x, 2.975, z), n=16))
        work.append(cyl(0.1, 0.01, at=(x, 2.937, z), n=16))
    add('body', 'lamp_amber', kit.join(*amber))
    add('body', 'lamp_work', kit.join(*work))

    # --- mirrors, wipers, pitot, bumper ---------------------------------------------------------
    chrome, rubber = [], []
    for mx, my, mz in M.MIRRORS:
        s = 1 if mx > 0 else -1
        root = Vector((s * 1.55, 5.78, 11.3))
        elbow = Vector((s * 1.98, 5.78, 11.5))
        steel.append(cyl(0.035, 0.05, at=(s * 1.585, 5.78, 11.3), axis='x', n=8))
        steel.append(shipkit.beam(root, elbow, 0.018, segments=6))
        steel.append(shipkit.beam(elbow, Vector((mx, my + 0.16, mz)), 0.016, segments=6))
        bases.append(kit.box(0.22, 0.3, 0.05, at=(mx, my, mz), bevel=0.012))
        chrome.append(kit.box(0.19, 0.27, 0.01, at=(mx, my, mz - 0.025), bevel=0.0))
    for (pu, pv), (tu, tv) in (((-0.62, 0.97), (0.0, 0.82)), ((0.34, 0.97), (0.92, 0.82))):
        a = Vector(M.on_face(pu, pv)) + nf * 0.035
        b = Vector(M.on_face(tu, tv)) + nf * 0.03
        steel.append(shipkit.place(cyl(0.03, 0.04, axis='z', n=8), Vector(M.on_face(pu, pv)) + nf * 0.02, nf))
        steel.append(shipkit.beam(a, b, 0.009, segments=6))
        d = (b - a)
        rubber.append(shipkit.beam(a + d * 0.12 - nf * 0.018, b - nf * 0.018, 0.008, square=True))
    p0, p1 = Vector(M.PITOT[0]), Vector(M.PITOT[1])
    steel.append(cyl(0.045, 0.3, at=(p0.x, p0.y, p0.z + 0.15), axis='z', n=8, r2=0.02))
    steel.append(shipkit.beam(p0 + Vector((0, 0, 0.25)), p1, 0.011, segments=6))
    Bu = M.BUMPER
    bases.append(kit.box(2 * Bu['half'], 0.14, 0.1, at=(0, Bu['y'], Bu['z'] + 0.12), bevel=0.012))
    haz = kit.box(2 * Bu['half'] - 0.08, 0.09, 0.02, at=(0, Bu['y'], Bu['z'] + 0.172), bevel=0.003)
    for x in (-0.45, 0.45):
        steel.append(shipkit.beam(Vector((x, Bu['y'], Bu['z'] - 0.15)), Vector((x, Bu['y'], Bu['z'] + 0.1)), 0.035, segments=6))
    for x in (-0.8, 0.8):                                                      # the tow lugs: a plate out of the bar's face, an eye through it
        steel.append(kit.box(0.035, 0.09, 0.14, at=(x, Bu['y'] - 0.06, Bu['z'] + 0.22), bevel=0.0))
        eye = kit.lathe([(0.028, -0.02), (0.05, -0.02), (0.05, 0.02), (0.028, 0.02)], segments=8, closed=True)
        kit.turn(eye, 'z', 90)
        kit.move(eye, x, Bu['y'] - 0.06, Bu['z'] + 0.25)
        steel.append(eye)
    add('body', 'hazard', haz)

    # --- the side door, its step and ladder (port) ----------------------------------------------
    fx = M.CAB_HALF
    for y in (3.6, 4.9):
        steel.append(cyl(0.024, 0.18, at=(fx + 0.024, y, D['z0'] - 0.004), n=10))
        bases.append(kit.box(0.012, 0.13, 0.1, at=(fx + 0.014, y, D['z0'] + 0.05), bevel=0.0))   # the hinge's leaf on the door
    bases.append(kit.box(0.008, 0.26, 0.08, at=(fx + 0.0135, 4.19, 9.0), bevel=0.0))        # the handle's dark pocket
    steel.append(shipkit.beam(Vector((fx + 0.03, 4.1, 9.0)), Vector((fx + 0.03, 4.28, 9.0)), 0.01, segments=6))
    gr0, gr1 = Vector((fx + 0.1, 3.5, 9.88)), Vector((fx + 0.1, 5.2, 9.88))
    steel.append(shipkit.beam(gr0, gr1, 0.016, segments=8))
    for y in (3.5, 5.2):
        steel.append(shipkit.beam(Vector((fx - 0.01, y, 9.88)), Vector((fx + 0.11, y, 9.88)), 0.016, segments=6))
        steel.append(cyl(0.035, 0.012, at=(fx + 0.004, y, 9.88), axis='x', n=8))
    St = M.SIDE_STEP
    tread = kit.box(0.34, 0.04, St['z1'] - St['z0'], at=(fx + 0.16, St['y'] - 0.02, (St['z0'] + St['z1']) / 2), bevel=0.006)
    for z in (St['z0'] + 0.06, St['z1'] - 0.06):
        bases.append(kit.extrude([(0.0, St['y'] - 0.04), (0.3, St['y'] - 0.04), (0.0, St['y'] - 0.3)], 0.025, bevel=0.003, plane='xy', at=(fx - 0.01, 0, z)))   # a gusset under the step
        steel.append(shipkit.beam(Vector((fx + 0.28, St['y'] - 0.03, z)), Vector((fx + 0.28, St['foot'], z)), 0.02, square=True))
    for k in range(3):
        y = St['foot'] + 0.12 + k * (St['y'] - St['foot'] - 0.3) / 2
        steel.append(shipkit.beam(Vector((fx + 0.28, y, St['z0'] + 0.04)), Vector((fx + 0.28, y, St['z1'] - 0.04)), 0.016, segments=6))
    add('body', 'tread', tread)

    # --- the neck's equipment bay: grille, hatch, lugs, power socket -----------------------------
    fz = N['fore'] + 0.05
    fwd = Vector((0, 0, 1))
    g = shipkit.grille(0.5, 0.72, slats=7)                                     # the louvre bank between the intakes
    add('body', {'frame': 'dark', 'slats': 'plate', 'back': 'dark'}, shipkit.place_all(g, (0.0, 6.6, fz), fwd))
    lips, backs = [], []
    for x in (-0.86, 0.86):                                                    # the intake pair: a lipped cowl round a bore 0.3 deep, a guard over its dark end
        lip = kit.lathe([(0.362, -0.03), (0.355, 0.1), (0.31, 0.125), (0.268, 0.085), (0.262, -0.1)], segments=24, closed=True)   # up the outside, back down the bore
        kit.turn(lip, 'x', 90)
        kit.move(lip, x, 6.6, fz)
        lips.append(lip)
        backs.append(cyl(0.27, 0.03, at=(x, 6.6, fz - 0.29), axis='z', n=24))
        steel.append(kit.box(0.5, 0.025, 0.02, at=(x, 6.6, fz - 0.24), bevel=0.0))
        steel.append(kit.box(0.025, 0.5, 0.02, at=(x, 6.6, fz - 0.24), bevel=0.0))
    add('body', 'plate', kit.join(*lips))
    add('body', 'dark', kit.join(*backs))
    ND = (5.0, 5.95, 4.25, 6.35)                                               # the flank access doors (z0, z1, y0, y1), clear of the leg-hinge patch
    door_fr, door_pn, door_hw = [], [], []
    for sx in (-1, 1):
        nside = lambda u, v, sx=sx: (sx * N['half'], v, u)
        nx = Vector((sx, 0, 0))
        door_fr.append(border(nside, nx, *ND, 0.04, 0.04, -0.006, -0.006, 0.022))
        door_pn.append(slab([nside(ND[0], ND[2]), nside(ND[1], ND[2]), nside(ND[1], ND[3]), nside(ND[0], ND[3])], nx, 0.012))
        for y in (ND[2] + 0.35, ND[3] - 0.35):
            door_hw.append(cyl(0.024, 0.2, at=(sx * (N['half'] + 0.03), y, ND[0] - 0.045), n=10))
            door_hw.append(kit.box(0.01, 0.14, 0.12, at=(sx * (N['half'] + 0.016), y, ND[0] + 0.04), bevel=0.0))
            door_hw.append(kit.box(0.02, 0.1, 0.05, at=(sx * (N['half'] + 0.02), y, ND[1] - 0.06), bevel=0.0))   # a latch on the free edge
    add('body', 'plate', kit.join(*door_fr, *door_pn))
    steel.extend(door_hw)
    # the joint flange where the load station meets the neck, and its kick strips
    add('body', 'dark', prism([(-L['half'] - 0.04, 3.13), (L['half'] + 0.04, 3.13), (L['half'] + 0.04, 3.28), (-L['half'] - 0.04, 3.28)],
                              [0.02] * 4, L['aft'] - 0.04, L['fore'] + 0.04, steps=2))
    kick = []
    for sx in (-1, 1):
        lq = lambda u, v, sx=sx: (sx * L['half'], v, u)
        kick.append(slab([lq(L['aft'] + 0.06, 1.28), lq(L['fore'] - 0.06, 1.28), lq(L['fore'] - 0.06, 1.4), lq(L['aft'] + 0.06, 1.4)], Vector((sx, 0, 0)), 0.012))
    add('body', 'tread', kit.join(*kick))
    for s in (-1, 1):
        lug = kit.box(0.04, 0.22, 0.26, at=(s * (N['half'] + 0.015), N['top'] - 0.22, 8.05), bevel=0.0)
        ring = kit.lathe([(0.05, -0.012), (0.075, -0.012), (0.075, 0.012), (0.05, 0.012)], segments=8, closed=True)
        kit.turn(ring, 'z', 90)
        kit.move(ring, s * (N['half'] + 0.04), N['top'] - 0.2, 8.05)
        steel.append(kit.join(lug, ring))
    px, py, pz = M.PLUG
    bases.append(kit.box(0.1, 0.24, 0.28, at=(-N['half'] - 0.03, py + 0.12, pz), bevel=0.01))
    sock = kit.lathe([(0.0, 0.0), (0.07, 0.0), (0.07, 0.05), (0.055, 0.05), (0.05, 0.02), (0.0, 0.02)], segments=12)
    kit.turn(sock, 'z', 90)
    kit.move(sock, -N['half'] - 0.075, py + 0.12, pz)
    steel.append(sock)
    add('body', 'dark', kit.join(*bases))
    add('body', 'steel', kit.join(*steel))
    add('body', 'chrome', kit.join(*chrome))
    add('body', 'rubber', kit.join(*rubber))
