"""Rocinante treatment bay, frames 39 and 43. Kit space = game metres.
Blender --background --factory-startup --python medbay.py [-- round-number [export]]
A bare run rebuilds four tiles and packs the room. A numbered run also shoots both cameras.
"""
from pathlib import Path

import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, *[os.pardir] * 3, 'droids'))
sys.dont_write_bytecode = True
import kit                                                  # noqa: E402  (world/droids/kit.py)
from math import sin, cos, pi, radians

ROOT = Path(HERE)
RENDERS = ROOT.parents[4] / 'renders' / 'medbay'
REFS = ROOT.parents[5] / 'refs' / 'rocinante' / 'frames'
ARGS = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
EXPORT = not ARGS or 'export' in ARGS
kit.reset()

# Shared construction conventions and lettering from the ops deck.
def linear(text: str) -> tuple[float, ...]:
    """A drawn colour as Blender takes it."""
    parts = [int(text[i:i + 2], 16) / 255 for i in (1, 3, 5)]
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
        for g in bmesh.ops.triangle_fill(bm, edges=edges, use_beauty=True, use_dissolve=False, normal=(0, 0, 1))['geom']:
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


def framed(outline: list, windows: list, depth: float = 0.03, bevel: float = 0.006, foot: float = 0.0) -> bmesh.types.BMesh:
    """A slab on z = foot, its top at depth, with windows cut through it, every top edge chamfered; no back."""
    bm = bmesh.new()
    loops = [wound(outline)] + [wound(w) for w in windows]
    signs = [1] + [-1] * len(windows)
    tops = flat(bm, [inset(loop, s * bevel) for loop, s in zip(loops, signs)], depth)
    for loop, s, top in zip(loops, signs, tops):
        low = [bm.verts.new((*p, foot)) for p in loop]
        mid = [bm.verts.new((*p, depth - bevel)) for p in loop]
        for a, b in ([(low, mid), (mid, top)] if s > 0 else [(mid, low), (top, mid)]):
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
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -0.5], context='FACES')
    return bm


def rod(r: float, h: float, at: tuple = (0, 0, 0), axis: str = 'y', segments: int = 6) -> bmesh.types.BMesh:
    """A plain cylinder."""
    # Polygon end faces triangulate without a centre fan.
    bm = kit.lathe([(r, -h / 2), (r, h / 2)], segments)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary])
    bm.normal_update()
    if axis != 'y':
        kit.turn(bm, 'z' if axis == 'x' else 'x', 90)
    return kit.move(bm, *at)


def bar(a: tuple, b: tuple, w: float, h: float, up: tuple = (0, 1, 0)) -> bmesh.types.BMesh:
    """A square bar from a to b, w across and h deep along up."""
    a, b = Vector(a), Vector(b)
    f = (b - a).normalized()
    s = f.cross(Vector(up)).normalized()
    t = s.cross(f)
    lamp_link=min(a.y,b.y)>1.30 and min(a.x,b.x)>1.70
    foot_slide=max(a.x,b.x)<.7 and min(a.x,b.x)>.30
    if min(w,h)>=.018 and (lamp_link or foot_slide):
        # Milled links with broken longitudinal edges and flat pivot ends.
        bm=kit.extrude(eased(rect(-w/2,-h/2,w/2,h/2),.004),(b-a).length,0,'xy')
    else:
        bm = kit.box(w, h, (b - a).length, bevel=0)
    m = Matrix((s, t, -f)).transposed().to_4x4()
    m.translation = (a + b) / 2
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    bm.normal_update()
    return bm


def pipe(points: list, r: float, segments: int = 6, bend: float = 0.0) -> bmesh.types.BMesh:
    """A round tube through points, its corners rounded to bend."""
    pts = [Vector(p) for p in points]
    path = [pts[0]]
    for a, b, c in zip(pts, pts[1:], pts[2:]):
        if bend <= 0:
            path.append(b)
            continue
        q, s = b + (a - b).normalized() * bend, b + (c - b).normalized() * bend
        path += [(1 - t) ** 2 * q + 2 * t * (1 - t) * b + t * t * s for t in (0, 0.5, 1)]
    hose=kit.tube(path+[pts[-1]],r,segments,1)
    # Coupled hoses terminate in the manifold or through the liner.
    bmesh.ops.delete(hose,geom=[f for f in hose.faces if len(f.verts)>4],context='FACES')
    return hose


def swept(path: list, z0: float, z1: float, off: float, proud: float) -> bmesh.types.BMesh:
    """A flat band along z from z0 to z1 round an open (x, y) path, standing proud of it to its left, its front edges chamfered."""
    pts = [Vector(p) for p in path]
    ways = [(b - a).normalized() for a, b in zip(pts, pts[1:])]
    c = min(0.012, proud * 0.4, (z1 - z0) * 0.3)
    profile = [(z0, off), (z0, off + proud - c), (z0 + c, off + proud), (z1 - c, off + proud), (z1, off + proud - c), (z1, off)]
    # The flange on the back of a stacked reveal beds on the wider
    # casting. Its buried return never faces the aisle.
    if z1-z0 < .01:
        # The applied pinstripe is a flush foil on its raised backing.
        profile=[(z1,off+proud),(z1,off)]
    elif z1-z0 < .04:
        profile=profile[1:]
    bm = bmesh.new()
    rows = []
    for i, p in enumerate(pts):
        e, f = ways[max(0, i - 1)], ways[min(i, len(ways) - 1)]
        n, m = Vector((-e.y, e.x)), Vector((-f.y, f.x))
        o = (n + m) / max(0.4, 1 + n.dot(m))
        rows.append([bm.verts.new((p.x + o.x * d, p.y + o.y * d, z)) for z, d in profile])
    # Close the exposed mitres at the sole. The top joint beds in the crown.
    if len(profile)==6:
        if path[0][1]==0:
            bm.faces.new(rows[0])
        if path[-1][1]==0:
            bm.faces.new(tuple(reversed(rows[-1])))
    for a, b in zip(rows, rows[1:]):
        for i in range(len(profile) - 1):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    bm.normal_update()
    return bm

STROKES = {                                                 # stencil letters as lines on a 2 by 4 grid
    'A': [(0, 0, 0, 4), (0, 4, 2, 4), (2, 4, 2, 0), (0, 2, 2, 2)], 'C': [(2, 4, 0, 4), (0, 4, 0, 0), (0, 0, 2, 0)], 'D': [(0, 0, 0, 4), (0, 4, 1.6, 4), (2, 3.6, 2, 0.4), (1.6, 0, 0, 0)],
    'E': [(2, 4, 0, 4), (0, 4, 0, 0), (0, 0, 2, 0), (0, 2, 1.6, 2)], 'F': [(2, 4, 0, 4), (0, 4, 0, 0), (0, 2, 1.6, 2)], 'G': [(2, 4, 0, 4), (0, 4, 0, 0), (0, 0, 2, 0), (2, 0, 2, 2)], 'H': [(0, 0, 0, 4), (2, 0, 2, 4), (0, 2, 2, 2)],
    'I': [(1, 0, 1, 4)], 'K': [(0, 0, 0, 4), (2, 4, 0, 2), (0, 2, 2, 0)], 'L': [(0, 4, 0, 0), (0, 0, 2, 0)], 'N': [(0, 0, 0, 4), (0, 4, 2, 0), (2, 0, 2, 4)], 'O': [(0, 0, 0, 4), (0, 4, 2, 4), (2, 4, 2, 0), (2, 0, 0, 0)],
    'P': [(0, 0, 0, 4), (0, 4, 2, 4), (2, 4, 2, 2), (2, 2, 0, 2)], 'R': [(0, 0, 0, 4), (0, 4, 2, 4), (2, 4, 2, 2), (2, 2, 0, 2), (0.8, 2, 2, 0)], 'S': [(2, 4, 0, 4), (0, 4, 0, 2), (0, 2, 2, 2), (2, 2, 2, 0), (2, 0, 0, 0)],
    'T': [(0, 4, 2, 4), (1, 4, 1, 0)], 'U': [(0, 4, 0, 0), (0, 0, 2, 0), (2, 0, 2, 4)], 'V': [(0, 4, 1, 0), (1, 0, 2, 4)], 'W': [(0, 4, 0.4, 0), (0.4, 0, 1, 3), (1, 3, 1.6, 0), (1.6, 0, 2, 4)], '-': [(0.3, 2, 1.7, 2)],
    '0': [(0, 0, 0, 4), (0, 4, 2, 4), (2, 4, 2, 0), (2, 0, 0, 0)], '1': [(1, 0, 1, 4)], '2': [(0, 4, 2, 4), (2, 4, 2, 2), (2, 2, 0, 2), (0, 2, 0, 0), (0, 0, 2, 0)], '3': [(0, 4, 2, 4), (2, 4, 2, 0), (2, 0, 0, 0), (0.4, 2, 2, 2)],
    '4': [(0, 4, 0, 2), (0, 2, 2, 2), (2, 4, 2, 0)], '5': [(2, 4, 0, 4), (0, 4, 0, 2), (0, 2, 2, 2), (2, 2, 2, 0), (2, 0, 0, 0)], '6': [(2, 4, 0, 4), (0, 4, 0, 0), (0, 0, 2, 0), (2, 0, 2, 2), (2, 2, 0, 2)], '7': [(0, 4, 2, 4), (2, 4, 0.8, 0)], '8': [(0, 0, 0, 4), (0, 4, 2, 4), (2, 4, 2, 0), (2, 0, 0, 0), (0, 2, 2, 2)],
    '9': [(2, 2, 0, 2), (0, 2, 0, 4), (0, 4, 2, 4), (2, 4, 2, 0), (2, 0, 0, 0)], ' ': [],
}


STROKES['Y']=[(0,4,1,2),(2,4,1,2),(1,2,1,0)]
STROKES['M']=[(0,0,0,4),(0,4,1,2),(1,2,2,4),(2,4,2,0)]

def stencil(text: str, x: float, y: float, high: float, z: float = 0.001, heavy: float = 0.16) -> bmesh.types.BMesh:
    """Letters as flat strokes, from (x, y), high tall."""
    bm = bmesh.new()
    k = high / 4
    for i, letter in enumerate(text):
        for x0, y0, x1, y1 in STROKES[letter]:
            a, b = Vector((x + (i * 3 + x0) * k, y + y0 * k)), Vector((x + (i * 3 + x1) * k, y + y1 * k))
            f = (b - a).normalized() * high * heavy / 2
            s = Vector((-f.y, f.x))
            bm.faces.new([bm.verts.new((*p, z)) for p in (a - f - s, b + f - s, b + f + s, a - f + s)])
    bm.normal_update()
    return bm


def noise(n: int, size: float, short: float, long: float, seed: int, slope: float = 1.0) -> np.ndarray:
    """Tiling noise of deviation 1 whose features run from short to long metres across."""
    f = np.hypot(np.fft.fftfreq(n, size / n)[:, None], np.fft.rfftfreq(n, size / n)[None, :])
    band = np.exp(-(f * short) ** 2) * (1 - np.exp(-(f * long) ** 2)) / np.maximum(f, 1e-3) ** slope
    out = np.fft.irfft2(np.fft.rfft2(np.random.default_rng(seed).standard_normal((n, n))) * band, s=(n, n))
    return (out / out.std()).astype(np.float32)


def save(name: str, pixels: np.ndarray, quality: int) -> None:
    h, w = pixels.shape[:2]
    img = bpy.data.images.new(name, w, h)
    img.pixels[:] = np.concatenate([np.clip(pixels, 0, 1), np.ones((h, w, 1), np.float32)], 2).astype(np.float32).ravel()
    img.filepath_raw = os.path.join(HERE, name + '.jpg')
    img.file_format = 'JPEG'
    img.save(quality=quality)
    bpy.data.images.remove(img)


def tile(name: str, h: np.ndarray, size: float, colour: np.ndarray) -> None:
    """A relief's two maps: its colour (drawn values, to be multiplied by the material's own) and its slopes."""
    d = size / h.shape[0]
    n = np.stack([-(np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * d), -(np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * d), np.ones_like(h)], -1)
    save(f'medbay-{name}-color', colour, 84)
    save(f'medbay-{name}-normal', n / np.linalg.norm(n, axis=-1, keepdims=True) * 0.5 + 0.5, 84)


PANEL_TILE, PLATE_TILE = 1.0, 0.288


def scan_plot():
    # Evaluate smooth polar contours at pixel centres. Local gradient gives
    # constant line width as the outline bends around the two hemispheres.
    v,u=np.mgrid[:1024,:1024].astype(np.float32)/1024
    x=(u-.5)*.742-.082
    y=(v-.5)*.390
    angle=np.arctan2(y/.132,x/.129)
    radius=np.hypot(x/.129,y/.132)
    pixels=np.broadcast_to(linear('#132340')[:3],(1024,1024,3)).copy()
    def ink(distance,colour,width):
        a,b=np.gradient(distance)
        weight=np.clip(width+.5-abs(distance)/np.maximum(np.hypot(a,b),1.e-6),0,1)
        pixels[:]+=weight[...,None]*(linear(colour)[:3]-pixels)
    for side in (-1,1):
        q=(side*x-.051)/.045
        r=y/.092
        d=np.hypot(q,r)-1+.064*np.cos(3*np.arctan2(r,q))
        pixels[d<0]=linear('#273a56')[:3]
        ink(d,'#76bada',2.1)
    for j in range(3):
        boundary=.87+.065*j+.041*np.cos(3*angle+j)+.021*np.sin(5*angle+j)
        ink(radius-boundary,'#73bbdf',2.26)
    save('medbay-scan',np.power(pixels,1/2.2),98)

