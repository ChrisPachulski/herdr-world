"""Rocinante personnel lift. Run python3 liftcar.py for the stencil sheet (Pillow).
Blender, factory startup, builds the packed car and the metric relief maps.
Pass -- preview to shoot the seven rider views and the open car after export.
All construction dimensions are in game metres. Wall drawings face the rider.
"""
from pathlib import Path
import sys
import math

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "liftcar.glb"
RENDERS = HERE.parents[4] / "renders/liftcar"
DECKS = ["OPS", "MEDICAL", "CREW DECK", "GALLEY", "AIRLOCK"]

# Atlas positions, upper left and extent in pixels.
labels = {
    "panel": (0, 0, 384, 760),
    "load": (396, 0, 612, 216),
    "warning": (396, 228, 612, 82),
    "id": (396, 322, 360, 100),
    "stop": (396, 434, 290, 80),
    "stripe": (0, 930, 1024, 90),
    "direction": (396, 530, 570, 130),
    "serial": (396, 676, 576, 86),
    "vent": (0, 780, 672, 132),
    "bolt": (790, 322, 96, 96),
    "test": (690, 780, 330, 77),
    "grip": (700, 434, 314, 80),
}


for i, name in enumerate(DECKS):
    labels[name] = (79, 148 + 128 * i, len(name) * 29, 52)


def print_sheet():
    from PIL import Image, ImageDraw, ImageFont

    atlas = Image.new("RGB", (1024, 1024), "#111921")
    ink = "#d1e4e5"
    cold = "#5edbee"
    black = "#0b141b"
    yellow = "#ffb331"

    def line(key, s, bg, fg, pad=12):
        x, y, w, h = labels[key]
        tile = Image.new("RGB", (w, h), bg)
        text = Image.new("L", (2400, 200))
        font = ImageFont.truetype(
            "/System/Library/Fonts/Supplemental/DIN Alternate Bold.ttf", 140
        )
        ImageDraw.Draw(text).text((5, 0), s, font=font, fill=255)
        text = text.crop(text.getbbox()).resize(
            (w - 2 * pad, h - 2 * pad), Image.Resampling.LANCZOS
        )
        tile.paste(fg, (pad, pad, w - pad, h - pad), text)
        atlas.paste(tile, (x, y))

    line("test", "GALLEY", black, ink)
    line("id", "LC  /  03", "#273744", ink)
    line("stop", "EMERGENCY STOP", "#af2531", "white")
    line("grip", "HANDHOLD", black, ink)
    line("warning", "CAUTION    /    KEEP CLEAR", yellow, black)
    line("serial", "MCRN     036   //   TRANSIT", black, ink)
    line("direction", "PERSONNEL   LIFT", ink, black, 23)
    draw = ImageDraw.Draw(atlas)
    draw.rectangle((0, 0, 383, 759), fill=black)
    labels["title"] = (0, 0, 384, 104)
    line("title", "LIFT", ink, black, 17)
    for i, name in enumerate(DECKS):
        y = 114 + 128 * i
        draw.rectangle((0, y, 383, y + 119), fill="#172831")
        draw.line((0, y, 383, y), fill="#678595", width=3)
        labels[name] = (79, y + 34, round(len(name) * 29), 52)
        line(name, name, "#172831", ink, 2)
        a = 50
        if i == 2:
            draw.rectangle((20, y + 45, 51, y + 76), fill=cold)
        else:
            d = 1 if i < 2 else -1
            draw.polygon(
                [(36, y + 60 - d * 16), (20, y + 60 + d * 12), (52, y + 60 + d * 12)],
                fill=cold,
            )
    draw.rectangle((396, 0, 1007, 215), fill=black)
    labels["capacity"] = (407, 12, 590, 64)
    labels["mass"] = (407, 96, 590, 108)
    line("capacity", "RATED LOAD   /   UNDER THRUST", "#9e3037", "white", 10)
    line("mass", "450 KG    /    05 PAX", black, ink, 12)
    draw.rectangle((0, 930, 1023, 1019), fill="#182028")
    for x in range(-128, 1100, 128):
        draw.polygon(
            [(x, 1019), (x + 65, 1019), (x + 126, 930), (x + 61, 930)], fill=yellow
        )
    for i in range(3):
        for j in range(33):
            x, y = 4 + j * 20, 786 + i * 42
            draw.rounded_rectangle((x, y, x + 13, y + 33), 6, fill="#485663")
            draw.rounded_rectangle((x, y, x + 13, y + 30), 6, fill="#050b10")
    for r, c in [(48, "#0b1017"), (39, "#8f9da3"), (34, "#485561"), (17, black)]:
        draw.regular_polygon((838, 370, r), 6, fill=c)
    atlas.save(HERE / "liftcar-stencils.jpg", quality=96, subsampling=0)


if __name__ == "__main__" and "bpy" not in sys.modules:
    try:
        import bpy
    except ImportError:
        print_sheet()
        sys.exit()

import bpy
import bmesh
import numpy as np
from mathutils import Vector, Matrix

sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE.parents[2] / "droids"))
import kit

args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
kit.reset()
scene = bpy.context.scene


