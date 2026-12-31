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
        face(mat, [c + r * (cos(t) * u + sin(t) * v) for t in (i * TAU / 24 for i in range(24))], direction)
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
    # The crown stack enters a blind socket and exits through the lining.
    # Its top and the ceiling-side faces of the collars are buried.
    above = axis == 'y' and at[1] + h/2 >= H - .0001
    below = axis == 'y' and (at[1] - h/2 < .001 or at[1] == 3.622 or (above and r == .158))
    if above and not b:
        cap = [f for f in bm.faces if len(f.verts) == n and f.calc_center_median().y > at[1]]
        bmesh.ops.delete(bm, geom=cap, context='FACES')
    if below and not b:
        rear = [f for f in bm.faces if len(f.verts) == n and f.calc_center_median().y < at[1]]
        bmesh.ops.delete(bm, geom=rear, context='FACES')
    if axis == 'x' and at[0] < -3.7 and not b:
        rear = [f for f in bm.faces if len(f.verts) == n and f.calc_center_median().x < at[0]]
        bmesh.ops.delete(bm, geom=rear, context='FACES')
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
    steps = 24 if node == 'wheel_engine' else 6
    bm = kit.lathe(
        [(radius + wire * cos(t * TAU / steps), wire * sin(t * TAU / steps) * (cos(math.pi / 6) if steps == 24 else 1)) for t in range(steps)], n, closed=True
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
        bm = turned(radius, depth, axis='z', segments=max(n, 24), bevel=bevel)
        if not bevel:
            # Flush sockets and cover layers have a concealed back.
            rear = [f for f in bm.faces if len(f.verts) > 4 and f.calc_center_median().z > 0]
            bmesh.ops.delete(bm, geom=rear, context='FACES')
        add(mat, kit.move(kit.turn(bm, 'y', -math.degrees(a - 0.067 * x / S)), *point(a, y, r)), 45)

    band('shell', x, [(R, 0), (R, 3.48), (1.22, 3.54), (0.67, 3.65), (0.16, 3.69), (0, 3.69)])
    band('flange', x, [(1.391, 0), (1.399, 0.018), (1.399, 0.186), (1.392, 0.21), (1.33, 0.212)])
    band('ring', x, [(1.365, 0.21), (1.37, 0.223), (1.36, 0.24), (1.32, 0.24)])
    band('flange', x, [(1.33, 3.285), (1.4, 3.305), (1.4, 3.515), (1.38, 3.535), (1.23, 3.545)])
    band('ring', x, [(1.337, 3.271), (1.363, 3.285), (1.363, 3.31)])
    # The upper and lower stud rows are pressed into the paint and
    # relief sheets below. Their UVs follow the castings around the rim.
    for a in (-1.09, 0.183, 0.97, 1.89, 3.0, 4.1):
        wrap('ink', a, a + 0.011, 0.23, 3.14, R + 0.003, 1)
    for y in (0.717, 1.673, 2.368):
        band('ink', x, [(R + 0.004, y), (R + 0.004, y + 0.012)])
    for s in (-1, 1):
        a = s * 1.101
        wrap('skirt', a - 0.1, a + 0.1, 1.02, 1.18, R + 0.009, 3)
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
    placard('red', -0.45, 0.45, 2.08, 2.524, 1.353, 34)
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
            face('ink', [point(a + .011 * cos(t), y - .08 + .014 * sin(t), 1.354)
                         for t in (i * TAU / 24 for i in range(24))], (sin(a),0,-cos(a)))
    # The top row starts at the end of the red field. The two paints
    # share a radius, so their height intervals must be disjoint.
    for h in (1.958, 2.526):
        for i in range(5):
            a = -0.411 + i * 0.187 - (0.05 if h < 2 and x > 0 else 0.032 if h < 2 else 0.005)
            placard('hazard', a, a + 0.083, h, h + 0.113, 1.353, 5, -0.071)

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
                    for t in ((j + (12 if sign < 0 else 0)) * math.pi / 12 for j in range(13))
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
        # The bearing follows the casting. The washer and head bear on
        # the flat grip, so both shoulders must be parallel to its face.
        angle = a - 0.067 * x / S
        pivot = x - 0.098 * x / S + side * 0.105
        tip = 1.556 * cos(angle) + .017 * abs(sin(angle))
        for mat, radius, back, front in [
            ('ink', .065, 1.405, 1.488),
            ('skirt', .028, 1.527, tip - .008),
            ('stud', .017, tip - .010, tip),
        ]:
            depth = (front + back) / 2
            bm = turned(radius, front - back, axis='z', segments=24)
            if radius == .017:
                # Relieve the edge of the peened head inside the old tip plane.
                rim = [e for e in bm.edges if all(v.co.z < 0 for v in e.verts)]
                bmesh.ops.bevel(bm, geom=rim, offset=.002, segments=1, affect='EDGES')
            # The rear cap of each pin is inside the washer or grip.
            if radius < .03:
                rear = [f for f in bm.faces if len(f.verts) == 24 and f.calc_center_median().z > 0]
                bmesh.ops.delete(bm, geom=rear, context='FACES')
                kit.move(bm, pivot, 1.423, Z - depth)
            else:
                kit.turn(bm, 'y', -math.degrees(angle))
                kit.move(bm, *point(a, 1.423, depth))
            add(mat, bm, 48, pull)
        for mat, pad, front in [('ink', 0.009, 1.502), ('ring', 0, 1.512)]:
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
            bm = kit.extrude(grip, .038, .003 if not pad else 0, 'xy', (0, 0, Z - front))
            if not pad:
                buried = [f for f in bm.faces if len(f.verts) > 8 and f.calc_center_median().z > Z - front]
                bmesh.ops.delete(bm, geom=buried, context='FACES')
            add(mat, bm, 40, pull)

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
            face('ink', [dial(r * k * cos(q), r * k * sin(q), .0842)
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
            if d > 0:
                # The backs of the inset dial rings sit under the glass.
                rear = [f for f in bm.faces if len(f.verts) == 24 and f.calc_center_median().z > 0]
                bmesh.ops.delete(bm, geom=rear, context='FACES')
            add(mat, kit.move(kit.turn(bm, 'y', -math.degrees(lean)), *dial(0, 0, d)), 45)
        glass = [
            dial(r * 0.736 * cos(i * math.pi / 12), r * 0.736 * sin(i * math.pi / 12), 0.0838)
            for i in range(13)
        ]
        face('gauge', glass, (sin(lean), 0, -cos(lean)))
        face('ink', [dial(u * r, v * r, .0842) for u, v in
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
        # Leave the bolt tails under the lip. The front is 14 mm proud.
        bolt = turned(.026, .019, axis='z', segments=24)
        back = [f for f in bolt.faces if len(f.verts) == 24 and f.calc_center_median().z > 0]
        bmesh.ops.delete(bolt, geom=back, context='FACES')
        add('stud', kit.move(bolt, x+.371*sin(t), 3.407+.371*cos(t), Z-1.465), 45)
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


def lining(origin, u, v, across, high, tint='wall'):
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
                face('rivet', [(x - side * .0315, y + .015 * cos(t), z + dz + .015 * sin(t))
                               for t in (i * TAU / 24 for i in range(24))], (-side, 0, 0))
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
                       for t in (i*TAU/24 for i in range(24))], (0,0,1))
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
                          for t in (i*TAU/24 for i in range(24))], (0,0,1))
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
sleeve = turned(0.056, 0.04, segments=24)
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
        return (x + (radius + 0.0004) * sin(t), h, z - (radius + 0.0004) * cos(t))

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
        [(x, y + d, P - math.sqrt(r*r - d*d) - .0004) for x, d in ((x0, 0.016), (x1, 0.016), (x1, 0.032), (x0, 0.032))],
        (0, 0, -1),
    )


