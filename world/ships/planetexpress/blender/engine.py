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
    'plate': '#41160D',
    'wall': '#42160F',
    'panel': '#39130E',
    'crown': '#2B100B',
    'seam': '#1B0B09',
    'edge': '#56281C',
    'rivet': '#280B08',
    'flagstone': '#5C3826',
    'grout': '#713C24',
    'lip': '#B96235',
    'beam': '#1B1705',
    'brass': '#4C3915',
    'shell': '#22080B',
    'shellLight': '#30090B',
    'skirt': '#150305',
    'flange': '#320809',
    'ring': '#430E09',
    'stud': '#40100F',
    'ink': '#0E0108',
    'mouth': '#5B200E',
    'lampSlots': '#ED4604',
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
    'pipe': '#462321',
    'pipeShine': '#583739',
    'coupling': '#321D14',
    'pipeShadow': '#341C1A',
    'oil': '#1D140D',
    'feed': '#1D110D',
    'recess': '#0F0808',
    'controls': '#422B18',
    'switch': '#A33722',
    'handle': '#79342E',
    'bronze': '#563514',
    'lampButton': '#FA4617',
    'steel': '#312825',
    'hatchLight': '#6C675B',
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
        # Short stubs must run into the socket without folding back.
        reach = min(2.2 * r, .93 * (a - b).length, .93 * (c - b).length)
        p = b + (a - b).normalized() * reach
        q = b + (c - b).normalized() * reach
        path += [
            (1 - t) ** 2 * p + 2 * t * (1 - t) * b + t * t * q for t in (0, .333, .667, 1)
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
    # Single face caps avoid a fan of long thin triangles across the hub.
    bm = kit.lathe([(r, -h / 2), (r, h / 2)], segments)
    for end in (-1, 1):
        ring = sorted((v for v in bm.verts if v.co.y * end > 0),
                      key=lambda v: math.atan2(v.co.z, v.co.x))
        bm.faces.new(ring if end < 0 else ring[::-1])
    if axis != 'y':
        kit.turn(bm, 'x' if axis == 'z' else 'z', 90)
    return kit.move(bm, *at)


def disk(mat, at, r, h, axis='y', n=16, b=0, node='engine'):
    # Small screw heads use ink on the plate. The sloped port
    # carries its own screws, oriented on the shoulder below.
    if mat == 'stud' or (axis == 'x' and r <= .011):
        c = Vector(at)
        direction = Vector((-1, 0, 0) if axis == 'x' else (0, 0, -1))
        c += direction * (h * .5)
        u = Vector((0,1,0))
        v = direction.cross(u)
        face(mat, [c + r * (cos(t) * u + sin(t) * v) for t in (i * TAU / 10 for i in range(10))], direction)
        return
    # Densify lever caps in multiples of the original angular pitch.
    n = 3 * n if node.startswith('lever_') else max(n, 24)
    bm = turned(r, h, at, axis, n, b)
    if node.startswith('lever_'):
        # The vertical support of the old ten-sided lever cap is r cos(18°).
        for v in bm.verts:
            v.co.y = at[1] + (v.co.y - at[1]) * cos(math.pi / 10) / cos(math.pi / n)
    if node == 'switch_engine' and r == .036:
        for v in bm.verts:
            v.co.x = at[0] + (v.co.x - at[0]) * cos(math.pi / 14)
    if node == 'engine' and ((axis == 'z' and h > .45) or
                             (axis == 'x' and at[0] > 3.7)):
        # Inboard end is visible. The other end seats against a plate.
        through = axis != 'x' or at[0] < 3.7
        back = [f for f in bm.faces if len(f.verts) == n and
                (through or f.calc_center_median().x > at[0])]
        bmesh.ops.delete(bm, geom=back, context='FACES')
    add(mat, bm, 48, node)


def line(mat, path, r, n=10):
    bm = kit.tube(path, r, n if mat == 'oil' else 24, 1)
    if mat in ('pipe', 'wall', 'feed'):
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if len(f.verts) > 4], context='FACES')
    add(mat, bm, 55)


def elbow(material, path, radius):
    bm = tube(path, radius, 24)
    # These runs end inside the host or a socket on both sides.
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if len(f.verts) > 4], context='FACES')
    add(material, bm, 48)


def loop(mat, at, radius, wire, axis='z', n=24, node='engine'):
    n = max(24, n)
    bm = kit.lathe(
        [(radius + wire * cos(t * TAU / 6), wire * sin(t * TAU / 6)) for t in range(6)], n, closed=True
    )
    if axis != 'y':
        kit.turn(bm, 'x' if axis == 'z' else 'z', 90)
    if node == 'wheel_engine':
        for v in bm.verts:
            v.co.y *= cos(math.pi / 18)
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


