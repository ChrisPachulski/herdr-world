# The TIE Fighter's boarding arm (nodes 'arm' and 'seal'): the lighter tube that telescopes out of
# the gantry's fixed housing over the ball, its rounded closed head, and the seal ring under the
# hole in its floor. Ground equipment of the owner's own design, dressed as Imperial structure.
#
# Frame: measures.py's (metres, +z the nose, +y up, deck at y = 0, +x the ship's port). Built AT
# REST, drawn back into the housing: z -3.85 (open after end) to -1.55 (the head's front face),
# centred on x = 0, floor underside at ARM['base'] (5.687), inner floor at DECK, roof at base + 2.18.
# The page slides 'arm' +ARM_BACK along z and 'seal' (its child) SEAL['drop'] along y.
# Along the nesting run (z -3.85 to -1.70) nothing stands more than 1 cm outside the 1.08 x 2.18
# section; only the head's collar (z -1.70 to -1.55) is prouder, inside the housing's outer 1.4 x 2.5.
#
# What it builds: a telescope of two sleeves and a head. The outer sleeve (after end to z -3.00)
# is side plating 4 mm proud of the section, ending in a steel flange with a rubber wiper lip; the
# inner sleeve runs on from it with its sides 2.4 cm in (the 2.8 cm step), guide rails in its roof
# corners, a frame rib, chamfered panels, a white light strip under each roofline, and along each
# lower edge a drive ram (steel barrel, bright rod, clevis) and a conduit with clamps. The head
# casting (z -2.06 on) is at full section, its roof rounding (radius ARM['head']) into the closed
# front wall; the sliding collar round it with wiper strips, a warning band, bolt heads and two
# lifting lugs. In the front wall a service door set 5 cm into a deep steel frame, with hinge
# barrels, latch dogs, a grab handle, and the round port in a bezel with a bolt ring; the red lamp
# bar over it. A heavy frame round each glass slit bridges the step; a cable tray runs the roof.
# The floor hole and the slot ahead of it for the ball's lid. Under the hole the seal: a ribbed
# rubber bellows of the hatch's diameter on a steel mount ring, a bright landing ring at its foot,
# latch hooks, four lowering rams (sleeves on the arm, bright pistons on the seal); and on the arm
# a steel spigot (radii 0.515 to 0.527) reaching 10 cm under the floor, inside the bellows, so the
# lowered seal leaves no gap under the floor.
#
# For the page:
#   - the front wall's flat face below the port, free for a marking: middle (0, base + 0.55, -1.55),
#     0.70 wide x 0.55 high, facing +z (at rest; add ARM_BACK to z run out).
#   - each side's lower panel in the last bay (head end), free for a marking: middle
#     (+-0.520, base + 0.70, -2.22), 0.30 long x 0.60 high, facing +-x (the inner sleeve's last bay,
#     above the conduit).
#   - the port's middle (0, base + 1.2, -1.55), glass set 2.5 cm back; the lamp bar's middle
#     (0, base + 1.49, -1.53); light strips at y = base + 2.08, x = +-0.513, z -2.95 to -1.96.
#   - the seal ring's foot (lowest point) at SEAL['y0'], inner radius clear to 0.535.
import math

import kit
import shipkit
import measures as M

B = M.ARM['base']                                    # 5.687, the floor's underside
D = M.DECK                                           # 5.747, the inner floor
OW, OH = M.ARM['outer']                              # 1.08 x 2.18
IW, IH = M.ARM['inner']                              # 1.0 x 2.1
TOP = B + OH                                         # 7.867, the roof
ITOP = D + IH                                        # 7.847, the inner roof
HR = M.ARM['head']                                   # 0.46, the head's rounding
Z0, Z1 = M.ARM_REST                                  # -3.85, -1.55
HX = OW / 2                                          # 0.54, the outer wall's face
WALL = 0.04                                          # the front wall's thickness
MOUTH = -1.70                                        # the housing's mouth: the collar stands ahead of it
HZ = M.ARM_HOLE['z']                                 # -2.25, the hole's middle at rest
PORT_Y = B + 1.2                                     # the port's middle
RIB = -2.40                                          # the inner sleeve's frame rib, middle along z
ZS = -3.00                                           # the step: the outer sleeve ends, the inner runs on
ZH = -2.06                                           # the head casting's after end
OX = HX + 0.004                                      # the outer sleeve's face, 4 mm proud of the section
SX = HX - 0.024                                      # the inner sleeve's face: the 2.8 cm step
RIB_W = 0.06                                         # a rib's width along z
SLIT = M.ARM_SLIT


