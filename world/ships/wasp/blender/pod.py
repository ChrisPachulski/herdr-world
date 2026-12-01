# The Wasp's pod (part 'pod' of world/ships/wasp/blender): the fuselage from the nose tip (z 3.05)
# through the waist into the tail boom and its tail cone (z -5.25), built as metal. One continuous
# smooth skin lofted on M.skin_at (forward of the waist) and M.boom (aft), eased between z -2.10 and
# -2.70 over six rings so the waist flows into the boom without a kink; white 'hull' above a line
# along each flank (turn 2.23 from the top), grey 'plate' on the belly, the hollows carved out of it
# and lined dark (the cockpit tub open through the canopy's opening, the avionics bay under the
# hatch, the nose bay behind the chin window, the nose leg's well, the canopy release's recess).
# Hairline seams (shipkit.seamed) lie on the skin with flush fastener rows along the flanks;
# production straps at the waist (z -1.10), the canopy's back (z -0.45) and the windscreen's foot
# (z 1.45) round flanks and belly, a joint ring at the boom (z -2.30) and at the tail cone
# (z -5.05); the strakes; the chin window framed and sunk with its screw rows; the nose cap spun on
# a bare-metal collar; the turned pitot with its collar and vanes; belly access panels, the antenna
# blade, the strobe on its base, a static port, a ground socket, a drain mast, a tie-down ring, the
# tail lamp. Nodes: 'body', 'hatch_lid' (shut), 'release_door' (shut), 'release_handle' (home).
# Frame: metres, +z the nose, +y up, deck y 0, +x port (the contract's).
# For the page:
#   - faces left free for markings: both flanks z 0.20 to 2.45, y 1.08 to 1.50 (seams and flush
#     rivets only, the release door on port at z 1.16 to 1.28, y 1.30 to 1.42, and its button at
#     z 1.315); the nose top z 1.47 to 2.55 (glare panel, seams only, nothing proud); the boom
#     z -3.75 to -2.25 all round (seams only; the boom's joint ring stands at z -2.315 to -2.285,
#     2.5 mm proud, inside the waist band).
#   - hollows, dark: TUB (open up through the opening at bubble(z)'s half-width), HATCH bay
#     (|x| <= 0.28, z -1.45 to -0.80, 0.38 deep), NOSE_BAY (behind the glass, floor raised to
#     the well's roof: belly + 0.24), NOSE_WELL (|x| <= 0.10, z 1.90 to 2.40, 0.20 deep), the
#     release recess (port flank z 1.16 to 1.28, y 1.30 to 1.42, 45 mm deep).
#   - the chin window's glass: both sides z 2.05 to 2.70, y 0.865 to 1.055, 6 mm under the skin.
#   - points: the tail lamp's lens at M.LAMPS['tail']; the belly strobe's lens at M.LAMPS['strobes'][2].
import math

import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import kit
import shipkit
import measures as M

TAU = math.tau
SEG = 36                # the skin's sides all round
WALL = 0.03             # how far the hollows keep under the skin where they run beneath it
DEPTH = 0.0             # fittings seat on the skin itself: there are no plates
SPLIT = 13 * TAU / SEG  # turn from the top where white 'hull' gives way to grey 'plate': a vertex line of the skin
W0, W1 = -2.10, -2.70   # the waist's ease from the pod's section into the boom's circle
PIN = 1.3               # M.SQUARE / 2: |sin| or |cos| of a turn from a fraction of the section


# ---- the surface ----

def _boom_point(u, z):
    cy, r = M.boom(z)
    return Vector((r * math.sin(u), cy + r * math.cos(u), z))


def base(u, z):
    """The skin at turn u (from the top toward +x) and z: the pod's raised section forward, the
    boom's circle aft, eased between W0 and W1."""
    if z >= W0:
        return Vector(M.skin_at(z, u))
    b = _boom_point(u, z)
    if z <= W1:
        return b
    return Vector(M.skin_at(z, u)).lerp(b, M.smooth((W0 - z) / (W0 - W1)))


