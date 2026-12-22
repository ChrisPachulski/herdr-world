// The adapter between the bridge and Herdr (bridge/herdr.mjs): that it words each call as the
// real Herdr 0.9.5 was recorded answering it, reads herdr-core by its published schema, and
// reads nothing from and sends nothing to a Herdr whose version or answers it does not know.
//
//   node --test bridge/herdr.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { hostname, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CALLS, SENDS, KNOWN, CORE_METHODS, LABEL, HerdrError, createHerdr, readVersion, standing, compareVersions, snapshotProblem, listProblem, coreSnapshot, appNames, addressOf, notInstalled, reason, foundLines } from './herdr.mjs';
import { startBridge } from '../tests/fixture.mjs';
import { DOCUMENT, answer, madeUpState } from '../tests/standin/core.mjs';

const recorded = JSON.parse(readFileSync(new URL('recorded/herdr-0.9.5.json', import.meta.url), 'utf8'));
const snapshots = recorded.calls.filter((entry) => entry.call === 'snapshot' && entry.code === 0).map((entry) => JSON.parse(entry.stdout).result.snapshot);
const copy = (value) => JSON.parse(JSON.stringify(value));

// Herdr 0.9.5 as it was recorded: each command line answers what the real one printed, in the
// order recorded, and one that was never recorded is an error.
function replay() {
  const left = recorded.calls.map((entry) => ({ ...entry }));
  const asked = [];
  const exec = (bin, argv) => {
    asked.push(argv);
    const at = left.findIndex((entry) => JSON.stringify(entry.argv) === JSON.stringify(argv));
    if (at < 0) return Promise.reject(new Error(`Herdr 0.9.5 was never recorded being asked: herdr ${argv.join(' ')}`));
    const [entry] = left.splice(at, 1);
    if (entry.code === 0) return Promise.resolve(entry.stdout);
    return Promise.reject(Object.assign(new Error(entry.stderr.trim().split('\n').pop()), { stderr: entry.stderr, stdout: entry.stdout, code: entry.code }));
  };
  return { exec, asked };
}

// A Herdr that says `version` and answers a snapshot with `snapshot` (a function of the argv).
function fake(version, snapshot = () => ({ version: version.split(' ')[1], workspaces: [], tabs: [], panes: [], agents: [] })) {
  const asked = [];
  const exec = (bin, argv) => {
    asked.push(argv);
    if (argv[0] === '--version') return version === null ? Promise.reject(Object.assign(new Error('spawn herdr ENOENT'), { code: 'ENOENT' })) : Promise.resolve(`${version}\n`);
    if (argv.includes('snapshot')) return Promise.resolve(JSON.stringify({ result: { snapshot: snapshot(argv) } }));
    return Promise.resolve('{"result":{"type":"ok"}}');
  };
  return { exec, asked };
}

test('the bridge asks sixteen things of Herdr, and eleven of them change something', () => {
  assert.equal(CALLS.length, 16);
  assert.equal(new Set(CALLS).size, 16);
  assert.deepEqual(CALLS.filter((name) => !SENDS.includes(name)), ['machines', 'snapshot', 'read', 'paneGet', 'paneRead']);
  const herdr = createHerdr({ exec: fake('herdr 0.9.5').exec });
  for (const name of CALLS) assert.equal(typeof herdr[name], 'function', name);
});

test('--version says which Herdr it is, and anything else is none', () => {
  assert.deepEqual(readVersion('herdr 0.9.5\n'), { kind: 'classic', version: '0.9.5', build: '' });
  assert.deepEqual(readVersion('hc 0.1.23'), { kind: 'core', version: '0.1.23', build: '' });
  assert.deepEqual(readVersion('herdr 0.9.6-preview.2'), { kind: 'classic', version: '0.9.6', build: '-preview.2' });
  for (const other of ['', 'tmux 3.4', 'herdr', 'Herdr version nine', 'hc\n0.1.23']) assert.equal(readVersion(other), null, other);
  assert.equal(compareVersions('0.9.5', '0.10.0'), -1);
  assert.equal(compareVersions('0.1.23', '0.1.23'), 0);
  assert.equal(compareVersions('1.0.0', '0.99.99'), 1);
  assert.equal(compareVersions('x', '0.1.0'), null);
});

