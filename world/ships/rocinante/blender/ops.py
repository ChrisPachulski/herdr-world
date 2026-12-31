"""The ops deck of the Rocinante as the stills draw it (23 24 25 27 28 29 30), modelled in Blender: writes
ops.glb in the folder above, in the room's own metres (+x to the left of someone walking in, +y up, +z in from
the entry door at z = 0), and its two tiling surfaces beside this file (ops-panel-*.jpg, ops-plate-*.jpg).
blender --background --factory-startup --python world/ships/rocinante/blender/ops.py [-- maps]"""

###############
# Imports
###############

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

###############
# Constants
###############

OUT = os.path.join(HERE, os.pardir, 'ops.glb')
BUDGET = 45000

# Metres, read off the stills through their solved cameras (one solve for all seven). The number after each is
# the still it came from. The room is the same from both ends: a hatch well between two walls of frosted panels,
# a portal frame, a bulkhead of lens panels turned across the room, then the two station bays they share.
FAR_WALL = 11.12                                        # 30 23: door 36-D's face
WALL_TURN, BAY_TURN, LENS_TURN = 11.34, 12.245, 11.795  # what a far z is taken from to give the entry end's: 25 28 24
AISLE, STRIP, DECK, CURB = 1.554, 1.614, 0.092, 1.74    # 25 24 28: the grating's edge, the lit strip's outer edge, the side deck, its hazard line
KNEE = (2.13, 0.93)                                     # 25 28: where the wall turns
SLOPE_X, SLOPE = 2.09, 0.564                            # 25 27 28 30: the upper wall is x = SLOPE_X - SLOPE (y - 1)
PANEL = (1.097, 2.104, 8.64, 0.650, 0.506)              # 27 28 30: the frosted panels' foot, head, first edge, spacing and width
PORTAL = (8.38, 8.61)                                   # 25 27 28
SPREAD = (13.382, 0.676, -3.374)                        # 24 25 23 30: the lens bulkhead is x = a - b (y - 1) + c (z - 5.1)
LENS = {                                                # 24 25 23: each lens panel's corners as (y, z)
    'diamond': [(2.528, 8.176), (1.837, 8.124), (1.07, 8.381), (2.189, 8.352)],
    'triangle': [(1.72, 8.118), (1.066, 8.080), (1.062, 8.333)],
    'low': [(0.915, 8.365), (0.93, 8.075), (0.78, 8.045), (0.44, 8.09), (0.36, 8.36)],
}
RIBS = (4.52, 6.122, 7.725)                                 # 24 25
RIB = [(1.38, 2.90), (2.66, 2.62), (3.009, 2.291), (3.036, 1.755), (3.98, 0.743), (3.998, 0.379), (3.88, 0.092)]  # 24 25: a rib's inner edge
BAR = [(3.19, 2.11), (3.05, 2.19)]                          # 24 25: a station's light bar
SIGN = [(3.285, 1.90), (3.20, 2.05)]                        # 24: the red sign under it
GRID = (3.96, 0.839)                                        # 25: the grating's cross-members
WELLS = {'entry': (0.0, 1.40, 3.16), 'far': (-0.51, 9.47, 10.75)}  # 28 25; 23 27 30: middle, near and far edge
WELL, RAIL = 0.528, 0.90                                    # 28
FOOT, RISE, RUN, TREADS, WIDE = 4.89, 0.2953, 0.1654, 10, 0.325  # 25 24: the ladder
GANTRY = 2.95                                               # 25: its deck
LOW = (2.28, 8.62)                                          # 30 27 25: the low grating over the far well
COAMING = (1.38, 2.90)                                      # 25: the opening to the deck above
UPPER = [(1.38, 2.90), (1.79, 3.45), (1.79, 4.42), (1.20, 5.05), (0, 5.05)]  # 25: the arches of the deck above
UPPER_END = 11.7                                            # 25
TABLE = (-0.22, 8.08, 1.05, 0.61, 0.966)                     # 27 30: middle x and z, across, deep, high
COUCHES = [(1, 6.62), (-1, 6.62), (1, 5.32), (-1, 5.24)]    # 25 24: side and z
HEX = {                                                     # the stills' own pixels, with the cyan light taken off what is painted
    'panel_map': '#333B42', 'panel_map_light': '#66747A', 'panel_map_dark': '#1D2327', 'plate_map': '#2C3539', 'trim': '#8FA3A6', 'steel': '#9AA8AB', 'grate': '#76807F',
    'black': '#0C0F12', 'rubber': '#273135', 'shellBlack': '#0A0C0F', 'chrome': '#B9C4C8', 'hose': '#5C6C70', 'pit': '#0D1316', 'pipe': '#2D383D', 'red': '#7C2326', 'redLine': '#7A2A2C',
    'sign': '#7E3A46', 'signInk': '#2F4650', 'hazard': '#FFCE23', 'case': '#BA4635', 'net': '#39464A', 'cable': '#2C5FA8', 'doorFar': '#7E8890', 'doorEntry': '#5E8DA0', 'label': '#B79A62', 'paper': '#B9C3C6',
    'lampStrip': '#79FAFF', 'lampFrost': '#EBF9FF', 'lampFrostDim': '#EBF9FF', 'lampFrostMid': '#EBF9FF', 'lampEdge': '#C9E6E6', 'lampLens': '#22CBFF', 'lampLensHot': '#CBF8FF', 'lampLensLow': '#2689C6', 'lampBar': '#EAF7F4', 'lampSpot': '#F2FBFF',
    'lampArch': '#D9F4FF', 'lampRim': '#156384', 'lampLensBack': '#0D477C', 'lampRed': '#FF476D', 'lampBlue': '#388CFF', 'lampTable': '#FEF6FF', 'lampWell': '#C9DAD2',
    'screen': '#223153', 'screenInk': '#A6CCFF', 'screenPink': '#DC518E', 'screenOrange': '#E3A463', 'screenPale': '#E7F2FF', 'screenTable': '#4C7297',
}

###############
# Functions
###############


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
        # A flush countersink needs only the return from the chamfer.
        low = [bm.verts.new((*p, foot)) for p in loop] if depth - bevel - foot > .00001 else None
        mid = [bm.verts.new((*p, depth - bevel)) for p in loop]
        for a, b in ([(low, mid), (mid, top)] if s > 0 else [(mid, low), (top, mid)]):
            if a is not None and b is not None:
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


def shoulder(w, h, d, at, axis, sign, radius):
    """Ease the two outward edges of the clamped part. Leave the mounting side flush."""
    bm = kit.box(w, h, d, at=at, bevel=0)
    edges = [e for e in bm.edges if all((v.co[axis]-at[axis])*sign > 0 for v in e.verts)
             and abs(e.verts[0].co.y-e.verts[1].co.y) > .001]
    bmesh.ops.bevel(bm, geom=edges, offset=radius, segments=1, affect='EDGES')
    return bm


def bx(x0: float, x1: float, y0: float, y1: float, z0: float, z1: float, bevel: float = 0.0) -> bmesh.types.BMesh:
    """A box between two corners."""
    return kit.box(x1 - x0, y1 - y0, z1 - z0, at=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), bevel=bevel)


def against(bm, axis, sign):
    # Discard the mounting face where the pressing beds against hard backing.
    bm.normal_update()
    mounting = [f for f in bm.faces if f.normal[axis]*sign > .999]
    bmesh.ops.delete(bm,geom=mounting,context='FACES')
    return bm


def pad(x0: float, x1: float, y0: float, y1: float, z0: float, z1: float) -> bmesh.types.BMesh:
    """A block standing on something: a box without its back (z0)."""
    bm = bx(x0, x1, y0, y1, z0, z1)
    # Only the top and the four walls are visible from outside the carrier.
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -0.5], context='FACES')
    return bm


def rod(r: float, h: float, at: tuple, axis: str = 'y', capped: bool = True) -> bmesh.types.BMesh:
    """Turned hardware. Omit end discs captured inside housings."""
    segments = 24
    bm = kit.lathe([(r, -h / 2), (r, h / 2)], segments)
    for sign in ((-1, 1) if capped else ()):
        rim = [v for v in bm.verts if sign*v.co.y > 0]
        cap = bm.faces.new(rim)
        cap.normal_update()
        if cap.normal.y*sign < 0:
            cap.normal_flip()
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
    # The concealed ends of rail stock terminate in a clamp or mating tube.
    bm = kit.tube(path + [pts[-1]], r, segments, 1)
    if segments >= 24:
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if len(f.verts)>4],context='FACES')
    return bm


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


