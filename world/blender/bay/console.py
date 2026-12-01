# The crew bay's console by the glass: two pedestals with vent louvres on a kick plinth, a
# modesty panel between them, a top that slopes down 0.12 rad toward the operator with a keyboard
# set into it (its key caps modelled, in rows), a trackball and a jog wheel, two banks of lit
# buttons and a lip in the machine's colour along the operator's edge; behind, the big screen's
# housing, bezel, stand and cable drop, and two small readouts' housings on short stalks.
#
# Frame: measures.py's. The console alone faces the other way: the operator stands on its +z
# side (the gallery), its screen stands on the -z edge (the glass) facing +z. Metres; the floor
# at y = 0; the footprint's middle at x = z = 0. The top's middle is at y = 1.05 (as bays.js
# desk() has it), its surface 30 mm over that.
#
# For the page:
#   - The big screen: a face SCREEN = 2.5 x 1.25 centred at (0, 1.80, -0.423) (bays.js: y = h +
#     0.15 + 0.625 cos 0.28, z = -0.25 - 0.625 sin 0.28), leaning back 0.28 rad (its top toward
#     -z), facing +z. Left free: the housing's front is 5 mm behind it, the bezel's lip stands
#     round it outside its edges, the bottom bezel ('accent') under its lower edge.
#   - The two readouts: faces 0.42 x 0.26 centred at (+-1.2, 1.29, -0.05), rotation (-0.5,
#     -+0.35, 0, 'YXZ') as bays.js sets them (tilted back 0.5 rad, turned in toward the middle),
#     facing +z before the turn. Left free the same way.
#   - The keyboard is geometry now: the page's drawn 'keys' face on the top goes.
#   - Lit: the button caps in 'lamp' and the trackball's ring in 'accent'.
import math

import kit

W, D, H = 2.8, 1.0, 1.05                                    # width, depth, the top's middle height
SLOPE = 0.12                                                # the top's fall toward the operator (+z)
PX = W / 2 - 0.36                                           # the pedestals' middles (+-x)
PZ, PD = -0.1, D - 0.22                                     # the pedestals' middle and depth along z
PF = PZ + PD / 2                                            # the pedestals' operator face
SCREEN_AT = (0.0, 1.80, -0.423)
SCREEN_LEAN = 0.28


def slab(w, h, d, x, y, z, bevel=0.004):
    return kit.box(w, h, d, at=(x, y, z), bevel=bevel if bevel >= 0.0025 else 0.0)


def deck(bm):
    """From the top's own frame (y = 0 its surface, flat) onto the sloped top."""
    return kit.move(kit.turn(bm, 'x', math.degrees(SLOPE)), 0, H + 0.03, 0)


def on_screen(bm):
    """From the screen's own frame (its face on z = 0, facing +z) to where it stands."""
    return kit.move(kit.turn(bm, 'x', -math.degrees(SCREEN_LEAN)), *SCREEN_AT)


def on_readout(s):
    def place(bm):
        kit.turn(bm, 'x', -math.degrees(0.5))
        kit.turn(bm, 'y', -s * math.degrees(0.35))
        return kit.move(bm, s * 1.2, 1.29, -0.05)
    return place


