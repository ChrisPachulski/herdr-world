# The stand-in pilot: a plain figure in a flight suit and helmet, skinned to a humanoid skeleton
# with the common Mixamo bone names and five clips, written as standin.glb beside this file. It
# was the first figure the page read (people/figure.js) and is the measure README.md holds every
# later one to: metres at true size, standing on y = 0 and facing +z in the game's axes, about
# 1.8 m to the top of the helmet, no textures. It is made here from simple shapes so that it is
# ours to publish; the page falls back to it when pilot.glb is not there.
#
#   Blender --background --factory-startup --python world/people/standin.py -- [OUT.glb]
#
# The clips: idle, walk (in place, the feet planted while the body would go forward at SPEED),
# look (up and about, at a ship), work (both hands busy before the chest) and beckon (the right
# hand waves the owner over). Each loops. The walk is worked out with the legs reaching for their
# feet (reach), so a planted foot goes back at exactly SPEED and nothing slides.
import math
import os
import sys

import bmesh
import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import salute                                       # noqa: E402  (beside this file)
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), os.pardir, 'blender'))
import pack                                         # noqa: E402  (world/blender/pack.py)
from mathutils import Matrix, Quaternion, Vector

FPS = 30
STEP = 0.46                                         # metres from one foot down to the other
CYCLE = 1.0                                         # seconds for both steps
STANCE = 0.55                                       # the share of a cycle a foot is on the floor
SPEED = 2 * STEP / CYCLE                            # how fast the walk goes, metres a second
LOW = 0.05                                          # how far the hips come down while walking
LIFT = 0.085                                        # how high a foot swings through
ARM = math.radians(35)                              # the arms' angle out from the sides as built

# The skeleton in the game's axes (+y up, front +z): each bone's head, tail and parent.
SIDE = {'Left': 1, 'Right': -1}
BONES = {
    'Hips': ((0, 0.98, 0), (0, 1.06, 0), None),
    'Spine': ((0, 1.06, 0), (0, 1.18, 0), 'Hips'),
    'Spine1': ((0, 1.18, 0), (0, 1.30, 0), 'Spine'),
    'Spine2': ((0, 1.30, 0), (0, 1.47, 0), 'Spine1'),
    'Neck': ((0, 1.47, 0), (0, 1.57, 0), 'Spine2'),
    'Head': ((0, 1.57, 0), (0, 1.80, 0.0), 'Neck'),
}
for side, s in SIDE.items():
    shoulder = Vector((s * 0.17, 1.43, 0))
    down = Vector((s * math.sin(ARM), -math.cos(ARM), 0))
    elbow = shoulder + down * 0.29
    wrist = elbow + down * 0.26
    BONES[side + 'Shoulder'] = ((s * 0.03, 1.43, 0), tuple(shoulder), 'Spine2')
    BONES[side + 'Arm'] = (tuple(shoulder), tuple(elbow), side + 'Shoulder')
    BONES[side + 'ForeArm'] = (tuple(elbow), tuple(wrist), side + 'Arm')
    BONES[side + 'Hand'] = (tuple(wrist), tuple(wrist + down * 0.09), side + 'ForeArm')
    BONES[side + 'UpLeg'] = ((s * 0.095, 0.93, 0), (s * 0.095, 0.50, 0), 'Hips')
    BONES[side + 'Leg'] = ((s * 0.095, 0.50, 0), (s * 0.095, 0.085, 0), side + 'UpLeg')
    BONES[side + 'Foot'] = ((s * 0.095, 0.085, 0), (s * 0.095, 0.022, 0.13), side + 'Leg')
    BONES[side + 'ToeBase'] = ((s * 0.095, 0.022, 0.13), (s * 0.095, 0.022, 0.21), side + 'Foot')
THIGH = 0.93 - 0.50
SHIN = 0.50 - 0.085
ANKLE = 0.085


def blender(p):
    """A point or direction in the game's axes in Blender's (+z up, front -y)."""
    return Vector((p[0], -p[2], p[1]))


