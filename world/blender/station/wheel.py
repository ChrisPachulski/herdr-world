# The station's habitat ring, its six spokes and the hub's drum: the 'wheel' node, which the page
# turns about z through HUB (once in 150 s). Built in the hall's own frame at true size, in metres,
# around HUB = (0, 118, 387): the ring lies in the plane z = 387, its tube's middle RING_R = 175 from
# the hub. +y is up, the hall lies toward -z (the side of the ring the owner sees through the glass).
#
# The ring is 24 pressure-hull segments of 15 degrees joined at frames (heavier frames where the
# spokes land, every 60 degrees). Each segment's section is a flattened tube: a flat roof toward
# the hub carrying two skylight strips between rails, flat side walls (toward -z and +z) carrying
# two decks of windows set back between raised bands, and a flat floor outward with plating either
# side of a service trench and its main. Every fourth segment carries an airlock on one side. The
# spokes are tubes with ring frames, an elevator rail down each face and a car on the hall's side,
# flaring into the drum and into the ring's roof, with tension stays from each spoke to the roof
# midway between spokes. The hub is a drum of radius 18, 28 long, with a bearing collar toward the
# spine (-z), a domed end cap (+z) with a docking port and antennae, and three radial ports.
#
# For the page:
#   - Pivot: HUB; the wheel turns about z. Everything here is in the wheel node.
#   - The amber rim lights (radius RING_R + RING_TUBE + 0.5 = 187.5, every 30 degrees, z = 0) stay
#     clear: the frames there reach out to 186.5, so each light sits 1 m off a frame.
#   - The bearing collar's hole is radius 7.2 about the z axis from z = -22 to -13.6 (from HUB):
#     the spine (radius 6.5) passes through it without touching.
#   - Lit paints: 'window', 'window_cool' (windows, skylights, elevator car) and 'collar' (airlock,
#     dock and port rings). No flat face is left for a picture.
#   - Points: the cap's dock mouth at HUB + (0, 0, 22.9); radial ports' mouths at radius 23.4,
#     z = +5, angles 30, 150 and 270 degrees (from +x toward +y); the dish mast top at
#     HUB + (12 cos 45, 12 sin 45, 30.5).
import math
import random

import bmesh
import bpy
from mathutils import Vector

import kit

SEGMENTS = 24                  # pressure-hull segments round the ring
STEPS = 7                      # sweep steps per segment: 168 round the big circle
HULL = [(-9.5, -7.0), (-9.5, 7.0), (-7.8, 10.6), (-5.5, 12.0), (5.0, 12.0), (8.5, 11.0),
        (10.8, 8.0), (10.8, -8.0), (8.5, -11.0), (5.0, -12.0), (-5.5, -12.0), (-7.8, -10.6)]   # the section: (out from the tube's middle, along z)
ROWS = [(-3.9, -1.6), (0.4, 2.7)]                       # window decks on the side walls (radial span)
BANDS = [(-5.4, -4.3), (-1.2, 0.0), (3.1, 4.2)]         # raised bands framing them
DEG = math.pi / 180.0


