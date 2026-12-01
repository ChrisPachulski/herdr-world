# The Razor Crest's two engines and their pylons, on node 'body': each a fat drum high over the
# after body, its barrel girt by four heavy rounded hoops of bright worn metal with hairline seams
# and shallow toned plates between them; a thick rounded intake lip of bare metal forward, a deep
# dark throat and a fan of 26 twisted blades round a big bullet hub behind one slim upright strut;
# aft, a narrower section stepping down through a bolted flange and two collars to a heat-stained
# nozzle lip whose dark bell steps in, past two lamp shelves, to the white-hot core. Each drum rides
# on a thin, wide-chord swept pylon plate, flat on top with a sharp leading edge and a bevelled
# trailing edge, run in at its root under the body's shoulder and at its tip into the drum's
# belly, with fine seams, two raised access panels and the ochre patch on its top. Built for the
# port side and mirrored.
#
# Frame: metres, +z the nose, +y up, the deck at y = 0, +x port. Drum axes at (+-5.0, 7.58) along
# z; nothing stands above y 9.44, outside |x| 6.86, forward of z 3.61 or aft of z -6.62.
#
# For the page:
# - lit_core: one disc a side, middle (+-5.0, 7.58, -5.62), r 0.3, facing aft: the burn fades it.
# - lamp_ring: three rings a side of segments facing aft (M.RING_LAMPS): dimmed when cold.
# - lit_rim: one ring a side round the intake lip, middle (+-5.0, 7.58, 3.6), r 1.41 to 1.50,
#   facing forward: shown in flight only.
# - the intake lip is its own piece in 'chrome' (bare bright metal at rest); the hoops are 'hull'.
# - the ochre patch on each pylon's top is modelled (paint 'ochre'); no face is left free for
#   livery drawn by the page.
# - the exhaust glow sprites and the jump's flare sit at the nozzle mouth, (+-5.0, 7.58, -6.6),
#   r 0.95, facing aft; the intake's fan face is at z M.ENGINE_FAN (2.28).
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
EX, EY = M.ENGINE['x'], M.ENGINE['y']
R = M.ENGINE['r']
SEG = 32                                                    # sides of the drum's round things


def ring(profile, segments=SEG, closed=True):
    """A lathe of (r, z) about the port drum's axis."""
    bm = kit.lathe(profile, segments, closed=closed)
    shipkit.aim(bm, '+z')
    return kit.move(bm, EX, EY, 0.0)


def on_drum(r):
    """The drum's barrel as a surface: u the lathe's angle, v z."""
    return lambda u, v, off: Vector((EX + (r + off) * math.sin(u), EY - (r + off) * math.cos(u), v))


def axial(rr, a, z):
    """A point at radius rr and lathe angle a round the port drum's axis, at z."""
    return Vector((EX + rr * math.sin(a), EY - rr * math.cos(a), z))