# ---------------------------------------------------------------------------------------------
# Shapes, in the game's axes. Each gives back (positions, faces).

def tube(a, b, r0, r1, rings=10, segments=16, caps=True):
    a, b = Vector(a), Vector(b)
    axis = (b - a).normalized()
    side = axis.cross(Vector((0, 0, 1)) if abs(axis.z) < 0.9 else Vector((1, 0, 0))).normalized()
    up = axis.cross(side).normalized()
    points, faces = [], []
    for i in range(rings + 1):
        t = i / rings
        centre = a.lerp(b, t)
        r = r0 + (r1 - r0) * t
        for j in range(segments):
            q = math.tau * j / segments
            points.append(centre + (side * math.cos(q) + up * math.sin(q)) * r)
    for i in range(rings):
        for j in range(segments):
            k = (j + 1) % segments
            faces.append((i * segments + j, i * segments + k, (i + 1) * segments + k, (i + 1) * segments + j))
    if caps:
        for end, ring in ((a, 0), (b, rings)):
            points.append(end)
            pole = len(points) - 1
            for j in range(segments):
                k = (j + 1) % segments
                f = (ring * segments + j, ring * segments + k, pole)
                faces.append(f if ring else f[::-1])
    return points, faces


def ellipsoid(c, radii, segments=24, rings=14, keep=None):
    """keep(point, unit) says which faces stay, by their middle; None keeps all."""
    points, faces = [], []
    for i in range(rings + 1):
        v = math.pi * i / rings
        for j in range(segments):
            u = math.tau * j / segments
            points.append(Vector((c[0] + radii[0] * math.sin(v) * math.sin(u), c[1] + radii[1] * math.cos(v), c[2] + radii[2] * math.sin(v) * math.cos(u))))
    for i in range(rings):
        for j in range(segments):
            k = (j + 1) % segments
            f = (i * segments + j, (i + 1) * segments + j, (i + 1) * segments + k, i * segments + k)
            if keep:
                mid = sum((points[n] for n in f), Vector()) / 4
                if not keep(mid, Vector(((mid[0] - c[0]) / radii[0], (mid[1] - c[1]) / radii[1], (mid[2] - c[2]) / radii[2])).normalized()):
                    continue
            faces.append(f)
    return points, faces


# ---------------------------------------------------------------------------------------------
# The figure: each part a shape, its paint, and the bones it may follow.

