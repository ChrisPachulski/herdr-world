"""The Trident's underside and what it stands on: the two main engines on the aft face with the
tail sting between them, the four lift jets, the chin turret and the belly's fittings, the two main
gear wells and their four doors, the three splayed landing legs (foil-sleeved struts on ball-jointed
dish pads), the power hose's riser and the ground equipment left on the berth.

Frame: the contract's, metres at true size: +z the nose, +y up, the deck at y = 0, +x port. Every
piece is built where it stands; each node turns about its pivot in measures.NODES.

For the page:
- Free for livery (left untouched): the aft face round the engine mounts (soot rings, DANGER
  EXHAUST, the panels, the FUEL square round the cap at (-2.85, 2.15, -10.9)), the belly round each
  lift jet (heat rings, LIFT JET), the wells' outlines and EXT PWR by the socket.
- The cart's front face: a clean flat rectangle 0.52 x 0.31 centred (-5.4, 0.42, -10.025), facing
  +z, for the drawn GROUND POWER panel.
- Points: the engines' glow discs r 0.42 at z -11.22 inside each bell (x +-1.9, y 2.95), plumes from
  the lips at z -12.25; the jets' plumes from y 1.43 at measures.JETS; the tail lamp at
  (0, 2.95, -12.40) off the sting's socket at -12.38; the belly beacon's lens under the cup at
  (0, 1.50, -7.2); the landing lamps' lenses at measures.LANDING_LAMPS.
"""
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
EX, EY = M.ENGINE['x'], M.ENGINE['y']
FACE = M.BLOCK_BACK                                         # the aft face, z
BELLY = M.BLOCK_BELLY


def rod(p0, p1, r, t0=0.0, t1=1.0, segments=12, bevel=None, r2=None):
    """A round rod along p0 -> p1 from share t0 to t1 of the way, r2 its far end's radius; its ends
    chamfered by bevel (0: square ends, half the faces)."""
    a, b = Vector(p0), Vector(p1)
    s, e = a.lerp(b, t0), a.lerp(b, t1)
    L = (e - s).length
    r2 = r if r2 is None else r2
    c = min(r * 0.2 if bevel is None else bevel, r2 * 0.45, L * 0.45)
    prof = [(0.0, 0.0), (r - c, 0.0), (r, c), (r2, L - c), (r2 - c, L), (0.0, L)] if c > 0 else [(0.0, 0.0), (r, 0.0), (r2, L), (0.0, L)]
    bm = kit.lathe(prof, segments)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    shipkit.along(bm, e - s)
    return kit.move(bm, *s)


def hexes(points, normal, r, h):
    """Hex bolt heads standing h out of a face facing normal at points."""
    n = Vector(normal).normalized()
    return kit.join(*[rod(Vector(p) - n * 0.004, Vector(p) + n * h, r, segments=6, bevel=0) for p in points])


def bell(r_exit, length, r_throat, wall, at, segments=28):
    """A rocket bell, its mouth toward -z, its throat's middle at at: one flared curve from a narrow
    neck, a convergent chamber behind the neck, one raised stiffening hoop and a rolled lip of wall
    thickness. Inside, a burnt liner the full depth, darker toward the throat, and a dark injector
    plate at the throat's plane behind the page's glow disc. {'bell', 'inside', 'throat', 'plate'}."""
    rt, w, L = r_throat, wall, length
    f = lambda y: rt + (r_exit - rt) * (max(y, 0.0) / L) ** 0.55
    yh, h = L * 0.55, L * 0.022
    out = [(0.46, -0.24), (0.52, -0.12), (f(0.04) + w * 0.7, 0.04), (f(L * 0.22) + w, L * 0.22),
           (f(yh - h) + w * 2.6, yh - h), (f(yh + h) + w * 2.6, yh + h),
           (r_exit + w * 0.8, L - w * 0.6), (r_exit + w * 0.2, L + w * 0.35)]
    ins = [(r_exit - w * 0.5, L - w * 0.2), (f(L * 0.28), L * 0.28), (f(L * 0.08), L * 0.08),
           (rt + 0.003, 0.0), (0.0, 0.0)]
    shell = kit.lathe(out + ins, segments)

    def role(face):
        c = face.calc_center_median()
        r = math.hypot(c.x, c.z)
        if c.y < 1e-3 and r < rt + 0.01:
            return 'plate'
        if r < f(c.y) + w * 0.3 and c.y > 0.0:
            return 'throat' if c.y < L * 0.3 else 'inside'
        return 'bell'

    def want(c):
        r = math.hypot(c.x, c.z)
        if (c.y < 1e-3 and r < rt + 0.01) or c.y > L - w * 0.5:
            return Vector((0, 1, 0))                         # the injector plate and the lip's roll
        if r < f(c.y) + w * 0.3 and c.y > 0.0:
            return Vector((-c.x, 0.3, -c.z))
        return Vector((c.x, 1.0 if c.y > L - w else 0.0, c.z))

    orient(shell, want)
    parts = {}
    for k in ('bell', 'inside', 'throat', 'plate'):
        bm = shell.copy()
        bmesh.ops.delete(bm, geom=[fc for fc in bm.faces if role(fc) != k], context='FACES')
        shipkit.aim(bm, '-z')
        parts[k] = kit.move(bm, *at)
    return parts


