# The pilot: a generated figure made into pilot.glb beside this file, to the measure README.md
# holds every figure to. The figure, its walk and three clips from a motion library came from an
# image-to-3D generator and its auto-rigger (PROVENANCE says which and when); this reads their files
# and writes them again as one plain glTF file the page reads with no change: one skinned mesh in
# metres, the Mixamo bone names, the clips under the page's names and the colour map at 1024.
#
#   Blender --background --factory-startup --python world/people/pilot.py -- SOURCE [OUT.glb]
#
# SOURCE is the folder the generator's files were saved to, as it named them: character.glb (the
# rigged figure), walking.glb (the rig's own walk) and clips-idle-wave-look.glb (Idle, Wave One Hand
# and Short Breathe and Look Around, one file). They are read and never written. The walk comes
# from the generator in place already, its planted feet going back at one speed, so nothing in it
# is worked out again here; the wave stands for the beckon, the look about for the look, and there
# is no work clip (the page plays idle for it, as README.md allows).
import math
import os
import re
import sys

import bpy

FPS = 30                                            # the generator's clips are keyed every thirtieth of a second; read at 30 a key falls on a whole frame
TEXTURE = 1024                                      # README.md's most for a colour map
QUALITY = 90                                        # the colour map written as JPEG at this quality
# The auto-rigger's spine and neck, by the Mixamo names; its limbs have them already.
NAMES = {'Spine02': 'Spine', 'Spine01': 'Spine1', 'Spine': 'Spine2', 'neck': 'Neck'}
CLIPS = {                                           # each source file, and for each clip in it a word of its name and the page's name for it
    'walking.glb': [('walk', 'walk')],
    'clips-idle-wave-look.glb': [('idle', 'idle'), ('wave', 'beckon'), ('look', 'look')],
}


# ---------------------------------------------------------------------------------------------
# Reading the generator's files.

def curves(action):
    """Every F-curve of an action, whether it keeps them itself or in its layers (Blender 4.4 on)."""
    if hasattr(action, 'fcurves'):
        return list(action.fcurves)
    out = []
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                out.extend(bag.fcurves)
    return out


def read(path):
    """Import a .glb into the scene; gives back the objects and the actions it brought."""
    objects, actions = set(bpy.data.objects), set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in objects], [a for a in bpy.data.actions if a not in actions]


def drop(objects):
    for o in objects:
        bpy.data.objects.remove(o, do_unlink=True)


def figure(source):
    """The rigged figure: its armature and its one skinned mesh; the rest of the file is dropped
    (a stray sphere, and a one-frame clip of the rest pose)."""
    objects, actions = read(os.path.join(source, 'character.glb'))
    rig = next(o for o in objects if o.type == 'ARMATURE')
    body = next(o for o in objects if o.type == 'MESH' and any(m.type == 'ARMATURE' for m in o.modifiers))
    drop([o for o in objects if o not in (rig, body)])
    for a in actions:
        bpy.data.actions.remove(a)
    rig.animation_data_clear()
    return rig, body


def clips(source):
    """The clips under the page's names, read from the other files (each with its own copy of the
    same rig, which is dropped: the clips are bound to bones by name)."""
    out = {}
    for name, wanted in CLIPS.items():
        objects, actions = read(os.path.join(source, name))
        for word, clip in wanted:
            action = next(a for a in actions if word in a.name.lower())
            action.name = clip
            action.use_fake_user = True
            for curve in curves(action):            # read at FPS a key lands a hair off its frame (31.9999), and the exporter would cut the loop's last frame
                for key in curve.keyframe_points:
                    shift = round(key.co[0]) - key.co[0]
                    for point in (key.co, key.handle_left, key.handle_right):
                        point[0] += shift
            out[clip] = action
        for a in actions:
            if a not in out.values():
                bpy.data.actions.remove(a)
        drop(objects)
    return out


# ---------------------------------------------------------------------------------------------
# Making it the page's figure.

