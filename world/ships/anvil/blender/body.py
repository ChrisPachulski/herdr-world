# Anvil's centre fuselage in Blender: the troop bay's shell from the ramp's sill (z -5.2) to the
# flight deck joint (z 3.9), lofted on today's frame lines from measures.STATIONS so it meets the
# stern and the nose on one ring; the wing root fairing on the roof; both sponsons as long faired
# blisters with the main gear's bay pockets cut into their undersides; the two sliding plug doors
# (nodes door_crew, door_jump) with their seals, tracks, handles and windows; the flank windows;
# the roof's and the belly's fittings.
#
# Frame: the contract's. Metres, +z the nose, +y up, the deck at y 0, +x port.
#
# For the page:
#   - ANVIL on both flanks, middle z 2.96, y 2.51, 1.72 by 0.58 m, facing +x and -x: left smooth
#     (seams only, no fittings).
#   - The olive stripe band, y 3.0 to 3.15, both flanks, z -5.2 to 3.9, facing out: no fittings.
#   - RESCUE, starboard, middle z 1.95, y 1.78, 0.72 by 0.16 m, facing -x: no fittings.
#   - Hazard edging, 10 cm round each side door's opening at its head and both jambs (crew
#     starboard z 0.45 to 1.45, jump port z -4.65 to -3.65, y 1.27 to 2.85): no fittings there
#     but the door's own gasket.
#   - AV-04 on each sponson's flank, 1.72 m long about z -1.0 (port) and -1.9 (starboard), y 1.02
#     to 1.56, facing out: the sponson's skin left smooth there.
#   - Door leaves on their nodes at rest (shut); doors-open slides them by measures.DOOR_SLIDE.
#   - Bay pockets: each main bay's mouth at measures.bay_box(), cut 0.35 m up into its sponson.
#   - Sponsons run longer than measures.SPONSONS: faired in from z 2.2 forward of the full
#     section and 1.5 m aft of it (port to z -4.9, starboard to -4.5); the flanks below the
#     chine (y under 1.25) and the sponsons are 'plate', above it 'hull'.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = M.TAU
SKIN = shipkit.on_fuselage(M.STATIONS)
Z0, Z1 = M.SILL_Z, M.NOSE_JOINT
SEG = 40
US = [TAU * j / SEG for j in range(SEG)]


def _zs():
    """Today's frame lines between the sill and the joint, and the lines midway between them."""
    ends = [Z0] + [f for f in M.FRAMES if Z0 < f < Z1] + [Z1]
    out = []
    for a, b in zip(ends, ends[1:]):
        out += [a, (a + b) / 2]
    return out + [Z1]


ZS = _zs()


def tris(bm):
    return sum(len(f.verts) - 2 for f in bm.faces)


COUNT = {}
DETAIL = {}


def put(stand, node, paint, bm, what):
    """stand.add with a tally of triangles by what."""
    if isinstance(bm, dict):
        for role, piece in bm.items():
            COUNT[what] = COUNT.get(what, 0) + tris(piece)
            DETAIL[what + ':' + role] = DETAIL.get(what + ':' + role, 0) + tris(piece)
            stand.add(node, paint[role] if isinstance(paint, dict) else paint, piece)
        return
    COUNT[what] = COUNT.get(what, 0) + tris(bm)
    DETAIL[what + ':' + paint] = DETAIL.get(what + ':' + paint, 0) + tris(bm)
    stand.add(node, paint, bm)


# ---------------------------------------------------------------------------------------------
# The skin, and where things are on it.

def skin_x(y, z):
    """The skin's half width at height y and z (0 outside it)."""
    s = shipkit.station_at(M.STATIONS, z)
    k = s['top'] if y >= s['cy'] else s['bottom']
    t = abs(y - s['cy']) / (s['ry'] * k)
    if t >= 1:
        return 0.0
    return s['cx'] + s['rx'] * (1 - t ** s['n']) ** (1 / s['n'])


