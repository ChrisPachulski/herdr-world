# The under part of Duck Dodgers' ship: everything under the belly and on the deck.
#   turret        the hatch's coaming on the keel, the shallow tray inside it, the mount plate,
#                 the teal socket and two cable loops (fixed)
#   turret_cover  the hatch's cover, modelled shut and flush in the coaming: one straight seam fore
#                 and aft, four small corner latches, in 'belly' like the coaming round it
#   turret_stalk  modelled deployed: slim stalk, bell, saucer with a pale rim, dark joint (frame 09)
#   turret_head   the white ball, its equator seam, the cyan face lens and the two stepped guns
#   gear_n/l/r    three stout oleo legs from faired, bolted sockets to broad round feet (invention)
#   pad           the transporter pad on the deck by the starboard bow (invention)
# Frame: the contract's (metres, +z nose, +y up, +x port, deck y 0); every piece is built in place.
# For the page:
#   - the muzzles end at HEAD + (+-0.36, -0.026, +1.024) exactly: the flash starts there
#   - the pad's tread face is flat and clear inside r 0.8 about DECK_PAD['at'], top y 0.045
#     (the rim ring's top is y 0.05): the lime halo and the beam's column lie on it
#   - the ball's lowest point is y 0.628; the feet are sunk 4 mm under the deck at M.leg(i)['foot']
#   - no livery faces are left free by this part
import math
from mathutils import Vector
import bmesh
import kit
import shipkit
import measures as M

SEG = 16                                                    # round things (cut from 24 to fit the share)
ROD = 12                                                    # slim rods and pins
WX, WY, WZ = M.WELL
T_WELL = M.t_at(WZ)
AX, RAD = M.axis_at(T_WELL), M.radius_at(T_WELL)           # the body's section over the well


def skin_y(x, z):
    """The belly's height at x, z."""
    t = M.t_at(z)
    r = M.radius_at(t)
    return M.axis_at(t) - math.sqrt(max(0.0, r * r - x * x))


def bend(bm):
    """A shape built flat as (x across, d out from the skin, z) laid on the belly's curve at the well."""
    for v in bm.verts:
        x, d, z = v.co
        a, r = x / RAD, RAD + d
        v.co = Vector((r * math.sin(a), AX - r * math.cos(a), z))
    bmesh.ops.reverse_faces(bm, faces=bm.faces)                # the map mirrors handedness
    return bm


def on_belly(x, d, z):
    """A point d out from the belly at x across and z along, in the frame bend() lays shapes in."""
    a, r = x / RAD, RAD + d
    return (r * math.sin(a), AX - r * math.cos(a), z)


