# Naboo Royal Starship: the fittings set into the mirror skin. Modelled on the Naboo royal starship
# (Star Wars); the numbers are measures.py's, which keeps today's code-built hull's (../hull.js
# panes(), skinWork(), trough(), rampSlab(), housing()).
#
# Builds, in the ship's frame (metres, +z the nose, +y up, deck y = 0, +x port):
#   body        the dome's five windows in a raised visor surround with mullions and gaskets; the two
#               flank ports; six belly lamps in bezels; the astromech trench (rolled rim, walls, bed,
#               rails, treads, equipment box, cross plates, the lift's shaft and the fairings that
#               close the trench and shaft under the thin wing); the ramp's housing round the belly
#               opening (lip, side walls, grilled side plates). No ceiling over the opening.
#   ramp        the slab from its hinge toward +z: chamfered sides, three ribs, rolled foot lip,
#               hinge pin and knuckles, ram lugs, the lamps' bezels.
#   ramp_lamps  ten round lamp lenses along both edges.
#   lift        the lift's round platform and its tread ring, nothing else.
#
# For the page:
#   - the ramp's top face is left plain at local y = -TREAD_SINK (12 mm under the hinge plane), x
#     +-0.95, local z 0 to 5.42, facing +y: the page lays its painted tread on local y = 0 above it.
#     The hinge knuckles stand 3 cm over that plane at local z -0.04 to 0.04.
#   - the window panes are paint 'glass' (one piece of five panes) so the page can tint them; the
#     pilot's eye M.SEAT_EYE is behind them.
#   - belly lamps: lens middles 10 mm proud of the skin's under(x, z) at M.BELLY_LAMPS, in a chrome
#     ring 11 mm proud, radius 0.121, facing -y: the page's glow sprites sit under them as today.
#   - flank ports: dark 'port' dish at M.FLANK_PORTS, its middle 6 mm proud of over(x, z), in a chrome
#     lip with a brow rising 3 cm on its aft edge; the skin has no hole there, so it cannot sink.
#   - the ramp housing's grilled plates face the middle on its side walls inside the opening, x
#     +-0.953, z 2.2 to 5.4, y M.FLUSH + 0.02 to + 0.14: seen only with the ramp down.
#   - the lift's platform top is at the lift node's y + 0.002; the shaft above it is empty.
#   - the trench is empty of droids.
import math
import bmesh
from mathutils import Vector
import kit
import shipkit
import measures as M

SIDES = 24                                                  # round things: lamps, ports, lips, the lift
SMALL = 8                                                   # the ramp's 55 mm lamps: lit, they glow round


###############
# Helpers
###############

def sweep(loops):
    """A closed solid from loops of equal length: each loop goes round the part, the loops in order
    are the section's corners (closed: the last joins the first)."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in loop] for loop in loops]
    n = len(loops[0])
    for k in range(len(vs)):
        a, b = vs[k], vs[(k + 1) % len(vs)]
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    volume = sum(f.calc_center_median().dot(f.normal) * f.calc_area() for f in bm.faces)
    if volume < 0:                                          # a thin twisted ring can fool recalc: turn it out
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


def ring(section, segments=SIDES):
    """A ring turned round local z (the out of a surface): section is closed (radius, height)."""
    bm = kit.lathe(section, segments, closed=True)
    return shipkit.aim(bm, '+z')


def disc(profile, segments=SIDES):
    """A lens or a disc turned round local z: profile from the pole underneath to the pole on top."""
    return shipkit.aim(kit.lathe(profile, segments), '+z')


def oval(ax, ay, section, segments=SIDES):
    """A ring of an oval of half axes ax (local x) by ay (local y): section is closed (out, height),
    out measured from the oval's edge."""
    loops = []
    for d, h in section:
        loops.append([((ax + d) * math.cos(2 * math.pi * i / segments), (ay + d) * math.sin(2 * math.pi * i / segments), h) for i in range(segments)])
    return sweep(loops)


