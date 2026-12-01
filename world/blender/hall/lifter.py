# The hall's lifter: one of the two repulsor droids that clamp onto a towed ship's flanks and
# carry it, floating, from the ship stores to its berth (world/tow.js lifter()). A heavy-lift
# hover drone of its own design: a ring-shaped repulsor housing with field coils round its lit
# face and vanes across it, a hazard-yellow bumper band, a finned power body with service hatches
# and lifting eyes, a sensor mast with its eye and beacon, and a clamp arm toward -x: a box boom
# on a shoulder clevis, lifted by twin hydraulic rams, a wrist knuckle and a wide padded shoe.
#
# Frame: the game's axes, metres, built about the middle of its body exactly as the page hangs
# today's (tow.js): the body within a drum of radius 0.87 from y = -0.35 to 0.35, the clamp arm
# reaching toward -x, the eye looking toward +x, z across. The driver moves it to its spot.
#
# For the page:
# - node 'lifter', pivot (0, 0, 0): the drum's middle, as today's group.
# - the lit repulsor face ('repulsor'): a disc of radius 0.62 facing down, its face at y = -0.38;
#   six vanes cross it from y = -0.41 to -0.37, the field coils and the hub hang to y = -0.425,
#   the housing's lip to -0.392. The page's wash glow under it (tow.js, y = -0.6) still fits.
# - the clamp shoe's face: seven 'rubber' grip ribs whose faces are at x = -1.54, 0.64 across z
#   and spanning 0.59 in y, on a rubber pad 0.68 x 0.68, centred on (-1.54, 0.05, 0): the point
#   that presses on the hull, as today's pad.
# - the eye ('repulsor'): a slot on the head's front face at (0.215, 0.68, 0), 0.18 across z and
#   0.05 high, facing +x.
# - the beacon ('beacon'): a ball of radius 0.05 at (0, 0.88, 0).
# - no flat face is left free for a picture.
import math

import kit

NODE = 'lifter'
SEG = 32                                                    # round the drum
ARM_A = 270.0                                               # the arm's bearing, degrees round +y from +z: toward -x

PAD_X = -1.54                                               # the clamp shoe's face
PAD_Y = 0.05                                                # the shoe's middle height
SHOULDER = (-0.80, 0.19)                                    # the boom's pivot (x, y)
WRIST = (-1.31, 0.05)                                       # the wrist knuckle (x, y)
RAM_FOOT = (-0.95, -0.19)                                   # where the rams are anchored on the housing (x, y)
RAM_HEAD = (-1.14, 0.06)                                    # where they take hold of the boom (x, y)
RAM_Z = 0.135                                               # the rams either side of the boom


def radial(bm, degrees):
    """A shape built along +x turned to face out at the bearing degrees."""
    return kit.turn(bm, 'y', degrees - 90.0)


def plain(r, h, at=(0, 0, 0), axis='y', segments=8):
    """A small round rod or pin with square ends: pins, rods and whips too small to need a chamfer."""
    bm = kit.lathe([(0, -h / 2), (r, -h / 2), (r, h / 2), (0, h / 2)], segments)
    if axis == 'x':
        kit.turn(bm, 'z', -90)
    elif axis == 'z':
        kit.turn(bm, 'x', 90)
    return kit.move(bm, *at)


def slab(outline, depth, plane, at=(0, 0, 0)):
    """A thin plate from an outline whose own corners are already chamfered: no bevel of its own."""
    return kit.extrude(outline, depth, bevel=0.0, plane=plane, at=at)


def bolt(r, h):
    """A low hex bolt head on y = 0, standing up +y."""
    return kit.lathe([(0, -0.004), (r, -0.004), (r * 0.75, h), (0, h)], 6)


