// The Iron Giant's arms, hands, legs and feet, built to plan.js ROD, FOREARM, PALM, FINGERS, THUMB,
// SHIN_PRISM, FOOT, TREAD and ROCKET (design.md 4.3; frames 01, 02, 06, 07, 14, 19, 21, 23, 24, 25,
// 32, 37, 41): thin steel rods for the upper arms and thighs, forearms and shins as faceted coffin
// prisms much bulkier than the rods, hands of a thick palm with a thumb and three fingers of
// rounded segments bolted at the joints, long low box feet with a rounded toe on soles of round
// tread pads, and a rocket ring in each sole.
import { THREE } from '../../../storyboard/rig.js';
import { ROD, FOREARM, SHIN_PRISM, FOOT, TREAD, ROCKET, PALM, THUMB, RIDE, SIDE, UPPER, THIGH, BALL } from './plan.js';
import { domes, outFromAxis } from './kit.js';
import { steel, SIDES } from './skeleton.js';

const place = (parent, geometry, material, x, y, z, shadow = true) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  parent.add(mesh);
  return mesh;
};
const sideways = (geometry) => geometry.rotateZ(Math.PI / 2);   // a cylinder with its axis across, along x

// A prism along -y through `sections` ({ y, w, d, z }: its width across, depth front to back and
// the middle's z at that height), `n` sides to each section, flat shaded, shut at both ends. Each
// triangle is turned to face out from the axis, so the winding of the rings does not matter.
function loft(sections, n) {
  const c = Math.cos(Math.PI / n);
  const rings = sections.map(({ y, w, d, z }) => Array.from({ length: n }, (_, k) => {
    const a = ((k + 0.5) / n) * Math.PI * 2;
    return new THREE.Vector3((w / 2) * Math.cos(a) / c, y, z + (d / 2) * Math.sin(a) / c);
  }));
  const points = [];
  const tri = (a, b, d, out) => {
    const normal = new THREE.Vector3().crossVectors(b.clone().sub(a), d.clone().sub(a));
    points.push(...(normal.dot(out) < 0 ? [a, d, b] : [a, b, d]));
  };
  for (let s = 0; s + 1 < rings.length; s += 1) {
    for (let k = 0; k < n; k += 1) {
      const j = (k + 1) % n;
      const [a, b, d, e] = [rings[s][k], rings[s][j], rings[s + 1][j], rings[s + 1][k]];
      const out = a.clone().add(b).add(d).add(e).multiplyScalar(0.25);
      out.y = 0;
      out.z -= (sections[s].z + sections[s + 1].z) / 2;
      tri(a, b, d, out);
      tri(a, d, e, out);
    }
  }
  for (const [at, up] of [[0, 1], [rings.length - 1, -1]]) {
    const middle = new THREE.Vector3(0, rings[at][0].y, sections[at].z);
    for (let k = 0; k < n; k += 1) tri(middle, rings[at][k], rings[at][(k + 1) % n], new THREE.Vector3(0, up, 0));
  }
  const shape = new THREE.BufferGeometry().setFromPoints(points);
  shape.computeVertexNormals();
  return shape;
}

// The coffin prism of a forearm or a shin: widest 0.3 of the way down, its ends `ends` of that.
// `rib` makes instead the narrow prism that stands proud of its front face, from 0.2 to 0.92.
const WIDEST = 0.3;
function coffin(spec, rib) {
  const { from, to, wide, deep, ends } = spec;
  const k = (f) => (f <= WIDEST ? ends + (1 - ends) * (f / WIDEST) : 1 - (1 - ends) * ((f - WIDEST) / (1 - WIDEST)));
  const cut = (f) => ({ y: from + (to - from) * f, k: k(f) });
  if (!rib) return loft([0, WIDEST, 1].map(cut).map(({ y, k: s }) => ({ y, w: wide * s, d: deep * s, z: 0 })), spec.sides);
  return loft([0.2, WIDEST, 0.92].map(cut).map(({ y, k: s }) => ({ y, w: rib.wide, d: rib.proud * 2, z: (deep * s) / 2 })), 4);
}

