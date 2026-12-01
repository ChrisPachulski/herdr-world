# The Twinhull's drives and landing gear, modelled in Blender: build(stand) for build.py.
#
# Frame: the contract's (metres, +z the nose, +y up, the deck at y = 0, +x port). Built in ship
# coordinates on each node; the port side is built and mirrored across x = 0 for starboard.
#
# What it builds:
#   body      the two hull drives boat-tailing each transom (collar, flange, cowl, band, a petal
#             nozzle round a dark liner running in to a throat, a curved exhaust shield on four
#             stand-offs) and the two bridge drives on airfoil pylons over the roof (rounded intake
#             lip, duct, dark fan face with blades and a spinner, cowl, band, petal nozzle, a
#             chamfered heat plate on the roof under each).
#   gear_*    each leg standing from the roof of its well: sleeve with gland collar, chrome piston,
#             forked torque links with pins, drag brace and side stay with end fittings, axle
#             beam, two rounded tyres with dished hubs, a bolt circle and caps, a brake line.
#   door_*    each gear door at rest, hanging open from its hinge on the well's long edge.
#
# For the page:
#   - No face here carries livery.
#   - Hull drive exits: middle (+-3.8, 2.55, -9.9), facing aft; clear within r 0.60 from z -9.95 to
#     -9.90 for the page's disc (r 0.59 at z -9.92). Nothing aft of z -10.1.
#   - Bridge drive exits: middle (+-1.35, 6.45, -6.4), facing aft; clear within r 0.35 from z -6.45
#     to -6.40 for the page's disc (r 0.344). Intakes face forward at z -3.9.
#   - Legs pivot at M.LEGS; doors hinge about z at M.DOORS and shut by -side * 99.2 degrees.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

SEG_HULL = 28                                                       # sides round of the hull drives
SEG_BRIDGE = 16                                                     # sides round of the bridge drives
SEG_TYRE = 20                                                       # smooth-shaded, the tyres read round (24 is over the share)
SEG_HUB = 10                                                        # its rim hides inside the tyre's bead
OPEN = math.radians(M.DOOR_OPEN)


