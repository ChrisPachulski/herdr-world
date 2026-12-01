# The Kestrel's wings as Blender builds them (node 'body'): both wings lofted through span stations
# of measures.wing_y (round leading edge, the top level from 6 % to the plateau, a crisp trailing
# edge), the flap and the elevon each a closed solid with a rounded nose standing in a 1.5 cm gap,
# three hinge fairings and an actuator fairing under each, a polished leading-edge strip, hairline
# spar and rib seams under the outer wing (shipkit.seamed), a flush heat-shield skin under the inner
# wing (the page's material draws the tiles), the tip tanks (lathed at 24 sides, orange to the
# nose) with a recessed lamp housing, a fuel cap and static wicks, and the root gloves lofted
# through measures.pod_stations with a raked intake mouth: a polished lip at 24 sides, a dark duct
# half a metre deep to a dark face, a splitter plate. Cut: the main gear wells (glove and wing,
# lined in 'structure' with stringers) and, under the +x wing only, the ladder bay (5 cm under the
# top, lined 'dark'). The top outboard is the bare loft.
#
# Frame: metres, +z the nose, +y up, the deck at y = 0, +x the ship's own left (measures.py).
# Built on +x and mirrored to -x, except the ladder bay and the grip plate (+x only).
#
# For the page:
# - walkway: the +x wing's top, x 1.12 .. 3.22, z 0.95 .. 1.69, facing +y, exactly wing_top(x):
#   bare loft, no panels (the grip's slotted plate at M.GRIP is the one fitting in it).
# - NO STEP: both wings' tops outboard, x 3.3 .. 5.9, the bare loft at wing_top, facing +y.
# - points: M.TIP_LAMP (and mirrored) in a bore 4 cm across in each tank's orange nose, axis
#   LAMP_N (outboard, a little forward), a dark floor 2 cm under the skin and a metal rim, the bore
#   left empty for the page's lens; the gloves end flat on the ring at M.POD_JOINT (z -1.75).
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

GAP = 0.015                                                  # the control surfaces' gaps
HINGE = 1.0 - M.WING['hinge']                                # chord share of the hinge line (0.74)
X0, X1 = 0.85, 6.56                                          # the wing solid: buried in the body, buried in the tank
FLAP = (1.44, 3.73)
ELEVON = (3.83, 6.12)
MOUTH = ((M.INTAKE['x'][0] + M.INTAKE['x'][1]) / 2, (M.INTAKE['y'][0] + M.INTAKE['y'][1]) / 2)
MRX = (M.INTAKE['x'][1] - M.INTAKE['x'][0]) / 2
MRY = (M.INTAKE['y'][1] - M.INTAKE['y'][0]) / 2


def le(x):
    return M.le_at(x)


def te(x):
    return M.te_at(x)


def zf(x, f):
    return le(x) + f * (te(x) - le(x))


def wing_point(x, f, lower=False, off=0.0, tail=0.0):
    """A point of the wing's skin at span x, chord share f; tail thickens the trailing edge."""
    y = M.wing_y(x, f, lower)
    if f > 0.97:
        y += (-tail if lower else tail) * (f - 0.97) / 0.03
    p = Vector((x, y, zf(x, f)))
    if off:
        e = 1e-3
        a = Vector((x + e, M.wing_y(x + e, f, lower), zf(x + e, f))) - p
        g = max(1e-4, f) + e
        b = Vector((x, M.wing_y(x, g, lower), zf(x, g))) - Vector((x, M.wing_y(x, g - e, lower), zf(x, g - e)))
        n = a.cross(b).normalized()
        if (n.y < 0) != lower:
            n = -n
        p = p + n * off
    return p


def upper(x, f, off):
    return wing_point(x, f, False, off)


def lower_s(x, f, off):
    return wing_point(x, f, True, off)


def around_le(x, v, off):
    """The skin round the leading edge: v from -1 (5 % back underneath) to 1 (5 % back on top)."""
    return wing_point(x, 0.05 * v * v, v < 0, off)


FS = [1.0, 0.86, 0.74, 0.6, 0.45, 0.32, 0.19, 0.06, 0.025, 0.006]


def section(x, fs=FS, tail=0.0015):
    """A closed ring round the wing's section at x: the top from the trailing edge forward, the
    bottom back."""
    top = [wing_point(x, f, False, 0.0, tail) for f in fs]
    nose = [Vector((x, M.wing_y(x, 0.0), le(x)))]
    bot = [wing_point(x, f, True, 0.0, tail) for f in reversed(fs)]
    return top + nose + bot


