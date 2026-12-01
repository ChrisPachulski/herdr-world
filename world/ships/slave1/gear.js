// Exterior mechanisms. The skin and the mechanisms meet at the stations in plan.js.
import { THREE, canvasTex, glow, std } from '../../../storyboard/rig.js';
import { ground } from '../stock.js';
import { legs } from '../hullglb.js';
import { CHARGE_BAY, DOOR, ENGINES, RAMP, fuselage, zAt } from './plan.js';
import { ENGINE, bin, cube, hullSkins, lit, mesh, quad, unit } from './kit.js';

const TAU = Math.PI * 2;
const X = [1, 0, 0];
const Y = [0, 1, 0];
const BACK = [0, -1, 0];
const ENTRY = [0, 0, -1];
const O = [0, 0, 0];

const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const mul = (a, k) => a.map((v) => v * k);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const clamp = (k) => Math.max(0, Math.min(1, k));

function group(g, name, at = O) {
  const part = new THREE.Group();
  part.name = name;
  part.position.set(...at);
  g.add(part);
  return part;
}

function triangle(into, a, b, c, facing) {
  const corners = dot(cross(sub(b, a), sub(c, a)), facing) >= 0 ? [a, b, c] : [a, c, b];
  for (const p of corners) {
    into.position.push(...p);
    into.normal.push(...facing);
    into.uv.push(0, 0);
  }
}

function face(into, loop, normal) {
  for (let i = 1; i + 1 < loop.length; i += 1) triangle(into, loop[0], loop[i], loop[i + 1], normal);
}

function band(into, from, to, normals, endNormals = normals, closed = true) {
  for (let i = 0; i < from.length - (closed ? 0 : 1); i += 1) {
    const j = (i + 1) % from.length;
    const ns = [normals[i], normals[j], endNormals[j], endNormals[i]];
    quad(into, [from[i], from[j], to[j], to[i]], ns.reduce(add, O), undefined, ns);
  }
}

// A stepped radial section, running out along the solid's outer wall then in across its face.
function turn(into, origin, axis, profile, sides) {
  const w = unit(axis);
  const u = unit(cross(w, Math.abs(w[1]) > 0.9 ? X : Y));
  const v = cross(u, w);
  const rim = Array.from({ length: sides }, (_, i) => {
    const a = (i * TAU) / sides;
    return add(mul(u, Math.cos(a)), mul(v, Math.sin(a)));
  });
  const ring = (h, r) => rim.map((n) => add(add(origin, mul(w, h)), mul(n, r)));
  for (let i = 1; i < profile.length; i += 1) {
    const [h0, r0] = profile[i - 1];
    const [h1, r1] = profile[i];
    if (!r0 || !r1) {
      face(into, r0 ? ring(h0, r0) : ring(h1, r1), mul(w, r0 ? 1 : -1));
      continue;
    }
    const normals = rim.map((n) => unit(add(mul(n, h1 - h0), mul(w, r0 - r1))));
    band(into, ring(h0, r0), ring(h1, r1), normals);
  }
}

const steel = std('#7F7B70', { rough: 0.56, metal: 0.25, flat: false });
const cabinLens = lit('#FFE7C2');

///////////////
// Wing roots and tip mounts
///////////////

///////////////
// Landing legs
///////////////

///////////////
// Boarding assembly
///////////////

///////////////
// Aft engines and service fittings
///////////////

function plumes(g) {
  const haze = group(g, 'plumes');
  const z = zAt(ENGINES.slot.u);
  for (const x of [-1.63, -0.54, 0.54, 1.63]) glow(haze, ENGINE.bloom, 2.72, x, 0.085, z, 0.88);
  for (const s of [-1, 1]) {
    const x = s * ENGINES.nozzles.x;
    const nz = zAt(ENGINES.nozzles.u);
    glow(haze, '#FFD99A', 1.68, x, 0.14, nz, 0.48);
    glow(haze, ENGINE.bloom, 3.82, x, 0.085, nz, 0.72);
  }
  // Keep the bloom at its own throat and taper its opacity edge-on.
  const normal = new THREE.Vector3();
  const eye = new THREE.Vector3();
  const at = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  for (const sprite of haze.children) {
    const opacity = sprite.material.opacity;
    sprite.userData.size = sprite.scale.x;
    sprite.userData.opacity = opacity;
    sprite.scale.set(0, 0, 1);
    sprite.onBeforeRender = (_renderer, _scene, camera) => {
      camera.getWorldPosition(eye);
      sprite.getWorldPosition(at);
      haze.getWorldQuaternion(rotation);
      normal.set(...BACK).applyQuaternion(rotation);
      const k = clamp((eye.sub(at).normalize().dot(normal) + 0.33) / 1.33);
      sprite.material.opacity = (sprite.userData.lit ?? opacity) * k ** 0.58;
    };
  }
  haze.visible = false;
  return haze;
}

