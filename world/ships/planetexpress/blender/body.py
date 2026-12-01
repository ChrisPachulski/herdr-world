# The Planet Express Ship's body, node 'body': the lifting-body skin in two paints (mint 'hull'
# over the stripe, deeper 'belly' under it), the red bumper rolled round the stripe line with its
# dark lower return, hairline panel seams with a few off-tone panels, the stair well carved as a
# real hole through the belly, the belly's bolted cream-rimmed bay door, its round plates and
# squared fairing, the flush side door and the cream service plate on each flank, and the black
# rung marks and stencil ticks (livery, as thin solids).
#
# Frame: the contract's (metres, +z the nose, +y up, the deck at y = 0, +x port). Every point is
# laid on measures.skin() and its helpers, so the shape is today's surface exactly.
#
# For the page:
# - The stair well: a box hole |x| <= 0.68, z 5.28 to 8.37, from below the belly up to y 3.80
#   (WELL), its walls closed and unlit; the page stands its lit lining 2 cm inside them.
# - Each side door's leaf: 12 mm proud of the flank, z -0.2 +- 0.35 leaning 0.16 m per metre of
#   height, y 4.21 to 5.67, facing out of the flank; a clean disc of r 0.2 at (z -0.182, y 5.30)
#   is left for the door's round window (part fittings).
# - Clean skin left for fittings: the nose forward of z 7 on the top, the roof's middle metre
#   from z -6 to 4.5, a 0.4 m disc round each porthole at flank(z, PORTS y), the grille's rectangle
#   z -4.89 to -1.72, y 4.28 to 5.45, and the lower fin's root oval round (z -3.1, y 2.59).
# - The stern: the skin ends on the ring at z = -6.0 (ZT) with a flat cap; the tail's neck ring
#   covers it. The bumper runs on 0.15 m aft of ZT, thinning, so its end cap sits in that ring.
# - Seam rings: the stern frame's joint at shape z -5.78 (all round but the roof's middle) and the
#   nose cap's joint at shape z 9.6 across the belly; a riveted doubler plate frames the stair's
#   slot (|x| 0.70 to 0.88, z 5.08 to 8.57, 5 mm proud); a drain port under the nose at z 9.3.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
SPANS = 28                                          # spans across each half of the section
ROWS = 40                                           # ring rows along the hull
LIP_RAISE = 0.05                                    # how far each half's inner membrane bows away from the other
TAIL_RUN = 0.15                                     # how far the bumper runs on aft of ZT, its cap hidden in the bell's neck ring
SEAM_W = 0.015                                      # seam ribbon width: a pixel is about 13 mm at 14 m


def V(p):
    return Vector(p)


###############
# Small builders
###############

