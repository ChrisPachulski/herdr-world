// The Iron Giant's skeleton: the joints every other file of him hangs its steel on or turns, and
// the arithmetic of reaching with them. Nothing here is drawn.
//
// He is jointed like a puppet: every limb hangs from a group at its joint, placed in metres
// (plan.js), and each joint's steel hangs in a group of its own (steel). pose.js is the only code
// that turns a joint; head.js, torso.js, limbs.js and scrap.js build the steel; hull.js puts him
// together.
//
// The record every file shares, `b`, is what skeleton() returns, filled in as he is built:
//   root, pivot, body           the whole of him; pivot is the top of his right shoulder, which
//                               flight swings him about; body hangs under it
//   pelvis, waist, neck, head, jaw, legs[key] { hip, knee, ankle },
//   arms[key] { shoulder, cap, elbow, wrist, fingers[{ base, tip, a, b, r }], thumb { base, tip },
//               p, side }       key 'right' or 'left'; cap is the shoulder, which does not turn
//                               with the arm; p is the hand's palm side (1 right, -1 left)
//   lamps    the eyes' glow sprites; pose sets userData.lit (0 to 1) and their colour (head.js)
//   eyes     the eye lamps' materials; pose sets their colour (head.js)
//   lids     the shutters, each a group whose userData.close(k) shuts it, 0 open to 1 shut (head.js)
//   chest    what breathes: pose scales it a little front to back (torso.js)
//   rings    the rockets' rings in the soles, materials that glow orange as they burn (limbs.js)
//   flames, pools, steam    the rockets' flames, their light on the deck, the steam (pose.js, effects)
//   steel    every lit material of his steel, which takes the sky's light away from the hangar
//   pieces   { heap, held }: the scrap he eats, and the one in his hand (scrap.js, pose.js)
//   spent    the triangles each part's build added (hull.js)
import { THREE } from '../../../storyboard/rig.js';
import { clamp, merge } from './kit.js';
import {
  UPPER, FORE, THIGH, SHIN, HIP, WAIST, ARM, NECK, HEAD, LEGS_X, FINGERS, THUMB, THUMB_AT, KNUCKLES,
  PALM_TOP, PIVOT, ON_CAP,
} from './plan.js';

export const SIDES = [['right', -1], ['left', 1]];

// The steel of a joint: a group in it, in metres.
export function steel(joint) {
  if (!joint.userData.steel) {
    const group = new THREE.Group();
    joint.add(group);
    joint.userData.steel = group;
  }
  return joint.userData.steel;
}

// The joints alone, with nothing drawn on them, in metres, standing at rest.
export function skeleton(root) {
  const joint = (parent, x, y, z) => {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    parent.add(group);
    return group;
  };
  const pivot = joint(root, ...PIVOT);
  const body = joint(pivot, -PIVOT[0], -PIVOT[1], -PIVOT[2]);
  const pelvis = joint(body, 0, HIP, 0);
  const waist = joint(pelvis, 0, WAIST, 0);
  const neck = joint(waist, 0, NECK, 0);
  const head = joint(neck, 0, HEAD[0], HEAD[1]);
  head.rotation.order = 'YXZ';
  const jaw = joint(head, 0, 0, 0);
  const legs = {};
  const arms = {};
  for (const [key, side] of SIDES) {
    const hip = joint(pelvis, side * LEGS_X, 0, 0);
    const knee = joint(hip, 0, -THIGH, 0);
    const ankle = joint(knee, 0, -SHIN, 0);
    legs[key] = { hip, knee, ankle };
    const p = -side;                                // the palm faces in toward his middle
    const shoulder = joint(waist, side * ARM[0], ARM[1], 0);
    const cap = joint(waist, side * ARM[0], ARM[1], 0);   // the shoulder itself, which does not turn with the arm
    const elbow = joint(shoulder, 0, -UPPER, 0);
    const wrist = joint(elbow, 0, -FORE, 0);
    const fingers = FINGERS.map(([z, a, b, r]) => {
      const base = joint(wrist, p * 0.03, -KNUCKLES, z);
      const tip = joint(base, 0, -a, 0);
      return { base, tip, a, b, r };
    });
    const thumbBase = joint(wrist, ...THUMB_AT(p));
    const thumbTip = joint(thumbBase, 0, -THUMB[0], 0);
    arms[key] = { shoulder, cap, elbow, wrist, fingers, thumb: { base: thumbBase, tip: thumbTip }, p, side };
  }
  return {
    root, pivot, body, pelvis, waist, neck, head, jaw, legs, arms,
    lamps: [], eyes: [], lids: [], rings: [], flames: [], pools: [], steam: [], steel: [], warm: [],
    pieces: { heap: [], held: -1 }, chest: null, spent: {},
  };
}

