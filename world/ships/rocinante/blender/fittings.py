# The Rocinante's fittings: everything fitted to her armour. The three nose booms (stepped,
# collared barrels on faired roots), the hull-camera arrays in the red bow, the six PDC turrets
# on the chamfers, the rail gun on the engineering block, the torpedo tube's mouth, the machinery
# in the flank bays, the handrails in the flank trenches, the belly service hatch, the dorsal
# framed panel and the maze panel, the airlock's collar, leaves and lit chamber, the umbilical
# socket, and the dorsal cargo well's collars, lamps and lid.
# The camera wells are funnels in a fascia 4 cm proud; they reach 7 cm down, to the armour, which
# has no openings under them.
#
# Frame (not the contract's): she stands on her tail. +y NOSE, deck y = 0, +z DORSAL, -x PORT.
# Everything on the armour is placed by measures.facet(face, y, u, off); a fitting's local frame
# is x across the face, y up the ship (toward the nose), z out of the armour.
#
# For the page:
#   - left clean: PORT y 5.64, u 0.5, 0.57 x 0.14 facing -x (the '36-A / AIRLOCK' sign), over
#     the airlock collar's top (5.535);
#   - left clean: the middle of the belly hatch, VENTRAL y 11.56, u 0.5, 0.91 x 1.45 facing -z
#     (the 'SERVICE 04' placard): only the hatch's rim, lamps and hinges are built there;
#   - left clean: PORT and STARBOARD at y 4.3 (badges, the horse) and y 10 to 14 between u 0.29
#     and 0.71 (the name band): the trench rails stay at u 0.13 and 0.21;
#   - nodes: door_fore and door_aft built round their pivots (x -2.35, y 4.35, z +-0.31), each
#     0.085 x 2.09 x 0.614; lock_shut a thin void panel just behind the leaves (x -2.26), the
#     doorway's size; lock_open the chamber (floor top y 3.3, x -2.75 to -1.79, walls |z| 0.635,
#     ceiling y 5.35, back wall x -1.73); cargo_lid round CARGO_HINGE, lying toward -y;
#   - the torpedo tube's mouth at LAUNCHER (VENTRAL y 15.09) is open 0.2 m deep and clear;
#   - the red prong's lamp tip is the hull's highest point, y 19.96.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

PIECES = {}                                                 # (node, paint): [bmesh], joined at the end


def put(node, paint, bm):
    PIECES.setdefault((node, paint), []).append(bm)


# ---- small shapes in a local frame ------------------------------------------------------------

def clipped(w, h, c, cx=0.0, cy=0.0):
    """A rectangle w by h with its corners cut by c, anticlockwise, as (x, y)."""
    a, b = w / 2, h / 2
    pts = [(a - c, -b), (a, -b + c), (a, b - c), (a - c, b), (-a + c, b), (-a, b - c), (-a, -b + c), (-a + c, -b)]
    return [(cx + x, cy + y) for x, y in pts]


def ngon(r, n, cx=0.0, cy=0.0, start=0.0):
    return [(cx + r * math.cos(start + math.tau * k / n), cy + r * math.sin(start + math.tau * k / n)) for k in range(n)]


