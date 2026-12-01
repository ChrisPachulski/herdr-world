# The Halo's engines for the Blender hull: the four ring engines (Hall thrusters at crewed-craft
# size) astride the ring's trailing edge at the diagonals, the main engine's bell grown out of its
# riveted mounting flange at the end of the spine, and a reaction-jet pipe either side of the bell.
# Every engine is cold and dark at rest; the page lights the channel floors and the bell's inside.
#
# Frame: the contract's (metres, +z the nose, +y up, the deck at y = 0, +x port). Every engine's
# axis is parallel to the spine's; angles round it run from the top toward port, as measures.py has
# them. All of it hangs on node 'body'.
#
# For the page:
#   - 'channel' is the floor of each ring engine's channel only: a flat annulus 0.315 to 0.395 m
#     round each engine's axis at z -5.29, facing aft (-z); the engines' axes are
#     measures.around(a, 4.30, z) for a in RING_ENGINES['angles'].
#   - 'bell_inside' is the main bell's fluted inside wall (radius 0.31 at z -6.56 to 0.668 at
#     z -7.57, round x 0, y 6.2) and the injector plate across the throat (its face at z -6.545),
#     nothing else.
#   - The bell's outer skin is one surface of revolution in 'heat' (40 sides) from z -6.47 (radius
#     0.395) to the rolled lip (z -7.60, radius 0.722 at most), so model.js carves it into its bell
#     paint and lays bellSkin on it: one stiffening band proud at z -7.236 (today's middle drawn
#     hoop), the exit ring proud from z -7.505 to the lip with 8 'chrome' rivets round it at z
#     -7.566; the lip's inner face wears the drawing's orange-red band (no model hoop for it).
#     'heat' is also the two reaction-jet nozzles' flared ends (x +-0.78, y 6.28, z -6.875 to
#     -6.98, mouth radius 0.068, facing aft), which the carve leaves as they are.
#   - The mounting flange and its four gussets are 'alloy' (bare metal), 14 'chrome' heads on its
#     aft face; the reaction pipes are 'chrome' on 'steel' clamps and brackets.
#   - Each ring engine's centre pole is 'steel', radius 0.07, its face at z -5.40 with a 0.022 bore
#     and four 'chrome' screw heads at radius 0.048.
#   - The nacelles' flanks (radius 0.55, z -4.58 to -5.22) are smooth and unbroken for heat tint and
#     soot; the bell's outer skin is a smooth surface of revolution.
#   - Cathode orifices: each 0.64 m outboard of its engine's axis, at z -5.36, facing aft; the tube
#     is radius 0.035 (measures.py's 0.055 read as a nut), a keeper plate across it at z -5.29.
#   - The bell's mouth: radius 0.70 at z -7.55, its lip at z -7.60 (the hull's aft bound).
import math

import bmesh
from mathutils import Matrix, Vector

import kit
import shipkit
import measures as M

TAU = math.tau
CY = M.AXIS
FACE = M.ENGINE_FACE


