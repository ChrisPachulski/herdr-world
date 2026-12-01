# The Razor Crest's landing gear: five legs (a straight oleo nose leg on the centreline and two
# pairs of cranked, splayed side legs), each on a wide flat pad with a toe, a ski for the ice fit
# under each pad, a flush door for each well, the wells' lips and the four faired boots on the
# lower flanks where the side legs leave the hull. Modelled on the Razor Crest (The Mandalorian):
# thick bevelled upper struts out to a round knuckle with its axle pin and caps, a dark lower strut
# with a bright piston in a sleeve beside it, a drag brace from the belly to the knee, torque links
# and a forked ankle on a pad with chamfered corners and a raised tread.
#
# Frame: the contract's, metres, +z the nose, +y up, the deck at y = 0, +x the ship's port.
# Nodes: gear_<leg> (pivot at the leg's root, where the page folds it), pad_<leg> and ski_<leg>
# (pivot at the pad's middle on the deck; the page shows one or the other), well_doors (shown
# only with the gear up), body (the wells' lips and the boots).
#
# For the page:
# - No face is left free for livery; the gear carries none.
# - Roots, pads and wells are M.LEGS and M.well() unchanged; every pad's sole is at y = -0.01.
# - The knees are M.knee(); the pads' tops are at y = M.PAD_THICK.
import math

import bmesh
from mathutils import Matrix, Vector

import kit
import shipkit
import measures as M

UP = Vector((0, 1, 0))


def strut(w, d, p0, p1, up=UP, bevel=0.0):
    """A plain box w across and d deep laid from p0 to p1."""
    length = (Vector(p1) - Vector(p0)).length
    return orient(kit.box(w, length, d, at=(0, length / 2, 0), bevel=bevel), p0, p1, up)


def orient(bm, p0, p1, up=UP):
    """Lays a shape built along +y from y = 0 onto the line p0 to p1, its local z as near up as
    the line allows (its local x across)."""
    a, b = Vector(p0), Vector(p1)
    y = (b - a).normalized()
    z = Vector(up) - y * Vector(up).dot(y)
    if z.length < 1e-6:
        z = Vector((0, 0, 1)) - y * y.z
    z.normalize()
    x = y.cross(z)
    mat = Matrix((x, y, z)).transposed()
    bmesh_rotate(bm, mat)
    return kit.move(bm, *a)


def bmesh_rotate(bm, mat):
    for v in bm.verts:
        v.co = mat @ v.co


def bar(p0, p1, w0, d0, w1, d1, n=5.0, segments=16, up=UP, mid=None):
    """A tapered bar with rounded-square corners from p0 to p1: w across, d deep (toward up)."""
    length = (Vector(p1) - Vector(p0)).length
    rings = [{'y': 0.0, 'rx': w0 / 2, 'rz': d0 / 2, 'n': n}]
    if mid:
        rings.append({'y': length * mid[0], 'rx': mid[1] / 2, 'rz': mid[2] / 2, 'n': n})
    rings.append({'y': length, 'rx': w1 / 2, 'rz': d1 / 2, 'n': n})
    return orient(kit.loft(rings, segments=segments), p0, p1, up)


def drum(at, axis, r, width, segments=20, bevel=0.02, r2=None):
    """A short cylinder centred on at, its length along any axis."""
    if bevel == 0.0 and r2 is None:                                # a plain one: a lathe, 4 triangles a side
        h = width / 2
        bm = kit.lathe([(0, -h), (r, -h), (r, h), (0, h)], segments)
    else:
        bm = kit.cylinder(r, width, segments=segments, bevel=bevel, r2=r2)
    shipkit.along(bm, Vector(axis))
    return kit.move(bm, *at)


def rod(p0, p1, r, segments=8, r1=None):
    """A plain round rod from p0 to p1 (ends flat): 4 triangles a side."""
    length = (Vector(p1) - Vector(p0)).length
    q = r if r1 is None else r1
    return orient(kit.lathe([(0, 0), (r, 0), (q, length), (0, length)], segments), p0, p1)


