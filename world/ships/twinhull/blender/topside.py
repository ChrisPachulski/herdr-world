"""The Twinhull's topside: the crew pod on the bridge's roof with its clear bubble canopy, and the
two tall fins on the hulls' sterns, all on node 'body'.

Frame: the contract's (+z the nose, +y up, +x port). The pod's skin is built from M.pod_point
rings (a hollow shell 5 cm thick, so the page's flight deck fits inside it), the canopy a single
outward skin of the same surface over M.CANOPY_SILL and forward of M.CANOPY_AFT, cut on the sill's
level line. The fins are lofted symmetric airfoil sections with a root fillet and a rounded tip.

For the page:
- TWINHULL, each side of the pod: middle (+-1.612, 6.02, 0.25), 2.2 long by 0.31 high, facing
  +-x: left clear (no seam, rivet or fitting crosses it).
- TW-21, both faces of each fin: middle (+-5.02, 6.5, -6.9), 1.05 long by 0.33 high, facing +-x:
  left clear.
- The canopy ('glass') is one outward skin: the seat, panel and pedestal stand under it; the
  lining ('lining') is 0.08 inside the skin under the sill and the floor ('carpet') at y 5.56.
- Nav lamp housings ('bezel') under M.NAV port[0] and starboard[0]: the lamp itself is the page's.
"""
import math

import bmesh
from mathutils import Vector

import kit
import measures as M

P = M.POD_POWER
SKIN = 0.05                                                            # the pod's shell, outer skin to inner face


def S(a, z, off=0.0):
    """The pod's skin at (a, z), raised off along (roughly) its normal."""
    half, top = M.pod_at(z)
    h, t = max(0.002, half + off), top + off
    c, s = math.cos(math.pi * a), math.sin(math.pi * a)
    return Vector((h * math.copysign(abs(c) ** P, c), M.ROOF + (t - M.ROOF) * abs(s) ** P, z))


def a_at_y(z, y):
    """The a (port side, under 0.5) where the skin at z stands y high."""
    top = M.pod_at(z)[1]
    if top <= y:
        return 0.5
    return math.asin(min(1.0, ((y - M.ROOF) / (top - M.ROOF)) ** (1.0 / P))) / math.pi


def sill(z):
    return a_at_y(z, M.CANOPY_SILL)


def glare_lo(z):
    return a_at_y(z, M.GLARE[1])


def _zend():
    lo, hi = 4.8, 6.45
    for _ in range(40):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if M.pod_at(mid)[1] > M.CANOPY_SILL else (lo, mid)
    return lo


ZEND = _zend()                                                         # forward of here the top is under the sill: no glass


def rings():
    zs = []
    z = -2.0
    while z < 5.7 - 1e-6:
        zs.append(z)
        z += 0.3
    z = 5.7
    while z < 6.45 - 1e-6:
        zs.append(z)
        z += 0.1
    zs += [6.45, M.CANOPY_AFT, 4.8, M.GLARE[0], ZEND]
    zs.sort()
    out = []
    for z in zs:
        if out and z - out[-1] < 0.05:
            keep = (M.CANOPY_AFT, 4.8, M.GLARE[0], ZEND, 6.45)
            if z in keep and out[-1] in keep:
                out.append(z)                                          # ZEND and 6.45 lie under 0.05 apart: keep both
            elif z in keep:
                out[-1] = z
            continue
        out.append(z)
    return out


Z = rings()


def zrange(z0, z1):
    return [z for z in Z if z0 - 1e-6 <= z <= z1 + 1e-6]


def grid_faces(bm, grid, flip=False):
    out = []
    for i in range(len(grid) - 1):
        for j in range(len(grid[i]) - 1):
            q = (grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j])
            out.append(bm.faces.new(q[::-1] if flip else q))
    return out


def facing(faces, out=True):
    """Turns each face of a skin to face away from (out) or toward the pod's axis."""
    for f in faces:
        f.normal_update()
        c = f.calc_center_median()
        d = Vector((c.x, c.y - M.ROOF + 0.3, 0.0))
        if (f.normal.dot(d) < 0) == out:
            f.normal_flip()