def maps() -> None:
    """panel: sprayed metal, a little orange peel, rubbed pale in places, fine scratches. plate: raised bars laid by turns, their tops worn bright."""
    n = 1024
    up, x = np.mgrid[0:n, 0:n].astype(np.float32) / n
    fine, broad, rub = noise(n, PANEL_TILE, 0.002, 0.012, 1, 0.6), noise(n, PANEL_TILE, 0.12, 0.8, 2, 1.2), noise(n, PANEL_TILE, 0.01, 0.2, 3, 1.3)
    scratch = np.zeros((n, n), np.float32)
    rng = np.random.default_rng(4)
    for _ in range(130):
        cx, cy, a, long = rng.random(), rng.random(), rng.normal(0, 0.5) + (math.pi / 2 if rng.random() < 0.4 else 0), 0.01 + 0.08 * rng.random() ** 2
        dx, dy = (x - cx + 0.5) % 1 - 0.5, (up - cy + 0.5) % 1 - 0.5
        u, v = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a)
        scratch = np.maximum(scratch, np.clip(1 - np.abs(v) / 0.0011, 0, 1) * np.clip((long - np.abs(u)) / long * 3, 0, 1) * (0.3 + 0.7 * rng.random()))
    h = 0.00004 * fine + 0.0004 * broad - 0.00012 * scratch
    tone = 0.80 + 0.035 * broad + 0.018 * fine + 0.05 * np.clip(rub - 0.8, 0, 2) + 0.14 * scratch - 0.05 * np.clip(-rub - 1.0, 0, 2)
    # A one-metre sheet with the tool marks from milling and the
    # satin orange peel of the shells. Low relief leaves highlights broad.
    grain=noise(n,1.,.0012,.006,42,.7)
    streaks=sum(np.roll(grain,i,axis=1) for i in range(19))/4.36
    relief=.000028*grain+.000024*streaks-.00007*scratch
    level=.951+.015*grain+.016*streaks+.041*scratch+.013*rub
    # Cross-grain hairlines in the satin anodising, with a gentler mill grain.
    scuff=scratch*np.clip(.58+.22*rub,0,1)
    relief+=.000012*streaks-.000072*scuff
    level+=.012*streaks+.062*scuff
    tile('finish',relief,1.,level[...,None]*np.array([.996,1,1],np.float32))

    # Panel centre, double gasket and a row of slotted countersinks. A single
    # repeat occupies each cover face. UVs wrap the edges around the screw row.
    d=np.minimum(np.minimum(x,1-x),np.minimum(up,1-up))
    seam=np.exp(-((d-.018)/.0025)**2)+.61*np.exp(-((d-.025)/.0018)**2)
    edge=np.exp(-((d-.014)/.0026)**2)
    dx=(x*6)%1/6-1/12
    dy=(up*6)%1/6-1/12
    across=np.where(abs(x-.5)>abs(up-.5),dy,dx)
    rad=np.hypot(across,d-.042)
    groove=np.exp(-((rad-.007)/.0017)**2)
    slot=np.clip(1-abs(across-.65*(d-.042))/.002,0,1)*(rad<.005)
    head=np.clip(1-rad/.007,0,1)
    h+=-.0013*seam+.00031*edge-.00093*groove-.00065*slot+.0009*head
    tone+=-.42*seam+.18*edge-.55*groove-.43*slot+.53*head
    # Flush warning stripe on the pull side.
    ticks=(abs(up-.863)<.005)&(x>.32)&(x<.68)&(((x+up)*56)%1<.52)
    # Inspection witness marks and a burnished margin around the gasket.
    lip=np.exp(-((d-.030)/.0019)**2)
    wear=lip*np.clip(.45+.3*rub+.15*fine,0,1)
    keys=(abs(up-.863)<.008)&(abs(abs(x-.5)-.196)<.011)
    h+=.00014*wear-.00009*ticks
    # Slotted latch outline and diagonal witness marks.
    keyway=np.maximum(abs(x-.5)-.075,abs(up-.802)-.014)
    liner=np.exp(-(keyway/.0022)**2)
    stamps=(abs(up-.802)<.004)&(abs(x-.5)<.061)&(((x+up)*90)%1<.55)
    h-=.00031*liner+.00010*stamps
    tone+=.16*wear+.22*keys-.27*liner+.32*stamps
    tone[ticks]*=1.48
    tile('panel', h, PANEL_TILE, tone[..., None] * np.array([0.98, 1.0, 1.01], np.float32))
    k = 6                                                   # bars across the tile, each its cell's long way, by turns
    cu, cv = x * k, up * k
    odd = (np.floor(cu) + np.floor(cv)) % 2
    a, b = cu % 1 - 0.5, cv % 1 - 0.5
    u, v = np.where(odd > 0, a + b, a - b) * 0.7071, np.where(odd > 0, a - b, a + b) * 0.7071
    lift = np.clip((1 - (u / 0.46) ** 2 - (v / 0.13) ** 2) * 2.2, 0, 1)
    worn = np.clip(noise(n, PLATE_TILE, 0.004, 0.12, 6, 1.2) * 0.35 + 0.55, 0, 1)
    fine = noise(n, PLATE_TILE, 0.0008, 0.005, 7, 0.6)
    h = 0.00074 * lift + 0.000010 * fine
    tone = 0.9 + 0.007 * fine + 0.013 * noise(n, PLATE_TILE, 0.03, 0.3, 8, 1.2) + 0.066 * np.clip(lift * 1.6 - 0.6, 0, 1) * (0.61 + 0.39 * worn)
    tile('plate', h, PLATE_TILE, tone[..., None] * np.array([0.88, 0.943, 0.93], np.float32))

    # Perforated metal in the overhead trays, 12 mm pitch.
    r=np.hypot((x*24)%1-.5,(up*24)%1-.5)
    hole=np.clip((.32-r)*18,0,1)
    edge=np.exp(-((r-.34)/.046)**2)
    relief=-.0016*hole+.00012*edge
    value=.68-.63*hole+.19*edge+.018*fine
    tile('grille',relief,.288,value[...,None]*np.array([.97,1,1],np.float32))

map_files=[ROOT/f'medbay-{name}-{suffix}.jpg'
           for name in ('grille','panel','plate','finish') for suffix in ('color','normal')]
if EXPORT or 'maps' in ARGS or not all(f.exists() for f in map_files):
    maps()
if EXPORT or 'plot' in ARGS or not (ROOT/'medbay-scan.jpg').exists():
    scan_plot()

colors = dict(panel_map='354148', plate_map='faffff', grille_map='263c40', reveal='a6c8cd', arch='54666a', edge='637177',
              void='090f14', dark='19242b', black='10181e', steel='95acb0', rubber='202b31',
              pearl='d5e1e6', ivory='edf6fc', seat='648383', cord='839398', garnet='772339',
              ink='364551', gold='bf9c58', print='bfccd1', lampStrip='bafaff', lampLens='e2edff',
              lampRed='ff2154', lampBlue='277dff', lampWell='a9e3ec', screen='132340', screenData='4b81a7', screenLine='83204b', screenGrid='273a56', navy='17488a')
model = kit.Model('medbay', {k:(linear('#'+v), .202 if k=='plate_map' else .29 if k=='seat' else .31 if k=='pearl' else .57,
                             .29 if k=='plate_map' else .55 if k=='steel' else .06) for k,v in colors.items()},
                  dict(rays=20 if EXPORT else 5, reach=.34, floor=0))
node='medbay'
model.node(node)
X,Y,Z=(1,0,0),(0,1,0),(0,0,1)

def add(m,b,s=32):
    b.normal_update()
    model.add(node,m,b,s)
    if m=='panel_map':
        me=model.nodes[node]['pieces'][-1].data
        uv=me.uv_layers.active.data
        for poly in me.polygons:
            corners=list(poly.loop_indices)
            coords=np.array([uv[k].uv[:] for k in corners])
            span=np.ptp(coords,axis=0)
            if min(span)>.18:
                repeats=np.maximum(1,np.round(span/.65))
                for k,st in zip(corners,(coords-coords.min(0))/span):
                    uv[k].uv=.007+(repeats-.014)*st
            else:
                for k,st in zip(corners,coords):
                    uv[k].uv=.3+.4*(st-coords.mean(0))

def box(m,p,d,b=0):
    add(m,kit.box(*d,at=p,bevel=b))

def casting(m,p,d,r):
    # The end grain is flat against the mating surface. Clip the four
    # longitudinal edges only, along the drawer or wall normal.
    w,h,length=d
    perimeter=eased(rect(-w/2,-h/2,w/2,h/2),r)
    add(m,kit.move(kit.extrude(perimeter,length,0,'xy'),*p))


def line(m,a,b,r,n=8):
    add(m,kit.tube([a,b],r,n,1),55)

def face(m,p,u,v,w,h,d=.01,b=0):
    add(m,stood(kit.box(w,h,d,bevel=b),p,u,v))

def plate(m,p,u,v,w,h,r=.025,d=.024):
    add(m,stood(framed(eased(rect(-w/2,-h/2,w/2,h/2),r),[],d,.004),p,u,v))

def disc(m,p,r,h,axis='z',n=8):
    # The inspection covers carry flush screw heads.
    if axis=='x' and r<.01 and n==6:
        sign=1 if p[0]<0 else -1
        add(m,stood(sheet([(cos(j*pi/3)*r,sin(j*pi/3)*r) for j in range(6)]),
                    (p[0]+sign*h/2,p[1],p[2]),(0,0,-sign),Y))
        return
    if axis=='z' and r<.01 and p[2]<1:
        cap=sheet([(p[0]+r*cos(j*pi/4),p[1]+r*sin(j*pi/4)) for j in range(8)],p[2]+h/2)
        add(m,cap)
        return
    cylinder=rod(r,h,p,axis,24 if r>=.018 else n)
    # Wheel backs terminate inside the mounting rail. Reservoirs are
    # sealed by the manifold above and the metering block below.
    if axis=='x' and p[0]>1.9 and p[1]<1.8 and m in ('black','edge') and h>.025:
        bmesh.ops.delete(cylinder,geom=[f for f in cylinder.faces if f.normal.x>.99],context='FACES')
    if axis=='y' and p[0]>2 and r>=.018 and m in ('pearl','steel') and h>.20:
        bmesh.ops.delete(cylinder,geom=[f for f in cylinder.faces if abs(f.normal.y)>.99],context='FACES')
    if axis=='x' and m=='pearl' and p[1]>1.37 and p[0]>=2.18:
        # Pivot shoulders are covered on the wall side. The aisle face
        # keeps its circular cap and socket.
        bmesh.ops.delete(cylinder,geom=[f for f in cylinder.faces if f.normal.x>.99],context='FACES')
    if axis=='x' and m=='steel' and abs(p[0])==2.22:
        # The rib stud is pressed into the wall. Only its aisle end is open to view.
        bmesh.ops.delete(cylinder,geom=[f for f in cylinder.faces if f.normal.x*p[0]>2],context='FACES')
    add(m,cylinder,60)

def label(m,t,p,u,v,h):
    add(m,stood(stencil(t,-(len(t)*3-1)*h/8,-h/2,h,0,.19),p,u,v))

# The hatch is the zero plane. The three chairs face -X.
W,H,L=2.4,2.46,7.12
RIBS=[.43,2.29,5.01,6.93]
STATIONS=[1.61,3.63,6.37]
# Regular tread grid for broad bounce across the aisle and hatch.
def deck_mesh():
    mesh=bmesh.new()
    last=[]
    for z in (0,.42,1.02,1.6,2.25,3,4.16,L):
        xs=[-W,-1.54,-.63,-.36,-.18,.12,.37,W]
        row=[mesh.verts.new((x,0,z)) for x in xs]
        if last:
            for a,b,c,d in zip(last,row,row[1:],last[1:]):
                mesh.faces.new((a,b,c,d))
        last=row
    return mesh

box('plate_map',(0,-.025,L/2),(2*W,.046,L))
add('plate_map',deck_mesh())
box('dark',(0,H+.15,L/2),(2*W,.08,L))
box('panel_map',(0,1.27,L+.04),(2*W,2.54,.08))
for side in [-1,1]:
    box('dark',(side*(W+.04),1.28,L/2),(.08,2.56,L))
    for a,b in zip(RIBS,RIBS[1:]):
        mid=(a+b)/2
        for j in [-1,1]:
            # The service doors and tall rails hide the lining returns.
            add('panel_map',stood(sheet(eased(rect(-(b-a)*.2325,-.975,(b-a)*.2325,.975),.055)),
                                  (side*(W-.024),1,mid+j*(b-a)*.235),(0,0,side),Y))
        bar_top=Vector((-side*.57,.42,0))
        gap=.226 if a==RIBS[0] else 0
        face('panel_map',(side*(W-.285),2.19,mid+gap/2),(0,0,side),bar_top,b-a-gap,bar_top.length,.085)
for z in RIBS:
    for side in [-1,1]:
        arc=[(1.939,0),(1.939,.148),(2.06,.16),(2.14,.20),(2.205,.28),(2.239,.42),
             (2.239,1.94),(2.21,2.07),(2.16,2.15),(2.09,2.21),(1.77,H),(0,H)]
        if z==RIBS[0]:
            # Continuous sweep through the broad radiused haunch and the rolled toe.
            arc=[(1.939,0),(1.939,.154),(1.982,.155)]
            for j in range(1,10):
                t=j*pi/18
                arc.append((1.982+.257*sin(t),.412-.257*cos(t)))
            for j in range(8):
                t=j*pi/24
                arc.append((1.757+.482*cos(t),1.781+.482*sin(t)))
            arc.extend([(1.727,2.401),(1.68,2.424),(0,2.424)])
        path=[(x*side,y) for x,y in arc]
        if side<0:
            path.reverse()
        if z==RIBS[1]:
            if side<0:
                continue
            path=path[:9]
        if z!=RIBS[0]:
            add('arch',swept(path,z-.17,z+.17,-.163,.163),40)
        if z==RIBS[0]:
            # The diagonal lining terminates behind a broad cast return.
            add('arch',swept(path,z-.17,z+.17,-.16,.207),45)
            add('reveal',swept(path,z+.17,z+.197,-.156,.196),50)
            # Inset rebate at the shoulder and a continuous rolled inner lip.
            add('reveal',swept(path,z+.197,z+.205,.012,.018),50)
            add('edge',swept(path,z+.197,z+.204,.017,.024),50)
        if z!=RIBS[0]:
            box('dark',(side*2.23,1.245,z),(.022,1.46,.062))

for a,b in zip(RIBS,RIBS[1:]):
    for i in range(5):
        for j in range(2):
            # The backs abut the continuous crown. Retain all four reveals.
            pan=kit.box(.669,.075,(b-a)*.5-.038,bevel=0)
            pan.normal_update()
            bmesh.ops.delete(pan,geom=[f for f in pan.faces if f.normal.y>.99],context='FACES')
            add('dark',kit.move(pan,(i-2)*.71,H+.047,a+(b-a)*(.25+.5*j)))
# hatch surround
for s in [-1,1]:
    box('panel_map',(s*(W+.503)/2,1.2695,-.065),(W-.503,2.541,.13))

    box('arch',(s*1.524,1.157,.082),(.165,2.32,.16))
box('panel_map',(0,2.3435,-.06),(1.004,.433,.12))
add('arch',pad(-1.536,1.536,2.2955,2.3905,-.002,.16))
def landing_wall(at,dims,paint='dark'):
    wall=kit.box(*dims,at=at)
    wall.normal_update()
    bmesh.ops.delete(wall,geom=[f for f in wall.faces if f.normal.y<-.999],context='FACES')
    add(paint,wall)

landing_wall((0,1.28,-1.1005),(2,2.56,.099),'panel_map')
# Pressed back of the shaft. Leave the side returns and the overhead
# cutout clear. The rungs sit 450 mm forward of these two covers.
for centre in (.613,1.704):
    cover=eased(rect(-.634,-.525,.634,.525),.055)
    add('panel_map',stood(framed(cover,[],.019,.006),(0,centre,-1.051),X,Y))
    add('garnet',stood(sheet(rect(-.272,-.003,.272,.003)),(0,centre+.206,-1.0315),X,Y))

# The ladder landing terminates flush at the deck. Only the outer edges
# are exposed. Omit its closing face under the joint and both tread backs.
landing=bx(-.789,.789,-.060,0,-1.057,0)
landing.normal_update()
bmesh.ops.delete(landing,geom=[f for f in landing.faces if f.normal.z>.99],context='FACES')
add('plate_map',landing)
box('lampWell',(0,2.354,-1.029),(.838,.062,.023))
node='ladder'
model.node(node)
for x in [-.14,.38]:
    box('edge',(x,1.29,-.57),(.035,2.55,.052),.008)