def loft_rings(rings):
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(rings[0])
    for a, b in zip(vs, vs[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bm.faces.new(list(reversed(vs[0])))
    bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def prism(outline, y0, y1):
    """A solid standing from y0 to y1 over an outline of (x, z) points."""
    bm = bmesh.new()
    lo = [bm.verts.new((x, y0, z)) for x, z in outline]
    hi = [bm.verts.new((x, y1, z)) for x, z in outline]
    n = len(outline)
    for j in range(n):
        k = (j + 1) % n
        bm.faces.new((lo[j], lo[k], hi[k], hi[j]))
    bm.faces.new(lo)
    bm.faces.new(list(reversed(hi)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def cube(x0, x1, y0, y1, z0, z1, bevel=0.0):
    return kit.box(x1 - x0, y1 - y0, z1 - z0, at=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), bevel=bevel)


def hinge_z(x):
    return zf(x, HINGE)


# ---------------------------------------------------------------------------------------------
# The wing and its control surfaces

def wing():
    xs = [X0, 1.0, 1.44, 3.22, 3.73, 3.83, 5.6, 6.12, 6.45, X1]
    bm = loft_rings([section(x) for x in xs])
    for a, b in (FLAP, ELEVON):
        a0, b0 = a - GAP / 2, b + GAP / 2
        cut = prism([(a0, hinge_z(a0)), (b0, hinge_z(b0)), (b0, te(b0) - 0.3), (a0, te(a0) - 0.3)], 1.0, 2.4)
        bm = kit.carve(bm, cut)
    return bm


def surface(a, b):
    """A control surface between span a and b: its nose rounded, GAP behind the hinge line."""
    a, b = a + GAP / 2, b - GAP / 2
    rings = []
    for x in [a + (b - a) * k / 3 for k in range(4)]:
        zh = hinge_z(x) - GAP
        yt, yb = M.wing_y(x, HINGE), M.wing_y(x, HINGE, True)
        r = (yt - yb) / 2
        cy, cz = (yt + yb) / 2, zh - r
        chord = te(x) - le(x)
        f_of = lambda z: (z - le(x)) / chord
        fs = [1.0, 0.95, 0.89, 0.83]
        top = [wing_point(x, f, False, 0.0, 0.0015) for f in fs] + [Vector((x, M.wing_y(x, f_of(cz)), cz))]
        arc = [Vector((x, cy + r * math.cos(t), cz + r * math.sin(t))) for t in (math.pi * k / 4 for k in range(1, 4))]
        bot = [Vector((x, M.wing_y(x, f_of(cz), True), cz))] + [wing_point(x, f, True, 0.0, 0.0015) for f in reversed(fs)]
        rings.append(top + arc + bot)
    return loft_rings(rings)


def fairings(a, b, actuator):
    """Three hinge fairings under a control surface and an actuator fairing."""
    out = []
    for k in (0.12, 0.5, 0.88):
        x = a + (b - a) * k
        zc = hinge_z(x) - 0.14                               # a canoe from ahead of the hinge to past it
        yb = M.wing_y(x, HINGE - 0.06, True)
        out.append(kit.ball(1.0, at=(x, yb - 0.022, zc), segments=6, rings=3, squash=(0.032, 0.05, 0.40)))
    xa = actuator
    out.append(kit.ball(1.0, at=(xa, M.wing_y(xa, 0.6, True) - 0.012, zf(xa, 0.64)), segments=8, rings=5, squash=(0.05, 0.045, 0.34)))
    return out


# ---------------------------------------------------------------------------------------------
# Skin: the leading-edge strip, panels, tiles

def tile(x0, x1, f0, f1, depth=0.007, sink=0.003, surf=None):
    """A slab on the wing's skin (the lower one unless surf says): a heat-shield tile or a plate,
    12 triangles."""
    surf = surf or lower_s
    bm = bmesh.new()
    corners = [(x0, f0), (x1, f0), (x1, f1), (x0, f1)]
    top = [bm.verts.new(surf(x, f, depth)) for x, f in corners]
    low = [bm.verts.new(surf(x, f, -sink)) for x, f in corners]
    bm.faces.new(top)
    bm.faces.new(list(reversed(low)))
    for j in range(4):
        k = (j + 1) % 4
        bm.faces.new((top[k], top[j], low[j], low[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def skin(plus):
    pieces = []
    for x0, x1 in ((2.05, 4.20), (4.23, 6.42)):                # the leading-edge strip in two lengths, a butt joint between
        pieces.append(('bright', kit.shell(around_le, x0, x1, -1.0, 1.0, depth=0.003, sink=0.004, chamfer=0.002, nu=2, nv=3)))
    for x0, x1 in ((1.55, 2.38), (2.42, 3.28)):
        pieces.append(('plate', tile(x0, x1, 0.40, 0.70, depth=0.003, sink=0.004, surf=upper)))
    under = shipkit.seamed(lower_s, 3.76, 6.38, 0.07, 0.70, grid=([3.73, 3.83, 4.8, 5.6, 6.12, 6.45], sorted(FS)),
                           panel_size=(0.85, 0.30), width=0.006, seed=5, jitter=0.1, tones=0.0)
    pieces.append(('plate', under['seams']))                 # spar and rib joints under the outer wing: hairlines
    fx = 4.95                                                # the wing's fuel filler on the top's plateau
    fy = M.wing_top(fx)
    filler = kit.lathe([(0.0, -0.012), (0.055, -0.012), (0.055, 0.002), (0.046, 0.005), (0.0, 0.005)], 16)
    pieces.append(('metal', kit.move(filler, fx, fy, zf(fx, 0.2))))
    # inspection plates and jack point under the outer wing
    for x, f in ((4.3, 0.25), (5.4, 0.3)):
        pieces.append(('plate', tile(x - 0.12, x + 0.12, f - 0.04, f + 0.04, depth=0.003, sink=0.004, surf=lower_s)))
    pieces.append(('metal', kit.cylinder(0.035, 0.05, at=(3.55, M.wing_y(3.55, 0.3, True) - 0.012, zf(3.55, 0.3)), segments=6, bevel=0.0)))
    # a stall strip on the inner leading edge
    for xa in (2.2,):
        pieces.append(('metal', shipkit.beam(wing_point(xa, 0.0, False, 0.004), wing_point(xa + 0.30, 0.0, False, 0.004), 0.007, segments=4, bevel=0.0)))
    return pieces


def up_xz(x, z, off):
    return upper(x, (le(x) - z) / (le(x) - te(x)), off)


def walkway_trim():
    """A bright trim edging the walkway outside its outline (aft and outboard): the walkway itself
    stays the bare loft at wing_top."""
    wx0, wx1 = M.WALKWAY['x']
    wz0, wz1 = M.WALKWAY['z']
    out = [kit.shell(up_xz, wx0, wx1 + 0.025, wz0 - 0.025, wz0 - 0.004, depth=0.004, sink=0.004, chamfer=0.0015, nu=4, nv=1)]
    out.append(kit.shell(lambda u, v, off: up_xz(v, u, off), wz0 - 0.004, min(wz1, le(wx1) - 0.08), wx1 + 0.004, wx1 + 0.025,
                         depth=0.004, sink=0.004, chamfer=0.0015, nu=2, nv=1))
    return out


def shield_skin(bay):
    """The inner wing's underside in heat-shield paint: one flush skin 3 mm over the loft, from the
    root to mid-span and from the leading edge's curve to the flap's hinge, the page's material
    drawing the tile grid on it; cut where the main well (and on +x the ladder bay) open."""
    sh = kit.shell(lower_s, 1.0, 3.70, 0.03, HINGE - 0.012, depth=0.003, sink=0.004, chamfer=0.0015, nu=3, nv=8)
    sh = kit.carve(sh, cube(*well_box()))
    if bay:
        bx0, bx1 = M.LADDER_BAY_X
        bz0, bz1 = M.LADDER['bay']
        sh = kit.carve(sh, cube(bx0, bx1, 0.9, M.wing_top(bx0) - 0.05, bz0, bz1 + 0.5))
    return sh


# ---------------------------------------------------------------------------------------------
# The tip tank

def tank_r(z):
    """The tank's radius at z: a parabolic tail cone, a straight barrel, a long cubic nose."""
    nose, tail, r = M.TANK['nose'], M.TANK['tail'], M.TANK['r']
    n0, t1 = nose - 0.62, tail + 0.62
    if z >= n0:
        t = min(1.0, (z - n0) / (nose - n0))
        return r * (1 - t ** 3)
    if z <= t1:
        t = min(1.0, (t1 - z) / (t1 - tail))
        return r * (1 - 0.84 * t * t)
    return r


LAMP_N = Vector((1.0, 0.0, 0.30)).normalized()              # the lamp housing's axis: outboard, a little forward
LAMP_R = 0.040                                               # the housing's bore


def tank():
    """The tip tank, orange to its nose, a lamp housing recessed in the nose's outboard side."""
    tx, ty = M.TANK['x'], M.TANK['y']
    nose, tail = M.TANK['nose'], M.TANK['tail']
    n0 = nose - 0.62
    zs = [tail + (0.62 * (k / 4) ** 0.8) for k in range(5)] + [n0 + 0.62 * (1 - (1 - k / 5) ** 1.6) for k in range(5)]
    prof = [(0.0, tail)] + [(tank_r(z), z) for z in zs] + [(0.0, nose)]
    body = kit.lathe(prof, segments=24)
    shipkit.aim(body, '+z')
    kit.move(body, tx, ty, 0.0)
    lamp = Vector(M.TIP_LAMP)
    bore = shipkit.beam(lamp - LAMP_N * 0.035, lamp + LAMP_N * 0.08, LAMP_R, segments=24)
    body = kit.carve(body, bore)
    out = [('accent', body)]
    cup = kit.lathe([(0.0, -0.034), (LAMP_R - 0.001, -0.034), (LAMP_R - 0.001, -0.010), (0.0, -0.010)], 24)  # the dark floor under the page's lens
    rim = kit.lathe([(LAMP_R - 0.004, -0.012), (LAMP_R + 0.008, 0.004), (LAMP_R - 0.004, 0.016)], 24, closed=True)
    for paint, bm in (('dark', cup), ('metal', rim)):
        shipkit.along(bm, LAMP_N)
        kit.move(bm, *lamp)
        out.append((paint, bm))
    cap = kit.lathe([(0.0, -0.01), (0.034, -0.01), (0.034, 0.004), (0.026, 0.012), (0.0, 0.012)], 16)
    kit.move(cap, tx, ty + M.TANK['r'] - 0.002, 0.30)            # the fuel cap: a flush bright disc with a chamfer
    out.append(('bright', cap))
    for dy in (0.05, -0.05):                                 # static wicks off the tail cone
        z0 = tail + 0.10
        a = Vector((tx + 0.03, ty + dy * 0.6, z0))
        out.append(('metal', shipkit.beam(a, a + Vector((0.01, dy * 0.5, -0.16)), 0.004, segments=4)))
    for x in (5.7,):
        a = Vector((x, M.wing_y(x, 0.99), te(x) + 0.01))
        out.append(('metal', shipkit.beam(a, a + Vector((0.0, -0.02, -0.13)), 0.004, segments=4)))
    return out


# ---------------------------------------------------------------------------------------------
# The glove and intake

def rake_k(z):
    lip2 = M.LIP - 0.42
    if z >= lip2 - 1e-6:
        return 1.0
    if z >= 1.60:
        return 0.5 + 0.5 * (z - 1.60) / (lip2 - 1.60)
    if z >= 0.0:
        return 0.5 * z / 1.60
    return 0.0


def rake(bm, k=None):
    for v in bm.verts:
        kk = rake_k(v.co.z) if k is None else k
        v.co.z -= kk * M.SLANT * (v.co.x - MOUTH[0])
    return bm


def oval_sweep(profile, rx, ry, n=2.4, segs=14):
    """A closed loop profile of (dr, z) swept round the mouth's oval (dr grows both half-axes)."""
    bm = bmesh.new()
    rings = []
    for j in range(segs):
        a = math.tau * j / segs
        ring = []
        for dr, z in profile:
            px, py = kit.superpoint(rx + dr, ry + dr, a, n)
            ring.append(bm.verts.new((MOUTH[0] + px, MOUTH[1] + py, z)))
        rings.append(ring)
    m = len(profile)
    for j in range(segs):
        a, b = rings[j], rings[(j + 1) % segs]
        for i in range(m):
            k = (i + 1) % m
            bm.faces.new((a[i], a[k], b[k], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def oval_slab(rx, ry, z0, z1, n=2.4, segs=24):
    bm = bmesh.new()
    lo, hi = [], []
    for j in range(segs):
        px, py = kit.superpoint(rx, ry, math.tau * j / segs, n)
        lo.append(bm.verts.new((MOUTH[0] + px, MOUTH[1] + py, z0)))
        hi.append(bm.verts.new((MOUTH[0] + px, MOUTH[1] + py, z1)))
    for j in range(segs):
        k = (j + 1) % segs
        bm.faces.new((lo[j], lo[k], hi[k], hi[j]))
    bm.faces.new(lo)
    bm.faces.new(list(reversed(hi)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def glove():
    st = M.pod_stations(M.POD_JOINT, 3.0)
    g = shipkit.fuselage(st, segments=14, ring=0.7)
    rake(g)
    lip = M.LIP
    hole = rake(oval_slab(MRX - 0.004, MRY - 0.004, lip - 1.05, lip + 0.4), 1.0)
    cut_wing = kit.copy(hole)                                # the duct runs on into the wing's root
    g = kit.carve(g, hole)
    out = []
    # the lip: a rounded ring of 2.5 cm radius in satin metal, its outside sunk into the glove's face
    arc = [(0.007 + 0.025 * math.cos(math.radians(t)), lip - 0.025 + 0.025 * math.sin(math.radians(t))) for t in range(180, -1, -60)]
    out.append(('metal', rake(oval_sweep([(-0.018, lip - 0.09)] + arc + [(0.032, lip - 0.09)], MRX, MRY, segs=24), 1.0)))
    # the duct: a dark wall running back half a metre to a dark compressor face
    out.append(('dark', rake(oval_sweep([(-0.020, lip - 0.07), (-0.002, lip - 0.07), (-0.002, lip - 0.56)], MRX, MRY, segs=24), 1.0)))
    out.append(('dark', rake(oval_slab(MRX - 0.015, MRY - 0.015, lip - 0.55, lip - 0.50), 1.0)))
    # splitter plate, 6 cm off the body side, on two struts
    xs = M.INTAKE['x'][0] - M.INTAKE['splitter']
    sp = kit.extrude([(lip + 0.22, 1.36), (lip + 0.22, 1.60), (lip + 0.10, 1.66), (lip - 0.20, 1.66), (lip - 0.20, 1.30), (lip + 0.10, 1.30)], 0.012, bevel=0.003, plane='zy', at=(xs, 0, 0))
    out.append(('metal', rake(sp, 1.0)))
    for yy in (1.47,):
        out.append(('metal', rake(shipkit.beam((xs, yy, lip - 0.12), (xs + 0.09, yy, lip - 0.16), 0.008, square=True), 1.0)))
    return g, out, cut_wing


# ---------------------------------------------------------------------------------------------
# Wells and the bay

def well_box():
    w = M.MAIN_WELL
    roof = M.wing_top(w['x'][0]) - w['roof_under_top']
    return (w['x'][0], w['x'][1], 0.9, roof, w['z'][0], w['z'][1])


def under_y(x, z):
    """The underside's height at (x, z) on +x: the lower of the glove and the wing."""
    ys = []
    st = M.pod_stations(-1.75, 0.0)
    a, b = st[0], st[-1]
    k = (z - a['z']) / (b['z'] - a['z'])
    r = {key: a[key] + (b[key] - a[key]) * k for key in ('rx', 'ry', 'cx', 'cy', 'n')}
    d = abs(x - r['cx']) / r['rx']
    if d < 1.0:
        ys.append(r['cy'] - r['ry'] * (1 - d ** r['n']) ** (1 / r['n']))
    if x >= X0:
        ys.append(M.wing_y(x, (le(x) - z) / (le(x) - te(x)), True))
    return min(ys) if ys else 1.3


def well_lining():
    """The main well's lining in primed structure: the roof, four walls down to the skin, three
    stringers across the roof and a hydraulic run with its clamps."""
    x0, x1, _, roof, z0, z1 = well_box()
    out = [('structure', cube(x0 + 0.004, x1 - 0.004, roof - 0.008, roof + 0.012, z0 + 0.004, z1 - 0.004))]
    xs = [x0 + (x1 - x0) * k / 8 for k in range(9)]
    for z, dz in ((z0 + 0.004, 0.006), (z1 - 0.010, 0.006)):  # fore and aft walls follow the skin's line
        pts = [(x, under_y(x, z) + 0.006) for x in xs] + [(x1, roof + 0.004), (x0, roof + 0.004)]
        out.append(('structure', kit.extrude(pts[::-1], dz, bevel=0.0, plane='xy', at=(0, 0, z + dz / 2))))
    for x in (x0 + 0.004, x1 - 0.010):
        zs = [z0 + (z1 - z0) * k / 6 for k in range(7)]
        pts = [(z, under_y(x, z) + 0.006) for z in zs] + [(z1, roof + 0.004), (z0, roof + 0.004)]
        out.append(('structure', kit.extrude(pts, 0.006, bevel=0.0, plane='zy', at=(x + 0.003, 0, 0))))
    for z in (z0 + 0.12, (z0 + z1) / 2 + 0.17, z1 - 0.10):     # stringers, clear of the folded leg's line
        out.append(('structure', cube(x0 + 0.01, x1 - 0.01, roof - 0.035, roof, z - 0.008, z + 0.008)))
    return out
    run = shipkit.pipe_run([(x0 + 0.02, roof - 0.05, z1 - 0.04), (x0 + 0.35, roof - 0.025, z1 - 0.05), (x1 - 0.25, roof - 0.025, z1 - 0.05), (x1 - 0.02, roof - 0.05, z1 - 0.12)], 0.011, clamp_every=0.9, segments=6, steps=3)
    out.append(('metal', run['pipe']))
    return out


def build(stand):
    plus, minus = [], []                                     # (paint, bmesh): mirrored, +x only
    w = wing()
    g, intake, cut_wing = glove()
    wb = well_box()
    w = kit.carve(w, cut_wing)
    w = kit.carve(w, cube(*wb))
    plus += well_lining()
    # main well: cut up into the glove (outboard of it the wing's own underside is the well's roof)
    g = kit.carve(g, cube(*wb))
    plus += intake
    plus.append(('hull', g))
    for a, b, act in ((FLAP[0], FLAP[1], 2.9), (ELEVON[0], ELEVON[1], 4.6)):
        plus.append(('hull', surface(a, b)))
        plus += [('hull', f) for f in fairings(a, b, act)]
    plus += skin(True)
    minus_only = [('shield', shield_skin(False))]           # (paint, bmesh): -x only, mirrored there
    plus += tank()
    # the -x wing before the ladder bay
    mw = kit.copy(w)                                         # the -x wing, before the ladder bay is cut
    plus_only = []                                           # (paint, bmesh): +x only
    bx0, bx1 = M.LADDER_BAY_X
    bz0, bz1 = M.LADDER['bay']
    roof = M.wing_top(bx0) - 0.05
    w = kit.carve(w, cube(bx0, bx1, 0.9, roof, bz0, bz1 + 0.5))
    plus_only.append(('hull', w))
    plus_only += [('metal', t) for t in walkway_trim()]
    plus_only.append(('dark', cube(bx0 + 0.004, bx1 - 0.004, roof - 0.008, roof + 0.012, bz0 + 0.004, bz1 - 0.03)))
    for x in (bx0 + 0.004, bx1 - 0.010):                     # the bay's side walls lined down to the skin
        zs = [bz0 + (bz1 - 0.03 - bz0) * k / 5 for k in range(6)]
        pts = [(z, under_y(x, z) + 0.006) for z in zs] + [(bz1 - 0.03, roof + 0.004), (bz0, roof + 0.004)]
        plus_only.append(('dark', kit.extrude(pts, 0.006, bevel=0.0, plane='zy', at=(x + 0.003, 0, 0))))
    gx, gy, gz = M.GRIP
    plate = kit.box(0.14, 0.012, 0.10, at=(gx, M.wing_top(gx) + 0.002, gz), bevel=0.003)
    plate = kit.carve(plate, kit.box(0.08, 0.05, 0.03, at=(gx, M.wing_top(gx), gz)))
    plus_only.append(('metal', plate))
    plus_only.append(('dark', kit.box(0.078, 0.01, 0.028, at=(gx, M.wing_top(gx) - 0.002, gz), bevel=0.0)))
    plus.append(('hull_minus', mw))
    pieces = {}
    for paint, bm in plus:
        if paint == 'hull_minus':
            pieces.setdefault('hull', []).append(kit.mirror(bm))
            continue
        pieces.setdefault(paint, []).append(kit.mirror(kit.copy(bm)))
        pieces[paint].append(bm)
    plus_only.append(('shield', shield_skin(True)))
    for paint, bm in minus_only:
        pieces.setdefault(paint, []).append(kit.mirror(bm))
    for paint, bm in plus_only:
        pieces.setdefault(paint, []).append(bm)
    for paint, shapes in pieces.items():
        stand.add('body', paint, kit.join(*shapes))