def normal(u, z):
    e = 1e-3
    n = (base(u, z + e) - base(u, z - e)).cross(base(u + e, z) - base(u - e, z))
    if n.length < 1e-12:
        return Vector((math.sin(u), math.cos(u), 0.0))
    return n.normalized()


def S(u, v, off=0.0):
    p = base(u, v)
    return p + normal(u, v) * off if off else p


def warp(ua, ub):
    """A surface whose first parameter runs 0..1 from turn ua(z) to ub(z)."""
    return lambda t, v, off=0.0: S(M.lerp(ua(v), ub(v), t), v, off)


def u_of_x(z, x):
    """The turn on the pod's top at which the skin stands x out (sign kept)."""
    hw = M.section(z)[1]
    return math.copysign(math.asin(min(1.0, abs(x) / hw) ** PIN), x)


def u_of_y(z, y):
    """The turn on the port flank at which the plain section stands at height y."""
    cy, hw, up, down = M.section(z)
    s = max(-1.0, min(1.0, (y - cy) / (up if y >= cy else down)))
    return math.acos(math.copysign(abs(s) ** PIN, s))


def u_edge(z):
    """The turn of the opening's edge at z (the raised shoulder's inner line)."""
    hw = M.section(z)[1]
    bhw = M.bubble(min(M.OPENING['z1'], max(M.OPENING['z0'], z)))[0]
    return math.asin(min(1.0, min(bhw, hw * 0.999) / hw) ** PIN)


def SX(x, v, off=0.0):
    """The top skin by x out from the middle."""
    return S(u_of_x(v, x), v, off)


def SY(y, v, off=0.0):
    """The port flank by height."""
    return S(u_of_y(v, y), v, off)


def SB(x, v, off=0.0):
    """The belly by x out from the keel."""
    hw = M.section(v)[1]
    return S(math.pi - math.copysign(math.asin(min(1.0, abs(x) / hw) ** PIN), x), v, off)