def drip(x, y, w, h, cx, cy, axis_z, radius):
    # Lay the ink on the front arc of the pipe. Each strip follows the
    # curvature, including the oil under the union on the main riser.
    rows = [(0, -.49, .46), (-.26, -.44, .35), (-.39, -.28, .36),
            (-.53, -.24, .09), (-.91, -.20, .05), (-1, -.09, -.04)]

    def skin(t, u):
        px, py = x + u*w, y + t*h
        if cx is None:
            a = (py - cy) / radius
            return px, cy + radius*sin(a), axis_z - (radius+.001)*cos(a)
        a = (px - cx) / radius
        return cx + radius*sin(a), py, axis_z - (radius+.001)*cos(a)

    for (a, l, r), (b, u, v) in zip(rows, rows[1:]):
        for i in range(2):
            s, t = i / 2, (i + 1) / 2
            face('oil', [skin(a,l+(r-l)*s), skin(b,u+(v-u)*s),
                         skin(b,u+(v-u)*t), skin(a,l+(r-l)*t)], (0,0,-1))


drip(-1.982, 2.688, 0.096, 0.128, -2, None, 1.995, .141)
drip(-2.074, 2.416, 0.065, 0.23, -2, None, 1.995, .119)
drip(2.944, 2.593, 0.048, 0.171, 2.969, None, P, .098)
drip(3.013, 2.573, 0.045, 0.146, 2.969, None, P, .098)
drip(1.789, 2.868, 0.075, 0.05, None, 2.81, P, .058)
drip(1.326, 2.895, 0.055, 0.09, None, 2.81, P, .084)
drip(-1.95, 2.652, 0.047, 0.12, -2, None, 1.995, .119)
drip(-2.034, 2.326, 0.066, 0.1, -2, None, 1.995, .119)
drip(-2.039, 1.194, 0.041, 0.09, -2, None, 1.995, .119)
drip(-2.147, 2.815, 0.032, 0.09, -2, None, 1.995, .141)
drip(2.992, 2.575, 0.054, 0.125, 2.969, None, P, .098)
drip(1.35, 2.897, 0.037, 0.06, None, 2.81, P, .084)
drip(-2.064, 2.366, 0.059, 0.073, -2, None, 1.995, .119)
drip(-2.07, 2.88, 0.026, 0.075, -2, None, 1.995, .141)
drip(1.801, 2.877, 0.086, 0.054, None, 2.81, P, .058)
drip(1.359, 2.891, 0.041, 0.061, None, 2.81, P, .084)
# Scalloped stain along the horizontal return and the diagonal feed.
for x, y, w in [(-2.73, 2.21, .32), (0.0, 2.211, .055)]:
    drip(x, y, w, .035, None, 2.186, P, .039)