for i in range(9):
    # Both ends of each rung enter the uprights. Roll the exposed
    # tread corners along X without closing the concealed sockets.
    rung=kit.extrude(eased(rect(-.0275,-.0115,.0275,.0115),.005),.53,0,'zy')
    bmesh.ops.delete(rung,geom=[f for f in rung.faces if len(f.verts)>4],context='FACES')
    # The forward chamfer itself is stainless. No separate strip
    # crossing the rolled corner.
    for pt in rung.verts:
        if pt.co.z>.027:
            pt.co.z=.030
    rung.normal_update()
    tread=[f for f in rung.faces if f.normal.z>.5 and f.normal.y>.5]
    for f in tread:
        lip=bmesh.new()
        lip.faces.new([lip.verts.new(pt.co) for pt in f.verts])
        add('steel',kit.move(lip,.13,.213+i*.27,-.57))
    bmesh.ops.delete(rung,geom=tread,context='FACES')
    add('edge',kit.move(rung,.13,.213+i*.27,-.57))
    add('dark',stood(sheet(rect(-.245,-.0145,.245,.0145)),(.13,.2245+i*.27,-.57),X,(0,0,-1)))
node='medbay'
# Close the strips between the chamfered fascia and the outer shell.
box('dark',(0,2.525,3.551),(4.32,.022,7.098))
for s in [-1,1]:
    box('dark',(s*2.296,2.478,L/2),(.208,.211,L))
    box('dark',(s*.448,1.084,-.514),(.039,2.16,.047))
    box('edge',(s*.418,.043,-.676),(.068,.074,.245))
    box('steel',(s*.226,.081,-.802),(.403,.017,.104))


# The open passage and the pocket leaves behind its cheeks.
outer=rect(-.505,-.03,.505,2.129)
opening=eased(rect(-.45,0,.45,2.08),.067,3)
# Leave the reveal open at its outer sides where it meets the jamb.
frame=framed(outer,[opening],.122,.009,-.136)
bmesh.ops.delete(frame,geom=[f for f in frame.faces if
                 abs(f.calc_center_median().x)>.5049 or f.calc_center_median().y>2.1289
                 or all(abs(v.co.y)<1e-6 for v in f.verts)],
                 context='FACES')
add('dark',frame)
add('black',ring(inset(opening,-.032),.015,.123))
# Polished lip follows the opening around the sill and both upper radii.
lip=framed(inset(opening,-.018),[inset(opening,-.001)],.133,.004,.122)
add('reveal',lip)
add('steel',ring(inset(opening,-.007),.005,.134))
for s in (-1,1):
    node='door_left' if s<0 else 'door_right'
    model.node(node)
    box('arch',(s*.722,1.057,-.053),(.515,2.114,.065),.009)
    box('rubber',(s*.477,1.057,-.054),(.023,2.09,.08))
node='medbay'
add('void',stood(pad(-.3825,.3825,-.085,.035,0,.004),(0,0,0),X,(0,0,-1)))
add('steel',stood(pad(-.3825,.3825,.0485,.0735,0,.004),(0,0,0),X,(0,0,-1)))
for s in [-1,1]:
    add('arch',kit.extrude([(s*1.37,2.27),(s*1.565,2.075),(s*1.565,2.209),(s*1.41,2.365)],.138,.005,'xy',(0,0,.083)))
    box('dark',(s*1.51,1.29,.171),(.025,1.79,.031),.006)
    # Paired clipped locker doors with dark return reveals.
    x=s*.977
    box('panel_map',(x,2.067,.039),(.948,.215,.042))
    for j in [-1,1]:
        a=x+j*.238
        panel=eased(rect(a-.232,.144,a+.232,1.648),.074)
        add('arch',framed(panel,[],.055,.008,.022))
        add('panel_map',framed(inset(panel,.017),[],.061,.004,.054))
        add('garnet',ring(inset(panel,.029),.004,.062))
        box('panel_map',(a,1.792,.034),(.465,.25,.079))
        for y in [.19,1.60]:
            add('dark',stood(sheet(rect(-.0165,-.0055,.0165,.0055)),(a+j*.158,y,.06115),X,Y))
        add('rubber',bar((a+j*.137,1.594,.071),(a+j*.183,1.544,.071),.018,.012,Z))
    for y in (.208,1.58,1.903):
        for dx in (-.398,.398):
            disc('ink',(x+dx,y,.057 if y>1.7 else .060),.009,.01,'z',6)
    plate('dark',(x,1.38,.062),X,Y,.105,.041,.009,.008)
    box('black',(x,1.383,.08),(.082,.018,.02),.004)
    for y in [.41,.446,.482,.518]:
        add('dark',stood(sheet(rect(-.0575,-.0055,.0575,.0055)),(x+j*.17,y,.06115),X,Y))
    box('dark',(s*1.21,1.82,.076),(.24,.14,.008))
    label('garnet','02', (s*1.21,1.83,.0804),X,Y,.045)
    # Shaft walls enclose the reveal, with an open top over the rungs.
    box('panel_map',(s*.794,1.2905,-.565),(.048,2.579,1.02))
    # The rails sit 0.12 m off centre. Leave a 0.72 x 0.96 m slot over both.
    lip=.12+s*.36
    # The vertical liner closes the outside end of each shaft lintel.
    lintel=kit.box(abs(s*.77-lip),.073,.96,at=((s*.77+lip)/2,2.515,-.56))
    lintel.normal_update()
    bmesh.ops.delete(lintel,geom=[f for f in lintel.faces if f.normal.x*s>.99],context='FACES')
    add('arch',lintel)
    add('steel',bar((s*.55,.035,-.67),(s*.47,.035,-.89),.075,.057))
box('arch',(0,.038,-.80),(1.03,.072,.18),.009)
box('garnet',(0,2.142,.066),(.219,.028,.015))
box('void',(0,2.214,.085),(2.96,.052,.087))
label('print','04', (1.36,1.55,.066),Y,(-1,0,0),.036)
# Contrasting route and hazard plates at the opening.
box('dark',(-1.942,1.465,.093),(.169,.191,.024))
box('gold',(-1.942,1.493,.109),(.094,.099,.011))
box('ink',(-1.942,1.493,.118),(.047,.087,.009))
label('print','SP-047',(-1.942,1.42,.105),X,Y,.023)
box('ink',(1.938,1.595,.085),(.375,.193,.016))
box('print',(1.938,1.572,.098),(.353,.116,.012))
label('gold','ATTENTION',(1.938,1.664,.093),X,Y,.021)
label('ink','MEDICAL',(1.938,1.599,.104),X,Y,.025)
label('ink','SERVICES',(1.938,1.554,.104),X,Y,.022)
# Ceiling ribs have a recessed central trunk, grille trays and polished perimeter lips.
for z in RIBS:
    for s in [-1,1]:
        if z==RIBS[1] and s<0:
            continue
        if z!=RIBS[1]:
            y=H-.063 if z==RIBS[0] else H-.064
            box('edge',(s*.896,y+.013,z),(1.788,.023,.065))
            if z==RIBS[0]:
                box('reveal',(s*.896,y+.022,z+.19),(1.787,.032,.054))
            strip_z=z+(.221 if z==RIBS[0] else .038)
            if z==RIBS[2]:
                strip_z-=.063
                y+=.081
                box('edge',(s*.896,y+.012,strip_z),(1.79,.03,.054))
            if z==RIBS[0]:
                y+=.015
            box('lampStrip',(s*.896+(.043 if z==RIBS[0] else .028),y-.014,strip_z),(1.748,.011,.024))
        if z in RIBS[2:]:
            box('lampStrip',(s*(2.194 if s<0 else 2.218),1.299 if z==RIBS[2] else 1.245,z),(.021,1.328,.021))
        if z==RIBS[1]:
            # This station light faces the beds. Its baffle hides it from the end of the aisle.
            box('arch',(2.08,1.25,z-.099),(.045,1.515,.107))
            box('arch',(2.06,1.24,z-.019),(.131,1.518,.021))
            box('lampStrip',(2.044,1.185,z-.106),(.02,1.443,.018))
        elif z==RIBS[0]:
            # Narrow wash along the forward lip of the recess.
            light_x=s*(2.155 if s<0 else 2.213)
            box('reveal',(light_x,1.23,z+.204),(.068,1.53,.019))
            box('dark',(light_x,1.245,z+.224),(.025,1.451,.022))
            box('lampStrip',(light_x,1.25,z+.237),(.014,1.405,.009))
            for h in [.535,1.955]:
                box('edge',(light_x,h,z+.237),(.028,.014,.012))
        for h in [.484,1.987]:
            disc('steel',(s*2.22,h,z),.021,.043,'x')
    if z!=RIBS[1]:
        add('dark',ring(eased(rect(-.855,2.473,.855,2.593),.065),.01,z+.172))
for a,b in zip(RIBS,RIBS[1:]):
    for x in [-1.762,-1.064,-.355,.355,1.064,1.762]:
        add('arch',stood(pad(-.0235,.0235,-(b-a-.311)/2,(b-a-.311)/2,0,.051),
                         (x,H+.0545,(a+b)/2),X,Z))
    box('arch',(0,H+.026,(a+b)/2),(3.53,.049,.044))
    for j in [0,1]:
        for i in [-2,-1,0,1,2]:
            # The steel roof pan closes the return behind the perforations.
            dz=(b-a)*.25-.045
            grille=pad(-.316,.316,-dz,dz,-.0055,.0055)
            add('grille_map',stood(grille,(.71*i,H+.006,a+(b-a)*(.25+.5*j)),X,Z))
# Bolt-on steel scuff shoes. A folded return guards the end of the casting.
for station in RIBS+[3.3955]:
    for side in (-1,1):
        if (station==RIBS[1] or station==3.3955) and side<0:
            continue
        narrow=station==3.3955
        cheek=.12 if narrow else .169
        toe=1.912 if narrow else 1.939
        box('steel',(side*(toe-.0045),.076,station),(.014,.143,2*cheek-.018))
        # Fold the kick plate over the open end and seat the insert on the flange.
        insert=eased(rect(-cheek+.025,-.052,cheek-.025,.052),.013)
        add('edge',stood(sheet(insert),
                         (side*(toe-.0118),.075,station),(0,0,side),Y))
        add('ink',stood(sheet(rect(-.049,-.002,.049,.002)),
                        (side*(toe-.0121),.075,station),(0,0,side),Y))
        for slot in (-1,1):
            add('rubber',stood(sheet(rect(-.024,-.004,.024,.004)),
                              (side*(toe+.024),.15525 if not narrow else .13825,station+slot*.062),X,(0,0,-1)))
        box('edge',(side*(toe+.023),.149 if not narrow else .132,station),(.064,.012,2*cheek-.015))
        for end in (-1,1):
            # The lamp return adds 27 mm on its forward face. Seat both
            # the cheek and its fixings on the outermost visible casting.
            front=station==RIBS[0] and end==1
            depth=.197 if front else cheek+.001
            centre=side*(2.045 if front else 2.071)
            add('edge',stood(framed(rect(-.119,-.057,.119,.057),[],.008,.003),
                             (centre,.077,station+end*depth),(end,0,0),Y))
            for offset in (-.089,.089):
                add('dark',stood(sheet([(cos(t*pi/3)*.009,sin(t*pi/3)*.009) for t in range(6)]),
                                 (centre+offset,.076,station+end*(depth+.0084)),(end,0,0),Y))
            for height in (.044,.105):
                add('ink',stood(sheet([(cos(t*pi/3)*.009,sin(t*pi/3)*.009) for t in range(6)]),
                                (side*(toe-.0121),height,station+end*(cheek-.046)),(0,0,side),Y))

# Wall service gallery on the left, low shelf, adjacent red case, utility panel and pipes.
for a,b in zip(RIBS,RIBS[1:]):
    for side in [-1,1]:
        for j in [0,1]:
            z=a+(b-a)*(.26+j*.48)
            w=(b-a)*.438
            u=(0,0,side)
            p=(side*2.37,0,z)
            outline=eased(rect(-w/2,.118,w/2,1.707),.079)
            # Separate raised bevel over the pressed locker blank.
            add('panel_map',stood(framed(outline,[],.037,.007),p,u,Y))
            add('garnet',stood(ring(inset(outline,.031),.005,.038),p,u,Y))
            # Flush phenolic isolation under the two sockets. Each
            # socket returns to the door skin and supports one grip end.
            add('rubber',stood(sheet(rect(-.0735,-.026,.0735,.026)),
                               (side*2.332,1.35,z),u,Y))
            for v in [-1,1]:
                add('edge',stood(pad(-.009,.009,-.0235,.0235,0,.054),
                                 (side*2.332,1.35,z+v*.06),u,Y))
            # Turned grip. Both ends enter the two mounting ferrules.
            add('steel',kit.move(kit.turn(kit.lathe([(.011,-.060),(.011,.060)],24),'x',90),
                                 side*2.291,1.35,z),45)
            for k in range(5):
                add('dark',stood(sheet(rect(-.091,-.0055,.091,.0055)),
                                 (side*2.332,.222+k*.028,z),u,Y))
        box('dark',(side*2.335,1.926,(a+b)/2),(.081,.033,b-a))
    casting('dark',(-2.34,.239,(a+b)/2),(.105,.045,b-a),.007)
    for h in [.052,.109]:
        # Continuous conduit through the ribs. Cap only the two ends
        # of the run, leaving the intermediate sections open at the joint.
        tube=kit.tube([(-2.299,h,a),(-2.299,h,b)],.017,24,1)
        hidden=[f for f in tube.faces if len(f.verts)>4 and
                RIBS[0]+.001<f.calc_center_median().z<RIBS[-1]-.001]
        bmesh.ops.delete(tube,geom=hidden,context='FACES')
        add('dark',tube,55)
# Cabinet utility jamb. Folded plate over the locker split, with
# a numbered service cover, five cooling slots and a stainless pull.
def cabinet_jamb():
    origin=(-2.333,1.281,3.635)
    axis=(0,0,-1)
    add('arch',stood(framed(rect(-.102,-.383,.102,.57),[],.057,.008),origin,axis,Y))
    add('panel_map',stood(framed(rect(-.082,-.355,.082,.54),[],.069,.005,.057),origin,axis,Y))
    for i in range(5):
        add('void',stood(sheet(rect(-.047,-.004,.047,.004)),(-2.263,1.548+.025*i,3.635),axis,Y))
    label('print','03',(-2.263,1.087,3.635),axis,Y,.043)
    for h in (1.17,1.46):
        add('edge',stood(pad(-.02,.02,-.018,.018,0,.069),(-2.264,h,3.635),axis,Y))
    add('steel',kit.move(kit.lathe([(.014,-.127),(.014,.127)],24),-2.212,1.315,3.635))
cabinet_jamb()
box('arch',(-2.186,.857,3.635),(.419,.051,1.018),.009)
box('pearl',(-2.18,.883,3.635),(.44,.026,1.023),.011)
label('ink','TRAY 3',(-1.961,.882,3.215),(0,0,-1),Y,.022)
casting('arch',(-2.22,.417,3.708),(.334,.834,.826),.014)
add('panel_map',stood(framed(rect(-.3965,-.391,.3965,.391),[],.01,.003),(-2.055,.418,3.708),(0,0,-1),Y))
for k in range(4):
    h=.164+k*.17
    # Each return folds around a recessed pull, leaving a shadow gap.
    add('arch',stood(framed(eased(rect(-.382,-.081,.382,.081),.012),[],.013,.004),
                     (-2.046,h,3.708),(0,0,-1),Y))
    add('dark',stood(pad(-.308,.308,.003,.038,0,.004),(-2.034,h,3.708),(0,0,-1),Y))
    add('steel',stood(pad(-.29,.29,.021,.033,0,.019),(-2.031,h,3.708),(0,0,-1),Y))