def orient(bm, want):
    """Turns every face of an open lathe (axis y, not yet moved) to look along want(its centre)."""
    bm.normal_update()
    flip = [fc for fc in bm.faces if fc.normal.dot(want(fc.calc_center_median())) < 0]
    if flip:
        bmesh.ops.reverse_faces(bm, faces=flip)
    return bm


def point(p0, p1, t):
    return Vector(p0).lerp(Vector(p1), t)


def ring(R, r, at, axis, segments=24, sides=8):
    """A torus of radius R, its tube r round in sides, centred at at, its axis along axis."""
    prof = [(R + r * math.cos(TAU * k / sides), r * math.sin(TAU * k / sides)) for k in range(sides)]
    bm = kit.lathe(prof, segments, closed=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    shipkit.aim(bm, axis)
    return kit.move(bm, *at)


def lathed(profile, at, axis='+y', segments=24):
    bm = kit.lathe(profile, segments)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    shipkit.aim(bm, axis)
    return kit.move(bm, *at)


def block(x0, x1, y0, y1, z0, z1, bevel=0.0):
    return kit.box(x1 - x0, y1 - y0, z1 - z0, at=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), bevel=bevel)


def clevis(at, toward, r):
    """A lug where a rod meets its pin: a squared block along the rod and a pin across it."""
    d = (Vector(toward) - Vector(at)).normalized()
    side = d.cross(Vector((0, 0, 1)))
    if side.length < 0.1:
        side = d.cross(Vector((1, 0, 0)))
    side.normalize()
    a = Vector(at)
    return kit.join(shipkit.beam(a - d * r * 0.4, a + d * r * 1.8, r * 1.1, square=True, bevel=0.0),
                    rod(a - side * r * 1.5, a + side * r * 1.5, r * 0.55, segments=6, bevel=0))


# ---------------------------------------------------------------------------------------------
# The engines.

