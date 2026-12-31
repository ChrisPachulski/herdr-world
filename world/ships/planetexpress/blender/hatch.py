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
    ceiling="162823",
    blue="0a3446",
    joint="252e2f",
    panel="515568",
    pipe="22262f",
    enamel="22262f",
    vent="28323b",
    lampRuby="461d28",
    keys="283256",
    keycap="449364",
    lock="343c49",
    gasket="1e1f2c",
    ring="434859",
    glass="275052",
    boreLight="11272d",
    bellows="491e27",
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
        self.plate(m, circle(x, y, r, max(n,24)), d, node=node)

    def ring(self, m, x, y, profile, n=64, node="hatch"):
        bm = kit.turn(kit.lathe(profile, max(24,n)), "x", 90)
        self.put(m, kit.move(bm, x, y, 0), node)

    def line(self, m, path, r, segments=24, steps=4, node="hatch"):
        tube = kit.tube(path, r, max(24, segments), steps)
        # Buried end faces under ferrules have no visible surface.
        for face in list(tube.faces):
            if len(face.verts) > 4:
                tube.faces.remove(face)
        self.put(m, tube, node, 55)

    def key(self, m, u, v, w, h, seat, tip):
        # Moulded key skirt and a chamfer around the upper edge.
        bm = bmesh.new()
        def rim(offset, depth):
            return [bm.verts.new((x,y,depth)) for x,y in
                    rect(u-w/2+offset,v-h/2+offset,u+w/2-offset,v+h/2-offset)]
        base = rim(0,seat)
        shoulder = rim(.001,tip-.0015)
        cap = rim(.0025,tip)
        bridge(bm, base, shoulder)
        bridge(bm, shoulder, cap)
        bm.faces.new(cap)
        bm.normal_update()
        self.put(m,bm)
        if m in ("keycap","keys"):
            mesh = model.nodes["hatch"]["pieces"][-1].data
            # Share the stamped crown, keeping an inset margin for the bevel.
            for loop in mesh.loops:
                row,corner = divmod(loop.vertex_index,4)
                mesh.uv_layers.active.data[loop.index].uv = (
                    (.025,.975,.975,.025)[corner], (.025,.025,.975,.975)[corner])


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
               (0.534, 0.368), (1.38, 1.291), (2.22, 2.21), (3.12, 3.045)]:
    start = 1.57 if abs(x0 - wx) < 0.72 else 0
    end = 1.943 if start else 2.362
    deck_joint((start, x0 + start * (x1 - x0) / 2.37), (end, x1))
for z0, z1, x1 in [(0.823, 0.945, 2.541), (1.752, 1.948, 3.045), (2.362, 2.362, 2.21)]:
    deck_joint((z0, LEFT), (z1, x1))
floor.ring("lining", wz, wx, [(0.569, 0.07), (0.55, 0.068), (0.55, -0.72)], 80)
floor.ring("rim", wz, wx, [(0.70, -0.01), (0.70, 0.073), (0.68, 0.112), (0.58, 0.112), (0.568, 0.07)], 80)
for j in range(10):
    a = tau * j / 10
    strip = [
        (wz + r * cos(a + t), wx + r * sin(a + t))
        for r, t in [(0.58, -0.008), (0.681, -0.008), (0.681, 0.008), (0.58, 0.008)]
    ]
    floor.plate("lining", strip, 0.1126)
for y in (-0.085, -0.36, -0.69):
    floor.ring("deep", wz, wx, [(0.55, y), (0.54, y), (0.54, y - 0.017), (0.55, y - 0.017)], 64)
for a in (0.1, 1.69, 3.37, 4.94):
    floor.line("deep", [(wz + 0.554 * cos(a), wx + 0.554 * sin(a), y) for y in (-0.71, 0.04)], 0.009, 6, 1)
# Short ladder-side handrail bolted into the well liner.
floor.line("steel", [(wz+0.012, wx-0.535, 0.324), (wz+0.026, wx-0.521, 0.324),
                     (wz+0.363, wx-0.352, 0.324), (wz+0.429, wx-0.319, 0.324)], 0.011, 24, 1)
for z, x in [(0.012, -0.535), (0.429, -0.319)]:
    floor.line("ink", [(wz+z, wx+x, 0.303),(wz+z, wx+x, 0.34)],0.019,24,1)
    floor.disk("ink",wz+z,wx+x,.019,.340,24)
# Pale return below each rolled course and a dark arris on the lip.
for h in (-0.085, -0.36, -0.69):
    floor.ring("lining", wz, wx, [(0.550, h-0.017), (0.550, h-0.026)], 64)
for r in (0.580, 0.677):
    floor.ring("deep", wz, wx, [(r+0.003, 0.113), (r-0.003, 0.113)], 80)
# The handhold comes up inside the well before returning to a deck socket.
floor.line("steel", [(wz+0.018, wx-0.54, h) for h in (-0.701, 0.334)], 0.017, 24, 1)
floor.line("ink", [(wz+0.018, wx-0.54, h) for h in (0.319, 0.341)], 0.020, 24, 1)
floor.ring("ink",wz+.018,wx-.54,[(.020,.341),(.015,.341)],24)
floor.line(
    "rustRed",
    [
        (wz + 0.018, wx - 0.54, 0.329),
        (wz + 0.021, wx - 0.539, 0.395),
        (wz + 0.022, wx - 0.549, 0.452),
        (wz + 0.024, wx - 0.567, 0.508),
        (wz + 0.019, wx - 0.582, 0.507),
        (wz + 0.015, wx - 0.581, 0.475),
        (wz + 0.015, wx - 0.581, 0.112),
    ],
    0.016,
    24,
    3,
)
floor.ring("deep",wz+.015,wx-.581,[(.040,.102),(.040,.119),(.026,.119)],24)
floor.ring("brass",wz+.015,wx-.581,[(.030,.118),(.030,.124),(.017,.124)],24)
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
front.slab("ink", [(-0.555, 2.115), (-0.462, 2.235), (0.28, 2.281), (0.376, 2.131)], 0.049,.015,.004)
front.plate("lampGreen", [(-0.521, 2.124), (-0.435, 2.212), (0.257, 2.266), (0.341, 2.143)], 0.051)
front.plate("edge", [(-0.502,2.12),(-0.498,2.128),(0.331,2.145),(0.333,2.137)],0.053)
for i in range(4):
    front.bar("ink", -0.319 + 0.148 * i, 2.175 + 0.011 * i, 0.016, 0.106, 0.0516)
    front.bar("edge", -0.303 + 0.148 * i, 2.175 + 0.011 * i, 0.006, 0.099, 0.0518)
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
for x in (-2.327, -1.731):
    front.plate("ink", rect(x-.249, 2.185, x+.249, 2.436, .018), .014)
    front.slab("trim", rect(x - 0.243, 2.191, x + 0.243, 2.43, 0.018), 0.02, 0, 0.002)
    front.plate("lampGlass", rect(x - 0.21, 2.224, x + 0.21, 2.398, 0.009), 0.025)
    front.bar("edge", x, 2.221, 0.422, 0.005, 0.026)
    front.bar("ink", x, 2.400, 0.424, 0.006, 0.026)
for y in [1.906, 1.389]:
    front.ring("purple", 1.295, y, [(0.15, 0), (0.15, 0.03), (0.125, 0.03)], 40)
    front.disk("slot", 1.295, y, 0.126, 0.021)
    for i in range(-2, 3):
        front.box("purple", 1.295, y + i * 0.038, 0.234, 0.017, 0.034,.020,0)
        front.bar("edge", 1.295, y + i * 0.038 + 0.006, 0.218, 0.003, 0.0345)
for j in range(10):
    front.key("red", -1.195, 1.118 + j * 0.069, 0.106, 0.055, .038, 0.044)
    front.bar("purple", -1.195, 1.14 + j * 0.069, 0.101, 0.006, 0.0445)
front.box("trim", -1.195, 1.434, 0.151, 0.756, 0.036)
front.plate("edge", rect(-1.277, 1.046, -1.113, 1.822, 0.034), 0.031)

for i in range(2):
    for j in range(2):
        front.box("amber", -1.299 + i * 0.093, 1.877 + j * 0.083, 0.066, 0.060, 0.048, 0.039)
