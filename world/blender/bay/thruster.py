# The thruster: a spacecraft's engine taken off its ship for overhaul, lying in the cradle's two
# saddles under the hoist. An enamelled barrel in panels (seam grooves, two bolted joint bands,
# access plates), an intake cowl at -x with a spinner and sixteen guide vanes you can see into, an
# aft thrust cone and bolted flange, a gimbal ring and two actuator struts, and a heat-stained bell
# with stiffening hoops toward +x. Fuel and coolant lines run clamped along the top, a wiring loom
# down the back, a lifting lug each side of the middle on top, and on the walk side a service panel
# is off: a framed, dark opening with pipes, a bundle of lines, a valve block and a work light.
#
# Frame: the cradle's (measures.py), metres. The axis lies along x at y = THRUSTER_Y, z = 0; the
# barrel is radius THRUSTER_R exactly from x = -1.195 to 0.955 (the saddles at x = +-0.78 and the
# straps round them meet bare barrel there); intake lip at x = -1.492, bell rim at x = 1.745, rim
# radius 0.74 outside. Angles round the axis are phi: 0 on top, toward +z positive, so the walk side
# (-z) is phi = -90 degrees.
#
# For the page:
#   - data plate (label), flat, 0.22 wide (x) by 0.10 high, middle (-0.98, 1.15 + 0.632 cos 60deg,
#     -0.632 sin 60deg) = (-0.98, 1.466, -0.547), facing (0, 0.5, -0.866): up and out toward the walk.
#   - service opening: x -0.10..0.40, y 1.02..1.38, its back plate (dark) at z = -0.465 facing -z;
#     the work light strip (lamp) along its top edge, middle (0.15, 1.366, -0.560), 0.44 long.
#   - lifting lugs' eyes (where the slings hook): (+-0.72, 1.87, 0), eye axis along z, eye radius 0.018.
#   - the bell's mouth: rim x = 1.745, open, inside radius 0.71; its throat (dark injector plate) at x = 1.135.
#   - the intake's mouth: lip x = -1.49, inside radius 0.50; the vanes and spinner stand in it.
#   - one node, 'thruster', pivot at the cradle's origin; nothing moves.
import math

import kit
from mathutils import Matrix, Vector

TAU = math.tau


