"""Planet Express engine room in metres, after frames 55 and 34.
Build from factory startup. The entrance is on z=0, engines aft at positive z.
"""

import math
import os
import sys

import bmesh
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, *[os.pardir] * 3, 'droids'))
sys.dont_write_bytecode = True
import kit

OUT = os.path.abspath(os.path.join(HERE, '..', 'engine.glb'))
W, L, H = 4.25, 8.65, 4.38
S, Z, R = 1.905, 7.0, 1.335
TAU = math.tau
sin, cos = math.sin, math.cos
HEX = {
    'plate': '#46180F',
    'wall': '#42160F',
    'panel': '#39130E',
    'crown': '#2B100B',
    'seam': '#160605',
    'edge': '#56281C',
    'rivet': '#280B08',
    'flagstone': '#5C3826',
    'grout': '#432A1C',
    'lip': '#995336',
    'beam': '#1B1705',
    'brass': '#4C3915',
    'shell': '#1D0608',
    'shellLight': '#30090B',
    'skirt': '#150305',
    'flange': '#320809',
    'ring': '#430E09',
    'stud': '#40100F',
    'ink': '#0E0108',
    'mouth': '#5B200E',
    'lampSlots': '#E93D03',
    'ember': '#881805',
    'red': '#4C0A0B',
    'hazard': '#6A4806',
    'glass': '#080F13',
    'glint': '#496069',
    'gauge': '#344D26',
    'lampPilot': '#24B9F6',
    'lampCore': '#BBF9FD',
    'lampPilotGlass': '#052035',
    'pewter': '#5D6D64',
    'iron': '#271910',
    'pipe': '#49292A',
    'pipeShine': '#674344',
    'coupling': '#321D14',
    'pipeShadow': '#341C1A',
    'oil': '#1D140D',
    'feed': '#231F1B',
    'recess': '#0F0808',
    'controls': '#49321E',
    'switch': '#A33722',
    'handle': '#79342E',
    'bronze': '#563514',
    'lampButton': '#FA4617',
    'steel': '#483733',
    'hatchLight': '#68665B',
    'hatch': '#372316',
    'door': '#59201A',
}


def linear(text: str) -> tuple[float, ...]:
    """A drawn colour as Blender takes it."""
    parts = [int(text[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts)


def rect(x0: float, y0: float, x1: float, y1: float, r: float = 0.0) -> list:
    """A rectangle, its corners rounded to r."""
    if r <= 0:
        return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    corners = [((x1 - r, y1 - r), 0), ((x0 + r, y1 - r), 1), ((x0 + r, y0 + r), 2), ((x1 - r, y0 + r), 3)]
    return wound(
        [
            (x + r * math.cos((q + t) * math.pi / 2), y + r * math.sin((q + t) * math.pi / 2))
            for (x, y), q in corners
            for t in (0, 0.5, 1)
        ]
    )


def tube(points: list, r: float, segments: int = 10) -> bmesh.types.BMesh:
    """A pipe through points with its corners bent."""
    path = [Vector(points[0])]
    for a, b, c in zip(points, points[1:], points[2:]):
        a, b, c = Vector(a), Vector(b), Vector(c)
        p, q = b + (a - b).normalized() * 2.2 * r, b + (c - b).normalized() * 2.2 * r
        path += [
            (1 - t) ** 2 * p + 2 * t * (1 - t) * b + t * t * q for t in (0, 0.167, 0.333, 0.5, 0.667, 0.833, 1)
        ]
    path.append(Vector(points[-1]))
    return kit.tube(path, r, segments, 1)


def wound(loop: list) -> list:
    """A loop of (x, y) points, anticlockwise."""
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(loop, loop[1:] + loop[:1]))
    return list(loop) if area > 0 else list(reversed(loop))


kit.reset()
model = kit.Model(
    'engine', {k: (linear(v), 0.8, 0.0) for k, v in HEX.items()}, {'rays': 20, 'reach': 0.28, 'floor': 0.0}
)
model.node('engine')
model.node('door_engine')
pending = {}


def add(mat, bm, smooth=35, node='engine'):
    # Batch the small details by paint before asking the kit for UVs and shade.
    key = (mat, smooth, node)
    if key not in pending:
        pending[key] = bmesh.new()
    mesh = pending[key]
    index = {v: mesh.verts.new(v.co) for v in bm.verts}
    for face in bm.faces:
        mesh.faces.new([index[v] for v in face.verts])
    bm.free()


def box(mat, at, size, bevel=0, node='engine'):
    add(mat, kit.box(*size, at=at, bevel=bevel), node=node)


def turned(r, h, at=(0, 0, 0), axis='y', segments=16, bevel=0):
    # With a zero chamfer the four profile corners suffice.
    if bevel:
        return kit.cylinder(r, h, at, axis, segments, bevel)
    bm = kit.lathe([(0, -h / 2), (r, -h / 2), (r, h / 2), (0, h / 2)], segments)
    if axis != 'y':
        kit.turn(bm, 'x' if axis == 'z' else 'z', 90)
    return kit.move(bm, *at)


def disk(mat, at, r, h, axis='y', n=16, b=0, node='engine'):
    add(mat, turned(r, h, at, axis, n, b), 48, node)


def line(mat, path, r, n=10):
    add(mat, kit.tube(path, r, n, 1), 55)


def elbow(material, path, radius):
    add(material, tube(path, radius, 18 if radius > 0.05 else 10), 48)


def loop(mat, at, radius, wire, axis='z', n=24, node='engine'):
    bm = kit.lathe(
        [(radius + wire * cos(t * TAU / 6), wire * sin(t * TAU / 6)) for t in range(6)], n, closed=True
    )
    if axis != 'y':
        kit.turn(bm, 'x' if axis == 'z' else 'z', 90)
    add(mat, kit.move(bm, *at), 68, node)


def slab(mat, path, z, depth=0.01, plane='xy', node='engine'):
    at = {'xy': (0, 0, z), 'zy': (z, 0, 0), 'xz': (0, z, 0)}[plane]
    add(mat, kit.extrude(path, depth, 0, plane, at), node=node)


def face(mat, pts, toward):
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new(p) for p in pts])
    f.normal_update()
    if f.normal.dot(Vector(toward)) < 0:
        f.normal_flip()
    add(mat, bm)