// A slab standing in plan from heel to toe, `wide` across, its toe round, from y0 up `high`.
function slab(from, to, wide, y0, high, round) {
  const hw = wide / 2;
  const cut = 0.14;
  const plan = new THREE.Shape();
  const at = (x, z) => [x, -z];
  plan.moveTo(...at(-hw + cut, from));
  plan.lineTo(...at(hw - cut, from));
  plan.lineTo(...at(hw, from + cut));
  plan.lineTo(...at(hw, to - round));
  plan.quadraticCurveTo(...at(hw, to), ...at(hw * 0.5, to));
  plan.lineTo(...at(-hw * 0.5, to));
  plan.quadraticCurveTo(...at(-hw, to), ...at(-hw, to - round));
  plan.lineTo(...at(-hw, from + cut));
  const shape = new THREE.ExtrudeGeometry(plan, { depth: high, bevelEnabled: false, curveSegments: 3 });
  shape.rotateX(-Math.PI / 2);
  shape.translate(0, y0, 0);
  return shape;
}

// A rod hanging from y 0 down `long`, with `ROD.collars` segmented collars along it.
function rod(parent, r, long, own) {
  place(parent, new THREE.CylinderGeometry(r, r, long, 8, 1, true), own.round, 0, -long / 2, 0);
  for (let i = 1; i <= ROD.collars; i += 1) {
    place(parent, new THREE.CylinderGeometry(r * 1.38, r * 1.38, 0.16, 8, 1, false), own.roundPlate, 0, -(long * i) / (ROD.collars + 1), 0, false);
  }
}

// A finger's last joint turned in one piece: a bar `long` down from radius r0 to r1, with a shallow
// groove across its middle where its two segments meet, rounded off below by a half ball of radius
// r1 and above by a low dome, `round` sides by `rows` bands to the ball, its normals the bar's and
// the ball's own so it shades as one smooth piece. Hanging along -y from the top of its bar at
// y 0, shut all over.
function fingertip(r0, r1, long, round, rows) {
  const profile = [];
  for (let k = rows; k >= 0; k -= 1) {
    const a = (k / rows) * (Math.PI / 2);
    profile.push([r1 * Math.cos(a), -long - r1 * Math.sin(a), Math.cos(a), -Math.sin(a)]);
  }
  const radius = (y) => r0 + (r1 - r0) * (-y / long);
  const mid = -long * 0.5;
  for (const [dy, dr] of [[-0.05, 0], [0, -0.03], [0.05, 0]]) profile.push([radius(mid + dy) + dr, mid + dy, 1, 0]);
  const high = 0.6 * r0;
  for (const a of [0, Math.PI / 2]) {
    const out = new THREE.Vector2(Math.cos(a) / r0, Math.sin(a) / high).normalize();
    profile.push([r0 * Math.cos(a), high * Math.sin(a), out.x, out.y]);
  }
  const shape = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), round);
  const normal = shape.attributes.normal;
  const at = shape.attributes.position;
  for (let i = 0; i < at.count; i += 1) {
    const [, , out, up] = profile[i % profile.length];
    const phi = (Math.floor(i / profile.length) / round) * Math.PI * 2;
    normal.setXYZ(i, out * Math.sin(phi), up, out * Math.cos(phi));
  }
  // The cells at the pole meet in a point: one triangle of each is no triangle at all.
  const kept = [];
  const index = shape.index.array;
  const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let t = 0; t < index.length; t += 3) {
    p.forEach((v, k) => v.fromBufferAttribute(at, index[t + k]));
    if (p[0].distanceTo(p[1]) > 1e-6 && p[1].distanceTo(p[2]) > 1e-6 && p[2].distanceTo(p[0]) > 1e-6) kept.push(index[t], index[t + 1], index[t + 2]);
  }
  shape.setIndex(kept);
  return shape;
}

// One digit: its first segment a round bar down from a round knuckle with a bolt each side of the
// joint under it, shut at its lower end; then the last joint, two segments turned as one shell
// (fingertip). The right hand's, under the owner's eyes in the palm, are turned finer.
function digit(near, far, a, b, r, own, ride) {
  const [round, rows] = ride ? [16, 2] : [10, 2];
  place(near, new THREE.SphereGeometry(r * 1.05, 8, 2, 0, Math.PI * 2, 0, Math.PI * 0.5), own.round, 0, 0, 0);
  place(near, new THREE.CylinderGeometry(r, r, a, round, 1, true).translate(0, -a / 2, 0), own.round, 0, 0, 0);
  place(near, new THREE.CircleGeometry(r, round).rotateX(Math.PI / 2), own.round, 0, -a, 0, false);
  place(far, fingertip(r * 0.95, r * 0.9, b - r * 0.9, round, rows), own.round, 0, 0, 0);
  domes(near, ride ? own.rivet : own.stud, [[0, -a, r], [0, -a, -r]], r * 0.3, (v) => new THREE.Vector3(0, 0, Math.sign(v.z)), 1, 0.005);
}

