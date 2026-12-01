# The Manta's landing gear, modelled for its Blender hull: three legs and the chocks on the berth.
# Builds, each leg as ONE node the page folds away as the ship lifts:
#   gear_nose       twin-wheeled nose leg: upper cylinder with a flange in the bay, steering collar
#                   with two actuators, chromed piston, axle yoke, torque link folded forward at a
#                   knee, drag brace with a red lock-pin flag, two taxi lamps in chrome bezels, hoses;
#                   the bay's lining (ribbed ceiling and frame), the forward door hung across the
#                   leg (skin, stiffened inner pan, hinge lugs) and a narrow leaf each side.
#   gear_port       trailing-link main leg: forged strut with a flange and a pivot knuckle, an aft
#                   lug carrying the oleo (sleeve and chromed piston) down to the trailing link, the
#                   box-section link to the axle, a drag brace, hoses; a pair of wheels; the bay's
#                   lining with ribs, a retraction jack and an uplock; the big outboard door (skin,
#                   pressed inner pan with ribs, four forged hinge arms, a brace rod).
#   gear_starboard  the port leg mirrored in x.
#   chocks          six yellow chamfered wedges, ahead of and behind every wheel pair.
# Wheels: 28-sided tyres with a rounded shoulder and a flat tread, a dished hub ('metal') with a
# flat outer disc, a chrome cap and eight bolt heads on each outer face.
#
# Frame: measures.py's: metres, +z the nose, +y up, the deck at y = 0, +x port. Every piece is
# given in ship coordinates as its node stands at rest (legs down, doors open). The bay linings
# hang 3 cm under bottom_y; the skin lane keeps the belly closed over them.
#
# For the page:
#   - main door outer faces (paint 'door'): one flat face each, facing +x (port) / -x (starboard),
#     in the plane x = +-3.874; middle about (+-3.87, 0.87, -2.36); 2.3 m long at the top, 1.72 m
#     at the foot, 0.92 m tall; its top edge follows the belly 7.5 cm under it (the goosenecks'
#     knuckles show in that gap). Keep livery to the middle two thirds.
#   - nose door outer face (paint 'door'): one flat face facing +z in the plane z = 6.566, middle
#     about (0, bottom_y(0, 6.55) - 0.4, 6.566), 0.6 wide, 0.8 tall, foot notched to a point.
#   - hub outer discs (paint 'metal'): flat, facing away from the twin wheel; nose hubs at
#     x +-(0.13 + 0.054), main hubs at x 3.3 +- (0.2 + 0.078) and mirrored.
#   - taxi lamps: lenses (paint 'lamp_white') facing +z at (+-0.1, 0.685, 5.806), r 0.043.
#   - nose leaves (paint 'bay_lining', never 'door': the page lays the nose face on every 'door' mesh).
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TYRE_SIDES = 28                            # never fewer on the main wheels: tyres must be round
HUB_SIDES = 16
LINING = 0.03                              # the lining's face this far under bottom_y


def _inset(pts, c):
    """A counter-clockwise outline moved c inward (mitred corners)."""
    n = len(pts)
    out = []
    for i in range(n):
        p0, p1, p2 = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % n])
        a = (p1 - p0).normalized()
        b = (p2 - p1).normalized()
        na, nb = Vector((-a.y, a.x)), Vector((-b.y, b.x))
        m = na + nb
        k = 1.0 + na.dot(nb)
        out.append(p1 + m * (c / k) if k > 0.2 else p1 + na * c)
    return out


def slab(outline, depth, bevel, plane, at):
    """A flat outline thickened depth with every rim edge chamfered by bevel, built with its faces
    wound outward (kit.extrude's bevel turned some inside out): caps plus three bands of sides."""
    pts = [Vector(p) for p in outline]
    if sum(pts[i - 1].x * pts[i].y - pts[i].x * pts[i - 1].y for i in range(len(pts))) < 0:
        pts.reverse()
    c = min(bevel, depth * 0.35)                                  # never so wide the two chamfers cross
    rings = [(_inset(pts, c), -depth / 2), (pts, -depth / 2 + c), (pts, depth / 2 - c), (_inset(pts, c), depth / 2)] if c > 0         else [(pts, -depth / 2), (pts, depth / 2)]
    place = {'zy': lambda u, v, w: (w, v, u), 'xy': lambda u, v, w: (u, v, w), 'xz': lambda u, v, w: (u, w, v)}[plane]
    flip = plane in ('zy', 'xz')
    bm = bmesh.new()
    vs = [[bm.verts.new(place(p.x, p.y, w)) for p in ring] for ring, w in rings]
    n = len(pts)
    faces = [list(reversed(vs[0])), vs[-1]]
    for r0, r1 in zip(vs, vs[1:]):
        for i in range(n):
            faces.append([r0[i], r0[(i + 1) % n], r1[(i + 1) % n], r1[i]])
    for f in faces:
        bm.faces.new(list(reversed(f)) if flip else f)
    return kit.move(bm, *at)