# Fastener pairs secure the tray and the clipped inspection covers.
for zz in (3.184,4.086):
    disc('edge',(-1.962,.882,zz),.008,.006,'x',6)
for sign in (-1,1):
    for station in (1.61,3.63):
        for height in (.197,1.633):
            disc('edge',(2.338*sign,height,station),.009,.013,'x',6)
# Frame 43, caddy at the end of the row. Double syringe block, feed manifold and hanging lines.
for z in [5.393,6.79]:
    casting('edge',(2.241,1.31,z),(.1,.418,.194),.007)
    for j in [-1,1]:
        disc('pearl',(2.164,1.332,z+j*.044),.029,.278,'y')
        disc('lampBlue',(2.143,1.346,z+j*.044),.018,.133,'y')
    casting('steel',(2.121,1.208,z),(.142,.068,.27),.006)
    casting('edge',(2.333,1.35,z),(.154,.097,.139),.006)
    for j in [-1,1]:
        add('cord',pipe([(2.096,1.18,z+j*.077),(2.05,1.026,z+j*.071),(2.12,.912,z+.212),(2.25,.941,z+.391),
                         (2.32,1.348,z+.025*j)],.008,6,.087))
    for side in (-1,1):
        # Compression nuts and the metering collars below the reservoir.
        disc('ink',(2.102,1.158,z+side*.077),.024,.031,'y',6)
        disc('steel',(2.121,1.198,z+side*.138),.014,.032,'z',6)
        for h in (1.403,1.418,1.433):
            add('ink',stood(sheet(rect(-.013,-.0015,.013,.0015)),(2.1909,h,z+side*.044),Z,Y))
    if z<6:
        box('steel',(2.343,1.21,z+.285),(.135,.068,.072))
        add('navy',pipe([(2.048,1.182,z-.04),(2.018,.863,z+.02),
                         (2.079,.764,z+.183),(2.141,.783,z+.293),(2.308,1.21,z+.285)],.011,5,.075))
    box('dark',(2.186,.22,z+.128),(.346,.093,.7))
    for j in range(3):
        add('ink',stood(pad(-.1545,.1545,-.0325,.0325,0,.20),(2.187,.29+j*.081,z+.19),Z,Y))
        casting('rubber',(1.978,.29+j*.081,z+.19),(.018,.014,.19),.003)


# Wall backs, IV line sets and coiled return. Hoses follow a common service rail.
for n,z in enumerate(STATIONS):
    a=[1.681,2.616,6.065][n]
    box('panel_map',(2.312,1.086,a),(.123,.424,.195))
    for h in [.97,1.179]:
        box('steel',(2.186,h,a),(.151,.067,.221))
        for s in [-1,1]:
            disc('edge',(2.084,h,a+s*.068),.036,.094,'x',8)
            disc('black',(2.032,h,a+s*.068),.025,.017,'x',8)
        box('arch',(2.075,h+.035,a),(.07,.034,.065))
    casting('ink',(2.045,1.55,a-.124),(.071,.135,.076),.008)
    box('edge',(2.208,1.55,a-.124),(.314,.039,.049))
    disc('black',(2.001,1.585,a-.124),.031,.029,'x',12)
    disc('lampBlue',(1.983,1.585,a-.124),.012,.01,'x',8)
    add('cord',pipe([(2.18,1.42,a),(2.29,1.39,a+.168),(2.26,1.21,a+.215),
                     (2.143,.946,a+.181),(2.194,.302,a+.448),(2.27,.085,z+.107)],.009,6,.045))
    box('edge',(2.342,.56,z+.36),(.076,.065,.066))
    add('cord',pipe([(1.51,.242,z-.14),(1.96,.119,z-.36),(2.153,.105,z-.35),
                     (2.312,.54,z+.36)],.012,6,.063))
    # A blue capillary and a separate black line on each treatment column.
    for j in [-1,1]:
        add('navy' if j==-1 else 'rubber',pipe([(2.402,1.977,a+j*.14),(2.294,1.698,a+j*.128),
                (2.175,1.27,a+j*.115),(2.08,1.179,a+j*.068)],.007,6,.084))
    # Panel of clipped instruments and a service head.
    # The last service head shares its rail with the infusion manifold.
    r=z-.379 if n==2 else z+.385
    plate('void',(2.369,1.29,r),Z,Y,.138,.52,.025,.05)
    for b in [-1,1]:
        disc('steel',(2.268,1.33,r+b*.031),.018,.275,'y',24)
        box('arch',(2.291,1.41,r+b*.031),(.111,.016,.052))
    casting('pearl',(2.231,1.18,r),(.087,.081,.166),.006)
    box('steel',(2.311,1.31,r),(.09,.049,.113))
    for j in [-1,1]:
        add('cord',pipe([(2.231,1.16,r+j*.053),(2.236,.977,r+j*.148),(2.258,.923,r+.274),
                         (2.31,1.099,r+.23),(2.286,1.302,r+.029*j)],.007,5,.037))
    for j in range(3):
        box('steel',(2.293,.785+j*.122,r),(.165,.038,.07))
    box('ink',(2.322,1.811,r),(.024,.182,.162))
    add('arch',stood(sheet(rect(-.0605,-.0605,.0605,.0605)),(2.3098,1.814,r),Z,Y))
    # Single face on the enamel insert avoids two intersecting sign strips.
    add('garnet',stood(sheet([(-.0175,-.0505),(.0175,-.0505),(.0175,-.0175),
                              (.0505,-.0175),(.0505,.0175),(.0175,.0175),
                              (.0175,.0505),(-.0175,.0505),(-.0175,.0175),
                              (-.0505,.0175),(-.0505,-.0175),(-.0175,-.0175)]),
                       (2.3096,1.814,r),Z,Y))
    # Chair lock and armature power take-off, flush against the deck.
    box('ink',(2.075,.035,z),(.577,.052,.145))
    box('steel',(2.27,.081,z),(.166,.042,.254))
    for s in [-1,1]:
        add('edge',bar((1.66,.073,z+s*.22),(2.274,.102,z+s*.087),.029,.029))
        disc('rubber',(2.27,.054,z+s*.113),.031,.023)
    if n==1:
        # A second lead follows the high swivel down to the cable keeper behind chair 2.
        add('cord',pipe([(2.106,1.754,a),(2.103,1.689,3.178),(2.097,1.675,3.347),
                         (2.29,1.16,3.45),(2.29,.32,3.55),(2.133,.091,3.48)],.008,5,.045))
        box('steel',(2.237,1.697,3.389),(.199,.077,.131))
        disc('rubber',(2.13,1.697,3.389),.044,.039,'x')
        pts=[(2.132+.021*cos(t*.25*pi),1.71-t*.0062,3.389+.021*sin(t*.25*pi)) for t in range(80)]
        add('pearl',kit.tube(pts,.0055,4,1),68)
        add('cord',pipe([pts[-1],(2.136,.791,3.384),(2.015,.121,3.45),(2.27,.075,z-.101)],.009,6,.06))

# Narrow black reveal behind the room, the unseen opposite end, and the rack visible past station 2.
for s in [-1,1]:
    face('dark',(s*2.14,2.357,L/2),(0,0,s),(-s*.57,.42,0),L,.708,.05)
    box('arch',(s*2.388,.052,L/2),(.053,.104,L))
    for j in range(4):
        x=s*(.268+.506*j)
        add('panel_map',stood(framed(rect(-.2485,-1.038,.2485,1.038),[],.024,.004),(x,1.1,L),(-1,0,0),Y))
        # Closed folded grip. The two feet bed on the raised door
        # above a transfer showing the dark finger recess and its rim.
        rear=(-1,0,0)
        anchor=(x,1.46,L-.024)
        add('edge',stood(sheet(rect(-.121,-.048,.121,.048),.0006),anchor,rear,Y))
        add('void',stood(sheet(rect(-.104,-.034,.104,.034),.001),anchor,rear,Y))
        outline=[(-.094,0),(-.094,.041),(-.089,.046),(.089,.046),(.094,.041),
                 (.094,0),(.071,0),(.071,.029),(-.071,.029),(-.071,0)]
        add('steel',stood(kit.extrude(outline,.024,0,'xy'),anchor,rear,(0,0,-1)))
        # Route mark and a pair of stock tabs above the folded pull.
        add('edge',stood(sheet(rect(-.089,-.019,.089,.019)),(x,1.701,L-.0246),rear,Y))
        for tick in (-1,1):
            add('garnet',stood(sheet(rect(-.011,-.011,.011,.011)),(x+tick*.056,1.701,L-.025),rear,Y))
    box('black',(s*2.35,1.21,.113),(.10,2.42,.22))
box('dark',(0,2.588,.119),(4.8,.127,.245))
# Companion covers over the aftermost starboard locker bank. These
# share the longitudinal service rail with the IV installation.
for j in (0,1):
    centre=RIBS[-2]+(RIBS[-1]-RIBS[-2])*(.26+j*.48)
    base=(2.376,1.806,centre)
    add('edge',stood(framed(rect(-.384,-.076,.384,.076),[],.019,.005),base,Z,Y))
    add('panel_map',stood(sheet(rect(-.371,-.063,.371,.063),.0195),base,Z,Y))
    for h in (-.025,0,.025):
        add('void',stood(sheet(rect(-.155,h-.006,.155,h+.006),.020),base,Z,Y))
    for side in (-1,1):
        add('garnet',stood(sheet(rect(side*.293-.011,-.038,side*.293+.011,.038),.020),base,Z,Y))
box('dark',(0,2.587,L-.029),(4.8,.126,.197))
# Deck edge hardware, access buttons, and the centre console under the scan monitor.
box('dark',(-2.278,1.27,2.662),(.035,.068,.067),.005)
disc('steel',(-2.255,1.27,2.662),.019,.02,'x')
box('dark',(-2.311,1.27,2.662),(.058,.054,.051))
casting('arch',(-2.305,.345,2.74),(.162,.64,.137),.012)
plate('panel_map',(-2.224,.345,2.74),(0,0,-1),Y,.125,.596,.01,.009)
for h in [.369,.418,.467,.516]:
    add('black',stood(pad(-.0445,.0445,-.0075,.0075,0,.005),(-2.215,h,2.74),(0,0,-1),Y))

for s in [-1,1]:
    add('dark',bar((s*.84,.11,.062),(s*.84,.147,.062),.045,.022,Z))

# Liquid feeds over the foot of the third bay. The two reservoirs share one rack.
rack=5.50
box('dark',(2.334,1.49,rack),(.133,.49,.30))
box('steel',(2.31,1.269,rack),(.106,.088,.219),.009)
for s in [-1,1]:
    z=rack+s*.058
    # The 24-sided jar stops under the head clamp. The bottom
    # seats in the outlet block and the top does not pierce the lid.
    disc('steel',(2.179,1.555,z),.041,.252,'y',24)
    disc('navy',(2.174,1.52,z),.044,.096,'y',24)
    disc('lampBlue',(2.129,1.462,z),.009,.014,'x',6)
    box('pearl',(2.20,1.669,z),(.194,.036,.051),.006)
    # Feed each loop into its own outlet. Keep the two runs apart at the bottom.
    add('cord',pipe([(2.116,1.438,z),(2.112,.957,z+.015),(2.13,.875,z+.146),
                     (2.231,1.028,z+.246),(2.29,1.28,rack+.082*s)],.007,5,.062))
# Over-centre latch and fine feed behind the infusion set.
add('navy',pipe([(2.168,1.682,rack+.071),(2.185,1.755,rack+.183),
                 (2.232,1.643,rack+.334),(2.154,1.437,rack+.377),
                 (2.055,1.425,rack+.196)],.006,5,.04))
box('steel',(2.122,1.443,rack+.181),(.137,.064,.098))
disc('edge',(2.052,1.444,rack+.182),.023,.017,'x',24)
box('steel',(2.18,1.669,rack),(.083,.016,.219))
# Two ferrules, lower tie and vented controller behind the infusion set.
for side in (-1,1):
    for height in (1.476,1.645):
        disc('steel',(2.179,height,rack+side*.058),.047,.014,'y',24)
    line('edge',(2.066,1.433,rack+side*.103),(2.066,1.404,rack+side*.103),.009,6)
box('ink',(2.21,1.826,rack),(.128,.195,.24))
for j in range(4):
    box('steel',(2.14,1.774+j*.032,rack),(.02,.012,.178))
box('pearl',(2.16,1.445,rack),(.182,.081,.268),.009)
label('navy','IV',(2.069,1.445,rack),Z,Y,.033)
def screen(name,p,u,v,w,h):
    global node
    plate('black',p,u,v,w+.058,h+.060,.019,.045)
    if name=='1':
        # Recessed privacy fins angle the display towards the aisle.
        normal=Vector(u).cross(Vector(v)).normalized()
        axis=Vector((-.923,-.211,-.322)).normalized()
        for j in range(12):
            base=Vector(p)+Vector(u)*((j-5.5)*w/12)+normal*.052
            tip=base+.026*axis
            fin=stood(sheet(rect(-.013,-h/2,.013,h/2)),(base+tip)/2,axis,v)
            add('black',fin)
    node='screen_'+name
    model.node(node)
    add('screen',stood(sheet(rect(-w/2,-h/2,w/2,h/2),.048),p,u,v))
    me=model.nodes[node]['pieces'][-1].data
    for loop in me.loops:
        delta=me.vertices[loop.vertex_index].co-Vector(p)
        me.uv_layers.active.data[loop.index].uv=(
            (.5+delta.dot(Vector(u))/w,.5+delta.dot(Vector(v))/h)
            if name=='scan' else (.04,.04))
    # Telemetry and state lights share the replaceable display node.
    def block(m,x,y,dx,dy,d=.049):
        add(m,stood(sheet(rect(x-dx/2,y-dy/2,x+dx/2,y+dy/2),d),p,u,v))
    for j in range(8):
        block('screenLine' if j==0 else 'screenData',-.451*w,(.405-.108*j)*h,.056*w,.016*h)
        if j%2==0:
            block('screenData',-.279*w,(.389-.102*j)*h,.025*w,.013*h)
            block('screenData',.432*w,(.4-.102*j)*h,.032*w,.01*h)
    for j in range(7):
        block('screenData',(-.45+.15*j)*w,-.45*h,.084*w,.018*h)
    block('screenLine',0,-.397*h,.98*w,.018*h)
    if name=='scan':
        # The diagnostic plot is sampled in the emissive face texture.
        # A recessed indicator with an opaque backing up to the red face.
        add('screenData',stood(kit.box(.012,.016,.005,bevel=0),Vector(p)+Vector(u)*.067+
                              Vector(v)*.086+Vector(u).cross(Vector(v))*.0505,u,v))
        block('lampRed',.067,.086,.009,.013,.053)
        for j in range(3):
            block('screenData',-.216+j*.02,0,.006,.35)
    else:
        block('screenLine',-.365*w,.046*h,.007,.79*h)
        for r in range(5):
            block('screenGrid',.073*w,(.35-.145*r)*h,.652*w,.009*h)
        for j in range(16):
            a=.05+.42*np.exp(-((j-9)/1.3)**2)+.21*sin(2*j)**6
            block('screenData',(-.24+j*.04)*w,(a/2-.326)*h,.006,h*a,.050)
            block('screenData' if j%4 else 'screenLine',(-.24+j*.04)*w,(a-.326)*h,.008,.009,.051)
    node='medbay'

