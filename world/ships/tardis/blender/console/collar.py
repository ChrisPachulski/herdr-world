# The console's collar, modelled in Blender: the cream band round the console's rim, its profile as
# tardis/console.js gives it (COLLAR), turned all round, its 108 slots cut in as recesses and its
# grooves scored, its paint cracked and grimed toward its foot. All of it is baked, as a colour map
# and a normal map, onto that profile turned at 96 faces round, which the game draws in place of
# the first collar so the room keeps its budget. Run headless; writes collar.glb, collar-color.jpg
# and collar-normal.jpg beside it:
#
#   Blender --background --factory-startup --python world/ships/tardis/blender/console/collar.py
import math, os
import bmesh, bpy
import numpy as np

def sock(sockets, ident):
    return next(s for s in sockets if s.identifier == ident)   # a Mix node's colour sockets share names with its float ones
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
COLLAR = [(1.12, 0.66), (1.2, 0.675), (1.26, 0.7), (1.305, 0.735), (1.33, 0.775), (1.34, 0.815), (1.335, 0.855),
          (1.315, 0.89), (1.285, 0.915), (1.262, 0.94), (1.262, 0.965), (1.245, 0.99), (1.21, 1.003), (1.18, 0.993), (1.16, 0.975)]
SLOTS = (0.745, 0.855)                                      # the slots' foot and head on the collar
COUNT = 108                                                 # slots round it
AROUND = 648                                                # faces round the lathe: six to a slot's pitch
ROWS = 5                                                    # rows between two points of the profile
DEPTH = 0.016                                               # how deep a slot is cut
SIZE = (4096, 512)                                          # the pictures, round by up
TO_BLENDER = Matrix.Rotation(math.radians(90), 4, 'X')

bpy.ops.wm.read_factory_settings(use_empty=True)

def catmull(points, n):
    out = []
    p = [points[0]] + points + [points[-1]]
    for i in range(1, len(p) - 2):
        for k in range(n):
            t = k / n
            a, b, c, d = (Vector(p[i - 1]), Vector(p[i]), Vector(p[i + 1]), Vector(p[i + 2]))
            out.append(0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t))
    out.append(Vector(points[-1]))
    return out

profile = catmull([tuple(q) for q in COLLAR], ROWS)
# Along the profile, for the pictures' v: the distance walked, foot 0 to lip 1.
walk = [0.0]
for i in range(1, len(profile)):
    walk.append(walk[-1] + (profile[i] - profile[i - 1]).length)
walk = [w / walk[-1] for w in walk]

# The lathe, in the game's axes (y up): THREE.LatheGeometry turns x toward -z, so phi runs the same
# way. Its grooves are rings pressed in; its slots are cut by pushing each slot's faces in as a
# recess with walls, so they keep the skin's UVs and the bake darkens their floors.
GROOVES = (0.765, 0.875, 0.94)                              # the rings scored round it
bm = bmesh.new()
uv = bm.loops.layers.uv.new('UVMap')
rings = []
for j, (r, y) in enumerate(profile):
    if any(abs(y - g) < 0.0035 for g in GROOVES):
        r -= 0.003
    ring = []
    for i in range(AROUND):
        phi = 2 * math.pi * i / AROUND
        ring.append(bm.verts.new((r * math.sin(phi), y, r * math.cos(phi))))
    rings.append(ring)
cells = {}
for j in range(len(profile) - 1):
    for i in range(AROUND):
        a, b = rings[j][i], rings[j][(i + 1) % AROUND]
        c, d = rings[j + 1][(i + 1) % AROUND], rings[j + 1][i]
        f = bm.faces.new((a, b, c, d))
        for loop, (u, v) in zip(f.loops, [(i / AROUND, walk[j]), ((i + 1) / AROUND, walk[j]), ((i + 1) / AROUND, walk[j + 1]), (i / AROUND, walk[j + 1])]):
            loop[uv].uv = (u, v)
        cells[(i, j)] = f