def grating(x0: float, x1: float, z0: float, z1: float, y: float, cell: float = 0.045, deep: float = 0.012, thick: float = 0.010, cross: bool = True, longitudinal: bool = True) -> bmesh.types.BMesh:
    """See-through square grating: flat bars one way laid deep under flat bars the other."""
    bm = bmesh.new()

    def strip(a: tuple, b: tuple, side: Vector) -> None:
        a, b = Vector(a), Vector(b)
        s = side * thick / 2
        p, q = ([bm.verts.new(c + o) for c in (a, b)] for o in (-s, s))
        bm.faces.new((p[0], p[1], q[1], q[0]))
    nx, nz = max(1, round((x1 - x0) / cell)), max(1, round((z1 - z0) / cell))
    for i in range(1, nx if longitudinal else 1):
        x = x0 + (x1 - x0) * i / nx
        strip((x, y, z1), (x, y, z0), Vector((-1, 0, 0)))
    for i in range(1, nz if cross else 1):
        z = z0 + (z1 - z0) * i / nz
        strip((x0, y - deep, z), (x1, y - deep, z), Vector((0, 0, -1)))
    bm.normal_update()
    if sum(f.normal.y for f in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


def lenses(loop: list, pitch: float) -> list:
    """The middles of the hexagons that fit in a loop, each with how far it lies from the loop's first edge."""
    loop = wound(loop)
    xs, ys = [p[0] for p in loop], [p[1] for p in loop]
    out = []
    a, b = Vector(loop[0]), Vector(loop[1])
    for r in range(int((max(ys) - min(ys)) / (pitch * 0.866)) + 1):
        for c in range(int((max(xs) - min(xs)) / pitch) + 1):
            p = Vector((min(xs) + pitch * (c + 0.5 * (r % 2)), min(ys) + pitch * 0.866 * r))
            if all((Vector(q) - Vector(o)).normalized().cross(p - Vector(o)) > pitch * 0.36 for o, q in zip(loop, loop[1:] + loop[:1])):
                out.append(p)
    return out


def hexes(points: list, r: float, h: float, z: float, sides: tuple) -> bmesh.types.BMesh:
    """Prismatic lenses with a bright ridge down the middle."""
    bm = bmesh.new()
    for p in points:
        ring = [bm.verts.new((p.x + r * math.sin(k * math.pi / 3), p.y + r * math.cos(k * math.pi / 3), z)) for k in range(6)]
        # The ridge divides two trapezoids. Both faces catch the light at the crest.
        ring[0].co.z += h
        # Offset the second end of the crest. This leaves a tiny glint
        # on alternating facets instead of repeating identical long bars.
        ring[3].co.z += h*(.72+.24*math.sin(99*p.x+121*p.y))
        for i in sides:
            bm.faces.new(tuple(ring[j] for j in i))
    bm.normal_update()
    return bm


STROKES = {                                                 # stencil letters as lines on a 2 by 4 grid
    'A': [(0, 0, 0, 4), (0, 4, 2, 4), (2, 4, 2, 0), (0, 2, 2, 2)], 'C': [(2, 4, 0, 4), (0, 4, 0, 0), (0, 0, 2, 0)], 'D': [(0, 0, 0, 4), (0, 4, 1.6, 4), (2, 3.6, 2, 0.4), (1.6, 0, 0, 0)],
    'E': [(2, 4, 0, 4), (0, 4, 0, 0), (0, 0, 2, 0), (0, 2, 1.6, 2)], 'F': [(2, 4, 0, 4), (0, 4, 0, 0), (0, 2, 1.6, 2)], 'G': [(2, 4, 0, 4), (0, 4, 0, 0), (0, 0, 2, 0), (2, 0, 2, 2)], 'H': [(0, 0, 0, 4), (2, 0, 2, 4), (0, 2, 2, 2)],
    'M': [(0,0,0,4),(0,4,1,1.6),(1,1.6,2,4),(2,4,2,0)], 'I': [(1, 0, 1, 4)], 'K': [(0, 0, 0, 4), (2, 4, 0, 2), (0, 2, 2, 0)], 'L': [(0, 4, 0, 0), (0, 0, 2, 0)], 'N': [(0, 0, 0, 4), (0, 4, 2, 0), (2, 0, 2, 4)], 'O': [(0, 0, 0, 4), (0, 4, 2, 4), (2, 4, 2, 0), (2, 0, 0, 0)],
    'P': [(0, 0, 0, 4), (0, 4, 2, 4), (2, 4, 2, 2), (2, 2, 0, 2)], 'R': [(0, 0, 0, 4), (0, 4, 2, 4), (2, 4, 2, 2), (2, 2, 0, 2), (0.8, 2, 2, 0)], 'S': [(2, 4, 0, 4), (0, 4, 0, 2), (0, 2, 2, 2), (2, 2, 2, 0), (2, 0, 0, 0)],
    'T': [(0, 4, 2, 4), (1, 4, 1, 0)], 'U': [(0, 4, 0, 0), (0, 0, 2, 0), (2, 0, 2, 4)], 'V': [(0, 4, 1, 0), (1, 0, 2, 4)], 'W': [(0, 4, 0.4, 0), (0.4, 0, 1, 3), (1, 3, 1.6, 0), (1.6, 0, 2, 4)], '-': [(0.3, 2, 1.7, 2)],
    '0': [(0, 0, 0, 4), (0, 4, 2, 4), (2, 4, 2, 0), (2, 0, 0, 0)], '1': [(1, 0, 1, 4)], '2': [(0, 4, 2, 4), (2, 4, 2, 2), (2, 2, 0, 2), (0, 2, 0, 0), (0, 0, 2, 0)], '3': [(0, 4, 2, 4), (2, 4, 2, 0), (2, 0, 0, 0), (0.4, 2, 2, 2)],
    '4': [(0, 4, 0, 2), (0, 2, 2, 2), (2, 4, 2, 0)], '5': [(2, 4, 0, 4), (0, 4, 0, 2), (0, 2, 2, 2), (2, 2, 2, 0), (2, 0, 0, 0)], '6': [(2, 4, 0, 4), (0, 4, 0, 0), (0, 0, 2, 0), (2, 0, 2, 2), (2, 2, 0, 2)], '7': [(0, 4, 2, 4), (2, 4, 0.8, 0)], '8': [(0, 0, 0, 4), (0, 4, 2, 4), (2, 4, 2, 0), (2, 0, 0, 0), (0, 2, 2, 2)],
    '9': [(2, 2, 0, 2), (0, 2, 0, 4), (0, 4, 2, 4), (2, 4, 2, 0), (2, 0, 0, 0)], ' ': [],
}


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


###############
# The two tiling surfaces: a relief in metres, its colour laid by the relief, its slopes as a normal map
###############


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
    save(f'ops-{name}-color', colour, 84)
    save(f'ops-{name}-normal', n / np.linalg.norm(n, axis=-1, keepdims=True) * 0.5 + 0.5, 84)


PANEL_TILE, PLATE_TILE = 1.0, 0.32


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
    # A folded sheet has a scribed reveal, a rubbed edge and a brushed
    # grain parallel to its long axis. Keep the joint periodic at the UV cut.
    edge = np.minimum(np.minimum(x,1-x), np.minimum(up,1-up))
    cut = np.clip((.003-edge)*510,0,1)
    burnish = np.exp(-((edge-.005)/.0025)**2) * np.clip(.67+.3*rub,0,1)
    brush = noise(n,PANEL_TILE,.001,.18,16,.76)
    h += .000039*brush + .00019*burnish - .0016*cut
    tone += .025*brush + .09*burnish - .43*cut
    # Recessed drive collars at the corners. A narrow bright shoulder
    # and the shallow slot share the same height field as the brushed sheet.
    dx, dy = np.abs(x-.5)-.465, np.abs(up-.5)-.465
    radius = np.hypot(dx,dy)
    well = np.clip((.009-radius)*720,0,1)
    collar = np.clip((.006-radius)*850,0,1)
    slot = np.clip((.0014-np.abs(dx+.38*dy))*950,0,1)*collar
    h += -.0013*well + .0011*collar - .0008*slot
    # Rolled grain and fretting across the two runs beside each panel joint.
    fade = np.clip(1-edge/.043,0,1)
    wear = fade*np.clip(.46*rub+.19*fine,0,1)
    hair = np.exp(-((edge-.014)/.0016)**2)
    # Paired roll marks and a narrow clearance groove on pressed panels.
    crease = np.exp(-((edge-.079)/.0019)**2)
    ticks = (np.abs((x*32)%1-.5)<.22) & (np.abs(up-.065)<.003)
    h -= .00033*crease + .00012*ticks
    tone += .075*ticks - .16*crease
    h += .000058*wear - .00033*hair + .000018*brush
    tone += .19*wear - .20*hair + .025*brush
    tone += -.42*well + .56*collar - .48*slot
    # Elongated tooling marks across the return of the folded seam.
    mill = noise(n,PANEL_TILE,.0015,.11,24,.86)
    scuff = np.clip(1-edge/.032,0,1)*np.clip(.45*mill+.27*broad,0,1)
    h += .000043*mill + .00008*scuff
    tone += .038*mill + .19*scuff
    tile('panel', h, PANEL_TILE, tone[..., None] * np.array([0.98, 1.0, 1.01], np.float32))
    if 'panel' in sys.argv:
        return
    k = 8                                                   # bars across the tile, each its cell's long way, by turns
    cu, cv = x * k, up * k
    odd = (np.floor(cu) + np.floor(cv)) % 2
    a, b = cu % 1 - 0.5, cv % 1 - 0.5
    u, v = np.where(odd > 0, a + b, a - b) * 0.7071, np.where(odd > 0, a - b, a + b) * 0.7071
    lift = np.clip((1 - (u / 0.46) ** 2 - (v / 0.13) ** 2) * 2.2, 0, 1)
    worn = np.clip(noise(n, PLATE_TILE, 0.004, 0.12, 6, 1.2) * 0.35 + 0.55, 0, 1)
    fine = noise(n, PLATE_TILE, 0.0008, 0.005, 7, 0.6)
    h = 0.0013 * lift + 0.00002 * fine
    tone = 0.62 + 0.02 * fine + 0.05 * noise(n, PLATE_TILE, 0.03, 0.3, 8, 1.2) + 0.30 * np.clip(lift * 1.6 - 0.6, 0, 1) * worn
    bed = np.clip(1-lift*2,0,1)
    h += bed*.000065*fine
    tone += .13*lift*worn - .115*bed
    # Compressed flats at the crown of the tread, with a bright leading facet.
    flank = np.exp(-((lift-.71)/.22)**2)
    tone += .074*flank - .044*bed
    h += .000093*flank
    # Bare steel breaking through the zinc on the upper knuckles.
    scuff = np.clip(lift-.4,0,1)*np.maximum(brush,0)
    h -= .000084*scuff
    tone += .12*scuff
    tile('plate', h, PLATE_TILE, tone[..., None] * np.array([0.98, 1.0, 1.0], np.float32))


###############
# The model
###############

kit.reset()
if 'maps' in sys.argv or 'panel' in sys.argv or any(not os.path.isfile(os.path.join(HERE, f'ops-{kind}-{layer}.jpg'))
                             for kind in ('panel', 'plate') for layer in ('color', 'normal')):
    maps()
if '--' in sys.argv and any(flag in sys.argv[sys.argv.index('--') + 1:] for flag in ('panel','maps')):
    sys.exit(0)
kit.reset()
model = kit.Model('ops', {name: (linear(text), 0.6, 0.0) for name, text in HEX.items()}, {'rays': 18, 'reach': 0.4, 'floor': 0.0})
model.node('ops')
ALONG = (0, 0, 1)


def put(material: str, bm: bmesh.types.BMesh, sides: tuple = (1, -1), ends: float | None = None, only: str = '', node: str = 'ops', smooth: float = 30.0) -> None:
    """One piece, drawn for the far end's x > 0, put on each side asked for; ends (WALL_TURN or BAY_TURN) puts it
    at the entry end too, or, with only='entry', there alone."""
    for side in sides:
        for turned in ((False, True) if ends is not None and not only else (only == 'entry',)):
            one = kit.copy(bm)
            if side < 0:
                kit.mirror(one, 'x')
            if turned:
                kit.move(kit.mirror(one, 'z'), z=ends)
            one.normal_update()
            model.add(node, material, one, smooth)
    bm.free()


def words(material: str, text: str, high: float, at: tuple, u: tuple, v: tuple, side: int = 1, turned: float | None = None, node: str = 'ops', heavy: float = 0.16) -> None:
    """A stencil centred on a point of the far end's x > 0 face, reading right whichever side and end it is put on."""
    bm = stencil(text, -(len(text) * 3 - 1) * high / 8, -high / 2, high, 0.0, heavy)
    if (side < 0) != (turned is not None):
        kit.mirror(bm, 'x')
    put(material, stood(bm, at, u, v), (side,), turned, 'entry' if turned is not None else '', node)


def webbing(points, half_width):
    """Double-sided textile tape. Its anchors grip the ends inside the fittings."""
    bm = bmesh.new()
    path = [Vector(p) for p in points]
    rows = []
    for i, point in enumerate(path):
        along = path[min(i+1,len(path)-1)] - path[max(0,i-1)]
        across = along.cross(Vector((0,0,1))).normalized()*half_width
        rows.append([bm.verts.new(point+across),bm.verts.new(point-across)])
    for (a,b),(c,d) in zip(rows,rows[1:]):
        bm.faces.new((a,b,d,c))
    bm.normal_update()
    return bm


def run(material: str, path: list, z0: float, z1: float, ends: float | None = None, only: str = '', cuts: int = 1) -> None:
    """A plain lining along z over an (x, y) path drawn bottom to top, facing the room."""
    bm = bmesh.new()
    zs = [z0 + (z1 - z0) * i / cuts for i in range(cuts + 1)]
    rows = [[bm.verts.new((x, y, z)) for z in zs] for x, y in path]
    for a, b in zip(rows, rows[1:]):
        for i in range(cuts):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    bm.normal_update()
    put(material, bm, ends=ends, only=only)


def floor_face(loop: list, y: float) -> bmesh.types.BMesh:
    """A flat face over (x, z) points, looking up."""
    return stood(sheet([(-x, z) for x, z in loop]), (0, y, 0), (-1, 0, 0), (0, 0, 1))


def slope_x(y: float) -> float:
    return SLOPE_X - SLOPE * (y - 1)


TALL = 2.92
UP = math.hypot(SLOPE, 1)
WALL = ((*KNEE, 0), ALONG, (-SLOPE, 1, 0))                  # the frosted wall's own x is z, its y up the slope from the knee
FOOT_X = 1.66
LOWER = ((FOOT_X, DECK, 0), ALONG, (KNEE[0] - FOOT_X, KNEE[1] - DECK, 0))
LOWER_LONG = math.hypot(KNEE[0] - FOOT_X, KNEE[1] - DECK)
up = lambda y: (y - KNEE[1]) * UP
SECTION = [(FOOT_X, DECK), KNEE, (slope_x(TALL), TALL)]

###############
# The frosted walls: four lit panels behind black bars, consoles on the slope under them
###############

foot, head, first, step, wide = PANEL
glass = [rect(first + i * step, up(foot), first + i * step + wide, up(head)) for i in range(4)]
rng = np.random.default_rng(27)
for only, z1 in (('', FAR_WALL), ('entry', WALL_TURN)):
    top = up(TALL)
    put('panel_map_dark', stood(framed(rect(PORTAL[1] - 0.02, 0, z1, top), glass, 0.030, 0.008), *WALL), ends=WALL_TURN, only=only or 'far')
    if only:                                                # 25: the plain grey panels over them
        for i in range(4):
            put('panel_map', stood(framed(rect(first + i * step - 0.03, up(head) + 0.05, first + i * step + wide + 0.03, top - 0.06), [], 0.045, 0.008), *WALL), ends=WALL_TURN, only=only)
# 27, 30: the blurred edges of the machinery behind the diffuser. Each pane has
# its own silhouettes. The corner colours blend through the three glass grades.
def transmission(i, u, v):
    """Soft shadows of the backplane behind opal glass (25, 27, 30)."""
    x = u if i % 2 else 1-u
    y = v + (0, .094, -.06, .053)[i]
    light = 1.0
    # Bus block, crossbar and terminal. Keep their shadows square at the middle.
    top = (.17,.81,.084,.09)
    middle = (.82,.58,.21,.125)
    beam = (.49,.38,.54,.045)
    terminal = (.15,.16,.07,.12)
    if i == 1:
        top, terminal = (.26,.85,.12,.09), (.82,.18,.12,.06)
    elif i == 2:
        beam, middle = (.66,.40,.31,.051), (.14,.61,.19,.12)
    for a,b,w,h in (top,middle,beam,terminal):
        dx = max(0, abs(x-a)-w/2)
        dy = max(0, abs(y-b)-h/2)
        shadow = math.exp(-((dx/.135)**2 + (dy/.074)**2))
        light *= 1-(.94 if i in (0,3) else .86)*shadow
    border = min(u,1-u,v,1-v)
    return (.05+.95*light)*(.44+.56*min(1,border/.162))


for i, w in enumerate(glass):
    (a, b), (c, d) = w[0], w[2]
    layers = {name: bmesh.new() for name in ('lampFrost','lampFrostMid','lampFrostDim')}
    nx, ny = 3, 6
    # Keep tile boundaries aligned for continuous interpolation in the diffuser.
    for j in range(nx):
        for k in range(ny):
            value = transmission(i,(j+.5)/nx,(k+.5)/ny)
            name = 'lampFrost' if value>.67 else 'lampFrostMid' if value>.34 else 'lampFrostDim'
            bm = layers[name]
            bm.faces.new([bm.verts.new((a+(c-a)*u/nx,b+(d-b)*v/ny,.004))
                          for u,v in ((j,k),(j+1,k),(j+1,k+1),(j,k+1))])
    for name,bm in layers.items():
        put(name, stood(bm,*WALL), ends=WALL_TURN)
    put('black', stood(sheet(rect(c + .045,.02,c + step - wide - .045,up(head) + .10),.032), *WALL), ends=WALL_TURN)
    put('trim', stood(ring(w, .018, .014), *WALL), ends=WALL_TURN)
    # Fine lower reveal and the return along the column, seen in 27 and 30.
    put('steel', stood(sheet(rect(a, b-.019, c, b-.009), .009), *WALL), ends=WALL_TURN)
    put('panel_map_light', stood(sheet(rect(c+.015, b, c+.023, d), .012), *WALL), ends=WALL_TURN)
    # Captive pins through the corners of the glass retaining lip.
    for u,v in ((a+.008,b+.014),(c-.008,b+.014),(a+.008,d-.014),(c-.008,d-.014)):
        put('chrome', stood(sheet([(u-.006,v),(u,v-.009),(u+.006,v),(u,v+.009)],.015),
                             *WALL),ends=WALL_TURN)
    for z in (a + 0.086, c - 0.086):                          # two long handles to a panel
        s0, s1 = b + 0.205 * (d - b), b + 0.63 * (d - b)
        pull = pipe([(z, s0, .075), (z, s1, .075)], .012, 24)
        put('rubber', stood(pull, *WALL), ends=WALL_TURN,smooth=42)
        for s in (s0, s1):
            # Saddle with the mounting back open against the glass.
            saddle = pad(z-.016,z+.016,s-.022,s+.022,.004,.088)
            bmesh.ops.delete(saddle,geom=[f for f in saddle.faces if abs(f.normal.y)>.99],context='FACES')
            put('black',stood(saddle,*WALL),ends=WALL_TURN)
            # Slit in the folded clamp over each end of the pull.
            put('steel', stood(sheet(rect(z-.014, s-.005, z+.014, s+.005), .089), *WALL), ends=WALL_TURN)

UNITS = [(8.68, 9.22), (9.42, 9.96), (10.16, 10.70)]        # 28 25: the consoles
holes = [rect(a, 0.13, b, 0.82) for a, b in UNITS]
for only, z1 in (('far', FAR_WALL), ('entry', WALL_TURN)):
    put('panel_map_dark', stood(framed(rect(PORTAL[1], -0.01, z1, LOWER_LONG + 0.01), holes, 0.030, 0.008), *LOWER), ends=WALL_TURN, only=only)
for k, (a, b) in enumerate(UNITS):
    on = lambda bm: stood(bm, *LOWER)
    put('black', on(sheet(rect(a, 0.13, b, 0.82), 0.004)), ends=WALL_TURN)
    # The control bank is flush behind its raised aluminium lip.
    reveal = framed(rect(a-.012,.118,b+.012,.832), [rect(a,.13,b,.82)], .036, .003, .028)
    # Outer vertical walls of the reveal are bedded into the lining.
    bmesh.ops.delete(reveal,geom=[p for p in reveal.faces if abs(p.normal.z)<.01
                     and min(v.co.z for v in p.verts)<.029],context='FACES')
    put('trim', on(reveal), ends=WALL_TURN)
    for i in range(2 if k != 1 else 1):
        i += k == 1
        # Rockers share a recessed carrier. The bank sits behind the lip.
        put('panel_map_dark',on(sheet(rect(a+.10+i*.21,.17,a+.28+i*.21,.736),.006)),ends=WALL_TURN)
        for j in range(5):
            put('panel_map', on(sheet(rect(a+.1+i*.21,.17+j*.12,a+.28+i*.21,.25+j*.12),.0066)), ends=WALL_TURN)
    put('lampRed', on(pad(a + 0.035, a + 0.065, 0.62, 0.65, 0.004, 0.034)), ends=WALL_TURN)
    # Narrow metal legend plate over the switch bank in 28.
    put('label', on(sheet(rect(a+.115,.765,a+.265,.782),.0045)),ends=WALL_TURN)
    put('chrome', on(sheet(rect(a+.043,.609,a+.058,.616),.035)),ends=WALL_TURN)
    if k == 1:                                              # 28 25: the dial with its bright latch, and the blue lamp
        dial = kit.turn(kit.lathe([(.115,.0),(.085,.035),(0,.02)],24), 'x', 90)
        put('chrome', on(kit.move(dial, a + 0.14, 0.44, 0.004)), ends=WALL_TURN)
        put('rubber', on(bx(a + 0.12, a + 0.16, 0.38, 0.50, 0.02, 0.05)), ends=WALL_TURN)
        put('lampBlue', on(bx(a + 0.05, a + 0.09, 0.20, 0.24, 0.004, 0.03)), ends=WALL_TURN)
        put('lampSpot', on(bx(a + 0.10, a + 0.17, 0.74, 0.77, 0.02, 0.05)), ends=WALL_TURN)

###############
# The portal frames, with their bars and plates
###############

put('panel_map', swept(SECTION, PORTAL[0], PORTAL[1], -0.12, 0.19), ends=WALL_TURN)
put('black', stood(bx(8.575, 8.59, 0.0, up(TALL), 0.06, 0.074), *WALL), ends=WALL_TURN)
for z in (8.43, 8.545):                                     # 28 30: a pair of grab bars above the turn and a pair below
    for wall, low, high in ((WALL,up(1.37),up(1.80)),(LOWER,.21,.66)):
        put('steel',stood(bar((z,low,.115),(z,high,.115),.022,.022,(0,0,1)),*wall),ends=WALL_TURN)
        for y in (low,high):
            put('trim',stood(pad(z-.015,z+.015,y-.015,y+.015,.04,.126),*wall),ends=WALL_TURN)
PLATES = {(1, ''): 'DL-880', (-1, ''): 'FV-386', (1, 'entry'): 'SP-647', (-1, 'entry'): 'HC-1270'}  # 30 27 25
for (side, only), text in PLATES.items():
    at = Vector((*KNEE, 0)) + Vector((-SLOPE, 1, 0)).normalized() * up(2.08) + Vector((-1, -SLOPE, 0)).normalized() * 0.071 + Vector((0, 0, 8.475))
    turned = WALL_TURN if only else None
    put('black', stood(bx(-0.075, 0.075, -0.13, 0.10, 0, 0.006), at, *WALL[1:]), (side,), WALL_TURN, only or 'far')
    put('label', stood(sheet(rect(-0.05, -0.03, 0.05, 0.08), 0.008), at, *WALL[1:]), (side,), WALL_TURN, only or 'far')
    for x, y in ((-0.04, 0.035), (0.01, 0.035), (-0.04, -0.02), (0.01, -0.02)):
        put('black', stood(sheet(rect(x, y, x + 0.03, y + 0.03), 0.010), at, *WALL[1:]), (side,), WALL_TURN, only or 'far')
    n = Vector((-1, -SLOPE, 0)).normalized()
    words('paper', text, 0.030, at + n * 0.010 - Vector((-SLOPE, 1, 0)).normalized() * 0.075, ALONG, WALL[2], side, turned)

###############
# The lens bulkheads
###############

sa, sb, sc = SPREAD
run('panel_map_dark', [(FOOT_X, DECK), (KNEE[0] + 0.10, KNEE[1] - 0.02), (slope_x(TALL) + 0.12, TALL)], WALL_TURN - PORTAL[0] - 0.02, LENS_TURN - 8.30)
SPREAD_AT = Vector((sa + sc * (8.35 - 5.1), 1.0, 8.35))
SPREAD_U = Vector((sc, 0, 1)).normalized()                  # towards the axis
SPREAD_N = Vector((1, sb, -sc)).normalized() * -1           # into the room
SPREAD_V = SPREAD_N.cross(SPREAD_U)
SPREAD_ON = (SPREAD_AT, SPREAD_U, SPREAD_V)


def spread(p: tuple) -> tuple[float, float]:
    """A point of the bulkhead given as (y, z), on its own face."""
    y, z = p
    d = Vector((sa - sb * (y - 1) + sc * (z - 5.1), y, z)) - SPREAD_AT
    return d.dot(SPREAD_U), d.dot(SPREAD_V)


def spread_at(x: float, y: float) -> tuple[float, float]:
    """The same for a point given as (x, y)."""
    return spread((y, 5.1 + (x - sa + sb * (y - 1)) / sc))


REST = [(1.40, 2.98), (2.72, 2.70), (3.12, 2.34), (3.16, 1.76), (4.10, 0.76), (4.10, DECK - 0.1)]
INNER = {'far': [(FOOT_X - 0.04, DECK - 0.1), (KNEE[0] - 0.02, KNEE[1]), (slope_x(TALL) - 0.02, TALL)], 'entry': [(FOOT_X, DECK - 0.1), (KNEE[0] + 0.09, KNEE[1]), (slope_x(TALL) + 0.10, TALL)]}  # 25 sees nothing of the entry end's
windows = {name: eased([spread(p) for p in corners], 0.07, 2) for name, corners in LENS.items()}
for only, inner in INNER.items():
    put('panel_map_dark', stood(framed([spread_at(x, y) for x, y in inner + REST], list(windows.values()), 0.05, 0.012), *SPREAD_ON), ends=LENS_TURN, only=only)
# 30: rolled edge of the sloping brace in front of the cargo web.
# It crosses the forward cheek of the far station rib.
brace = [(3.24,.48),(2.51,2.51)]
put('panel_map_light', swept(brace,7.05,7.576,-.032,.058),ends=BAY_TURN)
put('redLine',bar((3.233,.48,7.579),(2.503,2.51,7.579),.011,.01,(0,0,1)),ends=BAY_TURN)
for name, loop in windows.items():
    hot = Vector(spread(LENS[name][0]))
    put('lampLensBack', stood(sheet(loop, 0.012), *SPREAD_ON), ends=LENS_TURN)
    if name == 'diamond':
        # A narrow emitter in the return of the diamond catches the eye in 30.
        lo, hi = [Vector(spread(p)) for p in LENS[name][:2]]
        axis = (hi-lo).normalized()
        side = Vector((-axis.y,axis.x))
        put('lampLensHot', stood(sheet([lo+.084*axis+.011*side, hi-.084*axis+.014*side, hi-.084*axis+.043*side,
                                       lo+.084*axis+.043*side],.038), *SPREAD_ON), ends=LENS_TURN)
    if name == 'triangle':
        lo, hi = [Vector(spread(p)) for p in LENS[name][:2]]
        axis = (hi-lo).normalized()
        side = Vector((-axis.y,axis.x))
        put('lampLensHot', stood(sheet([lo+.077*axis+.010*side,hi-.059*axis+.010*side,
                                        hi-.059*axis+.023*side,lo+.077*axis+.023*side],.038),
                                  *SPREAD_ON), ends=LENS_TURN)
    along = (Vector(spread(LENS[name][1])) - hot).normalized()
    middles = lenses(loop, 0.106 if name != 'low' else 0.134)
    # Each circuit grade is shared across the four banks.
    grades = ['lampLensBack','lampLensLow','lampLens','lampLensHot']
    bands = [[] for _ in grades]
    for p in middles:
        # The short edge beside the return picks up the tube.
        edge = abs(along.cross(p-hot))
        grade = 3 if edge < .087 else 2 if edge < .41 else 1
        bands[1 if name == 'low' else grade].append(p)
    size = 0.0611 if name != 'low' else 0.075
    for i, cells in enumerate(bands):
        if not cells:
            continue
        put(grades[i], stood(hexes(cells, size, .022, .013,
                                     ((3,2,1,0),(0,5,4,3))), *SPREAD_ON), ends=LENS_TURN)
eye = Vector(spread_at(1.62, 2.60))                         # 25 27: the dark eight-sided plate over the diamond
put('black', stood(framed([(eye.x + 0.15 * math.cos((k + 0.5) * math.pi / 4), eye.y + 0.15 * math.sin((k + 0.5) * math.pi / 4)) for k in range(8)], [], 0.065, 0.065), *SPREAD_ON), ends=LENS_TURN)
for low, high, deep in ((DECK, 0.40, 0.42), (0.41, 0.70, 0.38)):  # 24 25 23 29: red cases under a net
    front = 8.02 - deep
    put('case', stood(framed(rect(-3.35,low,-2.34,high), [], deep,.018),
                       (0,0,8.02),(-1,0,0),(0,1,0)), ends=LENS_TURN)
    put('red', bx(2.334, 3.356, high-.086, high-.071, front-.009, 8.024), ends=LENS_TURN)
    for x in (2.37, 2.77, 3.00, 3.30):
        # Folded channels spot-welded to the side, open at the drain ends.
        channel=against(bx(x,x+.027,low+.029,high-.029,front-.018,front+.015),2,1)
        bmesh.ops.delete(channel,geom=[f for f in channel.faces if abs(f.normal.y)>.99],context='FACES')
        put('case',channel,ends=LENS_TURN)
    put('shellBlack', bx(2.81,2.99,high-.151,high-.094,front-.008,front+.003),ends=LENS_TURN)
    for x in (2.62, 3.10):
        put('black', stood(pad(-x-.08,-x,high-.14,high-.05,0,.022),
                           (0,0,front+.01),(-1,0,0),(0,1,0)), ends=LENS_TURN)
    # Spring tongues, hinge pins and protective shoes over the lid seam.
    for x in (2.58,3.06):
        face = ((x,high,front-.003),(-1,0,0),(0,1,0))
        put('steel',stood(framed(rect(-.026,-.132,.026,-.054),[],.009,.009),*face),ends=LENS_TURN)
        put('trim',stood(sheet(rect(-.019,-.088,.019,-.073),.010),*face),ends=LENS_TURN)
    for x in (2.333,3.263):
        put('steel',stood(shoulder(.095,.082,.127,(x+.0475,high-.039,.035),2,-1,.012),
                         (0,0,front),(1,0,0),(0,1,0)),ends=LENS_TURN)
    for side in (-1,1):
        for turn in (None,LENS_TURN):
            words('paper','R1' if high<.5 else 'R2',.041,(2.90,high-.122,front-.009),
                  (-1,0,0),(0,1,0),side,turn)
    # The net returns over the lid. Close the blank end against the rib.
    put('case', stood(sheet(rect(2.34,low,3.35,high)),(0,0,8.02),(1,0,0),(0,1,0)), ends=LENS_TURN)
    put('trim',stood(sheet(rect(7.68,high-.113,7.98,high-.09)),(2.339,0,0),ALONG,(0,1,0)),ends=LENS_TURN)
    put('rubber',stood(sheet(rect(7.73,high-.20,7.898,high-.129)),(2.339,0,0),ALONG,(0,1,0)),ends=LENS_TURN)
    put('steel',stood(sheet(rect(7.748,high-.159,7.88,high-.141)),(2.338,0,0),ALONG,(0,1,0)),ends=LENS_TURN)
# Flat webbing with a sloping top, tight over the shoulders of the cases.
for x in (2.41, 2.63, 2.85, 3.07, 3.29):
    put('net',stood(sheet(rect(x-.013, 0, x+.013, math.hypot(.715-DECK,.044))),
                    (0,DECK,7.578),(1,0,0),(0,.715-DECK,.044)),ends=LENS_TURN)
    put('net',stood(sheet(rect(-x-.013,7.622,-x+.013,8.02)),(0,.715,0),(-1,0,0),ALONG),ends=LENS_TURN)
# Diagonal web over the case shoulders. The ends sit behind the bezel.
put('pipe',against(bx(2.322,3.39,DECK-.001,.118,7.556,7.621),1,-1),ends=LENS_TURN)
for x in (2.35, 2.61, 2.87, 3.13):
    for direction in (-1, 1):
        mid = x + .113
        put('net', stood(sheet([(mid-.124*direction,.102), (mid-.10*direction,.102),
                                (mid+.124*direction,.70), (mid+.10*direction,.70)]),
                         (0,0,7.5565), (1,0,0), (0,1,.075)), ends=LENS_TURN)
for y in (0.23, 0.44, 0.61):
    put('net',stood(sheet(rect(-3.303,y-.011,-2.397,y+.011)),(0,0,7.560+y*.075),(-1,0,0),(0,1,0)),ends=LENS_TURN)

# Web buckles and compression seams on the visible end of the upper case (30).
for h in (.811,.958):
    put('steel', against(bx(1.153,1.209,h,h+.012,8.83,10.25),0,1),(1,))
for z in (9.18, 9.55, 9.95):
    put('steel',against(bx(1.142,1.19,.362,.41,z-.034,z+.034),0,1),(1,))
# The two campaign chests against the far bank below the glass (30).
# The side of the upper case shows above the table at left in 30.
for z in (8.98, 9.39, 9.77, 10.13):
    put('steel', against(bx(1.152,1.195,.852,1.015,z-.021,z+.021),0,1), (1,))
put('panel_map_light', bx(1.18,1.66,.854,1.01,8.82,10.26,.02), (1,))
# Two rows of lift sockets caught by the light from the panes.
for z in (9.15, 9.58, 9.97):
    put('black', against(bx(1.168,1.19,.907,.966,z-.072,z+.072),0,1), (1,))
    put('steel', against(bx(1.159,1.181,.948,.962,z-.048,z+.048),0,1), (1,))
put('trim', bx(1.17,1.68,.977,.991,8.81,10.27), (1,))
for y in (DECK, .455):
    put('panel_map_light',bx(1.18,1.66,y,y+.34,8.82,10.26,.021),(1,))
    put('trim',bx(1.169,1.69,y+.241,y+.264,8.81,10.27),(1,))
    put('chrome',bx(1.161,1.26,y+.326,y+.368,8.902,10.182),(1,))
for z in (8.98,9.39,9.77,10.13):
    put('pipe',against(bx(1.159,1.69,DECK,.793,z-.024,z+.024),1,-1),(1,))
    put('steel',bx(1.15,1.18,.631,.679,z-.031,z+.031),(1,))
put('panel_map',bx(1.20,1.68,.786,.858,8.82,10.26,.024),(1,))
# Pressed long walls and lift pockets under the plot shelf.
for level in (.092,.455):
    at = (1.18,level,0), ALONG, (0,1,0)
    for centre in (9.185,9.765):
        lip = rect(centre-.141,.04,centre+.141,.228)
        put('panel_map',stood(framed(lip,[],.016,.016),*at),(1,))
        put('rubber',stood(sheet(rect(centre-.109,.076,centre+.109,.18),.017),*at),(1,))
        put('steel',stood(pad(centre-.078,centre+.078,.131,.154,.017,.036),*at),(1,))
    # Lugs on the return face, inside the 60 mm space along the wall.
    far_side = ((1.66,level,0),(0,0,-1),(0,1,0))
    put('steel',stood(sheet(rect(-10.154,.157,-8.932,.18),.001),*far_side),(1,))
    for t in (9.186,9.96):
        put('rubber',stood(sheet(rect(-t-.106,.056,-t+.106,.154),.001),*far_side),(1,))
        put('trim',stood(sheet(rect(-t-.076,.104,-t+.076,.122),.002),*far_side),(1,))
    put('hazard',stood(sheet(rect(9.458,.068,9.506,.110),.001),*at),(1,))
for level in (.908,.464,.109):
    put('steel',stood(sheet(rect(8.881,level,9.049,level+.019)),(1.179,0,0),ALONG,(0,1,0)),(1,))
# Lifting direction and label on the lid. Leave the clamp straps clear.
words('paper','MCRN STORES',.039,(1.419,1.011,9.58),ALONG,(1,0,0))
# Two over-and-under straps across the lower cases.
for left in (8.85,9.30,9.75):
    for a,b in ((left,left+.41),(left+.41,left)):
        put('net', stood(sheet([(a,.114),(a+.021,.114),(b+.021,.778),(b,.778)]),
                         (1.148 if a<b else 1.145,0,0),ALONG,(0,1,0)),(1,))
        for level,t in ((.114,a),(.778,b)):
            put('net',bx(1.143,1.20,level-.012,level+.012,t,t+.021),(1,))

###############
# Folding carry loops, lid stiffeners and seat plates on the exposed case end.
for z in (8.885,10.18):
    put('net',against(bx(1.176,1.66,.998,1.015,z-.025,z+.025),1,-1),(1,))
    put('trim',bx(1.156,1.185,.953,1.009,z-.032,z+.032),(1,))
for level in (.142,.505):
    put('panel_map_dark',stood(framed(eased(rect(-.179,level,.179,level+.156),.015),[],.012,.012),
                                (1.422,0,8.82),(-1,0,0),(0,1,0)),(1,))
    put('rubber',stood(sheet(rect(-.106,level+.036,.106,level+.127)),(1.422,0,8.807),(-1,0,0),(0,1,0)),(1,))
    put('steel',shoulder(.184,.026,.03,(1.422,level+.101,8.795),2,-1,.009),(1,))
    put('label',stood(sheet(rect(-.055,level+.005,.055,level+.022)),(1.422,0,8.806),(-1,0,0),(0,1,0)),(1,))
put('black',bx(1.255,1.578,.936,1.012,8.817,8.82),(1,))
for i in range(6):
    u = -.128 + .044*i
    put('hazard',stood(sheet([(u,.954),(u+.019,.954),(u+.034,.989),(u+.015,.989)]),
                        (1.412,0,8.816),(-1,0,0),(0,1,0)),(1,))
# The station bays: ribs, lining, light bars, signs, bench, spots
###############

BAY = (RIBS[0], RIBS[-1])
edge = list(reversed(RIB))
for z0, z1 in ((RIBS[0] - 0.26, RIBS[0] + 0.07), (RIBS[1] - 0.07, RIBS[1] + 0.07), (RIBS[2] - 0.07, RIBS[2] + 0.26)):
    put('panel_map_light', swept(edge, z0, z1, -0.34, 0.34))
for z in (RIBS[2] + 0.12, RIBS[2] + 0.20):                  # 24 23: the two raised runs down the wide rib's slope
    for z in (z, BAY_TURN - z):
        put('trim', bar((3.10, 1.66, z), (3.92, 0.79, z), 0.035, 0.02, (-1, -1, 0)))
for z, d in ((RIBS[0] + 0.06, 1), (RIBS[1] - 0.06, -1), (RIBS[1] + 0.06, 1), (RIBS[2] - 0.06, -1)):  # each rib's cheek, out to the wall behind the station
    loop = [(-x, y) for x, y in RIB[1:]] + [(-4.24, DECK), (-4.24, 1.9), (-3.4, 2.45), (-2.8, 2.76)]
    cheek = stood(sheet([(-d * x, y) for x, y in loop]), (0, 0, z), (-d, 0, 0), (0, 1, 0)) if d < 0 else stood(sheet([(-x, y) for x, y in loop]), (0, 0, z), (1, 0, 0), (0, 1, 0))
    put('panel_map_light', cheek)
LINING = [(4.22, DECK), (4.22, 0.74), (3.66, 1.36), (3.58, 1.84), (3.31, 1.88)]
run('panel_map', LINING, *BAY, cuts=4)
run('black', [(4.30, 0.0), (4.30, 2.0), (3.45, 2.60), (2.60, 2.90), (1.36, 3.02)], 3.0, 8.50)
run('panel_map_dark', [LINING[0], LINING[1], (3.42, 1.72), (3.32, 2.34), (2.80, 2.70)], 8.30, 8.80, ends=BAY_TURN, only='entry')
run('panel_map_dark', [LINING[0], LINING[1], (3.42, 1.72), (3.32, 2.34), (2.80, 2.70)], BAY[1], 8.30, ends=BAY_TURN)
run('panel_map', [(3.31, 1.88), SIGN[0]], *BAY)
run('sign', SIGN, *BAY, cuts=2)
run('black', [SIGN[1], (3.22, 2.08), BAR[0]], *BAY)
run('panel_map', [BAR[1], (3.02, 2.24), (2.76, 2.66)], *BAY, cuts=2)
run('panel_map', [(2.76, 2.66), (1.40, 2.93)], RIBS[0] - 1.15, 8.30, cuts=4)
for a, b in zip(RIBS, RIBS[1:]):
    m = (a + b) / 2
    bm = bmesh.new()
    pts = [(x, y, z) for (x, y), z in ((BAR[0], a + 0.17), (BAR[0], b - 0.17), (BAR[1], b - 0.12), (BAR[1], a + 0.12))]
    bm.faces.new([bm.verts.new(p) for p in pts])
    bm.normal_update()
    put('lampBar', kit.move(bm, -0.004, -0.004))
    run('black', BAR, a, b)
    slant = (Vector((3.02, 2.24, 0)), ALONG, (2.76 - 3.02, 2.66 - 2.24, 0))
    put('panel_map_light', stood(framed(rect(a + 0.14, 0.05, b - 0.14, 0.44), [], 0.018, 0.006), *slant))
    for z in (a + 0.20, b - 0.20):
        # Twin press studs on the inboard edge of each station lamp housing.
        for h in (.145,.345):
            put('chrome',stood(sheet([(z-.01,h),(z,h-.01),(z+.01,h),(z,h+.01)],.022),*slant))
        for s in (0.10, 0.39):
            put('steel', stood(sheet(rect(z-.006,s-.004,z+.006,s+.004), .021), *slant))
            put('black', stood(sheet(rect(z - 0.012, s - 0.012, z + 0.012, s + 0.012), 0.020), *slant))
    high = (Vector((2.70, 2.672, 0)), ALONG, (-1.30, 0.258, 0))  # 25: the grey stepped boxes over the couches
    for c in (0.28, 0.82):
        put('panel_map_light', stood(framed(eased(rect(a + 0.20, c - 0.22, b - 0.20, c + 0.20), 0.09), [], .055, .055), *high))
        for z in (a + 0.45, b - 0.45):
            put('panel_map', stood(framed(rect(z - 0.16, c - 0.12, z + 0.16, c + 0.12), [], .085, .030, .055), *high))
            put('black', stood(sheet(rect(z - 0.02, c - 0.02, z + 0.02, c + 0.02), 0.087), *high))
for m in (4.66, 6.66):                                      # 25: the spots under them
    put('black', bx(1.50, 1.74, 2.74, 2.84, m - 0.14, m + 0.14))
    put('lampSpot', bx(1.54, 1.70, 2.722, 2.745, m - 0.10, m + 0.10))
for y, x in ((2.60, 2.58), (2.64, 2.48), (2.56, 2.66)):     # 24 25: the cables along the top of the bays
    put('rubber', pipe([(x, y, RIBS[0] - 0.3), (x, y, 8.2)], 0.012, 24))
for (side, z), text in {(1, 5.62): 'A3', (-1, 5.62): 'A2', (1, 7.20): 'A4', (-1, 7.20): 'A1'}.items():
    s = Vector((SIGN[1][0] - SIGN[0][0], SIGN[1][1] - SIGN[0][1], 0))
    n = Vector((-s.y, s.x, 0)).normalized()
    at = Vector((*SIGN[0], z)) + s / 2 + n * 0.004
    put('signInk', stood(sheet(rect(-0.17, -0.080, 0.17, 0.080)), at, ALONG, s), (side,))
    words('sign', text, 0.075, at + n * 0.002 - s * 0.14, ALONG, s, side, heavy=0.2)
    words('sign', 'STATION', 0.026, at + n * 0.002 + s * 0.30, ALONG, s, side)
for a, b in ((4.70, 5.95), (6.30, 7.55)):                   # 24 25: the long dark cases behind the couches
    put('panel_map', bx(3.62, 4.18, DECK, 0.52, a, b, 0.02))
    # Rear access panel, louvres and closure strip on the vertical bulkhead.
    mount = ((4.22,0,(a+b)/2),ALONG,(0,1,0))
    put('panel_map_light',stood(framed(rect(-.49,.565,.49,.726),[],.016,.016),*mount))
    put('pipe',stood(sheet(rect(-.37,.589,.37,.706),.0165),*mount))
    for h in (.603,.635,.667):
        put('steel',stood(sheet(rect(-.35,h,.35,h+.013),.017),*mount))
    for dz in (-.438,.438):
        put('trim',stood(sheet(rect(dz-.012,.622,dz+.012,.67),.017),*mount))
    face = ((3.619, 0.30, (a + b) / 2), ALONG, (0, 1, 0))
    for k in (-1, 1):
        for i in range(3):
            z = k * 0.50
            put('hazard', stood(sheet([(z - 0.05, -0.07 + i * 0.055), (z + 0.05, -0.035 + i * 0.055), (z + 0.05, -0.01 + i * 0.055), (z - 0.05, -0.045 + i * 0.055)]), *face))
    for side in (1, -1):
        words('hazard', 'MCRN STORES', .068, (3.617, .285, (a + b) / 2), ALONG, (0, 1, 0), side)
    put('panel_map', bx(3.70, 4.20, 0.52, 0.56, a + 0.02, b - 0.02))
    put('rubber', bx(3.59,4.14,.436,.47,a,b))
    # The lid sits on a continuous seal. Chamfer only the exposed rim.
    put('panel_map_dark', stood(framed(rect(-4.15,a,-3.598,b), [], .078,.015),
                                 (0,.47,0),(-1,0,0),ALONG))
    for z in (a+.21,b-.21):
        put('black', against(bx(3.584,4.16,DECK,.56,z-.028,z+.028),1,-1))
        put('trim', bx(3.574,3.589,.36,.43,z-.035,z+.035))
        put('rubber', bx(3.572,3.584,.37,.42,z-.021,z+.021))
    for z in (a+.045,b-.085):
        put('pipe',bx(3.594,3.635,DECK,.55,z,z+.04))

    put('hazard',stood(sheet(rect(-.26,-.108,.26,-.096)),*face))

# Rib-mounted injection bottle, nozzle, label and twin clips, 23 and 24.
for z in (RIBS[2]+.27, BAY_TURN-RIBS[2]-.27):
    d = 1 if z>6 else -1
    put('steel',bx(2.94,3.05,1.828,1.906,z-.045,z+.045))
    # A single rolled barrel. The coloured sleeves share their end rings.
    bottle = kit.lathe([(0,-.12),(.03,-.12),(.03,.12),(0,.12)],24)
    put('paper',kit.move(kit.turn(bottle,'x',90),2.93,1.93,z))
    for t in (-.088,.085):
        put('black',bx(2.917,3.05,1.86,1.92,z+t-.009,z+t+.009))
        put('steel',bx(2.897,2.92,1.912,1.949,z+t-.009,z+t+.009))
    put('case',bx(2.898,2.948,1.904,1.955,z-.026,z+.026))
    put('lampBlue',bx(2.913,2.947,1.912,1.948,*sorted((z-d*.173,z-d*.12))))
    put('pipe',stood(framed(rect(z-.13,2.07,z+.13,2.19),[],.127,.012),
                      (3.045,0,0),ALONG,(0,1,0)))
    put('trim',bx(2.968,3.042,2.17,2.28,z-.035,z+.035))
    for y in (2.10,2.13,2.16):
        put('hose',bx(2.909,2.926,y,y+.007,z-.108,z+.108))

###############
# The deck: lit strips, hazard line, gratings, platforms
###############

run('lampStrip', [(AISLE + 0.004, 0.004), (STRIP, DECK)], 0.02, FAR_WALL - 0.02, cuts=7)
for i in range(1, 7):
    put('trim', bar((AISLE, 0.006, FAR_WALL * i / 7), (STRIP, DECK + 0.004, FAR_WALL * i / 7), 0.010, 0.012))
for side in (1, -1):
    put('panel_map', floor_face([(side * x, z) for x, z in rect(STRIP, 0, FOOT_X + 0.10, FAR_WALL)], DECK + 0.001), (1,))
put('trim', bx(1.500, AISLE, -0.04, 0.004, 0, FAR_WALL))
for z in np.arange(PORTAL[0] - 5.35, PORTAL[0] - 0.02, 0.155):
    put('hazard', floor_face([(1.632, z), (1.722, z + 0.045), (1.722, z + 0.115), (1.632, z + 0.07)], DECK + 0.003))
PLOTS = [(3.66, 4.14), (5.50, 5.94), (7.20, 7.62)]          # 25 24: the side gratings, and the couches' platforms between them
STANDS = [(4.52, 5.30), (6.30, 7.02)]
OUT_X = (1.80, 3.36)
z = 3.0
for a, b in PLOTS:
    put('plate_map', floor_face(rect(CURB, z, 4.22, a), DECK))
    put('plate_map', floor_face(rect(CURB, a, OUT_X[0], b), DECK))
    put('plate_map', floor_face(rect(OUT_X[1], a, 4.22, b), DECK))
    put('grate', grating(*OUT_X, a, b, DECK, 0.063))
    put('trim', stood(ring(rect(-OUT_X[1]-.045,a-.045,-OUT_X[0]+.045,b+.045),.045,.006), (0,DECK,0), (-1,0,0), ALONG))
    put('pit', floor_face(rect(OUT_X[0] - 0.05, a - 0.05, OUT_X[1] + 0.05, b + 0.05), DECK - 0.03))
    z = b
put('plate_map', floor_face(rect(CURB, z, 4.22, 8.44), DECK))
for a, b in STANDS:
    at = ((0, DECK, 0), (-1, 0, 0), ALONG)
    put('panel_map', stood(framed(rect(-3.16, a, -1.84, b), [rect(-3.08, a + 0.09, -1.92, b - 0.09)], 0.022, 0.004), *at))
    put('black', stood(sheet(rect(-3.08, a + 0.09, -1.92, b - 0.09), 0.008), *at))
    put('chrome', bx(1.84, 3.16, DECK, DECK + 0.026, b - 0.020, b + 0.020))
    put('lampEdge', bx(1.84, 3.16, DECK + 0.004, DECK + 0.030, a - 0.026, a + 0.010))   # 24 25: the edge nearer the entry is lit
FAR_X, FAR0, FAR1 = WELLS['far']
rows = [0.0, 0.78, 1.66, 2.41, 3.16] + [GRID[0] + GRID[1] * i for i in range(7)] + [9.47, 9.90, 10.75, FAR_WALL]
for a, b in zip(rows, rows[1:]):
    if FAR0 <= a < FAR1 - 0.01:
        spans = [(-1.5, FAR_X - WELL), (FAR_X + WELL, 0.75), (0.75, 1.5)]
    elif 1.6 < a < 3.1:
        spans = [(-1.5, -WELL), (WELL, 1.5)]
    else:
        spans = [(-1.5, -0.55), (-0.55, 0.55), (0.55, 1.5)]
    # Use full-width cross wires only on closed runs between wells.
    sealed = len(spans) == 3 and a != .78
    pitch = .040 if a < 3.16 else .072
    for x0, x1 in spans:
        if a == 0.78 and x0 == -1.5:
            continue                                        # 28: the panel that stands open
        # Continuous bearer strips through the clamped floor joints.
        if 3.16 <= a < 9.47:
            mesh = grating(x0+.02,x1-.02,a+.02,9.45,0,pitch,cross=False) if a == 3.16 else None
        else:
            mesh = grating(x0+.02,x1-.02,a+.02,b-.02,0,pitch,cross=not sealed)
        if mesh is not None:
            put('grate',mesh,(1,))

        if abs(x0) < 1.49:
            member = bx(x0-.022,x0+.022,-.045,.003,a+.022 if a else a,b-.022 if b<FAR_WALL else b)
            bmesh.ops.delete(member,geom=[p for p in member.faces if abs(p.normal.z)>.9],context='FACES')
            put('trim',member,(1,))
        if abs(x1) < 1.49 and (x1 == -WELL or x1 == FAR_X - WELL):
            put('trim', bx(x1-.022,x1+.022,-.045,.003,a+.022,b-.022), (1,))
    if sealed:
        put('grate',grating(-1.48,1.48,a+.02,b-.02,0,pitch,longitudinal=False), (1,))
    if a > 0:
        for x0, x1 in ([(-1.5, -WELL), (WELL, 1.5)] if a in (1.66, 2.41) else [(-1.5, FAR_X - WELL), (FAR_X + WELL, 1.5)] if a == 9.90 else [(-1.5, 1.5)]):
            put('trim', bx(x0, x1, -0.045, 0.003, a - 0.022, a + 0.022), (1,))
for x0, x1, a, b in ((-1.56, 1.56, 3.16, 9.47), (-1.56, -WELL, 0, 3.16), (WELL, 1.56, 0, 3.16), (-WELL, WELL, 0, 1.66), (-1.56, FAR_X - WELL, 9.47, FAR_WALL), (FAR_X + WELL, 1.56, 9.47, FAR_WALL), (FAR_X - WELL, FAR_X + WELL, FAR1, FAR_WALL)):
    put('pit', floor_face(rect(x0, a, x1, b), -0.42), (1,))
run('pit', [(1.56, -0.42), (1.56, -0.02)], 0, FAR_WALL)                 # its sides, and the wells' outsides
for x, r in ((-1.25, 0.05), (-0.95, 0.03), (1.1, 0.06), (1.32, 0.03)):  # what shows through the bars
    put('pipe', rod(r, FAR_WALL - .1, (x, -.22, FAR_WALL / 2), 'z', capped=False), (1,))
for z in (.035, FAR_WALL-.035):
    put('steel', bx(-1.43,1.43,-.29,-.15,z-.025,z+.025), (1,))
    for x in (-1.4,1.4):
        put('trim', bx(x-.025,x+.025,-.42,-.27,z-.025,z+.025), (1,))
put('paper', bx(-1.46, -0.60, -0.30, -0.28, 0.82, 1.62), (1,))   # 28: the pale service bay under the open panel
for x0, x1, z0, z1 in ((-1.48, -0.58, 0.80, 0.83), (-1.48, -0.58, 1.61, 1.64), (-1.48, -1.45, 0.8, 1.64), (-0.61, -0.58, 0.8, 1.64)):
    put('paper', bx(x0, x1, -0.42, -0.05, z0, z1), (1,))
# The recessed service pan is bolted to the lip. A bent conduit runs under its back edge.
put('lampWell', bx(-1.41,-.63,-.094,-.069,.864,.885), (1,))
put('trim', bx(-1.45,-.59,-.064,-.031,.806,.851), (1,))
for x in (-1.35,-.72):
    put('steel', bx(x-.038,x+.038,-.088,-.053,.84,.895), (1,))
    put('black', floor_face(rect(x-.012,.85,x+.012,.882),-.052),(1,))
put('rubber', bx(-1.15, -0.85, -0.28, -0.14, 0.95, 1.25, 0.01), (1,))
put('hose', pipe([(-0.80, -0.22, 0.83), (-0.72, -0.12, 1.1), (-0.86, -0.12, 1.3), (-0.90, -0.24, 1.61)], 0.010, 24), (1,))
model.node('grate_lid')
lid = grating(0.03, 0.74, 0.02, 0.90, 0.0, 0.05)            # it stands on its long edge by the lit strip
# Exposed slotted end face of the raised service grille.
for j in range(11):
    h = .075 + .058*j
    lid = kit.join(lid, stood(sheet(rect(h,.032,h+.019,.133),.004),(0,0,0),(1,0,0),(0,0,1)))
for x0, x1, z0, z1 in ((0, 0.03, 0, 0.92), (0.74, 0.77, 0, 0.92), (0, 0.77, 0, 0.03), (0, 0.77, 0.89, 0.92)):
    lid = kit.join(lid, bx(x0, x1, -0.03, 0.003, z0, z1))
put('trim', kit.move(kit.turn(lid, 'z', 82), -1.44, 0.01, 0.76), (1,), node='grate_lid')
put('trim', bar((-1.43, 0.55, 0.80), (-1.12, 0.0, 0.80), 0.02, 0.012, (0, 0, 1)), (1,), node='grate_lid')

###############
# The hatch wells and their rails
###############


def cross_rail(start, end, radius):
    """Straight return between posts, with both end discs inside their sockets."""
    rail = pipe([start,end],radius,24)
    put('steel',rail,(1,))


def entry_well():
    cx,a,b = WELLS['entry']
    deep = b-a
    def z(t):
        return b-t

    inner = 'panel_map'
    for x in (cx - WELL, cx + WELL):
        put('red', bx(x - 0.03, x + 0.03, -0.03, 0.007, a, b), (1,))
        put(inner, bx(x - 0.012, x + 0.012, -1.2, -0.03, a, b), (1,))
    for w in (a, b):
        put('red', bx(cx - WELL - 0.03, cx + WELL + 0.03, -0.03, 0.007, w - 0.03, w + 0.03), (1,))
        put(inner, bx(cx - WELL, cx + WELL, -1.2, -0.03, w - 0.012, w + 0.012), (1,))
    put('pit', floor_face(rect(cx - WELL, a, cx + WELL, b), -1.2), (1,))
    # Folded shield under the deck edge, masking the tubes from above.
    put('black', bx(cx-.44,cx+.44,-.092,-.061,*sorted((z(deep-.153),z(deep-.012)))), (1,))
    # Concealed second tube illuminates the descending treads.
    put('lampWell', bx(cx-.37,cx+.37,-.32,-.293,*sorted((z(deep-.015),z(deep-.013)))), (1,))
    # Downward-facing strip below the last grating crossmember.
    put('lampWell', bx(cx-.39,cx+.39,-.142,-.118,*sorted((z(deep-.025),z(deep-.019)))), (1,))
    # The low entry tube sits behind a return, facing the descending run.
    put('lampWell', bx(cx-.40,cx+.40,-.51,-.49,*sorted((z(deep-.016),z(deep-.013)))), (1,))
    put('black', bx(cx-.413,cx+.413,-.514,-.452,*sorted((z(deep-.05),z(deep-.017)))), (1,))
    s0, s1 = sorted((z(0.064), z(0.39)))                     # the step, slotted
    put('steel', bx(cx - 0.42, cx + 0.42, -0.10, -0.075, s0, s1), (1,))
    for side in (-1,1):
        x = side*.40
        put('trim',bx(x-.018,x+.018,-.116,-.015,s1-.042,b+.001),(1,))
    for dx in (-.401, .401):
        put('trim', floor_face(rect(cx+dx-.012, s0+.012, cx+dx+.012, s1-.012), -.073), (1,))
    for i in range(10):
        x = cx - .332 + i*.067
        put('black', floor_face([(x, s0 + 0.05), (x + 0.018, s0 + 0.05), (x + .018 + (.05 if i < 5 else -.05), s1-.05), (x + (.05 if i < 5 else -.05), s1-.05)], -0.073), (1,))
    for x in (cx - 0.22, cx + 0.22):                        # the ladder going down
        put('steel', bar((x, -0.10, z(0.36)), (x, -1.2, z(0.60)), 0.03, 0.05, (0, 0, 1)), (1,))
    for i in range(4):
        a0,a1 = sorted((z(.38+i*.055),z(.48+i*.055)))
        rung = bx(cx-.21,cx+.21,-.36-i*.24,-.335-i*.24,a0,a1)
        # The rung ends are hidden in the two inclined cheeks.
        bmesh.ops.delete(rung,geom=[p for p in rung.faces if abs(p.normal.x)>.99],context='FACES')
        put('steel',rung,(1,))
    # The lower lamps are hidden under folded lips from the ladder camera.
    for h in (-.125,-.305):
        put('panel_map_light',bx(-.422,.422,h+.008,h+.031,1.414,1.498),(1,))
    for hand in (-1, 1):
        # Reflective paint lines on the two descending ladder cheeks.
        dx = cx + hand * .22
        put('paper', bar((dx,-.114,z(.33)), (dx,-.97,z(.514)), .017,.009,(0,0,1)), (1,))
    # Fasteners of the red rim, and plates under the feet of the two loops.
    for hand in (-1, 1):
        for i in range(5):
            x = hand*.532
            t = z(.19+i*.342)
            put('steel', floor_face([(x-.009,t),(x,t+.009),(x+.009,t),(x,t-.009)], .008),(1,))
    # Handrail sockets and the diagonal pair of treads just inside the coaming.
    for hand in (-1, 1):
        for dx in (.26, .526):
            put('trim', bx(hand*dx-.031,hand*dx+.031,.001,.043,z(.105),z(.043)), (1,))
    for j in range(6):
        x = .052 + j*.058
        put('black', floor_face([(x,s0+.04),(x+.012,s0+.04),(x-.043,s1-.04),(x-.055,s1-.04)],-.072), (1,))
    r, y = .019, RAIL
    inset = 0.017
    x0, x1 = cx - WELL, cx + WELL
    for x, s in ((x0, 1), (x1, -1)):                        # each side: the top rail, turned back on itself at the open end
        lean = x + s * inset
        # Split socket and chromed crown on each side of the entry well.
        put('chrome', bx(lean-.013,lean+.013,.916,.9215,z(.23),z(.062)), (1,))
        put('trim', bx(x-.031,x+.031,.007,.060,z(.057),z(.003)),(1,))
        knee = lean + s * .154
        put('steel', pipe([(lean, y, z(deep)), (lean, y, z(0.0)), (knee, y, z(0.0)), (lean + s * .278, 0.0, z(.074))], r, 24, 0.045), (1,))
        cross_rail((x, 0.0, z(0.03)), (lean, y, z(0.03)), r)
        cross_rail((x, 0.0, z(deep)), (lean, y, z(deep)), r)
        cross_rail(((x+lean)*.5, 0.46, z(0.03)), ((x+lean)*.5, 0.46, z(deep)), 0.013)
    cross_rail((x0 + inset, y, z(deep)), (x1 - inset, y, z(deep)), r)
    cross_rail((x0 + inset*.5, 0.46, z(deep)), (x1 - inset*.5, 0.46, z(deep)), 0.013)
    for side in (-1, 1):
        # Galvanised keeper just below the crown of the bent tube.
        put('trim', bx(side*.512-.031,side*.512+.031,.826,.854,z(.066),z(.004)),(1,))
    w = z(-0.055)                                           # CAUTION-EDGE, read from the open side
    face = floor_face(rect(cx - 0.30, w - 0.022, cx + 0.30, w + 0.022), 0.0075)
    put('red', face, (1,))
    ink = stencil('CAUTION-EDGE', -0.27, -0.012, 0.024, 0.0, 0.2)
    put('hazard', stood(ink, (cx, 0.009, w), (1, 0, 0), (0, 0, -1)), (1,))


entry_well()
# The former descent is now a fixed, dogged maintenance lid. All dimensions
# below are local to the coaming. The deck datum is the top of the hinge leaves.
def access_lid():
    def slab(m, x0, x1, a, b, bottom, top, bevel=0):
        put(m, bx(FAR_X+x0, FAR_X+x1, bottom, top, FAR0+a, FAR0+b, bevel), (1,))

    def paint(m, loop, height):
        put(m, floor_face([(FAR_X+x, FAR0+z) for x,z in loop],height), (1,))

    def rim(m, loop, width, height):
        put(m, stood(ring(loop,width,height),(FAR_X,0,FAR0),(-1,0,0),ALONG),(1,))

    # Continuous underside, rebated lip, compression seal and a real finger pocket.
    slab('black',-.509,.509,.023,1.257,-.084,-.05)
    slab('rubber',-.475,.475,.056,1.224,-.05,-.044)
    opening = rect(-.475,.056,.475,1.224)
    outer = rect(-.51,.022,.51,1.258)
    axis = ((FAR_X,0,FAR0),(-1,0,0),ALONG)
    put('steel', stood(framed(outer,[opening],.003,.003,-.05),*axis),(1,))
    rim('rubber',opening,.009,-.005)
    lid = eased(rect(-.468,.063,.468,1.217),.035)
    pocket = eased(rect(-.122,.164,.122,.269),.018)
    put('panel_map_light',stood(framed(lid,[pocket],.002,.005,-.044),*axis),(1,))
    rim('trim',inset(lid,.009),.004,.0025)
    paint('rubber', pocket,-.043)
    slab('chrome',-.127,.127,.203,.229,-.014,.001,.003)
    for z in (.034,1.246):
        paint('red',rect(-.203,z-.005,.203,z+.005),.0037)
    for hand in (-1,1):
        mid = hand*.284
        slab('black',mid-.09,mid+.09,1.205,1.24,-.023,-.012)
        for i in range(3):
            x = mid-.088+i*.060
            slab('steel' if i!=1 else 'trim',x,x+.056,1.197,1.243,-.013,.005)
        for z in (.115,.62,1.166):
            x = hand*.424
            paint('steel',eased(rect(x-.013,z-.013,x+.013,z+.013),.008),.003)
            paint('black',rect(x-.007,z-.002,x+.007,z+.002),.0036)
        for j in range(5):
            x = hand*(.185+j*.045)
            paint('hazard',[(x,.169),(x+hand*.022,.169),(x,.254),(x-hand*.022,.254)],.003)
    for z in (.32,1.128):
        paint('rubber',rect(-.4,z,.4,z+.009),.003)
    for x in (-.405,.405):
        paint('rubber',rect(x-.004,.32,x+.004,1.137),.003)
    paint('panel_map_dark',rect(-.199,.52,.199,.722),.003)
    put('paper',stood(stencil('SERVICE',-.17,-.032,.066,0), (FAR_X,.004,FAR0+.62),
                      (-1,0,0),ALONG),(1,))
    put('hazard',stood(stencil('36-D',-.055,-.02,.04,0), (FAR_X,.004,FAR0+.469),
                       (-1,0,0),ALONG),(1,))

access_lid()

###############
# The ladder
###############

model.node('ladder')
lad = lambda material, bm: put(material, bm, (1,), node='ladder')
climb = lambda y: FOOT + RUN * y / RISE
head_y = GANTRY
for x in (-WIDE - 0.025, WIDE + 0.025):
    lad('steel', bar((x, 0.0, FOOT), (x, head_y + 0.02, climb(head_y + 0.02)), 0.032, 0.115, (0, 0, 1)))
    for s in (-1, 1):
        off = s * 0.052
        lad('steel', bar((x, 0.0, FOOT + off), (x, head_y + 0.02, climb(head_y + 0.02) + off), 0.058, 0.010, (0, 0, 1)))
    out = x + math.copysign(0.035, x)                       # the hand rail, standing off towards the climber
    # The return above the foot is in the foreground in 28. Curve
    # the grip back towards the landing above the seventh tread.
    tube = [(out,.86,climb(.86)-.441), (out,1.,climb(1.)-.451),
            (out,1.4,climb(1.4)-.505),
            (out,2.,climb(2.)-.44), (out,2.9,climb(2.9)-.2),
            (out,4.12,climb(4.12)-.2)]
    grip = pipe(tube, .022, 24)
    # Taper the return under the palm while keeping both ferrules full size.
    for point in grip.verts:
        if 1.25 < point.co.y < 1.5:
            point.co.x = out + .92*(point.co.x-out)
            axis = climb(1.4)-.505
            point.co.z = axis + .92*(point.co.z-axis)
    # Keep the surveyed lower and upper return envelope of the game ladder.
    # The old seven-sided tube had unequal offsets about its centreline.
    # Preserve both extreme contact planes with a slightly oval section.
    for v in grip.verts:
        v.co.x = out - .001092 + (v.co.x-out)*(.020908/.022)
        v.co.y = min(v.co.y,4.13037)
        v.co.z = min(v.co.z,7.01636)
    # Closed ends face a player looking up the flight.
    for loop in bmesh.ops.holes_fill(grip,edges=[e for e in grip.edges if e.is_boundary],sides=24)['faces']:
        loop.normal_update()
    put('steel', grip, (1,), node='ladder', smooth=58)
    for height, gap in ((.86,.441),(2.9,.2)):
        lad('trim', bx(out-.019,out+.019,height-.017,height+.028,
                       climb(height)-gap-.023,climb(height)-gap+.034))
    for y, gap in ((.86,.441),(1.05,.458),(2.,.44),(2.9,.2)):
        lad('steel', bar((out, y, climb(y)-gap), (x, y-.05, climb(y)-.02), .014, .022))

# Black recessed channels below the front folds, visible under red light.
for i in range(1, TREADS):
    # Ease the centre lips down 21 mm against the two projected stair profiles.
    y = RISE * i - .021 * math.sin(math.pi * i / TREADS)
    z = climb(y)
    plate = bx(-WIDE-.01, WIDE+.01, y-.010, y, z-.075, z+.075)
    # The cheek webs and folded lips close all four edges.
    bmesh.ops.delete(plate, geom=[p for p in plate.faces if abs(p.normal.y)<.5], context='FACES')
    lad('steel', plate)
    for w in (z - 0.078, z + 0.078):                        # its two turned-down lips
        fold = bx(-WIDE-.01, WIDE+.01, y-.031, y+.001, w-.005, w+.005)
        # End caps sit inside the channel rails.
        bmesh.ops.delete(fold, geom=[p for p in fold.faces if abs(p.normal.x)>.9], context='FACES')
        lad('steel', fold)
    lad('trim', stood(sheet(rect(-.323,y-.031,.323,y-.025)),
                      (0,0,z-.084),(-1,0,0),(0,1,0)))
    lad('rubber', stood(sheet(rect(-.265,y-.023,.265,y-.018)),
                        (0,0,z-.084),(-1,0,0),(0,1,0)))
    # Flush heads at the two ends of the tread lip.
    for x in (-.296, .296):
        lad('steel', stood(sheet([(x-.009, y-.022), (x,y-.030), (x+.009,y-.022), (x,y-.014)]),
                           (0,0,z-.084), (-1,0,0), (0,1,0)))
    for k in range(6):
        x = -0.27 + k * 0.095
        for face in (y + 0.0015, y - 0.0115):
            bm = floor_face([(x, z - 0.045), (x + 0.014, z - 0.045), (x + 0.054, z + 0.045), (x + 0.04, z + 0.045)], face)
            if face < y:
                bmesh.ops.reverse_faces(bm, faces=bm.faces)
                bm.normal_update()
            lad('black', bm)

###############
# The gantry at the ladder's head, the low grating over the far well
###############

F = 6.55
DECK_EDGE = [(-0.58, F), (0.58, F), (1.06, 7.92), (1.40, 7.92), (1.40, 8.62), (-1.40, 8.62), (-1.40, 7.92), (-1.06, 7.92)]
for (x0, z0), (x1, z1) in zip(DECK_EDGE, DECK_EDGE[1:] + DECK_EDGE[:1]):
    put('trim', bar((x0, GANTRY - 0.07, z0), (x1, GANTRY - 0.07, z1), 0.035, 0.14), (1,))
put('grate', grating(-0.56, 0.56, F + 0.03, 7.9, GANTRY, 0.05), (1,))
for s in (1, -1):
    put('grate', grating(0.58, 0.80, 7.25, 7.9, GANTRY, 0.05), (s,))
put('grate', grating(-1.38, 1.38, 7.94, 8.60, GANTRY, 0.055), (1,))
# Fluted tread at the head of the flight, with a rolled front edge.
put('steel', bx(-.54,.54,GANTRY-.064,GANTRY,F-.025,F+.078), (1,))
for j in range(13):
    u = j*.068-.408
    put('black', floor_face([(u-.018,F+.005),(u-.006,F+.005),
                             (u+.018,F+.075),(u+.006,F+.075)],GANTRY+.002),(1,))
for z in (7.0, 7.45):
    w = 0.58 + (z - F) * 0.35
    put('trim', bx(-w, w, GANTRY - 0.11, GANTRY - 0.03, z - 0.02, z + 0.02), (1,))
back = stood(framed(rect(-1.12, LOW[0] + 0.06, 1.12, GANTRY - 0.12), [], 0.03, 0.01), (0, 0, 8.60), (-1, 0, 0), (0, 1, 0))
put('panel_map_light', back, (1,))
for s in (1, -1):                                           # 25: its struts
    put('trim', bar((0.62 * s, GANTRY - 0.14, 7.6), (0.20 * s, LOW[0] + 0.10, 8.55), 0.04, 0.05), (1,))
    put('trim', bar((1.05 * s, GANTRY - 0.14, 7.95), (1.05 * s, LOW[0] + 0.02, 8.58), 0.05, 0.05), (1,))
y, z0, z1 = LOW[0], LOW[1], FAR_WALL
XS, ZS = [-1.36, -0.46, 0.46, 1.36], [z0 + (z1 - z0) * i / 4 for i in range(5)]
# 27, 30. The girder ends meet the bulkheads, the webs bed
# against the flange. Leave out the enclosed faces at those joints.
def girder(block, axis):
    bmesh.ops.delete(block, geom=[p for p in block.faces if abs(p.normal[axis]) > .99],
                     context='FACES')
    put('trim', block, (1,))

for x in XS:
    girder(bx(x-.030,x+.030,y-.016,y,z0,z1), 2)
    girder(bx(x-.008,x+.008,y,y+.09,z0,z1), 2)
for z in ZS:
    girder(bx(XS[0],XS[-1],y+.004,y+.085,z-.018,z+.018), 0)
for x0, x1 in zip(XS, XS[1:]):
    for a, b in zip(ZS, ZS[1:]):
        under = grating(x0 + 0.02, x1 - 0.02, a + 0.02, b - 0.02, y + 0.075, 0.126)
        bmesh.ops.reverse_faces(under, faces=under.faces)
        put('grate', under, (1,))

###############
# The deck above, as far as it shows
###############

START = 2.98
put('panel_map', bx(-1.5, 1.5, TALL, TALL + 0.06, -0.02, START), (1,))
run('lampRim', [(1.38, 2.90), (1.52, 3.07)], START, 8.0, cuts=6)
for i in range(1, 9):                                       # 25: the ticks along it
    z = START + (8.0 - START) * i / 9
    put('black', bar((1.375, 2.90, z), (1.515, 3.07, z), 0.012, 0.006, (-1, 0.8, 0)))
run('panel_map', [(1.52, 3.07), *UPPER[1:]], START, UPPER_END, cuts=3)
# Four bolted grate cassettes over the solid aft pressure deck. The backing
# remains continuous above the low ceiling below the pilots.
upper_y = GANTRY+.02
put('pit', against(bx(-1.8,1.8,upper_y-.056,upper_y-.039,8.62,UPPER_END),2,1),(1,))
for s in (-1,1):
    put('grate',grating(.041,1.752,8.65,UPPER_END-.035,upper_y,.085,.007,.014),(s,))
    for lo,hi in ((8.62,10.16),(10.16,UPPER_END)):
        for z in (lo,hi-.04):
            put('steel',against(bx(.042,1.752,upper_y-.039,upper_y,z,z+.04),1,-1),(s,))
            for x in (.062,1.724):
                put('chrome',floor_face(rect(x-.011,z+.009,x+.011,z+.031),upper_y+.001),(s,))
                put('black',floor_face(rect(x-.008,z+.018,x+.008,z+.022),upper_y+.002),(s,))
    put('steel',floor_face(rect(.57,8.65,.623,UPPER_END),upper_y+.001),(s,))
    put('steel',floor_face(rect(1.18,8.65,1.22,UPPER_END),upper_y+.001),(s,))
    put('trim',against(bx(.0,.043,upper_y-.04,upper_y,8.62,UPPER_END),0,-1),(s,))
    put('trim',bx(1.747,1.80,upper_y-.04,upper_y,8.62,UPPER_END),(s,))

for z in (5.20, 8.20, 9.75, 11.2):                          # its eight-sided arches, edged with light
    put('panel_map_light', swept([(1.40, 2.92), (1.52, 3.08), *UPPER[1:]], z - 0.09, z + 0.09, -0.02, 0.10))
    put('lampRim', swept([(1.40, 2.92), (1.52, 3.08), *UPPER[1:4]], z - 0.10, z - 0.055, 0.02, 0.09))
for z in (5.0, 8.05):
    put('trim', bar((1.62,4.55,z+.013),(1.40,4.79,z+.013),.091,.032,(0,0,1)))
    put('lampArch', bar((1.62, 4.55, z), (1.40, 4.79, z), 0.06, 0.02, (0, 0, 1)))
for z in (9.35, 9.55, 10.6, 10.8):                          # 25: the bright chips on the walls behind
    put('trim',bx(1.75,1.80,3.73,3.92,z-.045,z+.045))
    put('lampArch', bx(1.735, 1.752, 3.75, 3.90, z - 0.035, z + 0.035))
section = [(1.62, 2.90), *UPPER[1:4], (-1.18, 5.05), (-1.76, 4.42), (-1.76, 3.45), (-1.62, 2.90)]
# Forward access. The sill is four steps above the gantry, in line with the control.
model.node('hatch_cockpit')
model.node('ladder_cockpit')
forward = ((0, 0, UPPER_END), (-1, 0, 0), (0, 1, 0))
aperture = eased(rect(-.43, 3.95, .43, 4.89), .104)
put('panel_map_dark', stood(framed(section, [aperture], .02, .005), *forward), (1,))


def access(mat, mesh, node='ops', depth=0):
    put(mat, stood(kit.move(mesh, 0, 0, depth), *forward), (1,), node=node)


access('steel', framed(eased(rect(-.504, 3.876, .504, 4.964), .132), [aperture], .092, .014, .02))
access('rubber', framed(aperture, [inset(aperture, .022)], .09, .004, .016))
leaf = 'hatch_cockpit'
access('panel_map_light', framed(inset(aperture, .024), [], .062, .012), leaf)
access('trim', sheet(inset(aperture, .024)), leaf)
access('rubber', ring(inset(aperture, .060), .011, .063), leaf)
access('black', framed(eased(rect(-.31, 4.567, .31, 4.726), .028), [], .081, .009, .062), leaf)
access('lampWell', stencil('COCKPIT', -.217, 4.602, .087), leaf, .082)
# Dog lever with a flared spindle and a contrasting keeper.
access('steel', rod(.064, .055, (0, 4.32, .089), 'z', capped=False), leaf)
access('steel', sheet([(.064*math.cos(i*math.tau/24), 4.32+.064*math.sin(i*math.tau/24))
                       for i in range(24)]), leaf, .1165)
access('trim', framed(eased(rect(-.037, 4.29, .211, 4.35), .019), [], .15, .008, .115), leaf)
access('hazard', sheet(rect(.141, 4.299, .17, 4.341)), leaf, .1505)
climb_node = 'ladder_cockpit'
for hand in (-1, 1):
    x = hand * .467
    for y in (4.13, 4.68):
        access('trim', shoulder(.118,.110,.060,(x,y,.092),2,1,.008))
    for j in range(3):
        x = hand * .26
        y = 4.103 + j*.109
        access('hazard', sheet([(x-.032, y), (x+.032, y+.04), (x+.032, y+.095), (x-.032, y+.055)]), leaf, .063)
    x = hand * .323
    access('steel', bx(x-.029, x+.029, 2.97, 3.99, .192, .268, .007), climb_node)
    for y in (3.03, 3.91):
        access('trim', pad(x-.041, x+.041, y-.03, y+.03, .019, .204), climb_node)
    access('steel', shoulder(.084,.115,.134,(x,3.0275,.228),2,1,.008), climb_node)
for y in (3.205, 3.455, 3.705, 3.955):
    access('trim', rod(.026, .592, (0, y, .23), 'x', capped=False), climb_node)
    for side in (-1, 1):
        centre = side*.323
        access('hazard', sheet(rect(centre-.019, y-.018, centre+.019, y+.018)), climb_node, .2685)

access('panel_map', bx(-.294, .294, 3.905, 3.943, .023, .23), climb_node)
access('black', pad(-.24,.24,4.911,4.951,.083,.094))
access('lampBar', pad(-.222, .222, 4.92, 4.942, .093, .097))

put('panel_map_dark', stood(framed(section, [], 0.02, 0.005), (0, 0, START), (1, 0, 0), (0, 1, 0)), (1,))


for s in (1, -1):
    for loop in ([(0.92, 3.95), (0.92, 4.40), (1.45, 4.40), (1.45, 3.60)], [(0.92, 3.10), (0.92, 3.70), (1.40, 3.35), (1.40, 3.10)]):
        put('redLine', stood(kit.move(ring(eased([(x * s, y) for x, y in loop], 0.06), 0.022), 0, 0, 0.02), (0, 0, UPPER_END), (-1, 0, 0), (0, 1, 0)), (1,))
for z in (7.2, 8.7, 9.2):                                   # 25: pipes, coils and lamps under its roof
    put('pipe', bar((-1.1, 4.96, z), (1.1, 4.96, z), 0.09, 0.05), (1,))
    put('steel',bar((-.85,4.91,z),(.68,4.91,z),.04,.08),(1,))
    for hand in (-1,1):
        put('trim',bx(hand*1.11-.02,hand*1.11+.02,4.845,5.05,z-.028,z+.028),(1,))
    for x0, x1, m in ((-0.80, -0.55, 'red'), (-0.45, -0.10, 'steel'), (0.05, 0.34, 'steel'), (0.42, 0.62, 'red')):
        put(m,bx(x0,x1,4.858,4.935,z-.031,z+.031),(1,))
    put('pipe',bx(1.033,1.185,4.84,4.96,z-.06,z+.06))
    put('lampArch', bx(1.05, 1.17, 4.80, 4.84, z - 0.04, z + 0.04))
for x in (-0.55, 0.81):                                     # two seats seen from behind, and the lit panel past them
    # The foot and seat pan capture the ends of this shock column.
    seat = kit.loft([{'y': 2.97, 'rx': 0.10, 'rz': 0.10}, {'y': 3.25, 'rx': 0.20, 'rz': 0.12}], 24, cap=False)
    kit.move(seat, x, 0, 10)
    assert all(8.62 < v.co.z < UPPER_END and v.co.y >= GANTRY for v in seat.verts)
    put('steel', seat, (1,),smooth=52)
    # Raked, broad-shouldered bucket. Front pads sink into the backing metal.
    put('panel_map_light',stood(framed(eased(rect(-.24,3.314,.24,3.90),.065),[],.101,.019),
                                (x,0,10.027),(-1,0,0),(0,1,0)),(1,))
    for bottom, top, depth, width in ((3.36,3.54,10.141,.193),(3.543,3.775,10.132,.208)):
        put('hose',stood(framed(eased(rect(-width,bottom,width,top),.038),[],depth-10.023,.032),
                         (x,0,10.023),(1,0,0),(0,1,0)),(1,))
        for hand in (-1,1):
            seam=hand*.10
            put('trim',stood(sheet(rect(seam-.003,bottom+.033,seam+.003,top-.033)),
                               (x,0,depth+.001),(1,0,0),(0,1,0)),(1,))
    put('hose',stood(framed(eased(rect(-.163,3.779,.163,4.025),.043),[],.095,.026),
                     (x,0,10.021),(1,0,0),(0,1,0)),(1,))
    # Open clevis brackets bolt the arm caps through the seat rails.
    for hand in (-1,1):
        arm=x+hand*.216
        put('steel',against(against(bx(arm-.014,arm+.014,3.245,3.51,10.102,10.192),1,-1),1,1),(1,))
        put('trim',stood(sheet(rect(-.055,3.411,.055,3.431)),(arm+hand*.0145,0,10.149),
                         (0,0,-hand),(0,1,0)),(1,))
    put('trim',bx(x-.162,x+.162,3.056,3.09,9.872,10.128),(1,))
    for hand in (-1,1):
        foot=x+hand*.145
        put('steel',against(bx(foot-.017,foot+.017,3.013,3.189,9.889,10.092),1,-1),(1,))
        put('trim',stood(sheet(rect(-.009,3.102,.009,3.169)),(foot,0,9.888),
                         (-1,0,0),(0,1,0)),(1,))
    put('hose',stood(sheet(rect(-.132,3.798,.132,4.003)),(x,0,9.911),(-1,0,0),(0,1,0)),(1,))
    for dx in (-.091,.091):
        put('trim',stood(sheet(rect(dx-.003,3.813,dx+.003,3.988)),(x,0,9.910),(-1,0,0),(0,1,0)),(1,))
    put('hazard',stood(sheet(rect(-.047,3.065,.047,3.081)),(x,0,9.871),(-1,0,0),(0,1,0)),(1,))
    put('steel',against(bx(x-.224,x+.224,3.185,3.251,9.966,10.356),1,1),(1,))
    put('steel',against(bx(x-.198,x+.198,GANTRY+.02,3.014,9.81,10.19),1,-1),(1,))
    for dx in (-.173,.173):
        for dz in (-.146,.146):
            put('black',floor_face(rect(x+dx-.009,10+dz-.009,x+dx+.009,10+dz+.009),3.0145),(1,))
    put('trim',against(bx(x-.134,x+.134,3.55,3.68,9.902,10.015),2,1),(1,))
    for i in range(3):
        y=3.562+i*.037
        put('black',stood(sheet(rect(-.116,y,.116,y+.018)),(x,0,9.9015),(-1,0,0),(0,1,0)),(1,))
    for sign in (-1,1):
        arm=x+sign*.216
        put('pipe',shoulder(.092,.065,.313,(arm,3.5225,10.2165),2,1,.014),(1,))
        put('steel',bar((arm,3.37,10.22),(arm,3.51,10.24),.026,.04,(0,0,1)),(1,))
        put('trim',bar((x+sign*.097,3.845,10.088),(x+sign*.18,3.437,10.15),.041,.016,(0,0,1)),(1,))
        put('black',bar((x+sign*.18,3.437,10.15),(x,3.404,10.31),.043,.015),(1,))
    put('red',shoulder(.07,.04,.068,(x,3.402,10.304),2,1,.006),(1,))
    # Back cushion on a steel collar, paired upright seams.
    put('panel_map',stood(framed(eased(rect(-.174,3.79,.174,4.045),.034),[],.062,.021),
                     (x,0,9.933),(-1,0,0),(0,1,0)),(1,))
    put('steel', bx(x-.11,x+.11,3.73,3.81,9.896,9.96), (1,))
    for dx in (-.163,.163):
        put('trim', bx(x+dx-.009,x+dx+.009,3.35,3.81,9.891,9.986), (1,))

    # Chamfered pad with the seams against the back and side restraints.
    put('pipe',stood(framed(rect(-.24,-.245,.24,.245),[],.135,.023),
                       (x,3.245,10.185),(-1,0,0),ALONG),(1,))
    # Stitched edge tapes cross the raised top between the bevels.
    for dx in (-.132,.132):
        put('trim',floor_face(rect(x+dx-.002,9.973,x+dx+.002,10.398),3.3807),(1,))
    put('pipe',stood(sheet(rect(-.24,-.245,.24,.245)),
                       (x,3.245,10.185),(1,0,0),ALONG),(1,))
    put('panel_map_dark',stood(framed(rect(-.48,-.205,.48,.205),[],.14,.012),
                               (x,3.45,10.735),(-1,0,0),ALONG),(1,))
    put('panel_map_dark',stood(sheet(rect(-.48,-.205,.48,.205)),(x,3.45,10.735),(1,0,0),ALONG),(1,))
    put('steel', against(bx(x-.15,x+.15,GANTRY+.02,3.46,10.68,10.85),1,-1), (1,))
    put('black', shoulder(.84,.62,.08,(x,3.90,10.82),2,-1,.009), (1,))
    put('lampRim',bx(x-.418,x+.418,4.207,4.233,10.77,10.81),(1,))
    put('trim',pad(x-.265,x+.265,3.655,4.125,10.766,10.78), (1,))
    for hand in (-1,1):
        extension = x+hand*.36
        put('black',against(bx(extension-.069,extension+.069,3.625,4.165,10.761,10.79),2,1),(1,))
    put('trim',bx(x+.418,x+.49,3.56,4.15,10.721,10.81),(1,))
    put('screen', stood(sheet(rect(-.26,3.66,.26,4.12)), (x,0,10.765),(-1,0,0),(0,1,0)), (1,))
    # Attitude readout with five status keys on each pilot's station.
    monitor = ((x,0,10.765),(-1,0,0),(0,1,0))
    put('screenPale',stood(stencil('OPS',-.215,4.028,.061,.003),*monitor),(1,))
    put('screenPink',stood(sheet(rect(-.227,3.994,.227,4.009),.003),*monitor),(1,))
    put('screenInk',stood(sheet(rect(-.21,3.815,.21,3.821),.003),*monitor),(1,))
    put('screenOrange',stood(sheet([(-.097,3.768),(-.062,3.768),(.088,3.935),(.053,3.935)],.004),*monitor),(1,))
    for j in range(5):
        p = -.213+j*.088
        put('screenInk',stood(sheet(rect(p,3.711,p+.063,3.739),.003),*monitor),(1,))
    for side in (-1,1):
        rail = x + side*.234
        put('chrome',pipe([(rail,3.32,10.3),(rail,3.68,9.95),
                           (x+side*.13,3.95,9.94)],.018,24),(1,))
        put('trim', shoulder(.07,.06,.59,(rail,3.49,10.485),2,-1,.009), (1,))
        edge = x + side*.36
        put('screen', stood(sheet(rect(-.065,3.63,.065,4.16)), (edge,0,10.76), (-1,0,0), (0,1,0)), (1,))
        for j in range(7):
            h = 3.66 + j*.074
            put(('lampBlue','screenPale','lampRed')[j%3], stood(sheet(rect(-.043,h,.043,h+.014)),(edge,0,10.75),(-1,0,0),(0,1,0)), (1,))
    put('trim', shoulder(.56,.042,.073,(x,3.569,10.5265),2,-1,.006), (1,))
    put('lampBar', bx(x-.25,x+.25,3.56,3.58,10.48,10.491), (1,))
    put('trim',bx(x-.483,x-.418,3.605,4.108,10.722,10.797),(1,))
    for j in range(5):
        h = 3.62 + .104*j
        put('lampRim', stood(sheet(rect(-.478,h,-.448,h+.04)), (x,0,10.7215),(-1,0,0),(0,1,0)), (1,))
    # Folded brackets pick up the underside of the stepped return.
    put('steel',against(bx(x-.073,x+.073,3.45,3.552,10.518,10.626),1,-1),(1,))
    # Keyboard recessed between the two arm beams.
    put('panel_map_light',bx(x-.215,x+.215,3.584,3.607,10.532,10.732),(1,))
    for i in range(3):
        for j in range(5):
            a=x-.19+j*.077
            b=10.565+i*.045
            put('black',floor_face(rect(a,b,a+.068,b+.035),3.6074),(1,))
    # Lumbar frame returns to the two sides of the bucket.
    for dx in (-.135,.135):
        put('chrome',bar((x+dx,3.32,10.),(x+dx,3.624,9.923),.026,.025,(0,0,1)),(1,))

# Recessed avionics covers and twin lines under the shelf lights in 25.
for centre in (8.96,10.175):
    half = .485
    place = ((1.79,0,centre),ALONG,(0,1,0))
    cover = rect(-half,3.49,half,4.366)
    put('panel_map_light',stood(framed(cover,[],.021,.005,-.004),*place))
    put('rubber',stood(ring(inset(cover,.032),.008,.0215),*place))
    for h in (3.54,4.292):
        for t in (-half+.058,half-.058):
            put('trim',stood(sheet(rect(t-.009,h,t+.009,h+.018),.0215),*place))
    for h in (4.01,4.062):
        put('pipe',against(bx(1.728,1.77,h,h+.031,centre-half+.026,centre+half-.026),0,1))
    for dz in (-half+.04,half-.04):
        put('steel',bx(1.709,1.78,3.985,4.112,centre+dz-.018,centre+dz+.018))
    # Vertical cable chase over the two horizontal feeds.
    put('trim',bx(1.734,1.79,3.394,4.298,centre-.32,centre-.29))
    for h in (3.51,3.93,4.168):
        put('chrome',stood(sheet(rect(-.325,h,-.285,h+.018),.057),*place))
for z in (9.06,10.20):
    put('steel',pipe([(1.657,3.57,z),(1.657,3.956,z)],.016))
    for h in (3.57,3.956):
        put('trim',shoulder(.148,.056,.048,(1.706,h,z),0,-1,.009))
    put('panel_map_light',stood(framed(rect(-.39,3.16,.39,3.391),[],.017,.017),*place))
    for h in (3.204,3.252,3.3):
        put('pipe',stood(sheet(rect(-.316,h,.316,h+.022),.018),*place))
    put('redLine',stood(sheet(rect(-.108,3.62,.108,3.643)),(1.767,0,z+.182),ALONG,(0,1,0)))
    put('label',stood(stencil('D',-.021,3.664,.053,0),(1.767,0,z+.18),ALONG,(0,1,0)))

# the gantry's rails
r = 0.014
for s in (1, -1):
    for h in (.90,.47):
        run = pipe([(s*.50,GANTRY+h,F+.06),(s*.60,GANTRY+h,F+.06),
                    (s*1.02,GANTRY+h,7.92),(s*1.65,GANTRY+h,7.92)],r,24)
        put('steel',run,(1,))
    put('steel',bar((s*1.02,GANTRY,7.92),(s*1.65,GANTRY,7.92),.033,.055),(1,))
    for x, z in ((.50,F+.06),(1.02,7.92),(1.65,7.92)):
        put('steel', bx(s*x-r,s*x+r,GANTRY,GANTRY+.90,z-r,z+r), (1,))
        put('trim', bx(s*x-.022,s*x+.022,GANTRY,GANTRY+.082,z-.021,z+.021),(1,))

###############
# The end walls and their doors
###############

ENTRY_AT, FAR_AT = ((0, 0, 0), (1, 0, 0), (0, 1, 0)), ((0, 0, FAR_WALL), (-1, 0, 0), (0, 1, 0))  # drawn as someone facing them sees them
END = [(-1.58, -0.02), (1.58, -0.02), (KNEE[0] + 0.02, KNEE[1]), (slope_x(TALL) + 0.02, TALL + 0.01), (-slope_x(TALL) - 0.02, TALL + 0.01), (-KNEE[0] - 0.02, KNEE[1])]
flip = lambda loop: [(-x, y) for x, y in loop]


def on(where: tuple, material: str, bm: bmesh.types.BMesh, node: str = 'ops', lift: float = 0.0) -> None:
    """A piece drawn on an end wall."""
    put(material, stood(kit.move(bm, 0, 0, lift), *where), (1,), node=node)


def hazards(where: tuple, x0: float, x1: float, y0: float, y1: float, node: str, lift: float) -> None:
    """A run of slanted yellow bars."""
    for i in range(int((y1 - y0) / 0.075)):
        y = y0 + i * 0.075
        on(where, 'hazard', sheet([(x0, y), (x1, y + 0.035), (x1, y + 0.068), (x0, y + 0.033)]), node, lift)


# 28 29 24: the entry end, its wide door in two leaves
DOOR = (0.80, 0.10, 2.20)
# Give the jamb its full reveal behind the split leaves. The former
# unplaced gantry seat reached the same depth behind the entry plane.
on(ENTRY_AT, 'panel_map_dark', framed(END, [rect(-DOOR[0], DOOR[1], DOOR[0], DOOR[2])], 0.03, 0.006, foot=-0.12))
for loop in ([(-1.35, 2.02), (-0.98, 2.02), (-0.98, 1.40)], [(-1.86, 0.92), (-0.98, 0.92), (-0.98, 0.34), (-1.38, 0.34)], [(-1.42, 1.62), (-1.62, 1.18), (-1.06, 1.18)]):
    for l in (loop, flip(loop)):
        on(ENTRY_AT, 'redLine', ring(eased(l, 0.05), 0.026), lift=0.03)
for s in (1, -1):
    on(ENTRY_AT, 'red', sheet(wound([(s * 1.58, 1.165), (s * 1.08, 1.165), (s * 1.10, 1.215), (s * 1.56, 1.215)])), lift=0.046)
    for a, b in (((s * 0.905, 1.58), (s * 0.905, 2.05)), ((s * 1.47, 1.68), (s * 1.12, 1.35)), ((s * 1.72, 1.02), (s * 1.25, 1.02))):
        on(ENTRY_AT, 'steel', pipe([(*a, 0.07), (*b, 0.07)], 0.016, 24))
        for x,h in (a,b):
            on(ENTRY_AT,'trim',pad(x-.021,x+.021,h-.022,h+.022,.025,.088))
    # Red keeper across the service card, with three white write-in lines.
    on(ENTRY_AT,'red',sheet(rect(s*.98-.072,1.25,s*.98+.072,1.275),.038))
    for h in (1.13,1.16,1.19):
        on(ENTRY_AT,'black',sheet(rect(s*.98-.058,h,s*.98+.058,h+.006),.038))
    on(ENTRY_AT, 'paper', bx(s * 0.98 - 0.075, s * 0.98 + 0.075, 1.09, 1.28, 0.03, 0.036))
for x,y in ((-1.16,2.),(1.02,1.8)):
    on(ENTRY_AT,'black',pad(x-.037,x+.037,y-.082,y+.082,.024,.074))
on(FAR_AT,'black',pad(-1.31,-1.23,1.42,1.58,.024,.074))
on(ENTRY_AT,'trim',pad(-1.202,-1.118,1.978,2.022,.061,.145))
on(ENTRY_AT, 'steel', rod(0.05, 0.34, (-1.16, 2.0, 0.09)))
on(ENTRY_AT, 'paper', rod(0.035, 0.24, (1.02, 1.80, 0.08)))
on(ENTRY_AT, 'case', rod(0.037, 0.10, (1.02, 1.76, 0.08), capped=False))
on(ENTRY_AT, 'lampBlue', bx(1.0, 1.04, 1.93, 2.0, 0.06, 0.10))
on(ENTRY_AT, 'steel', bx(-0.86, 0.86, 0.02, DOOR[1], 0.0, 0.10))
for i in range(12):
    x = -0.80 + i * 0.135
    on(ENTRY_AT, 'hazard', sheet([(x, 0.035), (x + 0.06, 0.035), (x + 0.09, 0.085), (x + 0.03, 0.085)]), lift=0.102)
HALF = [                                                    # one leaf's dark panes, from the seam at x = 0
    [(0.12, 2.12), (0.70, 2.12), (0.70, 1.76), (0.20, 1.28), (0.12, 1.28)], [(0.70, 1.58), (0.70, 1.10), (0.26, 1.10), (0.26, 1.15)],
    [(0.055, 1.24), (0.145, 1.13), (0.145, 0.95), (0.055, 0.84)], [(0.26, 0.96), (0.70, 0.96), (0.70, 0.52), (0.62, 0.52), (0.26, 0.89)], [(0.12, 0.82), (0.17, 0.82), (0.64, 0.38), (0.64, 0.28), (0.12, 0.28)],
]
for s, node in ((-1, 'door_entry_r'), (1, 'door_entry_l')):
    model.node(node)
    loops = [[(s * x, y) for x, y in loop] for loop in HALF]
    on(ENTRY_AT, 'doorEntry', framed(rect(*sorted((s * 0.004, s * (DOOR[0] - 0.004)))[:1], DOOR[1], sorted((s * 0.004, s * (DOOR[0] - 0.004)))[1], DOOR[2]), [eased(l, 0.022) for l in loops], 0.045, 0.008), node, -0.02)
    on(ENTRY_AT, 'panel_map_dark', sheet(rect(min(0, s * 0.79), DOOR[1], max(0, s * 0.79), DOOR[2])), node, 0.004)
    a, b = sorted((s * 0.135, s * 0.195))
    hazards(ENTRY_AT, a, b, 1.33, 2.08, node, 0.007)
    hazards(ENTRY_AT, a, b, 0.33, 0.74, node, 0.007)
    on(ENTRY_AT, 'red', sheet(rect(min(s * 0.68, s * 0.30), 0.86, max(s * 0.68, s * 0.30), 0.94)), node, 0.007)
on(ENTRY_AT, 'label', sheet(rect(-0.64, 1.26, -0.48, 1.33)), 'door_entry_r', 0.008)
on(ENTRY_AT, 'paper', stencil('36-A', -0.64, 1.14, 0.07), 'door_entry_r', 0.007)
on(ENTRY_AT, 'paper', stencil('WORN', 0.34, 1.17, 0.035), 'door_entry_l', 0.007)
on(ENTRY_AT, 'paper', stencil('A3', 0.54, 1.14, 0.07), 'door_entry_l', 0.007)
on(ENTRY_AT, 'paper', stencil('VVV', 0.22, 0.31, 0.05), 'door_entry_l', 0.007)

# 30 23 27 25: the far end, its narrow door set to one side, red lines round broad dark panels beside it
C, HW = -0.585, 0.365                                       # as drawn: the door's middle and half its width
on(FAR_AT, 'panel_map_dark', framed(END, [rect(C - HW, 0.10, C + HW, 2.02)], 0.03, 0.006))
for loop in ([(-0.08, 2.04), (0.10, 2.04), (0.44, 1.14), (0.20, 1.08), (-0.03, 1.32)], [(0.42, 2.04), (1.26, 2.04), (1.42, 1.66), (0.80, 1.06), (0.62, 1.03), (0.52, 1.14)], [(0.30, 0.22), (0.30, 0.42), (0.62, 0.84), (0.72, 0.84), (1.36, 0.22)], [(0.98, 0.88), (1.80, 0.88), (1.60, 0.40)], [(-1.44, 1.62), (-1.17, 1.94), (-1.17, 1.02), (-1.50, 1.02)], [(-1.75, 0.88), (-1.12, 0.88), (-1.12, 0.30), (-1.52, 0.30)]):
    on(FAR_AT, 'redLine', ring(eased(loop, 0.05), 0.026), lift=0.03)
on(FAR_AT, 'red', stencil('DE', 0.60, 1.40, 0.13), lift=0.031)
on(FAR_AT, 'red', stencil('CAUTION', 0.60, 1.33, 0.035), lift=0.031)
for x, y0, y1 in ((-1.10, 1.24, 1.69), (-0.14, 1.23, 1.68)):
    on(FAR_AT, 'steel', bx(x - 0.022, x + 0.022, y0, y1, 0.03, 0.075, 0.006))
on(FAR_AT, 'paper', rod(0.035, 0.22, (-1.27, 1.50, 0.08)))
on(FAR_AT, 'case', rod(0.037, 0.09, (-1.27, 1.46, 0.08), capped=False))
on(FAR_AT, 'lampBlue', bx(-1.29, -1.25, 1.62, 1.72, 0.06, 0.10))
on(FAR_AT, 'steel', bx(-1.34, -1.24, 1.71, 1.735, 0.05, 0.10))
on(FAR_AT, 'trim', bx(-1.40, 1.40, 2.10, 2.17, 0.03, 0.08))
on(FAR_AT, 'steel', bx(C - HW - 0.03, C + HW + 0.03, 0.0, 0.10, 0.0, 0.09))
# Recessed jamb, outer shadow groove and the projecting steel stop.
for hand in (-1, 1):
    jamb = C + hand * HW
    mid = jamb + hand * .043
    for low, high, depth, mat in ((0, .077, .027, 'black'), (.054, .097, .055, 'steel')):
        u, v = sorted((jamb+hand*low, jamb+hand*high))
        on(FAR_AT, mat, bx(u,v,.10,2.02,.005,depth))
    # Two dog pockets beside the strike.
    for h in (.32,1.82):
        on(FAR_AT,'black',sheet(rect(mid-.016,h,mid+.016,h+.063),.028))
        on(FAR_AT,'steel',sheet(rect(mid-.010,h+.014,mid+.010,h+.048),.029))
    # Inset keeper with two countersunk heads.
    on(FAR_AT,'steel',pad(mid-.012,mid+.012,1.23,1.67,.026,.046))
    for at in (1.26,1.64):
        on(FAR_AT,'black',sheet([(mid-.007,at),(mid,at-.007),(mid+.007,at),(mid,at+.007)],.047))
    for h in (.17,.94,1.93):
        on(FAR_AT,'black',sheet(rect(mid-.011,h,mid+.011,h+.009),.029))
    # Gasket just outside the sweep of the leaf.
    edge = jamb + hand*.012
    on(FAR_AT,'rubber',pad(edge-.009,edge+.009,.10,2.02,.026,.048))
    # Pair of sloping shoulders under the lintel casting.
    on(FAR_AT,'trim',sheet(wound([(jamb,2.02),(jamb+hand*.088,1.941),
                                  (jamb+hand*.088,2.02)]),.056))
on(FAR_AT,'black',bx(C-HW-.08,C+HW+.08,2.02,2.092,.005,.030))
for i in range(5):
    on(FAR_AT, 'hazard', sheet([(C - 0.33 + i * 0.14, 0.03), (C - 0.27 + i * 0.14, 0.03), (C - 0.24 + i * 0.14, 0.08), (C - 0.30 + i * 0.14, 0.08)]), lift=0.092)
model.node('door_far')
LEAF = [
    [(0.075, 1.92), (0.30, 1.92), (0.30, 1.37), (0.27, 1.37), (0.075, 1.60)], [(0.075, 1.47), (0.30, 1.23), (0.30, 1.19), (0.27, 1.165), (0.075, 1.165)],
    [(0.30, 1.13), (0.15, 1.13), (0.22, 1.06), (0.15, 0.985), (0.30, 0.985)], [(0.075, 0.95), (0.27, 0.95), (0.30, 0.91), (0.30, 0.86), (0.075, 0.68)], [(0.075, 0.55), (0.30, 0.73), (0.30, 0.23), (0.075, 0.23)],
]
panes = [[(C + s * x, y) for x, y in loop] for loop in LEAF for s in (1, -1)] + [[(C + s * x, y) for x, y in ((0.10, 1.13), (0.16, 1.06), (0.10, 0.985), (0.06, 0.985), (0.12, 1.06), (0.06, 1.13))] for s in (1, -1)]
on(FAR_AT, 'doorFar', framed(rect(C - HW + 0.004, 0.10, C + HW - 0.004, 2.016), panes, 0.045, 0.008), 'door_far', -0.02)
on(FAR_AT, 'panel_map_dark', sheet(rect(C - 0.34, 0.15, C + 0.34, 1.98)), 'door_far', 0.004)
for s in (1, -1):
    a, b = sorted((C + s * 0.085, C + s * 0.135))
    hazards(FAR_AT, a, b, 1.55, 1.88, 'door_far', 0.007)
    hazards(FAR_AT, a, b, 0.27, 0.55, 'door_far', 0.007)
    on(FAR_AT, 'red', sheet(rect(min(C + s * 0.08, C + s * 0.26), 0.90, max(C + s * 0.08, C + s * 0.26), 0.94)), 'door_far', 0.007)
on(FAR_AT, 'paper', stencil('36-D', C - 0.27, 1.185, 0.035), 'door_far', 0.007)
on(FAR_AT, 'paper', stencil('WORN A5', C + 0.085, 1.185, 0.026), 'door_far', 0.007)
on(FAR_AT, 'label', sheet(rect(C - 0.22, 0.82, C - 0.10, 0.88)), 'door_far', 0.007)

###############
# Sealed stores. The irreversible lock bridges both jambs on the fixed bulkhead.
for hand in (-1, 1):
    x = C + hand*.418
    on(FAR_AT, 'steel', shoulder(.092,.179,.061,(x,1.3975,.0565),2,1,.008))
    on(FAR_AT, 'rubber', pad(x-.025, x+.025, 1.322, 1.47, .086, .095))
    for y in (1.337, 1.456):
        on(FAR_AT, 'paper', sheet(rect(x-.015,y,x+.015,y+.006)), lift=.096)
on(FAR_AT, 'red', bx(C-.403, C+.403, 1.355, 1.443, .033, .083, .009))
on(FAR_AT, 'black', pad(C-.304, C+.304, 1.326, 1.47, .082, .103))
on(FAR_AT, 'hazard', ring(rect(C-.291, 1.338, C+.291, 1.458), .004, .104))
on(FAR_AT, 'paper', stencil('STORES - SEALED', C-.246, 1.369, .045), lift=.105)
on(FAR_AT, 'steel', shoulder(.164,.119,.060,(C,1.5175,.056),2,1,.01))
on(FAR_AT, 'black', pad(C-.068, C+.068, 1.48, 1.56, .085, .096))
on(FAR_AT, 'lampRed', pad(C-.052, C+.052, 1.496, 1.544, .095, .11))

# The plot table
###############

tx, tz, tw, td, th = TABLE
top = eased(rect(-tw / 2, -td / 2, tw / 2, td / 2), 0.072, 3)
face = rect(-0.42, -0.23, 0.42, 0.23)
at = ((tx, 0, tz), (-1, 0, 0), ALONG)
put('rubber', stood(framed(top, [face], th, 0.014, th - 0.045), *at), (1,))
put('redLine', stood(framed(top, [inset(wound(top), .043)], th+.005, .011, th-.05), *at), (1,))
put('steel', stood(framed(inset(wound(top), -.014), [], th-.060, .009, th-.122), *at), (1,))
put('black', bx(tx-.145,tx+.145,th-.125,th+.008,tz+td/2-.052,tz+td/2+.015), (1,))
put('rubber', stood(framed(inset(wound(top), -0.02), [], th - 0.045, 0.02, th - 0.138), *at), (1,))
model.node('screen_table')
put('screenTable', stood(sheet(face, th - 0.021), *at), (1,), node='screen_table')
for k in range(3):                                          # 27 30: the plot's circles and lines
    q = 0.06 + 0.06 * k
    loop = [(0.14 + q * math.cos(t * math.pi / 12), q * math.sin(t * math.pi / 12)) for t in range(24)]
    put('screenInk', stood(ring(loop, 0.004, th - 0.0205), *at), (1,), node='screen_table')
for i in range(7):
    put('screenInk', stood(sheet(rect(-0.39, -0.20 + i * 0.058, -0.33 + 0.10 * rng.random(), -0.19 + i * 0.058), th - 0.020), *at), (1,), node='screen_table')
put('lampTable', bx(tx - tw / 2 + 0.094, tx + tw / 2 - 0.131, th - 0.033, th - 0.019, tz - td / 2 - 0.034, tz - td / 2 - 0.006, 0.003), (1,))
# Slotted return over the near edge in 30.
for j in range(9):
    for hand in (-1,1):
        u = hand * (.18 + .03*j)
        put('black', stood(sheet(rect(u-.005,th-.115,u+.005,th-.075)),
                           (tx,0,tz-td/2-.024), (-1,0,0), (0,1,0)), (1,))
for i in range(8):
    x = tx-.39 + i*.11
    put('trim', stood(sheet(rect(x-.005,th-.096,x+.005,th-.086)),(0,0,tz-td/2-.027),(-1,0,0),(0,1,0)),(1,))
# Finger recess and the slotted liner on the right-hand return.
put('black', stood(sheet(rect(-.022,th-.111,.022,th-.073)),
                    (tx,0,tz-td/2-.025), (-1,0,0), (0,1,0)), (1,))
for s in (-1, 1):                                           # vents, handles, the row of little lamps
    for i in range(0, 8, 2):
        # Two-millimetre black slots flush with the fascia.
        slot = s*.3 - .14 + i*.04
        put('black', stood(sheet(rect(slot, th-.115, slot+.01, th-.072), .022),
                           (tx,0,tz-td/2), (-1,0,0), (0,1,0)), (1,))
    put('steel', pipe([(tx + s * (tw / 2 + 0.01), th - 0.10, tz - 0.14), (tx + s * (tw / 2 + 0.05), th - 0.10, tz - 0.14), (tx + s * (tw / 2 + 0.05), th - 0.10, tz + 0.14), (tx + s * (tw / 2 + 0.01), th - 0.10, tz + 0.14)], 0.010, 24), (1,))
    for dz in (-.14,.14):
        x=tx+s*(tw/2+.005)
        put('trim',bx(x-.016,x+.016,th-.118,th-.082,tz+dz-.016,tz+dz+.016),(1,))
    # The corner studs reflect the table strip.
    for z in (tz-.216,tz+.216):
        x = tx+s*.456
        put('chrome', floor_face(rect(x-.007,z-.009,x+.007,z+.009),th+.006),(1,))
    for i in range(4):
        put(('lampBlue', 'lampRed', 'label', 'black')[(i + (s > 0)) % 4], stood(pad(s*.49-.008,s*.49+.008,-.20+i*.13,-.184+i*.13,0,.006),
                            (tx,th,tz),(-1,0,0),ALONG), (1,))
put('panel_map', bx(tx - 0.34, tx + 0.34, 0.0, th - 0.13, tz - 0.20, tz + 0.20, 0.03), (1,))
put('panel_map_dark', bx(tx - 0.42, tx + 0.42, 0.0, 0.07, tz - 0.26, tz + 0.26, 0.02), (1,))
for s in (-1, 1):
    put('panel_map_light', stood(framed(rect(-0.30, 0.12, -0.03, 0.70) if s < 0 else rect(0.03, 0.12, 0.30, 0.70), [], 0.012, 0.004), (tx, 0, tz - 0.20), (-1, 0, 0), (0, 1, 0)), (1,))

###############
# The station screens: a wide curved glass hung before each station's wall
###############


def glass_at(u: float, v: float, off: float, z: float) -> Vector:
    """A point of a station's screen: u along it (-1 to 1), v up it (0 to 1), its ends curling into the room."""
    lean = 1 - v
    return Vector((3.40 + 0.19 * lean - 0.10 * u * u - off, 1.115 + 0.49 * v - 0.035 * u * u * (1 - 2 * v), z + 0.50 * u))


def pane(cells: list, off: float, z: float, nu: int = 1) -> bmesh.types.BMesh:
    """Flat patches (u0, v0, u1, v1) laid on the curved glass."""
    bm = bmesh.new()
    for u0, v0, u1, v1 in cells:
        for i in range(nu):
            a, b = u0 + (u1 - u0) * i / nu, u0 + (u1 - u0) * (i + 1) / nu
            q = [bm.verts.new(glass_at(u, v, off, z)) for u, v in ((a, v0), (b, v0), (b, v1), (a, v1))]
            bm.faces.new(q)
    bm.normal_update()
    return bm


names = {(1, 5.32): 'screen_a3', (-1, 5.32): 'screen_a2', (1, 6.92): 'screen_a4', (-1, 6.92): 'screen_a1'}
for (side, z), node in names.items():
    model.node(node)
    here = lambda material, cells, off=0.006, nu=1: put(material, pane(cells, off, z, nu), (side,), node=node)
    here('screen', [(-1, 0, 1, 1)], 0.0, 8)

    row = lambda u0, u1, v0, v1, n, fill=0.6: [(u0, v0 + (v1 - v0) * i / n, u1, v0 + (v1 - v0) * (i + fill) / n) for i in range(n)]
    col = lambda u0, u1, v0, v1, n, fill=0.6: [(u0 + (u1 - u0) * i / n, v0, u0 + (u1 - u0) * (i + fill) / n, v1) for i in range(n)]
    # Instrument cards on both pairs of glass. The station faces remain
    # separate so the two live instruments can be swapped by the game.
    def trace(mat, points, width):
        bm=bmesh.new()
        for (a,b),(c,d) in zip(points,points[1:]):
            dx,dy = Vector((b-d,c-a)).normalized()*width/2
            bm.faces.new([bm.verts.new(glass_at(u,v,.008,z)) for u,v in
                         ((a-dx,b-dy),(c-dx,d-dy),(c+dx,d+dy),(a+dx,b+dy))])
        bm.normal_update()
        put(mat,bm,(side,),node=node)

    def legend(text, u, v, h, mat='screenPale'):
        bm=stencil(text,0,0,h,heavy=.153)
        for p in bm.verts:
            offset = p.co.x if side > 0 else (3*len(text)-1)*h/4-p.co.x
            p.co=glass_at(u+offset,v+p.co.y,.008,z)
        if side < 0:
            bmesh.ops.reverse_faces(bm,faces=bm.faces[:])
        bm.normal_update()
        put(mat,bm,(side,),node=node)

    for i, title in enumerate(('RNG','VEL','T1')):
        origin = -.930+.355*i
        legend(title,origin,.804,.064)
        here('screenInk',[(origin,.767,origin+.29,.778)])
    legend('MCRN',.53,.81,.075)
    legend('A'+node[-1],.819,.81,.075,'screenOrange')
    here('screenPink', [(-.97,.902,.97,.918)], nu=8)
    here('screenInk', [(-.97,.88,.96,.893),(-.97,.032,.96,.046)],.013,8)
    here('screenPale',col(-.966,.954,.94,.963,6,.75),.008)
    for x in (-.61,.073,.455):
        here('screenInk',[(x,.08,x+.006,.876)])
    # Range fan and the time history use separate scales.
    for r in (.062,.125):
        trace('screenInk', [(-.784+r*math.cos(q*math.pi/12),.448+2*r*math.sin(q*math.pi/12))
                            for q in range(25)],.008)
    azimuth = .71*z+side
    du,dv = .114*math.cos(azimuth), .228*math.sin(azimuth)
    trace('screenOrange',[(-.784-du,.448-dv),(-.784,.448),(-.784+du,.448+dv)],.012)
    here('screenPale',[(-.797,.425,-.771,.472),(-.705,.386,-.693,.411)])
    here('screenInk',row(-.573,.036,.371,.743,5,.065),nu=2)
    tone='screenPink' if z>6 else 'screenInk'
    history = [.42,.49,.471,.61,.524,.548,.71,.648,.68]
    if z < 6:
        history = [.68,.62,.65,.49,.52,.47,.49,.397,.448]
    trace(tone,list(zip(np.linspace(-.57,.024,9),history)),.014)
    trace('screenPale',[(-.57,.54),(-.46,.55),(-.35,.59),(-.25,.58),(-.08,.625),(.024,.62)],.007)
    for j in range(4):
        v=.125+j*.051
        here('screenInk',col(-.563,.03,v,v+.019,5,.65))
    for i in range(8):
        u=.116+.038*i
        here('screenOrange' if i in (1,6) else tone,[(u,.38,u+.023,.46+.221*abs(math.cos(i*.74+z+side)))])
    here('screenPale',row(.112,.407,.115,.30,4,.24))
    for i in range(6):
        v=.333+.07*i
        here('screenOrange' if i in (0,3) else 'screenPale',[(.501,v,.541,v+.032)])
        here('screenPink',[(.57,v,.93-.033*((i+side)%4),v+.019)])
    here('screenPale',col(.50,.95,.107,.23,4,.76))
    for v, h in ((1.0, 0.022), (0.0, 0.014)):               # its bright top and bottom edges, the clamp, the arm to the wall
        line = [glass_at(u, v, 0.0, z) for u in np.linspace(-1, 1, 7)]
        # Continuous folded aluminium screen edge, with a single return at
        # either end. The aluminium follows the curve of the glass.
        for a,b in zip(line,line[1:]):
            edge=bar(a,b,.016,h)
            along=(b-a).normalized()
            bmesh.ops.delete(edge,geom=[f for f in edge.faces if abs(f.normal.dot(along))>.99],context='FACES')
            put('trim',edge,(side,),node=node)
    c = glass_at(0, 1.0, 0.0, z)
    put('black',stood(framed(rect(-.09,-.01,.09,.045),[],.03,.006,-.05),
                      c,ALONG,(0,1,0)),(side,),node=node)
    put('trim',bar((c.x+.026,c.y,z),(c.x+.16,c.y-.204,z),.048,.055),(side,),node=node)
    put('rubber', bar((c.x + 0.15, c.y - 0.2, z), (3.95, c.y - 0.42, z), 0.06, 0.08), (side,), node=node)

###############
# The crash couches: a black shell on a gimbal, its back to the aisle, hung with hoses
###############

SPINE = [(0.10, 1.05, 0.18), (0.09, 0.84, 0.25), (0.14, 0.64, 0.25), (0.26, 0.47, 0.25), (0.44, 0.38, 0.26), (0.66, 0.40, 0.24), (0.86, 0.42, 0.22), (1.04, 0.32, 0.18), (1.18, 0.17, 0.15)]  # out from the back, up from the platform, half width


def shell() -> bmesh.types.BMesh:
    """The couch's shell: a shallow trough down the spine, 3 cm thick, open side up."""
    bm = bmesh.new()
    pts = [Vector((x, y)) for x, y, _ in SPINE]
    rows = []
    for i, (p, (_, _, half)) in enumerate(zip(pts, SPINE)):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        n = Vector((-t.y, t.x))                             # to the sitter's side
        ring = []
        for s, rise in ((-1, 0.075), (-0.78, 0.022), (0.78, 0.022), (1, 0.075), (1, 0.040), (0.70, -0.030), (-0.70, -0.030), (-1, 0.040)):
            q = p + n * rise
            ring.append(bm.verts.new((q.x, q.y, s * half)))
        rows.append(ring)
    for a, b in zip(rows, rows[1:]):
        bridge(bm, a, b)
    bm.faces.new(rows[0])
    bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bolster(tall, width):
    """Round the four exposed shoulders. The cushion back sits inside the trough."""
    bm = kit.box(tall, 0.064, width, bevel=0)
    # Crown the front, taper the lumbar ends and pull the seams into the shell.
    edges = [e for e in bm.edges if all(v.co.y > 0 for v in e.verts)]
    bmesh.ops.bevel(bm, geom=edges, offset=.022, segments=1, affect='EDGES')
    for v in bm.verts:
        v.co.z *= .94 if v.co.x < 0 else 1.
        if v.co.y > .02:
            v.co.y += .008
    return against(bm,1,-1)


def couch(name: str, side: int, z: float, back: float) -> None:
    """One couch facing its station, its spine back metres off the axis."""
    model.node(name)
    model.node('screen_' + name)
    hand = 1 if side > 0 else -1

    def part(material: str, bm: bmesh.types.BMesh, node: str = name, smooth: float = 40.0) -> None:
        if node == name:
            assert min(v.co.x for v in bm.verts) >= -.28079, 'Couch intrudes into the aisle'
        put(material, kit.move(bm, back, DECK + 0.02, z), (side,), node=node, smooth=smooth)
    def strut(*args):
        # Cut the two square ends where the section disappears into the joint.
        bm = bar(*args)
        direction = (Vector(args[1])-Vector(args[0])).normalized()
        bmesh.ops.delete(bm,geom=[p for p in bm.faces if abs(p.normal.dot(direction))>.999],context='FACES')
        return bm
    part('shellBlack', shell(), smooth=60)
    for x, y, w, tall, tilt in ((0.155, 0.90, 0.32, 0.17, 97), (0.165, 0.70, 0.36, 0.18, 108), (0.31, 0.485, 0.38, 0.17, 140), (0.55, 0.415, 0.38, 0.20, 180), (0.78, 0.435, 0.37, 0.18, 182), (0.99, 0.385, 0.28, 0.16, 212)):
        def upholstery(mesh):
            return kit.move(kit.turn(mesh, 'z', tilt - 180), x, y + .034, 0)
        part('rubber', upholstery(bolster(tall, w)), smooth=54)
        for edge in (-.29,.29):
            part('pipe', upholstery(stood(sheet(rect(.024-tall/2,edge*w-.002,tall/2-.024,edge*w+.002)),
                                          (0,.0407,0),(1,0,0),(0,0,-1))))
    oval = [(0.123 * math.cos(k * math.tau / 24), 0.160 * math.sin(k * math.tau / 24)) for k in range(24)]
    # Three stitched panels share a rolled perimeter. The cheek rolls stand
    # higher than the centre so the helmet settles into the middle of the pad.
    outline = [(math.copysign(.144*abs(x/.123)**.68,x),y) for x,y in oval]
    front = ((.055,1.17,0),(0,0,-1),(-.10,1,0))
    def head_band(mat, outer, inner):
        bm=bmesh.new()
        bridge(bm,*[[bm.verts.new((u*a,v*b,d)) for u,v in outline]
                    for a,b,d in (outer,inner)])
        part(mat,stood(bm,*front),smooth=55)
    head_band('panel_map_dark',(1,1,0),(.96,.97,.025))
    head_band('steel',(.96,.97,.025),(.89,.895,.029))
    face = [(u*.89,v*.895) for u,v in outline]
    cushion=bmesh.new()
    rim = [cushion.verts.new((u,v,.029)) for u,v in face]
    crown = [cushion.verts.new((u*.82,v*.81,.079+.024*(abs(u)/.128)**2)) for u,v in face]
    bridge(cushion,rim,crown)
    # Split the crown on the longitudinal seams so the face curves across its width.
    for j in range(12):
        cushion.faces.new(list(dict.fromkeys([crown[j],crown[j+1],crown[23-j],crown[-j]])))
    for i in (4,8):
        # Sew into the crown itself, following its raised surface.
        a,b = crown[i].co, crown[-i].co
        part('hose',stood(sheet(rect(a.x-.002,b.y,a.x+.002,a.y),a.z+.00075),*front))
    part('rubber',stood(cushion,*front),smooth=70)
    # Pressed back with a folded welt and a pair of captive mounting tabs.
    rear = ((.055,1.17,0),(0,0,1),(-.10,1,0))
    part('panel_map',stood(sheet(outline),*rear),smooth=60)
    part('hose',stood(sheet(eased(rect(-.106,-.097,.106,.108),.031),.001),*rear))
    for edge in (-1,1):
        u = .086*edge
        part('steel',stood(sheet(rect(u-.004,-.066,u+.004,.076),.002),*rear))

    # The head flange bolts to a spine spanning the gap above the thoracic shell.
    part('panel_map_dark',bar((.026,.954,0),(.044,1.202,0),.136,.056))
    for edge in (-1,1):
        part('pipe',shoulder(.091,.204,.062,(.103,1.176,edge*.119),0,1,.014))
    # Recessed quick release with two captive lap tongues.
    part('black',shoulder(.115,.067,.139,(.550,.521,0),1,1,.014))
    part('steel',stood(sheet(eased(rect(-.044,-.046,.044,.046),.014)),
                       (.55,.555,0),(1,0,0),(0,0,-1)))
    part('red',against(kit.box(.044,.012,.058,at=(.55,.561,0),bevel=0),1,-1))
    part('paper',stood(sheet(rect(-.012,-.002,.012,.002)),(.55,.5675,0),(1,0,0),(0,0,-1)))
    for sign in (-1, 1):
        def local(x, y, w):
            return (x, y, w * sign)

        part('black', webbing([local(.06,1.12,.08),local(.11,.76,.255),
                            local(.29,.42,.275),local(.55,.355,.255),local(.87,.38,.215)], .026))
        part('steel', strut(local(.05,.96,.10),local(.14,.88,.235),.027,.022))
        part('rubber', strut(local(.105,.983,.117),local(.354,.581,.145),.063,.014))
        part('black', strut(local(.354,.581,.145),local(.533,.527,.035),.058,.016))
        # Steel double-slot slider follows the rake of the shoulder tape.
        for u in (.278,.304):
            v = .983 - (u-.105)*(.983-.581)/(.354-.105)
            part('trim',stood(sheet(rect(-.031,-.007,.031,.007)),local(u+.0063,v+.0039,.14),
                              (0,0,-1),(-.53,.848,0)))
        part('steel',bar(local(.285,.705,.171),local(.311,.663,.171),.011,.012))
        part('hazard',stood(sheet(rect(-.026,-.004,.026,.004)),local(.318,.653,.14),
                            (0,0,-1),(-.53,.848,0)))
    # Form the removable spine cover on a series of changing sections. The
    # wide rear land takes the service door, the turned edges meet the bucket.
    stations = [(.315,-.108,.415,.09),(.419,-.184,.349,.146),
                (.57,-.215,.163,.181),(.82,-.214,.087,.176),
                (.954,-.164,.080,.147),(1.083,-.062,.071,.094)]
    def fairing(start, end):
        bm = bmesh.new()
        rows=[]
        for y,x,front,w in stations:
            section=[(front,-w*.86),(x+.048,-w),(x,-w*.69),
                     (x,w*.69),(x+.048,w),(front,w*.86)]
            rows.append([bm.verts.new((a,y,b)) for a,b in section])
        for a,b in zip(rows,rows[1:]):
            for j in range(start,end):
                bm.faces.new((a[j],a[j+1],b[j+1],b[j]))
        if start==2:
            # Close the lip into the carrier. Top and bottom caps face out.
            for a,b in zip(rows,rows[1:]):
                bm.faces.new((a[5],a[0],b[0],b[5]))
            bm.faces.new(rows[0][::-1])
            bm.faces.new(rows[-1])
        bm.normal_update()
        return bm
    part('panel_map_light',fairing(0,2),smooth=38)
    part('panel_map_dark',fairing(2,3),smooth=38)
    part('panel_map_light',fairing(3,5),smooth=38)
    # Belted coolant line. Its lower run is straight between the clips.
    # Centre of the upper elbow follows the shoulder to a socket in the crossbeam.
    line = [(-.24478,.43,0),(-.24478,.85,0),(-.212,.968,0),
            (-.174,1.004,0),(-.124,1.010,0),(-.057,.945,0)]
    part('hose',pipe(line,.036),smooth=64)
    part('steel',shoulder(.122,.092,.236,(-.107,.938,0),0,-1,.014))
    part('red',shoulder(.184,.124,.252,(-.183,.431,0),0,-1,.018))
    # Tapered access door and the three brushed louvres inside the rebate.
    cover = ((-.216,0,0),(0,0,1),(0,1,0))
    part('trim',stood(framed(eased(rect(-.115,.594,.115,.798),.024),[],.008,.004,-.006),*cover))
    part('shellBlack',stood(sheet(rect(-.103,.606,.103,.786),.009),*cover))
    for y in (.632,.662,.692):
        part('steel',stood(sheet(rect(.050,y,.091,y+.009),.010),*cover))
    part('hazard',stood(sheet(rect(.052,.748,.092,.762),.010),*cover))
    for u in (-.092,.092):
        for h in (.615,.777):
            part('chrome',stood(sheet(rect(u-.005,h-.005,u+.005,h+.005),.010),*cover))
    for y in (.67,.718,.766):
        part('steel',stood(sheet(rect(-.096,y,-.047,y+.011),.010),*cover))
    for y in (.557,.836):
        part('chrome',strut((-.273,y,-.054),(-.273,y,.054),.015,.034))
    for sign in (-1,1):
        # Raised stiffeners double as retaining channels for the flat loom.
        for h in (.542,.821):
            part('steel',strut((-.270,h+.015,sign*.051),(-.112,h+.015,sign*.165),.020,.030))
        part('black',webbing([(-.113,.921,sign*.133),(-.138,.844,sign*.170),
                              (-.144,.75,sign*.182),(-.144,.59,sign*.183),
                              (-.123,.526,sign*.178),(-.079,.466,sign*.135)],.012))
        # Terminal goes under the shoulder lip and back into the lower ferrule.
        part('chrome',strut((-.119,.921,sign*.144),(-.094,.921,sign*.084),.018,.024))
        # Folded keeper locks the lower loom into the release housing.
        part('trim',strut((-.122,.496,sign*.176),(-.118,.456,sign*.108),.021,.026))
    # Three nested steps, a cross shaft and open trunnions on each side.
    part('panel_map_dark',against(kit.box(.99,.034,.58,at=(.40,.018,0),bevel=0),1,-1))
    part('steel', against(kit.box(.85,.035,.48,at=(.40,.05,0),bevel=0),1,-1))
    part('black', against(kit.box(.66,.044,.42,at=(.40,.085,0),bevel=0),1,-1))
    part('black', rod(.101,.20,(.46,.197,0),capped=False))
    part('trim',strut((.46,.26,0),(.44,.329,0),.121,.073,(0,0,1)))
    part('chrome',rod(.04,.57,(.44,.33,0),'z',capped=False))
    for s in (-1, 1):
        hub = (.44,.33,s*.272)
        part('pipe', stood(ring([(x*1.62,y*.86) for x,y in oval],.027,.013),
                           hub,(s,0,0),(0,1,0)))

        # The carrier takes the leg and the diagonal at the same trunnion.
        part('trim',bar((.44,.213,s*.278),(.44,.447,s*.278),.026,.026,(0,0,1)))
        part('steel', strut((-.05,.06,s*.22),(.20,.43,s*.26),.042,.035))
        part('chrome', strut((.17,.11,s*.235),(.32,.33,s*.265),.023,.025))
        part('pipe', strut((.30,.33,s*.26),(.11,.79,s*.238),.034,.048))
        part('trim',strut((.18,.43,s*.26),(.13,.73,s*.242),.025,.029))
        part('steel',bar((.112,.714,s*.224),(.139,.714,s*.259),.024,.026))
        part('chrome',shoulder(.067,.064,.041,(.156,.68,s*.26),2,s,.006))
        part('black', bar((.15,.57,s*.31),(.10,.78,s*.24),.028,.028))
        # Extrude a rolled pad lengthwise with concealed lower seam.
        pad_loop=eased(rect(-.195,-.029,.195,.029),.01)
        part('rubber',stood(framed(pad_loop,[],.047,.006,-.047),(.48,.623,s*.31),(s,0,0),(0,1,0)))
        part('rubber',stood(sheet(pad_loop),(.48,.623,s*.263),(-s,0,0),(0,1,0)))
        part('trim',shoulder(.066,.066,.046,(.28,.57,s*.31),2,s,.007))
        part('black', webbing([(.16,.65,s*.25),(.30,.76,s*.27),(.48,.75,s*.30),(.62,.59,s*.30)],.009))
        part('steel', bar((0.10, 0.05, s * 0.19), (0.24, 0.40, s * 0.27), 0.026, 0.045))
        part('steel', bar((0.80, 0.05, s * 0.16), (0.60, 0.33, s * 0.25), 0.026, 0.045))
        part('black', bar((0.12, 0.30, s * 0.275), (0.84, 0.34, s * 0.265), 0.030, 0.06))
        part('chrome', stood(sheet([(.045*math.cos(i*math.tau/24), .045*math.sin(i*math.tau/24))
                                    for i in range(24)]), (.44,.33,s*.315),(s,0,0),(0,1,0)))
        part('chrome', rod(.045,.047,(.44,.33,s*.2915),'z',capped=False), smooth=50)
        part('chrome', bar((0.24, 0.60, s * 0.31), (0.74, 0.58, s * 0.31), 0.045, 0.022))   # its arms
        part('steel', bar((0.26, 0.34, s * 0.29), (0.34, 0.58, s * 0.31), 0.022, 0.035))
        # The thumb falls over both exposed shoulders of the palm rest.
        palm = kit.box(.16,.05,.07,at=(.80,.60,s*.31),bevel=0)
        edges = [e for e in palm.edges if all(v.co.y>.62 for v in e.verts)
                 and abs(e.verts[0].co.x-e.verts[1].co.x)>.1]
        bmesh.ops.bevel(palm,geom=edges,offset=.009,segments=1,affect='EDGES')
        part('rubber',palm, smooth=46)
        part('chrome',shoulder(.044,.06,.044,(.72,.62,s*.31),0,-1,.005))
    for sign in (-1,1):
        part('steel',bar((.78,.32,sign*.19),(1.20,.15,sign*.19),.026,.03))
    part('chrome', shoulder(.045,.035,.42,(1.20,.15,0),0,1,.006))   # the foot bar

    s, drop = -1, 0.057 if z > 6 else 0.235                    # the small screen on its jointed arm: 24 has one couch's raised, one's low
    knee, wrist = (0.94, 0.70 - drop, s * 0.40), (1.02, 0.80 - drop, s * 0.24)
    part('black',bar((.49,.59,s*.31),knee,.026,.026))
    part('chrome',shoulder(.066,.066,.054,wrist,0,-1,.006))
    part('steel', bar((.88,.59,s*.31),(.82,.61,s*.31),.038,.014))
    part('pipe', bar((.24,.88,-.155),(.37,.59,-.18),.024,.04))
    part('pipe', bar((.24,.88,.155),(.37,.59,.18),.024,.04))
    part('chrome', bar((0.70, 0.56, s * 0.33), knee, 0.030, 0.035))
    part('chrome', bar(knee, wrist, 0.026, 0.030))
    part('steel',shoulder(.054,.05,.06,knee,0,1,.006))
    at = ((1.04 - drop * 0.27, 0.86 - drop, s * 0.215), (0, 0, 1), (0.34, 1, 0))
    part('trim', stood(framed(eased(rect(-0.15, -0.085, 0.15, 0.085), 0.02), [], 0.010, 0.003, -0.012), *at), 'screen_' + name)
    part('screen', stood(sheet(rect(-0.138, -0.073, 0.138, 0.073), 0.0112), *at), 'screen_' + name)
    for j in range(4):
        for u in (-.112,.078):
            y = .046 - .027*j
            part('screenInk', stood(sheet(rect(u,y,u+.024,y+.007),.012), *at), 'screen_' + name)
    for c in (-0.046, 0.046):
        part('screenOrange', stood(sheet([(c - 0.018, -0.05), (c + 0.018, -0.05), (c + 0.008, 0.055), (c - 0.008, 0.055)], 0.012), *at), 'screen_' + name)
        part('screenPale', stood(sheet(rect(c * 1.55 - 0.006, -0.03, c * 1.55 + 0.006, 0.035), 0.012), *at), 'screen_' + name)


for s in (-1, 1):
    for dz in (-.14, .14):
        x = tx + s * (tw / 2 + .05)
        cap = eased(rect(-.007,-.007,.007,.007), .003)
        put('trim', stood(sheet(cap), (x+s*.011,th-.10,tz+dz), (0,0,-s), (0,1,0)), (1,))


for i, (side, z) in enumerate(COUCHES):
    couch(f'couch_{i + 1}', side, z, 1.98)

###############
# Written out
###############

def discard_buried(pieces):
    """Omit faces wholly buried in a solid convex pressing on the same rigid node."""
    limits = []
    covers = []
    for i, obj in enumerate(pieces):
        mesh = obj.data
        xyz = np.array([v.co[:] for v in mesh.vertices])
        limits.append((xyz.min(0), xyz.max(0)))
        if len(mesh.polygons) < 4 or len(mesh.polygons)>100:
            continue
        # Require a closed convex part, including all of its supporting planes.
        if len(xyz)-len(mesh.edges)+len(mesh.polygons)!=2:
            continue
        normals = np.array([p.normal[:] for p in mesh.polygons])
        if np.any(np.linalg.norm(normals,axis=1)<.99):
            continue
        offsets = np.array([p.center.dot(p.normal) for p in mesh.polygons])
        if np.max(xyz @ normals.T - offsets)<.000003:
            covers.append((i,normals,offsets))
    low, high = np.array(limits).transpose(1,0,2)
    for i,obj in enumerate(pieces):
        mesh = obj.data
        nearby = np.all(high>=low[i],axis=1) & np.all(low<=high[i],axis=1)
        candidates = [c for c in covers if c[0]!=i and nearby[c[0]]]
        if not candidates:
            continue
        bm=bmesh.new()
        bm.from_mesh(mesh)
        remove=[]
        bm.normal_update()
        for f in bm.faces:
            points = [v.co + .00001*f.normal for v in f.verts]
            for j,normals,offsets in candidates:
                if all(low[j,0]-.000002 <= p.x <= high[j,0]+.000002 and
                       low[j,1]-.000002 <= p.y <= high[j,1]+.000002 and
                       low[j,2]-.000002 <= p.z <= high[j,2]+.000002 for p in points):
                    if np.max(np.array(points) @ normals.T - offsets) < .000002:
                        remove.append(f)
                        break
        if remove and len(remove)<len(bm.faces):
            bmesh.ops.delete(bm,geom=remove,context='FACES')
            bm.to_mesh(mesh)
        bm.free()


for key, group in model.nodes.items():
    if key == 'ops' or key.startswith('couch_'):
        discard_buried(group['pieces'])

count = model.finish()
for node, obj in model.made.items():
    if max(abs(c) for vert in obj.data.vertices for c in vert.co) > 12:
        raise ValueError(f"Bad extent on {node}")

print('TRIS', sum(count.values()), 'of', BUDGET, count)
if '--parts' in sys.argv:
    for name, ob in model.made.items():
        tally = {}
        for p in ob.data.polygons:
            m = ob.data.materials[p.material_index].name
            tally[m] = tally.get(m, 0) + len(p.vertices) - 2
        print('PART', name, dict(sorted(tally.items(), key=lambda t: -t[1])[:14]))
for ob in model.made.values():                              # what gives light keeps its own colour; the rest a softer shade than a droid's
    data = ob.data.color_attributes['shade'].data
    glows = [m.name.startswith(('lamp', 'screen')) for m in ob.data.materials]
    for p in ob.data.polygons:
        material = ob.data.materials[p.material_index].name
        for k in p.loop_indices:
            s = 1.0 if glows[p.material_index] else min(1.0, 0.45 + 0.55 * (data[k].color[0] - 0.3) / 0.7)
            if material.startswith('lampFrost'):
                x, y, z = ob.data.vertices[ob.data.loops[k].vertex_index].co
                distance = (-y if -y > 5 else WALL_TURN+y) - first
                index = round((distance-wide/2)/step)
                u = (distance-index*step)/wide
                v = (z-foot)/(head-foot)
                s = transmission(index,u,v)
                # Shared emitter colour keeps the falloff continuous across material boundaries.
                data[k].color = (s*(.46+.54*s), s*(.70+.30*s), s, 1)
            elif material == 'hazard':
                neutral = max(.67, s)
                data[k].color = (neutral, neutral, neutral, 1)
            elif material.startswith('lampLens') and material != 'lampLensBack':
                # Measure relief normal to each bank, including its reflected copies.
                x, y, z = ob.data.vertices[ob.data.loops[k].vertex_index].co
                point = Vector((abs(x), z, -y if -y > 5.8 else LENS_TURN + y))
                relief = (point - SPREAD_AT).dot(SPREAD_N)
                t = min(1.0, max(0.0, (relief - .013) / .022))
                # A pale reflected crest above blue glass, brightest under the
                # outer strip. Common hue at the rim avoids a dark sawtooth.
                grain = math.sin(249*point.x+165*point.y-313*point.z)
                # Falloff from a tube in the return of the bank. Evaluate in
                # wall coordinates so the mirrored banks carry the same grade.
                origin = Vector(spread(LENS['diamond'][0]))
                tangent = (Vector(spread(LENS['diamond'][1]))-origin).normalized()
                radius = abs(tangent.cross(Vector(spread((point.y,point.z)))-origin))
                wash = .48+.52*math.exp(-3.1*radius)
                if point.y < .97:
                    wash = .20+.34*max(0,point.y-.40)
                elif point.y < 1.76 and point.z < 8.34:
                    wash = .45+.35*math.exp(-6*abs(point.z-8.118))
                light = wash*(.16+.84*t)*(.83+.17*grain)
                if relief > .037:
                    data[k].color = (.91,1,1,1)
                    continue
                elif material == 'lampLensHot' and t > .9:
                    light = .87+.13*grain
                data[k].color = (light*(.22+.59*t),light*(.86+.14*t), light, 1)
            elif material == 'lampLensBack':
                data[k].color = (.12,.30,.56,1)
            elif glows[p.material_index]:
                data[k].color = (1,1,1,1)
            else:
                x, neg_z, height = ob.data.vertices[ob.data.loops[k].vertex_index].co
                if ob.name == 'ops' and height>3.25 and 9.8 < -neg_z < 10.51 and abs(x)<1.09:
                    if material == 'rubber':
                        data[k].color = (.53,.74,.93,1)
                        continue
                    if material == 'red':
                        data[k].color = (.93,.84,.77,1)
                        continue
                    light = .40+.55*s+.05*abs(p.normal.z)
                    data[k].color = (.62*light,.92*light,light,1)
                    continue
                if ob.name in ('ladder_cockpit', 'hatch_cockpit') or (height > 3 and -neg_z > 11.4):
                    glow = .7 + .29*max(0, 1 - abs(x)*1.8)
                    if material == 'paper':
                        data[k].color = (1, 1, 1, 1)
                    elif material in ('hazard', 'trim', 'steel'):
                        data[k].color = (.75*glow, .98*glow, 1, 1)
                    else:
                        data[k].color = (.4*glow, .7*glow, glow, 1)
                    continue
                lateral = abs(x)
                strip = math.exp(-2.8*abs(lateral-1.585)-1.9*abs(height))
                lens = math.exp(-1.3*((lateral-2.3)**2 + (abs(neg_z+5.9)-2.3)**2 + (height-1.35)**2))
                spill = min(1, 1.72*strip + 2.32*lens)
                well = max(math.exp(-3.1*abs(neg_z+end) - 4.0*abs(height+.35))
                           for end in (1.42,10.73)) if lateral < .98 and height <= 0 else 0
                spill = max(spill, well)
                if material in ('steel','trim') and height < 1 and abs(neg_z+2.25)<1.05:
                    # The bent tubes pick up the strips along their inner radius.
                    spill = max(spill, .88)
                # Galvanised rail with a warm reflection on the tread lips in 29.
                if ob.name == 'ladder' and material == 'steel':
                    face = abs(p.normal.y)
                    level = (.69 + .31*face) * (.83 if p.normal.z < -.15 else 1)
                    if height > 1.45 and lateral > .36:
                        data[k].color = (.33,.85,1,1)
                        continue
                    if height >= 2.95:
                        data[k].color = (.27,.59,.85,1)
                        continue
                    if lateral > .36 and height < 1.45 and -neg_z < climb(height)-.12:
                        shine = abs(p.normal.x)
                        data[k].color = (.41+.59*shine,.80+.2*shine,1,1)
                        continue
                    if 1.58 < height < 2.96 and lateral < .37:
                        data[k].color = (.73,.98,1,1)
                        continue
                    if lateral > .36 and height < 2.9:
                        # Keep only a slim highlight along the grip.
                        level = .83 + .17*abs(p.normal.x)
                        data[k].color = (.91*level, .98*level, level, 1)
                        continue
                    # Keep the lips bright and the unlit web in shade.
                    hot_lip = abs(x) < .326 and p.normal.y > .8
                    if hot_lip:
                        level = 1
                    data[k].color = (level, .82*level, .94*level, 1)
                    continue
                if material == 'steel' and height < -.10 and abs(neg_z+1.48)<.25:
                    data[k].color = (.24*s,.28*s,.34*s,1)
                    continue
                if material == 'panel_map' and 2.5 < height < 2.93 and 3.3 < -neg_z < 8.55:
                    # Reflected station bars under the dark overhead ribs.
                    beam = max(math.exp(-6*abs(neg_z+centre)) for centre in (5.32,6.92))
                    data[k].color = (.13*s, (.19+.43*beam)*s, (.38+.53*beam)*s,1)
                    continue
                if 7.47 < -neg_z < 8.50 and 1.45 < lateral and height < 2.85:
                    # Soft return from the battle bank onto the column and case webbing.
                    if material in ('panel_map_dark','panel_map','trim','net','black'):
                        data[k].color = (.80*s,.42*s,.51*s,1)
                        continue
                if material == 'panel_map_light' and 7.04 < -neg_z < 7.58 and lateral > 2.48:
                    data[k].color = (.75*s,.56*s,.58*s,1)
                    continue
                if material == 'panel_map_light' and height > 2.38 and 4.38 < -neg_z < 7.97:
                    data[k].color = (.14*s,.31*s,.49*s,1)
                    continue
                if material == 'trim' and 2.20 < height < 2.4 and -neg_z > 8.6:
                    data[k].color = (.91*s,.94*s,1,1)
                    continue
                if material == 'steel' and height < 1.1 and -neg_z > 8.96 and lateral < 1.08:
                    data[k].color = (.80*s,.88*s,.99*s,1)
                    continue
                if ob.name.startswith('couch_') or (height>3 and 9.78 < -neg_z < 10.45):
                    # Reflected cyan on the raised cushion shoulders, warmth on the release.
                    if material.startswith('panel_'):
                        data[k].color = (.58*s+.26,.78*s+.21,.82*s+.18,1)
                        continue
                    if material == 'rubber':
                        s = .53+.36*s+.1*abs(p.normal.x)
                    if material in ('red','hazard'):
                        data[k].color = (.94,.86,.82,1)
                        continue
                    if material in ('hose','chrome','steel','pipe','trim'):
                        s = .53+.45*s
                    data[k].color = (.58*s,.87*s,s,1)
                    continue
                if material == 'sign':
                    data[k].color = (.91*s,.64*s,.72*s,1)
                    continue
                if material == 'doorEntry':
                    data[k].color = (.135*s,.26*s,.42*s,1)
                    continue
                if material in ('signInk','label','paper','redLine') and height > .25:
                    data[k].color = (.42*s,.49*s,.69*s,1)
                    continue
                if material == 'steel' and 2.26 < height < 2.31 and -neg_z > 8.6:
                    data[k].color = (.95,.96,1,1)
                    continue
                if material == 'steel' and 7.1 < -neg_z < 7.9 and height > 2.4:
                    data[k].color = (.45,.62,.73,1)
                    continue
                if 1.125 < lateral < 1.71 and 8.76 < -neg_z < 10.31 and .088 < height < 1.02:
                    if material in ('panel_map','panel_map_light','trim','steel','chrome','paper','label'):
                        s=.64+.35*s
                        data[k].color = (.78*s,.92*s,s,1)
                        continue
                if material == 'case' and -neg_z > 7.3:
                    data[k].color = (.41*s,.29*s,.38*s,1)
                    continue
                if material == 'trim' and 2.25 < height < 2.38 and -neg_z > 8.6:
                    data[k].color = (.68,.73,.78,1)
                    continue
                if material == 'net' and 7.5 < -neg_z < 8.05:
                    data[k].color = (.93,.87,.82,1)
                    continue
                if material == 'net' and -neg_z > 8.70:
                    data[k].color = (.38*s,.49*s,.57*s,1)
                    continue
                if -neg_z > 11 and material in ('trim','steel') and height > .1:
                    data[k].color = (.87,.91,.94,1)
                    continue
                if material == 'doorFar':
                    data[k].color = (.84*s,.91*s,.98*s,1)
                    continue
                if height > 2.95:
                    if height < 2.98 and -neg_z > 8.61:
                        if material in ('chrome','steel','trim'):
                            data[k].color = (.54*s,.74*s,.91*s,1)
                            continue
                        if material == 'grate':
                            data[k].color = (.35*s,.74*s,.86*s,1)
                            continue
                    if material == 'steel':
                        data[k].color = (.22*s,.55*s,.78*s,1)
                        continue
                    spill = max(spill,.48)
                if material in ('steel', 'panel_map') and height <= 0 and lateral < 1.07:
                    s = max(.89, s)
                if material == 'panel_map' and height < 0 and 1.39 < -neg_z < 3.18:
                    data[k].color = (.28*s,.40*s,.64*s,1)
                    continue
                if material == 'case':
                    data[k].color = (.99*s,.58*s,.69*s,1)
                    continue
                if material == 'paper' and height < 0:
                    # Light reflected off the service tray and the inner hatch lining.
                    data[k].color = (.75, .86, .97, 1)
                    continue
                if (material == 'steel' and ob.name == 'ops' and .09 < height <= .94 and
                        lateral < .57 and 1.35 < -neg_z < 3.20):
                    # Round hatch tubes have a blue fill and a narrow reflected strip.
                    glint = abs(p.normal.x)*.56 + abs(p.normal.z)*.36
                    data[k].color = (.32+.52*glint,.49+.45*glint,.70+.28*glint,1)
                    continue
                if material == 'grate' and height <= .1 and -neg_z < 3.2:
                    # Galvanised mesh has a neutral reflection by the open bay.
                    warm = .35*math.exp(-1.8*abs(neg_z+1.43))
                    s = max(.81,s)
                    data[k].color = (s*(.21+warm),s*(.36+warm),.61*s,1)
                    continue
                if material == 'trim' and height < .01 and lateral < 1.51:
                    spill = max(.73,spill)
                if material == 'grate' and height <= .1:
                    spill = max(spill,.28)
                if ob.name.startswith('couch_'):
                    spill = max(spill, .38 * math.exp(-abs(height-1.05)))
                if material == 'steel' and .8 < height < 1 and lateral < 1.1:
                    spill = max(spill, .85)
                if material == 'chrome' and height > 1 and lateral > 2.6:
                    spill = max(.95, spill)
                if material == 'steel' and .9 < height < 1.10 and lateral < .80 and 7.72 < -neg_z < 8.42:
                    data[k].color = (.94*s,.86*s,.92*s,1)
                    continue
                if material == 'rubber' and lateral < .95 and height > .8 and 7.6 < -neg_z < 8.54:
                    data[k].color = (.95*s,.70*s,.77*s,1)
                    continue
                if 9.49 < -neg_z < 10.74 and -.031 < height < .012 and -1.024 < x < 0:
                    # Raking light just reaches the stamped lid under the mezzanine.
                    if material in ('panel_map_light','paper','chrome','trim','steel','rubber'):
                        sheen=.48+.32*abs(x+.51)
                        data[k].color=(s*sheen,s*(sheen+.24),s*(sheen+.33),1)
                        continue
                if material == 'net':
                    data[k].color = (.96*s,.93*s,.94*s,1)
                    continue
                data[k].color = (s*(.22-.078*spill),s*(.245+.74*spill),s*(.45+.55*spill),1)
# Scale the linear vertex bake once, after all local light returns. Lift the
# storage bays separately so their surfaces stay readable under the light bars.
for ob in model.made.values():
    shade = ob.data.color_attributes['shade'].data
    for face in ob.data.polygons:
        mat = ob.data.materials[face.material_index].name
        if mat.startswith(('lamp','screen')) or mat=='hazard':
            continue
        for k in face.loop_indices:
            x, nz, y = ob.data.vertices[ob.data.loops[k].vertex_index].co
            c = Vector(shade[k].color[:3]) * .75
            if abs(x)>3.49 and 4.41 < -nz < 7.85 and y<1.89:
                c = c*.80 + Vector((.24,.49,.73))*(.66+.31*abs(face.normal.x))
            elif mat in ('trim','steel','paper','pipe') and 2.31 < abs(x)<3.37 and y<.725 and 3.74 < -nz < 8.03:
                c = Vector((.79,.93,.98))
            elif mat=='rubber' and ob.name.startswith('couch_') and y<1.10:
                c = c*.75 + Vector((.042,.063,.088))
            elif mat == 'case':
                c = Vector((.94,.74,.89))*(.65+.35*abs(face.normal.z))
            elif ob.name.startswith('couch_') and y>1.10:
                c = Vector((.56,.82,.96))*(.69+.28*abs(face.normal.z))
            elif ob.name=='ops' and 2.96 < y < 4.06 and 9.78 < -nz < 10.44:
                # Cool upper rim from the task strip. The front textile catches
                # its return while the support plate stays in shadow.
                if mat in ('hose','pipe'):
                    c = Vector((.70,.88,1.0))*(.70+.29*abs(face.normal.y))
                else:
                    c = Vector((.52,.76,.89))*(.62+.32*abs(face.normal.y))
            elif ob.name=='ops' and y>2.96 and -nz>8.60:
                c = c*.65 + Vector((.32,.51,.61))
            shade[k].color = (*[max(.025,min(1,v)) for v in c],1)
if sum(count.values()) > BUDGET:
    raise ValueError('Ops exceeds the triangle budget')
if '--draft' not in sys.argv:
    # Export the Principled paint, including mapped panels, independently of the baked shade.
    for name, paint in model.mats.items():
        shader = next(n for n in paint.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        shader.inputs['Base Color'].default_value = (*linear(HEX[name]), 1)
    model.write(os.path.abspath(OUT))
