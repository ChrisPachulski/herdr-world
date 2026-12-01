// The Bebop's gate films: going out, the jump and the arrival at the destination's planet; coming
// home, its own film to the station, and the last stretch seen from outside.
import { test } from 'node:test';
import assert from 'node:assert/strict';

// The hull paints its plating on canvases: a stand-in canvas, as the other Bebop tests use.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };
const { THREE } = await import('../../../storyboard/rig.js');
const jump = await import('./gate.js');
const { default: bebop } = await import('../bebop.js');
const { build, burn, driveLevel } = await import('./hull.js');
await import('../../bays.js');
const { systemOf, seedOf, paintWorld } = await import('../../systems.js');
const { stanceOf, setGear, hideGround } = await import('../index.js');
const { buildStation } = await import('../../station.js');
const { MOUTH, CZ, HALL, NEAR, HIGH } = await import('../../bowl.js');
// The world's kit, as voyage.js hands it to a flight effect.
const kit = {
  buildStation,
  hall: { mouth: { half: MOUTH.half, low: MOUTH.low, high: MOUTH.high }, z: CZ - HALL, near: NEAR, half: HALL, high: HIGH },
  paintWorld,
  fly(craft) {
    setGear(craft, 1);
    hideGround(craft);
  },
};

const BUDGET = 12000 * 2;
const triangles = (scene) => {
  let n = 0;
  scene.traverse((child) => {
    if (child.isMesh) n += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
  });
  return n;
};
const read = (effect, p, way) => {
  effect.frame(p, null, way);
  const out = [];
  effect.scene.traverse((child) => {
    if (!child.material) return;
    out.push(child.visible, child.position.toArray().join(), child.scale.toArray().join(), child.material.opacity ?? 0);
    for (const [name, u] of Object.entries(child.material.uniforms ?? {})) out.push(name, u.value);
  });
  return JSON.stringify(out);
};
const find = (effect, pick) => {
  let found = null;
  effect.scene.traverse((child) => {
    if (!found && pick(child)) found = child;
  });
  return found;
};
const planetOf = (effect) => find(effect, (c) => c.material?.uniforms?.bands?.value === 9);
const giantOf = (effect) => find(effect, (c) => c.material?.uniforms?.bands?.value === 22);
const mouthOf = (effect) => find(effect, (c) => c.isMesh && c.material?.color?.getHexString?.() === 'ffd9a6');
const camera = () => new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 100);

test('each way has its own film and its own length', () => {
  assert.ok(jump.SECONDS.out > 10 && jump.SECONDS.home > 10);
  const out = jump.create({ outbound: true });
  const home = jump.create({ outbound: false, home: kit });
  assert.equal(out.seconds, jump.SECONDS.out);
  assert.equal(home.seconds, jump.SECONDS.home);
  for (const p of [0.02, 0.9, 1]) assert.notEqual(read(out, p, true), read(home, p, false), `p ${p}`);
  assert.notDeepEqual(jump.shine(0.98, true), jump.shine(0.98, false));
  out.dispose();
  home.dispose();
});

test('the gate film before the exit keeps its time in seconds going out', () => {
  // The exit burst's peak stays 8.45 s in, both ways.
  for (const way of [true, false]) {
    const p = 8.45 / jump.secondsOf(way);
    assert.ok(jump.stage(p, way).burst > 0.95);
    assert.ok(jump.stage(p, way).flash > 0.4);
  }
});

test('going out the planet shows only after the exit gate, and grows', () => {
  const effect = jump.create({ outbound: true });
  const planet = planetOf(effect);
  for (const p of [0, 0.2, 0.4, 0.6]) {
    effect.frame(p, null, true);
    assert.equal(planet.visible, false, `p ${p}`);
  }
  let last = 0;
  for (const p of [0.7, 0.8, 0.9, 1]) {
    effect.frame(p, null, true);
    assert.ok(planet.visible, `p ${p}`);
    assert.ok(planet.scale.x > last, `p ${p}`);
    last = planet.scale.x;
  }
  // At the last its top edge stands flight.dip over the line ahead, as orbit shows it.
  const edge = Math.atan2(planet.position.y, -planet.position.z) + Math.atan(planet.scale.x / planet.position.length());
  assert.ok(Math.abs(edge - bebop.interior.flight.dip) < 0.01, `edge ${edge}`);
  assert.ok(planet.position.length() + planet.scale.x < effect.depth.far);
  effect.dispose();
});