def on(face, x, z, bm):
    p, n = M.skin(face)(x, z, 0.0)
    return shipkit.place(bm, p, n, (0, 0, 1))


def rect_loop(x0, x1, z0, z1, nx, nz):
    """The rectangle x0..x1 by z0..z1 as points with outward offsets: aft edge, inner (+x) side,
    fore edge, outer side; corners mitred."""
    pts = []
    for i in range(nx):
        t = i / nx
        pts.append(((x0 + (x1 - x0) * t, z0), (-1 if i == 0 else 0, -1)))
    for i in range(nz):
        t = i / nz
        pts.append(((x1, z0 + (z1 - z0) * t), (1, -1 if i == 0 else 0)))
    for i in range(nx):
        t = i / nx
        pts.append(((x1 - (x1 - x0) * t, z1), (1 if i == 0 else 0, 1)))
    for i in range(nz):
        t = i / nz
        pts.append(((x0, z1 - (z1 - z0) * t), (-1, 1 if i == 0 else 0)))
    return pts


###############
# 1. The dome's windows
###############

P = M.PANES
CREST = M.DOME['crest']
ZCAP = 2.9                                                  # how far fore of the crest z_at searches


def z_at(x, h):
    """z on the dome's forward face where over(x, z) = h. Past ZCAP the outer panes' feet fall below
    the flattening dome, so z runs on along the slope there: the outlines keep their order, no fold."""
    cap = CREST + ZCAP
    top = M.over(x, cap)
    if top > h:
        slope = max((M.over(x, cap - 0.05) - top) / 0.05, 0.08)
        return cap + (top - h) / slope
    lo, hi = CREST, cap
    for _ in range(26):
        mid = (lo + hi) / 2
        if M.over(x, mid) > h:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def dome(x, t, off):
    """A point on the dome by x and t: t 0 the windows' foot, 1 their top (hull.js panes)."""
    h = M.over(x, CREST) - P['top'] - P['tall'] * (1 - t)
    z = z_at(x, h)
    return Vector((x, M.over(x, z) + off, z))


def face_out(bm):
    """Turn every face that lies over the dome but looks into it to look out: the gaskets and the
    surround fold where the outer panes' feet run onto the flattening dome."""
    bm.normal_update()
    for f in bm.faces:
        c = f.calc_center_median()
        _, n = M.skin(1)(c.x, c.z, 0.0)
        if c.y - M.over(c.x, c.z) > 0.002 and f.normal.dot(Vector(n)) < -0.3:
            f.normal_flip()
    bm.normal_update()
    return bm


def pane_x(i, t, s):
    """x of pane i's edge at t: s -1 its left, +1 its right."""
    return i * P['pitch'] - i * 0.038 * t + s * (P['wide'] - P['taper'] * t) / 2


SURROUND, MULLION, GLASS, GASKET = 0.026, 0.023, 0.011, 0.014   # heights over the dome


