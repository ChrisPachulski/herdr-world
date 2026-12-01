# The Rocinante's four landing legs, for her Blender hull: one leg built for starboard dorsal
# (sx = sz = +1) and mirrored on x and z for the other three, each leg in its own node
# ('gear_pd', 'gear_pv', 'gear_sd', 'gear_sv'), built in ship coordinates.
# Frame: she stands on her tail; +y is up (the nose), the deck is y = 0, +z DORSAL, -x PORT.
# A leg: a clevis bracket sunk 2 cm into the engineering block's chamfer face with two lugs, a
# pin (16 sides: the budget's choice) through the strut's eye and four fasteners; an I-section
# strut (0.40 x 0.34 at the ankle to 0.30 x 0.28 at the eye), its channels cut into pockets by
# ribs and collared where it enters the fairing, down to a trunnion ankle; the armoured shin
# fairing (frame body about 0.9 wide, red plate wrapped over its outer face, chamfers and the top
# of its sides, a raised panel 3 cm inside the plate's edges, a raised red stripe, six fasteners,
# a dark kick strip at its foot, two ribs on its inner face); a two-step clipped-corner foot
# (tread sole and flange, frame block) with a sloped skirt on its outer corner and a red stripe
# down it; a shock strut beside the main one (collared sleeve, bright piston, torque links); the
# drag brace M.GEAR_BRACE (r 0.10) and a lighter side brace; a hydraulic line down the strut's
# inner flange and the fairing's inner face, clamped; the blue pad lamp.
#
# For the page:
# - no faces are left free for livery: the legs carry no drawn livery.
# - the lamp ('lamp_blue', 0.19 x 0.04) faces +z (dorsal legs) / -z (ventral legs), its middle at
#   (+-3.39, 0.19, +-2.94): 9 cm further out than today's (2.85), which sat inside the pad.
# - each leg's pivot is M.GEAR[name][0]; the hinge pin's axis lies along the chamfer face,
#   (-0.707, 0, 0.707) for starboard dorsal, through (+-2.51, 3.50, +-1.86).
# - the pads' outer edges reach |x| 3.88 and |z| 3.06; the soles sink to y = -0.004 (sizes.json rounds it to 0).
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

UP = Vector((0, 1, 0))


def tris(bm):
    return sum(len(f.verts) - 2 for f in bm.faces)


