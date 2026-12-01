# The Millennium Falcon's rim: the band round the saucer's edge between the upper and lower plate
# lips, built for world/ships/falcon/blender (build.py). A back wall at radius TRENCH and on it a
# run of upright frames with a different bay of machinery between each two (stacked boxes, tanks
# lying along the rim, ribbed blocks, open dark gaps with pipes, grilles, valve stacks), manifolds
# along several bays, hoses and bolts; a bulkhead plate wherever the trench stops (the mandibles,
# the cockpit tube, the fairings, the drive); the two docking rings in faceted fairings, each a
# deep port with a collar, arms and a coupling plate; the two box fairings; the sublight drive's
# grille along the stern (a dark slot of upright heat vanes between two manifolds); floodlamps under
# the lower lip and a row of red markers low on the starboard flank. Everything on node 'hull'.
#
# Frame: measures.py's: metres, +z the nose, +y up, deck y = 0, +x port. A bearing is the angle
# round the saucer's centre (0, ZC), 0 at the nose, growing toward port. at(a, r, y, s) is the point
# at bearing a, radius r, height y, s metres round toward the across of M.rim_frame(a).
#
# For the page:
# - the docking rings' axes: bearings M.DOCK, centre (+-RIM, MID, ZC) seen from outside; the collar's
#   mouth face at radius M.DOCK_MOUTH (9.77), the coupling plate's face at radius 9.32, radius 0.3.
# - the box fairings' front faces: flat, square to the radius at bearings M.BOXES, radius RIM + 0.10,
#   1.2 wide by 0.25 high free above their grille (middle y MID + 0.42): room for a stencil.
# - the docking fairings' upper faces: flat, sloping onto the deck either side of the ring at
#   bearings M.DOCK +- 0.09, about 0.5 by 0.6, facing up and out.
# - the drive's slot: bearings pi +- DRIVE_HALF, y MID +- DRIVE_HIGH / 2, vanes' outer edges at
#   radius 9.53, the dark back ('dark', for the burn to light) at 9.22: the lit band (BURN_R) stays
#   outside all of it.
# - the floodlamps: lens faces 0.4 by 0.32, about y 1.9 facing down, at the bearings LAMPS gives, radius 9.30.
import math
import random

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M
import trim

PI = math.pi
SEED = 1300
LO, HI = M.MID - M.BAND, M.MID + M.BAND                                       # the groove between the lips
HATCH = M.GROOVE + 0.03                                                       # the docking port's floor: deep, just proud of the groove
COLLAR = 0.085                                                                # the docking collar's section radius (0.17 across)
ARMS = 8                                                                      # the docking port's arms
FRONT = M.RIM - 0.03                                                          # machinery stops here, under the lips
DEEP = FRONT - M.TRENCH                                                       # 0.25: the room in front of the wall
RUNS = [(M.JAW_BEARING, M.DOCK[0] - M.DOCK_CUT),                              # port: mandible to docking ring
        (M.DOCK[0] + M.DOCK_CUT, PI - M.DRIVE_HALF),                          # port: docking ring to drive
        (PI + M.DRIVE_HALF, M.TAU + M.DOCK[1] - M.DOCK_CUT),                  # starboard: drive to docking ring
        (M.TAU + M.DOCK[1] + M.DOCK_CUT, M.TAU + M.TUBE_BEARING[0]),          # starboard: docking ring to tube
        (M.TAU + M.TUBE_BEARING[1], M.TAU - M.JAW_BEARING)]                   # starboard: tube to mandible
BOX_HALF = 0.7 / M.TRENCH                                                     # the box fairings' half width as a bearing


def out(a):
    return Vector((math.sin(a), 0.0, math.cos(a)))


def at(a, r, y, s=0.0):
    """The point at bearing a, radius r, height y, s metres along the rim's across at a."""
    return Vector((r * math.sin(a) + s * math.cos(a), y, M.ZC + r * math.cos(a) - s * math.sin(a)))


