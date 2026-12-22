# The console room's coral struts and the console's six coral legs, grown on in Blender. The
# inside's own (tardis/coral.js, tardis/console.js), exported from the game as they are built, are subdivided and
# given long tendons, grooves and swellings by layered displacement, as the frames show the set's
# coral (16, 19, 39). That detailed coral is then baked onto a copy cut back to about the first
# build's triangles, so the room keeps its budget (plan.js): its tendons as a normal map and its
# crevices as an occlusion map, both on a second uv. Displacement only ever pushes in, so every
# strut stays inside the girth plan.js keeps clear.
#
#   Blender --background --factory-startup --python world/ships/tardis/blender/coral/coral.py -- <coral-src.json>
#
# coral-src.json comes from the rig's x-coral.mjs: each piece's world matrix, position, uv, colour
# and index. Writes coral.glb (sand, coral, dark, leg0 to leg5), coral-normal.jpg and coral-ao.jpg.
import json, math, os, sys
import bmesh, bpy
import numpy as np
from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = json.load(open(sys.argv[sys.argv.index('--') + 1]))
GROW = 0.72                                                 # the cut-back copy's faces, as a share of the first build's triangles: about 1.15 times its triangles once exported
AO_REACH = 0.3                                              # how far a crevice looks for cover, in metres
SIZE = 2048                                                 # the two maps
TO_BLENDER = Matrix.Rotation(math.radians(90), 4, 'X')

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'METAL'
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type != 'CPU'
sc.cycles.device = 'GPU'
sc.cycles.samples = 64
sc.world = bpy.data.worlds.new('w')

def texture(kind, size, **extra):
    t = bpy.data.textures.new(kind + str(size), kind)
    t.noise_scale = size
    for k, v in extra.items():
        setattr(t, k, v)
    return t

def matrix(w):
    return Matrix([[w[0], w[4], w[8], w[12]], [w[1], w[5], w[9], w[13]], [w[2], w[6], w[10], w[14]], [0, 0, 0, 1]])

# The coral's surface, from the frames (16, 19, 39): smooth and sinewy, long tendons and grooves
# running down each limb as it twists, over broad swellings, and a fine grain. The tendons are cut
# in the limbs' own grain (their uv, around by along) so they follow each limb's length.
LAYERS = [
    (texture('CLOUDS', 0.5, noise_depth=1), 0.035, 'LOCAL'),
    (texture('MARBLE', 0.35, marble_type='SHARP', turbulence=2.0, noise_depth=2), 0.03, 'grain'),
    (texture('CLOUDS', 0.12, noise_depth=0), 0.006, 'LOCAL'),
    (texture('CLOUDS', 0.02, noise_depth=0), 0.0015, 'LOCAL'),
]