test('a version is known, newer than the one checked, or unknown, with the reason', () => {
  assert.equal(recorded.herdr, KNOWN.classic.checked, 'the recording is of the version the adapter says it was checked against');
  assert.equal(DOCUMENT.info.version, KNOWN.core.checked, 'and the schema kept is of the herdr-core version it says');
  assert.equal(standing('classic', '0.9.5').state, 'known');
  assert.equal(standing('classic', '0.9.1').state, 'known');
  assert.equal(standing('classic', '0.9.7').state, 'newer');
  assert.match(standing('classic', '0.9.7').why, /newer than 0\.9\.5, the one herdr-world was checked against/);
  assert.match(standing('classic', '0.9.0').why, /older than 0\.9\.1/);
  assert.match(standing('classic', '0.10.0').why, /newer than any herdr-world knows/);
  assert.match(standing('classic', '1.0.0').why, /newer than any/);
  assert.equal(standing('core', '0.1.23').state, 'known');
  assert.equal(standing('core', '0.1.30').state, 'newer');
  assert.equal(standing('core', '0.2.0').state, 'unknown');
  assert.equal(standing('core', '0.1.3').state, 'unknown');
  assert.equal(standing('classic', 'soon').state, 'unknown');
});

test('every picture the real Herdr 0.9.5 gave is in the shape the adapter knows', () => {
  assert.equal(snapshots.length, 3);
  for (const snapshot of snapshots) assert.equal(snapshotProblem(snapshot), null);
  assert.deepEqual(snapshots.map((snapshot) => [snapshot.version, snapshot.protocol]), [['0.9.5', 22], ['0.9.5', 22], ['0.9.5', 22]]);
  const waiting = snapshots[1].agents[0];
  assert.deepEqual([waiting.agent, waiting.agent_status, waiting.pane_id], ['claude', 'blocked', 'w1:p1'], 'the real Herdr itself called the made-up stand-in claude and blocked');
  assert.deepEqual(recorded.keys.slice(0, 4), ['1b', '5b', '42', '31'], 'and delivered Down and 1 to it as a terminal would');
});

test('a picture in a shape the adapter does not know is named for what is wrong with it', () => {
  const good = snapshots[1];
  const broken = (change) => {
    const snapshot = copy(good);
    change(snapshot);
    return snapshotProblem(snapshot);
  };
  assert.match(broken((s) => (s.agents[0].agent_status = 'thinking')), /agents\[0\] has no agent_status that is one of idle, working, blocked, done, unknown/);
  assert.match(broken((s) => delete s.agents[0].pane_id), /agents\[0\] has no pane_id that is text/);
  assert.match(broken((s) => (s.agents = {})), /agents was an object, not a list/);
  assert.match(broken((s) => delete s.panes), /panes was a undefined, not a list/);
  assert.match(broken((s) => (s.workspaces[0].number = 'one')), /workspaces\[0\] has no number that is a number/);
  assert.match(broken((s) => (s.agents[0].state_change_seq = '7')), /state_change_seq/);
  assert.match(broken((s) => (s.panes[0].agent = { name: 'claude' })), /panes\[0\] has no agent that is text or nothing/);
  assert.match(snapshotProblem(null), /the snapshot was null/);
  assert.equal(broken((s) => (s.something_new = { a: 1 })), null, 'a field the bridge does not read is not looked at');
  assert.equal(broken((s) => (s.agents[0].brand_new = [1])), null);
});