# Diagnostic strip, service bay and reveal.
front.box("jamb", -1.187, 2.368, 0.348, 0.235, 0.027)
front.bar("slot", -1.187, 2.368, 0.309, 0.193, 0.0275)
for i in range(9):
    front.box("steel", -1.33 + 0.036 * i, 2.368, 0.013, 0.186, 0.034, .027, 0)
front.box("trim", -1.244, 1.917, 0.216, 0.186, 0.022)
front.box("green", -1.240, 1.921, 0.193, 0.158, 0.04,.021,0)
front.box("ink", -1.195, 1.434, 0.127, 0.73, 0.039, 0.036, 0)
front.slab("gap", [(-1.159, 0.928), (-1.013, 0.959), (-1.013, 0.568), (-1.159, 0.65)], 0.055, 0.003)
for y in (0.756, 0.881):
    front.disk("amber", -1.091, y, 0.034, 0.0555)
    front.disk("lampGold", -1.091, y, 0.011, 0.056)
front.slab("gap", [(-1.276, 0.156), (-1.276, 0.63), (-1.094, 0.55), (-1.094, 0.156)], 0.020, 0.003, 0.002)
for i, m in enumerate(("inset", "leaf", "trim", "steel")):
    x = -1.253 + i * 0.043
    front.line(
        m,
        [(x, 0.19, 0.03), (x, 0.29, 0.03), (x - 0.015, 0.32, 0.03), (x - 0.015, 0.606 - i * 0.023, 0.03)],
        0.011,
        24,
        1,
    )
    front.box("ink", x, 0.26 + i * 0.04, 0.038, 0.021, 0.046,.018,0)
for y in (0.29, 0.36, 0.43, 0.50):
    front.disk("bottom", -1.158, y, 0.012, 0.042, 24)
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
inside.box("returnRail",-.353,1,.69,2,.005,0,0)
for y in (0.536, 1.533):
    for x in (-0.171, -0.49):
        inside.slab("returnPanel", rect(x - 0.149, y - 0.445, x + 0.149, y + 0.445, 0.018), 0.017, 0.006, 0.002)
inside.bar("returnPanel", -0.603, 1.01, 0.135, 1.726, 0.018)
inside.bar("returnRail", -0.303, 1.025, 0.034, 1.89, 0.019)
inside.bar("returnRail", -0.310, 1.027, 0.571, 0.058, 0.019)
inside.bar("returnRail", -0.487, 1.018, 0.176, 0.025, 0.021)
inside.bar("returnRail", -0.134, 1.013, 0.211, 0.025, 0.021)
# Rounded case, recessed glass and a dark reveal.
inside.box("steel", -0.326, 1.121, 0.059, 0.107, 0.157, 0.016, 0.006)
for pin in (-0.408, -0.212):
    inside.disk("ink", pin, 1.106, 0.013, 0.1646, 24)
    inside.disk("steel", pin, 1.106, 0.008, 0.165, 24)
inside.slab("brass", rect(-0.420, 1.121, -0.161, 1.288, 0.037), 0.173, 0.148, 0.006)
inside.slab("ink", rect(-0.408, 1.114, -0.196, 1.298, 0.034), 0.18, 0.171, 0.002)
inside.slab("brass", rect(-0.412, 1.131, -0.190, 1.284, 0.031), 0.194, 0.179, 0.006)
inside.plate("ink", rect(-0.390, 1.137, -0.189, 1.277, 0.022), 0.195)
inside.plate("lampDisplay", rect(-0.384, 1.144, -0.195, 1.270, 0.02), 0.197, node="screen_console")
# Sloping five-row key tray and its padded nose.
inside.slab("slot", rect(-0.47, 0.932, -0.177, 0.995, 0.018), 0.294, 0.014)
bed = Face((0.483, 0.995, -0.324), (0, 0, 1), (0.945, 0.327, 0))
bed.slab("panel", rect(-0.155, 0, 0.155, 0.282, 0.019), 0.017, -0.060, 0.007)
bed.slab("ink", rect(-0.144, 0.009, 0.144, 0.276, 0.012), 0.023, 0.016, 0.002)
for i in range(8):
    for j in range(5):
        bed.key("keycap", -0.119 + 0.034 * i, 0.034 + j * 0.05, 0.020, 0.028, 0.022, 0.031)
for u in (-0.13, 0.13):
    bed.disk("steel", u, 0.006, 0.005, 0.022, 8)
inside.box("joint",-.324,.925,.244,.026,.220,.108,.003)
# Collar at the lower keybed and ferrules at the wall sockets.
inside.bar("ink", -0.324, 0.962, 0.291, 0.012, 0.2945)
inside.bar("steel", -0.324, 0.969, 0.288, 0.005, 0.295)
for z in (-0.444, -0.200):
    inside.disk("ink", z, 0.947, 0.006, 0.2945, 10)
    inside.disk("steel", z, 0.947, 0.003, 0.295, 8)
for z, m, low, depth in [(-0.254, "hose", 0.772, 0.178), (-0.367, "glass", 0.830, 0.205)]:
    inside.line(m, [(z,.942,depth),(z,low+.064,depth),(z,low+.018,depth-.013),
                    (z,low,.101),(z,low,.037)], .017,24,2)
    inside.ring("ink",z,low,[(.035,.014),(.035,.039),(.030,.042),(.017,.042)],24)
    inside.ring("steel",z,low,[(.030,.041),(.027,.046),(.017,.046)],24)
    for seat in (.052,.069,.086):
        inside.line("ink", [(z,low,seat),(z,low,seat+.006)],.020,24,1)
    inside.line("ink", [(z,.936,depth),(z,.915,depth)],.024,24,1)
    inside.line("steel", [(z,.923,depth),(z,.929,depth)],.025,24,1)
inside.slab("joint", rect(-.421,1.066,-.195,1.159,.015),.156,.092,.004)
for z in (-.415,-.208):
    inside.box("joint",z,1.105,.034,.042,.164,.129,.003)
    inside.disk("steel",z,1.109,.006,.1645,24)
inside.bar("joint",-.32,1.102,.205,.006,.1565)


front.line(
    "hose", [(0.431, 2.061, -0.51), (0.461, 1.905, -0.56), (0.502, 1.827, -0.588), (0.537, 1.775, -0.630)], 0.028
)
front.disk("steel", 0.537, 1.775, 0.054, -0.635)
for i in range(6):
    t = (i+.2)/6
    front.line("ink",[(.461-.03*q,1.905+.155*q,-.560+.05*q)
                      for q in (t,t+.05)], .030,24,1)
# Panel in the far side of the return, exposed between the leaf and the console.
front.box("joint",.374,1.02,.785,2.04,-.644,-.653,0)
back = Face((0, 0, -0.648), (1, 0, 0))
for lo, hi in ((0.153, 1.038), (1.092, 2.426)):
    back.slab("insetShadow", rect(-0.03, lo, 0.803, hi, 0.032), 0.012, 0.003)
back.box("returnRail", .35,.064,.88,.122,.019,0,0)
back.bar("joint", .35,.124,.88,.007,.0195)
front.ring("steel", 0.537, 1.775, [(0.058, -0.647), (0.058, -0.627), (0.033, -0.627)], 28)
for x, y in [(1.913, 0.453), (3.384, 0.448)]:
    front.box("brass", x, y, 0.428, 0.136, 0.094, 0.006, 0.007)
    front.disk("ink", x - 0.081, y, 0.048, 0.0945)
    front.disk("lampGreen", x - 0.081, y, 0.024, 0.095)
    for a in (-0.18, 0.18):
        for b in (-0.037, 0.037):
            front.disk("ink", x + a, y + b, 0.009, 0.0945, 24)
    front.line(
        "gap",
        [
            (x - 0.15, y - 0.06, 0.063),
            (x - 0.15, y - 0.112, 0.067),
            (x - 0.23, y - 0.114, 0.048),
            (x - 0.23, y - 0.04, 0.01),
        ],
        0.016, 24, 1,
    )
    front.line(
        "ink",
        [(x, y + 0.06, 0.08), (x, y + 0.13, 0.10), (x + 0.073, y + 0.204, 0.082), (x + 0.019, y + 0.252, 0.021)],
        0.023, 24, 1,
    )
    for t in (0.12, 0.20):
        front.box("amber",x+(t-.12)*.75,y+t,.026,.024,.115,.095,0)