def windows(stand):
    n = P['count'] // 2
    panes = []
    gaskets = []
    for i in range(-n, n + 1):
        surf = lambda u, v, off, i=i: dome(pane_x(i, v, -1) - 0.012 + (pane_x(i, v, 1) - pane_x(i, v, -1) + 0.024) * u, v, off)
        panes.append(kit.shell(surf, 0.0, 1.0, -0.04, 1.04, depth=GLASS, sink=0.012, chamfer=0.003, nu=2, nv=2))
        edge = []                                           # the opening's outline, 2 points a side
        for u, v in ((0, 0), (0.5, 0), (1, 0), (1, 0.5), (1, 1), (0.5, 1), (0, 1), (0, 0.5)):
            edge.append((u, v))

        def at(u, v, grow, off, i=i):
            x0, x1 = pane_x(i, v, -1), pane_x(i, v, 1)
            x = x0 - grow + (x1 - x0 + 2 * grow) * u
            vv = v + (-grow if v == 0 else grow if v == 1 else 0.0) / P['tall']
            return dome(x, vv, off)
        gaskets.append(sweep([[at(u, v, 0.006, GASKET) for u, v in edge],
                              [at(u, v, -0.011, GASKET) for u, v in edge],
                              [at(u, v, -0.002, GLASS - 0.004) for u, v in edge]]))
    stand.add('body', 'glass', kit.join(*panes))
    stand.add('body', 'seam', face_out(kit.join(*gaskets)))
    # the visor surround: a band round the whole row, its outer edge rolled into the dome
    outline = []
    lx = lambda t, g: pane_x(-n, t, -1) - g
    rx = lambda t, g: pane_x(n, t, 1) + g
    steps = 8
    for k in range(steps):                                  # the foot, left to right
        outline.append(('b', k / steps))
    for k in range(3):
        outline.append(('r', k / 3))
    for k in range(steps):
        outline.append(('t', k / steps))
    for k in range(3):
        outline.append(('l', k / 3))

    def band(g, tb, off):
        """The outline grown g across and tb (in t) up and down, off over the dome."""
        pts = []
        for side, f in outline:
            if side == 'b':
                t = -tb
                x = lx(t, g) + (rx(t, g) - lx(t, g)) * f
            elif side == 't':
                t = 1 + tb
                x = rx(t, g) + (lx(t, g) - rx(t, g)) * f
            elif side == 'r':
                t = -tb + (1 + 2 * tb) * f
                x = rx(t, g)
            else:
                t = 1 + tb - (1 + 2 * tb) * f
                x = lx(t, g)
            pts.append(dome(x, t, off))
        return pts
    stand.add('body', 'chrome', face_out(sweep([band(0.07, 0.12, -0.008), band(0.05, 0.08, SURROUND),
                                                band(0.0, 0.0, SURROUND), band(0.0, 0.0, -0.01)])))
    mullions = []
    for i in range(-n, n):
        surf = lambda u, v, off, i=i: dome(pane_x(i, v, 1) + (pane_x(i + 1, v, -1) - pane_x(i, v, 1)) * u, v, off)
        mullions.append(kit.shell(surf, 0.0, 1.0, -0.06, 1.06, depth=MULLION, sink=0.012, chamfer=0.004, nu=1, nv=1))
    stand.add('body', 'chrome', kit.join(*mullions))          # thin chrome frames between the panes (frames 03, 04)


###############
# 2. Flank ports, 3. belly lamps
###############

PORT_RIM = [(0.03, -0.012), (0.004, 0.016), (-0.006, -0.015)]   # (out, height): a low rolled lip
BROW = 0.03                                                 # how far the aft brow rises over the lip


def brow_rim(ax, ay, section, segments=SIDES):
    """oval() with a brow: the lip's upper points rise by BROW over the aft half (local -y), most
    at the aft end, so the port reads as a scoop under a raised aft edge (frame 03)."""
    loops = []
    for d, h in section:
        loop = []
        for i in range(segments):
            a = 2 * math.pi * i / segments
            lift = BROW * max(0.0, -math.sin(a)) ** 1.5 if h > 0 else 0.0
            loop.append(((ax + d) * math.cos(a), (ay + d) * math.sin(a), h + lift))
        loops.append(loop)
    return sweep(loops)


def ports(stand):
    rims, glass = [], []
    for x, z in M.FLANK_PORTS:
        rims.append(on(1, x, z, brow_rim(0.067, 0.209, PORT_RIM)))
        lens = kit.lathe([(0, -0.015), (1.0, -0.015), (1.0, 0.012), (0, 0.006)], 16)   # edge under the rim
        lens = shipkit.aim(lens, '+z')                      # a dark dish, its middle 6 mm lower than its edge
        kit.scale(lens, 0.07, 0.212, 1.0)
        glass.append(on(1, x, z, lens))
    stand.add('body', 'chrome', kit.join(*rims))
    stand.add('body', 'port', kit.join(*glass))


