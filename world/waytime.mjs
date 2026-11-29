// How long each ship's way out of the hangar takes to lay (airway.js wayFor), measured in node as
// the page's worker lays it: the question sorties.js sends through routes.js to routeworker.js is
// taken as it is sent, copied as a message is, and laid here several times, the least kept.
// waytime.test.mjs holds every ship's way to a budget with it.
//
//   node world/waytime.mjs                          every flying ship in every bay, as a table
//   RUNS=5 SHIPS=falcon,bebop node world/waytime.mjs
//   OUT=<file.json> node world/waytime.mjs          the table's numbers and each way laid, kept
//
// A ship in a bay: the storyboard's hangar with that ship moved to that bay (STORYBOARD of
// flightkit.mjs), so it has neighbours, boards and cables round it as it would.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const K = await import('./flightkit.mjs');
const { wayFor, askOf, wayData } = await import('./airway.js');
const { SHIPS, STORYBOARD, BAYS } = K;

// The ships that fly: one that leaves by fading from its berth has no way.
export const FLYING = SHIPS.filter((ship) => ship.depart?.style !== 'vanish').map((ship) => ship.id);

// The storyboard's hangar with `id` berthed in the bay `slot`.
export function berthedIn(id, slot) {
  const docked = {};
  for (const [bay, ships] of Object.entries(STORYBOARD)) docked[bay] = ships.filter((ship) => ship !== id);
  docked[slot] = [...(docked[slot] ?? []), id];
  return docked;
}

// Stands in for the page's worker (routeworker.js): what routes.js sends it is laid here, timed,
// and answered at once.
const laid = [];
let runs = 1;
class Timed {
  postMessage(message) {
    const { plan, ask } = structuredClone(message);
    let least = Infinity;
    let way = null;
    for (let run = 0; run < runs; run += 1) {
      const from = performance.now();
      way = wayData(wayFor(plan, askOf(ask)));
      least = Math.min(least, performance.now() - from);
    }
    laid.push({ id: ask.own.id, ms: least, way });
    this.onmessage({ data: { way } });
  }
}

// Lay the way of the ship `id` in the layout `docked`, `times` over: { ms (the least), way (as
// routeworker.js answers), berth }. The ship is left on its berth as it stood.
export function layTimed(docked, id, times = 3) {
  const worker = globalThis.Worker;
  globalThis.Worker = Timed;
  laid.length = 0;
  runs = times;
  try {
    const { placed, sorties } = K.standLayout(docked);
    const entry = placed.find((item) => item.id === id);
    const key = `${entry.machine}:${entry.id}`;
    if (!sorties.launch(key, 'test')) throw new Error(`${id} would not take off`);
    const found = laid.find((item) => item.id === id);
    if (!found) throw new Error(`${id} asked for no way`);
    sorties.skip(key);
    sorties.recall(key);
    sorties.land(key);
    return { ms: found.ms, way: found.way, berth: entry.berth };
  } finally {
    if (worker === undefined) delete globalThis.Worker;
    else globalThis.Worker = worker;
  }
}

// A way in a few words, and a mark that is the same only for the same way.
export const markOf = (way) => createHash('sha1').update(JSON.stringify(way)).digest('hex').slice(0, 10);
export const wordsOf = (way) => (way.clear ? `ring ${way.ring} line ${way.line}${way.long ? ' long' : ''} back ${way.back} up ${way.height.toFixed(1)}` : 'none clear');

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const times = Number(process.env.RUNS ?? 3);
  const ships = process.env.SHIPS ? process.env.SHIPS.split(',') : FLYING;
  const slots = Object.keys(BAYS);
  const rows = [];
  console.log(`milliseconds to lay each way, the least of ${times}; * the bay the storyboard berths it in`);
  console.log(['ship'.padEnd(14), ...slots.map((slot) => slot.padStart(12)), 'most'.padStart(8)].join(''));
  for (const id of ships) {
    const row = { id, bays: {} };
    for (const slot of slots) {
      const { ms, way, berth } = layTimed(berthedIn(id, slot), id, times);
      row.bays[slot] = { ms, tier: berth.tier, mark: markOf(way), words: wordsOf(way), way };
    }
    row.most = Math.max(...slots.map((slot) => row.bays[slot].ms));
    rows.push(row);
    console.log([id.padEnd(14), ...slots.map((slot) => `${row.bays[slot].ms.toFixed(0)}${STORYBOARD[slot].includes(id) ? '*' : ''}`.padStart(12)), row.most.toFixed(0).padStart(8)].join(''));
  }
  const slowest = [...rows].sort((a, b) => b.most - a.most);
  console.log(`slowest: ${slowest.slice(0, 5).map((row) => `${row.id} ${row.most.toFixed(0)}`).join(', ')}`);
  if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify({ runs: times, rows }));
}
