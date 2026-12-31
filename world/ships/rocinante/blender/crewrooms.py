"""Outboard crew spaces, in the packed crew passage coordinates.
Background factory startup, -- maps export views (no arguments does all).
Profiles, relief, opal lens and deck palette adapted from cabins.py.
"""
import sys, os, math
import bmesh, bpy
import numpy as np
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "../../..", "droids"))
sys.dont_write_bytecode = True
import kit

OUT = os.path.abspath(os.path.join(HERE, "..", "crewrooms.glb"))
SCRATCH = os.path.abspath(os.path.join(HERE, "../../../../../renders/crewrooms"))
ARGS = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []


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


def rect(x0: float, y0: float, x1: float, y1: float) -> list:
    """A rectangle."""
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def eased(loop: list, r: float, bend: int = 1) -> list:
    """A loop with its corners cut (bend 1) or rounded (bend 3) to r."""
    out = []
    loop = wound(loop)
    for i, p in enumerate(loop):
        a, b, c = Vector(loop[i - 1]), Vector(p), Vector(loop[(i + 1) % len(loop)])
        q, s = b + (a - b).normalized() * r, b + (c - b).normalized() * r
        for k in range(bend + 1):
            t = k / bend
            out.append(tuple((1 - t) ** 2 * q + 2 * t * (1 - t) * b + t * t * s))
    return out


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
    outline: list, windows: list, depth: float = 0.03, bevel: float = 0.006, foot: float = 0.0
) -> bmesh.types.BMesh:
    """A slab on z = foot, its top at depth, with windows cut through it, every top edge chamfered; no back."""
    bm = bmesh.new()
    loops = [wound(outline)] + [wound(w) for w in windows]
    signs = [1] + [-1] * len(windows)
    tops = flat(bm, [inset(loop, s * bevel) for loop, s in zip(loops, signs)], depth)
    for loop, s, top in zip(loops, signs, tops):
        low = [bm.verts.new((*p, foot)) for p in loop]
        if not bevel:
            bridge(bm, low, top)
            continue
        mid = [bm.verts.new((*p, depth - bevel)) for p in loop]
        for a, b in [(low, mid), (mid, top)] if s > 0 else [(mid, low), (top, mid)]:
            bridge(bm, a, b)
    bm.normal_update()
    return bm


def ring(loop: list, w: float, d: float = 0.012) -> bmesh.types.BMesh:
    """A line round a shape, standing d off it."""
    bm = bmesh.new()
    loop = wound(loop)
    bridge(bm, *([bm.verts.new((*p, d)) for p in each] for each in (loop, inset(loop, w))))
    bm.normal_update()
    return bm


def sheet(loop: list, z: float = 0.0) -> bmesh.types.BMesh:
    """A flat face."""
    bm = bmesh.new()
    flat(bm, [wound(loop)], z)
    bm.normal_update()
    return bm


def stood(bm: bmesh.types.BMesh, at: tuple, u: tuple, v: tuple) -> bmesh.types.BMesh:
    """Something drawn flat (x, y, z out) put with its origin at at, its x along u and its y along v."""
    u, v = Vector(u).normalized(), Vector(v).normalized()
    n = u.cross(v)
    m = Matrix(((u.x, v.x, n.x, at[0]), (u.y, v.y, n.y, at[1]), (u.z, v.z, n.z, at[2]), (0, 0, 0, 1)))
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    bm.normal_update()
    return bm


def rod(r: float, h: float, at: tuple = (0, 0, 0), axis: str = "y", segments: int = 24) -> bmesh.types.BMesh:
    """A plain cylinder."""
    # Flat end caps on turned stock and radial fans on hex hardware.
    profile = [(r, -h / 2), (r, h / 2)]
    if segments != 24:
        profile = [(0, -h / 2), *profile, (0, h / 2)]
    bm = kit.lathe(profile, segments)
    if segments == 24:
        for y in (-h / 2, h / 2):
            cap = [v for v in bm.verts if abs(v.co.y - y) < 0.00001]
            bm.faces.new(cap[::-1] if y < 0 else cap)
        bm.normal_update()
    if axis != "y":
        kit.turn(bm, "z" if axis == "x" else "x", 90)
    return kit.move(bm, *at)


STROKES = {
    "A": [(0, 0, 0, 4), (0, 4, 2, 4), (2, 4, 2, 0), (0, 2, 2, 2)],
    "C": [(2, 4, 0, 4), (0, 4, 0, 0), (0, 0, 2, 0)],
    "D": [(0, 0, 0, 4), (0, 4, 1.6, 4), (2, 3.6, 2, 0.4), (1.6, 0, 0, 0)],
    "E": [(2, 4, 0, 4), (0, 4, 0, 0), (0, 0, 2, 0), (0, 2, 1.6, 2)],
    "F": [(2, 4, 0, 4), (0, 4, 0, 0), (0, 2, 1.6, 2)],
    "G": [(2, 4, 0, 4), (0, 4, 0, 0), (0, 0, 2, 0), (2, 0, 2, 2)],
    "H": [(0, 0, 0, 4), (2, 0, 2, 4), (0, 2, 2, 2)],
    "I": [(1, 0, 1, 4)],
    "K": [(0, 0, 0, 4), (2, 4, 0, 2), (0, 2, 2, 0)],
    "L": [(0, 4, 0, 0), (0, 0, 2, 0)],
    "N": [(0, 0, 0, 4), (0, 4, 2, 0), (2, 0, 2, 4)],
    "O": [(0, 0, 0, 4), (0, 4, 2, 4), (2, 4, 2, 0), (2, 0, 0, 0)],
    "P": [(0, 0, 0, 4), (0, 4, 2, 4), (2, 4, 2, 2), (2, 2, 0, 2)],
    "R": [(0, 0, 0, 4), (0, 4, 2, 4), (2, 4, 2, 2), (2, 2, 0, 2), (0.8, 2, 2, 0)],
    "S": [(2, 4, 0, 4), (0, 4, 0, 2), (0, 2, 2, 2), (2, 2, 2, 0), (2, 0, 0, 0)],
    "T": [(0, 4, 2, 4), (1, 4, 1, 0)],
    "U": [(0, 4, 0, 0), (0, 0, 2, 0), (2, 0, 2, 4)],
    "V": [(0, 4, 1, 0), (1, 0, 2, 4)],
    "W": [(0, 4, 0.4, 0), (0.4, 0, 1, 3), (1, 3, 1.6, 0), (1.6, 0, 2, 4)],
    "-": [(0.3, 2, 1.7, 2)],
    "0": [(0, 0, 0, 4), (0, 4, 2, 4), (2, 4, 2, 0), (2, 0, 0, 0)],
    "1": [(1, 0, 1, 4)],
    "2": [(0, 4, 2, 4), (2, 4, 2, 2), (2, 2, 0, 2), (0, 2, 0, 0), (0, 0, 2, 0)],
    "3": [(0, 4, 2, 4), (2, 4, 2, 0), (2, 0, 0, 0), (0.4, 2, 2, 2)],
    "4": [(0, 4, 0, 2), (0, 2, 2, 2), (2, 4, 2, 0)],
    "5": [(2, 4, 0, 4), (0, 4, 0, 2), (0, 2, 2, 2), (2, 2, 2, 0), (2, 0, 0, 0)],
    "6": [(2, 4, 0, 4), (0, 4, 0, 0), (0, 0, 2, 0), (2, 0, 2, 2), (2, 2, 0, 2)],
    "7": [(0, 4, 2, 4), (2, 4, 0.8, 0)],
    "8": [(0, 0, 0, 4), (0, 4, 2, 4), (2, 4, 2, 0), (2, 0, 0, 0), (0, 2, 2, 2)],
    "9": [(2, 2, 0, 2), (0, 2, 0, 4), (0, 4, 2, 4), (2, 4, 2, 0), (2, 0, 0, 0)],
    " ": [],
}


