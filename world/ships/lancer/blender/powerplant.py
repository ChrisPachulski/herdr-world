# The Lancer's powerplant as Blender builds it: the air path of its one engine. Two D-shaped side
# intakes under the canards (cowl, lip with wall thickness, splitter plate on its diverter, a duct
# curving inboard to half a compressor face) and the one big nozzle filling the tail (the shroud
# ring and its fasteners, sixteen overlapping petals, the inner seal leaves, a corrugated liner,
# flame holder rings and spray bars, a closed turbine face) and the arrestor hook stowed under it.
#
# Frame: the contract's (measures.py): +z the nose, +y up, deck y 0, +x port. The port intake is
# built and mirrored; the nozzle is built round its axis (x 0, y 2.12).
#
# Nodes: body (everything fixed) and petal_00..petal_15, each pivoting on M.petal_root(i), modelled
# closed down cold (leaning in by M.PETAL_TILT); the page opens each about the tangent line through
# its pivot. Petals are 0.31 m wide at the root and 0.285 m at the tip, odd ones 26 mm outboard of
# even ones at the root and 14 mm at the tip, with raised edge strips; every petal has a centre rib,
# a stiffening hoop and a pointed tip, so they overlap closed and still close the ring open at r 0.70.
#
# For the page:
# - livery faces left smooth on each cowl's outboard flank (facing +-x): LN-03 at (z 0.62, y 1.86),
#   0.74 x 0.26; the DANGER band at (z 1.19, y 1.86), 0.20 x 0.40. The cowl's joint seam runs round
#   it at z 1.04, between the two.
# - the canard's pivot boss sits on the cowl's top at (x 1.02, z 0.655): the top is smooth there.
# - the nozzle's axis is clear (r < 0.26) from z -7.80 aft: burn.js draws its glow and flame there.
#   Turbine face (closed) at z -7.30, flame holder rings at z -8.05 (r 0.50, 0.28), exit z -9.34.
# - the compressor reliefs close each duct at z -0.45; nothing open behind them. The duct is 'duct'
#   for its first half and 'dark' deeper in; the splitter's diverter gap is a 'dark' slot.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
NY = M.NOZZLE['y']                                           # the nozzle's axis height
WALL = M.INTAKE['wall']


def _loft(rings, caps=True, loop=False):
    """A solid through rings of points (each a closed loop, same count): caps close the ends;
    loop joins the last ring to the first (a torus). Normals made to face out."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(vs[0])
    pairs = list(zip(vs, vs[1:])) + ([(vs[-1], vs[0])] if loop else [])
    for a, b in pairs:
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    if caps and not loop:
        bm.faces.new(vs[0])
        bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if _volume(bm) < 0.0:                                      # recalc can leave a thin curved shell inside out
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


def _volume(bm):
    """The signed volume of a closed mesh: negative when its faces look inward."""
    v = 0.0
    for f in bm.faces:
        p = [x.co for x in f.verts]
        for i in range(1, len(p) - 1):
            v += p[0].dot(p[i].cross(p[i + 1])) / 6.0
    return v


def _tube_in(rings, centres):
    """An open tube through rings whose faces look inward (a duct, a liner): its outside is hidden."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(vs[0])
    for ri, (a, b) in enumerate(zip(vs, vs[1:])):
        c = (Vector(centres[ri]) + Vector(centres[ri + 1])) / 2
        for j in range(n):
            k = (j + 1) % n
            f = bm.faces.new((a[j], a[k], b[k], b[j]))
            f.normal_update()
            if f.normal.dot(f.calc_center_median() - c) > 0:
                f.normal_flip()
    return bm


def _hexa(c):
    """A solid from 8 corners: c[0..3] one end's loop, c[4..7] the other's, in the same turn."""
    return _loft([c[:4], c[4:]])


def _circle(r, z, n, a0=0.0, cx=0.0, cy=NY):
    return [(cx + r * math.sin(a0 + TAU * j / n), cy + r * math.cos(a0 + TAU * j / n), z) for j in range(n)]