for fraction in (.22, .7):
    a = .45 - .486*fraction
    b = 2.91 - .724*fraction
    face('oil', [(a + t, b - u, P - .0395) for t,u in
                 ((0,.003),(.004,-.002),(-.01,-.019),(-.014,-.014))], (0,0,-1))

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
            rear = [f for f in bm.faces if len(f.verts) == 24 and f.calc_center_median().z > 0]
            bmesh.ops.delete(bm, geom=rear, context='FACES')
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
box('steel', (W - 0.04, 1.858, 2.707), (0.082, 0.352, 0.23), .006)
loop('bronze', (W - 0.17, 1.165, 2.538), 0.14, 0.018, 'x', 36, 'wheel_engine')


# Reflecting bars on the dark overhead port and the light beyond the ladder.
for i in range(8):
    t = TAU * i / 8
    c = Vector((W - .970, 4.114, 3.53)) + Vector((-.275,.275,0)) * cos(t) + Vector((0,0,.389)) * sin(t)
    face('rivet', [c + Vector((-.012*cos(q),.012*cos(q),.017*sin(q)))
                   for q in (i * TAU / 24 for i in range(24))], (-1,-1,0))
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
    disk('stud', (W - 0.610, 3.85, z), 0.012, 0.013, 'x', 8)
