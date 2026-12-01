// Every flying ship's way out of the hangar is laid within the time a ship spools up on its berth,
// so a take-off never waits for its way, even one asked for as the page loads (waytime.mjs lays
// each as the page's worker would and times it, the least of a few runs). Each ship is tried in
// the bay the storyboard berths it in, or on the far left, the bay hardest to leave; the Falcon,
// whose way once took longest, in every bay. Each try is a test of its own, so none runs long.
//
//   node --test world/waytime.test.mjs
//   node world/waytime.mjs                           the whole table: every ship in every bay
import test from 'node:test';
import assert from 'node:assert/strict';
const { FLYING, berthedIn, layTimed } = await import('./waytime.mjs');
const { STORYBOARD, BAYS } = await import('./flightkit.mjs');

// Milliseconds a way may take to lay: sorties.js WIND, the seconds a ship spools up before it
// lifts. On a busy machine the slowest of these took about half a second, an eighth of it
// (2026-11-29).
const BUDGET = 4000;
const RUNS = 3;

const tried = FLYING.map((id) => [id, Object.keys(STORYBOARD).find((slot) => STORYBOARD[slot].includes(id)) ?? 'far-left']);
for (const slot of Object.keys(BAYS)) if (!tried.some(([id, at]) => id === 'falcon' && at === slot)) tried.push(['falcon', slot]);

for (const [id, slot] of tried) {
  test(`the way out of the hangar for ${id} in ${slot} is laid, clear, within the time it spools up`, () => {
    const { ms, way } = layTimed(berthedIn(id, slot), id, RUNS);
    assert.ok(way.clear, `no clear way: ${id} in ${slot}`);
    assert.ok(ms <= BUDGET, `over ${BUDGET} ms: ${id} in ${slot}: ${ms.toFixed(0)} ms`);
  });
}