def engine(stand, s):
    x, y = EX * s, EY
    fl = kit.lathe([(0.86, 0.0), (0.86, 0.035), (0.6, 0.035)], 24)               # its back hides in the face
    orient(fl, lambda c: Vector((c.x, 1, c.z)))
    shipkit.aim(fl, '-z')
    stand.add('hull', 'dark', kit.move(fl, x, y, FACE + 0.01))
    bolts = []
    for k in range(4):
        a = TAU * k / 4 + 0.78
        b = rod((x + 0.75 * math.cos(a), y + 0.75 * math.sin(a), FACE - 0.02), (x + 0.75 * math.cos(a), y + 0.75 * math.sin(a), FACE - 0.045), 0.024, segments=5, bevel=0)
        bolts.append(b)
    stand.add('hull', 'metal', kit.join(*bolts))
    housing = kit.lathe([(0.5, 0.0), (0.5, 0.08), (0.47, 0.1), (0.0, 0.1)], 24)  # a short closed drum: the neck and the flare show past it
    orient(housing, lambda c: Vector((c.x, 0.5, c.z)))
    shipkit.aim(housing, '-z')
    stand.add('hull', 'metal', kit.move(housing, x, y, FACE + 0.01))
    stand.add('hull', {'bell': 'metal', 'inside': 'burnt', 'throat': 'well', 'plate': 'dark'}, bell(0.75, 1.05, 0.42, 0.03, (x, y, -11.2), segments=24))
    stand.add('hull', 'dark', ring(0.53, 0.04, (x, y, -11.19), '-z', segments=16, sides=4))   # the gimbal ring round the neck
    for a in (0.0, math.pi):                                 # its two trunnions to the neck
        u = Vector((math.cos(a), math.sin(a), 0))
        stand.add('hull', 'dark', rod(Vector((x, y, -11.19)) + u * 0.44, Vector((x, y, -11.19)) + u * 0.58, 0.03, segments=6, bevel=0))
    for deg in (45, 135):                                    # two actuators, upper quadrants
        a = math.radians(deg)
        u = Vector((math.cos(a) * s, math.sin(a), 0))
        p0 = Vector((x, y, FACE - 0.03)) + u * 0.72
        p1 = Vector((x, y, -11.52)) + u * 0.64
        stand.add('hull', 'dark', kit.move(kit.box(0.1, 0.1, 0.05, bevel=0.0), *(Vector((x, y, FACE - 0.01)) + u * 0.72)))
        stand.add('hull', 'metal', rod(p0, p1, 0.036, 0.1, 0.6, segments=8, bevel=0))
        stand.add('hull', 'bright', rod(p0, p1, 0.018, 0.58, 0.9, segments=6, bevel=0))
        stand.add('hull', 'dark', clevis(p1, p0, 0.028))
    feed = shipkit.pipe_run([(x + 0.33 * s, y - 0.6, FACE + 0.01), (x + 0.34 * s, y - 0.62, -11.05),
                             (x + 0.3 * s, y - 0.5, -11.36)], 0.032, clamp_every=5.0, segments=6, steps=2)
    stand.add('hull', {'pipe': 'metal', 'clamps': 'dark'}, feed)


def sting(stand):
    stand.add('hull', 'plate', rod((0, EY, FACE + 0.02), (0, EY, M.STING + 0.04), 0.14, r2=0.05, segments=12, bevel=0))
    stand.add('hull', 'dark', rod((0, EY, M.STING + 0.05), (0, EY, M.STING), 0.042, segments=10, bevel=0))
    stand.add('hull', 'metal', rod((M.FUEL[0], M.FUEL[1], FACE + 0.01), (M.FUEL[0], M.FUEL[1], FACE - 0.05), 0.07, segments=14, bevel=0))
    stand.add('hull', 'metal', block(M.FUEL[0] + 0.05, M.FUEL[0] + 0.11, M.FUEL[1] - 0.015, M.FUEL[1] + 0.015, FACE - 0.04, FACE + 0.01, 0.005))


# ---------------------------------------------------------------------------------------------
# The belly.

def jet(stand, x, z):
    lip = M.JET_LIP
    rg = kit.lathe([(0.21, BELLY - 0.014), (0.32, BELLY - 0.014), (0.32, BELLY + 0.01)], 16)
    orient(rg, lambda c: Vector((c.x, -1, c.z)))
    stand.add('hull', 'dark', kit.move(rg, x, 0, z))
    sleeve = kit.lathe([(0.205, BELLY - 0.01), (0.205, lip), (0.24, lip), (0.24, BELLY - 0.01)], 16)    # open at the top: the ring hides it
    orient(sleeve, lambda c: Vector((0, -1, 0)) if c.y < lip + 1e-3 else Vector((c.x, 0, c.z)) * (1 if math.hypot(c.x, c.z) > 0.222 else -1))
    stand.add('hull', 'metal', kit.move(sleeve, x, 0, z))
    pit = kit.lathe([(0.21, BELLY - 0.02), (0.0, BELLY - 0.02)], 12)
    orient(pit, lambda c: Vector((0, -1, 0)))
    stand.add('hull', 'well', kit.move(pit, x, 0, z))
    vanes = []
    for k in range(3):
        v = kit.box(0.41, 0.07, 0.012, bevel=0.0)
        kit.turn(v, 'y', 60.0 * k)
        vanes.append(kit.move(v, x, lip + 0.06, z))
    stand.add('hull', 'dark', kit.join(*vanes))