def sector(profile, a0, a1, step=0.06):
    """A closed solid: the (radius, y) polygon profile (convex) swept round the saucer from a0 to a1."""
    n = max(1, int(math.ceil(abs(a1 - a0) * 9.4 / 0.9 / step * 0.9)))
    bm = bmesh.new()
    rings = [[bm.verts.new(at(a0 + (a1 - a0) * i / n, r, y)) for r, y in profile] for i in range(n + 1)]
    k = len(profile)
    for p, q in zip(rings, rings[1:]):
        for j in range(k):
            bm.faces.new((p[j], p[(j + 1) % k], q[(j + 1) % k], q[j]))
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bm.calc_volume(signed=True) < 0:                                       # recalc can turn a long thin band inside out
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


def outward(bm):
    """Turns every face of a convex solid away from its middle (recalc fails on blades this thin)."""
    mid = sum((v.co for v in bm.verts), Vector()) / len(bm.verts)
    for f in bm.faces:
        if (f.calc_center_median() - mid).dot(f.normal) < 0:
            f.normal_flip()


def hull_of(points):
    """A closed solid: the convex hull of points."""
    bm = bmesh.new()
    for p in points:
        bm.verts.new(p)
    res = bmesh.ops.convex_hull(bm, input=bm.verts[:])
    bmesh.ops.delete(bm, geom=[g for g in res['geom_interior'] + res['geom_unused']], context='VERTS')
    bmesh.ops.dissolve_limit(bm, angle_limit=0.01, verts=bm.verts[:], edges=bm.edges[:])
    outward(bm)
    return bm


def hexbolt(r=0.018, h=0.03, x=0.0, y=0.0, z=0.0):
    """A hex bolt head in the local frame, standing out along z from z (sunk 5 mm)."""
    return hull_of([Vector((x + r * math.cos(k * math.tau / 6), y + r * math.sin(k * math.tau / 6), z + zz)) for k in range(6) for zz in (-0.005, h)])


class Bin:
    """Pieces gathered by paint, joined and added at the end."""
    def __init__(self):
        self.parts = {}
        self.tris = {}
        self.sect = ''

    def put(self, paint, bm):
        self.tris[self.sect] = self.tris.get(self.sect, 0) + sum(len(f.verts) - 2 for f in bm.faces)
        self.parts.setdefault(paint, []).append(bm)

    def puts(self, paints, shapes):
        for role, bm in shapes.items():
            self.put(paints[role], bm)

    def add(self, stand):
        for paint, bms in self.parts.items():
            stand.add('hull', paint, kit.join(*bms))


def bar(p0, p1, r, normal):
    """A square bar from p0 to p1, one pair of faces square to normal: 12 triangles."""
    d = (Vector(p1) - Vector(p0)).normalized()
    u = Vector(normal).cross(d).normalized() * r
    v = Vector(normal).normalized() * r
    return hull_of([Vector(p) + su * u + sv * v for p in (p0, p1) for su in (-1, 1) for sv in (-1, 1)])


def local(bm, a, r=M.TRENCH, y=M.MID):
    """A shape built in the rim's local frame (x round, y up, z out of the wall) put at bearing a."""
    return shipkit.place(bm, at(a, r, y), out(a), (0, 1, 0))


def cyl(r, h, at=(0, 0, 0), axis='y', segments=6):
    """A plain closed cylinder, no chamfer: 4 triangles a segment."""
    bm = kit.lathe([(0, -h / 2), (r, -h / 2), (r, h / 2), (0, h / 2)], segments)
    if axis == 'x':
        kit.turn(bm, 'z', -90)
    elif axis == 'z':
        kit.turn(bm, 'x', 90)
    return kit.move(bm, *at)


def lbox(w, h, d, x, y, z, bevel=0.0):
    """A box in the local frame by its size and its back face's middle (z its back)."""
    return kit.box(w, h, d, at=(x, y, z + d / 2), bevel=bevel)


# ---------------------------------------------------------------------------------------------
# The trench

def wall(b, a0, a1):
    b.put('machine', sector([(M.GROOVE - 0.03, LO - 0.03), (M.TRENCH, LO - 0.03), (M.TRENCH, HI + 0.03), (M.GROOVE - 0.03, HI + 0.03)], a0, a1, 0.8))


def bulkhead(b, a, facing):
    """A plate closing the trench at bearing a, its face toward facing (+1 port, -1 starboard)."""
    bm = lbox(0.07, 2 * M.BAND + 0.06, M.RIM - 0.02 - M.GROOVE + 0.03, 0, 0, M.GROOVE - 0.03 - M.TRENCH)
    b.put('plate', local(bm, a - facing * 0.035 / M.TRENCH))


