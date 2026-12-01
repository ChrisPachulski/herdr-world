# The crew bay's workbench, against the back wall: a welded steel frame on levelling feet with a
# low shelf, a pedestal of four drawers at the +x end, a thick worktop edged in the machine's
# colour, a backsplash, an engineer's vice at the -x end, the work on the top (a half-stripped
# actuator, a coil of cable, a hard case, a tray of fittings, hand tools), a diagnostic screen
# on its stand, the tool board's frame on the wall with real tools hung on it, its sign's
# surround and a task lamp over the top.
#
# Frame: measures.py's, built for side = +1 as bays.js bench() is (the drawers at +x, the vice
# at -x; the page mirrors it for the other bench). Metres; the floor at y = 0; the footprint's
# middle at x = z = 0; +z is the back wall, the front faces -z.
#
# For the page:
#   - The tool board: a face 2.5 x 1.25 centred at (0, 1.90, 0.67), facing -z. Left free; the
#     frame stands round it (outside x = +-1.25, y = 1.275 and 2.525) and the tools hang 20 to
#     30 mm in front of it (z 0.64 to 0.655).
#   - The sign: a face 1.43 x 0.22 centred at (0, 2.72, 0.67), facing -z. Left free; its back
#     plate is 5 mm behind it (front at z = 0.675) and a lip stands round it outside its edges.
#   - The diagnostic screen: a face 0.52 x 0.32 centred at (0.05, 1.37, 0.34), leaning back
#     0.18 rad (its top toward +z), facing -z. The housing's front lies 4 mm behind it.
#   - The lamp's lit strip ('lamp') faces down at y = 2.78, 1.74 long, over z = -0.02; the
#     page's warm pool belongs under it.
#   - The page's own boxes for all of this (bench() in bays.js) go when the model goes in.
import math

import kit

L, D, H = 2.6, 1.0, 0.95                                    # the bench's width, depth, worktop height
FRONT = -D / 2
LEG_X, LEG_Z = L / 2 - 0.06, D / 2 - 0.06                   # the legs' centres
PX = L / 2 - 0.38                                           # the drawer pedestal's middle
VX = -(L / 2 - 0.28)                                        # the vice's middle
BOARD_Z = 0.67                                              # the tool board's face (the page's)
BOARD_Y = 1.9


def slab(w, h, d, x, y, z, bevel=0.004):
    """A box; bevels under 5 mm are left off (the triangle budget goes to the big edges that catch the light)."""
    return kit.box(w, h, d, at=(x, y, z), bevel=bevel if bevel >= 0.005 else 0.0)


def annulus(r_in, r_out, t, at, axis='z', segments=10):
    """A flat ring t thick, its axis along axis."""
    bm = kit.lathe([(r_in, -t / 2), (r_out, -t / 2), (r_out, t / 2), (r_in, t / 2)], segments, closed=True)
    if axis == 'z':
        kit.turn(bm, 'x', 90)
    elif axis == 'x':
        kit.turn(bm, 'z', 90)
    return kit.move(bm, *at)