def band(mat, x, profile, n=48):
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
    band('flange', x, [(1.391, 0), (1.399, 0.018), (1.399, 0.186), (1.392, 0.21), (1.33, 0.212)])
    band('ring', x, [(1.365, 0.21), (1.37, 0.223), (1.36, 0.24), (1.32, 0.24)])
    band('flange', x, [(1.33, 3.285), (1.4, 3.305), (1.4, 3.515), (1.38, 3.535), (1.23, 3.545)])
    band('ring', x, [(1.337, 3.271), (1.363, 3.285), (1.363, 3.31)])
    # Centres from the forward view. The two rows drift out of phase near the sides.
    for i in range(16):
        a = i * TAU / 16 + 0.214
        if i in (2, 14, 15):
            a += {2: 0.03, 14: 0.023, 15: -0.013}[i]
        for y, r in ((0.109, 1.400), (3.41, 1.40)):
            # Bolt shanks are inside the ring. Only the domed heads show.
            for mat, radius, depth in [('ink', .049, .002), ('stud', .036, .003)]:
                face(mat, [point(a + radius * cos(t) / r, y + radius * sin(t), r + depth)
                           for t in (j * TAU / 10 for j in range(10))], (sin(a-.067*x/S),0,-cos(a-.067*x/S)))
    for a in (-1.09, 0.183, 0.97, 1.89, 3.0, 4.1):
        wrap('ink', a, a + 0.011, 0.23, 3.14, R + 0.003, 1)
    for y in (0.717, 1.673, 2.368):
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
            t = max(-0.477, min(0.477, t))
            return point(t, y - .023 - 0.072 * (t / 0.46) ** 2 + 0.006 * t / 0.46, r)

        for i in range(n):
            u, v = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
            face(
                mat,
                [corner(u, low), corner(v, low), corner(v + skew, high), corner(u + skew, high)],
                (sin(u), 0, -cos(u)),
            )

    # Return the tape backing to the shell at both ends and both hems.
    for a in (-.462, .462):
        y0 = 1.95 - .023 - .072 * (a / .46)**2 + .006 * a / .46
        face('ink', [point(a, y0 + dy, r) for dy, r in
                     ((0, 1.32), (0, 1.352), (.698, 1.352), (.698, 1.32))], (a, 0, sin(a) * .4))
    for h, normal in [(1.95, -1), (2.648, 1)]:
        for i in range(24):
            a = -.462 + i * .0385
            face('ink', [point(t, h - .023 - .072 * (t / .46)**2 + .006 * t / .46, r)
                         for t,r in ((a,1.324),(a,1.352),(a+.0385,1.352),(a+.0385,1.324))], (0,normal,0))
    placard('ink', -0.462, 0.462, 1.95, 2.648, 1.352, 34)
    placard('red', -0.45, 0.45, 2.08, 2.524, 1.362, 34)
    wrap('skirt', -0.79, -0.57, 1.67, 1.976, 1.35, 5)
    for a, sign in [(-.79,-1),(-.57,1)]:
        face('ink', [point(a,y,r) for y,r in ((1.67,1.32),(1.67,1.35),(1.976,1.35),(1.976,1.32))],
             (sign*cos(a),0,sign*sin(a)))
    for h, sign in [(1.67,-1),(1.976,1)]:
        for j in range(5):
            a = -.79 + j*.044
            face('ink', [point(t,h,r) for t,r in ((a,1.32),(a,1.35),(a+.044,1.35),(a+.044,1.32))], (0,sign,0))
    for a in (-.426, .426):
        for y in (2.13, 2.472):
            face('ink', [point(a + .011 * cos(t), y - .08 + .014 * sin(t), 1.364)
                         for t in (i * TAU / 10 for i in range(10))], (sin(a),0,-cos(a)))
    for h in (1.958, 2.515):
        for i in range(5):
            a = -0.411 + i * 0.187 - (0.05 if h < 2 and x > 0 else 0.032 if h < 2 else 0.005)
            placard('hazard', a, a + 0.083, h, h + 0.113, 1.369, 5, -0.071)

    # The lip is deeper on the gauge side of the casting. The bank on
    # that side sits proud, with the other bank inset against the shell.
    def firebox(a, height, radius):
        px, py, pz = point(a, height, radius)
        offset = max(-.024, min(.263, .526 * a + .025))
        return px, py - .022, pz - offset

    # Recessed firebox, six luminous slits and two pulls.
    def surround(mat, w, h, r, depth):
        # Bow both edges at the centre, tapering into quarter-elliptic ends.
        arc = 0.091
        us = [-w + arc * (1 - cos(i * math.pi / 14)) for i in range(7)]
        us += [(-w + arc) * (1 - i / 11) for i in range(12)]
        us += [-v for v in reversed(us[:-1])]
        bm = bmesh.new()
        prev = None
        for u in us:
            end = max(0, (abs(u) - w + arc) / arc)
            hh = h - 0.08 * (u / w) ** 2 - arc * (1 - math.sqrt(max(0, 1 - end**2)))
            # The end of the casting dips beside the pulls.
            notch = max(0, 1 - abs(abs(u) - w + .007) / .052) if x * u > 0 else 0
            curr = [
                bm.verts.new(firebox(u / r, 1.45 + y - 0.010 * u - notch * 0.014, rr))
                for y, rr in ((-hh, r - depth), (-hh, r), (hh, r), (hh, r - depth))
            ]
            if prev:
                for j in range(3):  # Back is buried in the casting.
                    k = j + 1
                    bm.faces.new((prev[j], prev[k], curr[k], curr[j]))
            else:
                bm.faces.new(curr[::-1])
            prev = curr
        bm.faces.new(prev)
        bm.normal_update()
        add(mat, bm, 40)

    # Back the projecting half of the curved throat all the way to the shell.
    surround('ink', 0.828, 0.321, 1.37, .32)
    surround('flange', 0.82, 0.314, 1.399, 0.035)
    surround('ink', 0.738, 0.262, 1.405, 0.043)
    surround('mouth', 0.727, 0.249, 1.414, 0.022)
    for side in (-1, 1):
        pull = 'pull_' + ('port' if x > 0 else 'starboard') + ('_a' if side == 1 else '_b')
        model.node(pull)
        for i in range(3):
            a = side * (0.165 + i * 0.112) + (-.004 if x > 0 else -.020)
            if side > 0 and x > 0:
                a += (.032, .001, -.024)[i]
            if side < 0:
                a -= (0.037, 0.042, 0.042)[i] if x > 0 else .005
            # The high centre and stepped end lights share the same aperture
            # pattern on both castings. The two banks have separate seats.
            height = (.353, .279, .221)[i] if x > 0 else (.285, .227, .186)[i]
            if x < 0:
                a += .018 if side > 0 else -.019
            for mat, w, dh, r in [('ember', 0.087, 0.016, 1.425), ('lampSlots', 0.062, 0, 1.437)]:
                half = (height + dh) / 2
                outline = [
                    (w * 0.5 * cos(t), sign * (half - w / 2) + w * 0.5 * sin(t))
                    for sign in (1, -1)
                    for t in ((j + (7 if sign < 0 else 0)) * math.pi / 7 for j in range(8))
                ]
                bm = kit.extrude(outline, 0.012, 0, 'xy')
                # The rear of the inset meets its seat.
                bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(v.co.z > .005 for v in f.verts)], context='FACES')
                # Keep both layers of each insert square to its seat.
                y = 1.447 - .004 * side - (.009 if side > 0 else .003) * i
                if x > 0:
                    y += (.010, -.032, -.034)[i] if side > 0 else .023 + i * .004
                else:
                    # Face-on projection puts this bank lower behind the riser.
                    # Set the gauge side higher to follow the drawing in 55.
                    y += (.084 + .007*i) if side > 0 else (.061 - .004*i)
                kit.turn(bm, 'y', -math.degrees(a - 0.067 * x / S))
                add(mat, kit.move(bm, *firebox(a, y, r)))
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
                kit.move(kit.turn(bm, 'y', -math.degrees(a - 0.067 * x / S)), *point(a, 1.423, d)),
                48,
                pull,
            )
        for mat, pad, front in [('ink', 0.009, 1.502), ('ring', 0, 1.512)]:
            pivot = x - 0.098 * x / S + side * 0.105
            grip = [
                (
                    pivot + side * (0.049 + pad) * cos(i * math.pi / 12),
                    1.423 + (0.050 + pad) * sin(i * math.pi / 12),
                )
                for i in range(13)
            ]
            grip += [
                (
                    pivot + side * (0.034 + pad) * cos(i * math.pi / 12),
                    1.088 + (0.034 + pad) * sin(i * math.pi / 12),
                )
                for i in range(12, 25)
            ]
            slab(mat, grip, Z - front, 0.038, node=pull)

    # Stagger the return pipes so their rims clear one another.
    for a, y, r in ((0.664, 2.310, 0.12), (0.483, 2.155, 0.09)):
        theta = a - 0.067 * x / S
        lean = theta - 0.405
        px, _, pz = point(a, y, 1.395)
        px += .003 if r > .1 else .073
        y += .038 if r > .1 else .055

        if x < 0:
            px -= .099 if r > .1 else .153
            y += .034 if r > .1 else .061

        def dial(u, v, depth):
            return (px + u * cos(lean) + depth * sin(lean), y + v, pz + u * sin(lean) - depth * cos(lean))

        # Short ink graduations on the green half of the dial.
        for j in range(1, 8):
            t = j * math.pi / 8
            face('ink', [dial(r * k * cos(q), r * k * sin(q), .087)
                         for k,q in ((.56,t-.026),(.73,t-.026),(.73,t+.026),(.56,t+.026))],
                 (sin(lean), 0, -cos(lean)))
        # The long capillaries return at different levels so the elbows clear.
        landing = 1.875 if r > .1 else 1.801
        elbow('iron', [(px, y, pz), (px, landing, pz), point(a, landing, 1.295)], .019)
        radial('coupling', a, landing, 1.338, 0.036, 0.046, 12)
        disk('iron', (px, y - r, pz), 0.036, 0.07, n=10)
        for mat, radius, d, h, steps in [
            ('flange', r, 0, 0.119, 22),
            ('ink', r * 0.87, 0.066, 0.018, 18),
            ('iron', r * 0.76, 0.079, 0.009, 18),
        ]:
            bm = turned(radius, h, axis='z', segments=24)
            add(mat, kit.move(kit.turn(bm, 'y', -math.degrees(lean)), *dial(0, 0, d)), 45)
        glass = [
            dial(r * 0.736 * cos(i * math.pi / 12), r * 0.736 * sin(i * math.pi / 12), 0.086)
            for i in range(13)
        ]
        face('gauge', glass, (sin(lean), 0, -cos(lean)))
        face('ink', [dial(u * r, v * r, .087) for u, v in
                     ((-.064, 0), (.064, 0), (-.30, .70), (-.34, .70))], (sin(lean), 0, -cos(lean)))

    # Circular maintenance cover, crown stack and paired branches.
    for mat, r, d, h in [
        ('ink', 0.476, 1.27, 0.26),
        ('ring', 0.460, 1.402, 0.05),
        ('flange', 0.410, 1.43, 0.035),
    ]:
        radial(mat, 0.067 * x / S, 3.407, d, r, h, 32)
    for i in range(8):
        t = TAU * i / 8
        disk('stud', (x + 0.371 * sin(t), 3.407 + 0.371 * cos(t), Z - 1.464), 0.026, 0.021, 'z', 8)
    # Dark gasket and a turned lip on the removable cover.
    radial('ink', .067 * x / S, 3.407, 1.451, .403, .008, 32)
    radial('flange', .067 * x / S, 3.407, 1.456, .389, .009, 32)
    stack = Z - 0.525
    disk('flange', (x, 3.622, stack), 0.21, 0.172, n=24)
    disk('iron', (x, (H + 3.622) / 2, stack), 0.158, H - 3.622, n=20)
    for y in (3.91, 4.065, 4.214, H - 0.06):
        disk('coupling', (x, y, stack), 0.176, 0.061)
    for side in (-1, 1):
        elbow(
            'coupling',
            [(x + side * 0.695, 3.365, Z - 0.544), (x + side * 1.19, 3.766, Z - 0.544), (x + side * 1.19, H, Z - 0.544)],
            0.113,
        )
        disk('ring', (x + side * 1.19, H - 0.038, Z - 0.544), 0.136, 0.076)

        disk('ring', (x + side * 1.19, 3.855, Z - 0.544), 0.126, 0.038, n=14)
        disk('iron', (x + side * 1.19, 4.18, Z - 0.544), 0.126, 0.038, n=14)
        socket = turned(0.145, 0.06, axis='x', segments=24)
        add('ring', kit.move(kit.turn(socket, 'z', 37 * side), x + side * 0.884, 3.498, Z - 0.544))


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
    for mat, k, d in [('lampPilot', 1, 0.090), ('lampCore', 0.58, 0.095)]:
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
            0.007,
        )

    def arc(t, r):
        return (x - r * sin(t), y + r * cos(t), z - 0.064)

    # A pair of tabs under the legend tie the arched label to the shell.
    for side in (-1,1):
        box('iron', (x + side*.137, y+.187, z+.002), (.03,.047,.134))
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
    return x if abs(x) > 2 else x * (1 + 0.035 * (4.58 - z))