def housing(stand):
    """The repulsor ring under the body, the lit face in it, its vanes, hub and field coils."""
    stand.add(NODE, 'frame', kit.lathe([(0, -0.345), (0.60, -0.345), (0.64, -0.392), (0.80, -0.392),
                                        (0.85, -0.355), (0.862, -0.15), (0.835, -0.115), (0, -0.115)], SEG), 30)
    stand.add(NODE, 'repulsor', kit.lathe([(0, -0.38), (0.605, -0.38), (0.62, -0.365), (0.62, -0.33), (0, -0.33)], SEG))
    for i in range(16):                                     # panel breaks round the housing's wall, and four access plates
        a = 11.25 + 22.5 * i
        if abs((a - ARM_A + 180.0) % 360.0 - 180.0) < 20:
            continue
        stand.add(NODE, 'dark', radial(kit.box(0.014, 0.17, 0.03, at=(0.86, -0.25, 0), bevel=0.0), a))
        if i % 4 == 2:
            stand.add(NODE, 'steel', radial(kit.box(0.012, 0.11, 0.2, at=(0.866, -0.25, 0), bevel=0.004), a + 11.25))
    for i in range(6):                                      # vanes across the face
        stand.add(NODE, 'frame', radial(slab([(0.15, -0.37), (0.15, -0.395), (0.18, -0.41), (0.60, -0.41), (0.60, -0.37)], 0.018, 'xy'), 30.0 + 60.0 * i))
    stand.add(NODE, 'steel', kit.cylinder(0.15, 0.05, at=(0, -0.385, 0), segments=12, bevel=0.01, r2=0.17))
    stand.add(NODE, 'dark', plain(0.07, 0.03, at=(0, -0.41, 0), segments=12))
    ring = kit.lathe([(0.37, -0.405), (0.40, -0.405), (0.40, -0.37), (0.37, -0.37)], 12, closed=True)
    stand.add(NODE, 'frame', ring)                          # the vanes' middle ring
    for i in range(8):                                      # field coils round the lip
        a = 22.5 + 45.0 * i
        coil = slab([(-0.045, -0.38), (-0.045, -0.395), (-0.03, -0.41), (0.03, -0.41), (0.045, -0.395), (0.045, -0.38)], 0.13, 'xy', at=(0, 0, 0))
        stand.add(NODE, 'steel', radial(kit.move(kit.turn(coil, 'y', 90), 0.72, 0, 0), a))


def body(stand):
    """The bumper band, the power body, its fins, hatches, deck, lifting eyes and bolts."""
    stand.add(NODE, 'yellow', kit.lathe([(0.80, -0.13), (0.86, -0.12), (0.87, -0.09), (0.87, 0.03),
                                         (0.80, 0.062)], SEG, closed=True), 40)
    for i in range(8):                                      # rubber bump stops on the band
        a = 22.5 + 45.0 * i
        if abs(a - ARM_A) < 30:
            continue
        stand.add(NODE, 'rubber', radial(slab([(0.84, -0.09), (0.872, -0.075), (0.872, 0.005), (0.84, 0.02)], 0.07, 'xy'), a))
    stand.add(NODE, 'plate', kit.lathe([(0, -0.12), (0.79, -0.12), (0.79, 0.07), (0.75, 0.10), (0.73, 0.27),
                                        (0.70, 0.30), (0, 0.30)], SEG), 30)
    stand.add(NODE, 'plate_light', kit.lathe([(0, 0.29), (0.70, 0.29), (0.70, 0.33), (0.665, 0.35), (0, 0.35)], SEG))
    stand.add(NODE, 'frame', kit.lathe([(0, 0.34), (0.24, 0.34), (0.24, 0.365), (0.21, 0.38), (0, 0.38)], 16))
    fins = [50 + 10 * i for i in range(9)] + [205 + 10 * i for i in range(4)] + [305 + 10 * i for i in range(4)]
    for a in fins:                                          # cooling fins round the power body
        stand.add(NODE, 'frame', radial(slab([(0.72, 0.10), (0.80, 0.10), (0.825, 0.125), (0.825, 0.25), (0.80, 0.27), (0.71, 0.27)], 0.016, 'xy'), a))
    cone = kit.on_cone(0.75, 0.10, 0.73, 0.27)
    for a in (0.0, 180.0):                                  # service hatches on the two flanks
        u = math.radians(a)
        stand.add(NODE, 'plate_light', kit.shell(cone, u - 0.36, u + 0.36, 0.115, 0.255, depth=0.008, sink=0.01, chamfer=0.004, nu=3, nv=1))
        for du in (-0.32, 0.32):
            for y in (0.185,):
                b = bolt(0.011, 0.012)
                kit.turn(b, 'x', 90)
                p = cone(u + du, y, 0.007)
                stand.add(NODE, 'steel', kit.move(kit.turn(b, 'y', a), p.x, p.y, p.z))
        grip = kit.tube([kit.ring_point(0.76, u - 0.14, 0.185), kit.ring_point(0.80, u - 0.10, 0.185),
                         kit.ring_point(0.80, u + 0.10, 0.185), kit.ring_point(0.76, u + 0.14, 0.185)], 0.011, segments=4, steps=2)
        stand.add(NODE, 'steel', grip)
        for y in (0.15, 0.22):                              # louvres in the hatch, either side of its grip
            stand.add(NODE, 'dark', radial(kit.box(0.012, 0.012, 0.30, at=(0.755, y, 0), bevel=0.0), a))
    for a in (45.0, 135.0, 225.0, 315.0):                   # lifting eyes on the deck
        eye = kit.lathe([(0.035, -0.012), (0.055, -0.012), (0.055, 0.012), (0.035, 0.012)], 6, closed=True)
        kit.turn(eye, 'x', 90)
        kit.move(eye, 0, 0.40, 0)
        stand.add(NODE, 'steel', radial(kit.move(eye, 0.52, 0, 0), a))