def lamps(stand):
    bezels, lenses = [], []
    for x, z in M.BELLY_LAMPS:
        bezels.append(on(-1, x, z, ring([(0.121, -0.012), (0.109, 0.010), (0.103, -0.012)])))
        lenses.append(on(-1, x, z, disc([(0, -0.015), (0.105, -0.015), (0.1, 0.008), (0, 0.010)], 16)))   # its edge hides under the bezel
    stand.add('body', 'chrome', kit.join(*bezels))            # a feathered chrome ring: flush in the mirror (frame 09)
    stand.add('body', 'lamp', kit.join(*lenses))


###############
# 4. The astromech trench and its lift
###############

S = M.SLOT
LOW = M.LIFT['deck']
LX, LZ = M.LIFT['x'], M.LIFT['z']


def trench(stand):
    rim = M.SLOT_RIM
    edge = rect_loop(S['outer'], S['inner'], S['aft'], S['fore'], 4, 8)

    def loop(grow, y):
        return [Vector((p[0] + o[0] * grow, y(p[0] + o[0] * grow, p[1] + o[1] * grow, p), p[1] + o[1] * grow)) for p, o in edge]
    sk = lambda d: (lambda x, z, p: M.over(x, z) + d)
    at_edge = lambda d: (lambda x, z, p: M.over(p[0], p[1]) + d)
    stand.add('body', 'chrome', sweep([loop(0.03, sk(-0.008)), loop(0.006, sk(0.014)), loop(-rim, at_edge(-0.03)), loop(-rim + 0.012, at_edge(-0.075))]))
    stand.add('body', 'chrome', sweep([loop(-rim + 0.004, at_edge(-0.05)), loop(-rim + 0.004, lambda x, z, p: LOW - 0.01),
                                        loop(-rim + 0.03, lambda x, z, p: LOW - 0.01)]))
    # under the thin wing the trench and the shaft stand below the lower skin: a faired pan closes them
    pan_y = lambda x, z, p: min(M.under(x, z) + 0.012, LOW - 0.02)
    stand.add('body', 'chrome', sweep([loop(0.1, lambda x, z, p: M.under(x, z) + 0.015), loop(0.05, lambda x, z, p: min(M.under(x, z) + 0.005, LOW - 0.055)),
                                       loop(-rim, lambda x, z, p: LOW - 0.045)]))
    # the bed, with the lift's hole
    x0, x1 = S['outer'] + rim - 0.03, S['inner'] - rim + 0.03
    z0, z1 = S['aft'] + rim - 0.03, S['fore'] - rim + 0.03
    r = M.LIFT['radius']
    outer = [Vector(p) for p, o in rect_loop(x0, x1, z0, z1, 4, 8)]
    hole = []
    for p in outer:
        d = Vector((p.x - LX, p.y - LZ)).normalized()
        hole.append(Vector((LX + d.x * r, LZ + d.y * r)))
    flat = lambda pts, y: [Vector((p.x, y, p.y)) for p in pts]
    stand.add('body', 'recess', sweep([flat(outer, LOW), flat(hole, LOW), flat(hole, LOW - 0.04), flat(outer, LOW - 0.04)]))
    shaft = kit.lathe([(r, 1.785), (r + 0.08, 1.772), (r + 0.08, LOW - 0.05), (r, LOW - 0.006)], SIDES, closed=True)
    stand.add('body', 'fitting', kit.move(shaft, LX, 0, LZ))      # the shaft and the can round it under the wing
    stand.add('body', 'recess', kit.move(kit.lathe([(0, 1.773), (r + 0.012, 1.773), (r + 0.012, 1.803), (0, 1.803)], SIDES), LX, 0, LZ))
    # the platform, on its own node
    lift_y = M.LIFT_AT[1]
    plat = kit.lathe([(0, -0.028), (0.378, -0.028), (0.378, -0.006), (0.368, 0.002), (0, 0.002)], SIDES)
    tread = kit.lathe([(0.24, -0.002), (0.29, -0.002), (0.265, 0.008)], SIDES, closed=True)
    stand.add('lift', 'fitting', kit.move(plat, LX, lift_y, LZ))
    stand.add('lift', 'edge', kit.move(tread, LX, lift_y, LZ))
    # the gear on the bed (hull.js trough(): every piece in its place)
    edge_paint, fit, svc = [], [], []
    for side in (-1, 1):
        for i in range(4):
            fit.append(kit.box(0.15, 0.03, 0.045, at=(LX + side * 0.24, LOW + 0.012, -4.47 - i * 0.21), bevel=0.0))
        rail = LX + side * 0.33
        for a, b in ((S['aft'] + 0.17, LZ - 0.24), (LZ + 0.24, S['fore'] - 0.16)):
            fit.append(shipkit.beam((rail, LOW + 0.136, a), (rail, LOW + 0.136, b), 0.011, segments=6))
        for z in (-4.7, LZ + 0.26, LZ - 0.26):
            edge_paint.append(kit.box(0.055, 0.13, 0.06, at=(rail, LOW + 0.07, z), bevel=0.0))
    f = S['fore']
    edge_paint.append(kit.box(0.54, 0.19, 0.14, at=(LX, LOW + 0.095, f - 0.12), bevel=0.012))
    for i in range(6):
        cx = LX - 0.185 + i * 0.074
        fit.append(kit.box(0.051, 0.092, 0.024, at=(cx, LOW + 0.117, f - 0.2), bevel=0.0))
        if i % 2 == 0:
            svc.append(kit.move(shipkit.aim(kit.lathe([(0, 0), (0.011, 0), (0.011, 0.008), (0, 0.01)], 6), '-z'), cx, LOW + 0.142, f - 0.208))
    fit.append(kit.box(0.38, 0.019, 0.025, at=(LX, LOW + 0.2, f - 0.155), bevel=0.0))
    for v in range(3):
        z = f - 0.48 - v * 0.28
        edge_paint.append(kit.box(0.30, 0.035, 0.15, at=(LX, LOW + 0.012, z), bevel=0.0))
        svc.append(kit.move(kit.lathe([(0, 0), (0.015, 0), (0, 0.008)], 8), LX - 0.11, LOW + 0.026, z + 0.04))
    stand.add('body', 'edge', kit.join(*edge_paint))
    stand.add('body', 'fitting', kit.join(*fit))
    stand.add('body', 'lamp_service', kit.join(*svc))