def band(mat, x, profile, n=56):
    add(mat, kit.move(kit.lathe(profile, n), x, 0, Z), 38)


def furnace(x):
    # Broad cylindrical plates and the forged feet. The banding is measured along
    # the arc so that stripes, slots and studs turn the corner with the plate.
    def point(a, y, r=R):
        a -= 0.067 * x / S
        return (x + r * sin(a), y, Z - r * cos(a))

    def wrap(mat, a, b, low, high, r, n=10, skew=0):
        for i in range(n):
            u, v = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
            face(
                mat,
                [point(u, low, r), point(v, low, r), point(v + skew, high, r), point(u + skew, high, r)],
                (sin(u), 0, -cos(u)),
            )

    def radial(mat, a, y, r, radius, depth, n=12, bevel=0):
        bm = turned(radius, depth, axis='z', segments=n, bevel=bevel)
        add(mat, kit.move(kit.turn(bm, 'y', -math.degrees(a - 0.067 * x / S)), *point(a, y, r)), 45)

    band('shell', x, [(R, 0), (R, 3.48), (1.22, 3.54), (0.67, 3.65), (0.16, 3.69), (0, 3.69)])
    band('flange', x, [(1.377, 0), (1.385, 0.018), (1.385, 0.186), (1.378, 0.21), (1.33, 0.212)])
    band('ring', x, [(1.346, 0.21), (1.35, 0.223), (1.34, 0.24), (1.32, 0.24)])
    band('flange', x, [(1.33, 3.285), (1.4, 3.305), (1.4, 3.515), (1.38, 3.535), (1.23, 3.545)])
    band('ring', x, [(1.337, 3.271), (1.363, 3.285), (1.363, 3.31)])
    for i in range(15):
        a = (i + 1) * TAU / 15 + (0.149 if x > 0 else 0.178)
        for y, r in ((0.107, 1.386), (3.41, 1.40)):
            # Bolt shanks are inside the ring. Only the domed heads show.
            bm = kit.lathe([(0.041, -0.003), (0.034, 0.013), (0, 0.013)], 12)
            add(
                'stud',
                kit.move(
                    kit.turn(kit.turn(bm, 'x', -90), 'y', -math.degrees(a - 0.067 * x / S)), *point(a, y, r)
                ),
                50,
            )
    for a in (-1.09, 0.183, 0.97, 1.89, 3.0, 4.1):
        wrap('ink', a, a + 0.011, 0.23, 3.14, R + 0.003, 1)
    for y in (0.70, 1.69, 2.39):
        band('ink', x, [(R + 0.004, y), (R + 0.004, y + 0.012)])
    for s in (-1, 1):
        a = s * 1.101
        wrap('skirt', a - 0.1, a + 0.1, 1.02, 1.18, R + 0.009, 3)
        for y in [0.33 + i * 0.258 for i in range(11)]:
            face(
                'skirt',
                [
                    point(a + 0.021 * cos(t * TAU / 8), y + 0.029 * sin(t * TAU / 8), R + 0.008)
                    for t in range(8)
                ],
                (sin(a), 0, -cos(a)),
            )

    # Placard, two rows of diagonal warning tape, and the inspection patch.
    # Follow the bowed edges in 55. Each stripe uses the same edge equation
    # as its backing, including the cropped diagonals at the ends.
    def placard(mat, a, b, low, high, r, n, skew=0):
        def corner(t, y):
            return point(t, y - 0.051 * (t / 0.46) ** 2, r)

        for i in range(n):
            u, v = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
            face(
                mat,
                [corner(u, low), corner(v, low), corner(v + skew, high), corner(u + skew, high)],
                (sin(u), 0, -cos(u)),
            )

    placard('ink', -0.457, 0.457, 1.90, 2.65, 1.352, 34)
    placard('red', -0.45, 0.45, 2.040, 2.505, 1.362, 34)
    wrap('skirt', -0.79, -0.57, 1.67, 1.976, 1.35, 5)
    for h in (1.919, 2.503):
        for i in range(5):
            a = -0.391 + i * 0.181
            placard('hazard', a, a + 0.080, h, h + 0.106, 1.369, 5, -0.064)

    # Recessed firebox, six luminous slits and two pulls.
    def surround(mat, w, h, r, depth):
        # Bow both edges at the centre, tapering into quarter-elliptic ends.
        arc = 0.172
        us = [-w + arc * (1 - cos(i * math.pi / 16)) for i in range(8)]
        us += [(-w + arc) * (1 - i / 18) for i in range(19)]
        us += [-v for v in reversed(us[:-1])]
        bm = bmesh.new()
        prev = None
        for u in us:
            end = max(0, (abs(u) - w + arc) / arc)
            hh = h - 0.078 * (u / w) ** 2 - arc * (1 - math.sqrt(max(0, 1 - end**2)))
            curr = [
                bm.verts.new(point(u / r, 1.436 + y, rr))
                for y, rr in ((-hh, r - depth), (-hh, r), (hh, r), (hh, r - depth))
            ]
            if prev:
                for j in range(4):
                    k = (j + 1) % 4
                    bm.faces.new((prev[j], prev[k], curr[k], curr[j]))
            else:
                bm.faces.new(curr[::-1])
            prev = curr
        bm.faces.new(prev)
        bm.normal_update()
        add(mat, bm, 40)

    surround('ink', 0.777, 0.315, 1.375, 0.053)
    surround('flange', 0.761, 0.301, 1.399, 0.024)
    surround('ink', 0.701, 0.259, 1.408, 0.017)
    surround('mouth', 0.69, 0.245, 1.416, 0.013)
    for side in (-1, 1):
        pull = 'pull_' + ('port' if x > 0 else 'starboard') + ('_a' if side == 1 else '_b')
        model.node(pull)
        for i in range(3):
            a = side * (0.153 + i * 0.121)
            height = (0.268, 0.217, 0.178)[i]
            for mat, w, dh, r in [('ember', 0.092, 0.026, 1.425), ('lampSlots', 0.063, 0, 1.436)]:
                half = (height + dh) / 2
                outline = [
                    (w * 0.5 * cos(t), sign * (half - w / 2) + w * 0.5 * sin(t))
                    for sign in (1, -1)
                    for t in ((j + (8 if sign < 0 else 0)) * math.pi / 8 for j in range(9))
                ]
                bm = kit.extrude(outline, 0.012, 0, 'xy')
                add(mat, kit.move(kit.turn(bm, 'y', -math.degrees(a - 0.067 * x / S)), *point(a, 1.449, r)))
        a = side * 0.071
        # The pivot boss, inset pin and handle rotate as one piece.
        for mat, radius, d, depth in [
            ('ink', 0.065, 1.45, 0.09),
            ('ring', 0.055, 1.49, 0.04),
            ('skirt', 0.028, 1.535, 0.025),
            ('stud', 0.017, 1.55, 0.012),
        ]:
            bm = turned(radius, depth, axis='z', segments=24)
            add(
                mat,
                kit.move(kit.turn(bm, 'y', -math.degrees(a - 0.067 * x / S)), *point(a, 1.445, d)),
                48,
                pull,
            )
        for mat, pad, front in [('ink', 0.009, 1.502), ('ring', 0, 1.512)]:
            pivot = x - 0.098 * x / S + side * 0.105
            grip = [
                (
                    pivot + side * (0.049 + pad) * cos(i * math.pi / 12),
                    1.445 + (0.050 + pad) * sin(i * math.pi / 12),
                )
                for i in range(13)
            ]
            grip += [
                (
                    pivot + side * (0.034 + pad) * cos(i * math.pi / 12),
                    1.11 + (0.034 + pad) * sin(i * math.pi / 12),
                )
                for i in range(12, 25)
            ]
            slab(mat, grip, Z - front, 0.038, node=pull)

    # Paired pressure dials on little return pipes.
    for a, y, r in ((0.595, 2.343, 0.111), (0.469, 2.177, 0.082)):
        p, q, d = point(a, y, 1.421)
        elbow('iron', [(p, y, d), (p, 1.875, d), point(a, 1.875, 1.30)], 0.019)
        radial('coupling', a, 1.875, 1.338, 0.036, 0.046, 12)
        disk('iron', (p, y - r, d), 0.036, 0.07, n=10)
        radial('flange', a, y, 1.388, r, 0.119, 18)
        radial('ink', a, y, 1.453, r * 0.82, 0.018, 18)

        def dial(u, v, d):
            return point(a + u / d, y + v, d + u * u / (2 * d))

        glass = [
            dial(r * 0.725 * cos(i * math.pi / 12), r * 0.725 * sin(i * math.pi / 12), 1.47) for i in range(13)
        ]
        face('gauge', glass, (sin(a), 0, -cos(a)))
        line('ink', [dial(0, 0, 1.48), dial(-0.29 * r, 0.69 * r, 1.48)], 0.008, 6)

    # Circular maintenance cover, crown stack and paired branches.
    for mat, r, d, h in [
        ('ink', 0.512, 1.27, 0.26),
        ('ring', 0.487, 1.402, 0.05),
        ('flange', 0.444, 1.43, 0.035),
    ]:
        radial(mat, 0.067 * x / S, 3.349, d, r, h, 36)
    for i in range(8):
        t = TAU * i / 8
        disk('stud', (x + 0.393 * sin(t), 3.349 + 0.393 * cos(t), Z - 1.456), 0.022, 0.02, 'z', 8)
    disk('flange', (x, 3.69, Z), 0.21, 0.11, n=24)
    disk('iron', (x, (H + 3.69) / 2, Z), 0.156, H - 3.69, n=20)
    for y in (3.68, 3.91, H - 0.06):
        disk('coupling', (x, y, Z), 0.174, 0.045)
    for side in (-1, 1):
        elbow(
            'coupling',
            [(x + side * 0.66, 3.50, Z), (x + side * 1.19, 3.89, Z), (x + side * 1.19, H, Z)],
            0.113,
        )
        disk('ring', (x + side * 1.19, H - 0.038, Z), 0.16, 0.076)

        disk('ring', (x + side * 1.19, 3.959, Z), 0.126, 0.038, n=12)
        disk('iron', (x + side * 1.19, 4.18, Z), 0.126, 0.038, n=12)