def mast(stand):
    """The sensor mast: neck, head, eye, hood, ear pods, whip and beacon."""
    stand.add(NODE, 'frame', kit.cylinder(0.085, 0.24, at=(0, 0.46, 0), segments=10, bevel=0.01))
    stand.add(NODE, 'steel', kit.cylinder(0.11, 0.04, at=(0, 0.42, 0), segments=10, bevel=0.01))
    head = kit.extrude([(-0.16, 0.56), (0.15, 0.56), (0.205, 0.61), (0.205, 0.75), (0.13, 0.80), (-0.16, 0.80)], 0.30, bevel=0.015, plane='xy')
    stand.add(NODE, 'plate', head, 30)
    stand.add(NODE, 'glass', kit.box(0.04, 0.10, 0.25, at=(0.195, 0.68, 0), bevel=0.008))
    stand.add(NODE, 'repulsor', kit.box(0.03, 0.05, 0.18, at=(0.205, 0.68, 0), bevel=0.006))
    stand.add(NODE, 'frame', kit.extrude([(0.10, 0.74), (0.25, 0.745), (0.25, 0.765), (0.10, 0.79)], 0.31, bevel=0.006, plane='xy'))
    for z in (-0.17, 0.17):                                 # ear pods: the side sensors
        stand.add(NODE, 'steel', kit.cylinder(0.055, 0.05, at=(0.0, 0.68, z), axis='z', segments=8, bevel=0.008))
        stand.add(NODE, 'glass', plain(0.035, 0.02, at=(0.0, 0.68, z * 1.17), axis='z', segments=6))
    stand.add(NODE, 'steel', plain(0.006, 0.26, at=(-0.12, 0.92, 0.10), segments=4))
    stand.add(NODE, 'frame', plain(0.02, 0.03, at=(-0.12, 0.80, 0.10), segments=6))
    stand.add(NODE, 'steel', kit.cylinder(0.06, 0.05, at=(0, 0.82, 0), segments=10, bevel=0.008))
    stand.add(NODE, 'beacon', kit.ball(0.05, at=(0, 0.88, 0), segments=10, rings=6))
    for a in (90.0, 270.0):                                 # the beacon's guard: one hoop
        stand.add(NODE, 'steel', kit.tube([kit.ring_point(0.065, math.radians(a), 0.83), kit.ring_point(0.068, math.radians(a), 0.89),
                                           kit.ring_point(0.0, 0, 0.945)], 0.006, segments=4, steps=2))


