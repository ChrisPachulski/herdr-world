// An isolated bridge. Its entire fleet lives in a scratch folder, including the CLI it invokes.
// No real profiles, ssh targets, naming calls, terminal input or saved settings.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { hostname, tmpdir } from 'node:os';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { amounts, asks } from './asks.mjs';

const root = new URL('../', import.meta.url);

// herdr-core's own pipe (hc connect), as far as bridge/herdr-core.mjs asks of it: state.core holds
// { version, generation, methods, terminals, machines, doc, screens }.
const CORE = String.raw`#!/usr/bin/env node
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
const { core } = JSON.parse(readFileSync(new URL('state.json', import.meta.url)));
const input = new URL('input', import.meta.url);
// Claude Code's pointer, on the row the keys sent so far have put it on.
const pointed = (address) => {
  const screen = core.screens[address] ?? '';
  const rows = screen.match(/^ . \d\. /gmu)?.length;
  let at = 1;
  const sent = existsSync(input) ? readFileSync(input, 'utf8').trim().split('\n').map((line) => JSON.parse(line)) : [];
  for (const { args } of rows ? sent.filter((item) => item.args.terminal === address) : []) for (const key of args.keys ?? []) at = key === 'up' ? (at === 1 ? rows : at - 1) : key === 'down' ? Math.min(rows, at + 1) : at;
  return screen.replace(/^ . (\d)\. /gmu, (row, n) => (Number(n) === at ? ' \u{276f} ' : '   ') + n + '. ');
};
const log = (cmd, args) => appendFileSync(new URL('input', import.meta.url), JSON.stringify({ cmd, args }) + '\n');
if (process.argv[2] === '--version') console.log('hc ' + core.version);
else if (process.argv[2] !== 'connect') process.exitCode = 1;
else for await (const line of createInterface({ input: process.stdin })) {
  const { id, method, params } = JSON.parse(line);
  const say = (body) => console.log(JSON.stringify({ jsonrpc: '2.0', id, ...body }));
  const no = (kind, message) => say({ error: { code: -32000, message, data: { kind } } });
  const terminal = core.terminals.find((item) => item.address === params.terminal);
  if (method === 'hello') say({ result: { generation: core.generation, version: core.version, core: { id: 'c', name: 'c' }, framed: false, methods: core.methods, features: [] } });
  else if (method === 'terminal.list') say({ result: { terminals: core.terminals, machines: core.machines, hidden_finished: 0 } });
  else if (method === 'machine.list') say({ result: { machines: core.machines } });
  else if (method === 'doc.get') say({ result: params.on ? { value: null, version: 0 } : { value: core.doc, version: 3 } });
  else if (method === 'terminal.run') {
    log(method, params);
    say({ result: { address: (params.on ? params.on + '/' : '') + 't99', argv: [], cwd: params.cwd ?? '/', labels: params.labels, state: 'live' } });
  } else if (!terminal) no('not_found', 'no terminal ' + params.terminal);
  else if (method === 'terminal.get') say({ result: terminal });
  else if (method === 'terminal.read') say({ result: { text: pointed(params.terminal), complete: true, how: 'screen' } });
  else {
    log(method, params);
    say({ result: { turn: 1, removed: params.terminal } });
  }
}
`;

