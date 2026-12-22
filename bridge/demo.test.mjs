// The demo fleet (bridge/demo.mjs): that it is what it says, that its screens read as real
// ones do, that it keeps moving, and that a bridge started with --demo sends an answer to the
// stand-in and to nothing else.
//
//   node --test bridge/demo.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDemo, demoFleet, demoQuestions, WAITING_AT_MOST, DEMO_VERSION } from './demo.mjs';
import { createHerdr, snapshotProblem } from './herdr.mjs';
import { parseDialog } from './live.mjs';
import { digest, meterOf } from '../world/screen.js';

const LABELS = ['', 'demo-studio', 'demo-laptop', 'demo-homelab', 'demo-buildbox'];
const example = JSON.parse(readFileSync(new URL('../fleet.example.json', import.meta.url), 'utf8'));
const at = (label, ...args) => [...(label ? ['--machine', label] : []), ...args];
const snapshotOf = async (demo, label) => JSON.parse(await demo.handle(at(label, 'api', 'snapshot'))).result.snapshot;
const everyone = async (demo) => (await Promise.all(LABELS.map(async (label) => (await snapshotOf(demo, label)).agents.map((agent) => ({ label, ...agent }))))).flat();

function clocked() {
  const clock = { now: Date.UTC(2026, 11, 22, 9) };
  return { clock, demo: createDemo({ now: () => clock.now }) };
}

test('the demo is five made-up machines and about twenty sessions, three of them waiting at the start', async () => {
  const { demo } = clocked();
  const has = demo.summary();
  assert.equal(has.machines, 5);
  assert.equal(has.sessions, 20);
  assert.equal(has.waiting, 3);
  const states = (await everyone(demo)).map((agent) => agent.agent_status);
  for (const state of ['blocked', 'working', 'done', 'idle']) assert.ok(states.includes(state), `somebody is ${state} when the demo starts`);
});

