# The Endurance's ring: the twelve box modules of the wheel, nothing else (the joints between them,
# the engine housings on the plain modules' aft faces and the spoke are other parts).
#
# Frame: every point goes through f = M.module_frame(k): f['at'](u, r, w) is u metres along the ring
# (toward module k + 1), r out from the hub's axis, w fore of the ring's plane, already leaning by
# M.CANT[k]. Each module is built in that (u, r, w) frame and moved onto the wheel at the end; its
# pieces go on node M.MODULE_NODE[k]. A flat face's own coordinates are (a, b, t): on the fore and
# aft faces a is out from the inner end and b along the ring; on the sides a is out from the inner
# end and b fore from the aft edge (measures.py's x, y); t is out of the face.
#
# A module: a closed box with eased edges (2.5 cm), the outer end's fore and aft edges chamfered
# M.RING['chamfer'], the inner end's heel bevel; hairline seams and a few toned panels (seamed(),
# never plated()); on striped modules the double strip of the fore and aft faces as framed bays
# with separate pane tiles; on plain modules a raised hatch outline, two fittings and an edge frame
# on the fore face; on both sides the eight windows as gasketed frames (true wells with glass 6.5 cm
# in on M.GLAZED), the access band of four hinged panels with handles, a grey inset, the coupling
# block at r 6.06; the round inlet on the inner end (not module 0); the outboard plate on
# M.CARDINAL modules; hinges, handle blocks and fastener rows on the low modules 0, 1, 11.
#
# For the page:
# - 'skin' faces left clean for the ribbing bump and the edge wear: fore and aft faces a 0.16..3.45
#   by b -wide/2..wide/2 (facing +-f['z']), the sides (facing +-f['along']), the outer end and
#   its chamfers, the inner end.
# - 'flag' patches: modules 3 and 9, both sides, a 2.90..3.10 by b deep-1.12..deep-1.015, 0.037
#   out of the side (on the band's last panel), facing +-f['along'].
# - 'pane' tiles: 88 a striped module, 0.215 by 0.25, 0.039 proud on the fore and aft faces.
# - 'glass_module': module 3's +along side and module 9's -along side, eight panes each, their face
#   M.WINDOW_INSET (0.065) under the side; the wells' walls in 'reveal', the lips in 'gasket'.
# - Left plain for the joints: each side's patch r 6.3..7.3 by w -0.45..0.45 (the band's two inner
#   panels stop below it). For the engines: the plain modules' aft face, r 6.97..9.17 by u +-1.09.
# - Module 0's inner end: plain and flat at r 5.6 for the spoke's foot (no inlet).
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

RI, RO = M.RING['ri'], M.RING['ro']
CHAMFER = M.RING['chamfer']
HEEL_OUT, HEEL_IN = M.RING['heel']
EASE = 0.08                                                 # the box's eased edges (frame 06: chamfers 8 to 10 cm)
SEAM_W, SEAM_H = 0.007, 0.0025                              # a hairline seam's width and rise
LOW = [0, 1, 11]                                            # the modules that hang lowest: finished to arm's length
NEAR = [0, 1, 2, 10, 11]                                    # the five lowest: two-segment edges, handle blocks and hinges
CORNER = 0.09                                               # a window's corner radius (frame 11)
SHALLOW = 0.025                                             # how far a low module's window sits under the skin
SUNK = {(0, -1), (0, 1), (11, -1)}                          # (module, side) whose windows sit in shallow wells: module 0, and 11's side toward 10
FLAT_A = (0.25, 3.36)                                       # the flat of the fore and aft faces, out from the inner end


def _det(fn):
    o = Vector(fn(0, 0, 0))
    a, b, c = (Vector(fn(1, 0, 0)) - o, Vector(fn(0, 1, 0)) - o, Vector(fn(0, 0, 1)) - o)
    return a.dot(b.cross(c))


class Face:
    """One flat face of a module: map(a, b, t) to the module's (u, r, w)."""

    def __init__(self, name, wide, deep, side=1):
        h, half = deep / 2, wide / 2
        maps = {
            'fore': lambda a, b, t: (b, RI + a, h + t),
            'aft': lambda a, b, t: (b, RI + a, -h - t),
            'side': lambda a, b, t: (side * (half + t), RI + a, -h + b),
            'outer': lambda a, b, t: (b, RO + t, a),
            'inner': lambda a, b, t: (b, RI - t, a),
        }
        self.map = maps[name]
        self.flip = _det(self.map) < 0


