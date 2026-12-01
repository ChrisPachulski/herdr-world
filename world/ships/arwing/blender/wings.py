# The wings: the two white gull wings, their gold tip spikes, the three raked fins on each and the
# hinge joint that carries each wing from the pod through the blade. Built for the left side (+x,
# the ship's own left) and mirrored for the right.
#
# Frame: metres, +z the nose, +y up, +x the ship's own left, the deck at y = 0, the FLIGHT pose;
# every piece is given in ship coordinates and the node carries the pivot (measures.py NODES).
#   wing_l / wing_r       the inner panel (blade to gull kink), its seams and plates, the root
#                         comb sunk in its slot, the three raked fins on their wedge blocks, the
#                         fold seal and the root joint (barrel, collars, fairing, yoke arms,
#                         bosses, sockets)
#   wingtip_l / wingtip_r the outer panel, the gold spike and the machined collar between them
#
# The panels are lofted from chord sections at stations along the span: the top and underside
# follow M.wing_y, full thickness (M.wing_at) along the middle of the chord, drawn in to a 2.5 cm
# chamfered edge at the leading and trailing edges; the spike tapers to a needle at M.WING_SPIKE's
# point. Outline and heights are measures.py's; the hinges are not moved.
#
# For the page:
#   - no face is left free for livery: the gold spike (paint 'gold') is the wings' livery and is
#     modelled; its top is smooth from x 6.64 to the point (8.03, y 0.95, z -2.86)
#   - the root joint's barrel axis: along x through (2.47, 1.20, -0.61) as ROOT_JOINT gives it, but
#     modelled r 0.12 from x 2.00 to 2.76 (inside the blade in flight) under a hull-white fairing;
#     the yoke's arms run from the pod's flank (x 0.94, y 1.43) into the wing's root face at x 1.94
#   - the root comb's slot: x 2.86 to 3.10, chord fractions 0.13 to 0.87, 3.5 cm deep
#   - the fold line between wing and wingtip: x 5.84 (a steel seal strip from x 5.825 to 5.855)
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

EDGE = 0.0125                                           # half the edge's thickness: a 2.5 cm edge
TS = [0.0, 0.03, 0.1, 0.3, 0.5, 0.7, 0.9, 0.97, 1.0]               # chord stations, leading edge to trailing
SLOT_T = (0.13, 0.87)                                              # the root comb's slot, as chord fractions
TOP_TS = sorted(TS + [SLOT_T[0], SLOT_T[0] + 0.006, SLOT_T[1] - 0.006, SLOT_T[1]])  # the top's stations: the slot's ends on lines of their own
SLOT_X = (2.86, 2.866, 3.094, 3.10)                                # the slot's walls across the span: rim, floor, floor, rim
SLOT_DEPTH = 0.035                                                 # how far the slot's floor lies under the top skin
LEAD_IN = [(1.94, 1.27), (2.78, 1.27), (5.84, -1.01)]
TRAIL_IN = [(1.94, -1.52), (2.78, -1.52), (3.89, -1.58), (4.02, -1.90), (5.24, -2.02), (5.36, -2.20), (5.84, -2.26)]
XS_IN = [1.94, 2.78, 3.4, 3.89, 4.02, 4.6, 5.24, 5.36, 5.835]  # the outline's corners: between them the skin is straight along the span
LEAD_OUT = [(5.84, -1.01), (6.64, -1.61), (8.03, -2.86)]
TRAIL_OUT = [(5.84, -2.26), (6.64, -2.42), (8.03, -2.86)]
XS_OUT = [5.845, 6.1, 6.38, 6.62]
XS_SPIKE = [6.6, 6.95, 7.35, 7.75, 7.98]


def lerp_line(pts, x):
    """z at x along a polyline of (x, z) points."""
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
        if x <= x1 or (x1 == pts[-1][0]):
            k = 0.0 if x1 == x0 else min(1.0, max(0.0, (x - x0) / (x1 - x0)))
            return z0 + (z1 - z0) * k
    return pts[-1][1]


def half_thick(x, t, edge=EDGE):
    """Half the wing's thickness at span x and chord fraction t: full along the middle, drawn in
    to edge at both edges along a quarter sine."""
    whole = M.wing_at(x)[1] / 2
    e = min(edge, whole * 0.45)
    d = min(t, 1.0 - t)
    g = math.sin(math.pi / 2 * min(1.0, d / 0.3)) ** 0.8
    return e + (whole - e) * g