def frame(stand):
    a = stand.add
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * LEG_X, sz * LEG_Z
            a('bench', 'frame', slab(0.05, 0.84, 0.05, x, 0.49, z, 0.005))                    # the leg, square tube
            a('bench', 'frame', slab(0.075, 0.008, 0.075, x, 0.072, z, 0.002))                # its foot plate
            a('bench', 'steel', kit.cylinder(0.009, 0.07, at=(x, 0.04, z), segments=10, bevel=0.002))   # the levelling stud
            a('bench', 'steel', kit.cylinder(0.017, 0.012, at=(x, 0.058, z), segments=6, bevel=0.002))  # its lock nut
            a('bench', 'rubber', kit.cylinder(0.032, 0.018, at=(x, 0.009, z), segments=10, bevel=0.004, r2=0.028))  # the pad
    for sz in (-1, 1):                                                                         # long rails, top and low
        a('bench', 'frame', slab(L - 0.07, 0.05, 0.04, 0, 0.895, sz * LEG_Z, 0.004))
        a('bench', 'frame', slab(L - 0.07, 0.04, 0.04, 0, 0.18, sz * LEG_Z, 0.004))
    for sx in (-1, 1):                                                                         # end rails
        a('bench', 'frame', slab(0.04, 0.05, D - 0.14, sx * LEG_X, 0.895, 0, 0.004))
        a('bench', 'frame', slab(0.04, 0.04, D - 0.14, sx * LEG_X, 0.18, 0, 0.004))
    shelf_w = (PX - 0.31) + LEG_X - 0.025                                                     # the low shelf, from the -x legs to the pedestal
    a('bench', 'body', slab(shelf_w, 0.022, D - 0.15, -LEG_X + 0.025 + shelf_w / 2, 0.205, 0, 0.003))
    for k in range(3):                                                                         # the shelf's lip and its stiffening ribs
        x = -LEG_X + 0.3 + k * 0.6
        a('bench', 'frame', slab(0.03, 0.025, D - 0.17, x, 0.185, 0, 0.003))
    a('bench', 'frame', slab(shelf_w, 0.045, 0.012, -LEG_X + 0.025 + shelf_w / 2, 0.225, FRONT + 0.075, 0.002))


def pedestal(stand):
    a = stand.add
    a('bench', 'body', slab(0.62, 0.8, D - 0.1, PX, 0.47, 0, 0.008))                         # the drawer carcass
    a('bench', 'dark', slab(0.6, 0.05, D - 0.14, PX, 0.06, 0.0, 0.004))                       # its kick plinth
    for k, (y0, hgt) in enumerate(((0.1, 0.23), (0.34, 0.19), (0.54, 0.15), (0.70, 0.15))):
        y = y0 + hgt / 2
        a('bench', 'case', slab(0.57, hgt - 0.012, 0.024, PX, y, FRONT + 0.045, 0.006))       # the drawer's front
        a('bench', 'dark', slab(0.53, hgt - 0.05, 0.01, PX, y - 0.004, FRONT + 0.033, 0.003)) # its pressed panel
        py = y + hgt / 2 - 0.035
        a('bench', 'steel', kit.cylinder(0.008, 0.22, at=(PX, py, FRONT + 0.0), axis='x', segments=10, bevel=0.002))  # the pull's bar
        for sx in (-1, 1):
            a('bench', 'steel', slab(0.014, 0.014, 0.035, PX + sx * 0.1, py, FRONT + 0.018, 0.0))
        a('bench', 'steel', slab(0.085, 0.04, 0.006, PX + 0.19, py, FRONT + 0.031, 0.002))     # the label holder
        a('bench', 'label', slab(0.072, 0.028, 0.006, PX + 0.19, py, FRONT + 0.028, 0.001))
    a('bench', 'steel', kit.cylinder(0.014, 0.012, at=(PX + 0.24, 0.835, FRONT + 0.025), axis='z', segments=6, bevel=0.002))  # the lock barrel


def top(stand):
    a = stand.add
    a('bench', 'top', slab(L, 0.06, D, 0, H - 0.03, 0, 0.007))                                # the worktop
    a('bench', 'accent', slab(L + 0.01, 0.036, 0.022, 0, H - 0.032, FRONT - 0.006, 0.006))    # its edge strip
    a('bench', 'frame', slab(L, 0.15, 0.03, 0, H + 0.07, D / 2 - 0.02, 0.006))                # the backsplash
    a('bench', 'frame', slab(L, 0.018, 0.046, 0, H + 0.146, D / 2 - 0.03, 0.004))            # its capping, its back short of the backsplash's
    for x in (-1.0, -0.4, 0.3, 0.95):                                                          # a power strip in the backsplash
        a('bench', 'dark', slab(0.07, 0.05, 0.012, x, H + 0.07, D / 2 - 0.038, 0.004))
        a('bench', 'accent' if x > 0 else 'lamp', slab(0.008, 0.008, 0.008, x + 0.025, H + 0.088, D / 2 - 0.045, 0.002))