def _revolve(profile, n, caps=True, loop=False):
    """A profile of (r, z) turned round the nozzle's axis."""
    return _loft([_circle(r, z, n) for r, z in profile], caps=caps, loop=loop)


###############
# The intakes (port; mirrored)
###############


def _pull(z):
    return M._smooth((M.INTAKE['lip'] - 0.6 - z) / (M.INTAKE['lip'] - 0.6 - M.INTAKE['merge']))


def _cowl_pt(z, phi, out=WALL, sink=0.02):
    """The cowl's skin (out WALL, sink 0.02: M.cowl_at) or a surface inside it."""
    x, y = M.dee(phi, out)
    return Vector((x + (M.half_at(z, y) - sink - x) * _pull(z), y, z))


def _cowl_surface(u, v, off=0.0):
    return _cowl_pt(v, u, WALL + off, 0.02 - off)


COWL_Z = [1.167, 1.02, 0.72, 0.32, -0.12, -0.62, -1.20, -1.80, -2.40]
COWL_N = 15


def _cowl():
    rings = []
    yb, yt = M.dee(-TAU / 4, WALL)[1], M.dee(TAU / 4, WALL)[1]
    for z in COWL_Z:
        phis = [-TAU / 4 + TAU / 2 * j / (COWL_N - 1) for j in range(COWL_N)]
        outer = [Vector((M.half_at(z, yb) - 0.02, yb, z))] + [_cowl_pt(z, p) for p in phis] + [Vector((M.half_at(z, yt) - 0.02, yt, z))]
        yi_b, yi_t = yb + 0.015, yt - 0.015
        inner = [Vector((M.half_at(z, yi_t) - 0.04, yi_t, z))] + [_cowl_pt(z, p, WALL - 0.015, 0.035) for p in reversed(phis[::2])] + [Vector((M.half_at(z, yi_b) - 0.04, yi_b, z))]
        rings.append(outer + inner)
    return _loft(rings)


def _lip():
    """The C of the lip round the mouth's curved side, its ends buried in the splitter plate."""
    arc = [(0.028 + 0.032 * math.cos(math.radians(d)), 1.30 + 0.032 * math.sin(math.radians(d))) for d in (0, 36, 72, 108, 144, 180)]
    sec = [(0.06, 1.17)] + arc + [(-0.004, 1.17)]               # outer skin flush with the cowl's, a bull-nose, the inner wall
    n = 24
    phis = [-TAU / 4 + TAU / 2 * j / n for j in range(n + 1)]
    cols = []
    for p in phis:
        cols.append([Vector(M.dee(p, o) + (z,)) for o, z in sec])
    lead = [v + Vector((-0.02, 0, 0)) for v in cols[0]]
    tail = [v + Vector((-0.02, 0, 0)) for v in cols[-1]]
    return _loft([lead] + cols + [tail])