def spin(profile, sides, cx=0.0, cy=CY, closed=True, phase=0.0):
    """A solid of revolution round an axis parallel to z through (cx, cy): profile is (r, z) points
    round the section (r 0 a pole)."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r < 1e-9:
            v = bm.verts.new((cx, cy, z))
            rings.append([v] * sides)
            continue
        rings.append([bm.verts.new((cx + r * math.sin(TAU * (j + phase) / sides), cy + r * math.cos(TAU * (j + phase) / sides), z))
                      for j in range(sides)])
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
    for low, high in pairs:
        for j in range(sides):
            k = (j + 1) % sides
            corners = []
            for v in (low[j], low[k], high[k], high[j]):
                if v not in corners:
                    corners.append(v)
            if len(corners) >= 3:
                bm.faces.new(corners)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def fluted(rows, flutes, cx=0.0, cy=CY):
    """A sheet of revolution lining a wall, facing the axis: rows are (r, z, depth); every other
    vertex stands in by depth, so the sheet reads as tubes laid side by side."""
    sides = 2 * flutes
    bm = bmesh.new()
    rings = []
    for r, z, d in rows:
        rings.append([bm.verts.new((cx + (r - (d if j % 2 else 0.0)) * math.sin(TAU * j / sides),
                                    cy + (r - (d if j % 2 else 0.0)) * math.cos(TAU * j / sides), z)) for j in range(sides)])
    for low, high in zip(rings, rings[1:]):
        for j in range(sides):
            k = (j + 1) % sides
            f = bm.faces.new((low[j], low[k], high[k], high[j]))
            f.normal_update()
            c = f.calc_center_median()
            if f.normal.dot(Vector((cx - c.x, cy - c.y, 0.0))) < 0:
                f.normal_flip()
    return bm


def hexhead(at, normal, r, high=0.006, sink=0.003, turn=0.0):
    """A flat six-sided fastener head on a surface facing normal, its foot sunk into it."""
    n = Vector(normal).normalized()
    x = n.cross(Vector((0, 1, 0)) if abs(n.y) < 0.9 else Vector((1, 0, 0))).normalized()
    y = n.cross(x)
    p = Vector(at)
    bm = bmesh.new()
    ring = lambda h, k: [bm.verts.new(p + n * h + (x * math.cos(TAU * j / 6 + turn) + y * math.sin(TAU * j / 6 + turn)) * r * k) for j in range(6)]
    foot, top = ring(-sink, 1.0), ring(high, 0.86)
    for j in range(6):
        k = (j + 1) % 6
        bm.faces.new((foot[j], foot[k], top[k], top[j]))
    bm.faces.new(top)
    for f in bm.faces:                                                                 # the foot is sunk and left open: face every side outward
        f.normal_update()
        c = f.calc_center_median()
        if f.normal.dot(c - p) < 0:
            f.normal_flip()
    return bm


def slab(p0, p1, w, h, up=(0, 0, 1)):
    """A square-edged bar from p0 to p1, w across and h deep, its depth along up."""
    a, b = Vector(p0), Vector(p1)
    d = b - a
    bm = kit.box(w, d.length, h, bevel=0.0)
    u = Vector(up).normalized()
    y = d.normalized()
    z = (u - y * u.dot(y)).normalized()
    x = y.cross(z)
    bm.transform(Matrix((x, y, z)).transposed().to_4x4())
    return kit.move(bm, *((a + b) / 2))


def about_axis(bm, angle, cx, cy):
    """Turns a shape about an engine's axis (parallel to z through cx, cy) by angle, measured from
    the top toward port like every angle here."""
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(cx, cy, 0.0), matrix=Matrix.Rotation(-angle, 3, 'Z'))
    return bm


###############
# The ring engines
###############

NACELLE = [(0.0, -4.06), (0.50, -4.31), (0.55, -4.58), (0.55, -5.22),               # today's profile, its blunt nose inside the ring
           (0.515, FACE['z']), (0.40, -5.28), (0.0, -5.28)]                           # the rim sloping in under the ring; the back wall under the face
OUTER_CERAMIC = [(0.395, -5.28), (0.395, FACE['proud']), (0.437, FACE['proud'])]     # square inner wall to the channel, the outer side sloping into the rim
INNER_CERAMIC = [(0.315, -5.28), (0.315, FACE['proud']), (0.25, FACE['proud'])]      # square outer wall to the channel, sloping in to the magnet face
CHANNEL = [(0.31, FACE['floor']), (0.40, FACE['floor']), (0.355, -5.275)]            # the floor, 0.10 under the rings' tops
MAGNET = [(0.0, -5.29), (0.262, -5.37), (0.0, -5.37)]                                # the dark inner magnet face
POLE = [(0.07, -5.355), (0.07, -5.40), (0.022, -5.40)]                                # the flat round centre pole, its bore countersunk to the magnet face
TABS = {'r': 0.485, 'count': 6, 'wide': 0.075, 'deep': 0.06, 'proud': 0.022}
CATHODE = M.CATHODE


def ring_engine(stand, a):
    cx, cy, _ = M.around(a, M.RING_ENGINES['at'], 0.0)
    stand.add('body', 'steel', spin(NACELLE, 32, cx, cy), smooth=40)
    stand.add('body', 'ceramic', spin(OUTER_CERAMIC, 32, cx, cy), smooth=40)
    stand.add('body', 'ceramic', spin(INNER_CERAMIC, 32, cx, cy), smooth=40)
    stand.add('body', 'channel', spin(CHANNEL, 32, cx, cy), smooth=40)
    stand.add('body', 'graphite', spin(MAGNET, 24, cx, cy))
    out = Vector((math.sin(a), math.cos(a), 0.0))                                      # outboard: away from the spine
    side = out.cross(Vector((0, 0, 1)))
    steel, heads = [spin(POLE, 24, cx, cy)], []
    for k in range(4):                                                                 # the pole's screws round its bore
        t = a + TAU * (k + 0.5) / 4
        heads.append(hexhead((cx + 0.048 * math.sin(t), cy + 0.048 * math.cos(t), -5.40), (0, 0, -1), 0.0075, high=0.004, turn=t))
    z1 = -5.405                                                                        # the tabs' faces, 0.015 proud of the ceramic
    for k in range(TABS['count']):
        t = a + TAU * (k + 0.5) / TABS['count']
        tab = kit.box(TABS['wide'] * 0.6, 0.11, 0.06, at=(0.0, 0.465, -5.375), bevel=0.0)  # lapped over the rim and clamping the outer ring
        steel.append(about_axis(kit.move(tab, cx, cy, 0.0), t, cx, cy))
        p = Vector((cx + TABS['r'] * math.sin(t), cy + TABS['r'] * math.cos(t), z1))
        heads.append(hexhead(p, (0, 0, -1), 0.014, turn=t))
    c = Vector((cx, cy, 0.0)) + out * CATHODE['off']
    tube_r = 0.035                                                                     # slimmer than measures' 0.055: a slim tube, as frames 15 and 16 have it
    steel.append(spin([(tube_r, CATHODE['z0']), (tube_r, -5.335), (0.0, -5.335), (0.0, CATHODE['z0'])], 12, c.x, c.y))
    steel.append(slab(c - out * 0.05 + Vector((0, 0, -5.29)), c + out * 0.05 + Vector((0, 0, -5.29)), 0.10, 0.012, up=(0, 0, 1)))  # the keeper plate
    root = Vector((cx, cy, 0.0)) + out * 0.53                                          # the bracket: a forked arm off the rim's collar
    for s in (-1.0, 1.0):
        steel.append(slab(root + side * s * 0.03 + Vector((0, 0, -5.16)), c - out * 0.03 + side * s * 0.03 + Vector((0, 0, -5.22)), 0.012, 0.05, up=(0, 0, 1)))
    feed = kit.tube([root + Vector((0, 0, -4.90)), c - out * 0.02 + Vector((0, 0, -4.98)), c + Vector((0, 0, CATHODE['z0'] + 0.02))], 0.012, segments=8, steps=1)
    steel.append(feed)
    stand.add('body', 'steel', kit.join(*steel))
    tip = spin([(0.03, -5.33), (0.03, CATHODE['z1']), (0.012, CATHODE['z1'])], 12, c.x, c.y)  # the orifice tip, its bore countersunk
    stand.add('body', 'chrome', kit.join(tip, *heads))


###############
# The main engine
###############

def ro(z):
    """The bell's outer skin: radius 0.34 at z -6.30, 0.53 at -6.95, 0.70 at -7.55."""
    s = (-6.30 - z) / 1.25
    return 0.34 + 0.41 * s - 0.05 * s * s