front.box("slot", 1.935, 0.357, 0.49, 0.26, 0.072)
for i in range(6):
    front.bar("lampGreen", 1.77 + i * 0.069, 0.281, 0.038, 0.028, 0.0725)
    front.box("steel",1.77+i*.069,.378,.039,.068,.081,.072,0)


# One painted turn of each flexible casing. The narrow groove repeats by
# developed length, including under the tie and on the inside of the U.
def flex(mat, path, r):
    bm = kit.tube(path, r, 24, 1)
    verts = list(bm.verts)
    centres = [sum((v.co for v in verts[i:i+24]), Vector()) / 24
               for i in range(0,len(verts),24)]
    distance = [0.]
    for a,b in zip(centres,centres[1:]):
        distance.append(distance[-1]+(b-a).length)
    front.put(mat,bm,smooth=55)
    mesh = model.nodes["hatch"]["pieces"][-1].data
    uv = mesh.uv_layers.active.data
    for face in mesh.polygons:
        seam = any(i % 24 == 23 for i in face.vertices)
        for j in face.loop_indices:
            row, col = divmod(mesh.loops[j].vertex_index,24)
            uv[j].uv = (1 if seam and col == 0 else col/24, distance[row]/.048)


# The two lower bends use circular centrelines. Straight tangents land
# square in the gland faces and share the same pitch as the hanging runs.
purple_path = [(2.23,2.56,.09),(2.126,1.97,.090),(2.126,1.41,.09),(2.126,1.30,.09),
               (2.105,.92,.164),(2.098,.734,.19)]
purple_path += [(2.098,.673-.078*sin(t),.112+.078*cos(t))
                for t in (i*tau/32 for i in range(9))]
purple_path.append((2.098,.595,.046))
red_path = [(1.581,2.56,.155),(1.783,1.96,.155),(1.976,1.51,.155),(2.005,1.40,.155),(2.005,1.30,.155),
            (1.911,.964,.197),(1.869,.78,.204)]
red_path += [(1.768+.101*cos(t),.657-.101*sin(t),.204)
             for t in (i*tau/32 for i in range(17))]
red_path += [(1.655,.714,.192),(1.611,.794,.145),(1.598,.809,.051)]
flex("violet", purple_path, .058)
flex("bellows", red_path, .072)
# Paired overhead feed-throughs and their rolled ceiling escutcheons.
for x,z,r in [(1.581,.155,.072),(2.23,.09,.058)]:
    sky.ring("steel",x,z,[(r+.008,-.44),(r+.008,.012),(r+.004,.018),(r-.003,.018)],24)
    sky.ring("joint",x,z,[(r+.021,.007),(r+.008,.007)],24)

for x,y,r in [(1.598,.809,.072),(2.098,.595,.058)]:
    front.ring("joint",x,y,[(r+.026,.005),(r+.026,.032),(r+.021,.038),
                            (r-.004,.038)],24)
    front.ring("steel",x,y,[(r+.011,.037),(r+.011,.064),(r+.007,.069),
                            (r-.002,.069)],24)
    front.ring("ink",x,y,[(r+.007,.0693),(r-.001,.0694)],24)

# A closed clamp around the common tangents of two unequal circles.
# The rolled edges bed into the jacket under tension.
def hose_clamp():
    bm = bmesh.new()
    previous = None
    turn = math.atan2(.090-.155, 2.126-2.005)
    span = math.acos((.072-.058)/math.hypot(.121,.065))
    for height, lip in [(-.011,-.004),(-.011,.004),(-.009,.006),
                        (.009,.006),(.011,.004),(.011,-.004)]:
        outline = []
        for x,z,r,a,b in [(2.126,.090,.058,-span,span),
                          (2.005,.155,.072,span,tau-span)]:
            for i in range(13):
                t = turn+a+(b-a)*i/12
                outline.append(bm.verts.new((x+(r+lip)*cos(t),1.35+height,z+(r+lip)*sin(t))))
        if previous is None:
            first = outline
        else:
            bridge(bm,previous,outline)
        previous = outline
    bridge(bm,previous,first)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    assert all(e.is_manifold for e in bm.edges)
    front.put("tie",bm)

hose_clamp()
# Folded catch across the flat between the lobes. The free lead
# behind the clamp is captured in the crimp and the wall grommet.
front.box("brass",2.057,1.35,.022,.031,.208,.193,.003)
front.bar("ink",2.057,1.35,.012,.017,.2085)
front.bar("tie",2.057,1.35,.007,.021,.209)
front.ring("joint",1.649,1.036,[(.015,.003),(.015,.015),(.006,.015)],24)
front.line("ink", [(1.956,1.35,.211),(1.77,1.19,.13),(1.68,1.094,.048),(1.649,1.036,.010)], .006,24,2)
front.plate("bottom", [(2.443, 1.15), (2.471, 1.36), (2.547, 1.487), (2.513, 1.313), (2.48, 1.219)], 0.021)
front.line("gap", [(2.51, 1.42, 0.023), (2.5, 1.52, 0.024), (2.54, 1.565, 0.007)], 0.005, 6, 1)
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
    y = 1.016 + j * .262
    side.plate("stripe", [(.145,y),(.145,y+.126),(1.456,y+.79),(1.456,y+.664)], .040)
for a in (2.89, 4.21):
    side.box("trim", a, 1.16, 0.06, 2.32, 0.041, -0.09)
side.box("trim", PASSAGE, 2.36, 1.38, 0.086, 0.05, -0.09)
side.box("steel", PASSAGE - 0.50, 1.14, 0.066, 0.26, 0.018, -0.018, node="door_passage")
side.slab("ink",rect(3.026,1.034,3.074,1.246,.011),.0187,.018,.0002,node="door_passage")
side.bar("joint",3.05,1.14,.035,.172,.019,node="door_passage")
for y in (1.022,1.258):
    side.disk("ink",3.05,y,.006,.0185,24,node="door_passage")
    side.bar("steel",3.05,y,.008,.0015,.019,node="door_passage")

# Recessed passage pull, end mouldings carried by the moving panel.
for y in (1.04,1.24):
    side.box("joint",PASSAGE-.5,y,.061,.042,-.018,-.055,.003,node="door_passage")


# 17. Inside of the lock. Across points aft to forward, along -z.
cy = 1.29
lock.plate("wall", rect(LOCK - LENGTH, 0, LOCK, HIGH), 0, [circle(0, cy, 1.08, 96)])
# A painted shadow following the left outside edge, clipped by the ring.
crescent = []
for i in range(49):
    t = 2.12 + i * 1.89 / 48
    fade = sin(i * math.pi / 48)**0.5
    crescent.append((1.295*cos(t) - 0.091*fade, cy + 1.295*sin(t) - 0.019*fade))
for i in reversed(range(49)):
    t = 2.12 + i * 1.89 / 48
    crescent.append((1.29*cos(t), cy + 1.29*sin(t)))
lock.plate("shadow", crescent, 0.006)
lock.ring("lock", 0, cy, [(1.295, -0.02), (1.295, 0.021), (1.28, 0.047),
                             (1.10, 0.053), (1.08, -0.035)], 96)
# The dark lining continues around the two ends of the sliding pocket.
# The left cheek is the same colour as the coaming, with a single edge.
lock.ring("lock", 0, cy, [(1.08, -0.035), (1.08, -0.155)], 96)
# Put the split above the heel. The grip-side relief needs the full
# depth from .81 m up. Below this, carry the lining around in one sweep.
split_angle = math.pi * 16/48
# Fade the inside cheek into shadow as it turns under the leaf.
# Matching 3.75 degree steps line up the cheek, return and throat.
cheek = kit.lathe([(1.08,-.155),(1.08,-.290)],64,
                  start=math.pi,sweep=math.pi+split_angle)
lock.put("lock",kit.move(kit.turn(cheek,"x",90),0,cy,0))
lock.ring("boreLight", 0, cy, [(1.08, -0.436), (1.08, -1.65)], 96)
lock.ring("lock", 0, cy, [(1.08, -1.65), (1.09, -1.66), (1.16, -1.66), (1.16, -1.60)], 88)
leaf = "door_airlock"
# Recess the part-open disc in the slide pocket.
dx, dz = -0.524, -0.32
# The circular face, heel bevel and seat share all 96 rim cuts.
lock.ring("lock", dx, cy,
          [(1.12, dz-0.10), (1.12, dz+0.010), (1.108, dz+0.022),
           (0.999, dz+0.022), (0.990, dz+0.010)], 96, leaf)
