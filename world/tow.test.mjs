// The tow's skip (the owner, 2026-11-27: ships brought into the hangar need a skip, as a take-off
// has): rush() ends every tow at once, a ship coming in square on its berth, one going out done.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
// The droids' glows draw on a canvas; a pen that draws nothing will do here.
const pen = new Proxy({}, { get: (target, key) => (key in target ? target[key] : () => ({ addColorStop() {} })), set: (target, key, value) => { target[key] = value; return true; } });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };
const { THREE } = await import('../storyboard/rig.js');
const { createTow } = await import('./tow.js');

const door = () => {
  let open = 0;
  return { get open() { return open; }, drive(target, dt) { open = Math.min(1, Math.max(0, open + Math.sign(target - open) * Math.min(Math.abs(target - open), dt / 2.2))); return true; } };
};
const way = [
  { x: 0, y: 0, z: 90, yaw: Math.PI, leg: 'stores' },
  { x: 0, y: 0, z: 60, yaw: Math.PI, leg: 'lane' },
  { x: 0, y: 3, z: 40, yaw: Math.PI, leg: 'lift' },
  { x: 0, y: 0, z: 30, yaw: Math.PI, leg: 'down' },
];
const berth = (scene) => {
  const anchor = new THREE.Group();
  anchor.position.set(0, 0, 30);
  scene.add(anchor);
  const craft = new THREE.Group();
  craft.add(new THREE.Mesh(new THREE.BoxGeometry(4, 2, 8), new THREE.MeshBasicMaterial()));
  anchor.add(craft);
  return { anchor, craft };
};

test('rush puts a ship being brought in square on its berth at once', () => {
  const scene = new THREE.Scene();
  const tow = createTow(scene, door());
  const { anchor, craft } = berth(scene);
  let done = 0;
  tow.bring(craft, anchor, { way, done: () => { done += 1; } });
  for (let i = 0; i < 30; i += 1) tow.tick(0.1, i * 0.1);
  assert.equal(tow.busy(), true);
  assert.notEqual(craft.position.length(), 0);
  tow.rush();
  assert.equal(tow.busy(), false);
  assert.equal(done, 1);
  assert.equal(craft.position.length(), 0);
  assert.equal(craft.quaternion.equals(new THREE.Quaternion()), true);
  assert.equal(craft.children.length, 1, 'the lifters let go of the hull');
});

test('rush ends a ship being taken in, and the ones waiting their turn', () => {
  const scene = new THREE.Scene();
  const tow = createTow(scene, door());
  const a = berth(scene);
  const b = berth(scene);
  const done = [];
  tow.take(a.craft, a.anchor, { way, done: () => done.push('a') });
  tow.bring(b.craft, b.anchor, { way, done: () => done.push('b') });
  tow.tick(0.1, 0.1);
  tow.rush();
  assert.deepEqual(done.sort(), ['a', 'b']);
  assert.equal(tow.busy(), false);
  assert.equal(tow.peek().length, 0);
});

// A hull taken into the stores waits short of the doorway until the doors are open, and asks
// for them there however short it is: a hull as short as the TARDIS's (1.5 aft) once waited
// for ever, and every tow behind it with it.
const inside = [
  { x: 0, y: 0, z: 40, yaw: 0, leg: 'stores' },
  { x: 0, y: 0, z: -55, yaw: 0, leg: 'lane' },
  { x: 0, y: 3, z: -65, yaw: 0, leg: 'lift' },
  { x: 0, y: 0, z: -75, yaw: 0, leg: 'down' },
];
const hull = (scene, long) => {
  const anchor = new THREE.Group();
  anchor.position.set(0, 0, -75);
  scene.add(anchor);
  const craft = new THREE.Group();
  craft.add(new THREE.Mesh(new THREE.BoxGeometry(3, 2, long), new THREE.MeshBasicMaterial()));
  anchor.add(craft);
  return { anchor, craft };
};