def yb(x, z):
    return M.bottom_y(x, z)


def rod(p0, p1, r, segments=8, square=False, bevel=0.0):
    """A rod or square bar from p0 to p1; bevel 0 is a plain one (4 triangles a side, 12 a bar)."""
    if bevel > 0:
        return shipkit.beam(p0, p1, r, segments=segments, square=square, bevel=bevel)
    a, b = Vector(p0), Vector(p1)
    n = (b - a).length
    if square:
        bm = kit.box(2 * r, n, 2 * r, bevel=0.0)
    else:
        bm = kit.lathe([(0.0, -n / 2), (r, -n / 2), (r, n / 2), (0.0, n / 2)], segments)
    shipkit.along(bm, b - a)
    return kit.move(bm, *((a + b) / 2))


def cyl(r, h, at, axis='y', segments=12, bevel=0.0):
    """A cylinder centred on at along axis; bevel 0 is a plain one (4 triangles a side)."""
    if bevel > 0:
        return kit.cylinder(r, h, at=at, axis=axis, segments=segments, bevel=bevel)
    bm = kit.lathe([(0.0, -h / 2), (r, -h / 2), (r, h / 2), (0.0, h / 2)], segments)
    if axis == 'x':
        kit.turn(bm, 'z', -90)
    elif axis == 'z':
        kit.turn(bm, 'x', 90)
    return kit.move(bm, *at)


def stud(at, size, out):
    """A bolt head: a low three-sided pyramid on the plane x = at.x, looking to out (+1 / -1); 4 triangles."""
    bm = bmesh.new()
    x, y, z = at
    h = size / 2
    base = [bm.verts.new((x, y + h * math.cos(a), z + h * math.sin(a))) for a in (0.5, 0.5 + math.tau / 3, 0.5 + 2 * math.tau / 3)]
    tip = bm.verts.new((x + out * size * 0.6, y, z))
    bm.faces.new(base)
    for i in range(3):
        bm.faces.new((base[i], base[(i + 1) % 3], tip))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


# ---------------------------------------------------------------------------------------------
# Wheels

def wheel(r, w, at, out):
    """One wheel about x through at; out is +1 or -1, the side its bolted face looks to.
    Gives {'tyre', 'hub', 'cap'}."""
    rb = 0.6 * r
    sides = TYRE_SIDES if r > 0.35 else 24                       # 24 still round on the small nose wheels
    tyre = kit.lathe([(rb, -0.42 * w), (0.86 * r, -0.5 * w), (r, -0.3 * w),
                      (r, 0.3 * w), (0.86 * r, 0.5 * w), (rb, 0.42 * w)], sides)  # open: its bead edges sit inside the hub
    face = 0.34 * w
    hub = kit.lathe([(0.0, -0.18 * w), (rb + 0.012, -0.44 * w), (rb + 0.012, 0.46 * w),
                     (rb - 0.03, face), (0.0, face)], HUB_SIDES)
    cap = kit.lathe([(0.0, face - 0.01), (0.15 * r, face - 0.01), (0.0, face + 0.045)], 8)
    for bm in (tyre, hub, cap):
        kit.turn(bm, 'z', -90 if out > 0 else 90)
        kit.move(bm, at[0], at[1] - 0.004, at[2]) # sunk 4 mm into the deck
    br = 0.27 * r
    fx = at[0] + out * (face - 0.004)
    bolts = [stud((fx, at[1] - 0.004 + br * math.sin(k * math.tau / 8), at[2] + br * math.cos(k * math.tau / 8)), 0.024, out) for k in range(8)]
    return {'tyre': tyre, 'hub': hub, 'cap': kit.join(cap, *bolts)}


