"""The Ranger's stern block, aft of the wing's joint: the last 1.15 m of the hull.

Builds, in the contract's frame (+z nose, +y up, deck y 0, +x port), between M.Z_JOIN (z -9.45) and
the stern face M.STERN (z -10.6):
- node 'body': the outer shell lofted between M.section() at Z_JOIN and at STERN in the wing's paint
  bands; the dark stern face with the two bays and the doorway open in it; each bay a closed tub
  (stepped walls narrowing to a floor) with a thick two-tone lip, a ribbed exchanger on its floor,
  a splitter plate and mouth bolts; the pale door module with its rounded jamb, sill, hollow,
  back wall and yellow handles; the two port lobes with four rimmed wells each; the registry
  tiles; the ribbed grille and pale slat bands on top; the blocked flank patches.
- node 'door': the banded door slab on two hinge barrels, shut in the doorway.
- node 'pressure': the round spoked pressure face seated on the door.
- node 'steps': the two steps, modelled let down aft of the sill.

For the page:
- Registry tiles: middles M.REGISTRY (x -2.32 and 2.32, y 2.405), 1.64 x 0.155, facing -z, aft face
  at z STERN - 0.008: RF-31D and the NASA roundel.
- Module head: flat between y 2.50 and 2.70 on the module's aft face (z M.MODULE_Z), RF-31D at
  x 0.60, roundel at x -0.73, facing -z.
- EMERGENCY placards: flat module face at (x -0.69 and 0.69, y 0.42), facing -z.
- Flag: a flat spot 0.14 x 0.08 on the pressure face's plate at (x -0.29, y 1.32), facing -z,
  between the rings, no spoke across it (spokes start 15 degrees off the horizontal).
- Doorway: open behind the hollow (z STERN + 0.33), so the open door shows the airlock room.
- Flames: the bay mouths are centred on M.ENGINES.
"""
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

S = M.STERN
CORNER = 6                                                  # segments in a rounded corner


# Outlines in the (x, y) plane ------------------------------------------------------------------

def rounded(cx, cy, w, h, r, seg=CORNER, step=0.18):
    """A rounded rectangle anticlockwise, its straight sides cut every step metres."""
    pts = []
    corners = [(cx + w / 2 - r, cy + h / 2 - r, 0.0), (cx - w / 2 + r, cy + h / 2 - r, 90.0),
               (cx - w / 2 + r, cy - h / 2 + r, 180.0), (cx + w / 2 - r, cy - h / 2 + r, 270.0)]
    for i, (x, y, a0) in enumerate(corners):
        for j in range(seg + 1):
            a = math.radians(a0 + 90.0 * j / seg)
            pts.append((x + r * math.cos(a), y + r * math.sin(a)))
        nx, ny, _ = corners[(i + 1) % 4]
        last = pts[-1]
        nxt_a = math.radians(corners[(i + 1) % 4][2])
        nxt = (nx + r * math.cos(nxt_a), ny + r * math.sin(nxt_a))
        n = max(1, int(math.hypot(nxt[0] - last[0], nxt[1] - last[1]) / step))
        for k in range(1, n):
            t = k / n
            pts.append((last[0] + (nxt[0] - last[0]) * t, last[1] + (nxt[1] - last[1]) * t))
    return pts


def area(pts):
    return 0.5 * sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1]))


def ccw(pts):
    return pts if area(pts) > 0 else list(reversed(pts))


def normals(pts, closed=True):
    """Outward unit normals of an anticlockwise outline, mitred."""
    n = len(pts)
    out = []
    for i in range(n):
        p = Vector(pts[i])
        a = Vector(pts[i - 1]) if (closed or i > 0) else p - (Vector(pts[i + 1]) - p)
        b = Vector(pts[(i + 1) % n]) if (closed or i < n - 1) else p + (p - Vector(pts[i - 1]))
        e0, e1 = (p - a).normalized(), (b - p).normalized()
        n0, n1 = Vector((e0.y, -e0.x)), Vector((e1.y, -e1.x))
        m = (n0 + n1)
        m = m.normalized() if m.length > 1e-6 else n0
        c = max(0.5, m.dot(n0))
        out.append((m.x / c, m.y / c))
    return out


def offset(pts, d):
    ns = normals(pts)
    return [(p[0] + n[0] * d, p[1] + n[1] * d) for p, n in zip(pts, ns)]


def inside(p, poly):
    x, y = p
    hit = False
    for (x0, y0), (x1, y1) in zip(poly, poly[1:] + poly[:1]):
        if (y0 > y) != (y1 > y) and x < x0 + (y - y0) * (x1 - x0) / (y1 - y0):
            hit = not hit
    return hit


