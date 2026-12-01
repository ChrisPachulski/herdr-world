# The Razor Crest's fittings, as Blender builds them: everything that stands on the body's skin
# and the side hatch's door and leaf. Modelled on the Razor Crest (The Mandalorian).
#
# Frame: the contract's. Metres, +z the nose, +y up, the deck at y = 0, +x the ship's port.
#
# What it builds:
# - node 'body': the nose panel (a stepped 'sash' and 'trim' rim down to a shallow silvery insert
#   9 cm deep, a raised middle plate with a rounded top, two side rails, four cross cleats each side,
#   a boxed lower end holding two red lamps in round cups); the two cannons (a turret drum on each
#   cheek with its flat-topped collar, bolt ring and dark cap, a two-armed yoke to a receiver of
#   stacked drums, the main barrel in a grooved cooling sleeve with two collars and a flared sooted
#   muzzle ending at z 12.9, a second smaller barrel under it); the twin ducts along the top (r 0.2,
#   half sunk in the skin, a saddle clamp every 0.8 m, a flange and a junction block at each end);
#   the racetrack slot fitting on the spine; the pale banded quarter canister (port only) on a boxed
#   bracket with bolts, a square face plate and a filler cap; the side opening's heavy stepped rim,
#   two hinge blocks on its sill and a control box forward of it.
# - node 'side_hatch': the port door, built shut in the plane x = 2.1: hull-paint outer face with
#   ochre patches and four seams, dark edges, a tread-plate inner face with kerbs, two hinge
#   knuckles on the sill.
# - node 'side_leaf': the leaf stowed on the door's inner face between its kerbs, with treads and
#   the end lip turned toward -x.
#
# For the page:
# - The nose lamps' lenses: middles (+-0.34, 1.53, about 10.94 less the face's bow there), r 0.087,
#   facing +z (paint lamp_nose); the halo goes there.
# - The muzzles' mouths: middles (+-1.95, 3.62, 12.9), r 0.19 (bore r 0.098), facing +z; the bores go
#   0.15 deep. The second barrels' mouths: (+-2.05, 3.32, 12.05), r 0.06.
# - The door's outer face: middle (2.105, 3.1, 2.66), 1.85 by 2.07, facing +x; it carries its own
#   ochre patches, so the page draws no more livery there. The rim round it stands to x 2.165.
# - The door turns about M.HATCH_PIVOT (2.1, 2.05, 2.66) about z by -M.HATCH['drop']; its inner face
#   (x 2.0, the ramp's top) faces -x shut. The leaf slides +y by up to M.HATCH['slide'] in the
#   door's frame; its lip's edge is at y 4.181, x 1.835 shut.
# - Nothing stands forward of z 12.9 (the muzzles); the nose panel stays behind the face's z 11.0.
import math

import bmesh
from mathutils import Vector

import kit
import shipkit
import measures as M

TAU = math.pi * 2


###############
# Small shape helpers
###############

def solid(loops, closed=False):
    """Loops of 3D points (the same count each) skinned in order. closed joins the last loop to
    the first (a ring's section) and leaves no caps; otherwise both end loops are capped."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in loop] for loop in loops]
    n = len(loops[0])
    pairs = list(zip(vs, vs[1:])) + ([(vs[-1], vs[0])] if closed else [])
    for a, b in pairs:
        for j in range(n):
            k = (j + 1) % n
            bm.faces.new((a[j], a[k], b[k], b[j]))
    if not closed:
        bm.faces.new(list(reversed(vs[0])))
        bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def turned(profile, axis_from, axis_to, segments):
    """kit.lathe's profile of (radius, t), t metres along the axis from axis_from toward axis_to,
    turned round that axis: a round solid on any line."""
    a, b = Vector(axis_from), Vector(axis_to)
    bm = kit.lathe(profile, segments)
    shipkit.along(bm, b - a)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return kit.move(bm, *a)


def _ring(profile, axis_from, axis_to, segments):
    a, b = Vector(axis_from), Vector(axis_to)
    bm = kit.lathe(profile, segments, closed=True)
    shipkit.along(bm, b - a)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return kit.move(bm, *a)


def rrect(half, y0, y1, r, grow=0.0, corner=2, cuts=(2.3, 3.1, 3.9)):
    """The nose panel's rounded rectangle as (x, y), grown out by grow, anticlockwise from the
    bottom's middle; extra points down the long sides (cuts) so the bow can bend it."""
    h, lo, hi, rr = half + grow, y0 - grow, y1 + grow, max(0.02, r + grow)
    pts = [(0.0, lo)]
    def arc(cx, cy, a0):
        for i in range(corner + 1):
            a = a0 + (math.pi / 2) * i / corner
            pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    arc(h - rr, lo + rr, -math.pi / 2)
    pts.extend((h, y) for y in cuts)
    arc(h - rr, hi - rr, 0.0)
    pts.append((0.0, hi))
    arc(-(h - rr), hi - rr, math.pi / 2)
    pts.extend((-h, y) for y in reversed(cuts))
    arc(-(h - rr), lo + rr, math.pi)
    return pts