def body(stand):
    a = stand.add
    a('console', 'dark', slab(W - 0.12, 0.08, D - 0.3, 0, 0.04, PZ, 0.006))                  # the kick plinth
    for s in (-1, 1):
        x = s * PX
        a('console', 'body', slab(0.62, 0.93, PD, x, 0.07 + 0.465, PZ, 0.01))                 # the pedestal
        a('console', 'body', slab(0.54, 0.5, 0.014, x, 0.38, PF + 0.004, 0.005))             # its service door
        for y in (0.2, 0.56):                                                                  # the door's hinges
            a('console', 'steel', kit.cylinder(0.009, 0.05, at=(x - s * 0.272, y, PF + 0.014), segments=6, bevel=0.002))
        a('console', 'steel', slab(0.02, 0.12, 0.02, x + s * 0.22, 0.42, PF + 0.016, 0.004))  # its pull
        for gx in (-1, 1):                                                                     # its quarter-turn latches
            a('console', 'steel', kit.cylinder(0.01, 0.01, at=(x + gx * 0.24, 0.6, PF + 0.012), axis='z', segments=6, bevel=0.002))
        for y0, n in ((0.73, 5), (0.15, 0)):                                                   # the vent louvres
            if not n:
                continue
            a('console', 'dark', slab(0.46, 0.22, 0.01, x, y0 + 0.1, PF + 0.001, 0.003))
            for k in range(n):
                blade = slab(0.45, 0.034, 0.008, x, y0 + 0.02 + k * 0.042, PF + 0.008, 0.0)
                a('console', 'body', kit.turn(blade, 'x', -35, about=(x, y0 + 0.02 + k * 0.042, PF + 0.008)))
        a('console', 'frame', slab(0.5, 0.024, 0.02, x, 0.72, PF + 0.008, 0.004))            # the louvres' sill
        a('console', 'dark', slab(0.5, 0.06, 0.01, x, 0.11, PF + 0.001, 0.003))              # a low intake
    a('console', 'body', slab(W - 2 * PX - 0.6, 0.75, 0.04, 0, 0.58, 0.1, 0.006))           # the modesty panel
    for y in (0.36, 0.7):                                                                      # its stiffeners
        a('console', 'frame', slab(W - 2 * PX - 0.6, 0.04, 0.02, 0, y, 0.125, 0.004))
    a('console', 'frame', slab(W - 2 * PX - 0.6, 0.05, 0.05, 0, 0.985, 0.3, 0.006))          # the apron rail under the top
    a('console', 'dark', slab(0.5, 0.1, 0.06, 0, 0.9, 0.05, 0.008))                           # the cable tray behind the panel


def top(stand):
    a = stand.add
    a('console', 'top', deck(slab(W + 0.1, 0.06, D + 0.1, 0, -0.03, 0, 0.012)))             # the sloped top
    a('console', 'accent', deck(slab(W - 0.1, 0.035, 0.03, 0, -0.012, 0.56, 0.01)))          # the lip along the operator's edge
    # The keyboard: a case set into the top and its key caps in rows.
    kx, kz = -0.22, 0.24
    a('console', 'case', deck(slab(0.56, 0.026, 0.21, kx, 0.002, kz, 0.008)))
    a('console', 'dark', deck(slab(0.53, 0.01, 0.18, kx, 0.012, kz, 0.003)))
    pitch = 0.0195
    rows = [[1.0] * 13, [1.5] + [1.0] * 11 + [1.5], [1.75] + [1.0] * 10 + [2.25], [2.25] + [1.0] * 9 + [2.75], [1.5, 1.25, 6.5, 1.25, 1.5]]
    for r, row in enumerate(rows):
        z = kz - 0.068 + r * 0.034
        x = kx - 0.255
        for units in row:
            w = units * pitch
            cap = kit.cylinder(0.0105, 0.012, at=(0, 0, 0), segments=4, bevel=0.002, r2=0.0085)
            kit.turn(cap, 'y', 45)
            kit.scale(cap, x=(w - 0.004) / 0.0148, z=1.0 if r else 0.8)
            a('console', 'case' if r and units == 1.0 else 'frame', deck(kit.move(cap, x + w / 2, 0.022, z)))
            x += w
    # The trackball in its cup, and the jog wheel.
    tx, tz = 0.2, 0.24
    a('console', 'case', deck(kit.cylinder(0.055, 0.03, at=(tx, 0.0, tz), segments=14, bevel=0.008)))
    a('console', 'accent', deck(kit.cylinder(0.042, 0.006, at=(tx, 0.017, tz), segments=14, bevel=0.002)))
    a('console', 'dark', deck(kit.ball(0.034, at=(tx, 0.024, tz), segments=12, rings=6)))
    for sx in (-1, 1):
        a('console', 'case', deck(slab(0.045, 0.012, 0.03, tx + sx * 0.035, 0.006, tz + 0.078, 0.004)))   # its two keys
    a('console', 'case', deck(kit.cylinder(0.05, 0.016, at=(0.36, 0.0, 0.25), segments=12, bevel=0.004)))
    a('console', 'steel', deck(kit.cylinder(0.04, 0.03, at=(0.36, 0.012, 0.25), segments=12, bevel=0.005)))
    a('console', 'rubber', deck(kit.cylinder(0.008, 0.02, at=(0.385, 0.033, 0.25), segments=6, bevel=0.002)))
    # Two banks of lit buttons.
    for bx in (-0.75, 0.72):
        a('console', 'dark', deck(slab(0.3, 0.014, 0.17, bx, 0.002, 0.18, 0.004)))
        for r in range(2):
            for c in range(4):
                lit = (r + c + (bx > 0)) % 3
                a('console', ('lamp', 'accent', 'case')[lit], deck(kit.cylinder(0.014, 0.016, at=(bx - 0.105 + c * 0.07, 0.012, 0.13 + r * 0.075), segments=6, bevel=0.003)))
        a('console', 'yellow', deck(slab(0.05, 0.012, 0.05, bx + (0.17 if bx > 0 else -0.17), 0.004, 0.2, 0.004)))   # a guarded switch's cover