def edge_distance(p, poly):
    best = 1e9
    P = Vector(p)
    for a, b in zip(poly, poly[1:] + poly[:1]):
        A, B = Vector(a), Vector(b)
        t = max(0.0, min(1.0, (P - A).dot(B - A) / max((B - A).length_squared, 1e-12)))
        best = min(best, (A + (B - A) * t - P).length)
    return best


def clamp_into(pts, centre, poly, margin):
    """Each point pulled toward centre until it lies margin inside poly."""
    out = []
    c = Vector(centre)
    for p in pts:
        P = Vector(p)
        ok = lambda q: inside(q, poly) and edge_distance(q, poly) >= margin
        if ok(tuple(P)):
            out.append(p)
            continue
        lo, hi = 0.0, 1.0                                   # fraction of the way from centre to p
        for _ in range(24):
            mid = (lo + hi) / 2
            if ok(tuple(c + (P - c) * mid)):
                lo = mid
            else:
                hi = mid
        q = c + (P - c) * lo
        out.append((q.x, q.y))
    return out


STERN_RIDGE = 1.05                                          # the ridge at the stern face: M.AIRFRAME has 1.45, lowered here
                                                            # so the dark outer panel drops broad to the tip (frames 16, 17)


def section(z, side=1):
    """M.section() with the ridge (and the cloth and bevel that hang from it) running from the tip's
    ridge at Z_JOIN down to STERN_RIDGE at the stern face, not up to the table's 1.45."""
    base = M.section(z, side)
    if z >= M.Z_JOIN:
        return base
    _, top, white, shoulder, _, chine, under, low = M.row(z)
    t = (M.Z_JOIN - z) / (M.Z_JOIN - S)
    ridge = M.row(M.Z_JOIN)[4] + (STERN_RIDGE - M.row(M.Z_JOIN)[4]) * t
    wide = max(white + 0.001, M.span(z))
    band = wide - white
    blend = min(0.82, 0.43 + band * 0.09)
    cloth = white + band * (0.58 + 0.12 * math.sin(0.24 * (z + 7)))
    bevel = min(0.32, band * 0.53)
    bevel_y = max(under + 0.10, ridge - 0.26 * min(1.0, band / 0.6))
    return [base[0], base[1], (side * cloth, shoulder + (ridge - 0.16 - shoulder) * blend), (side * wide, ridge),
            (side * (wide - bevel), bevel_y), base[5], base[6]]


def stern_outline(z, deck_cuts=6):
    """The hull's whole section at z as an anticlockwise (x, y) outline, the deck following its crown."""
    port = section(z, 1)
    stbd = section(z, -1)
    white = port[1][0]
    deck_p = [(white * k / deck_cuts, M.deck_y(white * k / deck_cuts, z)) for k in range(1, deck_cuts)]
    loop = [port[0]] + deck_p + port[1:6] + [port[6]] + list(reversed(stbd[1:6])) + [(-x, y) for x, y in reversed(deck_p)]
    return ccw(loop)


# Solids ---------------------------------------------------------------------------------------

def outward(bm):
    """Winds a closed solid outward by its signed volume (recalc_face_normals misjudges thin plates)."""
    vol = 0.0
    for f in bm.faces:
        vs = [v.co for v in f.verts]
        for k in range(1, len(vs) - 1):
            vol += vs[0].dot(vs[k].cross(vs[k + 1]))
    if vol < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


