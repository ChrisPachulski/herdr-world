# The crew bay's engine stand and the overhead hoist over it (bays.js cradle(), all but the
# thruster, which bay/thruster.py models). Two nodes, both in the cradle's frame: the origin on
# the floor under the middle of the plinth, +x along the gallery (the thruster's nozzle end), +y
# up, +z toward the back wall, the owner's side toward -z.
#
#   cradle: the plinth (CRADLE, 3.0 x 2.0 x 0.25) as a welded base on six levelling feet, with
#           forklift pockets through its x ends, a tread-plate deck, tie-down rings, a drip tray,
#           two saddles at SADDLES x (a welded pedestal, two pivoting cradle arms with rubber pads
#           at the barrel's radius about THRUSTER_Y, jack screws, a ratchet strap over the barrel),
#           and the diagnostic unit on its castor base on the plinth's corner with its lead to the
#           thruster's service bay.
#   hoist:  the I-beam along z from HOIST_Z[0] to HOIST_Z[1] at HOIST_Y on three hanger rods from
#           the ceiling, end stops, a trolley on the lower flange over the origin, the electric
#           chain hoist under it, two falls of chain to the hook block at HOOK_Y, the hook with its
#           safety latch, a spreader bar at y = 2.19 with shackles, two green slings down to
#           the thruster's lifting lugs at x = +-0.72 (green, so they read apart from the orange
#           ratchet straps), and two floodlights hung from the beam at z = -1.3 and 1.3.
#
# For the page:
#   - the plinth's four side faces are flat and plain from y = 0.036 to 0.246 (the hazard stripe
#     at y = 0.155..0.245): -z face at z = -1.0, +z at 1.0, -x at x = -1.5, +x at 1.5; the
#     forklift pockets open in the x ends only, below y = 0.135.
#   - the sign's place: the -z face, middle (-0.5, 0.09, -1.0), 1.5 x 0.1, facing -z (flat from
#     x = -1.5 to 1.5 and y = 0.036 to 0.246).
#   - the diagnostic unit's screen: a flat face 0.36 x 0.22 (the bezel's opening is 0.38 x 0.24),
#     middle (-1.2, 0.68, -0.912), facing -z and tilted back 0.35 rad (its normal (0, sin 0.35,
#     -cos 0.35)); the page's face at z = -0.915 floats 3 mm in front of it.
#   - the lead ends in a plug at (0.1, 1.05, -0.63), on the thruster's service bay.
#   - the beam's web is flat and plain on both sides, its faces at x = -0.014 and 0.014, from
#     y = HOIST_Y - 0.118 to HOIST_Y + 0.118 along its whole length (the page's tag at z = -3.2
#     and stripes at z = -4.15 and 3.45 sit at x = +-0.016 and +-0.017).
#   - lit faces: the floodlights' 'lamp' faces look down from y = 5.313 at z = -1.3 and 1.3
#     (0.28 x 0.18); the hoist's 'accent' indicator faces -z at (0, 5.28, -0.17).
#   - the page's coolPool and the thruster's removed cover panel (bays.js line 484, hullPlain)
#     are not modelled here.
import math

import kit

TAU = math.tau


