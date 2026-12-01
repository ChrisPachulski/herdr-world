"""The Rocinante's Epstein drive: the one big bell at the foot of the tower and the open lattice
cage that hangs it under the engineering block, with the thrust actuators, the RCS jets, their
lamps and the pipe runs (reference frames 03, 09, 38, 26).

Frame: the ship's own (measures.py): +y the NOSE (up), the deck at y = 0, +z DORSAL, -x PORT.
The bell's axis is the y axis through x = z = 0, its mouth DOWN. Everything is built in ship
coordinates; node 'bell' has its pivot at M.DRIVE_AT.

Nodes:
- 'bell': the drum (a 48-sided lathe of M.BELL_PROFILE outside with two flat hoop bands and three
  stepped rings at its top, M.BELL_INSIDE inside, one closed solid of two paints, its profile
  corners shaded hard), twelve curved lip tabs, the rolled lip, the chamber's ribs, the diffuser
  boss, the ignition disc, the shoulder flange with 40 bolts and 16 gussets, the tiles' seams.
- 'body': the cage (eight laced longerons, the top ring, diagonals, gussets, clevis lugs and
  pins; the shoulder ring's flange is its base ring), four thrust actuators, four RCS jets on struts with their lamps, two pipe runs.

For the page:
- the ignition disc: one piece in paint 'ignition', r M.IGNITION['r'] at y M.IGNITION['y'],
  facing down (-y); the page lights it.
- the lip: the rolled rim round the mouth, the only piece in paint 'lip' (r 1.87 to 2.07,
  y 0.23 to 0.37); the page makes it glow with the burn.
- the plume's root M.DRIVE_AT (0, 0.225, 0): the mouth is open and clear inside r 1.86.
- lamps: 'lamp_blue' at (+-2.22, 2.86, +-1.80) under the top corners of the cage (today's sit at
  y 3.17, inside the armour's aft bevel here, so they are dropped under the tail cap), 'lamp_white'
  beside the base corner nodes over the RCS jets.
- the RCS jets' mouths at M.RCS_VENTS, pointing out along the diagonals.
- no faces free for livery: the drive is not atlas-painted.
"""
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.tau
# The drum's profile as (r, y): OUTSIDE is M.BELL_PROFILE from the lip's inner edge up, INSIDE is
# M.BELL_INSIDE from the chamber's head down to the lip.
BASE = [(1.93, 0.31), (2.02, 0.34), (2.00, 0.68), (1.94, 1.05), (1.86, 1.47)]   # M.BELL_PROFILE, the plain drum
HOOPS = [(0.54, 0.66, 0.030), (1.01, 1.11, 0.026)]                            # (y0, y1, proud): flat bands stepped out
TOP = [(1.86, 1.60), (1.78, 1.62), (1.76, 1.73), (1.68, 1.75), (1.66, 1.86), (1.62, 1.88)]   # three stepped rings
INSIDE = [(0.92, 1.45), (1.40, 1.09), (1.67, 0.70), (1.81, 0.47), (1.875, 0.32)]
SIDES = 48                                    # the drum and everything round it
CRISP = 10.0                                  # the drum's profile corners shade as hard edges
THROAT = [(1.00, 1.88), (0.96, 1.50)]         # the drum's top steps in to the chamber's head
TOP_Y = 2.88                                  # the cage's top ring, tucked under the tail cap (2.94)
BASE_Y = 1.38                                 # the longerons' feet, on the shoulder ring


def drum_r(y):
    """The plain drum's outside radius at y."""
    for (r0, y0), (r1, y1) in zip(BASE, BASE[1:]):
        if y <= y1:
            return r0 + (r1 - r0) * (y - y0) / (y1 - y0)
    return BASE[-1][0]


def outside_profile():
    """The drum's outside, lip to top: the plain drum with the hoops stepped out of it (each a flat
    band in the drum's own tone, its corners crisp), then the three stepped rings of the top."""
    pts = []
    for p, q in zip(BASE, BASE[1:]):
        pts.append(p)
        for y0, y1, proud in HOOPS:
            if p[1] < y0 < q[1]:
                pts += [(drum_r(y0), y0), (drum_r(y0) + proud, y0 + 0.008),
                        (drum_r(y1) + proud, y1)]
        pts = [pt for pt in pts if not any(y0 < pt[1] < y1 and pt[0] < drum_r(pt[1]) + 0.001 for y0, y1, _ in HOOPS)]
    return pts + [BASE[-1]] + TOP


OUTSIDE = outside_profile()


def ring(section, segments=SIDES):
    """A closed ring round the y axis from a section of (r, y) listed anticlockwise."""
    return kit.lathe(section, segments, closed=True)