// Short, hot exhaust immediately below the emitters during the level lift.
function lowLiftExhaust(g) {
  const exhaust = group(g, 'low-lift-exhaust');
  const slot = glow(exhaust, '#FFD298', 1, 0, -0.28, zAt(ENGINES.slot.u), 0.95);
  slot.scale.set(7.0, 1.42, 1);
  for (const side of [-1, 1]) {
    const nozzle = glow(exhaust, '#FFCC92', 1, side * ENGINES.nozzles.x, -0.31, zAt(ENGINES.nozzles.u), 0.94);
    nozzle.scale.set(2.58, 1.56, 1);
    const spill = glow(exhaust, '#FFBD83', 1, side * 1.65, -0.19, zAt(15.9), 0.63);
    spill.scale.set(2.9, 0.7, 1);
    spill.userData.nearDeck = true;
  }
  for (const sprite of exhaust.children) {
    sprite.userData.opacity = sprite.material.opacity;
    sprite.userData.extent = sprite.scale.clone();
    sprite.scale.set(0, 0, 1);
  }
  exhaust.visible = false;
  return exhaust;
}

let pool;
function wash(g) {
  pool ??= canvasTex(128, 128, (pen, w, h) => {
    const fade = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    fade.addColorStop(0, 'rgba(255,255,255,0.84)');
    fade.addColorStop(0.35, 'rgba(255,255,255,0.42)');
    fade.addColorStop(0.72, 'rgba(255,255,255,0.08)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, w, h);
  });
  const patch = ground(g);
  patch.name = 'wash';
  const z = (zAt(ENGINES.slot.u) + zAt(ENGINES.nozzles.u)) / 2;
  for (const [wide, deep, opacity, y, shift] of [[9.3, 8, 1.0, 0.053, 0], [16, 14, 0.67, 0.047, 0], [9.5, 14.4, 0.81, 0.044, -7.4]]) {
    const plane = bin();
    const mid = z + shift;
    quad(plane, [[-wide / 2, y, mid - deep / 2], [wide / 2, y, mid - deep / 2], [wide / 2, y, mid + deep / 2], [-wide / 2, y, mid + deep / 2]], Y);
    const material = new THREE.MeshBasicMaterial({ color: ENGINE.wash, map: pool, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
    mesh(patch, plane, material, 'exhaust-wash');
  }
  for (const x of [-2.1, 0, 2.1]) {
    const haze = glow(patch, '#FFB475', 1, x, 0.37, z, 0.27);
    haze.scale.set(7.5, 0.72, 1);
  }
  for (const x of [-2.15, 2.15]) {
    const haze = glow(patch, '#FFC98D', 1, x, 0.36, -3.4, 0.31);
    haze.scale.set(4.4, 0.57, 1);
  }
  patch.visible = false;
  return patch;
}

///////////////
// Flank magazine
///////////////

///////////////
// The model's moving parts
///////////////

// Where each landing leg folds into the hull (measures.py LEGS 'into').
const LEG_POCKETS = {
  leg_fore_port: [3.14, 0.99, 1.68],
  leg_fore_starboard: [-3.14, 0.99, 1.68],
  leg_aft_port: [2.55, 0.87, -3.34],
  leg_aft_starboard: [-2.55, 0.87, -3.34],
};

// The ramp hangs on a hinge at the doorway's sill (flight.js stow turns the hinge absolutely).
// The model's ramp lies down at rest, so the hinge holds it turned back up by the same angle.
function rampHinge(g, nodes) {
  const plate = group(g, 'ramp-hinge', RAMP.hinge);
  plate.rotation.x = -RAMP.down;
  const model = nodes.ramp;
  plate.add(model);
  model.position.set(0, 0, 0);
  // Laid flat in the hinge's frame, each mesh with its own copy of the model's shape, so its
  // bounds stay tight as the hinge turns.
  const flat = new THREE.Matrix4().makeRotationX(RAMP.down);
  model.traverse((part) => {
    if (part.isMesh) part.geometry = part.geometry.clone().applyMatrix4(flat);
  });
  nodes.ramp_fittings.name = 'ramp-lamps';          // the tread fittings and lenses, hidden when stowed
  return plate;
}

// The passage seen through the open door: floor, ceiling, back wall and the lit recesses.
function vestibule(g, skins) {
  const { sill, high, z } = DOOR;
  const walls = bin();
  const ceiling = bin();
  const threshold = bin();
  cube(walls, [0, sill + high / 2, z + 3.7], [1.8, high, 0.08], ['+w']);
  cube(walls, [0, sill - 0.035, z + 1.85], [1.8, 0.07, 3.7], ['-v']);
  quad(ceiling, [[-0.91, sill + high + 0.025, z - 0.42], [0.91, sill + high + 0.025, z - 0.42],
    [0.91, sill + high, z + 0.1], [-0.91, sill + high, z + 0.1]], BACK);
  quad(ceiling, [[-0.91, sill + high, z + 0.1], [0.91, sill + high, z + 0.1],
    [0.91, sill + high - 0.12, z + 3.69], [-0.91, sill + high - 0.12, z + 3.69]], BACK);
  for (const depth of [0.7, 1.52, 2.65]) {
    const far = depth >= 2;
    for (let i = 0; i < 6; i += 1) {
      const a = i * Math.PI / 6;
      const b = (i + 1) * Math.PI / 6;
      const lip = (k, r) => [r * Math.cos(k), sill + high - 0.42 + r * 0.39 * Math.sin(k), z + depth];
      quad(walls, [lip(a, 0.87), lip(b, 0.87), lip(b, 0.73), lip(a, 0.73)], ENTRY);
    }
    cube(threshold, [0, sill + high - 0.22, z + depth - 0.075], [far ? 0.27 : 0.38, 0.045, 0.10], ['+v']);
  }
  const passage = group(g, 'boarding-passage');
  mesh(passage, threshold, cabinLens, 'boarding-recess-lights');
  mesh(passage, ceiling, skins.dark, 'boarding-passage-ceiling');
  mesh(passage, walls, skins.back, 'boarding-machinery-recess');
}

// The charge bay's cover is the model's, on its hinge line along z; the loose charge staged for
// the inside-out view (38) is built here and shown only when the bay is open.
function magazine(g, nodes, skins) {
  const hinge = nodes.charge_cover;
  hinge.traverse((child) => {
    if (child.isMesh && child.material === skins.cover) child.name = 'charge-bay-cover';
  });
  const { u, y } = CHARGE_BAY;
  const taper = (fuselage(u - 0.05).half - fuselage(u + 0.05).half) / 0.1;
  const bay = group(g, 'charge-bay', [fuselage(u).half + 0.013, y, zAt(u)]);
  bay.rotation.y = Math.atan(taper);
  const sample = group(bay, 'charge-bay-staged-drum', [0.88, 0, 0.03]);
  const casing = bin();
  const strips = bin();
  const base = [0, 0.32, -0.31];
  const axis = unit([0.31, -0.65, 0.62]);
  turn(casing, base, axis, [[0, 0], [0, 0.13], [0.29, 0.13], [0.33, 0.17], [0.61, 0.17], [0.67, 0.13], [0.94, 0.13], [0.94, 0]], 6);
  for (const l of [0.06, 0.18, 0.72, 0.84]) {
    turn(strips, base, axis, [[l, 0.137], [l + 0.044, 0.137]], 6);
  }
  mesh(sample, casing, steel, 'charge-staged-casing');
  mesh(sample, strips, cabinLens, 'charge-staged-lenses');
  sample.visible = false;

  const poseChargeBay = (p, staged = false) => {
    const k = clamp(p);
    hinge.rotation.z = k * 1.87;
    sample.visible = staged && k > 0.9;
  };
  poseChargeBay(0);
  return { chargeCover: hinge, poseChargeBay };
}

// The flame is the model's emitter faces, one mesh whose colour flight.js burn() runs.
function emitters(nodes) {
  const node = nodes.flame;
  return node.isMesh ? node : node.getObjectByProperty('isMesh', true);
}

export function build(g, _m, skin = {}) {
  const { made } = skin;
  const skins = skin.skins ?? hullSkins(skin.livery ?? g.userData.livery);
  const { nodes } = made;
  g.userData.wings = [nodes.wing_starboard, nodes.wing_port];
  for (const leg of Object.values(legs(made, LEG_POCKETS))) g.add(leg);  // afloat() folds the legs it finds among g's children
  vestibule(g, skins);
  return {
    ramp: rampHinge(g, nodes),
    door: nodes.door,
    flame: emitters(nodes),
    plumes: plumes(g),
    lowLiftExhaust: lowLiftExhaust(g),
    wash: wash(g),
    ...magazine(g, nodes, skins),
  };
}
