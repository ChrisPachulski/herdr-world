# The Iron Giant's arms and hands, both sides, hanging at rest (limbs.js rod, coffin, hand, digit,
# fingertip, build). Metres at his true size in the hull's frame: +z his front, +y up, +x his own
# left, his soles on the deck at y = 0. The right arm (side -1) is built and the left is its mirror
# across x = 0. Every piece is given in hull coordinates and hung on the node of the joint it turns
# with (measures.NODES):
#   arm_<k>   the ball the arm hangs from, the thin upper rod, its three grooved collars and the
#             rounded boss where the rod enters the elbow
#   fore_<k>  the elbow drum (a ring about x with a dark recessed core and a pin through it), the
#             stepped collar on the forearm's top, the forearm's chamfered coffin prism with two
#             hairline seams and a rivet row near each end, and the dark wrist cuff with four bolts
#   hand_<k>  the palm, a wedge fanning from the wrist to the knuckles (its face one flat plane at
#             palm_face_x), the round heel at the wrist, one hairline seam across the palm's face,
#             the row of knuckle housings (drums round each finger's pivot, a hex bolt each side)
#             and the thumb's round base joint, cut flat 3 mm under the palm's face; no back plate (PALM['back'] is not used)
#   f0..f2_<k>, thumb_<k>         a finger's first joint: a tapered sleeve, round on the palm side and
#                                 squared on the back, its lower lip flared, and the middle joint's
#                                 drum round the _tip pivot with a hex bolt each side (along z)
#   f0..f2_<k>_tip, thumb_<k>_tip the last joint: two tapered sleeves with a groove between, closing
#                                 on a round tip
# Every finger piece is round about its own pivot, so curled 80 degrees about z no gap opens; on
# the palm side nothing stands past the finger's radius (bolts sit on the z sides).
#
# For the page:
#   - no face is left free for livery: he carries no marking on his arms
#   - the palm's face: middle (+-2.8, 6.74, 0), 0.95 by 1.15, facing -+x (toward his middle); flat,
#     one seam 3.5 mm proud across it at y 6.62
#   - the cuff: a ring r 0.42 at y 7.36 round each wrist, its four bolts at 45 degrees round it
#   - fingertips hang to about y 5.47
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
FINGER_SIDES = {'r': 14, 'l': 10}   # the right hand is seen from centimetres, the left from metres
ROUND = 24                          # rods, collars, drum, cuff
FAR = {'r': 20, 'l': 16}            # the elbow, collars and cuff, fewer on the far arm
BOLT_SIDES = {'r': 6, 'l': 6}       # hex heads


def lathe(profile, sides, at, axis='y'):
    """A solid turned round axis through at from a (radius, along) profile listed up the outside."""
    bm = kit.lathe(profile, sides)
    if axis == 'x':
        kit.turn(bm, 'z', -90)
    elif axis == 'z':
        kit.turn(bm, 'x', 90)
    return kit.move(bm, *at)


def stud(at, normal, r, h, sink=0.02, sides=8, bolt=False):
    """A low domed head of radius r standing h proud at at, facing normal, its foot sunk."""
    prof = [(0, -sink), (r, 0.0), (r * 0.68, h * 0.72), (0, h)] if bolt else [(0, -sink), (r, 0.0), (0, h)]
    bm = kit.lathe(prof, sides)
    shipkit.along(bm, Vector(normal))
    return kit.move(bm, *at)


# ---- the coffin forearm: an octagon with its flats to the front and sides, every ridge chamfered ----

def _octagon(w, d, c):
    """A chamfered octagon w across by d deep: 16 points (x, z), anticlockwise seen from above."""
    n = 8
    corners = []
    for k in range(n):
        a = (k + 0.5) / n * TAU
        corners.append(Vector((w / 2 * math.sin(a) / math.cos(math.pi / n), 0, d / 2 * math.cos(a) / math.cos(math.pi / n))))
    pts = []
    for k in range(n):
        v, prev, nxt = corners[k], corners[k - 1], corners[(k + 1) % n]
        pts.append(v + (prev - v).normalized() * c)
        pts.append(v + (nxt - v).normalized() * c)
    return [(p.x, p.z) for p in pts]


