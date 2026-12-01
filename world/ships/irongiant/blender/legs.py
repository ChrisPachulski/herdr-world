# The Iron Giant's legs and feet, standing, for his hull as Blender builds it
# (world/ships/blender/README.md). Built for his left side (+x) and mirrored across x = 0 for his
# right. Frame: metres, +z his front, +y up, +x his own left, his soles on the deck at y = 0; every
# piece is in hull coordinates on the node of the joint it turns with (measures.NODES).
#
# Nodes, each side (key r at x -1.6, l at +1.6):
# - thigh_<key>, pivot M.hip_at: the thin thigh rod r 0.28 in the body's steel from 0.2 above the hip
#   axle (inside the torso's hip drum) down into the knee drum, a flared collar where it leaves the
#   drum and three chamfered collars down its length.
# - shin_<key>, pivot M.knee_at: the knee's axle drum with a hex bolt head at each end, the
#   pointed knee fin, the octagonal coffin shin (M.SHIN_PRISM) with chamfered ridges, a hairline
#   seam at its widest section and one lower down, the raised keyhole rib down its front (hull
#   steel, 4 cm proud, from 0.2 of its length into the hoop), and the dark stepped ankle hoop.
# - foot_<key>, pivot M.ankle_at: the foot body with its rounded toe on a low dark sole whose top
#   edge is chamfered in, a sawtooth tread round the sole's foot, two flat wedge plates falling
#   from the housing to the toe with chamfered straight edges and rivet rows, the ankle housing, a
#   square bolted backing plate each side carrying a deep stepped hub (three rings stepping in to
#   a dark bore with a pin), a strap with a rounded top up the housing's outer side, a small bored
#   hub low on the body's outer side, the heel cylinder, the two big rimmed tread pads and the
#   rocket: its own 'ring' piece round a recessed 'throat' bell centred on M.ROCKET['at'].
#
# For the page:
# - no livery face: he is plain steel (measures.PAINTS); nothing on the legs is left free.
# - the rocket's flame hangs at M.ROCKET['at'] in each foot node's frame: hull (+-1.6, 0.0, 0.5);
#   the bell opens down, 0.2 deep, mouth r 0.6, the 'ring' piece r 0.53 to 0.72 round it.
# - the four small pads of M.TREAD lie inside the rocket's ring (r 0.7) and are not built: the
#   ring and bell take their place, as today's drawing hides them under the ring.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

SIDE = 1                                                    # built for his left; the right is mirrored
HIP = M.hip_at(SIDE)
KNEE = M.knee_at(SIDE)
ANKLE = M.ankle_at(SIDE)
X = HIP[0]
SP = M.SHIN_PRISM
FT = M.FOOT
WIDEST = 0.3                                                # the coffin's widest section, share of its length
CHAMFER = 0.42                                              # an octagon's corner cut, share of its half width


