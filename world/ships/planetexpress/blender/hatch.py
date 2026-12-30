"""Planet Express hatch room, metres in game axes. Build beside the hall with Blender.
Stills 18 (hall bulkhead and well), 17 (starboard lock) and 53 (aft wall)."""

import math
from math import cos, sin, tau
import os
import sys

import bmesh
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, *[os.pardir] * 3, "droids"))
sys.dont_write_bytecode = True
import kit  # noqa: E402  (world/droids/kit.py)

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
        for g in bmesh.ops.triangle_fill(
            bm, edges=edges, use_beauty=True, use_dissolve=False, normal=(0, 0, 1)
        )["geom"]:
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


def sheet(loop: list, z: float = 0.008, soft: float = 0.06) -> bmesh.types.BMesh:
    """A panel in a window: its face, with a ring inside for the shade to fall off over."""
    bm = bmesh.new()
    loop = wound(loop)
    out = [bm.verts.new((*p, z)) for p in inset(loop, -0.002)]
    near = [bm.verts.new((*p, z)) for p in inset(loop, soft)]
    bridge(bm, out, near)
    bm.faces.new(near)
    bm.normal_update()
    return bm


def eased(loop: list, r: float) -> list:
    """A loop with its square corners rounded to r."""
    out = []
    loop = wound(loop)
    for i, p in enumerate(loop):
        a, b, c = Vector(loop[i - 1]), Vector(p), Vector(loop[(i + 1) % len(loop)])
        e, f = (a - b).normalized(), (c - b).normalized()
        if r <= 0 or e.dot(f) < -0.8:
            out.append(tuple(b))
            continue
        q, s = b + e * r, b + f * r
        out += [tuple(q), tuple(0.25 * q + 0.5 * b + 0.25 * s), tuple(s)]
    return out


OUT = os.path.abspath(os.path.join(HERE, os.pardir, "hatch.glb"))

# Local axes on each bulkhead: across, up, proud into the room.
LEFT, RIGHT, LENGTH, HIGH = -3.38, 4.05, 4.80, 2.56
WELL = (3.24, 0.86)
LOCK = 2.48
PASSAGE = 3.55
HEX = dict(
    lampCyan="064f58",
    pipeLight="3c4754",
    lockDeck="24393e",
    ink="15191b",
    gap="122e2a",
    seam="1c4138",
    glint="477461",
    deck="3d715b",
    frame="6e876a",
    bottom="646f58",
    inset="2c585b",
    insetShadow="10382f",
    returnPanel="1f534b",
    returnRail="34532d",
    ceilJoint="091112",
    glassShine="2c595e",
    socket="151b25",
    shadow="303837",
    brassGlare="d8c863",
    edge="859c7c",
    trim="798e89",
    jamb="373d35",
    leaf="0a3136",
    lampGlass="4c9792",
    lampGreen="5bf190",
    green="449364",
    red="a6453c",
    amber="ac782f",
    lampDisplay="c8b54d",
    lampGold="f4bd4d",
    steel="505957",
    purple="796b87",
    slot="302d38",
    hose="491e27",
    violet="534564",
    tie="b19572",
    brass="806730",
    rustRed="773e36",
    rim="53929a",
    lining="295458",
    deep="193b3d",
    wall="3a4443",
    slope="434d4e",
    crown="2f3535",
    band="273933",
    ceiling="162623",
    blue="0a3446",
    joint="252e2f",
    panel="515568",
    pipe="22262f",
    vent="28323b",
    lampRuby="461d28",
    keys="283256",
    lock="343c49",
    gasket="202330",
    ring="434859",
    glass="275052",
    boreLight="10262c",
    tunnel="21454c",
    stripe="a78343",
)
kit.reset()
model = kit.Model(
    "hatch", {k: (linear("#" + h), 0.8, 0.0) for k, h in HEX.items()}, {"rays": 24, "reach": 0.35, "floor": 0.0}
)
for part in ("hatch", "door_hall", "door_passage", "door_airlock", "screen_console", "screen_status"):
    model.node(part)


def circle(x, y, r, n=64):
    return [(x + r * cos(i * tau / n), y + r * sin(i * tau / n)) for i in range(n)]


class Face:
    def __init__(self, origin, across, up=(0, 1, 0)):
        self.axes = origin, across, up

    def put(self, m, mesh, node="hatch", smooth=35):
        model.add(node, m, stood(mesh, *self.axes), smooth)

    def plate(self, m, loop, d=0.003, holes=(), node="hatch"):
        bm = bmesh.new()
        flat(bm, [wound(l) for l in [loop, *holes]], d)
        bm.normal_update()
        self.put(m, bm, node)

    def bar(self, m, x, y, w, h, d=0.004, node="hatch"):
        self.plate(m, rect(x - w / 2, y - h / 2, x + w / 2, y + h / 2), d, node=node)

    def slab(self, m, loop, d, foot=0, b=0.005, holes=(), node="hatch"):
        self.put(m, framed(loop, list(holes), d, b, foot), node)

    def box(self, m, x, y, w, h, d, foot=0, b=0.003, node="hatch"):
        self.put(m, kit.box(w, h, d - foot, at=(x, y, (foot + d) / 2), bevel=b), node)

    def disk(self, m, x, y, r, d, n=24, node="hatch"):
        self.plate(m, circle(x, y, r, n), d, node=node)

    def ring(self, m, x, y, profile, n=64, node="hatch"):
        bm = kit.turn(kit.lathe(profile, n), "x", 90)
        self.put(m, kit.move(bm, x, y, 0), node)

    def line(self, m, path, r, segments=10, steps=4, node="hatch"):
        self.put(m, kit.tube(path, r, segments, steps), node, 55)


front = Face((0, 0, 0), (1, 0, 0))
side = Face((RIGHT, 0, 0), (0, 0, 1))
lock = Face((LEFT, 0, LOCK), (0, 0, -1))
aft = Face((0, 0, LENGTH), (-1, 0, 0))
floor = Face((0, 0, 0), (0, 0, 1), (1, 0, 0))
sky = Face((0, HIGH, 0), (1, 0, 0), (0, 0, 1))

# 18. Cut the opening through the deck. Stop the plate seams at the circular lip.
wx, wz = WELL
floor.plate("deck", rect(0, LEFT, LENGTH, RIGHT), 0, [circle(wz, wx, 0.69, 80)])
# The drawn lines converge slightly differently on either side of the threshold.
# Join corresponding tile corners in depth, stopping each course at the shaft lip.
def deck_joint(start, end):
    z0, x0 = start
    z1, x1 = end
    axis = Vector((x0 - x1, z1 - z0)).normalized()
    if axis.x + axis.y < 0:
        axis.negate()
    for paint, offset, width, h in (("seam", 0, 0.012, 0.001), ("glint", 0.011, 0.008, 0.002)):
        p, q = Vector(start) + axis*offset, Vector(end) + axis*offset
        side = axis * (width / 2)
        floor.plate(paint, [tuple(v) for v in (p+side, q+side, q-side, p-side)], h)


for x0, x1 in [(-2.01, -2.01), (-1.2, -1.17), (-0.372, -0.382),
               (0.52, 0.391), (1.38, 1.291), (2.22, 2.21), (3.12, 3.045)]:
    start = 1.57 if abs(x0 - wx) < 0.72 else 0
    end = 1.943 if start else 2.362
    deck_joint((start, x0 + start * (x1 - x0) / 2.37), (end, x1))
for z0, z1, x1 in [(0.818, 0.95, 2.541), (1.737, 1.943, 3.045), (2.362, 2.362, 2.21)]:
    deck_joint((z0, LEFT), (z1, x1))
floor.ring("lining", wz, wx, [(0.69, 0.06), (0.67, 0.07), (0.574, 0.07), (0.55, 0.068), (0.55, -0.72)], 80)
floor.ring("rim", wz, wx, [(0.70, -0.01), (0.70, 0.073), (0.68, 0.112), (0.58, 0.112), (0.568, 0.07)], 80)
for j in range(10):
    a = tau * j / 10
    strip = [
        (wz + r * cos(a + t), wx + r * sin(a + t))
        for r, t in [(0.579, -0.008), (0.681, -0.008), (0.681, 0.008), (0.579, 0.008)]
    ]
    floor.plate("lining", strip, 0.114)
for y in (-0.085, -0.36, -0.69):
    floor.ring("deep", wz, wx, [(0.55, y), (0.54, y), (0.54, y - 0.017), (0.55, y - 0.017)], 72)
for a in (0.1, 1.69, 3.37, 4.94):
    floor.line("deep", [(wz + 0.548 * cos(a), wx + 0.548 * sin(a), y) for y in (-0.71, 0.04)], 0.009, 6, 1)
# The handhold comes up inside the well before returning to a deck socket.
floor.line(
    "rustRed",
    [
        (wz + 0.018, wx - 0.54, -0.61),
        (wz + 0.018, wx - 0.539, 0.375),
        (wz + 0.026, wx - 0.549, 0.452),
        (wz + 0.019, wx - 0.567, 0.508),
        (wz + 0.018, wx - 0.582, 0.507),
        (wz + 0.044, wx - 0.581, 0.475),
        (wz + 0.044, wx - 0.581, 0.112),
    ],
    0.015,
    24,
    6,
)
floor.disk("deep", wz + 0.044, wx - 0.581, 0.04, 0.119, 24)
floor.disk("brass", wz + 0.044, wx - 0.581, 0.03, 0.123, 24)
for z, x in [(0.41, -0.085), (0.81, -1.605), (1.28, -0.85), (1.29, 0.17), (1.95, 0.0)]:
    floor.disk("seam", z, x, 0.012, 0.004, 7)
    floor.disk("seam", z + 0.041, x + 0.035, 0.006, 0.004, 6)
