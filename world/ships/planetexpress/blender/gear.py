# The Planet Express ship's gear for its Blender hull: what the ship stands on and what stays on
# the berth. Built in the contract's frame (world/ships/contract.md): metres, +z the nose, +y up,
# the deck at y = 0, +x port. Every piece is given in ship coordinates; the model sets each node on
# its pivot (measures.py NODES). Nothing goes below the deck: every foot stands on y = 0.
#
# Nodes built here:
#   stair       the nose stair, which is also the front landing leg: seven treads with a rolled
#               nosing and three anti-slip grooves, a deep channel stringer each side on a foot
#               plate, three posts on square foot plates and a round rail each side with
#               turned-down ends, and under the treads a cream oleo (sleeve, gland ring, bright
#               rod) with a forked clevis at each end, hung from a cross tube, a knee pin, twin
#               link plates and a green ski skid with a pivot pin across its heel (frame 05)
#   lips        the hood round the stair's slot: a lip of the belly's green with wall thickness
#               and a rolled edge down each long side and across the forward end, following the
#               belly's curve, its inner face dark (frame 15)
#   strut_aft   the starboard strut, and strut_fore the port one: a fairing collar where it leaves
#               the belly, a cream two-stage sleeve with a bolted gland ring, the bright rod, a
#               ball knuckle, a scissor torque link of forked plates aft with a boss at each pin,
#               and a domed dish foot with a rolled rim (frames 06, 47)
#   ground      left EMPTY: the page keeps today's code for the deflector, the tanks and the lamps
#
# For the page:
#   - no face here is left free for livery
#   - the stair's treads are fixed for the walk: tread i (1 to 7) has its top at y = i * rise,
#     its middle at z = 7.4 - (i - 0.5) * 0.3 - 0.005, 0.29 deep, 1.18 wide; nothing stands over
#     them between x = -0.55 and 0.55
#   - the stair's rails are centred on x = +-0.615, from y 1.172 at z 7.3 to y 2.68 at z 5.42
#   - the skid's heel pin is at (0, 0.07, 6.82) (M.SKID_Z + 0.0), its pad 0.63 wide, z 6.82 to 7.45
#   - the struts' dish feet are 0.48 in radius at M.STRUTS on the deck
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

RISE = M.STAIR['rise']
SIDES = (1, -1)


###############
# Helpers
###############

def turned(profile, base, direction=(0.0, 1.0, 0.0), segments=16):
    """A lathe of (radius, y) points along direction, its y = 0 at base."""
    bm = kit.lathe(profile, segments)
    shipkit.along(bm, Vector(direction))
    return kit.move(bm, *base)


def rod(p0, p1, r, segments=8):
    """A plain round rod from p0 to p1, flat ended (fewer faces than shipkit.beam)."""
    a, b = Vector(p0), Vector(p1)
    length = (b - a).length
    return turned([(0, 0), (r, 0), (r, length), (0, length)], a, b - a, segments)


def prism(outline, x0, x1, bevel=0.0):
    """An outline of (z, y) points pushed out across x from x0 to x1."""
    return kit.extrude(outline, x1 - x0, bevel=bevel, plane='zy', at=((x0 + x1) / 2, 0.0, 0.0))


def plate(p, q, w, x0, x1):
    """A flat bar of width w in the zy plane from p to q (points (x, y, z)), across x from x0 to x1."""
    a, b = Vector((p[2], p[1])), Vector((q[2], q[1]))
    n = Vector(((b - a).y, -(b - a).x)).normalized() * (w / 2)
    return prism([tuple(a + n), tuple(b + n), tuple(b - n), tuple(a - n)], x0, x1)


def hexhead(at, out, r=0.022, h=0.016):
    """A hex bolt head standing h out of a face along out, its seat at at."""
    return turned([(0, 0), (r, 0), (r, h), (0, h)], at, out, 6)


def rail_y(z):
    """The handrail's centre over the stair at z."""
    y0 = M.stair_y(7.3) + 0.92
    return y0 + (7.3 - z) * (2.68 - y0) / (7.3 - 5.42)


def bend(corner, a, b, r, n=3):
    """n points rounding the corner between the leg from a and the leg toward b."""
    c = Vector(corner)
    p = c + (Vector(a) - c).normalized() * r
    q = c + (Vector(b) - c).normalized() * r
    return [p * (1 - t) ** 2 + c * 2 * t * (1 - t) + q * t * t for t in [(k + 1) / (n + 1) for k in range(n)]]