test('each call is worded exactly as the real Herdr 0.9.5 was recorded answering it', async () => {
  const { exec, asked } = replay();
  const herdr = createHerdr({ bin: 'herdr', exec });
  const found = await herdr.probe();
  assert.deepEqual([found.kind, found.version, found.state], ['classic', '0.9.5', 'known']);
  assert.deepEqual(await herdr.machines(), []);
  assert.deepEqual((await herdr.snapshot(null, 20000)).agents, []);
  const space = await herdr.spaceCreate({ name: 'Made Up Space' }, null, 20000);
  assert.deepEqual([space.workspace.workspace_id, space.tab.tab_id, space.root_pane.pane_id], ['w1', 'w1:t1', 'w1:p1']);
  assert.deepEqual(await herdr.paneGet('w1:p1', null), { agent: null, status: 'unknown' });
  await herdr.paneRun('w1:p1', 'STANDIN_LOG=<home>/keys.log <standin>/claude', null, 20000);
  assert.deepEqual(await herdr.paneGet('w1:p1', null), { agent: 'claude', status: 'blocked' });
  const picture = await herdr.snapshot(null, 20000);
  assert.deepEqual(picture.agents.map((agent) => [agent.pane_id, agent.agent_status, agent.state_change_seq]), [['w1:p1', 'blocked', 1]]);
  assert.match(await herdr.paneRead('w1:p1', 8, null), /Do you want to proceed\?\n ❯ 1\. Yes/);
  assert.match(await herdr.read('w1:p1', { source: 'visible', lines: 120 }, null), /^❯ tidy the made-up build folder/);
  assert.match(await herdr.read('w1:p1', { source: 'recent-unwrapped', lines: 60, ansi: true }, null), /rm -rf build\/made-up/);
  await assert.rejects(herdr.prompt('w1:p1', 'a made-up reply', null, 20000), (error) => reason(error) === 'agent w1:p1 is blocked and requires interactive input');
  await herdr.keys('w1:p1', ['down'], null, 20000);
  await herdr.keys('w1:p1', ['1'], null, 20000);
  assert.deepEqual(await herdr.paneGet('w1:p1', null), { agent: 'claude', status: 'idle' });
  await herdr.prompt('w1:p1', 'a made-up reply', null, 20000);
  await herdr.prompt('w1:p1', '-a reply that starts with a dash', null, 20000);
  assert.ok(recorded.keys.includes('line:  -a reply that starts with a dash'), 'the real Herdr typed the dash, behind the space the adapter puts before it, as words and not as an option');
  const tab = await herdr.tabCreate({ workspace: 'w1', cwd: '<home>' }, null, 20000);
  assert.deepEqual([tab.tab.tab_id, tab.root_pane.pane_id], ['w1:t2', 'w1:p2']);
  await herdr.tabRename('w1:t2', 'Made Up Tab', null, 20000);
  await herdr.paneRename('w1:p2', 'Made Up Pane', null, 20000);
  await herdr.paneRename('w1:p2', null, null, 20000);
  await herdr.spaceRename('w1', 'Made Up Again', null, 20000);
  const later = await herdr.snapshot(null, 20000);
  assert.deepEqual([later.workspaces[0].label, later.tabs.map((entry) => entry.label), later.panes.map((pane) => pane.agent ?? null)], ['Made Up Again', ['1', 'Made Up Tab'], ['claude', null]]);
  await herdr.tabClose('w1:t2', null, 20000);
  await assert.rejects(herdr.paneGet('w9:p9', null), (error) => reason(error) === 'pane w9:p9 not found');
  await assert.rejects(herdr.read('w9:p9', { source: 'visible', lines: 5 }, null), (error) => reason(error) === 'agent target w9:p9 not found');
  await herdr.paneClose('w1:p1', null, 20000);
  const second = await herdr.spaceCreate({ name: 'Made Up Two' }, null, 20000);
  await herdr.spaceClose(second.workspace.workspace_id, null, 20000);
  // Every line recorded was asked for, in these words, but the one for a machine not saved.
  assert.deepEqual(asked.map((argv) => argv.join(' ')), recorded.calls.filter((entry) => entry.argv[0] !== '--machine').map((entry) => entry.argv.join(' ')));
});

test('another machine is asked through --machine, and a machine Herdr does not know is its own error', async () => {
  const { exec, asked } = replay();
  const herdr = createHerdr({ bin: 'herdr', exec });
  await assert.rejects(herdr.snapshot('nosuch', 20000), /unknown machine 'nosuch'/);
  assert.deepEqual(asked[asked.length - 1], ['--machine', 'nosuch', 'api', 'snapshot']);
  const other = fake('herdr 0.9.5');
  const again = createHerdr({ bin: 'herdr', exec: other.exec });
  await again.snapshot('box', 5000);
  await again.keys('w1:p1', ['enter'], 'box', 5000);
  await again.paneClose('w1:p1', 'box', 5000);
  assert.deepEqual(other.asked.slice(-2), [['--machine', 'box', 'agent', 'send-keys', 'w1:p1', 'enter'], ['--machine', 'box', 'pane', 'close', 'w1:p1']]);
});

