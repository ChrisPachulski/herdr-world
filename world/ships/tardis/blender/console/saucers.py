# The time rotor's two saucers, their paint crazed in Blender: tardis/console.js's two lens-edged
# plates (console.js rotorColumn), exported from the game as they are built and kept as they are,
# triangle for triangle, so the room keeps its budget; Blender gives them their own unwrap and
# bakes onto it the pale green-grey paint crazed all over in fine cracks, chipped and grimed toward
# the rim, as a colour map with the cracks' shade in it and a normal map for the cracks (31, 45).
#
#   Blender --background --factory-startup --python world/ships/tardis/blender/console/saucers.py -- <console-src.json>
#
# console-src.json comes from the rig's x-pieces.mjs. Writes saucers.glb (saucer0, the lower, and
# saucer1), saucers-color.jpg and saucers-normal.jpg beside this file.
import json, math, os, sys
import bmesh, bpy
import numpy as np
from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = json.load(open(sys.argv[sys.argv.index('--') + 1]))
SIZE = 1024                                                 # about 1.3 mm a texel across the lower plate
TO_BLENDER = Matrix.Rotation(math.radians(90), 4, 'X')

def sock(sockets, ident):
    return next(s for s in sockets if s.identifier == ident)   # a Mix node's colour sockets share names with its float ones

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'METAL'
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type != 'CPU'
sc.cycles.device = 'GPU'
sc.world = bpy.data.worlds.new('w')

plates = []
for k, s in enumerate(SRC['saucers']):
    pos = np.array(s['position'], np.float32).reshape(-1, 3)
    tri = np.array(s['index'], np.int64).reshape(-1, 3)
    me = bpy.data.meshes.new('saucer%d' % k)
    me.from_pydata(pos.tolist(), [], tri.tolist())
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0002)   # the lathe's seam
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new('saucer%d' % k, me)
    sc.collection.objects.link(ob)
    me.uv_layers.new(name='UVMap')
    plates.append(ob)

# One unwrap for both, packed together.
bpy.ops.object.select_all(action='DESELECT')
for ob in plates:
    ob.select_set(True)
bpy.context.view_layer.objects.active = plates[0]
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=0.004)
bpy.ops.uv.pack_islands(margin=0.004)
bpy.ops.object.mode_set(mode='OBJECT')

# The paint (31, 45): pale green-grey, crazed in a fine net of dark cracks with pale lifted edges,
# a few broad ones through it, chipped to a darker undercoat and grimed toward the rim and beneath.
mat = bpy.data.materials.new('crazed')
nt = mat.node_tree
N, L = nt.nodes, nt.links
for n in list(N):
    N.remove(n)
out = N.new('ShaderNodeOutputMaterial')
bsdf = N.new('ShaderNodeBsdfPrincipled')
emit = N.new('ShaderNodeEmission')
coord = N.new('ShaderNodeTexCoord')
warp = N.new('ShaderNodeTexNoise'); warp.inputs['Scale'].default_value = 14.0; warp.inputs['Detail'].default_value = 3.0
wscale = N.new('ShaderNodeVectorMath'); wscale.operation = 'SCALE'; wscale.inputs['Scale'].default_value = 0.025
wadd = N.new('ShaderNodeVectorMath'); wadd.operation = 'ADD'
L.new(coord.outputs['Object'], warp.inputs['Vector']); L.new(warp.outputs['Color'], wscale.inputs[0])
L.new(coord.outputs['Object'], wadd.inputs[0]); L.new(wscale.outputs[0], wadd.inputs[1])
def net(scale, width):
    v = N.new('ShaderNodeTexVoronoi'); v.feature = 'DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value = scale
    L.new(wadd.outputs[0], v.inputs['Vector'])
    r = N.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = 0.0; r.inputs['From Max'].default_value = width
    r.inputs['To Min'].default_value = 1.0; r.inputs['To Max'].default_value = 0.0
    L.new(v.outputs['Distance'], r.inputs['Value'])
    return r.outputs['Result']