floor.plate(
    "bottom",
    [(0.492, 1.55), (0.498, 1.78), (0.521, 1.83), (0.539, 1.77), (0.527, 1.65), (0.554, 1.58), (0.537, 1.53)],
    0.004,
)


# Hall opening and the recessed sliding leaf.
def doorway(w, a, b, centre, half, h):
    w.plate(
        "frame",
        [
            (a, 0),
            (centre - half, 0),
            (centre - half, h),
            (centre + half, h),
            (centre + half, 0),
            (b, 0),
            (b, HIGH),
            (a, HIGH),
        ],
        0,
    )
    for l, r in [(a, centre - half), (centre + half, b)]:
        w.box("trim", (l + r) / 2, 0.067, r - l, 0.134, 0.028, 0)
        w.bar("bottom", (l + r) / 2, 0.489, r - l, 0.658, 0.003)


doorway(front, LEFT, RIGHT, 0, 0.81, 2.04)
doorway(side, 0, LENGTH, PASSAGE, 0.63, 2.32)
front.slab(
    "trim",
    [
        (-1.019, 0),
        (-0.81, 0),
        (-0.81, 1.971),
        (-0.77, 2.018),
        (0.766, 2.046),
        (0.81, 2.022),
        (0.81, 0),
        (1.012, 0),
        (1.004, 2.225),
        (0.456, 2.190),
        (0.306, 2.297),
        (-0.433, 2.261),
        (-0.577, 2.116),
        (-1.01, 2.059),
    ],
    0.016,
)
front.plate("ink", [(-0.555, 2.115), (-0.462, 2.235), (0.28, 2.281), (0.376, 2.131)], 0.049)
front.plate("lampGreen", [(-0.521, 2.124), (-0.435, 2.212), (0.257, 2.266), (0.341, 2.143)], 0.051)
front.plate("edge", [(-0.502,2.12),(-0.498,2.128),(0.331,2.145),(0.333,2.137)],0.053)
for i in range(4):
    front.bar("ink", -0.326 + 0.154 * i, 2.175 + 0.011 * i, 0.014, 0.109, 0.055)
for x in (-0.851, 0.804):
    front.box("jamb", x, 1.02, 0.047, 2.04, 0.013, -0.70)
front.box("leaf", -0.831, 1.02, 1.68, 2.04, -0.33, -0.39, node="door_hall")
front.ring("steel", -0.557, 1.61, [(0.203, -0.33), (0.203, -0.30), (0.169, -0.30)], 40, "door_hall")
front.disk("glass", -0.557, 1.61, 0.172, -0.32, 40, "door_hall")
side.box("leaf", PASSAGE, 1.16, 1.29, 2.32, -0.05, -0.1, node="door_passage")
for x1, x2 in [
    (-2.583, -2.115),
    (-2.050, -1.501),
    (1.553, 2.292),
    (2.351, 2.958),
    (3.069, 3.486),
    (3.543, 3.896),
]:
    for lo, hi in [(0.206, 0.856), (1.016, 1.774), (1.848, 2.53)]:
        if x1 > 0 or lo < 1.8:
            if x1 < 0:
                lo, hi = ((0.189, 0.734) if lo < 0.3 else (0.777, 2.097))
            outline = rect(x1, lo, x2, hi, 0.03)
            front.plate("bottom", inset(outline, -0.008), 0.002)
            front.slab("inset", outline, 0.009, 0.003, 0.003)
for x in (-2.339, -1.743):
    front.plate("ink", rect(x-.249, 2.185, x+.249, 2.436, .018), .014)
    front.slab("trim", rect(x - 0.243, 2.191, x + 0.243, 2.43, 0.018), 0.02, 0, 0.002)
    front.plate("lampGlass", rect(x - 0.21, 2.224, x + 0.21, 2.398, 0.009), 0.025)
for y in [1.906, 1.389]:
    front.ring("purple", 1.295, y, [(0.15, 0), (0.15, 0.03), (0.125, 0.03)], 40)
    front.disk("slot", 1.295, y, 0.126, 0.021)
    for i in range(-2, 3):
        front.bar("purple", 1.295, y + i * 0.038, 0.185, 0.017, 0.035)
for j in range(10):
    front.bar("red", -1.195, 1.118 + j * 0.069, 0.106, 0.061, 0.044)
    front.bar("purple", -1.195, 1.14 + j * 0.069, 0.103, 0.006, 0.046)
front.box("trim", -1.195, 1.434, 0.151, 0.756, 0.036)

for i in range(2):
    for j in range(2):
        front.box("amber", -1.321 + i * 0.093, 1.882 + j * 0.083, 0.07, 0.065, 0.034, 0.012)
# Diagnostic strip, service bay and reveal.
front.box("jamb", -1.187, 2.349, 0.348, 0.235, 0.027)
front.bar("slot", -1.187, 2.349, 0.309, 0.193, 0.03)
for i in range(9):
    front.bar("steel", -1.33 + 0.036 * i, 2.349, 0.013, 0.186, 0.034)
front.box("trim", -1.266, 1.922, 0.23, 0.178, 0.022)
front.bar("green", -1.262, 1.926, 0.207, 0.152, 0.026)
front.box("ink", -1.195, 1.434, 0.127, 0.73, 0.039, 0.036, 0)
front.slab("gap", [(-1.159, 0.928), (-1.013, 0.959), (-1.013, 0.568), (-1.159, 0.65)], 0.055, 0.019)
for y in (0.756, 0.881):
    front.disk("amber", -1.091, y, 0.034, 0.059)
    front.disk("lampGold", -1.091, y, 0.011, 0.062)
front.plate("gap", [(-1.276, 0.156), (-1.276, 0.63), (-1.094, 0.55), (-1.094, 0.156)], 0.019)
for i, m in enumerate(("inset", "leaf", "trim", "steel")):
    x = -1.253 + i * 0.043
    front.line(
        m,
        [(x, 0.19, 0.03), (x, 0.29, 0.03), (x - 0.015, 0.32, 0.03), (x - 0.015, 0.606 - i * 0.023, 0.03)],
        0.011,
        8,
        2,
    )
    front.bar("ink", x, 0.26 + i * 0.04, 0.038, 0.021, 0.046)
for y in (0.29, 0.36, 0.43, 0.50):
    front.disk("bottom", -1.158, y, 0.012, 0.054, 8)
front.box("amber", -1.824, 0.068, 0.066, 0.036, 0.036, 0.027)
for x in (-1.760, -2.335):
    front.plate("edge", [(x, 2.401), (x + 0.042, 2.338), (x + 0.048, 2.338), (x + 0.008, 2.401)], 0.03)
front.box("returnRail", 0.143, 1.02, 1.334, 2.04, -0.654, -0.692, node="door_hall")
front.box("trim", -0.024, 1.02, 0.026, 2.04, -0.298, -0.336, node="door_hall")
front.plate(
    "lampGlass", [(-0.55, 1.57), (-0.45, 1.72), (-0.436, 1.72), (-0.536, 1.57)], -0.31, node="door_hall"
)
front.box("deck", 0, 0.009, 1.65, 0.018, 0, -0.71, 0)
for x in (-0.807, 0.807):
    for y in range(33):
        front.box("steel", x, 0.03 + 0.061 * y, 0.039, 0.042, -0.006, -0.113, 0)
# Console on the right return.
inside = Face((0.77, 0, 0), (0, 0, 1))
inside.bar("returnRail", -0.353, 1, 0.69, 2, 0.005)
for y in (0.536, 1.533):
    for x in (-0.171, -0.49):
        inside.slab("returnPanel", rect(x - 0.149, y - 0.445, x + 0.149, y + 0.445, 0.018), 0.017, 0.006, 0.002)
inside.bar("returnPanel", -0.603, 1.01, 0.135, 1.726, 0.018)
# Rounded case, recessed glass and a dark reveal.
inside.slab("brass", rect(-0.420, 1.121, -0.161, 1.288, 0.037), 0.173, 0.148, 0.006)
inside.slab("ink", rect(-0.408, 1.114, -0.196, 1.298, 0.034), 0.18, 0.171, 0.002)
inside.slab("brass", rect(-0.412, 1.131, -0.190, 1.284, 0.031), 0.194, 0.179, 0.006)
inside.plate("ink", rect(-0.390, 1.137, -0.189, 1.277, 0.022), 0.195)
inside.plate("lampDisplay", rect(-0.384, 1.144, -0.195, 1.270, 0.02), 0.197, node="screen_console")
# Sloping five-row key tray and its padded nose.
inside.slab("slot", rect(-0.47, 0.932, -0.177, 0.995, 0.018), 0.294, 0.014)
bed = Face((0.483, 0.995, -0.324), (0, 0, 1), (0.945, 0.327, 0))
bed.slab("panel", rect(-0.155, 0, 0.155, 0.286, 0.019), 0.017, -0.063, 0.007)
bed.slab("ink", rect(-0.144, 0.009, 0.144, 0.279, 0.012), 0.023, 0.016, 0.002)
for i in range(8):
    for j in range(5):
        bed.box("green", -0.119 + 0.034 * i, 0.034 + j * 0.05, 0.022, 0.031, 0.034, 0.022, 0.001)