test('nothing is sent to a machine before its picture has been read, or after one in a shape the adapter does not know', async () => {
  let shape = 'good';
  const { exec, asked } = fake('herdr 0.9.5', () => (shape === 'good' ? copy(snapshots[1]) : { ...copy(snapshots[1]), agents: [{ ...snapshots[1].agents[0], agent_status: 'pondering' }] }));
  const herdr = createHerdr({ bin: 'herdr', exec });
  await herdr.probe();
  assert.match(herdr.sure(null).why, /has not been read yet/);
  await assert.rejects(herdr.keys('w1:p1', ['1'], null, 5000), (error) => error.code === 'unsure' && /Nothing was sent/.test(error.message));
  await herdr.snapshot(null, 5000);
  assert.deepEqual(herdr.sure(null), { ok: true, why: null });
  await herdr.keys('w1:p1', ['1'], null, 5000);
  shape = 'strange';
  await assert.rejects(herdr.snapshot(null, 5000), (error) => error.code === 'shape' && /a shape herdr-world does not know: agents\[0\] has no agent_status/.test(error.message));
  assert.equal(herdr.sure(null).ok, false);
  for (const send of SENDS) {
    const args = send === 'tabCreate' ? [{ workspace: 'w1' }, null] : send === 'spaceCreate' ? [{ name: 'x' }, null] : ['w1:p1', send === 'keys' ? ['1'] : 'x', null];
    await assert.rejects(herdr[send](...args), (error) => error.code === 'unsure', send);
  }
  assert.equal(asked.filter((argv) => argv[0] !== '--version' && !argv.includes('snapshot')).length, 1, 'only the one key sent while the picture was good ever reached Herdr');
  // A picture that only failed to come (a slow machine) is not a strange one: the last good one stands.
  shape = 'good';
  await herdr.snapshot(null, 5000);
  assert.equal(herdr.sure(null).ok, true);
});

test('a Herdr of a version the adapter does not know is asked nothing and sent nothing', async () => {
  for (const [said, why] of [['herdr 0.10.0', /newer than any herdr-world knows/], ['herdr 0.8.2', /older than 0\.9\.1/], ['hc 0.2.0', /newer than any/], ['tmux 3.4', /which is no Herdr herdr-world knows/]]) {
    const { exec, asked } = fake(said);
    const ran = [];
    const herdr = createHerdr({ bin: 'herdr', exec, rpc: (...args) => (ran.push(args), Promise.reject(new Error('asked'))) });
    const found = await herdr.probe();
    assert.equal(found.state, 'unknown', said);
    assert.match(found.why, why, said);
    assert.equal(foundLines(found).error, true);
    assert.match(foundLines(found).lines.join('\n'), /ERROR: .*\n.*reads nothing from this Herdr and sends nothing to it/);
    for (const name of CALLS) await assert.rejects(herdr[name]('w1:p1', ['1'], null), (error) => error.code === 'unsure', `${said}: ${name}`);
    assert.deepEqual(asked, [['--version']], said);
    assert.deepEqual(ran, []);
    assert.equal(herdr.sure(null).ok, false);
  }
});

test('with no explicit command the adapter tries herdr, then hc, and says when neither is there', async () => {
  const tried = [];
  const exec = (bin, argv) => {
    tried.push(bin);
    return bin === 'hc' ? Promise.resolve('hc 0.1.23\n') : Promise.reject(Object.assign(new Error('spawn herdr ENOENT'), { code: 'ENOENT' }));
  };
  const state = madeUpState();
  const herdr = createHerdr({ exec, rpc: async (bin, method, params) => answer(state, method, params) });
  assert.deepEqual([(await herdr.probe()).kind, tried], ['core', ['herdr', 'hc']]);
  const none = createHerdr({ exec: fake(null).exec });
  const found = await none.probe();
  assert.equal(found.state, 'missing');
  assert.match(foundLines(found).lines[0], /WARNING: Herdr was not found \(looked for herdr, then hc\).*--demo/);
  await assert.rejects(none.snapshot(null, 1000), (error) => notInstalled(error));
});

