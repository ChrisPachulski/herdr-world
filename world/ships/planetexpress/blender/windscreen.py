"""Wrap the four connected lights around the fitted bow in the game frame."""
import math

import numpy as np
import beak


# Outer eyebrow and sill traced on 13 and 50. The ends lift farther
# from the pitched shoulder than the centre, as seen along the side.
# x, aft z, forward z, rise over the crown
RAILS = [
    (0.,   8.14, 8.87, .041),
    (.42,  8.11, 8.84, .042),
    (.70,  8.03, 8.78, .044),
    (.80,  7.99, 8.73, .045),
    (.96,  7.91, 8.62, .046),
    (1.20, 7.77, 8.41, .050),
    (1.47, 7.58, 8.20, .058),
    (1.71, 7.35, 7.91, .070),
    (1.89, 7.20, 7.78, .080),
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
        if u>.82:
            x += math.copysign(.014*min(1.,(u-.82)/.5),x)
        # Sweep each rear post across the shoulder in the transverse
        # direction. A constant-x post collapses to a slit in profile.
        x += math.copysign(.314, x) * (distance-.5) * min(1., max(0., (u-.82)/.45))
        if z not in frames:
            beam, top, rail, _ = beak.seat(np.array([z]))
            frames[z] = beam[0], top[0], rail[0]
        width, crown, waist = frames[z]
        y = waist + (crown - waist) * math.sqrt(max(0, 1 - (x / width)**2))
        # A shoulder is seen edge-on in 13. Carry the top rail above
        # the crown there and let its trailing edge fall down the cheek.
        # Soften the fold where the outer light joins the pilot panes.
        y += lift*.77 + .004 * distance + height
        y -= .005*math.exp(-((u-1.63)/.36)**2)*(1-distance)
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
        (0., -.003), (.014, .011), (.082, .012), (.093, .006),
        (.093, .007), (.50, .006), (.907, .007),
        (.907, .006), (.918, .012), (.986, .010), (1., -.003)
    ]
    outer = [(0.,ink), (.22,glass), (.22,glass), (.43,glass), (.7,glass), (.8,glass), (.815,glass),
             (.833,frame), (.874,frame), (.882,frame), (.96,glass),
             (1.18,glass), (1.31,glass), (1.43,glass), (1.459,glass), (1.477,glass), (1.575,glass),
             (1.706,glass), (1.800,glass), (1.826,frame), (1.87,frame), (1.89,ink)]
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
                end = max(0., (x - 1.80) / .09)
                corner = .087 if x in (.815, .867, 1.43, 1.477, 1.8) else 0.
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
                join(previous, row, [frame, frame, ink, wall, paint, paint,
                                     wall, ink, frame, frame], side)
            previous = row
            rim.append(row)
        # The aft quarter light has a thin green glazing bead on the
        # pane. Keeping this as a bridge lets the loader map the panorama.
        last = None
        for post in (1.433,1.469):
            row = [point(side*post, t, .014) for t in (.087, .50, .913)]
            if last:
                join(last,row,[frame,frame],side)
            last=row
        # Return the outer inked flange into the evaluated skin.
        borders.append([row[0] for row in rim] + rim[-1][1:-1] +
                       [row[-1] for row in reversed(rim)])
    boundary = borders[0] + borders[1][-2:0:-1]
    buried = [skin.verts.new((v.co.x, v.co.y-.105, v.co.z)) for v in boundary]
    for i, v in enumerate(boundary):
        face((boundary[i-1], v, buried[i], buried[i-1]), frame)
    skin.normal_update()