for u in (-0.13, 0.13):
    bed.disk("steel", u, 0.006, 0.005, 0.022, 8)
for z, m, low, depth in [(-0.254, "hose", 0.772, 0.178), (-0.367, "glass", 0.830, 0.205)]:
    inside.line(m, [(z, 0.955, depth), (z, low + 0.050, depth), (z, low+0.01, depth - 0.020),
                    (z, low, 0.063), (z, low + 0.004, 0.024)], 0.017, 12)
    inside.disk("steel", z, low + 0.016, 0.03, 0.041)
    for seat in (0.052, 0.069, 0.086):
        inside.line("ink", [(z, low, seat), (z, low, seat+0.006)], 0.020, 10, 1)
    inside.line("ink", [(z, 0.956, depth), (z, 0.915, depth)], 0.024, 12, 1)

front.line(
    "hose", [(0.431, 2.06, -0.51), (0.461, 1.905, -0.56), (0.502, 1.827, -0.588), (0.537, 1.775, -0.64)], 0.028
)
front.disk("steel", 0.537, 1.775, 0.054, -0.635)
# Panel in the far side of the return, exposed between the leaf and the console.
back = Face((0, 0, -0.648), (1, 0, 0))
for lo, hi in ((0.153, 1.024), (1.078, 2.426)):
    back.slab("insetShadow", rect(-0.03, lo, 0.803, hi, 0.032), 0.012, 0.005)
back.bar("returnRail", 0.35, 0.064, 0.88, 0.122, 0.019)
back.bar("joint", 0.35, 0.129, 0.88, 0.01, 0.021)
front.ring("steel", 0.537, 1.775, [(0.058, -0.647), (0.058, -0.627), (0.033, -0.627)], 28)
for x, y in [(1.913, 0.453), (3.384, 0.448)]:
    front.box("brass", x, y, 0.428, 0.136, 0.094, 0.007, 0.007)
    front.disk("ink", x - 0.081, y, 0.048, 0.098)
    front.disk("lampGreen", x - 0.081, y, 0.024, 0.101)
    for a in (-0.18, 0.18):
        for b in (-0.037, 0.037):
            front.disk("ink", x + a, y + b, 0.009, 0.101, 8)
    front.line(
        "gap",
        [
            (x - 0.15, y - 0.06, 0.063),
            (x - 0.15, y - 0.112, 0.067),
            (x - 0.23, y - 0.114, 0.048),
            (x - 0.23, y - 0.04, 0.01),
        ],
        0.016,
    )
    front.line(
        "ink",
        [(x, y + 0.06, 0.08), (x, y + 0.13, 0.10), (x + 0.073, y + 0.204, 0.082), (x + 0.055, y + 0.26, 0.01)],
        0.023,
    )
    for t in (0.12, 0.20):
        front.bar("amber", x + (t - 0.12) * 0.75, y + t, 0.026, 0.024, 0.123)
front.box("slot", 1.935, 0.357, 0.49, 0.26, 0.072)
for i in range(6):
    front.bar("lampGreen", 1.77 + i * 0.069, 0.281, 0.038, 0.028, 0.079)
    front.bar("steel", 1.77 + i * 0.069, 0.378, 0.039, 0.068, 0.077)


# Corrugations track the hose tangent.
def flex(mat, path, r):
    # Use the centre of each tube cross section. A straight chord through a
    # long bend would put some of the collars in the air outside the hose.
    mesh = kit.tube(path, r, 12, 6)
    vs = list(mesh.verts)
    pts = [sum((v.co for v in vs[i : i + 12]), Vector()) / 12 for i in range(0, len(vs), 12)]
    front.put(mat, mesh, smooth=55)
    step = 0.019
    for p, q in zip(pts, pts[1:]):
        delta = q - p
        axis = delta.normalized()
        while step < delta.length:
            mid = p + axis * step
            bm = kit.lathe([(r * 1.025, -0.005), (r * 1.025, 0.005)], 12)
            bmesh.ops.transform(
                bm, matrix=Vector((0, 1, 0)).rotation_difference(axis).to_matrix(), verts=bm.verts
            )
            front.put("ink", kit.move(bm, *mid))
            step += 0.048
        step -= delta.length


flex(
    "violet",
    [
        (2.23, 2.56, 0.09),
        (2.116, 1.97, 0.09),
        (2.115, 1.38, 0.09),
        (2.087, 0.75, 0.09),
        (2.054, 0.447, 0.108),
        (2.046, 0.396, 0.12),
        (2.017, 0.449, 0.015),
    ],
    0.058,
)
flex(
    "hose",
    [
        (1.581, 2.56, 0.155),
        (1.783, 1.96, 0.155),
        (2.005, 1.35, 0.155),
        (1.885, 0.965, 0.165),
        (1.851, 0.61, 0.156),
        (1.823, 0.453, 0.139),
        (1.752, 0.514, 0.135),
        (1.724, 0.684, 0.098),
        (1.697, 0.719, 0.015),
    ],
    0.072,
)
front.line(
    "tie",
    [(1.947, 1.368, 0.221), (2.012, 1.356, 0.238), (2.098, 1.349, 0.19), (2.126, 1.36, 0.14)],
    0.011,
    8,
    3,
)
front.line("ink", [(1.988, 1.35, 0.224), (1.77, 1.19, 0.13), (1.68, 1.094, 0.048), (1.649,1.036,0.02)], 0.006, 6, 3)
front.plate("bottom", [(2.443, 1.15), (2.471, 1.36), (2.547, 1.487), (2.513, 1.313), (2.48, 1.219)], 0.021)
front.line("gap", [(2.51, 1.42, 0.023), (2.5, 1.52, 0.024), (2.54, 1.565, 0.021)], 0.005, 6, 1)
front.bar("slot", 2.443, 1.755, 0.125, 0.065, 0.014)
for i in (-1, 0, 1):
    front.bar("inset", 2.443 + i * 0.037, 1.755, 0.024, 0.058, 0.016)
front.box("violet", 3.309, 1.862, 0.43, 0.46, 0.038)
front.bar("gap", 3.309, 1.862, 0.25, 0.43, 0.041, node="screen_status")
for i in range(5):
    front.bar("lampGreen", 3.197 + i * 0.049, 1.845, 0.014, 0.08 + 0.04 * (i % 3), 0.044, node="screen_status")
    front.disk("amber", 3.129, 1.714 + 0.08 * i, 0.011, 0.042, 8)


for x in (0.57, 1.64, 2.50):
    side.slab("inset", rect(x - 0.48, 0.22, min(x + 0.48, 2.87), 0.86, 0.03), 0.012, 0.005, 0.003)
side.slab("trim", rect(0.062, 0.946, 1.55, 2.53, 0.085), 0.034, 0.005, 0.008)
side.slab("ink", rect(0.12, 1.008, 1.48, 2.475, 0.046), 0.039, 0.033, 0.002)
for j in range(4):
    y = 1.016 + j * 0.262
    side.plate("stripe", [(0.08, y), (0.08, y + 0.126), (1.46, y + 0.824), (1.46, y + 0.698)], 0.04)
for a in (2.89, 4.21):
    side.box("trim", a, 1.16, 0.06, 2.32, 0.041, -0.09)
side.box("trim", PASSAGE, 2.36, 1.38, 0.086, 0.05, -0.09)
side.box("steel", PASSAGE - 0.50, 1.14, 0.066, 0.26, 0.019, -0.05, node="door_passage")

# 17. Inside of the lock. Across points aft to forward, along -z.
cy = 1.29
lock.plate("wall", rect(LOCK - LENGTH, 0, LOCK, HIGH), 0, [circle(0, cy, 1.08, 96)])
# A painted shadow following the left outside edge, clipped by the ring.
crescent = []
for i in range(61):
    t = 2.12 + i * 1.89 / 60
    fade = sin(i * math.pi / 60)**0.5
    crescent.append((1.295*cos(t) - 0.091*fade, cy + 1.295*sin(t) - 0.019*fade))
for i in reversed(range(61)):
    t = 2.12 + i * 1.89 / 60
    crescent.append((1.29*cos(t), cy + 1.29*sin(t)))
