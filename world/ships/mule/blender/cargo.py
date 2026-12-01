# The Mule's cargo, in Blender: the six cargo pods hung in two rows of three under the spine, and the
# ground kit left on the berth (the spare pod P7 on its dolly, the power cart and its cable, four
# cones, four chocks). Built in ship coordinates (+z the nose, +y up, the deck at y 0, +x port);
# every number is read from measures.py. Each pod is whole on its own node (pivot: the middle of its
# belly); the ground kit is on ground_dolly, ground_cart and ground_marks.
#
# Each pod is a freight container: four corner posts, top and bottom side rails, end frames, corner
# castings, trapezoid corrugated flanks (11 periods, troughs 2.5 cm behind the crests) and a shallow
# corrugated roof (5 ribs across, crests 1.2 cm under the rails); all structure in the box's rib paint,
# 'steel' only for lock rods, pins, rods and rings. Door leaves are recessed 3 cm inside the end frame.
# P1's forward end is open with its leaves folded back along the flanks and its lit hold behind; P2,
# P5 and P6 show full door ends (leaves, seal, four locking bars with cams and handles, hinges); the
# ends facing another pod carry only the leaves as shallow relief. P2 carries a spreader frame, the
# others hang on four rods from lugs with pins.
#
# For the page:
# - pod flanks: free for the flank picture on the plane 1.35 from the pod's centre line (x = cx +/- 1.35),
#   the whole flank (z = cz +/- 1.85, y 1.5..4.0); no metal stands past 1.34 except P1's folded leaves
#   (x = cx +/- 1.38..1.48, z 2.9..4.2), which lie over the forward part of both its flanks.
# - pod tops: free on y 4.012 over the whole top, except the lugs (x +/-1.0, z +/-1.93 from the pod's
#   middle, up to y 4.14), P1's trunk opening (ship x 0.49..1.15, z 2.0..2.7) and P2's spreader (up to y 4.2).
# - pod ends: flat on z = middle +/- 1.845 (header and sill) in the top 0.5 (y 3.5..4.0) and the bottom 0.25 (y 1.5..1.75);
#   the latch lamp lens sits at the top middle of the forward end (y 3.96, 3 cm proud).
# - P1's hold: floor top y 1.67, liners at ship x 0.48 and 2.82, back wall z 0.65, ceiling y 3.86,
#   strip lamp at ship x 1.65 (lit_port); nothing stands inside measures.ROOMS['p1'].
# - P2: lamp_p2 lenses at each end's top middle (y 3.96); the cables' eyes at x -1.65 +/- 1.0,
#   z 2.35 +/- 1.93, y 4.155 (the eye's middle).
# - P7: its port flank is flat at x 5.535 for 1.7 x 0.5 about (y 1.5, z 10.55) for "P7  SPARE" at x 5.55.
# - the cart's cable ends at measures.PLUG.
import math
import bmesh
from mathutils import Vector
import kit
import shipkit
import measures as M

TAU = math.tau
P = M.POD
HX = P['w'] / 2                                 # 1.3: the flank's skin from the centre line
HZ = P['l'] / 2                                 # 1.85: the ends
RIB = M.POD_RIB                                 # 0.04
OUT = HX + RIB                                  # 1.34: nothing further out on a flank
CREST = OUT - 0.008                             # the corrugation's crests
TROUGH = CREST - 0.025                          # its troughs
POST = 0.17                                     # corner post depth along z
CAST = 0.18                                     # corner casting


# ---------------------------------------------------------------------------------------------
# Small shapes, cheap on purpose: every one a closed solid
# ---------------------------------------------------------------------------------------------
def _close(bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def prism(ring0, ring1):  # two rings of points joined side to side and capped
    bm = bmesh.new()
    a = [bm.verts.new(Vector(p)) for p in ring0]
    b = [bm.verts.new(Vector(p)) for p in ring1]
    n = len(a)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(a)))
    bm.faces.new(b)
    return _close(bm)


def _axes(axis):
    i = 'xyz'.index(axis)
    return i, [k for k in range(3) if k != i]