// A joint by its path, such as 'right.wrist', 'right.cap', 'right.f2.tip', 'right.thumb.base' or
// 'head', so a part of the room can ride it without holding the hull.
export function jointAt(b, path) {
  const [side, part, end] = path.split('.');
  if (!part) return b[side];
  const arm = b.arms[side];
  if (part === 'thumb') return arm.thumb[end];
  if (part[0] === 'f') return arm.fingers[Number(part.slice(1))][end];
  return arm[part] ?? b.legs[side][part];
}

// ---- reaching ----

const M = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
const Q = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
const V = Array.from({ length: 10 }, () => new THREE.Vector3());

// A joint's whole frame in the giant's coordinates.
export function frameOf(joint, root, out = new THREE.Matrix4()) {
  out.identity();
  for (let o = joint; o && o !== root; o = o.parent) {
    o.updateMatrix();
    out.premultiply(o.matrix);
  }
  return out;
}

// A point given in a joint's own frame, in the giant's coordinates.
export function inShip(joint, root, point) {
  return new THREE.Vector3(...point).applyMatrix4(frameOf(joint, root, M[2])).toArray();
}

// Two joints that must reach from one point to another in a plane, as pitches of the two pieces.
// A pitch of 0 hangs straight down; a negative one swings forward. `bend` -1 puts the joint in
// front of the line (a knee), +1 behind it.
export function reach(near, far, fy, fz, ty, tz, bend) {
  const dy = ty - fy;
  const dz = tz - fz;
  const d = Math.max(0.01, Math.min(Math.hypot(dy, dz), near + far - 1e-6));
  const aim = Math.atan2(-dz, -dy);
  const a = Math.acos(clamp((near * near + d * d - far * far) / (2 * near * d), -1, 1));
  const c = Math.acos(clamp((far * far + d * d - near * near) / (2 * far * d), -1, 1));
  return [aim + bend * a, aim - bend * c];
}

// A leg from the hips at (hy, hz) to where the ankle must be at (ay, az), in the body's frame, the
// foot pitched `foot` from level.
export function leg(joints, hy, hz, ay, az, foot) {
  const [a, c] = reach(THIGH, SHIN, hy, hz, ay, az, -1);
  joints.hip.rotation.set(a, 0, 0);
  joints.knee.rotation.set(c - a, 0, 0);
  joints.ankle.rotation.set(foot - c, 0, 0);
}

// A frame from where a hand's palm faces and where its fingers point, for a hand of side p: its
// own frame hangs along -y with the palm toward +x * p.
export function handFrame(p, palm, fingers, out = new THREE.Quaternion()) {
  const y = V[0].copy(fingers).normalize().negate();
  const x = V[1].copy(palm).multiplyScalar(p);
  x.addScaledVector(y, -x.dot(y)).normalize();
  const z = V[2].crossVectors(x, y);
  return out.setFromRotationMatrix(M[0].makeBasis(x, y, z));
}