lock.plate("shadow", crescent, 0.006)
lock.ring("lock", 0, cy, [(1.295, -0.02), (1.295, 0.021), (1.28, 0.047), (1.10, 0.053), (1.08, -0.035)], 96)
lock.ring("tunnel", 0, cy, [(1.08, -0.035), (1.08, -0.29)], 96)
lock.ring("tunnel", 0, cy, [(1.08, -0.436), (1.08, -1.65)], 96)
lock.ring("lock", 0, cy, [(1.08, -1.65), (1.09, -1.66), (1.16, -1.66), (1.16, -1.60)], 88)
leaf = "door_airlock"
# Recess the part-open disc in the slide pocket.
dx, dz = -0.524, -0.32
lock.ring("gasket", dx, cy, [(1.12, dz - 0.10), (1.12, dz), (0.94, dz)], 96, leaf)
lock.ring(
    "lock",
    dx,
    cy,
    [(1.088, dz - 0.04), (1.088, dz + 0.01), (1.076, dz + 0.022), (0.989, dz + 0.022), (0.98, dz + 0.01)],
    96,
    leaf,
)
lock.ring("gasket", dx, cy, [(0.98, dz + 0.01), (0.939, dz - 0.016), (0.933, dz - 0.033)], 96, leaf)
lock.disk("lock", dx, cy, 0.941, dz - 0.032, 96, leaf)
py = cy + 0.447
lock.ring(
    "ring",
    dx + 0.164,
    py,
    [(0.375, dz - 0.035), (0.374, dz + 0.007), (0.37, dz + 0.017), (0.238, dz + 0.017), (0.205, dz - 0.012)],
    64,
    leaf,
)
lock.disk("glass", dx + 0.164, py, 0.207, dz - 0.014, 56, leaf)
for i in range(12):
    u, v = dx + 0.164 + 0.305 * cos((i - 0.19) * tau / 12), py + 0.301 * sin((i - 0.19) * tau / 12)
    lock.disk("ink", u, v, 0.019, dz + 0.019, 12, leaf)
    lock.disk("ring", u, v, 0.013, dz + 0.022, 10, leaf)
    lock.ring("ink", u, v, [(0.019, dz + 0.023), (0.013, dz + 0.023)], 12, leaf)
for y in (0.916, 1.437):
    lock.ring("ring", dx + 0.813, y, [(0.046, dz - 0.035), (0.046, dz - 0.011), (0, dz - 0.011)], 20, leaf)
lock.line(
    "ring",
    [
        (dx + 0.811, 1.438, dz - 0.02),
        (dx + 0.936, 1.374, dz + 0.108),
        (dx + 0.936, 0.983, dz + 0.108),
        (dx + 0.813, 0.913, dz - 0.02),
    ],
    0.024,
    22,
    10,
    leaf,
)

lock.ring("joint", 0, cy, [(1.08, -0.68), (1.056, -0.675), (1.056, -0.663), (1.08, -0.66)], 80)

# A narrow pale highlight across the cylindrical throat, with riveted side ribs.
lock.ring("steel", 0, cy, [(1.079, -1.65), (1.079, -1.608)], 104)
for a in (0.354, -0.186, -0.745, -1.177):
    thickness = 0.03
    lock.line("joint", [(1.056 * cos(a), cy + 1.056 * sin(a), d) for d in (-1.609, -0.438)], thickness, 12, 1)
# Four screws through the face, a raised ruby lens, punched speaker and 3 by 6 pad.
kx, ky = 1.531, 1.365
lock.box("joint", kx, ky, 0.259, 0.874, 0.016, 0.002, 0)
lock.box("panel", kx, ky, 0.253, 0.862, 0.036, 0.014)
lock.disk("pipe", kx - 0.029, ky + 0.321, 0.078, 0.042)
lock.ring("vent", kx - 0.029, ky + 0.321, [(0.073, 0.036), (0.073, 0.054), (0.049, 0.054)], 28)
lock.ring("lampRuby", kx - 0.029, ky + 0.321, [(0.047, 0.038), (0.047, 0.069), (0.044, 0.074), (0, 0.074)], 32)
for i in range(2):
    lock.bar("joint", kx, ky + 0.171 - i * 0.17, 0.26, 0.006, 0.04)
    for j in range(2):
        lock.disk("ink", kx - 0.085 + i * 0.17, ky + 0.217 + j * 0.17, 0.012, 0.04, 12)
        lock.disk("steel", kx - 0.085 + i * 0.17, ky + 0.217 + j * 0.17, 0.007, 0.042, 10)
for i in range(9):
    for j in range(6):
        lock.bar("ink", kx - 0.070 + 0.017 * i, ky + 0.029 + j * 0.019, 0.014, 0.016, 0.043)
lock.box("ink", kx - 0.008, ky - 0.214, 0.174, 0.326, 0.051, 0.036)
for i in range(3):
    for j in range(6):
        lock.box("keys", kx - 0.063 + 0.052 * i, ky - 0.343 + j * 0.052, 0.05, 0.048, 0.062, 0.051, 0.001)
for x in (-0.082, 0.082):
    lock.disk("ink", kx + x, ky - 0.394, 0.008, 0.04, 10)
# Cut the paired seams off at the bore. Their edges must not cross the opening.
for u in (-1.957, -1.929, 0.905, 0.973):
    span = math.sqrt(max(0, 1.08**2 - u**2))
    for lo, hi in ((0, cy - span), (cy + span, HIGH)):
        lock.bar("joint", u, (hi + lo) / 2, 0.007, hi - lo)
        lock.bar("steel", u + 0.009, (hi + lo) / 2, 0.005, hi - lo, 0.004)

for u in (-1.726, 1.772):
    for y in (0.065, 0.821, 1.524) if u < 0 else (0.956, 1.673):
        lock.disk("ink", u, y, 0.022, 0.008, 16)
        lock.disk("wall", u, y, 0.017, 0.01, 16)


# 53. Aft switch and duct wall.
def cove(w, a, b):
    low, high = 0.439, 2.075
    # The raised dado wraps the equipment bays and the service stripe.
    w.plate("wall", rect(a, low, b, high), 0)
    w.plate(
        "band",
        [
            (a, 0.902),
            (b, 0.902),
            (b, 1.475),
            (3.35, 1.475),
            (3.15, 1.469),
            (3.016, 1.037),
            (1.385, 1.043),
            (0.325, 1.043),
            (-3.172, 1.043),
            (-3.335, 1.555),
            (a, 1.555),
        ],
        0.004,
    )
    w.plate("band", [(0.325, 1.042), (1.411, 1.042), (1.231, 1.528), (0.523, 1.528)], 0.0044)
    w.plate("slope", [(3.010,1.030),(3.145,1.48),(3.329,1.486),
                      (3.329,1.477),(3.154,1.47),(3.02,1.030)], 0.006)
    for y in (1.915, low + 0.004, high - 0.004):
        stop = b
        w.bar("joint", (a + stop) / 2, y, stop - a, 0.009, 0.006)
        w.bar("slope", (a + stop) / 2, y + 0.008, stop - a, 0.005, 0.0065)

    def joints(face, ym, h):
        for x in (-1.617, -1.194, 3.331) if ym > 0 else (1.134, -1.617, -1.194):
            face.bar("joint", x, ym, 0.009, h, 0.006)
            face.bar("slope", x + 0.01, ym, 0.008, h, 0.007)
        face.bar("ink", 0.902, ym, 0.083, h, 0.009)
        face.bar("blue", 0.902, ym, 0.058, h, 0.011)
        face.bar("joint", 0.916, ym, 0.012, h, 0.012)

    joints(w, (low + high) / 2, high - low)
    w.bar("ink", -1.000, 1.404, 0.168, 0.409, 0.01)
    w.box("panel", -1.000, 1.406, 0.162, 0.402, 0.04, 0.002)
    w.bar("ink", -1.000, 1.406, 0.096, 0.329, 0.043)
    for i in range(3):
        w.box("lampCyan", -1.000, 1.281 + i * 0.111, 0.077, 0.092, 0.052, 0.044, 0.002)
        w.bar("lampGlass", -1.032, 1.279 + i * 0.111, 0.008, 0.085, 0.055)
    for m, y, h in [("slope", low, -low), ("crown", high, HIGH - high)]:
        # In the bottom ramp's local frame negative v runs down towards the eye.
        d = math.hypot(h, 0.36 if h > 0 else 0.24)
        lo, hi = sorted([0, math.copysign(d, h)])
        ramp = Face((0, y, LENGTH), (-1, 0, 0), (0, abs(h), -0.36 if h > 0 else 0.24))
        ramp.plate(m, rect(a, lo, b - 0.54, hi), 0)
        joints(ramp, (lo + hi) / 2, d)
        if h < 0:
            ramp.slab("vent", rect(1.174, lo, 1.792, lo + 0.356), 0.022, -0.005, 0.006)
            ramp.bar("joint", 1.483, lo + 0.151, 0.47, 0.30, 0.023)
            for i in range(5):
                ramp.bar("pipeLight", 1.484, lo + 0.03 + i * 0.055, 0.456, 0.044, 0.027)
                ramp.bar("panel", 1.484, lo + 0.047 + i * 0.055, 0.452, 0.005, 0.029)
                ramp.bar("vent", 1.484, lo + 0.012 + i * 0.055, 0.459, 0.007, 0.03)
            for x in (1.254, 1.721):
                ramp.bar("panel", x, lo+0.162, 0.006, 0.287, 0.031)
            for x in (1.307, 1.682):
                ramp.disk("joint", x, -0.074, 0.013, 0.009, 12)
                ramp.disk("slope", x, -0.074, 0.008, 0.013, 10)
        else:
            ramp.ring("pipe", -1.322, 0.36, [(0.083, -0.01), (0.083, 0.014), (0.075, 0.019), (0, 0.019)], 40)
            ramp.ring("ink", -1.322, 0.36, [(0.084, 0.016), (0.078, 0.016)], 40)
    # High pipe with a flanged entry, three unions, a reducer and two ceiling clamps.
    y, d = 2.390, 0.392
    # The spigot passes through the flange. The elbow sits behind the half-round end.
    w.line("pipe", [(-1.362, y, 0.135), (-1.362, y, d - 0.015)], 0.029, 20, 1)
    w.line(
        "pipe",
        [
            (-1.243, y, d),
            (-1.143, y, d),
            (2.73, y, d),
            (2.875, y, d),
            (2.948, 2.409, d),
            (3.013, 2.424, d),
            (3.14, 2.437, d),
            (3.209, 2.452, d),
            (3.29, 2.46, d),
        ],
        0.057,
        24,
        2,
    )
    for x, r, length in [
        (-1.138, 0.061, 0.021),
        (-0.973, 0.061, 0.02),
        (0.185, 0.059, 0.021),
        (1.126, 0.064, 0.218),
        (2.846, 0.060, 0.025),
    ]:
        w.line("pipe", [(x - length / 2, y, d), (x + length / 2, y, d)], r, 24, 1)
        for end in (x - length / 2, x + length / 2):
            w.line("ink", [(end - 0.0035, y, d), (end + 0.0035, y, d)], r + 0.001, 20, 1)
    for x in (-0.074, 0.093):
        w.line("pipe", [(x, y, d), (x, HIGH, d)], 0.031, 20, 1)
        w.line("ink", [(x, y+0.03, d), (x, y+0.042, d)], 0.038, 16, 1)
        w.bar("joint", x-0.013, 2.498, 0.006, 0.086, d+0.034)
        w.line("joint", [(x, 2.546, d), (x, 2.559, d)], 0.045, 16, 1)
    # Upper lips and lower contact shadows on the clamps.
    w.bar("joint", 0.82, y - 0.046, 3.9, 0.009, d + 0.035)
    w.bar("pipeLight", 0.335, y + 0.032, 3.238, 0.009, d + 0.046)
    for x0, x1, r in [(-1.148,-1.128,0.062),(-0.983,-0.963,0.062),(1.017,1.235,0.065)]:
        w.bar("pipeLight", (x0+x1)/2, y+0.037, x1-x0, 0.008, d+r)
    w.disk("pipe", -1.355, y, 0.057, d+0.058, 32)
    w.slab("pipe", rect(-1.36, y-0.054, -1.245, y+0.054), d+0.057, d-0.002, 0.001)
    w.bar("pipeLight", -1.291, y + 0.041, 0.098, 0.008, d + 0.059)
    w.line("ink", [(-1.36+0.056 * cos(tau*j/40), y+0.056 * sin(tau*j/40), d+0.061)
                   for j in range(10,31)], 0.004, 6, 1)
    w.disk("ink", -1.319, y, 0.011, d+0.061, 12)
    w.disk("pipeLight", -1.319, y, 0.004, d+0.063, 8)
    for x in (2.957, 3.026):
        h = 2.412 + (x - 2.957) * 0.195
        w.line("ink", [(x - 0.006, h, d), (x + 0.006, h + 0.002, d)], 0.063, 20, 1)
    # Deck plates stop at the foot of the cove.
    for x0, x1 in [(2.94, 3.007), (0.94, 1.315), (-0.892, -0.646), (-1.135, -0.812)]:
        end = 2.59
        for mat, offset, height in [("joint", 0, 0.0034), ("pipeLight", 0.009, 0.0036)]:
            floor.plate(
                mat,
                [
                    (4.56, x0 + offset),
                    (4.56, x0 + 0.008 + offset),
                    (end, x1 + 0.008 + offset),
                    (end, x1 + offset),
                ],
                height,
            )

    for x0, x1 in [(-1.775, -0.489), (-0.324, 0.662), (0.872, 1.225), (2.214, 0.072)]:
        delta = (x1 - x0) / 2.0
        sky.plate(
            "ceilJoint",
            [(x0, 4.44), (x0 + 0.008, 4.44), (x0 + 0.008 + 4.44 * delta, 0), (x0 + 4.44 * delta, 0)],
            0.009,
        )