def rod(r, h, centre, axis, segments=16):
    """A closed cylinder of length h along axis, centred on centre, its two caps single n-gons
    (4n - 4 triangles: a fan cap costs two more each)."""
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.cos(2 * math.pi * k / segments), y, -r * math.sin(2 * math.pi * k / segments)))
              for k in range(segments)] for y in (-h / 2, h / 2)]
    for k in range(segments):
        j = (k + 1) % segments
        bm.faces.new((rings[0][k], rings[0][j], rings[1][j], rings[1][k]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    shipkit.along(bm, axis)
    return kit.move(bm, *centre)


def prism(rings):
    """A closed solid through rings of 3D points (each ring the same count), capped at both ends."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(rings[0])
    for a, b in zip(vs, vs[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(vs[0])
    bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def clip(hw, out, inn, c):
    """An eight-sided outline (x across, z out) with clipped corners: hw half wide, out to +z,
    inn to -z, corners clipped by c."""
    return [(hw - c, out), (-(hw - c), out), (-hw, out - c), (-hw, -inn + c),
            (-(hw - c), -inn), (hw - c, -inn), (hw, -inn + c), (hw, out - c)]


def stud(at, normal, along, s=0.03, h=0.012):
    """A square-headed fastener s across, h proud, its foot sunk 3 mm (12 triangles)."""
    n, a = Vector(normal).normalized(), Vector(along).normalized()
    b = n.cross(a)
    c = Vector(at) + n * (h / 2 - 0.0015)
    return prism([[c + n * (t * (h + 0.003) / 2) + a * (x * s / 2) + b * (z * s / 2)
                   for x, z in ((1, 1), (-1, 1), (-1, -1), (1, -1))] for t in (-1, 1)])


# ---- the leg's fixed points (starboard dorsal) --------------------------------------------------
TOP, FOOT = M.GEAR['gear_sd']
F = Vector(FOOT)                                            # the pad's middle on the deck
FACE_N = Vector((1, 0, 1)).normalized()                     # the engineering block's chamfer face
_face = M.corners(3.5)[0]                                   # a point of that face (x, z) at the hinge's height
_off = (Vector(TOP).x + Vector(TOP).z - _face[0] - _face[1]) / math.sqrt(2)
# the pivot's foot on the chamfer face, at the hinge's height y 3.5
ON_FACE = Vector(TOP) - FACE_N * _off + Vector((0, 3.5 - TOP[1], 0))
HINGE = ON_FACE + FACE_N * 0.14                             # the hinge pin's middle, 14 cm off the face
ANKLE = Vector((3.23, 0.47, 2.49))                          # the trunnion's middle over the pad
AXIS = (HINGE - ANKLE).normalized()                         # up the leg
OUT0 = Vector((1, 0, 0.9)).normalized()                     # the splay's outward diagonal
OUT = (OUT0 - AXIS * OUT0.dot(AXIS)).normalized()           # the leg's outer face's normal
SIDE = AXIS.cross(OUT).normalized()                         # across the leg
LENGTH = (HINGE - ANKLE).length


def leg_pt(x, l, z):
    """A point in the leg's frame: x across (SIDE), l up the leg from the ankle, z out (OUT)."""
    return ANKLE + SIDE * x + AXIS * l + OUT * z


STRUT = ((0.0, 0.40, 0.34), (LENGTH - 0.02, 0.30, 0.28))   # (l, wide across, deep out) at the ankle and the eye
FLANGE_T = 0.045                                            # the flanges' thickness (out)
WEB = 0.09                                                  # the web's half thickness (across)


def strut_dims(l):
    (l0, w0, d0), (l1, w1, d1) = STRUT
    p = (l - l0) / (l1 - l0)
    return w0 + (w1 - w0) * p, d0 + (d1 - d0) * p


def strut():
    """The main strut: an I-section beam, flanges out and in, its web across, 0.40 x 0.34 at the
    ankle tapering to 0.30 x 0.28 at the eye; the open channels face across the leg, each cut in
    three pockets by two ribs; a collar where it enters the fairing."""
    rings = []
    for l, w, d in STRUT:
        hw, hd, t = w / 2, d / 2, FLANGE_T
        rings.append([leg_pt(x, l, z) for x, z in (
            (hw, hd), (-hw, hd), (-hw, hd - t), (-WEB, hd - t), (-WEB, -hd + t), (-hw, -hd + t),
            (-hw, -hd), (hw, -hd), (hw, -hd + t), (WEB, -hd + t), (WEB, hd - t), (hw, hd - t))])
    beam = prism(rings)
    ribs = []
    for l in (2.25, 2.65):                                  # above the fairing, where the channels show
        w, d = strut_dims(l)
        for s in (-1, 1):
            x0, x1, z = s * (WEB - 0.01), s * (w / 2 - 0.012), d / 2 - FLANGE_T + 0.01
            ribs.append(prism([[leg_pt(x, l + t, zz) for x, zz in ((x0, z), (x1, z), (x1, -z), (x0, -z))] for t in (-0.02, 0.02)]))
    w, d = strut_dims(2.0)
    collar = prism([[leg_pt(x, l, z) for x, z in clip(w / 2 + 0.03, d / 2 + 0.03, d / 2 + 0.03, 0.04)] for l in (1.90, 2.04)])
    return beam, kit.join(*ribs), collar


FAIR = [(0.25, 0.41, 0.31, 0.25, 0.10), (0.55, 0.46, 0.34, 0.26, 0.12),   # (l, half wide, out, in, clip)
        (1.62, 0.43, 0.32, 0.25, 0.11), (1.92, 0.28, 0.24, 0.22, 0.08)]
KICK = (0.13, 0.28)                                         # the dark kick strip round the fairing's foot (l)
DROP = 0.13                                                 # how far the red wraps down the fairing's sides


def fair_at(l):
    """The fairing's row (l, half wide, out, in, clip) at l, straight between FAIR's rows."""
    i = 0
    while i < len(FAIR) - 2 and l > FAIR[i + 1][0]:
        i += 1
    a, b = FAIR[i], FAIR[i + 1]
    p = (l - a[0]) / (b[0] - a[0])
    return (l,) + tuple(a[k] + (b[k] - a[k]) * p for k in range(1, 5))


def wrap_plate(hw, o, c, lift, sink, drop=DROP):
    """The red armour over the fairing's outer face and its two outer chamfers: the outline of
    that bent strip from lift proud of the faces to sink under them (x across, z out)."""
    k = math.tan(math.pi / 8)                               # an offset's step along a 45 degree corner
    outer = [(hw + lift, o - c - drop), (hw + lift, o - c + lift * k), (hw - c + lift * k, o + lift),
             (-(hw - c + lift * k), o + lift), (-(hw + lift), o - c + lift * k), (-(hw + lift), o - c - drop)]
    inner = [(-(hw - sink), o - c - drop), (-(hw - sink), o - c - sink * k), (-(hw - c - sink * k), o - sink),
             (hw - c - sink * k, o - sink), (hw - sink, o - c - sink * k), (hw - sink, o - c - drop)]
    return outer + inner


def fairing():
    """The armoured shin: the frame body, the red plate wrapped over its outer face, chamfers and
    the top of its sides, a raised panel 3 cm inside the plate's edges (the step reads as the panel
    line), the raised red stripe, six fasteners in the plate's side rims, the dark kick strip at
    its foot, and two ribs and a clamped hose on its inner face."""
    body = prism([[leg_pt(x, l, z) for x, z in clip(hw, o, i, c)] for l, hw, o, i, c in FAIR])
    prow = (fair_at(KICK[1] - 0.01), FAIR[1], FAIR[2])
    plate = prism([[leg_pt(x, l, z) for x, z in wrap_plate(hw, o, c, 0.016, 0.01)] for l, hw, o, i, c in prow])
    irow = (fair_at(FAIR[1][0] + 0.03), fair_at(FAIR[2][0] - 0.03))
    panel = prism([[leg_pt(x, l, z) for x, z in wrap_plate(hw, o, c, 0.024, -0.008, DROP - 0.03)] for l, hw, o, i, c in irow])
    stripe = prism([[leg_pt(x, l, z) for x, z in ((0.065, o + 0.045), (-0.065, o + 0.045), (-0.085, o + 0.025),
                                                     (-0.085, o + 0.0), (0.085, o + 0.0), (0.085, o + 0.025))]
                    for l, hw, o, i, c in irow])
    studs = []
    for l in (0.45, 1.00, 1.50):
        _, hw, o, i, c = fair_at(l)
        for s in (-1, 1):
            studs.append(stud(leg_pt(s * (hw + 0.016), l, o - c - DROP + 0.015), SIDE * s, AXIS))
    g = 0.018
    kick = prism([[leg_pt(x, l, z) for x, z in clip(hw + g, o + g, i + g, c)] for l, hw, o, i, c in (fair_at(KICK[0]), fair_at(KICK[1]))])
    ribs = []
    for x in (-0.20, 0.20):
        ribs.append(prism([[leg_pt(x + dx, l, -(fair_at(l)[3] - 0.005 + dz)) for dx, dz in ((0.018, 0), (-0.018, 0), (-0.018, 0.04), (0.018, 0.04))]
                           for l in (0.40, 1.75)]))
    return body, plate, panel, stripe, kit.join(*studs), kick, kit.join(*ribs)


def foot():
    cx, cz = F.x, F.z
    def ring(y, hw, hd, c, dx=0.0, dz=0.0):
        return [Vector((cx + dx + x, y, cz + dz + z)) for x, z in (
            (hw - c, hd), (-(hw - c), hd), (-hw, hd - c), (-hw, -(hd - c)), (-(hw - c), -hd), (hw - c, -hd), (hw, -(hd - c)), (hw, hd - c))]
    sole = prism([ring(-0.004, 0.52, 0.45, 0.16), ring(0.07, 0.54, 0.47, 0.17)])
    flange = prism([ring(0.06, 0.58, 0.51, 0.19), ring(0.13, 0.58, 0.51, 0.19)])
    upper = prism([ring(0.12, 0.47, 0.40, 0.22), ring(0.20, 0.47, 0.40, 0.22), ring(0.30, 0.38, 0.33, 0.17, -0.04, -0.035)])
    # the skirt: a plate on the outer clipped corner, from the flange up the slope, its red stripe on it
    a0, b0 = Vector((cx + 0.47, 0.125, cz + 0.18)), Vector((cx + 0.25, 0.125, cz + 0.40))
    a1, b1 = Vector((cx + 0.34, 0.30, cz + 0.125)), Vector((cx + 0.17, 0.30, cz + 0.295))
    def slab(p0, p1, p2, p3, lift, sink, shrink=0.0):
        n = (p1 - p0).cross(p2 - p0).normalized()
        if n.dot(Vector((1, 0, 1))) < 0:
            n = -n
        mid = (p0 + p1 + p2 + p3) / 4
        pts = [mid + (p - mid) * (1 - shrink) for p in (p0, p1, p3, p2)]
        return prism([[p - n * sink for p in pts], [p + n * lift for p in pts]]), n
    skirt, n = slab(a0, b0, a1, b1, 0.025, 0.01)
    m0, m1 = (a0 + b0) / 2, (a1 + b1) / 2
    w0, w1 = (b0 - a0).normalized() * 0.045, (b1 - a1).normalized() * 0.045
    stripe, _ = slab(m0 - w0 + Vector((0, 0.01, 0)), m0 + w0 + Vector((0, 0.01, 0)), m1 - w1 - Vector((0, 0.012, 0)), m1 + w1 - Vector((0, 0.012, 0)), 0.04, -0.015)
    # grip bars on the block's top, on its inner side, away from the ankle's yoke
    grips = []
    for k in (-1, 0, 1):
        c = Vector((cx - 0.22, 0.30, cz - 0.20)) + Vector((1, 0, -1)).normalized() * (k * 0.07)
        bar = kit.box(0.035, 0.03, 0.28, bevel=0.0)
        kit.turn(bar, 'y', 45)
        grips.append(kit.move(bar, c.x, 0.30 + 0.01, c.z))
    lamp = kit.box(0.19, 0.043, 0.04, at=(3.39, 0.19, 2.94), bevel=0.0)
    return sole, flange, upper, skirt, stripe, kit.join(*grips), lamp


def lug(centre, axis_out, thick, r, base_len, half, at_side):
    """A clevis lug: a plate thick along the pin axis, from its foot base_len back from the pin
    to a round end r about the pin; half its foot's height. centre is the pin's middle."""
    pts = [(-base_len, -half)]
    for k in range(5):
        a = -math.pi / 2 + math.pi * k / 4
        pts.append((r * math.cos(a), r * math.sin(a)))
    pts.append((-base_len, half))
    bm = kit.extrude(pts, thick, bevel=0.0, plane='xy')
    e1 = Vector(axis_out).normalized()
    e2 = UP - e1 * UP.dot(e1)
    e2.normalize()
    e3 = e1.cross(e2)
    for v in bm.verts:
        x, y, z = v.co
        v.co = centre + e1 * x + e2 * y + e3 * (z + at_side)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def hinge():
    plate = kit.box(0.60, 0.50, 0.08, bevel=0.0)
    shipkit.place(plate, ON_FACE + FACE_N * 0.02 + Vector((0, 0.03, 0)), FACE_N)
    kit.move(plate, *(-FACE_N * 0.04))
    lugs = kit.join(*(lug(HINGE, FACE_N, 0.055, 0.12, 0.16, 0.16, s * 0.19) for s in (-1, 1)))
    # the lugs' plane is FACE_N x UP; their side axis e3 = FACE_N x (UP) -> pin along it
    e3 = FACE_N.cross(UP).normalized()
    pin = rod(0.07, 0.52, HINGE, e3, segments=16)
    eye = rod(0.15, 0.31, HINGE, e3, segments=10)
    bolts = []
    for s in (-1, 1):
        for dy in (-0.17, 0.17):
            p = ON_FACE + FACE_N * 0.02 + e3 * (s * 0.26) + Vector((0, 0.03 + dy, 0))
            bolts.append(stud(p, FACE_N, UP))
    return plate, lugs, pin, eye, kit.join(*bolts)


def ankle():
    housing = rod(0.15, 0.30, ANKLE, SIDE, segments=10)
    pin = rod(0.06, 0.50, ANKLE, SIDE, segments=6)
    cheeks = []
    for s in (-1, 1):
        o = (OUT - UP * OUT.dot(UP)).normalized()
        outline = [(-0.13, -0.19), (0.13, -0.19), (0.10, 0.0), (0.0, 0.10), (-0.10, 0.0)]
        cheeks.append(prism([[ANKLE + o * x + UP * y + SIDE * (s * 0.20 + t) for x, y in outline] for t in (-0.025, 0.025)]))
    return housing, pin, kit.join(*cheeks)


SHOCK_X = -0.62                                             # the shock strut beside the main one, across the leg


def shock():
    top_l, gland_l, low_l = 2.20, 1.25, -0.02
    sleeve = kit.join(rod(0.11, 0.08, leg_pt(SHOCK_X, gland_l + 0.04, 0.0), AXIS, segments=10),
                      rod(0.09, top_l - gland_l - 0.06, leg_pt(SHOCK_X, (top_l + gland_l + 0.06) / 2, 0.0), AXIS, segments=10))
    piston = rod(0.05, gland_l + 0.05 - low_l - 0.03, leg_pt(SHOCK_X, (gland_l + 0.05 + low_l + 0.03) / 2, 0.0), AXIS, segments=10)
    # the sleeve's head bolted to the strut by a bracket above the fairing
    head = prism([[leg_pt(x, l, z) for x, z in ((0.0, 0.07), (SHOCK_X, 0.07), (SHOCK_X, -0.07), (0.0, -0.07))] for l in (2.06, 2.18)])
    # the piston's foot: an eye on a lug standing on the foot's block
    foot_c = leg_pt(SHOCK_X, low_l, 0.0)
    footlug = kit.box(0.10, foot_c.y - 0.27 + 0.05, 0.10, at=(foot_c.x, (foot_c.y + 0.27) / 2, foot_c.z), bevel=0.0)
    # torque links: two bars from the gland and the piston's foot to a knee standing out
    knee = leg_pt(SHOCK_X, 0.62, 0.20)
    links = kit.join(shipkit.beam(leg_pt(SHOCK_X, gland_l + 0.03, 0.08), knee, 0.022, bevel=0.0, square=True),
                     shipkit.beam(leg_pt(SHOCK_X, 0.06, 0.07), knee, 0.022, bevel=0.0, square=True))
    return sleeve, piston, head, footlug, links


def braces():
    h, l = Vector(M.GEAR_BRACE[0]), Vector(M.GEAR_BRACE[1])
    d = (l - h).normalized()
    stop = l - d * 0.27                                     # the tube ends at the fairing's inner face
    tube = rod(0.10, (stop - h).length - 0.16, (h + stop) / 2, d, segments=10)
    side = d.cross(UP).normalized()
    ends = []
    for p in (h + d * 0.04, stop + d * 0.06):
        blk = kit.box(0.19, 0.12, 0.13, bevel=0.0)
        shipkit.along(blk, d)
        kit.move(blk, *p)
        ends.append(blk)
    pins = kit.join(*(rod(0.035, 0.25, p, side, segments=6) for p in (h + d * 0.04, stop + d * 0.06)))
    # the hull's bracket the brace hangs from, sunk into the tail
    mount = kit.box(0.20, 0.16, 0.24, at=(h.x, h.y + 0.07, h.z), bevel=0.0)
    # the lighter side brace: from the strut over the fairing to the hull's underside
    s0, s1 = leg_pt(-0.06, 2.0, -0.12), Vector((1.55, 2.97, 1.78))   # clear of the corner jet's plume
    sb = rod(0.04, (s1 - s0).length, (s0 + s1) / 2, s1 - s0, segments=6)
    return tube, kit.join(*ends, mount), pins, sb


def pipe():
    """The hydraulic line: down the strut's inner flange, over the fairing's shoulder and down its
    inner face between the ribs, clamped at three points."""
    def z_strut(l):
        return -(strut_dims(l)[1] / 2 + 0.017)
    def z_fair(l):
        return -(fair_at(l)[3] + 0.017)
    pts = [leg_pt(0.0, LENGTH - 0.32, z_strut(LENGTH - 0.32)), leg_pt(0.0, 2.08, z_strut(2.08)),
           leg_pt(0.0, 1.80, z_fair(1.80)), leg_pt(0.0, 0.42, z_fair(0.42))]
    line = kit.tube(pts, 0.015, segments=5, steps=1)
    clamps = [stud(leg_pt(0.0, LENGTH - 0.6, z_strut(LENGTH - 0.6) + 0.004), -OUT, AXIS, s=0.045, h=0.035)]
    for l in (0.9,):
        clamps.append(stud(leg_pt(0.0, l, z_fair(l) + 0.004), -OUT, AXIS, s=0.045, h=0.035))
    return line, kit.join(*clamps)


def one_leg():
    """The starboard-dorsal leg's pieces as [(paint, bmesh)]."""
    beam, ribs, collar = strut()
    pieces = [('frame', beam), ('frame', ribs), ('alloy', collar)]
    body, plate, panel, stripe, studs, kick, iribs = fairing()
    pieces += [('frame', body), ('red', plate), ('red', panel), ('red', stripe), ('alloy', studs), ('tread', kick), ('frame', iribs)]
    sole, flange, upper, skirt, sstripe, grips, lamp = foot()
    pieces += [('tread', sole), ('tread', flange), ('frame', upper), ('frame', skirt), ('red', sstripe),
               ('edge', grips), ('lamp_blue', lamp)]
    plate_h, lugs, pin, eye, hbolts = hinge()
    pieces += [('frame', plate_h), ('frame', lugs), ('alloy', pin), ('edge', eye), ('alloy', hbolts)]
    housing, apin, cheeks = ankle()
    pieces += [('edge', housing), ('alloy', apin), ('frame', cheeks)]
    sleeve, piston, head, footlug, links = shock()
    pieces += [('frame', sleeve), ('edge', piston), ('frame', head), ('frame', footlug), ('frame', links)]
    tube, ends, pins, sb = braces()
    pieces += [('frame', tube), ('frame', ends), ('alloy', pins), ('frame', sb)]
    line, clamps = pipe()
    pieces += [('void', line), ('alloy', clamps)]
    return pieces


def build(stand):
    for name, flip in (('gear_sd', ()), ('gear_sv', ('z',)), ('gear_pd', ('x',)), ('gear_pv', ('x', 'z'))):
        for paint, bm in one_leg():
            for axis in flip:
                kit.mirror(bm, axis)
            stand.add(name, paint, bm)
