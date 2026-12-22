// The proving ground: every ship of the fleet proved by one command, with no browser needed,
// no picture drawn and no model called.
//
//   node tests/prove.mjs                     every ship
//   node tests/prove.mjs falcon tardis       these ships
//
// For each ship, in a process of its own (tests/proving/ship.mjs): the contract check, its
// bounds against sizes.json, its hull's budget, the 10 cm floor probe, the walk through every
// room at 60 and at 20 frames a second, and its own tests. Then the tests every ship answers to
// together. It writes a scoreboard page for each ship and a summary of the fleet, prints one line
// a ship, and ends with status 1 if any ship failed.
//
//   --jobs N          ships proved at once (by default one a core, at most 4)
//   --out DIR         where the pages go (by default .planning/proving, which git leaves alone)
//   --no-tests        leave out the ships' own tests and the shared ones: the quick run
//   --no-check        leave out check.mjs
//   --frames 60,20    the frame rates the walk is taken at
//   --runs N          prove the fleet N times over and say whether every run came out the same
//   --keep            write tests/proving/known.json again from what this run found
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CATALOG } from '../world/ships/catalog.js';
import { shipPage, fleetPage, shipVerdict } from './proving/page.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
const VALUED = ['jobs', 'out', 'frames', 'runs', 'test-minutes'];
const flag = (name) => args.includes(`--${name}`);
const value = (name, otherwise) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : otherwise);
const asked = args.filter((arg, i) => !arg.startsWith('--') && !VALUED.includes(args[i - 1]?.slice(2)));
const jobs = Math.max(1, Number(value('jobs', Math.min(4, os.availableParallelism?.() ?? os.cpus().length))));
const out = path.resolve(value('out', path.join(root, '.planning', 'proving')));
const SHARED = ['world/ships/ships.test.mjs', 'world/ships/hullglb.test.mjs', 'world/ships/check.test.mjs', 'world/ships/doorways.test.mjs', 'world/helm.test.mjs', 'world/boarding.test.mjs', 'world/canopy.test.mjs', 'world/exits.test.mjs', 'world/cabin.test.mjs', 'world/cabin-jump.test.mjs'];

// A process run to its end: { code, out, ms }.
export function run(command, { cwd = root, most = 60 * 60000, env = {} } = {}) {
  const started = performance.now();
  return new Promise((resolve) => {
    const child = spawn(process.execPath, command, { cwd, env: { ...process.env, NODE_TEST_CONTEXT: undefined, ...env } });
    let text = '';
    child.stdout.on('data', (data) => { text += data; });
    child.stderr.on('data', (data) => { text += data; });
    const timer = setTimeout(() => child.kill('SIGKILL'), most);
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      resolve({ code: signal ? null : code, out: text, ms: Math.round(performance.now() - started) });
    });
  });
}

// Work given out to `width` hands at once, in order.
export async function pool(items, width, work) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(width, items.length) }, async () => {
    while (next < items.length) {
      const at = next;
      next += 1;
      results[at] = await work(items[at], at);
    }
  }));
  return results;
}

// One ship proved in its own process.
export async function proveShip(id, { tests = true, check = true, frames = '60,20', minutes = '30' } = {}) {
  const ran = await run([path.join(root, 'tests', 'proving', 'ship.mjs'), id, '--frames', frames, '--test-minutes', minutes, ...(tests ? [] : ['--no-tests']), ...(check ? [] : ['--no-check'])]);
  const line = ran.out.split('\n').find((entry) => entry.startsWith('PROVED '));
  if (line) return JSON.parse(line.slice(7));
  const why = `THE RIG ITSELF FAILED on ${id}: its process ${ran.code === null ? 'ran out of time' : `ended with status ${ran.code}`} and no result: ${ran.out.trim().split('\n').slice(-3).join(' / ').slice(0, 400)}`;
  return { id, name: id, ok: false, stages: { rig: { ok: false, findings: [why] } }, findings: [{ stage: 'rig', text: why }], known: [], notes: [], tighter: [], ms: ran.ms };
}