def bolt(b, a, x, y, z, r=0.016, paint='metal'):
    """A square bolt head 3 cm across standing 1.5 cm proud of z (sunk 5 mm)."""
    b.put(paint, local(lbox(2 * r, 2 * r, 0.02, x, y, z - 0.005, bevel=0.0), a))


def frame(b, a):
    """An upright frame between two bays: a channel post, its face plate bolted top and bottom."""
    b.put('machine', local(lbox(0.06, 2 * M.BAND + 0.04, 0.2, 0, 0, -0.02), a))
    b.put('plate', local(lbox(0.09, 2 * M.BAND - 0.08, 0.025, 0, 0, 0.175), a))


def box_at(b, a, paint, w, h, d, x, y, z=-0.01, bevel=0.0):
    b.put(paint, local(lbox(w, h, d, x, y, z, bevel=bevel), a))


def u_stack(b, a, x, w, rnd):
    """Small boxes stacked up the wall, each at its own depth."""
    y = -0.6
    while y < 0.52:
        h = min(rnd.uniform(0.2, 0.36), 0.6 - y)
        d = rnd.uniform(0.07, 0.23)
        ww = w * rnd.uniform(0.7, 0.95)
        box_at(b, a, rnd.choice(('machine', 'machine', 'seam', 'plate', 'metal')), ww, h - 0.03, d, x + rnd.uniform(-0.02, 0.02), y + h / 2,
               bevel=0.01 if rnd.random() < 0.1 else 0.0)
        y += h


def u_tanks(b, a, x, w, rnd):
    """Two tanks lying along the rim in straps, a saddle box under them."""
    r = rnd.uniform(0.065, 0.085)
    for y in (0.3, 0.06):
        z = DEEP - r - rnd.uniform(0.01, 0.06)
        b.put(rnd.choice(('metal', 'machine')), local(cyl(r, w - 0.04, at=(x, y, z), axis='x', segments=10), a))
        box_at(b, a, 'seam', 0.025, 2 * r + 0.02, z + r + 0.012, x + 0.3 * w, y)
    b.put('brass', local(cyl(0.03, 0.03, at=(x + w / 2 - 0.01, 0.3, DEEP - r - 0.03), axis='x', segments=6), a))
    box_at(b, a, 'machine', w * 0.9, 0.22, 0.12, x, -0.2)
    box_at(b, a, 'seam', w * 0.6, 0.2, 0.18, x, -0.47)


def u_ribbed(b, a, x, w, rnd):
    """A ribbed cooling block, a junction box over it."""
    y0 = rnd.uniform(-0.2, 0.0)
    h = 0.5
    box_at(b, a, 'machine', w * 0.85, h, 0.08, x, y0)
    n = max(3, int(w / 0.1))
    for i in range(n):
        box_at(b, a, 'seam', 0.018, h - 0.06, 0.1, x - w * 0.36 + w * 0.72 * i / (n - 1), y0, 0.06)
    box_at(b, a, rnd.choice(('plate', 'machine')), w * 0.7, 0.24, 0.16, x, 0.43)


def u_valve(b, a, x, w, rnd):
    """An upright pipe with two flanges and a brass gland, a small box beside it."""
    z = rnd.uniform(0.11, 0.17)
    b.put('metal', local(cyl(0.035, 1.26, at=(x - w * 0.15, 0.0, z), segments=8), a))
    b.put('machine', local(cyl(0.06, 0.035, at=(x - w * 0.15, -0.36, z), segments=8), a))
    b.put('brass', local(cyl(0.05, 0.07, at=(x - w * 0.15, rnd.uniform(-0.1, 0.15), z), segments=8), a))
    box_at(b, a, 'machine', w * 0.35, 0.3, 0.1, x + w * 0.3, rnd.uniform(-0.3, 0.3))