###############
# The stair
###############

def treads(stand):
    for i in range(1, M.STAIR['risers'] + 1):
        top = i * RISE
        zc = M.STAIR['foot'] - (i - 0.5) * M.STAIR['tread'] - 0.005
        zf, zb, t, rn = zc + 0.145, zc - 0.145, 0.06, 0.03
        nose = [(zf - rn + rn * math.cos(a), top - rn + rn * math.sin(a)) for a in (math.radians(d) for d in (-90, -45, 0, 45, 90))]
        grooves = []
        for gz in (zf - 0.085, zf - 0.165):  # two anti-slip grooves across the tread
            grooves += [(gz + 0.007, top), (gz + 0.005, top - 0.006), (gz - 0.005, top - 0.006), (gz - 0.007, top)]
        outline = [(zb, top - t)] + nose + grooves + [(zb + 0.008, top), (zb, top - 0.008)]
        stand.add('stair', 'gear_tread', prism(outline, -0.59, 0.59))
        stand.add('stair', 'gear_edge', kit.box(1.15, 0.016, 0.038, at=(0, top, zf - 0.043), bevel=0))


def stringers(stand):
    a, b = Vector((7.38, 0.16)), Vector((5.34, 1.64))
    d = (b - a).normalized()
    n = Vector((d.y, -d.x))  # up the stringer's face
    length = (b - a).length
    top = lambda t: a + n * 0.17 + d * t
    bot = lambda t: a - n * 0.17 + d * t
    t_b = (0.04 - bot(0).y) / d.y  # the heel, level on the foot plate
    t_t = (7.62 - top(0).x) / d.x  # the toe, plumb
    web = [bot(t_b), Vector((7.62, 0.04)), top(t_t), top(length), bot(length)]
    upper = [top(t_t + 0.004), top(length - 0.004), top(length - 0.004) - n * 0.025, top(t_t + 0.004) - n * 0.025]
    lower = [bot(t_b + 0.004) + n * 0.025, bot(length - 0.004) + n * 0.025, bot(length - 0.004), bot(t_b + 0.004)]
    for s in SIDES:
        lo, hi = sorted((0.55 * s, 0.60 * s))
        stand.add('stair', 'gear_green', prism([tuple(p) for p in web], lo, hi))
        flo, fhi = sorted((0.575 * s, 0.65 * s))
        for f in (upper, lower):
            stand.add('stair', 'gear_green', prism([tuple(p) for p in f], flo, fhi))
        stand.add('stair', 'gear_edge', kit.box(0.16, 0.06, 0.34, at=(0.60 * s, 0.03, 7.45), bevel=0.0))
    return top


def rails(stand, top_line):
    a, d = Vector((7.38, 0.16)), Vector((-2.04, 1.48)).normalized()
    n = Vector((d.y, -d.x))
    def flange_y(z):
        p = a + n * 0.17
        return p.y + (z - p.x) / d.x * d.y
    foot, head = 7.42, 5.36
    for s in SIDES:
        x = 0.615 * s
        c1 = Vector((x, rail_y(foot), foot))
        c2 = Vector((x, rail_y(head), head))
        e1 = c1 - Vector((0, 0.17, 0))
        e2 = c2 - Vector((0, 0.15, 0))
        pts = [e1] + bend(c1, e1, c2, 0.06, 2) + bend(c2, c1, e2, 0.06, 2) + [e2]
        stand.add('stair', 'gear_green', kit.tube([tuple(p) for p in pts], 0.025, segments=8, steps=1))
        for z in (7.3, 6.35, 5.42):
            y0 = flange_y(z) - 0.01
            stand.add('stair', 'gear_green', rod((x, y0, z), (x, rail_y(z), z), 0.028, 6))
            c = Vector((z, flange_y(z))) + n * 0.004
            p, q = c - d * 0.05, c + d * 0.05
            stand.add('stair', 'gear_edge', plate((0, p.y, p.x), (0, q.y, q.x), 0.012, 0.585 * s, 0.645 * s))  # the post's foot plate on the flange