def parts():
    out = []
    add = lambda shape, paint, bones: out.append((shape, paint, bones))
    add(ellipsoid((0, 0.95, 0), (0.165, 0.11, 0.115)), 'suit', ['Hips', 'Spine', 'LeftUpLeg', 'RightUpLeg'])
    add(ellipsoid((0, 1.13, 0.0), (0.15, 0.14, 0.11)), 'suit', ['Hips', 'Spine', 'Spine1'])
    add(ellipsoid((0, 1.33, 0.0), (0.185, 0.165, 0.12), 28, 16), 'suit', ['Spine1', 'Spine2'])
    add(ellipsoid((0, 1.31, 0.075), (0.15, 0.12, 0.07)), 'trim', ['Spine1', 'Spine2'])             # the harness over the chest
    add(ellipsoid((0, 1.28, -0.115), (0.13, 0.16, 0.07)), 'trim', ['Spine1', 'Spine2'])            # the pack on the back
    add(tube((0, 0.99, 0), (0, 0.99, 0.001), 0.16, 0.16, 1, 28, False), 'trim', ['Hips'])          # the belt (two rings, filled below)
    add(tube((0, 1.42, 0), (0, 1.60, 0), 0.06, 0.055, 6, 16), 'suit', ['Spine2', 'Neck', 'Head'])
    add(tube((0, 1.44, 0), (0, 1.49, 0), 0.095, 0.08, 2, 24), 'trim', ['Spine2', 'Neck'])          # the collar
    add(ellipsoid((0, 1.685, 0.005), (0.135, 0.145, 0.15), 32, 20), 'helmet', ['Head'])
    add(ellipsoid((0, 1.675, 0.02), (0.128, 0.09, 0.14), 32, 16, keep=lambda p, n: n[2] > 0.35 and abs(n[1]) < 0.75), 'visor', ['Head'])
    add(tube((0, 1.825, -0.06), (0, 1.80, 0.09), 0.02, 0.02, 4, 10), 'trim', ['Head'])             # a ridge over the crown
    for side, s in SIDE.items():
        B = lambda name: BONES[side + name]
        shoulder, elbow, wrist = Vector(B('Arm')[0]), Vector(B('ForeArm')[0]), Vector(B('Hand')[0])
        down = (wrist - elbow).normalized()
        add(ellipsoid(shoulder, (0.07, 0.07, 0.07), 18, 10), 'suit', [side + 'Shoulder', side + 'Arm', 'Spine2'])
        add(tube(shoulder, elbow, 0.055, 0.046, 10, 16), 'suit', [side + 'Arm', side + 'ForeArm', side + 'Shoulder'])
        add(ellipsoid(elbow, (0.047, 0.047, 0.047), 16, 8), 'suit', [side + 'Arm', side + 'ForeArm'])
        add(tube(elbow, wrist, 0.046, 0.04, 10, 16), 'suit', [side + 'ForeArm', side + 'Arm', side + 'Hand'])
        add(tube(wrist - down * 0.035, wrist + down * 0.005, 0.048, 0.046, 2, 16), 'trim', [side + 'ForeArm', side + 'Hand'])  # the glove's cuff
        add(ellipsoid(wrist + down * 0.06, (0.035, 0.07, 0.048), 16, 10), 'glove', [side + 'Hand', side + 'ForeArm'])
        hip, knee, ankle = Vector(B('UpLeg')[0]), Vector(B('Leg')[0]), Vector(B('Foot')[0])
        add(tube(hip + Vector((0, 0.03, 0)), knee, 0.09, 0.066, 12, 18), 'suit', [side + 'UpLeg', side + 'Leg', 'Hips'])
        add(ellipsoid(knee, (0.067, 0.067, 0.072), 16, 8), 'suit', [side + 'UpLeg', side + 'Leg'])
        add(ellipsoid(knee + Vector((0, 0.0, 0.05)), (0.05, 0.06, 0.03), 12, 8), 'trim', [side + 'UpLeg', side + 'Leg'])   # a knee pad
        add(tube(knee, ankle + Vector((0, 0.06, 0)), 0.064, 0.056, 12, 18), 'suit', [side + 'Leg', side + 'UpLeg', side + 'Foot'])
        add(tube(ankle + Vector((0, 0.13, 0)), ankle + Vector((0, -0.01, 0)), 0.066, 0.062, 4, 18), 'boot', [side + 'Leg', side + 'Foot'])
        add(ellipsoid((s * 0.095, 0.055, 0.055), (0.058, 0.058, 0.145), 20, 10), 'boot', [side + 'Foot', side + 'ToeBase', side + 'Leg'])
    return out


def nearest(p, a, b):
    a, b = Vector(a), Vector(b)
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (p - (a + ab * t)).length


def weights(p, bones):
    """Up to three of the part's bones, by how near the point is to each, summing to one."""
    near = sorted(((1.0 / max(nearest(p, BONES[b][0], BONES[b][1]), 0.004) ** 5, b) for b in bones), reverse=True)[:3]
    total = sum(w for w, _ in near)
    return [(b, w / total) for w, b in near if w / total > 0.02]


PAINTS = {
    'suit': (0.27, 0.30, 0.27, 0.8, 0.0),           # olive drab
    'trim': (0.10, 0.10, 0.11, 0.7, 0.0),
    'helmet': (0.80, 0.80, 0.78, 0.35, 0.0),
    'visor': (0.02, 0.025, 0.03, 0.08, 0.6),
    'glove': (0.09, 0.08, 0.07, 0.75, 0.0),
    'boot': (0.07, 0.07, 0.075, 0.6, 0.0),
}


