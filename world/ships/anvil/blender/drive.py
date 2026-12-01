# Anvil's drive in Blender: the beam (a straight high wing) with its drooped flaperons and their
# hinge fairings, the spindle housings at its tips, both ducted pods standing on end on the berth
# (intake up, nozzle down) with their fans, the three landing legs (twin wheels on a trailing arm
# from an oleo) and the six bay doors hanging open, with the red rims round the bays' mouths.
# Frame: the contract's: metres, +z the nose, +y up, the deck at y = 0, +x port. Every number is
# a name in measures.py; the port pod and the port leg are built once and mirrored.
#
# For the page:
#   - the beam's top is left smooth (no seam, no step) for the livery at x +-1.7, +-4.3, +-6.6,
#     0.72 m along the span each, between 0.48 and 0.66 of the chord (z -0.55 to -1.02), facing up
#   - each pod's outer face at a -1.15 (POD_STENCIL: r 0.912, 0.6 m round by 0.13 m, facing out
#     along +-x) is smooth for BEWARE OF BLAST
#   - the nozzles' throat discs (paint 'throat', r 0.49, facing down at y POD y - 2.415) for the
#     drive's glow; the nav lamps ('lamp_port', 'lamp_starboard') at POD_NAV on the outer faces
#   - fan nodes spin about y at (+-POD x, POD y + POD_FAN a, POD z); pods turn about x on POD
#   - the bay doors at rest hang BAY_OPEN from shut; POSES gear-up shuts them
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
C = M.CHORD
LE = M.BEAM['z'][1]                                         # the leading edge's z
MID = M.BEAM_MID
PX, PY, PZ = M.POD['x'], M.POD['y'], M.POD['z']
SEG = 20                                                    # sides of the pods' lathes (20 to stay in the share)
FLAT = 0.1                                                  # how much the cowl's inboard face is pressed flat
HW = 0.105                                                  # the tyres' half width (WHEEL 'half' is 0.085: fatter, inside the bay)
TS = 16                                                     # sides of the tyres
LIVERY = [1.7, 4.3, 6.6]                                    # the beam's livery panels' middles (|x|)


def _half(f):
    """The beam's half thickness at f of the chord, with a 1.6 cm trailing edge."""
    return M.foil(max(f, 0.0), M.BEAM_T) * C + 0.0035 * f ** 3


def _z(f):
    return LE - f * C