def nose_at(x, y, d):
    """A point d behind the nose's bowed face at (x, y)."""
    return (x, y, M.NOSE_Z - M.bow_back(x, y) - d)


def trapezoid(w, h, top=0.7):
    """A bar's section (across, up): its top narrower than its foot, so its edges catch light."""
    return [(-w / 2, 0.0), (w / 2, 0.0), (w * top / 2, h), (-w * top / 2, h)]


def slab_zy(outline, x0, x1, bevel):
    """An outline of (z, y) as a slab from x0 to x1, its rim bevelled."""
    return kit.extrude(outline, x1 - x0, bevel=bevel, plane='zy', at=((x0 + x1) / 2, 0, 0))


###############
# 1. The nose panel
###############

def nose(stand):
    P = M.NOSE['panel']
    shape = lambda grow, corner=2: rrect(P['half'], P['low'], P['high'], P['corner'], grow, corner)
    out = lambda grow, d, corner=2: [nose_at(x, y, d) for x, y in shape(grow, corner)]
    floor = 0.09                                                                                     # the insert's face: about half the opening's depth, a shallow panel
    stand.add('body', 'sash', solid([out(0.015, 0.025, 1), out(-0.05, 0.025, 1), out(-0.058, 0.25, 1), out(0.015, 0.25, 1)], closed=True))
    stand.add('body', 'trim', solid([out(-0.048, 0.055, 1), out(-0.1, 0.055, 1), out(-0.106, 0.25, 1), out(-0.048, 0.25, 1)], closed=True))
    stand.add('body', 'plate2', solid([out(-0.098, floor, 1), out(-0.098, 0.24, 1)]))
    spine = lambda grow, d: [nose_at(x, y, d) for x, y in rrect(0.17, 1.98, P['high'] - 0.22, 0.15, grow, 2, (2.6, 3.3, 3.9))]
    stand.add('body', 'plate', solid([spine(0.0, floor + 0.01), spine(0.0, floor - 0.012), spine(-0.014, floor - 0.022)]))   # the raised middle plate with its rounded top
    rails = []
    for cx in (-0.32, 0.32):                                                                         # the two side rails
        sec = [(cx + u, -h) for u, h in trapezoid(0.075, 0.05, 0.6)]
        rails.append(solid([[nose_at(x, y, floor + 0.01 + d) for x, d in sec] for y in (1.86, 2.6, 3.3, 3.9, P['high'] - 0.3)]))
    stand.add('body', 'sash', kit.join(*rails))
    cleats = []
    for ax, y in M.NOSE['cleats']:                                                                   # cross cleats from each rail to the rim
        for s in (1, -1):
            sec = [(s * x, d) for x, d in ((0.28, floor + 0.01), (0.45, floor + 0.01), (0.44, floor - 0.035), (0.29, floor - 0.035))]
            cleats.append(solid([[nose_at(px, yy, d) for px, d in sec] for yy in (y - 0.04, y + 0.04)]))
    box = [(-0.44, floor + 0.01), (0.44, floor + 0.01), (0.43, floor - 0.05), (-0.43, floor - 0.05)]
    cleats.append(solid([[nose_at(px, yy, d) for px, d in box] for yy in (1.74, 1.83)]))             # the lamp box's lid
    for s in (1, -1):                                                                                # and its cheeks either side of the lamps
        cheek = [(s * 0.5, floor + 0.01), (s * 0.53, floor + 0.01), (s * 0.53, floor - 0.05), (s * 0.5, floor - 0.05)]
        cleats.append(solid([[nose_at(px, yy, d) for px, d in cheek] for yy in (1.44, 1.78)]))
    stand.add('body', 'trim', kit.join(*cleats))
    cups, lenses = [], []
    for x, y in M.NOSE['lamps']:
        z = M.NOSE_Z - M.bow_back(x, y) - floor - 0.01                                              # seated on the insert, standing 2.5 cm short of the face
        cups.append(turned([(0, 0), (0.157, 0), (0.157, 0.05), (0.12, 0.075), (0.085, 0.035), (0, 0.035)], (x, y, z), (x, y, z + 1), 12))
        lenses.append(turned([(0, 0.03), (0.087, 0.03), (0.075, 0.05), (0, 0.058)], (x, y, z), (x, y, z + 1), 12))
    stand.add('body', 'sash', kit.join(*cups))
    stand.add('body', 'lamp_nose', kit.join(*lenses))


