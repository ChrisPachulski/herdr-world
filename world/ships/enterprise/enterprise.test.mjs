import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { THREE } from '../../../storyboard/rig.js';
import { missedJoins } from '../testkit.mjs';
import enterprise from '../enterprise.js';
import { circuitBeams, roomBeams } from './boarding.js';
import { BRIDGE, ENGINEERING, SHUTTLEBAY, SICKBAY, toShip } from './plan.js';
import { idle as bridgeIdle } from './bridge.js';
import { slideDoors } from './turbolift.js';
import { wear } from '../../../storyboard/shipkit.js';
import { standAt, within } from '../../floorplan.js';
import { roundedBox, smoothed } from './kit.js';

// The panels are drawn on canvases. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

test('Enterprise room thresholds join in both directions', () => {
  const plan = enterprise.interior.plan;
  const joins = plan.doorways.map(({ id, at: [x, y, z], facing }) => {
    const dx = 0.24 * Math.sin(facing);
    const dz = 0.24 * Math.cos(facing);
    return [id, plan, y, [x + dx, z + dz], [x - dx, z - dz]];
  });
  assert.deepEqual(missedJoins(joins), []);
});

test('Enterprise exam and ward have a continuous approach to the biobeds', () => {
  const { Y, WARD, at } = SICKBAY;
  const plan = enterprise.interior.plan;
  const joins = [-2.7, -1.6, -0.1].map((v) => [
    `ward aisle at ${v}`, plan, Y, at(WARD[1] - 0.48, v), at(WARD[1] + 0.48, v),
  ]);
  assert.deepEqual(missedJoins(joins), []);
});

test('Enterprise shuttle approach and engineering stairs join their walkable decks', () => {
  const plan = enterprise.interior.plan;
  const { stern: { at: [, deck, sill] } } = SHUTTLEBAY;
  const { Y, PLANT: { stair } } = ENGINEERING;
  const pitch = (stair.z[1] - stair.z[0]) / stair.steps;
  const joins = Array.from({ length: stair.steps + 1 }, (_, i) => {
    const z = stair.z[0] + pitch * i;
    return [`engineering stair ${i}`, plan, Y + 0.2 * i, [stair.x, z - 0.08], [stair.x, z + 0.08]];
  });
  assert.deepEqual(missedJoins([
    ['shuttle aperture', plan, deck, [0, sill - 0.24], [0, sill + 0.45]],
    ...joins,
  ]), []);
});

test('Enterprise beam uses separate pad envelopes and clears them on completion', () => {
  const room = { transporter: { setBeam: (energy) => { room.energy = energy; } } };
  const beam = enterprise.interior.beam;
  const pose = beam.frame(0.65, { room, where: 'room', leaving: false });
  assert.equal(room.energy.length, 6);
  assert.ok(room.energy[0] > 0.7);
  assert.ok(room.energy.slice(1).every((energy) => energy === 0));
  assert.equal(pose.tint, '#DCEFFF');
  beam.frame(1, { room, where: 'room', leaving: false, done: true });
  assert.ok(room.energy.every((energy) => energy === 0));
});

test('Enterprise pad diagnostics light two different columns together', () => {
  const zone = new THREE.Group();
  const own = { setBeam: roomBeams(zone), test: 0.38 / 7.4 };
  const bank = zone.getObjectByName('enterprise-transporter-beams');
  circuitBeams(2, own);
  const ramp = bank.children.filter((pad) => pad.userData.energy >= 0.23);
  assert.equal(ramp.length, 2);
  assert.ok(ramp.every((pad) => pad.userData.energy < 0.55));
  own.test = 1.24 / 7.4;
  circuitBeams(2.4, own);
  const active = bank.children.filter((pad) => pad.userData.energy > 0.7);
  assert.equal(active.length, 2);
  assert.notDeepEqual(active[0].position.toArray(), active[1].position.toArray());
  own.test = -1;
  circuitBeams(3, own);
  assert.ok(bank.children.every((pad) => !pad.visible));
});

