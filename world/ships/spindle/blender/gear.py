# Spindle's gear: what the ship stands on and the way aboard, modelled for Blender.
#
# Builds, in ship coordinates (metres, +z the nose, +y up, the deck at y 0, +x port; the kit moves
# each piece to its node's pivot):
#   skid_l, skid_r  a skid tube lying on the deck with a rounded heel and an upturned toe, two wear
#                   shoes under it, two tapered cross tubes from bolted flanged sockets at the keel
#                   down to split saddle clamps on the skid.
#   leg_l, leg_r    a splayed fore leg: a trunnion block sunk in the belly, a painted sleeve with a
#                   gland collar, a bright piston, torque links, a drag brace on lugs from the
#                   belly to the knee, a ball joint and a lathed gold dish footpad sunk 1 cm.
#   body            the lift's square surround (a flat clean 'tray' slab under a dark frame whose
#                   sides flare up into the belly, a rolled rim round the opening) and two
#                   floodlamp housings with light bezels and their lenses facing down.
#   shaft           the shaft's liner, its roof, two lit wall bands, a lit ring under the roof and
#                   three reels on brackets.
#   pad             the lift pad: tread slab, chamfered body, dark under plate, lit ring, three
#                   eye lugs where the threads attach.
# The port side is built and mirrored for starboard.
#
# For the page:
#   - the surround's under face: a flat square 1.56 x 1.56 centred (0, 3.62, 4.6), facing down
#     (-y), with a round hole of radius 0.62 on the lift's axis: free for plateFace.
#   - the pad's top: a flat disc of radius 0.55 centred (0, 3.722, 4.6) at rest, facing up: free
#     for padFace; the node slides it down PAD_DROP to the deck.
#   - the shaft's lit bands (y 3.66 and 4.12, 3.5 cm high, radius 0.615 facing in), the lit ring
#     under the roof (radii 0.385 to 0.41 at y 4.49, facing down) and the pad's lit ring
#     (radii 0.385 to 0.42 at y 3.62 at rest, facing down) are 'lit_core'.
#   - the floodlamps' lenses: 0.13 x 0.20 at (+-0.98, 4.024, 4.7), facing down, 'lit_flood', 5 mm
#     proud of a light 'plate' bezel 0.17 x 0.24.
#   - the reels' drums at (sin a * 0.57, 3.92, 4.6 + cos a * 0.57) for a in REEL_BEARINGS; the
#     pad's eye lugs at radius 0.51 on the same bearings, their eyes at y 3.75 at rest.
#   - footpads centred (+-1.7, 0, 8.6), radius 0.35; skids at x +-2.75 from z -6.04 to 3.69.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau


###############
# Small shapes
###############

def turned(profile, segments, at=(0.0, 0.0, 0.0), direction=(0.0, 1.0, 0.0), closed=False):
    """A lathe of (radius, y) points turned round local y, then laid along direction from at."""
    bm = kit.lathe(profile, segments, closed=closed)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    shipkit.along(bm, Vector(direction))
    return kit.move(bm, *at)


def rod(r, y0, y1, segments, at, direction, chamfer=0.0):
    """A solid round bar from y0 to y1 along direction from at, its ends chamfered."""
    c = chamfer
    if c > 0:
        prof = [(0.0, y0), (r - c, y0), (r, y0 + c), (r, y1 - c), (r - c, y1), (0.0, y1)]
    else:
        prof = [(0.0, y0), (r, y0), (r, y1), (0.0, y1)]
    return turned(prof, segments, at, direction)


