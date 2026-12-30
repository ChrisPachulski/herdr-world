"""The blue room of the Planet Express ship as stills 40, 38 and 54 draw it, modelled in Blender: writes
blueroom.glb in the folder above, in the room's own metres (+x to the right of someone facing the door, +y up,
+z into the room, the door's leaves on z = 0), packed for the page.
blender --background --factory-startup --python world/ships/planetexpress/blender/blueroom.py"""

###############
# Imports
###############

import math
import json
import struct
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, *[os.pardir] * 3, 'droids'))
sys.dont_write_bytecode = True
import kit                                                  # noqa: E402  (world/droids/kit.py)

###############
# Constants
###############

OUT = os.path.join(HERE, os.pardir, 'blueroom.glb')
BUDGET = 45000

# Sizes in metres, read off the stills through their solved cameras; the number after each is the still.
# The two long walls (the door's and the console's) have one folded section: a splayed foot, an upright, a sloped top.
W = 3.105                                                   # 40: half the room's width
HK, HS, KP = 0.59, 2.60, 1.15                               # 40: the two folds' heights, and how far the foot stands out
LEAN, HC = 1.5365, 4.00                                     # 40 54: the sloped top's run for each metre up; the ceiling, over 54's lamps
N, DN = 0.663, 1.014                                        # 40: half the doorway; 38 40: how deep its leaves stand
Q, QD = 0.948, 0.75                                         # 54: half the console's alcove, and its depth
LONG = 8.45                                                 # not drawn whole: three of 38's side bays between the two uprights
TOP = 3.10                                                  # 54: the alcove's roof
ZM = DN + LONG
PANES = ((0.751, 1.452), (1.517, 2.210), (2.264, 3.015))      # 40: the door wall's panes, out from the middle
FAR_PANES = ((1.023, 1.506), (1.560, 2.221), (2.286, 3.007))  # 54
PANE_Y = (0.706, 2.501)                                       # 40 54
SLOPE_PANE, SLOPE_LAMP = (0.185, 1.677), (1.786, 2.224)       # 40 54: up the sloped top from its fold
LAMP_X = (1.663, 3.024)                                       # 54
GRILLE = (0.196, 1.017)                                       # 40: up the splayed foot
BAY, MULLION, EDGE = 2.575, 0.13, 0.219                       # 38: the side walls' bays, the uprights between, and at the corners
TIERS = ((0.08, 0.520), (0.740, 2.448), (2.665, 3.88))        # 38 54
RED_Y, RED_R = (2.351, 1.558, 0.794), 0.09                    # 38 40
SEAM_X, SEAM_Z = (-0.922, 1.047), (1.50, 4.94, 6.95)          # 40
# Leave the full width of the folded threshold and a cross aisle clear.
AISLE = 1.031
TABLE_START = DN + KP + AISLE
TABLE = (-0.632, 0.737, TABLE_START, TABLE_START + 3.265)          # 40, front and back edges above the folded sill
BOARD = (-0.462, 0.596, TABLE_START + 0.025, TABLE_START + 2.705)  # 40
BENCHES = ((-1.210, 1), (1.333, -1))                               # 40: the back's outer face, and which way it looks
BENCH_Z = (3.225, 6.435)                                           # 40 38
CX = 0.078                                                         # 54: the console's middle
DECK_Z, DECK_Y, FALL = 8.84, 1.253, 0.627                          # 54: the deck's back edge, and its fall for each metre toward you
MONITOR = (0.076, 2.326, 1.646, 1.389, 8.734)                      # 54: middle, width and height, and its face
TRACK = [(0.224, 0.796), (0.276, 0.689), (0.376, 0.688), (0.44, 0.793), (0.499, 0.859), (0.568, 0.89), (0.637, 0.895), (0.708, 0.875), (0.775, 0.809), (0.81, 0.74),
         (0.794, 0.66), (0.733, 0.63), (0.658, 0.608), (0.593, 0.608), (0.541, 0.6), (0.537, 0.545), (0.585, 0.485), (0.669, 0.458), (0.762, 0.482), (0.826, 0.507),
         (0.849, 0.455), (0.816, 0.374), (0.705, 0.347), (0.59, 0.377), (0.491, 0.425), (0.409, 0.479), (0.343, 0.514), (0.251, 0.532), (0.191, 0.465), (0.168, 0.384),
         (0.184, 0.257), (0.237, 0.184), (0.356, 0.15), (0.478, 0.18), (0.567, 0.22), (0.655, 0.229), (0.716, 0.208), (0.752, 0.143), (0.779, 0.07), (0.682, 0.06)]  # 40: the board's path
HEX = {                                                     # the stills' own pixels
    'frame': '#667699', 'frameLight': '#8C9CBE', 'line': '#10151D', 'pane': '#235B84', 'paneDark': '#174468', 'paneHigh': '#1B5078', 'paneHighDark': '#133D5D',
    'sideFrame': '#7793B6', 'sideFrameLight': '#93ACCB', 'sidePane': '#2D649D', 'sideDark': '#204C7C', 'grille': '#446F88', 'grilleLine': '#335768', 'grilleLight': '#5F8CA3',
    'greyPanel': '#4A6471', 'reveal': '#3F6274', 'slot': '#2C454A', 'leaf': '#0B3C4F', 'leafPane': '#205E77', 'leafLight': '#3C7C92', 'leafTop': '#09546B', 'leafFoot': '#0B4468',
    'lampRed': '#962E4F', 'lampTeal': '#12C2AC', 'lampGreen': '#5DEBB0', 'lamp': '#E7F9DF', 'indicator': '#61777B', 'floor': '#787B74', 'floorLight': '#92948C', 'floorLine': '#56504B',
    'floorShade': '#40403E', 'stain': '#465F66', 'bench': '#31444A', 'benchEdge': '#1D272E', 'benchLight': '#4B646B', 'table': '#364D54', 'tableEdge': '#222C35', 'tableApron': '#1E2931',
    'board': '#71C637', 'pieceBlue': '#44CEE7', 'pieceRed': '#CC2237', 'pieceOrange': '#D07A08', 'pieceLilac': '#B9B4E6', 'cards': '#F2A6D0', 'cardsLine': '#A9668F', 'white': '#F0F0EE',
    'trackPurple': '#6A12C8', 'trackYellow': '#F2C11E', 'trackGreen': '#3FE01C', 'trackPink': '#D77BE0',
    'alcove': '#677A9A', 'alcoveDark': '#244964', 'alcoveTop': '#20435F', 'alcoveFoot': '#1F4461', 'alcoveSide': '#7994BA', 'lampStrip': '#0ED3B5', 'stripLine': '#0B9C88',
    'pedestal': '#506481', 'pedestalLight': '#758FB0', 'deck': '#18494E', 'deckEdge': '#103337', 'deckLight': '#2A7077', 'ring': '#5B9B83', 'ringDark': '#35594F', 'lampGauge': '#82E167',
    'boss': '#608184', 'button': '#A42E31', 'monitorFrame': '#103337', 'monitorLight': '#2C5A58', 'monitorSide': '#08232A', 'stalk': '#0A262A', 'amber': '#BC7704',
    'screenMonitor': '#1D3F8A', 'screenEdge': '#143375', 'grip': '#5C0610', 'gripCap': '#A98C41', 'shaft': '#152121', 'plug': '#E1E3DE',
    'box': '#444A48', 'boxDark': '#1C2021', 'boxLight': '#5E6664', 'label': '#3EA190', 'pipe': '#33383A', 'crate': '#645246', 'crateTop': '#82725D', 'crateSide': '#6B5F49', 'crateLine': '#2F261F',
    'hullPlate': '#353C42', 'hullDark': '#282C2F', 'hullRib': '#1E3733', 'hullRibTop': '#112422', 'hullRibLine': '#3E7064', 'hullBeam': '#1E1712', 'lampHall': '#3AA962', 'hallFloor': '#261319', 'hallShade': '#13080E',
}
UP = (HC - HS) * math.hypot(1, LEAN)  # the sloped top's length, and the foot's
REAR_RUN = 1.917                      # 54: longer slope under the monitor wall
LOW = math.hypot(HK, KP)
ROOF = (TOP - HS) * math.hypot(1, LEAN)
DEEP = 0.035                                                # how far a frame stands off its panes
FLOOR = ((0, 0, 0), (1, 0, 0), (0, 0, -1))                  # things drawn on the floor: x across, y toward the door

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


def rect(x0: float, y0: float, x1: float, y1: float, r: float = 0.0) -> list:
    """A rectangle, its corners rounded to r."""
    if r <= 0:
        return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    corners = [((x1 - r, y1 - r), 0), ((x0 + r, y1 - r), 1), ((x0 + r, y0 + r), 2), ((x1 - r, y0 + r), 3)]
    return wound([(x + r * math.cos((q + t) * math.pi / 2), y + r * math.sin((q + t) * math.pi / 2)) for (x, y), q in corners for t in (0, 0.5, 1)])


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


def framed(outline: list, windows: list, depth: float = DEEP, bevel: float = 0.006, foot: float = 0.0) -> bmesh.types.BMesh:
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


def steps(a: float, b: float, size: float) -> list[float]:
    """From a to b in even steps no longer than size."""
    n = max(1, math.ceil((b - a) / size - 1e-6))
    return [a + (b - a) * i / n for i in range(n + 1)]


def stud(r: float, h: float) -> dict:
    """A rivet or bolt head as it is drawn: a dark ring round a low flat dome."""
    return {'line': kit.lathe([(r * 1.45, 0.0), (r * 1.45, 0.003), (0, 0.003)], 8), 'head': kit.lathe([(r, 0.0), (r, h * 0.6), (r * 0.6, h), (0, h)], 8)}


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
        for step in range(6):
            t = step / 5
            out.append(tuple(q * (1 - t)**2 + b * (2 * t * (1 - t)) + s * t**2))
    return out


def poly(loop: list, z: float = 0.0) -> bmesh.types.BMesh:
    """One flat face looking along +z."""
    bm = bmesh.new()
    flat(bm, [wound(loop)], z)
    return bm


def ring(outer: list, inner: list, z: float) -> bmesh.types.BMesh:
    """The flat band between two loops of as many corners."""
    bm = bmesh.new()
    bridge(bm, *[[bm.verts.new((*p, z)) for p in wound(loop)] for loop in (outer, inner)])
    bm.normal_update()
    return bm


def disc(x: float, y: float, r: float, n: int = 36, squash: float = 1.0) -> list:
    """A circle's points, or an ellipse's."""
    return [(x + r * math.cos(math.tau * i / n), y + r * squash * math.sin(math.tau * i / n)) for i in range(n)]


def screw_face(x, y, radius, z):
    """A radial fan keeps the tiny arcs round through the packed position grid."""
    bm = bmesh.new()
    mid = bm.verts.new((x, y, z))
    rim = [bm.verts.new((*p, z)) for p in disc(x, y, radius, 24)]
    for i, v in enumerate(rim):
        bm.faces.new((mid, rim[i - 1], v))
    bm.normal_update()
    return bm


