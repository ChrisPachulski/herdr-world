# The pilot: a generated figure made into pilot.glb beside this file, to the measure README.md
# holds every figure to. The figure, its walk and three clips from a motion library came from an
# image-to-3D generator and its auto-rigger (PROVENANCE says which and when); this reads their files
# and writes them again as one plain glTF file the page reads with no change: one skinned mesh in
# metres, the Mixamo bone names, the clips under the page's names and the colour map at 1024.
#
#   Blender --background --factory-startup --python world/people/pilot.py -- SOURCE [OUT.glb]
#
# SOURCE is the folder the generator's files were saved to: character.glb (the rigged figure) and
# any other .glb files of the same rig with clips in them (its walk, clips from its motion
# library). A clip is taken by a word of its name (WORDS), or of its file's name when the file holds
# that one clip: the first file in name order with an idle, a walk, a look and a work gives each;
# idle and walk must be there, the rest may not be (the page plays idle for them, as README.md
# allows). A clip named idle-N, look-N, habit-N or greet, or alone in a file of that name
# (idle-2.glb, habit-1.glb, greet.glb), is taken under that name (MORE): another idle or look, a
# habit, the figure's own greeting. Any other clip (a run, a wave, a salute.glb) is left out. A
# habit or greeting is played once and is closed (closing): the hips' drift taken out and its end
# eased back onto its first pose, so it ends where it began; a more idle or look only if it fails
# the loop test's seam. Standing easy (ease) and
# the salute are made here for this figure by salute.py, from its own measures, so the hand lands at
# its own brow: a salute.glb in SOURCE is not read, since a clip made for one build puts the hand a
# hand's width off the head of another. A later figure from the same generator is a new SOURCE and this one command. The
# files are read and never written. The generator's walk comes in place already, its planted feet
# going back at one speed, so nothing in it is worked out again here; the tests check that it is.
import math
import os
import re
import sys

import bpy
import numpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import salute                                       # noqa: E402  (beside this file)
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), os.pardir, 'blender'))
import pack                                         # noqa: E402  (world/blender/pack.py)

FPS = 30                                            # the generator's clips are keyed every thirtieth of a second; read at 30 a key falls on a whole frame
TEXTURE = 1024                                      # README.md's most for the one figure's colour map (pilot.glb)
CAST_TEXTURE = 2048                                 # and for a ship's own figure's (built into a folder named cast): a bare face is seen at arm's length
GROW = 16                                           # texels at the source size each patch's colour is grown into the empty texture round it (at least 8)
QUALITY = 90                                        # the colour map written as JPEG at this quality
# The auto-rigger's spine and neck, by the Mixamo names; its limbs have them already.
NAMES = {'Spine02': 'Spine', 'Spine01': 'Spine1', 'Spine': 'Spine2', 'neck': 'Neck'}
FIGURE = 'character.glb'                            # the rigged figure in SOURCE; every other .glb there is read for its clips
WORDS = [('walk', 'walk'), ('idle', 'idle'), ('look', 'look'), ('work', 'work')]
NEEDED = ('idle', 'walk')
MORE = re.compile(r'^(idle-\d+|look-\d+|habit-\d+|greet)$')   # more clips a figure may carry (README.md), taken under their own names
# Played once (README.md): each is brought back onto its first pose (closed), whatever the library gave.
ONCE = re.compile(r'^(habit-\d+|greet)$')
# Looped as idle and look are: closed the same way only when its last pose is off its first by more
# than the test allows (SEAM, degrees any bone turns and metres the hips move).
LOOPED = re.compile(r'^(idle-\d+|look-\d+)$')
SEAM = (0.5, 0.002)
# Seconds over which the end of a clip being closed is eased back onto its first pose.
CLOSE = 0.35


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
    objects, actions = read(os.path.join(source, FIGURE))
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
    for name in sorted(n for n in os.listdir(source) if n.lower().endswith('.glb') and n != FIGURE):
        objects, actions = read(os.path.join(source, name))
        stem = os.path.splitext(name)[0].lower()
        for action in actions:
            own = action.name.lower()
            # A file of one clip may say it by its own name (salute.glb holds 'retarget_clip').
            named = own + (' ' + name.lower() if len(actions) == 1 else '')
            # idle-2, habit-1, greet ...: by its own name, before any word of it.
            if MORE.match(own):
                clip = own
            elif len(actions) == 1 and MORE.match(stem):
                clip = stem
            else:
                clip = next((c for word, c in WORDS if word in named), None)
            if not clip or clip in out:
                continue
            action.name = clip
            action.use_fake_user = True
            for curve in curves(action):            # read at FPS a key lands a hair off its frame (31.9999), and the exporter would cut the loop's last frame
                for key in curve.keyframe_points:
                    shift = round(key.co[0]) - key.co[0]
                    for point in (key.co, key.handle_left, key.handle_right):
                        point[0] += shift
            out[clip] = action
            print('CLIP', clip, 'from', name)
        for a in actions:
            if a not in out.values():
                bpy.data.actions.remove(a)
        drop(objects)
    missing = [c for c in NEEDED if c not in out]
    if missing:
        raise SystemExit('pilot.py: no ' + ' or '.join(missing) + ' clip in ' + source)
    return out