def u_panel(b, a, x, w, rnd):
    """A ribbed service panel on the wall, a header box over it and a pipe dropping across it."""
    box_at(b, a, 'machine', w * 0.9, 0.86, 0.05, x, -0.08)
    for k in range(3):                                                        # horizontal ribs across the panel
        box_at(b, a, 'plate', w * 0.82, 0.035, 0.04, x, -0.35 + 0.25 * k, 0.04)
    box_at(b, a, 'machine', w * 0.8, 0.16, 0.2, x, 0.5)
    b.put('metal', local(cyl(0.025, 1.0, at=(x + rnd.uniform(-0.25, 0.25) * w, -0.05, 0.14), segments=8), a))


def u_vent(b, a, x, w, rnd):
    """A cabinet with a louvred vent in it."""
    yy = rnd.uniform(-0.25, 0.2)
    box_at(b, a, 'machine', w * 0.88, 0.5, 0.1, x, yy)
    box_at(b, a, 'dark', w * 0.6, 0.3, 0.12, x, yy)
    for k in range(3):
        box_at(b, a, 'heat', w * 0.62, 0.02, 0.03, x, yy - 0.09 + 0.09 * k, 0.095)
    box_at(b, a, 'seam', w * 0.7, 0.18, 0.2, x, yy - 0.36 if yy > 0 else yy + 0.38)


def u_junction(b, a, x, w, rnd):
    """Two boxes, a hose looping from the upper to the lower."""
    box_at(b, a, 'plate', w * 0.7, 0.2, 0.13, x, 0.36)
    box_at(b, a, 'machine', w * 0.8, 0.26, 0.16, x, -0.34)
    box_at(b, a, 'seam', w * 0.5, 0.18, 0.08, x, 0.02)
    b.put('hose', local(kit.tube([Vector((x - w * 0.25, 0.26, 0.15)), Vector((x - w * 0.05, -0.02, 0.21)), Vector((x + w * 0.25, -0.21, 0.17))], 0.018, segments=5, steps=1), a))


UNITS = [u_stack, u_tanks, u_ribbed, u_valve, u_panel, u_vent, u_junction, u_stack, u_panel, u_stack]


def trench(b, rnd):
    bays = 0
    for a0, a1 in RUNS:
        if (a1 - a0) * M.TRENCH < 0.6:                                        # too short for a bay: one plate fills it
            bm = sector([(M.GROOVE - 0.03, LO - 0.03), (M.RIM - 0.04, LO - 0.03), (M.RIM - 0.04, HI + 0.03), (M.GROOVE - 0.03, HI + 0.03)], a0, a1, 1.0)
            kit.bevel(bm, 0.012)
            b.put('plate', bm)
            continue
        wall(b, a0, a1)
        bulkhead(b, a0, 1)
        bulkhead(b, a1, -1)
        cuts = [(c - BOX_HALF - 0.01, c + BOX_HALF + 0.01) for c in M.BOXES + tuple(x + M.TAU for x in M.BOXES) if a0 < c < a1]
        spans = []
        lo = a0 + 0.07 / M.TRENCH
        for c0, c1 in cuts:
            spans.append((lo, c0))
            lo = c1
        spans.append((lo, a1 - 0.07 / M.TRENCH))
        last = None
        for s0, s1 in spans:
            n = max(1, round((s1 - s0) * M.TRENCH / 1.5))
            edges = [s0 + (s1 - s0) * i / n for i in range(n + 1)]
            for i in range(n):
                if i:
                    frame(b, edges[i])
                bw = (edges[i + 1] - edges[i]) * M.TRENCH - 0.07                # the bay's width between the posts
                k = max(2, round(bw / 0.8))
                cw = [rnd.uniform(0.7, 1.3) for _ in range(k)]
                cw = [bw * c / sum(cw) for c in cw]
                xx = -bw / 2
                mid = (edges[i] + edges[i + 1]) / 2
                for c in cw:                                                  # columns a third of a bay, each its own kind
                    unit = rnd.choice([u for u in UNITS if u is not last])          # stacks and gaps the commonest, as in the frames
                    last = unit
                    unit(b, mid, xx + c / 2, c - 0.02, rnd)
                    xx += c
                    bays += 1
            for y in rnd.sample((0.47, 0.2, -0.3, -0.52), 1):   # pipes along the bays, over the posts, clamped at each
                y += M.MID
                r = M.TRENCH + rnd.uniform(0.19, 0.21)
                b.put('metal', sector([(r + 0.026 * math.cos(t), y + 0.026 * math.sin(t)) for t in [k * math.tau / 6 for k in range(6)]], s0 + 0.03, s1 - 0.03, 1.6))
                for i in range(1, n):
                    box_at(b, edges[i], 'machine', 0.05, 0.075, 0.07, 0, y - M.MID, r - M.TRENCH - 0.035)
    return bays


