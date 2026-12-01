# The Ebon Hawk's outboard pods, beam guns, nose fittings, five landing legs and the ramp's plate.
# Frame (world/ships/contract.md): metres, +z the nose, +y up, the deck at y = 0, +x port; the
# ramp is to starboard (negative x). Everything is built to measures.py (imported as M) and moves
# none of its points. Node 'body': both pods (one built, the other mirrored), their waist grooves,
# roof vents, hatches, lamp rings, nose fittings and beam guns. Nodes 'gear_*': one twin-strut leg
# each, standing centred under its pivot. Node 'ramp': the plate, shut and level, hinged at M.HINGE.
#
# For the page:
# - The pods' roof chamfers, ridge flats and outer faces are smooth with hairline seams only:
#   outer face x +-10.2 facing +-x, y 1.5..2.37, z -0.96..6.0; ridge flat from x +-6.1 to about
#   +-8.4, y 4.2..4.97, facing up; roof chamfer from the ridge out to x +-10.2 at y 3.2.
# - The waist groove: y 2.47..2.89, sunk 0.18 into each outer face ('dark'), brown lips over and
#   under it standing 3 cm proud.
# - Landing lamps: a 'frame' ring with an open 0.26 m bore facing down at (+-7.95, 1.06, 6.78);
#   the lens is the page's.
# - Ramp: its top face is flat and clean at y 1.56, x -5.75..-4.25, z 0.6..3.9 (facing up), for
#   the page's tread and hazard stripes; nothing stands proud of it; shut, nothing hangs below
#   y 1.41 (rails and ribs 3 cm under the plate).
# - Legs: the pads' undersides at y 0, centred under each node's pivot (x, z of M.GEAR).
import math

import bmesh
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

import kit
import shipkit
import measures as M


G0, G1 = M.POD_GROOVE                                                       # the waist groove's bottom and top
DEEP = 0.18                                                                 # how far it is sunk
LIP = 0.03                                                                  # how far its lips stand proud
LIP_H = 0.08                                                                # and their height
FLAT_Y = 0.95                                                               # the pods' flat bottom


def _linear(vals, zs, z):
    """The value through (zs, vals) at z, straight between stations (the roof is planes with crisp
    breaks, as frame 13 shows), clamped at the ends."""
    if z <= zs[0]:
        return vals[0]
    if z >= zs[-1]:
        return vals[-1]
    i = max(k for k in range(len(zs) - 1) if zs[k] <= z)
    t = (z - zs[i]) / (zs[i + 1] - zs[i])
    return vals[i] + (vals[i + 1] - vals[i]) * t


def stations():
    """Sections (z, inner x, outer x, low, high) at M.POD_SECTIONS' stations, straight between them,
    with a station where the flat bottom ends and two more for the seams' panel grid."""
    src = M.POD_SECTIONS
    zs = [s[0] for s in src]
    zz = [-1.74, -0.96, 1.5, 3.95, 6.0, 6.7, 7.36, 7.9]
    out = []
    for z in zz:
        f = [_linear([s[k] for s in src], zs, z) for k in range(1, 5)]
        xi, xo, lo, hi = f
        if -1.0 <= z <= 6.0:
            lo = FLAT_Y
        lo = max(lo, FLAT_Y)
        xi = max(xi, M.POD_INNER)
        xo = min(xo, M.POD_X[1])
        out.append((z, xi, xo, lo, hi))
    return out


# Profile bands (each edge of the section gets one paint): index -> name.
BANDS = ['bottom', 'lowchamfer', 'outer', 'liplow', 'liplow', 'groove', 'groove', 'groove', 'liphigh',
         'liphigh', 'upper', 'upper', 'roof', 'ridge', 'ridgebevel', 'inner', 'innerchamfer']


