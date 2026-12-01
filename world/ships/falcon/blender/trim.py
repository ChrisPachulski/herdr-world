# What each part's pieces are thinned to before they join the model, so the five parts together
# keep to the ship's triangle budget (measures.BUDGET): flat runs of faces are merged into one face
# (a panel's grid, a slab's sides), and a part still over its share has its pieces collapsed to the
# ratio it is given. A part wraps its build: build = trim.lean('mandibles', build, ratio).
import math

import bmesh
import bpy

FLAT = math.radians(0.5)                            # faces bent less than this from their neighbours become one


def tris(bm):
    return sum(len(f.verts) - 2 for f in bm.faces)


def thin(bm, ratio):
    bmesh.ops.dissolve_limit(bm, angle_limit=FLAT, use_dissolve_boundaries=False, verts=bm.verts[:], edges=bm.edges[:])
    if ratio >= 1.0 or tris(bm) < 40:
        return bm
    mesh = bpy.data.meshes.new('trim')
    bm.to_mesh(mesh)
    stand = bpy.data.objects.new('trim', mesh)
    bpy.context.scene.collection.objects.link(stand)
    cut = stand.modifiers.new('trim', 'DECIMATE')
    cut.ratio = ratio
    cut.use_collapse_triangulate = True
    made = stand.evaluated_get(bpy.context.evaluated_depsgraph_get())
    out = bmesh.new()
    out.from_mesh(made.to_mesh())
    made.to_mesh_clear()
    bpy.data.objects.remove(stand)
    bpy.data.meshes.remove(mesh)
    bm.free()
    return out


def lean(name, build, ratio=1.0):
    def built(stand):
        add = stand.add
        count = [0, 0]

        def one(shape):
            count[0] += tris(shape)
            shape = thin(shape, ratio)
            count[1] += tris(shape)
            return shape

        def added(node, material, shape, *rest, **named):
            if isinstance(shape, dict):
                shape = {role: one(bm) for role, bm in shape.items()}
            else:
                shape = one(shape)
            return add(node, material, shape, *rest, **named)

        stand.add = added
        try:
            return build(stand)
        finally:
            stand.add = add
            print('TRIM', name, count[0], '->', count[1])
    return built