def ri(z):
    """The bell's inside wall: the throat 0.31 at z -6.56 out to 0.667 at -7.555."""
    t = max(0.0, (-6.545 - z) / 1.01)
    return 0.31 + 0.357 * t ** 0.85


def main_engine(stand):
    def band(zc, half=0.016, rise=0.014):                                              # a stiffening band proud of the skirt, on today's drawn hoop
        return [(ro(zc + half + 0.012), zc + half + 0.012), (ro(zc) + rise, zc + half), (ro(zc) + rise, zc - half), (ro(zc - half - 0.012), zc - half - 0.012)]
    skin = ([(ro(-6.47), -6.47), (ro(-6.93), -6.93)] + band(-7.236)
            + [(ro(-7.49), -7.49), (0.722, -7.505),                                    # the exit ring, proud of the skirt
               (0.722, -7.582), (0.70, M.MAIN['lip']), (0.678, -7.592),               # rolled over at the lip
               (ri(-7.05) + 0.022, -7.05), (0.322, -6.53)])                            # the wall's inner face behind the tubes
    stand.add('body', 'heat', spin(skin, 40), smooth=30)                               # 'heat': the page carves it and lays bellSkin on it
    depth = lambda z, k: 0.035 * k * ri(z) / 0.667
    rows = [(ri(z), z, depth(z, k)) for z, k in ((-6.545, 0.7), (-7.05, 1.0), (-7.555, 0.0))]
    stand.add('body', 'bell_inside', fluted(rows, 32), smooth=60)                            # 32 tubes, throat to lip
    rivets = [hexhead((0.722 * math.sin(TAU * (j + 0.5) / 8), CY + 0.722 * math.cos(TAU * (j + 0.5) / 8), -7.566),
                      (math.sin(TAU * (j + 0.5) / 8), math.cos(TAU * (j + 0.5) / 8), 0.0), 0.009, high=0.004) for j in range(8)]
    stand.add('body', 'chrome', kit.join(*rivets))                                     # the exit ring's rivets
    plate = [(0.345, -6.49), (0.345, -6.545), (0.0, -6.56), (0.0, -6.49)]
    stand.add('body', 'bell_inside', spin(plate, 12))
    flange(stand)
    for x, y in M.MAIN['pipes']:
        pipe(stand, x, y)


def grown(s, k, u):
    p = shipkit.section_point(s, u)
    return Vector((s['cx'] + k * (p.x - s['cx']), s['cy'] + k * (p.y - s['cy']), 0.0))