// One hand, in the wrist's frame: it hangs along -y with the palm toward +x * p and the thumb on
// the +z edge. A thick palm with a back plate of its own, a heel to the hand, a seam across the
// palm's face, and the digits on the joints skeleton.js made for them.
function hand(joints, own, ride) {
  const { wrist, p } = joints;
  const top = steel(wrist);
  const face = p * PALM.thick / 2;
  place(top, new THREE.BoxGeometry(PALM.thick, PALM.long, PALM.wide), own.hull, 0, -0.5, 0);
  place(top, new THREE.BoxGeometry(PALM.back, PALM.long * 0.9, PALM.wide * 0.85), own.plate, -p * (PALM.thick / 2 + PALM.back / 2), -0.5, 0);
  place(top, new THREE.BoxGeometry(PALM.thick * 1.05, 0.2, PALM.wide * 0.8), own.plate, 0, -0.06, 0);
  place(top, new THREE.BoxGeometry(0.02, 0.05, PALM.wide * 0.96), own.dark, face, -0.78, 0, false);
  place(top, new THREE.BoxGeometry(0.02, 0.6, 0.05), own.dark, face, -0.5, 0, false);
  const rivets = [-0.38, 0.38].flatMap((z) => [-0.25, -0.65].map((y) => [face, y, z]));
  domes(top, own.rivet, rivets, 0.05, () => new THREE.Vector3(p, 0, 0), 2, 0.005);   // round heads of two bands, under the owner's feet
  const back = [-0.3, 0.3].map((z) => [-p * (PALM.thick / 2 + PALM.back), -0.5, z]);
  domes(top, own.stud, back, 0.06, () => new THREE.Vector3(-p, 0, 0), 1, 0.005);
  for (const { base, tip, a, b, r } of joints.fingers) digit(steel(base), steel(tip), a, b, r, own, ride);
  const [a, b, r] = THUMB;
  digit(steel(joints.thumb.base), steel(joints.thumb.tip), a, b, r, own, ride);
}