###############
# 2. The cannons
###############

def cannon(side):
    """One cannon on the port cheek, as {paint: [bmesh]}; mirrored for starboard."""
    C, T = M.CANNON, M.TURRET
    yc, zc = C['y'], C['mount']
    ax, ay = M.CANNON_LINE
    mz = C['muzzle']
    pieces = {'plate': [], 'sash': [], 'dark': [], 'soot': []}
    o, x1 = (0, yc, zc), (1, yc, zc)
    pieces['plate'].append(turned([(0, T['from'] - 0.06), (T['r'], T['from'] - 0.06), (T['r'], 1.5), (0.95, 1.53),          # the drum with its flat-topped collar
                                   (0.95, 1.67), (0.77, 2.0), (0, 2.0)], o, x1, 16))
    pieces['dark'].append(turned([(0, 1.97), (0.66, 1.97), (0.42, T['to'] + 0.02), (0, T['to'] + 0.02)], o, x1, 16))
    bolts = []
    for i in range(6):                                                                               # the bolt ring on the collar's face
        a = TAU * (i + 0.5) / 6
        bolts.append(kit.box(0.04, 0.05, 0.05, at=(1.68, yc + 0.905 * math.sin(a), zc + 0.905 * math.cos(a)), bevel=0.0))
    pieces['sash'].append(kit.join(*bolts))
    a, f = (ax, ay, 0), (ax, ay, 1)
    pieces['sash'].append(turned([(0, 9.3), (0.38, 9.3), (0.38, 10.12), (0.3, 10.2), (0.28, 10.42), (0.2, 10.46), (0, 10.46)], a, f, 12))   # the receiver: stacked drums
    pieces['dark'].append(turned([(0, 10.4), (0.14, 10.4), (0.104, 12.6), (0, 12.6)], a, f, 12))
    sleeve = [(0, 10.6), (0.17, 10.6), (0.178, 10.64)]
    for k in range(1):                                                                               # the cooling sleeve's vent groove
        z0 = 10.98 + k * 0.3
        sleeve += [(0.178, z0), (0.148, z0 + 0.06), (0.178, z0 + 0.12)]
    sleeve += [(0.178, 11.5), (0.15, 11.54), (0, 11.54)]
    pieces['plate'].append(turned(sleeve, a, f, 12))
    for z in (11.8, 12.2):                                                                           # collars down the barrel
        pieces['plate'].append(_ring([(0.1, z - 0.04), (0.135, z), (0.1, z + 0.04)], a, f, 12))
    pieces['soot'].append(turned([(0, 12.5), (0.13, 12.5), (0.13, 12.62), (0.19, 12.84), (0.19, mz), (0.15, mz),
                                  (0.098, mz - 0.03), (0, mz - 0.15)], a, f, 12))
    b, g = (ax + 0.1, ay - 0.3, 0), (ax + 0.1, ay - 0.3, 1)                                         # the second, smaller barrel under the main one
    pieces['sash'].append(turned([(0, 9.6), (0.13, 9.6), (0.13, 10.55), (0.09, 10.62), (0, 10.62)], b, g, 10))
    pieces['soot'].append(turned([(0, 10.6), (0.055, 10.6), (0.05, 11.9), (0.08, 12.05), (0.06, 12.05), (0, 11.95)], b, g, 8))
    for dy in (-0.3, 0.3):                                                                           # the yoke: arms from the turret's cap to the receiver
        pieces['plate'].append(shipkit.beam((T['to'] + 0.04, yc + dy * 0.9, zc + 0.35), (ax + 0.3, ay + dy, 9.62), 0.05, square=True))
    out = {}
    for paint, shapes in pieces.items():
        bm = kit.join(*shapes)
        if side < 0:
            kit.mirror(bm, 'x')
        out[paint] = bm
    return out