def box(lo, hi):  # an axis box from corner to corner, 12 triangles
    w, h, d = (hi[k] - lo[k] for k in range(3))
    return kit.box(abs(w), abs(h), abs(d), at=tuple((lo[k] + hi[k]) / 2 for k in range(3)), bevel=0.0)


def bar(lo, hi, axis, ch):  # a box whose four edges along axis are chamfered by ch, 28 triangles
    i, (u, v) = _axes(axis)
    c = [(lo[k] + hi[k]) / 2 for k in range(3)]
    hu, hv = (hi[u] - lo[u]) / 2, (hi[v] - lo[v]) / 2
    ch = min(ch, hu * 0.45, hv * 0.45)
    pts = [(hu, hv - ch), (hu - ch, hv), (-hu + ch, hv), (-hu, hv - ch), (-hu, -hv + ch), (-hu + ch, -hv), (hu - ch, -hv), (hu, -hv + ch)]
    rings = []
    for along in (lo[i], hi[i]):
        ring = []
        for pu, pv in pts:
            p = [0.0, 0.0, 0.0]
            p[i], p[u], p[v] = along, c[u] + pu, c[v] + pv
            ring.append(p)
        rings.append(ring)
    return prism(*rings)


def cbar(lo, hi, axis, cu, cv, ch):  # a box with only its edge at the (cu, cv) corner along axis chamfered, 16 triangles
    lo, hi = [min(lo[k], hi[k]) for k in range(3)], [max(lo[k], hi[k]) for k in range(3)]
    i, (u, v) = _axes(axis)
    c = [(lo[k] + hi[k]) / 2 for k in range(3)]
    hu, hv = (hi[u] - lo[u]) / 2, (hi[v] - lo[v]) / 2
    ch = min(ch, hu * 0.45, hv * 0.45)
    pts = []
    for su, sv in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
        if (su, sv) == (cu, cv):
            pts += [(su * hu, sv * (hv - ch)), (su * (hu - ch), sv * hv)] if su * sv > 0 else [(su * (hu - ch), sv * hv), (su * hu, sv * (hv - ch))]
        else:
            pts.append((su * hu, sv * hv))
    rings = []
    for along in (lo[i], hi[i]):
        ring = []
        for pu, pv in pts:
            p = [0.0, 0.0, 0.0]
            p[i], p[u], p[v] = along, c[u] + pu, c[v] + pv
            ring.append(p)
        rings.append(ring)
    return prism(*rings)


def cyl(p0, p1, r, n=8, r1=None):  # a round bar from p0 to p1 (a frustum given r1)
    a, b = Vector(p0), Vector(p1)
    d = (b - a).normalized()
    s = d.cross(Vector((0, 1, 0)) if abs(d.y) < 0.9 else Vector((1, 0, 0))).normalized()
    t = d.cross(s)
    r1 = r if r1 is None else r1
    ring = lambda c, rr: [c + (s * math.cos(TAU * k / n) + t * math.sin(TAU * k / n)) * rr for k in range(n)]
    return prism(ring(a, r), ring(b, r1))


def torus(c, R, r, axis, n=8, m=4):  # a ring of radius R and bar r round axis
    i, (u, v) = _axes(axis)
    bm = bmesh.new()
    rows = []
    for k in range(n):
        a = TAU * k / n
        row = []
        for j in range(m):
            b = TAU * j / m
            rr = R + r * math.cos(b)
            p = [0.0, 0.0, 0.0]
            p[u], p[v], p[i] = c[u] + rr * math.cos(a), c[v] + rr * math.sin(a), c[i] + r * math.sin(b)
            row.append(bm.verts.new(Vector(p)))
        rows.append(row)
    for k in range(n):
        for j in range(m):
            bm.faces.new((rows[k][j], rows[(k + 1) % n][j], rows[(k + 1) % n][(j + 1) % m], rows[k][(j + 1) % m]))
    return _close(bm)