def _splitter():
    x0, x1 = 0.872, 0.892
    y0, y1 = 1.27, 2.45
    zf, za = 1.44, 0.90
    xm = (x0 + x1) / 2

    def sec(z, h):                                             # chamfered top and bottom edges; h the half thickness
        return [(xm, y0, z), (xm - h, y0 + 0.010, z), (xm - h, y1 - 0.010, z), (xm, y1, z), (xm + h, y1 - 0.010, z), (xm + h, y0 + 0.010, z)]
    plate = _loft([sec(zf, 0.0012), sec(zf - 0.10, 0.010), sec(za, 0.010)])   # a knife leading edge thickening aft
    gap = []                                                   # the diverter gap's back wall: a dark slot on the flank
    ys = [y0 + 0.02 + (y1 - y0 - 0.04) * j / 5 for j in range(6)]
    for z in (zf - 0.02, 0.90):
        gap.append([(M.half_at(z, y) + 0.004, y, z) for y in ys] + [(M.half_at(z, y) - 0.008, y, z) for y in reversed(ys)])
    gap = _loft(gap)
    rings = []
    for z, w in ((0.92, 0.0), (0.66, 0.55), (0.40, 1.0)):
        rows = []
        for y in (y0 + 0.02, y1 - 0.02):
            body = M.half_at(z, y) - 0.03
            rows.append((x0 + 0.004 + (body - x0 - 0.004) * w, y))
        rings.append([(x0 + 0.004, rows[0][1], z), (x0 + 0.004, rows[1][1], z), (rows[1][0], rows[1][1], z), (rows[0][0], rows[0][1], z)])
    wedge = _loft(rings)
    slots = [_hexa([(x0 - 0.002, y - 0.012, 1.30), (x0 - 0.002, y + 0.012, 1.30), (x0 + 0.004, y + 0.012, 1.30), (x0 + 0.004, y - 0.012, 1.30),
                    (x0 - 0.002, y - 0.012, 0.98), (x0 - 0.002, y + 0.012, 0.98), (x0 + 0.004, y + 0.012, 0.98), (x0 + 0.004, y - 0.012, 0.98)]) for y in (1.62, 1.86, 2.10)]
    return plate, kit.join(wedge, gap), kit.join(*slots)


DUCT_A = (0.905, 1.86, 0.596, 0.536, 2.6)                    # the mouth inside the lip: flat side x, y, rx, ry, n
DUCT_B = (0.68, 1.92, 0.56, 0.46, 2.3)                       # the half-disc at its end, in sight from the mouth
DUCT_Z = (1.20, -0.45)


def _duct_params(t):
    s = M._smooth(t)
    return tuple(a + (b - a) * s for a, b in zip(DUCT_A, DUCT_B))


def _d_ring(p, z, n=14):
    """A D: its curved side n + 1 points from foot to head, then two on the flat side."""
    cx, cy, rx, ry, e = p
    pts = []
    for j in range(n + 1):
        phi = -TAU / 4 + TAU / 2 * j / n
        sn, cs = math.sin(phi), math.cos(phi)
        pts.append((cx + rx * abs(cs) ** (2 / e), cy + ry * math.copysign(abs(sn) ** (2 / e), sn), z))
    pts.append((cx, cy + ry / 3, z))
    pts.append((cx, cy - ry / 3, z))
    return pts


def _duct():
    rings, centres = [], []
    for k in range(8):
        t = k / 7
        z = DUCT_Z[0] + (DUCT_Z[1] - DUCT_Z[0]) * t
        p = _duct_params(t)
        rings.append(_d_ring(p, z))
        centres.append((p[0] + p[2] * 0.45, p[1], z))
    return _tube_in(rings[:4], centres[:4]), _tube_in(rings[3:], centres[3:])   # pale near the mouth, dark deep inside


def _compressor():
    cx, cy, rx, ry, e = DUCT_B
    z = DUCT_Z[1]
    r = max(rx, ry) + 0.015
    n = 16
    half = [(cx + r * math.cos(-TAU / 4 + TAU / 2 * j / n), cy + r * math.sin(-TAU / 4 + TAU / 2 * j / n)) for j in range(n + 1)]
    half = [(cx - 0.01, cy + r)] + list(reversed(half)) + [(cx - 0.01, cy - r)]
    disc = _loft([[(x, y, z + 0.02) for x, y in half], [(x, y, z - 0.03) for x, y in half]])
    spin = []
    for rr, dz in ((0.13, 0.015), (0.11, 0.09), (0.06, 0.17), (0.012, 0.21)):
        ring = [(cx + 0.002, cy + rr, z + dz)] + [(cx + rr * math.cos(TAU / 4 - TAU / 2 * j / 10), cy + rr * math.sin(TAU / 4 - TAU / 2 * j / 10), z + dz) for j in range(11)]
        spin.append(ring)
    spinner = _loft(spin)
    blades = []
    for b in range(14):
        a = -TAU / 4 + TAU / 2 * (b + 0.5) / 14
        rad = Vector((math.cos(a), math.sin(a), 0.0))
        tan = Vector((-math.sin(a), math.cos(a), 0.0))
        corners = []
        for rr, tw in ((0.12, 0.85), (r - 0.03, 0.45)):
            chord = (tan * math.cos(tw) + Vector((0, 0, 1)) * math.sin(tw)) * 0.05
            thick = (tan * -math.sin(tw) + Vector((0, 0, 1)) * math.cos(tw)) * 0.004
            base = Vector((cx, cy, z + 0.045)) + rad * rr
            corners += [base - chord - thick, base + chord - thick, base + chord + thick, base - chord + thick]
        blades.append(_hexa(corners))
    return disc, spinner, kit.join(*blades)