# Pilot inspection window. Frame 49 supplies the dark bezel, label and flame.
# Use the game's positive-x pilot station, 50 cm above the deck.
def pilot():
    x, y, z = S - 0.10, 0.50, Z - R - 0.031
    for mat, r, d, h in [
        ('iron', 0.20, 0.0, 0.095),
        ('pewter', 0.163, 0.051, 0.018),
        ('ink', 0.147, 0.064, 0.012),
        ('glint', 0.133, 0.073, 0.013),
        ('lampPilotGlass', 0.119, 0.082, 0.01),
    ]:
        disk(mat, (x, y, z - d), r, h, 'z', 28)
    for i in range(6):
        t = i * TAU / 6
        disk('stud', (x + 0.18 * sin(t), y + 0.18 * cos(t), z - 0.051), 0.011, 0.01, 'z', 7)
    elbow(
        'iron',
        [
            (x, y - 0.156, z - 0.064),
            (x, y - 0.20, z - 0.064),
            (x - 0.047, y - 0.20, z - 0.064),
            (x - 0.047, y - 0.259, z - 0.064),
        ],
        0.009,
    )
    disk('steel', (x, y - 0.08, z - 0.096), 0.013, 0.046, n=8)
    for mat, k, d in [('lampPilot', 1, 0.093), ('lampCore', 0.58, 0.101)]:
        slab(
            mat,
            [
                (x + u * k, y - 0.061 + v * k)
                for u, v in [
                    (-0.029, 0.024),
                    (-0.022, 0.054),
                    (0.006, 0.128),
                    (0.012, 0.079),
                    (0.033, 0.04),
                    (0.03, 0.011),
                    (0.011, 0),
                    (-0.012, 0),
                ]
            ],
            z - d,
            0.006,
        )

    def arc(t, r):
        return (x - r * sin(t), y + r * cos(t), z - 0.064)

    for i in range(20):
        t = -0.96 + 0.096 * i
        face('pewter', [arc(t, 0.206), arc(t + 0.096, 0.206), arc(t + 0.096, 0.291), arc(t, 0.291)], (0, 0, -1))
    strokes = {
        'P': [(0, 0), (0, 1), (1, 1), (1, 0.52), (0, 0.52)],
        'I': [(0.5, 0), (0.5, 1)],
        'L': [(0, 1), (0, 0), (1, 0)],
        'O': [(0, 0), (0, 1), (1, 1), (1, 0), (0, 0)],
        'T': [(0.5, 1), (0.5, 0)],
        'G': [(1, 1), (0, 1), (0, 0), (1, 0), (1, 0.44), (0.57, 0.44)],
        'H': [(0, 0), (0, 1), (0, 0.5), (1, 0.5), (1, 0.006), (1, 1)],
    }
    for i, ch in enumerate('PILOT LIGHT'):
        if ch == ' ':
            continue
        if ch == 'T':
            u0 = (i - 5.34) * 0.161
            face(
                'ink',
                [
                    (xx, yy, z - 0.068)
                    for xx, yy, _ in [
                        arc(u0, 0.273),
                        arc(u0 + 0.109, 0.273),
                        arc(u0 + 0.109, 0.279),
                        arc(u0, 0.279),
                    ]
                ],
                (0, 0, -1),
            )
        for (u, v), (s, t) in zip(strokes[ch], strokes[ch][1:]):
            if ch == 'H' and ((v == 1 and t == 0.5) or (v == 0.5 and t == 0.006)):
                continue
            a, b = (i + u * 0.68 - 5.34) * 0.161, (i + s * 0.68 - 5.34) * 0.161
            h, k = 0.222 + 0.054 * v, 0.222 + 0.054 * t
            if a == b:
                a, b = a - 0.012, b + 0.012
            else:
                h, k = h - 0.003, k + 0.003
            face(
                'ink',
                [(xx, yy, z - 0.068) for xx, yy, _ in [arc(a, h), arc(b, h), arc(b, k), arc(a, k)]],
                (0, 0, -1),
            )