def vice(stand):
    a = stand.add
    z0 = FRONT + 0.16                                                                          # between the jaws
    a('bench', 'blue', kit.cylinder(0.12, 0.03, at=(VX, H + 0.013, z0 + 0.04), segments=12, bevel=0.006))  # the swivel base
    a('bench', 'blue', kit.cylinder(0.1, 0.02, at=(VX, H + 0.038, z0 + 0.04), segments=12, bevel=0.004))
    for sx in (-1, 1):                                                                         # bolt lugs and their bolts
        a('bench', 'blue', slab(0.06, 0.02, 0.06, VX + sx * 0.13, H + 0.008, z0 + 0.04, 0.006))
        a('bench', 'steel', slab(0.02, 0.014, 0.02, VX + sx * 0.14, H + 0.022, z0 + 0.04, 0.0))
    a('bench', 'blue', slab(0.17, 0.12, 0.13, VX, H + 0.1, z0 + 0.095, 0.012))                # the fixed body
    a('bench', 'blue', slab(0.13, 0.05, 0.3, VX, H + 0.08, z0 - 0.02, 0.008))                 # the slide
    a('bench', 'blue', slab(0.17, 0.1, 0.07, VX, H + 0.12, z0 - 0.06, 0.012))                 # the moving jaw
    a('bench', 'blue', slab(0.07, 0.05, 0.08, VX, H + 0.08, z0 - 0.13, 0.01))                 # its screw boss
    for z in (z0 + 0.025, z0 - 0.019):                                                         # the jaw plates
        a('bench', 'steel', slab(0.18, 0.05, 0.012, VX, H + 0.165, z, 0.002))
    a('bench', 'steel', slab(0.05, 0.02, 0.06, VX, H + 0.17, z0 + 0.14, 0.003))               # the anvil
    a('bench', 'steel', kit.cylinder(0.014, 0.26, at=(VX, H + 0.08, z0 - 0.13), axis='z', segments=6, bevel=0.002))  # the screw
    a('bench', 'steel', kit.cylinder(0.022, 0.03, at=(VX, H + 0.08, z0 - 0.255), axis='z', segments=6, bevel=0.004))  # its head
    a('bench', 'steel', kit.cylinder(0.008, 0.3, at=(VX + 0.06, H + 0.08, z0 - 0.255), axis='x', segments=6, bevel=0.002))  # the tommy bar
    for x in (VX - 0.09, VX + 0.21):
        a('bench', 'steel', kit.ball(0.014, at=(x, H + 0.08, z0 - 0.255), segments=6, rings=4))