def slab(x0, x1, z0, z1, d0, d1, nx=1, bevel=0.0):
    """A closed block in the flat frame, nx strips across x so it bends smoothly."""
    bm = bmesh.new()
    xs = [x0 + (x1 - x0) * i / nx for i in range(nx + 1)]
    g = {(i, j, k): bm.verts.new((xs[i], (d0, d1)[k], (z0, z1)[j])) for i in range(nx + 1) for j in range(2) for k in range(2)}
    for i in range(nx):
        bm.faces.new((g[i, 0, 1], g[i, 1, 1], g[i + 1, 1, 1], g[i + 1, 0, 1]))
        bm.faces.new((g[i, 0, 0], g[i + 1, 0, 0], g[i + 1, 1, 0], g[i, 1, 0]))
        bm.faces.new((g[i, 0, 0], g[i, 0, 1], g[i + 1, 0, 1], g[i + 1, 0, 0]))
        bm.faces.new((g[i, 1, 0], g[i + 1, 1, 0], g[i + 1, 1, 1], g[i, 1, 1]))
    bm.faces.new((g[0, 0, 0], g[0, 1, 0], g[0, 1, 1], g[0, 0, 1]))
    bm.faces.new((g[nx, 0, 0], g[nx, 0, 1], g[nx, 1, 1], g[nx, 1, 0]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        kit.bevel(bm, bevel)
    return bm


def bolt(r, h, at, axis=(0, 1, 0)):
    """A hex bolt head standing h out along axis from at (sunk a little)."""
    bm = kit.lathe([(0, -h * 0.5), (r, -h * 0.5), (r, h), (0, h)], 6)
    shipkit.along(bm, Vector(axis))
    return kit.move(bm, *at)


def turned(profile, at, axis, segments=SEG, closed=False):
    """A lathe profile (radius, s) turned about axis (s along it) from at."""
    bm = kit.lathe(profile, segments, closed=closed)
    shipkit.along(bm, Vector(axis))
    return kit.move(bm, *at)


def rod(p0, p1, r, segments=ROD):
    """A plain round rod between two points (4 * segments triangles)."""
    a, b = Vector(p0), Vector(p1)
    return turned([(0, 0), (r, 0), (r, (b - a).length), (0, (b - a).length)], a, b - a, segments)


###############
# The turret's hatch, well and mount (fixed)
###############

def turret(stand):
    o, i_ = M.WELL_SIZE / 2, M.WELL_SIZE / 2 - 0.06         # the coaming's outer and inner half side
    lo, hi = -0.03, 0.014                                   # sunk into the skin, 1.4 cm proud: flush to the eye
    ring = [slab(-o, o, WZ + i_, WZ + o, lo, hi, 4), slab(-o, o, WZ - o, WZ - i_, lo, hi, 4),
            slab(i_, o, WZ - i_, WZ + i_, lo, hi, 1, 0.005), slab(-o, -i_, WZ - i_, WZ + i_, lo, hi, 1, 0.005)]
    stand.add('turret', 'belly', bend(kit.join(*ring)))
    s = 0.006                                               # the hairline seam round it
    seam = [slab(-o - s, o + s, WZ + o, WZ + o + s, -0.01, 0.004, 4), slab(-o - s, o + s, WZ - o - s, WZ - o, -0.01, 0.004, 4),
            slab(o, o + s, WZ - o, WZ + o, -0.01, 0.004, 1), slab(-o - s, -o, WZ - o, WZ + o, -0.01, 0.004, 1)]
    stand.add('turret', 'seam', bend(kit.join(*seam)))
    bolts = []
    for x in (-o + 0.03, o - 0.03):
        for z in (WZ - o + 0.03, WZ + o - 0.03):
            a = x / RAD
            n = Vector((math.sin(a), -math.cos(a), 0))
            bolts.append(bolt(0.013, 0.006, Vector((0, AX, 0)) + n * (RAD + hi) + Vector((0, 0, z)), n))
    stand.add('turret', 'joint', kit.join(*bolts))
    stand.add('turret', 'well', bend(slab(-i_ - 0.004, i_ + 0.004, WZ - i_ - 0.004, WZ + i_ + 0.004, lo, 0.004, 4)))
    stand.add('turret', 'joint', bend(slab(-0.17, 0.17, WZ - 0.17, WZ + 0.17, 0.0, 0.009, 2, 0.004)))
    # the socket and the cables lie low in the tray, under the shut cover's skin (its foot is d 0)
    stand.add('turret', 'turret', turned([(0, -0.02), (0.105, -0.02), (0.105, 0.004), (0.09, 0.008), (0, 0.008)], (0, WY, WZ), (0, -1, 0)))
    cab = 0.002                                             # the cables' middle, d out from the skin: 5 mm thick, tops at d 0.007
    loops = [[(0.1, WZ + 0.05), (0.22, WZ + 0.12), (0.30, WZ - 0.02), (0.19, WZ - 0.24), (0.06, WZ - 0.25)],
             [(-0.1, WZ - 0.05), (-0.25, WZ - 0.1), (-0.29, WZ + 0.1), (-0.15, WZ + 0.27), (-0.03, WZ + 0.19)]]
    for paint, pts in zip(('joint', 'turret'), loops):
        stand.add('turret', paint, kit.tube([on_belly(x, cab, z) for x, z in pts], 0.005, 6, 2))


def cover(stand):
    c = M.WELL_SIZE / 2 - 0.066                             # 6 mm inside the coaming: the gap is the seam
    stand.add('turret_cover', 'belly', bend(slab(-c, c, WZ - c, WZ + c, 0.0, 0.012, 6, 0.003)))
    stand.add('turret_cover', 'seam', bend(slab(-0.003, 0.003, WZ - c + 0.012, WZ + c - 0.012, 0.008, 0.0135, 1)))  # one straight seam fore and aft
    k = c - 0.05                                            # the four latches sit in the corners
    latches = [bend(slab(x - 0.016, x + 0.016, z - 0.024, z + 0.024, 0.008, 0.017, 1))
               for x in (-k, k) for z in (WZ - k, WZ + k)]
    stand.add('turret_cover', 'joint', kit.join(*latches))


###############
# The turret: stalk, bell, saucer (deployed), the ball and its guns (frames 09, 10)
###############

def stalk(stand):
    hx, hy, hz = M.HEAD
    top = hy + M.BALL_R                                     # the ball's crown, 1.342
    bell = [(0, top + 0.07), (0.25, top + 0.07), (0.27, top + 0.085), (0.255, top + 0.105), (0.2, top + 0.12),
            (0.12, top + 0.17), (0.068, top + 0.26), (0.056, WY - 0.03),
            (0.085, WY - 0.015), (0.085, WY + 0.02), (0, WY + 0.02)]
    stand.add('turret_stalk', 'turret', turned(bell, (hx, 0, hz), (0, 1, 0)))
    saucer = [(0, top + 0.02), (0.33, top + 0.02), (0.33, top + 0.05), (0.30, top + 0.072), (0, top + 0.072)]
    stand.add('turret_stalk', 'turret', turned(saucer, (hx, 0, hz), (0, 1, 0), 24))
    rim = [(0.31, top + 0.024), (0.36, top + 0.03), (0.36, top + 0.052), (0.31, top + 0.06)]
    stand.add('turret_stalk', 'pod', turned(rim, (hx, 0, hz), (0, 1, 0), 24, closed=True))
    joint = [(0, top - 0.04), (0.19, top - 0.04), (0.17, top + 0.025), (0, top + 0.025)]
    stand.add('turret_stalk', 'joint', turned(joint, (hx, 0, hz), (0, 1, 0)))


def head(stand):
    hx, hy, hz = M.HEAD
    R = M.BALL_R
    stand.add('turret_head', 'white', kit.ball(R, at=M.HEAD, segments=32, rings=10))
    stand.add('turret_head', 'joint', turned([(R - 0.004, -0.008), (R + 0.004, 0.0), (R - 0.004, 0.008)], M.HEAD, (0, 1, 0), 24, closed=True))
    zc = math.sqrt(R * R - 0.13 * 0.13)
    stand.add('turret_head', 'turret', turned([(0.09, zc - 0.02), (0.13, zc - 0.02), (0.125, zc + 0.03), (0.09, zc + 0.03)], M.HEAD, (0, 0, 1), closed=True))
    stand.add('turret_head', 'lit_cyan', turned([(0, zc - 0.01), (0.093, zc - 0.01), (0.07, zc + 0.032), (0, zc + 0.038)], M.HEAD, (0, 0, 1)))
    for side in (1, -1):
        g = (hx + side * M.BARREL['x'], hy + M.BARREL['y'], hz)
        f, e = M.BARREL['from'], M.BARREL['to']
        pod = [(0, f), (0.1, f + 0.04), (0.148, f + 0.16), (0.13, f + 0.34), (0.068, f + 0.6), (0, f + 0.63)]
        stand.add('turret_head', 'turret', turned(pod, g, (0, 0, 1)))
        stand.add('turret_head', 'joint', turned([(0, 0.25), (0.078, 0.25), (0.078, 0.335), (0, 0.335)], g, (0, 0, 1)))
        stand.add('turret_head', 'barrel', turned([(0, 0.33), (0.04, 0.33), (0.04, 0.63), (0, 0.63)], g, (0, 0, 1), 16))
        stand.add('turret_head', 'white', turned([(0, 0.61), (0.06, 0.61), (0.086, 0.7), (0.08, 0.9), (0, 0.975)], g, (0, 0, 1)))
        stand.add('turret_head', 'turret', turned([(0, 0.965), (0.074, 0.965), (0.066, e), (0.032, e), (0, e - 0.03)], g, (0, 0, 1)))


###############
# The legs (invention): faired socket, oleo, drag brace, ankle ball, broad bolted foot
###############

def leg(stand, i):
    node = ('gear_n', 'gear_l', 'gear_r')[i]
    p = M.leg(i)
    T, H, A, F = (Vector(p[k]) for k in ('top', 'hinge', 'ankle', 'foot'))
    sx = 1 if T.x >= 0 else -1
    # the socket: a faired blister sunk into the belly, a flange lip and four bolts
    yk = max(skin_y(T.x + s * 0.3, T.z + w * 0.3) for s in (-1, 1) for w in (-1, 1)) + 0.04
    sock = [(0, H.y - 0.07), (0.22, H.y - 0.07), (0.27, H.y + 0.06), (0.33, T.y - 0.06), (0, yk)]
    stand.add(node, 'gear', turned(sock, (T.x, 0, T.z), (0, 1, 0)))
    bolts = [bolt(0.014, 0.012, (T.x + 0.3 * math.cos(a), skin_y(T.x + 0.3 * math.cos(a), T.z + 0.3 * math.sin(a)) - 0.004, T.z + 0.3 * math.sin(a)), (0, -1, 0))
             for a in (0.785, 2.356, 3.927, 5.498)]
    stand.add(node, 'gear_dark', kit.join(*bolts))
    # the oleo along hinge to ankle: s measured down the strut from the hinge
    d = (A - H).normalized()
    L = (A - H).length
    up = -d
    sl = [(0, 0.0), (0.205, 0.0), (0.175, 0.1), (0.175, 0.66), (0, 0.66)]
    stand.add(node, 'gear', turned([(r, -s) for r, s in sl][::-1], H, up))
    stand.add(node, 'sleeve', turned([(r, -s) for r, s in [(0, 0.63), (0.19, 0.63), (0.19, 0.71), (0, 0.71)]][::-1], H, up))
    stand.add(node, 'chrome', turned([(r, -s) for r, s in [(0, 0.6), (0.112, 0.6), (0.112, L - 0.06), (0, L - 0.06)]][::-1], H, up))
    # torque links on the side facing along z
    fz = Vector((0, 0, 1 if i == 0 else -1))
    q = (fz - d * fz.dot(d)).normalized()
    a0, a1 = H + d * 0.6 + q * 0.17, H + d * (L - 0.12) + q * 0.12
    knee = (a0 + a1) / 2 + q * 0.2
    side = d.cross(q).normalized()
    links = kit.join(shipkit.beam(a0 - q * 0.08, knee, 0.036, bevel=0, square=True), shipkit.beam(knee, a1 - q * 0.06, 0.036, bevel=0, square=True),
                     rod(knee - side * 0.05, knee + side * 0.05, 0.022, 8))
    stand.add(node, 'gear_dark', links)
    # the drag brace: from a clevis on the belly to the sleeve's lower collar, on the other side
    b1 = H + d * 0.55 - q * 0.2
    bx = T.x * 0.55
    bz = T.z - 0.85 * fz.z
    b0 = Vector((bx, skin_y(bx, bz) - 0.03, bz))
    u = (b1 - b0).normalized()
    stand.add(node, 'gear', rod(b0 + u * 0.1, b1 - u * 0.1, 0.07, 16))
    ends = []
    for e, out, seat in ((b0, u, Vector((0, 1, 0))), (b1, -u, q)):     # out: along the brace; seat: into what it hangs from
        for w in (1, -1):                                   # the fork's two cheeks either side of the lug
            ends.append(shipkit.beam(e + side * w * 0.056 - out * 0.05, e + side * w * 0.056 + out * 0.14, 0.022, bevel=0, square=True))
        ends.append(shipkit.beam(e - out * 0.04, e + seat * 0.14, 0.03, bevel=0, square=True))   # the lug, sunk into the belly or the sleeve
        ends.append(rod(e - side * 0.09, e + side * 0.09, 0.026, 8))
    stand.add(node, 'gear_dark', kit.join(*ends))
    # the ankle ball and the foot
    stand.add(node, 'gear_dark', kit.ball(0.13, at=tuple(A), segments=SEG, rings=5))
    R = M.FOOT_R
    sole = [(0, -0.004), (R, -0.004), (R, 0.03), (0, 0.03)]              # the dark rubber sole
    top = [(0, 0.024), (R - 0.008, 0.024), (R - 0.008, 0.042), (R - 0.045, 0.06), (0.15, 0.19), (0, 0.2)]
    stand.add(node, 'gear_dark', turned(sole, (F.x, 0, F.z), (0, 1, 0), 24))
    stand.add(node, 'gear', turned(top, (F.x, 0, F.z), (0, 1, 0), 24))   # the foot's top in the leg's paint: one leg at a glance


###############
# The transporter pad (invention)
###############

def pad(stand):
    at = M.DECK_PAD['at']
    rim = [(0.80, -0.004), (0.99, -0.004), (0.95, 0.05), (0.80, 0.05)]
    stand.add('pad', 'pad', turned(rim, at, (0, 1, 0), 24, closed=True))
    face = [(0, -0.004), (0.805, -0.004), (0.805, 0.045), (0.705, 0.045), (0.695, 0.039), (0.685, 0.045), (0.455, 0.045), (0.445, 0.039),
            (0.435, 0.045), (0, 0.045)]
    stand.add('pad', 'pad_face', turned(face, at, (0, 1, 0), 24))
    heads = [bolt(0.014, 0.008, (at[0] + 0.88 * math.cos(a), 0.05, at[2] + 0.88 * math.sin(a)))
             for a in [math.tau * k / 6 + 0.39 for k in range(6)]]
    anchors = [kit.box(0.08, 0.035, 0.06, at=(at[0] + 0.95 * math.cos(a), 0.018, at[2] + 0.95 * math.sin(a)), bevel=0.0)
               for a in (0.0, math.pi / 2, math.pi, 1.5 * math.pi)]
    stand.add('pad', 'gear_dark', kit.join(*heads))
    stand.add('pad', 'pad', kit.join(*anchors))


def build(stand):
    turret(stand)
    cover(stand)
    stalk(stand)
    head(stand)
    for i in range(3):
        leg(stand, i)
    pad(stand)