def sweep(pts, profile, closed=True, caps=True):
    """A solid swept round an anticlockwise outline: profile is (offset out, z) points; with caps the
    first and last rings are closed by faces (an open profile), else the profile is a closed section."""
    ns = normals(pts, closed)
    bm = bmesh.new()
    rings = [[bm.verts.new((p[0] + n[0] * o, p[1] + n[1] * o, z)) for p, n in zip(pts, ns)] for o, z in profile]
    n = len(pts)
    pairs = list(zip(rings, rings[1:])) + ([] if caps else [(rings[-1], rings[0])])
    for a, b in pairs:
        for k in range(n if closed else n - 1):
            k1 = (k + 1) % n
            bm.faces.new((a[k], a[k1], b[k1], b[k]))
    if caps and closed:
        bm.faces.new(rings[0])
        bm.faces.new(list(reversed(rings[-1])))
    if not closed:
        bm.faces.new([r[0] for r in rings])
        bm.faces.new([r[-1] for r in reversed(rings)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return outward(bm) if caps else bm


def slab(outer, holes, z_aft, z_fore, bevel=0.0):
    """A flat slab between z_aft and z_fore, its outline outer with holes through it."""
    bm = bmesh.new()
    edges = []
    for loop in [outer] + holes:
        vs = [bm.verts.new((x, y, z_aft)) for x, y in loop]
        for a, b in zip(vs, vs[1:] + vs[:1]):
            edges.append(bm.edges.new((a, b)))
    bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=edges)
    made = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])
    bmesh.ops.translate(bm, vec=(0, 0, z_fore - z_aft), verts=[g for g in made['geom'] if isinstance(g, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    outward(bm)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=[e for e in bm.edges if not e.is_wire and e.calc_face_angle(0) > 0.5], offset=bevel,
                        segments=1, affect='EDGES', profile=0.5, clamp_overlap=True)
    return bm


def prism(loop_a, loop_b):
    """A closed solid between two 3D loops of the same count (a ring of quads and two caps)."""
    bm = bmesh.new()
    a = [bm.verts.new(p) for p in loop_a]
    b = [bm.verts.new(p) for p in loop_b]
    n = len(a)
    for k in range(n):
        bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return outward(bm)


def skin_band(z_rings, chain, thick=0.03):
    """One paint band of the shell: the polyline chain (indices into each ring's points) as a plate
    thick deep under the surface, from ring to ring along z (each ring: (z, points, sink))."""
    bm = bmesh.new()
    rows = []
    out_n = {}
    for z, pts, sink in z_rings:
        ns = normals(pts)                                             # sink along the outline's own inward normal: toward a
        outer, inner = [], []                                         # fixed middle, the flat tips' inner face rose through the skin
        for i in chain:
            x, y = pts[i]
            d = -Vector(ns[i])
            outer.append(bm.verts.new((x + d.x * sink, y + d.y * sink, z)))
            out_n[outer[-1]] = Vector((-d.x, -d.y, 0.0))
            inner.append(bm.verts.new((x + d.x * (sink + thick), y + d.y * (sink + thick), z)))
        rows.append(outer + list(reversed(inner)))
    n = len(rows[0])
    half = len(chain)
    for a, b in zip(rows, rows[1:]):
        for k in range(n):
            bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    bm.faces.new(list(reversed(rows[0])))                             # caps wound against the sides' shared edges
    bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return outward(bm)                                                # wound by volume: the score misread the flat tips


def bolt(at, r=0.018, h=0.014, axis='-z', sides=6):
    bm = kit.lathe([(0, 0), (r, 0), (r * 0.7, h), (0, h)], sides)
    shipkit.aim(bm, axis)
    return kit.move(bm, *at)


def bar(p0, p1, r=0.016):
    return shipkit.beam(Vector(p0), Vector(p1), r, segments=6)


# The parts ------------------------------------------------------------------------------------

def shell(stand):
    zf = M.Z_JOIN + 0.01
    ring_f, ring_j, ring_s = stern_outline(zf), stern_outline(M.Z_JOIN), stern_outline(S)
    rings = [(zf, ring_f, 0.004), (M.Z_JOIN, ring_j, 0.0), (S, ring_s, 0.0)]
    n = len(ring_s)
    port = section(S, 1)
    idx = {p: min(range(n), key=lambda i: (Vector(ring_s[i]) - Vector(p)).length) for p in port[1:6]}
    sidx = {p: min(range(n), key=lambda i: (Vector(ring_s[i]) - Vector((-p[0], p[1]))).length) for p in port[1:6]}
    w, c, r, b, ch = port[1], port[2], port[3], port[4], port[5]
    span = lambda i, j: [k % n for k in range(i, j + 1)] if j >= i else [k % n for k in range(i, j + n + 1)]
    crown = max(range(n), key=lambda i: ring_s[i][1] - abs(ring_s[i][0]))
    keel = min(range(n), key=lambda i: ring_s[i][1] + abs(ring_s[i][0]))
    through = lambda i, j, k: span(i, j) if k in span(i, j) else span(j, i)       # the way round that passes k
    # The ring runs anticlockwise (x right, y up): from the port white edge down the port side to the keel,
    # across, up the starboard side, over the crown.
    bands = [
        ('hull', through(sidx[w], idx[w], crown)),                    # was the long way round: under the belly
        ('weave', span(*sorted((idx[w], idx[c])))),
        ('edge', span(*sorted((idx[c], idx[b])))),
        ('flank', span(*sorted((idx[b], idx[ch])))),
        ('belly', through(idx[ch], sidx[ch], keel)),                  # was the long way round: over the deck
        ('weave', span(*sorted((sidx[w], sidx[c])))),
        ('edge', span(*sorted((sidx[c], sidx[b])))),
        ('flank', span(*sorted((sidx[b], sidx[ch])))),
    ]
    for paint, chain in bands:
        stand.add('body', paint, skin_band(rings, chain))
    return ring_s


def bay_outline(cx, cy, face):
    w, h, r, _ = M.BAY
    pts = rounded(cx, cy, w, h, r, seg=5, step=0.32)
    return ccw(clamp_into(pts, (cx, cy - 0.1), face, 0.10))


def bay(stand, cx, cy, outline):
    floor_z = S + 0.86
    tub = sweep(outline, [(-0.24, floor_z), (-0.085, S + 0.125), (0.0, S + 0.125),
                          (0.0, S + 0.004), (0.035, S + 0.004), (0.035, S + 0.88)])
    stand.add('body', 'throat', tub)
    # The lip: a rim standing 6 cm aft of the face, its edges rounded; pale over the middle, dark under.
    lip_prof = [(0.0, S + 0.02), (-0.004, S - 0.048), (0.04, S - 0.064), (0.085, S - 0.048), (0.085, S + 0.02)]
    up = [i for i, p in enumerate(outline) if p[1] >= cy]
    k0 = up[0]
    order = outline[k0:] + outline[:k0]
    split = next(i for i, p in enumerate(order) if p[1] < cy)
    upper, lower = order[:split + 1], order[split - 1:] + order[:1]
    ns = dict(zip(outline, normals(outline)))
    for paint, arc in (('wrap', upper), ('edge', lower)):
        bm = bmesh.new()
        rings = [[bm.verts.new((p[0] + ns[p][0] * o, p[1] + ns[p][1] * o, z)) for p in arc] for o, z in lip_prof]
        for a, b in zip(rings, rings[1:] + rings[:1]):
            for k in range(len(arc) - 1):
                bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
        bm.faces.new([rg[0] for rg in rings])
        bm.faces.new([rg[-1] for rg in reversed(rings)])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        stand.add('body', paint, bm, smooth=50)
    # The exchanger: twelve horizontal ribs on the floor, 3 cm of relief.
    floor = offset(outline, -0.24)
    ys = [p[1] for p in floor]
    y0, y1 = min(ys) + 0.06, max(ys) - 0.06
    ribs = []
    for k in range(12):
        y = y0 + (y1 - y0) * (k + 0.5) / 12
        xs = []
        for a, b in zip(floor, floor[1:] + floor[:1]):
            if (a[1] - y) * (b[1] - y) < 0:
                xs.append(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]))
        if len(xs) >= 2:
            xa, xb = min(xs) + 0.05, max(xs) - 0.05
            ribs.append(kit.box(xb - xa, 0.034, 0.05, at=((xa + xb) / 2, y, floor_z - 0.012), bevel=0.0))
    stand.add('body', 'ribs', kit.join(*ribs))
    frame_bars = [kit.box(0.05, y1 - y0 + 0.1, 0.06, at=(cx + s * 0.55, (y0 + y1) / 2, floor_z - 0.02), bevel=0.0) for s in (-1, 1)]
    stand.add('body', 'steel', kit.join(*frame_bars))
    # The splitter across the bay, sloping back and down from the mouth's lower third.
    bottom = min(p[1] for p in outline)
    yA, zA = bottom + M.BAY[1] / 3, S + 0.16
    yB, zB = bottom + 0.14, S + 0.72
    prof = [(zA - 0.04, yA), (zA - 0.028, yA + 0.028), (zA, yA + 0.04), (zB, yB + 0.014), (zB, yB - 0.014),
            (zA, yA - 0.04), (zA - 0.028, yA - 0.028)]
    stand.add('body', 'ribs', kit.extrude(prof, 2.04, bevel=0.006, plane='zy', at=(cx, 0, 0)))
    struts = [bar((cx + s, yB, zB - 0.05), (cx + s, bottom + 0.0, zB + 0.05), 0.022) for s in (-0.9, 0.9)]
    stand.add('body', 'steel', kit.join(*struts))
    # A bolt either side of the mouth at mid height.
    xs = [p[0] for p in outline if abs(p[1] - cy) < 0.45]
    bolts = [bolt((x + s * 0.045, cy, S - 0.062), r=0.024, h=0.016, sides=6) for x, s in ((min(xs), -1), (max(xs), 1))]
    stand.add('body', 'fastener', kit.join(*bolts))