def work(stand):
    a = stand.add
    # The actuator, half stripped: its casing on V-blocks, the motor stack bared at one end, its rod out.
    ax, ay, az = 0.05, H + 0.1, -0.1
    for x in (ax - 0.12, ax + 0.12):
        vb = kit.extrude([(-0.05, 0), (0.05, 0), (0.05, 0.05), (0.03, 0.05), (0, 0.025), (-0.03, 0.05), (-0.05, 0.05)], 0.04, bevel=0.0, plane='zy')
        a('bench', 'frame', kit.move(vb, x, H - 0.004, az))
    body = kit.lathe([(0, -0.17), (0.06, -0.17), (0.068, -0.16), (0.068, -0.1), (0.074, -0.095), (0.074, -0.08), (0.068, -0.075),
                      (0.068, 0.05), (0.074, 0.055), (0.074, 0.07), (0.066, 0.075), (0, 0.075)], 24)
    a('bench', 'hull', kit.move(kit.turn(body, 'z', -90), ax, ay, az))
    for k in range(4):                                                                         # the bared winding stack
        a('bench', 'brass' if k % 2 == 0 else 'dark', kit.cylinder(0.058 - (k % 2) * 0.006, 0.018, at=(ax + 0.087 + k * 0.017, ay, az), axis='x', segments=6, bevel=0.002))
    a('bench', 'steel', kit.cylinder(0.035, 0.03, at=(ax + 0.2, ay, az), axis='x', segments=10, bevel=0.003))  # the bearing housing
    a('bench', 'steel', kit.cylinder(0.014, 0.2, at=(ax + 0.31, ay, az), axis='x', segments=10, bevel=0.002))  # the rod
    a('bench', 'steel', slab(0.04, 0.03, 0.03, ax + 0.42, ay, az, 0.004))                     # its clevis
    a('bench', 'steel', kit.cylinder(0.024, 0.02, at=(ax - 0.17, ay, az), axis='x', segments=10, bevel=0.003))  # the rear trunnion
    a('bench', 'brass', kit.cylinder(0.01, 0.06, at=(ax - 0.02, ay + 0.085, az), segments=6, bevel=0.002))  # a port and its line
    cap = kit.lathe([(0, 0), (0.07, 0), (0.07, 0.03), (0.06, 0.035), (0, 0.035)], 24)          # its end cap, off, lying by it
    a('bench', 'hull', kit.move(cap, ax + 0.42, H - 0.003, az + 0.17))
    # The coil of cable, two turns and a tail.
    cx, cz = -0.55, -0.02
    for k, r in enumerate((0.12,)):
        torus = kit.lathe([(r + 0.017 * math.cos(t * math.tau / 6), 0.017 * math.sin(t * math.tau / 6)) for t in range(6)], 24, closed=True)
        a('bench', 'rubber', kit.move(torus, cx, H + 0.014 + k * 0.024, cz))
    a('bench', 'rubber', kit.tube([(cx + 0.105, H + 0.04, cz), (cx + 0.2, H + 0.02, cz + 0.08), (cx + 0.3, H + 0.016, cz + 0.22)], 0.014, segments=6, steps=3))
    a('bench', 'brass', kit.cylinder(0.02, 0.05, at=(cx + 0.31, H + 0.02, cz + 0.25), axis='z', segments=6, bevel=0.003))
    # The hard case: a ribbed shell, its latches and its handle.
    kx, kz = 0.68, 0.14
    a('bench', 'crate_grey', slab(0.36, 0.13, 0.26, kx, H + 0.065, kz, 0.02))
    a('bench', 'crate_grey', slab(0.355, 0.07, 0.255, kx, H + 0.165, kz, 0.025))               # its lid
    a('bench', 'dark', slab(0.362, 0.012, 0.262, kx, H + 0.132, kz, 0.004))                   # the seal line
    for x in (kx - 0.1, kx + 0.1):
        a('bench', 'steel', slab(0.03, 0.05, 0.012, x, H + 0.13, kz - 0.133, 0.003))          # a latch
    for x in (kx - 0.06, kx + 0.06):
        a('bench', 'dark', slab(0.02, 0.02, 0.03, x, H + 0.205, kz, 0.004))                   # the handle's lugs
    a('bench', 'rubber', slab(0.15, 0.018, 0.026, kx, H + 0.222, kz, 0.008))                  # the handle
    for z in (kz - 0.08, kz + 0.08):
        a('bench', 'crate_grey', slab(0.37, 0.018, 0.012, kx, H + 0.06, z + math.copysign(0.05, z - kz), 0.004))  # ribs
    # The tray of fittings: a pressed tray with a divider and unions, nuts and elbows in it.
    tx, tz = -0.38, 0.28
    a('bench', 'frame', slab(0.38, 0.012, 0.22, tx, H + 0.004, tz, 0.003))
    for sz in (-1, 1):
        a('bench', 'frame', slab(0.38, 0.035, 0.008, tx, H + 0.02, tz + sz * 0.106, 0.002))
    for sx in (-1, 0, 1):
        a('bench', 'frame', slab(0.008, 0.035, 0.21, tx + sx * 0.186 + (0.0 if sx else 0.04), H + 0.02, tz, 0.002))
    for k in range(3):
        x = tx - 0.15 + (k % 5) * 0.052 + (0.02 if k > 4 else 0)
        z = tz + (-0.045 if k < 5 else 0.045)
        if k % 3 == 0:
            a('bench', 'brass', kit.cylinder(0.016, 0.022, at=(x, H + 0.022, z), segments=6, bevel=0.002))
        elif k % 3 == 1:
            a('bench', 'steel', annulus(0.008, 0.017, 0.01, (x, H + 0.016, z), axis='y', segments=6))
        else:
            a('bench', 'brass', kit.cylinder(0.009, 0.04, at=(x, H + 0.022, z), axis='x', segments=6, bevel=0.002))
    # Hand tools left on the top: a screwdriver and a spanner by the vice.
    a('bench', 'yellow', kit.cylinder(0.014, 0.1, at=(-0.78, H + 0.014, -0.33), axis='x', segments=6, bevel=0.004, r2=0.011))
    a('bench', 'steel', kit.cylinder(0.004, 0.12, at=(-0.67, H + 0.012, -0.33), axis='x', segments=6, bevel=0.001))
    sp = spanner(0.2, 0.018)
    a('bench', 'steel', kit.move(kit.turn(kit.turn(sp, 'z', 75), 'x', 90), -0.62, H + 0.004, -0.2))