# A continuous circular rubber seat under the rolled edge.
lock.ring("gasket", dx, cy, [(0.990, dz+0.010), (0.949, dz-0.016),
                              (0.943, dz-0.033)], 96, leaf)
lock.disk("lock", dx, cy, 0.951, dz - 0.032, 96, leaf)
py = cy + 0.456
lock.ring(
    "ring",
    dx + 0.185,
    py,
    [(0.362, dz - 0.035), (0.361, dz + 0.007), (0.358, dz + 0.017), (0.238, dz + 0.017), (0.205, dz - 0.013)],
    64,
    leaf,
)
lock.disk("glass", dx + 0.185, py, 0.207, dz - 0.012, 56, leaf)
for i in range(12):
    u, v = dx + 0.185 + 0.309 * cos((i-0.11) * tau / 12), py + 0.309 * sin((i-0.11) * tau / 12)

    lock.ring("ring",u,v,[(.013,dz+.017),(.012,dz+.021),(0,dz+.021)],24,leaf)
    lock.ring("ink", u, v, [(0.019, dz + 0.0175), (0.013, dz + 0.0175)], 12, leaf)
    lock.bar("ink",u,v,.014,.002,dz+.0215,node=leaf)

for y in (0.916, 1.437):
    lock.ring("ring", dx + 0.813, y, [(0.046, dz - 0.033), (0.046, dz - 0.011), (0, dz - 0.011)], 20, leaf)
    lock.ring("lock",dx+.813,y,[(.031,dz-.011),(.031,dz+.001),(.020,dz+.002)],24,leaf)
lock.line(
    "ring",
    [
        (dx + 0.811, 1.438, dz - 0.02),
        (dx + 0.936, 1.374, dz + 0.108),
        (dx + 0.936, 0.983, dz + 0.108),
        (dx + 0.813, 0.913, dz - 0.02),
    ],
    0.024,
    24,
    8,
    leaf,
)

lock.ring("joint", 0, cy, [(1.08, -0.68), (1.056, -0.675), (1.056, -0.663), (1.08, -0.66)], 96)

# A narrow pale highlight across the cylindrical throat, with riveted side ribs.
lock.ring("steel", 0, cy, [(1.079, -1.65), (1.079, -1.608)], 96)
# Longitudinal runners land in aft and forward sockets. Both sit outside
# the free cylinder swept by the opening probes.
for angle in (-.745, -1.177):
    u, h = 1.064*cos(angle), cy+1.064*sin(angle)
    lock.line("joint",[(u,h,-1.623),(u,h,-.436)],.026,24,1)
    lock.disk("joint",u,h,.026,-.4358,24)
    for seat in (-1.61,-.455):
        lock.ring("gasket",u,h,[(.036,seat-.019),(.036,seat+.019),(.026,seat+.019)],24)
# Four screws through the face, a raised ruby lens, punched speaker and 3 by 6 pad.
kx, ky = 1.532, 1.370
lock.box("joint", kx, ky, 0.259, 0.874, 0.016, 0.0, 0)
lock.box("panel", kx, ky, 0.253, 0.862, 0.036, 0.014)
lock.disk("pipe", kx - 0.029, ky + 0.321, 0.078, 0.0365)
lock.ring("vent", kx - 0.029, ky + 0.321, [(0.073, 0.036), (0.073, 0.054), (0.046, 0.054)], 28)
lock.ring("lampRuby", kx - 0.029, ky + 0.321, [(0.047, 0.036), (0.047, 0.069), (0.044, 0.074), (0, 0.074)], 32)
for i in range(2):
    lock.bar("joint", kx, ky + 0.171 - i * 0.17, 0.246, 0.006, 0.0365)
    for j in range(2):
        lock.disk("ink", kx - 0.085 + i * 0.17, ky + 0.200 + j * 0.172, 0.012, 0.0366, 24)
        lock.disk("steel", kx - 0.085 + i * 0.17, ky + 0.200 + j * 0.172, 0.007, 0.037, 24)
for i in range(9):
    for j in range(6):
        lock.bar("ink", kx - 0.070 + 0.017 * i, ky + 0.029 + j * 0.019, 0.014, 0.016, 0.0365)
lock.box("ink", kx - 0.008, ky - 0.214, 0.174, 0.326, 0.051, 0.036)
for i in range(3):
    for j in range(6):
        lock.key("keys", kx - 0.063 + 0.052 * i, ky - 0.343 + j * 0.052, 0.05, 0.048, 0.051, 0.062)
for x in (-0.082, 0.082):
    lock.disk("ink", kx + x, ky - 0.394, 0.008, 0.04, 10)
# Cut the paired seams off at the bore. Their edges must not cross the opening.
for u in (-1.968, -1.940, 0.905, 0.973):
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
            (a, 0.860),
            (b, 0.860),
            (b, 1.475),
            (3.35, 1.475),
            (3.15, 1.469),
            (3.016, 1.037),
            (1.385, 1.014),
            (0.325, 1.014),
            (-2.995, 1.014),
            (-3.142, 1.539),
            (a, 1.555),
        ],
        0.004,
    )
    w.plate("band", [(0.325, 1.013), (1.411, 1.013), (1.231, 1.528), (0.523, 1.528)], 0.0044)
    w.plate("slope", [(3.010,1.030),(3.145,1.48),(3.329,1.486),
                      (3.329,1.477),(3.154,1.47),(3.02,1.030)], 0.006)
    for y in (1.905, low + 0.004, high - 0.004):
        stop = b
        w.bar("joint", (a + stop) / 2, y, stop - a, 0.009, 0.006)
        w.bar("slope", (a + stop) / 2, y + 0.008, stop - a, 0.005, 0.0065)

    def joints(face, ym, h):
        for x in (-1.664, -1.194, 3.331) if ym > 0 else (1.134, -1.664, -1.194):
            face.bar("joint", x, ym, 0.009, h, 0.006)
            face.bar("slope", x + 0.01, ym, 0.008, h, 0.007)
        face.bar("ink", 0.873, ym, 0.083, h, 0.006)
        face.bar("blue", 0.873, ym, 0.058, h, 0.0065)
        face.bar("joint", 0.887, ym, 0.012, h, 0.007)

    joints(w, (low + high) / 2, high - low)
    w.bar("ink", -1.023, 1.397, 0.179, 0.414, 0.01)
    w.box("panel", -1.021, 1.400, 0.166, 0.404, 0.044, 0.002)
    w.bar("ink", -1.023, 1.399, 0.105, 0.348, 0.045)
    for i in range(3):
        w.box("lampCyan", -1.023, 1.297 + i * 0.111, 0.084, 0.099, 0.052, 0.044, 0.002)
        w.bar("lampGlass", -1.055, 1.293 + i * 0.111, 0.008, 0.085, 0.0525)
    for m, y, h in [("slope", low, -low), ("crown", high, HIGH - high)]:
        # In the bottom ramp's local frame negative v runs down towards the eye.
        d = math.hypot(h, 0.36 if h > 0 else 0.24)
        lo, hi = sorted([0, math.copysign(d, h)])
        ramp = Face((0, y, LENGTH), (-1, 0, 0), (0, abs(h), -0.36 if h > 0 else 0.24))
        ramp.plate(m, rect(a, lo, b - 0.54, hi), 0)
        joints(ramp, (lo + hi) / 2, d)
        if h < 0:
            ramp.slab("vent", rect(1.154, lo, 1.788, lo + 0.351), 0.022, -0.005, 0.006)
            ramp.bar("joint", 1.483, lo + 0.147, 0.47, 0.30, 0.023)
            for i in range(5):
                ramp.box("pipeLight", 1.484, lo + 0.039 + i * 0.055, 0.456, 0.046, 0.030, 0.022, .002)
                ramp.bar("panel", 1.484, lo + 0.052 + i * 0.055, 0.452, 0.003, 0.0305)
                ramp.bar("vent", 1.484, lo + 0.019 + i * 0.055, 0.453, 0.006, 0.0304)
            for x in (1.254, 1.721):
                ramp.bar("panel", x, lo+0.162, 0.006, 0.287, 0.031)
            for x in (1.307, 1.682):
                ramp.disk("joint", x, -0.074, 0.013, 0.009, 12)
                ramp.disk("slope", x, -0.074, 0.008, 0.013, 10)
        else:
            ramp.ring("pipe", -1.335, 0.381, [(.083,-.01),(.083,.014),(.075,.019),(0,.019)], 40)
            ramp.ring("ink", -1.335, 0.381, [(0.084, 0.016), (0.078, 0.016)], 40)
    # Elbow and socket share the pipe centreline. Both ends bed into metal.
    y, d = 2.394, 0.392
    w.line("pipe", [(-1.335, y, 0.102), (-1.335, y, 0.311),
                    (-1.315, y, 0.370), (-1.253, y, d)], 0.048, 24, 2)
    for seat, r, width in [(.121,.057,.021),(.308,.055,.016)]:
        w.line("ink", [(-1.335,y,seat),(-1.335,y,seat+width)],r,24,1)
        w.line("pipe", [(-1.335,y,seat+0.003),(-1.335,y,seat+width-0.004)],r+0.003,24,1)
    w.line(
        "enamel",
        [(-1.276,y,d), (2.734,y,d), (2.875,y,d), (2.923,2.409,d),
         (2.99,2.424,d), (3.14,2.437,d), (3.209,2.452,d), (3.4,2.46,d)],
        .057, 24, 1,
    )
    for x, radius, width in [
        (-1.145,.063,.023), (-.982,.063,.022), (.185,.061,.021),
        (1.126,.065,.218), (2.846,.060,.025),
    ]:
        # Turn each seam into a radial shoulder. The old open shells
        # showed daylight between the tube and both edges of the cuff.
        l, r = x-width/2, x+width/2
        w.line("enamel", [(l,y,d),(r,y,d)], radius,24,1)
        for end, direction in [(l,-1),(r,1)]:
            tube = kit.lathe([(radius+.001,-.003),(radius+.001,.003),(.056,.003)],24)
            w.put("ink",kit.move(kit.turn(tube,"y",90*direction),end,y,d))
    for x in (-0.082, 0.085):
        w.line("pipe", [(x, y, d), (x, HIGH, d)], 0.031, 24, 1)


    # The enamel edge belongs to the cylinder. A flat stripe offset
    # from it would come loose when seen from below.
    for x in (2.932, 3.000):
        h = 2.411 + (x - 2.932) * 0.195
        w.line("ink", [(x - 0.006, h, d), (x + 0.006, h + 0.002, d)], 0.063, 24, 1)
    # Flush slotted plug on the return of the elbow.
    w.ring("pipe",-1.333,y,[(.058,.341),(.058,.438),(.050,.452),(0,.452)],24)
    w.ring("ink",-1.333,y,[(.050,.4525),(.046,.4525)],24)
    w.disk("ink",-1.353,y,.010,.4526,24)
    w.bar("pipeLight",-1.353,y,.011,.002,.453)
    for centre in (-.082,.085):
        w.ring("joint",centre,2.394,[(.036,.430),(.036,.447),(.032,.452),(0,.452)],24)
        w.bar("pipeLight",centre,2.394,.021,.003,.4525)

    # Deck plates stop at the foot of the cove.
    for x0, x1 in [(2.94, 3.007), (0.995, 1.386), (-0.930, -0.688), (-1.136, -1.149)]:
        end = 2.42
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
            "ink",
            [(x0, 4.44), (x0 + 0.017, 4.44), (x0 + 0.017 + 4.44 * delta, 0), (x0 + 4.44 * delta, 0)],
            0.009,
        )