cove(aft, -RIGHT, -LEFT)
sky.plate("ceiling", rect(LEFT, 0, RIGHT, LENGTH), 0)

# Drawing weight on the airlock. The tunnel has a gap for the moving leaf.
for radius, d in [(1.293, 0.022), (1.101, 0.054)]:
    lock.ring("ink", 0, cy, [(radius + 0.004, d), (radius - 0.005, d)], 96)
lock.put(
    "gasket",
    kit.move(
        kit.turn(
            kit.lathe(
                [(1.08, -0.436), (1.71, -0.436), (1.71, -0.29), (1.08, -0.29)], 48, start=math.pi, sweep=math.pi
            ),
            "x",
            90,
        ),
        0,
        cy,
        0,
    ),
)
lock.put(
    "tunnel",
    kit.move(
        kit.turn(kit.lathe([(1.08, -0.436), (1.08, -0.29)], 48, start=0, sweep=math.pi), "x", 90), 0, cy, 0
    ),
)
lock.ring("gasket", dx, cy, [(1.088, dz + 0.014), (1.079, dz + 0.025)], 96, leaf)
lock.ring("ink", dx + 0.164, py, [(0.226, dz - 0.006), (0.213, dz - 0.009)], 56, leaf)
lock.plate(
    "glassShine",
    [(dx + 0.072, py - 0.106), (dx + 0.171, py + 0.16), (dx + 0.203, py + 0.148), (dx + 0.100, py - 0.115)],
    dz - 0.010,
    node=leaf,
)
lock.plate("glassShine", [(dx+0.153,py-0.075),(dx+0.246,py+0.141),
                          (dx+0.264,py+0.135),(dx+0.169,py-0.078)], dz-0.009, node=leaf)
ramp = Face((LEFT, 0.613, 0), (0, 0, 1), (0.035, -0.613, 0))
ramp.plate("slope", [(0, 0), (0.623, 0), (1.085, math.hypot(0.035, 0.613)), (0, math.hypot(0.035, 0.613))], 0.002)
ramp.plate("joint", [(0.342, 0), (0.407, 0), (0.746, math.hypot(0.035, 0.613)), (0.702, math.hypot(0.035, 0.613))], 0.004)
ramp.plate("blue", [(0.35, 0), (0.399, 0), (0.738, math.hypot(0.035, 0.613)), (0.710, math.hypot(0.035, 0.613))], 0.006)
toe = bmesh.new()
toe.faces.new([toe.verts.new(p) for p in [(LEFT, 0, 0.623), (LEFT + 0.035, 0, 1.085), (LEFT, 0.613, 0.623)]])
toe.normal_update()
model.add("hatch", "slope", toe)
# Narrow pale returns, shadows and fastener lines.
for y in (0.07, 0.517, 1.01):
    front.bar("bottom", (RIGHT + 1.035) / 2, y, RIGHT - 1.035, 0.011, 0.007)
for x in (-1.004, 0.997):
    front.bar("edge", x, 1.044, 0.009, 2.045, 0.027)
front.slab(
    "trim",
    rect(-1.302, 0.14, -1.103, 0.635, 0.017),
    0.022,
    0.012,
    0.003,
    [rect(-1.275, 0.15, -1.084, 0.62, 0.014)],
)
front.bar("lampGlass", -1.246, 0.35, 0.017, 0.26, 0.05)
for a in (0.8, 1.32, 1.95, 2.40, 3.09, 3.85, 4.63, 5.31, 5.95):
    front.disk("ink", -0.557 + 0.188 * cos(a), 1.61 + 0.188 * sin(a), 0.008, -0.298, 8, "door_hall")
for x in (2.296, 3.542):
    front.bar("edge", x, 1.09, 0.012, 1.87, 0.011)
front.bar("frame", 2.54, 0.997, 2.93, 0.012, 0.011)
front.bar("frame", 2.54, 1.785, 2.93, 0.012, 0.011)
for x in (1.913, 3.384):
    front.bar("ink", x + 0.086, 0.428, 0.011, 0.059, 0.098)
    front.disk("ink", x + 0.14, 0.451, 0.012, 0.126, 8)
for y in (-0.18, -0.44):
    floor.ring("seam", wz, wx, [(0.55, y), (0.549, y - 0.010)], 72)