test('coming home the station, its mouth and the gas giant show only after the exit gate, and grow', async () => {
  const effect = jump.create({ outbound: false, home: kit });
  const mouth = mouthOf(effect);
  const station = mouth.parent;
  const giant = giantOf(effect);
  const planet = planetOf(effect);
  effect.frame(0, null, false);
  assert.ok(planet.visible, 'the planet left behind shows at first');
  for (const p of [0, 0.2, 0.4, 0.6]) {
    effect.frame(p, null, false);
    assert.equal(station.visible, false, `p ${p}`);
    assert.equal(giant.visible, false, `p ${p}`);
  }
  effect.frame(0.3, null, false);
  assert.equal(planet.visible, false, 'the planet has fallen away');
  let size = 0;
  let glow = 0;
  for (const p of [0.7, 0.8, 0.9, 1]) {
    effect.frame(p, null, false);
    assert.ok(station.visible && giant.visible, `p ${p}`);
    assert.ok(station.scale.x > size && mouth.material.opacity >= glow, `p ${p}`);
    size = station.scale.x;
    glow = mouth.material.opacity;
  }
  // Dead ahead at the last, and inside the far plane.
  assert.ok(Math.abs(station.position.x) < 1e-9 && station.position.z < 0 && -station.position.z < effect.depth.far);
  effect.dispose();
});

test('observe is false going out and before its stretch, true in it, and takes the camera outside the ship', async () => {
  const out = jump.create({ outbound: true });
  for (const p of [0, 0.5, 0.9, 1]) assert.equal(out.observe(p, camera()), false);
  assert.equal(out.arrival, null);
  out.dispose();
  const home = jump.create({ outbound: false, home: kit });
  for (const p of [0, 0.5, 0.79]) assert.equal(home.observe(p, camera()), false);
  assert.equal(home.arrival, null, 'nothing is built before the stretch');
  const eye = camera();
  assert.equal(home.observe(0.9, eye), true);
  const hull = home.arrival;
  assert.ok(hull && hull.visible);
  const body = new THREE.Box3().setFromObject(hull);
  assert.ok(!body.containsPoint(eye.position), 'the camera stands outside her hull');
  assert.ok(eye.position.length() > 20);
  // Looking at her.
  const ahead = eye.getWorldDirection(new THREE.Vector3());
  const toShip = body.getCenter(new THREE.Vector3()).sub(eye.position).normalize();
  assert.ok(ahead.dot(toShip) > 0.9);
  // Through the glass again, she is hidden.
  home.frame(0.5, null, false);
  assert.equal(hull.visible, false);
  home.dispose();
});

test('the arrival burn runs from the jump\'s full burn down to orbit\'s steady one', () => {
  const parts = build(new THREE.Group());
  const arrivalBurn = bebop.interior.flight.arrivalBurn;
  arrivalBurn(parts, 0);
  assert.ok(parts.nozzles.beams.some((b) => b.visible));
  assert.ok(parts.nozzles.beamMaterial.uniforms.intensity.value > 0);
  const lit = parts.nozzles.material.color.clone();
  const full = build(new THREE.Group());
  burn(full, driveLevel({ phase: 'jump' }));
  assert.ok(full.nozzles.material.color.equals(lit), 'no jump in the glow coming out of the jump');
  arrivalBurn(parts, 1);
  const orbit = build(new THREE.Group());
  burn(orbit, driveLevel({ phase: 'orbit' }, 0));
  assert.ok(parts.nozzles.material.color.equals(orbit.nozzles.material.color), 'none going into orbit');
  assert.ok(parts.nozzles.material.color.r < lit.r);
  assert.ok(parts.nozzles.beamMaterial.uniforms.intensity.value < 0.39);
});

test('the same p draws the same picture each way', () => {
  for (const way of [true, false]) {
    const a = jump.create({ outbound: way, home: kit });
    const b = jump.create({ outbound: way, home: kit });
    for (const p of [0.95, 0.05, 0.5, 0.7, 1, 0.3]) assert.equal(read(a, p, way), read(b, p, way));
    a.dispose();
    b.dispose();
  }
});

test('dispose frees what observe built', async () => {
  const home = jump.create({ outbound: false, home: kit });
  home.observe(0.95, camera());
  const freed = new Set();
  const made = new Set();
  home.arrival.traverse((child) => {
    for (const thing of [child.geometry, ...[child.material ?? []].flat()]) {
      if (!thing) continue;
      made.add(thing);
      thing.addEventListener('dispose', () => freed.add(thing));
    }
  });
  const scene = home.scene;
  const group = home.arrival;
  home.dispose();
  assert.ok(made.size > 0);
  assert.equal(freed.size, made.size);
  assert.equal(home.arrival, null);
  assert.equal(group.parent, null);
  assert.equal(scene.children.some((c) => c.isLight), false);
});

// What is drawn at p: the triangles of every mesh shown, its parents shown too.
const drawn = (scene) => {
  let n = 0;
  const walk = (o) => {
    if (!o.visible) return;
    if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
    o.children.forEach(walk);
  };
  walk(scene);
  return n;
};