def wells(stand, s):
    x0, x1 = (2.05, 3.05) if s > 0 else (-3.05, -2.05)
    z0, z1 = -9.3, -7.9
    top = 1.79
    parts = [block(x0 - 0.01, x1 + 0.01, top, top + 0.02, z0 - 0.01, z1 + 0.01),          # the ceiling
             block(x0 + 0.03, x0 + 0.05, BELLY + 0.01, top, z0 + 0.03, z1 - 0.03),        # the side walls' lining
             block(x1 - 0.05, x1 - 0.03, BELLY + 0.01, top, z0 + 0.03, z1 - 0.03),
             block(x0 + 0.05, x1 - 0.05, BELLY + 0.01, top, z0 + 0.03, z0 + 0.05),        # and its ends
             block(x0 + 0.05, x1 - 0.05, BELLY + 0.01, top, z1 - 0.05, z1 - 0.03)]
    for z in (z0 + 0.3, -8.6, z1 - 0.3):                    # ribs across the ceiling
        parts.append(block(x0 + 0.05, x1 - 0.05, top - 0.05, top, z - 0.02, z + 0.02))
    stand.add('hull', 'well', kit.join(*parts))
    stand.add('hull', 'metal', kit.join(                      # the rim round the mouth, sunk into the opening's sides
        block(x0 - 0.01, x0 + 0.03, BELLY + 0.006, BELLY + 0.06, z0 - 0.01, z1 + 0.01),
        block(x1 - 0.03, x1 + 0.01, BELLY + 0.006, BELLY + 0.06, z0 - 0.01, z1 + 0.01),
        block(x0 + 0.03, x1 - 0.03, BELLY + 0.006, BELLY + 0.06, z0 - 0.01, z0 + 0.03),
        block(x0 + 0.03, x1 - 0.03, BELLY + 0.006, BELLY + 0.06, z1 - 0.03, z1 + 0.01)))
    xm = (x0 + x1) / 2
    stand.add('hull', {'pipe': 'metal', 'clamps': 'dark'},
              shipkit.pipe_run([(xm - 0.25, top - 0.09, z0 + 0.04), (xm - 0.25, top - 0.09, z1 - 0.04)], 0.025, clamp_every=5.0, segments=6, steps=1))
    stand.add('hull', 'dark', block(xm + 0.05, xm + 0.3, top - 0.12, top, -8.75, -8.45))     # the retract actuator's mount
    for inner, pivot in ((True, x0 if s > 0 else x1), (False, x1 if s > 0 else x0)):
        name = 'well_%s_%s' % ('port' if s > 0 else 'stbd', 'in' if inner else 'out')
        d = 1 if (inner == (s > 0)) else -1                 # the leaf reaches +x or -x from its hinge
        door(stand, name, pivot, d)


def door(stand, name, hx, d):
    """One well door, built shut: a slightly dished leaf, an inner frame, a stiffening rib along its
    middle and two hinge arms on its hinge line, each with a knuckle round the pin."""
    y1 = 1.53
    a, b = hx + d * 0.002, hx + d * 0.49
    lo, hi = min(a, b), max(a, b)
    leaf = block(lo, hi, y1 - 0.025, y1, -9.29, -7.91, 0.006)
    for v in leaf.verts:                                     # dished: the outer face bows a little toward the middle
        if v.co.y < y1 - 0.02:
            k = 1 - abs((v.co.x - (lo + hi) / 2) / ((hi - lo) / 2))
            v.co.y -= 0.004 * max(0, k)
    stand.add(name, 'under', leaf)
    frame = [block(lo + 0.03, hi - 0.03, y1, y1 + 0.03, -9.24, -9.2), block(lo + 0.03, hi - 0.03, y1, y1 + 0.03, -8.0, -7.96)]
    stand.add(name, 'under', kit.join(*frame))
    mid = (lo + hi) / 2
    stand.add(name, 'plate', block(mid - 0.02, mid + 0.02, y1, y1 + 0.045, -9.2, -8.0))   # the stiffening rib along it
    arms = []
    for z in (-9.0, -8.2):
        arms.append(shipkit.beam((hx + d * 0.02, y1 + 0.03, z), (hx + d * 0.3, y1 + 0.006, z), 0.018, square=True, bevel=0.0))
        arms.append(rod((hx, y1 + 0.02, z - 0.05), (hx, y1 + 0.02, z + 0.05), 0.024, segments=6, bevel=0))
    stand.add(name, 'metal', kit.join(*arms))
    stand.add(name, 'metal', shipkit.beam((mid, y1 + 0.045, -8.6), (hx + d * 0.04, y1 + 0.16, -8.6), 0.012, square=True, bevel=0.0))   # the link rod to the well