# Continuous plinth at the foot of the cove.
floor.plate("lockDeck", rect(4.48, LEFT, LENGTH, RIGHT), 0.0021)
# Fold the cove back to a near-vertical arris at the lock. The expansion
# joint fans out on the floor and crown as it turns that corner (17, 53).
for y, rise in ((0.439, -0.439), (2.075, HIGH - 2.075)):
    paint = "slope" if rise < 0 else "crown"

    def edge_point(u, t):
        return (-u, y + rise * t, LENGTH - t * (0.36 if rise > 0 else 0.24))

    border = Face((0, y, LENGTH), (-1, 0, 0), (0, abs(rise), -math.copysign(0.36 if rise > 0 else 0.24, rise)))
    end = math.copysign(math.hypot(0.36 if rise > 0 else 0.24, rise), rise)
    border.plate(paint, rect(2.84, min(0, end), -LEFT, max(0, end)), 0)
    # The toe and the roof taper into the shared corner.
    def joint_strip(mat, start, end, width, d):
        points = [edge_point(start, 0), edge_point(start + width, 0),
                  edge_point(end + width, 1), edge_point(end, 1)]
        if rise < 0:
            points.reverse()
        bm = bmesh.new()
        bm.faces.new([bm.verts.new((x, h, z - d)) for x, h, z in points])
        bm.normal_update()
        model.add("hatch", mat, bm)

    if rise < 0:
        # Keep the toe clear of the deck. The fold opens up slightly
        # towards its lower end to follow the flare of the cove.
        def fold(depth):
            return [(-3.375 + 0.908 * depth, y, LENGTH - depth),
                    (-2.777 + 0.917 * depth, 0.112, LENGTH - 0.209 - depth)]

        # Cover runs continuously to the break in the adjacent panel.
        def crease(mat, a, b):
            bm = bmesh.new()
            bm.faces.new([bm.verts.new(v) for v in (a[0], a[1], b[1], b[0])])
            bm.normal_update()
            model.add("hatch", mat, bm)

        inner = fold(0.003)
        blue_start = fold(0.019)
        blue_end = fold(0.171)
        lip = fold(0.189)
        outer = [(-3.01, y, LENGTH - 0.008), (-2.365, 0.112, LENGTH - 0.224)]
        crease("ink", inner, blue_start)
        crease("blue", blue_start, blue_end)
        crease("ink", blue_end, lip)
        crease("slope", lip, outer)
        crease("slope", outer, inner)
        # Close the triangular end with its normal pointing down.
        cap = bmesh.new()
        face = cap.faces.new([cap.verts.new(pt[1]) for pt in (inner, lip, outer)])
        cap.normal_update()
        if face.normal.y > 0:
            face.normal_flip()
        model.add("hatch", "slope", cap)
    else:
        joint_strip("ink", 3.321, 3.154, 0.055, 0.008)
        joint_strip("blue", 3.329, 3.162, 0.04, 0.011)
        joint_strip("slope", 3.307, 3.135, 0.011, 0.006)
for paint, x, width, d in [
    ("ink", 3.358, 0.039, 0.01),
    ("blue", 3.357, 0.028, 0.013),
    ("slope", 3.296, 0.009, 0.007),
]:
    aft.bar(paint, x, 1.267, width, 1.634, d)

# The recessed returns of the two adjoining bulkheads.
lock.plate("band", [(2.067, 0.48), (LOCK, 0.48), (LOCK, 1.94), (2.31, 1.94)], 0.002)

for a in (0.19, 0.48, 0.92, 1.25, 4.38, 5.13, 5.73):
    lock.line("joint", [(1.08 * cos(a), cy + 1.08 * sin(a), d) for d in (-0.02, -0.29)], 0.007, 8, 1)

for z in (-0.115, -0.242, -1.53):
    lock.ring("gasket", 0, cy, [(1.08, z - 0.007), (1.068, z), (1.068, z + 0.007), (1.08, z + 0.014)], 64)
# Panel shading at the floor behind the lock.
floor.plate(
    "lockDeck",
    [
        (0.32, LEFT),
        (4.56, LEFT),
        (4.56, RIGHT),
        (2.46, RIGHT),
        (2.46, 1.94),
        (2.958, 0.88),
        (2.412, -0.56),
        (2.13, -1.415),
    ],
    0.0022,
)

# Turn the last course along the foot of the cove. Keep it below the end
# of the longitudinal plates so the joins cannot cross in the corner.
for mat, offset, height in [("joint", 0, 0.0037), ("pipeLight", 0.012, 0.0038)]:
    floor.plate(mat, [(4.371+offset, -1.405), (4.382+offset, -1.405),
                      (4.418+offset, -2.615), (4.407+offset, -2.615)], height)

# Window latch and gaskets, hazard stripes, lamp housing.
front.ring("ink", -0.557, 1.61, [(0.185, -0.295), (0.175, -0.295)], 48, "door_hall")
front.bar("frame", -1.291, 1.368, 0.013, 0.69, 0.014)
front.slab(
    "steel",
    rect(-1.299, 0.143, -1.081, 0.622, 0.021),
    0.016,
    0.005,
    0.002,
    [rect(-1.281, 0.17, -1.098, 0.598, 0.011)],
)
front.bar("gap", -1.195, 1.011, 0.146, 0.009, 0.018)
# Boxed end of the last window bay.
front.box("rim", -2.66, 1.4, 0.10, 2.2, 0.015)
for y in (0.22, 0.92, 1.01, 1.81):
    front.bar("frame", -2.66, y, 0.10, 0.035, 0.019)
for x in (1.295,):
    for y in (1.906, 1.389):
        front.ring("ink", x, y, [(0.154, 0.011), (0.154, 0.019), (0.148, 0.021)], 40)
front.line(
    "steel", [(1.91, 0.42, 0.021), (1.91, 0.53, 0.061), (1.83, 0.61, 0.087), (1.74, 0.63, 0.012)], 0.013, 8
)

for x, y in [(1.74, 0.27), (3.19, 0.273)]:
    front.disk("steel", x, y, 0.025, 0.067, 12)
    front.disk("ink", x, y, 0.012, 0.07, 10)
for i in range(3):
    inside.bar("brass", -0.372 + 0.032 * i, 0.968, 0.021, 0.008, 0.299)
for a in (0, 1):
    for b in (0, 1):
        inside.disk("steel", -0.44 + 0.22 * a, 0.951 + 0.034 * b, 0.009, 0.297, 10)
front.plate("trim", [(-1.182, 0.95), (-1.009, 0.981), (-1.009, 0.542), (-1.182, 0.637)], 0.023)


side.bar("bottom", 2.80, 1.25, 0.076, 2.26, 0.006)

# Edge of the lock glass.
lock.ring("ink", dx + 0.164, py, [(0.375, dz + 0.018), (0.366, dz + 0.018)], 64, leaf)
lock.ring("ink", dx + 0.164, py, [(0.243, dz + 0.018), (0.235, dz - 0.001)], 48, leaf)
for x in (-1.255, -1.143):
    front.bar("bottom", x, 0.382, 0.015, 0.299, 0.054)
for x in (-1.275, -1.097):
    for y in (0.22, 0.53):
        front.disk("ink", x, y, 0.009, 0.031, 10)
front.slab(
    "trim",
    rect(-1.377, 1.841, -1.129, 2.016, 0.024),
    0.037,
    0.011,
    0.004,
    [rect(-1.362, 1.848, -1.143, 2.010, 0.01)],
)
front.bar("gap", -1.266, 1.92, 0.210, 0.149, 0.039)
front.bar("green", -1.266, 1.92, 0.217, 0.155, 0.038)
for a in range(2):
    for b in range(2):
        front.bar("amber", -1.314 + a * 0.096, 1.882 + b * 0.081, 0.072, 0.060, 0.047)
front.line(
    "gap", [(3.384, 0.484, 0.09), (3.388, 0.582, 0.12), (3.39, 0.615, 0.11), (3.34, 0.708, 0.01)], 0.015, 8, 4
)
front.bar("frame", 3.61, 1.76, 0.04, 0.27, 0.015)
front.disk("amber", 3.37, 0.052, 0.025, 0.03, 10)
for y in (1.91, 1.39):
    front.line(
        "purple", [(1.20, y - 0.085, 0.034), (1.31, y - 0.091, 0.034), (1.39, y - 0.055, 0.034)], 0.005, 6, 3
    )
for x in (0.83, -0.83):
    front.box("steel", x, 2.015, 0.049, 0.048, -0.005, -0.731, 0)
front.box("steel", 0, 2.063, 1.61, 0.046, -0.004, -0.725, 0)
front.bar("trim", 0.005, 1.02, 0.007, 2.04, -0.294, node="door_hall")
for x in (1.31, 1.68):
    floor.disk("joint", 0.07, x, 0.014, 0.003, 8)


for i in range(7):
    floor.bar("seam", 2.373, -2.17 + i * 0.7, 0.045, 0.005, 0.003)

# The service fault symbol at the aft dado.
aft.disk("joint", 0.474, 1.432, 0.099, 0.013, 22)
aft.disk("ink", 0.474, 1.432, 0.084, 0.015, 22)
aft.plate(
    "tie",
    [
        (0.490, 1.486),
        (0.465, 1.435),
        (0.485, 1.438),
        (0.457, 1.385),
        (0.464, 1.422),
        (0.448, 1.416),
        (0.466, 1.486),
    ],
    0.016,
)

# Grille rims, drawn reveal lines and paired diagonal glints.
for x in [-1.743, -2.339]:
    front.slab(
        "joint",
        rect(x - 0.235, 2.222, x + 0.235, 2.426, 0.01),
        0.028,
        0.023,
        0.001,
        [rect(x - 0.213, 2.236, x + 0.213, 2.412, 0.006)],
    )
    for delta in (0, 0.029):
        front.plate(
            "rim",
            [
                (x - 0.09 + delta, 2.342),
                (x - 0.04 + delta, 2.281),
                (x - 0.035 + delta, 2.281),
                (x - 0.085 + delta, 2.342),
            ],
            0.031,
        )
for y in [1.906, 1.389]:
    for radius, paint, d in [(0.152, "ink", 0.032), (0.127, "steel", 0.034)]:
        front.ring(paint, 1.295, y, [(radius, d), (radius - 0.008, d)], 56)
    for i in range(-2, 3):
        w = 2 * math.sqrt(0.112**2 - (0.038 * i) ** 2)
        front.box("purple", 1.295, y + 0.038 * i, w, 0.023, 0.042, 0.028, 0.003)
        front.bar("panel", 1.295, y + 0.038 * i + 0.007, w - 0.008, 0.005, 0.043)