def _rings(rings, closed=False, caps=True):
    """A skin through rings of points (each the same count, each a closed loop), capped."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    pairs = list(zip(vs, vs[1:])) + ([(vs[-1], vs[0])] if closed else [])
    n = len(vs[0])
    for a, b in pairs:
        for j in range(n):
            k = (j + 1) % n
            try:
                bm.faces.new((a[j], a[k], b[k], b[j]))
            except ValueError:
                pass
    if caps and not closed:
        bm.faces.new(list(reversed(vs[0])))
        bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _outward(bm):
    """A thin closed solid with every face turned outward, by its signed volume (recalc_face_normals
    guesses wrong on thin twisted blades)."""
    v = 0.0
    for f in bm.faces:
        p = [x.co for x in f.verts]
        for i in range(1, len(p) - 1):
            v += p[0].dot(p[i].cross(p[i + 1]))
    if v < 0:
        bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
    return bm


def _sheet(quads, up=True):
    """Thin seam ribbons lying on a skin: quads of four points, their tops only."""
    bm = bmesh.new()
    for q in quads:
        v = [bm.verts.new(p) for p in q]
        bm.faces.new(v if up else list(reversed(v)))
    return bm


# ---------------------------------------------------------------------------------------------
# The beam.

FWD = [0.755, 0.68, 0.6, 0.5, 0.4, 0.3, 0.2, 0.12, 0.06, 0.025, 0.007]
AFT = [1.0, 0.94, 0.88, 0.82]
FC = M.FLAP['hinge'] - 0.005                                # the cove's face, a centimetre ahead of the hinge


def _beam_ring(x, cut):
    up = [(x, MID + _half(f), _z(f)) for f in FWD]
    low = [(x, MID - _half(f), _z(f)) for f in reversed(FWD)]
    nose = [(x, MID, LE)]
    if cut:
        h = _half(FC)
        line = lambda t: (x, MID - h + 2 * h * t, _z(FC))
        aft_up = [line(t / 9) for t in (5, 6, 7, 8)]
        aft_low = [line(t / 9) for t in (1, 2, 3, 4)]
    else:
        aft_up = [(x, MID + _half(f), _z(f)) for f in AFT]
        aft_low = [(x, MID - _half(f), _z(f)) for f in reversed(AFT)]
    return aft_up + up + nose + low + aft_low


def beam(stand):
    a, b = M.FLAP['x']
    xs = [(-M.BEAM['tip'], 0), (-b - 0.02, 0), (-b, 1), (-a, 1), (-a + 0.02, 0), (a - 0.02, 0), (a, 1), (b, 1), (b + 0.02, 0), (M.BEAM['tip'], 0)]
    stand.add('body', 'hull', _rings([_beam_ring(x, cut) for x, cut in xs]), smooth=40)
    seams = []
    w = 0.0035
    for side in (1, -1):
        for x in [2.0, 3.6, 5.4]:                      # ribs outboard of the fairing, clear of the livery
            x *= side
            fs = [0.01, 0.04, 0.1, 0.2, 0.32, 0.46, 0.6, 0.74]
            for s, up in ((1, True), (-1, False)):
                q = []
                for f0, f1 in zip(fs, fs[1:]):
                    if s > 0 and any(abs(abs(x) - c) < 0.4 for c in LIVERY) and f1 > 0.47 and f0 < 0.67:
                        continue
                    p = lambda f, dx: (x + dx, MID + s * (_half(f) + 0.0025), _z(f))
                    q.append((p(f0, -w), p(f0, w), p(f1, w), p(f1, -w)) if side > 0 else (p(f0, w), p(f0, -w), p(f1, -w), p(f1, w)))
                seams.append(_sheet(q, up == (side > 0)))
        for f in (0.15, 0.45):                              # spar lines
            for s in (1, -1):
                x0, x1 = 1.45 * side, 7.9 * side
                p = lambda xx, ff: (xx, MID + s * (_half(ff) + 0.0025), _z(ff))
                d = w / C
                q = (p(x0, f - d), p(x1, f - d), p(x1, f + d), p(x0, f + d))
                seams.append(_sheet([q], (s > 0) == (side > 0)))
    stand.add('body', 'seam', kit.join(*seams))
    # The flaperons, each its own piece, drooped about the hinge, with a 2 cm gap all round.
    f0 = M.FLAP['hinge'] + 0.003
    fl = [1.0, 0.94, 0.88, 0.83, 0.8, 0.78, 0.772, 0.766]
    def h(f):
        return _half(f) * min(1.0, math.sqrt(max(0.0, (f - f0) / 0.028)))
    hinge = Vector((0.0, MID - 0.02, LE - M.FLAP['hinge'] * C))
    for side in (1, -1):
        rings = []
        for x in (a + 0.02, b - 0.02):
            x *= side
            rings.append([(x, MID + h(f), _z(f)) for f in fl] + [(x, MID, _z(f0))] + [(x, MID - h(f), _z(f)) for f in reversed(fl)])
        flap = _rings(rings)
        kit.turn(flap, 'x', math.degrees(M.FLAP['droop']), about=hinge)
        stand.add('body', 'plate', flap, smooth=40)
        fairings = []
        for x in (3.2, 5.0, 6.8):                           # flap-hinge fairings under the wing
            t = kit.lathe([(0.0, -0.38), (0.032, -0.18), (0.045, 0.0), (0.03, 0.12), (0.0, 0.16)], 6)
            shipkit.aim(t, '+z')
            kit.scale(t, 0.75, 1.0, 1.0)
            kit.move(t, side * x, MID - _half(M.FLAP['hinge']) - 0.02, hinge.z)
            fairings.append(t)
        stand.add('body', 'hull', kit.join(*fairings))
        # The spindle housing at the tip: a faired capsule along the chord, as thick as the beam.
        z0, z1 = M.TIP_FAIRING['z']
        secs = []
        for zz, k in ((z0, 0.0), (z0 + 0.12, 0.6), (z0 + 0.45, 0.95), (z1 - 0.5, 1.0), (z1 - 0.12, 0.7), (z1, 0.0)):
            r = max(0.004, 0.25 * k)
            secs.append([(side * (M.TIP_FAIRING['x'] + r * 1.04 * math.sin(TAU * j / 10)), MID + r * 0.96 * math.cos(TAU * j / 10), zz) for j in range(10)])
        stand.add('body', 'hull', _rings(secs), smooth=50)
        # The spindle fairing: a cone from the beam's tip out to the pod's collar, about the pivot's axis.
        cone = kit.lathe([(0.0, 0.0), (0.46, 0.0), (0.40, 0.12), (0.22, 0.45), (0.0, 0.5)], 16)
        shipkit.aim(cone, '-x')
        kit.move(cone, PX - M.POD_COLLAR['x'][1] + 0.01, PY, PZ)
        if side < 0:
            kit.mirror(cone)
        stand.add('body', 'hull', cone, smooth=50)


# ---------------------------------------------------------------------------------------------
# The pods, built on the port side (axis y through the pivot) and mirrored.

def _r_body(a):
    prof = sorted(M.POD_BODY, key=lambda p: p[1])
    for (r0, a0), (r1, a1) in zip(prof, prof[1:]):
        if a0 <= a <= a1:
            return r0 + (r1 - r0) * (a - a0) / (a1 - a0)
    return prof[-1][0] if a > prof[-1][1] else prof[0][0]


def _at(bm, x=PX):
    return kit.move(bm, x, PY, PZ)


def _disc(r, y0, y1, segments):
    """A solid round slab along y, cheaper than kit.cylinder: 4 triangles a side."""
    return kit.lathe([(0.0, y0), (r, y0), (r, y1), (0.0, y1)], segments)


def _ang(turn):
    return math.pi / 2 - turn                               # kit's ring angle for a turn from the outer face


def _flat_k(a):
    """How far the cowl's inboard face is pressed flat at a: round at the lip and the nozzle."""
    if a >= 1.0 or a <= -2.3:
        return 1.0
    if a > 0.5:
        return 1.0 - FLAT * (1.0 - a) / 0.5
    if a < -1.8:
        return 1.0 - FLAT * (a + 2.3) / 0.5
    return 1.0 - FLAT