def bake(name):
    """Periodic metric height field. Edge buffing and shadow follow the pressed relief."""
    n = 1024
    y, x = np.mgrid[:n, :n] / n
    rng = np.random.default_rng(36)
    grain = rng.standard_normal(x.shape)

    def noise(k):
        a = rng.standard_normal((k, k))
        u, v = x * k, y * k
        i, j = u.astype(int), v.astype(int)

        def row(j):
            return a[j % k, i] * (1 - u % 1) + a[j % k, (i + 1) % k] * (u % 1)

        return row(j) * (1 - v % 1) + row(j + 1) * (v % 1)

    cloud = noise(8) * 3 + noise(56) * 2 + grain * 3
    if name == "plate":
        u, v = x * 16, y * 16
        a, b = u % 1 - 0.5, v % 1 - 0.5
        sign = ((u.astype(int) + v.astype(int)) % 2) * 2 - 1
        dist = np.hypot(np.maximum(abs(a + b * sign) - 0.40, 0), a - b * sign)
        crest = np.clip((0.16 - dist) * 10, 0, 1)
        height = 0.0017 * crest
        color = 73 + 34 * crest - 16 * np.exp(-(((dist - 0.18) * 18) ** 2))
    else:
        a = np.abs(x - 0.5)
        b = np.abs(y - 0.5)
        seam = np.maximum(a, b)
        edge = np.clip((seam - 0.492) * 180, 0, 1)
        wear = np.clip((seam - 0.482) * 110, 0, 1) * (1 - edge)
        radius = np.hypot(a - 0.458, b - 0.458)
        socket = np.clip((0.012 - radius) * 300, 0, 1)
        head = np.clip((0.009 - radius) * 400, 0, 1)
        height = -0.0011 * edge - 0.001 * socket + 0.0011 * head
        color = 96 - 66 * edge + wear * (16 + noise(180) * 10) - 62 * socket + 90 * head
        # Broken hairline tooling scratches on the enamel
        for i in range(56):
            xx, yy = x - rng.random(), y - rng.random()
            mark = np.clip(
                1 - abs(yy + xx * rng.uniform(-1, 1)) * 1400, 0, 1
            ) * np.clip(1 - abs(xx) * rng.uniform(14, 120), 0, 1)
            color += 38 * mark
            height -= 0.00016 * mark
    height += 0.000025 * grain + 0.00006 * noise(90)
    gx, gy = [(np.roll(height, -1, k) - np.roll(height, 1, k)) * 512 for k in (1, 0)]
    normal = np.stack([-gx, -gy, np.ones_like(x)], 2)
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    rgb = (color + cloud)[..., None] * np.array([0.81, 1.0, 1.12]) / 255
    for kind, pixels in [("color", rgb), ("normal", 0.5 + 0.5 * normal)]:
        img = bpy.data.images.new(kind, n, n)
        img.pixels.foreach_set(
            np.dstack([np.clip(pixels, 0, 1), np.ones_like(x)]).astype("f").ravel()
        )
        img.file_format = "JPEG"
        img.filepath_raw = str(HERE / f"liftcar-{name}-{kind}.jpg")
        img.save(quality=93)
        bpy.data.images.remove(img)


for tile in ("panel", "plate"):
    if "reuse" not in args:
        bake(tile)

paints = dict(
    panel_map="ffffff",
    plate_map="ffffff",
    stencils="ffffff",
    lampList="ffffff",
    skin="283642",
    shadow="0b121b",
    rubber="17232e",
    steel="91a5ad",
    edge="506571",
    enamel="405767",
    red="ae303b",
    grip="94313a",
    amber="e5a43c",
    ice="c6dce3",
    lampWhite="dcf6ff",
    lampCyan="50daff",
    lampRed="ff4936",
    screen_deck="07151d",
)