def _cowl_fittings():
    seams = []
    ring = shipkit.seamed(_cowl_surface, -TAU / 4 + 0.05, TAU / 4 - 0.05, 0.94, 1.14, panel_size=(9.0, 0.1), stagger=0.0, jitter=0.0, seed=3)
    seams.append(ring['seams'])
    ring['tones'].free()
    ring['rivets'].free()
    u = TAU / 4 * 0.55
    top = shipkit.seamed(_cowl_surface, u - 0.10, u + 0.10, -2.10, 0.98, panel_size=(0.05, 9.0), stagger=0.0, jitter=0.0, seed=4)
    seams.append(top['seams'])
    top['tones'].free()
    top['rivets'].free()
    dark = []
    for j, deg in enumerate((44, 54, 64, 74)):                 # four vents along the upper lip
        phi = math.radians(deg)
        at = _cowl_pt(1.165, phi)
        nrm = (_cowl_pt(1.165, phi, WALL + 0.01, 0.01) - at).normalized()
        v = _hexa([(-0.014, -0.035, -0.004), (0.014, -0.035, -0.004), (0.014, 0.035, -0.004), (-0.014, 0.035, -0.004),
                   (-0.014, -0.035, 0.0035), (0.014, -0.035, 0.0035), (0.014, 0.035, 0.0035), (-0.014, 0.035, 0.0035)])
        dark.append(shipkit.place(v, at, nrm, up=(0, 0, 1)))
    phi = math.radians(-58)                                    # a NACA scoop on the underside
    at = _cowl_pt(-0.30, phi)
    nrm = (_cowl_pt(-0.30, phi, WALL + 0.01, 0.01) - at).normalized()
    outline = [(-0.012, 0.11), (0.012, 0.11), (0.045, -0.02), (0.05, -0.09), (-0.05, -0.09), (-0.045, -0.02)]
    naca = _loft([[(x, y, -0.006) for x, y in outline], [(x, y, 0.003) for x, y in outline]])
    dark.append(shipkit.place(naca, at, nrm, up=(0, 0, 1)))
    return kit.join(*seams), kit.join(*dark)


def _intake():
    """The port intake's pieces: {paint: bmesh}."""
    plate, wedge, slots = _splitter()
    disc, spinner, blades = _compressor()
    seams, dark = _cowl_fittings()
    near, deep = _duct()
    return [('hull', _cowl()), ('plate', _lip()), ('plate', plate), ('dark', kit.join(wedge, slots, dark)),
            ('duct', near), ('dark', deep), ('dark', disc), ('metal', spinner), ('metal', blades), ('seam', seams)]


###############
# The nozzle
###############

PETALS = M.NOZZLE['petals']
SHARE = TAU / PETALS
TILT = math.radians(M.PETAL_TILT)
P_LEN = 0.75