def ccw(outline):
    area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(outline, outline[1:] + outline[:1]))
    return list(outline) if area > 0 else list(reversed(outline))


def offset(outline, d):
    """A convex-ish outline (anticlockwise) grown by d (shrunk when d is negative), mitred."""
    n = len(outline)
    normals = []
    for i in range(n):
        p, q = Vector(outline[i]), Vector(outline[(i + 1) % n])
        e = (q - p).normalized()
        normals.append(Vector((e.y, -e.x)))
    out = []
    for i in range(n):
        n0, n1 = normals[i - 1], normals[i]
        m = n0 + n1
        k = d / max(0.35, 1.0 + n0.dot(n1))
        out.append(tuple(Vector(outline[i]) + m * k))
    return out


def rounded(outline, cut, segs=1):
    """Each corner rounded by cut along both edges, segs segments a corner (a quadratic arc)."""
    n = len(outline)
    out = []
    for i in range(n):
        p, a, b = Vector(outline[i]), Vector(outline[i - 1]), Vector(outline[(i + 1) % n])
        ca, cb = min(cut, (a - p).length * 0.4), min(cut, (b - p).length * 0.4)
        pa, pb = p + (a - p).normalized() * ca, p + (b - p).normalized() * cb
        for j in range(segs + 1):
            t = j / segs
            out.append(tuple(pa * (1 - t) ** 2 + p * 2 * t * (1 - t) + pb * t * t))
    return out


def rect(a0, a1, b0, b1):
    return [(a0, b0), (a1, b0), (a1, b1), (a0, b1)]


def circle(ca, cb, r, n):
    return [(ca + r * math.cos(math.tau * i / n), cb + r * math.sin(math.tau * i / n)) for i in range(n)]


class Pieces:
    """A module's pieces, one bmesh a paint, in the module's (u, r, w) frame."""

    def __init__(self):
        self.bms = {}

    def bm(self, paint):
        if paint not in self.bms:
            self.bms[paint] = bmesh.new()
        return self.bms[paint]

    def face(self, bm, verts, flip):
        bm.faces.new(list(reversed(verts)) if flip else verts)

    def loops(self, paint, face, loops, top=True, bottom=False):
        """A solid (or a lip) through loops of (outline, t), each outline anticlockwise in (a, b):
        a band of quads between each pair of loops, the last loop capped facing +t when top, the
        first capped facing -t when bottom."""
        bm = self.bm(paint)
        rings = [[bm.verts.new(face.map(a, b, t)) for a, b in outline] for outline, t in loops]
        for lo, hi in zip(rings, rings[1:]):
            n = len(lo)
            for i in range(n):
                j = (i + 1) % n
                self.face(bm, [lo[i], lo[j], hi[j], hi[i]], face.flip)
        if top:
            self.face(bm, list(rings[-1]), face.flip)
        if bottom:
            self.face(bm, list(reversed(rings[0])), face.flip)

    def slab(self, paint, face, outline, t0, t1, chamfer=0.0, bottom=False):
        outline = ccw(outline)
        if chamfer > 0:
            self.loops(paint, face, [(outline, t0), (outline, t1 - chamfer), (offset(outline, -chamfer), t1)], bottom=bottom)
        else:
            self.loops(paint, face, [(outline, t0), (outline, t1)], bottom=bottom)

    def sheet(self, paint, face, outline, t):
        bm = self.bm(paint)
        self.face(bm, [bm.verts.new(face.map(a, b, t)) for a, b in ccw(outline)], face.flip)

    def ribbon(self, paint, face, p, q, t=SEAM_H, width=SEAM_W):
        p, q = Vector(p), Vector(q)
        e = (q - p).normalized()
        n = Vector((-e.y, e.x)) * width / 2
        self.sheet(paint, face, [tuple(p - n), tuple(q - n), tuple(q + n), tuple(p + n)], t)

    def take(self, paint, shape, face=None):
        """A bmesh built elsewhere: in the module's frame, or in a face's (a, b, t)."""
        if face is not None:
            for v in shape.verts:
                v.co = face.map(*v.co)
            if face.flip:
                bmesh.ops.reverse_faces(shape, faces=shape.faces[:])
        if paint in self.bms:
            kit.join(self.bms[paint], shape)
        else:
            self.bms[paint] = shape