def knuckle(at, axis, r, width, segments=24):
    """A round knuckle on its axis: a drum with chamfered rims and a flat washer face each side."""
    h, H = width / 2, width / 2 + 0.035
    prof = [(0, -H), (r * 0.62, -H), (r, -h + 0.02), (r, h - 0.02), (r * 0.62, H), (0, H)]
    bm = kit.lathe(prof, segments)
    shipkit.along(bm, Vector(axis))
    return kit.move(bm, *at)


def pin_heads(at, axis, reach, r=0.085, t=0.06):
    """The hex heads of a pin through a joint, standing proud of its faces either side."""
    a, n = Vector(at), Vector(axis)
    return kit.join(*[drum(a + n * s * (reach + t / 2 - 0.01), n, r, t, segments=6, bevel=0.0) for s in (1, -1)])


def keel_y(z):
    return M.body_at(z)[0][1]


def prism(rings):
    """A closed faceted solid through rings of points (each ring the same count, in order round
    it): flat facets between them, flat caps at both ends."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(rings[0])
    for low, high in zip(vs, vs[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((low[j], low[k], high[k], high[j]))
    bm.faces.new(list(reversed(vs[0])))
    bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def tilted_box(x, zc, w, d, h, y_off, bevel=0.0):
    """A flat box under the keel from zc - d/2 to zc + d/2, following the keel's slope: its middle
    y_off off the keel's line."""
    z0, z1 = zc - d / 2, zc + d / 2
    y0, y1 = keel_y(z0) + y_off, keel_y(z1) + y_off
    bm = kit.box(w, h, math.hypot(d, y1 - y0), bevel=bevel)
    kit.turn(bm, 'x', -math.degrees(math.atan2(y1 - y0, d)))
    return kit.move(bm, x, (y0 + y1) / 2, zc)


def pad(stand, name, px, pz, hw, hl, ankle=None, axis=None):
    """The flat pad: a plate-coloured base with chamfered corners and a toe, a dark tread on top,
    and on it a wedge shoe (a heel block with a sloped toe cap) carrying the clevis tongue the
    leg's ankle fork pins into. Its sole sinks 1 cm into the deck."""
    c = min(hw, hl) * 0.3
    def outline(k):
        a, b, cc = hw * k, hl * k, c * k
        return [(a, -b + cc), (a, b * 0.5), (a * 0.5, b), (-a * 0.5, b), (-a, b * 0.5), (-a, -b + cc), (-a + cc, -b), (a - cc, -b)]
    t = M.PAD_THICK
    def ring(k, y):
        return [(px + a, y, pz + b) for a, b in outline(k)]
    base = prism([ring(1.0, -0.01), ring(1.0, 0.06), ring(0.975, 0.08)])  # chamfered top edge
    stand.add('pad_' + name, 'plate', base)
    top = kit.extrude(outline(0.88), 0.065, bevel=0.0, plane='xz', at=(px, t - 0.0325, pz))
    stand.add('pad_' + name, 'dark', top)
    sw = hw * 0.8                                                  # the shoe's width across
    shoe = [(-hl * 0.62, t - 0.01), (hl * 0.78, t - 0.01), (hl * 0.7, t + 0.07), (hl * 0.18, t + 0.3),
            (-hl * 0.42, t + 0.3), (-hl * 0.62, t + 0.2)]
    stand.add('pad_' + name, 'plate2', kit.extrude(shoe, sw, bevel=0.0, plane='zy', at=(px, 0, pz)))
    toe = kit.box(hw * 1.3, 0.07, 0.08, at=(px, t + 0.025, pz + hl * 0.9), bevel=0.0)  # the raised toe step
    stand.add('pad_' + name, 'plate', toe)
    if ankle is not None:
        A, n = Vector(ankle), Vector(axis)
        base = Vector((px, t + 0.26, pz))
        tongue = kit.join(drum(A, n, 0.13, 0.22, segments=12, bevel=0.0),
                          orient(kit.box(0.24, (A - base).length + 0.04, 0.2, at=(0, ((A - base).length + 0.04) / 2, 0), bevel=0.0), base - (A - base).normalized() * 0.04, A, up=n))
        stand.add('pad_' + name, 'plate', tongue)