test('a newer Herdr of the same line is spoken to, with one warning, and each machine answers for its own version', async () => {
  const warned = [];
  const { exec } = fake('herdr 0.9.7', (argv) => ({ version: argv[0] === '--machine' ? (argv[1] === 'old' ? '0.8.0' : '0.11.0') : '0.9.7', workspaces: [], tabs: [], panes: [], agents: [] }));
  const herdr = createHerdr({ bin: 'herdr', exec, warn: (line) => warned.push(line) });
  assert.equal((await herdr.probe()).state, 'newer');
  await herdr.snapshot(null, 5000);
  await herdr.snapshot(null, 5000);
  assert.equal(warned.length, 1);
  assert.match(warned[0], /WARNING: Herdr 0\.9\.7 is newer than 0\.9\.5/);
  await assert.rejects(herdr.snapshot('future', 5000), (error) => error.code === 'unsure' && /0\.11\.0 is newer than any/.test(error.message));
  await assert.rejects(herdr.snapshot('old', 5000), /0\.8\.0 is older/);
  assert.deepEqual([herdr.sure(null).ok, herdr.sure('future').ok, herdr.sure('old').ok], [true, false, false]);
  await assert.rejects(herdr.keys('w1:p1', ['1'], 'future', 5000), (error) => error.code === 'unsure');
  await herdr.keys('w1:p1', ['1'], null, 5000);
});

test('a classic picture that names no version is not one the adapter knows', async () => {
  const { exec } = fake('herdr 0.9.5', () => ({ workspaces: [], tabs: [], panes: [], agents: [] }));
  const herdr = createHerdr({ bin: 'herdr', exec });
  await assert.rejects(herdr.snapshot(null, 5000), /the snapshot names no version/);
  assert.equal(herdr.sure(null).ok, false);
});

// ---- herdr-core ----
// The adapter on herdr-core's way of speaking, against the stand-in that holds both sides to
// the published schema (tests/standin/core.mjs).
function coreHerdr(change = () => {}) {
  const state = madeUpState();
  change(state);
  const asked = [];
  const herdr = createHerdr({
    bin: 'hc', exec: async () => `hc ${state.version}\n`,
    rpc: async (bin, method, params) => {
      asked.push([method, params]);
      try {
        return answer(state, method, params);
      } catch (error) {
        if (!error.rpc) throw error;
        throw new HerdrError(error.rpc.message, { code: error.rpc.data.kind });
      }
    },
  });
  return { herdr, state, asked };
}

test('herdr-core says hello first: its generation and methods decide whether it is spoken to', async () => {
  const { herdr, asked } = coreHerdr();
  const found = await herdr.probe();
  assert.deepEqual([found.kind, found.version, found.state, found.bin], ['core', '0.1.23', 'known', 'hc']);
  assert.deepEqual(asked, [['hello', { generation: 1 }]]);
  assert.match(foundLines(found).lines[0], /speaking to herdr-core 0\.1\.23 through `hc` connect/);
  for (const method of CORE_METHODS) assert.ok(DOCUMENT.methods.some((entry) => entry.name === method), `${method} is in the published schema`);
  const lacking = coreHerdr((state) => (state.methods = DOCUMENT.methods.map((entry) => entry.name).filter((name) => name !== 'terminal.keys')));
  assert.match((await lacking.herdr.probe()).why, /does not offer terminal\.keys/);
  await assert.rejects(lacking.herdr.keys('c0:pt1', ['1'], null), (error) => error.code === 'unsure');
  const next = coreHerdr((state) => (state.generation = 2));
  assert.equal((await next.herdr.probe()).state, 'unknown');
  await assert.rejects(next.herdr.snapshot(null, 1000), (error) => error.code === 'unsure');
  assert.deepEqual(next.asked.map(([method]) => method), ['hello']);
});