def bands(loop: list, way: tuple, wide: float) -> list:
    """Strips wide across along the edges of a loop whose outward side faces way (within 60 degrees): outside it, or inside if wide is negative."""
    out = []
    loop = wound(loop)
    for a, b in zip(loop, loop[1:] + loop[:1]):
        e = (Vector(b) - Vector(a)).normalized()
        n = Vector((e.y, -e.x))
        if n.dot(Vector(way)) > 0.5:
            out.append([tuple(Vector(a)), tuple(Vector(b)), tuple(Vector(b) + n * wide), tuple(Vector(a) + n * wide)])
    return out


def fold(far: bool, part: str, back: float = 0.0) -> tuple:
    """Where a part of a long wall lies (at, along, up), back metres behind the wall: the far wall's x runs the other way."""
    run = REAR_RUN if far else KP
    way, z = (-1, ZM + back) if far else (1, DN - back)
    at, up = {'foot': ((0, 0, z + way * run), (0, HK, -way * run)), 'upright': ((0, HK, z), (0, 1, 0)), 'top': ((0, HS, z), (0, 1, way * LEAN))}[part]
    return at, (way, 0, 0), up


def section(z: float, way: int) -> list:
    """The long walls' folded line from the floor to a recess's roof, as (z, y), for a wall at z."""
    return [(z + way * (KP if way == 1 else REAR_RUN), 0), (z, HK), (z, HS), (z + way * LEAN * (TOP - HS), TOP)]


def cheek(x: float, a: float, b: float, way: int) -> tuple:
    """A recess's side at x between two folded lines, as a loop and where it is stood."""
    k = 1 if x > 0 else -1
    return [(k * z, y) for z, y in section(a, way) + list(reversed(section(b, way)))], ((x, 0, 0), (0, 0, k), (0, 1, 0))


def limb(points: list, r: float, segments: int = 10) -> bmesh.types.BMesh:
    """A round bar through points."""
    return kit.tube([Vector(p) for p in points], r, segments, 1)


###############
# The model
###############

kit.reset()
model = kit.Model('blueroom', {name: (linear(text), 0.8, 0.0) for name, text in HEX.items()}, {'rays': 24, 'reach': 0.35, 'floor': 0.0})
for name in ('blueroom', 'door_left', 'door_right', 'bench_left', 'bench_right', 'screen_monitor', 'grip_left', 'grip_right', 'passage_view'):
    model.node(name)


def add(material: str, bm: bmesh.types.BMesh, smooth: float = 30.0, node: str = 'blueroom') -> None:
    """One piece."""
    model.add(node, material, bm, smooth)


def put(material: str, bm: bmesh.types.BMesh, at: tuple, node: str = 'blueroom') -> None:
    """A flat-drawn piece stood where it belongs."""
    add(material, stood(bm, *at), 30.0, node)


def pane(at: tuple, hole: list, r: float, dark_side: int, colours: tuple, outline: bool = True) -> None:
    """A glazed bay in a frame: the glass, the soft dark band the frame throws on it, the ink round it, the pale line on the frame."""
    glass, dark, light = colours
    put(glass, sheet(hole, 0.006, 0.12), at)
    for strip in bands(hole, (0, 1), -0.020) + bands(hole, (dark_side, 0), -0.020):
        put(dark, poly(strip, 0.009), at)
    if outline:
        put('line', ring(inset(eased(hole, r), -0.002), inset(eased(hole, r), 0.009), 0.012), at)
    for strip in bands(inset(wound(hole), -0.010), (0, -1), 0.012) + bands(inset(wound(hole), -0.010), (-dark_side, 0), 0.012):
        put(light, poly(strip, DEEP + 0.0015), at)


###############
# The two long walls: three tall bays each side of the doorway and of the alcove, a row of sloped ones over
# them, louvred panels on the splayed foot
###############

COLD, HIGH, SIDE = ('pane', 'paneDark', 'frameLight'), ('paneHigh', 'paneHighDark', 'frameLight'), ('sidePane', 'sideDark', 'sideFrameLight')
for far, inner, columns in ((False, N, PANES), (True, Q, FAR_PANES)):
    length = math.hypot(HK, REAR_RUN if far else KP)
    foot, upright, top = (fold(far, part) for part in ('foot', 'upright', 'top'))
    for s in (-1, 1):
        across = lambda a, b: tuple(sorted((s * a, s * b)))
        x0, x1 = across(inner, W)
        holes = [rect(p, PANE_Y[0] - HK, q, PANE_Y[1] - HK) for p, q in (across(*c) for c in columns)]
        put('frame', framed(rect(x0, 0, x1, HS - HK), [eased(h, 0.05) for h in holes]), upright)
        for h in holes:
            pane(upright, h, 0.05, -s, COLD)
        holes = [rect(p, SLOPE_PANE[0], q, SLOPE_PANE[1]) for p, q in (across(*c) for c in columns)]
        a, b = across(1.702, 2.960) if far else across(*LAMP_X)
        glow = rect(a, SLOPE_LAMP[0], b, SLOPE_LAMP[1])
        put('frame', framed(rect(x0, 0, x1, UP), [eased(h, 0.04) for h in holes] + [glow]), top)
        for h in holes:
            pane(top, h, 0.04, -s, HIGH)
        put('line', ring(inset(wound(glow), -0.012), wound(glow), 0.036), top)
        put('greyPanel', framed(glow, [], 0.024, 0.004), top)
        # Fine cel-colour lip where the diffuser meets the housing.
        put('frameLight', ring(inset(wound(glow), 0.003), inset(wound(glow), 0.011), 0.025), top)
        put('lamp', framed(inset(wound(glow), 0.012), [], 0.031, 0.005, 0.024), top)
        for end in (a, b):
            for y in (SLOPE_LAMP[0] + 0.040, SLOPE_LAMP[1] - 0.040):
                put('greyPanel', framed(rect(end - 0.021, y - 0.016, end + 0.021, y + 0.016, 0.006),
                                        [], 0.037, 0.003, 0.023), top)
        for x in (a - 0.025, b + 0.025):
            for y in (SLOPE_LAMP[0] + 0.04, SLOPE_LAMP[1] - 0.04):
                put('line', poly(disc(x, y, 0.011, 24), 0.0365), top)
                put('frameLight', screw_face(x, y + 0.002, 0.006, 0.038), top)
        a, b = across(inner + (0.180 if far else 0.14), W - (0.283 if far else 0.15))
        span = (0.096, length - 0.144) if far else GRILLE
        hole = rect(a, span[0], b, span[1])
        put('frame', framed(rect(x0, 0, x1, length), [eased(hole, 0.07)]), foot)
        put('grille', sheet(hole, 0.008, 0.10), foot)
        put('line', ring(inset(eased(hole, 0.07), -0.002), inset(eased(hole, 0.07), 0.009), 0.012), foot)
        border = eased(rect(a + 0.09, span[0] + 0.160, b - 0.09, span[1] - 0.160), 0.05)
        put('grilleLine', ring(border, inset(border, 0.009), 0.012), foot)
        put('grilleLight', ring(inset(border, 0.009), inset(border, 0.016), 0.012), foot)
        rise = span[1] - span[0] - 0.32
        for k in (1, 2):                                    # the lapped planks' two lines
            y = span[0] + 0.160 + rise * k / 3 - (0.062 if far else 0.0)
            put('grilleLine', poly(rect(a + 0.10, y, b - 0.10, y + 0.016), 0.019), foot)
            put('grilleLight', poly(rect(a + 0.10, y - 0.019, b - 0.10, y), 0.019), foot)
        # Double return on the top and outside of the recessed grille.
        for strip in bands(inset(wound(hole), 0.012), (0, 1), 0.010) + bands(inset(wound(hole), 0.012), (s, 0), 0.010):
            put('grilleLine', poly(strip, 0.014), foot)
        for at, y in ((upright, 0.0), (upright, HS - HK)):  # the ink on the two folds
            put('line', poly(rect(x0, y - 0.005, x1, y + 0.005), DEEP + 0.003), at)
        put('line', poly(rect(x0, 0.0, x1, 0.010), DEEP + 0.002), foot)
    hole = rect(-inner + 0.10, ROOF + 0.13, inner - 0.10, UP - 0.12)  # 54: over the alcove a grey panel with a lamp in it
    put('frame', framed(rect(-inner, ROOF, inner, UP), [eased(hole, 0.10)]), top)
    put('greyPanel', sheet(hole, 0.008), top)
    put('line', ring(inset(eased(hole, 0.10), -0.002), inset(eased(hole, 0.10), 0.009), 0.012), top)
    light = rect(0.24 - inner, 1.53, inner - 0.24, 1.88)
    put('line', ring(inset(wound(light), -0.012), light, 0.024), top)
    put('lamp', framed(light, [], 0.030, 0.006), top)

###############
# The two end walls: flat, brighter, three bays of three tiers, a seam down the middle of each
###############

RIDGE = LEAN * (HC - HS)
for k in (-1, 1):
    at = ((k * W, 0, 0), (0, 0, k), (0, 1, 0))
    turned = lambda loop: wound([(k * z, y) for z, y in loop])
    outline = [(DN + KP, 0), (ZM - REAR_RUN, 0), (ZM, HK), (ZM, HS), (ZM - RIDGE, HC), (DN + RIDGE, HC), (DN, HS), (DN, HK)]
    holes, seams = [], []
    for i in range(3):
        z0 = DN + EDGE + i * (BAY + MULLION)
        z1, mid = z0 + BAY, z0 + BAY / 2
        if i == 0:
            z0 -= 0.073
            z1 -= 0.381
            mid += 0.109 if k < 0 else 0.0
        if i == 1:
            z0 -= 0.381
        if i == 2:
            mid += 0.322
        for tier, (y0, y1) in enumerate(TIERS):
            loop = [(z0, y0), (z1, y0), (z1, y1), (z0, y1)]
            gap = 0.15                                      # the frame's width along the long walls' slopes
            if tier == 0 and i != 1:
                line = lambda y: (KP if i == 0 else REAR_RUN) * (1 - y / HK) + gap
                loop = [(DN + line(y0), y0), (z1, y0), (z1, y1), (DN + line(y1), y1)] if i == 0 else [(z0, y0), (ZM - line(y0), y0), (ZM - line(y1), y1), (z0, y1)]
            if tier == 2 and i != 1:
                line = lambda y: LEAN * (y - HS) + gap
                loop = [(DN + line(y0), y0), (z1, y0), (z1, y1), (DN + line(y1), y1)] if i == 0 else [(z0, y0), (ZM - line(y0), y0), (ZM - line(y1), y1), (z0, y1)]
            holes.append(turned(loop))
            if min(p[0] for p in loop if p[1] == y1) < mid < max(p[0] for p in loop if p[1] == y1):
                seams.append((k * mid, y0, y1))
    put('sideFrame', framed(turned(outline), [eased(h, 0.05) for h in holes]), at)
    for h in holes:
        pane(at, h, 0.05, 1, SIDE)
    for x, y0, y1 in seams:
        put('line', poly(rect(x - 0.006, y0, x + 0.006, y1), 0.011), at)
        put('sideDark', poly(rect(x + 0.006, y0, x + 0.03, y1), 0.010), at)

