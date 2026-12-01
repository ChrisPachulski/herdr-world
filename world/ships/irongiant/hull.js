// The Iron Giant himself, at his true size, 50 ft to the crown, put together from the files that
// build him: the skeleton he hangs on (skeleton.js), his head and neck (head.js), his body from
// the collar to the hips (torso.js), his arms, hands, legs and feet (limbs.js), the rockets'
// flame and steam (pose.js, effects) and, beside him on his left, the corner of Dean's scrapyard
// he eats from (scrap.js, heap). pose.js turns his joints; this file builds him, keeps each part
// to its share of the triangles (plan.js, HULL_BUDGET), welds each joint's steel into a few
// meshes, inks the edges of his plates, and keeps track of the Giants built for a berth.
import { THREE, canvasTex, glow } from '../../../storyboard/rig.js';
import { materials, ink, PAL } from './kit.js';
import { skeleton, steel } from './skeleton.js';
import { pose, rest, effects } from './pose.js';
import { facingGlow } from './head.js';
import { heap } from './scrap.js';
import { read, hull } from '../hullglb.js';

// His steel as Blender models it (blender/, measures.py): a node for every joint pose.js turns,
// each on that joint's rest position, so its meshes hang on the joint with no offset.
const BYTES = await read(new URL('./hull.glb', import.meta.url));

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

// The joint each node of the model hangs on.
function jointOf(b, name) {
  const fixed = { pelvis: b.pelvis, waist: b.waist, neck: b.neck, head: b.head, jaw: b.jaw };
  if (fixed[name]) return fixed[name];
  const [part, end, tip] = name.split('_');
  const key = { r: 'right', l: 'left' }[end];
  if (!key) return null;
  const arm = b.arms[key];
  const legs = b.legs[key];
  if (part === 'cap') return arm.cap;
  if (part === 'arm') return arm.shoulder;
  if (part === 'fore') return arm.elbow;
  if (part === 'hand') return arm.wrist;
  if (part === 'thigh') return legs.hip;
  if (part === 'shin') return legs.knee;
  if (part === 'foot') return legs.ankle;
  const digit = part === 'thumb' ? arm.thumb : /^f[0-2]$/.test(part) ? arm.fingers[Number(part[1])] : null;
  if (!digit) return null;
  return tip === 'tip' ? digit.tip : digit.base;
}

// His paint by his own palette, warm and matte, described afresh for each Giant so no two share a
// material: pose.js lights each Giant's steel on its own.
function paints(m, own) {
  const of = (material, kind, wear) => ({ color: '#' + material.color.getHexString(), rough: material.roughness, metal: material.metalness, kind, wear });
  const hull = of(m.hull, 'paint', 'clean');
  return {
    hull,
    dome: hull,                                     // the head's dome skin, his steel: its own mesh so the dent can be found in it
    plate: of(m.plate, 'paint', 'clean'),
    dark: { color: '#' + m.dark.color.getHexString(), kind: 'dark' },
    seam: { color: '#2F2826', kind: 'dark' },
    rivet: { color: PAL.rivet, rough: 0.9, metal: 0.04, kind: 'paint' },
    bare: { color: '#' + m.hull.color.getHexString(), rough: 0.7, metal: 0.04, kind: 'paint', wear: 'clean' },
    lid: { color: PAL.lid, rough: 0.9, metal: 0.04, kind: 'paint' },
    s_red: { color: PAL.sRed, rough: 0.85, metal: 0.04, kind: 'paint', wear: 'clean' },
    s_ring: { color: PAL.sRing, rough: 0.9, metal: 0.04, kind: 'paint' },
    ring: { color: '#463A38', rough: 0.6, metal: 0.1, kind: 'paint', wear: 'none' },
    throat: { color: '#140F0E', kind: 'dark' },
    lamp_eye: own.eye,
    other: of(m.plate, 'paint', 'clean'),
  };
}

const SHUT = 1.45;                                  // how far a shutter turns shut from open, in radians
const LOOK = 0.51;                                  // each eye socket faces this far out from straight ahead
const HALO = 0.26;                                  // the glow before each eye, across, in metres: inside the dark socket ring
const RIM = new THREE.Color('#C9B8E8');             // the lamp's lavender edge (13), as head.js's lamps had

// An eye's lamp disc from the model, white hot at its core and falling off to lavender at its
// rim, in vertex colours the lamp's material multiplies (in place of the baked shade).
function rimmed(shape) {
  if (shape.userData.rimmed) return;
  shape.userData.rimmed = true;
  shape.computeBoundingBox();
  const centre = shape.boundingBox.getCenter(new THREE.Vector3());
  const at = shape.attributes.position;
  const v = new THREE.Vector3();
  let r = 0;
  for (let i = 0; i < at.count; i += 1) r = Math.max(r, v.fromBufferAttribute(at, i).distanceTo(centre));
  const colour = [];
  const c = new THREE.Color();
  for (let i = 0; i < at.count; i += 1) {
    const k = r ? v.fromBufferAttribute(at, i).distanceTo(centre) / r : 0;
    c.setRGB(1, 1, 1).lerp(RIM, k * k);
    colour.push(c.r, c.g, c.b);
  }
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
}

