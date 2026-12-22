// An isolated bridge. Its entire fleet lives in a scratch folder, including the CLI it invokes.
// No real profiles, ssh targets, naming calls, terminal input or saved settings.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { hostname, tmpdir } from 'node:os';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);

export async function fixture(t) {
  const home = mkdtempSync(join(tmpdir(), 'world-fixture-'));
  const write = (file, body) => {
    writeFileSync(join(home, file + '.part'), JSON.stringify(body));
    renameSync(join(home, file + '.part'), join(home, file));
  };
  const fleet = JSON.parse(readFileSync(new URL('fleet.example.json', root)));
  const machine = { ...fleet.machines[0], id: 'demo', name: 'DEMO', short: 'DEMO', match: [hostname().split('.')[0].toLowerCase()] };
  write('fleet.json', { ...fleet, machines: [machine], names: false, ships: ['kestrel', 'mule', 'wasp', 'anvil'] });
  const state = {
    workspaces: [{ workspace_id: 'w1', label: 'Synthetic', number: 1 }],
    tabs: [1, 2].map((n) => ({ workspace_id: 'w1', tab_id: 'w1:t' + n })),
    agents: ['blocked', 'working'].map((agent_status, i) => ({
      workspace_id: 'w1', tab_id: 'w1:t' + (i + 1), pane_id: 'w1:p' + (i + 1), agent_status,
      name: ['Alpha', 'Beta'][i], agent: 'agent', cwd: '/sample', focused: false, state_change_seq: i + 1,
    })),
    screens: { 'w1:p1': 'Read A?\n1. Yes\n2. No', 'w1:p2': 'Working on the sample.' },
  };
  const save = () => write('state.json', state);
  save();
  const log = join(home, 'input');
  const inputs = () => existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').map((s) => JSON.parse(s)) : [];
  const bin = join(home, 'agent.mjs');
  writeFileSync(bin, `#!/usr/bin/env node
import { readFileSync, appendFileSync } from 'node:fs';
const [group, cmd, pane, ...args] = process.argv.slice(2);
const { screens, ...snapshot } = JSON.parse(readFileSync(new URL('state.json', import.meta.url)));
snapshot.panes = snapshot.agents;
// As Herdr 0.9.5 does: it names its version when asked, and in every snapshot.
snapshot.version ??= '0.9.5';
snapshot.protocol ??= 22;
if (group === '--version') console.log('herdr 0.9.5');
else if (group === 'machine' && cmd === 'list') console.log('[]');
else if (group === 'api' && cmd === 'snapshot') console.log(JSON.stringify({ result: { snapshot } }));
else if (group === 'agent' && cmd === 'read') console.log(screens[pane]);
else if (group === 'agent' && ['send-keys', 'prompt'].includes(cmd)) {
  appendFileSync(new URL('input', import.meta.url), JSON.stringify({ cmd, pane, args }) + '\\n');
  console.log('{}');
} else process.exitCode = 1;
`, { mode: 0o700 });
  const socket = createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const port = socket.address().port;
  await new Promise((resolve) => socket.close(resolve));
  const base = 'http://127.0.0.1:' + port;
  const child = spawn(process.execPath, [fileURLToPath(new URL('bridge/server.mjs', root))], {
    env: { PATH: process.env.PATH, HOME: home, PORT: String(port), HERDR_BIN: bin, HERDR_WORLD_NAMES: 'off',
      HERDR_WORLD_FLEET: join(home, 'fleet.json'), HERDR_WORLD_KEEP: join(home, 'keep') },
  });
  const closed = once(child, 'close');
  t.after(async () => {
    child.kill();
    await closed;
    rmSync(home, { recursive: true, force: true });
  });
  process.once('exit', () => child.kill());
  let logText = '';
  child.stderr.on('data', (chunk) => { logText += chunk; });
  await new Promise((resolve, reject) => {
    child.stdout.on('data', (chunk) => { if (chunk.toString().includes(base)) resolve(); });
    child.once('error', reject);
    child.once('close', () => reject(new Error(logText || 'Bridge stopped at startup')));
  });
  return { base, state, save, inputs };
}

export async function connect(t, base) {
  const html = await (await fetch(base)).text();
  const token = html.match(/herdr-world-token" content="([0-9a-f]+)"/)?.[1];
  if (!token) throw Error('The isolated bridge did not give this account its page');
  const response = await fetch(base + '/events?t=' + token);
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  t.after(() => reader.cancel().catch(() => {}));
  let buffer = '';
  async function until(predicate) {
    for (;;) {
      const at = buffer.indexOf('\n\n');
      if (at === -1) {
        const { value, done } = await reader.read();
        if (done) throw Error('Bridge stream ended');
        buffer += value;
        continue;
      }
      const frame = buffer.slice(0, at);
      buffer = buffer.slice(at + 2);
      if (!frame.startsWith('data: ')) continue;
      const agent = JSON.parse(frame.slice(6)).machines[0].workspaces[0]?.agents[0];
      if (agent && predicate(agent)) return agent;
    }
  }
  const keys = (body) => fetch(base + '/api/keys', {
    method: 'POST', headers: { 'x-herdr-world': token, origin: base, 'content-type': 'application/json' },
    body: JSON.stringify({ machine: 'demo', pane: 'w1:p1', keys: ['1'], ...body }),
  });
  return { until, keys };
}

// Any bridge, started on a free port with the environment given and nothing else of the
// caller's: `args` after server.mjs, `ready` the words in its output that say it is up. Gives
// its address, what it has said, `until` (the next fleet picture `wanted` gives something
// for) and `post` (a request as the page makes one).
export async function startBridge(t, { args = [], env = {}, ready }) {
  const socket = createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const port = socket.address().port;
  await new Promise((resolve) => socket.close(resolve));
  const base = 'http://127.0.0.1:' + port;
  const child = spawn(process.execPath, [fileURLToPath(new URL('bridge/server.mjs', root)), ...args], { env: { PATH: process.env.PATH, PORT: String(port), ...env } });
  const closed = once(child, 'close');
  t.after(async () => {
    child.kill();
    await closed;
  });
  // A test run cut short never reaches its after hooks: the bridge must not outlive it.
  process.once('exit', () => child.kill());
  let said = '';
  child.stderr.on('data', (chunk) => { said += chunk; });
  await new Promise((resolve, reject) => {
    child.stdout.on('data', (chunk) => {
      said += chunk;
      if (said.includes(ready ?? base)) resolve();
    });
    child.once('error', reject);
    child.once('close', () => reject(new Error(said || 'Bridge stopped at startup')));
  });
  const token = (await (await fetch(base)).text()).match(/herdr-world-token" content="([0-9a-f]+)"/)?.[1];
  if (!token) throw Error('The bridge did not give this account its page');
  const reader = (await fetch(base + '/events?t=' + token)).body.pipeThrough(new TextDecoderStream()).getReader();
  t.after(() => reader.cancel().catch(() => {}));
  let buffer = '';
  async function until(wanted) {
    for (;;) {
      const end = buffer.indexOf('\n\n');
      if (end === -1) {
        const { value, done } = await reader.read();
        if (done) throw Error('Bridge stream ended');
        buffer += value;
        continue;
      }
      const frame = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      const found = frame.startsWith('data: ') ? wanted(JSON.parse(frame.slice(6))) : null;
      if (found) return found;
    }
  }
  const post = (path, body, more = {}) => fetch(base + path, {
    method: 'POST', headers: { 'x-herdr-world': token, origin: base, 'content-type': 'application/json', ...more.headers }, body: more.raw ?? JSON.stringify(body),
  });
  return { base, token, said: () => said, until, post };
}
