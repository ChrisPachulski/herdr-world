# The Millennium Falcon's fittings: what the ship stands on, is boarded by and fights with. The five
# landing legs (one design, each its own node: gear_port_fore, gear_star_fore, gear_port_aft,
# gear_star_aft, gear_stern), the boarding ramp's board (node 'ramp', built shut) and the two quad
# laser turrets, dorsal and ventral (node 'hull'). Modelled on the Millennium Falcon (Star Wars).
#
# Frame: the contract's, as measures.py says: metres, +z the nose, +y up, the deck at y = 0, +x port.
# A leg is built in its own frame (x round the saucer, y up, z out along the radius, the deck at
# y = 0 under its axis), then turned to its bearing and moved to M.LEGS: a wide pad with a rubber sole
# and a conical foot, a knuckle and its pin, a box-section strut with a bolted block joint, two rams on its
# outer face, a hose, a ring cage of 12 windows round the conical foot, and three thin door plates
# (0.04 m) hung from the well's edges, inboard and either side (x = +-0.555, inside the half opening
# 0.61), their lower edges stepped unequally.
# The board is built flat in its own (u down its length, y up from the hinge line, v toward the
# stern) and every vertex is mapped through M.ramp_point, so it lies shut (STOW) in the ship's axes.
#
# For the page:
# - the ramp's walked face: the plane y = RAMP_FACE of the board's frame, u 0.06 to RAMP_LONG - 0.14,
#   v -0.58 to 0.58, facing up the board; nothing of this file reaches it between the rails (the
#   slab's top is 1 cm under it); the side rails stand 7 cm over it at |v| 0.585 to 0.645.
# - the ramp's rams take hold of the lugs at RAM_AT (u 3.63, v +-0.72), pin axis along v, y -0.18.
# - the ramp's lamp boxes: lens centres at (u RAMP_LONG - 0.42, y -0.17, v +-0.775), facing +-v.
# - each leg's pivot is M.leg_top(name); the leg runs 0.3 m up into the well above it.
# - the dorsal gunner's window: a round glass face r 0.27 at (0, 5.395, ZC), facing up.
# - the ventral turret's bottom pane: a round glass face r 0.46 at (0, 0.455, ZC), facing down; its
#   ten flat trapezoid panes run from radius 0.56 (y 0.50) up to 1.22 (y 0.97) between ten bars on
#   their corners (bearings 0, 36, 72, ... degrees), the ring frame r 1.58 round them.
# - the guns: muzzles at z = ZC + 2.1, x = +-GUN_SPAN +- 0.075; dorsal at y 5.19, ventral at y 0.64.
import math
import random

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M
import trim


# ---------------------------------------------------------------------------------------------
# Lean shapes: n-gon capped prisms and stacks, so 16 to 32 sided parts stay inside the share

