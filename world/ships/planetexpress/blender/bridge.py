"""Planet Express bridge, after the Planet Express ship (Futurama).
Build with Blender in factory startup. All dimensions in metres, +z toward the windscreen.
Frame numbers refer to refs/planetexpress/board.md. No glazing or scenery in the export.
"""

import os
import sys
from math import degrees, sin, cos, pi, radians
import bmesh
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, *[os.pardir] * 3, "droids"))
sys.dont_write_bytecode = True
import kit  # noqa: E402  shared Blender modelling kit from world/droids

OUT = os.path.abspath(os.path.join(HERE, "..", "bridge.glb"))
BUDGET = 45000
# 23 floor, upholstery and instrument cases. 21 wall and fittings, 24 hatch,
# 22 coving, 27 and 29 instruments. sRGB swatches.
HEX = dict(
    floor="425a50",
    wall="497454",
    fore="5ab880",
    green="32694e",
    deep="203f36",
    pale="7ac89b",
    overhead="335143",
    seam="16332c",
    ink="10181b",
    brass="5c5931",
    frame="334e5c",
    edge="557587",
    door="215566",
    triangle="94969c",
    dark="10232b",
    eye="606076",
    trim="989bad",
    ruby="84161d",
    lampEye="d6220c",
    lampHot="ffab53",
    fuse="586858",
    steel="41424a",
    pool="293e42",
    pipe="352f36",
    red="57151d",
    lampLong="cfdf60",
    lampBlue="63add3",
    lampGreen="72dd73",
    lampPink="292050",
    olive="9c833c",
    gold="c9aa50",
    hide="573d26",
    leather="786334",
    seat="524026",
    seatLight="927c49",
    crease="352518",
    desk="102829",
    lip="336165",
    face="325450",
    glass="64b9b0",
    screenCRT="201f49",
    screenOff="181a28",
    screenRadar="9c471c",
    screenDial="53a46d",
    screenLight="79d7e7",
    screenDeep="08394e",
    key="8b3440",
    yellow="dbbd59",
    blue="0c6087",
    orange="b86939",
    helm="393640",
    hood="504e56",
    panel="64646b",
    grip="222124",
    cable="601e26",
    light="d4d1ac",
)
HEX.update(
    quadrant="668185", drum="29282b", stripe="92212b", buttonRed="901532", buttonBlue="0b6086", buttonGold="dec964"
)