F = M.FOREARM
WIDEST = 0.3
BASE = _octagon(F['wide'], F['deep'], 0.105)                     # each ridge a flat about 8 cm wide at the widest


def _k(f):
    e = F['ends']
    return e + (1 - e) * (f / WIDEST) if f <= WIDEST else 1 - (1 - e) * ((f - WIDEST) / (1 - WIDEST))


def _y(f, elbow):
    return elbow[1] + F['from'] + (F['to'] - F['from']) * f


def prism(sections, centre):
    """A closed loft through sections [(y, scale, out)] of BASE (out: metres added all round)."""
    bm = bmesh.new()
    rings = []
    for y, s, out in sections:
        ring = []
        for x, z in BASE:
            r = math.hypot(x, z)
            g = (r * s + out) / r
            ring.append(bm.verts.new((centre[0] + x * g, y, centre[2] + z * g)))
        rings.append(ring)
    n = len(BASE)
    for low, high in zip(rings, rings[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((low[j], low[k], high[k], high[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def coffin_point(f, j, t, elbow):
    """A point on the coffin at fraction f down it, on flat j (0..7) at t (0..1) across the flat."""
    a, b = Vector((*BASE[2 * j + 1],)), Vector((*BASE[(2 * j + 2) % 16],))
    p = a.lerp(b, t) * _k(f)
    return Vector((elbow[0] + p.x, _y(f, elbow), elbow[2] + p.y))


def coffin_normal(f, j, t, elbow):
    p = coffin_point(f, j, t, elbow)
    du = coffin_point(f, j, t + 0.01, elbow) - p
    dv = coffin_point(f + 0.01, j, t, elbow) - p
    n = du.cross(dv).normalized()
    if n.dot(Vector((p.x - elbow[0], 0, p.z - elbow[2]))) < 0:
        n = -n
    return n


# ---- the digits: tapered sleeves, round on the palm side, squared on the back ----

def _ring_point(rr, a, n):
    """A point of a sleeve's section at angle a from the palm side (+x): a true circle of radius rr
    on the palm half, a superellipse of power n (squarer) on the back half."""
    c, s = math.cos(a), math.sin(a)
    if c >= 0:
        return rr * c, rr * s
    e = 2.0 / n
    return -rr * abs(c) ** e, rr * math.copysign(abs(s) ** e, s)


def sleeve(at, rings, sides, n=3.2):
    """A closed loft down a digit from at through rings [(dy, rr)] (dy below at, rr its radius);
    an rr of 0 is a pole, so a ring list ending in 0 closes on a round tip."""
    bm = bmesh.new()
    loops = []
    for dy, rr in rings:
        if rr < 1e-6:
            loops.append(bm.verts.new((at[0], at[1] - dy, at[2])))
            continue
        loop = []
        for j in range(sides):
            x, z = _ring_point(rr, TAU * j / sides, n)
            loop.append(bm.verts.new((at[0] + x, at[1] - dy, at[2] + z)))
        loops.append(loop)
    for low, high in zip(loops, loops[1:]):
        for j in range(sides):
            k = (j + 1) % sides
            if isinstance(low, list) and isinstance(high, list):
                bm.faces.new((low[j], low[k], high[k], high[j]))
            elif isinstance(high, list):
                bm.faces.new((low, high[k], high[j]))
            else:
                bm.faces.new((low[j], low[k], high))
    if isinstance(loops[0], list):
        bm.faces.new(loops[0])
    if isinstance(loops[-1], list):
        bm.faces.new(list(reversed(loops[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def drum(at, r, w, sides, lip=0.012):
    """A knuckle drum about z through at: radius r, w wide along z, its rims chamfered."""
    prof = [(0, -w / 2), (r - lip, -w / 2), (r, -w / 2 + lip), (r, w / 2 - lip), (r - lip, w / 2), (0, w / 2)]
    return lathe(prof, sides, at, 'z')


# ---- one side, built at side -1 ----

def arm(key, sides):
    side = -1
    sh, el, wr = M.shoulder_at(side), M.elbow_at(side), M.wrist_at(side)
    p = -side
    out = []
    add = lambda node, paint, bm: out.append((node.replace('_tip', '_' + key + '_tip') if node.endswith('_tip') else node + '_' + key, paint, bm))
    # arm: ball, rod, collars, boss
    add('arm', 'hull', kit.ball(M.BALL, at=sh, segments=12, rings=6))
    r = M.ROD['upper']
    top, low = sh[1] - 0.25, el[1] + 0.12
    add('arm', 'hull', lathe([(0, low), (r, low), (r, top), (0, top)], ROUND, (sh[0], 0, sh[2])))   # body-grey steel, as frame 25
    R, h = r + 0.06, 0.16
    for i in range(1, M.ROD['collars'] + 1):
        y = sh[1] - M.UPPER * i / (M.ROD['collars'] + 1)
        prof = [(0, -h / 2), (R, -h / 2), (R, h / 2), (0, h / 2)]
        add('arm', 'plate', lathe(prof, FAR[key], (sh[0], y, sh[2])))
    boss = [(0, 0.26), (0.22, 0.27), (0.24, 0.31), (0.24, 0.36), (r + 0.03, 0.42), (0, 0.43)]
    add('arm', 'plate', lathe(boss, FAR[key], el))
    # fore: the elbow drum, its core and pin
    w, er = 0.6, 0.34                                                                   # the elbow: rod diameter times 1.6
    ring = [(0.2, -w / 2), (er - 0.04, -w / 2), (er, -w / 2 + 0.06), (er, -0.02), (er - 0.025, 0.0), (er, 0.02), (er, w / 2 - 0.06), (er - 0.04, w / 2), (0.2, w / 2)]
    bm = kit.lathe(ring, FAR[key], closed=True)
    kit.turn(bm, 'z', -90)
    add('fore', 'plate', kit.move(bm, *el))
    add('fore', 'dark', lathe([(0, -w / 2 + 0.05), (0.205, -w / 2 + 0.05), (0.205, w / 2 - 0.05), (0, w / 2 - 0.05)], 16, el, 'x'))
    pin = w / 2 + 0.07
    add('fore', 'rivet', lathe([(0, -pin), (0.1, -pin), (0.12, -pin + 0.02), (0.12, pin - 0.02), (0.1, pin), (0, pin)], 16, el, 'x'))
    # fore: the stepped collar on the coffin's top, the coffin, its seams and rivets
    y0, y1 = _y(0, el), _y(1, el)
    e = F['ends']
    add('fore', 'plate', prism([(y0 - 0.03, e * 0.62, 0.0), (y0 + 0.05, e * 0.62, 0.0), (y0 + 0.08, e * 0.56, 0.0)], el))
    add('fore', 'hull', prism([(y0, e, -0.035), (y0 - 0.04, e, 0.0), (_y(WIDEST, el), 1.0, 0.0), (y1 + 0.04, e, 0.0), (y1, e, -0.035)], el))
    for f in (WIDEST, 0.72):
        y, s = _y(f, el), _k(f)
        add('fore', 'dark', prism([(y - 0.007, s, 0.003), (y + 0.007, s, 0.003)], el))
    for f in (0.06, 0.94):
        for j in range(0, 8, 2):
            for t in (0.5,):
                add('fore', 'rivet', stud(coffin_point(f, j, t, el), coffin_normal(f, j, t, el), 0.028, 0.018, sides=6))
    # fore: the wrist cuff and its bolts
    cy, ch, cr = el[1] + F['to'] - 0.07, 0.17, M.WRIST_R
    cuff = [(0, -ch / 2), (cr - 0.02, -ch / 2), (cr, -ch / 2 + 0.02), (cr - 0.014, 0.0), (cr, ch / 2 - 0.02), (cr - 0.02, ch / 2), (0, ch / 2)]
    add('fore', 'dark', lathe(cuff, FAR[key], (el[0], cy, el[2])))
    for a in (0.125, 0.375, 0.625, 0.875):
        n = Vector((math.sin(a * TAU), 0, math.cos(a * TAU)))
        add('fore', 'rivet', stud(Vector((el[0], cy, el[2])) + n * cr, n, 0.04, 0.03, bolt=True))
    # hand: a wedge from the wrist fanning to the knuckles, its face one plane at palm_face_x
    T, L, Wd = M.PALM['thick'], M.PALM['long'], M.PALM['wide']
    face = M.palm_face_x(side)
    kn = wr[1] - M.KNUCKLES
    top, foot = wr[1] - 0.06, kn - 0.025                                   # the face runs to the knuckle line: the owner stands on it
    pts = []
    for y, back, half in ((top, face - 0.3, 0.46), (top - 0.25, face - 0.36, Wd / 2), (foot, face - 0.36, Wd / 2)):
        for x in (face, back):
            for z in (-half, half):
                pts.append((x, y, wr[2] + z))
    bm = bmesh.new()
    vs = [bm.verts.new(q) for q in pts]
    bmesh.ops.convex_hull(bm, input=vs)
    kit.bevel(bm, 0.03, segments=1)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    add('hand', 'hull', bm)
    add('hand', 'plate', lathe([(0, -0.2), (0.19, -0.2), (0.21, -0.18), (0.21, 0.16), (0.19, 0.18), (0, 0.18)], 20, (wr[0], wr[1] - 0.04, wr[2]), 'x'))
    add('hand', 'seam', kit.box(0.0075, 0.008, Wd - 0.1, at=(face, wr[1] - 0.55, wr[2]), bevel=0.001))
    # hand: the row of knuckle housings along the lower edge, round about each finger's pivot, and the thumb's base joint
    for i in range(3):
        base, _ = M.finger_at(side, i)
        rr = M.FINGERS[i][3]
        add('hand', 'plate', drum(base, rr - 0.004, 0.3, sides + 2))
        for zs in (-1, 1):
            add('hand', 'rivet', stud((base[0], base[1], base[2] + zs * 0.15), (0, 0, zs), 0.05, 0.03, sink=0.01, sides=BOLT_SIDES[key], bolt=True))
    tb, _ = M.thumb_at(side)
    # the thumb's base: its palm side cut 3 mm under the face, so the owner walks over it
    thumb_base = lathe([(0, -0.2), (0.15, -0.2), (0.19, -0.16), (0.19, 0.1), (0.16, 0.16), (0, 0.17)], sides + 2, tb, 'z')
    cut = bmesh.ops.bisect_plane(thumb_base, geom=thumb_base.verts[:] + thumb_base.edges[:] + thumb_base.faces[:],
                                 plane_co=(face - p * 0.003, 0, 0), plane_no=(p, 0, 0), clear_outer=True)
    bmesh.ops.contextual_create(thumb_base, geom=[e for e in cut['geom_cut'] if isinstance(e, bmesh.types.BMEdge)])
    bmesh.ops.recalc_face_normals(thumb_base, faces=thumb_base.faces)
    add('hand', 'plate', thumb_base)
    # fingers and thumb: tapered sleeves, wider at the root, each lip over the next, a drum and two bolts at the middle joint
    digits = [(M.finger_at(side, i), M.FINGERS[i][1], M.FINGERS[i][2], M.FINGERS[i][3], 'f%d' % i) for i in range(3)]
    digits.append((M.thumb_at(side), M.THUMB[0], M.THUMB[1], M.THUMB[2], 'thumb'))
    for (base, tip), a, b, rr, name in digits:
        add(name, 'hull', sleeve(base, [(0.0, rr * 0.82), (0.02, rr * 0.97), (0.07, rr), (a - 0.1, rr * 0.9), (a - 0.075, rr * 0.93), (a - 0.06, rr * 0.86)], sides))
        add(name, 'plate', drum(tip, rr * 0.88, 0.29, sides))
        for zs in (-1, 1):
            add(name, 'plate', stud((tip[0], tip[1], tip[2] + zs * 0.145), (0, 0, zs), 0.045, 0.028, sink=0.01, sides=BOLT_SIDES[key], bolt=True))
        m = b * 0.5
        rings = [(0.0, rr * 0.8), (0.02, rr * 0.95), (0.06, rr), (m - 0.03, rr * 0.92), (m - 0.015, rr * 0.8), (m, rr * 0.8), (m + 0.01, rr * 0.93),
                 (b - rr * 0.5, rr * 0.82), (b, 0.0)]
        add(name + '_tip', 'hull', sleeve(tip, rings, sides))
    return out


def build(stand):
    for node, paint, bm in arm('r', FINGER_SIDES['r']):
        stand.add(node, paint, bm)
    for node, paint, bm in arm('l', FINGER_SIDES['l']):
        stand.add(node, paint, kit.mirror(bm, 'x'))