###############
# The ceiling: grey panels in the walls' frame
###############

z0, z1 = DN + RIDGE, ZM - RIDGE
SKY = ((0, HC, 0), (0, 0, 1), (-1, 0, 0))
tiles = [rect(a, b, a + (z1 - z0) / 2 - 0.15, b + 1.90) for a in (z0 + 0.10, (z0 + z1) / 2 + 0.05) for b in (-3.0, -0.95, 1.10)]
put('frame', framed(rect(z0, -W, z1, W), [eased(t, 0.08) for t in tiles]), SKY)
for t in tiles:
    put('greyPanel', sheet(t, 0.008), SKY)

###############
# The doorway: folded cheeks with three red lamps and a teal strip each side, a slot for the leaves
###############

for x in (-N, N):
    k = 1 if x > 0 else -1
    for a, b, off, name in ((DN, 0.06, 0, 'reveal'), (0.06, -0.06, 0.05, 'slot'), (-0.06, -0.22, 0, 'reveal')):
        loop, at = cheek(x + k * off, a, b, 1)
        put(name, poly(loop), at)
    at = ((x, 0, 0), (0, 0, k), (0, 1, 0))
    for z in (0.069, 0.994):
        put('line', poly(rect(k * z - 0.004, HK, k * z + 0.004, HS), 0.002), at)
        put('frameLight', poly(rect(k * z + 0.004, HK, k * z + 0.009, HS), 0.003), at)
    # The two shallow jamb stamps share a pair of end screws.
    for y in (1.16, 1.97):
        slot = rect(k * 0.575 - 0.363, y - 0.022, k * 0.575 + 0.363, y + 0.022, 0.014)
        put('slot', framed(slot, [], 0.004, 0.002), at)
        put('frameLight', poly(rect(k * 0.575 - 0.319, y - 0.014, k * 0.575 + 0.319, y - 0.009), 0.005), at)
        for dx in (-0.34, 0.34):
            put('line', poly(disc(k * 0.575 + dx, y, 0.010, 24), 0.005), at)
    # A narrow metal seat and paired screws hold each lens proud of the return.
    for y in RED_Y:
        put('slot', ring(disc(k * 0.575, y, 0.105, 28, 1.04),
                         disc(k * 0.575, y, 0.094, 28, 1.04), 0.004), at)
        for dz in (-0.132, 0.132):
            put('line', poly(disc(k * (0.575 + dz), y, 0.010, 24), 0.003), at)
            put('frameLight', screw_face(k * (0.575 + dz), y + 0.002, 0.005, 0.004), at)
        # The red lenses have rounded, projecting edges on the flat jamb.
        put('line', framed(disc(k * 0.575, y, RED_R + 0.009, 36, 1.04), [], 0.005, 0.002), at)
        lamp = bmesh.new()
        outside = []
        for radius, depth in ((RED_R, 0.005), (0.087, 0.011), (0.079, 0.017),
                              (0.067, 0.026), (0.045, 0.040), (0.025, 0.044)):
            inside = [lamp.verts.new((*p, depth + 0.008)) for p in disc(k * 0.575, y, radius, 24, 1.04)]
            if outside:
                bridge(lamp, outside, inside)
            outside = inside
        centre = lamp.verts.new((k * 0.575, y, 0.054))
        for i, v in enumerate(outside):
            lamp.faces.new((outside[i - 1], v, centre))
        lamp.normal_update()
        put('lampRed', lamp, at)
        # Rolled metal lip on the rounded red insert.
        put('line', ring(disc(k * 0.575, y, 0.101, 24, 1.04),
                         disc(k * 0.575, y, 0.088, 24, 1.04), 0.013), at)
    run = lambda y, z: (k * (z + LEAN * (y - HS)), y)
    put('line', framed([run(2.788, 0.401), run(2.788, 0.579), run(3.082, 0.579), run(3.082, 0.401)], [], 0.006, 0.002), at)
    put('lampTeal', framed([run(2.806, 0.42), run(2.806, 0.56), run(3.07, 0.56), run(3.07, 0.42)], [], 0.010, 0.003, 0.004), at)
    for y in (HK, HS):
        put('line', poly([(k * -0.22, y - 0.004), (k * DN, y - 0.004), (k * DN, y + 0.004), (k * -0.22, y + 0.004)], 0.002), at)
    put('line', poly([(k * (z + d), y) for z, y, d in [(*p, -0.006) for p in section(DN, 1)] + [(*p, 0.004) for p in reversed(section(DN, 1))]], 0.003), at)
peak = LEAN * (TOP - HS)
put('leafTop', poly(rect(peak - 0.22, -N, peak + DN, N)), ((0, TOP, 0), (0, 0, 1), (-1, 0, 0)))

for node, s in (('door_left', -1), ('door_right', 1)):      # 38: each leaf folds as the wall does, one glazed panel in its upright
    a, b = sorted((0.0, s * N))
    foot, upright, top = (fold(False, part, DN) for part in ('foot', 'upright', 'top'))
    lo, hi = sorted((s * N * 0.091, s * N * 0.963))
    hole = rect(lo, 0.805 - HK, hi, 2.465 - HK)
    put('leaf', framed(rect(a, 0, b, HS - HK), [eased(hole, 0.04)], 0.05), upright, node)
    put('leafPane', sheet(hole, 0.030), upright, node)
    put('line', ring(inset(eased(hole, 0.04), -0.002), inset(eased(hole, 0.04), 0.008), 0.034), upright, node)
    for strip in bands(inset(wound(hole), -0.010), (0, -1), 0.010) + bands(inset(wound(hole), -0.010), (-1, 0), 0.010):
        put('leafLight', poly(strip, 0.0515), upright, node)
    put('leafTop', framed(rect(a, 0, b, ROOF - 0.01), [], 0.05), top, node)
    put('leafFoot', framed(rect(a, 0.01, b, LOW), [], 0.05), foot, node)
    for at, high in ((foot, LOW), (upright, HS - HK), (top, ROOF - 0.01)):  # their backs, for whoever comes from the hall
        o, u, v = at
        put('leaf', poly(rect(-b, 0, -a, high)), (o, tuple(-c for c in u), v), node)
    put('line', poly([(0, 0), (s * 0.006, 0), (s * 0.006, HS - HK), (0, HS - HK)], 0.0515), upright, node)
    for y in (0.0, HS - HK):
        put('line', poly(rect(a, y - 0.005, b, y + 0.005), 0.053), upright, node)

# The narrow return down the centre of the shut doors.
for node, sign in (('door_left', -1), ('door_right', 1)):
    a, b = sorted((sign * 0.006, sign * 0.012))
    put('leafLight', poly(rect(a, 0.014, b, HS - HK - 0.014), 0.051), upright, node)

x0, x1, y0, y1 = 0.816, 0.986, 1.595, 2.124                 # 38 40: the grey indicator plate on the first bay to the right
at = ((0, 0, DN), (1, 0, 0), (0, 1, 0))
put('indicator', framed(rect(x0, y0, x1, y1), [], 0.045, 0.006), at)
put('line', ring(rect(x0 - 0.007, y0 - 0.007, x1 + 0.007, y1 + 0.007), rect(x0, y0, x1, y1), 0.040), at)
put('line', poly(rect(x0 + 0.008, y0 + 0.007, x1 - 0.008, y0 + 0.013), 0.046), at)
put('frameLight', poly(rect(x0 + 0.009, y1 - 0.014, x1 - 0.009, y1 - 0.008), 0.046), at)
for x in (x0 + 0.013, x1 - 0.013):
    for y in (y0 + 0.014, y1 - 0.014):
        put('line', poly(disc(x, y, 0.010, 24), 0.046), at)
        put('frameLight', screw_face(x, y + 0.001, 0.006, 0.047), at)
w, h = x1 - x0, y1 - y0
for loop in (disc(0.896, 2.015, 0.059), rect(x0 + 0.63 * w, y1 - 0.51 * h, x0 + 0.80 * w, y1 - 0.43 * h), rect(x0 + 0.17 * w, y1 - 0.91 * h, x0 + 0.36 * w, y1 - 0.468 * h), rect(x0 + 0.62 * w, y1 - 0.936 * h, x0 + 0.80 * w, y1 - 0.61 * h)):
    put('line', poly(inset(wound(loop), -0.006), 0.0465), at)
    put('lampGreen', framed(loop, [], 0.052, 0.002, 0.045), at)

###############
# What stands open beyond the leaves in 40: the hall's hull, a rib across it, its floor. The game may drop this node.
###############

BEYOND = -1.40
seen = lambda px, py: (0.013 + (px - 814.0) / 201.5, 1.237 - (py - 406.0) / 201.5)  # 40's pixels on that plane
at = ((0, 0, BEYOND), (1, 0, 0), (0, 1, 0))
put('hullPlate', poly([(-1.6, 0), (1.6, 0), (1.6, 3.6), (-1.6, 3.6)]), at, 'passage_view')
RIB_L = [(685, 0), (720, 99), (731, 173), (741, 300), (745, 420), (743, 505)]
RIB_R = [(930, 0), (901, 99), (886, 173), (871, 300), (866, 420), (867, 505)]
for edge, d in ((RIB_L, -14), (RIB_R, 14)):
    put('hullDark', poly([seen(*p) for p in edge[1:]] + [seen(x + d, y) for x, y in reversed(edge[1:])], 0.006), at, 'passage_view')
for a, b, e in ((560, 720, 685), (1060, 901, 930)):         # the brown ceiling beam's ends and the green lamps on it
    put('hullBeam', poly([(seen(a, -30)[0], 3.6058), seen(a, 93), seen(b, 93), seen(e, -30)], 0.010), at, 'passage_view')
put('hullRib', poly([seen(*p) for p in RIB_L[1:]] + [seen(*p) for p in reversed(RIB_R[1:])], 0.03), at, 'passage_view')
put('hullRibTop', poly([seen(720, 99), seen(901, 99), seen(935, -30), seen(676, -30)], 0.03), at, 'passage_view')
put('hullRibLine', poly([seen(720, 97), seen(901, 97), seen(901, 101), seen(720, 101)], 0.034), at, 'passage_view')
put('hullRibLine', poly([seen(*p) for p in RIB_R[1:]] + [seen(x - 3, y) for x, y in reversed(RIB_R[1:])], 0.034), at, 'passage_view')
for quad in ([(683, 50), (690, 50), (700, 76), (683, 76)], [(919, 80), (936, 80), (936, 49), (930, 49)]):
    loop = wound([seen(*p) for p in quad])
    put('line', ring(inset(loop, -0.012), loop, 0.035), at, 'passage_view')
    put('lampHall', framed(loop, [], 0.046, 0.004, 0.034), at, 'passage_view')
for x, y in ((736, 131), (881, 134), (749, 276), (870, 273), (753, 420), (865, 424)):
    put('hullRibTop', poly(disc(*seen(x, y), 0.017, 24), 0.035), at, 'passage_view')
    put('hullRibLine', poly(disc(*seen(x, y + 1), 0.009, 24), 0.036), at, 'passage_view')
    put('line', ring(disc(*seen(x, y), 0.026, 24), disc(*seen(x, y), 0.017, 24), 0.034), at, 'passage_view')
