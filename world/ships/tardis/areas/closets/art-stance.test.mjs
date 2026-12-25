// node --test world/ships/tardis/areas/closets/art-stance.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BOLD, CLOSE, REACH, UNSEEN, lunge, restand, stance, touched } from './art-stance.js';
import { opened, shape } from './angel.js';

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

test('the carving holds every stance at every level, within its triangles', () => {
  const file = opened(readFileSync(new URL('./angel.bin', import.meta.url)));
  assert.deepEqual(file.poses, ['weeping', 'watching', 'reaching']);
  for (const [level, most] of [['near', 230000], ['far', 80000], ['shade', 17000]]) for (const pose of file.poses) {
    const faces = [null, pose].reduce((n, name) => n + shape(file, level, name).index.count / 3, 0);
    assert.ok(faces > 5000 && faces <= most, level + ' ' + pose + ': ' + faces + ' triangles');
  }
});
