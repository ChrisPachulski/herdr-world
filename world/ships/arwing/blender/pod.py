# The Arwing's white pod for its Blender hull: the faceted wedge fuselage from the engine's cowling
# to the grey cap, the three nose shells that fold under and slide into one another, the canopy
# (frame, see-through glass, hinge knuckles, the green lamp under its brow), the fin housing behind
# it, the hexagonal engine outlet and the pod's own painted marks.
#
# Frame: metres, +z the nose, +y up, +x the ship's own left, the deck at y = 0, the flight pose.
# Every piece is given in ship coordinates; the node carries the pivot (measures.NODES). Nodes:
# pod (POD_AFT to the first nose joint, the well, the cowling and outlet, the roundels), tail (the
# fin housing and its red marks), canopy (frame, glass, hinge, lamp), nose, nose_2, nose_3 (the
# three shells; the third carries the cap and the mouth). Each node is a closed solid with closed
# ends, since the page moves them apart at the berth.
#
# For the page:
# - the cockpit well is open in the pod's top (WELL: half 0.66, z -1.00 to 1.45, top y 2.64), its
#   floor at y WELL_FLOOR; cockpit.js builds the tub and seat in it
# - the pod's front face at z 1.88 is flat and closed for the firewall plate; the keel is flat and
#   closed from z -1.36 to 1.60 for the belly body; the flank patch x 0.94, y 1.43, z -0.99 to
#   -0.29 is left plain for the wing's hinge bars
# - the outlet's throat is open down the axis aft of z -3.60 at radius THROAT (0.30 across the
#   flats); the page's lit disc (0.24) hangs at z -3.645 inside it
# - the lamp strip lies on the front pane at z 1.07, LAMP_Y high, facing up and forward
# - livery built here: the orange discs (ROUNDEL, r 0.25, on each upper flank face), the dashes
#   (DASHES, upper flank faces of the first nose shell), the red fin marks (FIN_MARK, on each fin
#   flank, as today's tail() draws them)
import math

import bmesh
from mathutils import Vector

import kit
import measures as M

CHAMFER = 0.016                                     # the bevel on every chine
WELL_FLOOR = 1.10                                   # the floor of the open cockpit well
THROAT = 0.30                                       # the outlet's open throat, across the flats
NOSE_STEP = 0.985                                   # a shell's sleeve where it slides into the one behind
LIFT = 0.010                                        # how far a painted mark stands off its face
SINK = 0.012                                        # how far a plate goes under its face
GLASS_T = 0.014                                     # the canopy glass's thickness
HEX = 6

###############
# Helpers
###############

