// A simulated fleet for the bridge: Herdr servers with made-up agents, a herdr command and an ssh
// that reach only them, and a page that listens. Everything lives in one scratch folder and is
// gone when the run ends. It answers as Herdr 0.9.5 does, on the command line and on its socket
// (one request to a connection, a subscription that looks for news every 100 ms), and it can be
// told to misbehave: see the faults on each machine.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { hostname, tmpdir } from 'node:os';
import { createServer } from 'node:net';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { asks } from './asks.mjs';

const root = new URL('../', import.meta.url);
export const nap = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const question = (n) => asks(`Read file ${n}?\n1. Yes\n2. No`);

// One machine's Herdr. `faults`: slow (ms before each answer that needs the app, as on a loaded
// machine), mute (events are lost, reads still answer), half (the next answers stop half way and
// hang), cut (they stop half way and the connection ends).
export class Herdr {
  constructor(name, dir, agents) {
    Object.assign(this, { name, dir, seq: 100, events: [], count: 0, open: new Set(), faults: {}, asked: {} });
    mkdirSync(join(dir, '.config', 'herdr-world'), { recursive: true });
    this.path = join(dir, 'h.sock');
    this.agents = Array.from({ length: agents }, (_, i) => ({ pane: `w1:p${i + 1}`, tab: `w1:t${i + 1}`, status: i % 2 ? 'idle' : 'working', seq: i + 1, screen: `Working on sample ${i + 1}.` }));
  }

  start() {
    this.server = createServer((socket) => this.serve(socket));
    return new Promise((resolve) => this.server.listen(this.path, resolve));
  }

  // Herdr goes away: every connection ends and its socket is gone.
  async stop() {
    for (const socket of this.open) socket.destroy();
    await new Promise((resolve) => this.server.close(resolve));
  }

  // A new server counts its state changes from the start again.
  async restart(gap = 300) {
    await this.stop();
    await nap(gap);
    this.seq = 0;
    this.events = [];
    for (const agent of this.agents) agent.seq = ++this.seq;
    await this.start();
  }

  tell(event, data) {
    if (this.faults.mute) return;
    this.events.push({ n: ++this.count, event, data });
    if (this.events.length > 512) this.events.shift();
  }

  set(pane, status, screen) {
    const agent = this.agents.find((item) => item.pane === pane);
    Object.assign(agent, { status, seq: ++this.seq, screen: screen ?? (status === 'blocked' ? question(this.seq) : 'Working on the sample.') });
    this.tell('pane_agent_status_changed', { pane_id: pane, workspace_id: 'w1', agent_status: status, agent: 'claude' });
    return agent.seq;
  }

  add(status = 'working') {
    const n = Math.max(0, ...this.agents.map((agent) => Number(agent.pane.split('p')[1]))) + 1;
    this.agents.push({ pane: `w1:p${n}`, tab: `w1:t${n}`, status, seq: ++this.seq, screen: question(n) });
    this.tell('pane_created', { type: 'pane_created', pane: { pane_id: `w1:p${n}` } });
    return `w1:p${n}`;
  }

  close(pane) {
    this.agents = this.agents.filter((agent) => agent.pane !== pane);
    this.tell('pane_closed', { type: 'pane_closed', pane_id: pane, workspace_id: 'w1' });
  }

  snapshot() {
    const agents = this.agents.map((agent) => ({ workspace_id: 'w1', tab_id: agent.tab, pane_id: agent.pane, agent: 'claude', agent_status: agent.status, name: null, cwd: '/sample', focused: false, state_change_seq: agent.seq, terminal_title_stripped: '' }));
    return {
      workspaces: [{ workspace_id: 'w1', label: `Sample ${this.name}`, number: 1 }],
      tabs: this.agents.map((agent) => ({ workspace_id: 'w1', tab_id: agent.tab, label: agent.tab.split('t')[1] })),
      panes: agents.map(({ state_change_seq, ...pane }) => pane),
      agents,
      layouts: [],
      version: '0.9.5',
      protocol: 22,
    };
  }