def stencil(
    text: str, x: float, y: float, high: float, z: float = 0.001, heavy: float = 0.16
) -> bmesh.types.BMesh:
    """Letters as flat strokes, from (x, y), high tall."""
    bm = bmesh.new()
    k = high / 4
    for i, letter in enumerate(text):
        for x0, y0, x1, y1 in STROKES[letter]:
            a, b = Vector((x + (i * 3 + x0) * k, y + y0 * k)), Vector((x + (i * 3 + x1) * k, y + y1 * k))
            f = (b - a).normalized() * high * heavy / 2
            s = Vector((-f.y, f.x))
            bm.faces.new([bm.verts.new((p.x, p.y, z)) for p in (a - f - s, b + f - s, b + f + s, a - f + s)])
    bm.normal_update()
    return bm


def noise(n: int, size: float, short: float, long: float, seed: int, slope: float = 1.0) -> np.ndarray:
    """Tiling noise of deviation 1 whose features run from short to long metres across."""
    f = np.hypot(np.fft.fftfreq(n, size / n)[:, None], np.fft.rfftfreq(n, size / n)[None, :])
    band = np.exp(-((f * short) ** 2)) * (1 - np.exp(-((f * long) ** 2))) / np.maximum(f, 1e-3) ** slope
    out = np.fft.irfft2(np.fft.rfft2(np.random.default_rng(seed).standard_normal((n, n))) * band, s=(n, n))
    return (out / out.std()).astype(np.float32)


def save(name: str, pixels: np.ndarray, quality: int) -> None:
    h, w = pixels.shape[:2]
    img = bpy.data.images.new(name, w, h)
    img.pixels[:] = (
        np.concatenate([np.clip(pixels, 0, 1), np.ones((h, w, 1), np.float32)], 2).astype(np.float32).ravel()
    )
    img.filepath_raw = os.path.join(HERE, name + ".jpg")
    img.file_format = "JPEG"
    img.save(quality=quality)
    bpy.data.images.remove(img)


def tile(name: str, h: np.ndarray, size: float, colour: np.ndarray) -> None:
    """A relief's two maps: its colour (drawn values, to be multiplied by the material's own) and its slopes."""
    d = size / h.shape[0]
    n = np.stack(
        [
            -(np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * d),
            -(np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * d),
            np.ones_like(h),
        ],
        -1,
    )
    save(f"crewrooms-{name}-color", colour, 93)
    save(f"crewrooms-{name}-normal", n / np.linalg.norm(n, axis=-1, keepdims=True) * 0.5 + 0.5, 84)


PANEL_TILE, PLATE_TILE = 1.0, 0.32


def diffuser():
    """Light transmitted by the staggered hex grid under a frosted cover."""
    v, u = np.mgrid[0:1024, 0:1024] / 1024
    x, y = (u - 0.5) * 0.493, (v - 0.5) * 0.536
    distance = np.ones_like(u)
    for parity in (0, 1):
        dx = abs((x + parity * 0.039 + 0.039) % 0.078 - 0.039)
        dy = abs((y + parity * 0.065 + 0.065) % 0.13 - 0.065)
        # Round the junctions and scatter light across the perimeter.
        radius = 0.46 * np.maximum(dx, 0.5 * dx + 0.866 * dy) + 0.54 * np.hypot(dx, dy)
        distance = np.minimum(distance, abs(radius - 0.036))
    web = np.exp(-0.5 * (distance / 0.0083) ** 2)
    warm = np.array([1.0, 0.91, 0.84])
    cold = np.array([0.53, 0.84, 0.90])
    name, fade, gain = "lampLocker", 0.65, 0.414
    field = np.clip((v - 0.45) * 1.74 + 0.17 * np.cos(u * 6), 0, 1)
    tint = warm + (cold - warm) * (field * fade)[..., None]
    strength = 1 - web * (gain + 0.045 * v) + 0.032 * np.cos(y * 97)
    save("crewrooms-" + name, np.sqrt(tint * strength[..., None]), 96)


def maps() -> None:
    """panel: sprayed metal, a little orange peel, rubbed pale in places, fine scratches. plate: raised bars laid by turns, their tops worn bright."""
    n = 1024
    up, x = np.mgrid[0:n, 0:n].astype(np.float32) / n
    fine, broad, rub = (
        noise(n, PANEL_TILE, 0.002, 0.012, 1, 0.6),
        noise(n, PANEL_TILE, 0.12, 0.8, 2, 1.2),
        noise(n, PANEL_TILE, 0.01, 0.2, 3, 1.3),
    )
    scratch = np.zeros((n, n), np.float32)
    rng = np.random.default_rng(4)
    for _ in range(130):
        cx, cy, a, long = (
            rng.random(),
            rng.random(),
            rng.normal(0, 0.5) + (math.pi / 2 if rng.random() < 0.4 else 0),
            0.01 + 0.08 * rng.random() ** 2,
        )
        dx, dy = (x - cx + 0.5) % 1 - 0.5, (up - cy + 0.5) % 1 - 0.5
        u, v = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a)
        scratch = np.maximum(
            scratch,
            np.clip(1 - np.abs(v) / 0.0011, 0, 1)
            * np.clip((long - np.abs(u)) / long * 3, 0, 1)
            * (0.3 + 0.7 * rng.random()),
        )
    # Sprayed skin over rolled stock: short draw lines catch grazing light.
    draw = noise(n, PANEL_TILE, 0.0013, 0.003, 41, 0.7)
    draw = sum(np.roll(draw, i, axis=1) for i in range(19)) / 4.36
    h = 0.000019 * draw + 0.00004 * fine + 0.00013 * broad - 0.00012 * scratch
    tone = (
        0.80
        + 0.028 * draw
        + 0.018 * broad
        + 0.024 * fine
        + 0.018 * np.clip(rub - 0.8, 0, 2)
        + 0.085 * scratch
        - 0.018 * np.clip(-rub - 1.0, 0, 2)
    )
    # Rubbed registration ticks and worn fastener shadows along the module seams.
    row = np.abs((up + 0.25) % 0.5 - 0.25)
    line = np.abs((x + 0.25) % 0.5 - 0.25)
    fastener = np.hypot(line - 0.034, row - 0.034)
    shade = np.exp(-(((fastener - 0.005) / 0.0015) ** 2))
    ticks = (line < 0.024) & (row > 0.057) & (row < 0.062) & ((x * 140) % 1 < 0.6)
    h += ticks * 0.00008 - shade * 0.00021
    tone += ticks * 0.123 - shade * 0.33
    tile("panel", h, PANEL_TILE, tone[..., None] * np.array([0.98, 1.0, 1.01], np.float32))
    # Alternating warp and weft with a fine paired stitch at the binding.
    row = np.arange(n, dtype=np.float32)[:, None] / n
    warp = np.cos(2 * np.pi * x * 120)
    weft = np.cos(2 * np.pi * row * 116)
    twill = np.sin(2 * np.pi * (x * 60 + row * 58))
    weave = warp + weft + twill * 0.66
    stitch = (np.abs(row * 4 % 1 - 0.5) > 0.477) * (x * 40 % 1 > 0.24)
    nap = noise(n, PLATE_TILE, 0.002, 0.055, 28)
    relief = 0.000069 * weave + 0.00019 * stitch + 0.0001 * nap
    tint = 0.83 + 0.053 * weave + 0.093 * nap + 0.125 * stitch
    tile("cloth", relief, PLATE_TILE, tint[..., None] * np.ones(3, np.float32))

    k = 8  # bars across the tile, each its cell's long way, by turns
    cu, cv = x * k, up * k
    odd = (np.floor(cu) + np.floor(cv)) % 2
    a, b = cu % 1 - 0.5, cv % 1 - 0.5
    u, v = np.where(odd > 0, a + b, a - b) * 0.7071, np.where(odd > 0, a - b, a + b) * 0.7071
    lift = np.clip((1 - (u / 0.46) ** 2 - (v / 0.13) ** 2) * 2.2, 0, 1)
    worn = np.clip(noise(n, PLATE_TILE, 0.004, 0.12, 6, 1.2) * 0.35 + 0.55, 0, 1)
    fine = noise(n, PLATE_TILE, 0.0008, 0.005, 7, 0.6)
    h = 0.0013 * lift + 0.00002 * fine
    tone = (
        0.62
        + 0.02 * fine
        + 0.05 * noise(n, PLATE_TILE, 0.03, 0.3, 8, 1.2)
        + 0.30 * np.clip(lift * 1.6 - 0.6, 0, 1) * worn
    )
    tile("plate", h, PLATE_TILE, tone[..., None] * np.array([0.98, 1.0, 1.0], np.float32))


