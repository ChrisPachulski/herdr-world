"""Wrap the four connected lights around the fitted bow in the game frame."""
import math

import numpy as np
import beak


# Outer eyebrow and sill traced on 13 and 50. The ends lift farther
# from the pitched shoulder than the centre, as seen along the side.
# x, aft z, forward z, rise over the crown
RAILS = [
    (0.,   8.24, 9.17, .045),
    (.42,  8.23, 9.14, .051),
    (.70,  8.17, 9.09, .050),
    (.80,  8.15, 9.00, .055),
    (.96,  7.99, 8.58, .055),
    (1.20, 7.82, 8.27, .059),
    (1.47, 7.60, 8.06, .068),
    (1.71, 7.34, 7.84, .080),
    (1.89, 7.14, 7.62, .093),
]


def inlay(skin, slot):
    """Stand a stepped surround on the final mould without recutting the loft.

    The leading quarter glass and its little rear light share one piece
    behind the raised bar. fitGlass welds the packed geometry to assign
    one UV strip to each of the four continuous pieces.
    """
    frame = slot('visor_frame')
    glass = slot('visor_glass')
    wall = slot('visor_wall')
    ink = slot('ink')
    stations, aft, fore, rise = np.asarray(RAILS).T
    frames = {}

    def point(x, distance, height):
        u = abs(x)
        back, front, lift = [np.interp(u, stations, col) for col in (aft, fore, rise)]
        z = back + distance * (front - back) - .048
        if u>.75:
            x += math.copysign(.083*min(1.,(u-.75)/.5),x)
        # Sweep each rear post across the shoulder in the transverse
        # direction. A constant-x post collapses to a slit in profile.
        x += math.copysign(.335, x) * (distance-.5) * min(1., max(0., (u-.75)/.45))
        if z not in frames:
            beam, top, rail, _ = beak.frame(np.array([z]))
            frames[z] = beam[0], top[0], rail[0]
        width, crown, waist = frames[z]
        y = waist + (crown - waist) * math.sqrt(max(0, 1 - (x / width)**2))
        # A shoulder is seen edge-on in 13. Carry the top rail above
        # the crown there and let its trailing edge fall down the cheek.
        # Soften the fold where the outer light joins the pilot panes.
        y += lift*.86 + .004 * distance + height
        y -= .08*math.exp(-((u-1.63)/.36)**2)*(1-distance)
        return skin.verts.new((x, y, z))

    def face(points, key):
        f = skin.faces.new(points)
        f.material_index = key
        f.smooth = key in (frame, glass)
        for loop in f.loops:
            for layer in skin.loops.layers.float_color.values():
                loop[layer] = (1., 1., 1., 1.)

    def join(left, right, keys, side):
        for i, key in enumerate(keys):
            face((left[i], left[i+1], right[i+1], right[i])[::side], key)

    # Two 22 mm ink rails, a green rim and a small return into the panes.
    profile = [
        (0., -.003), (.024, .019), (.146, .029), (.176, .012),
        (.176, .002), (.50, .002), (.825, .002),
        (.825, .012), (.855, .030), (.975, .019), (1., -.003)
    ]
    outer = [(0.,ink), (.020,frame), (.042,ink), (.109,glass), (.43,glass), (.885,glass),
             (.908,ink), (.934,frame), (.957,ink), (.985,glass),
             (1.18,glass), (1.31,glass), (1.43,glass), (1.575,glass),
             (1.706,glass), (1.780,ink), (1.799,frame), (1.868,ink), (1.890,ink)]
    central = None
    borders = []
    for side in (1, -1):
        previous = None
        rim = []
        for x, paint in outer:
            if central is not None and x == 0:
                row = central
            else:
                # Clip the pane corners gradually into the post.
                end = max(0., (x - 1.78) / .11)
                corner = .046 if x in (.042, .885, .934, 1.780) else 0.
                row = []
                for k, (t, height) in enumerate(profile):
                    if 4 <= k <= 6 and paint != glass:
                        height = .012
                    if k in (3,4,6,7):
                        t += math.copysign(corner, .5-t)
                    t += (.5-t) * .34 * end**2
                    row.append(point(side*x, t, height))
                if x == 0:
                    central = row
            if previous:
                join(previous, row, [ink, frame, ink, wall, paint, paint,
                                     wall, ink, frame, ink], side)
            previous = row
            rim.append(row)
        # Return the outer inked flange into the evaluated skin.
        borders.append([row[0] for row in rim] + rim[-1][1:-1] +
                       [row[-1] for row in reversed(rim)])
        # Short rear light in side elevation. Keep the glass continuous
        # behind this bridge so its reflection crosses both apertures.
        post = None
        for x, paint in [(1.401, ink), (1.422, frame), (1.479, ink), (1.500, ink)]:
            row = [point(side*x, t, .020) for t in (.130, .50, .87)]
            if post:
                join(post, row, [paint, paint], side)
            post = row
    boundary = borders[0] + borders[1][-2:0:-1]
    buried = [skin.verts.new((v.co.x, v.co.y-.105, v.co.z)) for v in boundary]
    for i, v in enumerate(boundary):
        face((boundary[i-1], v, buried[i], buried[i-1]), frame)
    skin.normal_update()
