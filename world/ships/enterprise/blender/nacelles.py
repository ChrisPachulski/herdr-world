# The warp nacelles and their pylons of the USS Enterprise (Star Trek, 2009), both sides, all on node
# 'body'. Frame: ship metres, +z the bow, +y up, +x the ship's own left; a nacelle's axis is
# x = s * POD_X, y = POD_Y for s = +1 and -1, from POD_AFT to the collector's rim plane POD_FORE.
# Each nacelle is one smooth skin through M.NACELLE split at COWL_FROM: aft in hull paint with
# hairline seams, forward the dark cowling, a metal ring on the joint. Forward, a thick-lipped
# seat holds a lit emitter, sixteen lit ribs and a glass dome; aft, a cowl ring holds a recessed
# domed lit disc filling the well up to its lip and sixteen curved vanes standing on it. A dashed lit strip runs along each top edge and curves down
# the cowling, a short fin and a low dorsal ridge stand on top, a baffled slot with a lit band low inside
# it is cut into each flank (SLOT_U, SLOT_W) over a raised shoulder. Each pylon is a
# swept blade lofted through M.PYLON with fairings into the hull and the nacelle, a baffled slot
# up its outer face and a floodlamp at its head shining down it.
#
# For the page:
# - the registry 'NCC-1701' is modelled here (paint 'ink'), on the outer flank of each nacelle,
#   middle z = mean of M.POD_REGISTRY['z'], LETTER_U 1.10 rad off the crown, 0.28 high, read from abeam;
# - lit pieces, each its own piece: 'lamp_collector' (emitters and ribs about
#   (+-POD_X, POD_Y, POD_FORE)), 'lamp_aft' (domed discs about M.AFT_CAP['at'] at +-POD_X, 0.455
#   radius, crown at z POD_AFT - 0.072, seen from any aft angle), 'lamp_strip' (top-edge strips), 'lamp_white' (pylon-head lamps,
#   PYLON_LAMP below); the collector domes are 'glass', drawn see-through by the page.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
SEG = 32                                                # sides round a nacelle
RING = 1.3                                              # metres between its rings
LETTER_U = 1.10                                         # radians off the crown: the registry's middle line
INK_LIFT = 0.012                                        # the letters' lift off the true surface: the 1.3 m rings' chords stand 1 cm out of it at the waist
SLOT_U = math.pi / 2 + 0.06                              # radians off the crown: the flank slot's middle line, just under the widest line
SLOT_W = 0.24                                           # the flank slot's height, about a fifth of the nacelle's
DOME_RISE = 0.16                                        # the collector dome bulges this far ahead of POD_FORE
PYLON_LAMP = lambda s: (s * (M.POD_X + 0.05), 8.47, -5.05)  # the floodlamp's lens at a pylon's head


def stations(s):
    return [dict(st, cx=s * M.POD_X) for st in M.NACELLE]