def displays():
    # Two instruments in a single atlas. Orbital plot and plant pressure histories.
    y, x = np.mgrid[0:1024, 0:1024] / 1024
    atlas = np.zeros((1024, 1024, 3), np.float32)
    for j in (0, 1):
        v = 2 * y - j
        mask = (v >= 0) & (v < 1)

        def draw(test, c, mask=mask):
            atlas[mask & test] = c

        draw(mask, (0.023, 0.105, 0.173))
        draw((x * 32 % 1 < 0.024) | (v * 20 % 1 < 0.035), (0.092, 0.213, 0.281))
        ice = (0.55, 0.923, 1)
        hot = (1, 0.43, 0.166)
        draw((abs(v - 0.91) < 0.004) | (abs(v - 0.105) < 0.003) | (abs(x - 0.76) < 0.002), ice)
        for i in range(15):
            draw(
                (abs(v - 0.15 - i * 0.049) < 0.014) & (x > 0.79) & (x < 0.84 + 0.119 * math.sin(i * 7) ** 2),
                ice if i != 3 else hot,
            )
        if j == 0:
            for i in range(4):
                r = np.hypot((x - 0.37) * 1.7, v - 0.5)
                draw(abs(r - 0.103 - i * 0.078) < 0.003, ice)
            draw((abs(v - 0.47 - 0.31 * np.sin(5 * x - 1)) < 0.005) & (x < 0.75), hot)
            draw((abs(v - 0.5) < 0.002) | (abs(x - 0.37) < 0.001), ice)
        else:
            for i in range(6):
                offset = x - 0.102 - i * 0.118
                draw((abs(offset) < 0.042) & (v > 0.18) & (v < 0.7 + 0.156 * math.sin(i * 4)), (0.11, 0.39, 0.55))
                draw((abs(offset) < 0.043) & (abs(v - 0.5 - 0.14 * math.sin(i)) < 0.011), hot)
            draw((abs(v - 0.53 - 0.14 * np.sin(12 * x) - 0.03 * np.sin(116 * x)) < 0.005) & (x < 0.75), ice)
    save("crewrooms-display", atlas, 94)


kit.reset()
tiles = ["panel", "cloth", "plate"]
images = [tile + "-" + kind for tile in tiles for kind in ("color", "normal")] + ["lampLocker", "display"]
if (
    "maps" in ARGS
    or not ARGS
    or any(not os.path.exists(os.path.join(HERE, "crewrooms-" + name + ".jpg")) for name in images)
):
    diffuser()
    displays()
    maps()
    kit.reset()
paints = dict(
    screen_map="FFFFFF",
    panel_map="485465",
    panel_map_dark="252E3A",
    panel_map_light="647481",
    seal="10151D",
    recess="060B12",
    steel="879EAA",
    edge="566878",
    pipe="B1C4CB",
    red="8A232B",
    ink="BFCED4",
    amber="C6A137",
    plate_map="45515C",
    cloth_map_fabric="3A4750",
    cloth_map_fold="1B232F",
    cloth_map_pad="778B89",
    cloth_map_cushion="869499",
    cloth_map_tape="292E33",
    lampCyan="56F4FF",
    lampWhite="D7F2FF",
    lampDiffuser="ACD2DE",
    lampDeck="7EA7B6",
    lampLocker="FFFFFF",
    lampDisplay="407799",
    lampGold="FFAD46",
    terracotta="AA503C",
    ivory="D3DCDC",
    lampLens="577F87",
    lampEdge="F5FFFF",
)
model = kit.Model(
    "crewrooms",
    {
        k: (
            linear("#" + v),
            0.98 if k == "lampLocker" else 0.37 if k in ("steel", "pipe") else 0.57,
            0.48 if k in ("steel", "pipe", "edge") else 0.08,
        )
        for k, v in paints.items()
    },
    {"rays": 20 if not ARGS or "export" in ARGS else 5, "reach": 0.54, "floor": 0},
)
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
NX, NZ = (-1, 0, 0), (0, 0, -1)
# Local +z runs outboard, +x to the viewer's left when entering.
rooms = {
    "cabin_kamal": (1, 4.900, -0.95, 1.45, 2.6),
    "cabin_burton": (-1, 4.900, -1.2, 1.2, 2.6),
    "head": (-1, 10.130, -0.8, 0.8, 2.0),
}


def add(m, b):
    bmesh.ops.transform(b, matrix=transform, verts=b.verts)
    b.normal_update()
    model.add(room, m, b, 35)


def face(at, u, v=Y):
    def place(m, b):
        add(m, stood(b, at, u, v))

    return place


def box(m, p, d, b=0):
    add(m, kit.box(*d, at=p, bevel=b))


def shape(x, y, w, h, r=0, n=1):
    loop = rect(x - w / 2, y - h / 2, x + w / 2, y + h / 2)
    return eased(loop, r, n) if r else loop


def panel(f, m, x, y, w, h, top=0.02, r=0.025, base=0, b=0.004, n=1):
    f(m, framed(shape(x, y, w, h, r, n), [], top, b, base))


def lamp(f, m, x, y, w, h, d, r):
    panel(f, "seal", x, y, w + 0.026, h + 0.026, d - 0.003, r + 0.01, min(0, d - 0.019), 0.004, 1)
    f(m, sheet(shape(x, y, w, h, r, 4), d - 0.0029))


def open_trim(trim):
    # Remove the bottom run from both frame and gasket, including the reverse face.
    bottom = [f for f in trim.faces if max(v.co.y for v in f.verts) < 0]
    bmesh.ops.delete(trim, geom=bottom, context="FACES")
    for v in trim.verts:
        if v.co.y < 0:
            v.co.y = 0
    return trim


def gasket():
    """The seal round the doorway and the face that closes it toward the passage."""
    band = framed(hole, [inset(hole, 0.035)], 0.018, 0, -0.054)
    # Its outer wall is bedded in the trim: left in, it lies in the trim's own plane and flickers.
    bedded = [f for f in band.faces if abs(f.normal.z) < 0.01 and f.normal.dot(f.calc_center_median() - Vector((0, 1, 0))) > 0]
    bmesh.ops.delete(band, geom=bedded, context="FACES")
    back = bmesh.new()
    flat(back, [wound(hole), inset(wound(hole), 0.035)], -0.054)
    bmesh.ops.reverse_faces(back, faces=back.faces)
    back.normal_update()
    return band, back


def handle(f, x, y=1.16, h=0.48, depth=0.104, radius=0.015):
    for s in (-1, 1):
        panel(
            f,
            "edge",
            x,
            y + s * h / 2,
            0.094,
            0.072,
            min(0.04, depth - 0.013),
            0.023,
            -0.004 if depth == 0.044 else -0.008,
            b=0,
        )
        # Tapered socket projects from a flush foot. The tube runs into both.
        panel(f, "edge", x, y + s * h / 2, 0.046, 0.048, depth + radius + 0.001, 0.009, 0.014, 0.004)
    f("steel", rod(radius, h, (x, y, depth), "y", 24))


def label(f, t, x, y, h, d, m="ink"):
    f(m, stencil(t, x - (len(t) * 3 - 1) * h / 8, y - h / 2, h, d))


def patch(f, m, x, y, w, h, d, r=0):
    f(m, sheet(shape(x, y, w, h, r), d))


def vent(f, x, y, w, d, n=5):
    patch(f, "seal", x, y, w, 0.022 * n + 0.018, d, 0.012)
    for i in range(n):
        panel(f, "edge", x, y + (i - (n - 1) / 2) * 0.022, w - 0.023, 0.009, d + 0.012, 0, d, 0)


def plate(f, x, y, w, h, d=0.019, m="panel_map"):
    panel(f, m, x, y, w, h, d, 0.024, 0, 0.004)
    f("red", ring(shape(x, y, w - 0.033, h - 0.033, 0.016), 0.006, d + 0.0005))
    for s in [-1, 1]:
        for k in [-1, 1]:
            patch(f, "steel", x + s * (w / 2 - 0.032), y + k * (h / 2 - 0.032), 0.012, 0.012, d + 0.001, 0.003)