def build(stand):
    M = stand.measures
    Y, R, X0 = M.THRUSTER_Y, M.THRUSTER_R, M.THRUSTER_X

    def add(material, bm, smooth=35.0):
        stand.add('thruster', material, bm, smooth)

    def bolt(r, h, at=(0, 0, 0), axis='y'):        # a plain hex head, no chamfer: cheap enough to use by the ring
        bm = kit.lathe([(0, -h / 2), (r, -h / 2), (r, h / 2), (0, h / 2)], 6)
        if axis == 'x':
            kit.turn(bm, 'z', -90)
        return kit.move(bm, *at)

    def ax(bm):                                     # a lathe built round y, y = world x, laid along x
        kit.turn(bm, 'z', -90)
        return kit.move(bm, 0, Y, 0)

    def place(bm, x, phi):                          # built standing on +y from the axis, set at phi and x
        kit.turn(bm, 'x', math.degrees(phi))
        return kit.move(bm, x, Y, 0)

    def solid(profile, segments=36):                # a closed ring or solid of revolution
        bm = kit.lathe(profile, segments, closed=profile[0][0] > 0)
        bm_ops_normals(bm)
        return ax(bm)

    def strut(a, b, r, segments=10, bevel=0.003):   # a rod from a to b (world points)
        a, b = Vector(a), Vector(b)
        bm = kit.cylinder(r, (b - a).length, at=(0, (b - a).length / 2, 0), segments=segments, bevel=bevel)
        rot = Vector((0, 1, 0)).rotation_difference((b - a).normalized()).to_matrix()
        kit.bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=rot)
        return kit.move(bm, *a)

    def onbar(x, phi, r):                           # a world point on the barrel's surface family
        return Vector((x, Y + r * math.cos(phi), r * math.sin(phi)))

    def bm_ops_normals(bm):
        kit.bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    # The barrel: seam grooves between its panels; bare radius R at the saddles.
    seams = [-0.95, -0.20, 0.62]
    prof = [(0, -1.215), (R - 0.02, -1.215), (R, -1.195)]
    for s in seams:
        prof += [(R, s - 0.007), (R - 0.007, s - 0.002), (R - 0.007, s + 0.002), (R, s + 0.007)]
    prof += [(R, 0.955), (R - 0.02, 0.975), (0, 0.975)]
    barrel = ax(kit.lathe(prof, 40))
    barrel = kit.carve(barrel, kit.box(0.50, 0.36, 0.30, at=(0.15, 1.20, -0.60), bevel=0))   # the service bay
    add('hull', barrel)

    # Joint bands, bolted, and the aft flange.
    for x in (-0.40, 0.42):
        add('frame', solid([(R - 0.02, x - 0.03), (R + 0.015, x - 0.03), (R + 0.025, x - 0.02), (R + 0.025, x + 0.02), (R + 0.015, x + 0.03), (R - 0.02, x + 0.03)]))
        for k in range(10):
            phi = TAU * (k + 0.5) / 10
            if abs(math.atan2(math.sin(phi), math.cos(phi)) + math.pi / 2) < 0.2 and x > 0:
                continue
            add('steel', place(bolt(0.011, 0.014, at=(0, R + 0.027, 0)), x, phi))
    add('frame', solid([(0.58, 0.94), (0.655, 0.94), (0.665, 0.95), (0.665, 0.99), (0.655, 1.0), (0.58, 1.0)]))
    for k in range(10):
        a = TAU * (k + 0.5) / 10
        add('steel', bolt(0.01, 0.016, at=(1.005, Y + 0.635 * math.cos(a), 0.635 * math.sin(a)), axis='x'))
    add('frame', solid([(R - 0.03, -1.235), (R + 0.03, -1.235), (R + 0.04, -1.225), (R + 0.04, -1.195), (R + 0.03, -1.185), (R - 0.03, -1.185)]))
    for k in range(10):
        a = TAU * (k + 0.5) / 10
        add('steel', bolt(0.01, 0.016, at=(-1.18, Y + 0.645 * math.cos(a), 0.645 * math.sin(a)), axis='x'))

    # The intake: a rounded cowl lip, a dark duct, a spinner and guide vanes in a ring.
    add('case', solid([(0.645, -1.40), (0.645, -1.24), (0.50, -1.24), (0.50, -1.40), (0.515, -1.455), (0.545, -1.483), (0.58, -1.492), (0.615, -1.483), (0.638, -1.455)], 32))
    add('dark', solid([(0, -1.27), (0.505, -1.27), (0.505, -1.21), (0, -1.21)], 24))
    add('steel', solid([(0, -1.42), (0.04, -1.41), (0.09, -1.38), (0.135, -1.33), (0.165, -1.28), (0.175, -1.25), (0.175, -1.22), (0, -1.22)], 24))
    add('frame', solid([(0.33, -1.345), (0.345, -1.345), (0.345, -1.285), (0.33, -1.285)], 32))
    for k in range(16):
        v = kit.box(0.10, 0.36, 0.012, at=(0, 0.33, 0), bevel=0)
        kit.turn(v, 'y', 24)
        add('frame', place(v, -1.315, TAU * k / 16))

    # The aft end: thrust cone, gimbal ring with its trunnions, the bell's collar and the bell.
    add('frame', solid([(0, 0.95), (0.585, 0.95), (0.585, 1.02), (0.50, 1.05), (0.37, 1.10), (0.335, 1.125), (0.335, 1.14), (0, 1.14)]))
    for k in range(6):
        g = kit.extrude([(0.33, 1.13), (0.33, 0.98), (0.58, 0.98), (0.58, 1.02), (0.36, 1.13)], 0.018, bevel=0, plane='zy')
        # a gusset, outlined as (radius, world x): swapped to stand radial on top, then set round
        for vtx in g.verts:
            r_, xw, t = vtx.co.z, vtx.co.y, vtx.co.x
            vtx.co = Vector((xw, r_, t))
        kit.bmesh.ops.recalc_face_normals(g, faces=g.faces)
        add('frame', place(g, 0, TAU * (k + 0.5) / 6))
    def bell_r(x):
        return 0.30 + 0.41 * max(0.0, (x - 1.16) / 0.58) ** 0.68
    xs = [1.16 + 0.585 * (i / 7) ** 1.3 for i in range(8)]
    outside = [(0.316, 1.11)] + [(bell_r(x) + 0.014, x) for x in xs[:-1]] + [(bell_r(1.745) + 0.026, 1.722), (bell_r(1.745) + 0.026, 1.745)]
    inside = [(bell_r(x), x) for x in reversed(xs)] + [(0.30, 1.11)]
    add('heat', solid(outside + inside, 40), 40)
    add('dark', solid([(0, 1.13), (0.305, 1.13), (0.305, 1.152), (0, 1.152)], 24))
    for hx in (1.44, 1.64):
        rr = bell_r(hx) + 0.012
        add('frame', solid([(rr - 0.004, hx - 0.012), (rr + 0.014, hx - 0.009), (rr + 0.014, hx + 0.009), (rr - 0.004, hx + 0.012)], 36))
    add('frame', solid([(bell_r(1.2) + 0.004, 1.19), (bell_r(1.2) + 0.045, 1.19), (bell_r(1.3) + 0.045, 1.30), (bell_r(1.3) + 0.004, 1.30)], 36))
    add('steel', solid([(0.40, 1.105), (0.455, 1.105), (0.455, 1.155), (0.40, 1.155)], 32))
    for s in (-1, 1):                               # trunnions: the gimbal's pins at +-z
        add('frame', kit.box(0.08, 0.09, 0.10, at=(1.13, Y, s * 0.47), bevel=0.006))
        add('steel', kit.cylinder(0.025, 0.12, at=(1.13, Y, s * 0.37), axis='z', segments=10))
    # Two actuators, pitch and yaw, from clevises on the aft flange to the bell's collar.
    for phi in (math.radians(-45), math.radians(45)):
        a = onbar(0.93, phi, R + 0.06)
        b = onbar(1.46, phi, bell_r(1.46) + 0.06)
        mid = a.lerp(b, 0.58)
        add('yellow', strut(a, mid, 0.034, 12))
        add('steel', strut(mid - (mid - a) * 0.05, b, 0.016, 10))
        for p in (a, b):
            add('steel', kit.ball(0.026, at=p, segments=8, rings=4))
        add('frame', place(kit.box(0.07, 0.07, 0.06, at=(0, R + 0.03, 0), bevel=0.006), 0.93, phi))
        add('frame', place(kit.box(0.05, 0.07, 0.05, at=(0, bell_r(1.46) + 0.035, 0), bevel=0.005), 1.46, phi))
        add('rubber', kit.tube([a + Vector((0.02, 0, 0)), onbar(0.86, phi * 1.25, R + 0.06), onbar(0.80, phi * 1.4, R + 0.035)], 0.009, 8, 4))

    # Lines along the top: fuel (brass) and coolant (steel), on clamps, into the aft cone.
    for phi, mat, rr in ((math.radians(-26), 'brass', 0.022), (math.radians(26), 'steel', 0.018)):
        pts = [onbar(-1.30, phi, R + 0.06), onbar(-1.12, phi, R + 0.075), onbar(0.20, phi, R + 0.075), onbar(0.90, phi, R + 0.075), onbar(1.04, phi * 1.2, 0.56), onbar(1.08, phi * 1.2, 0.48)]
        add(mat, kit.tube(pts, rr, 8, 4))
        for cx in (-1.0, -0.55, 0.0, 0.62):
            add('frame', place(kit.box(0.035, 0.09, 0.05, at=(0, R + 0.03, 0), bevel=0), cx, phi))
            add('steel', place(kit.box(0.025, 0.012, 0.064, at=(0, R + 0.075 + rr + 0.004, 0), bevel=0), cx, phi))
    # The wiring loom down the back (+z), in P-clips.
    loom = [onbar(-1.25, math.radians(72), R + 0.03), onbar(-1.10, math.radians(72), R + 0.02)] + [onbar(x, math.radians(72), R + 0.02) for x in (-0.6, 0.0, 0.5)] + [onbar(0.92, math.radians(72), R + 0.02), onbar(1.02, math.radians(78), 0.58)]
    add('rubber', kit.tube(loom, 0.016, 8, 2))
    for cx in (-0.95, -0.55, -0.1, 0.25, 0.62):
        add('steel', place(kit.box(0.02, 0.05, 0.045, at=(0, R + 0.01, 0), bevel=0), cx, math.radians(72)))

    # Lifting lugs on top, each side of the middle.
    for lx in (-0.72, 0.72):
        add('frame', kit.box(0.11, 0.05, 0.17, at=(lx, Y + R + 0.012, 0), bevel=0.008))
        lug = kit.extrude([(-0.045, 0.0), (0.045, 0.0), (0.045, 0.07)] + [(0.045 * math.cos(t * math.pi / 8), 0.07 + 0.045 * math.sin(t * math.pi / 8)) for t in range(1, 8)] + [(-0.045, 0.07)], 0.026, bevel=0.004, plane='xy')
        lug = kit.carve(kit.move(lug, lx, Y + R + 0.03, 0), kit.cylinder(0.018, 0.06, at=(lx, Y + R + 0.10, 0), axis='z', segments=16, bevel=0.003))
        add('yellow', lug)

    # Access plates on the barrel, and the data plates.
    for v0, v1, p0, p1 in ((-0.74, -0.45, -70, -30), (-0.15, 0.40, -55, -38), (0.05, 0.35, 40, 68)):
        pl = kit.shell(kit.on_cylinder(R), math.radians(p0) - math.pi / 2, math.radians(p1) - math.pi / 2, v0, v1, depth=0.004, sink=0.003, chamfer=0.002, nu=6, nv=1)
        add('case' if v0 > 0 else 'hull', ax(pl))
    for x, phi, w, h in ((-0.98, math.radians(-60), 0.22, 0.10), (-1.05, math.radians(-118), 0.10, 0.05)):
        add('label', place(kit.box(w, 0.02, h, at=(0, R + 0.002, 0), bevel=0.002), x, phi))

    # The service bay: dark lining, a frame round the opening, its works and the work light.
    def zs(y):
        return -math.sqrt(R * R - (y - Y) ** 2)
    add('dark', kit.box(0.52, 0.38, 0.03, at=(0.15, 1.20, -0.45), bevel=0))
    add('dark', kit.box(0.51, 0.02, 0.124, at=(0.15, 1.38, -0.512), bevel=0))
    add('dark', kit.box(0.51, 0.02, 0.153, at=(0.15, 1.02, -0.5265), bevel=0))
    for sx in (-0.10, 0.40):
        ys = [1.01 + 0.38 * i / 8 for i in range(9)]
        outline = [(-0.45, 1.01), (-0.45, 1.39)] + [(zs(y) + 0.003, y) for y in reversed(ys)]
        add('dark', kit.extrude(outline, 0.02, bevel=0, plane='zy', at=(sx, 0, 0)))
    a_top, a_bot = -math.acos(0.23 / R) - math.pi / 2, -math.acos(-0.13 / R) - math.pi / 2
    fw = 0.04 / R
    lip = 0.008 / R
    for u0, u1, v0, v1 in ((a_top - lip, a_top + fw, -0.145, 0.445), (a_bot - fw, a_bot + lip, -0.145, 0.445), (a_bot + lip + 0.002, a_top - lip - 0.002, -0.145, -0.092), (a_bot + lip + 0.002, a_top - lip - 0.002, 0.392, 0.445)):
        add('frame', ax(kit.shell(kit.on_cylinder(R), u0, u1, v0, v1, depth=0.014, sink=0.006, chamfer=0.003, nu=6, nv=1)))
    for vv in (-0.125, 0.15, 0.425):
        for uu in (a_top + fw * 0.5, a_bot - fw * 0.5):
            add('steel', place(bolt(0.007, 0.01, at=(0, R + 0.016, 0)), vv, uu + math.pi / 2))
    for y, r, mat in ((1.075, 0.022, 'steel'), (1.15, 0.016, 'brass'), (1.215, 0.022, 'steel')):
        add(mat, kit.cylinder(r, 0.52, at=(0.15, y, -0.505), axis='x', segments=10, bevel=0.002))
        add('brass' if mat == 'steel' else 'steel', kit.cylinder(r + 0.008, 0.035, at=(0.0, y, -0.505), axis='x', segments=12, bevel=0.003))
    for k in range(3):
        dy, dz = 0.012 * math.cos(k * 1.6), 0.012 * math.sin(k * 1.6)
        add('rubber' if k % 2 else 'accent', kit.tube([(-0.12, 1.30 + dy, -0.50 + dz), (0.05, 1.295 - dy * 0.5, -0.505 - dz), (0.25, 1.302 + dy, -0.498 + dz * 0.5), (0.42, 1.30 - dy * 0.3, -0.50 - dz * 0.6)], 0.0095, 6, 3))
    for tx in (0.02, 0.28):
        add('dark', kit.cylinder(0.026, 0.012, at=(tx, 1.30, -0.50), axis='x', segments=10, bevel=0.002))
    add('case', kit.box(0.09, 0.13, 0.07, at=(0.30, 1.15, -0.52), bevel=0.006))
    add('steel', kit.cylinder(0.008, 0.04, at=(0.30, 1.15, -0.565), axis='z', segments=8, bevel=0.001))
    wheel = kit.lathe([(0.026, -0.006), (0.034, -0.006), (0.034, 0.006), (0.026, 0.006)], 16, closed=True)
    kit.turn(wheel, 'x', 90)
    add('yellow', kit.move(wheel, 0.30, 1.15, -0.585))
    add('case', kit.box(0.46, 0.02, 0.028, at=(0.15, 1.372, -0.551), bevel=0.003))
    add('lamp', kit.box(0.44, 0.012, 0.014, at=(0.15, 1.366, -0.560), bevel=0.002))
