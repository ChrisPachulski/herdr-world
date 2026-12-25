// Checks on the Doctors' sonic screwdrivers and the pockets they stand in (sonics.js, areas/wardrobe.js).
//
//   node --test world/ships/tardis/sonics.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const pen = new Proxy({}, { get: (target, key) => (key === 'getImageData' ? undefined : () => ({ addColorStop() {}, width: 10 })) });
globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => pen }) };
const { THREE } = await import('../../../storyboard/rig.js');
const { SONICS, make, named, partOf } = await import('./sonics.js');
const { POCKETS } = await import('./areas/wardrobe.js');
const { CLOSETS, FINDS, LEVEL, WARDROBE } = await import('./plan.js');
const spec = (await import('../tardis.js')).default;

const MOST = 3500;                                  // triangles to a sonic
const built = (async () => {
  const scene = new THREE.Scene();
  const inner = spec.interior.build(scene);
  await scene.userData.ready;
  scene.updateMatrixWorld(true);
  return { scene, inner, f: inner.eggs.finds.tool };
})();
const control = (sonic) => spec.interior.controls.find((entry) => entry.part === partOf(sonic));
const drive = () => ({ t: 0, flight: 0, kick: Infinity, sessions: [], zone: 'wardrobe', feet: { x: WARDROBE.at[0] + 1, y: LEVEL, z: WARDROBE.at[1], yaw: 0, pitch: 0 } });
let clock = 0;
const run = (inner, seconds, to = drive()) => { for (const end = clock + seconds; clock < end; clock += 1 / 30) spec.idle(clock, {}, {}, inner, to); };
const clicks = new Map();
const click = (inner, sonic) => {
  clicks.set(sonic.id, (clicks.get(sonic.id) ?? 0) + 1);
  for (const p of [0, 1]) control(sonic).move(p, inner, { count: clicks.get(sonic.id) });
};

test('each Doctor\'s sonic is within 3,500 triangles and turned with at least 32 sides', () => {
  assert.equal(SONICS.length, 9);
  for (const sonic of SONICS) {
    const made = make(sonic);
    assert.ok(made.triangles <= MOST, `${sonic.id}: ${made.triangles}`);
    assert.ok(made.long >= 150 && made.long <= 225, `${sonic.id}: ${made.long} mm long, true to its size`);
    const at = made.group.getObjectByName('sonic-body').geometry.attributes.position;
    const round = new Set();
    for (let i = 0; i < 99; i += 1) if (Math.hypot(at.getX(i), at.getY(i)) > 0.004) round.add(Math.round(Math.atan2(at.getX(i), at.getY(i)) * 1000));
    assert.ok(round.size >= 32, `${sonic.id}: ${round.size} sides`);
  }
});

test('every sonic has a pocket of its own, named when pointed at', async () => {
  const { scene, inner } = await built;
  assert.deepEqual(POCKETS.map(({ sonic }) => sonic).sort(), SONICS.map(({ id }) => id).sort());
  assert.equal(new Set(SONICS.map(partOf)).size, 9);
  assert.equal(new Set(SONICS.map(named)).size, 9);
  for (const sonic of SONICS) {
    assert.ok(scene.getObjectByName(partOf(sonic)), sonic.id);
    assert.equal(control(sonic).tip(inner), `${named(sonic)}: take it`);
  }
  assert.ok(FINDS.some(([id]) => id === 'tool'), 'the journal keeps one sketch for them all');
});

test('each stands half out of its pocket, clear of the cloth of its own garment', async () => {
  const { scene, f } = await built;
  scene.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  for (const item of Object.values(f.items)) {
    assert.ok(item.real, `${item.sonic.id}: its pocket is on the modelled garment`);
    const out = new THREE.Vector3().setFromMatrixColumn(item.rest, 1);
    const garment = [];
    (item.pocket.outfit ? item.host : scene.getObjectByName(item.pocket.form ? 'wardrobe-dress-form' : `wardrobe-form-${item.pocket.stand}`)).traverse((mesh) => mesh.isMesh && mesh.name.startsWith('wardrobe-') && garment.push(mesh));
    garment.push(...item.sewn.children);
    let [seen, count] = [0, 0];
    for (let z = 0.004; z < item.made.long * 0.001 - 0.004; z += 0.004, count += 1) {
      const from = new THREE.Vector3(0, 0, z).applyMatrix4(item.rest).addScaledVector(out, 0.3);
      ray.set(from, out.clone().negate());
      const hit = ray.intersectObjects(garment, false)[0];
      if (!hit || hit.distance > 0.3 - 0.004) seen += 1;
    }
    // And no thread or lining of the pocket's strays from it.
    const v = [0, 1, 2].map(() => new THREE.Vector3());
    for (const { geometry: { attributes: { position } } } of item.sewn.children) for (let i = 0; i < position.count; i += 3) {
      v.forEach((at, k) => at.fromBufferAttribute(position, i + k));
      assert.ok(Math.max(v[0].distanceTo(v[1]), v[1].distanceTo(v[2]), v[2].distanceTo(v[0])) < 0.08, `${item.sonic.id}: a stray triangle in its pocket`);
    }
    assert.ok(seen / count > 0.42 && seen / count < 0.66, `${item.sonic.id}: ${Math.round((100 * seen) / count)}% of it shows`);
  }
});