def plate(a, b, width, thick, normal, at=Vector((0.0, 0.0, 0.0))):
    """A flat bar from a to b, width across in its plane, thick along normal, its ends square."""
    a, b, n = Vector(a) + at, Vector(b) + at, Vector(normal).normalized()
    d = (b - a).normalized()
    w = d.cross(n).normalized() * (width / 2)
    t = n * (thick / 2)
    bm = bmesh.new()
    v = [bm.verts.new(p + sw * w + st * t) for p in (a, b) for sw in (-1, 1) for st in (-1, 1)]
    for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
        bm.faces.new([v[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def block(w, h, d, at, bevel=0.0):
    """A box; without a bevel only 12 triangles."""
    return kit.box(w, h, d, at=at, bevel=bevel) if bevel > 0 else kit.box(w, h, d, at=at, bevel=0.0)


def sweep(path, radii, segments):
    """A closed round tube along a path of points, its radius given at each point."""
    pts = [Vector(p) for p in path]
    bm = bmesh.new()
    rings = []
    side = None
    for i, p in enumerate(pts):
        ahead = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        if side is None:
            side = ahead.cross(Vector((0, 1, 0)) if abs(ahead.y) < 0.9 else Vector((1, 0, 0))).normalized()
        else:
            side = (side - ahead * side.dot(ahead)).normalized()
        up = ahead.cross(side)
        rings.append([bm.verts.new(p + (side * math.cos(TAU * j / segments) + up * math.sin(TAU * j / segments)) * radii[i]) for j in range(segments)])
    for low, high in zip(rings, rings[1:]):
        for j in range(segments):
            k = (j + 1) % segments
            bm.faces.new((low[j], low[k], high[k], high[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def catmull(points, steps):
    """Points on a smooth curve through points, steps[i] samples on span i."""
    pts = [Vector(p) for p in points]
    out = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for s in range(steps[i]):
            t = s / steps[i]
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t))
    out.append(pts[-1])
    return out


def lengths(path):
    acc = [0.0]
    for a, b in zip(path, path[1:]):
        acc.append(acc[-1] + (Vector(b) - Vector(a)).length)
    return acc


def ringed(profile, n, cx=0.0, cz=0.0):
    """A closed ring solid round the y axis whose section is profile: (s, y) points, s > 0 a square
    of half s, s < 0 a circle of radius -s; n points round (a multiple of 8 keeps the corners)."""
    bm = bmesh.new()
    rings = []
    for s, y in profile:
        ring = []
        for j in range(n):
            a = TAU * j / n
            dx, dz = math.sin(a), math.cos(a)
            if s > 0:
                k = s / max(abs(dx), abs(dz))
            else:
                k = -s
            ring.append(bm.verts.new((cx + dx * k, y, cz + dz * k)))
        rings.append(ring)
    for low, high in zip(rings, rings[1:] + rings[:1]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((low[j], low[k], high[k], high[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bolts(centre, axis, radius, count, r, h, start=0.0):
    """count hex bolt heads on a circle of radius about centre in the plane square to axis."""
    ax = Vector(axis).normalized()
    u = ax.cross(Vector((0, 1, 0)) if abs(ax.y) < 0.9 else Vector((1, 0, 0))).normalized()
    v = ax.cross(u)
    heads = []
    for k in range(count):
        a = start + TAU * k / count
        p = Vector(centre) + (u * math.cos(a) + v * math.sin(a)) * radius
        heads.append(rod(r, -h * 0.5, h, 3, p, ax))
    return kit.join(*heads)


###############
# The skids
###############

X = M.SKID_X
SR = M.SKID_R


def skid_tube():
    """The skid: a rounded heel, a straight run on the deck, a smooth bend up into the toe."""
    y0 = SR
    path, radii = [], []
    for z, r in ((-6.02, 0.06), (-5.97, SR)):
        path.append((X, y0, z))
        radii.append(r)
    bend_z, bend_r, theta = 3.3, 0.3146, math.radians(72.5)
    path.append((X, y0, bend_z))
    radii.append(SR)
    for k in range(1, 5):
        t = theta * k / 4
        path.append((X, y0 + bend_r * (1 - math.cos(t)), bend_z + bend_r * math.sin(t)))
        radii.append(SR)
    tip = Vector(path[-1])
    ahead = Vector((0.0, math.sin(theta), math.cos(theta)))
    for d, r in ((0.025, 0.06),):
        path.append(tuple(tip + ahead * d))
        radii.append(r)
    return sweep(path, radii, 12)


def cross_tube(zc):
    """A cross tube sweeping from inside the keel out and down onto the skid in one long bow."""
    ky = M.KEEL_Y
    p0 = Vector((M.SKID_ROOT_X, ky, zc))                     # today's line (hull.js): a quadratic Bezier
    p1 = Vector((0.97 * X, ky - 0.15, zc))                  # from the keel through this control
    p2 = Vector((X, 0.17, zc))                              # down into the saddle's socket boss
    path = [Vector((0.10, ky, zc))]
    for k in range(8):
        t = k / 7
        path.append((1 - t) ** 2 * p0 + 2 * t * (1 - t) * p1 + t * t * p2)
    acc = lengths(path)
    radii = [0.11 + (0.085 - 0.11) * (a / acc[-1]) for a in acc]
    return sweep(path, radii, 8)


def saddle(zc):
    """A split saddle clamp on the skid where a cross tube lands: a strap round the tube, a saddle
    block over it with bolted ears at the split, a socket boss the cross tube enters."""
    metal = kit.join(
        rod(0.105, -0.09, 0.09, 8, (X, SR, zc), (0, 0, 1)),
        block(0.25, 0.08, 0.15, (X, 0.15, zc)),
        rod(0.105, 0.17, 0.33, 8, (X, 0.0, zc), (0, 1, 0)),
    )
    hard = kit.join(*[rod(0.018, 0.0, 0.03, 3, (X + s * 0.1, 0.185, zc), (0, 1, 0)) for s in (1, -1)])
    return metal, hard


def keel_socket(zc):
    """A flanged socket on the keel's side round a cross tube's root, four bolts."""
    at = (0.155, M.KEEL_Y, zc)
    flange = turned([(0.10, 0.0), (0.15, 0.0), (0.15, 0.03), (0.10, 0.03)], 8, at, (1, 0, 0), closed=True)
    heads = bolts((0.155 + 0.03, M.KEEL_Y, zc), (1, 0, 0), 0.128, 4, 0.012, 0.014, start=TAU / 8)
    return kit.join(flange, heads)


def skid():
    gear = kit.join(skid_tube(), *[cross_tube(z) for z in M.SKID_CROSS])
    metal, hard, socks = [], [], []
    for z in M.SKID_CROSS:
        m, h = saddle(z)
        metal.append(m)
        hard.append(h)
        socks.append(keel_socket(z))
    shoes = kit.join(*[block(0.13, 0.035, 0.7, (X, 0.0075, z)) for z in M.SKID_PADS])
    return {'gear': gear, 'metal': kit.join(*metal, *socks), 'bright': kit.join(*hard), 'dark': shoes}


###############
# The fore legs
###############

ROOT = Vector(M.LEG_ROOT)
ANKLE = Vector((M.LEG_FOOT[0], 0.16, M.LEG_FOOT[2]))
KNEE = Vector(M.LEG_KNEE)
AXIS = (ANKLE - ROOT).normalized()
BRACE = Vector(M.LEG_BRACE)


def leg():
    up_len = (KNEE - ROOT).length
    low_len = (ANKLE - KNEE).length
    sleeve = turned([(0.0, -0.12), (0.10, -0.12), (0.13, -0.09), (0.13, up_len - 0.22), (0.15, up_len - 0.20),
                     (0.15, up_len - 0.07), (0.098, up_len - 0.05), (0.098, up_len + 0.045),
                     (0.0, up_len + 0.045)], 16, ROOT, AXIS)   # painted barrel, a collar band, a stepped gland nut
    piston = turned([(0.0, -0.2), (0.065, -0.2), (0.065, low_len - 0.06), (0.0, low_len - 0.06)], 12, KNEE, AXIS)
    # the knee's side: where the brace and the links hang
    side = AXIS.cross(Vector((1, 0, 0))).normalized()          # in the leg's own yz plane, toward -z
    if side.z > 0:
        side = -side
    across = AXIS.cross(side).normalized()
    clevis = KNEE + side * 0.19 - AXIS * 0.12
    lug_c = KNEE - AXIS * 0.12 + side * 0.15                # the sleeve's lug the brace's fork closes round
    lug2 = plate(lug_c - side * 0.06, clevis, 0.07, 0.03, across)
    run = (clevis - BRACE).normalized()
    brace = shipkit.beam(BRACE + run * 0.12, clevis - run * 0.12, 0.055, segments=10)
    forks = []
    for end, d in ((clevis, -run), (BRACE, run)):             # forked ends: two cheeks either side of the lug
        for s in (1, -1):
            forks.append(plate(end + across * (0.045 * s), end + d * 0.16 + across * (0.03 * s), 0.08, 0.022, across))
    lug3 = kit.join(*forks)
    brace_end = rod(0.03, -0.075, 0.075, 6, clevis, across)
    belly_lug = block(0.06, 0.12, 0.16, (BRACE.x, BRACE.y + 0.04, BRACE.z))
    belly_pin = rod(0.028, -0.07, 0.07, 6, BRACE, (1, 0, 0))
    # torque links on the outboard face, upper from the gland collar, lower to the piston's foot
    out = Vector((1.0, 0.0, 0.0))
    out = (out - AXIS * out.dot(AXIS)).normalized()
    top = KNEE - AXIS * 0.12 + out * 0.17
    apex = KNEE + AXIS * (low_len * 0.45) + out * 0.34
    foot = ANKLE - AXIS * 0.16 + out * 0.10
    pin = AXIS.cross(out).normalized()
    links = kit.join(plate(top, apex, 0.065, 0.022, pin, at=pin * 0.012), plate(apex, foot, 0.065, 0.022, pin, at=-pin * 0.012),
                     *[rod(0.04, -0.024, 0.024, 8, p, pin) for p in (top, foot)],       # a boss at each pin
                     rod(0.042, -0.036, 0.036, 8, apex, pin))
    link_pins = rod(0.018, -0.05, 0.05, 6, apex, pin)
    foot_collar = rod(0.085, -0.05, 0.05, 8, ANKLE - AXIS * 0.12, AXIS)
    trunnion = block(0.34, 0.20, 0.34, (ROOT.x, ROOT.y - 0.04, ROOT.z))
    trunnion_pin = rod(0.055, -0.23, 0.23, 10, (ROOT.x, ROOT.y - 0.04, ROOT.z), (1, 0, 0))
    ball = kit.ball(0.09, at=tuple(ANKLE), segments=8, rings=3)
    pad = turned([(0.0, -0.01), (0.27, -0.01), (0.35, 0.08), (0.33, 0.12), (0.0, 0.09)], 32, (M.LEG_FOOT[0], 0.0, M.LEG_FOOT[2]))
    return {
        'gear': kit.join(sleeve, trunnion, brace, brace_end, belly_lug, links, ball, lug2, lug3),
        'bright': piston,
        'metal': kit.join(trunnion_pin, belly_pin, link_pins, foot_collar),
        'gold': pad,
    }


###############
# The lift
###############

LZ = M.LIFT_Z


def tray():
    """The surround: a flat clean 'tray' slab under a dark frame whose sides flare up and out into
    the belly, a rolled metal rim round the opening; the frame's hole is hidden in the liner."""
    h = M.TRAY[0]
    slab = ringed([(h, 3.62), (-M.LIFT_OPENING_R, 3.62), (-M.LIFT_OPENING_R, 3.64), (h, 3.64)], 16, 0.0, LZ)   # its hole's edge hides in the rim
    frame = ringed([(h - 0.01, 3.632), (-0.66, 3.632), (-0.66, 4.16), (h + 0.20, 4.16), (h + 0.17, 3.86),
                    (h + 0.06, 3.67)], 16, 0.0, LZ)                                         # sides flare up into the belly
    lip = turned([(0.598, 3.645), (0.606, 3.600), (0.646, 3.645)], 24, (0.0, 0.0, LZ), closed=True)   # a rolled rim round the opening
    return slab, frame, lip


def floods():
    out, lens, rims = [], [], []
    for x, y, z in M.FLOODS[:1]:
        outline = [(0.86, 4.12), (0.875, 4.05), (0.895, y - 0.05), (1.065, y - 0.05), (1.08, 4.05), (1.095, 4.20), (1.10, 4.32)]
        out.append(kit.extrude(outline, 0.26, bevel=0.0, plane='xy', at=(0.0, 0.0, z)))   # under half the short corner edges: a wider bevel folds them over
        rims.append(block(0.17, 0.012, 0.24, (x, y - 0.05 - 0.005, z)))   # a light bezel that shows when off
        lens.append(kit.box(0.13, 0.010, 0.20, at=(x, y - 0.05 - 0.012, z), bevel=0.0))   # 5 mm proud of the bezel
    return kit.join(*out), kit.join(*lens), kit.join(*rims)


def shaft():
    r0, r1 = M.LIFT_OPENING_R, M.LIFT_LINER_R
    at = (0.0, 0.0, LZ)
    liner = turned([(r0, 3.64), (r1, 3.64), (r1, M.LIFT_FLOOR_Y), (r0, M.LIFT_FLOOR_Y)], 24, at, closed=True)
    roof = turned([(0.0, M.LIFT_FLOOR_Y - 0.005), (r1 - 0.01, M.LIFT_FLOOR_Y - 0.005), (r1 - 0.01, 4.56), (0.0, 4.56)], 16, at)
    bands = [turned([(r0 - 0.005, y), (r0 + 0.01, y - 0.004), (r0 - 0.005, y + 0.035)], 16, at, closed=True)
             for y in M.SHAFT_RINGS]
    top_ring = turned([(0.385, M.LIFT_FLOOR_Y - 0.012), (0.41, M.LIFT_FLOOR_Y - 0.012), (0.398, M.LIFT_FLOOR_Y)], 16, at, closed=True)
    gold, dark = [], []
    for a in M.REEL_BEARINGS:
        c = Vector((math.sin(a) * M.REEL_R, M.REEL_Y, LZ + math.cos(a) * M.REEL_R))
        axle = Vector((math.cos(a), 0.0, -math.sin(a)))
        radial = Vector((math.sin(a), 0.0, math.cos(a)))
        gold.append(rod(0.055, -0.07, 0.07, 8, c, axle))
        for s in (-1, 1):
            dark.append(rod(0.09, -0.008, 0.008, 8, c + axle * (0.078 * s), axle))
        arm = kit.box(0.05, 0.06, 0.16, bevel=0.0)
        shipkit.along(arm, axle)
        dark.append(kit.move(arm, *(c + radial * 0.035 + Vector((0, 0.07, 0)))))
        brk = kit.box(0.20, 0.10, 0.04, bevel=0.0)
        shipkit.along(brk, Vector((0, 1, 0)))
        kit.turn(brk, 'y', math.degrees(a))
        dark.append(kit.move(brk, *(c + radial * 0.075 + Vector((0, 0.06, 0)))))
    return {'shaft': liner, 'roof': roof, 'lit_core': kit.join(*bands, top_ring), 'gold': kit.join(*gold), 'dark': kit.join(*dark)}


def pad():
    at = (0.0, 0.0, LZ)
    top = turned([(0.0, 3.715), (M.PAD_R, 3.715), (M.PAD_R, 3.722), (0.0, 3.722)], 24, at)
    body = turned([(0.0, 3.64), (0.53, 3.64), (0.548, 3.716), (0.0, 3.716)], 24, at)
    under = turned([(0.0, 3.628), (0.48, 3.628), (0.48, 3.645), (0.0, 3.645)], 16, at)
    ring = turned([(0.385, 3.62), (0.42, 3.62), (0.40, 3.632)], 16, at, closed=True)
    lugs = []
    for a in M.REEL_BEARINGS:
        c = Vector((math.sin(a) * 0.51, 3.745, LZ + math.cos(a) * 0.51))
        tang = Vector((math.cos(a), 0.0, -math.sin(a)))
        tab = kit.box(0.05, 0.055, 0.018, bevel=0.0)
        kit.turn(tab, 'y', math.degrees(a))
        lugs.append(kit.move(tab, *c))
        lugs.append(rod(0.012, -0.018, 0.018, 4, c + Vector((0, 0.008, 0)), Vector((math.sin(a), 0, math.cos(a)))))
    return {'padtop': top, 'plate': body, 'dark': under, 'lit_core': ring, 'metal': kit.join(*lugs)}


###############
# Build
###############

def mirrored(shapes):
    out = {}
    for role, bm in shapes.items():
        c = kit.copy(bm)
        kit.mirror(c, 'x')
        bmesh.ops.recalc_face_normals(c, faces=c.faces)
        out[role] = c
    return out


def build(stand):
    s = skid()
    stand.add('skid_r', {k: k for k in s}, mirrored(s), smooth=50)          # 8- and 10-sided tubes read round
    stand.add('skid_l', {k: k for k in s}, s, smooth=50)
    g = leg()
    stand.add('leg_r', {k: k for k in g}, mirrored(g), smooth=50)
    stand.add('leg_l', {k: k for k in g}, g, smooth=50)
    slab, frame, lip = tray()
    stand.add('body', 'tray', slab, smooth=20)
    stand.add('body', 'dark', frame, smooth=40)
    stand.add('body', 'plate', lip, smooth=60)
    house, lens, rim = floods()
    house2, lens2, rim2 = kit.copy(house), kit.copy(lens), kit.copy(rim)
    for bm in (house2, lens2, rim2):
        kit.mirror(bm, 'x')
    for bm in (house, lens, house2, lens2, rim, rim2):
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    stand.add('body', 'plate', kit.join(rim, rim2))
    stand.add('body', 'dark', kit.join(house, house2))
    stand.add('body', 'lit_flood', kit.join(lens, lens2), smooth=10)
    sh = shaft()
    stand.add('shaft', {k: k for k in sh}, sh, smooth=50)
    p = pad()
    stand.add('pad', {k: k for k in p}, p)