def shell():
    mid = (lo + hi) / 2
    w = hi - lo
    # 170 mm reveals behind the passage arch, starting behind the leaf.
    box("plate_map", (0, -0.02, -0.064), (0.93, 0.04, 0.128))
    for sign in (-1, 1):
        box("seal", (sign * 0.473, 1.05, -0.055), (0.016, 2.1, 0.11))
    box("seal", (0, 2.11, -0.055), (0.93, 0.02, 0.11))
    entry = face((0, 0, 0), X)
    for a, b in [(lo, -0.465), (0.465, hi)]:
        patch(entry, "seal", (a + b) / 2, 1.15, b - a, 2.30, 0)
        panel(entry, "panel_map", (a + b) / 2, 1.14, b - a - 0.018, 2.26, 0.018, 0.028)
    patch(entry, "seal", 0, 2.2, 0.93, 0.2, 0)
    entry("panel_map_light", open_trim(framed(inset(hole, -0.081), [hole], 0.06, 0.011, -0.013)))
    for part in gasket():
        entry("seal", open_trim(part))
    for sign in (-1, 1):
        handle(entry, sign * 0.63, 1.18, 0.41, 0.082)
        for y in (0.4, 1.75):
            panel(entry, "seal", sign * 0.514, y, 0.064, 0.125, 0.073, 0.012, 0.059, 0)
    for sign in (-1, 1):
        seam = min(0.833, (hi if sign > 0 else -lo) - 0.073)
        for j in range(4):
            y = 0.686 + j * 0.285
            patch(entry, "red", sign * (seam - 0.086), y, 0.186, 0.006, 0.019)
            panel(entry, "seal", sign * seam, y, 0.079, 0.056, 0.033, 0.012, 0.017, 0)
        patch(entry, "edge", sign * 0.503, 1.087, 0.018, 1.583, 0.061)
        for y in (0.56, 1.395):
            patch(entry, "steel", sign * 0.503, y, 0.019, 0.084, 0.062)
    lamp(entry, "lampWhite", 0, 2.218, 0.51, 0.054, 0.044, 0.022)
    label(
        entry,
        {"head": "HEAD", "cabin_kamal": "A KAMAL", "cabin_burton": "A BURTON"}[room],
        0.04,
        2.145,
        0.039,
        0.062,
    )
    box("plate_map", (mid, -0.025, L / 2), (w, 0.05, L))
    box("seal", (mid, 2.33, L / 2), (w, 0.06, L))
    ceiling = face((mid, 2.3, L / 2), X, Z)
    for sign in (-1, 1):
        panel(ceiling, "panel_map_dark", sign * w / 4, 0, w / 2 - 0.014, L - 0.02, 0.017, 0.06)
        lamp(
            ceiling, "lampWhite", sign * 0.255 if room == "head" else sign * 0.48, 0, 0.079, L - 0.58, 0.052, 0.025
        )
    vent(ceiling, 0, 0.45, 0.29, 0.019, 6)
    for sign in (-1, 1):
        rail = sign * (0.255 if room == "head" else 0.48)
        for j in (-1, 1):
            panel(ceiling, "edge", rail, j * (L / 2 - 0.29), 0.131, 0.083, 0.063, 0.015, 0.015)
            for u in (-0.041, 0.041):
                patch(ceiling, "steel", rail + u, j * (L / 2 - 0.29), 0.013, 0.013, 0.064, 0.004)
        panel(ceiling, "panel_map", sign * (w / 2 - 0.123), 0, 0.221, L - 0.032, 0.126, 0.047, 0.017, 0.024)
        for i in range(3):
            panel(ceiling, "seal", sign * (w / 2 - 0.123), (i - 1) * L / 3, 0.164, 0.045, 0.13, 0.01, 0.121, 0)
        # Below the cable raceways, longitudinal retaining clips.
        for i in (-1, 1):
            panel(ceiling, "edge", sign * (w / 2 - 0.123), i * L * 0.18, 0.217, 0.063, 0.132, 0.012, 0.125, 0)
    for x, u in [(lo, NZ), (hi, Z)]:
        f = face((x, 0, L / 2), u)
        patch(f, "seal", 0, 1.15, L, 2.3, 0)
        for i in (-1, 0, 1):
            for y, h in [(0.35, 0.68), (1.32, 1.23), (2.12, 0.34)]:
                panel(f, "panel_map", i * L / 3, y, L / 3 - 0.012, h, 0.015, 0.026, 0, 0)
        box("edge", (x - u[2] * 0.025, 0.06, L / 2), (0.05, 0.12, L))
        for t in (-1, 1):
            panel(f, "edge", t * (L / 2 - 0.056), 1.15, 0.09, 2.3, 0.055, 0.01, 0, 0.007)
    end = face((mid, 0, L), NX)
    patch(end, "seal", 0, 1.15, w, 2.3, 0)
    for i in range(4):
        panel(end, "panel_map", w * (i - 1.5) / 4, 1.15, w / 4 - 0.013, 2.28, 0.021, 0.036, 0, 0)
    for i in (-1, 1):
        box("seal", (mid + i * w * 0.35, 0.001, L / 2), (0.016, 0.002, L))
        box("steel", (mid + i * w * 0.35, 0.002, L / 2), (0.006, 0.002, L))


def bunk():
    c = (lo + hi) / 2
    # Holden's rolled front rail, with one berth and restrained bedding.
    for s in (-1, 1):
        x = c + s * 1.075
        box("edge", (x, 1.14, 2.15), (0.108, 2.28, 0.87), 0.014)
        box("steel", (x, 1.14, 1.709), (0.074, 2.27, 0.026), 0.009)
        box("seal", (x, 1.18, 1.69), (0.039, 0.14, 0.021))
        box("red", (x, 1.18, 1.678), (0.023, 0.068, 0.007))
    box("panel_map_dark", (c, 0.285, 2.21), (2.06, 0.57, 0.76))
    drawers = face((c, 0, 1.83), NX)
    for x in (-0.68, 0, 0.68):
        plate(drawers, x, 0.29, 0.666, 0.415)
        panel(drawers, "seal", x, 0.387, 0.175, 0.062, 0.028, 0.018, 0.019, 0)
        patch(drawers, "edge", x, 0.4, 0.137, 0.013, 0.029)
    for y in (0.58, 2.14):
        box("steel", (c, y, 2.15), (2.15, 0.123, 0.86), 0.014)
        box("edge", (c, y - 0.01, 1.705), (2.09, 0.124, 0.055), 0.01)
        box("seal", (c, y - 0.039, 1.675), (1.97, 0.013, 0.008))
    box("cloth_map_cushion", (c, 0.72, 2.15), (2.02, 0.16, 0.785), 0.048)
    box("cloth_map_tape", (c, 0.681, 2.15), (2.024, 0.018, 0.789), 0.007)
    for s in (-1, 1):
        box("cloth_map_fold", (c + 0.27 * s, 0.782, 2.15), (0.092, 0.064, 0.8), 0.008)
        box("steel", (c + 0.27 * s, 0.745, 1.746), (0.108, 0.06, 0.017), 0.006)
        box("seal", (c + 0.27 * s, 0.745, 1.736), (0.074, 0.026, 0.005))
    pillow = kit.loft(
        [
            dict(y=y, rx=a, rz=b, n=3.8)
            for y, a, b in [(0, 0.146, 0.238), (0.035, 0.202, 0.318), (0.084, 0.19, 0.29), (0.126, 0.122, 0.218)]
        ],
        24,
    )
    add("cloth_map_cushion", kit.move(pillow, c - 0.746, 0.801, 2.16))
    for i in range(3):
        box(
            "cloth_map_fabric" if i != 1 else "cloth_map_fold",
            (c + 0.701, 0.828 + i * 0.054, 2.14),
            (0.496 - i * 0.015, 0.068, 0.692 - i * 0.018),
            0.028,
        )
    # A pair of seams along the duvet folds.
    for i in range(3):
        box("cloth_map_tape", (c + 0.701, 0.828 + i * 0.054, 1.792 + 0.009 * i), (0.445, 0.009, 0.004))
    for x in (-0.14, 0.14):
        box("cloth_map_tape", (c + 0.701 + x, 0.91, 2.14), (0.043, 0.176, 0.7), 0.012)
    rear = face((c, 0, L), NX)
    for i in (-1, 0, 1):
        panel(rear, "cloth_map_fold", i * 0.655, 1.46, 0.645, 1.24, 0.056, 0.044, 0.018, 0.009)
    lamp(rear, "lampWhite", 0, 1.965, 1.44, 0.038, 0.081, 0.017)
    handle(rear, 0.83, 1.427, 0.407, 0.139)
    # Broad padded wall straps, longitudinal reading strip, end pocket.
    for x in (-0.662, 0.655):
        panel(rear, "cloth_map_tape", x, 1.459, 0.035, 1.257, 0.07, 0.006, 0.019)
        for h in (0.93, 1.826):
            panel(rear, "edge", x, h, 0.061, 0.083, 0.08, 0.011, 0.065)
            patch(rear, "seal", x, h, 0.044, 0.041, 0.081)
    panel(rear, "panel_map_dark", -0.304, 1.356, 0.485, 0.29, 0.087, 0.028, 0.041)
    panel(rear, "seal", -0.304, 1.455, 0.42, 0.053, 0.094, 0.013, 0.086, 0)
    panel(rear, "cloth_map_fabric", -0.304, 1.315, 0.436, 0.218, 0.112, 0.034, 0.086, 0.009)
    patch(rear, "cloth_map_tape", -0.304, 1.375, 0.433, 0.037, 0.113)
    patch(rear, "amber", -0.151, 1.374, 0.068, 0.023, 0.114)
    label(rear, "KIT", -0.427, 1.306, 0.044, 0.114)
    vent(rear, 0.383, 1.806, 0.335, 0.058, 5)
    for x in (-0.94, 0.94):
        box("seal", (c + x, 1.372, 2.545), (0.039, 1.29, 0.06))
    for dx in (-0.96, 0.945):
        for h in (0.578, 2.139):
            box("panel_map_dark", (c + dx, h, 1.679), (0.103, 0.101, 0.036), 0.008)
            for offset in (-0.024, 0.024):
                patch(face((c + dx, 0, 1.661), NX), "steel", offset, h, 0.014, 0.014, 0.001, 0.004)
    label(face((c, 0, 1.677), NX), "DECK 02" if pilot else "DECK 06", 0, 2.146, 0.045, 0.002)


