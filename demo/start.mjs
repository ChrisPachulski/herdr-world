// Starts herdr-world on the made-up fleet (tasks.mjs), with no Herdr and no way to reach one.
//
// The bridge is the real one. What it is given is not: its herdr command is demo/herdr.mjs, its
// home, its fleet file and its keep folder are in a scratch folder of its own, naming is off, and
// it is handed none of this shell's environment. Its PATH holds nothing, so neither a real herdr
// nor hc nor ssh can be started by it, and no made-up machine has an address to connect to.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { hostname, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FLEET } from './tasks.mjs';
import { LAUNCHERS } from './play.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const quoted = (text) => "'" + text.replaceAll("'", "'\\''") + "'";

// The fleet file of the demo: the machines of fleet.example.json, filled. The first stands for the
// machine it runs on, and the others match labels no host can have (they hold spaces).
export function demoFleet(example, host) {
  return {
    ships: example.ships, demo: true, names: false, launchers: LAUNCHERS,
    launcherInfo: { claude: { engine: 'Claude', checks: 'reviewed', says: 'Starts another made-up session. Nothing is run.', runs: 'claude' } },
    machines: FLEET.map(({ id, name, slot }, i) => {
      const seat = example.machines.find((machine) => machine.slot === slot);
      return { id, name, short: name, slot, accent: seat.accent, berths: seat.berths, match: [i ? 'demo fleet ' + id : host] };
    }),
  };
}

// The ships the made-up spaces start on, as the bridge keeps them.
export const demoBerths = () => Object.fromEntries(FLEET.map((machine) => [machine.id, Object.fromEntries(machine.spaces.map(({ id, label, ship, slotAt }) => [id, { ship, slot: slotAt, label, system: label, chosen: true }]))]));

async function free(port) {
  const probe = createServer();
  probe.listen(port, '127.0.0.1');
  try {
    await once(probe, 'listening');
  } catch {
    return 0;
  }
  const got = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  return got;
}

// Starts it, and gives { base, folder, log, child, stop } once the bridge answers. `port` 0 or none
// takes the first free port from 4280, away from a real bridge's 4180 (not 4190: browsers refuse it). `still` holds the fleet at
// the moment it starts, for pictures; `start` is when its clock began.
export async function startDemo({ port = 0, still = false, start = Date.now(), graphics = null, env = {}, onLine = () => {} } = {}) {
  let at = port ? await free(port) : 0;
  if (port && !at) throw new Error('port ' + port + ' is taken');
  for (let next = 4280; !at && next < 4300; next += 1) at = await free(next);
  at ||= await free(0);
  const folder = mkdtempSync(join(tmpdir(), 'herdr-world-demo-'));
  const keep = join(folder, 'keep');
  const empty = join(folder, 'path');
  for (const made of [keep, empty]) mkdirSync(made, { mode: 0o700 });
  const write = (file, value) => writeFileSync(join(folder, file), JSON.stringify(value, null, 2) + '\n', { mode: 0o600 });
  write('demo.json', { start, ...(still && { still: start }) });
  write('fleet.json', demoFleet(JSON.parse(readFileSync(join(root, 'fleet.example.json'), 'utf8')), hostname().split('.')[0].toLowerCase()));
  write('keep/berths.json', demoBerths());
  if (graphics) write('keep/graphics.json', { level: graphics });
  const log = join(folder, 'input.jsonl');
  writeFileSync(log, '', { mode: 0o600 });
  const bin = join(folder, 'herdr');
  writeFileSync(bin, '#!/bin/sh\nexec ' + [process.execPath, join(root, 'demo', 'herdr.mjs'), folder].map(quoted).join(' ') + ' "$@"\n');
  chmodSync(bin, 0o700);
  const kept = Object.fromEntries(['TZ', 'LANG', 'LC_ALL', 'HERDR_WORLD_ANY_ACCOUNT'].filter((name) => process.env[name] !== undefined).map((name) => [name, process.env[name]]));
  const child = spawn(process.execPath, [join(root, 'bridge', 'server.mjs')], {
    cwd: folder,
    env: { ...kept, ...env, PATH: empty, HOME: folder, PORT: String(at), HERDR_BIN: bin, HERDR_WORLD_NAMES: 'off', HERDR_WORLD_FLEET: join(folder, 'fleet.json'), HERDR_WORLD_KEEP: keep },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const closed = once(child, 'close');
  // The log of what was sent stays when anything was; the rest of the scratch folder goes.
  const tidy = () => {
    if (!readFileSync(log, 'utf8')) rmSync(folder, { recursive: true, force: true });
    else for (const name of readdirSync(folder)) if (name !== 'input.jsonl') rmSync(join(folder, name), { recursive: true, force: true });
  };
  const stop = async () => {
    child.kill();
    await closed;
    try {
      tidy();
    } catch {
      // The folder has gone already.
    }
  };
  const base = 'http://127.0.0.1:' + at;
  let said = '';
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => {
    said = (said + chunk).slice(-4000);
    onLine(String(chunk));
  });
  try {
    await new Promise((resolve, reject) => {
      child.stdout.on('data', () => said.includes(base) && resolve());
      closed.then(() => reject(new Error('the bridge stopped at start-up: ' + said.trim())));
      child.once('error', reject);
    });
  } catch (error) {
    await stop().catch(() => {});
    throw error;
  }
  return { base, port: at, folder, log, child, closed, stop };
}