def paint(name, rough, metal, tinted=False):
    """A material; tinted takes its colour from the corners' colours (the suit, trim, helmet, gloves
    and boots share one material and one draw, each part's colour on its corners)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    tree = m.node_tree
    bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if tinted:
        colour = tree.nodes.new('ShaderNodeVertexColor')
        colour.layer_name = 'paint'
        tree.links.new(colour.outputs['Color'], bsdf.inputs['Base Color'])
    else:
        r, g, b = PAINTS[name][:3]
        bsdf.inputs['Base Color'].default_value = (r, g, b, 1)
    return m


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = FPS
    data = bpy.data.armatures.new('pilot')
    rig = bpy.data.objects.new('pilot', data)
    scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    for name, (head, tail, parent) in BONES.items():
        bone = data.edit_bones.new(name)
        bone.head, bone.tail = blender(head), blender(tail)
        bone.roll = 0
    for name, (_, _, parent) in BONES.items():
        if parent:
            data.edit_bones[name].parent = data.edit_bones[parent]
            data.edit_bones[name].use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT')

    order = ['body', 'visor']                       # two materials, so a pilot is two draws
    mesh = bpy.data.meshes.new('pilot_body')
    body = bpy.data.objects.new('pilot_body', mesh)
    scene.collection.objects.link(body)
    mesh.materials.append(paint('body', 0.7, 0.0, tinted=True))
    mesh.materials.append(paint('visor', PAINTS['visor'][3], PAINTS['visor'][4]))
    bm = bmesh.new()
    tint = bm.loops.layers.color.new('paint')
    groups = {}
    for (points, faces), name, bones in parts():
        base = len(bm.verts)
        made = [bm.verts.new(blender(p)) for p in points]
        for p, v in zip(points, made):
            groups[v] = weights(Vector(p), bones)
        bm.verts.ensure_lookup_table()
        for f in faces:
            face = bm.faces.new([made[i] for i in f])
            face.material_index = 1 if name == 'visor' else 0
            face.smooth = True
            for loop in face.loops:
                loop[tint] = (*PAINTS[name][:3], 1.0)
    index = {v: i for i, v in enumerate(bm.verts)}
    found = [(index[v], w) for v, w in groups.items()]
    bm.to_mesh(mesh)
    bm.free()
    for name in BONES:
        body.vertex_groups.new(name=name)
    for i, ws in found:
        for b, w in ws:
            body.vertex_groups[b].add([i], w, 'REPLACE')
    body.parent = rig
    body.modifiers.new('rig', 'ARMATURE').object = rig
    return rig, body


# ---------------------------------------------------------------------------------------------
# Posing. A turn is (axis, degrees) about the game's axes as the bone stands at rest: x is a nod
# (negative brings a limb forward), y a turn to the left, z a roll (negative lowers a left arm
# toward the side). A bone's turns follow its parent's, as joints do.

AXIS = {'x': Vector((1, 0, 0)), 'y': Vector((0, 0, 1)), 'z': Vector((0, -1, 0))}


def local(rig, name, turns):
    rest = rig.data.bones[name].matrix_local.to_quaternion()
    q = Quaternion()
    for axis, degrees in turns:
        q = q @ Quaternion(AXIS[axis], math.radians(degrees))
    return rest.inverted() @ q @ rest


def hold(rig, frame, pose, hips=(0, 0, 0)):
    """Key every bone at a frame: pose is {bone: [(axis, degrees), ...]}; bones not named rest.
    hips moves the hips, in metres in the game's axes."""
    for name in BONES:
        pb = rig.pose.bones[name]
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = local(rig, name, pose.get(name, []))
        pb.keyframe_insert('rotation_quaternion', frame=frame)
    hb = rig.pose.bones['Hips']
    rest = rig.data.bones['Hips'].matrix_local.to_3x3()
    hb.location = rest.inverted() @ blender(hips)
    hb.keyframe_insert('location', frame=frame)