def outline_solid(surf, outline, depth, sink=0.01, chamfer=0.004, rings=2, base=0.0):
    """A closed solid on a surface over a closed outline of (p, q) surface coordinates (metres):
    its top depth proud of base, a chamfered rim, sides sunk below the surface, and inner rings
    toward the middle so a large top follows the curve."""
    n = len(outline)
    cp = sum(p for p, q in outline) / n
    cq = sum(q for p, q in outline) / n

    def toward(p, q, d):
        dp, dq = cp - p, cq - q
        size = math.hypot(dp, dq) or 1.0
        d = min(d, size * 0.5)
        return p + dp / size * d, q + dq / size * d

    bm = bmesh.new()
    low = [bm.verts.new(surf(p, q, base - sink)) for p, q in outline]
    edge = [bm.verts.new(surf(p, q, base + depth - chamfer)) for p, q in outline]
    loops = [low, edge]
    first = [toward(p, q, chamfer) for p, q in outline]
    loops.append([bm.verts.new(surf(p, q, base + depth)) for p, q in first])
    for k in range(1, rings):
        f = 1 - k / rings
        loops.append([bm.verts.new(surf(cp + (p - cp) * f, cq + (q - cq) * f, base + depth)) for p, q in first])
    for a, b in zip(loops, loops[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    mid = bm.verts.new(surf(cp, cq, base + depth))
    last = loops[-1]
    for i in range(n):
        bm.faces.new((last[i], last[(i + 1) % n], mid))
    bm.faces.new(list(reversed(low)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def rrect(p0, p1, q0, q1, r, n=4):
    """A rounded rectangle's outline in (p, q), corners of radius r with n steps each."""
    r = min(r, (p1 - p0) / 2, (q1 - q0) / 2)
    pts = []
    for cx, cy, a0 in ((p1 - r, q1 - r, 0.0), (p0 + r, q1 - r, math.pi / 2), (p0 + r, q0 + r, math.pi), (p1 - r, q0 + r, 1.5 * math.pi)):
        for k in range(n + 1):
            a = a0 + (math.pi / 2) * k / n
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def ellipse(cp, cq, rp, rq, n=24):
    return [(cp + rp * math.cos(TAU * k / n), cq + rq * math.sin(TAU * k / n)) for k in range(n)]


def flank_surf(side, lean=None):
    """The flank as surf(z, y, off): z along, y the shape's height; lean tips z with height."""
    if lean is None:
        return lambda z, y, off: V(M.flank(z, y, side, off))
    k, mid = lean
    return lambda z, y, off: V(M.flank(z + k * (y - mid), y, side, off))


def belly_surf(x, z, off):
    return V(M.on_belly(x, z, off))


def prune(bm, keep):
    """Drops every face whose middle fails keep(point)."""
    gone = [f for f in bm.faces if not keep(f.calc_center_median())]
    if gone:
        bmesh.ops.delete(bm, geom=gone, context='FACES')
    return bm


###############
# The skin
###############

def half_shell(upper, zs):
    """One half of the section lofted along the rings: upper (a 0 to pi) or lower (pi to 2 pi),
    closed inside by a membrane between its two stripe edges, fanned to the tip, capped at the stern."""
    a0 = 0.0 if upper else math.pi
    sign = 1.0 if upper else -1.0
    bm = bmesh.new()
    rings = []
    for z in zs[:-1]:
        arc = [M.skin(z, a0 + math.pi * j / SPANS) for j in range(SPANS + 1)]
        p, q = V(arc[-1]), V(arc[0])
        bow = min(1.0, (p - q).length) * min(1.0, (z - M.ZT) / 0.6)
        mid = (p + q) / 2 + Vector((0, sign * LIP_RAISE * bow, 0))
        rings.append([bm.verts.new(c) for c in arc] + [bm.verts.new(mid)])
    tip = bm.verts.new(M.skin(zs[-1], a0))
    n = len(rings[0])
    for low, high in zip(rings, rings[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((low[j], low[k], high[k], high[j]))
    last = rings[-1]
    for j in range(n):
        bm.faces.new((last[j], last[(j + 1) % n], tip))
    bm.faces.new(list(reversed(rings[0])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def well_cutter():
    w = M.WELL
    y0 = 0.4
    return kit.box(2 * w['half'], w['top'] - y0, w['z1'] - w['z0'], at=(0.0, (w['top'] + y0) / 2, (w['z0'] + w['z1']) / 2), bevel=0.0)


###############
# The bumper
###############

def bumper_path(tol=0.014):
    """The stripe line's stations, port then round the tip and aft along starboard: as few as keep
    every chord within tol of the skin (the stern's neck and the bow curve hardest)."""
    fine = M.ring_zs(160)[:-1]
    pts = [V(M.skin(z, 0.0)) for z in fine]
    body = [fine[0]]
    last = 0
    for i in range(2, len(fine)):
        a, b = pts[last], pts[i]
        ab = b - a
        worst = max(((pts[k] - a) - ab * ((pts[k] - a).dot(ab) / ab.length_squared)).length for k in range(last + 1, i))
        if worst > tol:
            body.append(fine[i - 1])
            last = i - 1
    body.append(fine[-1])
    zs = M.ring_zs(ROWS)
    body = [M.ZT - TAIL_RUN, M.ZT - TAIL_RUN / 2] + body
    port = [(z, 0.0) for z in body]
    star = [(z, math.pi) for z in reversed(body)]
    return port + [(zs[-1], None)] + star


def bumper():
    """The rolled red lip along the stripe line: {'stripe', 'stripe_under'}, each a closed solid."""
    sec = M.STRIPE_SECTION
    outer = [sec[0], sec[1], sec[2], (0.06, 1.04), sec[3], (0.80, 0.86), sec[4], sec[5]]
    main = outer[2:] + [(0.05, -1.30)]
    under = outer[:3] + [(-0.50, -1.30)]
    path = bumper_path()
    tip_z = path[len(path) // 2][0]
    frames = []
    for z, a in path:
        if a is None:
            p, n = V(M.skin(tip_z, 0.0)), Vector((0, 0, 1))
        else:
            p, n = V(M.skin(z, a)), V(M.normal(z, a))
            if a is not None and z < M.ZT:
                p = V(M.skin(M.ZT, a)) + Vector((0, 0, z - M.ZT))  # run on straight into the neck ring
            t = min(1.0, max(0.0, (z - M.ZT) / 1.65))
            n = Vector((n.x, n.y, n.z * t)).normalized()           # square to the section where the stern pinches
        if p.z > 10.0:
            p = p - Vector((0, 0, 0.009 * min(1.0, (p.z - 10.0) / 0.26)))  # eased back at the bow: the lip's front at 10.35
        up = Vector((0, 1, 0))
        up = (up - n * up.dot(n)).normalized()
        if z >= M.ZT:
            fade = 0.31 + 0.69 * min(1.0, (z - M.ZT) / 0.65)
            tall = 0.86 + 0.14 * min(1.0, (z - M.ZT) / 0.65)
        else:
            k = (M.ZT - z) / TAIL_RUN
            fade = 0.31 - 0.17 * k
            tall = 0.86 - 0.06 * k
        frames.append((p, n, up * tall, M.STRIPE['proud'] * fade))
    out = {}
    for name, loop in (('stripe', main), ('stripe_under', under)):
        bm = bmesh.new()
        rings = [[bm.verts.new(p + up * (h * M.STRIPE['half']) + n * (d * proud)) for h, d in loop] for p, n, up, proud in frames]
        m = len(loop)
        for a, b in zip(rings, rings[1:]):
            for j in range(m):
                k = (j + 1) % m
                bm.faces.new((a[j], a[k], b[k], b[j]))
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        out[name] = bm
    return out


###############
# Where the skin stays clean
###############

PORT_SPOTS = [V(M.flank(z, M.PORTS['y'], s)) for z in M.PORTS['z'] for s in (1, -1)]
WIN_SPOTS = [V(M.flank(-0.182 + 0.16 * (5.30 - 4.94), 5.30, s)) for s in (1, -1)]


def in_bay(p, grow=0.0):
    z0, z1 = M.BAY['z']
    return p.y < M.stripe_y(p.z) and z0 - grow < p.z < z1 + grow and abs(p.x) < M.bay_half(min(z1, max(z0, p.z))) + grow


def clean(p, for_seams=True):
    """True where nothing may be laid on the skin (seams included when for_seams)."""
    sy = M.stripe_y(p.z)
    top = p.y > sy
    if any((p - s).length < 0.42 for s in PORT_SPOTS):
        return True
    if abs(p.x) > 1.0 and -4.95 < p.z < -1.66 and 4.22 < p.y < 5.51:
        return True
    if abs(p.x) > 1.0 and ((p.z + 3.1) / 1.05) ** 2 + ((p.y - 2.59) / 0.42) ** 2 < 1.0:
        return True
    if abs(p.x) < 0.98 and 4.98 < p.z < 8.67 and p.y < 3.9:
        return True
    if in_bay(p, 0.16):
        return True
    if not top and 3.6 < p.z < 5.15 and abs(p.x) < 0.75:
        return True
    if abs(p.x) > 1.0 and -0.65 < p.z < 0.75 and 4.1 < p.y < 5.8:
        return True
    if top and p.z > 7.0:
        return True
    if top and abs(p.x) < 0.5 and p.z < 4.5:
        return not for_seams
    if top and abs(p.x) < 0.66 and p.z < -1.2:
        return True
    return False


def rivet_here(p):
    if clean(p, False):
        return False
    if p.z < -5.3:
        return True
    return in_bay(p, 0.5) and not in_bay(p, 0.18)


###############
# The belly's bay, plates and fairing
###############

def bay():
    z0, z1 = M.BAY['z']
    W = 0.13
    H = 0.06                                                                     # the rim's height over the skin: the door sits 5 cm down in it

    def scaled(inset):
        return lambda u, v, off: belly_surf(u * (M.bay_half(v) - inset), v, off)

    def side_strip(s):
        return lambda u, v, off: belly_surf(s * (M.bay_half(v) - u), v, off)

    rim = [
        kit.shell(scaled(0.0), -1, 1, z0, z0 + W, depth=H, sink=0.02, chamfer=0.012, nu=4, nv=1),
        kit.shell(scaled(0.0), -1, 1, z1 - W, z1, depth=H, sink=0.02, chamfer=0.012, nu=3, nv=1),
        kit.shell(side_strip(1), 0, W, z0 + W - 0.01, z1 - W + 0.01, depth=H - 0.001, sink=0.02, chamfer=0.012, nu=1, nv=4),
        kit.shell(side_strip(-1), 0, W, z0 + W - 0.01, z1 - W + 0.01, depth=H - 0.001, sink=0.02, chamfer=0.012, nu=1, nv=4),
    ]
    dark = kit.shell(scaled(W - 0.02), -1, 1, z0 + W - 0.02, z1 - W + 0.02, depth=0.006, sink=0.02, chamfer=0.002, nu=2, nv=3)
    door = kit.shell(scaled(W + 0.05), -1, 1, z0 + W + 0.05, z1 - W - 0.05, depth=0.011, sink=0.02, chamfer=0.006, nu=3, nv=5)
    bolts = []
    pts = []
    mid = W / 2
    for z in frange(z0 + mid, z1 - mid, 0.3):
        for s in (1, -1):
            pts.append((s * (M.bay_half(z) - mid), z))
    for zc in (z0 + mid, z1 - mid):
        h = M.bay_half(zc) - mid
        for x in frange(-h + 0.3, h - 0.3, 0.3):
            pts.append((x, zc))
    corners = set(pts[:2] + pts[-2:])
    for x, z in pts:
        at = belly_surf(x, z, H)
        n = (belly_surf(x, z, 1.0) - belly_surf(x, z, 0.0)).normalized()
        bolts.append(shipkit.place(hex_head(0.026, 0.014, 0.05) if (x, z) in corners else stud(0.024, 0.014, 0.05), at, n, (0, 0, 1)))
    return {'cream': kit.join(*rim), 'dark': dark, 'bay': door, 'bronze': kit.join(*bolts)}


def hex_head(r, top, sink):
    """A hexagonal bolt head in the local frame (z out): its top top proud, its flanks running down
    to a point sink under the surface, so it stands nearly straight-sided. 10 triangles."""
    bm = bmesh.new()
    up = [bm.verts.new((r * math.cos(k * TAU / 6), r * math.sin(k * TAU / 6), top)) for k in range(6)]
    root = bm.verts.new((0.0, 0.0, -sink))
    for k in range(6):
        bm.faces.new((root, up[(k + 1) % 6], up[k]))
    bm.faces.new(up)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def stud(r, top, sink):
    """A fastener head seen from walking distance: a square-topped stud, its top top proud, its
    flanks running to a point sink under the surface. 6 triangles."""
    bm = bmesh.new()
    up = [bm.verts.new((r * math.cos(k * TAU / 4 + TAU / 8), r * math.sin(k * TAU / 4 + TAU / 8), top)) for k in range(4)]
    root = bm.verts.new((0.0, 0.0, -sink))
    for k in range(4):
        bm.faces.new((root, up[(k + 1) % 4], up[k]))
    bm.faces.new(up)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def frange(a, b, step):
    n = max(1, round((b - a) / step))
    return [a + (b - a) * k / n for k in range(n + 1)]


def plates():
    ink, face, bolts = [], [], []
    for x, z, r in M.PLATES:
        p = V(M.on_belly(x, z))
        if in_bay(p, 0.2):
            continue
        ink.append(outline_solid(belly_surf, ellipse(x, z, 0.69 * (r + 0.03), r + 0.03, 14), 0.003, sink=0.01, chamfer=0.001, rings=1))
        face.append(outline_solid(belly_surf, ellipse(x, z, 0.69 * r, r, 14), 0.009, sink=0.01, chamfer=0.005, rings=1))
        for k in range(4):                                                       # four fasteners round the plate's rim
            ang = TAU * (k + 0.5) / 4
            bx, bz = x + 0.69 * 0.74 * r * math.cos(ang), z + 0.74 * r * math.sin(ang)
            n = (belly_surf(bx, bz, 1.0) - belly_surf(bx, bz, 0.0)).normalized()
            bolts.append(shipkit.place(stud(0.016, 0.006, 0.03), belly_surf(bx, bz, 0.009), n, (0, 0, 1)))
    return {'ink': kit.join(*ink), 'belly': kit.join(*face), 'bronze': kit.join(*bolts)}


def fairing():
    z0, z1 = M.FAIRING['z']
    h = M.FAIRING['half']
    deep = M.FAIRING['deep']
    out = rrect(-h, h, z0, z1, 0.16, n=4)
    floor = M.on_belly(0.0, (z0 + z1) / 2)[1] - deep
    bm = bmesh.new()

    def ring(inset, y, sunk=False):
        pts = []
        cx, cz = 0.0, (z0 + z1) / 2
        for x, z in out:
            dx, dz = cx - x, cz - z
            size = math.hypot(dx, dz) or 1.0
            x2, z2 = x + dx / size * inset, z + dz / size * inset
            if sunk:
                pts.append(bm.verts.new(M.on_belly(x2, z2, -0.05)))
            else:
                pts.append(bm.verts.new((x2, y, z2)))
        return pts

    loops = [ring(0.0, 0, True), ring(0.0, floor + 0.09), ring(0.035, floor + 0.055)]
    for a, b in zip(loops, loops[1:]):
        for i in range(len(out)):
            j = (i + 1) % len(out)
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(loops[-1])
    bm.faces.new(list(reversed(loops[0])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    step = bmesh.new()
    inner = rrect(-h + 0.07, h - 0.07, z0 + 0.07, z1 - 0.07, 0.12, n=3)
    top = [step.verts.new((x, floor + 0.07, z)) for x, z in inner]
    low = [step.verts.new((x, floor + 0.012, z)) for x, z in inner]
    bot = [step.verts.new((x * 0.97, floor, z0 + 0.07 + (z - z0 - 0.07) * 0.985 + 0.007)) for x, z in inner]
    for a, b in ((top, low), (low, bot)):
        for i in range(len(inner)):
            j = (i + 1) % len(inner)
            step.faces.new((a[i], a[j], b[j], b[i]))
    step.faces.new(top)
    step.faces.new(list(reversed(bot)))
    bmesh.ops.recalc_face_normals(step, faces=step.faces)
    return {'belly': bm, 'dark': step}


###############
# The flanks: doors, service plates, marks
###############

def side_door(side):
    d = M.SIDE_DOOR
    y0, y1 = d['y']
    mid = (y0 + y1) / 2
    surf = flank_surf(side, (d['lean'], mid))
    leaf_out = rrect(d['z'] - d['half'], d['z'] + d['half'], y0, y1, d['round'], n=3)
    seal_out = rrect(d['z'] - d['half'] - 0.026, d['z'] + d['half'] + 0.026, y0 - 0.026, y1 + 0.026, d['round'] + 0.026, n=3)
    seal = outline_solid(surf, seal_out, 0.005, sink=0.01, chamfer=0.001, rings=1)
    leaf = outline_solid(surf, leaf_out, 0.012, sink=0.01, chamfer=0.005, rings=2)
    lz, ly = d['z'] + 0.16, d['lock_y']
    lock = slab(surf, rect(lz - 0.095, lz + 0.095, ly - 0.04, ly + 0.04), 0.006, sink=0.004, base=0.012)
    a = surf(lz - 0.06, ly, 0.016)
    b = surf(lz + 0.06, ly, 0.016)
    n = (surf(lz, ly, 1.0) - surf(lz, ly, 0.0)).normalized()
    handle = kit.join(
        shipkit.beam(a + n * 0.035, b + n * 0.035, 0.011, segments=5, bevel=0.0),
        shipkit.beam(a, a + n * 0.04, 0.008, square=True, bevel=0.0),
        shipkit.beam(b, b + n * 0.04, 0.008, square=True, bevel=0.0),
    )
    return {'ink': kit.join(seal, lock), 'door': leaf, 'metal': handle}


def service_plate(side):
    s = M.SERVICE
    y0, y1 = s['y']
    surf = flank_surf(side)
    edge = outline_solid(surf, rrect(s['z'] - s['half'], s['z'] + s['half'], y0, y1, s['round'], n=2), 0.042, sink=0.01, chamfer=0.006, rings=1)
    face = outline_solid(surf, rrect(s['z'] - s['half'] + 0.018, s['z'] + s['half'] - 0.018, y0 + 0.018, y1 - 0.018, s['round'] - 0.018, n=2), 0.05, sink=0.01, chamfer=0.004, rings=1)
    marks = [slab(surf, rect(s['z'] - 0.06, s['z'] + 0.06, y - 0.012, y + 0.012), 0.003, sink=0.004, base=0.05) for y in (y1 - 0.12, y0 + 0.12)]
    return {'rim': edge, 'cream': face, 'ink': kit.join(*marks)}


def slab(surf, outline, depth, sink=0.006, base=0.0):
    """A thin closed slab on the surface over a small convex outline: top and bottom faces only."""
    bm = bmesh.new()
    low = [bm.verts.new(surf(p, q, base - sink)) for p, q in outline]
    top = [bm.verts.new(surf(p, q, base + depth)) for p, q in outline]
    n = len(outline)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((low[i], low[j], top[j], top[i]))
    bm.faces.new(top)
    bm.faces.new(list(reversed(low)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def rect(p0, p1, q0, q1):
    return [(p1, q1), (p0, q1), (p0, q0), (p1, q0)]


def marks(side):
    surf = flank_surf(side)
    out = []
    r = M.RUNGS
    for y in r['ys']:
        out.append(slab(surf, rect(r['z'] - r['long'] / 2, r['z'] + r['long'] / 2, y - r['high'] / 2, y + r['high'] / 2), 0.004))
    t = M.TICKS
    zc = sum(t['z']) / len(t['z'])
    pitch = t['z'][0] - t['z'][1]                                                # 0.105: the ticks' pitch, here the rows' spacing up the flank
    for y, step in ((t['ys'][0] + 0.05, 1), (t['ys'][1], -1)):                   # over the stripe climbing, under it falling, clear of the lip
        for row in range(3):
            q = y + step * row * pitch
            for dz in (-0.062, 0.062):                                           # a pair of dashes, 0.21 m across in all, as frame 12 draws them
                out.append(slab(surf, rect(zc + dz - 0.042, zc + dz + 0.042, q - 0.024, q + 0.024), 0.005, sink=0.008))
    return kit.join(*out)


###############
# Joints and fittings on the skin where the eye comes close
###############

def ribbon(points, normals, along, width=SEAM_W, high=0.0025, sink=0.003):
    """A seam ribbon over a run of skin points: a closed thin solid, width across along (unit
    vectors), high proud, its underside sunk so no face lies on the skin."""
    bm = bmesh.new()
    rows = []
    for p, n, d in zip(points, normals, along):
        h = d * (width / 2)
        rows.append([bm.verts.new(p - h - n * sink), bm.verts.new(p - h + n * high), bm.verts.new(p + h + n * high), bm.verts.new(p + h - n * sink)])
    for a, b in zip(rows, rows[1:]):
        for j in range(4):
            k = (j + 1) % 4
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bm.faces.new(list(reversed(rows[0])))
    bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def ring_runs(z, a0, a1, n, keep):
    """The skin's ring at z from angle a0 to a1 split into runs of points where keep(point) holds."""
    runs, run = [], []
    for k in range(n + 1):
        a = a0 + (a1 - a0) * k / n
        p = V(M.skin(z, a))
        if keep(p):
            run.append((p, V(M.normal(z, a))))
        elif run:
            runs.append(run)
            run = []
    if run:
        runs.append(run)
    return [r for r in runs if len(r) > 1]


STERN_Z = -5.78                                     # the ring joint where the body's stern frame meets the skin
NOSE_Z = 9.6                                        # the joint where the nose cap meets the body, under the stripe (frame 50)


def joints():
    """Seam rings: the stern frame's joint all round but the roof's middle, and the nose cap's joint
    across the belly from stripe to stripe."""
    out = []
    zax = Vector((0, 0, 1))
    stern = ring_runs(STERN_Z, 0.0, TAU, 36, lambda p: not (p.y > M.stripe_y(p.z) and abs(p.x) < 0.66) and abs(p.y - M.stripe_y(p.z)) > 0.2)
    nose = ring_runs(NOSE_Z, math.pi, TAU, 28, lambda p: p.y < M.stripe_y(p.z) - 0.18)
    for run in stern + nose:
        out.append(ribbon([p for p, n in run], [n for p, n in run], [(zax - n * zax.dot(n)).normalized() for p, n in run]))
    return out


def stern_rivets():
    """A fastener row just forward of the stern joint, where the frame is riveted to the skin."""
    out = []
    for run in ring_runs(STERN_Z + 0.045, 0.0, TAU, 150, lambda p: not (p.y > M.stripe_y(p.z) and abs(p.x) < 0.66) and abs(p.y - M.stripe_y(p.z)) > 0.24 and not clean(p, False)):
        for p, n in run[::2]:
            out.append(shipkit.place(hex_head(0.011, 0.004, 0.02), p, n, (0, 0, 1)))
    return kit.join(*out) if out else bmesh.new()


DOUBLER = {'in': 0.70, 'out': 0.88, 'z0': 5.08, 'z1': 8.57, 'deep': 0.005}  # the doubler plate framing the stair's slot


def doubler():
    """The riveted doubler plate round the stair's slot: four strips on the belly, clear of the well."""
    d = DOUBLER
    w = M.WELL
    side = lambda s: (lambda u, v, off: belly_surf(s * u, v, off))
    return kit.join(
        kit.shell(side(1), d['in'], d['out'], w['z0'], w['z1'], depth=d['deep'], sink=0.012, chamfer=0.004, nu=1, nv=5),
        kit.shell(side(-1), d['in'], d['out'], w['z0'], w['z1'], depth=d['deep'], sink=0.012, chamfer=0.004, nu=1, nv=5),
        kit.shell(belly_surf, -d['out'], d['out'], d['z0'], w['z0'] - 0.02, depth=d['deep'], sink=0.012, chamfer=0.004, nu=4, nv=1),
        kit.shell(belly_surf, -d['out'], d['out'], w['z1'] + 0.02, d['z1'], depth=d['deep'], sink=0.012, chamfer=0.004, nu=4, nv=1),
    )


def doubler_rivets():
    d = DOUBLER
    mid = (d['in'] + d['out']) / 2
    zf, za = (d['z0'] + M.WELL['z0']) / 2, (d['z1'] + M.WELL['z1']) / 2
    pts = [(s * mid, z) for s in (1, -1) for z in frange(zf, za, 0.14)]
    pts += [(x, z) for z in (zf, za) for x in frange(-mid + 0.14, mid - 0.14, 0.14)]
    out = []
    for x, z in pts:
        n = (belly_surf(x, z, 1.0) - belly_surf(x, z, 0.0)).normalized()
        out.append(shipkit.place(stud(0.012, 0.004, 0.02), belly_surf(x, z, d['deep']), n, (0, 0, 1)))
    return kit.join(*out)


def ports():
    """A drain under the nose cap: a metal ring, a dark bore."""
    rings, bores = [], []
    for surf, c, q in ((belly_surf, 0.0, 9.3),):
        rings.append(outline_solid(surf, ellipse(c, q, 0.05, 0.05, 12), 0.004, sink=0.01, chamfer=0.0015, rings=1))
        bores.append(outline_solid(surf, ellipse(c, q, 0.024, 0.024, 8), 0.0048, sink=0.01, chamfer=0.001, rings=1))
    return {'metal': kit.join(*rings), 'dark': kit.join(*bores)}


###############
# The part
###############

def build(stand):
    zs = M.ring_zs(ROWS)
    upper = half_shell(True, zs)
    lower = half_shell(False, zs)
    upper = kit.carve(upper, well_cutter())
    lower = kit.carve(lower, well_cutter())
    stand.add('body', 'hull', upper, smooth=60)
    stand.add('body', 'belly', lower, smooth=60)

    for paint, bm in bumper().items():
        stand.add('body', paint, bm, smooth=50)

    us = sorted({(math.pi / 2 - a) % TAU for a in [math.pi * j / SPANS for j in range(2 * SPANS)]})
    sk = shipkit.seamed(M.surface, 0.0, TAU, M.ZT + 0.45, 9.4, grid=(us, zs), panel_size=(3.0, 2.2), width=SEAM_W, tones=0.06, seed=11)
    stand.add('body', 'seam', kit.join(prune(sk['seams'], lambda p: not clean(p, True)), *joints()))
    stand.add('body', 'hull2', prune(sk['tones'], lambda p: not clean(p, False) and p.y > M.stripe_y(p.z) + 0.2 and not in_bay(p, 0.3)))
    stand.add('body', 'bronze', doubler_rivets())
    stand.add('body', 'belly', doubler(), smooth=40)
    for paint, bm in ports().items():
        stand.add('body', paint, bm, smooth=40)

    for paint, bm in bay().items():
        stand.add('body', paint, bm, smooth=30)
    for paint, bm in plates().items():
        stand.add('body', paint, bm, smooth=40)
    for paint, bm in fairing().items():
        stand.add('body', paint, bm, smooth=40)

    flank = {'ink': [], 'door': [], 'metal': [], 'rim': [], 'cream': []}
    for side in (1, -1):
        for part in (side_door(side), service_plate(side), {'ink': marks(side)}):
            for paint, bm in part.items():
                flank[paint].append(bm)
    for paint, bms in flank.items():
        stand.add('body', paint, kit.join(*bms), smooth=40)