def doorway():
    hw, h, _ = M.DOORWAY
    return rounded(0.0, M.DECK + h / 2, 2 * hw, h, 0.14, seg=4, step=0.5)


def module(stand, door):
    mz = M.MODULE_Z
    outer = ccw([tuple(p) for p in M.MODULE])
    stand.add('body', 'hull', slab(outer, [list(reversed(door))], mz, mz + 0.13), smooth=30)
    # Jamb: a 9 cm trim border round the doorway, open under the sill.
    jamb = sweep(door, [(0.0, mz + 0.02), (0.0, mz - 0.026), (0.09, mz - 0.026), (0.09, mz + 0.02)], caps=False)
    stand.add('body', 'trim', jamb, smooth=50)
    # The hollow's walls and its back wall (the page hides the back wall to show the room).
    hollow = sweep(door, [(0.0, mz + 0.02), (0.0, S + 0.33), (0.03, S + 0.33), (0.03, mz + 0.02)], caps=False)
    stand.add('body', 'frame', hollow)
    hw, h, d = M.DOORWAY
    # No back wall across the hollow: the shut door closes it, and open it shows the airlock room,
    # whose floor the owner walks to within 8 cm of the hollow's end.
    stand.add('body', 'rubber', kit.box(2 * hw + 0.12, 0.11, 0.16, at=(0, M.DECK - 0.05, mz - 0.01), bevel=0.012))
    # Yellow handles under the door, and the oval ports beside the face.
    hs = []
    for x in (-0.43, 0.43):
        a, b = (x - 0.06, 0.255, mz), (x + 0.06, 0.48, mz)
        hs += [bar((a[0], a[1], mz + 0.01), (a[0], a[1], mz - 0.06)), bar((a[0], b[1], mz + 0.01), (a[0], b[1], mz - 0.06)),
               bar((a[0], a[1], mz - 0.06), (a[0], b[1], mz - 0.06))]
    stand.add('body', 'handle', kit.join(*hs))
    for x in (-0.69, 0.69):
        sock = kit.cylinder(0.075, 0.03, at=(x, 1.32, mz - 0.005), axis='z', segments=12, bevel=0.0)
        kit.scale(sock, 1.0, 1.3, 1.0, about=(x, 1.32, mz))
        stand.add('body', 'rubber', sock)