def _flat(bm):
    """Presses the inboard (-x) side of a pod-local shape flat, as the cowl's section is."""
    for v in bm.verts:
        if v.co.x < 0:
            v.co.x *= _flat_k(v.co.y)
    return bm


def pod():
    """The port pod: {(node, paint): [bmesh]}, built on the pod's own axis (+y) at the origin."""
    out = {}
    def put(node, paint, bm, flat=True):
        out.setdefault((node, paint), []).append(_at(_flat(bm) if flat and node == 'pod_port' else bm))
    # The nacelle: the profile with a recess at its foot that the nozzle's shroud sits in.
    body = [(0.0, -2.28), (0.60, -2.28), (0.60, -2.42)] + list(reversed(M.POD_BODY))[:-1] + [(0.97, 1.26), (0.83, 1.26), (0.83, 0.88), (0.0, 0.88)]
    put('pod_port', 'hull', kit.lathe(body, SEG))
    lip = [(0.80, 1.17), (0.962, 1.17), (0.978, 1.40), (0.93, 1.495), (0.85, 1.48), (0.805, 1.40)]
    put('pod_port', 'plate', kit.lathe(lip, SEG, closed=True))
    put('pod_port', 'pod_dark', kit.lathe([(0.0, 0.9), (0.815, 0.9), (0.815, 1.25), (0.792, 1.25), (0.792, 0.94), (0.0, 0.94)], 20))
    vanes = [_disc(0.3, 0.93, 1.05, 10)]
    for k in range(8):
        v = kit.box(0.5, 0.012, 0.09, at=(0.54, 1.0, 0), bevel=0.0)
        kit.turn(v, 'x', 25)
        vanes.append(kit.turn(v, 'y', 360 * k / 8 + 11))
    put('pod_port', 'pod_dark', kit.join(*vanes))
    # The nozzle: a heat-stained shroud necking to its exit lip (on the nacelle's own SEG so the
    # rims meet point for point), a dark liner inside it and the throat disc 0.39 m up the liner.
    shroud = [(0.535, -2.68), (0.575, -2.705), (0.612, -2.672), (0.648, -2.56), (0.657, -2.41), (0.588, -2.41), (0.552, -2.55)]
    put('pod_port', 'metal', kit.lathe(shroud, SEG, closed=True), flat=False)
    put('pod_port', 'pod_dark', kit.lathe([(0.50, -2.64), (0.56, -2.64), (0.585, -2.27), (0.50, -2.27)], 16, closed=True), flat=False)
    put('pod_port', 'throat', _disc(0.506, -2.32, -2.29, 16), flat=False)
    # The side intake on the forward face: a hull body faired into the nacelle, a rounded lip,
    # a dark duct 0.3 m deep inside it, and the nacelle's wall darkened where the mouth shows it.
    S = M.POD_SCOOP
    n = 12
    def ring(cz, rx, rz, y, slope=0.0):
        return [(rx * math.sin(TAU * j / n), y - slope * rx * math.sin(TAU * j / n), cz + rz * math.cos(TAU * j / n)) for j in range(n)]
    rz, rx = S['r'], S['r'] * S['wide']
    top, off, sl = S['mouth'], S['off'], 0.22
    outer = [ring(0.78, 0.16, 0.08, S['tail']), ring(0.84, 0.34, 0.22, -0.3), ring(0.9, 0.45, 0.33, 0.1), ring(off, rx, rz, 0.45),
             ring(off, rx, rz, top - 0.04, sl), ring(off, rx - 0.045, rz - 0.045, top - 0.04, sl), ring(off, rx - 0.045, rz - 0.045, top - 0.38, sl * 0.5)]
    put('pod_port', 'hull', _rings(outer), flat=False)
    put('pod_port', 'plate', _rings([ring(off, rx + 0.012, rz + 0.012, top - 0.07, sl), ring(off, rx + 0.006, rz + 0.006, top + 0.008, sl),
                                     ring(off, rx - 0.025, rz - 0.025, top + 0.025, sl), ring(off, rx - 0.056, rz - 0.056, top - 0.0, sl),
                                     ring(off, rx - 0.054, rz - 0.054, top - 0.07, sl)], closed=True), flat=False)
    put('pod_port', 'pod_dark', _rings([ring(off, rx - 0.05, rz - 0.05, top - 0.05, sl), ring(off, rx - 0.05, rz - 0.05, top - 0.35, sl * 0.5),
                                        ring(off, 0.03, 0.03, top - 0.35, sl * 0.5), ring(off, 0.03, 0.03, top - 0.335, sl * 0.5),
                                        ring(off, rx - 0.065, rz - 0.065, top - 0.335, sl * 0.5), ring(off, rx - 0.065, rz - 0.065, top - 0.05, sl)], closed=True), flat=False)
    put('pod_port', 'pod_dark', kit.shell(kit.on_cylinder(0.97), -0.42, 0.42, top - 0.36, top - 0.04, depth=0.003, sink=0.004, nu=2, nv=1), flat=False)
    # The pivot collar, about x on the inboard face, round the spindle, with its bolt row.
    col = M.POD_COLLAR
    th = col['x'][1] - col['x'][0]
    fl = kit.lathe([(0.29, 0.0), (col['r'], 0.0), (col['r'] - 0.025, th), (0.29, th)], 16, closed=True)
    bolts = [kit.box(0.03, 0.02, 0.03, at=tuple(kit.ring_point(0.43, TAU * k / 6, th + 0.005)), bevel=0.0) for k in range(6)]
    fl = shipkit.aim(kit.join(fl, *bolts), '-x')
    out.setdefault(('pod_port', 'pod_dark'), []).append(kit.move(fl, PX - col['x'][0], PY, PZ))
    # Fittings: a strake down the outer face, latch fairings on the flat inboard face, the lamp's bezel.
    t = -0.75
    st = kit.box(0.04, 1.2, 0.06, at=(0.97, -0.35, 0), bevel=0.0)
    kit.turn(st, 'y', -math.degrees(t))
    put('pod_port', 'plate', st, flat=False)
    for a in (0.35, -1.2):
        put('pod_port', 'plate', kit.box(0.05, 0.22, 0.14, at=(-0.95, a, 0.3), bevel=0.0))
    nav = M.POD_NAV
    put('pod_port', 'dark', kit.move(shipkit.aim(_disc(0.115, 0.0, 0.05, 10), '+x'), 0.935, nav['a'], 0), flat=False)
    # Seams: rings round the nacelle and two lengthwise on the forward and aft faces.
    w = 0.0035
    bands = []
    for a in (1.0, -0.7, -1.3):
        bands.append(kit.lathe([(_r_body(a - w) + 0.0025, a - w), (_r_body(a + w) + 0.0025, a + w)], SEG))
    alist = [-2.3, -1.9, -1.5, -1.1, -0.6, -0.1, 0.4, 0.9]
    for turn in (math.pi / 2, 3 * math.pi / 2):
        d = w / 0.95
        bands.append(kit.lathe([(_r_body(a) + 0.0025, a) for a in alist], 1, start=_ang(turn) - d, sweep=2 * d))
    put('pod_port', 'seam', kit.join(*bands))
    # Two access doors on the outer face: shallow raised panels with a latch on each free edge.
    surf = kit.on_cone(0.95, -0.2, 0.97, 0.7)
    doors, latches = [], []
    for t0, t1 in ((0.12, 0.5), (-0.5, -0.12)):
        doors.append(kit.shell(surf, _ang(t1), _ang(t0), -0.08, 0.58, depth=0.005, sink=0.01, chamfer=0.004, nu=3, nv=1))
        for a in (0.05, 0.45):
            tm = t1 + 0.025 if t1 > 0 else t0 - 0.025
            p = kit.ring_point(_r_body(a) + 0.005, _ang(tm), a)
            lt = kit.box(0.024, 0.07, 0.014, bevel=0.0)
            shipkit.place(lt, tuple(p), (p.x, 0, p.z))
            latches.append(lt)
    put('pod_port', 'plate', kit.join(*doors), flat=False)
    put('pod_port', 'dark', kit.join(*latches), flat=False)
    # The fan: twelve twisted grey blades over the stators, and the grey metal spinner.
    blades = []
    F = M.POD_FAN
    for k in range(F['blades']):
        rings = []
        for r, c, pitch, th in ((F['root'], 0.15, 52, 0.024), (F['tip'], 0.12, 22, 0.008)):
            pr = math.radians(pitch)
            pts = []
            for u, v in ((-c / 2, 0), (0, th / 2), (c / 2, 0), (0, -th / 2)):
                pts.append((r, v * math.cos(pr) + u * math.sin(pr), u * math.cos(pr) - v * math.sin(pr)))
            rings.append(pts)
        bl = _outward(_rings(rings))
        kit.move(bl, 0, F['a'], 0)
        blades.append(kit.turn(bl, 'y', 360 * k / F['blades']))
    put('fan_port', 'hub', kit.join(*blades))
    put('fan_port', 'metal', kit.lathe(list(reversed(M.POD_SPINNER)) + [(0.0, 1.06)], 14, closed=True))
    return out