for x, y in ((718, 188), (898, 191), (704, 394), (912, 399), (727, 422), (886, 425)):
    put('line', ring(disc(*seen(x, y), 0.018, 24), disc(*seen(x, y), 0.010, 24), 0.010), at, 'passage_view')
for y in (180, 412):
    for a, b in ((560, 731), (890, 1060)):
        put('line', poly([seen(a, y), seen(b, y), seen(b, y + 2), seen(a, y + 2)], 0.008), at, 'passage_view')
        put('hullRibLine', poly([seen(a, y - 1), seen(b, y - 1), seen(b, y), seen(a, y)], 0.009), at, 'passage_view')
for i in range(5):                                          # the pipe low on the hull, in lengths
    add('hullDark', kit.box(0.63, 0.13, 0.12, at=(-1.30 + 0.65 * i, 0.688, BEYOND + 0.08), bevel=0.02), node='passage_view')
for i in range(4):
    x = -0.975 + 0.65 * i
    add('hullDark', kit.cylinder(0.091, 0.054, at=(x, 0.688, BEYOND + 0.100), axis='x', segments=24, bevel=0.004), node='passage_view')
put('hallFloor', poly([(-1.6, 1.4), (1.6, 1.4), (1.6, -1.40), (-1.6, -1.40)], -0.002), FLOOR, 'passage_view')
put('hallShade', poly([(-N, -0.52), (N, -0.52), (N, -KP), (-N, -KP)], -0.001), FLOOR, 'passage_view')
put('hallFloor', poly(rect(-N, -1.63, N, -KP), 0.002), FLOOR, 'passage_view')
put('floorLine', poly(rect(-N, -1.648, N, -1.63), 0.0025), FLOOR, 'passage_view')

###############
# The floor: grey plates, a dark and a pale line at each seam, the shadows and stains 40 and 38 draw
###############

xs, zs = [-W - 0.02, *SEAM_X, W + 0.02], [KP, *SEAM_Z, ZM + QD - KP + 0.3]
put('floorLine', poly(rect(xs[0], -zs[-1], xs[-1], -zs[0]), -0.010), FLOOR)
for xa, xb in zip(xs, xs[1:]):
    for za, zb in zip(zs, zs[1:]):
        tile = rect(xa + 0.003, -zb + 0.003, xb - 0.003, -za - 0.003)
        put('floor', framed(tile, [], 0.0, 0.003, -0.010), FLOOR)
        put('floorLight', poly(rect(xa + 0.012, -za - 0.022, xb - 0.012, -za - 0.010), 0.0015), FLOOR)
        put('floorLight', poly(rect(xa + 0.010, -zb + 0.012, xa + 0.020, -za - 0.012), 0.0015), FLOOR)
za, zb = BENCH_Z
for loop in ([(-1.253, 5.912), (-0.746, 5.915), (-0.655, za), (-1.13, za)], [(0.827, zb - 0.47), (1.373, zb - 0.47), (1.27, za), (0.80, za)],
             [(-0.670, TABLE[3] + 0.066), (0.763, TABLE[3] + 0.066), (0.745, TABLE[2]), (-0.585, TABLE[2])]):
    put('floorShade', poly([(x, -z) for x, z in loop], 0.003), FLOOR)
BLOT = [(-1, 0.1), (-0.55, 0.75), (0.1, 1), (0.8, 0.7), (1, 0.05), (0.55, -0.8), (-0.35, -0.9)]
for x, z, a, b in ((0.461, 6.140, 0.078, 0.119), (0.395, 6.487, 0.048, 0.046), (0.505, 6.443, 0.035, 0.05), (2.082, 4.29, 0.081, 0.14), (2.145, 4.53, 0.045, 0.045), (2.170, 4.585, 0.05, 0.055)):
    put('stain', poly([(x + a * p, -z + b * q) for p, q in BLOT], 0.005), FLOOR)

###############
# The game table, its board and pieces
###############

first_table_piece = len(model.nodes["blueroom"]["pieces"])
x0, x1, z0, z1 = TABLE
cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
add('tableEdge', kit.box(x1 - x0, 0.116, z1 - z0, at=(cx, 0.688, cz), bevel=0.012, segments=3))
add('tableApron', kit.box(0.810, 0.082, z1 - z0 - 0.102, at=(cx, 0.594, cz), bevel=0.010, segments=3))
# Keep the end trim full width and recess the apron along the knee wells.
for z in (z0 + 0.039, z1 - 0.039):
    add('tableApron', kit.box(x1 - x0 - 0.04, 0.082, 0.039, at=(cx, 0.594, z), bevel=0.009, segments=2))
put('table', sheet(rect(x0 + 0.012, -z1 + 0.012, x1 - 0.012, -z0 - 0.012), 0.7470), FLOOR)
add('tableEdge', kit.box(0.11, 0.566, 0.44, at=(cx + 0.006, 0.283, TABLE_START + 1.741), bevel=0.02))  # 40: the pedestal, a round-fronted post between two flat ones
add('tableApron', kit.box(0.200, 0.566, 0.36, at=(cx + 0.006, 0.283, TABLE_START + 1.741), bevel=0.008))
add('tableApron', kit.box(0.207, 0.08, 0.375, at=(cx + 0.006, 0.04, TABLE_START + 1.741), bevel=0.006))
x0, x1, z0, z1 = BOARD
spot = lambda u, v: (x0 + u * (x1 - x0), z0 + v * (z1 - z0))
put('line', poly(rect(x0 - 0.006, -z1 - 0.006, x1 + 0.006, -z0 + 0.006), 0.7490), FLOOR)
put('tableEdge', ring(rect(x0 - 0.010, -z1 - 0.010, x1 + 0.010, -z0 + 0.010),
                       rect(x0, -z1, x1, -z0), 0.7480), FLOOR)