def skin_point(lead, trail, x, t, up):
    """A point on the top (up 1) or underside (up -1) at span x, chord fraction t."""
    z = lerp_line(lead, x) + (lerp_line(trail, x) - lerp_line(lead, x)) * t
    return Vector((x, M.wing_y(x, z, 0.0) + up * half_thick(x, t), z))


def surface(lead, trail, up):
    """skin_point as a surface(u = x, v = t, off) for seamed(), off along the outward normal."""
    def at(u, v, off):
        p = skin_point(lead, trail, u, v, up)
        if off == 0.0:
            return p
        du = skin_point(lead, trail, u + 1e-3, v, up) - skin_point(lead, trail, u - 1e-3, v, up)
        dv = skin_point(lead, trail, u, min(1.0, v + 1e-3), up) - skin_point(lead, trail, u, max(0.0, v - 1e-3), up)
        n = du.cross(dv).normalized()
        if n.y * up < 0:
            n = -n
        return p + n * off
    return at


def loft(rings, caps=(True, True)):
    """A closed solid through rings of points (each listed the same way round); a ring of one
    point is a pole."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] if len(r) > 1 else None for r in rings]
    n = max(len(r) for r in rings)
    poles = [bm.verts.new(r[0]) if len(r) == 1 else None for r in rings]
    for i in range(len(rings) - 1):
        a, b = vs[i], vs[i + 1]
        for j in range(n):
            k = (j + 1) % n
            if a is None:
                bm.faces.new((poles[i], b[k], b[j]))
            elif b is None:
                bm.faces.new((a[j], a[k], poles[i + 1]))
            else:
                bm.faces.new((a[j], a[k], b[k], b[j]))
    if caps[0] and vs[0] is not None:
        bm.faces.new(list(reversed(vs[0])))
    if caps[1] and vs[-1] is not None:
        bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def section(lead, trail, x, scale=1.0, lift=0.0, drop=0.0):
    """The chord section at x: the top from leading edge to trailing, the underside back; drop
    lowers the top between the slot's ends (the floor of the root comb's slot)."""
    top = [skin_point(lead, trail, x, t, 1) - Vector((0.0, drop if SLOT_T[0] < t < SLOT_T[1] else 0.0, 0.0)) for t in TOP_TS]
    low = [skin_point(lead, trail, x, t, -1) for t in reversed(TS)]
    ring = top + low
    if scale != 1.0:
        mid = sum(ring, Vector()) / len(ring)
        ring = [mid + (p - mid) * Vector((1.0, scale, 1.0)) for p in ring]
    return [p + Vector((0.0, lift, 0.0)) for p in ring]


def panel_solid(lead, trail, xs, slot=False):
    """The panel lofted through sections at xs; slot: the root comb's slot sunk between SLOT_X."""
    rings = [section(lead, trail, x) for x in xs]
    if slot:
        rings = [section(lead, trail, x) for x in xs if x < SLOT_X[0]]
        rings += [section(lead, trail, x, drop=SLOT_DEPTH if x in SLOT_X[1:3] else 0.0) for x in SLOT_X]
        rings += [section(lead, trail, x) for x in xs if x > SLOT_X[-1]]
    return loft(rings)


def spike():
    """The gold spike: the wing's section drawn to a needle at the point."""
    tip = Vector((M.WING_SPIKE[1][0], M.wing_y(M.WING_SPIKE[1][0], M.WING_SPIKE[1][1], 0.0), M.WING_SPIKE[1][1]))
    rings = []
    for x in XS_SPIKE:
        r = section(LEAD_OUT, TRAIL_OUT, x)
        rings.append([p for i, p in enumerate(r) if i % 2 == 0])  # half the points: a smooth needle
    rings.append([tip])
    return loft(rings)