def arc(r, a0, a1, n, cy, cz=0.0):
    """Points (z, y) on a circle of radius r about (cz, cy) in a plane across x, angle measured
    from straight down toward +z."""
    return [(cz + r * math.sin(a0 + (a1 - a0) * i / n), cy - r * math.cos(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def band(r0, r1, a0, a1, n, width, x, cy):
    """A curved strip across x: the ring between radii r0 and r1 about the x axis at height cy,
    from angle a0 to a1, width wide along x, centred on x."""
    outline = arc(r1, a0, a1, n, cy) + list(reversed(arc(r0, a0, a1, n, cy)))
    return kit.extrude(outline, width, bevel=0.0, plane='zy', at=(x, 0, 0))


def ring_x(r0, r1, width, x, cy, segments=32):
    """A closed ring round the x axis at height cy (a sling's loop)."""
    bm = kit.lathe([(r0, -width / 2), (r1, -width / 2), (r1, width / 2), (r0, width / 2)], segments, closed=True)
    kit.turn(bm, 'z', -90)
    return kit.move(bm, x, cy, 0)


def torus(R, r, segments=12, sides=5):
    """A ring lying flat in the xz plane about the origin."""
    profile = [(R + r * math.cos(TAU * i / sides - math.pi / 2), r * math.sin(TAU * i / sides - math.pi / 2)) for i in range(sides)]
    return kit.lathe(profile, segments, closed=True)


def hexnut(r, h, at, axis='y'):
    return kit.cylinder(r, h, at=at, axis=axis, segments=6, bevel=min(0.003, h * 0.2))


def at_angle(bm, angle, x, cy):
    """Turns something built with its outward direction along -y (so it sits at the bottom of the
    barrel) round the x axis to angle, then moves it to x and the barrel's height."""
    kit.turn(bm, 'x', -math.degrees(angle))
    return kit.move(bm, x, cy, 0)


# ---------------------------------------------------------------------------------------------
# The stand.

def plinth(stand, M):
    W, D, H = M.CRADLE
    body = kit.box(W, H - 0.03, D, at=(0, 0.03 + (H - 0.03) / 2, 0), bevel=0.004)
    pockets = kit.join(*[kit.box(W + 0.2, 0.09, 0.24, at=(0, 0.085, z), bevel=0.0) for z in (-0.5, 0.5)])
    stand.add('cradle', 'body', kit.carve(body, pockets))
    for z in (-0.5, 0.5):                                                   # the pockets' liners, standing 5 mm proud at each end
        liner = kit.box(W + 0.01, 0.1, 0.25, at=(0, 0.085, z), bevel=0.003)
        liner = kit.carve(liner, kit.box(W + 0.2, 0.07, 0.22, at=(0, 0.085, z), bevel=0.0))
        stand.add('cradle', 'frame', liner)
    for x in (-1.38, 0.0, 1.38):                                            # levelling feet: a rubber pad, a swivel disc, the screw and its lock nut
        for z in (-0.88, 0.88):
            stand.add('cradle', 'rubber', kit.cylinder(0.055, 0.02, at=(x, 0.007, z), segments=8, bevel=0.004, r2=0.045))
            stand.add('cradle', 'steel', kit.cylinder(0.016, 0.03, at=(x, 0.03, z), segments=6, bevel=0.002))
    # The deck: three tread plates with breaks between them, raised lugs on the walkways.
    for x0, x1 in ((-1.48, -0.5), (-0.488, 0.488), (0.5, 1.48)):
        stand.add('cradle', 'top', kit.box(x1 - x0, 0.012, D - 0.04, at=((x0 + x1) / 2, 0.252, 0), bevel=0.003))
    lugs = []
    for row, z0 in enumerate((-0.92,)):
        for i in range(27):
            x = -1.3 + i * 0.1 + (0.05 if row % 2 else 0.0)
            if x < -0.95 and z0 < 0:                                        # under the diagnostic unit
                continue
            if abs(abs(x) - 0.78) < 0.08 and abs(z0) > 0.8:                 # the tie-down rings
                continue
            lug = kit.box(0.05, 0.008, 0.012, bevel=0.0)
            kit.turn(lug, 'y', 45 if (i + row) % 2 else -45)
            lugs.append(kit.move(lug, x, 0.259, z0 + 0.05))
    stand.add('cradle', 'top', kit.join(*lugs))
    for x in (-0.78, 0.78):                                                 # tie-down rings, folded flat on their hinge blocks
        for z in (-0.9, 0.9):
            stand.add('cradle', 'frame', kit.box(0.07, 0.024, 0.04, at=(x, 0.264, z + math.copysign(0.03, z)), bevel=0.004))
            ring = kit.move(torus(0.035, 0.008, 8, 4), x, 0.265, z - math.copysign(0.012, z))
            stand.add('cradle', 'steel', ring)
    # The drip tray between the saddles.
    stand.add('cradle', 'dark', kit.box(0.98, 0.012, 0.86, at=(0, 0.262, 0), bevel=0.003))
    for w, d, x, z in ((1.0, 0.014, 0, -0.44), (1.0, 0.014, 0, 0.44), (0.014, 0.9, -0.5, 0), (0.014, 0.9, 0.5, 0)):
        stand.add('cradle', 'case', kit.box(w, 0.07, d, at=(x, 0.29, z), bevel=0.004))
    stand.add('cradle', 'brass', kit.cylinder(0.018, 0.05, at=(0.35, 0.28, -0.46), axis='z', segments=10, bevel=0.003))
    stand.add('cradle', 'brass', kit.box(0.06, 0.008, 0.012, at=(0.35, 0.305, -0.475), bevel=0.002))


def saddle(stand, M, x):
    R = M.THRUSTER_R
    cy = M.THRUSTER_Y
    stand.add('cradle', 'frame', kit.box(0.4, 0.024, 1.3, at=(x, 0.262, 0), bevel=0.006))   # base plate, bolted down
    for side in (-1, 1):                                                    # the pedestal's two side plates, lightened
        plate = kit.extrude([(-0.6, 0.255), (0.6, 0.255), (0.47, 0.522), (-0.47, 0.522)], 0.022, bevel=0.004, plane='zy', at=(x + side * 0.1, 0, 0))
        holes = kit.join(*[kit.cylinder(0.065, 0.06, at=(x + side * 0.1, 0.39, z), axis='x', segments=8, bevel=0.0) for z in (-0.22, 0.22)])
        stand.add('cradle', 'frame', kit.carve(plate, holes))
    for z in (-0.44, 0.44):                                                 # stiffeners between them
        stand.add('cradle', 'frame', kit.box(0.19, 0.25, 0.018, at=(x, 0.395, z), bevel=0.003))
    stand.add('cradle', 'frame', kit.box(0.26, 0.025, 1.3, at=(x, 0.53, 0), bevel=0.006))  # cap plate
    for zs in (-1, 1):
        arm = kit.extrude(
            [(z, y) for z, y in arc(0.648, 0.42, 1.08, 6, cy)] + [(z, y) for z, y in arc(0.76, 1.08, 0.66, 4, cy)] + [(0.33, 0.538), (0.264, 0.538)],
            0.02, bevel=0.0, plane='zy')
        arms = kit.join(kit.move(kit.copy(arm), x - 0.05, 0, 0), kit.move(arm, x + 0.05, 0, 0))
        pad = band(R - 0.003, 0.652, 0.45, 1.05, 6, 0.15, x, cy)
        pivot = kit.cylinder(0.04, 0.12, at=(x, 0.585, 0.36), axis='x', segments=8, bevel=0.0)
        lugs = kit.join(*[kit.box(0.016, 0.09, 0.1, at=(x + s * 0.078, 0.575, 0.36), bevel=0.0) for s in (-1, 1)])
        pin = kit.cylinder(0.018, 0.2, at=(x, 0.585, 0.36), axis='x', segments=8, bevel=0.0)
        tie = kit.cylinder(0.012, 0.14, at=(x, cy - 0.7 * math.cos(1.0), 0.7 * math.sin(1.0)), axis='x', segments=6, bevel=0.0)
        jack = kit.cylinder(0.016, 0.15, at=(x, 0.612, 0.6), segments=6, bevel=0.0)
        nut = hexnut(0.028, 0.024, (x, 0.58, 0.6))
        seat = kit.box(0.12, 0.03, 0.06, at=(x, 0.69, 0.6), bevel=0.0)
        for mat, b in (('frame', arms), ('rubber', pad), ('frame', pivot), ('frame', lugs), ('steel', pin), ('steel', tie),
                       ('steel', jack), ('steel', nut), ('frame', seat)):
            if zs < 0:
                kit.mirror(b, 'z')                                          # the -z arm: the +z one mirrored
            stand.add('cradle', mat, b)
    # The ratchet strap over the barrel, its end hooks on the arms' tie bars, its ratchet on the -z side.
    sx = x + math.copysign(0.02, x)
    stand.add('cradle', 'strap', band(R + 0.0012, R + 0.007, 1.12, TAU - 1.12, 20, 0.05, sx, cy))
    for a in (1.08, TAU - 1.08):
        hook = kit.box(0.055, 0.012, 0.07, at=(0, -R - 0.03, 0), bevel=0.003)
        stand.add('cradle', 'steel', at_angle(hook, a, sx, cy))
    parts = {
        'frame': [kit.box(0.006, 0.04, 0.12, at=(s * 0.033, -R - 0.026, 0), bevel=0.002) for s in (-1, 1)],
        'steel': [kit.cylinder(0.016, 0.07, at=(0, -R - 0.03, 0.035), axis='x', segments=10, bevel=0.002)]
        + [kit.cylinder(0.024, 0.006, at=(s * 0.03, -R - 0.03, 0.035), axis='x', segments=8, bevel=0.0) for s in (-1, 1)]
        + [kit.box(0.03, 0.006, 0.02, at=(0, -R - 0.06, 0.06), bevel=0.002)],
        'yellow': [kit.turn(kit.box(0.062, 0.012, 0.12, at=(0, -R - 0.055, -0.02), bevel=0.003), 'x', 8, about=(0, -R - 0.03, 0.035))],
        'rubber': [kit.turn(kit.box(0.066, 0.02, 0.04, at=(0, -R - 0.062, -0.065), bevel=0.006), 'x', 8, about=(0, -R - 0.03, 0.035))],
    }
    for mat, pieces in parts.items():
        stand.add('cradle', mat, at_angle(kit.join(*pieces), TAU - 1.55, sx, cy))


def diagnostic(stand, M):
    cx = -1.2
    zf = -0.961                                                             # the front's foot; the slope tilts back 0.35 rad from it
    top = 0.815
    tilt = 0.35
    slope_foot = 0.545
    zt = zf + (top - slope_foot) * math.tan(tilt)
    outline = [(zf, 0.30), (-0.641, 0.30), (-0.641, top), (zt, top), (zf, slope_foot)]
    stand.add('cradle', 'case', kit.extrude(outline, 0.42, bevel=0.012, plane='zy', at=(cx, 0, 0)))
    # Castor base: a frame under it and four small wheels in their forks.
    stand.add('cradle', 'frame', kit.box(0.4, 0.03, 0.3, at=(cx, 0.298, -0.8), bevel=0.006))
    for wx in (-0.16, 0.16):
        for wz in (-0.92, -0.68):
            stand.add('cradle', 'rubber', kit.cylinder(0.02, 0.016, at=(cx + wx, 0.276, wz), axis='x', segments=8, bevel=0.003))
    # The screen's bezel: four bars round a 0.38 x 0.24 opening on the slope, its middle at y 0.68.
    mid_y = 0.68
    mid_z = zf + (mid_y - slope_foot) * math.tan(tilt)
    bars = [kit.box(0.42, 0.02, 0.012, at=(0, s * 0.13, 0)) for s in (-1, 1)] + [kit.box(0.02, 0.28, 0.012, at=(s * 0.2, 0, 0)) for s in (-1, 1)]
    bezel = kit.turn(kit.join(*bars), 'x', math.degrees(tilt))
    n = (0.0, math.sin(tilt), -math.cos(tilt))
    stand.add('cradle', 'dark', kit.move(bezel, cx, mid_y + n[1] * 0.003, mid_z + n[2] * 0.003))
    # Handles: a carry handle on top, a push handle on each side, rubber grips.
    stand.add('cradle', 'steel', kit.tube([(cx - 0.14, top - 0.01, -0.74), (cx - 0.14, top + 0.06, -0.74), (cx + 0.14, top + 0.06, -0.74), (cx + 0.14, top - 0.01, -0.74)], 0.01, segments=6, steps=2))
    stand.add('cradle', 'rubber', kit.cylinder(0.016, 0.18, at=(cx, top + 0.062, -0.74), axis='x', segments=8, bevel=0.004))
    for s in (-1, 1):
        sx = cx + s * 0.21
        stand.add('cradle', 'steel', kit.tube([(sx, 0.7, -0.86), (sx + s * 0.05, 0.7, -0.84), (sx + s * 0.05, 0.7, -0.72), (sx, 0.7, -0.7)], 0.009, segments=6, steps=2))
        slots = [kit.box(0.012, 0.012, 0.18, at=(sx, 0.42 + k * 0.03, -0.78), bevel=0.0) for k in range(5)]
        stand.add('cradle', 'dark', kit.join(*slots))
    # Connectors along the front's foot, a status light and the machine's colour as a stripe.
    for i, (mat, r) in enumerate((('brass', 0.016), ('steel', 0.02), ('steel', 0.02), ('brass', 0.016))):
        px = cx - 0.13 + i * 0.087
        stand.add('cradle', mat, kit.cylinder(r, 0.03, at=(px, 0.4, zf - 0.008), axis='z', segments=8, bevel=0.003))
        stand.add('cradle', 'dark', kit.cylinder(r * 0.6, 0.03, at=(px, 0.4, zf - 0.014), axis='z', segments=6, bevel=0.0))
    stand.add('cradle', 'lamp', kit.cylinder(0.008, 0.01, at=(cx + 0.16, 0.5, zf - 0.002), axis='z', segments=8, bevel=0.002))
    stand.add('cradle', 'accent', kit.box(0.4, 0.014, 0.006, at=(cx, 0.33, zf - 0.001), bevel=0.002))
    # The lead: out of the unit's side, down onto the deck, up to the thruster's service bay.
    path = [(-0.985, 0.42, -0.86), (-0.9, 0.33, -0.88), (-0.62, 0.274, -0.86), (-0.32, 0.42, -0.82), (-0.1, 0.8, -0.76), (0.05, 1.0, -0.68), (0.1, 1.05, -0.66)]
    stand.add('cradle', 'rubber', kit.tube(path, 0.018, segments=6, steps=3))
    stand.add('cradle', 'steel', kit.cylinder(0.03, 0.04, at=(0.1, 1.05, -0.65), axis='z', segments=10, bevel=0.004))
    stand.add('cradle', 'steel', kit.cylinder(0.026, 0.05, at=(-0.975, 0.42, -0.86), axis='x', segments=10, bevel=0.004))


# ---------------------------------------------------------------------------------------------
# The hoist.

def beam(stand, M):
    y = M.HOIST_Y
    z0, z1 = M.HOIST_Z
    run = z1 - z0
    mid = (z0 + z1) / 2
    fw, ft, h, tw = 0.2, 0.022, 0.28, 0.028
    section = [(-fw / 2, -h / 2), (fw / 2, -h / 2), (fw / 2, -h / 2 + ft), (tw / 2, -h / 2 + ft), (tw / 2, h / 2 - ft), (fw / 2, h / 2 - ft),
               (fw / 2, h / 2), (-fw / 2, h / 2), (-fw / 2, h / 2 - ft), (-tw / 2, h / 2 - ft), (-tw / 2, -h / 2 + ft), (-fw / 2, -h / 2 + ft)]
    stand.add('hoist', 'yellow', kit.extrude(section, run, bevel=0.003, plane='xy', at=(0, y, mid)))
    for z, inward in ((z0, 1), (z1, -1)):                                   # end stops: a welded cap, stop blocks and bumpers on the lower flange
        stand.add('hoist', 'yellow', kit.box(0.22, 0.3, 0.016, at=(0, y, z - inward * 0.006), bevel=0.0))
        for sx in (-0.075, 0.075):
            stand.add('hoist', 'dark', kit.box(0.03, 0.06, 0.07, at=(sx, y - h / 2 + ft + 0.028, z + inward * 0.1), bevel=0.0))
            stand.add('hoist', 'rubber', kit.cylinder(0.022, 0.04, at=(sx, y - h / 2 + ft + 0.03, z + inward * 0.15), axis='z', segments=8, bevel=0.0))
    top = y + h / 2
    ceil = M.BAY_H
    for z in (z0 + 0.3, mid, z1 - 0.6):                                     # hangers: ceiling plate, clevis, rod with turnbuckle, clevis, flange clamp
        stand.add('hoist', 'frame', kit.box(0.22, 0.03, 0.22, at=(0, ceil, z), bevel=0.0))
        for yc in (ceil - 0.05, top + 0.045):
            stand.add('hoist', 'frame', kit.join(*[kit.box(0.012, 0.07, 0.06, at=(s * 0.017, yc, z), bevel=0.0) for s in (-1, 1)]))
            stand.add('hoist', 'steel', kit.cylinder(0.008, 0.056, at=(0, yc, z), axis='x', segments=6, bevel=0.0))
            stand.add('hoist', 'steel', kit.cylinder(0.02, 0.02, at=(0, yc, z), axis='x', segments=8, bevel=0.0))
        rod_lo, rod_hi = top + 0.06, ceil - 0.065
        stand.add('hoist', 'steel', kit.cylinder(0.011, rod_hi - rod_lo, at=(0, (rod_lo + rod_hi) / 2, z), segments=6, bevel=0.0))
        tm = (rod_lo + rod_hi) / 2
        stand.add('hoist', 'steel', kit.cylinder(0.02, 0.12, at=(0, tm, z), segments=6, bevel=0.0))
        stand.add('hoist', 'frame', kit.box(0.26, 0.02, 0.12, at=(0, top + 0.008, z), bevel=0.0))
        for s in (-1, 1):
            stand.add('hoist', 'frame', kit.box(0.025, 0.05, 0.12, at=(s * 0.112, top - 0.012, z), bevel=0.0))


def trolley(stand, M):
    y = M.HOIST_Y
    rail = y - 0.14 + 0.022                                                # the lower flange's top, where the wheels run
    for s in (-1, 1):
        plate = kit.extrude([(-0.22, y - 0.27), (0.22, y - 0.27), (0.22, y - 0.08), (0.17, y - 0.02), (-0.17, y - 0.02), (-0.22, y - 0.08)], 0.016, bevel=0.004, plane='zy', at=(s * 0.125, 0, 0))
        stand.add('hoist', 'yellow', plate)
        for wz in (-0.13, 0.13):
            stand.add('hoist', 'steel', kit.cylinder(0.05, 0.05, at=(s * 0.07, rail + 0.05, wz), axis='x', segments=12, bevel=0.005))
            stand.add('hoist', 'dark', kit.cylinder(0.032, 0.014, at=(s * 0.138, rail + 0.05, wz), axis='x', segments=8, bevel=0.003))
    for z in (-0.19, 0.19):                                                 # spacers between the side plates
        stand.add('hoist', 'steel', kit.cylinder(0.016, 0.27, at=(0, y - 0.235, z), axis='x', segments=8, bevel=0.002))
    stand.add('hoist', 'steel', kit.cylinder(0.03, 0.28, at=(0, y - 0.24, 0), axis='x', segments=12, bevel=0.004))   # the load bar
    stand.add('hoist', 'frame', kit.box(0.05, 0.08, 0.07, at=(0, y - 0.28, 0), bevel=0.006))


def hoist_block(stand, M):
    cy = M.HOIST_Y - 0.5
    stand.add('hoist', 'yellow', kit.box(0.2, 0.36, 0.32, at=(0, cy, 0), bevel=0.03, segments=2))
    stand.add('hoist', 'yellow', kit.extrude([(-0.03, cy + 0.17), (0.03, cy + 0.17), (0.025, cy + 0.27), (-0.025, cy + 0.27)], 0.04, bevel=0.004, plane='xy'))
    stand.add('hoist', 'yellow', kit.cylinder(0.15, 0.1, at=(-0.15, cy + 0.02, 0), axis='x', segments=16, bevel=0.015))   # gearbox
    stand.add('hoist', 'case', kit.cylinder(0.12, 0.22, at=(0.2, cy + 0.02, 0), axis='x', segments=16, bevel=0.01))       # motor, finned
    for k in range(2):
        stand.add('hoist', 'case', kit.cylinder(0.134, 0.012, at=(0.13 + k * 0.045, cy + 0.02, 0), axis='x', segments=16, bevel=0.0))
    stand.add('hoist', 'dark', kit.cylinder(0.1, 0.04, at=(0.322, cy + 0.02, 0), axis='x', segments=16, bevel=0.008))      # brake cover
    stand.add('hoist', 'yellow', kit.box(0.12, 0.1, 0.04, at=(0, cy + 0.06, -0.17), bevel=0.008))                         # contactor box
    stand.add('hoist', 'accent', kit.cylinder(0.012, 0.012, at=(0, cy + 0.08, -0.19), axis='z', segments=8, bevel=0.003))
    stand.add('hoist', 'dark', kit.box(0.16, 0.05, 0.12, at=(0, cy - 0.195, 0), bevel=0.008))                             # chain guide
    stand.add('hoist', 'frame', kit.box(0.03, 0.06, 0.02, at=(0, cy - 0.21, 0.13), bevel=0.003))
    bag = kit.loft([{'y': cy - 0.48, 'rx': 0.03, 'rz': 0.03, 'cz': 0.18}, {'y': cy - 0.44, 'rx': 0.075, 'rz': 0.07, 'cz': 0.18, 'n': 2.5},
                    {'y': cy - 0.32, 'rx': 0.085, 'rz': 0.08, 'cz': 0.18, 'n': 3}, {'y': cy - 0.24, 'rx': 0.08, 'rz': 0.075, 'cz': 0.18, 'n': 3},
                    {'y': cy - 0.22, 'rx': 0.07, 'rz': 0.065, 'cz': 0.18, 'n': 3}], segments=16)
    stand.add('hoist', 'rubber', bag, 50)
    stand.add('hoist', 'frame', kit.box(0.03, 0.04, 0.09, at=(0, cy - 0.205, 0.17), bevel=0.003))
    # The pendant control on its cable.
    stand.add('hoist', 'rubber', kit.tube([(-0.06, cy - 0.17, -0.13), (-0.06, 3.2, -0.13)], 0.008, segments=6, steps=1))
    stand.add('hoist', 'yellow', kit.box(0.07, 0.22, 0.06, at=(-0.06, 3.09, -0.13), bevel=0.012))
    for k in range(3):
        stand.add('hoist', 'dark', kit.cylinder(0.012, 0.01, at=(-0.06, 3.14 - k * 0.045, -0.161), axis='z', segments=8, bevel=0.002))


def chain(stand, M):
    top, low = M.HOIST_Y - 0.72, M.HOOK_Y + 0.11
    pitch = 0.09
    links = []
    for fx in (-0.06, 0.06):
        n = int((top - low) / pitch)
        for i in range(n):
            link = torus(0.033, 0.009, 4, 3)
            kit.turn(link, 'x', 90)
            kit.scale(link, y=1.75)
            if i % 2:
                kit.turn(link, 'y', 90)
            links.append(kit.move(link, fx, top - (i + 0.5) * pitch, 0))
    stand.add('hoist', 'steel', kit.join(*links), 60)


def hook_block(stand, M):
    hy = M.HOOK_Y
    cheek = [(-0.08, hy - 0.07), (0.08, hy - 0.07), (0.09, hy + 0.04), (0.06, hy + 0.1), (-0.06, hy + 0.1), (-0.09, hy + 0.04)]
    for s in (-1, 1):
        stand.add('hoist', 'yellow', kit.extrude(cheek, 0.018, bevel=0.005, plane='xy', at=(0, 0, s * 0.045)))
    stand.add('hoist', 'steel', kit.cylinder(0.062, 0.05, at=(0, hy + 0.04, 0), axis='z', segments=12, bevel=0.006))       # sheave
    for bx, by in ((-0.065, hy - 0.05), (0.065, hy - 0.05), (0, hy + 0.08)):
        stand.add('hoist', 'steel', kit.cylinder(0.01, 0.12, at=(bx, by, 0), axis='z', segments=6, bevel=0.0))
    stand.add('hoist', 'steel', kit.cylinder(0.03, 0.04, at=(0, hy - 0.09, 0), segments=12, bevel=0.005))                  # swivel
    hook = [(0, hy - 0.1), (0, hy - 0.14), (-0.03, hy - 0.17), (-0.045, hy - 0.215), (-0.03, hy - 0.255), (0, hy - 0.265), (0.032, hy - 0.25), (0.045, hy - 0.215), (0.04, hy - 0.18), (0.03, hy - 0.165)]
    stand.add('hoist', 'steel', kit.tube([(x, y, 0) for x, y in hook], 0.016, segments=8, steps=2), 50)
    latch = kit.box(0.052, 0.004, 0.016, bevel=0.001)
    kit.turn(latch, 'z', -8)
    stand.add('hoist', 'yellow', kit.move(latch, 0.012, hy - 0.152, 0))
    stand.add('hoist', 'steel', kit.cylinder(0.006, 0.026, at=(-0.012, hy - 0.15, 0), axis='z', segments=8, bevel=0.001))


def spreader(stand, M):
    by = 2.19
    stand.add('hoist', 'yellow', kit.box(1.8, 0.08, 0.08, at=(0, by, 0), bevel=0.008))
    for s in (-1, 1):
        stand.add('hoist', 'yellow', kit.box(0.014, 0.1, 0.1, at=(s * 0.903, by, 0), bevel=0.004))
    def padeye(y0, y1, x):
        sign = 1 if y1 > y0 else -1
        r = 0.035
        pts = [(x - r, y0), (x + r, y0)] + [(x + r * math.cos(a), y1 - sign * r + sign * r * math.sin(a)) for a in [i * math.pi / 6 for i in range(7)]]
        if sign < 0:
            pts = [(x - r, y0), (x + r, y0)] + [(x + r * math.cos(a), y1 + r - r * math.sin(a)) for a in [i * math.pi / 6 for i in range(7)]]
        return kit.extrude(pts, 0.02, bevel=0.003, plane='xy')
    def shackle(px, py, down):
        d = -1 if down else 1
        bow = [(px, py, -0.028), (px, py + d * 0.035, -0.03), (px, py + d * 0.06, 0), (px, py + d * 0.035, 0.03), (px, py, 0.028)]
        stand.add('hoist', 'steel', kit.tube(bow, 0.009, segments=6, steps=2))
        stand.add('hoist', 'steel', kit.cylinder(0.008, 0.075, at=(px, py, 0), axis='z', segments=8, bevel=0.002))
        stand.add('hoist', 'steel', kit.cylinder(0.014, 0.008, at=(px, py, 0.04), axis='z', segments=8, bevel=0.002))
    stand.add('hoist', 'yellow', padeye(by + 0.035, by + 0.085, 0))
    shackle(0, by + 0.06, False)
    for s in (-1, 1):
        stand.add('hoist', 'yellow', padeye(by - 0.035, by - 0.085, s * 0.85))
        shackle(s * 0.85, by - 0.06, True)


def slings(stand, M):
    R, cy = M.THRUSTER_R, M.THRUSTER_Y
    for s in (-1, 1):
        x = s * 0.72
        lug = cy + 0.72                                                     # the thruster's lifting lug's eye, where the sling's lower eye hangs
        stand.add('hoist', 'sling', kit.cylinder(0.03, 0.05, at=(x, lug, 0), axis='z', segments=8, bevel=0.004))
        leg = [(x - 0.03, lug + 0.02), (x + 0.03, lug + 0.02), (s * 0.85 + 0.035, 2.13), (s * 0.85 - 0.035, 2.13)]
        stand.add('hoist', 'sling', kit.extrude(leg, 0.014, bevel=0.002, plane='xy'))
        stand.add('hoist', 'sling', kit.cylinder(0.02, 0.07, at=(s * 0.85, 2.125, 0), axis='x', segments=8, bevel=0.005))


def floodlight(stand, M, z):
    y = M.HOIST_Y
    flange = y - 0.14
    stand.add('hoist', 'frame', kit.box(0.24, 0.016, 0.1, at=(0, flange - 0.006, z), bevel=0.003))
    for s in (-1, 1):
        stand.add('hoist', 'frame', kit.box(0.03, 0.05, 0.1, at=(s * 0.112, flange + 0.01, z), bevel=0.004))
    stand.add('hoist', 'frame', kit.box(0.03, 0.06, 0.03, at=(0, flange - 0.04, z), bevel=0.004))
    stand.add('hoist', 'frame', kit.box(0.38, 0.02, 0.04, at=(0, flange - 0.075, z), bevel=0.004))
    hy = flange - 0.2
    for s in (-1, 1):
        stand.add('hoist', 'frame', kit.box(0.014, 0.13, 0.04, at=(s * 0.183, flange - 0.135, z), bevel=0.003))
        stand.add('hoist', 'dark', kit.cylinder(0.022, 0.024, at=(s * 0.196, hy, z), axis='x', segments=8, bevel=0.004))
    stand.add('hoist', 'case', kit.box(0.32, 0.12, 0.22, at=(0, hy, z), bevel=0.012))
    for k in range(4):
        stand.add('hoist', 'case', kit.box(0.008, 0.03, 0.2, at=(-0.105 + k * 0.07, hy + 0.07, z), bevel=0.0))
    stand.add('hoist', 'dark', kit.box(0.3, 0.012, 0.2, at=(0, hy - 0.062, z), bevel=0.003))
    stand.add('hoist', 'lamp', kit.box(0.28, 0.008, 0.18, at=(0, hy - 0.067, z), bevel=0.002))
    for gx in (-0.06, 0.06):
        stand.add('hoist', 'steel', kit.cylinder(0.004, 0.2, at=(gx, hy - 0.076, z), axis='z', segments=6, bevel=0.0))
    stand.add('hoist', 'rubber', kit.tube([(0.1, hy + 0.06, z + 0.08), (0.1, flange - 0.05, z + 0.1), (0.06, flange - 0.01, z + 0.12)], 0.008, segments=6, steps=2))


def build(stand):
    M = stand.measures
    plinth(stand, M)
    for x in M.SADDLES:
        saddle(stand, M, x)
    diagnostic(stand, M)
    beam(stand, M)
    trolley(stand, M)
    hoist_block(stand, M)
    chain(stand, M)
    hook_block(stand, M)
    spreader(stand, M)
    slings(stand, M)
    for z in (-1.3, 1.3):
        floodlight(stand, M, z)