def stack(rings, n=16, caps=(True, True), start=0.0):
    """A solid turned round +y through rings [(radius, y), ...] bottom first, n sides, n-gon caps."""
    bm = bmesh.new()
    loops = []
    for r, y in rings:
        loops.append([bm.verts.new((r * math.sin(start + math.tau * k / n), y, r * math.cos(start + math.tau * k / n))) for k in range(n)])
    for lo, hi in zip(loops, loops[1:]):
        for k in range(n):
            bm.faces.new((lo[k], lo[(k + 1) % n], hi[(k + 1) % n], hi[k]))
    if caps[0]:
        bm.faces.new(list(reversed(loops[0])))
    if caps[1]:
        bm.faces.new(loops[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)                                                  # rings may be listed either way
    return bm


def rod(p0, p1, r, n=16, chamfer=0.0, r1=None, caps=(True, True)):
    """A round bar from p0 to p1, n sides, its ends chamfered by chamfer."""
    a, b = Vector(p0), Vector(p1)
    length = (b - a).length
    top = r if r1 is None else r1
    if chamfer > 0:
        c = min(chamfer, r * 0.4, length * 0.3)
        rings = [(r - c, 0.0), (r, c), (top, length - c), (top - c, length)]
    else:
        rings = [(r, 0.0), (top, length)]
    bm = stack(rings, n, caps)
    shipkit.along(bm, b - a)
    return kit.move(bm, *a)


def block(w, h, d, at, bevel=0.0):
    return kit.box(w, h, d, at=at, bevel=bevel)


class Bin:
    """Pieces gathered by paint, joined into one shape per paint for a node."""

    def __init__(self):
        self.parts = {}

    def put(self, paint, bm):
        self.parts.setdefault(paint, []).append(bm)
        return bm

    def done(self):
        return {paint: kit.join(*pieces) for paint, pieces in self.parts.items()}


def place_all(bin_, fn):
    """Applies a vertex map to every piece in a bin."""
    for pieces in bin_.parts.values():
        for bm in pieces:
            for v in bm.verts:
                v.co = Vector(fn(v.co))


def give(stand, node, bin_):
    shapes = bin_.done()
    stand.add(node, {p: p for p in shapes}, shapes)


# ---------------------------------------------------------------------------------------------
# A landing leg, in its own frame: x round the saucer, y up, z out, the deck at y = 0

def annulus(ro, ri, y0, y1, n=24, start=0.0):
    """A flat ring from ri to ro, y0 to y1, its outer top edge chamfered: a closed solid."""
    c = min(0.012, (y1 - y0) * 0.3)
    return kit.lathe([(ri, y0), (ro, y0), (ro, y1 - c), (ro - c, y1), (ri, y1)], n, start=start, closed=True)


def octo(r, y0, y1, c=0.02):
    """A stacked block of the strut: an octagon r across its flats, its top and bottom edges chamfered."""
    k = r / math.cos(math.pi / 8)                                                                      # flats at r, corners at k
    if c <= 0:
        return stack([(k, y0), (k, y1)], 8, start=math.pi / 8)
    return stack([(k - c, y0), (k, y0 + c), (k, y1 - c), (k - c, y1)], 8, start=math.pi / 8)


def door_plates(top):
    """Thin door plates (0.04) hung from the well's edges round the strut, their lower edges stepped
    unequally: one across the inboard edge, one down each side, each with its own steps."""
    t = 0.04
    back = [(-0.56, top), (0.56, top), (0.56, 1.22), (0.30, 1.22), (0.30, 0.96), (-0.24, 0.96), (-0.24, 1.14),
            (-0.56, 1.14)]
    side = {1: [(-0.44, top), (0.30, top), (0.30, 1.40), (0.10, 1.40), (0.10, 1.18), (-0.18, 1.18),
                (-0.18, 0.98), (-0.44, 0.98)],
            -1: [(-0.44, top), (0.30, top), (0.30, 1.30), (0.02, 1.30), (0.02, 1.08), (-0.30, 1.08),
                 (-0.30, 1.24), (-0.44, 1.24)]}
    out = [kit.move(kit.extrude(back, t, bevel=0.0, plane='xy'), 0.0, 0.0, -0.46)]                  # across the inboard edge
    for s in (-1, 1):
        out.append(kit.move(kit.extrude(side[s], t, bevel=0.0, plane='zy'), s * 0.555, 0.0, 0.0))  # down each side, inside the 0.61
    return out


def cage(n=14):
    """The pad's ring cage round the conical foot: n posts on the pad under a lip, rectangular windows between."""
    out = [stack([(0.445, 0.44), (0.445, 0.48)], 24)]                                               # the lip; the posts stand on the plate
    posts = []
    for k in range(n):
        a = math.tau * k / n
        p = kit.box(0.05, 0.36, 0.05, at=(0.0, 0.28, 0.42), bevel=0.0)
        posts.append(kit.turn(p, 'y', math.degrees(a)))
    return out, posts


def leg(top_y, seed):
    rnd = random.Random(seed)
    b = Bin()
    top = top_y + 0.30                                                                                 # runs 0.3 m up into the well
    R = M.PAD_R
    # the pad: a thick plate standing on the deck, its shoulder bevelled, gussets round a conical foot
    b.put('plate', stack([(R, 0.0), (R - 0.06, 0.115)], 24))                                          # the plate, on the deck, its shoulder sloped
    b.put('machine', stack([(0.42, 0.105), (0.20, 0.34)], 24))                                        # the conical foot
    lips, posts = cage(12)
    for p in lips:
        b.put('plate', p)
    for p in posts:
        b.put('machine', p)
    # the ankle: a knuckle block, its pin across, the grease-dark collar over it
    b.put('machine', kit.box(0.40, 0.24, 0.50, at=(0.0, 0.41, 0.0), bevel=0.02))
    b.put('metal', rod((-0.26, 0.41, -0.02), (0.26, 0.41, -0.02), 0.065, 8))
    b.put('seam', kit.box(0.33, 0.06, 0.30, at=(0.0, 0.55, -0.02), bevel=0.0))
    # the strut: a box section, a bolted block joint, the upper box up into the well
    b.put('machine', kit.box(0.28, 0.48, 0.24, at=(0.0, 0.79, -0.02), bevel=0.0))
    b.put('plate', kit.box(0.44, 0.16, 0.36, at=(0.0, 1.06, -0.02), bevel=0.02))
    b.put('machine', kit.box(0.34, top - 1.13, 0.28, at=(0.0, (top + 1.13) / 2, -0.02), bevel=0.0))
    # the well's door plates, thin, hung from its edges round the strut
    for p in door_plates(top):
        b.put('plate', p)
    # two rams on the strut's outer face: dark sleeve, bright rod, its foot in the knuckle
    for s in (-1, 1):
        x, z = s * 0.10, 0.20
        b.put('metal', rod((x, 0.98, z), (x, top - 0.25, z), 0.065, 16))
        b.put('bright', rod((x, 0.44, z), (x, 1.00, z), 0.036, 12))
    # a hose looping from the well down to the ankle, between strut and fairing
    pts = [(0.26, top - 0.2, -0.08), (0.28, 1.25, -0.18), (0.25, 0.80, -0.16), (0.17, 0.56, -0.10)]
    b.put('hose', kit.tube(pts, 0.026, segments=6, steps=1))
    return b


def legs(stand):
    for i, name in enumerate(['gear_port_fore', 'gear_star_fore', 'gear_port_aft', 'gear_star_aft', 'gear_stern']):
        x, z = M.LEGS[name]
        top = M.leg_top(name)
        a = math.atan2(x, z - M.ZC)
        b = leg(top[1], 11)
        ca, sa = math.cos(a), math.sin(a)
        place_all(b, lambda p, x=x, z=z, ca=ca, sa=sa: (x + p.x * ca + p.z * sa, p.y, z - p.x * sa + p.z * ca))
        give(stand, name, b)


# ---------------------------------------------------------------------------------------------
# The ramp's board, in its own (u, y, v) frame, mapped through M.ramp_point

def ramp(stand):
    b = Bin()
    L, F = M.RAMP_LONG, M.RAMP_FACE
    top = F - 0.01
    b.put('plate', block(L - 0.06, top + 0.255, 1.20, ((L) / 2 - 0.01, (top - 0.255) / 2, 0.0), 0.015))  # the slab, top 1 cm under the face
    for s in (-1, 1):
        b.put('metal', block(L - 0.30, 0.20, 0.06, (L / 2 - 0.08, F - 0.03, s * 0.615), 0.012))        # the raised rails
        b.put('machine', block(L - 0.55, 0.20, 0.035, ((L - 0.5) / 2 + 0.05, -0.20, s * 0.585), 0.0))  # the flanged truss, stopping 0.5 short of the toe
        b.put('machine', block(L - 0.55, 0.025, 0.09, ((L - 0.5) / 2 + 0.05, -0.285, s * 0.56), 0.0))
        b.put('plate', block(0.16, 0.13, 0.13, (M.RAM_AT[0], -0.18, s * 0.66), 0.012))                 # the rams' lugs
        b.put('bright', rod((M.RAM_AT[0], -0.18, s * 0.60), (M.RAM_AT[0], -0.18, s * 0.76), 0.035, 8))
        u = L - 0.42
        b.put('dark', block(0.22, 0.12, 0.10, (u, -0.17, s * 0.70), 0.0))                             # the lamp boxes
        b.put('lamp_red', block(0.14, 0.06, 0.02, (u, -0.17, s * 0.755), 0.0))
    # the underside: a frame round the edge, cross ribs, plates between, a lip at the toe
    for u0, u1 in ((0.05, 0.13), (L - 0.16, L - 0.04)):
        b.put('hull', block(u1 - u0, 0.06, 1.18, ((u0 + u1) / 2, -0.27, 0.0), 0.0))
    for s in (-1, 1):
        b.put('hull', block(L - 0.14, 0.06, 0.07, (L / 2, -0.27, s * 0.555), 0.0))
    ribs = [0.85, 1.65, 2.45, 3.25]
    for u in ribs:
        b.put('machine', block(0.06, 0.05, 1.04, (u, -0.27, 0.0), 0.0))
    edges = [0.13] + ribs + [L - 0.16]
    rnd = random.Random(7)
    for u0, u1 in zip(edges, edges[1:]):
        d = 0.012 + rnd.uniform(-0.004, 0.004)
        b.put('hull', block(u1 - u0 - 0.10, 0.02, 0.96, ((u0 + u1) / 2, -0.26 - d, 0.0), 0.0))
    b.put('metal', block(0.08, 0.11, 1.24, (L - 0.05, -0.135, 0.0), 0.012))                            # the toe lip
    place_all(b, lambda p: M.ramp_point(p.x, p.y, p.z))
    give(stand, 'ramp', b)


# ---------------------------------------------------------------------------------------------
# The turrets

def gun_pair(b, x, y, z0, z1):
    """A twin-barrel cannon at x, height y, its breech block at z0, muzzles at z1, pointing +z: barrels side by side."""
    c = 0.03
    sec = [(-0.15 + c, -0.13), (0.15 - c, -0.13), (0.15, -0.13 + c), (0.15, 0.13 - c), (0.15 - c, 0.13), (-0.15 + c, 0.13),
           (-0.15, 0.13 - c), (-0.15, -0.13 + c)]
    b.put('machine', kit.extrude(sec, 0.56, bevel=0.0, plane='xy', at=(x, y, z0 + 0.14)))              # the breech block, its edges chamfered
    for dx in (-0.075, 0.075):
        xx = x + dx
        b.put('plate', rod((xx, y, z0 + 0.40), (xx, y, z0 + 0.95), 0.055, 8))                          # the cooling sleeve
        b.put('metal', rod((xx, y, z0 + 0.94), (xx, y, z1 - 0.12), 0.026, 6))                          # the barrel
        b.put('metal', rod((xx, y, z1 - 0.15), (xx, y, z1), 0.040, 8))                                 # the muzzle collar


def turrets(stand):
    b = Bin()
    zc = M.ZC
    muzzle = zc + 2.1
    # dorsal: a raised housing ring sunk in the hump, a bolted top ring, braces, a flattened dome with the gunner's window
    y0 = M.TURRET_TOP[1]
    b.put('plate', kit.move(stack([(1.46, y0 - 0.10), (1.42, y0 + 0.20)], 32), 0, 0, zc))
    for k in range(6):
        a = math.tau * (k + 0.5) / 6
        br = kit.extrude([(1.40, y0 - 0.12), (1.80, y0 - 0.12), (1.80, y0 - 0.07), (1.40, y0 + 0.13)], 0.10, bevel=0.0, plane='zy')
        kit.turn(br, 'y', math.degrees(a))
        b.put('machine', kit.move(br, 0, 0, zc))
    dome = stack([(0.95, y0 + 0.18), (0.92, y0 + 0.38), (0.70, y0 + 0.59), (0.36, y0 + 0.66)], 24)
    b.put('hull', kit.move(dome, 0, 0, zc))
    b.put('metal', kit.move(stack([(0.34, y0 + 0.645), (0.34, y0 + 0.675)], 16), 0, 0, zc))  # the window's frame
    b.put('glass', kit.move(stack([(0.29, y0 + 0.65), (0.27, 5.395)], 16), 0, 0, zc))
    gy = y0 + 0.46
    for s in (-1, 1):                                                                                  # the yoke: trunnion out of the dome, cheek, gun
        b.put('machine', rod((s * 0.70, gy, zc + 0.20), (s * 1.02, gy, zc + 0.20), 0.13, 10))
        b.put('plate', kit.box(0.10, 0.44, 0.50, at=(s * 1.02, gy - 0.10, zc + 0.20), bevel=0.0))
        gun_pair(b, s * M.GUN_SPAN, gy, zc + 0.30, muzzle)
    # ventral: a wide ring frame in the belly, a deep cone of ten flat trapezoid panes between bars, a round bottom pane
    yb = M.TURRET_BELLY[1]
    b.put('plate', kit.move(stack([(1.50, yb - 0.12), (1.58, yb + 0.16)], 32), 0, 0, zc))
    n = 10
    lo, hi = (0.56, 0.50), (1.22, yb - 0.10)
    b.put('glass', kit.move(stack([lo, hi, (1.22, yb + 0.05)], n), 0, 0, zc))                           # ten sides: each face one flat pane
    d = Vector((hi[0] - lo[0], hi[1] - lo[1])).normalized()
    nrm = Vector((d.y, -d.x))                                                                          # the cone's outward and downward normal
    for k in range(n):                                                                                 # the bars on the panes' corners, 3 cm proud
        a = math.tau * k / n
        r0, y0 = lo[0] + nrm.x * 0.03, lo[1] + nrm.y * 0.03
        r1, y1 = hi[0] + 0.08 + nrm.x * 0.03, hi[1] + nrm.y * 0.03
        p0 = (r0 * math.sin(a), y0, zc + r0 * math.cos(a))
        p1 = (r1 * math.sin(a), y1, zc + r1 * math.cos(a))
        b.put('metal', shipkit.beam(p0, p1, 0.06, square=True, bevel=0.0))
    b.put('metal', kit.move(stack([(0.64, 0.475), (0.62, 0.53)], 20), 0, 0, zc))                    # the bottom pane's frame
    b.put('glass', kit.move(stack([(0.46, 0.455), (0.46, 0.49)], 20), 0, 0, zc))
    # the gun body hanging just forward of the middle pane, four barrels forward
    gy = 0.64
    b.put('machine', rod((0, yb - 0.24, zc + 0.95), (0, gy + 0.10, zc + 0.95), 0.17, 16))              # the hanger out of the glazing
    b.put('plate', kit.box(1.20, 0.26, 0.56, at=(0, gy, zc + 0.95), bevel=0.025))                      # the gun body
    b.put('machine', kit.box(0.60, 0.06, 0.40, at=(0, gy - 0.15, zc + 0.95), bevel=0.0))               # its belly plate, 0.48 over the deck
    for s in (-1, 1):
        gun_pair(b, s * M.GUN_SPAN, gy, zc + 0.75, muzzle)
    give(stand, 'hull', b)


def build(stand):
    legs(stand)
    ramp(stand)
    turrets(stand)


build = trim.lean('fittings', build, 1.0)                                                         # flat runs merged, nothing decimated