def leg(stand):
    s0, knee = Vector((0.0, 1.30, 5.55)), Vector((0.0, 0.12, 6.32))
    v = (knee - s0).normalized()
    half = (knee - s0).length / 2
    stand.add('stair', 'gear_cream', turned([(0, 0.02), (0.12, 0.02), (0.12, half - 0.06), (0.15, half - 0.05),
                                             (0.15, half - 0.01), (0, half - 0.01)], s0, v))  # the sleeve and its gland ring
    stand.add('stair', 'metal', turned([(0, half - 0.06), (0.07, half - 0.06), (0.07, 2 * half - 0.05), (0, 2 * half - 0.05)], s0, v, 12))
    stand.add('stair', 'gear_green', rod((-0.575, 1.34, 5.55), (0.575, 1.34, 5.55), 0.045))                                            # the cross tube
    stand.add('stair', 'gear_edge', turned([(0, -0.10), (0.075, -0.10), (0.075, 0.10), (0, 0.10)], (0.0, 1.34, 5.55), (1, 0, 0), 12))  # the eye on the cross tube
    stand.add('stair', 'gear_edge', turned([(0, -0.15), (0.06, -0.15), (0.06, 0.15), (0, 0.15)], tuple(knee), (1, 0, 0), 12))          # the knee pin
    for s in SIDES:
        x0, x1 = sorted((0.085 * s, 0.11 * s))
        top = Vector((0.0, 1.34, 5.55))
        stand.add('stair', 'gear_edge', plate(tuple(top), tuple(top + v * 0.16), 0.09, x0, x1))     # the upper clevis's cheeks
        stand.add('stair', 'gear_edge', plate(tuple(knee - v * 0.16), tuple(knee), 0.085, x0, x1))  # the lower clevis's cheeks
        x0, x1 = sorted((0.115 * s, 0.14 * s))
        stand.add('stair', 'gear_green', plate((0, 0.12, 6.32), (0, 0.07, 6.82), 0.06, x0, x1))  # the link plates to the skid
    skid = [(6.80, 0.055), (6.81, 0.02), (6.835, 0.0), (7.26, 0.0), (7.34, 0.02), (7.41, 0.07), (7.45, 0.14), (7.43, 0.165),
            (7.39, 0.15), (7.33, 0.12), (7.26, 0.11), (6.835, 0.11), (6.81, 0.09)]
    stand.add('stair', 'gear_green', prism(skid, -0.315, 0.315))
    stand.add('stair', 'gear_edge', turned([(0, -0.35), (0.04, -0.35), (0.04, 0.35), (0, 0.35)], (0.0, 0.07, 6.82), (1, 0, 0), 8))  # the heel pin


###############
# The hood's lips
###############

LIP = [(0.20, -0.05), (0.17, 0.02), (0.10, 0.06), (0.045, 0.082), (0.016, 0.088), (0.0, 0.07), (0.0, -0.07)]  # (out of the slot, lift): the green lip, its edge rolled
FACE = [(-0.003, 0.068), (-0.003, -0.06), (0.002, -0.06)]                                                     # its dark inner face, 3 mm proud of the wall


def lip_path():
    """(edge x, edge z, out x, out z) round the slot's two long sides and its forward end."""
    e, z0, z1 = 0.654, M.OPENING['z0'], M.OPENING['z1']
    r = 0.12
    path = [(e, z0 + (z1 - r - z0) * k / 5, 1.0, 0.0) for k in range(6)]
    for a in (45,):  # the rounded forward corner
        c, sn = math.cos(math.radians(a)), math.sin(math.radians(a))
        path.append((e - r + r * c, z1 - r + r * sn, c, sn))
    for x in (e - r, 0.33, 0.0, -0.33, -(e - r)):
        path.append((x, z1, 0.0, 1.0))
    for a in (45,):
        c, sn = math.cos(math.radians(a)), math.sin(math.radians(a))
        path.append((-(e - r + r * c), z1 - r + r * sn, -c, sn))
    path += [(-e, z1 - r - (z1 - r - z0) * k / 5, -1.0, 0.0) for k in range(6)]
    return path


def swept(path, section):
    bm = bmesh.new()
    rings = [[bm.verts.new(M.on_belly(ex + ox * o, ez + oz * o, lift)) for o, lift in section] for ex, ez, ox, oz in path]
    count = len(section)
    for r0, r1 in zip(rings, rings[1:]):
        for j in range(count):
            k = (j + 1) % count
            bm.faces.new((r0[j], r0[k], r1[k], r1[j]))
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def lips(stand):
    path = lip_path()
    stand.add('lips', 'belly', swept(path, LIP), smooth=50)
    stand.add('lips', 'gear_edge', swept(path, FACE))