def profile(z_back, z_front, y_low, y_top, r, arc=10):
    """The side outline (z, y): floor line, front wall, a quarter round into the roof."""
    pts = [(z_back, y_low), (z_front, y_low), (z_front, y_top - r)]
    cz, cy = z_front - r, y_top - r
    for k in range(1, arc):
        a = (math.pi / 2) * k / arc
        pts.append((cz + r * math.cos(a), cy + r * math.sin(a)))
    pts.append((cz, y_top))
    pts.append((z_back, y_top))
    return pts


def hexhead(r, h, at, axis='z'):
    """A plain hex bolt head (24 triangles), its foot sunk 3 mm, standing out along axis."""
    bm = kit.lathe([(0.0, -0.003), (r, -0.003), (r, h), (0.0, h)], 6, closed=False)
    shipkit.aim(bm, '+' + axis)
    return kit.move(bm, *at)


def puck(r, h, at, axis='z', segments=8):
    """A plain solid cylinder (4 * segments triangles), its foot at at, standing out along axis."""
    bm = kit.lathe([(0.0, 0.0), (r, 0.0), (r, h), (0.0, h)], segments, closed=False)
    shipkit.aim(bm, '+' + axis)
    return kit.move(bm, *at)


def roof_y(z):
    """The outer roof's height at z (the head rounds down ahead of z = Z1 - HR)."""
    cz = Z1 - HR
    if z <= cz:
        return TOP
    return TOP - HR + math.sqrt(max(0.0, HR * HR - (z - cz) ** 2))


def inner_cut(z_back, z_front=None, grow=0.0):
    """The tube's hollow as a solid, open past z_back (and past z_front when given: a plain run)."""
    if z_front is None:
        return kit.extrude(profile(z_back - 0.1, Z1 - WALL, D, ITOP, HR - 0.03), IW + grow, bevel=0.0, plane='zy')
    return kit.box(IW + grow, ITOP - D, z_front - z_back, at=(0, (ITOP + D) / 2, (z_back + z_front) / 2), bevel=0.0)


def openings(bm, slits=True):
    """Carve the floor hole, the lid's slot ahead of it, the side slits and the port."""
    hole = kit.cylinder(0.499, 0.12, at=(0, D - 0.04, HZ), segments=28, bevel=0.0)
    bm = kit.carve(bm, hole)
    slot = kit.box(IW - 0.004, 0.12, (Z1 - WALL - 0.06) - HZ, at=(0, D - 0.04, (HZ + Z1 - WALL - 0.06) / 2), bevel=0.0)
    bm = kit.carve(bm, slot)
    if slits:
        for side in (-1, 1):
            c = kit.box(0.16, SLIT['high'], SLIT['z1'] - SLIT['z0'], at=(side * HX, SLIT['y'], (SLIT['z0'] + SLIT['z1']) / 2), bevel=0.0)
            bm = kit.carve(bm, c)
    return bm


def shell():
    """Three closed solids that read as a telescope: the outer sleeve's side plates (after end to
    the step, 4 mm proud of the section), the inner sleeve (sides 2.4 cm in from the section: the
    3 cm step), and the head casting at full section whose roof rounds into the closed front."""
    inner = kit.box(2 * SX, OH, (ZH + 0.03) - Z0, at=(0, B + OH / 2, (Z0 + ZH + 0.03) / 2), bevel=0.0)
    kit.bevel(inner, 0.01, sharper_than=30.0)
    inner = kit.carve(inner, inner_cut(Z0 - 0.1, ZH + 0.2))
    inner = openings(inner)
    head = kit.extrude(profile(ZH, Z1, B - 0.004, TOP + 0.004, HR), OW, bevel=0.0, plane='zy')
    kit.bevel(head, 0.01, sharper_than=30.0)
    head = kit.carve(head, inner_cut(ZH - 0.1))
    head = openings(head)
    port = kit.cylinder(0.15, 0.12, at=(0, PORT_Y, Z1 - 0.02), axis='z', segments=24, bevel=0.0)
    head = kit.carve(head, port)
    plates = []
    for side in (-1, 1):
        p = kit.box(0.04, OH - 0.006, ZS - Z0, at=(side * (OX - 0.02), B + OH / 2, (Z0 + ZS) / 2), bevel=0.01)
        c = kit.box(0.16, SLIT['high'], SLIT['z1'] - SLIT['z0'], at=(side * HX, SLIT['y'], (SLIT['z0'] + SLIT['z1']) / 2), bevel=0.0)
        plates.append(kit.carve(p, c))
    return inner, head, kit.join(*plates)