test('Enterprise transporter ramp shows spirals before the white volume appears', () => {
  const zone = new THREE.Group();
  const show = roomBeams(zone);
  const pad = zone.getObjectByName('enterprise-transporter-beams').children[0];
  show([0.42], 1);
  assert.ok(pad.visible && pad.children.some((part) => part.isLine && part.visible));
  assert.ok(pad.children.filter((part) => part.isMesh).every((part) => !part.visible));
  show([0.8], 2);
  assert.ok(pad.children.some((part) => part.isMesh && part.visible));
});

test('Enterprise warp reveals its powered hull from behind and restores the forward view', () => {
  const craft = new THREE.Group();
  const hull = new THREE.Group();
  craft.add(hull);
  const effect = enterprise.interior.flight.create({ craft });
  const camera = new THREE.PerspectiveCamera();
  const previousCamera = new THREE.PerspectiveCamera();
  assert.equal(effect.exterior(0, camera), false);
  assert.equal(effect.exterior(0.25, camera), true);
  assert.ok(camera.position.z > craft.position.z);
  assert.ok(camera.getWorldDirection(new THREE.Vector3()).z < 0);
  assert.equal(effect.exterior(0.75, camera), false);
  effect.frame(0.75, previousCamera);
  assert.equal(effect.scene.getObjectByName('enterprise-warp-ribbons').visible, false);
  effect.dispose();
  assert.equal(craft.parent, null);
});

test('Enterprise forward viewer uses the same aspect in every flight phase and gives hails priority', async () => {
  const { kit } = await import('../../../storyboard/shipkit.js');
  const scene = new THREE.Scene();
  const { bridge } = enterprise.interior.build(scene, kit(enterprise.accent, enterprise.paint));
  const screen = scene.getObjectByName('enterprise-bridge-main-viewer');
  const [wide, tall] = BRIDGE.kelvin.viewer.span;
  const camera = enterprise.interior.flight.screen;
  for (const pose of [camera, camera.orbit]) {
    const [w, h] = pose.views[screen.userData.view].size;
    assert.ok(Math.abs(w / h - wide / tall) < 0.01);
  }
  assert.equal(enterprise.interior.reuseBerthShadows, true);
  bridgeIdle(1, bridge, { cloister: true, sessions: [{ name: 'Engineering', status: 'blocked' }] });
  assert.equal(screen.visible, false);
  assert.equal(bridge.hail.visible, true);
  assert.equal(bridge.hail.geometry.parameters.width, wide);
  assert.equal(bridge.hail.geometry.parameters.height, tall);
  bridgeIdle(2, bridge, {});
  assert.equal(screen.visible, true);
  assert.equal(bridge.hail.visible, false);
});

test('Enterprise rounded edges keep a part its size and turn the light round its corners', () => {
  const box = roundedBox(0.4, 0.2, 0.1, 0.02);
  box.computeBoundingBox();
  box.boundingBox.getSize(new THREE.Vector3()).toArray().forEach((size, i) => assert.ok(Math.abs(size - [0.4, 0.2, 0.1][i]) < 1e-6));
  const { position, normal } = box.attributes;
  const [a, b, c, n] = Array.from({ length: 4 }, () => new THREE.Vector3());
  let between = 0;
  for (let i = 0; i < position.count; i += 3) {
    [a, b, c].forEach((p, k) => p.fromBufferAttribute(position, i + k));
    const out = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    for (let k = 0; k < 3; k += 1) {
      n.fromBufferAttribute(normal, i + k);
      assert.ok(Math.abs(n.length() - 1) < 1e-6 && n.dot(out) > 0.7, 'a corner faces the way its triangle does');
      if (Math.max(...n.toArray().map(Math.abs)) < 0.99) between += 1;
    }
  }
  assert.ok(between > 0, 'some corners face between two sides');
  // A plain box turns too sharply to be smoothed: its six sides stay flat.
  const plain = smoothed(new THREE.BoxGeometry(1, 1, 1)).attributes.normal;
  for (let i = 0; i < plain.count; i += 1) assert.ok(Math.abs(Math.max(...n.fromBufferAttribute(plain, i).toArray().map(Math.abs)) - 1) < 1e-6);
});