def ring_loft(rings, cap=True):
    """Quads between rings of equal length, the ends capped; normals outward."""
    bm = bmesh.new()
    made = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(made[0])
    for a, b in zip(made, made[1:]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    if cap:
        bm.faces.new(list(reversed(made[0])))
        bm.faces.new(made[-1])
        return outward_solid(bm)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def outward_solid(bm):
    """A closed, consistently wound solid turned so its faces point out: by its signed volume."""
    vol = 0.0
    for f in bm.faces:
        p = [v.co for v in f.verts]
        for k in range(1, len(p) - 1):
            vol += p[0].dot(p[k].cross(p[k + 1]))
    if vol < 0:
        bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
    bm.normal_update()
    return bm


def section(z, scale=1.0):
    """The pod's nine points at z as Vectors, scaled about the section's middle."""
    row = M.row_at(M.POD, z)
    pts = M.pod_ring(row)
    cy = (row[2] + row[8]) / 2
    return [Vector((x * scale, cy + (y - cy) * scale, z)) for x, y in pts]


def chamfered(pts, c=CHAMFER, keep=(2,)):
    """Every corner of a closed polygon cut into two points c along its edges (but the keep ones)."""
    out = []
    n = len(pts)
    for i, p in enumerate(pts):
        if i in keep:
            out.append(p.copy())
            continue
        a, b = pts[i - 1], pts[(i + 1) % n]
        da, db = (a - p), (b - p)
        out.append(p + da.normalized() * min(c, da.length * 0.3))
        out.append(p + db.normalized() * min(c, db.length * 0.3))
    return out


def pod_ring(z, scale=1.0):
    return [tuple(v) for v in chamfered(section(z, scale))]


def zs_between(z0, z1, step=0.35):
    """The given rows' z strictly between z0 and z1, with rows added so none is over step apart."""
    keys = [z0] + [r[0] for r in M.POD if z0 < r[0] < z1] + [z1]
    out = [keys[0]]
    for a, b in zip(keys, keys[1:]):
        n = max(1, math.ceil((b - a) / step))
        out += [a + (b - a) * k / n for k in range(1, n + 1)]
    return out


def shell_loft(z0, z1, step=0.35, start_step=None, end_step=None):
    """A closed shell of the pod between z0 and z1; a step sleeve at either end when asked."""
    zs = zs_between(z0, z1, step)
    rings = [pod_ring(z) for z in zs]
    if start_step:
        rings = [pod_ring(z0, NOSE_STEP), pod_ring(z0 + start_step, NOSE_STEP)] + [pod_ring(z) for z in zs[1:]]
        rings.insert(2, pod_ring(z0 + start_step + 0.006))
    if end_step:
        rings = rings[:-1] + [pod_ring(z1 - end_step), pod_ring(z1, NOSE_STEP)]
    return ring_loft(rings), zs


def face(i, j, c=CHAMFER):
    """The flat face between the pod's points i and j (pod_ring order) as a surface(u, v=z, off)."""
    def at(u, z):
        pts = section(z)
        a, b = pts[i], pts[j]
        d = (b - a)
        k = min(0.3, c / max(d.length, 1e-6))
        return a + d * (k + (1 - 2 * k) * u)

    def surface(u, v, off=0.0):
        p = at(u, v)
        if off == 0.0:
            return p
        du = at(min(u + 0.01, 1.0), v) - at(max(u - 0.01, 0.0), v)
        dv = at(u, v + 0.01) - at(u, v - 0.01)
        n = du.cross(dv).normalized()
        cx = (Vector((0.0, (section(v)[0].y + section(v)[6].y) / 2, v)))
        if n.dot(p - cx) < 0:
            n = -n
        return p + n * off
    return surface


def u_of(i, j, z, x, y):
    """Where (x, y) lies across face (i, j) at z, as that face's u."""
    surf = face(i, j)
    a, b = surf(0.0, z), surf(1.0, z)
    d = b - a
    return max(0.0, min(1.0, (Vector((x, y, z)) - a).dot(d) / d.length_squared))


def plate_on(surface, outline, lift=LIFT, sink=SINK):
    """A thin closed plate on a surface(u, v, off) over a polygon of (u, v) points."""
    bm = bmesh.new()
    top = [bm.verts.new(surface(u, v, lift)) for u, v in outline]
    bot = [bm.verts.new(surface(u, v, -sink)) for u, v in outline]
    n = len(outline)
    bm.faces.new(top)
    bm.faces.new(list(reversed(bot)))
    for k in range(n):
        m = (k + 1) % n
        bm.faces.new((bot[k], bot[m], top[m], top[k]))
    outward_solid(bm)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    return bm


def strip_on(surface, u0, u1, z0, z1, lift=0.014, rows=2, chamfer=0.006):
    """A raised strip along a face: rings of a trapezoid section from z0 to z1, ends closed."""
    rings = []
    for k in range(rows + 1):
        z = z0 + (z1 - z0) * k / rows
        w = surface(u1, z) - surface(u0, z)
        cu = chamfer * (u1 - u0) / max(w.length, 1e-6)                # the chamfer as a share of the face's u
        rings.append([tuple(surface(u0, z, -SINK)), tuple(surface(u0, z, lift - chamfer)), tuple(surface(u0 + cu, z, lift)),
                      tuple(surface(u1 - cu, z, lift)), tuple(surface(u1, z, lift - chamfer)), tuple(surface(u1, z, -SINK))])
    return ring_loft(rings)


def seam_ring(z, w=0.008, proud=0.0025, sink=0.010):
    """A closed hairline band round the pod's section at z, w wide, standing proud of the skin."""
    sec = section(z)
    size = max(p.x for p in sec)
    lo, hi = 1.0 - sink / size, 1.0 + proud / size
    prof = [(lo, z - w / 2), (hi, z - w / 2), (hi, z + w / 2), (lo, z + w / 2)]
    return sweep_closed(prof, lambda k, zz: pod_ring(zz, k))


def mirrored(bm):
    """bm and its copy mirrored across x = 0 (kit.mirror keeps the winding outward)."""
    other = kit.copy(bm)
    kit.mirror(other, 'x')
    return kit.join(bm, other)


def outward(bm, surface):
    """Turns a sheet laid on surface (seams, tones) to face away from it, as seen from outside."""
    if not len(bm.faces):
        return bm
    flip = []
    for f in bm.faces:
        c = f.calc_center_median()
        n = surface(0.5, c.z, 0.01) - surface(0.5, c.z, 0.0)
        if f.normal.dot(n) < 0:
            flip.append(f)
    if flip:
        bmesh.ops.reverse_faces(bm, faces=flip)
    return bm


def clear_near(bm, centre, r):
    """Removes the faces of a thin sheet (seams, tones) within r of centre."""
    gone = [f for f in bm.faces if (f.calc_center_median() - Vector(centre)).length < r]
    bmesh.ops.delete(bm, geom=gone, context='FACES')
    return bm


def hex_ring(r, z, y0, n=HEX, turn=0.0):
    """A regular polygon r across the flats (corners on the left and right), at z round (0, y0)."""
    rc = r / math.cos(math.pi / n)
    return [(rc * math.cos(turn + 2 * math.pi * k / n), y0 + rc * math.sin(turn + 2 * math.pi * k / n), z) for k in range(n)]


def sweep_closed(profile, shape):
    """A closed tube: profile is a closed loop of (r, z) and shape(r, z) a ring; quads all round."""
    rings = [shape(r, z) for r, z in profile]
    bm = bmesh.new()
    made = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(made[0])
    for a, b in zip(made, made[1:] + made[:1]):
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    return outward_solid(bm)


def seams_on(stand, node, i, j, z0, z1, seed, tones=0.0, avoid=None, panel=(0.5, 1.1)):
    """Hairline seams and a few toned panels on the flat face (i, j) and its mirror, z0 to z1."""
    import shipkit
    surf = face(i, j)
    zs = zs_between(z0, z1)
    got = shipkit.seamed(surf, 0.0, 1.0, z0 + 0.02, z1 - 0.02, grid=([0.0, 1.0], zs), panel_size=panel, seed=seed, tones=tones)
    for k in ('seams', 'tones'):
        outward(got[k], surf)
        if avoid:
            for c, r in avoid:
                clear_near(got[k], c, r)
        got[k] = mirrored(got[k])
    stand.add(node, 'seam', got['seams'])
    if len(got['tones'].faces):
        stand.add(node, 'panel', got['tones'])


# The pod's faces by their points (pod_ring order): 0 left shoulder, 1 top's left edge, 2 spine,
# 3 top's right edge, 4 right shoulder, 5 right chine, 6 right keel corner, 7 left keel corner,
# 8 left chine. Left faces only; mirrored() makes the right.
TOP, UPPER, LOWER = (1, 2), (0, 1), (8, 0)

###############
# The pod
###############

def well_u(z):
    """The pod's section at z with the cockpit well cut out of its top: a U, closed over its floor."""
    pts = section(z)
    s, t, _, t2, s2, c2, b2, b, c = pts
    y_edge = t.y + (pts[2].y - t.y) * (1 - M.WELL['half'] / t.x) if t.x > M.WELL['half'] else t.y
    hw = M.WELL['half']
    ring = [Vector((hw, y_edge, z)), t, s, c, b, b2, c2, s2, t2, Vector((-hw, y_edge, z))]
    ring = chamfered(ring, keep=(0, 9))
    ring += [Vector((-hw, WELL_FLOOR + 0.04, z)), Vector((-hw + 0.04, WELL_FLOOR, z)),
             Vector((hw - 0.04, WELL_FLOOR, z)), Vector((hw, WELL_FLOOR + 0.04, z))]
    return [tuple(p) for p in ring]


def pod(stand):
    w0, w1 = M.WELL['z0'], M.WELL['z1']
    aft, _ = shell_loft(M.POD_AFT, w0 + 0.01)
    well = ring_loft([well_u(z) for z in zs_between(w0, w1)])
    fore, _ = shell_loft(w1 - 0.01, M.NOSE_JOINS[0])
    stand.add('pod', 'hull', aft, smooth=20)
    stand.add('pod', 'hull', well, smooth=20)
    stand.add('pod', 'hull', fore, smooth=20)
    # a steel coaming round the well's mouth, its wall going down into the well
    hw = M.WELL['half']
    for x0, x1, z0, z1 in ((hw - 0.035, hw + 0.012, w0, w1), (-hw - 0.012, -hw + 0.035, w0, w1)):
        stand.add('pod', 'steel', kit.box(x1 - x0, 0.06, z1 - z0, at=((x0 + x1) / 2, M.WELL['y'] - 0.02, (z0 + z1) / 2), bevel=0.004))
    for z in (w0 + 0.012, w1 - 0.012):
        stand.add('pod', 'steel', kit.box(2 * hw, 0.06, 0.035, at=(0.0, M.WELL['y'] - 0.025, z), bevel=0.004))

    # seams and toned panels, kept off the roundel and the wing's hinge patch
    roundel = (M.ROUNDEL['at'], 0.55)
    seams_on(stand, 'pod', *UPPER, M.POD_AFT, M.NOSE_JOINS[0], 3, tones=0.25, avoid=[roundel])
    seams_on(stand, 'pod', *LOWER, M.POD_AFT, M.NOSE_JOINS[0], 4, tones=0.0, avoid=[((0.94, 1.43, -0.64), 0.55)])
    seams_on(stand, 'pod', *TOP, M.POD_AFT, w0 - 0.05, 5, tones=0.3)

    # the orange discs on the upper flank faces
    up = face(*UPPER)
    zr = M.ROUNDEL['at'][2]
    uc = u_of(*UPPER, zr, *M.ROUNDEL['at'][:2])
    width = (up(1.0, zr) - up(0.0, zr)).length
    r = M.ROUNDEL['across']
    disc = [(uc + r * math.cos(a) / width, zr + r * math.sin(a)) for a in (2 * math.pi * k / 28 for k in range(28))]
    stand.add('pod', 'orange', mirrored(plate_on(up, disc)))
    ring = [(uc + (r + 0.045) * math.cos(a) / width, zr + (r + 0.045) * math.sin(a)) for a in (2 * math.pi * k / 28 for k in range(28))]
    stand.add('pod', 'rim', mirrored(plate_on(up, ring, lift=0.005)))
    tri = [(uc + 0.11 * math.cos(a) / width, zr + 0.11 * math.sin(a)) for a in (math.pi / 2 + 2 * math.pi * k / 3 for k in range(3))]
    stand.add('pod', 'hull', mirrored(plate_on(up, tri, lift=0.014)))
    # stepped angular plates on the pod's top behind the well and on the upper flanks
    top = face(*TOP)
    stand.add('pod', 'panel', mirrored(plate_on(top, [(0.05, -2.95), (0.55, -2.95), (0.80, -2.60), (0.80, -1.35), (0.05, -1.35)], lift=0.006)))
    stand.add('pod', 'plate', mirrored(plate_on(up, [(0.12, -2.90), (0.60, -2.90), (0.60, -1.75), (0.40, -1.55), (0.12, -1.55)], lift=0.006)))

    # gill slots on the upper flank under the canopy: a pale frame round five dark slots
    lo = face(*UPPER)
    for k in range(5):
        z = -0.55 + 0.20 * k
        stand.add('pod', 'recess', mirrored(plate_on(lo, [(0.28, z - 0.03), (0.62, z - 0.03), (0.62, z + 0.03), (0.28, z + 0.03)], lift=0.004)))
        stand.add('pod', 'lip', mirrored(strip_on(lo, 0.26, 0.64, z + 0.035, z + 0.06, lift=0.016, rows=1, chamfer=0.004)))
    stand.add('pod', 'panel', mirrored(strip_on(lo, 0.20, 0.70, -0.75, -0.66, lift=0.014, rows=1)))
    stand.add('pod', 'panel', mirrored(strip_on(lo, 0.20, 0.70, 0.36, 0.45, lift=0.014, rows=1)))
    # an access hatch low on each flank, ahead of the wing's hinge patch
    stand.add('pod', 'plate', mirrored(strip_on(face(*LOWER), 0.30, 0.70, 0.30, 0.95, lift=0.012, rows=1)))
    stand.add('pod', 'plate', mirrored(strip_on(face(*LOWER), 0.30, 0.70, -2.70, -1.90, lift=0.012, rows=1)))
    outlet(stand)


def outlet(stand):
    """The hexagonal engine outlet: a cowling faired out of the pod's aft section, a lip, a stepped
    steel throat open down the axis, six struts and six cold vanes."""
    ax, ay, az = M.OUTLET['at']
    cowl, lip = M.OUTLET['cowl'], M.OUTLET['lip']
    zl = az - 0.34                                          # the lip's face, z -4.23
    def fair(r, z):
        """12 points: the hexagon's corners and mid-flats at r; ahead of z -3.62 blended into the pod."""
        hexa = []
        rc = r / math.cos(math.pi / 6)
        for k in range(12):
            a = math.pi * k / 6
            rr = rc if k % 2 == 0 else r
            hexa.append(Vector((rr * math.cos(a), ay + rr * math.sin(a), z)))
        if z <= -3.75:
            return [tuple(p) for p in hexa]
        sec = section(max(z, M.POD[0][0]))
        poly = [(p.x, p.y) for p in sec]
        out = []
        t = min(1.0, (z + 3.75) / 1.15)                     # 0 at z -3.75, 1 at z -2.60
        k_blend = t * t * (3 - 2 * t)
        for p in hexa:
            d = Vector((p.x, p.y - ay)).normalized()
            q = _ray_poly(poly, (0.0, ay), d) * 0.985
            tgt = Vector((d.x * q, ay + d.y * q, z))
            out.append(tuple(p.lerp(tgt, k_blend) if q < r * 1.6 else p))
        return out
    profile = [(cowl, -2.60), (cowl, -2.90), (cowl, -3.15), (cowl, -3.35), (cowl, -3.50), (cowl, -3.62), (cowl, -3.80), (cowl * 0.93, -4.00), (lip + 0.02, zl + 0.02),
               (lip, zl), (lip - 0.05, zl), (lip - 0.05, -3.50), (lip - 0.05, -2.70)]
    stand.add('pod', 'hull', sweep_closed(profile, fair), smooth=20)
    # the bright lip, standing proud of the cowling's mouth
    ring = [(lip + 0.012, zl + 0.035), (lip + 0.012, zl - 0.012), (lip - 0.062, zl - 0.012), (lip - 0.062, zl + 0.035)]
    stand.add('pod', 'lip', sweep_closed(ring, lambda r, z: hex_ring(r, z, ay)))
    # the steel liner: a wall, a step, the narrower throat back to z -3.62
    liner = [(lip - 0.045, zl + 0.03), (lip - 0.045, -3.62), (THROAT, -3.62), (THROAT, -3.80), (lip - 0.095, -3.86), (lip - 0.095, zl + 0.03)]
    stand.add('pod', 'steel', sweep_closed(list(reversed(liner)), lambda r, z: hex_ring(r, z, ay)))
    # the bell's ribs: four rings standing off the liner's wall, and a dark heat-toned inner lip
    for zr in (zl + 0.07, zl + 0.15, zl + 0.23, zl + 0.31):
        rib = [(lip - 0.088, zr - 0.012), (lip - 0.088, zr + 0.012), (lip - 0.112, zr + 0.008), (lip - 0.112, zr - 0.008)]
        stand.add('pod', 'metal', sweep_closed(rib, lambda r, z: hex_ring(r, z, ay)))
    heat = [(lip - 0.06, zl + 0.03), (lip - 0.06, zl + 0.045), (lip - 0.102, zl + 0.045), (lip - 0.102, zl + 0.03)]
    stand.add('pod', 'steel', sweep_closed(heat, lambda r, z: hex_ring(r, z, ay)))
    # the dark ring round the page's disc, held off the axis
    back = [(0.11, -3.585), (0.11, -3.615), (THROAT + 0.01, -3.615), (THROAT + 0.01, -3.585)]
    stand.add('pod', 'recess', sweep_closed(back, lambda r, z: hex_ring(r, z, ay)))
    # six struts from the liner's wall to the throat's edge, and six cold vanes between them
    for k in range(6):
        a = math.pi / 6 + math.pi * k / 3
        c, s = math.cos(a), math.sin(a)
        p0 = Vector((THROAT * 0.93 * c, ay + THROAT * 0.93 * s, -3.98))
        p1 = Vector(((lip - 0.08) * c, ay + (lip - 0.08) * s, -3.98))
        bar = _bar(p0, p1, 0.022, 0.05)
        stand.add('pod', 'metal', bar)
        a2 = a + math.pi / 6
        c2, s2 = math.cos(a2), math.sin(a2)
        q0 = Vector(((THROAT + 0.01) * c2, ay + (THROAT + 0.01) * s2, -3.70))
        q1 = Vector(((lip - 0.10) * c2, ay + (lip - 0.10) * s2, -3.84))
        stand.add('pod', 'cold', _bar(q0, q1, 0.008, 0.07))


def _ray_poly(poly, o, d):
    """The distance from o along d to a closed polygon's edge."""
    best = 10.0
    ox, oy = o
    for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]):
        ex, ey = x2 - x1, y2 - y1
        den = d.x * ey - d.y * ex
        if abs(den) < 1e-9:
            continue
        t = ((x1 - ox) * ey - (y1 - oy) * ex) / den
        u = ((x1 - ox) * d.y - (y1 - oy) * d.x) / den
        if t > 0 and -1e-6 <= u <= 1 + 1e-6:
            best = min(best, t)
    return best