fine = net(60.0, 0.04)
broad = net(14.0, 0.025)
cracks = N.new('ShaderNodeMath'); cracks.operation = 'MAXIMUM'
L.new(fine, cracks.inputs[0]); L.new(broad, cracks.inputs[1])
chip = N.new('ShaderNodeTexNoise'); chip.inputs['Scale'].default_value = 9.0; chip.inputs['Detail'].default_value = 6.0
chipr = N.new('ShaderNodeMapRange'); chipr.inputs['From Min'].default_value = 0.66; chipr.inputs['From Max'].default_value = 0.7
L.new(coord.outputs['Object'], chip.inputs['Vector']); L.new(chip.outputs['Fac'], chipr.inputs['Value'])
sep = N.new('ShaderNodeSeparateXYZ'); L.new(coord.outputs['Object'], sep.inputs['Vector'])
rim = N.new('ShaderNodeVectorMath'); rim.operation = 'LENGTH'
flat = N.new('ShaderNodeCombineXYZ'); L.new(sep.outputs['X'], flat.inputs['X']); L.new(sep.outputs['Z'], flat.inputs['Y'])
L.new(flat.outputs['Vector'], rim.inputs[0])
rimr = N.new('ShaderNodeMapRange'); rimr.inputs['From Min'].default_value = 0.4; rimr.inputs['From Max'].default_value = 0.66; rimr.inputs['To Max'].default_value = 0.45
L.new(rim.outputs['Value'], rimr.inputs['Value'])
paint = N.new('ShaderNodeMix'); paint.data_type = 'RGBA'
sock(paint.inputs, 'A_Color').default_value = (0.55, 0.60, 0.46, 1)   # #C4CBB2, linear
sock(paint.inputs, 'B_Color').default_value = (0.16, 0.13, 0.08, 1)   # grime
L.new(rimr.outputs['Result'], paint.inputs['Factor'])
chipped = N.new('ShaderNodeMix'); chipped.data_type = 'RGBA'
sock(chipped.inputs, 'B_Color').default_value = (0.30, 0.24, 0.16, 1)   # the undercoat where it has flaked
L.new(sock(paint.outputs, 'Result_Color'), sock(chipped.inputs, 'A_Color')); L.new(chipr.outputs['Result'], chipped.inputs['Factor'])
cracked = N.new('ShaderNodeMix'); cracked.data_type = 'RGBA'
sock(cracked.inputs, 'B_Color').default_value = (0.04, 0.035, 0.025, 1)
L.new(sock(chipped.outputs, 'Result_Color'), sock(cracked.inputs, 'A_Color')); L.new(cracks.outputs['Value'], cracked.inputs['Factor'])
height = N.new('ShaderNodeMath'); height.operation = 'ADD'
L.new(cracks.outputs['Value'], height.inputs[0]); L.new(chipr.outputs['Result'], height.inputs[1])
bump = N.new('ShaderNodeBump'); bump.inputs['Distance'].default_value = 0.0012; bump.invert = True
L.new(height.outputs['Value'], bump.inputs['Height'])
L.new(sock(cracked.outputs, 'Result_Color'), bsdf.inputs['Base Color'])
L.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
L.new(sock(cracked.outputs, 'Result_Color'), emit.inputs['Color'])
L.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
slot = N.new('ShaderNodeTexImage')
N.active = slot
for ob in plates:
    ob.data.materials.append(mat)

bpy.ops.object.select_all(action='DESELECT')
for ob in plates:
    ob.select_set(True)
bpy.context.view_layer.objects.active = plates[0]
def bake(kind, samples, emitting=False):
    img = bpy.data.images.new(kind, SIZE, SIZE, float_buffer=True)
    img.colorspace_settings.name = 'Non-Color'
    slot.image = img
    sc.cycles.samples = samples
    if emitting:
        L.new(emit.outputs['Emission'], out.inputs['Surface'])
    bpy.ops.object.bake(type=kind, margin=8, use_clear=True)
    if emitting:
        L.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    return np.array(img.pixels[:], np.float32).reshape(SIZE, SIZE, 4)
color = bake('EMIT', 1, True)
sc.world.light_settings.distance = 0.15
ao = bake('AO', 64)
normal = bake('NORMAL', 1)
rgb = color[:, :, :3] * (0.25 + 0.75 * ao[:, :, :1])
def save(pixels, name, srgb):
    img = bpy.data.images.new(name, SIZE, SIZE)
    p = np.concatenate([np.clip(pixels, 0, 1), np.ones((SIZE, SIZE, 1), np.float32)], axis=2)
    if srgb:
        p[:, :, :3] = np.where(p[:, :, :3] <= 0.0031308, p[:, :, :3] * 12.92, 1.055 * p[:, :, :3] ** (1 / 2.4) - 0.055)
    img.pixels[:] = p.ravel()
    img.filepath_raw = os.path.join(HERE, name)
    img.file_format = 'JPEG'
    img.save()
save(rgb, 'saucers-color.jpg', True)
save(normal[:, :, :3], 'saucers-normal.jpg', False)

bpy.ops.object.select_all(action='DESELECT')
for ob in plates:
    ob.data.materials.clear()
    ob.data.transform(TO_BLENDER)
    ob.select_set(True)
    print('SAUCER', ob.name, len(ob.data.polygons), 'faces')
bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, 'saucers.glb'), export_format='GLB', use_selection=True, export_yup=True,
                          export_normals=True, export_texcoords=True, export_materials='NONE', export_cameras=False,
                          export_lights=False, export_animations=False)
# Packed for the page as every model here is (world/blender/packglb.py).
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), os.pardir, os.pardir, os.pardir, os.pardir, 'blender'))
import packglb                                      # noqa: E402
packglb.pack(os.path.join(HERE, 'saucers.glb'))
