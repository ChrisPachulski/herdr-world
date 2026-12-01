# Six rocks for the belts and streams world/heavens.js draws by the thousand (rockSwarm): nodes
# rock_1 .. rock_6, each a different body: a potato, a long shard, a flattened slab, a contact
# binary (two lobes joined at a neck), a blocky one with a broken face, and one with a big crater.
# Each starts as a dense icosphere whose points are pushed out and in by layered noise and by
# deliberate dents, flats and craters, and is then decimated to its budget (measures.ROCK_TRIS),
# so the triangles go where the form bends. All in 'rock'.
#
# Frame: each rock about its own middle (the origin), in the game's axes, its widest radius 1; the
# page scales and turns them.
#
# For the page:
#   - rock_1 .. rock_6 replace rockGeometry(): six fixed shapes instead of noise-made ones; a
#     swarm can take them in turn (variants up to 6) and keep its own scale, turn and colour.
#   - No flat face is left for a picture; no points are needed.
#   - Each is centred on its origin with its widest point at radius 1 (within a few millimetres).
import math

import bmesh
import bpy
import kit
from mathutils import Vector, noise

DENSE = 4                                                   # icosphere subdivisions before decimating (5120 faces)


def layered(p, amp, freq, octaves, seed):
    """Fractal noise at p: octaves of Perlin, each twice as fine and half as strong."""
    total, a, f = 0.0, amp, freq
    for i in range(octaves):
        total += a * noise.noise(p * f + Vector((seed * 7.1 + i * 13.3, seed * 3.7, seed * 5.9 - i)), noise_basis='PERLIN_NEW')
        a, f = a * 0.5, f * 2.1
    return total


def creases(p, seed):
    """Sharp-bottomed valleys where the noise crosses zero: the cracks and ridges of broken rock."""
    return 0.08 * (1.0 - abs(noise.noise(p * 2.6 + Vector((seed * 2.3, 9.0, seed)), noise_basis='PERLIN_NEW'))) ** 4


def bowl(d, centre, size, depth, rim=0.0):
    """How far a crater or dent of angular radius size (radians) about direction centre lowers d;
    rim raises a lip round it."""
    t = d.angle(centre) / size
    low = depth * (1.0 - t * t) if t < 1.0 else 0.0
    return low - rim * math.exp(-((t - 1.0) / 0.22) ** 2)


def through_spheres(d, spheres):
    """How far from the origin along d the surface of a union of spheres lies (the farthest hit)."""
    best = 0.0
    for centre, r in spheres:
        c = Vector(centre)
        b = d.dot(c)
        disc = b * b - c.length_squared + r * r
        if disc > 0:
            best = max(best, b + math.sqrt(disc))
    return best


def flatten(p, planes):
    """Cuts p back onto each plane (normal, distance) it stands beyond: a broken, flat face."""
    for n, c in planes:
        out = p.dot(n) - c
        if out > 0:
            p = p - n * out
    return p


def unit(x, y, z):
    return Vector((x, y, z)).normalized()


def potato(d):
    p = d * (1.0 + layered(d, 0.24, 1.4, 5, 1) - creases(d, 1) - bowl(d, unit(0.4, 0.8, 0.3), 0.6, 0.16) - bowl(d, unit(-0.7, -0.3, -0.5), 0.5, 0.12))
    return Vector((p.x * 1.0, p.y * 0.72, p.z * 0.85))


def shard(d):
    p = d * (1.0 + layered(d, 0.07, 1.8, 3, 2))
    p = Vector((p.x * 0.42, p.y * 0.34, p.z * 1.0))
    p.rotate(kit.Matrix.Rotation(0.35 * p.z, 3, 'Z'))       # a slight twist along its length
    return flatten(p, [(unit(1, 0.4, 0.1), 0.3), (unit(-0.8, 0.7, -0.05), 0.27), (unit(0.2, -1, 0.15), 0.25), (unit(0.3, 0.2, 1), 0.78), (unit(-0.2, 0.5, -1), 0.8)])


def slab(d):
    p = d * (1.0 + layered(d, 0.18, 1.6, 5, 3) - creases(d, 3) - bowl(d, unit(0.5, 0.1, -0.8), 0.45, 0.1))
    p = Vector((p.x * 1.0, p.y * 0.36, p.z * 0.82))
    return flatten(p, [(unit(0.08, 1, 0.1), 0.27), (unit(-0.05, -1, 0.12), 0.29), (unit(1, 0.1, 0.6), 0.92)])


def binary(d):
    r = through_spheres(d, [((-0.42, 0.0, -0.05), 0.56), ((0.48, 0.06, 0.1), 0.44)])
    p = d * r * (1.0 + layered(d * r, 0.14, 1.9, 5, 4) - creases(d, 4) - bowl(d, unit(-0.6, 0.6, 0.5), 0.35, 0.08))
    return p


def blocky(d):
    q = Vector((d.x / 0.95, d.y / 0.72, d.z / 0.82))
    r = 1.0 / (abs(q.x) ** 4.5 + abs(q.y) ** 4.5 + abs(q.z) ** 4.5) ** (1 / 4.5)
    p = d * r * (1.0 + layered(d, 0.06, 1.7, 3, 5))
    n = unit(0.55, 0.45, 0.7)
    jag = 0.07 * noise.noise(p * 4.3 + Vector((5, 1, 2)), noise_basis='VORONOI_F2F1')
    return flatten(p, [(n, 0.5 - jag), (unit(-0.3, -0.9, 0.2), 0.55)])


def cratered(d):
    p = d * (1.0 + layered(d, 0.12, 1.5, 5, 6) - creases(d, 6) - bowl(d, unit(0.25, 0.45, 0.85), 0.72, 0.45, 0.1) - bowl(d, unit(-0.8, -0.2, -0.3), 0.32, 0.14, 0.05) - bowl(d, unit(0.7, -0.6, 0.1), 0.22, 0.1, 0.03))
    return Vector((p.x * 1.0, p.y * 0.88, p.z * 0.94))


ROCK_SHAPES = [potato, shard, slab, binary, blocky, cratered]


def decimate(bm, tris):
    """bm brought down to at most tris triangles by edge collapse, which keeps the silhouette."""
    mesh = bpy.data.meshes.new('rock-dense')
    bm.to_mesh(mesh)
    bm.free()
    ob = bpy.data.objects.new('rock-dense', mesh)
    bpy.context.scene.collection.objects.link(ob)
    ratio = tris / len(mesh.polygons)
    while True:
        mod = ob.modifiers.new('fewer', 'DECIMATE')
        mod.decimate_type = 'COLLAPSE'
        mod.ratio = ratio
        mod.use_collapse_triangulate = True
        done = bmesh.new()
        done.from_object(ob, bpy.context.evaluated_depsgraph_get())
        if len(done.faces) <= tris:
            break
        done.free()
        ob.modifiers.remove(mod)
        ratio *= 0.95
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(mesh)
    return done


def rock(shape, tris):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=DENSE, radius=1.0)
    for v in bm.verts:
        v.co = shape(v.co.normalized())
    widest = max(v.co.length for v in bm.verts)
    for v in bm.verts:
        v.co = v.co / widest
    bm = decimate(bm, tris)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def build(stand):
    M = stand.measures
    for i, shape in enumerate(ROCK_SHAPES[:M.ROCKS]):
        stand.add('rock_%d' % (i + 1), 'rock', rock(shape, M.ROCK_TRIS - 6), 48)