def _bar(p0, p1, half_w, half_h):
    """A square-ended bar from p0 to p1, half_w thick and half_h deep (along z, tilted to fit)."""
    d = (p1 - p0).normalized()
    side = d.cross(Vector((0, 0, 1)))
    if side.length < 1e-6:
        side = Vector((1, 0, 0))
    side.normalize()
    up = side.cross(d).normalized()
    rings = []
    for p in (p0, p1):
        rings.append([tuple(p + side * sx * half_w + up * sy * half_h) for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1))])
    return ring_loft(rings)

###############
# The nose
###############

def nose(stand):
    j0, j1, j2 = M.NOSE_JOINS
    shells = [('nose', j0, j1, 'hull'), ('nose_2', j1, j2, 'hull'), ('nose_3', j2, M.CAP, 'hull')]
    for k, (node, z0, z1, paint) in enumerate(shells):
        bm, _ = shell_loft(z0, z1)
        stand.add(node, paint, bm, smooth=20)
        # the joint where this shell meets the one behind: a hairline in 'seam', 8 mm wide
        stand.add(node, 'seam', seam_ring(z0 + 0.005), smooth=20)
        seams_on(stand, node, *UPPER, z0 + 0.03, z1 - 0.10, 11 + k, tones=0.3)
        seams_on(stand, node, *LOWER, z0 + 0.03, z1 - 0.10, 21 + k, tones=0.0)
        # the raised deck strips, fore and aft on the nose deck
        top = face(*TOP)
        for u0, u1 in ((0.18, 0.30), (0.52, 0.62)):
            stand.add(node, 'panel', mirrored(strip_on(top, u0, u1, z0 + 0.12, z1 - 0.16, rows=3)))
        stand.add(node, 'plate', mirrored(strip_on(face(*UPPER), 0.62, 0.86, z0 + 0.20, min(z1 - 0.20, z0 + 0.9), lift=0.012, rows=2)))
    # the orange dashes on the first shell's upper flank faces
    up = face(*UPPER)
    for (a, b) in M.DASHES:
        z = (a[2] + b[2]) / 2
        u0, u1 = sorted((u_of(*UPPER, z, a[0], a[1]), u_of(*UPPER, z, b[0], b[1])))
        stand.add('nose', 'orange', mirrored(plate_on(up, [(u0, z - 0.05), (u1, z - 0.05), (u1, z + 0.05), (u0, z + 0.05)])))
    # the bare grey cap, sunk at its back into the third shell, its front chamfered round the mouth
    zs = [M.CAP - 0.02, M.CAP + 0.015, M.CAP + 0.03] + [r[0] for r in M.POD if M.CAP + 0.03 < r[0] < M.NOSE - 0.05] + [M.NOSE - 0.04, M.NOSE]
    scales = [0.985, 0.985, 1.004] + [1.004] * (len(zs) - 5) + [1.004, 0.86]
    cap = ring_loft([pod_ring(z, s) for z, s in zip(zs, scales)])
    hw, y0, y1 = M.MOUTH['half'], M.MOUTH['y0'], M.MOUTH['y1']
    cutter = kit.box(2 * hw, y1 - y0, 0.30, at=(0.0, (y0 + y1) / 2, M.NOSE), bevel=0.0)
    cap = kit.carve(cap, cutter)
    stand.add('nose_3', 'cap', cap, smooth=20)
    stand.add('nose_3', 'recess', kit.box(2 * hw + 0.01, y1 - y0 + 0.01, 0.05, at=(0.0, (y0 + y1) / 2, M.NOSE - 0.165), bevel=0.0))
    # a seal ring where the cap meets the hull
    stand.add('nose_3', 'steel', ring_loft([pod_ring(M.CAP - 0.012, 0.99), pod_ring(M.CAP - 0.006, 1.004), pod_ring(M.CAP + 0.006, 1.004), pod_ring(M.CAP + 0.012, 0.99)]), smooth=20)
    # the anti-glare grey panel on the deck ahead of the cap, and a small toned hatch on each shell
    top = face(*TOP)
    stand.add('nose_3', 'plate', mirrored(plate_on(top, [(0.10, 5.70), (0.92, 5.70), (0.92, 6.42), (0.30, 6.42)], lift=0.006)))
    stand.add('nose_2', 'plate', mirrored(plate_on(top, [(0.08, 4.10), (0.70, 4.10), (0.78, 4.40), (0.78, 5.20), (0.08, 5.20)], lift=0.006)))
    stand.add('nose', 'panel', mirrored(plate_on(top, [(0.05, 2.20), (0.62, 2.20), (0.74, 2.45), (0.74, 3.30), (0.05, 3.30)], lift=0.006)))
    upl = face(*UPPER)
    for node, za, zb in (('nose', 2.05, 2.75), ('nose_2', 3.95, 4.55)):
        stand.add(node, 'panel', mirrored(plate_on(upl, [(0.15, za), (0.55, za), (0.70, za + 0.15), (0.70, zb), (0.15, zb)], lift=0.006)))