for u in (1.257, 1.28):
    front.bar("joint", u, 0.06, 0.009, 0.065, 0.031)
for u in (1.141, 1.341):
    for j in range(2):
        front.disk("ink", u, 0.028 + 0.07 * j, 0.006, 0.033, 10)
front.line(
    "slot",
    [
        (3.313, 0.495, 0.073),
        (3.298, 0.582, 0.083),
        (3.305, 0.656, 0.096),
        (3.345, 0.692, 0.08),
        (3.32, 0.723, 0.018),
    ],
    0.023,
    14,
)
for x, y in [(1.913, 0.453), (3.384, 0.448)]:
    front.ring("steel", x - 0.081, y, [(0.044, 0.098), (0.044, 0.105), (0.025, 0.105)], 36)
    front.box("steel", x - 0.235, y, 0.04, 0.115, 0.08, 0.029)
    for yy in (y - 0.033, y + 0.035):
        front.disk("ink", x - 0.235, yy, 0.01, 0.082, 12)
    for xx in (x - 0.135, x + 0.135):
        front.bar("ink", xx, y, 0.005, 0.115, 0.1)
floor.ring("deep", wz + 0.044, wx - 0.581, [(0.051, 0.103), (0.051, 0.119), (0.033, 0.124)], 32)

# Return fasteners, throat seals, panel keys and the four edges of the switch.
for u in (-1.726, 1.772):
    for v in (0.065, 0.821, 1.524) if u < 0 else (0.956, 1.673):
        lock.ring("slope", u, v, [(0.014, 0.011), (0.010, 0.011)], 16)
lock.ring("steel", 0, cy, [(1.294, 0.021), (1.281, 0.047)], 144)
lock.ring("joint", 0, cy, [(1.075, -0.434), (1.076, -0.301)], 112)
for j in range(3):
    for i in range(6):
        lock.bar("panel", kx - 0.063 + j * 0.052, ky - 0.33 + i * 0.052, 0.041, 0.002, 0.063)
for j in (-1, 1):
    lock.bar("steel", kx + j * 0.122, ky, 0.004, 0.837, 0.037)

# 53. Recess for the clear cover plate and vent channels.
aft.bar("joint", -1.010, 1.400, 0.176, 0.414, 0.006)
for x in (-1.071, -0.943):
    aft.bar("steel", x, 1.416, 0.004, 0.39, 0.044)
for i in range(3):
    aft.bar("lampGlass", -1.000, 1.295 + i * 0.107 + 0.038, 0.072, 0.004, 0.056)
# 18. Punched beads on the stepped indicator and door track.
for x, y in ((-1.285, 2.009), (-1.285, 1.821), (-1.215, 1.779), (-1.215, 1.089)):
    front.disk("joint", x, y, 0.006, 0.049, 8)
for y in (0.756, 0.881):
    front.ring("ink", -1.091, y, [(0.041, 0.058), (0.035, 0.058)], 24)
for i in range(4):
    x = -1.254 + 0.043 * i
    front.disk("steel", x, 0.213, 0.015, 0.046, 10)
    front.disk("ink", x, 0.213, 0.008, 0.048, 10)
for y in (0.107, 0.19):
    front.bar("slope", 0.06, y, 0.61, 0.009, -0.615)
front.plate("edge", [(2.437, 1.136), (2.462, 1.359), (2.541, 1.46), (2.49, 1.287)], 0.0215)
front.plate("ink", [(2.455, 1.134), (2.478, 1.353), (2.547, 1.482), (2.511, 1.296)], 0.022)
front.line("steel", [(2.472, 1.185, 0.023), (2.484, 1.324, 0.024), (2.514, 1.375, 0.026)], 0.005, 6, 2)
for x in (1.913, 3.384):
    front.disk("joint", x - 0.146, 0.715, 0.045, 0.021, 18)
    front.disk("ink", x - 0.146, 0.715, 0.032, 0.023, 18)
    front.bar("amber", x - 0.149, 0.714, 0.041, 0.008, 0.026)


# 17. Ribbed extrusions and their dark cell boundaries along the bore.
def rib(a, b, material, rad, near=-0.038, far=-1.625):
    pts = [(a, far), (b, far), (b, near), (a, near)]
    bm = bmesh.new()
    bm.faces.new([bm.verts.new((rad * cos(t), cy + rad * sin(t), depth)) for t, depth in reversed(pts)])
    bm.normal_update()
    lock.put(material, bm)


for a, b in ((0.32, 0.389), (-0.221, -0.151), (-0.786, -0.71), (-1.23, -1.125)):
    steps = 8
    for i in range(steps):
        rib(a + (b - a) * i / steps, a + (b - a) * (i + 1) / steps, "gasket", 1.044)
fin_angles = [0.425 + i * 0.05 for i in range(21)]
for a in fin_angles:
    rib(a - 0.005, a + 0.005, "ink", 1.043, -0.04, -0.289)
for u in (-1.726, 1.772):
    for y in (0.065, 0.821, 1.524) if u < 0 else (0.956, 1.673):
        lock.disk("wall", u, y, 0.012, 0.012, 14)
# 53. Short doublers and folded channel around the switch.
for i in range(4):
    aft.bar("joint", -1.000, 1.248 + 0.104 * i, 0.101, 0.006, 0.058)
for x in (-1.069, -0.945):
    for y in (1.258, 1.602):
        aft.disk("joint", x, y, 0.006, 0.048, 10)
# Trailing collar inside the open end, shadow lips on the transverse braces.
lock.ring("gasket", 0, cy, [(1.08, -1.636), (1.024, -1.632), (1.024, -1.609), (1.08, -1.607)], 96)
# The dark sidewalls and the pale bottoms of each extruded fin meet
# the aft hoop. Keep the central passage open through both collars.
# Longitudinal return rails and a pair of shadow beads on the aft seat.
for angle in fin_angles:
    lock.line("socket", [(1.036*cos(angle), cy+1.036*sin(angle), z)
                         for z in (-1.603, -0.438)], 0.008, 8, 1)
    rib(angle + 0.008, angle + 0.018, "tunnel", 1.029, -0.44, -1.60)
    rib(angle + 0.019, angle + 0.046, "tunnel", 1.04, -0.44, -1.60)
for angle in (-1.16, -0.78, -0.21, 0.29):
    rib(angle - 0.006, angle + 0.006, "ink", 1.028)
for angle in (-1.16, -0.78, -0.21, 0.29):
    for j in range(5):
        rib(angle + 0.015*j, angle + 0.015*(j+1), "gasket", 1.033)
# Return lips on the exposed right side of the sleeve.
for angle in (-1.16, -0.78, -0.21, 0.29):
    rib(angle - 0.016, angle + 0.082, "gasket", 1.029, -0.44, -1.60)
    for edge in (angle-0.016, angle+0.082):
        rib(edge-0.004, edge+0.004, "ink", 1.027, -0.44, -1.60)
for angle in fin_angles:
    rib(angle-0.004, angle+0.006, "ink", 1.027, -0.44, -1.6)

# The rear collar carries a short, pale rebate catching light between webs.
lock.ring("tunnel", 0, cy, [(1.038,-1.604), (1.026,-1.599), (1.026,-1.549)], 96)
lock.ring("ink", 0, cy, [(1.026,-1.549), (1.026,-1.538)], 96)
for angle in (0.38, -0.16, -0.71, -1.1):
    rib(angle - 0.036, angle + 0.036, "gasket", 1.027, -0.04, -0.284)

# Thin radial webs between the two front seats. Each pair of lips stops
# short of the moving disc and the open centre of the throat.
for angle in fin_angles:
    for a, b, m in [(angle - 0.01, angle + 0.01, "ink"),
                    (angle + 0.01, angle + 0.039, "tunnel")]:
        rib(a, b, m, 1.032, -0.042, -0.283)
# High-contrast edges of the coaming and the hand grip.
lock.ring("ink", 0, cy, [(1.096, 0.051), (1.088, 0.019)], 96)
lock.ring("ink", dx, cy, [(0.945, dz - 0.012), (0.933, dz - 0.028)], 96, leaf)

# Console pedestal, padded wrist rest and chevrons on the two screens.
inside.box("joint", -0.348, 1.093, 0.127, 0.079, 0.122, 0.017, 0.008)
inside.bar("ink", -0.309, 0.958, 0.298, 0.017, 0.290)
for x in (-1.984, -1.501):
    front.bar("trim", x, 2.311, 0.009, 0.224, 0.03)
for x in (-1.743, -2.339):
    for z in (-0.049, -0.014):
        front.plate("edge", [(x+z,2.355),(x+z+0.009,2.355),(x+z+0.058,2.29),(x+z+0.05,2.29)],0.034)
# Seam cuts in the sliding guide, inset contacts and two-tone tread.
for y in range(32):
    front.bar("ink", 0.793, 0.056 + 0.061*y, 0.032, 0.008, -0.004)
    front.bar("trim", 0.793, 0.042 + 0.061*y, 0.032, 0.005, -0.003)
