# The corridors' wall board made in Blender (46, 48, 49, 50): the same tile corridors.js paints,
# TILE metres square, with its big ochre discs sunk into the board as dished roundels with a
# bevelled lip, its small plates standing proud and its seams cut in. The relief is real geometry,
# a ring of eight more tiles round it so the shading wraps, baked onto a flat square as a normal map
# and an occlusion that darkens the colour and glow maps; the walls keep every triangle they had.
#
#   Blender --background --factory-startup --python world/ships/tardis/blender/hall/hall.py
#
# Writes hall-color.jpg, hall-glow.jpg and hall-normal.jpg beside this file.
import math, os
import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
TILE = 2.4                                                  # corridors.js TILE: metres one tile covers
SIZE = 1024
GRID = 600                                                  # the relief mesh's quads along a side
DISCS = [(0.55, 0.62, 0.27), (1.75, 1.78, 0.25), (1.95, 0.48, 0.17)]   # corridors.js hallTile(): x, y down from the top, radius
PLATES = [(1.35, 1.0), (0.42, 1.8), (1.05, 2.22)]
DISH = 0.05                                                 # how deep a roundel sinks at its middle
LIP = 0.012                                                 # the bevel round its edge
PROUD = 0.008                                               # how far a plate stands out

def height(x, y):
    """Relief at board point x, y (metres, y down from the top as the canvas draws it)."""
    h = np.zeros_like(x)
    for cx, cy, r in DISCS:
        d = np.hypot(x - cx, y - cy)
        inside = d < r
        dish = -DISH * np.sqrt(np.clip(1 - (d / r) ** 2, 0, 1)) - 0.006
        lip = np.clip((r + LIP - d) / LIP, 0, 1)
        h = np.where(inside, np.minimum(h, dish), h - 0.006 * lip * (d >= r))
    for px, py in PLATES:
        u = np.clip(1 - np.maximum(np.abs(x - px) - 0.11, 0) / 0.01, 0, 1)
        v = np.clip(1 - np.maximum(np.abs(y - py) - 0.06, 0) / 0.01, 0, 1)
        h = h + PROUD * u * v
    seam = np.minimum.reduce([np.abs(y), np.abs(y - TILE), np.abs(x), np.abs(x - TILE), np.abs(x - TILE / 2)])
    h = h - 0.004 * np.clip(1 - seam / 0.009, 0, 1)
    return h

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

# The relief: a grid over one tile, its z the height above, in Blender's frame with y up the wall.
bpy.ops.mesh.primitive_grid_add(x_subdivisions=GRID, y_subdivisions=GRID, size=TILE, location=(TILE / 2, TILE / 2, 0))
board = bpy.context.active_object
bpy.ops.object.transform_apply(location=True)
co = np.zeros(len(board.data.vertices) * 3, np.float32)
board.data.vertices.foreach_get('co', co)
co = co.reshape(-1, 3)
co[:, 2] = height(co[:, 0] % TILE, (TILE - co[:, 1]) % TILE)
board.data.vertices.foreach_set('co', co.ravel())
board.data.update()
for p in board.data.polygons:
    p.use_smooth = True
mat = bpy.data.materials.new('board')
board.data.materials.append(mat)
ring = []
for i in (-1, 0, 1):
    for j in (-1, 0, 1):
        if i or j:
            o = board.copy()
            o.location = (i * TILE, j * TILE, 0)
            sc.collection.objects.link(o)
            ring.append(o)

# The flat square the game lays the tile on, uv 0..1 over it.
bpy.ops.mesh.primitive_plane_add(size=TILE, location=(TILE / 2, TILE / 2, 0.15))
card = bpy.context.active_object
cm = bpy.data.materials.new('card')
slot = cm.node_tree.nodes.new('ShaderNodeTexImage')
cm.node_tree.nodes.active = slot
card.data.materials.append(cm)
bpy.ops.object.select_all(action='DESELECT')
board.select_set(True)
card.select_set(True)
bpy.context.view_layer.objects.active = card
def bake(kind, samples):
    img = bpy.data.images.new(kind, SIZE, SIZE, float_buffer=True)
    img.colorspace_settings.name = 'Non-Color'
    slot.image = img
    sc.cycles.samples = samples
    bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=0.0, max_ray_distance=0.3, margin=0, use_clear=True)
    return np.array(img.pixels[:], np.float32).reshape(SIZE, SIZE, 4)
sc.world.light_settings.distance = 0.12
ao = bake('AO', 128)[:, :, 0]
normal = bake('NORMAL', 1)[:, :, :3]

# The colours corridors.js paints, at the same places, darkened where the relief is shut in.
yy, xx = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
x = (xx + 0.5) / SIZE * TILE
y = TILE - (yy + 0.5) / SIZE * TILE                         # image rows run up from the bottom
def hexc(s):
    return np.array([int(s[k:k + 2], 16) / 255 for k in (1, 3, 5)], np.float32)
def lin(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
rng = np.random.default_rng(7)
speck = rng.random((SIZE, SIZE)).astype(np.float32)
grain = (speck > 0.985) * 0.18 - (speck < 0.012) * 0.12
board_c = lin(hexc('#7C887C')) * (1 + grain[..., None])
disc_c, plate_c = lin(hexc('#5A4824')), lin(hexc('#7A6230'))
inD = np.zeros((SIZE, SIZE), bool)
for cx, cy, r in DISCS:
    inD |= np.hypot(x - cx, y - cy) < r
inP = np.zeros((SIZE, SIZE), bool)
for px, py in PLATES:
    inP |= (np.abs(x - px) < 0.12) & (np.abs(y - py) < 0.07)
seamD = np.minimum.reduce([np.abs(y), np.abs(y - TILE), np.abs(x), np.abs(x - TILE), np.abs(x - TILE / 2)])
inS = seamD < 0.009                                         # corridors.js draws its seams 3 to 4 px of 512 wide
color = np.where(inD[..., None], disc_c, np.where(inP[..., None], plate_c, board_c))
color = np.where(inS[..., None], color * 0.4 + lin(hexc('#343A32')) * 0.6, color)
dimmed = np.clip(ao, 0, 1) ** 4                             # the bake's occlusion, pressed so the hollows read
color = color * dimmed[..., None]
glow = np.where(inS, 0x40, np.where(inD, 0x38, np.where(inP, 0x58, 0x70))) / 255.0 * dimmed   # sRGB values, as the canvas's are
def save(pixels, name, srgb):
    if pixels.ndim == 2:
        pixels = np.repeat(pixels[..., None], 3, axis=2)
    p = np.concatenate([np.clip(pixels, 0, 1), np.ones((SIZE, SIZE, 1), np.float32)], axis=2)
    if srgb:
        p[:, :, :3] = np.where(p[:, :, :3] <= 0.0031308, p[:, :, :3] * 12.92, 1.055 * p[:, :, :3] ** (1 / 2.4) - 0.055)
    img = bpy.data.images.new(name, SIZE, SIZE)
    img.pixels[:] = p.ravel()
    img.filepath_raw = os.path.join(HERE, name)
    img.file_format = 'JPEG'
    img.save()
save(color, 'hall-color.jpg', True)
save(glow, 'hall-glow.jpg', False)
save(normal, 'hall-normal.jpg', False)
print('HALL', float(ao.mean()), float(ao.min()))