def profile(xi, xo, lo, hi):
    """The pod's section, port side, as (x, y) points round it: bottom, lower chamfer, outer face,
    the lipped groove, the upper band, the long roof chamfer, the ridge flat over the inner half,
    the inner face."""
    w = xo - xi
    s = min(1.0, w / 4.1)
    lc = 0.62 * s                                                           # the lower chamfer's width
    yo0 = min(lo + 0.55, G0 - LIP_H - 0.12)
    up = G1 + LIP_H + 0.24                                                  # top of the band over the groove
    rx = xi + max(0.5 * w, 0.75)                                            # where the ridge flat ends
    ib = 0.12 * s
    return [
        (xi + ib, lo), (xo - lc, lo), (xo, yo0),
        (xo, G0 - LIP_H), (xo + LIP, G0 - LIP_H + 0.02), (xo + LIP, G0),
        (xo - DEEP, G0), (xo - DEEP, G1), (xo + LIP, G1),
        (xo + LIP, G1 + LIP_H - 0.02), (xo, G1 + LIP_H), (xo, up),
        (xo - 0.05 * s, up + 0.06), (rx, hi), (xi + ib, hi), (xi, hi - ib),
        (xi, lo + ib),
    ]


def _paint_of(band, z):
    return {'bottom': 'brown', 'lowchamfer': 'brown', 'outer': 'service', 'liplow': 'brown',
            'groove': 'dark', 'liphigh': 'brown', 'upper': 'service', 'ridge': 'rust',
            'ridgebevel': 'rust', 'inner': 'service', 'innerchamfer': 'brown',
            'roof': 'rust' if z > 6.0 else 'pale', 'cap': 'brown'}[band]


def pod_skin(st):
    """The pod as one closed loft through st; faces tagged by paint, edges bevelled softly; then
    split into one open sheet a paint (together they close)."""
    bm = bmesh.new()
    rings = []
    for z, xi, xo, lo, hi in st:
        rings.append([bm.verts.new((x, y, z)) for x, y in profile(xi, xo, lo, hi)])
    names = sorted({_paint_of(b, z) for b in BANDS + ['cap'] for z in (0.0, 7.0)})
    tag = {n: i for i, n in enumerate(names)}
    n = len(rings[0])
    for k in range(len(rings) - 1):
        a, b = rings[k], rings[k + 1]
        zm = 0.5 * (st[k][0] + st[k + 1][0])
        for i in range(n):
            j = (i + 1) % n
            f = bm.faces.new((a[i], a[j], b[j], b[i]))
            band = BANDS[i] if i < len(BANDS) else 'innerchamfer'
            f.material_index = tag[_paint_of(band, zm)]
    caps = []
    for ring in (rings[0], rings[-1]):                                      # the section is concave at the groove: scanfill it
        for tri in tessellate_polygon([[(v.co.x, v.co.y, 0.0) for v in ring]]):
            f = bm.faces.new([ring[i] for i in tri])
            f.material_index = tag['brown']
            caps.append(f)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in caps:                                                          # the end faces look out along z
        if f.is_valid and f.normal.z * (f.calc_center_median().z - 0.5 * (st[0][0] + st[-1][0])) < 0:
            f.normal_flip()
    lim = math.radians(2.0)                                                  # every break, the roof's station breaks too
    soft = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > lim
            and not all(G0 - LIP_H - 0.02 < v.co.y < G1 + LIP_H + 0.02 for v in e.verts)
            and not all(abs(v.co.z - st[0][0]) < 1e-4 or abs(v.co.z - st[-1][0]) < 1e-4 for v in e.verts)]
    bmesh.ops.bevel(bm, geom=soft, offset=0.035, segments=1, affect='EDGES', profile=0.5, clamp_overlap=True)
    ends = (st[0][0], st[-1][0])
    for f in bm.faces:                                                      # the bevel's cuts in the end faces look out too
        zc = f.calc_center_median().z
        if all(min(abs(v.co.z - e) for e in ends) < 1e-4 for v in f.verts) and f.normal.z * (zc - 0.5 * sum(ends)) < 0:
            f.normal_flip()
    out = {}
    for name, idx in tag.items():
        sub = bm.copy()
        bmesh.ops.delete(sub, geom=[f for f in sub.faces if f.material_index != idx], context='FACES')
        if sub.faces:
            out[name] = sub
        else:
            sub.free()
    bm.free()
    return out


