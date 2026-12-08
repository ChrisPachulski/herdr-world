// The tow's skip (the owner, 2026-11-27: ships brought into the hangar need a skip, as a take-off
// has): rush() ends every tow at once, a ship coming in square on its berth, one going out done.
import test from 'node:test';
import assert from 'node:assert/strict';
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