def linear(text):
    parts = [int(text[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts)


kit.reset()
model = kit.Model("bridge", {k: (linear(v), 0.8, 0.0) for k, v in HEX.items()}, dict(rays=24, reach=0.35, floor=0.0))
node = "bridge"
origin = Vector((0, 0, 0))
axes = Matrix.Identity(3)


def space(name="bridge", at=(0, 0, 0), yaw=0, pitch=0):
    """Draw in a fitting's own axes. Apply all placement before giving geometry to the kit."""
    global node, origin, axes
    node = name
    if name not in model.nodes:
        model.node(name)
    origin = Vector(at)
    axes = Matrix.Rotation(radians(yaw), 3, "Y") @ Matrix.Rotation(radians(pitch), 3, "X")


def put(m, bm, at=(0, 0, 0), tilt=0, turn=0, smooth=35):
    mat = axes @ Matrix.Rotation(radians(turn), 3, "Y") @ Matrix.Rotation(radians(tilt), 3, "X")
    offset = origin + axes @ Vector(at)
    for v in bm.verts:
        v.co = offset + mat @ v.co
    bm.normal_update()
    model.add(node, m, bm, smooth)


def box(m, p, w, h, d, b=0, t=0, a=0):
    if min(w, h, d) < 0.035:
        b = 0
    bm = kit.box(w, h, d, bevel=b)
    # Omit the buried backs of the instrument inlays.
    if not b and node == "bridge" and origin.y > 0.78 and t == 0 and p[1] <= 0.07:
        bm.normal_update()
        for f in list(bm.faces):
            if (p[1] == 0 and d > h and f.normal.y < -0.99) or (p[2] < 0 and p[1] != 0 and f.normal.z > 0.99):
                bm.faces.remove(f)
    put(m, bm, p, t, a)


def tube(m, points, r, n=8, k=1):
    if r < 0.021:
        n = min(n, 4)
        k = min(k, 2)
    put(m, kit.tube(points, r, n, k))


def ball(m, p, r, s=(1, 1, 1), n=10):
    if r < 0.055:
        n = min(n, 6)
    put(m, kit.ball(r, segments=n, rings=max(4, n // 2), squash=s), p)


def seq(a, b, n):
    return [a + (b - a) * i / n for i in range(n + 1)]


def skin(m, rows, caps=True, cycle=True, reverse=False, smooth=35):
    """Loft arbitrary cross sections. Open bands use the order of their section and path."""
    bm = bmesh.new()
    rings = [[bm.verts.new(p) for p in row] for row in rows]
    for lo, hi in zip(rings, rings[1:]):
        for j in range(len(lo) if cycle else len(lo) - 1):
            bm.faces.new([lo[j - 1], lo[j], hi[j], hi[j - 1]] if cycle else [lo[j], lo[j + 1], hi[j + 1], hi[j]])
    if caps:
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    elif reverse:
        for f in bm.faces:
            f.normal_flip()
    put(m, bm, smooth=smooth)


def slab(m, points, d, pos, plane="xy"):
    def point(u, v, s):
        if plane == "xy":
            return u, v, s
        if plane == "xz":
            return u, s, v
        return s, v, u

    skin(m, [[point(u, v, w) for u, v in points] for w in (pos - d / 2, pos + d / 2)])


def rounded(x, y, w, h, r, n=None):
    if n is None:
        n = 1 if r < 0.045 else 2
    return [
        (x + sx * (w / 2 - r) + r * cos(a), y + sy * (h / 2 - r) + r * sin(a))
        for j, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1)))
        for a in seq(j * pi / 2, (j + 1) * pi / 2, n)
    ]


def pad(m, p, w, h, d, r, plane="xy"):
    x, y, z = p
    if plane == "xy":
        slab(m, rounded(x, y, w, h, r), d, z)
    elif plane == "xz":
        slab(m, rounded(x, z, w, d, r), h, y, "xz")
    else:
        slab(m, rounded(z, y, d, h, r), w, x, "zy")


def pillow(material, at, w, h, d, radius, roll, plane="xy", steps=2):
    # Quarter-round returns tangent to the face and side.
    x, y, z = at
    rows = []
    for sign, angles in ((-1, seq(pi / 2, 0, 2)), (1, seq(0, pi / 2, 2))):
        for a in angles:
            b = roll * (1 - cos(a))
            row = rounded(0, 0, w - 2 * b, h - 2 * b, radius - b, steps)
            off = sign * (d / 2 - roll + roll * sin(a))
            if plane == "xy":
                rows.append([(x + u, y + v, z + off) for u, v in row])
            elif plane == "zy":
                rows.append([(x + off, y + v, z + u) for u, v in row])
            else:
                rows.append([(x + u, y + off, z + v) for u, v in row])
    skin(material, rows, smooth=62)


def disc(m, p, r, h, axis="y", n=10, top=None):
    # Preserve the explicit higher resolution of the close controls.
    if n < 12 and r < 0.013:
        n = min(n, 4)
    elif n < 12 and r < 0.021:
        n = min(n, 5)
    elif n < 12 and r < 0.049:
        n = min(n, 6)
    elif n < 12 and r < 0.095:
        n = min(n, 10)
    x, y, z = p

    def pt(a, b, t):
        if axis == "y":
            return x + a, y + t, z + b
        if axis == "x":
            return x + t, y + a, z + b
        return x + a, y + b, z + t

    skin(
        m,
        [
            [pt(s * cos(i * 2 * pi / n), s * sin(i * 2 * pi / n), v) for i in range(n)]
            for s, v in ((r, -h / 2), (r if top is None else top, h / 2))
        ],
    )


# The room is straight aft of the side stations. In front it sweeps round
# a half circle. The forward pane extends uninterrupted between +/- 48 degrees.
R, Z, H = 3.50, 3.75, 2.76
LOW, HIGH = 0.89, 2.39


def bow(a, r=R):
    return sin(radians(a)) * r, Z + cos(radians(a)) * r


def arc(m, start, end, profile, n=18):
    skin(m, [[(x, y, z) for r, y in profile for x, z in [bow(a, r)]] for a in seq(start, end, n)])


space()
outline = [(-R, 0), (R, 0)] + [bow(a) for a in seq(90, -90, 48)]
slab("floor", outline, 0.05, -0.025, "xz")
slab("overhead", outline, 0.05, H + 0.025, "xz")


# Aft bulkhead follows the door arch, leaving a through opening.
def arch(r):
    return [(r * sin(a), 1.77 + r * cos(a)) for a in seq(-pi / 2, pi / 2, 36)]


# Moving leaves stow inside the 100 mm pocket. The actual threshold stays on z=0.
bulkhead = [(-R, 0), (-0.59, 0)] + arch(0.59) + [(0.59, 0), (R, 0), (R, H), (-R, H)]
slab("wall", bulkhead, 0.014, -0.007)
slab("wall", bulkhead, 0.010, -0.095)
for s in (-1, 1):
    leaf = [(0, 0), (0.59 * s, 0)] + [(s * x, y) for x, y in arch(0.59)[:17:-1]]
    space("door_" + ("port" if s > 0 else "stbd"))
    slab("door", leaf, 0.055, -0.055)
    box("ink", (s * 0.003, 1.179, -0.027), 0.006, 2.358, 0.002)
    # Split the rim with the blue leaves, including the centre shadow.
    slab(
        "ink",
        [
            (0.003 * s, 1.556),
            (0.015 * s, 1.562),
            (0.108 * s, 1.721),
            (0.106 * s, 1.744),
            (0.092 * s, 1.75),
            (0.004 * s, 1.773),
        ],
        0.01,
        -0.021,
    )
    slab("triangle", [(0.005 * s, 1.578), (0.099 * s, 1.733), (0.005 * s, 1.76)], 0.007, -0.012)
space()
for j in range(5):
    a, b = radians(-86 + 36 * j), radians(-58 + 36 * j)
    tube("dark", [(0.697 * sin(t), 1.77 + 0.697 * cos(t), 0.111) for t in seq(a, b, 6)], 0.008, 5)
for side in (-1, 1):
    for k in range(4):
        box("dark", (side * 0.697, 0.207 + k * 0.435, 0.112), 0.015, 0.30, 0.006)
        box("edge", (side * 0.710, 0.207 + k * 0.435, 0.112), 0.008, 0.30, 0.006)
    box("seam", (side * 0.975, H / 2, 0.004), 0.008, H, 0.008)
    box("wall", (side * 1.001, H / 2, 0.01), 0.042, H, 0.019)
    for y in seq(0.10, 2.64, 7):
        disc("seam", (side * 1.028, y, 0.013), 0.011, 0.012, "z", 4)
        disc("pale", (side * 1.028, y + 0.003, 0.020), 0.005, 0.004, "z", 6)
jamb = [(-0.79, 0)] + arch(0.79) + [(0.79, 0), (0.59, 0)] + arch(0.59)[::-1] + [(-0.59, 0)]
slab("frame", jamb, 0.145, 0.038)
for r, colour in ((0.599, "ink"), (0.611, "edge"), (0.782, "seam")):
    tube(colour, [(r * sin(a), 1.77 + r * cos(a), 0.111) for a in seq(-pi / 2, pi / 2, 28)], 0.005, 4)
    for side in (-1, 1):
        box(colour, (side * r, 0.885, 0.112), 0.009, 1.77, 0.005)
for s in (-1, 1):
    box("deep", (s * 2.045, 0.032, 0.022), 2.91, 0.064, 0.045)
    box("wall", (s * R, H / 2, 0.94), 0.1, H, 1.88)
    box("deep", (s * (R - 0.05), 0.07, Z / 2), 0.055, 0.14, Z)
    # Side window apertures below the long lamps.
    box("wall", (s * (R - 0.055), 1.58, 0.96), 0.02, 1.61, 1.92)
    box("fore", (s * (R - 0.055), 0.45, Z / 2), 0.04, 0.90, Z)
    box("green", (s * (R - 0.055), 2.565, Z / 2), 0.04, 0.39, Z)
    box("brass", (s * (R - 0.094), 0.9, 2.81), 0.13, 0.09, 1.88)
    box("brass", (s * (R - 0.094), 2.35, 2.81), 0.13, 0.09, 1.88)
    box("brass", (s * (R - 0.094), 1.62, 1.92), 0.13, 1.49, 0.16)
    box("green", (s * (R - 0.202), 2.354, 2.823), 0.35, 0.065, 1.852)
    box("seam", (s * (R - 0.144), 2.281, 2.854), 0.018, 0.024, 1.773)
    box("edge", (s * (R - 0.175), 0.962, 2.826), 0.028, 0.025, 1.756)
    slab(
        "green",
        [(s * u, y) for u, y in [(2.88, 2.76), (2.88, 2.39), (3.153, 2.21), (3.49, 2.29), (3.49, 2.76)]],
        3.96,
        1.98,
    )
    tube("deep", [(s * 2.915, 2.485, 0.38), (s * 2.915, 2.485, 3.70)], 0.12, 12)
    tube("lampLong", [(s * 2.88, 2.46, 0.50), (s * 2.88, 2.46, 3.60)], 0.104, 16)
    for z in (0.505, 3.594):
        ball("lampLong", (s * 2.88, 2.46, z), 0.104, (1, 1, 0.77), 10)
arc("fore", -90, 90, [(3.46, 0), (3.46, 0.91), (3.55, 0.91), (3.55, 0)], 36)
arc("brass", -90, 90, [(3.39, LOW), (3.39, LOW + 0.055), (3.57, LOW + 0.055), (3.57, LOW)], 48)
arc("green", -90, 90, [(3.305, 2.23), (3.305, 2.408), (3.54, 2.408), (3.54, 2.23)], 48)
arc("brass", -90, 90, [(3.30, 2.174), (3.30, 2.234), (3.49, 2.234), (3.49, 2.174)], 40)
arc("seam", -90, 90, [(3.29, 2.219), (3.29, 2.23), (3.32, 2.23), (3.32, 2.219)], 40)

arc("green", -90, 90, [(3.31, HIGH), (3.31, 2.52), (3.55, H), (3.55, HIGH)], 48)
arc("overhead", -90, 90, [(0.001, 2.52), (0.001, H - 0.006), (3.53, H - 0.006), (3.35, 2.52)], 40)
# A single swept band serves both 22 and 28.
arc("pale", -90, 90, [(3.244, 0.882), (3.244, 0.919), (3.409, 0.919), (3.409, 0.882)], 40)
arc("seam", -90, 90, [(3.24, 0.875), (3.24, 0.885), (3.29, 0.885), (3.29, 0.875)], 40)

for a in (-90, -68, -48, 48, 68, 90):
    x, z = bow(a, 3.46)
    p = [(0.078, 0.915), (0.078, 2.14), (0.083, 2.199), (0.099, 2.247), (0.124, 2.285), (0.18, 2.325), (0.18, 2.36)]
    space("bridge", (x, 0, z), a)
    slab("brass", [(sign * u, h) for sign, pts in ((1, p), (-1, p[::-1])) for u, h in pts], 0.18, 0)
    space()
    for k in (-1, 1):
        xx, zz = bow(a + k * 1.12, 3.37)
        box("seam", (xx, 1.618, zz), 0.009, 1.30, 0.025, a=a)


# 22/28. Short cells follow concentric arcs on the underside of the visor.
# The end cells have semicircular tips. A dark outline runs between cells.
def diffuser(a, length, width, y, m):
    radius = width / 2
    # Sample both long edges on the same angular grid. This retains a round
    # visor even at the steep upward angle of 28.
    half_arc = length / 2 - radius
    points = []
    for sign, start in ((1, -pi / 2), (-1, pi / 2)):
        for t in seq(start, start + pi, 8):
            points.append((sign * half_arc + radius * cos(t), 2.87 + radius * sin(t)))
        for u in seq(half_arc, -half_arc, 8)[1:-1]:
            points.append((sign * u, 2.87 + sign * radius))
    rows = []
    for h in (y, y + 0.062):
        rows.append([(x, h, z) for u, r in points for x, z in [bow(a + degrees(u / 2.87), r)]])
    skin(m, rows)


for a in range(-84, 85, 28):
    diffuser(a, 1.369, 0.464, 2.466, "ink")
    diffuser(a, 1.341, 0.423, 2.455, "lampBlue")
    for j in range(-3, 4):
        t = a + j * 3.56
        x, z = bow(t, 2.87)
        box("deep", (x, 2.45, z), 0.009, 0.009, 0.426, a=t)
    x, z = bow(a, 2.201)
    disc("seam", (x, 2.51, z), 0.153, 0.065, n=24)
    disc("lampGreen", (x, 2.472, z), 0.139, 0.018, n=24)
    disc("yellow", (x, 2.461, z), 0.093, 0.01, n=20)
    disc("lampGreen", (x, 2.451, z), 0.047, 0.011, n=16)

for s in (-1, 1):
    space()
    # Step the coffer up toward the flanking conduit bays.
    slab(
        "green",
        [(s * u, h) for u, h in [(0, 2.3), (1.412, 2.3), (1.69, 2.56), (1.69, 2.76), (0, 2.76)]],
        2.658,
        2.253,
    )
    # Fitted panel borders with a highlight on the inside of the rebate.
    for z, length in ((1.554, 1.18), (2.857, 1.412)):
        if s > 0:
            pad("green", (0, 2.292, z), 2.726, 0.022, length, 0.055, "xz")
            pad("seam", (0, 2.276, z), 2.61, 0.019, length - 0.104, 0.047, "xz")
            pad("overhead", (0, 2.265, z), 2.573, 0.017, length - 0.142, 0.036, "xz")
        for x in (s * 1.37, s * 1.399):
            box("deep", (x, 2.293, z), 0.009, 0.014, length)
    box("green", (s * 2.121, 2.694, 2.48), 0.875, 0.131, 4.83)
    box("seam", (s * 1.76, 2.619, 2.49), 0.045, 0.021, 4.854)
    for z in (1.554, 2.655, 3.238):
        tube(
            "gold",
            [(s * 1.831, 2.621, z - 0.079), (s * 1.831, 2.561, z), (s * 1.831, 2.621, z + 0.079)],
            0.014,
            4,
            1,
        )
    # Rim lamps are set into both flanking strips.
    tube("deep", [(s * 2.15, 2.608, 1.55), (s * 2.15, 2.608, 4.73)], 0.119, 8)
    tube("lampLong", [(s * 2.15, 2.565, 1.64), (s * 2.15, 2.565, 4.66)], 0.105, 16)
    # Keep both monitor faces in the wide 23 shot while clearing the centre of 22.
    mount = (0.487, 2.147, 2.58) if s > 0 else (-1.394, 1.663, 3.19)
    x, y, z = mount
    space("bridge", mount)
    axes *= 0.82
    pillow("dark", (0, 0.043, 0.27), 0.534, 0.452, 0.48, 0.088, 0.062)
    pillow("lip", (0, 0, 0), 0.587, 0.405, 0.17, 0.081, 0.041, steps=3)
    pad("ink", (0, 0, -0.093), 0.504, 0.334, 0.027, 0.066)
    space("screen_over_" + ("port" if s > 0 else "stbd"), mount)
    axes *= 0.82
    pad("screenOff", (0, 0, -0.111), 0.45, 0.288, 0.025, 0.063)
    for u in (-0.116, -0.092):
        slab("glass", [(u, 0.049), (u + 0.005, 0.052),
                       (u - 0.039, -0.014), (u - 0.045, -0.017)], 0.002, -0.125)
    space()
    top = 2.328
    box("pipe", (x, (top + y + 0.19) / 2, z + 0.20), 0.194, top - y - 0.19, 0.173, 0.03)
    for q in (-0.085, 0.085):
        box("pipe", (x + q, y + 0.218, z + 0.296), 0.018, 0.155, 0.059)
        box("edge", (x + q, y + 0.218, z + 0.333), 0.008, 0.115, 0.025)
    space("bridge", mount)
    axes *= 0.82
    box("pipe", (0, 0.288, 0.25), 0.394, 0.11, 0.31, 0.01)
    # Separate vents and the pair of return screws on top of each case.
    for q in (-0.212, 0.212):
        disc("edge", (q, 0.254, 0.043), 0.019, 0.024, n=8)
    for i in range(5):
        box("steel", (-0.19 + i * 0.095, 0.235, 0.004), 0.082, 0.066, 0.067)
    space("bridge", (-0.438, 1.756, 3.144))
    axes *= 0.82
    box("pipe", (s * 0.19, 0.361, 0.105), 0.10, 0.476, 0.082)
    slab("deep", [(s * 0.023, 0.19), (s * 0.357, 0.19), (s * 0.19, 0.02)], 0.080, 0.068)
    slab("lampPink", [(s * 0.06, 0.169), (s * 0.32, 0.169), (s * 0.19, 0.047)], 0.048, 0.024)

space()
box("green", (0, 2.321, 3.635), 3.108, 0.214, 0.251, 0.014)
for side in (-1, 1):
    x = side * 0.875
    pad("seam", (x, 2.295, 3.536), 0.254, 0.17, 0.04, 0.017)
    box("pool", (x, 2.295, 3.509), 0.207, 0.143, 0.021)
    for k in range(3):
        box("blue", (x + 0.064 * (k - 1), 2.295, 3.493), 0.057, 0.11, 0.016)
    for z in (0.985, 2.119, 3.505):
        box("seam", (side * 1.302, 2.252, z), 0.533, 0.008, 0.011)
        box("green", (side * 1.302, 2.251, z + 0.017), 0.533, 0.011, 0.014)
# Eye tower and breaker cabinet
space()
# The slender cabinet edge, lever and push switch in the far left of 24.
pad("deep", (-1.62, 1, 0.20), 0.832, 1.994, 0.391, 0.054)
pad("face", (-1.62, 1, 0.41), 0.76, 1.90, 0.047, 0.031)
tube("grip", [(-1.24, 1.27, 0.21), (-1.049, 1.366, 0.21)], 0.017, 7)
tube("green", [(-1.145, 1.317, 0.21), (-1.046, 1.368, 0.21)], 0.029, 8)
disc("pipe", (-1.206, 1.212, 0.21), 0.033, 0.052, "x", 8)
disc("ruby", (-1.173, 1.212, 0.210), 0.023, 0.035, "x", 8)
for h in (0.457, 0.629, 0.807, 0.996):
    disc("steel", (-1.195, h, 0.247), 0.014, 0.021, "x", 6)
space("bridge", (0.128, -0.021, 0))
axes[2][2] = 0.545
pad("trim", (1.342, 1.260, 0.136), 0.244, 0.803, 0.272, 0.023)
pad("steel", (1.342, 1.260, 0.271), 0.219, 0.776, 0.026, 0.013)
pad("eye", (1.342, 1.260, 0.286), 0.203, 0.737, 0.032, 0.018)
disc("ink", (1.342, 1.274, 0.312), 0.094, 0.042, "z", 28)
ball("ruby", (1.342, 1.274, 0.33), 0.073, (1, 1, 0.56), 24)
disc("lampEye", (1.342, 1.274, 0.371), 0.034, 0.015, "z")

box("edge", (1.34, 1.078, 0.307), 0.226, 0.011, 0.008)
box("steel", (1.34, 1.062, 0.307), 0.226, 0.019, 0.008)
pad("pipe", (1.34, 0.96, 0.309), 0.24, 0.093, 0.012, 0.012)
for x in (1.27, 1.34, 1.41):
    disc("ink", (x, 0.96, 0.324), 0.016, 0.022, "z", 8)
    disc("lampGreen" if x == 1.34 else "light", (x, 0.96, 0.337), 0.009, 0.006, "z", 6)
box("trim", (1.34, 1.563, 0.314), 0.168, 0.036, 0.011)
box("steel", (1.34, 1.574, 0.321), 0.155, 0.007, 0.004)
box("trim", (1.34, 0.774, 0.249), 0.32, 0.098, 0.063)
for j in range(6):
    box("pool", (1.261 + 0.03 * j, 0.774, 0.285), 0.016, 0.042, 0.011)
ball("lampHot", (1.354, 1.289, 0.387), 0.012, n=8)
space("bridge", (0.486, 0.166, 0))
pad("fuse", (2.49, 1.24, 0.105), 0.54, 0.68, 0.20, 0.04)
pad("deep", (2.49, 1.24, 0.207), 0.456, 0.62, 0.018, 0.022)
pad("fuse", (2.49, 1.24, 0.22), 0.420, 0.58, 0.019, 0.02)
disc("pipe", (2.257, 1.24, 0.238), 0.036, 0.024, "z")
for x in (2.777, 2.977):
    tube("pipe", [(x, 1.56, 0.10), (x, H - origin.y, 0.10)], 0.032)
space()
for y in (1.236, 1.554):
    for x in seq(3.028, 3.30, 6):
        disc("steel", (x, y, 0.10), 0.061, 0.021, "x", 6)
    tube("pipe", [(3.037, y, 0.10), (3.35, y, 0.10), (3.36, y, 0.66)], 0.057, 6, 2)
    # Rounded bottle shoulders, twin steel saddles and shared feed.
    skin(
        "red",
        [
            [(3.31 + r * cos(a), y + 0.296 + r * sin(a), z) for a in seq(0, 2 * pi, 12)[:-1]]
            for z, r in (
                (0.59, 0.073),
                (0.608, 0.109),
                (0.654, 0.123),
                (1.385, 0.123),
                (1.433, 0.11),
                (1.46, 0.068),
            )
        ],
    )
    disc("ink", (3.31, y + 0.296, 1.46), 0.052, 0.059, "z")
    tube(
        "steel",
        [(3.31, y + 0.296, 1.487), (3.25, y + 0.296, 1.51), (3.25, 1.617, 1.51), (3.25, 1.617, 1.61)],
        0.022,
        8,
        3,
    )
    for z in (0.80, 1.28):
        tube(
            "steel",
            [(3.415, y + 0.105, z), (3.19, y + 0.12, z), (3.19, y + 0.473, z), (3.415, y + 0.48, z)],
            0.015,
            4,
            1,
        )
        disc("steel", (3.31, y + 0.296, z), 0.128, 0.036, "z")
ball("eye", (3.25, 1.617, 1.62), 0.048)
tube("pipe", [(3.25, 1.617, 1.62), (3.16, 1.617, 1.62)], 0.019)
disc("blue", (3.15, 1.617, 1.62), 0.041, 0.056, "x", 8)
for x in (2.777, 2.977):
    disc("pipe", (x, 1.61, 0.10), 0.047, 0.046)
for side in (-1, 1):
    tube(
        "pipe",
        [
            (side * 2.624, 2.63, 4.88),
            (side * 2.71, 2.4, 4.93),
            (side * 2.83, 1.7, 5.076),
            (side * 2.866, 1.088, 5.207),
        ],
        0.071,
        8,
        4,
    )
    tube(
        "cable",
        [
            (side * 2.518, 2.63, 4.891),
            (side * 2.636, 2.18, 4.981),
            (side * 2.737, 1.64, 5.111),
            (side * 2.81, 1.089, 5.203),
        ],
        0.031,
        7,
        3,
    )
    for j in range(9):
        t = j / 8
        disc("pipe", (side * (2.866 - 0.24 * t), 1.21 + 1.32 * t, 5.207 - 0.307 * t), 0.081, 0.013, n=7)
    disc("red", (side * 2.837, 1.107, 5.198), 0.101, 0.101)
    box("deep", (side * 3.31, 2.326, 2.264), 0.211, 0.155, 0.115)
    for j in range(2):
        tube("yellow", [(side * (3.29 + 0.055 * j), 2.38, 2.264), (side * (3.29 + 0.055 * j), 1.94, 2.264)], 0.009, 6)
    pillow("red", (side * 3.307, 1.836, 2.264), 0.307, 0.256, 0.191, 0.088, 0.047, "zy")
    disc("fuse", (side * 3.204, 1.836, 2.264), 0.126, 0.054, "x", 12)
    disc("lampGreen", (side * 3.166, 1.836, 2.264), 0.094, 0.047, "x", 18)
    disc("fuse", (side * 3.276, 1.783, 2.416), 0.05, 0.033, "z", 8)
space()
arc("red", -31, 31, [(3.235, 0.421), (3.235, 0.47), (3.284, 0.47), (3.284, 0.421)], 20)
for a in range(-30, 31, 10):
    x, z = bow(a, 3.365)
    box("steel", (x, 0.446, z), 0.038, 0.05, 0.202, a=a)
    x, z = bow(a, 3.444)
    box("frame", (x, 0.446, z), 0.096, 0.14, 0.02, 0.008, a=a)
arc("seam", -27, 27, [(3.413, 0.118), (3.413, 0.16), (3.469, 0.16), (3.469, 0.118)], 18)
arc("green", -27, 27, [(3.413, 0.16), (3.413, 0.189), (3.469, 0.189), (3.469, 0.16)], 18)
# A low padded brow follows the lit sill across the centre of the bow.
arc("fore", -36, 36, [(2.775, 0.838), (2.775, 0.951), (3.328, 0.951), (3.328, 0.838)], 24)
arc("pale", -36, 36, [(2.769, 0.927), (2.769, 0.945), (2.784, 0.945), (2.784, 0.927)], 24)
arc("seam", -36, 36, [(2.771, 0.84), (2.771, 0.854), (2.81, 0.854), (2.81, 0.84)], 24)
for n in (-1, 0, 1):
    x, z = bow(12 * n, 2.613)
    space("bridge", (x, -0.042, z), 12 * n)
    pad("seat", (0, 0.47, 0), 0.625, 0.806, 0.15, 0.065)
    pad("seatLight", (0, 0.799, -0.007), 0.59, 0.186, 0.16, 0.061)
    pad("leather", (0, 0.467, -0.034), 0.58, 0.73, 0.128, 0.053)
space()
# Helm and seats
space()
for x, z, w, d in [
    (-0.864, 3.024, 0.084, 0.027),
    (-0.974, 3.186, 0.029, 0.014),
    (-1.447, 2.794, 0.016, 0.006),
    (-1.48, 4.81, 0.031, 0.012),
    (1.154, 4.754, 0.037, 0.016),
    (0.11, 5.196, 0.025, 0.009),
]:
    shape = [
        (x + w * u, z + d * v)
        for u, v in [
            (-1, 0.4),
            (-0.83, -0.287),
            (-0.26, -0.70),
            (0, -1),
            (0.53, -0.57),
            (0.859, -0.53),
            (1, 0.44),
            (0.314, 0.91),
            (-0.104, 0.75),
        ]
    ]
    slab("deep", shape, 0.003, 0.002, "xz")
    slab(
        "gold" if w > 0.055 else "pale",
        [(x + (u - x) * 0.77, z + (v - z) * 0.75) for u, v in shape],
        0.002,
        0.004,
        "xz",
    )
CZ = 2.94
HZ = 4.073
# Fry's port bucket faces the radar desk ahead of the helm (21, 23, 25).
PORT_STATION = (1.66, 0, 4.49)
PORT_SEAT = (1.66, 0, 4.506)
DESK_YAW = 44
PORT_SWIVEL = 15


def pedestal(tall):
    disc("ink", (0, 0.022, 0), 0.226 if tall else 0.203, 0.044, n=24)
    disc("steel" if tall else "dark", (0, 0.094, 0), 0.218 if tall else 0.195, 0.12, n=24, top=0.114)
    disc("red" if tall else "lip", (0, 0.242, 0), 0.079 if tall else 0.073, 0.226, n=16)


# 23. Curved wings and a rolled rim following the same waisted outline.
space("chair", (0.119, 0, CZ))
axes[0][0] = 0.805
pedestal(True)
levels = [
    (0.302, 0.164),
    (0.307, 0.215),
    (0.319, 0.268),
    (0.344, 0.315),
    (0.391, 0.352),
    (0.474, 0.371),
    (0.545, 0.360),
    (0.648, 0.33),
    (0.724, 0.301),
    (0.791, 0.296),
    (0.885, 0.308),
    (1.017, 0.362),
    (1.106, 0.382),
    (1.179, 0.39),
    (1.237, 0.386),
    (1.278, 0.377),
    (1.315, 0.360),
    (1.344, 0.333),
    (1.365, 0.301),
    (1.378, 0.264),
    (1.384, 0.209),
    (1.385, 0.115),
]


def wing(inset, z):
    return [
        (
            sign * (w - inset),
            y + inset * max(-1, min(1, (0.85 - y) * 3)),
            z - 0.087 * (y - 0.36) + 0.023 * (w / 0.39) ** 2,
        )
        for sign, pairs in ((1, levels), (-1, levels[::-1]))
        for y, w in pairs
    ]


skin(
    "olive",
    [
        wing(b, z)
        for b, z in (
            (0.058, -0.313),
            (0.032, -0.309),
            (0.013, -0.296),
            (0.003, -0.278),
            (0, -0.255),
            (0, -0.154),
            (0.005, -0.134),
            (0.022, -0.116),
            (0.05, -0.107),
        )
    ],
    smooth=68,
)
skin("crease", [wing(0.048, -0.315), wing(0.044, -0.315)], False)
pillow("olive", (0, 0.434, 0.124), 0.769, 0.654, 0.236, 0.114, 0.082, "xz")
pillow("leather", (0, 0.543, 0.112), 0.607, 0.584, 0.102, 0.078, 0.043, "xz")
# Five cushions on a common recessed welt.
outline = [
    (0.448, 0.041),
    (0.46, 0.078),
    (0.494, 0.104),
    (0.613, 0.141),
    (0.745, 0.169),
    (0.95, 0.19),
    (1.103, 0.194),
    (1.172, 0.185),
    (1.208, 0.155),
    (1.222, 0.108),
]
skin(
    "crease",
    [
        [
            (sign * w, y, z - 0.087 * (y - 0.36))
            for sign, points in ((1, outline), (-1, outline[::-1]))
            for y, w in points
        ]
        for z in (-0.346, -0.298)
    ],
)
for j, w in enumerate((0.189, 0.251, 0.306, 0.348, 0.356)):
    y = 0.545 + 0.147 * j
    z = -0.332 - 0.087 * (y - 0.36)
    pillow("hide", (0, y, z), w, 0.15, 0.056, 0.042, 0.022, steps=4)
    pillow("hide", (0, y + 0.058, z + 0.225), w + 0.122, 0.16, 0.117, 0.072, 0.043, steps=2)
pillow("crease", (0, 1.348, -0.236), 0.388, 0.122, 0.26, 0.057, 0.023)
pillow("olive", (0, 1.387, -0.237), 0.427, 0.209, 0.314, 0.091, 0.046, steps=4)
for s in (-1, 1):
    space("chair", (0.119, 0, CZ))
    axes[0][0] = 0.805
    contour = [
        (-0.21, 0.346),
        (0.096, 0.317),
        (0.266, 0.32),
        (0.384, 0.35),
        (0.451, 0.398),
        (0.509, 0.486),
        (0.552, 0.607),
        (0.558, 0.682),
        (0.551, 0.716),
        (0.532, 0.73),
        (0.467, 0.729),
        (0.215, 0.706),
        (0.082, 0.706),
        (0.018, 0.721),
        (-0.013, 0.751),
        (-0.018, 0.832),
        (-0.004, 0.981),
        (-0.033, 1.125),
        (-0.085, 1.215),
        (-0.151, 1.242),
        (-0.214, 1.162),
        (-0.246, 0.88),
        (-0.237, 0.605),
    ]
    rows = []
    for dx, b in ((-0.069, 0.026), (-0.063, 0.009), (-0.047, 0), (0.045, 0), (0.062, 0.008), (0.069, 0.027)):
        rows.append(
            [
                (s * (0.334 + dx + 0.016 * cos((y - 0.4) * 6)), y + b * (0.63 - y) * 4, z + b * (0.1 - z) * 2.4)
                for z, y in contour
            ]
        )
    skin("olive", rows, smooth=60)
    tube("crease", [(s * 0.403, y, z) for z, y in contour[8:20]], 0.004, 4)
    pad("crease", (s * 0.345, 0.723, 0.334), 0.114, 0.034, 0.312, 0.041, "xz")

    for k, m in enumerate(["yellow", "key", "yellow"]):
        disc(m, (s * 0.345, 0.746, 0.234 + 0.101 * k), 0.026, 0.02, n=9)
    seat = "seat_port" if s > 0 else "seat_stbd"
    station = PORT_SEAT if s > 0 else (-2.02, 0, 3.81)
    swivel = PORT_SWIVEL if s > 0 else -65
    rise = 1.166 if s > 0 else 0.975
    space(seat, station, swivel)
    axes[1][1] = rise
    axes[2] *= 1.0 if s > 0 else 0.81
    pedestal(False)

    # Sweep rounded edge loops around the dog-leg and the toe of the bucket.
    profile = [
        (-0.26, 0.274),
        (0.22, 0.274),
        (0.30, 0.293),
        (0.356, 0.333),
        (0.396, 0.395),
        (0.419, 0.453),
        (0.419, 0.484),
        (0.399, 0.503),
        (0.345, 0.51),
        (0.061, 0.491),
        (0.028, 0.523),
        (-0.077, 0.811),
        (-0.082, 0.861),
        (-0.013, 1.094),
        (-0.012, 1.135),
        (-0.034, 1.168),
        (-0.081, 1.183),
        (-0.242, 1.183),
        (-0.289, 1.172),
        (-0.32, 1.14),
        (-0.398, 0.869),
        (-0.397, 0.803),
        (-0.339, 0.36),
        (-0.32, 0.304),
    ]

    if s > 0:
        # In profile (21) the back falls almost straight to the seat pan.
        profile[0] = (-0.249, 0.143)
        profile[1] = (0.22, 0.143)
        profile[14:19] = [
            (-0.012, 1.095), (-0.034, 1.126), (-0.081, 1.148), (-0.242, 1.148), (-0.289, 1.14)
        ]
        profile[19:24] = [
            (-0.31, 1.113), (-0.336, 0.869), (-0.336, 0.803), (-0.281, 0.245), (-0.268, 0.153)
        ]

    def bucket(x, b):
        return [(x, y + b * (0.731 - y) * 2.1, z + b * (-0.155 - z) * 2.4) for z, y in profile]

    skin(
        "seat",
        [
            bucket(sx * width, b)
            for sx, shape in ((-1, 1), (1, -1))
            for width, b in [(0.264, 0.052), (0.257, 0.021), (0.238, 0.004), (0.205, 0)][::shape]
        ],
        smooth=64,
    )
    pillow("seatLight", (0, 1.195, -0.157), 0.324, 0.141, 0.206, 0.063, 0.042)
    pillow("leather", (0, 0.501, 0.153), 0.452, 0.488, 0.079, 0.066, 0.028, "xz", 3)
    for y, z, angle in ((0.694, -0.028, -17), (0.995, -0.017, 15)):
        space(seat, station, swivel)
        axes[1][1] = rise
        axes[2] *= 1.0 if s > 0 else 0.81
        origin.y = y * rise
        origin += axes @ Vector((0, 0, z))
        axes = axes @ Matrix.Rotation(radians(angle), 3, "X")
        pillow("leather", (0, 0, 0), 0.459, 0.31, 0.113, 0.065, 0.039)
    space(seat, station, swivel)
    axes[1][1] = rise
    axes[2] *= 1.0 if s > 0 else 0.81
    # Rolled edge at the head cushion and the metal slot liners from 23.
    tube("crease", [(-0.148, 1.162, -0.245), (0, 1.157, -0.251), (0.148, 1.162, -0.245)], 0.005, 4, 2)
    for side in ((1,) if s > 0 else (-1, 1)):
        for z, y, turn in [(-0.15, 1.017, 15), (-0.183, 0.69, -12), (-0.134, 0.442, -28), (0.187, 0.38, 89)]:
            put("crease", kit.box(0.012, 0.157, 0.043, bevel=0), (side * 0.264, y, z), turn)
            box("seatLight", (side * 0.271, y, z), 0.004, 0.131, 0.023, 0, turn)
        tube("crease", [(side * 0.264, y, z) for z, y in profile[7:19]], 0.005, 4)
    if s > 0:
        tube("crease", [(-0.264, y, z) for z, y in profile[8:19]], 0.006, 4)
    for j in range(3) if s > 0 else ():
        y = 0.525 + j * 0.197
        z = -0.332 if j == 1 else -0.305
        skin(
            "hide",
            [
                [(x, v, z + dz + (v - y) * slope) for x, v in rounded(0, y, 0.404 - b, 0.187 - b, 0.052 - b * 0.5, 2)]
                for dz, b in ((-0.032, 0.041), (-0.021, 0.009), (0.003, 0), (0.045, 0.026))
                for slope in [(-0.092, -0.091, 0.22)[j]]
            ],
            smooth=62,
        )

# The dome tapers into the foot and rolls forward from the instrument lip.
arch_top = [(0.49 * sin(a), 0.55 + 0.614 * cos(a)) for a in seq(-pi / 2, pi / 2, 32)]

space("bridge", (0.033, 0, HZ))
pad("helm", (0, 0.106, 0), 1.27, 0.20, 0.84, 0.08, "xz")
pad("lip", (0, 0.063, 0), 1.314, 0.067, 0.88, 0.065, "xz")

rows = []
for z, r in [
    (-0.294, 0.978),
    (-0.26, 1),
    (-0.17, 1.007),
    (-0.035, 1),
    (0.073, 0.964),
    (0.16, 0.89),
    (0.218, 0.765),
    (0.256, 0.591),
    (0.278, 0.374),
    (0.286, 0.136),
]:
    rows.append(
        [(-0.55 * r, 0.10, z), (-0.39 * r, 0.54, z)]
        + [(x * r, 0.55 + (y - 0.55) * r, z) for x, y in arch_top]
        + [(0.39 * r, 0.54, z), (0.55 * r, 0.10, z)]
    )
skin("hood", rows, smooth=58)
# The recessed rear band wraps around the entire hood instead of a flat end cap.
for m, r, z in (("seam", 0.964, 0.074), ("panel", 0.959, 0.079)):
    tube(m, [(r * x, 0.55 + r * (y - 0.55), z) for x, y in arch_top[::2]], 0.004, 4)

slab("helm", [(-0.525, 0.119), (-0.398, 0.54), (0.398, 0.54), (0.525, 0.119)], 0.036, -0.29)
for x in seq(-0.51, 0.51, 7):
    disc("ink", (x, 0.064, -0.369), 0.009, 0.011, "z", 6)
for z in (-0.21, 0.19):
    disc("ink", (-0.599, 0.067, z), 0.009, 0.012, "x", 7)
pad("helm", (0, 0.404, -0.332), 0.192, 0.743, 0.252, 0.06, "zy")
pad("hood", (0, 0.492, -0.422), 0.169, 0.543, 0.119, 0.053, "zy")
for j in range(3):
    disc("grip", (-0.48, 0.179 + j * 0.031, -0.30), 0.078 - 0.016 * j, 0.038, n=12)
tube("lip", [(-0.48, 0.207, -0.31), (-0.43, 0.61, -0.36)], 0.023)
ball("ruby", (-0.43, 0.61, -0.36), 0.049)
ball("key", (-0.42, 0.628, -0.40), 0.013)
space("bridge", (0.033, 0.55, HZ - 0.295), 0, -14)
slab(
    "helm",
    [(-0.492, -0.020)] + [(0.495 * sin(a), 0.59 * cos(a)) for a in seq(-pi / 2, pi / 2, 36)] + [(0.492, -0.020)],
    0.081,
    0,
)
slab(
    "panel",
    [(-0.476, -0.006)] + [(0.474 * sin(a), 0.57 * cos(a)) for a in seq(-pi / 2, pi / 2, 36)] + [(0.476, -0.006)],
    0.015,
    -0.044,
)
for x in seq(-0.394, -0.128, 3):
    disc("ink", (x, 0.079, -0.067), 0.023, 0.031, "z", 10)
    tube("grip", [(x, 0.079, -0.079), (x + 0.014, 0.136, -0.119)], 0.012, 7)
    ball("ink", (x + 0.014, 0.136, -0.12), 0.013, n=8)
for x, y, r, m in (
    (0.134, 0.388, 0.074, "screenDial"),
    (-0.087, 0.456, 0.034, "glass"),
    (-0.346, 0.209, 0.041, "key"),
    (-0.428, 0.108, 0.031, "steel"),
):
    disc("grip", (x, y, -0.064), r + 0.011, 0.032, "z", 16)
    if m.startswith("screen"):
        space("screen_helm", (0.033, 0.55, HZ - 0.295), 0, -14)
    disc(m, (x, y, -0.085), r, 0.018, "z", 16)
    space("bridge", (0.033, 0.55, HZ - 0.295), 0, -14)
for x in (0.016, 0.048, 0.080):
    for y in (0.19, 0.218, 0.246):
        disc("red", (x, y, -0.065), 0.009, 0.021, "z", 7)
slab("grip", [(0.108, 0.368), (0.176, 0.368), (0.172, 0.374), (0.116, 0.374)], 0.005, -0.099)
space("screen_helm", (0.033, 0.55, HZ - 0.295), 0, -14)
slab("ink", [(0.15, 0.36), (0.13, 0.36), (0.101, 0.442)], 0.007, -0.098)
space("bridge", (0.033, 0.55, HZ - 0.295), 0, -14)
# Slotted lock, button bezel and paired index marks in 27.
disc("ink", (-0.428, 0.108, -0.099), 0.009, 0.014, "z", 9)
slab("ink", [(-0.436, 0.107), (-0.43, 0.121), (-0.419, 0.084), (-0.425, 0.078)], 0.005, -0.104)
disc("ruby", (-0.346, 0.209, -0.106), 0.029, 0.008, "z", 16)
for j in range(3):
    disc("key", (0.312, 0.13 + 0.055 * j, -0.069), 0.021, 0.031, "z", 10)
space("bridge", (0.033, 0, HZ))
# Aft spine and its rounded handle visible in 21.
pad("desk", (-0.267, 0.397, 0.437), 1.22, 0.727, 0.827, 0.097, "zy")
pad("lip", (-0.267, 0.682, 0.849), 1.147, 0.056, 0.02, 0.024, "zy")
# Arched motor casing and the raised handle at the left of the hood in 21.
pad("lip", (-0.267, 0.761, 0.437), 1.205, 0.016, 0.825, 0.085, "xz")
spine = [(-0.289, 0.713), (-0.284, 0.798), (-0.251, 0.877),
         (-0.181, 0.933), (-0.114, 0.945), (-0.054, 0.925),
         (0.007, 0.864), (0.04, 0.798), (0.045, 0.713)]
slab("desk", [(x - 0.326, 0.757 + (y - 0.713) * 1.38) for x, y in spine], 0.611, 0.38)
pad("desk", (-0.41, 1.132, 0.201), 0.142, 0.155, 0.164, 0.026, "zy")
tube("seam", [(0.486 * sin(a), 0.55 + 0.621 * cos(a), -0.221) for a in seq(-pi / 2, pi / 2, 24)], 0.005, 4)
# The pilot's thumb control on the port side of the binnacle.
disc("grip", (0.475, 0.136, -0.268), 0.073, 0.074, n=8)
tube("steel", [(0.486, 0.159, -0.268), (0.503, 0.426, -0.28)], 0.014, 6)
ball("key", (0.503, 0.426, -0.28), 0.035, n=7)
space("yoke", (0.033, 0, HZ))
disc("helm", (0, 0.648, -0.377), 0.083, 0.168, "z", 18)
tube(
    "red",
    [
        (-0.264, 0.985, -0.46),
        (-0.28, 0.682, -0.46),
        (-0.22, 0.612, -0.46),
        (0.22, 0.612, -0.46),
        (0.28, 0.682, -0.46),
        (0.264, 0.985, -0.46),
    ],
    0.027,
    14,
    4,
)
for side in (-1, 1):
    tube("cable", [(side * 0.279, 0.786, -0.46), (side * 0.264, 0.982, -0.46)], 0.037, 18)
    disc("yellow", (side * 0.264, 1.007, -0.46), 0.016, 0.022, n=12)
    disc("grip", (side * 0.264, 0.986, -0.46), 0.038, 0.022, n=18)
    disc("key", (side * 0.264, 0.952, -0.46), 0.038, 0.021, n=18)
pad("lip", (0, 0.674, -0.488), 0.283, 0.15, 0.078, 0.063)
space("screen_yoke", (0.033, 0, HZ))
pad("screenDeep", (-0.022, 0.674, -0.53), 0.127, 0.070, 0.012, 0.034)
for y in (0.657, 0.692):
    disc("ink", (0.09, y, -0.531), 0.012, 0.012, "z", 12)
    disc("screenDeep", (0.09, y, -0.538), 0.009, 0.007, "z", 12)

# Two grab handles in the floor trough aft of the starboard instrument case.
space("bridge", (2.854, 0, 1.083))
pad("edge", (0, 0.053, 0), 0.68, 0.104, 0.652, 0.062, "xz")
pad("pool", (0, 0.105, 0), 0.567, 0.017, 0.55, 0.057, "xz")
for x in (-0.174, 0.174):
    tube("pipe", [(x, 0.112, -0.155), (x, 0.281, -0.155), (x, 0.281, 0.155), (x, 0.112, 0.155)], 0.018, 6, 2)
    tube("steel", [(x, 0.228, -0.155), (x, 0.29, -0.155), (x, 0.29, 0.155), (x, 0.228, 0.155)], 0.028, 6, 2)
for s in (-1, 1):
    if s > 0:
        # The inner return of the radar station projects toward the seated operator.
        space("bridge", PORT_STATION, DESK_YAW)
        # Offset the plinth beneath a thin overhanging worktop. The gap between
        # the return and the outboard cheek leaves room for the operator's legs.
        lip = [
            (-1.185, -0.079), (-0.983, -0.323), (-0.953, -0.334),
            (-0.917, -0.317), (-0.774, -0.118),
            (-0.426, -0.123), (-0.384, 0.49), (0.56, 0.49),
            (0.56, 0.935), (0.208, 1.164), (-0.46, 1.103), (-1.185, 1.17),
        ]
        slab("desk", [(-1.137, -0.079), (-0.853, -0.044),
                      (-0.484, -0.052), (-0.484, 1.09), (-1.137, 1.16)], 0.716, 0.358, "xz")
        box("seam", (-1.137, 0.645, 0.432), 0.009, 0.031, 0.934)
        box("lip", (-1.137, 0.666, 0.432), 0.009, 0.011, 0.934)
        box("desk", (0.05, 0.358, 0.823), 1.02, 0.716, 0.20)
        box("desk", (0.45, 0.358, 0.61), 0.22, 0.716, 0.25)
        slab("ink", lip, 0.051, 0.738, "xz")
        # Chamfer at the key well. Keep the inboard tip of the lip exposed.
        slab("ink", [(-1.057, 0.748), (-0.977, 0.91), (-0.54, 0.91),
                     (-0.456, 0.874), (-0.442, 0.747)], 0.295, 0.305)
        box("desk", (-0.758, 0.907, 0.305), 0.426, 0.018, 0.289)
        box("lip", (-0.763, 0.918, 0.444), 0.435, 0.004, 0.012)
        # The sloping end of the return wraps around the blue and red keys.
        slab("ink", [(0.052, 0.75), (0.121, 0.908), (0.46, 0.908), (0.46, 0.75)],
             0.246, -0.539, "zy")
        box("ink", (-0.726, 0.777, 0.101), 0.401, 0.043, 0.123, 0.008)
        box("deep", (0.05, 0.699, 0.486), 0.80, 0.016, 0.018)
        box("lip", (0.05, 0.714, 0.485), 0.80, 0.014, 0.018)
        box("face", (-0.884, 0.898, 0.99), 0.39, 0.275, 0.17)
        pad("grip", (0.036, 0.771, 0.66), 0.615, 0.016, 0.194, 0.016, "xz")
        for j in range(8):
            box("key" if j % 3 else "blue", (-0.213 + 0.071 * j, 0.789, 0.658), 0.065, 0.027, 0.152)
        for j in range(4):
            box("lampGreen" if j == 1 else "key", (-1.012 + j * 0.087, 0.92, 0.899), 0.066, 0.035, 0.015)
    else:
        space("bridge", (-1.112, 0, 4.825))
        axes[1][1] = 0.842
        pad("desk", (s * 0.667, 0.416, 0.501), 1.334, 0.831, 1.003, 0.062, "xz")
        pad("lip", (s * 0.667, 0.833, 0.501), 1.335, 0.072, 1.004, 0.06, "xz")
        pad("face", (s * 0.617, 1.052, 0.91), 1.235, 0.37, 0.307, 0.055)
        box("seam", (s * 0.13, 0.417, -0.002), 0.011, 0.668, 0.011)
        box("lip", (s * 0.145, 0.417, -0.002), 0.011, 0.668, 0.012)
        box("seam", (s * 0.67, 0.071, -0.001), 1.289, 0.019, 0.011)
    # Return to room space for the cheek joining the side rail to the key desk.
    space()
    pad("desk", (s * 2.981, 0.368, 4.29), 0.876, 0.736, 1.153, 0.07, "xz")
    pad("lip", (s * 2.939, 0.766, 4.29), 0.973, 0.063, 1.154, 0.066, "xz")
    box("desk", (s * 2.45, 0.383, 5.002), 0.277, 0.766, 0.506)
    space("bridge", (s * 3.018, 0, 2.74))
    axes[1][1] = 0.91
    pad("desk", (0, 0.41, 0), 0.948, 0.82, 2.012, 0.074, "xz")
    pad("lip", (-s * 0.036, 0.836, 0), 1.018, 0.068, 2.012, 0.065, "xz")
    slab("face", [(s * x, y) for x, y in [(0, 0.875), (0.173, 1.217), (0.471, 1.217), (0.471, 0.875)]], 2.012, 0)
    # Skirt on the port end behind the yellow keys in 21.
    if s > 0:
        box("desk", (0, 0.411, -1.026), 0.849, 0.815, 0.043)
        pad("lip", (-0.032, 0.834, -1.025), 0.976, 0.07, 0.064, 0.029, "xz")
        box("seam", (-0.018, 0.088, -1.053), 0.768, 0.026, 0.009)
    # Aft end of the station visible past the door in 21.
    space("bridge", (s * 3.018, 0, 2.74), s * 90)
    slab("pool", [(-0.963, 0.791), (-0.446, 0.791), (-0.289, 1.146), (-0.963, 1.146)], 0.043, -0.122)
    slab("face", [(-0.946, 0.812), (-0.461, 0.812), (-0.325, 1.12), (-0.946, 1.12)], 0.029, -0.151)
    if s > 0:
        pad("grip", (-0.804, 0.808, -0.424), 0.302, 0.016, 0.112, 0.016, "xz")
        for j in range(6):
            box("yellow", (-0.92 + j * 0.046, 0.823, -0.424), 0.041, 0.015, 0.101)
    for j in range(3):
        for y, colour in ((1.043, "lampGreen"), (0.969, "blue")):
            box(colour if j == 1 else "grip", (-0.787 + j * 0.095, y, -0.183), 0.065, 0.039, 0.024, 0, 26)

space()
axes[1][1] = 0.91
for s in (-1, 1):
    arc("desk", s * 26, s * 90, [(2.48, 0), (2.48, 0.81), (3.445, 0.81), (3.445, 0)], 16)
    arc("lip", s * 26, s * 90, [(2.41, 0.81), (2.41, 0.87), (3.451, 0.87), (3.451, 0.81)], 16)
    arc("face", s * 26, s * 90, [(3.00, 0.87), (3.18, 1.20), (3.443, 1.20), (3.443, 0.87)], 16)
space("bridge", (0.235, -0.166, 0.081))
box("dark", (-1.59, 0.92, 5.2), 0.273, 0.102, 0.187, 0.022)
pillow("lip", (-1.59, 1.22, 5.21), 0.42, 0.555, 0.23, 0.057, 0.024)
pad("lip", (-1.59, 1.51, 5.21), 0.191, 0.22, 0.21, 0.027)
pad("dark", (-1.59, 1.22, 5.083), 0.367, 0.454, 0.048, 0.053)
space("screen_right", (0.235, -0.166, 0.081))
pad("screenCRT", (-1.59, 1.22, 5.052), 0.31, 0.385, 0.04, 0.049)
# Keep the radar and auxiliary display in desk coordinates when the bucket swivels.
space("bridge", PORT_STATION, DESK_YAW)
pad("desk", (0.037, 0.852, 0.997), 0.244, 0.20, 0.235, 0.05, "xz")
disc("lip", (0.037, 1.15, 1.015), 0.256, 0.30, "z", 20)
space("screen_radar", PORT_STATION, DESK_YAW)
disc("screenRadar", (0.037, 1.15, 0.848), 0.196, 0.05, "z", 20)
# Lever console, curved radar and angled key decks from 20,22,23,27.
space("bridge", (-1.355, -0.144, 5.093))
pad("pool", (0, 0.875, 0), 0.81, 0.015, 0.338, 0.019, "xz")
pad("face", (0, 0.884, 0), 0.799, 0.012, 0.316, 0.015, "xz")
for x in (-0.193, 0.193):
    pad("grip", (x, 0.899, 0), 0.116, 0.027, 0.263, 0.027, "xz")
    box("ink", (x, 0.915, 0), 0.019, 0.006, 0.193)
    space("lever_" + ("inner" if x > 0 else "outer"), (-1.355 + x, -0.144, 5.093))
    tube("orange", [(0, 0.915, -0.049), (0, 1.116, 0.012)], 0.019, 7)
    tube(
        "orange",
        [(-0.078, 1.138, 0.039), (-0.078, 1.115, -0.025), (0.078, 1.115, -0.025), (0.078, 1.138, 0.039)],
        0.023,
        7,
        2,
    )
    space("bridge", (-1.355, -0.144, 5.093))
for x in seq(-0.067, 0.067, 3):
    box("red", (x, 0.91, 0.094), 0.04, 0.039, 0.047)
disc("ink", (0, 1.521, 0.184), 0.054, 0.021, "z", 14)
disc("screenDeep", (0, 1.521, 0.169), 0.039, 0.018, "z", 12)
space("screen_right", (0.235, -0.166, 0.081))
slab("lip", [(-1.698, 1.327), (-1.671, 1.361), (-1.706, 1.332)], 0.003, 5.027)
space("screen_radar", PORT_STATION, DESK_YAW)
disc("yellow", (0.037, 1.15, 0.815), 0.113, 0.012, "z", 20)
disc("orange", (0.037, 1.15, 0.807), 0.063, 0.009, "z", 16)
for x, y in [(0, 0.14), (0.14, 0)]:
    box("ink", (0.037, 1.15, 0.8), 0.014 + x * 2, 0.014 + y * 2, 0.005)
disc("yellow", (0.037, 1.15, 0.795), 0.018, 0.01, "z", 10)
space("bridge", PORT_STATION, DESK_YAW)
box("desk", (-0.591, 0.899, 0.894), 0.29, 0.191, 0.121, 0.021)
pad("lip", (-0.591, 1.061, 0.894), 0.36, 0.345, 0.16, 0.016)
box("dark", (-0.591, 1.061, 0.804), 0.309, 0.28, 0.03)
space("screen_aux", PORT_STATION, DESK_YAW)
pad("screenLight", (-0.591, 1.061, 0.783), 0.269, 0.235, 0.036, 0.02)
space()
for side in (1, -1):
    for a in range(44, 88, 8):
        x, z = bow(side * a, 3.057)
        space("bridge", (x, 0.95, z), side * a, 29)
        box("seam", (0, 0, 0.003), 0.40, 0.258, 0.135)
        box("face", (0, 0, -0.072), 0.378, 0.23, 0.017)
        for k in (-1, 1):
            disc("ink", (k * 0.17, -0.083, -0.085), 0.009, 0.009, "z", 4)
        if a in (52, 76):
            for j in range(6):
                box("lampGreen" if j < 4 else "orange", (-0.134 + j * 0.054, 0.035, -0.086), 0.045, 0.044, 0.014)
            box("glass", (0, -0.045, -0.085), 0.21, 0.021, 0.014)
        elif a == 60:
            pad("trim", (0, 0, -0.089), 0.275, 0.184, 0.023, 0.009)
            for j in range(4):
                disc("lampGreen", (-0.085 + j * 0.055, 0.033, -0.109), 0.015, 0.019, "z", 8)
                box("grip", (-0.085 + j * 0.055, -0.027, -0.111), 0.025, 0.028, 0.019)
        else:
            for j in range(4):
                disc("yellow" if a == 84 else "key", (-0.136 + j * 0.091, 0.03, -0.10), 0.023, 0.035, "z", 8)
            box("pool", (0, -0.041, -0.092), 0.23, 0.044, 0.019)
    for a in (62, 79):
        x, z = bow(side * a, 2.721)
        space("bridge", (x, 0.80, z), side * a)
        box("dark", (0, 0, 0), 0.651, 0.019, 0.446)
        for col in range(6):
            for row in range(3):
                box(
                    "blue" if side < 0 else "key",
                    (-0.2325 + 0.093 * col, 0.024, 0.116 * row - 0.116),
                    0.076,
                    0.032,
                    0.081,
                )
    space("bridge", (side * 3.013, 0, 2.74), side * 90)
    axes[1][1] = 0.91
    for x in (-0.683, 0, 0.683):
        box("pool", (x, 1, -0.066), 0.649, 0.315, 0.019, 0, 27)
        box("face", (x, 1, -0.083), 0.613, 0.283, 0.025, 0, 27)
        for j in range(5):
            box("lampGreen" if j < 2 else "grip", (x - 0.184 + j * 0.092, 1.014, -0.099), 0.071, 0.043, 0.035)
            box("yellow" if j < 3 else "blue", (x - 0.184 + j * 0.092, 0.924, -0.147), 0.07, 0.041, 0.035)
        for j in range(5):
            box("key" if j == 3 else "yellow", (x - 0.211 + 0.106 * j, 0.878, -0.237), 0.1, 0.019, 0.156)
space("bridge")
axes[1][1] = 0.875
arc("face", -23, 23, [(3.02, 0), (3.02, 0.806), (3.446, 0.806), (3.446, 0)], 16)
arc("lip", -23, 23, [(2.878, 0.806), (2.878, 0.87), (3.446, 0.87), (3.446, 0.806)], 16)
arc("face", -23, 23, [(3.006, 0.87), (3.16, 1.102), (3.446, 1.102), (3.446, 0.87)], 16)
for j in range(3):
    a = 18 * (j - 1)
    x, z = bow(a, 3.079)
    space("bridge", (x, 0.872, z), a, 29)
    box("seam", (0, 0, 0), 0.929, 0.299, 0.056)
    box("face", (0, 0, -0.032), 0.902, 0.283, 0.026)
    if j == 1:
        for i in range(13):
            box("blue", (-0.38 + i * 0.063, 0.043, -0.058), 0.059, 0.058, 0.026, 0.006)
        pad("glass", (0, -0.042, -0.061), 0.554, 0.028, 0.025, 0.012)
    else:
        for k in range(5):
            disc("lampGreen", (-0.30 + 0.15 * k, 0.047, -0.058), 0.03, 0.025, "z", 9)
            box("grip", (-0.30 + 0.15 * k, -0.034, -0.065), 0.055, 0.033, 0.038)
    space("bridge", (x, 0.772, z), a)
    for k in range(9):
        box("key" if k % 4 == 0 else "yellow", (-0.351 + 0.089 * k, 0, -0.155), 0.081, 0.026, 0.113)
space()
# Starboard throttle return. The corresponding port return is part of the radar desk.
slab(
    "desk",
    [(-x, z) for x, z in [(1.814, 4.306), (2.556, 4.306), (2.556, 5.066), (1.814, 5.066)]],
    0.75,
    0.375,
    "xz",
)
slab(
    "panel",
    [(-x, z) for x, z in [(1.766, 4.265), (2.60, 4.265), (2.60, 5.071), (1.766, 5.071)]],
    0.051,
    0.771,
    "xz",
)
# A lip turns through the control panel corner without a gap.
slab(
    "desk",
    [(-x, z) for x, z in [(2.46, 3.753), (2.565, 3.753), (2.565, 4.807), (2.46, 4.807)]],
    0.813,
    0.411,
    "xz",
)
box("frame", (-2.138, 0.733, 4.266), 0.746, 0.085, 0.041, 0.009)
box("deep", (-2.138, 0.703, 4.242), 0.71, 0.011, 0.013)
pad("dark", (-2.167, 0.803, 4.933), 0.513, 0.019, 0.086, 0.017, "xz")
for j in range(8):
    box("key" if j % 3 else "blue", (-(1.983 + 0.052 * j), 0.821, 4.94), 0.047, 0.029, 0.068)
# 29 throttle quadrant. The two drums are separate rockers.
space("bridge", (-2.17, 0.798, 4.521))
pad("pool", (0, 0.006, 0), 0.337, 0.012, 0.354, 0.015, "xz")
pad("ink", (0, 0.026, 0), 0.344, 0.032, 0.363, 0.019, "xz")
pad("quadrant", (0, 0.028, 0), 0.34, 0.036, 0.359, 0.018, "xz")
pad("deep", (0, 0.046, 0), 0.311, 0.005, 0.331, 0.013, "xz")
pad("pool", (0, 0.047, 0), 0.307, 0.006, 0.326, 0.012, "xz")
space("screen_throttle", (-2.17, 0.798, 4.521))
pad("screenDial", (0, 0.053, 0.104), 0.234, 0.005, 0.059, 0.006, "xz")
for x in seq(-0.10, 0.10, 7):
    box("ink", (x, 0.056, 0.117), 0.0012, 0.002, 0.034)
slab("ink", [(-0.033, 0.074), (-0.016, 0.098), (0.003, 0.074)], 0.003, 0.058, "xz")
space("bridge", (-2.17, 0.798, 4.521))
pad("quadrant", (-0.246, 0.009, 0), 0.107, 0.018, 0.359, 0.01, "xz")
for j, m in enumerate(("buttonRed", "buttonBlue", "buttonGold")):
    disc("ink", (-0.246, 0.019, 0.111 - j * 0.11), 0.0405, 0.009, n=32)
    disc(m, (-0.246, 0.023, 0.111 - j * 0.11), 0.038, 0.01, n=32)
pad("grip", (0.0, 0.051, -0.048), 0.262, 0.006, 0.181, 0.009, "xz")
for side, x in (("left", 0.062), ("right", -0.066)):
    space("throttle" if side == "left" else "throttle_right", (-2.17 + x, 0.798, 4.521))
    disc("steel", (0, 0.034, -0.081), 0.018, 0.104, "x", 8)
    for m, w, r, cut in [("drum", 0.082, 0.095, 40), ("ink", 0.013, 0.096, 27), ("stripe", 0.01, 0.097, 26)]:
        section = [(-0.067 + r * sin(a), -0.026 + r * cos(a)) for a in seq(radians(-cut), radians(cut), 12)]
        if m == "drum":
            section.extend([(0.001, -0.012), (-0.131, -0.012)])
        offset = 0.009 if side == "left" else -0.023
        slab(m, section, w, 0 if m == "drum" else offset, "zy")
        if m == "drum":
            # A thin dark line separates the cheeks from the curved tread.
            for edge in (-0.041, 0.041):
                rim = [(z, y + 0.0007) for z, y in section[:13]]
                rim += [(z, y - 0.0014) for z, y in section[:13][::-1]]
                slab("ink", rim, 0.0015, edge, "zy")

space()
# Export in game axes with hall's vertex shade curve.
tris = sum(model.finish().values())
print("TRIS", tris, "of", BUDGET, flush=True)
if tris > BUDGET:
    raise ValueError(f"Bridge exceeds the {BUDGET} triangle budget ({tris})")
for ob in model.made.values():
    for each in ob.data.color_attributes["shade"].data:
        s = min(1.0, 0.62 + 0.38 * (each.color[0] - 0.3) / 0.7)
        each.color = (s, s, s, 1.0)
model.write(OUT)
