"""The Tug's house: the light grey cab on the starboard bow and the deckhouse behind it as one
shell, everything on their roofs, and the way aboard (the yellow bow stair, the grated catwalk and
the cab door).

Frame: the contract's (world/ships/contract.md), metres, +z the nose, +y up, the hangar deck at
y = 0, +x the ship's own left. The house stands on the deck y 5.0 between x -5.0 and -2.0; the
rooms inside are the page's (measures.ROOMS), so every opening in measures.WINDOWS and
measures.DOOR is a real hole through a 0.1 m wall plate and there is no glass here at all.

Nodes: 'body' (fixed), 'door' (the cab door's leaf, modelled shut, about DOOR_HINGE, turns about
y), 'stair_foot' (treads 1 to 6, their stringers, rails and the chequer foot plate, about
STAIR_FOLD).

For the page:
- TG-16 CAB-1: the outboard wall x -5.0 facing -x, z 8.3..10.5, y 5.65..6.15 (middle z 9.4,
  y 5.9) is flat and clean.
- The door sign: a flat plate 0.9 by 0.18, its face at x -1.988 facing +x, middle (y 7.75,
  z 7.85); the door lamps' lenses at (x -1.89, y 7.72, z 7.52 and 8.18) face +x, painted dark.
- The door leaf's hazard band: y 5.54..5.70 across the leaf's outer face (x -1.86, facing +x),
  z 7.38..8.28, left clean.
- The deckhouse roof (y 7.8) and the aft wall (z -3.2, facing -z) behind the stacks are clean
  for the soot the page paints.
- The windows' panes go in the openings exactly as measures.WINDOWS: each frame's inner edge is
  the opening's edge, and its outer face stands 0.06 proud (inboard 0.015, roof 0.05).
- Lamps: the beacon lens (lamp_amber) centred (-3.5, 10.38, 7.55); the cab floods' lenses at
  (-4.3 / -2.7, 8.83, 11.06) facing +z; the work floods' lenses at (-4.35 / -2.65, 7.0, -3.37)
  facing -z; the stair-head lamp's lens at (-0.25, 7.42, 9.15) facing down.
"""
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
PLATE = 0.1                                                 # the wall plate: under M.WALL (0.12)
SLOPE = (M.CAB_ROOF[1] - M.CAB_ROOF[0]) / (M.CAB['z1'] - M.CAB['z0'])
GROW = 0.012                                                # the hole is cut this much bigger than the opening; the frame lines it back
NF = Vector((0.0, -0.15, 2.1)).normalized()                 # the windscreen's outward normal
TF = Vector((0.0, 2.1, 0.15)).normalized()                  # and its upward tangent
NC = Vector((0.0, 0.4, 0.95)).normalized()                  # the raked chin's outward normal


def roof_top(z):
    return M.CAB_ROOF[0] + (z - M.CAB['z0']) * SLOPE


def screen_z(y):
    return 10.8 + (y - M.CAB_SILL) * 0.15 / (M.CAB_HEAD - M.CAB_SILL)


def chin_z(y):
    return M.CAB_CHIN + (y - M.UPPER) * (10.8 - M.CAB_CHIN) / (M.CAB_SILL - M.UPPER)


# Surfaces of the house: (u, v, d) to a point, d outward from the wall's outer face.
OUTBOARD = lambda u, v, d: Vector((-5.0 - d, v, u))           # u = z, v = y
INBOARD = lambda u, v, d: Vector((-2.0 + d, v, u))            # u = z, v = y
FRONT = lambda u, v, d: Vector((u, v, screen_z(v))) + NF * d  # u = x, v = y
CHIN = lambda u, v, d: Vector((u, v, chin_z(v))) + NC * d     # u = x, v = y
AFT = lambda u, v, d: Vector((u, v, 6.9 - d))                 # u = x, v = y: the cab's aft wall over the deckhouse roof
ROOF = lambda u, v, d: Vector((u, roof_top(v) + d, v))        # u = x, v = z


def rrect(u0, v0, u1, v1, r, n=2):
    """A rounded rectangle's outline, anticlockwise, n steps a corner."""
    r = max(0.0, min(r, (u1 - u0) / 2 - 1e-3, (v1 - v0) / 2 - 1e-3))
    pts = []
    for cu, cv, a0 in ((u1 - r, v0 + r, -90), (u1 - r, v1 - r, 0), (u0 + r, v1 - r, 90), (u0 + r, v0 + r, 180)):
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n)
            pts.append((cu + r * math.cos(a), cv + r * math.sin(a)))
    return pts


def outline(op, g):
    """An opening's outline grown by g: ('rect', u0, v0, u1, v1, r) or ('round', u, v, r)."""
    if op[0] == 'round':
        _, cu, cv, r = op
        return [(cu + (r + g) * math.cos(TAU * k / 20), cv + (r + g) * math.sin(TAU * k / 20)) for k in range(20)]
    _, u0, v0, u1, v1, r = op
    return rrect(u0 - g, v0 - g, u1 + g, v1 + g, r + g, 1)