# ---------------------------------------------------------------------------------------------
# The gear: one recipe for all three legs.

def leg(name):
    """A leg at its axle: {paint: [bmesh]} in the ship."""
    out = {}
    put = lambda paint, bm: out.setdefault(paint, []).append(bm)
    ax, az = M.GEAR[name]['axle']
    top = M.GEAR[name]['top']
    W = M.WHEEL
    ay = W['r']                                             # the tyres stand on the deck, as today's gear does
    hw = HW
    R = W['r']
    for s in (1, -1):
        cx = ax + s * W['gap']
        tyre = kit.lathe([(0.215, -hw), (R - 0.045, -hw), (R - 0.012, -hw + 0.03), (R, 0.0), (R - 0.012, hw - 0.03), (R - 0.045, hw), (0.215, hw)], TS, closed=True)
        shipkit.aim(tyre, '+x')
        put('tyre', kit.move(tyre, cx, ay, az))
        hub = kit.lathe([(0.0, -hw + 0.02), (0.22, -hw + 0.02), (0.22, hw - 0.012), (0.2, hw - 0.004), (0.17, hw - 0.018), (0.075, hw - 0.04), (0.0, hw - 0.04)], 10)
        shipkit.aim(hub, '+x' if s > 0 else '-x')
        put('hub', kit.move(hub, cx, ay, az))
        nut = kit.move(shipkit.aim(_disc(0.045, 0.0, 0.05, 6), '+x' if s > 0 else '-x'), cx + s * (hw - 0.06), ay, az)
        bolts = [kit.box(0.012, 0.022, 0.022, at=(cx + s * (hw - 0.035), ay + 0.11 * math.cos(TAU * k / 3), az + 0.11 * math.sin(TAU * k / 3)), bevel=0.0) for k in range(3)]
        put('dark', kit.join(nut, *bolts))
    put('dark', kit.move(shipkit.aim(_disc(0.055, -W['gap'] + 0.05, W['gap'] - 0.05, 8), '+x'), ax, ay, az))
    fz = az + M.OLEO_AHEAD
    fy = 0.25
    put('dark', shipkit.beam((ax, ay, az), (ax, fy, fz), 0.045, square=True, bevel=0.0))
    put('dark', kit.move(shipkit.aim(_disc(0.075, -0.1, 0.1, 8), '+x'), ax, fy, fz))
    s0 = fy + 0.16                                          # the sleeve's foot
    put('chrome', kit.move(_disc(0.065, fy, s0 + 0.06, 10), ax, 0, fz))
    sleeve = kit.lathe([(0.0, s0), (0.135, s0), (0.135, s0 + 0.05), (0.115, s0 + 0.065), (0.115, top + 0.12), (0.0, top + 0.12)], 14)
    kit.move(sleeve, ax, 0, fz)
    put('casing', sleeve)
    up, lo = Vector((ax, s0 + 0.04, fz + 0.115)), Vector((ax, fy + 0.03, fz + 0.075))
    knee = (up + lo) / 2 + Vector((0, 0, 0.09))
    links = [shipkit.beam(up, knee, 0.02, square=True, bevel=0.0), shipkit.beam(knee, lo, 0.02, square=True, bevel=0.0),
             kit.box(0.07, 0.03, 0.03, at=tuple(knee), bevel=0.0)]
    put('dark', kit.join(*links))
    put('steel', kit.box(0.08, 0.026, 0.026, at=tuple(up), bevel=0.0))
    put('dark', shipkit.beam((ax, s0 + 0.2, fz - 0.08), (ax, top + 0.16, fz - 0.42), 0.035, square=True, bevel=0.0))
    return out