test('Enterprise captain and forward seats can use the keyboard flight control', () => {
  const controls = enterprise.interior.controls;
  assert.equal(controls.find((control) => control.seat?.helm)?.id, 'bridge-chair');
  for (const id of ['bridge-helm-seat', 'bridge-nav-seat']) {
    assert.equal(controls.find((control) => control.id === id)?.seat?.helm, true);
  }
});

test('Enterprise departure secures the bay and powers the collectors', async () => {
  const { kit } = await import('../../../storyboard/shipkit.js');
  const ship = new THREE.Group();
  const parts = enterprise.build(ship, kit(enterprise.accent, enterprise.paint));
  const { bay, collector } = parts.power;
  assert.equal(bay.open.visible, true);
  assert.equal(bay.closed.visible, false);
  const idle = collector.emissiveIntensity;
  enterprise.interior.flight.burn(parts, 0.8);
  assert.equal(bay.open.visible, false);
  assert.equal(bay.closed.visible, true);
  assert.ok(collector.emissiveIntensity > idle);
  enterprise.interior.flight.burn(parts, 0);
  assert.equal(bay.open.visible, true);
  assert.equal(bay.closed.visible, false);
  assert.equal(collector.emissiveIntensity, idle);
});

test('Enterprise arriving shuttle crosses the open stern and clears out before departure', async () => {
  const { kit } = await import('../../../storyboard/shipkit.js');
  const ship = new THREE.Group();
  const parts = enterprise.build(ship, kit(enterprise.accent, enterprise.paint));
  const shuttle = ship.getObjectByName('enterprise-arriving-shuttle');
  const escort = ship.getObjectByName('enterprise-departure-escort');
  const sill = toShip(SHUTTLEBAY.stern.at)[2];
  enterprise.idle(0.5, parts, null, null, { phase: 'docked' });
  assert.ok(shuttle?.visible && shuttle.position.z < sill);
  enterprise.idle(6.9, parts, null, null, { phase: 'docked' });
  assert.ok(shuttle.visible && shuttle.position.z > sill);
  enterprise.interior.flight.burn(parts, 0.8);
  enterprise.interior.flight.hangar(parts, 0.8, { state: 'lifting', progress: 0.8 });
  assert.equal(shuttle.visible, false);
  assert.ok(escort.visible && escort.position.z > 13.65);
  enterprise.interior.flight.hangar(parts, 0.8, { state: 'lifting', progress: 1 });
  const liftExit = escort.position.clone();
  // In the hall it holds off the bow, inside the hull's hangar bounds; out past the mouth it banks away.
  for (const clearance of [40, 24, 0]) {
    enterprise.interior.flight.hangar(parts, 0.8, { state: 'outbound', progress: 0, clearance });
    assert.ok(escort.visible && escort.position.distanceTo(liftExit) < 0.001);
  }
  assert.ok(liftExit.z < enterprise.interior.flight.hangarBounds.fore);
  enterprise.interior.flight.hangar(parts, 0.8, { state: 'outbound', progress: 0, clearance: -16 });
  assert.ok(escort.visible && escort.position.x > liftExit.x && escort.position.z > liftExit.z);
  enterprise.interior.flight.hangar(parts, 0.8, { state: 'outbound', progress: 0, clearance: -40 });
  assert.equal(escort.visible, false);
  enterprise.interior.flight.burn(parts, 0);
  assert.equal(escort.visible, false);
});