###############
# 5. The ramp and its housing
###############

def housing(stand):
    inner = M.RAMP_HALF + 0.005
    aft, fore = M.HOLE[0] - 0.05, M.HOLE[1] + 0.01
    edge = rect_loop(-inner, inner, aft, fore, 4, 8)
    widths = (1.28 - inner, 0.25)                           # the lip's reach across the sides and the ends: short at the ends, so the flat stays clear of the eye on the way up

    def loop(frac, y):
        out = []
        for p, o in edge:
            x, z = p[0] + o[0] * widths[0] * frac, p[1] + o[1] * widths[1] * frac
            out.append(Vector((x, y(x, z, p), z)))
        return out
    flush = M.FLUSH
    stand.add('body', 'chrome', sweep([loop(1.06, lambda x, z, p: M.under(x, z) + 0.012), loop(1.0, lambda x, z, p: M.under(x, z) + 0.004),
                                       loop(0.3, lambda x, z, p: flush),
                                       loop(0.035, lambda x, z, p: flush), loop(0.035, lambda x, z, p: M.under(p[0], p[1]) + 0.05)]))
    stand.add('body', 'recess', sweep([loop(0.0, lambda x, z, p: flush + 0.004), loop(0.0, lambda x, z, p: M.under(p[0], p[1]) + 0.06),
                                       loop(0.06, lambda x, z, p: flush + 0.004)]))
    # a grilled plate on each side wall INSIDE the opening, slats along z, facing the middle: seen
    # only with the ramp down (frame 18), never as a louvre on the shut belly
    parts = {'frame': [], 'slats': [], 'back': []}
    mid = (M.HOLE[0] + M.HOLE[1]) / 2
    for s in (-1, 1):
        g = shipkit.grille(3.2, 0.12, slats=4, depth=0.014, tilt=30.0)
        shipkit.place_all(g, Vector((s * (inner - 0.002), flush + 0.078, mid)), Vector((-s, 0, 0)), Vector((0, 1, 0)))
        for k in parts:
            parts[k].append(g[k])
    stand.add('body', 'satin', kit.join(*parts['frame']))
    stand.add('body', 'edge', kit.join(*parts['slats']))
    stand.add('body', 'recess', kit.join(*parts['back']))