test('a click takes one, another puts the first back, and a click on its pocket puts it back', async () => {
  const { inner, f } = await built;
  const [a, b] = SONICS;
  run(inner, 0.2);
  assert.equal(f.mode, 'rest');
  click(inner, a);
  run(inner, 1);
  assert.equal(f.mode, 'held');
  assert.equal(f.items[a.id].blend, 1);
  assert.equal(control(a).tip(inner), `${named(a)}: put it back`);
  click(inner, b);
  run(inner, 1);
  assert.deepEqual([f.items[a.id].blend, f.items[b.id].blend, f.held.sonic.id], [0, 1, b.id]);
  click(inner, b);
  run(inner, 1);
  assert.deepEqual([f.mode, f.blend, f.items[b.id].blend], ['rest', 0, 0]);
  assert.ok(inner.eggs.found.has('tool'), 'and it is found');
});

test('any one of them opens a corridor\'s metal door, and none a wooden one', async () => {
  const { inner, f } = await built;
  const door = (id) => spec.interior.controls.find((entry) => entry.id === `door-${id}`);
  const ids = Object.keys(CLOSETS);
  let tries = 1000;
  const tryIt = (id) => { tries += 1; for (const p of [0, 0.5, 1]) door(id).move(p, inner, { count: tries }); };
  for (const [k, sonic] of SONICS.entries()) {
    const id = ids[k % ids.length];
    const leaf = inner.corridors.rooms[`tardis-door-${id}`];
    run(inner, 0.1);
    tryIt(id);
    assert.ok(leaf.open < 0.01, `${id}: shut to an empty hand`);
    click(inner, sonic);
    run(inner, 0.7);
    tryIt(id);
    run(inner, 0.4);
    assert.ok(leaf.open > 0.99, `${sonic.id} opens ${id}`);
    assert.ok(f.buzz > 0.5 && f.items[sonic.id].worked > 0.5, `${sonic.id} is seen to work`);
    tryIt('secondary');
    assert.ok(inner.corridors.rooms['tardis-door-secondary'].open < 0.01, 'wood does not give');
    run(inner, 1.5);
    assert.equal(f.buzz, 0);
    click(inner, sonic);
    run(inner, 0.7);
  }
});

test('the eleventh\'s four claws are shut in his pocket and spring open while it works', () => {
  const made = make(SONICS.find(({ id }) => id === 'eleventh'));
  const claws = made.parts.filter(({ name }) => name?.startsWith('sonic-claw'));
  assert.equal(claws.length, 4);
  // How far the claws' points stand from the axis.
  const reach = () => claws.map((claw) => {
    claw.updateMatrix();
    const p = claw.geometry.attributes.position;
    let tip = null;
    for (let i = 0; i < p.count; i += 1) if (!tip || p.getZ(i) > p.getZ(tip)) tip = i;
    const at = new THREE.Vector3().fromBufferAttribute(p, tip).applyMatrix4(claw.matrix);
    return Math.hypot(at.x, at.y);
  });
  made.work(0);
  const shut = reach();
  made.work(1);
  const open = reach();
  made.work(0);
  assert.ok(Math.max(...shut) < 0.008, `shut: ${shut}`);
  assert.ok(Math.min(...open) > 0.03 && Math.max(...open) - Math.min(...open) < 0.0005, `open: ${open}`);
  assert.deepEqual(reach(), shut);
});

test('the coat on the rail swings with its sonic in its pocket', async () => {
  const { inner, f } = await built;
  const item = f.items.fourth;
  run(inner, 0.1);
  const before = new THREE.Vector3().setFromMatrixPosition(item.rest);
  item.host.rotation.z = 0.06;
  run(inner, 0.05);
  const moved = new THREE.Vector3().setFromMatrixPosition(item.rest).distanceTo(before);
  item.host.rotation.z = 0;
  run(inner, 0.05);
  assert.ok(moved > 0.02, `it moved ${moved.toFixed(3)} m`);
});