def locker():
    # Outboard return of the single suit station
    box("panel_map_dark", (hi - 0.188, 1.15, 0.79), (0.376, 2.29, 1.30), 0.016)
    f = face((hi - 0.376, 0, 0.79), Z)
    for t in [-0.31, 0.31]:
        plate(f, t, 1.13, 0.61, 2.208, 0.021)
        vent(f, t, 1.925, 0.415, 0.022, 3)
        panel(f, "seal", t, 1.366, 0.534, 0.61, 0.047, 0.022, 0.02)
        patch(f, "lampLocker", t, 1.366, 0.477, 0.536, 0.048, 0.012)
        for a in (-1, 1):
            for h in (1.16, 1.565):
                panel(f, "steel", t + a * 0.255, h, 0.021, 0.042, 0.054, 0.004, 0.046, 0)
        panel(f, "panel_map_dark", t, 0.574, 0.52, 0.846, 0.052, 0.04, 0.019)
        for h in (0.37, 0.76):
            panel(f, "edge", t, h, 0.435, 0.34, 0.071, 0.024, 0.05)
            panel(f, "seal", t, h + 0.088, 0.18, 0.054, 0.079, 0.018, 0.07, 0)
            patch(f, "steel", t, h + 0.101, 0.143, 0.009, 0.08)
        panel(f, "seal", t, 1.72, 0.14, 0.048, 0.04, 0.008, 0.02, 0)
        patch(f, "lampCyan", t - 0.038, 1.72, 0.018, 0.013, 0.041)
    panel(f, "seal", 0, 1.13, 0.066, 2.22, 0.082, 0.015)
    for j in range(12):
        y = 0.22 + 0.056 * j
        f("amber", sheet([(-0.028, y), (0.028, y + 0.025), (0.028, y + 0.054), (-0.028, y + 0.029)], 0.083))
    label(f, "FLIGHT" if pilot else "ENGINE", 0, 2.083, 0.062, 0.084)
    handle(f, 0.55, 1.35, 0.39, 0.125)
    # Retained harnesses against the black webbing, double-S carabiners.
    for j in (-1, 1):
        for sidebelt in (-1, 1):
            u = 0.31 * j + 0.128 * sidebelt
            panel(f, "cloth_map_fold", u, 0.627, 0.057, 0.913, 0.087, 0.009, 0.068, 0.004)
            panel(f, "edge", u, 0.705, 0.083, 0.086, 0.101, 0.014, 0.084)
            patch(f, "seal", u, 0.705, 0.053, 0.047, 0.102, 0.006)
            patch(f, "steel", u, 0.705, 0.062, 0.013, 0.103)
            panel(f, "cloth_map_tape", u, 0.416, 0.074, 0.064, 0.094, 0.008, 0.086, 0)
            f("steel", ring(shape(u, 0.989, 0.072, 0.118, 0.034, 3), 0.009, 0.09))
        panel(f, "seal", j * 0.31, 0.569, 0.407, 0.104, 0.112, 0.018, 0.079)
        panel(f, "edge", j * 0.31, 0.569, 0.122, 0.12, 0.125, 0.015, 0.11)
        patch(f, "red", j * 0.31, 0.577, 0.092, 0.057, 0.126, 0.011)
        patch(f, "steel", j * 0.31, 0.545, 0.083, 0.009, 0.127)
        for i in range(4):
            patch(f, "steel", j * 0.31 - 0.072 + i * 0.048, 0.576, 0.014, 0.058, 0.113)
    # Gasketed service cover closes the far return
    end = face((hi - 0.19, 0, 1.44), X)
    vent(end, 0, 1.66, 0.254, 0.001, 6)
    lamp(end, "lampCyan", 0, 1.10, 0.037, 0.86, 0.02, 0.017)


