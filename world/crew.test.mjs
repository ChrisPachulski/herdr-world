// Checks on how the roaming crew finds its way.
//
//   node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { route } from './crew.js';

// A follower re-plans while it walks, and its goal can lie in the square of floor it is
// already standing on. A way with no leg in it once stopped the whole deck from drawing.
test('a way between two points in the same square of floor still has a leg to walk', () => {
  assert.deepEqual(route({ x: 0, z: 0.2 }, { x: 0.2, z: 0.4 }), [{ x: 0.2, z: 0.4 }]);
});

test('a way across open floor ends on the point asked for', () => {
  const legs = route({ x: 0, z: 0 }, { x: 12, z: -9 });
  assert.deepEqual(legs.at(-1), { x: 12, z: -9 });
});