def relaxed(t, swing=0.0):
    """The arms down by the sides, a little bent, swinging forward by swing (degrees, left)."""
    drop = math.degrees(ARM) - 6
    return {
        'LeftArm': [('x', -swing), ('z', -drop)],
        'RightArm': [('x', swing), ('z', drop)],
        'LeftForeArm': [('x', -12 - max(0, swing) * 0.6)],
        'RightForeArm': [('x', -12 - max(0, -swing) * 0.6)],
    }


def reach(hip, ankle):
    """A leg reaching from the hip for its ankle, both (z, y): the thigh's and the knee's nods and
    the foot's to keep the sole flat."""
    dz, dy = ankle[0] - hip[0], ankle[1] - hip[1]
    d = min(math.hypot(dz, dy), THIGH + SHIN - 1e-4)
    knee = math.pi - math.acos((THIGH ** 2 + SHIN ** 2 - d ** 2) / (2 * THIGH * SHIN))
    toward = math.atan2(dz, -dy)
    inner = math.acos(max(-1.0, min(1.0, (THIGH ** 2 + d ** 2 - SHIN ** 2) / (2 * THIGH * d))))
    thigh = -(toward + inner)
    return math.degrees(thigh), math.degrees(knee), -math.degrees(thigh + knee)


def foot(phase):
    """Where an ankle is in the walk at a phase from 0 to 1 (0 is putting it down ahead): (z, y)."""
    travel = SPEED * STANCE * CYCLE
    if phase < STANCE:
        return travel / 2 - travel * phase / STANCE, ANKLE
    s = (phase - STANCE) / (1 - STANCE)
    ease = 0.5 - 0.5 * math.cos(math.pi * s)
    return -travel / 2 + travel * ease, ANKLE + LIFT * math.sin(math.pi * s)


def clip(rig, name, seconds, posed):
    """An action of seconds, keyed every frame by posed(t) -> (pose, hips), pushed down as its own
    track so it is written out."""
    action = bpy.data.actions.new(name)
    rig.animation_data_create()
    rig.animation_data.action = action
    frames = round(seconds * FPS)
    for f in range(frames + 1):
        pose, hips = posed((f % frames) / FPS)
        hold(rig, f, pose, hips)
    track = rig.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 0, action)
    rig.animation_data.action = None
    return action


def walk(t):
    phase = (t / CYCLE) % 1
    bob = -LOW + 0.018 * -math.cos(4 * math.pi * (phase - STANCE / 2 + 0.25) )
    pose = relaxed(t, 16 * math.sin(math.tau * phase + math.pi / 2 - 0.4))
    for side, offset in (('Left', 0.0), ('Right', 0.5)):
        z, y = foot((phase + offset) % 1)
        thigh, knee, sole = reach((0, 0.93 + bob), (z, y))
        pose[side + 'UpLeg'] = [('x', thigh)]
        pose[side + 'Leg'] = [('x', knee)]
        pose[side + 'Foot'] = [('x', sole)]
    sway = math.sin(math.tau * phase)
    pose['Spine'] = [('y', 4 * sway), ('z', 1.5 * sway)]  # the hips stay square: a turn of them would carry the planted feet
    pose['Spine1'] = [('y', -7 * sway), ('x', 3)]
    pose['Head'] = [('y', 1.5 * sway)]
    return pose, (0, bob, 0)


def idle(t):
    breath = math.sin(math.tau * t / 4)
    shift = math.sin(math.tau * t / 8)
    pose = relaxed(t, 2 * breath)
    pose['Spine1'] = [('x', -1.2 * breath)]
    pose['Spine2'] = [('x', -1.2 * breath)]
    pose['Hips'] = [('z', 2 * shift)]
    pose['Head'] = [('y', 10 * math.sin(math.tau * t / 8 + 1)), ('x', 3 * math.sin(math.tau * t / 4))]
    for side in SIDE:
        pose[side + 'UpLeg'] = [('z', -2 * shift)]
        pose[side + 'Foot'] = [('z', 2 * shift)]
    return pose, (0.012 * shift, -0.004 + 0.003 * breath, 0)


