# Naboo Royal Starship: the two engine pods on the wing ends (node 'body' only).
#
# Builds, for the port pod and its mirror in x: the straight-sided satin nose cone (tip z -0.60)
# seated 1.6 cm down in a chrome rim; the bulb and the long narrowing fairing as one smooth
# 40-sided lathe on today's profile (M.POD_PROFILE), a sleeve stepping 1 cm proud from M.POD_SEAM
# aft into the collar; a hairline cap joint behind the bulb (z -4.2) and another at the sleeve's
# step; four lengthwise hairlines over the fairing; eight slots cut into the outboard flank near
# the stern (a dark recess in a window of the skin, crossed by chrome bars); a chrome fillet where the wing's swan neck enters the pod's
# inboard flank; the stern collar as a machined ring with a bolted flange and a rolled lip; a dark
# throat going in from the lip to a back wall forward of the page's burning disc; a stepped boss
# and the two-stage 16-sided spike to M.SPIKE_TIP.
#
# Frame (world/ships/contract.md): metres, +z the nose, +y up, deck y = 0, +x port. Each pod is a
# body of revolution about x = +-M.POD_X, y = M.POD_Y, along z.
#
# For the page:
# - no livery faces: the ship has none (mirror chrome).
# - the burning disc: on each pod's axis, z M.GLOW['z'] (-8.652), radius 0.252, facing aft, sits
#   in the throat: the throat's back wall is at z -8.60, its wall r 0.262 forward of z -8.636
#   and r 0.275 aft of it, the heat-stained lip ('edge') r 0.271 at z -8.716.
# - the igniter ring at z -8.68 (r 0.106 to 0.141, x1.78 burning) stands clear: only the spike's
#   root (r <= 0.11) is aft of z -8.64 within r 0.27 of the axis.
# - the gear bay: the pod's underside round M.LEGS['gear_port'/'gear_star'] hip is left plain.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

SEG = 40                                                    # sides round the cone, rim, bulb and hairlines
SEG_AFT = 32                                                # sides round the collar, throat and flange (r 0.33)
HAIR_W = 0.0035                                             # half a hairline's width
HAIR_H = 0.0025                                             # how far a hairline stands proud
CONE_STEP = 0.016                                           # the rim stands this far proud of the cone


def axis_frame(bm):
    """A lathe built round +y (y = ship z) laid along z on the port pod's axis."""
    kit.turn(bm, 'x', 90)
    return kit.move(bm, M.POD_X, M.POD_Y, 0.0)


def stations(a, b, step):
    n = max(1, int(round(abs(b - a) / step)))
    return [a + (b - a) * i / n for i in range(n + 1)]


CONE_BASE = -1.512                                          # the rim's front edge, where the cone leaves it
CONE_TIP = -0.60                                            # the cone's point: its length about the rim's radius


def cone_r(z):
    """The nose cone: a straight-sided turned cone (0.9 linear, 0.1 of a gentle ogive), its base
    CONE_STEP in under the rim's front edge."""
    r0 = M.pod_r(CONE_BASE) - CONE_STEP
    t = min(1.0, max(0.0, (z - CONE_BASE) / (CONE_TIP - CONE_BASE)))
    return r0 * (0.9 * (1 - t) + 0.1 * math.cos(t * math.pi / 2))


def cone():
    """The satin nose cone, its base hidden in the rim, its point slightly blunted."""
    zs = [-1.06]
    r0 = cone_r(CONE_BASE)
    prof = [(0.0, -1.62), (r0 - 0.002, -1.62), (r0, CONE_BASE)] + [(cone_r(z), z) for z in zs]
    prof += [(0.012, CONE_TIP - 0.006), (0.0, CONE_TIP)]
    return axis_frame(kit.lathe(prof, SEG_AFT))


def rim():
    """The machined ring the cone sits in, its rolled front edge standing CONE_STEP proud."""
    r = M.pod_r(M.POD_CONE)
    prof = [(r - 0.03, -1.60), (r + 0.004, -1.60), (r - 0.004, -1.512)]
    return axis_frame(kit.lathe(prof, SEG, closed=True))


