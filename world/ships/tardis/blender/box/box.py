# The police box of the TARDIS, modelled in Blender. Run headless, it writes box.glb beside it:
#
#   Blender --background --factory-startup --python world/ships/tardis/blender/box/box.py
#
# Built to the measures of world/ships/tardis/box.js (the 2005 prop's size; the ship scales it by
# SIZE), in the game's axes (+y up, doors toward +z), and turned to Blender's at the end. Every
# frame, post, rail and cornice is chamfered, so their edges catch the hangar's light as the
# prop's painted wood does. The nodes are "body" and the two front leaves "left" and "right",
# each leaf's origin on its hinge. The windows, the signs and the lamp's glass carry materials
# named for them, and the ship draws those faces itself (tardis/box-blender.js).
import math
import os
import bmesh
import bpy
from mathutils import Matrix, Vector

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'box.glb')
DOOR = 0.52                                                 # from the middle of a face to the post on either side
RAILS = [(0.1, 0.24), (0.612, 0.672), (1.043, 1.103), (1.475, 1.535), (1.97, 2.03)]
PANE = (0.355, 0.43)                                        # a window, across and high
HATCH = (RAILS[2][1] + RAILS[3][0]) / 2                     # the middle of the top panel, where the plate is
LENS = 2.788                                                # the middle of the lamp's glass
CHAMFER = {'big': 0.012, 'mid': 0.007, 'small': 0.004}     # how far each edge is cut back, by the size of the piece
TO_BLENDER = Matrix.Rotation(math.radians(90), 4, 'X')      # the game's +y up to Blender's +z up

bpy.ops.wm.read_factory_settings(use_empty=True)

COLOURS = {                                                 # what the glb shows on its own; the ship paints them again
    'blue': ((0.03, 0.06, 0.12), 0.6, 0.0),
    'panel': ((0.02, 0.04, 0.08), 0.66, 0.0),
    'edge': ((0.07, 0.11, 0.2), 0.5, 0.0),
    'roof': ((0.2, 0.28, 0.4), 0.85, 0.0),
    'black': ((0.005, 0.006, 0.008), 0.5, 0.0),
    'brass': ((0.43, 0.25, 0.05), 0.32, 0.45),
    'steel': ((0.37, 0.38, 0.35), 0.35, 0.55),
    'window': ((0.8, 0.75, 0.9), 0.4, 0.0),
    'sign': ((0.01, 0.01, 0.01), 0.5, 0.0),
    'lamp': ((0.9, 0.95, 1.0), 0.2, 0.0),
}
MATS = {}
for name, (rgb, rough, metal) in COLOURS.items():
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1.0)
    m.roughness = rough
    m.metallic = metal
    MATS[name] = m

PIECES = {'body': [], 'left': [], 'right': []}


def finish(bm, name, bucket):
    """One piece: UVs laid flat on each face across the piece's own bounds, as a BoxGeometry
    maps its faces, then a mesh of one material in the bucket."""
    uv = bm.loops.layers.uv.verify()
    lo = Vector((min(v.co[i] for v in bm.verts) for i in range(3)))
    hi = Vector((max(v.co[i] for v in bm.verts) for i in range(3)))
    span = [max(1e-6, hi[i] - lo[i]) for i in range(3)]
    for f in bm.faces:
        n = f.normal
        axis = max(range(3), key=lambda i: abs(n[i]))
        a, b = [i for i in range(3) if i != axis]
        if axis == 0:
            a, b = 2, 1
        for loop in f.loops:
            co = loop.vert.co
            loop[uv].uv = ((co[a] - lo[a]) / span[a], (co[b] - lo[b]) / span[b])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(MATS[name])
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    PIECES[bucket].append(ob)


def put(bucket, name, size, pos, frame=Matrix(), chamfer=None, turn=None):
    """A box of size (w, h, d) at pos, in the game's axes, inside frame."""
    bm = bmesh.new()
    m = frame @ Matrix.Translation(pos)
    if turn is not None:
        m = m @ turn
    m = m @ Matrix.Diagonal((*size, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    if chamfer:
        cut = min(CHAMFER[chamfer], min(size) * 0.3)
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=cut, offset_type='OFFSET', segments=1, profile=0.5, affect='EDGES', clamp_overlap=True)
    bm.normal_update()
    finish(bm, name, bucket)


def drum(bucket, name, r_top, r_foot, h, pos, frame=Matrix(), segments=24, turn=None):
    """A cylinder standing on the game's y axis."""
    bm = bmesh.new()
    m = frame @ Matrix.Translation(pos)
    if turn is not None:
        m = m @ turn
    m = m @ Matrix.Rotation(math.radians(-90), 4, 'X')
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segments, radius1=r_foot, radius2=r_top, depth=h, matrix=m)
    bm.normal_update()
    finish(bm, name, bucket)


