# Spindle's platters part: the five platters I to V, their hub collars, the core's cage and keel,
# the four read-arms, the four lift thrusters, the two nav lamps and the beacon under the keel.
#
# Frame: the contract's, in ship coordinates (+z the nose, +y up, the deck at y 0, +x port);
# build.py moves every piece to its node's pivot. Each platter is its own node ('platter_1' to
# 'platter_5', turning about z on the spine's axis (0, AXIS_Y)); everything else is on 'body'.
#
# Each platter is a shallow lens with a narrow white rim band: a web in 'platter' thick at the hub
# (half thickness 0.215 at radius 1.50, inside the collar) bending through two more rings down
# to 0.05 at R - 0.06, sunk at its outer edge into a white tyre in 'band' (flat faces 0.115 wide at
# +-0.07, a 45-degree shoulder smoothed round to the edge at radius R, |dz| 0.025 there).
# The web's own edge runs well inside the tyre, so the web can take fewer sides than the rim: its
# faces are so nearly flat that smooth shading hides the facets.
#
# For the page:
# - 'platter': two faces per platter, smooth surfaces of revolution about (0, AXIS_Y, z) for z in
#   M.PLATTERS, facing +z and -z; free from radius 1.60 (the collar's rim) out to R - 0.16 (the
#   band's inner edge); the face lies at |dz| 0.215 at radius 1.50 (inside the collar), then
#   0.05 + 0.165 (1 - t) ** 1.4 at t 0.35 and 0.7 of the way from 1.72 to R - 0.06 and 0.05 there
#   (a lens, straight between those rings: about 0.20 where it leaves the collar at 1.60), and
#   about 0.055 to 0.066 at R - 0.16. No relief: the tracks, sixteen radial seams, 24 hub bolts,
#   numerals and the leading arc are all drawn.
# - 'band': the white tyre, faces at |dz| 0.07 from R - 0.16 to R - 0.045, edge at radius R.
# - 'collar': five drums at the platters' z, radius M.HUB_R, 0.6 long, bore M.HUB_INNER, 4.5 cm
#   chamfers, 48 sides; the rim (radius 1.6, |dz| < 0.255) is a plain cylinder for collarFace.
# - the lift thrusters' mouths are exactly M.lifter_mouth(x, y, z)[0], axes (s, -c, 0) as there.
# - the nav lamps' balls are centred on M.NAV_LAMPS; the beacon's ball on M.BEACON.
# - between collars nothing stands inside radius 1.25; the cage's ribs fill 1.255 to 1.36.
# - the nav lamps' stays leave collar III at z -1.40 along y 5.0; nothing of theirs passes |x| 4.08.
import math

import kit
import shipkit
import measures as M

AY = M.AXIS_Y
WEB_SIDES = 16                         # the web's edge hides in the tyre and its faces are nearly flat
BAND_SIDES = (56, 64, 72, 64, 56)      # the rim's own outline, I to V
BAND_SMOOTH = 55.0                     # the tyre's shoulder reads as one rounded edge
COLLAR_SIDES = 48                      # the budget's most: chords of 21 cm, smoothed


def on_axis(bm, z):
    """A shape lathed round y, laid along z on the spine's axis at z."""
    shipkit.aim(bm, '+z')
    return kit.move(bm, 0.0, AY, z)


def plain_drum(r, h, segments, c=0.0):
    """A closed drum round y, length h, its rims chamfered c (none when 0)."""
    if c <= 0:
        return kit.lathe([(0.0, -h / 2), (r, -h / 2), (r, h / 2), (0.0, h / 2)], segments)
    return kit.lathe([(0.0, -h / 2), (r - c, -h / 2), (r, -h / 2 + c), (r, h / 2 - c), (r - c, h / 2), (0.0, h / 2)], segments)


def turned_box(w, h, d, at, degrees, bevel=0.0):
    """A box turned about z by degrees, then put at at."""
    bm = kit.box(w, h, d, bevel=bevel)
    kit.turn(bm, 'z', degrees)
    return kit.move(bm, *at)


###############
# The platters
###############

def web_half(R, t):
    """The web's half thickness at t (0 at radius 1.72, 1 at R - 0.06): a lens."""
    return 0.05 + 0.165 * (1.0 - t) ** 1.4


def web(R):
    """The platter's web: a lens, thick at the hub, thin where it sinks into the tyre."""
    e = R - 0.06
    ring = [(M.PLATTER_HOLE + 0.02, web_half(R, 0.0))] + [(1.72 + (e - 1.72) * t, web_half(R, t)) for t in (0.35, 0.7, 1.0)]
    bottom = [(r, -h) for r, h in ring]
    top = [(r, h) for r, h in reversed(ring)]
    return kit.lathe(bottom + top, WEB_SIDES, closed=True)