def linear(hexcode):
    return tuple((int(hexcode[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))


model = kit.Model(
    "liftcar",
    {
        k: (
            linear(v),
            0.36 if k in ("steel", "plate_map") else 0.52,
            0.62 if k == "steel" else 0.18,
        )
        for k, v in paints.items()
    },
    dict(rays=16, reach=0.135, floor=0),
)
for key in ("car", "door_L", "door_R", "screen_deck"):
    model.node(key)


def round_part(radius, depth, centre, axis, segments, bevel):
    # Square shoulders where a sleeve meets a collar. Chamfer exposed caps.
    a = depth / 2
    # Sleeves terminate inside the neighbouring fitting.
    profile = [(radius, -a), (radius, a)]
    if axis == "z" or radius == 0.018:
        profile.append((0, a))
    if radius == 0.018:
        profile.insert(0, (0, -a))
    if bevel >= 0.0019 and axis == "z" and radius > 0.03:
        profile.insert(-1, (radius - bevel, a))
        profile[1] = (radius, a - bevel)
    bm = kit.lathe(profile, segments)
    if axis != "y":
        kit.turn(bm, "z" if axis == "x" else "x", -90 if axis == "x" else 90)
    return kit.move(bm, *centre)


class Wall:
    """Right, up, and distance out from the mounting face, in the rider's view."""

    def __init__(self, at, right, up=(0, 1, 0), node="car"):
        u, v = Vector(right), Vector(up)
        self.frame = Matrix([u, v, u.cross(v)]).transposed().to_4x4()
        self.frame.translation = at
        self.node = node

    def put(self, m, bm, node=None):
        bm.transform(self.frame)
        bm.normal_update()
        model.add(node or self.node, m, bm)

    def box(self, m, x, y, w, h, z, d, b=0):
        self.put(m, kit.box(w, h, d, (x, y, z - d / 2), b))

    def slab(self, m, loop, z, d, b=0.003):
        self.put(m, kit.extrude(loop, d, b, "xy", (0, 0, z - d / 2)))

    def face(self, m, points, z, node=None):
        bm = bmesh.new()
        points = list(points)
        if (
            sum(
                a * d - b * c for (a, b), (c, d) in zip(points, points[1:] + points[:1])
            )
            < 0
        ):
            points.reverse()
        bm.faces.new([bm.verts.new((x, y, z)) for x, y in points])
        self.put(m, bm, node)

    def decal(self, key, x, y, w, h, z, m="stencils", turn=False):
        self.face(m, rect(x, y, w, h), z)
        mesh = model.nodes[self.node]["pieces"][-1].data
        a, b, c, d = labels[key]
        for loop in mesh.loops:
            u, v = (self.frame.inverted() @ (mesh.vertices[loop.vertex_index].co))[:2]
            if turn:
                u, v = x + (v - y) * w / h, y - (u - x) * h / w
            mesh.uv_layers.active.data[loop.index].uv = (
                (a + 1 + (c - 2) * ((u - x) / w + 0.5)) / 1024,
                1 - (b + 1 + (d - 2) * (0.5 - (v - y) / h)) / 1024,
            )

    def disc(self, m, x, y, r, z, d):
        self.put(m, round_part(r, d, (x, y, z - d / 2), "z", 24, min(0.002, d * 0.25)))

    def screws(self, x, y, w, h, z):
        for a in (-1, 1):
            for b in (-1, 1):
                self.decal(
                    "bolt", x + a * w / 2, y + b * h / 2, 0.014, 0.014, z + 0.00045
                )

    def line(self, m, loop, w, z):
        for i, (x, y) in enumerate(loop):
            a, b = loop[i - 1]
            dx, dy = x - a, y - b
            k = w / 2 / math.hypot(dx, dy)
            self.face(
                m,
                [
                    (a + dy * k, b - dx * k),
                    (x + dy * k, y - dx * k),
                    (x - dy * k, y + dx * k),
                    (a - dy * k, b + dx * k),
                ],
                z,
            )


def rect(x, y, w, h):
    return [
        (x + a * w / 2, y + b * h / 2) for a, b in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    ]


def cut(x, y, w, h, r=0.022):
    a, b, c, d = rect(x, y, w, h)
    return [
        (p[0] + dx * r, p[1] + dy * r)
        for p, i, j in [(a, 1, 1), (b, -1, 1), (c, -1, -1), (d, 1, -1)]
        for dx, dy in ([(0, j), (i, 0)] if i == j else [(i, 0), (0, j)])
    ]


def handle(f, x, y, width, drop):
    for s in (-1, 1):
        a = x + s * width / 2
        f.box("rubber", a, y, 0.083, 0.104, 0.022, 0.024, 0.006)
        f.disc("steel", a, y, 0.035, 0.033, 0.012)
        f.disc("edge", a, y, 0.024, drop, 0.07 if drop < 0.1 else drop - 0.028)
        f.disc("rubber", a, y, 0.026, drop - 0.022, 0.012)
    f.put("steel", round_part(0.018, width + 0.042, (x, y, drop), "x", 24, 0.002))
    f.put("grip", round_part(0.0195, width - 0.114, (x, y, drop), "x", 24, 0.002))
    for s in (-1, 1):
        f.put(
            "amber",
            round_part(
                0.020,
                width * 0.024,
                (x + s * (width / 2 - 0.069), y, drop),
                "x",
                24,
                0.001,
            ),
        )


def strip(f, x, y, w, h, col="lampWhite", base=0):
    f.box("edge", x, y, w + 0.046, h + 0.046, base + 0.022, 0.023, 0.006)
    f.box("shadow", x, y, w + 0.021, h + 0.021, base + 0.025, 0.005)
    f.box(col, x, y, w, h, base + 0.028, 0.004, 0.0015)
    if h > w:
        for s in (-1, 1):
            f.box("steel", x, y + s * h * 0.43, w + 0.014, 0.015, base + 0.032, 0.008)
    else:
        for s in (-1, 1):
            f.box("steel", x + s * w * 0.43, y, 0.015, h + 0.014, base + 0.032, 0.008)


front = Wall((0, 0, 0.64), (-1, 0, 0))
rear = Wall((0, 0, -0.64), (1, 0, 0))
floor = Wall((0, 0, 0), (-1, 0, 0), (0, 0, 1))
roof = Wall((0, 2.24, 0), (1, 0, 0), (0, 0, 1))

# Sliding pocket between inner lining and outer jamb. Leave 5 mm each
# side of the leaves so the raised work clears the skin at full travel.
outside = Wall((0, 0, 0.712), (1, 0, 0))
front.box("skin", 0, 2.045, 1.34, 0.39, 0, 0.072)
for s in (-1, 1):
    front.box("skin", s * 0.56, 0.925, 0.22, 1.85, 0, 0.005)
    outside.box("enamel", s * 0.56, 0.925, 0.22, 1.85, 0, 0.016)
    outside.box("edge", s * 0.472, 0.925, 0.044, 1.85, 0.007, 0.007, 0.002)
    outside.box("rubber", s * 0.523, 0.925, 0.016, 1.85, 0.002, 0.002)
    front.box("steel", s * 0.463, 0.925, 0.026, 1.85, 0.014, 0.016, 0.003)
    front.box("rubber", s * 0.483, 0.925, 0.014, 1.85, 0.01, 0.012)
    front.box("edge", s * 0.61, 1.12, 0.035, 2.24, 0.034, 0.037, 0.006)
    for y in (0.24, 1.70):
        front.box("amber", s * 0.463, y, 0.021, 0.044, 0.015, 0.002)
    front.box("skin", s * 0.545, 0.22, 0.095, 0.41, 0.012, 0.013, 0.003)
    front.decal("vent", s * 0.545, 0.29, 0.08, 0.038, 0.013)
    front.box("rubber", s * 0.544, 1.884, 0.083, 0.48, 0.014, 0.015, 0.003)
    front.box("lampCyan", s * 0.544, 1.884, 0.019, 0.416, 0.016, 0.003)
    front.screws(s * 0.544, 1.884, 0.054, 0.45, 0.015)
    outside.box("edge", s * 0.635, 0.925, 0.041, 1.85, 0.005, 0.005, 0.0015)
    outside.screws(s * 0.565, 0.925, 0.117, 1.77, 0.001)
    # Both sides of each moving leaf, with a central compression gasket.
    name = "door_L" if s < 0 else "door_R"
    door = Wall((0, 0, 0.653), (-1, 0, 0), node=name)
    back = Wall((0, 0, 0.682), (1, 0, 0), node=name)
    door.box("enamel", s * 0.225, 0.925, 0.45, 1.85, 0, 0.029, 0.002)
    door.box("rubber", s * 0.006, 0.925, 0.012, 1.85, 0.003, 0.034)
    for f, k in [(door, s), (back, -s)]:

        def signed(points):
            return [(u * k, v) for u, v in points]

        top = signed(
            [
                (0.042, 0.768),
                (0.084, 0.768),
                (0.385, 1.061),
                (0.398, 1.101),
                (0.398, 1.765),
                (0.365, 1.797),
                (0.068, 1.797),
                (0.042, 1.766),
            ]
        )
        low = signed(
            [
                (0.044, 0.171),
                (0.071, 0.144),
                (0.363, 0.144),
                (0.397, 0.17),
                (0.397, 0.669),
                (0.36, 0.701),
                (0.086, 0.701),
                (0.044, 0.645),
            ]
        )
        mid = signed(
            [
                (0.154, 0.760),
                (0.375, 0.97),
                (0.395, 0.97),
                (0.395, 0.782),
                (0.371, 0.76),
            ]
        )
        for loop in [top, low, mid]:
            f.slab("shadow", loop, 0.005, 0.006, 0.002)
            centre = sum((Vector(p) for p in loop), Vector((0, 0))) / len(loop)
            inner = [
                centre + (Vector(p) - centre) * Vector((0.94, 0.977)) for p in loop
            ]
            f.face("rubber", inner, 0.00535)
            f.line("red", inner, 0.007, 0.00575)
        f.box("steel", k * 0.225, 0.075, 0.381, 0.107, 0.006, 0.007, 0.002)
        f.decal("stripe", k * 0.285, 0.075, 0.209, 0.028, 0.0065)
        f.decal("id", k * 0.295, 0.84, 0.123, 0.037, 0.0062)
        for j in range(3):
            f.decal(
                "stripe", k * 0.073, 1.021 + j * 0.272, 0.032, 0.272, 0.0062, turn=True
            )
        # Quarter-turn keyway at the manual release.
        f.face("edge", cut(k * 0.063, 0.69, 0.046, 0.112, 0.014), 0.0065)
        f.face("shadow", cut(k * 0.063, 0.69, 0.027, 0.085, 0.01), 0.007)
        for y in [0.046, 0.106, 0.73, 1.817]:
            for a in (0.041, 0.414):
                f.decal("bolt", a * k, y, 0.013, 0.013, 0.0066 if y < 0.14 else 0.0007)

front.box("edge", 0, 1.867, 0.905, 0.034, 0.016, 0.018, 0.004)
front.box("rubber", 0, 2.005, 0.715, 0.227, 0.025, 0.027, 0.01)
front.box("steel", 0, 2.005, 0.661, 0.185, 0.031, 0.009, 0.004)
front.box("shadow", 0, 2.005, 0.643, 0.167, 0.035, 0.006)
front.screws(0, 2.005, 0.688, 0.18, 0.026)
front.face("screen_deck", rect(0, 2.005, 0.60, 0.14), 0.036, "screen_deck")
front.decal("warning", 0, 1.885, 0.262, 0.028, 0.026)
outside.decal("direction", 0, 2.023, 0.454, 0.103, 0.001)
outside.box("red", 0, 1.948, 0.455, 0.014, 0.003, 0.004)
# Five-stop call station and guarded red mushroom switch on rider's right.
front.slab("edge", cut(0.537, 1.27, 0.138, 0.716, 0.012), 0.037, 0.038, 0.004)
front.box("shadow", 0.537, 1.409, 0.126, 0.257, 0.042, 0.007, 0.003)
front.decal("panel", 0.537, 1.409, 0.115, 0.23, 0.0426, "lampList")
for i in range(5):
    y = 1.25 - 0.046 * i
    front.box("shadow", 0.537, y, 0.105, 0.043, 0.043, 0.008)
    front.box("enamel", 0.537, y, 0.094, 0.034, 0.048, 0.007, 0.003)
    front.face("lampCyan", rect(0.501, y, 0.005, 0.016), 0.0485)
    front.decal(DECKS[i], 0.544, y, len(DECKS[i]) * 0.008, 0.015, 0.0486, "lampList")
front.decal("stop", 0.537, 1.03, 0.11, 0.026, 0.038)
front.disc("amber", 0.537, 0.976, 0.047, 0.043, 0.007)
front.disc("shadow", 0.537, 0.976, 0.036, 0.054, 0.012)
front.disc("red", 0.537, 0.976, 0.032, 0.076, 0.024)
front.disc("lampRed", 0.537, 0.976, 0.019, 0.0766, 0.002)
front.screws(0.537, 1.27, 0.11, 0.684, 0.038)
for x in (0.482, 0.592):
    front.box("steel", x, 0.977, 0.01, 0.089, 0.08, 0.047, 0.004)
front.box("panel_map", -0.542, 1.112, 0.093, 0.997, 0.016, 0.017, 0.004)
front.decal("serial", -0.542, 1.51, 0.081, 0.014, 0.017)
front.decal("grip", -0.542, 1.41, 0.082, 0.021, 0.017)
front.put(
    "steel",
    kit.tube(
        [
            (-0.542, 0.858, 0.012),
            (-0.542, 0.89, 0.084),
            (-0.542, 0.93, 0.088),
            (-0.542, 1.301, 0.088),
            (-0.542, 1.34, 0.084),
            (-0.542, 1.37, 0.012),
        ],
        0.014,
        24,
        1,
    ),
)
front.put("grip", round_part(0.015, 0.29, (-0.542, 1.115, 0.088), "y", 24, 0.002))

# Both slot openings are through the car shell. The passing shaft belongs to the game.
for s in (-1, 1):
    side = Wall((s * 0.62, 0, 0), (0, 0, s))
    # Continuous exterior casing, split around the light slit.
    for y, h in [(0.729, 1.458), (2.015, 0.45)]:
        side.box("skin", 0, y, 1.28, h, 0, 0.05)
    for x in (-0.491, 0.491):
        side.box("skin", x, 1.624, 0.298, 0.332, 0, 0.05)
    for x in (-0.523, 0.523):
        side.box("edge", x, 1.12, 0.076, 2.24, 0.038, 0.039, 0.007)
        side.box("shadow", x, 1.12, 0.043, 2.16, 0.042, 0.006)
        side.box("lampCyan", x, 1.533, 0.016, 0.96, 0.045, 0.005)
        side.box("lampWhite", x, 0.265, 0.022, 0.247, 0.045, 0.005)
        for y in (0.49, 0.964, 1.99):
            side.box("steel", x, y, 0.06, 0.022, 0.048, 0.008)
    for y in (1.417, 1.831):
        side.box("edge", 0, y, 0.935, 0.083, 0.019, 0.021, 0.006)
        side.box(
            "rubber",
            0,
            y + (0.026 if y < 1.6 else -0.026),
            0.718,
            0.03,
            0.029,
            0.012,
            0.003,
        )
    for x in (-0.405, 0.405):
        side.box("edge", x, 1.624, 0.126, 0.345, 0.019, 0.021, 0.004)
        side.box(
            "rubber", math.copysign(0.357, x), 1.624, 0.03, 0.347, 0.029, 0.012, 0.003
        )
        side.screws(x, 1.624, 0.058, 0.292, 0.02)
        for j in range(3):
            side.face("steel", rect(x, 1.58 + j * 0.044, 0.045, 0.006), 0.02)
    # Flanged slot surround, with two captive bottom latches.
    side.line("red", cut(0, 1.624, 0.77, 0.405, 0.024), 0.006, 0.0202)
    for k in (-1, 1):
        side.box("steel", k * 0.228, 1.429, 0.087, 0.038, 0.033, 0.017, 0.004)
        side.box("rubber", k * 0.228, 1.429, 0.054, 0.019, 0.036, 0.004)
        side.face("amber", rect(k * 0.228, 1.429, 0.021, 0.01), 0.0365)
        side.box("steel", k * 0.228, 1.819, 0.087, 0.025, 0.033, 0.017, 0.003)
        side.decal("bolt", k * 0.228, 1.819, 0.014, 0.014, 0.034)
        side.box("edge", k * 0.34, 1.274, 0.13, 0.042, 0.021, 0.006)
        side.decal("stripe", k * 0.34, 1.274, 0.113, 0.019, 0.022)
    for y, h in [(0.622, 0.733), (2.012, 0.264)]:
        side.slab("panel_map", cut(0, y, 0.944, h, 0.041), 0.012, 0.013, 0.003)
        side.screws(0, y, 0.874, h - 0.065, 0.013)
    side.slab("enamel", cut(0, 1.18, 0.94, 0.361), 0.016, 0.017, 0.004)
    side.line("shadow", cut(0, 1.18, 0.888, 0.31), 0.008, 0.0165)
    handle(side, 0, 1.128, 0.758, 0.098)
    side.slab("skin", cut(0, 0.625, 0.818, 0.574, 0.06), 0.018, 0.008, 0.002)
    side.line("red", cut(0, 0.625, 0.785, 0.538, 0.05), 0.007, 0.0185)
    side.decal("id", -0.269, 0.424, 0.167, 0.046, 0.019)
    side.decal("grip", 0, 1.283, 0.137, 0.032, 0.017)
    side.decal("vent", 0, 2.014, 0.693, 0.143, 0.013)
    for j in range(4):
        side.box("edge", 0, 1.944 + j * 0.0465, 0.699, 0.006, 0.019, 0.008)
    for k in (-1, 1):
        side.decal("warning", k * 0.326, 1.855, 0.205, 0.024, 0.02)
    side.box("edge", 0, 0.136, 0.963, 0.21, 0.023, 0.024, 0.005)
    side.box("steel", 0, 0.136, 0.913, 0.149, 0.027, 0.006)
    side.screws(0, 0.136, 0.875, 0.118, 0.028)
    side.box("shadow", 0, 0.048, 1.02, 0.049, 0.033, 0.034)

rear.box("skin", 0, 1.12, 1.34, 2.24, 0, 0.058)
for s in (-1, 1):
    rear.box("edge", s * 0.561, 1.12, 0.097, 2.24, 0.047, 0.048, 0.009)
    rear.box("rubber", s * 0.561, 1.12, 0.065, 2.178, 0.05, 0.005)
    strip(rear, s * 0.464, 1.368, 0.033, 1.387, "lampCyan")
    for y in (0.24, 0.445, 1.005, 1.817, 2.08):
        rear.box("enamel", s * 0.561, y, 0.091, 0.06, 0.057, 0.011)
        rear.decal("bolt", s * 0.561, y, 0.024, 0.024, 0.058)
    rear.box("edge", s * 0.462, 0.345, 0.095, 0.54, 0.028, 0.029, 0.004)
    rear.decal("vent", s * 0.462, 0.34, 0.078, 0.061, 0.029)
rear.slab("panel_map", cut(0, 1.519, 0.804, 1.072, 0.065), 0.018, 0.019, 0.004)
rear.line("red", cut(0, 1.519, 0.755, 1.025, 0.058), 0.008, 0.0186)
rear.screws(0, 1.519, 0.699, 0.963, 0.019)
rear.decal("serial", 0, 1.895, 0.433, 0.064, 0.019)
# Split, swept chevron painted across the aft access cover.
for s in (-1, 1):
    rear.face(
        "ice",
        [
            (s * x, y)
            for x, y in [(0.012, 1.807), (0.24, 1.426), (0.104, 1.489), (0.012, 1.643)]
        ],
        0.0187,
    )
    rear.face(
        "red",
        [(s * x, y) for x, y in [(0.012, 1.55), (0.127, 1.368), (0.012, 1.41)]],
        0.0187,
    )
rear.decal("load", 0, 1.204, 0.405, 0.143, 0.019)
rear.slab("panel_map", cut(0, 0.63, 0.803, 0.671, 0.052), 0.018, 0.019, 0.004)
rear.decal("vent", 0, 0.665, 0.632, 0.132, 0.019)
for j in range(4):
    rear.box("edge", 0, 0.602 + j * 0.042, 0.645, 0.009, 0.028, 0.011)
for k in (-1, 1):
    rear.box("enamel", k * 0.245, 0.463, 0.134, 0.057, 0.029, 0.012, 0.003)
    rear.face("shadow", cut(k * 0.245, 0.463, 0.095, 0.026, 0.007), 0.0294)
    rear.screws(k * 0.245, 0.463, 0.113, 0.03, 0.03)
rear.line("edge", cut(0, 0.63, 0.749, 0.619, 0.038), 0.008, 0.019)
rear.box("steel", 0, 0.143, 0.834, 0.24, 0.018, 0.02, 0.005)
rear.screws(0, 0.143, 0.79, 0.19, 0.019)
strip(rear, 0, 2.14, 0.68, 0.041)

# Headliner with paired luminaires, transverse handhold and return air cassette.
roof.box("skin", 0, 0, 1.34, 1.338, 0, 0.054)
for s in (-1, 1):
    roof.box("panel_map", s * 0.401, 0, 0.395, 1.216, 0.017, 0.018, 0.006)
    strip(roof, s * 0.399, 0, 0.144, 0.959, "lampWhite", 0.017)
    for y in (-0.24, 0, 0.24):
        roof.box("edge", s * 0.399, y, 0.169, 0.011, 0.05, 0.007)
    roof.screws(s * 0.401, 0, 0.31, 1.132, 0.018)
roof.slab("edge", cut(0, 0, 0.39, 1.215, 0.045), 0.022, 0.023, 0.005)
for y in (-0.41, 0.41):
    roof.box("shadow", 0, y, 0.298, 0.22, 0.025, 0.006)
    for i in range(9):
        roof.box("enamel", 0, y + (i - 4) * 0.023, 0.28, 0.011, 0.036, 0.013)
roof.box("panel_map", 0, 0, 0.348, 0.548, 0.029, 0.009, 0.003)
handle(roof, 0, 0, 0.267, 0.126)
roof.decal("grip", 0, 0.188, 0.188, 0.044, 0.03)

# Recessed plate and drain. All tread tops and the sill meet at the datum.
floor.box("skin", 0, 0.036, 1.34, 1.352, -0.021, 0.04)
floor.box("plate_map", 0, 0.066, 1.24, 1.148, 0, 0.022, 0.002)
floor.box("steel", 0, 0.676, 0.9, 0.072, 0, 0.022, 0.002)
floor.decal("stripe", 0, 0.562, 0.883, 0.047, 0.0006)
# Both sides reversed turn it half round, to read from the doorway.
floor.decal("warning", 0, 0.463, -0.285, -0.038, 0.0007)
for s in (-1, 1):
    floor.box("edge", s * 0.457, -0.574, 0.016, 0.132, 0, 0.022)
    floor.box("edge", s * 0.566, 0.065, 0.048, 1.139, 0.001, 0.003)
    for y in (-0.444, 0, 0.444):
        floor.decal("bolt", s * 0.566, y, 0.019, 0.019, 0.0016)
floor.box("shadow", 0, -0.574, 1.24, 0.132, -0.018, 0.006)
for i in range(-15, 16):
    floor.box("steel", i * 0.029, -0.574, 0.014, 0.122, 0, 0.019)
for y in (-0.611, -0.537):
    floor.box("edge", 0, y, 0.89, 0.009, -0.004, 0.015)
for s in (-1, 1):
    floor.box("edge", s * 0.534, -0.574, 0.172, 0.132, 0, 0.022)

counts = model.finish()
print("Triangle counts", counts, sum(counts.values()))

# A coarse shade stays on the corners after the moving leaves are detached.
for ob in model.made.values():
    layer = ob.data.color_attributes.active_color
    if ob.name == "screen_deck":
        ob.data.color_attributes.remove(layer)
        continue
    for entry in layer.data:
        t = 0.33 + 0.67 * entry.color[0]
        entry.color = (t, t, t, 1)

for key, m in model.mats.items():
    tree = m.node_tree
    bs = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    color = bs.inputs["Base Color"]
    if key.startswith("lamp"):
        bs.inputs["Emission Color"].default_value = color.default_value
        bs.inputs["Emission Strength"].default_value = 3 if key == "lampWhite" else 1.65
    for kind in (
        ["stencils"]
        if key in ("stencils", "lampList")
        else [key.split("_")[0] + "-" + suffix for suffix in ("color", "normal")]
        if key.endswith("_map")
        else []
    ):
        tex = tree.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(
            str(HERE / ("liftcar-" + kind + ".jpg")), check_existing=True
        )
        if kind.endswith("normal"):
            tex.image.colorspace_settings.name = "Non-Color"
            normal = tree.nodes.new("ShaderNodeNormalMap")
            tree.links.new(tex.outputs[0], normal.inputs["Color"])
            tree.links.new(normal.outputs[0], bs.inputs["Normal"])
        else:
            tree.links.new(tex.outputs[0], color)
            if key == "lampList":
                tree.links.new(tex.outputs[0], bs.inputs["Emission Color"])
                bs.inputs["Emission Strength"].default_value = 0.86

for obj in model.made.values():
    mesh = obj.data
    uv = mesh.uv_layers.active.data
    for p in mesh.polygons:
        key = mesh.materials[p.material_index].name
        for i in p.loop_indices:
            x, z, y = mesh.vertices[mesh.loops[i].vertex_index].co
            if key == "screen_deck":
                uv[i].uv = (0.5 - x / 0.6, 0.5 + (y - 2.005) / 0.14)
            elif key == "plate_map":
                uv[i].uv *= 2
            elif key == "panel_map":
                uv[i].uv *= 1.25

# Keep the export independent of the preview's lights, display sample and door poses.
screen = model.made["screen_deck"].data
assert len(screen.polygons) == 1 and len(screen.vertices) == 4
assert screen.polygons[0].normal.y > 0.999
for ob in model.made.values():
    assert ob.matrix_world == Matrix.Identity(4)
if sum(counts.values()) > 12000:
    raise ValueError(f"Lift over budget: {counts}")
if "check" not in args:
    model.export(str(OUT))
    print(kit.pack.pack(str(OUT), ("POSITION",)))



def preview():
    scene.render.engine = "BLENDER_EEVEE"
    scene.eevee.taa_render_samples = 32
    scene.view_settings.view_transform = "AgX"
    scene.render.resolution_x, scene.render.resolution_y = 1000, 900
    scene.world = bpy.data.worlds.new("shaft")
    scene.world.color = (0.016, 0.023, 0.039)
    scene.view_settings.exposure = -0.85
    # Multiply the same corner shade the loader sees into the preview.
    for mat in model.mats.values():
        tree = mat.node_tree
        bs = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
        base = bs.inputs["Base Color"]
        mult = tree.nodes.new("ShaderNodeMixRGB")
        mult.blend_type = "MULTIPLY"
        mult.inputs[0].default_value = 1
        mult.inputs[1].default_value = base.default_value
        if base.is_linked:
            tree.links.new(base.links[0].from_socket, mult.inputs[1])
        vc = tree.nodes.new("ShaderNodeVertexColor")
        vc.layer_name = "shade"
        tree.links.new(vc.outputs[0], mult.inputs[2])
        tree.links.new(mult.outputs[0], base)
    # Preview only. The game supplies the current destination on this face.
    tree = model.mats["screen_deck"].node_tree
    bs = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    tex = tree.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(
        str(HERE / "liftcar-stencils.jpg"), check_existing=True
    )
    mapping = tree.nodes.new("ShaderNodeMapping")
    mapping.inputs["Location"].default_value = (0.674, 0.164, 0)
    mapping.inputs["Scale"].default_value = (0.32, 0.073, 1)
    tree.links.new(
        tree.nodes.new("ShaderNodeTexCoord").outputs["UV"], mapping.inputs[0]
    )
    tree.links.new(mapping.outputs[0], tex.inputs[0])
    tree.links.new(tex.outputs[0], bs.inputs["Emission Color"])
    bs.inputs["Roughness"].default_value = 0.67
    bs.inputs["Specular IOR Level"].default_value = 0.09
    bs.inputs["Emission Strength"].default_value = 1.6

    def area(p, target, energy, w, h, col):
        data = bpy.data.lights.new("fixture", "AREA")
        data.energy = energy
        data.shape = "RECTANGLE"
        data.size = w
        data.size_y = h
        data.color = col
        ob = bpy.data.objects.new("fixture", data)
        scene.collection.objects.link(ob)
        ob.location = kit.TO_BLENDER @ Vector(p)
        ob.rotation_euler = (
            (kit.TO_BLENDER @ (Vector(target) - Vector(p)))
            .to_track_quat("-Z", "Y")
            .to_euler()
        )

    for s in (-1, 1):
        area((s * 0.399, 2.17, 0), (s * 0.399, 0, 0), 26, 0.15, 0.96, (0.8, 0.93, 1))
        area(
            (s * 0.464, 1.37, -0.591),
            (s * 0.464, 1.37, 0),
            6,
            0.05,
            1.38,
            (0.32, 0.84, 1),
        )
        area((s * 0.55, 1.52, 0), (0, 1.52, 0), 4, 0.96, 0.07, (0.42, 0.8, 1))
    area((0, 2.14, -0.591), (0, 1.65, 0.61), 8, 0.65, 0.05, (0.81, 0.93, 1))
    area((0, 1.95, 1.84), (0, 1, 0.54), 37, 1, 1, (0.87, 0.94, 1))
    cam = bpy.data.objects.new("rider", bpy.data.cameras.new("eye"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.data.clip_start = 0.015
    views = [
        ("door", (0, 1.6, -0.292), (0, 1.454, 0.64), 95),
        ("left", (0.29, 1.6, 0), (-0.62, 1.38, 0), 89),
        ("right", (-0.29, 1.6, 0), (0.62, 1.38, 0), 89),
        ("rear", (0, 1.6, 0.32), (0, 1.25, -0.64), 88),
        ("up", (0, 1.6, 0), (0, 2.24, 0), 101),
        ("down", (0, 1.6, 0), (0, 0, 0), 52),
        ("controls", (-0.368, 1.6, 0.098), (-0.534, 1.297, 0.60), 68),
        ("outside", (-0.3, 1.6, 2.3), (0.035, 1.149, 0.43), 78),
    ]
    for name, eye, aim, fov in views:
        if name in ("up", "down"):
            cam.data.sensor_fit = "HORIZONTAL"
        if name == "outside":
            model.made["door_L"].location.x = 0.45
            model.made["door_R"].location.x = -0.45
        cam.location = kit.TO_BLENDER @ Vector(eye)
        direction = kit.TO_BLENDER @ (Vector(aim) - Vector(eye))
        cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        if name in ("up", "down"):
            cam.rotation_euler = (math.pi if name == "up" else 0, 0, 0)
        cam.data.angle = math.radians(fov)
        scene.render.filepath = str(RENDERS / (name + ".png"))
        bpy.ops.render.render(write_still=True)


if "preview" in args:
    preview()