// The built interior, with the meshes the owner's eye and feet can meet gathered into 1 m cells
// by their footprints: glass, light spill and beams (see-through or unlit surfaces) are left out.
async function drawn() {
  const { kit } = await import('../../../storyboard/shipkit.js');
  const scene = new THREE.Scene();
  const { turbolift } = enterprise.interior.build(scene, kit(enterprise.accent, enterprise.paint));
  for (const door of turbolift.doors) {
    const [x, y, z] = door.at;
    slideDoors([door], { x, y, z, yaw: 0 }, 1);
  }
  scene.updateMatrixWorld(true);
  const cells = new Map();
  scene.traverse((child) => {
    const mat = Array.isArray(child.material) ? child.material[0] : child.material;
    if (!child.isMesh || !mat || mat.visible === false || child.visible === false) return;
    if ((mat.transparent && mat.opacity < 0.9) || mat.depthWrite === false || mat.blending === THREE.AdditiveBlending) return;
    if (child.userData.outside) return;
    const { index, attributes: { position } } = child.geometry;
    const vertices = Array.from({ length: position.count }, (_, i) =>
      new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(child.matrixWorld));
    for (let i = 0; i < (index?.count ?? position.count); i += 3) {
      const at = (offset) => vertices[index ? index.getX(i + offset) : i + offset];
      const [a, b, c] = [at(0), at(1), at(2)];
      const bx = b.x - a.x, bz = b.z - a.z;
      const cx = c.x - a.x, cz = c.z - a.z;
      const determinant = bx * cz - bz * cx;
      if (Math.abs(determinant) < 1e-10) continue;
      if (mat.side === THREE.FrontSide && determinant > 0 || mat.side === THREE.BackSide && determinant < 0) continue;
      const face = { a, bx, bz, cx, cz, by: b.y - a.y, cy: c.y - a.y, determinant, name: child.name };
      for (let x = Math.floor(Math.min(a.x, b.x, c.x)); x <= Math.floor(Math.max(a.x, b.x, c.x)); x += 1) {
        for (let z = Math.floor(Math.min(a.z, b.z, c.z)); z <= Math.floor(Math.max(a.z, b.z, c.z)); z += 1) {
          const key = x + ',' + z;
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(face);
        }
      }
    }
  });
  // Project each candidate face onto XZ to find the first hit on a vertical ray.
  return (x, z, origin, far) => {
    let first = null;
    for (const face of cells.get(Math.floor(x) + ',' + Math.floor(z)) ?? []) {
      const { a, bx, bz, cx, cz, by, cy, determinant, name } = face;
      const dx = x - a.x, dz = z - a.z;
      const u = (dx * cz - dz * cx) / determinant;
      const v = (bx * dz - bz * dx) / determinant;
      if (u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9) continue;
      const y = a.y + u * by + v * cy;
      if (y <= origin && y >= origin - far && (!first || y > first.y)) first = { y, name };
    }
    return first;
  };
}

// The x and z extent of a plan shape, [x0, x1, z0, z1], to the 10 cm below and above.
function boundsOf(shape) {
  const kind = shape.kind ?? (shape.r !== undefined ? 'circle' : 'rect');
  const [cx, cz] = shape.at ?? [0, 0];
  let r = 0;
  if (kind === 'path' || kind === 'poly') {
    const xs = shape.points.map((p) => p[0]);
    const zs = shape.points.map((p) => p[1]);
    const pad = kind === 'path' ? shape.half : 0;
    return [Math.min(...xs) - pad, Math.max(...xs) + pad, Math.min(...zs) - pad, Math.max(...zs) + pad];
  }
  if (kind === 'circle') r = shape.r;
  else if (kind === 'ring') r = shape.r1;
  else r = Math.hypot(...shape.half);
  return [cx - r, cx + r, cz - r, cz + r];
}

