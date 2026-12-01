# Slave I's aft part: the ways in and the machinery. The boarding ramp resting on the deck
# between the tail's lobes (shell, kerbs, hinge; tread, grip bars and lamp lenses on its own node),
# the doorway at the fuselage's foot (bulkhead, arched hood, jambs with rams and status lamps, the
# header's lamp row), the sliding door leaf, the back face's engines (the ribbed slot, the two
# nozzles in one rimmed housing, the ringed dish, pipes, plates, the yellow hatch and the red
# recess) with their emitters on node 'flame', and the seismic-charge magazine in the port flank
# with its hinged cover.
# Frame (measures.py): +y up, the deck at y = 0, +x port; the broad end toward +z, the tip toward
# -z, z = M.z_at(u). The ship lies on its back face: the flat back plate at y = M.BASE 0.55 faces
# the deck, and everything on it here faces down (-y), no lower than y = 0.26.
# For the page:
# - the ramp's walked face is the plane y = M.tread(z) for |x| <= 0.62 from z = -2.1 to -8.5: the
#   tread sheet's top lies 4 mm over it, the grip bars at most 16 mm; node 'ramp_fittings' holds
#   the tread, the grips, the lamp strips and the 20 lenses (x = +/-0.75, 0.34 to 6.37 m down).
# - the ramp's underside, a clean 'body' panel 1.76 wide x 6.5 long, faces down-forward when stowed:
#   free for livery, its middle about (0, 0.90 + ..., -5.3) at rest, normal (0, -cos 17.35, sin 17.35).
# - the doorway's opening is |x| <= 0.85, y 2.0 to 4.1 at z = -2.1; nothing of this part lies in
#   M.TUNNEL but the door leaf (node 'door', 1.83 x 2.16 x 0.11 at z -2.02, slides up M.DOOR lift).
# - lamps: header row of five ('lamp_door') at y 4.136, z -2.56; six red status lamps on the jambs
#   at x +/-1.06, y 2.45 / 3.06 / 3.70, z -2.47; yellow disc at (0.35, 0.27, 3.67) facing down;
#   the red recess's two lamps at (-1.0 +/- 0.6, 0.30, 3.67); magazine lamps inside the pocket.
# - the burn's emitters (node 'flame', paint 'flame'): the slot's bed (stadium, half 2.22 x 0.36,
#   its face at y 0.34, z 5.1) and each nozzle's throat disc and inner cone (x +/-1.55, z 2.1, the
#   cone's tip at y 0.45).
# - the magazine's cover (node 'charge_cover', pivot M.BAY_HINGE) hangs shut over the mouth: its
#   outer face, 1.98 x 1.435 in 'cover', faces +x at x = M.BAY_X + 0.206, middle (y 5.61, z -5.9).
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

HINGE = Vector(M.RAMP['hinge'])                    # the ramp's hinge at the sill
DOWN = M.RAMP['down']                              # its slope at rest
LONG = M.RAMP['long']                              # its length down the slope: 6.705
HALF = M.RAMP['wide'] / 2                          # half its width: 1.0
THICK0, THICK1 = 0.12, 0.024                       # the shell's thickness at the hinge and the foot
DZ = M.DOOR['z']                                   # the doorway's station: z = -2.1
FACE = DZ + 0.02                                   # the bulkhead's face: z = -2.08
JAMB_Z = DZ - 0.34                                 # the jambs' front face: z = -2.44
Y = M.BASE                                         # the back plate's height: 0.55
LOW = 0.27                                         # the lowest lip on the back face
NZ = M.z_at(M.ENGINES['nozzles']['u'])             # the nozzles' z: 2.1
NX = M.ENGINES['nozzles']['x']                     # their x: +/-1.55
SZ = M.z_at(M.ENGINES['slot']['u'])                # the slot's z: 5.1
DISH_Z = M.z_at(M.ENGINES['fitting']['u'])         # the dish's z: 8.8
BX = M.BAY_X                                       # the magazine's mouth plane
BZ = M.z_at(M.CHARGE_BAY['u'])                     # the mouth's middle along z: -5.9
BY = M.CHARGE_BAY['y']                             # and up the flank: 5.6
MOUTH = (M.CHARGE_BAY['span'][0] / 2, M.CHARGE_BAY['span'][1] / 2)  # half the mouth along z, up y


###############
# Small shapes
###############

