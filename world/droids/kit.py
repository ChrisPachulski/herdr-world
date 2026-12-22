# The modelling kit: what every model the page reads from Blender is built with. The droids'
# drivers are beside it (astromech.py and protocol.py, their parts under astromech_parts/ and
# protocol_parts/); the hangar's and the station's are under world/blender (build.py). Everything
# is made in the game's axes, +y up and a model's front toward +z, in metres at true size with
# what stands on the floor on y = 0, and turned to Blender's axes only as it is written out. A
# model is a tree of named nodes, each with a pivot the page turns it about (crew.js poses the
# droids); a node's pieces are closed solids of one material each. The page paints every material
# itself, by name (world/blender/models.js, world/droids/model.js); the colours here are what the
# previews show.
#
#   Blender --background --factory-startup --python world/droids/astromech.py -- [--preview DIR] [--only PART]
#   Blender --background --factory-startup --python world/blender/build.py -- SET [--preview DIR] [--only PART]
import math
import os
import shutil
import subprocess
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), os.pardir, 'blender'))
import pack                                                 # noqa: E402  (world/blender/pack.py)

TAU = math.tau
TO_BLENDER = Matrix.Rotation(math.radians(90), 4, 'X')      # the game's +y up to Blender's +z up
AXES = {'x': Vector((1, 0, 0)), 'y': Vector((0, 1, 0)), 'z': Vector((0, 0, 1))}


# A far version (world/ships/blender/build.py --far) is the same scripts run again with FAR set to
# how many metres the model may be off: every shape below then takes only the sides, rings and
# bevels it needs to stay within that of itself, and add() leaves out what is too small to see.
# None builds in full. A shape keeps some of its own corners, so it never reaches further out.
FAR = None


def around(segments, r, sweep=TAU):
    """How many of segments a far version goes round a radius r in: the fewest that divide segments
    and keep every chord within FAR of the curve, and within a twelfth of r, so that a strut keeps
    its width."""
    if FAR is None or r <= 0:
        return segments
    need = (abs(sweep) / TAU) * math.pi / math.acos(1.0 - min(0.08, FAR / r))
    need = max(need, 4 if abs(sweep) > math.pi else 1)
    return next((n for n in range(1, segments + 1) if segments % n == 0 and n >= need), segments)