// Every walkable polygon of the plan, doorways and stair heads included, on a 10 cm grid: a ray
// straight down from 0.5 m above the plan's floor meets a drawn floor within 5 cm of its height.
test('Enterprise floors are drawn wherever the plan lets the feet stand', async () => {
  const hit = await drawn();
  const plan = enterprise.interior.plan;
  const gaps = [];
  let stood = 0;
  for (const area of plan.areas) {
    for (const shape of area.shapes) {
      const bounds = boundsOf(shape);
      for (let x = bounds[0]; x <= bounds[1]; x += 0.1) {
        for (let z = bounds[2]; z <= bounds[3]; z += 0.1) {
          if (!within(shape, x, z) || (shape.holes ?? []).some((hole) => within(hole, x, z))) continue;
          const y = shape.floor ? shape.floor(x, z) : shape.y ?? 0;
          const here = standAt(plan, x, z, y, true);
          if (!here || Math.abs(here.y - y) > 1e-6) continue;
          stood += 1;
          const found = hit(x, z, y + 0.5, 1.2);
          if (!found || Math.abs(found.y - y) > 0.05) gaps.push([area.id, +x.toFixed(2), +z.toFixed(2), y, found ? +found.y.toFixed(2) : null, found?.name]);
        }
      }
    }
  }
  if (process.env.PROBE_DUMP) await (await import('node:fs/promises')).writeFile(process.env.PROBE_DUMP, JSON.stringify(gaps));
  assert.ok(stood > 1000, 'the grid found ' + stood + ' places to stand');
  assert.deepEqual(gaps.slice(0, 20), [], gaps.length + ' of ' + stood + ' standing points have no drawn floor within 5 cm');
});

// A photographed set (storyboard/wear/wear.js) is only for the materials given one: every other worn
// material, in any ship, keeps the shader it had before there were sets. The print is of that
// shader; a change meant for every ship's wear takes a new one.
test('A worn material with no photographed set keeps its shader, and one with a set has its own', () => {
  const was = globalThis.document;
  globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
  const chunks = (...names) => names.map((name) => `#include <${name}>`).join('\n');
  const made = (how) => {
    const material = wear(new THREE.MeshStandardMaterial(), { low: 0.2, ship: 'enterprise-bridge', ...how });
    const shader = {
      uniforms: {}, numPointLights: 0, numPointLightShadows: 0,
      vertexShader: chunks('common', 'project_vertex'),
      fragmentShader: chunks('common', 'color_fragment', 'roughnessmap_fragment', 'metalnessmap_fragment', 'normal_fragment_maps', 'lights_fragment_end', 'aomap_fragment', 'dithering_fragment'),
    };
    material.onBeforeCompile(shader);
    return { material, shader, key: material.customProgramCacheKey(), text: shader.vertexShader + shader.fragmentShader };
  };
  try {
    const plain = made({});
    assert.equal(createHash('sha256').update(plain.text).digest('hex'), '291a3350b1f3f60302a28b78f1a12167d9381ec136cd7531d363c8667e83745f');
    assert.equal(plain.key, 'enterprise-bridge-wear');
    assert.deepEqual(Object.keys(plain.material.defines).sort(), ['STANDARD', 'WEAR_CHIPS', 'WEAR_LOW', 'WEAR_RELIEF']);
    assert.deepEqual(Object.keys(plain.shader.uniforms).filter((name) => name.startsWith('wearSet')), []);
    const hide = made({ set: 'leather', setScale: 0.4, setStrength: [1, 6, 3] });
    assert.ok('WEAR_SET' in hide.material.defines, 'a set is named in the program');
    for (const name of ['wearSetColor', 'wearSetNormal', 'wearSetRough']) {
      assert.ok(hide.shader.uniforms[name]?.value?.isTexture, name);
      assert.ok(hide.text.includes(`texture2D( ${name}, wearSetUv )`), name + ' is read');
    }
    wear(hide.material, {});
    assert.ok(!('WEAR_SET' in hide.material.defines), 'worn again without a set, it is let go');
    assert.throws(() => made({ set: 'velvet' }), /no set called velvet/);
  } finally {
    globalThis.document = was;
  }
});
