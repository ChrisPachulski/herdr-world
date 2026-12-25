// The glass way by itself: its panes and its opening on space, and how the fountain answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE } from '../../../../../storyboard/rig.js';
import { CLOSETS } from '../../plan.js';
import { build, controls } from './glass.js';

// No page here, so what is drawn (the names on the rails) is drawn on nothing.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };

function made(plain = false) {
  const room = new THREE.Group();
  const c = CLOSETS.glass;
  return { room, held: build({ room, c, plain, half: c.half, deep: c.deep, tall: c.tall, front: c.front, shift: 0, toRoom: new THREE.Matrix4() }) };
}
const triangles = (root) => {
  let n = 0;
  root.traverse((o) => { if (o.isMesh) n += ((o.isInstancedMesh ? o.count : 1) * (o.geometry.index ?? o.geometry.attributes.position).count) / 3; });
  return n;
};
// So many seconds of the ship's time, with the feet "d" in from the door.
function run(held, from, seconds, d, more = {}) {
  let t = from;
  for (; t < from + seconds; t += 1 / 30) held.idle(t, { feet: { x: 0, y: 0, z: -d, yaw: 0 }, clock: 900, ...more });
  return t;
}

test('the glass way opens on space all round, and nothing in it is out of measure', () => {
  for (const plain of [false, true]) {
    const { room } = made(plain);
    room.updateMatrixWorld(true);
    const space = room.getObjectByName('tardis-glass-space');
    assert.equal(space.userData.outside, 'space');
    const box = new THREE.Box3().setFromObject(space);
    room.traverse((o) => {
      if (!o.isMesh || o === space) return;
      const { array } = o.geometry.attributes.position;
      assert.ok(array.every(Number.isFinite), 'every corner is somewhere');
      if (!o.isInstancedMesh) assert.ok(box.containsBox(new THREE.Box3().setFromObject(o).expandByScalar(-0.03)), 'all of it hangs within the opening');
    });
    assert.ok(triangles(room) <= (plain ? 60000 : 170000), `${triangles(room)} triangles`);
  }
});

test('the fountain stands still for whoever comes to it, bright, and goes on', () => {
  const { held } = made();
  const { state } = held.well;
  let t = run(held, 100, 3, 10);
  assert.ok(state.rate > 0.95, 'it plays while they are far off');
  t = run(held, t, 2, 18);
  assert.ok(state.rate < 0.1 && state.bright > 1.4, `it stands still as they come: ${state.rate}, ${state.bright}`);
  t = run(held, t, 6, 18);
  assert.ok(state.rate > 0.9, 'and goes on');
  run(held, t, 2, 18.4);
  assert.ok(state.rate > 0.9, 'and does not stop again for the same guest');
});

test('a touch changes its play, a sonic makes it ring, and at the turn of the hour its time runs back', () => {
  const { held } = made();
  const { state, play } = held.well;
  const [touch] = controls;
  let t = run(held, 100, 8, 18);
  touch.move(0.1, held, { count: 1 }, { tool: false });
  touch.move(0.5, held, { count: 1 }, { tool: false });
  assert.equal(state.mode, 1, 'once for each touch');
  t = run(held, t, 5, 18);
  assert.ok(play.jets.value < 0.05 && play.bell.value > 0.95);
  touch.move(0.1, held, { count: 2 }, { tool: true });
  t = run(held, t, 3, 18);
  assert.ok(state.mode === 1 && play.ring.value > 0.9);
  const before = state.flow;
  t = run(held, t, 4, 18, { clock: 7230 });
  assert.ok(state.flow < before && state.rate < -0.9);
  run(held, t, 4, 18, { clock: 7290 });
  assert.ok(state.rate > 0.9);
});