def face(stand, outline, bays, door):
    stand.add('body', 'edge', slab(offset(outline, -0.02), [list(reversed(b)) for b in bays] + [list(reversed(offset(door, 0.03)))],
                                   S, S + 0.05))


def door_slab(stand):
    hx, hy, hz = M.DOOR_HINGE
    w, h, t = M.DOOR_SLAB
    cx, cy = hx - w / 2 - 0.004, M.DECK + 0.018 + h / 2
    stand.add('door', 'hull', kit.box(w, h, t, at=(cx, cy, hz), bevel=0.015))
    bands = [kit.box(w + 0.012, 0.13, t + 0.014, at=(cx, M.DECK + up, hz), bevel=0.006) for up in (0.55, 1.45)]
    stand.add('door', 'rubber', kit.join(*bands))
    hinge = []
    for up in (0.24, 1.74):
        hinge.append(kit.cylinder(0.055, 0.24, at=(hx + 0.02, M.DECK + up, hz), axis='y', segments=12, bevel=0.008))
        hinge.append(kit.box(0.16, 0.2, t + 0.02, at=(hx - 0.07, M.DECK + up, hz), bevel=0.006))
    stand.add('door', 'steel', kit.join(*hinge))
    gx = hx - w + 0.08
    zg = hz - t / 2
    grip = [bar((gx, M.DECK + 0.86, zg + 0.01), (gx, M.DECK + 0.86, zg - 0.06), 0.014),
            bar((gx, M.DECK + 1.14, zg + 0.01), (gx, M.DECK + 1.14, zg - 0.06), 0.014),
            bar((gx, M.DECK + 0.86, zg - 0.06), (gx, M.DECK + 1.14, zg - 0.06), 0.018)]
    stand.add('door', 'handle', kit.join(*grip))