def arm(stand):
    """The clamp arm: shoulder clevis, boom, twin rams and their hoses, wrist and the padded shoe."""
    sx, sy = SHOULDER
    wx, wy = WRIST
    for z in (-0.11, 0.11):                                 # the shoulder clevis cheeks
        stand.add(NODE, 'frame', kit.extrude([(-0.62, 0.06), (-0.80, 0.08), (-0.88, 0.15), (-0.88, 0.23), (-0.80, 0.29),
                                              (-0.62, 0.31)], 0.03, bevel=0.008, plane='xy', at=(0, 0, z)))
    stand.add(NODE, 'steel', plain(0.04, 0.30, at=(sx, sy, 0), axis='z', segments=8))
    stand.add(NODE, 'plate', kit.extrude([(-0.76, 0.10), (-1.26, -0.03), (-1.33, 0.0), (-1.33, 0.11), (-1.26, 0.14),
                                          (-0.76, 0.28), (-0.72, 0.19)], 0.18, bevel=0.012, plane='xy'), 30)
    for z in (-1, 1):                                       # hazard flashes on the boom's flanks
        stand.add(NODE, 'yellow', kit.extrude([(-0.98, 0.065), (-1.22, 0.0), (-1.22, 0.13), (-0.98, 0.215)], 0.01, bevel=0.003,
                                              plane='xy', at=(0, 0, z * 0.092)))
    for z in (-RAM_Z, RAM_Z):                               # the twin rams
        fx, fy = RAM_FOOT
        hx, hy = RAM_HEAD
        dx, dy = hx - fx, hy - fy
        length = math.hypot(dx, dy)
        tilt = math.degrees(math.atan2(dy, dx))
        barrel = kit.cylinder(0.042, length * 0.62, at=(length * 0.31, 0, 0), axis='x', segments=8, bevel=0.008)
        rod = plain(0.022, length * 0.5, at=(length * 0.72, 0, 0), axis='x', segments=8)
        for shape, mat in ((barrel, 'yellow'), (rod, 'steel')):
            stand.add(NODE, mat, kit.move(kit.turn(shape, 'z', tilt), fx, fy, z))
        for x, y in (RAM_FOOT, RAM_HEAD):                   # eye pins at each end
            stand.add(NODE, 'steel', plain(0.03, 0.07, at=(x, y, z), axis='z', segments=8))
        port = (fx + dx * 0.5, fy + dy * 0.5, z + 0.03 * (1 if z > 0 else -1))
        stand.add(NODE, 'rubber', kit.tube([(-0.80, -0.02, z * 1.25), (-0.88, -0.08, z * 1.45), (port[0] + 0.02, port[1] - 0.02, z * 1.45), port], 0.013,
                                          segments=4, steps=3))
    for z in (-1, 1):                                       # the rams' anchor lugs on the housing
        stand.add(NODE, 'frame', kit.extrude([(-0.80, -0.30), (-0.99, -0.26), (-1.00, -0.14), (-0.80, -0.10)], 0.04,
                                             bevel=0.008, plane='xy', at=(0, 0, z * RAM_Z)))
    stand.add(NODE, 'frame', kit.cylinder(0.08, 0.22, at=(wx, wy, 0), axis='z', segments=14, bevel=0.012))
    stand.add(NODE, 'steel', plain(0.035, 0.28, at=(wx, wy, 0), axis='z', segments=8))
    stand.add(NODE, 'frame', kit.box(0.12, 0.22, 0.16, at=(-1.39, PAD_Y, 0), bevel=0.012))
    stand.add(NODE, 'frame', kit.box(0.06, 0.72, 0.72, at=(-1.475, PAD_Y, 0), bevel=0.018))
    for y in (-0.22, 0.0, 0.22):                            # stiffeners behind the shoe
        stand.add(NODE, 'frame', slab([(-1.46, PAD_Y + y - 0.014), (-1.44, PAD_Y + y - 0.014), (-1.40, PAD_Y + y - 0.008),
                                       (-1.40, PAD_Y + y + 0.008), (-1.44, PAD_Y + y + 0.014), (-1.46, PAD_Y + y + 0.014)], 0.66, 'xy'))
    for y in (-1, 1):                                       # hazard strips along the shoe's top and bottom edges
        stand.add(NODE, 'yellow', kit.box(0.066, 0.07, 0.62, at=(-1.475, PAD_Y + y * 0.33, 0), bevel=0.012))
    stand.add(NODE, 'rubber', kit.box(0.035, 0.68, 0.68, at=(-1.5, PAD_Y, 0), bevel=0.01))
    for i in range(7):                                      # grip ribs on the pad's face
        y = PAD_Y - 0.27 + 0.09 * i
        stand.add(NODE, 'rubber', slab([(PAD_X + 0.03, y - 0.024), (PAD_X, y - 0.016), (PAD_X, y + 0.016), (PAD_X + 0.03, y + 0.024)], 0.64, 'xy'))


def build(stand):
    housing(stand)
    body(stand)
    mast(stand)
    arm(stand)