def build(stand):
    M = stand.measures
    H = Vector(M.HUB)
    R = M.RING_R
    rng = random.Random(387)
    parts = {}

    def bm_of(mat):
        if mat not in parts:
            parts[mat] = bmesh.new()
        return parts[mat]

    def put(mat, shape):
        mesh = bpy.data.meshes.new('wheel-part')
        shape.to_mesh(mesh)
        shape.free()
        bm_of(mat).from_mesh(mesh)
        bpy.data.meshes.remove(mesh)

    def radial(a):
        return Vector((math.cos(a), math.sin(a), 0.0))

    def tangent(a):
        return Vector((-math.sin(a), math.cos(a), 0.0))

    def at(a, dr=0.0, dz=0.0, r=None):
        """The point at angle a round the hub, dr out from the tube's middle (or at radius r), dz along z."""
        return H + radial(a) * ((R if r is None else r) + dr) + Vector((0, 0, dz))

    def sweep(mat, prof, a0, a1, steps):
        """A closed solid: the section prof [(dr, dz)] swept round the hub from a0 to a1, capped."""
        bm = bm_of(mat)
        rings = [[bm.verts.new(at(a0 + (a1 - a0) * i / steps, dr, dz)) for dr, dz in prof] for i in range(steps + 1)]
        n = len(prof)
        for lo, hi in zip(rings, rings[1:]):
            for j in range(n):
                k = (j + 1) % n
                bm.faces.new((lo[j], lo[k], hi[k], hi[j]))
        bm.faces.new(rings[0])
        bm.faces.new(list(reversed(rings[-1])))

    def rect(r0, r1, z0, z1):
        return [(r0, z0), (r1, z0), (r1, z1), (r0, z1)]

    def block(mat, c, u, v, w, hu, hv, hw):
        """A box centred on c, half sizes hu, hv, hw along the unit axes u, v, w."""
        bm = bm_of(mat)
        vs = [bm.verts.new(c + u * (su * hu) + v * (sv * hv) + w * (sw * hw)) for su in (-1, 1) for sv in (-1, 1) for sw in (-1, 1)]
        for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
            bm.faces.new([vs[i] for i in f])

    def rod(mat, p, q, r, segs=12, r2=None, bevel=0.2):
        """A cylinder (a cone with r2) from p to q."""
        d = q - p
        shape = kit.cylinder(r, d.length, segments=segs, bevel=bevel, r2=r2)
        bmesh.ops.rotate(shape, verts=shape.verts, cent=(0, 0, 0), matrix=Vector((0, 1, 0)).rotation_difference(d.normalized()).to_matrix())
        kit.move(shape, *((p + q) / 2))
        put(mat, shape)

    def round_z(profile, mat, segs=48, closed=False):
        """A lathe about the hub's z axis; profile is [(radius, z from HUB)]."""
        shape = kit.lathe(profile, segs, closed=closed)
        kit.turn(shape, 'x', 90)                                # the lathe's y becomes z
        kit.move(shape, *H)
        put(mat, shape)

    def scaled(prof, f):
        return [((dr - 0.65) * f + 0.65, dz * f) for dr, dz in prof]

    # The ring: hull segments, frames, window decks, roof skylights, floor plating, airlocks.
    seg = 360.0 / SEGMENTS
    for i in range(SEGMENTS):
        a0, a1 = i * seg * DEG, (i + 1) * seg * DEG
        mid = (a0 + a1) / 2
        sweep('hull', HULL, a0 + 0.3 * DEG, a1 - 0.3 * DEG, STEPS)              # the pressure hull
        heavy = i % (SEGMENTS // M.SPOKES) == 0
        f, w = (1.1, 1.3) if heavy else (1.07, 0.8)
        sweep('hull_dark', scaled(HULL, f), a0 - w * DEG, a0 + w * DEG, 2)        # the frame at its start

        for side in (-1, 1):                                                      # the side walls' bands
            for r0, r1 in BANDS:
                sweep('hull_light', rect(r0, r1, side * 11.7, side * 12.7) if side > 0 else rect(r0, r1, -12.7, -11.7), a0 + 0.6 * DEG, a1 - 0.6 * DEG, 4)

        lock = i % 4 == 2
        lock_side = -1 if i % 8 == 2 else 1
        arc = (a1 - a0 - 2.0 * DEG) * R
        count = 8
        for side in (-1, 1):                                                      # windows, set back between the bands
            for r0, r1 in ROWS:
                for k in range(count):
                    t = (k + 0.5) / count * arc - arc / 2
                    if lock and side == lock_side and abs(t) < 5.5:
                        continue
                    a = mid + t / R
                    roll = rng.random()
                    mat = 'window' if roll < 0.5 else 'window_cool' if roll < 0.7 else 'window_off'
                    block(mat, at(a, (r0 + r1) / 2, side * 12.0), radial(a), tangent(a), Vector((0, 0, 1)), (r1 - r0) / 2, 1.5, 0.25)

        for p0, p1 in ((0.15, 0.36), (0.39, 0.61), (0.64, 0.85)):                # roof: skylight panes
            b0, b1 = a0 + (a1 - a0) * p0, a0 + (a1 - a0) * p1
            for side in (-1, 1):
                sweep('window', rect(-9.75, -9.2, 2.6, 5.2) if side > 0 else rect(-9.75, -9.2, -5.2, -2.6), b0, b1, 2)
        for z0, z1 in ((-6.4, -5.6), (-2.2, -1.4), (1.4, 2.2), (5.6, 6.4)):     # roof: rails beside them
            sweep('frame', rect(-10.2, -9.2, z0, z1), a0 + 0.9 * DEG, a1 - 0.9 * DEG, 4)

        for p0, p1 in ((0.06, 0.34), (0.36, 0.64), (0.66, 0.94)):                # floor: plates either side of the trench
            b0, b1 = a0 + (a1 - a0) * p0, a0 + (a1 - a0) * p1
            for side in (-1, 1):
                mat = 'hull_light' if rng.random() < 0.5 else 'hull'
                sweep(mat, rect(10.5, 11.4, 1.3, 7.6) if side > 0 else rect(10.5, 11.4, -7.6, -1.3), b0, b1, 2)
        pipe = [(10.9 + 0.7 * math.cos(j * math.pi / 3), 0.7 * math.sin(j * math.pi / 3)) for j in range(6)]
        sweep('hull_dark', pipe, a0 + 0.5 * DEG, a1 - 0.5 * DEG, 4)               # the trench's main

        if lock:                                                                  # an airlock on one side wall
            c = at(mid, -0.6)
            z = Vector((0, 0, lock_side))
            rod('hull_light', c + z * 11.0, c + z * 16.5, 3.4, 16, bevel=0.4)
            rod('collar', c + z * 15.0, c + z * 15.9, 3.95, 16, bevel=0.2)
            rod('hull_dark', c + z * 16.3, c + z * 16.8, 2.4, 16, bevel=0.15)
            for s in (-1, 1):                                                     # its guide rails
                block('frame', c + tangent(mid) * (s * 4.6) + z * 13.0, radial(mid), tangent(mid), z, 3.0, 0.4, 1.6)

    # The spokes: a tube with ring frames, elevator rails, a car, flares into the drum and the roof.
    spoke_r = 3.6
    for k in range(M.SPOKES):
        a = k * math.tau / M.SPOKES
        S = lambda r: H + radial(a) * r
        rod('hull', S(17.0), S(160.0), spoke_r, 14, bevel=0.3)
        rod('hull_dark', S(16.0), S(24.0), spoke_r * 1.35, 16, r2=spoke_r, bevel=0.3)  # a slim flare into the drum
        rod('hull_dark', S(147.0), S(166.4), spoke_r, 16, r2=7.0, bevel=0.3)      # flare into the roof
        for r in range(40, 141, 20):                                              # ring frames
            rod('hull_dark', S(r - 0.6), S(r + 0.6), 4.5, 14, bevel=0.25)
        for side in (-1, 1):                                                      # elevator rails on both faces
            block('frame', S(90.0) + Vector((0, 0, side * 3.9)), radial(a), tangent(a), Vector((0, 0, 1)), 60.0, 0.7, 0.6)
        car = rng.uniform(55.0, 135.0)                                            # a car on the hall's side
        block('hull_light', S(car) + Vector((0, 0, -5.6)), radial(a), tangent(a), Vector((0, 0, 1)), 2.3, 2.0, 1.3)
        block('window', S(car) + Vector((0, 0, -6.95)), radial(a), tangent(a), Vector((0, 0, 1)), 1.4, 1.4, 0.2)
        b = a + math.pi / M.SPOKES                                                # tension stays to the roof midway
        anchor = at(b, -9.5)
        block('hull_dark', anchor, radial(b), tangent(b), Vector((0, 0, 1)), 0.7, 2.2, 1.0)
        rod('frame', S(118.0), anchor + radial(b) * 0.4, 0.45, 6, bevel=0.1)
        a2 = a + math.tau / M.SPOKES
        rod('frame', H + radial(a2) * 118.0, anchor + radial(b) * 0.4, 0.45, 6, bevel=0.1)

    # The hub: drum, belts, end cap with dock and antennae, radial ports, bearing collar.
    round_z([(0, -14.0), (16.6, -14.0), (18.0, -12.6), (18.0, 12.6), (16.6, 14.0), (0, 14.0)], 'hull')
    for zc in (-9.5, 9.5):
        round_z([(17.6, zc - 1.0), (18.8, zc - 1.0), (18.8, zc + 1.0), (17.6, zc + 1.0)], 'hull_dark', closed=True)
    round_z([(0, 13.5), (17.4, 13.5), (17.4, 15.0), (15.5, 16.6), (10.0, 17.8), (0, 18.2)], 'hull_light')
    z = Vector((0, 0, 1))
    rod('hull_dark', H + z * 17.5, H + z * 22.5, 3.4, 20, bevel=0.3)            # the end cap's dock
    rod('collar', H + z * 21.2, H + z * 22.0, 4.2, 20, bevel=0.2)
    rod('hull_light', H + z * 22.4, H + z * 22.9, 2.6, 20, bevel=0.15)
    for k, ang in enumerate((45, 225)):                                           # antennae on the cap
        foot = H + radial(ang * DEG) * 12.0
        rod('frame', foot + z * 17.0, foot + z * (29.5 if k == 0 else 34.0), 0.35, 8, bevel=0.08)
        rod('hull_dark', foot + z * 17.2, foot + z * 18.6, 1.0, 10, bevel=0.15)
    dish = H + radial(45 * DEG) * 12.0
    rod('radiator', dish + z * 29.0, dish + z * 30.5, 0.5, 20, r2=3.2, bevel=0.1)
    for ang in (30, 150, 270):                                                    # radial ports between the spokes
        u = radial(ang * DEG)
        base = H + z * 5.0
        rod('hull_light', base + u * 16.5, base + u * 23.4, 2.8, 16, bevel=0.3)
        rod('collar', base + u * 21.6, base + u * 22.5, 3.5, 16, bevel=0.2)
    round_z([(7.2, -22.0), (12.5, -22.0), (13.6, -20.9), (13.6, -18.5), (15.6, -17.8), (15.6, -15.2), (14.5, -13.6), (7.2, -13.6)], 'hull_dark', closed=True)
    for j in range(16):                                                           # the collar's brackets
        ang = j * math.tau / 16
        block('frame', H + radial(ang) * 15.9 + z * -16.5, radial(ang), tangent(ang), z, 0.6, 0.8, 1.6)

    for mat, bm in parts.items():
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        stand.add('wheel', mat, bm)