def turret(stand):
    x, y, z = M.TURRET['at']
    fp = [(0.0, -1.0)] + [(math.sin(math.pi / 2 * k / 5), -math.cos(math.pi / 2 * k / 5)) for k in range(1, 6)]   # open at its top, flush with the belly: no face up into the viewsight's line
    fair = kit.lathe(fp, 14)
    bmesh.ops.recalc_face_normals(fair, faces=fair.faces)
    kit.scale(fair, 0.5, 0.18, 0.85)
    stand.add('hull', 'under', kit.move(fair, 0, y + 0.0, -3.35))
    stand.add('hull', 'metal', lathed([(0.3, 1.335), (0.37, 1.345), (0.37, 1.40)], (0, 0, z), segments=20))   # its top runs up into the fairing
    c = 1.33
    prof = [(0.0, c - 0.34)] + [(0.34 * math.sin(math.pi / 2 * k / 5), c - 0.34 * math.cos(math.pi / 2 * k / 5)) for k in range(1, 6)] + [(0.0, c)]
    stand.add('hull', 'turret', lathed(prof, (0, 0, z), segments=16))
    eye = Vector((0, -0.5, 0.87)).normalized()
    centre = Vector((0, c, z))
    bez = kit.lathe([(0.11, 0.30), (0.14, 0.30), (0.14, 0.355), (0.11, 0.36)], 12, closed=True)
    bmesh.ops.recalc_face_normals(bez, faces=bez.faces)
    shipkit.along(bez, eye)
    stand.add('hull', 'black', kit.move(bez, *centre))
    stand.add('hull', 'aperture', rod(centre + eye * 0.33, centre + eye * 0.352, 0.112, segments=14, bevel=0))


def fittings(stand):
    x, y, z = M.FLOOR_PORT
    stand.add('hull', 'metal', lathed([(0.15, y - 0.012), (0.23, y - 0.012), (0.24, y - 0.004), (0.24, y + 0.01), (0.15, y + 0.01)], (x, 0, z), segments=16))
    stand.add('hull', 'metal', hexes([(x + 0.195 * math.cos(TAU * k / 4 + 0.78), y - 0.01, z + 0.195 * math.sin(TAU * k / 4 + 0.78)) for k in range(4)], (0, -1, 0), 0.014, 0.012))
    stand.add('hull', 'aperture', rod((x, y - 0.006, z), (x, y + 0.012, z), 0.152, segments=20, bevel=0))
    x, y, z = M.SOCKET
    stand.add('hull', 'dark', block(x - 0.09, x + 0.09, y - 0.04, y + 0.01, z - 0.09, z + 0.09))
    for bx, bz in ((0.9, -10.4), (-0.9, -5.0)):
        blade = kit.extrude([(0.16, 0.0), (-0.14, 0.0), (-0.22, -0.2), (-0.13, -0.2)], 0.016, bevel=0.0, plane='zy')
        stand.add('hull', 'plate', kit.move(blade, bx, BELLY + 0.01, bz))
    x, y, z = M.BEACONS[1]
    stand.add('hull', 'dark', lathed([(0.0, y - 0.05), (0.06, y - 0.05), (0.07, y - 0.04), (0.07, y + 0.01), (0.0, y + 0.01)], (x, 0, z), segments=12))


# ---------------------------------------------------------------------------------------------
# The gear.

def along_lathe(profile, p0, p1, segments=12):
    """A lathe profile (r, distance from p0) turned round the line p0 -> p1, built where it stands."""
    bm = kit.lathe(profile, segments)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    shipkit.along(bm, Vector(p1) - Vector(p0))
    return kit.move(bm, *p0)


def pad(node, stand, x, z):
    prof = [(0.0, 0.012), (0.38, 0.015), (0.5, 0.11), (0.46, 0.13), (0.12, 0.07), (0.0, 0.07)]
    p = kit.lathe([(r, h - 0.01) for r, h in prof], 16)
    bmesh.ops.recalc_face_normals(p, faces=p.faces)
    stand.add(node, 'foil', kit.move(p, x, 0, z))
    stand.add(node, 'metal', rod((x, 0.05, z), (x, 0.17, z), 0.08, r2=0.055, segments=10, bevel=0))