cove(aft, -RIGHT, -LEFT)
sky.plate("ceiling", rect(LEFT, 0, RIGHT, LENGTH), 0)
# Outer roof skin behind the ceiling and the sliding header.
sky.plate("ceiling", rect(LEFT, 0, RIGHT, LENGTH), -0.103)

# Drawing weight on the airlock. The tunnel has a gap for the moving leaf.
lock.ring("ink", 0, cy, [(1.297, 0.022), (1.288, 0.022)], 96)
# Return the lower half to a shadowed track underneath the leaf.
# The running radius clears the 1.12 m heel, even at full stroke.
tray = kit.lathe([(1.08,-.436),(1.131,-.436),(1.131,-.290),(1.08,-.290)],
                 64,start=math.pi,sweep=math.pi+split_angle)
lock.put("boreLight",kit.move(kit.turn(tray,"x",90),0,cy,0))
# Upper pocket extends back to the glazing cheek.
lid = kit.lathe([(1.08,-.436),(1.131,-.436),(1.131,-.29),(1.08,-.29)],
                32,start=split_angle,sweep=math.pi-split_angle)
lock.put("boreLight",kit.move(kit.turn(lid,"x",90),0,cy,0))

lock.ring("ink", dx + 0.185, py, [(0.226, dz + 0.0072), (0.213, dz - 0.0047)], 56, leaf)
lock.plate(
    "glassShine",
    [(dx + 0.072, py - 0.106), (dx + 0.171, py + 0.16), (dx + 0.203, py + 0.148), (dx + 0.100, py - 0.115)],
    dz - 0.010,
    node=leaf,
)
lock.plate("glassShine", [(dx+0.174,py-0.075),(dx+0.267,py+0.141),
                          (dx+0.285,py+0.135),(dx+0.190,py-0.078)], dz-0.009, node=leaf)
ramp = Face((LEFT, 0.613, 0), (0, 0, 1), (0.035, -0.613, 0))
ramp.plate("slope", [(0, 0), (0.742, 0), (1.122, math.hypot(0.035, 0.613)), (0, math.hypot(0.035, 0.613))], 0.002)
ramp.plate("joint", [(0.235, 0), (0.299, 0), (0.695, math.hypot(0.035, 0.613)), (0.643, math.hypot(0.035, 0.613))], 0.004)
ramp.plate("blue", [(0.243, 0), (0.291, 0), (0.687, math.hypot(0.035, 0.613)), (0.651, math.hypot(0.035, 0.613))], 0.006)
toe = bmesh.new()
toe.faces.new([toe.verts.new(p) for p in [(LEFT, 0, 0.742), (LEFT + 0.035, 0, 1.122), (LEFT, 0.613, 0.742)]])
toe.normal_update()
model.add("hatch", "slope", toe)
# Narrow pale returns, shadows and fastener lines.
for y in (0.07, 0.517, 1.01):
    front.bar("bottom", (RIGHT + 1.035) / 2, y, RIGHT - 1.035, 0.011, 0.007)
for x in (-1.004, 0.997):
    front.bar("edge",x,1.027,.009,2.026,.0165)
front.slab(
    "trim",
    rect(-1.302, 0.14, -1.103, 0.635, 0.017),
    0.022,
    0.012,
    0.003,
    [rect(-1.275, 0.15, -1.119, 0.62, 0.014)],
)
front.bar("lampGlass", -1.246, 0.35, 0.012, 0.26, 0.0415)
for a in (0.8, 1.32, 1.95, 2.40, 3.09, 3.85, 4.63, 5.31, 5.95):
    front.disk("ink", -0.557 + 0.188 * cos(a), 1.61 + 0.188 * sin(a), 0.008, -0.2995, 24, "door_hall")
for x in (2.296, 3.542):
    front.bar("edge", x, 1.09, 0.012, 1.87, 0.011)
front.bar("frame", 2.54, 0.997, 2.93, 0.012, 0.011)
front.bar("frame", 2.54, 1.785, 2.93, 0.012, 0.011)
for x in (1.913, 3.384):
    front.bar("ink", x + 0.086, 0.428, 0.011, 0.059, 0.0945)
    front.disk("ink", x + 0.14, 0.451, 0.012, 0.095, 24)
for y in (-0.18, -0.44):
    floor.ring("seam", wz, wx, [(0.55, y), (0.547, y - 0.010)], 64)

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
        # Share one slope across the foot of the return. Run the stripe
        # down the surface all the way to the deck, with a mitred edge.
        joint_strip("ink", 3.314, 3.054, .061, .008)
        joint_strip("blue", 3.322, 3.062, .045, .009)
        joint_strip("joint", 2.89, 2.905, .008, .005)
        joint_strip("slope", 2.882, 2.897, .006, .006)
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
front.ring("ink", -0.557, 1.61, [(0.185, -0.2995), (0.175, -0.2995)], 48, "door_hall")
front.bar("frame", -1.291, 1.368, 0.013, 0.69, 0.0095)
front.slab(
    "steel",
    rect(-1.299, 0.143, -1.081, 0.622, 0.021),
    0.016,
    0.002,
    0.002,
    [rect(-1.281, 0.17, -1.098, 0.598, 0.011)],
)
front.bar("gap", -1.195, 1.011, 0.146, 0.009, 0.018)
# Boxed end of the last window bay.
front.box("rim", -2.66, 1.4, 0.10, 2.2, 0.015)
for y in (0.22, 0.92, 1.01, 1.81):
    front.bar("frame", -2.66, y, 0.10, 0.035, 0.0154)