pilot()
for centre in (-S, S):
    furnace(centre)


# Floor and lining. The two faces of a joint have separate shadow and light edges.
box('grout', (0, -0.045, L / 2), (2 * W, 0.08, L))


def tile_x(x, z):
    # The two long joints diverge towards the front rack in 55.
    return x if abs(x) > 2 else x * (1 + 0.055 * (3.89 - z))


joints = [-W, -3.12, -1.072, 1.08, 3.12, W]
for a, b in zip(joints, joints[1:]):
    for lo, hi in zip([0, 3.89, 7.20], [3.89, 7.20, L]):
        # Grid for the baked light pools. Shared edges keep the top a single smooth tile.
        tile = bmesh.new()
        rows = []
        nx, nz = math.ceil((b - a) / 0.245), math.ceil((hi - lo) / 0.245)
        for j in range(nz + 1):
            z = lo + 0.006 + j * (hi - lo - 0.012) / nz
            left, right = tile_x(a, z) + 0.006, tile_x(b, z) - 0.006
            row = [tile.verts.new((left + i * (right - left) / nx, 0, z)) for i in range(nx + 1)]
            if rows:
                for i in range(nx):
                    tile.faces.new((rows[-1][i], row[i], row[i + 1], rows[-1][i + 1]))
            rows.append(row)
        tile.normal_update()
        add('flagstone', tile)
        face(
            'lip',
            [(tile_x(a, z) + u, 0.003, z) for u, z in ((0.008, lo), (0.017, lo), (0.017, hi), (0.008, hi))],
            (0, 1, 0),
        )
        face(
            'lip',
            [(tile_x(x, lo), 0.003, lo + u) for x, u in ((a, 0.008), (b, 0.008), (b, 0.017), (a, 0.017))],
            (0, 1, 0),
        )


def shoulder_lift(z):
    return max(0, 0.24 * (1 - z / 3.12))


def lining(origin, u, v, across, high, tint='wall', joints=True):
    """Plating in a wall's local coordinates, including the inclined ceiling."""
    u, v = Vector(u), Vector(v)
    normal = u.cross(v)

    def p(a, h, d):
        q = Vector(origin) + a * u + h * v + d * normal
        if tint == 'crown' and abs(v.x) > .5:
            q.y += shoulder_lift(q.z) * (1 - h / slope.length)
        elif abs(u.z) > .5 and h >= 3.219:
            q.y += shoulder_lift(q.z)
        return q

    def panel(mat, a, b, y, h, d):
        face(mat, [p(a, y, d), p(b, y, d), p(b, h, d), p(a, h, d)], normal)

    for i, (a, b) in enumerate(zip(across, across[1:])):
        for j, (y, h) in enumerate(zip(high, high[1:])):
            panel(tint if (i + j) % 3 else 'plate', a, b, y, h, 0)
            if joints:
                for t in (a + 0.044, b - 0.044):
                    for k in (y + 0.055, h - 0.055):
                        c = p(t, k, 0.006)
                        face(
                            'seam',
                            [c + 0.018 * (cos(q * TAU / 8) * u + sin(q * TAU / 8) * v) for q in range(8)],
                            normal,
                        )
    for mat, d, off in [('seam', 0.002, -0.008), ('edge', 0.003, 0.005)]:
        for t in across[1:-1]:
            panel(mat, t + off, t + off + 0.012, high[0], high[-1], d)
        for k in high[1:-1]:
            panel(mat, across[0], across[-1], k + off, k + off + 0.012, d + 0.001)