def _petal(i):
    """One petal: an outer flap 12 mm thick with a centre rib, a stiffening hoop at its tip and a
    pointed tip (the serrated exit); odd petals lie over the even ones, 26 mm out at the root and
    14 mm at the tip, with raised edge strips; the even ones' edges lie under them."""
    a = (i + 0.5) * SHARE
    odd = i % 2
    h0, h1 = 0.308 / 2 / 0.70, 0.285 / 2 / 0.56                # half spans (radians) at root and tip
    edge = 0.008 if odd else 0.0
    ks = ((-1.0, edge), (-0.86, edge), (-0.78, 0.0), (-0.12, 0.0), (0.0, 0.011), (0.12, 0.0), (0.78, 0.0), (0.86, edge), (1.0, edge))
    rings = []
    for s in (0.0, 0.40, 0.69, P_LEN):
        lift = odd * (0.026 - 0.012 * s / P_LEN)
        r = 0.70 - s * math.sin(TILT) + lift
        z = M.NOZZLE['z0'] - s * math.cos(TILT)
        h = h0 + (h1 - h0) * s / P_LEN
        hoop = 0.006 if s > 0.68 else 0.0                      # the stiffener hoop round the tip
        outer, inner = [], []
        for k, up in ks:
            th = a + k * h
            zz = z - (0.024 * (1.0 - abs(k)) if s == P_LEN else 0.0)
            ro = r + 0.012 + max(up, hoop)
            outer.append((ro * math.sin(th), NY + ro * math.cos(th), zz))
        for k in (1.0, 0.0, -1.0):
            th = a + k * h
            zz = z - (0.024 * (1.0 - abs(k)) if s == P_LEN else 0.0)
            ri = r - (0.010 if s > 0.68 and k == 0.0 else 0.0)
            inner.append((ri * math.sin(th), NY + ri * math.cos(th), zz))
        rings.append(outer + inner)
    flap = _loft(rings)
    lift = 0.026 * odd
    lug = _hexa([(-0.02, 0.0, 0.0), (0.02, 0.0, 0.0), (0.02, 0.035, 0.0), (-0.02, 0.035, 0.0),
                 (-0.02, 0.0, -0.09), (0.02, 0.0, -0.09), (0.02, 0.035, -0.09), (-0.02, 0.035, -0.09)])
    kit.turn(lug, 'z', -math.degrees(a))
    r0 = 0.70 + lift + 0.008
    kit.move(lug, r0 * math.sin(a), NY + r0 * math.cos(a), M.NOZZLE['z0'] + 0.03)
    return kit.join(flap, lug)


def _seal_leaves():
    out = []
    for i in range(PETALS):
        a = i * SHARE
        tan = Vector((math.cos(a), -math.sin(a), 0.0))
        corners = []
        for s in (0.03, 0.60):
            r = 0.70 - s * math.sin(TILT) - 0.010
            z = M.NOZZLE['z0'] - s * math.cos(TILT)
            rad = Vector((math.sin(a), math.cos(a), 0.0))
            c = Vector((0.0, NY, z))
            w = 0.07 if s < 0.1 else 0.05
            corners += [c + rad * (r - 0.006) - tan * w, c + rad * (r - 0.006) + tan * w, c + rad * r + tan * w, c + rad * r - tan * w]
        out.append(_hexa(corners))
    return kit.join(*out)


def _shroud():
    n = 32
    rows = []
    for z, off in ((-8.545, -0.012), (-8.545, 0.006), (-8.606, 0.006)):
        rows.append([M.skin(TAU * j / n, z if z > M.NOZZLE['z0'] else M.NOZZLE['z0'], off) for j in range(n)])
    rows[-1] = [Vector((p.x, p.y, -8.606)) for p in rows[-1]]
    rows.append(_circle(0.65, -8.606, n))
    rows.append(_circle(0.65, -8.545, n))
    ring = _loft(rows, caps=False, loop=True)
    bolts = []
    for j in range(24):
        u = TAU * (j + 0.5) / 24
        at = M.skin(u, -8.578, 0.004)
        nrm = (M.skin(u, -8.578, 0.1) - M.skin(u, -8.578, 0.0)).normalized()
        b = _cap_top(_hex(0.010, -0.004, 4), _hex(0.010, 0.006, 4))
        bolts.append(shipkit.place(b, at, nrm, up=(0, 0, 1)))
    slots = []
    for j in range(8):                                           # cooling slots in the ring's aft face
        a = TAU * (j + 0.5) / 8
        rad = Vector((math.sin(a), math.cos(a), 0.0))
        tan = Vector((math.cos(a), -math.sin(a), 0.0))
        c = Vector((0.0, NY, 0.0))
        corners = []
        for z in (-8.600, -8.611):
            corners += [c + rad * 0.675 - tan * 0.035 + Vector((0, 0, z)), c + rad * 0.675 + tan * 0.035 + Vector((0, 0, z)),
                        c + rad * 0.705 + tan * 0.035 + Vector((0, 0, z)), c + rad * 0.705 - tan * 0.035 + Vector((0, 0, z))]
        slots.append(_hexa(corners))
    return ring, kit.join(*bolts), kit.join(*slots)


