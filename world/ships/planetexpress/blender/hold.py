"""Cargo hold from 36 and 37. Factory Blender writes the packed hold.glb.

Game metres, Y up. Door on Z=0, deck on Y=0. The camera fits live in
renders/hold/shoot.py. The first right knee, the front lamp, the crate and
the first course of plates are the high shot. The floor, toe, lower flank
and movable tray are the low shot. The forward bulkhead is behind the lamp.
Neither frame includes both ends. The other bays repeat the drawn section.
"""

###############
# Imports
###############

import math
import os
import sys

import bmesh
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, *[os.pardir] * 3, "droids"))
sys.dont_write_bytecode = True
import kit  # noqa: E402  (world/droids/kit.py)

###############
# Constants
###############

OUT = os.path.join(HERE, os.pardir, "hold.glb")
DEEP = 0.035


def linear(text: str) -> tuple[float, ...]:
    """A drawn colour as Blender takes it."""
    parts = [int(text[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts)


def wound(loop: list) -> list:
    """A loop of (x, y) points, anticlockwise."""
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(loop, loop[1:] + loop[:1]))
    return list(loop) if area > 0 else list(reversed(loop))


def inset(loop: list, d: float) -> list:
    """An anticlockwise loop drawn in by d (out, if d is negative), its corners mitred."""
    out = []
    for i, p in enumerate(loop):
        a, b, c = Vector(loop[i - 1]), Vector(p), Vector(loop[(i + 1) % len(loop)])
        e, f = (b - a).normalized(), (c - b).normalized()
        n, m = Vector((-e.y, e.x)), Vector((-f.y, f.x))
        q = b + (n + m) * (d / max(0.35, 1 + n.dot(m)))
        out.append((q.x, q.y))
    return out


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


def flat(bm: bmesh.types.BMesh, loops: list, z: float) -> list:
    """The face between the loops (the first round the rest) at height z, looking along +z; gives each loop's corners."""
    rings = [[bm.verts.new((*p, z)) for p in loop] for loop in loops]
    edges = [bm.edges.new((a, b)) for ring in rings for a, b in zip(ring, ring[1:] + ring[:1])]
    if len(rings) == 1:
        bm.faces.new(rings[0])
    else:
        for g in bmesh.ops.triangle_fill(bm, edges=edges, use_beauty=True, use_dissolve=False, normal=(0, 0, 1))[
            "geom"
        ]:
            if isinstance(g, bmesh.types.BMFace):
                g.normal_update()
                if g.normal.z < 0:
                    g.normal_flip()
    return rings


def bridge(bm: bmesh.types.BMesh, low: list, high: list) -> None:
    """The band between two loops of as many corners, low's left side out."""
    for i in range(len(low)):
        k = (i + 1) % len(low)
        bm.faces.new((low[i], low[k], high[k], high[i]))


def framed(
    outline: list, windows: list, depth: float = DEEP, bevel: float = 0.006, foot: float = 0.0
) -> bmesh.types.BMesh:
    """A slab on z = foot, its top at depth, with windows cut through it, every top edge chamfered; no back."""
    bm = bmesh.new()
    loops = [wound(outline)] + [wound(w) for w in windows]
    signs = [1] + [-1] * len(windows)
    tops = flat(bm, [inset(loop, s * bevel) for loop, s in zip(loops, signs)], depth)
    for loop, s, top in zip(loops, signs, tops):
        mid = [bm.verts.new((*p, depth - bevel)) for p in loop]
        low = [bm.verts.new((*p, foot)) for p in loop]
        pairs = [(low, mid), (mid, top)] if s > 0 else [(mid, low), (top, mid)]
        for a, b in pairs:
            bridge(bm, a, b)
    bm.normal_update()
    return bm


def stood(bm: bmesh.types.BMesh, at: tuple, u: tuple, v: tuple) -> bmesh.types.BMesh:
    """Something drawn flat (x, y, z out) put with its origin at `at`, its x along u and its y along v."""
    u, v = Vector(u).normalized(), Vector(v).normalized()
    n = u.cross(v)
    m = Matrix(((u.x, v.x, n.x, at[0]), (u.y, v.y, n.y, at[1]), (u.z, v.z, n.z, at[2]), (0, 0, 0, 1)))
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    bm.normal_update()
    return bm


HALF, HIGH, LENGTH = 4.705, 3.085, 10.0
FOOT = 3.60
BELT, PLATE = 0.098, 2.194
SEAM = 6.0
HEX = {
    "bulkhead": "#495550",
    "overhead": "#43383C",
    "steel": "#646565",
    "plate": "#707171",
    "ink": "#13121D",
    "glint": "#828886",
    "foot": "#403A52",
    "bolt": "#424053",
    "rail": "#0C3238",
    "railLit": "#286062",
    "railDark": "#08242B",
    "web": "#75718B",
    "webSide": "#4D4962",
    "webLip": "#908CA4",
    "plank": "#829190",
    "joint": "#273032",
    "lip": "#A1A8A4",
    "doorFrame": "#493B41",
    "shutter": "#292730",
    "door": "#33313B",
    "stem": "#584D50",
    "shadeTop": "#729F9B",
    "shadeSide": "#476967",
    "shadeBand": "#243E42",
    "lampDome": "#496967",
    "timber": "#67573E",
    "endGrain": "#503F2C",
    "grain": "#37291E",
    "nail": "#221812",
    "enamel": "#07537C",
    "rimBlue": "#0A76B5",
    "rimGleam": "#2385C4",
    "legGlint": "#08AF92",
    "inside": "#063D5B",
    "contact": "#687975",
    "footBlue": "#0583C0",
    "castor": "#092F48",
    "leg": "#008E82",
    "sand": "#A18C68",
    "heap": "#776040",
    "pebble": "#100E0D",
    "gleam": "#EEE5A6",
}
kit.reset()
model = kit.Model(
    "hold", {name: (linear(t), 0.8, 0.0) for name, t in HEX.items()}, {"rays": 24, "reach": 0.35, "floor": 0.0}
)
for name in ("hold", "door_left", "door_right", "crate_1", "tray"):
    model.node(name)


def add(mat, bm, smooth=35, node="hold"):
    if node == "crate_1":
        kit.move(kit.turn(bm, "y", -90), 3.369, 0, 3.09)
    # Split at the drawn material boundary after shaping the entire bevel.
    for side, face in [("shadeSide", "shadeTop"), ("webSide", "web")]:
        if mat != side or not any(f.material_index for f in bm.faces):
            continue
        broad = bm.copy()
        for piece, keep in [(bm, 0), (broad, 1)]:
            bmesh.ops.delete(piece, geom=[f for f in piece.faces if f.material_index != keep], context="FACES")
            for f in piece.faces:
                f.material_index = 0
        model.add(node, face, broad, smooth)
    model.add(node, mat, bm, smooth)


def box(mat, x0, x1, y0, y1, z0, z1, bevel=0, node="hold"):
    at = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    add(mat, kit.box(x1 - x0, y1 - y0, z1 - z0, at, bevel), node=node)


def surface(mat, rows, toward, node="hold"):
    bm = bmesh.new()
    rings = [[bm.verts.new(p) for p in row] for row in rows]
    for a, b in zip(rings, rings[1:]):
        for i in range(len(a) - 1):
            face = bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
            face.normal_update()
            if face.normal.dot(Vector(toward) - face.calc_center_median()) < 0:
                face.normal_flip()
    bm.normal_update()
    add(mat, bm, node=node)


def fastener(p, normal, radius, head="bolt", node="hold", segments=8):
    # Dark washer and shallow raised cap. The small heads are single fans.
    n = Vector(normal).normalized()
    u = n.orthogonal().normalized()
    v = n.cross(u)
    for mat, size, depth in [("ink", 1.37, 0.001), (head, 1, 0.002)]:
        arc = [
            (size * radius * math.cos(i * math.tau / segments), size * radius * math.sin(i * math.tau / segments))
            for i in range(segments)
        ]
        bm = bmesh.new()
        ring = flat(bm, [arc], depth)[0]
        if mat == head:
            bm.faces.remove(next(iter(bm.faces)))
            apex = bm.verts.new((0, 0, depth + radius * 0.48))
            for a, b in zip(ring, ring[1:] + ring[:1]):
                bm.faces.new((a, b, apex))
        add(mat, stood(bm, p, u, v), 60, node)


# Pale boards. Course positions taken across the bottom of 37.
centre = (0, 1.5, 5)
cuts = (
    [-FOOT]
    + [FOOT - d for d in reversed([0.285, 0.633, 0.909, 1.178, 1.363] + [1.627 + 0.233 * i for i in range(24)])]
    + [FOOT]
)
box("joint", -FOOT, FOOT, -0.055, -0.001, 0, LENGTH)

def board_x(x, z):
    # The courses in 37 spread at different rates down the length of the deck.
    # Taper the end boards between the measured courses and the square sills.
    rates = (.015, .038, .022, .009, -.036)
    course = min(range(5), key=lambda k: abs(x - cuts[-2-k]))
    slope = rates[course] * max(0, min(1, (x - 1.62) * 5, (FOOT - x) * 6))
    return x - slope * min(1, z / 5, (LENGTH - z) / 2) * (z - 6.6)


stations = (0, 3, 5, 8, LENGTH)
for a, b in zip(cuts, cuts[1:]):
    for colour, left, right, top in [("plank", .007, -.007, 0), ("lip", .007, .014, .0007)]:
        end = b if colour == "plank" else a
        surface(colour, [[(board_x(x,z), top,z) for x in (a+left, end+right)] for z in stations], centre)


def wall(y):
    if y <= 1.3:
        return FOOT + 0.449 * y - 0.04 * y * y
    if y >= 2.1:
        return HALF - 0.16 * (HIGH - y) ** 2
    # Hermite join between the two different parts of the bilge seen in 37 and 36.
    t = (y - 1.3) / 0.8
    return (
        (4.1161 * (1 + 2 * t) + 0.276 * t) * (1 - t) ** 2
        + (HALF - 0.16 * 0.985**2) * t * t * (3 - 2 * t)
        - 0.25216 * t * t * (1 - t)
    )


def joint(y):
    return SEAM + 0.188 * min(y, 0.9) + .003 * max(0, 1-y/.25) - .004 * min(1,y/.12) - 0.04 * max(0, 1 - y / 0.29) ** 2


def plate_strip(sign, mat, ys, a, b, proud=0):
    surface(mat, [[(sign * (wall(y) - proud), y, z(y)) for z in (a, b)] for y in ys], centre)


def fixed(z):
    return lambda y: z


def fasten(sign, y, z, r):
    # Keep both halves of each head on the same chord as the plate.
    low, high = next((a, b) for a, b in zip(levels, levels[1:]) if a <= y <= b)
    slope = (wall(high) - wall(low)) / (high - low)
    x = wall(low) + slope * (y - low)
    fastener((sign * (x - 0.0027), y, z), (-sign, slope, 0), r, segments=12 if r > 0.008 else 8)


levels = (
    [0, BELT / 2, BELT]
    + [BELT + i * (PLATE - BELT) / 15 for i in range(1, 16)]
    + [PLATE + i * (HIGH - PLATE) / 8 for i in range(1, 9)]
)


def height_of_lap(z):
    return PLATE + 0.030 * max(-1.1, min(1.55, 1.55 - z)) + .008


for side in (1, -1):
    breaks = [fixed(0), lambda y: 1.544 + 0.041 * (HIGH - y), fixed(3.38), joint, fixed(8.83), fixed(LENGTH)]
    plate_strip(side, "foot", levels[:3], fixed(0), fixed(LENGTH))
    # Split each plate at its actual lap instead of laying a stripe over
    # a straight material boundary. Keep the wall chords under each stud.
    for colour, above in [("plate", False), ("steel", True)]:
        rows = []
        for z in (0, 1.55, 2.65, LENGTH):
            lap = height_of_lap(z)
            ys = [lap] + levels[18:] if above else levels[2:17] + [lap]
            rows.append([(side * wall(y), y, z) for y in ys])
        surface(colour, rows, centre)
    for colour, dy0, dy1 in [("ink", -0.002, 0.002), ("glint", -0.004, -0.002)]:
        plate_strip(side, colour, [BELT + dy0, BELT + dy1], fixed(0), fixed(LENGTH), 0.002)
        rows = []
        for z in (0, 1.55, 2.65, LENGTH):
            row = []
            for dy in (dy0, dy1):
                y = height_of_lap(z) + dy
                row.append((side * (wall(y) - 0.003), y, z))
            rows.append(row)
        surface(colour, rows, centre)
    for line in breaks[1:-1]:
        ys = levels
        plate_strip(side, "ink", ys, lambda y: line(y) - 0.002, lambda y: line(y) + 0.002, 0.003)
        plate_strip(side, "glint", ys, lambda y: line(y) + 0.002, lambda y: line(y) + 0.004, 0.003)
        for k in range(15):
            y = 0.058 + 0.21 * k
            if line is joint:
                if k > 6 and k % 2:
                    continue
                if k < 7:
                    y = [0.055, 0.154, 0.242, 0.330, 0.426, 0.517, 0.618][k]
                fasten(side, y, line(y) + ([.055,.054,.054,.055,.058,.056,.051][k] if k < 7 else .054), 0.0096)
            else:
                if line is breaks[1]:
                    y = [3.034, 2.943, 2.821, 2.724, 2.606, 2.509, 2.412, 2.318, 2.240, 2.101, 1.98, 1.88, 1.78, 1.68, 1.58][k]
                fasten(side, y, line(y) + ([.049,.052,.050,.049,.049,.049,.051,.053,.054][k] if line is breaks[1] and k < 9 else .050), 0.0074)
    lap_studs = [.151 + .129 * k for k in range(7)] + [
        1.039, 1.266, 1.443, 1.550, 1.678, 1.823, 2.008, 2.18, 2.36, 2.54, 2.72, 2.9, 3.08
    ]
    for z in lap_studs:
        if abs(z - 1.59) > 0.033:
            fasten(side, height_of_lap(z) - (.052 if z < .6 else .044 if z < 1.3 else .037), z, 0.0077)
    for z in [3.56 + i * 0.39 for i in range(17)]:
        fasten(side, height_of_lap(z) - 0.038, z, 0.007)

    # A tapered teal stringer return is broad at the end of the deck.
    run = [(0, 4.366, 2.866), (.4, 4.444, 2.929), (.8, 4.519, 2.976),
           (1.6, 4.655, 3.044), (2.0, 4.655, 3.004), (LENGTH, 4.655, 2.990)]
    for colour, ya, yb, offset in [
        ("rail", 0, HIGH, 0),
        ("railLit", 0.072, HIGH, 0.002),
        ("railDark", 0, 0.050, 0.002),
    ]:
        surface(
            colour,
            [[(side * (x - offset), min(HIGH-.001, h + lift) if lift != HIGH else HIGH, z) for lift in (ya, yb)] for z, x, h in run],
            centre,
        )
    # Chamfer underside up to the skin. The run is deepest at the end cap.
    surface("railDark", [[(side * x, h, z), (side * (HALF), min(HIGH - .001, h + .032 + .077 * min(1, z/.6)), z)]
                         for z,x,h in run], (0,-30,0))

# Fore sliding pair and the clear rear companionway. The end elevations are inferred.
# Drop the two end bays at the bulkhead lips, easing into the full
# deck height before the second frame. The top skin sets the outer bound.
ceiling = [(0, HIGH - .024), (1.36, HIGH - .024), (2.25, HIGH),
           (LENGTH - 2.25, HIGH), (LENGTH - 1.36, HIGH - .024), (LENGTH, HIGH - .024)]
for side in (-HALF, HALF):
    surface("overhead", [[(side, y, z), (side, HIGH + .05, z)] for z, y in ceiling], centre)
surface("overhead", [[(x, y, z) for z, y in ceiling] for x in (-HALF, HALF)], centre)
surface("overhead", [[(x, HIGH + .05, z) for z in (0, LENGTH)] for x in (-HALF, HALF)], (0, 10, 5))
for z in (0, LENGTH):
    surface("overhead", [[(x, h, z) for h in (HIGH - .024, HIGH + .05)]
                         for x in (-HALF, HALF)], (0, HIGH, 2*z - LENGTH/2))
section = [(wall(i * HIGH / 24), i * HIGH / 24) for i in range(25)]
for end, way, w, h in [(0, 1, 0.86, 2.10), (LENGTH, -1, 0.85, 2.54)]:
    shape = section + [(-x, y) for x, y in reversed(section)] + [(-w, 0), (-w, h), (w, h), (w, 0)]
    add(
        "bulkhead",
        stood(framed([(way * x, y) for x, y in shape], [], 0.012, 0.003, -0.035), (0, 0, end), (way, 0, 0), (0, 1, 0)),
    )
    for sign in [-1, 1]:
        x = sign * (w + 0.042)
        box("doorFrame", x - 0.042, x + 0.042, 0, h + 0.04, end - 0.065, end + 0.065, 0.01)
    box("doorFrame", -w - 0.08, w + 0.08, h, h + 0.085, end - 0.065, end + 0.065, 0.012)
for sign, name in [(-1, "door_left"), (1, "door_right")]:

    def leaf(mat, a, b, lo, hi, back, front, bevel=0):
        left, right = sorted((sign * a, sign * b))
        box(mat, left, right, lo, hi, back + 0.017, front + 0.017, bevel, name)

    leaf("shutter", 0, 0.86, 0.001, 2.10, -0.042, 0.008, 0.004)
    leaf("door", 0.004, 0.856, 0.002, 2.09, 0.008, 0.011)
    leaf("doorFrame", 0.795, 0.853, 0.001, 2.10, 0.01, 0.058, 0.008)
    leaf("doorFrame", 0.001, 0.796, 2.04, 2.098, 0.01, 0.058, 0.006)
    leaf("ink", 0.003, 0.796, 0.008, 2.04, 0.011, 0.016)
    for i in range(21):
        leaf("shutter", 0.004, 0.785, 0.023 + i * 0.096, 0.115 + i * 0.096, 0.016, 0.023)

    for x in (0.032, 0.82):
        for y in (0.055, 2.064):
            fastener((sign * x, y, 0.075), (0, 0, 1), 0.006, "bolt", name)
    leaf("doorFrame", 0.001, 0.79, 0, 0.025, 0.01, 0.058, 0.003)


# Framed blind on the forward bulkhead, right of the entry in 36.
box("doorFrame", 1.61, 2.833, .77, 2.078, .022, .075, .014)
box("ink", 1.662, 2.782, .822, 2.018, .075, .078)
for i in range(13):
    top = 1.999 - i * .090
    box("door", 1.67, 2.755, top - .086, top, .078, .085, .002)

# Return of the side plates onto the front bulkhead. The bend is visible in
# the gap between the back of the knee and the timber corner in frame 36.
def cheek(y):
    return 4.366 - 0.212 * (2.857 - y) ** 2


for sign in (-1, 1):
    for a, b in [(1.46, PLATE), (PLATE, 3.03)]:
        ys = [a + (b - a) * i / 12 for i in range(13)]
        surface("plate", [[(sign * x, y, 0.021) for x in (cheek(min(y, 2.857)), min(HALF, wall(y)+.003))] for y in ys], centre)
        for mat, left_edge, r in [("ink", 0, 0.004), ("glint", 0.004, 0.007)]:
            surface(mat, [[(sign * (cheek(min(y,2.857)) + u), y, 0.022) for u in (left_edge, r)] for y in ys], centre)
    for i in range(12):
        y = [2.844, 2.770, 2.66, 2.55, 2.43, 2.31, 2.19, 2.08, 1.998, 1.908, 1.829, 1.729][i]
        fastener((sign * (cheek(y) + 0.046 - max(0, 2-y)**2*.271), y, 0.022), (0, 0, 1), 0.0074)


# Perforated knees. The three visible holes have different bores. The web is
# modelled through to its reverse face, including the dark inside of each cut.
def knee(sign, z):
    inside = [
        (-0.965, 0),
        (-0.984, 0.51),
        (-1.047, 1.22),
        (-1.087, 1.97),
        (-1.087, 2.45),
        (-1.47, 2.605),
        (-1.317, 2.721),
        (-0.514, 3.12),
    ]
    edge = [
        (-0.339, 3.12),
        (-0.492, 2.844),
        (-0.561, 2.63),
        (-0.633, 2.4),
        (-0.71, 2.17),
        (-0.768, 1.93),
        (-0.778, 1.725),
        (-0.787, 1.47),
        (-0.777, 1.2),
        (-0.736, 0.97),
        (-0.761, 0.8),
        (-0.795, 0.60),
        (-0.837, 0.35),
        (-0.875, 0),
    ]
    holes = []
    for x, y, r, stretch in [
        (-1.085, 2.604, 0.068, 0.69),
        (-0.824, 2.644, 0.190, 0.591),
        (-0.916, 2.122, 0.118, 0.746),
        (-0.928, 1.665, 0.08, 0.93),
        (-0.92, 1.25, 0.075, 1),
        (-0.88, 0.77, 0.056, 1),
    ]:
        n = 48 if r > 0.15 else 36 if r > 0.09 else 24
        holes.append(
            [
                (
                    x
                    + r
                    * (
                        stretch * math.cos(math.tau * i / n)
                        + (0.075 if r > 0.15 else 0.044) * math.sin(math.tau * i / n)
                    ),
                    y + r * math.sin(math.tau * i / n),
                )
                for i in range(n)
            ]
        )
    # Ink and a pale crescent on the chamfer, retained in the packed asset.
    for hole in holes:
        for colour, start, stop in [("ink", -.001, .003), ("webLip", .003, .006)]:
            ring_mesh = bmesh.new()
            rings = []
            for d in (start, stop):
                ring = inset(hole, -d)
                if colour == "webLip":
                    ring = [(x-.003, y-.003) for x, y in ring]
                rings.append([ring_mesh.verts.new((sign * (4.25+x), y, z+.0025)) for x, y in ring])
            bridge(ring_mesh, *rings)
            if sign > 0:
                bmesh.ops.reverse_faces(ring_mesh, faces=list(ring_mesh.faces))
            ring_mesh.normal_update()
            add(colour, ring_mesh)
    outline = wound(inside + edge)
    bm = framed(outline, holes, 0.132, 0.002, 0.0)
    back = bmesh.new()
    flat(back, [outline] + holes, 0.0)
    for f in back.faces:
        f.normal_flip()
    # The opposite face and the edges are a step darker than the broad face.
    for f in bm.faces:
        if all(v.co.z > 0.1319 for v in f.verts):
            f.material_index = 1
    for mat, part in [("webSide", bm), ("web", back)]:
        for v in part.verts:
            rear = v.co.z < 0.001
            if v.co.y > 2.83 and v.co.x > -0.7:
                # The top flange sweeps into the beam across the overhead.
                rise = (v.co.y - 2.83) / .29
                v.co.z += (.228 if not rear else .206) * rise
                v.co.x -= .092 * rise
            if rear and v.co.y > 1.55:
                # Sweep the rear flange outboard. Its holes rise with it.
                shift = .194 * min(1, max(0, (v.co.y - 1.55) / .45))
                if 2.52 < v.co.y < 2.68 and -1.149 < v.co.x < -1.03:
                    shift = .124
                    v.co.y += .018
                if v.co.y >= 3.08:
                    shift = .167
                v.co.x += shift
                v.co.y += shift * .21 * min(1, (3.12 - v.co.y) / .23)
            if v.co.y > 3.08:
                # Terminate the swept end just inside the ceiling skin.
                v.co.y = min(v.co.y, HIGH + .003)
                v.co.x += .002 if rear else .003
            if rear:
                v.co.z -= 0.077 if v.co.y < 1.97 else .069 if v.co.y < 2.42 else 0.025
        if sign < 0:
            kit.mirror(part)
        add(mat, kit.move(part, sign * 4.25, 0, z - 0.132))
    # A small foot gusset below the lightening holes.
    outline = [(-0.88, 0), (-0.83, 0.6), (-0.8, 0.96), (-0.808, 1.48), (-0.659, 1.486)]
    outline += [(wall(y) - 4.25 + 0.012, y) for y in [1.625, 1.48, 1.3, 1, 0.7, 0.4, 0]]
    bm = framed(outline, [], 0.082, 0.003)
    low = [v for v in bm.verts if v.co.z < 0.001]
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if all(v in low for v in e.verts)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if sign < 0:
        kit.mirror(bm)
    add("web", kit.move(bm, sign * 4.25, 0, z - 0.106))


for z in (1.05, 4.15, 8.04):
    for sign in (1, -1):
        knee(sign, z)
    # Flush overhead tie set behind the swept tips.
    box("webSide", -3.72, 3.72, HIGH, HIGH + .008, z - .082, z + .065)


def pendant(x, y, z):
    # Tilt the shade about its socket, including the rolled hem and
    # both rings of studs. The conduit itself stays plumb.
    turn = Matrix.Rotation(math.radians(4.25), 3, "Z") @ Matrix.Rotation(math.radians(2.87), 3, "X")
    pivot = Vector((0, .22, 0))
    mount = Vector((x + .003, y + .210, z + .026))

    def rolled(p):
        # Dip the rolled edge toward the aisle, leaving the socket level.
        q = turn @ (p - pivot)
        front = (-.256 * q.x + .967 * q.z) / .346
        across = (.967 * q.x + .256 * q.z) / .346
        hem = max(0, min(1, 1 - p.y / .10))
        q.x -= .002 * hem
        q.y -= hem * (.013 + .002 * front + .002 * across - .018 * across**2)
        return mount + q

    def hang(bm):
        for v in bm.verts:
            v.co = rolled(v.co)
        bm.normal_update()
        return bm

    def spun(mat, profile, count=64, smooth=50):
        bm = kit.lathe(profile, count)
        if mat == "shadeSide":
            for f in bm.faces:
                c = f.calc_center_median()
                if -1.05 < math.atan2(c.x, c.z) < 0.56:
                    f.material_index = 1
        add(mat, hang(bm), smooth)

    add("stem", kit.cylinder(0.025, HIGH - y - 0.26, (x - .003, (HIGH + y + 0.26) / 2, z), segments=24, bevel=0.001))
    add("ink", kit.cylinder(.027, .003, (x-.003, y+.435, z), segments=32, bevel=.0006))
    spun("shadeBand", [(0.061, 0.211), (0.061, 0.292), (0.047, 0.298), (0.025, 0.300), (0, 0.300)], 20)
    spun(
        "shadeSide",
        [
            (0.344, 0.065),
            (0.309, 0.106),
            (0.265, 0.148),
            (0.209, 0.185),
            (0.143, 0.219),
            (0.085, 0.228),
            (0.048, 0.229),
            (0, 0.229),
        ],
    )
    spun("shadeBand", [(0.345, 0), (0.346, 0.005), (0.346, 0.067), (0.344, 0.075)])
    spun("lampDome", [(0, -.013), (.19, -.009), (.313, -.005), (.345, 0), (.345, .004)])
    for rad, level in [(.345, 0), (.344, .075), (.061, .292)]:
        spun("ink", [(rad+.001, level-.0014), (rad+.001, level+.0014)])
    add("shadeBand", kit.cylinder(0.068, 0.033, (x - .004, HIGH - 0.034, z), segments=24, bevel=0.004))
    # Wider fastener interval across the lit side of the rolled band.
    angles = [0, .385, 1.141, 1.805, 2.182, 2.669, 3.195, 3.64, 4.17, 4.69, 5.22, 5.74]
    for n, a in enumerate(angles):
        for r, h, rad in [(0.347, 0.035, 0.0075), (0.063, 0.260, 0.005)]:
            if r < .1:
                if n == 3:
                    continue
                a = {2: .55, 4: 1.83, 5: 2.55}.get(n, a)
            radial = Vector((math.cos(a), 0, math.sin(a)))
            normal = turn @ radial
            at = rolled(radial * r + Vector((0, h, 0)))
            if r > .3:
                # Round over the two heads where the band turns away.
                if n in (2, 5):
                    normal = (normal + Vector((-.26, 0, .97)) * .33).normalized()
                at.y += {2: -.015, 3: .001, 4: -.003, 5: -.006}.get(n, 0)
            fastener(at, normal, rad, "shadeSide", segments=16)


pendant(2.591, 2.307, 1.371)
pendant(-2.591, 2.307, 1.371)
pendant(0, 2.56, 6.45)


# The near upper corner of the braced crate is the one fully exposed in 36.
def crate(x, y, z, width, depth):
    s = 0.055

    def timber(mat, left_edge, r, a, b, near, far):
        box(mat, x + left_edge, x + r, y + a, y + b, z + near, z + far, 0.002, "crate_1")

    timber("grain", -width + 0.014, -0.014, -y + 0.01, -0.015, -depth + 0.014, -0.014)
    for i in range(7):
        left = -width + i * width / 7
        rear = -depth + i * depth / 7
        timber("timber", left + 0.002, left + width / 7 - 0.002, -y + 0.02, -0.02, -0.016, -0.008)
        timber("endGrain", -0.016, -0.008, -y + 0.02, -0.02, rear + 0.002, rear + depth / 7 - 0.002)
        timber("timber", left + 0.002, left + width / 7 - 0.002, -0.017, -0.009, -depth + 0.01, -0.01)
        timber("endGrain", left + 0.002, left + width / 7 - 0.002, -y + 0.02, -0.02, -depth + 0.008, -depth + 0.016)
        timber("timber", -width + 0.008, -width + 0.016, -y + 0.02, -0.02, rear + 0.002, rear + depth / 7 - 0.002)
    for a, b in [(-s, 0), (-y, -y + s)]:
        timber("timber", -width, 0, a, b, -depth, 0)
        timber("endGrain", 0, 0.002, a, b, -depth + 0.001, -0.001)
        for i in [-0.029, -width + 0.026]:
            for h in [a + 0.026, b - 0.012]:
                fastener((x + i+.002, y + h, z+.002), (0, 0, 1), 0.0035, "nail", "crate_1", 12)
        for i in [-0.016, -depth + 0.017]:
            for h in [a + 0.026, b - 0.012]:
                fastener((x + 0.004, y + h - .009, z + i), (1, 0, 0), 0.0035, "nail", "crate_1", 12)
    for left_edge in [-width, -s]:
        for k in [-depth, -s]:
            timber("timber", left_edge, left_edge + s * 0.72, -y + s, -s, k, k + s * 0.72)

    # Fine grain cut into the cap rail and corner post.
    def streak(points, radius, plane):
        bm = bmesh.new()
        verts = []
        for k, (u, v) in enumerate(points):
            q = radius * 1.32 if len(points) == 2 or 0 < k < len(points) - 1 else 0.00025
            verts.append([bm.verts.new(plane(u, v + dy)) for dy in (-q, q)])
        for low, high in zip(verts, verts[1:]):
            face = bm.faces.new((low[0], high[0], high[1], low[1]))
            face.normal_update()
            if face.normal.x + face.normal.z < 0:
                face.normal_flip()
        bm.normal_update()
        add("grain", bm, node="crate_1")

    def face(u, v):
        return x+u, y+v, z+.001

    streak([(-.390,-.029), (-.265,-.032), (-.235,-.035), (-.224,-.031),
            (-.214,-.026), (-.202,-.017), (-.183,-.014), (-.155,-.012), (-.122,-.011)], .0011, face)
    streak([(-.194,-.009), (-.159,-.010), (-.139,-.008), (-.079,-.009)], .0009, face)
    streak([(-.106,-.036), (-.081,-.033), (-.033,-.034)], .0011, face)
    for h in [-0.012, -0.037]:
        streak(
            [(-0.018, h), (-0.064, h - 0.002), (-0.105, h - 0.001), (-0.130, h - 0.005)],
            0.0011,
            lambda u, v: (x + 0.003, y + v, z + u),
        )
    # Uninterrupted marks stop at the edge of the raised post.
    for offset, top, bottom in [(.024, .062, .171), (.076, .072, .172),
                                (.093, .089, .207), (.139, .245, .377)]:
        streak([(-top, 0), (-top-.017, -.002), (-bottom+.019, -.003), (-bottom, 0)],
               .00135, lambda u,v: (x+(.003 if offset < .04 else -.006), y+u, z-offset+v))
    for offset, top, bottom in [(.035,.061,.164), (.024,.130,.248), (.289,.147,.308)]:
        streak([(-top,0),(-top-.013,-.001),(-bottom+.015,-.0015),(-bottom,0)],
               .001, lambda u,v: (x-offset+v, y+u, z+(.002 if offset < .04 else -.006)))
    # Recess shadow and grain under both rails, continued round the post.
    for h in (-s+.002, -s-.004):
        box("grain", x-width+.004, x, y+h-.002, y+h, z-.005, z+.002, node="crate_1")
        box("grain", x, x+.002, y+h-.002, y+h, z-depth+.002, z, node="crate_1")
    for a in (-0.055, -y / 2):
        def brace(u, v):
            return x+u, y+v, z+.018

        streak([(-.332, a-.331), (-.166, a-.104), (-.103, a-.016)], .0016, brace)
        loop = [
            (-width + s, a - .408),
            (-width + s + .085, a - .408),
            (-.059, a - .053),
            (-.060, a),
            (-.121, a),
            (-width + s, a - .311),
        ]
        for start, end in ((loop[4],loop[5]), (loop[2],loop[1])):
            streak([start, end], .002, brace)
        add("timber", kit.move(framed(loop, [], 0.026, 0.003), x, y, z - 0.009), node="crate_1")


# Local depth runs outboard and the braced face looks down the aisle.
crate(0, 1.74, 0, 0.464, 0.555)


# 37. The open pan, its rolled rim, four feet and the mound in it use the
# same node. Local +x is along the boards, +z toward the middle of the hold.
def tray(centre_z, distance, angle):
    def put(mat, bm):
        add(mat, kit.move(kit.turn(bm, "y", angle - 90), FOOT - distance, 0, centre_z), 48, "tray")

    def rim(mat, profile, cap=False):
        bm = bmesh.new()
        loops = []
        for y, w, d, r in profile:
            loop = []
            for i, (x, z) in enumerate([(w - r, d - r), (w - r, -d + r), (-w + r, -d + r), (-w + r, d - r)]):
                for j in range(12):
                    a = math.pi / 2 * (i + j / 11)
                    u = z + r * math.cos(a)
                    taper = max(0, 0.5 - u / (2 * d))
                    # In 37 the rear of the tray narrows and its rear corners
                    # are a little squarer than the ones below the rolled lip.
                    width = (x + r * math.sin(a)) * (1 - (.249 + .018*taper) * taper)
                    if x < 0:
                        # The left rear corner rolls inward more sharply.
                        width -= (x + r * math.sin(a)) * .090 * (-x / w) * taper**7
                    width += (.010 if x > 0 else .037) * taper**6
                    width += .002 * (1 - taper) if x > 0 else -.023 * math.sin(math.pi*taper)
                    if y < .08 and x < 0:
                        width -= .006
                    if y > .15:
                        # Sidewalls flatten under the rolled rim before turning inward.
                        width += .003 * (1-taper)**3
                        width += .002 * (1-taper) * (1 if x > 0 else -1) * math.sin(a)**2
                    depth = u * (1.036 if u > 0 else 1.206)
                    if mat in ("enamel", "inside") and y < 0.15:
                        width *= 1 + 0.06 * taper
                    width += -.001 * taper - .003 + .004 * max(0, width/.28) * taper
                    height = y * .932 - .003 * max(0, u/.303) * min(1, y/.15)
                    if u < 0:
                        height += (.004 - .006 * max(0, width/w)**4) * taper**5
                    elif y > .15:
                        # Roll down toward the mid-span and up at each rounded end.
                        height += (-.0006 + .003 * (width/w)**4) * (u/.303)**4
                    point = Vector((width, height, depth + .008 * taper))
                    # Ease the front shoulders into the rolled corners.
                    if i == 3:
                        point.x += .0045 * math.sin(a)**4
                        # Round the underside of the roll over the left heel.
                        if .15 < y <= .17:
                            point.y -= .006 * math.sin(a)**2
                    if i == 0:
                        point.x -= .002 * math.sin(a)**2 + .009 * math.sin(2*a)
                    if i == 1:
                        point.x -= .013 * math.sin(2*(a-math.pi/2))
                    if i == 3 and j == 0:
                        # Bow the long left side out between the two corner tangencies.
                        shoulder = loop[-1].co.lerp(point, .55)
                        shoulder.x -= .007
                        loop.append(bm.verts.new(shoulder))
                    loop.append(bm.verts.new(point))
            loops.append(loop)
        for a, b in zip(loops, loops[1:]):
            bridge(bm, a, b)
        if cap:
            if len(loops) == 1:
                bm.faces.new(loops[-1][::-1])
            else:
                bm.faces.new(loops[-1])
        bm.normal_update()
        put(mat, bm)

    rim(
        "enamel",
        [
            (0.054, 0.221, 0.217, 0.051),
            (0.058, 0.227, 0.219, 0.053),
            (0.071, 0.234, 0.231, 0.061),
            (0.159, 0.268, 0.301, 0.051),
        ],
    )
    rim("inside", [(0.054, 0.221, 0.217, 0.051)], True)
    rim(
        "rimBlue",
        [
            (0.159, 0.268, 0.301, 0.051),
            (0.16, 0.277, 0.302, 0.051),
            (0.164, 0.283, 0.303, 0.051),
            (0.170, 0.282, 0.304, 0.056),
        ],
    )
    # Follow the roll with contiguous colour bands so the ink and the
    # narrow blue reflection meet the same corner loops on both sides.
    rim("rimGleam", [(0.170, 0.282, 0.304, 0.056),
                     (0.177, 0.277, 0.302, 0.056),
                     (0.181, 0.269, 0.298, 0.052)])
    rim("rimBlue", [(0.181, 0.269, 0.298, 0.052), (0.181, 0.263, 0.290, 0.044)])
    rim("ink", [(0.181, 0.263, 0.290, 0.044), (0.181, 0.260, 0.287, 0.040)])
    rim(
        "inside",
        [
            (0.181, 0.260, 0.287, 0.040),
            (0.176, 0.258, 0.286, 0.040),
            (0.16, 0.250, 0.267, 0.042),
            (0.062, 0.201, 0.191, 0.05),
        ],
        True,
    )
    # Heel of the lip and underside of the bowl.
    rim("ink", [(0.155, 0.270, 0.303, 0.051), (0.161, 0.279, 0.305, 0.051)])
    rim("ink", [(0.053, 0.221, 0.218, 0.051), (0.056, 0.225, 0.22, 0.052)])
    # The flat contact patch travels with the feet of the tray.
    path = [
        (-0.329, 0.122),
        (-0.327, 0.163),
        (-0.310, 0.191),

        (-0.289, 0.213),
        (-0.225, 0.230),
        (0.189, 0.212),
        (0.209, 0.204),
        (0.17, -0.12),
        (-0.16, -0.21),
    ]
    patch = bmesh.new()
    flat(patch, [wound([(v, u) for u, v in path])], 0.001)
    put("contact", stood(patch, (0, 0, 0), (0, 0, 1), (1, 0, 0)))
    for i in (-1, 1):
        for j in (-1, 1):
            # Seat the rear pair inside the narrowing bottom of the tub.
            x, z = i * .201 - .002, j * .209 - i * .008
            if j < 0:
                x = i * .143
                z = -.191
            put("footBlue", kit.ball(0.012, (x - i*.004, 0.010, z), 20, 10, (1, 0.833, 1)))
            put("castor", kit.ball(.019, (x, .026, z), 24, 10, (1, .73, 1)))
            leg = kit.cylinder(0.013, 0.037, (x, 0.050, z), segments=24, bevel=0.002, r2=0.015)
            for v in leg.verts:
                v.co.x += -i * .41 * (v.co.y - .033)
            put("leg", leg)
            put("legGlint", kit.ball(.005, (x-.008*i, .044, z+.012), 10, 6, (1.65, .87, .5)))
            put("ink", kit.cylinder(.0193, .002, (x, .023, z), segments=24))
    # Cross sections along the two banks, the low edge and the back drift.
    # The fill has its own outline independent of the moulded bowl.
    banks = [
        (-.215,.238), (-.208,.166), (-.201,.15), (-.203,.126),
        (-.198,.098), (-.198,.079), (-.194,.042), (-.195,.023),
        (-.188,-.015), (-.190,-.047), (-.180,-.087), (-.181,-.113),
        (-.172,-.159), (-.171,-.188), (-.165,-.223), (-.166,-.25),
        (-.160,-.278), (-.156,-.317), (-.150,-.338), (-.137,-.343),
        (-.119,-.337), (-.090,-.317), (-.055,-.319), (-.018,-.311),
        (.01,-.314), (.045,-.302), (.068,-.303), (.099,-.294),
        (.124,-.288), (.144,-.281), (.160,-.274), (.165,-.260),
        (.172,-.223), (.173,-.186), (.176,-.134), (.177,-.099),
        (.184,-.061), (.190,-.033), (.19,-.004), (.196,.024),
        (.201,.073), (.207,.096), (.212,.125), (.220,.183),
        (.218,.236), (.161,.242), (.037,.248), (-.097,.244),
    ]
    # Pull in the far bank, opening up the two dark channels beside the fill.
    banks = [(x + (.010 if x < 0 else .008) * max(0, 1 - abs(z+.12)/.36),
              z - .056 * max(0, min(1, (-z-.20)/.12)) * max(0, -x/.16)) for x,z in banks]
    fill = bmesh.new()
    top = flat(fill, [wound(banks)], .1435)[0]
    for v in top:
        v.co.y, v.co.z = v.co.z, v.co.y
    for f in fill.faces:
        f.normal_flip()
    lower = [fill.verts.new((v.co.x*.86, .102, v.co.z*.72)) for v in top]
    bridge(fill, top, lower)
    fill.faces.new(lower)
    fill.normal_update()
    put("sand", fill)

    # Lay short rounded crests along the banks, including the two back corners.
    for i, (x, z) in enumerate(banks[:44]):
        size = .0055 + .0011 * math.sin(i*1.7)
        if i not in (1, 7, 10, 21, 29, 35, 41, 42):
            spread = 3.5 if i < 18 or i > 30 else 1.35
            put("sand", kit.ball(size, (x, .141, z), 10, 4, (1, .61, spread)))
    # Small dark flecks and bent ridges on the fill in 37.
    flecks = [
        (-.134,-.255), (-.125,-.153), (-.123,-.056), (-.136,-.014), (-.146,.093),
        (-.159,.027), (-.113,.151), (-.069,.081), (-.056,.016), (-.043,.115),
        (-.014,.124), (.023,.132), (.048,.126), (.056,-.021), (.090,.022),
        (.111,-.178), (.120,.126), (.133,-.038), (.152,-.145), (.157,.138),
        (.173,.104), (.167,-.042), (.159,.053), (.041,-.204), (.084,-.091),
        (-.045,-.220), (-.058,-.146), (-.179,.166)
    ]
    for i, (x, z) in enumerate(flecks):
        put("heap", kit.ball(.002 + i % 3 * .00055, (x, .143, z), 8, 4, (1, 1.1, 1.25)))
    for x, z in [(.111,-.178), (.153,-.145), (.157,.138), (.173,.104), (.167,-.042), (.12,.126), (-.125,-.153),
                 (.130,.122), (.140,.116), (.161,-.150), (.174,-.039), (.171,.084), (.181,.077)]:
        arch = [[(x+.007*math.cos(t), .1436+.005*math.sin(t)+dy, z)
                 for dy in (0, .0025)] for t in [i*math.pi/8 for i in range(9)]]
        ridge = bmesh.new()
        pairs = [[ridge.verts.new(p) for p in row] for row in arch]
        for a,b in zip(pairs,pairs[1:]):
            ridge.faces.new((a[0], a[1], b[1], b[0]))
        ridge.normal_update()
        put("heap", ridge)
    put("heap", kit.ball(.023, (-.022, .144, .010), 20, 6, (1.12, .06, 1.64)))
    put("pebble", kit.ball(0.019, (-0.008, 0.153, -0.026), 24, 12, (1.03, 0.95, 0.99)))
    put("gleam", kit.ball(0.005, (-.004, 0.163, -0.013), 12, 6))


tray(SEAM + 0.7713, 0.823, 2.60)

# As in hall.py, bring the baked shade back up to the cel palette before packing.
counts = model.finish()
tris = sum(counts.values())
print("TRIS", tris, counts)
for ob in model.made.values():
    for each in ob.data.color_attributes["shade"].data:
        s = min(1.0, 0.89 + 0.11 * (each.color[0] - 0.3) / 0.7)
        each.color = (s, s, s, 1.0)
if __name__ == "__main__":
    assert tris <= 45000, tris
    model.write(os.path.abspath(OUT))