lining(
    (0, 0, L),
    (-1, 0, 0),
    (0, 1, 0),
    [-W, -3.88, -2.84, -1.79, -0.053, 2.1, 3.56, W],
    [0, 1.176, 2.31, 3.50, H],
)
for side in (1, -1):
    x = side * W
    breaks = [0, 1.12, 2.27, 3.12, 3.95, 5.24, 6.27, 7.33, L]
    lining((x, 0, 0), (0, 0, side), (0, 1, 0), sorted(side * t for t in breaks), [0, 1.02, 1.57, 2.548, 3.22])
    for y in (1.035, 1.585, 2.563):
        box('edge', (x - side * 0.009, y, L / 2), (0.016, 0.021, L))
    box('panel', (x - side * 0.015, 3.025, L / 2), (0.031, 0.4, L))
    for z in (0.52, 1.99, 3.12, 4.42, 5.88, 6.915, 8.34):
        box('seam', (x - side * 0.034, 3.025, z), (0.01, 0.4, 0.018))
        for y in (2.86, 3.19):
            for dz in (-0.043, 0.043):
                disk('rivet', (x - side * 0.04, y, z + dz), 0.015, 0.009, 'x', 7)
    # The front shoulder is steeper in the oblique view.
    slope = Vector((-side * 1.16, 1.16, 0))
    zs = [0, 1.02, 2.055, 3.12, 4.21, 5.34, 6.52, 7.74, L]
    lining(
        (x, 3.22, 0),
        (0, 0, side),
        slope.normalized(),
        sorted(side * t for t in zs),
        [0, 0.68, slope.length],
        'crown',
    )
    line('feed', [(x - side * .083, 3.185 + shoulder_lift(z), z) for z in (.04, 3.12, L - .04)], .034)
lining(
    (0, H, 0),
    (1, 0, 0),
    (0, 0, 1),
    [-W + 1.16, -2, -0.38, 1.33, W - 1.16],
    [0, 1.45, 2.54, 3.58, 4.67, 5.77, 6.88, 7.97, L],
    'crown',
    False,
)
for y in (1.952, 2.108):
    line('feed', [(-W, y, L - 0.067), (W, y, L - 0.067)], 0.04, 12)
    for x in (-3.89, -3.07, -0.6, 2.95, 3.96):
        disk('iron', (x, y, L - 0.067), 0.048, 0.051, 'x', 10)
box('edge', (0, 0.049, L - 0.012), (2 * W, 0.098, 0.024))
for a, b in [(-W, -0.62), (0.62, W)]:
    box('wall', ((a + b) / 2, H / 2, -0.05), (b - a, H, 0.10))
box('plate', (0, (H + 2.42) / 2, -0.05), (1.24, H - 2.42, 0.1))
box('door', (0, 1.21, -0.044), (1.24, 2.42, 0.07), 0.006, 'door_engine')
for side in (-1, 1):
    box('iron', (side * 0.655, 1.24, 0.016), (0.07, 2.48, 0.075), 0.006)
box('iron', (0, 2.455, 0.016), (1.24, 0.07, 0.075), 0.006)

# Foreground pipe rack in 55. Keep the central aisle clear at the entrance.
P = 0.22
for start, end in [
    ((W, 2.941, P), (1.166, 2.941, P)),
    ((1.002, 2.756, P), (1.002, 1.424, P)),
    ((1.213, 1.148, P), (W, 1.148, P)),
]:
    line('pipe', [start, end], 0.058, 20)
for path in [
    [(1.18, 2.941, P), (1.002, 2.941, P), (1.002, 2.765, P)],
    [(1.002, 1.445, P), (1.002, 1.148, P), (1.232, 1.148, P)],
]:
    elbow('coupling', path, 0.081)
line('pipe', [(2.287, 0, P), (2.287, 1.148, P)], 0.098, 18)
elbow('coupling', [(2.287, 0.972, P), (2.287, 1.148, P), (2.55, 1.148, P)], 0.115)
disk('coupling', (1.425, 1.148, P), 0.084, 0.156, 'x')
line('pipe', [(1.425, 0, P), (1.425, 1.148, P)], 0.021)
disk('coupling', (1.425, 1.05, P), 0.032, 0.088)
elbow('pipe', [(0.429, H, P), (0.429, 2.581, P), (-0.064, 1.928, P), (-W, 1.928, P)], 0.039)
for at in [(0.429, 2.62, P), (-0.064, 1.928, P)]:
    if at[0] > 0:
        disk('coupling', at, 0.053, 0.126)
    else:
        elbow('coupling', [(0.018, 2.033, P), at, (-0.163, 1.928, P)], 0.059)
for a in (-0.812, -1.987):
    line('pipe', [(a, H, P), (a, 1.928, P)], 0.022)
    disk('coupling', (a, 1.928, P), 0.059, 0.116, 'x')
    disk('coupling', (a, 1.993, P), 0.031, 0.072)
# Split the riser at the ferrule. The streaks are part of the tube wall.
for i in range(40):
    a, b = TAU * i / 40, TAU * (i + 1) / 40
    mat = 'pipeShine' if i in (2, 3) else 'pipeShadow' if i in (32, 33, 34) else 'pipe'
    for low, high in ((0, 2.39), (2.618, H)):
        face(
            mat,
            [
                (-1.712 + 0.119 * sin(t), y, 0.175 - 0.119 * cos(t))
                for t, y in ((a, low), (b, low), (b, high), (a, high))
            ],
            (sin(a), 0, -cos(a)),
        )