test('herdr-core\'s terminals are read as spaces, tabs and panes: the desktop app\'s where it labelled them, a folder\'s otherwise', async () => {
  const { herdr } = coreHerdr();
  const picture = await herdr.snapshot(null, 5000);
  assert.equal(snapshotProblem(picture), null, 'what the adapter makes of core is in the shape the rest of the bridge reads');
  assert.deepEqual(picture.workspaces.map((space) => space.label), ['Made Up Billing', 'notes']);
  const [billing, notes] = picture.workspaces.map((space) => space.workspace_id);
  for (const id of [billing, notes]) assert.match(id, /^[A-Za-z0-9]{1,24}$/, 'a space id the bridge can keep a berth under');
  assert.deepEqual(picture.tabs.filter((tab) => tab.workspace_id === billing).map((tab) => tab.label), ['Migrate Invoices', '', '']);
  const seen = picture.agents.map((agent) => [addressOf(agent.pane_id), agent.workspace_id === billing ? 'billing' : 'notes', agent.agent_status, agent.agent]);
  assert.deepEqual(seen, [
    ['t1', 'billing', 'blocked', 'claude'],
    ['t2', 'billing', 'working', 'claude'],
    ['t3', 'billing', 'idle', 'codex'],             // a helper stands with the session that started it; looked at since its last turn, it is standing by
    ['t4', 'notes', 'unknown', 'claude'],           // `error` is shown as unsure
  ]);
  for (const agent of picture.agents) assert.match(agent.pane_id, /^[A-Za-z0-9]+:p[0-9A-Za-z]+$/, 'a pane id the bridge and the page accept');
  assert.deepEqual(picture.panes.filter((pane) => !pane.agent).map((pane) => addressOf(pane.pane_id)), ['t5'], 'a program that reports no status is a shell');
  assert.deepEqual(picture.agents.map((agent) => agent.state_change_seq), [1797900100000, 1797900200000, 1797900300000, 1797900400000]);
  const far = await herdr.snapshot('box', 5000);
  assert.deepEqual(far.agents.map((agent) => [addressOf(agent.pane_id), agent.agent_status, agent.cwd]), [['t7', 'done', '/srv/made-up']]);
  assert.deepEqual((await herdr.machines()).map((entry) => [entry.label, entry.enabled, entry.target]), [['box', true, 'made-up@box']]);
});

test('finished or standing by follows the desktop app\'s seen label where a terminal has one', () => {
  const list = { terminals: madeUpState().terminals.map(({ machine, text, ...kept }) => ({ ...kept, address: machine ? `${machine}/${kept.address}` : kept.address })) };
  const statusOf = (change) => {
    const mine = copy(list);
    change(mine.terminals[2]);
    return coreSnapshot(mine, null).snapshot.agents.find((agent) => addressOf(agent.pane_id) === 't3').agent_status;
  };
  assert.equal(statusOf(() => {}), 'idle');
  assert.equal(statusOf((terminal) => (terminal.turn = 5)), 'done', 'a turn finished since a person last looked');
  assert.equal(statusOf((terminal) => delete terminal.labels[LABEL.seen]), 'idle', 'with no label the program\'s own word stands');
  assert.equal(statusOf((terminal) => { delete terminal.labels[LABEL.seen]; terminal.status.state = 'done'; }), 'done');
  assert.equal(listProblem(list), null);
  assert.match(listProblem({ terminals: [{ ...list.terminals[0], status: { state: 'pondering' } }] }), /terminals\[0\]\.status has no state that is one of idle, working, blocked, done, error/);
  assert.match(listProblem({ terminals: [{ ...list.terminals[0], labels: null }] }), /labels/);
  assert.deepEqual([...appNames({ spaces: 'no' }).spaces], []);
  assert.deepEqual([...appNames({ spaces: [{ id: 's1', name: 'A', tabs: [{ id: 't1', name: 'B' }, { id: 't2' }, 7] }, null] }).tabs], [['t1', 'B']]);
});