# ---------------------------------------------------------------------------------------------
# The bay doors and the rims round the bays' mouths.

def doors(stand):
    for leg_name, short in (('gear_nose', 'nose'), ('gear_port', 'port'), ('gear_starboard', 'starboard')):
        (x0, x1), (z0, z1), (y0, y1) = M.bay_box(leg_name)
        slope = (y1 - y0) / (z1 - z0)
        pitch = math.degrees(math.atan(slope))
        zm, ym = (z0 + z1) / 2, (y0 + y1) / 2
        for key, way in (('a', 1), ('b', -1)):
            hx, hy, hz = M.bay_hinge(leg_name, way)
            node = f'bay_{short}_{key}'
            rings = []
            L = 1.53
            for k in range(3):
                zz = hz - L / 2 + L * k / 2
                bow = 0.01 * math.sin(math.pi * k / 2)
                rings.append([(hx - way * 0.005, hy - 0.0075 - bow, zz), (hx - way * 0.29, hy - 0.0075 - bow, zz), (hx - way * 0.29, hy + 0.0075 - bow, zz), (hx - way * 0.005, hy + 0.0075 - bow, zz)])
            leaf = _rings(rings)
            red = kit.box(0.03, 0.017, L - 0.02, at=(hx - way * 0.27, hy - 0.003, hz), bevel=0.0)
            ribs = kit.join(*[kit.box(0.24, 0.02, 0.03, at=(hx - way * 0.15, hy + 0.012, hz + d), bevel=0.0) for d in (-0.4, 0.4)])
            for bm, paint in ((leaf, 'plate'), (red, 'red'), (ribs, 'plate')):
                kit.turn(bm, 'x', -pitch, about=(hx, hy, hz))
                kit.turn(bm, 'z', way * M.BAY_OPEN, about=(hx, hy, hz))
                stand.add(node, paint, bm)
        rims = []
        rw = 0.035
        for zz, k in ((z0 - rw / 2, 0), (z1 + rw / 2, 1)):
            y = y0 + (y1 - y0) * k
            rims.append(kit.box(x1 - x0 + 2 * rw, 0.05, rw, at=((x0 + x1) / 2, y + 0.015, zz), bevel=0.0))
        for xx in (x0 - rw / 2, x1 + rw / 2):
            r = kit.box(rw, 0.05, z1 - z0, at=(xx, ym + 0.015, zm), bevel=0.0)
            kit.turn(r, 'x', -math.degrees(math.atan(slope)), about=(xx, ym, zm))
            rims.append(r)
        stand.add('body', 'red', kit.join(*rims))


def build(stand):
    beam(stand)
    parts = pod()
    for (node, paint), bms in parts.items():
        one = kit.join(*bms)
        other = kit.mirror(kit.copy(one))
        stand.add(node, paint, one)
        stand.add(node.replace('port', 'starboard'), paint, other)
    for side, lamp in ((1, 'lamp_port'), (-1, 'lamp_starboard')):
        p = M.pod_point(side, 0.985 - 0.09 + 0.08, M.POD_NAV['a'])
        stand.add('pod_port' if side > 0 else 'pod_starboard', lamp, kit.ball(0.09, at=(side * (PX + 0.99), PY + M.POD_NAV['a'], PZ), segments=8, rings=5))
    for name in ('gear_nose', 'gear_port'):
        for paint, bms in leg(name).items():
            one = kit.join(*bms)
            if name == 'gear_port':
                stand.add('gear_starboard', paint, kit.mirror(kit.copy(one)))
            stand.add(name, paint, one)
    doors(stand)