def desk():
    f = face((lo, 0, 0.904), NZ)
    plate(f, 0, 1.364, 1.1, 1.346, 0.044, "panel_map_dark")
    panel(f, "edge", 0, 1.46, 0.926, 0.626, 0.077, 0.046, 0.04, 0.008)
    panel(f, "seal", 0, 1.46, 0.895, 0.59, 0.082, 0.042, 0.076, 0)
    patch(f, "screen_map", 0, 1.46, 0.842, 0.512, 0.084, 0.018)
    lamp(f, "lampWhite", 0, 1.905, 0.75, 0.043, 0.091, 0.019)
    vent(f, -0.28, 1.002, 0.302, 0.045, 4)
    for x in (-0.495, 0.495):
        for y in (1.21, 1.69):
            panel(f, "edge", x, y, 0.075, 0.132, 0.071, 0.011, 0.043)
            for h in (-0.04, 0.04):
                patch(f, "seal", x, y + h, 0.013, 0.013, 0.072, 0.004)
        for y in (1.158, 1.768):
            patch(f, "amber", x * 0.794, y, 0.056, 0.008, 0.083)
    # The fold pivots terminate against the edge rail.
    box("edge", (lo + 0.029, 0.753, 0.904), (0.048, 0.105, 1.104), 0.009)
    for i in range(7):
        panel(f, "seal", 0.012 + 0.05 * i, 0.934, 0.039, 0.022, 0.056, 0.004, 0.044, 0)
        patch(f, "lampCyan" if i in (2, 4) else "steel", 0.012 + 0.05 * i, 0.934, 0.019, 0.006, 0.057)
    label(f, "FLIGHT 02" if pilot else "DRIVE 06", 0.19, 1, 0.042, 0.045)
    for i in range(6):
        panel(f, "seal", -0.33 + i * 0.132, 1.104, 0.115, 0.044, 0.068, 0.007, 0.044, 0)
        patch(f, "lampCyan" if i == 1 else "steel", -0.33 + i * 0.132, 1.105, 0.05, 0.009, 0.069)
    box("steel", (lo + 0.29, 0.773, 0.904), (0.551, 0.055, 1.09), 0.012)
    box("panel_map_dark", (lo + 0.294, 0.804, 0.904), (0.49, 0.008, 1.012), 0.003)
    for s in (-1, 1):
        z = 0.904 + s * 0.43
        box("edge", (lo + 0.052, 0.571, z), (0.064, 0.41, 0.084), 0.01)
        add("pipe", rod(0.032, 0.12, (lo + 0.083, 0.72, z), "z", 24))
        add("edge", kit.tube([(lo + 0.058, 0.42, z), (lo + 0.436, 0.75, z)], 0.018, 24))
        box("seal", (lo + 0.445, 0.74, z), (0.113, 0.042, 0.055), 0.006)
    if pilot:
        # Clamped flip-top drinks flask, enamel bands and a strapped flight log
        x = lo + 0.26
        add("seal", rod(0.085, 0.025, (x, 0.82, 0.605), segments=24))
        add(
            "terracotta",
            kit.move(
                kit.lathe(
                    [
                        (0, 0),
                        (0.061, 0),
                        (0.064, 0.012),
                        (0.064, 0.177),
                        (0.053, 0.196),
                        (0.042, 0.199),
                        (0.042, 0.224),
                        (0, 0.224),
                    ],
                    24,
                ),
                x,
                0.83,
                0.605,
            ),
        )
        for y in (0.878, 0.966, 1.056):
            add("ivory", rod(0.065 if y < 1 else 0.05, 0.012, (x, y, 0.605), segments=24))
        box("seal", (x, 1.074, 0.605), (0.115, 0.033, 0.076), 0.01)
        book = face((x, 0.808, 1.13), X, NZ)
        panel(book, "red", 0, 0, 0.301, 0.415, 0.043, 0.018)
        patch(book, "cloth_map_tape", 0.081, 0, 0.038, 0.415, 0.044)
        # Its title reads from the desk's front, as the lettering on the wall over it does.
        title = face((x, 0.808, 1.13), NZ, NX)
        label(title, "LOG", 0, 0.036, 0.053, 0.044)
    else:
        # Double-ended spanners in spring clips and a magnetic parts dish
        for i in range(3):
            x = lo + 0.17 + i * 0.086
            tool = face((x, 0.817, 0.701), X, NZ)
            panel(tool, "steel", 0, 0, 0.03, 0.238 + i * 0.04, 0.009, 0.009, -0.009, 0.003)
            patch(tool, "edge", 0, 0, 0.015, 0.157, 0.01)
            for s in (-1, 1):
                y = s * (0.12 + i * 0.02)
                panel(tool, "steel", 0, y, 0.066, 0.053, 0.014, 0.012, -0.009)
                patch(tool, "seal", 0, y, 0.038, 0.035, 0.015, 0.011)
            box("amber", (x, 0.833, 0.7), (0.045, 0.012, 0.048), 0.004)
        box("seal", (lo + 0.285, 0.812, 0.701), (0.352, 0.008, 0.44))
        add(
            "steel",
            kit.move(
                kit.lathe([(0, 0), (0.114, 0), (0.127, 0.054), (0.117, 0.056), (0.106, 0.009), (0, 0.009)], 24),
                lo + 0.275,
                0.808,
                1.199,
            ),
        )
        for i in range(5):
            a = i * 2.4
            add(
                "edge",
                rod(
                    0.024,
                    0.024,
                    (lo + 0.275 + 0.074 * math.cos(a), 0.829, 1.199 + 0.074 * math.sin(a)),
                    segments=6,
                ),
            )


def ceramics(m, x, z, profile, n=3):
    add(m, kit.loft([dict(y=y, rx=w, rz=d, cx=x, cz=z, n=n) for y, w, d in profile], 24))