def shell(wide, deep, segs):
    """The box: its section in (w, r), pushed out along u, every edge eased."""
    h = deep / 2
    section = [(-h + HEEL_IN, RI), (-h, RI + HEEL_OUT), (-h, RO - CHAMFER), (-h + CHAMFER, RO),
               (h - CHAMFER, RO), (h, RO - CHAMFER), (h, RI + HEEL_OUT), (h - HEEL_IN, RI)]
    bm = kit.extrude(section, wide, bevel=0.0, plane='zy')
    return kit.bevel(bm, EASE, segments=segs, sharper_than=20.0)


def seams(pc, face, a0, a1, b0, b1, panel, seed, border=True, tones=0.08):
    """Hairline seams on a flat face (seamed() on a plane), toned panels, a border 0.04 in."""
    plane = lambda u, v, off: Vector((u, v, off))
    got = shipkit.seamed(plane, a0, a1, b0, b1, panel_size=panel, width=SEAM_W, height=SEAM_H, seed=seed,
                         stagger=0.0, jitter=0.06, tones=tones)
    pc.take('seam', got['seams'], face)
    pc.take('skin2', got['tones'], face)
    got['rivets'].free()
    if border:
        a0, a1, b0, b1 = a0 + 0.04, a1 - 0.04, b0 + 0.04, b1 - 0.04
        for p, q in (((a0, b0), (a1, b0)), ((a0, b1), (a1, b1)), ((a0, b0 + 0.004), (a0, b1 - 0.004)), ((a1, b0 + 0.004), (a1, b1 - 0.004))):
            pc.ribbon('seam', face, p, q)


def strips(pc, face, low):
    """The double strip: two framed bays standing STRIP proud, 22 pane tiles each, four dark
    squares at the inner end."""
    s = M.STRIP
    a0, a1 = s['x']
    proud = s['proud']
    for side in (-1, 1):
        mid = side * s['off']
        pc.slab('strip', face, rect(a0, a1, mid - s['half'], mid + s['half']), -0.01, proud, chamfer=0.008)
        pa, pb = s['pane']
        for i in range(s['panes']):
            x = s['first'] + i * s['pitch']
            for col in (-1, 1):
                cb = mid + col * 0.137
                pc.sheet('pane', face, rect(x, x + pa, cb - pb / 2, cb + pb / 2), proud + 0.004)
        for col in (-1, 1):
            cb = mid + col * 0.15
            pc.sheet('dark', face, rect(0.325, 0.485, cb - 0.08, cb + 0.08), 0.003)
        if low:                                             # fasteners down the bay's long edges
            for e in (-1, 1):
                bb = mid + e * (s['half'] - 0.018)
                for i in range(4):
                    x = a0 + 0.12 + i * (a1 - a0 - 0.24) / 3
                    pc.sheet('grey', face, rect(x - 0.008, x + 0.008, bb - 0.008, bb + 0.008), proud + 0.002)


def edge_frame(pc, face, wide, width, rise):
    """The plate-edge strip round a fore or aft face, just inside its eased edges (frame 06)."""
    half = wide / 2
    outer = ccw(rect(FLAT_A[0] + 0.01, FLAT_A[1] - 0.01, -half + EASE + 0.01, half - EASE - 0.01))
    inner = offset(outer, -width)
    pc.loops('skin', face, [(outer, -0.01), (offset(outer, -0.008), rise), (offset(inner, 0.008), rise), (inner, -0.01)], top=False)


def plain_face(pc, face, wide):
    """A plain module's fore face: the faint hatch outline and one dark recessed fitting near the
    inner end (frame 01)."""
    hatch = ccw(rect(0.9, 2.6, -0.62, 0.62))
    pc.loops('skin2', face, [(hatch, -0.005), (hatch, 0.012), (offset(hatch, -0.045), 0.012), (offset(hatch, -0.045), -0.005)], top=False)
    fit = ccw(rect(0.42, 0.66, -0.14, 0.14))
    pc.loops('grey', face, [(offset(fit, 0.03), -0.005), (offset(fit, 0.022), 0.014), (fit, 0.014), (offset(fit, -0.01), -0.01)], top=False)
    pc.sheet('dark', face, fit, 0.004)                     # its floor, under the grey rim's crest


