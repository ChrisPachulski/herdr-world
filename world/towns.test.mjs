// A living world's towns: where they stand, and that a world always has the same ones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { layTowns } from './towns.js';

test('the same seed lays the same towns, spread over the whole globe and lying on it', () => {
  const one = layTowns(7);
  assert.deepEqual(one.position, layTowns(7).position);
  assert.notDeepEqual(one.position.slice(0, 30), layTowns(8).position.slice(0, 30));
  assert.equal(one.position.length, one.count * 3);
  assert.equal(one.uv.length, one.count * 2);
  let [north, south] = [0, 0];
  for (let i = 0; i < one.count; i += 1) {
    const [x, y, z] = one.position.subarray(i * 3, i * 3 + 3);
    const far = Math.hypot(x, y, z);
    assert.ok(far > 0.98 && far < 1.01, 'a town off the ground: ' + far);
    if (y > 0.8) north += 1;
    if (y < -0.8) south += 1;
  }
  assert.ok(north > one.count * 0.05 && south > one.count * 0.05);
});