joints = [-W, -3.12, -0.96, 1.014, 3.12, W]
for a, b in zip(joints, joints[1:]):
    for lo, hi in zip([0, 4.11, 7.37], [4.11, 7.37, L]):
        # Grid for the baked light pools. Shared edges keep the top a single smooth tile.
        tile = bmesh.new()
        rows = []
        nx, nz = math.ceil((b - a) / 0.82), math.ceil((hi - lo) / 0.82)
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
            [(tile_x(a, z) + u, 0.003, z) for u, z in ((0.001, lo), (0.022, lo), (0.022, hi), (0.001, hi))],
            (0, 1, 0),
        )
        face(
            'lip',
            [(tile_x(x, lo), 0.003, lo + u) for x, u in ((a, 0.008), (b, 0.008), (b, 0.017), (a, 0.017))],
            (0, 1, 0),
        )


def shoulder_lift(z):
    return max(0, 0.14 * (1 - z / 3.12))


def lining(origin, u, v, across, high, tint='wall', joints=True):
    """Plating in a wall's local coordinates, including the inclined ceiling."""
    u, v = Vector(u), Vector(v)
    normal = u.cross(v)

    def p(a, h, d):
        q = Vector(origin) + a * u + h * v + d * normal
        if tint == 'crown' and abs(v.x) > .5:
            fraction = min(1, max(0, h / slope.length))
            # The post meets a steep, two-pitch shoulder forward of the overhead glass.
            rise = min(1, max(0, (3.12 - q.z) / 1.03))
            q.y += shoulder_lift(q.z) * (1 - fraction) + rise * min(1.67 * fraction, 0.63 * (1 - fraction))
        elif abs(u.z) > .5 and h >= 3.219:
            q.y += shoulder_lift(q.z)
        return q

    def panel(mat, a, b, y, h, d):
        face(mat, [p(a, y, d), p(b, y, d), p(b, h, d), p(a, h, d)], normal)

    for i, (a, b) in enumerate(zip(across, across[1:])):
        for j, (y, h) in enumerate(zip(high, high[1:])):
            panel(tint if (i + j) % 3 else 'plate', a, b, y, h, 0)
            if joints:
                for t in (a + 0.048, b - 0.048):
                    for k in (y + 0.055, h - 0.055):
                        c = p(t, k, 0.006)
                        face(
                            'seam',
                            [c + 0.018 * (cos(q * TAU / 4) * u + sin(q * TAU / 4) * v) for q in range(4)],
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
    [-W, -3.96, -3.12, -1.83, -0.033, 2.1, 3.56, W],
    [0, 1.622, 2.866, 3.597, H],
)
for side in (1, -1):
    x = side * W
    breaks = [0, 0.917, 1.37, 2.29, 3.84, 5.285, 6.38, 7.33, L]
    lining((x, 0, 0), (0, 0, side), (0, 1, 0), sorted(side * t for t in breaks), [0, 0.99, 1.588, 2.608, 3.22])
    for y in (1.005, 1.603, 2.623):
        box('edge', (x - side * 0.009, y, L / 2), (0.016, 0.021, L))
    box('panel', (x - side * 0.015, 3.025, L / 2), (0.031, 0.4, L))
    for z in (1.195, 2.816, 4.274, 5.815, 6.875, 8.34):
        box('seam', (x - side * 0.034, 3.025, z), (0.01, 0.4, 0.018))
        for y in (2.86, 3.19):
            for dz in (-0.043, 0.043):
                face('rivet', [(x - side * .041, y + .015 * cos(t), z + dz + .015 * sin(t))
                               for t in (i * TAU / 8 for i in range(8))], (-side, 0, 0))
    # The front shoulder is steeper in the oblique view.
    slope = Vector((-side * 1.16, 1.16, 0))
    zs = [0, 1.26, 2.95, 4.42, 5.637, 7.19, 7.74, L]
    lining(
        (x, 3.22, 0),
        (0, 0, side),
        slope.normalized(),
        sorted(side * t for t in zs),
        [0, 0.47, 0.665, slope.length],
        'crown',
    )
    line('feed', [(x - side * .083, 3.15 + shoulder_lift(z), z) for z in (.04, 3.12, L - .04)], .034)
