// node --test world/ships/tardis/areas/closets/art-stance.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BOLD, CLOSE, REACH, UNSEEN, lunge, restand, sighted, stance, touched } from './art-stance.js';
import { opened, shape, weeper } from './angel.js';
import { THREE } from './kit.js';

// Looks away for three seconds from (0, dz), then back for one.
const glance = (her, from, dz) => {
  let now = null;
  for (let t = from; t < from + 3; t += 0.05) now = restand(her, t, false, 0, dz) ?? now;
  for (let t = from + 3; t < from + 4; t += 0.05) assert.equal(restand(her, t, true, 0, dz), null);
  return now;
};

test('the statue never moves while it is drawn, nor until it has gone unseen a while', () => {
  let q = 7;
  const roll = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const her = stance();
  let [t, seen, lastSeen, moves] = [0, true, 0, 0];
  for (let k = 0; k < 80000; k += 1) {
    t += 0.004 + roll() * 0.03;
    if (roll() < 0.015) seen = !seen;
    if (seen) lastSeen = t;
    if (restand(her, t, seen, 6 * Math.sin(k / 900), 6 * Math.cos(k / 700))) { moves += 1; assert.ok(!seen && t - lastSeen >= UNSEEN - 1e-9); }
  }
  assert.ok(moves > 20, 'and unseen it does (' + moves + ')');
});

test('a page left alone counts as one short step, not as a long look away', () => {
  const her = stance();
  restand(her, 1, true, 1, 1);
  assert.equal(restand(her, 600, false, 1, 1), null);
});

test('it weeps once nobody is near, watches who is, and reaches for who is too near or has looked away too often', () => {
  const her = stance();
  assert.equal(glance(her, 1, CLOSE - 1).pose, 'watching');
  for (let k = 1; k < BOLD - 1; k += 1) assert.equal(glance(her, 1 + k * 4, CLOSE - 1), null);
  assert.equal(glance(her, 41, CLOSE - 1).pose, 'reaching');
  assert.equal(glance(her, 45, CLOSE + 3).pose, 'weeping');
  assert.equal(glance(her, 49, CLOSE - 1).pose, 'watching');
  assert.equal(glance(stance(), 1, REACH - 0.3).pose, 'reaching');
});

test('touched, it reaches at the next look away; the lamps out, it has turned, and then keeps still again', () => {
  const her = stance();
  touched(her);
  assert.equal(restand(her, 1, true, 0, CLOSE - 1), null);
  assert.equal(glance(her, 2, CLOSE - 1).pose, 'reaching');
  const other = stance();
  assert.deepEqual(lunge(other, 1, 0), { way: Math.PI / 2, pose: 'reaching' });
  for (let t = 1; t < 9; t += 0.05) assert.equal(restand(other, t, true, 1, 0), null);
});

