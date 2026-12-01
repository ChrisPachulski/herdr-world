# The Tug's gear: what it stands on and flies by. Four splayed landing legs (nodes leg_fl, leg_fr,
# leg_rl, leg_rr, each pivoting on its hard point LEG_HARD in the side shell's well), the thrust
# frame and the three main engines across the stern, the two manoeuvring pods on the stern
# corners of the deck, the four thruster quads on the side shell and the two ducted lift
# thrusters under the belly (node body), with their rotors (nodes rotor_l, rotor_r, spinning
# about y). Frame: the contract's (measures.py), metres, +z the nose, +y up, deck at y 0.
#
# For the page:
# - Bell lips (plume mouths): x -3.0, 0.0, 3.0, y 3.5, z -11.9, exit r 0.9, facing -z; clear.
# - Pod nozzle mouths: x +-4.25, y 5.65, z -11.46, exit r 0.24, facing -z; clear.
# - Lift duct mouths: x +-2.4, z -0.6, the bore r 1.0 open below y 1.0 (flames under y 0.98).
# - Heat-shield collars on the stern face behind each bell: flat lenses r 0.75 facing -z, their
#   face at z -10.035, centred (x, 3.5); left clean for the soot rings (2.9 m across).
# - Bells: outer skin in 'heat', the whole bore and the throat floor in 'inside' (burn lights it).
# - Lift ducts are painted 'rust' (measures.py has no 'duct' paint): the page's duct skin goes on
#   the body node's 'rust' mesh; the pods carry a 'yellow' band 0.12 wide a third of the way back.
# - Bells' outer skin between the hoops stays a smooth curve for the heat tint, throat (z -10.5)
#   to lip (z -11.9).
# - Pods' flanks are left clean (no fittings on the outboard and top faces of the body).
# - Legs fold about z through their hard points (gear-up: 75 degrees); everything of a leg,
#   braces included, is on its own node; each brace ends in a ball at the belly edge.
import math
import bmesh
from mathutils import Matrix, Vector
import kit
import shipkit
import measures as M

TAU = math.tau


def tri(bm):
    return sum(len(f.verts) - 2 for f in bm.faces)


def lathe_along(profile, p0, p1, segments):
    """A lathe profile (r, t) with t measured from p0 toward p1 in metres, laid on that axis."""
    bm = kit.lathe(profile, segments)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    shipkit.along(bm, Vector(p1) - Vector(p0))
    return kit.move(bm, *p0)


