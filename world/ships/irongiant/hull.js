// The Iron Giant himself, at his true size, 50 ft to the crown, put together from the files that
// build him: the skeleton he hangs on (skeleton.js), his head and neck (head.js), his body from
// the collar to the hips (torso.js), his arms, hands, legs and feet (limbs.js), the rockets'
// flame and steam (pose.js, effects) and, beside him on his left, the corner of Dean's scrapyard
// he eats from (scrap.js, heap). pose.js turns his joints; this file builds him, keeps each part
// to its share of the triangles (plan.js, HULL_BUDGET), welds each joint's steel into a few
// meshes, inks the edges of his plates, and keeps track of the Giants built for a berth.
import { THREE, canvasTex } from '../../../storyboard/rig.js';
import { materials, ink } from './kit.js';
import { skeleton, steel, weld } from './skeleton.js';
import { pose, rest, effects } from './pose.js';
import * as head from './head.js';
import * as torso from './torso.js';
import * as limbs from './limbs.js';
import { heap } from './scrap.js';

export { jointAt, frameOf, inShip, palmTop, shoulderTop, reachOf, handFrame } from './skeleton.js';
export { pose, rest, blinkAt, glanceAt } from './pose.js';
export { DENT, dentAt, JAW_EDGE } from './head.js';

// A bare skeleton, nothing drawn on it, standing at rest, for working out where his joints fall
// in a pose.
export function joints(root = new THREE.Group()) {
  const b = skeleton(root);
  rest(b);
  return b;
}

// The sky his steel takes a soft light from away from the hangar (pose, space): a grey-blue dome
// overhead fading to near black below, as three.js looks up a picture all round.
function skyRound(pen, w, h) {
  const sky = pen.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#A9B3C4');
  sky.addColorStop(0.45, '#5A6270');
  sky.addColorStop(0.6, '#2A2E36');
  sky.addColorStop(1, '#0C0D10');
  pen.fillStyle = sky;
  pen.fillRect(0, 0, w, h);
}
let sky = null;
function skyLight() {
  if (!sky) {
    sky = canvasTex(64, 32, skyRound);
    sky.mapping = THREE.EquirectangularReflectionMapping;
  }
  return sky;
}

// Every Giant built for a berth, so the one drawn at the planet is posed and lit with the one in
// the hangar: world/voyage.js builds the ship afresh for the system it flies to, and the cabin
// hands idle only the hangar's. A Giant built while the owner rides one (`riding`) is built for
// that one: the one drawn at the planet. Any other Giant, on another berth or anywhere else, is
// left alone.
const BUILT = new Set();
let ridden = null;

// The Giant the owner is aboard, as idle poses it each picture; null once they leave.
export function riding(b) {
  ridden = b ?? null;
}

// The Giants built for `b` while the owner rode it that are drawn now in a scene other than its
// own, such as the one at the planet. One no longer in any scene has been thrown away and is
// forgotten.
export function elsewhere(b) {
  const sceneOf = (object) => {
    let top = object;
    while (top.parent) top = top.parent;
    return top.isScene ? top : null;
  };
  const home = sceneOf(b.root);
  const found = [];
  for (const other of BUILT) {
    if (other === b) continue;
    const scene = sceneOf(other.root);
    if (!scene) BUILT.delete(other);
    else if (other.of === b && scene !== home) found.push(other);
  }
  return found;
}

// The triangles under a group.
function triangles(root) {
  let count = 0;
  root.traverse((child) => {
    if (child.isMesh) count += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
  });
  return Math.round(count);
}

// Every joint his steel hangs on.
function jointsOf(b) {
  const list = [b.pelvis, b.waist, b.neck, b.head, b.jaw];
  for (const key of ['right', 'left']) {
    const arm = b.arms[key];
    list.push(arm.shoulder, arm.cap, arm.elbow, arm.wrist, arm.thumb.base, arm.thumb.tip, ...arm.fingers.flatMap((f) => [f.base, f.tip]));
    const legs = b.legs[key];
    list.push(legs.hip, legs.knee, legs.ankle);
  }
  return list;
}

// The Giant. `o.yard: false` leaves out the scrap heap, for the burn, which has no berth in it and
// poses its own Giant (flight.js).
export function build(g, m, o = {}) {
  const b = skeleton(g);
  if (o.yard !== false) {
    b.of = ridden;
    BUILT.add(b);
  }
  // The paint (m.hull, m.plate, m.dark: flat, for his plates, and inked along their edges) and the
  // rest of his materials (kit.js), handed to every part as one set.
  const own = materials();
  m.hull.userData.ink = true;
  m.plate.userData.ink = true;
  const mats = { ...own, hull: m.hull, plate: m.plate, dark: m.dark, accent: m.accent };
  b.steel.push(m.hull, m.plate, m.dark, own.round, own.roundPlate, own.roundDark, own.rivet, own.stud, own.pip, own.lid, own.steel, own.seam, own.sRed, own.sRing, own.rust, own.rust2, own.faded, own.red, own.drum, own.cream, own.tyre);

  // Each part, counted.
  const part = (name, make) => {
    const before = triangles(g);
    make();
    b.spent[name] = triangles(g) - before;
  };
  part('head', () => head.build(b, mats));
  part('torso', () => torso.build(b, mats));
  part('limbs', () => limbs.build(b, mats));
  part('effects', () => effects(g, b));
  if (o.yard !== false) part('scrap', () => heap(g, b, mats));

  // Only a Giant drawn away from the hangar, the burn's and the one at the planet, takes the sky's
  // light; one on a berth is spared the cost of it.
  if (o.yard === false || b.of) {
    for (const metal of b.steel) {
      metal.envMap = skyLight();
      metal.envMapIntensity = 0;
    }
  }

  // Each joint's steel as a few meshes, the steel not yet rebuilt brought in from its own units,
  // and the ink along the edges of his plates.
  g.updateMatrixWorld(true);
  for (const joint of jointsOf(b)) {
    const group = steel(joint);
    weld(group, new Set([b.chest]));
    ink(group, 28, (mesh) => mesh.material.userData.ink);
  }
  if (b.chest) b.chest.userData.depth ??= b.chest.scale.z;
  rest(b);
  return b;
}
