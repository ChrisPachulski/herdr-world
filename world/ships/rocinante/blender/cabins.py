"""Crew deck, S3E04 frames 42, 40 and 41. Blender background, factory startup.
No arguments builds the packed room and metric tiles. After -- pass a round number
to render all three cameras, 'maps' to regenerate relief, 'export' to pack too.
Layout x increases to screen right in 42. Mirror once on insertion for three.js +Z forward.
Geometry helpers and the painted relief are shared conventions with the ops deck.
"""

import sys, os, math
import bmesh, bpy
import numpy as np
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "../../..", "droids"))
sys.dont_write_bytecode = True
import kit

OUT = os.path.abspath(os.path.join(HERE, "..", "cabins.glb"))
SCRATCH = os.path.abspath(os.path.join(HERE, "../../../../../renders/cabins"))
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
        if abs(depth - bevel - foot) < 1e-6:
            if s > 0:
                bridge(bm, low, top)
            else:
                bridge(bm, top, low)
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


def bx(x0: float, x1: float, y0: float, y1: float, z0: float, z1: float, bevel: float = 0.0) -> bmesh.types.BMesh:
    """A box between two corners."""
    return kit.box(x1 - x0, y1 - y0, z1 - z0, at=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), bevel=bevel)


def pad(x0: float, x1: float, y0: float, y1: float, z0: float, z1: float) -> bmesh.types.BMesh:
    """A block standing on something: a box without its back (z0)."""
    bm = bx(x0, x1, y0, y1, z0, z1)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -0.5], context="FACES")
    return bm


def rod(r: float, h: float, at: tuple, axis: str, segments: int) -> bmesh.types.BMesh:
    """Turned pins, through rails and hex hardware with only exposed caps."""
    bm = kit.lathe([(r, -h / 2), (r, h / 2)], segments)
    # Both ends of a Y member are inside a socket. The seat hinge has a
    # single exposed end, on the outer side after the quarter turn.
    if axis != "y":
        sign = 1 if axis == "z" or at[0] < 0 else -1
        cap = [v for v in bm.verts if abs(v.co.y - sign * h / 2) < 0.00001]
        bm.faces.new(cap if sign > 0 else cap[::-1])
        bm.normal_update()
    if axis != "y":
        kit.turn(bm, "z" if axis == "x" else "x", 90)
    return kit.move(bm, *at)


def webbing(points, half_width, thickness):
    """A folded rectangular ribbon with a broad woven face in local XY."""
    bm = bmesh.new()
    previous = None
    for j, p in enumerate(points):
        delta = Vector(points[min(j+1, len(points)-1)]) - Vector(points[max(j-1, 0)])
        side = Vector((-delta.y, delta.x, 0)).normalized()
        row = [bm.verts.new(Vector(p) + side * (s * half_width) + Vector((0, 0, z)))
               for s, z in ((1, thickness), (-1, thickness), (-1, -thickness), (1, -thickness))]
        if previous:
            bridge(bm, previous, row)
        else:
            bm.faces.new(row[::-1])
        previous = row
    bm.faces.new(row)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return bm


def pipe(points: list, r: float, segments: int = 24, bend: float = 0.0) -> bmesh.types.BMesh:
    """A round tube through points, its corners rounded to bend."""
    pts = [Vector(p) for p in points]
    path = [pts[0]]
    for a, b, c in zip(pts, pts[1:], pts[2:]):
        if bend <= 0:
            path.append(b)
            continue
        q, s = b + (a - b).normalized() * bend, b + (c - b).normalized() * bend
        path += [(1 - t) ** 2 * q + 2 * t * (1 - t) * b + t * t * s for t in (0, 0.5, 1)]
    return kit.tube(path + [pts[-1]], r, segments, 1)


def swept(path: list, z0: float, z1: float, off: float, proud: float, close_ends=False) -> bmesh.types.BMesh:
    """A flat band along z from z0 to z1 round an open (x, y) path, standing proud of it to its left, its front edges chamfered."""
    pts = [Vector(p) for p in path]
    ways = [(b - a).normalized() for a, b in zip(pts, pts[1:])]
    c = min(0.012, proud * 0.4, (z1 - z0) * 0.3)
    profile = [
        (z0, off),
        (z0, off + proud - c),
        (z0 + c, off + proud),
        (z1 - c, off + proud),
        (z1, off + proud - c),
        (z1, off),
    ]
    bm = bmesh.new()
    rows = []
    for i, p in enumerate(pts):
        e, f = ways[max(0, i - 1)], ways[min(i, len(ways) - 1)]
        n, m = Vector((-e.y, e.x)), Vector((-f.y, f.x))
        o = (n + m) / max(0.4, 1 + n.dot(m))
        rows.append([bm.verts.new((p.x + o.x * d, p.y + o.y * d, z)) for z, d in profile])
    for a, b in zip(rows, rows[1:]):
        for i in range(len(profile) - 1):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    if close_ends:
        bm.faces.new(tuple(reversed(rows[0])))
        bm.faces.new(rows[-1])
    bm.normal_update()
    return bm