def ring_along(profile, p0, p1, segments):
    bm = kit.lathe(profile, segments, closed=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    shipkit.along(bm, Vector(p1) - Vector(p0))
    return kit.move(bm, *p0)


def box_at(w, h, d, at, bevel=0.0, turn=None):
    bm = kit.box(w, h, d, bevel=bevel)
    if turn:
        for axis, deg in turn:
            kit.turn(bm, axis, deg)
    return kit.move(bm, *at)


def oriented_box(p0, p1, w, d, up, bevel=0.0):
    """A bar from p0 to p1, w across (along up x dir) and d deep, its faces square to up."""
    a, b = Vector(p0), Vector(p1)
    ax = (b - a)
    L = ax.length
    ax.normalize()
    u = Vector(up)
    side = ax.cross(u).normalized()
    upv = side.cross(ax).normalized()
    bm = kit.box(w, L, d, bevel=bevel)
    m = Matrix((side, ax, upv)).transposed()
    for v in bm.verts:
        v.co = (a + b) / 2 + m @ v.co
    return bm


# ---------------------------------------------------------------------------------------------
# Legs.

def rod(p0, p1, r, segments, ends=(True, True)):
    """A plain round rod p0..p1: four profile points, no chamfer (cheap; for pins and tubes)."""
    L = (Vector(p1) - Vector(p0)).length
    return lathe_along([(0.0, 0.0), (r, 0.0), (r, L), (0.0, L)], p0, p1, segments)


def leg(stand, i, node):
    H = Vector(M.LEG_HARD[i])
    F = Vector(M.LEG_FOOT[i])
    A = Vector((F.x, M.ANKLE_Y, F.z))
    s = 1.0 if H.z > 0 else -1.0  # toward the leg's own end
    sx = 1.0 if H.x > 0 else -1.0
    u = A - H
    L = u.length
    d = u.normalized()
    paint, chrome, joint, steel, rust = [], [], [], [], []

    # clevis on the shell, trunnion pin along z through the hard point, the strut's eye
    joint.append(box_at(0.16, 0.62, 0.7, (H.x - sx * 0.02, H.y + 0.06, H.z), bevel=0.0))
    for k in (-1, 1):
        joint.append(box_at(0.24, 0.42, 0.06, (H.x + sx * 0.1, H.y, H.z + k * 0.2), bevel=0.0))
    steel.append(rod(H - Vector((0, 0, 0.29)), H + Vector((0, 0, 0.29)), 0.065, 6))

    # sleeve: the strut's upper 56 per cent, a gland collar at its foot; the bright piston below
    s0 = L * 0.56
    paint.append(lathe_along([(0.0, 0.05), (0.2, 0.09), (0.2, s0 - 0.12), (0.255, s0 - 0.1), (0.255, s0), (0.0, s0)], H, A, 16))
    chrome.append(lathe_along([(0.0, s0 - 0.08), (0.12, s0 - 0.08), (0.12, L - 0.06), (0.0, L - 0.06)], H, A, 16))

    # ring clamp at 42 per cent where the two braces meet
    c = H + d * (L * 0.42)
    joint.append(lathe_along([(0.0, -0.075), (0.26, -0.075), (0.26, 0.075), (0.0, 0.075)], c, c + d, 10))

    ends = [Vector((sx * 3.9, 2.02, H.z + 1.4 * s)), Vector((sx * 3.9, 2.02, H.z - 0.8 * s))]
    for e in ends:
        bd = (e - c).normalized()
        joint.append(oriented_box(c + bd * 0.1, c + bd * 0.34, 0.09, 0.15, d))  # lug off the clamp
        paint.append(kit.tube([c + bd * 0.3, e - bd * 0.2], 0.075, segments=8, steps=1))
        joint.append(oriented_box(e - bd * 0.27, e - bd * 0.08, 0.12, 0.17, d))  # fork end
        steel.append(kit.ball(0.095, at=tuple(e), segments=6, rings=3))          # ball end at the belly

    # torque links on the outboard face across the gland
    side = d.cross(Vector((0, 0, 1))).normalized()
    if side.dot(Vector((sx, 0, 0))) < 0:
        side = -side
    up_l = H + d * (s0 - 0.25) + side * 0.22
    lo_l = H + d * (L - 0.34) + side * 0.14
    knee = (up_l + lo_l) / 2 + side * 0.2
    joint.append(oriented_box(up_l - side * 0.1, knee, 0.06, 0.08, side))
    joint.append(oriented_box(knee, lo_l - side * 0.08, 0.06, 0.08, side))
    # side damper along the sleeve's back
    back = d.cross(side).normalized()
    paint.append(rod(H + d * 0.45 + back * 0.26, H + d * (s0 - 0.15) + back * 0.26, 0.055, 6))

    # ankle: a ball sunk into the foot's boss
    steel.append(kit.ball(0.125, at=(A.x, A.y, A.z), segments=10, rings=5))
    # foot: a wide shallow dish, rolled rim and underside in rust, the dome above in legpaint
    r = M.PAD - 0.03  # the rim stops 3 cm inside PAD: the berth's half width (sizes.json) is 7.47
    rust.append(kit.move(kit.lathe([(0.0, -0.01), (r - 0.05, -0.01), (r, 0.045), (0.0, 0.1)], 24), F.x, 0, F.z))  # dish, rolled rim
    paint.append(kit.move(kit.lathe([(0.0, 0.07), (r - 0.13, 0.07), (0.0, 0.34)], 24), F.x, 0, F.z))                      # the dome to the socket
    for k in range(4):  # radial stiffening ribs
        a = TAU * (k + 0.5) / 4
        rib = kit.extrude([(0.14, 0.3), (0.17, 0.13), (r - 0.15, 0.08), (r - 0.15, 0.12)], 0.035, bevel=0.0, plane='xy')
        kit.turn(rib, 'y', math.degrees(a))
        paint.append(kit.move(rib, F.x, 0, F.z))

    parts = {'legpaint': paint, 'chrome': chrome, 'joint': joint, 'steel': steel, 'rust': rust}
    n = 0
    for p, bms in parts.items():
        bm = kit.join(*bms)
        n += tri(bm)
        stand.add(node, p, bm)
    return n


# ---------------------------------------------------------------------------------------------
# Stern: thrust frame, mains, pods.

def bell(r_t, r_e, length, wall, segments):
    """A bell nozzle, mouth toward +y from the throat at y 0, as two pieces that close one solid
    between them: the outer skin ('heat'), sampled every tenth of its length on a true bell curve,
    with three hoop stiffeners rolled into it, over a thick rolled lip to the lip's inner edge; and
    the bore ('inside'), from that edge down to a floor across the throat, so the page's burn
    lights the whole bore."""
    f = lambda t: r_t + (r_e - r_t) * t ** 0.62
    out = [(0.0, -0.04), (r_t + wall + 0.05, -0.04)]
    for k in range(1, 9):  # the lip's roll stands in for the ninth
        t = k / 10
        if k in (3, 6, 8):  # a hoop stiffener rolled into the skin: proud 25 mm, 70 mm wide
            out += [(f(t - 0.025) + wall, length * (t - 0.025)), (f(t) + wall + 0.025, length * t), (f(t + 0.025) + wall, length * (t + 0.025))]
        else:
            out.append((f(t) + wall, length * t))
    lip = (r_e - wall * 0.3, length - wall * 0.2)
    out += [(r_e + wall * 1.5, length - wall * 1.6), (r_e + wall * 1.0, length + wall * 0.5), lip]
    skin = kit.lathe(out, segments)
    bore = kit.lathe([lip, (r_t, 0.0), (0.0, 0.0)], segments)
    return skin, bore


def stern(stand):
    count = {}
    z0 = M.STERN
    by, ty, hx = M.THRUST_FRAME
    trim = []
    for y in (by, ty):  # boxed beams across, 0.3 proud
        trim.append(box_at(2 * hx + 0.3, 0.28, 0.34, (0, y, z0 - 0.13), bevel=0.02))
    for x in (-hx, -1.5, 1.5, hx):  # posts between and at the ends
        trim.append(box_at(0.26, ty - by - 0.1, 0.3, (x, (by + ty) / 2, z0 - 0.12), bevel=0.0))
        if abs(x) > 4:  # gussets in the outer corners
            for y, k in ((by + 0.14, 1), (ty - 0.14, -1)):
                sgn = -1 if x > 0 else 1
                g = kit.extrude([(0.0, 0.0), (0.0, 0.3 * k), (0.3 * sgn, 0.0)], 0.03, bevel=0.0, plane='xy')
                trim.append(kit.move(g, x + sgn * 0.13, y, z0 - 0.2))
    t = kit.join(*trim)
    count['frame'] = tri(t)
    stand.add('body', 'trim', t)

    heat, inside, plate, dark, steel, chrome, joint = [], [], [], [], [], [], []
    for (x, y, z) in M.BELLS:
        throat_z = z - M.POWERHEAD[0]
        C = Vector((x, y, z))
        aft = Vector((x, y, z - 1))
        parts = bell(0.32, M.BELL_R, M.BELL_LONG - M.POWERHEAD[0] - 0.03, 0.035, 24)
        for bm, out in zip(parts, (heat, inside)):
            shipkit.aim(bm, '-z')
            out.append(kit.move(bm, x, y, throat_z))
        # powerhead: a drum from the face to the throat, the gimbal ring proud round its waist
        ph = M.POWERHEAD[1]
        dark.append(lathe_along([(0.0, -0.04), (ph, -0.04), (ph, 0.12), (ph + 0.07, 0.14), (ph + 0.07, 0.21), (0.36, 0.46), (0.0, 0.47)], C, aft, 16))
        # actuators: barrel from the frame's posts to the gimbal ring, bright rod
        for k in (-1, 1):
            base = Vector((x + k * 1.2, y + 0.25, z0 - 0.3))
            tip = Vector((x + k * 0.6, y + 0.05, z - 0.17))
            mid = base + (tip - base) * 0.55
            dark.append(rod(base, mid, 0.06, 6))  # barrel
            chrome.append(rod(mid - (tip - base).normalized() * 0.05, tip, 0.032, 4))
        # feed lines over the top beam, lagged, into the powerhead's top and flank
        plate.append(kit.tube([(x + 0.3, ty + 0.12, z0 - 0.2), (x + 0.3, y + 0.75, z - 0.16), (x + 0.24, y + 0.5, z - 0.3)], 0.08, segments=6, steps=1))
        plate.append(kit.tube([(x - 0.35, ty + 0.12, z0 - 0.2), (x - 0.42, y + 0.6, z - 0.12), (x - 0.5, y + 0.2, z - 0.3)], 0.06, segments=6, steps=1))
        # heat-shield collar on the face, left clean for the soot ring
        steel.append(lathe_along([(0.0, -0.03), (0.75, 0.0), (0.0, 0.035)], C, aft, 24))  # a flat lens, sunk in the face
    n0 = 0
    for p, bms in (('heat', heat), ('inside', inside), ('plate', plate), ('dark', dark), ('steel', steel), ('chrome', chrome)):
        bm = kit.join(*bms)
        n0 += tri(bm)
        stand.add('body', p, bm)
    count['mains'] = n0

    # manoeuvring pods: ogive body, inboard access panel, nozzle with a wall, saddle from the deck
    pl, dk, ht, ins, jt, yl = [], [], [], [], [], []
    for (x, y, z) in M.PODS:
        a, b = (x, y, z), (x, y, z - 1)
        pl.append(lathe_along([(0.0, -0.02), (0.36, 0.18), (0.5, 0.6), (0.5, 1.8), (0.0, 2.06)], a, b, 24))
        ht.append(lathe_along([(0.0, 1.98), (0.24, 2.44), (0.2, 2.45), (0.0, 2.2)], a, b, 24))
        yl.append(ring_along([(0.49, 0.68), (0.525, 0.74), (0.49, 0.8)], a, b, 16))  # the yellow band
        jt.append(box_at(0.014, 0.34, 0.56, (x - math.copysign(0.492, x), y + 0.04, z - 1.45), bevel=0.004))
        dk.append(box_at(0.62, y - 0.3 - M.DECK + 0.03, 1.4, (x, (M.DECK - 0.03 + y - 0.3) / 2, z - 1.1), bevel=0.0))
    n1 = 0
    for p, bms in (('plate', pl), ('dark', dk), ('heat', ht), ('joint', jt), ('yellow', yl)):
        bm = kit.join(*bms)
        n1 += tri(bm)
        stand.add('body', p, bm)
    count['pods'] = n1
    return count


# ---------------------------------------------------------------------------------------------
# Quads and lift thrusters.

def small_nozzle(at, axis):
    bm = kit.lathe([(0.0, -0.02), (0.07, 0.1), (0.0, 0.05)], 6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    shipkit.along(bm, axis)
    return kit.move(bm, *at)


def quads(stand):
    blk, ht, pl = [], [], []
    for (x, y, z) in M.QUADS:
        sx = 1.0 if x > 0 else -1.0
        blk.append(box_at(0.3, 0.28, 0.32, (x, y, z), bevel=0.0))
        for ax in ((0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)):
            v = Vector(ax)
            off = 0.14 if ax[1] else 0.16
            ht.append(small_nozzle(Vector((x, y, z)) + v * (off - 0.02), v))
    n = 0
    for p, bms in (('dark', blk), ('heat', ht)):
        bm = kit.join(*bms)
        n += tri(bm)
        stand.add('body', p, bm)
    return n


def lift(stand):
    y0, y1, w = M.DUCT
    R = M.LIFT_R
    pl, dk, jt = [], [], []
    for (x, z) in M.LIFT:
        duct = kit.lathe([(R + 0.02, y0), (R + 0.1, y0 + 0.25), (R + 0.045, y1), (R - 0.035, y1 - 0.05), (R, y1 - 0.18)], 24, closed=True)  # aerofoil, the rolled lip
        bmesh.ops.recalc_face_normals(duct, faces=duct.faces)
        pl.append(kit.move(duct, x, 0, z))
        # hub and stalk
        dk.append(kit.move(kit.lathe([(0.0, 1.3), (0.2, 1.38), (0.13, 1.62), (0.13, 2.04), (0.0, 2.04)], 8), x, 0, z))
        # stator vanes from the hub to the duct's wall
        for k in range(4):
            a = TAU * (k + 0.125) / 4
            c, s_ = math.cos(a), math.sin(a)
            vane = box_at(R - 0.17, 0.16, 0.035, ((0.18 + R) / 2, 1.45, 0), bevel=0.0)
            kit.turn(vane, 'x', 12)
            kit.turn(vane, 'y', math.degrees(a))
            dk.append(kit.move(vane, x, 0, z))
    n = 0
    for p, bms in (('rust', pl), ('dark', dk)):  # the duct in rust: the measures have no 'duct' paint
        bm = kit.join(*bms)
        n += tri(bm)
        stand.add('body', p, bm)
    # rotors
    for (x, z), node in zip(M.LIFT, ('rotor_l', 'rotor_r')):
        blades, spin = [], []
        yr = M.ROTOR_Y
        for k in range(4):
            bm = bmesh.new()
            rings = []
            for r, chord, twist, th in ((0.17, 0.1, 34.0, 0.04), (0.5, 0.19, 24.0, 0.024), (0.92, 0.13, 12.0, 0.014)):
                t = math.radians(twist)
                pts = [(-chord / 2, 0.0), (0.0, th), (chord / 2, 0.0), (0.0, -th)]
                ring = []
                for cz, cy in pts:
                    zz = cz * math.cos(t) - cy * math.sin(t)
                    yy = cz * math.sin(t) + cy * math.cos(t)
                    ring.append(bm.verts.new((r, yy, zz)))
                rings.append(ring)
            for lo, hi in zip(rings, rings[1:]):
                for j in range(4):
                    q = (j + 1) % 4
                    bm.faces.new((lo[j], lo[q], hi[q], hi[j]))
            bm.faces.new(list(reversed(rings[0])))
            bm.faces.new(rings[-1])
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            kit.turn(bm, 'y', 90 * k + 20)
            blades.append(kit.move(bm, x, yr, z))
        spin.append(kit.move(kit.lathe([(0.0, 1.04), (0.14, 1.12), (0.19, 1.28), (0.0, 1.28)], 10), x, 0, z))
        b1, b2 = kit.join(*blades), kit.join(*spin)
        n += tri(b1) + tri(b2)
        stand.add(node, 'steel', b1)
        stand.add(node, 'dark', b2)
    return n


def build(stand):
    counts = {}
    for i, node in enumerate(('leg_fl', 'leg_fr', 'leg_rl', 'leg_rr')):
        counts[node] = leg(stand, i, node)
    counts.update(stern(stand))
    counts['quads'] = quads(stand)
    counts['lift'] = lift(stand)
    print('GEAR PARTS', counts)