def _cap_top(lo, hi):
    """A prism from loop lo up to loop hi, capped only on top (its foot is sunk)."""
    bm = bmesh.new()
    a = [bm.verts.new(p) for p in lo]
    b = [bm.verts.new(p) for p in hi]
    n = len(a)
    for j in range(n):
        k = (j + 1) % n
        bm.faces.new((a[j], a[k], b[k], b[j]))
    bm.faces.new(b)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        if f.normal.z < -0.5:
            f.normal_flip()
    return bm


def _hex(r, z, n=6):
    return [(r * math.cos(TAU * j / n), r * math.sin(TAU * j / n), z) for j in range(n)]


def _liner():
    n = 32
    prof = [(0.66, -8.56)]
    hoops = [-8.40, -8.20, -8.00, -7.80, -7.60]
    for h in hoops:                                           # corrugated: a hoop every 0.2 m, plain liner between
        prof += [(0.646, h), (0.66, h + 0.10 if h < -7.65 else -7.27)]
    rings = [_circle(r, z, n) for r, z in prof]
    return _tube_in(rings, [(0.0, NY, z) for r, z in prof])


def _holders():
    n = 24
    rings = []
    for r in (0.50, 0.28):
        rings.append(_revolve([(r, -8.00), (r + 0.032, -8.09), (r, -8.05), (r - 0.032, -8.09)], 20, caps=False, loop=True))
    bars = []
    for j in range(6):
        a = TAU * (j + 0.25) / 6
        p0 = (0.27 * math.sin(a), NY + 0.27 * math.cos(a), -7.97)
        p1 = (0.665 * math.sin(a), NY + 0.665 * math.cos(a), -7.97)
        bars.append(shipkit.beam(p0, p1, 0.011, segments=4))
    return kit.join(*rings), kit.join(*bars)


def _turbine():
    n = 32
    disc = _revolve([(0.20, -7.26), (0.672, -7.26), (0.672, -7.31), (0.20, -7.31)], n, caps=False, loop=True)
    cone = _revolve([(0.23, -7.29), (0.215, -7.42), (0.15, -7.60), (0.05, -7.74), (0.015, -7.77)], 16)
    struts = []
    for j in range(8):
        a = TAU * j / 8
        rad = Vector((math.sin(a), math.cos(a), 0.0))
        tan = Vector((math.cos(a), -math.sin(a), 0.0))
        c = Vector((0.0, NY, 0.0))
        corners = []
        for rr in (0.20, 0.665):
            corners += [c + rad * rr - tan * 0.018 + Vector((0, 0, -7.30)), c + rad * rr + tan * 0.018 + Vector((0, 0, -7.30)),
                        c + rad * rr + tan * 0.008 + Vector((0, 0, -7.46)), c + rad * rr - tan * 0.008 + Vector((0, 0, -7.46))]
        struts.append(_hexa(corners))
    blades = []
    for b in range(18):
        a = TAU * (b + 0.5) / 18
        rad = Vector((math.sin(a), math.cos(a), 0.0))
        tan = Vector((math.cos(a), -math.sin(a), 0.0))
        corners = []
        for rr, tw in ((0.25, 0.7), (0.64, 0.45)):
            chord = (tan * math.cos(tw) + Vector((0, 0, 1)) * math.sin(tw)) * 0.035
            thick = (tan * -math.sin(tw) + Vector((0, 0, 1)) * math.cos(tw)) * 0.004
            base = Vector((0.0, NY, -7.335)) + rad * rr
            corners += [base - chord - thick, base + chord - thick, base + chord + thick, base - chord + thick]
        blades.append(_hexa(corners))
    return disc, kit.join(cone, *struts, *blades)