def tidy(bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm



# ---- shapes ----

def _rings(points_of, zs, seg, pole=None):
    """A closed loft: one ring of seg points per z (points_of(z) gives them), capped, or closed on a pole."""
    bm = bmesh.new()
    rings = [[bm.verts.new(p) for p in points_of(z)] for z in zs]
    for a, b in zip(rings, rings[1:]):
        for j in range(seg):
            k = (j + 1) % seg
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bm.faces.new(list(reversed(rings[0])))
    if pole is None:
        bm.faces.new(rings[-1])
    else:
        tip = bm.verts.new(pole)
        for j in range(seg):
            bm.faces.new((rings[-1][j], rings[-1][(j + 1) % seg], tip))
    return tidy(bm)


def _box_loft(zs, outline):
    """A closed solid through z of outline(z) -> [(x, y), ...] (same count each)."""
    n = len(outline(zs[0]))
    return _rings(lambda z: [Vector((x, y, z)) for x, y in outline(z)], zs, n)


def _head(r, h):
    """A hex fastener head in the local frame, half sunk (about 20 triangles)."""
    bm = bmesh.new()
    lo = [bm.verts.new((r * math.cos(a), r * math.sin(a), -h)) for a in (k * TAU / 6 for k in range(6))]
    hi = [bm.verts.new((0.75 * r * math.cos(a), 0.75 * r * math.sin(a), h)) for a in (k * TAU / 6 for k in range(6))]
    for j in range(6):
        k = (j + 1) % 6
        bm.faces.new((lo[j], lo[k], hi[k], hi[j]))
    bm.faces.new(list(reversed(lo)))
    bm.faces.new(hi)
    return tidy(bm)


def heads(points):
    """Fastener heads at (surface, u, v) points, seated on the panels' tops."""
    out = []
    for surf, u, v in points:
        p, q = surf(u, v, 0.0), surf(u, v, 0.01)
        out.append(shipkit._rivet(p, q - p, surf(u + 1e-3, v, 0.0) - p, 0.0055, 0.003))
    return kit.join(*out)


def strake(side):
    z0, z1 = M.STRAKE['z0'], M.STRAKE['z1']
    top, th = M.STRAKE['y'], M.STRAKE['thick']
    r = th / 2

    def outline(z):
        xs = M.flank(z, top - r)
        e = M.smooth(max(0.0, min(1.0, (z - z0) / 0.35, (z1 - z) / 0.30)))
        xo = xs + 0.07 + (M.STRAKE['out'] - xs - 0.07) * e
        pts = [(xs - 0.03, top), (xo - r, top)]
        pts += [(xo - r + r * math.cos(a), top - r + r * math.sin(a)) for a in (math.radians(d) for d in (60, 30, 0, -30, -60))]
        pts += [(xo - r, top - th), (xs + 0.045, top - th), (xs + 0.012, top - th - 0.018), (xs - 0.03, top - th - 0.05)]
        return [(side * x, y) for x, y in pts]
    zs = [z0 + (z1 - z0) * k / 9 for k in range(10)]
    zs[0] += 0.002
    return _box_loft(zs, outline)


def band(u0, u1, z0, z1, nu=28):
    """A strap round the skin, standing 2.5 mm over the panels."""
    return kit.shell(S, u0, u1, z0, z1, depth=DEPTH + 0.0025, sink=0.006, chamfer=0.002, nu=nu, nv=1)



# ---- the skin ----

def ring_zs():
    """The skin's rings, nose to tail: close where the section turns fast (the nose, the opening's
    ends, the waist), longer along the boom."""
    zs = [2.85, 2.79, 2.70, 2.58, 2.44, 2.28, 2.10, 1.92, 1.74, 1.58, 1.48, 1.40]
    zs += [1.40 - 1.80 * k / 9 for k in range(1, 10)]                     # along the opening
    zs += [-0.53, -0.66, -0.82, -1.00, -1.20, -1.42, -1.64, -1.86]
    zs += [W0 + (W1 - W0) * k / 6 for k in range(7)]                     # the waist's ease
    zs += [-3.00, -3.40, -3.80, -4.20, -4.60, -4.90, -5.05, -5.13, -5.19, -5.23]
    return sorted(set(round(z, 4) for z in zs), reverse=True)


def skin_solid():
    zs = ring_zs()
    seg = SEG
    pole = (0.0, M.boom(-5.25)[0], -5.25)
    return _rings(lambda z: [S(TAU * j / seg, z) for j in range(seg)], zs, seg, pole=pole), zs


def split_cut(bm, whole):
    """The carved skin as {'hull', 'plate', 'dark'}: faces still on the uncarved skin whole by their
    turn, every face the cutters made dark."""
    tree = BVHTree.FromBMesh(whole)
    parts = {}
    for f in bm.faces:
        c = f.calc_center_median()
        hit = tree.find_nearest(c)
        on = hit[0] is not None and hit[3] < 0.010 and f.normal.dot(hit[1]) > 0.35
        if not on:
            key = 'dark'
        else:
            cy = M.boom(c.z)[0] if c.z < W0 else M.section(c.z)[0]
            turn = math.atan2(abs(c.x), c.y - cy)
            key = 'hull' if turn < SPLIT else 'plate'
        parts.setdefault(key, []).append(f.index)
    out = {}
    bm.faces.ensure_lookup_table()
    for key, idx in parts.items():
        keep = set(idx)
        cp = bm.copy()
        cp.faces.ensure_lookup_table()
        bmesh.ops.delete(cp, geom=[f for f in cp.faces if f.index not in keep], context='FACES')
        out[key] = cp
    return out


def seams(zs):
    """Hairline seams and flank fastener rows on the skin, kept off the opening, the hatch and the
    chin windows."""
    us = [TAU * j / SEG for j in range(SEG)]
    grid = (us, zs)
    ue = max(u_edge(M.OPENING['z0'] + (M.OPENING['z1'] - M.OPENING['z0']) * k / 20) for k in range(21)) + 0.04
    uh = max(u_of_x(z, M.HATCH['half'] + 0.06) for z in (-1.47, -1.30, -1.10, -0.95, -0.78))
    near = lambda p: -2.30 < p.z < 2.0 and 0.95 < p.y < 1.62
    runs = [  # (u0, u1, v0, v1, panel_size, seed)
        (0.0, TAU, -5.03, -2.33, (0.55, 1.35), 3),
        (0.0, TAU, -2.27, -1.48, (0.7, 0.9), 4),
        (uh, TAU - uh, -1.46, -1.115, (0.7, 0.9), 5),
        (uh, TAU - uh, -1.085, -0.80, (0.7, 0.9), 6),
        (0.0, TAU, -0.78, -0.465, (0.7, 0.9), 7),
        (ue, TAU - ue, -0.435, 1.435, (0.7, 0.9), 8),
        (-1.55, 1.55, 1.465, 2.83, (0.7, 0.9), 9),
        (2.35, TAU - 2.35, 1.465, 1.98, (0.7, 0.9), 10),
    ]
    out = {'hull': [], 'plate': [], 'rivets': []}
    for u0, u1, v0, v1, size, seed in runs:
        got = shipkit.seamed(S, u0, u1, v0, v1, grid=grid, panel_size=size, seed=seed, rivets=near, pitch=0.2)
        for f in got['seams'].faces:
            pass
        bm = got['seams']
        out['hull'].append(bm)
        out['rivets'].append(got['rivets'])
        got['tones'].free()
    return out

# ---- the hollows ----

def cutters():
    out = []
    tub = M.TUB
    def tub_outline(z):
        cy, hw, up, down = M.section(z)
        w = min(tub['half'], hw - 0.06)
        yt = min(1.60, cy + up * max(0.0, 1 - min(0.999, (w + 0.03) / hw) ** M.SQUARE) ** (1 / M.SQUARE) - WALL - 0.03)
        return [(w, tub['floor']), (w, yt), (-w, yt), (-w, tub['floor'])]
    out.append(_box_loft([tub['z0'] + (tub['z1'] - tub['z0']) * k / 12 for k in range(13)], tub_outline))
    for z0, z1, y0 in ((M.OPENING['z0'] - 0.004, tub['z0'] + 0.05, tub['shelf']), (tub['z0'] + 0.02, M.OPENING['z1'] + 0.004, tub['floor'] + 0.05)):  # down into the tub: its outline's top can fall under the sill
        def gap(z, y0=y0):
            w = M.bubble(min(M.OPENING['z1'], max(M.OPENING['z0'], z)))[0]
            return [(w, y0), (w, 2.6), (-w, 2.6), (-w, y0)]
        out.append(_box_loft([z0 + (z1 - z0) * k / 10 for k in range(11)], gap))
    h = M.HATCH
    out.append(kit.box(2 * h['half'], 1.2, h['z1'] - h['z0'], at=(0, M.top_y(-1.125, 0) - h['deep'] + 0.6, (h['z0'] + h['z1']) / 2), bevel=0.004))
    nb = M.NOSE_BAY
    def bay(z):
        cy, hw, up, down = M.section(z)
        k, floor = nb['scale'], M.belly_y(z) + 0.24
        pts = []
        for j in range(24):
            p = M.skin(z, TAU * j / 24)
            d = math.hypot(p[0], p[1] - cy)
            s = min(k, (d - WALL - 0.012) / d) if d > 1e-6 else k                     # kept 12 mm inside the core
            pts.append((p[0] * s, max(floor, cy + (p[1] - cy) * s)))
        return pts
    out.append(_rings(lambda z: [Vector((x, y, z)) for x, y in bay(z)], [nb['z0'] + (nb['z1'] - nb['z0']) * k / 8 for k in range(9)], 24))
    w = M.NOSE_WINDOW
    for side in (1, -1):
        out.append(kit.box(0.5, w['y1'] - w['y0'] - 0.02, w['z1'] - w['z0'] - 0.02, at=(side * 0.45, (w['y0'] + w['y1']) / 2, (w['z0'] + w['z1']) / 2), bevel=0.002))
    nw = M.NOSE_WELL
    by = M.belly_y((nw['z0'] + nw['z1']) / 2)
    out.append(kit.box(2 * nw['half'], 0.30, nw['z1'] - nw['z0'], at=(0, by + 0.20 - 0.15, (nw['z0'] + nw['z1']) / 2), bevel=0.004))
    fx = M.flank(1.22, M.RELEASE['y'])
    out.append(kit.box(0.10, 0.11, 0.11, at=(fx + 0.005, M.RELEASE['y'], 1.22), bevel=0.002))
    return out



# ---- the build ----

def build(stand):
    # the skin: one smooth solid, the hollows carved out of it and lined dark
    whole, zs = skin_solid()
    bm = whole.copy()
    for c in cutters():
        bm = kit.carve(bm, tidy(c))
    for paint, piece in split_cut(bm, whole).items():
        stand.add('body', paint, piece, smooth=35)
    whole.free()
    sm = seams(zs)
    stand.add('body', 'strut', kit.join(*sm['hull']), smooth=35)
    stand.add('body', 'metal', kit.join(*sm['rivets']), smooth=35)

    # production breaks: a doubler strap's two edges as hairlines with a fastener row between
    hx = M.HATCH['half'] + 0.04
    ua = u_of_x(-1.10, hx)
    straps = [(ua, TAU - ua, -1.10), (1.0, TAU - 1.0, -0.45), (1.1, TAU - 1.1, 1.45), (0.0, TAU, -2.30)]
    lines, studs = [], []
    for u0, u1, z in straps:
        us = [u0] + [TAU * j / SEG for j in range(SEG + 1) if u0 + 1e-6 < TAU * j / SEG < u1 - 1e-6] + [u1]
        for dz in (-0.016, 0.016):
            lines.append(shipkit._strip(S, us, z + dz, True, 0.0035, 0.0025))
        n = max(6, round((u1 - u0) * 2.5))
        for k in range(n):
            u = u0 + (u1 - u0) * (k + 0.5) / n
            p = S(u, z)
            studs.append(shipkit._rivet(p, normal(u, z), S(u + 0.01, z) - p, 0.0045, 0.002))
    stand.add('body', 'strut', kit.join(*lines), smooth=35)
    stand.add('body', 'metal', kit.join(*studs), smooth=35)
    stand.add('body', 'metal', kit.shell(S, -math.pi + 0.002, math.pi - 0.002, 2.835, 2.862, depth=0.004, sink=0.008, chamfer=0.0015, nu=20, nv=1), smooth=40)
    stand.add('body', 'metal', heads([(S, TAU * k / 8 + 0.3, 2.8485) for k in range(8)]))

    # nose cap, spun on the collar
    seg = 20
    cap_z = [2.84, 2.89, 2.93, 2.965, 2.995, 3.02, 3.04]
    stand.add('body', 'hull', _rings(lambda z: [S(TAU * j / seg, z, 0.002 if z > 2.86 else -0.004) for j in range(seg)], cap_z, seg, pole=(0.0, M.BODY[0][1], 3.052)), smooth=50)
    lt = M.LAMPS['tail']
    stand.add('body', 'metal', kit.cylinder(0.028, 0.010, at=(lt[0], lt[1], -5.243), axis='z', segments=24, bevel=0.002), smooth=40)
    stand.add('body', 'lamp_tail', kit.ball(0.02, at=(lt[0], lt[1], -5.252), segments=12, rings=5, squash=(1, 1, 0.9)))

    # strakes
    stand.add('body', 'hull', kit.join(strake(1), strake(-1)), smooth=40)

    # the pitot: turned metal with a stepped collar, two vanes near the tip
    prof = [(0.0, -0.05), (0.036, -0.05), (0.036, 0.0), (0.03, 0.05), (0.023, 0.10), (0.022, 0.52), (0.031, 0.53), (0.031, 0.60),
            (0.026, 0.61), (0.017, 0.64), (0.016, 0.93), (0.011, 0.965), (0.006, 0.99), (0.0, 1.0)]
    pit = shipkit.aim(kit.lathe(prof, 12), '+z')
    root = M.PITOT['root']
    stand.add('body', 'metal', kit.move(pit, root[0], root[1], root[2]), smooth=40)
    vz = root[2] + 0.86
    stand.add('body', 'black', kit.join(
        kit.box(0.003, 0.034, 0.028, at=(0.0, root[1] + 0.030, vz), bevel=0.001),
        kit.box(0.034, 0.003, 0.028, at=(0.030, root[1], vz), bevel=0.001),
    ))

    # the chin window: glass sunk 6 mm in a black frame with a screw row
    w = M.NOSE_WINDOW
    wz0, wz1 = w['z0'] - 0.02, w['z1'] + 0.02
    for side in (1, -1):
        def win(y0, y1, side=side):
            if side > 0:
                return warp(lambda z: u_of_y(z, y0), lambda z: u_of_y(z, y1))
            return warp(lambda z: -u_of_y(z, y1), lambda z: -u_of_y(z, y0))
        stand.add('body', 'glass', kit.shell(win(w['y1'] - 0.005, w['y0'] + 0.005), 0.0, 1.0, w['z0'] + 0.005, w['z1'] - 0.005, depth=-0.006, sink=0.014, chamfer=0.001, nu=4, nv=4))
        fr = [kit.shell(win(1.092, 1.055), 0.0, 1.0, wz0, wz1, depth=DEPTH + 0.003, sink=0.02, chamfer=0.002, nu=1, nv=4),
              kit.shell(win(0.865, 0.828), 0.0, 1.0, wz0, wz1, depth=DEPTH + 0.003, sink=0.02, chamfer=0.002, nu=1, nv=4),
              kit.shell(win(1.055, 0.865), 0.0, 1.0, wz0, w['z0'] + 0.01, depth=DEPTH + 0.003, sink=0.02, chamfer=0.002, nu=2, nv=1),
              kit.shell(win(1.055, 0.865), 0.0, 1.0, w['z1'] - 0.01, wz1, depth=DEPTH + 0.003, sink=0.02, chamfer=0.002, nu=2, nv=1)]
        fr = [tidy(f) for f in fr]
        stand.add('body', 'metal', kit.join(*fr), smooth=30)
        pts = [(win(1.09, 1.055), 0.5, w['z0'] + 0.04 + (w['z1'] - w['z0'] - 0.08) * k / 4) for k in range(5)]
        pts += [(win(0.865, 0.845), 0.5, w['z0'] + 0.04 + (w['z1'] - w['z0'] - 0.08) * k / 4) for k in range(5)]
        stand.add('body', 'metal', kit.join(*[shipkit._rivet(s(u, v, DEPTH + 0.0062), s(u, v, 0.02) - s(u, v, 0.0), s(u, v + 0.01, 0.0) - s(u, v, 0.0), 0.0042, 0.0) for s, u, v in pts]))

    # the avionics hatch: a lid 4 mm proud, 14 mm thick, ribs under it, latches on the port edge
    h = M.HATCH
    lid = [kit.shell(SX, -h['half'] + 0.002, h['half'] - 0.002, h['z0'] + 0.002, h['z1'] - 0.002, depth=0.004, sink=0.010, chamfer=0.003, nu=8, nv=4)]
    stand.add('hatch_lid', 'hull', lid[0], smooth=40)
    ribs = [kit.shell(SX, x - 0.012, x + 0.012, h['z0'] + 0.04, h['z1'] - 0.04, depth=-0.008, sink=0.040, chamfer=0.002, nu=1, nv=1) for x in (-0.12, 0.12)]
    ribs.append(kit.shell(SX, -0.24, 0.24, -1.137, -1.113, depth=-0.008, sink=0.035, chamfer=0.002, nu=2, nv=1))
    stand.add('hatch_lid', 'plate', kit.join(*ribs), smooth=30)
    latches = []
    for z in (h['z0'] + 0.13, h['z1'] - 0.13):
        p, q = SX(h['half'] - 0.04, z, DEPTH + 0.001), SX(h['half'] - 0.04, z, DEPTH + 0.02)
        latches.append(shipkit.place(kit.cylinder(0.016, 0.005, at=(0, 0, 0.0005), axis='z', segments=10, bevel=0.0012), p, q - p))
    stand.add('hatch_lid', 'metal', kit.join(*latches), smooth=40)
    slots = []
    for z in (h['z0'] + 0.13, h['z1'] - 0.13):
        p, q = SX(h['half'] - 0.04, z, DEPTH + 0.001), SX(h['half'] - 0.04, z, DEPTH + 0.02)
        slots.append(shipkit.place(kit.box(0.022, 0.004, 0.004, at=(0, 0, 0.003), bevel=0.0008), p, q - p))
    stand.add('hatch_lid', 'black', kit.join(*slots))
    knuckles = []
    for k in range(5):
        za, zb = h['z0'] + 0.02 + k * 0.125, h['z0'] + 0.02 + k * 0.125 + 0.105
        pa, pb = SX(-h['half'] - 0.004, za, DEPTH + 0.004), SX(-h['half'] - 0.004, zb, DEPTH + 0.004)
        knuckles.append(shipkit.beam(pa, pb, 0.0065, segments=6))
    stand.add('body', 'metal', kit.join(*knuckles), smooth=40)

    # the canopy release: door, recess, T-handle, push button
    ry = M.RELEASE['y']
    fx = M.flank(1.22, ry)
    stand.add('release_door', 'hull', kit.shell(SY, ry - 0.06, ry + 0.06, 1.16, 1.28, depth=0.005, sink=0.0005, chamfer=0.0015, nu=3, nv=3), smooth=30)
    stand.add('body', 'black', kit.box(0.006, 0.108, 0.108, at=(fx - 0.046, ry, 1.22), bevel=0.001))
    hx0 = M.RELEASE_HANDLE[0]
    handle = kit.join(kit.cylinder(0.006, 0.032, at=(hx0 - 0.028, ry, 1.22), axis='x', segments=10, bevel=0.001),
                      kit.cylinder(0.008, 0.075, at=(hx0 - 0.010, ry, 1.22), axis='z', segments=10, bevel=0.002))
    stand.add('release_handle', 'accent', handle, smooth=40)
    stand.add('body', 'metal', kit.join(
        kit.cylinder(0.0045, 0.10, at=(fx + 0.006, ry, 1.157), axis='y', segments=8, bevel=0.001),
        shipkit.place(kit.cylinder(0.013, 0.006, at=(0, 0, 0.002), axis='z', segments=14, bevel=0.0012), SY(ry, 1.315, DEPTH), SY(ry, 1.315, 0.02) - SY(ry, 1.315, 0.0)),
    ), smooth=40)
    stand.add('body', 'black', shipkit.place(kit.cylinder(0.0075, 0.010, at=(0, 0, 0.004), axis='z', segments=12, bevel=0.0015), SY(ry, 1.315, DEPTH), SY(ry, 1.315, 0.02) - SY(ry, 1.315, 0.0)))

    # fasteners round the hatch, the door and the belly panels
    pts = [(SX, s * (h['half'] + 0.045), h['z0'] + 0.05 + (h['z1'] - h['z0'] - 0.1) * k / 3) for s in (1, -1) for k in range(4)]
    pts += [(SX, x, z) for x in (-0.14, 0.0, 0.14) for z in (h['z0'] - 0.035, h['z1'] + 0.035)]
    pts += [(SY, ry + dy, z) for dy in (-0.085, 0.085) for z in (1.17, 1.27)]
    belly_bits = []
    for bz, bl, bw in M.BELLY_PANELS:
        belly_bits.append(kit.shell(SB, -bw / 2, bw / 2, bz - bl / 2, bz + bl / 2, depth=DEPTH + 0.0025, sink=0.003, chamfer=0.002, nu=3, nv=2))
        pts += [(SB, s * (bw / 2 - 0.025), bz + t * (bl / 2 - 0.025)) for s in (1, -1) for t in (1, -1)]
    stand.add('body', 'plate', kit.join(*belly_bits), smooth=30)
    stand.add('body', 'metal', heads(pts))

    # belly: antenna blade, strobe, drain mast; flanks: static port, ground socket; tie-down ring
    by = M.belly_y(M.BELLY_BLADE)
    z = M.BELLY_BLADE
    blade = kit.extrude([(z + 0.09, by + 0.02), (z - 0.06, by + 0.02), (z - 0.11, by - 0.17), (z - 0.06, by - 0.175), (z + 0.05, by - 0.01)], 0.012, bevel=0.003, plane='zy')
    stand.add('body', 'plate', blade, smooth=30)
    stand.add('body', 'black', kit.box(0.04, 0.012, 0.18, at=(0, by + 0.002, z - 0.005), bevel=0.003))
    sz = M.BELLY_STROBE
    sb = M.belly_y(sz)
    lens = M.LAMPS['strobes'][2]
    stand.add('body', 'metal', kit.cylinder(0.05, 0.03, at=(0, sb - 0.008, sz), axis='y', segments=14, bevel=0.004, r2=0.042), smooth=40)
    dome = shipkit.blister(0.033, sb - 0.023 - lens[1], segments=12, rings=3)
    stand.add('body', 'lens', shipkit.place(dome, (0, sb - 0.022, sz), (0, -1, 0), up=(0, 0, 1)), smooth=50)
    dz = -2.05
    dy = M.boom(dz)[0] - M.boom(dz)[1]
    mast = kit.cylinder(0.009, 0.07, at=(0, 0.02, 0), axis='y', segments=8, bevel=0.002, r2=0.004)
    kit.turn(mast, 'x', 180 - 30)
    stand.add('body', 'metal', kit.move(mast, 0, M.belly_y(dz) + 0.01, dz), smooth=40)
    port_z = -1.80
    sp = SY(M.section(port_z)[0], port_z, DEPTH)
    sn = normal(u_of_y(port_z, M.section(port_z)[0]), port_z)
    stand.add('body', 'metal', shipkit.place(kit.cylinder(0.03, 0.006, axis='z', segments=12, bevel=0.0015), sp, sn), smooth=40)
    stand.add('body', 'black', shipkit.place(kit.cylinder(0.009, 0.008, axis='z', segments=10, bevel=0.0015), sp, sn))
    gz, gy = -1.55, 1.10
    gu = -u_of_y(gz, gy)
    gp, gn = S(gu, gz, DEPTH), normal(gu, gz)
    stand.add('body', 'metal', shipkit.place(kit.lathe([(0.012, -0.006), (0.026, -0.006), (0.026, 0.004), (0.022, 0.007), (0.016, 0.007), (0.012, 0.003)], 12, closed=True), gp, gn), smooth=40)
    stand.add('body', 'black', shipkit.place(kit.cylinder(0.013, 0.008, axis='z', segments=12, bevel=0.001, at=(0, 0, -0.002)), gp, gn))
    tz = -3.0
    tcy, tr = M.boom(tz)
    ring = kit.lathe([(0.018 + 0.0045 * math.cos(a), 0.0045 * math.sin(a)) for a in (k * TAU / 6 for k in range(6))], 10, closed=True)
    kit.turn(ring, 'z', 90)
    stand.add('body', 'metal', kit.join(
        kit.move(ring, 0, tcy - tr - 0.024, tz),
        kit.cylinder(0.016, 0.02, at=(0, tcy - tr - 0.002, tz), axis='y', segments=10, bevel=0.002),
    ), smooth=40)
