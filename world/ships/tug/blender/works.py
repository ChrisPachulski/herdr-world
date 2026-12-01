"""The Tug's work gear, modelled for its Blender hull (world/ships/tug/blender/works.py).

Builds, in the contract's frame (metres, +z the nose, +y up, hangar deck y 0, +x port):
- body: the orange furnace tank along the port side (one smooth 48-sided lathe with elliptical
  domes, weld beads at the dome knuckles and a long seam under the belly, three dark saddles
  with webs and base plates, strap bands 0.035 proud with a lug and turnbuckle at each horn), its crown fittings (manway with davit, two flanged nozzles with valves, a relief
  valve), two feed lines from the aft dome down through the deck, the furnace mouth on the
  forward dome (sooted flange, heat-blued collar with wall thickness, a glowing closed back), the
  claw rest on the port bow and the towing winch on the aft deck with its tow line and hook.
- arm_yaw, arm_boom, arm_forearm, arm_wrist, jaw_l, jaw_r, billet: the grapple arm, modelled
  STRAIGHT along +z (every joint at 0); the page poses it (POSES 'stow' on the berth).
- ram_lift_barrel, ram_lift_rod, ram_elbow_barrel, ram_elbow_rod: each built along +y from its
  own pivot; the page aims them and slides the rods.
- fixture: the grapple fixture standing on the hangar deck (it stays on the berth).

For the page:
- tank flanks, both sides, clean: z -1.0..2.0 and z -4.35..-1.45, an arc of 50 degrees centred
  10 degrees below the horizontal (port facing +x, starboard facing -x), radius 2.2 about the
  axis x 2.7, y 7.6 (FORGE STOCK / ANVIL FORGE WORKS / HOT METAL - 1400 C, the HOT diamond).
- boom sides x 3.0 +- 0.235 (the boom tapers 15 per cent from shoulder to elbow), facing +-x,
  middle (y 6.6, z 9.4), 1.9 by 0.4 (z 8.45..10.35): TG-16 FORGE GRAPPLE / SWL 40 T.
- forearm sides x 3.0 +- 0.185 (tapered as the boom), facing +-x, z 14.0..14.7 (hazard band),
  y 6.6 middle.
- turret drum foot band y 5.23..5.49 all round, r 1.0 about (3.0, 7.6) (hazard band).
- power pack's back face z 6.505, middle (3.0, 6.52), 0.94 by 0.3 free (GRAPPLE 1 plate).
- claw rest stop plate: face z 13.27, middle (3.0, 5.36), 0.56 by 0.24 (chevrons).
- points: furnace back disc (2.7, 7.3, 4.47) facing +z (lit_forge glow); billet BILLET_AT;
  forearm work lamps (3.0 +- 0.13, 6.95, 11.98) facing +z; end effector rim lamps
  (3.0 +- 0.3, 6.6, 15.52); fixture lamps on the plate rim at y 4.96.
"""
import math
import random

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.pi * 2
TX, TY, TR = M.TANK['x'], M.TANK['y'], M.TANK['r']
TZ0, TZ1, DOME = M.TANK['z0'], M.TANK['z1'], M.TANK['dome']
AX, AY = 3.0, 6.6                                                     # the arm's middle line (x, y) with the arm straight
SIDES = 40                                                            # the tank's sides; the seams follow its vertex lines
COUNT = {}                                                            # triangles spent, by group


def tris(bm):
    return sum(len(f.verts) - 2 for f in bm.faces)


def put(stand, group, node, paint, bm, smooth=35.0):
    COUNT[group] = COUNT.get(group, 0) + tris(bm)
    stand.add(node, paint, bm, smooth=smooth)


def lathe_on(profile, axis, at, segments=24, closed=False):
    """A lathe of (r, t) turned round the line through at along axis ('x', 'y' or 'z')."""
    bm = kit.lathe(profile, segments, closed=closed)
    if axis == 'z':
        kit.turn(bm, 'x', 90)
    elif axis == 'x':
        kit.turn(bm, 'z', -90)
    return kit.move(bm, *at)


def outward(bm, centre_of):
    """Turns every face to look away from centre_of(face centre)."""
    for f in bm.faces:
        f.normal_update()
        c = f.calc_center_median()
        if f.normal.dot(c - centre_of(c)) < 0:
            f.normal_flip()
    return bm


def tank_point(a, z, off=0.0):
    """A point on the tank at angle a (from the bottom toward +x) and z, off out along the normal."""
    if TZ0 <= z <= TZ1:
        r = TR + off
        return Vector((TX + r * math.sin(a), TY - r * math.cos(a), z))
    z1, sign = (TZ1, 1) if z > TZ1 else (TZ0, -1)
    c = max(-1.0, min(1.0, (z - z1) / (sign * DOME)))
    th = math.acos(c)
    rr, dz = TR * math.sin(th), sign * DOME * math.cos(th)
    n = Vector((math.sin(th) / TR * math.sin(a), -math.sin(th) / TR * math.cos(a), sign * math.cos(th) / DOME)).normalized()
    return Vector((TX + rr * math.sin(a), TY - rr * math.cos(a), z1 + dz)) + n * off