def renamed(rig, actions):
    """The spine and neck by the Mixamo names: the bones (Blender renames the mesh's groups with
    them) and every clip's curves, in one pass so Spine02 to Spine and Spine to Spine2 do not meet."""
    for old in sorted(NAMES, key=lambda n: n != 'Spine'):  # Spine goes to Spine2 first, freeing its name for Spine02
        rig.data.bones[old].name = NAMES[old]
    swap = lambda m: 'pose.bones["' + NAMES.get(m.group(1), m.group(1)) + '"]'
    for action in actions:
        for curve in curves(action):
            curve.data_path = re.sub(r'pose\.bones\["([^"]+)"\]', swap, curve.data_path)
            if curve.group and curve.group.name in NAMES:
                curve.group.name = NAMES[curve.group.name]


def metres(rig, body, actions):
    """The auto-rigger builds in centimetres under a hundredth's scale: the scale applied to the
    rig and the mesh, and the clips' moves (the hips' only, in practice) brought down with it."""
    s = rig.scale[0]
    held = body.matrix_world.copy()
    body.parent = None
    body.matrix_world = held
    bpy.ops.object.select_all(action='DESELECT')
    for o in (rig, body):
        o.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    body.parent = rig
    for action in actions:
        for curve in curves(action):
            if curve.data_path.endswith('.location'):
                for key in curve.keyframe_points:
                    for point in (key.co, key.handle_left, key.handle_right):
                        point[1] *= s


def textured(body):
    """The colour map brought down to TEXTURE; anything the other files brought is let go."""
    material = body.material_slots[0].material
    for node in material.node_tree.nodes:
        if node.type == 'TEX_IMAGE' and node.image and node.image.size[0] > TEXTURE:
            node.image.scale(TEXTURE, TEXTURE)
    bpy.data.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)


def tracked(rig, actions):
    """Each clip pushed down as its own track, so the exporter writes it as its own animation."""
    rig.animation_data_create()
    for name, action in actions.items():
        track = rig.animation_data.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name, int(action.frame_range[0]), action)
        if hasattr(strip, 'action_slot') and action.slots:
            strip.action_slot = action.slots[0]
    rig.animation_data.action = None


def seams(rig, actions):
    """How far each clip's last pose is from its first: the most a bone turns between them, in
    degrees, and how far the hips move, in metres (each clip must loop)."""
    scene = bpy.context.scene
    rig.animation_data_create()
    out = {}
    for name, action in actions.items():
        rig.animation_data.action = action
        if hasattr(rig.animation_data, 'action_slot') and action.slots:
            rig.animation_data.action_slot = action.slots[0]
        first, last = (int(round(f)) for f in action.frame_range)
        poses = []
        for frame in (first, last):
            scene.frame_set(frame)
            poses.append({b.name: (b.matrix.to_quaternion(), b.matrix.translation.copy()) for b in rig.pose.bones})
        turn = max(math.degrees(poses[0][n][0].rotation_difference(poses[1][n][0]).angle) for n in poses[0])
        out[name] = (round(turn, 2), round((poses[0]['Hips'][1] - poses[1]['Hips'][1]).length, 4), (last - first) / FPS)
    rig.animation_data.action = None
    return out


def build(source):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS
    rig, body = figure(source)
    actions = clips(source)
    renamed(rig, actions.values())
    metres(rig, body, actions.values())
    rig.name, rig.data.name, body.name, body.data.name = 'pilot', 'pilot', 'pilot_body', 'pilot_body'
    textured(body)
    return rig, body, actions


rest = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if not rest:
    raise SystemExit('pilot.py: give the folder of the generator\'s files after --')
out = rest[1] if len(rest) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pilot.glb')
rig, body, actions = build(rest[0])
seam = seams(rig, actions)
tracked(rig, actions)
bpy.ops.object.select_all(action='DESELECT')
for o in (rig, body):
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_yup=True, export_apply=False,
                          export_normals=True, export_texcoords=True, export_cameras=False, export_lights=False,
                          export_image_format='JPEG', export_jpeg_quality=QUALITY, export_animations=True,
                          export_animation_mode='ACTIONS', export_skins=True, export_def_bones=False,
                          export_force_sampling=True, export_frame_range=False)
triangles = sum(len(p.vertices) - 2 for p in body.data.polygons)
height = max((body.matrix_world @ v.co).z for v in body.data.vertices)
print('PILOT', out, 'triangles', triangles, 'height', round(height, 3), 'bones', len(rig.data.bones),
      'groups', sorted(g.name for g in body.vertex_groups), 'seams', seam, 'bytes', os.path.getsize(out))