def edge_surface(st, i):
    """The profile edge i (points i to i+1) as a surface(u, v=z, off) for shipkit.seamed()."""
    zs = [s[0] for s in st]
    profs = [profile(*s[1:]) for s in st]

    def at(v):
        v = min(max(v, zs[0]), zs[-1])
        k = max(m for m in range(len(zs) - 1) if zs[m] <= v) if v < zs[-1] else len(zs) - 2
        t = (v - zs[k]) / (zs[k + 1] - zs[k])
        pa = [Vector(p).lerp(Vector(q), t) for p, q in zip(profs[k], profs[k + 1])]
        return pa[i], pa[(i + 1) % len(pa)]

    def surface(u, v, off=0.0):
        p, q = at(v)
        d = (q - p)
        nrm = Vector((d.y, -d.x)).normalized()
        c = p.lerp(q, u)
        xi, xo = section_at(st, min(max(v, zs[0]), zs[-1] - 1e-6))[:2]
        mid = Vector((0.5 * (xi + xo), 2.7))                                # the section's middle here, not at the stern
        if (c - mid).dot(nrm) < 0:
            nrm = -nrm
        return Vector((c.x + nrm.x * off, c.y + nrm.y * off, v))
    return surface, zs


def pod_seams(st):
    """Hairline seams on the outer face, the band over the groove, the roof chamfer, the ridge flat
    and the inner face; rivets along the groove's lips where the eye walks."""
    parts = []
    spec = [(2, 'line_grey', 'tone_rust', 0.0, lambda p: p.y > G0 - 0.3),
            (10, 'line_grey', None, 0.0, None),
            (12, 'line_pale', 'tone_pale', 0.1, lambda p: p.y < G1 + 0.6),
            (13, 'line_rust', 'tone_rust', 0.1, None)]
    for i, line, tone, share, riv in spec:
        surf, zs = edge_surface(st, i)
        z0 = zs[0] + 0.3
        z1 = 6.9 if i in (2, 10) else 7.6
        got = shipkit.seamed(surf, 0.03, 0.97, z0, z1, grid=([0.0, 1.0], zs), panel_size=(1.3, 1.25),
                             seed=11 + i, tones=share, rivets=riv, pitch=0.16)
        paints = {'seams': line, 'tones': tone or line, 'rivets': 'frame'}
        if not share and 'tones' in got:
            got['tones'].free()
            del got['tones']
        parts.append((paints, got))
    return parts


def cyl(r, h, at=(0, 0, 0), axis='y', segments=16, chamfer=0.0, along=None):
    """A cylinder centred on at along axis (or along a direction): plain, 4 * segments triangles,
    or with its rims chamfered, 8 * segments."""
    b = min(chamfer, 0.45 * r, 0.45 * h)
    prof = [(0, -h / 2), (r - b, -h / 2), (r, -h / 2 + b), (r, h / 2 - b), (r - b, h / 2), (0, h / 2)] if b > 0 else [(0, -h / 2), (r, -h / 2), (r, h / 2), (0, h / 2)]
    bm = kit.lathe(prof, segments)
    if along is not None:
        shipkit.along(bm, Vector(along))
    elif axis == 'x':
        shipkit.aim(bm, '+x')
    elif axis == 'z':
        shipkit.aim(bm, '+z')
    return kit.move(bm, *at)


def strut(p0, p1, r, segments=16):
    """A plain round rod from p0 to p1."""
    p0, p1 = Vector(p0), Vector(p1)
    return cyl(r, (p1 - p0).length, at=(p0 + p1) / 2, along=p1 - p0, segments=segments)


def ring(r_in, r_out, h, at, segments=24):
    """A closed ring, its axis along y, bottom at at."""
    bm = kit.lathe([(r_out, 0.0), (r_out, h), (r_in, h), (r_in, 0.0)], segments=segments, closed=True)
    return kit.move(bm, *at)