def spanner(length, w):
    """A combination spanner lying in the x-y plane, its ring at the origin, its open jaw up at y = length."""
    R = 1.15 * w
    head = []
    for deg in list(range(-60, 75, 15)) + [72]:
        p = math.radians(deg)
        head.append((R * math.cos(p), length + R * math.sin(p)))
    head += [(0.42 * w, length + 0.25 * R), (-0.42 * w, length + 0.25 * R)]
    for deg in [108] + list(range(120, 255, 15)):
        p = math.radians(deg)
        head.append((R * math.cos(p), length + R * math.sin(p)))
    bm = kit.extrude(head, 0.006, bevel=0.0, plane='xy')
    shaft = kit.extrude([(-w * 0.32, 0.8 * R), (w * 0.32, 0.8 * R), (w * 0.4, length - 0.6 * R), (-w * 0.4, length - 0.6 * R)], 0.0045, bevel=0.0, plane='xy')
    ring = annulus(0.45 * w, 0.95 * w, 0.0075, (0, 0, 0), axis='z', segments=10)
    return kit.join(bm, shaft, ring)


def board(stand):
    a = stand.add
    z = BOARD_Z + 0.01
    for sx in (-1, 1):                                                                         # the tool board's frame
        a('bench', 'frame', slab(0.05, 1.36, 0.06, sx * 1.278, BOARD_Y, z, 0.006))
        a('bench', 'frame', slab(0.07, 0.03, 0.08, sx * 1.278, BOARD_Y - 0.69, z + 0.0, 0.004))   # its feet on the backsplash
    for sy in (-1, 1):
        a('bench', 'frame', slab(2.53, 0.05, 0.052, 0, BOARD_Y + sy * 0.653, z, 0.006))    # inside the posts, shallower than they are
    # The sign's back plate, 5 mm behind its face, and a lip round it.
    a('bench', 'case', slab(1.5, 0.28, 0.03, 0, 2.72, BOARD_Z + 0.02, 0.006))
    for sy in (-1, 1):
        a('bench', 'frame', slab(1.5, 0.022, 0.03, 0, 2.72 + sy * 0.125, BOARD_Z, 0.004))
    for sx in (-1, 1):
        a('bench', 'frame', slab(0.022, 0.272, 0.03, sx * 0.739, 2.72, BOARD_Z, 0.004))


def peg(stand, x, y):
    stand.add('bench', 'steel', slab(0.007, 0.007, 0.04, x, y, BOARD_Z - 0.018, 0.0))