  answer({ id, method, params }) {
    const no = (code, message) => ({ id, error: { code, message } });
    this.asked[method] = (this.asked[method] ?? 0) + 1;
    if (method === 'ping') return { id, result: { type: 'pong', version: '0.9.5', protocol: 22 } };
    if (method === 'session.snapshot') return { id, result: { type: 'session_snapshot', snapshot: this.snapshot() } };
    if (method === 'agent.read') {
      const agent = this.agents.find((item) => item.pane === params.target);
      return agent ? { id, result: { type: 'pane_read', read: { pane_id: agent.pane, text: agent.screen } } } : no('agent_not_found', `agent target ${params.target} not found`);
    }
    return no('invalid_request', `unknown method ${method}`);
  }

  serve(socket) {
    this.open.add(socket);
    socket.on('close', () => this.open.delete(socket));
    socket.on('error', () => {});
    let heard = '';
    socket.on('data', async (chunk) => {
      heard += chunk;
      if (!heard.includes('\n')) return;
      const request = JSON.parse(heard.slice(0, heard.indexOf('\n')));
      heard = '';
      if (request.method === 'events.subscribe') return this.stream(socket, request);
      if (request.method !== 'ping' && this.faults.slow) await nap(this.faults.slow);
      const line = `${JSON.stringify(this.answer(request))}\n`;
      if (request.method !== 'ping' && (this.faults.half || this.faults.cut)) {
        socket.write(line.slice(0, line.length / 2));
        if (this.faults.cut) socket.end();
        return;
      }
      socket.end(line);
    });
  }

  // As Herdr's: a pane that is not there refuses the whole subscription, and each look, every
  // 100 ms, passes on one event at most for each thing subscribed to.
  stream(socket, { id, params }) {
    this.asked.subscribe = (this.asked.subscribe ?? 0) + 1;
    const gone = params.subscriptions.find((item) => item.pane_id && !this.agents.some((agent) => agent.pane === item.pane_id));
    if (gone) {
      socket.end(`${JSON.stringify({ id, error: { code: 'pane_not_found', message: `pane ${gone.pane_id} not found` } })}\n`);
      return;
    }
    const subs = params.subscriptions.map((item) => ({ ...item, kind: item.type.replaceAll('.', '_'), last: this.count }));
    socket.write(`${JSON.stringify({ id, result: { type: 'subscription_started' } })}\n`);
    const look = setInterval(() => {
      for (const sub of subs) {
        const next = this.events.find((event) => event.n > sub.last && event.event === sub.kind && (!sub.pane_id || event.data.pane_id === sub.pane_id));
        if (!next) continue;
        sub.last = next.n;
        const line = `${JSON.stringify({ event: sub.pane_id ? sub.type : next.event, data: next.data })}\n`;
        socket.write(this.faults.half ? line.slice(0, 20) : line);
      }
    }, 100);
    this.watching = (this.watching ?? 0) + 1;
    socket.on('close', () => {
      clearInterval(look);
      this.watching -= 1;
    });
  }
}

// The herdr command and ssh the bridge is given. Both note each start in `starts`, and both read
// a machine's link from its folder: up, stall (nothing moves until it is lifted) or down.
const SHARED = `
import { appendFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const top = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
appendFileSync(join(top, 'starts'), JSON.stringify({ at: Date.now(), what: WHAT, argv }) + '\\n');
const link = (dir) => { try { return readFileSync(join(top, dir, 'link'), 'utf8'); } catch { return 'up'; } };
const fail = (text, code) => { process.stderr.write(text + '\\n'); process.exit(code); };
const nap = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function reach(dir, patience, text, code) {
  const until = Date.now() + patience;
  while (link(dir) !== 'up') { if (link(dir) === 'down' || Date.now() > until) fail(text, code); await nap(50); }
}
`;

