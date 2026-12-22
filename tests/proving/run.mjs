// The proving ground: every ship of the fleet checked by one command, with no model asked anything.
//
//   node tests/proving/run.mjs                     every ship, all of it
//   node tests/proving/run.mjs kestrel tie         these
//   node tests/proving/run.mjs --still             the part that needs no browser
//   node tests/proving/run.mjs --walk              the walks alone
//   node tests/proving/run.mjs --walk --runs 5     five times over, naming every leg that differs
//
//   --out <dir>    where the scoreboard goes (.planning/proving); index.html there has a line a ship
//   --jobs <n>     ships checked at once without a browser (2); the walks go one after another
//   --load <n>     no walk starts while the machine's 1-minute load is over this (40; 0 for any)
//   --again        keep what is in the folder and run only what is missing there
//
// Exit 0: every ship asked for is proven. 1: a fault, each named. 2: the command was wrong.
// 3: no fault, but something was not run, which is never a pass.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { loadavg } from 'node:os';
import path from 'node:path';
import { still, ROOT } from './still.mjs';
import { walk, pace } from './walk.mjs';
import { verdict, pages, steadiness } from './report.mjs';

const usage = (why) => {
  console.error(`${why}\nusage: node tests/proving/run.mjs [ship ...] [--still | --walk] [--runs n] [--out dir] [--jobs n] [--load n] [--again]`);
  process.exit(2);
};
const fleet = Object.keys(JSON.parse(readFileSync(path.join(ROOT, 'world', 'ships', 'sizes.json'))));
const asked = { out: path.join(ROOT, '.planning', 'proving'), jobs: 2, load: 40, runs: 1 };
const named = [];
for (let args = process.argv.slice(2); args.length;) {
  const word = args.shift();
  if (['--still', '--walk', '--again'].includes(word)) asked[word.slice(2)] = true;
  else if (word === '--out') asked.out = path.resolve(args.shift() ?? usage('--out needs a folder'));
  else if (['--jobs', '--load', '--runs'].includes(word)) {
    const n = Number(args.shift());
    if (!Number.isFinite(n) || n < (word === '--load' ? 0 : 1)) usage(`${word} needs a number`);
    asked[word.slice(2)] = n;
  } else if (word.startsWith('-')) usage(`${word} is no option`);
  else if (!fleet.includes(word)) usage(`${word} is no ship: ${fleet.join(', ')}`);
  else named.push(word);
}
if (asked.still && asked.walk) usage('--still and --walk are two halves; leave both out for the whole');
const ships = named.length ? [...new Set(named)] : fleet;
const load = () => +loadavg()[0].toFixed(1);

const kept = path.join(asked.out, 'report.json');
const told = { began: new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) + ' ' + new Date().toLocaleTimeString('en-US', { timeZoneName: 'short' }).split(' ').at(-1), pace: null, ships: {} };
if (asked.again && existsSync(kept)) Object.assign(told, JSON.parse(readFileSync(kept)));
for (const ship of ships) told.ships[ship] ??= { ship, still: null, walks: [], held: null };
const save = () => {
  mkdirSync(asked.out, { recursive: true });
  writeFileSync(kept, JSON.stringify(told, null, 1));
  for (const [file, text] of pages(told)) writeFileSync(path.join(asked.out, file), text);
};
const line = (row) => {
  const { word, faults } = verdict(row, asked);
  console.log(`${row.ship.padEnd(14)} ${word}`);
  for (const { kind, whose, what } of faults) console.log(`    ${whose === 'ship' ? '' : `(${whose}) `}${kind}: ${what}`);
};

const began = Date.now();
if (!asked.walk) {
  const queue = ships.filter((ship) => !told.ships[ship].still);
  console.log(`no browser: ${queue.length} ships, ${asked.jobs} at once, load ${load()}`);
  await Promise.all(Array.from({ length: asked.jobs }, async () => {
    while (queue.length) {
      const ship = queue.shift();
      const at = load();
      told.ships[ship].still = { ...await still(ship), load: at };
      save();
      line(told.ships[ship]);
    }
  }));
}
if (!asked.still) {
  const busy = () => asked.load > 0 && load() > asked.load;
  for (let run = 0; run < asked.runs; run += 1) {
    for (const ship of ships) {
      const row = told.ships[ship];
      if (row.walks.length > run) continue;
      const at = load();
      if (busy()) {
        row.held = `load ${at}, over ${asked.load}`;
        continue;
      }
      told.pace ??= await pace().catch((error) => ({ failed: error.message }));
      row.held = null;
      row.walks.push({ load: at, ...await walk(ship) });
      save();
      line(row);
    }
  }
}
save();
const rows = ships.map((ship) => ({ ship, ...verdict(told.ships[ship], asked) }));
const of = (state) => rows.filter((row) => row.state === state);
if (asked.runs > 1) for (const text of steadiness(ships.map((ship) => told.ships[ship]))) console.log(text);
console.log(`\n${of('proven').length} of ${ships.length} ships proven, ${of('fault').length} with a fault${of('fault').length ? ` (${of('fault').map((row) => row.ship).join(', ')})` : ''}, ${of('not run').length} not run in full${of('not run').length ? ` (${of('not run').map((row) => row.ship).join(', ')})` : ''}; ${Math.round((Date.now() - began) / 1000)} s, load ${load()}; no model was asked anything`);
console.log(`scoreboard: ${path.join(asked.out, 'index.html')}`);
process.exit(of('fault').length ? 1 : of('not run').length ? 3 : 0);