def main_leg(stand, s):
    node = 'gear_port' if s > 0 else 'gear_stbd'
    top = Vector((M.MAIN_TOP[0] * s, M.MAIN_TOP[1], M.MAIN_TOP[2]))
    foot = Vector((M.MAIN_FOOT[0] * s, M.MAIN_FOOT[1], M.MAIN_FOOT[2]))
    zc = top.z
    pin = point(top, foot, 0.19)                             # the trunnion pin, just outboard of the flank
    stand.add(node, 'dark', block(min(3.38 * s, 3.43 * s), max(3.38 * s, 3.43 * s), 1.78, 2.4, zc - 0.17, zc + 0.17))
    lug = [(3.39, 2.38), (3.39, 1.8), (pin.x * s + 0.05, pin.y - 0.08), (pin.x * s + 0.1, pin.y + 0.01), (pin.x * s + 0.04, pin.y + 0.1)]
    for dz in (-0.13, 0.13):                                 # the fork's two lugs either side of the strut's head
        lg = kit.extrude([(px * s, py) for px, py in lug], 0.035, bevel=0.0, plane='xy')
        bmesh.ops.recalc_face_normals(lg, faces=lg.faces)
        stand.add(node, 'dark', kit.move(lg, 0, 0, zc + dz))
    stand.add(node, 'bright', rod((pin.x, pin.y, zc - 0.18), (pin.x, pin.y, zc + 0.18), 0.032, segments=8, bevel=0))
    stand.add(node, 'metal', rod((pin.x, pin.y, zc - 0.11), (pin.x, pin.y, zc + 0.11), 0.07, segments=8, bevel=0))   # the strut's eye
    stand.add(node, 'metal', rod(top, foot, 0.09, 0.15, 0.74, segments=10, bevel=0))
    L = (foot - top).length
    t0, t1 = 0.2 * L, 0.64 * L
    tb = lambda c: [(0.12, c - 0.025), (0.132, c), (0.12, c + 0.025)]
    sleeve = [(0.09, t0), (0.12, t0 + 0.03)] + tb(t0 + 0.2) + tb(t1 - 0.25) + [(0.12, t1 - 0.03), (0.09, t1)]
    stand.add(node, 'foil', along_lathe([(r, t) for r, t in sleeve], top, foot, segments=12))   # the foil sleeve and its tape bands
    stand.add(node, 'dark', rod(top, foot, 0.112, 0.71, 0.77, segments=12, bevel=0))     # the gland
    stand.add(node, 'bright', rod(top, foot, 0.055, 0.76, 0.97, segments=12, bevel=0))
    stand.add(node, 'metal', kit.ball(0.1, at=tuple(foot), segments=8, rings=5))
    knee = point(top, foot, 0.6)
    stand.add(node, 'dark', rod(top, foot, 0.135, 0.57, 0.63, segments=12, bevel=0))   # the braces' collar
    for bx, by, bz in M.MAIN_BRACES:
        b0 = Vector(((bx - 0.06) * s, 1.49, bz))
        k1 = knee + Vector((0.11 * s, 0.0, (bz - zc) * 0.06))
        stand.add(node, 'foil', rod(b0, k1, 0.05, 0.06, 0.93, segments=8, bevel=0))
        stand.add(node, 'dark', clevis(b0, k1, 0.035))
        bracket = kit.join(block(min(3.18 * s, 3.42 * s), max(3.18 * s, 3.42 * s), 1.52, 1.565, bz - 0.09, bz + 0.09),   # the clevis bracket under the belly's edge
                           block(min(3.28 * s, 3.42 * s), max(3.28 * s, 3.42 * s), 1.44, 1.53, bz - 0.075, bz - 0.05),
                           block(min(3.28 * s, 3.42 * s), max(3.28 * s, 3.42 * s), 1.44, 1.53, bz + 0.05, bz + 0.075))
        stand.add('hull', 'dark', bracket)
        stand.add('hull', 'metal', rod((b0.x, b0.y, bz - 0.09), (b0.x, b0.y, bz + 0.09), 0.018, segments=6, bevel=0))
    pad(node, stand, foot.x, foot.z)
    lamp = Vector((M.LANDING_LAMPS[0][0] * s, M.LANDING_LAMPS[0][1], M.LANDING_LAMPS[0][2]))
    f = Vector((0.45 * s, -0.15, 1.0)).normalized()
    stand.add(node, 'dark', rod(lamp, lamp + f * 0.24, 0.07, 0.45, 0.95, segments=8, bevel=0))
    stand.add(node, 'lamp_landing', rod(lamp, lamp + f * 0.24, 0.05, 0.93, 0.97, segments=10, bevel=0))


