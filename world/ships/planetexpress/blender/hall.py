"""The main hall of the Planet Express ship as stills 16 and 30 draw it, modelled in Blender: writes
hall.glb in the folder above, in the room's own metres (+x port, +y up, +z forward), packed for the page.
blender --background --factory-startup --python world/ships/planetexpress/blender/hall.py"""

###############
# Imports
###############

import math
import os
import sys

import bmesh
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, *[os.pardir] * 3, 'droids'))
sys.dont_write_bytecode = True
import kit                                                  # noqa: E402  (world/droids/kit.py)

###############
# Constants
###############

OUT = os.path.join(HERE, os.pardir, 'hall.glb')
BUDGET = 45000

# Sizes in metres, read off the two stills through their solved cameras: x from the hull's foot, y from the
                                                            # floor, z from the aft end wall's face. The number after each is the still it came from.
X0, Z0 = -3.915, 0.85                                             # where that corner stands in the room: the aft door keeps its middle at x -1.5
HIGH = 2.60                                                       # 16 30: the people stand 0.69 to 0.81 of it
R, BY = 2.725, 0.312                                              # 16 30: the hull's curve, and the height it starts at
EAVE = 5.214                                                      # 30: where the ceiling meets the inboard wall's upper slope
WALL, SHOULDER, KNEE, KICK = 5.695, 1.898, 0.641, 5.399           # 30: its upright face, that face's two ends, and its foot
PROUD, END_RIB = 0.10, 0.628                                      # 16 30: the ribs' depth; the end rib's width
WIDE, PITCH, RIB = 1.40, 4.47, 3.81                               # 16: the great ribs' width, spacing and the first one's aft edge
BAYS = 3                                                          # 30 stands 10 m from the end wall, so at least that
PORT, PORT_Y, RIM, GLASS = 2.06, 1.615, 0.577, 0.40               # 16 30: the first porthole, its height, its rim's and its glass's radius
SEAMS_Y = (0.858, 2.249)                                          # 16 30: the hull's two seams
RIVETS = ((0.279, 1.511, 2.816), 0.051, -0.060)                   # 16 30: along a bay, and over and under each seam
DOOR = (1.80, 3.03, 2.42)                                         # 16 30: the aft door's opening
WINDOW = (2.42, 1.92, 0.292, 0.24)                                # 16: the round window in it: x, y, rim, glass
KICK_PLATE = (1.929, 2.986, 0.061, 0.395)                         # 16 30
SWITCH, TAB = (3.158, 3.351, 0.962, 1.261), (3.39, 0.926, 1.286)  # 16
UNIT = (0.980, 1.278, 0.316, 0.714)                               # 16 30: the grey unit with a dial on the left panel
PIPES = ((0.411, 0.443, 0.094), (0.370, 0.651, 0.056), 2.77)      # 16 30: the low pipe and the upper one (x, y, radius), and where the upper turns down
PIER = (3.724, 5.185)                                             # 30: the plain teal pier abreast of the first great rib
GROUPS = [                                                        # 30: frame, upright panels, sloped panel and its lines, grille
    ((0.40, PIER[0]), [(0.723, 1.360), (1.469, 2.244), (2.404, 3.211)], (0.582, 3.054), (1.427, 2.261), (0.823, 3.255)),
    ((PIER[1], 7.97), [(5.295, 6.127), (6.245, 7.356), (7.55, 7.86)], (5.256, 7.82), (6.198, 7.109), (5.242, 7.86)),
]
CEILINGS = [                                                # 30, and the first bay's aft edge and lamp 16: panels across, their run, lamps across, their run
    ([(1.705, 2.366), (2.461, 3.268), (3.351, 4.044)], (1.176, 2.899), [(1.294, 1.644), (4.245, 4.616)], (1.037, 2.407)),
    ([(1.025, 1.910), (2.018, 3.029), (3.208, 4.332)], (5.489, 7.967), [(4.805, 5.169)], (5.448, 8.138)),
]
VENT = (2.344, 2.952, 0.106, 0.563)                             # 16 30: on the end rib's ceiling run
TILE_X, TILE_Z, TILE = 3.107, 1.827, 2.120                    # 16: the seam along the hall, the first across it, and their spacing
STAINS = [(0.886, 3.392, 0.073, 0.042), (0.988, 3.835, 0.046, 0.025), (1.146, 3.703, 0.054, 0.025), (4.990, 5.513, 0.105, 0.060), (5.001, 5.710, 0.061, 0.032), (5.263, 5.678, 0.068, 0.027), (5.144, 5.899, 0.061, 0.032)]  # 30
FORE_DOOR = (3.295, 4.535, 2.42)                            # not drawn: the forward door, on the room's x = 0
HEX = {                                                     # 16's own pixels; the inboard wall's are 30's, whose light is half of 16's, brought up to it
    'hull': '#6D7B70', 'hullTop': '#7A8C72', 'hullLow': '#607067', 'seamLight': '#869286', 'rib': '#304F4A', 'ribLight': '#4A7A70', 'ribEdge': '#20211E',
    'rim': '#9CB5AA', 'rimStep': '#5E6E63', 'floor': '#532E34', 'seam': '#230E13', 'floorLight': '#7D545A', 'endwall': '#888648', 'endFrame': '#675320',
    'jamb': '#45421B', 'panel': '#7D755F', 'panelLit': '#7EC37D', 'frame': '#58483A', 'pier': '#447E6C', 'grille': '#446763', 'grilleDark': '#24353A', 'ceiling': '#5E5E45',
    'beam': '#372A17', 'lampHouse': '#241B10', 'lamp': '#F4FFAD', 'pipe': '#51605C', 'unit': '#7C8380', 'vent': '#0B0C0A', 'stain': '#343820',
    'glassLight': '#1B3457', 'door': '#45585C', 'windowRim': '#56888C', 'windowGlass': '#112A49', 'kickPlate': '#4F8285', 'switch': '#A9AEC0', 'red': '#C23A34',
}

LONG = 2 * RIB + (BAYS - 2) * PITCH + WIDE         # the last bay is the first one's mirror
RIBS = [RIB + i * PITCH for i in range(BAYS - 1)]  # their aft edges
SPANS = list(zip([END_RIB] + [z + WIDE for z in RIBS], RIBS + [LONG - END_RIB]))
FOOT, BX, TOP = 0.0, R, HIGH
ARC = BY + R * math.asin((HIGH - BY) / R)                   # the hull section's length, floor to ceiling
CORNER = BX - math.sqrt(R * R - (HIGH - BY) ** 2)           # where it meets the ceiling
DEEP = 0.035                                                # how far a panel frame stands off its panels
IN = Vector((2.6, 1.3, LONG / 2))                           # a point in the hall, which every lining faces
ALONG = (0, 0, 1)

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


def section(s: float, off: float = 0.0) -> tuple[float, float]:
    """The hull lining's (x, y) at s metres up its section, off into the room."""
    if s <= BY:
        return FOOT + off, s
    a = (s - BY) / R
    return BX - (R - off) * math.cos(a), BY + (R - off) * math.sin(a)


def up_to(y: float) -> float:
    """How far up the section the height y is."""
    return y if y <= BY else BY + R * math.asin((y - BY) / R)


def skin(grid: list, off: float) -> bmesh.types.BMesh:
    """A sheet over rows of (z, s) points on the hull lining, facing in."""
    bm = bmesh.new()
    rows = [[bm.verts.new((*section(s, off), z)) for z, s in row] for row in grid]
    for a, b in zip(rows, rows[1:]):
        for i in range(len(a) - 1):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    return inward(bm)


