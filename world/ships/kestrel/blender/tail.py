# The Kestrel's tail as Blender builds it (node 'body'): on each side the engine trunk running aft
# from the wing glove's joint (measures.POD_JOINT) under the cargo door's sill and rising into the
# round nacelle, one smooth lofted skin cut along its own facet lines into the white upper half,
# the black heat tiles below (grout seams), a flush 4 cm band with a fastener row over the glove's
# joint, a band joint at the nacelle's section line and a heat-stained ring ahead of the nozzle;
# hairline panel seams on the white; a latched cowl door, a cooling grille on top, a drain mast
# under it, a fire-bottle disc, an aft access door; the nozzle itself (a bolted flange with
# actuator lugs, twelve overlapping heat-stained petals held by a hoop, a sooty bell from the exit
# lip to the throat, a sooty duct running on a metre forward to a soot-black turbine cone); and the
# two canted fins (orange) with a rounded white root fillet into the hump, a rudder in a 1.2 cm gap
# on three hinges, a trim tab outlined in it, a tip cap, static wicks, and on the +x fin a lamp
# housing at the tip (the lens is the page's). Built on +x, mirrored to -x.
#
# Frame: metres, +z the nose, +y up, the deck at y = 0, +x the ship's own left (measures.py).
#
# For the page:
# - beware: each nacelle's outer side, x 1.6 .. 1.8, y 1.90 .. 2.30, z -6.40 .. -5.60, facing +-x:
#   the smooth white skin, no fittings; at most a hairline seam 7 mm wide, 2.5 mm proud.
# - fins: both faces from the leading edge to the hinge line (68 % of the chord), up 0.15 .. 1.70
#   along the span, plain orange aerofoil; the registration outside (facing +-x canted 20 degrees
#   up), the operator inside.
# - points: nozzle exits at (+-1.30, 2.05, -7.05), exit radius 0.42 (the lip's inside), throat
#   0.24 at z -6.50, a soot-black turbine cone in the duct 0.80 .. 1.06 ahead of the throat; the
#   fin tip lamp housing on the +x fin at fin_point(+1, 0, 1.80, LE(1.80) - 0.03), its lens face
#   looking forward (+z).
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
PIECES = {}                                                  # paint: [bmesh], built on +x
ONLY_PLUS = {}                                               # paint: [bmesh] that stay on +x alone
S = M.pod_stations(-6.5, M.POD_JOINT)                        # the trunk's and nacelle's rings, +x
SKIN = shipkit.on_fuselage(S)                                # u from the top toward +x, v = z
CX, CY = M.NACELLE['x'], M.NACELLE['y']
Z_ROOT = -6.50                                               # the nozzle's root
Z_EXIT = M.NACELLE['z1']                                     # the exit, exactly
LONG = Z_ROOT - Z_EXIT                                       # 0.55


def put(paint, *shapes, plus_only=False):
    into = ONLY_PLUS if plus_only else PIECES
    into.setdefault(paint, []).extend(s for s in shapes if s is not None and len(s.verts))


def put_all(roles, shapes):
    for role, bm in shapes.items():
        put(roles[role], bm)


