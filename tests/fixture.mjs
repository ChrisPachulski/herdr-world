// An isolated bridge. Its entire fleet lives in a scratch folder, including the CLI it invokes.
// No real profiles, ssh targets, naming calls, terminal input or saved settings. Its stand-in
// CLI has no socket to subscribe to, so the bridge reads it by polling, as it does any machine
// whose live line is down (tests/sim has a stand-in Herdr with a socket, for the line itself).
//
// With HERDR_WORLD_TESTS_OVER=tmux the same fleet stands in a real tmux server of the test's own
// and the bridge is given bridge/herdr-tmux.mjs as its herdr command (tests/tmux-fixture.mjs), so
// the tests that use this fixture run unchanged over tmux.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { hostname, tmpdir } from 'node:os';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmuxBackend } from './tmux-fixture.mjs';

const root = new URL('../', import.meta.url);

// A made-up question laid out as Claude Code lays one out: a rule, the question, numbered answers
// with the pointer on one of them, and its line of key hints.
export function asks(question, answers = ['Yes', 'No'], on = 0, above = '') {
  return [above, '─'.repeat(60), ` ${question}`, ...answers.map((answer, i) => ` ${i === on ? '❯' : ' '} ${i + 1}. ${answer}`), '', ' Esc to cancel'].filter((line, i) => i || line).join('\n');
}