def ring_ribbon(angles, z, half=0.006, lift=0.0025):
    """A weld seam round the tank at z over the given angles: a thin sheet, its top only."""
    bm = bmesh.new()
    a_rows = [bm.verts.new(tank_point(a, z - half, lift)) for a in angles]
    b_rows = [bm.verts.new(tank_point(a, z + half, lift)) for a in angles]
    # skirts down into the tank close the seam, so its back never shows past the tank's outline
    a_foot = [bm.verts.new(tank_point(a, z - half, -0.004)) for a in angles]
    b_foot = [bm.verts.new(tank_point(a, z + half, -0.004)) for a in angles]
    for j in range(len(angles) - 1):
        bm.faces.new((a_rows[j], a_rows[j + 1], b_rows[j + 1], b_rows[j]))
        bm.faces.new((a_foot[j], a_foot[j + 1], a_rows[j + 1], a_rows[j]))
        bm.faces.new((b_rows[j], b_rows[j + 1], b_foot[j + 1], b_foot[j]))
    for f in bm.faces:                                                # top faces out from the axis, skirts out along z
        f.normal_update()
        c = f.calc_center_median()
        top = abs(c.z - z) < half * 0.5
        want = (c - Vector((TX, TY, c.z))) if top else Vector((0, 0, 1 if c.z > z else -1))
        if f.normal.dot(want) < 0:
            f.normal_flip()
    return bm


def long_ribbon(a, z0, z1, half=0.006, lift=0.0025):
    """A long weld seam along the tank at angle a from z0 to z1."""
    bm = bmesh.new()
    d = half / TR
    vs = [[bm.verts.new(tank_point(a + s, z, lift)) for s in (-d, d)] for z in (z0, z1)]
    bm.faces.new((vs[0][0], vs[0][1], vs[1][1], vs[1][0]))
    return outward(bm, lambda c: Vector((TX, TY, c.z)))


def dome_ribbon(th, fore, segments=48, half=0.006, lift=0.0025):
    """A seam ring on a dome at polar angle th (0 the pole)."""
    sign = 1 if fore else -1
    z1 = TZ1 if fore else TZ0
    bm = bmesh.new()
    rows = []
    for t in (th - half / 1.2, th + half / 1.2):
        z = z1 + sign * DOME * math.cos(t)
        rows.append([bm.verts.new(tank_point(TAU * j / segments, z, lift)) for j in range(segments)])
    for j in range(segments):
        k = (j + 1) % segments
        bm.faces.new((rows[0][j], rows[0][k], rows[1][k], rows[1][j]))
    return outward(bm, lambda c: Vector((TX, TY, z1)))