put('board', framed(rect(x0, -z1, x1, -z0), [], 0.7550, 0.002, 0.7460), FLOOR)
colours = ('trackGreen', 'pieceBlue', 'trackYellow', 'pieceRed', 'trackPurple', 'trackPink')
line = [Vector(spot(*p)) for p in TRACK]
turns = [line[0], *line, line[-1]]
line = [q for a, b, c, d in zip(turns, turns[1:], turns[2:], turns[3:]) for q in (b, (9 * (b + c) - a - d) / 16)] + [line[-1]]
sides = []
for i, p in enumerate(line):
    e = (line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized()
    n = Vector((e.y, -e.x)) * 0.055
    sides.append((p - n, p + n))
# The rail outline runs continuously across the colour changes. The pale
# divisions stop at the inside of the two dark lines.
for i, ((a, b), (c, d)) in enumerate(zip(sides, sides[1:])):
    strip = lambda points: [(p.x, -p.y) for p in points]
    put(colours[i // 2 % 6], poly(strip((a, b, d, c)), 0.7635), FLOOR)
    for left, right in ((a, c), (b, d)):
        put('line', poly(strip((left, right, right.lerp((c + d) / 2, 0.13),
                                left.lerp((a + b) / 2, 0.13))), 0.7660), FLOOR)
    if i % 2 == 0:
        put('line', poly(strip((a, b, b.lerp(d, 0.05), a.lerp(c, 0.05))), 0.7670), FLOOR)

MAN = [(-0.048, 0), (0.048, 0), (0.040, 0.026), (0.026, 0.046), (0.028, 0.064), (0.058, 0.070), (0.064, 0.088), (0.052, 0.102), (0.022, 0.100), (0.031, 0.118), (0.024, 0.140), (0, 0.150),
       (-0.024, 0.140), (-0.031, 0.118), (-0.022, 0.100), (-0.052, 0.102), (-0.064, 0.088), (-0.058, 0.070), (-0.028, 0.064), (-0.026, 0.046), (-0.040, 0.026)]
for name, u, v in (('pieceRed', 0.591, 0.174), ('pieceBlue', 0.325, 0.830)):
    x, z = spot(u, v)
    add(name, kit.extrude(eased([(a * 0.920, b * (0.750 if name == 'pieceBlue' else 0.680)) for a, b in MAN], 0.006), 0.026, 0, 'xy', at=(x, 0.768, z)))
    add(name, kit.cylinder(0.048, 0.012, at=(x, 0.7620, z), segments=32, bevel=0.003))
# The squat orange counter has a domed centre and five flat tips.
x, z = spot(0.104, 0.881)
petals = []
for i in range(10):
    t = math.tau * i / 10
    r = 0.077 if i % 2 == 0 else 0.029
    petals.append((x + r * math.sin(t), -z + r * math.cos(t)))
put('line', poly(inset(wound(petals), -0.007), 0.764), FLOOR)
put('pieceOrange', framed(eased(petals, 0.012), [], 0.776, 0.003, 0.755), FLOOR)
add('pieceOrange', kit.cylinder(0.019, 0.014, at=(x, 0.780, z), segments=24, bevel=0.004))

# The little orange pawn sits on the star-shaped foot.
crest = [(a * 0.86, b * 0.461) for a, b in MAN]
add('pieceOrange', kit.extrude(eased(crest, 0.006), 0.018, 0, 'xy', at=(x, 0.773, z + 0.014)))

for name, u, v, a, b in (('pieceLilac', 0.102, 0.357, 0.05, 0.06), ('pieceLilac', 0.338, 0.925, 0.060, 0.035), ('pieceLilac', 0.571, 0.10, 0.04, 0.025), ('pieceRed', 0.24, 0.86, 0.035, 0.025), ('trackPurple', 0.93, 0.698, 0.055, 0.040), ('trackPink', 0.837, 0.169, 0.05, 0.03)):
    x, z = spot(u, v)
    put(name, framed([(x + a * p, -z + b * q) for p, q in BLOT], [], 0.7690, 0.002, 0.7550), FLOOR)
x, z = spot(0.908, 0.742)                                   # the candy cane: a hooked bar, red and white by turns
for i in range(6):
    t = math.pi * i / 5
    segment = kit.box(0.025, 0.014, 0.023, bevel=0.003)
    add(('pieceRed', 'white')[i % 2], kit.move(kit.turn(segment, 'y', math.degrees(t)), x + 0.042 * math.cos(t), 0.762, z - 0.034 * math.sin(t)))
for i in range(3):
    add(('pieceRed', 'white')[i % 2], kit.box(0.021, 0.014, 0.028, at=(x + 0.042, 0.762, z + 0.026 * (i + 1)), bevel=0.003))
for i in range(4):                                          # the stack of pink cards
    add('cards' if i % 2 == 0 else 'cardsLine', kit.box(0.218 - 0.006 * (i % 2), 0.014 if i % 2 == 0 else 0.004, 0.13 - 0.006 * (i % 2), at=(0.373, (0.7620, 0.7710, 0.7800, 0.7900)[i], TABLE_START + 0.106), bevel=0.001))

# The top card has a smaller panel and two fine ruled marks.
x, z = 0.373, TABLE_START + 0.106
put('cardsLine', ring(rect(x - 0.099, -z - 0.052, x + 0.099, -z + 0.052),
                      rect(x - 0.094, -z - 0.047, x + 0.094, -z + 0.047), 0.7928), FLOOR)
for offset in (-0.019, 0.017):
    put('cardsLine', poly(rect(x - 0.055, -z + offset, x + 0.055, -z + offset + 0.005), 0.7932), FLOOR)


# Carry the narrow ink and light around the hand-rest, including its ends.
trim = rect(TABLE[0] + 0.018, -TABLE[3] + 0.018, TABLE[1] - 0.018, -TABLE[2] - 0.018, 0.033)
put('line', ring(trim, inset(trim, 0.005), 0.748), FLOOR)
put('benchLight', ring(inset(trim, 0.005), inset(trim, 0.008), 0.748), FLOOR)
# The painted game deck climbs gently toward the card end. The apron
# follows the top, tapering in plan. Anchor the leg to its underside.
for ob in model.nodes['blueroom']['pieces'][first_table_piece:]:
    for vertex in ob.data.vertices:
        x, y, z = vertex.co
        depth = (TABLE[3] - z) / (TABLE[3] - TABLE[2])
        if y > 0.54 and (abs(x - cx) > 0.16 or y > 0.6):
            vertex.co.y += 0.012 * depth
            vertex.co.x -= depth * (0.214 * (x - cx) + 0.069)

###############
# The two benches (the dark couch): a slab bent into back and seat, on two square posts
###############

za, zb = BENCH_Z
for (x, k), node in zip(BENCHES, ('bench_left', 'bench_right')):
    if k < 0:
        za, zb = 3.225, BENCH_Z[1]
    else:
        zb = 5.864
    p = lambda d, y: (x + k * d, y)
    outline = [p(0.0, 0.815), p(0.018, 0.839), p(0.047, 0.839), p(0.065, 0.818), p(0.096, 0.385), p(0.125, 0.362), p(0.494, 0.362), p(0.500, 0.34), p(0.492, 0.268), p(0.06, 0.262), p(0.022, 0.29)]
    # Cap the concave seat section before applying the rake. Keeping every
    # sample here preserves the inside elbow and the upholstered corners.
    shell = bmesh.new()
    curve = eased(outline, 0.017)
    lower, upper = (flat(shell, [curve], z)[0] for z in (za, zb))
    bridge(shell, lower, upper)
    bmesh.ops.recalc_face_normals(shell, faces=list(shell.faces))
    bmesh.ops.triangulate(shell, faces=[f for f in shell.faces if len(f.verts) > 4])
    add('benchEdge', shell, node=node)
    # The fine piping follows the rounded corners through the seat elbow.
    for z, face in ((za, -1), (zb, 1)):
        end = ((0, 0, z), (face, 0, 0), (0, 1, 0))
        # Drop tangent samples closer than one packed height step.
        path = [(face * px, py) for index, (px, py) in enumerate(curve) if index % 6 in (0, 2, 5)]
        put('line', ring(wound(path), inset(wound(path), 0.003), 0.001), end, node)
        put('benchLight', ring(inset(wound(path), 0.004), inset(wound(path), 0.007), 0.0015), end, node)
    lean, up = Vector((k * 0.031, -0.431, 0)), Vector((0, 0, 1))
    out = Vector((-k * 0.022, 0.522, 0))
    for o, v, side, wide in ((Vector((*p(0.065, 0.816), 0)), lean, k, 0.431), (Vector((*p(0.021, 0.292), 0)), out, -k, 0.520)):  # the back's two faces
        u = Vector((0, 0, -1 if v.cross(up).x * side > 0 else 1))
        u = u if u.cross(v).x * side > 0 else -u
        lo, hi = sorted((u.z * (za + 0.02), u.z * (zb - 0.02)))
        put('bench', framed(eased(rect(lo, 0.0, hi, wide), 0.04), [], 0.005, 0.003), (tuple(o), tuple(u), tuple(v)), node)
        for strip in bands(rect(lo + 0.03, 0.02, hi - 0.03, wide - 0.012), (0, 1 if v.y > 0 else -1), 0.008):
            put('benchLight', poly(strip, 0.0065), (tuple(o), tuple(u), tuple(v)), node)
    a, b = sorted((x + k * 0.115, x + k * 0.488))
    put('bench', framed(rect(a, -zb + 0.02, b, -za - 0.02), [], 0.367, 0.003, 0.359), FLOOR, node)
    # Thin paired seam on the front of the rolled seat, between the end caps.
    edge = ((x + k * 0.501, 0, 0), (0, 0, -k), (0, 1, 0))
    l, r = sorted((-k * (za + 0.025), -k * (zb - 0.025)))
    put('line', poly(rect(l, 0.326, r, 0.332), 0.001), edge, node)
    put('benchLight', poly(rect(l, 0.332, r, 0.337), 0.001), edge, node)
    # Ink where the upholstered seat meets the back.
    joint = x + k * 0.118
    put('line', poly(rect(joint - 0.005, -zb + 0.022, joint + 0.005, -za - 0.022), 0.368), FLOOR, node)
    e = x + k * 0.480
    put('benchLight', poly(rect(e, -zb + 0.03, e + 0.008, -za - 0.03), 0.3685), FLOOR, node)
    # The long right-hand cushion overhangs its nearer post.
    setback = 1.015 if k < 0 else 0.265
    for z in (zb - setback, za + 0.225):
        add('tableEdge', kit.box(0.119, 0.257, 0.346, at=(x + k * 0.218, 0.1285, z), bevel=0.008), node=node)
        # Recessed heel and a saddle between each post and the pad.
        for height, length, width in ((0.015, 0.342, 0.131), (0.253, 0.365, 0.181)):
            add('benchEdge', kit.box(width, 0.030, length, at=(x + k * 0.218, height, z),
                                     bevel=0.006, segments=1), node=node)
        for s in (-1, 1):
            o = (x + k * 0.218 + s * 0.059, 0, 0)
            put('bench', poly(rect(-s * z - 0.162, 0.032, -s * z + 0.162, 0.237), 0.0015), (o, (0, 0, -s), (0, 1, 0)), node)

###############
# The console's alcove: the same folded section set back, dark panels on it, a lit box in its foot
###############

foot, upright, top = (fold(True, part, QD) for part in ('foot', 'upright', 'top'))
put('alcove', sheet(rect(-Q, 0, Q, HS - HK), 0.0, 0.2), upright)
arch = [(0.948, 1.316), (0.177, 1.316), (0.177, 1.93), (0.30, 2.17), (0.469, 2.367), (0.60, 2.45), (0.728, 2.50), (0.948, 2.53)]
for loop in ([(-x, y - HK) for x, y in arch], [(-x, y - HK) for x, y in ((-0.79, 1.315), (-0.249, 1.315), (-0.249, 1.93), (-0.36, 2.17), (-0.53, 2.367), (-0.79, 2.48))]):
    put('line', poly(inset(wound(loop), -0.007), 0.002), upright)
    put('alcoveDark', poly(loop, 0.004), upright)
# Monitor and deck cast broad, flat blue shapes onto the alcove in 54.
put('alcoveTop', poly(rect(-Q, 0, Q, ROOF)), top)
put('alcoveDark', poly(rect(-0.77, 1.695 - HK, 0.69, HS - HK), 0.009), upright)
put('alcoveDark', poly([(0.15, 0.63), (0.24, 0.66), (0.30, 0.84), (0.345, 1.04),
                       (0.360, 1.4), (0.14, 1.4)], 0.009), upright)
# Rounded return to the shadow below the monitor frame.
put('alcoveDark', poly([(-0.77, 1.70 - HK), (-0.77, 1.642 - HK), (0.19, 1.642 - HK),
                        (0.22, 1.635 - HK), (0.25, 1.58 - HK), (0.29, 1.49 - HK),
                        (0.315, 1.316 - HK), (0.365, 1.316 - HK), (0.365, 1.70 - HK)], 0.013), upright)
for x in (-0.33, 0.34):
    put('line', poly(rect(x, 1.69 - HK, x + 0.006, HS - HK), 0.011), upright)
    put('frameLight', poly(rect(x + 0.006, 1.69 - HK, x + 0.011, HS - HK), 0.011), upright)
put('line', poly(rect(-Q, 0.518, Q, 0.528), 0.002), top)
put('line', poly(rect(-Q, HS - HK - 0.006, Q, HS - HK), 0.003), upright)
put('alcoveDark', poly([(-0.56, 0), (-0.38, 0.74), (0.698, 0.74), (0.735, 0.729), (0.761, 0.705), (0.770, 0.660), (0.585, 0)], 0.007), upright)
put('alcoveFoot', poly(rect(-Q, 0, Q, math.hypot(HK, REAR_RUN))), foot)
put('line', poly(rect(-Q, -0.004, Q, 0.006), 0.003), upright)
# The trim and safety glass sit together towards the top of the ramp.
lens_at = (tuple(Vector(foot[0]) + Vector(foot[2]).normalized() * 0.232), *foot[1:])
hole = rect(-0.868, 0.672, 0.868, 1.143)
put('grille', framed(eased(rect(-0.910, 0.575, 0.910, 1.238), 0.05), [hole], 0.05, 0.008), lens_at)
put('grille', poly(rect(-0.868, 0.994, 0.868, 1.143), 0.012), lens_at)

put('lampStrip', poly(rect(-0.868, 0.674, 0.868, 0.992), 0.012), lens_at)
for x in (-0.887, 0.887):
    for y in (0.603, 1.188):
        put('line', poly(disc(x, y, 0.011, 24), 0.051), lens_at)
        put('grilleLight', screw_face(x, y + 0.002, 0.006, 0.052), lens_at)
# Recessed upper slats and the shadow below the lamp lens.
for y in (1.055, 1.105):
    put('grilleLine', poly(rect(-0.857, y, 0.857, y + 0.009), 0.018), lens_at)
    put('grilleLight', poly(rect(-0.857, y - 0.007, 0.857, y), 0.018), lens_at)
# The illuminated slats have an inked top and a bright return under the lens.
put('line', poly(rect(-0.868, 0.987, 0.868, 0.997), 0.019), lens_at)
put('grilleLight', poly(rect(-0.868, 0.664, 0.868, 0.672), 0.019), lens_at)
for i in range(1, 18):
    put('stripLine', poly(rect(-0.868 + 0.0964 * i, 0.674, -0.863 + 0.0964 * i, 0.988), 0.015), lens_at)
for x in (-Q, Q):
    loop, at = cheek(x, ZM, ZM + QD, -1)
    put('alcoveSide', poly(loop), at)
    k = 1 if x > 0 else -1
    put('alcoveTop', poly([(k * z, y) for z, y in (section(ZM, -1)[2:] + list(reversed(section(ZM + QD, -1)[2:])))], 0.003), at)
    put('line', poly([(k * (z + d), y) for z, y, d in [(*p, 0.006) for p in section(ZM, -1)] + [(*p, -0.004) for p in reversed(section(ZM, -1))]], 0.005), at)
put('alcoveTop', poly(rect(ZM - peak, -Q, ZM + QD - peak, Q)), ((0, TOP, 0), (0, 0, 1), (-1, 0, 0)))

###############
# The monitor console: a flared half-round pedestal, the tilted deck with its gauges, the stalk and the screen
###############

half = lambda t: (math.cos(t), math.sin(t))
SHAPE = [(0.0, 0.46, 0.36), (0.15, 0.46, 0.365), (0.35, 0.477, 0.38), (0.55, 0.51, 0.425), (0.75, 0.56, 0.46), (0.9, 0.60, 0.493), (1.0, 0.605, 0.506)]  # height share, half width, depth
def skin(t: float, h: float, off: float = 0.0) -> Vector:
    """The pedestal's surface at an angle round its front and a share of its height."""
    i = max(0, min(len(SHAPE) - 2, sum(1 for s in SHAPE[1:-1] if s[0] <= h)))
    (a, wa, da), (b, wb, db) = SHAPE[i], SHAPE[i + 1]
    f = (h - a) / (b - a)
    c, s = half(t)
    deep = (da + (db - da) * f + off) * s
    return Vector((CX + (wa + (wb - wa) * f + off) * c, h * (DECK_Y - 0.110 - FALL * deep), DECK_Z - 0.01 - deep))


rounds = [math.pi * i / 48 for i in range(49)]
bm = bmesh.new()
rows = [[bm.verts.new(skin(t, h)) for t in rounds] for h, _, _ in SHAPE]
for a, b in zip(rows, rows[1:]):
    bridge(bm, a, b)                                        # the last band closes the flat back
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
if sum(f.normal.z * f.calc_area() for f in bm.faces if f.calc_center_median().z < DECK_Z - 0.2) > 0:
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
bm.faces.new(list(reversed(rows[0])))
bm.faces.new(rows[-1])
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
add('pedestal', bm, 40)
bm = bmesh.new()                                            # 54: the pale arched sheen painted on its front
rows = []
for i in range(17):
    h = 0.02 + 0.856 * i / 16
    wide = 0.668 * math.sqrt(max(0.005, 1 - max(0, (i - 8) / 8.02) ** 2))
    rows.append([bm.verts.new(skin(math.pi * 0.5 + wide * (j / 5 - 1) * 0.95, h, 0.003)) for j in range(11)])
for a, b in zip(rows, rows[1:]):
    for j in range(10):
        bm.faces.new((a[j], b[j], b[j + 1], a[j + 1]))
bm.normal_update()
if sum(f.normal.z for f in bm.faces) > 0:
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
add('pedestalLight', bm, 60)

TILT = math.hypot(1, FALL)
ON = ((CX, DECK_Y, DECK_Z), (-1, 0, 0), (0, FALL, 1))       # the deck's face: its x to your right, its y up the slope from the back edge
on_deck = lambda x, f: (CX - x, -f * TILT)                  # from the room's x and the distance forward of the back edge
rim = eased([on_deck(CX + 0.643 * half(t)[0], 0.563 * half(t)[1] ** 0.85) for t in [math.pi * i / 56 for i in range(57)]], 0.02)
put('deckEdge', framed(rim, [], 0.0, 0.010, -0.095), ON)
put('deck', sheet(inset(wound(rim), 0.012), 0.002), ON)
put('deckLight', ring(inset(wound(rim), 0.008), inset(wound(rim), 0.016), 0.004), ON)
for x in (-0.57, 0.57):
    put('line', poly(disc(x, -0.038, 0.012, 24), 0.005), ON)
    put('ring', screw_face(x, -0.038, 0.007, 0.006), ON)
under = kit.mirror(poly(rim), 'z')
put('deckEdge', kit.move(under, 0, 0, -0.095), ON)
put('line', ring(inset(wound(rim), -0.001), inset(wound(rim), 0.005), 0.0035), ON)
for x, f in ((0.537, 0.096), (0.345, 0.107), (0.217, 0.313), (-0.201, 0.081), (-0.410, 0.075), (-0.310, 0.294)):  # six round gauges, each lit from below
    x, y = on_deck(x, f)
    r = 0.081
    put('line', poly(disc(x, y, r + 0.006, 28), 0.003), ON)
    put('ring', framed(disc(x, y, r, 28), [disc(x, y, r - 0.017, 28)], 0.014, 0.004), ON)
    put('ringDark', poly(disc(x, y, r - 0.015, 28), 0.011), ON)
    arc = [math.pi * i / 32 for i in range(2, 31)]
    put('deckLight', poly([(x + (r - 0.005) * math.cos(t), y + (r - 0.005) * math.sin(t)) for t in arc]
                          + [(x + (r - 0.010) * math.cos(t), y + (r - 0.010) * math.sin(t)) for t in reversed(arc)], 0.0146), ON)
    lens = [(x + (r - 0.018) * math.cos(t), y - 0.010 + (r - 0.024) * math.sin(t) * (1 if math.sin(t) < 0 else 0.42)) for t in [math.tau * i / 36 for i in range(36)]]
    put('lampGauge', poly(lens, 0.012), ON)
    # Small painted pivot and the crescent along the inside of the rim.
    for tick in (-0.72, 0, 0.72):
        tick_x = x + 0.049 * math.sin(tick)
        tick_y = y - 0.048 * math.cos(tick)
        put('ringDark', poly(rect(tick_x - 0.0015, tick_y, tick_x + 0.0015, tick_y + 0.007), 0.0126), ON)
    put('ringDark', screw_face(x, y + 0.005, 0.007, 0.013), ON)
    put('deckLight', ring(disc(x, y, r - 0.019, 32), disc(x, y, r - 0.022, 32), 0.013), ON)
    put('ringDark', poly([(x - 0.002, y + 0.004), (x + 0.028, y - 0.035), (x + 0.032, y - 0.032), (x + 0.002, y + 0.007)], 0.0128), ON)
# The red switch stands on a raised, forward-raked socket.
switch = ((-0.044, DECK_Y - FALL * 0.355 + 0.038, DECK_Z - 0.355), (-1, 0, 0), (0, 0.950, 1))
put('line', poly(disc(0, 0, 0.156, 36), 0.003), switch)
put('boss', framed(disc(0, 0, 0.149, 36), [], 0.013, 0.004, -0.092), switch)
put('line', poly(disc(0, 0.008, 0.093, 32), 0.014), switch)
put('boss', framed(disc(0, 0.008, 0.087, 32), [], 0.035, 0.006, 0.013), switch)
put('line', poly(disc(0, -0.004, 0.050, 32), 0.036), switch)
put('deckLight', ring(disc(0, -0.004, 0.068, 24), disc(0, -0.004, 0.064, 24), 0.0356), switch)
put('button', framed(disc(0, -0.004, 0.045, 32), [], 0.049, 0.006, 0.035), switch)

for key in (((0.492, 0.223), (0.375, 0.224), (0.342, 0.333)), ((-0.392, 0.215), (-0.505, 0.214), (-0.449, 0.325))):  # the two arrow keys
    loop = eased(wound([on_deck(*p) for p in key]), 0.013)
    put('line', poly(inset(loop, -0.008), 0.003), ON)
    put('ring', framed(loop, [], 0.012, 0.003, 0.001), ON)
    put('ringDark', ring(inset(loop, 0.014), inset(loop, 0.020), 0.0128), ON)

mx, my, w, h, mz = MONITOR
NECK = [(1.20, 0.150), (1.29, 0.145), (1.33, 0.138), (1.40, 0.137), (1.48, 0.148), (1.56, 0.168), (1.69, 0.200)]
add('stalk', kit.move(kit.scale(kit.lathe([(r, y) for y, r in NECK] + [(0, 1.69)], 32), 1, 1, 0.55), mx + 0.005, 0, mz + 0.031), 40)
add('deckEdge', kit.move(kit.scale(kit.lathe([(0.172, 1.184), (0.172, 1.242), (0.159, 1.262), (0.140, 1.264)], 32), 1, 1, 0.52), mx + 0.005, 0, mz + 0.031), 40)
front = ((mx, my, mz), (-1, 0, 0), (0, 1, 0))
for y0, y1 in ((1.414, 1.672), (1.323, 1.387)):              # the amber slot down the stalk
    at = ((mx - 0.015, 0, mz - 0.055), (-1, 0, 0), (0, 1, 0))
    put('line', framed(eased(rect(-0.029, y0 - 0.006, 0.029, y1 + 0.006), 0.022), [], 0.008, 0.001, -0.05), at)
    put('amber', framed(eased(rect(-0.022, y0, 0.022, y1), 0.018), [], 0.014, 0.003), at)
hole = eased(rect(-w / 2 + 0.043, -h / 2 + 0.064, w / 2 - 0.043, h / 2 - 0.056), 0.028)
add('monitorSide', kit.box(w, h, 0.12, at=(mx, my, mz + 0.061), bevel=0.021, segments=6))
put('monitorFrame', framed(eased(rect(-w / 2, -h / 2, w / 2, h / 2), 0.03), [hole], 0.012, 0.006), front)
put('monitorLight', ring(inset(wound(hole), -0.016), inset(wound(hole), -0.006), 0.0125), front)
put('line', poly(inset(wound(hole), -0.002), 0.001), front)
for side in (-1, 1):
    for y in (-h / 2 + 0.032, h / 2 - 0.032):
        x = side * (w / 2 - 0.032)
        put('line', poly(disc(x, y, 0.009, 24), 0.0138), front)
        put('monitorLight', screw_face(x, y, 0.005, 0.0145), front)

# The blue glass fades at the perimeter. Nested loops let the baked colours
# carry the falloff even when the game replaces the display.
glass = bmesh.new()
# A separate radius keeps the very short corner edges from crossing as
# the bevel and the dark border approach one another.
edge = eased(rect(-w / 2 + 0.071, -h / 2 + 0.092, w / 2 - 0.071, h / 2 - 0.084), 0.016)
put('screenEdge', ring(inset(wound(hole), 0.006), edge, 0.004), front, 'screen_monitor')
previous = []
for scale in (1.0, 0.94, 0.84, 0.70, 0.54, 0.36, 0.16):
    row = [glass.verts.new((x * scale, y * scale, 0.004)) for x, y in edge]
    if previous:
        bridge(glass, previous, row)
    previous = row
centre = glass.verts.new((0, 0, 0.004))
for i, v in enumerate(previous):
    glass.faces.new((previous[i - 1], v, centre))
glass.normal_update()
put('screenMonitor', glass, front, 'screen_monitor')

GZ = 8.364                                                  # 54: the twin grips, their plug in a socket on an arm off the deck
for node, points in (('grip_left', [(-0.594, 1.882), (-0.646, 1.669)]), ('grip_right', [(-1.025, 1.946), (-1.088, 1.680)])):
    (xa, ya), (xb, yb) = points
    way = Vector((xb - xa, yb - ya, 0)).normalized()
    add('gripCap', limb([(xa - way.x * 0.023, ya - way.y * 0.023, GZ), (xa, ya, GZ)], 0.032, 32), node=node)
    bend = [Vector(p) for p in ((xa, ya, GZ), (xb, yb, GZ), (xb + (-0.79 - xb) * 0.35, 1.50, GZ), (-0.802, 1.400, GZ))]
    # Keep the extremal profile rings of the original sweep for the
    # game's grip bounds. Spend longitudinal samples in the bend.
    handle = kit.tube(bend, 0.049, 36, 12)
    vertices = list(handle.verts)
    keep = {0, 5, 9, *range(11, 28, 2), 31, 36}
    for axis in range(3):
        for extreme in (min, max):
            i = extreme(range(len(vertices)), key=lambda j: vertices[j].co[axis])
            keep.add(i // 36)
    grip = bmesh.new()
    rings = [[grip.verts.new(v.co) for v in vertices[i * 36:i * 36 + 36]] for i in sorted(keep)]
    handle.free()
    for low, high in zip(rings, rings[1:]):
        bridge(grip, low, high)
    grip.faces.new(list(reversed(rings[0])))
    grip.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(grip, faces=grip.faces)
    add('grip', grip, 50, node)
    base = Vector((xa, ya, GZ))
    # Finger stops inside the bowed part of each grip.
    for h in (0.115, 0.140):
        add('line', limb([base + way * (h - 0.002), base + way * (h + 0.002)], 0.050, 24), node=node)
    # Retaining ring between the red handle and its brass cap.
    add('line', limb([base - way * 0.003, base + way * 0.004], 0.051, 32), node=node)
# Broad yoke socket covers the two intersecting tube ends.
add('shaft', kit.cylinder(0.064, 0.093, at=(-0.802, 1.429, GZ), segments=32, bevel=0.012), 40)
add('shaft', limb([(-0.800, 1.440, GZ), (-0.852, 1.285, GZ)], 0.050, 28))
# Dark ferrule at the elbow and a second lip catching light on the plug.
add('shaft', limb([(-0.837, 1.341, GZ), (-0.843, 1.322, GZ)], 0.056, 24))
# The three retaining collars follow the same slant as the plug.
for y in (1.183, 1.204, 1.229):
    ring_x = -0.834 - (y - 1.212) * math.tan(math.radians(18))
    collar = kit.cylinder(0.046, 0.005, segments=24, bevel=0.001)
    add('shaft', kit.move(kit.turn(collar, 'z', 18), ring_x, y, GZ), 40)
add('shaft', kit.move(kit.turn(kit.cylinder(0.062, 0.05, bevel=0.011, segments=28), 'z', 18), -0.852, 1.285, GZ), 40)
add('plug', kit.move(kit.turn(kit.cylinder(0.044, 0.09, bevel=0.009, segments=28), 'z', 18), -0.834, 1.212, GZ), 40)
for d in (-0.022, 0.022):
    add('shaft', kit.box(0.018, 0.05, 0.036, at=(-0.827 + d, 1.216, GZ - 0.034), bevel=0.003, segments=1))
add('plug', kit.move(kit.turn(kit.cylinder(0.056, 0.030, bevel=0.008, segments=28), 'z', 18), -0.818, 1.159, GZ), 40)
add('plug', kit.cylinder(0.028, 0.043, at=(-0.816, 1.121, GZ), segments=28, bevel=0.005), 40)
add('deckEdge', kit.cylinder(0.026, 0.041, at=(-0.816, 1.095, GZ), segments=32, bevel=0.008), 40)
add('deckEdge', kit.cylinder(0.036, 0.034, at=(-0.816, 1.084, GZ), segments=24, bevel=0.007), 40)
add('deckEdge', kit.cylinder(0.037, 0.053, at=(-0.331, 0.936, GZ + 0.116), segments=24, bevel=0.006), 40)
add('deckEdge', limb([(-0.816, 1.085, GZ), (-0.746, 1.073, GZ + 0.025), (-0.484, 1.016, GZ + 0.070), (-0.33, 0.945, GZ + 0.116)], 0.018, 24))

###############
# The OXYGEN SUPPLY box high on the left wall, on its bent pipe
###############

BZ, BX, BY = 3.714, -2.928, 3.223                              # its middle
add('boxDark', kit.box(0.046, 0.536, 0.616, at=(-3.089, BY, BZ), bevel=0.009))
add('box', kit.box(0.34, 0.66, 0.74, at=(BX, BY, BZ), bevel=0.045, segments=4), 40)
# Recessed hatch on each end gets an actual plate and latch.
for face in (-1, 1):
    add('boxDark', kit.box(0.146, 0.116, 0.014, at=(BX - face * 0.02, 3.182, BZ + face * 0.371), bevel=0.004))
    add('boxLight', kit.box(0.115, 0.085, 0.012, at=(BX - face * 0.02, 3.182, BZ + face * 0.380), bevel=0.004))
at = ((BX + 0.171, 0, BZ), (0, 0, -1), (0, 1, 0))
# Recess the fan and fasten the grille to a dark service plate.
put('boxDark', framed(rect(-0.259, 2.996, 0.259, 3.485, 0.032), [], 0.003, 0.002), at)
for corner in (-0.225, 0.225):
    for y in (3.027, 3.451):
        put('line', poly(disc(corner, y, 0.013, 24), 0.004), at)
        put('boxLight', screw_face(corner, y, 0.008, 0.005), at)
put('line', poly(disc(0, 3.223, 0.225, 28), 0.0035), at)
put('boxLight', framed(disc(0, 3.223, 0.217, 28), [disc(0, 3.223, 0.190, 28)], 0.022, 0.006, 0.002), at)
put('boxDark', poly(disc(0, 3.223, 0.192, 28), 0.004), at)
for r in (0.140, 0.085):
    put('boxLight', ring(disc(0, 3.223, r, 24), disc(0, 3.223, r - 0.014, 24), 0.010), at)
for i in range(4):
    c, s = math.cos(math.pi * i / 4), math.sin(math.pi * i / 4)
    put('boxLight', poly([(c * 0.19 - s * 0.006, 3.223 + s * 0.19 + c * 0.006), (-c * 0.19 - s * 0.006, 3.223 - s * 0.19 + c * 0.006), (-c * 0.19 + s * 0.006, 3.223 - s * 0.19 - c * 0.006), (c * 0.19 + s * 0.006, 3.223 + s * 0.19 - c * 0.006)], 0.012), at)
add('boxDark', kit.box(0.024, 0.142, 0.536, at=(BX + 0.160, 2.933, BZ), bevel=0.006))
put('line', poly(rect(-0.257, 2.871, 0.257, 2.995), 0.0026), at)
put('label', framed(rect(-0.25, 2.878, 0.25, 2.988), [], 0.006, 0.001, 0.002), at)
curve = bpy.data.curves.new('sign', 'FONT')
curve.body, curve.size, curve.align_x, curve.align_y, curve.resolution_u = 'OXYGEN SUPPLY', 0.073, 'CENTER', 'CENTER', 1
sign = bpy.data.objects.new('sign', curve)
bpy.context.scene.collection.objects.link(sign)
letters = bmesh.new()
letters.from_mesh(sign.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh())
bpy.data.objects.remove(sign)
wide = max(v.co.x for v in letters.verts) - min(v.co.x for v in letters.verts)
put('white', kit.move(kit.scale(letters, 0.45 / wide, 1, 1), 0, 2.933, 0.0067), at)
for z, k in ((BZ + 0.386, 1), (BZ - 0.386, -1)):            # the small hatch on its end
    end = ((BX, 0, z), (k, 0, 0), (0, 1, 0))
    put('line', ring(rect(-0.08, 3.137, 0.04, 3.227), rect(-0.072, 3.145, 0.032, 3.219), 0.002), end)
add('lampGreen', kit.cylinder(0.036, 0.022, at=(BX + 0.06, 2.892, BZ - 0.17), segments=32, bevel=0.005), 40)
add('pipe', kit.cylinder(0.055, 0.05, at=(BX - 0.04, 2.870, BZ + 0.03), segments=32, bevel=0.008), 40)
add('pipe', limb([(BX - 0.04, 2.878, BZ + 0.03), (BX - 0.04, 2.721, BZ + 0.03), (BX - 0.07, 2.696, BZ + 0.015), (BX - 0.100, 2.678, BZ - 0.01), (-3.06, 2.678, BZ - 0.024)], 0.020, 24), 55)
add('pipe', kit.cylinder(0.032, 0.031, at=(BX - 0.04, 2.793, BZ + 0.03), segments=32, bevel=0.006), 40)
# The pipe's plate is proud of the side glazing. Four sunk fasteners on it.
plate = ((-3.049, 2.678, BZ - 0.024), (0, 0, -1), (0, 1, 0))
for x in (-0.054, 0.054):
    for y in (-0.054, 0.054):
        put('line', poly(disc(x, y, 0.010, 24), 0.001), plate)
        put('boxLight', screw_face(x, y + 0.001, 0.005, 0.002), plate)
add('box', kit.box(0.062, 0.144, 0.144, at=(-3.081, 2.678, BZ - 0.024), bevel=0.008))
add('pipe', kit.cylinder(0.043, 0.03, at=(-3.045, 2.678, BZ - 0.024), axis='x', segments=32, bevel=0.006), 40)

###############
# The cardboard crates at the left wall
###############

for x, y, z, w, h, d in ((-2.679, 0.307, 7.093, 0.860, 0.614, 0.59), (-2.692, 0.700, 7.084, 0.858, 0.186, 0.598), (-2.692, 0.874, 7.084, 0.858, 0.168, 0.598)):
    add('crate', kit.box(w, h, d, at=(x, y, z), bevel=0.006))
    put('crateTop', framed(rect(x - w / 2 + 0.008, -z - d / 2 + 0.008, x + w / 2 - 0.008, -z + d / 2 - 0.008), [], y + h / 2 + 0.002, 0.001, y + h / 2), FLOOR)
    end = ((x, y, z + d / 2), (1, 0, 0), (0, 1, 0))
    # Creases returning across both flaps of the small lids.
    if h < 0.3:
        for side in (-1, 1):
            lip = side * (w * 0.5 - 0.02)
            put('crateLine', poly([(x + lip, -z + 0.026), (x + lip * 0.68, -z - d * 0.5 + 0.008),
                                   (x + lip * 0.68 + 0.006, -z - d * 0.5 + 0.008), (x + lip + 0.006, -z + 0.026)], y + h / 2 + 0.004), FLOOR)
    # Short returns along the folded carton edges and the two lid tabs.
    for side in (-1, 1):
        a = side * w * 0.25
        put('crateLine', poly(rect(a - 0.024, h / 2 - 0.012, a + 0.024, h / 2 - 0.006), 0.0035), end)
    put('crateSide', poly(rect(-w / 2 + 0.008, -h / 2 + 0.008, w / 2 - 0.008, h / 2 - 0.008), 0.002), end)
    put('crateLine', poly(rect(-0.004, -h / 2 + 0.008, 0.004, h / 2 - 0.008), 0.003), end)
    put('crateLine', poly(rect(x - 0.004, -z - d / 2 + 0.008, x + 0.004, -z + d / 2 - 0.008), y + h / 2 + 0.003), FLOOR)
    if h > 0.3:
        for i in range(2):
            put('crateLine', poly([(-0.26 + i * 0.045, 0.18), (-0.254 + i * 0.045, 0.18),
                                   (-0.193 + i * 0.045, -0.13), (-0.201 + i * 0.045, -0.13)], 0.004), end)
        face = ((x + w / 2, y, z), (0, 0, -1), (0, 1, 0))
        for i in range(3):
            put('crateLine', poly([(0.18 + 0.03 * i, 0.10), (0.186 + 0.03 * i, 0.10), (0.20 + 0.03 * i, 0.17), (0.194 + 0.03 * i, 0.17)], 0.002), face)

###############
# Written out
###############

# Cel-colour details for the walk-up faces. Keep the drawings and their
# low relief together so a single UV set serves both maps in the packed GLB.
def paint_panels():
    import numpy as np

    size = 512
    v, u = np.mgrid[0:size, 0:size].astype(np.float32)
    edge = np.minimum.reduce((u, v, size - 1 - u, size - 1 - v))
    tiles = {
        'plate': ('floor', 'greyPanel', 'grille'),
        'bay': ('pane', 'paneHigh', 'sidePane', 'leafPane'),
        'upholstery': ('bench',),
        'carton': ('crate', 'crateSide', 'crateTop'),
        'housing': ('box', 'monitorSide', 'tableApron', 'leafTop', 'leafFoot'),
    }
    for style, paints in tiles.items():
        ink = np.ones_like(edge)
        height = np.zeros_like(edge)

        def stroke(mask, value, level):
            ink[mask] = value
            height[mask] = level

        # Draw the inset, its rolled return, and a narrow rim of light.
        if style == 'bay':
            stroke(edge < 23, 0.982, -0.08)
            stroke((edge > 17) & (edge < 20), 0.945, -0.17)
            stroke((v > 37) & (v < 54) & (u > 24) & (u < 47), 0.94, 0)
        elif style == 'carton':
            stroke(abs(u - 256) < 16, 0.946, 0.12)
            stroke(abs(u - 256) < 2, 0.51, -0.55)
            stroke((edge > 4) & (edge < 8), 0.81, -0.28)
            for x in (32, 480):
                stroke((abs(u - x) < 13) & (abs(v - 446) < 3), 0.43, -0.45)
        elif style == 'upholstery':
            stitch = np.minimum(np.minimum(u, 511 - u) * 5.5, np.minimum(v, 511 - v))
            stroke(abs(stitch - 17) < 3, 0.55, -0.38)
            stroke(abs(stitch - 22) < 2, 0.92, 0.20)
            stroke((abs(stitch - 29) < 1.5) & (u % 6 < 4), 0.82, -0.16)
        else:
            depth = 5 if style == 'plate' else 15
            stroke(abs(edge - depth) < 1.6, 0.81, -0.30)
            stroke(abs(edge - depth - 3) < 1.5, 0.93, 0.15)
            for x in (depth + 11, 500 - depth):
                for y in (depth + 11, 500 - depth):
                    rad = np.hypot(u - x, v - y)
                    stroke(rad < 6, 0.40, -0.38)
                    stroke(rad < 4, 0.78, 0.22)
                    stroke((rad < 3.2) & (abs(u - x + v - y) < 1.2), 0.38, 0.08)

        dy, dx = np.gradient(height)
        normals = np.stack((-dx, -dy, np.ones_like(dx)), axis=2)
        normals /= np.linalg.norm(normals, axis=2, keepdims=True)
        maps = []
        for suffix, pixels in (('ink', np.repeat(ink[:, :, None], 3, axis=2)), ('normal', 0.5 + 0.5 * normals)):
            image = bpy.data.images.new('blue_' + style + '_' + suffix, size, size, alpha=False)
            if suffix == 'normal':
                image.colorspace_settings.name = 'Non-Color'
            rgba = np.dstack((pixels, np.ones_like(ink))).astype(np.float32)
            image.pixels.foreach_set(rgba.ravel())
            image.update()
            image.pack()
            maps.append(image)
        for paint in paints:
            tree = model.mats[paint].node_tree
            bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
            colour, relief = [tree.nodes.new('ShaderNodeTexImage') for _ in maps]
            colour.image, relief.image = maps
            colour.select = True
            tree.nodes.active = colour
            blend = tree.nodes.new('ShaderNodeMixRGB')
            blend.blend_type = 'MULTIPLY'
            blend.inputs[0].default_value = 1
            blend.inputs[1].default_value = bsdf.inputs['Base Color'].default_value
            tree.links.new(colour.outputs[0], blend.inputs[2])
            tree.links.new(blend.outputs[0], bsdf.inputs['Base Color'])
            bump = tree.nodes.new('ShaderNodeNormalMap')
            tree.links.new(relief.outputs[0], bump.inputs['Color'])
            tree.links.new(bump.outputs[0], bsdf.inputs['Normal'])
            for poly_obj in model.nodes.values():
                for piece in poly_obj['pieces']:
                    mesh = piece.data
                    if mesh.materials[0] != model.mats[paint]:
                        continue
                    # Square up the existing planar projections. Leave small
                    # returns and chamfers in the clear margin of the tile.
                    uv = mesh.uv_layers.active.data
                    for face in mesh.polygons:
                        loops = [uv[i] for i in face.loop_indices]
                        a, b = zip(*(l.uv[:] for l in loops))
                        w, h = max(a) - min(a), max(b) - min(b)
                        if min(w, h) < 0.070 or face.area < 0.018:
                            for loop in loops:
                                loop.uv = (0.41 + 0.01 * loop.uv.x, 0.41 + 0.01 * loop.uv.y)
                            continue
                        for loop, x, y in zip(loops, a, b):
                            loop.uv = ((x - min(a)) / w, (y - min(b)) / h)


paint_panels()


# Clean microscopic slivers from mitres before the kit bakes vertex shade.
for ob in list(bpy.context.scene.objects):
    if ob.type != 'MESH':
        continue
    mesh = bmesh.new()
    mesh.from_mesh(ob.data)
    bmesh.ops.dissolve_degenerate(mesh, dist=0.00001, edges=list(mesh.edges))
    mesh.to_mesh(ob.data)
    mesh.free()

# The bench backs rise towards the door end. The wide camera sees
# the near corners in 40, the second view sees over the far ends in 38.
for node, start, end, rise, rake in (
    ('bench_left', BENCH_Z[0], 5.864, 0.066, 0.139),
    ('bench_right', 3.225, BENCH_Z[1], 0.161, -0.065),
):
    for ob in model.nodes[node]['pieces']:
        for vertex in ob.data.vertices:
            x, y, z = vertex.co
            if node == 'bench_right':
                vertex.co.x -= 0.124 * (z - start) / (end - start)
            # Lift both pads, easing the rise into the back rails. Leave
            # the floor anchors and the rake at the crown exactly in place.
            along = (end - z) / (end - start)
            seat = 0.425 if node == 'bench_left' else 0.431 + 0.037 * along
            lift = seat - 0.367
            if node == 'bench_right':
                vertex.co.y += 0.142 * along * min(1.0, y / 0.26)
                lift -= 0.142 * along
            if y > 0.385:
                if node == 'bench_left':
                    vertex.co.x += 0.050 * (end - z) / (end - start) * (y - 0.385) / 0.454
                vertex.co.y += (rise + rake * (end - z) / (end - start)) * (y - 0.385) / 0.454
            if y < 0.80:
                vertex.co.y += lift * min(1, y / 0.26, (0.80 - y) / 0.415)


# The rear frame has a lower fold at its outboard ends in 54. Carry the
# slope through the louvres, end-wall mitres and the returns in one section.
for ob in model.nodes['blueroom']['pieces']:
    for v in ob.data.vertices:
        x, y, z = v.co
        if z > ZM - 2.3 and y > HS and abs(x) > Q:
            v.co.y -= 0.084 * min(1, (y - HS) / 0.15) * (HC - y) / (HC - HS)
        if z > ZM - REAR_RUN - 0.1 and 0 < y < HS:
            weight = 0.82 + 0.18 * min(1, max(0, (abs(x) - Q) / (W - Q)))
            v.co.y += 0.006 * weight * min(y / HK, (HS - y) / (HS - HK))
        # The angled sill and deeper head trim frame the last side pane in 54.
        if abs(x) > W - 0.08 and z > 7.1 and 0.69 < y < 0.82:
            v.co.y += 0.207
        if abs(x) > W - 0.08 and z > 7.1 and 2.3 < y < 2.56:
            v.co.y -= 0.050

# Keep both returns clear even at floor level. The back and apron
# overhang the feet, so include every vertex of the two seat nodes.
assert TABLE[2] >= DN + KP + 1.0
for node in ('bench_left', 'bench_right'):
    for ob in model.nodes[node]['pieces']:
        assert all(v.co.z >= DN + KP + 1.0 for v in ob.data.vertices), ob.name

counts = model.finish()
print('TRIS', sum(counts.values()), 'of', BUDGET, counts)
assert sum(counts.values()) <= BUDGET, counts
for ob in model.made.values():                              # the kit's shade is a droid's; a drawn room's is lighter
    data = ob.data.color_attributes['shade'].data
    glows = [m.name.startswith(('lamp', 'screen')) for m in ob.data.materials]  # what shines takes no shade
    for face in ob.data.polygons:
        for i in face.loop_indices:
            s = 1.0 if glows[face.material_index] else min(1.0, 0.84 + 0.16 * (data[i].color[0] - 0.3) / 0.7)
            material = ob.data.materials[face.material_index].name
            if material in ('pane', 'frame'):
                # The doorway glass in 40 darkens towards the ceiling and the hull corners.
                x, _, y = ob.data.vertices[ob.data.loops[i].vertex_index].co
                edge = max(0.0, min(1.0, (abs(x) - 1.5) / 1.6))
                high = max(0.0, min(1.0, (y - 1.3) / 1.2))
                s *= 1.0 - (0.29 * edge + 0.31 * high - 0.20 * edge * high) * (1.0 if material == 'pane' else 0.42)
            if material == 'screenMonitor':
                x, _, y = ob.data.vertices[ob.data.loops[i].vertex_index].co
                s = 1.0 - 0.43 * max(abs((x - mx) / 0.75), abs((y - my) / 0.64)) ** 1.8
            data[i].color = (s, s, s, 1.0)


def write_lounge(path):
    """Keep the material tints when Blender drops the constant in MixRGB."""
    model.export(path)
    doc, payload = kit.pack.opened(path)
    for mat in doc['materials']:
        pbr = mat['pbrMetallicRoughness']
        if 'baseColorTexture' in pbr:
            pbr['baseColorFactor'] = [*linear(HEX[mat['name']]), 1.0]
    header = json.dumps(doc, separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    with open(path, 'wb') as stream:
        stream.write(struct.pack('<4sIII4s', b'glTF', 2, 28 + len(header) + len(payload), len(header), b'JSON'))
        stream.write(header)
        stream.write(struct.pack('<I4s', len(payload), b'BIN\x00'))
        stream.write(payload)
    print(kit.pack.pack(path))


write_lounge(os.path.abspath(OUT))