// `from` is an earlier fixture whose bridge has been stopped: the new bridge starts in the same
// home, on the same fleet and with what the first one kept, as a bridge restarted does. `env`
// adds to the bridge's environment. `seed(home)` runs before the bridge starts, to leave it
// something it kept on an earlier day.
export async function fixture(t, { from = null, env = {}, seed = null } = {}) {
  const home = from?.home ?? mkdtempSync(join(tmpdir(), 'world-fixture-'));
  seed?.(home);
  const write = (file, body) => {
    writeFileSync(join(home, file + '.part'), JSON.stringify(body));
    renameSync(join(home, file + '.part'), join(home, file));
  };
  const fleet = JSON.parse(readFileSync(new URL('fleet.example.json', root)));
  const machine = { ...fleet.machines[0], id: 'demo', name: 'DEMO', short: 'DEMO', match: [hostname().split('.')[0].toLowerCase()] };
  write('fleet.json', { ...fleet, machines: [machine], names: false, ships: ['kestrel', 'mule', 'wasp', 'anvil'] });
  const state = from?.state ?? {
    workspaces: [{ workspace_id: 'w1', label: 'Synthetic', number: 1 }],
    tabs: [1, 2].map((n) => ({ workspace_id: 'w1', tab_id: 'w1:t' + n })),
    agents: ['blocked', 'working'].map((agent_status, i) => ({
      workspace_id: 'w1', tab_id: 'w1:t' + (i + 1), pane_id: 'w1:p' + (i + 1), agent_status,
      name: ['Alpha', 'Beta'][i], agent: 'agent', cwd: '/sample', focused: false, state_change_seq: i + 1,
    })),
    screens: { 'w1:p1': asks('Read A?'), 'w1:p2': 'Working on the sample.' },
  };
  const over = process.env.HERDR_WORLD_TESTS_OVER === 'tmux' ? tmuxBackend(home, state) : null;
  if (over) t.after(() => over.close());
  const save = over ? over.save : () => write('state.json', state);
  save();
  const log = join(home, 'input');
  const inputs = over ? over.inputs : () => existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').map((s) => JSON.parse(s)) : [];
  // Every call made to the stand-in, as its arguments.
  const calls = () => existsSync(join(home, 'calls')) ? readFileSync(join(home, 'calls'), 'utf8').trim().split('\n').map((s) => JSON.parse(s)) : [];
  // The stand-in moves the pointer when it is sent Up or Down; this takes its screens back in.
  const reload = () => {
    const now = JSON.parse(readFileSync(join(home, 'state.json'), 'utf8'));
    Object.assign(state.screens, now.screens);
    state.agents = now.agents;
  };
  const bin = over ? over.bin : join(home, 'agent.mjs');
  if (!over) writeFileSync(bin, `#!/usr/bin/env node
import { readFileSync, appendFileSync, writeFileSync, renameSync } from 'node:fs';
const [group, cmd, pane, ...args] = process.argv.slice(2);
appendFileSync(new URL('calls', import.meta.url), JSON.stringify(process.argv.slice(2)) + '\\n');
const state = JSON.parse(readFileSync(new URL('state.json', import.meta.url)));
const { screens, ...snapshot } = state;
// Up and Down move the pointer over numbered answers and go round at the ends, as a list does.
function move(screen, step) {
  const lines = screen.split('\\n');
  const rows = lines.map((line, i) => (/^ [❯ ] \\d+\\. /.test(line) ? i : -1)).filter((i) => i >= 0);
  const at = rows.findIndex((i) => lines[i][1] === '❯');
  if (at < 0) return screen;
  const to = rows[(at + step + rows.length) % rows.length];
  lines[rows[at]] = ' ' + ' ' + lines[rows[at]].slice(2);
  lines[to] = ' ' + '❯' + lines[to].slice(2);
  return lines.join('\\n');
}
snapshot.panes = snapshot.agents;
// As Herdr 0.9.5 does: it names its version when asked, and in every snapshot.
snapshot.version ??= '0.9.5';
snapshot.protocol ??= 22;
if (group === '--version') console.log('herdr 0.9.5');
else if (group === 'machine' && cmd === 'list') console.log('[]');
else if (group === 'api' && cmd === 'snapshot') console.log(JSON.stringify({ result: { snapshot } }));
else if (group === 'status' && cmd === 'server') console.log(JSON.stringify({ running: false }));
else if (group === 'agent' && cmd === 'read') console.log(screens[pane]);
else if (group === 'agent' && ['send-keys', 'prompt'].includes(cmd)) {
  appendFileSync(new URL('input', import.meta.url), JSON.stringify({ cmd, pane, args }) + '\\n');
  if (cmd === 'send-keys') {
    const agent = state.agents.find((item) => item.pane_id === pane);
    for (const key of args) {
      if (key === 'up' || key === 'down') screens[pane] = move(screens[pane], key === 'up' ? -1 : 1);
      // Enter, Esc and (unless the test says this list ignores them) an answer's number answer the
      // question: the agent goes back to work.
      else if (agent?.agent_status === 'blocked' && (key === 'enter' || key === 'esc' || /^[1-9]$/.test(key) && state.numbers !== false && new RegExp('^ [❯ ] ' + key + '\\\\. ', 'm').test(screens[pane]))) {
        agent.agent_status = 'working';
        agent.state_change_seq += 1;
        screens[pane] = 'Working on the sample.';
      }
    }
    writeFileSync(new URL('state.json.part', import.meta.url), JSON.stringify(state));
    renameSync(new URL('state.json.part', import.meta.url), new URL('state.json', import.meta.url));
  }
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
      HERDR_WORLD_FLEET: join(home, 'fleet.json'), HERDR_WORLD_KEEP: join(home, 'keep'), ...over?.env, ...env },
  });
  const closed = once(child, 'close');
  const stop = async () => {
    child.kill();
    await closed;
  };
  t.after(async () => {
    await stop();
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
  return { base, state, save, inputs, reload, calls, home, keep: join(home, 'keep'), stop, over };
}

export async function connect(t, base) {
  const html = await (await fetch(base)).text();
  const token = html.match(/herdr-world-token" content="([0-9a-f]+)"/)?.[1];
  if (!token) throw Error('The isolated bridge did not give this account its page');
  const response = await fetch(base + '/events?t=' + token);
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  t.after(() => reader.cancel().catch(() => {}));
  let buffer = '';
  // The next picture of the whole fleet that `predicate` holds for.
  async function frame(predicate) {
    for (;;) {
      const at = buffer.indexOf('\n\n');
      if (at === -1) {
        const { value, done } = await reader.read();
        if (done) throw Error('Bridge stream ended');
        buffer += value;
        continue;
      }
      const text = buffer.slice(0, at);
      buffer = buffer.slice(at + 2);
      if (!text.startsWith('data: ')) continue;
      const state = JSON.parse(text.slice(6));
      if (predicate(state)) return state;
    }
  }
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
  const post = (path, body) => fetch(base + path, {
    method: 'POST', headers: { 'x-herdr-world': token, origin: base, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const get = (path) => fetch(base + path, { headers: { 'x-herdr-world': token } });
  // By default: the first answer of the question shown. `keys` in the body sends a bare key.
  const keys = (body) => post('/api/keys', { machine: 'demo', pane: 'w1:p1', ...(body.keys ? {} : { answer: 0 }), ...body });
  return { until, frame, keys, post, get, token };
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