def patch(zs, a0, a1, na, outer=0.0, inner=-SKIN, single=False, coarse=1, flip=False, zcoarse=None):
    """A piece of the pod's skin between a0(z) and a1(z) over the rings zs: a closed shell between
    the offsets outer and inner (the inner face on every coarse-th ring and column, which nobody
    sees close), or (single) one skin, facing out or (flip) in."""
    bm = bmesh.new()
    pt = lambda z, j, off: bm.verts.new(S(a0(z) + (a1(z) - a0(z)) * j / na, z, off))
    o = [[pt(z, j, outer) for j in range(na + 1)] for z in zs]
    skin = grid_faces(bm, o, flip=flip)
    if not single:
        ci = sorted(set(list(range(0, na + 1, coarse)) + [na]))
        zc = coarse if zcoarse is None else zcoarse
        ri = sorted(set(list(range(0, len(zs), zc)) + [len(zs) - 1]))
        n = {(i, j): pt(zs[i], j, inner) for i in ri for j in ci}
        lining = grid_faces(bm, [[n[(i, j)] for j in ci] for i in ri], flip=True)
        chains = [([(0, j) for j in range(na + 1)], ci, lambda k: (0, k)),
                  ([(i, na) for i in range(len(zs))], ri, lambda k: (k, na)),
                  ([(len(zs) - 1, j) for j in range(na + 1)], ci, lambda k: (len(zs) - 1, k)),
                  ([(i, 0) for i in range(len(zs))], ri, lambda k: (k, 0))]
        for chain, keys, key in chains:
            for k0, k1 in zip(keys, keys[1:]):
                a, b = n[key(k0)], n[key(k1)]
                outs = [o[i][j] for i, j in chain[k0:k1 + 1]]
                for p, q in zip(outs, outs[1:]):
                    bm.faces.new((p, q, a))
                bm.faces.new((outs[-1], b, a))
    if not single:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        facing(lining, out=False)
    facing(skin, out=not flip)
    return bm


def mirror_a(f):
    return lambda z: 1.0 - f(z)


def const(v):
    return lambda z: v


def pod_skin(stand):
    aft = [-2.0, -1.6, -0.4, 0.8, 2.0, 2.15, M.CANOPY_AFT]                   # the section hardly changes from -1.6 to 2.0
    body = patch(aft, const(0.0), const(1.0), 36, coarse=4, zcoarse=1)  # the inner face on every ring: a chord over the aft taper sags into the room
    for z in M.POD_PORTS['z']:
        for side in (0, 1):
            at, n = port_at(z, side)
            cut = kit.cylinder(M.POD_PORTS['r'] + 0.004, 0.08, at=(0, 0.02, 0), segments=24, bevel=0.0)
            body = kit.carve(body, _aim(cut, n, at))
    stand.add('body', 'pod', body)
    mid = zrange(M.CANOPY_AFT, M.GLARE[0])
    fore = zrange(M.GLARE[0], 6.45)
    for lo, hi in ((const(0.0), sill), (mirror_a(sill), const(1.0))):
        stand.add('body', 'pod', patch(mid, lo, hi, 4, coarse=2))
    for lo, hi in ((const(0.0), glare_lo), (mirror_a(glare_lo), const(1.0))):
        stand.add('body', 'pod', patch(fore, lo, hi, 2, coarse=2))
    for lo, hi in ((glare_lo, sill), (mirror_a(sill), mirror_a(glare_lo))):
        stand.add('body', 'glare', patch(fore, lo, hi, 4, coarse=4))
    glass = zrange(M.CANOPY_AFT, ZEND)
    gl = patch(glass, sill, mirror_a(sill), 16, single=True)
    for f in gl.faces:                                                 # the glass's front fan closes nearly square to the axis:
        c = f.calc_center_median()                                     # orient it from a point inside the pod, not from the axis
        if c.z > 6.0 and f.normal.dot(c - Vector((0.0, 5.9, 6.0))) < 0:
            f.normal_flip()
    stand.add('body', 'glass', gl)
    stand.add('body', 'glare', nose_cap())
    stand.add('body', 'glare', belly())
    probes = []
    for sx in (1, -1):                                                 # a pitot pair low on the nose
        p = kit.cylinder(0.012, 0.42, at=(sx * 0.28, 5.72, 6.38), axis='z', segments=6, bevel=0.0)
        probes.append(p)
        probes.append(kit.cylinder(0.024, 0.1, at=(sx * 0.28, 5.72, 6.22), axis='z', segments=6, bevel=0.0))
    stand.add('body', 'chrome', kit.join(*probes))
    a0 = 0.12
    ts = [a0 + (1 - 2 * a0) * k / 12 for k in range(13)]
    stand.add('body', 'seam', ribbon(on_line(lambda a: (a, 6.3), ts), w=0.01, h=0.003))  # the nose cap's seam