const HERDR = `#!/usr/bin/env node
const WHAT = 'herdr';${SHARED}
if (argv[0] === '--version') { console.log('herdr 0.9.5'); process.exit(0); }
const fleet = JSON.parse(readFileSync(join(top, 'machines.json'), 'utf8'));
let machine = fleet.find((item) => item.dir === process.env.SIM_DIR) ?? fleet[0];
if (argv[0] === '--machine') {
  machine = fleet.find((item) => item.label === argv[1]);
  argv.splice(0, 2);
  if (!machine) fail('{"error":{"code":"no_machine","message":"no such machine"}}', 1);
  await reach(machine.dir, 10000, '{"error":{"code":"unreachable","message":"machine did not answer"}}', 1);
}
const ask = (method, params, show) => {
  const socket = connect(join(top, machine.dir, 'h.sock'));
  let text = '';
  socket.on('error', () => fail('{"error":{"code":"server_not_running","message":"no Herdr server is running"}}', 1));
  socket.on('data', (chunk) => { text += chunk; });
  socket.on('end', () => {
    if (!text.endsWith('\\n')) { process.stdout.write(text); return; }
    const answer = JSON.parse(text);
    if (answer.error) fail(JSON.stringify(answer), 1);
    process.stdout.write(show(answer));
  });
  socket.write(JSON.stringify({ id: 'cli', method, params }) + '\\n');
};
const [group, command] = argv;
if (group === 'machine' && command === 'list') console.log(JSON.stringify(fleet.slice(1).map(({ label, target }) => ({ id: label, label, target, session: 'default', enabled: true }))));
else if (group === 'status') console.log(JSON.stringify({ client: { version: '0.9.5' }, server: { running: true, socket: join(top, machine.dir, 'h.sock') } }));
else if (group === 'api' && command === 'snapshot') ask('session.snapshot', {}, (answer) => JSON.stringify(answer) + '\\n');
else if (group === 'agent' && command === 'read') ask('agent.read', { target: argv[2] }, (answer) => answer.result.read.text);
else fail('{"error":{"code":"unsupported","message":"the simulated herdr does not do that"}}', 2);
`;

// An ssh that goes nowhere: a target is a folder. It keeps a shared connection as OpenSSH does,
// with -M and -S, and takes a forward of a socket with -O forward -L. All that passes over a
// connection passes through its process and is held while the link is stalled.
const SSH = `#!/usr/bin/env node
const WHAT = 'ssh';${SHARED}
let settings = false, control = null, master = false, order = null, forward = null;
const opts = {};
while (argv[0]?.startsWith('-')) {
  const flag = argv.shift();
  if (flag === '-S') control = argv.shift();
  else if (flag === '-M') master = true;
  else if (flag === '-O') order = argv.shift();
  else if (flag === '-L') forward = argv.shift();
  else if (flag === '-o') { const [key, value] = argv.shift().split('='); opts[key] = value; }
  else if (flag === '-G') settings = true;
}
const target = argv.shift();
const fleet = JSON.parse(readFileSync(join(top, 'machines.json'), 'utf8'));
const machine = fleet.find((item) => item.target === target);
if (!machine) fail('ssh: Could not resolve hostname', 255);
if (settings) { console.log('hostname 127.0.0.1\\nport ' + machine.port); process.exit(0); }
const held = async (chunk, to) => { while (link(machine.dir) === 'stall') await nap(20); if (link(machine.dir) === 'down') process.exit(255); to(chunk); };
const pass = (from, to) => { let last = Promise.resolve(); from.on('data', (chunk) => { last = last.then(() => held(chunk, (c) => to.write(c))); }); from.on('end', () => { last = last.then(() => held(null, () => to.end())); }); from.on('error', () => to.destroy?.()); };
if (order) {
  if (order !== 'forward') process.exit(0);
  const socket = connect(control);
  socket.on('error', () => fail('Control socket connect: No such file or directory', 255));
  socket.write(forward + '\\n');
  socket.on('data', () => process.exit(0));
} else {
  if (control && !master && existsSync(control)) await reach(machine.dir, 600000, '', 255);
  else await reach(machine.dir, Number(opts.ConnectTimeout ?? 8) * 1000, 'ssh: connect to host sample port 22: Operation timed out', 255);
  if (master) createServer((asked) => {
    asked.once('data', (line) => {
      const [here, there] = String(line).trim().split(':');
      createServer((near) => { const far = connect(there); near.on('error', () => far.destroy()); far.on('error', () => near.destroy()); far.on('close', () => setTimeout(() => near.destroy(), 200)); near.on('close', () => far.destroy()); pass(near, far); pass(far, near); }).listen(here, () => asked.end('ok'));
    });
  }).listen(control);
  const home = join(top, machine.dir);
  const child = spawn('/bin/sh', ['-c', argv.join(' ')], { env: { PATH: join(top, 'bin') + ':' + process.env.PATH, HOME: home, SIM_DIR: machine.dir }, stdio: ['pipe', 'pipe', 'inherit'] });
  child.stdin.on('error', () => {});
  pass(process.stdin, child.stdin);
  pass(child.stdout, process.stdout);
  child.on('close', (code) => setTimeout(() => process.exit(code ?? 255), 20));
  setInterval(() => { if (link(machine.dir) === 'down') { child.kill(); process.exit(255); } }, 100).unref();
}
`;