def closed(bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def lathe_at(profile, at, segments, axis='y'):
    """A lathe about y, laid along axis ('x' turns y onto +x), moved to at."""
    bm = kit.lathe(profile, segments=segments, closed=profile[0][0] > 1e-9)
    if axis in ('x', '+x'):
        shipkit.aim(bm, '+x')
    elif axis == '-x':
        shipkit.aim(bm, '-x')
    return closed(kit.move(bm, *at))


def octagon(a, b, y, cz=0.0):
    c = CHAMFER
    pts = [(a * c, b), (a, b * c), (a, -b * c), (a * c, -b), (-a * c, -b), (-a, -b * c), (-a, b * c), (-a * c, b)]
    return [(X + px, y, cz + pz) for px, pz in pts]


def prism(rings):
    """A closed solid through rings of points (each the same count), bottom or top first."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(rings[0])
    for low, high in zip(vs, vs[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((low[j], low[k], high[k], high[j]))
    bm.faces.new(vs[0])
    bm.faces.new(list(reversed(vs[-1])))
    return closed(bm)


def coffin(f):
    """The shin's section at share f of its length: (y, half width, half depth)."""
    k = SP['ends'] + (1 - SP['ends']) * (f / WIDEST) if f <= WIDEST else 1 - (1 - SP['ends']) * ((f - WIDEST) / (1 - WIDEST))
    return KNEE[1] + SP['from'] + (SP['to'] - SP['from']) * f, SP['wide'] * k / 2, SP['deep'] * k / 2


def outline(heel, toe, half, round_r, cut, steps=8):
    """A foot's plan, (x, z) about x = 0: chamfered heel corners, a toe rounded by round_r."""
    pts = [(-half + cut, heel), (half - cut, heel), (half, heel + cut)]
    cz = toe - round_r
    cx = half - round_r
    for i in range(steps + 1):
        a = (math.pi / 2) * i / steps
        pts.append((cx + round_r * math.cos(a), cz + round_r * math.sin(a)))
    for i in range(steps + 1):
        a = math.pi / 2 + (math.pi / 2) * i / steps
        pts.append((-cx + round_r * math.cos(a), cz + round_r * math.sin(a)))
    pts.append((-half, heel + cut))
    out = []
    for p in pts:
        if not out or (Vector(p) - Vector(out[-1])).length > 1e-6:
            out.append(p)
    return out


def drop(z):
    """How far the foot's top falls toward the toe: a low wedge."""
    return 0.14 * min(1.0, max(0.0, (z - 0.5) / 1.5))


def slab(pts, y0, y1, bevel, wedge=False):
    """A plan outline stood from y0 to y1 at the foot's x, its sharp edges chamfered."""
    bm = kit.extrude(pts, y1 - y0, bevel=0.0, plane='xz', at=(X, (y0 + y1) / 2, 0.0))
    if wedge:
        for v in bm.verts:
            v.co.y -= drop(v.co.z) * (1.0 if v.co.y > y0 + 0.5 * (y1 - y0) else 0.35)
    closed(bm)
    if bevel > 0:
        kit.bevel(bm, bevel, sharper_than=30.0)
    return closed(bm)


def hexbolt(at, axis, r, h):
    return lathe_at([(0, -h / 2), (r, -h / 2), (r, h / 2 - 0.01), (r * 0.8, h / 2), (0, h / 2)], at, 6, axis)


def rivet(at):
    return lathe_at([(0, -0.012), (0.028, -0.012), (0, 0.02)], at, 6)


def wedge(pts, y0, back, front, z0, z1, bevel):
    """A flat plate from y0 up to a top sloping straight from back (at z0) to front (at z1),
    its plan pts (x, z) about the foot's x, every sharp edge chamfered."""
    bm = kit.extrude(pts, 1.0, bevel=0.0, plane='xz', at=(X, y0 + 0.5, 0.0))
    for v in bm.verts:
        if v.co.y > y0 + 0.5:
            v.co.y = back + (front - back) * (v.co.z - z0) / (z1 - z0)
    closed(bm)
    kit.bevel(bm, bevel, sharper_than=30.0)
    return closed(bm)


def along_rim(rim, count):
    """count points evenly round a closed plan outline: [(point, outward)]."""
    segs = [(Vector(rim[i]), Vector(rim[(i + 1) % len(rim)])) for i in range(len(rim))]
    total = sum((b - a).length for a, b in segs)
    out = []
    for n in range(count):
        d = total * (n + 0.5) / count
        for a, b in segs:
            ln = (b - a).length
            if d <= ln:
                t = (b - a).normalized()
                out.append((a + (b - a) * (d / ln), Vector((t.y, -t.x)), t))
                break
            d -= ln
    return out


def side():
    """One leg's pieces, [(node key, paint, bmesh)], for his left side."""
    out = []
    put = lambda node, paint, bm: out.append((node, paint, bm))

    # ---- the thigh: the rod in body steel, a flared collar at the drum, three collars ----
    top = HIP[1] + 0.2
    put('thigh', 'hull', lathe_at([(0, KNEE[1]), (M.ROD['thigh'], KNEE[1]), (M.ROD['thigh'], top), (0, top)], (X, 0, 0), 16))
    drum = HIP[1] - M.HIP_DRUM['r']                         # the drum's underside over the rod
    put('thigh', 'plate', lathe_at([(0.27, drum - 0.2), (0.41, drum - 0.08), (0.41, drum + 0.14), (0.27, drum + 0.14)], (X, 0, 0), 16))
    for y in (6.85, 6.35, 5.85):                            # between the drum's collar and the knee
        r = M.ROD['thigh'] * 1.38
        put('thigh', 'plate', lathe_at([(0.27, y - 0.11), (r, y - 0.08), (r, y + 0.08), (0.27, y + 0.11)], (X, 0, 0), 12))

    # ---- the knee: the axle drum, a bolt head each end, the fin ----
    kx, ky = X, KNEE[1]
    put('shin', 'plate', closed(kit.cylinder(0.38, 0.95, at=(kx, ky, 0), axis='x', segments=24, bevel=0.03)))
    for s in (-1, 1):
        put('shin', 'rivet', lathe_at([(0, -0.035), (0.1, -0.035), (0.1, 0.025), (0, 0.04)], (kx + s * 0.49, ky, 0), 6, '+x' if s > 0 else '-x'))
    fin = kit.extrude([(-0.34, 0.05), (-0.2, -0.28), (0.0, -SP['fin']), (0.2, -0.28), (0.34, 0.05)], 0.32, bevel=0.0, plane='xy', at=(kx, ky, 0.52))
    kit.bevel(closed(fin), 0.02, sharper_than=30.0)
    put('shin', 'plate', closed(fin))

    # ---- the shin coffin: an octagonal loft with chamfered ridges ----
    fs = [0.0, WIDEST, 0.65, 1.0]
    rings = []
    for f in fs:
        y, a, b = coffin(f)
        rings.append(octagon(a, b, y))
    shin = prism(rings)
    kit.bevel(shin, 0.025, sharper_than=30.0)
    put('shin', 'hull', closed(shin))
    for f in (WIDEST, 0.65):                                # hairline seams at the section breaks
        y, a, b = coffin(f)
        put('shin', 'seam', prism([octagon(a + 0.003, b + 0.003, y - 0.004), octagon(a + 0.003, b + 0.003, y + 0.004)]))

    # the raised rib down the front face, from 0.2 of the length into the hoop, a round keyhole head
    rib = []
    for f in (0.2, WIDEST, 1.0):
        y, a, b = coffin(f)
        rib.append([(X - 0.11, y, b - 0.03), (X + 0.11, y, b - 0.03), (X + 0.11, y, b + 0.04), (X - 0.11, y, b + 0.04)])
    rb = prism(rib)
    kit.bevel(rb, 0.015, sharper_than=30.0)
    put('shin', 'hull', closed(rb))
    y0, _, b0 = coffin(0.0)
    y1, _, b1 = coffin(WIDEST)
    yk, _, bk = coffin(0.2)
    normal = Vector((0.0, b1 - b0, y0 - y1)).normalized()
    head = kit.lathe([(0, -0.03), (0.16, -0.03), (0.16, 0.025), (0.14, 0.04), (0, 0.04)], segments=16)
    shipkit.along(head, normal)
    put('shin', 'hull', closed(kit.move(head, X, yk + 0.06, bk)))

    # the ankle hoop: dark, stepped, round the shin's foot and down onto the housing
    yf = KNEE[1] + SP['to']
    put('shin', 'dark', lathe_at([(0.46, yf - 0.06), (0.62, yf - 0.06), (0.62, yf + 0.09), (0.58, yf + 0.16), (0.46, yf + 0.16)], (X, 0, 0), 24))

    # ---- the foot ----
    sole_top = FT['sole']
    body = outline(FT['heel'], FT['toe'], FT['wide'] / 2, 0.7, 0.14, 8)
    put('foot', 'hull', slab(body, sole_top - 0.02, 0.56, 0.03))

    # the sole: low and dark, its top edge chamfered in 0.1, the rocket's pocket cut up into it
    rim = outline(FT['heel'] - 0.04, FT['toe'] + 0.04, 0.9, 0.74, 0.15, 8)
    inset = outline(FT['heel'] + 0.06, FT['toe'] - 0.06, 0.8, 0.64, 0.11, 8)
    lift = lambda pts, y: [(X + px, y, pz) for px, pz in pts]
    sole = prism([lift(rim, 0.0), lift(rim, sole_top - 0.1), lift(inset, sole_top)])
    rx, rz = X + M.ROCKET['at'][0], M.ROCKET['at'][2]
    sole = kit.carve(sole, kit.cylinder(0.61, 0.5, at=(rx, 0.0, rz), segments=24, bevel=0.0))
    put('foot', 'dark', closed(sole))

    # the sawtooth tread round the sole's foot, about 0.27 m apart
    for p, o, t in along_rim(rim, 28):
        ring = lambda s: [(X + q.x, y, q.y) for q, y in ((p + t * s + o * -0.04, 0.004), (p + t * s + o * 0.045, 0.004), (p + t * s + o * -0.04, 0.13))]
        put('foot', 'dark', prism([ring(-0.06), ring(0.06)]))

    # two flat wedge plates falling from the housing to the toe, straight chamfered edges
    def top_a(z):
        return 0.80 + (0.62 - 0.80) * (z + 0.6) / 2.38
    pa = [(-0.74, -0.6), (0.74, -0.6), (0.74, 1.3), (0.36, 1.78), (-0.36, 1.78), (-0.74, 1.3)]
    pb = [(-0.6, -0.5), (0.6, -0.5), (0.6, 0.75), (0.3, 1.1), (-0.3, 1.1), (-0.6, 0.75)]
    put('foot', 'plate', wedge(pa, 0.53, 0.80, 0.62, -0.6, 1.78, 0.02))
    put('foot', 'plate', wedge(pb, 0.64, 0.94, 0.76, -0.5, 1.1, 0.02))
    row = [(0.67, 0.8), (0.67, 1.05), (0.67, 1.28), (0.52, 1.48), (0.33, 1.7)]
    for px, pz in row + [(-px, pz) for px, pz in row]:      # rivets along the first plate's edges
        put('foot', 'rivet', rivet((X + px, top_a(pz) - 0.002, pz)))

    # the ankle's housing: a tall block over the foot, its front sloped, up past the ankle
    hw = FT['wide'] * 0.9
    hp = [(-0.6, top_a(0) - 0.07), (0.7, top_a(0) - 0.07), (0.7, 1.3), (0.55, 1.685), (-0.5, 1.685), (-0.6, 1.585)]
    housing = kit.extrude([(z, y) for z, y in hp], hw, bevel=0.0, plane='zy', at=(X, 0, 0))
    closed(housing)
    kit.bevel(housing, 0.03, sharper_than=30.0)
    put('foot', 'hull', closed(housing))

    # each side a square bolted backing plate and a deep hub: three rings stepping in to a dark bore
    for s in (-1, 1):
        ax = '+x' if s > 0 else '-x'
        put('foot', 'plate', closed(kit.box(0.06, 1.04, 1.04, at=(X + s * (hw / 2 + 0.02), ANKLE[1], 0.0), bevel=0.012)))
        for by in ((-0.43, 0.43) if s > 0 else ()):         # the bolts on the outer plate only
            for bz in (-0.43, 0.43):
                put('foot', 'rivet', lathe_at([(0, -0.03), (0.045, -0.03), (0.045, 0.02), (0, 0.035)], (X + s * (hw / 2 + 0.05), ANKLE[1] + by, bz), 6, ax))
        at = (X + s * (hw / 2 + 0.04), ANKLE[1], ANKLE[2])
        n = 24 if s > 0 else 14                             # the inner hubs face each other, seen less
        hub = [(0, -0.03), (0.5, -0.03), (0.5, 0.11), (0.42, 0.11), (0.42, 0.2), (0.33, 0.2), (0.33, 0.29), (0.22, 0.29), (0.22, 0.12), (0, 0.12)]
        if s < 0:
            hub = hub[:4] + [(0.4, 0.11), (0.4, 0.2), (0.22, 0.2)] + hub[-2:]
        put('foot', 'plate', lathe_at(hub, at, n, ax))
        put('foot', 'dark', lathe_at([(0, 0.1), (0.215, 0.1), (0.215, 0.14), (0, 0.14)], at, n, ax))
        put('foot', 'bare', lathe_at([(0, 0.13), (0.07, 0.13), (0.07, 0.2), (0, 0.215)], at, n // 2, ax))

    # the strap with a rounded top up the housing's outer side, in front of the hub
    arc = [(0.6 + 0.1 * math.cos(math.pi * i / 8), 1.78 + 0.1 * math.sin(math.pi * i / 8)) for i in range(9)]
    strap = kit.extrude([(0.5, 0.7), (0.7, 0.7)] + arc[:-1] + [(0.5, 1.78)], 0.1, bevel=0.0, plane='zy', at=(X + hw / 2 + 0.03, 0, 0))
    kit.bevel(closed(strap), 0.015, sharper_than=30.0)
    put('foot', 'plate', closed(strap))

    # a small bored hub low on the body's outer side, toward the toe
    small = [(0, -0.03), (0.17, -0.03), (0.17, 0.07), (0.09, 0.07), (0.09, 0.02), (0, 0.02)]
    put('foot', 'plate', lathe_at(small, (X + FT['wide'] / 2, 0.42, 1.15), 16, '+x'))

    # the upright cylinder over the heel
    put('foot', 'plate', closed(kit.cylinder(0.27, 0.9, at=(X, ANKLE[1] + FT['top'] + 0.35, FT['heel'] + 0.3), segments=16, bevel=0.03)))

    # underneath: the two big tread pads, rimmed, and the rocket's ring round its bell
    for tx, tz, r in M.TREAD:
        if r < 0.3:
            continue                                        # the small pads lie inside the rocket's ring
        pad = kit.lathe([(0, -0.004), (r - 0.06, -0.004), (r - 0.05, -0.009), (r, -0.009), (r, 0.03), (0, 0.03)], segments=16)
        pad = closed(kit.move(pad, X + tx, 0.0, tz))
        pad = kit.carve(pad, kit.cylinder(0.74, 0.2, at=(rx, 0.0, rz), segments=24, bevel=0.0))
        put('foot', 'plate', closed(pad))
    put('foot', 'ring', lathe_at([(0.53, -0.008), (0.72, -0.008), (0.7, 0.05), (0.53, 0.05)], (rx, 0, rz), 32))
    bell = [(0, 0.2), (0.19, 0.2), (0.42, 0.1), (0.6, 0.0), (0.6, 0.26), (0, 0.26)]
    put('foot', 'throat', lathe_at(bell, (rx, 0, rz), 32))
    return out


def build(stand):
    for key, s in M.SIDES:
        groups = {}
        for node, paint, bm in side():
            if s < 0:
                kit.mirror(bm, 'x')
            groups.setdefault((node + '_' + key, paint), []).append(bm)
        for (node, paint), bms in groups.items():
            stand.add(node, paint, kit.join(*bms))