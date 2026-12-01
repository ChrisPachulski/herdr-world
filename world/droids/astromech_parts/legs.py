# The astromech's legs: the two outer legs with their shoulders and wedge feet, and the centre leg
# with its smaller foot. The left outer leg and foot are built at x = +LEG_X and mirrored for the
# right. Every ankle turns about x on a round drum, and the leg's foot end is a hollow arc about the
# same axis, so a foot turned 18 degrees either way opens no gap and runs into nothing.
import math

import bmesh
import kit
from astromech_parts import measures as M

XI = M.LEG_X - M.LEG_T / 2                                  # the slab's inner face, 5 mm off the drum
XO = M.LEG_X + M.LEG_T / 2                                  # and its outer face
SHOULDER_R = 0.080                                          # the round top of the shoulder, seen from the side
SHOULDER_TOP_Y = 0.770                                      # floor to the top of the shoulder
STRUT_Y0 = 0.255                                            # the strut ends on the ankle block here
STRUT_HALF = 0.052                                          # half the strut's width, front to back, at its foot
ANKLE_DRUM_R = M.FOOT_H - M.ANKLE_Y                         # the foot's ankle drum reaches the foot's height
ANKLE_GAP = 0.004                                           # between the drum and the leg's arc over it
ANKLE_ARC = math.radians(50)                                # how far round the drum the leg's arc runs
BLOCK_Y0, BLOCK_Y1 = 0.170, STRUT_Y0                        # the ankle block's bottom and top
BLOCK_HALF = 0.062                                          # half its width, front to back
FOOT_SOLE = 0.012                                           # the shell's underside; the dark strip below it
FOOT_TOP = 0.122                                            # the top of the shell's plateau round the drum
FOOT_TAPER = 0.15                                           # the shell narrows this much of its width to the top
CENTRE_L, CENTRE_W, CENTRE_H = 0.26, 0.14, 0.13             # the centre foot
CENTRE_TOP = 0.085                                          # its plateau between the two rails
HUB_R = 0.048                                               # the shoulder hub's white ring
HUB_BORE = 0.032                                            # and the bare metal bore in it
SHOE_Y0 = 0.590                                             # the horseshoe's arms end here
SHOE_IN = 0.046                                             # the horseshoe's inner radius, round the hub
ARCH_Y = 0.026                                              # the foot of the half-round arches, on the side plate
BAR_HALF = 0.050                                            # half the leg bar's width, front to back
NECK_R = 0.05                                               # the centre leg's neck


def solid(outline, depth, x, edge=0.002):
    """A side silhouette (z, y) pushed out depth thick about x, with only its sharp edges bevelled."""
    bm = kit.bevel(kit.extrude(outline, depth, bevel=0, plane='zy', at=(x, 0, 0)), edge)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4], ngon_method='EAR_CLIP')
    return bm