bm.normal_update()
# Outward: the lathe's winding may face either way.
if sum(f.normal.dot(Vector((f.calc_center_median().x, 0, f.calc_center_median().z))) for f in bm.faces) < 0:
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.normal_update()
PITCH = AROUND // COUNT
rows = [j for j in range(len(profile) - 1) if SLOTS[0] <= (profile[j].y + profile[j + 1].y) / 2 <= SLOTS[1]]
for k in range(COUNT):
    faces = [cells[(k * PITCH + PITCH // 4 + c, j)] for c in range(PITCH // 2) for j in rows]
    walls = bmesh.ops.inset_region(bm, faces=faces, thickness=0.0015, depth=-DEPTH, use_even_offset=True)['faces']
    for f in faces + walls:
        f.material_index = 1                              # dark inside
me = bpy.data.meshes.new('collar')
bm.to_mesh(me)
bm.free()
collar = bpy.data.objects.new('collar', me)
bpy.context.scene.collection.objects.link(collar)
bpy.context.view_layer.objects.active = collar
bpy.ops.object.select_all(action='DESELECT')
collar.select_set(True)
for p in collar.data.polygons:
    p.use_smooth = True
bpy.ops.object.shade_auto_smooth(angle=math.radians(40))   # the slots' walls keep their edges
print('SLOTS rows', len(rows))

# The piece the game draws: the first collar's own lathe at twice its faces round (96 by 14), so
# the room keeps its budget (plan.js); the slots, the grooves, the cracks and the paint are baked
# onto it from the detailed collar above.
LOW_AROUND = 96
lowprofile = [Vector(q) for q in COLLAR]
lowwalk = [0.0]
for i in range(1, len(lowprofile)):
    lowwalk.append(lowwalk[-1] + (lowprofile[i] - lowprofile[i - 1]).length)
lowwalk = [w / lowwalk[-1] for w in lowwalk]
lb = bmesh.new()
luv = lb.loops.layers.uv.new('UVMap')
lrings = [[lb.verts.new((r * math.sin(2 * math.pi * i / LOW_AROUND), y, r * math.cos(2 * math.pi * i / LOW_AROUND))) for i in range(LOW_AROUND)] for r, y in lowprofile]
for j in range(len(lowprofile) - 1):
    for i in range(LOW_AROUND):
        f = lb.faces.new((lrings[j][i], lrings[j][(i + 1) % LOW_AROUND], lrings[j + 1][(i + 1) % LOW_AROUND], lrings[j + 1][i]))
        for loop, (u, v) in zip(f.loops, [(i / LOW_AROUND, lowwalk[j]), ((i + 1) / LOW_AROUND, lowwalk[j]), ((i + 1) / LOW_AROUND, lowwalk[j + 1]), (i / LOW_AROUND, lowwalk[j + 1])]):
            loop[luv].uv = (u, v)
lb.normal_update()
if sum(f.normal.dot(Vector((f.calc_center_median().x, 0, f.calc_center_median().z))) for f in lb.faces) < 0:
    bmesh.ops.reverse_faces(lb, faces=lb.faces)
lme = bpy.data.meshes.new('collar-low')
lb.to_mesh(lme)
lb.free()
for p in lme.polygons:
    p.use_smooth = True
collar.name = 'collar-high'
low = bpy.data.objects.new('collar', lme)
bpy.context.scene.collection.objects.link(low)

# The paint: cream, cracked all over in branching runs, grimed toward the foot.
mat = bpy.data.materials.new('collar')
mat.use_nodes = True
nt = mat.node_tree
N = nt.nodes
L = nt.links
for n in list(N):
    N.remove(n)
out = N.new('ShaderNodeOutputMaterial')
bsdf = N.new('ShaderNodeBsdfPrincipled')
coord = N.new('ShaderNodeTexCoord')
warp = N.new('ShaderNodeTexNoise'); warp.inputs['Scale'].default_value = 9.0; warp.inputs['Detail'].default_value = 4.0
mix = N.new('ShaderNodeVectorMath'); mix.operation = 'SCALE'; mix.inputs['Scale'].default_value = 0.06
add = N.new('ShaderNodeVectorMath'); add.operation = 'ADD'
L.new(coord.outputs['Object'], warp.inputs['Vector'])
L.new(warp.outputs['Color'], mix.inputs[0])
L.new(coord.outputs['Object'], add.inputs[0]); L.new(mix.outputs[0], add.inputs[1])
vor = N.new('ShaderNodeTexVoronoi'); vor.feature = 'DISTANCE_TO_EDGE'; vor.inputs['Scale'].default_value = 26.0
L.new(add.outputs[0], vor.inputs['Vector'])
crack = N.new('ShaderNodeMapRange'); crack.inputs['From Min'].default_value = 0.0; crack.inputs['From Max'].default_value = 0.035; crack.inputs['To Min'].default_value = 1.0; crack.inputs['To Max'].default_value = 0.0
L.new(vor.outputs['Distance'], crack.inputs['Value'])
gate = N.new('ShaderNodeTexNoise'); gate.inputs['Scale'].default_value = 3.0
gmap = N.new('ShaderNodeMapRange'); gmap.inputs['From Min'].default_value = 0.45; gmap.inputs['From Max'].default_value = 0.6
L.new(coord.outputs['Object'], gate.inputs['Vector']); L.new(gate.outputs['Fac'], gmap.inputs['Value'])
mask = N.new('ShaderNodeMath'); mask.operation = 'MULTIPLY'
L.new(crack.outputs['Result'], mask.inputs[0]); L.new(gmap.outputs['Result'], mask.inputs[1])
sep = N.new('ShaderNodeSeparateXYZ'); L.new(coord.outputs['Object'], sep.inputs['Vector'])
foot = N.new('ShaderNodeMapRange'); foot.inputs['From Min'].default_value = 0.66; foot.inputs['From Max'].default_value = 0.8; foot.inputs['To Min'].default_value = 0.55; foot.inputs['To Max'].default_value = 0.0
L.new(sep.outputs['Y'], foot.inputs['Value'])   # the mesh is built in the game's axes, y up
spots = N.new('ShaderNodeTexNoise'); spots.inputs['Scale'].default_value = 14.0; spots.inputs['Detail'].default_value = 8.0
smap = N.new('ShaderNodeMapRange'); smap.inputs['From Min'].default_value = 0.5; smap.inputs['From Max'].default_value = 0.75; smap.inputs['To Max'].default_value = 0.35
L.new(coord.outputs['Object'], spots.inputs['Vector']); L.new(spots.outputs['Fac'], smap.inputs['Value'])
dirt = N.new('ShaderNodeMath'); dirt.operation = 'ADD'; dirt.use_clamp = True
L.new(foot.outputs['Result'], dirt.inputs[0]); L.new(smap.outputs['Result'], dirt.inputs[1])
paint = N.new('ShaderNodeMix'); paint.data_type = 'RGBA'
sock(paint.inputs, 'A_Color').default_value = (0.70, 0.60, 0.40, 1)    # cream, linear
sock(paint.inputs, 'B_Color').default_value = (0.20, 0.13, 0.06, 1)    # grime
L.new(dirt.outputs['Value'], paint.inputs['Factor'])
cracked = N.new('ShaderNodeMix'); cracked.data_type = 'RGBA'
sock(cracked.inputs, 'B_Color').default_value = (0.05, 0.035, 0.02, 1)
L.new(sock(paint.outputs, 'Result_Color'), sock(cracked.inputs, 'A_Color')); L.new(mask.outputs['Value'], cracked.inputs['Factor'])
bump = N.new('ShaderNodeBump'); bump.inputs['Distance'].default_value = 0.0015; bump.invert = True
L.new(mask.outputs['Value'], bump.inputs['Height'])
L.new(sock(cracked.outputs, 'Result_Color'), bsdf.inputs['Base Color'])
L.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
bsdf.inputs['Roughness'].default_value = 0.7
L.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
emit = N.new('ShaderNodeEmission')
L.new(sock(cracked.outputs, 'Result_Color'), emit.inputs['Color'])
collar.data.materials.append(mat)
# The slots' insides: dark, warming toward the lower lip where the room's light reaches in (29, 30).
hole = bpy.data.materials.new('hole')
hole.use_nodes = True
hn = hole.node_tree.nodes
hl = hole.node_tree.links
hb = hn['Principled BSDF']
hb.inputs['Base Color'].default_value = (0.012, 0.008, 0.005, 1)
hb.inputs['Roughness'].default_value = 0.9
he = hn.new('ShaderNodeEmission')
he.inputs['Color'].default_value = (0.012, 0.008, 0.005, 1)
hout = hn['Material Output']
htarget = hn.new('ShaderNodeTexImage')
hn.active = htarget
collar.data.materials.append(hole)
lowmat = bpy.data.materials.new('low')
target = lowmat.node_tree.nodes.new('ShaderNodeTexImage')
lowmat.node_tree.nodes.active = target
low.data.materials.append(lowmat)

sc = bpy.context.scene
sc.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'METAL'
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type != 'CPU'
sc.cycles.device = 'GPU'
sc.world = bpy.data.worlds.new('w')
sc.world.color = (1, 1, 1)
bpy.ops.object.select_all(action='DESELECT')
collar.select_set(True)
low.select_set(True)
bpy.context.view_layer.objects.active = low
def bake(kind, colorspace, samples, emit_link=False):
    img = bpy.data.images.new(kind, SIZE[0], SIZE[1], float_buffer=True)
    img.colorspace_settings.name = colorspace
    target.image = img
    sc.cycles.samples = samples
    if emit_link:
        link = L.new(emit.outputs['Emission'], out.inputs['Surface'])
        hl.new(he.outputs['Emission'], hout.inputs['Surface'])
    bpy.ops.object.bake(type=kind, margin=8, use_clear=True, use_selected_to_active=True, cage_extrusion=0.03, max_ray_distance=0.06)
    if emit_link:
        L.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
        hl.new(hb.outputs['BSDF'], hout.inputs['Surface'])
    return np.array(img.pixels[:], dtype=np.float32).reshape(SIZE[1], SIZE[0], 4)
color = bake('EMIT', 'Linear Rec.709', 1, True)
sc.world.light_settings.distance = 0.05
ao = bake('AO', 'Non-Color', 64)
normal = bake('NORMAL', 'Non-Color', 1)
print('STATS', [(n, float(a[:, :, :3].min()), float(a[:, :, :3].mean()), float(a[:, :, :3].max()), float(a[:, :, 3].mean())) for n, a in (('color', color), ('ao', ao), ('normal', normal))])
rgb = color[:, :, :3] * (0.15 + 0.85 * ao[:, :, :3] ** 1.4)
def save(pixels, name, fmt, linear):
    img = bpy.data.images.new(name, SIZE[0], SIZE[1])
    p = np.concatenate([np.clip(pixels, 0, 1), np.ones((SIZE[1], SIZE[0], 1), np.float32)], axis=2)
    if linear:
        p[:, :, :3] = np.where(p[:, :, :3] <= 0.0031308, p[:, :, :3] * 12.92, 1.055 * p[:, :, :3] ** (1 / 2.4) - 0.055)
    img.pixels[:] = p.ravel()
    img.filepath_raw = os.path.join(HERE, name)
    img.file_format = fmt
    img.save()
save(rgb, 'collar-color.jpg', 'JPEG', True)
save(normal[:, :, :3], 'collar-normal.jpg', 'JPEG', False)

# The mesh, in the game's axes: its only material is the ship's own.
bpy.ops.object.select_all(action='DESELECT')
low.data.materials.clear()
low.data.transform(TO_BLENDER)
low.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, 'collar.glb'), export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_normals=True, export_texcoords=True, export_materials='NONE', export_cameras=False, export_lights=False, export_animations=False)
# Packed for the page as every model here is (world/blender/packglb.py).
import sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), os.pardir, os.pardir, os.pardir, os.pardir, 'blender'))
import packglb                                      # noqa: E402
packglb.pack(os.path.join(HERE, 'collar.glb'))
print('COLLAR', len(low.data.polygons), 'faces from', len(collar.data.polygons))