for x in (1.295,):
    for y in (1.906, 1.389):
        front.ring("ink", x, y, [(0.154, 0.011), (0.154, 0.019), (0.148, 0.021)], 40)
front.line(
    "steel", [(1.91, 0.42, 0.021), (1.91, 0.53, 0.061), (1.83, 0.61, 0.087), (1.74, 0.63, 0.012)], 0.013, 8
)

for x, y in [(1.74, 0.27), (3.19, 0.273)]:
    front.disk("steel", x, y, 0.025, 0.067, 24)
    front.disk("ink", x, y, 0.012, 0.0675, 24)
for i in range(3):
    inside.bar("brass", -0.372 + 0.032 * i, 0.968, 0.021, 0.008, 0.296)
for a in (0, 1):
    for b in (0, 1):
        inside.disk("steel", -0.44 + 0.22 * a, 0.951 + 0.034 * b, 0.009, 0.2945, 10)
front.plate("trim", [(-1.182, 0.95), (-1.009, 0.981), (-1.009, 0.542), (-1.182, 0.637)], 0.023)


side.bar("bottom", 2.80, 1.25, 0.076, 2.26, 0.006)

# Edge of the lock glass.
lock.ring("ink", dx + 0.185, py, [(0.361, dz + 0.0175), (0.354, dz + 0.0175)], 64, leaf)
lock.ring("ink", dx + 0.185, py, [(0.245, dz + 0.0176), (0.233, dz + 0.0133), (0.206, dz - 0.011)], 64, leaf)
for x in (-1.255, -1.143):
    front.bar("bottom", x, 0.382, 0.015, 0.299, 0.0205)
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
front.bar("gap", -1.266, 1.92, 0.210, 0.149, 0.041)
front.bar("green", -1.266, 1.92, 0.217, 0.155, 0.0405)
for a in range(2):
    for b in range(2):
        front.key("amber", -1.314 + a * 0.096, 1.882 + b * 0.081, 0.072, 0.060, .039, 0.047)
front.bar("frame", 3.61, 1.76, 0.04, 0.27, 0.015)
front.disk("amber", 3.37, 0.052, 0.025, 0.03, 10)
for y in (1.91, 1.39):
    front.line(
        "purple", [(1.20, y - 0.085, 0.034), (1.31, y - 0.091, 0.034), (1.39, y - 0.055, 0.034)], 0.005, 6, 2
    )
for x in (0.83, -0.83):
    front.box("steel", x, 2.015, 0.049, 0.048, -0.005, -0.731, 0)
front.box("steel", 0, 2.063, 1.61, 0.046, -0.004, -0.725, 0)
front.box("trim", .005,1.02,.007,2.04,-.294,-.30,0,node="door_hall")
for x in (1.31, 1.68):
    floor.disk("joint", 0.07, x, 0.014, 0.003, 8)


for i in range(7):
    floor.bar("seam", 2.373, -2.17 + i * 0.7, 0.045, 0.005, 0.003)

# The service fault symbol at the aft dado.
aft.ring("joint", .474,1.432,[(.099,.004),(.099,.013),(.082,.015)],32)
aft.disk("ink", 0.474, 1.432, 0.084, 0.015, 24)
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
        0.019,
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
            0.0255,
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
        front.disk("ink", u, 0.028 + 0.07 * j, 0.006, 0.0225, 24)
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
    24,
    2,
)
for x, y in [(1.913, 0.453), (3.384, 0.448)]:
    front.ring("steel", x - 0.081, y, [(0.044, 0.098), (0.044, 0.105), (0.025, 0.105)], 36)
    front.box("steel", x - 0.235, y, 0.04, 0.115, 0.08, 0.005)
    for yy in (y - 0.033, y + 0.035):
        front.disk("ink", x - 0.235, yy, 0.01, 0.0805, 24)
    for xx in (x - 0.135, x + 0.135):
        front.bar("ink", xx, y, 0.005, 0.115, 0.0945)
for h in (-.69,-.36,-.085):
    floor.line("steel",[(wz+.018,wx-.54,h-.02),(wz+.018,wx-.54,h+.002)],.024,24,1)

# Return fasteners, throat seals, panel keys and the four edges of the switch.
for u in (-1.726, 1.772):
    for v in (0.065, 0.821, 1.524) if u < 0 else (0.956, 1.673):
        lock.ring("slope", u, v, [(0.014, 0.006), (0.010, 0.006)], 16)
for j in range(3):
    for i in range(6):
        lock.bar("panel", kx - 0.063 + j * 0.052, ky - 0.33 + i * 0.052, 0.041, 0.002, 0.06225)
for j in (-1, 1):
    lock.bar("steel", kx + j * 0.122, ky, 0.004, 0.837, 0.0365)

# 53. Recess for the clear cover plate and vent channels.
aft.bar("joint", -1.022, 1.397, 0.180, 0.414, 0.0048)
for x in (-1.091, -0.955):
    aft.bar("steel", x, 1.397, 0.004, 0.39, 0.0445)
for i in range(3):
    aft.bar("lampGlass", -1.023, 1.297 + i * 0.111 + 0.038, 0.072, 0.004, 0.0525)
# 18. Punched beads on the stepped indicator and door track.
for x, y in ((-1.285, 2.009), (-1.285, 1.821), (-1.215, 1.779), (-1.215, 1.089)):
    front.disk("joint", x, y, 0.006, 0.0405, 24)
for y in (0.756, 0.881):
    front.ring("ink", -1.091, y, [(0.041, 0.0555), (0.035, 0.0555)], 24)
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
    front.bar("amber", x - 0.149, 0.714, 0.041, 0.008, 0.0345)


# Longitudinal flanges on the exposed half of the bore.
def bore_strip(mat, a, b, radius, near, far):
    points = [(radius*cos(t), cy+radius*sin(t), d)
              for t,d in ((a,near),(a,far),(b,far),(b,near))]
    bm = bmesh.new()
    bm.faces.new([bm.verts.new(p) for p in points])
    bm.normal_update()
    lock.put(mat, bm)


# Form the returns with depth so the rails read across the shoulder.
def bore_beam(angle, half, radius, mat, near=-.438, far=-1.621):
    profile = [(angle-half, 1.080), (angle-half, radius),
               (angle+half, radius), (angle+half, 1.080)]
    outline = [(r*cos(t), cy+r*sin(t)) for t,r in profile]
    lock.slab(mat, outline, near, far, 0.001)


for angle in (0.346, -0.195):
    bore_beam(angle, 0.040, 1.060, "ink")
    bore_beam(angle, 0.033, 1.054, "gasket")
# Ink sits on the inside lining, each end turns into the transverse hoop.
for k in range(13):
    a = 0.425 + k * 0.075
    bore_strip("ink", a, a+.007, 1.079, -.436, -1.609)
for t in (-.195, .346):
    bore_beam(t, .035, 1.063, "gasket", -.047, -.155)
for u in (-1.726, 1.772):
    for y in (0.065, 0.821, 1.524) if u < 0 else (0.956, 1.673):
        lock.disk("wall", u, y, 0.012, 0.006, 24)
# 53. Short doublers and folded channel around the switch.
for i in range(4):
    aft.bar("joint", -1.023, 1.237 + 0.111 * i, 0.101, 0.005, 0.046)
for x in (-1.091, -0.955):
    for y in (1.237, 1.557):
        aft.disk("joint", x, y, 0.006, 0.0445, 24)
# Aft seat recessed behind the webs.
lock.ring("gasket", 0, cy, [(1.08, -1.636), (1.024, -1.632), (1.024, -1.609), (1.08, -1.607)], 96)
# One painted edge follows the gasket, below the handle feet.
lock.ring("ink", dx, cy, [(0.949, dz - 0.015), (0.941, dz - 0.031)], 96, leaf)