def section_at(st, z):
    zs = [s[0] for s in st]
    k = max(m for m in range(len(zs) - 1) if zs[m] <= z)
    t = (z - zs[k]) / (zs[k + 1] - zs[k])
    return [a + (b - a) * t for a, b in zip(st[k][1:], st[k + 1][1:])]


def pod_fittings(st):
    """[(paint or {role: paint}, shape)] for one (port) pod: groove machinery, roof vent, hatch,
    lamp ring, nose fitting and the beam gun."""
    out = []
    # The groove's machinery: a pipe run on its floor and a few shallow boxes.
    pts = []
    for z in (-0.6, 1.2, 3.0, 4.8, 6.4):
        xi, xo, lo, hi = section_at(st, z)
        pts.append((xo - DEEP + 0.05, G0 + 0.12, z))
    out.append(('steel', kit.tube(pts, 0.04, segments=8, steps=2)))
    for z, l in ((0.2, 0.55), (2.1, 0.8), (4.3, 0.45), (5.6, 0.6)):
        xi, xo, lo, hi = section_at(st, z)
        out.append(('vent', kit.box(0.12, 0.26, l, at=(xo - DEEP + 0.04, 0.5 * (G0 + G1) + 0.04, z), bevel=0.0)))
    # The roof vent on the ridge, following its slope.
    za, zb = 2.4, 3.4
    ya = section_at(st, za)[3]
    yb = section_at(st, zb)[3]
    slope = Vector((0.0, -(yb - ya), zb - za)).normalized()
    nrm = Vector((0.0, zb - za, yb - ya)).normalized()
    if nrm.y < 0:
        nrm = -nrm
    g = shipkit.grille(0.86, 0.92, slats=4)
    yv = section_at(st, 2.9)[3]
    shipkit.place_all(g, (7.53 - 0.0, yv, 2.9), nrm, up=(0, 0, 1))
    out.append(({'frame': 'dark', 'slats': 'vent', 'back': 'dark'}, g))
    # A flush door on the outer face, under the groove: the panel 8 mm proud on a hairline joint
    # 4 mm proud, two hinges on its after edge and a latch on its forward edge.
    hx, hy, hz, hw, hh = M.POD_X[1], 1.98, 1.6, 0.95, 0.62
    out.append(('line_grey', kit.box(0.02, hh + 0.024, hw + 0.024, at=(hx - 0.006, hy, hz), bevel=0.0)))
    out.append(('service', kit.box(0.03, hh, hw, at=(hx - 0.007, hy, hz), bevel=0.006)))
    for dy in (-0.19, 0.19):
        out.append(('steel', cyl(0.016, 0.12, at=(hx + 0.012, hy + dy, hz - hw / 2 - 0.004), axis='y', segments=8)))
        out.append(('steel', kit.box(0.008, 0.1, 0.07, at=(hx + 0.008, hy + dy, hz - hw / 2 + 0.03), bevel=0.0)))
    out.append(('steel', kit.box(0.02, 0.14, 0.045, at=(hx + 0.016, hy, hz + hw / 2 - 0.06), bevel=0.004)))
    out.append(('dark', kit.box(0.012, 0.09, 0.022, at=(hx + 0.024, hy, hz + hw / 2 - 0.06), bevel=0.0)))
    # The landing lamp's housing ring, its bore open downward.
    lx, ly, lz = M.LANDING_LAMPS[0]
    out.append(('frame', ring(0.13, 0.16, 0.12, (lx, ly - 0.07, lz), segments=16)))
    # The nose fitting: a flange, a square boss, a rod and a sleeve with a dark end.
    zn = M.POD_Z[1]
    nx, ny = M.POD_NOSE_X, 2.66
    out.append(('frame', cyl(0.25, 0.06, at=(nx, ny, zn + 0.01), axis='z', segments=24)))
    out.append(('frame', kit.box(0.32, 0.32, 0.3, at=(nx, ny, zn + 0.17), bevel=0.02)))
    out.append(('steel', strut((nx, ny, zn + 0.3), (nx, ny, 8.55), 0.064, segments=12)))
    out.append(('bare', cyl(0.1, 0.34, at=(nx, ny, 8.69), axis='z', segments=16)))
    out.append(('dark', cyl(0.07, 0.03, at=(nx, ny, 8.875), axis='z', segments=12)))
    # The beam gun: a mantlet collar on the face, a stub, a breech, a jacket, twin barrels.
    gx, gy, gz = M.GUN['x'], M.GUN['y'], M.GUN['z']
    xo = section_at(st, gz)[1]
    out.append(('frame', cyl(0.34, 0.08, at=(xo + 0.02, gy, gz), axis='x', segments=20)))
    out.append(('steel', cyl(0.21, gx - xo, at=(0.5 * (xo + gx), gy, gz), axis='x', segments=16)))
    b0, b1 = M.GUN['breech']
    out.append(('brown', kit.box(0.29, 0.4, b1 - b0, at=(gx, gy, 0.5 * (b0 + b1)), bevel=0.02)))
    out.append(('steel', cyl(0.15, 1.45, at=(gx, gy, 0.5 * (-1.14 + 0.31)), axis='z', segments=20, chamfer=0.015)))
    mz = M.GUN['muzzle']
    for dy in (-0.06, 0.06):
        out.append(('steel', cyl(0.048, mz - 0.5, at=(gx, gy + dy, 0.25 + 0.5 * (mz - 0.5)), axis='z', segments=12)))
        out.append(('brass', cyl(0.062, 0.26, at=(gx, gy + dy, mz - 0.13), axis='z', segments=12)))
        out.append(('dark', cyl(0.03, 0.01, at=(gx, gy + dy, mz + 0.002), axis='z', segments=8)))
    return out