###############
# 3. The twin tubes
###############

def duct(rings, arc=(-0.8, math.pi + 0.8), n=9):
    """A raised duct half sunk in the skin: rings of (middle, radius) along a line, each an arc of n
    points over the top from arc[0] to arc[1] (0 the side toward +x, pi/2 straight up) closed by
    its chord below, capped at both ends. A closed solid with no buried underside."""
    loops = []
    pts = [Vector(p) for p, _ in rings]
    for i, (p, r) in enumerate(rings):
        ahead = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        side = ahead.cross(Vector((0, 1, 0))).normalized()
        up = side.cross(ahead).normalized()
        loop = []
        for j in range(n):
            a = arc[0] + (arc[1] - arc[0]) * j / (n - 1)
            loop.append(Vector(p) + (side * math.cos(a) + up * math.sin(a)) * r)
        loops.append(loop)
    return solid(loops)


def tube(side):
    path = [Vector(p) for p in M.tube_path(side)]
    head = path[0] + (path[0] - path[1]).normalized() * 0.25 + Vector((0, -0.12, 0))               # sunk into the dome's frame
    tail = path[-1] + (path[-1] - path[-2]).normalized() * 0.2 + Vector((0, -0.12, 0))              # and into the pylon's root
    line = [head] + path + [tail]
    r = 0.2
    pipe = duct([(p, r) for p in line])
    bands = []
    walked, next_at = 0.0, 0.75
    for p, q in zip(line, line[1:]):                                                                 # a saddle clamp every 0.8 m, its feet in the skin
        seg = (q - p).length
        d = (q - p).normalized()
        while next_at <= walked + seg and next_at < 6.9:
            m = p + d * (next_at - walked)
            bands.append(duct([(m - d * 0.04, r + 0.022), (m + d * 0.04, r + 0.022)], arc=(-0.95, math.pi + 0.95), n=7))
            next_at += 0.8
        walked += seg
    ends = []
    for p, q in ((path[0], path[1]), (path[-1], path[-2])):                                          # the end fittings: a flange and a junction block
        d = (q - p).normalized()
        ends.append(duct([(p - d * 0.02, r + 0.045), (p + d * 0.07, r + 0.045)], n=7))
        ends.append(duct([(p - d * 0.3, r + 0.07), (p - d * 0.02, r + 0.07)], arc=(-0.6, math.pi + 0.6), n=7))
    return pipe, kit.join(*ends), kit.join(*bands)


###############
# 4. The slot fitting, 5. the quarter fitting
###############

def racetrack(half, run, z, y, n=6):
    pts = []
    for i in range(n + 1):
        a = math.pi * i / n
        pts.append((half * math.cos(a), z + run + half * math.sin(a), y))
    for i in range(n + 1):
        a = math.pi + math.pi * i / n
        pts.append((half * math.cos(a), z - run + half * math.sin(a), y))
    return [(x, yy, zz) for x, zz, yy in pts]


def slot(stand):
    S = M.SLOT
    top = M.body_at(S['z'])[3][1]
    rim = solid([racetrack(S['half'], S['long'], S['z'], top - 0.03), racetrack(S['half'], S['long'], S['z'], top + S['rim'] - 0.012),
                 racetrack(S['half'] - 0.015, S['long'], S['z'], top + S['rim']), racetrack(S['half'] - 0.09, S['long'], S['z'], top + S['rim']),
                 racetrack(S['half'] - 0.1, S['long'], S['z'], top + S['rim'] - 0.012), racetrack(S['half'] - 0.1, S['long'], S['z'], top - 0.03)], closed=True)
    stand.add('body', 'plate', rim)
    stand.add('body', 'dark', solid([racetrack(S['half'] - 0.095, S['long'], S['z'], top - 0.03), racetrack(S['half'] - 0.095, S['long'], S['z'], top + 0.012)]))
    bar = solid([[(u, top + 0.005 + h, zz) for u, h in trapezoid(0.09, 0.03, 0.6)] for zz in (S['z'] - S['long'] - 0.3, S['z'] + S['long'] + 0.3)])
    stand.add('body', 'plate', bar)