def rail(loops):
    """A closed solid through loops of points (each the same count), capped at both ends."""
    bm = bmesh.new()
    rings = [[bm.verts.new(Vector(p)) for p in loop] for loop in loops]
    k = len(loops[0])
    for a, b in zip(rings, rings[1:]):
        for j in range(k):
            bm.faces.new((a[j], a[(j + 1) % k], b[(j + 1) % k], b[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def skin_loft(skin, us, zs):
    """The nacelle's skin between zs[0] and zs[-1] on the vertex lines us, zs, capped flat."""
    bm = bmesh.new()
    rings = [[bm.verts.new(skin(u, z, 0.0)) for u in us] for z in zs]
    n = len(us)
    for a, b in zip(rings, rings[1:]):
        for j in range(n):
            bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def band(skin, us, profile):
    """A ring round the skin: profile is a closed list of (z, off) swept round every u."""
    bm = bmesh.new()
    grid = [[bm.verts.new(skin(u, z, off)) for z, off in profile] for u in us]
    n, k = len(us), len(profile)
    for i in range(n):
        for j in range(k):
            bm.faces.new((grid[i][j], grid[(i + 1) % n][j], grid[(i + 1) % n][(j + 1) % k], grid[i][(j + 1) % k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def strip(skin, path, width, top, bottom):
    """A solid ribbon on the skin along path [(u, z)], width wide, between off bottom and top."""
    loops = []
    for i, (u, z) in enumerate(path):
        u0, z0 = path[max(i - 1, 0)]
        u1, z1 = path[min(i + 1, len(path) - 1)]
        r = (skin(u + 1e-3, z, 0.0) - skin(u, z, 0.0)).length / 1e-3
        a, b = r * (u1 - u0), z1 - z0
        length = math.hypot(a, b) or 1.0
        pu, pz = -b / length * width / 2 / r, a / length * width / 2
        left, right = (u + pu, z + pz), (u - pu, z - pz)
        loops.append([skin(*left, bottom), skin(*right, bottom), skin(*right, top), skin(*left, top)])
    return rail(loops)


def lathe_z(profile, segments, at, aft=False):
    """kit.lathe() of (radius, along) turned onto +z (or -z) and moved to at."""
    bm = kit.lathe(profile, segments, closed=profile[0][0] > 0)
    kit.turn(bm, 'x', -90 if aft else 90)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return kit.move(bm, *at)


def collector(stand, s):
    x, y, z = s * M.POD_X, M.POD_Y, M.POD_FORE
    seat = [(0.55, -0.09), (0.627, -0.09), (0.627, 0.04), (0.592, 0.072), (0.55, 0.045)]
    stand.add('body', 'cowl', lathe_z(seat, 32, (x, y, z)))
    emitter = [(0.0, -0.05), (0.31, -0.05), (0.29, 0.05), (0.0, 0.11)]
    stand.add('body', 'lamp_collector', lathe_z(emitter, 24, (x, y, z)))
    rs = (M.COLLECTOR_R ** 2 + DOME_RISE ** 2) / (2 * DOME_RISE)
    rise = lambda r: math.sqrt(max(rs * rs - r * r, 0.0)) - (rs - DOME_RISE)
    dome = [(0.0, -0.01), (M.COLLECTOR_R, -0.01)] + [(r, rise(r)) for r in (M.COLLECTOR_R, 0.36)] + [(0.0, DOME_RISE)]
    stand.add('body', 'glass', lathe_z(dome, 32, (x, y, z)))
    ribs = None
    for k in range(M.COLLECTOR_RIBS):
        a = TAU * (k + 0.5) / M.COLLECTOR_RIBS
        c, sn = math.cos(a), math.sin(a)
        loops = []
        for r in (0.30, 0.525):
            top = rise(r) - 0.025
            loop = []
            for t, h in ((-0.018, -0.06), (0.018, -0.06), (0.012, top), (-0.012, top)):
                loop.append((x + r * c - t * sn, y + r * sn + t * c, z + h))
            loops.append(loop)
        piece = rail(loops)
        ribs = piece if ribs is None else kit.join(ribs, piece)
    stand.add('body', 'lamp_collector', ribs)


def aft_cap(stand, s):
    cap = M.AFT_CAP
    x, y, z = s * M.POD_X, cap['at'][1], cap['at'][2]
    well = cap['ring'] - 0.035                                                                  # the lit well's rim: the ring is a thick lip outside it
    ring = [(well - 0.004, -0.10), (cap['ring'], -0.10), (cap['ring'] - 0.004, 0.066), (cap['ring'] - 0.016, 0.078), (well, 0.068)]
    stand.add('body', 'cowl', lathe_z(ring, 32, (x, y, z), aft=True))
    disc = [(0.0, -0.08), (well + 0.002, -0.08), (well + 0.002, 0.03), (cap['r'] * 0.7, 0.055), (0.0, 0.072)]  # domed, its edge just under the lip: lit from any aft angle
    stand.add('body', 'lamp_aft', lathe_z(disc, 24, (x, y, z), aft=True))
    vanes = None
    for k in range(cap['vanes']):
        loops = []
        for f in (0.0, 1.0):
            r = 0.22 + (well - 0.012 - 0.22) * f
            a = TAU * k / cap['vanes'] + s * 0.28 * f * f
            c, sn = math.cos(a), math.sin(a)
            loop = []
            top = 0.082 - 0.012 * f                                                     # stands about 2 cm proud of the dome
            for t, h in ((-0.010, 0.0), (0.010, 0.0), (0.008, top), (-0.008, top)):
                loop.append((x + r * c - t * sn, y + r * sn + t * c, z - h))
            loops.append(loop)
        piece = rail(loops)
        vanes = piece if vanes is None else kit.join(vanes, piece)
    stand.add('body', 'metal', vanes)


def pylon_sections(s):
    """M.PYLON for side s with one section between each pair, smoothly (Catmull-Rom)."""
    src = [dict(p, cx=s * p['cx']) for p in M.PYLON]
    out = []
    for i in range(len(src) - 1):
        q = [src[max(i - 1, 0)], src[i], src[i + 1], src[min(i + 2, len(src) - 1)]]
        out.append(src[i])
        mid = {}
        for f in ('y', 'cx', 'cz', 'rx', 'rz', 'n'):
            p0, p1, p2, p3 = (d[f] for d in q)
            mid[f] = 0.5 * (2 * p1 + (-p0 + p2) * 0.5 + (2 * p0 - 5 * p1 + 4 * p2 - p3) * 0.25 + (-p0 + 3 * p1 - 3 * p2 + p3) * 0.125)
        if i == 1:
            out.append(mid)
    out.append(src[-1])
    return out


def pylon_at(secs, y):
    for a, b in zip(secs, secs[1:]):
        if a['y'] <= y <= b['y']:
            t = (y - a['y']) / (b['y'] - a['y'])
            return {f: a[f] + (b[f] - a[f]) * t for f in ('y', 'cx', 'cz', 'rx', 'rz', 'n')}
    return dict(secs[-1] if y > secs[-1]['y'] else secs[0])


def pylon_face(secs, s, y, q, off):
    """A point on a pylon's outer face at height y, q from -1 (aft) to 1 (fore) along the chord."""
    p = pylon_at(secs, y)
    n = p['n']
    across = p['rx'] * (1 - abs(q) ** n) ** (1 / n)
    return Vector((p['cx'] + s * (across + off), y, p['cz'] + q * p['rz']))


def pylon(stand, s):
    secs = pylon_sections(s)
    blade = kit.loft(secs, segments=24)
    ys = [5.95 + (8.25 - 5.95) * k / 5 for k in range(6)]
    slot = lambda q0, q1, top, bottom: rail([[pylon_face(secs, s, y, q0, bottom), pylon_face(secs, s, y, q1, bottom), pylon_face(secs, s, y, q1, top), pylon_face(secs, s, y, q0, top)] for y in ys])
    blade = kit.carve(blade, slot(0.02, 0.30, 0.05, -0.07))
    stand.add('body', 'hull', blade)
    stand.add('body', 'lamp_strip', slot(0.0, 0.32, -0.06, -0.095))
    rungs = None
    for k in range(7):
        y = 6.05 + (8.15 - 6.05) * k / 6
        a, b = pylon_face(secs, s, y, 0.01, -0.06), pylon_face(secs, s, y, 0.31, -0.06)
        piece = shipkit.beam(a, b, 0.012, square=True, bevel=0.0)
        rungs = piece if rungs is None else kit.join(rungs, piece)
    stand.add('body', 'trim', rungs)
    lo, hi = pylon_at(secs, 5.62), pylon_at(secs, 8.45)
    root = [
        {'y': 5.0, 'cx': lo['cx'] - s * 0.12, 'cz': lo['cz'] + 0.04, 'rx': 0.36, 'rz': 1.62, 'n': 2.4},
        {'y': 5.32, 'cx': lo['cx'] - s * 0.05, 'cz': lo['cz'] + 0.02, 'rx': 0.28, 'rz': 1.50, 'n': 2.5},
        {'y': 5.62, 'cx': lo['cx'], 'cz': lo['cz'], 'rx': lo['rx'] - 0.004, 'rz': lo['rz'] - 0.01, 'n': 2.6},
    ]
    head = [
        {'y': 8.45, 'cx': hi['cx'], 'cz': hi['cz'], 'rx': hi['rx'] - 0.004, 'rz': hi['rz'] - 0.01, 'n': 2.6},
        {'y': 8.62, 'cx': s * M.POD_X, 'cz': -5.78, 'rx': 0.27, 'rz': 1.22, 'n': 2.5},
        {'y': 8.80, 'cx': s * M.POD_X, 'cz': -5.78, 'rx': 0.36, 'rz': 1.45, 'n': 2.4},
    ]
    stand.add('body', 'hull', kit.loft(root, segments=24))
    stand.add('body', 'hull', kit.loft(head, segments=24))
    lens = Vector(PYLON_LAMP(s))
    aim = (pylon_face(secs, s, 6.2, 0.15, 0.0) - lens).normalized()
    stand.add('body', 'trim', shipkit.beam(lens - aim * 0.17, lens + aim * 0.03, 0.1, segments=10, bevel=0.0))  # the hood, 0.2 m across, its lip ahead of the lens
    stand.add('body', 'lamp_white', shipkit.beam(lens - aim * 0.02, lens + aim * 0.008, 0.082, segments=10, bevel=0.0))


def registry(stand, skin, s, f):
    """'NCC-1701' on the flank of side s's nacelle facing f (+1 toward +x), read from abeam."""
    zc = sum(M.POD_REGISTRY['z']) / 2
    to_point = lambda x, y: tuple(skin(f * LETTER_U - f * y / 0.75, zc - f * x, INK_LIFT))
    facing = lambda p: Vector((p[0] - s * M.POD_X, p[1] - M.POD_Y, 0.0))
    stand.add('body', 'ink', M.ink('NCC-1701', M.POD_REGISTRY['high'], to_point, step=0.1, facing=facing), near=True)


def nacelle(stand, s):
    skin = shipkit.on_fuselage(stations(s))
    us, zs = shipkit.fuselage_lines(M.NACELLE, SEG, RING)
    zs = [z for z in zs if z < M.COWL_FROM - 1e-6] + [M.COWL_FROM]
    zf = [M.COWL_FROM + (M.POD_FORE - M.COWL_FROM) * k / 3 for k in range(4)]
    body = skin_loft(skin, us, zs)
    z0, z1 = M.SLOT
    slot_path = lambda f: [(f * SLOT_U, z0 + (z1 - z0) * k / 6) for k in range(7)]
    cut = kit.join(strip(skin, slot_path(1), SLOT_W, 0.06, -0.07), strip(skin, slot_path(-1), SLOT_W, 0.06, -0.07))
    body = kit.carve(body, cut)
    stand.add('body', 'hull', body)
    stand.add('body', 'cowl', skin_loft(skin, us, zf))
    stand.add('body', 'metal', band(skin, us, [(M.COWL_FROM - 0.035, -0.012), (M.COWL_FROM, 0.009), (M.COWL_FROM + 0.035, -0.012)]))
    grid = (us, zs)
    seams = lambda u0, u1, v0, v1, tones, seed: stand.add('body', {'seams': 'seam', 'tones': 'plate2', 'rivets': 'metal'}, shipkit.seamed(skin, u0, u1, v0, v1, grid=grid, panel_size=(2.4, 3.0), seed=seed, tones=tones))
    seams(0.0, TAU, zs[0] + 0.05, z0 - 0.15, 0.1, 11)
    seams(-1.35, 0.45, z0 - 0.15, z1 + 0.15, 0.0, 12)
    seams(1.85, 4.43, z0 - 0.15, z1 + 0.15, 0.1, 13)
    seams(0.0, TAU, z1 + 0.15, M.COWL_FROM - 0.06, 0.1, 14)
    for f in (1, -1):
        liner = strip(skin, slot_path(f), SLOT_W + 0.02, -0.06, -0.09)
        stand.add('body', 'cowl', liner)
        r = (skin(f * SLOT_U + 1e-3, z0, 0.0) - skin(f * SLOT_U, z0, 0.0)).length / 1e-3
        glow = [(f * SLOT_U + f * (SLOT_W / 2 - 0.04) / r, z) for z in (z0 + 0.06, (z0 + z1) / 2, z1 - 0.06)]
        stand.add('body', 'lamp_strip', strip(skin, glow, 0.06, -0.05, -0.085))  # the lit band low in the slot, behind the baffles
        for lip in (1, -1):
            edge = [p for k, p in enumerate(slot_path(f)) if k % 3 == 0]
            r = (skin(edge[1][0] + 1e-3, edge[1][1], 0.0) - skin(edge[1][0], edge[1][1], 0.0)).length / 1e-3
            edge = [(u + lip * (SLOT_W / 2 + 0.016) / r, z) for u, z in edge]
            stand.add('body', 'trim', strip(skin, edge, 0.034, 0.012, -0.03))
        r = (skin(f * SLOT_U + 1e-3, z0, 0.0) - skin(f * SLOT_U, z0, 0.0)).length / 1e-3
        shelf = [(f * SLOT_U + f * (SLOT_W / 2 + 0.085) / r, z) for z in (z0 - 0.3, (z0 + z1) / 2, z1 + 0.3)]
        stand.add('body', 'hull', strip(skin, shelf, 0.1, 0.016, -0.02))  # the raised shoulder under the slot
        baffles = None
        count = 12 if f == s else 3
        for k in range(count):
            z = z0 + 0.25 + (z1 - z0 - 0.5) * k / (count - 1)
            u = f * SLOT_U
            r = (skin(u + 1e-3, z, 0.0) - skin(u, z, 0.0)).length / 1e-3
            piece = strip(skin, [(u - SLOT_W / 2 / r, z), (u + SLOT_W / 2 / r, z + 0.0001)], 0.016, -0.014, -0.065)
            baffles = piece if baffles is None else kit.join(baffles, piece)
        stand.add('body', 'trim', baffles)
        run = [(f * M.STRIP_U, -11.85 + (M.COWL_FROM + 0.06 + 11.85) * k / 6) for k in range(7)]
        lit = strip(skin, run, 0.04, 0.012, -0.014)                 # one unbroken strip from the tail to the cowling
        curve = [(f * (M.STRIP_U + 1.25 * t * t), M.COWL_FROM + 0.08 + 0.78 * t) for t in [k / 6 for k in range(7)]]
        for a, b in ((0, 3), (3, 6)):
            lit = kit.join(lit, strip(skin, curve[a:b + 1], 0.04, 0.012, -0.014))
        stand.add('body', 'lamp_strip', lit)
        if f == s:
            registry(stand, skin, s, f)
    ridge = [(0.0, -10.6 + 9.6 * k / 3) for k in range(4)]
    stand.add('body', 'hull', strip(skin, ridge, 0.08, 0.022, -0.02))     # the low dorsal ridge aft of the fin
    fin = [{'y': M.POD_Y + dy, 'rx': hw, 'rz': hc, 'cx': s * M.POD_X, 'cz': z, 'n': 2.2} for dy, hw, z, hc in M.FIN]
    stand.add('body', 'metal', kit.loft(fin, segments=12))
    collector(stand, s)
    aft_cap(stand, s)


def build(stand):
    for s in (1, -1):
        nacelle(stand, s)
        pylon(stand, s)