// The tests every ship answers to together, as fleet-verify.js ran them for each ship.
async function shared() {
  const files = SHARED.filter((file) => existsSync(path.join(root, file)));
  const ran = await run(['--test', '--test-reporter=tap', ...files], { env: { HERDR_WORLD_FLEET: path.join(root, 'fleet.example.json'), HERDR_WORLD_NAMES: 'off', HERDR_WORLD_KEEP: path.join(root, '.planning', 'test-keep') } });
  const count = (word) => Number(new RegExp(`^# ${word} (\\d+)`, 'm').exec(ran.out)?.[1] ?? 0);
  const failed = [...ran.out.matchAll(/^not ok \d+ - (.*)$/gm)].map((match) => match[1]).filter((name) => !name.endsWith('.test.mjs'));
  const findings = ran.code === null ? ['the shared ship tests ran out of time'] : failed.length ? failed.map((name) => `SHARED TEST FAILED: ${name}`) : ran.code === 0 ? [] : [`the shared ship tests ended with status ${ran.code}`];
  return { name: 'Shared ship tests', what: files.join(', '), ok: !findings.length, words: `${count('pass')} passed, ${count('fail')} failed, ${count('skipped')} skipped`, findings, ms: ran.ms };
}

// What of a result must be the same every run: every verdict, every leg, every count.
const print = (ship) => JSON.stringify([ship.ok, Object.entries(ship.stages).map(([key, stage]) => [key, stage.ok, stage.findings, stage.known ?? [], stage.runs?.map((walk) => [walk.rate, walk.metres, walk.seconds, walk.legs.map((leg) => [leg.name, leg.ok])]), stage.areas?.map?.((area) => [area.id, area.probes, area.kinds]), stage.rows, stage.files])]);

function keep(ships) {
  const kept = {};
  for (const ship of ships) {
    const entry = {};
    for (const hull of ship.stages.hull?.files ?? []) {
      const over = {};
      if (hull.triangles > hull.most) over.triangles = hull.triangles;
      if (hull.bytes > ship.stages.hull.limit) over.bytes = hull.bytes;
      if (Object.keys(over).length) (entry.hull ??= {})[hull.file] = over;
    }
    for (const area of ship.stages.floor?.areas ?? []) if (area.gaps) (entry.floor ??= {})[area.id] = area.kinds;
    if (Object.keys(entry).length) kept[ship.id] = entry;
  }
  const about = 'Findings on the fleet as it stands that the proving ground shows and does not fail a ship for, until there is more of one than is kept here. node tests/prove.mjs --keep writes it again from a run; read the difference before committing it.';
  writeFileSync(path.join(root, 'tests', 'proving', 'known.json'), `${JSON.stringify({ about, ships: kept }, null, 2)}\n`);
  return Object.keys(kept).length;
}