// A question in the state's screens is written plainly, "Read A?\n1. Yes\n2. No"; the stand-in command
// lays a Claude session's out as Claude Code does and moves its pointer (tests/asks.mjs), and inputs() gives the
// number of the answer that was taken. `edit` changes the made-up state before the bridge starts,
// `core` puts it behind hc, `plain` keeps it in the stand-in command for a test of the very calls that
// command gets, which inputs() then gives, or of a question that changes while its state does not, and `env` is more of the bridge's environment.
export async function fixture(t, { core = false, edit = null, plain = false, env = {} } = {}) {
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
      name: ['Alpha', 'Beta'][i], agent: 'claude', cwd: '/sample', focused: false, state_change_seq: i + 1,
    })),
    screens: { 'w1:p1': 'Read A?\n1. Yes\n2. No', 'w1:p2': 'Working on the sample.' },
  };
  if (core) state.core = {
    version: '0.1.21', generation: 1, machines: [], doc: { spaces: [{ id: 'spc-one', name: 'Synthetic', folder: '/sample', tabs: ['Alpha', 'Beta'].map((name, i) => ({ id: 'tab-' + i, name, root: { type: 'row', children: [{ type: 'block', content: { terminal: 't' + (i + 1) } }] } })) }] },
    methods: ['terminal.list', 'terminal.get', 'terminal.read', 'terminal.keys', 'terminal.send', 'terminal.run', 'terminal.kill', 'terminal.rm', 'terminal.label', 'doc.get', 'machine.list'],
    terminals: ['blocked', 'working'].map((word, i) => ({ address: 't' + (i + 1), argv: ['claude'], cwd: '/sample', labels: {}, state: 'live', created_ms: 1, status: { app: 'claude', state: word, title: '* Task ' + i }, status_ms: 1000 + i, turn: 2, title: '', name: null, parent: null, foreground: { pid: 1, name: 'claude', argv: [], cwd: '/sample' } })),
    screens: { t1: asks('Read A?\n1. Yes\n2. No'), t2: 'Working on the sample.' },
  };
  edit?.(state);
  const save = () => write('state.json', state);
  save();
  const log = join(home, 'input');
  const inputs = () => {
    const sent = existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').map((s) => JSON.parse(s)) : [];
    return plain ? sent.map(({ cmd, pane, args }) => ({ cmd, pane, args })) : core ? sent : amounts(sent.map(({ of, ...entry }) => entry));
  };
  const bin = join(home, 'agent.mjs');
  writeFileSync(bin, core ? CORE : `#!/usr/bin/env node
import { existsSync, readFileSync, appendFileSync } from 'node:fs';
import { asks, listOn, pointed } from ${JSON.stringify(new URL('asks.mjs', import.meta.url))};
const [group, cmd, pane, ...args] = process.argv.slice(2);
const { screens, ...snapshot } = JSON.parse(readFileSync(new URL('state.json', import.meta.url)));
snapshot.panes = snapshot.agents;
const input = new URL('input', import.meta.url);
// The pane's screen as the keys typed since it last changed have left it.
const now = () => {
  const of = screens[pane] ?? '';
  if (snapshot.agents.find((agent) => agent.pane_id === pane)?.agent !== 'claude') return of;
  const sent = (existsSync(input) ? readFileSync(input, 'utf8').trim().split('\\n').map((line) => JSON.parse(line)) : []).filter((item) => item.pane === pane && item.cmd === 'send-keys');
  return pointed(asks(of), sent.slice(sent.findLastIndex((item) => item.of !== of) + 1).flatMap((item) => item.args));
};
Object.assign(snapshot, { version: '0.9.5', protocol: 22 });
if (group === '--version') console.log('herdr 0.9.5');
else if (group === 'machine' && cmd === 'list') console.log('[]');
else if (group === 'api' && cmd === 'snapshot') console.log(JSON.stringify({ result: { snapshot } }));
else if (group === 'agent' && cmd === 'read') console.log(now());
else if (cmd === 'rename' || group === 'agent' && ['send-keys', 'prompt'].includes(cmd)) {
  const { rows, at, numbered } = cmd === 'send-keys' ? listOn(now()) : { rows: [], at: 0 };
  appendFileSync(input, JSON.stringify({ cmd, pane, args, at, rows: rows.length, numbered, of: screens[pane] }) + '\\n');
  console.log('{}');
} else process.exitCode = 1;
`, { mode: 0o700 });
  // The same fleet as real panes on a private tmux server, when a run asks for it. A test that is
  // about hc, about a Herdr whose answers are not as they should be, or about the calls themselves
  // has its own stand-in.
  const panes = process.env.HERDR_WORLD_FIXTURE === 'tmux' && !core && !edit && !plain ? (await import('./fixture-tmux.mjs')).overTmux(t, home, state) : null;
  const socket = createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const port = socket.address().port;
  await new Promise((resolve) => socket.close(resolve));
  const base = 'http://127.0.0.1:' + port;
  let child;
  let closed;
  let logText = '';
  const start = async () => {
    child = spawn(process.execPath, [fileURLToPath(new URL('bridge/server.mjs', root))], {
      env: { PATH: process.env.PATH, HOME: home, PORT: String(port), HERDR_BIN: panes?.bin ?? bin, ...panes?.env, HERDR_WORLD_NAMES: 'off',
        HERDR_WORLD_FLEET: join(home, 'fleet.json'), HERDR_WORLD_KEEP: join(home, 'keep'), ...env },
    });
    closed = once(child, 'close');
    logText = '';
    child.stderr.on('data', (chunk) => { logText += chunk; });
    await new Promise((resolve, reject) => {
      child.stdout.on('data', (chunk) => { if (chunk.toString().includes(base)) resolve(); });
      child.once('error', reject);
      child.once('close', () => reject(new Error(logText || 'Bridge stopped at startup')));
    });
  };
  const stop = async () => {
    child.kill();
    await closed;
  };
  t.after(async () => {
    await stop();
    rmSync(home, { recursive: true, force: true });
  });
  await start();
  const restart = async () => {
    await stop();
    await start();
  };
  return { base, state, save: panes?.save ?? save, inputs: panes?.inputs ?? inputs, home, keep: join(home, 'keep'), restart, said: () => logText, bin };
}

// The token in the page. On a loaded machine the bridge cannot tell at once whose browser is
// asking, answers 503 and asks to be tried again.
export async function tokenOf(base) {
  for (let tries = 0; tries < 20; tries += 1) {
    const page = await fetch(base);
    const token = (await page.text()).match(/herdr-world-token" content="([0-9a-f]+)"/)?.[1];
    if (token) return token;
    if (page.status !== 503) break;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw Error('The isolated bridge did not give this account its page');
}

export async function connect(t, base) {
  const token = await tokenOf(base);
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
  const post = (where, body) => fetch(base + where, {
    method: 'POST', headers: { 'x-herdr-world': token, origin: base, 'content-type': 'application/json' },
    body: JSON.stringify({ machine: 'demo', ...body }),
  });
  const keys = (body) => post('/api/keys', { pane: 'w1:p1', keys: ['1'], ...body });
  return { until, keys, post };
}