def capped(bm):
    """Closes the open ends of a part-turned lathe and points every face outward."""
    bmesh.ops.holes_fill(bm, edges=bm.edges[:], sides=0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def revz(profile, cx, cy, segs, start=0.0, sweep=kit.TAU, closed=False):
    """A profile of (r, z) turned round the line along z through (cx, cy); a = 0 is underneath."""
    bm = kit.lathe(profile, segs, start, sweep, closed)
    kit.turn(bm, 'x', 90)
    return kit.move(bm, cx, cy, 0.0)


def revx(profile, at, segs):
    """A profile of (r, x off at) turned round the line along x through at."""
    bm = kit.lathe(profile, segs)
    kit.turn(bm, 'z', -90)
    return kit.move(bm, *at)


def prism(r, h, sides, at, axis='z'):
    """A plain prism (bolt head, hinge knuckle): sides round, h long along axis, centred on at."""
    bm = kit.lathe([(0, -h / 2), (r, -h / 2), (r, h / 2), (0, h / 2)], sides)
    if axis == 'z':
        kit.turn(bm, 'x', 90)
    elif axis == 'x':
        kit.turn(bm, 'z', -90)
    return kit.move(bm, *at)


def rod(p0, p1, r, sides=8):
    """A plain rod of sides from p0 to p1."""
    a, b = Vector(p0), Vector(p1)
    bm = kit.lathe([(0, -0.5), (r, -0.5), (r, 0.5), (0, 0.5)], sides)
    kit.scale(bm, 1, (b - a).length, 1)
    shipkit.along(bm, b - a)
    return kit.move(bm, *((a + b) / 2))


def plain_box(w, h, d, at):
    return kit.box(w, h, d, at=at, bevel=0.0)


def nozzle(cx, cy, ze, s, segs, petal_segs):
    """The closed petal nozzle at exit ze, scaled by s from the hull drive's: a liner with a lip
    running in 0.6 * s to a throat and a dark centre cone, twelve overlapping petals outside it."""
    liner = [(0.606, -0.05), (0.62, -0.05), (0.70, 0.62), (0.0, 0.62), (0.0, 0.46),
             (0.40, 0.56), (0.601, 0.0)]
    shroud = revz([(r * s, ze + dz * s) for r, dz in liner], cx, cy, segs, closed=True)
    petals = []
    for i in range(12):
        o = 0.007 * (i % 2)                                         # odd petals lap over the even
        r0 = 0.626 + o
        r1 = 0.665 + o
        prof = [(r0 * s, ze - 0.048 * s), ((r0 + 0.012) * s, ze - 0.048 * s),
                ((r1 + 0.012) * s, ze + 0.30 * s), (r1 * s, ze + 0.30 * s)]
        span = math.radians(30 + 4 + 2 * (i % 2))
        petals.append(capped(revz(prof, cx, cy, petal_segs, start=math.radians(30 * i) - span / 2, sweep=span, closed=True)))
    return {'shroud': shroud, 'petal': kit.join(*petals)}


def hull_drive(cx):
    cy, ze = M.DRIVE_HULL['at'][1], M.DRIVE_HULL['at'][2]
    out = {}
    cowl = revz([(0.66, -9.64), (0.73, -9.64), (0.756, -8.62), (0.772, -8.62), (0.815, -8.42),
                 (0.89, -8.14), (0.66, -8.14)], cx, cy, SEG_HULL, closed=True)
    band = revz([(0.742, -8.992), (0.775, -8.95), (0.742, -8.908)], cx, cy, SEG_HULL, closed=True)  # facets on the cowl's, foot sunk
    z0 = M.STERN + 0.012                                            # the flange sunk 12 mm into the transom
    ring = revz([(0.875, z0), (0.875, z0 - 0.045), (0.97, z0 - 0.04), (0.98, z0)], cx, cy, 24, closed=True)
    heads = [prism(0.017, 0.02, 4, (cx + math.sin(a) * 0.93, cy + math.cos(a) * 0.93, z0 - 0.045), 'z')
             for a in (kit.TAU * (k + 0.5) / 6 for k in range(6))]
    ring = kit.join(ring, *heads)
    noz = nozzle(cx, cy, ze, 1.0, SEG_HULL, 2)
    span = math.radians(153)
    shield = capped(revz([(0.95, -8.9), (0.976, -8.918), (0.91, -10.05), (0.893, -10.086), (0.874, -10.062)],
                         cx, cy, 20, start=math.pi - span / 2, sweep=span, closed=True))  # a rolled lip aft
    feet, bolts = [], []
    for z, r in ((-9.08, 0.946), (-9.72, 0.913)):
        for a in (-52, 52):
            # a tapered web bracket from a foot on the cowl up under the shield, a bolt through its foot
            rc = 0.744 - 0.024 * (-8.62 - z) / 1.02 - 0.01
            web = kit.extrude([(-0.07, rc), (0.07, rc), (0.03, r + 0.01), (-0.03, r + 0.01)], 0.028, bevel=0.0)
            foot = plain_box(0.05, 0.016, 0.15, (0, rc + 0.014, 0))
            bolts.append(prism(0.012, 0.012, 3, (0.0, rc + 0.026, 0.0), 'y'))
            for bm in (web, foot, bolts[-1]):
                kit.turn(bm, 'z', -a)
                kit.move(bm, cx, cy, z)
            feet += [web, foot]
    out['cowl'] = [cowl]
    out['trim'] = [band, ring]
    out['shroud'] = [noz['shroud']]
    out['petal'] = [noz['petal']]
    out['shield'] = [shield, kit.join(*feet)]
    out['chrome'] = [kit.join(*bolts)]
    return out


def airfoil(chord, thick, n=7):
    """A symmetric section, leading edge at 0, trailing at -chord along z: [(x, z)] round it."""
    pts = []
    for k in range(n + 1):
        u = (1 - math.cos(math.pi * k / n)) / 2
        t = 5 * thick * (0.2969 * math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4)
        pts.append((t, -u * chord))
    top = pts[:-1]
    return top + [(-x, z) for x, z in reversed(pts[1:])]


def pylon(cx):
    """The strut from the roof into the nacelle's belly, flaring into fillets at both ends."""
    (r_le, r_te), (t_le, t_te) = M.PYLON['root'], M.PYLON['top']
    rows = [(M.ROOF + M.ROOF_PLATE - 0.03, 1.45), (M.ROOF + 0.14, 1.0), (6.08, 1.0), (6.22, 1.4)]
    bm = bmesh.new()
    rings = []
    for y, grow in rows:
        f = (y - M.ROOF) / (6.2 - M.ROOF)
        le = r_le + (t_le - r_le) * f
        te = r_te + (t_te - r_te) * f
        chord = (le - te) * (1 + (grow - 1) * 0.25)
        mid = (le + te) / 2
        sec = airfoil(chord, M.PYLON['thick'] * grow / chord)
        rings.append([bm.verts.new((cx + x, y, mid + chord / 2 + z)) for x, z in sec])
    for a, b in zip(rings, rings[1:]):
        n = len(a)
        for j in range(n):
            bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def bridge_drive(cx):
    cy, ze = M.DRIVE_BRIDGE['at'][1], M.DRIVE_BRIDGE['at'][2]
    s = M.DRIVE_BRIDGE['r'] / M.DRIVE_HULL['r']
    zi = ze + M.DRIVE_BRIDGE['long']
    out = {}
    shell = revz([(0.395, ze + 0.12), (0.428, ze + 0.12), (0.44, zi - 0.10), (0.425, zi - 0.01),
                  (0.385, zi - 0.005), (0.36, zi - 0.06), (0.36, zi - 0.26), (0.395, zi - 0.26)],
                 cx, cy, SEG_BRIDGE, closed=True)
    band = revz([(0.428, zi - 1.31), (0.446, zi - 1.26), (0.428, zi - 1.21)], cx, cy, 12, closed=True)
    face = revz([(0, zi - 0.29), (0.37, zi - 0.29), (0.37, zi - 0.25), (0, zi - 0.25)], cx, cy, SEG_BRIDGE)
    spin = revz([(0, zi - 0.26), (0.10, zi - 0.26), (0.07, zi - 0.14), (0, zi - 0.085)], cx, cy, 10)
    blades = []
    for k in range(6):
        b = plain_box(0.26, 0.035, 0.016, (0, 0, 0))
        kit.turn(b, 'x', 30)
        kit.move(b, 0.225, 0, 0)
        kit.turn(b, 'z', 60 * k)
        blades.append(kit.move(b, cx, cy, zi - 0.245))
    noz = nozzle(cx, cy, ze, s, SEG_BRIDGE, 1)
    c, hw, hl = 0.03, 0.32, 0.48                                    # the heat plate: corners chamfered in plan
    plate = kit.extrude([(-hw + c, -hl), (hw - c, -hl), (hw, -hl + c), (hw, hl - c), (hw - c, hl), (-hw + c, hl),
                         (-hw, hl - c), (-hw, -hl + c)], 0.024, bevel=0.0, plane='xz',
                        at=(cx, M.ROOF + M.ROOF_PLATE + 0.006, -6.10))
    out['cowl'] = [shell, pylon(cx)]
    out['trim'] = [band, face, kit.join(*blades)]
    out['chrome'] = [spin]
    out['shroud'] = [noz['shroud']]
    out['petal'] = [noz['petal']]
    out['shield'] = [plate]
    return out


def leg(x, z):
    """One leg in ship coordinates under the pivot (x, GEAR_TOP, z): {paint: [bmesh]}."""
    top = M.GEAR_TOP
    ay = M.TYRE['r']
    out = {'strut': [], 'chrome': [], 'trim': [], 'tyre': []}
    sleeve = kit.lathe([(0, 0.68), (0.13, 0.68), (0.152, 0.73), (0.13, 0.75), (0.13, top + 0.05),
                        (0, top + 0.05)], 10)
    out['strut'].append(kit.move(sleeve, x, 0, z))
    out['chrome'].append(prism(0.08, 0.62, 8, (x, 0.40 + 0.31, z), 'y'))
    # the fork at the piston's foot and the axle beam through it
    out['strut'].append(plain_box(0.20, 0.13, 0.17, (x, ay + 0.03, z)))
    out['trim'].append(prism(0.045, 0.76, 6, (x, ay, z), 'x'))
    # torque links forward: two arms meeting at a knee, pinned at the sleeve's collar and the fork
    upper = kit.extrude([(0.10, 0.73), (0.13, 0.70), (0.27, 0.56), (0.24, 0.53), (0.10, 0.66)], 0.05, bevel=0.0)
    lower = kit.extrude([(0.24, 0.56), (0.27, 0.53), (0.13, 0.42), (0.08, 0.42), (0.08, 0.47)], 0.05, bevel=0.0)
    out['strut'].append(kit.move(kit.join(upper, lower), x, 0, z))
    for py, pz in ((0.70, z + 0.115), (0.545, z + 0.255), (0.445, z + 0.10)):
        out['chrome'].append(prism(0.018, 0.08, 3, (x, py, pz), 'x'))
    # drag brace aft from the well's roof to the sleeve's foot, side stay forward, each with lugs
    for p0, p1, r in (((x, top, z - 0.72), (x, 0.80, z - 0.14), 0.055),
                      ((x, top, z + 0.70), (x, 0.95, z + 0.13), 0.035)):
        a, b = Vector(p0), Vector(p1)
        d = (b - a).normalized()
        out['strut'].append(rod(a, b, r, 6))
        for e in (a + d * 0.09, b - d * 0.04):                      # clevis fittings at the well and the sleeve
            out['trim'].append(plain_box(r * 2.6, r * 2.2, r * 2.6, tuple(e)))
    # two tyres and their hubs
    # bead, sidewall, shoulder, tread edge, across the tread and back: smooth-shaded the shoulder rolls
    tyre = [(0.205, -0.098), (0.312, -0.121), (0.340, -0.072), (0.340, 0.072), (0.312, 0.121), (0.205, 0.098)]
    hub = [(0, -0.112), (0.15, -0.078), (0.224, -0.094), (0.224, 0.094), (0, 0.1)]
    for side in (1, -1):
        wx = x + side * M.TYRE['off']
        tyre_bm = kit.lathe(tyre, SEG_TYRE)                         # its bore is shut by the hub inside the beads
        kit.turn(tyre_bm, 'z', -90)
        kit.move(tyre_bm, wx, ay, z)
        for v in tyre_bm.verts:
            if v.co.y < 0.006:
                v.co.y = -0.004                                     # the flat where she stands, 1 cm
        out['tyre'].append(tyre_bm)
        hb = revx(hub, (0, 0, 0), SEG_HUB)
        if side < 0:
            kit.mirror(hb, 'x')                                     # the dish faces outboard
        out['strut'].append(kit.move(hb, wx, ay, z))
        bolts = []
        for k in range(8):
            a = kit.TAU * k / 8
            nut = kit.lathe([(0, 0.0), (0.016, 0.0), (0, 0.02)], 3)
            kit.turn(nut, 'z', -90 * side)
            bolts.append(kit.move(nut, wx + side * 0.080, ay + math.cos(a) * 0.072, z + math.sin(a) * 0.072))
        out['chrome'].append(kit.join(*bolts))
    # the brake line down the sleeve's outboard side to the hub
    line = kit.tube([(x + 0.135, top - 0.05, z - 0.02), (x + 0.135, 0.85, z - 0.03),
                     (x + 0.12, 0.55, z - 0.07), (x + 0.10, ay + 0.06, z - 0.08)], 0.009, segments=3, steps=2)
    out['trim'].append(line)
    return out


def door(hinge, side, x_leg):
    """A gear door at rest: hanging from its hinge, its foot DOOR_OPEN further from the leg."""
    hx, hy, hz = hinge
    L, H, T = M.WELL_GEAR[1] - 0.04, M.DOOR_HIGH, 0.025
    outer = plain_box(T / 2, H, L, (side * T / 4, -H / 2, 0))       # away from the leg
    # the inner skin pressed into a frame: a rim along the top and the foot, a shallow panel between
    u = -side
    sec = [(0.0, -0.01), (u * 0.024, -0.01), (u * 0.024, -0.045), (u * 0.012, -0.06), (u * 0.012, -H + 0.06),
           (u * 0.024, -H + 0.045), (u * 0.024, -H), (0.0, -H)]
    inner = kit.extrude(sec, L - 0.004, bevel=0.0, plane='xy')
    # two gooseneck arms from the well's edge to the door's frame, knuckles on the hinge line
    arms = []
    for dz in (-0.5, 0.5):
        arm = kit.extrude([(u * 0.0, 0.03), (u * 0.06, 0.0), (u * 0.05, -0.10), (u * 0.024, -0.06)], 0.028,
                          bevel=0.0, plane='xy')
        arms.append(kit.move(arm, 0, 0, dz))
    knuckles = [prism(0.02, 0.10, 3, (0, 0.0, dz), 'z') for dz in (-0.5, 0.0, 0.5)]
    parts = {'boot': outer, 'gearbay': inner, 'trim': kit.join(*knuckles, *arms)}
    for bm in parts.values():
        kit.turn(bm, 'z', math.degrees(side * OPEN))                # foot swings away from the leg
        kit.move(bm, hx, hy, hz)
    return {paint: [bm] for paint, bm in parts.items()}


def mirrored(group):
    return {paint: [kit.mirror(bm.copy(), 'x') for bm in bms] for paint, bms in group.items()}


def put(stand, node, group):
    for paint, bms in group.items():
        for bm in bms:
            stand.add(node, paint, bm, smooth=60 if paint == 'tyre' else 35)


def build(stand):
    for make, cx in ((hull_drive, M.HULL_X), (bridge_drive, M.DRIVE_BRIDGE['at'][0])):
        g = make(cx)
        put(stand, 'body', mirrored(g))
        put(stand, 'body', g)
    for name, (x, y, z) in M.LEGS.items():
        put(stand, name, leg(x, z))
    for name, (hinge, side) in M.DOORS.items():
        x_leg = hinge[0] - side * M.WELL_GEAR[0] / 2
        put(stand, name, door(hinge, side, x_leg))