# The scan column carries a recessed service cover and paired ventilation slots.
casting('dark',(-2.295,.92,2.064),(.144,1.341,.206),.012)
plate('panel_map',(-2.223,.842,2.064),(0,0,-1),Y,.179,1.036,.019,.01)
for height in (.404,1.282):
    for j in range(4):
        box('dark',(-2.211,height+.018*j,2.064),(.006,.009,.115))
plate('edge',(-2.211,.949,2.064),(0,0,-1),Y,.112,.154,.011,.009)
label('ink','MD',(-2.201,.948,2.064),(0,0,-1),Y,.038)
screen('scan',(-2.261,1.61,2.064),(0,0,-1),Y,.742,.390)
def cushion(m,centre,angle,length,width,depth,flare=0,crown=0,n=16):
    """Contoured upholstery. A waisted stack of superellipses rolls into a raised bolster at the edges."""
    # Cross-sections along the long axis let the foam roll over the ends
    # independently of the width. The shell has a much tighter return.
    foam=m=='seat'
    head=foam and depth>=.128 and length<.34
    radius=min(depth*(.64 if foam else .39),length*.24)
    profile=[(-.5,.64),(-.32,.94),(.12,1),(.37,.89),(.47,.69),(.5,.42)]
    # Preserve the support point of the original neck roll at each recline.
    if head:
        profile=[(-.5,.56),(-.45,.78),(-.32,.93),(0,1),(.21,.98),(.37,.89),(.47,.69),(.5,.42)]
    if not foam:
        profile=[(-.5,.74),(-.24,1),(.41,.94),(.5,.69)]

    # The lower foam return is compressed against its carrier. Roll the
    # exposed upper shoulder and leave the contact face broad.
    if head:
        # Retain the outside tangent at .21 and the widest section at zero.
        profile=profile[:1]+profile[2:5]+profile[6:]
    if foam and not head and length>.26 and node!='chair_3':
        profile=[(-.5,.87)]+profile[2:]
    if not foam and length>.26 and node!='chair_3':
        profile=[(-.5,.79),(-.18,1),(.5,.91)]
    sections=[dict(y=t*depth,rx=length/2-(1-w)*radius*1.6,
                   rz=width/2-(1-w)*min(width*.42,radius),n=3.2 if head else 5.2)
              for t,w in profile]
    # Use the full toe perimeter even on the parked couch.
    toe=length<.27 and width>.36
    divisions=24 if toe or head else (max(8,n-6) if node=='chair_3' else n)

    mesh=kit.loft(sections, divisions)
    if head:
        # A fan on a non-planar polygon leaves a long diagonal in glTF.
        # Sample the centre of the neck hollow before warping the surface.
        cap=max(mesh.faces,key=lambda f:f.calc_center_median().y)
        # Follow the superellipse with a smaller centre ring. Stagger
        # the spokes so a specular highlight cannot follow one long edge.
        perimeter=list(cap.verts)
        mesh.faces.remove(cap)
        inner=[mesh.verts.new((v.co.x*.51,v.co.y,v.co.z*.51)) for v in perimeter[::2]]
        mid=mesh.verts.new((0,depth/2,0))
        for i,a in enumerate(inner):
            b=inner[(i+1)%len(inner)]
            p,q,r=(perimeter[(2*i+j)%len(perimeter)] for j in range(3))
            mesh.faces.new((p,q,a))
            mesh.faces.new((a,q,b))
            mesh.faces.new((q,r,b))
            mesh.faces.new((a,b,mid))
    if foam:
        # Compress the bearing face into the carrier. Keep the crown and
        # outside silhouette fixed, including the two side bolsters.
        for pt in mesh.verts:
            if pt.co.y < 0:
                pt.co.y += min(1., -pt.co.y/(depth*.32)) * (-.012 if head else -.047 if width>.3 else -.006)
    for v in mesh.verts:
        x,y,z=v.co
        along=2*x/length
        edge=2*z/width
        v.co.z*=1+flare*along/2
        if head:
            v.co.z*=1-.24*along**2-.09*along
            v.co.x-=.022*edge**2
            v.co.y+=.025*edge**2-.019*math.exp(-5*edge**2-2.2*along**2)
        if foam and y>=0:
            v.co.y+=crown*edge**4+.011*(1-along**2)*(1-edge**2)
    add(m,kit.move(kit.turn(mesh,'z',angle),*centre),105 if head else 65)

def arm_pad(y,z):
    # Shared rim at the shell joint. The foam starts exactly where the
    # aluminium ends. Both meshes are rolled before the hinge pitch is set.
    rolls=[(-.029,.343,.064),(-.010,.37,.082),(.026,.363,.076),
           (.047,.3665,.078),(.075,.361,.075),(.092,.347,.063),(.102,.314,.046)]
    for paint,profile in [('pearl',rolls[:3]),('seat',rolls[2:])]:
        mesh=kit.loft([dict(y=h,rx=a,rz=b,n=3.4) for h,a,b in profile],24,cap=False)
        for edge_y in (-.029,.102):
            perimeter=[v for v in mesh.verts if abs(v.co.y-edge_y)<1e-6]
            if perimeter:
                mesh.faces.new(perimeter if edge_y>0 else list(reversed(perimeter)))
        mesh.normal_update()
        add(paint,kit.move(kit.turn(mesh,'z',-14),1.476,y,z),77)

def cuff(x,y,z,s):
    """Open padded bore with two rolled lips, inspection port, cross and pressure keys."""
    def sleeve(m,profile):
        mesh=kit.turn(kit.lathe(profile,28,closed=False),'z',-90)
        for v in mesh.verts:
            v.co.x+=v.co.y*.19
            if m in ('ivory','steel'):
                v.co.z*=1+.035*cos(v.co.y*21)
        add(m,kit.move(mesh,x,y,z),68)
    sleeve('ivory',[(.091,-.083),(.115,-.078),(.122,-.059),(.122,.05),(.115,.069),(.091,.077)])
    sleeve('rubber',[(.091,.077),(.079,.065),(.077,-.067),(.091,-.083)])
    # Put the stainless inlay on the bevel between 115 and 91 mm,
    # following the same camber as the housing, 0.35 mm proud.
    sleeve('steel',[(.104,.07302),(.092,.07702)])
    # Tangent cheek plates leave the pressure sleeve open from end to end.
    add('ivory',kit.extrude([(-.092,-.044),(-.072,-.101),(.04,-.133),(.079,-.08),
                             (.092,.052),(.042,.094),(-.071,.088)],.017,.007,'xy',(x,y,z+s*.116)))
    disc('ink',(x-.016,y-.069,z+s*.1305),.009,.008,'z',8)
    box('steel',(x,y+.125,z),(.136,.023,.083),.008)
    box('pearl',(x,y+.136,z),(.129,.014,.075),.006)
    # Single enamel outline on each service panel.
    for side in ([s,-s] if node=='chair_2' else [s]):
        size=.061 if side==s else .064
        for paint,height,offset in [('garnet',size,.132),('ivory',size-.017,.134)]:
            r,t=height/2,height*.17
            cross=[(-t,-r),(t,-r),(t,-t),(r,-t),(r,t),(t,t),
                   (t,r),(-t,r),(-t,t),(-r,t),(-r,-t),(-t,-t)]
            add(paint,stood(kit.turn(sheet(cross),'z',-24),(x,y,z+side*offset),(side,0,0),Y))
    # Pad out the stamped key panel flush with the two layers of enamel.
    box('ivory',(x,y,z+s*.124),(.139,.164,.015),.006)
    if node=='chair_2':
        box('ivory',(x,y,z-s*.116),(.125,.124,.031),.007)
    for j in range(3):
        disc('ink',(x-.033+.014*j,y-.053-.006*j,z+s*.132),.006,.005,'z',6)
    for j in [-1,1]:
        disc('garnet',(x+j*.041,y-j*.019,z+s*.1305),.006,.008,'z',7)
    label('ink','MD', (x-.024,y-.035,z+s*.1315),(s,0,0),Y,.012)

def chair(index,z):
    global node
    node=f'chair_{index}'
    model.node(node)
    # A narrow runner lies under the hydraulic shroud.
    plinth=1.295 if index==2 else 1.53
    runner_z=z-.19 if index==2 else z
    run=.724 if index==2 else .56
    box('rubber',(plinth,.020,runner_z),(.74,.040,run),.008)
    box('dark',(plinth,.066,runner_z),(.64,.064,run-.05),.014)
    lift=.048 if index==2 else 0
    base_z=z-.33 if index==2 else z
    base_start=len(model.nodes[node]['pieces'])
    add('pearl',kit.extrude([(1.183,.138 if index==2 else .072),(1.096,.367+lift),(1.539,.262+lift),(1.551,.168),(1.443,.138 if index==2 else .072)],.324 if index==2 else .432,.019,'xy',(0,0,base_z)))
    box('steel',(1.45,.344+lift,(z+base_z)/2),(.42,.134,.47+z-base_z),.011)
    # Pedestal collar under the tilting pan and the two slide runners.
    spindle=len(model.nodes[node]['pieces'])
    disc('rubber',(1.515,.067,runner_z),.296,.021,'y',14)
    # The underside sits completely inside the larger turntable.
    lip=rod(.261,.018,(1.515,.084,runner_z),'y',24)
    bmesh.ops.delete(lip,geom=[f for f in lip.faces if f.normal.y<-.99],context='FACES')
    add('edge',lip,60)
    slides=len(model.nodes[node]['pieces'])
    for side in (-1,1):
        add('steel',bar((1.23,.09,base_z+side*.194),(1.36,.392+lift,base_z+side*.194),.034,.046,Z))
        line('rubber',(1.347,.365,base_z+side*.184),(1.708,.305,base_z+side*.184),.012)

    if index==2:
        for piece in model.nodes[node]['pieces'][base_start:spindle]+model.nodes[node]['pieces'][slides:]:
            for vertex in piece.data.vertices:
                v=vertex.co
                v.x-=.173
                if v.y>.07:
                    v.y=.193+(v.y-.07)*.63
                    v.z=z-.19+(v.z-z)*.61
        for piece in model.nodes[node]['pieces'][spindle:slides]:
            for vertex in piece.data.vertices:
                vertex.co.x-=.173
        box('rubber', (1.204,.112,z-.315),(.212,.158,.236),.014)
        # Broad lift cover and kick plate on the aisle side.
        add('steel',kit.extrude([(1.098,.216),(1.043,.412),(1.49,.30),(1.374,.215)],.324,.012,'xy',(0,0,z-.225)))
        add('arch',kit.extrude([(.99,.087),(.916,.317),(1.439,.24),(1.36,.087)],.398,.009,'xy',(0,0,z-.272)))
        box('steel',(1.23,.135,z-.297),(.25,.117,.402),.01)
    # Each segment has an independently moulded pan, gasket, piping and a tapered pad.
    sections=[(1.33,.521,.667,-15,.62,.02,.028),(.738,.398,.553,41,.56,.06,.021),
              (.397,.169,.247,34,.51,.04,.014),(1.756,.833,.789,54,.63,.12,.046),
              (2.004 if index==1 else 2.038,1.344 if index==1 else 1.21,.293,77,.479,-.17,.018)]
    if index==2:
        sections[:4]=[(1.234,.469,.791,-14,.665,.02,.028),(.688,.368,.509,39,.56,.06,.021),
                      (.389,.132,.216,34,.49,.04,.014),(1.724,.755,.744,53,.548,.08,.026)]
    elif index==1:
        sections[3]=(1.716,.814,.789,61,.63,.12,.046)
        sections[1]=(.881,.154,.309,23,.56,.06,.021)
        sections[2]=(.662,.095,.176,23,.51,.04,.014)
    for j,(x,y,l,a,w,flare,crown) in enumerate(sections):
        section_start=len(model.nodes[node]['pieces'])
        if j==4 and index==2:
            x+=.048
            y+=.04
            a=87
            l=.279
            w=.392
        if j==4 and index==1:
            x-=.056
            y-=.011
            a=73
            l=.336
            w=.45
        if j==4 and index==3:
            # Offset the newly sampled top arc to retain the parked stop.
            y-=.003883
        normal=Vector((-sin(radians(a)),cos(radians(a)),0))
        c=Vector((x,y,z+.018 if j==4 else z))
        thick=.111 if index==2 else .127
        if j==4:
            # The inset neck pad nests in a shallow moulding.
            cushion('steel',c,a,l-.019,w-.048,.049,flare,0,16)
            cushion('seat',c+normal*.078,a,l-.008,w-.012,.128,flare,crown,20)
            continue
        cushion('pearl',c,a,l+.018,w+.018,.100,flare,0,14)
        if j==3:
            # Split at the lumbar flexure with a narrow dark welt.
            f=Vector((cos(radians(a)),sin(radians(a)),0))
            for offset,span in [(-.292,.197),(.062,.50)]:
                cushion('seat',c+f*offset+normal*.112,a,span,w-.024,.137,flare*span/l,crown,16)
            for side in [-1,1]:
                cushion('seat',c-f*.033+normal*.136+Vector((0,0,(w/2-.035)*side)),a,.535,.094,.103,.11,.008,12)
        else:
            cushion('seat',c+normal*(.073+thick/2),a,l-.012,w-.026,thick,flare,crown,16)
        # The rounded foam return is continuous through the side seam.
        # No straight piece of wire crosses the varying side radius.
        if index==2 and j==2:
            # Roll the moulded toe shell tightly under the thin pad.
            for piece in model.nodes[node]['pieces'][section_start:]:
                for point in piece.data.vertices:
                    v=point.co
                    v-=normal*.49*min(0,(v-c).dot(normal)-.081)
                    v.y+=.019
    for s in [-1,1]:
        # Cantilever arms, rotating wrist fixtures, and the inset hinge plates behind the back.
        first_piece=len(model.nodes[node]['pieces'])
        dz=s*(.397 if index==2 else .382)
        p=(1.642,.694,z+dz)
        disc('rubber',p,.039,.079,'z',12)
        # The inspection cap is let into the boss.
        add('rubber',stood(sheet([(cos(k*pi/12)*.029,sin(k*pi/12)*.029) for k in range(24)]),
                           (1.642,.694,z+dz+s*.04),(s,0,0),Y))
        add('dark',stood(sheet([(cos(k*pi/12)*.021,sin(k*pi/12)*.021) for k in range(24)]),
                         (1.642,.694,z+dz+s*.041),(s,0,0),Y))
        add('ink',stood(sheet([(cos(k*pi/3)*.012,sin(k*pi/3)*.012) for k in range(6)]),
                      (1.642,.694,z+dz+s*.042),(s,0,0),Y))
        add('pearl',bar(p,(1.59,.75,z+dz),.089,.067))
        add('steel',bar((1.59,.702 if index!=2 else .755,z+dz),(1.12,.754 if index!=2 else .823,z+dz),.083,.023))
        arm_pad(.778 if index==2 else .689,z+dz)
        control_start=len(model.nodes[node]['pieces'])
        if (s<0 and index in (1,2)) or (s>0 and index==3):
            cuff(1.591 if index==2 else 1.342,.978 if index==2 else .802,z+dz+.008,s)
        elif index!=1:
            # The touch surface and the LEDs sit in the same pitched frame as the bezel.
            p=Vector((1.432 if index==2 else 1.225,.963 if index==2 else .826,z+dz-(.181 if index==2 else 0)))
            if index==3:
                p=Vector((1.31,.869,z+dz))
            up=Vector((.94,.514 if index==2 else .271,0)).normalized()
            out=Vector(Z).cross(up)
            # On the parked chair the tablet shoe sits behind the pad.
            # The working chair uses an offset bridge around its inside edge.
            if index==3:
                casting('steel',(p.x+.018,p.y-.064,p.z-.017),(.083,.077,.089),.007)
            else:
                casting('steel',(p.x+.018,p.y-.069,p.z),(.087,.082,.112),.007)
            face('edge',p,Z,up,.188,.115,.071,.013)
            face('edge',p+out*.036,Z,up,.151,.082,.006)
            face('steel',p+out*.032-up*.05,Z,up,.132,.015,.012)
            face('black',p+out*.04,Z,up,.126,.065,.007)
            for t in [-1,1]:
                face('lampRed',p+out*.038+Vector(Z)*(.077*t),Z,up,.012,.016,.005)
                face('lampBlue',p+out*.044+Vector(Z)*(.033*t),Z,up,.026,.005,.003)
        disc('edge',(1.584,.724,z+s*.355),.029,.11,'z',10)
        if index==2:
            for part_index,piece in enumerate(model.nodes[node]['pieces'][first_piece:],first_piece):
                for vertex in piece.data.vertices:
                    v=vertex.co
                    v.y+=-.026+.041*max(0,1.55-v.x)
                    v.x+=-.014 if s<0 else .034
                    if s<0 and v.x<1.43:
                        v.x+=.14*(1.43-v.x)
                    if s<0:
                        # Use one rigid shift for each instrument. The hinge
                        # and foam stay in their own local cross-sections.
                        if part_index>=control_start:
                            v.z+=.08
                    if s>0 and part_index>=control_start and v.y>.88:
                        v.z-=.073
                        v.y+=.013-(v.x-1.34)*.21
        if (index==1 and s<0) or (index==3 and s>0):
            # Park the sleeve on its saddle clear of the foam in both folded poses.
            for piece in model.nodes[node]['pieces'][control_start:-1]:
                for vertex in piece.data.vertices:
                    vertex.co.y+=.061
        if index==1 and s<0:
            for piece in model.nodes[node]['pieces'][first_piece:]:
                for vertex in piece.data.vertices:
                    vertex.co.z-=.11
                    vertex.co.y+=.012
        if index==1 and s>0:
            for piece in model.nodes[node]['pieces'][first_piece:]:
                for vertex in piece.data.vertices:
                    vertex.co.y-=.035
                    vertex.co.z+=.041
                    vertex.co.y+=.018*max(0,1.6-vertex.co.x)
        if index==3:
            # The last pair of arms is folded down at the trunnions.
            pivot=Vector((1.70,.62,z+dz))
            rotation=Matrix.Rotation(radians(32),3,'Z')
            for piece in model.nodes[node]['pieces'][first_piece:]:
                for vertex in piece.data.vertices:
                    vertex.co=pivot+rotation@(vertex.co-pivot)
        brace=2.099 if index==2 else 1.995
        add('steel',bar((1.61,.399,z+s*.235),(brace,1.221 if index==2 else 1.304,z+s*.194),.036,.045))
        disc('rubber',(brace-.005,1.113 if index==2 else 1.182,z+s*.216),.037,.053,'z',12)
        if index!=3:
            top=1.222 if index==2 else 1.303
            add('pearl',bar((brace,top,z+s*.194),(brace+.062,top-.161,z+s*.194),.028,.025,Z))
            disc('steel',(brace,top,z+s*.215),.017,.02,'z',8)
    # Raised seam around the side of the seat pan, with steel fasteners.
    if index==2:
        for side in [-1,1]:
            for t in [.932,1.531]:
                disc('steel',(t,.458-(t-1.24)*.33,z+side*.353),.011,.037,'z',8)
            line('edge',(.946,.449,z+side*.351),(1.54,.254,z+side*.351),.006,6)
        for t in [.015,.051,.087]:
            disc('ink',(1.633,.934-t*.45,z-.556+t),.006,.008,'x',6)
        # Dial bezel and a recessed key row below the upholstery seam.
        for t in (1.095,1.142,1.189):
            box('edge',(t,.485-(t-1.09)*.34,z+.363),(.036,.043,.02))
            box('steel',(t,.481-(t-1.09)*.34,z+.377),(.020,.022,.01))
            box('ink',(t,.486-(t-1.09)*.34,z+.384),(.011,.004,.004))
        # The telescoping foot cup runs on two rectangular guides. The
        # smaller polished rail enters the socket below the calf cushion.
        for dz in (-.192,.192):
            add('steel',bar((.388,.208,z+dz),(.593,.355,z+dz),.037,.034,Z))
            add('rubber',bar((.465,.253,z+dz),(.64,.379,z+dz),.055,.051,Z))
        for side in (-1,1):
            disc('edge',(.847,.619,z+.032+side*.307),.030,.077,'z',24)
            disc('rubber',(.847,.619,z+.032+side*.344),.016,.025,'z',24)
    # Move the lift and its floor plate together with the recliner.
    if index in (1,2):
        for piece in model.nodes[node]['pieces']:
            for vertex in piece.data.vertices:
                v=vertex.co
                if index==1:
                    v.x-=.052
                    v.z-=.043
                else:
                    v.x-=.049
                    v.z+=.032
    add('steel',pipe([(1.65,.12,z),(1.97,.066,z),(2.286,.07,z),(2.34,.55,z+.36)],.019,6,.042))