def window_outline(outline, segs):
    return ccw(rounded(outline, CORNER, segs) if len(outline) > 3 else rounded(outline, CORNER * 0.6, segs))


def window_frame(pc, face, outline, paint):
    """A far window (10 m and more up): a thin dark frame and the pane nearly flush with the skin."""
    o = window_outline(outline, 1)
    pc.sheet('gasket', face, offset(o, 0.022), 0.002)       # the frame, 2.2 cm round the pane
    pc.sheet(paint, face, o, 0.0045)                        # the pane over it


def window_well(pc, cutters, face, outline, inset=M.WINDOW_INSET, glass='glass_module'):
    """A window in a well cut inset into the side: glass at its floor, a gasket lip; the deep
    (glazed) wells get reveal walls of their own, the shallow ones show the cut's own walls."""
    deep_well = inset > 0.04
    o = window_outline(outline, 1)
    cutter = bmesh.new()
    rings = [[cutter.verts.new(face.map(a, b, t)) for a, b in offset(o, 0.012)] for t in ((-inset - 0.02) if deep_well else (-inset - 0.003), 0.05)]
    n = len(o)
    for i in range(n):
        j = (i + 1) % n
        verts = [rings[0][i], rings[0][j], rings[1][j], rings[1][i]]
        cutter.faces.new(list(reversed(verts)) if face.flip else verts)
    cutter.faces.new(list(reversed(rings[1])) if face.flip else rings[1])
    cutter.faces.new(rings[0] if face.flip else list(reversed(rings[0])))
    cutters.append(cutter)
    if deep_well:
        pc.loops('reveal', face, [(offset(o, 0.012), 0.0), (o, -inset - 0.004)], top=False)   # the well's walls, narrowing to the glass
        pc.sheet(glass, face, offset(o, 0.003), -inset)
        pc.loops('gasket', face, [(offset(o, 0.03), -0.003), (offset(o, 0.006), 0.009), (offset(o, 0.006), -0.006)], top=False)
    else:
        pc.sheet(glass, face, offset(o, 0.011), -inset)     # just over the cut's floor
        pc.loops('gasket', face, [(offset(o, 0.03), -0.003), (offset(o, 0.008), 0.007)], top=False)   # a rubber lip over the cut's edge


