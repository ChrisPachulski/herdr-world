# Standing easy and the salute, made here for whatever figure is being built (pilot.py, standin.py)
# from the figure's own measures, so the hand lands at its own brow on any build: a clip made for
# one figure and played on another puts the hand where the first figure's brow was.
#
# ease: standing square on the rest pose's legs, the arms down by the sides with the palms in, a
# slow breath in the chest. salute: the same, and the right arm comes up in UP seconds to the
# salute, holds HOLD seconds and goes down in DOWN seconds: the upper arm out to the side about
# level, the forearm folded up, the hand flat and straight with it, palm down, the fingertips at
# the right temple. The arm is worked out with two bones (the upper arm, and the forearm with the
# hand held straight) from the figure's own lengths. Two marks are added to the skeleton, not
# deforming: RightTemple on the Head at the temple point and RightFingertip on the RightHand at the
# tip of its fingers, so a test can measure the one against the other.
import math

import bpy
import numpy
from mathutils import Matrix, Quaternion, Vector

UP = 0.4                                            # seconds for the hand to come up
HOLD = 1.2                                          # seconds held at the brow
DOWN = 0.5                                          # seconds for the hand to go down
BREATH = 4.0                                        # seconds a breath takes, standing easy
CLEAR = 0.012                                       # metres the fingertips stand off the head's surface at the temple


# ---------------------------------------------------------------------------------------------
# Measures, from the mesh at rest in the armature's space (+z up, front -y).

def owned(rig, body, bone, least=0.5):
    """The rest positions of the mesh's vertices that follow a bone by at least least."""
    group = body.vertex_groups.get(bone)
    if group is None:
        return []
    to = rig.matrix_world.inverted() @ body.matrix_world
    out = []
    for v in body.data.vertices:
        for g in v.groups:
            if g.group == group.index and g.weight >= least:
                out.append(to @ v.co)
    return out


def measures(rig, body):
    """Where the right temple and each hand's fingertips are at rest, each hand's palm normal, and
    which way is the figure's right (+1 or -1 along x)."""
    bones = rig.data.bones
    right = Vector((1 if bones['RightArm'].head_local.x > 0 else -1, 0, 0))
    head = owned(rig, body, 'Head')
    base = bones['Head'].head_local.z
    top = max(p.z for p in head)
    brow = base + 0.62 * (top - base)
    band = [p for p in head if abs(p.z - brow) < 0.03]
    middle = sum(band, Vector()) / len(band)
    reach = max((p - middle).dot(right) for p in band)
    side = [p for p in band if (p - middle).dot(right) > 0.75 * reach]
    corner = min(side, key=lambda p: p.y)          # the most forward of the right side: the temple at the brow
    out = (corner - Vector((middle.x, middle.y, corner.z)))
    temple = corner + out.normalized() * CLEAR
    hands = {}
    for name in ('Left', 'Right'):
        wrist = bones[name + 'Hand'].head_local
        points = owned(rig, body, name + 'Hand')
        tip = max(points, key=lambda p: (p - wrist).length)
        grid = numpy.array([tuple(p) for p in points])
        grid = grid - grid.mean(axis=0)
        normal = Vector(numpy.linalg.svd(grid, full_matrices=False)[2][2])
        if normal.z > 0:                            # at rest (arms out) a palm faces the floor
            normal = -normal
        hands[name] = {'tip': tip, 'palm': normal}
    return {'right': right, 'temple': temple, 'hands': hands}


def marks(rig, m):
    """RightTemple and RightFingertip, little bones that deform nothing, for a test to measure."""
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    bones = rig.data.edit_bones
    for name, parent, at in (('RightTemple', 'Head', m['temple']), ('RightFingertip', 'RightHand', m['hands']['Right']['tip'])):
        bone = bones.get(name) or bones.new(name)
        bone.head = at
        bone.tail = at + Vector((0, 0, 0.02))
        bone.parent = bones[parent]
        bone.use_deform = False
    bpy.ops.object.mode_set(mode='OBJECT')


# ---------------------------------------------------------------------------------------------
# Posing by where the joints should go, in the armature's space.

def settle():
    bpy.context.view_layer.update()


def posed(rig, bone, point):
    """Where a rest point carried by a bone is now."""
    return rig.pose.bones[bone].matrix @ rig.data.bones[bone].matrix_local.inverted() @ point


def turn(rig, bone, q, pivot):
    """Turn a bone (and so its children) by q about a point."""
    pb = rig.pose.bones[bone]
    pb.matrix = Matrix.Translation(pivot) @ q.to_matrix().to_4x4() @ Matrix.Translation(-pivot) @ pb.matrix
    settle()


def aim(rig, bone, at, now, want):
    """Turn a bone about the point at so the way now points the way want."""
    turn(rig, bone, now.normalized().rotation_difference(want.normalized()), at)


def roll(rig, bone, at, axis, now, want):
    """Turn a bone about an axis through at so the direction now comes round as near want as it can."""
    a = axis.normalized()
    n = (now - a * now.dot(a)).normalized()
    w = (want - a * want.dot(a)).normalized()
    angle = math.atan2(a.dot(n.cross(w)), n.dot(w))
    turn(rig, bone, Quaternion(a, angle), at)


def palm(rig, m, side):
    """The way a hand's palm faces now."""
    bone = rig.data.bones[side + 'Hand']
    return (rig.pose.bones[side + 'Hand'].matrix.to_3x3() @ bone.matrix_local.to_3x3().inverted() @ m['hands'][side]['palm']).normalized()