WHEEL_PAINT = {'tyre': 'tyre', 'hub': 'metal', 'cap': 'chrome'}


# ---------------------------------------------------------------------------------------------
# Bays

def ceiling(x0, x1, z0, z1, nx, nz, thick=0.015):
    """The bay's lining: a plate whose face hangs LINING under bottom_y over x0..x1, z0..z1."""
    bm = bmesh.new()
    lo, hi = [], []
    for i in range(nx + 1):
        x = x0 + (x1 - x0) * i / nx
        rl, rh = [], []
        for j in range(nz + 1):
            z = z0 + (z1 - z0) * j / nz
            y = yb(x, z) - LINING
            rl.append(bm.verts.new((x, y, z)))
            rh.append(bm.verts.new((x, y + thick, z)))
        lo.append(rl)
        hi.append(rh)
    for i in range(nx):
        for j in range(nz):
            bm.faces.new((hi[i][j], hi[i][j + 1], hi[i + 1][j + 1], hi[i + 1][j]))
            bm.faces.new((lo[i][j], lo[i + 1][j], lo[i + 1][j + 1], lo[i][j + 1]))
    for j in range(nz):
        bm.faces.new((lo[0][j], lo[0][j + 1], hi[0][j + 1], hi[0][j]))
        bm.faces.new((lo[nx][j], hi[nx][j], hi[nx][j + 1], lo[nx][j + 1]))
    for i in range(nx):
        bm.faces.new((lo[i][0], hi[i][0], hi[i + 1][0], lo[i + 1][0]))
        bm.faces.new((lo[i][nz], lo[i + 1][nz], hi[i + 1][nz], hi[i][nz]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def under(x, z, d):
    """A point d under the lining's face at (x, z)."""
    return (x, yb(x, z) - LINING - d, z)


def bay(x0, x1, z0, z1, nx, nz, ribs_z, ribs_x=()):
    """Lining, frame round the mouth and pressed ribs: [(paint, bm)]."""
    parts = [('bay_lining', ceiling(x0, x1, z0, z1, nx, nz))]
    frame = []
    e = 0.025
    for (a, b) in [((x0 + e, z0 + e), (x1 - e, z0 + e)), ((x0 + e, z1 - e), (x1 - e, z1 - e)),
                   ((x0 + e, z0 + e), (x0 + e, z1 - e)), ((x1 - e, z0 + e), (x1 - e, z1 - e))]:
        frame.append(rod(under(a[0], a[1], 0.03), under(b[0], b[1], 0.03), 0.032, square=True))
    ribs = []
    for z in ribs_z:
        ribs.append(rod(under(x0 + 0.05, z, 0.012), under(x1 - 0.05, z, 0.012), 0.016, square=True))
    for x in ribs_x:
        ribs.append(rod(under(x, z0 + 0.05, 0.012), under(x, z1 - 0.05, 0.012), 0.016, square=True))
    parts.append(('metal', kit.join(*frame)))
    if ribs:
        parts.append(('bay_lining', kit.join(*ribs)))
    return parts


# ---------------------------------------------------------------------------------------------
# Nose leg

def nose(stand):
    node = 'gear_nose'
    x0, top, zc = M.NOSE_TOP
    W = M.NOSE_WHEELS
    ay, az = W['r'], W['at'][1]
    for p, bm in bay(-M.NOSE_BAY['half'], M.NOSE_BAY['half'], *M.NOSE_BAY['z'], 2, 4, [5.2, 6.15]):
        stand.add(node, p, bm)
    roof = top - LINING
    cy = 0.665                                                    # the steering collar's middle
    # forged upper cylinder with its flange on the bay roof, steering collar, a gland ring under it
    stand.add(node, 'metal', kit.join(cyl(0.11, roof - cy + 0.01, (0, (roof + cy) / 2, zc), segments=16, bevel=0.012),
                                      cyl(0.155, 0.03, (0, roof - 0.01, zc), segments=16),
                                      cyl(0.14, 0.06, (0, cy, zc), segments=16),
                                      kit.box(0.07, 0.34, 0.15, at=(0, 0.43, zc), bevel=0.012)))
    # the chromed piston's short visible stroke between the collar and the axle housing
    stand.add(node, 'chrome', cyl(0.06, 0.05, (0, 0.615, zc), segments=12))
    # taxi lamps on a bracket on the collar's face, looking ahead
    bez, lens = [], []
    for s in (-1, 1):
        bez.append(cyl(0.052, 0.075, (s * 0.1, cy + 0.02, zc + 0.16), axis='z', segments=12))
        lens.append(cyl(0.043, 0.012, (s * 0.1, cy + 0.02, zc + 0.2), axis='z', segments=12))
        # steering actuators back to the bay roof
        stand.add(node, 'metal', kit.join(rod((s * 0.1, cy, zc - 0.1), (s * 0.2, roof - 0.01, zc - 0.42), 0.026, segments=6),
                                          cyl(0.034, 0.05, (s * 0.1, cy, zc - 0.1), axis='x', segments=6)))
    stand.add(node, 'metal', kit.box(0.3, 0.05, 0.08, at=(0, cy + 0.02, zc + 0.12), bevel=0.0))  # the lamps' bar
    stand.add(node, 'chrome', kit.join(*bez))
    stand.add(node, 'lamp_white', kit.join(*lens))
    # the axle through the housing; a tow lug on the housing's nose
    stand.add(node, 'metal', kit.join(cyl(0.036, 2 * (W['track'] + W['w'] * 0.45), (0, ay - 0.01, zc), axis='x', segments=10),
                                      kit.box(0.05, 0.06, 0.07, at=(0, ay + 0.02, zc + 0.1), bevel=0.0),
                                      cyl(0.028, 0.07, (0, ay + 0.02, zc + 0.13), axis='x', segments=8)))
    # torque link on the leg's face, folded forward at a knee
    knee = (0, 0.53, zc + 0.19)
    stand.add(node, 'metal', kit.join(rod((0, cy - 0.02, zc + 0.08), knee, 0.02, square=True),
                                      rod(knee, (0, ay + 0.12, zc + 0.08), 0.02, square=True),
                                      cyl(0.026, 0.06, knee, axis='x', segments=8)))
    # the red drag brace forward to the bay roof by the door's hinge, clevis at each end; lock-pin flag
    b0, b1 = (0, cy - 0.01, zc + 0.12), (0, yb(0, 6.32) - LINING - 0.01, 6.32)
    stand.add(node, 'red', kit.join(rod(b0, b1, 0.03, segments=10),
                                    kit.box(0.012, 0.12, 0.05, at=(0.17, 0.68, zc - 0.3), bevel=0.0)))
    stand.add(node, 'metal', kit.join(cyl(0.04, 0.09, b0, axis='x', segments=8), cyl(0.04, 0.09, b1, axis='x', segments=8),
                                      cyl(0.009, 0.08, (0.15, 0.745, zc - 0.3), axis='x', segments=6)))
    # hydraulic line down the leg, clamped twice
    line = [(0.075, roof + 0.01, zc - 0.22), (0.12, cy + 0.04, zc - 0.08), (0.05, 0.56, zc - 0.08), (0.04, ay + 0.06, zc - 0.07)]
    stand.add(node, 'hull', kit.tube(line, 0.009, segments=4, steps=2))
    stand.add(node, 'metal', kit.join(kit.box(0.04, 0.03, 0.04, at=line[1], bevel=0.0), kit.box(0.035, 0.03, 0.035, at=line[2], bevel=0.0)))
    for s in (-1, 1):
        for role, bm in wheel(W['r'], W['w'], (s * W['track'], ay, az), s).items():
            stand.add(node, WHEEL_PAINT[role], bm)
    # the forward door across the leg: skin, stiffened inner pan, hinges
    D = M.NOSE_DOOR
    zf = M.NOSE_BAY['z'][1]
    h = M.NOSE_BAY['half']
    ytop = yb(0, zf) + 0.01
    foot = ytop - D['drop']
    skin_t, pan_t = 0.012, 0.018
    outline = [(-h, ytop), (-h, foot + D['notch']), (0, foot), (h, foot + D['notch']), (h, ytop)]
    stand.add(node, 'door', slab(outline, skin_t, bevel=0.004, plane='xy', at=(0, 0, zf + 0.01)))
    i = 0.03
    pan = [(-h + i, ytop - 0.01), (-h + i, foot + D['notch'] + i * 0.8), (0, foot + i), (h - i, foot + D['notch'] + i * 0.8), (h - i, ytop - 0.01)]
    zp = zf + 0.01 - (skin_t + pan_t) / 2 + 0.001
    stiff = [slab(pan, pan_t, bevel=0.005, plane='xy', at=(0, 0, zp))]
    for f in (0.3, 0.62):
        stiff.append(kit.box(2 * h - 0.12, 0.035, 0.02, at=(0, ytop - D['drop'] * f, zp - pan_t / 2 - 0.006), bevel=0.0))
    stiff.append(kit.box(0.035, D['drop'] * 0.72, 0.02, at=(0, ytop - D['drop'] * 0.45, zp - pan_t / 2 - 0.008), bevel=0.0))
    stand.add(node, 'bay_lining', kit.join(*stiff))
    stand.add(node, 'metal', kit.join(*[cyl(0.022, 0.1, (s * 0.18, ytop + 0.002, zf - 0.012), axis='x', segments=6) for s in (-1, 1)]))
    # a narrow leaf each side behind it
    z0, z1 = M.NOSE_BAY['z'][0], D['split']
    for s in (-1, 1):
        yl = yb(s * h, (z0 + z1) / 2) + 0.01
        leaf = [(z0 + 0.02, yl), (z0 + 0.06, yl - D['leaf']), (z1 - 0.06, yl - D['leaf']), (z1 - 0.02, yl)]
        stand.add(node, 'bay_lining', slab(leaf, 0.02, bevel=0.004, plane='zy', at=(s * (h + 0.012), 0, 0)))  # never 'door': the page lays the nose face on every 'door' mesh


# ---------------------------------------------------------------------------------------------
# Main leg (port; starboard is its mirror)

def gooseneck(pts, widths, t, z, bevel=0.006):
    """A forged hinge arm in the xy plane at z: the polyline pts, widths across it, t thick along z."""
    c = [Vector(p) for p in pts]
    left, right = [], []
    for i, p in enumerate(c):
        d = (c[min(i + 1, len(c) - 1)] - c[max(i - 1, 0)]).normalized()
        n = Vector((-d.y, d.x)) * (widths[i] / 2)
        left.append(p + n)
        right.append(p - n)
    return slab([tuple(v) for v in left + right[::-1]], t, bevel=bevel, plane='xy', at=(0, 0, z))


def main_leg():
    """[(paint, bm)] of the port main leg, bay and door in ship coordinates."""
    out = []
    xc, top, zt = M.MAIN_TOP
    W = M.MAIN_WHEELS
    ay, az = W['r'], W['at'][1]
    py, pz = ay + M.MAIN_LINK['up'], az + M.MAIN_LINK['ahead']
    bx, bz = M.MAIN_BAY['x'], M.MAIN_BAY['z']
    out += bay(bx[0], bx[1], bz[0], bz[1], 2, 5, [-1.6, -2.45, -3.25])
    roof = yb(xc, zt) - LINING
    # strut: a forging as thick as a thigh, flange on the bay roof, gland collar, pivot knuckle
    out.append(('metal', kit.join(cyl(0.22, 0.045, (xc, roof - 0.015, zt), segments=10),
                                  cyl(0.15, roof - py + 0.03, (xc, (roof + py) / 2, zt), segments=16, bevel=0.015),
                                  cyl(0.175, 0.07, (xc, py + 0.2, zt), segments=16),
                                  cyl(0.1, 0.26, (xc, py, pz), axis='x', segments=10))))
    # aft lug carrying the oleo's head, with a web down to the strut
    lug_z = zt - 0.36
    out.append(('metal', kit.join(rod((xc, roof - 0.06, zt - 0.08), (xc, roof - 0.1, lug_z), 0.06, square=True, bevel=0.012),
                                  rod((xc, py + 0.15, zt - 0.1), (xc, roof - 0.12, lug_z + 0.02), 0.035, square=True),
                                  cyl(0.055, 0.15, (xc, roof - 0.1, lug_z), axis='x', segments=10))))
    # oleo: sleeve on top, gland, chromed piston below, its eye on the link
    oy0, oy1 = roof - 0.1, ay + 0.2
    lz = pz + (az - pz) * (py - oy1) / (py - ay)
    ym, zm = (oy0 + oy1) / 2 + 0.05, (lug_z + lz) / 2
    out.append(('metal', kit.join(rod((xc, oy0, lug_z), (xc, ym, zm), 0.08, segments=12),
                                  rod((xc, ym + 0.025, zm), (xc, ym - 0.015, zm), 0.092, segments=12))))
    out.append(('chrome', rod((xc, ym, zm), (xc, oy1, lz), 0.055, segments=12)))
    # torque link (scissor) across the oleo's outboard face, folded aft at its knee
    tx = xc + 0.1
    tk = (tx, (ym + oy1) / 2 + 0.03, (zm + lz) / 2 - 0.16)
    out.append(('metal', kit.join(rod((tx, ym + 0.01, zm - 0.04), tk, 0.022, square=True),
                                  rod(tk, (tx, oy1 + 0.04, lz - 0.04), 0.022, square=True),
                                  cyl(0.03, 0.07, tk, axis='x', segments=8),
                                  cyl(0.03, 0.06, (tx - 0.02, ym + 0.01, zm - 0.04), axis='x', segments=8))))
    # trailing link, box section 0.12 deep, to the axle; the oleo's eye and the axle
    out.append(('metal', kit.join(rod((xc, py, pz), (xc, ay, az), 0.06, square=True, bevel=0.014),
                                  cyl(0.06, 0.15, (xc, oy1, lz), axis='x', segments=10),
                                  cyl(0.07, 2 * (W['track'] + W['w'] * 0.45), (xc, ay - 0.01, az), axis='x', segments=10))))
    # heavy drag brace ahead to the bay roof, with its end fittings
    d0, d1 = (xc, py + 0.12, zt + 0.12), (xc, yb(xc, zt + 0.6) - LINING - 0.03, zt + 0.6)
    out.append(('metal', kit.join(rod(d0, d1, 0.05, segments=10),
                                  cyl(0.06, 0.13, d1, axis='x', segments=10),
                                  cyl(0.055, 0.16, d0, axis='x', segments=10))))
    # a brake line down the strut and along the link, clamped to each
    line = [(xc + 0.17, roof + 0.005, zt - 0.2), (xc + 0.17, roof - 0.14, zt - 0.05), (xc + 0.17, py + 0.25, zt),
            (xc + 0.085, py + 0.02, pz - 0.05), (xc + 0.085, ay + 0.08, az + 0.04)]
    out.append(('hull', kit.tube(line, 0.01, segments=4, steps=2)))
    out.append(('metal', kit.join(*[kit.box(0.04, 0.035, 0.045, at=line[k], bevel=0.0) for k in (1, 3)])))
    for s in (-1, 1):
        for role, bm in wheel(W['r'], W['w'], (xc + s * W['track'], ay, az), s).items():
            out.append((WHEEL_PAINT[role], bm))
    out.append(('metal', kit.box(0.14, 0.08, 0.16, at=under(xc, -3.2, 0.03), bevel=0.0)))  # uplock
    # the big door on the outboard edge, hung GAP under the skin on goosenecks: skin, pressed inner pan with ribs
    D = M.MAIN_DOOR
    xo = bx[1]
    zf, za = bz[1], bz[0]
    gap = 0.075
    yf, ya = yb(xo, zf) - gap, yb(xo, za) - gap                   # the top edge follows the belly
    skin_t, pan_t = 0.012, 0.023
    outline = [(zf, yf), (za, ya), (za + D['aft'], ya - D['drop']), (zf - D['fore'], yf - D['drop'])]
    out.append(('door', slab(outline, skin_t, bevel=0.008, plane='zy', at=(xo + skin_t / 2 + 0.012, 0, 0))))
    i = 0.04
    pan = [(zf - i, yf - 0.02), (za + i, ya - 0.02), (za + D['aft'] + i * 0.6, ya - D['drop'] + i), (zf - D['fore'] - i * 0.3, yf - D['drop'] + i)]
    xpan = xo + 0.012 - pan_t / 2 + 0.001
    parts = [slab(pan, pan_t, bevel=0.008, plane='zy', at=(xpan, 0, 0))]
    xr = xpan - pan_t / 2 - 0.008
    def ytop(z):
        return yf + (ya - yf) * (z - zf) / (za - zf)
    for f in (0.28, 0.6):
        z0, z1 = zf - D['fore'] * f - 0.1, za + D['aft'] * f + 0.1
        parts.append(rod((xr, ytop(z0) - D['drop'] * f, z0), (xr, ytop(z1) - D['drop'] * f, z1), 0.018, square=True))
    for z in (-1.75, -2.4, -3.05):
        parts.append(rod((xr, ytop(z) - 0.08, z), (xr, ytop(z) - D['drop'] + 0.1, z), 0.016, square=True))
    out.append(('bay_lining', kit.join(*parts)))
    # forged goosenecks: from the bay's edge down through the gap to a hinge knuckle over the door's
    # top edge, then bent inboard and back out to the door's inner face, seen from outside in the gap
    arms, pins = [], []
    xi = xpan - pan_t / 2                                         # the door's inner face
    for z in (-1.55, -2.4, -3.25):
        yt = ytop(z)
        root = (xo - 0.14, yb(xo - 0.14, z) - LINING + 0.008)
        pin = (xo - 0.035, yt + 0.035)
        arms.append(gooseneck([root, pin, (xi - 0.06, yt - 0.09), (xi - 0.012, yt - 0.22)], [0.07, 0.06, 0.055, 0.045], 0.045, z, bevel=0.0))
        pins.append(cyl(0.03, 0.085, (pin[0], pin[1], z), axis='z', segments=10))
    out.append(('metal', kit.join(*arms)))
    out.append(('chrome', kit.join(*pins)))
    # the brace rod holding the door out, on a lug at each end
    a0 = (xi - 0.03, ya - D['drop'] + 0.4, -3.0)
    end = (xc + 0.05, yb(xc, -3.25) - LINING - 0.03, -3.25)
    out.append(('chrome', rod(a0, end, 0.02, segments=8)))
    out.append(('metal', kit.join(cyl(0.035, 0.06, a0, axis='x', segments=6), cyl(0.035, 0.06, end, axis='x', segments=6))))
    return out


# ---------------------------------------------------------------------------------------------
# Chocks

def chock(x, z, wide, r, toward):
    """A yellow wedge across x at (x, z) against a tyre of radius r; toward is +1 when the tyre is
    ahead of it (+z)."""
    hgt = 0.36 * r
    ln = 0.6 * r
    c = 0.015
    prof = [(0.0, -0.004), (ln, -0.004), (ln, hgt - c), (ln - c, hgt), (ln * 0.55, hgt), (c, 0.03), (0.0, 0.02)]
    gap = math.sqrt(r * r - (r - hgt * 0.8) ** 2) - (ln - ln * 0.55) * 0.4
    pts = [(z - toward * (gap + ln - p[0]), p[1]) for p in prof]
    if toward < 0:
        pts.reverse()
    return slab(pts, wide, bevel=0.0, plane='zy', at=(x, 0, 0))


def chocks(stand):
    shapes = []
    for (x, z), r, w in [((0.0, M.NOSE_WHEELS['at'][1]), 0.3, 2 * (M.NOSE_WHEELS['track'] + M.NOSE_WHEELS['w'] / 2) + 0.06),
                         ((M.MAIN_WHEELS['at'][0], M.MAIN_WHEELS['at'][1]), 0.42, 2 * (M.MAIN_WHEELS['track'] + M.MAIN_WHEELS['w'] / 2) + 0.08),
                         ((-M.MAIN_WHEELS['at'][0], M.MAIN_WHEELS['at'][1]), 0.42, 2 * (M.MAIN_WHEELS['track'] + M.MAIN_WHEELS['w'] / 2) + 0.08)]:
        for t in (1, -1):
            shapes.append(chock(x, z, w, r, t))
    stand.add('chocks', 'chock', kit.join(*shapes))


def build(stand):
    nose(stand)
    for paint, bm in main_leg():
        stand.add('gear_starboard', paint, kit.mirror(kit.copy(bm), 'x'))
        stand.add('gear_port', paint, bm)
    chocks(stand)