def ski(stand, name, px, pz, hw):
    """The ice fit's runner: flat under the pad, turned up at both ends."""
    w = hw * 2 * 0.75
    side = [(-1.27, 0.15), (-1.12, 0.0), (1.1, 0.0), (1.38, 0.28), (1.3, 0.3), (1.02, 0.09), (-1.06, 0.09), (-1.19, 0.17)]
    bm = kit.extrude(side, w, bevel=0.0, plane='zy', at=(px, 0, pz))
    stand.add('ski_' + name, 'sash', bm)


def side_leg(stand, name, pad_xz, half, root):
    side = 1 if pad_xz[0] > 0 else -1
    g = 'gear_' + name
    R = Vector(root)
    K = Vector(M.knee(name))
    A = Vector((pad_xz[0], M.PAD_THICK + 0.24, pad_xz[1]))        # the ankle pin
    n = (K - R).cross(A - K).normalized()                         # the knuckle's and ankle's axis
    if n.z < 0:
        n = -n
    # Upper strut: a thick tapered bar with soft corners, from inside the hull out to the knuckle.
    up_dir = n.cross(K - R).normalized()
    if up_dir.y < 0:
        up_dir = -up_dir
    kr = (K - R).normalized()
    stand.add(g, 'plate2', bar(R - kr * 0.2, K, 0.36, 0.52, 0.3, 0.4, segments=8, up=up_dir))
    # Its armour cover: a broad curved plate over the strut's top, sunk into it.
    stand.add(g, 'plate', bar(R + kr * 0.15 + up_dir * 0.25, K - kr * 0.3 + up_dir * 0.2, 0.52, 0.12, 0.42, 0.1, n=2.2, segments=8, up=up_dir))
    # A hydraulic ram along its fore side: a dark cylinder from the root, a bright rod to the knee.
    r0, r1 = R + kr * 0.35 + n * 0.25, K - kr * 0.45 + n * 0.25
    rm = r0 + (r1 - r0) * 0.55
    stand.add(g, 'dark', rod(r0, rm, 0.085, segments=8))
    stand.add(g, 'chrome', rod(rm - kr * 0.05, r1, 0.045, segments=6))
    # Knuckle: a round drum with washer faces each side and the hex heads of its axle pin.
    stand.add(g, 'plate2', knuckle(K, n, 0.26, 0.4))
    stand.add(g, 'sash', pin_heads(K, n, 0.235))
    # Lower strut: pale like the upper, from the knuckle to the ankle fork.
    low_up = n.cross(A - K).normalized()
    stand.add(g, 'plate2', bar(K, A + (A - K).normalized() * 0.05, 0.26, 0.3, 0.2, 0.24, segments=8, up=low_up))
    # The oleo beside it: a dark sleeve with a gland from the knuckle down, a bright piston to the ankle.
    off = -low_up * 0.26
    s0, s1 = K + (A - K) * 0.1 + off, K + (A - K) * 0.52 + off
    p1 = K + (A - K) * 0.88 + off
    ls = (s1 - s0).length
    sleeve = orient(kit.lathe([(0, 0), (0.1, 0), (0.1, ls - 0.06), (0.125, ls), (0, ls)], 12), s0, s1)
    stand.add(g, 'dark', sleeve)
    stand.add(g, 'chrome', rod(s1 - (s1 - s0).normalized() * 0.05, p1, 0.07, segments=12))
    lugs = kit.join(strut(0.12, 0.1, s0 - off * 1.0, s0),
                    strut(0.1, 0.08, p1 - off * 1.0, p1))
    stand.add(g, 'plate', lugs)
    # Drag brace: from a clevis on the belly aft of the root down to the knee; a dark sleeve, a bright rod.
    B = R + Vector((0, 0.13, -0.87))
    B = Vector((B.x, min(B.y, keel_y(B.z) + 0.05), B.z))
    mid = B + (K - B) * 0.5
    kd = (K - B).normalized()
    stand.add(g, 'dark', rod(B, mid, 0.075, segments=6))
    stand.add(g, 'chrome', rod(mid - kd * 0.08, K - kd * 0.2, 0.045, segments=6))
    stand.add(g, 'plate', rod(B - n * 0.1, B + n * 0.1, 0.1, segments=8))
    # Torque links: a scissor in the crook between the struts.
    u = K + (R - K).normalized() * 0.5
    l = K + (A - K).normalized() * 0.5
    v = (u + l) / 2 + ((u + l) / 2 - K).normalized() * 0.16
    stand.add(g, 'sash', kit.join(strut(0.06, 0.05, u, v), strut(0.06, 0.05, v, l)))
    # Ankle fork: two cheeks either side of the strut's foot and a pin through them.
    a_dir = (A - K).normalized()
    cheeks = [strut(0.07, 0.32, A - a_dir * 0.32 + n * s * 0.165, A - a_dir * 0.32 + n * s * 0.165 + a_dir * 0.44, up=low_up) for s in (1, -1)]
    stand.add(g, 'plate', kit.join(*cheeks))
    stand.add(g, 'sash', pin_heads(A, n, 0.2, r=0.07, t=0.05))
    pad(stand, name, pad_xz[0], pad_xz[1], half[0], half[1], ankle=A, axis=n)
    ski(stand, name, pad_xz[0], pad_xz[1], half[0])
    boot(stand, side, root)