def flange(stand):
    """The mounting flange: the spine's section grown 4.5 %, lapping its last 0.18 m and running
    0.09 aft of its end, 24 fasteners round it and 12 on its aft face, 8 gussets to the bell's
    collar; a dark bulkhead inside."""
    segs = 28
    end = M.STERN['mount']
    s = shipkit.station_at(M.STATIONS, end)
    rows = [(1.045, -6.22), (1.045, -6.47), (1.028, -6.49), (0.80, -6.49)]
    bm = bmesh.new()
    rings = [[bm.verts.new(grown(s, k, TAU * j / segs) + Vector((0, 0, z))) for j in range(segs)] for k, z in rows]
    for low, high in list(zip(rings, rings[1:])) + [(rings[-1], rings[0])]:
        for j in range(segs):
            q = (j + 1) % segs
            bm.faces.new((low[j], low[q], high[q], high[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    stand.add('body', 'alloy', bm, smooth=50)
    disc = bmesh.new()
    caps = [[disc.verts.new(grown(s, 0.84, TAU * j / 12) + Vector((0, 0, z))) for j in range(12)] for z in (-6.43, -6.455)]
    disc.faces.new(caps[0])
    disc.faces.new(caps[1])
    for j in range(12):
        q = (j + 1) % 12
        disc.faces.new((caps[0][j], caps[0][q], caps[1][q], caps[1][j]))
    bmesh.ops.recalc_face_normals(disc, faces=disc.faces)
    stand.add('body', 'graphite', disc)
    heads = []
    for j in range(14):                                                                # a close row on its aft face, every 26 degrees
        u = TAU * (j + 0.5) / 14
        heads.append(hexhead(grown(s, 0.925, u) + Vector((0, 0, -6.49)), (0, 0, -1), 0.014, turn=u))
    stand.add('body', 'chrome', kit.join(*heads))
    gussets = []
    for j in range(8):                                                                 # gussets from the flange's aft face to the collar
        u = TAU * (j + 0.5) / 8
        d = Vector((math.sin(u), math.cos(u), 0.0))
        c = Vector((0.0, CY, 0.0))
        p0 = c + d * (ro(-6.48) - 0.01) + Vector((0, 0, -6.48))                        # on the bell's collar
        p1 = grown(s, 0.86, u) + Vector((0, 0, -6.48))                                  # under the flange's aft face
        p2 = c + d * (ro(-6.64) - 0.006) + Vector((0, 0, -6.64))                        # down the bell's skin
        g = bmesh.new()
        vs = [g.verts.new(p) for p in (p2, p0, p1)]
        side = Vector((d.y, -d.x, 0.0)) * 0.006
        a = [g.verts.new(v.co + side) for v in vs]
        b = [g.verts.new(v.co - side) for v in vs]
        for v in vs:
            g.verts.remove(v)
        g.faces.new(a)
        g.faces.new(list(reversed(b)))
        for i in range(3):
            k = (i + 1) % 3
            g.faces.new((a[i], b[i], b[k], a[k]))
        bmesh.ops.recalc_face_normals(g, faces=g.faces)
        gussets.append(g)
    stand.add('body', 'alloy', kit.join(*gussets[::2]))                              # four of them: the budget


def pipe(stand, x, y):
    """A reaction-jet pipe: out of the boat-tail's flank, aft on two clamps and a bracket, a flared nozzle."""
    side = 1.0 if x > 0 else -1.0
    sx = lambda z: shipkit.station_at(M.STATIONS, z)['rx']
    r = M.PIPE['r']
    run = [(side * (sx(M.PIPE['from']) - 0.03), y, M.PIPE['from']), (side * (abs(x) - 0.015), y, -6.12), (x, y, -6.30), (x, y, -6.90)]
    stand.add('body', 'chrome', kit.tube(run, r, segments=8, steps=1))
    nozzle = [(r + 0.006, -6.875), (0.068, M.PIPE['to']), (r - 0.012, -6.89)]          # flared, its mouth countersunk
    stand.add('body', 'heat', spin(nozzle, 12, x, y))
    parts = []
    for zc in (-6.72,):                                                                # the clamp on the bracket
        parts.append(spin([(r - 0.004, zc + 0.022), (r + 0.013, zc), (r - 0.004, zc - 0.022)], 8, x, y))
    root = Vector((side * (sx(-6.36) - 0.02), y, -6.36))
    parts.append(slab(root, (x - side * (r + 0.008), y, -6.36), 0.03, 0.018, up=(0, 1, 0)))
    parts.append(slab((side * 0.86, y - 0.10, -6.47), (x, y - r - 0.008, -6.72), 0.022, 0.012, up=(1, 0, 0)))   # the bracket from the flange to the aft clamp
    stand.add('body', 'steel', kit.join(*parts))


def build(stand):
    for a in M.RING_ENGINES['angles']:
        ring_engine(stand, a)
    main_engine(stand)