// An arm from the shoulder to the wrist at `wrist` (in the giant's coordinates), the elbow bent
// toward `pole`, the hand turned to `hand` (a quaternion in the giant's coordinates) or left
// straight on the forearm. Returns how far the shoulder is from the wrist asked for.
export function limb(b, arm, wrist, pole, hand) {
  const parent = frameOf(arm.shoulder.parent, b.root, M[0]);
  parent.decompose(V[3], Q[0], V[4]);
  const from = V[5].copy(arm.shoulder.position).applyMatrix4(parent);
  const way = V[6].copy(wrist).sub(from);
  const asked = way.length();
  const d = clamp(asked, 0.2, UPPER + FORE - 1e-4);
  way.normalize();
  const a = Math.acos(clamp((UPPER * UPPER + d * d - FORE * FORE) / (2 * UPPER * d), -1, 1));
  const bend = V[7].copy(pole).addScaledVector(way, -pole.dot(way));
  if (bend.lengthSq() < 1e-8) bend.set(0, 0, -1).addScaledVector(way, -way.z);
  bend.normalize();
  const elbow = V[8].copy(from).addScaledVector(way, UPPER * Math.cos(a)).addScaledVector(bend, UPPER * Math.sin(a));
  const reached = V[9].copy(from).addScaledVector(way, d);
  const up = V[3].copy(elbow).sub(from).normalize();
  const fore = V[4].copy(reached).sub(elbow).normalize();
  const hinge = V[0].crossVectors(up, fore);
  if (hinge.lengthSq() < 1e-8) hinge.crossVectors(up, bend);
  hinge.normalize();
  const basis = (along, out) => {
    const y = V[1].copy(along).negate();
    const z = V[2].crossVectors(hinge, y);
    return out.setFromRotationMatrix(M[1].makeBasis(hinge, y, z));
  };
  basis(up, Q[1]);
  basis(fore, Q[2]);
  arm.shoulder.quaternion.copy(Q[0]).invert().multiply(Q[1]);
  arm.elbow.quaternion.copy(Q[1]).invert().multiply(Q[2]);
  if (hand) arm.wrist.quaternion.copy(Q[2]).invert().multiply(hand);
  else arm.wrist.quaternion.identity();
  return asked;
}

// The fingers and thumb of a hand: how far each knuckle, each middle joint and the thumb close.
// A negative knuckle bends the fingers back, as when the hand lies open on the deck.
export function curl(hand, knuckle, middle, thumb) {
  for (const finger of hand.fingers) {
    finger.base.rotation.set(0, 0, hand.p * knuckle);
    finger.tip.rotation.set(0, 0, hand.p * middle);
  }
  hand.thumb.base.rotation.set(-0.35, 0, hand.p * thumb);
  hand.thumb.tip.rotation.set(0, 0, hand.p * thumb * 0.8);
}

// The palm's face, its middle, for the hand of `key`, in the giant's coordinates as posed.
export function palmTop(b, key) {
  const arm = b.arms[key];
  return inShip(arm.wrist, b.root, PALM_TOP(arm.p));
}

// The top of a shoulder where the owner stands on the riding side, and its mirror on the other,
// in the giant's coordinates as posed.
export function shoulderTop(b, key) {
  return inShip(b.arms[key].cap, b.root, ON_CAP(key));
}

// How far the shoulder of `key` is from `wrist`, as posed: reach is UPPER + FORE.
export function reachOf(b, key, wrist) {
  const from = new THREE.Vector3().setFromMatrixPosition(frameOf(b.arms[key].shoulder, b.root, M[2]));
  return from.distanceTo(new THREE.Vector3(...wrist));
}

// Where the wrist must be for the palm's face to lie at `top` ([x, y, z] or a vector) with the hand
// turned `hand`.
const PALM_TOPS = { [-1]: PALM_TOP(-1), 1: PALM_TOP(1) };
export function wristFor(p, top, hand, out) {
  const face = PALM_TOPS[p];
  const at = Array.isArray(top) ? V[3].set(top[0], top[1], top[2]) : V[3].copy(top);
  return out.set(face[0], face[1], face[2]).applyQuaternion(hand).negate().add(at);
}

// Every plain mesh of a group and its plain subgroups, merged into one mesh for each material,
// so each joint of him draws in a few calls. Named meshes, meshes in `keep`, and those whose
// material carries a picture are left as they are.
export function weld(group, keep = new Set(), deep = false) {
  group.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const lists = new Map();
  const visit = (parent) => {
    for (const child of [...parent.children]) {
      if (child.isMesh && !child.name && !keep.has(child) && !child.material.map && child.material.isMeshStandardMaterial) {
        if (!lists.has(child.material)) lists.set(child.material, { list: [], shadow: false });
        const entry = lists.get(child.material);
        entry.list.push([child.geometry, new THREE.Matrix4().multiplyMatrices(inverse, child.matrixWorld)]);
        entry.shadow ||= child.castShadow;
        child.removeFromParent();
      } else if (deep && child.isGroup && !child.name) {
        visit(child);
      }
    }
  };
  visit(group);
  if (deep) for (const child of [...group.children]) if (child.isGroup && !child.children.length) child.removeFromParent();
  for (const [material, { list, shadow }] of lists) {
    const mesh = new THREE.Mesh(merge(list), material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}
