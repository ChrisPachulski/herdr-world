// Every ship's take-off and homecoming through the hangar with the fleet shuffled into the bays
// (seeded: shuffle 2), flown and sampled every frame as sortiepaths.test.mjs does the storyboard's.
//
//   node --test world/sortiepaths-shuffled2.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
const { testHangar } = await import('./sortiepaths.mjs');

testHangar(test, assert, 2);