def look(t):
    ease = lambda a: 0.5 - 0.5 * math.cos(math.tau * a)
    turn = 28 * math.sin(math.tau * t / 8)
    up = -20 - 8 * ease(t / 4)
    pose = relaxed(t)
    pose['Spine1'] = [('y', turn * 0.3)]
    pose['Spine2'] = [('y', turn * 0.3), ('x', 3)]
    pose['Neck'] = [('x', up * 0.4)]
    pose['Head'] = [('y', turn * 0.5), ('x', up * 0.6)]
    # The right hand comes up to shade the eyes, the left rests on the hip.
    pose['RightArm'] = [('x', -60), ('y', -30), ('z', 20)]
    pose['RightForeArm'] = [('x', -100)]
    pose['RightHand'] = [('x', 20)]
    pose['LeftArm'] = [('x', 15), ('z', -20)]
    pose['LeftForeArm'] = [('x', -70), ('y', 40)]
    return pose, (0, 0, 0)


def work(t):
    a = math.tau * t / 1.5
    pose = relaxed(t)
    pose['Spine1'] = [('x', 8)]
    pose['Spine2'] = [('x', 6)]
    pose['Head'] = [('x', 18), ('y', 6 * math.sin(a / 2))]
    pose['LeftArm'] = [('x', -38 - 6 * math.sin(a)), ('y', 12), ('z', -20)]
    pose['RightArm'] = [('x', -38 - 6 * math.sin(a + 2.1)), ('y', -12), ('z', 20)]
    pose['LeftForeArm'] = [('x', -62 + 10 * math.sin(a * 2 + 1)), ('y', -15)]
    pose['RightForeArm'] = [('x', -62 + 10 * math.sin(a * 2)), ('y', 15)]
    pose['LeftHand'] = [('x', 10 * math.sin(a * 2))]
    pose['RightHand'] = [('x', 10 * math.sin(a * 2 + 2))]
    return pose, (0, -0.01, 0)


def beckon(t):
    a = math.tau * t / 1.0
    pose = relaxed(t)
    pose['RightArm'] = [('x', -60), ('y', -10), ('z', 25)]
    pose['RightForeArm'] = [('x', -55 - 40 * (0.5 + 0.5 * math.sin(a)))]
    pose['RightHand'] = [('x', -25 - 25 * (0.5 + 0.5 * math.sin(a - 0.6)))]
    pose['Spine2'] = [('y', 6)]
    pose['Head'] = [('x', -4 + 4 * math.sin(a)), ('z', 4)]
    return pose, (0, 0, 0)


rig, body = build()
clip(rig, 'idle', 8.0, idle)
clip(rig, 'walk', CYCLE, walk)
clip(rig, 'look', 8.0, look)
clip(rig, 'work', 3.0, work)
clip(rig, 'beckon', 2.0, beckon)
for made in salute.build(rig, body, FPS).values():  # standing easy and the salute, from the stand-in's own measures
    track = rig.animation_data.nla_tracks.new()
    track.name = made.name
    track.strips.new(made.name, 0, made)
rest = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
out = rest[0] if rest else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'standin.glb')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=False, export_normals=True,
                          export_texcoords=False, export_cameras=False, export_lights=False, export_animations=True,
                          export_vertex_color='MATERIAL',
                          export_animation_mode='ACTIONS', export_skins=True, export_def_bones=False, export_force_sampling=True,
                          export_frame_range=False)
print(pack.pack(out, ('POSITION', 'NORMAL', 'WEIGHTS_0', 'KEY', 'ORDER')))   # as it was: a pilot's walking room is worked out from every few vertices of it, to a tenth of a millimetre (reach.test.mjs)
triangles = sum(len(p.vertices) - 2 for p in body.data.polygons)
print('PILOT', out, 'triangles', triangles, 'speed', round(SPEED * 1000) / 1000)
