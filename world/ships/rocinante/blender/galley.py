"""Rocinante mess, after frames 35-37. Blender background factory startup.
-- maps regenerates the tiles. -- <round> [final] renders all three Eevee views.
Without arguments, pack the game mesh. Local drawing axes right, up, toward entry.
"""

import math, os, sys
import bpy, bmesh
from mathutils import Vector, Matrix
import numpy as np
from math import sin, cos, radians, pi, tau

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(os.path.join(HERE, "..", "galley.glb"))
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(HERE, "../../..", "droids"))
import kit

args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
# blender → rocinante → ships → world → wt → lane root
R = os.path.abspath(os.path.join(HERE, *[".."] * 5, "renders", "galley")) + os.sep
os.makedirs(R, exist_ok=True)
CAM = {
    35: (-2.59, 1.68, 7.98, 5.73, -4.05, -0.24, 1494),
    36: (0.856, 1.237, 5.69, -3.234, -0.974, 0.02, 1521),
    37: (0.374, 1.1245, 6.022, 64.2165, 13.2796, 2.4311, 1640.3),
}
L = 9.15
X = -1.15


def game(p):
    return (X - p[0], p[1], L - p[2])


def rgb(h):
    return tuple((int(h[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))


palette = dict(
    panel_map="42505b",
    plate_map="363f47",
    ink="090e14",
    joint="171d24",
    hull="252e37",
    frame="333e48",
    slate="53616b",
    alloy="87939a",
    silver="becacf",
    pearl="bcc8cc",
    porcelain="dbdede",
    red="92212e",
    wine="771027",
    blue="184585",
    rubber="10171e",
    leaf="235437",
    mossDark="0b201f",
    sprig="458362",
    mossDeep="1e4543",
    sage="52815a",
    sprout="89ac73",
    moss="123123",
    lampGarden="e3f5f8",
    lampIce="64eaff",
    lampStrip="d7e8ff",
    lampTable="d3e3e0",
    lampDot="e0faff",
    lampShelf="eae9ff",
    screenCoffee="66c2e0",
    screen="051824",
    screenAqua="44abae",
    screenPale="9ec7d1",
    screenGrid="103340",
    screenGold="ff9639",
    screenRed="912432",
    screenFeed="092034",
)


# Relief in metres, periodic derivatives and an AO bake on the neighbouring
# tiles. Card and image writer adapted from tardis/blender/hall/hall.py.
def shade(h, size, reach, out, samples=12):
    """The relief's own shade: its height as a mesh with eight copies round it, baked onto a card."""
    fine = max(1, h.shape[1] // 512)
    low = h[::fine, ::fine]
    rows, cols = low.shape
    x, y = np.meshgrid(np.arange(cols + 1) / cols * size[0], np.arange(rows + 1) / rows * size[1])
    z = np.pad(low, ((0, 1), (0, 1)), mode="wrap")
    verts = np.stack([x, y, z], -1).reshape(-1, 3).astype(np.float32)
    a = (np.arange(rows)[:, None] * (cols + 1) + np.arange(cols)[None]).ravel()
    faces = np.stack([a, a + 1, a + cols + 2, a + cols + 1], -1).astype(np.int32)
    mesh = bpy.data.meshes.new("relief")
    mesh.vertices.add(len(verts))
    mesh.vertices.foreach_set("co", verts.ravel())
    mesh.loops.add(faces.size)
    mesh.loops.foreach_set("vertex_index", faces.ravel())
    mesh.polygons.add(len(faces))
    mesh.polygons.foreach_set("loop_start", np.arange(len(faces), dtype=np.int32) * 4)
    mesh.update(calc_edges=True)
    mesh.materials.append(bpy.data.materials.new("relief"))
    made = []
    for i in (0, -1, 1):
        for j in (0, -1, 1):
            o = bpy.data.objects.new("relief", mesh)
            o.location = (i * size[0], j * size[1], 0)
            sc.collection.objects.link(o)
            made.append(o)
    card = bpy.data.meshes.new("card")
    top = float(h.max()) + 0.01
    card.from_pydata(
        [(0, 0, top), (size[0], 0, top), (size[0], size[1], top), (0, size[1], top)], [], [(0, 1, 2, 3)]
    )
    uv = card.uv_layers.new()
    for k, at in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
        uv.data[k].uv = at
    m = bpy.data.materials.new("card")
    m.use_nodes = True
    slot = m.node_tree.nodes.new("ShaderNodeTexImage")
    m.node_tree.nodes.active = slot
    card.materials.append(m)
    flat = bpy.data.objects.new("card", card)
    sc.collection.objects.link(flat)
    img = bpy.data.images.new("shade", out[0], out[1], float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    slot.image = img
    bpy.ops.object.select_all(action="DESELECT")
    made[0].select_set(True)
    flat.select_set(True)
    bpy.context.view_layer.objects.active = flat
    sc.cycles.samples = samples
    sc.world.light_settings.distance = reach
    bpy.ops.object.bake(
        type="AO",
        use_selected_to_active=True,
        cage_extrusion=0.0,
        max_ray_distance=0.5,
        margin=0,
        use_clear=True,
    )
    ao = np.array(img.pixels[:], np.float32).reshape(out[1], out[0], 4)[:, :, 0]
    for o in made + [flat]:
        bpy.data.objects.remove(o)
    return ao


def save(name, pixels, srgb=False, quality=90):
    if pixels.ndim == 2:
        pixels = np.repeat(pixels[..., None], 3, axis=2)
    p = np.clip(pixels, 0, 1).astype(np.float32)
    if srgb:
        p = np.where(p <= 0.0031308, p * 12.92, 1.055 * p ** (1 / 2.4) - 0.055)
    h, w = p.shape[:2]
    img = bpy.data.images.new(name, w, h)
    img.pixels[:] = np.concatenate([p, np.ones((h, w, 1), np.float32)], 2).ravel()
    img.filepath_raw = os.path.join(HERE, name + ".jpg")
    img.file_format = "JPEG"
    img.save(quality=quality)
    bpy.data.images.remove(img)
    print("WROTE", name, w, h, os.path.getsize(os.path.join(HERE, name + ".jpg")))


def tiles():
    global sc
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.world = bpy.data.worlds.new("tile world")
    N = 1024
    v, u = (np.mgrid[0:N, 0:N].astype(np.float32) + 0.5) / N
    rng = np.random.default_rng(953)

    def cloud(a, b):
        fy = np.fft.fftfreq(N)[:, None]
        fx = np.fft.rfftfreq(N)[None, :]
        mask = np.exp(-((fx * a) ** 2) - (fy * b) ** 2)
        tile = np.fft.irfft2(np.fft.rfft2(rng.normal(size=u.shape)) * mask, s=u.shape)
        return (tile / tile.std()).astype(np.float32)

    def bake(name, h, c):
        ao = shade(h, (1, 1), 0.029, (N, N))
        dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * (N / 2)
        dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * (N / 2)
        n = np.stack([-dx, -dy, np.ones_like(h)], -1)
        n /= np.linalg.norm(n, axis=2, keepdims=True)
        save("galley-" + name + "-color", c * (0.47 + 0.53 * ao[..., None]), True, 93)
        save("galley-" + name + "-normal", n * 0.5 + 0.5, False, 96)

    grain = cloud(2, 2)
    brush = cloud(29, 2)
    broad = cloud(164, 100)
    seam = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v))
    recess = np.clip(1 - seam / 0.0038, 0, 1)
    lip = np.exp(-(((seam - 0.006) / 0.002) ** 2))
    # Variable enamel thickness, drag lines and tiny peened screw heads
    screw = np.hypot(np.minimum(u, 1 - u) - 0.027, np.minimum(v, 1 - v) - 0.025)
    stud = np.clip((0.006 - screw) / 0.0018, 0, 1)
    cut = np.exp(-(((screw - 0.007) / 0.0014) ** 2))
    slot = stud * np.clip(1 - abs(abs(u - 0.5) - 0.474) / 0.0016, 0, 1)
    h = (
        0.000026 * grain
        + 0.000023 * brush
        + 0.00022 * cloud(32, 32)
        - 0.002 * recess
        + 0.00032 * lip
        + 0.001 * stud
        - 0.0009 * (slot + cut)
    )
    wear = np.clip(0.7 + brush * 0.16 + broad * 0.21, 0, 1) * lip
    paint = (
        1
        + 0.064 * broad
        + 0.044 * brush
        + 0.035 * grain
        - 0.69 * recess
        + 0.39 * wear
        + 0.31 * stud
        - 0.5 * (slot + cut)
    )
    bake("panel", h, paint[..., None] * rgb("43515d"))
    # Raised short ovals, staggered by half a row.
    rx = (u * 40 + np.floor(v * 40) * 0.5) % 1 - 0.5
    ry = v * 40 % 1 - 0.5
    dist = np.hypot(rx * 1.14, ry)
    tread = np.clip((0.266 - dist) / 0.101, 0, 1)
    h = 0.00132 * tread + 0.000018 * grain + 0.000032 * brush - 0.002 * recess
    paint = (
        0.88
        + 0.061 * broad
        + 0.048 * grain
        + 0.053 * brush
        + 0.36 * tread
        - 0.19 * np.exp(-(((dist - 0.278) / 0.039) ** 2))
        - 0.48 * recess
    )
    bake("plate", h, paint[..., None] * rgb("39434c"))


if "maps" in args:
    tiles()
    kit.reset()

kit.reset()
model = kit.Model(
    "galley",
    {
        k: (
            rgb(c),
            0.41 if k in ("alloy", "silver", "plate_map", "wine") else 0.49,
            0.57 if k in ("silver", "alloy", "frame", "plate_map") else 0.12,
        )
        for k, c in palette.items()
    },
    dict(rays=12 if not args or "final" in args else 3, reach=0.24, floor=0),
)
node = "galley"


# Each run is drawn in its own plane. The front is +z, out from the wall.
def wall(x=0, z=0, angle=0):
    global O, A
    O = Vector((x, 0, z))
    A = Matrix.Rotation(radians(angle), 3, "Y")


wall()


def pos(x, y, z):
    return O + A @ Vector((x, y, z))


fixtures = []


def put(m, bm, n=None, s=35):
    n = n or node
    if n not in model.nodes:
        model.node(n)
    for v in bm.verts:
        v.co = game(O + A @ v.co)
    bm.normal_update()
    if m.startswith(("lamp", "screen")):
        v = np.array([tuple(p.co) for p in bm.verts])
        fixtures.append((m, n, (v.max(0) + v.min(0)) / 2, v.max(0) - v.min(0)))
    model.add(n, m, bm, s)


def face(m, pts, n=None):
    bm = bmesh.new()
    bm.faces.new([bm.verts.new(p) for p in pts])
    put(m, bm, n)


def box(m, x, y, z, w, h, d, b=0, n=None):
    if d <= 0.007:
        face(m, [(x + i * w / 2, y + j * h / 2, z + d / 2) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], n)
    elif h <= 0.004:
        face(m, [(x + i * w / 2, y + h / 2, z + j * d / 2) for i, j in ((-1, 1), (1, 1), (1, -1), (-1, -1))], n)
    else:
        put(m, kit.box(w, h, d, (x, y, z), b if b > 0.01 else 0), n)


def rod(m, x, y, z, r, h, axis="y", q=10, b=0, n=None):
    if h < 0.01 and axis == "y":
        face(
            m,
            [
                (
                    x + r * sin(i * tau / q),
                    y + (-1 if m.startswith("lamp") else 1) * h / 2,
                    z + r * cos(i * tau / q),
                )
                for i in (reversed(range(q)) if m.startswith("lamp") else range(q))
            ],
            n,
        )
    else:
        put(m, kit.cylinder(r, h, (x, y, z), axis, q, 0), n, 55)


def pipe(m, path, r, q=5, steps=1, n=None):
    put(m, kit.tube(path, r, q, steps), n, 60)


def spin(m, x, y, z, profile, q=16, axis="y", n=None):
    bm = kit.lathe(profile, q)
    if axis == "z":
        kit.turn(bm, "x", 90)
    put(m, kit.move(bm, x, y, z), n, 52)


def bevel(w, h, b):
    return [
        (i * (w / 2 - u), j * (h / 2 - v))
        for i, j in [(1, 1), (-1, 1), (-1, -1), (1, -1)]
        for u, v in ([(0, b), (b, 0)] if i == j else [(b, 0), (0, b)])
    ]


def slab(m, x, y, z, w, h, d, r=0.022, b=0, n=None):
    if d <= 0.012:
        bm = bmesh.new()
        bm.faces.new([bm.verts.new((x + u, y + v, z + d / 2)) for u, v in bevel(w, h, r)])
        put(m, bm, n)
    else:
        put(m, kit.extrude(bevel(w, h, r), d, b, "xy", (x, y, z)), n)


def loop(m, x, y, z, w, h, r, t, n=None):
    pts = [(x + u, y + v, z) for u, v in bevel(w, h, r)]
    for a, b in zip(pts, pts[1:] + pts[:1]):
        u, v = Vector(a), Vector(b)
        e = (v - u).normalized().cross(Vector((0, 0, 1))) * t
        face(m, [u + e, v + e, v - e, u - e], n)


def bar(m, x, y, z, w, h, d, n=None):
    box(m, x, y, z, w, h, d, 0, n)


def grip(x, y, z, w, h, r=0.012):
    if h > w:
        path = [
            (x, y + a, z + b)
            for a, b in [
                (-h / 2, 0),
                (-h / 2, 0.055),
                (0.035 - h / 2, 0.079),
                (h / 2 - 0.035, 0.079),
                (h / 2, 0.055),
                (h / 2, 0),
            ]
        ]
    else:
        path = [
            (x + a, y, z + b)
            for a, b in [
                (-w / 2, 0),
                (-w / 2, 0.05),
                (0.03 - w / 2, 0.07),
                (w / 2 - 0.03, 0.07),
                (w / 2, 0.05),
                (w / 2, 0),
            ]
        ]
    pipe("alloy", path, r, 5, 1)


lights = []


def light(x, y, z, power, size, aim=(0, -1, 0), color=(0.267, 0.694, 1)):
    lights.append((pos(x, y, z), power, size, A @ Vector(aim), color))


# Bay. Inside mitres share a continuous stainless work surface.
w, l, depth = 0.64, 1.435, 0.502
ang = 46.95
c, s = cos(radians(ang)), sin(radians(ang))
ex, ez = w + 2.022 * c, 2.022 * s
end = 3.11


def counter(x0, x1, back0, back1, drawers):
    mid = (x0 + x1) / 2
    width = x1 - x0
    plan = [(back0, 0), (back1, 0), (x1, depth), (x0, depth)]
    put("alloy", kit.extrude(plan, 0.103, 0.009, "xz", (0, 0.898, 0)))
    bar("alloy", mid, 0.908, depth + 0.002, width - 0.009, 0.008, 0.013)
    bar("joint", mid, 0.426, depth / 2 - 0.022, width, 0.814, depth - 0.04)
    bar("ink", mid, 0.045, depth - 0.09, width, 0.11, 0.07)
    for i in range(drawers):
        bar(
            "lampStrip",
            x0 + (i + 0.5) * width / drawers,
            0.119,
            depth - 0.004,
            width / drawers - 0.045,
            0.018,
            0.025,
        )
    light(mid, 0.48, depth + 0.49, 7.4, (width, 0.58), (0, 0, -1))
    light(mid, 0.074, depth + 0.019, 0.535, (width - 0.04, 0.04), (0, -1, 1))
    for i in range(drawers):
        x = x0 + (i + 0.5) * width / drawers
        a = width / drawers - 0.012
        for y in (0.313, 0.645):
            box("panel_map", x, y, depth - 0.014, a, 0.329, 0.05)
            slab("ink", x, y - 0.014, depth + 0.014, a - 0.089, 0.242, 0.008, 0.014)
            slab("joint", x, y - 0.014, depth + 0.021, a - 0.113, 0.222, 0.009, 0.011)
            bar("rubber", x, y + 0.15, depth + 0.013, 0.21, 0.03, 0.021)
            bar("silver", x, y + 0.158, depth + 0.025, 0.185, 0.006, 0.004)
            for j in range(3):
                bar("red", x - 0.19 + j * 0.012, y + 0.069, depth + 0.027, 0.007, 0.028, 0.002)
            for dx in [-0.1, 0.1]:
                bar("red", x + dx, y + 0.06, depth + 0.027, 0.155, 0.003, 0.002)
            put(
                "slate",
                kit.extrude(
                    [(-0.032, 0), (0, 0.052), (0.032, 0)],
                    0.002,
                    0,
                    "xy",
                    (x + a * 0.32, y - 0.09, depth + 0.028),
                ),
            )
            bar("joint", x + a * 0.32, y - 0.074, depth + 0.03, 0.026, 0.008, 0.003)


def flutes(x, y, z, wid, h=0.315):
    bar("frame", x, y, z, wid, h, 0.055)
    for i in range(6):
        yy = y + (i - 2.5) * h / 6
        bar("alloy", x, yy, z + 0.032, wid - 0.012, h / 6 - 0.007, 0.025)
        bar("lampStrip", x, yy + 0.018, z + 0.046, wid - 0.018, 0.003, 0.004)
        bar("silver", x, yy - 0.018, z + 0.046, wid - 0.02, 0.004, 0.005)
    for sign in [-1, 1]:
        bar("silver", x + sign * (wid / 2 - 0.01), y, z + 0.038, 0.014, h, 0.02)


def garden(x, y, z, rx, ry):
    bar("ink", x, y, z - 0.035, 2 * rx + 0.226, 1.17, 0.065)
    pts = [(rx * cos(tau * i / 48), ry * sin(tau * i / 48)) for i in range(48)]
    put("lampGarden", kit.extrude(pts, 0.014, 0, "xy", (x, y, z + 0.005)))
    pipe("frame", [(x + a, y + b, z + 0.016) for a, b in pts + [pts[0]]], 0.014, 5, 1)
    for sign in [-1, 1]:
        if rx > 0.49:
            grip(x + sign * (rx + 0.055), y, z, 0.02, 0.51, 0.014)
    light(x, y, z + 0.14, 26, (rx * 1.8, ry * 1.8), (0, 0, 1), (0.8, 1, 0.97))
    light(x, y + 0.01, z + 0.31, 9, (rx * 1.55, ry * 1.55), (0, 0, -1), (0.8, 1, 0.91))
    rng = np.random.default_rng(73)
    for i in range(48):
        t = tau * (i + rng.random()) / 48
        reach = rng.uniform(0.286, 0.729)
        if i % 5 == 0:
            reach = 0.785

        def point(f, off=0):
            return (
                x + rx * f * cos(t) + off * sin(t),
                y + ry * f * sin(t) - off * cos(t),
                z + 0.018 + 0.027 * (1 - f),
            )

        pipe("moss", [point(0.995), point(reach)], 0.0024, 3, 1)
        for j in range(8):
            k = reach + j * (0.96 - reach) / 8
            u = (-1) ** j * rng.uniform(0.023, 0.103)
            verts = [point(k + 0.04), point(k - 0.016, u * 0.42), point(k - 0.06, u), point(k + 0.035, u * 0.52)]
            bm = bmesh.new()
            face = bm.faces.new([bm.verts.new(v) for v in verts])
            face.normal_update()
            if face.normal.z < 0:
                face.normal_flip()
            put(rng.choice(["moss", "leaf", "sage", "sprout", "leaf"]), bm)


# End wall, two suspended taps.
bar("hull", -0.35, 1.17, -0.109, 2.06, 2.34, 0.18)
counter(-l + depth, w - depth * math.tan(radians(ang / 2)), -l, w, 2)
garden(0, 1.537, 0, 0.5, 0.493)
bar("lampShelf", -1.007, 1.54, 0.003, 0.624, 0.532, 0.021)
light(-0.98, 1.56, 0.12, 15, (0.48, 0.47), (0, 0, 1))
bar("panel_map", -1.007, 1.956, 0.034, 0.624, 0.298, 0.079)
for x in (-1.109, -0.876):
    flutes(x, 1.106, 0.049, 0.286)
    bar("screenRed", x, 1.954, 0.076, 0.099, 0.16, 0.015, "screen_tap_" + str(1 if x < -1 else 2))
    bar("ink", x, 1.956, 0.086, 0.109, 0.017, 0.006)
    for i in range(4):
        bar("red", x - 0.036 + i * 0.024, 1.95, 0.091, 0.006, 0.137, 0.004)
    for i in range(3):
        bar("pearl", x - 0.03 + i * 0.022, 2.025, 0.091, 0.017, 0.006, 0.004)
    rod("ink", x, 1.704, 0.132, 0.032, 0.21, q=8)
    for y, r, h in [(1.746, 0.055, 0.022), (1.59, 0.083, 0.045), (1.558, 0.051, 0.023)]:
        rod("frame", x, y, 0.132, r, h, q=9, b=0.004)
    for j in range(6):
        rod("silver", x + 0.057 * sin(j * pi / 3), 1.558, 0.132 + 0.057 * cos(j * pi / 3), 0.012, 0.047, q=4)
    pipe(
        "alloy",
        [
            (x - 0.041, 1.83, 0.15),
            (x - 0.026, 1.74, 0.16),
            (x, 1.69, 0.15),
            (x + 0.025, 1.72, 0.15),
            (x + 0.04, 1.83, 0.15),
        ],
        0.006,
    )
    spin("ink", x, 1.27, 0.15, [(0, 0), (0.046, 0), (0.062, 0.077), (0.06, 0.113), (0, 0.113)], 12)
    rod("wine", x, 1.359, 0.15, 0.064, 0.017)
    bar("lampStrip", x, 1.265, 0.081, 0.28, 0.012, 0.015)
bar("ink", 0.475, 1.944, 0.014, 0.155, 0.108, 0.013)
for i, a in enumerate((0.06, 0.112, 0.064)):
    bar("slate", 0.475, 1.971 - i * 0.025, 0.023, a, 0.007, 0.003)

# Port lockers, transverse canisters
wall(-l, 0, 90)
bar("hull", -0.436, 1.17, -0.08, 0.872, 2.34, 0.146)
counter(-1.77, -depth, -1.77, 0, 2)
bar("lampShelf", -0.646, 1.545, 0.011, 1.143, 0.579, 0.044)
bar("panel_map", -0.626, 1.96, 0.045, 1.18, 0.319, 0.13)
bar("joint", -0.626, 1.99, 0.112, 1.045, 0.188, 0.012)
for i in range(4):
    flutes(-0.337 - i * 0.255, 1.109, 0.053, 0.252)
# Two tiers with collars, blue indexing tabs and a pull-out cradle per stack.
for i in range(7):
    x = -0.084 - i * 0.153
    for y in [1.426, 1.571]:
        rod("pearl", x, y, 0.019, 0.055, 0.183, "z", 10)
        rod("alloy", x, y, 0.096, 0.058, 0.021, "z", 10)
        rod("porcelain", x, y, 0.109, 0.050, 0.018, "z", 12)
        rod("pearl", x, y, 0.123, 0.043, 0.012, "z", 12)
        bar("blue", x, y + 0.057, 0.037, 0.043, 0.01, 0.101)
        bar("slate", x, y - 0.064, 0.048, 0.116, 0.013, 0.142)
    bar("slate", x, 1.303, 0.074, 0.148, 0.079, 0.134)
    bar("alloy", x, 1.303, 0.148, 0.133, 0.055, 0.012)
    bar("frame", x, 1.303, 0.16, 0.097, 0.035, 0.009)
bar("frame", -0.039, 1.511, 0.056, 0.022, 0.49, 0.126)
bar("slate", -0.583, 1.266, 0.067, 1.129, 0.023, 0.135)
light(-0.683, 1.71, 0.246, 4, (1.05, 0.12), (0, -1, -0.5), (0.78, 0.89, 1))
bar("lampStrip", -0.607, 1.791, 0.104, 1.08, 0.022, 0.04)
wall()
bar("panel_map", -2.154, 1.115, 1.59, 0.211, 2.23, 1.58)
wall(-1.516, 0.892, 72.25)
bar("alloy", -1.627, 1.117, -0.157, 0.038, 2.224, 0.305)
bar("joint", -0.81, 1.115, -0.158, 1.615, 2.23, 0.312)
bar("silver", -1.623, 1.115, -0.151, 0.024, 2.23, 0.334)
bar("frame", -1.639, 1.115, -0.151, 0.009, 2.23, 0.298)
for y in (0.374, 1.095, 1.806):
    for i, x in enumerate([-0.401, -1.193]):
        sign = 1 if i else -1
        box("alloy", x, y, 0.024, 0.776, 0.696, 0.052, 0.012)
        slab("frame", x, y, 0.052, 0.604, 0.549, 0.008, 0.018)
        slab("pearl", x, y, 0.059, 0.587, 0.536, 0.012, 0.014)
        for edge in (-1, 1):
            bar("silver", x + edge * 0.377, y, 0.055, 0.012, 0.663, 0.016)
        latch = x + sign * 0.314
        bar("ink", latch, y, 0.071, 0.046, 0.081, 0.018)
        for dy in (-0.027, 0.027):
            rod("silver", latch, y + dy, 0.084, 0.013, 0.012, "z", 8)
        pipe(
            "joint",
            [
                (latch, y + 0.02, 0.078),
                (latch, y + 0.02, 0.104),
                (latch, y - 0.12, 0.104),
                (latch, y - 0.12, 0.073),
            ],
            0.008,
            7,
            1,
        )
        rod("silver", latch, y + 0.02, 0.104, 0.014, 0.02, "z", 8)
        for dy in (-0.32, 0.32):
            bar("slate", x - sign * 0.318, y + dy, 0.053, 0.089, 0.032, 0.022)
    bar("frame", -0.797, y + 0.357, 0.018, 1.589, 0.013, 0.039)
light(-0.85, 1.42, 0.71, 29, (1.36, 1.42), (0, 0, -1), (0.74, 0.91, 1))
wall()
light(-1.96, 1.38, 2.674, 18, (0.27, 1.48), (0, 0, -1), (0.23, 0.57, 1))

# Starboard angled bank and return
wall(w, 0, -ang)
k = depth * math.tan(radians(ang / 2))
bar("frame", 1.011, 1.15, -0.089, 2.022, 2.3, 0.17)
counter(k, 2.022 - depth * math.tan(radians((90 - ang) / 2)), 0, 2.022, 2)
bar("lampShelf", 0.392, 1.58, 0.002, 0.695, 1.11, 0.024)
bar("alloy", 0.431, 1.72, 0.157, 0.626, 0.031, 0.316)
bar("alloy", 0.431, 1.298, 0.157, 0.626, 0.039, 0.316)
light(0.38, 1.69, 0.36, 14, (0.5, 0.3), (0, -1, 1))
for j in range(2):
    x = 0.397 + j * 0.259
    bar("ink", x, 1.108, 0.267, 0.214, 0.326, 0.323)
    box("slate", x, 1.243, 0.383, 0.204, 0.078, 0.119, 0.008)
    bar("screenCoffee", x, 1.245, 0.444, 0.125, 0.046, 0.005, "screen_coffee_" + str(j + 1))
    bar("rubber", x, 1.11, 0.434, 0.123, 0.187, 0.016)
    rod("silver", x, 1.177, 0.463, 0.017, 0.062)
    rod("ink", x, 0.965, 0.443, 0.082, 0.029)
    bar("alloy", x, 1.192, 0.454, 0.09, 0.024, 0.037)
    for dz in (0.327, 0.405):
        bar("alloy", x, 0.978, dz, 0.168, 0.012, 0.009)
for i in range(4):
    flutes(0.841 + i * 0.324, 1.101, 0.068, 0.318)
for j in range(3):
    x = 1.01 + j * 0.38
    box("panel_map", x, 1.852, 0.091, 0.373, 0.459, 0.192, 0.007)
    slab("slate", x, 1.852, 0.196, 0.339, 0.395, 0.019, 0.029)
    for a in (-0.101, 0.101):
        slab("ink", x + a, 1.846, 0.21, 0.054, 0.119, 0.017, 0.013)
        bar("alloy", x + a + 0.022, 1.85, 0.22, 0.007, 0.089, 0.009)
    bar("pearl", x, 1.851, 0.208, 0.024, 0.096, 0.003)
    for sign in [-1, 1]:
        bar("alloy", x, 1.851 + sign * 0.191, 0.211, 0.079, 0.018, 0.011)
bar("joint", 1.41, 1.449, 0.095, 1.125, 0.36, 0.203)
bar("alloy", 1.41, 1.453, 0.201, 1.11, 0.292, 0.013)
bar("ink", 1.467, 1.447, 0.215, 0.889, 0.242, 0.025)
bar("lampShelf", 1.467, 1.447, 0.231, 0.801, 0.184, 0.01)
bar("silver", 1.467, 1.447, 0.241, 0.811, 0.016, 0.023)
bar("red", 1.928, 1.46, 0.214, 0.043, 0.082, 0.022)
grip(1.858, 1.448, 0.224, 0.018, 0.196)
bar("lampStrip", 1.41, 1.283, 0.201, 1.22, 0.008, 0.019)
wall(ex, ez, -90)
bar("frame", 0.774, 1.15, -0.16, 1.548, 2.3, 0.138)
counter(depth * math.tan(radians((90 - ang) / 2)), end - ez, 0, end - ez, 2)
garden(0.834, 1.5, 0.117, 0.471, 0.509)
bar("ink", 1.873, 1.172, 0.265, 0.179, 1.88, 0.09)
bar("lampIce", 1.86, 1.204, 0.322, 0.019, 1.187, 0.014)
light(1.86, 1.204, 0.363, 13, (0.09, 1.187), (0, 0, 1), (0.21, 0.67, 1))
wall()


# Dining island. Rounded perimeter, steel apron, opal face.
def island():
    wall(-1.219, 4.416, -15.6)
    # End chamfer tangencies in the island plane from the two opposite views.
    contour = [
        (1.273, 0.871),
        (1.207, 0.914),
        (1.113, 0.896),
        (0.584, 0.825),
        (-0.512, 0.712),
        (-1.001, 0.642),
        (-1.093, 0.616),
        (-1.139, 0.568),
        (-1.273, 0.407),
        (-1.812, -0.393),
        (-1.814, -0.439),
        (-1.802, -0.506),
        (-1.712, -0.569),
        (-1.05, -0.969),
        (-0.964, -0.986),
        (-0.57, -0.96),
        (0.697, -0.883),
        (0.835, -0.858),
        (1.363, -0.619),
        (1.478, -0.555),
        (1.552, -0.494),
        (1.565, -0.434),
        (1.515, -0.365),
        (1.397, -0.244),
    ]
    put("panel_map", kit.extrude(contour, 0.218, 0.005, "xz", (0, 0.765, 0)))
    put("lampTable", kit.extrude(contour, 0.017, 0.002, "xz", (0, 0.882, 0)))
    put("silver", kit.extrude(contour, 0.011, 0, "xz", (0, 0.64, 0)))
    put("joint", kit.extrude(contour, 0.012, 0, "xz", (0, 0.649, 0)))
    for sign in (-1, 1):
        box("frame", sign * 0.702, 0.324, 0, 0.26, 0.638, 0.51, 0.027)
        box("alloy", sign * 0.702, 0.049, 0, 0.38, 0.098, 0.685, 0.021)
        box("hull", sign * 0.702, 0.646, 0, 0.525, 0.081, 0.75, 0.018)
    box("slate", 0, 0.398, 0, 1.38, 0.22, 0.225, 0.026)
    light(0, 1.04, 0, 18, (2.48, 1.12), (0, 1, 0))
    light(0, 1.4, 0.34, 14, (2.47, 0.34), (0, -1, -0.67))
    light(-0.88, 0.94, 0.774, 3, (0.483, 0.254), (0, -0.7, -1), (0.36, 0.61, 1))
    for i, seat_x in enumerate((-0.76, 0.09, 1.016)):
        for j, direction in enumerate((-1, 1)):
            zz = ((-0.729, -0.569, -0.477), (0.481, 0.572, 0.612))[j][i]
            x = ((-0.631, 0.254, 0.91), (-0.485, 0.246, 1.08))[j][i]
            spin(
                "slate",
                x,
                0.891,
                zz,
                [(0, 0), (0.103, 0), (0.131, 0.024), (0.139, 0.065), (0.132, 0.065), (0.116, 0.017)],
                16,
            )
            spin("ink", x, 0.891, zz, [(0.115, 0.016), (0.132, 0.064), (0, 0.064)], 16)
            cup = ((-0.564, 0.606, 1.166), (-0.863, 0.552, 1.29))[j][i]
            cup_z = ((-0.532, -0.383, -0.31), (0.06, 0.177, 0.252))[j][i]
            spin(
                [["pearl", "slate", "pearl"], ["pearl", "wine", "slate"]][j][i],
                cup,
                0.891,
                cup_z,
                [(0, 0), (0.042, 0), (0.066, 0.126), (0.067, 0.147), (0, 0.147)],
                14,
            )
            spin("silver", cup, 0.891, cup_z, [(0.041, 0), (0.043, 0.012), (0.044, 0.018)], 9)
            spin(
                "ink",
                cup,
                0.891,
                cup_z,
                [(0.067, 0.133), (0.069, 0.14), (0.067, 0.151), (0, 0.151)],
                12,
            )
            # Two layers of folded cloth with a raised fold and a narrow cuff.
            fold = ((-0.92, 0.015, 0.62), (-0.929, -0.038, 0.76))[j][i]
            if j and i == 0:
                # Staggered corners of the loose second fold, toward the head of the table.
                face(
                    "slate",
                    [
                        (fold - 0.084, 0.92, 0.387),
                        (fold - 0.075, 0.921, 0.537),
                        (fold + 0.124, 0.924, 0.489),
                        (fold + 0.114, 0.927, 0.304),
                    ],
                )
            z = ((-0.751, -0.615, -0.51), (0.439, 0.542, 0.58))[j][i]
            put(
                "hull",
                kit.extrude(
                    [
                        (-0.081, 0),
                        (0.08, 0),
                        (0.087, 0.009),
                        (0.073, 0.019),
                        (0.02, 0.021),
                        (-0.026, 0.016),
                        (-0.087, 0.023),
                    ],
                    0.216,
                    0,
                    "xy",
                    (fold, 0.891, z),
                ),
            )
            bar("slate", fold, 0.914, z, 0.179, 0.012, 0.208)
            for g in range(5):
                bar("frame", fold + 0.023 * (g - 2), 0.9205, z, 0.006, 0.002, 0.199)
            for t in (-1, 1):
                a = x + t * (0.208 if j else 0.172)
                if j and i == 0:
                    a = -0.712 if t < 0 else -0.287
                if j and i == 1:
                    a = 0.097 if t < 0 else 0.477
                bar("alloy", a, 0.892, z, 0.014, 0.009, 0.186)
                if t < 0:
                    for u in range(4):
                        bar("silver", a + 0.008 * (u - 1.5), 0.893, z - direction * 0.088, 0.004, 0.003, 0.042)
                else:
                    bar("silver", a + 0.006, 0.893, z - direction * 0.06, 0.019, 0.004, 0.091)
            x = seat_x
            node = "stool_" + str(2 * i + j + 1)
            seat = direction * (0.868 + 0.108 * x if j else 0.853)
            if i == 0 and j == 1:
                x, seat = -1.2, 0.216
            rod("frame", x, 0.263, seat, 0.043, 0.518, q=8, n=node)
            spin(
                "alloy",
                x,
                0,
                seat,
                [(0, 0.004), (0.142, 0.004), (0.136, 0.036), (0.065, 0.07), (0.045, 0.118)],
                10,
                n=node,
            )
            spin(
                "alloy",
                x,
                0,
                seat,
                [(0.024, 0.421), (0.123, 0.449), (0.178, 0.471), (0.185, 0.491), (0.181, 0.505), (0, 0.505)],
                20,
                n=node,
            )
            spin(
                "rubber",
                x,
                0,
                seat,
                [(0, 0.505), (0.173, 0.505), (0.179, 0.52), (0.167, 0.553), (0.138, 0.561), (0, 0.565)],
                20,
                n=node,
            )
            rod("silver", x, 0.496, seat, 0.186, 0.0095, q=20, n=node)
            anchor = (-0.93, 0.087) if i == 0 and j == 1 else (x, 0.425 * direction)
            pipe(
                "alloy",
                [
                    (x + (anchor[0] - x) * t, y, seat + (anchor[1] - seat) * t)
                    for t, y in [
                        (0, 0.41),
                        (0.18, 0.343),
                        (0.34, 0.307),
                        (0.56, 0.311),
                        (0.75, 0.365),
                        (0.93, 0.458),
                        (1, 0.649),
                    ]
                ],
                0.033,
                8,
                1,
                n=node,
            )
    wall()


island()

# Structural shell. A full width passage visible through the wide port arch.
xl, xr = -4.68, 2.44
H = 2.56


def portal(lo, hi, d, t, wid, lamp=True):
    outline = [
        (lo, 0),
        (lo, 1.945),
        (lo + 0.029, 2.051),
        (lo + 0.114, 2.137),
        (lo + 0.417, 2.285),
        (hi - 0.417, 2.285),
        (hi - 0.114, 2.137),
        (hi - 0.029, 2.051),
        (hi, 1.945),
        (hi, 0),
        (hi + wid, 0),
        (hi + wid, H),
        (lo - wid, H),
        (lo - wid, 0),
    ]
    put("hull", kit.extrude(outline, t, 0.012, "xy", (0, 0, d)))
    for x in (lo - 0.073, hi + 0.073):
        slab("frame", x, 1.01, d + t / 2 + 0.004, 0.126, 1.97, 0.016, 0.03)
        if lamp:
            slab("ink", x, 1.016, d + t / 2 + 0.015, 0.059, 1.761, 0.02, 0.023)
            slab("lampIce", x, 1.016, d + t / 2 + 0.027, 0.029, 1.719, 0.012, 0.012)
            light(x, 1.15, d + t / 2 + 0.081, 11, (0.06, 1.65), (0, 0, 1))


def runs(lo, hi, height=2.4):
    n = math.ceil((hi - lo) / 1.13)
    step = (hi - lo) / n
    for i in range(n):
        x = lo + step * (i + 0.5)
        bar("panel_map", x, height / 2, -0.057, step - 0.005, height, 0.112)
        for y, h in [(0.48, 0.702), (1.551, 1.339)]:
            slab("joint", x, y, 0.002, step - 0.067, h, 0.006, 0.073)
            slab("frame", x, y, 0.014, step - 0.085, h - 0.018, 0.029, 0.068)
            slab("panel_map", x, y, 0.032, step - 0.14, h - 0.065, 0.011, 0.057)
            if y > 1:
                loop("red", x, y, 0.039, step - 0.17, h - 0.095, 0.055, 0.002)
                grip(x - step * 0.305, y, 0.043, 0.012, 0.247)
                bar("joint", x + 0.165, y + 0.47, 0.04, 0.151, 0.076, 0.005)
                for j in range(3):
                    bar("slate", x + 0.159, y + 0.49 - j * 0.016, 0.047, 0.113 - j * 0.022, 0.005, 0.003)
        box("hull", x, 0.118, 0.093, step, 0.236, 0.21, 0)
        bar("lampStrip", x, 0.241, 0.139, step - 0.05, 0.023, 0.077)
        light(x, 0.285, 0.23, 3, (step - 0.1, 0.05), (0, -0.7, 1))
        bar("hull", x, 2.32, 0.028, step, 0.234, 0.234)
        bar("lampStrip", x, 2.24, 0.147, step - 0.1, 0.038, 0.006)
        for dx in (-0.5, 0.5):
            bar("hull", x + dx * step, 1.24, 0.042, 0.073, 2.48, 0.071)


# Entry and lateral passage
wall(X, L, 180)
runs(-3.59, -0.62)
runs(0.62, 3.53)
portal(-0.62, 0.62, 0, 0.185, 0.176)
wall(-2.31, 0, 90)
runs(-L, -8.68)
portal(-8.68, -3.015, 0, 0.228, 0.268, False)
wall()
bar("panel_map", -2.766, 1.28, 2.761, 0.981, H, 0.502)
bar("hull", -2.242, 1.28, 1.632, 0.06, H, 2.698)
bar("hull", -3.547, 2.474, 2.916, 2.31, 0.168, 0.17)
wall(xl, 0, 90)
runs(-L, -2.82)
wall(xr, 0, -90)
runs(6.53, L)
bar("frame", 3.35, 1.236, 0, 0.493, 2.472, 0.14)
bar("frame", 6.323, 1.236, 0, 0.426, 2.472, 0.14)
wall()
bar("ink", -1.12, -0.069, L / 2, 7.18, 0.095, L)
for x0, x1 in [(xl, -2.31), (-2.31, xr)]:
    for i in range(6):
        for j in range(3):
            step = (x1 - x0) / 3
            box(
                "plate_map",
                x0 + (j + 0.5) * step,
                -0.014,
                (i + 0.5) * L / 6,
                step - 0.007,
                0.028,
                L / 6 - 0.007,
                0.004,
            )
bar("panel_map", -1.12, H + 0.037, L / 2, 7.2, 0.074, L)
bar("hull", -0.44, 1.28, -0.153, 3.42, H, 0.084)
bar("frame", ex + 0.19, 1.28, 2.44, 0.34, H, 1.956)
bar("frame", 2.271, 1.28, 3.344, 0.357, H, 0.441)
bar("frame", 2.13, 1.28, 3.133, 0.245, H, 0.311)
for z in (2.96, 6.38):
    wall(0, z)
    if z < 4:
        portal(-2.322, 2.051, 0, 0.231, 0.215, False)
    else:
        bar("hull", 0, 2.42, 0, 4.5, 0.25, 0.23)
    if z > 4:
        bar("lampStrip", -0.432, 2.287, 0.004, 1.104, 0.024, 0.159)
        light(-0.432, 2.235, 0, 39, (1.219, 0.16))
    for side in [1.796] if z < 4 else []:
        bar("frame", side, 1.088, 0.019, 0.069, 2.176, 0.232)
wall()
for z in (0.36, 1.69, 2.83, 4.55, 6.31, 7.67, 8.984):
    bar("frame", -0.032, 2.463, z, 4.54, 0.192, 0.138)
    for x in (-1.246, 0, 1.247):
        bar("panel_map", x, 2.416, z, 0.089, 0.103, 1.53)
for z in (0.994, 2.244, 3.69, 5.441, 7.085, 8.285):
    for x in (-1.658, -0.62, 0.62, 1.658):
        bar("joint", x, 2.483, z, 0.962, 0.095, 1.111)
        for i in range(26 if z < 5 else 14):
            u = x + (i - 12.5) * 0.0354 if z < 5 else x + (i - 6.5) * 0.065
            face(
                "frame",
                [
                    (u + dx, 2.427, z + dz)
                    for dx, dz in ((-0.008, -0.537), (0.008, -0.537), (0.008, 0.537), (-0.008, 0.537))
                ],
            )
    bar("frame", -0.41, 2.402, z, 0.868, 0.067, 0.459)
    bar("slate", -0.41, 2.369, z, 0.789, 0.022, 0.395)
for z in (3.84, 5.55, 8.37):
    bar("frame", -3.55, 2.386, z, 2.3, 0.275, 0.262)
    bar("lampStrip", -3.473, 2.273, z, 0.681, 0.031, 0.11)
    light(-3.473, 2.231, z, 21, (0.682, 0.13))
bar("joint", -1.167, 2.34, 4.416, 0.918, 0.104, 0.184)
bar("lampStrip", -1.167, 2.278, 4.416, 0.776, 0.026, 0.144)
light(-1.167, 2.237, 4.416, 28, (0.776, 0.14))
for z in (7.6,):
    bar("ink", -0.21, 2.342, z, 1.729, 0.065, 0.208)
    bar("lampStrip", -0.255, 2.294, z, 1.36, 0.016, 0.117)
    light(-0.255, 2.265, z, 42, (1.6, 0.14))


def cornice(start, length):
    x = start + length / 2
    bar("hull", x, 2.223, 0.089, length, 0.227, 0.261)
    bar("frame", x, 2.144, 0.221, length, 0.045, 0.026)
    grip(x, 2.269, 0.224, 0.583, 0.01)
    for at in (start + 0.173, start + length - 0.167):
        rod("ink", at, 2.115, 0.238, 0.044, 0.022, q=7)
        rod("lampDot", at, 2.102, 0.238, 0.019, 0.007, q=7)
        light(at, 2.068, 0.28, 6, (0.088, 0.088), (0, -1, -0.51))


cornice(-l, l + w)
wall(w, 0, -ang)
cornice(0, 2)
wall(ex, ez, -90)
cornice(0, end - ez)
wall(-l, 0, 90)
cornice(-1.49, 1.49)
wall()

# Starboard screen
wall(2.35, 5.25, -90)
bar("panel_map", 0, 1.864, -0.085, 1.61, 1.195, 0.166)

# The lip rises toward the service end of the wall garden.
put(
    "frame",
    kit.extrude([(-0.805, 1.251), (0.805, 1.294), (0.805, 1.31), (-0.805, 1.267)], 0.302, 0, "xy", (0, 0, -0.131)),
)
put(
    "alloy",
    kit.extrude([(-0.805, 1.245), (0.805, 1.288), (0.805, 1.294), (-0.805, 1.251)], 0.028, 0, "xy", (0, 0, 0.012)),
)
bar("lampShelf", 0, 0.813, -0.231, 1.613, 0.789, 0.028)
bar("frame", 0, 0.276, -0.096, 1.61, 0.552, 0.239)
slab("ink", 0.01, 1.753, 0.003, 1.352, 0.621, 0.019, 0.009)


def screen(m, x, y, wid, h, z=0.017):
    bar(m, x, y, z, wid, h, 0.003, "screen_wall")


screen("screen", 0.01, 1.753, 1.341, 0.606, 0.015)
screen("screenFeed", -0.164, 1.736, 0.885, 0.516)
for a in (-1, 1):
    screen("screenPale", -0.164, 1.736 + 0.258 * a, 0.885, 0.004, 0.021)
    screen("screenPale", -0.164 + 0.4425 * a, 1.736, 0.004, 0.516, 0.021)
screen("screenAqua", -0.57, 2.009, 0.153, 0.006, 0.021)
for i in range(7):
    screen("screenPale", 0.365, 1.98 - i * 0.031, 0.112, 0.023, 0.019)
    if 0 < i < 5:
        screen("screenGrid", 0.365, 1.98 - i * 0.031, 0.108, 0.019, 0.023)
for j in range(4):
    for i in range(3):
        x, y = 0.48 + 0.053 * i, 1.958 - 0.046 * j
        for a in range(10):
            face(
                "screenAqua",
                [
                    (x + r * cos(t * tau / 10), y + r * sin(t * tau / 10), 0.022)
                    for r, t in [(0.013, a), (0.017, a), (0.017, a + 1), (0.013, a + 1)]
                ],
                "screen_wall",
            )
for j in range(4):
    screen("screenAqua", 0.365, 1.513 + j * 0.072, 0.107, 0.032)
screen("screenPale", 0.522, 1.751, 0.17, 0.021, 0.026)
light(0, 1.73, 0.073, 7, (1.25, 0.56), (0, 0, 1), (0.23, 0.68, 1))
light(0, 1.12, -0.095, 22, (1.4, 0.18))
wall()

# Bladder packs, edge clamps, refill bottles
wall(w, 0, -ang)
for i in range(2):
    for y in (1.322, 1.742):
        x = 0.243 + i * 0.14
        bar("slate", x, y + 0.146, 0.176, 0.128, 0.289, 0.234)
        bar("joint", x, y + 0.149, 0.302, 0.103, 0.249, 0.024)
        for j in (-1, 1):
            bar("blue", x, y + 0.144 + j * 0.098, 0.32, 0.084, 0.033, 0.036)
        grip(x, y + 0.14, 0.326, 0.014, 0.119, 0.008)
for x, y, r in [
    (0.411, 1.319, 0.045),
    (0.515, 1.319, 0.05),
    (0.505, 1.74, 0.048),
    (0.622, 1.74, 0.04),
    (0.39, 1.74, 0.037),
]:
    spin("ink", x, y, 0.197, [(0, 0), (r, 0), (r, 0.176), (r * 0.5, 0.208), (r * 0.5, 0.276), (0, 0.276)], 8)
    rod("slate", x, y + 0.268, 0.197, r * 0.58, 0.027, q=8)
bar("lampStrip", 0.365, 1.711, 0.219, 0.595, 0.008, 0.165)
wall(ex, ez, -90)
for u in [1.242, 0.954]:
    pipe("alloy", [(u, 0.947, 0.118), (u, 0.966, 0.394), (u, 1.126, 0.396)], 0.006, 5, 1)
spin(
    "pearl",
    1.099,
    1.133,
    0.284,
    [(0, 0), (0.125, 0), (0.148, 0.009), (0.154, 0.045), (0.146, 0.045), (0.139, 0.012), (0, 0.012)],
    16,
)
wall(2.35, 5.25, -90)
put(
    "lampShelf",
    kit.extrude([(-0.805, 1.139), (0.805, 1.202), (0.805, 1.209), (-0.805, 1.146)], 0.136, 0, "xy", (0, 0, -0.128)),
)
# A continuous canted ceiling over the bundles, with a recessed luminous rear edge.
put(
    "slate",
    kit.extrude([(-0.805, 1.139), (0.805, 1.202), (0.805, 1.289), (-0.805, 1.246)], 0.18, 0, "xy", (0, 0, -0.073)),
)
put(
    "lampShelf",
    kit.extrude([(-0.794, 0.88), (0.794, 0.88), (0.794, 1.218), (-0.794, 1.155)], 0.016, 0, "xy", (0, 0, -0.214)),
)
light(0, 1.178, 0.018, 12, (1.48, 0.091), (0, -1, -0.34), (0.36, 0.8, 1))
light(0, 1.17, 0.21, 12, (1.41, 0.103), (0, -0.74, -1), (0.298, 0.745, 1))
for sign in [-1, 1]:
    bar("frame", sign * 0.785, 0.849, -0.132, 0.031, 0.77, 0.235)
    for y in (1.313, 1.733, 2.167):
        rod("alloy", sign * 0.742, y, 0.004, 0.009, 0.013, "z", 7)
        rod("ink", sign * 0.742, y, 0.012, 0.004, 0.004, "z", 5)
    for j in range(14):
        bar("hull", sign * 0.982, 0.54 + 0.126 * j, -0.069, 0.342, 0.116, 0.112)
    grip(sign * 0.85, 1.511, 0.005, 0.02, 0.566)
bar("slate", 0, 0.466, -0.082, 1.604, 0.13, 0.315)
rng = np.random.default_rng(37)
for i in range(10):
    x = (i - 4.5) * 0.16
    pipe("leaf", [(x, 1.197 + 0.039 * x, -0.101), (x, 1.163, -0.128), (x + 0.01, 0.945, -0.063)], 0.004, 4, 1)
    for j in range(76):
        a = rng.uniform(0, tau)
        y = rng.uniform(1.003, 1.182 + 0.039 * x)
        u = x + 0.066 * cos(a)
        v = -0.052 + 0.032 * sin(a)
        reach = rng.uniform(0.035, 0.067)
        bm = bmesh.new()
        pts = [
            (u, y, v),
            (u + 0.029 * cos(a) + 0.014 * sin(a), y - 0.038, v + 0.029 * sin(a) - 0.014 * cos(a)),
            (u + reach * cos(a), y - 0.054, v + reach * sin(a)),
            (u + 0.029 * cos(a) - 0.014 * sin(a), y - 0.041, v + 0.029 * sin(a) + 0.014 * cos(a)),
        ]
        f = bm.faces.new([bm.verts.new(p) for p in pts])
        f.normal_update()
        if f.normal.z < 0:
            f.normal_flip()
        put(rng.choice(["mossDark", "leaf", "mossDeep", "sage", "sprig"]), bm)
    for j in range(9):
        u = x + 0.069 * cos(j * tau / 9)
        pipe("mossDeep", [(x, 1.123, -0.123), (u, 1.084, -0.09), (u + 0.018, 1.034, -0.074)], 0.002, 3, 1)
wall()

# Cut stock strokes for the small labels. Strings and strips share a plane.
alphabet = {
    "A": "062 28 35",
    "B": "0685320 35",
    "C": "8602",
    "D": "06820",
    "E": "8602 35",
    "F": "068 35",
    "G": "860254",
    "H": "06 28 35",
    "I": "68 71 02",
    "J": "6820",
    "K": "06 38 32",
    "L": "602",
    "M": "06782",
    "N": "0628",
    "O": "06820",
    "P": "06853",
    "Q": "06820 42",
    "R": "06853 42",
    "S": "863520",
    "T": "68 71",
    "U": "6028",
    "V": "618",
    "W": "60428",
    "X": "62 08",
    "Y": "648 41",
    "Z": "6802",
    "0": "06820",
    "1": "71",
    "2": "685302",
    "3": "6820 35",
    "4": "635 82",
    "5": "863520",
    "6": "860253",
    "7": "681",
    "8": "06820 35",
    "9": "53682",
    "-": "35",
    " ": "",
    "А": "0628 35",
    "В": "06385632",
    "И": "6082",
    "О": "06820",
    "Ж": "62 08 71",
    "Т": "68 71",
    "Р": "06853",
    "Н": "06 28 35",
    "С": "8602",
    "Ь": "60253",
    "М": "06782",
    "Д": "01682",
    "Е": "8602 35",
}


def letters(m, label, x, y, h, z, n="galley", fat=0.137):
    bm = bmesh.new()

    def at(i):
        return Vector((x + int(i) % 3 * h * 0.278, y + int(i) // 3 * h * 0.5))

    for ch in label:
        for run in alphabet[ch].split():
            for a, b in zip(run, run[1:]):
                p, q = at(a), at(b)
                if p == q:
                    continue
                s = (q - p).normalized() * (fat * h / 2)
                t = Vector((-s.y, s.x))
                bm.faces.new([bm.verts.new((*u, z)) for u in [p - s - t, q + s - t, q + s + t, p - s + t]])
        x += h * 0.803
    put(m, bm, n)


# Every mobile indicator is embedded in the face node for display replacement.
wall()
letters("slate", "KEEP THIS", 0.416, 1.967, 0.015, 0.024)
letters("slate", "AREA CLEAN", 0.411, 1.939, 0.015, 0.024)
for i in range(2):
    x = -1.109 + 0.233 * i
    letters("pearl", "0" + str(i + 1), x - 0.027, 1.967, 0.021, 0.096, "screen_tap_" + str(i + 1))
wall(w, 0, -ang)
for i in range(2):
    x = 0.397 + 0.259 * i
    nm = "screen_coffee_" + str(i + 1)
    letters("screenPale", "0" + str(i + 1), x - 0.042, 1.236, 0.019, 0.449, nm)
    for j in range(3):
        bar("screenPale", x + 0.018, 1.254 - 0.009 * j, 0.449, 0.043 - j * 0.007, 0.004, 0.001, nm)
letters("pearl", "HOT", 1.905, 1.479, 0.011, 0.228)
wall(2.35, 5.25, -90)


def label(txt, x, y, h=0.011, m="screenPale"):
    letters(m, txt, x, y, h, 0.031, "screen_wall")


label("COMMUNICATIONS", -0.565, 2.011, 0.014)
label("ROCINANTE", 0.527, 2.005, 0.011)
label("INCOMING", 0.182, 1.958, 0.012)
label("WIDE BAND", 0.164, 1.946, 0.012)
label("LIVE FEED", -0.579, 1.483, 0.011)
label("INT CHNL", 0.456, 1.704, 0.013)
label("R01", 0.56, 1.704, 0.013, "screenGold")
for i, name in enumerate(["COMMS", "WIDE BAND", "TIGHT BEAM", "INTERNAL", "ARCHIVE", "EXT HULL", "REMOTE"]):
    label(name, 0.322, 1.976 - 0.031 * i, 0.008, "screenPale" if 0 < i < 5 else "screen")
for i in range(8):
    screen("screenGrid", 0.634, 1.49 + i * 0.037, 0.036, 0.019)
    label("0" + str(8 - i), 0.627, 1.486 + i * 0.037, 0.007)
for j in range(3):
    for i in range(3):
        x = 0.471 + 0.059 * i
        y = 1.505 + 0.041 * j
        label("0" + str(i + 1 + 3 * (2 - j)), x - 0.006, y - 0.003, 0.009, "screenAqua")
        for a, b in [(-0.012, 1), (0.012, -1)]:
            face(
                "screenAqua",
                [
                    (x + a + dx, y + dy, 0.022)
                    for dx, dy in [
                        (-0.009 * b, 0.014),
                        (-0.011 * b, 0.014),
                        (0.009 * b, -0.015),
                        (0.011 * b, -0.015),
                    ]
                ],
                "screen_wall",
            )
        screen("screenAqua", x, y + 0.014, 0.044, 0.002, 0.024)
wall()

# Backing plates close the narrow mitre and cladding returns.
wall()
bar("panel_map", -2.06, 1.28, 0.11, 0.456, H, 0.462)
bar("hull", -1.597, 1.28, -0.096, 0.858, H, 0.199)
bar("ink", -3.483, 1.27, 2.758, 2.347, 2.54, 0.069)
bar("panel_map", -3.512, 1.144, 2.802, 2.301, 2.288, 0.043)
bar("frame", -3.515, 2.213, 2.839, 2.321, 0.119, 0.047)
bar("frame", -3.515, 0.155, 2.859, 2.321, 0.31, 0.075)
for x in (-4.27, -3.57, -2.87):
    slab("hull", x, 1.273, 2.831, 0.683, 1.764, 0.02, 0.073)
    for y in (0.62, 1.233, 1.848):
        slab("frame", x, y, 2.846, 0.616, 0.522, 0.019, 0.055)
        for j in range(7):
            bar("joint", x, y - 0.193 + 0.063 * j, 2.859, 0.519, 0.029, 0.01)
bar("frame", -3.553, 2.201, 2.946, 2.279, 0.175, 0.255)
letters("pearl", "ОСТОРОЖНО", -4.043, 2.189, 0.056, 3.079)
bar("joint", -2.49, 1.279, 1.287, 0.64, 2.558, 2.559)
bar("frame", -2.263, 1.28, 2.622, 0.173, 2.56, 0.756)
bar("frame", -2.28, 1.187, 2.844, 0.293, 2.374, 0.164)
bar("frame", -2.429, 1.154, 3.064, 0.134, 2.308, 0.089)
bar("ink", -2.44, 1.05, 3.113, 0.063, 1.79, 0.033)
bar("lampIce", -2.44, 1.05, 3.135, 0.033, 1.653, 0.015)
light(-2.44, 1.109, 3.225, 19, (0.065, 1.743), (0, 0, 1))
bar("alloy", -2.181, 2.111, 2.681, 0.285, 0.053, 0.223)
bar("ink", -1.19, 1.27, -0.18, 2.192, H, 0.088)
bar("frame", 2.274, 1.264, 2.368, 0.38, 2.528, 1.842)
bar("hull", 2.466, 1.28, 4.038, 0.083, H, 1.091)
bar("hull", 2.466, 1.28, 6.461, 0.083, H, 0.812)
bar("hull", 2.466, 1.931, 5.25, 0.083, 1.253, 1.674)
bar("hull", 2.612, 0.81, 5.25, 0.077, 1.116, 1.695)
bar("hull", 2.467, 0.237, 5.25, 0.088, 0.474, 1.668)
bar("hull", 2.235, 1.189, 3.973, 0.419, 2.378, 0.95)
bar("hull", 2.377, 1.222, 6.293, 0.123, 2.444, 0.634)
bar("hull", 2.403, 2.47, 7.79, 0.103, 0.18, 2.72)
bar("hull", -4.735, 2.473, 6.04, 0.106, 0.177, 6.201)
bar("frame", -0.112, 2.473, 9.132, 4.71, 0.174, 0.168)
bar("hull", -2.947, 2.473, 9.132, 3.465, 0.174, 0.168)
wall(w, 0, -ang)
bar("hull", 1, 1.26, -0.143, 2.082, 2.52, 0.141)
# Recessed centre controls, catches, rails below the cooker.
for row in (1.341, 1.555):
    bar("joint", 1.374, row, 0.248, 0.844, 0.044, 0.018)
    for i in range(17):
        bar("slate", 1.374 + (i - 8) * 0.046, row, 0.258, 0.029, 0.021, 0.001)
for x in (0.309, 0.536):
    for j in range(3):
        bar("joint", x, 1.02 + j * 0.027, 0.453, 0.088, 0.006, 0.021)
wall(ex, ez, -90)
bar("ink", 0.748, 1.28, -0.209, 1.524, H, 0.076)
bar("frame", 0.729, 0.567, 0.137, 1.46, 0.592, 0.214)
bar("frame", 1.613, 0.44, 0.228, 0.084, 0.868, 0.439)
bar("lampStrip", 1.166, 0.074, 0.475, 0.514, 0.016, 0.027)
bar("slate", 1.611, 0.889, 0.239, 0.089, 0.106, 0.499)
grip(1.314, 1.544, 0.085, 0.02, 0.624, 0.013)
grip(0.152, 1.56, 0.096, 0.025, 0.493)
bar("joint", 1.433, 0.214, 0.161, 0.052, 0.377, 0.128)
wall()

# Screen framing. All the UI and live rectangle live on one replaceable node.
wall(2.35, 5.25, -90)
for side in (-1, 1):
    bar("frame", side * 0.773, 1.83, 0.017, 0.018, 1.178, 0.016)
    for j in range(3):
        rod("slate", side * 0.741, 1.312 + j * 0.436, 0.005, 0.007, 0.021, "z", 6)

for a in (-1, 1):
    screen("screenAqua", 0.524, 1.678 + a * 0.043, 0.169, 0.002, 0.022)
    screen("screenAqua", 0.524 + a * 0.084, 1.678, 0.002, 0.085, 0.022)
    screen("screenPale", 0.524, 1.668 + a * 0.012, 0.12, 0.001, 0.024)
    screen("screenPale", 0.524 + a * 0.059, 1.668, 0.001, 0.024, 0.024)
label("SEND TO ARCHIVE", 0.476, 1.665, 0.008)
label("TRANSMISSION", 0.453, 1.748, 0.009, "screen")
for j in range(4):
    y = 1.513 + j * 0.072
    screen("screen", 0.365, y, 0.104, 0.026, 0.021)
    screen("screenGrid", 0.365, y - 0.002, 0.042, 0.012, 0.023)
    screen("screenGold", 0.346, y + 0.004, 0.018, 0.005, 0.024)
    screen("screenPale", 0.403, y + 0.002, 0.038, 0.013, 0.024)
    for i in range(3):
        screen("screenPale", 0.337 + i * 0.027, y - 0.022, 0.016, 0.003, 0.024)
    for i in range(3):
        x = 0.48 + 0.053 * i
        screen("screenPale", x, 1.958 - 0.046 * j, 0.009, 0.009, 0.028)
        screen("screenGrid", x, 1.958 - 0.046 * j, 0.006, 0.006, 0.031)
for i in range(21):
    for y in [1.461, 2.044]:
        screen("screenGrid", -0.65 + 0.064 * i, y, 0.002, 0.002, 0.019)
screen("screenGold", 0.282, 1.97, 0.006, 0.012, 0.022)
for i in range(6):
    screen("screenGrid", -0.651, 1.545 + i * 0.07, 0.005, 0.028, 0.023)
wall()
# Dark continuations of the overhead screen box and of the passage.
for x, z in [(-2.191, 2.954), (1.856, 2.964)]:
    bar("frame", x, 2.19, z, 0.225, 0.283, 0.34)
wall(0, 2.96)
for y in (0.167, 1.62, 2.05):
    rod("slate", -2.142, y, 0.126, 0.034, 0.017, "z", 8)
    rod("ink", -2.142, y, 0.138, 0.018, 0.011, "z", 6)
wall()
# Closed maintenance recess behind the passage arch. The deck ends at the original wall.
wall()
portal(-4.472, -3.559, 4.11, 0.22, 0.108, False)
for x in (-4.529, -3.49):
    slab("ink", x, 1.392, 4.237, 0.085, 0.754, 0.045, 0.036)
    slab("lampStrip", x, 1.392, 4.265, 0.036, 0.694, 0.018, 0.018)
    light(x, 1.392, 4.3, 9, (0.05, 0.694), (0, 0, 1))
for x in (-4.32, -3.59):
    box("frame", x, 0.46, 3.027, 0.645, 0.432, 0.336, 0.035)
    bar("lampStrip", x, 0.789, 3.203, 0.56, 0.056, 0.016)
    bar("lampStrip", x, 1.95, 2.952, 0.561, 0.061, 0.016)
    light(x, 0.75, 3.236, 5, (0.51, 0.09), (0, -0.51, 1))
    light(x, 1.971, 3.03, 7, (0.51, 0.09), (0, -1, 1))
    bar("slate", x, 1.22, 3.017, 0.57, 0.47, 0.063)
    slab("hull", x, 1.22, 3.056, 0.51, 0.414, 0.018, 0.04)
    grip(x + 0.19, 1.2, 3.08, 0.016, 0.26)
    bar("frame", x, 2.332, 3.202, 0.65, 0.082, 0.65)
    bar("silver", x, 2.277, 3.16, 0.583, 0.033, 0.031)
for x in (-3.96, -3.603, -3.245):
    bar("slate", x, 0.005, 3.668, 0.011, 0.009, 0.91)
letters("red", "HOT", -3.63, 0.42, 0.045, 3.213)
light(-3.87, 2.12, 4.1, 22, (1.45, 0.25), (0, -0.4, -1))
wall()

counts = model.finish()
with open(os.path.join(R, "lights.tsv"), "w") as fp:
    print("material", "node", "hex", "x", "y", "z", "dx", "dy", "dz", sep="\t", file=fp)
    for m, n, p, d in fixtures:
        print(m, n, "#" + palette[m], *(f"{a:.4f}" for a in (*p, *d)), sep="\t", file=fp)
with open(os.path.join(R, "areas.tsv"), "w") as fp:
    print("id", "x", "y", "z", "width", "height", "r", "g", "b", "watts", "aimX", "aimY", "aimZ", sep="\t", file=fp)
    for i, (p, watts, sz, v, col) in enumerate(lights):
        xyz = game(p)
        data = (*xyz, *sz, *col, 0.392 * watts, *game(p + v.normalized()))
        print(i, *(f"{a:.4f}" for a in data), sep="\t", file=fp)
from collections import Counter

print(
    Counter(
        {
            m: sum(
                len(f.vertices) - 2
                for ob in model.made.values()
                for f in ob.data.polygons
                if ob.data.materials[f.material_index].name == m
            )
            for m in palette
        }
    ).most_common(22),
    flush=True,
)
print("TRIS", sum(counts.values()), "of 45000", counts, flush=True)
for ob in model.made.values():
    values = ob.data.color_attributes["shade"].data
    for face in ob.data.polygons:
        m = ob.data.materials[face.material_index].name
        for i in face.loop_indices:
            k = 1 if m.startswith(("screen", "lamp")) else 0.488 + 0.512 * values[i].color[0]
            values[i].color = (k, k, k, 1)


# UV metre scale is in kit.Model.add. Embed the two shared tiles in the packed GLB.
def apply_maps():
    for tile in ("panel", "plate"):
        m = model.mats[tile + "_map"]
        t = m.node_tree
        bs = next(x for x in t.nodes if x.type == "BSDF_PRINCIPLED")
        for kind in ("color", "normal"):
            path = os.path.join(HERE, "galley-" + tile + "-" + kind + ".jpg")
            if not os.path.isfile(path):
                raise FileNotFoundError(path + " (run -- maps first)")
            img = bpy.data.images.load(path)
            tex = t.nodes.new("ShaderNodeTexImage")
            tex.image = img
            if kind == "color":
                t.links.new(tex.outputs[0], bs.inputs["Base Color"])
            else:
                img.colorspace_settings.name = "Non-Color"
                n = t.nodes.new("ShaderNodeNormalMap")
                t.links.new(tex.outputs[0], n.inputs["Color"])
                t.links.new(n.outputs[0], bs.inputs["Normal"])
        bs.inputs["Roughness"].default_value = 0.43


if not args or "maps" in args or "final" in args or "mapped" in args:
    apply_maps()


def emissive():
    for m in model.mats.values():
        if not m.name.startswith(("lamp", "screen")):
            continue
        tree = m.node_tree
        bs = next(x for x in tree.nodes if x.type == "BSDF_PRINCIPLED")
        bs.inputs["Emission Color"].default_value = m.diffuse_color
        bs.inputs["Emission Strength"].default_value = {
            "lampTable": 0.531,
            "lampGarden": 1.37,
            "lampIce": 1.25,
            "lampStrip": 1.31,
            "lampShelf": 0.936,
        }.get(m.name, 0.95)


emissive()


def preview(roundno):
    import glob

    for m in model.mats.values():
        t = m.node_tree
        bs = next(x for x in t.nodes if x.type == "BSDF_PRINCIPLED")
        if not m.name.startswith(("lamp", "screen")):
            vc = t.nodes.new("ShaderNodeVertexColor")
            vc.layer_name = "shade"
            k = t.nodes.new("ShaderNodeMixRGB")
            k.blend_type = "MULTIPLY"
            k.inputs[0].default_value = 1
            base = bs.inputs["Base Color"]
            if base.is_linked:
                t.links.new(base.links[0].from_socket, k.inputs[1])
            else:
                k.inputs[1].default_value = m.diffuse_color
            t.links.new(vc.outputs[0], k.inputs[2])
            t.links.new(k.outputs[0], bs.inputs["Base Color"])
        m.use_backface_culling = False
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.eevee.taa_render_samples = 12 if "final" in args else 3
    sc.render.resolution_x, sc.render.resolution_y = 1600, 900
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = "Standard"
    sc.world = bpy.data.worlds.new("galley night")
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (0.115, 0.486, 1, 1)
    bg.inputs[1].default_value = 0.041

    def direction(v):
        return Vector((-v[0], v[2], v[1]))

    for xyz, watts, sz, aim, tint in lights:
        d = bpy.data.lights.new("pool", "AREA")
        d.energy = watts * 0.392
        d.use_shadow = watts >= 15
        d.shape = "RECTANGLE"
        d.size, d.size_y = sz
        d.color = tint
        o = bpy.data.objects.new("pool", d)
        sc.collection.objects.link(o)
        o.location = kit.TO_BLENDER @ Vector(game(xyz))
        o.rotation_euler = direction(aim).to_track_quat("-Z", "Y").to_euler()
    cam = bpy.data.objects.new("eye", bpy.data.cameras.new("lens"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.sensor_fit = "HORIZONTAL"
    cam.data.clip_start = 0.035
    for k, (x, y, z, yaw, pitch, roll, f) in CAM.items():
        a, b, r = map(radians, (yaw, pitch, roll))
        F = Vector((sin(a) * cos(b), sin(b), -cos(a) * cos(b)))
        Rgt = Vector((cos(a), 0, sin(a)))
        U = Rgt.cross(F)
        M = (
            Matrix([direction(v) for v in (Rgt * cos(r) + U * sin(r), U * cos(r) - Rgt * sin(r), -F)])
            .transposed()
            .to_4x4()
        )
        M.translation = kit.TO_BLENDER @ Vector(game((x, y, z)))
        cam.matrix_world = M
        cam.data.lens = f * 36 / 1600
        out = R + f"round{roundno}-{k}.png"
        sc.render.filepath = out
        bpy.ops.render.render(write_still=True)
        source = glob.glob(R + "../../../refs/rocinante/frames/" + str(k) + "-galley-*.jpg")[0]

        def read_pixels(path):
            img = bpy.data.images.load(path, check_existing=False)
            buf = np.empty(len(img.pixels), dtype=np.float32)
            img.pixels.foreach_get(buf)
            bpy.data.images.remove(img)
            return buf

        # Both decoded byte images supply display-space pixels.
        mix = (read_pixels(out) + read_pixels(source)) / 2
        pixels = np.where(mix <= 0.04045, mix / 12.92, ((mix + 0.055) / 1.055) ** 2.4)
        overlay = bpy.data.images.new("blend", 1600, 900, float_buffer=True)
        overlay.pixels.foreach_set(pixels)
        overlay.save_render(R + f"overlay{roundno}-{k}.png", scene=sc)
        bpy.data.images.remove(overlay)


if not args or "final" in args:
    if sum(counts.values()) > 45000:
        raise RuntimeError("Galley over target triangle budget")
    model.write(OUT)
    import json, struct

    with open(OUT, "rb") as f:
        header = f.read(20)
        header_len = struct.unpack_from("<I", header, 12)[0]
        doc = json.loads(f.read(header_len))
    assert not any(any(k in node for k in ("translation", "scale", "rotation", "matrix")) for node in doc["nodes"])
    assert {node["name"] for node in doc["nodes"]} == set(counts)
    prims = [p for mesh in doc["meshes"] for p in mesh["primitives"]]
    total = sum(doc["accessors"][p["indices"]]["count"] // 3 for p in prims)
    # pack.surface can remove repeated or degenerate triangles.
    assert 0 < total <= sum(counts.values()) and all(
        {"COLOR_0", "TEXCOORD_0"} <= set(p["attributes"]) for p in prims
    )
    assert len(doc["images"]) == 4 and "EXT_meshopt_compression" in doc["extensionsRequired"]
    assert {m["name"] for m in doc["materials"] if any(m.get("emissiveFactor", []))} == {
        m for m, _, _, _ in fixtures
    }
    print("Verified packed GLB:", total, "triangles,", len(doc["nodes"]), "nodes.")
if args and args[0].isdigit():
    preview(args[0])