def plate(lead, trail, up, outline, lift, sink=0.012, bevel=0.005):
    """A raised plate: outline (x, t) points, its top lift proud of the skin with a chamfered rim,
    its sides sunk into the skin."""
    surf = surface(lead, trail, up)
    dense = []
    for (x0, t0), (x1, t1) in zip(outline, outline[1:] + outline[:1]):
        steps = max(1, int(abs(x1 - x0) / 0.5 + abs(t1 - t0) / 0.28))
        dense += [(x0 + (x1 - x0) * s / steps, t0 + (t1 - t0) * s / steps) for s in range(steps)]
    cx = sum(p[0] for p in dense) / len(dense)
    ct = sum(p[1] for p in dense) / len(dense)
    chord = abs(lerp_line(trail, cx) - lerp_line(lead, cx))
    inner = [(x + math.copysign(min(bevel, abs(cx - x)), cx - x), t + math.copysign(min(bevel / chord, abs(ct - t)), ct - t)) for x, t in dense]
    rings = [[surf(x, t, -sink) for x, t in dense], [surf(x, t, lift - bevel * 0.7) for x, t in dense], [surf(x, t, lift) for x, t in inner]]
    bm = loft(rings)
    return bm


def frame_ring(lead, trail, up, outline, lift, inset=0.8, sink=0.012):
    """A raised frame round a sunk panel: outline (x, t) points, the frame's inner edge the outline
    drawn in toward its middle by inset, its top lift proud of the skin, its sides sunk."""
    surf = surface(lead, trail, up)
    dense = []
    for (x0, t0), (x1, t1) in zip(outline, outline[1:] + outline[:1]):
        steps = max(1, int(abs(x1 - x0) / 0.25 + abs(t1 - t0) / 0.14))
        dense += [(x0 + (x1 - x0) * s / steps, t0 + (t1 - t0) * s / steps) for s in range(steps)]
    cx = sum(p[0] for p in outline) / len(outline)
    ct = sum(p[1] for p in outline) / len(outline)
    inner = [(cx + (x - cx) * inset, ct + (t - ct) * inset) for x, t in dense]
    rings = [[surf(x, t, -sink) for x, t in dense], [surf(x, t, lift) for x, t in dense],
             [surf(x, t, lift) for x, t in inner], [surf(x, t, -sink) for x, t in inner]]
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(dense)
    for i in range(4):
        a, b = vs[i], vs[(i + 1) % 4]
        for k in range(n):
            bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def slot_lip(surf, w=0.018, lift=0.004, sink=0.006):
    """A flat bright lip round the comb slot's mouth, w wide, its inner edge on the slot's rim."""
    def rect(x0, x1, t0, t1, n=10):
        pts = [(x0, t0), (x1, t0)] + [(x1, t0 + (t1 - t0) * k / n) for k in range(1, n)] + [(x1, t1), (x0, t1)] + [(x0, t1 - (t1 - t0) * k / n) for k in range(1, n)]
        return pts
    outer = rect(SLOT_X[0] - w, SLOT_X[3] + w, SLOT_T[0] - 0.01, SLOT_T[1] + 0.01)
    inner = rect(SLOT_X[0], SLOT_X[3], SLOT_T[0], SLOT_T[1])
    rings = [[surf(x, t, -sink) for x, t in outer], [surf(x, t, lift) for x, t in outer],
             [surf(x, t, lift) for x, t in inner], [surf(x, t, -sink) for x, t in inner]]
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(outer)
    for i in range(3):
        a, b = vs[i], vs[i + 1]
        for k in range(n):
            bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def clipped(x0, x1, t0, t1, c=0.08, ct=0.04):
    """A rectangle in (x, t) with clipped corners."""
    return [(x0 + c, t0), (x1 - c, t0), (x1, t0 + ct), (x1, t1 - ct), (x1 - c, t1), (x0 + c, t1), (x0, t1 - ct), (x0, t0 + ct)]