def nose_leg(stand):
    node = 'gear_nose'
    tx, ty, tz = M.NOSE_TOP
    knee, foot = Vector(M.NOSE_KNEE), Vector(M.NOSE_FOOT)
    stand.add(node, 'dark', block(-0.3, 0.3, ty - 0.05, ty + 0.012, tz - 0.1, tz + 0.1))     # the mount on the prong
    for sx in (-1, 1):
        t = Vector((0.18 * sx, ty, tz))
        stand.add(node, 'metal', rod(t, knee, 0.06, 0.0, 1.0, segments=8, bevel=0))
        stand.add(node, 'foil', along_lathe([(0.06, 0.15 * (knee - t).length), (0.085, 0.15 * (knee - t).length + 0.025), (0.085, 0.6 * (knee - t).length - 0.025), (0.06, 0.6 * (knee - t).length)], t, knee, segments=10))
    stand.add(node, 'dark', block(-0.22, 0.22, 2.01, 2.09, tz - 0.07, tz + 0.07, 0.015))
    stand.add(node, 'dark', rod((0, knee.y + 0.07, tz), (0, knee.y - 0.07, tz), 0.095, segments=12, bevel=0))
    stand.add(node, 'metal', rod((0, knee.y - 0.06, tz), (0, knee.y - 0.3, tz), 0.075, segments=12, bevel=0))
    stand.add(node, 'bright', rod((0, knee.y - 0.29, tz), (0, foot.y + 0.02, tz), 0.05, segments=12, bevel=0))
    up, lo = Vector((0, knee.y - 0.27, tz + 0.08)), Vector((0, foot.y + 0.1, tz + 0.06))
    mid = (up + lo) / 2 + Vector((0, 0, 0.12))
    stand.add(node, 'metal', kit.join(shipkit.beam(up, mid, 0.016, square=True, bevel=0.0), shipkit.beam(mid, lo, 0.016, square=True, bevel=0.0),
                                      shipkit.beam(mid - Vector((0.03, 0, 0)), mid + Vector((0.03, 0, 0)), 0.012)))
    d0, d1 = Vector(M.NOSE_DRAG[0]), Vector(M.NOSE_DRAG[1])
    stand.add(node, 'metal', rod(d0, d1, 0.04, 0.04, 0.9, segments=8, bevel=0))
    stand.add(node, 'dark', clevis(d0 + (d1 - d0).normalized() * 0.03, d1, 0.035))
    stand.add(node, 'dark', clevis(d1, d0, 0.035))
    stand.add(node, 'metal', kit.ball(0.09, at=tuple(foot), segments=10, rings=5))
    pad(node, stand, 0.0, tz)
    for lx, ly, lz in M.LANDING_LAMPS[2:]:
        stand.add(node, 'dark', rod((lx, ly, lz - 0.04), (lx, ly, lz + 0.06), 0.055, segments=10, bevel=0))
        stand.add(node, 'lamp_landing', rod((lx, ly, lz + 0.05), (lx, ly, lz + 0.066), 0.042, segments=10, bevel=0))


# ---------------------------------------------------------------------------------------------
# The riser and the yard.

def riser(stand):
    x, y, z = M.SOCKET
    stand.add('riser', 'rubber', kit.tube([(-3.05, 0.03, -10.08), (-3.0, 0.5, -10.06), (-2.94, 1.25, -10.05), (x, 1.42, z)], 0.028, segments=6, steps=2))
    stand.add('riser', 'dark', rod((x, 1.4, z), (x, 1.52, z), 0.05, segments=10, bevel=0))