def corrugation(s, y0, y1, z0, z1, periods):
    """One flank's corrugated sheet at side s (+1 or -1): trapezoid section, crests at CREST, troughs at
    TROUGH; its edges tuck under the rails and posts, so its back is never seen (a skin laid on the core)."""
    pitch = (z1 - z0) / periods
    prof = []
    for k in range(periods):
        a = z0 + k * pitch
        prof += [(a + 0.05 * pitch, TROUGH), (a + 0.15 * pitch, CREST), (a + 0.55 * pitch, CREST), (a + 0.65 * pitch, TROUGH)]
    prof[0] = (z0 - 0.01, TROUGH)
    prof.append((z1 + 0.01, TROUGH))
    bm = bmesh.new()
    lo = [bm.verts.new((s * x, y0, z)) for z, x in prof]
    hi = [bm.verts.new((s * x, y1, z)) for z, x in prof]
    for k in range(len(prof) - 1):
        f = bm.faces.new((lo[k], lo[k + 1], hi[k + 1], hi[k]))
    bm.normal_update()
    if f.normal.x * s < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


def roof_sheet(y1, x0, x1, z0, z1, periods):
    """The roof's shallow corrugation: ribs running across the pod, crests 1.2 cm under the rails'
    tops, troughs 1.6 cm lower; laid on the core, whose top is never seen."""
    yc, yt = y1 - 0.012, y1 - 0.028
    pitch = (z1 - z0) / periods
    prof = []
    for k in range(periods):
        a = z0 + k * pitch
        prof += [(a + 0.1 * pitch, yt), (a + 0.25 * pitch, yc), (a + 0.75 * pitch, yc), (a + 0.9 * pitch, yt)]
    prof[0] = (z0, yt)
    prof[-1] = (z1, yt)
    bm = bmesh.new()
    a = [bm.verts.new((x0, y, z)) for z, y in prof]
    b = [bm.verts.new((x1, y, z)) for z, y in prof]
    for k in range(len(prof) - 1):
        f = bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    bm.normal_update()
    if f.normal.y < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


class Bag:  # pieces gathered per paint, joined into one piece each when handed to the stand
    def __init__(self):
        self.parts = {}

    def put(self, paint, bm):
        self.parts.setdefault(paint, []).append(bm)

    def move(self, x, z):
        for bms in self.parts.values():
            for bm in bms:
                kit.move(bm, x, 0.0, z)

    def give(self, stand, node):
        for paint, bms in self.parts.items():
            stand.add(node, paint, kit.join(*bms))


# ---------------------------------------------------------------------------------------------
# The container: local x and z about its middle, true y
# ---------------------------------------------------------------------------------------------
def leaves(bag, paint, rib, e, y0, y1):
    """A shut end's two leaves, recessed 3 cm inside the end frame (header, sill and posts stand
    at HZ - 0.005, the leaves' faces at HZ - 0.035), between the flat top band and the sill band."""
    for sx in (-1, 1):
        x0, x1 = (0.012, HX - 0.11) if sx > 0 else (-(HX - 0.11), -0.012)
        bag.put(paint, box((x0, y0 - 0.01, e * (HZ - 0.06)), (x1, y1 + 0.01, e * (HZ - 0.035))))
    bag.put(rib, box((-0.014, y0 - 0.01, e * (HZ - 0.06)), (0.014, y1 + 0.01, e * (HZ - 0.022))))  # the centre gasket