# ---------------------------------------------------------------------------------------------
# The docking rings and the box fairings

def ring(profile, a, segs=24, start=0.0):
    """A solid turned about the docking axis at bearing a: profile is (off the axis, out from the centre)."""
    bm = kit.lathe(profile, segs, start=start, closed=True)
    shipkit.along(bm, out(a))
    kit.move(bm, 0, M.MID, M.ZC)
    return bm


def solid(verts, faces):
    """A closed solid from its corners and faces (indices); normals turned outward."""
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in verts]
    for f in faces:
        bm.faces.new([vs[i] for i in f])
    bm.normal_update()
    if bm.calc_volume(signed=True) < 0:                                       # the faces are wound alike: turn them all out at once
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


def prism(pts, lift):
    """A plate: the triangle or polygon pts thickened by lift (a vector)."""
    return hull_of([Vector(p) for p in pts] + [Vector(p) + Vector(lift) for p in pts])


def docking(b, a):
    R = M.DOCK_R
    face = M.RIM + 0.04                                                       # the fairing's face, square to the radius
    half = M.DOCK_CUT * M.TRENCH                                              # its half width where it leaves the trench
    wf, hf = R + 0.3, R + 0.16                                                # half width and height at its face
    rb = M.RIM - 1.3                                                          # where its top and bottom run into the saucer's faces
    hb = M.half_at(rb)
    pts = []
    for s in (-1, 1):                                                         # a wedge: narrow at the ring, top and bottom sloping out to it
        for v in (-1, 1):
            pts += [at(a, face, M.MID + v * hf * 0.5, s * wf), at(a, face, M.MID + v * hf, s * (wf - 0.32)),
                    at(a, M.RIM - 0.35, M.MID + v * (hf + 0.02), s * (half - 0.08)),
                    at(a, rb, M.MID + v * (hb - 0.03), s * (half + 0.1))]
    fair = hull_of(pts)
    cut = cyl(R - 0.03, 1.6, axis='y', segments=24)
    shipkit.along(cut, out(a))
    kit.move(cut, *at(a, M.DOCK_FLOOR + 0.8, M.MID))
    b.put('plate', kit.carve(fair, cut))
    for s in (-1, 1):                                                         # gussets: triangular plates from its sides back over the saucer
        for v in (-1, 1):
            p = [at(a, face - 0.2, M.MID + v * (hf - 0.12), s * (wf - 0.02)),
                 at(a, M.RIM - 0.05, M.MID + v * (M.half_at(M.RIM) - 0.01), s * (half + 0.12)),
                 at(a, M.RIM - 1.7, M.MID + v * (M.half_at(M.RIM - 1.7) - 0.01), s * (half + 0.5))]
            b.put('plate', prism(p, (0, v * 0.035, 0)))
    F = HATCH                                                                 # the port's floor, sunk to just proud of the groove's floor
    b.put('dark', ring([(0, F - 0.03), (R, F - 0.03), (R, F + 0.01), (0, F + 0.01)], a, 16))            # the recess floor
    cr, cm = COLLAR, M.DOCK_MOUTH - COLLAR                                    # the collar: a round section COLLAR in radius, its outer edge at DOCK_MOUTH
    b.put('machine', ring([(R - 0.07, F - 0.02), (R + 0.04, F - 0.02), (R + 0.04, cm - 0.02)], a, 24))  # the port's lining, sloping out to the collar
    b.put('plate', ring([(R + cr * math.cos(t), cm + cr * math.sin(t)) for t in [(k + 0.5) * math.tau / 6 for k in range(6)]], a, 24))
    b.put('seam', ring([(0, F), (0.3, F), (0.3, F + 0.1), (0.24, F + 0.14), (0, F + 0.14)], a, 12))     # the coupling plate
    b.put('metal', ring([(0.2, F + 0.12), (0.31, F + 0.12), (0.31, F + 0.16), (0.2, F + 0.16)], a, 12))  # its bolted flange
    for k in range(8):
        t = k * math.tau / 8
        b.put('metal', local(lbox(0.035, 0.035, 0.03, 0.255 * math.cos(t), 0.255 * math.sin(t), F + 0.15 - M.TRENCH, bevel=0.0), a))
    for k in range(ARMS):                                                     # the arms: from the collar's seat down and in onto the coupling plate
        t = (k + 0.5) * math.tau / ARMS
        c, s_ = math.cos(t), math.sin(t)
        b.put('machine', bar(at(a, M.DOCK_FLOOR - 0.03, M.MID + (R - 0.08) * s_, (R - 0.08) * c), at(a, F + 0.12, M.MID + 0.28 * s_, 0.28 * c), 0.035, out(a)))
    for k in range(4):                                                        # bolts round the fairing's face
        s = (-1, 1)[k % 2] * (wf - 0.08)
        y = (-0.4, 0.4)[k // 2]
        b.put('metal', local(lbox(0.036, 0.036, 0.025, s, y, -0.01, bevel=0.0), a, face))


def box_fairing(b, a, rnd):
    face = M.RIM + 0.10
    half = 0.7
    lo, hi = M.MID - M.BAND - 0.2, M.MID + M.BAND + 0.24
    rb = M.TRENCH - 0.9
    pts = []
    for s in (-1, 1):
        pts += [at(a, face, lo + 0.06, s * half), at(a, face, hi - 0.1, s * half),
                at(a, face - 0.12, lo, s * half), at(a, face - 0.2, hi, s * (half - 0.05)),
                at(a, rb, M.MID - M.half_at(rb) + 0.05, s * half), at(a, rb, M.MID + M.half_at(rb) - 0.03, s * half)]
    b.put('hull', hull_of(pts))
    def on(bm):
        return local(bm, a, face)
    b.put('machine', on(lbox(1.24, 0.6, 0.03, 0, 0.02, -0.015, bevel=0.006)))  # the recessed face panel the units sit on
    for row, (y, hmax) in enumerate(((0.17, 0.24), (-0.15, 0.22))):          # two rows of small units, none over 0.25 high
        x = -0.58
        while x < 0.56:
            w = min(rnd.uniform(0.12, 0.3), 0.58 - x)
            h = rnd.uniform(0.12, hmax)
            d = rnd.uniform(0.03, 0.08)
            b.put(rnd.choice(('plate', 'machine', 'machine', 'hull')), on(lbox(w - 0.025, h, d, x + w / 2, y + rnd.uniform(-0.03, 0.03), 0.0, bevel=0.0)))
            x += w
    b.put('metal', on(kit.tube([Vector((-0.5, -0.32, 0.03)), Vector((-0.1, -0.3, 0.06)), Vector((0.3, -0.31, 0.05)), Vector((0.55, -0.33, 0.03))], 0.022, segments=6, steps=2)))  # a conduit along the foot
    for x in (-0.6, -0.2, 0.2, 0.6):                                            # fasteners along the head
        b.put('brass' if x == 0.2 else 'metal', on(lbox(0.03, 0.03, 0.02, x, 0.36, -0.005, bevel=0.0)))


# ---------------------------------------------------------------------------------------------
# The drive

def vane(a, h):
    """One vane of the grille: a blade whose sharp edge faces out, 2.4 cm thick behind it at mid height (4 triangles)."""
    y0, y1 = M.MID - h - 0.015, M.MID + h + 0.015
    return solid([at(a, M.RIM - 0.07, y0), at(a, M.RIM - 0.07, y1), at(a, M.RIM - 0.24, M.MID, -0.012), at(a, M.RIM - 0.24, M.MID, 0.012)],
                 [(0, 1, 2), (1, 0, 3), (0, 2, 3), (1, 3, 2)])


def drive(b):
    a0, a1 = PI - M.DRIVE_HALF, PI + M.DRIVE_HALF
    h = M.DRIVE_HIGH / 2
    b.put('dark', sector([(M.GROOVE - 0.03, LO - 0.03), (M.TRENCH - 0.1, LO - 0.03), (M.TRENCH - 0.1, HI + 0.03), (M.GROOVE - 0.03, HI + 0.03)], a0, a1, 1.2))  # the dark back the page's burn lights
    span = (a1 - a0) * M.TRENCH
    ns = max(1, round(span / 1.4))
    da = (a1 - a0 + 0.02) / ns
    for side in (-1, 1):                                                      # the manifolds framing the slot, top and bottom, in sections
        y0 = M.MID + side * (h + 0.01)
        y1 = M.MID + side * (M.BAND + 0.03)
        prof = [(M.TRENCH - 0.14, y1), (M.TRENCH - 0.14, y0), (M.RIM - 0.07, y0), (M.RIM - 0.045, y0 + side * 0.05), (M.RIM - 0.045, y0 + side * 0.2), (M.RIM - 0.1, y1)]
        ring_ = [(M.TRENCH - 0.13, y1), (M.TRENCH - 0.13, y0 - side * 0.012), (M.RIM - 0.035, y0 - side * 0.012), (M.RIM - 0.035, y1)]
        if side < 0:
            prof = list(reversed(prof))
            ring_ = list(reversed(ring_))
        b.put('machine', sector(prof, a0 - 0.01, a1 + 0.01, 2.0))
    for side in (-1, 1):                                                      # ribs across the manifolds' faces, a fastener on each
        y0 = M.MID + side * (h + 0.01)
        nr = int(span / 0.6)
        for i in range(nr):
            ar = a0 + (a1 - a0) * (i + 0.5) / nr
            b.put('machine', hull_of([at(ar, rr, yy, ss) for rr, yy in ((M.RIM - 0.06, y0 + side * 0.03), (M.RIM - 0.035, y0 + side * 0.06), (M.RIM - 0.06, y0 + side * 0.24)) for ss in (-0.02, 0.02)]))
    for y in (M.MID - h / 3, M.MID + h / 3):                                  # two splitters across the grille
        b.put('machine', sector([(M.RIM - 0.1, y - 0.012), (M.RIM - 0.045, y - 0.012), (M.RIM - 0.045, y + 0.012), (M.RIM - 0.1, y + 0.012)], a0, a1, 1.5))
    n = int(span / 0.075)
    for i in range(n + 1):                                                    # the grille: fine upright vanes, a 1.6 cm face out front, the slot's full height
        a = a0 + 0.02 + (a1 - a0 - 0.04) * i / n
        b.put('heat', vane(a, h))


LAMPS = [1.0, 1.95, 2.3, -1.3, -1.95, -2.3, 2.75, -2.75]                       # bearings under the lip, about 2.5 m apart where the flank is seen


def lamps(b):
    for a in LAMPS:
        y = M.MID - M.half_at(9.3)
        hood = hull_of([at(a, rr, yy, ss) for rr in (9.18, 9.42) for ss in (-0.26, 0.26) for yy in (y + 0.02, y - 0.16)]
                       + [at(a, 9.42, y - 0.2, ss) for ss in (-0.22, 0.22)])
        b.put('metal', hood)
        lens = kit.box(0.4, 0.02, 0.32, at=(0, 0, 0), bevel=0.0)
        kit.turn(lens, 'y', math.degrees(a))
        b.put('lamp', kit.move(lens, *at(a, 9.3, y - 0.203)))
    for i in range(6):                                                        # red markers low on the starboard flank
        a = -1.62 - i * 0.07 if i < 3 else -2.0 - (i - 3) * 0.07
        box_at(b, a, 'dark', 0.2, 0.13, 0.06, 0, -0.47, 0.14)                 # a dark box, the lens in its face
        box_at(b, a, 'lamp_red', 0.14, 0.08, 0.025, 0, -0.47, 0.19)


def build(stand):
    rnd = random.Random(SEED)
    b = Bin()
    for name, step in (('trench', lambda: trench(b, rnd)), ('docking', lambda: [docking(b, a) for a in M.DOCK]),
                       ('boxes', lambda: [box_fairing(b, a, rnd) for a in M.BOXES]), ('drive', lambda: drive(b)), ('lamps', lambda: lamps(b))):
        b.sect = name
        step()
    b.add(stand)


build = trim.lean('rim', build, 1.0)