def step():
    """The telescoping joint where the inner sleeve leaves the outer: a steel end flange on the
    outer sleeve and a rubber wiper lip wiping the inner sleeve's sides and roof."""
    fl = [kit.box(0.034, OH - 0.02, 0.05, at=(side * (OX - 0.012), B + OH / 2, ZS - 0.02), bevel=0.006) for side in (-1, 1)]
    fl.append(kit.box(OW - 0.02, 0.016, 0.05, at=(0, TOP + 0.002, ZS - 0.02), bevel=0.005))
    lip = [kit.box(0.02, OH - 0.05, 0.022, at=(side * (SX + 0.006), B + OH / 2, ZS + 0.013), bevel=0.0) for side in (-1, 1)]
    return kit.join(*fl), kit.join(*lip)


def ribs():
    """Frame ribs: one round the inner sleeve's middle (sides broken by the slit frame), floor bars."""
    out = []
    lo_top = SLIT['y'] - SLIT['high'] / 2 - 0.03
    hi_bot = SLIT['y'] + SLIT['high'] / 2 + 0.03
    z = RIB
    for side in (-1, 1):
        x = side * (SX - 0.008)
        out.append(kit.box(0.03, lo_top - (B + 0.01), RIB_W, at=(x, (lo_top + B + 0.01) / 2, z), bevel=0.006))
        out.append(kit.box(0.03, (TOP - 0.03) - hi_bot, RIB_W, at=(x, (TOP - 0.03 + hi_bot) / 2, z), bevel=0.006))
    out.append(kit.box(2 * SX - 0.06, 0.03, RIB_W, at=(0, TOP - 0.008, z), bevel=0.0))
    for z in (-3.80, -3.02):
        out.append(kit.box(OW - 0.04, 0.02, RIB_W, at=(0, B + 0.002, z), bevel=0.0))
    return kit.join(*out)


def panels():
    """Inner sleeve panels between step, rib and head, 4 mm proud, edges chamfered 8 mm."""
    out = []
    lo_top = SLIT['y'] - SLIT['high'] / 2 - 0.035
    hi_bot = SLIT['y'] + SLIT['high'] / 2 + 0.035
    hi_top = B + 2.04
    for a, b in ((ZS + 0.04, RIB - RIB_W / 2 - 0.012), (RIB + RIB_W / 2 + 0.012, ZH - 0.012)):
        mid, run = (a + b) / 2, b - a
        for side in (-1, 1):
            x = side * (SX - 0.006)
            out.append(kit.box(0.02, lo_top - (B + 0.36), run, at=(x, (lo_top + B + 0.36) / 2, mid), bevel=0.008))
            out.append(kit.box(0.02, hi_top - hi_bot, run, at=(x, (hi_top + hi_bot) / 2, mid), bevel=0.0))
    return kit.join(*out)


def slit_frames():
    """A heavy frame round each slit, outer face 9 mm proud of the section, bridging the step; the
    glass set back in the inner sleeve's wall, 2 cm behind the frame."""
    frames, glass, lit = [], [], []
    zc, run = (SLIT['z0'] + SLIT['z1']) / 2, SLIT['z1'] - SLIT['z0']
    for side in (-1, 1):
        x = side * (HX - 0.010)
        for dy in (-1, 1):
            frames.append(kit.box(0.038, 0.034, run + 0.07, at=(x, SLIT['y'] + dy * (SLIT['high'] / 2 + 0.014), zc), bevel=0.006))
        for z in (SLIT['z0'] - 0.012, SLIT['z1'] + 0.012):
            frames.append(kit.box(0.038, SLIT['high'] + 0.05, 0.034, at=(x, SLIT['y'], z), bevel=0.0))
        frames.append(kit.box(0.03, SLIT['high'] + 0.01, 0.03, at=(side * (HX - 0.014), SLIT['y'], RIB), bevel=0.0))
        glass.append(kit.box(0.01, SLIT['high'] + 0.012, run + 0.012, at=(side * (IW / 2 + 0.007), SLIT['y'], zc), bevel=0.0))
        lit.append(kit.box(0.012, 0.022, run - 0.01, at=(side * (IW / 2 + 0.017), SLIT['y'] + SLIT['high'] / 2 - 0.013, zc), bevel=0.0))
    return kit.join(*frames), kit.join(*glass), kit.join(*lit)