def surgical(index,z):
    global node
    node='medbay'
    # The first arm swings towards the viewer in 39. Its neighbour is raised.
    a=[1.681,2.616,6.065][index-1]
    x=2.187 if index==1 else 2.175
    k=1.775 if index==1 else 1.731
    p=(x,k,a)
    q=[(2.036,1.783,1.124),(2.262,2.001,3.442),(2.188,1.983,z+.47)][index-1]
    plate('dark',(2.352,1.456,a),Z,Y,.143,.40,.023,.048)
    casting('steel',(2.248,1.42,a),(.248,.067,.082),.006)
    casting('dark',(2.309,1.42,a),(.051,.114,.126),.006)
    box('rubber',(2.319,1.324,a),(.051,.076,.065))
    add('pearl',bar((2.18,1.42,a),p,.045,.051,Z))
    add('steel',bar((2.153,1.391,a),(x-.026,k-.027,a),.019,.032,Z))
    # Parallel link, pivot journals and two recessed dark insulating joints.
    joint=(2.190,1.942,2.899) if index==2 else p
    if index==2:
        add('pearl',bar(p,joint,.045,.042,X))
        disc('ivory',joint,.031,.056,'x',24)
        disc('steel',(joint[0]-.03,joint[1],joint[2]),.016,.008,'x',24)
    add('pearl',bar(joint,q,.044,.039,X))
    add('steel',bar((joint[0],joint[1]-.026,joint[2]),(q[0],q[1]-.026,q[2]),.032,.008,X))
    if index==2:
        # Swivel collar and cable clips.
        disc('steel',(2.216,1.977,3.456),.043,.028,'y',24)
        # Split keeper seats against the spring carrier.
        for dz in (-.062,.062):
            casting('rubber',(2.144,1.692,3.389+dz),(.062,.066,.018),.004)
        casting('steel',(2.177,1.692,3.389),(.037,.064,.142),.004)
        add('steel',bar((2.17,1.721,3.389),(2.22,1.973,3.456),.019,.025,Z))
    # Flush insulating pad captured under the axle cap.
    add('rubber',stood(sheet([(cos(j*pi/12)*.031,sin(j*pi/12)*.031) for j in range(24)]),
                       (p[0]+.0325,p[1],p[2]),Y,Z))
    for j,c in enumerate([p,q,(2.18,1.42,a)]):
        disc('pearl',c,.041 if j!=1 else .029,.064,'x',24)
        # Hexagonal socket, inset face on the pivot journal.
        add('steel',stood(sheet([(cos(t*pi/3)*.016,sin(t*pi/3)*.016) for t in range(6)]),
                          (c[0]-.0321,c[1],c[2]),Z,Y))
    for d in [0,.017]:
        pts=[(2.33,1.295,a+d),(2.21,1.32,a+d),(x-.026,k,a+d),(joint[0],joint[1]+.022,joint[2]+.025+d),(q[0],q[1],q[2])]
        add('cord' if d else 'black',pipe(pts,.005,4,.052))
    for side in [-1,1]:
        # Recessed hex drive on the inboard face of the elbow.
        add('steel',stood(sheet([(cos(t*pi/3)*.006,sin(t*pi/3)*.006) for t in range(6)]),
                          (p[0]-.0321,p[1]+side*.023,p[2]),Z,Y))
    # Local lamp frame: pitch the lens cluster towards the patient.
    def head(m,b):
        kit.turn(b,'z',-34 if index==1 else -19)
        kit.turn(b,'y',-10 if index==1 else -34)
        if index==2:
            kit.scale(b,1.31,.41,1.12)
            kit.turn(b,'x',-7)
        add(m,kit.move(b,*q),48)
    for k in range(2):
        # Chamfered retaining clips seat in the side of the lamp casting.
        lug=kit.extrude(eased(rect(-.004,-.009,.004,.009),.002),.119,0,'xy',
                        (-.061+k*.095,-.059,0))
        head('steel',lug)
    head('pearl',kit.extrude([(-.206,-.046),(-.195,-.017),(-.164,.009),(-.114,.028),(-.056,.031),
                           (.061,.022),(.099,.005),(.112,-.019),(.108,-.072),(.081,-.085),
                           (-.071,-.085),(-.084,-.059),(-.087,-.026),(-.131,-.019),(-.158,-.033)],
                           .143,.012,'xy'))
    head('ivory',kit.box(.146,.009,.117,at=(-.018,-.077,0),bevel=.004))
    # Recessed strip across the underside of the hand grip.
    head('edge',kit.box(.105,.016,.045,at=(-.153,-.027,0),bevel=.006))
    if index!=2:
        head('lampLens',kit.box(.096,.011,.032,at=(-.156,-.039,0),bevel=.004))
    head('edge',kit.box(.148,.018,.117,at=(.013,-.088,0),bevel=.008))
    for u,v in [(-.034,0),(.037,-.031),(.037,.031)]:
        # Turn the retaining lip and the lens together. Both open backs
        # terminate inside the shade, with a shared 24-way boundary.
        head('dark',kit.move(kit.lathe([(.024,-.105),(.03,-.105),(.03,-.094)],24),u,0,v))
        head('lampLens',kit.move(kit.lathe([(.019,-.112),(.024,-.105)],24),u,0,v))
        head('lampLens',kit.move(kit.lathe([(0,-.117),(.019,-.112)],24),u,0,v))
    if index==2:
        # Parallel underside grip on the wide head.
        head('steel',kit.box(.213,.021,.053,(-.1385,-.061,.054),.008))
        head('rubber',kit.box(.183,.014,.042,(-.1455,-.076,.054),.004))
        # Tuck the pull into the shade. This also seats its nose in
        # the angled yoke, leaving only the upper window illuminated.
        add('pearl',bar((2.005,2.011,3.46),(2.247,1.972,3.45),.034,.026,Z))
        add('steel',bar((2.247,1.972,3.45),q,.027,.026,Z))
        # Angled inspection window in a raised yoke. The lip shields the doorway.
        start=Vector((2.213,2.121,3.337))
        end=Vector((2.072,2.096,3.516))
        for endcap,root in [(start,(2.228,2.015,3.369)),(end,q)]:
            add('edge',bar(root,endcap,.021,.026,Z))
        add('edge',bar(start,end,.033,.041,Y))
        towards=Vector((-.79,0,-.62))
        add('lampLens',bar(start+towards*.018,end+towards*.018,.006,.021,Y))
        add('lampLens',bar(start+towards*.018-Vector(Y)*.014,end+towards*.018-Vector(Y)*.014,.006,.005,Y))
    for j in range(7):
        for sign in [-1,1]:
            vent=sheet(rect(-.034+j*.014,-.068,-.028+j*.014,-.043),sign*.0718)
            if sign<0:
                next(iter(vent.faces)).normal_flip()
            head('edge',vent)
    add('cord',pipe([(q[0]-.027,q[1]-.017,q[2]+.032),(q[0]+.105,1.588,q[2]+.056),(2.145,1.361,z-.193),
                     (2.244,.64,z+.122),(2.271,.075,z+.10)],.009,6,.074))

for i,z in enumerate(STATIONS):
    offset=(-.364,-.705,.29)[i]
    screen(str(i+1),(2.015,2.25 if i==1 else 2.223,z+offset),Z,(-.57,.42,0),.888 if i else 1.042,.301)
    chair(i+1,z)
    surgical(i+1,z)