def inward(bm: bmesh.types.BMesh, toward: Vector = IN) -> bmesh.types.BMesh:
    """A lining's faces turned to the room, or to a point given."""
    bm.normal_update()
    for f in bm.faces:
        if f.normal.dot(toward - f.calc_center_median()) < 0:
            f.normal_flip()
    bm.normal_update()
    return bm


def steps(a: float, b: float, size: float) -> list[float]:
    """From a to b in even steps no longer than size."""
    n = max(1, math.ceil((b - a) / size - 1e-6))
    return [a + (b - a) * i / n for i in range(n + 1)]


def plate(z0: float, z1: float, s0: float, s1: float) -> bmesh.types.BMesh:
    """One hull plate, its rim turned back 8 mm."""
    zs = [z0, z0 + 0.12, z1 - 0.12, z1]
    ss = [s0, *(steps(s0 + 0.012, s1 - 0.012, 0.28) if s1 > BY else [s0 + 0.012, s0 + 0.12, s1 - 0.12, s1 - 0.012]), s1]
    bm = bmesh.new()
    rows = [[bm.verts.new((*section(s, -0.009 if s in (ss[0], ss[-1]) else 0.0), z)) for z in zs] for s in ss]
    for a, b in zip(rows, rows[1:]):
        for i in range(len(zs) - 1):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    return inward(bm)


def port_seat(port: float, z: float, rise: float, setback: float = 0) -> tuple:
    """The flat around the bore of a porthole, faired into the curved plates."""
    x, _ = section(up_to(PORT_Y))
    return x + 0.032 + rise * 0.226 - z * 0.048 + setback, PORT_Y + rise * 0.879, port + z * 1.05


def lip_offset(port: float, z: float, rise: float) -> Vector:
    """Offset of the perimeter relative to the fixed aperture plane."""
    # Limit the displacement to keep the flange outside the bore at all angles.
    return Vector((-0.077 + 0.028 * rise, -0.009 + 0.012 * rise, -0.076 + 0.020 * rise))




def port_angles(z0, z1, s0, s1, port):
    """Register the plating and the flange on the same 80 rays including the corners."""
    mid = up_to(PORT_Y)
    turns = [math.tau * i / 80 for i in range(80)]
    for z in (z0, z1):
        for y in (s0, s1):
            turn = math.atan2(y - mid, z - port) % math.tau
            turns[round(turn * 80 / math.tau) % 80] = turn
    return sorted(turns)