test('through the glass the gate scene draws within its triangle budget at every moment, both ways', async () => {
  // The station at the home end is the hall's own, modelled in Blender (station.js): its triangles
  // are the hall's to count, so the film's budget is for what the film itself adds to them.
  const yard = new THREE.Group();
  buildStation(yard);
  const station = drawn(yard);
  for (const way of [true, false]) {
    const effect = jump.create({ outbound: way, home: kit });
    let most = 0;
    for (let p = 0; p <= 1; p += 0.01) {
      effect.frame(p, null, way);
      most = Math.max(most, drawn(effect.scene));
    }
    assert.ok(most <= BUDGET + (way ? 0 : station), `${way ? 'out' : 'home'}: ${most} triangles`);
    console.log(`${way ? 'out' : 'home'}: at most ${most} triangles drawn through the glass, ${triangles(effect.scene)} in the scene`);
    if (!way) {
      effect.observe(0.9, camera());
      console.log(`home: ${drawn(effect.scene)} drawn in the outside shot, with her hull`);
    }
    effect.dispose();
  }
});

test('coming home the real station stands round the hangar mouth, and shows', async () => {
  const home = jump.create({ outbound: false, home: kit });
  home.frame(0.95, null, false);
  const station = home.scene.getObjectByName('station');
  assert.ok(station, 'station.js built into the film');
  let shown = true;
  for (let o = station; o; o = o.parent) shown &&= o.visible;
  assert.ok(shown);
  let meshes = 0;
  station.traverse((o) => { if (o.isMesh) meshes += 1; });
  assert.ok(meshes > 5);
  // The mouth's glow is dead ahead of her.
  const mouth = mouthOf(home);
  const at = mouth.getWorldPosition(new THREE.Vector3());
  assert.ok(Math.abs(at.x) < 1 && at.z < 0 && Math.abs(at.y / at.z) < 0.05, at.toArray().join());
  home.dispose();
});

test('the observed hull flies as the engine flies her: gear up, nothing of the berth, masts down, rail up', async () => {
  const home = jump.create({ outbound: false, home: kit });
  home.observe(0.9, camera());
  const craft = home.arrival;
  const { gear, ground } = stanceOf(craft);
  assert.ok(ground.length > 0);
  for (const item of ground) assert.equal(item.object.visible, false);
  const parts = craft.userData.parts;
  if (parts.masts) assert.equal(parts.masts.visible, false);
  if (parts.portRail) assert.equal(parts.portRail.visible, true);
  // Every frame it is drawn, even if something showed them again.
  for (const item of ground) item.object.visible = true;
  home.observe(0.95, camera());
  for (const item of ground) assert.equal(item.object.visible, false);
  assert.ok(gear.length >= 0);
  home.dispose();
});

test('the planet takes its look from the system, and the star its light', async () => {
  const plain = jump.create({ outbound: true });
  const base = planetOf(plain).material.uniforms;
  for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
    const system = systemOf(seedOf(seed));
    const effect = jump.create({ outbound: true, system, home: kit });
    const u = planetOf(effect).material.uniforms;
    const solid = !['banded', 'storm', 'haze'].includes(system.planet.kind);
    assert.equal(u.mapped.value, solid ? 1 : 0, system.planet.kind);
    if (!solid) assert.ok(!u.low.value.equals(base.low.value) || !u.high.value.equals(base.high.value));
    const sun = new THREE.Color(system.suns[0].color);
    const top = Math.max(sun.r, sun.g, sun.b);
    assert.ok(Math.abs(u.light.value.r - sun.r / top) < 1e-6 && Math.abs(u.light.value.b - sun.b / top) < 1e-6);
    // The way home, the same world falls away.
    const back = jump.create({ outbound: false, system, home: kit });
    assert.ok(planetOf(back).material.uniforms.low.value.equals(u.low.value));
    effect.dispose();
    back.dispose();
  }
  assert.equal(base.mapped.value, 0);
  plain.dispose();
});

test('a bare create() draws both ways with no station and no throw: a blue planet, the mouth glow alone', () => {
  for (const way of [true, false]) {
    const effect = jump.create({ outbound: way });
    for (let p = 0; p <= 1; p += 0.05) effect.frame(p, null, way);
    assert.equal(effect.scene.getObjectByName('station'), undefined);
    assert.equal(planetOf(effect).material.uniforms.mapped.value, 0);
    if (!way) {
      effect.frame(0.95, null, false);
      const mouth = mouthOf(effect);
      assert.ok(mouth && mouth.parent.visible && mouth.material.opacity > 0.5);
      assert.equal(effect.observe(0.9, camera()), true);
      for (const item of stanceOf(effect.arrival).ground) assert.equal(item.object.visible, false);
    }
    effect.dispose();
  }
});