// Loaded into the bridge before its own code: notes every process it starts, whatever starts it.
const COUNT = `import { appendFileSync } from 'node:fs';
import { ChildProcess } from 'node:child_process';
const spawn = ChildProcess.prototype.spawn;
ChildProcess.prototype.spawn = function (options) {
  appendFileSync(process.env.SIM_COUNT, JSON.stringify({ at: Date.now(), file: options.file, args: (options.args ?? []).slice(1, 6) }) + '\\n');
  return spawn.call(this, options);
};`;

const linesOf = (file) => (existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map((line) => JSON.parse(line)) : []);

// `remotes` machines beside this one, `agents` sessions on each; `down` names those that do not
// answer from the start. `ssh` is a command to run in place of the simulated one. Bridges are
// started on it with `bridge`: more than one can watch the same machines, to be compared. They keep
// lines to every machine, which the simulated fleet file turns on, unless `lines` is false.
export async function simulate({ remotes = 3, agents = 4, down = [], ssh = null, lines = true } = {}) {
  const top = mkdtempSync(join(tmpdir(), 'hs-'));
  const names = ['ALPHA', 'BRAVO', 'CHARLIE', 'DELTA', 'ECHO'].slice(0, remotes + 1);
  const machines = names.map((name, i) => new Herdr(name, join(top, `m${i}`), agents));
  // A machine's ssh port takes connections while its link is up, which is what a knock asks.
  const ports = machines.map(() => createServer((socket) => socket.on('error', () => {}).end()));
  for (const [i, port] of ports.entries()) {
    port.listen(0, '127.0.0.1');
    await once(port, 'listening');
    machines[i].port = port.address().port;
  }
  const link = (i, state) => {
    if (state !== 'up') ports[i].close();
    else if (!ports[i].listening) ports[i].listen(machines[i].port, '127.0.0.1');
    writeFileSync(join(top, `m${i}`, 'link.part'), state);
    renameSync(join(top, `m${i}`, 'link.part'), join(top, `m${i}`, 'link'));
  };
  for (const i of down) link(i, 'down');
  for (const machine of machines) await machine.start();
  writeFileSync(join(top, 'machines.json'), JSON.stringify(names.map((label, i) => ({ label, target: `someone@m${i}`, dir: `m${i}`, port: machines[i].port }))));
  const fleet = JSON.parse(readFileSync(new URL('fleet.example.json', root)));
  const host = hostname().split('.')[0].toLowerCase();
  writeFileSync(join(top, 'fleet.json'), JSON.stringify({ ...fleet, names: false, lines, machines: names.map((name, i) => ({ ...fleet.machines[i], id: name.toLowerCase(), name, short: name, bridge: i > 0, match: i ? [name.toLowerCase()] : [host] })) }));
  names.forEach((name, i) => i && writeFileSync(join(top, `m${i}`, '.config', 'herdr-world', 'berths.json'), JSON.stringify({ [name.toLowerCase()]: {} })));
  mkdirSync(join(top, 'bin'));
  for (const [name, body] of [['herdr.mjs', HERDR], ['ssh.mjs', SSH]]) writeFileSync(join(top, name), body, { mode: 0o700 });
  for (const name of ['herdr', 'ssh']) writeFileSync(join(top, 'bin', name), `#!/bin/sh\nexec ${name === 'ssh' && ssh ? ssh : `"${process.execPath}" "${join(top, name)}.mjs"`} "$@"\n`, { mode: 0o700 });
  writeFileSync(join(top, 'count.mjs'), COUNT);
  const running = [];

  async function bridge({ server = fileURLToPath(new URL('bridge/server.mjs', root)), env = {}, keep = `keep${running.length}` } = {}) {
    const socket = createServer();
    socket.listen(0, '127.0.0.1');
    await once(socket, 'listening');
    const { port } = socket.address();
    await new Promise((resolve) => socket.close(resolve));
    const base = `http://127.0.0.1:${port}`;
    const counted = join(top, `counted${port}`);
    const child = spawn(process.execPath, ['--import', join(top, 'count.mjs'), server], {
      env: { PATH: `${join(top, 'bin')}:${process.env.PATH}`, HOME: join(top, 'm0'), TMPDIR: top, PORT: String(port), HERDR_BIN: join(top, 'bin', 'herdr'), HERDR_WORLD_NAMES: 'off', HERDR_WORLD_ANY_ACCOUNT: '1', HERDR_WORLD_FLEET: join(top, 'fleet.json'), HERDR_WORLD_KEEP: join(top, keep), SIM_COUNT: counted, ...env },
    });
    const closed = once(child, 'close');
    let log = '';
    child.stderr.on('data', (chunk) => { log += chunk; });
    const stop = async () => {
      child.kill();
      await closed;
    };
    running.push(stop);
    await new Promise((resolve, reject) => {
      child.stdout.on('data', (chunk) => { log += chunk; if (log.includes(base)) resolve(); });
      child.once('close', () => reject(new Error(log || 'Bridge stopped at startup')));
    });
    // `starts`: every process this bridge has started itself, since `from`.
    return { base, child, stop, log: () => log, starts: (from = 0) => linesOf(counted).filter((entry) => entry.at >= from), page: () => openPage(base) };
  }

  return {
    top, machines, link, bridge,
    async end() {
      for (const stop of running) await stop();
      for (const machine of machines) await machine.stop().catch(() => {});
      for (const port of ports) port.close();
      rmSync(top, { recursive: true, force: true });
    },
  };
}