def loft_rings(rings):
    """A closed solid through rings of points (each the same count), both ends capped."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(rings[0])
    for a, b in zip(vs, vs[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bm.faces.new(list(reversed(vs[0])))
    bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def normal_at(u, z):
    p = SKIN(u, z, 0.0)
    return (SKIN(u, z, 0.05) - p).normalized()


def band(z0, z1, off, segments=24, sink=0.02):
    """A ring round the pod from z0 to z1 (z0 < z1) standing off proud, its edges chamfered."""
    ch = min(0.004, off * 0.6, (z1 - z0) * 0.25)
    rows = [(z0, -sink), (z0, off - ch), (z0 + ch, off), (z1 - ch, off), (z1, off - ch), (z1, -sink)]
    bm = bmesh.new()
    rings = []
    for z, o in rows:
        s = shipkit.station_at(S, z)
        rings.append([bm.verts.new(shipkit.section_point(s, TAU * j / segments, o)) for j in range(segments)])
    for a, b in zip(rings, rings[1:] + rings[:1]):
        for j in range(segments):
            k = (j + 1) % segments
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def fasteners(z, u0, u1, count, off, size=0.011):
    heads = []
    for i in range(count):
        u = u0 + (u1 - u0) * (i + 0.5) / count
        heads.append(shipkit.place(kit.box(size, size, size * 0.9, bevel=0.0), SKIN(u, z, off), normal_at(u, z), up=(0, 0, 1)))
    return kit.join(*heads)


# ---------------------------------------------------------------------------------------------
# Trunk and nacelle.

SEG = 24                                                     # the skin's sides
RING = 0.55                                                  # its rings' spacing along z
Z_HEAT = -6.30                                               # the heat-stained ring ahead of the nozzle: the skin aft of here
Z_BAND = M.POD_JOINT - 0.04                                  # the 4 cm band over the glove's joint: the skin forward of here
LINES = S + [dict(shipkit.station_at(S, z), z=z) for z in (Z_HEAT, -5.22, -5.18, Z_BAND)]   # the skin's stations: a ring on each edge
U_TILE = (1.86, 3.95)                                        # the underside's tiles, u from the top toward +x


def skin_split():
    """The trunk and nacelle as one smooth lofted skin, cut along its own facet lines into the
    white upper half and the black-tiled underside: {'hull', 'shield'}, together a closed solid."""
    whole = shipkit.fuselage(LINES, segments=SEG, ring=RING)

    def paint_of(f):
        c = f.calc_center_median()
        if c.z < Z_HEAT:
            return 'heat'
        if c.z > Z_BAND or -5.22 < c.z < -5.18:
            return 'plate'
        s = shipkit.station_at(S, c.z)
        u = math.atan2(c.x - s['cx'], c.y - s['cy']) % TAU
        return 'shield' if U_TILE[0] <= u <= U_TILE[1] and len(f.verts) == 4 else 'hull'

    # the aft end cap would stand across the throat and hide the duct: it goes; the nozzle's
    # flange, bell and petals close the skin there
    bmesh.ops.delete(whole, geom=[f for f in whole.faces if len(f.verts) > 4 and f.calc_center_median().z < Z_ROOT + 0.01], context='FACES')
    out = {}
    for paint in ('hull', 'shield', 'heat', 'plate'):
        bm = kit.copy(whole)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if paint_of(f) != paint], context='FACES')
        out[paint] = bm
    return out


def pod():
    for paint, bm in skin_split().items():
        put(paint, bm)
    grid = shipkit.fuselage_lines(LINES, SEG, RING)
    top = shipkit.seamed(SKIN, -1.05, U_TILE[0], Z_HEAT, Z_BAND, grid=grid, panel_size=(0.95, 1.15), seed=31)
    put('plate', top['seams'])
    tiles = shipkit.seamed(SKIN, U_TILE[0], U_TILE[1], Z_HEAT, Z_BAND, grid=grid, panel_size=(0.75, 0.75), width=0.010, seed=33)
    put('grout', tiles['seams'])
    # the aft access door above the BEWARE field, grey, nearly flush, its fasteners round the edge
    put('plate', shipkit.panel(SKIN, 0.48, 1.08, -6.12, -5.42, depth=0.003, sink=0.02, nu=3, nv=1))

    # the band over the glove's joint (4 cm) with its fastener row, and the nacelle's band joint
    put('metal', fasteners(M.POD_JOINT - 0.02, 0.35, 3.70, 5, 0.004))
    # the heat-stained ring ahead of the nozzle

    # the cowl door on the nacelle's outer flank, latches along its lower edge
    put('plate', shipkit.panel(SKIN, 0.62, 1.80, -5.12, -4.10, depth=0.004, sink=0.03, nu=4, nv=1))
    for z in (-4.32, -4.61, -4.90):
        put('metal', shipkit.place(kit.box(0.05, 0.022, 0.016, bevel=0.0), SKIN(1.74, z, 0.004), normal_at(1.74, z), up=(0, 0, 1)))
    put('metal', shipkit.place(kit.cylinder(0.009, 0.62, axis='y', segments=6, bevel=0.002), SKIN(0.66, -4.61, 0.005), normal_at(0.66, -4.61), up=(0, 0, 1)))

    # the cooling grille on top, the drain mast under it
    zg = -4.80
    g = shipkit.grille(0.17, 0.38, slats=3, tilt=40)
    put_all({'frame': 'metal', 'slats': 'metal', 'back': 'dark'}, shipkit.place_all(g, SKIN(0.12, zg, 0.004), normal_at(0.12, zg), up=(0, 0, 1)))
    foot = SKIN(math.pi, -4.95, 0.0)
    put('metal', shipkit.beam(foot + Vector((0, 0.02, 0)), foot + Vector((0, -0.12, -0.07)), 0.012, square=True))

    # the fire-bottle disc on the trunk
    put('yellow', shipkit.place(kit.cylinder(0.042, 0.016, axis='z', segments=8, bevel=0.0), SKIN(1.45, -3.05, 0.006), normal_at(1.45, -3.05)))


# ---------------------------------------------------------------------------------------------
# The nozzle, built round the y axis (y = 0 the root, y = LONG the exit), then turned to -z.

def nozzle():
    seg, lip = 24, 24                                        # the hoops' and flange's rings; the lip's and the bell's
    re, rt = M.NOZZLE['r'], M.NOZZLE['throat']
    parts = {}
    # the bell's soot: lip inside at the exit narrowing to the throat, then the duct on past it to a
    # dark turbine cone a diameter inside the exit
    bell = kit.lathe([(0.30, 0.0), (0.446, LONG - 0.004), (re, LONG), (0.360, 0.32), (0.285, 0.13), (rt, 0.0)], lip, closed=True)
    duct = kit.lathe([(0.0, -1.15), (0.30, -1.15), (0.30, 0.005), (rt - 0.004, 0.005), (0.215, -0.95), (0.10, -0.88), (0.0, -0.80)], 12)
    parts['soot'] = kit.join(bell, duct)
    # the lip at the exit, its inside exactly at the exit radius, and a sooty band on the last 10 cm
    # twelve petals, alternately under and over their neighbours, each curved across, a hoop round them
    petals = []
    n = M.NOZZLE['petals']
    for k in range(n):
        over = k % 2
        r0 = 0.466 + 0.006 * over
        surf = (lambda r0: lambda u, v, off: Vector((math.sin(u) * (r0 - 0.020 * v / LONG + off), v, math.cos(u) * (r0 - 0.020 * v / LONG + off))))(r0)
        a = TAU * k / n
        half_ = TAU / n * (0.56 if over else 0.52)
        petals.append(shipkit.panel(surf, a - half_, a + half_, 0.035, LONG - 0.10, depth=0.0, sink=0.006, nu=1, nv=1))
    parts['metal'] = kit.join(*petals)
    hoop = kit.lathe([(0.452, 0.30), (0.484, 0.30), (0.484, 0.36), (0.452, 0.36)], seg, closed=True)
    # the flange at the root: a ring with bolts and four actuator lugs
    ring = kit.lathe([(0.39, -0.03), (0.512, -0.03), (0.512, 0.03), (0.39, 0.03)], seg, closed=True)
    bolts = []
    for k in range(8):
        a = TAU * (k + 0.5) / 8
        h = kit.box(0.018, 0.016, 0.018, at=(0, 0.034, 0), bevel=0.0)
        kit.turn(h, 'y', math.degrees(a))
        bolts.append(kit.move(h, 0.492 * math.sin(a), 0.0, 0.492 * math.cos(a)))
    lugs = []
    for k in range(4):
        a = TAU * k / 4 + TAU / 8
        lug = kit.box(0.04, 0.05, 0.10, at=(0, 0.06, 0), bevel=0.0)
        kit.turn(lug, 'y', math.degrees(a))
        lugs.append(kit.move(lug, 0.47 * math.sin(a), 0.0, 0.47 * math.cos(a)))
    parts['heat'] = kit.join(hoop, ring, *lugs)
    parts['bright'] = kit.join(*bolts)
    for paint, bm in parts.items():
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        shipkit.aim(bm, '-z')
        kit.move(bm, CX, CY, Z_ROOT)
        put(paint, bm)


# ---------------------------------------------------------------------------------------------
# The fin: an aerofoil lofted along its span in its own frame (measures.fin_point).

O = M.FIN['outline']
SPAN = O[2][1]
HINGE = 1.0 - M.FIN['rudder']                                # the hinge line's share of the chord
GAP = 0.012


def le(up):
    return O[0][0] + (O[3][0] - O[0][0]) * up / SPAN


def te(up):
    return O[1][0] + (O[2][0] - O[1][0]) * up / SPAN


def thick(up):
    return M.FIN['thick'] + (0.09 - M.FIN['thick']) * max(0.0, up) / SPAN


def half(f, t):
    f = min(1.0, max(0.0, f))
    return max(0.0015, 5 * t * (0.2969 * math.sqrt(f) - 0.1260 * f - 0.3516 * f ** 2 + 0.2843 * f ** 3 - 0.1036 * f ** 4))


def fp(across, up, z):
    return M.fin_point(1, across, up, z)


def section(up, fs, grow=0.0, scale=1.0):
    """The fin's section at up through chord shares fs (front to back): out the +across face, back
    the -across face."""
    a, c, t = le(up), le(up) - te(up), thick(up) * scale
    outer = [fp(half(f, t) + grow, up, max(M.TAIL - 0.25, a - f * c)) for f in fs]
    inner = [fp(-half(f, t) - grow, up, max(M.TAIL - 0.25, a - f * c)) for f in reversed(fs)]
    if fs[0] <= 1e-6:
        inner = inner[:-1]
    return outer + inner


def fin():
    ups = [-0.32, 0.0, 0.45, 0.95, 1.40, 1.775]
    hinge_front = lambda up: HINGE - GAP / 2 / (le(up) - te(up))
    hinge_back = lambda up: HINGE + GAP / 2 / (le(up) - te(up))
    fixed = [section(u, [0.0, 0.006, 0.025, 0.06, 0.12, 0.22, 0.34, 0.48, hinge_front(u)]) for u in ups]
    put('accent', loft_rings(fixed))

    # the rudder: one solid aft of the gap to the fin's own trailing edge, the trim tab outlined
    # flush in it by a 2 mm proud sleeve (no step in the outline)
    def rudder(u):
        f0 = hinge_back(u)
        return section(u, [f0, f0 + 0.008, f0 + 0.03, f0 + 0.08, f0 + 0.16, f0 + 0.24, 1.0])
    put('accent', loft_rings([rudder(u) for u in (0.10, 0.45, 0.95, 1.40, 1.775)]))
    put('metal', loft_rings([section(u, [0.90, 0.95, 0.985], grow=0.0015) for u in (0.18, 0.34, 0.50)]))

    # three hinges across the gap, faired over both faces
    for u in (0.32, 0.92, 1.52):
        z = le(u) - HINGE * (le(u) - te(u))
        w = half(HINGE, thick(u)) + 0.012
        a, b = fp(-w, u, z), fp(w, u, z)
        put('metal', shipkit.beam(fp(0, u, z + 0.05), fp(0, u, z - 0.05), w * 0.85, square=True))

    # the tip cap over fin and rudder
    put('plate', loft_rings([section(u, [0.0, 0.03, 0.12, 0.35, 0.65, 1.0], grow=g, scale=s)
                             for u, g, s in ((1.74, 0.003, 1.0), (1.81, 0.003, 0.85), (1.858, 0.0, 0.25))]))

    # static wicks off the rudder's trailing edge, kept forward of the hull's aftmost point
    for u in (0.85, 1.30):
        p = fp(0, u, te(u) + 0.01)
        q = fp(0, u + 0.08, max(M.TAIL - 0.24, te(u) - 0.12))
        put('dark', shipkit.beam(p, q, 0.004, square=True))

    # the root fillet: a smooth concave fairing from the fin's faces down into the hump and the
    # nacelle, inside the root chord, its ends drawn in to the fin's own thickness
    rings = []
    across = (fp(1, 0, -5.0) - fp(0, 0, -5.0)).normalized()
    zs = [-4.12, -4.35, -4.80, -5.45, -6.10, -6.60, -6.92]
    for i, z in enumerate(zs):
        d = next((k * 0.03 for k in range(40) if abs(fp(0, -k * 0.03, z).x) < M.width_at(z, fp(0, -k * 0.03, z).y) - 0.06), 0.62)
        d = min(0.62, d + 0.05)
        f = (le(0.0) - z) / (le(0.0) - te(0.0))
        w = half(f, thick(0.0)) + 0.004 if 0.0 <= f <= 1.0 else 0.006
        e = min(1.0, (i + 0.4) / 2.5, (len(zs) - i - 0.6) / 2.5)          # draws the ends in
        flare = (0.06 + 0.22 * min(d, 0.40)) * e                         # a rounded fillet, not a plate
        side = []
        for s in (0.0, 0.25, 0.45, 0.62, 0.76, 0.88, 1.0):
            up = 0.16 - s * (0.16 + d)
            side.append((up, w + flare * math.sin(s * math.pi / 2) ** 1.6))
        ring = [fp(a, up, z) for up, a in side] + [fp(-a, up, z) for up, a in reversed(side)]
        rings.append(ring)
    put('hull', loft_rings(rings))

    # the lamp housing on the +x fin's tip
    u = 1.80
    p = fp(0, u, le(u) - 0.03)
    housing = kit.cylinder(0.028, 0.14, axis='z', segments=10, bevel=0.0, r2=0.024)
    put('plate', kit.move(housing, p.x, p.y, p.z), plus_only=True)


def build(stand):
    PIECES.clear()
    ONLY_PLUS.clear()
    for step in (pod, nozzle, fin):
        before = sum(len(f.verts) - 2 for v in PIECES.values() for b in v for f in b.faces)
        step()
        print('TRIS-STEP', step.__name__, sum(len(f.verts) - 2 for v in PIECES.values() for b in v for f in b.faces) - before)
    done = {}
    for paint, shapes in PIECES.items():
        if not shapes:                                      # a far version leaves the seams out
            continue
        print('TRIS-SIDE', paint, sum(len(f.verts) - 2 for b in shapes for f in b.faces))
        plus = kit.join(*shapes) if len(shapes) > 1 else shapes[0]
        minus = kit.mirror(kit.copy(plus))
        done[paint] = [plus, minus]
    for paint, shapes in ONLY_PLUS.items():
        done.setdefault(paint, []).extend(shapes)
    for paint, shapes in done.items():
        bm = kit.join(*shapes) if len(shapes) > 1 else shapes[0]
        stand.add('body', paint, bm)