def _hook():
    def under(z, drop):
        return Vector((0.0, M.belly_at(z, 0.0) - drop, z))
    z0, z1 = M.HOOK[1], -8.30
    arm = shipkit.beam(under(z0, 0.065), under(z1, 0.065), 0.035, square=True)
    bands = [shipkit.beam(under(z, 0.065), under(z - 0.09, 0.065), 0.038, square=True) for z in (-7.35, -7.70, -8.00)]
    shoe = _hexa([(-0.05, M.belly_at(z1, 0) - 0.11, z1 + 0.02), (0.05, M.belly_at(z1, 0) - 0.11, z1 + 0.02),
                  (0.05, M.belly_at(z1, 0) - 0.03, z1 + 0.02), (-0.05, M.belly_at(z1, 0) - 0.03, z1 + 0.02),
                  (-0.04, M.belly_at(z1, 0) - 0.09, z1 - 0.11), (0.04, M.belly_at(z1, 0) - 0.09, z1 - 0.11),
                  (0.04, M.belly_at(z1, 0) - 0.04, z1 - 0.11), (-0.04, M.belly_at(z1, 0) - 0.04, z1 - 0.11)])
    yb = M.belly_at(z0, 0.0)
    bracket = _hexa([(-0.06, yb - 0.11, z0 + 0.10), (0.06, yb - 0.11, z0 + 0.10), (0.06, yb + 0.02, z0 + 0.12), (-0.06, yb + 0.02, z0 + 0.12),
                     (-0.06, yb - 0.11, z0 - 0.08), (0.06, yb - 0.11, z0 - 0.08), (0.06, yb + 0.02, z0 - 0.10), (-0.06, yb + 0.02, z0 - 0.10)])
    pin = shipkit.beam((-0.075, yb - 0.065, z0), (0.075, yb - 0.065, z0), 0.022, segments=10)
    damper = shipkit.beam(under(z0 + 0.45, -0.01) + Vector((0.0, 0.0, 0.0)), under(z0 - 0.25, 0.035), 0.018, segments=8)
    return arm, kit.join(*bands), kit.join(shoe, bracket, pin, damper)


###############
# build
###############


def build(stand):
    for side in (1, -1):
        for paint, bm in _intake():
            if side < 0:
                kit.mirror(bm, 'x')
            stand.add('body', paint, bm, smooth=40 if paint in ('hull', 'plate', 'duct') else 30)
    ring, bolts, slots = _shroud()
    stand.add('body', 'burnt', ring, smooth=30)
    stand.add('body', 'metal', bolts, smooth=20)
    stand.add('body', 'dark', slots, smooth=20)
    for i in range(PETALS):
        stand.add('petal_%02d' % i, 'burnt', _petal(i), smooth=30)
    stand.add('body', 'liner', _seal_leaves(), smooth=20)
    stand.add('body', 'liner', _liner(), smooth=15)
    rings, bars = _holders()
    stand.add('body', 'burnt', rings, smooth=30)
    stand.add('body', 'burnt', bars, smooth=40)
    disc, works = _turbine()
    stand.add('body', 'liner', disc, smooth=20)
    stand.add('body', 'burnt', works, smooth=30)
    arm, bands, fittings = _hook()
    stand.add('body', 'hazard', arm, smooth=20)
    stand.add('body', 'dark', bands, smooth=20)
    stand.add('body', 'metal', fittings, smooth=30)