disk('coupling', (-1.712, 2.504, 0.175), 0.141, 0.24, n=32)
elbow('pipe', [(-1.021, H, P), (-1.021, 2.489, P), (-1.712, 2.489, 0.175)], 0.04)
elbow('coupling', [(-1.021, 2.64, P), (-1.021, 2.489, P), (-1.131, 2.489, P)], 0.059)
disk('coupling', (-1.502, 2.489, 0.190), 0.061, 0.11, 'x')


# Narrow highlights, joint shadows and dark drips are drawn onto the tubing.
def streak(x, z, radius, bottom, top, a, width, mat):
    def pos(t, h):
        return (x + (radius + 0.002) * sin(t), h, z - (radius + 0.002) * cos(t))

    face(mat, [pos(a, bottom), pos(a + width, bottom), pos(a + width, top), pos(a, top)], (sin(a), 0, -cos(a)))


for x, z, r, lo, hi in [
    (1.002, P, 0.058, 1.46, 2.72),
    (2.287, P, 0.098, 0, 0.96),
]:
    streak(x, z, r, lo, hi, 0.34, 0.205, 'pipeShine')
    streak(x, z, r, lo, hi, -0.93, 0.19, 'pipeShadow')
for x0, x1, y, r in [
    (1.231, W, 1.148, 0.058),
    (-W, -0.163, 1.928, 0.039),
    (-1.52, -1.1, 2.489, 0.04),
    (1.18, W, 2.941, 0.058),
]:
    face(
        'pipeShine',
        [(x, y + d, P - r + 0.001) for x, d in ((x0, 0.016), (x1, 0.016), (x1, 0.032), (x0, 0.032))],
        (0, 0, -1),
    )


def drip(x, y, z, w, h):
    outline = [
        (-0.52, 0),
        (-0.46, -0.27),
        (-0.28, -0.31),
        (-0.23, -0.88),
        (-0.17, -0.98),
        (-0.03, -1),
        (0.05, -0.94),
        (0.12, -0.54),
        (0.37, -0.44),
        (0.32, -0.23),
        (0.46, 0),
    ]
    slab('oil', [(x + u * w, y + v * h) for u, v in outline], z, 0.003)


drip(-1.64, 2.395, 0.032, 0.08, 0.168)
drip(-1.73, 2.058, 0.049, 0.064, 0.248)
drip(2.258, 0.979, P - 0.102, 0.048, 0.171)
drip(2.345, 0.972, P - 0.100, 0.045, 0.162)
drip(1.785, 1.202, P - 0.062, 0.075, 0.05)
drip(1.35, 1.231, P - 0.09, 0.043, 0.089)
drip(0.208, 2.304, P - 0.043, 0.066, 0.14)
line('oil', [(1.034, 2.52, P - 0.054), (1.029, 2.486, P - 0.058), (1.016, 2.454, P - 0.061)], 0.0035, 5)

# Raised ferrules and casting seams on the foreground tees.
for x, y, r, half in [
    (1.425, 1.148, 0.084, 0.078),
    (-0.812, 1.928, 0.059, 0.058),
    (-1.987, 1.928, 0.059, 0.058),
    (-1.502, 2.489, 0.061, 0.055),
]:
    for end in (x - half, x + half):
        disk('iron', (end, y, 0.19 if x == -1.502 else P), r + 0.004, 0.012, 'x', 24)
for y in (2.384, 2.624):
    disk('iron', (-1.712, y, 0.175), 0.144, 0.015, n=28)
disk('iron', (0.429, 2.557, P), 0.057, 0.014, n=20)
disk('iron', (1.002, 1.445, P), 0.084, 0.016, n=24)
disk('iron', (1.002, 2.765, P), 0.084, 0.016, n=24)
drip(-1.59, 2.352, 0.087, 0.047, 0.12)
drip(-1.706, 2.0, 0.051, 0.066, 0.10)
drip(-1.69, 0.982, 0.054, 0.041, 0.09)
drip(-1.787, 2.515, 0.053, 0.032, 0.09)
drip(2.307, 0.978, P - 0.102, 0.054, 0.125)
drip(1.383, 1.231, P - 0.085, 0.037, 0.06)

disk('coupling', (2.287, 0.975, P), 0.111, 0.022, n=24)
disk('coupling', (2.53, 1.148, P), 0.101, 0.017, 'x', 20)
disk('iron', (-1.58, 2.489, 0.186), 0.066, 0.017, 'x', 20)
disk('coupling', (-1.56, 2.489, 0.186), 0.072, 0.049, 'x', 20)
disk('iron', (0.429, 2.682, P), 0.055, 0.018, n=20)
line('oil', [(-1.685, 2.586, 0.031), (-1.67, 2.553, 0.034), (-1.664, 2.511, 0.034)], 0.011, 7)
line('oil', [(1.014, 1.904, P - 0.058), (1.018, 1.892, P - 0.058), (1.025, 1.875, P - 0.058)], 0.005, 6)
line('oil', [(1.744, 1.100, P - 0.043), (1.779, 1.12, P - 0.057), (1.797, 1.16, P - 0.061)], 0.014, 6)
line(
    'oil',
    [
        (-2.132, 1.934, P - 0.043),
        (-2.226, 1.949, P - 0.042),
        (-2.259, 1.946, P - 0.042),
        (-2.311, 1.923, P - 0.043),
        (-2.439, 1.935, P - 0.042),
        (-2.56, 1.917, P - 0.043),
    ],
    0.004,
    5,
)

# Side bulkhead, frame 34. Locations here run along z.
M = 5.815
# Return the rim to the wall around the closed circular hatch.
rim = kit.lathe([(0.505, 0), (0.511, 0.09), (0.492, 0.118), (0.448, 0.118), (0.448, 0)], 36)
add('iron', kit.move(kit.turn(rim, 'z', 90), W, 2.431, M))
disk('hatch', (W - 0.041, 2.431, M), 0.46, 0.02, 'x', 48)
for z in (M - 0.276, M + 0.156):
    elbow('iron', [(W - 0.30, 0, z), (W - 0.30, 2.32, z), (W - 0.095, 2.32, z)], 0.037)