test('on herdr-core a key, a reply, a close and a name go to the terminal they are for, on its machine', async () => {
  const { herdr, state, asked } = coreHerdr();
  const picture = await herdr.snapshot(null, 5000);
  const far = await herdr.snapshot('box', 5000);
  const pane = (address) => picture.agents.find((agent) => addressOf(agent.pane_id) === address).pane_id;
  assert.match(await herdr.read(pane('t1'), { source: 'visible', lines: 120 }, null), / Run the made-up migration\?\n ❯ 1\. Yes\n   2\. No\n/);
  await assert.rejects(herdr.prompt(pane('t1'), 'hello', null, 5000), (error) => error.code === 'blocked' && /blocked/.test(reason(error)));
  await herdr.keys(pane('t1'), ['1'], null, 5000);
  await herdr.prompt(pane('t2'), '-a made-up reply', null, 5000);
  await herdr.keys(far.agents[0].pane_id, ['esc'], 'box', 5000);
  assert.deepEqual(state.sent, [
    { method: 'terminal.keys', terminal: 't1', keys: ['1'] },
    { method: 'terminal.send', terminal: 't2', text: '-a made-up reply' },
    { method: 'terminal.keys', terminal: 'box/t7', keys: ['esc'] },
  ]);
  assert.deepEqual(await herdr.paneGet(pane('t1'), null), { agent: 'claude', status: 'working' });
  await herdr.paneRename(pane('t2'), 'Made Up Name', null, 5000);
  const tab = picture.agents.find((agent) => addressOf(agent.pane_id) === 't1').tab_id;
  await herdr.tabRename(tab, 'Made Up Tab', null, 5000);
  await herdr.spaceRename(picture.workspaces[0].workspace_id, 'Made Up Space', null, 5000);
  const named = await herdr.snapshot(null, 5000);
  assert.equal(named.workspaces[0].label, 'Made Up Space');
  assert.equal(named.tabs.find((entry) => entry.tab_id === tab).label, 'Made Up Tab');
  assert.equal(named.panes.find((entry) => addressOf(entry.pane_id) === 't2').label, 'Made Up Name');
  await herdr.paneRename(pane('t2'), null, null, 5000);
  assert.equal(state.terminals[1].labels[LABEL.name], undefined, 'a name handed back takes its label off');
  await herdr.paneClose(pane('t4'), null, 5000);
  assert.equal(state.terminals[3].state, 'finished');
  assert.deepEqual(asked.filter(([method]) => method === 'terminal.kill').map(([, params]) => params), [{ terminal: 't4' }]);
});

test('on herdr-core a new session stands beside the one it was started from, and a new space is one the desktop app shows too', async () => {
  const { herdr, state } = coreHerdr();
  const picture = await herdr.snapshot(null, 5000);
  const [billing, notes] = picture.workspaces.map((space) => space.workspace_id);
  const made = await herdr.tabCreate({ workspace: billing, cwd: '/home/made-up/billing' }, null, 5000);
  const shell = state.terminals.find((entry) => entry.address === addressOf(made.root_pane.pane_id));
  assert.equal(shell.labels[LABEL.space], state.terminals[0].labels[LABEL.space], 'the desktop app\'s own label for the space');
  assert.match(shell.labels[LABEL.tab], /^t[0-9a-f]{32}$/);
  assert.equal(shell.labels[LABEL.seen], '0');
  assert.equal((await herdr.paneGet(made.root_pane.pane_id, null)).agent, null, 'a shell until the launcher is typed');
  await herdr.paneRun(made.root_pane.pane_id, 'claude', null, 5000);
  assert.deepEqual(state.sent[state.sent.length - 1], { method: 'terminal.send', terminal: shell.address, text: 'claude' });
  const after = await herdr.snapshot(null, 5000);
  const mine = after.agents.find((agent) => agent.pane_id === made.root_pane.pane_id);
  assert.deepEqual([mine.workspace_id, mine.tab_id, mine.agent_status], [billing, made.tab.tab_id, 'idle']);
  // Beside a session in a plain folder it carries this bridge's own label, whatever folder it starts in.
  const plain = await herdr.tabCreate({ workspace: notes, cwd: '/home/made-up/elsewhere' }, null, 5000);
  assert.equal(state.terminals.find((entry) => entry.address === addressOf(plain.root_pane.pane_id)).labels[LABEL.in], 'cwd:/home/made-up/notes');
  const again = await herdr.snapshot(null, 5000);
  assert.equal(again.panes.find((entry) => entry.pane_id === plain.root_pane.pane_id).workspace_id, notes);
  assert.ok(again.tabs.some((entry) => entry.tab_id === plain.tab.tab_id), 'the tab the bridge was told of is the tab the next picture shows');
  await herdr.tabClose(plain.tab.tab_id, null, 5000);
  assert.equal(state.terminals.find((entry) => entry.address === addressOf(plain.root_pane.pane_id)).state, 'finished');
  await assert.rejects(herdr.spaceCreate({ name: 'Made Up New' }, 'box', 5000), (error) => error.code === 'unsure', 'not before that machine has been read');
  await herdr.snapshot('box', 5000);
  const space = await herdr.spaceCreate({ name: 'Made Up New' }, 'box', 5000);
  const root = state.terminals.find((entry) => entry.machine === 'box' && entry.address === addressOf(space.root_pane.pane_id));
  assert.match(root.labels[LABEL.space], /^s[0-9a-f]{32}$/);
  const far = await herdr.snapshot('box', 5000);
  assert.deepEqual(far.workspaces.find((entry) => entry.workspace_id === space.workspace.workspace_id).label, 'Made Up New');
  await herdr.spaceClose(space.workspace.workspace_id, 'box', 5000);
  assert.equal(root.state, 'finished');
  await assert.rejects(herdr.tabClose('c0:tnothere', null, 5000), /no longer there/);
});