###############
# The canopy
###############

# The canopy's rows as measures.BUBBLE gives them, but for the height of the top over the sill: the
# frames (02, 04, 06) show the crown climbing aft into the fin housing and a long raked front pane
# from about z 0.2, where BUBBLE keeps a level roof to z 0.95. Sills, widths and the hinge stand.
CROWN = [(-2.25, 0.68), (-1.20, 0.665), (-0.40, 0.63), (0.20, 0.57), (0.95, 0.36), (1.40, 0.17), (1.85, 0.02)]


def bub_row(z):
    """measures.BUBBLE's row at z with this module's crown height."""
    row = M.row_at(M.BUBBLE, z)
    row[3] = M.row_at([list(c) for c in CROWN], z)[1]
    return row


def bubble(z, grow=0.0):
    """The canopy's outer line at z as an open polyline, sill left to sill right, grown outward."""
    _, hw, yb, h, top = bub_row(z)
    hw += grow
    h += grow
    tw = hw * top
    c = min(0.03, h * 0.3)
    return [(hw, yb), (tw + c * 0.6, yb + h - c), (tw - c, yb + h), (-tw + c, yb + h), (-tw - c * 0.6, yb + h - c), (-hw, yb)]


def thin(z, out_grow, in_grow, floor=None):
    """A closed thin section between two bubble lines (out_grow over in_grow), or a solid one to floor."""
    outer = [(x, y, z) for x, y in bubble(z, out_grow)]
    if floor is not None:
        return outer + [(-outer[-1][0], floor, z)][:0] + [(outer[-1][0], floor, z), (outer[0][0], floor, z)]
    inner = [(x, y, z) for x, y in reversed(bubble(z, in_grow))]
    return outer + inner