# ---------------------------------------------------------------------------------------------
# Making it the page's figure.

def renamed(rig, actions):
    """The spine and neck by the Mixamo names: the bones (Blender renames the mesh's groups with
    them) and every clip's curves, in one pass so Spine02 to Spine and Spine to Spine2 do not meet.
    A rig with the Mixamo names already is left as it is; one with only some of the old names stops."""
    found = [old for old in NAMES if old in rig.data.bones]
    if 'Spine02' not in rig.data.bones:
        return
    if len(found) != len(NAMES):
        raise SystemExit('pilot.py: the rig has some of the auto-rigger\'s spine names and not others: ' + ', '.join(found))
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


def covered(mesh, width, height, materials=None):
    """Which texels of a width by height map the mesh's own UVs cover (a texel's middle inside a
    triangle of them), as rows from the bottom, as Blender keeps an image's pixels; only the
    triangles of the given material slots when materials is given (each map has its own)."""
    mesh.calc_loop_triangles()
    uv = mesh.uv_layers.active.data
    mask = numpy.zeros((height, width), dtype=bool)
    for tri in mesh.loop_triangles:
        if materials is not None and tri.material_index not in materials:
            continue
        (ax, ay), (bx, by), (cx, cy) = ((uv[i].uv[0] * width, uv[i].uv[1] * height) for i in tri.loops)
        x0, x1 = max(0, int(min(ax, bx, cx))), min(width - 1, int(max(ax, bx, cx)) + 1)
        y0, y1 = max(0, int(min(ay, by, cy))), min(height - 1, int(max(ay, by, cy)) + 1)
        if x1 < x0 or y1 < y0:
            continue
        px, py = numpy.meshgrid(numpy.arange(x0, x1 + 1) + 0.5, numpy.arange(y0, y1 + 1) + 0.5)
        area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
        if abs(area) < 1e-12:
            continue
        w0 = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / area
        w1 = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / area
        w2 = 1 - w0 - w1
        inside = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
        mask[y0:y1 + 1, x0:x1 + 1] |= inside
    return mask


def grown(colour, mask, steps):
    """Each patch's colour grown outward steps texels into the empty texels round it, each new texel
    the mean of its filled neighbours; what is still empty then takes the mean of the patches, so
    smaller copies of the map (mipmaps) blend no black into an edge either. Covered texels keep theirs."""
    colour = colour.copy()
    mask = mask.copy()
    shifts = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]
    for _ in range(steps):
        pad = numpy.pad(colour * mask[..., None], ((1, 1), (1, 1), (0, 0)))
        pmask = numpy.pad(mask, 1).astype(numpy.float32)
        h, w = mask.shape
        total = sum(pad[1 + dy:1 + dy + h, 1 + dx:1 + dx + w] for dy, dx in shifts)
        count = sum(pmask[1 + dy:1 + dy + h, 1 + dx:1 + dx + w] for dy, dx in shifts)
        new = ~mask & (count > 0)
        if not new.any():
            break
        colour[new] = total[new] / count[new][:, None]
        mask = mask | new
    colour[~mask] = colour[mask].mean(axis=0)
    return colour