def box(p0, p1, side, half_w, half_t):
    """A bar from p0 to p1, half_w either side along side, half_t through its thickness."""
    p0, p1, side = Vector(p0), Vector(p1), Vector(side).normalized()
    t = (p1 - p0).cross(side).normalized()
    bm = bmesh.new()
    vs = [bm.verts.new(p + side * a * half_w + t * b * half_t) for p in (p0, p1) for a, b in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
    a, b = vs[:4], vs[4:]
    for j in range(4):
        k = (j + 1) % 4
        bm.faces.new((a[j], a[k], b[k], b[j]))
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


###############
# The pylon: a thin swept plate, stations along x, each an aerofoil-like section in (z, y)
###############

P_ROOT, P_TIP = M.PYLON['root'], M.PYLON['tip']
PX = [1.6, 2.0, 2.4, 2.9, 3.4, 3.9, 4.3, 4.65]              # stations, root run in under the body to tip sunk in the drum
PN = 20                                                     # points round a section
P_HALF = (0.3, 0.21)                                        # half thickness at root and tip: a third of today's slab


def _span(x):
    return (x - P_ROOT['at'][0]) / (P_TIP['at'][0] - P_ROOT['at'][0])


def p_station(x):
    """(y middle, half thickness, z front, z back) of the pylon at x."""
    s = _span(x)
    yc = M.lerp(P_ROOT['at'][1], P_TIP['at'][1], s) + 0.12 * math.sin(math.pi * M.clamp(s))
    half = M.lerp(P_HALF[0], P_HALF[1], M.clamp(s))
    half += 0.12 * M.ease((x - 3.7) / 0.8)                  # the fairing swelling into the drum's belly
    k = M.clamp((x - 2.0) / 2.2)
    zf = M.lerp(3.9, 2.85, k)                               # the leading edge, swept back from the shoulder
    zf = min(zf, 1.95 + max(0.0, 4.1 - x) * 2.2)            # held aft of the throat where it enters the drum
    zb = M.lerp(-8.0, -5.9, k)
    return yc, half, zf, zb


def _thick(f):
    """The section's thickness at a share f of the chord from the leading edge: a sharp nose,
    a flat top and belly, a bevelled trailing edge."""
    g = min(1.0, math.sqrt(max(0.0, f) / 0.1))
    if f > 0.78:
        g *= 1.0 - 0.6 * ((f - 0.78) / 0.22) ** 1.5
    return max(0.06, g)


def on_pylon(u, v, off=0.0):
    """The pylon's skin: u round the section from the leading edge (0) over the top, v x."""
    def at(u, v):
        yc, half, zf, zb = p_station(v)
        c, s = math.cos(u), math.sin(u)
        f = (1 - c) / 2
        top = 1.0 if s >= 0 else -0.85                     # the belly a little flatter than the top
        return Vector((v, yc + top * half * _thick(f) * min(1.0, abs(s) * 6), zf + (zb - zf) * f))
    p = at(u, v)
    if off == 0.0:
        return p
    du = at(u + 1e-3, v) - at(u - 1e-3, v)
    dv = at(u, v + 1e-3) - at(u, v - 1e-3)
    n = dv.cross(du).normalized()
    if n.dot(Vector((0, math.sin(u), math.cos(u)))) < 0:
        n = -n
    return p + n * off


PU = [TAU * j / PN for j in range(PN)]


def pylon_skin():
    bm = bmesh.new()
    rings = [[bm.verts.new(on_pylon(u, x)) for u in PU] for x in PX]
    for a, b in zip(rings, rings[1:]):
        for j in range(PN):
            k = (j + 1) % PN
            bm.faces.new((a[j], a[k], b[k], b[j]))
    for rg in (rings[0], rings[-1]):                        # the ends, buried in the body and the drum: a fan of triangles
        mid = bm.verts.new(sum((v.co for v in rg), Vector()) / len(rg))
        for j in range(PN):
            bm.faces.new((rg[j], rg[(j + 1) % PN], mid))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def ua(frac):
    """u on the pylon's top at a share of the chord from the leading edge."""
    return math.acos(1 - 2 * frac)


###############
# The parts of one drum, port side
###############

def hoop(z0, z1, base, peak):
    """A raised hoop with a rounded crown, as (r, z, paint) going forward."""
    h = peak - base
    return [(base + 0.7 * h, z0 + 0.05, 'hull'), (peak, (z0 + z1) / 2, 'hull'),
            (base + 0.7 * h, z1 - 0.05, 'hull'), (base, z1, 'hull')]


def outline():
    """The drum's whole skin as one turn from the core's middle out round the nozzle, forward along
    the outside, round the lip and back down the throat to the fan's back plate: (r, z, paint of
    the span ending there)."""
    zc, rc = M.NOZZLE['core']
    pts = [(0.0, zc + 0.015, None), (0.34, zc + 0.015, 'soot'), (0.37, -5.745, 'soot'),      # the bell's floor round the core
           (0.48, -5.745, 'soot'), (0.53, -5.945, 'soot'),            # the inner lamp shelf, then the next
           (0.71, -5.945, 'soot'), (0.93, -6.5, 'soot'), (0.95, -6.6, 'soot'),
           (1.22, -6.6, 'soot'), (1.275, -6.5, 'soot'),               # the heat-stained lip
           (1.275, -6.14, 'plate'), (1.37, -6.08, 'plate'), (1.38, -5.46, 'plate'),          # the first collar
           (1.48, -5.4, 'plate'), (1.48, -4.36, 'drum'),                                     # the after section
           (1.59, -4.3, 'plate'), (1.60, -3.66, 'plate')]                                    # the second collar
    pts += hoop(-3.62, -2.9, 1.60, 1.70)
    pts += [(1.62, -2.6, 'drum'), (R - 0.02, -2.58, 'plate'), (R, -2.42, 'drum')]            # the step up to the barrel
    pts += hoop(-2.42, -1.45, R, R + 0.1)
    pts += [(R, -0.08, 'drum')]
    pts += hoop(-0.08, 0.9, R, R + 0.1)
    pts += [(R, 2.06, 'drum')]
    pts += hoop(2.06, 3.04, R, R + 0.1)[:-1]
    pts += [(R + 0.02, 3.08, 'hull'), (1.72, 3.3, 'chrome'),                                # the rounded intake lip, 0.4 thick
            (1.60, 3.5, 'chrome'), (1.50, 3.6, 'chrome'), (1.39, 3.6, 'chrome'),
            (1.30, 3.5, 'chrome'), (1.275, 3.3, 'chrome'),
            (1.275, 2.05, 'throat'), (0.0, 2.05, 'throat')]                                  # the throat, 1.25 deep, and its closed back
    return pts


def skin_pieces():
    """The outline cut where its paint changes, each run an open lathe; together one closed skin."""
    pts = outline()
    out, run, paint = [], [pts[0][:2]], pts[1][2]
    for r, z, p in pts[1:]:
        if p != paint:
            out.append((paint, ring(run, closed=False), 40))
            run, paint = [run[-1]], p
        run.append((r, z))
    out.append((paint, ring(run, closed=False), 40))
    return out


def drum_pieces():
    out = skin_pieces()
    rim = [(M.RIM[1], M.RIM[0] - 0.01), (M.RIM[2], M.RIM[0] - 0.01), ((M.RIM[1] + M.RIM[2]) / 2, M.RIM[0] + 0.004)]
    out.append(('lit_rim', ring(rim), 40))
    hub = [(0.62, 2.0), (0.62, 2.42), (0.58, 2.64), (0.48, 2.84), (0.33, 3.0), (0.16, 3.1), (0.0, 3.13)]
    out.append(('hub', ring(hub, 20, closed=False), 50))
    blades = []
    for i in range(26):
        phi = TAU * i / 26
        er = Vector((math.sin(phi), -math.cos(phi), 0.0))
        et = Vector((math.cos(phi), math.sin(phi), 0.0))
        ez = Vector((0.0, 0.0, 1.0))
        bm = bmesh.new()
        st = []
        for rr, beta, c in ((0.58, 55.0, 0.17), (1.29, 26.0, 0.13)):
            b = math.radians(beta)
            cd = et * math.cos(b) + ez * math.sin(b)
            td = -et * math.sin(b) + ez * math.cos(b)
            mid = Vector((EX, EY, M.ENGINE_FAN)) + er * rr
            st.append([bm.verts.new(mid + cd * c * sx + td * 0.012 * sy) for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1))])
        a, b = st
        for j in range(4):
            k = (j + 1) % 4
            bm.faces.new((a[j], a[k], b[k], b[j]))
        bm.faces.new(a)
        bm.faces.new(list(reversed(b)))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        blades.append(bm)
    out.append(('fan', kit.join(*blades), 20))
    strut = box(axial(1.3, math.pi, 2.92), axial(1.3, 0.0, 2.92), (0, 0, 1), 0.09, 0.028)   # the one slim upright strut before the hub
    out.append(('hub', strut, 30))
    zc, rc = M.NOZZLE['core']
    out.append(('lit_core', ring([(0.0, zc - 0.012), (rc, zc - 0.012), (rc, zc + 0.022), (0.0, zc + 0.022)], 16, closed=False), 40))
    lamps = []
    shelves = {1: -5.945, 2: -5.745}                        # the bell's shelves the inner rings sit on
    for n, (z, r0, r1, count) in enumerate(M.RING_LAMPS):
        face_z = z - 0.006
        back_z = shelves.get(n, -6.6) + 0.01
        half = TAU / count * 0.3
        for i in range(count):
            a = TAU * (i + 0.5) / count
            bm = bmesh.new()
            face = [bm.verts.new(axial(rr, a + s * half * (r1 + r0) / (2 * rr), face_z)) for rr, s in ((r0, -1), (r1, 0), (r0, 1))]
            apex = bm.verts.new(axial((r0 + r1) / 2, a, back_z))
            bm.faces.new(face)
            for j in range(3):
                bm.faces.new((face[(j + 1) % 3], face[j], apex))
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            lamps.append(bm)
    out.append(('lamp_ring', kit.join(*lamps), 20))
    grid_u = [TAU * j / SEG for j in range(SEG)]
    for r, z0, z1, seed in ((R, -1.45, -0.08, 11), (R, 0.9, 2.06, 13), (1.48, -5.4, -4.36, 17)):
        sh = shipkit.seamed(on_drum(r), 0.0, TAU, z0, z1, grid=(grid_u, [z0, z1]),
                            panel_size=(1.15, 0.7), seed=seed, tones=0.2)
        out.append(({'seams': 'seam', 'tones': 'drum2', 'rivets': 'seam'}, sh, 40))
    plates = []                                             # shallow raised plates between the hoops
    for z0, z1, n, off in ((-1.3, -0.25, 9, 0.2), (1.05, 1.9, 9, 0.6)):
        r = 1.48 if z1 < -3 else R
        for i in range(n):
            u = TAU * (i + off) / n
            if i % 3 != 2:
                plates.append(shipkit.panel(on_drum(r), u - 0.2, u + 0.2, z0, z1, depth=0.022, sink=0.02, nu=1, nv=1))
    out.append(('drum2', kit.join(*plates), 30))
    out.append(('sash', ring([(1.6, -2.66), (1.82, -2.62), (1.82, -2.54), (1.6, -2.54)]), 40))   # the flange where the after section steps down
    pipes = []                                              # pipes along the belly, outboard of the pylon's root, between the hoops
    for a, z0, z1 in ((-0.1, -1.35, -0.2), (0.06, 1.0, 1.95)):
        pts = [axial(1.79, a, z) for z in (z0, (z0 + z1) / 2, z1)]
        pipes.append(shipkit.pipe_run([tuple(p) for p in pts], 0.035, clamp_every=1.0, segments=6, steps=2))
    out.append(({'pipe': 'plate', 'clamps': 'chrome'}, {'pipe': kit.join(*[p['pipe'] for p in pipes]), 'clamps': kit.join(*[p['clamps'] for p in pipes])}, 40))
    return out