def sheet(bucket, name, w, h, pos, frame=Matrix()):
    """A flat face w by h facing the game's +z, its UVs the whole picture."""
    bm = bmesh.new()
    m = frame @ Matrix.Translation(pos)
    corners = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
    verts = [bm.verts.new(m @ Vector((x, y, 0.0))) for x, y in corners]
    face = bm.faces.new(verts)
    uv = bm.loops.layers.uv.verify()
    for loop, st in zip(face.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop[uv].uv = st
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(MATS[name])
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    PIECES[bucket].append(ob)


def leaf(bucket, side, frame):
    """One door leaf from its hinge, as tardis/box.js builds it: a board, two stiles, five rails,
    three sunk panels each in a moulding, and a window in its surround on a sill."""
    across = lambda d: -side * d
    mid = across(0.2675)
    put(bucket, 'panel', (DOOR, 1.93, 0.035), (across(0.26), 1.065, -0.0125), frame, 'mid')
    put(bucket, 'blue', (0.06, 1.93, 0.035), (across(0.03), 1.065, 0.0225), frame, 'mid')
    put(bucket, 'blue', (0.045, 1.93, 0.035), (across(0.4975), 1.065, 0.0225), frame, 'mid')
    for y0, y1 in RAILS:
        put(bucket, 'blue', (0.415, y1 - y0, 0.035), (mid, (y0 + y1) / 2, 0.0225), frame, 'mid')
    for i in range(3):
        y0, y1 = RAILS[i][1], RAILS[i + 1][0]
        put(bucket, 'edge', (0.39, 0.014, 0.012), (mid, y0 + 0.007, 0.011), frame)
        put(bucket, 'edge', (0.39, 0.014, 0.012), (mid, y1 - 0.007, 0.011), frame)
        for d in (0.067, 0.468):
            put(bucket, 'edge', (0.014, y1 - y0, 0.012), (across(d), (y0 + y1) / 2, 0.011), frame)
    y0, y1 = RAILS[3][1], RAILS[4][0]
    sides = (0.415 - PANE[0]) / 2
    for d in (0.06 + sides / 2, 0.475 - sides / 2):
        put(bucket, 'blue', (sides, y1 - y0, 0.025), (across(d), (y0 + y1) / 2, 0.0175), frame)
    put(bucket, 'edge', (0.45, 0.02, 0.034), (mid, y0 - 0.004, 0.045), frame, 'small')
    put(bucket, 'edge', (0.43, 0.014, 0.02), (mid, y1 + 0.003, 0.03), frame, 'small')
    for d in (0.06 + sides, 0.475 - sides):
        put(bucket, 'edge', (0.012, y1 - y0, 0.02), (across(d), (y0 + y1) / 2, 0.03), frame)
    sheet(bucket, 'window', PANE[0], PANE[1], (mid, (y0 + y1) / 2, 0.0066), frame)


def face(k):
    """One face, turned k quarter turns: the sign box with its moulding and strip, the lintel and
    sill, and the two leaves; on the front (k = 0) the leaves are their own nodes."""
    f = Matrix.Rotation(k * math.pi / 2, 4, 'Y')
    put('body', 'blue', (1.04, 0.27, 0.1), (0, 2.165, 0.65), f, 'mid')
    put('body', 'edge', (0.996, 0.018, 0.012), (0, 2.269, 0.706), f)
    put('body', 'edge', (0.996, 0.018, 0.012), (0, 2.111, 0.706), f)
    for sx in (-1, 1):
        put('body', 'edge', (0.018, 0.14, 0.012), (sx * 0.489, 2.19, 0.706), f)
    put('body', 'blue', (1.04, 0.05, 0.05), (0, 2.03, 0.64), f, 'small')
    put('body', 'blue', (1.04, 0.04, 0.06), (0, 0.12, 0.64), f, 'small')
    sheet('body', 'sign', 0.96, 0.14, (0, 2.19, 0.7012), f)
    for side in (-1, 1):
        if k == 0:
            leaf('left' if side < 0 else 'right', side, Matrix())
        else:
            leaf('body', side, f @ Matrix.Translation((side * DOOR, 0, 0.6)))


def fittings():
    """The front doors' fittings: the telephone hatch on the left leaf with its hinges and pull
    (the plate is drawn on it by the ship), and on the right the strip over the meeting stiles,
    the Yale lock and the handle."""
    put('left', 'blue', (0.37, 0.342, 0.013), (0.2675, HATCH, 0.0115), Matrix(), 'small')
    for y in (HATCH - 0.11, HATCH + 0.11):
        put('left', 'black', (0.012, 0.04, 0.008), (0.09, y, 0.02))
    for y in (HATCH - 0.03, HATCH + 0.03):
        put('left', 'steel', (0.014, 0.01, 0.006), (0.448, y, 0.021))
    put('left', 'steel', (0.01, 0.07, 0.008), (0.452, HATCH, 0.03), Matrix(), 'small')
    put('right', 'black', (0.008, 1.93, 0.038), (-0.516, 1.065, 0.023))
    flat = Matrix.Rotation(math.radians(90), 4, 'X')
    drum('right', 'brass', 0.016, 0.016, 0.012, (-0.49, 1.22, 0.046), Matrix(), 16, flat)
    put('right', 'black', (0.003, 0.012, 0.004), (-0.49, 1.22, 0.053))
    drum('right', 'brass', 0.02, 0.02, 0.006, (-0.49, 1.06, 0.043), Matrix(), 16, flat)
    drum('right', 'brass', 0.006, 0.006, 0.018, (-0.49, 1.06, 0.05), Matrix(), 8, flat)
    drum('right', 'brass', 0.004, 0.018, 0.02, (-0.49, 1.06, 0.065), Matrix(), 12, flat)


def shell():
    """The plinth, the posts, the cornice, the roof and the lamp."""
    put('body', 'blue', (1.5, 0.05, 1.5), (0, 0.025, 0), Matrix(), 'big')
    put('body', 'blue', (1.44, 0.07, 1.44), (0, 0.085, 0), Matrix(), 'big')
    for sx in (-1, 1):
        for sz in (-1, 1):
            put('body', 'blue', (0.16, 2.3, 0.16), (sx * 0.6, 1.2, sz * 0.6), Matrix(), 'big')
            put('body', 'edge', (0.014, 2.18, 0.09), (sx * 0.687, 1.18, sz * 0.6), Matrix(), 'small')
            put('body', 'edge', (0.09, 2.18, 0.014), (sx * 0.6, 1.18, sz * 0.687), Matrix(), 'small')
            put('body', 'blue', (0.18, 0.04, 0.18), (sx * 0.6, 0.15, sz * 0.6), Matrix(), 'small')
    put('body', 'blue', (1.46, 0.1, 1.46), (0, 2.35, 0), Matrix(), 'big')
    put('body', 'edge', (1.47, 0.02, 1.47), (0, 2.31, 0), Matrix(), 'small')
    put('body', 'roof', (1.32, 0.08, 1.32), (0, 2.44, 0), Matrix(), 'big')
    put('body', 'roof', (1.16, 0.07, 1.16), (0, 2.515, 0), Matrix(), 'big')
    # The roof's shallow pyramid with its flat top, chamfered at its four hips.
    bm = bmesh.new()
    m = Matrix.Translation((0, 2.595, 0)) @ Matrix.Rotation(math.radians(-90), 4, 'X') @ Matrix.Rotation(math.pi / 4, 4, 'Z')
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=4, radius1=0.56 * math.sqrt(2), radius2=0.2 * math.sqrt(2), depth=0.09, matrix=m)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.01, offset_type='OFFSET', segments=1, profile=0.5, affect='EDGES', clamp_overlap=True)
    bm.normal_update()
    finish(bm, 'roof', 'body')
    # The lamp (05): its base, a dark ring, the ribbed glass behind four bars banded top and
    # bottom, and the cap and finial.
    put('body', 'roof', (0.22, 0.035, 0.22), (0, 2.6575, 0), Matrix(), 'small')
    drum('body', 'black', 0.092, 0.1, 0.03, (0, 2.69, 0))
    for y in (2.711, 2.865):
        drum('body', 'black', 0.084, 0.084, 0.012, (0, y, 0))
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        put('body', 'black', (0.013, 0.15, 0.013), (0.08 * math.sin(a), LENS, 0.08 * math.cos(a)), Matrix(), None, Matrix.Rotation(a, 4, 'Y'))
    drum('body', 'black', 0.052, 0.096, 0.03, (0, 2.886, 0))
    drum('body', 'black', 0.01, 0.014, 0.02, (0, 2.9, 0), Matrix(), 8)
    drum('body', 'black', 0.002, 0.014, 0.012, (0, 2.912, 0), Matrix(), 8)
    drum('body', 'lamp', 0.075, 0.075, 0.15, (0, LENS, 0), Matrix(), 20)


shell()
for k in range(4):
    face(k)
fittings()

HINGES = {'left': (-DOOR, 0.0, 0.6), 'right': (DOOR, 0.0, 0.6)}
made = {}
for bucket, obs in PIECES.items():
    with bpy.context.temp_override(active_object=obs[0], selected_editable_objects=obs, selected_objects=obs, object=obs[0]):
        bpy.ops.object.join()
    ob = obs[0]
    ob.name = bucket
    ob.data.name = bucket
    hinge = Vector(HINGES.get(bucket, (0.0, 0.0, 0.0)))  # the leaves are built about their hinges already
    ob.data.transform(TO_BLENDER)
    ob.location = TO_BLENDER @ hinge
    made[bucket] = len(ob.data.polygons)

bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_apply=True, export_normals=True, export_texcoords=True, export_cameras=False, export_lights=False, export_animations=False)
# Packed for the page as every model here is (world/blender/packglb.py).
import sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), os.pardir, os.pardir, os.pardir, os.pardir, 'blender'))
import packglb                                      # noqa: E402
packglb.pack(OUT)
print('BOX', OUT, made)