async function main() {
  const ids = asked.length ? asked : CATALOG.map((ship) => ship.id);
  const unknown = ids.filter((id) => !CATALOG.some((ship) => ship.id === id));
  if (unknown.length) {
    console.error(`No such ship: ${unknown.join(', ')}`);
    process.exitCode = 1;
    return;
  }
  const options = { tests: !flag('no-tests'), check: !flag('no-check'), frames: value('frames', '60,20'), minutes: value('test-minutes', '30') };
  const runs = Math.max(1, Number(value('runs', 1)));
  const git = (...words) => spawnSync('git', words, { cwd: root, encoding: 'utf8' }).stdout?.trim() ?? '';
  const meta = {
    command: `node tests/prove.mjs ${args.join(' ')}`.trim(), jobs, when: new Date().toISOString(),
    commit: `commit ${git('rev-parse', '--short', 'HEAD') || 'unknown'}${git('status', '--porcelain') ? ', with changes not yet committed' : ''}`,
    host: `${os.cpus().length} cores, ${Math.round(os.totalmem() / 2 ** 30)} GB, Node ${process.versions.node}, ${process.platform}`,
    gpu: 'No frame rate was read: that needs a browser and a GPU, and this rig has neither.', fleet: [],
  };
  const started = performance.now();
  let ships = [];
  const prints = [];
  const times = [];
  for (let turn = 1; turn <= runs; turn += 1) {
    const began = performance.now();
    console.log(`${runs > 1 ? `run ${turn} of ${runs}: ` : ''}proving ${ids.length} ship${ids.length > 1 ? 's' : ''}, ${jobs} at a time`);
    const fleet = options.tests && !asked.length && turn === 1 ? shared() : null;
    ships = await pool(ids, jobs, async (id) => {
      const ship = await proveShip(id, options);
      const walk = ship.stages.walk;
      console.log(`${id.padEnd(14)} ${shipVerdict(ship).toUpperCase().padEnd(6)} ${walk ? `${walk.ok ? 'WALK PASSED' : 'WALK FAILED'}, AREAS MISSED: ${walk.missed.join(', ') || 'none'} (${walk.areas - walk.missed.length} of ${walk.areas})` : 'not walked'}  ${(ship.ms / 1000).toFixed(1)} s`);
      for (const finding of ship.findings) console.log(`    FAIL ${finding.text}`);
      return ship;
    });
    if (fleet) {
      meta.fleet.push(await fleet);
      for (const stage of meta.fleet) console.log(`${stage.name.padEnd(21)} ${stage.ok ? 'OK' : 'FAILED'}  ${stage.words}  ${(stage.ms / 1000).toFixed(1)} s`);
      for (const finding of meta.fleet.flatMap((stage) => stage.findings)) console.log(`    FAIL ${finding}`);
    }
    prints.push(ships.map(print));
    times.push(performance.now() - began);
  }
  meta.ms = Math.round(performance.now() - started);
  if (runs > 1) {
    const same = prints.every((turn) => turn.every((entry, i) => entry === prints[0][i]));
    const differing = same ? [] : ids.filter((id, i) => prints.some((turn) => turn[i] !== prints[0][i]));
    meta.repeat = `${runs} runs in a row${same ? ', every ship the same every time, to the leg and the count' : `: NOT the same every time (${differing.join(', ')})`}. Each run took ${times.map((ms) => `${Math.round(ms / 1000)} s`).join(', ')}.`;
    console.log(meta.repeat);
    if (!same) process.exitCode = 1;
  }
  if (flag('keep')) console.log(`known.json written: findings kept for ${keep(ships)} ships`);
  mkdirSync(out, { recursive: true });
  for (const ship of ships) writeFileSync(path.join(out, `${ship.id}.html`), shipPage(ship, meta));
  writeFileSync(path.join(out, 'index.html'), fleetPage(ships, meta));
  writeFileSync(path.join(out, 'results.json'), `${JSON.stringify({ run: meta, ships: ships.map(({ map, ...ship }) => ship) }, null, 1)}\n`);
  const failed = ships.filter((ship) => !ship.ok);
  const known = ships.filter((ship) => ship.ok && ship.known.length);
  const areas = ships.reduce((sum, ship) => sum + (ship.stages.walk?.areas ?? 0), 0);
  const missed = ships.reduce((sum, ship) => sum + (ship.stages.walk?.missed.length ?? 0), 0);
  const fleetOk = meta.fleet.every((stage) => stage.ok);
  console.log(`${ships.length - failed.length} of ${ships.length} ships proved${known.length ? ` (${known.length} with findings kept as known)` : ''}, ${areas - missed} of ${areas} areas walked, in ${(meta.ms / 1000).toFixed(0)} s. No model was called.`);
  if (failed.length) console.log(`FAILED: ${failed.map((ship) => ship.id).join(', ')}`);
  console.log(`Scoreboards: ${path.join(out, 'index.html')}`);
  if (failed.length || !fleetOk) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
