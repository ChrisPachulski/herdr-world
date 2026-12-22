// A made-up fleet for trying the bridge's live line against: several machines, each with a
// stand-in Herdr (herdr.mjs), a stand-in `herdr` command and a stand-in `ssh` (cli/), and a
// network between them that can be slow, stall, or lose a machine to sleep. The far side's
// script is not stood in for: it is run by /bin/sh as it would be over a real ssh, as the
// account of the made-up machine (its own HOME, the stand-in herdr on its PATH).
//
// Everything here is made up, and what is measured on it says how the code behaves, not how
// the owner's machines do: the delays are whatever the caller sets.
//
//   const world = await createWorld({ dir, latency: 20, handshake: 250, machines: [{ id: 'm0', local: true }, { id: 'm1', bridge: true }] });
//   const bridge = await startBridge(world, { port: 4261 });          // or { line: false } for polling alone
//   const page = await openPage(bridge.base);                         // what a browser would be sent
//   const m1 = world.machine('m1');
//   m1.herdr.set(m1.panes[0], 'blocked', 'A made-up question?\n1. Yes\n2. No');   // a session stops at a question
//
// What can be done to a machine: `sleep()` and `wake()` (the machine stops: its Herdr, its
// far-side programs and its link); `stall(ms)` (its link carries nothing for that long, the
// machine goes on); `load(true)` and `load(false)` (its Herdr answers late, and now and then
// with nothing); `net.latency`, `net.handshake`, `net.noForward`, `net.unreachable`; and on its
// `herdr`: `stop({ forget })` and `start()` (a restart), `faults.half` with `faults.halfThen`
// (half a message, then 'close', 'go' or 'hang'), `lose()` (events lost), `set`, `session`,
// `label`, `rename`, `close` (what its agents do). Two calls in a row with no await between
// are two changes in one tick. A machine given `noForward: true` has an sshd that carries no
// socket file; one given `old: true` a Herdr with no remote-api-bridge.
//
// Programs started are counted from starts.log, which each stand-in command writes to when it
// starts, and from the far-side shells the network itself starts: `on` says which machine.
import net from 'node:net';
import { spawn } from 'node:child_process';
import { appendFileSync, chmodSync, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { hostname } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHerdr } from './herdr.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function createWorld({ dir, machines, latency = 0, handshake = 0, sessions = 2 }) {
  mkdirSync(join(dir, 'bin'), { recursive: true });
  for (const name of ['herdr', 'ssh']) {
    const file = join(dir, 'bin', name);
    writeFileSync(file, `#!/bin/sh\nexec '${process.execPath}' '${join(root, 'tests', 'sim', 'cli', `${name}.mjs`)}' "$@"\n`);
    chmodSync(file, 0o755);
  }
  const startsLog = join(dir, 'starts.log');
  writeFileSync(startsLog, '');
  const byId = new Map();
  const children = new Set();
  for (const given of machines) {
    const herdr = createHerdr({ socket: join(dir, `${given.id}.sock`) });
    const home = join(dir, `home-${given.id}`);
    mkdirSync(home, { recursive: true });
    const machine = {
      id: given.id,
      local: !!given.local,
      bridge: !!given.bridge,
      old: !!given.old,
      target: `sim@${given.id}`,
      herdr,
      home,
      panes: [],
      // latency: ms each way. handshake: ms a new ssh takes to be let in. stalledUntil: the
      // link carries nothing until then. asleep: the machine itself is stopped. noForward: its
      // sshd will not carry a socket file. unreachable: no ssh gets through at all.
      net: { latency: given.local ? 0 : latency, handshake: given.local ? 0 : handshake, stalledUntil: 0, asleep: false, noForward: !!given.noForward, unreachable: false },
      procs: new Set(),
      waking: [],
      async clear() {
        for (;;) {
          if (this.net.asleep) await new Promise((resolve) => this.waking.push(resolve));
          else if (Date.now() < this.net.stalledUntil) await pause(this.net.stalledUntil - Date.now());
          else return;
        }
      },
      // The link to this machine carries nothing for `ms`: an ssh that stalls. The machine
      // itself goes on, and what it sent meanwhile arrives when the stall is over.
      stall(ms) {
        this.net.stalledUntil = Date.now() + ms;
      },
      // The machine sleeps: its Herdr answers nothing, its far-side programs stop, its link is silent.
      sleep() {
        this.net.asleep = true;
        herdr.sleep();
        for (const proc of this.procs) signal(proc, 'SIGSTOP');
      },
      // Load as the owner's Mac had it at 100: answers a few seconds late, some with nothing in them.
      load(on) {
        herdr.faults.delay = on ? () => 200 + Math.random() * 3300 : 0;
        herdr.faults.drop = on ? 0.15 : 0;
      },
      wake() {
        this.net.asleep = false;
        herdr.wake();
        for (const proc of this.procs) signal(proc, 'SIGCONT');
        for (const resolve of this.waking.splice(0)) resolve();
      },
    };
    const space = herdr.space(`Synthetic ${given.id}`);
    for (let i = 0; i < (given.sessions ?? sessions); i += 1) machine.panes.push(herdr.session(space, { status: 'working', name: `Made-up ${given.id}-${i + 1}`, screen: 'Working on the sample.' }));
    await herdr.start();
    byId.set(given.id, machine);
  }
  const local = machines.find((item) => item.local)?.id ?? null;
  writeFileSync(join(dir, 'world.json'), JSON.stringify({ local, machines: Object.fromEntries([...byId.values()].map((machine) => [machine.id, { socket: machine.herdr.socket, label: machine.id, target: machine.target, old: machine.old }])) }));

  // The fleet file: the example's deck, its machines renamed for the made-up ones.
  const example = JSON.parse(readFileSync(join(root, 'fleet.example.json'), 'utf8'));
  const fleet = {
    ...example,
    names: false,
    machines: [...byId.values()].map((machine, i) => ({ ...example.machines[i], id: machine.id, name: machine.id.toUpperCase(), short: machine.id.toUpperCase(), match: [machine.local ? hostname().split('.')[0].toLowerCase() : machine.id], bridge: machine.local || machine.bridge })),
  };
  writeFileSync(join(dir, 'fleet.json'), JSON.stringify(fleet));

  function signal(proc, name) {
    try {
      process.kill(-proc.pid, name);
    } catch {
      // ended already
    }
  }

  // What crosses the link in one direction arrives in order, each piece after the delay in
  // force when it was sent, and waits out a stall or a sleep.
  function lane(machine) {
    let tail = Promise.resolve();
    return (deliver) => {
      const due = Date.now() + machine.net.latency;
      tail = tail.then(async () => {
        await machine.clear();
        const wait = due - Date.now();
        if (wait > 0) await pause(wait);
        await machine.clear();
        deliver();
      }).catch(() => {});
    };
  }

  // One ssh session: let in after the handshake, then the command run by /bin/sh as that machine.
  async function session(conn, machine, command, input, who) {
    const down = lane(machine);
    const up = lane(machine);
    const frame = (object) => {
      if (!conn.destroyed) conn.write(`${JSON.stringify(object)}\n`);
    };
    await machine.clear();
    if (machine.net.handshake) await pause(machine.net.handshake);
    await machine.clear();
    if (conn.destroyed) return;
    if (machine.net.unreachable) {
      frame({ e: Buffer.from(`ssh: connect to host ${machine.id} port 22: Operation timed out\n`).toString('base64') });
      frame({ x: 255 });
      conn.end();
      return;
    }
    appendFileSync(startsLog, `${JSON.stringify({ t: Date.now(), what: 'sh', on: machine.id, who })}\n`);
    const proc = spawn('/bin/sh', ['-c', command], {
      detached: true,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { PATH: `${join(dir, 'bin')}:${process.env.PATH}`, HOME: machine.home, SIM_DIR: dir, SIM_MACHINE: machine.id, SIM_WHO: who },
    });
    machine.procs.add(proc);
    children.add(proc);
    if (machine.net.asleep) signal(proc, 'SIGSTOP');
    proc.stdin.on('error', () => {});
    proc.stdout.on('data', (chunk) => down(() => frame({ o: chunk.toString('base64') })));
    proc.stderr.on('data', (chunk) => down(() => frame({ e: chunk.toString('base64') })));
    proc.on('close', (code) => {
      machine.procs.delete(proc);
      children.delete(proc);
      down(() => {
        frame({ x: code ?? 255 });
        conn.end();
      });
    });
    input((message) => up(() => {
      if (message.i) proc.stdin.write(Buffer.from(message.i, 'base64'));
      else if (message.end) proc.stdin.end();
    }));
    conn.on('close', () => {
      // The ssh went away: the far side's input ends, and what does not end by itself is ended.
      proc.stdin.end();
      setTimeout(() => signal(proc, 'SIGKILL'), 300).unref();
    });
  }

  // One connection through a carried socket file: bytes each way, late as the link is.
  async function forward(conn, machine, file, first) {
    const down = lane(machine);
    const up = lane(machine);
    await machine.clear();
    if (conn.destroyed) return;
    if (machine.net.noForward) {
      conn.end('!refused\n');                       // the stand-in ssh turns this into what a real ssh says
      return;
    }
    if (machine.net.unreachable || file !== machine.herdr.socket || !existsSync(file)) {
      conn.destroy();
      return;
    }
    const far = net.connect(file);
    far.on('error', () => conn.destroy());
    far.on('data', (chunk) => down(() => {
      if (!conn.destroyed) conn.write(chunk);
    }));
    far.on('close', () => down(() => conn.destroy()));
    const send = (chunk) => up(() => {
      if (!far.destroyed) far.write(chunk);
    });
    if (first.length) send(first);
    conn.on('data', send);
    conn.on('close', () => far.destroy());
  }

  const open = new Set();
  const network = net.createServer((conn) => {
    open.add(conn);
    conn.on('close', () => open.delete(conn));
    let buffer = Buffer.alloc(0);
    let handler = null;                             // once the first line has said what this connection is
    conn.on('error', () => {});
    conn.on('data', (chunk) => {
      if (handler === 'raw') return;
      buffer = Buffer.concat([buffer, chunk]);
      for (let at = buffer.indexOf(10); at >= 0; at = buffer.indexOf(10)) {
        const line = buffer.subarray(0, at).toString('utf8');
        buffer = buffer.subarray(at + 1);
        if (handler) {
          handler(JSON.parse(line));
          continue;
        }
        const head = JSON.parse(line);
        const machine = [...byId.values()].find((item) => item.target === head.target);
        if (!machine) {
          conn.end(`${JSON.stringify({ e: Buffer.from(`ssh: Could not resolve hostname ${head.target}\n`).toString('base64') })}\n${JSON.stringify({ x: 255 })}\n`);
          return;
        }
        if (head.kind === 'forward') {
          handler = 'raw';
          const first = buffer;
          buffer = Buffer.alloc(0);
          conn.removeAllListeners('data');
          forward(conn, machine, head.path, first);
          return;
        }
        const queued = [];
        let sink = (message) => queued.push(message);
        handler = (message) => sink(message);
        session(conn, machine, head.command, (take) => {
          sink = take;
          for (const message of queued.splice(0)) take(message);
        }, head.who || '');
      }
    });
  });
  const netFile = join(dir, 'net.sock');
  if (existsSync(netFile)) unlinkSync(netFile);
  await new Promise((resolve, reject) => {
    network.once('error', reject);
    network.listen(netFile, resolve);
  });

  return {
    dir,
    local,
    machines: [...byId.values()],
    machine: (id) => byId.get(id),
    // What a bridge on the made-up local machine is started with.
    env: {
      PATH: `${join(dir, 'bin')}:${process.env.PATH}`,
      HOME: join(dir, `home-${local ?? 'bridge'}`),
      SIM_DIR: dir,
      HERDR_BIN: join(dir, 'bin', 'herdr'),
      HERDR_WORLD_FLEET: join(dir, 'fleet.json'),
      HERDR_WORLD_NAMES: 'off',
    },
    // Programs started since the log was last cleared: every one, and counted by where and
    // what. `who` keeps to those started for one bridge (startBridge's `who`).
    starts(who = null) {
      const all = readFileSync(startsLog, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)).filter((item) => who === null || item.who === who);
      const here = all.filter((item) => item.on === 'bridge');
      const there = all.filter((item) => item.on !== 'bridge');
      const by = (list) => list.reduce((counts, item) => ({ ...counts, [item.what]: (counts[item.what] ?? 0) + 1 }), {});
      return { all, here: here.length, there: there.length, hereBy: by(here), thereBy: by(there) };
    },
    clearStarts() {
      writeFileSync(startsLog, '');
    },
    async stop() {
      for (const proc of children) signal(proc, 'SIGKILL');
      for (const machine of byId.values()) {
        machine.wake();
        await machine.herdr.stop();
      }
      for (const conn of open) conn.destroy();
      await new Promise((resolve) => network.close(resolve));
    },
  };
}