for y in (0.714, 2.36, 3.88):
    box('iron', (W - 0.47, y, 1.51), (0.275, 0.021, 0.37))
    for z in (1.39, 1.51, 1.63):
        disk('stud', (W - 0.6075, y, z), 0.012, 0.009, 'x', 6)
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
disk('bronze', (W - 0.185, 1.165, 2.538), 0.039, 0.043, 'x', 12, .003, node='wheel_engine')
box('recess', (W - 0.17, 1.233, 3.46), (0.03, 0.46, 0.64), .004)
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
    box('lampButton', (W - 0.190, 1.19, z + 0.109), (0.015, 0.149, 0.021))
slab('switch', [(3.537, 1.079), (3.662, 1.079), (3.599, 1.280)], W - 0.192, 0.016, 'zy')
box('controls', (W - 0.076, 1.299, 4.252), (0.152, 0.452, 0.473), .008)
box('recess', (W - 0.16, 1.299, 4.252), (0.03, 0.365, 0.33))
box('bronze', (W - 0.18, 1.299, 4.252), (0.012, 0.306, 0.26))
for z in (2.657, 2.757):
    box('recess', (W - 0.088, 1.837, z), (0.014, 0.15, 0.026))
disk('handle', (W - 0.127, 1.904, 2.707), 0.03, 0.203, 'z', 12, .004, node='switch_engine')
for z in (2.657, 2.757):
    box('iron', (W - 0.106, 1.884, z), (0.064, 0.015, 0.016), .002, node='switch_engine')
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
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if len(f.verts) == 24], context='FACES')
    add('handle', bm, 55, node)
    disk('switch', (W - 0.397, 1.793 + 0.33 * sign, 4.253), 0.03, 0.042, 'x', 10, .004, node=node)


