# The Wasp's two engine nacelles, built by world/ships/blender/build.py: each a small turbofan
# held out at the end of the beam. A smooth round core under yellow cowl panels with 1 cm seams,
# split at z -0.20 and 1.30 and along the cowl's edges; a rolled bare-metal intake lip whose aft
# collar steps 7 mm proud over the panels' ends, a dark duct and a fan of 14 twisted blades behind
# a spinner; aft, a narrow actuator ring stepping down onto 12 shingled steel petals (each laps
# the next) converging to 0.66 of the cowl's diameter, heat-toned on their last third, a
# heat-toned liner and a tail cone on four vanes; the
# pylon fairing under the beam's end; the main gear's well in each belly; quarter-turn fasteners,
# proud latch bodies with handles, a five-knuckle hinge along the cowl's top, an oil-filler door, a
# louvre, a drain mast, the navigation lamp (faired base, lens, clear teardrop cover) and the strobe. The port cowl (the upper inboard quarter, z -0.20 to 1.30) is
# its own node, 'cowl', over a hollow engine bay lined dark; starboard has the same cowl fixed.
#
# Frame: the contract's, metres, +z the nose, +y up, the deck at y 0, +x port. The port nacelle is
# built on its axis (M.POD x 3.40, y 1.36) and mirrored for starboard; round the axis, u is the
# angle from the top toward +x (outboard on the port side).
#
# For the page:
# - free for markings (M.MARKS 'nacelle', 'bands'): each nacelle's outboard and upper flank,
#   z -0.40 to 1.74, is skin panels at radius M.pod_r(z) + 0.004 (the cowl door + 0.003); only
#   seams, flush fasteners (2 mm), the louvre (outboard, z -0.10, below the axis), the oil door
#   (outboard, z 0.95, 2 mm), the latches and the lamps stand on it; the band z 1.70 to 1.915 is
#   plain panel, the metal lip from 1.918.
# - the port engine bay (M.ENGINE_BAY): open under the cowl from z -0.205 to 1.305, lined dark at
#   radius min(0.325, M.pod_r(z) - 0.016); the bay is narrower than 0.325 forward of z 0.80,
#   where the nacelle itself is (M.pod_r 0.313 at z 1.30).
# - the cowl node: pivot M.COWL_PIVOT; hinge knuckles on the axis there from z -0.16 to 1.26.
# - M.PLUME: the nozzle's exit plane is z -0.85 (petals' inner radius 0.214 there, outer 0.219 to
#   0.225); the throat is clear back from the exit to z -0.712, where the tail cone's tip ends.
# - M.LAMPS 'port' / 'starboard': the lens's middle; the strobes' lens domes at M.LAMPS['strobes'].
# - M.MAIN_WELL: open, 0.25 deep under the skin, for the gear part's leg and doors.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
X, Y = M.POD['x'], M.POD['y']
R = M.pod_r
SEAM = 0.005                                                        # half a seam's width, metres
LIP_Z = M.POD['z1']                                                 # the intake lip's plane
FAN_Z = LIP_Z - M.POD['fan']                                        # the fan face
WELL = M.MAIN_WELL
COWL_U = (-math.pi / 2, 0.0)                                        # the port cowl, round from the inboard side to the top


def at(u, z, r):
    """The point u round the axis from the top toward +x, at z, r out from the axis."""
    return Vector((X + r * math.sin(u), Y + r * math.cos(u), z))


def skin(lift=0.0):
    """The nacelle's skin as a surface(u, v=z, off) for shipkit.panel and kit.shell."""
    return lambda u, v, off: at(u, v, R(v) + lift + off)


def normal(u):
    return Vector((math.sin(u), math.cos(u), 0.0))


def span(a, b, k):
    return [a + (b - a) * i / k for i in range(k + 1)]


