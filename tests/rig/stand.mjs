// A bridge of its own for the rig, over a fleet that does not exist: one machine named from
// fleet.example.json, one space for each ship asked for, two sessions in each, and a stand-in for
// Herdr's command that only ever reads them out. Its home, its fleet, its keep and its command are
// a scratch folder that goes when it is closed, so any checkout can walk any ship and no running
// Herdr, no saved setting and no other machine is touched.
//
//   const bridge = await stand(['kestrel']);        // { base, port, root, close() }
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { hostname, tmpdir } from 'node:os';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const OWNERS = 4180;                         // the port of the owner's own bridge: never the rig's

// Herdr's command, as far as the bridge asks it: its version, the list of machines, the snapshot, a session's screen.
const HERDR = `#!/usr/bin/env node
import { readFileSync } from 'node:fs';
const [group, cmd, pane] = process.argv.slice(2);
const { screens, ...snapshot } = JSON.parse(readFileSync(new URL('state.json', import.meta.url)));
snapshot.panes = snapshot.agents;
Object.assign(snapshot, { version: '0.9.5' });
if (group === '--version') console.log('herdr 0.9.5');
else if (group === 'machine' && cmd === 'list') console.log('[]');
else if (group === 'api' && cmd === 'snapshot') console.log(JSON.stringify({ result: { snapshot } }));
else if (group === 'agent' && cmd === 'read') console.log(screens[pane] ?? '');
else process.exitCode = 1;
`;

// The machine, its spaces and what the bridge keeps of their berths. Neither session waits on the
// owner, so no question, beacon or salute stands about the ship while it is walked.
export function madeUp(ships, example, host) {
  const [first] = example.machines;
  const machine = { ...first, slot: ships.length > 4 ? 'near-left' : first.slot, berths: ships.length > 4 ? 8 : 4, match: [host.split('.')[0].toLowerCase()] };
  const state = { workspaces: [], tabs: [], agents: [], screens: {} };
  const kept = {};
  ships.forEach((ship, i) => {
    const w = `w${i + 1}`;
    state.workspaces.push({ workspace_id: w, label: `Sample ${i + 1}`, number: i + 1 });
    ['working', 'idle'].forEach((agent_status, k) => {
      const [tab_id, pane_id] = [`${w}:t${k + 1}`, `${w}:p${k + 1}`];
      state.tabs.push({ workspace_id: w, tab_id });
      state.agents.push({ workspace_id: w, tab_id, pane_id, agent_status, name: `Sample ${i + 1}${'ab'[k]}`, agent: 'agent', cwd: '/sample', focused: false, state_change_seq: k + 1 });
      state.screens[pane_id] = 'A made-up session.';
    });
    kept[w] = { ship, slot: i, label: `Sample ${i + 1}`, system: `Sample ${i + 1}`, chosen: true };
  });
  return { fleet: { ...example, machines: [machine], names: false }, state, berths: { [machine.id]: kept } };
}

async function freePort() {
  const socket = createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise((done) => socket.close(done));
  return port;
}

// Up to eight ships at once, a bay's worth. `root` is the checkout served, this one unless said.
export async function stand(ships, { port = null, root = ROOT } = {}) {
  if (!ships.length || ships.length > 8) throw new Error(`stand: one to eight ships, not ${ships.length}`);
  const on = port ?? await freePort();
  if (on === OWNERS) throw new Error(`stand: port ${OWNERS} is the owner's own bridge`);
  const home = mkdtempSync(path.join(tmpdir(), 'world-rig-'));
  const { fleet, state, berths } = madeUp(ships, JSON.parse(readFileSync(path.join(root, 'fleet.example.json'))), hostname());
  mkdirSync(path.join(home, 'keep'));
  const put = (name, body) => writeFileSync(path.join(home, name), JSON.stringify(body), { mode: 0o600 });
  put('fleet.json', fleet);
  put('state.json', state);
  put('keep/berths.json', berths);
  writeFileSync(path.join(home, 'herdr.mjs'), HERDR, { mode: 0o700 });
  const child = spawn(process.execPath, [path.join(root, 'bridge', 'server.mjs')], {
    cwd: root,
    env: { PATH: process.env.PATH, HOME: home, PORT: String(on), HERDR_BIN: path.join(home, 'herdr.mjs'), HERDR_WORLD_NAMES: 'off', HERDR_WORLD_FLEET: path.join(home, 'fleet.json'), HERDR_WORLD_KEEP: path.join(home, 'keep') },
  });
  const closed = once(child, 'close');
  let said = '';
  child.stderr.on('data', (chunk) => { said += chunk; });
  const close = async () => {
    process.off('exit', drop);
    child.kill();
    await closed;
    rmSync(home, { recursive: true, force: true });
  };
  const drop = () => {
    child.kill();
    rmSync(home, { recursive: true, force: true });
  };
  process.on('exit', drop);
  const base = `http://127.0.0.1:${on}`;
  await new Promise((resolve, reject) => {
    child.stdout.on('data', (chunk) => { if (chunk.toString().includes(base)) resolve(); });
    child.once('error', reject);
    child.once('close', () => reject(new Error(said || 'the bridge stopped at startup')));
  });
  return { base, port: on, root, close };
}