def side(pc, cutters, k, s, wide, deep):
    face = Face('side', wide, deep, s)
    glazed = M.GLAZED.get(k) == s
    low = k in LOW
    near = low or glazed
    wells = glazed or (k, s) in SUNK                        # a toned sheet over a well would lid its window
    seams(pc, face, FLAT_A[0], FLAT_A[1], EASE + 0.01, deep - EASE - 0.01, (0.86, deep), seed=k * 7 + (s > 0), border=False,
          tones=0.0 if wells else 0.08)
    for i, w in enumerate(M.side_windows(deep)):
        lit = (k * 5 + i * 3 + (s > 0)) % 7 == 0
        if glazed:
            window_well(pc, cutters, face, w)
        elif (k, s) in SUNK:                                # sunk SHALLOW under the skin where the eye comes nearest
            window_well(pc, cutters, face, w, SHALLOW, 'lit_window' if lit else 'glass')
        else:
            window_frame(pc, face, w, 'lit_window' if lit else 'glass')
    acc = M.ACCESS
    h = deep / 2
    top = deep - M.SIDE_ACCESS
    for i in range(acc['panels']):
        a0 = acc['x'][0] + i * acc['pitch'] + 0.006
        a1 = acc['x'][0] + (i + 1) * acc['pitch'] - 0.006
        b0, b1 = acc['y0'], top
        if a0 < 1.7 and a1 > 0.7:                           # the joint's patch r 6.3..7.3, w -0.45..0.45: kept plain
            b1 = min(b1, h - 0.47)
        p = acc['proud']
        pc.slab('white', face, rect(a0, a1, b0, b1), -0.01, p)   # the panel, in the hull's white (11)
        am, bm_ = (a0 + a1) / 2, (b0 + b1) / 2
        grip = rect(am - 0.03, am + 0.03, bm_ - 0.075, bm_ + 0.075)
        if near or k in NEAR:                               # the raised handle block (11) with its dark slot where the eye comes close
            pc.slab('white', face, grip, p - 0.004, p + 0.03)
            pc.sheet('dark', face, rect(am - 0.012, am + 0.012, bm_ - 0.045, bm_ + 0.045), p + 0.0305)
        else:                                               # a dark grip further up
            pc.sheet('dark', face, grip, p + 0.002)
        if low:                                             # two round bolts and two hinge tabs on the lowest
            for e in (-1, 1):
                pc.sheet('grey', face, circle(am, bm_ + e * 0.2, 0.016, 6), p + 0.002)
                ha = am + e * (a1 - a0) * 0.32             # a hinge tab astride the panel's top edge
                pc.slab('grey', face, rect(ha - 0.03, ha + 0.03, b1 - 0.035, b1 + 0.025), p - 0.006, p + 0.016)
        if k == 0:
            for bb in (b0 + 0.03,):                         # fasteners along its lower edge
                for f in range(3):
                    x = a0 + 0.09 + f * (a1 - a0 - 0.18) / 3
                    pc.sheet('grey', face, rect(x - 0.008, x + 0.008, bb - 0.008, bb + 0.008), p + 0.002)
    pc.sheet('grey', face, rect(0.24, 0.62, deep - 0.6, deep - 0.22), 0.002)                       # the grey inset at the inner end
    pc.slab('grey', face, rect(0.22, 0.70, h - 0.29, h + 0.29), -0.01, 0.05)                       # the coupling block, r 6.06
    if k in M.FLAGGED:
        pc.sheet('flag', face, rect(2.90, 3.10, deep - 1.12, deep - 1.015), acc['proud'] + 0.002)
    if glazed:                                              # the couplings under the band (11)
        for i in range(4):
            pc.slab('grey', face, circle(1.63 + i * 0.135, 0.12, 0.047, 10), -0.01, 0.06)


def module(k):
    wide, deep = M.module_size(k)
    h = deep / 2
    plain = k in M.PLAIN
    low = k in LOW
    pc = Pieces()
    body = shell(wide, deep, 1)
    cutters = []
    for s in (-1, 1):
        side(pc, cutters, k, s, wide, deep)
    if cutters:
        body = kit.carve(body, kit.join(*cutters))
    for name in ('fore', 'aft'):
        face = Face(name, wide, deep)
        seams(pc, face, FLAT_A[0] + 0.07, FLAT_A[1] - 0.07, -wide / 2 + EASE + 0.08, wide / 2 - EASE - 0.08, (0.86, wide / 2), seed=k * 13 + (name == 'fore'), border=False)
        if not (plain and name == 'aft'):                   # the plain aft face stays flat for the engine housing
            edge_frame(pc, face, wide, 0.06 if plain else 0.05, 0.02 if plain else 0.014)
        if not plain:
            strips(pc, face, low)
        elif name == 'fore':
            plain_face(pc, face, wide)
    outer = Face('outer', wide, deep)
    pc.ribbon('seam', outer, (-h + CHAMFER + 0.02, 0.0), (h - CHAMFER - 0.02, 0.0))
    if k in M.CARDINAL:
        pc.slab('grey', outer, rect(-0.13, 0.31, 0.20, 0.80), -0.01, 0.10, chamfer=0.015)
    inner = Face('inner', wide, deep)
    if k != M.SPOKE['module']:
        pc.slab('grey', inner, circle(0.0, 0.0, 0.33, 16), -0.01, 0.035)
        pc.sheet('dark', inner, circle(0.0, 0.0, 0.2, 16), 0.037)
    pc.take('skin', body)
    return pc


def build(stand):
    for k in range(12):
        f = M.module_frame(k)
        at = f['at']
        flip = _det(at) < 0
        pc = module(k)
        for paint, bm in pc.bms.items():
            for v in bm.verts:
                v.co = at(*v.co)
            if flip:
                bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
            stand.add(M.MODULE_NODE[k], paint, bm)