def band(a0, a1, z, width, r0, r1, step):
    """A closed strap of rectangular section round the tank's axis from angle a0 to a1 at z."""
    bm = bmesh.new()
    n = max(1, round((a1 - a0) / step))
    secs = []
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n
        secs.append([bm.verts.new((TX + r * math.sin(a), TY - r * math.cos(a), z + dz)) for r, dz in ((r0, -width / 2), (r1, -width / 2), (r1, width / 2), (r0, width / 2))])
    for s, t in zip(secs, secs[1:]):
        for j in range(4):
            k = (j + 1) % 4
            bm.faces.new((s[j], s[k], t[k], t[j]))
    bm.faces.new(secs[0])
    bm.faces.new(list(reversed(secs[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def prism(r, h, at=(0, 0, 0), axis='y', segments=12, b=0.0):
    """A closed round bar r by h centred on at along axis; b chamfers both rims (twice the faces)."""
    if b > 0:
        prof = [(0, -h / 2), (r - b, -h / 2), (r, -h / 2 + b), (r, h / 2 - b), (r - b, h / 2), (0, h / 2)]
    else:
        prof = [(0, -h / 2), (r, -h / 2), (r, h / 2), (0, h / 2)]
    return lathe_on(prof, axis, at, segments)


def rod(p0, q0, r, segments=6):
    """A plain round rod from p0 to q0 (4 * segments triangles)."""
    p, q = Vector(p0), Vector(q0)
    bm = prism(r, (q - p).length, (0, 0, 0), 'y', segments)
    shipkit.along(bm, q - p)
    return kit.move(bm, *((p + q) / 2))


def slab(w, h, d, at, bevel=0.0):
    """A box; unbevelled it is 12 triangles, bevelled 44."""
    return kit.box(w, h, d, at=at, bevel=bevel)


def hexbolts(points, r, h, axis):
    """Hex bolt heads (six-sided, unbevelled, 24 triangles) standing h along axis from each point."""
    return kit.join(*[prism(r, h, tuple(Vector(p) + Vector(axis) * (h / 2 - 0.004)), _ax(axis), 6) for p in points])


def _ax(v):
    return 'x' if abs(v[0]) > 0.5 else ('z' if abs(v[2]) > 0.5 else 'y')


# ---------------------------------------------------------------------------------------------
# The tank.

def tank(stand):
    prof = [(0.0, TZ0 - DOME)]
    for i in range(1, 6):                                             # the aft dome, rings closer at the knuckle
        th = (math.pi / 2) * (i / 5) ** 0.8
        prof.append((TR * math.sin(th), TZ0 - DOME * math.cos(th)))
    for i in range(5, 0, -1):                                         # the forward dome
        th = (math.pi / 2) * (i / 5) ** 0.8
        prof.append((TR * math.sin(th), TZ1 + DOME * math.cos(th)))
    prof.append((0.0, TZ1 + DOME))
    put(stand, 'tank', 'body', 'accent', lathe_on(prof, 'z', (TX, TY, 0.0), segments=SIDES), smooth=40)

    seg = [TAU * j / SIDES for j in range(SIDES + 1)]
    port = (math.radians(55), math.radians(105))                      # the livery windows, kept seam free
    stbd = (math.radians(255), math.radians(305))

    def skip(a):
        return port[0] <= a <= port[1] or stbd[0] <= a <= stbd[1]

    def arcs(angles):
        out, run = [], []
        for a in angles:
            if skip(a):
                if len(run) > 1:
                    out.append(run)
                run = []
            else:
                run.append(a)
        if len(run) > 1:
            out.append(run)
        return out

    seams = [lathe_on([(TR - 0.01, z - 0.014), (TR + 0.005, z), (TR - 0.01, z + 0.014)], 'z', (TX, TY, 0.0), segments=SIDES) for z in (TZ0, TZ1)]
    seams.append(long_ribbon(0.0, TZ0 + 0.006, TZ1 - 0.006))          # the long seam, under the belly
    put(stand, 'seams', 'body', 'accent_seam', kit.join(*seams))

    # saddles: a curved wear plate, a web, a base plate and stiffeners, on the deck
    sad, strap, tens = [], [], []
    horn = math.radians(50.5)
    for z in M.TANK['saddles']:
        arc = [(TX + 2.205 * math.sin(a), TY - 2.205 * math.cos(a)) for a in [horn - 2 * horn * i / 8 for i in range(9)]]
        web = [(1.0, 4.99), (4.4, 4.99)] + arc[:1] + arc[1:-1] + arc[-1:]
        sad.append(kit.extrude(web, 0.06, bevel=0.0, plane='xy', at=(0, 0, z)))
        wear = [(TX + 2.19 * math.sin(a), TY - 2.19 * math.cos(a)) for a in [-horn - 0.03 + (2 * horn + 0.06) * i / 6 for i in range(7)]]
        wear += [(TX + 2.245 * math.sin(a), TY - 2.245 * math.cos(a)) for a in [horn + 0.03 - (2 * horn + 0.06) * i / 6 for i in range(7)]]
        sad.append(kit.extrude(wear, 0.42, bevel=0.0, plane='xy', at=(0, 0, z)))
        sad.append(kit.box(3.5, 0.06, 0.62, at=(2.7, 5.02, z), bevel=0.0))
        for x in (1.45, 3.95):                                        # stiffeners under the wear plate
            top = TY - math.sqrt(2.2 ** 2 - (x - TX) ** 2) + 0.01
            sad.append(kit.box(0.04, top - 5.02, 0.36, at=(x, (top + 5.02) / 2, z), bevel=0.0))
        strap.append(band(horn + 0.2, TAU - horn - 0.2, z, 0.16, 2.17, 2.235, math.radians(13.5)))
        for side in (1, -1):                                          # a turnbuckle at each horn: strap lug, barrel, rod to the saddle
            a = horn + 0.2 if side > 0 else TAU - horn - 0.2
            p = Vector((TX + 2.215 * math.sin(a), TY - 2.215 * math.cos(a), z))
            q = Vector((TX + side * 1.66, 5.78, z))
            d = (q - p).normalized()
            strap.append(rod(p - d * 0.02, p + d * 0.1, 0.05, 4))
            bar = prism(0.045, 0.2, (0, 0, 0), 'y', 6)
            shipkit.along(bar, d)
            tens.append(kit.move(bar, *(p + d * 0.24)))
            tens.append(rod(p + d * 0.08, q + d * 0.03, 0.022, 4))
    put(stand, 'saddles', 'body', 'dark', kit.join(*sad))
    put(stand, 'saddles', 'body', 'dark', kit.join(*strap))
    put(stand, 'saddles', 'body', 'steel', kit.join(*tens))

    # crown: manway with davit, two nozzles with valves, a relief valve
    crown = TY + TR
    fit, steel, heat = [], [], []
    fit.append(prism(0.44, 0.34, (TX, crown + 0.08, 0.6), 'y', 16))
    lid = kit.lathe([(0, 0), (0.5, 0), (0.5, 0.05), (0, 0.1)], 16)
    fit.append(kit.move(lid, TX, crown + 0.25, 0.6))
    steel.append(hexbolts([(TX + 0.45 * math.sin(TAU * k / 3 + 0.4), crown + 0.29, 0.6 + 0.45 * math.cos(TAU * k / 3 + 0.4)) for k in range(3)], 0.025, 0.03, (0, 1, 0)))
    steel.append(rod((TX + 0.62, crown + 0.05, 0.6), (TX + 0.62, crown + 0.75, 0.6), 0.035, 6))
    steel.append(rod((TX + 0.62, crown + 0.73, 0.6), (TX + 0.1, crown + 0.73, 0.6), 0.03, 6))
    for z in (-3.4, 2.5):
        x = 2.2
        y0 = TY + math.sqrt(TR ** 2 - (x - TX) ** 2)
        fit.append(prism(0.11, 0.32, (x, y0 + 0.12, z), 'y', 12))
        fit.append(prism(0.19, 0.05, (x, y0 + 0.3, z), 'y', 10))
        heat.append(slab(0.2, 0.18, 0.24, (x, y0 + 0.42, z), 0.0))
        steel.append(rod((x, y0 + 0.5, z), (x, y0 + 0.66, z), 0.018, 6))
    y0 = TY + math.sqrt(TR ** 2 - 0.55 ** 2)
    fit.append(prism(0.07, 0.3, (3.25, y0 + 0.1, -1.9), 'y', 10))
    heat.append(lathe_on([(0, 0), (0.12, 0), (0.12, 0.08), (0.04, 0.26), (0, 0.28)], 'y', (3.25, y0 + 0.25, -1.9), segments=10))
    # feed lines from the aft dome down through the deck
    for x in (2.1, 3.3):
        run = shipkit.pipe_run([(x, 6.3, -6.45), (x, 6.3, -6.72), (x, 6.12, -6.85), (x, 5.6, -6.85), (x, 4.96, -6.85)], 0.1, clamp_every=9.0, segments=8, steps=1)
        fit.append(run['pipe'])
        heat.append(slab(0.26, 0.22, 0.26, (x, 5.62, -6.85), 0.0))
        fit.append(prism(0.19, 0.05, (x, 5.02, -6.85), 'y', 8))
    put(stand, 'crown', 'body', 'plate', kit.join(*fit))
    put(stand, 'crown', 'body', 'steel', kit.join(*steel))
    put(stand, 'crown', 'body', 'heat', kit.join(*heat))


def furnace(stand):
    fx, fy, fz = M.FORGE['at']
    put(stand, 'mouth', 'body', 'soot', shipkit.flange(0.95, 0.6, 0.18, bolts=12, bolt_r=0.035, segments=32, at=(fx, fy, 4.2), axis='+z')['bolts'] if False else
        kit.join(lathe_on([(0.6, 0.0), (0.95, 0.0), (0.95, 0.18), (0.6, 0.18)], 'z', (fx, fy, 4.2), segments=22, closed=True),
                 hexbolts([(fx + 0.87 * math.sin(TAU * k / 6), fy + 0.87 * math.cos(TAU * k / 6), 4.375) for k in range(6)], 0.035, 0.04, (0, 0, 1))))
    collar = [(0.62, 4.25), (0.79, 4.25), (0.79, 4.88), (0.84, 4.9), (0.82, 5.0), (0.62, 4.97)]
    put(stand, 'mouth', 'body', 'heat', lathe_on(collar, 'z', (fx, fy, 0.0), segments=22, closed=True))
    put(stand, 'mouth', 'body', 'lit_forge', prism(0.63, 0.06, (fx, fy, 4.44), 'z', 22))


# ---------------------------------------------------------------------------------------------
# The arm.

def girder(z0, z1, w0, d0, w1, d1, sections=4, segments=20):
    """A tapered welded box girder along +z on the arm's line: superelliptic (chamfered) section."""
    secs = []
    for i in range(sections):
        t = i / (sections - 1)
        secs.append({'y': z0 + (z1 - z0) * t, 'rx': (w0 + (w1 - w0) * t) / 2, 'rz': (d0 + (d1 - d0) * t) / 2, 'n': 6.0})
    bm = kit.loft(secs, segments=segments)
    kit.turn(bm, 'x', 90)
    for v in bm.verts:
        v.co.y = -v.co.y
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return kit.move(bm, AX, AY, 0.0)


def tapered(bm, z0, z1, k=0.15):
    """Narrows everything built about the arm's line by k from the pin at z0 to the pin at z1."""
    for v in bm.verts:
        f = 1.0 - k * (v.co.z - z0) / (z1 - z0)
        v.co.x = AX + (v.co.x - AX) * f
        v.co.y = AY + (v.co.y - AY) * f
    return bm


def flanged(z0, z1, w, d, lap=0.028, t=0.032, segments=16):
    """A welded box girder of constant section w by d with its top and bottom plates standing lap
    proud of the webs along the edges (taper it with tapered())."""
    body = kit.loft([{'y': z0, 'rx': w / 2, 'rz': d / 2 - t * 0.5, 'n': 5.0}, {'y': z1, 'rx': w / 2, 'rz': d / 2 - t * 0.5, 'n': 5.0}], segments=segments)
    kit.turn(body, 'x', 90)
    for v in body.verts:
        v.co.y = -v.co.y
    bmesh.ops.reverse_faces(body, faces=body.faces)
    kit.move(body, AX, AY, 0.0)
    plates = [kit.box(w + 2 * lap, t, z1 - z0 - 0.04, at=(AX, AY + s * (d / 2 - t / 2), (z0 + z1) / 2), bevel=0.009) for s in (1, -1)]
    return body, kit.join(*plates)


def housing(z, r, half, segments=14):
    b = 0.02
    return lathe_on([(0, -half), (r - b, -half), (r, -half + b), (r, half - b), (r - b, half), (0, half)], 'x', (AX, AY, z), segments)


def pinset(z, ring_r, ring_x, boss_r, cap_x, segments=13, y=AY):
    """The pin through a joint: either side a bearing ring sunk into the face at ring_x, a cast
    boss tapering out and the pin's cap at cap_x."""
    side = [(0.0, -cap_x), (boss_r * 0.6, -cap_x), (boss_r, -ring_x - 0.07), (ring_r, -ring_x - 0.06), (ring_r, -ring_x + 0.02)]
    other = [(r, -t) for r, t in reversed(side)]
    return lathe_on(side + other, 'x', (AX, y, z), segments)


def cheek(x, z, y, r, back, fore, base_y, thick):
    """A yoke cheek in the plane x: a plate round a pin at (y, z) of radius r down to base_y."""
    pts = [(back, base_y), (fore, base_y)]
    for i in range(9):
        a = -0.35 + (math.pi + 0.7) * i / 8
        pts.append((z + r * math.cos(a), y + r * math.sin(a)))
    return kit.extrude(pts, thick, bevel=0.0, plane='zy', at=(x, 0, 0))


def arm(stand):
    bx, by, bz = M.ARM_BASE
    # turret
    ring = lathe_on([(1.10, -0.01), (1.16, -0.01), (1.16, 0.15), (1.0, 0.18)], 'y', (bx, by, bz), segments=24, closed=True)
    put(stand, 'turret', 'arm_yaw', 'joint', ring)
    drum = [(0, 5.1), (1.0, 5.1), (1.0, 6.24), (0.96, 6.3), (0, 6.31)]
    put(stand, 'turret', 'arm_yaw', 'yellow', lathe_on(drum, 'y', (bx, 0, bz), segments=24), smooth=40)
    put(stand, 'turret', 'arm_yaw', 'yellow', kit.join(cheek(AX + 0.36, bz, AY, 0.36, bz - 0.5, bz + 0.5, 6.22, 0.12), cheek(AX - 0.36, bz, AY, 0.36, bz - 0.5, bz + 0.5, 6.22, 0.12)))
    put(stand, 'turret', 'arm_yaw', 'joint', pinset(bz, 0.27, 0.42, 0.19, 0.55))
    put(stand, 'turret', 'arm_yaw', 'dark', kit.box(1.1, 0.62, 0.55, at=(AX, 6.52, 6.78), bevel=0.03))
    put(stand, 'turret', 'arm_yaw', 'plate', kit.box(0.9, 0.08, 0.4, at=(AX, 6.86, 6.8), bevel=0.0))
    lug = kit.join(*[kit.extrude([(8.25, 5.7), (8.75, 5.7), (8.72, 5.95), (8.6, 6.1), (8.45, 6.1), (8.3, 5.95)], 0.05, bevel=0.0, plane='zy', at=(AX + s * (0.33 + o), 0, 0)) for s in (1, -1) for o in (-0.07, 0.07)])
    put(stand, 'turret', 'arm_yaw', 'joint', lug)
    put(stand, 'turret', 'arm_yaw', 'steel', rod((AX - 0.44, 5.95, 8.5), (AX + 0.44, 5.95, 8.5), 0.04, 8))
    # boom
    sz, ez0 = M.ARM_SHOULDER[2], M.ARM_ELBOW[2]
    web, plates = flanged(7.75, 11.05, 0.5, 0.62)
    put(stand, 'boom', 'arm_boom', 'yellow', tapered(web, sz, ez0), smooth=30)
    put(stand, 'boom', 'arm_boom', 'yellow', tapered(plates, sz, ez0), smooth=30)
    put(stand, 'boom', 'arm_boom', 'joint', kit.join(housing(M.ARM_SHOULDER[2], 0.36, 0.29), housing(M.ARM_ELBOW[2], 0.33, 0.26)))
    under = [kit.extrude([(8.8, 6.36), (9.2, 6.36), (9.12, 6.14), (9.0, 6.08), (8.88, 6.14)], 0.05, bevel=0.0, plane='zy', at=(AX + s * o, 0, 0)) for s in (1, -1) for o in (0.12,)]
    under.append(rod((AX - 0.42, 6.18, 9.0), (AX + 0.42, 6.18, 9.0), 0.045, 8))
    under += [kit.extrude([(9.42, 6.86), (9.78, 6.86), (9.7, 7.1), (9.6, 7.14), (9.5, 7.1)], 0.05, bevel=0.0, plane='zy', at=(AX + s * 0.13, 0, 0)) for s in (1, -1)]
    under.append(rod((AX - 0.18, 7.02, 9.6), (AX + 0.18, 7.02, 9.6), 0.035, 8))
    put(stand, 'boom', 'arm_boom', 'joint', kit.join(*under))
    covers = []
    for s in (1, -1):
        for z in (8.05, 10.65):
            covers.append(kit.box(0.024, 0.3, 0.34, at=(AX + s * 0.252, AY, z), bevel=0.0))
    put(stand, 'boom', 'arm_boom', 'joint', tapered(kit.join(*covers), sz, ez0))
    hose = shipkit.pipe_run([(AX + 0.16, AY + 0.37, 7.8), (AX + 0.16, AY + 0.37, 8.3), (AX + 0.16, AY + 0.37, 10.4), (AX + 0.17, AY + 0.42, 10.95), (AX + 0.3, AY + 0.15, 11.45)], 0.032, clamp_every=1.5, segments=6, steps=2)
    put(stand, 'boom', 'arm_boom', 'rubber', tapered(hose['pipe'], sz, ez0))
    put(stand, 'boom', 'arm_boom', 'joint', tapered(hose['clamps'], sz, ez0))
    put(stand, 'boom', 'arm_boom', 'dark', kit.box(0.14, 0.12, 0.16, at=(AX - 0.1, AY + 0.42, 10.95), bevel=0.01))
    put(stand, 'boom', 'arm_boom', 'trim' if 'trim' in M.PAINTS else 'dark', prism(0.04, 0.03, (AX - 0.1, AY + 0.42, 11.04), 'z', 6))
    # forearm
    ez = M.ARM_ELBOW[2]
    wz0 = M.ARM_WRIST_AT[2]
    web, plates = flanged(ez + 0.22, 14.8, 0.42, 0.5, lap=0.024, t=0.028)
    put(stand, 'forearm', 'arm_forearm', 'yellow', tapered(web, ez, wz0), smooth=30)
    put(stand, 'forearm', 'arm_forearm', 'yellow', tapered(plates, ez, wz0), smooth=30)
    put(stand, 'forearm', 'arm_forearm', 'joint', pinset(ez, 0.25, 0.26, 0.17, 0.42, segments=12))
    crank = kit.join(*[kit.extrude([(10.85, 6.7), (11.45, 6.7), (11.15, 7.0), (11.05, 7.14), (10.92, 7.1)], 0.05, bevel=0.0, plane='zy', at=(AX + s * 0.13, 0, 0)) for s in (1, -1)])
    put(stand, 'forearm', 'arm_forearm', 'joint', crank)
    put(stand, 'forearm', 'arm_forearm', 'joint', housing(M.ARM_WRIST_AT[2], 0.25, 0.21))
    lamps, lens = [], []
    for s in (1, -1):
        lamps.append(kit.box(0.14, 0.16, 0.14, at=(AX + s * 0.13, AY + 0.34, 11.9), bevel=0.012))
        lens.append(prism(0.05, 0.02, (AX + s * 0.13, AY + 0.35, 11.975), 'z', 8))
    put(stand, 'forearm', 'arm_forearm', 'dark', kit.join(*lamps))
    put(stand, 'forearm', 'arm_forearm', 'lamp_cool', kit.join(*lens))
    hose = shipkit.pipe_run([(AX - 0.15, AY + 0.3, 11.2), (AX - 0.15, AY + 0.3, 12.1), (AX - 0.15, AY + 0.3, 13.8), (AX - 0.15, AY + 0.34, 14.6), (AX - 0.27, AY + 0.1, 15.25)], 0.028, clamp_every=1.5, segments=6, steps=2)
    put(stand, 'forearm', 'arm_forearm', 'rubber', tapered(hose['pipe'], ez, wz0))
    put(stand, 'forearm', 'arm_forearm', 'joint', tapered(hose['clamps'], ez, wz0))
    # wrist and end effector
    wz = M.ARM_WRIST_AT[2]
    put(stand, 'wrist', 'arm_wrist', 'joint', pinset(wz, 0.2, 0.3, 0.14, 0.38))
    put(stand, 'wrist', 'arm_wrist', 'yellow', kit.join(cheek(AX + 0.26, wz, AY, 0.25, wz, wz + 0.4, AY - 0.2, 0.08), cheek(AX - 0.26, wz, AY, 0.25, wz, wz + 0.4, AY - 0.2, 0.08)))
    put(stand, 'wrist', 'arm_wrist', 'yellow', kit.box(0.6, 0.36, 0.08, at=(AX, AY - 0.02, wz + 0.36), bevel=0.012))
    put(stand, 'wrist', 'arm_wrist', 'joint', prism(0.2, 0.44, (AX, AY, wz + 0.25), 'y', 16))
    eff = [(0, 15.38), (0.25, 15.38), (0.3, 15.45), (0.3, 15.53), (0.27, 15.56), (0.27, 15.68), (0, 15.71)]
    put(stand, 'wrist', 'arm_wrist', 'joint', lathe_on(eff, 'z', (AX, AY, 0.0), segments=20))
    put(stand, 'wrist', 'arm_wrist', 'lamp_amber', kit.join(*[prism(0.035, 0.05, (AX + s * 0.3, AY, 15.5), 'x', 8) for s in (1, -1)]))
    put(stand, 'wrist', 'arm_wrist', 'joint', prism(0.19, 0.64, (AX, AY, 15.93), 'x', 14, b=0.03))
    put(stand, 'wrist', 'arm_wrist', 'steel', kit.join(*[prism(0.055, 0.4, (AX + s * M.JAW_X, AY, M.JAW_Z), 'y', 6) for s in (1, -1)]))
    # jaws: forged, hooked inward at the tip, closed on the billet
    for node, s in (('jaw_l', 1), ('jaw_r', -1)):
        rows = ((15.95, 0.215, 0.085, 0.16), (16.1, 0.25, 0.1, 0.17), (16.3, 0.272, 0.09, 0.165), (16.5, 0.262, 0.085, 0.16),
                (16.68, 0.255, 0.08, 0.15), (16.78, 0.22, 0.072, 0.13), (16.85, 0.165, 0.05, 0.1))
        jaw = kit.loft([{'y': z, 'cx': s * cx, 'rx': rx, 'rz': rz, 'n': 3.2} for z, cx, rx, rz in rows], segments=10)
        for v in jaw.verts:                                           # loft frame (x, y along, z) to the arm's (x, y, z)
            v.co.x, v.co.y, v.co.z = AX + v.co.x, AY + v.co.z, v.co.y
        bmesh.ops.reverse_faces(jaw, faces=jaw.faces)
        put(stand, 'jaws', node, 'steel', jaw, smooth=30)
    # billet: rough hot bar along y
    rng = random.Random(16)
    secs = []
    for i in range(6):
        j = 1.0 + (rng.random() - 0.5) * 0.06
        secs.append({'y': -0.7 + 1.4 * i / 5, 'rx': 0.17 * j, 'rz': 0.17 * (1.0 + (rng.random() - 0.5) * 0.06), 'n': 5.0})
    bil = kit.loft(secs, segments=8)
    put(stand, 'billet', 'billet', 'lit_forge', kit.move(bil, *M.BILLET_AT), smooth=50)


def rams(stand):
    def barrel(r, length, segments=12):
        return [(0, 0.0), (r, 0.0), (r, length - 0.1), (r * 1.2, length - 0.09), (r * 1.2, length), (0, length)]

    def rod(r, length):
        return [(0, 0.0), (r, 0.0), (r, length), (0, length)]

    def eye(at, r, w):
        return prism(r, w, at, 'x', 6)

    foot, top, lb, lr, rad, half = M.RAM_LIFT
    pcs, rods = [], []
    for s in (1, -1):
        pcs.append(lathe_on(barrel(rad, lb), 'y', (foot[0] + s * half, foot[1], foot[2]), segments=8))
        pcs.append(eye((foot[0] + s * half, foot[1], foot[2]), 0.08, 0.1))
        rods.append(lathe_on(rod(rad * 0.55, lr), 'y', (top[0] + s * half, top[1], top[2]), segments=10))
        rods.append(eye((top[0] + s * half, top[1], top[2]), 0.07, 0.08))
    put(stand, 'rams', 'ram_lift_barrel', 'dark', kit.join(*pcs))
    put(stand, 'rams', 'ram_lift_rod', 'chrome', kit.join(*rods))
    foot, top, lb, lr, rad, _ = M.RAM_ELBOW
    put(stand, 'rams', 'ram_elbow_barrel', 'dark', kit.join(lathe_on(barrel(rad, lb), 'y', foot, segments=8), eye(foot, 0.075, 0.1)))
    put(stand, 'rams', 'ram_elbow_rod', 'chrome', kit.join(lathe_on(rod(0.055, lr), 'y', top, segments=8), eye(top, 0.065, 0.08)))


# ---------------------------------------------------------------------------------------------
# The claw rest, the winch, the fixture.

def rest(stand):
    y = []
    y.append(kit.box(0.92, 0.25, 0.5, at=(3.0, 5.09, 11.4), bevel=0.02))
    for s in (1, -1):
        y.append(kit.box(0.1, 0.1, 2.1, at=(3.0 + s * 0.2, 5.23, 12.2), bevel=0.0))
    y.append(kit.box(0.6, 0.3, 0.06, at=(3.0, 5.36, 13.24), bevel=0.01))
    put(stand, 'rest', 'body', 'yellow', kit.join(*y))
    u = []
    for z in (11.93, 12.87):
        outline = [(-0.3, 5.18), (0.3, 5.18), (0.3, 5.56), (0.22, 5.56), (0.2, 5.36), (0.17, 5.33), (-0.17, 5.33), (-0.2, 5.36), (-0.22, 5.56), (-0.3, 5.56)]
        u.append(kit.extrude(outline, 0.1, bevel=0.0, plane='xy', at=(3.0, 0, z)))
    put(stand, 'rest', 'body', 'joint', kit.join(*u))


def winch(stand):
    ax, ay, az = M.WINCH['axis']
    bed = [kit.box(3.2, 0.12, 1.6, at=(-2.8, 5.05, -5.3), bevel=0.02)]
    for x in (-3.85, -1.75):                                          # bearing standards
        bed.append(kit.extrude([(-5.85, 5.08), (-4.75, 5.08), (-4.95, 5.85), (-5.1, 6.2), (-5.5, 6.2), (-5.65, 5.85)], 0.14, bevel=0.0, plane='zy', at=(x, 0, 0)))
    put(stand, 'winch', 'body', 'yellow', kit.join(*bed))
    steel = []
    wire = [(0.0, -0.78), (0.72, -0.78)]
    for i in range(3):
        y0 = -0.78 + 1.56 * i / 3
        wire += [(0.75, y0 + 0.26)]
        if i < 2:
            wire += [(0.72, y0 + 0.52)]
    wire += [(0.72, 0.78), (0.0, 0.78)]
    steel.append(lathe_on(wire, 'x', (-2.8, ay, az), segments=14))
    put(stand, 'winch', 'body', 'steel', kit.join(*steel))
    dk = []
    for x in (-3.62, -1.98):
        dk.append(prism(0.85, 0.07, (x, ay, az), 'x', 16))
    dk.append(prism(0.1, 2.3, (-2.8, ay, az), 'x', 8))
    dk.append(lathe_on([(0, -0.18), (0.22, -0.18), (0.14, 0.0), (0.22, 0.18), (0, 0.18)], 'x', (-4.15, ay, az), segments=10))
    dk.append(kit.box(0.4, 0.7, 0.9, at=(-1.45, 5.65, -5.3), bevel=0.0))
    put(stand, 'winch', 'body', 'dark', kit.join(*dk))
    put(stand, 'winch', 'body', 'red', lathe_on([(0.86, -0.05), (0.89, -0.05), (0.89, 0.05), (0.86, 0.05)], 'x', (-3.62, ay, az), segments=16, closed=True))
    put(stand, 'winch', 'body', 'red', kit.join(lathe_on([(0.2, -0.015), (0.23, -0.015), (0.23, 0.015), (0.2, 0.015)], 'z', (-3.62, 6.95, -4.55), segments=8, closed=True), rod((-3.62, 6.95, -4.55), (-3.62, 6.6, -5.1), 0.02, 6)))
    put(stand, 'winch', 'body', 'plate', kit.join(prism(0.16, 0.36, (-1.45, 6.18, -5.1), 'x', 14), kit.box(0.2, 0.18, 0.18, at=(-1.45, 6.18, -5.45), bevel=0.0)))
    hoses = kit.join(kit.tube([(-1.38, 6.18, -5.54), (-1.3, 6.0, -5.75), (-1.32, 5.1, -5.95)], 0.025, segments=6, steps=2), kit.tube([(-1.52, 6.18, -5.54), (-1.55, 5.95, -5.8), (-1.6, 5.1, -6.0)], 0.025, segments=6, steps=2))
    put(stand, 'winch', 'body', 'rubber', hoses)
    line = kit.tube([(-2.8, 5.27, -5.3), (-2.8, 5.2, -7.0), (-2.8, 5.28, -9.6), (-2.8, 5.05, -9.95), (-2.8, 4.75, -10.15)], 0.03, segments=5, steps=2)
    put(stand, 'winch', 'body', 'steel', line)
    hk = kit.lathe([(0.09, -0.025), (0.14, -0.025), (0.14, 0.025), (0.09, 0.025)], 8, closed=True)
    kit.turn(hk, 'z', 90)
    put(stand, 'winch', 'body', 'dark', kit.join(prism(0.06, 0.16, (-2.8, 4.66, -10.15), 'y', 6), kit.move(hk, -2.8, 4.45, -10.15)))


def fixture(stand):
    fx, _, fz = M.FIXTURE
    put(stand, 'fixture', 'fixture', 'dark', lathe_on([(0, -0.01), (0.7, -0.01), (0.7, 0.1), (0.3, 0.2), (0, 0.2)], 'y', (fx, 0, fz), segments=12))
    put(stand, 'fixture', 'fixture', 'legpaint', lathe_on([(0, 0.15), (0.26, 0.15), (0.17, 4.6), (0, 4.6)], 'y', (fx, 0, fz), segments=12))
    put(stand, 'fixture', 'fixture', 'yellow', kit.join(lathe_on([(0, 0.5), (0.262, 0.5), (0.253, 1.0), (0, 1.0)], 'y', (fx, 0, fz), segments=12),
                                                         lathe_on([(0, 4.03), (0.186, 4.03), (0.18, 4.33), (0, 4.33)], 'y', (fx, 0, fz), segments=12)))
    head = [(0, 4.55), (0.3, 4.55), (0.56, 4.8), (0.56, 4.93), (0, 4.93)]
    put(stand, 'fixture', 'fixture', 'dark', lathe_on(head, 'y', (fx, 0, fz), segments=16))
    cam = []
    for k in range(3):
        a = TAU * k / 3
        cam.append(kit.box(0.16, 0.12, 0.34, at=(fx + 0.22 * math.sin(a), 4.97, fz + 0.22 * math.cos(a)), bevel=0.0))
        kit.turn(cam[-1], 'y', math.degrees(a), about=(fx + 0.22 * math.sin(a), 4.97, fz + 0.22 * math.cos(a)))
    cam.append(prism(0.15, 0.64, (fx, 5.23, fz), 'y', 14))
    put(stand, 'fixture', 'fixture', 'steel', kit.join(*cam))
    put(stand, 'fixture', 'fixture', 'lamp_amber', kit.join(*[prism(0.03, 0.04, (fx + 0.555 * math.sin(TAU * (k + 0.5) / 4), 4.87, fz + 0.555 * math.cos(TAU * (k + 0.5) / 4)), 'x' if k % 2 else 'z', 5) for k in range(4)]))
    put(stand, 'fixture', 'fixture', 'legpaint', rod((fx - 0.62, 0.1, fz), (fx - 0.15, 1.6, fz), 0.05, 6))
    put(stand, 'fixture', 'fixture', 'dark', kit.box(0.3, 0.42, 0.22, at=(fx + 0.0, 0.41, fz + 0.4), bevel=0.0))


def build(stand):
    COUNT.clear()
    tank(stand)
    furnace(stand)
    arm(stand)
    rams(stand)
    rest(stand)
    winch(stand)
    fixture(stand)
    print('TRIS-works', dict(sorted(COUNT.items())), 'total', sum(COUNT.values()))