def boot(stand, side, root):
    """The housing on the lower flank where a side leg leaves the hull: a long angular box lying
    along z between the keel's edge and the chine, flat panelled faces with chamfered edges and
    sloped ends, in hull paint, a hairline seam round it at the hinge line, a seam along its
    crown and a dark slot the strut comes out of."""
    zc = root[2] + 0.2
    keel, chine = M.body_at(zc)[0], M.body_at(zc)[1]
    k, c = Vector((keel[0], keel[1])), Vector((chine[0], chine[1]))
    u = (c - k).normalized()                                       # along the flank, keel to chine
    w = Vector((u.y, -u.x))                                        # out of the flank, down and out
    mid = k + u * 0.85
    def ring(z, s, h, grow=0.0):
        a, b = 0.75 * s + grow, 0.75 * s * 0.74 + grow
        sec = [(-a, -0.08), (-a, h * 0.45 + grow), (-b, h + grow), (b, h + grow), (a, h * 0.45 + grow), (a, -0.08)]
        return [(mid.x + u.x * p + w.x * q, mid.y + u.y * p + w.y * q, z) for p, q in sec]
    z0, z1 = root[2] - 1.5, root[2] + 1.9
    H = 0.3
    bm = prism([ring(z0, 0.6, 0.04), ring(z0 + 0.55, 1.0, H), ring(z1 - 0.8, 1.0, H), ring(z1, 0.5, 0.03)])
    zs = root[2] + 0.75
    seam = prism([ring(zs - 0.006, 1.0, H, 0.004), ring(zs + 0.006, 1.0, H, 0.004)])
    crown = []
    for p in (-0.38, 0.38):
        q0 = mid + u * p + w * (H + 0.002)
        crown.append(kit.box(0.007, 0.004, z1 - z0 - 1.5, at=(q0.x, q0.y, (z0 + 0.55 + z1 - 0.8) / 2 + 0.05), bevel=0.0))
    s = mid + u * (-0.55) + w * 0.2
    s = mid + u * (-0.55) + w * 0.24
    slot = kit.box(0.34, 0.16, 1.1, at=(s.x, s.y, root[2] - 0.15), bevel=0.0)
    kit.turn(slot, 'z', math.degrees(math.atan2(u.y, u.x)), about=(s.x, s.y, 0))
    hp = mid + u * (-0.55) + w * 0.33                              # the leg's hinge, seen in the well
    hinge = drum((hp.x, hp.y, root[2] - 0.15), (0, 0, 1), 0.06, 0.9, segments=6, bevel=0.0)
    parts = {'plate': bm, 'seam': kit.join(seam, *crown), 'dark': slot, 'sash': hinge}
    for paint, part in parts.items():
        if side < 0:
            kit.mirror(part, 'x')
        stand.add('body', paint, part)