# Console pedestal, padded wrist rest and chevrons on the two screens.
inside.box("joint", -0.348, 1.093, 0.137, 0.085, 0.137, 0.014, 0.008)
inside.bar("ink", -0.309, 0.958, 0.288, 0.017, 0.29425)
for x in (-1.972, -1.489):
    front.bar("trim", x, 2.311, 0.009, 0.224, 0.0205)
for x in (-1.731, -2.327):
    for z in (-0.049, -0.014):
        front.plate("edge", [(x+z,2.355),(x+z+0.009,2.355),(x+z+0.058,2.29),(x+z+0.05,2.29)],0.0256)
# Seam cuts in the sliding guide, inset contacts and two-tone tread.
for y in range(32):
    front.bar("ink", 0.793, 0.056 + 0.061*y, 0.036, 0.019, 0.0194)
    front.bar("trim", 0.793, 0.042 + 0.061*y, 0.036, 0.009, 0.0196)
# Raised shoulders around the inspection panel, rim screws and return lead.
for x in (1.913, 3.384):
    for i in range(3):
        front.disk("ink", x+0.11, 0.417+0.034*i, 0.011, 0.0945, 24)
    front.ring("joint", x+.019,.705,[(.043,.004),(.043,.029),(.026,.034)],24)
    front.disk("brass", x+0.019, 0.705, 0.028, 0.034, 24)
    front.disk("ink", x+0.019, 0.705, 0.017, 0.0345, 24)
for x in (1.872, 1.968, 3.343, 3.439):
    front.bar("brass", x, 0.517, 0.032, 0.023, 0.0946)
# Knuckle plates and key edges on the lock face.
for y in (0.910, 1.443):
    lock.ring("ink", dx + 0.813, y, [(0.05, dz - 0.0105), (0.041, dz - 0.0105)], 24, leaf)
for x in (kx - 0.109, kx + 0.109):
    lock.bar("ink", x, ky, 0.004, 0.848, 0.0365)
for i in range(3):
    for j in range(6):
        lock.bar("pipeLight", kx - 0.063 + 0.052*i, ky - 0.34 + j*0.052, 0.041, 0.0015, 0.06225)
# Ceiling escutcheons over the paired clamps.
for x in (-0.082, 0.085):
    aft.line("ink", [(x,2.54,0.392),(x,2.548,0.392)], 0.049, 16, 1)
    aft.line("pipe", [(x,2.548,0.392),(x,2.56,0.392)], 0.046, 16, 1)
for x in (-1.314, -1.218):
    for y in (1.882, 1.963):
        front.bar("brass", x, y, 0.035, 0.005, 0.0485)
front.box("ink", -1.824, 0.068, 0.119, 0.049, 0.031, 0.025)
front.bar("lampGold", -1.824, 0.068, 0.091, 0.032, 0.0315)
# Matt overlay on the hall display with paired glints, and corner fasteners.
for k in range(2):
    z = -0.363 + k * 0.043
    inside.plate("brassGlare", [(z,1.162),(z+0.078,1.25),(z+0.095,1.25),(z+0.017,1.162)],0.199,node="screen_console")
front.box("steel", 0.807, 1.02, 0.039, 2.04, 0.019, -.006,.001)
front.bar("ink", 0.820, 1.02, 0.006, 2.04, 0.0195)
front.bar("joint", 0.790, 1.02, 0.005, 2.04, 0.0195)
for x in (-1.032, -0.99):
    front.bar("joint", x, 1.379, 0.008, 0.865, 0.022)
for x in (-1.86, -1.794):
    front.bar("rim", x, 2.374, 0.009, 0.11, 0.0255)
for i in range(6):
    front.bar("ink", 1.762 + i * 0.069, 0.254, 0.005, 0.025, 0.0725)
# Raised gasket beads around the clamp, traced rivet bores and red pilot.
for x in (-0.085, 0.085):
    for y in (0.200, 0.372):
        lock.ring("ink", kx+x, ky+y, [(0.014,0.0368),(0.008,0.0368)], 14)
lock.ring("ink", kx-0.029, ky+0.321, [(0.052,0.0545),(0.046,0.0545)], 44)
lock.ring("hose", kx-0.029, ky+0.321, [(0.041,0.0745),(0.033,0.0745)], 40)
lock.ring("lampRuby", kx-0.029, ky+0.321, [(0.033,0.0745),(0,0.0745)], 40)
shoe = Face((0, 0.439, LENGTH), (-1, 0, 0), (0, 0.439, 0.24))
for x in (1.307, 1.682):
    shoe.disk("ink", x, -0.074, 0.012, 0.014, 12)
    shoe.disk("wall", x, -0.074, 0.008, 0.017, 24)
for x in (1.20, 1.773):
    shoe.bar("ink", x, -0.38, 0.005, 0.3, 0.025)
for y in (1.232, 1.565):
    aft.bar("ink", -1.023, y, 0.105, 0.007, 0.0455)
# Outside edge of the octagonal panel recess, beside the forehead lamps.
for x in (-1.285, -1.113):
    for h in (1.068, 1.800):
        front.disk("joint",x,h,0.005,0.038,10)
for m, r in (("ink",0.014),("slope",0.009)):
    for x in (1.216, 1.759):
        shoe.disk(m,x,-0.213,r,0.034-r*0.2,10)
# Recessed grille blade flanges and status legend.
for i in range(9):
    front.bar("pipeLight", -1.33 + 0.036 * i, 2.368, 0.007, 0.175, 0.0345)
for x in (-1.042, -1.331):
    for y in (2.297, 2.440):
        front.disk("ink", x, y, 0.007, 0.0345, 24)
for k in range(4):
    front.bar("joint", 3.167 + k * 0.071, 1.707, 0.018, 0.008, 0.046, node="screen_status")
# The turned unions carry their colour around the full circumference.
# Dark edges and short reflected strips on the grips.
for height in (0.916, 1.437):
    lock.disk("ink", dx + 0.813, height, 0.026, dz - 0.0105, 24, leaf)
lock.line("lock", [(dx+0.93, 1.355, dz+0.129),
                   (dx+0.93, 1.005, dz+0.129)], 0.006, 8, 1, leaf)
# Bottom return of the pilot bank.
front.bar("ink", -1.266, 1.838, 0.184, 0.006, 0.0415)
# Screw heads through the yellow rocker bezel and the sliding guide.
for x in (-1.366, -1.137):
    for y in (1.854, 2.002):
        front.disk("ink", x, y, .006, .0405, 24)
        front.disk("trim", x, y, .003, .041, 24)
for x in (-1.142, -1.039):
    for y in (0.756, 0.881):
        front.disk("joint", x, y, .005, .0555, 24)
# Edge rebate on the left service bay.
front.bar("joint", -1.297, 0.373, 0.005, 0.428, 0.0225)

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


for level, pitch in ((0.669, -0.211), (-0.285, -0.020), (-0.987, 0.103)):
    shutter_web("ink", level, pitch, 0.027, 0.002)
    shutter_web("gasket", level, pitch, 0.021, 0.004)
for k in range(5):
    shutter_web("ink", 0.762 + 0.063*k, -0.225, 0.004, 0.006)

# A shallow curved seam on the exposed side of the shutter.
for i in range(24):
    a = -0.740 + i * 0.0615
    b = a + 0.0615
    lock.plate("ink", [(0.469 + 0.233*t*t+offset, cy+t)
                       for t,offset in ((a,0),(b,0),(b,-0.007),(a,-0.007))],
               rear+0.005, node=leaf)

# Carry the lowest diagonal through the sleeve and across the last
# part of the sliding panel. Its ends lie on the bottom transverse rib.
lock.plate("ink", [(-0.365,cy-0.932),(-0.271,cy-1.005),
                   (-0.072,cy-1.023),(-0.259,cy-0.900)], rear+0.007, node=leaf)
lock.plate("gasket", [(-0.355,cy-0.933),(-0.269,cy-0.999),
                      (-0.086,cy-1.017),(-0.261,cy-0.906)], rear+0.009, node=leaf)
for mat, half, radius in (("ink", 0.091, 1.062), ("gasket", 0.082, 1.054)):
    strip = bmesh.new()
    prior = None
    for i in range(19):
        t = i / 18
        angle = -2.082 + 1.111*t
        pair = [strip.verts.new((radius*cos(q), cy+radius*sin(q), -1.640+1.204*t))
                for q in (angle-half, angle+half)]
        if prior:
            strip.faces.new((prior[0], prior[1], pair[1], pair[0]))
        prior = pair
    strip.normal_update()
    lock.put(mat, strip)


