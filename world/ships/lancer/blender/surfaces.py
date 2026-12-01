# The Lancer's flying surfaces as Blender builds them (world/ships/blender/README.md), one part of
# the hull: the two forward-swept wings with their root fairings, root strakes, fixed trailing
# strips, four elevons in shroud gaps with hinge and actuator fairings; the two canards on their
# pivot bosses; the red fin grown out of the spine through a fillet, its rudder, tip fairing and
# white tail lamp; the red cannon pod and banded barrel with a ported muzzle brake at each wing tip
# and its nav lamp; a missile on a rail and a swept pylon under each wing; static wicks.
#
# Frame: the contract's (metres, +z the nose, +y up, the deck at y = 0, +x port). Port is built and
# mirrored for starboard (kit.mirror); the nav lamp's lens is built apart for each side so each
# keeps its own paint. Every moving surface is modelled level at rest on its own node; the page
# turns it about its hinge line (measures.py CANARD_HINGE, ELEVON_HINGES, RUDDER_HINGE).
#
# For the page:
# - The lance badge: both sides of the fin, middle fin_at(0.55, 0.42), 0.62 m square, facing +x
#   and -x: no seams, tones or fittings inside it.
# - NO STEP on each wing root's top: middle x 1.85 (port; -1.85 starboard) at chord share 0.45
#   (wing_at(0.197, 0.45, 1)), 0.46 by 0.11, facing up: clean, no seams.
# - NO STEP on each canard's top: middle canard_at(0.48, 0.45, 1), 0.36 by 0.085, facing up, on
#   the canard's node: clean.
# - Lamps: the port nav lens at LAMPS['port'] (6.16, 1.56, 0.70) facing +x ('lamp_red'), the
#   starboard at (-6.16, 1.56, 0.70) facing -x ('lamp_green'), the tail lamp's lens at
#   LAMPS['tail'] (0, 5.30, -8.86) facing aft ('lamp_white').
# - The main gear wells: the wing roots' undersides are open over WELL_MAIN (x 0.88 to 1.35,
#   z -4.30 to -2.50) for the gear part's tubs.
# - The muzzle of each cannon at (+-5.95, 1.56, 3.90), its bore 6 cm deep.
import math

import bmesh
from mathutils import Vector

import kit
import measures as M
import shipkit

GAP = 0.008                                                       # the shroud gap round every moving surface
LE_T = [0, 0.001, 0.006, 0.02, 0.05, 0.11, 0.2, 0.33, 0.5, 0.7, 1.0]  # chord shares from a leading edge: dense round the nose
LE_S = [0, 0.002, 0.012, 0.04, 0.1, 0.22, 0.4, 0.65, 1.0]             # the same for the canards, smaller
NOSE_T = [0, 0.08, 0.3, 0.65, 1.0]                                    # shares of a hinge nose's radius
SPAN = M.WING['tip'] - M.WING['root']
TIP_WALL = M.CANNON['x'] - M.CANNON['half'] + 0.02                  # the pod's inboard face the wing tip fairs into


def lerp(a, b, k):
    return a + (b - a) * k


def smooth(k):
    c = min(1.0, max(0.0, k))
    return c * c * (3 - 2 * c)


def fillet(d, radius):
    """How far a skin swells to blend into a wall d metres away: radius at the wall, nothing beyond."""
    if d >= radius:
        return 0.0
    return radius * (1 - max(0.0, d) / radius) ** 2


def chord_fade(v):
    """A fillet's share along the chord: round at the leading edge, thinning off at the trailing."""
    return math.sqrt(min(1.0, v / 0.08)) * (1 - 0.7 * smooth((v - 0.85) / 0.15))


###############
# The surfaces as functions: P(u, v, s), s from -1 (the lower or starboard skin) to 1
###############