for i in range(6):
    disk('iron', (W - 0.30, 0.248 + 0.385 * i, M - 0.060), 0.027, 0.44, 'z', 10)
# The ladder rim projects far enough to clear the horizontal joint under it.
loop('ring', (W - 0.119, 2.431, M), 0.458, 0.014, 'x', 32)
for mat, r, d in [('flange', 0.455, 0.02), ('glass', 0.369, 0.046)]:
    bm = turned(r, 0.05, segments=40, bevel=0)
    add(mat, kit.move(kit.turn(bm, 'z', 135), W - 0.932 - d, 4.152 - d, 3.53))
box('beam', (W - 0.47, 1.928, 1.683), (0.17, 3.856, 0.235))
box('iron', (W - 0.47, 0.02, 1.683), (0.31, 0.04, 0.39))
box('controls', (W - 0.08, 1.457, 3.64), (0.16, 1.107, 1.012), 0.015)
box('steel', (W - 0.04, 1.858, 2.707), (0.082, 0.352, 0.23))
loop('bronze', (W - 0.17, 1.165, 2.538), 0.14, 0.018, 'x', 18, 'wheel_engine')


# Reflecting bars on the dark overhead port and the light beyond the ladder.
for i in range(8):
    t = TAU * i / 8
    disk(
        'rivet',
        (W - 0.978 - 0.29 * cos(t), 4.105 + 0.29 * cos(t), 3.53 + 0.38 * sin(t)),
        0.016,
        0.017,
        'x',
        7,
    )
for y, z, end in [(4.081, 3.378, 3.721), (4.043, 3.378, 3.628)]:
    line(
        'glint',
        [
            (W - 1.013 - (y - 4.10), y, z),
            (W - 1.013 - (y - 4.10) - 0.54 * (end - z), y + 0.54 * (end - z), end),
        ],
        0.011,
        6,
    )
for z in (3.422, 3.552):
    disk('glint', (W - 0.846, 3.922, z), 0.012, 0.024, 'x', 6)
path = [(M - 0.146 + 0.405 * cos(t * math.pi / 14), 2.431 + 0.41 * sin(t * math.pi / 14)) for t in range(-7, 8)]
face('hatchLight', [(W - 0.053, h, z) for z, h in path], (-1, 0, 0))
for z in (M - 0.276, M + 0.156):
    disk('iron', (W - 0.18, 0.28, z), 0.03, 0.198, 'x', 8)
    disk('iron', (W - 0.18, 1.49, z), 0.03, 0.198, 'x', 8)
for i in range(4):
    box('brass', (W - 0.56, 1.924, 1.683 - 0.101 + i * 0.063), (0.016, 3.848, 0.021))
box('iron', (W - 0.47, 3.737, 1.683), (0.212, 0.048, 0.295), 0.006)
for z in (1.556, 1.673, 1.79):
    disk('stud', (W - 0.581, 3.737, z), 0.012, 0.013, 'x', 8)
for y in (0.615, 2.27, 3.68):
    box('iron', (W - 0.47, y, 1.683), (0.234, 0.029, 0.32))
    for z in (1.556, 1.672, 1.792):
        disk('stud', (W - 0.593, y, z), 0.012, 0.009, 'x', 6)
elbow(
    'iron',
    [(W - 0.47, 3.29, 1.78), (W - 0.47, 3.29, 2.097), (W - 0.47, 3.733, 2.097), (W - 0.202, 3.733, 2.097)],
    0.058,
)
disk('coupling', (W - 0.47, 3.516, 2.097), 0.072, 0.045)
disk('coupling', (W - 0.47, 3.56, 2.097), 0.072, 0.022)
for z in (0.59, 1.45, 1.55, 1.95):
    disk('coupling', (W - 0.084, 3.185 + shoulder_lift(z), z), 0.042, 0.045, 'z', 10)

# Valve and switchgear in 34. The pivot is in the mesh so all nodes export at identity.
for name in ('wheel_engine', 'lever_top', 'lever_bottom', 'switch_engine'):
    model.node(name)
for i in range(6):
    t = i * TAU / 6
    bm = kit.box(0.016, 0.13, 0.013, bevel=0)
    add(
        'bronze',
        kit.move(kit.turn(bm, 'x', math.degrees(t)), W - 0.17, 1.165 + 0.066 * cos(t), 2.538 + 0.066 * sin(t)),
        node='wheel_engine',
    )
disk('iron', (W - 0.08, 1.165, 2.538), 0.05, 0.17, 'x', 12)
disk('bronze', (W - 0.185, 1.165, 2.538), 0.039, 0.043, 'x', 12, node='wheel_engine')
box('recess', (W - 0.17, 1.267, 3.419), (0.03, 0.41, 0.64))
for y, z, h, w in (
    (1.82, 3.245, 0.13, 0.14),
    (1.66, 3.245, 0.081, 0.14),
    (1.48, 3.245, 0.055, 0.14),
    (1.723, 3.473, 0.21, 0.12),
    (1.553, 3.473, 0.085, 0.12),
):
    box('iron', (W - 0.169, y, z), (0.023, h, w))
    box('bronze', (W - 0.184, y, z), (0.01, h - 0.025, w - 0.02))
disk('lampButton', (W - 0.21, 1.635, 3.483), 0.043, 0.07, 'x')
disk('bronze', (W - 0.22, 1.301, 3.293), 0.041, 0.07, 'x')
for z in (3.249, 3.319, 3.389):
    box('lampButton', (W - 0.196, 1.078, z), (0.012, 0.16, 0.017))
slab('switch', [(3.428, 1.036), (3.553, 1.036), (3.490, 1.226)], W - 0.198, 0.016, 'zy')
box('controls', (W - 0.076, 1.21, 4.23), (0.15, 0.452, 0.44))
box('recess', (W - 0.16, 1.21, 4.23), (0.03, 0.365, 0.33))
box('bronze', (W - 0.18, 1.21, 4.23), (0.012, 0.306, 0.26))
for z in (2.657, 2.757):
    box('recess', (W - 0.088, 1.837, z), (0.014, 0.15, 0.026))