def screen(stand):
    a = stand.add
    sw, sh = 2.5, 1.25
    a('console', 'case', on_screen(slab(sw + 0.1, sh + 0.1, 0.05, 0, 0, -0.03, 0.01)))       # the housing, its front 5 mm behind the face
    a('console', 'frame', on_screen(slab(sw + 0.1, 0.045, 0.024, 0, sh / 2 + 0.0235, -0.004, 0.006)))   # the bezel's lip: top and sides
    for sx in (-1, 1):
        a('console', 'frame', on_screen(slab(0.045, sh + 0.02, 0.024, sx * (sw / 2 + 0.0235), 0, -0.004, 0.006)))
    a('console', 'accent', on_screen(slab(sw + 0.14, 0.07, 0.03, 0, -sh / 2 - 0.036, -0.002, 0.01)))  # the bottom bezel
    a('console', 'case', on_screen(slab(sw - 0.2, sh - 0.15, 0.08, 0, 0.0, -0.09, 0.03)))   # the rear shell
    for k in range(7):                                                                         # its cooling ribs
        a('console', 'frame', on_screen(slab(0.02, 0.6, 0.02, -0.9 + k * 0.3, 0.2, -0.135, 0.0)))
    a('console', 'frame', on_screen(slab(0.42, 0.42, 0.06, 0, -0.1, -0.16, 0.008)))          # the mount
    a('console', 'frame', slab(0.18, 0.56, 0.11, 0, 1.40, -0.56, 0.012))                       # the stand's column
    for sx in (-1, 1):
        a('console', 'frame', slab(0.02, 0.3, 0.14, sx * 0.1, 1.28, -0.5, 0.004))             # its gussets
    a('console', 'frame', deck(slab(0.56, 0.022, 0.19, 0, 0.0, -0.455, 0.006)))              # its base plate
    for sx in (-1, 1):
        for sz in (-0.51, -0.4):
            a('console', 'steel', deck(kit.cylinder(0.012, 0.016, at=(sx * 0.23, 0.012, sz), segments=6, bevel=0.002)))
    a('console', 'rubber', kit.tube([(0.2, 1.62, -0.62), (0.24, 1.35, -0.64), (0.26, 1.1, -0.6), (0.28, 0.85, -0.55), (0.3, 0.6, -0.52)], 0.016, segments=8, steps=4))  # the cable drop
    a('console', 'rubber', kit.tube([(-0.2, 1.62, -0.62), (-0.23, 1.35, -0.64), (-0.25, 1.1, -0.6), (-0.27, 0.85, -0.55), (-0.29, 0.6, -0.52)], 0.011, segments=6, steps=4))
    for sx in (-1, 1):
        a('console', 'frame', slab(0.05, 0.03, 0.05, sx * 0.25, 1.1, -0.6, 0.004))           # the cable clamps


def readouts(stand):
    a = stand.add
    for s in (-1, 1):
        place = on_readout(s)
        a('console', 'case', place(slab(0.47, 0.31, 0.035, 0, 0, -0.022, 0.006)))             # the housing, 4.5 mm behind the face
        for sy in (-1, 1):
            a('console', 'frame', place(slab(0.49, 0.022, 0.014, 0, sy * 0.141, -0.002, 0.004)))
        for sx in (-1, 1):
            a('console', 'frame', place(slab(0.022, 0.26, 0.014, sx * 0.221, 0, -0.002, 0.004)))
        a('console', 'case', place(slab(0.3, 0.18, 0.05, 0, 0, -0.06, 0.012)))               # its back
        a('console', 'frame', kit.cylinder(0.022, 0.2, at=(s * 1.2, 1.16, -0.12), segments=10, bevel=0.004))   # the stalk
        a('console', 'steel', deck(kit.cylinder(0.04, 0.02, at=(s * 1.2, 0.004, -0.12), segments=10, bevel=0.004)))  # its collar


PIECES = ['body', 'top', 'screen', 'readouts']


def build(stand):
    body(stand)
    top(stand)
    screen(stand)
    readouts(stand)