test('on herdr-core a machine whose line is down is dark for its reason, and a strange status sends nothing', async () => {
  const down = coreHerdr((state) => Object.assign(state.machines[0], { state: 'needs_login', why: 'its key is locked' }));
  await down.herdr.snapshot(null, 5000);
  await assert.rejects(down.herdr.snapshot('box', 5000), /box is needs login: its key is locked/);
  await assert.rejects(down.herdr.snapshot('nowhere', 5000), /no machine called nowhere/);
  const strange = coreHerdr((state) => (state.terminals[1].status.state = 'pondering'));
  await assert.rejects(strange.herdr.snapshot(null, 5000), (error) => error.code === 'shape' && /status has no state that is one of/.test(error.message));
  await assert.rejects(strange.herdr.keys('c0:pt1', ['1'], null, 5000), (error) => error.code === 'unsure');
  assert.deepEqual(strange.state.sent, []);
});

// The whole bridge on herdr-core's way of speaking: `hc --version`, then a process of
// `hc connect` a request, as bridge/herdr.mjs starts them, against the stand-in command.
test('a bridge whose Herdr is herdr-core shows its sessions and sends an answer through hc connect', async (t) => {
  const home = mkdtempSync(join(tmpdir(), 'world-core-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const example = JSON.parse(readFileSync(new URL('../fleet.example.json', import.meta.url), 'utf8'));
  const machines = [{ ...example.machines[0], id: 'here', name: 'HERE', short: 'HERE', bridge: undefined, match: [hostname().split('.')[0].toLowerCase()] }, { ...example.machines[1], id: 'box', name: 'BOX', short: 'BOX', bridge: undefined, match: ['box'] }];
  writeFileSync(join(home, 'fleet.json'), JSON.stringify({ ...example, machines, names: false }));
  const file = join(home, 'core.json');
  writeFileSync(file, JSON.stringify(madeUpState()));
  const bridge = await startBridge(t, {
    env: { HOME: home, HERDR_BIN: fileURLToPath(new URL('../tests/standin/hc.mjs', import.meta.url)), STANDIN_CORE: file, HERDR_WORLD_NAMES: 'off', HERDR_WORLD_FLEET: join(home, 'fleet.json'), HERDR_WORLD_KEEP: join(home, 'keep') },
  });
  const agents = (state, id) => state.machines.find((machine) => machine.id === id)?.workspaces.flatMap((space) => space.agents) ?? [];
  // One picture with both machines in it: the bridge sends another only when something changes.
  const picture = await bridge.until((state) => (agents(state, 'here').some((agent) => agent.dialog?.revision) && agents(state, 'box').length ? state : null));
  const asked = agents(picture, 'here').find((agent) => agent.dialog?.revision);
  assert.match(bridge.said(), /speaking to herdr-core 0\.1\.23 through/);
  assert.equal(asked.status, 'blocked');
  assert.equal(asked.dialog.question, 'Run the made-up migration?');
  assert.deepEqual(asked.dialog.options.map((option) => [option.key, option.label]), [['1', 'Yes'], ['2', 'No']]);
  assert.equal(agents(picture, 'box')[0].status, 'done');
  // The page says which answer; the bridge reads the pane again and sends that answer's own number.
  const sent = await bridge.post('/api/keys', { machine: 'here', pane: asked.pane, answer: 0, seq: asked.seq, revision: asked.dialog.revision });
  assert.equal(sent.status, 200, await sent.text());
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')).sent[0], { method: 'terminal.keys', terminal: 't1', keys: ['1'] });
  const moved = await bridge.until((state) => agents(state, 'here').find((agent) => agent.pane === asked.pane && agent.status !== 'blocked'));
  assert.equal(moved.status, 'working');
});