def quarter(stand):
    Q = M.QUARTER
    a, b, r = Vector(Q['a']), Vector(Q['b']), Q['r']
    L = (b - a).length
    axis = (b - a).normalized()
    stand.add('body', 'plate2', turned([(0, -0.1), (0.22, -0.08), (r, 0.03), (r, L - 0.03), (r - 0.02, L), (0, L)], a, b, 16))     # the pale canister
    darks = [_ring([(r - 0.03, t - 0.045), (r + 0.022, t), (r - 0.03, t + 0.045)], a, b, 12) for t in (0.25, 0.6, 0.95)]                  # three bands
    darks.append(turned([(0, L - 0.01), (0.2, L - 0.01), (0.2, L + 0.05), (0.15, L + 0.08), (0, L + 0.08)], a, b, 12))   # the end cap's boss
    stand.add('body', 'dark', kit.join(*darks))
    face = kit.box(0.66, 0.05, 0.66, bevel=0.012)                                                  # the square face plate across the canister's aft end
    shipkit.along(face, axis)
    kit.move(face, *(b - axis * 0.005))
    br = Vector(Q['bracket'])
    flank = M.half_at(br.z, br.y)
    x0, x1 = flank - 0.04, a.x + (b.x - a.x) * 0.45 - r * 0.7
    parts = [face,
             turned([(0, 0), (0.06, 0), (0.06, 0.05), (0.045, 0.075), (0, 0.075)], a + axis * (L * 0.42) + Vector((0, r - 0.015, 0)),
                    a + axis * (L * 0.42) + Vector((0, r + 1, 0)), 12),                                                         # the filler cap
             kit.box(x1 - x0, 0.42, 0.95, at=((x0 + x1) / 2, br.y, br.z - 0.05), bevel=0.03)]                                      # the boxed bracket, sunk in the flank
    for dz in (-0.42, 0.32):
        for dy in (-0.24, 0.24):                                                                     # bolts through the base plate
            parts.append(kit.box(0.03, 0.045, 0.045, at=(flank + 0.035, br.y + dy * 0.75, br.z - 0.05 + dz * 1.0), bevel=0.0))
    stand.add('body', 'plate', kit.join(*parts))


###############
# 6. The side door, 7. the leaf
###############

def door(stand):
    H = M.HATCH
    oc = M.octagon(-0.015)
    stand.add('side_hatch', 'hull', slab_zy(oc, 2.088, 2.105, 0.004))
    stand.add('side_hatch', 'dark', slab_zy(M.octagon(-0.03), 2.012, 2.092, 0.006))
    stand.add('side_hatch', 'plate', slab_zy(oc, 2.0, 2.016, 0.004))
    patches = [[(1.78, 3.3), (2.25, 3.22), (2.7, 3.34), (2.9, 3.62), (2.62, 4.0), (2.1, 4.1), (1.78, 3.85)],        # ochre only in patches that carry on from the wall's
               [(2.95, 2.3), (3.45, 2.25), (3.55, 2.9), (3.35, 3.05), (3.05, 2.85)],
               [(1.95, 2.25), (2.35, 2.2), (2.45, 2.6), (2.1, 2.75)]]
    stand.add('side_hatch', 'ochre', kit.join(*[slab_zy(pp, 2.1, 2.1085, 0.0) for pp in patches]))
    seams = [kit.box(0.008, 0.007, 1.8, at=(2.106, 3.32, 2.66), bevel=0.0), kit.box(0.008, 0.007, 1.8, at=(2.106, 2.72, 2.66), bevel=0.0),
             kit.box(0.008, 0.62, 0.007, at=(2.106, 3.02, 2.24), bevel=0.0), kit.box(0.008, 0.62, 0.007, at=(2.106, 3.02, 3.08), bevel=0.0)]
    stand.add('side_hatch', 'seam', kit.join(*seams))
    z0, z1 = H['from'] + 0.015, H['to'] - 0.015
    treads = []
    y = 2.32
    while y < 3.92:
        treads.append(kit.extrude([(1.986, y - 0.022), (2.004, y - 0.03), (2.004, y + 0.03), (1.986, y + 0.022)], z1 - z0 - 0.22, bevel=0.0, plane='xy', at=(0, 0, (z0 + z1) / 2)))
        y += 0.11
    stand.add('side_hatch', 'tread', kit.join(*treads))
    kerbs = [kit.box(0.075, 1.66, 0.06, at=(1.97, 3.1, zz), bevel=0.01) for zz in (z0 + 0.032, z1 - 0.032)]
    stand.add('side_hatch', 'plate', kit.join(*kerbs))
    knuckles = [turned([(0, 0), (0.06, 0), (0.06, 0.22), (0, 0.22)], (H['x'] - 0.01, H['y'] + 0.01, zz), (H['x'] - 0.01, H['y'] + 0.01, zz + 1), 12)
                for zz in (z0 + 0.12, z1 - 0.34)]
    stand.add('side_hatch', 'sash', kit.join(*knuckles))
    frame(stand)