# Slotted toggle plate, screw heads, inset glass and valve union.
for y in (1.731, 1.978):
    for z in (2.635, 2.779):
        disk('iron', (W - 0.076, y, z), 0.011, 0.012, 'x', 8)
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
        face('bronze', [(W - .4205, 1.793 + d * cos(a), z + d * sin(a))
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
    box('iron', (W - 0.117, 1.837, z), (0.02, 0.100, 0.018), .002, node='switch_engine')
for y in (1.206, 1.306, 1.406):
    box('bronze', (W - 0.19, y, 4.23), (0.018, 0.009, 0.225))

# Slats on the lower grille and the shadow edge of the recessed switchboard.
for h in (1.875, 1.964, 2.053):
    box('iron', (W - .193, h - .576, 4.246), (.021, .012, .182))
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
    mark('recess', .1895, [(3.081,y-.012),(3.207,y-.012),(3.207,y+.012),(3.081,y+.012)])
for z in (3.04, 4.08):
    for y in (1.014, 1.958):
        mark('steel', .1603, [(z+.009*cos(t),y+.009*sin(t)) for t in (j*TAU/24 for j in range(24))])
for i in range(3):
    z = 3.304 + .072*i
    mark('bronze', .1855, [(z-.018,1.083),(z+.018,1.083),(z+.018,1.096),(z-.018,1.096)])
mark('ink', .2005, [(3.591,1.135),(3.606,1.135),(3.604,1.225),(3.594,1.225)])
mark('ink', .2005, [(3.592,1.105),(3.606,1.105),(3.606,1.119),(3.592,1.119)])
for z in (2.657, 2.757):
    box('iron', (W-.109,1.762,z), (.054,.015,.014), node='switch_engine')
for z in (3.766, 3.987, 4.2):
    mark('brass', .4344, [(z-.004,1.763),(z+.004,1.763),(z+.004,1.823),(z-.004,1.823)])
    mark('brass', .4344, [(z-.03,1.789),(z+.03,1.789),(z+.03,1.797),(z-.03,1.797)])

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

# Fit the dark bearing and backing to the original animation envelope. The grip,
# head and washer stay concentric on the grip centreline.
for (paint, _, node), mesh in pending.items():
    if not node.startswith('pull_') or paint != 'ink':
        continue
    lo = min(v.co.x for v in mesh.verts)
    hi = max(v.co.x for v in mesh.verts)
    outer = abs((lo + hi) * .5) > S
    low, high = (1.847229, 1.974365) if outer else (1.636597, 1.774475)
    if hi < 0:
        low, high = -high, -low
    for v in mesh.verts:
        v.co.x = low + (v.co.x - lo) * (high - low) / (hi - lo)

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

def enamel():
    """Bake the drawn plate returns and pressed fasteners into the GLB.
    Each panel takes one sheet. Continuous metal uses the kit's metre UVs.
    """
    import bpy
    import numpy as np

    sheets = {'plate', 'wall', 'crown'}
    size = 512
    y, x = (np.indices((size, size), dtype=np.float32) + .5) / size
    u, v = np.minimum(x, 1-x), np.minimum(y, 1-y)
    edge = np.minimum(u, v)
    bolt = np.hypot(u - .037, v - .052)
    brush = np.sin(TAU * (y*67 + .11*np.sin(TAU*x*2)))
    sheen = .985 + .008*brush + .007*np.cos(TAU*(2*x+y))
    coat = sheen.copy()
    coat[edge < .013] *= 1.21
    coat[edge < .007] *= .46
    coat[bolt < .015] *= .32
    coat[bolt < .011] *= 2.7
    coat[(bolt < .009) & (v > .054)] *= 1.55
    height = np.clip(edge/.012, 0, 1) * 1.3 + np.clip(1-bolt/.015, 0, 1)**.65 * 2
    height += .012*brush

    def image(name, data, raw=False):
        rows, cols = data.shape[:2]
        im = bpy.data.images.new(name, cols, rows, alpha=False)
        if raw:
            im.colorspace_settings.name = 'Non-Color'
        rgba = np.ones((rows, cols, 4), dtype=np.float32)
        # Generated byte images store encoded channel values.
        rgba[:,:,:3] = data if raw else np.where(data < .0031308, 12.92*data, 1.055*data**(1/2.4)-.055)
        im.pixels.foreach_set(rgba.ravel())
        im.update()
        im.pack()
        return im

    def relief(name, field):
        dy, dx = np.gradient(field)
        vec = np.stack((-dx, -dy, np.ones_like(dx)), axis=2)
        vec /= np.linalg.norm(vec, axis=2, keepdims=True)
        return image(name, vec*.5+.5, True)

    embossed = relief('pressed corners', height)
    rolled = relief('painted steel', .017*brush)
    # The flange tile wraps once around a casting. The two dark rows
    # on the side plates are the drawn vertical rivet lines in frame 55.
    def hardware(kind):
        # Separate texel pitches for the long shell and the short rims.
        dims = (64, 2048) if kind == 'flange' else (512, 1024)
        v, u = (np.indices(dims, dtype=np.float32) + .5) / np.array(dims)[:,None,None]
        grain = np.sin(TAU * (v*23 + .1*np.sin(TAU*u*2)))
        pigment = .99 + .01*grain
        bump = .017*grain
        if kind == 'flange':
            # Preserve the irregular stud pitch measured in the front view.
            dist = np.ones_like(u)
            for i in range(16):
                phase = .214 + {2: .03, 14: .023, 15: -.013}.get(i, 0)
                delta = ((u-i/16-phase/TAU+.5) % 1 - .5)*TAU*1.4
                dist = np.minimum(dist, np.hypot(delta, (v-.5)*.24))
            pigment[dist < .049] = .29
            pigment[dist < .036] = 1.19
            pigment[(dist < .030) & (v > .535)] = 1.46
            bump += np.clip(1-(dist/.04)**2, 0, 1)*2
        else:
            arc = np.abs((u-.5)*TAU)
            dy = ((v*3.48-.33+.129) % .258) - .129
            dist = np.hypot((arc-1.101)*R, dy)
            holes = (dist < .029) & (v > .085) & (v < .85)
            pigment[holes] = .48
            bump[holes] -= (1-dist[holes]/.029)*1.8
        return image(kind+' ironwork', np.repeat((pigment/1.5)[:,:,None],3,axis=2)), relief(kind+' press', bump)

    drums = {name: hardware(name) for name in ('flange', 'shell')}
    for obj in model.made.values():
        mesh = obj.data
        uv = mesh.uv_layers.active.data
        for poly in mesh.polygons:
            name = mesh.materials[poly.material_index].name
            if name in drums:
                # Isolate just the vertical lands of the lathed bands.
                px, back, h = poly.center
                axis = math.copysign(S, px)
                rad = math.hypot(px-axis, Z+back)
                barrel = name == 'shell' and h < 3.48
                belt = (name == 'flange' and 1.39 < rad < 1.401 and abs(poly.normal.z) < .01 and
                        (.018 < h < .186 or 3.305 < h < 3.515))
                mid = math.atan2(px-axis, Z+back) + math.copysign(.067, px)
                for i in poly.loop_indices:
                    if not (belt or barrel):
                        # A neutral patch for the covers sharing this red.
                        uv[i].uv = (.5, .05)
                        continue
                    x0, b0, level = mesh.vertices[mesh.loops[i].vertex_index].co
                    theta = math.atan2(x0-axis, Z+b0) + math.copysign(.067, x0)
                    unwrapped = mid + math.remainder(theta-mid, TAU)
                    if barrel:
                        uv[i].uv = .5 + unwrapped/TAU, level/3.48
                    else:
                        uv[i].uv = unwrapped/TAU, .5+(level-(.109 if h < 1 else 3.41))/.24
                continue
            if name not in sheets:
                continue
            if poly.area < .08 or len(poly.vertices) != 4:
                for i in poly.loop_indices:
                    uv[i].uv = .5 + uv[i].uv.x*.04, .5 + uv[i].uv.y*.04
                continue
            for i, tex in zip(poly.loop_indices, [(0,0), (1,0), (1,1), (0,1)]):
                uv[i].uv = tex

    # Keep the palette on the material factor. Share the same pigment
    # modulation across the three colours of the riveted plates.
    press = image('plate edge and stud', np.repeat((coat / 1.3)[:,:,None], 3, axis=2))
    paint = image('satin enamel', np.repeat(sheen[:,:,None], 3, axis=2))
    for mat in model.mats.values():
        if mat.name not in sheets | {'shell', 'flange', 'flagstone', 'controls', 'door', 'red', 'pipe'}:
            continue
        tree = mat.node_tree
        shader = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
        color = shader.inputs['Base Color']
        texture = tree.nodes.new('ShaderNodeTexImage')
        texture.image = press if mat.name in sheets else paint
        if mat.name in drums:
            texture.image = drums[mat.name][0]
        pigment = tree.nodes.new('ShaderNodeMix')
        pigment.data_type = 'RGBA'
        pigment.blend_type = 'MULTIPLY'
        pigment.inputs[0].default_value = 1
        scale = 1.5 if mat.name in drums else 1.3 if mat.name in sheets else 1
        pigment.inputs[6].default_value = tuple(k * scale for k in color.default_value[:3]) + (1,)
        tree.links.new(texture.outputs[0], pigment.inputs[7])
        tree.links.new(pigment.outputs[2], color)
        bump = tree.nodes.new('ShaderNodeTexImage')
        bump.image = embossed if mat.name in sheets else rolled
        if mat.name in drums:
            bump.image = drums[mat.name][1]
        normal = tree.nodes.new('ShaderNodeNormalMap')
        tree.links.new(bump.outputs[0], normal.inputs['Color'])
        tree.links.new(normal.outputs[0], shader.inputs['Normal'])


enamel()
if __name__ == '__main__':
    model.write(OUT)