def rails():
    """Square guide rails in the inner sleeve's roof corners, from the step to the head: the outer
    sleeve's guides run on them."""
    return kit.join(*[shipkit.beam((side * (SX - 0.002), TOP - 0.01, ZS + 0.02), (side * (SX - 0.002), TOP - 0.01, ZH + 0.01), 0.011, square=True) for side in (-1, 1)])


def drive():
    """Along each side's lower edge in the step's recess: the drive ram, a steel barrel fixed at
    the step and a bright rod to a clevis on the head, and a conduit with clamps above it."""
    barrels, rods, clevis = [], [], []
    y = B + 0.16
    for side in (-1, 1):
        x = side * (SX - 0.004)
        barrels.append(shipkit.beam((x, y, ZS - 0.01), (x, y, -2.45), 0.022, segments=6))
        rods.append(shipkit.beam((x, y, -2.47), (x, y, ZH + 0.02), 0.011, segments=6))
        clevis.append(kit.box(0.05, 0.07, 0.05, at=(side * (SX - 0.002), y, -2.47), bevel=0.0))
    return kit.join(*barrels), kit.join(*rods), kit.join(*clevis)


def roof_tray():
    """The roof: a cable tray down the middle, two steel flanges with two cables in it, under 1 cm."""
    z0, z1 = Z0 + 0.06, ZH - 0.03
    fl = [kit.box(0.014, 0.022, z1 - z0, at=(dx, TOP - 0.0015, (z0 + z1) / 2), bevel=0.0) for dx in (-0.09, 0.09)]
    return kit.join(*fl)


def strips():
    """The white light strip under each roofline of the inner sleeve, in a dark channel."""
    a, b = ZS + 0.05, ZH - 0.04
    lit, dark = [], []
    y = B + 2.08
    for side in (-1, 1):
        dark.append(kit.box(0.02, 0.034, b - a + 0.02, at=(side * (SX - 0.007), y, (a + b) / 2), bevel=0.0))
        lit.append(kit.box(0.02, 0.016, b - a, at=(side * (SX - 0.003), y, (a + b) / 2), bevel=0.0))
    return kit.join(*lit), kit.join(*dark)


def collar():
    """The sliding joint at the head: a steel collar ring hugging the head just ahead of the
    housing's mouth, rubber wiper strips on its after face, a warning band round its front face,
    bolt heads in it, and two lifting lugs on its top."""
    z0, z1 = MOUTH + 0.03, Z1 - 0.025
    cw, ctop, cbot = 0.62, roof_y(z0) + 0.07, B - 0.04
    ring = kit.box(2 * cw, ctop - cbot, z1 - z0, at=(0, (ctop + cbot) / 2, (z0 + z1) / 2), bevel=0.012)
    hug = kit.extrude(profile(Z0, Z1 - 0.01, B + 0.01, TOP - 0.01, HR - 0.01), OW - 0.02, bevel=0.0, plane='zy')
    ring = kit.carve(ring, hug)
    zw = MOUTH + 0.015
    wipers = [kit.box(0.03, ctop - cbot - 0.06, 0.03, at=(side * (HX + 0.012), (ctop + cbot) / 2, zw), bevel=0.0) for side in (-1, 1)]
    wipers.append(kit.box(2 * HX + 0.05, 0.03, 0.03, at=(0, roof_y(zw) + 0.012, zw), bevel=0.0))
    zf = z1 + 0.006
    band = [kit.box(0.03, ctop - cbot - 0.04, 0.012, at=(side * (cw - 0.025), (ctop + cbot) / 2, zf), bevel=0.0) for side in (-1, 1)]
    band.append(kit.box(2 * cw - 0.04, 0.03, 0.012, at=(0, ctop - 0.025, zf), bevel=0.0))
    bolts = []
    for side in (-1, 1):
        for k in range(3):
            y = cbot + 0.25 + k * (ctop - cbot - 0.50) / 2
            bolts.append(hexhead(0.013, 0.012, (side * (HX + 0.035), y, zf + 0.006)))
    lugs, pins = [], []
    for side in (-1, 1):
        lugs.append(kit.box(0.03, 0.12, 0.10, at=(side * 0.36, ctop + 0.05, (z0 + z1) / 2), bevel=0.0))
        pins.append(puck(0.018, 0.06, (side * 0.36 - 0.03, ctop + 0.07, (z0 + z1) / 2), axis='x', segments=6))
    return ring, kit.join(*wipers), kit.join(*band), kit.join(*bolts), kit.join(*lugs), kit.join(*pins)