def frame(stand):
    """The opening's heavy stepped rim on the flank (it stays when the door drops), the hinge
    blocks on the sill and the control box beside it: node 'body'."""
    H = M.HATCH
    at = lambda grow, x: [(x, y, z) for z, y in M.octagon(grow)]
    stand.add('body', 'sash', solid([at(0.005, 2.08), at(0.005, 2.15), at(0.02, 2.165), at(0.075, 2.165), at(0.085, 2.14),
                                     at(0.15, 2.135), at(0.165, 2.12), at(0.165, 2.08)], closed=True))
    hinges = [kit.box(0.09, 0.12, 0.26, at=(2.14, H['y'] - 0.07, zz), bevel=0.015) for zz in (H['from'] + 0.135 + 0.11, H['to'] - 0.355 + 0.11)]
    stand.add('body', 'plate', kit.join(*hinges))
    box = kit.box(0.07, 0.36, 0.24, at=(2.125, 2.95, H['to'] + 0.36), bevel=0.012)                 # the control box forward of the opening
    stand.add('body', 'plate', box)
    stand.add('body', 'dark', kit.box(0.012, 0.24, 0.14, at=(2.163, 2.97, H['to'] + 0.36), bevel=0.003))


def leaf(stand):
    mid, half = M.HATCH_MID, 0.825
    lip_y, lip_x = 4.125 + 0.056, 2.0 - M.HATCH_LIP[1]                                         # 5.6 cm past the lip: hull.js slides it HATCH.high - 0.055
    outline = [(1.978, 2.085), (1.978, 3.9), (lip_x + 0.035, lip_y), (lip_x, lip_y), (1.938, 3.88), (1.938, 2.085)]
    stand.add('side_leaf', 'plate', kit.extrude(outline, half * 2, bevel=0.006, plane='xy', at=(0, 0, mid)))
    treads = []
    y = 2.16
    while y < 3.82:
        treads.append(kit.extrude([(1.928, y - 0.02), (1.94, y - 0.028), (1.94, y + 0.028), (1.928, y + 0.02)], half * 2 - 0.16, bevel=0.0, plane='xy', at=(0, 0, mid)))
        y += 0.11
    stand.add('side_leaf', 'tread', kit.join(*treads))
    kerbs = [kit.box(0.03, 1.78, 0.045, at=(1.925, 2.99, mid + s * (half - 0.03)), bevel=0.008) for s in (-1, 1)]
    stand.add('side_leaf', 'plate', kit.join(*kerbs))


###############
# The part
###############

def build(stand):
    nose(stand)
    for side in (1, -1):
        for paint, bm in cannon(side).items():
            stand.add('body', paint, bm)
        pipe, collars, clamps = tube(side)
        stand.add('body', 'tube', pipe)
        stand.add('body', 'sash', collars)
        stand.add('body', 'plate', clamps)
    slot(stand)
    quarter(stand)
    door(stand)
    leaf(stand)