def nose_leg(stand, name, pad_xz, half, root):
    """The nose leg: a straight oleo standing on its pad, a yoke strut from the root down to the
    sleeve's collar, scissor links and a drag brace from the belly."""
    g = 'gear_' + name
    R = Vector(root)
    x, z = pad_xz
    t = M.PAD_THICK
    top_y = R.y - 0.35                                             # the sleeve's head
    foot_y = t + 0.08                                              # the piston's foot on the ankle block
    s0 = foot_y + (top_y - foot_y) * 0.32                          # the sleeve's gland
    prof = [(0, 0), (0.36, 0), (0.38, 0.04), (0.38, 0.12), (0.32, 0.16), (0.32, top_y - s0 - 0.14), (0.37, top_y - s0 - 0.09), (0.37, top_y - s0), (0, top_y - s0)]
    stand.add(g, 'dark', kit.move(kit.lathe(prof, 12), x, s0, z))
    stand.add(g, 'chrome', kit.move(kit.lathe([(0, 0), (0.15, 0), (0.15, s0 - foot_y + 0.05), (0, s0 - foot_y + 0.05)], 12), x, foot_y, z))
    # Yoke: the strut from the root (inside the well) down and forward onto the sleeve's head.
    head = Vector((x, top_y - 0.05, z))
    stand.add(g, 'plate2', bar(R + Vector((0, 0.15, -0.1)), head, 0.5, 0.5, 0.46, 0.4, segments=12, up=Vector((0, 0.5, -1)).normalized()))
    # Torque links on the sleeve's aft side.
    lu = Vector((x, s0 + 0.02, z - 0.34))
    lk = Vector((x, (s0 + foot_y) / 2 + 0.05, z - 0.52))
    ll = Vector((x, foot_y + 0.16, z - 0.22))
    stand.add(g, 'plate', kit.join(strut(0.16, 0.07, lu, lk), strut(0.16, 0.07, lk, ll)))
    stand.add(g, 'sash', pin_heads(lk, (1, 0, 0), 0.08, r=0.05, t=0.04))
    # Drag brace: from a clevis on the belly aft of the root to the sleeve's middle, a dark sleeve and a bright rod.
    B = Vector((x, keel_y(z - 1.3) + 0.04, z - 1.3))
    F = Vector((x, (top_y + s0) / 2, z - 0.2))
    mid = (B + F) / 2
    kd = (F - B).normalized()
    stand.add(g, 'dark', rod(B, mid, 0.07, segments=8))
    stand.add(g, 'chrome', rod(mid - kd * 0.08, F, 0.042, segments=8))
    stand.add(g, 'plate', rod(B - Vector((0.1, 0, 0)), B + Vector((0.1, 0, 0)), 0.09, segments=8))
    stand.add(g, 'plate', kit.box(0.6, 0.16, 0.58, at=(x, foot_y + 0.12, z), bevel=0.0))  # the boxed foot
    pad(stand, name, pad_xz[0], pad_xz[1], half[0], half[1])
    ski(stand, name, pad_xz[0], pad_xz[1], half[0])


def wells(stand):
    """Each leg's well: a flush door under the keel (node well_doors) with a hairline seam down its
    middle, and a lip round the opening just under the keel (node body)."""
    for name, *_ in M.LEGS:
        x, zc, hw, hl = M.well(name)
        stand.add('well_doors', 'closure', tilted_box(x, zc, hw * 2 - 0.01, hl * 2 - 0.01, 0.04, -0.027))
        stand.add('well_doors', 'seam', tilted_box(x, zc, 0.007, hl * 2 - 0.06, 0.005, -0.048))
        lip = 0.05
        bars = [tilted_box(x, zc + s * (hl + lip / 2), hw * 2 + lip * 2, lip, 0.03, -0.023) for s in (1, -1)]
        bars += [tilted_box(x + s * (hw + lip / 2), zc, lip, hl * 2, 0.03, -0.023) for s in (1, -1)]
        stand.add('body', 'trim', kit.join(*bars))


def build(stand):
    for name, pad_xz, half, root in M.LEGS:
        if name == 'nose':
            nose_leg(stand, name, pad_xz, half, root)
        else:
            side_leg(stand, name, pad_xz, half, root)
    wells(stand)
