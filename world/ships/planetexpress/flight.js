// The toothed launch cradle and blast deflector stay on the berth (42). The sortie drives the
// airframe about the same pivot that the saddles follow. Return flight sets down level.
import { THREE, box, cyl, sign } from '../../../storyboard/rig.js';
import { between, ground } from '../stock.js';
import { CRADLE, PAD } from './plan.js';
import { LANDING, batch, cel, lit } from './kit.js';
import { doors, engine, setTopHatch } from './hull.js';
import { create } from './darkmatter.js';

const STEPS = 12;
const LEAD = 4;
const PIVOT = new THREE.Vector3(...CRADLE.pivot);
const AXIS = new THREE.Vector3(1, 0, 0);
const ANGLE = CRADLE.pitch / STEPS;

function onTrack(x, a, r = CRADLE.radius) {
  return [x, PIVOT.y + r * Math.sin(a), PIVOT.z + r * Math.cos(a)];
}

function track(parent, x, material) {
  const points = [];
  let prior = null;
  for (let i = -LEAD * 2; i <= STEPS * 2; i += 1) {
    const a = CRADLE.contact + i * ANGLE / 2;
    const crest = CRADLE.radius + (i % 2 === 0 ? 0.07 : -0.07);
    const root = CRADLE.radius - 0.29;
    const strip = [onTrack(x - 0.12, a, root), onTrack(x + 0.12, a, root), onTrack(x + 0.12, a, crest), onTrack(x - 0.12, a, crest)];
    if (prior) for (let j = 0; j < strip.length; j += 1) {
      const k = (j + 1) % strip.length;
      points.push(...prior[j], ...prior[k], ...strip[k], ...prior[j], ...strip[k], ...strip[j]);
    }
    prior = strip;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

function deflector(parent, metal) {
  const { at, wide, deep, tilt } = CRADLE.deflector;
  const slab = box(parent, wide, 0.2, deep, metal, ...at, false);
  slab.rotation.x = tilt;
  box(parent, wide * 0.82, 0.33, deep * 0.68, metal, 0, 0.165, at[2] + 0.16, false);
  const grille = sign(parent, wide - 0.10, deep - 0.10, (pen, w, h) => {
    pen.fillStyle = '#667573';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#20282B';
    for (let row = 0; row < 8; row += 1) for (let col = 0; col < 12; col += 1) {
      pen.fillRect(w * (0.07 + col * 0.073), h * (0.08 + row * 0.11), w * 0.055, h * 0.072);
    }
  }, { x: at[0], y: at[1] + 0.104 * Math.cos(tilt), z: at[2] + 0.104 * Math.sin(tilt), rx: -Math.PI / 2 + tilt, ppm: 64 });
  grille.name = 'pe-blast-grate';
}

function groundRig(g) {
  const base = ground(g);
  base.name = 'pe-launch-cradle';
  const rail = cel(LANDING.cradle, { floor: 0.35, side: THREE.DoubleSide });
  const bearing = cel(LANDING.bearing, { floor: 0.3 });
  const tracks = [];
  const saddles = [];
  const safety = cel('#C7A942', { floor: 0.4 });
  for (const x of CRADLE.tracks) {
    const start = onTrack(x, CRADLE.contact - LEAD * ANGLE);
    box(base, 0.48, 0.18, 1.8, bearing, x, 0.09, start[2] - 0.65, false);
    tracks.push(track(base, x, rail));
    // Both shoes follow the rail in the belly's own pitch frame. The broad top bears
    // against the shell and the yellow witness stripe stays visible from the side.
    const saddle = new THREE.Group();
    saddle.name = 'pe-cradle-shoe';
    base.add(saddle);
    box(saddle, 0.5, 0.30, 0.76, bearing, x, 0, 0, false);
    box(saddle, 0.66, 0.12, 0.95, rail, x, 0.18, 0, false);
    box(saddle, 0.69, 0.065, 0.98, safety, x, 0.259, 0, false);
    box(saddle, 0.78, 0.16, 1.02, bearing, x, 0.37, 0, false);
    saddles.push(saddle);
  }
  deflector(base, bearing);

  const fixtures = batch();
  const red = lit('#D73F50');
  const deck = cel('#343336', { floor: 0.35 });
  for (const x of [-2.0, 2.0]) for (const z of [-8.6, -3.8]) {
    fixtures.add(new THREE.BoxGeometry(0.26, 0.10, 0.26), deck, x, 0.05, z);
    fixtures.add(new THREE.BoxGeometry(0.16, 0.08, 0.16), red, x, 0.13, z);
  }
  for (const x of [-1.6, 1.6]) {
    const tank = cyl(base, 0.21, 0.25, 0.9, bearing, x, 0.45, -5.2, 8, false);
    tank.name = 'pe-launch-tank';
    cyl(base, 0.254, 0.254, 0.14, safety, x, 0.53, -5.2, 8, false);
  }
  fixtures.done(base);
  return { base, tracks, saddles };
}

function cradleAt(rig, progress) {
  const sections = 2 * (LEAD + Math.round(STEPS * progress));
  const a = CRADLE.contact + CRADLE.pitch * progress;
  rig.tracks.forEach((trackMesh) => trackMesh.geometry.setDrawRange(0, sections * 24));
  rig.saddles.forEach((saddle) => {
    saddle.position.set(...onTrack(0, a));
    saddle.rotation.x = -a;
  });
}

function pitchAt(parts, pitch) {
  parts.frame.quaternion.setFromAxisAngle(AXIS, -pitch);
  parts.frame.position.copy(PIVOT).sub(parts.turnOffset.copy(PIVOT).applyQuaternion(parts.frame.quaternion));
}

function stow(parts, up) {
  const fold = between(up, 0, 1);
  for (const [gear, mount] of parts.mounts) {
    gear.visible = fold < 0.97;
    gear.scale.setScalar(Math.max(0.001, 1 - fold));
    gear.rotation.x = -0.52 * fold;                 // the stair and the ski under it, as one
    gear.position.copy(mount).sub(parts.turnOffset.copy(mount).multiplyScalar(1 - fold).applyQuaternion(gear.quaternion));
  }
  // The foot pads draw straight up into the fins' heels, their tops where they were.
  parts.feet.visible = fold < 0.97;
  parts.feet.scale.y = Math.max(0.001, 1 - fold);
  parts.feet.position.y = PAD.top * fold;
  const shut = between(up, 0.68, 1);
  for (const leaf of parts.leaves) {
    leaf.rotation.z = -leaf.userData.side * Math.PI / 2 * (1 - shut);
    leaf.visible = shut > 0;                        // folded, its curve would stand through the shaft's wall
  }
  parts.lining.visible = shut < 1;                  // its walls end lower than the leaves over it
  parts.well.material.opacity = 0.3 * (1 - shut);
}

export function buildLaunch(g, parts) {
  parts.rig = groundRig(g);
  parts.turnOffset = new THREE.Vector3();
  parts.mounts = parts.gear.map((group) => [group, new THREE.Vector3(...group.userData.gear.into)]);
  parts.poseGear = (up) => {
    if (parts.sortie) {
      stow(parts, up);
      return;
    }
    // The registry also poses standalone displays. Partial gear shows the launch pose.
    const preview = up > 0 && up < 1;
    const support = preview ? between(up, 0.13, 0.4) * (1 - between(up, 0.68, 0.96)) : 0;
    stow(parts, preview ? between(up, 0.02, 0.38) : up);
    setTopHatch(parts, 1 - between(up, 0, 0.12));
    cradleAt(parts.rig, support);
    pitchAt(parts, CRADLE.pitch * support);
    engine(parts, { phase: up >= 1 ? 'orbit' : preview ? 'lift' : 'docked', flight: between(up, 0.2, 0.45) });
  };
  parts.poseGear(0);
  return parts;
}

function hangar(parts, _power, { state, progress = 0 }) {
  parts.sortie = state !== 'away' && state !== 'docked';
  let pitch = 0;
  let support = 0;
  let burn = { phase: 'docked' };
  if (state === 'winding') {
    const fold = between(progress, 0.025, 0.32);
    stow(parts, fold);
    doors(0, parts);
    support = between(progress, 0.33, 0.82);
    pitch = CRADLE.pitch * support;
    burn = { phase: 'lift', flight: between(progress, 0.67, 0.96) };
  } else if (state === 'lifting') {
    stow(parts, 1);
    support = 1 - between(progress, 0, 0.6);
    pitch = CRADLE.pitch * (1 - between(progress, 0.22, 0.94));
    burn = { phase: 'lift', flight: 1 };
  } else if (state === 'landing') {
    burn = { phase: 'land', flight: 0.38 * (1 - progress) };
  } else if (parts.sortie) {
    burn = { phase: state === 'charging' || state === 'jumping' ? 'drop' : 'orbit' };
  }
  cradleAt(parts.rig, support);
  pitchAt(parts, pitch);
  setTopHatch(parts, state === 'docked' ? 1 : state === 'winding' ? 1 - between(progress, 0.03, 0.25) : 0);
  // The common spool-up hops above the berth. The cradle carries the hull until lift starts.
  const craft = parts.frame.parent.parent;
  if (state === 'winding' && parts.rig.base.parent === craft.parent) {
    parts.frame.position.y += parts.rig.base.position.y - craft.position.y;
  }
  engine(parts, burn);
}

export const FLIGHT = {
  view: 'windows',
  create,
  dip: 0.08,
  hangar,
  watchBurn: 'stern',
};
