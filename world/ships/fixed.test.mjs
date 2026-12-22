// The rooms joined ahead of time (fixed.js, rooms.mjs), under node: what is stored is what the
// room code makes, and what is not the same any more is made in code.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { THREE } from '../../storyboard/rig.js';
import { join, keptRooms, markOf, pending, record } from './fixed.js';
import { SHIPS } from './index.js';
import { checkRooms, storeOf, unlike } from './rooms.mjs';

const keeping = SHIPS.filter((ship) => ship.interior?.kept);

test('every ship that keeps its rooms has them stored as its code makes them', async () => {
  assert.ok(keeping.length, 'no ship keeps its rooms');
  for (const spec of keeping) {
    assert.ok(existsSync(storeOf(spec.id)), spec.id + ': nothing is stored');
    const { objects, joins, missed, wrong } = await checkRooms(spec);
    assert.deepEqual(wrong, [], spec.id + ': run node world/ships/rooms.mjs ' + spec.id);
    assert.equal(missed, 0, spec.id + ': ' + missed + ' joins are not as stored; run node world/ships/rooms.mjs ' + spec.id);
    assert.ok(joins > 0 && objects > 0);
  }
});

test('the check sees a triangle moved by a tenth of a millimetre', () => {
  const box = new THREE.BoxGeometry(1, 1, 1);
  assert.equal(unlike(box, box.clone()), 0);
  const moved = box.clone();
  moved.attributes.position.setX(0, moved.attributes.position.getX(0) + 1e-4);
  assert.ok(unlike(box, moved) > 0);
});

test('a join that is not as it was stored is made in code, and those after it are still read', async () => {
  const [spec] = keeping;
  const kept = keptRooms(storeOf(spec.id));
  await kept.read();
  const likes = [];
  record(() => spec.interior.build(new THREE.Scene(), {})).forEach(({ like }) => likes.push(like));
  const made = [];
  const ask = (like, name) => join(like, () => {
    made.push(name);
    return Array.from({ length: like.finishes }, () => new THREE.BufferGeometry());
  });
  kept.build(() => {
    ask(likes[0], 'as stored');
    ask({ ...likes[1], mark: likes[1].mark + 0.5 }, 'moved');
    ask({ ...likes[2], pieces: likes[2].pieces + 1 }, 'one more');
    ask(likes[3], 'as stored too');
  });
  assert.deepEqual(made, ['moved', 'one more']);
  assert.equal(kept.last.missed, 2);
});

test('with nothing to read the rooms are made in code', async () => {
  const warn = console.warn;
  const said = [];
  console.warn = (...line) => said.push(line);
  const kept = keptRooms(new URL('./nowhere/rooms.glb', import.meta.url));
  await kept.read();
  console.warn = warn;
  assert.equal(said.length, 1);
  const [geometry] = kept.build(() => join({ finishes: 1, pieces: 1, mark: 0 }, () => [new THREE.BoxGeometry()]));
  assert.equal(geometry.type, 'BoxGeometry');
});

test('a pending mesh makes its geometry once, when it is first asked for', () => {
  let times = 0;
  const mesh = pending(() => {
    times += 1;
    return new THREE.BoxGeometry(1, 2, 3);
  }, new THREE.MeshBasicMaterial());
  mesh.position.set(1, 2, 3);
  assert.equal(times, 0);
  assert.equal(mesh.geometry.parameters.height, 2);
  assert.equal(mesh.geometry, mesh.geometry);
  assert.equal(times, 1);
  assert.notEqual(markOf([1, 2, 3]), markOf([3, 2, 1]));
});