pairs = []
for skin in SRC:
    pos = np.array(skin['position'], np.float32).reshape(-1, 3)
    uv = np.array(skin['uv'], np.float32).reshape(-1, 2)
    col = np.array(skin['color'], np.float32).reshape(-1, skin['colorSize']) if skin['color'] else np.ones((len(pos), 3), np.float32)   # the legs have none
    tri = np.array(skin['index'], np.int64).reshape(-1, 3) if skin['index'] else np.arange(len(pos)).reshape(-1, 3)
    me = bpy.data.meshes.new(skin['name'])
    me.from_pydata(pos.tolist(), [], tri.tolist())
    corner = tri.ravel()
    layer = me.uv_layers.new(name='UVMap')
    layer.data.foreach_set('uv', uv[corner].ravel())
    grain = me.uv_layers.new(name='grain')
    gu = uv[corner].copy()
    gu[:, 1] *= 0.12                                        # along the limb drawn out, so the tendons run its length
    grain.data.foreach_set('uv', gu.ravel())
    me.uv_layers.active = layer
    colour = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    rgba = np.ones((len(corner), 4), np.float32)
    rgba[:, :3] = col[corner, :3]
    colour.data.foreach_set('color', rgba.ravel())
    me.color_attributes.active_color = colour
    me.color_attributes.render_color_index = me.color_attributes.find('Col')
    me.transform(matrix(skin['world']))                     # each piece where it stands, so they shade one another rightly
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)   # the tubes' seams, so the detail does not tear them open
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    # The cut-back copy: the first build's own shape, smoothed once and cut to its budget.
    low = bpy.data.objects.new(skin['name'], me.copy())
    sc.collection.objects.link(low)
    low.data.uv_layers.remove(low.data.uv_layers['grain'])
    high = bpy.data.objects.new(skin['name'] + '-high', me)
    sc.collection.objects.link(high)
    sub = high.modifiers.new('sub', 'SUBSURF')
    sub.levels = sub.render_levels = 2
    thin = 0.22 if skin['name'].startswith('leg') else 1  # a leg is a hand-span thick: the struts' depth would whittle it to a twig
    for k, (tex, strength, space) in enumerate(LAYERS):
        dis = high.modifiers.new('d%d' % k, 'DISPLACE')
        dis.texture = tex
        dis.texture_coords = 'LOCAL' if space == 'LOCAL' else 'UV'
        if space != 'LOCAL':
            dis.uv_layer = space
        dis.strength = strength * thin
        dis.mid_level = 1.0                                 # in only
    bpy.context.view_layer.objects.active = high
    for m in list(high.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    # The low copy takes the broad swellings too, so its outline is the grown coral's, not the first's.
    sw = low.modifiers.new('swell', 'SUBSURF')
    sw.levels = 1
    d0 = low.modifiers.new('d0', 'DISPLACE')
    d0.texture, d0.texture_coords, d0.strength, d0.mid_level = LAYERS[0][0], 'LOCAL', LAYERS[0][1] * thin, 1.0
    dec = low.modifiers.new('keep', 'DECIMATE')
    dec.ratio = GROW * len(tri) / (len(tri) * 4)
    bpy.context.view_layer.objects.active = low
    for m in list(low.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    low['world'] = skin['world']
    pairs.append((high, low))

# Occlusion on the detailed coral, all of it together, into a colour layer the bake reads back.
plain = bpy.data.materials.new('plain')
for high, _ in pairs:
    high.data.materials.append(plain)
    ao = high.data.color_attributes.new('ao', 'FLOAT_COLOR', 'CORNER')
    high.data.color_attributes.active_color = ao
for _, low in pairs:
    low.hide_render = True                                  # the cut-back copies must not shade the grown coral
bpy.ops.object.select_all(action='DESELECT')
for high, _ in pairs:
    high.select_set(True)
bpy.context.view_layer.objects.active = pairs[0][0]
sc.world.light_settings.distance = AO_REACH
bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
for _, low in pairs:
    low.hide_render = False

# The detailed coral shows its occlusion as light, for the second bake.
shown = bpy.data.materials.new('shown')
nt = shown.node_tree
for n in list(nt.nodes):
    nt.nodes.remove(n)
attr = nt.nodes.new('ShaderNodeAttribute')
attr.attribute_name = 'ao'
emit = nt.nodes.new('ShaderNodeEmission')
out = nt.nodes.new('ShaderNodeOutputMaterial')
nt.links.new(attr.outputs['Color'], emit.inputs['Color'])
nt.links.new(emit.outputs['Emission'], out.inputs['Surface'])
for high, _ in pairs:
    high.data.materials.clear()
    high.data.materials.append(shown)

# One atlas for every cut-back piece: a second uv, unwrapped and packed together.
bpy.ops.object.select_all(action='DESELECT')
for _, low in pairs:
    low.data.uv_layers.new(name='bake')
    low.data.uv_layers.active = low.data.uv_layers['bake']
    low.select_set(True)
bpy.context.view_layer.objects.active = pairs[0][1]
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.003)
bpy.ops.uv.pack_islands(margin=0.003)
bpy.ops.object.mode_set(mode='OBJECT')

target = bpy.data.materials.new('target')
tn = target.node_tree.nodes
slot = tn.new('ShaderNodeTexImage')
tn.active = slot
for _, low in pairs:
    low.data.materials.clear()
    low.data.materials.append(target)

def bake(kind, name, colorspace):
    img = bpy.data.images.new(name, SIZE, SIZE, float_buffer=True)
    img.colorspace_settings.name = colorspace
    slot.image = img
    for k, (high, low) in enumerate(pairs):
        bpy.ops.object.select_all(action='DESELECT')
        high.select_set(True)
        low.select_set(True)
        bpy.context.view_layer.objects.active = low
        bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=0.06, max_ray_distance=0.12,
                            margin=6, use_clear=k == 0)
    return img
sc.cycles.samples = 1
normal = bake('NORMAL', 'normal', 'Non-Color')
occlusion = bake('EMIT', 'ao', 'Non-Color')
def save(img, name):
    keep = bpy.data.images.new(name, SIZE, SIZE)
    keep.colorspace_settings.name = 'Non-Color'
    keep.pixels[:] = np.clip(np.array(img.pixels[:], np.float32), 0, 1)
    keep.filepath_raw = os.path.join(HERE, name)
    keep.file_format = 'JPEG'
    keep.save()
save(normal, 'coral-normal.jpg')
save(occlusion, 'coral-ao.jpg')

# The cut-back pieces, each back in its own frame and in the game's axes.
bpy.ops.object.select_all(action='DESELECT')
for high, low in pairs:
    me = low.data
    me.uv_layers.active = me.uv_layers['UVMap']
    me.color_attributes.active_color = me.color_attributes['Col']
    me.materials.clear()
    me.transform(matrix(low['world']).inverted())
    me.transform(TO_BLENDER)
    low.select_set(True)
    print('CORAL', low.name, len(me.polygons), 'faces from', len(high.data.polygons))
bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, 'coral.glb'), export_format='GLB', use_selection=True, export_yup=True,
                          export_normals=True, export_texcoords=True, export_vertex_color='ACTIVE', export_materials='NONE',
                          export_cameras=False, export_lights=False, export_animations=False)
# Packed for the page as every model here is (world/blender/packglb.py).
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), os.pardir, os.pardir, os.pardir, os.pardir, 'blender'))
import packglb                                      # noqa: E402
packglb.pack(os.path.join(HERE, 'coral.glb'))