def band(z0, z1, out_grow, in_grow, rows=1, solid=False):
    zs = [z0 + (z1 - z0) * k / rows for k in range(rows + 1)]
    return ring_loft([thin(z, out_grow, in_grow, floor=(bub_row(z)[2] + 0.005) if solid else None) for z in zs])


def canopy(stand):
    g0, g1 = M.GLASS
    zb = [r[0] for r in M.BUBBLE]
    zs = sorted(set([g0 + 0.02, g1 - 0.02] + [z for z in zb if g0 < z < g1] + [g0 + (g1 - g0) * k / 8 for k in range(1, 8)]))
    glass = ring_loft([thin(z, 0.0, -GLASS_T) for z in zs])
    stand.add('canopy', 'glass', glass, smooth=30)
    # the frame: solid ends, the brow band, a mid hoop and the sill rails, standing over the glass
    a0 = M.BUBBLE[0][0]
    stand.add('canopy', 'rim', band(a0, g0 + 0.06, 0.03, -0.02, rows=2, solid=True), smooth=25)
    stand.add('canopy', 'rim', band(g1 - 0.06, M.BUBBLE[-1][0] - 0.01, 0.03, -0.02, rows=3, solid=True), smooth=25)
    stand.add('canopy', 'rim', band(M.BROW - 0.02, M.BROW + 0.02, 0.018, -0.02, rows=1), smooth=25)
    for side in (1, -1):
        rings = []
        for z in [a0 + 0.02] + [z for z in zb if a0 < z < M.BUBBLE[-1][0]] + [M.BUBBLE[-1][0] - 0.03]:
            _, hw, yb, h, top = bub_row(z)
            k = min(1.0, h / 0.2)
            x0, x1 = side * (hw - 0.045 * k), side * (hw + 0.022)
            pts = [(x1, yb - 0.01, z), (x1, yb + 0.03 * k + 0.008, z), (x0, yb + 0.045 * k + 0.008, z), (x0, yb - 0.01, z)]
            rings.append(pts if side > 0 else list(reversed(pts)))
        stand.add('canopy', 'rim', ring_loft(rings), smooth=25)
        # latches along the sill
        for z in (-1.20, -0.10, 0.80):
            _, hw, yb, h, top = bub_row(z)
            stand.add('canopy', 'metal', plate_on(lambda u, v, off=0.0: Vector((side * (hw + 0.022 + off), yb + u, v)), [(0.004, z - 0.04), (0.024, z - 0.04), (0.024, z + 0.04), (0.004, z + 0.04)], lift=0.006, sink=0.004))
    # the hinge knuckles at the aft top
    hx, hy, hz = M.CANOPY_HINGE
    for x in (-0.19, 0.19):
        stand.add('canopy', 'steel', kit.cylinder(0.045, 0.11, at=(x, hy, hz + 0.02), axis='x', segments=24, bevel=0.006))
        stand.add('canopy', 'metal', kit.cylinder(0.022, 0.15, at=(x, hy, hz + 0.02), axis='x', segments=16, bevel=0.003))
    # the green lamp in its dark recess on the front pane, under the brow
    lz = M.LAMP['at'][2]
    pa, pb = (M.BROW, _crown(M.BROW)), (M.BUBBLE[4][0], _crown(M.BUBBLE[4][0]))
    lz = max(lz, M.BROW + 0.06)
    slope = (pb[1] - pa[1]) / (pb[0] - pa[0])
    ly = pa[1] + slope * (lz - pa[0])
    tilt = math.degrees(math.atan(-slope))
    rec = kit.box(0.38, 0.03, 0.08, at=(0.0, 0.0, 0.0), bevel=0.004)
    lamp = kit.box(M.LAMP['wide'], 0.03, 0.035, at=(0.0, 0.012, 0.0), bevel=0.003)
    for bm, paint in ((rec, 'recess'), (lamp, 'lamp_green')):
        kit.turn(bm, 'x', tilt)
        kit.move(bm, 0.0, ly + 0.025, lz)
        stand.add('canopy', paint, bm)