lining(
    (0, H, 0),
    (1, 0, 0),
    (0, 0, 1),
    [-W + 1.16, -2, -0.38, 1.33, W - 1.16],
    [0, 1.45, 2.54, 3.58, 4.67, 5.77, 6.88, 7.97, L],
    'crown',
    False,
)
for y in (2.17, 2.326):
    line('feed', [(-W, y, L - 0.067), (W, y, L - 0.067)], 0.04, 12)
    for x in (-3.89, -3.07, -0.6, 2.95, 3.96):
        disk('iron', (x, y, L - 0.067), 0.048, 0.051, 'x', 8)
# The small line picks up at the base of the side wall and passes behind the tanks.
for side in (-1, 1):
    line('wall', [(side * (W - 0.048), 0.936, z) for z in (0.04, L - 0.048)], 0.028)
    for z in (0.925, 2.33, 4.8, 7.46, 8.49):
        disk('iron', (side * (W - 0.048), 0.936, z), 0.036, 0.05, 'z', 8)
box('edge', (0, 0.090, L - 0.012), (2 * W, 0.180, 0.024))
for a, b in [(-W, -0.62), (0.62, W)]:
    box('wall', ((a + b) / 2, H / 2, -0.05), (b - a, H, 0.10))
box('plate', (0, (H + 2.42) / 2, -0.05), (1.24, H - 2.42, 0.1))
box('door', (0, 1.21, -0.044), (1.24, 2.42, 0.07), 0.006, 'door_engine')
for side in (-1, 1):
    box('iron', (side * 0.655, 1.24, 0.016), (0.07, 2.48, 0.075), 0.006)
box('iron', (0, 2.455, 0.016), (1.24, 0.07, 0.075), 0.006)

# Recessed armour line, corner keys and warning bars travel with the door.
for sign in (-1, 1):
    x = sign * .55
    box('ink', (x,1.21,-.011), (.014,2.286,.004), node='door_engine')
    box('handle', (x-sign*.013,1.21,-.011), (.009,2.27,.004), node='door_engine')
    for level in (.046,2.374):
        box('steel', (sign*.652,level,.055), (.056,.065,.009), .004)
    for level in (.12,.89,1.65,2.28):
        face('steel', [(sign*.655 + .016*cos(t),level+.016*sin(t),.055)
                       for t in (i*TAU/12 for i in range(12))], (0,0,1))
for level in (.07,.36,2.20,2.35):
    box('ink', (0,level,-.011), (1.094,.012,.004), node='door_engine')
box('steel', (0,.212,-.011), (1.08,.267,.004), node='door_engine')
for side in (-1,1):
    box('edge', (side*2.468,1.134,.006), (3.548,.013,.01))
    box('seam', (side*2.468,1.12,.006), (3.548,.014,.01))
    box('edge', (side*2.468,2.45,.006), (3.548,.013,.01))
    for x in (.735,2.45,4.183):
        for y in (1.063,1.19,2.4):
            face('seam', [(x*side+.017*cos(t),y+.017*sin(t),.002)
                          for t in (i*TAU/8 for i in range(8))], (0,0,1))
box('steel', (0,.002,.057), (1.233,.004,.103))
for i in range(11):
    x = (i - 5) * .099
    face('ink', [(x+u,.0045,z) for u,z in ((-.043,.018),(-.014,.018),(.043,.094),(.014,.094))], (0,1,0))

# Foreground pipe rack in 55. Keep the central aisle clear at the entrance.
P = 2.07
for start, end in [
    ((W, 3.371, P), (1.202, 3.371, P)),
    ((1.081, 3.199, P), (1.081, 3.085, P)),
    ((1.276, 2.81, P), (W, 2.81, P)),
]:
    line('pipe', [start, end], 0.058, 22)
for path in [
    [(1.216, 3.371, P), (1.081, 3.371, P), (1.081, 3.186, P)],
    [(1.081, 3.098, P), (1.081, 2.81, P), (1.285, 2.81, P)],
]:
    elbow('coupling', path, 0.08)