// A port nothing listens on, asked of the system, as tests/fixture.mjs does.
async function freePort() {
  const probe = net.createServer();
  await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

// Start a bridge on the made-up fleet's local machine. `line: false` is the bridge as it was:
// polling alone. Without a port it takes a free one. Gives its address, its process, and a
// way to stop it.
export async function startBridge(world, { port = null, line = true, who = line ? 'new' : 'old', keep = `keep-${who}`, env = {} } = {}) {
  port ??= await freePort();
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, [join(root, 'bridge', 'server.mjs')], {
    env: { ...world.env, PORT: String(port), SIM_WHO: who, HERDR_WORLD_KEEP: join(world.dir, keep), ...(line ? {} : { HERDR_WORLD_LINE: 'off' }), ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  let err = '';
  child.stderr.on('data', (chunk) => (err += chunk));
  const closed = new Promise((resolve) => child.once('close', resolve));
  await new Promise((resolve, reject) => {
    child.stdout.on('data', (chunk) => {
      out += chunk;
      if (out.includes(base)) resolve();
    });
    child.once('error', reject);
    child.once('close', () => reject(new Error(err || 'the bridge stopped as it started')));
  });
  return {
    base,
    child,
    who,
    out: () => out,
    err: () => err,
    async stop() {
      child.kill();
      await closed;
    },
  };
}

// A page's view of a bridge: the latest picture it was sent, and waiting for something to show in it.
export async function openPage(base) {
  const html = await (await fetch(base)).text();
  const token = html.match(/herdr-world-token" content="([0-9a-f]+)"/)?.[1];
  if (!token) throw new Error('the bridge did not give this account its page');
  const response = await fetch(`${base}/events?t=${token}`);
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let latest = null;
  let waiting = [];
  let frames = 0;
  (async () => {
    let buffer = '';
    for (;;) {
      const { value, done } = await reader.read().catch(() => ({ done: true }));
      if (done) return;
      buffer += value;
      for (let at = buffer.indexOf('\n\n'); at >= 0; at = buffer.indexOf('\n\n')) {
        const frame = buffer.slice(0, at);
        buffer = buffer.slice(at + 2);
        if (!frame.startsWith('data: ')) continue;
        latest = JSON.parse(frame.slice(6));
        frames += 1;
        const now = Date.now();
        waiting = waiting.filter((item) => {
          const got = item.check(latest);
          if (got) item.resolve({ at: now, got });
          return !got;
        });
      }
    }
  })();
  return {
    base,
    token,
    latest: () => latest,
    frames: () => frames,
    // Resolves `{ at, got }` when `check(picture)` first gives something, with when that picture came.
    until(check, limit = 30000, what = 'what was waited for') {
      return new Promise((resolve, reject) => {
        const got = latest && check(latest);
        if (got) {
          resolve({ at: Date.now(), got });
          return;
        }
        const item = { check, resolve };
        waiting.push(item);
        setTimeout(() => {
          if (!waiting.includes(item)) return;
          waiting = waiting.filter((other) => other !== item);
          reject(new Error(`the page was not shown ${what} within ${limit} ms`));
        }, limit).unref();
      });
    },
    get: async (path) => (await fetch(base + path, { headers: { 'x-herdr-world': token } })).json(),
    close: () => reader.cancel().catch(() => {}),
  };
}

// One agent in a picture, by `<machine>/<pane>`.
export function agentIn(picture, key) {
  return picture?.machines.flatMap((machine) => machine.workspaces).flatMap((workspace) => workspace.agents).find((agent) => agent.key === key) ?? null;
}