def tools(stand):
    a = stand.add
    zt = BOARD_Z - 0.022                                                                       # the tools' middle plane, 22 mm proud
    # Spanners, a graded row, rings down.
    for k, (length, w) in enumerate(((0.18, 0.018), (0.23, 0.023), (0.28, 0.028))):
        x, top = -1.1 + k * 0.085, 2.42
        sp = spanner(length, w)
        a('bench', 'steel', kit.move(sp, x, top - length - 0.02, zt))
        peg(stand, x, top - 0.02)
    # Screwdrivers, tips down, in a holder rail.
    a('bench', 'frame', slab(0.36, 0.02, 0.05, -0.55, 2.3, BOARD_Z - 0.02, 0.004))
    for k in range(3):
        x = -0.64 + k * 0.08
        handle = kit.lathe([(0, 0), (0.008, 0), (0.012, 0.01), (0.014, 0.05), (0.016, 0.085), (0.013, 0.1), (0, 0.1)], 6)
        a('bench', 'yellow' if k % 2 == 0 else 'accent', kit.move(handle, x, 2.31, BOARD_Z - 0.03))
        a('bench', 'rubber', kit.cylinder(0.0155, 0.02, at=(x, 2.375, BOARD_Z - 0.03), segments=6, bevel=0.003))
        a('bench', 'steel', kit.cylinder(0.0035, 0.12 + (k % 3) * 0.04, at=(x, 2.31 - (0.12 + (k % 3) * 0.04) / 2, BOARD_Z - 0.03), segments=6, bevel=0.001))
    # A hammer, head up, on two pegs.
    hx = 0.68
    a('bench', 'steel', slab(0.12, 0.032, 0.03, hx, 2.36, zt - 0.004, 0.005))
    a('bench', 'steel', kit.cylinder(0.019, 0.02, at=(hx - 0.068, 2.36, zt - 0.004), axis='x', segments=6, bevel=0.003))
    claw = kit.extrude([(0.06, -0.012), (0.09, -0.02), (0.11, -0.03), (0.1, -0.008), (0.06, 0.014)], 0.022, bevel=0.002, plane='xy')
    a('bench', 'steel', kit.move(claw, hx, 2.36, zt - 0.004))
    a('bench', 'crate_tan', kit.cylinder(0.012, 0.3, at=(hx, 2.2, zt), segments=6, bevel=0.003, r2=0.009))
    a('bench', 'rubber', kit.cylinder(0.0155, 0.11, at=(hx, 2.1, zt), segments=6, bevel=0.004))
    peg(stand, hx - 0.03, 2.33)
    peg(stand, hx + 0.03, 2.33)
    # Pliers, jaws up.
    for px, s in ((1.05, 1),):
        jaw = kit.extrude([(0, 0), (0.012, 0.0), (0.007, 0.06), (0.0, 0.065), (-0.003, 0.03)], 0.007, bevel=0.0, plane='xy')
        jaw2 = kit.mirror(kit.copy(jaw), 'x')
        a('bench', 'steel', kit.move(kit.join(jaw, jaw2), px, 2.31, zt))
        a('bench', 'steel', kit.cylinder(0.011, 0.016, at=(px, 2.31, zt), axis='z', segments=10, bevel=0.002))
        for sx in (-1, 1):
            a('bench', 'rubber' if s > 0 else 'accent', kit.tube([(px + sx * 0.008, 2.3, zt), (px + sx * 0.02, 2.22, zt), (px + sx * 0.028, 2.12, zt)], 0.0075, segments=6, steps=3))
        peg(stand, px, 2.34)
    # A hacksaw across the lower board, a frame bow, a blade and a pistol grip.
    sx0, sy0 = -0.85, 1.72
    a('bench', 'frame', kit.tube([(sx0 - 0.17, sy0, zt), (sx0 - 0.17, sy0 + 0.09, zt), (sx0, sy0 + 0.1, zt), (sx0 + 0.17, sy0 + 0.09, zt), (sx0 + 0.17, sy0, zt)], 0.008, segments=6, steps=3))
    a('bench', 'steel', slab(0.36, 0.014, 0.003, sx0, sy0, zt, 0.0008))
    grip = kit.extrude([(0, 0), (0.035, 0.0), (0.05, -0.08), (0.03, -0.1), (0.0, -0.09), (-0.01, -0.03)], 0.022, bevel=0.004, plane='xy')
    a('bench', 'rubber', kit.move(grip, sx0 + 0.165, sy0 + 0.012, zt))
    peg(stand, sx0 - 0.08, sy0 + 0.11)
    peg(stand, sx0 + 0.08, sy0 + 0.11)