def pressure_face(stand):
    px, py, pz = M.PRESSURE
    R = M.PRESSURE_R
    z0 = M.DOOR_HINGE[2] - M.DOOR_SLAB[2] / 2 + 0.01            # seated 1 cm into the door's aft face
    seg = 32

    def ring(profile, sides=seg):
        bm = kit.lathe(profile, sides, closed=True)
        shipkit.aim(bm, '-z')
        return kit.move(bm, px, py, z0)

    stand.add('pressure', 'rubber', ring([(R - 0.03, 0.0), (R, 0.0), (R - 0.008, 0.05)]), smooth=40)
    # A thick pale rim round a dark floor, so the wheel reads from across the hangar (frame 16).
    stand.add('pressure', 'trim', ring([(R - 0.125, 0.0), (R - 0.022, 0.0), (R - 0.035, 0.095), (R - 0.115, 0.09)]), smooth=40)
    plate = kit.lathe([(0, 0), (R - 0.115, 0), (R - 0.115, 0.05), (0, 0.05)], seg)
    shipkit.aim(plate, '-z')
    stand.add('pressure', 'edge', kit.move(plate, px, py, z0))
    rim_bolts = []
    for k in range(12):
        a = math.tau * (k + 0.5) / 12
        rim_bolts.append(bolt((px + (R - 0.075) * math.cos(a), py + (R - 0.075) * math.sin(a), z0 - 0.093), r=0.014, h=0.012, sides=4))
    stand.add('pressure', 'fastener', kit.join(*rim_bolts))
    stand.add('pressure', 'trim', kit.join(ring([(0.185, 0.04), (0.215, 0.04), (0.2, 0.075)], 24),
                                           ring([(0.362, 0.04), (0.398, 0.04), (0.38, 0.078)])), smooth=60)
    hub = kit.cylinder(0.075, 0.07, at=(px, py, z0 - 0.07), axis='z', segments=16, bevel=0.0)
    spokes, bolts = [], []
    for k in range(12):
        a = math.radians(15 + 30 * k)
        d = Vector((math.cos(a), math.sin(a), 0))
        p0 = Vector((px, py, z0 - 0.06)) + d * 0.09
        p1 = Vector((px, py, z0 - 0.06)) + d * 0.44
        sp = kit.box(0.032, 0.35, 0.022, at=(0, 0, 0), bevel=0.0)
        kit.turn(sp, 'z', math.degrees(a) - 90)
        mid = (p0 + p1) / 2
        spokes.append(kit.move(sp, mid.x, mid.y, mid.z))
        for rr in ():
            q = Vector((px, py, 0)) + d * rr
            bolts.append(bolt((q.x, q.y, z0 - 0.075), r=0.014, h=0.012, sides=5))
    stand.add('pressure', 'trim', kit.join(hub, *spokes))
    bars = []
    for s in (-1, 1):
        x = px + s * 0.42
        for y in (py - 0.09, py + 0.09):
            bars.append(bar((x, y, z0 - 0.04), (x, y, z0 - 0.1), 0.012))
        bars.append(bar((x, py - 0.11, z0 - 0.1), (x, py + 0.11, z0 - 0.1), 0.015))
    stand.add('pressure', 'handle', kit.join(*bars))


def steps(stand):
    hw, run, rise = M.STEP
    parts, rub = [], []
    for k in range(2):
        y = M.DECK - rise * k
        z_a, z_b = S - run * k, S - run * (k + 1)
        parts.append(kit.box(2 * hw, 0.05, run, at=(0, y - 0.025, (z_a + z_b) / 2), bevel=0.008))
        rub.append(kit.box(2 * hw - 0.06, 0.012, 0.05, at=(0, y + 0.002, z_b + 0.03), bevel=0.003))
    # Stringers tucked under each tread, inboard of its edge, so nothing stands over the ground a foot reaches off the side.
    rails = []
    for k in range(2):
        y = M.DECK - rise * k - 0.075
        for s in (-1, 1):
            x = s * (hw - 0.05)
            rails.append(shipkit.beam(Vector((x, y, S - run * k - 0.02)), Vector((x, y, S - run * (k + 1) + 0.02)), 0.025, square=True))
    stand.add('steps', 'steel', kit.join(*parts, *rails))
    stand.add('steps', 'rubber', kit.join(*rub))