def sector(r0, r1, a0, a1, h):
    """A ring sector painted on the deck from angle a0 to a1: a sheet h over it, its top only (a
    sheet lying on the deck: nothing sees its back)."""
    bm = bmesh.new()
    pts = [(r0, a0), (r1, a0), (r1, a1), (r0, a1)]
    lo = [bm.verts.new((r * math.sin(a), -0.002, r * math.cos(a))) for r, a in pts]
    hi = [bm.verts.new((r * math.sin(a), h, r * math.cos(a))) for r, a in pts]
    bm.faces.new(hi)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def yard(stand):
    for px, pz in ((4.3, -8.6), (-4.3, -8.6), (0.0, 4.6)):
        yel, blk = [], []
        for k in range(16):
            (yel if k % 2 == 0 else blk).append(kit.move(sector(0.62, 0.72, TAU * k / 16, TAU * (k + 1) / 16, 0.004), px, 0, pz))
        stand.add('yard', 'yellow', kit.join(*yel))
        stand.add('yard', 'rubber', kit.join(*blk))
        for dz in (-0.62, 0.62):                             # wedge chocks, their slopes toward the pad
            ch = kit.box(0.3, 0.135, 0.16, bevel=0.0)
            for v in ch.verts:
                if v.co.y > 0 and v.co.z * dz < 0:
                    v.co.y -= 0.09
                    v.co.z *= 0.5
            bmesh.ops.recalc_face_normals(ch, faces=ch.faces)
            stand.add('yard', 'yellow', kit.move(ch, px, 0.0675, pz + dz))
    cx, cz = M.CART['at']
    w, h, d = M.CART['size']
    cy = M.CART['y']
    body = kit.box(w, h, d, at=(cx, cy, cz), bevel=0.035)
    stand.add('yard', 'yellow', body)
    stand.add('yard', 'dark', kit.box(w - 0.04, 0.03, d - 0.04, at=(cx, cy + h / 2 + 0.01, cz), bevel=0.0))
    g = shipkit.grille(0.5, 0.26, slats=3)
    stand.add('yard', {'frame': 'yellow', 'slats': 'dark', 'back': 'well'}, shipkit.place_all(g, (cx + w / 2, cy + 0.02, cz - 0.1), (1, 0, 0)))
    tyre = [(0.055, -0.04), (0.12, -0.034), (0.12, 0.034), (0.055, 0.04)]   # its bore hides under the hub
    hub = [(0.0, -0.044), (0.06, -0.044), (0.06, 0.044), (0.0, 0.044)]
    wheels, hubs = [], []
    for sx in (-1, 1):
        for sz in (-1, 1):
            at = (cx + 0.33 * sx, 0.115, cz + 0.4 * sz)
            t = kit.lathe(tyre, 14)
            shipkit.aim(t, '+x')
            wheels.append(kit.move(t, *at))
            hb = kit.lathe(hub, 6)
            shipkit.aim(hb, '+x')
            hubs.append(kit.move(hb, *at))
    stand.add('yard', 'rubber', kit.join(*wheels))
    stand.add('yard', 'metal', kit.join(*hubs))
    front = cz + d / 2
    stand.add('yard', 'metal', kit.join(rod((cx - 0.15, 0.2, front - 0.02), (cx, 0.04, front + 0.55), 0.016, segments=6, bevel=0),
                                        rod((cx + 0.15, 0.2, front - 0.02), (cx, 0.04, front + 0.55), 0.016, segments=6, bevel=0),
                                        rod((cx, 0.0, front + 0.6), (cx, 0.03, front + 0.6), 0.05, segments=10, bevel=0)))
    stand.add('yard', 'rubber', rod((-5.05, 0.45, -10.8), (-4.93, 0.45, -10.8), 0.15, segments=10, bevel=0))
    stand.add('yard', 'dark', kit.join(rod((-5.06, 0.45, -10.8), (-5.045, 0.45, -10.8), 0.18, segments=10, bevel=0),
                                       rod((-4.935, 0.45, -10.8), (-4.92, 0.45, -10.8), 0.18, segments=10, bevel=0)))
    stand.add('yard', 'rubber', kit.tube([(-4.95, 0.32, -10.75), (-4.7, 0.05, -10.65), (-3.9, 0.03, -10.25), (-3.05, 0.03, -10.08)], 0.028, segments=6, steps=1))
    stand.add('yard', 'gold', kit.tube([(-4.95, 0.02, -7.85), (-5.3, 0.02, -7.35), (-5.36, 0.07, -6.95)], 0.016, segments=5, steps=1))


def build(stand):
    for s in (1, -1):
        engine(stand, s)
        wells(stand, s)
        main_leg(stand, s)
    sting(stand)
    for x, z in M.JETS:
        jet(stand, x, z)
    turret(stand)
    fittings(stand)
    nose_leg(stand)
    riser(stand)
    yard(stand)