line('pipe', [(2.969, 0, P), (2.969, 2.81, P)], 0.098, 18)
elbow('coupling', [(2.969, 2.594, P), (2.969, 2.81, P), (3.175, 2.81, P)], 0.131)
disk('iron', (2.969, 2.591, P), 0.136, 0.021, n=24)
disk('coupling', (1.365, 2.81, P), 0.084, 0.151, 'x', 18)
line('pipe', [(1.365, 0, P), (1.365, 2.81, P)], 0.021)
disk('coupling', (1.365, 2.702, P), 0.033, 0.092)
elbow('pipe', [(0.45, H, P), (0.45, 2.91, P), (-0.036, 2.186, P), (-2.04, 2.186, P)], 0.039)
# Diagonal ferrule across the top bend and rims around the smooth elbows.
sleeve = turned(0.056, 0.04, segments=16)
add('coupling', kit.move(kit.turn(sleeve, 'z', -34), 0.424, 2.859, P), 48)
disk('coupling', (1.49, 2.81, P), 0.083, 0.062, 'x', 18)
disk('iron', (1.523, 2.81, P), 0.085, 0.014, 'x', 18)
disk('coupling', (3.115, 2.81, P), 0.111, 0.128, 'x', 18)
for at in [(0.45, 2.927, P), (-0.036, 2.186, P)]:
    if at[0] > 0:
        disk('coupling', at, 0.057, 0.157)
    else:
        elbow('coupling', [(0.019, 2.265, P), at, (-0.111, 2.186, P)], 0.059)
line('pipe', [(-2.108, 2.186, P), (-W, 2.186, P)], 0.039, 14)
for a in (-0.784, -2.073):
    line('pipe', [(a, H, P), (a, 2.186, P)], 0.022)
    disk('coupling', (a, 2.186, P), 0.059, 0.116, 'x')
    disk('coupling', (a, 2.258, P), 0.031, 0.072)
# Split the riser at the ferrule. The streaks are part of the tube wall.
for i in range(40):
    a, b = TAU * i / 40, TAU * (i + 1) / 40
    mat = 'pipeShine' if i in (2, 3) else 'pipeShadow' if i in (31, 32, 33) else 'pipe'
    for low, high in ((0, 2.675), (2.911, H)):
        face(
            mat,
            [
                (-2.0 + 0.119 * sin(t), y, 1.995 - 0.119 * cos(t))
                for t, y in ((a, low), (b, low), (b, high), (a, high))
            ],
            (sin(a), 0, -cos(a)),
        )
disk('coupling', (-2.0, 2.793, 1.995), 0.141, 0.237, n=32)
elbow('pipe', [(-1.015, H, P), (-1.015, 2.795, P), (-1.35, 2.795, P), (-2.006, 2.795, 1.995)], 0.04)
elbow('coupling', [(-1.015, 2.927, P), (-1.015, 2.795, P), (-1.124, 2.795, P)], 0.059)


# Narrow highlights, joint shadows and dark drips are drawn onto the tubing.
def streak(x, z, radius, bottom, top, a, width, mat):
    def pos(t, h):
        return (x + (radius + 0.002) * sin(t), h, z - (radius + 0.002) * cos(t))

    face(mat, [pos(a, bottom), pos(a + width, bottom), pos(a + width, top), pos(a, top)], (sin(a), 0, -cos(a)))


for x, z, r, lo, hi in [
    (1.081, P, 0.058, 3.103, 3.18),
    (2.969, P, 0.098, 0, 2.612),
]:
    streak(x, z, r, lo, hi, 0.29, 0.232, 'pipeShine')
    streak(x, z, r, lo, hi, -0.93, 0.19, 'pipeShadow')