def door_end(bag, paint, rib, e, y0, y1, lamp=None):
    """A full door end: two recessed leaves, the centre gasket, four locking bars standing 5 cm
    off the leaves with a cam keeper at each end and a handle, four hinge blades a leaf from the
    leaf's edge onto the corner post."""
    leaves(bag, paint, rib, e, y0, y1)
    zr = e * (HZ + 0.02)                                                                     # the bars' axis
    for x in (-0.85, -0.3, 0.3, 0.85):
        bag.put('steel', cyl((x, y0 + 0.03, zr), (x, y1 - 0.03, zr), 0.022, 6))
        for y in (y0 + 0.05, y1 - 0.05):                                                     # cam keepers
            bag.put(rib, box((x - 0.05, y - 0.045, e * (HZ - 0.045)), (x + 0.05, y + 0.045, e * (HZ + 0.05))))
        hy, hx = y0 + 0.55, x + (-0.22 if x > 0 else 0.22)                                   # the handle, swung in
        bag.put(rib, box((min(x, hx), hy - 0.025, e * (HZ + 0.03)), (max(x, hx), hy + 0.025, e * (HZ + 0.055))))
    for sx in (-1, 1):
        for y in (y0 + 0.1, y0 + 0.6, y1 - 0.6, y1 - 0.1):
            bag.put(rib, box((min(sx * (HX - 0.3), sx * (HX - 0.04)), y - 0.045, e * (HZ - 0.045)), (max(sx * (HX - 0.3), sx * (HX - 0.04)), y + 0.045, e * (HZ + 0.018))))