def hexhead(r, h, at, normal):
    """A hex bolt head standing h out of a surface facing normal, its foot sunk 3 mm."""
    bm = kit.lathe([(0.0, -0.003), (r, -0.003), (r, h), (0.0, h)], 6)
    shipkit.along(bm, normal)
    return kit.move(bm, *at)


def bar(p0, p1, r, bevel=0.0):
    return shipkit.beam(p0, p1, r, square=True, bevel=bevel)


def radial(x, z):
    v = Vector((x, 0.0, z))
    return v.normalized()


def tangent(x, z):
    d = radial(x, z)
    return Vector((d.z, 0.0, -d.x))


def lerp(a, b, t):
    return Vector(a) + (Vector(b) - Vector(a)) * t


# ---- the bell -----------------------------------------------------------------------------------

def lugs_at():
    """The angles of the eight cage feet on the shoulder ring, as kit.turn(.., 'y', ..) takes them."""
    return [math.atan2(x, z) for x, z in M.CAGE_BASE]


def band(r, y0, y1, proud):
    """A flat hoop band in the drum's own tone with a 1 cm bright chamfer at each edge: the band
    in 'frame', the chamfers in 'edge'. Sunk 1.2 cm into the drum."""
    body = ring([(r - 0.012, y0 + 0.008), (r + proud, y0 + 0.008), (r + proud, y1 - 0.008),
                 (r - 0.012, y1 - 0.008)])
    rims = kit.join(ring([(r - 0.012, y0), (r + proud - 0.004, y0), (r + proud + 0.008, y0 + 0.010),
                          (r + proud + 0.008, y0 + 0.016), (r - 0.012, y0 + 0.016)]),
                    ring([(r - 0.012, y1 - 0.016), (r + proud + 0.008, y1 - 0.016),
                          (r + proud + 0.008, y1 - 0.010), (r + proud - 0.004, y1), (r - 0.012, y1)]))
    return body, rims


def tiles(stand, r0, y0, r1, y1, seed):
    """One row band of tiles on a straight stretch of the drum: hairline seams, toned tiles."""
    us = [TAU * j / SIDES for j in range(SIDES + 1)]
    surface = kit.on_cone(r0, y0, r1, y1)
    stand.add('bell', {'seams': 'seam', 'tones': 'plate', 'rivets': 'alloy'},
              shipkit.seamed(surface, 0.0, TAU, y0, y1, grid=(us, [y0, y1]), panel_size=(0.35, 0.22),
                             seed=seed, tones=0.35))


def bell(stand):
    # The drum: one closed solid of two pieces sharing their edge rings: the outside and the top
    # in 'frame', the chamber in 'tread'. Its top steps in as three tiled rings (frame 03); every
    # corner of the profile shades as a hard edge.
    outside = kit.lathe(OUTSIDE + THROAT + [INSIDE[0]], SIDES)
    chamber = kit.lathe(INSIDE + [OUTSIDE[0]], SIDES)
    stand.add('bell', 'frame', outside, smooth=CRISP)
    stand.add('bell', 'tread', chamber, smooth=CRISP)

    # The rolled lip: a rounded rim with wall thickness, the only 'lip' piece.
    stand.add('bell', 'lip', ring([(1.87, 0.24), (2.04, 0.23), (2.075, 0.30), (2.04, 0.37),
                                   (1.87, 0.37)], 36))


    # Twelve broad curved tabs round the mouth continuing the lip ring, a corner clipped, the gaps
    # between them narrow (frame 03).
    outline = [(-0.45, 0.0), (0.45, 0.0), (0.45, 0.20), (0.36, 0.30), (-0.45, 0.30)]
    tabs = []
    for k in range(12):
        t = kit.extrude(outline, 0.07, bevel=0.0, plane='xy')
        kit.move(t, 0.0, 0.23, 0.035)
        tabs.append(kit.wrap(t, 2.03, TAU * (k + 0.5) / 12, step=0.3))
    stand.add('bell', 'edge', kit.join(*tabs), smooth=CRISP)

    # Tile rows on the drum and up its stepped top: between the hoops and the profile's rows.
    for y0, y1, seed in ((0.40, 0.54, 3), (0.68, 1.01, 5), (1.11, 1.25, 7)):
        tiles(stand, drum_r(y0), y0, drum_r(y1), y1, seed)
    for (r0, y0), (r1, y1), seed in (((1.86, 1.47), (1.86, 1.60), 11), ((1.78, 1.62), (1.76, 1.73), 13),
                                     ((1.68, 1.75), (1.66, 1.86), 15)):
        tiles(stand, r0, y0, r1, y1, seed)

    # The chamber: radial ribs on the wall stepping in to the ignition disc, a diffuser boss.
    ribs = []
    for k in range(12):
        a = TAU * (k + 0.5) / 12
        p0 = kit.ring_point(1.80, a, 0.50)
        p1 = kit.ring_point(0.98, a, 1.40)
        ribs.append(bar(p0, p1, 0.028))
    stand.add('bell', 'edge', kit.join(*ribs))
    ig = M.IGNITION
    stand.add('bell', 'ignition', kit.lathe([(0.0, ig['y'] - 0.02), (ig['r'], ig['y'] - 0.02),
                                             (ig['r'], ig['y'] + 0.03), (0.0, ig['y'] + 0.03)], 24))
    stand.add('bell', 'void', kit.lathe([(0.0, 1.33), (0.22, 1.33), (0.30, 1.45), (0.0, 1.45)], 24))

    # The shoulder: a stout flange the cage's lugs stand on, a washer ring, 40 bolts in pairs each
    # side of every lug and one between, and 16 radial gussets from the flange up to the drum.
    stand.add('bell', 'frame', ring([(1.84, 1.25), (2.30, 1.25), (2.33, 1.29), (2.33, 1.35),
                                     (1.84, 1.35)]), smooth=CRISP)
    angles = lugs_at()
    bolts = [a + s * d for a in angles for s in (-1, 1) for d in (0.034, 0.058)]
    bolts += [(a + b + (TAU if b < a else 0.0)) / 2 for a, b in zip(angles, angles[1:] + angles[:1])]
    square = [(-0.04, -0.04), (0.04, -0.04), (0.04, 0.04), (-0.04, 0.04)]
    heads = [kit.turn(kit.extrude(square, 0.03, bevel=0.0, plane='xz'), 'y', math.degrees(a)) for a in bolts]
    heads = [kit.move(h, 2.18 * math.sin(a), 1.362, 2.18 * math.cos(a)) for h, a in zip(heads, bolts)]
    stand.add('bell', 'alloy', kit.join(*heads))
    gussets = []
    for a in angles:
        for s in (-1, 1):
            g = kit.extrude([(1.84, 1.34), (2.22, 1.34), (2.22, 1.38), (1.92, 1.60), (1.84, 1.60)], 0.035,
                            bevel=0.0, plane='zy')
            gussets.append(kit.turn(g, 'y', math.degrees(a + s * 0.17)))
    stand.add('bell', 'frame', kit.join(*gussets), smooth=CRISP)