disk('handle', (W - 0.127, 1.904, 2.707), 0.03, 0.203, 'z', 12, node='switch_engine')
for z in (2.657, 2.757):
    box('iron', (W - 0.106, 1.884, z), (0.064, 0.015, 0.016), node='switch_engine')
for z in (3.745, 3.981, 4.217):
    disk('iron', (W - 0.17, 1.793, z), 0.194, 0.31, 'x', 18)
    disk('feed', (W - 0.328, 1.793, z), 0.178, 0.03, 'x', 16)
    disk('coupling', (W - 0.348 - 0.019 * (z - 3.614) / 0.211, 1.793, z), 0.165, 0.046, 'x', 16)
for node, sign in [('lever_top', 1), ('lever_bottom', -1)]:
    bm = kit.tube(
        [(W - 0.397, 1.793 + 0.142 * sign, 4.177), (W - 0.397, 1.793 + 0.33 * sign, 4.253)], 0.021, 8, 1
    )
    add('handle', bm, 55, node)
    disk('switch', (W - 0.397, 1.793 + 0.33 * sign, 4.253), 0.03, 0.042, 'x', 10, node=node)


# Slotted toggle plate, screw heads, inset glass and valve union.
for y in (1.731, 1.978):
    for z in (2.635, 2.779):
        disk('iron', (W - 0.085, y, z), 0.011, 0.012, 'x', 8)
for z in (2.657, 2.757):
    disk('handle', (W - 0.132, 1.758, z), 0.036, 0.023, 'z', 14, node='switch_engine')
disk('feed', (W - 0.065, 1.165, 2.538), 0.082, 0.056, 'x', 16)
disk('bronze', (W - 0.202, 1.30, 3.22), 0.048, 0.055, 'x', 18)
disk('recess', (W - 0.235, 1.30, 3.22), 0.022, 0.018, 'x', 14)
for z in (3.745, 3.981, 4.217):
    loop('feed', (W - 0.368, 1.793, z), 0.175, 0.012, 'x', 20)
for y in (1.88, 1.77, 1.66):
    box('bronze', (W - 0.195, y, 3.67), (0.011, 0.043, 0.166))
for y in (1.61, 1.725):
    box('brass', (W - 0.19, y, 3.46), (0.011, 0.012, 0.094))
for i in range(8):
    t = TAU * i / 8
    disk('stud', (W - 0.124, 2.431 + 0.472 * cos(t), M + 0.472 * sin(t)), 0.018, 0.016, 'x', 10)

disk('feed', (W - 0.055, 0.765, 0.765), 0.064, 0.115, 'x', 16)
disk('iron', (W - 0.122, 0.765, 0.765), 0.082, 0.035, 'x', 18)
disk('feed', (W - 0.15, 0.765, 0.765), 0.050, 0.038, 'x', 16)

for z in (3.745, 3.981, 4.217):
    disk('coupling', (W - 0.397, 1.793, z), 0.13, 0.014, 'x', 18)
for z in (2.657, 2.757):
    box('iron', (W - 0.117, 1.846, z), (0.02, 0.072, 0.018), node='switch_engine')
for y in (1.14, 1.24, 1.34):
    box('bronze', (W - 0.196, y, 4.23), (0.018, 0.009, 0.225))

for (mat, smooth, node), bm in pending.items():
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.00001)
    bm.normal_update()
    model.add(node, mat, bm, smooth)

counts = model.finish()
if sum(counts.values()) > 45000:
    raise ValueError(f'Engine budget exceeded: {counts}')
print('TRIS', sum(counts.values()), counts, flush=True)


# Sampled sRGB deck in 55 at (800,875) and (260,780). Bake the two
# reflections in linear colour, including the warm falloff across the joints.
def shade_room(mesh):
    colors = mesh.color_attributes['shade'].data
    for poly in mesh.polygons:
        mat = mesh.materials[poly.material_index].name
        for i in poly.loop_indices:
            c = colors[i]
            x, back, y = mesh.vertices[mesh.loops[i].vertex_index].co
            z = -back
            v = 0.73 + 0.27 * (c.color[0] - 0.3) / 0.7
            rgb = (v, v, v)
            if mat == 'mouth':
                a = math.atan2(x - math.copysign(S, x), Z - z) + math.copysign(0.067, x)
                glow = math.exp(-(((abs(a) - 0.26) / 0.17) ** 2))
                rgb = (0.067 + 0.412 * glow, 0.075 + 0.445 * glow, 0.23 + 0.53 * glow)
            elif mat in ('flagstone', 'lip'):
                spill = math.exp(-(((abs(x) - S) / 1.30) ** 2) - ((z - 5.51) / 2.40) ** 2)
                ambient = math.exp(-(((z - 7.9) / 2.1) ** 2))
                rgb = (
                    min(1.0, 0.36 + 0.556 * spill + 0.215 * ambient),
                    0.64 + 0.155 * spill + 0.205 * ambient,
                    0.717 + 0.04 * spill,
                )
                if mat == 'lip':
                    rgb = tuple(k * 0.77 for k in rgb)
            elif mat == 'grout' and x > 2.8:
                rgb = (0.92, 0.95, 0.97)
            elif mat in ('plate', 'wall', 'panel'):
                warmth = max(0, min(1, (z - 4) / 4))
                rgb = (v * (0.53 + 0.425 * warmth), v * 0.89, v * 0.96)
            elif mat == 'shell':
                heat = math.exp(-(((y - 1.42) / 0.67) ** 2))
                rgb = (v * (0.63 + 0.37 * heat), v, v)
            c.color = (*rgb, 1.0)


for ob in model.made.values():
    shade_room(ob.data)
if __name__ == '__main__':
    model.write(OUT)