def build_pods(stand):
    st = stations()
    pieces = []
    for paint, bm in pod_skin(st).items():
        pieces.append((paint, bm))
    for paints, got in pod_seams(st):
        pieces.append((paints, got))
    pieces += pod_fittings(st)
    for paint, shape in pieces:
        twins = {k: kit.copy(v) for k, v in shape.items()} if isinstance(shape, dict) else kit.copy(shape)
        stand.add('body', paint, shape)
        if isinstance(twins, dict):
            for v in twins.values():
                kit.mirror(v)
        else:
            kit.mirror(twins)
        stand.add('body', paint, twins)


def leg(stand, name, belly):
    """One twin-strut leg on node name: socket plate, sleeves with gland rings, bright pistons,
    torque links, cross tubes at both knuckles, a drag brace, a pivot block and a ribbed sled pad."""
    x, py, z = M.GEAR[name]
    aft = z < 0
    sgn = -1.0 if aft else 1.0                                              # the foot's side along z
    P, S = M.PAD, M.STRUTS
    L, hw = P['long'], P['half']
    def add(paint, bm):
        stand.add(name, paint, bm)
    # The sled pad: a side outline with toe and heel turned up, its underside on the deck at y 0.
    e, t, u = 0.5 * L, P['thick'], P['toe']
    pad = kit.extrude([(-e + 0.22, 0.0), (e - 0.22, 0.0), (e, u), (e, u + t), (e - 0.24, t),
                       (-e + 0.24, t), (-e, u + t), (-e, u)], 2 * hw, bevel=0.0, at=(x, 0, z))
    add('steel', pad)
    add('bare', kit.box(2 * hw - 0.16, 0.025, L - 0.62, at=(x, t, z), bevel=0.0))
    for dz in (-0.45, 0.45):
        add('steel', kit.box(2 * hw - 0.2, 0.05, 0.06, at=(x, t + 0.03, z + dz), bevel=0.0))
    # The pivot block and the lower cross tube.
    foot_y = t + 0.17
    add('frame', kit.box(0.62, 0.2, 0.42, at=(x, t + 0.1, z), bevel=0.0))
    add('frame', cyl(0.075, 0.62, at=(x, foot_y, z), axis='x', segments=10))
    top_y = py
    zt, zf = z - sgn * 0.5 * S['rake'], z + sgn * 0.5 * S['rake']
    span = top_y - foot_y
    mid = foot_y + span * 0.42
    for dx in (-S['apart'], S['apart']):
        cx = x + dx
        foot = Vector((cx, foot_y, zf))
        top = Vector((cx, top_y, zt))
        d = (top - foot)
        pm = foot + d * ((mid - foot_y) / span)
        add('bare', strut(foot, pm + d.normalized() * 0.08, S['piston'], segments=10))
        add('steel', strut(pm, top + d.normalized() * 0.05, S['sleeve'], segments=16))
        add('frame', cyl(S['sleeve'] + 0.022, 0.05, at=pm, along=d, segments=10))
        # Torque links: two arms meeting at a pin, on the outboard face of each strut.
        lx = cx + (0.12 if dx > 0 else -0.12)
        knee = Vector((lx, 0.5 * (foot_y + pm.y), 0.5 * (zf + pm.z) + sgn * 0.11))
        for a, b in ((Vector((lx, foot_y + 0.04, zf)), knee), (knee, Vector((lx, pm.y + 0.02, pm.z)))):
            arm = kit.box(0.04, (b - a).length + 0.03, 0.05, bevel=0.0)
            shipkit.along(arm, b - a)
            add('frame', kit.move(arm, *((a + b) / 2)))
    # The upper cross tube, the socket plate let into the belly and a drag brace back to it.
    add('frame', cyl(0.085, 2 * S['apart'] + 0.26, at=(x, top_y - 0.06, zt), axis='x', segments=10))
    add('dark', kit.box(0.82, 0.05, 0.72, at=(x, belly - 0.005, zt), bevel=0.0))
    brace_lo = Vector((x, foot_y + span * 0.35, zf + sgn * 0.0))
    brace_hi = Vector((x, belly + 0.02, zt - sgn * 0.62))
    add('steel', strut(brace_lo, brace_hi, 0.045, segments=10))
    add('frame', kit.box(0.22, 0.05, 0.22, at=(x, belly - 0.005, zt - sgn * 0.62), bevel=0.0))