def arc(cz, cy, r, a0, a1, n):
    """Points (z, y) round (cz, cy), angles from straight up toward the front (+z)."""
    return [(cz + r * math.sin(a0 + (a1 - a0) * i / n), cy + r * math.cos(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def rivet(r, h, at):
    """A small domed-flat rivet or bolt head on a face that looks along +x, cheap in triangles."""
    bm = kit.lathe([(0, -h / 2), (r, -h / 2), (r * 0.8, h / 2), (0, h / 2)], 6)
    kit.turn(bm, 'z', -90)
    return kit.move(bm, *at)


def both(model, name, material, bm):
    """A piece of the left leg or foot and its mirror image on the right."""
    model.add(name + '_left', material, kit.copy(bm))
    model.add(name + '_right', material, kit.mirror(bm, 'x'))


def taper(bm, cx, y0, y1, amount):
    """Narrows a piece across x toward its top: amount of its width gone at y1."""
    for v in bm.verts:
        t = min(max((v.co.y - y0) / (y1 - y0), 0.0), 1.0)
        v.co.x = cx + (v.co.x - cx) * (1 - amount * t)
    return bm


def wedge(length, height_sole, lip, top_half, top_y, width, cx):
    """A foot shell: flat underside, a short upright lip, then sloping to a plateau, narrowing up."""
    half = length / 2
    outline = [(-half, height_sole), (half, height_sole), (half, lip), (top_half, top_y), (-top_half, top_y), (-half, lip)]
    return taper(solid(outline, width, cx, 0.003), cx, height_sole, top_y, FOOT_TAPER)


# ---------------------------------------------------------------------------------------------
# The outer leg: shoulder, strut and ankle block, one slab seen from the side.

def leg_outline():
    """The slab's side silhouette: the shoulder's round top, straight sides down past the hub, a
    quick narrowing to the leg bar, and its foot hollowed into an arc over the ankle drum."""
    sy = SHOULDER_TOP_Y - SHOULDER_R
    pts = arc(0, sy, SHOULDER_R, math.pi / 2, -math.pi / 2, 20)       # front, over the top, to the back
    pts += [(-SHOULDER_R, SHOE_Y0 - 0.004), (-BAR_HALF, 0.520), (-BAR_HALF, 0.270), (-0.036, 0.170)]
    pts += arc(0, M.ANKLE_Y, ANKLE_DRUM_R + ANKLE_GAP, -ANKLE_ARC, ANKLE_ARC, 10)
    pts += [(0.036, 0.170), (BAR_HALF, 0.270), (BAR_HALF, 0.520), (SHOULDER_R, SHOE_Y0 - 0.004)]
    return pts


def horseshoe():
    """The raised U on the shoulder's outer face: round over the hub, its two arms down either side
    of the blue leg bar."""
    sy = SHOULDER_TOP_Y - SHOULDER_R
    outer = SHOULDER_R - 0.006
    pts = arc(0, sy, outer, math.pi / 2, -math.pi / 2, 14)
    pts += [(-outer, SHOE_Y0), (-SHOE_IN, SHOE_Y0)]
    pts += arc(0, M.SHOULDER_Y, SHOE_IN, -math.pi / 2, math.pi / 2, 10)
    pts += [(SHOE_IN, SHOE_Y0), (outer, SHOE_Y0)]
    return pts


def build_leg(model):
    shoe_face = XO + 0.004                                  # the horseshoe's outer face
    both(model, 'leg', 'hull', solid(leg_outline(), M.LEG_T, M.LEG_X, 0.0025))
    both(model, 'leg', 'hull', solid(horseshoe(), 0.006, XO + 0.001, 0.0015))

    # The hub: a white ring round a deep bare metal bore, its threads stepped inside.
    ring = kit.lathe([(HUB_BORE, 0.0), (HUB_R, 0.0), (HUB_R, 0.008), (HUB_R - 0.004, 0.012), (HUB_BORE, 0.012)], 28, closed=True)
    kit.turn(ring, 'z', -90)
    both(model, 'leg', 'hull', kit.move(ring, shoe_face - 0.001, M.SHOULDER_Y, 0))
    bore = kit.lathe([(0, -0.001), (HUB_BORE - 0.0004, -0.001), (HUB_BORE - 0.0004, 0.006), (0.027, 0.006), (0.027, 0.004),
                      (0.021, 0.004), (0.021, 0.002), (0, 0.002)], 20)
    kit.turn(bore, 'z', -90)
    both(model, 'leg', 'metal', kit.move(bore, shoe_face, M.SHOULDER_Y, 0))
    both(model, 'leg', 'dark', kit.cylinder(0.009, 0.002, at=(shoe_face + 0.0025, M.SHOULDER_Y, 0), axis='x', segments=16, bevel=0.0005))

    # Under the hub: two square bolt plates down the horseshoe's front arm, and the ribbed bare
    # tube on its back arm.
    for y in (0.640, 0.612):
        both(model, 'leg', 'hull', kit.box(0.004, 0.020, 0.020, at=(shoe_face + 0.002, y, 0.061), bevel=0.001))
        both(model, 'leg', 'metal', rivet(0.0045, 0.004, (shoe_face + 0.005, y, 0.061)))
    both(model, 'leg', 'metal', kit.cylinder(0.008, 0.080, at=(shoe_face + 0.008, 0.628, -0.061), segments=14, bevel=0.0015))
    for y in (0.606, 0.650):
        both(model, 'leg', 'metal', kit.cylinder(0.0098, 0.006, at=(shoe_face + 0.008, y, -0.061), segments=14, bevel=0.001))

    # The blue leg bar: raised on the outer face from inside the horseshoe's mouth down to the
    # ankle, a thicker block where it starts, white ribs across its lower end.
    bar_y0, bar_y1 = 0.300, M.SHOULDER_Y - SHOE_IN + 0.004
    both(model, 'leg', 'accent', kit.box(0.010, bar_y1 - bar_y0, 0.044, at=(XO + 0.005, (bar_y0 + bar_y1) / 2, 0), bevel=0.0015))
    both(model, 'leg', 'accent', kit.box(0.016, 0.026, 0.046, at=(XO + 0.008, bar_y1 - 0.016, 0), bevel=0.002))
    for z in (-0.015, -0.005, 0.005, 0.015):                # the white ribs at the bar's foot
        both(model, 'leg', 'hull', kit.box(0.004, 0.062, 0.0045, at=(XO + 0.011, bar_y0 + 0.040, z), bevel=0.0008))

    # The piston down the bar's front edge: rod, sleeve, knurled collars, its white mount at the top.
    px, pz = XO + 0.016, 0.012
    both(model, 'leg', 'metal', kit.cylinder(0.0042, 0.200, at=(px, 0.500, pz), segments=10, bevel=0.001))
    both(model, 'leg', 'metal', kit.cylinder(0.0075, 0.080, at=(px, 0.440, pz), segments=10, bevel=0.0015))
    for y in (0.402, 0.482):
        both(model, 'leg', 'metal', kit.cylinder(0.0090, 0.006, at=(px, y, pz), segments=10, bevel=0.001))
    both(model, 'leg', 'hull', kit.box(0.012, 0.012, 0.018, at=(px - 0.002, 0.398 - 0.008, pz), bevel=0.0015))

    # The two thin pistons up the bar's front face, blue sleeves, into the ankle block.
    for dx in (-0.018, 0.018):
        x = M.LEG_X + dx
        both(model, 'leg', 'metal', kit.cylinder(0.0042, 0.150, at=(x, 0.335, BAR_HALF + 0.008), segments=10, bevel=0.001))
        both(model, 'leg', 'accent', kit.box(0.012, 0.028, 0.010, at=(x, 0.300, BAR_HALF + 0.008), bevel=0.0015))
        both(model, 'leg', 'hull', kit.box(0.013, 0.014, 0.012, at=(x, 0.405, BAR_HALF + 0.006), bevel=0.002))

    # The back face: a raised plate with three dark slots and a blue tag low on it.
    both(model, 'leg', 'hull', kit.box(0.058, 0.200, 0.004, at=(M.LEG_X, 0.395, -BAR_HALF - 0.001), bevel=0.0012))
    for y in (0.445, 0.462, 0.479):
        both(model, 'leg', 'dark', kit.box(0.036, 0.006, 0.002, at=(M.LEG_X, y, -BAR_HALF - 0.0035), bevel=0.0005))
    both(model, 'leg', 'accent', kit.box(0.020, 0.020, 0.004, at=(M.LEG_X, 0.330, -BAR_HALF - 0.003), bevel=0.001))

    # The collar where the bar meets the ankle block.
    collar = [(-0.058, STRUT_Y0 - 0.002), (0.058, STRUT_Y0 - 0.002), (0.056, STRUT_Y0 + 0.012), (-0.056, STRUT_Y0 + 0.012)]
    both(model, 'leg', 'hull', solid(collar, M.LEG_T + 0.006, M.LEG_X + 0.0035, 0.0015))

    # The ankle: the white block, the blue bracelet round its top, and the bare cylinder through
    # its outer face, front to back, capped at both ends; a white lug holds it.
    both(model, 'leg', 'hull', kit.box(M.LEG_T + 0.006, BLOCK_Y1 - BLOCK_Y0, 2 * BLOCK_HALF, at=(M.LEG_X + 0.0035, (BLOCK_Y0 + BLOCK_Y1) / 2, 0), bevel=0.004))
    bx0, bx1 = XI + 0.001, XO + 0.010
    both(model, 'leg', 'accent', kit.box(bx1 - bx0, 0.024, 2 * BLOCK_HALF + 0.008, at=((bx0 + bx1) / 2, 0.232, 0), bevel=0.002))
    cyl_x, cyl_y = XO + 0.017, 0.196
    both(model, 'leg', 'hull', kit.box(0.018, 0.030, 0.050, at=(XO + 0.009, cyl_y, 0), bevel=0.002))
    both(model, 'leg', 'metal', kit.cylinder(0.010, 0.170, at=(cyl_x, cyl_y, 0), axis='z', segments=12, bevel=0.0015))
    for z in (-0.085, 0.085):
        both(model, 'leg', 'metal', kit.cylinder(0.0125, 0.014, at=(cyl_x, cyl_y, z), axis='z', segments=12, bevel=0.003))
    both(model, 'leg', 'hull', kit.box(0.060, 0.026, 0.008, at=(M.LEG_X, 0.200, BLOCK_HALF + 0.002), bevel=0.002))


# ---------------------------------------------------------------------------------------------
# The outer foot: the wedge shell, its dark strip, the side plates and half-rounds, the ankle drum,
# the box behind it, the hoses.

def build_foot(model):
    cx = M.LEG_X
    both(model, 'foot', 'hull', wedge(M.FOOT_L, FOOT_SOLE, 0.034, 0.062, FOOT_TOP, M.FOOT_W, cx))
    both(model, 'foot', 'dark', kit.box(M.FOOT_W - 0.016, FOOT_SOLE + 0.003, M.FOOT_L - 0.024, at=(cx, (FOOT_SOLE + 0.003) / 2, 0), bevel=0.002))
    for z in (-0.105, 0.105):                               # the rollers showing in the strip, front and back
        both(model, 'foot', 'metal', kit.cylinder(0.010, M.FOOT_W - 0.03, at=(cx, 0.010, z), axis='x', segments=10, bevel=0.0015))
    for k in range(4):                                      # the slots along the toe's front lip
        x = cx + (k - 1.5) * 0.030
        both(model, 'foot', 'dark', kit.box(0.020, 0.008, 0.004, at=(x, 0.024, M.FOOT_L / 2 + 0.0005), bevel=0.0008))

    # Each side: a raised plate following the shell's outline, a half-round arch stepped on it.
    lean = math.degrees(math.atan2(M.FOOT_W / 2 * FOOT_TAPER, FOOT_TOP - FOOT_SOLE))
    plate = [(-0.140, 0.020), (0.140, 0.020), (0.140, 0.036), (0.090, 0.084), (-0.090, 0.084), (-0.140, 0.036)]
    for side in (1, -1):
        edge = cx + side * M.FOOT_W / 2
        parts = [(solid(plate, 0.006, edge, 0.0012), 'hull')]
        for r, t in ((0.054, 0.010), (0.030, 0.014)):
            half = arc(0, ARCH_Y, r, math.pi / 2, -math.pi / 2, 12)
            parts.append((solid(half, t, edge, 0.0012), 'hull'))
        for bm, mat in parts:
            kit.turn(bm, 'z', side * lean, about=(edge, FOOT_SOLE, 0))
            both(model, 'foot', mat, bm)

    # The ankle drum the leg turns on, its bare cap outside and the groove ring round it.
    drum_x0, drum_x1 = XI + 0.003, XO + 0.007
    both(model, 'foot', 'hull', kit.cylinder(ANKLE_DRUM_R, drum_x1 - drum_x0, at=((drum_x0 + drum_x1) / 2, M.ANKLE_Y, 0), axis='x', segments=32, bevel=0.003))
    both(model, 'foot', 'dark', kit.cylinder(ANKLE_DRUM_R - 0.006, 0.006, at=(drum_x1 + 0.001, M.ANKLE_Y, 0), axis='x', segments=24, bevel=0.001))
    both(model, 'foot', 'metal', kit.cylinder(0.020, 0.010, at=(drum_x1 + 0.004, M.ANKLE_Y, 0), axis='x', segments=18, bevel=0.002))
    both(model, 'foot', 'accent', kit.box(0.10, 0.020, 0.010, at=(cx, FOOT_TOP - 0.006, 0.058), bevel=0.0015))

    # The box on the back slope behind the drum, two bare pegs on it.
    box = [(-0.052, 0.112), (-0.052, 0.140), (-0.086, 0.140), (-0.086, 0.094)]
    both(model, 'foot', 'hull', solid(box, 0.060, cx, 0.002))
    for dx in (-0.015, 0.015):
        both(model, 'foot', 'metal', kit.cylinder(0.006, 0.014, at=(cx + dx, 0.146, -0.069), segments=10, bevel=0.0015))

    # The two hoses: out of the drum's front either side, over the toe's slope, sagging past the
    # toe's lip toward its middle and back into the front of the shell.
    for side in (1, -1):
        x0 = cx + side * 0.032
        pts = [(x0, 0.132, 0.034), (x0 + side * 0.004, 0.144, 0.062), (x0 + side * 0.004, 0.118, 0.120), (x0 - side * 0.006, 0.066, 0.166),
               (x0 - side * 0.016, 0.036, 0.172), (x0 - side * 0.022, 0.040, 0.152), (x0 - side * 0.024, 0.056, 0.128)]
        both(model, 'foot', 'hose', kit.tube(pts, 0.0055, segments=6, steps=2))


# ---------------------------------------------------------------------------------------------
# The centre leg and its foot.

def build_centre(model):
    # The neck, up inside the body, with its collar and the yoke that straddles the foot's knuckle.
    neck_y0 = 0.178
    model.add('leg_centre', 'hull', kit.box(2 * NECK_R, M.CENTRE_NECK_Y1 - neck_y0, 2 * NECK_R, at=(0, (neck_y0 + M.CENTRE_NECK_Y1) / 2, 0), bevel=0.004))
    model.add('leg_centre', 'hull', kit.box(2 * NECK_R + 0.012, 0.016, 2 * NECK_R + 0.012, at=(0, 0.206, 0), bevel=0.003))
    for y in (0.240, 0.275):                                # the panel lines round the post
        model.add('leg_centre', 'dark', kit.box(2 * NECK_R + 0.002, 0.003, 2 * NECK_R + 0.002, at=(0, y, 0), bevel=0.0005))
    # The blue block on the post's front and the two knurled bare pegs side by side on it.
    model.add('leg_centre', 'accent', kit.box(0.066, 0.024, 0.012, at=(0, 0.186, NECK_R + 0.005), bevel=0.002))
    for x in (-0.020, 0.020):
        model.add('leg_centre', 'metal', kit.cylinder(0.0075, 0.036, at=(x, 0.186, NECK_R + 0.026), axis='z', segments=12, bevel=0.0015))
        model.add('leg_centre', 'metal', kit.cylinder(0.0095, 0.010, at=(x, 0.186, NECK_R + 0.040), axis='z', segments=12, bevel=0.002))
    model.add('leg_centre', 'hull', kit.box(0.104, 0.028, 0.066, at=(0, 0.164, 0), bevel=0.003))
    cheek = [(-0.030, 0.165)] + arc(0, M.CENTRE_ANKLE_Y, 0.030, -math.pi / 2, -math.pi * 3 / 2, 12)[1:-1] + [(0.030, 0.165)]
    for x in (-0.041, 0.041):
        model.add('leg_centre', 'hull', solid(list(reversed(cheek)), 0.014, x, 0.0015))
    model.add('leg_centre', 'metal', kit.cylinder(0.010, 0.104, at=(0, M.CENTRE_ANKLE_Y, 0), axis='x', segments=16, bevel=0.0015))

    # The foot: a low wedge, two rails rising either side of the knuckle to its full height.
    model.add('foot_centre', 'hull', wedge(CENTRE_L, 0.010, 0.028, 0.050, CENTRE_TOP, CENTRE_W, 0))
    model.add('foot_centre', 'dark', kit.box(CENTRE_W - 0.016, 0.013, CENTRE_L - 0.022, at=(0, 0.0065, 0), bevel=0.002))
    rail = [(-0.095, 0.030), (0.095, 0.030), (0.034, CENTRE_H), (-0.034, CENTRE_H)]
    for side in (1, -1):
        x = side * 0.061
        model.add('foot_centre', 'hull', solid(rail, 0.014, x, 0.002))
        model.add('foot_centre', 'metal', kit.cylinder(0.014, 0.006, at=(side * 0.070, M.CENTRE_ANKLE_Y, 0), axis='x', segments=20, bevel=0.0015))
        half = arc(0, 0.016, 0.042, math.pi / 2, -math.pi / 2, 12)
        bm = solid(half, 0.006, side * 0.066, 0.0012)
        model.add('foot_centre', 'hull', bm)
    model.add('foot_centre', 'hull', kit.cylinder(0.026, 0.066, at=(0, M.CENTRE_ANKLE_Y, 0), axis='x', segments=24, bevel=0.003))
    model.add('foot_centre', 'accent', kit.box(0.060, 0.014, 0.010, at=(0, CENTRE_TOP - 0.010, 0.060), bevel=0.0015))
    for k in range(4):                                      # the slots along the toe's front lip
        model.add('foot_centre', 'dark', kit.box(0.020, 0.008, 0.004, at=((k - 1.5) * 0.028, 0.020, CENTRE_L / 2 + 0.0005), bevel=0.0008))


def build(model):
    build_leg(model)
    build_foot(model)
    build_centre(model)