test('turned from, she is unseen as soon as the last of her has left the picture, though three.js would still draw her', () => {
  const file = opened(readFileSync(new URL('./angel.bin', import.meta.url)));
  const mesh = new THREE.Mesh(shape(file, 'far', null));
  mesh.rotation.y = 0.16;
  mesh.updateMatrixWorld(true);
  mesh.geometry.computeBoundingBox();
  const ends = [...mesh.geometry.boundingBox.min.toArray(), ...mesh.geometry.boundingBox.max.toArray()];
  const place = mesh.geometry.attributes.position.array;
  const eye = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 4000);
  const [sight, picture, hers, corner] = [new THREE.Frustum(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Vector3()];
  // From so many metres in front of her, turned so many degrees from her: whether three.js draws her, whether she is seen.
  const look = (far, turn) => {
    eye.position.set(0, 1, far);
    eye.rotation.set(0, turn * Math.PI / 180, 0);
    eye.updateMatrixWorld(true);
    sight.setFromProjectionMatrix(picture.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
    return { drawn: sight.intersectsObject(mesh), seen: sighted(hers.multiplyMatrices(picture, mesh.matrixWorld).elements, ends, place) };
  };
  assert.deepEqual(look(3, 0), { drawn: true, seen: true });
  assert.deepEqual(look(3, 55), { drawn: true, seen: true }, 'a wing in the corner of the eye is seen');
  assert.deepEqual(look(3, 64), { drawn: true, seen: false }, 'three metres off, drawn for her ball and none of her in the picture');
  assert.deepEqual(look(2, 75), { drawn: true, seen: false }, 'and two metres off');
  assert.deepEqual(look(3, 180), { drawn: false, seen: false });
  // Seen exactly while one of her corners is in the picture, and never where three.js would not draw her.
  for (const far of [1.2, 2, 3, 5, 9]) for (let turn = -180; turn < 180; turn += 1.5) {
    const { drawn, seen } = look(far, turn);
    let inside = false;
    for (let i = 0; i < place.length && !inside; i += 3) inside = sight.containsPoint(corner.fromArray(place, i).applyMatrix4(mesh.matrixWorld));
    assert.equal(seen, inside, far + ' m, ' + turn + ' degrees');
    assert.ok(drawn || !seen, 'unseen where she is not drawn: ' + far + ' m, ' + turn + ' degrees');
  }
});

test('in her room she holds while a wing is in the corner of the eye, and has turned once three.js draws her and shows none of her', async () => {
  const room = new THREE.Group();
  const frame = weeper({ room, at: { x: 0, d: 0, y: 0 }, stone: new THREE.MeshBasicMaterial(), later: (work) => work(), night: { cast() {} } });
  const her = room.getObjectByName('weeping-angel');
  for (let k = 0; k < 500 && !her.children.some((part) => part.visible); k += 1) await new Promise((done) => setTimeout(done, 10));
  const eye = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 4000);
  const [sight, picture] = [new THREE.Frustum(), new THREE.Matrix4()];
  let t = 0;
  // Pictures taken as three.js takes them, from three metres in front of her and turned so far from her: each
  // part shown whose ball is in the picture is told it is being drawn. Returns the fewest parts drawn in any of them.
  const watch = (turn, long) => {
    let fewest = Infinity;
    for (const until = t + long; t < until; t += 0.05) {
      eye.position.set(0, 1.6, 3);
      eye.rotation.set(0, turn * Math.PI / 180, 0);
      eye.updateMatrixWorld(true);
      room.updateMatrixWorld(true);
      sight.setFromProjectionMatrix(picture.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
      let drawn = 0;
      her.traverse((part) => { if (part.isMesh && part.visible && sight.intersectsObject(part)) { part.onBeforeRender(null, null, eye); drawn += 1; } });
      fewest = Math.min(fewest, drawn);
      frame(t, { x: 0, z: 3 });
    }
    return fewest;
  };
  assert.ok(watch(0, 2) > 0);
  assert.ok(watch(55, 3) > 0);
  assert.equal(her.userData.moved, 0, 'looked at, and then with a wing in the corner of the eye');
  assert.ok(watch(64, 3) > 0, 'three.js draws her in every picture of these three seconds');
  assert.ok(her.userData.moved > 0, 'and none of her is in them, so she has turned');
  const moved = her.userData.moved;
  assert.ok(watch(0, 2) > 0);
  assert.equal(her.userData.moved, moved, 'looked at again, she is stone');
});

test('the carving holds every stance at every level, within its triangles', () => {
  const file = opened(readFileSync(new URL('./angel.bin', import.meta.url)));
  assert.deepEqual(file.poses, ['weeping', 'watching', 'reaching']);
  for (const [level, most] of [['near', 230000], ['far', 80000], ['shade', 17000]]) for (const pose of file.poses) {
    const faces = [null, pose].reduce((n, name) => n + shape(file, level, name).index.count / 3, 0);
    assert.ok(faces > 5000 && faces <= most, level + ' ' + pose + ': ' + faces + ' triangles');
  }
});