def pylon_pieces():
    out = [('hull', pylon_skin(), 35)]
    grid = (PU, PX)
    for u0, u1, seed in ((0.3, math.pi - 0.25, 3), (math.pi + 0.25, TAU - 0.3, 5)):
        sh = shipkit.seamed(on_pylon, u0, u1, 2.3, 3.9, grid=grid, panel_size=(1.6, 0.8), seed=seed, tones=0.25)
        out.append(({'seams': 'seam', 'tones': 'plate2', 'rivets': 'seam'}, sh, 50))
    plates = [shipkit.panel(on_pylon, ua(f0), ua(f1), x0, x1, depth=0.018, sink=0.02, nu=2, nv=1)
              for f0, f1, x0, x1 in ((0.14, 0.28, 2.5, 3.1), (0.64, 0.78, 3.0, 3.7))]
    out.append(('plate3', kit.join(*plates), 40))
    skew = lambda u, v, off: on_pylon(u + 0.04 * (v - 2.9), v, off)
    patch = kit.shell(skew, ua(0.53), ua(0.40), 2.75, 3.3, depth=0.007, sink=0.004, chamfer=0.003, nu=3, nv=1)
    out.append(('ochre', patch, 30))
    return out


def build(stand):
    for paint, shape, smooth in drum_pieces() + pylon_pieces():
        shapes = shape if isinstance(shape, dict) else {'_': shape}
        for role, bm in shapes.items():
            p = paint[role] if isinstance(paint, dict) else paint
            twin = kit.mirror(kit.copy(bm))
            stand.add('body', p, bm, smooth=smooth)
            stand.add('body', p, twin, smooth=smooth)