def head():
    """The front wall's service door set 5 cm into a deep steel frame: the door plate, two hinge
    barrels, three latch dogs and a grab handle; the port's glass and its bezel with a ring of
    bolts; the red lamp bar over it; a kick plate along the foot."""
    fz = Z1 + 0.05
    dw, dh, dy = 0.78, 1.46, B + 0.92
    fb = 0.07
    frame = [kit.box(fb, dh + 2 * fb, 0.05, at=(side * (dw / 2 + fb / 2), dy, Z1 + 0.024), bevel=0.008) for side in (-1, 1)]
    frame += [kit.box(dw + 0.01, fb, 0.046, at=(0, dy + side * (dh / 2 + fb / 2), Z1 + 0.022), bevel=0.008) for side in (-1, 1)]
    plate = kit.box(dw - 0.01, dh - 0.01, 0.02, at=(0, dy, Z1 + 0.002), bevel=0.006)
    plate = kit.carve(plate, kit.cylinder(0.15, 0.1, at=(0, PORT_Y, Z1), axis='z', segments=24, bevel=0.0))
    hinges, dogs = [], []
    for k in (-1, 1):
        y = dy + k * 0.48
        hinges.append(shipkit.beam((dw / 2 - 0.02, y - 0.13, Z1 + 0.025), (dw / 2 - 0.02, y + 0.13, Z1 + 0.025), 0.022, segments=6))
    for k in (-1, 0, 1):
        dogs.append(kit.box(0.07, 0.045, 0.03, at=(-dw / 2 + 0.03, dy + k * 0.5, Z1 + 0.018), bevel=0.0))
    handle = [shipkit.beam((-dw / 2 + 0.13, dy - 0.20, Z1 + 0.06), (-dw / 2 + 0.13, dy + 0.05, Z1 + 0.06), 0.012, segments=6)]
    handle += [shipkit.beam((-dw / 2 + 0.13, dy + t, Z1 + 0.005), (-dw / 2 + 0.13, dy + t, Z1 + 0.066), 0.011, segments=6) for t in (-0.20, 0.05)]
    glass = kit.lathe([(0.0, 0.0), (0.153, 0.0), (0.153, 0.008), (0.10, 0.018), (0.0, 0.023)], 24, closed=False)
    shipkit.aim(glass, '+z')
    kit.move(glass, 0, PORT_Y, Z1 - 0.034)                         # a gently domed pane: it catches the hangar's lights
    ring = kit.lathe([(0.146, -0.006), (0.215, -0.006), (0.215, 0.022), (0.205, 0.036), (0.146, 0.036)], 16, closed=True)
    shipkit.aim(ring, '+z')
    kit.move(ring, 0, PORT_Y, Z1)
    heads = [hexhead(0.012, 0.01, (0.183 * math.cos(a), PORT_Y + 0.183 * math.sin(a), Z1 + 0.034)) for a in [k * math.pi / 3 + math.pi / 6 for k in range(6)]]
    lamp_box = kit.box(0.42, 0.075, 0.03, at=(0, PORT_Y + 0.29, Z1 + 0.008), bevel=0.006)
    lamp = kit.box(0.36, 0.034, 0.02, at=(0, PORT_Y + 0.29, Z1 + 0.018), bevel=0.003)
    kick = kit.box(OW - 0.14, 0.07, 0.016, at=(0, B + 0.07, Z1 + 0.004), bevel=0.004)
    steel = kit.join(*frame, ring, lamp_box)
    return glass, steel, kit.join(*heads, *dogs), kit.join(*hinges, *handle), lamp, kick, plate