test('every machine, folder, status line and conversation of the demo says it is made up', async () => {
  const { demo } = clocked();
  const fleet = demoFleet(example, 'somehost');
  assert.equal(fleet.machines.length, 5);
  for (const machine of fleet.machines) {
    assert.match(machine.name, /^DEMO /);
    assert.match(machine.short, /^DEMO /);
    assert.notEqual(machine.bridge, true, 'no demo machine runs a bridge, so nothing is read over ssh');
  }
  assert.deepEqual(fleet.machines.map((machine) => machine.match[0]), ['somehost', ...LABELS.slice(1)]);
  assert.equal(fleet.names, false);
  for (const agent of await everyone(demo)) {
    assert.match(agent.cwd, /^\/home\/demo\/made-up\//);
    const screen = await demo.handle(at(agent.label, 'agent', 'read', agent.pane_id, '--source', 'recent', '--lines', '200'));
    assert.match(screen, /Made-up demo session/);
    if (agent.agent_status !== 'blocked') assert.equal(meterOf(screen).tag, 'DEMO');
  }
});

test('the stand-in answers in the shape the adapter holds Herdr 0.9.5 to', async () => {
  const { demo } = clocked();
  for (const label of LABELS) {
    const snapshot = await snapshotOf(demo, label);
    assert.equal(snapshotProblem(snapshot), null);
    assert.equal(snapshot.version, DEMO_VERSION);
    assert.match(snapshot.stand_in, /made-up/);
  }
  assert.deepEqual(JSON.parse(await demo.handle(['machine', 'list', '--json'])).map((entry) => [entry.label, entry.enabled, entry.target]), LABELS.slice(1).map((label) => [label, true, '']));
  await assert.rejects(demo.handle(['--machine', 'nosuch', 'api', 'snapshot']), /unknown machine/);
});

test('every made-up question reads through the bridge\'s own reader as its question and its answers', () => {
  for (const made of demoQuestions()) {
    const dialog = parseDialog(made.screen);
    assert.equal(dialog.question, made.question, made.key);
    if (made.kind === 'numbered') {
      assert.deepEqual(dialog.options.map((option) => option.label), made.labels, made.key);
      assert.deepEqual(dialog.options.map((option) => option.key), made.labels.map((_, i) => String(i + 1)), made.key);
      assert.deepEqual(dialog.options.map((option) => option.detail), made.details, made.key);
    } else {
      assert.deepEqual(dialog.choices.map((choice) => choice.label), made.labels, made.key);
      assert.deepEqual(dialog.choices.map((choice) => choice.on), made.labels.map((_, i) => i === 0), made.key);
    }
    // What it wants to do is cut out of the conversation, as with a real dialog.
    const view = digest(made.screen, dialog.question);
    assert.deepEqual(view.items.map((item) => item.kind), ['you', 'said'], made.key);
    if (made.key === 'migrate') assert.equal(view.wants, 'Bash command\nnpm run migrate -- --env staging\nRun the made-up invoice migration against staging');
  }
});

test('left alone for an hour the fleet keeps working: sessions ask, finish and start again, and never all wait at once', async () => {
  const { clock, demo } = clocked();
  const seen = new Map();                             // session -> the states it has been in, in order
  let most = 0;
  for (let step = 0; step < 720; step += 1) {
    clock.now += 5000;
    const all = await everyone(demo);
    most = Math.max(most, all.filter((agent) => agent.agent_status === 'blocked').length);
    for (const agent of all) {
      const key = `${agent.label}/${agent.pane_id}`;
      const was = seen.get(key) ?? [];
      if (was[was.length - 1]?.status !== agent.agent_status) {
        assert.ok(!was.length || agent.state_change_seq > was[was.length - 1].seq, 'a change of state takes a new number, as Herdr gives one');
        was.push({ status: agent.agent_status, seq: agent.state_change_seq });
      }
      seen.set(key, was);
      // Every screen along the way is one the reader knows: nothing falls through as plain text.
      if (step % 24 === 0) {
        const screen = await demo.handle(at(agent.label, 'agent', 'read', agent.pane_id, '--source', 'recent', '--lines', '200'));
        const view = digest(screen, agent.agent_status === 'blocked' ? parseDialog(screen).question : null);
        assert.equal(view.plain, false, key);
        assert.equal(view.items.filter((item) => item.kind === 'other').length, 0, `${key}: ${JSON.stringify(view.items.filter((item) => item.kind === 'other'))}`);
        if (agent.agent_status === 'working') assert.ok(view.working, `${key} shows what it is working on`);
      }
    }
  }
  assert.equal(seen.size, 20);
  assert.ok(most >= 3 && most <= WAITING_AT_MOST, `at most ${WAITING_AT_MOST} wait at once (saw ${most})`);
  const rounds = [...seen.values()].filter((states) => states.map((state) => state.status).join(' ').includes('done idle working'));
  assert.ok(rounds.length >= 10, `sessions finish, rest and start again (${rounds.length} did)`);
  assert.ok([...seen.values()].some((states) => states.filter((state) => state.status === 'blocked').length >= 1 && states[0].status !== 'blocked'), 'a session that was working came to ask');
});

test('a key at a made-up question goes to the stand-in, answers it, and is kept in its input log', async () => {
  const { demo } = clocked();
  const before = (await snapshotOf(demo, '')).agents.find((agent) => agent.pane_id === 'w1:p1');
  assert.equal(before.agent_status, 'blocked');
  await demo.handle(['agent', 'send-keys', 'w1:p1', '1']);
  const after = (await snapshotOf(demo, '')).agents.find((agent) => agent.pane_id === 'w1:p1');
  assert.equal(after.agent_status, 'working');
  assert.ok(after.state_change_seq > before.state_change_seq);
  assert.match(await demo.handle(['agent', 'read', 'w1:p1', '--source', 'recent', '--lines', '80']), /Bash\(npm run migrate -- --env staging\)/);
  assert.deepEqual(demo.inputs().map(({ machine, cmd, pane, args }) => ({ machine, cmd, pane, args })), [{ machine: 'tower', cmd: 'send-keys', pane: 'w1:p1', args: ['1'] }]);
});

test('the arrows move the pointer without answering, Enter takes the answer pointed at, and No stops the session', async () => {
  const { demo } = clocked();
  const pane = at('demo-studio', 'agent', 'read', 'w1:p1', '--source', 'visible', '--lines', '120');
  const seq = async () => (await snapshotOf(demo, 'demo-studio')).agents.find((agent) => agent.pane_id === 'w1:p1');
  const first = await seq();
  await demo.handle(at('demo-studio', 'agent', 'send-keys', 'w1:p1', 'down'));
  assert.match(await demo.handle(pane), /❯ 2\. No, and tell Claude what to do differently/);
  assert.deepEqual([(await seq()).agent_status, (await seq()).state_change_seq], ['blocked', first.state_change_seq], 'a moved pointer is no change of state');
  await demo.handle(at('demo-studio', 'agent', 'send-keys', 'w1:p1', 'enter'));
  assert.equal((await seq()).agent_status, 'idle');
  const view = digest(await demo.handle(at('demo-studio', 'agent', 'read', 'w1:p1', '--source', 'recent', '--lines', '80')), null);
  assert.ok(view.items.some((item) => item.kind === 'note' && /^Interrupted/.test(item.text)));
});

test('a typed reply is refused at a question, as Herdr refuses it, and otherwise goes to the stand-in alone', async () => {
  const { clock, demo } = clocked();
  await assert.rejects(demo.handle(['agent', 'prompt', 'w1:p1', 'hello']), (error) => JSON.parse(error.stderr).error.code === 'agent_blocked');
  assert.equal(demo.inputs().length, 0);
  await demo.handle(['agent', 'prompt', 'w1:p2', 'please also cover the made-up partial refund']);
  assert.deepEqual(demo.inputs().map((entry) => [entry.cmd, entry.pane, entry.args[0]]), [['prompt', 'w1:p2', 'please also cover the made-up partial refund']]);
  const view = digest(await demo.handle(['agent', 'read', 'w1:p2', '--source', 'recent', '--lines', '200']), null);
  assert.ok(view.items.some((item) => item.kind === 'you' && item.text === 'please also cover the made-up partial refund'));
  assert.ok(view.items.some((item) => item.kind === 'said' && /no model read that/.test(item.text)), 'the stand-in says it is a stand-in');
  clock.now += 20000;
  assert.equal((await snapshotOf(demo, '')).agents.find((agent) => agent.pane_id === 'w1:p2').agent_status, 'done');
});

test('a new space and a new session start a made-up session, and closing takes it away', async () => {
  const { demo } = clocked();
  const made = JSON.parse(await demo.handle(at('demo-laptop', 'workspace', 'create', '--label', 'Made Up Notes', '--no-focus'))).result;
  assert.equal(made.workspace.label, 'Made Up Notes');
  assert.equal(JSON.parse(await demo.handle(at('demo-laptop', 'pane', 'get', made.root_pane.pane_id))).result.pane.agent, undefined, 'a new tab is a shell until a launcher is typed');
  await demo.handle(at('demo-laptop', 'pane', 'run', made.root_pane.pane_id, "cd ~/'made-up/notes' && claude"));
  const pane = JSON.parse(await demo.handle(at('demo-laptop', 'pane', 'get', made.root_pane.pane_id))).result.pane;
  assert.deepEqual([pane.agent, pane.agent_status, pane.cwd], ['claude', 'idle', '/home/demo/made-up/notes']);
  const tab = JSON.parse(await demo.handle(at('demo-laptop', 'tab', 'create', '--workspace', made.workspace.workspace_id, '--no-focus'))).result;
  await demo.handle(at('demo-laptop', 'pane', 'run', tab.root_pane.pane_id, 'codex'));
  const snapshot = await snapshotOf(demo, 'demo-laptop');
  assert.equal(snapshotProblem(snapshot), null);
  assert.deepEqual(snapshot.agents.filter((agent) => agent.workspace_id === made.workspace.workspace_id).map((agent) => agent.agent), ['claude', 'codex']);
  await demo.handle(at('demo-laptop', 'tab', 'close', tab.tab.tab_id));
  await demo.handle(at('demo-laptop', 'pane', 'close', made.root_pane.pane_id));
  assert.ok(!(await snapshotOf(demo, 'demo-laptop')).workspaces.some((space) => space.workspace_id === made.workspace.workspace_id), 'a workspace goes with its last pane');
  assert.deepEqual(demo.inputs().map((entry) => entry.cmd), ['run', 'run'], 'the launchers typed are kept too');
});

test('through the adapter the stand-in is spoken to and no command is ever started', async () => {
  const { demo } = clocked();
  const ran = [];
  const refuse = (...args) => {
    ran.push(args);
    return Promise.reject(new Error('a command was started'));
  };
  const herdr = createHerdr({ standIn: demo, exec: refuse, rpc: refuse, bin: '/nonexistent/herdr' });
  assert.equal((await herdr.probe()).bin, 'the demo stand-in');
  assert.deepEqual((await herdr.machines()).map((entry) => entry.label), LABELS.slice(1));
  const snapshot = await herdr.snapshot('demo-buildbox', 5000);
  assert.equal(snapshot.agents.length, 3);
  await herdr.keys('w2:p1', ['1'], 'demo-buildbox', 5000);
  assert.deepEqual(demo.inputs().map((entry) => [entry.machine, entry.pane, entry.args]), [['buildbox', 'w2:p1', ['1']]]);
  assert.deepEqual(ran, []);
});

// A bridge started with --demo, its PATH leading to commands that leave a mark if they are
// ever started. The mark must not be there at the end.
async function demoBridge(t) {
  const home = mkdtempSync(join(tmpdir(), 'world-demo-'));
  const trap = join(home, 'trap');
  for (const name of ['herdr', 'hc', 'ssh', 'claude']) writeFileSync(join(home, name), `#!/bin/sh\necho "${name} $*" >> "${trap}"\nexit 1\n`, { mode: 0o700 });
  const socket = createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const port = socket.address().port;
  await new Promise((resolve) => socket.close(resolve));
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, [fileURLToPath(new URL('server.mjs', import.meta.url)), '--demo'], {
    env: { PATH: `${home}:/usr/bin:/bin`, HOME: home, PORT: String(port), HERDR_BIN: join(home, 'herdr'), HERDR_WORLD_KEEP: join(home, 'keep'), HERDR_WORLD_FLEET: join(home, 'no-such-fleet.json') },
  });
  const closed = once(child, 'close');
  t.after(async () => {
    child.kill();
    await closed;
    rmSync(home, { recursive: true, force: true });
  });
  let said = '';
  child.stderr.on('data', (chunk) => (said += chunk));
  await new Promise((resolve, reject) => {
    child.stdout.on('data', (chunk) => {
      said += chunk;
      if (said.includes('DEMO TOWER')) resolve();
    });
    child.once('close', () => reject(new Error(said || 'the demo bridge stopped at start-up')));
  });
  const token = (await (await fetch(base)).text()).match(/herdr-world-token" content="([0-9a-f]+)"/)?.[1];
  const reader = (await fetch(`${base}/events?t=${token}`)).body.pipeThrough(new TextDecoderStream()).getReader();
  t.after(() => reader.cancel().catch(() => {}));
  let buffer = '';
  // The next fleet picture for which `wanted` gives something, and what it gave.
  async function until(wanted) {
    for (;;) {
      const end = buffer.indexOf('\n\n');
      if (end === -1) {
        const { value, done } = await reader.read();
        if (done) throw new Error('the bridge stopped sending');
        buffer += value;
        continue;
      }
      const frame = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      const found = frame.startsWith('data: ') ? wanted(JSON.parse(frame.slice(6))) : null;
      if (found) return found;
    }
  }
  const post = (path, body, more = {}) => fetch(base + path, { method: 'POST', headers: { 'x-herdr-world': token, origin: base, 'content-type': 'application/json', ...more.headers }, body: more.raw ?? JSON.stringify(body) });
  return { base, home, trap, said: () => said, until, post, log: join(home, 'keep', 'demo-input.jsonl') };
}

test('a bridge started with --demo shows the made-up fleet, sends an answer to the stand-in only, and starts no herdr, hc, ssh or claude', async (t) => {
  const bridge = await demoBridge(t);
  assert.match(bridge.said(), /DEMO: a made-up fleet of 5 machines, 14 spaces and 20 sessions/);
  const picture = await bridge.until((state) => (state.machines.every((machine) => machine.online) ? state : null));
  assert.match(picture.demo, /made-up fleet/);
  assert.deepEqual(picture.machines.map((machine) => machine.name), ['DEMO TOWER', 'DEMO STUDIO', 'DEMO LAPTOP', 'DEMO HOMELAB', 'DEMO BUILDBOX']);
  assert.equal(picture.machines.flatMap((machine) => machine.workspaces.flatMap((space) => space.agents)).length, 20);
  // The question as the page gets it, read by the bridge from the stand-in's screen.
  const waiting = (state) => state.machines.find((machine) => machine.id === 'buildbox')?.workspaces.flatMap((space) => space.agents).find((agent) => agent.pane === 'w2:p1');
  const asked = await bridge.until((state) => (waiting(state)?.dialog?.revision ? waiting(state) : null));
  assert.equal(asked.dialog.question, 'Do you want to proceed?');
  assert.equal(asked.dialog.wants, 'Bash command\ngit push origin release/4.2\nPush the made-up release branch');
  assert.deepEqual(asked.dialog.options.map((option) => option.key), ['1', '2', '3']);
  // An answer bound to another question is refused; the one shown goes through.
  assert.equal((await bridge.post('/api/keys', { machine: 'buildbox', pane: 'w2:p1', keys: ['1'], seq: asked.seq, revision: 'not-this-one' })).status, 409);
  assert.equal(existsSync(bridge.log), false);
  assert.equal((await bridge.post('/api/keys', { machine: 'buildbox', pane: 'w2:p1', keys: ['1'], seq: asked.seq, revision: asked.dialog.revision })).status, 200);
  const logged = readFileSync(bridge.log, 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  assert.deepEqual(logged.map(({ machine, cmd, pane, args }) => ({ machine, cmd, pane, args })), [{ machine: 'buildbox', cmd: 'send-keys', pane: 'w2:p1', args: ['1'] }]);
  const moved = await bridge.until((state) => (waiting(state)?.status !== 'blocked' ? waiting(state) : null));
  assert.equal(moved.status, 'working');
  // A reply to a working session, and an image pasted to a session on another made-up machine.
  assert.equal((await bridge.post('/api/prompt', { machine: 'studio', pane: 'w1:p2', text: 'a made-up reply' })).status, 200);
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
  const pasted = await bridge.post('/api/attach?machine=homelab&pane=w1:p1', null, { headers: { 'content-type': 'image/png' }, raw: png });
  assert.equal(pasted.status, 200);
  assert.ok((await pasted.json()).path.startsWith(join(bridge.home, 'keep', 'pastes')), 'an image pasted in the demo stays in the demo\'s own folder');
  assert.equal(readFileSync(bridge.log, 'utf8').trim().split('\n').length, 2);
  assert.equal(existsSync(bridge.trap), false, existsSync(bridge.trap) ? `a command was started: ${readFileSync(bridge.trap, 'utf8')}` : '');
  assert.equal(existsSync(join(bridge.home, '.config')), false, 'the demo writes nothing under the home folder');
  assert.equal(existsSync(join(bridge.home, '.cache')), false);
});