def rev(loop, seg=32, u0=0.0, u1=TAU):
    """A closed profile loop of (r, z) turned about the nacelle's axis from u0 to u1; a part turn is
    capped at both ends. A point of r 0 is a pole."""
    bm = bmesh.new()
    whole = abs(u1 - u0 - TAU) < 1e-9
    n = seg if whole else seg + 1
    rings = []
    for r, z in loop:
        if r < 1e-6:
            v = bm.verts.new(at(0.0, z, 0.0))
            rings.append([v] * n)
        else:
            rings.append([bm.verts.new(at(u0 + (u1 - u0) * j / seg, z, r)) for j in range(n)])
    m = len(rings)
    for i in range(m):
        a, b = rings[i], rings[(i + 1) % m]
        for j in range(seg):
            k = (j + 1) % n
            c = []
            for v in (a[j], a[k], b[k], b[j]):
                if v not in c:
                    c.append(v)
            if len(c) >= 3:
                try:
                    bm.faces.new(c)
                except ValueError:
                    pass
    if not whole:
        for j in (0, n - 1):
            cap = []
            for ring in rings:
                if ring[j] not in cap:
                    cap.append(ring[j])
            bm.faces.new(cap)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def band(z0, z1, outer, inner, k=3, inner_k=None):
    """A profile loop between z0 and z1: radius outer(z) on the outside, inner(z) on the inside."""
    zs = span(z0, z1, k)
    zi = span(z0, z1, inner_k if inner_k is not None else k)
    return [(outer(z), z) for z in zs] + [(inner(z), z) for z in reversed(zi)]