def arm(rig, m, side, elbow_to, hand_to, palm_to):
    """Lay an arm along two ways: the upper arm to elbow_to (a point), the forearm with the hand
    straight on it toward hand_to (a point the fingertips reach for), the palm turned toward palm_to."""
    pb = rig.pose.bones
    shoulder = pb[side + 'Arm'].head.copy()
    aim(rig, side + 'Arm', shoulder, pb[side + 'ForeArm'].head - shoulder, elbow_to - shoulder)
    elbow = pb[side + 'ForeArm'].head.copy()
    aim(rig, side + 'ForeArm', elbow, pb[side + 'Hand'].head - elbow, hand_to - elbow)
    wrist = pb[side + 'Hand'].head.copy()
    aim(rig, side + 'Hand', wrist, posed(rig, side + 'Hand', m['hands'][side]['tip']) - wrist, hand_to - wrist)
    roll(rig, side + 'ForeArm', elbow, hand_to - elbow, palm(rig, m, side), palm_to)


def two_bones(shoulder, target, upper, lower, pole):
    """The elbow for a reach from shoulder to target with an upper arm and a forearm of these
    lengths, bent toward pole."""
    d = target - shoulder
    far = max(abs(upper - lower) + 1e-4, min(d.length, upper + lower - 1e-4))
    u = d.normalized()
    a = math.acos(max(-1.0, min(1.0, (upper * upper + far * far - lower * lower) / (2 * upper * far))))
    p = (pole - u * pole.dot(u)).normalized()
    return shoulder + (u * math.cos(a) + p * math.sin(a)) * upper


def at_rest(rig):
    for pb in rig.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = Quaternion()
        pb.location = Vector()
        pb.scale = Vector((1, 1, 1))
    settle()


def easy(rig, m):
    """The arms down by the sides, a little out and a little bent, the palms toward the legs."""
    down = Vector((0, 0, -1))
    ahead = Vector((0, -1, 0))
    for side, s in (('Right', 1), ('Left', -1)):
        out = m['right'] * s
        shoulder = rig.pose.bones[side + 'Arm'].head.copy()
        upper = (rig.pose.bones[side + 'ForeArm'].head - shoulder).length
        elbow = shoulder + (down * math.cos(math.radians(9)) + out * math.sin(math.radians(9))) * upper
        hand = elbow + (down + ahead * 0.25).normalized()
        arm(rig, m, side, elbow, hand, -out)


def saluting(rig, m):
    """The right arm at the salute: fingertips to the temple, the elbow out to the side and forward."""
    pb = rig.pose.bones
    shoulder = pb['RightArm'].head.copy()
    elbow = pb['RightForeArm'].head.copy()
    wrist = pb['RightHand'].head.copy()
    tip = posed(rig, 'RightHand', m['hands']['Right']['tip'])
    upper = (elbow - shoulder).length
    lower = (wrist - elbow).length + (tip - wrist).length
    temple = posed(rig, 'Head', m['temple'])
    pole = m['right'] * 0.85 + Vector((0, -0.5, 0)) + Vector((0, 0, -0.1))
    bend = two_bones(shoulder, temple, upper, lower, pole)
    arm(rig, m, 'Right', bend, temple, Vector((0, 0, -1)))


def snapshot(rig):
    return {pb.name: (pb.location.copy(), pb.rotation_quaternion.copy()) for pb in rig.pose.bones}


def key(rig, action, frame, pose):
    rig.animation_data.action = action
    for pb in rig.pose.bones:
        loc, rot = pose[pb.name]
        pb.location = loc
        pb.rotation_quaternion = rot
        pb.keyframe_insert('location', frame=frame)
        pb.keyframe_insert('rotation_quaternion', frame=frame)


def breathing(pose, t, spine):
    """The pose with the chest a little drawn in and let out over BREATH seconds."""
    out = dict(pose)
    loc, rot = out[spine]
    out[spine] = (loc, rot @ Quaternion((1, 0, 0), math.radians(1.2) * math.sin(math.tau * t / BREATH)))
    return out


def build(rig, body, fps):
    """The ease and salute actions for a rigged figure, and the marks for a test; gives back
    {'ease': action, 'salute': action}. Leaves the figure at rest with no action on it."""
    m = measures(rig, body)
    marks(rig, m)
    rig.animation_data_create()
    rig.animation_data.action = None
    nla = rig.animation_data.use_nla
    rig.animation_data.use_nla = False              # clips already pushed down as tracks (standin.py) would pose the figure under us
    at_rest(rig)
    easy(rig, m)
    ease = snapshot(rig)
    saluting(rig, m)
    salute = snapshot(rig)
    at_rest(rig)
    spine = 'Spine1' if 'Spine1' in rig.pose.bones else 'Spine'
    actions = {}
    frames = round(BREATH * fps)
    act = bpy.data.actions.new('ease')
    act.use_fake_user = True
    for f in range(0, frames + 1, 5):
        key(rig, act, f, breathing(ease, f / fps, spine))
    actions['ease'] = act
    up, hold, down = round(UP * fps), round(HOLD * fps), round(DOWN * fps)
    act = bpy.data.actions.new('salute')
    act.use_fake_user = True
    chain = ('RightArm', 'RightForeArm', 'RightHand')
    for f in range(up + hold + down + 1):
        w = f / up if f < up else 1.0 if f <= up + hold else 1 - (f - up - hold) / down
        w = w * w * (3 - 2 * w)                     # eased in and out
        pose = dict(ease)
        for name in chain:
            pose[name] = (ease[name][0], ease[name][1].slerp(salute[name][1], w))
        key(rig, act, f, pose)
    actions['salute'] = act
    rig.animation_data.action = None
    rig.animation_data.use_nla = nla
    at_rest(rig)
    return actions