def holed(z0: float, z1: float, s0: float, s1: float, port: float, r: float) -> bmesh.types.BMesh:
    """The hull plate a porthole goes through: rings from the hole out to the plate's own edge."""
    mid = up_to(PORT_Y)
    turns = port_angles(z0, z1, s0, s1, port)
    bm = bmesh.new()
    rings = []
    for t in (0.0, 0.38, 1.0):
        ring = []
        for a in turns:
            c, n = math.cos(a), math.sin(a)
            far = min((z1 - port) / c if c > 1e-9 else (z0 - port) / c if c < -1e-9 else 99, (s1 - mid) / n if n > 1e-9 else (s0 - mid) / n if n < -1e-9 else 99)
            seat = Vector(port_seat(port, r * c, r * n))
            seat += lip_offset(port, r * c, r * n)
            arc = mid + R * math.asin(r * n / R)
            s = arc + (mid + far * n - arc) * t
            plate_point = Vector((*section(s), port + (r + (far - r) * t) * c))
            ring.append(bm.verts.new(seat.lerp(plate_point, t)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        bridge(bm, a, b)
    return inward(bm)


def on_hull(bm: bmesh.types.BMesh, z: float, s: float, off: float = 0.0) -> bmesh.types.BMesh:
    """Something turned about +y stood on the hull lining at (z, s), its +y into the room."""
    (x, y), (p, q) = section(s, off), section(s, off + 1)
    n = Vector((p - x, q - y, 0))
    side = Vector((0, 0, 1))
    m = Matrix((n.cross(side), n, side)).transposed().to_4x4()
    m.translation = (x, y, z)
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    bm.normal_update()
    return bm


def button(radius, height, at, axis='z'):
    """A pressed head, open on its buried side."""
    bm = kit.lathe([(radius, 0), (radius * 0.82, height)], 24)
    cap = bm.faces.new([v for v in bm.verts if v.co.y > height / 2])
    cap.normal_update()
    if cap.normal.y < 0:
        cap.normal_flip()
    if axis == 'z':
        kit.turn(bm, 'x', 90)
    elif axis == 'x':
        kit.turn(bm, 'z', -90)
    return kit.move(bm, *at)


def sheet(loop: list, z: float = 0.008, soft: float = 0.047) -> bmesh.types.BMesh:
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


def swept(path: list, profile: list, z: float) -> bmesh.types.BMesh:
    """A profile of (along z, proud) points carried round an open (x, y, share of its depth) path, standing into the room."""
    bm = bmesh.new()
    pts = [Vector(p[:2]) for p in path]
    outs = []
    for i in range(len(pts)):
        ways = [(pts[k + 1] - pts[k]).normalized() for k in (i - 1, i) if 0 <= k < len(pts) - 1]
        n, m = [Vector((w.y, -w.x)) for w in (ways[0], ways[-1])]
        outs.append((n + m) / max(0.4, 1 + n.dot(m)) * path[i][2])
    rows = [[bm.verts.new((p.x + o.x * d, p.y + o.y * d, z + w)) for w, d in profile] for p, o in zip(pts, outs)]
    for a, b in zip(rows, rows[1:]):
        bridge(bm, a, b)
    bm.faces.new(rows[0])
    bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def louvre(w: float, h: float, planks: int) -> dict:
    """A louvred grille: a teal border round lapped planks over a dark back."""
    x, y, edge = w / 2, h / 2, 0.051
    hole = rect(-x + edge, -y + edge, x - edge, y - edge)
    step = (h - 2 * edge) / planks
    slats = [kit.move(kit.turn(kit.box(w - 2 * edge + 0.004, step * 0.970, 0.016, bevel=0.004), 'x', -9), 0, -y + edge + step * (i + 0.5), 0.024) for i in range(planks)]
    # Seat the tips in a dark channel and carry the ink along each
    # tilted blade's leading edge. The blade cannot show sky round its ends.
    cheeks = [kit.box(0.016, h - 2 * edge, 0.045,
                      at=(side * (x - edge), 0, 0.022), bevel=0.002) for side in (-1, 1)]
    lips = [kit.box(w - 2 * edge - 0.01, 0.009, 0.012,
                    at=(0, -y + edge + step * i + 0.005, 0.051)) for i in range(1, planks)]
    seals = [kit.box(w - 2 * edge - 0.006, 0.014, 0.020,
                     at=(0, -y + edge + step * i - 0.004, 0.040)) for i in range(1, planks)]
    # Recessed black edge inside the coloured vent surround.
    gasket = framed(eased(rect(-x + edge - 0.009, -y + edge - 0.009, x - edge + 0.009, y - edge + 0.009), 0.03),
                     [eased(hole, 0.023)], 0.048, 0.002, 0.033)
    return {'ribEdge': kit.join(gasket, *seals, *cheeks), 'rimStep': kit.join(*lips), 'pier': framed(eased(rect(-x, -y, x, y), 0.05), [eased(hole, 0.03)], 0.045, 0.008), 'grilleDark': sheet(hole, 0.002, 0.02), 'grille': kit.join(*slats)}


###############
# The model
###############

kit.reset()
model = kit.Model('hall', {name: (linear(text), 0.8, 0.0) for name, text in HEX.items()}, {'rays': 24, 'reach': 0.35, 'floor': 0.0})
for name in ('hall', 'door_aft', 'door_fore'):              # the two leaves stand alone, so that the game can move them or use its own
    model.node(name)


def add(material: str, bm: bmesh.types.BMesh, smooth: float = 30.0, node: str = 'hall') -> None:
    """One piece, put where the hall stands in the room."""
    model.add(node, material, kit.move(bm, X0, 0, Z0), smooth)


def deck_strip(material, bm):
    """Lay the first three tile rows on the oblique joints shared by views 16 and 30."""
    for v in bm.verts:
        # Let the long grout run taper by a few centimetres across the
        # transverse rows, preserving a shared corner on all four tiles.
        offset = v.co.x - TILE_X
        if abs(offset) < 0.1:
            v.co.x += max(-0.098, min(0.068, 0.024 * (3.91 - v.co.z)))
        if 1.4 < v.co.z < 2.16:
            v.co.z += 0.217 * min(0.0, offset) + 0.267 * max(0.0, offset) + 0.028
        elif 3.55 < v.co.z < 4.6:
            v.co.z += 0.478 * min(0.0, offset) + 0.477 * max(0.0, offset) - 0.086
        elif 5.6 < v.co.z < 6.6:
            v.co.z += 0.312 * offset - 0.165
    add(material, bm)


def studded(z: float, y: float, r: float, off: float, head: str) -> None:
    """A rivet on the hull lining at height y, or on a rib off it."""
    # The chordal rib face sits slightly behind the analytic arc.
    base = off - 0.008
    band = kit.lathe([(r * 1.25, -0.016), (r * 1.25, 0.018), (r, 0.019)], 24)
    cap = kit.lathe([(r, 0.019), (0, 0.019)], 24)
    add('ribEdge', on_hull(band, z, up_to(y), base))
    add(head, on_hull(cap, z, up_to(y), base))


###############
# The floor: great maroon tiles, a pale line beside each seam
###############

XS = [FOOT - 0.02, TILE_X, WALL]
ZS = [0.0, 0.352] + [z for z in (TILE_Z + TILE * i + (0.136 if i >= 2 else (0.052 if i == 1 else 0.0)) for i in range(12)) if z < LONG - 0.3] + [LONG]
turned_floor = ((0, 0, 0), (0, 0, 1), (1, 0, 0))
add('seam', stood(sheet(rect(0, XS[0], LONG, XS[-1]), -0.012, 0.3), *turned_floor))
for xa, xb in zip(XS, XS[1:]):
    for za, zb in zip(ZS, ZS[1:]):
        loop = rect(za + 0.008, xa + 0.006, zb - 0.008, xb - 0.006)
        tile = bmesh.new()
        rings = [[tile.verts.new((*p, z)) for p in inset(loop, d)] for d, z in ((0, -0.012), (0, -0.004), (0.006, 0), (min(0.3, (zb - za) * 0.26), 0))]
        for low, high in zip(rings, rings[1:]):
            bridge(tile, low, high)
        tile.faces.new(rings[-1])
        deck_strip('floor', stood(tile, *turned_floor))
        for strip in ([rect(za + 0.015, xa + 0.016, za + 0.027, xb - 0.014)] if za > 0 else []) + ([rect(za + 0.016, xa + 0.016, zb - 0.014, xa + 0.028)] if xa > 0 else []):
            line = bmesh.new()
            flat(line, [strip], 0.0005)
            line.normal_update()
            deck_strip('floorLight', stood(line, *turned_floor))
        # An ink strip on the bevel keeps the joints legible at grazing angles.
        for strip in ([rect(za - 0.010, xa, za + 0.010, xb)] if za > 0 else []) + ([rect(za, xa - 0.004, zb, xa + 0.006)] if xa > 0 else []):
            line = bmesh.new()
            flat(line, [strip], 0.0006)
            line.normal_update()
            deck_strip('seam', stood(line, *turned_floor))
for x, z, a, b in STAINS:
    blot = bmesh.new()
    flat(blot, [[(z + b * math.cos(t) * (1 + 0.25 * math.sin(3 * t)), x + a * math.sin(t) * (1 + 0.2 * math.cos(2 * t + x))) for t in (math.tau * i / 24 for i in range(24))]], 0.0007)
    blot.normal_update()
    for f in blot.faces:
        if f.normal.z < 0:
            f.normal_flip()
    add('stain', stood(blot, *turned_floor))

###############
# The hull: three bands of plate in each bay, their seams and rivets, a porthole
###############

def coaming(port: float, turns: list) -> None:
    """Seat a turned rim on the curved hull. The return is deepest below the glass."""
    # A broad turned face, grey rebate and dark rounded gasket. The two
    # rearmost loops stay on the original bore, including its full diameter.
    profile = [
        ('ribEdge', RIM, 0), ('rimStep', RIM - 0.015, 0.002),
        ('rim', RIM - 0.021, 0.010), ('rim', RIM - 0.030, 0.013),
        ('ribEdge', GLASS + 0.052, 0.022), ('rimStep', GLASS + 0.041, 0.019),
        ('rimStep', GLASS + 0.006, 0.010),
        ('ribEdge', GLASS, 0.004), ('ribEdge', GLASS, -0.013),
        ('rimStep', GLASS, -0.017),
    ]
    angles = list(reversed(turns))
    rings = []
    for _, radius, setback in profile:
        ring = []
        for angle in angles:
            z = radius * math.cos(angle)
            rise = radius * math.sin(angle)
            seat = Vector(port_seat(port, z, rise, setback))
            flare = max(0.0, (radius - GLASS - 0.050) / (RIM - GLASS - 0.050))
            seat += flare * lip_offset(port, z, rise)
            # Give the rebate a crescent on the latch side of the aperture.
            if radius > GLASS + 0.006:
                seat.z -= 0.018 * (1 - flare)
            ring.append(seat)
        rings.append(ring)
    for (material, _, _), outer, inner in zip(profile, rings, rings[1:]):
        bm = bmesh.new()
        bridge(bm, [bm.verts.new(p) for p in outer], [bm.verts.new(p) for p in inner])
        if outer is rings[5]:
            # Divide the rebate at the far shoulder, where it reflects blue.
            blue = bm.copy()
            for strip, reflected in ((blue, True), (bm, False)):
                for face in list(strip.faces):
                    if (face.calc_center_median().z > port + 0.221) != reflected:
                        strip.faces.remove(face)
                for vertex in list(strip.verts):
                    if not vertex.link_faces:
                        strip.verts.remove(vertex)
            add('windowGlass', blue, 50)
        add(material, bm, 50)


SEAMS = [up_to(y) for y in SEAMS_Y]
for i, (za, zb) in enumerate(SPANS):
    a, b, port = za - 0.03, zb + 0.08, PORT + PITCH * i
    add('hullLow', plate(a, b, 0.0, SEAMS[0] - 0.005))
    add('hull', holed(a, b, SEAMS[0] + 0.005, SEAMS[1] - 0.005, port, RIM), 45)
    add('hullTop', plate(a, b, SEAMS[1] + 0.005, ARC))
    for s, y in zip(SEAMS, SEAMS_Y):
        add('ribEdge', skin([[(a, s - 0.02), (b, s - 0.02)], [(a, s + 0.02), (b, s + 0.02)]], -0.006))
        add('seamLight', skin([[(a, s - 0.021), (b, s - 0.021)], [(a, s - 0.005), (b, s - 0.005)]], 0.003))
        for z in RIVETS[0]:
            for off in RIVETS[1:]:
                studded(za + z, y + off, 0.016, 0.006, 'hull')
    coaming(port, port_angles(a, b, SEAMS[0] + 0.005, SEAMS[1] - 0.005, port))
    foot = kit.box(0.024, 0.15, b - a - 0.10, at=(0.006, 0.075, (a + b) / 2), bevel=0.006)
    add('hull', foot)                                       # the low plate along the hull's foot

###############
# The ribs: a dark body under a teal face, a pale line down each edge, bolts
###############

HULL_LINE = [(FOOT, 0.0, 1)] + [(*section(s), 1) for s in steps(BY, ARC, R * math.pi / 40)]
ROUND = HULL_LINE + [(EAVE, HIGH, 1), (WALL, SHOULDER, 0.9), (WALL, KNEE, 0.9), (KICK, 0.0, 0.9)]
OVER = HULL_LINE + [(EAVE + 0.012, HIGH, 0.64)]


def rib(z0: float, z1: float, path: list) -> None:
    """One rib from z0 to z1 round a path."""
    mid, h = (z0 + z1) / 2, (z1 - z0) / 2
    if path is ROUND:
        # Thin the crown between the curved spring and sloped return at the ends.
        path = path[:-4] + [(EAVE, HIGH, 0.41)] + path[-3:]
    if path is OVER:
        # Taper the beam toward the inboard wall and clear the lamp on the curve.
        path = path[:-3] + [(x, y, 1.05) for x, y, _ in path[-3:-1]] + [
            (path[-1][0], HIGH, 0.41)]
    add('ribEdge', swept(path, [(-h, -0.004), (-h, PROUD - 0.012), (h, PROUD - 0.012), (h, -0.004)], mid), 25)
    add('rib', swept(path, [(-h + 0.004, PROUD - 0.014), (-h + 0.012, PROUD), (h - 0.012, PROUD), (h - 0.004, PROUD - 0.014)], mid), 25)
    for side in (-1, 1):
        # Narrow dark shoulder visible between the lining and the teal band.
        a, b = sorted((side * (h - 0.005), side * (h - 0.022)))
        add('ribEdge', swept(path, [(a, PROUD - 0.016), (a, PROUD + 0.002), (b, PROUD + 0.002)], mid), 25)
        w = sorted((side * (h - 0.022), side * (h - 0.027)))
        add('ribLight', swept(path, [(w[0], PROUD - 0.01), (w[0], PROUD + 0.003), (w[1], PROUD + 0.003)], mid), 25)


rib(0.0, END_RIB, ROUND)
rib(LONG - END_RIB, LONG, ROUND)
for z in RIBS:
    rib(z - 0.004, z + WIDE + 0.052, OVER)
for z0, z1 in [(0.0, END_RIB), (LONG - END_RIB, LONG)] + [(z, z + WIDE) for z in RIBS]:
    for z in (z0 + 0.127, z1 - 0.140):
        for y in (0.10, 0.913, 1.779, 2.472):
            studded(z, y, 0.021, PROUD, 'rib')

###############
# The inboard wall: panel groups between plain teal piers, unbroken along the hall
###############

LOWER, UPPER = Vector((WALL - KICK, KNEE, 0)), Vector((EAVE - WALL, HIGH - SHOULDER, 0))
FACES = [((KICK, 0, 0), LOWER), ((WALL, KNEE, 0), Vector((0, SHOULDER - KNEE, 0))), ((WALL, SHOULDER, 0), UPPER)]


def pier(a: float, b: float) -> None:
    """A plain teal stretch of the wall."""
    for at, v in FACES:
        add('pier', stood(framed(rect(a, 0, b, v.length), []), at, ALONG, v))


def trim(loop: list, at: tuple, depth: float, node: str = 'hall') -> None:
    """Dark gasket and a narrow raised return round the recessed face."""
    for name, start, end, height in (('ribEdge', -0.013, 0.005, depth + 0.001),
                                     ('rimStep', -0.019, -0.013, depth + 0.0008)):
        bm = bmesh.new()
        rings = [[bm.verts.new((*p, height)) for p in inset(wound(loop), d)] for d in (start, end)]
        bridge(bm, *rings)
        if name == 'rimStep' and depth > 0:
            foot = [bm.verts.new((v.co.x, v.co.y, height - 0.007)) for v in rings[0]]
            bridge(bm, foot, rings[0])
        bm.normal_update()
        add(name, stood(bm, *at), node=node)


def group(ends: tuple, uprights: list, slope: tuple, lines: tuple, vent: tuple) -> None:
    """A framed group: the louvred grille on the lower slope, the upright panels, the sloped panel over them."""
    (foot, low), (knee, tall), (head, up) = FACES
    a, b = ends
    if not a < slope[0] < slope[1] < b:
        raise ValueError(f'Sloped panel {slope} crosses its frame {ends}')
    far = a < 1 or b > LONG - 1
    lip = 0.042 if far else 0.130
    height = 0.488 if far else 0.430
    hole = rect(vent[0], lip, vent[1], lip + height)
    add('frame', stood(framed(rect(a, 0, b, low.length), [eased(hole, 0.05)]), foot, ALONG, low))
    trim(eased(hole, 0.050), (foot, ALONG, low), DEEP)
    # Fix the punched blades into a dark cheek at each end.
    for name, bm in louvre(vent[1] - vent[0] + 0.004, height, 3).items():
        add(name, stood(kit.move(bm, sum(vent) / 2, lip + height / 2), foot, ALONG, low))
    holes = [rect(p, 0.045 if far else 0.133, q, tall.length - (0.042 if far else 0.081)) for p, q in uprights]
    add('frame', stood(framed(rect(a, 0, b, tall.length), [eased(w, 0.012) for w in holes]), knee, ALONG, tall))
    for w in holes:
        trim(eased(w, 0.012), (knee, ALONG, tall), DEEP)
        add('panel', stood(sheet(w), knee, ALONG, tall))
    for y in (0.008, tall.length - 0.010):
        add('ribEdge', stood(framed(rect(a, y - 0.004, b, y + 0.004), [], 0.038, 0.001, 0.027), knee, ALONG, tall))
    w = rect(slope[0], 0.070, slope[1], up.length - (0.070 if far else 0.111))
    add('frame', stood(framed(rect(a, 0, b, up.length), [eased(w, 0.012)]), head, ALONG, up))
    trim(eased(w, 0.012), (head, ALONG, up), DEEP)
    # Draw light spill on the sloping boards in the two bays with tubes.
    sloped = sheet(w)
    add('panelLit' if not far else 'panel', stood(sloped, head, ALONG, up))
    # Light catches the lower ledge under the tall fields.
    ledge = rect(a, 0.014, b, 0.021)
    add('rimStep', stood(framed(ledge, [], 0.039, 0.001, 0.027), knee, ALONG, tall))
    # A dark rail across the top of the three sloping panels.
    for name, h, width in (('ribEdge', 0.043, 0.009), ('rimStep', 0.044, 0.005)):
        y = up.length - (0.070 if far else 0.103)
        edge = rect(slope[0], y - width, slope[1], y) if name == 'ribEdge' else rect(slope[0], y, slope[1], y + width)
        add(name, stood(framed(edge, [], h, 0.001, 0.033), head, ALONG, up))
    for z in lines:
        add('ribEdge', stood(framed(rect(z - 0.006, 0.066, z + 0.006, up.length - (0.070 if far else 0.111)), [], 0.011, 0.002), head, ALONG, up))
        add('seamLight', stood(framed(rect(z + 0.006, 0.066, z + 0.014, up.length - (0.070 if far else 0.111)), [], 0.010, 0.002), head, ALONG, up))


def shifted(item: object, f: object) -> object:
    """Every number along the hall in a group or ceiling, passed through f, a pair kept low end first."""
    if isinstance(item, (int, float)):
        return f(item)
    moved = [shifted(each, f) for each in item]
    return tuple(sorted(moved)) if all(isinstance(each, (int, float)) for each in moved) else moved


def in_bay(i: int, bays: list) -> tuple:
    """Which drawn bay stands for bay i, and how its z is carried there: the last is the first one's mirror."""
    if i == 0:
        return bays[0], lambda z: z
    if i == BAYS - 1:
        return bays[0], lambda z: LONG - z
    return bays[1], lambda z: z + PITCH * (i - 1)


ends = []
for i in range(BAYS):
    drawn, f = in_bay(i, GROUPS)
    parts = shifted(drawn, f)
    ends.append(parts[0])
    group(*parts)
for p, q in zip(ends, ends[1:]):
    pier(p[1], q[0])

###############
# The ceiling: panels between beams, lamp strips in their housings
###############

SKY = ((0, HIGH + 0.04, 0), (0, 0, 1), (-1, 0, 0))          # its own x is the hall's z, its y the hall's -x, and it looks down
for i, (za, zb) in enumerate(SPANS):
    drawn, f = in_bay(i, CEILINGS)
    boards, lamps = drawn[0], drawn[2]
    run, burn = shifted(drawn[1], f), shifted(drawn[3], f)
    tiles = [rect(run[0], -q, run[1], -p) for p, q in boards]
    tubes = []
    for j, (p, q) in enumerate(lamps):
        if p - 0.039 <= CORNER or q + 0.039 >= EAVE:
            raise ValueError('Light must clear the hull lining and sloped wall')
        # The starboard strip extends closer to the transverse web.
        extension = 0.199 if i != 1 and j == 1 else 0.0
        tubes.append(rect(burn[0] - (extension if i == BAYS - 1 else 0),
                          -q, burn[1] + (extension if i == 0 else 0), -p))
    add('beam', stood(framed(rect(za - 0.05, -EAVE, zb + 0.10, -CORNER + 0.02), [eased(w, 0.012) for w in tiles] + tubes, 0.04, 0.008), *SKY))
    # The middle bay carries the thicker three ceiling boards in 30.
    for w in tiles:
        depth = 0.081 if i == 1 else 0.045
        if i == 1:
            add('beam', stood(framed(inset(w, -0.012), [inset(w, 0.012)], depth + 0.01, 0.003, 0.02), *SKY))
            w = inset(w, 0.012)
        add('ceiling', stood(sheet(w, depth), *SKY))
    for w in tubes:
        # Narrow moulded rails along the diffuser.
        for side, sign in ((w[0][1], 1), (w[2][1], -1)):
            ys = sorted((side + sign * 0.009, side + sign * 0.022))
            lip = rect(w[0][0] + 0.026, ys[0], w[2][0] - 0.026, ys[1])
            add('lamp', stood(framed(lip, [], 0.059, 0.002, 0.050), *SKY))
        # Two pressed side rails around the lens with a pale highlight.
        for y in (w[0][1], w[2][1]):
            rail = rect(w[0][0], y - 0.005, w[2][0], y + 0.005)
            add('rimStep', stood(framed(rail, [], 0.058, 0.002, 0.039), *SKY))
        # A pressed flange, black seal, end clips and the diffusing lens.
        add('ribEdge', stood(framed(inset(w, -0.039), [inset(w, -0.024)], 0.046, 0.003, 0.036), *SKY))
        for end in (w[0][0], w[2][0]):
            y0, y1 = w[0][1], w[2][1]
            clip = rect(end - 0.013, y0 - 0.012, end + 0.013, y1 + 0.012)
            add('lampHouse', stood(framed(clip, [], 0.060, 0.003, 0.039), *SKY))
            for y in (y0 + 0.023, y1 - 0.023):
                add('rimStep', stood(button(0.007, 0.004, (end, y, 0.059)), *SKY))
        add('lampHouse', stood(framed(inset(w, -0.028), [w], 0.050, 0.004, 0.03), *SKY))
        # Short dark end seals keep the clips visible beside the diffuser.
        for side, direction in ((w[0][0], 1), (w[2][0], -1)):
            p, q = sorted((side + direction * 0.014, side + direction * 0.026))
            seal = rect(p, w[0][1] + 0.012, q, w[2][1] - 0.012)
            add('ribEdge', stood(framed(seal, [], 0.062, 0.001, 0.045), *SKY))
        # Recess the long diffuser between its narrow rails. The two
        # short lenses hang below their clips and catch the low view.
        face = 0.056
        add('lamp', stood(framed(inset(w, 0.004), [], face, 0.004, 0.02), *SKY))

###############
# The pipes low on the hull
###############

(lx, ly, lr), (ux, uy, ur), turn = PIPES


def pipe_edge(x, y, radius, a, b, outline=None):
    # Ink and highlight carried round the crown.
    bands = [('ribEdge', 1.31, 0.24), ('rimStep', 0.81, 0.26)]
    if outline is not None:
        bands = [('ribEdge', outline, 0.092)]
    for material, angle, width in bands:
        band = bmesh.new()
        verts = [band.verts.new((x + (radius + 0.0015) * math.cos(t),
                                y + (radius + 0.0015) * math.sin(t), z))
                 for t, z in ((angle, a), (angle + width, a), (angle + width, b), (angle, b))]
        band.faces.new(verts)
        band.normal_update()
        add(material, band)


pipe_edge(lx, ly, lr, 0.08, LONG - 0.08)
pipe_edge(ux, uy, ur, 0.08, turn - 2.2 * ur)
pipe_edge(ux, uy, ur, LONG - turn + 2.2 * ur, LONG - 0.08)
# Ink the visible silhouettes from above and across the two pipe runs.
for angle in (1.07, -0.72, -1.18):
    pipe_edge(lx, ly, lr, 0.08, LONG - 0.08, angle)
    for start, stop in ((0.08, turn - 2.2 * ur), (LONG - turn + 2.2 * ur, LONG - 0.08)):
        pipe_edge(ux, uy, ur, start, stop, angle)

# A drawn shadow along the underside of the lower run.
stripe = bmesh.new()
rows = [[stripe.verts.new((lx + (lr + 0.0015) * math.cos(t), ly + (lr + 0.0015) * math.sin(t), z))
         for z in (0.08, LONG - 0.08)] for t in (-1.64, -1.39, -1.19, -1.01)]
for first, second in zip(rows, rows[1:]):
    stripe.faces.new((first[0], second[0], second[1], first[1]))
stripe.normal_update()
add('ribEdge', stripe)
add('pipe', kit.cylinder(lr, LONG - 0.08, at=(lx, ly, LONG / 2), axis='z', segments=28, bevel=0.002), 50)
for f in (lambda z: z, lambda z: LONG - z):
    anchor = 2.261
    # A tangent circular bend avoids twisting the surface on the long span.
    bend = 1.52 * ur
    path = [(ux, uy, f(0.04))]
    for i in range(9):
        t = math.pi * i / 16
        path.append((ux, uy - bend * (1 - math.cos(t)), f(turn - bend + bend * math.sin(t))))
    path.append((ux, ly + lr - 0.008, f(turn)))
    add('pipe', kit.tube(path, ur, 28, 1), 50)
    # Split yoke and two retaining pins on the top elbow.
    for offset in (-0.026, 0.026):
        add('ribEdge', kit.box(0.013, 0.046, 0.014,
                              at=(ux + ur - 0.003, ly + lr + 0.027, f(turn + offset))))
        add('rimStep', button(0.008, 0.005, (ux + ur + 0.003, ly + lr + 0.027, f(turn + offset)), 'x'))
    for x, y, r in ((lx, ly, lr), (ux, uy, ur)):            # where they go into the end wall
        base = kit.lathe([(r * 1.59, -0.014), (r * 1.59, 0.009), (r * 1.48, 0.011)], 28)
        seat = kit.lathe([(r * 1.50, 0), (r * 1.50, 0.030), (r * 1.41, 0.040), (r - 0.001, 0.040)], 28)
        for name, socket in [('ribEdge', base), ('pipe', seat)]:
            add(name, kit.move(kit.turn(socket, 'x', 90 if f(0) == 0 else -90), x, y, f(0.045)), 45)
        for z in (0.754, anchor):
            # Open annular sections follow the pipe instead of overlapping capped drums.
            for side in (-1, 1):
                profile = [(r - 0.001, -0.027), (r * 1.11, -0.024), (r * 1.11, -0.004)]
                sleeve = kit.turn(kit.lathe(profile, 24), 'x', 90 * side)
                add('pipe', kit.move(sleeve, x, y, f(z)), 45)
            band = kit.lathe([(r * 1.12, -0.006), (r * 1.12, 0.006)], 24)
            add('ribEdge', kit.move(kit.turn(band, 'x', 90), x, y, f(z)), 45)
            add('rimStep', kit.box(0.018, 0.036, 0.055, at=(x + r * 1.1, y, f(z)), bevel=0.003))
            add('ribEdge', button(0.012, 0.006, (x + r * 1.1 + 0.008, y, f(z)), 'x'))
            # Only the end anchors use the hull. The other tabs tie the pipes together.
            if z < 1:
                add('rimStep', kit.box(x - r, 0.031, 0.041, at=((x - r) / 2, y - 0.036, f(z))))
                add('pipe', kit.box(0.068, 0.094, 0.080, at=(0.043, y - 0.036, f(z)), bevel=0.004))
    add('rimStep', kit.box(0.027, uy - ly, 0.043, at=(ux, (uy + ly) / 2, f(anchor)), bevel=0.003))
    add('pipe', kit.cylinder(ur * 1.25, 0.05, at=(ux, ly + lr + 0.01, f(turn)), segments=24, bevel=0.006), 50)
    add('ribEdge', kit.cylinder(0.042, 0.012, at=(lx + lr + 0.073, ly + 0.037, f(3.389)), axis='x', segments=24, bevel=0.003), 50)
    # A short socket couples the valve spindle to the rolled collar.
    add('ribEdge', kit.cylinder(0.037, 0.049, at=(lx + lr, ly + 0.037, f(3.389)),
                                axis='x', segments=24, bevel=0.004), 45)
    add('rimStep', button(0.022, 0.006, (lx + lr + 0.078, ly + 0.037, f(3.389)), 'x'))
    # Seat the elbow collar on the straight leg.
    for material, t0, t1, scale in [('ribEdge', -0.012, 0.012, 1.10), ('rimStep', -0.003, 0.005, 1.12)]:
        sleeve = kit.lathe([(ur - 0.001, t0), (ur * scale, t0 + 0.001), (ur * scale, t1 - 0.001), (ur - 0.001, t1)], 24)
        add(material, kit.move(kit.turn(sleeve, 'x', 90), ux, uy, f(turn - bend - 0.014)), 45)
    # A lock ring on the vertical leg of the elbow.
    add('ribEdge', kit.cylinder(ur * 1.28, 0.008, at=(ux, ly + lr + 0.027, f(turn)),
                                segments=24, bevel=0.001), 45)
    for tilt in (45, 135):
        relief = 0.002 if tilt == 45 else 0.0
        back = kit.turn(kit.box(0.027, 0.190, 0.071, bevel=0.003), 'x', tilt)
        add('ribEdge', kit.move(back, lx + lr + 0.043 + relief, ly + 0.037, f(3.389)))                                  # the little valve's cross
        add('pipe', kit.move(kit.turn(kit.box(0.030, 0.172, 0.054, bevel=0.006), 'x', tilt), lx + lr + 0.05 + relief, ly + 0.037, f(3.389)))
    add('pipe', kit.cylinder(0.028, 0.10, at=(lx + lr + 0.03, ly + 0.037, f(3.389)), axis='x', segments=24, bevel=0.006), 50)
for z in [3.389] + [z + WIDE / 2 for z in RIBS] + [z + WIDE + 1.6 for z in RIBS[:-1]] + [LONG - 3.389]:
    on = min((abs(z - r - WIDE / 2) for r in RIBS), default=9) < 0.1
    add('pipe', kit.cylinder(lr * 1.10, 0.07, at=(lx, ly, z), axis='z', segments=24, bevel=0.006), 50)
    # The saddle lands on a pad and has a retaining stud on the aisle side.
    stand = 0.100 if on else 0.0
    add('rimStep', kit.box(0.040, 0.090, 0.102,
                           at=(stand + 0.018, ly - lr - 0.020, z), bevel=0.006))
    add('ribEdge', kit.box(0.044, 0.074, 0.062,
                           at=(lx, ly - lr - 0.018, z), bevel=0.005))
    add('rimStep', button(0.014, 0.006, (lx + 0.021, ly - lr - 0.028, z), 'x'))
    add('ribEdge', kit.box(lx - (0.10 if on else 0), 0.05, 0.05, at=(lx / 2 + (0.05 if on else 0), ly - lr - 0.02, z), bevel=0.005))  # its bracket

###############
# The end walls
###############

ARCH = [section(s) for s in steps(up_to(BY), ARC, R * math.pi / 40)]
SECTION = [(KICK, 0), (WALL, KNEE), (WALL, SHOULDER), (EAVE, HIGH), (EAVE, HIGH + 0.02), (CORNER, HIGH + 0.02)] + list(reversed(ARCH))[1:] + [(FOOT, 0)]
LEFT = [(1.38, 2.42), (1.25, 2.26), (1.03, 1.92), (0.84, 1.48), (0.73, 1.10), (0.68, 0.85), (0.74, 0.85), (0.74, 0.10)]


def end_wall(door: tuple, panes: list, face: float, way: int) -> None:
    """An end wall round its door: gold-brown frames over olive panels. way is 1 if it looks along +z."""
    on = lambda pts: [(way * x, y) for x, y in pts]
    at = ((0, 0, face), (way, 0, 0), (0, 1, 0))
    outline = SECTION + [(door[0], 0), (door[0], door[2]), (door[1], door[2]), (door[1], 0)]
    add('endFrame', stood(framed(on(outline), [eased(on(w), 0.022) for w in panes], 0.045, 0.008), *at))
    for w in panes:
        trim(eased(on(w), 0.022), at, 0.045)
        add('endwall', stood(sheet(on(w), 0.012), *at))


def door_leaf(node: str, door: tuple, face: float, way: int) -> None:
    """A door as still 16 has it: the leaf set back in a dark jamb, a round window in a teal rim, a pale kick plate."""
    x0, x1, high = door
    z = lambda d: face + way * d
    mid = (x0 + x1) / 2 + way * (WINDOW[0] - (DOOR[0] + DOOR[1]) / 2)
    add('door', kit.box(x1 - x0 + 0.04, high + 0.02, 0.04, at=((x0 + x1) / 2, high / 2 + 0.01, z(-0.075)), bevel=0.004), node=node)
    # Stop the shoes above the kick plate. Leave clearance to the fixed track.
    # Sliding edge shoes travel with the aft leaf, inside its recessed track.
    if node == 'door_aft':
        for x in (x0 + 0.067, x1 - 0.067):
            add('jamb', kit.box(0.076, high - 0.430, 0.010,
                               at=(x, high / 2 + 0.204, z(-0.050)), bevel=0.002), node=node)
            add('ribEdge', kit.box(0.010, high - 0.430, 0.007,
                                  at=(x + (0.037 if x < mid else -0.037), high / 2 + 0.204, z(-0.0425))), node=node)
    # Continuous ink return at the head of the track and along the sill.
    for y in (0.011, high - 0.026):
        add('ribEdge', kit.box(x1 - x0 - 0.057, 0.013, 0.028,
                               at=((x0 + x1) / 2, y, z(-0.015)), bevel=0.002))
    # Fine gasket behind the two fixed jambs.
    for x in (x0 + 0.035, x1 - 0.025):
        add('ribEdge', kit.box(0.019, high - 0.04, 0.032, at=(x, high / 2, z(-0.016)), bevel=0.001))
    for x in (x0 + 0.013, x1 - 0.005):
        add('jamb', kit.box(0.035, high, 0.038, at=(x, high / 2, z(-0.0165)), bevel=0.004))
    add('jamb', kit.box(x1 - x0, 0.032, 0.038, at=((x0 + x1) / 2, high - 0.006, z(-0.0165)), bevel=0.004))
    add('jamb', kit.box(x1 - x0 + 0.04, 0.03, 0.11, at=((x0 + x1) / 2, -0.011, z(-0.05)), bevel=0.003))  # the sill
    rim = kit.lathe([(WINDOW[2], 0), (WINDOW[2], 0.018), (WINDOW[2] - 0.012, 0.028), (WINDOW[3] + 0.008, 0.028), (WINDOW[3], 0.012)], 48)
    glass = kit.lathe([(WINDOW[3] + 0.002, 0.012), (0, 0.012)], 48)
    seal = kit.lathe([(WINDOW[2] + 0.010, 0), (WINDOW[2] + 0.010, 0.012), (WINDOW[2] - 0.002, 0.012)], 48)
    inner_seal = kit.lathe([(WINDOW[3] + 0.009, 0.029), (WINDOW[3] - 0.003, 0.029), (WINDOW[3] - 0.003, 0.012)], 48)
    for name, bm in (('ribEdge', inner_seal), ('windowRim', rim), ('windowGlass', glass), ('ribEdge', seal)):
        add(name, kit.move(kit.turn(bm, 'x', 90 * way), mid, WINDOW[1], z(-0.055)), 40, node)
    # Two diagonal bars reflected in the window within its gasket.
    for x, width in ((-0.084, 0.052), (0.025, 0.031)):
        strip = []
        for side, ticks in ((1, range(5)), (-1, reversed(range(5)))):
            u = x + side * width / 2
            h = math.sqrt((WINDOW[3] - 0.002) ** 2 - u ** 2)
            for tick in ticks:
                v = h * (2 * tick / 4 - 1)
                strip.append((way * mid + 0.82 * u - 0.572 * v, WINDOW[1] + 0.572 * u + 0.82 * v))
        sheen = bmesh.new()
        flat(sheen, [wound(strip)], 0.0)
        add('glassLight', stood(sheen, (0, 0, z(-0.042)), (way, 0, 0), (0, 1, 0)), node=node)
    a, b, y0, y1 = KICK_PLATE if way == 1 else (1.92, 3.014, 0.09, 0.407)
    across = b - a
    cx = (x0 + x1) / 2 + way * ((a + b) / 2 - (DOOR[0] + DOOR[1]) / 2)
    add('kickPlate', kit.box(across, y1 - y0, 0.02, at=(cx, (y0 + y1) / 2, z(-0.047)), bevel=0.005), node=node)
    trim(rect(way * cx - across / 2, y0, way * cx + across / 2, y1),
         ((0, 0, z(-0.037)), (way, 0, 0), (0, 1, 0)), 0, node)
    for x in (cx - across / 2 + 0.041, cx + across / 2 - 0.041):
        for y in (y0 + 0.034, y1 - 0.034):
            fastener = stood(button(0.016, 0.006, (way * x, y, -0.038)),
                             (0, 0, face), (way, 0, 0), (0, 1, 0))
            add('ribEdge', fastener, node=node)
            slot = kit.turn(kit.box(0.018, 0.003, 0.002, bevel=0.0005), 'z', 28)
            add('rimStep', kit.move(slot, x, y, z(-0.032)), node=node)


tab, low, high = TAB
end_wall(DOOR, [
    LEFT + [(1.71, 0.10), (1.71, 2.42)],
    [(3.12, 0.10), (4.12, 0.10), (4.12, 2.42), (3.12, 2.42), (3.12, high), (tab, high), (tab, low), (3.12, low)],
    [(4.21, 0.10), (4.98, 0.10), (5.20, 0.56), (5.20, 1.72), (4.70, 2.42), (4.21, 2.42)],
], 0.0, 1)
end_wall(FORE_DOOR, [
    LEFT + [(2.05, 0.10), (2.05, 2.42)], [(2.14, 0.10), (3.20, 0.10), (3.20, 2.42), (2.14, 2.42)], [(4.63, 0.10), (4.98, 0.10), (5.20, 0.56), (5.20, 1.72), (4.84, 2.42), (4.63, 2.42)],
], LONG, -1)
door_leaf('door_aft', DOOR, 0.0, 1)
door_leaf('door_fore', FORE_DOOR, LONG, -1)

a, b, y0, y1 = SWITCH                                       # the switch plate on its gold tab: three red lights and a red bar
add('switch', kit.box(b - a, y1 - y0, 0.03, at=((a + b) / 2, (y0 + y1) / 2, 0.055), bevel=0.006))
trim(eased(rect(a, y0, b, y1), 0.008), ((0, 0, 0), (1, 0, 0), (0, 1, 0)), 0.070)
for k in range(3):
    centre = (a + 0.067, y1 - 0.063 - k * 0.075)
    # A hard white glint at the crown of each red lens.
    add('switch', button(0.0035, 0.0015, (centre[0] - 0.004, centre[1] + 0.005, 0.0825)))
    add('ribEdge', button(0.020, 0.007, (*centre, 0.069)))
    add('red', button(0.013, 0.008, (*centre, 0.075)))
add('ribEdge', kit.box(0.052, 0.205, 0.014, at=(b - 0.055, (y0 + y1) / 2, 0.072), bevel=0.006))
add('red', kit.box(0.034, 0.19, 0.02, at=(b - 0.055, (y0 + y1) / 2, 0.074), bevel=0.008))

# Two countersunk retainers and a hairline down the rocker.
for y in (y0 + 0.021, y1 - 0.021):
    add('ribEdge', button(0.006, 0.002, (a + 0.026, y, 0.069)))
add('switch', kit.box(0.0035, 0.164, 0.002, at=(b - 0.065, (y0 + y1) / 2, 0.084), bevel=0.0007))

a, b, y0, y1 = UNIT                                         # the grey unit low on the left panel: a frame, a recess, a dial with a cross
cx, cy = (a + b) / 2, (y0 + y1) / 2
face = ((0, 0, 0.012), (1, 0, 0), (0, 1, 0))
hole = rect(a + 0.045, y0 + 0.07, b - 0.045, y1 - 0.07)
trim(eased(rect(a, y0, b, y1), 0.04), face, 0.070)
trim(eased(hole, 0.02), face, 0.070)
add('unit', stood(framed(eased(rect(a, y0, b, y1), 0.04), [eased(hole, 0.02)], 0.07, 0.010), *face))
add('grilleDark', stood(sheet(hole, 0.03, 0.02), *face))
add('unit', kit.cylinder(0.085, 0.03, at=(cx, cy, 0.055), axis='z', segments=32, bevel=0.008))
# Rolled dial lip in a black gasket with an raised cross.
for material, radius, depth in [('ribEdge', 0.096, 0.056), ('rimStep', 0.091, 0.061)]:
    ring = kit.lathe([(radius, 0.040), (radius, depth), (0.082, depth)], 32)
    add(material, kit.move(kit.turn(ring, 'x', 90), cx, cy, 0))
add('ribEdge', kit.box(0.009, 0.015, 0.005, at=(cx, cy + 0.084, 0.062), bevel=0.001))
for y in (-0.04, 0.04):
    add('rimStep', kit.box(0.115, 0.006, 0.006, at=(cx, cy + y, 0.071), bevel=0.001))
for w, h in ((0.12, 0.014), (0.014, 0.12)):
    add('ribEdge', kit.box(w, h, 0.013, at=(cx, cy, 0.073 if w > h else 0.075), bevel=0.002))

x0, x1, z0, z1 = VENT                                       # the black slatted vent on the end ribs' ceiling run
for f in (lambda z: z, lambda z: LONG - z):
    add('ribEdge', kit.box(x1 - x0, 0.012, z1 - z0, at=((x0 + x1) / 2, HIGH - 0.104, f((z0 + z1) / 2)), bevel=0.003))
    for k in range(5):
        z = z0 + (z1 - z0) * (k + 0.5) / 5
        add('rimStep', kit.box(x1 - x0 - 0.04, 0.005, 0.006,
                              at=((x0 + x1) / 2, HIGH - 0.128, f(z + 0.016))))
        add('vent', kit.box(x1 - x0 - 0.03, 0.024, 0.058, at=((x0 + x1) / 2, HIGH - 0.115, f(z)), bevel=0.003))

###############
# Written out
###############

tris = sum(model.finish().values())
if tris > BUDGET:
    raise ValueError(f'Hall has {tris} triangles, budget is {BUDGET}')
print('TRIS', tris, 'of', BUDGET, 'LONG', round(LONG, 3))
for ob in model.made.values():                              # the kit's shade is a droid's; a drawn room's is lighter
    data = ob.data.color_attributes['shade'].data
    mesh = ob.data
    for each in data:
        s = min(1.0, 0.830 + 0.170 * (each.color[0] - 0.3) / 0.7)
        each.color = (s, s, s, 1.0)
    # Tint the hull's narrow crescent behind the rolled lip. This lives
    # on the existing shade layer, so the bore and its seat stay clear.
    for poly in mesh.polygons:
        if mesh.materials[poly.material_index].name != 'hull':
            continue
        for index in poly.loop_indices:
            co = mesh.vertices[mesh.loops[index].vertex_index].co
            run = (-co.y - Z0 - PORT + PITCH / 2) % PITCH - PITCH / 2
            r = math.hypot((co.z - PORT_Y) / 0.88, (run + 0.150) / 1.05)
            shadow = max(0.0, min(1.0, (run + 0.25) * 1.9)) * max(0.0, 1 - abs(r - RIM) / 0.103)
            level = data[index].color[0] * (1 - 0.30 * shadow)
            data[index].color = (level, level, level, 1)
    # Soft yellow reflected light reaches the crown of the curved plating.
    for poly in mesh.polygons:
        if mesh.materials[poly.material_index].name not in ('hull', 'hullTop', 'ceiling'):
            continue
        for index in poly.loop_indices:
            co = mesh.vertices[mesh.loops[index].vertex_index].co
            bay_z = min(-co.y - Z0, LONG + co.y + Z0)
            glow = max(0, 1 - abs(bay_z - 1.92) / 1.53) * max(0, min(1, (co.z - 2.04) / 0.56))
            r, g, b, _ = data[index].color
            data[index].color = (r * (1 + 1.32 * glow), g * (1 + 1.31 * glow), b, 1)
    # Carry the mint hue from the strip onto the top edge of the panel.
    for poly in mesh.polygons:
        if mesh.materials[poly.material_index].name != 'panelLit':
            continue
        for index in poly.loop_indices:
            co = mesh.vertices[mesh.loops[index].vertex_index].co
            falloff = max(0.0, min(1.0, (co.z - 2.04) / 0.59))
            cold = (0.68, 0.27, 0.45)
            s = data[index].color[0]
            data[index].color = (*(s * (c + (1 - c) * falloff) for c in cold), 1.0)
    # Bake the change of light between the end bays and the middle span.
    for poly in mesh.polygons:
        name = mesh.materials[poly.material_index].name
        for index in poly.loop_indices:
            co = mesh.vertices[mesh.loops[index].vertex_index].co
            bay = min(-co.y - Z0, LONG + co.y + Z0)
            fade = min(1.0, max(0.0, (bay - 2.8) / 2.5))
            gain = 1.02 - 0.49 * fade
            if name in ('endFrame', 'endwall', 'door', 'kickPlate', 'jamb', 'switch', 'unit', 'windowRim') and co.x - X0 < 2.7:
                gain *= 0.55 + 0.48 * max(0.0, (co.x - X0) / 2.7)
            elif name in ('frame', 'panel', 'pier', 'grille', 'grilleDark', 'panelLit'):
                gain = 0.86 if name in ('pier', 'grille', 'panelLit') else 0.79
            elif name in ('floor', 'floorLight', 'stain', 'seam'):
                wash = min(1.0, max(0.0, (bay - 3.55) / 2.1))
                edge = min(1.0, max(0.0, (2.8 - (co.x - X0)) / 1.8))
                gain = 1.22 - 0.854 * wash - 0.34 * edge * (1.0 - wash)
            elif name in ('hull', 'hullLow', 'hullTop', 'rim', 'rimStep'):
                gain = 1.10 - 0.53 * fade
                if name == 'rim':
                    gain *= 1.02
                # The first port and the panels by the aft wall receive
                # more direct light than the bay behind the great rib.
                if name in ('hull', 'hullLow', 'hullTop'):
                    gain *= 0.39 + 0.61 * min(1.0, max(0.0, (bay - 0.86) / 1.1))
                    gain += 0.44 * min(1.0, max(0.0, (bay - 4.55) / 0.70))
            elif name in ('rib', 'ribLight'):
                gain = 1.24 - 0.26 * fade
            elif name == 'ceiling':
                gain = 0.73
            elif name == 'lamp':
                gain = 1.0
            elif name in ('endwall', 'door', 'kickPlate'):
                gain += 0.025
            r, g, b, _ = data[index].color
            if name in ('hull', 'hullLow', 'hullTop'):
                # Cool fill from the windows on the lower face of the hull.
                shade = min(1.0, max(0.0, (bay - 2.75) / 0.96), max(0.0, (5.2 - bay) / 0.85))
                r *= 1 - 0.20 * shade
                g *= 1 - 0.13 * shade
                b *= 1 + 0.08 * shade
            # Bake broad ink and key-light bands into the cylindrical surfaces.
            # The flat preview and the GLB consume the same per-corner colours.
            facing = poly.normal
            if name == 'pipe':
                gain *= 0.90
                if facing.z < -0.26:
                    gain *= 0.52
                elif facing.z > 0.52:
                    gain *= 1.41
                elif abs(facing.y) > 0.88:
                    gain *= 0.73
            elif name in ('frame', 'endFrame', 'beam', 'jamb', 'lampHouse', 'pier', 'grille'):
                # A two-value painted return on bevels and recessed edges.
                if 0.06 < abs(facing.z) < 0.94:
                    gain *= 1.26 if facing.z > 0 else 0.64
            elif name == 'windowRim':
                gain *= 1.27 if facing.z > 0.22 else 0.86
            elif name == 'rimStep' and co.z > 1.15 and co.x - X0 < 0.95:
                gain *= 1.25
            elif name == 'windowGlass' and co.x - X0 < 0.95:
                gain *= 1.7
            if name == 'vent':
                gain *= 0.5
            if name == 'stain':
                gain *= 2.05
            if name in ('kickPlate', 'windowRim'):
                gain *= 1.38
            if name == 'panelLit':
                # The high corner of the sloping return catches the long lamp.
                spill = max(0.0, min(1.0, (co.z - 2.32) / 0.20))
                g *= 1 + 0.37 * spill
                b *= 1 + 0.15 * spill
            data[index].color = (r * gain, g * gain, b * gain, 1)
model.write(os.path.abspath(OUT))