def hexa(corners):
    """A solid from 8 corners: the bottom four then the top four, each going round the same way."""
    bm = bmesh.new()
    v = [bm.verts.new(c) for c in corners]
    for f in ((0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        bm.faces.new([v[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def stud(u, z, r=0.0055, h=0.002, seg=6, lift=0.004):
    """A quarter-turn fastener: a low domed head standing h proud of the skin at (u, z)."""
    bm = bmesh.new()
    base = R(z) + lift - 0.003
    top = R(z) + lift + h
    c = at(u, z, R(z))
    nrm, along = normal(u), Vector((0, 0, 1))
    side = along.cross(nrm)
    ring = lambda rad, out: [bm.verts.new(c + nrm * out + (side * math.cos(TAU * i / seg) + along * math.sin(TAU * i / seg)) * rad) for i in range(seg)]
    low = ring(r, base - R(z))
    high = ring(r * 0.8, top - R(z) - h * 0.3)
    tip = bm.verts.new(c + nrm * (top - R(z)))
    for i in range(seg):
        j = (i + 1) % seg
        bm.faces.new((low[i], low[j], high[j], high[i]))
        bm.faces.new((high[i], high[j], tip))
    bm.faces.new(low[::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def strip(u0, u1, z0, z1, d0, d1, nu=2, nv=2):
    """A slab on the skin between u0..u1 and z0..z1, from d0 to d1 off it (closed)."""
    def loop_at(u):
        out = [(R(z) + d1, z) for z in span(z0, z1, nv)]
        return out + [(R(z) + d0, z) for z in reversed(span(z0, z1, nv))]
    return rev(loop_at(0), nu, u0, u1)


def petal(u, w, z0, z1, pr, nv, t=0.005, lap=0.006):
    """One nozzle petal round u, w either side, from z0 aft to z1: a curved plate t thick on the
    radius pr(z), its leading side (u + w) raised lap so it rides over the next petal's edge."""
    bm = bmesh.new()
    nu = 2
    grid = []
    for side in (0.0, t):
        rows = []
        for k in range(nv + 1):
            z = z0 + (z1 - z0) * k / nv
            row = []
            for j in range(nu + 1):
                s = j / nu
                row.append(bm.verts.new(at(u - w + 2 * w * s, z, pr(z) + side + lap * s)))
            rows.append(row)
        grid.append(rows)
    a, b = grid
    for k in range(nv):
        for j in range(nu):
            bm.faces.new((a[k][j], a[k + 1][j], a[k + 1][j + 1], a[k][j + 1]))
            bm.faces.new((b[k][j], b[k][j + 1], b[k + 1][j + 1], b[k + 1][j]))
    rim = [(k, 0) for k in range(nv)] + [(nv, j) for j in range(nu)] + [(k, nu) for k in range(nv, 0, -1)] + [(0, j) for j in range(nu, 0, -1)]
    for n in range(len(rim)):
        (k0, j0), (k1, j1) = rim[n], rim[(n + 1) % len(rim)]
        bm.faces.new((a[k0][j0], a[k1][j1], b[k1][j1], b[k0][j0]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


class Parts:
    def __init__(self):
        self.pieces = {}

    def add(self, node, paint, bm):
        if isinstance(bm, dict):
            for role, one in bm.items():
                self.add(node, paint[role] if isinstance(paint, dict) else paint, one)
            return
        self.pieces.setdefault((node, paint), []).append(bm)


def well(p):
    """The main leg's well in the belly: a dark-lined box 0.25 deep, two ribs, a lip, a line."""
    hw, z0, z1 = WELL['half'], WELL['z0'], WELL['z1']
    floor = Y - R(0.1) + 0.25
    mouth = Y - R(0.1) + 0.03                                       # the walls run up into the skin
    slab = lambda x0, x1, y0, y1, za, zb: hexa([(x0, y0, za), (x1, y0, za), (x1, y0, zb), (x0, y0, zb), (x0, y1, za), (x1, y1, za), (x1, y1, zb), (x0, y1, zb)])
    t = 0.012
    for piece in (slab(X - hw - t, X + hw + t, floor, floor + t, z0 - t, z1 + t),
                  slab(X - hw - t, X - hw, mouth - 0.06, floor + 0.002, z0 - t, z1 + t), slab(X + hw, X + hw + t, mouth - 0.06, floor + 0.002, z0 - t, z1 + t),
                  slab(X - hw, X + hw, mouth - 0.06, floor + 0.002, z0 - t, z0), slab(X - hw, X + hw, mouth - 0.06, floor + 0.002, z1, z1 + t)):
        p.add('body', 'dark', piece)
    for z in (z0 + 0.22, z0 + 0.47):                                # ribs across the roof
        p.add('body', 'strut', slab(X - hw + 0.001, X + hw - 0.001, floor - 0.03, floor + 0.001, z - 0.007, z + 0.007))
    run = shipkit.pipe_run([(X + hw - 0.018, floor - 0.03, z1 - 0.02), (X + hw - 0.02, floor - 0.04, z0 + 0.35), (X + hw - 0.015, floor - 0.10, z0 + 0.06)], 0.006, clamp_every=0.3, segments=5, steps=2)
    p.add('body', {'pipe': 'metal', 'clamps': 'strut'}, run)
    ua = math.asin(hw / R(0.1)) + 0.004
    ub = ua + 0.055
    for u0, u1 in ((math.pi + ua, math.pi + ub), (math.pi - ub, math.pi - ua)):   # the lip round the mouth
        p.add('body', 'plate', strip(u0, u1, z0 - 0.04, z1 + 0.04, -0.008, 0.007, 2, 2))
    for z in ((z0 - 0.045, z0 - 0.002), (z1 + 0.002, z1 + 0.045)):
        p.add('body', 'plate', strip(math.pi - ua - 0.0, math.pi + ua, z[0], z[1], -0.009, 0.0065, 3, 1))


def nacelle(open_bay):
    """One nacelle on the port side; open_bay: the cowl is its own node over a hollow bay."""
    p = Parts()
    cowl = 'cowl' if open_bay else 'body'
    gu = lambda z: SEAM / R(z)
    # ---- the core under the panels (seen in the seams) and the engine bay ----
    p.add('body', 'seam', rev(band(-0.56, -0.20, lambda z: R(z) - 0.006, lambda z: 0.24, 1, 1), 12))
    p.add('body', 'seam', rev(band(1.30, 1.94, lambda z: R(z) - 0.006, lambda z: 0.276, 1, 1), 12))
    if open_bay:
        p.add('body', 'dark', rev(band(-0.22, 1.32, lambda z: R(z) - 0.006, lambda z: min(0.325, R(z) - 0.016), 2), 18, 0.0, 1.5 * math.pi))
        for z in (-0.22, 1.32):                                     # the bay's bulkheads
            p.add('body', 'dark', rev([(0.0, z - 0.015), (R(z) - 0.008, z - 0.015), (R(z) - 0.008, z + 0.015), (0.0, z + 0.015)], 12))
        edge = lambda z: R(z) - 0.0105
        frame = [strip(1.5 * math.pi, 1.5 * math.pi + 0.05, -0.215, 1.315, -0.026, -0.0105, 1, 3),
                 strip(TAU - 0.05, TAU, -0.215, 1.315, -0.026, -0.0105, 1, 3),
                 strip(1.5 * math.pi + 0.02, TAU - 0.02, -0.218, -0.17, -0.025, -0.0115, 6, 1),
                 strip(1.5 * math.pi + 0.02, TAU - 0.02, 1.27, 1.318, -0.025, -0.0115, 6, 1)]
        for f in frame:
            p.add('body', 'plate', f)
    else:
        p.add('body', 'seam', rev(band(-0.21, 1.31, lambda z: R(z) - 0.006, lambda z: 0.24, 1, 1), 12))
    # ---- the cowl door (port: the node) and its stiffeners ----
    cu0, cu1 = COWL_U[0] + gu(0.5), COWL_U[1] - gu(0.5)
    door = rev(band(-0.195, 1.295, lambda z: R(z) + 0.003, lambda z: R(z) - 0.011, 3), 12, cu0, cu1)
    p.add(cowl, 'accent', door)
    if open_bay:
        for z in (0.30, 0.90):
            p.add(cowl, 'plate', strip(cu0 + 0.03, cu1 - 0.03, z, z + 0.022, -0.028, -0.010, 8, 1))
        p.add(cowl, 'plate', strip(cu0 + 0.01, cu0 + 0.05, -0.17, 1.27, -0.022, -0.010, 1, 4))
    # ---- the panels: three bands, split along the cowl's edges and round the well ----
    wu = math.asin(WELL['half'] / R(0.1)) + 0.06
    plan = [
        (1.30, 1.925, -math.pi / 2, math.pi / 2, 8, 2), (1.30, 1.925, math.pi / 2, 1.5 * math.pi, 8, 2),
        (-0.20, 1.30, 0.0, math.pi / 2, 7, 3),
        (-0.20, 1.30, math.pi / 2, math.pi - wu, 4, 3), (-0.20, 1.30, math.pi + wu, 1.5 * math.pi, 4, 3),
        (WELL['z1'] + 0.05, 1.30, math.pi - wu, math.pi + wu, 4, 2),
        (-0.55, -0.20, -math.pi / 2, math.pi / 2, 10, 1), (-0.55, -0.20, math.pi / 2, math.pi - wu, 5, 1),
        (-0.55, -0.20, math.pi + wu, 1.5 * math.pi, 5, 1), (-0.55, WELL['z0'] - 0.05, math.pi - wu, math.pi + wu, 4, 1),
    ]
    for z0, z1, u0, u1, nu, nv in plan:
        g = gu((z0 + z1) / 2)
        p.add('body', 'accent', shipkit.panel(skin(), u0 + g, u1 - g, z0 + SEAM, z1 - SEAM, depth=0.004, sink=0.018, nu=nu, nv=nv, closed=False))
    well(p)
    # ---- the intake: a rolled lip, the duct, the fan and its spinner ----
    ro = R(1.93) + 0.011                                            # the collar stands 7 mm proud of the panels: a clean step, no fight
    lip = [(R(1.918) - 0.006, 1.918), (ro, 1.924), (ro, 2.000), (0.287, 2.045), (0.270, 2.052),
           (0.266, 1.918)]
    p.add('body', 'metal', rev(lip, 24))
    duct = [(0.279, 1.96), (0.279, FAN_Z - 0.10), (0.0, FAN_Z - 0.10), (0.262, FAN_Z - 0.07), (0.268, 1.96)]
    p.add('body', 'dark', rev(duct, 16))
    spinner = [(0.0, FAN_Z + 0.115), (0.045, FAN_Z + 0.088), (0.074, FAN_Z + 0.035), (0.084, FAN_Z - 0.01), (0.084, FAN_Z - 0.075), (0.0, FAN_Z - 0.075)]
    p.add('body', 'hull', rev(spinner, 12))
    blades = []
    n = 14
    for b in range(n):
        u = TAU * b / n
        stations = []
        for r, pitch, chord, sweep in ((0.07, 58, 0.060, 0.0), (0.15, 46, 0.066, 0.006), (0.258, 31, 0.072, 0.016)):
            a = math.radians(pitch)
            t = Vector((math.cos(u), -math.sin(u), 0.0))            # the way the fan turns at u
            ax = Vector((0, 0, 1))
            c = at(u, FAN_Z - 0.005 + sweep, r)
            chordv = (ax * math.sin(a) + t * math.cos(a)) * (chord / 2)
            thick = (ax * math.cos(a) - t * math.sin(a)) * (0.0045 if r < 0.2 else 0.0025)
            stations.append([c + chordv, c + thick, c - chordv, c - thick])
        bm = bmesh.new()
        rings = [[bm.verts.new(q) for q in s] for s in stations]
        for lo, hi in zip(rings, rings[1:]):
            for i in range(4):
                j = (i + 1) % 4
                bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        blades.append(bm)
    p.add('body', 'metal', kit.join(*blades))
    # ---- the fastener row behind the lip ----
    p.add('body', 'metal', kit.join(*[stud(TAU * (i + 0.5) / 8, 1.885, seg=4) for i in range(8)]))
    # ---- the nozzle: a narrow actuator ring, 12 shingled petals, liner, tail cone on vanes ----
    ring = [(R(-0.545) - 0.004, -0.540), (R(-0.55) + 0.004, -0.552),
            (0.284, -0.606), (0.256, -0.606)]                                            # a narrow band stepping down onto the petals' roots
    p.add('body', 'nozzle', rev(ring, 24))
    petals = M.POD['petals']
    pr = lambda z: 0.214 + 0.060 * ((z + 0.85) / 0.25) ** 0.8         # a petal's inner radius: 0.274 at its root, the throat's 0.214 at the exit
    w = TAU / petals * 0.60                                         # half a petal's width: each laps 20 percent over the next
    for i in range(petals):                                         # one smooth steel petal each, its end sunk in the rolled lip
        u = TAU * (i + 0.5) / petals
        p.add('body', 'nozzle', petal(u, w, -0.600, -0.832, pr, 1))
    rim = [(0.209, -0.826), (0.237, -0.822), (0.234, -0.850), (0.209, -0.846)]
    p.add('body', 'heat', rev(rim, 24))                             # one rolled exit lip, heat-toned, over the petals' ends
    liner = [(0.0, -0.50), (0.262, -0.50), (pr(-0.80) - 0.004, -0.80), (pr(-0.80) - 0.010, -0.80), (0.0, -0.515)]
    p.add('body', 'heat', rev(liner, 16))
    cone = [(0.0, -0.512), (0.150, -0.512), (0.150, -0.560), (0.095, -0.650), (0.0, -0.700)]
    p.add('body', 'metal', rev(cone, 16))                           # the exit cone, its tip 15 cm inside the exit plane
    holder = [(0.168, -0.640), (0.194, -0.670), (0.168, -0.658), (0.142, -0.670)]
    p.add('body', 'heat', rev(holder, 16))                          # the flame-holder ring, a V gutter 18 cm inside the exit
    for k in range(4):                                              # the vanes holding the cone
        u = TAU * (k + 0.5) / 4
        nrm, side = normal(u), Vector((math.cos(u), -math.sin(u), 0))
        c = []
        for d in (-0.005, 0.005):
            for r, z in ((0.14, -0.53), (0.256, -0.53), (0.252, -0.66), (0.13, -0.66)):
                c.append(Vector((X, Y, z)) + nrm * r + side * d)
        p.add('body', 'nozzle', hexa(c))
    # ---- fittings ----
    studs = []
    for z in span(-0.14, 1.24, 3):                                  # the cowl's edges: top and foot
        studs.append(stud(COWL_U[1] - 0.04, z, lift=0.003, seg=5))
        studs.append(stud(COWL_U[0] + 0.04, z, lift=0.003, seg=5))
    for u in (-math.pi / 4,):
        studs.append(stud(u, -0.16, lift=0.003))
        studs.append(stud(u, 1.26, lift=0.003))
    p.add(cowl, 'metal', kit.join(*studs))
    hinge_r = 0.012
    hy = M.COWL_PIVOT[1] - Y
    knots = span(-0.16, 1.26, 5)
    for k, (z0, z1) in enumerate(zip(knots[:-1], knots[1:])):
        knuckle = kit.cylinder(hinge_r, z1 - z0 - 0.010, at=(X, Y + hy, (z0 + z1) / 2), axis='z', segments=6, bevel=0.0)
        p.add(cowl if k % 2 else 'body', 'strut', knuckle)
    for z, u, node in ((0.05, COWL_U[0] + 0.07, cowl), (0.45, COWL_U[0] + 0.07, cowl), (0.85, COWL_U[0] + 0.07, cowl), (1.15, COWL_U[0] + 0.07, cowl),
                       (0.55, math.pi / 2 - 0.06, 'body'), (1.05, math.pi / 2 - 0.06, 'body')):   # four on the cowl's foot, two on the side panel's
        nrm = normal(u)
        c = at(u, z, R(z) + 0.004)
        side = Vector((0, 0, 1)).cross(nrm)
        corners = []
        for d in (-0.004, 0.0025):
            for dz, ds in ((-0.048, -0.015), (0.048, -0.015), (0.048, 0.015), (-0.048, 0.015)) if d < 0 else ((-0.042, -0.011), (0.042, -0.011), (0.042, 0.011), (-0.042, 0.011)):
                corners.append(c + nrm * d + Vector((0, 0, dz)) + side * ds)
        p.add(node, 'strut', hexa(corners))
        grip = []                                               # the handle: a bar along the body, proud of it
        for d, dz, ds in ((0.0025, 0.036, 0.007), (0.0065, 0.030, 0.0045)):
            for a_, b_ in ((-dz, -ds), (dz, -ds), (dz, ds), (-dz, ds)):
                grip.append(c + nrm * d + Vector((0, 0, a_ + 0.004)) + side * b_)
        p.add(node, 'black', hexa(grip))
    oil = kit.shell(skin(), 1.05, 1.27, 0.86, 1.00, depth=0.006, sink=0.004, chamfer=0.002, nu=3, nv=2)
    p.add('body', 'accent', oil)
    p.add('body', 'red', stud(1.16, 0.98, r=0.007, h=0.003, lift=0.0055))
    lou = shipkit.grille(0.15, 0.085, slats=3, depth=0.016, tilt=42)
    shipkit.place_all(lou, at(math.pi / 2 + 0.35, -0.10, R(-0.10) + 0.003), normal(math.pi / 2 + 0.35), up=(0, 0, 1))
    p.add('body', {'frame': 'plate', 'slats': 'metal', 'back': 'dark'}, lou)
    mast = [Vector((X, Y - R(-0.42) + 0.01, -0.40)), Vector((X, Y - R(-0.42) - 0.06, -0.46))]
    p.add('body', 'metal', shipkit.beam(mast[0], mast[1], 0.006, segments=6))
    lamp = Vector(M.LAMPS['port'])                                  # a faired base, the red lens, a clear teardrop cover over it
    p.add('body', 'hull', kit.ball(0.030, at=(lamp.x - 0.022, lamp.y, lamp.z - 0.012), segments=8, rings=4, squash=(0.75, 0.85, 2.6)))
    p.add('body', 'lamp_port', kit.ball(0.0115, at=(lamp.x - 0.002, lamp.y, lamp.z), segments=8, rings=4, squash=(1.0, 1.0, 1.6)))
    p.add('body', 'glass', kit.ball(0.019, at=(lamp.x - 0.006, lamp.y, lamp.z + 0.004), segments=16, rings=5, squash=(0.8, 0.85, 2.0)))
    strobe = Vector(M.LAMPS['strobes'][0])
    p.add('body', 'hull', shipkit.beam(Vector((X + R(strobe.z) - 0.01, strobe.y, strobe.z)), Vector((strobe.x - 0.008, strobe.y, strobe.z)), 0.016, segments=12))
    p.add('body', 'lens', kit.ball(0.0155, at=(strobe.x, strobe.y, strobe.z), segments=16, rings=4))
    # ---- the pylon fairing in the corner under the beam's end ----
    sec = [(2.93, 1.302), (3.00, 1.262), (3.05, 1.222), (3.09, 1.188), (3.13, 1.160), (3.17, 1.150), (3.18, 1.31)]
    corner = (3.15, 1.30)
    loops = []
    bm = bmesh.new()
    for z, f in ((-0.44, 0.12), (-0.30, 1.0), (0.32, 1.0), (0.46, 0.12)):
        loops.append([bm.verts.new((corner[0] + (x - corner[0]) * f, corner[1] + (y - corner[1]) * f, z)) for x, y in sec])
    for lo, hi in zip(loops, loops[1:]):
        for i in range(len(sec)):
            j = (i + 1) % len(sec)
            bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bm.faces.new(loops[0][::-1])
    bm.faces.new(loops[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    p.add('body', 'plate', bm)
    return p


def build(stand):
    port = nacelle(True)
    starboard = nacelle(False)
    for (node, paint), bms in port.pieces.items():
        for bm in bms:
            stand.add(node, paint, bm)
    swap = {'lamp_port': 'lamp_starboard'}
    for (node, paint), bms in starboard.pieces.items():
        for bm in bms:
            stand.add('body', swap.get(paint, paint), kit.mirror(bm, 'x'))