SLEEVE = (-8.24, M.POD_SEAM)                                # the stepped sleeve ahead of the collar (frame 11)
SLEEVE_T = 0.010                                            # how far the sleeve stands proud of the fairing
GRILLE_Z = (-7.30, -6.82)                                   # the slot window's aft and forward ends
GRILLE_J = (11, 15)                                         # its lathe vertex lines: elevations 9 to 45 degrees outboard
GRILLE_D = 0.034                                            # how deep the slots go


def bulb_zs():
    return [-1.585, -2.0, -2.6, -3.18, -3.7, -4.2, -4.6, -5.05, -5.5, -6.1, GRILLE_Z[1], GRILLE_Z[0]]


def bulb():
    """Bulb and fairing: one smooth skin from inside the rim to the sleeve's step, then the sleeve
    standing SLEEVE_T proud to inside the stern collar; the slot window cut out of the flank."""
    zs = sorted(bulb_zs())
    s0, s1 = SLEEVE
    sleeve = [(M.pod_r(z) + SLEEVE_T, z) for z in stations(-8.40, s1 - 0.012, 0.5)]
    prof = [(0.0, -8.40)] + sleeve + [(M.pod_r(s1) + 0.003, s1 - 0.004), (M.pod_r(s1), s1)]
    prof += [(M.pod_r(z), z) for z in zs if z > s1 + 0.01] + [(0.0, zs[-1])]
    prof[-2] = (M.pod_r(M.POD_CONE) - 0.02, zs[-1])
    bm = axis_frame(kit.lathe(prof, SEG))
    cut = []
    for f in bm.faces:
        c = f.calc_center_median()
        el = math.degrees(math.atan2(c.y - M.POD_Y, c.x - M.POD_X))
        if GRILLE_Z[0] < c.z < GRILLE_Z[1] and 9.0 < el < 45.0:
            cut.append(f)
    bmesh.ops.delete(bm, geom=cut, context='FACES')
    return bm


def skin_point(j, z, inset=0.0):
    a = kit.TAU * j / SEG
    r = M.pod_r(z) - inset
    return Vector((M.POD_X + r * math.sin(a), M.POD_Y - r * math.cos(a), z))


def hair_ring(z):
    """A hairline joint all round at z: 7 mm wide, 2.5 mm proud, its foot sunk in the skin."""
    r = M.pod_r(z)
    prof = [(r - 0.004, z), (r + HAIR_H, z - HAIR_W), (r + HAIR_H, z + HAIR_W)]
    return axis_frame(kit.lathe(prof, SEG, closed=True))


def lathe_angle(world_dir):
    """The lathe vertex angle nearest a direction (dx, dy) about the pod's axis."""
    best, best_d = 0.0, 9.0
    for j in range(SEG):
        a = kit.TAU * j / SEG
        p = kit.ring_point(1.0, a, 0.0)
        d = (p[0] - world_dir[0]) ** 2 + (-p[2] - world_dir[1]) ** 2
        if d < best_d:
            best, best_d = a, d
    p = kit.ring_point(1.0, best, 0.0)
    return (p[0], -p[2])