def thinned(points, closed=False, within=math.inf):
    """A line's points without those a far version can spare: what is left out lies within FAR of
    what stays, and within `within`."""
    if FAR is None or len(points) < 3 + closed:
        return points
    pts = [Vector(p) for p in points]

    def keep(i, j):
        a, d = pts[i], pts[j] - pts[i]
        far, at = 0.0, None
        for k in range(i + 1, j):
            t = min(1.0, max(0.0, (pts[k] - a).dot(d) / d.length_squared)) if d.length_squared > 0 else 0.0
            off = (pts[k] - a - d * t).length
            if off > far:
                far, at = off, k
        return keep(i, at) + keep(at, j) if far > min(FAR, within) else [i]
    if not closed:
        return [points[i] for i in keep(0, len(pts) - 1) + [len(pts) - 1]]
    away = max(range(len(pts)), key=lambda k: (pts[k] - pts[0]).length)
    pts.append(pts[0])
    left = keep(0, away) + keep(away, len(pts) - 1)
    if len(left) < 3:
        return points if len(points) <= 4 else [points[i] for i in sorted({0, len(points) // 4, len(points) // 2, 3 * len(points) // 4})]
    return [points[i] for i in left]


def rounding(bevel):
    """A bevel's width, or 0 where a far version would not show it."""
    return 0.0 if FAR is not None and bevel < 2 * FAR else bevel


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def arguments():
    """What follows "--" on Blender's command line: {'preview': DIR or None, 'only': PART or None}."""
    rest = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    found = {'preview': None, 'only': None}
    for i, word in enumerate(rest):
        if word in ('--preview', '--only') and i + 1 < len(rest):
            found[word[2:]] = rest[i + 1]
    return found


# ---------------------------------------------------------------------------------------------
# Shapes. Each gives back a new bmesh in the game's axes; angles are in radians unless a name
# says degrees, measured round +y from the front (+z) toward +x.

def ring_point(r, a, y=0.0):
    return Vector((r * math.sin(a), y, r * math.cos(a)))


def lathe(profile, segments=48, start=0.0, sweep=TAU, closed=False):
    """A profile of (radius, y) points turned round the y axis. List it anticlockwise as seen with
    radius to the right and y up (up the outside, back down the inside), so faces look outward; a
    point of radius 0 is a pole. closed joins the last point to the first (a ring's section).
    A sweep under a full turn leaves the two ends open: close them yourself or use shell()."""
    wide = max(abs(r) for r, _ in profile)
    segments = around(segments, wide, sweep)
    profile = thinned(profile, closed, 0.06 * wide)         # so that a small dish keeps its hollow
    bm = bmesh.new()
    whole = abs(sweep - TAU) < 1e-9
    count = segments if whole else segments + 1
    rings = []
    for r, y in profile:
        if abs(r) < 1e-9:
            rings.append([bm.verts.new((0.0, y, 0.0))] * count)
        else:
            rings.append([bm.verts.new(ring_point(r, start + sweep * j / segments, y)) for j in range(count)])
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
    for low, high in pairs:
        for j in range(segments):
            k = (j + 1) % count
            corners = []
            for v in (low[j], low[k], high[k], high[j]):
                if v not in corners:
                    corners.append(v)
            if len(corners) >= 3:
                try:
                    bm.faces.new(corners)
                except ValueError:
                    pass
    return bm


def cylinder(r, h, at=(0, 0, 0), axis='y', segments=32, bevel=0.003, r2=None):
    """A solid cylinder (a cone frustum with r2 as its top radius), its edges chamfered by bevel,
    centred on at, its length along axis."""
    top = r if r2 is None else r2
    b = min(bevel, r * 0.45, top * 0.45, h * 0.45)
    bm = lathe([(0, -h / 2), (r - b, -h / 2), (r, -h / 2 + b), (top, h / 2 - b), (top - b, h / 2), (0, h / 2)], segments)
    if axis == 'x':
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(-math.pi / 2, 3, 'Z'))
    elif axis == 'z':
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'))
    return move(bm, *at)


def box(w, h, d, at=(0, 0, 0), bevel=0.003, segments=1):
    """A solid box w across (x), h high (y), d deep (z), centred on at, every edge bevelled."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, h, d), verts=bm.verts)
    b = min(rounding(bevel), w * 0.45, h * 0.45, d * 0.45)
    if b > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=segments, affect='EDGES', profile=0.5)
    return move(bm, *at)


def ball(r, at=(0, 0, 0), segments=24, rings=12, squash=(1, 1, 1)):
    if FAR is not None:
        segments, rings = max(min(segments, 6), around(segments, r * max(squash))), max(min(rings, 4), around(rings, r * max(squash), math.pi))
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=r)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(-math.pi / 2, 3, 'X'))  # poles on y
    bmesh.ops.scale(bm, vec=squash, verts=bm.verts)
    return move(bm, *at)


def superpoint(rx, rz, a, n=2.0):
    """A point of a superellipse at angle a: n = 2 an ellipse, larger n squarer."""
    s, c = math.sin(a), math.cos(a)
    return (math.copysign(abs(s) ** (2.0 / n), s) * rx, math.copysign(abs(c) ** (2.0 / n), c) * rz)


def loft(sections, segments=32, cap=True):
    """A skin over sections stacked along y, bottom first. Each section is a dict:
    y, rx, rz (half width across and half depth), and optionally cx, cz (its middle), n (superellipse
    power: 2 round, 4 and up squarer), front and back (multiply rz toward +z and -z, to flatten a
    side). For limbs, bodies, heads; lay it along y and turn() it where it belongs."""
    segments = around(segments, max(max(s['rx'], s['rz']) for s in sections))
    bm = bmesh.new()
    rings = []
    for s in sections:
        ring = []
        for j in range(segments):
            a = TAU * j / segments
            x, z = superpoint(s['rx'], s['rz'], a, s.get('n', 2.0))
            z *= s.get('front', 1.0) if z >= 0 else s.get('back', 1.0)
            ring.append(bm.verts.new((s.get('cx', 0.0) + x, s['y'], s.get('cz', 0.0) + z)))
        rings.append(ring)
    for low, high in zip(rings, rings[1:]):
        for j in range(segments):
            k = (j + 1) % segments
            bm.faces.new((low[j], low[k], high[k], high[j]))
    if cap:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    return bm


def extrude(outline, depth, bevel=0.003, plane='zy', at=(0, 0, 0)):
    """A flat outline pushed out into a slab depth thick, its rim bevelled. plane 'zy' takes points
    (z, y) and thickens along x (a side silhouette: a leg seen from the side); 'xy' takes (x, y)
    and thickens along z (a front silhouette); 'xz' takes (x, z) and thickens along y (a plan)."""
    bm = bmesh.new()
    place = {'zy': lambda p: (0.0, p[1], p[0]), 'xy': lambda p: (p[0], p[1], 0.0), 'xz': lambda p: (p[0], 0.0, p[1])}[plane]
    along = {'zy': Vector((1, 0, 0)), 'xy': Vector((0, 0, 1)), 'xz': Vector((0, 1, 0))}[plane]
    outline = thinned(outline, True)
    bevel = rounding(bevel)
    face = bm.faces.new([bm.verts.new(place(p)) for p in outline])
    made = bmesh.ops.extrude_face_region(bm, geom=[face])
    bmesh.ops.translate(bm, vec=along * depth, verts=[g for g in made['geom'] if isinstance(g, bmesh.types.BMVert)])
    bmesh.ops.translate(bm, vec=-along * depth / 2, verts=bm.verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect='EDGES', profile=0.5)
    return move(bm, *at)


def tube(points, r, segments=10, steps=6):
    """A hose or a cable: a round tube of radius r through the points (a smooth curve through them),
    capped at both ends."""
    pts = [Vector(p) for p in points]
    path = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for s in range(steps):
            t = s / steps
            path.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t))
    path.append(pts[-1])
    path = thinned(path)
    segments = max(min(segments, 4), around(segments, r))
    bm = bmesh.new()
    rings = []
    side = None
    for i, p in enumerate(path):
        ahead = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        if side is None:
            side = ahead.cross(Vector((0, 1, 0)) if abs(ahead.y) < 0.9 else Vector((1, 0, 0))).normalized()
        else:
            side = (side - ahead * side.dot(ahead)).normalized()
        up = ahead.cross(side)
        rings.append([bm.verts.new(p + (side * math.cos(TAU * j / segments) + up * math.sin(TAU * j / segments)) * r) for j in range(segments)])
    for low, high in zip(rings, rings[1:]):
        for j in range(segments):
            k = (j + 1) % segments
            bm.faces.new((low[j], low[k], high[k], high[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def shell(surface, u0, u1, v0, v1, depth=0.003, sink=0.002, chamfer=0.0015, nu=12, nv=4):
    """A plate lying on a curved surface: a closed solid whose top stands depth proud of the surface
    (negative depth with a larger sink makes a recessed one), whose sides go sink below it, with a
    chamfered rim. surface(u, v, off) gives the point at (u, v) raised off along the surface's
    normal; chamfer is in metres and is taken off the rim in u and v by surface's own measure.
    Use on_cylinder() and on_sphere() for the two usual surfaces."""
    nu, nv = chords(surface, u0, u1, v0, v1, nu, nv)
    depth += proud()
    here = surface(u0, v0, 0.0)
    cu = chamfer / max(1e-6, (surface(u0 + 1e-3, v0, 0.0) - here).length / 1e-3)
    cv = chamfer / max(1e-6, (surface(u0, v0 + 1e-3, 0.0) - here).length / 1e-3)
    us = [u0] + [u0 + cu + (u1 - u0 - 2 * cu) * i / nu for i in range(nu + 1)] + [u1]
    vs = [v0] + [v0 + cv + (v1 - v0 - 2 * cv) * i / nv for i in range(nv + 1)] + [v1]
    bm = bmesh.new()
    edge = lambda i, j: i in (0, len(us) - 1) or j in (0, len(vs) - 1)
    top = [[bm.verts.new(surface(u, v, depth - (chamfer if edge(i, j) else 0.0))) for j, v in enumerate(vs)] for i, u in enumerate(us)]
    low = [[bm.verts.new(surface(u, v, -sink)) if edge(i, j) else None for j, v in enumerate(vs)] for i, u in enumerate(us)]
    for i in range(len(us) - 1):
        for j in range(len(vs) - 1):
            bm.faces.new((top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]))
    rim = [(i, 0) for i in range(len(us))] + [(len(us) - 1, j) for j in range(1, len(vs))] + [(i, len(vs) - 1) for i in range(len(us) - 2, -1, -1)] + [(0, j) for j in range(len(vs) - 2, 0, -1)]
    for (i, j), (k, l) in zip(rim, rim[1:] + rim[:1]):
        bm.faces.new((top[k][l], top[i][j], low[i][j], low[k][l]))
    bm.faces.new([low[i][j] for i, j in rim])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def proud():
    """How much further out a far version lays a panel: as much as its flat faces may cut under the
    curve (chords), so that what it lies on never shows through it."""
    return FAR / 2 if FAR is not None else 0.0


def chords(surface, u0, u1, v0, v1, nu, nv):
    """How many of nu by nv faces a far version of a patch of surface needs: none more than half of
    FAR off the curve."""
    if FAR is None:
        return nu, nv

    def fewest(n, at):
        for m in range(1, n):
            worst = 0.0
            for k in range(m):
                a, b = at(k / m), at((k + 1) / m)
                worst = max([worst] + [(p.lerp(q, f) - s).length for f in (0.25, 0.5, 0.75) for p, q, s in zip(a, b, at((k + f) / m))])
            if worst <= FAR / 2:
                return m
        return n
    across, up = (0.0, 0.5, 1.0), (0.0, 0.5, 1.0)
    return (fewest(nu, lambda t: [surface(u0 + (u1 - u0) * t, v0 + (v1 - v0) * o, 0.0) for o in up]),
            fewest(nv, lambda t: [surface(u0 + (u1 - u0) * o, v0 + (v1 - v0) * t, 0.0) for o in across]))


def on_cylinder(r):
    """For shell(): u is the angle round +y from the front, v is y, on a cylinder of radius r."""
    return lambda u, v, off: ring_point(r + off, u, v)


def on_sphere(r, centre=(0, 0, 0)):
    """For shell(): u is the angle round +y from the front, v the angle up from the equator, on a
    sphere of radius r about centre."""
    c = Vector(centre)
    return lambda u, v, off: c + Vector((math.sin(u) * math.cos(v), math.sin(v), math.cos(u) * math.cos(v))) * (r + off)


def on_cone(r0, y0, r1, y1):
    """For shell(): u is the angle round +y from the front, v is y, on a cone from radius r0 at y0
    to r1 at y1."""
    slope = math.atan2(r0 - r1, y1 - y0)
    return lambda u, v, off: ring_point(r0 + (r1 - r0) * (v - y0) / (y1 - y0) + off * math.cos(slope), u, v + off * math.sin(slope))


def wrap(bm, r, angle=0.0, step=0.02):
    """Bends something built flat onto a cylinder of radius r about the y axis: built with x across,
    y up and z out of the surface (z = 0 on the surface), it ends up centred at angle. It is cut
    into strips step wide first, so that it follows the curve."""
    if FAR is not None:
        step = max(step, math.sqrt(8 * r * FAR))
    xs = [v.co.x for v in bm.verts]
    x = math.floor(min(xs) / step) * step + step
    while x < max(xs) - 1e-6:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(x, 0, 0), plane_no=(1, 0, 0))
        x += step
    for v in bm.verts:
        v.co = ring_point(r + v.co.z, angle + v.co.x / r, v.co.y)
    return bm


# ---------------------------------------------------------------------------------------------
# Changing a shape. Each changes the bmesh it is given and gives it back.

def move(bm, x=0.0, y=0.0, z=0.0):
    bmesh.ops.translate(bm, vec=(x, y, z), verts=bm.verts)
    return bm


def turn(bm, axis, degrees, about=(0, 0, 0)):
    bmesh.ops.rotate(bm, verts=bm.verts, cent=about, matrix=Matrix.Rotation(math.radians(degrees), 3, axis.upper()))
    return bm


def scale(bm, x=1.0, y=1.0, z=1.0, about=(0, 0, 0)):
    c = Vector(about)
    for v in bm.verts:
        v.co = c + Vector(((v.co.x - c.x) * x, (v.co.y - c.y) * y, (v.co.z - c.z) * z))
    return bm


def mirror(bm, axis='x'):
    """The other side's copy: the shape mirrored across the plane through the origin, in place."""
    i = 'xyz'.index(axis)
    for v in bm.verts:
        v.co[i] = -v.co[i]
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


def copy(bm):
    return bm.copy()


def join(*parts):
    """Several shapes as one (the others are freed)."""
    into = parts[0]
    for other in parts[1:]:
        mesh = bpy.data.meshes.new('joining')
        other.to_mesh(mesh)
        other.free()
        into.from_mesh(mesh)
        bpy.data.meshes.remove(mesh)
    return into


def bevel(bm, width, segments=1, sharper_than=30.0):
    """Bevels every edge whose faces meet at more than sharper_than degrees."""
    if not rounding(width):
        return bm
    limit = math.radians(sharper_than)
    edges = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > limit]
    if edges:
        bmesh.ops.bevel(bm, geom=edges, offset=width, segments=segments, affect='EDGES', profile=0.5)
    return bm


def carve(bm, cutter, keep='DIFFERENCE'):
    """bm with cutter cut out of it (DIFFERENCE), or what they share (INTERSECT), or both as one
    (UNION). Both must be closed solids. The cutter is freed."""
    def stand(shape, name):
        mesh = bpy.data.meshes.new(name)
        shape.to_mesh(mesh)
        ob = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(ob)
        return ob
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.recalc_face_normals(cutter, faces=cutter.faces)
    a, b = stand(bm, 'carve-a'), stand(cutter, 'carve-b')
    cutter.free()
    mod = a.modifiers.new('carve', 'BOOLEAN')
    mod.operation = keep
    mod.solver = 'EXACT'
    mod.object = b
    done = bmesh.new()
    done.from_object(a, bpy.context.evaluated_depsgraph_get())
    for ob in (a, b):
        mesh = ob.data
        bpy.data.objects.remove(ob)
        bpy.data.meshes.remove(mesh)
    bm.free()
    return done


def specks(bm):
    """Takes out of a far version's piece every separate bit under 2 FAR across."""
    left = set(bm.verts)
    small = []
    while left:
        bit, edge = [], [left.pop()]
        while edge:
            v = edge.pop()
            bit.append(v)
            for e in v.link_edges:
                o = e.other_vert(v)
                if o in left:
                    left.remove(o)
                    edge.append(o)
        span = [max(v.co[i] for v in bit) - min(v.co[i] for v in bit) for i in range(3)]
        if Vector(span).length < 2 * FAR:
            small.extend(bit)
    if small:
        bmesh.ops.delete(bm, geom=small, context='VERTS')


def coarser(bm):
    """A far version's piece with every two corners of one solid that are nearer than FAR and face
    much the same way made one, and faces that lie flat together made one face. Each solid is
    merged only with itself and stays closed; one that would lose over a fifth of its bulk or of
    its skin so (a thin rod) has only nearer corners merged."""
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=1e-5)
    bm.normal_update()
    left = set(bm.verts)
    while left:
        bit, edge = [], [left.pop()]
        while edge:
            v = edge.pop()
            bit.append(v)
            for e in v.link_edges:
                o = e.other_vert(v)
                if o in left:
                    left.remove(o)
                    edge.append(o)
        corners = [(f.verts[0], f.verts[i], f.verts[i + 1]) for f in {f for v in bit for f in v.link_faces} for i in range(1, len(f.verts) - 1)]
        home = bit[0].co.copy()

        def measure(to):
            bulk = skin = 0.0
            for t in corners:
                a, b, c = (to.get(v, v).co - home for v in t)
                bulk += a.dot(b.cross(c)) / 6
                skin += (b - a).cross(c - a).length / 2
            return abs(bulk), skin
        bulk, skin = measure({})
        near = FAR
        while skin > 0 and bulk > 1e-4 * skin and near > FAR / 20:
            found = bmesh.ops.find_doubles(bm, verts=bit, dist=near)['targetmap']
            found = {v: to for v, to in found.items() if v.normal.dot(to.normal) > 0.5}  # never a plate's face with its back
            if not found:
                break
            b, s = measure(found)
            if b >= 0.8 * bulk and s >= 0.8 * skin:
                bmesh.ops.weld_verts(bm, targetmap=found)
                break
            near /= 2
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(0.5), use_dissolve_boundaries=False, verts=bm.verts[:], edges=bm.edges[:])
    bmesh.ops.connect_verts_concave(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.normal_update()


def bounds(bm):
    lo = Vector((min(v.co[i] for v in bm.verts) for i in range(3)))
    hi = Vector((max(v.co[i] for v in bm.verts) for i in range(3)))
    return lo, hi


# ---------------------------------------------------------------------------------------------
# The model.

class Model:
    """A model: named nodes in a tree, each with a pivot (a point in the game's axes at rest) and the
    pieces that turn with it. paints is {material name: ((r, g, b), roughness, metalness)}; shade is
    how shade_in is to be called for a model that is not the size of a droid (rays, reach, floor)."""

    def __init__(self, name, paints, shade=None):
        self.name = name
        self.shade = shade or {}
        self.nodes = {}
        self.mats = {}
        for key, (rgb, rough, metal) in paints.items():
            m = bpy.data.materials.new(key)
            if not m.node_tree:
                m.use_nodes = True
            tree = m.node_tree
            tree.nodes.clear()
            out = tree.nodes.new('ShaderNodeOutputMaterial')
            bsdf = tree.nodes.new('ShaderNodeBsdfPrincipled')
            tree.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
            bsdf.inputs['Base Color'].default_value = (*rgb, 1.0)
            bsdf.inputs['Roughness'].default_value = rough
            bsdf.inputs['Metallic'].default_value = metal
            m.diffuse_color = (*rgb, 1.0)
            m.roughness = rough
            m.metallic = metal
            self.mats[key] = m

    def node(self, name, pivot=(0, 0, 0), parent=None):
        """Declares a node: what the page will find by this name, turning about pivot."""
        if parent is not None and parent not in self.nodes:
            raise KeyError(f'{name}: no node {parent} to hang from')
        self.nodes[name] = {'pivot': Vector(pivot), 'parent': parent, 'pieces': []}

    def add(self, node, material, bm, smooth=35.0, near=False):
        """One piece of a node, of one material; the bmesh is used up. Faces meeting at under smooth
        degrees shade as one curved surface; sharper edges stay crisp. UVs are laid flat on each
        face by the way it looks, in metres, so the page's wear is the same grain everywhere.
        near: a far version has this piece as finely as it was made."""
        if node not in self.nodes:
            raise KeyError(f'no node {node}')
        if material not in self.mats:
            raise KeyError(f'no material {material}')
        if FAR is not None and not near:
            if not material.startswith(('lamp', 'lit')):    # a lit window shows however small it is
                specks(bm)
            coarser(bm)
        if not bm.faces:
            bm.free()
            return
        uv = bm.loops.layers.uv.verify()
        limit = math.radians(smooth)
        for f in bm.faces:
            f.smooth = True
            n = f.normal
            axis = max(range(3), key=lambda i: abs(n[i]))
            a, b = [i for i in range(3) if i != axis]
            for loop in f.loops:
                loop[uv].uv = (loop.vert.co[a], loop.vert.co[b])
        for e in bm.edges:
            e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0.0) < limit
        mesh = bpy.data.meshes.new(f'{node}-{material}')
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(self.mats[material])
        ob = bpy.data.objects.new(mesh.name, mesh)
        bpy.context.scene.collection.objects.link(ob)
        self.nodes[node]['pieces'].append(ob)

    def shade_in(self, rays=20, reach=0.09, floor=0.3):
        """Bakes onto every vertex how open it is to the light round it: darker in the creases, under
        the dome's rim, behind the legs, deep in a vent, and a little darker again toward the floor,
        where a droid is dirtiest. The page multiplies each surface's colour by it (the "shade"
        colour, COLOR_0 in the .glb), which is the soft shadow a droid casts on itself. Each vertex
        looks out along rays spread over the half of the sky it faces and counts the ones that
        meet another surface of the droid within reach. floor is the height under which the grime
        gathers; 0 leaves it out (a thing that does not stand on a floor)."""
        from mathutils.bvhtree import BVHTree
        pieces = [ob for node in self.nodes.values() for ob in node['pieces']]
        points, faces = [], []
        for ob in pieces:
            base = len(points)
            points.extend(v.co.copy() for v in ob.data.vertices)
            faces.extend([base + i for i in p.vertices] for p in ob.data.polygons)
        if not faces:
            return
        tree = BVHTree.FromPolygons(points, faces)
        spread = []
        for i in range(rays):                               # even over the hemisphere, more of them near the normal
            u = (i + 0.5) / rays
            r, a = math.sqrt(u), i * 2.39996323
            spread.append((r * math.cos(a), r * math.sin(a), math.sqrt(1.0 - u)))
        for ob in pieces:
            mesh = ob.data
            shades = []
            for v in mesh.vertices:
                n = v.normal
                t = n.orthogonal().normalized()
                b = n.cross(t)
                start = v.co + n * max(0.0015, reach * 0.004)
                met = 0
                for x, y, z in spread:
                    if tree.ray_cast(start, t * x + b * y + n * z, reach)[0] is not None:
                        met += 1
                grime = max(0.0, min(1.0, (floor - v.co.y) / floor)) if floor > 0 else 0.0
                shades.append((0.3 + 0.7 * (1.0 - met / rays)) * (1.0 - 0.2 * grime))
            layer = mesh.color_attributes.new('shade', 'FLOAT_COLOR', 'CORNER')
            flat = []
            for loop in mesh.loops:
                s = shades[loop.vertex_index]
                flat.extend((s, s, s, 1.0))
            layer.data.foreach_set('color', flat)
            mesh.color_attributes.active_color = layer
            mesh.color_attributes.render_color_index = 0

    def finish(self):
        """Shades the droid in (shade_in), joins each node's pieces into one object on its pivot and
        hangs the tree. Gives back {node: triangles}."""
        self.shade_in(**self.shade)
        made = {}
        count = {}
        for name, node in self.nodes.items():
            obs = node['pieces']
            if obs:
                if len(obs) > 1:
                    with bpy.context.temp_override(active_object=obs[0], selected_editable_objects=obs, selected_objects=obs, object=obs[0]):
                        bpy.ops.object.join()
                ob = obs[0]
                ob.data.transform(Matrix.Translation(-node['pivot']))
                ob.data.transform(TO_BLENDER)
                ob.data.name = name
                count[name] = sum(len(p.vertices) - 2 for p in ob.data.polygons)
            else:
                ob = bpy.data.objects.new(name, None)
                bpy.context.scene.collection.objects.link(ob)
                count[name] = 0
            ob.name = name
            made[name] = ob
        for name, node in self.nodes.items():
            ob = made[name]
            parent = node['parent']
            ob.location = TO_BLENDER @ (node['pivot'] - (self.nodes[parent]['pivot'] if parent else Vector((0, 0, 0))))
            if parent:
                ob.parent = made[parent]
        bpy.context.view_layer.update()
        self.made = made
        return count

    def write(self, path):
        """The .glb, compressed for the page."""
        self.export(path)
        print(pack.pack(path))

    def export(self, path):
        """The .glb: the node tree, positions, normals, UVs and the baked shade. No textures, lights
        or cameras."""
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=True, export_normals=True, export_texcoords=True,
                                  export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True,
                                  export_cameras=False, export_lights=False, export_animations=False)

    def preview(self, outdir, size=900, samples=40, views=None, pose=None):
        """Renders the model for checking against the reference frames: front, side, back,
        three-quarter and top, each <outdir>/<name>-<view>.png, and all of them tiled as
        <outdir>/<name>-sheet.png. Faces seen from behind (inside out, or a hole in a solid) show
        hot pink. pose is {node: (axis, degrees)} or {node: (axis, degrees, (dx, dy, dz))} to turn
        nodes about their pivots (and slide them) first, in the game's axes, to check a joint; views
        is {name: (direction to the camera, orthographic)}."""
        os.makedirs(outdir, exist_ok=True)
        scene = bpy.context.scene
        for node, (axis, degrees, *slide) in (pose or {}).items():
            self.made[node].rotation_euler = (TO_BLENDER @ Matrix.Rotation(math.radians(degrees), 4, axis.upper()) @ TO_BLENDER.inverted()).to_euler()
            if slide:
                self.made[node].location = self.made[node].location + TO_BLENDER @ Vector(slide[0])
        bpy.context.view_layer.update()
        for m in self.mats.values():                       # hot pink behind every face
            tree = m.node_tree
            out = next(n for n in tree.nodes if n.type == 'OUTPUT_MATERIAL')
            bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
            if any(n.type == 'MIX_SHADER' for n in tree.nodes):
                continue
            mix, facing, pink = tree.nodes.new('ShaderNodeMixShader'), tree.nodes.new('ShaderNodeNewGeometry'), tree.nodes.new('ShaderNodeEmission')
            pink.inputs['Color'].default_value = (1.0, 0.0, 0.6, 1.0)
            pink.inputs['Strength'].default_value = 3.0
            tree.links.new(facing.outputs['Backfacing'], mix.inputs[0])
            tree.links.new(bsdf.outputs['BSDF'], mix.inputs[1])
            tree.links.new(pink.outputs['Emission'], mix.inputs[2])
            tree.links.new(mix.outputs['Shader'], out.inputs['Surface'])
        corners = [ob.matrix_world @ Vector(c) for ob in self.made.values() if ob.type == 'MESH' for c in ob.bound_box]
        lo = Vector((min(c[i] for c in corners) for i in range(3)))
        hi = Vector((max(c[i] for c in corners) for i in range(3)))
        mid, span = (lo + hi) / 2, max(hi - lo) * 1.12
        scene.render.engine = 'CYCLES'
        scene.cycles.samples = samples
        scene.cycles.use_denoising = True
        scene.cycles.device = 'CPU'
        try:                                               # the GPU when there is one: many lanes render at once
            prefs = bpy.context.preferences.addons['cycles'].preferences
            prefs.compute_device_type = 'METAL' if sys.platform == 'darwin' else 'NONE'
            prefs.get_devices()
            gpus = [d for d in prefs.devices if d.type != 'CPU']
            for d in prefs.devices:
                d.use = d.type != 'CPU'
            if gpus and prefs.compute_device_type != 'NONE':
                scene.cycles.device = 'GPU'
        except (KeyError, TypeError, AttributeError) as error:
            print('WARNING: rendering on the CPU:', error)
        scene.render.resolution_x = scene.render.resolution_y = size
        scene.render.image_settings.file_format = 'PNG'
        world = bpy.data.worlds.new('preview')
        world.use_nodes = True
        back = world.node_tree.nodes.get('Background') or world.node_tree.nodes.new('ShaderNodeBackground')
        back.inputs[0].default_value = (0.42, 0.45, 0.5, 1.0)
        back.inputs[1].default_value = 0.9
        scene.world = world
        for at, energy in (((3, -4, 5), 2.2), ((-4, -2, 2), 0.9), ((0, 5, 3), 1.1)):
            sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
            sun.data.energy = energy
            sun.data.angle = math.radians(12)
            sun.rotation_euler = Vector(at).to_track_quat('Z', 'Y').to_euler()
            scene.collection.objects.link(sun)
        cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
        scene.collection.objects.link(cam)
        scene.camera = cam
        # Directions are the game's: +z is the droid's front, +x its left as seen from the front... (to the camera's right)
        views = views or {'front': ((0, 0.05, 1), True), 'side': ((1, 0.05, 0), True), 'back': ((0, 0.05, -1), True), 'quarter': ((0.75, 0.35, 1), False), 'top': ((0, 1, 0.001), True)}
        shots = []
        for name, (toward, flat) in views.items():
            way = (TO_BLENDER @ Vector(toward)).normalized()
            cam.data.type = 'ORTHO' if flat else 'PERSP'
            cam.data.ortho_scale = span
            cam.data.lens = 70
            cam.location = mid + way * (span * (4.0 if flat else 2.15))
            cam.rotation_euler = way.to_track_quat('Z', 'Y').to_euler()
            cam.data.clip_start = min(0.1, span * 0.01)
            cam.data.clip_end = max(100.0, span * 8.0)
            scene.render.filepath = os.path.join(outdir, f'{self.name}-{name}.png')
            bpy.ops.render.render(write_still=True)
            shots.append(scene.render.filepath)
        magick = shutil.which('magick') or '/opt/homebrew/bin/magick'
        sheet = os.path.join(outdir, f'{self.name}-sheet.png')
        try:
            labelled = [part for shot in shots for part in ('-label', os.path.basename(shot)[len(self.name) + 1:-4], shot)]
            fonts = [f for f in ('/System/Library/Fonts/Menlo.ttc', '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf') if os.path.exists(f)]
            subprocess.run([magick, 'montage', *(labelled if fonts else shots), *(['-font', fonts[0], '-pointsize', '22'] if fonts else []), '-tile', f'{len(shots)}x1', '-geometry', '+4+4', '-background', '#222', '-fill', '#ddd', sheet], check=True)
        except (OSError, subprocess.CalledProcessError) as error:
            print('WARNING: no contact sheet:', error)
            sheet = None
        return sheet or shots