def lobe(stand, side):
    """A rounded fairing faired into the stern corner (frame 15): its aft face carries the four ports as
    wells sunk into the solid, the two big ones in raised 'frame' rims over 'recess' floors."""
    L, H, BULGE = 1.38, 0.66, 0.25
    out = ccw(rounded(0, 0, L, H, 0.24, seg=3, step=0.5))
    # Profile (offset out, local z): the base flares and sinks forward into the hull; the aft face
    # (local z 0, facing -z) turns over a 4 cm round edge.
    prof = [(0.06, BULGE + 0.06), (0.0, BULGE * 0.45), (-0.012, 0.012), (-0.04, 0.0)]
    ns = normals(out)
    bm = bmesh.new()
    rings = [[bm.verts.new((p[0] + n[0] * o, p[1] + n[1] * o, z)) for p, n in zip(out, ns)] for o, z in prof]
    m = len(out)
    for ra, rb in zip(rings, rings[1:]):
        for k in range(m):
            bm.faces.new((ra[k], ra[(k + 1) % m], rb[(k + 1) % m], rb[k]))
    bm.faces.new(list(reversed(rings[0])))
    edges = [bm.edges.get((a, b)) or bm.edges.new((a, b)) for a, b in zip(rings[-1], rings[-1][1:] + rings[-1][:1])]
    wells = [(x, r, 24 if r > 0.1 else 8, 0.11 if r > 0.1 else 0.07) for x, r in M.LOBE_PORTS]
    lips = []
    for x, r, sd, d in wells:
        lip = [bm.verts.new((x + r * math.cos(math.tau * j / sd), r * math.sin(math.tau * j / sd), 0.0)) for j in range(sd)]
        floor = [bm.verts.new((v.co.x, v.co.y, d)) for v in lip]
        for j in range(sd):
            j1 = (j + 1) % sd
            bm.faces.new((lip[j], lip[j1], floor[j1], floor[j]))
        bm.faces.new(floor)
        edges += [bm.edges.get((lip[j], lip[(j + 1) % sd])) for j in range(sd)]
        lips.append(lip)
    bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=edges)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    pod = outward(bm)
    rims, floors = [], []
    for x, r, sd, d in wells:
        if r > 0.1:
            rim = kit.lathe([(r - 0.004, 0.0), (r + 0.045, 0.0), (r + 0.012, 0.03)], sd, closed=True)
            shipkit.aim(rim, '-z')
            rims.append(kit.move(rim, x, 0, 0.004))
            floors.append(kit.cylinder(r - 0.005, 0.01, at=(x, 0, d - 0.008), axis='z', segments=12, bevel=0.0))
    bolts = [bolt((x, y, -0.002), r=0.018, h=0.014, sides=4) for x, y in ((-0.6, 0.22), (-0.6, -0.22), (0.6, 0.2), (0.6, -0.2))]
    pieces = [('edge', pod), ('frame', kit.join(*rims)), ('recess', kit.join(*floors)), ('fastener', kit.join(*bolts))]
    lx, ly, lz = M.LOBES[1]
    ay, az = M.LOBE_TURN
    for paint, piece in pieces:
        kit.turn(piece, 'z', -math.degrees(az))
        kit.turn(piece, 'y', -math.degrees(ay))
        kit.move(piece, lx, ly, lz)
        if side < 0:
            kit.mirror(piece, 'x')
        stand.add('body', paint, piece, smooth=40)


def top_bands(stand, side):
    (zg, long_, wide), (zs, _, _) = M.AFT_BANDS
    cx = side * 1.42
    x0, x1 = cx - long_ / 2, cx + long_ / 2

    def deck_plate(z, lift, sink, n=3):
        top = [(x0 + (x1 - x0) * k / n, z - wide / 2) for k in range(n + 1)] + [(x1 - (x1 - x0) * k / n, z + wide / 2) for k in range(n + 1)]
        a = [(x, M.deck_y(x, zz) + lift, zz) for x, zz in top]
        b = [(x, M.deck_y(x, zz) - sink, zz) for x, zz in top]
        return prism(a, b)

    stand.add('body', 'edge', deck_plate(zg, 0.008, 0.03))
    ribs = []
    for k in range(22):
        x = x0 + (x1 - x0) * (k + 0.5) / 22
        y = M.deck_y(x, zg)
        za, zb = zg - (wide - 0.06) / 2, zg + (wide - 0.06) / 2   # a rib of triangular section, 1.5 cm proud
        ribs.append(prism([(x - 0.022, y - 0.01, za), (x + 0.022, y - 0.01, za), (x, y + 0.023, za)],
                          [(x - 0.022, y - 0.01, zb), (x + 0.022, y - 0.01, zb), (x, y + 0.023, zb)]))
    stand.add('body', 'ribs', kit.join(*ribs))
    stand.add('body', 'seam', deck_plate(zs, 0.004, 0.03))
    slats = []
    for k in range(14):
        xa = x0 + (x1 - x0) * k / 14 + 0.008
        xb = x0 + (x1 - x0) * (k + 1) / 14 - 0.008
        xm = (xa + xb) / 2
        y = M.deck_y(xm, zs)
        bm = kit.box(xb - xa, 0.03, wide - 0.02, at=(xm, y + 0.004, zs), bevel=0.0)
        tilt = math.degrees(math.atan2(M.deck_y(xb, zs) - M.deck_y(xa, zs), xb - xa))
        kit.turn(bm, 'z', tilt, about=(xm, y, zs))
        slats.append(bm)
    stand.add('body', 'wrap', kit.join(*slats))