def washroom():
    # Rear wet bay with open step-through and a grated recovery pan.
    wet = face((0, 0, L), NX)
    box("panel_map_dark", (0, 0.021, 1.567), (1.49, 0.042, 0.825), 0.012)
    for i in range(24):
        box("steel", ((i - 11.5) * 0.058, 0.047, 1.566), (0.039, 0.012, 0.728))
    for sign in (-1, 1):
        x = sign * 0.551
        box("edge", (x, 1.147, 1.177), (0.45, 2.294, 0.055), 0.012)
        f = face((x, 0, 1.1495), NX)
        plate(f, 0, 1.18, 0.417, 2.095, 0.014, "panel_map_dark")
        handle(f, sign * 0.143, 1.285, 0.602, 0.092, 0.017)
        lamp(f, "lampCyan", -sign * 0.147, 1.269, 0.026, 1.56, 0.045, 0.012)
        handle(wet, sign * 0.531, 1.207, 0.773, 0.135, 0.018)
    # Retracted splash curtain and roller sill.
    for sign in (-1, 1):
        for j in range(4):
            box(
                "cloth_map_fabric",
                (sign * (0.351 + j * 0.038), 1.059, 1.237 + j * 0.014),
                (0.052, 1.987, 0.056),
                0,
            )
        box("steel", (sign * 0.347, 1.062, 1.238), (0.016, 2.037, 0.071), 0.005)
        box("seal", (sign * 0.404, 0.981, 1.252), (0.161, 0.071, 0.128), 0.008)
        box("red", (sign * 0.404, 0.981, 1.32), (0.085, 0.023, 0.012))
    box("edge", (0, 0.056, 1.189), (1.465, 0.023, 0.094), 0.007)
    box("seal", (0, 0.068, 1.189), (0.65, 0.006, 0.011))
    box("seal", (0, 2.158, 1.181), (1.52, 0.225, 0.066), 0.014)
    label(face((0, 0, 1.148), NX), "SHOWER", 0, 2.152, 0.061, 0.002)
    for h in (0.45, 0.92, 1.39, 1.86):
        panel(wet, "panel_map_light", 0, h, 0.822, 0.455, 0.041, 0.018, 0.017, 0.004)
    vent(wet, 0, 0.416, 0.56, 0.043, 6)
    for i in (-1, 1):
        panel(wet, "edge", 0.256, 1.438 + i * 0.4825, 0.103, 0.109, 0.058, 0.014, 0.019)
    rail = face((0, 0, 1.947), NX)
    handle(rail, 0.256, 1.438, 0.965, 0.078, 0.014)
    panel(rail, "edge", 0.256, 1.69, 0.124, 0.13, 0.112, 0.014, 0.048)
    rail("pipe", rod(0.074, 0.046, (0.256, 1.69, 0.135), "z", 24))
    rail("seal", rod(0.062, 0.01, (0.256, 1.69, 0.161), "z", 24))
    for i in range(14):
        a = i * math.tau / 14
        patch(rail, "steel", 0.256 + 0.046 * math.cos(a), 1.69 + 0.046 * math.sin(a), 0.008, 0.008, 0.167)
    hose = [
        (0.256, 1.64, 0.12),
        (0.26, 1.18, 0.176),
        (0.24, 0.923, 0.196),
        (0.165, 0.8, 0.199),
        (0.055, 0.792, 0.184),
        (-0.041, 0.88, 0.17),
        (-0.071, 1.173, 0.132),
    ]
    rail("edge", kit.tube(hose, 0.012, 24, 1))
    panel(rail, "edge", -0.07, 1.229, 0.285, 0.166, 0.149, 0.018, -0.02)
    for i in [-1, 1]:
        rail("steel", rod(0.047, 0.038, (-0.07 + i * 0.065, 1.229, 0.164), "z", 24))
        patch(rail, "lampCyan" if i < 0 else "red", -0.07 + i * 0.065, 1.23, 0.012, 0.057, 0.184)
    for h in (1.11, 1.286, 1.48):
        panel(rail, "edge", -0.346, h, 0.098, 0.148, 0.1, 0.018, -0.014)
        patch(rail, "seal", -0.346, h, 0.08, 0.031, 0.101)
        patch(rail, "lampCyan", -0.346, h, 0.041, 0.006, 0.102)
    # Vacuum bowl and restraint rails. Inner shell tapers towards suction throat.
    wc = face((hi, 0, 0.612), Z)
    plate(wc, 0, 0.64, 0.677, 1.144, 0.045, "panel_map_light")
    panel(wc, "seal", 0, 0.31, 0.307, 0.245, 0.232, 0.067, 0.044, 0.025, 3)
    cx = hi - 0.313

    def rim(m, rows):
        sections = [dict(y=y, rx=a, rz=b, cx=cx, cz=0.612, n=2.4) for y, a, b in rows]
        add(m, kit.loft(sections, 24, False))

    rim("steel", [(0.227, 0.101, 0.106), (0.286, 0.163, 0.154), (0.441, 0.229, 0.191), (0.473, 0.222, 0.19)])
    rim(
        "seal",
        [
            (0.467, 0.223, 0.19),
            (0.488, 0.233, 0.192),
            (0.505, 0.217, 0.183),
            (0.506, 0.169, 0.123),
            (0.493, 0.158, 0.118),
            (0.475, 0.16, 0.118),
        ],
    )
    rim("ivory", [(0.494, 0.163, 0.12), (0.462, 0.154, 0.115), (0.374, 0.118, 0.086), (0.33, 0.059, 0.044)])
    ceramics("recess", cx, 0.612, [(0.324, 0.061, 0.046), (0.332, 0.061, 0.046)])
    for s in [-1, 1]:
        panel(wc, "edge", s * 0.238, 0.59, 0.054, 0.133, 0.452, 0.018, 0.044, 0.01)
        wc("steel", rod(0.022, 0.398, (s * 0.238, 0.651, 0.25), "z", 24))
        patch(wc, "cloth_map_tape", s * 0.238, 0.577, 0.046, 0.11, 0.453)
    vent(wc, 0, 0.81, 0.348, 0.047, 4)
    label(wc, "VAC", 0, 0.974, 0.046, 0.047)
    wc("edge", rod(0.074, 0.061, (0, 1.113, 0.071), "z", 24))
    wc("lampCyan", rod(0.049, 0.008, (0, 1.113, 0.106), "z", 24))
    handle(wc, -0.268, 1.44, 0.44, 0.13, 0.019)
    lamp(wc, "lampWhite", 0, 1.831, 0.488, 0.055, 0.059, 0.021)
    # Captive foot loops, vacuum feed with annular quick-connects.
    for u in (-0.14, 0.14):
        wc(
            "edge",
            kit.tube([(u, 0.024, 0.375), (u, 0.109, 0.389), (u, 0.117, 0.499), (u, 0.025, 0.511)], 0.012, 24, 1),
        )
        panel(wc, "seal", u, 0.022, 0.081, 0.041, 0.557, 0.009, 0.047, 0.003)
        patch(wc, "amber", u, 0.022, 0.047, 0.012, 0.558)
    wc("pipe", rod(0.064, 0.345, (0, 0.171, 0.189), "z", 24))
    for depth in (0.097, 0.293):
        wc("edge", rod(0.079, 0.05, (0, 0.171, depth), "z", 24))
    # Basin with a rolled lip, inner glaze, drain and wall mixer
    basin = face((lo, 0, 0.608), NZ)
    plate(basin, 0, 1.246, 0.748, 1.811, 0.048, "panel_map_light")
    panel(basin, "edge", 0, 0.588, 0.36, 0.355, 0.209, 0.076, 0.045, 0.024, 3)
    bowl = [
        (0.716, 0.081, 0.173),
        (0.782, 0.16, 0.246),
        (0.882, 0.184, 0.299),
        (0.902, 0.179, 0.29),
        (0.902, 0.145, 0.253),
        (0.875, 0.14, 0.245),
        (0.786, 0.083, 0.146),
        (0.78, 0.032, 0.038),
    ]
    bx = lo + 0.224
    add("ivory", kit.loft([dict(cx=bx, cz=0.608, y=y, rx=a, rz=b, n=3.3) for y, a, b in bowl], 24, False))
    add("seal", rod(0.037, 0.024, (bx, 0.771, 0.608), segments=24))
    basin(
        "pipe", kit.tube([(0, 0.996, 0.044), (0, 0.996, 0.193), (0, 0.972, 0.22), (0, 0.937, 0.22)], 0.018, 24, 1)
    )
    for s in [-1, 1]:
        panel(basin, "steel", s * 0.129, 0.994, 0.091, 0.049, 0.094, 0.014, 0.048)
        patch(basin, "red" if s < 0 else "lampCyan", s * 0.129, 0.994, 0.054, 0.009, 0.095)
    panel(basin, "seal", 0, 1.539, 0.562, 0.786, 0.076, 0.052, 0.047)
    patch(basin, "steel", 0, 1.539, 0.523, 0.749, 0.077, 0.04)
    lamp(basin, "lampWhite", 0, 2.033, 0.512, 0.041, 0.085, 0.019)
    for s in [-1, 1]:
        handle(basin, s * 0.322, 1.39, 0.542, 0.131)
    panel(basin, "steel", 0, 1.542, 0.498, 0.712, 0.084, 0.032, 0.074, 0.004)
    patch(basin, "edge", 0, 1.53, 0.476, 0.674, 0.085, 0.028)
    basin("ink", ring(shape(0, 1.53, 0.46, 0.658, 0.025), 0.004, 0.086))
    for u in (-0.19, 0.19):
        patch(basin, "seal", u, 1.898, 0.033, 0.017, 0.085, 0.003)
        patch(basin, "lampCyan", u, 1.898, 0.013, 0.009, 0.086)
    label(basin, "WATER", 0, 1.085, 0.031, 0.049)


STROKES["B"] = [
    (0, 0, 0, 4),
    (0, 4, 1.6, 4),
    (1.6, 4, 2, 3.6),
    (2, 3.6, 2, 2.5),
    (2, 2.5, 1.5, 2),
    (1.5, 2, 0, 2),
    (1.5, 2, 2, 1.5),
    (2, 1.5, 2, 0.4),
    (2, 0.4, 1.6, 0),
    (1.6, 0, 0, 0),
]
STROKES["M"] = [(0, 0, 0, 4), (0, 4, 1, 2), (1, 2, 2, 4), (2, 4, 2, 0)]
hole = [(-0.465, -0.12), (0.465, -0.12)] + [(x, y) for x, y in shape(0, 1.049, 0.93, 2.102, 0.109, 3) if y > 1]
for room, (side, bay, lo, hi, L) in rooms.items():
    model.node(room)
    transform = Matrix(((0, 0, side, side * 1.58), (0, 1, 0, 0), (-side, 0, 0, bay), (0, 0, 0, 1)))
    shell()
    if room == "head":
        washroom()
    else:
        pilot = room == "cabin_kamal"
        bunk()
        locker()
        desk()
counts = model.finish()
print("TRIANGLES", sum(counts.values()), counts, flush=True)
if sum(counts.values()) > 30000:
    raise ValueError("Crew deck supplement exceeds the triangle limit")

for name, m in model.mats.items():
    tree = m.node_tree
    bs = next(x for x in tree.nodes if x.type == "BSDF_PRINCIPLED")
    links = tree.links
    color = bs.inputs["Base Color"]
    if name.startswith("lamp"):
        bs.inputs["Emission Color"].default_value = color.default_value
        if name == "lampLocker":
            # Frosted plastic with light supplied from behind the screens.
            # Keep the diffuser emission independent of the room reflections.
            tex = tree.nodes.new("ShaderNodeTexImage")
            tex.image = bpy.data.images.load(os.path.join(HERE, "crewrooms-" + name + ".jpg"))
            links.new(tex.outputs[0], bs.inputs["Emission Color"])
            color.default_value = (0.052, 0.069, 0.072, 1)
            bs.inputs["Specular IOR Level"].default_value = 0.05
        bs.inputs["Emission Strength"].default_value = {
            "lampLocker": 0.99,
            "lampLens": 1.24,
            "lampCyan": 1.81,
            "lampDeck": 2.54,
        }.get(name, 1.11)
    if name == "screen_map":
        tex = tree.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(os.path.join(HERE, "crewrooms-display.jpg"))
        links.new(tex.outputs[0], bs.inputs["Emission Color"])
        bs.inputs["Emission Strength"].default_value = 1.14
        color.default_value = (0.002, 0.008, 0.012, 1)
    elif "_map" in name:
        tile_name = name.split("_")[0]
        for kind in ("color", "normal"):
            tex = tree.nodes.new("ShaderNodeTexImage")
            tex.image = bpy.data.images.load(
                os.path.join(HERE, "crewrooms-" + tile_name + "-" + kind + ".jpg"), check_existing=True
            )
            if kind == "normal":
                tex.image.colorspace_settings.name = "Non-Color"
                normal = tree.nodes.new("ShaderNodeNormalMap")
                links.new(tex.outputs[0], normal.inputs["Color"])
                links.new(normal.outputs[0], bs.inputs["Normal"])
            else:
                links.new(tex.outputs[0], color)