def screen(stand):
    """The diagnostic screen's housing and stand, round the page's face."""
    a = stand.add
    lean = math.degrees(0.18)
    cx, cy, cz = 0.05, 1.37, 0.34

    def place(bm):
        return kit.move(kit.turn(bm, 'x', lean), cx, cy, cz)
    a('bench', 'case', place(slab(0.58, 0.38, 0.04, 0, -0.01, 0.024, 0.008)))                 # the housing, its front 4 mm behind the face
    for sy in (-1, 1):                                                                         # the bezel's lip round the face
        a('bench', 'frame', place(slab(0.6, 0.022, 0.014, 0, sy * 0.172, 0.0, 0.003)))
    for sx in (-1, 1):
        a('bench', 'frame', place(slab(0.022, 0.322, 0.014, sx * 0.272, 0, 0.0, 0.003)))
    a('bench', 'frame', place(slab(0.6, 0.05, 0.016, 0, -0.205, 0.004, 0.004)))              # the chin, its buttons and a lamp
    for k in range(3):
        a('bench', 'dark', place(slab(0.012, 0.012, 0.01, 0.17 + k * 0.03, -0.205, -0.005, 0.0)))
    a('bench', 'lamp', place(slab(0.008, 0.008, 0.01, -0.24, -0.205, -0.005, 0.0)))
    a('bench', 'case', place(kit.box(0.42, 0.26, 0.05, at=(0, 0, 0.065), bevel=0.012)))      # its rear shell
    a('bench', 'frame', place(slab(0.12, 0.12, 0.03, 0, 0.0, 0.1, 0.004)))                   # the mount
    a('bench', 'frame', slab(0.05, 0.37, 0.035, cx, H + 0.18, 0.47, 0.006))                    # the stand's column
    a('bench', 'steel', kit.cylinder(0.02, 0.07, at=(cx, 1.37, 0.47), axis='x', segments=6, bevel=0.003))  # its tilt hinge
    a('bench', 'frame', slab(0.26, 0.016, 0.16, cx, H + 0.006, 0.4, 0.006))                    # its foot
    a('bench', 'rubber', kit.tube([(cx + 0.02, 1.25, 0.47), (cx + 0.06, 1.1, 0.48), (cx + 0.12, H + 0.02, 0.47), (cx + 0.3, H + 0.012, 0.47)], 0.006, segments=6, steps=3))


def lamp(stand):
    a = stand.add
    for sx in (-1, 1):                                                                         # two arms from the board's head, clear of the sign
        x = sx * 0.88
        a('bench', 'frame', slab(0.07, 0.12, 0.03, x, 2.62, BOARD_Z + 0.005, 0.005))          # the wall bracket
        a('bench', 'steel', kit.cylinder(0.012, 0.05, at=(x, 2.62, BOARD_Z - 0.03), axis='z', segments=6, bevel=0.002))
        a('bench', 'frame', kit.tube([(x, 2.62, BOARD_Z - 0.02), (x, 2.74, 0.45), (x, 2.85, 0.15), (x, 2.86, 0.06)], 0.014, segments=6, steps=5))
        a('bench', 'steel', slab(0.05, 0.036, 0.036, x, 2.86, 0.04, 0.0))   # the knuckle
    shade = kit.extrude([(-0.09, 2.79), (0.07, 2.79), (0.085, 2.84), (0.04, 2.885), (-0.05, 2.885), (-0.1, 2.83)], 1.82, bevel=0.006, plane='zy')
    a('bench', 'case', kit.move(shade, 0, 0, -0.02))
    for sx in (-1, 1):
        a('bench', 'frame', kit.extrude([(-0.095, 2.785), (0.075, 2.785), (0.09, 2.843), (0.042, 2.89), (-0.052, 2.89), (-0.105, 2.832)], 0.02, bevel=0.004, plane='zy', at=(sx * 0.915, 0, -0.02)))
    for k in range(5):                                                                         # cooling fins along its back
        a('bench', 'frame', slab(0.006, 0.03, 0.1, -0.7 + k * 0.35, 2.89, -0.025, 0.001))
    a('bench', 'lamp', slab(1.74, 0.012, 0.1, 0, 2.786, -0.02, 0.003))                         # the lit strip


PIECES = ['frame', 'pedestal', 'top', 'vice', 'work', 'board', 'tools', 'screen', 'lamp']


def build(stand):
    frame(stand)
    pedestal(stand)
    top(stand)
    vice(stand)
    work(stand)
    board(stand)
    tools(stand)
    screen(stand)
    lamp(stand)