def halved(colour):
    """Half the size each way, each texel the mean of the four it stands for: a box filter, which
    does not ring."""
    h, w, c = colour.shape
    return colour.reshape(h // 2, 2, w // 2, 2, c).mean(axis=(1, 3))


def dark_seams(colour, mask):
    """How many texels at the edge of the UV patches, or within two texels outside them, are much
    darker than the covered texels round them: the signature of the gap's black bled into an edge."""
    lum = colour[..., :3] @ numpy.array([0.2126, 0.7152, 0.0722], dtype=numpy.float32)
    m = mask.astype(numpy.float32)
    h, w = mask.shape
    pad_l = numpy.pad(lum * m, 2)
    pad_m = numpy.pad(m, 2)
    near = [(dy, dx) for dy in range(-2, 3) for dx in range(-2, 3) if (dy, dx) != (0, 0)]
    total = sum(pad_l[2 + dy:2 + dy + h, 2 + dx:2 + dx + w] for dy, dx in near)
    count = sum(pad_m[2 + dy:2 + dy + h, 2 + dx:2 + dx + w] for dy, dx in near)
    mean = numpy.where(count > 0, total / numpy.maximum(count, 1), 0)
    inner = mask & (count < len(near))              # covered, with an empty texel within two
    outer = ~mask & (count > 0)                     # empty, with a covered texel within two
    band = inner | outer
    dark = band & (mean > 0.08) & (lum < 0.55 * mean)
    return int((dark & inner).sum()), int((dark & outer).sum()), int(band.sum())


def gutter(colour, mask, steps):
    """The share of the empty texels within steps of a patch that are black: a map whose generator
    filled between its patches has next to none, one that left the gap black has most."""
    near = mask.copy()
    for _ in range(steps):
        pad = numpy.pad(near, 1)
        h, w = near.shape
        near = near | pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]
    ring = near & ~mask
    if not ring.any():
        return 0.0
    lum = colour[..., :3] @ numpy.array([0.2126, 0.7152, 0.0722], dtype=numpy.float32)
    return float((lum[ring] < 0.03).mean())


def textured(body, size):
    """Each colour map of the mesh's materials, its patches grown into the empty texels round them
    at the source size (by the UVs of that map's own triangles), then brought down to size by
    halving; anything the other files brought is let go. Gives back, for each map, its size, the
    dark seam texels at the source (outer) and after the build (inner, outer), and how many texels
    were looked at."""
    slots = body.material_slots
    images = {}
    for i, slot in enumerate(slots):
        for node in (slot.material.node_tree.nodes if slot.material and slot.material.node_tree else []):
            if node.type == 'TEX_IMAGE' and node.image:
                images.setdefault(node.image.name, (node.image, set()))[1].add(i)
    out = {}
    for name, (image, materials) in images.items():
        w, h = image.size
        colour = numpy.empty(w * h * 4, dtype=numpy.float32)
        image.pixels.foreach_get(colour)
        colour = colour.reshape(h, w, 4)
        mask = covered(body.data, w, h, materials)
        black = gutter(colour, mask, GROW)
        filled = grown(colour, mask, GROW)
        while filled.shape[1] >= 2 * size:
            filled = halved(filled)
        if filled.shape[1] != w:
            image.scale(filled.shape[1], filled.shape[0])
        image.pixels.foreach_set(filled.ravel())
        if filled.shape[1] > size:
            image.scale(size, size)                 # not a power of two from the source: Blender's own scaling does the rest
        image.update()
        final = covered(body.data, image.size[0], image.size[1], materials)
        after = dark_seams(filled, final) if filled.shape[:2] == final.shape else (None, None, None)
        out[name] = {'size': image.size[0], 'black gutter': round(black, 3), 'after (inner, outer)': after[:2], 'band': after[2]}
    bpy.data.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)
    return out


def seamy(maps):
    """The maps whose edges still show the gap's black after the build, when their source had black
    between its patches to grow out (over one in a hundred texels next to them): a map whose
    generator already filled between its patches has none, and passes whatever its own edges hold."""
    bad = {}
    for name, m in maps.items():
        outer, band = m['after (inner, outer)'][1], m['band']
        if outer is not None and m['black gutter'] > 0.01 and outer > 0.002 * band:
            bad[name] = m
    return bad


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