# Fine beads on the inlet and two rolled edges on the sleeve.
for end in (1.017, 1.235):
    aft.line("ink", [(end-.003,2.394,.392),(end+.003,2.394,.392)],0.067,24,1)

for x in (-0.082, 0.085):
    aft.line("ink", [(x,2.541,0.392),(x,2.551,0.392)],0.048,24,1)
# Crimped sleeves where the two leads leave the terminal.
for z, d in ((-0.254, 0.178), (-0.367, 0.205)):
    for y in (.906,.891):
        inside.line("ink", [(z,y,d),(z,y+0.007,d)],0.019,10,1)

# Same soft corner shade and packed output as the hall.
def enamel_maps(name, color, normal):
    """Embed a flat painted repeat and its rolled tangent-space return."""
    import bpy
    mat = model.mats[name]
    tree = mat.node_tree
    bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    for data, key in [(color, "Base Color"), (normal, "Normal")]:
        h, w = data.shape[:2]
        im = bpy.data.images.new(name + "-" + key, width=w, height=h, alpha=False)
        im.colorspace_settings.name = "Non-Color" if key == "Normal" else "sRGB"
        im.pixels.foreach_set(data.astype("float32").ravel())
        im.pack()
        tex = tree.nodes.new("ShaderNodeTexImage")
        tex.image = im
        source = tex.outputs["Color"]
        if key == "Normal":
            bump = tree.nodes.new("ShaderNodeNormalMap")
            tree.links.new(source, bump.inputs["Color"])
            source = bump.outputs["Normal"]
        else:
            bsdf.inputs[key].default_value = (1,1,1,1)
            tree.nodes.active = tex
        tree.links.new(source, bsdf.inputs[key])


def key_enamel():
    """Printed light edge, stamped recess, dark skirt and pressed normal."""
    import numpy as np
    y, x = (np.indices((64,64))+.5)/64
    edge = np.minimum(np.minimum(x,1-x),np.minimum(y,1-y))
    relief = np.clip((edge-.055)*13,0,1)*.62
    relief -= np.maximum(0,.15-((x-.5)**2+(y-.5)**2))
    gy,gx = np.gradient(relief)
    n = np.stack((-gx,-gy,np.ones_like(gx)),axis=-1)
    normals = np.ones((64,64,4))
    normals[:,:,:3] = .5+.5*n/np.linalg.norm(n,axis=-1,keepdims=True)
    ink = np.select([edge<.062,y>.86,x<.105,y<.13,x>.885],[.39,1.45,1.2,.57,.70],1)
    for name in ("keys","keycap"):
        color = np.ones_like(normals)
        color[:,:,:3] = ink[:,:,None]*np.array([int(HEX[name][i:i+2],16) for i in (0,2,4)])/255
        enamel_maps(name,color,normals)


def pipe_enamel():
    import numpy as np
    mesh = model.made["hatch"].data
    layer = mesh.uv_layers.active.data
    for poly in mesh.polygons:
        if mesh.materials[poly.material_index] != model.mats["enamel"]:
            continue
        for j in poly.loop_indices:
            x, z, y = mesh.vertices[mesh.loops[j].vertex_index].co
            centre = 2.394 + max(0, min(.069, (-x-2.849)*.164))
            turn = math.atan2(y-centre, z+4.408)/tau
            if turn < -.25 and poly.center.y < -4.408 and poly.center.z > centre:
                turn += 1
            layer[j].uv = ((x+4.05)/8, turn+.5)
    stripe = (np.arange(256)[:,None]+.5)/256 - .5
    field = np.ones((256,8,4))
    value = np.select([stripe<-.29, stripe<-.14, stripe<-.119,
                       stripe<.054, stripe<.082, stripe<.178], [.62,.89,.50,1.06,1.82,1.26],.7)
    field[:,:,:3] = value[:,:,None]*np.array([34,38,47])/255
    norm = np.ones_like(field)
    # Rolled paint ridge on each drawn border.
    lip = -.085*np.gradient(value,axis=0)
    norm[:,:,0] = .5
    norm[:,:,1] = .5+lip
    norm[:,:,2] = .5+.5*np.sqrt(1-4*lip*lip)
    enamel_maps("enamel",field,norm)


def corrugated_enamel():
    import numpy as np
    v = (np.arange(128)[:, None] + .5) / 128
    side = np.minimum(v, 1-v)
    # Flat cel, dark groove, single narrow reflected edge.
    shade = np.select([side < .102, v < .153, v > .835], [.19, 1.31, .74], 1.)
    for paint in ("bellows", "violet"):
        rgba = np.ones((128, 8, 4))
        rgba[:,:,:3] = np.clip(shade[:,:,None] * np.array([int(HEX[paint][k:k+2], 16)/255 for k in (0,2,4)]),0,1)
        tangent = np.ones_like(rgba)
        tilt = -.31 * np.sin(tau * v)
        tangent[:,:,0] = .5
        tangent[:,:,1] = .5 + .5*tilt
        tangent[:,:,2] = .5 + .5*np.sqrt(1-tilt*tilt)
        enamel_maps(paint, rgba, tangent)


def sliding_enamel():
    """Narrow pressed reveals and paired enamel returns on the two leaves."""
    import numpy as np
    for key, span, height in (("door_passage",1.29,2.32),("door_hall",1.68,2.04)):
        mesh = model.made[key].data
        uv = mesh.uv_layers.active.data
        for face in mesh.polygons:
            if mesh.materials[face.material_index] != model.mats["leaf"]:
                continue
            for loop in face.loop_indices:
                x, back, y = mesh.vertices[mesh.loops[loop].vertex_index].co
                u = (-back-PASSAGE)/span if key=="door_passage" else (x+.831)/span
                uv[loop].uv = (u+.5,y/height)
    y,x = (np.indices((512,256))+.5)/np.array([512,256])[:,None,None]
    edge = np.minimum(np.minimum(x,1-x)*256,np.minimum(y,1-y)*512)
    # Ink, narrow exposed primer, shaded reveal and reflected edge.
    band = np.minimum(abs(edge-13),abs(y*512-87))
    tone = np.select([band<.75,band<1.6,band<2.7,edge<4,edge<9],
                     [.39,.81,1.42,.62,1.15],1.)
    height = np.clip(band-1,0,2)*.32
    gy,gx = np.gradient(height)
    n = np.stack((-gx,-gy,np.ones_like(gx)),axis=-1)
    normal = np.ones((512,256,4))
    normal[:,:,:3] = .5+.5*n/np.linalg.norm(n,axis=-1,keepdims=True)
    color = np.ones_like(normal)
    color[:,:,:3] = tone[:,:,None]*np.array([int(HEX["leaf"][i:i+2],16) for i in (0,2,4)])/255
    enamel_maps("leaf",color,normal)


counts = model.finish()
sliding_enamel()
corrugated_enamel()
pipe_enamel()
key_enamel()
print(counts, sum(counts.values()), flush=True)
if sum(counts.values()) > 45000:
    raise ValueError(f"Hatch exceeds its triangle budget: {counts}")
print("HATCH", counts, sum(counts.values()), "of 45000", flush=True)
for ob in model.made.values():
    for each in ob.data.color_attributes["shade"].data:
        s = min(1.0, 0.62 + 0.38 * (each.color[0] - 0.3) / 0.7)
        each.color = (s, s, s, 1.0)
# Fade the paint at the bottom of the fixed throat to the dark lining.
# Positions here are in Blender axes after joining the fixed hardware.
static = model.made["hatch"].data
shade_data = static.color_attributes["shade"].data
for polygon in static.polygons:
    if static.materials[polygon.material_index] != model.mats["lock"]:
        continue
    if not -.291 < polygon.center.x - LEFT < -.155:
        continue
    for loop_id in polygon.loop_indices:
        x, back, y = static.vertices[static.loops[loop_id].vertex_index].co
        if abs(math.hypot(back+LOCK, y-cy)-1.08) > .0001:
            continue
        t = max(0.,min(1.,(.85-y)/.40))
        factor = t*t*(3-2*t)
        value = shade_data[loop_id].color[0]
        shade_data[loop_id].color = tuple(value*(1-factor*amount)
                                          for amount in (.89,.63,.6))+(1.,)
if __name__ != "preview":
    model.write(OUT)