# ---- the cage -------------------------------------------------------------------------------------

def nodes():
    """The longerons' ends: (top, foot) for each of the eight, the top on the ring under the tail
    cap, the foot on the shoulder ring's flange."""
    out = []
    for (hx, hz), (bx, bz) in zip(M.CAGE_HULL, M.CAGE_BASE):
        hull = Vector((hx, M.CAGE_Y[1], hz))
        base = Vector((bx, M.CAGE_Y[0], bz))
        t = (M.CAGE_Y[1] - TOP_Y) / (M.CAGE_Y[1] - M.CAGE_Y[0])
        out.append((lerp(hull, base, t), base + Vector((0, BASE_Y - M.CAGE_Y[0], 0))))
    return out


def cage(stand):
    ends = nodes()
    chords, lacing, rings, gussets, lugs, pins, stubs = [], [], [], [], [], [], []
    for i, (top, foot) in enumerate(ends):
        t = (tangent(top.x, top.z) + tangent(foot.x, foot.z)).normalized()
        # A laced girder: two chords 0.16 apart, zig-zag lacing between them.
        a0, a1, b0, b1 = top + t * 0.08, foot + t * 0.08, top - t * 0.08, foot - t * 0.08
        chords += [bar(a0, a1, 0.025), bar(b0, b1, 0.025)]
        n = 3
        for k in range(n):
            s0, s1 = (k + 0.3) / (n + 0.6), (k + 1.3) / (n + 0.6)
            p, q = (lerp(a0, a1, s0), lerp(b0, b1, s1)) if k % 2 == 0 else (lerp(b0, b1, s0), lerp(a0, a1, s1))
            lacing.append(bar(p, q, 0.012))
        # A stub up into the armour from the top node, so nothing hangs in the air.
        stubs.append(bar(top, Vector((top.x * 0.97, 3.02, top.z * 0.97)), 0.05))
        # Rings: square tubes node to node; a diagonal in each bay.
        ntop, nfoot = ends[(i + 1) % 8]
        rings.append(bar(top, ntop, 0.045))
        d0, d1 = (top, nfoot) if i % 2 == 0 else (foot, ntop)
        rings.append(bar(lerp(d0, d1, 0.03), lerp(d0, d1, 0.97), 0.03))
        # A clipped gusset plate on the outer face at every node.
        for at in (top, foot + Vector((0, 0.06, 0))):
            g = kit.extrude([(-0.125, -0.09), (0.125, -0.09), (0.125, 0.05), (0.06, 0.125), (-0.06, 0.125), (-0.125, 0.05)],
                            0.02, bevel=0.0, plane='xy')
            out = radial(at.x, at.z)
            gussets.append(shipkit.place(g, at + out * 0.035, out))
        # The clevis at the foot: a tongue on the flange and a pin through it along the tangent.
        lugs.append(kit.move(kit.box(0.20, 0.13, 0.07, bevel=0.0), 0, 0, 0))
        shipkit.along(lugs[-1], Vector((0, 1, 0)))
        lug = lugs[-1]
        rot = math.degrees(math.atan2(foot.x, foot.z))
        kit.turn(lug, 'y', rot)
        kit.move(lug, foot.x, BASE_Y - 0.02, foot.z)
        pin = kit.lathe([(0.0, -0.13), (0.032, -0.13), (0.032, 0.13), (0.0, 0.13)], 6)
        shipkit.along(pin, t)
        pins.append(kit.move(pin, foot.x, BASE_Y + 0.01, foot.z))
    stand.add('body', 'edge', kit.join(*chords))
    stand.add('body', 'alloy', kit.join(*lacing))
    stand.add('body', 'frame', kit.join(*rings, *stubs))
    stand.add('body', 'alloy', kit.join(*gussets))
    stand.add('body', 'frame', kit.join(*lugs))
    stand.add('body', 'edge', kit.join(*pins))


