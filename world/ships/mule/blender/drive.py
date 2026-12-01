# The Mule's drive, modelled for its Blender hull: the two big engines on their faired pylons and
# braces, the small centre engine on the spine's aft face, the four lift thrusters at the leg
# roots, the navigation and tail lamps (all on node 'body'), and the four landing legs, each whole
# on its own node (leg_fp, leg_fs, leg_rp, leg_rs) built in ship coordinates about its root hinge.
# Frame: the contract's: metres, +z the nose, +y up, the deck at y = 0, +x port. Every number is
# measures.py's (import measures as M); nothing goes aft of z -12.35 or beyond |x| 7.57.
#
# For the page:
# - The pylon tops, flat at y 6.2, x 1.98..2.42 each side, z -9.95..-8.55, facing +y: ML-12.
# - Each cowl's outer flank, M.DANGER_FACE (z -8.75, 0.9 along z by 0.29 at y 5.95, facing
#   outboard) and crown, M.NOSTEP_FACE (z -9.6, 0.9 by 0.2 at y 7.246, facing +y): the cowl is a
#   true cylinder of radius 1.296 there, no seam or fitting on it.
# - Each lift housing's placard boss, facing +z, its face at lip z + 0.37, 0.34 wide by 0.16 high
#   about lip y + 0.5: the DANGER placard.
# - The engines' throats: paints throat_mains (both big engines), throat_centre, throat_lifts.
#   Throat plugs: big engines at z -10.56 facing aft, the centre engine at z -11.63 facing aft,
#   each lift at y lip + 0.37 facing down.
# - The lamps: lamp_red lens at M.NAV['red'], lamp_green at M.NAV['green'], lamp_work at
#   M.NAV['tail'] and on each leg's lower strut at y M.LEG_LAMP_Y, facing outboard.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

SEG = 24                                                # round things: bells, wheels, rings
COWL_SEG = 36                                           # the big cowls
SMOOTH = {'rubber': 95, 'bell': 50, 'heat': 50, 'plate': 40, 'steel': 50, 'dark': 50, 'chrome': 50}  # tyres, bells and tubes shade round across their few sides


def rev(profile, at, direction, segments=SEG, closed=False, solid=True):
    """A lathe of (radius, s) points, s measured from at along direction. solid False: an open
    band (a sheet) whose faces keep the lathe's own winding: listed with s rising it faces out,
    with s falling it faces in."""
    bm = kit.lathe(profile, segments, closed=closed)
    shipkit.along(bm, direction)
    kit.move(bm, *at)
    if solid:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def rod(p0, p1, r, segments=8):
    """A plain round rod between two points, flat ends: 4 * segments triangles."""
    a, b = Vector(p0), Vector(p1)
    return rev([(0.0, 0.0), (r, 0.0), (r, (b - a).length), (0.0, (b - a).length)], tuple(a), tuple(b - a), segments)


def block(w, h, d, at, bevel=0.0):
    """A box; bevel 0 is 12 triangles, any bevel 44."""
    return kit.box(w, h, d, at=tuple(at), bevel=bevel)


class Bag:
    """Pieces gathered by paint, joined and added at the end."""

    def __init__(self):
        self.by = {}

    def add(self, paint, bm):
        self.by.setdefault(paint, []).append(bm)

    def put(self, stand, node):
        for paint, bms in self.by.items():
            bm = kit.join(*bms)
            stand.add(node, paint, bm, smooth=SMOOTH.get(paint, 35))


def seam_ring(c, r, z, width=0.015, lift=0.0025, segments=COWL_SEG):
    bm = bmesh.new()
    rr = r + lift
    a = [bm.verts.new((c[0] + rr * math.sin(math.tau * k / segments), c[1] + rr * math.cos(math.tau * k / segments), z - width / 2)) for k in range(segments)]
    b = [bm.verts.new((c[0] + rr * math.sin(math.tau * k / segments), c[1] + rr * math.cos(math.tau * k / segments), z + width / 2)) for k in range(segments)]
    for k in range(segments):
        j = (k + 1) % segments
        bm.faces.new((b[k], b[j], a[j], a[k]))
    return bm