def solid_ring(outer, inner, y0, y1):
    """A closed ring standing from y0 to y1 between two loops of (x, z) points of the same count."""
    bm = bmesh.new()
    n = len(outer)
    ob = [bm.verts.new((p[0], y0, p[1])) for p in outer]
    ot = [bm.verts.new((p[0], y1, p[1])) for p in outer]
    ib = [bm.verts.new((p[0], y0, p[1])) for p in inner]
    it = [bm.verts.new((p[0], y1, p[1])) for p in inner]
    for j in range(n):
        k = (j + 1) % n
        bm.faces.new((ob[j], ob[k], ot[k], ot[j]))
        bm.faces.new((it[j], it[k], ib[k], ib[j]))
        bm.faces.new((ot[j], ot[k], it[k], it[j]))
        bm.faces.new((ib[j], ib[k], ob[k], ob[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def slab(loop, y0, y1):
    """A closed slab from y0 to y1 over a convex loop of (x, z) points."""
    bm = bmesh.new()
    lo = [bm.verts.new((p[0], y0, p[1])) for p in loop]
    hi = [bm.verts.new((p[0], y1, p[1])) for p in loop]
    n = len(loop)
    bm.faces.new(lo)
    bm.faces.new(hi)
    for j in range(n):
        k = (j + 1) % n
        bm.faces.new((lo[j], lo[k], hi[k], hi[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def stadium(half_long, half_wide, n=8, cx=0.0, cz=0.0):
    """A stadium in (x, z): long across x, round ends of n steps each."""
    pts = []
    straight = half_long - half_wide
    for end in (1, -1):
        for j in range(n + 1):
            a = -math.pi / 2 + math.pi * j / n
            pts.append((cx + end * (straight + half_wide * math.cos(a)), cz + end * half_wide * math.sin(a)))
    return pts


def rounded(hx, hz, r, n=3, cx=0.0, cz=0.0):
    """A rounded rectangle in (x, z), corners of radius r in n steps."""
    pts = []
    for sx, sz, a0 in ((1, 1, 0.0), (-1, 1, 90.0), (-1, -1, 180.0), (1, -1, 270.0)):
        for j in range(n + 1):
            a = math.radians(a0 + 90.0 * j / n)
            pts.append((cx + sx * (hx - r) + r * math.cos(a), cz + sz * (hz - r) + r * math.sin(a)))
    return pts


def disc(r, y0, y1, at, segments=16, bevel=0.0):
    """A short cylinder along y from y0 to y1 at (x, z)."""
    return kit.cylinder(r, abs(y1 - y0), at=(at[0], (y0 + y1) / 2, at[1]), segments=segments, bevel=bevel)


def lens(r, dome, segments=16):
    """A domed lens along +y: a flat foot at y = 0 rising dome at the middle."""
    return kit.lathe([(0.0, -0.004), (r, 0.0), (0.0, dome)], segments)


def cyl(r, h, at=(0, 0, 0), axis='y', segments=12):
    """A plain cylinder (no chamfer) for small round things: 4 * segments triangles."""
    bm = kit.lathe([(0.0, -h / 2), (r, -h / 2), (r, h / 2), (0.0, h / 2)], segments)
    if axis == 'x':
        kit.turn(bm, 'z', -90)
    elif axis == 'z':
        kit.turn(bm, 'x', 90)
    return kit.move(bm, *at)


def dome_lamp(r, at, axis, sign=1, segments=12):
    """A small domed lens facing along sign * axis, its foot at at."""
    bm = lens(r, r * 0.45, segments)
    if axis == 'x':
        kit.turn(bm, 'z', -90 * sign)
    elif axis == 'z':
        kit.turn(bm, 'x', 90 * sign)
    elif sign < 0:
        kit.turn(bm, 'x', 180)
    return kit.move(bm, *at)


def bar(x0, x1, y0, y1, z0, z1, bevel=0.0):
    return kit.box(abs(x1 - x0), abs(y1 - y0), abs(z1 - z0), at=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), bevel=bevel)


def both(make):
    """A shape and its mirror across x = 0, joined."""
    a, b = make(1), make(-1)
    return kit.join(a, b)


###############
# The ramp: built flat in its own frame (x across, y off the walked plane, -z down the plate from
# the hinge), then laid down the slope onto the hinge.
###############

def thick(s):
    return THICK0 + (THICK1 - THICK0) * min(1.0, max(0.0, s / LONG))


def to_ramp(bm):
    kit.turn(bm, 'x', -math.degrees(DOWN))
    return kit.move(bm, *HINGE)


def under(bm):
    """Hangs a shape built under y = 0 onto the shell's tapering underside."""
    for v in bm.verts:
        v.co.y -= thick(-v.co.z) - 0.002
    return bm


def ramp(stand):
    shell = kit.box(2 * HALF, 1.0, LONG, at=(0, -0.5, -LONG / 2), bevel=0.0)
    for v in shell.verts:                              # its top on the plane, its bottom tapering
        v.co.y = -0.002 if v.co.y > -0.5 else -0.002 - thick(-v.co.z)
    kit.bevel(shell, 0.012)
    lips = both(lambda sx: under(bar(sx * (HALF - 0.06), sx * HALF, -0.045, 0.004, -0.06, -LONG + 0.02)))
    ribs = kit.join(*[under(bar(-0.86, 0.86, -0.035, 0.004, -s - 0.05, -s + 0.05)) for s in (2.25, 4.45)])
    kerbs = both(lambda sx: kit.box(0.09, 0.07, LONG - 0.04, at=(sx * 0.955, 0.025, -LONG / 2), bevel=0.012))
    barrel = cyl(0.065, 1.9, at=(0, -0.075, -0.07), axis='x', segments=10)
    knuckles = kit.join(*[cyl(0.085, 0.16, at=(x, -0.075, -0.07), axis='x', segments=10) for x in (-0.78, -0.26, 0.26, 0.78)])
    stand.add('ramp', 'rim', to_ramp(kit.join(shell, lips, ribs)))
    stand.add('ramp', 'steel', to_ramp(kit.join(barrel, knuckles, kerbs)))
    panel = under(bar(-0.88, 0.88, -0.016, 0.004, -0.14, -LONG + 0.12))
    seams = []
    for z0, z1 in ((-0.17, -0.18), (-LONG + 0.15, -LONG + 0.16)):
        seams.append(under(bar(-0.85, 0.85, -0.019, -0.010, z0, z1)))
    for sx in (1, -1):
        seams.append(under(bar(sx * 0.845, sx * 0.852, -0.019, -0.010, -0.17, -LONG + 0.15)))
    stand.add('ramp', 'body', to_ramp(panel))
    stand.add('ramp', 'seam_body', to_ramp(kit.join(*seams)))


def ramp_fittings():
    tread = kit.box(1.30, 0.012, LONG - 0.16, at=(0, -0.002, -LONG / 2 - 0.02), bevel=0.003)
    grips = []
    for k in range(24):
        s = 0.27 + (6.4 - 0.27) * k / 23
        g = kit.extrude([(-0.035, 0.0), (-0.024, 0.014), (0.024, 0.014), (0.035, 0.0)], 1.22, bevel=0.0, plane='zy')
        kit.move(g, 0, 0.0, -s)                        # (z, y) outline pushed out along x
        grips.append(g)
    strips = both(lambda sx: kit.box(0.25, 0.02, LONG - 0.16, at=(sx * 0.745, -0.004, -LONG / 2 - 0.02), bevel=0.004))
    toe = kit.box(1.96, 0.03, 0.12, at=(0, 0.0, -LONG + 0.07))
    bezels, lenses = [], []
    for sx in (1, -1):
        for k in range(M.RAMP['lamps']):
            s = 0.34 + (6.37 - 0.34) * k / (M.RAMP['lamps'] - 1)
            bezels.append(kit.lathe([(0.0, -0.004), (0.088, -0.004), (0.074, 0.014), (0.0, 0.014)], 8))
            kit.move(bezels[-1], sx * 0.75, 0.0, -s)
            lenses.append(kit.move(lens(0.054, 0.01, 8), sx * 0.75, 0.014, -s))
    parts = {'tread': tread, 'edge': kit.join(*grips, toe), 'wing': strips, 'dark': kit.join(*bezels), 'lamp_ramp': kit.join(*lenses)}
    return parts


###############
# The doorway: bulkhead, hood, jambs, rams, lamps (node 'body')
###############

def tunnel_cut():
    t = M.TUNNEL
    return bar(-t['x'] - 0.003, t['x'] + 0.003, t['y'][0] - 0.003, t['y'][1] + 0.003, t['z'][0] - 0.003, t['z'][1] + 0.2)


def doorway(stand):
    out = [(2.34, 1.48), (2.05, 3.27), (1.61, 4.02), (1.16, 4.52), (0.74, 4.71)]
    outline = out + [(-x, y) for x, y in reversed(out)]
    bulk = kit.extrude(outline, 0.10, bevel=0.012, plane='xy', at=(0, 0, FACE + 0.05))
    bulk = kit.carve(bulk, tunnel_cut())
    rh, ry = 0.42, M.HOOD['y']
    arc = []
    for j in range(13):
        t = math.pi * j / 12
        arc.append((M.HOOD['r'][1] * math.cos(t), ry + M.HOOD['r'][1] * rh * math.sin(t)))
    for j in range(12, -1, -1):
        t = math.pi * j / 12
        arc.append((M.HOOD['r'][0] * math.cos(t), ry + M.HOOD['r'][0] * rh * math.sin(t)))
    z0, z1 = DZ + M.HOOD['deep'][0], DZ + M.HOOD['deep'][1]
    hood = kit.extrude(arc, z1 - z0, bevel=0.0, plane='xy', at=(0, 0, (z0 + z1) / 2))
    hood = kit.carve(hood, tunnel_cut())
    roll = kit.tube([(M.HOOD['r'][1] * math.cos(math.pi * j / 8) * 0.985, ry + M.HOOD['r'][1] * rh * math.sin(math.pi * j / 8) * 0.985, z0 + 0.02) for j in range(9)], 0.035, segments=6, steps=1)
    shoulders = both(lambda sx: kit.extrude([(sx * 1.13, 1.90), (sx * 1.48, 1.90), (sx * 1.70, 3.99), (sx * 1.13, 3.99)], 0.36, bevel=0.012, plane='xy', at=(0, 0, DZ - 0.17)))
    inner = both(lambda sx: bar(sx * 0.85, sx * 0.995, 1.90, 3.99, JAMB_Z, DZ - 0.005, bevel=0.012))
    channel = both(lambda sx: bar(sx * 1.0, sx * 1.135, 1.90, 3.99, DZ - 0.15, DZ + 0.04))
    header = bar(-0.62, 0.62, 4.02, 4.26, DZ - 0.42, DZ - 0.005, bevel=0.015)
    stand.add('body', 'housing', kit.join(bulk, hood, shoulders, inner, channel, header, roll))
    rails = both(lambda sx: bar(sx * 0.83, sx * 0.862, 1.95, 3.98, DZ - 0.17, DZ - 0.11))
    boxes = both(lambda sx: kit.join(*[bar(sx * 0.99, sx * 1.13, y - 0.07, y + 0.07, DZ - 0.37, DZ - 0.27) for y in (2.45, 3.06, 3.70)]))
    stand.add('body', 'dark', kit.join(rails, boxes))
    rams = both(lambda sx: kit.join(cyl(0.05, 0.62, at=(sx * 1.065, 2.53, DZ - 0.21), segments=10), cyl(0.062, 0.06, at=(sx * 1.065, 2.25, DZ - 0.21), segments=10)))
    rod = both(lambda sx: kit.join(cyl(0.024, 0.50, at=(sx * 1.065, 3.04, DZ - 0.21), segments=8), cyl(0.04, 0.05, at=(sx * 1.065, 3.24, DZ - 0.21), segments=8)))
    stand.add('body', 'edge', rams)
    stand.add('body', 'steel', rod)
    door_lamps = []
    for x in (-0.32, -0.16, 0.0, 0.16, 0.32):
        door_lamps.append(dome_lamp(0.047, (x, 4.136, DZ - 0.42), 'z', -1, segments=10))
    stand.add('body', 'lamp_door', kit.join(*door_lamps))
    reds = []
    for sx in (1, -1):
        for y in (2.45, 3.06, 3.70):
            reds.append(dome_lamp(0.039, (sx * 1.06, y, DZ - 0.37), 'z', -1, segments=10))
    stand.add('body', 'lamp_red', kit.join(*reds))


def door(stand):
    cz = DZ + 0.08                                     # the leaf's middle: z = -2.02
    front = cz - 0.055
    leaf = bar(-0.915, 0.915, 2.0, 4.16, cz - 0.055, cz + 0.055, bevel=0.012)
    spine = bar(-0.07, 0.07, 2.02, 4.14, front - 0.025, front + 0.01, bevel=0.008)
    lip = kit.join(bar(-0.915, 0.915, 2.0, 2.05, front - 0.015, front + 0.01),
                   bar(-0.915, 0.915, 4.11, 4.16, front - 0.015, front + 0.01),
                   bar(-0.915, -0.865, 2.05, 4.11, front - 0.015, front + 0.01),
                   bar(0.865, 0.915, 2.05, 4.11, front - 0.015, front + 0.01))
    stand.add('door', 'dark', kit.join(leaf, spine, lip))
    panels, slats = [], []
    for x in (-0.44, 0.44):
        for y in (2.56, 3.60):
            panels.append(bar(x - 0.34, x + 0.34, y - 0.43, y + 0.43, front - 0.012, front + 0.01))
            for k in range(3):
                yy = y - 0.24 + 0.24 * k
                s = bar(x - 0.27, x + 0.27, yy - 0.025, yy + 0.025, front - 0.024, front - 0.006, bevel=0.0)
                kit.turn(s, 'x', 30, about=(x, yy, front - 0.015))
                slats.append(s)
    stand.add('door', 'wing', kit.join(*panels))
    stand.add('door', 'grille', kit.join(*slats))


###############
# The back face: slot, nozzles, dish and the rest (node 'body', emitters on 'flame')
###############

def engines(stand):
    sh, sw = M.ENGINES['slot']['half'], M.ENGINES['slot']['wide'] / 2
    cowl = solid_ring(stadium(sh + 0.14, sw + 0.14, 5, cz=SZ), stadium(sh, sw, 5, cz=SZ), 0.31, Y + 0.05)
    lip = solid_ring(stadium(sh + 0.10, sw + 0.10, 5, cz=SZ), stadium(sh + 0.01, sw + 0.01, 5, cz=SZ), LOW, 0.315)
    ribs = []
    for k in range(25):
        x = -12 * 0.165 + 0.165 * k
        over = max(0.0, abs(x) - (sh - sw))
        hz = math.sqrt(max(0.0, sw * sw - over * over)) - 0.01
        ribs.append(bar(x - 0.022, x + 0.022, 0.30, 0.40, SZ - hz, SZ + hz))
    bed = slab(stadium(sh - 0.005, sw - 0.005, 5, cz=SZ), 0.34, 0.40)
    stand.add('flame', 'flame', bed)
    # the nozzles' one housing: a raised rim round a recess, the bells sunk up into the body
    rim = solid_ring(rounded(2.55, 1.12, 0.5, 3, cz=NZ), rounded(2.43, 1.0, 0.4, 3, cz=NZ), 0.30, Y + 0.05)
    bells, liners, throats, flames = [], [], [], []
    for sx in (1, -1):
        x = sx * NX
        bell = kit.lathe([(0.75, LOW), (0.82, LOW + 0.015), (0.80, Y + 0.08)], 32, closed=True)
        bells.append(kit.move(bell, x, 0, NZ))
        prof = [(0.752, LOW + 0.01), (0.76, Y + 0.03), (0.40, Y + 0.03)]
        liners.append(kit.move(kit.lathe(prof, 32, closed=True), x, 0, NZ))
        throats.append(kit.move(kit.lathe([(0.60, 0.50), (0.70, 0.50), (0.66, 0.56)], 16, closed=True), x, 0, NZ))
        flames.append(kit.move(kit.lathe([(0.0, 0.45), (0.31, 0.76), (0.0, 0.78)], 24), x, 0, NZ))
    stand.add('flame', 'flame', kit.join(*flames))
    # the dish at the broad end
    dish = kit.move(kit.lathe([(0.0, 0.36), (1.0, 0.36), (1.0, 0.31), (1.12, 0.30), (1.14, Y + 0.05), (0.0, Y + 0.05)], 24, closed=False), 0, 0, DISH_Z)
    ring = kit.move(kit.lathe([(0.52, 0.37), (0.57, 0.31), (0.62, 0.37)], 24, closed=True), 0, 0, DISH_Z)
    hub = cyl(0.26, 0.10, at=(0.0, 0.33, DISH_Z), segments=16)
    cross = bar(-1.08, 1.08, 0.295, 0.37, DISH_Z - 0.07, DISH_Z + 0.07, bevel=0.012)
    # the rest: plates, columns, the hatch and the red recess, pipes, the spine, ticks
    plates = [bar(-0.9, 0.9, 0.50, 0.57, 6.2, 7.4, bevel=0.012), bar(-3.6, -2.75, 0.50, 0.57, 3.4, 6.6, bevel=0.012),
              bar(2.75, 3.6, 0.50, 0.57, 3.4, 6.6, bevel=0.012)]
    spine = [bar(-0.55, 0.55, 0.48, 0.57, -0.2, 0.95, bevel=0.012), bar(-0.42, 0.42, 0.50, 0.57, -1.5, -0.15, bevel=0.012)]
    columns = []
    for sx in (1, -1):
        columns.append(cyl(0.16, Y + 0.03 - 0.34, at=(sx * 2.45 * 1.05, (0.34 + Y + 0.03) / 2, NZ), segments=10))
    bands = [cyl(0.175, 0.025, at=(sx * 2.45 * 1.05, y, NZ), segments=10) for sx in (1, -1) for y in (0.37, 0.46)]
    hatch_ring = kit.move(kit.lathe([(0.17, 0.28), (0.25, 0.28), (0.25, Y + 0.03), (0.17, Y + 0.03)], 10, closed=True), 0.35, 0, 3.67)
    yellow = cyl(0.16, 0.06, at=(0.35, 0.30, 3.67), segments=16)
    recess_rim = solid_ring(rounded(0.925 + 0.06, 0.36 + 0.06, 0.08, 2, cx=-1.1, cz=3.67), rounded(0.925, 0.36, 0.05, 2, cx=-1.1, cz=3.67), 0.32, Y + 0.03)
    recess = slab(rounded(0.93, 0.365, 0.05, 2, cx=-1.1, cz=3.67), 0.42, Y + 0.02)
    red = [dome_lamp(0.06, (-1.1 + d, 0.425, 3.67), 'y', -1) for d in (-0.55, 0.55)]
    pipes, clamps = [], []
    for sx in (1, -1):
        for off, r in ((0.0, 0.075), (0.2, 0.06)):
            pts = [(sx * (0.55 + off), 0.49, DISH_Z - 1.0 - off), (sx * (2.62 + off), 0.49, 5.3), (sx * (2.0 + off * 0.5), 0.49, 3.15)]
            run = shipkit.pipe_run(pts, r, clamp_every=6.0, segments=6, steps=2)
            pipes.append(run['pipe'])
            clamps.append(run['clamps'])
    ticks = []
    for k in range(6):
        for sx in (1, -1):
            ticks.append(bar(sx * (3.2 + 0.1 * (k % 2)), sx * (3.32 + 0.1 * (k % 2)), 0.535, 0.56, 7.1 - 0.16 * k, 7.16 - 0.16 * k))
    stand.add('body', 'back', kit.join(cowl, *bells, dish, hatch_ring, recess_rim))
    stand.add('body', 'steel', kit.join(lip, rim, *ribs, *throats, ring, hub, *pipes))
    stand.add('body', 'soot', kit.join(*liners))
    stand.add('body', 'edge', kit.join(cross, *columns, *clamps))
    stand.add('body', 'grille', kit.join(*bands))
    stand.add('body', 'wing', kit.join(*plates, *spine))
    stand.add('body', 'lamp_yellow', yellow)
    stand.add('body', 'bay', recess)
    stand.add('body', 'lamp_red', kit.join(*red))
    stand.add('body', 'rim', kit.join(*ticks))


###############
# The magazine in the port flank and its cover
###############

def magazine(stand):
    mz, my = MOUTH
    depth = M.CHARGE_BAY['depth']
    back = BX - depth
    f = 0.10

    def yz_ring(hz_o, hy_o, hz_i, hy_i, x0, x1):
        bm = solid_ring(rounded(hy_o, hz_o, 0.06, 2, cx=BY, cz=BZ), rounded(hy_i, hz_i, 0.02, 2, cx=BY, cz=BZ), 0.0, 1.0)
        for v in bm.verts:                             # built in (y, z) as (x, z), then stood on the flank
            v.co.y, v.co.x = v.co.x, x0 + (x1 - x0) * v.co.y
        bmesh.ops.reverse_faces(bm, faces=bm.faces)    # the swap of axes is a mirror: turn the faces back out
        return bm
    frame = kit.join(yz_ring(mz + f, my + f, mz + 0.04, my + 0.04, BX - 0.06, BX + 0.12),
                     yz_ring(mz + 0.045, my + 0.045, mz, my, BX - 0.06, BX + 0.07))
    walls = [bar(back - 0.05, BX + 0.01, BY + my - 0.01, BY + my + 0.05, BZ - mz - 0.05, BZ + mz + 0.05),
             bar(back - 0.05, BX + 0.01, BY - my - 0.05, BY - my + 0.01, BZ - mz - 0.05, BZ + mz + 0.05),
             bar(back - 0.05, back + 0.01, BY - my, BY + my, BZ - mz - 0.05, BZ + mz + 0.05),
             bar(back - 0.05, BX + 0.01, BY - my, BY + my, BZ - mz - 0.05, BZ - mz + 0.01),
             bar(back - 0.05, BX + 0.01, BY - my, BY + my, BZ + mz - 0.01, BZ + mz + 0.05)]
    ribs = [bar(back, back + 0.05, BY - my, BY + my, z - 0.03, z + 0.03) for z in (BZ - 0.75, BZ - 0.25, BZ + 0.25, BZ + 0.75)]
    drums, bands, lamps = [], [], []
    for row in (-0.39, 0.39):
        for dz in (-0.45, 0.45):
            c = (BX - 0.45, BY + row, BZ + dz)
            drums.append(cyl(0.177, 0.42, at=c, axis='x', segments=16))
            for dx in (-0.12, 0.12):
                bands.append(cyl(0.188, 0.035, at=(c[0] + dx, c[1], c[2]), axis='x', segments=12))
            lamps.append(dome_lamp(0.03, (BX - 0.22, BY + row, BZ + dz * 0.45), 'x', 1, segments=6))
    rails = [bar(back + 0.01, BX - 0.06, BY + row - 0.205, BY + row - 0.165, BZ + dz - 0.12, BZ + dz + 0.12) for row in (-0.39, 0.39) for dz in (-0.45, 0.45)]
    tubes = [cyl(0.05, 2 * mz - 0.04, at=(back + 0.12, BY + yy, BZ), axis='z', segments=10) for yy in (-0.58, 0.58)]
    lamps += [dome_lamp(0.03, (BX - 0.10, BY + my - 0.01, BZ + dz), 'y', -1, segments=6) for dz in (-0.6, 0.0, 0.6)]
    boss = cyl(0.35, 0.13, at=(BX + 0.02, 6.63, -6.96), axis='x', segments=24)
    stand.add('body', 'wing', frame)
    stand.add('body', 'bay', kit.join(*walls, *ribs, *drums))
    stand.add('body', 'edge', kit.join(*bands, *rails, *tubes))
    stand.add('body', 'lamp_red', kit.join(*lamps))
    stand.add('body', 'gunmetal', boss)
    hx, hy, hz = M.BAY_HINGE
    x0 = BX + 0.14
    cover = bar(x0, x0 + 0.066, hy - 1.435, hy, BZ - 0.99, BZ + 0.99, bevel=0.022)
    knuckles = [cyl(0.05, 0.30, at=(hx, hy, BZ + dz), axis='z', segments=10) for dz in (-0.62, 0.62)]
    leaves = [bar(hx - 0.02, x0 + 0.03, hy - 0.10, hy + 0.01, BZ + dz - 0.13, BZ + dz + 0.13) for dz in (-0.62, 0.62)]
    latch = kit.join(bar(x0 + 0.04, x0 + 0.10, hy - 1.43, hy - 1.33, BZ - 0.12, BZ + 0.12, bevel=0.01),
                     cyl(0.02, 0.18, at=(x0 + 0.095, hy - 1.38, BZ), axis='z', segments=8))
    stiff = [bar(BX - 0.03, x0 + 0.005, BY + yy - 0.03, BY + yy + 0.03, BZ - mz + 0.08, BZ + mz - 0.08, bevel=0.006) for yy in (-0.32, 0.28)]
    stand.add('charge_cover', 'cover', cover)
    stand.add('charge_cover', 'steel', kit.join(*knuckles, *leaves, latch))
    stand.add('charge_cover', 'edge', kit.join(*stiff))


def build(stand):
    ramp(stand)
    fit = ramp_fittings()
    for bm in fit.values():
        to_ramp(bm)
    stand.add('ramp_fittings', {k: k for k in fit}, fit)
    doorway(stand)
    door(stand)
    engines(stand)
    magazine(stand)