def ramp(stand):
    hx, hy, hz = M.RAMP_HINGE
    top = hy - M.TREAD_SINK
    w = M.RAMP_HALF
    lip_z = hz + 5.512
    stand.add('ramp', 'edge', kit.box(2 * w, M.SLAB, 5.48, at=(0, top - M.SLAB / 2, hz + 0.045 + 5.48 / 2 - 0.005), bevel=0.01))
    lip = kit.lathe([(0, -w + 0.005), (0.088, -w + 0.005), (0.088, w - 0.005), (0, w - 0.005)], SIDES)
    stand.add('ramp', 'edge', kit.move(kit.turn(lip, 'z', -90), 0, hy - 0.047, lip_z))
    ribs = []
    for x in (-0.62, 0.0, 0.62):
        rib = kit.extrude([(0.15, 0.0), (0.6, -0.07), (4.9, -0.07), (5.35, 0.0)], 0.07, bevel=0.0, plane='zy')
        ribs.append(kit.move(rib, x, top - M.SLAB + 0.01, hz))
    stand.add('ramp', 'edge', kit.join(*ribs))
    hard = [kit.cylinder(0.022, 2 * w + 0.06, at=(0, hy, hz), axis='x', segments=6, bevel=0.004)]
    for x in (-0.7, 0.0, 0.7):
        hard.append(kit.cylinder(0.042, 0.2, at=(x, hy, hz), axis='x', segments=12, bevel=0.006))
        hard.append(kit.box(0.18, 0.06, 0.09, at=(x, hy - 0.06, hz + 0.05), bevel=0.0))
    for s in (-1, 1):
        hard.append(kit.box(0.05, 0.12, 0.2, at=(s * (w + 0.02), top - 0.075, hz + 2.2), bevel=0.01))
        hard.append(kit.cylinder(0.035, 0.05, at=(s * (w + 0.05), top - 0.085, hz + 2.2), axis='x', segments=6, bevel=0.005))
    stand.add('ramp', 'satin', kit.join(*hard))
    bez, lens = [], []
    L = M.RAMP_LAMPS
    for s in (-1, 1):
        for d in L['along']:
            at = (s * L['across'], hy, hz + d)
            b = kit.lathe([(L['r'] - 0.002, -0.016), (L['r'] + 0.012, -0.016), (L['r'] + 0.006, 0.003)], SMALL, closed=True)
            bez.append(kit.move(b, *at))
            l = kit.lathe([(0, -0.016), (L['r'], -0.016), (L['r'] - 0.004, 0.002), (0, 0.006)], SMALL)
            lens.append(kit.move(l, *at))
    stand.add('ramp', 'fitting', kit.join(*bez))
    stand.add('ramp_lamps', 'lamp', kit.join(*lens))


def build(stand):
    for step in (windows, ports, lamps, trench, housing, ramp):
        step(stand)