for (const [what, long] of [['as short as the TARDIS', 3], ['a long hull', 22]]) {
  test(`a ship taken into the stores gets there, ${what}`, () => {
    const scene = new THREE.Scene();
    const tow = createTow(scene, door());
    const { anchor, craft } = hull(scene, long);
    let done = 0;
    tow.take(craft, anchor, { way: inside, done: () => { done += 1; } });
    for (let i = 0; i < 3000 && !done; i += 1) tow.tick(0.1, i * 0.1);
    assert.equal(done, 1, JSON.stringify(tow.peek()));
    assert.equal(tow.busy(), false);
  });
}

// The deck is drawn without waiting for the droid models (world/droids/model.js ready), so a tow
// can be asked for before the marshal's model is read. It sets off on time with its lifters
// alone and ends as it did on main 76fdb2b; the marshal joins once the model is there, or never
// if it cannot be read.
// A copy of a module imported with ?held (?held=<tag>) reads the droid models through
// globalThis.heldReads(url, search) and not from disk, so a test can hold a read back or make it
// fail; the copy's own droids/model.js is a ?held copy too. Nothing in the product changes.
registerHooks({
  resolve(specifier, context, next) {
    const found = next(specifier, context);
    const search = context.parentURL ? new URL(context.parentURL).search : '';
    if (!search.startsWith('?held')) return found;
    if (found.url.endsWith('/world/droids/model.js')) return { ...found, url: found.url + search };
    if (found.url.endsWith('/world/blender/models.js')) {
      const source = "export * from '" + found.url + "'; export const bytesOf = (url) => globalThis.heldReads(url, " + JSON.stringify(search) + ');';
      return { url: 'data:text/javascript,' + encodeURIComponent(source), format: 'module', shortCircuit: true };
    }
    return found;
  },
});

const release = [];
globalThis.heldReads = (url, search) => new Promise((resolve) => {
  if (search === '?held') release.push(() => resolve(new Uint8Array(readFileSync(url))));  // ?held=never: never read
});
// Run a tow to its end, letting the models go at tick `at` (never when null), and say how many
// ticks it took, where the hull ended, where it was every 25 ticks and when the marshal joined.
async function run(search, how, at) {
  const { createTow } = await import('./tow.js' + search);
  const { ready } = await import('./droids/model.js' + search);
  const scene = new THREE.Scene();
  const tow = createTow(scene, door());
  const { anchor, craft } = berth(scene);
  let done = 0;
  let joined = null;
  const seen = [];
  tow[how](craft, anchor, { way, done: () => { done += 1; } });
  let ticks = 0;
  for (; ticks < 3000 && !done; ticks += 1) {
    if (ticks === at) {
      release.splice(0).forEach((go) => go());
      await ready;
    }
    tow.tick(0.1, ticks * 0.1);
    if (joined === null && scene.children.length === 2) joined = ticks;
    if (ticks % 25 === 0) seen.push(tow.peek()[0]?.at.join(','));
  }
  return { ticks, done, at: craft.position.toArray().map((v) => +v.toFixed(3)).join(','), seen: seen.join(' '), joined, left: scene.children.length };
}

test('a ship brought in before the droid models are read gets to its berth as before, and the marshal joins on the way', async () => {
  const got = await run('?held', 'bring', 30);
  assert.equal(got.done, 1);
  assert.equal(got.ticks, 81);
  assert.equal(got.at, '0,0,0');
  assert.equal(got.seen, '0,0,90 0,0,89 0,0,60 0,0,30');
  assert.equal(got.joined, 30, 'the marshal joined at tick ' + got.joined);
  assert.equal(got.left, 1, 'the marshal is still in the scene');
});

test('a ship taken in while the marshal\'s model is never read gets to the stores as before, towed by its lifters alone', async () => {
  const got = await run('?held=never', 'take', null);
  assert.equal(got.done, 1);
  assert.equal(got.ticks, 87);
  assert.equal(got.at, '0,0,60');
  assert.equal(got.seen, '0,0,30 0,2.1,46 0,0,79.2 0,0,90');
  assert.equal(got.joined, null);
});