def upright(rig):
    """The index of the hips' own axis that stands upright, so the other two lie along the floor."""
    axes = rig.matrix_world.to_3x3() @ rig.data.bones['Hips'].matrix_local.to_3x3()
    return max(range(3), key=lambda i: abs(axes.col[i].z))


def closed(rig, action):
    """A clip brought back onto its first pose: the hips' drift over the floor taken out evenly along
    the whole clip, then every curve eased over its last CLOSE seconds onto its first frame's value
    (a quaternion onto the same turn on its own side), so the clip ends on the pose it starts from."""
    first, last = (int(round(f)) for f in action.frame_range)
    span = max(1, last - first)
    up = upright(rig)
    for curve in curves(action):
        if curve.data_path == 'pose.bones["Hips"].location' and curve.array_index != up:
            drift = curve.evaluate(last) - curve.evaluate(first)
            for key in curve.keyframe_points:
                for point in (key.co, key.handle_left, key.handle_right):
                    point[1] -= drift * (point[0] - first) / span
            curve.update()
    window = max(1, min(span, round(CLOSE * FPS)))
    start = last - window
    paths = {}
    for curve in curves(action):
        paths.setdefault(curve.data_path, {})[curve.array_index] = curve
    for path, by in paths.items():
        head = {i: c.evaluate(first) for i, c in by.items()}
        values = {f: {i: c.evaluate(f) for i, c in by.items()} for f in range(start, last + 1)}
        turning = path.endswith('rotation_quaternion')
        for f, now in values.items():
            w = (f - start) / window
            w = w * w * (3 - 2 * w)
            side = -1 if turning and sum(now[i] * head[i] for i in by) < 0 else 1
            for i, curve in by.items():
                curve.keyframe_points.insert(f, now[i] * (1 - w) + side * head[i] * w, options={'REPLACE', 'FAST'})
        for curve in by.values():
            curve.update()


def closing(rig, actions):
    """The one-shot clips (ONCE) closed, and the more loops (LOOPED) whose seam is past SEAM; says each."""
    for name, action in actions.items():
        if LOOPED.match(name):
            turn, move, _ = seams(rig, {name: action})[name]
            if min(turn, 360 - turn) < SEAM[0] and move < SEAM[1]:
                continue
        elif not ONCE.match(name):
            continue
        before = seams(rig, {name: action})[name]
        closed(rig, action)
        print('CLOSED', name, 'from', before[:2], 'to', seams(rig, {name: action})[name][:2])


def build(source, size):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS
    rig, body = figure(source)
    actions = clips(source)
    renamed(rig, actions.values())
    metres(rig, body, actions.values())
    closing(rig, actions)
    rig.name, rig.data.name, body.name, body.data.name = 'pilot', 'pilot', 'pilot_body', 'pilot_body'
    maps = textured(body, size)
    actions.update(salute.build(rig, body, FPS))
    return rig, body, actions, maps


rest = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if not rest:
    raise SystemExit('pilot.py: give the folder of the generator\'s files after --')
out = rest[1] if len(rest) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pilot.glb')
cast = os.path.basename(os.path.dirname(os.path.abspath(out))) == 'cast'  # a ship's own figure: built into world/people/cast (README.md)
rig, body, actions, maps = build(rest[0], CAST_TEXTURE if cast else TEXTURE)
if seamy(maps) and cast:
    print('WARNING: a map may show dark seams round its patches; look at it at arm\'s length: ' + str(seamy(maps)))  # a ship's own figure is built and looked at; a real one passed by eye at 4,262 and 3,244
elif seamy(maps):
    raise SystemExit('pilot.py: a map still shows dark seams round its patches: ' + str(seamy(maps)))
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
print(pack.pack(out, ('POSITION', 'NORMAL', 'WEIGHTS_0', 'KEY', 'ORDER')))   # as it was: a pilot's walking room is worked out from every few vertices of it, to a tenth of a millimetre (reach.test.mjs)
triangles = sum(len(p.vertices) - 2 for p in body.data.polygons)
height = max((body.matrix_world @ v.co).z for v in body.data.vertices)
print('PILOT', out, 'triangles', triangles, 'height', round(height, 3), 'bones', len(rig.data.bones),
      'groups', sorted(g.name for g in body.vertex_groups), 'seams', seam, 'map', maps, 'bytes', os.path.getsize(out))