def slab(pts, f, d0, d1):
    """A closed prism: the outline pts on surface f, from d0 to d1."""
    bm = bmesh.new()
    a = [bm.verts.new(f(u, v, d0)) for u, v in pts]
    b = [bm.verts.new(f(u, v, d1)) for u, v in pts]
    bm.faces.new(a)
    bm.faces.new(b[::-1])
    for i in range(len(pts)):
        j = (i + 1) % len(pts)
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def loops(rings):
    """A closed ring solid through rings of points (each the same count), the last joined to the first."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(vs[0])
    for a, b in list(zip(vs, vs[1:])) + [(vs[-1], vs[0])]:
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def frame(op, f, width, proud, back=0.11):
    """A radiused window frame: its inner edge the opening, width wide, proud of the wall, lining the
    reveal back through the plate; the outer front edge chamfered."""
    c = min(0.012, proud * 0.5)
    on = lambda g, d: [f(u, v, d) for u, v in outline(op, g)]
    return loops([on(width, -0.02), on(width, proud - c), on(width - c, proud), on(0.0, -back)])


def gasket(op, f, proud):
    """The rubber bead round the opening's inside edge, set back in the frame."""
    on = lambda g, d: [f(u, v, d) for u, v in outline(op, g)]
    return loops([on(0.004, proud - 0.012), on(-0.014, proud - 0.026), on(0.004, proud - 0.045)])


def prism(section, origin, across, up, along, s0, s1):
    """A section (across, up) swept straight along a direction from s0 to s1: channels, angles, bars."""
    o, a, u, d = Vector(origin), Vector(across).normalized(), Vector(up).normalized(), Vector(along).normalized()
    return slab(section, lambda x, y, s: o + a * x + u * y + d * s, s0, s1)


def poly(r, n, phase=0.5):
    return [(r * math.cos(TAU * (k + phase) / n), r * math.sin(TAU * (k + phase) / n)) for k in range(n)]


def rod(p0, p1, r, sides=8):
    """A plain tube of sides faces from p0 to p1 (a prism: no end chamfers, few triangles)."""
    a, b = Vector(p0), Vector(p1)
    d = (b - a).normalized()
    x = d.cross(Vector((0, 1, 0)) if abs(d.y) < 0.9 else Vector((1, 0, 0))).normalized()
    return prism(poly(r, sides), a, x, d.cross(x), d, 0.0, (b - a).length)