def fin(x, z):
    """One raked fin on a wedge block at the trailing edge: the block rises aft out of the skin to
    a squared step, the fin's leading edge raked back from its foot to a short flat top."""
    l, h = 0.32, 0.30                                    # the fin's foot along the chord and its height
    t = (lerp_line(LEAD_IN, x) - z) / (lerp_line(LEAD_IN, x) - lerp_line(TRAIL_IN, x))
    chord = lerp_line(LEAD_IN, x) - lerp_line(TRAIL_IN, x)
    aft = min(0.995, t + 0.17 / chord)
    y = M.wing_y(x, z, 0.0) + half_thick(x, t)
    floor = half_thick(x, aft) - half_thick(x, t) - 0.008  # the block's bottom: just under the skin at its aft end
    base = kit.extrude([(0.20, floor), (0.20, -0.004), (0.02, 0.040), (-0.17, 0.052), (-0.17, floor)], 0.17, bevel=0.008, plane='zy', at=(x, y, z))
    blade = kit.extrude([(0.15, 0.02), (0.02, 0.10), (-0.08, h), (-0.17, h), (-0.17, 0.02)], 0.045, bevel=0.008, plane='zy', at=(x, y, z))
    tilt = math.degrees(math.atan(M.WING_PITCH))
    kit.turn(blade, 'x', tilt, about=(x, y, z))
    kit.turn(base, 'x', tilt, about=(x, y, z))
    return blade, base


def comb():
    """The cooling comb along the root beside the blade, let into the slot panel_solid sinks: a
    dark bed on the slot's floor, a dozen ribs standing from it with their tops flush with the
    skin, and a bright lip round the slot's mouth."""
    x0, x1 = SLOT_X[1], SLOT_X[2]
    xm = (x0 + x1) / 2
    surf = surface(LEAD_IN, TRAIL_IN, 1)
    n = 8
    ts = [SLOT_T[0] + 0.006 + (SLOT_T[1] - SLOT_T[0] - 0.012) * k / n for k in range(n + 1)]
    floor = lambda x, t: surf(x, t, 0.0) - Vector((0.0, SLOT_DEPTH, 0.0))
    top = [floor(x0 + 0.002, t) + Vector((0, 0.004, 0)) for t in ts] + [floor(x1 - 0.002, t) + Vector((0, 0.004, 0)) for t in reversed(ts)]
    low = [p - Vector((0, 0.012, 0)) for p in top]
    bed = loft([low, top])
    ribs = []
    k = 13
    for i in range(k):
        t = SLOT_T[0] + 0.03 + (SLOT_T[1] - SLOT_T[0] - 0.06) * i / (k - 1)
        p = surf(xm, t, 0.0)
        lo, hi = p.y - SLOT_DEPTH - 0.005, p.y - 0.002         # from under the bed to just under the skin
        b = kit.box(x1 - x0 - 0.012, hi - lo, 0.022, at=(xm, (lo + hi) / 2, p.z), bevel=0.0)
        kit.turn(b, 'x', math.degrees(math.atan(M.WING_PITCH)), about=(xm, p.y, p.z))
        ribs.append(b)
    lip = slot_lip(surf)
    return bed, kit.join(*ribs), lip


def _centre(bm):
    return sum((v.co for v in bm.verts), Vector()) / len(bm.verts)


def disc(r, length, at, axis, n=12, chamfer=0.01):
    """A short round solid of n sides along axis ('x' or 'z'), its rims chamfered."""
    cx, cy, cz = at
    def ring(rr, d):
        out = []
        for k in range(n):
            a = 2 * math.pi * k / n
            c, s = rr * math.cos(a), rr * math.sin(a)
            out.append(Vector((cx + d, cy + c, cz + s)) if axis == 'x' else Vector((cx + c, cy + s, cz + d)))
        return out
    h = length / 2
    ch = min(chamfer, h * 0.4, r * 0.3)
    return loft([ring(r - ch, -h), ring(r, -h + ch), ring(r, h - ch), ring(r - ch, h)])


def drum(r, length, at, axis, n=16):
    """A plain round solid of n sides along axis ('x' or 'z'): two rings and flat ends."""
    cx, cy, cz = at
    def ring(d):
        out = []
        for k in range(n):
            a = 2 * math.pi * k / n
            c, s = r * math.cos(a), r * math.sin(a)
            out.append(Vector((cx + d, cy + c, cz + s)) if axis == 'x' else Vector((cx + c, cy + s, cz + d)))
        return out
    return loft([ring(-length / 2), ring(length / 2)])