def lengthwise(direction, z0, z1, step=0.75):
    """A hairline along the fairing on a vertex line of the skin, from z0 aft to z1."""
    dx, dy = lathe_angle(direction)
    tx, ty = -dy, dx
    bm = bmesh.new()
    rows = []
    for z in stations(z0, z1, step):
        r = M.pod_r(z)
        c = (M.POD_X + dx * r, M.POD_Y + dy * r)
        rows.append([bm.verts.new((c[0] - dx * 0.004, c[1] - dy * 0.004, z)),
                     bm.verts.new((c[0] + dx * HAIR_H + tx * HAIR_W, c[1] + dy * HAIR_H + ty * HAIR_W, z)),
                     bm.verts.new((c[0] + dx * HAIR_H - tx * HAIR_W, c[1] + dy * HAIR_H - ty * HAIR_W, z))])
    for a, b in zip(rows, rows[1:]):
        for i in range(3):
            bm.faces.new((a[i], a[(i + 1) % 3], b[(i + 1) % 3], b[i]))
    bm.faces.new(rows[0])
    bm.faces.new(rows[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def junction(face, z):
    """Where the wing's upper (face 1) or lower (-1) skin meets the pod's inboard flank at z."""
    r = M.pod_r(z)
    y = M.POD_Y
    for _ in range(30):
        dy = min(abs(y - M.POD_Y), r * 0.95)
        x = M.POD_X - math.sqrt(r * r - dy * dy)
        if x > M.width(z) - 0.02:
            return None
        y = M.over(x, z) if face > 0 else M.under(x, z)
    return Vector((x, y, z))


def fillet():
    """The low chrome fillet where the swan neck enters the pod: a wedge filling the corner."""
    zs = stations(-3.0, -6.9, 0.39)
    pieces = []
    for face in (1, -1):
        rows = [(z, junction(face, z)) for z in zs]
        rows = [(z, j) for z, j in rows if j is not None]
        if len(rows) < 3:
            continue
        bm = bmesh.new()
        verts = []
        n = len(rows)
        for i, (z, j) in enumerate(rows):
            taper = math.sin(math.pi * (i + 0.5) / n) ** 0.6
            k = 0.055 * taper + 0.006
            axis = Vector((M.POD_X, M.POD_Y, z))
            out = (j - axis)
            out.z = 0
            out.normalize()
            up = Vector((-out.y, out.x, 0)) if face > 0 else Vector((out.y, -out.x, 0))
            if up.y * face < 0:
                up = -up
            r = M.pod_r(z)
            on_pod = axis + (out * math.cos(k / r) + up * math.sin(k / r)) * (r + 0.002)
            on_pod.z = z
            wx = j.x - k * 1.4
            wy = (M.over(wx, z) if face > 0 else M.under(wx, z)) + 0.002 * face
            on_wing = Vector((wx, wy, z))
            inside = j - out * 0.03 - Vector((0, 0.03 * face, 0))
            verts.append([bm.verts.new(on_pod), bm.verts.new(on_wing), bm.verts.new(inside)])
        for a, b in zip(verts, verts[1:]):
            for i in range(3):
                bm.faces.new((a[i], a[(i + 1) % 3], b[(i + 1) % 3], b[i]))
        bm.faces.new(verts[0])
        bm.faces.new(verts[-1][::-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        pieces.append(bm)
    return kit.join(*pieces) if pieces else None


def grille():
    """The slot grille cut into the outboard flank near the stern (frame 01): a dark recess sunk
    GRILLE_D into the window bulb() leaves open, crossed by chrome bars that leave eight narrow
    upright slots. Gives (cup, bars)."""
    j0, j1 = GRILLE_J
    za, zf = GRILLE_Z
    bm = bmesh.new()
    outer = [skin_point(j, za) for j in range(j0, j1 + 1)] + [skin_point(j, zf) for j in range(j1, j0 - 1, -1)]
    inner = [skin_point(j, za, GRILLE_D) for j in range(j0, j1 + 1)] + [skin_point(j, zf, GRILLE_D) for j in range(j1, j0 - 1, -1)]
    vo = [bm.verts.new(p) for p in outer]
    vi = [bm.verts.new(p) for p in inner]
    n = len(vo)
    for i in range(n):
        bm.faces.new((vo[i], vo[(i + 1) % n], vi[(i + 1) % n], vi[i]))
    k = j1 - j0 + 1
    for i in range(k - 1):
        bm.faces.new((vi[i], vi[i + 1], vi[n - 2 - i], vi[n - 1 - i]))
    jm = (j0 + j1) / 2
    eye = skin_point(jm, (za + zf) / 2, -0.08)              # a point outside the window: every face of the cup looks at it
    for f in bm.faces:
        f.normal_update()
        if f.normal.dot(eye - f.calc_center_median()) < 0:
            f.normal_flip()
    bars = []
    slots = 8
    pitch = (zf - za) / slots
    a0 = kit.TAU * j0 / SEG - 0.04
    sweep = kit.TAU * (j1 - j0) / SEG + 0.08
    for i in range(1, slots):
        z = za + pitch * i
        r = M.pod_r(z)
        prof = [(r - GRILLE_D - 0.004, z - 0.009), (r - 0.003, z - 0.009), (r - 0.003, z + 0.009), (r - GRILLE_D - 0.004, z + 0.009)]
        bar = kit.lathe(prof, 3, start=a0, sweep=sweep, closed=True)
        bars.append(axis_frame(bar))
    return bm, kit.join(*bars)


def collar():
    """The stern collar: a machined ring over the fairing's end, waisted behind the flange,
    flaring to a rolled lip 3 cm thick."""
    prof = [(0.287, -8.712), (0.312, -8.722), (0.331, -8.69), (0.313, -8.40), (0.356, -8.385),
            (0.356, -8.342), (0.33, -8.22), (0.24, -8.22)]
    return axis_frame(kit.lathe(prof, SEG_AFT, closed=True))


def throat():
    """A dark stepped throat inside the collar: three rings stepping in from the lip to a back
    wall at z -8.60, every radius aft of z -8.64 at 0.27 or more (the page's disc and igniter)."""
    prof = [(0.275, -8.694), (0.293, -8.694), (0.293, -8.56), (0.0, -8.56), (0.0, -8.60), (0.262, -8.60),
            (0.262, -8.628), (0.275, -8.636)]
    return axis_frame(kit.lathe(prof, SEG_AFT, closed=True))


def lip():
    """The heat-stained inner lip at the nozzle's mouth, rolled, 2 cm of wall."""
    prof = [(0.271, -8.708), (0.291, -8.716), (0.291, -8.686), (0.272, -8.692)]
    return axis_frame(kit.lathe(prof, SEG_AFT, closed=True))


def spike():
    """The stepped boss on the throat's back wall and the spike in two stages to its point."""
    tip = M.SPIKE_TIP
    prof = [(0.0, tip), (0.048, -9.20), (0.07, -9.16), (M.SPIKE_R, -8.645), (0.158, -8.636),
            (0.162, -8.57), (0.0, -8.57)]
    return axis_frame(kit.lathe(prof, 16))


def flange():
    """Flush hex fasteners round the aft face of the collar's flange (z -8.385, r 0.334)."""
    heads = []
    for i in range(8):
        a = kit.TAU * (i + 0.5) / 8
        h = kit.lathe([(0.0, -0.006), (0.0085, -0.006), (0.0085, 0.004), (0.0, 0.004)], 6)
        heads.append(kit.move(h, 0.334 * math.cos(a), -8.385 - 0.004, 0.334 * math.sin(a)))
    return axis_frame(kit.join(*heads))


def one_pod():
    """The port pod's pieces as (paint, bmesh)."""
    cup, bars = grille()
    out = [('satin', cone()), ('chrome', rim()), ('chrome', bulb()),
           ('seam', hair_ring(-4.2)), ('seam', hair_ring(M.POD_SEAM + 0.012)),
           ('seam', lengthwise((0.5, 0.866), -4.32, -7.22)), ('seam', lengthwise((-0.2, 0.98), -4.32, -7.22)),
           ('seam', lengthwise((0.95, -0.31), -4.32, -7.22)), ('seam', lengthwise((0.6, -0.8), -4.32, -7.22)),
           ('chrome', collar()), ('throat', throat()), ('edge', lip()), ('chrome', spike()),
           ('recess', cup), ('chrome', bars)]
    f = fillet()
    if f is not None:
        out.append(('chrome', f))
    fl = flange()
    if isinstance(fl, dict):
        out += [('fitting', b) for b in fl.values()]
    else:
        out.append(('fitting', fl))
    return out


def build(stand):
    for paint, bm in one_pod():
        twin = kit.mirror(kit.copy(bm), 'x')
        stand.add('body', paint, bm)
        stand.add('body', paint, twin)