// One leg's steel: the thigh rod, the knee's axle and pointed fin, the shin prism with its raised
// rib and the ankle hoop, then the foot: a sole of round tread pads with the rocket ring, box
// body, stepped plates, a hub each side and the upright cylinder over the heel.
function leg(joints, own, ring, tread) {
  const hip = steel(joints.hip);
  const knee = steel(joints.knee);
  const ankle = steel(joints.ankle);
  rod(hip, ROD.thigh, THIGH + 0.2, own);
  place(knee, sideways(new THREE.CylinderGeometry(0.38, 0.38, 0.95, 12)), own.plate, 0, 0, 0);
  domes(knee, own.stud, [[0.48, 0, 0], [-0.48, 0, 0]], 0.1, (v) => new THREE.Vector3(Math.sign(v.x), 0, 0), 1, 0.005);
  place(knee, coffin(SHIN_PRISM), own.hull, 0, 0, 0);
  place(knee, coffin(SHIN_PRISM, { wide: 0.22, proud: SHIN_PRISM.rib / 2 + 0.01 }), own.plate, 0, 0, 0, false);
  const fin = new THREE.Shape();
  fin.moveTo(-0.34, 0.05);
  fin.lineTo(0.34, 0.05);
  fin.lineTo(0.2, -0.28);
  fin.lineTo(0, -SHIN_PRISM.fin);
  fin.lineTo(-0.2, -0.28);
  place(knee, new THREE.ExtrudeGeometry(fin, { depth: 0.14, bevelEnabled: false }).translate(0, 0, 0.54), own.plate, 0, 0, 0);
  place(knee, new THREE.CylinderGeometry(0.62, 0.62, 0.2, 12, 1, true), own.dark, 0, SHIN_PRISM.to - 0.1, 0, false);   // the ankle hoop
  // The foot: the sole a hand's breadth narrower than the box's pads reach, the pads the sole's
  // contact with the deck, the rocket ring's own material drawn over them.
  const high = FOOT.top - (FOOT.low + FOOT.sole);
  place(ankle, slab(FOOT.heel - 0.02, FOOT.toe + 0.02, FOOT.wide + 0.1, FOOT.low, FOOT.sole, 0.7), own.dark, 0, 0, 0);
  place(ankle, slab(FOOT.heel, FOOT.toe, FOOT.wide, FOOT.low + FOOT.sole, high, 0.7), own.hull, 0, 0, 0);
  place(ankle, slab(FOOT.heel + 0.3, FOOT.toe - 0.4, FOOT.wide * 0.78, FOOT.top, 0.08, 0.5), own.plate, 0, 0, 0);
  place(ankle, slab(FOOT.heel + 0.5, FOOT.toe - 1.0, FOOT.wide * 0.5, FOOT.top + 0.08, 0.07, 0.3), own.plate, 0, 0, 0);
  for (const [x, z, r] of TREAD) place(ankle, new THREE.CircleGeometry(r, r > 0.3 ? 14 : 8).rotateX(Math.PI / 2), tread, x, FOOT.low, z, false);
  const hole = ROCKET.r * 0.78;
  place(ankle, new THREE.RingGeometry(hole, ROCKET.r, 20).rotateX(Math.PI / 2), ring, ROCKET.at[0], FOOT.low, ROCKET.at[2], false);
  place(ankle, new THREE.CircleGeometry(hole, 20).rotateX(Math.PI / 2), own.throat, ROCKET.at[0], FOOT.low, ROCKET.at[2], false);
  // The ankle's housing: a tall box over the foot the hubs are set into, up past the ankle (24, 23).
  place(ankle, new THREE.BoxGeometry(FOOT.wide * 0.9, 0.95, 1.3), own.hull, 0, FOOT.top + 0.45, 0.05);
  for (const s of [-1, 1]) {
    const x = s * (FOOT.wide * 0.45 + 0.16);
    place(ankle, sideways(new THREE.CylinderGeometry(FOOT.hub, FOOT.hub, 0.32, 12)), own.plate, x, 0, 0);
    place(ankle, new THREE.CircleGeometry(FOOT.hub * 0.7, 12).rotateY(s * Math.PI / 2), own.dark, x + s * 0.165, 0, 0, false);
    domes(ankle, own.stud, [[x + s * 0.165, 0, 0]], 0.14, () => new THREE.Vector3(s, 0, 0), 1, 0.005);
  }
  place(ankle, new THREE.CylinderGeometry(0.27, 0.27, 0.9, 10), own.plate, 0, FOOT.top + 0.35, FOOT.heel + 0.3);
}

// The limbs, on each arm's shoulder, elbow, wrist and finger joints and each leg's hip, knee and
// ankle. `mats` as head.js has it. The rocket rings' material goes into b.rings, which pose.js
// makes glow with the burn; at rest it is the tread's dark steel (01, 22), orange only as it burns (38).
export function build(b, mats) {
  const ring = new THREE.MeshStandardMaterial({
    color: '#463A38', roughness: 0.6, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  b.rings.push(ring);
  const tread = new THREE.MeshStandardMaterial({ color: '#463A38', roughness: 0.95, metalness: 0.04, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  for (const [key] of SIDES) leg(b.legs[key], mats, ring, tread);
  for (const [key, side] of SIDES) {
    const joints = b.arms[key];
    const ride = side === SIDE[RIDE];
    const root = steel(joints.shoulder);
    place(root, new THREE.SphereGeometry(BALL, 8, 4), mats.round, 0, 0, 0);   // the ball the arm hangs from, inside the shell
    rod(root, ROD.upper, UPPER + 0.2, mats);
    const elbow = steel(joints.elbow);
    place(elbow, new THREE.SphereGeometry(0.3, 8, 3), mats.roundDark, 0, 0, 0);
    place(elbow, coffin(FOREARM), mats.hull, 0, 0, 0);
    const wrist = FOREARM.to - 0.07;
    place(elbow, new THREE.CylinderGeometry(FOREARM.wrist, FOREARM.wrist, 0.16, 12), mats.dark, 0, wrist, 0);
    const bolts = Array.from({ length: 4 }, (_, i) => {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      return [(FOREARM.wrist + 0.01) * Math.sin(a), wrist, (FOREARM.wrist + 0.01) * Math.cos(a)];
    });
    domes(elbow, ride ? mats.rivet : mats.stud, bolts, 0.06, outFromAxis(), 1, 0.005);
    hand(joints, mats, ride);
  }
}