def band(R, sides):
    """The rim tyre: flat faces 0.115 wide at +-0.07, a shoulder rounded by shading, the edge at R."""
    i = R - M.PLATTER_BAND
    pts = [(i, -0.07), (R - 0.045, -0.07), (R, -0.025), (R, 0.025), (R - 0.045, 0.07), (i, 0.07)]
    return kit.lathe(pts, sides, closed=True)


def collar():
    """A hub collar: radius 1.6, 0.6 long, bore 1.32, 4.5 cm chamfers, the rim a plain cylinder."""
    r, h, b, c = M.HUB_R, M.HUB_THICK / 2, M.HUB_INNER, 0.045
    return kit.lathe([(b, -h), (r - c, -h), (r, -h + c), (r, h - c), (r - c, h), (b, h)], COLLAR_SIDES, closed=True)


def platters(stand):
    for k, ((_, z, R), sides) in enumerate(zip(M.PLATTERS, BAND_SIDES)):
        node = 'platter_%d' % (k + 1)
        stand.add(node, 'platter', on_axis(web(R), z))
        stand.add(node, 'band', on_axis(band(R, sides), z), smooth=BAND_SMOOTH)
        stand.add('body', 'collar', on_axis(collar(), z), smooth=40.0)


###############
# The core's cage and keel
###############

def cage(stand):
    rib = [(1.255, -0.04), (1.36, -0.016), (1.36, 0.016), (1.255, 0.04)]  # a ring frame 10 cm deep, its broad foot inward
    rl = M.CAGE_R + 0.01                                                 # the longerons' tubes sink 2 cm into the bores
    for z0, z1 in M.GAPS:
        for d in M.CAGE_RIBS:
            stand.add('body', 'steel', on_axis(kit.lathe(rib, 20, closed=True), z1 - d), smooth=40.0)
        for a in M.CAGE_LONGERONS:
            x, y = rl * math.sin(a), AY + rl * math.cos(a)
            tube = on_axis(kit.lathe([(0.0, z0 - 0.1), (0.03, z0 - 0.1), (0.03, z1 + 0.1), (0.0, z1 + 0.1)], 6), 0.0)
            stand.add('body', 'steel', kit.move(tube, x, y - AY, 0.0))
    keel(stand)


def keel(stand):
    w, d, y = M.KEEL
    z0, z1 = M.CORE_Z0, M.CORE_Z1
    stand.add('body', 'dark', kit.box(w, d, z1 - z0, at=(0.0, y, (z0 + z1) / 2), bevel=0.02))
    for zc in M.SKID_CROSS:                                              # doublers where the cross tubes bolt on
        stand.add('body', 'plate', kit.box(w + 0.024, d + 0.012, 0.5, at=(0.0, y - 0.004, zc), bevel=0.0))
    stations = []
    for z0g, z1g in M.GAPS:
        for f in (0.2, 0.5, 0.8):
            zs = z0g + (z1g - z0g) * f
            if all(abs(zs - c) > 0.4 for c in M.SKID_CROSS) and abs(zs - M.BEACON[2]) > 0.15:
                stations.append(zs)
    for zs in stations:                                                  # stiffeners between the lightening pockets
        stand.add('body', 'dark', kit.box(w + 0.016, d + 0.008, 0.035, at=(0.0, y - 0.002, zs), bevel=0.0))


###############
# The read-arms
###############