STROKES = {  # stencil letters as lines on a 2 by 4 grid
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


STROKES["/"] = [(0, 0, 2, 4)]
STROKES["B"] = [(0, 0, 0, 4), (0, 4, 1.7, 4), (1.7, 4, 1.7, 2),
                (0, 2, 2, 2), (2, 2, 2, 0), (2, 0, 0, 0)]
STROKES["M"] = [(0, 0, 0, 4), (0, 4, 1, 2), (1, 2, 2, 4), (2, 4, 2, 0)]
IDS = ("LIFT", "C1", "C2 KAMAL", "C3 HOLDEN / NAGATA", "C4", "C5",
       "C6 BURTON", "C7", "HEAD", "KEEL ACCESS - SEALED")
LOCKED = {1, 4, 5, 7, 9}


def badges():
    """Ten 512 x 192 fields. The top is enamel, the lower left is seal tape."""
    y, x = np.mgrid[:1024, :1024].astype(np.float32)
    u, v = x % 512, y % 192
    grain = np.random.default_rng(35).normal(0, 0.02, x.shape).astype(np.float32)
    h = grain * 0.0005
    rgb = np.zeros((*x.shape, 3), np.float32)
    rgb[:] = (0.17, 0.206, 0.24)
    double = (x >= 512) & (y >= 192) & (y < 384)
    rgb[(v < 69) & (u < 200) & ~double] = (0.67, 0.108, 0.095)

    def paint(mask, colour, relief=0.00012):
        rgb[mask] = colour
        h[mask] += relief

    def letters(label, cx, cy, size):
        for j, letter in enumerate(label):
            for x0, y0, x1, y1 in STROKES[letter]:
                ax = cx + (j * 3 - (3 * len(label) - 1) / 2 + x0) * size
                ay = cy + (y0 - 2) * size
                dx, dy = (x1 - x0) * size, (y1 - y0) * size
                r = int(size * 0.36)
                yy, xx = np.mgrid[int(min(ay, ay+dy))-r:int(max(ay, ay+dy))+r+1,
                                  int(min(ax, ax+dx))-r:int(max(ax, ax+dx))+r+1]
                t = ((xx-ax)*dx + (yy-ay)*dy) / (dx*dx + dy*dy)
                d = np.hypot(xx-ax-dx*t, yy-ay-dy*t)
                ok = (t >= -0.05) & (t <= 1.05) & (d <= size * 0.274)
                paint((yy[ok], xx[ok]), (0.94, 0.92, 0.83))

    for i, label in enumerate(IDS):
        cx, cy = 256 + i % 2 * 512, 192 * (i // 2)
        if i == 3:
            # Both names at C6's pitch, clear of the plate's edges. This leaf has no seal tape.
            letters(label.split(" / ")[0], cx, cy + 138, 142 / 9)
            letters("/ " + label.split(" / ")[1], cx, cy + 54, 142 / 9)
        else:
            letters(label, cx, cy + 125, min(18, 142 / len(label)))
        if i != 3:
            letters("SEALED", cx - 160, cy + 34, 7)
    for px in (35, 477):
        for py in (89, 161):
            d = np.hypot(u - px, v - py)
            paint(d < 7, (0.06, 0.08, 0.12), -0.0003)
            paint(d < 5, (0.58, 0.65, 0.69))
            paint((d < 4) & (abs(u - px + v - py) < 1.3), (0.08, 0.10, 0.13))
    margin = abs(v - np.where(double, 96, 125)) - np.where(double, 83, 49)
    paint((margin > 0) & (margin < 3) & (abs(u-256) < 234),
          (0.47, 0.55, 0.58))
    # The spare 64 texel strip above the ten labels holds a countersunk
    # fastener at four texels/mm. Relief gives the hex rim and slotted drive.
    a, b = abs(x - 128), abs(y - 992)
    r = np.maximum(a, 0.5*a + 0.866*b)
    field = (a <= 31) & (b <= 30)
    paint(field, (0.43, 0.53, 0.59), 0)
    paint(r < 25, (0.09, 0.13, 0.18), -0.00045)
    paint(r < 21, (0.88, 0.93, 0.96), 0.00074)
    paint(r < 18, (0.65, 0.75, 0.81), 0.0001)
    paint((r < 14) & (abs(x + y - 1120) < 4), (0.08, 0.11, 0.15), -0.00064)
    # Use the rest of the stamp strip sideways for a brushed metal
    # keypad. The lens and its guard occupy the top row above the keys.
    dx, dy = (y - 992) * 2, 392 - x
    area = (abs(dx) < 61) & (abs(dy) < 107)
    paint(area, (0.48, 0.56, 0.62), 0)
    paint(area & ((abs(dx) >= 54) | (abs(dy) >= 96)), (0.80, 0.86, 0.87))
    paint(area & (abs(dy - 62) <= 18) & (abs(dx) < 41), (0.042, 0.071, 0.088), -0.0006)
    paint(area & (abs(dy + 30) < 52) & (abs(dx) < 53), (0.09, 0.13, 0.16))
    for k, key in enumerate("123456789C0/"):
        cx, cy = 992 + (k % 3 - 1) * 17, 392 - (8 - k // 3 * 25)
        button = (abs(y - cx) < 8) & (abs(x - cy) < 11)
        paint(button, (0.42, 0.53, 0.6) if k != 11 else (0.13, 0.55, 0.48), 0.0014)
        for x0, y0, x1, y1 in STROKES[key]:
            ax, ay = cx + 3 * (x0 - 1), cy - 3 * (y0 - 2)
            vx, vy = 3 * (x1-x0), -3 * (y1-y0)
            t = np.clip(((y-ax)*vx+(x-ay)*vy)/(vx*vx+vy*vy), 0, 1)
            paint(np.hypot(y-ax-t*vx, x-ay-t*vy) <= 1.2, (1, 1, 0.94))
    for sx in (-1, 1):
        for sy in (-1, 1):
            radius = np.hypot(dx - sx*48, dy - sy*88)
            paint(radius < 3, (0.10, 0.13, 0.15), -0.0003)
            paint(radius < 2, (0.93, 0.95, 0.96))
    # Flat arch lettering and four ports use a single UV field per plate.
    for px, mark in ((625, "DL-880"), (856, "CT-706")):
        dx, dy = (y-992)*3, px-x
        region = (abs(dx) < 87) & (abs(dy) < 93)
        paint(region, (0.09,0.15,0.19), 0)
        paint((abs(dx)<46)&(abs(dy-11)<46), (0.60,0.72,0.76))
        paint((abs(abs(dx)-27)<12)&(abs(abs(dy-22)-27)<12), (0.11,0.15,0.18), -0.0008)
        for j, ch in enumerate(mark):
            for x0,y0,x1,y1 in STROKES[ch]:
                ax,ay = (j*3-8.5+x0)*6, y0*6-66
                vx,vy = (x1-x0)*6, (y1-y0)*6
                t = np.clip(((dx-ax)*vx+(dy-ay)*vy)/(vx*vx+vy*vy), 0, 1)
                paint(np.hypot(dx-ax-vx*t,dy-ay-vy*t)<1.9, (0.88,0.94,0.97))
    tile("sign", h, 1, rgb + grain[..., None])


def stencil(text: str, x: float, y: float, high: float, z: float = 0.001, heavy: float = 0.16) -> bmesh.types.BMesh:
    """Letters as flat strokes, from (x, y), high tall."""
    bm = bmesh.new()
    k = high / 4
    for i, letter in enumerate(text):
        for x0, y0, x1, y1 in STROKES[letter]:
            a, b = Vector((x + (i * 3 + x0) * k, y + y0 * k)), Vector((x + (i * 3 + x1) * k, y + y1 * k))
            f = (b - a).normalized() * high * heavy / 2
            s = Vector((-f.y, f.x))
            bm.faces.new(
                [
                    bm.verts.new((2 * x + (3 * len(text) - 1) * k - p.x, p.y, z))
                    for p in (a - f + s, b + f + s, b + f - s, a - f - s)
                ]
            )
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
    save(f"cabins-{name}-color", colour, 93)
    save(f"cabins-{name}-normal", n / np.linalg.norm(n, axis=-1, keepdims=True) * 0.5 + 0.5, 84)


PANEL_TILE, PLATE_TILE = 1.0, 0.32


def diffuser():
    """Light transmitted by the staggered hex grid under a frosted cover."""
    v, u = np.mgrid[0:512, 0:512] / 512
    x, y = (u - 0.5) * 0.493, (v - 0.5) * 0.536
    distance = np.ones_like(u)
    for parity in (0, 1):
        dx = abs((x + parity * 0.039 + 0.039) % 0.078 - 0.039)
        dy = abs((y + parity * 0.065 + 0.065) % 0.13 - 0.065)
        # Round the junctions and scatter light across the perimeter.
        radius = 0.46 * np.maximum(dx, 0.5 * dx + 0.866 * dy) + 0.54 * np.hypot(dx, dy)
        distance = np.minimum(distance, abs(radius - 0.036))
    web = np.exp(-0.5 * (distance / 0.0083)**2)
    warm = np.array([1.0, 0.91, 0.84])
    cold = np.array([0.53, 0.84, 0.90])
    for name, fade, gain in [('lampLocker', 0.65, 0.451), ('lampSatin', 0.47, 0.314)]:
        field = np.clip((v - 0.45) * 1.74 + 0.17 * np.cos(u * 6), 0, 1)
        tint = warm + (cold - warm) * (field * fade)[..., None]
        strength = 1 - web * (gain + 0.045 * v) + 0.032 * np.cos(y * 97)
        save("cabins-" + name, np.sqrt(tint * strength[..., None]), 96)


def linings():
    """Horizontal wall cassette at left, narrow arch-foot wear insert at right."""
    y, x = np.mgrid[:1024, :1024].astype(np.float32)
    draw = noise(1024, 1, 0.0016, 0.009, 76)
    draw = sum(np.roll(draw, i, 1) for i in range(13)) / 3.64
    h = draw * 0.000008
    rgb = np.empty((*x.shape, 3), np.float32)
    rgb[:] = (0.75, 0.79, 0.82)

    def mark(field, color, depth):
        rgb[field] = color
        h[field] += depth

    def press(cx, width, height, r):
        ax = abs(x-cx) - width/2 + r
        ay = abs(y-512) - height/2 + r
        return np.hypot(np.maximum(ax, 0), np.maximum(ay, 0)) + np.minimum(np.maximum(ax,ay), 0) - r

    slate = (0.15, 0.19, 0.23)
    silver = (1.02, 1.06, 1.08)
    for cx, width, height in ((356, 678, 900), (858, 169, 930)):
        d = press(cx, width, height, 17)
        mark(abs(d+9) < 3, slate, -0.001)
        mark(abs(d+14) < 2, silver, 0.00033)
        mark(abs(d+22) < 2, (0.76,0.16,0.14), -0.00025)
        for sx in (-1,1):
            for sy in (-1,1):
                dx = x-cx-sx*(width/2-37)
                dy = y-512-sy*(height/2-38)
                r = np.hypot(dx,dy)
                mark(r < 9, slate, -0.0007)
                mark(r < 6.5, silver, 0.001)
                mark((r < 5) & (abs(dx+dy) < 1.6), slate, -0.0007)
    # Heel cover with recessed traction strips and a small warning flash.
    mark(press(858, 96, 590, 8) < 0, slate, -0.001)
    for cy in range(244,800,46):
        bar = (abs(x-858) < 41) & (abs(y-cy) < 12)
        mark(bar, (0.47,0.54,0.59), 0.0016)
        mark(bar & (y-cy > 8), silver, 0.0002)
    mark((abs(x-858) < 45) & (abs(y-868) < 26) & ((x-y*0.46)%34<14), (1.34,0.95,0.25), 0.0001)
    # Stamped pull tab over two thin tracks, with an alignment stripe.
    d = press(356, 188, 66, 12)
    mark(d < 0, slate, -0.0008)
    mark(d < -7, (0.39,0.49,0.55), 0.0014)
    for cy in (500,512,524):
        mark((abs(x-356)<67)&(abs(y-cy)<2), silver, 0.0002)
    for side in (-1,1):
        mark((abs(x-356-side*198)<92)&(abs(y-512)<2), slate, -0.00065)
    tile("liner", h, 1, rgb + draw[...,None]*0.008)


def kick_tile():
    # One replaceable tread per face. Paired wire-drawn margins flank the
    # traction ribs. Slots, screw seats and shallow grooves share the relief.
    n = 1024
    v, u = np.mgrid[:n, :n].astype(np.float32) / n
    edge = np.minimum(abs(u - 0.5) * -1 + 0.5, 0.65 * (0.5 - abs(v - 0.5)))
    brush = noise(n, 0.648, 0.0015, 0.014, 45)
    brush = sum(np.roll(brush, i, 1) for i in range(13)) / 3.7
    height = 0.000025 * brush
    tone = 0.61 + 0.037 * brush
    def stamp(field, depth, value):
        height[field] += depth
        tone[field] = value + brush[field] * 0.025

    stamp(edge < 0.017, -0.0006, 0.21)
    stamp(abs(edge - 0.021) < 0.002, 0.0003, 1.0)
    stamp(abs(edge - 0.034) < 0.003, -0.0005, 0.32)
    # Five individually edged vents with dipped ends and a rolled bright lip.
    for i in range(5):
        dy = v - (0.32 + i * 0.09)
        dx = np.maximum(abs(u - 0.5) - 0.292, 0)
        r = np.hypot(dx, dy * 0.65)
        stamp(r < 0.019, -0.0007, 0.29)
        stamp(r < 0.014, 0.0014, 0.73)
        stamp((r < 0.013) & (dy > 0.011), 0.0004, 1.03)
        stamp((r < 0.012) & (dy < -0.004), -0.0016, 0.11)
    a, b = abs(u - 0.5) - 0.419, (abs(v - 0.5) - 0.374) * 0.65
    r = np.hypot(a, b)
    stamp(r < 0.024, -0.0007, 0.15)
    stamp(r < 0.018, 0.0011, 1.22)
    stamp((r < 0.012) & (abs(a+b) < 0.003), -0.0008, 0.09)
    color = tone[..., None] * np.array([0.92, 0.99, 1.0], np.float32)
    for i in range(3):
        mark = (abs(u - 0.47 - i * 0.034 - (v - 0.15) * 0.37) < 0.009) & (abs(v - 0.15) < 0.041)
        color[mark] = (1.69, 0.48, 0.34)
    tile("kick", height, 0.648, color)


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
    h = 0.000031 * draw + 0.00004 * fine + 0.00013 * broad - 0.00012 * scratch
    tone = (
        0.80
        + 0.041 * draw + 0.018 * broad
        + 0.024 * fine
        + 0.018 * np.clip(rub - 0.8, 0, 2)
        + 0.085 * scratch
        - 0.018 * np.clip(-rub - 1.0, 0, 2)
    )
    # Fine scribed witness marks at the folded seams. Two intermittent
    # burnished edges interrupt the oxide in the bottom of the press line.
    lip = np.minimum(abs(x - 0.5), abs(up - 0.5))
    score = np.exp(-(lip / 0.0015)**2)
    burnish = np.exp(-((lip - 0.0035) / 0.0013)**2) * np.clip(rub + 0.42, 0, 1)
    h += 0.00006 * burnish - 0.00022 * score
    tone += 0.105 * burnish - 0.112 * score
    # Satin rubbed fastener tracks on the drawn panel seams.
    pilot = np.minimum(abs(x - 0.484), abs(up - 0.484))
    station = np.maximum(abs(x - 0.5), abs(up - 0.5))
    heads = np.hypot(pilot, abs(station - 0.348))
    h += 0.00015 * (heads < 0.005) - 0.00018 * (heads < 0.007)
    tone[heads < 0.007] *= 0.48
    tone[heads < 0.005] += 0.58
    tone[(heads < 0.004) & (pilot < 0.001)] *= 0.35
    tile("panel", h, PANEL_TILE, tone[..., None] * np.array([0.98, 1.0, 1.01], np.float32))
    # Alternating warp and weft with a fine paired stitch at the binding.
    row = np.arange(n, dtype=np.float32)[:, None] / n
    warp = np.cos(2 * np.pi * x * 120)
    weft = np.cos(2 * np.pi * row * 116)
    twill = np.sin(2 * np.pi * (x * 60 + row * 58))
    weave = warp + weft + twill * 0.66
    stitch = (np.abs(row * 4 % 1 - 0.5) > 0.477) * (x * 40 % 1 > 0.24)
    nap = noise(n, PLATE_TILE, 0.002, 0.055, 28)
    relief = 0.000024 * weave + 0.00009 * stitch + 0.000041 * nap
    tint = 0.91 + 0.028 * weave + 0.054 * nap + 0.074 * stitch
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

    # The runner is textured. The two light wells have open metal grilles.
    # A 20 x 40 mm cell. Blend through a 2 mm rolled shoulder and
    # keep 6 mm of flat crest on both axes for the distant mip levels.
    a = abs(x * 16 % 1 - 0.5) * 0.020
    b = abs(up * 8 % 1 - 0.5) * 0.040
    raised = np.clip((0.005 - np.minimum(a, b)) / 0.002, 0, 1)
    h = raised * 0.00074 + fine * 0.000014
    tile("deck", h, 0.32, (0.315 + 0.305 * raised + 0.02 * fine)[..., None] * np.array([0.97, 1, 1]))


kit.reset()
diffuser()
required_maps = ("cloth-color", "deck-color", "kick-color", "sign-color", "liner-normal")
if "maps" in ARGS or not ARGS or any(
    not os.path.exists(os.path.join(HERE, f"cabins-{kind}.jpg")) for kind in required_maps
):
    maps()
    badges()
    kick_tile()
    linings()
    kit.reset()
paints = dict(
    kick_map="9CABBC",
    sign_map="FFFFFF",
    liner_map="9FAFB5",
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
    deck_map="586B76",
    plate_map="45515C",
    cloth_map_fabric="3A4750",
    cloth_map_fold="1B232F",
    cloth_map_pad="778B89",
    cloth_map_cushion="869499",
    cloth_map_tape="292E33",
    lampLocked="FF3726",
    lampReady="4EFF98",
    lampCyan="56F4FF",
    lampWhite="D7F2FF",
    lampDiffuser="ACD2DE",
    lampDeck="6C929F",
    lampLocker="FFFFFF",
    lampSatin="FFFFFF",
    lampLens="577F87",
    lampEdge="ECFCFF",
)
model = kit.Model(
    "cabins",
    {
        k: (
            linear("#" + v),
            0.98 if k in ("lampLocker", "lampSatin") else 0.37 if k in ("steel", "pipe", "deck_map") else 0.57,
            0.48 if k in ("steel", "pipe", "edge") else 0.08,
        )
        for k, v in paints.items()
    },
    {"rays": 20 if not ARGS or "export" in ARGS else 5, "reach": 0.54, "floor": 0},
)
model.node("cabins")
model.node("ladder")
for i in range(1, 9):
    model.node("door_cabin_" + str(i))
model.node("door_end")
model.node("door_entry")
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
NX, NY, NZ = (-1, 0, 0), (0, -1, 0), (0, 0, -1)
origin = (0, 0, 0)

fixtures = []


def add(m, b, node="cabins", smooth=32):
    kit.move(b, *origin)
    kit.mirror(b, "x")
    if m.startswith("lamp"):
        xyz = np.array([tuple(p.co) for p in b.verts])
        lo, hi = xyz.min(axis=0), xyz.max(axis=0)
        fixtures.append((m, node, (lo + hi) * 0.5, hi - lo))
    model.add(node, m, b, smooth)


def box(m, p, d, b=0, node="cabins"):
    add(m, kit.box(*d, at=p, bevel=b), node)


def binding(m, path, width, node="cabins", normal=Y):
    """Flat bias tape. Follow the actual hem without tiny faceted rope."""
    bm = bmesh.new()
    last = None
    for i, p in enumerate(path):
        delta = Vector(path[min(i + 1, len(path) - 1)]) - Vector(path[max(i - 1, 0)])
        side = delta.cross(Vector(normal)).normalized() * width
        row = [bm.verts.new(Vector(p) + side * j) for j in (-1, 1)]
        if last:
            bm.faces.new((last[0], last[1], row[1], row[0]))
        last = row
    bm.normal_update()
    add(m, bm, node)



def face(at, u, v=Y, node="cabins"):
    def place(m, b, leaf=node):
        add(m, stood(b, at, u, v), leaf)

    return place


def shape(x, y, w, h, r=0, n=1):
    loop = rect(x - w / 2, y - h / 2, x + w / 2, y + h / 2)
    return eased(loop, r, n) if r else loop


def panel(f, m, x, y, w, h, top=0.02, r=0.025, base=0, b=0.004, n=1):
    f(m, framed(shape(x, y, w, h, r, n), [], top, b, base))


def lamp(f, m, x, y, w, h, d, r):
    # A pressed housing runs from the wall to the lens seat in one rake.
    # Retain the original seat outline and full height of every diffuser.
    seat = framed(shape(x, y, w + 0.026, h + 0.026, r + 0.01), [], d - 0.003, 0.004, d - 0.007)
    for vertex in seat.verts:
        if abs(vertex.co.z - (d - 0.007)) < 1e-6:
            vertex.co.z = 0
    seat.normal_update()
    f("seal", seat)
    # Embed the opal body into the backing and keep its optical surface well
    # clear of the metal after quantisation over the 12.7 m room.
    # Six chords per quadrant on cyan tubes. The other lenses use clipped corners.
    corners = 6 if m == "lampCyan" and w > 0.03 else 2
    f(m, framed(shape(x, y, w, h, r, corners), [], d, 0, d - 0.004))


FRONT_PAD, REAR_PAD = -0.125, -0.153


def door(at, u, i, reverse=False):
    """The passage is cut through both linings. Only the leaf and its applied trim move."""
    f = face(at, u)
    centre = Vector(at) + Vector(u).cross(Vector(Y)) * (0.017 if reverse else 0)
    name = {None: "door_entry", 0: "door_end"}.get(i, f"door_cabin_{i}")
    leaf = face(centre, u, Y, name)
    hole = shape(0, 1.049, 0.93, 2.102, 0.109, 3)
    # Keep the upper radius and run the vertical sides straight down to the deck.
    hole = [(-0.465, -0.12), (0.465, -0.12)] + [(x, y) for x, y in hole if y > 1]
    # Use one continuous reveal from the shoulder to the back lip. No
    # coincident gasket and casing walls, even with the moving slab hidden.
    def reveal(m, path):
        # Walk the profile from the back of the casing over the head and down
        # the bore. Skip the horizontal threshold shared with the deck.
        bm = bmesh.new()
        last = None
        for offset, depth in path:
            outline = inset(hole, offset)
            row = [bm.verts.new((x, max(y, 0), depth)) for x, y in outline]
            if last:
                for j in range(1, len(row)):
                    k = (j + 1) % len(row)
                    bm.faces.new((last[j], last[k], row[k], row[j]))
            last = row
        bm.normal_update()
        f(m, bm)

    reveal("panel_map_light", [(-0.081, -0.057), (-0.081, 0.047), (-0.067, 0.061),
                               (-0.014, 0.061), (0, 0.047)])
    reveal("seal", [(0, 0.047), (0, 0.018), (0.031, 0.018), (0.035, 0.014),
                    (0.035, -0.057)])
    if not reverse:
        # The lower sweep travels on the slab, over the newly flat threshold.
        panel(leaf, "seal", 0, 0.045, 0.91, 0.086, -0.028, 0, -0.062, b=0)
        panel(leaf, "panel_map_dark", 0, 1.05, 0.91, 2.096, -0.037, 0.077, -0.062, 0.006)
        if i != THROUGH:
            leaf("panel_map_dark", sheet(shape(0, 1.05, 0.91, 2.096, 0.077), -0.063))
    a = shape(0, 1.049, 0.67 if reverse else 0.654, 1.742 if reverse else 1.744, 0.044, 2)
    if reverse:
        # Keep the kicked lower return inside the 910 mm slab as it slides.
        a = [
            (x * 0.847 - 0.108 + 0.012 * (y - 0.4) + (0.007 if x < 0 and y < 1 else 0),
             y + 0.062 + (0.05 + 0.015 * x if y < 1 else 0))
            for x, y in a
        ]
    # One pitched extrusion instead of a second vertical skirt below the bevel.
    bead = framed(a, [inset(a, 0.032)], 0.002, 0.008, -0.006)
    for vertex in bead.verts:
        if vertex.co.z < 0:
            vertex.co.z = -0.038
    bead.normal_update()
    leaf("edge", bead)
    leaf("panel_map", sheet(inset(a, 0.03), -0.034))
    leaf("red", ring(inset(a, 0.044), 0.012, -0.033))
    leaf("edge", ring(inset(a, 0.034), 0.009, -0.033))
    for s in [-1, 1]:
        leaf(
            "red",
            sheet(
                [(x, 1.119 + (y - 0.042) * s if reverse else 1.055 + y * s) for x, y in [(-0.075, 0.81), (-0.035, 0.787), (0.035, 0.787), (0.075, 0.81)]],
                -0.029,
            ),
        )
    # Access pad on the moving side of the reveal. On inward
    # faces the status glass must also stay inside the slab travel envelope.
    slot = 9 if i is None else i
    reader = REAR_PAD if reverse else FRONT_PAD
    # Taper the casting back into the leaf. The enamel is the cap
    # of the casting, with the glass foot sitting directly on that cap.
    top = shape(reader, 1.003, 0.114, 0.197, 0.006)
    casting = bmesh.new()
    rows = []
    for profile, level in ((shape(reader, 1.003, 0.124, 0.207, 0.009), -0.034),
                           (top, -0.028)):
        rows.append([casting.verts.new((*point, level)) for point in profile])
    bridge(casting, *rows)
    casting.normal_update()
    leaf("edge", casting)
    leaf("sign_map", sheet(top, -0.028))
    leaf("lampLocked" if slot in LOCKED else "lampReady",
         framed(shape(reader, 1.065, 0.066, 0.024, 0.007, 1), [], -0.025, 0.003, -0.028))
    # Front identification plate, sight glass and captive seal travel with the slab.
    # The inner C3 marker sits beside the return keypad.
    if reverse:
        panel(leaf, "red", 0.08, 0.945, 0.1, 0.342, -0.027, 0.008, -0.035, 0.002)
        for letter, y in zip("C3", (1.034, 0.926)):
            leaf("ink", stencil(letter, 0.061, y, 0.074, -0.025))
    else:
        height = 0.196 if slot == 3 else 0.126
        panel(leaf, "seal", 0, 1.492, 0.488, height, -0.021, 0.016, -0.035, 0.014)
        leaf("sign_map", sheet(shape(0, 1.492, 0.478, height - 0.010), -0.020))
        if slot in LOCKED:
            panel(leaf, "red", -0.177, 1.207, 0.162, 0.056, -0.024, 0.013, -0.035, 0.011)
            leaf("sign_map", sheet(rect(-0.255, 1.182, -0.099, 1.232), -0.023))
    if reverse:
        # Shadow groove and opposing screws at the two upper casing lugs.
        for side in (-1, 1):
            f("steel", sheet(shape(side * 0.49, 1.986, 0.014, 0.014, 0.005), 0.063))
            f("seal", sheet(rect(side * 0.49 - 0.004, 1.985, side * 0.49 + 0.004, 1.987), 0.064))
        # A second return around the inside of the cooler grey leaf.
        leaf("steel", ring(inset(a, 0.011), 0.007, 0.003))
        # Chamfered edge of the strike, outside the moving bead.
        panel(f, "edge", -0.474, 1.08, 0.032, 1.816, 0.011, 0.014, 0.002, b=0)
        f("steel", sheet(rect(-0.485, 0.182, -0.45, 1.98), 0.014))
        # Slender aluminium outside return with an inset rubber shadow.
        panel(f, "edge", -0.61, 1.08, 0.047, 2.16, 0.078, 0.02, 0.019)
        f("seal", sheet(rect(-0.562, 0.042, -0.55, 2.073), 0.0873))
        panel(f, "seal", -0.537, 1.07, 0.052, 2.056, 0.087, 0.014, 0.06, b=0)
        # The rolled flange turns into the dark rear gasket above the sill.
        panel(f, "steel", -0.495, 1.081, 0.039, 1.819, 0.098, 0.012, 0.064, b=0)
        f("edge", sheet(rect(-0.513, 0.193, -0.480, 1.965), 0.099))
        panel(f, "seal", 0.489, 1.06, 0.052, 2.087, 0.067, 0.018, 0.058, b=0)
        for sign in (-1, 1):
            # Rubber anti-rattle tabs on the inner jamb.
            for y in (0.71, 1.85):
                panel(f, "seal", sign * 0.539, y, 0.055, 0.128, 0.08, 0.018, 0.062, b=0)
        # In 40 the grab points sit on either side of the leaf.
        for y in (2.011, 0.099):
            leaf("red", sheet(shape(0, y, 0.158, 0.021, 0.01), -0.027))
        # The cabin face is on the continuous slab's other side.
        leaf("panel_map_dark", sheet(shape(0, 1.05, 0.91, 2.096, 0.077), -0.037))
    if i in (1, 5) and not reverse:
        # Separate grip attached to the leading edge of the two close leaves.
        recessed = face(Vector(at) - Vector(u).cross(Vector(Y)) * 0.059, u, Y, name)
        handle(recessed, 0.362, 1.147, 0.43, 0.044, foot=0.022)
        leaf("edge", ring(shape(0, 1.05, 0.835, 1.982, 0.082, 2), 0.014, -0.0368))
    if i in (0, None):
        panel(f, "seal", 0, 2.213, 0.34, 0.076, 0.021, 0.026)
        lamp(f, "lampWhite", 0, 2.213, 0.27, 0.035, 0.026, 0.021)


def handle(f, x, y=1.16, h=0.48, depth=0.104, radius=0.015, foot=0.026):
    # A pressed flange carries a die-cast, tapered socket at each end.
    # The short door version shares the flange with the deep wall grab.
    for sign in (-1, 1):
        cy = y + sign * h / 2
        flange = shape(x, cy, 0.094, 0.072, 0.023)
        f("steel", framed(flange, [], foot + 0.007, 0.008, foot - 0.001))
        # Broad roots, narrowing shoulders and a clipped nose over the tube.
        end = depth + radius + 0.002
        casting = bmesh.new()
        loops = []
        for half, reach, level in [(0.026, 0.029, foot + 0.006),
                                   (0.019, 0.020, end - 0.007)]:
            loops.append([casting.verts.new((x + dx, cy + dy, level))
                          for dx, dy in rect(-half, -reach, half, reach)])
        root, neck = loops
        bridge(casting, root, neck)
        # Two clipped outer shoulders on each socket, with the inner
        # corners keyed to the grip. Rotate the lower casting half a turn.
        profile = [(-13, -14), (13, -14), (13, 9), (8, 14), (-8, 14), (-13, 9)]
        cap = [casting.verts.new((x + sign * dx/1000, cy + sign * dy/1000, end))
               for dx, dy in profile]
        if sign < 0:
            neck = neck[2:] + neck[:2]
        for i, (a, b) in enumerate(((0, 1), (1, 2), (3, 4), (5, 0))):
            casting.faces.new((neck[i], neck[(i + 1) % 4], cap[b], cap[a]))
        casting.faces.new((neck[2], cap[3], cap[2]))
        casting.faces.new((neck[3], cap[5], cap[4]))
        casting.faces.new(cap)
        casting.normal_update()
        f("pipe", casting)
        for side in (-1, 1):
            # Flush hex heads with a dark drive cut into each face.
            bolt = x + side * 0.033
            f("sign_map", sheet(shape(bolt, cy, 0.013, 0.013), foot + 0.00745))
    f("pipe", rod(radius, h, (x, y, depth), "y", 24))


def wall(f, start, end, h=2.48, opening=None):
    if opening is None:
        f("seal", sheet(rect(start, 0, end, h)))
    else:
        x = opening
        for a, b in [(start, x - 0.465), (x + 0.465, end)]:
            f("seal", sheet(rect(a, 0, b, h)))
        f("seal", sheet(rect(x - 0.465, 2.1, x + 0.465, h)))


def kick(f, centre, width, height, top, back):
    # Replaceable tread stock over a black gasket. The texture is a full
    # pressing with a captive screw pattern and an embossed lower reveal.
    panel(f, "panel_map_dark", centre, 0, width, height, top, 0.017, back)
    skin = shape(centre, 0, width - 0.027, height - 0.029, 0.019)
    f("kick_map", sheet(inset(skin, 0.008), top + 0.009))
    lip = bmesh.new()
    bridge(lip, [lip.verts.new((*point, top)) for point in skin],
           [lip.verts.new((*point, top + 0.009)) for point in inset(skin, 0.008)])
    lip.normal_update()
    f("steel", lip)
    for sign in (-1, 1):
        f("edge", sheet(shape(centre, sign * (height * 0.5 - 0.042), width - 0.119, 0.007), top + 0.01))


def footlight(f, width, height, depth, bevel, base, gap):
    """A removable opal cassette with a bead, gasket and four captive bolts."""
    # Horizontal end lands are shallower on the full-width kick units.
    seat = shape(0, 0, width + 0.026, height + 2*gap, bevel + 0.013)
    # Recess the gasket against the casting. Bridge to the lens rim on a slope.
    outer = inset(seat, -0.009 if width > 0.9 else -0.012)
    f("seal", ring(outer, 0.009, base + 0.001))
    rim = bmesh.new()
    for row, (path, level) in enumerate(((inset(outer, 0.004), base),
                                         (seat, depth - 0.004),
                                         (inset(seat, 0.006), depth - 0.004))):
        loop = [rim.verts.new((*point, level)) for point in path]
        if row:
            bridge(rim, previous, loop)
        previous = loop
    rim.normal_update()
    f("pipe", rim)
    # Mounts sit clear of the outer gasket.
    for sx in (-1, 1):
        for sy in (-1, 1):
            px = sx * (width * 0.5 - 0.045)
            py = sy * (height * 0.5 + gap + 0.020)
            f("edge", framed(shape(px, py, 0.024, 0.019), [], base + 0.001, 0.001, base))
            f("pipe", sheet(shape(px, py, 0.014, 0.014, 0.004), base + 0.002))
            f("seal", sheet(shape(px, py, 0.008, 0.003), base + 0.003))


def arch(z):
    path = [
        (1.465, 0.012),
        (1.207, 0.132),
        (1.107, 0.215),
        (1.042, 0.294),
        (1.014, 0.39),
        (1.014, 1.838),
        (1.001, 1.92),
        (0.974, 1.998),
        (0.915, 2.069),
        (0.686, 2.246),
        (0.595, 2.29),
    ]
    # The crown of the near arch clears both long roof lenses.
    if z < 4:
        path = [(x, y + max(0, y - 1.91) * 0.11) for x, y in path]
    if 3 < z < 4:
        path[5:10] = [
            (1.014, 1.878), (0.997, 1.964), (0.931, 2.054),
            (0.811, 2.125), (0.672, 2.297),
        ]
        path = [(x - 0.016 * max(0, min(1, (y - 1.82) * 6)), y) for x, y in path]
    path += [(-x, y) for x, y in path[::-1]]
    # Solid plinths under the flared feet.
    for s in (-1, 1):
        box("panel_map_dark", (s * 1.317, 0.076, z + 0.08), (0.286, 0.152, 0.208))
        for depth, axis in ((z - 0.024, NX), (z + 0.184, X)):
            shoe = face((s * 1.317, 0.076, depth), axis)
            shoe("kick_map", sheet(shape(0, 0, 0.258, 0.126, 0.012), 0.001))
    # Offset to the left follows the inside of the coaming.
    add("panel_map_dark", swept(path, z, z + 0.17, -0.228, 0.228))
    add("panel_map", swept(path, z - 0.012, z + 0.185, -0.105, 0.115))
    # Spring steel shoe over the exposed inner turn. Both ends are
    # closed with end folds. The stock stands 6 mm clear of the casting.
    for hand in (-1, 1):
        sole = [(hand*x, y) for x, y in [(1.207, .132), (1.107,.215),
                                        (1.042,.294), (1.014,.390), (1.014,.556)]]
        if hand < 0:
            sole.reverse()
        add("liner_map", swept(sole, z+0.005, z+0.168, 0.009, 0.007, close_ends=True))
    # Only the front reveal of the gasket is exposed.
    gasket = swept(path, z - 0.014, z + 0.001, -0.119, 0.012)
    bmesh.ops.delete(gasket, geom=[p for p in gasket.faces if p.normal.z > -0.9], context="FACES")
    add("seal", gasket)
    arch_face = face((0, 0, z), NX)
    for sign in (-1, 1):
        # Flush screws with dark centre drives and two cover strap seams.
        if z < 7:
            for y in (0.329, 1.793):
                arch_face("edge", sheet(shape(sign * 1.088, y, 0.116, 0.004), 0.0123))
        for y in (0.452, 0.528, 1.815, 1.897):
            arch_face("sign_map", sheet(shape(sign * 1.076, y, 0.013, 0.013), 0.0127))
        if 3 < z < 4:
            # Line of countersunk fasteners along the corner doubler.
            for i in (6, 7, 8, 9):
                x, y = path[i]
                arch_face("sign_map", sheet(shape(sign * (x + 0.042), y + 0.045, 0.013, 0.013), 0.022))
        if z <= 6.2:
            add("panel_map_dark", swept([(sign * x, y) for x, y in path[5:11]], z - 0.019, z, -0.059, 0.014))

    f = face((0, 0, z), NX)
    if 5 < z < 7:
        f("seal", framed([(-1.067, 1.733), (-1.009, 1.711), (-1.027, 1.878),
                          (-1.067, 1.874)], [], 0.019, 0.004, -0.033))
        f("lampWhite", sheet([(-1.041, 1.744), (-1.016, 1.732), (-1.03, 1.834)], 0.02))
        # Corner tie and turned-down slotted cover beside the third cove.
        f("edge", sheet([(0.828, 1.829), (0.966, 1.925), (0.999, 1.89), (0.856, 1.789)], 0.02))
        f("seal", sheet([(0.854, 1.826), (0.959, 1.901), (0.963, 1.895), (0.86, 1.818)], 0.023))
    if 8 < z < 9:
        # Recesses are backed to the rib, with a lip shielding each lens.
        for y, x, width, height, mat in (
            (1.906, 0.859, 0.203, 0.139, "lampWhite"),
            (0.212, 0.819, 0.159, 0.027, "lampDiffuser"),
        ):
            # Cast cheek continues to the diagonal web, and down to the plinth.
            if y < 1:
                cheek = [(0.699, 0.196), (0.882, 0.312), (1.21, 0.161),
                         (1.26, 0.017), (0.847, 0.017)]
            else:
                cheek = [(0.723, 1.906), (0.962, 2.135), (1.127, 1.974),
                         (0.901, 1.724)]
            f("panel_map_dark", framed(cheek, [], 0.008, 0.012, -0.16))
            f("edge", ring(inset(wound(cheek), 0.016), 0.005, 0.009))
            for px, py in ([(0.877, 0.05), (1.205, 0.072)] if y < 1 else [(0.824, 1.915), (1.037, 1.976)]):
                f("steel", sheet(shape(px, py, 0.017, 0.017, 0.005), 0.010))
                f("seal", sheet(shape(px, py, 0.009, 0.003), 0.011))
            mount = face((-x, y, z), (-0.77, 0.638, 0), (0.638, 0.77, 0))
            panel(mount, "panel_map_dark", 0, 0, width + 0.088, height + 0.084,
                  0.022, 0.019, -0.015, 0.009)
            lamp(mount, mat, 0, 0, width, height, 0.038, 0.017)
            if y < 1:
                # Replaceable heel casting. A metal step surrounds the rubber
                # liner. The original light stays in its calibrated plane.
                footlight(mount, width, height, 0.038, 0.012, 0.022, 0.014)
                for flank in (-1, 1):
                    mount("steel", sheet(shape(flank * 0.104, 0, 0.012, 0.054, 0.004), 0.0224))
                # Grooved inspection cover and latch on the sloping return.
                service = [(0.922, 0.185), (0.987, 0.239), (1.146, 0.160),
                           (1.122, 0.105), (1.014, 0.109)]
                f("seal", framed(service, [], 0.017, 0.007, 0.008))
                f("steel", ring(inset(wound(service), 0.013), 0.004, 0.018))
                for j in range(3):
                    h = 0.132 + j * 0.016
                    f("edge", sheet(shape(1.055 - j*0.018, h, 0.074, 0.006), 0.018))
                lid = face((-1.046, 0.2365, z + 0.076), (-0.9084, 0.4182, 0), Z)
                panel(lid, "edge", 0, 0, 0.236, 0.127, 0.006, 0.015, 0, 0.006)
                lid("seal", ring(shape(0, 0, 0.208, 0.105, 0.009), 0.005, 0.007))
                for side in (-1, 1):
                    lid("pipe", sheet(shape(side * 0.088, 0, 0.013, 0.013, 0.004), 0.007))
                    lid("seal", sheet(shape(side * 0.088, 0, 0.008, 0.0025), 0.008))
                for i in range(4):
                    lid("seal", sheet(shape(-0.045 + i*0.03, 0, 0.012, 0.069), 0.007))
                continue
            # Two recessed screws either side of the opal lens.
            for sign in (-1, 1):
                for row in (-1, 1):
                    cx, cy = sign * (width / 2 + 0.027), row * height * 0.42
                    mount("steel", sheet(shape(cx, cy, 0.013, 0.013, 0.003), 0.023))
                    mount("seal", sheet(shape(cx, cy, 0.008, 0.002), 0.024))
    if 3 < z < 4:
        f("seal", sheet([(-0.847, 2.067), (-0.731, 2.188), (-0.711, 2.204), (-0.838, 2.064)], 0.019))
        # Sloping lamp under the return, immediately inboard of the right strip.
        wedge = [(-1.008, 1.499), (-0.938, 1.528), (-0.982, 1.705), (-1.005, 1.711)]
        f("seal", framed(wedge, [], 0.018, 0.005, -0.016))
        f("lampWhite", sheet(inset(wedge, 0.006), 0.02))
        for v in (1.518, 1.684):
            f("steel", sheet(shape(-1.00, v, 0.006, 0.006), 0.019))
    # Back the lower front of each arch with a replaceable scuff plate.
    for hand in (-1, 1):
        outline = [(1.044, 0.307), (1.124, 0.306), (1.246, 0.178),
                   (1.208, 0.160), (1.121, 0.212)]
        loop = wound([(hand * x, y) for x, y in outline])
        f("seal", framed(loop, [], 0.026, 0.004, -0.029))
        f("steel", sheet(inset(loop, 0.011), 0.027))
        # Heel return folds over the other side of the arch for the reverse walk.
        back = face((0, 0, z + 0.185), X)
        back("edge", framed(loop, [], 0.017, 0.006, -0.026))
        back("seal", sheet(inset(loop, 0.009), 0.018))
        if 5 < z < 10:
            for row in (0.218, 0.253):
                f("edge", sheet([(hand * x, row + dy) for x, dy in
                                 [(1.111, 0), (1.144, -0.033), (1.168, -0.033), (1.135, 0)]], 0.028))
        for x, y in ((1.091, 0.282), (1.202, 0.188)):
            back("sign_map", sheet(shape(hand * x, y, 0.013, 0.013), 0.019))
            f("sign_map", sheet(shape(hand * x, y, 0.013, 0.013), 0.028))
    for s in [-1, 1]:
        if z > 10:
            continue
        # Narrow returns on the right coaming shield the lamps seen edge-on.
        if z < 2:
            x, width, centre, height = ((1.056, 0.053, 1.147, 1.108) if s > 0
                                        else (-1.058, 0.0465, 1.151, 1.121))
        elif z < 4:
            x, width, centre, height = ((1.031, 0.04, 1.159, 1.141) if s > 0
                                        else (-1.036, 0.0065, 1.15, 1.104))
        else:
            x, width, centre, height = (s * 1.033, 0.026 if s > 0 else 0.005, 1.15, 1.135)
        if s < 0 and 5 < z < 7:
            panel(f, "edge", x, centre, 0.037, height, 0.018, 0.017)
        else:
            # The near housing flares toward the overhead return.
            def arch_lamp(material, mesh):
                if z < 2 and s < 0:
                    for v in mesh.verts:
                        v.co.x += min(0.6, max(0, v.co.y - 0.6)) * 0.051
                f(material, mesh)
            lamp(arch_lamp, "lampCyan", x, centre, width, height, 0.024, min(0.045, width * 0.49))
            if z < 4 and width > 0.03:
                # Retaining clips and the fastener set into each diffuser shoe.
                for sign in (-1, 1):
                    clip = centre + sign * (height / 2 + 0.024)
                    panel(arch_lamp, "seal", x, clip, width + 0.024, 0.029, 0.017, 0.008, 0.008, b=0)
                    arch_lamp("edge", sheet(shape(x, clip, 0.011, 0.011, 0.003), 0.018))
        box("panel_map_dark", (s * 1.304, 1.14, z + 0.085), (0.281, 2.28, 0.17))
        panel(f, "seal", (s * 1.19 if s < 0 else s * 1.21), 1.717, 0.144, 0.156, 0.019, 0.006, 0.012, b=0.007)
        tag = s * (1.19 if s < 0 else 1.21)
        f("sign_map", sheet(shape(tag, 1.717, 0.135, 0.147, 0.004), 0.0195))
    f("seal", sheet([(-0.32, 2.371), (-0.235, 2.416), (0.235, 2.416), (0.32, 2.371)], 0.005))
    f("panel_map", sheet([(-0.285, 2.348), (-0.221, 2.401), (0.221, 2.401), (0.285, 2.348)], 0.008))
    lamp(f, "lampWhite", 0, 2.302, 0.87, 0.036, 0.025, 0.017)
    for s in (-1, 1):
        # The rear face of the rib is the flat back of the D-section seal.
        # Keep the 24-pitch exposed arc. Terminate both ends in ferrules.
        boot = bmesh.new()
        previous = None
        for x, y, angle in [(1.172, 0.235, 0.62), (1.131, 0.292, 0.32), (1.123, 1.815, 0)]:
            row = []
            for j in range(13):
                t = j * math.pi / 12
                w = 0.013 * math.cos(t)
                row.append(boot.verts.new((s * (x + w * math.cos(angle)), y + w * math.sin(angle),
                                           z + 0.169 + 0.018 * math.sin(t))))
            if previous:
                for j in range(12):
                    boot.faces.new((previous[j], previous[j+1], row[j+1], row[j]))
            previous = row
        boot.normal_update()
        if s > 0:
            bmesh.ops.reverse_faces(boot, faces=list(boot.faces))
        add("seal", boot)
        for x, y in [(1.172, 0.235), (1.123, 1.815)]:
            panel(face((0, 0, z + 0.17), X), "edge", s * x, y, 0.048, 0.045,
                  0.023, 0.006, 0, b=0.003)



RIBS = [0.994, 3.6, 6.2, 8.81, 11.45]
BAY_Z = [(lo + hi) / 2 for lo, hi in zip(RIBS, RIBS[1:])]
THROUGH = 3  # both faces of this one sliding door belong to a single leaf
D = 1.855
CX = -1.526 - D
CZ = 9.62
W = 1.41
H = 2.48
END = 12.61
LZ = 8.1
for y, m, u in [(0, "deck_map", NX), (H, "seal", X)]:
    liner = face((0, y, LZ), u, Z)
    liner(m, framed(rect(-W, -LZ, W, END - LZ), [shape(0, 0, 1.045, 0.96, 0.245)], 0.0, 0.001, -0.083))
    if y:
        cap = face((0, H + 0.098, LZ), X, Z, "ladder")
        cap("recess", sheet(shape(0, 0, 1.06, 0.98, 0.245)))
for z in RIBS:
    arch(z)
for i, (a, b) in enumerate(zip(RIBS, RIBS[1:])):
    z = BAY_Z[i]
    for s in (-1, 1):
        f = face((s * W, 0, z), Z if s > 0 else NZ)
        wall(f, a - z, z - a, H, 0)
        idx = i + 1 if s < 0 else i + 5
        door((s * W, 0, z), Z if s > 0 else NZ, idx)
        if s < 0:
            panel(f, "panel_map_dark", 0.011, 2.328, 1.129, 0.179, 0.052, 0.032)
            for y, sign in [(2.323, 1)]:
                f(
                    "seal",
                    sheet(
                        [(x, y + sign * h) for x, h in [(-0.151, 0), (-0.076, 0.055), (0.076, 0.055), (0.151, 0)]],
                        0.056,
                    ),
                )
        for k in (-1, 1):
            for y, h in [(0.48, 0.88), (1.276, 0.683), (1.905, 0.55), (2.33, 0.267)]:
                panel(f, "panel_map", k * 0.914, y, 0.726, h, 0.027, 0.034, b=0.027)
            if i == 0 and s == -1 and k == -1:
                # Horizontal crash pads on the blind return in 42.
                for row in range(4):
                    panel(f, "panel_map_dark", -0.918, 0.477 + row * 0.403,
                          0.707, 0.394, 0.067, 0.05, 0.026, 0.032, 2)
            else:
                handle(f, k * 0.682, 1.142, 0.329, 0.06 if i == 0 else 0.104)
            for y in (0.932, 1.618):
                f("seal", sheet(shape(k * 1.16, y, 0.122, 0.085, 0.021), 0.031))
        top = face((0, H, z), X, Z)
        panel(top, "panel_map", s * 0.837, 0, 1.108, b - a - 0.15, 0.018, 0.065)
        if i in (1, 3):
            panel(top, "seal", s * 0.247, -0.048, 0.192, b - a - 0.48, 0.054, 0.03)
            lamp(top, "lampWhite", s * 0.247, -0.048, 0.144, b - a - 0.494, 0.059, 0.014)
        elif i == 0:
            upper = face((s * 1.153, 2.142, z), Z if s > 0 else NZ, (-s * 0.707, 0.707, 0))
            # Recess the return over the head of the first pair of doors.
            for side in (-1, 1):
                panel(upper, "panel_map_dark", side * 0.878, 0, 0.664, 0.553, 0.034, 0.031, -0.309)
            panel(upper, "panel_map_dark", 0, 0.12, 1.09, 0.313, 0.034, 0.031, -0.233)
            if s < 0:
                lamp(upper, "lampWhite", 0.158, 0.029, 2.238, 0.112, 0.058, 0.019)
        else:
            for height in (0.148, 2.28):
                lens = face(
                    (s * 1.201, height, z), Z if s > 0 else NZ, (-s * 0.707 if height > 1 else s * 0.707, 0.707, 0)
                )
                if height < 1:
                    # Both returns stop outside the 1.092 m wide casing.
                    outer, inner = (b - a - 0.153) / 2, 0.55
                    for side in (-1, 1):
                        kick(lens, side * (outer + inner) / 2, outer - inner, 0.448, 0.023, -0.226)
                else:
                    panel(lens, "panel_map_dark", 0, 0, b - a - 0.153, 0.448, 0.023, 0.017, -0.226)
# The near kick light falls between the cabin jamb and the second arch.
toe = face((-1.315, 0.154, 3.071), NZ, (-0.72, 0.694, 0))
panel(toe, "panel_map_dark", 0, 0, 0.658, 0.444, 0.026, 0.02, -0.248)
for side in (-1, 1):
    toe("edge", sheet(shape(0, 0.126 * side, 0.532, 0.006), 0.027))
    for x in (-0.27, 0.27):
        toe("steel", sheet(shape(x, 0.145 * side, 0.022, 0.022, 0.006), 0.027))
        toe("seal", sheet(shape(x, 0.145 * side, 0.013, 0.003), 0.028))
# Two latching tabs tie the opal strip into the shell at either end.
for sign in (-1, 1):
    panel(toe, "edge", sign * 0.217, 0.192, 0.073, 0.045, 0.034, 0.009, 0.026, 0.008)
    toe("seal", sheet(shape(sign * 0.217, 0.192, 0.047, 0.012), 0.035))
footlight(toe, 0.602, 0.171, 0.043, 0.026, 0.026, 0.018)
lamp(toe, "lampDiffuser", 0, 0, 0.602, 0.171, 0.043, 0.026)
for a, b in [(0, 0.994), (11.45, END)]:
    for s in (-1, 1):
        f = face((s * W, 0, (a + b) / 2), Z if s > 0 else NZ)
        wall(f, -(b - a) / 2, (b - a) / 2)
        for j in range(5):
            panel(f, "panel_map", 0, 0.39 + j * 0.405, b - a - 0.021, 0.393, 0.058, 0.028, b=0)
        lens = face((s * 1.195, 0.141, (a + b) / 2), Z if s > 0 else NZ, (s * 0.65, 0.76, 0))
        if a == 0:
            panel(lens, "panel_map_dark", 0, 0, b - a - 0.01, 0.431, 0.017, 0.019, -0.257)
            for side in (-1, 1):
                lens("edge", sheet(shape(0, side * 0.154, b - a - 0.123, 0.007), 0.018))
                for sign in (-1, 1):
                    at = sign * ((b - a) / 2 - 0.065)
                    lens("steel", sheet(shape(at, side * 0.124, 0.016, 0.016), 0.018))
                    lens("seal", sheet(shape(at, side * 0.124, 0.009, 0.003), 0.019))
        else:
            kick(lens, 0, b - a - 0.01, 0.431, 0.017, -0.257)
        if a == 0:
            footlight(lens, b - a - 0.046, 0.151, 0.035, 0.025, 0.017, 0.014)
            lamp(lens, "lampDiffuser", 0, 0, b - a - 0.046, 0.151, 0.035, 0.025)
        high = face((s * 1.193, 2.273, (a + b) / 2), Z if s > 0 else NZ, (-s * 0.707, 0.707, 0))
        panel(high, "panel_map_dark", 0, 0, b - a - 0.01, 0.49, 0.025, 0.024, -0.241)
        if a == 0 or s > 0:
            lamp(high, "lampWhite", 0, 0, b - a - 0.179, 0.131, 0.043, 0.021)
# Two rectangular luminous grilles.
for z in (3.87, 5.483):
    centre_x = -0.083 if z < 4 else -0.06
    f = face((centre_x, 0.002, z), NX, Z)
    panel(f, "edge", 0, 0, 0.812, 0.573, 0.0109, 0.037, -0.003, 0.002)
    f("lampDeck", sheet(shape(0, 0, 0.643 if z < 4 else 0.636, 0.527 if z < 4 else 0.509, 0.029, 2), 0.011))
    for a in (-1, 1):
        box("panel_map_light", (a * 0.329 + centre_x, 0.011, z), (0.029, 0.018, 0.5), 0.003)
        for b in (-1, 1):
            f("seal", sheet(shape(a * 0.369, 0.235 * b, 0.024, 0.024, 0.007), 0.0112))
    # Milled double border and inboard end clips around both gratings.
    f("steel", ring(shape(0, 0, 0.794, 0.552, 0.035), 0.006, 0.0112))
    for side in (-1, 1):
        for offset in (-0.156, 0, 0.156):
            panel(f, "seal", side * 0.331, offset, 0.023, 0.057, 0.022, 0.007, 0.016, b=0.006)
            f("steel", sheet(shape(side * 0.331, offset, 0.009, 0.009), 0.0222))
    for j in range(-4, 5):
        # Folded longitudinal channels. Ends land on the outer cross rails.
        # The diffuser is the base, the sidewalls and caps stay in the mesh.
        x = j * 0.069
        rail = framed(rect(x - 0.0075, -0.246, x + 0.0075, 0.246), [], 0.0145, 0, 0.011)
        f("steel", rail)
    for j in range(-2, 3):
        v = j * 0.12
        f("edge", framed(rect(-0.32, v - 0.006, 0.32, v + 0.006), [], 0.0135, 0, 0.011))
# The near bulkhead faces down the passage. Its hatch shares the end door profile.
# Flush continuation through the cavity between the corridor and cabin skins.
box("plate_map", (-1.468, -0.024, BAY_Z[THROUGH - 1]), (0.116, 0.048, 0.93))
entry = face((0, 0, 0), X)
wall(entry, -W, W, H, 0)
door((0, 0, 0), X, None)
for sign in (-1, 1):
    handle(entry, sign * 0.66, foot=0.02)
    for row in (0.831, 1.599, 2.2):
        panel(entry, "panel_map_dark", sign * 0.948, row, 0.2, 0.121, 0.04, 0.022, 0.02, b=0)
        for bolt in (-0.069, 0.069):
            entry("edge", sheet(shape(sign * 0.948 + bolt, row, 0.019, 0.019, 0.005), 0.042))
    lamp(entry, "lampCyan", sign * 1.255, 1.115, 0.03, 1.12, 0.047, 0.014)
    for y, h in ((0.418, 0.812), (1.216, 0.76), (1.905, 0.59), (2.34, 0.255)):
        panel(entry, "panel_map", sign * 0.952, y, 0.797, h, 0.021, 0.023, b=0)
        entry("red", ring(shape(sign * 0.952, y, 0.753, h - 0.048, 0.018), 0.006, 0.024))

end = face((0, 0, END), NX)
wall(end, -W, W, H, 0)
door((0, 0, END), NX, 0)
for s in (-1, 1):
    handle(end, s * 0.66, foot=0.019)
    for x in (0.735, 1.15):
        for y, h in [(0.417, 0.813), (1.217, 0.76), (1.905, 0.59), (2.34, 0.255)]:
            panel(end, "panel_map", s * x, y, 0.399, h, 0.02, 0.025, b=0)
            end("red", ring(shape(s * x, y, 0.358, h - 0.05, 0.019), 0.006, 0.022))
    lamp(end, "lampCyan", s * 1.29, 1.018, 0.024, 1.012, 0.042, 0.011)
    panel(end,"seal",s*1.30,1.584,.167,.207,.047,.018,.026)
    end("ink",sheet(shape(s*1.30,1.602,.123,.106,.012),.05))
    end("edge",sheet([(s*1.30+u,1.602+v) for u,v in [(-.061,-.024),(-.031,-.053),(.061,.023),(.03,.053)]],.052))
    end("ink",stencil("DL-880",s*1.30-.054,1.508,.025,.051))
    for y in (0.83, 1.605, 2.2):
        panel(end, "panel_map_dark", s * 0.95, y, 0.182, 0.117, 0.036, 0.029, 0.018)


def ladder():
    def part(m, b):
        add(m, b, "ladder")

    for y in (0.012, 2.354, 2.484):
        # The forward half nests under the peaked brow. The rear return drops below it.
        base = face((0, y, LZ), X if y > 1 else NX, Z, "ladder")
        def f(material, mesh):
            if y == 2.354:
                for vertex in mesh.verts:
                    # Sweep the front above the cheek plates, keeping the rear edge level.
                    vertex.co.z -= 0.096 * max(0, min(1, (0.06 - vertex.co.y) / 0.49))
            base(material, mesh)
        outer = shape(0, 0, 1.28, 1.206, 0.322)
        f(
            "steel" if y == 0.012 else "panel_map",
            framed(
                outer, [inset(outer, 0.09)], 0.03, 0.008, -0.018 if y < 1 else (-0.09 if y == 2.354 else -0.077)
            ),
        )
        if y == 2.484:
            f("seal", sheet(inset(outer, 0.09), -0.009))
        f("edge", ring(inset(outer, 0.038), 0.017, 0.0303))
        if y > 1:
            f("lampLens", ring(inset(outer, 0.102), 0.018, 0.013))
    # Bolt the two stanchion shoes to the frame, outside the opening.
    for side in (-1, 1):
        foot = face((side * 0.576, 0, LZ), NX, Z, "ladder")
        for end in (-0.153, 0.153):
            foot("seal", sheet(shape(0, end, 0.057, 0.057, 0.012), 0.0423))
            foot("steel", sheet(shape(0, end, 0.036, 0.036, 0.011), 0.0426))
    # Rolled underside spans the gap between the peaked cover and the collar.
    flange = face((0, 0.064, LZ - 0.604), NX, Y, "ladder")
    for sign in (-1, 1):
        flange("edge", framed([(0, 2.419), (sign*0.61, 2.35), (sign*0.61, 2.295),
                               (0, 2.351)], [], 0.007, 0.003, -0.074))
    # Raised centre spine of the hatch behind the lowered front brow.
    part("edge", kit.box(0.086, 0.099, 0.109, at=(0, 2.5305, LZ - 0.551), bevel=0.005))
    # Deep overhead cheek plates and the recessed warning band on the inner wall.
    for sign in (-1, 1):
        corner = face((0, 0.064, LZ - 0.607), NX, Y, "ladder")
        half = [(0, 2.457), (0.64, 2.390), (0.64, 2.294), (0, 2.361)]
        corner("panel_map_dark", framed([(sign * x, y) for x, y in half], [], 0.021, 0.006, -0.126))
        corner("edge", sheet([(sign * x, y) for x, y in [(0, 2.456), (0.636, 2.384), (0.636, 2.304), (0, 2.375)]], 0.023))
        # Milled gasket follows the two slopes of the brow.
        corner("seal", sheet([(sign*x, y) for x, y in [(0, 2.383), (0.636, 2.311), (0.636, 2.302), (0, 2.374)]], 0.024))
        # Narrow rolled edge catches the light from the crossbar.
        corner("steel", sheet([(sign*x, y) for x, y in
                               [(0, 2.371), (0.632, 2.305), (0.632, 2.297), (0, 2.363)]], 0.024))
        # Flanged shoulder catches and their flush nuts.
        corner("seal", sheet(shape(sign * 0.574, 2.341, 0.057, 0.043, 0.01), 0.025))
        corner("steel", sheet(shape(sign * 0.574, 2.341, 0.019, 0.019, 0.005), 0.026))
        # Matte skirt over the joint between the fit-up flange and the sloping cover.
        corner("panel_map_dark", sheet([(sign*x, y) for x, y in
                                      [(0, 2.457), (0.632, 2.382), (0.632, 2.238), (0, 2.332)]], 0.03))
        corner("seal", sheet([(sign*x, y) for x, y in
                             [(0, 2.344), (0.632, 2.25), (0.632, 2.236), (0, 2.33)]], 0.031))
        corner("edge", sheet([(sign*x, y) for x, y in
                             [(0, 2.439), (0.632, 2.363), (0.632, 2.258), (0, 2.35)]], 0.0315))
        # Folded stainless cap and extended side tabs retain the replaceable skirt.
        corner("steel", sheet([(sign*x, y) for x, y in
                              [(0, 2.457), (0.632, 2.382), (0.632, 2.368), (0, 2.443)]], 0.032))
        corner("edge", sheet([(sign*x, y) for x, y in
                             [(0.603, 2.381), (0.639, 2.378), (0.639, 2.227), (0.603, 2.239)]], 0.033))
    # A single continuous faceted light well. Orient each pane towards the
    # shaft and keep the printed band above the full-height opal return.
    throat = [(-0.486, -0.234), (-0.486, 0.301), (-0.374, 0.424),
              (0.374, 0.424), (0.486, 0.301), (0.486, -0.234)]
    for a, b in zip(throat, throat[1:]):
        across = Vector((a[0] - b[0], 0, a[1] - b[1]))
        reveal = face((b[0], 0, LZ + b[1]), across, Y, "ladder")
        span = across.length
        panel(reveal, "steel", span / 2, 2.416, span, 0.164, 0.009, 0.005, -0.018, b=0)
        reveal("lampLens", sheet(rect(0, 2.337, span, 2.441), 0.0092))
        reveal("edge", sheet(rect(0, 2.441, span, 2.495), 0.0093))
        count = round(span / 0.082)
        for j in range(count):
            u = j * span / count
            reveal("red", sheet([(u, 2.443), (u + 0.036, 2.443),
                                 (u + 0.079, 2.494), (u + 0.043, 2.494)], 0.011))
        reveal("seal", sheet(rect(0, 2.329, span, 2.337), 0.009))
        for u in (0.02, span - 0.02):
            reveal("steel", sheet(shape(u, 2.346, 0.012, 0.012, 0.004), 0.011))
    # Recessed pressure cover. Keep its bottom at the original blind
    # closure and its tread just below the deck. Both travel on ladder.
    cover = face((0, 0.012, LZ), NX, Z, "ladder")
    rim = shape(0, 0, 1.039, 0.954, 0.243)
    cover("edge", framed(rim, [inset(rim, 0.058)], -0.004, 0.006, -0.092))
    cover("seal", ring(shape(0, 0, 1.047, 0.962, 0.245), 0.011, -0.014))
    cover("steel", ring(inset(rim, 0.013), 0.006, -0.003))
    cover("plate_map", sheet(inset(rim, 0.058), -0.010))
    cover("seal", ring(inset(rim, 0.063), 0.009, -0.009))
    for x in (-0.106, 0.106):
        panel(cover, "seal", x, 0, 0.156, 0.18, 0.002, 0.018, -0.010, 0.007)
        for side in (-1, 1):
            cover("steel", sheet(shape(x, side * 0.08, 0.016, 0.009), 0.003))
        # Rear posts meet the tread at the back of each shoe.
        cover("seal", ring(shape(x, 0.138, 0.098, 0.099, 0.015), 0.009, -0.009))
    for x in (-0.307, 0.307):
        for side in (-1, 1):
            cover("edge", sheet(shape(x, side * 0.175, 0.215, 0.224, 0.021), -0.009))
            cover("plate_map", sheet(shape(x, side * 0.175, 0.201, 0.21, 0.016), -0.008))
            # Paired pressed chevrons. Their tips point away from the shaft.
            for lane in range(5):
                v = side * (0.09 + lane * 0.035)
                cover("steel", sheet([(x + dx, v + side * dy) for dx, dy in
                                      [(-0.084, 0), (0, 0.014), (0.084, 0), (0.084, 0.009),
                                       (0, 0.023), (-0.084, 0.009)]], -0.007))
            for j in range(4):
                u = x + 0.036 * j - 0.07
                cover("amber", sheet([(u, side * 0.309), (u + 0.015, side * 0.309),
                                      (u + 0.033, side * 0.345), (u + 0.018, side * 0.345)], -0.008))

    cover("recess", sheet(shape(0, 0, 1.06, 0.98, 0.245), -0.092))
    for side in (-1, 1):
        # Two more drive heads in the narrow flat of each side rail.
        for along in (-0.112, 0.112):
            cover("seal", sheet(shape(0.487 * side, along, 0.027, 0.027, 0.007), -0.002))
            cover("steel", sheet(shape(0.487 * side, along, 0.012, 0.003), -0.001))
        for x in (-0.24, 0, 0.24):
            cover("seal", sheet(shape(x, side * 0.444, 0.026, 0.026, 0.008), -0.002))
            cover("pipe", sheet(shape(x, side * 0.444, 0.013, 0.003), -0.001))
    # Twin continuous stiles, keyed into the blind sockets on each deck.
    for side in (-1, 1):
        x = side * 0.106
        part("steel", rod(0.019, 2.64, (x, 1.248, LZ), "y", 24))
        for y in (0.023, 2.469):
            # Turn a shoulder down to meet the upright instead of leaving an open rim.
            direction = 1 if y < 1 else -1
            sleeve = kit.lathe([(0.039, -0.006), (0.039, 0.043), (0.0185, 0.047)], 24)
            if direction < 0:
                kit.turn(sleeve, "x", 180)
            part("edge", kit.move(sleeve, x, y, LZ))
            part("pipe", kit.box(0.132, 0.018, 0.147, at=(x, y, LZ), bevel=0.006))
    # Pressed oval treads with an inset anti-slip pad and a bright leading edge.
    for j in range(8):
        y = 0.192 + 0.300 * j
        step = face((0, y, LZ), NX, Z, "ladder")
        panel(step, "edge", 0, 0, 0.222, 0.087, 0.017, 0.012, -0.017, 0.005)
        step("steel", sheet(shape(0, 0, 0.222, 0.087, 0.012), -0.017))
        panel(step, "plate_map", 0, 0, 0.159, 0.066, 0.022, 0.009, 0.017, b=0.005)
        step("pipe", sheet(rect(-0.082, -0.038, 0.082, -0.033), 0.0173))
        for side in (-1, 1):
            panel(step, "steel", side * 0.106, 0, 0.056, 0.068, 0.026, 0.009, -0.026, b=0.003)
            nose = face((side * 0.106, y, LZ - 0.034), NX, Y, "ladder")
            nose("seal", sheet(shape(0, 0, 0.022, 0.022, 0.006), 0.0003))
            nose("pipe", sheet(rect(-0.006, -0.0015, 0.006, 0.0015), 0.0006))
    # Directional noses on the first and last treads.
    for h in (0.192, 2.292):
        tread = face((0, h, LZ - 0.0435), NX, Y, "ladder")
        for sign in (-1, 1):
            for j in range(4):
                u = 0.014 + j * 0.017
                tread("amber", sheet([(sign * x, v) for x, v in
                                     [(u, -0.01), (u + 0.007, -0.01), (u + 0.015, 0.01), (u + 0.008, 0.01)]], 0.0002))
    # Service rail behind the lower flight. Its feet land on the hatch plate.
    for side in (-1, 1):
        x = 0.106 * side
        part("pipe", rod(0.016, 0.724, (x, 0.359, LZ + 0.138), "y", 24))
        part("edge", kit.box(0.074, 0.041, 0.076, at=(x, 0.0225, LZ + 0.138), bevel=0.005))
        part("edge", kit.box(0.042, 0.046, 0.171, at=(x, 0.723, LZ + 0.065), bevel=0.005))
        # Drop the return into the third tread socket.
        part("steel", kit.box(0.041, 0.081, 0.041, at=(x, 0.753, LZ), bevel=0.005))
    for side in (-1, 1):
        for j in range(5):
            foot = face((0.576 * side, 0.0423, LZ + (j - 2) * 0.105), NX, Z, "ladder")
            foot("pipe", sheet(shape(0, 0, 0.03, 0.03, 0.009)))

ladder()


# Frame 40 and 41 share the same suit stations. Local z=0 is their lens plane.
origin = (CX, 0, CZ)
LEFT, FRONT, BACK = -1.57, -3.72, 0.49
DZ = BAY_Z[THROUGH - 1] - CZ
box("plate_map", ((LEFT + D) / 2, -0.046, (FRONT + BACK) / 2), (D - LEFT, 0.092, BACK - FRONT))
box("panel_map_dark", ((LEFT + D) / 2, 2.54, (FRONT + BACK) / 2), (D - LEFT, 0.12, BACK - FRONT))
for x, u in [(D, Z), (LEFT, NZ)]:
    f = face((x, 0, 0), u)
    if x == D:
        wall(f, FRONT, BACK, H, DZ)
        panel(f, "panel_map_dark", DZ, 2.294, 1.206, 0.366, 0.029, 0.017)
        for s in (-1, 1):
            panel(f, "panel_map_light", DZ + s * 0.547, 1.08, 0.077, 2.16, 0.078, 0.023, 0, 0.013)
        door((D, 0, DZ), Z, THROUGH, True)
        lamp(f, "lampWhite", DZ - 0.005, 2.378, 0.687, 0.101, 0.08, 0.052)
        for k in [-1, 1]:
            hx = DZ + (0.774 if k > 0 else -0.761)
            handle(f, hx, 1.202, 0.455, 0.044, 0.012, 0.020)
            for c in range(3):
                t = DZ + k * (0.809 + c * 0.477)
                if not FRONT + 0.16 < t < BACK - 0.16:
                    continue
                for y, h in [(0.441, 0.835), (1.232, 0.728), (1.742, 0.233), (1.989, 0.234), (2.29, 0.352)]:
                    panel(f, "panel_map", t, y, 0.471, h, 0.021, 0.024, b=0.021)
                    if y <= 1.887:
                        f("red", ring(shape(t, y, 0.451, h - 0.023, 0.012), 0.007, 0.022))
                for y in (0.865, 1.61, 1.858):
                    panel(f, "seal", t - k * 0.2385, y + 0.055, 0.162, 0.119, 0.035, 0.028, 0.02, b=0)
    else:
        wall(f, -BACK, -FRONT)
        # Blank return beside the bunks. Pressed seams stop short of the bed
        # posts and service shelf so that the trim never cuts through either.
        for start, stop in ((0.02, 0.65), (3.015, 3.69)):
            u = (start + stop) / 2
            for lo, hi in ((0.79, 1.87), (1.892, 2.396)):
                cover = shape(u, (lo + hi) / 2, stop - start, hi - lo, 0.028)
                f("panel_map", framed(cover, [], 0.016, 0.016, 0))
                f("red", ring(inset(cover, 0.024), 0.006, 0.0165))
                for edge in (start + 0.046, stop - 0.046):
                    for height in (lo + 0.046, hi - 0.046):
                        f("steel", sheet(shape(edge, height, 0.013, 0.013, 0.004), 0.0167))
                        f("seal", sheet(shape(edge, height, 0.008, 0.002), 0.017))
        panel(f, "seal", 3.35, 1.358, 0.366, 0.184, 0.031, 0.015, 0.016, 0.004)
        # Fold the return louvres out from the backing. The leading edge
        # rolls down, with a black throat immediately underneath the fold.
        for lane in range(6):
            level = 1.303 + 0.022 * lane
            vane = bmesh.new()
            rows = []
            for rise, reach in ((0.009, 0.031), (0.004, 0.040), (0, 0.041)):
                ends = [vane.verts.new((u, level + rise, reach)) for u in (3.204, 3.496)]
                if rows:
                    prior = rows[-1]
                    vane.faces.new((prior[0], ends[0], ends[1], prior[1]))
                rows.append(ends)
            # The end tabs return into the steel liner. Leave the mouth open.
            vane.faces.new(tuple(row[0] for row in reversed(rows)))
            vane.faces.new(tuple(row[1] for row in rows))
            vane.normal_update()
            f("edge", vane)
            f("recess", sheet(rect(3.204, level - 0.008, 3.496, level - 0.003), 0.0315))
        for x in (3.19, 3.51):
            for y in (1.293, 1.423):
                f("sign_map", sheet(shape(x, y, 0.013, 0.013), 0.0316))

for z, u in [(FRONT, X), (BACK, NX)]:
    f = face((0, 0, z), u)
    wall(f, *((LEFT, D) if z == FRONT else (-D, -LEFT)))
    for k in range(5):
        centre = (-1 if z == BACK else 1) * (LEFT + 0.344 + k * 0.69)
        # Three replaceable skins per station with real recessed joints.
        for lo, hi in ((0.012,0.809), (0.822,1.717), (1.730,2.468)):
            panel(f, "liner_map", centre, (lo+hi)/2, 0.678, hi-lo, 0.022, 0.030, b=0)
# Seal the bay ends behind the station frames.
box("panel_map_dark", (-0.934, 1.231, 0.222), (0.938, 2.462, 0.397))
# The worklight sits in a raked end moulding shared by the two views.
f = face((0.02, 0, 0.151), NX, (-0.031, 1, 0.003))
# The aisle side of the diffuser sits 45 mm inside the end caps.
# The exposed bunk side extends to the collars. One sheet, one emission.
panel(f, "seal", 0.486, 1.112, 0.073, 1.658, 0.197, 0.027, 0, 0.004)
lens = [(0.4625, 0.313), (0.466, 0.303), (0.478, 0.296),
        (0.484, 0.298), (0.495, 0.347), (0.5095, 0.351)]
lens += [(x, 2.224 - y) for x, y in reversed(lens)]
f("lampEdge", framed(lens, [], 0.2, 0.001, 0.196))
# Cover fastening heads and a split lower shroud around the recessed worklight.
for height in (0.257, 1.966):
    panel(f, "edge", 0.488, height, 0.088, 0.074, 0.191, 0.014, 0.09, b=0.003)
    f("steel", sheet(shape(0.488, height, 0.012, 0.012, 0.004), 0.192))
    f("seal", sheet(shape(0.488, height, 0.008, 0.002), 0.193))
    for k in (-1, 1):
        f("edge", sheet(shape(0.488 + k * 0.031, height, 0.004, 0.048), 0.192))
# The end clips wrap round the passage side of the opal strip.
# The berth side exposes the diffuser right to the last screw.
for h in (0.355, 1.897):
    panel(f, "seal", 0.572, h, 0.18, 0.078, 0.214, 0.009, 0.091, b=0.003)
    panel(f, "edge", 0.56, h, 0.071, 0.074, 0.216, 0.005, 0.21, b=0.002)
    f("steel", sheet(shape(0.56, h, 0.011, 0.011, 0.004), 0.2162))
box("panel_map_dark", (-0.532, 1.24, 0.211), (0.205, 2.48, 0.401))
for c in (-0.018, 0.668):
    f = face((c, 0, 0), NX)
    panel(f, "panel_map_dark", 0, 1.162, 0.708, 2.29, 0.005, 0.024, -0.317, b=0)
    panel(f, "panel_map", 0, 2.031, 0.683, 0.601, 0.017, 0.017, 0, 0.008)
    panel(f, "seal", 0, 1.76, 0.174, 0.077, 0.031, 0.024, 0.014)
    # The second inspection window is offset towards its outer jamb.
    tray = -0.052 if c > 0.3 else -0.002
    f = face((c - tray, 0.047 if c > 0.3 else 0.012, 0.012), NX)
    panel(f, "seal", 0, 1.372, 0.564, 0.607, 0.033, 0.016, -0.019)
    f("cloth_map_fold", sheet(shape(0, 1.371, 0.524, 0.569), 0.035))
    # Three narrow ventilator slots over the driver.
    for row in range(3):
        for sign in (-1, 1):
            f("seal", sheet(shape(sign * 0.221, 1.819 + 0.02 * row, 0.123, 0.008), 0.0173))
    # Raised sill across the top of the lens tray.
    panel(f, "seal", 0, 1.684, 0.553, 0.019, 0.05, 0.006, 0.026, b=0)
    # Cells are printed behind a continuous opal sheet.
    f("lampSatin" if c > 0.3 else "lampLocker", sheet(shape(0, 1.375, 0.477, 0.536, 0.01), 0.0353))
    for side in (-1, 1):
        # Machined aluminium returns, two leaf springs and captive screws.
        f("edge", sheet(rect(side * 0.253 - 0.003, 1.126, side * 0.253 + 0.003, 1.628), 0.038))
        for y in (1.165, 1.574):
            panel(f, "pipe", side * 0.259, y, 0.022, 0.041, 0.048, 0.004, 0.032, b=0)
            f("steel", sheet(shape(side * 0.259, y, 0.011, 0.011, 0.002), 0.0483))
    # Quarter-turn latch and narrow witness mark on the upper bins.
    for side in (-1, 1):
        for y in (1.112, 1.631):
            f("steel", sheet(shape(side * 0.28, y, 0.012, 0.012, 0.003), 0.0335))
        f("edge", sheet(rect(side * 0.103 - 0.011, 1.717, side * 0.103 + 0.011, 1.77), 0.032))
    # Two captive screws on the pull and the recessed keeper along the lens sill.
    for side in (-1, 1):
        f("steel", sheet(shape(side * 0.064, 1.746, 0.008, 0.008, 0.002), 0.076))
        panel(f, "edge", side * 0.201, 1.685, 0.057, 0.031, 0.055, 0.005, 0.031, b=0)
    panel(f, "seal", 0, 1.745, 0.159, 0.071, 0.074, 0.012, -0.011, b=0)
    f("edge", sheet(rect(-0.04, 1.741, 0.04, 1.748), 0.075))
    f("steel", ring(shape(0, 1.371, 0.581, 0.638, 0.025, 2), 0.007, 0.0332))
    for s in (-1, 1):
        f = face((c - tray, 0.047 if c > 0.3 else 0.012, 0.012), NX)
        for t in (-1, 1):
            f("pipe", sheet(shape(s * 0.264, 1.371 + t * 0.286, 0.015, 0.015, 0.004), 0.0334))
        f = face((c, 0, 0), NX)
        panel(f, "edge", s * 0.333 - 0.059, 0.551, 0.054, 1.042, 0.11, 0.018, -0.058)
        for i in range(17):
            y = 0.047 + i * 0.058
            f(
                "amber",
                sheet(
                    [
                        (s * 0.333 - 0.059 + x, y + s * x * 0.52 + dy)
                        for x, dy in [(-0.026, 0), (0.026, 0), (0.026, 0.022), (-0.026, 0.022)]
                    ],
                    0.112,
                ),
            )
    # Load tabs at the two ends of the warning channels and slotted heads.
    for s in (-1, 1):
        upright = s * 0.333 - 0.059
        for y in (0.027, 1.055):
            panel(f, "seal", upright, y, 0.063, 0.031, 0.115, 0.006, 0.105, b=0)
            f("steel", sheet(shape(upright, y, 0.012, 0.012, 0.003), 0.116))
            f("seal", sheet(rect(upright - 0.004, y - 0.001, upright + 0.004, y + 0.001), 0.117))
    box("seal", (c, 0.067, -0.139), (0.581, 0.134, 0.349), 0.008)
    chair = "seat_1" if c < 0.3 else "seat_2"
    model.node(chair)
    f = face((c, 0, 0), NX, Y, chair)
    panel(f, "cloth_map_fabric", 0, 0.608, 0.45, 0.949, 0.21, 0.083, 0.05, 0.015, 3)
    panel(f, "cloth_map_pad", 0, 1.02, 0.244, 0.186, 0.218, 0.076, 0.08, 0.025, 3)
    panel(f, "cloth_map_cushion", 0, 0.94, 0.461, 0.069, 0.285, 0.032, 0.175, 0.014, 2)
    # Rolled head pad, folded back plate and docking hooks.
    panel(f, "cloth_map_fabric", 0, 1.054, 0.237, 0.183, 0.224, 0.067, 0.165, 0.019, 3)
    for i in range(3):
        panel(f, "cloth_map_fold", 0, 1.011 + 0.035 * i, 0.169, 0.009, 0.226, 0.004, 0.215, 0)
    # Padded welts climb diagonally around the folded head cushion.
    for j in range(3):
        binding("cloth_map_fold", [(c - 0.093, 0.999 + j * 0.039, -0.225),
                      (c - 0.02, 1.034 + j * 0.038, -0.225),
                      (c + 0.085, 1.059 + j * 0.035, -0.225)], 0.009, chair, NZ)
    for side in (-1, 1):
        a = side * 0.188
        panel(f, "cloth_map_fabric", a, 0.627, 0.098, 0.541, 0.276, 0.038, 0.202, 0.016, 2)
        panel(f, "cloth_map_pad", side * 0.135, 0.835, 0.063, 0.204, 0.281, 0.019, 0.243, 0.009, 2)
        panel(f, "cloth_map_tape", side * 0.12, 0.475, 0.169, 0.231, 0.265, 0.041, 0.203, 0.008)
        panel(f, "cloth_map_fabric", side * 0.12, 0.273, 0.153, 0.137, 0.269, 0.035, 0.201, 0.012, 3)
        for y in (0.44, 0.551):
            panel(f, "edge", side * 0.119, y, 0.126, 0.019, 0.276, 0.008, 0.263, 0.003)
        for y in (0.388, 0.831):
            f("steel", rod(0.029, 0.069, (side * 0.255, y, 0.208), "x", 24))
        f("pipe", pipe([(a, 0.721, 0.224), (a, 0.721, 0.347), (side * 0.061, 0.721, 0.347)], 0.012, 24, 0.031))
        f(
            "cloth_map_tape",
            webbing(
                [
                    (a, 0.903, 0.273),
                    (a, 0.720, 0.29),
                    (side * 0.093, 0.651, 0.31),
                    (side * 0.119, 0.51, 0.289),
                    (side * 0.135, 0.289, 0.271),
                ],
                0.019,
                0.005,
            ),
        )
        panel(f, "steel", side * 0.068, 0.734, 0.062, 0.054, 0.349, 0.009, 0.297, 0.005)
        panel(f, "seal", side * 0.068, 0.734, 0.045, 0.029, 0.351, 0.004, 0.349, 0.001)
        # Shoulder webbing and the seam of the folded thigh guard.
        f(
            "cloth_map_tape",
            webbing(
                [(side * 0.184, 0.927, 0.298), (side * 0.151, 0.851, 0.309), (side * 0.109, 0.837, 0.306)],
                0.02,
                0.005,
            ),
        )
        f("seal", sheet(shape(side * 0.133, 0.37, 0.13, 0.021, 0.006), 0.2655))
        panel(f, "cloth_map_pad", side * 0.179, 0.946, 0.072, 0.057, 0.302, 0.013, 0.235, 0.011, 1)
    panel(f, "cloth_map_fold", 0, 0.79, 0.141, 0.156, 0.27, 0.025, 0.231, 0.006)
    panel(f, "cloth_map_tape", 0, 0.835, 0.384, 0.032, 0.301, 0.012, 0.264, b=0)
    panel(f, "steel", 0, 0.79, 0.076, 0.049, 0.311, 0.012, 0.274)
    # Folded webbing passes over the crosspiece and back under the buckle.
    for sign in (-1, 1):
        for lane in (0.063, 0.128):
            panel(f, "cloth_map_cushion", sign * lane, 0.877, 0.037, 0.123, 0.339, 0.009, 0.261, b=0, n=2)
            f("cloth_map_fold", sheet(rect(sign * lane - 0.015, 0.846, sign * lane - 0.012, 0.909), 0.34))
            f("cloth_map_tape", sheet(rect(sign * lane - 0.013, 0.816, sign * lane + 0.013, 0.83), 0.34))
            f("steel", sheet(shape(sign * lane, 0.923, 0.011, 0.011, 0.003), 0.341))
    pin = face((c + 0.039, 2.339, -0.193), X, Z)
    lamp(pin, "lampWhite", 0, 0, 0.057, 0.067, 0.031, 0.024)
    box("panel_map_dark", (c + 0.039, 2.404, -0.193), (0.136, 0.156, 0.176), 0.012)
    pin("edge", ring(shape(0, 0, 0.113, 0.147, 0.022), 0.006, 0.0132))
    # Hinge rails carry the folded seats down onto the bedplate.
    for side in (-1, 1):
        panel(f, "edge", side * 0.258, 0.507, 0.058, 0.732, 0.198, 0.02, 0.054, 0.005)
    # Shoulder straps, stitched harness web, release pivots and their hydraulic tails.
    f = face((c, 0, 0), NX, Y, chair)
    for side in (-1, 1):
        f("cloth_map_fold", webbing([(side * x, y, d) for x, y, d in
                        [(0.079, 0.866, 0.281), (0.155, 0.821, 0.314),
                         (0.184, 0.72, 0.312), (0.176, 0.576, 0.291),
                         (0.134, 0.39, 0.285), (0.121, 0.279, 0.265)]], 0.012, 0.004))
        f("steel", rod(0.031, 0.065, (0.146 * side, 0.714, 0.313), "z", 24))
        f("seal", rod(0.018, 0.015, (0.146 * side, 0.714, 0.345), "z", 24))
        f("edge", ring(shape(side * 0.12, 0.473, 0.147, 0.209, 0.029, 1), 0.006, 0.267))
        f("cloth_map_fold", ring(shape(side * 0.12, 0.273, 0.139, 0.117, 0.03, 1), 0.007, 0.27))
        for y in (0.396, 0.546, 0.621):
            panel(f, "edge", side * 0.126, y, 0.09, 0.014, 0.294, 0.006, 0.26, b=0)
        f("cloth_map_tape", webbing([(side * 0.181, 0.96, 0.298), (side * 0.102, 0.902, 0.314),
                        (side * 0.124, 0.848, 0.295)], 0.024, 0.006))
        f("pipe", rod(0.01, 0.013, (side * 0.161, 0.934, 0.309), "z", 24))
    f("cloth_map_fold", ring(shape(0, 1.054, 0.211, 0.158, 0.046, 4), 0.006, 0.226))
    f("cloth_map_tape", ring(shape(0, 0.936, 0.429, 0.062, 0.024, 2), 0.005, 0.288))
# Stainless collars where the worklight plugs into its moulding.
strip = face((0.02, 0, 0.151), NX, (-0.031, 1, 0.003))
for y in (0.303, 1.945):
    panel(strip, "edge", 0.488, y, 0.074, 0.031, 0.203, 0.009, 0.19, b=0)
    for sign in (-1, 1):
        strip("pipe", sheet(shape(0.488 + sign * 0.027, y, 0.008, 0.008), 0.204))
# Berth joinery, clear of the rear work light.
POST = -0.472
for z in (-3.038, -0.759):
    box("edge", (POST - 0.093 if z < -2 else POST - 0.011, 1.224, z), (0.206, 2.448, 0.136), 0.016)
for y in (0.634, 1.651, 2.399):
    box("steel", (-0.993, y + (-0.009 if y == 1.651 else 0), -1.8175), (1.116, 0.123, 2.118), 0.013)
    box("edge", (-0.462, y - (0.016 if y < 1 else 0.031), -1.8175), (0.056, 0.136, 2.119), 0.011)
    box("seal", (-0.447, y - (0.058 if y < 1 else 0.089), -1.8175), (0.04, 0.013, 1.962), 0)
    if y == 1.651:
        # Front return closes the gap above the lower berth and hides the slide.
        box("edge", (-0.418, 1.642, -1.8175), (0.039, 0.11, 2.117), 0.009)
        box("cloth_map_fold", (-0.422, 1.564, -1.8175), (0.023, 0.048, 2.103), 0.005)
        box("pipe", (-0.399, 1.686, -1.8175), (0.008, 0.006, 2.08))
    if y < 2:
        y += 0.004 if y < 1 else -0.093
        # Rounded toe return fits the notch at the head of each post.
        box("edge", (-0.524, y - 0.023, -2.917), (0.122, 0.121, 0.184), 0.027)
        # Bedding follows a common datum in both berths.
        box("cloth_map_fold", (-0.477, y + 0.041, -1.912), (0.038, 0.029, 1.886), 0)
        box("edge", (-1.27, y + 0.291, -0.804), (0.481, 0.496, 0.042), 0.018)
        box("cloth_map_fabric", (-0.981, y + 0.075, -1.8175), (0.955, 0.133, 2.008), 0.035)
        # Raised piping on the fitted sheet, deck brackets and lipped bunk rail.
        # A shallow quilt joins the blanket and pillow to the upper foam pad.
        if y > 1:
            box("cloth_map_fabric", (-0.981, y + 0.149, -1.8175), (0.934, 0.045, 1.993), 0.02)
        for rise in (0.076, 0.12):
            binding("cloth_map_pad", [(-0.516, y + rise, -2.738), (-0.502, y + rise, -2.698),
                         (-0.502, y + rise, -0.901), (-0.536, y + rise, -0.862)], 0.005, normal=X)
        for z in (-2.823, -0.859):
            box("panel_map_light", (-0.436, y, z), (0.013, 0.086, 0.061), 0.009)
            for h in (-0.027, 0.027):
                add("steel", rod(0.009, 0.008, (-0.426, y + h, z), "x", 6))
        # Inboard reveal with paired slots on the upright.
        box("edge", (-0.366, y + 0.179, -0.789), (0.031, 0.426, 0.075), 0.009)
        channel = face((-0.3505, y, -0.789), Z)
        for notch in (0.018, 0.264):
            channel("seal", sheet(rect(-0.034, notch, 0.034, notch + 0.007), 0.0004))
        # Snap tabs and recessed screw heads on the vertical extrusion.
        for offset in (0.171, 0.317):
            channel("seal", sheet(rect(-0.03, offset, 0.03, offset + 0.007), 0.0004))
        # Two pressed seams and a fastening line in the berth fascia.
        rail = face((-0.431, y, -1.82), Z)
        for line in (-0.054, 0.04):
            rail("edge", sheet(rect(-0.98, line, 0.98, line + 0.004), 0.004))
        for hole in range(9):
            rail("steel", sheet(shape(-0.86 + hole * 0.215, -0.035, 0.009, 0.009, 0.003), 0.005))
        box("pipe", (-0.439, y + (0.047 if y < 1 else 0.132), -1.82), (0.012, 0.012, 1.999), 0.003)
        # Gather the pillowcase and compress the end seams.
        pillow = kit.ball(0.112, at=(-0.946, y + (0.124 if y < 1 else 0.229), -1.128),
                          segments=24, rings=7, squash=(2.74, 0.65, 2.17))
        for v in pillow.verts:
            x, _, z = v.co
            # Broaden the stuffed corners and pucker the seam at the headboard.
            v.co.x += 0.068 * math.tanh(24*(x + 0.946))
            v.co.y += 0.021 * math.tanh(85*(v.co.y - y - 0.137))
            v.co.y += 0.011 * math.sin(36*x + 11*z) * math.cos(17*z)
            v.co.z += 0.016 * math.sin(56*x) * math.exp(-60*(z + 1.27)**2)
        # Rounded pillow and rolled, strapped blanket. The ripples run across the cloth.
        add("cloth_map_cushion", pillow)
        for i in range(2):
            mat = "cloth_map_fold" if i == 0 else "cloth_map_fabric"
            profile = [(0.071, -0.422), (0.071, -0.4)]
            for j in range(6):
                profile.append((0.061 + 0.009 * math.sin(j * 2.198 + i), -0.38 + 0.76 * j / 5))
            profile.append((0.062, 0.419))
            roll = kit.lathe([(0, -0.422)] + profile + [(0, 0.419)], 24)
            # Cloth settles into a flattened ellipse, pinched at each strap.
            for v in roll.verts:
                x, t, h = v.co
                dent = min(abs(t - 0.241), abs(t + 0.272))
                v.co.x *= 1.5 - 0.31 * math.exp(-950 * dent**2)
                v.co.z = h * 0.61 + 0.009 * math.sin(24*t + 35*x)
            add(mat, kit.move(kit.turn(roll, "z", 90), -1.028, y + (0.093 if y < 1 else 0.088) + i * 0.013, -2.534 + i * 0.032))
        for x in (-1.269, -0.756):
            # Conform the dark wrap to the two offset rolls.
            wrap = kit.lathe([(0.062, -0.037), (0.069, -0.033), (0.069, 0.033), (0.062, 0.037)], 24)
            kit.scale(wrap, 1.51, 1, 1.29)
            add("cloth_map_tape", kit.move(kit.turn(wrap, "z", 90), x, y + (0.105 if y < 1 else 0.099), -2.513))
        # Fold the loose duvet back at the foot, over the restraint.
        cloth = kit.box(0.767, 0.065, 0.437, bevel=0.015)
        for v in cloth.verts:
            x, t, h = v.co
            v.co.y += 0.009 * math.sin(25*x + 5*h) + 0.005 * math.cos(33*h + 18*x)
        add("cloth_map_fabric", kit.move(cloth, -0.94, y + (0.137 if y < 1 else 0.132), -2.238))
        # The quilt is stitched through its turned edge at the foot.
        for line in (-2.43, -2.401):
            seam = []
            for j in range(7):
                x = -0.365 + j * 0.122
                ripple = 0.009 * math.sin(25*x + 0.16) + 0.005 * math.cos(1.056 + 18*x)
                seam.append((x - 0.94, y + (0.17 if y < 1 else 0.165) + ripple, line))
            binding("cloth_map_pad", seam, 0.003)
        for x in (-1.21, -1.024, -0.674):
            binding("cloth_map_pad", [(x, y + 0.152, -2.45), (x + 0.017, y + 0.157, -2.37),
                         (x - 0.022, y + 0.15, -2.26)], 0.005)
        # Twin rows of short ties set off the duvet from the softer pad.
        for row in range(7):
            u = -2.578 + row * 0.271
            for offset in (-0.71, -1.239):
                face((offset, y + 0.144, u), NX, Z)("cloth_map_tape", sheet(rect(-0.017, -0.005, 0.017, 0.005)))
        for j in range(6):
            box("cloth_map_fabric", (-1.49, y + 0.484, -0.952 - j * 0.353), (0.045, 0.818, 0.34), 0.015)
        box("cloth_map_fold", (-0.969, y + 0.108, -1.084), (0.79, 0.015, 0.54), 0.005)
        for j in range(3):
            binding(
                "cloth_map_pad",
                [
                    (-1.22, y + 0.116, -1.302 + j * 0.047),
                    (-0.938, y + 0.116, -1.316 + j * 0.05),
                    (-0.631, y + 0.116, -1.3 + j * 0.048),
                ],
                0.007,
            )
# Aluminium rub strips and lock tongues on the lamp-side jamb.
post_face = face((-0.38, 0, -0.759), Z)
for sign in (-1, 1):
    post_face("steel", sheet(rect(sign * 0.049 - 0.004, 0.08, sign * 0.049 + 0.004, 2.38), 0.002))
for h in (0.556, 1.492, 2.331):
    panel(post_face, "seal", 0, h, 0.082, 0.041, 0.008, 0.007, 0.001, b=0)
    post_face("pipe", sheet(rect(-0.026, h - 0.004, 0.026, h + 0.004), 0.009))
box("panel_map_dark", (-1, 0.357, -1.818), (1.072, 0.611, 2.104), 0.01)
# Two under-tray service covers with recessed pulls and ribbed vents.
skirts = face((-0.464, 0, -1.818), Z)
for side in (-1, 1):
    u = 0.49 * side
    panel(skirts, "panel_map", u, 0.322, 0.963, 0.442, 0.016, 0.027, -0.003)
    panel(skirts, "seal", u, 0.464, 0.214, 0.046, 0.023, 0.014, 0.014, b=0)
    skirts("edge", sheet(rect(u - 0.079, 0.467, u + 0.079, 0.477), 0.0232))
    for j in range(6):
        v = 0.173 + 0.019 * j
        skirts("seal", sheet(rect(u - 0.234, v, u + 0.234, v + 0.007), 0.0162))


# A chamfered table across the eye line of 41. Kit turns around the origin.
def desk(m, w, h, d, y):
    top = kit.turn(kit.box(w, h, d, bevel=0.012), "y", -39)
    add(m, kit.move(top, 0.848, y, -3.107))


desk("panel_map_light", 0.967, 0.042, 0.471, 0.701)
box("panel_map_dark", (0.848, 0.337, -3.107), (0.115, 0.674, 0.143), 0.012)
for y in (0.104, 0.631):
    box("edge", (0.848, y, -3.107), (0.157, 0.048, 0.185), 0.008)
desk("seal", 0.86, 0.029, 0.401, 0.665)
box("steel", (0.848, 0.042, -3.107), (0.478, 0.084, 0.362), 0.015)
# Reflective top with a rim and a shallow mess bowl.
add(
    "edge",
    kit.move(
        kit.lathe(
            [(0, 0), (0.096, 0), (0.099, 0.008), (0.105, 0.043), (0.105, 0.047), (0.103, 0.05), (0.099, 0.049), (0.09, 0.012), (0, 0.011)], 28
        ),
        0.748,
        0.722,
        -3.037,
    ),
)
add("red", rod(0.094, 0.024, (0.748, 0.748, -3.037), "y", 24))
for k in range(4):
    theta = k * 2.4
    radius = 0.078 * math.sqrt(k / 4)
    add(
        "amber" if k % 3 else "red",
        kit.ball(
            0.017,
            at=(0.748 + radius * math.cos(theta), 0.756 + 0.003 * math.cos(theta * 3), -3.037 + radius * math.sin(theta)),
            segments=24,
            rings=3,
            squash=(1 + 0.24 * math.cos(theta), 0.86, 1 + 0.19 * math.sin(theta)),
        ),
    )
box("steel", (-1.282, 0.737, -3.21), (0.681, 0.045, 0.657), 0.015)
box("edge", (-1.474, 0.355, -3.326), (0.098, 0.721, 0.519), 0.012)
# Rolled lip, recessed mat and captive corner fasteners around the serving shelf.
box("edge", (-0.945, 0.726, -3.21), (0.027, 0.065, 0.634), 0.009)
shelf = face((-1.282, 0.7595, -3.21), NX, Z)
shelf("seal", ring(shape(0, 0, 0.61, 0.59, 0.029), 0.006, 0.0004))
for sx in (-0.286, 0.286):
    for sz in (-0.272, 0.272):
        shelf("edge", sheet(shape(sx, sz, 0.018, 0.018, 0.005), 0.0008))
        shelf("seal", sheet(shape(sx, sz, 0.011, 0.002), 0.0011))
origin = (0, 0, 0)


counts = model.finish()
print("TRIANGLES", sum(counts.values()), counts, flush=True)
for obj in model.made.values():
    data = obj.data.color_attributes["shade"].data
    lit = [m.name.startswith(("lamp", "screen")) for m in obj.data.materials]
    for poly in obj.data.polygons:
        for k in poly.loop_indices:
            s = 1.0 if lit[poly.material_index] else min(1, 0.315 + 0.685 * data[k].color[0])
            # Restrict the lower bounce level to the cabin and its inner door face.
            x, depth, height = obj.data.vertices[obj.data.loops[k].vertex_index].co
            if x > 1.50 and -CZ - BACK <= depth <= -CZ - FRONT and not lit[poly.material_index]:
                if obj.name.startswith("seat_") or (depth < -CZ + 0.43 and height < 1.12):
                    s *= 0.32
                elif height < 0.025:
                    s = min(1.0, 1.17 * s)
                else:
                    s *= 0.9
                if depth < -CZ + 0.43 and height > 1.69:
                    s *= 0.2
                if obj.name.startswith("seat_") and height > 0.865:
                    s *= 1.22
                if x > -CX + 0.33 and 0.68 < height < 0.82 and depth > -CZ + 2.52:
                    s *= 0.012
                if x < -CX - 0.28 and height > 0.16:
                    s = min(1.0, 1.43 * s)
                if x < -CX - 0.28 and 1.44 < height < 1.65:
                    s = min(1.0, 1.42 * s)
            elif obj.name == "ladder" and not lit[poly.material_index] and 0.12 < height < 2.20:
                s *= 0.13
            elif not lit[poly.material_index] and x < 1.41 and -3.15 < depth < -1.0 and abs(x) > 1.23:
                s *= 0.45
            if obj.data.materials[poly.material_index].name == "sign_map":
                s = 0.28 if obj.name == "cabins" and 1.64 < height < 1.80 else 1.0
            # Side liners receive the indirect floor bounce between fixtures.
            if obj.name == "cabins" and 1.47 < x < 5 and -10.12 < depth < -5.89 and height > 0.08:
                if obj.data.materials[poly.material_index].name == "panel_map":
                    s = 0.43 + 0.57 * s
            if obj.data.materials[poly.material_index].name == "liner_map":
                s = 0.75 + 0.25 * s
            data[k].color = (s, s, s, 1)

for name, m in model.mats.items():
    tree = m.node_tree
    bs = next(x for x in tree.nodes if x.type == "BSDF_PRINCIPLED")
    links = tree.links
    color = bs.inputs["Base Color"]
    if name.startswith("lamp"):
        bs.inputs["Emission Color"].default_value = color.default_value
        if name in ("lampLocker", "lampSatin"):
            # Frosted plastic with light supplied from behind the screens.
            # Keep the diffuser emission independent of the room reflections.
            tex = tree.nodes.new("ShaderNodeTexImage")
            tex.image = bpy.data.images.load(os.path.join(HERE, "cabins-" + name + ".jpg"))
            links.new(tex.outputs[0], bs.inputs["Emission Color"])
            color.default_value = (0.052, 0.069, 0.072, 1)
            bs.inputs["Specular IOR Level"].default_value = 0.05
        bs.inputs["Emission Strength"].default_value = (
            {"lampLocker": 0.88, "lampSatin": 1.03,
             "lampLens": 1.24, "lampCyan": 1.81, "lampDeck": 1.79}.get(name, 1.11)
        )
    if "_map" in name:
        tile_name = name.split("_")[0]
        for kind in ("color", "normal"):
            tex = tree.nodes.new("ShaderNodeTexImage")
            tex.image = bpy.data.images.load(
                os.path.join(HERE, "cabins-" + tile_name + "-" + kind + ".jpg"), check_existing=True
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
        if not name.startswith("lamp"):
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
        if m == "liner_map":
            # Unroll the return along its folded section. Long wall panels
            # take one pressing per replaceable skin irrespective of height.
            for k in p.loop_indices:
                x, y, h = obj.data.vertices[obj.data.loops[k].vertex_index].co
                if abs(x) < 1.28:
                    rib = min(RIBS, key=lambda z: abs(z+y))
                    u = 858 + (-y-rib-0.0865)*1000
                    v = 512 + (h-0.343)*1970
                else:
                    run = -(x + CX) if y > -CZ + 1 else x + CX
                    offset = run - LEFT - 0.344
                    u = 356 + (offset - round(offset / 0.69)*0.69)*1000
                    lo, hi = (0.012,0.809) if p.center.z < 0.816 else ((0.822,1.717) if p.center.z < 1.724 else (1.730,2.468))
                    v = 62 + (h-lo)*900/(hi-lo)
                uv[k].uv = (u/1024, v/1024)
        if m == "kick_map":
            points = [obj.data.vertices[obj.data.loops[k].vertex_index].co for k in p.loop_indices]
            # Project in metres before normalising to a single atlas field.
            # Each triangle uses its parent pressing's datum, not its own bounds.
            mid = p.center
            if abs(p.normal.y) > 0.95:
                centre, width, height = 1.317, 0.258, 0.126
                slope, axis = 1.0, 0
            else:
                axis = 1
                slope = 0.707 if -11.45 < mid.y < -0.994 else 0.76
                if slope == 0.707:
                    bay = min(BAY_Z, key=lambda z: abs(z + mid.y))
                    i = BAY_Z.index(bay)
                    outer = (RIBS[i+1] - RIBS[i] - 0.153) / 2
                    centre = bay + math.copysign((outer + 0.55) / 2, -mid.y - bay)
                    width, height = outer - 0.595, 0.401
                else:
                    first = mid.y > -1
                    centre = 0.497 if first else (11.45 + END) / 2
                    width, height = (0.994 if first else END - 11.45) - 0.055, 0.384
            for k, v in zip(p.loop_indices, points):
                uv[k].uv = ((abs(v[axis]) - centre) / width + 0.5, (v.z - 0.076) / height + 0.5
                            if not axis else (v.z - (0.148 if slope == 0.707 else 0.141)
                                              + (0.032 if slope == 0.707 else 0.026) * (1 - slope*slope)**0.5) / slope / height + 0.5)
        if m == "sign_map":
            # Socket screws share one die on a spare strip of the sign atlas.
            # Recover local offsets from the vertical and transverse axes.
            points = [obj.data.vertices[obj.data.loops[k].vertex_index].co for k in p.loop_indices]
            # The 13 mm drive stamps repeat on sockets, arch straps and vents.
            span = max(v.z for v in points) - min(v.z for v in points)
            if abs(span - 0.013) < 1e-5:
                axis = 0 if abs(p.normal.y) > 0.9 else 1
                for k in p.loop_indices:
                    v = obj.data.vertices[obj.data.loops[k].vertex_index].co
                    uv[k].uv = ((128 + (v[axis] - p.center[axis]) * 4000) / 1024,
                                (992 + (v.z - p.center.z) * 4000) / 1024)
                continue
            if obj.name == "cabins":
                stamp = 625 if p.center.y > -5 else 856
                tag = 1.19 if p.center.x > 0 else -1.21
                for k, v in zip(p.loop_indices, points):
                    uv[k].uv = ((stamp - (v.z-1.717)*1000)/1024,
                                (992 + (v.x-tag)*1000/3)/1024)
                continue
            slot = {"door_entry": 9, "door_end": 0}.get(obj.name)
            if slot is None:
                slot = int(obj.name.rsplit("_", 1)[1])
            for k in p.loop_indices:
                x, y, z = obj.data.vertices[obj.data.loops[k].vertex_index].co
                # Door nodes are already in world metres. Subtract the bay's
                # station and face the writing outwards on both passage walls.
                if slot in (0, 9):
                    across = x if slot == 9 else -x
                else:
                    station = BAY_Z[(slot - 1) % 4]
                    across = (-y - station) if slot <= 4 else (y + station)
                if 0.90 < z < 1.104:
                    # Reverse C3 uses the opposite local right vector and
                    # an offset to leave room for the red identity marker.
                    offset = (REAR_PAD - across if slot == 3 and x > 1.50
                              else across + FRONT_PAD)
                    assert abs(offset) <= 0.05701, (obj.name, x, y, offset)
                    uv[k].uv = ((392 - (z - 1.003) * 1000) / 1024,
                                (992 + offset * 500) / 1024)
                    continue
                if z > 1.3:
                    px, py = 256 + across * 1000, (96 if slot == 3 else 125) + (z - 1.492) * 1000
                else:
                    px, py = 96 + (across - 0.177) * 1000, 34 + (z - 1.207) * 1000
                uv[k].uv = ((px + 512 * (slot % 2)) / 1024, (py + 192 * (slot // 2)) / 1024)
        if m in ("lampLocker", "lampSatin"):
            centre = -CX + (0.720 if m == "lampSatin" else -0.016)
            for k in p.loop_indices:
                x, _, h = obj.data.vertices[obj.data.loops[k].vertex_index].co
                uv[k].uv = ((x - centre) / 0.477 + 0.5, (h - (1.417 if m == "lampSatin" else 1.372)) / 0.536 + 0.5)
        if m in ("deck_map", "plate_map") or m.startswith("cloth_map"):
            for k in p.loop_indices:
                uv[k].uv *= 3.125
if not ARGS or "export" in ARGS:
    write_room()
    os.makedirs(SCRATCH, exist_ok=True)
    # Integration manifest, in the exported axes. One row per luminous surface.
    with open(os.path.join(SCRATCH, "fixtures.csv"), "w") as fp:
        print("material,node,x,y,z,span_x,span_y,span_z,srgb,strength", file=fp)
        for label, node, centre, span in fixtures:
            bs = next(n for n in model.mats[label].node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            print(
                label,
                node,
                *[f"{a:.4f}" for a in (*centre, *span)],
                "#" + paints[label],
                bs.inputs["Emission Strength"].default_value,
                sep=",",
                file=fp,
            )

CAM = {
    "42": (0.707, 0.541, 0.224, -0.08651, 0.17733, 0.02342, 1230.39),
    "40": (CX - 1.539, 1.275, CZ - 5.04, 0.63583, -0.0106, -0.01615, 1669.56),
    "41": (CX + 1.817, 1.486, CZ - 4.791, -0.43443, -0.0954, -0.0322, 1636.75),
}
STILL = {"42": "42-corridor-ladder-end", "40": "40-crew-cabin-lockers-door", "41": "41-bunks"}


def B(p):
    x, y, z = p
    return Vector((-x, -z, y))


def shoot(r):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    # The three cutaways see several bays at once.
    if hasattr(scene.eevee, "shadow_pool_size"):
        scene.eevee.shadow_pool_size = "1024"
    scene.eevee.taa_render_samples = 12 if "export" in ARGS else 4
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 900
    scene.render.resolution_percentage = 100
    scene.world = bpy.data.worlds.new("slate")
    if not scene.world.node_tree:
        scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.004, 0.009, 0.016, 1)
    for name, m in model.mats.items():
        tree = m.node_tree
        bs = next(x for x in tree.nodes if x.type == "BSDF_PRINCIPLED")
        col = bs.inputs["Base Color"]
        if not name.startswith("lamp"):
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

    spill((-1.09, 1.77, 3.79), 9.7, 0.64, (0.07, 0.51, 1), (-1.36, 1.62, 4.89))
    spill((0.21, 1.81, 0.913), 2.6, 0.59, (0.04, 0.35, 0.8), (1.2, 1.12, 1.15))
    spill((0, 1.62, 8.05), 1.6, 0.36, (0.27, 0.97, 1), (0, 2.36, 8.49))
    # Broad secondary reflections off the floor facing each end wall.
    spill((CX + 0.87, 1.06, CZ - 0.74), 2.3, 1.14, (0.35, 0.54, 0.71), (CX + 0.87, 1.33, CZ + BACK))
    spill((CX + 0.83, 1.14, CZ - 2.54), 2.5, 1.23, (0.39, 0.56, 0.71), (CX + 0.83, 1.33, CZ + FRONT))
    spill((CX - 0.38, 1.07, CZ - 0.22), 1.35, 0.59, (0.67, 0.82, 0.86), (CX - 0.32, 0, CZ - 0.44))
    spill((CX + 0.44, 1.61, CZ - 0.29), 1.0, 0.46, (0.31, 0.86, 0.76), (CX + 0.44, 2.02, CZ))
    spill((0, 1.91, 7.62), 2.6, 0.49, (0.4, 0.96, 1), (0.05, 2.42, 8.33))
    spill((0.82, 1.05, 0.57), 3.9, 0.48, (0.09, 0.43, 0.98), (1.06, 1.2, 1.07))
    spill((0, 1.47, 11.39), 16, 0.74, (0.09, 0.49, 0.99), (0, 1.22, 12.58))
    spill((CX - 0.45, 0.32, CZ - 0.16), 1.8, 0.45, (0.42, 0.9, 0.87), (CX - 0.46, 0, CZ - 0.34))
    for z in RIBS:
        for s in [-1, 1]:
            spill((s * 0.966, 1.24, z - 0.047), 1.5, 0.21, (0.03, 0.56, 1))
        spill((0, 2.175, z - 0.1), 1.3, 0.59, (0.26, 0.63, 1), (0, 1, z - 0.42))
    for z in (*BAY_Z, 12.1):
        spill((0, 2.29, z), 3.9, 1.25, (0.17, 0.47, 1), (0, 0, z))
    spill((-0.16, 1.55, 2.08), 3.3, 0.79, (0.085, 0.42, 0.83), (-1.36, 1.4, 2.24))
    spill((0.66, 1.89, 3.05), 1.1, 0.28, (0.04, 0.66, 1), (1.22, 2.06, 3.49))
    spill((-0.42, 1.7, 8.12), 0.18, 0.38)
    spill((0.4, 1.83, 4.32), 3.9, 0.76, (0.07, 0.31, 0.71))
    spill((0, 1.83, 6.87), 6.1, 0.44, (0.16, 0.49, 0.8))
    spill((0, 1.29, 9.07), 3.4, 0.48, (0.23, 0.69, 0.91))
    spill((-0.61, 1.16, 1.152), 2.25, 0.58, (0.02, 0.42, 0.89))
    spill((-1.014, 0.196, 3.17), 1.91, 0.55)
    spill((-1.08, 2.14, 3.15), 2.4, 0.35, (0.02, 0.57, 1))
    spill((0, 0.21, 4.77), 0.85, 0.65, (0.23, 0.69, 1), (0, 0, 4.77))
    spill((0, 0.15, 7.83), 0.68, 0.49, (0.12, 0.75, 1), (0, 0, 7.89))
    spill((1.13, 0.28, 0.5), 1.8)
    for x in [0, 0.72]:
        spill((CX + x, 1.47, CZ - 0.15), 4.03, 0.49, (0.74, 0.98, 0.94), (CX + x, 0.68, CZ - 0.56))
        spill((CX + x + 0.09, 2.23, CZ - 0.17), 0.64, 0.136, (0.55, 1, 0.86), (CX + x, 1.67, CZ + 0.03))
    spill((CX - 0.46, 1.1, CZ - 0.38), 0.14, 0.33, (0.33, 0.86, 1))
    spill((CX + 1.68, 2.26, CZ + DZ), 1.65, 0.48, (0.36, 0.62, 0.84), (CX + 0.8, 1, CZ + DZ))
    spill((CX + 0.12, 1.86, CZ - 2.79), 6.5, 1, (0.32, 0.68, 0.84))
    spill((CX - 0.25, 1.13, CZ - 2.18), 3.4, 0.68, (0.45, 0.78, 0.91), (CX - 1.38, 1.03, CZ - 1.8))
    spill((CX + 0.09, 0.861, CZ - 0.93), 1.5, 0.61, (0.31, 0.74, 0.89), (CX, 0.63, CZ))
    spill((CX + 0.84, 1.45, CZ - 2.142), 1.9, 0.6, (0.21, 0.52, 0.78), (CX + 1.79, 1, CZ - 2.11))
    spill((CX - 1.16, 1.318, CZ - 1.59), 2.26, 0.33, (0.23, 0.61, 0.73), (CX - 0.88, 0.62, CZ - 1.81))
    spill((CX + 0.25, 1.313, CZ - 2.35), 1.15, 0.38, (0.43, 0.81, 0.91), (CX + 0.52, 0.72, CZ - 3.13))
    spill((CX - 0.28, 1.17, CZ - 3.49), 3.4, 0.49, (0.45, 0.78, 0.91), (CX - 1.21, 0.687, CZ - 3.23))
    spill((0.31, 2.015, 3.34), 0.74, 0.38, (0.05, 0.43, 0.82), (1.16, 1.86, 3.53))
    spill((0, 1.95, 7.14), 1.53, 0.51, (0.11, 0.54, 0.92), (0, 2.352, 8.1))
    spill((CX + 1.53, 0.995, CZ - 2.298), 0.61, 0.49, (0.51, 0.6, 0.69))
    spill((CX - 0.417, 1.55, CZ - 2.86), 0.37, 0.45, (0.21, 0.6, 0.73), (CX - 0.968, 1.7, CZ - 2.41))
    spill((CX + 0.08, 0.76, CZ - 2.998), 0.31, 0.56, (0.66, 0.86, 1), (CX + 0.2, 0.21, CZ - 0.28))
    spill((0.51, 1.875, 3.53), 1.21, 0.52, (0.04, 0.39, 0.91))
    spill((-0.327, 1.946, 6.89), 2.9, 0.47, (0.06, 0.51, 0.94))
    spill((0.07, 1.06, 8.02), 0.63, 0.465, (0.21, 0.61, 0.84))
    spill((0.19, 0.65, 5.12), 1.6, 0.61, (0.16, 0.62, 0.93), (0, 0, 4.038))
    spill((CX + 1.03, 0.87, CZ - 3.225), 0.01, 0.61, (0.43, 0.69, 0.73), (CX + 0.388, 0.641, CZ - 3.266))
    spill((CX - 0.844, 1.04, CZ - 0.674), 0.026, 0.21, (0.28, 0.69, 0.77), (CX - 1.007, 0.83, CZ - 1.27))
    spill((CX - 0.844, 1.97, CZ - 0.674), 0.02, 0.23, (0.28, 0.69, 0.77), (CX - 1.007, 1.67, CZ - 1.27))
    spill((CX - 1.056, 1.54, CZ - 2.874), 0.61, 0.28, (0.26, 0.66, 0.76), (CX - 0.97, 1.822, CZ - 2.623))
    spill((-0.31, 1.21, 3.99), 2.8, 0.62, (0.07, 0.4, 0.8), (-1.39, 1.35, 4.11))
    spill((0, 0.51, 8.85), 2.1, 0.59, (0.17, 0.62, 0.84), (0, 0, 8.1))
    spill((0, 1.11, 11.49), 1.7, 0.83, (0.03, 0.36, 0.68), (0, 1.11, 12.54))
    spill((0.72, 1.29, 1.3), 0.87, 0.39, (0.11, 0.39, 0.82), (1.409, 1.05, 2.28))
    spill((0, 0.64, 6.49), 2.41, 0.88, (0.09, 0.48, 0.85), (0.08, 0, 6.27))
    spill((0.13, 0.66, 3.52), 1.82, 0.97, (0.13, 0.43, 0.64), (0.05, 0, 3.95))
    spill((0.07, 1.73, 7.52), 1.32, 0.49, (0.26, 0.53, 0.69), (0, 2.47, 8.45))
    spill((0, 1.04, 11.184), 1.35, 0.43, (0.14, 0.44, 0.73), (0, 1, 12.41))
    spill((CX + 0.02, 1.22, CZ - 1.48), 9, 0.65, (0.51, 0.78, 0.82), (CX + 0.22, 0.04, CZ - 1.82))
    spill((CX - 0.79, 1.93, CZ - 2.54), 4.45, 0.43, (0.26, 0.57, 0.71), (CX - 0.77, 1.63, CZ - 2.52))
    spill((CX + 0.21, 1.06, CZ - 0.75), 0.83, 0.51, (0.63, 0.91, 0.87), (CX, 0.53, CZ - 0.17))
    spill((CX + 0.49, 1.25, CZ - 1.48), 4.11, 0.85, (0.36, 0.56, 0.76), (CX + D, 1, CZ + DZ))
    spill((CX + 0.68, 1.2, CZ - 3.04), 1.3, 0.64, (0.32, 0.53, 0.82), (CX + D, 1, CZ + DZ - 0.7))
    spill((CX - 0.48, 0.48, CZ - 0.22), 0.63, 0.45, (0.41, 0.76, 0.81))
    spill((CX + 0.56, 1.25, CZ - 3.07), 1.2, 0.56, (0.54, 0.9, 0.93), (CX + 0.67, 0.715, CZ - 3.01))
    spill((0, 1.28, 8.05), 1.2, 0.48, (0.24, 0.86, 1), (0, 2.39, 8.42))
    spill((0, 1.2, 11.72), 7, 0.94, (0.17, 0.58, 0.97))
    spill((-0.39, 1.72, 3.03), 6, 0.92, (0.11, 0.53, 0.95))
    spill((0, 0.38, 7.25), 6.6, 0.91, (0.11, 0.62, 0.91))
    spill((0.05, 1.88, 8.09), 1.46, 0.42, (0.34, 0.69, 0.78), (0, 2.36, 8.58))
    spill((0, 1.27, 0.62), 7.6, 0.88, (0.15, 0.58, 1), (0, 1.15, 0))
    spill((-0.66, 1.71, 3.21), 7.0, 0.68, (0.03, 0.54, 0.89), (-1.17, 1.89, 3.67))
    spill((0.01, 1.4, 9.75), 5.1, 0.9, (0.09, 0.59, 0.85))
    spill((0.28, 1.94, 3.65), 7.7, 0.91, (0.09, 0.42, 0.83), (-1.09, 1.95, 3.37))
    spill((0, 0.56, 9.63), 3.5, 0.96, (0.06, 0.5, 0.94))
    for station in (1.2, 3.9, 6.45, 9.2, 11.8):
        spill((0, 1.51, station), 17, 0.96, (0.09, 0.44, 0.94))
    spill((0, 0.56, 5.5), 1.45, 1.8, (0.17, 0.62, 0.88), (0, 0, 5.5))
    spill((0.12, 0.67, 2.83), 2, 1, (0.21, 0.59, 0.88), (0, 0, 3.2))
    spill((CX + 0.38, 1.9, CZ - 0.87), 2.82, 1.45, (0.48, 0.78, 0.78), (CX + 0.38, 0, CZ - 0.98))
    spill((CX + 0.14, 1.66, CZ - 1.35), 2.3, 1.9, (0.32, 0.65, 0.78))
    spill((CX - 0.121, 1.46, CZ - 2.819), 4, 1.28, (0.38, 0.73, 0.81), (CX - 0.59, 1.23, CZ - 1.65))
    spill((CX + 0.43, 1.88, CZ - 1.05), 3.7, 1.18, (0.48, 0.78, 0.81), (CX + 0.22, 0.04, CZ - 1.35))
    spill((CX - 0.92, 0.87, CZ - 1.07), 2.1, 0.93, (0.26, 0.67, 0.72))
    spill((0.21, 0.52, 5.64), 3.75, 1.08, (0.11, 0.52, 0.89))
    spill((-0.64, 1.98, 6.03), 3.9, 0.67, (0.05, 0.59, 0.88))
    spill((CX - 0.75, 1.1, CZ - 2.59), 1.45, 0.9, (0.32, 0.67, 0.81), (CX - 0.79, 0.76, CZ - 2.45))
    spill((CX + 0.08, 1.43, CZ - 0.56), 0.83, 0.97, (0.48, 0.78, 0.74), (CX + 0.23, 0, CZ - 1.12))
    spill((CX + 0.41, 1.11, CZ - 0.96), 1.1, 0.94, (0.49, 0.77, 0.73), (CX + 0.4, 0, CZ - 1.26))
    spill((0.04, 1.3, 7.69), 2.2, 0.65, (0.36, 0.77, 0.92), (0, 2.29, 8.52))
    spill((CX + 0.38, 1.43, CZ - 0.49), 0.25, 0.51, (0.41, 0.81, 0.78), (CX + 0.48, 0.21, CZ - 0.61))
    spill((CX + 1.24, 1.61, CZ - 0.76), 0.73, 0.7, (0.4, 0.58, 0.82), (CX + 1.84, 1.27, CZ - 1.52))
    spill((-1.06, 1.85, 3.275), 0.35, 0.52, (0.03, 0.58, 1), (-1.34, 1.43, 2.91))
    spill((0.67, 1.8, 3.38), 2.1, 0.47, (0.03, 0.62, 1), (1.34, 1.34, 4.77))
    spill((CX + 0.92, 1.74, CZ - 0.93), 3.7, 0.75, (0.22, 0.46, 0.76), (CX + 1.85, 1.05, CZ - 2.38))
    spill((CX - 0.368, 1.3, CZ - 0.83), 2.9, 0.57, (0.26, 0.67, 0.78), (CX - 0.49, 1.22, CZ - 0.696))
    spill((0.017, 0.77, 6.97), 2.35, 1.18, (0.16, 0.68, 0.92), (0.02, 0, 7.75))
    spill((CX + 0.26, 1.52, CZ - 2.36), 4, 1.25, (0.37, 0.53, 0.68), (CX + D, 1.21, CZ + DZ))
    spill((CX - 0.164, 1.51, CZ - 1.47), 3, 0.66, (0.33, 0.62, 0.79), (CX - 0.53, 1.55, CZ - 1.79))
    spill((-0.855, 0.455, 8.61), 2.8, 0.46, (0.18, 0.63, 0.99))
    spill((-0.88, 1.761, 8.36), 4.8, 0.54, (0.08, 0.54, 0.97))
    spill((CX - 0.32, 0.54, CZ - 0.26), 0.43, 0.48, (0.46, 0.91, 0.91), (CX - 0.53, 0, CZ - 0.31))
    spill((CX + 0.701, 1.056, CZ - 2.82), 2.4, 1.3, (0.44, 0.67, 0.95), (CX + D, 1.3, CZ + DZ))
    spill((-0.841, 1.957, 8.4), 3.3, 0.35, (0.03, 0.45, 1), (-1.34, 1.45, 9.21))
    spill((0, 1.52, 8.12), 1.85, 0.82, (0.19, 0.87, 0.95), (0, 2.28, 8.33))
    spill((0.12, 1.75, 7.56), 4.2, 0.32, (0.14, 0.71, 0.93), (-0.49, 2.26, 8.26))
    spill((0, 0.35, 4.69), 1.6, 1.57, (0.14, 0.58, 0.87), (0, 0, 4.89))
    spill((CX - 0.18, 1.28, CZ - 0.68), 1.18, 0.38, (0.27, 0.69, 0.74), (CX - 0.79, 1.071, CZ - 0.77))
    spill((-0.212, 1.39, 8.32), 2.25, 0.42, (0.32, 0.9, 1), (-0.49, 2.32, 8.38))
    spill((CX + 0.15, 1.3, CZ - 0.45), 0.48, 0.64, (0.8, 0.9, 0.89), (CX - 0.11, 2.12, CZ + 0.01))
    spill((CX + 0.23, 1.67, CZ - 1.41), 3.1, 1.2, (0.36, 0.56, 0.8), (CX + D, 1.21, CZ + DZ))
    spill((CX - 0.22, 1.84, CZ - 1.86), 1.95, 0.75, (0.35, 0.65, 0.78), (CX - 0.54, 1.68, CZ - 1.86))
    spill((CX + 0.76, 1.38, CZ + DZ), 6.95, 1.6, (0.35, 0.54, 0.79), (CX + D, 1.21, CZ + DZ))
    spill((0, 1.46, 10.41), 11.2, 1.4, (0.08, 0.61, 1), (0, 1.25, END))
    spill((CX - 0.22, 1.42, CZ - 0.34), 0.42, 0.6, (0.64, 0.8, 1), (CX - 0.53, 1.21, CZ - 0.79))
    spill((-0.76, 1.23, 2.31), 2.8, 1.22, (0.12, 0.62, 0.9), (-1.37, 1.31, 2.3))
    spill((CX + 0.63, 2.37, CZ - 0.35), 1.3, 0.29, (0.31, 0.87, 0.75), (CX + 0.62, 1.81, CZ))
    spill((CX - 0.04, 1.38, CZ - 2.12), 1.18, 0.79, (0.25, 0.65, 0.8), (CX - 1.19, 1.29, CZ - 2.12))
    spill((CX + 0.06, 1.39, CZ - 1.81), 1.44, 0.62, (0.32, 0.62, 0.76), (CX - 1.11, 0.76, CZ - 2.05))
    spill((CX - 0.21, 1.18, CZ - 1.76), 1.62, 0.98, (0.26, 0.62, 0.82), (CX - 1.12, 0.72, CZ - 1.87))
    spill((0.16, 1.4, 11.33), 5.1, 1.25, (0.16, 0.65, 0.93), (0.18, 1.19, END))
    spill((CX + 0.35, 1.28, CZ - 0.73), 17, 1.18, (0.52, 0.87, 0.85), (CX + 0.41, 0, CZ - 1.25))
    spill((CX + 0.38, 1.15, CZ - 0.64), 5.6, 0.9, (0.35, 0.93, 0.91), (CX + 0.72, 0.06, CZ - 1.18))
    spill((-0.51, 1.24, 2.33), 3.4, 0.61, (0.06, 0.55, 0.98), (-1.34, 1.2, 2.49))
    spill((CX + 0.09, 1.32, CZ - 1.51), 3.2, 1.08, (0.42, 0.79, 0.85), (CX - 0.51, 1.59, CZ - 2.13))
    spill((0, 0.91, 7.12), 4.7, 1.3, (0.06, 0.52, 0.88), (0, 0, 7.51))
    spill((CX + 0.34, 0.95, CZ - 0.97), 9, 0.98, (0.31, 0.96, 0.88), (CX + 0.19, 0, CZ - 1.65))
    spill((CX - 0.15, 1.72, CZ - 1.96), 1.6, 1.15, (0.35, 0.64, 0.76), (CX - 0.45, 1.61, CZ - 2.4))
    spill((0.12, 1.8, 7.08), 2.3, 0.61, (0.04, 0.46, 0.84), (0, 2.43, 7.49))
    spill((-0.16, 1.31, 11.86), 5.1, 0.98, (0.07, 0.38, 0.65), (0, 1.1, END))
    camera = bpy.data.objects.new("eye", bpy.data.cameras.new("eye"))
    scene.collection.objects.link(camera)
    scene.camera = camera
    camera.data.sensor_fit = "VERTICAL"
    # Shelf spill hits the provision cover and the lock strip of the return.
    spill((CX - 0.91, 1.89, CZ - 3.19), 1.05, 0.47, (0.38, 0.63, 0.81),
          (CX - 1.46, 0.835, CZ - 3.23))
    for k in ("42", "41", "40"):
        cam = CAM[k]
        if k == "40":
            # Strike the foreground wall, berth and desk for this preview
            # after the berth view and the complete export.
            import bmesh as cut

            mesh = model.made["cabins"].data
            bm = cut.new()
            bm.from_mesh(mesh)
            near = [
                p
                for p in bm.faces
                if p.calc_center_median().x > -CX + 0.32
                and p.calc_center_median().y > -CZ + 0.649
                and p.calc_center_median().y < -CZ + 3.242
            ]
            # The bevels on the rotated desk extend past the top's wide faces.
            # Leave the counter across the aisle in the lower left corner.
            for p in bm.faces:
                px, py, pz = p.calc_center_median()
                if py > -CZ + 3.68 or (-CX - 1.43 < px < -CX + 0.32 and py > -CZ + 2.16 and pz < 0.9):
                    near.append(p)
                if -CX + 0.87 < px < -CX + 1.63 and -CZ + 2.85 < py < -CZ + 3.58 and 0.713 < pz < 0.775:
                    if p in near:
                        near.remove(p)
            cut.ops.delete(bm, geom=list(set(near)), context="FACES")
            bm.to_mesh(mesh)
            bm.free()
            mesh.update()
        x, y, z, yaw, pitch, roll, focal = cam
        f = Vector((math.sin(yaw) * math.cos(pitch), math.sin(pitch), math.cos(yaw) * math.cos(pitch)))
        side = Vector((math.cos(yaw), 0, -math.sin(yaw)))
        up = f.cross(side)
        a = side * math.cos(roll) - up * math.sin(roll)
        b = up * math.cos(roll) + side * math.sin(roll)
        mat = Matrix((B(a), B(b), B(-f))).transposed().to_4x4()
        mat.translation = B((x, y, z))
        def xyz(v):
            return tuple(round(q, 6) for q in (-v.x, v.y, v.z))
        print(
            "CAM",
            k,
            xyz(Vector((x, y, z))),
            xyz(Vector((x, y, z)) + f * 4),
            math.degrees(2 * math.atan(450 / focal)),
            math.degrees(roll),
        )
        camera.matrix_world = mat
        camera.data.angle_y = 2 * math.atan(450 / focal)
        camera.data.clip_start = {"42": 0.045, "40": 1.13, "41": 1.69}[k]
        scene.render.filepath = os.path.join(SCRATCH, f"round{r}-{k}.png")
        bpy.ops.render.render(write_still=True)
        still = os.path.join(SCRATCH, "../../../refs/rocinante/frames", STILL[k] + ".jpg")
        overlay(scene.render.filepath, still, os.path.join(SCRATCH, f"overlay{r}-{k}.png"))


def overlay(path, still, target):
    # Work in display space so the two encoded images have equal weight.
    def read(filename):
        img = bpy.data.images.load(filename)
        rgba = np.empty((900, 1600, 4), np.float32)
        img.pixels.foreach_get(rgba.ravel())
        bpy.data.images.remove(img)
        return rgba

    def write(filename, rgba):
        img = bpy.data.images.new("comparison", rgba.shape[1], rgba.shape[0])
        img.pixels.foreach_set(rgba.ravel())
        img.file_format = "PNG"
        img.filepath_raw = filename
        img.save()
        bpy.data.images.remove(img)

    frame = read(path)
    bright = np.maximum(frame[:, :, :3] - 0.45, 0)
    for axis, length in enumerate((900, 1600)):
        freq = np.fft.rfftfreq(length)
        spread = np.exp(-2 * (np.pi * freq * 11) ** 2)
        kernel = spread[:, None, None] if axis == 0 else spread[None, :, None]
        bright = np.fft.irfft(np.fft.rfft(bright, axis=axis) * kernel, axis=axis)
    frame[:, :, :3] += (1 - frame[:, :, :3]) * bright * 1.37
    write(path, frame)
    reference = read(still)
    write(target, (frame + reference) * 0.5)
    write(target.replace("overlay", "pair"), np.concatenate((reference, frame), axis=1))


for arg in ARGS:
    if arg.isdigit():
        shoot(arg)