def actuators(stand):
    sleeves, rods, eyes = [], [], []
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * 1.33, sz * 1.30
            sleeves.append(kit.move(kit.lathe([(0.0, 2.20), (0.12, 2.20), (0.12, 2.86), (0.0, 3.0)], 24), x, 0, z))
            rods.append(kit.move(kit.lathe([(0.05, 1.60), (0.05, 2.24), (0.0, 2.24)], 12), x, 0, z))
            eyes.append(kit.move(kit.lathe([(0.0, 1.49), (0.10, 1.49), (0.10, 1.64), (0.0, 1.64)], 24), x, 0, z))
    stand.add('body', 'frame', kit.join(*sleeves))
    stand.add('body', 'edge', kit.join(*rods))
    stand.add('body', 'alloy', kit.join(*eyes))


def jets(stand):
    ends = nodes()
    nozzles, struts, blue, white = [], [], [], []
    L = 0.16
    for vx, vy, vz in M.RCS_VENTS:
        sx, sz = math.copysign(1, vx), math.copysign(1, vz)
        out = Vector((sx, 0.0, sz * 0.9)).normalized()
        mouth = Vector((vx, vy, vz))
        n = kit.lathe([(0.0, -0.12), (0.068, -0.12), (0.048, 0.0), (0.112, L), (0.096, L), (0.042, 0.012),
                       (0.0, 0.012)], 24)
        shipkit.along(n, out)
        nozzles.append(kit.move(n, *(mouth - out * L)))
        # The strut from the nearest top node of the cage down to the jet's chamber.
        top = min((e[0] for e in ends), key=lambda p: (p - mouth).length)
        back = mouth - out * (L + 0.10)
        struts.append(bar(top, back, 0.04))
        struts.append(bar(back + Vector((0, 0.12, 0)), back - Vector((0, 0.05, 0)), 0.075))
        blue.append(kit.box(0.10, 0.075, 0.08, at=(sx * 2.22, TOP_Y - 0.02, sz * 1.80), bevel=0.0))
        foot = min((e[1] for e in ends), key=lambda p: (Vector((p.x, 0, p.z)) - Vector((vx, 0, vz))).length)
        white.append(kit.box(0.07, 0.07, 0.07, at=(foot.x + sx * 0.10, BASE_Y + 0.06, foot.z + sz * 0.08), bevel=0.0))
    stand.add('body', 'alloy', kit.join(*nozzles))
    stand.add('body', 'frame', kit.join(*struts))
    stand.add('body', 'lamp_blue', kit.join(*blue))
    stand.add('body', 'lamp_white', kit.join(*white))


def pipes(stand):
    ends = nodes()
    for i in (1, 5):
        top, foot = ends[i]
        inward = -radial(top.x, top.z) * 0.13
        inward2 = -radial(foot.x, foot.z) * 0.13
        pts = [Vector((top.x * 0.9, 3.0, top.z * 0.9)), top + inward, lerp(top, foot, 0.5) + inward * 1.1,
               foot + inward2 + Vector((0, 0.12, 0)), Vector((foot.x * 0.84, 1.42, foot.z * 0.84))]
        stand.add('body', {'pipe': 'tread', 'clamps': 'alloy'}, shipkit.pipe_run(pts, 0.035, clamp_every=0.8, segments=6, steps=2))


def build(stand):
    bell(stand)
    cage(stand)
    actuators(stand)
    jets(stand)
    pipes(stand)