def skin_y(x, z, top=True):
    """The skin's height over (or under) x at z."""
    s = shipkit.station_at(M.STATIONS, z)
    t = min(1.0, abs(x - s['cx']) / s['rx'])
    h = (1 - t ** s['n']) ** (1 / s['n'])
    return s['cy'] + (s['ry'] * s['top'] * h if top else -s['ry'] * s['bottom'] * h)


def u_at(y, z, side):
    """The angle round the skin (0 the top, toward +x) where it stands at height y on side."""
    lo, hi = 0.0, math.pi
    for _ in range(40):
        mid = (lo + hi) / 2
        if SKIN(mid, z, 0.0).y > y:
            lo = mid
        else:
            hi = mid
    u = (lo + hi) / 2
    return u if side > 0 else -u


def normal_at(u, z):
    return (SKIN(u, z, 0.01) - SKIN(u, z, 0.0)).normalized()


CHINE = 1.25


def _below_chine(f):
    """A side or belly face of the loft (not a cap) wholly under the chine."""
    return abs(f.normal.z) < 0.9 and max(v.co.y for v in f.verts) <= CHINE + 0.02


def skin(stand):
    bm = bmesh.new()
    rings = [[bm.verts.new(SKIN(u, z, 0.0)) for u in US] for z in ZS]
    for low, high in zip(rings, rings[1:]):
        for j in range(SEG):
            k = (j + 1) % SEG
            bm.faces.new((low[j], low[k], high[k], high[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    h = M.HOLLOW
    cut = kit.box(h['wide'], h['high'], h['deep'] + 0.05, at=(0, M.DECK + h['high'] / 2, Z0 - 0.05 + (h['deep'] + 0.05) / 2), bevel=0.0)
    try:
        bm = kit.carve(bm, cut)
    except Exception as e:                                  # noqa: BLE001
        print('WARNING: body hollow did not carve:', e)
    low = bm.copy()                                         # below the chine: today's darker plate paint
    bmesh.ops.delete(low, geom=[f for f in low.faces if not _below_chine(f)], context='FACES')
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if _below_chine(f)], context='FACES')
    put(stand, 'body', 'hull', bm, 'skin')
    put(stand, 'body', 'plate', low, 'skin')
    seams = shipkit.seamed(SKIN, 0.0, TAU, Z0, Z1, grid=(US, ZS), panel_size=(2.0, 2.2), tones=0.1, seed=4)
    put(stand, 'body', {'seams': 'seam', 'tones': 'tone', 'rivets': 'metal'}, seams, 'seams')


# ---------------------------------------------------------------------------------------------
# The wing root fairing: a long low hump on the roof, eased at both ends, sunk into the skin.

def _ease(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


def _lerp_table(table, z):
    for (z0, a), (z1, b) in zip(table, table[1:]):
        if z0 <= z <= z1:
            return a + (b - a) * (z - z0) / (z1 - z0)
    return table[0][1] if z < table[0][0] else table[-1][1]


def fairing(stand):
    crest = M.FAIRING['top']                                # (x, y) from the edge in to the middle
    full = [(z, k) for z, k in M.FAIRING['stations']]
    xs = [1.5, 1.38, 1.16, 0.94, 0.72, 0.36, 0.0]
    def crest_y(x, z):
        pts = [(p[0], p[1] if p[1] is not None else skin_y(1.5, z)) for p in crest]
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            if x1 <= x <= x0:
                t = (x0 - x) / (x0 - x1)
                return y0 + (y1 - y0) * (1 - math.cos(t * math.pi)) / 2 if x0 == 1.5 else y0 + (y1 - y0) * t
        return pts[-1][1]
    zs = [-2.3, -2.12, -1.95, -1.78, -1.6, 0.5, 0.82, 1.15, 1.5, 1.85]  # constant between -1.6 and 0.5
    bm = bmesh.new()
    rings = []
    for z in zs:
        k = _ease(_lerp_table(full, z))
        across = [-x for x in xs] + list(reversed(xs[:-1]))
        top, low = [], []
        for x in across:
            sy = skin_y(abs(x), z)
            edge = abs(x) >= 1.499
            y = sy - 0.006 if edge else max(sy - 0.006, sy - 0.006 + (crest_y(abs(x), z) - sy + 0.006) * k)
            top.append(bm.verts.new((x, y, z)))
        for x in (-1.45, -0.72, 0.0, 0.72, 1.45):
            low.append(bm.verts.new((x, skin_y(abs(x), z) - 0.025, z)))
        rings.append(top + list(reversed(low)))
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    put(stand, 'body', 'hull', bm, 'fairing')


# ---------------------------------------------------------------------------------------------
# The sponsons: long teardrop blisters low on each flank, faired in at both ends.

def _dense(points, steps=2):
    """A smooth curve through points, steps segments between each pair."""
    pts = [Vector((p[0], p[1], 0)) for p in points]
    out = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for s in range(steps):
            q = shipkit._catmull(p0, p1, p2, p3, s / steps)
            out.append((q.x, q.y))
    out.append(points[-1])
    return out


def _lead(z, f):
    """The fillet the sponson's top leaves the flank by: two points riding up the flank so the
    blister grows out of it tangent instead of standing out as a shelf (FULL f 0, STEP f 1)."""
    hi, mid = (2.18, 1.99) if f < 0.5 else (1.22, 1.05)
    return [(skin_x(hi, z) - 0.012, hi), (skin_x(mid, z) + (0.07 if f < 0.5 else 0.05), mid)]


def _outline(z, f):
    full = _dense(_lead(z, 0) + list(M.SPONSON_FULL[1:]))
    step = _dense(_lead(z, 1) + list(M.SPONSON_STEP[1:]))
    return [(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f) for a, b in zip(full, step)]


def _stations(side):
    """measures.SPONSONS with the ends stretched into long fairings: the fore one starts near
    z 2.2 and the aft one runs about 1.5 m, the stations between kept as they are."""
    st = sorted(M.SPONSONS[side], key=lambda q: q[0])       # aft to fore
    body = [q for q in st if q[1] >= 0.999]
    aft, fore = body[0], body[-1]
    out = [(aft[0] - 1.5, 0.0, aft[2])] + body + [(2.2, 0.0, fore[2])]
    return out


def sponson_section(side, z, out, f):
    """The sponson's section at z (port coordinates, x then mirrored by side): today's FULL and
    STEP blended by f, drawn out from an anchor inside the flank by out (0 to 1)."""
    outer = _outline(z, f)
    y0 = outer[0][1]
    pts = [(skin_x(y0, z) - 0.05, y0)] + outer + [(1.05, 0.74), (skin_x((y0 + 0.84) / 2, z) - 0.12, (y0 + 0.84) / 2)]
    ax, ay = 1.45, (y0 + 0.62) / 2
    s = max(0.04, out)
    return [(side * (ax + (x - ax) * s), ay + (y - ay) * (0.35 + 0.65 * s), z) for x, y in pts]


def sponson_rings(side):
    st = _stations(side)
    rows = []
    for (za, oa, fa), (zb, ob, fb) in zip(st, st[1:]):
        steps = 6 if abs(ob - oa) > 0.01 else (2 if abs(fb - fa) > 0.01 else 1)
        for k in range(steps):
            t = k / steps
            e = _ease(t) if abs(ob - oa) > 0.01 else t
            rows.append((za + (zb - za) * t, oa + (ob - oa) * e, fa + (fb - fa) * t))
    rows.append(st[-1])
    return rows


def sponson(stand, side):
    bm = bmesh.new()
    rings = [[bm.verts.new(p) for p in sponson_section(side, z, o, f)] for z, o, f in sponson_rings(side)]
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    name = 'gear_port' if side > 0 else 'gear_starboard'
    (x0, x1), (z0, z1), (y0, _) = M.bay_box(name)
    cut = kit.box(x1 - x0, M.BAY['deep'] + 0.2, z1 - z0, at=((x0 + x1) / 2, y0 + M.BAY['deep'] - (M.BAY['deep'] + 0.2) / 2, (z0 + z1) / 2), bevel=0.0)
    try:
        bm = kit.carve(bm, cut)
    except Exception as e:                                  # noqa: BLE001
        print('WARNING: bay pocket did not carve:', e)
        put(stand, 'body', 'well', kit.box(x1 - x0, 0.02, z1 - z0, at=((x0 + x1) / 2, y0 - 0.01, (z0 + z1) / 2), bevel=0.0), 'sponsons')
    put(stand, 'body', 'plate', bm, 'sponsons')
    ceiling = kit.box(x1 - x0 - 0.01, 0.02, z1 - z0 - 0.01, at=((x0 + x1) / 2, y0 + M.BAY['deep'] - 0.015, (z0 + z1) / 2), bevel=0.0)
    put(stand, 'body', 'well', ceiling, 'sponsons')
    lx, ly, lz = M.SPONSON_LAMP
    at = Vector((side * lx, ly, lz))
    nrm = Vector((side, -0.25, 0)).normalized()
    put(stand, 'body', 'black', shipkit.place(ring_solid(circle(0.085, 16), circle(0.06, 16), -0.03, 0.012, bev=0.0), at, nrm), 'fittings')
    lens = prism(circle(0.062, 16), -0.03, 0.004)
    put(stand, 'body', 'clear', shipkit.place(lens, at, nrm), 'fittings')
    if side > 0:
        tz = (-3.35, -2.62)
    else:
        tz = (-0.6, 0.55)
    put(stand, 'body', 'tread', kit.box(0.2, 0.03, tz[1] - tz[0], at=(side * 1.9, 0.985, sum(tz) / 2), bevel=0.006), 'sponsons')


# ---------------------------------------------------------------------------------------------
# Rings, windows, doors.

def circle(r, n=24):
    return [(r * math.cos(TAU * k / n), r * math.sin(TAU * k / n)) for k in range(n)]


def rounded(w, h, r, n=5):
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(n):
            a = math.radians(a0 + 90 * k / (n - 1))
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def ring_solid(outer, inner, z0, z1, bev=0.004):
    """A ring in the local frame from outline outer to outline inner (same count), z0 to z1 out
    of the surface, its outer top edge chamfered."""
    bm = bmesh.new()
    def at(pts, z, grow=0.0):
        out = []
        for x, y in pts:
            d = math.hypot(x, y) or 1.0
            out.append(bm.verts.new((x + x / d * grow, y + y / d * grow, z)))
        return out
    loops = [at(outer, z0), at(outer, z1, -bev), at(inner, z1), at(inner, z0)] if bev else [at(outer, z0), at(outer, z1), at(inner, z1), at(inner, z0)]
    n = len(outer)
    for a, b in zip(loops, loops[1:] + loops[:1]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def prism(outline, z0, z1):
    bm = bmesh.new()
    low = [bm.verts.new((x, y, z0)) for x, y in outline]
    high = [bm.verts.new((x, y, z1)) for x, y in outline]
    n = len(outline)
    for j in range(n):
        k = (j + 1) % n
        bm.faces.new((low[j], low[k], high[k], high[j]))
    bm.faces.new(list(reversed(low)))
    bm.faces.new(high)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def window(stand, node, at, nrm, shape, lift, bolts=10, surround=False):
    """A window: a radiused 'frame' ring standing proud with a fastener circle, the 'window'
    glass sunk a centimetre inside it."""
    if 'r' in shape:
        r = shape['r']
        outer, inner = circle(r + 0.055, 24), circle(r, 24)
        bolt_r = r + 0.028
    else:
        w, h = shape['w'], shape['h']
        outer, inner = rounded(w + 0.11, h + 0.11, 0.09, 4), rounded(w, h, 0.06, 4)
        bolt_r = None
    ring = ring_solid(outer, inner, lift - 0.03, lift + 0.022, bev=0.004 if 'r' in shape else 0.0)
    glass = prism(inner, lift - 0.03, lift + 0.002)          # 2 cm down inside the ring's wall
    if surround:                                            # the raised rounded-square surround the ring is bolted into
        s = 2 * (r + 0.115)
        put(stand, node, 'hull', shipkit.place(ring_solid(rounded(s, s, 0.08, 4), circle(r + 0.05, 16), lift - 0.035, lift + 0.012, bev=0.008), at.copy(), nrm), 'windows')
    heads = []
    for k in range(bolts):
        a = TAU * (k + 0.5) / bolts
        if bolt_r:
            p = (bolt_r * math.cos(a), bolt_r * math.sin(a))
        else:
            q = rounded(w + 0.055, h + 0.055, 0.06, 4)[int(k * 16 / bolts)]
            p = q
        heads.append(shipkit._rivet((p[0], p[1], lift + 0.022), (0, 0, 1), (1, 0, 0), 0.007, 0.002))
    for bm, paint, what in ((ring, 'frame', 'windows'), (glass, 'window', 'windows'), (kit.join(*heads), 'metal', 'windows')):
        shipkit.place(bm, at, nrm)
        put(stand, node, paint, bm, what)


def flank_windows(stand):
    for wdw in M.FLANK_WINDOWS:
        side, (x, y, z) = wdw['side'], wdw['at']
        u = u_at(y, z, side)
        at, nrm = SKIN(u, z, 0.0), normal_at(u, z)
        window(stand, 'body', at, nrm, wdw, 0.012 if 'r' in wdw else 0.0, bolts=8 if 'r' in wdw else 6, surround='r' in wdw)
        if 'r' in wdw:
            fz = z - 0.36
            uf = u_at(y, fz, side)
            fat, fn = SKIN(uf, fz, 0.0), normal_at(uf, fz)
            put(stand, 'body', 'red', shipkit.place(kit.box(0.07, 0.11, 0.06, at=(0, 0, 0.01), bevel=0.0), fat, fn), 'windows')
            put(stand, 'body', 'dark', shipkit.place(prism(circle(0.022, 10), 0.03, 0.065), fat, fn), 'windows')


def door(stand, name):
    d = M.DOORS[name]
    side, (z0, z1), way = d['side'], d['z'], d['way']
    node = 'door_' + name
    zm = (z0 + z1) / 2
    ul, uh = u_at(M.DOOR_LOW, zm, side), u_at(M.DOOR_HIGH, zm, side)
    lo_u, hi_u = min(ul, uh), max(ul, uh)
    # the leaf: a curved slab of the skin 4 cm thick standing 1 cm proud, chamfered
    leaf = kit.shell(SKIN, lo_u, hi_u, z0 + 0.012, z1 - 0.012, depth=0.052, sink=-0.012, chamfer=0.01, nu=5, nv=1)
    put(stand, node, 'hull', leaf, 'doors')
    # seal strips in the gap down its fore and aft edges
    for za, zb in ((z0 + 0.002, z0 + 0.014), (z1 - 0.014, z1 - 0.002)):
        put(stand, node, 'seal', kit.shell(SKIN, lo_u, hi_u, za, zb, depth=0.046, sink=-0.009, chamfer=0.002, nu=1, nv=1), 'doors')
    # on the body: the opening's dark plate and its gasket bead
    du = 0.02 / 1.0
    put(stand, 'body', 'black', kit.shell(SKIN, lo_u - du, hi_u + du, z0 - 0.02, z1 + 0.02, depth=0.008, sink=0.01, chamfer=0.002, nu=3, nv=1), 'doors')
    g = 0.024
    put(stand, 'body', 'seal', kit.shell(SKIN, lo_u - du - g, hi_u + du + g, z0 - 0.02 - g, z1 + 0.02 + g, depth=0.004, sink=0.01, chamfer=0.003, nu=3, nv=1), 'doors')
    # the window on the leaf
    wd = d['window']
    uw = u_at(wd['y'], wd['z'], side)
    window(stand, node, SKIN(uw, wd['z'], 0.0), normal_at(uw, wd['z']), wd, 0.05, bolts=6)
    # the recessed handle at the end it is pulled from, and a grab rail at the other end
    pull = z0 + 0.13 if way > 0 else z1 - 0.13
    other = z1 - 0.12 if way > 0 else z0 + 0.12
    uh_ = u_at(M.DECK + 1.05, pull, side)
    hat, hn = SKIN(uh_, pull, 0.0), normal_at(uh_, pull)
    put(stand, node, 'black', shipkit.place(kit.box(0.09, 0.2, 0.03, at=(0, 0, 0.043), bevel=0.008), hat, hn, up=(0, 1, 0)), 'doors')
    put(stand, node, 'metal', shipkit.place(kit.box(0.025, 0.15, 0.022, at=(0, 0, 0.055), bevel=0.006), hat, hn, up=(0, 1, 0)), 'doors')
    ra, rb = M.DECK + 0.7, M.DECK + 1.55
    pa = SKIN(u_at(ra, other, side), other, 0.12)
    pb = SKIN(u_at(rb, other, side), other, 0.12)
    rail = [shipkit.beam(pa, pb, 0.014, segments=6)]
    for y in (ra + 0.06, rb - 0.06):
        uu = u_at(y, other, side)
        rail.append(shipkit.beam(SKIN(uu, other, 0.04), SKIN(uu, other, 0.125), 0.011, segments=5))
    put(stand, node, 'metal', kit.join(*rail), 'doors')
    # the track over the opening on four brackets, running past it the way the leaf slides
    ty = M.DOOR_HIGH + 0.12
    ta, tb = (z0 - 0.05, z1 + 1.12) if way > 0 else (z0 - 1.12, z1 + 0.05)
    pts = [SKIN(u_at(ty, z, side), z, 0.075) for z in (ta, tb)]
    put(stand, 'body', 'seal', shipkit.beam(pts[0], pts[1], 0.022, square=True), 'doors')
    for k in range(4):
        z = ta + 0.08 + (tb - ta - 0.16) * k / 3
        uu = u_at(ty, z, side)
        put(stand, 'body', 'dark', shipkit.beam(SKIN(uu, z, -0.01), SKIN(uu, z, 0.065), 0.018, segments=4), 'doors')
    if name == 'jump':
        sy = M.DECK + 0.08
        xs = skin_x(sy, zm)
        put(stand, 'body', 'tread', kit.box(0.24, 0.03, 0.5, at=(side * (xs + 0.1), sy, zm), bevel=0.006), 'doors')
        for dz in (-0.18, 0.18):
            put(stand, 'body', 'dark', shipkit.beam((side * (xs + 0.18), sy - 0.012, zm + dz), (side * (skin_x(sy - 0.17, zm) - 0.02), sy - 0.17, zm + dz), 0.014, segments=4), 'doors')


# ---------------------------------------------------------------------------------------------
# The roof's and the belly's fittings.

def blade(height, chord, sweep, down=False):
    base = [(-chord / 2, 0), (chord / 2, 0), (chord / 2 - sweep + chord * 0.1, height), (-chord / 2 - sweep + chord * 0.55, height)]
    bm = kit.extrude(base, 0.012, bevel=0.0, plane='zy')
    return bm


def fittings(stand):
    for (za, zb), half in (((-4.75, -4.05), 0.42), ((1.95, 2.55), 0.55)):
        zm = (za + zb) / 2
        w, h = half * 2, zb - za
        top = max(skin_y(half, zm), skin_y(0, za), skin_y(0, zb))
        g = shipkit.grille(w, h, slats=6, depth=0.07, rim=0.045)
        shipkit.place_all(g, (0, top - 0.03, zm), (0, 1, 0), up=(0, 0, 1))
        del g['frame']                                      # the lip below is the vent's frame
        put(stand, 'body', {'slats': 'dark', 'back': 'black'}, g, 'fittings')
        lip = ring_solid(rounded(w + 0.16, h + 0.16, 0.1, 4), rounded(w - 0.02, h - 0.02, 0.03, 4), -0.09, 0.03, bev=0.02)
        put(stand, 'body', 'hull', shipkit.place(lip, (0, top - 0.03, zm), (0, 1, 0), up=(0, 0, 1)), 'fittings')
    for z, h in ((-3.85, 0.32), (3.45, 0.2)):
        y = skin_y(0, z)
        b = kit.move(blade(h, 0.22 if h > 0.25 else 0.16, 0.12 if h > 0.25 else 0.08), 0, y - 0.01, z)
        put(stand, 'body', 'dark', b, 'fittings')
        put(stand, 'body', 'dark', kit.box(0.07, 0.03, 0.3 if h > 0.25 else 0.22, at=(0, y + 0.005, z + 0.01), bevel=0.0), 'fittings')
    dz = -3.3
    dy = skin_y(0, dz)
    dish = kit.move(shipkit.blister(0.5, 0.2, segments=20, rings=3), 0, 0, 0.03)
    kit.scale(dish, 0.62, 0.95, 1.0)
    put(stand, 'body', 'grey', shipkit.place(dish, (0, dy, dz), (0, 1, 0), up=(0, 0, 1)), 'fittings')
    foot = shipkit.aim(kit.lathe([(0.0, -0.06), (0.7, -0.06), (0.68, -0.01), (0.6, 0.025), (0.53, 0.04), (0.0, 0.04)], 16), '+z')
    kit.scale(foot, 0.62, 0.95, 1.0)
    put(stand, 'body', 'hull', shipkit.place(foot, (0, dy, dz), (0, 1, 0), up=(0, 0, 1)), 'fittings')
    collar = ring_solid(circle(0.53, 16), circle(0.5, 16), 0.0, 0.055, bev=0.0)
    kit.scale(collar, 0.62, 0.95, 1.0)
    put(stand, 'body', 'dark', shipkit.place(collar, (0, dy, dz), (0, 1, 0), up=(0, 0, 1)), 'fittings')
    lamp = shipkit.blister(0.09, 0.06, segments=12, rings=2)
    put(stand, 'body', 'clear', shipkit.place(lamp, (0, skin_y(0, -3.4, False), -3.4), (0, -1, 0), up=(0, 0, 1)), 'fittings')
    put(stand, 'body', 'black', shipkit.place(ring_solid(circle(0.12, 16), circle(0.085, 16), -0.03, 0.015, bev=0.0), (0, skin_y(0, -3.4, False), -3.4), (0, -1, 0), up=(0, 0, 1)), 'fittings')
    for x, z in ((0.0, -2.6), (0.4, 3.6)):
        y = skin_y(x, z, False)
        b = blade(0.13, 0.16, 0.07)
        kit.scale(b, 1, -1, 1)
        bmesh.ops.reverse_faces(b, faces=b.faces)
        put(stand, 'body', 'dark', kit.move(b, x, y + 0.01, z), 'fittings')
        put(stand, 'body', 'dark', kit.box(0.06, 0.025, 0.2, at=(x, y, z + 0.01), bevel=0.0), 'fittings')
    for x, z in ((0.8, -0.2), (-0.8, 2.8), (0.9, -4.5)):
        y = skin_y(abs(x), z, False)
        put(stand, 'body', 'dark', shipkit.beam((x, y + 0.03, z + 0.03), (x, max(0.57, y - 0.11), z - 0.05), 0.012, segments=5), 'fittings')
        put(stand, 'body', 'dark', shipkit.place(prism(circle(0.03, 6), -0.03, 0.012), (x, y, z + 0.02), (0, -1, 0), up=(0, 0, 1)), 'fittings')


def build(stand):
    COUNT.clear()
    DETAIL.clear()
    skin(stand)
    fairing(stand)
    for side in (1, -1):
        sponson(stand, side)
    for name in ('crew', 'jump'):
        door(stand, name)
    flank_windows(stand)
    fittings(stand)
    print('BODY PARTS', COUNT, sum(COUNT.values()))
    print('BODY DETAIL', DETAIL)