# Raised shoulders around the inspection panel, rim screws and return lead.
for x in (1.913, 3.384):
    for i in range(3):
        front.disk("ink", x+0.11, 0.417+0.034*i, 0.011, 0.096, 10)
    front.disk("joint", x+0.019, 0.705, 0.043, 0.029, 16)
    front.disk("brass", x+0.019, 0.705, 0.028, 0.034, 16)
    front.disk("ink", x+0.019, 0.705, 0.017, 0.039, 16)
for x in (1.872, 1.968, 3.343, 3.439):
    front.bar("brass", x, 0.517, 0.032, 0.023, 0.10)
# Knuckle plates and key edges on the lock face.
for y in (0.916, 1.437):
    lock.ring("ink", dx + 0.813, y, [(0.05, dz - 0.009), (0.041, dz - 0.009)], 24, leaf)
for x in (kx - 0.109, kx + 0.109):
    lock.bar("ink", x, ky, 0.003, 0.848, 0.039)
for i in range(3):
    for j in range(6):
        lock.bar("pipeLight", kx - 0.063 + 0.052*i, ky - 0.34 + j*0.052, 0.041, 0.0015, 0.064)
# Ceiling escutcheons over the paired clamps.
for x in (-0.074, 0.093):
    aft.line("ink", [(x,2.54,0.392),(x,2.548,0.392)], 0.049, 16, 1)
    aft.line("pipe", [(x,2.548,0.392),(x,2.558,0.392)], 0.046, 16, 1)
for x in (-1.314, -1.218):
    for y in (1.882, 1.963):
        front.bar("brass", x, y, 0.035, 0.005, 0.049)
front.box("ink", -1.824, 0.068, 0.119, 0.049, 0.031, 0.025)
front.bar("lampGold", -1.824, 0.068, 0.091, 0.032, 0.039)
# Matt overlay on the hall display with paired glints, and corner fasteners.
for k in range(2):
    z = -0.363 + k * 0.043
    inside.plate("brassGlare", [(z,1.162),(z+0.078,1.25),(z+0.095,1.25),(z+0.017,1.162)],0.199,node="screen_console")
for x in (-1.032, -0.99):
    front.bar("joint", x, 1.379, 0.008, 0.865, 0.022)
for x in (-1.86, -1.794):
    front.bar("rim", x, 2.374, 0.009, 0.11, 0.03)
for i in range(6):
    front.bar("ink", 1.762 + i * 0.069, 0.254, 0.005, 0.025, 0.081)
# Raised gasket beads around the clamp, traced rivet bores and red pilot.
for x in (-0.085, 0.085):
    for y in (0.209, 0.379):
        lock.ring("ink", kx+x, ky+y, [(0.014,0.043),(0.008,0.043)], 14)
lock.ring("ink", kx-0.029, ky+0.321, [(0.052,0.056),(0.046,0.056)], 44)
lock.ring("hose", kx-0.029, ky+0.321, [(0.041,0.075),(0.033,0.075)], 40)
lock.ring("lampRuby", kx-0.029, ky+0.321, [(0.033,0.075),(0,0.075)], 40)
shoe = Face((0, 0.439, LENGTH), (-1, 0, 0), (0, 0.439, 0.24))
for x in (1.307, 1.682):
    shoe.disk("ink", x, -0.074, 0.012, 0.014, 12)
    shoe.disk("wall", x, -0.074, 0.008, 0.017, 12)
for x in (1.20, 1.773):
    shoe.bar("ink", x, -0.38, 0.005, 0.3, 0.025)
for y in (1.270, 1.579):
    aft.bar("ink", -1.000, y, 0.105, 0.007, 0.057)
# Gasket detail on the aft face of the sleeve, with ribs at the two exposed ends.
for z in (-1.46, -1.19):
    lock.ring("ink", 0, cy, [(1.064, z - 0.007), (1.064, z + 0.007)], 80)
# Outside edge of the octagonal panel recess, beside the forehead lamps.
for x in (-1.285, -1.113):
    for h in (1.068, 1.800):
        front.disk("joint",x,h,0.005,0.038,10)
for m, r in (("ink",0.014),("slope",0.009)):
    for x in (1.216, 1.759):
        shoe.disk(m,x,-0.213,r,0.034-r*0.2,10)
# Recessed grille blade flanges and status legend.
for i in range(9):
    front.bar("pipeLight", -1.33 + 0.036 * i, 2.349, 0.007, 0.175, 0.035)
for x in (-1.042, -1.331):
    for y in (2.278, 2.421):
        front.disk("ink", x, y, 0.007, 0.036, 8)
for k in range(4):
    front.bar("joint", 3.167 + k * 0.071, 1.707, 0.018, 0.008, 0.046, node="screen_status")
# The pipe collars have separate bottom and upper contact rails.
for station, width, r in [(-1.138, .021, .061), (-.973, .020, .061), (.185, .021, .059),
                          (1.126, .218, .064), (2.846, .025, .060)]:
    aft.bar("joint", station, 2.390 - r * .72, width, .009, .392 + .79*r)
    aft.bar("pipeLight", station, 2.390 + r * .52, width, .006, .392 + .91*r)

# Dark edges and short reflected strips on the grips.
for height in (0.916, 1.437):
    lock.disk("ink", dx + 0.813, height, 0.026, dz - 0.008, 22, leaf)
lock.line("lock", [(dx+0.93, 1.355, dz+0.129),
                   (dx+0.93, 1.005, dz+0.129)], 0.006, 8, 1, leaf)
# Bottom return of the pilot bank.
front.bar("ink", -1.266, 1.838, 0.184, 0.006, 0.041)
# Screw heads through the yellow rocker bezel and the sliding guide.
for x in (-1.366, -1.137):
    for y in (1.854, 2.002):
        front.disk("ink", x, y, .006, .042, 10)
        front.disk("trim", x, y, .003, .044, 8)
for x in (-1.142, -1.039):
    for y in (0.756, 0.881):
        front.disk("joint", x, y, .005, .059, 8)
# Edge rebate on the left service bay.
front.bar("joint", -1.297, 0.373, 0.005, 0.428, 0.026)

# The second shutter rides on the same carriage, beyond the last
# collar. Clip the ends of each rib to the inside of the circular seat.
rear = -1.645
# Stop the straight edge short of the sliding pocket. The rear leaf
# clears the open throat within the travel of the original disc.
stop = -0.381
sweep = math.acos(stop / 1.047)
lock.plate("boreLight", [(1.047*cos(t), cy+1.047*sin(t))
                         for t in (-sweep + 2*sweep*i/64 for i in range(65))],
           rear, node=leaf)


def shutter_web(material, level, pitch, half, offset):
    # Intersect the two sloping edges with the seat, in the shutter plane.
    def endpoints(v):
        a = 1 + pitch * pitch
        root = math.sqrt(a * 1.043**2 - v*v)
        return max(stop, (-root - pitch*v) / a), (root - pitch*v) / a

    points = []
    for side in (-1, 1):
        h = level + side * half
        u0, u1 = endpoints(h)
        for u in ((u0, u1) if side < 0 else (u1, u0)):
            points.append((u, cy + h + pitch*u))
    lock.plate(material, points, rear + offset, node=leaf)


for level, pitch in ((0.570, -0.113), (-0.277, -0.009), (-0.992, 0.034)):
    shutter_web("ink", level, pitch, 0.045, 0.002)
    shutter_web("gasket", level, pitch, 0.039, 0.003)
for k in range(6):
    shutter_web("ink", 0.643 + 0.075*k, -0.120, 0.004, 0.006)

# A shallow curved seam on the exposed side of the shutter.
for i in range(36):
    a = -0.740 + i * 0.041
    b = a + 0.041
    lock.plate("ink", [(0.461 + 0.250*t*t+offset, cy+t)
                       for t,offset in ((a,0),(b,0),(b,-0.007),(a,-0.007))],
               rear+0.005, node=leaf)

lock.plate("gasket", [(-0.247,cy-0.803),(-0.001,cy-1.035),(0.112,cy-1.025),
                      (-0.28,cy-0.731)], rear+0.004, node=leaf)

# Fine beads on the inlet and two rolled edges on the sleeve.
for end in (1.017, 1.235):
    aft.line("ink", [(end-0.003,2.387,0.392),(end+0.003,2.387,0.392)],0.067,24,1)
aft.bar("pipeLight", 1.124, 2.429, 0.183, 0.008, 0.446)
for x in (-0.074, 0.093):
    aft.line("ink", [(x,2.541,0.392),(x,2.551,0.392)],0.048,16,1)
# Crimped sleeves where the two leads leave the terminal.
for z, d in ((-0.254,0.178),(-0.367,0.205)):
    for y in (0.891,0.872):
        inside.line("ink", [(z,y,d),(z,y+0.007,d)],0.019,10,1)

# Same soft corner shade and packed output as the hall.
counts = model.finish()
if sum(counts.values()) > 45000:
    raise ValueError(f"Hatch exceeds its triangle budget: {counts}")
print("HATCH", counts, sum(counts.values()), "of 45000", flush=True)
for ob in model.made.values():
    for each in ob.data.color_attributes["shade"].data:
        s = min(1.0, 0.62 + 0.38 * (each.color[0] - 0.3) / 0.7)
        each.color = (s, s, s, 1.0)
if __name__ != "preview":
    model.write(OUT)