def seam_line(c, r, u, z0, z1, width=0.015, lift=0.0025):
    bm = bmesh.new()
    rr = r + lift
    du = width / 2 / r
    pts = []
    for z in (z0, z1):
        pts.append([bm.verts.new((c[0] + rr * math.sin(u + s * du), c[1] + rr * math.cos(u + s * du), z)) for s in (-1, 1)])
    bm.faces.new((pts[0][0], pts[0][1], pts[1][1], pts[1][0]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:                                  # face out, away from the axis
        n = f.normal
        mid = f.calc_center_median()
        if n.dot(Vector((mid.x - c[0], mid.y - c[1], 0))) < 0:
            f.normal_flip()
    return bm


def hoop(at, direction, r, s, h, proud, segments=SEG):
    """A raised hoop rib round a surface of radius r at s along direction: a ridge proud of it, its
    feet sunk 4 mm (an open band: 2 * 2 * segments triangles)."""
    return rev([(r - 0.004, s - h), (r + proud, s), (r - 0.004, s + h)], at, direction, segments, solid=False)


def on_cowl(bm, c, r, ang, z, sink=0.0):
    """Puts a shape built in the local frame (x round the cowl, y along +z, z out) on the cowl of
    radius r about c at angle ang from the crown (toward +x), its middle at z."""
    n = Vector((math.sin(ang), math.cos(ang), 0.0))
    return shipkit.place(bm, (c[0] + n.x * (r - sink), c[1] + n.y * (r - sink), z), tuple(n), up=(0, 0, 1))


def bell_set(bag, at, direction, r_exit, length, wall, plug_paint, plug_r, liner=True, segments=SEG, nodes=(0.2, 0.5), hoops=0, manifold=False):
    """A bell whose throat is at 'at', flaring along direction to r_exit at length: a shell with
    wall thickness and a short chamber stub, a heat liner inside its deep part, a soot band at the
    lip and a throat plug in plug_paint facing out of the mouth. Gives the bell's curve."""
    rt = r_exit * 0.45
    L = length
    S = [0.0] + [k * L for k in nodes] + [L]
    bell = lambda s: rt + (r_exit - rt) * (max(s, 0.0) / L) ** 0.62
    w = wall
    outer = [(0.0, -0.12 * L), (rt + w, -0.12 * L)] + [(bell(s) + w, s) for s in S[1:]]
    inner = [(bell(s) - 0.003, s) for s in reversed(S)] + [(0.0, 0.0)]
    bag.add('bell', rev(outer + inner, at, direction, segments))
    if liner:
        SL = [0.93 * L, 0.3 * L]                           # a sheet 6 mm inside the wall, facing in
        bag.add('heat', rev([(bell(s) - 0.009, s) for s in SL], at, direction, segments, solid=False))
    sa, sb = L - 0.1, L - 0.035                             # a heat stain round the outer lip, soot at the lip itself
    bag.add('heat', rev([(bell(sa) + w + 0.0025, sa), (bell(sb) + w + 0.0025, sb)], at, direction, segments, solid=False))
    bag.add('soot', rev([(bell(sb) + w + 0.0025, sb), (r_exit + w - 0.001, L - 0.001)], at, direction, segments, solid=False))  # its edge tucks into the wall: no back face at the lip
    for k in range(hoops):                                  # stiffening hoops along the bell
        s = L * (0.3 + 0.48 * k / max(1, hoops - 1)) if hoops > 1 else L * 0.55
        bag.add('steel', hoop(at, direction, bell(s) + w, s, 0.022, 0.016 + 0.004 * k, segments))
    if manifold:                                            # the coolant manifold round the neck
        mr = rt * 1.3 + w
        bag.add('steel', rev([(rt + w - 0.004, -0.09 * L), (mr + 0.03, -0.03 * L), (rt + w - 0.004, 0.03 * L)], at, direction, segments, closed=True))
    d = Vector(direction).normalized()
    pc = Vector(at) + d * 0.006
    bag.add(plug_paint, rev([(0.0, 0.0), (plug_r, 0.0), (0.0, 0.03)], tuple(pc), direction, 12))
    return bell


def clevis(bag, p, toward, r, paint='steel'):
    """A clevis at p on a rod going toward 'toward': a fork block and the pin across it."""
    d = (Vector(toward) - Vector(p)).normalized()
    side = d.cross(Vector((0, 1, 0)))
    if side.length < 0.2:
        side = d.cross(Vector((1, 0, 0)))
    side.normalize()
    q = Vector(p)
    fork = block(r * 2.4, r * 2.2, r * 2.6, (0, 0, 0))
    shipkit.along(kit.turn(fork, 'x', 90), d)
    bag.add(paint, kit.move(fork, *q))
    bag.add(paint, rod(q - side * r * 1.5, q + side * r * 1.5, r * 0.55, 4))


def nacelle(bag, x, lamp_paint, lamp_at):
    """One big engine at axis x (port +4.6), with its pylon, lines, braces and lamp."""
    _, ax, ay, lip, r_exit, L, rc, z0, z1, tip = M.MAINS[0]
    sgn = 1 if x > 0 else -1
    c = (x, ay)
    # cowl and ogive nose: a lathe along +z, a recessed annulus on its aft face
    prof = [(0.0, z0 + 0.12), (1.24, z0), (rc, z0 + 0.055), (rc, z1),
            (1.215, z1 + 0.02), (1.02, z1 + 0.4), (0.44, tip - 0.1), (0.0, tip - 0.1)]
    bag.add('plate', rev(prof, (x, ay, 0.0), (0, 0, 1), COWL_SEG))
    # the nose cap: a stepped steel cone on the ogive's flat front
    bag.add('steel', rev([(0.0, tip - 0.115), (0.4, tip - 0.115), (0.36, tip - 0.04), (0.0, tip)], (x, ay, 0.0), (0, 0, 1), SEG))
    # hoop flanges at the cowl's two breaks (clear of the livery patches), a seam line under it
    bag.add('steel', hoop((x, ay, 0.0), (0, 0, 1), rc, z0 + 0.22, 0.04, 0.02, COWL_SEG))
    for u in (2.45, -2.45):
        bag.add('seam_plate', seam_line(c, rc, u * sgn, z0 + 0.26, z1 - 0.14))
    # an access door low on the outer flank: a raised panel, its hinge along the top, two latches
    ang = sgn * math.radians(125)
    zd = -9.62
    bag.add('plate', on_cowl(block(0.3, 0.56, 0.034, (0, 0, 0), bevel=0.008), c, rc, ang, zd, sink=0.009))
    bag.add('seam_plate', on_cowl(block(0.322, 0.582, 0.03, (0, 0, 0)), c, rc, ang, zd, sink=0.012))
    bag.add('steel', on_cowl(rod((0.17, -0.25, 0.0), (0.17, 0.25, 0.0), 0.014, 6), c, rc, ang, zd, sink=0.006))
    for zl in (-0.17, 0.17):
        bag.add('steel', on_cowl(block(0.05, 0.035, 0.03, (-0.13, zl, 0.0)), c, rc, ang, zd, sink=0.0))
    # a vent louvre forward of it: a frame and four slats
    zv = -8.72
    bag.add('dark', on_cowl(block(0.26, 0.4, 0.02, (0, 0, 0)), c, rc, ang, zv, sink=0.005))
    for k in range(4):
        sl = block(0.22, 0.03, 0.05, (0, 0, 0))
        kit.turn(sl, 'x', -35)
        bag.add('plate', on_cowl(kit.move(sl, 0.0, -0.135 + 0.09 * k, 0.0), c, rc, ang, zv, sink=0.012))
    # the bell, its throat at lip + length, pointing aft
    throat = lip + L
    w = r_exit * 0.04
    bell = bell_set(bag, (x, ay, throat), (0, 0, -1), r_exit, L, w, 'throat_mains', 0.45, nodes=(0.3,), hoops=0)
    # the gimbal ring round the neck
    rg = bell(throat - M.GIMBAL_Z) + w
    bag.add('steel', hoop((x, ay, M.GIMBAL_Z), (0, 0, 1), rg - w * 0.5, 0.0, 0.07, 0.07))
    # two actuators from the cowl's aft face to the bell, above and inboard
    for ang in (0.0, -math.pi / 2 * sgn):
        dx, dy = math.sin(ang), math.cos(ang)
        zb = z0 - 0.75
        rb = bell(throat - zb) + w
        p0 = Vector((x + dx * 1.0, ay + dy * 1.0, z0 + 0.01))
        p1 = Vector((x + dx * (rb + 0.06), ay + dy * (rb + 0.06), zb))
        d = (p1 - p0).normalized()
        bag.add('steel', rod(p0 + d * 0.05, p0 + d * 0.44, 0.065, 6))
        bag.add('chrome', rod(p0 + d * 0.42, p1 - d * 0.05, 0.032, 6))
        clevis(bag, p1, p0, 0.035)
    # the pylon: a stub wing from the spine's flank into the cowl, a rounded leading edge forward
    xa, xb = sgn * (M.SPINE['half'] - 0.02), x - sgn * (rc - 0.14)
    outline = [(-8.45, 6.2), (-10.1, 6.2), (-10.49, 6.17), (-10.5, 6.11), (-10.0, 5.86), (-9.2, 5.72),
               (-8.5, 5.72), (-8.22, 5.8), (-8.1, 5.95), (-8.18, 6.12), (-8.3, 6.19)]
    bag.add('plate', kit.extrude(outline, abs(xb - xa), bevel=0.0, plane='zy', at=((xa + xb) / 2, 0, 0)))
    # the root fillet on the spine's flank and the saddle on the cowl: fuller sections, stepped
    # down onto the pylon, their tops under the pylon's so the lettered top stays one flat face
    root = [(-8.3, 6.17), (-10.25, 6.17), (-10.68, 6.06), (-10.2, 5.62), (-8.4, 5.5), (-7.92, 5.85), (-8.0, 6.08)]
    mid = [(-8.38, 6.185), (-10.15, 6.185), (-10.58, 6.08), (-10.1, 5.7), (-8.42, 5.6), (-8.02, 5.9), (-8.1, 6.1)]
    bag.add('plate', kit.extrude(root, 0.14, bevel=0.0, plane='zy', at=(sgn * (M.SPINE['half'] + 0.05), 0, 0)))
    bag.add('plate', kit.extrude(mid, 0.12, bevel=0.0, plane='zy', at=(sgn * (M.SPINE['half'] + 0.17), 0, 0)))
    bag.add('plate', kit.extrude(root, 0.22, bevel=0.0, plane='zy', at=(sgn * (x - sgn * 1.2), 0, 0)))
    bag.add('plate', kit.extrude(mid, 0.12, bevel=0.0, plane='zy', at=(sgn * (x - sgn * 1.36), 0, 0)))
    for xs in (1.72, 2.7):                                  # hairline seams across its top, clear of the lettering
        bag.add('seam_plate', block(0.015, 0.004, 1.5, (sgn * xs, 6.2, -9.3)))
    # feed lines along its top, clipped
    lx0, lx1 = sgn * 1.4, sgn * 3.7
    bag.add('steel', rod((lx0, 6.28, -10.25), (lx1, 6.28, -10.25), 0.055, 8))
    bag.add('rubber', rod((lx0, 6.28, -8.35), (lx1, 6.28, -8.35), 0.04, 8))
    for xc in (2.75,):
        for zc, rr in ((-10.25, 0.055),):
            bag.add('steel', block(0.05, rr * 2 + 0.1, rr * 2 + 0.05, (sgn * xc, 6.18 + rr + 0.04, zc)))
    # braces: struts from foot blocks on the spine's flank to the nacelle, clevis and pin each end
    for p, q in M.BRACES:
        p = Vector((sgn * p[0], p[1], p[2]))
        q = Vector((sgn * q[0], q[1], q[2]))
        d = (q - p).normalized()
        bag.add('steel', rod(p + d * 0.1, q - d * 0.08, 0.075, 6))
        clevis(bag, p + d * 0.08, q, 0.05)
        clevis(bag, q - d * 0.05, p, 0.05)
    # navigation lamp: a faired housing on the cowl's outer flank, the lens at the point
    lx, ly, lz = lamp_at
    bag.add('plate', rev([(0.0, -0.14), (0.1, -0.14), (0.085, 0.0), (0.0, 0.03)], (lx - sgn * 0.07, ly, lz), (sgn, 0, 0), 10))
    bag.add(lamp_paint, rev([(0.0, -0.03), (0.055, -0.03), (0.04, 0.02), (0.0, 0.035)], (lx - sgn * 0.035, ly, lz), (sgn, 0, 0), 10))


def centre(bag):
    _, ax, ay, lip, r_exit, L, rc, z0, z1, _ = M.MAINS[2]
    prof = [(0.0, z0 + 0.06), (rc - 0.04, z0), (rc, z0 + 0.045), (rc, z1 + 0.02), (0.0, z1 + 0.02)]
    bag.add('plate', rev(prof, (ax, ay, 0.0), (0, 0, 1), SEG))
    throat = lip + L
    bell = bell_set(bag, (ax, ay, throat), (0, 0, -1), r_exit, L, r_exit * 0.045, 'throat_centre', 0.26, liner=False, nodes=(0.35,))
    # tail lamp on its stalk
    tx, ty, tz = M.NAV['tail']
    bag.add('steel', rod((0.0, 6.7, -11.3), (tx, ty, tz + 0.07), 0.035, 6))
    bag.add('plate', rev([(0.0, -0.06), (0.06, -0.06), (0.055, 0.0), (0.0, 0.01)], (tx, ty, tz + 0.06), (0, 0, -1), 12))
    bag.add('lamp_work', rev([(0.0, 0.0), (0.045, 0.0), (0.03, 0.02), (0.0, 0.03)], (tx, ty, tz + 0.03), (0, 0, -1), 12))


def lift(bag, at, front):
    x, y, z = at
    sgn = 1 if x > 0 else -1
    r, Lb, hr, hh = M.LIFT['r'], M.LIFT['bell'], 0.36, M.LIFT['housing']
    w = 0.014
    # the housing: a can over the bell, a domed cap
    b0 = y + 0.05
    prof = [(0.0, y + Lb + 0.025), (r + w - 0.006, y + Lb + 0.025), (hr, b0), (hr, y + hh - 0.12), (hr * 0.55, y + hh), (0.0, y + hh + 0.004)]
    bag.add('plate', rev(prof, (x, 0.0, z), (0, 1, 0), 14))
    # the bell inside it, its lip at 'at', pointing down
    rt = r * 0.45
    bell = lambda s: rt + (r - rt) * (max(s, 0.0) / Lb) ** 0.62
    th = (x, y + Lb, z)
    shell = [(0.0, -0.02), (r + w, Lb), (r - 0.003, Lb), (0.0, 0.0)]   # its outside hidden in the housing but for the last 5 cm
    bag.add('bell', rev(shell, th, (0, -1, 0), SEG))
    bag.add('throat_lifts', rev([(0.0, 0.0), (rt * 1.1, 0.0), (0.0, 0.02)], (x, y + Lb - 0.03, z), (0, -1, 0), 8))
    bag.add('soot', rev([(r + w + 0.0025, Lb - 0.06), (r + w - 0.001, Lb - 0.001)], th, (0, -1, 0), SEG, solid=False))  # its edge tucks into the wall
    # the placard boss on its forward face: its face at z + 0.37
    bag.add('plate', block(0.34, 0.16, 0.08, (x, y + 0.5, z + 0.37 - 0.04)))
    # the bracket to the hull
    root = 1.5 if front else 1.4
    xi = x - sgn * (hr - 0.03)
    bag.add('dark', block(abs(xi - sgn * root) + 0.03, 0.26, 0.18, ((xi + sgn * root) / 2, y + 0.55, z)))
    bag.add('dark', block(0.06, 0.4, 0.32, (sgn * (root + 0.02), y + 0.55, z)))   # its foot plate on the hull


def leg(stand, node, root, foot):
    bag = Bag()
    R, F = Vector(root), Vector(foot)
    K = Vector(M.knee(root, foot))
    s = 1 if R.x > 0 else -1
    # the root: a faired casting sunk in the hull, a fork of two cheeks and the hinge pin through
    # them (the leg turns about x), the chords' end fitting between the cheeks
    bag.add('dark', block(0.12, 0.46, 1.3, (R.x + s * 0.04, R.y, R.z)))
    for dz in (0.6, -0.6):
        bag.add('dark', block(0.26, 0.28, 0.08, (R.x + s * 0.16, R.y, R.z + dz)))
    bag.add('steel', rod((R.x + s * 0.16, R.y, R.z - 0.68), (R.x + s * 0.16, R.y, R.z + 0.68), 0.11, 6))
    # the truss: two chords narrowing to the knee, zig-zag diagonals, gussets at the nodes
    a0, b0 = Vector((R.x + s * 0.16, R.y - 0.02, R.z + 0.42)), Vector((R.x + s * 0.16, R.y - 0.02, R.z - 0.42))
    a1, b1 = Vector((K.x, K.y, K.z + 0.18)), Vector((K.x, K.y, K.z - 0.18))
    bag.add('steel', rod(a0, a1, 0.1, 6))
    bag.add('steel', rod(b0, b1, 0.1, 6))
    bays = 2
    pa = [a0.lerp(a1, (i + 0.2) / (bays + 0.4)) for i in range(bays + 1)]
    pb = [b0.lerp(b1, (i + 0.2) / (bays + 0.4)) for i in range(bays + 1)]
    for i in range(bays):
        p, q = (pa[i], pb[i + 1]) if i % 2 == 0 else (pb[i], pa[i + 1])
        bag.add('steel', rod(p, q, 0.05, 6))
    # the knee casting
    bag.add('dark', block(0.32, 0.34, 0.56, K))
    # the lower strut down to the oleo
    T = Vector((F.x, M.OLEO_TOP, F.z))
    bag.add('dark', rod(K, T + Vector((0, 0.15, 0)), 0.13, 6))
    # the oleo: sleeve with its gland, bright piston, torque links
    yb = M.BOGIE['axle_y']
    s_top, s_bot = M.OLEO_TOP + 0.25, 0.95
    bag.add('steel', rev([(0.0, s_bot - 0.03), (0.18, s_bot + 0.02), (0.15, s_top), (0.0, s_top)], (F.x, 0, F.z), (0, 1, 0), 10))
    bag.add('chrome', rod((F.x, yb + 0.04, F.z), (F.x, s_bot, F.z), 0.095, 8))
    up, lo = Vector((F.x, s_bot + 0.03, F.z + 0.15)), Vector((F.x, yb + 0.14, F.z + 0.11))
    kn = (up + lo) / 2 + Vector((0, 0, 0.16))
    bag.add('steel', block(0.05, 0.05, (kn - up).length + 0.04, (0, 0, 0)))
    links = bag.by['steel'].pop()
    shipkit.along(kit.turn(links, 'x', 90), kn - up)
    bag.add('steel', kit.move(links, *((up + kn) / 2)))
    bag.add('steel', rod(kn, lo, 0.025, 4))
    # the drag brace from the oleo up and aft to the hull
    D0 = Vector((F.x, M.DRAG['foot_y'], F.z))
    D1 = Vector((R.x * M.DRAG['root_x'], M.DRAG['root_y'], R.z - M.DRAG['aft']))
    d = (D1 - D0).normalized()
    bag.add('dark', rod(D0 + d * 0.1, D1 - d * 0.06, 0.065, 6))
    clevis(bag, D1 - d * 0.04, D0, 0.045)
    # the bogie: a beam along z inboard of the wheels, two wheels in tandem
    bx = F.x - s * 0.03
    bag.add('steel', block(0.12, 0.13, M.BOGIE['beam'], (bx, yb, F.z)))
    wx = F.x + s * 0.16
    # the tyre: bead, bulging sidewall, round shoulder, crown, mirrored; its crown on the deck
    tyre = [(0.24, -0.118), (0.313, -0.128), (0.34, 0.0), (0.313, 0.128), (0.24, 0.118)]
    # the wheel: inboard face, the rim's rolled lip, a recessed dish, the hub boss and its axle cap
    hub = [(0.0, -0.1), (0.25, -0.122), (0.262, 0.13), (0.0, 0.07)]   # the outboard face a dish sunk 6 cm
    for dz in (M.BOGIE['spread'], -M.BOGIE['spread']):
        cw = (wx, yb, F.z + dz)
        bag.add('rubber', rev(tyre, cw, (s, 0, 0), SEG, solid=False))
        bag.add('steel', rev(hub, cw, (s, 0, 0), SEG))
        bag.add('chrome', rod((cw[0], cw[1], cw[2]), (cw[0] + s * 0.15, cw[1], cw[2]), 0.07, 6))   # the hub boss and axle cap
    # the leg lamp on the lower strut, outboard
    t = (M.LEG_LAMP_Y - K.y) / (T.y - K.y)
    P = K.lerp(T, t) + Vector((s * 0.1, 0, 0))
    bag.add('dark', block(0.14, 0.15, 0.15, P))
    bag.add('lamp_work', rev([(0.0, 0.0), (0.06, 0.0), (0.0, 0.035)], tuple(P + Vector((s * 0.065, 0, 0))), (s, 0, 0), 10))
    bag.put(stand, node)


def build(stand):
    bag = Bag()
    nacelle(bag, 4.6, 'lamp_red', M.NAV['red'])
    nacelle(bag, -4.6, 'lamp_green', M.NAV['green'])
    centre(bag)
    for i, at in enumerate(M.LIFTS):
        lift(bag, at, i < 2)
    bag.put(stand, 'body')
    for node, root, foot in M.LEGS:
        leg(stand, node, root, foot)