def cyl(r, h, at, axis='y', n=12):
    """A short plain cylinder of n sides centred on at, along axis."""
    a = Vector(at)
    v = Vector({'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}[axis])
    return rod(a - v * h / 2, a + v * h / 2, r, n)


def bar(lo, hi, bevel=0.0):
    lo, hi = Vector(lo), Vector(hi)
    return kit.box(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z, at=tuple((lo + hi) / 2), bevel=bevel)


def ring(R, r, at, axis='z', segments=16, sides=8):
    bm = kit.lathe([(R + r * math.cos(TAU * k / sides), r * math.sin(TAU * k / sides)) for k in range(sides)], segments, closed=True)
    shipkit.aim(bm, '+' + axis)
    return kit.move(bm, *at)


# ---------------------------------------------------------------------------------------------
# The openings, as measures.py puts them.

def openings():
    """[(name, op, surface, frame width, proud)] for every window and the door."""
    W = M.WINDOWS
    out = []
    for (x0, y0), (x1, y1) in W['front']:
        out.append(('front', ('rect', x0, y0, x1, y1, 0.06), FRONT, 0.028, 0.06))
    (cx0, cy0, _), (cx1, cy1, _) = W['chin']
    out.append(('chin', ('rect', cx0, cy0, cx1, cy1, 0.06), CHIN, 0.045, 0.05))
    for (z0, y0), (z1, y1) in W['inboard']:
        out.append(('inboard', ('rect', z0, y0, z1, y1, 0.08), INBOARD, 0.045, 0.015))
    for (z0, y0), (z1, y1) in W['outboard']:
        out.append(('outboard', ('rect', z0, y0, z1, y1, 0.08), OUTBOARD, 0.05, 0.06))
    (ax0, ay0), (ax1, ay1) = W['aft']
    out.append(('aft', ('rect', ax0, ay0, ax1, ay1, 0.05), AFT, 0.04, 0.05))
    (rx0, rz0), (rx1, rz1) = W['roof']
    out.append(('roof', ('rect', rx0, rz0, rx1, rz1, 0.08), ROOF, 0.05, 0.05))
    (my, mz), mr = W['mess']
    out.append(('mess', ('round', mz, my, mr), OUTBOARD, 0.06, 0.06))
    for (by, bz), h in W['bunks']:
        out.append(('bunks', ('rect', bz - h, by - h, bz + h, by + h, 0.06), OUTBOARD, 0.05, 0.06))
    D = M.DOOR
    out.append(('door', ('rect', D['z0'], D['sill'], D['z1'], D['head'], 0.1), INBOARD, 0.08, 0.035))
    return out


def cutters(names=None, skip=()):
    parts = []
    for name, op, f, width, proud in openings():
        if (names and name not in names) or name in skip:
            continue
        if name == 'aft':
            parts.append(slab(outline(op, GROW), f, -0.13, 0.15))
        else:
            parts.append(slab(outline(op, GROW), f, -0.25, 0.15))
    return kit.join(*parts)


# ---------------------------------------------------------------------------------------------
# The shell: one plate all round, the openings cut through it.

def shell():
    top = lambda z: roof_top(z) - 0.1 + 0.02               # the walls run 2 cm up into the roof slab
    outer = [(-3.2, M.DECK), (M.CAB_CHIN, M.DECK), (M.CAB_CHIN, M.UPPER), (10.8, M.CAB_SILL), (10.95, M.CAB_HEAD),
             (10.97, top(10.97)), (6.9, top(6.9)), (6.9, 7.72), (-3.2, 7.72)]
    ftop = lambda z: roof_top(z) - 0.1 - 0.022             # the inside of the cab's ceiling
    inner = [(-3.1, 5.36), (11.10, 5.36), (10.707, 6.33), (10.862, ftop(10.862)), (6.99, ftop(6.99)), (6.99, 7.66), (-3.1, 7.66)]
    o = kit.extrude(outer, 3.0, bevel=0.0, plane='zy', at=(-3.5, 0, 0))
    kit.bevel(o, 0.04, segments=1)
    i = kit.extrude(inner, 2.0 * (3.5 - 2.0 - PLATE), bevel=0.0, plane='zy', at=(-3.5, 0, 0))
    s = kit.carve(o, i)
    return kit.carve(s, cutters(skip=('roof',)))


def roofs():
    z0, z1 = 6.84, 11.15
    cab = kit.extrude([(z0, roof_top(z0) - 0.1), (z1, roof_top(z1) - 0.1), (z1, roof_top(z1)), (z0, roof_top(z0))], 3.16, bevel=0.0, plane='zy', at=(-3.5, 0, 0))
    kit.bevel(cab, 0.03, segments=2)
    cab = kit.carve(cab, cutters(names=('roof',)))
    house = bar((-5.06, 7.70, -3.26), (-1.94, 7.80, 6.95))
    kit.bevel(house, 0.025, segments=2)
    return cab, house, kit.join(*gutters(), visor())


def gutters():
    """Drip gutters along both roofs' long edges: a channel sat on the roof's edge, its outer leg
    standing 5.5 cm above the roof and its floor sunk 2 cm into it."""
    out = []
    for e, edge in ((-1, -5.075), (1, -1.925)):            # e: outward along x
        sec = [(0.0, -0.02), (0.085, -0.02), (0.085, 0.012), (0.013, 0.012), (0.013, 0.055), (0.0, 0.055)]
        sec = [(-a, b) for a, b in sec]                    # measured inward from the edge
        if e < 0:
            sec = sec[::-1]
        along = Vector((0.0, SLOPE, 1.0))
        z0, z1 = 6.88, 11.12
        out.append(prism(sec, (edge, roof_top(z0), z0), (-e, 0, 0), (0, 1, 0), along, 0.0, (z1 - z0) * along.length))
        out.append(prism(sec, (edge, 7.8, -3.24), (-e, 0, 0), (0, 1, 0), (0, 0, 1), 0.0, 10.06))
    return out


def visor():
    """The visor over the windscreen: a fascia dropped from the roof's front edge and two side
    cheeks, so the glass sits back in shade under a hood."""
    rt = lambda z: roof_top(z) - 0.1
    fascia = [(10.96, rt(10.96) + 0.01), (11.14, rt(11.14) + 0.01), (11.14, 8.5), (11.105, 8.5), (11.105, rt(11.105) - 0.035), (10.96, rt(10.96) - 0.035)]
    f = kit.extrude(fascia, 3.14, bevel=0.0, plane='zy', at=(-3.5, 0, 0))
    cheek = [(10.84, rt(10.84) + 0.01), (11.135, rt(11.135) + 0.01), (11.135, 8.52), (10.84, rt(10.84) - 0.06)]
    cs = [kit.extrude(cheek, 0.035, bevel=0.0, plane='zy', at=(x, 0, 0)) for x in (-5.0525, -1.9475)]
    return kit.join(f, *cs)


def plinth():
    p = bar((-5.03, 4.99, -3.23), (-1.97, 5.15, M.CAB_CHIN + 0.03))
    return kit.bevel(p, 0.012, segments=1)


# ---------------------------------------------------------------------------------------------
# Seams, rivets and toned panels on the walls.

def seam_v(f, u, v0, v1):
    return slab([(u - 0.0035, v0), (u + 0.0035, v0), (u + 0.0035, v1), (u - 0.0035, v1)], f, -0.004, 0.003)


def seam_h(f, v, u0, u1):
    return slab([(u0, v - 0.0035), (u1, v - 0.0035), (u1, v + 0.0035), (u0, v + 0.0035)], f, -0.004, 0.003)


def seams():
    S, R, T = [], [], []
    deck_z = (-1.2, 0.95, 3.0, 5.6)
    for f in (OUTBOARD, INBOARD):
        for z in deck_z:
            S.append(seam_v(f, z, 5.15, 7.70))
        S.append(seam_v(f, 7.0, 5.15, roof_top(7.0) - 0.1))
        S.append(seam_h(f, 6.2, -3.15, 6.9965))
    S.append(seam_v(INBOARD, 9.55, 5.15, 6.28))
    S.append(seam_h(OUTBOARD, 7.25, 7.0035, 10.75))
    S.append(seam_h(INBOARD, 7.6, 8.4, 10.75))
    for x in (-4.0, -3.0):                                 # the chin's seams under the mullions
        S.append(slab([(x - 0.0035, 5.45), (x + 0.0035, 5.45), (x + 0.0035, 6.3), (x - 0.0035, 6.3)], CHIN, -0.004, 0.003))
    for z in deck_z + (7.0,):                              # flush fasteners where the owner walks
        k = 5.45
        while k < 6.98:
            if abs(k - 6.2) > 0.03:
                for side in (0.014,):
                    R.append(shipkit._rivet(INBOARD(z + side, k, 0.0), (1, 0, 0), (0, 1, 0), 0.006, 0.0025))
            k += 0.35
    T.append(slab([(0.955, 5.16), (2.995, 5.16), (2.995, 6.195), (0.955, 6.195)], OUTBOARD, -0.003, 0.0015))
    T.append(slab([(3.005, 6.205), (5.595, 6.205), (5.595, 7.69), (3.005, 7.69)], INBOARD, -0.003, 0.0015))
    T.append(slab([(-3.15, 6.205), (-1.205, 6.205), (-1.205, 7.69), (-3.15, 7.69)], OUTBOARD, -0.003, 0.0015))
    return kit.join(*S), kit.join(*R), kit.join(*T)


# ---------------------------------------------------------------------------------------------
# Window frames, gaskets, mullions and the visor.

def glazing():
    frames, beads = [], []
    for name, op, f, width, proud in openings():
        if name == 'door':
            continue
        frames.append(frame(op, f, width, proud))
        if name == 'front':
            beads.append(gasket(op, f, proud))
    mull = []
    for x in (-4.0, -3.0):
        mull.append(prism([(-0.034, -0.03), (0.034, -0.03), (0.026, 0.075), (-0.026, 0.075)], (x, M.CAB_SILL, 10.8), (1, 0, 0), NF, TF, -0.03, 2.14))
    sill = prism([(-0.02, -0.03), (0.05, -0.03), (0.06, 0.035), (-0.02, 0.05)], (0, M.CAB_SILL - 0.04, chin_z(M.CAB_SILL - 0.04)), TF * -1 + NF * 0, NF, (1, 0, 0), -4.98, -2.02)
    mull.append(kit.join(sill))
    return kit.join(*frames), kit.join(*beads), kit.join(*mull)


# ---------------------------------------------------------------------------------------------
# The door: frame and sill on the body, the leaf on its own node.

def door_frame():
    op = ('rect', M.DOOR['z0'], M.DOOR['sill'], M.DOOR['z1'], M.DOOR['head'], 0.1)
    fr = frame(op, INBOARD, 0.08, 0.035)
    sill = bar((-2.03, 5.38, M.DOOR['z0'] - 0.06), (-1.955, 5.47, M.DOOR['z1'] + 0.06), 0.012)
    pin = rod((-1.86, 5.5, 7.32), (-1.86, 7.4, 7.32), 0.012, 6)
    leaves = []
    for y in (5.7, 6.45, 7.2):                             # the frame's own knuckles, between the leaf's
        leaves.append(cyl(0.03, 0.08, (-1.86, y + 0.15, 7.32), 'y', 8))
    lamps, lenses = [], []
    for z in (7.52, 8.18):
        lamps.append(kit.box(0.1, 0.1, 0.12, at=(-1.95, 7.72, z), bevel=0.0))
        lamps.append(bar((-2.0, 7.772, z - 0.075), (-1.885, 7.797, z + 0.075)))
        lenses.append(cyl(0.035, 0.03, (-1.893, 7.72, z), 'x', 10))
    sign = bar((-2.01, 7.66, 7.40), (-1.988, 7.84, 8.30))
    return fr, sill, kit.join(pin, *leaves), kit.join(*lamps), kit.join(*lenses), sign


def door_leaf():
    z0, z1, y0, y1 = 7.38, 8.28, 5.42, 7.49
    win = ('rect', 7.62, 6.62, 8.02, 7.12, 0.07)
    lf = lambda u, v, d: Vector((-1.86 + d, v, u))
    outer = lambda d: [lf(u, v, d) for u, v in rrect(z0, y0, z1, y1, 0.02, 1)]
    inner = lambda d: [lf(u, v, d) for u, v in outline(win, 0.0)]
    leaf = loops([outer(-0.09), outer(0.0), inner(0.0), inner(-0.09)])
    ribs = [bar((-1.875, y - 0.03, z0 + 0.08), (-1.845, y + 0.03, z1 - 0.08)) for y in (6.05, 6.4)]
    ribs += [bar((-1.875, 5.78, z), (-1.845, 6.55, z + 0.05)) for z in (7.47, 8.14)]
    wf = frame(win, lf, 0.035, 0.02, back=0.1)
    knuckles = [cyl(0.032, 0.14, (-1.86, y, 7.32), 'y', 8) for y in (5.7, 6.45, 7.2)]
    straps = [bar((-1.885, y - 0.04, 7.31), (-1.845, y + 0.04, 7.62)) for y in (5.7, 6.45, 7.2)]
    handle = [cyl(0.035, 0.04, (-1.84, 6.3, 8.12), 'x', 10),
              rod((-1.825, 6.3, 8.12), (-1.825, 6.3, 7.88), 0.016, 8)]
    dogs = []
    for y in (5.95, 6.95):
        dogs.append(cyl(0.028, 0.03, (-1.845, y, 8.2), 'x', 8))
        dogs.append(rod((-1.83, y, 8.2), (-1.83, y + 0.14, 8.12), 0.013, 4))
    return leaf, kit.join(*ribs, *straps), wf, kit.join(*knuckles, *handle, *dogs)


# ---------------------------------------------------------------------------------------------
# Roof gear.

def whip(at, length, r):
    """A whip aerial on a boss: few faces, since it is seen thin."""
    x, y, z = at
    return kit.join(cyl(r * 3.5, r * 2.5, (x, y + r, z), 'y', 6), rod((x, y, z), (x, y + length, z), r, 4))


def mast():
    x, z = M.MAST[0], M.MAST[1]
    base = roof_top(z)
    parts = [cyl(0.16, 0.04, (x, base + 0.01, z), 'y', 8),
             cyl(0.05, 10.22 - base, (x, (10.22 + base) / 2, z), 'y', 12),
             rod((x - 0.45, 9.6, z), (x + 0.45, 9.6, z), 0.025, 8),
             rod((x, 9.0, z), (x, base, z - 0.7), 0.012, 6),
             cyl(0.08, 0.06, (x, 9.6, z), 'y', 8)]
    cage = [cyl(0.12, 0.025, (x, 10.235, z), 'y', 12),
            cyl(0.11, 0.03, (x, 10.485, z), 'y', 12)]
    for k in range(4):
        a = TAU * (k + 0.5) / 4
        cage.append(rod((x + 0.105 * math.sin(a), 10.24, z + 0.105 * math.cos(a)), (x + 0.095 * math.sin(a), 10.48, z + 0.095 * math.cos(a)), 0.008, 4))
    lens = cyl(0.075, 0.2, (x, 10.36, z), 'y', 12)
    whips = []
    for dx in (-0.42, 0.42):
        whips.append(whip((x + dx, 9.62, z), 0.7, 0.012))
    return kit.join(*parts, *cage, *whips), lens


def floods():
    house, lens = [], []
    for x in (-4.3, -2.7):
        y = roof_top(10.95) + 0.08
        house.append(kit.box(0.34, 0.2, 0.24, at=(x, y + 0.04, 10.92), bevel=0.0))
        house.append(bar((x - 0.2, y + 0.138, 10.94), (x + 0.2, y + 0.163, 11.14)))
        house.append(ring(0.075, 0.016, (x, y + 0.04, 11.045), 'z', 12, 3))
        house.append(bar((x - 0.06, y - 0.12, 10.85), (x + 0.06, y - 0.04, 10.95)))
        lens.append(cyl(0.07, 0.03, (x, y + 0.04, 11.045), 'z', 12))
    for x in (-4.35, -2.65):
        house.append(kit.box(0.3, 0.18, 0.16, at=(x, 7.0, -3.27), bevel=0.0))
        house.append(bar((x - 0.18, 7.089, -3.41), (x + 0.18, 7.111, -3.21)))
        lens.append(cyl(0.062, 0.03, (x, 7.0, -3.35), 'z', 12))
    return kit.join(*house), kit.join(*lens)


def stacks():
    heat, soot, casing = [], [], []
    c = kit.box(2.1, 0.45, 1.1, at=(-3.55, 7.8 + 0.2, -2.25), bevel=0.04)
    casing.append(c)
    casing.append(kit.box(2.16, 0.04, 1.16, at=(-3.55, 8.23, -2.25), bevel=0.012))
    for x, z in M.STACKS:
        foot, top = Vector((x, 7.8, z)), Vector((x, 9.55, -2.75))
        d = top - foot
        L = d.length
        tube = kit.lathe([(0.0, -0.05), (0.2, -0.05), (0.2, L - 0.34), (0.0, L - 0.34)], 24)
        top = kit.lathe([(0.0, L - 0.42), (0.208, L - 0.42), (0.208, L + 0.01), (0.17, L + 0.01), (0.17, L - 0.32), (0.0, L - 0.32)], 24)
        t = (8.25 - 7.8) * L / d.y                         # where the axis leaves the casing's top
        collar = kit.lathe([(0.19, t - 0.05), (0.29, t - 0.05), (0.19, t + 0.12)], 24, closed=True)
        for bm, into in ((tube, heat), (top, soot), (collar, casing)):
            shipkit.along(bm, d)
            into.append(kit.move(bm, *foot))
        yb = 8.25
        zb = z + (yb - 7.8) * (d.z / d.y)
    return kit.join(*casing), kit.join(*heat), kit.join(*soot)


def dish():
    x, y, z = -2.75, 7.8, 1.0
    yoke = [cyl(0.14, 0.05, (x, y + 0.02, z), 'y', 12),
            cyl(0.05, 0.4, (x, y + 0.24, z), 'y', 12),
            bar((x - 0.52, y + 0.42, z - 0.05), (x + 0.52, y + 0.48, z + 0.05)),
            bar((x - 0.52, y + 0.45, z - 0.05), (x - 0.47, y + 0.72, z + 0.05)),
            bar((x + 0.47, y + 0.45, z - 0.05), (x + 0.52, y + 0.72, z + 0.05)),
            cyl(0.035, 1.08, (x, y + 0.68, z), 'x', 10)]
    d = kit.lathe([(0.0, 0.0), (0.2, 0.03), (0.36, 0.1), (0.45, 0.16), (0.445, 0.19), (0.35, 0.13), (0.19, 0.07), (0.0, 0.04)], 12)
    feed = [rod((0, 0.04, 0), (0, 0.42, 0), 0.012, 6), cyl(0.035, 0.07, (0, 0.44, 0), 'y', 8)]
    for k in range(2):
        a = TAU * k / 2
        feed.append(rod((0.4 * math.sin(a), 0.15, 0.4 * math.cos(a)), (0, 0.42, 0), 0.006, 4))
    hub = cyl(0.09, 0.12, (0, -0.04, 0), 'y', 8)
    head = kit.join(d, hub)
    feeds = kit.join(*feed)
    for bm in (head, feeds):
        kit.turn(bm, 'x', -35)
        kit.move(bm, x, y + 0.68, z)
    return kit.join(*yoke), head, feeds


def roof_bits():
    out = []
    g = shipkit.grille(1.4, 1.2, slats=6)
    g = shipkit.place_all(g, (-3.6, 7.8, 4.6), (0, 1, 0), (0, 0, 1))
    for z in (-0.9, 0.3):
        out.append(whip((-4.75, 7.8, z), 1.3, 0.018))
    life = ring(0.28, 0.05, (-4.45, 6.25, -3.28), 'z', 14, 6)
    box = kit.box(0.36, 0.5, 0.2, at=(-2.55, 6.0, -3.29), bevel=0.0)
    boxbits = [bar((-2.71, 5.78, -3.4), (-2.39, 6.22, -3.385)), rod((-2.43, 6.08, -3.405), (-2.43, 5.92, -3.405), 0.012, 6)]
    return g, kit.join(*out), life, box, kit.join(*boxbits)


# ---------------------------------------------------------------------------------------------
# The way aboard: the stair, the catwalk, the rails.

def nose_y(z):
    return (M.STAIR['foot'] - z) * M.STAIR['rise'] / M.STAIR['going']


DOWN = Vector((0.0, -M.STAIR['rise'], M.STAIR['going'])).normalized()     # along the stair, toward its foot
NORM = Vector((0.0, M.STAIR['going'], M.STAIR['rise'])).normalized()      # square to it, upward


def stringer(x, sign, z0, z1):
    """A channel stringer, its web at x, its flanges toward sign, from z0 (high) to z1 (low)."""
    p0 = Vector((x, nose_y(z0), z0))
    span = (z1 - z0) / DOWN.z
    sec = [(0.0, -0.22), (0.06 * sign, -0.22), (0.06 * sign, -0.208), (0.01 * sign, -0.208),
           (0.01 * sign, 0.088), (0.06 * sign, 0.088), (0.06 * sign, 0.1), (0.0, 0.1)]
    if sign < 0:
        sec = sec[::-1]
    return prism(sec, p0, (1, 0, 0), NORM, DOWN, 0.0, span)


def treads(ks):
    grate, nose = [], []
    for k in ks:
        y, zn = 0.3 * k, M.STAIR['foot'] - M.STAIR['going'] * k
        grate.append(bar((-1.305, y - 0.035, zn - 0.27), (-0.195, y - 0.004, zn - 0.03)))
        nose.append(prism([(0, 0), (0.05, 0), (0.05, -0.045), (0.042, -0.045), (0.042, -0.008), (0, -0.008)],
                          (-1.305, y, zn), (0, 0, -1), (0, 1, 0), (1, 0, 0), 0.0, 1.11))
    return kit.join(*grate), kit.join(*nose)


def foot(at, normal, along, w=0.055, l=0.065):
    """A post's bolted foot: a plate w by l square to normal, two bolt heads on its diagonal."""
    at, n, a = Vector(at), Vector(normal).normalized(), Vector(along).normalized()
    plate = prism([(-w, -l), (w, -l), (w, l), (-w, l)], at, n.cross(a), a, n, -0.006, 0.012)
    bolts = [shipkit._rivet(at + n * 0.012 + n.cross(a) * (e * w * 0.6) + a * (e * l * 0.6), n, a, 0.011, 0.006) for e in (-1, 1)]
    return kit.join(plate, *bolts)


def stair_rails(z_hi, z_lo, posts):
    rails, feet = [], []
    for x in (-1.325, -0.175):
        rails.append(rod((x, nose_y(z_hi) + 0.95, z_hi), (x, nose_y(z_lo) + 0.95, z_lo), 0.025, 8))
        for z in posts:
            base = Vector((x, nose_y(z), z)) + NORM * 0.1      # on the stringer's top flange
            rails.append(rod(base - Vector((0, 0.02, 0)), (x, nose_y(z) + 0.97, z), 0.022, 6))
            feet.append(foot(base, NORM, DOWN))
    return kit.join(*rails), kit.join(*feet)


def guard_rails():
    out, feet = [], []
    for x in (-1.47, -0.03):
        out.append(rod((x, 6.1, 9.0), (x, 6.1, 11.9), 0.025, 8))
        for z in (9.05, 10.45, 11.85):
            out.append(rod((x, 4.99, z), (x, 6.12, z), 0.024, 6))
            feet.append(foot((x, 5.0, z), (0, 1, 0), (0, 0, 1)))
    out.append(rod((-1.47, 6.1, 11.9), (-0.03, 6.1, 11.9), 0.025, 8))
    return kit.join(*out), kit.join(*feet)


def catwalk():
    grate, frame_, chq, posts, toe = [], [], [], [], []
    zs = [-3.2 + 2.08 * k for k in range(6)]               # five bays to the landing at z 7.2
    zs[-1] = 7.2
    for a, b in zip(zs, zs[1:]):
        grate.append(bar((-1.95, 5.37, a + 0.03), (-0.25, 5.398, b - 0.03)))
    chq.append(bar((-1.95, 5.37, 7.23), (0.23, 5.399, 8.98)))
    for x0, x1 in ((-1.99, -1.94), (-0.26, -0.2)):
        frame_.append(bar((x0, 5.26, -3.23), (x1, 5.41, 7.22)))
    frame_.append(bar((-1.99, 5.26, 7.18), (-1.94, 5.41, 9.0)))
    frame_.append(bar((0.23, 5.26, 7.18), (0.28, 5.41, 9.0)))
    frame_.append(bar((-0.21, 5.26, 7.18), (0.28, 5.41, 7.24)))
    for z in zs:
        frame_.append(bar((-1.95, 5.28, z - 0.03), (-0.25, 5.37, z + 0.03)))
        for x in (-1.88, -0.32):
            posts.append(bar((x - 0.04, 4.99, z - 0.04), (x + 0.04, 5.27, z + 0.04)))
    for x in (0.0, 0.24):
        posts.append(bar((x - 0.04, 4.99, 8.9), (x + 0.04, 5.27, 8.98)))
    step = bar((-1.95, 5.17, -3.45), (-0.25, 5.2, -3.23))
    stepnose = bar((-1.95, 5.15, -3.47), (-0.25, 5.205, -3.43))
    stepframe = []
    rails, feet = [], []
    run = [(-0.17, -3.05), (-0.17, 7.2), (0.25, 7.2), (0.25, 9.0), (-0.03, 9.0)]
    for (x0, z0), (x1, z1) in zip(run, run[1:]):
        rails.append(rod((x0, 6.45, z0), (x1, 6.45, z1), 0.025, 8))
        rails.append(rod((x0, 5.95, z0), (x1, 5.95, z1), 0.018, 4))
        lo = Vector((min(x0, x1) - 0.006, 5.4, min(z0, z1) - 0.006))
        hi = Vector((max(x0, x1) + 0.006, 5.5, max(z0, z1) + 0.006))
        toe.append(bar(lo, hi))
    for x, z in [(-0.17, -3.05), (-0.17, 0.4), (-0.17, 3.8), (-0.17, 7.2), (0.25, 7.2), (0.25, 9.0)]:
        rails.append(rod((x, 5.39, z), (x, 6.47, z), 0.022, 6))
        feet.append(foot((x, 5.41, z), (0, 1, 0), (0, 0, 1), 0.045, 0.055))
    wall = [rod((-1.93, 6.3, -2.9), (-1.93, 6.3, 6.85), 0.022, 8)]
    for z in (-2.8, -0.4, 2.0, 4.4, 6.75):
        wall.append(rod((-2.0, 6.3, z), (-1.93, 6.3, z), 0.012, 4))
    wall.append(rod((-1.93, 6.15, 8.9), (-1.93, 6.15, 9.45), 0.018, 8))
    for z in (8.92, 9.43):
        wall.append(rod((-2.0, 6.15, z), (-1.93, 6.15, z), 0.012, 4))
    lamp = [cyl(0.05, 2.5, (0.08, 6.25, 9.15), 'y', 8),
            cyl(0.12, 0.03, (0.08, 5.01, 9.15), 'y', 8),
            rod((0.08, 7.42, 9.15), (-0.2, 7.52, 9.15), 0.025, 8),
            kit.lathe([(0.0, 7.46), (0.14, 7.46), (0.07, 7.54), (0.0, 7.54)], 12)]
    kit.move(lamp[-1], -0.25, 0, 9.15)
    lens = cyl(0.09, 0.02, (-0.25, 7.455, 9.15), 'y', 12)
    return (kit.join(*grate, step), kit.join(*chq), kit.join(*frame_, *posts, *stepframe, *feet), kit.join(*rails, *wall, stepnose, *toe),
            kit.join(*lamp), lens)


def stair():
    fold = 11.83
    body, foot = {}, {}
    r, body['feet'] = stair_rails(9.4, fold, (9.45, 10.6))
    body['yellow'] = kit.join(stringer(-1.30, -1, M.STAIR['head'], fold), stringer(-0.20, 1, M.STAIR['head'], fold), r)
    r, foot['feet'] = stair_rails(fold, 13.4, (11.9, 13.2))
    foot['yellow'] = kit.join(stringer(-1.30, -1, fold, M.STAIR['foot'] + 0.08), stringer(-0.20, 1, fold, M.STAIR['foot'] + 0.08), r)
    g, n = treads(range(7, 18))
    body['grate'], body['nose'] = g, n
    g, n = treads(range(1, 7))
    foot['grate'], foot['nose'] = g, n
    foot['chequer'] = bar((-1.45, -0.01, 13.45), (-0.05, 0.03, 13.85))
    return body, foot


# ---------------------------------------------------------------------------------------------

def build(stand):
    stand.add('body', 'hull', shell(), smooth=30)
    cab, house, drips = roofs()
    stand.add('body', 'hull', cab, smooth=30)
    stand.add('body', 'hull', house, smooth=30)
    stand.add('body', 'trim', drips)
    stand.add('body', 'plate', plinth())
    s, r, t = seams()
    stand.add('body', 'seam', s)
    stand.add('body', 'seam', r)
    stand.add('body', 'plate', t)
    frames, beads, mull = glazing()
    stand.add('body', 'trim', frames, smooth=40)
    stand.add('body', 'rubber', beads, smooth=60)
    stand.add('body', 'trim', mull)
    fr, sill, hinge, lamps, lenses, sign = door_frame()
    stand.add('body', 'plate', fr, smooth=40)
    stand.add('body', 'yellow', sill)
    stand.add('body', 'steel', hinge)
    stand.add('body', 'trim', lamps)
    stand.add('body', 'dark', lenses)
    stand.add('body', 'plate', sign)
    leaf, ribs, wf, hw = door_leaf()
    stand.add('door', 'steel', leaf)
    stand.add('door', 'steel', ribs)
    stand.add('door', 'trim', wf)
    stand.add('door', 'dark', hw)
    m, beacon = mast()
    stand.add('body', 'plate', m)
    stand.add('body', 'lamp_amber', beacon)
    fh, fl = floods()
    stand.add('body', 'dark', fh)
    stand.add('body', 'lamp_amber', kit.join(*[b for b in [fl]]))
    casing, heat, soot = stacks()
    stand.add('body', 'plate', casing)
    stand.add('body', 'heat', heat, smooth=40)
    stand.add('body', 'soot', soot)
    yoke, head, feed = dish()
    stand.add('body', 'dark', yoke)
    stand.add('body', 'plate', head, smooth=50)
    stand.add('body', 'dark', feed)
    g, whips, life, box, boxbits = roof_bits()
    stand.add('body', {'frame': 'plate', 'slats': 'plate', 'back': 'dark'}, g)
    stand.add('body', 'dark', whips)
    stand.add('body', 'ring', life, smooth=60)
    stand.add('body', 'red', box)
    stand.add('body', 'dark', boxbits)
    grate, chq, frm, rails, lamp, lens = catwalk()
    stand.add('body', 'grate', grate)
    stand.add('body', 'chequer', chq)
    stand.add('body', 'dark', frm)
    stand.add('body', 'yellow', rails, smooth=65)
    stand.add('body', 'dark', lamp)
    stand.add('body', 'lamp_cool', lens)
    gr, gf = guard_rails()
    stand.add('body', 'yellow', gr, smooth=65)
    stand.add('body', 'dark', gf)
    body, foot = stair()
    stand.add('body', 'yellow', body['yellow'], smooth=65)
    stand.add('body', 'dark', body['feet'])
    stand.add('body', 'grate', body['grate'])
    stand.add('body', 'yellow', body['nose'])
    stand.add('stair_foot', 'yellow', foot['yellow'], smooth=65)
    stand.add('stair_foot', 'grate', foot['grate'])
    stand.add('stair_foot', 'yellow', foot['nose'])
    stand.add('stair_foot', 'chequer', foot['chequer'])
    stand.add('stair_foot', 'dark', foot['feet'])