# Restraint hinges double as the pivot axle. Seat guides locate the folded leg tray.
for i,z in enumerate(STATIONS):
    node=f'chair_{i+1}'
    rise=.061 if i==1 else 0
    for s in [-1,1]:
        disc('edge',(1.7,.62+rise*.4,z+s*.31),.034,.127,'z')
        if i!=1:
            add('steel',bar((1.031,.248,z+s*.195),(.46,.089,z+s*.167),.041,.04))
        disc('steel',(1.016,.498+rise,z+s*.274),.051,.055,'z')
        # The shell socket ends at the lower face of the arm pad.
        add('pearl',bar((1.39,.727 if i==1 else .636,z+s*.383),
                        (1.39,.799 if i==1 else .713,z+s*.383),.093,.059,X))
        disc('rubber',(1.69,.493,z+s*.301),.038,.044,'z')
    if i!=1:
        # Keep the release keys on the stationary pan as the arms fold.
        for side in (-1,1):
            for k in range(3):
                box('steel',(1.248+k*.045,.456-k*.009,z+side*.307),(.035,.04,.055))
        for x in [1.089,1.139,1.189]:
            box('edge',(x,.417+rise-(x-1.089)*.34,z+.361),(.025,.021,.016))
    box('steel',(1.49,.271+rise,z),(.207,.072,.448))
    if i==1:
        # Pivot cheek closes the gap from the rear of the pan to the shoulder.
        for s in (-1,1):
            add('pearl',kit.extrude([(1.473,.302),(1.57,.305),(1.805,.643),(1.708,.71)],.066,.009,'xy',(0,0,z+.034+s*.29)))
        add('cord',pipe([(1.689,.232,z+.181),(1.839,.09,z+.205),
                         (2.021,.048,z+.291),(2.144,.07,z+.296),(2.27,.08,z+.108)],.009,6,.037))
        for t in [-1,1]:
            disc('steel',(1.662,.257,z+t*.245),.023,.025,'z',10)
    line('rubber',(1.52,.24,z),(1.63,.367,z),.031)
    if i==1:
        add('ink',bar((1.941,1.039,z+.034),(2.04,1.182,z+.034),.143,.04,Z))
    else:
        add('ink',bar((1.935,1.134,z),(1.931 if i==0 else 1.924,1.354 if i==0 else 1.18,z),.144,.04,Z))
    label('ink','M-'+str(i+1),(1.446,.417+rise,z+.338),X,Y,.019)
    if i==2:
        # The foot section is folded out of the aisle on the parked bed.
        for part in model.nodes[node]['pieces']:
            for pt in part.data.vertices:
                v=pt.co
                # The folded toe bears against the runner stop at X .524 m.
                v.x=max(.524,v.x+.319*min(1,max(0,(1.07-v.x)/.62)))
                if v.y>.3:
                    v.y-=.054*min(1,(v.y-.3)/.14)
    if i==0:
        for part in model.nodes[node]['pieces']:
            for pt in part.data.vertices:
                pt.co.y+=.012*min(1,max(0,(pt.co.y-.12)/.23))
    if i==1:
        # Lift the treatment assembly on its telescopic pedestal. The runner
        # stays on the deck and the upper back stays under the exam head.
        for part in model.nodes[node]['pieces']:
            for pt in part.data.vertices:
                v=pt.co
                lift=min(1,max(0,(v.y-.08)/.22))
                lower=min(1,max(0,(1.32-v.y)/.56))
                toe=min(1,max(0,(.855-v.x)/.29))
                v.x-=.018+.028*lower-.061*toe
                v.y+=lift*(.004+.079*lower+.051*toe)

    # Match the game carrier stops after sampling the recessed face.
    # Fade the small height correction out above the base of the pad.
    stop=(1.5293929577,1.3932659626,1.3118895292)[i]
    pad_mesh=next(piece.data for piece in model.nodes[node]['pieces']
                  if piece.data.materials[0].name=='seat'
                  and max(v.co.y for v in piece.data.vertices)>stop-.001)
    peak=max(v.co.y for v in pad_mesh.vertices)
    for point in pad_mesh.vertices:
        weight=max(0,1-(peak-point.co.y)/.136)
        point.co.y+=(stop-peak)*weight
    node='medbay'
# Narrow louvers screen the longitudinal view along the aisle.
for x in [-.893,.893]:
    box('dark',(x,2.453,3.365),(1.79,.054,.019))
box('dark',(1.222,2.396,2.235),(.162,.02,.015))
box('dark',(1.226,2.428,2.182),(.232,.076,.165))
box('dark',(1.371,2.436,2.179),(.224,.067,.164))
box('edge',(1.174,2.396,2.179),(.136,.039,.052))
box('lampStrip',(1.174,2.379,2.164),(.115,.014,.021))
# Ceiling carrier between the near and far arches.
for s in [-1,1]:
    box('dark',(s*.902,2.372,3.521),(1.801,.088,.016))
    box('arch',(s*.902,H+.043,3.41),(1.801,.153,.22))
    # Drop the diffuser below both lips. The crown is seen at a grazing angle.
    box('edge',(s*.902,2.427+.008*s,3.525),(1.797,.012,.059))
    box('lampStrip',(s*.856+.014,2.414+.008*s,3.539),(1.666,.012,.017))

# Retaining clips along the crown and reeded lip along the IV column.
for sign in (-1,1):
    for xx in (.068,1.622):
        box('rubber',(sign*xx,2.421+.008*sign,3.552),(.024,.017,.016))
    for zz in (1.834,2.751,3.717):
        box('void',(sign*1.064,2.463,zz),(.074,.009,.035))
# Inner seals along the two inset ceiling filter bays.
for xc in (-.71,.71):
    for dz in (-.383,.383):
        box('dark',(xc,2.456,3.416+dz),(.637,.011,.016))
    for off in (-.312,.312):
        box('dark',(xc+off,2.456,3.416),(.012,.011,.75))
for zz in (3.551,3.568):
    box('steel',(2.197,1.155,zz),(.011,1.448,.009))
# The closer return shares the overhead carrier at 3.41. Its toe turns under the cables.
near=[(1.912,0),(1.912,.131)]
for j in range(10):
    t=j*pi/18
    near.append((1.937+.302*sin(t),.433-.302*cos(t)))
for j in range(10):
    t=j*pi/18
    near.append((1.807+.432*cos(t),2.009+.432*sin(t)))
near.append((1.76,2.441))
add('arch',swept(near,3.275,3.516,-.149,.178),50)
add('reveal',swept(near,3.516,3.542,-.148,.174),55)
box('arch',(2.241,1.115,3.55),(.106,1.44,.066))
box('reveal',(2.207,1.155,3.582),(.048,1.467,.024))
box('lampStrip',(2.206,1.162,3.601),(.017,1.316,.012))

if EXPORT:
    # Each closed emitter before joining. Bounds are in game metres, including aimed lights.
    with (RENDERS/'diffusers.tsv').open('w') as schedule:
        print('node','material','sRGB','centre XYZ','extent XYZ',sep='\t',file=schedule)
        for key,group in model.nodes.items():
            for part in group['pieces']:
                material=part.data.materials[0].name
                if material.startswith('lamp'):
                    points=np.array([tuple(v.co) for v in part.data.vertices])
                    centre=(points.min(0)+points.max(0))/2
                    extent=np.ptp(points,axis=0)
                    print(key,material,'#'+colors[material],*[
                        ', '.join(f'{v:.4f}' for v in xyz) for xyz in (centre,extent)
                    ],sep='\t',file=schedule)

# Backing plates connect the trim and suspended modules to their substrates.
box('dark',(0,2.354,-1.045),(.85,.078,.023))
for side in [-1,1]:
    landing_wall((side*.448,1.08,-.749),(.036,2.16,.44),'panel_map')
    # Inner faces look towards the rungs. Service cover sits between
    # the structural side rail and the shaft backplate.
    axis=(0,0,side)
    base=(side*.43,1.21,-.786)
    add('panel_map',stood(framed(rect(-.141,-.698,.141,.698),[],.011,.004),base,axis,Y))
    for j in range(5):
        add('void',stood(sheet(rect(-.072,-.006,.072,.006),.012),
                         (side*.43,1.493+j*.032,-.786),axis,Y))
    for dx in [-.398,.398]:
        box('dark',(side*.977+dx,.208,.063),(.031,.029,.016))
box('dark',(-2.309,1.61,2.064),(.12,.19,.31))
for z in (1.61,3.63):
    for height in (.197,1.633):
        box('dark',(-2.36,height,z),(.061,.025,.025))
box('steel',(2.33,1.694,3.389),(.12,.056,.102))
for i,z in enumerate(STATIONS):
    node='medbay'
    box('edge',(2.259,.07,z),(.131,.08,.26))
    box('dark',(2.205,.091,z),(.15,.076,.241))
    box('edge',(2.35,1.814,z-.379 if i==2 else z+.385),(.055,.151,.136))
    node=f'chair_{i+1}'
    for sign in (-1,1):
        delta=.032 if i==1 else -.043 if i==0 else 0
        position=z+delta+sign*.302
        add('dark',bar((1.17,.49,position),(1.328,.461 if i==1 else .44,position),.076,.082,Y))
    if i==0:
        box('dark',(1.24,.477,z-.402),(.159,.048,.076))
    if i!=1:
        box('edge',(1.443,.42-i*.025,z+.302),(.114,.052,.072),.007)
        add('steel',bar((1.07,.438-i*.026,z+.322),(1.208,.395-i*.026,z+.322),.071,.024,Y))
    if i==1:
        # Rail carries the diagnostic tablet above the armrest.
        add('pearl',bar((1.461,.805,z+.408),(1.463,.885,z+.248),.064,.049,X))
        box('edge',(1.558,.987,z-.446),(.099,.079,.145),.008)
        box('rubber',(1.613,.327,z+.026),(.083,.074,.542))
node='medbay'

def buried_faces(parts):
    """Discard faces wholly embedded in another closed part of this rigid assembly.
    Keep a margin on both sides of joints and keep the shell's extreme points."""
    from mathutils.bvhtree import BVHTree
    bounds=[]
    trees={}
    for ob in parts:
        xyz=np.array([v.co[:] for v in ob.data.vertices])
        bounds.append([xyz.min(0),xyz.max(0)])
    bounds=np.array(bounds)
    for i,part in enumerate(parts):
        me=part.data
        low,high=bounds[i]
        neighbours=np.where(((bounds[:,0]<high-.0001)&(bounds[:,1]>low+.0001)).all(1))[0]
        if len(neighbours)<2:
            continue
        xyz=np.array([v.co[:] for v in me.vertices])
        discard=set()
        for j in neighbours:
            if j==i:
                continue
            within=np.where(((xyz>bounds[j,0]+.00005)&(xyz<bounds[j,1]-.00005)).all(1))[0]
            if len(within)<3:
                continue
            if j not in trees:
                bm=bmesh.new()
                bm.from_mesh(parts[j].data)
                bm.normal_update()
                trees[j]=BVHTree.FromBMesh(bm) if all(e.is_manifold for e in bm.edges) and bm.calc_volume(signed=True)>0 else None
                bm.free()
            tree=trees[j]
            if not tree:
                continue
            def inside(pt):
                v=Vector(pt)
                point,normal,_,distance=tree.find_nearest(v)
                return distance>.00004 and (v-point).dot(normal)<0
            hidden={k for k in within if inside(xyz[k])}
            if len(hidden)<3:
                continue
            for f in me.polygons:
                if hidden.issuperset(f.vertices) and inside(f.center):
                    corners=xyz[list(f.vertices)]
                    if all(inside(mid) for mid in (corners+np.roll(corners,1,axis=0))/2):
                        discard.add(f.index)
        if discard and len(discard)<len(me.polygons):
            bm=bmesh.new()
            bm.from_mesh(me)
            bm.faces.ensure_lookup_table()
            bmesh.ops.delete(bm,geom=[bm.faces[k] for k in discard],context='FACES')
            bm.to_mesh(me)
            bm.free()

for group in model.nodes.values():
    buried_faces(group['pieces'])

counts=model.finish()
print('TRIANGLES',sum(counts.values()),counts,flush=True)

for key,ob in model.made.items():
    me=ob.data
    data=me.color_attributes['shade'].data
    for poly in me.polygons:
        glow=me.materials[poly.material_index].name.startswith(('lamp','screen'))
        for k in poly.loop_indices:
            v=1 if glow else .38+.62*data[k].color[0]
            data[k].color=(v,v,v,1)
            surface=me.materials[poly.material_index].name
            # Kit.finish has already turned the joined geometry Z-up.
            x,minus_z,y=me.vertices[me.loops[k].vertex_index].co
            z=-minus_z
            if surface in ('pearl','ivory','steel') and key in ('chair_1','chair_2'):
                factor=.112 if key=='chair_1' else .85
                if key=='chair_2' and z<3.55:
                    factor=.152
                if key=='chair_2' and z>3.87 and y<.65:
                    factor=.69
                data[k].color=(v*factor,v*factor,v*factor,1)
            if key=='medbay' and surface in ('ivory','pearl','steel','arch','edge','cord','print','reveal','dark'):
                tone=.062 if x>1.8 and z>1.9 else .31 if x<-2 else .167
                data[k].color=(v*tone,v*tone,v*tone,1)
            if surface=='garnet' and z>1:
                data[k].color=(v*.047,v*.047,v*.047,1)
            if key=='medbay' and z< -1.0 and surface in ('panel_map','arch','garnet'):
                data[k].color=(.53*v,.63*v,.68*v,1)
            elif surface=='panel_map':
                tone=(.065+.044*min(1,max(0,(z-1.1)/2))) if x<-1.95 else .365 if z<.22 else .062
                data[k].color=(v*tone,v*tone,v*tone,1)
            if key=='medbay' and surface=='arch' and (z<.85 or x<-2):
                data[k].color=(v*.132,v*.132,v*.132,1)
            if key=='medbay' and surface in ('garnet','ivory','edge') and x<-1.98:
                data[k].color=(v*.23,v*.23,v*.23,1)
            if key=='medbay' and x < -1.94 and 3.25 < z < 4.15 and y < .84:
                if surface in ('arch','panel_map','edge','steel'):
                    level={'arch':.42,'panel_map':.49,'edge':.36,'steel':.47}[surface]
                    data[k].color=(v*level,v*level,v*level,1)
            if key=='ladder':
                value=v*(.66+.32*y/2.6)
                data[k].color=(value*.86,value,value,1)
            if key=='chair_2' and surface in ('pearl','ivory','steel') and z>3.86 and y>.62:
                data[k].color=(v*.48,v*.48,v*.48,1)
            if key=='medbay' and z>6.92 and surface=='steel' and y<1.6:
                data[k].color=(.24*v,.29*v,.31*v,1)
            if key=='medbay' and surface in ('panel_map','edge') and abs(x)<.45 and z<-.54:
                data[k].color=(.61*v,.76*v,.81*v,1)
            if surface=='seat':
                # The exam light grazes the top roll of the treatment cushion.
                rim=math.exp(-((z-3.934)/.106)**2-((x-1.29)/.42)**4-((y-.68)/.185)**2)
                side=.106 if key=='chair_1' else .65
                if key=='chair_2' and z<3.55:
                    side=.29
                elif key=='chair_2' and z>3.69 and y<.87:
                    side=.88+.11*max(0,1-abs(x-1.23)/.44)
                if key=='chair_2' and y>1:
                    side=.44
                # A soft reflected rim from the pearl carrier returns into
                # the underside, where the compressed edge faces away.
                v=max(.78,v)
                data[k].color=tuple(min(1,v*(side+rim*c)) for c in (1.08,1.15,1.16))+(1,)
            # The near chair, headlight carriers and pods fill the second
            # frame. Carry the lower return on those solids into the GLB.
            near_station=key=='chair_1' or (key=='chair_2' and z<3.56 and y>.72)
            equipment=key=='medbay' and x>1.77 and z>.78
            if not glow and (near_station or equipment):
                c=data[k].color
                data[k].color=(c[0]*.46,c[1]*.82,c[2]*.84,1)
            if surface=='plate_map' and abs(y)<.0001 and z>=0:
                spill=.36*math.exp(-((x+.03)/.43)**4-((z-.83)/.83)**2)
                pool=.145*math.exp(-((x-.54)/1.37)**2-((z-4.16)/2)**2)
                base=.042+.321*pool
                bounce=spill
                data[k].color=tuple(min(1,v*(base+c*bounce)) for c in (.98,1,1.065))+(1,)
    for p in me.polygons:
        if me.materials[p.material_index].name in ('plate_map','grille_map'):
            for k in p.loop_indices:
                uv=me.uv_layers.active.data[k]
                uv.uv=uv.uv/PLATE_TILE