def collar(r_out, r_in, thick, x, cy, cz, out, bolts=4):
    """A machined ring round the barrel at x, its face toward out (+1 or -1) with a bolt circle."""
    prof = [(r_in, 0.0), (r_out, 0.0), (r_out - thick * 0.3, thick), (r_in, thick)]
    rings = []
    for rr, d in prof:
        rings.append([Vector((x + out * d, cy + rr * math.cos(2 * math.pi * k / 24), cz + rr * math.sin(2 * math.pi * k / 24))) for k in range(24)])
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    for i in range(len(vs)):
        a, b = vs[i], vs[(i + 1) % len(vs)]
        for k in range(24):
            bm.faces.new((a[k], a[(k + 1) % 24], b[(k + 1) % 24], b[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    rm = (r_out + r_in) / 2
    heads = [drum(0.016, 0.016, (x + out * (thick + 0.002), cy + rm * math.cos(a), cz + rm * math.sin(a)), 'x', n=6)
             for a in (2 * math.pi * (k + 0.5) / bolts for k in range(bolts))]
    return kit.join(bm, *heads)


def root_joint():
    """The hinge barrel on ROOT_JOINT's axis, kept inside the blade (x 2.00 to 2.76) and under a
    low chamfered hull-white fairing so nothing round stands over the wing's top; machined collars
    with bolt circles and hubs at its ends; and the yoke of two shaped arms from the pod's flank
    into the wing's root face, a boss at the pod end and a flanged socket where each enters the root."""
    j = M.ROOT_JOINT
    _, cy, cz = j['at']
    x0, x1 = 2.00, 2.76                                  # the barrel's ends, both inside the blade's faces (1.19 to 2.81)
    r = 0.12
    cx, long = (x0 + x1) / 2, x1 - x0
    barrel = kit.cylinder(r, long, at=(cx, cy, cz), axis='x', segments=24, bevel=0.01)
    collars = [collar(r + 0.035, r - 0.02, 0.035, x, cy, cz, s, bolts=4) for x, s in ((x0 + 0.06, -1), (x1 - 0.06, 1))]
    rings = []
    for x in (x0 + 0.10, x0 + 0.14, x1 - 0.14, x1 - 0.10):
        end = x < x0 + 0.12 or x > x1 - 0.12
        top = M.wing_y(x, cz, 1) - 0.03
        crown = top if end else max(top, cy + r + 0.03)
        hw = 0.17 if end else 0.21
        rings.append([Vector(p) for p in ((x, top - 0.03, cz + hw), (x, crown - 0.01, cz + hw), (x, crown + 0.0, cz + hw * 0.55), (x, crown + 0.0, cz - hw * 0.55), (x, crown - 0.01, cz - hw), (x, top - 0.03, cz - hw))])
    fairing = loft(rings)
    arms, bosses, sockets = [], [], []
    for az in (-0.925, -0.335):
        ex = 2.10                                         # the arm ends inside the wing, past its root face
        ey = M.wing_y(ex, az, 0.0)
        rings = []
        for k in range(3):
            f = k / 2
            x = j['from'] + (ex - j['from']) * f
            y = 1.43 + (ey - 1.43) * f
            hh = 0.075 - 0.02 * f
            hw = 0.05
            c = 0.016
            rings.append([Vector(p) for p in ((x, y + hh, az - hw + c), (x, y + hh, az + hw - c), (x, y + hh - c, az + hw), (x, y - hh + c, az + hw), (x, y - hh, az + hw - c), (x, y - hh, az - hw + c), (x, y - hh + c, az - hw), (x, y + hh - c, az - hw))])
        arms.append(loft(rings))
        bosses.append(drum(0.10, 0.12, (j['from'] + 0.06, 1.43, az), 'z', n=24))
        sy = 1.43 + (ey - 1.43) * (1.94 - j['from']) / (ex - j['from'])
        sockets.append(drum(0.085, 0.04, (1.93, sy, az), 'x', n=16))
    return {'barrel': barrel, 'collars': kit.join(*collars), 'arms': kit.join(*arms), 'bosses': kit.join(*bosses), 'sockets': kit.join(*sockets), 'fairing': fairing}


def side():
    """One (left) side: {node suffix: [(paint, bmesh)]}."""
    wing, tip = [], []
    wing.append(('hull', panel_solid(LEAD_IN, TRAIL_IN, XS_IN, slot=True)))
    root = loft([section(LEAD_IN, TRAIL_IN, x, scale=1.08)[::2] for x in (1.925, 1.985)])
    wing.append(('steel', root))
    seal = loft([section(LEAD_IN, TRAIL_IN, x, scale=0.9)[::2] for x in (5.82, 5.86)])
    wing.append(('steel', seal))
    grid_top = (sorted(set(XS_IN + list(SLOT_X))), TOP_TS)
    top = surface(LEAD_IN, TRAIL_IN, 1)
    sk = shipkit.seamed(top, 3.14, 5.80, 0.04, 0.96, grid=grid_top, panel_size=(0.75, 0.6), seed=5, tones=0.12)
    wing += [('seam', sk['seams']), ('panel', sk['tones'])]
    low = surface(LEAD_IN, TRAIL_IN, -1)
    sl = shipkit.seamed(low, 2.0, 5.80, 0.04, 0.96, grid=(XS_IN, TS), panel_size=(1.1, 0.9), seed=8)
    wing.append(('seam', sl['seams']))
    # two levels of plating mid-chord: a grey under-plate, white plates over it with grey channels between
    wing.append(('plate', plate(LEAD_IN, TRAIL_IN, 1, clipped(3.20, 4.95, 0.30, 0.70, 0.10, 0.05), 0.006)))
    wing.append(('panel', plate(LEAD_IN, TRAIL_IN, 1, [(3.27, 0.33), (3.98, 0.33), (3.98, 0.52), (3.86, 0.67), (3.33, 0.67), (3.27, 0.62)], 0.014)))
    wing.append(('panel', plate(LEAD_IN, TRAIL_IN, 1, [(4.03, 0.33), (4.62, 0.33), (4.62, 0.45), (4.03, 0.45)], 0.014)))
    wing.append(('panel', plate(LEAD_IN, TRAIL_IN, 1, [(4.04, 0.56), (4.03, 0.50), (4.88, 0.50), (4.88, 0.62), (4.80, 0.67), (4.10, 0.67)], 0.014)))
    wing.append(('panel', plate(LEAD_IN, TRAIL_IN, 1, [(4.67, 0.33), (4.88, 0.36), (4.88, 0.45), (4.67, 0.45)], 0.014)))
    wing.append(('panel', plate(LEAD_IN, TRAIL_IN, 1, [(3.2, 0.10), (5.55, 0.12), (5.55, 0.18), (3.2, 0.17)], 0.012)))
    tri = [(5.0, 0.30), (5.70, 0.26), (5.70, 0.62)]
    wing.append(('plate', plate(LEAD_IN, TRAIL_IN, 1, tri, 0.003)))
    wing.append(('panel', frame_ring(LEAD_IN, TRAIL_IN, 1, tri, 0.014, inset=0.72)))
    wing.append(('plate', plate(LEAD_IN, TRAIL_IN, -1, clipped(3.0, 5.5, 0.30, 0.70, 0.12, 0.05), 0.008)))
    for x, z in M.TEETH['at']:
        b, f = fin(x, z)
        wing += [('panel', b), ('plate', f)]
    bed, ribs, lip = comb()
    wing += [('dark', bed), ('steel', ribs), ('lip', lip)]
    rj = root_joint()
    wing += [('steel', rj['barrel']), ('lip', rj['collars']), ('metal', rj['arms']), ('steel', rj['bosses']), ('lip', rj['sockets']), ('hull', rj['fairing'])]
    tip.append(('hull', panel_solid(LEAD_OUT, TRAIL_OUT, XS_OUT)))
    so = shipkit.seamed(surface(LEAD_OUT, TRAIL_OUT, 1), 5.87, 6.58, 0.05, 0.95, grid=(XS_OUT, TOP_TS), panel_size=(0.35, 0.3), seed=11)
    tip.append(('seam', so['seams']))
    tip.append(('gold', spike()))
    tip.append(('lip', loft([section(LEAD_OUT, TRAIL_OUT, x, scale=1.03)[::2] for x in (6.605, 6.635)])))
    return {'wing': wing, 'wingtip': tip}


def build(stand):
    for name, pieces in side().items():
        for paint, bm in pieces:
            other = kit.mirror(kit.copy(bm), 'x')
            stand.add(name + '_l', paint, bm, smooth=30)
            stand.add(name + '_r', paint, other, smooth=30)