def wing_p(u, v, s):
    x = lerp(M.WING['root'], M.WING['tip'], u)
    le, te = lerp(M.WING['rootLE'], M.WING['tipLE'], u), lerp(M.WING['rootTE'], M.WING['tipTE'], u)
    z = le + (te - le) * v
    y0 = M.wing_y(x)
    h = lerp(*M.WING['thick'], min(1.0, max(0.0, u))) * M.naca(v) + 0.009 * v ** 3
    if s:
        flank = M.half_at(min(max(z, -8.5), 8.7), y0)
        h += fillet(x - flank, 0.22 if s > 0 else 0.09) * chord_fade(v)
        h += min(0.15, fillet(TIP_WALL - x, 0.30)) * smooth((0.88 - z) / 0.30)  # the tip fillet into the cannon pod
    a = M.WING['anhedral']
    return Vector((x + math.sin(a) * h * s, y0 + math.cos(a) * h * s, z))


def wing_chord(u):
    return lerp(M.WING['rootLE'], M.WING['tipLE'], u) - lerp(M.WING['rootTE'], M.WING['tipTE'], u)


def canard_p(u, v, s):
    c = M.CANARD
    x = lerp(c['root'], c['tip'], u)
    le, te = lerp(c['rootLE'], c['tipLE'], u), lerp(c['rootTE'], c['tipTE'], u)
    h = lerp(*c['thick'], min(1.0, max(0.0, u))) * M.naca(v) + 0.002 * v ** 3
    d = c['dihedral']
    return Vector((x - math.sin(d) * h * s, c['y'] + (x - c['root']) * math.tan(d) + math.cos(d) * h * s, le + (te - le) * v))


def fin_p(u, v, s):
    f = M.FIN
    ry, ty = lerp(f['rootLE'][1], f['rootTE'][1], v), lerp(f['tipLE'][1], f['tipTE'][1], v)
    rz, tz = lerp(f['rootLE'][0], f['rootTE'][0], v), lerp(f['tipLE'][0], f['tipTE'][0], v)
    y, z = lerp(ry, ty, u), lerp(rz, tz, u)
    h = lerp(*f['thick'], min(1.0, max(0.0, u))) * M.naca(v) + 0.006 * v ** 3
    if s:
        h += fillet(y - ry, 0.08) * chord_fade(v)
    return Vector((h * s, y, z))


def fin_chord(u):
    return (fin_p(u, 0, 0) - fin_p(u, 1, 0)).length


def half(P, u, v):
    return (P(u, v, 1) - P(u, v, 0)).length


###############
# Solids
###############