const seqs = (state) => new Map(state.machines.flatMap((machine) => machine.workspaces.flatMap((space) => space.agents.map((agent) => [agent.key, agent.seq]))));

// A page: it keeps the fleet as last sent and says when each picture came. `older` counts the
// agents a picture showed in a state before the one already shown.
export async function openPage(base) {
  const token = (await (await fetch(base)).text()).match(/herdr-world-token" content="([0-9a-f]+)"/)?.[1];
  const stop = new AbortController();
  const response = await fetch(`${base}/events?t=${token}`, { signal: stop.signal });
  const page = { state: null, older: 0, pictures: 0, bytes: 0, seen: [], close: () => stop.abort(), token };
  const waiting = new Set();
  (async () => {
    let text = '';
    for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
      text += chunk;
      for (let at = text.indexOf('\n\n'); at >= 0; at = text.indexOf('\n\n')) {
        const frame = text.slice(0, at);
        text = text.slice(at + 2);
        if (!frame.startsWith('data: ')) continue;
        const was = page.state;
        page.state = JSON.parse(frame.slice(6));
        for (const [key, seq] of seqs(page.state)) if (seq < (was && seqs(was).get(key))) page.older += 1;
        page.pictures += 1;
        page.bytes += frame.length;
        for (const check of [...waiting]) check();
      }
    }
  })().catch(() => {});
  page.agent = (machine, pane) => page.state?.machines.find((item) => item.id === machine)?.workspaces.flatMap((space) => space.agents).find((agent) => agent.pane === pane);
  page.machine = (id) => page.state?.machines.find((item) => item.id === id);
  // Resolves with the time the page first showed what `test` asks for, or null after `ms`.
  page.until = (test, ms = 10000) => new Promise((resolve) => {
    const finish = (value) => { waiting.delete(check); clearTimeout(timer); resolve(value); };
    const check = () => { if (page.state && test(page)) finish(Date.now()); };
    const timer = setTimeout(() => finish(null), ms);
    waiting.add(check);
    check();
  });
  return page;
}

export const percentile = (values, p) => [...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.ceil(values.length * p) - 1)];