def _crown(z):
    _, hw, yb, h, top = bub_row(z)
    return yb + h

###############
# The fin housing
###############

def fin(stand):
    def low(z):
        if z > -3.55:
            return M.row_at(M.POD, max(z, M.POD[0][0]))[8] - 0.03
        if z > -4.16:
            return 1.88 + (2.33 - 1.88) * (z + 3.55) / (-4.16 + 3.55)
        return 2.33 + (3.48 - 2.33) * (z + 4.16) / (M.TAIL + 4.16)

    def high(z):
        return 3.37 + (3.48 - 3.37) * (z + 2.25) / (M.TAIL + 2.25)

    def ring(z):
        lo, hi = low(z), high(z)
        fl, fh = max(0.025, M.fin_half(z, lo)), max(0.02, M.fin_half(z, hi))
        c = min(0.02, (hi - lo) * 0.2, fh * 0.4)
        return [(fl, lo, z), (fh, hi - c, z), (fh - c, hi, z), (-fh + c, hi, z), (-fh, hi - c, z), (-fl, lo, z)]
    zs = [-2.25, -2.32, -2.6, -2.9, -3.2, -3.4, -3.55, -3.75, -3.95, -4.16, -4.35, -4.50, -4.60]
    stand.add('tail', 'hull', ring_loft([ring(z) for z in zs]), smooth=20)

    def flank(u, v, off=0.0):
        """The fin's left flank: u along z, v height; off along its outward normal."""
        x = M.fin_half(u, v)
        dx = (M.fin_half(u, v + 0.01) - M.fin_half(u, v - 0.01)) / 0.02
        n = Vector((1.0, -dx, 0.0)).normalized()
        return Vector((x, v, u)) + n * off
    # a raised panel along the roof's edge and the red mark with its underline on each flank
    stand.add('tail', 'panel', mirrored(plate_on(flank, [(-2.40, 3.12), (-3.90, 3.20), (-3.90, 3.27), (-2.40, 3.20)], lift=0.012)))
    my, mz = M.FIN_MARK['at']
    stripe = [(-0.46, 0.17), (0.30, -0.06), (0.40, -0.17), (0.18, -0.17), (-0.56, 0.06)]   # a plain swept bar, no emblem
    mark = [(mz + u, my + v) for u, v in stripe]
    if _area(mark) < 0:
        mark.reverse()
    stand.add('tail', 'red', mirrored(plate_on(flank, mark)))
    line = [(mz - 0.59, my - 0.25), (mz - 0.23, my - 0.29), (mz + 0.22, my - 0.25)]
    under = [(u, v - 0.017) for u, v in line] + [(u, v + 0.017) for u, v in reversed(line)]
    stand.add('tail', 'red', mirrored(plate_on(flank, under)))
    # hairline seams across the flank
    for z in (-2.95, -3.75):
        stand.add('tail', 'seam', mirrored(plate_on(flank, [(z - 0.004, low(z) + 0.04), (z + 0.004, low(z) + 0.04), (z + 0.004, high(z) - 0.05), (z - 0.004, high(z) - 0.05)], lift=0.0025, sink=0.004)))


def _area(poly):
    return sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1])) / 2


def build(stand):
    pod(stand)
    nose(stand)
    canopy(stand)
    fin(stand)