def loft(rings):
    """A closed solid through rings of points (each a closed loop, all of one count), capped at both ends."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(rings[0])
    for a, b in zip(vs, vs[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bm.faces.new(vs[0])
    bm.faces.new(list(reversed(vs[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def foil(P, us, lo, hi, front='le', cells=6, scale=1.0, chord=None, le=None):
    """A closed aerofoil solid between span shares us, chord shares lo(u) to hi(u): from a leading
    edge ('le'), a round hinge nose ('round', its radius the skin's half-thickness there) or a cut
    face ('flat')."""
    rings = []
    for u in us:
        a, b = lo(u), hi(u)
        if front == 'le':
            vs = [a + (b - a) * t for t in (le or LE_T)]
            fs = [1.0] * len(vs)
        elif front == 'round':
            rs = half(P, u, a) / chord(u)
            vs = [a + rs * t for t in NOSE_T] + [a + rs + (b - a - rs) * k / cells for k in range(1, cells + 1)]
            fs = [math.sqrt(max(0.0, 1 - (1 - min(1.0, (v - a) / rs)) ** 2)) for v in vs]
        else:
            vs = [a + (b - a) * k / cells for k in range(cells + 1)]
            fs = [1.0] * len(vs)
        up = [P(u, v, f * scale) for v, f in zip(vs, fs)]
        dn = [P(u, v, -f * scale) for v, f in zip(vs, fs)]
        if front == 'flat':
            rings.append(up + list(reversed(dn)))
        else:
            rings.append([P(u, a, 0)] + up[1:] + list(reversed(dn[1:])))
    return loft(rings)


def lathe_z(profile, segments, at=(0, 0, 0)):
    """A solid turned round an axis along z: profile of (radius, z) from the aft pole to the fore."""
    bm = kit.lathe(profile, segments)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    shipkit.aim(bm, '+z')
    return kit.move(bm, at[0], at[1], at[2])


def teardrop(length, r, segments, at, aft=0.62, squash=(1.0, 1.0), fine=True):
    """A slim faired blister along z, blunt ahead and tapering aft, its middle at at."""
    if fine:
        prof = [(0, -length * aft), (r * 0.30, -length * aft * 0.80), (r * 0.70, -length * aft * 0.45), (r, -length * 0.06),
                (r * 0.85, length * (1 - aft) * 0.55), (r * 0.45, length * (1 - aft) * 0.88), (0, length * (1 - aft))]
    else:
        prof = [(0, -length * aft), (r * 0.55, -length * aft * 0.6), (r, -length * 0.04), (r * 0.7, length * (1 - aft) * 0.65), (0, length * (1 - aft))]
    bm = lathe_z(prof, segments)
    kit.scale(bm, squash[0], squash[1], 1.0)
    return kit.move(bm, *at)


def strip_on(surf, line, fixed, along_u, half_w, lift):
    """A thin ribbon lift over a surface along a line of u (or v) values: its top only."""
    bm = bmesh.new()
    pts = [(surf(t, fixed, 0.0), surf(t, fixed, lift)) if along_u else (surf(fixed, t, 0.0), surf(fixed, t, lift)) for t in line]
    rows = []
    for i, (p, q) in enumerate(pts):
        ahead = pts[min(i + 1, len(pts) - 1)][0] - pts[max(i - 1, 0)][0]
        n = (q - p).normalized()
        side = n.cross(ahead).normalized() * half_w
        rows.append((bm.verts.new(q + side), bm.verts.new(q - side)))
    for (a, b), (c, d) in zip(rows, rows[1:]):
        bm.faces.new((a, b, d, c))
    return bm


def surface(P, s, vmap, sign_axis):
    """P's skin on side s as shipkit.seamed() takes it: u the span share, w 0..1 over vmap(u, w)."""
    def at(u, w, off):
        v = vmap(u, w)
        p = P(u, v, s)
        if not off:
            return p
        du = P(u + 1e-4, vmap(u + 1e-4, w), s) - P(u - 1e-4, vmap(u - 1e-4, w), s)
        dv = P(u, vmap(u, w + 1e-4), s) - P(u, vmap(u, w - 1e-4), s)
        n = du.cross(dv).normalized()
        if n[sign_axis] * s < 0:
            n = -n
        return p + n * off
    return at


def clear(bm, inside):
    """Takes out the faces whose middle lies where inside(point) holds."""
    gone = [f for f in bm.faces if inside(f.calc_center_median())]
    if gone:
        bmesh.ops.delete(bm, geom=gone, context='FACES')
    return bm


def flip(bm):
    return kit.mirror(kit.copy(bm))


def pair(stand, nodes, paint, bm, smooth_deg=35):
    """The port shape on nodes[0] and its mirror on nodes[1]."""
    if not len(bm.faces):
        return
    other = flip(bm)
    stand.add(nodes[0], paint, bm, smooth=smooth_deg)
    stand.add(nodes[1], paint, other, smooth=smooth_deg)


###############
# The wing
###############

U_ROOT = (0.80 - M.WING['root']) / SPAN
U_TIP = (5.86 - M.WING['root']) / SPAN
WING_US = [(x - M.WING['root']) / SPAN for x in (0.80, 0.95, 1.03, 1.12, 1.22, 1.35, 2.60, 3.85, 5.50, 5.66, 5.86)]


def hinge_v(u):
    return M.wing_hinge(min(1.0, max(0.0, u)))


def box_rear(u):
    """The chord share of the wing box's closed rear face: the hinge nose's radius and the gap ahead of the hinge."""
    vh = hinge_v(u)
    return vh - (half(wing_p, u, vh) + GAP) / wing_chord(u)


def nose_v(u):
    vh = hinge_v(u)
    return vh - half(wing_p, u, vh) / wing_chord(u)


def no_step_wing(p):
    u = (abs(p.x) - M.WING['root']) / SPAN
    le, te = lerp(M.WING['rootLE'], M.WING['tipLE'], u), lerp(M.WING['rootTE'], M.WING['tipTE'], u)
    zc = le + (te - le) * M.LIVERY['no_step_wing'][2]
    return abs(abs(p.x) - M.LIVERY['no_step_wing'][1]) < 0.30 and abs(p.z - zc) < 0.22


COWL_FLANK = [(1.50, 0.20), (1.30, -0.50), (1.11, -1.10), (0.99, -1.60)]  # (x, z) of the cowl's flank at the chord plane


def wing_le_z(x):
    return lerp(M.WING['rootLE'], M.WING['tipLE'], (x - M.WING['root']) / SPAN)


def strake():
    """The root strake as one foil with the wing: a thin blade, its edge rounded and sharp in plan,
    running from the cowl's flank out to the wing's leading edge and thickening into the wing's nose."""
    (ax, az), (bx, bz), _ = M.STRAKE
    rings = []
    for x in (1.06, 1.24, 1.42, 1.58, 1.74, 1.86, 1.93):
        if x >= ax:
            z0 = lerp(az, bz, (x - ax) / (bx - ax))
        else:
            k = next(i for i in range(3) if COWL_FLANK[i + 1][0] <= x)
            (x1, z1), (x2, z2) = COWL_FLANK[k], COWL_FLANK[k + 1]
            z0 = lerp(z1, z2, (x1 - x) / (x1 - x2)) + 0.10          # inside the cowl
        u = (x - M.WING['root']) / SPAN
        zw = wing_le_z(x)
        chord = wing_chord(u)
        up, dn = [], []
        for t in (0.03, 0.12, 0.30, 0.60, 1.0, 1.4, 2.0):
            z = z0 + (zw - z0) * t if t <= 1.0 else zw - (t - 1.0) * 0.22
            if t <= 1.0:
                hu = hl = 0.006 + 0.026 * math.sqrt(t)
            else:
                v = (zw - z) / chord
                hu = max(0.032, 0.92 * (wing_p(u, v, 1) - wing_p(u, v, 0)).length)
                hl = max(0.032, 0.92 * (wing_p(u, v, -1) - wing_p(u, v, 0)).length)
            y = M.wing_y(x)
            up.append(Vector((x, y + hu, z)))
            dn.append(Vector((x, y - hl, z)))
        rings.append([Vector((x, M.wing_y(x), z0 + 0.004))] + up + list(reversed(dn)))
    return loft(rings)


def build_wing(stand):
    box = foil(wing_p, WING_US, lambda u: 0.0, box_rear, 'le')
    w = M.WELL_MAIN
    for co, no in (((0, 0, w['z0']), (0, 0, 1)), ((0, 0, w['z1']), (0, 0, 1)), ((w['x1'], 0, 0), (1, 0, 0))):
        geom = bm_geom(box)
        bmesh.ops.bisect_plane(box, geom=geom, plane_co=co, plane_no=no)
    clear(box, lambda c: c.x < w['x1'] - 1e-4 and w['z0'] + 1e-4 < c.z < w['z1'] - 1e-4 and (c.y < M.wing_y(c.x) - 0.01 or c.x < M.WING['root']))  # the root cap too: seen from the well it shows its back
    pair(stand, ('body', 'body'), 'hull', box, 50)

    strips = [(U_ROOT, M.ELEVONS[0][0]), (M.ELEVONS[0][1], M.ELEVONS[1][0]), (M.ELEVONS[1][1], U_TIP)]
    for u0, u1 in strips:
        n = 3 if u1 > 0.97 else 2
        us = [lerp(u0, u1, k / n) for k in range(n + 1)]
        pair(stand, ('body', 'body'), 'hull', foil(wing_p, us, box_rear, lambda u: 1.0, 'flat', cells=2), 50)

    gu = GAP / SPAN
    for i, (e0, e1) in enumerate(M.ELEVONS):
        us = [lerp(e0 + gu, e1 - gu, k / 3) for k in range(4)]
        el = foil(wing_p, us, nose_v, lambda u: 1.0, 'round', cells=3, chord=wing_chord)
        pair(stand, ('elevon_l_%s' % ('in', 'out')[i], 'elevon_r_%s' % ('in', 'out')[i]), 'plate', el, 50)
        cove = foil(wing_p, [lerp(e0, e1, k / 4) for k in range(5)], lambda u: box_rear(u) - 0.004 / wing_chord(u),
                    lambda u: box_rear(u) + 0.004 / wing_chord(u), 'flat', cells=1, scale=0.86)
        pair(stand, ('body', 'body'), 'seam', cove, 50)
        for k in (0.12, 0.5, 0.88):                       # hinge fairings under the hinge line
            u = lerp(e0, e1, k)
            p = wing_p(u, hinge_v(u), -1)
            pair(stand, ('body', 'body'), 'plate', teardrop(0.30, 0.026, 6, (p.x, p.y + 0.008, p.z + 0.02), aft=0.45, squash=(0.8, 1.0), fine=False))
        u = lerp(e0, e1, 0.5)                             # the actuator fairing at the elevon's middle
        p = wing_p(u, hinge_v(u) - 0.18 / wing_chord(u), -1)
        pair(stand, ('body', 'body'), 'plate', teardrop(0.78, 0.048, 6, (p.x, p.y + 0.012, p.z - 0.10), aft=0.55, squash=(0.75, 1.0), fine=False))

    pair(stand, ('body', 'body'), 'hull', strake(), 50)

    def vmap(u, w):
        return w * box_rear(u)
    for s in (1, -1):
        surf = surface(wing_p, s, vmap, 1)
        sk = shipkit.seamed(surf, 0.08, 0.985, 0.03, 0.97, panel_size=(1.5, 1.2) if s > 0 else (2.4, 2.0), seed=11 if s > 0 else 12, tones=0.0,
                            rivets=(lambda p: abs(p.x) < 1.22) if s > 0 else None)
        spar_w = 0.35
        line = [lerp(0.08, 0.985, k / 24) for k in range(25)]
        sk['seams'] = kit.join(sk['seams'], strip_on(surf, line, spar_w / max(1e-6, 1.0), True, 0.0035, 0.0025))
        for role, paint in (('seams', 'seam'), ('tones', 'plate'), ('rivets', 'metal')):
            bm = sk[role]
            if s > 0:
                clear(bm, no_step_wing)
            clear(bm, lambda c: M.WELL_MAIN['x0'] < abs(c.x) < M.WELL_MAIN['x1'] + 0.05 and M.WELL_MAIN['z0'] - 0.05 < c.z < M.WELL_MAIN['z1'] + 0.05)
            pair(stand, ('body', 'body'), paint, bm)

    wicks = bmesh.new()                                   # static wicks off the trailing tip
    for u in (0.955, 0.975, 0.995):
        p = wing_p(u, 1.0, 0)
        kit.join(wicks, shipkit.beam(p + Vector((0, 0, 0.03)), p + Vector((0.02, 0, -0.13)), 0.004, segments=4))
    tail = Vector((M.CANNON['x'], M.CANNON['y'] - 0.06, M.CANNON['pod'][0] + 0.12))
    kit.join(wicks, shipkit.beam(tail, tail + Vector((0.0, -0.02, -0.16)), 0.004, segments=4))
    pair(stand, ('body', 'body'), 'metal', wicks)


def bm_geom(bm):
    return list(bm.verts) + list(bm.edges) + list(bm.faces)


###############
# The fin and the rudder
###############

FIN_US = [-0.012, 0.0, 0.012, 0.03, 0.06, 0.12, 0.3, 0.55, 0.8, 1.0]
FIN_V = 1 - M.FIN['rudder']


def fin_rear(u):
    return FIN_V - (half(fin_p, u, FIN_V) + GAP) / fin_chord(u)


def fin_nose(u):
    return FIN_V - half(fin_p, u, FIN_V) / fin_chord(u)


def build_fin(stand):
    stand.add('body', 'accent', foil(fin_p, FIN_US, lambda u: 0.0, fin_rear, 'le'), smooth=50)
    for u0, u1 in ((-0.012, M.RUDDER[0]), (M.RUDDER[1], 1.0)):
        us = [lerp(u0, u1, k / 2) for k in range(3)] if u0 < 0 else [u0, u1]
        if u0 < 0:
            us = [-0.012, 0.0, 0.018, 0.05, u1]
        stand.add('body', 'accent', foil(fin_p, us, fin_rear, lambda u: 1.0, 'flat', cells=2), smooth=50)
    h = M.FIN['tipLE'][1] - M.FIN['rootLE'][1]
    gu = GAP / h
    us = [lerp(M.RUDDER[0] + gu, M.RUDDER[1] - gu, k / 3) for k in range(4)]
    stand.add('rudder', 'accent', foil(fin_p, us, fin_nose, lambda u: 1.0, 'round', cells=3, chord=fin_chord), smooth=50)
    rs = [lerp(M.RUDDER[0], M.RUDDER[1], k / 4) for k in range(5)]
    stand.add('body', 'accent_seam', foil(fin_p, rs, lambda u: fin_rear(u) - 0.004 / fin_chord(u), lambda u: fin_rear(u) + 0.004 / fin_chord(u), 'flat', cells=1, scale=0.86), smooth=50)

    a, b = Vector(M.RUDDER_HINGE[0]), Vector(M.RUDDER_HINGE[1])
    knuckles = bmesh.new()                                # hinge knuckles seen in the rudder's gap
    for k in (0.12, 0.5, 0.88):
        p = a.lerp(b, k)
        u = lerp(M.RUDDER[0], M.RUDDER[1], k)
        r = half(fin_p, u, FIN_V) * 0.7
        kit.join(knuckles, shipkit.beam(p - (b - a).normalized() * 0.04, p + (b - a).normalized() * 0.04, r, segments=6))
    stand.add('body', 'metal', knuckles)

    y, z0, z1 = M.FIN_TIP                                 # the tip fairing: a slim pod along the tip
    r = 0.06                                              # today's rod: centred on y, its top at 5.64
    prof = [(0, z0), (0.024, z0 + 0.05), (0.048, z0 + 0.24), (r, z0 + 0.55), (r, z1 - 0.40), (0.041, z1 - 0.10), (0, z1)]
    stand.add('body', 'plate', lathe_z(prof, 16, (0, y, 0)))

    lx, ly, lz = M.LAMPS['tail']                          # the tail lamp: a dark fairing and a lens
    stand.add('body', 'dark', teardrop(0.20, 0.034, 8, (0, ly, lz + 0.085), aft=0.40, squash=(0.8, 1.0)))
    stand.add('body', 'lamp_white', kit.ball(0.022, at=(lx, ly, lz + 0.004), segments=8, rings=4, squash=(1, 1, 1.15)))

    def vmap(u, w):
        return w * fin_rear(u)
    bu, bv = M.LIVERY['badge'][1], M.LIVERY['badge'][2]
    centre = fin_p(bu, bv, 0)
    side = M.LIVERY['badge'][3] / 2 + 0.05
    surf = surface(fin_p, 1, vmap, 0)
    sk = shipkit.seamed(surf, 0.04, 0.985, 0.03, 0.97, panel_size=(0.9, 0.9), seed=21, rivets=lambda p: p.y < 3.22)
    for role, paint in (('seams', 'accent_seam'), ('rivets', 'metal')):
        bm = clear(sk[role], lambda c: abs(c.y - centre.y) < side and abs(c.z - centre.z) < side)
        if len(bm.faces):
            other = flip(bm)
            stand.add('body', paint, bm)
            stand.add('body', paint, other)

    wicks = bmesh.new()
    for u in (0.93, 0.97):
        p = fin_p(u, 1.0, 0)
        kit.join(wicks, shipkit.beam(p + Vector((0, 0.02, 0.03)), p + Vector((0, 0.04, -0.14)), 0.004, segments=4))
    stand.add('body', 'metal', wicks)


###############
# The canards
###############


def build_canards(stand):
    us = [(0.97 - M.CANARD['root']) / (M.CANARD['tip'] - M.CANARD['root']), 0.0, 0.33, 0.67, 1.0]
    blade = foil(canard_p, us, lambda u: 0.0, lambda u: 1.0, 'le', le=LE_S)
    pair(stand, ('canard_l', 'canard_r'), 'plate', blade, 50)
    hx, hy, hz = M.CANARD_HINGE[0]
    boss = kit.lathe([(0, -0.03), (0.060, -0.03), (0.060, 0.06), (0.050, 0.072), (0, 0.072)], 16)  # the pivot boss, its axis the hinge line
    bmesh.ops.recalc_face_normals(boss, faces=boss.faces)
    shipkit.aim(boss, '+x')
    pair(stand, ('body', 'body'), 'dark', kit.move(boss, hx, hy, hz))
    ring = kit.lathe([(0, -0.14), (0.125, -0.14), (0.118, -0.06), (0.090, -0.015), (0.074, 0.0), (0, 0.0)], 16)  # the fairing collar it turns in
    bmesh.ops.recalc_face_normals(ring, faces=ring.faces)
    shipkit.aim(ring, '+x')
    pair(stand, ('body', 'body'), 'plate', kit.move(ring, hx, hy - 0.01, hz))


###############
# The cannon and the nav lamps
###############


def pod_ring(z, hw, n, segments=24):
    cx, cy = M.CANNON['x'], M.CANNON['y']
    pts = []
    for j in range(segments):
        a = math.tau * j / segments
        x, y = kit.superpoint(hw, hw, a, n)
        pts.append(Vector((cx + x, cy + y, z)))
    return pts


def build_cannon(stand):
    c = M.CANNON
    hw = c['half']
    rows = [(-0.90, 0.035, 2.2), (-0.66, 0.15, 3.2), (-0.30, hw, 4.0),
            (0.64, hw, 4.0), (0.80, 0.165, 3.0), (0.90, 0.105, 2.0)]
    pod = loft([pod_ring(z, w, n) for z, w, n in rows])
    pair(stand, ('body', 'body'), 'accent', pod, 40)


    x, y = c['x'], c['y']
    collar = lathe_z([(0, 0.84), (0.110, 0.84), (0.110, 0.995), (0, 1.03)], 24, (x, y, 0))
    pair(stand, ('body', 'body'), 'dark', collar)
    r = c['r']
    b0, b1 = c['barrel']
    m0 = b1 - c['brake']
    barrel = lathe_z([(0, 1.0), (r, 1.0), (r, 1.62), (r - 0.008, 1.64), (r - 0.008, m0 + 0.01), (0, m0 + 0.01)], 24, (x, y, 0))
    bands = bmesh.new()                                   # two clamp bands, proud of the barrel
    for zb in (1.66, 2.85):
        kit.join(bands, lathe_z([(0, zb), (r + 0.006, zb), (r + 0.006, zb + 0.06), (0, zb + 0.06)], 24, (x, y, 0)))
    pair(stand, ('body', 'body'), 'dark', bands)
    pair(stand, ('body', 'body'), 'gun', barrel)
    rb = 0.095
    brake = lathe_z([(0, m0), (rb, m0 + 0.004), (rb, b1 - 0.008), (rb - 0.008, b1), (0.042, b1),
                     (0.042, b1 - 0.06), (0, b1 - 0.06)], 24, (x, y, 0))
    for zc in (m0 + 0.075, m0 + 0.165):                  # the ports, cut right through both sides
        brake = kit.carve(brake, kit.box(0.40, 0.052, 0.058, at=(x, y, zc), bevel=0.004))
    pair(stand, ('body', 'body'), 'gun', brake)
    plug = lathe_z([(0, b1 - 0.06), (0.044, b1 - 0.06), (0.044, b1 - 0.04), (0, b1 - 0.04)], 12, (x, y, 0))
    pair(stand, ('body', 'body'), 'dark', plug)

    lx, ly, lz = M.LAMPS['port']                          # the nav lamps: a flush teardrop lens on each pod's outer face
    for side, paint in ((1, 'lamp_red'), (-1, 'lamp_green')):
        lens = teardrop(0.13, 0.03, 8, (side * (lx - 0.02), ly, lz), aft=0.6, squash=(0.6, 1.0), fine=False)
        stand.add('body', paint, lens)


###############
# The stores
###############


def fin_blade(z0, z1, z2, z3, span, at_r, t):
    """A cruciform fin standing out along +y: root chord z0..z1 at radius at_r, tip chord z2..z3,
    a diamond section t thick at the root thinning to a third at the tip."""
    root = [Vector((0, at_r - 0.01, z1)), Vector((t / 2, at_r - 0.01, (z0 + z1) / 2)), Vector((0, at_r - 0.01, z0)), Vector((-t / 2, at_r - 0.01, (z0 + z1) / 2))]
    tip = [Vector((0, at_r + span, z3)), Vector((t / 6, at_r + span, (z2 + z3) / 2)), Vector((0, at_r + span, z2)), Vector((-t / 6, at_r + span, (z2 + z3) / 2))]
    return loft([root, tip])


def lens(y, z0, z1, w, sink=None):
    """A pylon's horizontal section at height y: a lens z1 (ahead) to z0 (aft), w thick, a fine trailing edge."""
    pts = [(0.0, z1)]
    for t, k in ((0.10, 0.75), (0.35, 1.0), (0.70, 0.75)):
        pts.append((w / 2 * k, z1 + (z0 - z1) * t))
    pts.append((0.004, z0))
    ring = pts + [(-a, b) for a, b in reversed(pts[1:])]
    return [Vector((a, y if sink is None else sink(b), b)) for a, b in ring]


def build_stores(stand):
    s = M.STORES
    x, y, zc, L, r = s['x'], s['y'], s['z'], s['long'], s['r']
    za, zf = zc - L / 2, zc + L / 2
    body = lathe_z([(0, za), (r * 0.72, za), (r * 0.95, za + 0.04), (r, za + 0.10), (r, zf - 0.34), (0, zf - 0.34)], 20, (x, y, 0))
    pair(stand, ('body', 'body'), 'store', body)
    seeker = lathe_z([(0, zf - 0.35), (r * 0.995, zf - 0.35), (r * 0.93, zf - 0.22), (r * 0.74, zf - 0.11), (r * 0.42, zf - 0.03), (0, zf)], 16, (x, y, 0))
    pair(stand, ('body', 'body'), 'dark', seeker)
    fins = bmesh.new()
    for k in range(4):
        aft = fin_blade(za + 0.02, za + 0.36, za + 0.03, za + 0.16, 0.14, r, 0.022)
        mid = fin_blade(zc - 0.05, zc + 0.36, zc - 0.03, zc + 0.08, 0.07, r, 0.016)
        for f in (aft, mid):
            kit.turn(f, 'z', 45 + 90 * k)
            kit.move(f, x, y, 0)
            kit.join(fins, f)
    pair(stand, ('body', 'body'), 'store', fins, 30)
    rail_y = y + r + 0.022
    rail = kit.box(0.07, 0.04, 2.3, at=(x, rail_y, zc + 0.15), bevel=0.008)
    pair(stand, ('body', 'body'), 'dark', rail)
    u = (x - M.WING['root']) / SPAN
    chord, le = wing_chord(u), lerp(M.WING['rootLE'], M.WING['tipLE'], u)

    def under(z):                                         # 2 cm into the wing's underside
        return wing_p(u, (le - z) / chord, -1).y + 0.02
    zt = le - (hinge_v(u) - 0.06) * chord                 # the pylon stops short of the elevons' hinge
    pylon = loft([lens(rail_y + 0.01, zc - 0.85, zc + 1.00, 0.075),
                  lens((rail_y + under(zc)) / 2, zc - 0.85, zc + 0.88, 0.080),
                  lens(0, max(zt, zc - 0.85), zc + 0.75, 0.085, sink=under)])
    kit.move(pylon, x, 0, 0)
    pair(stand, ('body', 'body'), 'hull', pylon, 50)
    braces = bmesh.new()                                  # sway braces: a strut and a pad each side, fore and aft
    for dz in (-0.55, 0.55):
        for sx in (-1, 1):
            a = Vector((x + sx * 0.03, rail_y + 0.01, zc + 0.15 + dz))
            b = Vector((x + sx * r * 0.80, y + r * 0.62, zc + 0.15 + dz))
            kit.join(braces, shipkit.beam(a, b, 0.010, segments=3))
    pair(stand, ('body', 'body'), 'dark', braces)


def build(stand):
    build_wing(stand)
    build_fin(stand)
    build_canards(stand)
    build_cannon(stand)
    build_stores(stand)