// The model's steel hung on b's joints, with the eyes' lamps, halos and shutters, the S, the
// breathing chest and the rockets' rings found among its meshes.
function model(b, m, own) {
  const table = paints(m, own);
  const asked = [];
  const reading = new Proxy(table, { get: (t, k) => (k !== 'other' && asked.push(k), t[k]) });
  const made = hull(new THREE.Group(), BYTES, reading);
  let at = 0;
  made.root.traverse((child) => {
    if (child.isMesh) child.userData.paint = asked[at++];
  });
  b.chest = new THREE.Group();
  b.chest.name = 'ig-chest';
  steel(b.waist).add(b.chest);
  const lids = { right: [], left: [] };
  const lamps = [];
  // A finger's last joint is a node of one mesh, read as that mesh, inside its first joint's node:
  // it hangs on the tip joint, on that joint's pivot, so it bends there.
  const tip = (c) => c.isMesh && /_tip$/.test(c.name) && made.nodes[c.name] === c;
  for (const [name, node] of Object.entries(made.nodes)) {
    if (name === 'chest') continue;
    if (node.isMesh && !tip(node)) continue;
    const joint = jointOf(b, name);
    if (!joint) continue;
    if (node.isMesh) {
      node.position.set(0, 0, 0);
      steel(joint).add(node);
      continue;
    }
    for (const mesh of node.children.filter((c) => c.isMesh && !/^lid_/.test(c.name) && !tip(c))) steel(joint).add(mesh);
  }
  for (const mesh of made.nodes.chest.children.filter((c) => c.isMesh)) b.chest.add(mesh);
  const shell = steel(b.head);
  for (const side of ['r', 'l']) {
    for (const edge of ['top', 'low']) {
      const lid = made.nodes['lid_' + side + '_' + edge];
      if (!lid) continue;
      shell.add(lid);
      lids[side === 'r' ? 'right' : 'left'].push([lid, edge === 'top' ? 1 : -1]);
    }
  }
  const rings = new Set();
  b.root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const paint = mesh.userData.paint;
    if (paint === 'ring') rings.add(mesh.material);
    if (paint === 's_red') mesh.name = 'ig-s-mark';
    if (paint === 's_ring') mesh.name = 'ig-s-ring';
    if (paint === 'lamp_eye') lamps.push(mesh);
  });
  // The dome: the head's skin in its own paint, without the walls of the sockets and slots cut in it.
  const crown = shell.children.find((c) => c.isMesh && c.userData.paint === 'dome');
  if (crown) crown.name = 'ig-crown';
  for (const ring of rings) b.rings.push(ring);
  // The eyes: the model's lamp discs, painted white (pose tints them) without the baked shade, and a
  // halo in front of each that fades as it turns away.
  own.eye.vertexColors = true;
  for (const lamp of lamps) rimmed(lamp.geometry);
  b.eyes.push(own.eye);
  const centre = new THREE.Vector3();
  for (const [key, side] of [['right', -1], ['left', 1]]) {
    const lamp = lamps.find((mesh) => {
      mesh.geometry.computeBoundingBox();
      return Math.sign(mesh.geometry.boundingBox.getCenter(centre).x + mesh.position.x) === side;
    }) ?? lamps[0];
    const face = new THREE.Group();
    if (lamp) {
      lamp.geometry.boundingBox.getCenter(centre);
      face.position.copy(centre).applyMatrix4(lamp.matrix);
    }
    face.rotation.y = side * LOOK;
    shell.add(face);
    const halo = glow(face, PAL.halo, HALO, 0, 0, 0.04, 0.6);
    facingGlow(halo);
    b.lamps.push(halo);
    // The shutters, open at rest, each turning shut about the socket's own across axis.
    const across = new THREE.Vector3(Math.cos(LOOK), 0, -side * Math.sin(LOOK));
    const pair = new THREE.Group();
    pair.userData.close = (k) => {
      for (const [lid, sign] of lids[key]) lid.quaternion.setFromAxisAngle(across, sign * k * SHUT);
    };
    pair.userData.close(0);
    b.lids.push(pair);
  }
  return made;
}

// The film's ink lines (kit.js ink) along the hard edges of his painted plates, a joint at a
// time: the model's hairline seams do not read past 10 m, the ink does. Lines, not triangles.
const INKED = new Set(['hull', 'dome', 'plate', 'bare']);
function inked(b) {
  const groups = new Set();
  b.root.traverse((child) => {
    if (child.userData.steel) groups.add(child.userData.steel);
  });
  if (b.chest) groups.add(b.chest);
  for (const group of groups) ink(group, 28, (mesh) => INKED.has(mesh.userData.paint));
}

// The Giant. `o.yard: false` leaves out the scrap heap, for the burn, which has no berth in it and
// poses its own Giant (flight.js).
export function build(g, m, o = {}) {
  const b = skeleton(g);
  if (o.yard !== false) {
    b.of = ridden;
    BUILT.add(b);
  }
  // His steel is the model, painted by his own palette; the rest of his materials (kit.js) go to
  // the heap.
  const own = materials();
  const mats = { ...own, hull: m.hull, plate: m.plate, dark: m.dark, accent: m.accent };

  // Each part, counted.
  const part = (name, make) => {
    const before = triangles(g);
    make();
    b.spent[name] = triangles(g) - before;
  };
  part('model', () => {
    model(b, m, own);
    inked(b);
  });
  const lit = new Set();
  b.root.traverse((mesh) => {
    if (mesh.isMesh && mesh.material.isMeshStandardMaterial) lit.add(mesh.material);
  });
  b.steel.push(...lit, own.rust, own.rust2, own.faded, own.red, own.drum, own.cream, own.tyre);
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

  g.updateMatrixWorld(true);
  if (b.chest) b.chest.userData.depth ??= b.chest.scale.z;
  rest(b);
  return b;
}