def prism(outline, z0, z1):
    """A closed slab from an outline (x, y), from z0 to z1 along z."""
    bm = bmesh.new()
    lo = [bm.verts.new((x, y, z0)) for x, y in outline]
    hi = [bm.verts.new((x, y, z1)) for x, y in outline]
    n = len(outline)
    bm.faces.new(list(reversed(lo)))
    bm.faces.new(hi)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def ring(outer, inner, z0, z1, bevel=0.0):
    """A collar: the band between two outlines of as many points, from z0 to z1 along z."""
    bm = bmesh.new()
    lo_o = [bm.verts.new((x, y, z0)) for x, y in outer]
    hi_o = [bm.verts.new((x, y, z1)) for x, y in outer]
    lo_i = [bm.verts.new((x, y, z0)) for x, y in inner]
    hi_i = [bm.verts.new((x, y, z1)) for x, y in inner]
    n = len(outer)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((hi_o[i], hi_o[j], hi_i[j], hi_i[i]))
        bm.faces.new((lo_o[j], lo_o[i], lo_i[i], lo_i[j]))
        bm.faces.new((lo_o[i], lo_o[j], hi_o[j], hi_o[i]))
        bm.faces.new((lo_i[j], lo_i[i], hi_i[i], hi_i[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel > 0:
        kit.bevel(bm, bevel, sharper_than=40.0)
    return bm


def bar(p0, p1, w, h):
    """A plain square-ended bar from p0 to p1 (x, y) in the local plane, w wide, from z 0 to h."""
    a, b = Vector((p0[0], p0[1])), Vector((p1[0], p1[1]))
    d = (b - a).normalized()
    s = Vector((-d.y, d.x)) * w / 2
    a, b = a - d * w / 2, b + d * w / 2
    return prism([tuple(a - s), tuple(b - s), tuple(b + s), tuple(a + s)], -0.005, h)


def hexbolt(x, y, z, r=0.018):
    return prism(ngon(r, 6, x, y), z - 0.01, z + r * 0.7)


def rod(p0, p1, r, sides=8):
    """An unbevelled round rod between two points (world or local), its ends capped."""
    a, b = Vector(p0), Vector(p1)
    bm = prism(ngon(r, sides), 0.0, (b - a).length)
    shipkit.along(kit.turn(bm, 'x', -90), b - a)
    return kit.move(bm, *a)


# ---- sites on the armour ----------------------------------------------------------------------

class Site:
    """A local frame on face at (y, u), off out of the armour; adds shapes built in it."""

    def __init__(self, face, y, u, off, node='body'):
        p = Vector(M.facet(face, y, u, off))
        flat = Vector(M.facet(face, y, u, off + 1.0)) - p
        du = Vector(M.facet(face, y, min(1.0, u + 0.01), off)) - Vector(M.facet(face, y, max(0.0, u - 0.01), off))
        dy = Vector(M.facet(face, y + 0.02, u, off)) - Vector(M.facet(face, y - 0.02, u, off))
        n = dy.cross(du).normalized()
        if n.dot(flat) < 0:
            n = -n
        self.at, self.n, self.node = p, n, node

    def add(self, paint, bm, node=None):
        shipkit.place(bm, self.at, self.n)
        put(node or self.node, paint, bm)


class Plane(Site):
    """A local frame at a world point facing a given normal."""

    def __init__(self, at, normal, node='body'):
        self.at, self.n, self.node = Vector(at), Vector(normal).normalized(), node


# ---- (a) the nose booms -----------------------------------------------------------------------

def prongs():
    for x, z, y0, y1, tip in M.PRONGS:
        out = math.copysign(0.16, x)
        d = Vector((out, y1 - y0, 0.0))
        length = d.length
        tip_len = 0.0 if tip == 'spade' else 0.075
        top = length - tip_len
        a, b = 0.42 * length, 0.70 * length
        profile = [(0.0, 0.0), (0.075, 0.0), (0.075, a), (0.094, a + 0.01),
                   (0.094, a + 0.08), (0.060, a + 0.09), (0.060, b), (0.078, b + 0.01), (0.078, b + 0.07),
                   (0.046, b + 0.08), (0.046, top), (0.0, top)]
        if tip == 'white':
            profile = [(0.0, 0.0), (0.072, 0.0), (0.072, a), (0.090, a + 0.01),
                       (0.090, a + 0.08), (0.052, a + 0.09), (0.052, top), (0.0, top)]
        parts = {'frame': [kit.lathe(profile, 16)], 'edge': [], 'alloy': []}
        for cy in ((0.20 * length, 0.56 * length) if tip != 'white' else (0.22 * length, 0.62 * length)):
            parts['edge'].append(kit.box(0.25, 0.11, 0.16, at=(0.03, cy, 0.0), bevel=0.0))   # square clamp blocks
        parts['alloy'].append(rod((0.135, 0.18 * length, 0.0), (0.135, 0.80 * length, 0.0), 0.016, 6))  # side rail
        if tip == 'spade':
            outline = [(0.0, 0.04), (0.07, 0.0), (0.20, -0.06), (0.22, -0.20), (0.10, -0.38), (0.035, -0.42),
                       (-0.035, -0.42), (-0.10, -0.38), (-0.22, -0.20), (-0.20, -0.06), (-0.07, 0.0)]
            head = kit.extrude(outline, 0.05, bevel=0.008, plane='xy')
            parts['edge'].append(kit.move(head, 0, length - 0.04, 0))
        else:
            lamp = kit.lathe([(0.0, top - 0.01), (0.034, top - 0.01), (0.031, length - 0.02),
                              (0.018, length), (0.0, length)], 10)
            parts['lamp_mark' if tip == 'red' else 'lamp_white'] = [lamp]
        root = Vector((x, y0, z))
        for paint, shapes in parts.items():
            for bm in shapes:
                bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
                put('body', paint, kit.move(shipkit.along(bm, d), *root))
        # the root mount: a clipped-corner block clamped to the bow, stepped, narrowing to the barrel
        mount = kit.turn(prism(clipped(0.46, 0.40, 0.10), -0.40, 0.08), 'x', -90)
        for v in mount.verts:
            if v.co.y > 0.0:
                v.co.x *= 0.72
                v.co.z *= 0.72
        put('body', 'tread', kit.move(mount, *root))
        cap = kit.turn(prism(clipped(0.28, 0.25, 0.06), 0.06, 0.20), 'x', -90)
        put('body', 'frame', kit.move(cap, *root))


# ---- (e) the hull-camera arrays ---------------------------------------------------------------

def cameras():
    for face, y, u in M.CAMERA_ARRAYS:
        s = Site(face, y, u, 0.039)
        sx = 1.30 if face == M.VENTRAL else 1.16
        s.add('frame', prism(clipped(1.04 * sx, 0.72 * 1.40, 0.12), -0.07, 0.0))   # the fascia, 4 cm proud
        wells = []
        for wx, wy, r in ((-0.22, -0.09, 0.15), (0.02, 0.13, 0.16), (0.26, -0.09, 0.14)):
            wx, wy, r = wx * sx, wy * 1.40, r * 1.28 * 1.25
            twist = math.pi / 2 + (-0.24 if wx > 0 else 0.32)
            funnel = ring(ngon(r, 3, wx, wy, twist), ngon(r * 0.38, 3, wx, wy, twist), -0.075, 0.006)
            for v in funnel.verts:                          # the well's walls slope down to a narrow floor
                if v.co.z > 0.0 and (v.co.x - wx) ** 2 + (v.co.y - wy) ** 2 < (r * 0.5) ** 2:
                    v.co.z = -0.068
            s.add('tread', funnel)
            wells.append((wx, wy, r))
        for wx, wy, r in wells:
            s.add('edge', prism(ngon(0.052, 8, wx, wy), -0.075, -0.056))      # the lens's bright rim
            s.add('void', prism(ngon(0.036, 8, wx, wy), -0.070, -0.050))      # the lens
        s.add('lamp_blue', prism(ngon(0.016, 6, wells[2][0] + 0.10, wells[2][1] - 0.16), -0.01, 0.012))


# ---- (d) the PDC turrets ----------------------------------------------------------------------

def pdcs():
    for face, y in M.PDC_MOUNTS:
        s = Site(face, y, 0.5, 0.0)
        s.add('frame', prism(clipped(0.52, 0.62, 0.10), -0.03, 0.05))          # pocket base
        s.add('alloy', prism(ngon(0.23, 16), 0.04, 0.09))                       # slewing ring
        for k in range(4):
            a = math.tau * k / 4 + 0.40
            s.add('edge', prism(ngon(0.013, 4, 0.205 * math.cos(a), 0.205 * math.sin(a)), 0.08, 0.10))
        shroud = prism(ngon(0.19, 8, start=math.pi / 8), 0.08, 0.30)            # faceted shroud
        for v in shroud.verts:
            if v.co.z > 0.2:
                v.co.x *= 0.78
                v.co.y *= 0.70
                v.co.y += 0.03
        s.add('frame', shroud)
        s.add('tread', kit.box(0.10, 0.16, 0.12, at=(0.20, -0.06, 0.18), bevel=0.0))    # ammunition feed box
        s.add('edge', rod((0, 0.10, 0.21), (0, 0.42, 0.21), 0.072, 8))                # barrel sleeve
        for bx in (-0.026, 0.026):
            s.add('void', rod((bx, 0.40, 0.21), (bx, 0.80, 0.21), 0.017, 6))
        s.add('alloy', rod((0, 0.74, 0.21), (0, 0.79, 0.21), 0.062, 8))             # muzzle collar


# ---- (b) the rail gun -------------------------------------------------------------------------

def railgun():
    face, y, u = M.RAIL_GUN
    s = Site(face, y, u, 0.0)
    s.add('frame', prism(clipped(0.56, 0.90, 0.12), -0.03, 0.18))
    s.add('alloy', kit.box(0.34, 0.62, 0.16, at=(0, 0.10, 0.24), bevel=0.02))
    barrel = kit.lathe([(0.0, 0.0), (0.09, 0.0), (0.09, 0.40), (0.07, 0.42), (0.07, 1.45), (0.085, 1.46),
                        (0.085, 1.56), (0.055, 1.57), (0.055, 1.70), (0.0, 1.70)], 16)
    bmesh.ops.recalc_face_normals(barrel, faces=barrel.faces)
    s.add('frame', kit.move(barrel, 0, 0.05, 0.27))
    for ry in (0.62, 0.95, 1.28):
        s.add('edge', kit.box(0.20, 0.035, 0.07, at=(0, ry, 0.27), bevel=0.0))


# ---- (c, h) the belly hatch, the dorsal frame, the maze panel ---------------------------------

def framed(s, w, h, c, rim, depth, lamps=None):
    s.add('frame', ring(clipped(w, h, c), clipped(w - 2 * rim, h - 2 * rim, c * 0.8), -0.03, depth))
    s.add('edge', ring(clipped(w - 2 * rim + 0.02, h - 2 * rim + 0.02, c * 0.8), clipped(w - 2 * rim - 0.04, h - 2 * rim - 0.04, c * 0.75), -0.02, depth * 0.55))
    k = w / 2 - rim / 2
    m = h / 2 - rim / 2
    for bx, by in ((-k, m * 0.5), (-k, -m * 0.5), (k, m * 0.5), (k, -m * 0.5)):
        s.add('alloy', hexbolt(bx, by, depth))
    for lx, ly in lamps or []:
        s.add('lamp_mark', kit.box(0.11, 0.04, 0.03, at=(lx, ly, depth + 0.005), bevel=0.0))


def block_top(face, y, off):
    """The top of the RAISED block under (face, y), or off where there is none: a fitting sits on
    the block's flat top, not buried in it."""
    tops = [proud for faces, y0, y1, u0, u1, proud in M.RAISED if face in faces and y0 <= y <= y1]
    return max(tops + [off])


def panels():
    face, y, u, off = M.BELLY_HATCH
    belly = Site(face, y, u, block_top(face, y, off))         # on the ventral pod's top (0.98), sized to fit it
    framed(belly, 1.50, 1.70, 0.22, 0.12, 0.11, lamps=[(-0.42, -0.69), (0.42, -0.69)])
    for x in (-0.40, 0.40):
        belly.add('alloy', rod((x - 0.11, 0.86, 0.03), (x + 0.11, 0.86, 0.03), 0.035, 8))
    face, y, u, off = M.DORSAL_FRAME
    dorsal = Site(face, y, u, block_top(face, y, off))        # on the dorsal block's top (0.74), sized to fit it
    framed(dorsal, 1.36, 1.40, 0.20, 0.10, 0.096)
    face, y, u, off = M.MAZE
    maze = Site(face, y, u, off)
    maze.add('frame', prism(clipped(1.20, 1.20, 0.06), -0.04, 0.035))
    maze.add('edge', ring(clipped(1.20, 1.20, 0.06), clipped(1.10, 1.10, 0.05), 0.03, 0.06))
    bars = []
    span, step = 0.47, 0.085
    pts = [(span, -span)]
    k = 0
    while span > 0.06:
        x, y = pts[-1]
        dirs = [(-1, 0), (0, 1), (1, 0), (0, -1)][k % 4]
        length = 2 * span if k % 4 < 3 else 2 * span - step
        pts.append((x + dirs[0] * length, y + dirs[1] * length))
        if k % 4 == 3:
            span -= step
        k += 1
    for p0, p1 in zip(pts, pts[1:]):
        bars.append(kit.move(bar(p0, p1, 0.03, 0.02), 0, 0, 0.035))
    maze.add('alloy', kit.join(*bars))


# ---- (f, g) the flank bays and the trench rails -----------------------------------------------

def bays():
    yb, ub, offb = M.BAY_HARDWARE
    for face in (M.PORT, M.STARBOARD):
        s = Site(face, yb, ub, -M.BAY['depth'])                # local z 0 is the bay's floor, 0.29 under the armour
        sg = 1 if face == M.STARBOARD else -1
        s.add('plate', prism(clipped(1.62, 2.02, 0.05), -0.02, 0.03))
        for rx in (-0.72, -0.40, 0.04):                    # back layer: ribs on the closed floor
            s.add('frame', kit.box(0.045, 1.96, 0.06, at=(rx * sg, 0, 0.02), bevel=0.0))
        for ry in (-0.97, 0.97):
            s.add('frame', kit.box(1.60, 0.05, 0.07, at=(0, ry, 0.025), bevel=0.0))
        for ty in (0.70, 0.36):                                 # middle layer: two strapped tanks across the bay
            s.add('alloy', rod((-0.62 * sg, ty, 0.14), (0.52 * sg, ty, 0.14), 0.13, 10))   # top 1 cm under the armour
            for tx in (-0.38, 0.28):
                s.add('edge', rod((tx * sg - 0.022, ty, 0.14), (tx * sg + 0.022, ty, 0.14), 0.146, 8))
        cx = -0.20 * sg                                          # the equipment panel, lower half
        s.add('frame', ring(clipped(0.86, 1.00, 0.08, cx, -0.45), clipped(0.70, 0.84, 0.06, cx, -0.45), 0.02, 0.12))
        s.add('tread', prism(clipped(0.72, 0.86, 0.06, cx, -0.45), 0.02, 0.08))
        s.add('edge', ring(clipped(0.52, 0.32, 0.03, cx, -0.22), clipped(0.46, 0.26, 0.02, cx, -0.22), 0.07, 0.115))
        s.add('void', prism(clipped(0.47, 0.27, 0.02, cx, -0.22), 0.07, 0.085))
        for k in range(4):                                      # louvre slats
            slat = kit.turn(kit.box(0.44, 0.055, 0.012, bevel=0.0), 'x', 35)
            s.add('alloy', kit.move(slat, cx, -0.31 + 0.06 * k, 0.10))
        for yy in (-0.55, -0.67, -0.79):
            s.add('void', kit.box(0.42, 0.035, 0.02, at=(cx, yy, 0.085), bevel=0.0))
        ax = 0.44 * sg                                           # the actuator: sleeve, bright rod, end collars
        s.add('frame', rod((ax, -0.90, 0.12), (ax, -0.35, 0.12), 0.050, 8))
        s.add('edge', rod((ax, -0.35, 0.12), (ax, 0.10, 0.12), 0.022, 8))
        for yy in (-0.92, 0.12):
            s.add('alloy', rod((ax, yy - 0.04, 0.12), (ax, yy + 0.04, 0.12), 0.064, 8))
            s.add('frame', kit.box(0.10, 0.08, 0.12, at=(ax, yy, 0.05), bevel=0.0))
        for k, px in enumerate((0.62, 0.69, 0.76)):              # front layer: pipe runs with clamps
            s.add('edge' if k == 1 else 'alloy', rod((px * sg, -0.98, 0.10 + 0.02 * k), (px * sg, 0.98, 0.10 + 0.02 * k), 0.022, 6))
        for yy in (-0.65, 0.0, 0.65):
            s.add('frame', kit.box(0.24, 0.05, 0.17, at=(0.69 * sg, yy, 0.07), bevel=0.0))
        s.add('alloy', rod((-0.78 * sg, 0.12, 0.22), (0.56 * sg, 0.12, 0.22), 0.02, 6))
        s.add('frame', kit.box(0.05, 0.08, 0.24, at=(-0.20 * sg, 0.12, 0.11), bevel=0.0))
        for yy in (-0.90, 0.92):                                 # two blue lamps in bezels
            s.add('frame', kit.box(0.13, 0.06, 0.05, at=(0.28 * sg, yy, 0.045), bevel=0.0))
            s.add('lamp_blue', kit.box(0.10, 0.034, 0.03, at=(0.28 * sg, yy, 0.07), bevel=0.0))


def rails():
    t = M.TRENCH
    for face in (M.PORT, M.STARBOARD):
        for ya, yb in ((10.79, 12.18), (12.30, 13.61), (13.78, 14.71)):
            for u in (0.13, 0.21):
                put('body', 'edge', rod(M.facet(face, ya, u, -0.03), M.facet(face, yb, u, -0.03), 0.02, 6))
            for y in (ya + 0.04, yb - 0.04):
                s = Site(face, y, 0.17, -t['depth'])
                w = (Vector(M.facet(face, y, 0.21, 0)) - Vector(M.facet(face, y, 0.13, 0))).length
                s.add('frame', kit.box(w + 0.07, 0.045, 0.12, at=(0, 0, 0.06), bevel=0.0))


# ---- (i) the torpedo tube ---------------------------------------------------------------------

def launcher():
    face, y, u, off = M.LAUNCHER
    s = Site(face, y, u, off)
    s.add('frame', ring(clipped(0.70, 0.82, 0.10), clipped(0.50, 0.62, 0.07), -off - 0.03, 0.04))
    s.add('void', prism(clipped(0.52, 0.64, 0.07), -off - 0.03, -0.20))
    for x in (-0.13, 0.13):
        s.add('edge', kit.box(0.03, 0.58, 0.03, at=(x, 0, -0.19), bevel=0.0))
    for bx, by in ((-0.30, 0.0), (0.30, 0.0), (0.0, 0.36), (0.0, -0.36)):
        s.add('alloy', prism(ngon(0.016, 4, bx, by, math.pi / 4), 0.03, 0.052))


# ---- (j) the airlock --------------------------------------------------------------------------

def airlock():
    d = M.DOOR
    yc = (d['y0'] + d['y1']) / 2
    high = d['y1'] - d['y0']
    half = d['half']
    wall = M.SILL[0]
    s = Plane((wall, yc, 0.0), (-1, 0, 0))                  # local x is +z, y up, z out (-x)
    s.add('frame', ring(clipped(half * 2 + 0.27, high + 0.27, 0.24), clipped(half * 2, high, 0.16), -0.03, 0.10))
    s.add('edge', ring(clipped(half * 2 + 0.03, high + 0.03, 0.17), clipped(half * 2 - 0.02, high - 0.02, 0.15), -0.12, 0.12))
    for side in (-1, 1):
        s.add('edge', kit.box(0.075, 1.47, 0.07, at=(side * (half + 0.044), 0.01, 0.09), bevel=0.0))
        for row in (-0.44, -0.24, -0.04, 0.16):
            strip = kit.box(0.069, 0.053, 0.014, at=(0, 0, 0), bevel=0.0)
            kit.turn(strip, 'z', math.degrees(side * 0.28))
            s.add('warning', kit.move(strip, side * (half + 0.056), row, 0.128))
        s.add('lamp_white', kit.box(0.05, 0.33, 0.03, at=(side * (half + 0.03), 0.59, 0.11), bevel=0.0))
        for by in (-0.80, 0.80):
            s.add('alloy', hexbolt(side * (half + 0.105), by, 0.10, 0.014))
        s.add('red', kit.box(0.05, 0.12, 0.05, at=(side * (half + 0.105), -0.22, 0.11), bevel=0.0))
    s.add('lamp_white', kit.box(0.93, 0.057, 0.05, at=(0, high / 2 + 0.03, 0.11), bevel=0.0))
    s.add('tread', kit.box(half * 2 + 0.10, 0.04, 0.30, at=(0, -high / 2 - 0.01, 0.10), bevel=0.006))
    face, y, u = M.SOCKET
    k = Site(face, y, u, 0.016)
    k.add('tread', kit.box(0.18, 0.32, 0.12, at=(0, 0, 0.04), bevel=0.012))
    k.add('lamp_blue', kit.box(0.044, 0.056, 0.024, at=(0, 0.108, 0.105), bevel=0.0))
    for x in (-0.05, 0.05):
        k.add('edge', kit.cylinder(0.032, 0.09, at=(x, -0.03, 0.11), axis='z', segments=10, bevel=0.0))
        k.add('void', kit.cylinder(0.018, 0.02, at=(x, -0.03, 0.15), axis='z', segments=8, bevel=0.0))

    # the leaves, each round its pivot; local frame x is +z, z is -x (out)
    for node, side in (('door_fore', 1), ('door_aft', -1)):
        pivot = Vector((wall + 0.40, yc, side * half / 2))
        p = Plane(pivot, (-1, 0, 0), node)
        w, h, t = 0.614, 2.09, 0.085
        p.add('edge', ring(clipped(w, h, 0.05), clipped(w - 0.10, h - 0.16, 0.04), -t / 2, t / 2))
        p.add('alloy', prism(clipped(w - 0.098, h - 0.158, 0.04), -t / 2 + 0.01, t / 2 - 0.022))
        for j in (-1, 0, 1):
            louvre = kit.box(0.30, 0.03, 0.02, bevel=0.0)
            kit.turn(louvre, 'x', -30)
            p.add('void', kit.move(louvre, -side * 0.03, j * 0.084 + 0.40, t / 2 - 0.02))
        p.add('tread', kit.box(0.11, 0.26, 0.03, at=(-side * 0.12, -0.08, t / 2 - 0.025), bevel=0.0))
        p.add('edge', kit.box(0.035, 0.16, 0.03, at=(-side * 0.12, -0.08, t / 2 - 0.005), bevel=0.0))
        p.add('red', kit.box(0.16, 0.035, 0.03, at=(side * 0.016, -0.68, t / 2 - 0.01), bevel=0.0))
        p.add('frame', kit.box(0.03, h - 0.04, t + 0.01, at=(-side * (w / 2 - 0.012), 0, 0), bevel=0.0))

    # the dark back seen through the joint, just behind the leaves
    put('lock_shut', 'void', kit.box(0.02, high - 0.04, half * 2, at=(wall + 0.49, yc, 0.0), bevel=0.0))

    # the lit chamber behind the leaves
    x0, x1 = wall, -1.79
    put('lock_open', 'tread', kit.box(x1 - x0, 0.10, half * 2 + 0.035, at=((x0 + x1) / 2, d['y0'] - 0.05, 0), bevel=0.0))
    put('lock_open', 'frame', kit.box(0.04, high, half * 2 + 0.06, at=(-1.73 + 0.02, yc, 0), bevel=0.0))
    put('lock_open', 'tread', kit.box(0.027, 0.81, 0.44, at=(-1.73 - 0.012, yc + 0.22, 0), bevel=0.0))
    put('lock_open', 'frame', kit.box(x1 - x0 + 0.06, 0.10, 1.31, at=((x0 + x1) / 2 + 0.03, 5.35 + 0.05, 0), bevel=0.0))
    for side in (-1, 1):
        put('lock_open', 'frame', kit.box(x1 - x0 + 0.06, high, 0.04, at=((x0 + x1) / 2 + 0.03, yc, side * (0.635 + 0.02)), bevel=0.0))
        for rx in (x0 + 0.30, x0 + 0.62):
            put('lock_open', 'edge', kit.box(0.06, high - 0.05, 0.03, at=(rx, yc, side * 0.62), bevel=0.0))
        put('lock_open', 'lamp_blue', kit.box(0.81, 0.029, 0.028, at=(wall + 0.46, d['y0'] + 0.012, side * (half - 0.063)), bevel=0.0))
        put('lock_open', 'lamp_blue', kit.box(0.028, 1.32, 0.031, at=(-1.73 - 0.012, yc, side * 0.47), bevel=0.0))
        for k in range(5):
            put('lock_open', 'lamp_white', kit.box(0.018, 0.008, 0.06, at=(wall + 0.15 + 0.16 * k, d['y0'] + 0.004, side * 0.34), bevel=0.0))


# ---- (k) the cargo well and its lid -----------------------------------------------------------

def cargo():
    c = M.CARGO_HATCH
    x, y, z, w, l, dp = c['x'], c['y'], c['z'], c['width'], c['length'], c['depth']
    s = Plane((x, y, z), (0, 0, 1))                         # local x is -x world, y is +y, z is +z
    s.add('frame', ring(clipped(w + 0.30, l + 0.28, 0.16), clipped(w + 0.02, l + 0.02, 0.10), -0.03, 0.06))
    s.add('edge', ring(clipped(w + 0.12, l + 0.12, 0.12), clipped(w, l, 0.09), -0.06, 0.12))
    for bx in (-1, 1):
        for by in (-0.5, 0.0, 0.5):
            s.add('alloy', prism(ngon(0.016, 4, bx * (w / 2 + 0.085), by * l * 0.8, math.pi / 4), 0.05, 0.072))
    s.add('tread', prism(clipped(w - 0.05, l - 0.08, 0.06), -dp - 0.03, -dp + 0.012))
    for side in (-1, 1):
        edge = side * (w / 2 - 0.09)
        s.add('lamp_blue', kit.box(0.042, l * 0.82, 0.025, at=(edge, 0, -0.23), bevel=0.0))
        s.add('alloy', kit.box(0.14, l * 0.86, 0.18, at=(edge, 0, -0.78), bevel=0.0))
        s.add('edge', kit.box(0.075, l * 0.82, 0.055, at=(edge, 0, -0.50), bevel=0.0))
        for i in range(3):
            at = -0.54 + i * 0.48
            s.add('lamp_blue', kit.move(bar((0.0, at + 0.17), (side * 0.45, at), 0.07, 0.013), 0, 0, -dp + 0.012))
    # the lid, round CARGO_HINGE, lying aft of it
    hx, hy, hz = M.CARGO_HINGE
    lw, ll, lt = 1.30, 1.55, 0.125
    lid = Plane((hx, hy, hz), (0, 0, 1), 'cargo_lid')
    lid.add('plate', prism(clipped(lw, ll, 0.10, 0, -ll / 2), -lt / 2, lt / 2))
    lid.add('frame', ring(clipped(lw - 0.06, ll - 0.06, 0.09, 0, -ll / 2), clipped(lw - 0.20, ll - 0.20, 0.07, 0, -ll / 2), lt / 2 - 0.01, lt / 2 + 0.04))
    for side in (-1, 1):
        lid.add('alloy', kit.cylinder(0.05, lw * 0.22, at=(side * lw * 0.26, 0.0, 0.01), axis='x', segments=12, bevel=0.0))
        lid.add('red', kit.box(0.12, 0.08, 0.04, at=(side * lw * 0.32, -ll + 0.10, lt / 2 + 0.02), bevel=0.0))
        lid.add('edge', kit.box(0.06, ll - 0.36, 0.06, at=(side * 0.50, -ll / 2, -lt / 2 - 0.02), bevel=0.0))


def build(stand):
    PIECES.clear()
    for step in (prongs, cameras, pdcs, railgun, panels, bays, rails, launcher, airlock, cargo):
        step()
    for (node, paint), shapes in PIECES.items():
        bm = kit.join(*shapes)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        stand.add(node, paint, bm)