def nose_cap():
    """A rounded cap forward of z 6.45: the last ring drawn in like a dome to its pole."""
    bm = bmesh.new()
    na = 16
    half, top = M.pod_at(6.45)
    yc = M.ROOF + 0.35 * (top - M.ROOF)
    base = []
    for j in range(na):
        a = j / na * 2
        a = a if a <= 1 else a                                         # 0..2 round the whole section
        c, s = math.cos(math.pi * a), math.sin(math.pi * a)
        if a <= 1:
            p = (half * math.copysign(abs(c) ** P, c), M.ROOF + (top - M.ROOF) * abs(s) ** P)
        else:
            p = (half * math.copysign(abs(c) ** P, c), M.ROOF - 0.03)
        base.append(p)
    rows = [[bm.verts.new((x, y, 6.42)) for x, y in base]]
    for k in range(4):
        ph = (k / 3) * math.pi / 2 * 0.9 if k else 0.0
        z = 6.45 + 0.08 * math.sin(ph)
        rows.append([bm.verts.new((x * math.cos(ph), yc + (y - yc) * math.cos(ph), z)) for x, y in base])
    pole = bm.verts.new((0.0, yc, 6.45 + 0.085))
    for i in range(len(rows) - 1):
        for j in range(na):
            bm.faces.new((rows[i][j], rows[i][(j + 1) % na], rows[i + 1][(j + 1) % na], rows[i + 1][j]))
    for j in range(na):
        bm.faces.new((rows[-1][j], rows[-1][(j + 1) % na], pole))
    bm.faces.new(rows[0][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    centre = Vector((0.0, yc, 6.40))
    for f in bm.faces:
        if f.normal.dot(f.calc_center_median() - centre) < 0:
            f.normal_flip()
    return bm


def belly():
    """The flat underside of the pod where it overhangs the foredeck, forward of z 4.6."""
    bm = bmesh.new()
    zs = [z for z in Z if 4.6 <= z <= 6.45]
    zs = zs[::3] + ([zs[-1]] if (len(zs) - 1) % 3 else [])
    rows = [[bm.verts.new((sx * (M.pod_at(z)[0] - 0.004), y, z)) for sx, y in ((1, M.ROOF - 0.02), (-1, M.ROOF - 0.02), (-1, M.ROOF + 0.03), (1, M.ROOF + 0.03))] for z in zs]
    for i in range(len(rows) - 1):
        for j in range(4):
            bm.faces.new((rows[i][j], rows[i][(j + 1) % 4], rows[i + 1][(j + 1) % 4], rows[i + 1][j]))
    bm.faces.new(rows[0])
    bm.faces.new(rows[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def across(fa, w):
    """A surface for kit.shell() along a line a = fa(z) of the skin: u metres across it, v = z."""
    def at(u, v, off=0.0):
        a = fa(v)
        d = (S(a + 1e-3, v) - S(a, v)).length / 1e-3
        return S(a + u / d, v, off)
    return at


def bar(points, w, h, sink=0.01, cap=True):
    """A flat bar along points [(surface point, normal, across)] w wide and h proud, its top
    edges chamfered, its sides going sink under the skin; open underneath (nothing sees it)."""
    bm = bmesh.new()
    c = min(0.006, w / 4)
    prof = [(-w / 2, -sink), (-w / 2, h - c), (-w / 2 + c, h), (w / 2 - c, h), (w / 2, h - c), (w / 2, -sink)]
    if len(points) > 1:
        prof = [(-w / 2, -sink), (-w / 2 + c, h), (w / 2 - c, h), (w / 2, -sink)]
    rows = [[bm.verts.new(p + n * y + t * x) for x, y in prof] for p, n, t in points]
    for i in range(len(rows) - 1):
        for j in range(len(prof) - 1):
            bm.faces.new((rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]))
    if cap:
        bm.faces.new(rows[0][::-1])
        bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def on_line(f, ts):
    """[(point, normal, across)] along a curve f(t) -> (a, z) of the skin."""
    out = []
    for t in ts:
        a, z = f(t)
        p = S(a, z)
        n = (S(a, z, 0.05) - p).normalized()
        a2, z2 = f(t + 1e-3)
        d = (S(a2, z2) - p).normalized()
        out.append((p, n, d.cross(n).normalized()))
    return out


def head(p, n, t, r=0.012, h=0.006):
    """A bolt head: a low square dome, open underneath where it sinks into the frame."""
    bm = bmesh.new()
    u = n.cross(t).normalized()
    low = [bm.verts.new(p - n * 0.003 + (t * sx + u * sy) * r) for sx, sy in ((1, 0), (0, 1), (-1, 0), (0, -1))]
    tip = bm.verts.new(p + n * h)
    for k in range(4):
        bm.faces.new((low[k], low[(k + 1) % 4], tip))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        if f.normal.dot(n) < 0:
            f.normal_flip()
    return bm


def frames(stand):
    z0, z1 = M.CANOPY_AFT - 0.035, ZEND - 0.1
    n = 18
    zs = [z0 + (z1 - z0) * (1 - math.cos(math.pi / 2 * k / n)) / (1 - math.cos(math.pi / 2)) if False else z0 + (z1 - z0) * k / n for k in range(n + 1)]
    out = []
    for side in (0, 1):
        f = (lambda t: (sill(t), t)) if side == 0 else (lambda t: (1 - sill(t), t))
        stand.add('body', 'frame', bar(on_line(f, zs), 0.09, 0.025))
        z = M.CANOPY_AFT + 0.1
        while z < z1 - 0.06:
            p, nn, t = on_line(f, [z])[0]
            out.append(head(p + nn * 0.025, nn, t))
            z += 0.12
    for zb in M.CANOPY_BOWS:
        a0 = sill(zb) - 0.012
        ts = [a0 + (1 - 2 * a0) * k / 16 for k in range(17)]
        stand.add('body', 'frame', bar(on_line(lambda a: (a, zb), ts), 0.07, 0.025))
    stand.add('body', 'frame', kit.join(*out))


def _aim(bm, n, at):
    """A shape built along +y turned onto direction n and moved to at."""
    q = Vector((0, 1, 0)).rotation_difference(n)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=q.to_matrix())
    bmesh.ops.translate(bm, verts=bm.verts, vec=at)
    return bm


def inside(stand):
    zs = zrange(M.CANOPY_AFT, 6.3)
    for lo, hi in ((const(0.0), sill), (mirror_a(sill), const(1.0))):
        stand.add('body', 'lining', patch(zs[::2] + ([zs[-1]] if len(zs) % 2 == 0 else []), lo, hi, 3, outer=-0.08, single=True, flip=True))
    bm = bmesh.new()
    rows = []
    for z in zrange(M.CANOPY_AFT, 6.2)[::2]:
        h = M.pod_at(z)[0] - 0.15
        if h < 0.05:
            break
        rows.append([bm.verts.new((x, y, z)) for x, y in ((-h, M.POD), (h, M.POD), (h, M.POD + 0.01), (-h, M.POD + 0.01))])
    for i in range(len(rows) - 1):
        for j in range(4):
            bm.faces.new((rows[i][j], rows[i][(j + 1) % 4], rows[i + 1][(j + 1) % 4], rows[i + 1][j]))
    bm.faces.new(rows[0])
    bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    stand.add('body', 'carpet', bm)


def skirt(stand):
    """A concave fillet from the skin at y 5.7 out onto the roof, down both sides and round the aft face."""
    bm = bmesh.new()
    steps = 4
    zs = zrange(-2.0, 4.8)
    zs = zs[::4] + ([zs[-1]] if (len(zs) - 1) % 4 else [])
    for sgn in (1, -1):
        rows = []
        for z in zs:
            half = M.pod_at(z)[0]
            a = a_at_y(z, 5.7)
            x0 = abs(S(a, z).x)
            row = []
            for k in range(steps + 1):
                t = k / steps
                x = x0 + (half + 0.2 - x0) * (1 - math.cos(t * math.pi / 2))
                y = 5.7 - 0.2 * math.sin(t * math.pi / 2)
                row.append((x, y if k < steps else M.ROOF - 0.03))
            row = [(x0 - 0.04, 5.7)] + row + [(x0 - 0.04, M.ROOF - 0.03)]
            rows.append([bm.verts.new((sgn * x, y, z)) for x, y in row])
        for i in range(len(rows) - 1):
            n = len(rows[i])
            for j in range(n):
                bm.faces.new((rows[i][j], rows[i][(j + 1) % n], rows[i + 1][(j + 1) % n], rows[i + 1][j]))
        bm.faces.new(rows[0])
        bm.faces.new(rows[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    stand.add('body', 'pod', bm)
    half = M.pod_at(-2.0)[0]
    aft = bmesh.new()
    prof = [(0.0, 5.7)] + [(0.2 * (1 - math.cos(k / steps * math.pi / 2)), 5.7 - 0.2 * math.sin(k / steps * math.pi / 2)) for k in range(steps + 1)]
    prof[-1] = (0.2, M.ROOF - 0.03)
    prof.append((0.0, M.ROOF - 0.03))
    rows = [[aft.verts.new((x, y, -2.0 + 0.02 - d)) for d, y in prof] for x in (-half - 0.05, half + 0.05)]
    n = len(prof)
    for j in range(n):
        aft.faces.new((rows[0][j], rows[0][(j + 1) % n], rows[1][(j + 1) % n], rows[1][j]))
    aft.faces.new(rows[0])
    aft.faces.new(rows[1][::-1])
    bmesh.ops.recalc_face_normals(aft, faces=aft.faces)
    stand.add('body', 'pod', aft)


def aft_face(stand):
    """The flat aft face: a plate in the skin's outline, its windows and door let in."""
    half, top = M.pod_at(-2.0)
    pts = [S(j / 26, -2.0) for j in range(27)]
    outline = [(p.y, p.x) for p in pts]
    plate = bmesh.new()
    f = [plate.verts.new((p.x, p.y, -2.004)) for p in pts]
    b = [plate.verts.new((p.x * 0.97, p.y, -1.94)) for p in pts]
    plate.faces.new(f)
    plate.faces.new(b[::-1])
    for j in range(26):
        plate.faces.new((f[j + 1], f[j], b[j], b[j + 1]))
    plate.faces.new((f[0], f[26], b[26], b[0]))
    bmesh.ops.recalc_face_normals(plate, faces=plate.faces)
    W = M.POD_AFT_WINDOWS
    for sx in (1, -1):
        cut = rounded_box(W['w'], W['h'], 0.07, 0.08)
        bmesh.ops.translate(cut, verts=cut.verts, vec=(sx * W['x'], W['y'], -2.004 - 0.02))
        plate = kit.carve(plate, cut)
    stand.add('body', 'pod', plate)
    for sx in (1, -1):
        pane = rounded_box(W['w'] + 0.02, W['h'] + 0.02, 0.08, 0.01)
        bmesh.ops.translate(pane, verts=pane.verts, vec=(sx * W['x'], W['y'], -2.004 + 0.024))
        stand.add('body', 'window', pane)
        rim = rounded_ring(W['w'], W['h'], 0.48, 0.62, 0.07, 0.024)
        bmesh.ops.translate(rim, verts=rim.verts, vec=(sx * W['x'], W['y'], -2.004 + 0.01))
        stand.add('body', 'rim', rim)
    D = M.POD_AFT_DOOR
    door = door_outline(D)
    stand.add('body', 'frame', door)
    hw = []
    for y in (D['sill'] + 0.2, D['head'] - 0.2):
        h = kit.cylinder(0.018, 0.12, at=(D['x'] - D['half'] - 0.02, y, -2.02), axis='y', segments=6, bevel=0.0)
        hw.append(h)
    hw.append(kit.box(0.025, 0.16, 0.025, at=(D['x'] + D['half'] - 0.09, (D['sill'] + D['head']) / 2, -2.025), bevel=0.0))
    stand.add('body', 'chrome', kit.join(*hw))


def _rr(w, h, r, n=2):
    """A rounded rectangle's outline, w by h, corner r."""
    out = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n)
            out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return out


def rounded_box(w, h, r, d):
    bm = bmesh.new()
    ol = _rr(w, h, r)
    f = [bm.verts.new((x, y, 0.0)) for x, y in ol]
    b = [bm.verts.new((x, y, d)) for x, y in ol]
    bm.faces.new(f)
    bm.faces.new(b[::-1])
    n = len(ol)
    for i in range(n):
        bm.faces.new((f[i], f[(i + 1) % n], b[(i + 1) % n], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def rounded_ring(wi, hi, wo, ho, r, d):
    """A flat frame round a rounded opening: inner wi by hi, outer wo by ho, a lip 3 cm deep inside."""
    bm = bmesh.new()
    a, b = _rr(wi, hi, r), _rr(wo, ho, r + (wo - wi) / 2)
    n = len(a)
    o0 = [bm.verts.new((x, y, 0.0)) for x, y in b]
    o1 = [bm.verts.new((x, y, -d)) for x, y in b]
    i1 = [bm.verts.new((x, y, -d)) for x, y in a]
    i0 = [bm.verts.new((x, y, 0.04)) for x, y in a]
    for ring0, ring1 in ((o0, o1), (o1, i1), (i1, i0), (i0, o0)):
        for k in range(n):
            bm.faces.new((ring0[k], ring0[(k + 1) % n], ring1[(k + 1) % n], ring1[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def door_outline(D):
    """The aft door's frame: a flat bar round its outline, its top corners cut."""
    x0, x1, y0, y1, c = D['x'] - D['half'], D['x'] + D['half'], D['sill'], D['head'], 0.12
    pts = [(x0, y0), (x1, y0), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c)]
    parts = []
    for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
        if ay == by == y0:
            continue
        L = math.hypot(bx - ax, by - ay)
        bar = kit.box(L + 0.03, 0.035, 0.02, bevel=0.0)
        kit.turn(bar, 'z', math.degrees(math.atan2(by - ay, bx - ax)))
        kit.move(bar, (ax + bx) / 2, (ay + by) / 2, -2.012)
        parts.append(bar)
    return kit.join(*parts)


def disc(r, d, y, n):
    """A thin round pane: an n-sided prism d thick, centred y along +y."""
    bm = bmesh.new()
    lo = [bm.verts.new((r * math.cos(k * TAU_ / n), y - d / 2, r * math.sin(k * TAU_ / n))) for k in range(n)]
    hi = [bm.verts.new((v.co.x, y + d / 2, v.co.z)) for v in lo]
    bm.faces.new(lo)
    bm.faces.new(hi[::-1])
    for k in range(n):
        bm.faces.new((lo[k], lo[(k + 1) % n], hi[(k + 1) % n], hi[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


TAU_ = math.pi * 2


def port_at(z, side):
    a = a_at_y(z, M.POD_PORTS['y'])
    a = a if side == 0 else 1 - a
    at = S(a, z)
    return at, (S(a, z, 0.1) - at).normalized()


def round_ports(stand):
    """Two round windows a side: sunk 2 cm, a rim of 24 sides, a dark pane."""
    r = M.POD_PORTS['r']
    for z in M.POD_PORTS['z']:
        for side in (0, 1):
            at, n = port_at(z, side)
            rim = kit.lathe([(r - 0.004, -0.03), (r + 0.055, -0.004), (r - 0.004, 0.016)], segments=24, closed=True)
            stand.add('body', 'rim', _aim(rim, n, at))
            pane = disc(r + 0.004, 0.01, -0.022, 12)
            stand.add('body', 'window', _aim(pane, n, at))


def ribbon(points, w=0.007, h=0.0025):
    """A seam: a thin sheet w wide lying h proud of the skin along points, seen only from outside."""
    bm = bmesh.new()
    rows = [(bm.verts.new(p + n * h - t * w / 2), bm.verts.new(p + n * h + t * w / 2)) for p, n, t in points]
    for (a, b), (c, d) in zip(rows, rows[1:]):
        bm.faces.new((a, b, d, c))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bm.faces and bm.faces[0].normal.dot(points[0][1]) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


def seams(stand):
    sh = []
    for z in (-1.6, -0.55, 0.8, 1.9):
        a0 = a_at_y(z, 5.62)
        ts = [a0 + (1 - 2 * a0) * k / 14 for k in range(15)]
        sh.append(ribbon(on_line(lambda a, z=z: (a, z), ts)))
    for a in (0.2, 0.5, 0.8):
        spans = [(-1.98, M.CANOPY_AFT - 0.04)] if a == 0.5 else [(-1.98, -0.92), (1.42, M.CANOPY_AFT - 0.04)]
        for z0, z1 in spans:
            ts = [z for z in Z + [-1.0, -0.4, 0.2, 0.8, 1.4] if z0 < z < z1]
            ts = sorted(set(ts))
            ts = [z0] + ts + [z1]
            sh.append(ribbon(on_line(lambda z, a=a: (a, z), ts)))
    stand.add('body', 'seam', kit.join(*sh))


# ---- the fins ----------------------------------------------------------------------------------

FX = (0.0, 0.03, 0.1, 0.2, 0.3, 0.5, 0.7, 0.86, 1.0)


def foil(x):
    return 5 * (0.2969 * math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4) / 0.5


def fin_section(s, y, extra=0.0, cx=0.0):
    F = M.FIN
    lead = F['root'][1] + (F['tip'][1] - F['root'][1]) * s
    trail = F['root'][0] + (F['tip'][0] - F['root'][0]) * s
    t = F['thick'] * (1 + (F['taper'] - 1) * s)
    lead, trail = lead + extra, trail - extra
    c = lead - trail
    pts = []
    for side in (1, -1):
        xs = FX if side == 1 else FX[::-1][1:-1]
        for x in xs:
            half = max(0.0075, t / 2 * foil(x) / 1.0) + extra
            if x == 0.0:
                half = 0.0
            pts.append((cx + side * half, y, lead - x * c))
    return pts


def fin(stand, sx):
    F = M.FIN
    span = F['high'] - F['low']
    R = 0.12
    stations = []
    for k in range(5):
        th = k / 4 * math.pi / 2
        h = R * math.sin(th)
        e = R - R * math.sin(th) if k else R
        e = R * (1 - math.sin(th))
        y = F['low'] - 0.03 if k == 0 else F['low'] + R * (1 - math.cos(th))
        stations.append((max(0.0, (y - F['low']) / span), y, R * (1 - math.sin(th)) ** 1.6))
    for s in (0.35, 0.6, 0.81):
        stations.append((s, F['low'] + s * span, 0.0))
    pieces = {'fin': stations, 'pin': [(0.81, F['low'] + 0.81 * span, 0.0), (M.FIN_TIP, F['low'] + M.FIN_TIP * span, 0.0)]}
    tip = [(M.FIN_TIP, F['low'] + M.FIN_TIP * span, 0.0), (1.0, F['high'], 0.0)]
    low = [st for st in stations if st[0] < GAP[0]] + [(GAP[0], F['low'] + GAP[0] * span, 0.0)]
    pieces = {'fin': low, 'pin': pieces['pin']}
    for paint, sts in pieces.items():
        stand.add('body', paint, loft_fin(sts, sx, cap_top=True))
    fore = [(s, F['low'] + s * span) for s in (GAP[0], 0.35, 0.6, GAP[1])]
    rud = [(s, F['low'] + s * span) for s in (GAP[0] + 0.005, 0.35, 0.6, GAP[1] - 0.005)]
    stand.add('body', 'fin', loft_piece(fore, sx, FORE_X, cut=-1))
    stand.add('body', 'fin', loft_piece(rud, sx, RUDDER_X, cut=1))
    stand.add('body', 'fin', loft_fin([(GAP[1], F['low'] + GAP[1] * span, 0.0), (0.81, F['low'] + 0.81 * span, 0.0)], sx, cap_top=True))
    stand.add('body', 'stripe', loft_fin(tip, sx, cap_top=False))
    lamp = M.NAV['port' if sx > 0 else 'starboard'][0]
    pod = kit.ball(0.05, segments=8, rings=4, squash=(1.0, 1.0, 3.0))
    kit.move(pod, sx * (F['x'] + 0.05), lamp[1] - 0.04, lamp[2])
    stand.add('body', 'bezel', pod)
    hinges = []
    for s in (0.2, 0.45, 0.7):
        lead = F['root'][1] + (F['tip'][1] - F['root'][1]) * s
        trail = F['root'][0] + (F['tip'][0] - F['root'][0]) * s
        z = lead - M.FIN_HINGE * (lead - trail)
        t = F['thick'] * (1 + (F['taper'] - 1) * s)
        hb = kit.ball(0.03, segments=6, rings=3, squash=(t / 0.06 * 0.62, 1.4, 2.4))
        kit.move(hb, sx * F['x'], F['low'] + s * span, z)
        hinges.append(hb)
    stand.add('body', 'trim', kit.join(*hinges))
    gap = []
    for s0, s1 in ((0.06, 0.8),):
        pass


GAP = (0.06, 0.8)                                                      # the rudder's span, its top and bottom cut 1.6 cm deep
FORE_X = (0.0, 0.03, 0.1, 0.2, 0.3, 0.5)                               # the fixed fin's section stations, to the hinge
RUDDER_X = (0.86, 1.0)                                                 # the rudder's, aft of the hinge


def loft_piece(sts, sx, xs, cut):
    """The fixed fin (cut -1) or the rudder (cut 1) between span stations sts [(s, y)]: the
    airfoil's chord stations xs and a flat face 6 mm off the hinge line, the rudder's gap."""
    F = M.FIN
    bm = bmesh.new()
    rows = []
    for s, y in sts:
        lead = F['root'][1] + (F['tip'][1] - F['root'][1]) * s
        trail = F['root'][0] + (F['tip'][0] - F['root'][0]) * s
        t = F['thick'] * (1 + (F['taper'] - 1) * s)
        c = lead - trail
        h = M.FIN_HINGE + cut * 0.006 / c
        xx = (list(xs) + [h]) if cut < 0 else ([h] + list(xs))
        top, bot = [], []
        for x in xx:
            half = 0.0 if x == 0.0 else max(0.0075, t / 2 * foil(x))
            top.append((sx * F['x'] + half, y, lead - x * c))
            bot.append((sx * F['x'] - half, y, lead - x * c))
        loop = top + (bot[::-1][:-1] if cut < 0 else bot[::-1])
        rows.append([bm.verts.new(p) for p in loop])
    n = len(rows[0])
    for i in range(len(rows) - 1):
        for j in range(n):
            bm.faces.new((rows[i][j], rows[i][(j + 1) % n], rows[i + 1][(j + 1) % n], rows[i + 1][j]))
    bm.faces.new(rows[0])
    bm.faces.new(rows[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def loft_fin(sts, sx, cap_top):
    F = M.FIN
    bm = bmesh.new()
    rows = []
    for s, y, e in sts:
        rows.append([bm.verts.new((sx * F['x'] + x, yy, z)) for x, yy, z in fin_section(s, y, e)])
    if not cap_top:
        s, y, _ = sts[-1]
        for k in range(1, 3):
            ph = k / 3 * math.pi / 2
            pts = fin_section(1.0, F['high'], 0.0)
            t = F['thick'] * F['taper']
            row = []
            for x, yy, z in pts:
                row.append(bm.verts.new((sx * F['x'] + x * math.cos(ph), yy + 0.05 * math.sin(ph), z)))
            rows.append(row)
    n = len(rows[0])
    for i in range(len(rows) - 1):
        for j in range(n):
            bm.faces.new((rows[i][j], rows[i][(j + 1) % n], rows[i + 1][(j + 1) % n], rows[i + 1][j]))
    bm.faces.new(rows[0])
    if cap_top:
        bm.faces.new(rows[-1][::-1])
    else:
        last = rows[-1]
        m = len(FX)
        top = [last[j] for j in range(m)]
        bot = [last[0]] + [last[n - 1 - j] for j in range(m - 2)] + [last[m - 1]]
        for j in range(m - 1):
            q = (top[j], top[j + 1], bot[j + 1], bot[j])
            if len(set(q)) == 4:
                bm.faces.new(q)
            else:
                bm.faces.new(tuple(dict.fromkeys(q)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def build(stand):
    pod_skin(stand)
    frames(stand)
    inside(stand)
    skirt(stand)
    aft_face(stand)
    round_ports(stand)
    seams(stand)
    for sx in (1, -1):
        fin(stand, sx)