for x0, x1, y, r in [
    (1.308, W, 2.81, 0.058),
    (-W, -2.15, 2.186, 0.039),
    (-1.891, -0.111, 2.186, 0.039),
    (1.201, W, 3.371, 0.058),
]:
    face(
        'pipeShine',
        [(x, y + d, P - r - 0.0007) for x, d in ((x0, 0.016), (x1, 0.016), (x1, 0.032), (x0, 0.032))],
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


drip(-1.982, 2.688, 1.847, 0.096, 0.128)
drip(-2.074, 2.416, 1.856, 0.065, 0.23)
drip(2.944, 2.593, P - 0.102, 0.048, 0.171)
drip(3.013, 2.573, P - 0.1, 0.045, 0.146)
drip(1.789, 2.868, P - 0.062, 0.075, 0.05)
drip(1.326, 2.895, P - 0.088, 0.055, 0.09)
drip(0.186, 2.535, P - 0.043, 0.068, 0.101)
line('oil', [(1.113, 3.164, P - 0.054), (1.108, 3.130, P - 0.058), (1.095, 3.098, P - 0.061)], 0.0035, 5)

# Raised ferrules and casting seams on the foreground tees.
for x, y, r, half in [
    (1.365, 2.81, 0.084, 0.078),
    (-0.784, 2.186, 0.059, 0.058),
    (-2.073, 2.186, 0.059, 0.058),
    (-1.855, 2.795, 0.068, 0.072),
]:
    for end in (x - half, x + half):
        disk('iron', (end, y, 2.01 if x == -1.855 else P), r + 0.004, 0.012, 'x', 16)
for y in (2.674, 2.912):
    disk('iron', (-2.0, y, 1.995), 0.143, 0.015, n=32)
disk('iron', (-1.93, 2.795, 2.01), 0.071, 0.014, 'x', 18)
disk('coupling', (-1.855, 2.795, 2.01), 0.068, 0.144, 'x', 18)
disk('iron', (0.45, 2.848, P), 0.059, 0.014, n=20)
disk('iron', (1.081, 3.088, P), 0.084, 0.016, n=24)
disk('iron', (1.081, 3.186, P), 0.084, 0.016, n=24)
drip(-1.95, 2.652, 1.907, 0.047, 0.12)
drip(-2.034, 2.326, 1.867, 0.066, 0.1)
drip(-2.039, 1.194, 1.865, 0.041, 0.09)
drip(-2.147, 2.815, 1.873, 0.032, 0.09)
drip(2.992, 2.575, P - 0.102, 0.054, 0.125)
drip(1.35, 2.897, P - 0.085, 0.037, 0.06)

disk('coupling', (2.969, 2.579, P), 0.138, 0.012, n=24)
disk('coupling', (3.177, 2.81, P), 0.103, 0.017, 'x', 20)
disk('coupling', (-1.902, 2.795, 2.01), 0.074, 0.046, 'x', 20)
disk('iron', (0.45, 3.003, P), 0.055, 0.018, n=20)
line('oil', [(-2.001, 2.886, 1.851), (-1.986, 2.853, 1.854), (-1.98, 2.811, 1.854)], 0.011, 7)
line('oil', [(1.093, 3.164, P - 0.058), (1.097, 3.152, P - 0.058), (1.104, 3.135, P - 0.058)], 0.005, 6)
line('oil', [(1.929, 2.752, P - 0.043), (1.964, 2.772, P - 0.057), (1.99, 2.812, P - 0.061)], 0.014, 6)
line(
    'oil',
    [
        (-2.532, 2.194, P - 0.043),
        (-2.626, 2.209, P - 0.042),
        (-2.659, 2.206, P - 0.042),
        (-2.711, 2.183, P - 0.043),
        (-2.839, 2.195, P - 0.042),
        (-2.96, 2.177, P - 0.043),
    ],
    0.004,
    5,
)

# Worn deposits on the long riser, just ahead of the cast seams.
drip(-2.064, 2.366, 1.861, 0.059, 0.073)
drip(-2.07, 2.88, 1.846, 0.026, 0.075)
drip(1.801, 2.877, P - 0.064, 0.086, 0.054)
drip(1.359, 2.891, P - 0.091, 0.041, 0.061)
# Two iron retaining beads straddle the broad riser union.
for level in (2.674, 2.912):
    disk('ink', (-2.0, level, 1.995), .144, .012, n=18)
# Wear on the bend and the thin highlight on its lower throat.
for t in (.22, .7):
    line('oil', [(0.45 - .483 * (t + u), 2.91 - .72 * (t + u), P - .041) for u in (0, .022)], .006, 5)
for x in (-.784, -2.073):
    disk('iron', (x, 2.29, P), .034, .01, n=12)
    disk('iron', (x, H - .018, P), .047, .036, n=12)
# Raised keys on the hot door and the unions on the two horizontal runs.
for x in (-S, S):
    for side in (-1, 1):
        for h in (1.391, 1.486):
            a = side * 0.502 - 0.067 * x / S
            offset = (0.263 if side > 0 else -0.024)
            p = (x + 1.411 * sin(a), h - .054, Z - 1.411 * cos(a) - offset)
            bm = turned(0.027, 0.032, axis='z', segments=24)
            add('skirt', kit.move(kit.turn(bm, 'y', -math.degrees(a)), *p), 45)
for x in (-4.094, 4.094):
    for y in (2.17, 2.326):
        disk('iron', (x, y, L - 0.067), 0.05, 0.225, 'x', 12)

# Seat the elbow outlet against the first pitch of the ceiling.
disk('ring', (W - 0.216, 3.912, 1.814), 0.073, 0.068, 'x', 14)

# Crown gaskets, ceiling sockets and bolted return on the post.
for x in (-S, S):
    disk('flange', (x, H - 0.084, Z - 0.525), 0.20, 0.131, n=24)
    band('ring', x, [(1.337, 3.26), (1.37, 3.28), (1.37, 3.29)], 48)
box('iron', (W - 0.47, 4.178, 1.51), (0.22, 0.308, 0.278))

# Side bulkhead, frame 34. Locations here run along z.
M = 5.815
# Return the rim to the wall around the closed circular hatch.
rim = kit.lathe([(0.505, 0), (0.511, 0.13), (0.492, 0.184), (0.448, 0.184), (0.448, 0)], 36)
add('iron', kit.move(kit.turn(rim, 'z', 90), W, 2.431, M))
disk('hatch', (W - 0.041, 2.431, M), 0.46, 0.02, 'x', 48)
# Countersunk screws around the outer hatch ring, clear of the rails.
for i in range(8):
    t = TAU * (i + .5) / 8
    disk('stud', (W - .178, 2.431 + .476 * cos(t), M + .476 * sin(t)), .016, .013, 'x', 7)
for z in (M - 0.651, M - 0.144):
    elbow('iron', [(W - 0.244, 0, z), (W - 0.244, 2.186, z), (W - (.168 if z > M - .2 else .03), 2.186, z)], 0.037)
    disk('iron', (W - (.189 if z > M - .2 else .043), 2.186, z), 0.048, 0.046, 'x', 14)
    disk('coupling', (W - .244, .022, z), .045, .044)
    box('steel', (W - .244, .008, z), (.144, .016, .12), .004)
# Track the rim of the circular return with both ladder sockets.
for h in (.154, .524, .889, 1.265, 1.65, 2.012):
    disk('iron', (W - 0.244, h, M - 0.3975), 0.024, 0.461, 'z', 12)
    # Dark shoulders at each end of the step.
    for side in (-1, 1):
        box('steel', (W - .244, h, M - .3975 + side * .218), (.053, .053, .015))
# The ladder rim projects far enough to clear the horizontal joint under it.
loop('steel', (W - 0.185, 2.431, M), 0.461, 0.015, 'x', 32)
for mat, r, d in [('flange', 0.455, 0.02), ('glass', 0.369, 0.046)]:
    bm = turned(r, 0.05, segments=40, bevel=0)
    add(mat, kit.move(kit.turn(bm, 'z', 135), W - 0.932 - d, 4.152 - d, 3.53))
box('beam', (W - 0.47, 2.186, 1.51), (0.25, 4.372, 0.325))
box('iron', (W - 0.47, 0.02, 1.51), (0.29, 0.036, 0.399))
box('controls', (W - 0.08, 1.474, 3.56), (0.16, 1.125, 1.04), 0.015)
box('steel', (W - 0.04, 1.858, 2.707), (0.082, 0.352, 0.23))
loop('bronze', (W - 0.17, 1.165, 2.538), 0.14, 0.018, 'x', 36, 'wheel_engine')


# Reflecting bars on the dark overhead port and the light beyond the ladder.
for i in range(8):
    t = TAU * i / 8
    c = Vector((W - .970, 4.114, 3.53)) + Vector((-.275,.275,0)) * cos(t) + Vector((0,0,.389)) * sin(t)
    face('rivet', [c + Vector((-.012*cos(q),.012*cos(q),.017*sin(q)))
                   for q in (i * TAU / 10 for i in range(10))], (-1,-1,0))
for y, z, end in [(4.03, 3.35, 3.672), (3.958, 3.35, 3.581)]:
    line(
        'glint',
        [
            (W - 1.013 - (y - 4.10), y, z),
            (W - 1.013 - (y - 4.10) - 0.54 * (end - z), y + 0.54 * (end - z), end),
        ],
        0.015,
        6,
    )
for z in (3.37, 3.518):
    disk('glint', (W - 0.844, 3.935, z), 0.012, 0.024, 'x', 6)
# The light is a crescent on the backing plate, with a dark lip at the bottom.
rim_heights = [2.431 + 0.438 * sin(i * math.pi / 36) for i in range(-10, 16)]
path = [(M - math.sqrt(0.438**2 - (h - 2.431)**2), h) for h in rim_heights]
for i, h in reversed(list(enumerate(rim_heights[1:-1], 1))):
    path.append((path[i][0] + 0.448 * sin(math.pi * i / 25), h))
face('hatchLight', [(W - 0.052, h, z) for z, h in path], (-1, 0, 0))
for z in (M - 0.651, M - 0.144):
    for h in (0.28, 1.49):
        disk('coupling', (W - 0.048, h, z), 0.055, 0.093, 'x', 10)
    for level in (.28, 1.49):
        disk('coupling', (W - .234, level, z), .047, .042, 'x', 10)
    disk('iron', (W - 0.155, 0.28, z), 0.03, 0.176, 'x', 8)
    disk('iron', (W - 0.155, 1.49, z), 0.03, 0.176, 'x', 8)
for i in range(4):
    box('brass', (W - 0.602, 2.186, 1.51 - 0.116 + i * 0.074), (0.016, 4.372, 0.024))
box('iron', (W - 0.47, 3.85, 1.51), (0.278, 0.039, 0.37), 0.006)
for z in (1.39, 1.51, 1.63):
    disk('stud', (W - 0.619, 3.85, z), 0.012, 0.013, 'x', 8)
for y in (0.714, 2.36, 3.88):
    box('iron', (W - 0.47, y, 1.51), (0.275, 0.021, 0.37))
    for z in (1.39, 1.51, 1.63):
        disk('stud', (W - 0.615, y, z), 0.012, 0.009, 'x', 6)
elbow(
    'iron',
    [(W - 0.47, 3.47, 1.51), (W - 0.47, 3.47, 1.814), (W - 0.47, 3.912, 1.814), (W - 0.19, 3.912, 1.814)],
    0.058,
)
disk('coupling', (W - 0.47, 3.651, 1.814), 0.072, 0.045)
disk('coupling', (W - 0.47, 3.678, 1.814), 0.072, 0.022)
for z in (0.97, 1.025, 1.37, 2.015):
    disk('coupling', (W - 0.084, 3.15 + shoulder_lift(z), z), 0.042, 0.045, 'z', 10)

# Valve and switchgear in 34. The pivot is in the mesh so all nodes export at identity.
for name in ('wheel_engine', 'lever_top', 'lever_bottom', 'switch_engine'):
    model.node(name)
for i in range(6):
    t = i * TAU / 6
    bm = kit.box(0.016, 0.13, 0.016, bevel=.004)
    add(
        'bronze',
        kit.move(kit.turn(bm, 'x', math.degrees(t)), W - 0.17, 1.165 + 0.066 * cos(t), 2.538 + 0.066 * sin(t)),
        node='wheel_engine',
    )
disk('iron', (W - 0.08, 1.165, 2.538), 0.05, 0.17, 'x', 12)
disk('bronze', (W - 0.185, 1.165, 2.538), 0.039, 0.043, 'x', 12, node='wheel_engine')
box('recess', (W - 0.17, 1.233, 3.46), (0.03, 0.46, 0.64))
for y, z, h, w in (
    (1.72, 3.147, 0.13, 0.171),
    (1.56, 3.147, 0.081, 0.171),
    (1.36, 3.147, 0.055, 0.171),
    (1.723, 3.473, 0.21, 0.12),
    (1.553, 3.473, 0.085, 0.12),
):
    box('iron', (W - 0.169, y + 0.035, z), (0.023, h, w))
    box('bronze', (W - 0.184, y + 0.035, z), (0.01, h - 0.025, w - 0.02))
disk('feed', (W - .173, 1.728, 3.238), .054, .034, 'x')
disk('bronze', (W - .197, 1.728, 3.238), .045, .019, 'x')
disk('lampButton', (W - 0.211, 1.728, 3.238), 0.036, 0.055, 'x')
disk('bronze', (W - 0.216, 1.314, 3.402), 0.041, 0.07, 'x')
for z in (3.195, 3.269, 3.339):
    box('lampButton', (W - 0.190, 1.19, z + 0.109), (0.012, 0.149, 0.021))
slab('switch', [(3.537, 1.079), (3.662, 1.079), (3.599, 1.280)], W - 0.192, 0.016, 'zy')
box('controls', (W - 0.076, 1.299, 4.252), (0.15, 0.452, 0.473))
box('recess', (W - 0.16, 1.299, 4.252), (0.03, 0.365, 0.33))
box('bronze', (W - 0.18, 1.299, 4.252), (0.012, 0.306, 0.26))
for z in (2.657, 2.757):
    box('recess', (W - 0.088, 1.837, z), (0.014, 0.15, 0.026))
disk('handle', (W - 0.127, 1.904, 2.707), 0.03, 0.203, 'z', 12, node='switch_engine')
for z in (2.657, 2.757):
    box('iron', (W - 0.106, 1.884, z), (0.064, 0.015, 0.016), node='switch_engine')
for z in (3.766, 3.987, 4.2):
    disk('iron', (W - 0.174, 1.793, z), 0.108, 0.316, 'x', 22)
    disk('feed', (W - 0.328, 1.793, z), 0.102, 0.03, 'x', 20)
    disk('coupling', (W - 0.36, 1.793, z), 0.095, 0.046, 'x', 16)
# Seat the original lever pivots in two sockets on the last casing.
for sign in (-1, 1):
    disk('iron', (W - .285, 1.793 + sign * .129, 4.177), .037, .235, 'x')
for node, sign in [('lever_top', 1), ('lever_bottom', -1)]:
    bm = kit.tube(
        [(W - 0.397, 1.793 + 0.142 * sign, 4.177), (W - 0.397, 1.793 + 0.33 * sign, 4.253)], 0.021, 24, 1
    )
    add('handle', bm, 55, node)
    disk('switch', (W - 0.397, 1.793 + 0.33 * sign, 4.253), 0.03, 0.042, 'x', 10, node=node)


# Slotted toggle plate, screw heads, inset glass and valve union.
for y in (1.731, 1.978):
    for z in (2.635, 2.779):
        disk('iron', (W - 0.078, y, z), 0.011, 0.012, 'x', 8)
for z in (2.657, 2.757):
    # Two short bosses tie the lower pivots to the end of each slot.
    disk('iron', (W - .104, 1.758, z), .020, .046, 'x')
    disk('handle', (W - 0.132, 1.758, z), 0.036, 0.023, 'z', 28, node='switch_engine')
disk('feed', (W - 0.065, 1.165, 2.538), 0.082, 0.056, 'x', 16)
disk('bronze', (W - 0.202, 1.311, 3.329), 0.048, 0.055, 'x', 18)
disk('recess', (W - 0.235, 1.311, 3.329), 0.022, 0.018, 'x', 14)
for z in (3.766, 3.987, 4.2):
    # Face ring and index marks drawn on the end of each control.
    for i in range(9):
        t = (i - 4) * math.pi / 12
        face('bronze', [(W - .4147, 1.793 + d * cos(a), z + d * sin(a))
                        for d, a in ((.054, t-.026), (.070, t-.026), (.070, t+.026), (.054, t+.026))], (-1,0,0))
for y in (1.94, 1.85, 1.76):
    box('bronze', (W - 0.164, y, 3.67), (0.011, 0.038, 0.166))
for y in (1.70, 1.815):
    box('brass', (W - 0.179, y, 3.46), (0.011, 0.012, 0.094))

disk('feed', (W - 0.055, 0.708, 0.725), 0.064, 0.115, 'x', 16)
disk('iron', (W - 0.122, 0.708, 0.725), 0.082, 0.035, 'x', 18)
disk('feed', (W - 0.15, 0.708, 0.725), 0.050, 0.038, 'x', 16)

for z in (3.766, 3.987, 4.2):
    disk('coupling', (W - 0.393, 1.793, z), 0.085, 0.024, 'x', 22)
    disk('feed', (W - 0.408, 1.793, z), 0.073, 0.012, 'x', 20)
    disk('iron', (W - 0.418, 1.793, z), 0.045, 0.032, 'x', 14)
for z in (2.657, 2.757):
    box('iron', (W - 0.117, 1.846, z), (0.02, 0.072, 0.018), node='switch_engine')
for y in (1.206, 1.306, 1.406):
    box('bronze', (W - 0.19, y, 4.23), (0.018, 0.009, 0.225))

# Slats on the lower grille and the shadow edge of the recessed switchboard.
for h in (1.875, 1.964, 2.053):
    box('iron', (W - .197, h - .576, 4.246), (.016, .012, .182))
for z in (3.068, 4.052):
    box('iron', (W - .163, 1.474, z), (.009, 1.085, .013))
for h in (.932, 2.012):
    box('iron', (W - .163, h, 3.56), (.009, .013, .993))

# Mounting straps on the three dial boxes and catches on the indicator door.
for z in (3.766, 3.987, 4.2):
    for sign in (-1, 1):
        box('iron', (W - .165, 1.793 + sign * .109, z), (.158, .022, .081))
for h in (1.064, 1.33):
    box('bronze', (W - .194, h, 3.188), (.022, .026, .067))

# Raised warning icon on the door, dark meter windows and engraved ticks.
def mark(mat, depth, path):
    face(mat, [(W - depth, y, z) for z, y in path], (-1,0,0))

for y in (1.755, 1.595, 1.395):
    mark('recess', .190, [(3.081,y-.012),(3.207,y-.012),(3.207,y+.012),(3.081,y+.012)])
for z in (3.04, 4.08):
    for y in (1.014, 1.958):
        mark('steel', .162, [(z+.009*cos(t),y+.009*sin(t)) for t in (j*TAU/8 for j in range(8))])
for i in range(3):
    z = 3.304 + .072*i
    mark('bronze', .188, [(z-.018,1.083),(z+.018,1.083),(z+.018,1.096),(z-.018,1.096)])
mark('ink', .202, [(3.591,1.135),(3.606,1.135),(3.604,1.225),(3.594,1.225)])
mark('ink', .202, [(3.592,1.105),(3.606,1.105),(3.606,1.119),(3.592,1.119)])
for z in (2.657, 2.757):
    box('iron', (W-.109,1.762,z), (.054,.015,.014), node='switch_engine')
for z in (3.766, 3.987, 4.2):
    mark('brass', .436, [(z-.004,1.763),(z+.004,1.763),(z+.004,1.823),(z-.004,1.823)])
    mark('brass', .436, [(z-.03,1.789),(z+.03,1.789),(z+.03,1.797),(z-.03,1.797)])

# Rolled throats at the copper elbow and the upper branch.
for level in (2.592, 2.607):
    disk('iron', (2.969, level, P), .132, .008, n=18)
for x in (1.449, 1.469):
    disk('iron', (x, 2.81, P), .079, .01, 'x', 12)
# Socket rings and heel plates anchor the rack into the wall and deck.
for x, radius in ((1.365, .048), (2.969, .163), (-2.0, .17)):
    disk('iron', (x, .01, 1.995 if x < 0 else P), radius, .02, n=16)
for level in (2.81, 3.371):
    disk('iron', (W - .026, level, P), .093, .052, 'x', 16)
disk('iron', (-W + .026, 2.186, P), .073, .052, 'x', 16)

# Keep each rounded pivot inside the previous pull's lateral travel.
# The grip outline stays fixed. Only the top two bosses set this dimension.
for (paint, _, node), mesh in pending.items():
    if node.startswith('pull_'):
        lo = min(v.co.x for v in mesh.verts)
        hi = max(v.co.x for v in mesh.verts)
        span = .127136 if abs((lo + hi) / 2) > S else .137878
        if hi - lo > span:
            centre = (lo + hi) * .5
            for v in mesh.verts:
                v.co.x = centre + (v.co.x - centre) * span / (hi - lo)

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
            v = 0.8 + 0.2 * (c.color[0] - 0.3) / 0.7
            rgb = (v, v, v)
            if mat == 'grout':
                rgb = (0.79, 0.76, 0.70)
            elif mat == 'mouth':
                a = math.atan2(x - math.copysign(S, x), Z - z) + math.copysign(0.067, x)
                glow = math.exp(-(((abs(a) - 0.26) / 0.17) ** 2))
                rgb = (0.063 + 0.387 * glow, 0.071 + 0.413 * glow, 0.23 + 0.49 * glow)
            elif mat in ('flagstone', 'lip'):
                spill = math.exp(-(((abs(x) - S) / 1.48) ** 2) - ((z - 5.51) / 2.52) ** 2)
                ambient = math.exp(-(((z - 7.9) / 2.1) ** 2))
                rgb = (
                    min(1.0, 0.38 + 0.52 * spill + 0.2 * ambient),
                    0.60 + 0.21 * spill + 0.205 * ambient,
                    0.717 + 0.04 * spill,
                )
                # A desaturated olive floor at the foot of the post in 34.
                olive = max(0, min(1, (x - 1.2) / 2.2)) * max(0, min(1, (4.15 - z) / 2.6))
                rgb = (rgb[0] * (1 - olive * 0.22), rgb[1] + olive * 0.08, rgb[2])
                if mat == 'lip':
                    rgb = tuple(k * 0.84 for k in rgb)

            elif mat in ('plate', 'wall', 'panel'):
                warmth = max(0, min(1, (z - 4) / 4))
                rgb = (v * (0.54 + 0.48 * warmth), v * 0.79, v * 0.9)
            elif mat == 'shell':
                heat = math.exp(-(((y - 1.42) / 0.67) ** 2))
                rgb = (v * (0.93 + 0.07 * heat), v, v)
            c.color = (*rgb, 1.0)


for ob in model.made.values():
    shade_room(ob.data)
if __name__ == '__main__':
    model.write(OUT)