# Only cut metal takes the directional tool marks. Keep the pearl
# mouldings, head carrier and vinyl entirely free of texture samplers.
FINISH={'arch','edge'}
for name,m in model.mats.items():
    tree=m.node_tree
    bs=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
    if name.startswith(('lamp','screen')):
        bs.inputs['Emission Color'].default_value=m.diffuse_color
        bs.inputs['Emission Strength'].default_value=3.9 if name in ('lampStrip','lampLens') else (.57 if name.startswith('screen') else .3)
    if name=='screen':
        plot=tree.nodes.new('ShaderNodeTexImage')
        plot.image=bpy.data.images.load(str(ROOT/'medbay-scan.jpg'),check_existing=True)
        tree.links.new(plot.outputs[0],bs.inputs['Emission Color'])
        bs.inputs['Base Color'].default_value=(0,0,0,1)
    if name in ('seat','pearl','ivory','steel'):
        bs.inputs['Base Color'].default_value=tuple(.894*c for c in m.diffuse_color[:3])+(1.,)
    if name.endswith('_map') or name in FINISH:
        tile_name=name[:-4] if name.endswith('_map') else 'finish'
        def texture(suffix):
            tex=tree.nodes.new('ShaderNodeTexImage')
            tex.image=bpy.data.images.load(str(ROOT/f'medbay-{tile_name}-{suffix}.jpg'),check_existing=True)
            return tex
        img=texture('color')
        tint=tree.nodes.new('ShaderNodeMixRGB')
        tint.blend_type='MULTIPLY'
        tint.inputs[0].default_value=1
        tint.inputs[2].default_value=m.diffuse_color
        tree.links.new(img.outputs[0],tint.inputs[1])
        tree.links.new(tint.outputs[0],bs.inputs['Base Color'])
        normal=texture('normal')
        normal.image.colorspace_settings.name='Non-Color'
        bump=tree.nodes.new('ShaderNodeNormalMap')
        tree.links.new(normal.outputs[0],bump.inputs[1])
        tree.links.new(bump.outputs[0],bs.inputs['Normal'])
    m.use_backface_culling=True
if EXPORT:
    assert sum(counts.values()) <= 45000
    path=ROOT.parent/'medbay.glb'
    model.write(str(path))
    # Preserve the paint multiplier even when glTF's exporter flattens MixRGB.
    import json, struct
    raw=path.read_bytes()
    size=struct.unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:20+size])
    for mat in doc['materials']:
        if mat['name'].endswith('_map') or mat['name'] in FINISH:
            mat['pbrMetallicRoughness']['baseColorFactor']=list(linear('#'+colors[mat['name']]))[:3]+[1.]
    chunk=json.dumps(doc,separators=(',',':')).encode()
    chunk+=b' '*(-len(chunk)%4)
    path.write_bytes(raw[:8]+struct.pack('<II',len(raw)-size+len(chunk),len(chunk))+raw[16:20]+chunk+raw[20+size:])

# Eevee only. Area emitters follow the diffuser strips and the swing heads.
def preview():
    sc=bpy.context.scene
    sc.render.engine='BLENDER_EEVEE'
    sc.eevee.taa_render_samples=6 if EXPORT else 3
    sc.render.resolution_x,sc.render.resolution_y=1600,900
    sc.view_settings.view_transform='Standard'
    sc.world=bpy.data.worlds.new('Bay')
    sc.world.color=(.005,.028,.034)
    sc.world.use_nodes=True
    sky=next(n for n in sc.world.node_tree.nodes if n.type=='BACKGROUND')
    sky.inputs[0].default_value=(.013,.031,.038,1)
    def B(p):
        return Vector((p[0],-p[2],p[1]))
    def light(p,t,power,w,h,color=(.285,.745,1)):
        l=bpy.data.lights.new('diffuser','AREA')
        l.use_shadow = w>.2 and h>.11 and p[2]<5.1 and w<1.5
        if p[0]>1 and p[2]>2.5 and p[1]<1.75:
            l.diffuse_factor=.33
        if p[0]>1 and p[1]<1.82:
            # The head shade limits spill onto the aisle and the cuff.
            power*=.215
            l.specular_factor=.165
        l.energy,l.shape,l.size,l.size_y,l.color=power,'RECTANGLE',w,h,color
        ob=bpy.data.objects.new('diffuser',l)
        sc.collection.objects.link(ob)
        ob.location=B(p)
        ob.rotation_euler=(B(t)-B(p)).to_track_quat('-Z','Y').to_euler()
        return l
    light((.03,2.26,-.899),(0,1.25,-1.05),19,.74,.094,(.57,.85,1)).use_shadow=False
    for z in [RIBS[0],3.41,RIBS[2],RIBS[3]]:
        for s in [-1,1]:
            light((s*.9,2.333,z),(s*.78,.2,z),2.2,1.72,.09)
            if z!=3.41:
                light((s*2.16,1.23,z),(s*1.65,1.18,z-.25),.45,.08,1.38).specular_factor=.17
    for s in [-1,1]:
        light((s*1.69,1.64,1.67),(s*1.93,2.18,.59),2,.66,.49)
        light((s*1.92,1.89,1.94),(s*2.09,1.53,.64),.48,.39,1.82,(.58,.84,.94))
        light((s*1.44,1.99,1.51),(s*1.97,2.22,.63),2,1.02,.36)
        light((s*1.75,1.52,1.26),(s*2.19,1.4,.55),1.2,.54,1.64)
    light((2.14,1.17,3.58),(1.32,.64,3.83),1.36,.08,1.4)
    light((2.01,1.21,2.19),(1.96,1.14,1.89),1.8,.08,1.38)
    for p in [(1.933,1.635,1.146),(2.043,1.83,3.343),(2.147,1.83,6.84)]:
        light(p,(1.35,.615,p[2]+.3),1.55,.23,.14,(.56,.92,1))
    light((1.27,1.099,4.219),(1.31,.57,3.883),.45,.34,.087,(1,.99,.95))
    light((1.25,1.25,4.24),(1.42,.64,4),.94,.72,.18,(.85,.99,1))
    light((1.22,1.68,3.56),(1.26,.57,3.79),2.2,.71,.21,(.75,.98,1))
    light((-.1,2.16,2.445),(-.19,0,2.641),11,2.56,1.63)
    light((1.32,.64,4.13),(1.24,.57,3.92),1,.56,.26,(.65,.96,1))
    light((1.151,1.069,3.209),(1.24,.63,3.67),.6,.39,.11,(.82,1,1))
    light((1.38,1.03,3.46),(1.14,.63,3.86),1,.61,.17,(.92,1,.98))
    light((1.15,1.28,4.27),(1.2,.84,4.03),.53,.16,.16,(.88,.96,1))
    light((1.45,1.782,1.82),(1.96,1.06,1.705),.75,.56,.15)
    light((1.42,1.951,3.64),(1.91,.95,3.26),.38,.61,.15)
    # Light returned from the ladder well and the long diffusers across the deck.
    light((.055,2.317,-.934),(.134,1.028,-.55),3.9,.79,.1,(.72,.91,1))
    light((0,1.32,-.37),(0,.0,.97),14,.68,1.52,(.8,.98,1))
    light((1.07,1.01,3.75),(1.22,.68,3.71),.88,.36,.099,(.98,1,1))
    light((-.43,2.31,1.06),(-.38,0,2.75),9,2.4,1.82,(.24,.67,.75))
    deck=light((-.46,.875,.038),(-.46,.874,2.75),94,3.62,1.59,(.52,.995,1.034))
    deck.shape='RECTANGLE'
    deck.specular_factor=.001
    deck.use_shadow=False
    deck.diffuse_factor=60.2
    deck.color=(.88,.95,1.16)
    light((.01,.34,-.16),(-.06,0,.95),1,.76,.12,(.84,.94,.98))
    strip=light((-2.135,1.19,.75),(-1.5,0,2.56),3.5,.038,1.41,(.95,.94,1))
    strip.specular_factor=0
    strip.diffuse_factor=.045
    # Keep the foot bounce diffuse at grazing angles.
    footlight=light((-2.145,.502,.745),(-1.54,.18,2.7),1.48,.041,.64,(.9,.94,1))
    footlight.diffuse_factor=.03
    footlight.use_shadow=False
    footlight.specular_factor=0
    upper=light((-2.152,1.476,.688),(-1.51,.08,2.48),7.36,.032,1.15,(.89,.96,1))
    upper.diffuse_factor=.015
    upper.specular_factor=0
    upper.use_shadow=False
    ladder_return=light((-.02,1.07,-.305),(.04,0,1.35),11,.707,1.16,(.76,.94,1))
    ladder_return.diffuse_factor=.07
    ladder_return.specular_factor=.22
    ladder_return.use_shadow=False
    for s in (-1,1):
        light((s*2.134,1.25,.72),(s*1.93,1.23,.10),1.09,.099,1.305).use_shadow=False
    light((.01,.42,-.26),(.03,.02,-.69),1.2,.81,.23,(.82,.97,1))
    light((.05,.74,-.23),(.04,0,-.51),2,.83,.39,(.74,.9,1))
    wash=light((-2.016,1.25,.81),(-1.98,1.18,.038),23.4,.079,1.3,(.57,.86,1))
    wash.specular_factor=0
    wash.use_shadow=False
    light((-.36,1.63,.82),(-.45,1.03,.14),1.6,.22,1.45,(.7,.98,1))
    light((.39,1.52,.79),(.45,1.06,.14),1.2,.2,1.45,(.7,.98,1))
    light((0,2.18,-.33),(0,0,-.43),.56,.86,.47,(.85,1,.96))
    for s in (-1,1):
        light((s*2.041,1.22,.678),(s*1.74,1.22,.03),.35,.12,1.37)
    chair_wash=light((1.15,1.59,4.473),(1.18,.60,3.89),3.55,.86,.16,(.84,.98,1))
    chair_wash.specular_factor=2.8
    graze=light((.80,1.31,3.44),(1.11,.635,3.85),3.35,.37,.046,(.81,.96,1))
    graze.diffuse_factor=.085
    graze.specular_factor=2.15
    chair_wash.diffuse_factor=.3
    light((1.373,1.71,4.234),(1.43,.93,3.886),1.04,.45,.086,(.79,.98,1))
    light((.37,1.54,4.396),(.598,.406,3.748),1.35,.57,.11,(.84,.97,1))
    light((1.484,1.766,4.19),(1.37,.615,3.79),1.2,.6,.115,(.82,1,1)).diffuse_factor=.12
    light((1.59,1.53,4.552),(1.23,.66,3.91),2.55,.85,.152,(.91,1,1)).diffuse_factor=.28
    light((1.62,1.518,4.16),(1.42,.59,3.96),2.7,.84,.264,(.75,.97,1)).diffuse_factor=.15
    # Spread the reflection over the centre of the sloping pan.
    softbox=light((.972,1.255,3.686),(1.196,.679,3.852),7.1,.613,.251,(.81,.95,1))
    softbox.specular_factor=1.7
    softbox.diffuse_factor=.14
    softbox.use_shadow=False
    # Long side of the exam diffuser facing the sloped pan.
    pad_light=light((1.535,1.364,4.298),(1.206,.643,3.93),23,.53,.214,(.89,1,1))
    pad_light.specular_factor=5.3
    pad_light.diffuse_factor=.079
    pad_light.use_shadow=False
    for m in model.mats.values():
        tree=m.node_tree
        bs=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
        if m.name=='plate_map':
            bs.inputs['Specular IOR Level'].default_value=.39
            bs.inputs['Coat Weight'].default_value=.30
            bs.inputs['Coat Roughness'].default_value=.107
        if m.name.startswith('screen'):
            bs.inputs['Base Color'].default_value=(0,0,0,1)
        if m.name.startswith(('lamp','screen')):
            continue
        if m.name in ('pearl','steel','ivory','panel_map','arch','edge','dark','reveal'):
            bs.inputs['Specular IOR Level'].default_value=.17
        if m.name in ('pearl','ivory','steel'):
            bs.inputs['Specular IOR Level'].default_value=.014
        if m.name=='panel_map':
            bs.inputs['Specular IOR Level'].default_value=.004
        if m.name=='seat':
            bs.inputs['Roughness'].default_value=.42
            bs.inputs['Specular IOR Level'].default_value=.22
            bs.inputs['Coat Weight'].default_value=.122
            bs.inputs['Coat Roughness'].default_value=.16
        i=bs.inputs['Base Color']
        attr=tree.nodes.new('ShaderNodeVertexColor')
        attr.layer_name='shade'
        tint=tree.nodes.new('ShaderNodeMixRGB')
        tint.blend_type='MULTIPLY'
        tint.inputs[0].default_value=1
        if i.links:
            tree.links.new(i.links[0].from_socket,tint.inputs[1])
        else:
            tint.inputs[1].default_value=i.default_value
        tree.links.new(attr.outputs[0],tint.inputs[2])
        tree.links.new(tint.outputs[0],i)
    if 'solo' in ARGS:
        for name, obj in model.made.items():
            obj.hide_render=name!='chair_2'
    sc.camera=cam=bpy.data.objects.new('lens',bpy.data.cameras.new('lens'))
    sc.collection.objects.link(cam)
    cam.data.sensor_fit='VERTICAL'
    for n,(x,y,z,a,b,r,f,clip) in CAMERAS.items():
        # Meter the close view for the illuminated cuff.
        sc.view_settings.exposure=-2.59 if n==43 else -.091
        # The upright station receives more blue return from the strips.
        sky.inputs[0].default_value=(.001 if n==43 else .013,.031,.038,1)
        h=Vector((sin(a),0,-cos(a)))
        right=Vector((cos(a),0,sin(a)))
        forward=h*cos(b)+Vector((0,sin(b),0))
        up=right.cross(forward)
        m=Matrix([B(v) for v in (right*cos(r)+up*sin(r),up*cos(r)-right*sin(r),-forward)]).transposed().to_4x4()
        m.translation=B((x,y,z))
        cam.matrix_world=m
        cam.data.angle_y=2*math.atan(450/f)
        cam.data.clip_start=clip
        out=RENDERS/f'round{ARGS[0]}-{n}.png'
        sc.render.filepath=str(out)
        bpy.ops.render.render(write_still=True)
        still=next(REFS.glob(f'{n}-medbay*.jpg'))
        overlay=RENDERS/f'overlay{ARGS[0]}-{n}.png'
        # Read the saved display pixels so the 50/50 mix is in the still's colour space.
        def pixels(path):
            image=bpy.data.images.load(str(path),check_existing=False)
            rgba=np.array(image.pixels[:],dtype=np.float32).reshape(900,1600,4)
            bpy.data.images.remove(image)
            return rgba
        blend=bpy.data.images.new('overlay',1600,900)
        render,ref=pixels(out),pixels(still)
        blend.pixels[:]=((render+ref)*.5).ravel()
        blend.filepath_raw=str(overlay)
        blend.file_format='PNG'
        blend.save()
        bpy.data.images.remove(blend)
        if n==39:
            for frame in [ref,render]:
                print('deck RGB', np.median(frame[8:58,490:700,:3],axis=(0,1))*255,flush=True)
        pair=bpy.data.images.new('pair',3200,900)
        pair.pixels[:]=np.concatenate((ref,render),axis=1).ravel()
        pair.filepath_raw=str(RENDERS/f'side-r{ARGS[0]}-{n}.jpg')
        pair.file_format='JPEG'
        pair.save(quality=94)
        bpy.data.images.remove(pair)
        print(n,'vfov',math.degrees(cam.data.angle_y),flush=True)

CAMERAS={39:(.784163,1.250870,8.154874,-.109971,.006482,-.002929,1736.305,1.38),
         43:(-2.133452,1.23672,.432902,2.124218,.076967,.020098,2010.614,.05)}
if ARGS and ARGS[0].isdigit():
    preview()