def frame(bag, paint, rib, y0, y1, ends=(True, True)):
    """Posts, rails, castings, end headers and sills: the container's structure, all in the box's
    own (rib) colour."""
    for sx in (-1, 1):
        for sz in (-1, 1):
            # corner post, its outer edge chamfered, a little inside the castings' outer faces
            bag.put(rib, cbar((sx * (HX - 0.12), y0 + 0.1, sz * (HZ - POST)), (sx * (OUT - 0.006), y1 - 0.1, sz * (HZ - 0.006)), 'y', sx, sz, 0.03))
            for yc in (y0 + CAST / 2, y1 - CAST / 2):
                bag.put(rib, box((sx * (OUT - CAST), yc - CAST / 2, sz * (HZ - CAST)), (sx * OUT, yc + CAST / 2, sz * HZ)))
        # side rails, top (its outer top edge chamfered) and bottom
        bag.put(rib, cbar((sx * (HX - 0.10), y1 - 0.14, -(HZ - 0.1)), (sx * (OUT - 0.006), y1 - 0.006, HZ - 0.1), 'z', sx, 1, 0.03))
        bag.put(rib, box((sx * (HX - 0.10), y0 + 0.006, -(HZ - 0.1)), (sx * (OUT - 0.006), y0 + 0.18, HZ - 0.1)))
    for sz in (-1, 1):
        if ends[(sz + 1) // 2]:
            bag.put(rib, box((-(HX - 0.11), y1 - 0.5, sz * (HZ - 0.07)), (HX - 0.11, y1 - 0.006, sz * (HZ - 0.005))))  # the header: the number's flat band
            bag.put(rib, box((-(HX - 0.11), y0 + 0.006, sz * (HZ - 0.07)), (HX - 0.11, y0 + 0.25, sz * (HZ - 0.005))))  # the sill: the hazard band
    return bag


def container(paint, rib, y0, y1, fwd='shut', aft='shut', periods=11, core=True, spare=False):
    bag = Bag()
    frame(bag, paint, rib, y0, y1, (aft != 'open', fwd != 'open'))
    if core:
        bag.put(rib, box((-HX, y0 + 0.02, -(HZ - 0.05)), (HX, y1 - 0.035, HZ - 0.05)))
        bag.put(paint, roof_sheet(y1, -(HX - 0.09), HX - 0.09, -(HZ - 0.06), HZ - 0.06, 5))
    for s in (-1, 1):
        if spare and s > 0:
            # the spare's port flank: corrugated round a flat placard panel for P7  SPARE
            pass
        bag.put(paint, corrugation(s, y0 + 0.1, y1 - 0.08, -(HZ - POST), HZ - POST, periods))
    for e, kind in ((1, fwd), (-1, aft)):
        lo, hi = y0 + 0.25, y1 - 0.5
        if kind == 'shut':
            leaves(bag, paint, rib, e, lo, hi)
        elif kind == 'door':
            door_end(bag, paint, rib, e, lo, hi)
    return bag


def hangers(bag, rib, y1):
    """Four twist-lock housings on the top's end rails, out over the ends, each with a 6 cm pin
    across it, a latch jaw in hazard on its top and a rod up to the latches at y 4.4."""
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * M.HANG['x'], sz * M.HANG['z']
            bag.put(rib, cbar((x - 0.09, y1 - 0.01, sz * (HZ - 0.2)), (x + 0.09, y1 + 0.13, sz * (HZ + 0.115)), 'x', 1, sz, 0.035))
            bag.put('steel', box((x - 0.12, y1 + 0.035, z - 0.03), (x + 0.12, y1 + 0.095, z + 0.03)))  # the pin, 6 cm
            bag.put('hazard', box((x - 0.065, y1 + 0.12, z - 0.055), (x + 0.065, y1 + 0.19, z + 0.055)))  # the latch jaw
            bag.put('steel', cyl((x, y1 + 0.18, z), (x, M.BEAMS['y0'] + 0.1, z), 0.04, 8))


def tiedowns(bag, rib, s, y0):  # a staple on the bottom rail's face either side of the middle
    for z in (-1.2, 1.2):
        bag.put(rib, box((s * (OUT - 0.03), y0 + 0.07, z - 0.06), (s * (OUT - 0.001), y0 + 0.12, z + 0.06)))


def lamp(bag, paint, e, y1):
    bag.put(paint, box((-0.05, y1 - 0.09, e * (HZ - 0.005)), (0.05, y1 + 0.0 - 0.01 - 0.0, e * (HZ + 0.03))))


# ---------------------------------------------------------------------------------------------
# The six pods
# ---------------------------------------------------------------------------------------------
def p1_hold(bag, paint, rib, y0, y1, side):
    """P1: the open forward end, the leaves folded back, the hold on ROOMS['p1']'s planes."""
    cx = side * P['x']
    room = M.ROOMS['p1']
    xl = room[0][0] - 0.01 - cx                          # liner inner faces (ship x 0.48 and 2.82)
    xr = room[0][1] + 0.01 - cx
    zb = room[2][0] - 0.01 - M.PODS[0][3]               # back wall (ship z 0.65)
    floor_y, ceil_y = room[1][0], room[1][1] + 0.01      # 1.67 and 3.86
    # outer walls: belly, back end
    bag.put(rib, box((-HX, y0 + 0.02, -(HZ - 0.01)), (HX, floor_y - 0.06, HZ - 0.02)))
    bag.put(rib, box((-HX, y0 + 0.02, -(HZ - 0.01)), (HX, y1 - 0.03, zb - 0.1)))
    # liners and back wall, floor, ceiling
    bag.put('liner', box((-HX, floor_y - 0.07, zb - 0.11), (xl, ceil_y + 0.06, HZ - 0.07)))
    bag.put('liner', box((xr, floor_y - 0.07, zb - 0.11), (HX, ceil_y + 0.06, HZ - 0.07)))
    bag.put('liner', box((xl - 0.01, floor_y - 0.05, zb - 0.11), (xr + 0.01, ceil_y + 0.02, zb)))
    bag.put('tread', box((xl - 0.005, floor_y - 0.07, zb - 0.02), (xr + 0.005, floor_y, HZ - 0.02)))
    # ceiling and roof, round the drop trunk's square opening
    tx0, tx1 = M.TRUNK['at'][0] - M.TRUNK['half'][0] - cx, M.TRUNK['at'][0] + M.TRUNK['half'][0] - cx
    tz0, tz1 = M.TRUNK['at'][1] - M.TRUNK['half'][1] - M.PODS[0][3], M.TRUNK['at'][1] + M.TRUNK['half'][1] - M.PODS[0][3]
    for (ya, yb, pnt, xa, xb, za, zb2) in ((ceil_y, ceil_y + 0.05, 'liner', xl - 0.01, xr + 0.01, zb - 0.02, HZ - 0.06),
                                          (ceil_y + 0.05, y1 - 0.012, paint, -(HX - 0.06), HX - 0.06, -(HZ - 0.05), HZ - 0.05)):
        bag.put(pnt, box((xa, ya, za), (tx0, yb, zb2)))
        bag.put(pnt, box((tx1, ya, za), (xb, yb, zb2)))
        bag.put(pnt, box((tx0, ya, za), (tx1, yb, tz0)))
        bag.put(pnt, box((tx0, ya, tz1), (tx1, yb, zb2)))
    # the strip lamp, let into the ceiling down its middle
    bag.put('lit_port', box((-0.07 + 0.25, ceil_y - 0.008, zb + 0.05), (0.07 + 0.25, ceil_y + 0.02, HZ - 0.12)))
    # two sheeted loads with two strap bands each
    for lz in (1.65, 2.8):
        lx, lzl = 2.1 - cx, lz - M.PODS[0][3]
        bag.put('wrap', bar((lx - 0.5, floor_y - 0.005, lzl - 0.55), (lx + 0.5, floor_y + 0.7, lzl + 0.55), 'z', 0.06))
        for dz in (-0.3, 0.3):
            bag.put('hazard', box((lx - 0.51, floor_y - 0.003, lzl + dz - 0.025), (lx + 0.51, floor_y + 0.712, lzl + dz + 0.025)))
    # the forward end frame round the opening: jambs, header, sill
    d0, d1 = M.P1_DOOR['x0'] - cx, M.P1_DOOR['x1'] - cx
    zf0, zf1 = HZ - 0.09, HZ - 0.004
    bag.put(rib, box((-(HX - 0.04), y0 + 0.03, zf0), (d0, y1 - 0.02, zf1)))
    bag.put(rib, box((d1, y0 + 0.03, zf0), (HX - 0.04, y1 - 0.02, zf1)))
    bag.put(rib, bar((d0 - 0.01, M.P1_DOOR['y1'], zf0), (d1 + 0.01, y1 - 0.01, HZ), 'x', 0.02))
    bag.put(rib, bar((d0 - 0.01, y0 + 0.004, zf0), (d1 + 0.01, M.P1_DOOR['y0'], HZ), 'x', 0.02))
    # the two leaves folded back flat along the flanks, 8 cm off the skin, bars out
    ly0, ly1 = M.P1_DOOR['y0'] - 0.03, M.P1_DOOR['y1'] + 0.03
    for s in (-1, 1):
        x0, x1 = s * (HX + 0.08), s * (HX + 0.12)
        za = HZ - 1.3
        bag.put(paint, bar((min(x0, x1), ly0, za), (max(x0, x1), ly1, HZ - 0.02), 'y', 0.012))
        for dz in (1.0, 0.45):
            z = HZ - dz
            bx = s * (HX + 0.155)
            bag.put('steel', cyl((bx, ly0 + 0.03, z), (bx, ly1 - 0.03, z), 0.022, 6))
            for y in (ly0 + 0.07, ly1 - 0.07):
                bag.put(rib, box((min(s * (HX + 0.11), s * (HX + 0.19)), y - 0.035, z - 0.045), (max(s * (HX + 0.11), s * (HX + 0.19)), y + 0.035, z + 0.045)))
        for y in (ly0 + 0.25, ly1 - 0.25):
            bag.put(rib, box((min(s * (OUT - 0.02), s * (HX + 0.13)), y - 0.06, HZ - 0.1), (max(s * (OUT - 0.02), s * (HX + 0.13)), y + 0.06, HZ + 0.01)))


def spreader(bag, y1):
    """P2's spreader frame: two bars along, two across, a lifting eye at each corner; top under 4.2."""
    hz = M.HANG['z']
    for sx in (-1, 1):
        x = sx * M.HANG['x']
        bag.put('hazard', bar((x - 0.05, y1 - 0.012, -1.95), (x + 0.05, y1 + 0.068, 1.95), 'z', 0.012))
    for sz in (-1, 1):
        z = sz * hz
        bag.put('hazard', box((-1.06, y1 + 0.064, z - 0.05), (1.06, y1 + 0.13, z + 0.05)))
        for sx in (-1, 1):
            bag.put('steel', torus((sx * M.HANG['x'], y1 + 0.155, z), 0.03, 0.012, 'z', 5, 3))


def pods(stand):
    tris = {}
    for pid, node, side, z, paint, special in M.PODS:
        rib = paint + '_rib'
        y0, y1 = P['belly'], P['top']
        fwd, aft = 'shut', 'shut'
        if special == 'walked':
            fwd = 'open'
        if special == 'hoist':
            fwd = 'door'
        if pid in ('P5', 'P6'):
            aft = 'door'
        bag = container(paint, rib, y0, y1, fwd, aft, core=(special != 'walked'))
        if special == 'walked':
            p1_hold(bag, paint, rib, y0, y1, side)
        if special == 'hoist':
            spreader(bag, y1)
            lamp(bag, 'lamp_p2', 1, y1)
            lamp(bag, 'lamp_p2', -1, y1)
        else:
            hangers(bag, rib, y1)
            lamp(bag, 'lamp_green', 1, y1)
        tiedowns(bag, rib, side, y0)
        bag.move(side * P['x'], z)
        bag.give(stand, node)


# ---------------------------------------------------------------------------------------------
# The ground kit
# ---------------------------------------------------------------------------------------------
def wheel(bag, c, r, w, n, axis='x'):
    i = 'xyz'.index(axis)
    a = list(c); b = list(c)
    a[i] -= w / 2; b[i] += w / 2
    bag.put('rubber', cyl(a, b, r, n))
    ha = list(c); hb = list(c)
    ha[i] -= w / 2 + 0.012; hb[i] += w / 2 + 0.012
    bag.put('steel', cyl(ha, hb, r * 0.55, 8))


def dolly(stand):
    x0, z0 = M.DOLLY['at']
    hx, hz = M.DOLLY['half']
    deck = M.DOLLY['deck']
    bag = Bag()
    # chassis: two side members, the deck plate, the axles
    for s in (-1, 1):
        bag.put('hazard', box((s * 1.0 - 0.07, 0.26, -hz), (s * 1.0 + 0.07, deck - 0.04, hz)))
    bag.put('hazard', bar((-hx, deck - 0.06, -(hz - 0.05)), (hx, deck, hz - 0.05), 'z', 0.02))
    for sz in (-1, 1):
        az = sz * 1.3
        bag.put('steel', cyl((-hx + 0.02, 0.22, az), (hx - 0.02, 0.22, az), 0.04, 6))
        for sx in (-1, 1):
            wheel(bag, (sx * (hx - 0.1), 0.22, az), 0.22, 0.16, 24)
    # tow bar from the forward end and its T handle (tip at z 13.65 in ship terms)
    tip = 13.65 - z0
    bag.put('hazard', box((-0.04, 0.3, hz - 0.1), (0.04, 0.38, tip - 0.05)))
    bag.put('hazard', cyl((-0.3, 0.34, tip - 0.03), (0.3, 0.34, tip - 0.03), 0.03, 8))
    # the spare pod P7 on it, lashed with two straps
    pod = container('pod_fleet', 'pod_fleet_rib', deck, deck + 2.0, 'shut', 'shut', core=True)
    for paint, bms in pod.parts.items():
        for bm in bms:
            bag.put(paint, bm)
    bag.put('pod_fleet', box((OUT - 0.02, 1.25, -0.85), (OUT - 0.005, 1.75, 0.85)))      # the placard panel for P7  SPARE
    for sz in (-0.9, 0.9):
        bag.put('rubber', box((-(OUT + 0.0), deck + 2.0 - 0.01, sz - 0.03), (OUT, deck + 2.012, sz + 0.03)))
        for s in (-1, 1):
            bag.put('rubber', box((s * (OUT - 0.006) - 0.004, deck - 0.03, sz - 0.03), (s * (OUT - 0.006) + 0.004 * (1 if s < 0 else 0) + 0.0, deck + 2.0, sz + 0.03)))
    bag.move(x0, z0)
    bag.give(stand, 'ground_dolly')


def cart(stand):
    """The ground power unit: a hazard body, the dark engine housing aft on top with a louvred
    side, the cable reel forward of it, a drawbar and T handle forward, four wheels, and the cable
    off the reel, down onto the deck, along it and up to the socket."""
    x0, z0 = M.CART['at']
    hx, hz = M.CART['half']
    top = M.CART['high']
    bag = Bag()
    bag.put('hazard', bar((-hx, 0.15, -hz), (hx, 0.7, hz), 'z', 0.04))                              # the body
    bag.put('dark', bar((-(hx - 0.06), 0.68, -(hz - 0.08)), (hx - 0.06, top, 0.3), 'z', 0.05))      # the engine housing
    # the louvred side, outboard: a dark recess, four slats tilted down across it, a lip above and below
    bag.put('rubber', box((-hx - 0.004, 0.27, -0.7), (-hx + 0.03, 0.6, 0.3)))
    for k in range(4):
        slat = kit.box(0.012, 0.075, 0.98, at=(0, 0, 0), bevel=0.0)
        kit.turn(slat, 'z', 35)
        bag.put('dark', kit.move(slat, -hx - 0.012, 0.31 + 0.08 * k, -0.2))
    for y in (0.255, 0.615):
        bag.put('hazard', box((-hx - 0.03, y - 0.018, -0.72), (-hx + 0.01, y + 0.018, 0.32)))
    for x in (-0.24, 0.24):                                                                          # the cable reel's flanges
        bag.put('dark', cyl((x - 0.02, top - 0.12, 0.62), (x + 0.02, top - 0.12, 0.62), 0.12, 10))
    bag.put('rubber', cyl((-0.23, top - 0.12, 0.62), (0.23, top - 0.12, 0.62), 0.085, 8))           # the drum, wound
    for sz in (-1, 1):
        for sx in (-1, 1):
            wheel(bag, (sx * (hx + 0.02), 0.2, sz * (hz - 0.25)), 0.2, 0.12, 16)
    bag.put('hazard', box((-0.035, 0.24, hz - 0.1), (0.035, 0.3, hz + 0.6)))            # the drawbar
    bag.put('hazard', cyl((-0.2, 0.27, hz + 0.6), (0.2, 0.27, hz + 0.6), 0.025, 6))                  # its T handle
    # the cable: off the reel over the port side, down to the deck, along it and up to the socket
    px, py, pz = M.PLUG
    pts = [(0.0, top - 0.035, 0.62), (hx + 0.05, 0.62, 0.66), (hx + 0.3, 0.16, 0.6), (hx + 0.9, 0.05, 0.3),
           ((px - x0) - 0.3, 0.05, (pz - z0) + 0.9), ((px - x0) - 0.05, 0.9, (pz - z0) + 0.3), (px - x0, py - 0.05, pz - z0)]
    bag.put('rubber', kit.tube(pts, 0.04, segments=5, steps=2))
    bag.move(x0, z0)
    bag.give(stand, 'ground_cart')


def marks(stand):
    bag = Bag()
    for x, z in M.CONES:
        bag.put('hazard', cyl((x, 0.0, z), (x, 0.6, z), 0.14, 16, 0.025))
        bag.put('dark', box((x - 0.165, 0.002, z - 0.165), (x + 0.165, 0.035, z + 0.165)))
    for x, z in M.CHOCKS:
        toward = -1 if z > 0 else 1                          # the slope faces the wheel, back toward the foot
        za, zb = z - 0.16, z + 0.16
        hi_z = zb if toward > 0 else za
        lo_z = za if toward > 0 else zb
        ring0 = [(x - 0.15, 0.002, lo_z), (x - 0.15, 0.002, hi_z), (x - 0.15, 0.16, hi_z)]
        ring1 = [(x + 0.15, p[1], p[2]) for p in ring0]
        bag.put('hazard', prism(ring0, ring1))
    bag.give(stand, 'ground_marks')


def build(stand):
    pods(stand)
    dolly(stand)
    cart(stand)
    marks(stand)