def stern_shelves(stand, side):
    """A ribbed radiator shelf on top either side of the doorway, carried aft past the stern face
    to the ship's measured tail (M.SHELF_AFT) on a gusset, as the old hull's top-stern panels ran."""
    cx = side * 1.42
    x0, x1 = cx - 0.4, cx + 0.4
    za, zb = S + 0.10, M.SHELF_AFT                                  # sunk 10 cm into the stern, out to the tail
    xs = [x0 + (x1 - x0) * k / 4 for k in range(5)]
    top = [(x, M.deck_y(x, S) + 0.012) for x in xs]
    ring_a = [(x, y, za) for x, y in top] + [(x, y - 0.04, za) for x, y in reversed(top)]
    ring_b = [(x, y, zb) for x, y in top] + [(x, y - 0.04, zb) for x, y in reversed(top)]
    stand.add('body', 'edge', prism(ring_a, ring_b))
    ribs = []
    for k in range(9):
        z = zb + 0.06 + (za - 0.14 - zb) * k / 8
        ya, yb = M.deck_y(x0, S) + 0.012, M.deck_y(x1, S) + 0.012
        ribs.append(prism([(x0 + 0.03, ya - 0.004, z - 0.018), (x0 + 0.03, ya - 0.004, z + 0.018), (x0 + 0.03, ya + 0.02, z)],
                          [(x1 - 0.03, yb - 0.004, z - 0.018), (x1 - 0.03, yb - 0.004, z + 0.018), (x1 - 0.03, yb + 0.02, z)]))
    stand.add('body', 'ribs', kit.join(*ribs))
    y = M.deck_y(cx, S) + 0.012 - 0.04
    gusset = [(y - 0.005, S + 0.02), (y - 0.005, zb + 0.12), (y - 0.42, S + 0.02)]
    stand.add('body', 'steel', prism([(cx - 0.015, gy, gz) for gy, gz in gusset], [(cx + 0.015, gy, gz) for gy, gz in gusset]))


def flank_patches(stand, side):
    zs = [-10.53 + (-9.52 + 10.53) * k / 4 for k in range(5)]
    for k in range(4):
        za, zb = zs[k] + 0.006, zs[k + 1] - 0.006
        sa, sb = section(za, side), section(zb, side)
        corners = [sa[4], sa[5], sb[5], sb[4]]
        zz = [za, za, zb, zb]
        out, inn = [], []
        for (x, y), z in zip(corners, zz):
            d = Vector((0.0 - x, 1.5 - y)).normalized()
            out.append((x - d.x * 0.005, y - d.y * 0.005, z))
            inn.append((x + d.x * 0.02, y + d.y * 0.02, z))
        stand.add('body', 'wrap' if k % 2 == 0 else 'edge', prism(out, inn))


def tiles(stand):
    for x, y, z in M.REGISTRY:
        stand.add('body', 'hull', kit.box(1.64, 0.155, 0.014, at=(x, y, z + 0.007), bevel=0.003))


class _Count:
    """Counts each section's triangles while building (printed as STERN-PARTS)."""
    def __init__(self, stand):
        self.stand, self.label, self.tris = stand, 'shell', {}
        self.measures = stand.measures

    def add(self, node, material, shape, smooth=35.0):
        shapes = shape.values() if isinstance(shape, dict) else [shape]
        n = sum(len(f.verts) - 2 for bm in shapes for f in bm.faces)
        self.tris[self.label] = self.tris.get(self.label, 0) + n
        self.stand.add(node, material, shape, smooth)


def build(stand):
    stand = _Count(stand)
    outline = shell(stand)
    stand.label = 'bays'
    bays = []
    for cx, cy, _ in M.ENGINES:
        b = bay_outline(cx, cy, outline)
        bays.append(b)
        bay(stand, cx, cy, b)
    door = ccw(doorway())
    stand.label = 'face'
    face(stand, outline, bays, door)
    stand.label = 'module'
    module(stand, door)
    stand.label = 'door'
    door_slab(stand)
    stand.label = 'pressure'
    pressure_face(stand)
    stand.label = 'steps'
    steps(stand)
    tiles(stand)
    for side in (1, -1):
        stand.label = 'lobes'
        lobe(stand, side)
        stand.label = 'bands'
        top_bands(stand, side)
        stern_shelves(stand, side)
        stand.label = 'patches'
        flank_patches(stand, side)
    print('STERN-PARTS', stand.tris)