def write_room():
    """Preserve independent linear paint factors alongside shared texture images."""
    import json
    import struct
    from pathlib import Path

    # A texture link hides the default socket colour from Blender's exporter.
    # Set the factors on the packed document without touching its binary streams.
    path = Path(OUT)
    model.write(OUT)
    doc, binary = kit.pack.opened(OUT)
    for material in doc["materials"]:
        name = material["name"]
        if not name.startswith(("lamp", "screen")):
            pbr = material["pbrMetallicRoughness"]
            pbr["baseColorFactor"] = [*linear("#" + paints[name]), 1]
    header = json.dumps(doc, separators=(",", ":")).encode()
    header += b" " * (-len(header) % 4)
    temp = path.with_suffix(".glb.packing")
    with temp.open("wb") as output:
        output.write(struct.pack("<4sII", b"glTF", 2, 28 + len(header) + len(binary)))
        output.write(struct.pack("<I4s", len(header), b"JSON"))
        output.write(header)
        output.write(struct.pack("<I4s", len(binary), b"BIN\0"))
        output.write(binary)
    os.replace(temp, path)


# kit lays out one metre per UV. Scale only the smaller tiles.
for obj in model.made.values():
    uv = obj.data.uv_layers.active.data
    for p in obj.data.polygons:
        m = obj.data.materials[p.material_index].name
        if m in ("lampLocker", "screen_map"):
            sign = rooms[obj.name][0]
            for k in p.loop_indices:
                outboard, _, y = obj.data.vertices[obj.data.loops[k].vertex_index].co
                z = sign * outboard - 1.58
                if m == "screen_map":
                    uv[k].uv = (-(z - 0.904) / 0.842 + 0.5, ((y - 1.46) / 0.512 + 0.5 + (sign < 0)) / 2)
                else:
                    uv[k].uv = (
                        (z - 0.79 - math.copysign(0.31, z - 0.79)) / 0.477 + 0.5,
                        (y - 1.366) / 0.536 + 0.5,
                    )
        if m in ("plate_map",) or m.startswith("cloth_map"):
            for k in p.loop_indices:
                uv[k].uv *= 3.125
    obj.data.update()
if not ARGS or "export" in ARGS:
    write_room()


def preview():
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.eevee.taa_render_samples = 16 if "export" in ARGS else 3
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x = 1200
    scene.render.resolution_y = 800
    scene.render.resolution_percentage = 100
    scene.world = bpy.data.worlds.new("slate")
    if not scene.world.node_tree:
        scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.004, 0.009, 0.016, 1)
    for name, m in model.mats.items():
        tree = m.node_tree
        bs = next(x for x in tree.nodes if x.type == "BSDF_PRINCIPLED")
        col = bs.inputs["Base Color"]
        if not name.startswith(("lamp", "screen")):
            shade = tree.nodes.new("ShaderNodeVertexColor")
            shade.layer_name = "shade"
            mix = tree.nodes.new("ShaderNodeMixRGB")
            mix.blend_type = "MULTIPLY"
            mix.inputs[0].default_value = 1
            mix.inputs[1].default_value = col.default_value
            if col.links:
                paint = tree.nodes.new("ShaderNodeMixRGB")
                paint.blend_type = "MULTIPLY"
                paint.inputs[0].default_value = 1
                paint.inputs[2].default_value = col.default_value
                tree.links.new(col.links[0].from_socket, paint.inputs[1])
                tree.links.new(paint.outputs[0], mix.inputs[1])
            tree.links.new(shade.outputs[0], mix.inputs[2])
            tree.links.new(mix.outputs[0], col)

    def spill(p, power, size=0.3, col=(0.18, 0.61, 1), target=None):
        l = bpy.data.lights.new("spill", "AREA" if target else "POINT")
        l.energy = power
        # Broad sources approximate bounced light. Reserve the shadow atlas for direct fittings.
        l.use_shadow = size < 0.85 and power > 1.1
        l.color = col
        if target:
            l.size = size
        else:
            l.shadow_soft_size = size
        ob = bpy.data.objects.new("spill", l)
        scene.collection.objects.link(ob)
        ob.location = B(p)

        if target:
            ob.rotation_euler = (B(target) - B(p)).to_track_quat("-Z", "Y").to_euler()

    cam = bpy.data.objects.new("eye", bpy.data.cameras.new("eye"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.data.clip_start = 0.024
    for key, (s, t, a, b, length) in rooms.items():
        for name, obj in model.made.items():
            obj.hide_render = name != key
        for ob in list(scene.objects):
            if ob.type == "LIGHT":
                bpy.data.objects.remove(ob, do_unlink=True)

        def B(p, s=s, t=t):
            x, y, z = p
            return Vector((s * (1.58 + z), s * x - t, y))

        mid = (a + b) * 0.5
        spill((mid, 2.205, length * 0.5), 25, 0.77, (0.61, 0.83, 1), (mid, 0.1, length * 0.5))
        spill((0, 1.99, 0.23), 6, 0.51, (0.27, 0.58, 1), (0, 0.85, 1.4))
        spill((mid, 1.28, length * 0.52), 13, 1, (0.42, 0.66, 0.84))
        views = {
            "in": ((0, 1.6, 0.009), (mid, 1.18, length - 0.45), 13),
            "back": ((mid, 1.6, length - 0.147), (0, 1.13, 0), 15),
        }
        if key == "head":
            spill((0, 2.081, 1.53), 10, 0.45, (0.38, 0.84, 1), (0, 0.43, 1.65))
            views["in"] = ((0, 1.6, 0.009), (0, 1.21, 1.55), 13)
            views.update(
                basin=((0.373, 1.6, 0.905), (-0.66, 0.997, 0.595), 21),
                vac=((-0.257, 1.6, 0.891), (0.551, 0.61, 0.597), 20),
                shower=((0, 1.6, 0.681), (0, 1.354, 1.93), 15),
            )
        else:
            spill((b - 0.551, 1.39, 0.78), 8, 0.48, (1, 0.88, 0.76), (a, 1, 0.84))
            spill((mid, 1.90, 2.42), 9, 0.54, (0.44, 0.78, 1), (mid, 0.63, 1.995))
            spill((a + 0.135, 1.85, 0.894), 3, 0.48, (0.28, 0.76, 1), (a + 0.38, 0.67, 0.894))
            views.update(
                bunk=((mid - 0.353, 1.6, 0.597), (mid, 0.955, 2.23), 18),
                locker=((a + 0.63, 1.6, 1.566), (b - 0.36, 1.222, 0.792), 18),
                desk=((b - 0.69, 1.6, 1.34), (a + 0.2, 1.195, 0.868), 18),
            )
        for view, (eye, look, lens) in views.items():
            if ARGS and "views" not in ARGS and key + "-" + view not in ARGS:
                continue
            cam.location = B(eye)
            cam.rotation_euler = (B(look) - B(eye)).to_track_quat("-Z", "Y").to_euler()
            cam.data.lens = lens
            scene.render.filepath = os.path.join(SCRATCH, key + "-" + view + ".png")
            bpy.ops.render.render(write_still=True)


if not ARGS or "views" in ARGS or any("-" in a for a in ARGS):
    preview()
