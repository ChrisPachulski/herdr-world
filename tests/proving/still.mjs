// The part of the proving ground that needs no browser: the ship's contract (world/ships/check.mjs),
// its own tests, and what measure.mjs measures, each in a process of its own.
//
// A fault is { kind, whose, what }: `whose` is ship, or walk where the walk could not find its way
// over the plan alone, or run where nothing could be asked.
import { spawn } from 'node:child_process';
import { readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const HEAVY = 2_500_000;                     // bytes a hull.glb may weigh: 2.5 MB
export const MODEL = 40_000;                        // triangles a hull modelled in Blender may have
export const FALL = 3;                              // places of a room named in one fault, at most
const HOUR = 10 * 60 * 1000;                        // a process that has not answered in ten minutes is stopped

// Floors that are meant to be off what is drawn, each with why.
export const MEANT = {
  tardis: [{ area: 'zero', at: [0, -73.625], r: 1.2, why: 'the zero field holds whoever walks into it up off the floor' }],
};

export function ran(args, { cwd = ROOT, most = HOUR } = {}) {
  return new Promise((done) => {
    const child = spawn(process.execPath, args, { cwd, env: { ...process.env, NODE_OPTIONS: '', HERDR_WORLD_FLEET: path.join(cwd, 'fleet.example.json'), HERDR_WORLD_NAMES: 'off' } });
    let out = '';
    let err = '';
    child.stdout.on('data', (chunk) => { out += chunk; });
    child.stderr.on('data', (chunk) => { err += chunk; });
    const timer = setTimeout(() => child.kill('SIGKILL'), most);
    child.once('error', (error) => { clearTimeout(timer); done({ code: null, out, err: error.message }); });
    child.once('close', (code, signal) => { clearTimeout(timer); done({ code, signal, out, err }); });
  });
}

const last = (text) => String(text).trim().split('\n').map((line) => line.trim()).filter(Boolean);

export function contractFaults({ code, out, err }) {
  const failed = last(out).filter((line) => line.startsWith('FAIL')).map((line) => ({ kind: 'contract', whose: 'ship', what: line.slice(6) }));
  if (failed.length || code === 0) return failed;
  return [{ kind: 'contract', whose: 'ship', what: `check.mjs stopped: ${last(err).find((line) => /Error/.test(line)) ?? last(err)[0] ?? 'it said nothing'}` }];
}

// Node's own report of the tests (TAP): how many ran, and the ones that failed.
export function testFaults({ code, out, err }) {
  const count = (word) => Number(out.match(new RegExp(`^# ${word} (\\d+)`, 'm'))?.[1] ?? 0);
  const failed = [...out.matchAll(/^\s*not ok \d+ - (.+)$/gm)].map((hit) => hit[1]).filter((name) => !/\.test\.mjs$/.test(name));
  const faults = [...new Set(failed)].map((name) => ({ kind: 'test', whose: 'ship', what: `its own test fails: ${name}` }));
  if (code !== 0 && !faults.length) faults.push({ kind: 'test', whose: 'ship', what: `its own tests stopped: ${last(err)[0] ?? last(out).at(-1) ?? 'they said nothing'}` });
  return { ran: count('tests'), passed: count('pass'), faults };
}

// What a leg that was not walked says of the ship, from the walk's own words for it (aboard.mjs).
export function legFault(why) {
  if (/^no way on/.test(why)) return { kind: 'cut off', whose: 'ship' };
  if (/^the door/.test(why)) return { kind: 'door', whose: 'ship' };
  if (/^stopped/.test(why)) return { kind: 'stopped', whose: 'walk' };
  return { kind: 'control', whose: 'ship' };
}

export function measuredFaults(got) {
  const faults = [];
  const fault = (kind, whose, what) => faults.push({ kind, whose, what });
  if (!got.kept) fault('bounds', 'ship', 'world/ships/sizes.json has no line for it');
  else {
    const off = Object.keys(got.bounds).filter((side) => got.bounds[side] !== got.kept[side]);
    if (off.length) fault('bounds', 'ship', `its bounds are not the ones in world/ships/sizes.json: ${off.map((side) => `${side} is ${got.bounds[side]} m, kept as ${got.kept[side]}`).join(', ')}`);
  }
  if (got.model) {
    if (got.model.bytes > HEAVY) fault('budget', 'ship', `hull.glb is ${got.model.bytes.toLocaleString('en-US')} bytes, ${(got.model.bytes - HEAVY).toLocaleString('en-US')} over the ${HEAVY.toLocaleString('en-US')} line`);
    if (got.model.triangles > MODEL) fault('budget', 'ship', `hull.glb has ${got.model.triangles.toLocaleString('en-US')} triangles, over the ${MODEL.toLocaleString('en-US')} line`);
  }
  if (got.doors && !got.doors.moved) fault('door', 'ship', 'opening the doors moves no part of the hull or the room');
  for (const { id, probed, off } of got.floor) {
    const meant = (MEANT[got.id] ?? []).filter((entry) => entry.area === id);
    const wrong = off.filter(([x, , z]) => !meant.some(({ at, r }) => Math.hypot(x - at[0], z - at[1]) <= r));
    if (!wrong.length) continue;
    const none = wrong.filter((entry) => entry[3] === null).length;
    const most = wrong.filter((entry) => entry[3] !== null).sort((a, b) => Math.abs(b[3]) - Math.abs(a[3]))[0];
    fault('floor', 'ship', `room ${id}: ${wrong.length} of ${probed.toLocaleString('en-US')} places have no floor drawn within 5 cm of the plan's${most ? `, the furthest ${Math.abs(most[3] * 100).toFixed(0)} cm ${most[3] < 0 ? 'under' : 'over'} it` : ''}${none ? `, ${none} with none within half a metre` : ''}: ${wrong.slice(0, FALL).map((entry) => `(${entry.slice(0, 3).join(', ')})`).join(' ')}${wrong.length > FALL ? ' ...' : ''}`);
  }
  for (const { id, why } of got.dry.missed) {
    const { kind, whose } = legFault(why);
    fault(kind, whose, `room ${id} was not got to over the plan alone: ${why}`);
  }
  return faults;
}

// Everything of one ship that needs no browser: { ship, seconds, contract, tests, measured, faults }.
export async function still(ship) {
  const began = Date.now();
  const folder = path.join(ROOT, 'world', 'ships', ship);
  const files = existsSync(folder) ? readdirSync(folder).filter((file) => file.endsWith('.test.mjs')).map((file) => path.join(folder, file)) : [];
  const contract = await ran(['world/ships/check.mjs', ship]);
  const tests = files.length ? testFaults(await ran(['--test', '--test-concurrency=1', '--test-reporter=tap', ...files])) : { ran: 0, passed: 0, faults: [{ kind: 'test', whose: 'run', what: 'it has no tests of its own' }] };
  const asked = await ran(['tests/proving/measure.mjs', ship]);
  const faults = [...contractFaults(contract), ...tests.faults];
  let measured = null;
  try {
    measured = JSON.parse(last(asked.out).at(-1));
    faults.push(...measuredFaults(measured));
  } catch {
    faults.push({ kind: 'measure', whose: asked.signal ? 'run' : 'ship', what: `it could not be measured: ${last(asked.err).find((line) => /Error/.test(line)) ?? asked.signal ?? 'nothing was said'}` });
  }
  return {
    ship,
    seconds: +((Date.now() - began) / 1000).toFixed(1),
    contract: last(contract.out).slice(1),
    tests: { files: files.length, ran: tests.ran, passed: tests.passed },
    measured: measured && { ...measured, floor: measured.floor.map(({ id, probed, edges, treads, off }) => ({ id, probed, edges, treads, off: off.length })) },
    faults,
  };
}