def seal():
    """Under the hole: a steel mount ring, a ribbed rubber bellows of the hatch's diameter, a bright
    landing ring at its foot and four latch hooks; four lowering rams, sleeves on the arm and
    pistons on the seal. On the arm, a steel spigot inside the bellows reaching 10 cm down, so the
    lowered seal never leaves a gap under the floor."""
    y0 = M.SEAL['y0']
    r_in, r_out = M.SEAL['r']
    seg = 16
    land = kit.lathe([(r_in, y0), (r_out, y0), (r_out, y0 + 0.026), (r_in, y0 + 0.026)], seg, closed=True)
    prof = [(r_in + 0.004, y0 + 0.02)]
    n = 3
    top = B - 0.026
    for k in range(n + 1):
        y = y0 + 0.02 + (top - y0 - 0.02) * k / n
        prof.append((r_out - 0.012, y))
        if k < n:
            prof.append((r_in + 0.03, y + (top - y0 - 0.02) / (2 * n)))
    prof.append((r_in + 0.004, top))
    bell = kit.lathe(prof, seg, closed=True)
    mount = kit.lathe([(r_in + 0.004, top - 0.006), (r_out, top - 0.006), (r_out, B + 0.003), (r_in + 0.004, B + 0.003)], seg, closed=True)
    spigot = kit.lathe([(0.515, B - 0.10), (0.527, B - 0.10), (0.527, B + 0.01), (0.515, B + 0.01)], 16, closed=True)
    for bm in (land, bell, mount, spigot):
        kit.move(bm, 0, 0, HZ)
    hooks, lugs, pistons, sleeves = [], [], [], []
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        c, s = math.sin(a), math.cos(a)
        hx, hz = (r_out + 0.012) * c, HZ + (r_out + 0.012) * s
        h = kit.join(kit.box(0.04, 0.06, 0.018, at=(0, y0 + 0.036, 0), bevel=0.0), kit.box(0.04, 0.016, 0.03, at=(0, y0 + 0.012, -0.012), bevel=0.0))
        kit.turn(h, 'y', math.degrees(a))
        hooks.append(kit.move(h, hx, 0, hz))
        b = math.pi / 2 * k
        c2, s2 = math.sin(b), math.cos(b)
        rx, rz = (r_out + 0.03) * c2, HZ + (r_out + 0.03) * s2
        lugs.append(kit.box(0.05, 0.022, 0.05, at=(rx * 0.97, y0 + 0.05, HZ + (rz - HZ) * 0.97), bevel=0.0))
        pistons.append(puck(0.011, B - (y0 + 0.05), (rx, y0 + 0.05, rz), axis='y', segments=6))
        sleeves.append(puck(0.022, 0.035, (rx, B - 0.032, rz), axis='y', segments=6))
    return land, bell, mount, kit.join(*hooks, *lugs), kit.join(*pistons), kit.join(*sleeves), spigot


def build(stand):
    inner, headshell, plates = shell()
    stand.add('arm', 'tube', inner, smooth=30)
    stand.add('arm', 'tube', headshell, smooth=30)
    stand.add('arm', 'tube', plates, smooth=30)
    flange, lip = step()
    stand.add('arm', 'steel', flange, smooth=30)
    stand.add('arm', 'rubber', lip, smooth=30)
    stand.add('arm', 'steel', ribs(), smooth=30)
    stand.add('arm', 'tube', panels(), smooth=30)
    frames, glass, slit_lit = slit_frames()
    stand.add('arm', 'hull', frames, smooth=30)
    stand.add('arm', 'glass', glass)
    stand.add('arm', 'lit_strip', slit_lit)
    stand.add('arm', 'steel', rails(), smooth=30)
    barrels, rods, clevis = drive()
    stand.add('arm', 'steel', barrels, smooth=40)
    stand.add('arm', 'bright', rods, smooth=40)
    stand.add('arm', 'steel', clevis, smooth=30)
    stand.add('arm', 'steel', roof_tray(), smooth=30)
    lit, channel = strips()
    stand.add('arm', 'lit_strip', lit)
    stand.add('arm', 'dark', channel)
    ring, wipers, band, bolts, lugs, pins = collar()
    stand.add('arm', 'steel', ring, smooth=30)
    stand.add('arm', 'rubber', wipers)
    stand.add('arm', 'warn', band)
    stand.add('arm', 'metal', bolts)
    stand.add('arm', 'steel', lugs, smooth=30)
    stand.add('arm', 'metal', pins, smooth=40)
    pglass, steel, hardware, bright, lamp, kick, plate = head()
    stand.add('arm', 'tube', plate, smooth=30)
    stand.add('arm', 'glass', pglass)
    stand.add('arm', 'steel', steel, smooth=30)
    stand.add('arm', 'metal', hardware)
    stand.add('arm', 'bright', bright, smooth=40)
    stand.add('arm', 'lamp_red', lamp)
    stand.add('arm', 'warn', kick)
    land, bell, mount, hooks, pistons, sleeves, spigot = seal()
    stand.add('seal', 'bright', land, smooth=35)
    stand.add('seal', 'rubber', bell, smooth=20)
    stand.add('seal', 'steel', mount, smooth=35)
    stand.add('seal', 'metal', hooks)
    stand.add('seal', 'bright', pistons, smooth=35)
    stand.add('arm', 'steel', sleeves, smooth=35)
    stand.add('arm', 'steel', spigot, smooth=35)
