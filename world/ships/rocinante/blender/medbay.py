"""Rocinante treatment bay, frames 39 and 43. Kit space = game metres.
Blender --background --factory-startup --python medbay.py [-- round-number [export]]
A bare run rebuilds three tiles and packs the room. A numbered run also shoots both cameras.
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
    bm = kit.lathe([(0, -h / 2), (r, -h / 2), (r, h / 2), (0, h / 2)], segments)
    if axis != 'y':
        kit.turn(bm, 'z' if axis == 'x' else 'x', 90)
    return kit.move(bm, *at)


def bar(a: tuple, b: tuple, w: float, h: float, up: tuple = (0, 1, 0)) -> bmesh.types.BMesh:
    """A square bar from a to b, w across and h deep along up."""
    a, b = Vector(a), Vector(b)
    f = (b - a).normalized()
    s = f.cross(Vector(up)).normalized()
    t = s.cross(f)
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
    return kit.tube(path + [pts[-1]], r, segments, 1)


def swept(path: list, z0: float, z1: float, off: float, proud: float) -> bmesh.types.BMesh:
    """A flat band along z from z0 to z1 round an open (x, y) path, standing proud of it to its left, its front edges chamfered."""
    pts = [Vector(p) for p in path]
    ways = [(b - a).normalized() for a, b in zip(pts, pts[1:])]
    c = min(0.012, proud * 0.4, (z1 - z0) * 0.3)
    profile = [(z0, off), (z0, off + proud - c), (z0 + c, off + proud), (z1 - c, off + proud), (z1, off + proud - c), (z1, off)]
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
           for name in ('grille','panel','plate') for suffix in ('color','normal')]
if EXPORT or 'maps' in ARGS or not all(f.exists() for f in map_files):
    maps()

colors = dict(panel_map='354148', plate_map='d8dedf', grille_map='263c40', reveal='a6c8cd', arch='54666a', edge='637177',
              void='090f14', dark='19242b', black='10181e', steel='95acb0', rubber='202b31',
              pearl='d5e1e6', ivory='edf6fc', seat='587373', cord='839398', garnet='772339',
              ink='364551', gold='bf9c58', print='bfccd1', lampStrip='bafaff', lampLens='e2edff',
              lampRed='ff2154', lampBlue='277dff', lampWell='a9e3ec', screen='131f36', screenData='598db4', screenLine='83204b', screenGrid='273a56', navy='17488a')
model = kit.Model('medbay', {k:(linear('#'+v), .202 if k=='plate_map' else .215 if k=='seat' else .31 if k=='pearl' else .57,
                             .29 if k=='plate_map' else .55 if k=='steel' else .06) for k,v in colors.items()},
                  dict(rays=20 if EXPORT else 5, reach=.34, floor=0))
node='medbay'
model.node(node)
X,Y,Z=(1,0,0),(0,1,0),(0,0,1)

def add(m,b,s=32):
    b.normal_update()
    model.add(node,m,b,s)

def box(m,p,d,b=0):
    add(m,kit.box(*d,at=p,bevel=b))

def line(m,a,b,r,n=8):
    add(m,kit.tube([a,b],r,n,1),55)

def face(m,p,u,v,w,h,d=.01,b=0):
    add(m,stood(kit.box(w,h,d,bevel=b),p,u,v))

def plate(m,p,u,v,w,h,r=.025,d=.024):
    add(m,stood(framed(eased(rect(-w/2,-h/2,w/2,h/2),r),[],d,.004),p,u,v))

def disc(m,p,r,h,axis='z',n=8):
    add(m,rod(r,h,p,axis,n),60)

def label(m,t,p,u,v,h):
    add(m,stood(stencil(t,-(len(t)*3-1)*h/8,-h/2,h,0,.19),p,u,v))

# The hatch is the zero plane. The three chairs face -X.
W,H,L=2.4,2.46,7.12
RIBS=[.43,2.29,5.01,6.93]
STATIONS=[1.61,3.63,6.37]
# Keep the deck flush. Concentrate vertices along the return of the
# port strip and across the patch of light falling through the hatch.
def deck_mesh():
    mesh=bmesh.new()
    last=[]
    for z in (0,.18,.42,1.02,1.6,2.25,3,3.9,4.95,6.2,L):
        axis=-2.158+.387*(z-.665)
        xs=[-W]+[axis+t for t in (-.47,-.18,-.07,0,.07,.18,.47)
                 if -W+.02<axis+t<-.52]+[-.5,-.36,-.18,.12,.37,.54,.83,1.55,W]
        row=[mesh.verts.new((x,0,z)) for x in xs]
        if last:
            # Stitch successive rows even where the strip exits the deck.
            i=j=0
            while i+1<len(last) or j+1<len(row):
                if j+1==len(row) or (i+1<len(last) and last[i+1].co.x<row[j+1].co.x):
                    mesh.faces.new((last[i],row[j],last[i+1]))
                    i+=1
                else:
                    mesh.faces.new((last[i],row[j],row[j+1]))
                    j+=1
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
            plate('panel_map',(side*W,1,mid+j*(b-a)*.235), (0,0,side),Y,(b-a)*.465,1.95,.055)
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
            box('dark',((i-2)*.71,H+.047,a+(b-a)*(.25+.5*j)),(.669,.075,(b-a)*.5-.038))
# hatch surround
for s in [-1,1]:
    box('panel_map',(s*(W+.45)/2,1.27,-.065),(W-.45,2.54,.13))

    box('arch',(s*1.524,1.157,.082),(.165,2.32,.16))
box('panel_map',(0,2.32,-.06),(.90,.48,.12))
box('arch',(0,2.343,.08),(3.072,.095,.16))
box('dark',(0,1.28,-1.10),(2,2.56,.1))
box('plate_map',(0,-.03,-.53),(1.57,.06,1.06))
box('lampWell',(0,2.354,-1.029),(.838,.062,.023))
node='ladder'
model.node(node)
for x in [-.14,.38]:
    box('dark' if x<0 else 'edge',(x,1.29,-.57),(.035,2.55,.052))
for i in range(9):
    box('edge',(.13,.213+i*.27,-.57),(.53,.023,.055))
    box('steel',(.13,.224+i*.27,-.542),(.49,.004,.004))
node='medbay'
# Close the strips between the chamfered fascia and the outer shell.
box('dark',(0,2.525,3.55),(4.32,.022,7.10))
for s in [-1,1]:
    box('dark',(s*2.296,2.478,L/2),(.208,.211,L))
    box('dark',(s*.632,1.225,-.101),(.333,2.45,.026))
    box('dark',(s*.448,1.083,-.514),(.039,2.16,.047))
    box('edge',(s*.418,.043,-.676),(.068,.074,.245))
    box('steel',(s*.226,.081,-.802),(.403,.017,.104))
box('dark',(0,2.279,-.101),(.96,.398,.038))
box('plate_map',(0,-.028,-1.009),(1.58,.056,.095))
# The open passage and the pocket leaves behind its cheeks.
outer=eased(rect(-.505,-.03,.505,2.129),.083,3)
opening=eased(rect(-.45,0,.45,2.08),.067,3)
add('dark',framed(outer,[opening],.122,.009,-.136))
add('black',ring(inset(opening,-.032),.015,.123))
# Polished lip follows the opening around the sill and both upper radii.
add('reveal',framed(inset(opening,-.018),[opening],.133,.004,.121))
add('steel',ring(inset(opening,-.007),.005,.134))
for s in (-1,1):
    node='door_left' if s<0 else 'door_right'
    model.node(node)
    box('arch',(s*.722,1.057,-.053),(.515,2.114,.065),.009)
    box('rubber',(s*.477,1.057,-.054),(.023,2.09,.08))
node='medbay'
box('void',(0,.002,.025),(.86,.004,.12))
box('steel',(0,.002,-.061),(.86,.004,.025))
for s in [-1,1]:
    add('arch',kit.extrude([(s*.45,2.08),(s*.52,2.08),(s*.45,2.15)],.096,0,'xy',(0,0,-.067)))
    add('arch',kit.extrude([(s*1.37,2.27),(s*1.565,2.075),(s*1.565,2.209),(s*1.41,2.365)],.138,.005,'xy',(0,0,.083)))
    box('dark',(s*1.51,1.29,.171),(.025,1.79,.031))
    # Paired clipped locker doors with dark return reveals.
    x=s*.977
    box('panel_map',(x,2.067,.039),(.948,.215,.042))
    for j in [-1,1]:
        a=x+j*.238
        panel=eased(rect(a-.232,.144,a+.232,1.648),.074)
        add('arch',framed(panel,[],.055,.008,.022))
        add('panel_map',framed(inset(panel,.017),[],.061,.004,.054))
        add('garnet',ring(inset(panel,.029),.004,.062))
        box('panel_map',(a,1.792,.042),(.465,.25,.062))
        for y in [.19,1.60]:
            box('dark',(a+j*.158,y,.065),(.033,.011,.014))
        add('rubber',bar((a+j*.137,1.594,.071),(a+j*.183,1.544,.071),.018,.012,Z))
    for y in (.208,1.58,1.903):
        for dx in (-.398,.398):
            disc('ink',(x+dx,y,.074),.009,.01,'z',6)
    plate('dark',(x,1.38,.062),X,Y,.105,.041,.009,.008)
    box('black',(x,1.383,.08),(.082,.018,.02))
    for y in [.41,.446,.482,.518]:
        box('dark',(x+j*.17,y,.068),(.115,.011,.011))
    box('dark',(s*1.21,1.82,.075),(.24,.14,.008))
    label('garnet','02', (s*1.21,1.83,.081),X,Y,.045)
    # Shaft walls enclose the reveal, with an open top over the rungs.
    box('panel_map',(s*.794,1.29,-.565),(.048,2.58,1.02))
    # The rails sit 0.12 m off centre. Leave a 0.72 x 0.96 m slot over both.
    lip=.12+s*.36
    box('arch',((s*.77+lip)/2,2.515,-.56),(abs(s*.77-lip),.073,.96))
    add('steel',bar((s*.55,.035,-.67),(s*.47,.035,-.89),.075,.057))
box('arch',(0,.038,-.80),(1.03,.072,.18),.009)
box('garnet',(0,2.142,.066),(.219,.028,.015))
box('void',(0,2.214,.085),(2.96,.052,.087))
label('print','04', (1.36,1.55,.066),Y,(-1,0,0),.036)
# Contrasting route and hazard plates at the opening.
box('dark',(-1.942,1.465,.093),(.169,.191,.024))
box('gold',(-1.942,1.493,.109),(.094,.099,.011))
box('ink',(-1.942,1.493,.118),(.047,.087,.009))
label('print','SP-047',(-1.942,1.42,.108),X,Y,.023)
box('ink',(1.938,1.595,.085),(.375,.193,.016))
box('print',(1.938,1.572,.098),(.353,.116,.012))
label('gold','ATTENTION',(1.938,1.664,.098),X,Y,.021)
label('ink','MEDICAL',(1.938,1.599,.106),X,Y,.025)
label('ink','SERVICES',(1.938,1.554,.106),X,Y,.022)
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
        box('arch',(x,H+.029,(a+b)/2),(.047,.051,b-a-.311))
    box('arch',(0,H+.026,(a+b)/2),(3.53,.049,.044))
    for j in [0,1]:
        for i in [-2,-1,0,1,2]:
            face('grille_map',(.71*i,H+.006,a+(b-a)*(.25+.5*j)),X,Z,.632,(b-a)*.5-.09,.011)
# Wall service gallery on the left, low shelf, adjacent red case, utility panel and pipes.
for a,b in zip(RIBS,RIBS[1:]):
    for side in [-1,1]:
        for j in [0,1]:
            z=a+(b-a)*(.26+j*.48)
            w=(b-a)*.438
            u=(0,0,side)
            p=(side*2.37,0,z)
            outline=eased(rect(-w/2,.118,w/2,1.707),.079)
            add('panel_map',stood(framed(outline,[],.037,.007),p,u,Y))
            add('garnet',stood(ring(inset(outline,.031),.005,.038),p,u,Y))
            box('rubber',(side*2.323,1.35,z),(.02,.052,.147))
            for v in [-1,1]:
                box('edge',(side*2.308,1.35,z+v*.06),(.036,.047,.018))
            box('steel',(side*2.291,1.35,z),(.022,.018,.127))
            for k in range(5):
                box('dark',(side*2.327,.222+k*.028,z),(.018,.011,.182))
        box('dark',(side*2.335,1.926,(a+b)/2),(.081,.033,b-a))
    box('dark',(-2.34,.239,(a+b)/2),(.105,.045,b-a))
    for h in [.052,.109]:
        line('dark',(-2.299,h,a),(-2.299,h,b),.017)
box('arch',(-2.186,.857,3.635),(.419,.051,1.018),.009)
box('pearl',(-2.18,.883,3.635),(.44,.026,1.023),.007)
label('ink','TRAY 3',(-1.958,.882,3.215),(0,0,-1),Y,.022)
box('dark',(-2.22,.404,3.708),(.334,.804,.826),.01)
for k in range(3):
    box('dark',(-2.041,.16+k*.147,3.708),(.04,.022,.668))
box('dark',(-2.307,.4,.88),(.124,.736,.176))
line('steel',(-2.238,.113,.882),(-2.238,.61,.882),.015)
# Frame 43, caddy at the end of the row. Double syringe block, feed manifold and hanging lines.
for z in [4.969,6.79]:
    box('edge',(2.241,1.31,z),(.1,.418,.194))
    for j in [-1,1]:
        disc('pearl',(2.164,1.332,z+j*.044),.029,.278,'y')
        disc('lampBlue',(2.143,1.346,z+j*.044),.018,.133,'y')
    box('steel',(2.121,1.208,z),(.142,.068,.27),.006)
    for j in [-1,1]:
        add('cord',pipe([(2.096,1.18,z+j*.077),(2.05,.97,z+j*.1),(2.12,.8,z+.22),(2.25,.956,z+.368),
                         (2.347,1.351,z+.277)],.008,6,.087))
    for side in (-1,1):
        # Compression nuts and the metering collars below the reservoir.
        disc('ink',(2.102,1.158,z+side*.077),.024,.031,'y',8)
        disc('steel',(2.121,1.198,z+side*.138),.014,.032,'z',6)
        for h in (1.403,1.418,1.433):
            box('ink',(2.134,h,z+side*.044),(.004,.003,.026))
    if z<6:
        add('navy',pipe([(2.048,1.182,z-.04),(2.018,.863,z+.02),
                         (2.079,.764,z+.183),(2.141,.783,z+.293)],.011,5,.075))
    box('dark',(2.186,.22,z+.128),(.346,.093,.7))
    for j in range(3):
        box('ink',(2.087,.29+j*.081,z+.19),(.20,.065,.309))
        box('rubber',(1.978,.29+j*.081,z+.19),(.018,.014,.19))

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
    box('ink',(2.045,1.55,a-.124),(.071,.135,.076))
    box('edge',(2.208,1.55,a-.124),(.283,.039,.049))
    disc('black',(2.001,1.585,a-.124),.031,.029,'x',12)
    disc('lampBlue',(1.983,1.585,a-.124),.012,.01,'x',8)
    add('cord',pipe([(2.175,1.43,a),(2.29,1.39,a+.168),(2.26,1.21,a+.215),
                     (2.143,.946,a+.181),(2.194,.302,a+.448),(1.81,.064,z+.22)],.009,6,.045))
    box('edge',(2.349,.56,z+.36),(.042,.065,.066))
    add('cord',pipe([(1.51,.242,z-.14),(1.96,.119,z-.36),(2.153,.105,z-.35),
                     (2.342,.54,z+.36)],.012,6,.063))
    # A blue capillary and a separate black line on each treatment column.
    for j in [-1,1]:
        add('navy' if j==-1 else 'rubber',pipe([(2.363,1.977,a+j*.14),(2.294,1.698,a+j*.128),
                (2.175,1.27,a+j*.115),(2.08,1.179,a+j*.068)],.007,6,.084))
    # Panel of clipped instruments and a service head.
    r=z+.385
    plate('void',(2.369,1.29,r),Z,Y,.163,.52,.025,.05)
    for b in [-1,1]:
        disc('steel',(2.268,1.33,r+b*.031),.018,.275,'y',6)
        box('arch',(2.291,1.41,r+b*.031),(.111,.016,.052))
    box('pearl',(2.231,1.18,r),(.087,.081,.166))
    for j in [-1,1]:
        add('cord',pipe([(2.231,1.16,r+j*.053),(2.236,.977,r+j*.148),(2.258,.923,r+.274),
                         (2.31,1.099,r+.23),(2.375,1.313,r+.183)],.007,5,.037))
    for j in range(3):
        box('steel',(2.293,.785+j*.122,r),(.165,.038,.07))
    box('ink',(2.322,1.811,r),(.024,.182,.162))
    box('print',(2.307,1.814,r),(.008,.121,.121))
    box('garnet',(2.301,1.814,r),(.006,.035,.101))
    box('garnet',(2.301,1.814,r),(.006,.101,.035))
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
        pts=[(2.132+.021*cos(t*.25*pi),1.716-t*.00415,3.389+.021*sin(t*.25*pi)) for t in range(128)]
        add('pearl',kit.tube(pts[::2],.005,4,1),68)
        add('cord',pipe([pts[-1],(2.136,.791,3.384),(2.015,.121,3.45),(1.83,.08,z-.18)],.009,6,.06))

# Narrow black reveal behind the room, the unseen opposite end, and the rack visible past station 2.
for s in [-1,1]:
    face('dark',(s*2.14,2.357,L/2),(0,0,s),(-s*.57,.42,0),L,.708,.05)
    box('arch',(s*2.388,.052,L/2),(.053,.104,L))
    for j in range(4):
        x=s*(.268+.506*j)
        plate('panel_map',(x,1.1,L),(-1,0,0),Y,.497,2.076,.066)
        box('dark',(x,1.46,L-.038),(.187,.055,.03))
    box('black',(s*2.35,1.21,.113),(.10,2.42,.22))
box('dark',(0,2.588,.119),(4.8,.127,.245))
box('dark',(0,2.587,L-.029),(4.8,.126,.197))
# Deck edge hardware, access buttons, and the centre console under the scan monitor.
box('dark',(-2.278,1.27,2.662),(.035,.068,.067))
disc('steel',(-2.255,1.27,2.662),.019,.02,'x')
box('arch',(-2.305,.345,2.74),(.162,.64,.137))
for h in [.369,.418,.467,.516]:
    box('black',(-2.186,h,2.74),(.138,.016,.089))
box('panel_map',(-2.216,.146,3.537),(.384,.291,.279))
for s in [-1,1]:
    add('dark',bar((s*.84,.11,.062),(s*.84,.147,.062),.045,.022,Z))

# Liquid feeds over the foot of the third bay. The two reservoirs share one rack.
rack=5.41
box('dark',(2.334,1.49,rack),(.133,.49,.30))
for s in [-1,1]:
    z=rack+s*.058
    disc('steel',(2.179,1.565,z),.041,.248,'y',8)
    disc('navy',(2.174,1.52,z),.044,.096,'y',8)
    disc('lampBlue',(2.129,1.462,z),.009,.014,'x',6)
    box('pearl',(2.20,1.669,z),(.194,.036,.051))
    add('cord',pipe([(2.116,1.363,z),(2.112,.957,z+.055),(2.13,1.033,z+.25),(2.156,1.194,z+.27),
                     (2.365,1.348,z+.144)],.007,5,.062))
# Over-centre latch and fine feed behind the infusion set.
add('navy',pipe([(2.153,1.682,rack+.071),(2.185,1.755,rack+.183),
                 (2.232,1.643,rack+.334),(2.154,1.437,rack+.377),
                 (2.055,1.425,rack+.196)],.006,5,.04))
box('steel',(2.122,1.443,rack+.181),(.137,.064,.098))
disc('edge',(2.052,1.444,rack+.182),.023,.017,'x',8)
box('steel',(2.18,1.669,rack),(.083,.016,.219))
# Two ferrules, lower tie and vented controller behind the infusion set.
for side in (-1,1):
    for height in (1.476,1.645):
        disc('steel',(2.179,height,rack+side*.058),.047,.014,'y',10)
    line('edge',(2.066,1.433,rack+side*.103),(2.066,1.404,rack+side*.103),.009,6)
box('ink',(2.21,1.826,rack),(.128,.195,.24))
for j in range(4):
    box('steel',(2.14,1.774+j*.032,rack),(.02,.012,.178))
box('pearl',(2.16,1.445,rack),(.182,.081,.268))
label('navy','IV',(2.066,1.445,rack),Z,Y,.033)
def screen(name,p,u,v,w,h):
    global node
    plate('black',p,u,v,w+.058,h+.060,.019,.045)
    if name=='1':
        # Recessed privacy fins angle the display towards the aisle.
        normal=Vector(u).cross(Vector(v)).normalized()
        axis=Vector((-.923,-.211,-.322)).normalized()
        for j in range(25):
            base=Vector(p)+Vector(u)*((j-12)*w/25)+normal*.052
            tip=base+.043*axis
            face('black',(base+tip)/2,axis,v,.043,h,.0007)
    node='screen_'+name
    model.node(node)
    add('screen',stood(sheet(rect(-w/2,-h/2,w/2,h/2),.048),p,u,v))
    # Geometry keeps the diagnostic graphics editable with the swappable face.
    def block(m,x,y,dx,dy,d=.049):
        add(m,stood(sheet(rect(x-dx/2,y-dy/2,x+dx/2,y+dy/2),d),p,u,v))
    for j in range(8):
        block('screenLine' if j==0 else 'screenData',-.451*w,(.405-.108*j)*h,.056*w,.016*h)
        block('screenData',-.279*w,(.389-.102*j)*h,.025*w,.013*h)
        block('screenData',.432*w,(.4-.102*j)*h,.032*w,.01*h)
    for j in range(13):
        block('screenData',(-.45+.075*j)*w,-.45*h,.052*w,.018*h)
    block('screenLine',0,-.397*h,.98*w,.018*h)
    if name=='scan':
        for j in range(5):
            curve=[(.082+.129*cos(a)*(.81+.068*sin(a*5)+.074*j+.075*cos(a*3+j)),
                    .132*sin(a)*(.92+.03*j)+.013*cos(3*a)+.006*sin(a*7+j)) for a in [pi*k/12 for k in range(24)]]
            add('screenData',stood(ring(curve,.002,.05+j*.0002),p,u,v))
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

screen('scan',(-2.261,1.61,2.064),(0,0,-1),Y,.742,.390)
def cushion(m,centre,angle,length,width,depth,flare=0,crown=0,n=16):
    """Contoured upholstery. A waisted stack of superellipses rolls into a raised bolster at the edges."""
    # Cross-sections along the long axis let the foam roll over the ends
    # independently of the width. The shell has a much tighter return.
    foam=m=='seat'
    head=foam and depth>=.128 and length<.34
    radius=min(depth*(.64 if foam else .39),length*.24)
    profile=[(-.5,.56),(-.45,.78),(-.32,.93),(0,1),(.21,.98),(.37,.89),(.47,.69),(.5,.42)]
    if not foam:
        profile=[(-.5,.66),(-.34,.96),(.18,1),(.45,.88),(.5,.69)]
    sections=[dict(y=t*depth,rx=length/2-(1-w)*radius*1.6,
                   rz=width/2-(1-w)*min(width*.42,radius),n=3.2 if head else 5.2)
              for t,w in profile]
    # Reduce subdivision on the auxiliary chair beyond the two camera crops.
    mesh=kit.loft(sections, max(8,n-4) if node=='chair_3' else n)
    for v in mesh.verts:
        x,y,z=v.co
        along=2*x/length
        edge=2*z/width
        v.co.z*=1+flare*along/2
        if head:
            v.co.z*=1-.24*along**2-.09*along
            v.co.x-=.022*edge**2
            v.co.y+=.025*edge**2-.041*math.exp(-11*edge**2-2.8*along**2)
        if foam:
            v.co.y+=crown*edge**4+.011*(1-along**2)*(1-edge**2)
    add(m,kit.move(kit.turn(mesh,'z',angle),*centre),65)

def cuff(x,y,z,s):
    """Open padded bore with two rolled lips, inspection port, cross and pressure keys."""
    def sleeve(m,profile):
        mesh=kit.turn(kit.lathe(profile,12 if node=='chair_3' else 18,closed=True),'z',-90)
        for v in mesh.verts:
            v.co.x+=v.co.y*.19
            if m=='ivory':
                v.co.z*=1+.055*cos(v.co.y*32)
        add(m,kit.move(mesh,x,y,z),48)
    sleeve('ivory',[(.091,-.083),(.117,-.077),(.122,-.059),(.122,.05),(.109,.075),(.091,.077)])
    sleeve('rubber',[(.077,-.067),(.084,-.081),(.093,-.081),(.096,.065),(.079,.065)])
    sleeve('steel',[(.088,.066),(.105,.066),(.104,.077),(.086,.078)])
    # Tangent cheek plates leave the pressure sleeve open from end to end.
    add('ivory',kit.extrude([(-.092,-.044),(-.072,-.101),(.04,-.133),(.079,-.08),
                             (.092,.052),(.042,.094),(-.071,.088)],.017,.007,'xy',(x,y,z+s*.116)))
    disc('ink',(x-.016,y-.069,z+s*.125),.009,.008,'z',8)
    box('steel',(x,y+.125,z),(.136,.023,.083),.008)
    box('pearl',(x,y+.136,z),(.129,.014,.075),.006)
    for mat,h,d in [('garnet',.061,.132),('ivory',.046,.134)]:
        for l,w in [(h,h*.34),(h*.34,h)]:
            bm=kit.box(l,w,.001,bevel=0)
            add(mat,kit.move(kit.turn(bm,'z',-24),x,y,z+s*d))
    if node=='chair_2':
        # A second marking faces the aisle, across the concave side of the shell.
        for mat,h,d in [('garnet',.064,.132),('ivory',.047,.134)]:
            for l,w in [(h,h*.34),(h*.34,h)]:
                add(mat,kit.move(kit.turn(kit.box(l,w,.001),'z',-24),x,y,z-s*d))
    for j in range(3):
        disc('ink',(x-.033+.014*j,y-.053-.006*j,z+s*.127),.006,.005,'z',6)
    for j in [-1,1]:
        disc('garnet',(x+j*.041,y-j*.019,z+s*.119),.006,.008,'z',7)
    label('ink','MD', (x-.024,y-.035,z+s*.126),(s,0,0),Y,.012)

def chair(index,z):
    global node
    node=f'chair_{index}'
    model.node(node)
    # A narrow runner lies under the hydraulic shroud.
    plinth=1.295 if index==2 else 1.53
    runner_z=z-.752 if index==2 else z
    run=1.014 if index==2 else .56
    box('rubber',(plinth,.020,runner_z),(.74,.040,run),.012)
    box('dark',(plinth,.066,runner_z),(.64,.064,run-.05),.014)
    lift=.048 if index==2 else 0
    base_z=z-.33 if index==2 else z
    base_start=len(model.nodes[node]['pieces'])
    add('pearl',kit.extrude([(1.183,.138 if index==2 else .072),(1.096,.367+lift),(1.539,.262+lift),(1.551,.168),(1.443,.138 if index==2 else .072)],.324 if index==2 else .432,.019,'xy',(0,0,base_z)))
    box('steel',(1.45,.344+lift,(z+base_z)/2),(.42,.134,.47+z-base_z),.011)
    # Pedestal collar under the tilting pan and the two slide runners.
    spindle=len(model.nodes[node]['pieces'])
    disc('rubber',(1.515,.067,runner_z),.296,.021,'y',14)
    disc('edge',(1.515,.084,runner_z),.261,.018,'y',14)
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
        box('rubber',(1.126,.112,z-.47),(.212,.158,.236),.014)
        # Broad lift cover and kick plate on the aisle side.
        add('steel',kit.extrude([(1.098,.216),(1.043,.412),(1.49,.30),(1.374,.215)],.324,.012,'xy',(0,0,z-.225)))
        box('arch',(1.203,.132,z-.377),(.212,.208,.253))
        box('steel',(1.23,.135,z-.297),(.25,.117,.402),.01)
    # Each segment has an independently moulded pan, gasket, piping and a tapered pad.
    sections=[(1.33,.521,.667,-15,.62,.02,.028),(.738,.398,.553,41,.56,.06,.021),
              (.397,.169,.247,34,.51,.04,.014),(1.756,.833,.789,54,.63,.12,.046),
              (2.004 if index==1 else 2.038,1.344 if index==1 else 1.21,.293,77,.479,-.17,.018)]
    if index==2:
        sections[:4]=[(1.226,.476,.791,-16,.665,.02,.028),(.702,.452,.485,40,.56,.06,.021),
                      (.411,.184,.224,34,.51,.04,.014),(1.724,.755,.744,53,.548,.08,.026)]
    elif index==1:
        sections[3]=(1.716,.814,.789,61,.63,.12,.046)
        sections[1]=(.881,.154,.309,23,.56,.06,.021)
        sections[2]=(.662,.095,.176,23,.51,.04,.014)
    for j,(x,y,l,a,w,flare,crown) in enumerate(sections):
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
        normal=Vector((-sin(radians(a)),cos(radians(a)),0))
        c=Vector((x,y,z+.018 if j==4 else z))
        thick=.111 if index==2 else .127
        if j==4:
            # The inset neck pad nests in a shallow moulding.
            cushion('steel',c,a,l-.019,w-.048,.049,flare,0,16)
            cushion('rubber',c+normal*.031,a,l-.011,w-.015,.017,flare,.006,10)
            cushion('seat',c+normal*.078,a,l-.008,w-.012,.128,flare,crown,20)
            continue
        cushion('pearl',c,a,l+.018,w+.018,.100,flare,0,14)
        cushion('rubber',c+normal*.054,a,l-.009,w-.015,.033,flare,.006,8)
        if j==3:
            # Split at the lumbar flexure with a narrow dark welt.
            f=Vector((cos(radians(a)),sin(radians(a)),0))
            for offset,span in [(-.292,.197),(.062,.50)]:
                cushion('seat',c+f*offset+normal*.112,a,span,w-.024,.137,flare*span/l,crown,16)
            for side in [-1,1]:
                cushion('seat',c-f*.033+normal*.136+Vector((0,0,(w/2-.035)*side)),a,.535,.094,.103,.11,.008,12)
        else:
            cushion('seat',c+normal*(.073+thick/2),a,l-.012,w-.026,thick,flare,crown,16)
        for side in [-1,1]:
            center=c+normal*(.065+thick*.52+crown)
            f=Vector((cos(radians(a)),sin(radians(a)),0))
            path=[center+f*(l*q)+Vector((0,0,side*(w-.027)*(.497+q*flare*.5))) for q in [-.37,.37]]
            line('ink',*path,.002,4)
    for s in [-1,1]:
        # Cantilever arms, rotating wrist fixtures, and the inset hinge plates behind the back.
        first_piece=len(model.nodes[node]['pieces'])
        dz=s*(.397 if index==2 else .382)
        p=(1.642,.694,z+dz)
        disc('rubber',p,.039,.079,'z',12)
        disc('rubber',(1.642,.694,z+dz+s*.041),.029,.013,'z',12)
        disc('dark',(1.642,.694,z+dz+s*.049),.021,.008,'z',12)
        disc('ink',(1.642,.694,z+dz+s*.055),.012,.005,'z',6)
        add('pearl',bar(p,(1.59,.75,z+dz),.089,.067))
        add('steel',bar((1.59,.702 if index!=2 else .755,z+dz),(1.12,.754 if index!=2 else .823,z+dz),.083,.023))
        cushion('pearl',(1.476,.778 if index==2 else .689,z+dz),-14,.74,.164,.058,n=14)
        cushion('seat',(1.476,.825 if index==2 else .754,z+dz),-14,.733,.156,.078,n=16)
        for j in range(3):
            box('steel',(1.248+j*.045,.456-j*.009,z+s*.317),(.035,.04,.015))
        if (s<0 and index in (1,2)) or (s>0 and index==3):
            cuff(1.591 if index==2 else 1.342,.978 if index==2 else .802,z+dz+.008,s)
        elif index!=1:
            # The touch surface and the LEDs sit in the same pitched frame as the bezel.
            p=Vector((1.389 if index==2 else 1.225,.968 if index==2 else .826,z+dz-(.181 if index==2 else 0)))
            if index==3:
                p=Vector((1.31,.869,z+dz))
            up=Vector((.94,.514 if index==2 else .271,0)).normalized()
            out=Vector(Z).cross(up)
            box('steel',(p.x+.018,p.y-.068,p.z),(.087,.080,.112))
            face('edge',p,Z,up,.188,.115,.071,.013)
            face('edge',p+out*.036,Z,up,.151,.082,.006)
            face('steel',p+out*.032-up*.05,Z,up,.132,.015,.012)
            face('black',p+out*.04,Z,up,.126,.065,.007)
            for t in [-1,1]:
                face('lampRed',p+out*.038+Vector(Z)*(.077*t),Z,up,.012,.016,.005)
                face('lampBlue',p+out*.044+Vector(Z)*(.033*t),Z,up,.026,.005,.003)
        disc('edge',(1.584,.724,z+s*.355),.029,.11,'z',10)
        if index==2:
            for piece in model.nodes[node]['pieces'][first_piece:]:
                for vertex in piece.data.vertices:
                    v=vertex.co
                    v.y+=-.026+.041*max(0,1.55-v.x)
                    v.x+=-.014 if s<0 else .034
                    if s<0 and v.x<1.43:
                        v.x+=.14*(1.43-v.x)
                    if s<0:
                        v.z+=.08*min(1,max(0,(v.y-.81)/.09))
                    if s>0 and v.y>.88:
                        v.z-=.075
                        v.y+=.013-(v.x-1.34)*.21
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
                disc('steel',(t,.458-(t-1.24)*.33,z+side*.353),.011,.012,'z',8)
            line('edge',(.946,.449,z+side*.351),(1.54,.254,z+side*.351),.006,6)
        for t in [.015,.051,.087]:
            disc('ink',(1.633,.934-t*.45,z-.556+t),.006,.008,'x',6)
        # Dial bezel and a recessed key row below the upholstery seam.
        for t in (1.095,1.142,1.189):
            box('edge',(t,.485-(t-1.09)*.34,z+.363),(.036,.043,.02))
            box('steel',(t,.481-(t-1.09)*.34,z+.377),(.020,.022,.01))
            box('ink',(t,.486-(t-1.09)*.34,z+.384),(.011,.004,.004))
        line('rubber',(.466,.244,z+.282),(.588,.353,z+.282),.011,8)
        for side in (-1,1):
            disc('edge',(.847,.619,z+.032+side*.307),.030,.052,'z',12)
            disc('rubber',(.847,.619,z+.032+side*.344),.016,.012,'z',10)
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
    k=1.763 if index==1 else 1.723
    p=(x,k,a)
    q=[(2.053,1.791,1.124),(2.212,1.972,3.513),(2.188,1.983,z+.47)][index-1]
    plate('dark',(2.352,1.456,a),Z,Y,.143,.40,.023,.048)
    box('steel',(2.248,1.42,a),(.248,.067,.082))
    add('pearl',bar((2.18,1.42,a),p,.045,.051,Z))
    add('steel',bar((2.132,1.369,a),(x-.027,k-.04,a),.019,.032,Z))
    # Parallel link, pivot journals and two recessed dark insulating joints.
    joint=(2.190,1.974,2.899) if index==2 else p
    if index==2:
        add('pearl',bar(p,joint,.045,.042,X))
        disc('ivory',joint,.031,.056,'x',12)
        disc('steel',(joint[0]-.03,joint[1],joint[2]),.016,.008,'x',10)
    add('pearl',bar(joint,q,.044,.039,X))
    add('steel',bar((joint[0],joint[1]-.026,joint[2]),(q[0],q[1]-.026,q[2]),.032,.008,X))
    if index==2:
        # Swivel collar and cable clips.
        disc('steel',(2.179,1.964,3.487),.043,.028,'y',12)
        for dz in (-.062,.062):
            box('rubber',(2.167,1.692,3.339+dz),(.062,.066,.018))
    for c in (p,q):
        disc('rubber',(c[0]+.034,c[1],c[2]),.031,.007,'x',12)
        disc('edge',(c[0]-.039,c[1],c[2]),.012,.005,'x',10)
    for j,c in enumerate([p,q,(2.18,1.42,a)]):
        disc('pearl',c,.041 if j!=1 else .029,.064,'x',10)
        disc('steel',(c[0]-.034,c[1],c[2]),.016,.009,'x',8)
    for d in [0,.017]:
        pts=[(2.33,1.10,a+d),(2.21,1.32,a+d),(x-.03,k,a+d),(joint[0],joint[1]+.022,joint[2]+.025+d),(q[0],q[1],q[2])]
        add('cord' if d else 'black',pipe(pts,.005,4,.052))
    for side in [-1,1]:
        disc('steel',(p[0]-.035,p[1]+side*.023,p[2]),.006,.01,'x',6)
    # Local lamp frame: pitch the lens cluster towards the patient.
    def head(m,b):
        kit.turn(b,'z',-34 if index==1 else -19)
        kit.turn(b,'y',-10 if index==1 else -34)
        if index==2:
            kit.scale(b,1.34,.8,1.12)
            kit.turn(b,'x',-4)
        add(m,kit.move(b,*q),48)
    for k in range(2):
        head('steel',kit.box(.008,.018,.119,(-.061+k*.095,-.059,0)))
    head('pearl',kit.extrude([(-.206,-.046),(-.195,-.017),(-.164,.009),(-.114,.028),(-.056,.031),
                           (.061,.022),(.099,.005),(.112,-.019),(.108,-.072),(.081,-.085),
                           (-.071,-.085),(-.084,-.059),(-.087,-.026),(-.131,-.019),(-.158,-.033)],
                           .143,.012,'xy'))
    head('ivory',kit.box(.146,.009,.117,at=(-.018,-.077,0),bevel=.004))
    # Recessed strip across the underside of the hand grip.
    head('edge',kit.box(.105,.016,.045,at=(-.153,-.027,0),bevel=.006))
    head('lampLens',kit.box(.096,.011,.032,at=(-.156,-.039,0),bevel=.004))
    head('edge',kit.box(.148,.018,.117,at=(.013,-.088,0),bevel=.008))
    for u,v in [(-.034,0),(.037,-.031),(.037,.031)]:
        head('dark',rod(.03,.015,(u,-.098,v),'y',7 if index==3 else 10))
        head('lampLens',kit.move(rod(.024,.008,axis='y',segments=8 if index==3 else 12),u,-.108,v))
        head('lampLens',kit.move(rod(.019,.006,axis='y',segments=6 if index==3 else 8),u,-.114,v))
    if index==2:
        # Parallel underside grip on the wide head.
        head('pearl',kit.box(.213,.021,.053,(-.1385,-.061,.054),.008))
        head('lampLens',kit.box(.183,.014,.042,(-.1455,-.076,.054),.004))
    if index==2:
        # Insulated pull tab and twin guide strips beside the swivel.
        add('pearl',bar((1.883,2.015,3.372),(2.247,1.972,3.45),.034,.026,Z))
        add('lampLens',bar((1.883,2.004,3.372),(2.247,1.961,3.45),.012,.029,Z))
        add('steel',bar((2.247,1.972,3.45),q,.027,.026,Z))
        # Angled inspection window in a raised yoke. The lip shields the doorway.
        start=Vector((2.213,2.133,3.337))
        end=Vector((2.072,2.109,3.516))
        for endcap,root in [(start,(2.228,2.015,3.369)),(end,q)]:
            add('edge',bar(root,endcap,.021,.026,Z))
        add('edge',bar(start,end,.033,.041,Y))
        towards=Vector((-.79,0,-.62))
        add('lampLens',bar(start+towards*.018,end+towards*.018,.006,.021,Y))
        add('lampLens',bar(start+towards*.018-Vector(Y)*.014,end+towards*.018-Vector(Y)*.014,.006,.005,Y))
    for j in range(7):
        head('edge',kit.box(.006,.023,.133,(-.031+j*.014,-.056,0),0))
    add('cord',pipe([(q[0]-.027,q[1]-.06,q[2]+.05),(q[0]+.105,1.588,q[2]+.056),(2.145,1.361,z-.193),
                     (2.244,.64,z+.122),(2.271,.086,z+.10)],.009,6,.074))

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
        add('pearl',bar((1.39,.754 if i==1 else .666,z+s*.383),(1.39,.844 if i==1 else .752,z+s*.383),.093,.059,X))
        disc('rubber',(1.69,.493,z+s*.31),.038,.027,'z')
    if i!=1:
        for x in [1.089,1.139,1.189]:
            box('edge',(x,.417+rise-(x-1.089)*.34,z+.361),(.025,.021,.016))
    box('steel',(1.49,.271+rise,z),(.207,.072,.448))
    if i==1:
        # Pivot cheek closes the gap from the rear of the pan to the shoulder.
        for s in (-1,1):
            add('pearl',kit.extrude([(1.473,.302),(1.57,.305),(1.805,.643),(1.708,.71)],.066,.009,'xy',(0,0,z+.034+s*.29)))
        add('cord',pipe([(1.689,.232,z+.181),(1.839,.09,z+.205),
                         (2.021,.048,z+.291),(2.144,.14,z+.296)],.009,6,.037))
        for t in [-1,1]:
            disc('steel',(1.662,.257,z+t*.245),.023,.025,'z',10)
    line('rubber',(1.52,.24,z),(1.63,.367,z),.031)
    if i==1:
        add('ink',bar((1.941,1.039,z+.034),(2.04,1.182,z+.034),.143,.04,Z))
    else:
        add('ink',bar((1.935,1.134,z),(1.931 if i==0 else 1.924,1.354 if i==0 else 1.18,z),.144,.04,Z))
    label('ink','M-'+str(i+1),(1.35,.417+rise,z+.338),X,Y,.019)
    if i==1:
        # Lift the treatment assembly on its telescopic pedestal. The runner
        # stays on the deck and the upper back stays under the exam head.
        for part in model.nodes[node]['pieces']:
            for pt in part.data.vertices:
                v=pt.co
                lift=min(1,max(0,(v.y-.08)/.22))
                lower=min(1,max(0,(1.32-v.y)/.56))
                toe=min(1,max(0,(.855-v.x)/.29))
                v.x-=.018+.047*lower-.125*toe
                v.y+=lift*(.006+.056*lower-.017*toe)

    node='medbay'
# Narrow louvers screen the longitudinal view along the aisle.
for x in [-.893,.893]:
    box('dark',(x,2.453,3.365),(1.79,.054,.019))
box('dark',(1.348,2.396,2.192),(.224,.02,.015))
box('dark',(1.37,2.436,2.184),(.144,.067,.28))
box('edge',(1.431,2.389,2.019),(.136,.039,.052))
box('lampStrip',(1.431,2.372,2.004),(.115,.014,.021))
# Ceiling carrier between the near and far arches.
for s in [-1,1]:
    box('dark',(s*.902,2.403,3.295),(1.801,.057,.038))
    box('arch',(s*.902,H+.059,3.41),(1.801,.169,.22))
    box('lampStrip',(s*.902+.004,H-.018,3.41),(1.748,.008,.018))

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
box('arch',(2.221,1.115,3.55),(.144,1.44,.066))
box('reveal',(2.178,1.155,3.582),(.048,1.467,.024))
box('lampStrip',(2.178,1.162,3.601),(.017,1.316,.012))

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
                factor=.21 if key=='chair_1' else .49
                if key=='chair_2' and z<3.55:
                    factor=.43
                if key=='chair_2' and z>3.87 and y<.65:
                    factor=.42
                data[k].color=(v*factor,v*factor,v*factor,1)
            if key=='medbay' and surface in ('ivory','pearl','steel','arch','edge','cord','print','reveal','dark'):
                tone=.2 if x>1.8 and z>1.9 else .31
                data[k].color=(v*tone,v*tone,v*tone,1)
            if surface=='panel_map':
                tone=.15 if x<-2.25 or z<.22 else .68
                data[k].color=(v*tone,v*tone,v*tone,1)
            if key=='medbay' and surface=='arch' and (z<.85 or x<-2):
                data[k].color=(v*.145,v*.145,v*.145,1)
            if key=='medbay' and surface in ('garnet','ivory','edge') and x<-1.98:
                data[k].color=(v*.108,v*.108,v*.108,1)
            if surface=='seat':
                # The exam light grazes the top roll of the treatment cushion.
                rim=math.exp(-((z-3.939)/.086)**2-((x-1.29)/.42)**4-((y-.68)/.185)**2)
                side=.29 if key=='chair_1' else .89
                if key=='chair_2' and z<3.55:
                    side=.52
                data[k].color=tuple(min(1,v*(side+rim*c)) for c in (1.08,1.15,1.16))+(1,)
            if surface=='plate_map' and abs(y)<.0001 and z>=0:
                # Diffuse strip return with a tighter core, in linear RGB.
                dx=x+2.158-.387*(z-.665)
                strip=math.exp(-((z-4.12)/1.54)**2)
                streak=strip*(.64*math.exp(-(dx/.058)**2)+.15*math.exp(-(dx/.245)**2))
                spill=.58*math.exp(-((x+.03)/.46)**4-((z-.83)/.83)**2)
                pool=.145*math.exp(-((x-.54)/1.37)**2-((z-4)/2)**2)
                base=.355+pool
                bounce=streak+spill
                data[k].color=tuple(min(1,v*(base+c*bounce)) for c in (.98,1,1.065))+(1,)
    for p in me.polygons:
        if me.materials[p.material_index].name in ('plate_map','grille_map'):
            for k in p.loop_indices:
                uv=me.uv_layers.active.data[k]
                uv.uv=uv.uv/PLATE_TILE
for name,m in model.mats.items():
    tree=m.node_tree
    bs=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
    if name.startswith(('lamp','screen')):
        bs.inputs['Emission Color'].default_value=m.diffuse_color
        bs.inputs['Emission Strength'].default_value=3.9 if name in ('lampStrip','lampLens') else (.19 if name.startswith('screen') else .42)
    if name.endswith('_map'):
        def texture(suffix):
            tex=tree.nodes.new('ShaderNodeTexImage')
            tex.image=bpy.data.images.load(str(ROOT/f'medbay-{name[:-4]}-{suffix}.jpg'))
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
        if mat['name'].endswith('_map'):
            mat['pbrMetallicRoughness']['baseColorFactor']=list(linear('#'+colors[mat['name']]))[:3]+[1.]
    chunk=json.dumps(doc,separators=(',',':')).encode()
    chunk+=b' '*(-len(chunk)%4)
    path.write_bytes(raw[:8]+struct.pack('<II',len(raw)-size+len(chunk),len(chunk))+raw[16:20]+chunk+raw[20+size:])

# Eevee only. Area emitters follow the diffuser strips and the swing heads.
def preview():
    sc=bpy.context.scene
    sc.render.engine='BLENDER_EEVEE'
    sc.eevee.taa_render_samples=16 if EXPORT else 4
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
        l.energy,l.shape,l.size,l.size_y,l.color=power,'RECTANGLE',w,h,color
        ob=bpy.data.objects.new('diffuser',l)
        sc.collection.objects.link(ob)
        ob.location=B(p)
        ob.rotation_euler=(B(t)-B(p)).to_track_quat('-Z','Y').to_euler()
        return l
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
    for p in [(1.952,1.635,1.146),(2.043,1.83,3.343),(2.147,1.83,6.84)]:
        light(p,(1.35,.615,p[2]+.3),2.8,.23,.14,(.56,.92,1))
    light((1.27,1.099,4.219),(1.31,.57,3.883),.45,.34,.087,(1,.99,.95))
    light((1.25,1.25,4.24),(1.42,.64,4),.94,.72,.18,(.85,.99,1))
    light((1.22,1.68,3.56),(1.26,.57,3.79),.85,.71,.13,(.75,.98,1))
    light((-.1,2.16,2.445),(-.19,0,2.641),17,2.56,1.63)
    light((1.32,.64,4.13),(1.24,.57,3.92),1,.56,.26,(.65,.96,1))
    light((1.151,1.069,3.209),(1.24,.63,3.67),.6,.39,.11,(.82,1,1))
    light((1.38,1.03,3.46),(1.14,.63,3.86),1,.61,.17,(.92,1,.98))
    light((1.15,1.28,4.27),(1.2,.84,4.03),.53,.16,.16,(.88,.96,1))
    light((1.45,1.782,1.82),(1.96,1.06,1.705),.75,.56,.15)
    light((1.42,1.951,3.64),(1.91,.95,3.26),.38,.61,.15)
    # Light returned from the ladder well and the long diffusers across the deck.
    light((0,1.32,-.37),(0,.0,.97),14,.68,1.52,(.8,.98,1))
    light((1.07,1.01,3.75),(1.22,.68,3.71),.88,.36,.099,(.98,1,1))
    light((-.43,2.31,1.06),(-.38,0,2.75),9,2.4,1.82,(.24,.67,.75))
    deck=light((-.46,.87,.05),(-.42,0,1.35),84,4.6,4.6,(.52,.995,1.034))
    deck.shape='DISK'
    deck.specular_factor=.009
    deck.use_shadow=False
    deck.diffuse_factor=10.82
    deck.color=(.80,.99,1.23)
    light((.01,.34,-.16),(-.06,0,.95),1,.76,.12,(.84,.94,.98))
    strip=light((-2.135,1.19,.75),(-1.5,0,2.56),2.45,.038,1.41,(.95,.94,1))
    strip.specular_factor=.61
    strip.diffuse_factor=.045
    # A grazing return from the lowest segment extends the broken highlight.
    footlight=light((-2.145,.502,.745),(-1.54,.18,2.7),1.48,.041,.64,(.9,.94,1))
    footlight.diffuse_factor=.03
    footlight.use_shadow=False
    footlight.specular_factor=.025
    upper=light((-2.152,1.476,.688),(-1.51,.08,2.48),7.36,.032,1.15,(.89,.96,1))
    upper.diffuse_factor=.015
    upper.specular_factor=2.63
    upper.use_shadow=False
    ladder_return=light((-.02,1.07,-.305),(.04,0,1.35),11,.707,1.16,(.76,.94,1))
    ladder_return.diffuse_factor=.07
    ladder_return.specular_factor=.22
    ladder_return.use_shadow=False
    for s in (-1,1):
        light((s*2.134,1.25,.72),(s*1.93,1.23,.10),1.09,.099,1.305).use_shadow=False
    light((.01,.42,-.26),(.03,.02,-.69),1.2,.81,.23,(.82,.97,1))
    light((.05,.74,-.23),(.04,0,-.51),2,.83,.39,(.74,.9,1))
    wash=light((-1.819,1.25,.811),(-1.67,1.18,.068),6.85,.079,1.3,(.57,.86,1))
    wash.specular_factor=0
    wash.use_shadow=False
    light((-.36,1.63,.82),(-.45,1.03,.14),1.6,.22,1.45,(.7,.98,1))
    light((.39,1.52,.79),(.45,1.06,.14),1.2,.2,1.45,(.7,.98,1))
    light((0,2.18,-.33),(0,0,-.43),.56,.86,.47,(.85,1,.96))
    for s in (-1,1):
        light((s*2.041,1.22,.678),(s*1.74,1.22,.03),.35,.12,1.37)
    chair_wash=light((1.15,1.59,4.473),(1.18,.60,3.89),2.54,.86,.16,(.84,.98,1))
    chair_wash.specular_factor=1.31
    chair_wash.diffuse_factor=.3
    light((1.373,1.71,4.234),(1.43,.93,3.886),1.04,.45,.086,(.79,.98,1))
    light((.37,1.54,4.396),(.598,.406,3.748),1.35,.57,.11,(.84,.97,1))
    light((1.484,1.766,4.19),(1.37,.615,3.79),1.2,.6,.115,(.82,1,1)).diffuse_factor=.12
    light((1.59,1.53,4.552),(1.23,.66,3.91),2.55,.85,.152,(.91,1,1)).diffuse_factor=.28
    light((1.62,1.518,4.16),(1.42,.59,3.96),2.7,.84,.264,(.75,.97,1)).diffuse_factor=.15
    for m in model.mats.values():
        tree=m.node_tree
        bs=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
        if m.name=='plate_map':
            bs.inputs['Specular IOR Level'].default_value=.39
            bs.inputs['Coat Weight'].default_value=.30
            bs.inputs['Coat Roughness'].default_value=.107
        if m.name.startswith(('lamp','screen')):
            continue
        if m.name in ('pearl','steel','ivory','panel_map','arch','edge','dark','reveal'):
            bs.inputs['Specular IOR Level'].default_value=.17
        if m.name=='panel_map':
            bs.inputs['Specular IOR Level'].default_value=.006
        if m.name=='seat':
            bs.inputs['Coat Weight'].default_value=.18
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
