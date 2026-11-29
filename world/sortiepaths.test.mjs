// Every ship's take-off and homecoming through the storyboard's hangar, flown through the real
// sorties.js and sampled every frame (sortiepaths.mjs): the hull, with the air it keeps for its
// size, never comes near anything of the hall (the bays' signs and boards and their cables, the
// space signs, the droid gallery and its glass, the podium and its projection, the fleet board,
// the other ships, the terrace, the walls, the doorway, the mouth); it flies nose first; and the
// camera that watches it from outside (hangareye.js) always has a clear sight of it. The same in
// two other hangars: sortiepaths-shuffled1.test.mjs and sortiepaths-shuffled2.test.mjs.
//
//   node --test world/sortiepaths.test.mjs
//   FLIGHT_HANGARS=3-8 node --test world/sortiepaths.test.mjs     more shuffled hangars too (each a few minutes)
import test from 'node:test';
import assert from 'node:assert/strict';
const { testHangar } = await import('./sortiepaths.mjs');
const { marginAt } = await import('./airway.js');

testHangar(test, assert, 0);
const [from, to] = (process.env.FLIGHT_HANGARS ?? '').split('-').map(Number);
for (let index = from; index <= (to || from); index += 1) if (index > 0) testHangar(test, assert, index);

test('the air a hull keeps grows with its size and opens off its berth', () => {
  assert.equal(marginAt(10, 100), 1.5);
  assert.ok(Math.abs(marginAt(50, 100) - 3) < 1e-9);
  assert.ok(marginAt(50, 0) < 0.5);
  assert.ok(marginAt(50, 20) > marginAt(50, 5));
});