def ramp(stand):
    """The ramp's plate, shut and level: its top flat at y 1.56, a bevelled toe, side rails, ribs
    under it and three hinge knuckles on the hinge line."""
    hx, hy, hz = M.HINGE
    top = hy + M.RAMP_PLATE
    bot = hy - M.RAMP_PLATE
    z1 = hz + M.RAMP_LONG
    w = 2 * M.RAMP_HALF
    plate = kit.extrude([(hz, bot), (z1, bot), (z1, bot + 0.03), (z1 - 0.07, top), (hz, top)], w, bevel=0.0, at=(hx, 0, 0))  # the foot's under edge whole, so it rests on the deck at FOOT; the toe chamfered on top
    stand.add('ramp', 'ramp', plate)
    for s in (-1, 1):
        stand.add('ramp', 'ramp', kit.box(0.04, 0.05, M.RAMP_LONG - 0.3, at=(hx + s * (M.RAMP_HALF - 0.02), bot - 0.01, hz + 0.5 * M.RAMP_LONG - 0.08), bevel=0.0))
    for zr in (hz + 0.7, hz + 1.5, hz + 2.3, hz + 3.0):
        stand.add('ramp', 'frame', kit.box(w - 0.12, 0.05, 0.07, at=(hx, bot - 0.01, zr), bevel=0.0))
    for dx in (-0.5, 0.0, 0.5):
        stand.add('ramp', 'frame', cyl(0.035, 0.3, at=(hx + dx, hy, hz), axis='x', segments=12))  # under the tread, so the passage floor at the hinge stays the plan's


def build(stand):
    build_pods(stand)
    for name in M.GEAR:
        belly = {'gear_nose': M.BLOCK_LOW[0]}.get(name, FLAT_Y if abs(M.GEAR[name][2]) < 7 else 1.61)
        leg(stand, name, belly)
    ramp(stand)