def arms(stand):
    radii = [p[2] for p in M.PLATTERS]
    for i, (z0, z1) in enumerate(M.GAPS):
        zm = (z0 + z1) / 2
        a = M.ARM_BEARING if i in (0, 2) else -M.ARM_BEARING
        reach = min(radii[i], radii[i + 1]) - M.ARM_INSET
        ga, gb = z0 - 0.045, z1 + 0.045                                  # onto the collars' tops, 2 cm clear of the webs (|dz| 0.22)
        gy = M.GANTRY_Y
        stand.add('body', 'metal', kit.box(0.22, 0.03, gb - ga, at=(0.0, gy + 0.005, (ga + gb) / 2), bevel=0.0))   # the rail's base plate
        stand.add('body', 'metal', kit.box(0.08, 0.05, gb - ga - 0.04, at=(0.0, gy + 0.04, (ga + gb) / 2), bevel=0.0))  # its head
        stand.add('body', 'dark', kit.box(0.26, 0.06, 0.36, at=(0.0, gy + 0.075, zm), bevel=0.0))   # the carriage
        for s in (-1.0, 1.0):                                            # the pivot's yoke
            stand.add('body', 'metal', kit.box(0.2, 0.18, 0.03, at=(0.0, M.ARM_PIVOT_Y - 0.02, zm + s * 0.14), bevel=0.0))
        pivot = (0.0, M.ARM_PIVOT_Y, zm)
        stand.add('body', 'dark', kit.move(on_axis(plain_drum(0.1, 0.24, 12), 0.0), 0.0, M.ARM_PIVOT_Y - AY, zm))
        stand.add('body', 'bright', kit.move(on_axis(plain_drum(0.05, 0.34, 6), 0.0), 0.0, M.ARM_PIVOT_Y - AY, zm))  # the pin and its caps
        head = (math.sin(a) * reach, AY + math.cos(a) * reach, zm)
        dx, dy = head[0] - pivot[0], head[1] - pivot[1]
        length = math.hypot(dx, dy)
        arm = kit.lathe([(0.0, 0.0), (0.05, 0.0), (0.028, length), (0.0, length)], 8)
        shipkit.along(arm, (dx, dy, 0.0))
        stand.add('body', 'metal', kit.move(arm, *pivot))
        out = math.degrees(math.atan2(dx, dy))
        stand.add('body', 'dark', turned_box(0.16, 0.10, 0.30, head, -out, bevel=0.012))
        eye_at = (head[0] + dx / length * 0.052, head[1] + dy / length * 0.052, head[2])
        stand.add('body', 'glass', turned_box(0.1, 0.012, 0.2, eye_at, -out))  # the sensor's window on its outer face


###############
# The lift thrusters
###############

def lifters(stand):
    L = M.LIFTER_BELL[2]
    shell = [(0.0, 0.0), (0.10, 0.0), (0.08, 0.07), (0.143, L), (0.128, L), (0.07, 0.085), (0.0, 0.085)]
    liner = [(0.0, 0.08), (0.074, 0.08), (0.132, L - 0.012), (0.124, L - 0.012), (0.064, 0.092), (0.0, 0.092)]
    for x, y, z in M.LIFTERS:
        mouth, axis = M.lifter_mouth(x, y, z)
        for profile, paint in ((shell, 'bell'), (liner, 'bell_inside')):
            bm = kit.lathe(profile, 16)
            shipkit.along(bm, axis)
            stand.add('body', paint, kit.move(bm, x, y, z))
        face = z - 0.13 if z > 0 else z + 0.13                          # the collar's open face the lug bolts to
        z0, z1 = (face - 0.012, z + 0.11) if z > 0 else (z - 0.11, face + 0.012)
        stand.add('body', 'dark', kit.box(0.24, 0.23, z1 - z0, at=(x, 3.835, (z0 + z1) / 2), bevel=0.0))


###############
# The nav lamps and the beacon
###############

def lamps(stand):
    _, zc, R3 = M.PLATTERS[2]
    for x, y, z, paint in M.NAV_LAMPS:
        s = 1.0 if x > 0 else -1.0
        for dz in (-0.13, 0.13):                                         # the caliper's two faired cheeks, 2.5 cm off the tyre's faces
            stand.add('body', 'dark', kit.ball(0.12, at=(s * (R3 - 0.04), y, zc + dz), segments=10, rings=5, squash=(1.0, 0.6, 0.3)))
        stand.add('body', 'dark', shipkit.beam((s * 3.97, y, zc - 0.14), (s * 3.97, y, zc + 0.14), 0.05, segments=8))  # the bridge outside the rim
        stand.add('body', paint, kit.ball(M.NAV_LAMP_R, at=(x, y, z), segments=10, rings=5))
        stay_z, foot = -1.40, R3 - 0.16
        stand.add('body', 'metal', shipkit.beam((s * 1.52, y, stay_z), (s * foot, y, stay_z), 0.03, segments=5))
        stand.add('body', 'metal', shipkit.beam((s * foot, y, stay_z - 0.02), (s * (R3 - 0.08), y, zc - 0.13), 0.03, segments=5))
    bx, by, bz = M.BEACON
    stand.add('body', 'dark', kit.move(plain_drum(0.06, 0.07, 12, 0.012), bx, M.KEEL[2] - M.KEEL[1] / 2 - 0.025, bz))
    stand.add('body', 'lamp_red', kit.ball(0.05, at=(bx, by, bz), segments=10, rings=5))


def build(stand):
    platters(stand)
    cage(stand)
    arms(stand)
    lifters(stand)
    lamps(stand)