###############
# The struts
###############

def strut(stand, node, top):
    x, ytop, z = top
    base = (x, 0.0, z)
    ring = [M.on_belly(x + 0.38 * math.cos(a), z + 0.38 * math.sin(a))[1] for a in (k * math.pi / 4 for k in range(8))]
    yb, yt = min(ring) - 0.09, max(ring) + 0.04
    ytop = max(ytop, yb + 0.05)
    stand.add(node, 'gear_cream', turned([(0, yb), (0.25, yb), (0.35, yt), (0, yt)], base, segments=24))  # the fairing collar
    stand.add(node, 'gear_cream', turned([(0, 0.745), (0.235, 0.745), (0.235, 0.82), (0.205, 0.835), (0.205, 1.08),
                                          (0.25, 1.11), (0.24, ytop + 0.02), (0, ytop + 0.02)], base, segments=20))  # the two-stage sleeve and its gland
    for k in range(6):
        a = (k + 0.5) * math.pi / 3
        out = Vector((math.cos(a), 0.0, math.sin(a)))
        stand.add(node, 'metal', hexhead(Vector(base) + Vector((0, 0.7825, 0)) + out * 0.23, out))
    stand.add(node, 'metal', turned([(0, 0.40), (0.125, 0.40), (0.125, 0.80), (0, 0.80)], base))  # the bright rod
    ky = M.STRUT['knuckle_y']
    ball = [(0.16 * math.cos(math.radians(a)), ky + 0.16 * math.sin(math.radians(a))) for a in (-90, -54, -18, 18, 54, 90)]
    stand.add(node, 'gear_cream', turned(ball, base, segments=12))  # the ball knuckle
    stand.add(node, 'gear_cream', turned([(0, 0.0), (0.48, 0.0), (0.498, 0.025), (0.475, 0.06), (0.41, 0.13), (0.31, 0.21),
                                          (0, 0.22)], base, segments=24))  # the domed dish, its rim rolled
    # The two folding cover leaves ride on this collar. Dark knuckles
    # stay inboard of the sleeve's swept circle when the gear retracts.
    for side in SIDES:
        at = (x + side * .245, yb + .04, z)
        stand.add(node, 'gear_edge', turned([(0, -.16), (.047, -.16), (.047, .16), (0, .16)],
                                            at, (0, 0, 1), 8))
        stand.add(node, 'gear_green', kit.box(.15, .035, .26, at=(x + side * .32, yb + .066, z),
                                             bevel=.006, segments=1))
    # Rubber sole around the dish and a dark wiper at the bottom of the gland.
    stand.add(node, 'gear_edge', turned([(0, .002), (.49, .002), (.511, .02),
                                         (.50, .047), (0, .047)], base, segments=20))
    stand.add(node, 'gear_edge', turned([(0, .722), (.219, .722), (.23, .755),
                                         (0, .755)], base, segments=16))
    up, apex, low = Vector((x, 0.90, z - 0.235)), Vector((x, 0.66, z - 0.44)), Vector((x, 0.43, z - 0.20))
    for dx in (-0.045, 0.045):  # the upper arm, forked round the lower
        stand.add(node, 'gear_cream', plate(up, apex, 0.06, x + dx - 0.011, x + dx + 0.011))
    stand.add(node, 'gear_cream', plate(apex, low, 0.06, x - 0.025, x + 0.025))
    for p in (up, apex, low):  # a boss on each pin
        stand.add(node, 'metal', turned([(0, -0.07), (0.03, -0.07), (0.03, 0.07), (0, 0.07)], tuple(p), (1, 0, 0), 8))
    stand.add(node, 'gear_cream', kit.box(0.12, 0.07, 0.09, at=(x, 0.90, z - 0.205), bevel=0.0))  # the lugs on the sleeve
    stand.add(node, 'gear_cream', kit.box(0.06, 0.07, 0.08, at=(x, 0.43, z - 0.17), bevel=0.0))   # and on the knuckle


def build(stand):
    treads(stand)
    top_line = stringers(stand)
    rails(stand, top_line)
    leg(stand)
    lips(stand)
    strut(stand, 'strut_aft', M.STRUT_TOPS[0])
    strut(stand, 'strut_fore', M.STRUT_TOPS[1])




