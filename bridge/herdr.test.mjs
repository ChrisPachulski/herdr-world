// The one way to Herdr (herdr.mjs, herdr-core.mjs): it knows the two programs it was written for by
// what real ones answered (tests/recorded), says so when it meets another, and never types a thing
// into a Herdr it does not know.
//
//   node --test bridge/herdr.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { answerFault, createHerdr, identify, snapshotFault, socketOf } from './herdr.mjs';
import { createCore, helloFault, listFault, snapshotOf, sshTarget } from './herdr-core.mjs';
import { indexSnapshot } from './live.mjs';
import { connect, fixture, tokenOf } from '../tests/fixture.mjs';

const recorded = new URL('../tests/recorded/', import.meta.url);
const read = (name) => JSON.parse(readFileSync(new URL(name, recorded), 'utf8'));
const recordings = (kind) => readdirSync(recorded).filter((name) => name.startsWith(kind + '-')).map(read);
const copy = (value) => JSON.parse(JSON.stringify(value));

test('a program is known by its name and its version, and anything else is told apart in words', () => {
  const cases = [['herdr 0.9.5', 'herdr'], ['herdr 0.9.5\n', 'herdr'], ['herdr 0.9.12 (abc)', 'herdr'], ['herdr 0.9.5-preview.3', 'herdr'], ['hc 0.1.21', 'hc'], ['hc 0.1.23', 'hc'], ['hc 0.2.0', 'hc'], ['herdr-tmux (tmux in the place of Herdr)', 'tmux']];
  for (const [said, kind] of cases) assert.equal(identify(said).kind, kind, said);
  for (const said of ['herdr 0.9.4', 'herdr 0.10.0', 'herdr 1.0.0', 'hc 0.1.20', 'hc 1.0.0', 'herdr', '', 'tmux 3.5', 'herdr-tmuxes', 'herdr 0.9', 'other herdr 0.9.5', null]) {
    const { kind, problem } = identify(said);
    assert.equal(kind, undefined, String(said));
    assert.match(problem, /knows Herdr 0\.9\.5/);
  }
  assert.match(identify('herdr 1.0.0').problem, /herdr 1\.0\.0/);
});

test('what real Herdr 0.9.5 answered is in the shape known, and a change to any part read is caught', () => {
  const all = recordings('herdr');
  assert.ok(all.length > 0);
  for (const record of all) {
    assert.ok(identify(record.of).kind, record.of);
    const answer = record['api snapshot'];
    assert.ok(answer.result.snapshot.agents.length > 5);
    assert.equal(snapshotFault(answer), null);
    assert.equal(answerFault('pane get', record['pane get'], record['pane get'].result.pane.pane_id), null);
    const broken = {
      'no result': (a) => delete a.result, 'no snapshot': (a) => delete a.result.snapshot,
      ...Object.fromEntries(['workspaces', 'tabs', 'panes', 'agents'].map((list) => ['no ' + list, (a) => delete a.result.snapshot[list]])),
      'agents by name': (a) => (a.result.snapshot.agents = Object.fromEntries(a.result.snapshot.agents.map((item) => [item.pane_id, item]))),
      'another version': (a) => (a.result.snapshot.version = '1.0.0'),
      'an agent of another key': (a) => (a.result.snapshot.agents[0] = { ...a.result.snapshot.agents[0], pane_id: undefined, pane: 'w1:p1' }),
      'a pane id of another form': (a) => (a.result.snapshot.agents[0].pane_id = 'pane/1'),
      'a status of another key': (a) => delete a.result.snapshot.agents[0].agent_status,
      'a count in words': (a) => (a.result.snapshot.agents[0].state_change_seq = 'seven'),
      'two agents in one pane': (a) => a.result.snapshot.agents.push(a.result.snapshot.agents[0]),
      'an agent of nowhere': (a) => (a.result.snapshot.agents[0].workspace_id = 'w999'),
      'a workspace of another key': (a) => delete a.result.snapshot.workspaces[0].workspace_id,
    };
    for (const [what, damage] of Object.entries(broken)) {
      const other = copy(answer);
      damage(other);
      assert.equal(typeof snapshotFault(other), 'string', what);
    }
  }
});

const WRITES = [['agent', 'send-keys', 'w1:p1', '1'], ['agent', 'prompt', 'w1:p1', 'go on'], ['pane', 'run', 'w1:p1', 'claude'], ['pane', 'close', 'w1:p1'], ['tab', 'create', '--workspace', 'w1'], ['tab', 'close', 'w1:t1'], ['tab', 'rename', 'w1:t1', 'x'], ['workspace', 'create', '--label', 'x'], ['workspace', 'close', 'w1'], ['workspace', 'rename', 'w1', 'x'], ['pane', 'rename', 'w1:p1', 'x']];
const good = () => ({ result: { snapshot: { version: '0.9.5', protocol: 22, workspaces: [{ workspace_id: 'w1', number: 1, label: 'one' }], tabs: [{ tab_id: 'w1:t1', workspace_id: 'w1' }], panes: [{ pane_id: 'w1:p1', workspace_id: 'w1' }], agents: [{ pane_id: 'w1:p1', workspace_id: 'w1', agent_status: 'blocked', state_change_seq: 4 }] } } });

function rig({ version = 'herdr 0.9.5', bins = ['herdr'], snapshot = good() } = {}) {
  const state = { version, snapshot, clock: 0, calls: [], lines: [] };
  const exec = async (bin, argv) => {
    if (argv[0] === '--version') {
      const said = typeof state.version === 'function' ? state.version(bin) : state.version;
      if (said instanceof Error) throw said;
      return said + '\n';
    }
    state.calls.push(argv.join(' '));
    const doing = argv.slice(argv[0] === '--machine' ? 2 : 0).slice(0, 2).join(' ');
    if (doing === 'api snapshot') return typeof state.snapshot === 'string' ? state.snapshot : JSON.stringify(state.snapshot);
    if (doing === 'tab create' || doing === 'workspace create') return JSON.stringify({ result: { workspace: { workspace_id: 'w2' }, tab: { tab_id: 'w2:t1' }, root_pane: { pane_id: 'w2:p1' } } });
    return '{}';
  };
  const herdr = createHerdr({ bins, exec, say: (line) => state.lines.push(line), tell: () => {}, now: () => state.clock });
  return { state, herdr };
}

test('nothing at all is asked of or sent to a Herdr of a version not known, and it says so once', async () => {
  const gone = Object.assign(new Error('exit 1'), { code: 1 });
  for (const version of ['herdr 1.0.0', 'herdr 0.9.4', 'hc 2.0.0', 'something else', gone]) {
    const { state, herdr } = rig({ version });
    for (const argv of [['api', 'snapshot'], ['machine', 'list', '--json'], ['agent', 'read', 'w1:p1'], ...WRITES]) await assert.rejects(herdr.run(argv), /herdr-world (knows|was not)|knows Herdr/, String(version));
    assert.deepEqual(state.calls, [], String(version));
    assert.equal(state.lines.length, 1);
    assert.match(state.lines[0], /^FAILED: .*nothing is sent to it/);
  }
});

test('after an answer in a shape not known nothing is typed on that machine until it is known again', async () => {
  const { state, herdr } = rig();
  await herdr.run(['api', 'snapshot']);
  await herdr.run(WRITES[0]);
  state.snapshot = { result: { snapshot: { ...good().result.snapshot, agents: { 'w1:p1': {} } } } };
  await assert.rejects(herdr.run(['api', 'snapshot']), /not in a shape herdr-world knows: its agents are not a list/);
  const before = state.calls.length;
  for (const argv of WRITES) await assert.rejects(herdr.run(argv), /Nothing was sent/, argv.join(' '));
  assert.equal(state.calls.length, before);
  await herdr.run(WRITES[0], 'other');                // another machine's Herdr is another matter
  assert.equal(state.calls.length, before + 1);
  // No answer, as a busy Herdr gives now and then, is not a strange one.
  state.snapshot = good();
  await herdr.run(['api', 'snapshot']);
  state.snapshot = '';
  await assert.rejects(herdr.run(['api', 'snapshot']), /no answer/);
  await herdr.run(WRITES[0]);
  assert.equal(state.lines.filter((line) => /FAILED/.test(line)).length, 1);
});

// A Herdr with a line open to it: `says` gives what the line answers, a promise or a value.
function lined(says, options) {
  const versions = [];
  const { state } = rig(options);
  const overs = [];
  const herdr = createHerdr({
    bins: ['herdr'], say: (line) => state.lines.push(line), tell: () => {}, now: () => state.clock,
    exec: async (bin, argv) => {
      if (argv[0] === '--version') {
        versions.push(state.clock);
        return state.version;
      }
      state.calls.push(argv.join(' '));
      return argv[0] === 'api' ? JSON.stringify(state.snapshot) : '{}';
    },
    over: (argv) => {
      overs.push(argv.join(' '));
      return { asked: Promise.resolve().then(() => says(argv)), patience: 20, late: () => overs.push('late') };
    },
  });
  return { state, herdr, overs, versions };
}

test('what comes over a line is held to the same shape as what the command prints', async () => {
  let now = good();
  const { state, herdr, overs } = lined(() => JSON.stringify(now));
  await herdr.run(['api', 'snapshot']);
  assert.deepEqual([state.calls, overs], [[], ['api snapshot']], 'and the command is not started');
  await herdr.run(WRITES[0]);
  assert.deepEqual([state.calls, overs], [[WRITES[0].join(' ')], ['api snapshot']], 'what types something never goes over it');
  now.result.snapshot.agents[0].agent_status = 'pondering';
  assert.equal(JSON.parse(await herdr.overLine(['api', 'snapshot'])).result.snapshot.agents[0].agent_status, 'unknown');
  await assert.rejects(herdr.run(WRITES[0]), /does not know/);
  now = good();
  now.result.snapshot.version = '1.0.0';
  await assert.rejects(herdr.run(['api', 'snapshot']), /Herdr 1\.0\.0/);
  for (const argv of WRITES) await assert.rejects(herdr.run(argv), /Nothing was sent/, argv.join(' '));
  assert.equal(state.calls.length, 1);
});

test('a line that breaks or is late gives way to the command, and one asked for alone does not', async () => {
  const broken = lined(() => { throw new Error('the answer stopped half way'); });
  await broken.herdr.run(['api', 'snapshot']);
  assert.deepEqual(broken.state.calls, ['api snapshot']);
  await assert.rejects(broken.herdr.overLine(['api', 'snapshot']), /half way/);
  assert.equal(broken.state.calls.length, 1);
  const late = lined(() => new Promise(() => {}));
  await late.herdr.run(['api', 'snapshot']);
  assert.deepEqual([late.state.calls, late.overs], [['api snapshot'], ['api snapshot', 'late']]);
  await assert.rejects(rig().herdr.overLine(['api', 'snapshot']), /no line/);
});

test('snapshots that say their version spare a read the question, and nothing is typed on their word', async () => {
  const { state, herdr, versions } = lined(() => JSON.stringify(good()));
  await herdr.run(['machine', 'list', '--json']).catch(() => {});
  for (state.clock = 0; state.clock <= 600000; state.clock += 30000) await herdr.run(['api', 'snapshot']);
  await herdr.run(['machine', 'list', '--json']);
  assert.equal(versions.length, 0, 'the line answered all of it');
  await herdr.run(WRITES[0]);
  assert.equal(versions.length, 1);
  state.clock += 30000;
  await herdr.run(WRITES[0]);
  assert.equal(versions.length, 1, 'asked a moment ago');
  state.clock += 60000;
  state.version = 'herdr 0.10.0';
  await assert.rejects(herdr.run(WRITES[0]), /was not written for/);
  assert.equal(state.calls.filter((call) => call.startsWith('agent send-keys')).length, 2);
});

test('only the terminal Herdr has a socket to open a line to', async () => {
  for (const [version, has] of [['herdr 0.9.5', true], ['hc 0.1.21', false], ['herdr-tmux (tmux in the place of Herdr)', false], ['herdr 1.0.0', false]]) {
    const { herdr } = rig({ version });
    assert.equal(herdr.lined(), false, 'not before it has said what it is');
    await herdr.known();
    assert.equal(herdr.lined(), has, version);
  }
  assert.equal(socketOf('{"client":{},"server":{"running":true,"socket":"/a/b.sock"}}'), '/a/b.sock');
  assert.deepEqual([socketOf('{"client":{},"server":null}'), socketOf('{"server":{"socket":7}}')], [null, null]);
});

test('an agent in a state with a new name is shown as unsure and is sent neither a key nor words', async () => {
  const { state, herdr } = rig();
  state.snapshot.result.snapshot.agents[0].agent_status = 'pondering';
  const { result } = JSON.parse(await herdr.run(['api', 'snapshot']));
  assert.equal(result.snapshot.agents[0].agent_status, 'unknown');
  for (const argv of WRITES.slice(0, 2)) await assert.rejects(herdr.run(argv), /does not know/);
  assert.deepEqual(state.calls, ['api snapshot']);
  assert.match(state.lines[0], /pondering/);
  state.snapshot = good();
  await herdr.run(['api', 'snapshot']);
  await herdr.run(WRITES[0]);
});

test('a Herdr updated under a running bridge is asked its version again, and a slow one is not doubted', async () => {
  const { state, herdr } = rig();
  await herdr.run(['api', 'snapshot']);
  state.clock = 61000;
  state.version = Object.assign(new Error('late'), { late: true });
  await herdr.run(WRITES[0]);
  state.version = 'herdr 1.0.0';
  state.clock = 130000;
  await assert.rejects(herdr.run(WRITES[0]), /herdr 1\.0\.0/);
  state.version = 'herdr 0.9.6';
  state.clock = 140000;
  await herdr.run(WRITES[0]);
  assert.deepEqual(state.calls.filter((call) => /send-keys/.test(call)).length, 2);
});

test('with no herdr there hc is asked, and with neither it is said that none was found', async () => {
  const none = Object.assign(new Error('spawn ENOENT'), { code: 'ENOENT' });
  const asked = [];
  const herdr = createHerdr({ exec: async (bin) => { if (bin === 'herdr') throw none; return 'hc 0.1.23'; }, core: ({ bin }) => ({ run: async (argv) => { asked.push([bin, ...argv]); return JSON.stringify(good()); } }), say: () => {}, tell: () => {} });
  await herdr.run(['api', 'snapshot']);
  assert.deepEqual(asked, [['hc', 'api', 'snapshot']]);
  const { herdr: bare } = rig({ version: none, bins: ['herdr', 'hc'] });
  await assert.rejects(bare.run(['api', 'snapshot']), (error) => error.code === 'ENOENT');
});

// ---- herdr-core ----
const terminal = (address, more = {}) => ({ address, argv: ['claude'], cwd: '/home/demo/work/shop', labels: {}, state: 'live', status: { app: 'claude-code', state: 'idle', title: '* Fix the total' }, status_ms: 5000, turn: 3, title: '', name: null, parent: null, foreground: null, ...more });
const shaped = (terminals, doc = null, machine = null) => {
  const snapshot = snapshotOf({ terminals, machines: [] }, doc, machine);
  assert.equal(snapshotFault({ result: { snapshot } }), null);
  return { snapshot, agent: (address) => snapshot.agents.find((item) => item.pane_id === 'hc:p' + address.slice(1)) };
};

test('what real herdr-core answered reads as a snapshot, every live terminal in its app space', () => {
  const all = recordings('hc');
  assert.ok(all.length > 0);
  for (const record of all) {
    assert.ok(identify(record.of).kind);
    assert.equal(listFault(record['terminal.list']), null);
    const live = record['terminal.list'].terminals.filter((item) => item.state === 'live');
    const { snapshot } = shaped(record['terminal.list'].terminals, record['doc.get'].value);
    assert.equal(snapshot.panes.length, live.length);
    assert.equal(snapshot.agents.length, live.filter((item) => item.status).length);
    const held = record['doc.get'].value.spaces.filter((space) => live.some((item) => JSON.stringify(space).includes('"terminal":"' + item.address + '"')));
    assert.ok(held.length > 0);
    assert.equal(snapshot.workspaces.length, held.length);
    assert.equal([...indexSnapshot(snapshot).values()].flatMap((space) => space.list).length, snapshot.agents.length);
    assert.equal(typeof record['terminal.read'].text, 'string');
  }
});

test('a terminal is placed by the app, by a label, by its parent, then by its folder', () => {
  const doc = { spaces: [{ id: 'spc-aaaa-1', name: 'Shop', tabs: [{ id: 'tab-1', name: 'checkout', root: { children: [{ content: { terminal: 't1' } }, { floating: [{ content: { terminal: 't2' } }] }] } }] }, { id: 'spc-b', name: '', tabs: [] }] };
  const { snapshot, agent } = shaped([
    terminal('t1'), terminal('t2'), terminal('t3', { labels: { 'herdr.space': 'spc-b', 'herdr.tab': 'x' } }), terminal('t4', { parent: 't1', cwd: '/elsewhere' }),
    terminal('t5'), terminal('t6', { status: null }), terminal('t7', { cwd: '/home/demo/work/other', labels: { 'herdr-world.space': 'hw1', 'herdr-world.space-name': 'Mine', 'herdr-world.name': 'named' } }),
    terminal('t8', { state: 'finished' }), terminal('box/t9'),
  ], doc);
  assert.deepEqual(snapshot.workspaces.map((space) => [space.label, space.pane_count]), [['Shop', 3], ['shop', 1], ['shop', 2], ['Mine', 1]]);
  assert.equal(agent('t1').tab_id, agent('t2').tab_id);
  assert.equal(agent('t4').workspace_id, agent('t1').workspace_id);
  assert.notEqual(agent('t4').tab_id, agent('t1').tab_id);
  assert.equal(agent('t6'), undefined, 'a program that reports nothing is a shell');
  assert.equal(agent('t7').label, 'named');
  assert.equal(agent('t9'), undefined, "another machine's is not this one's");
  assert.equal(shaped([terminal('t1'), terminal('box/t9')], null, 'box').snapshot.panes.length, 1);
  for (const space of snapshot.workspaces) assert.match(space.workspace_id, /^[A-Za-z0-9]{1,24}$/, 'an id the bridge can keep a berth by');
  for (const odd of [{}, { spaces: 'none' }, { spaces: [{ id: 4 }] }, { spaces: [{ id: 'a', tabs: [{ id: 'b', root: null }] }] }]) shaped([terminal('t1')], odd);
});

test("a terminal's own word is its state, and a turn nobody has looked at is finished", () => {
  const status = (state, more = {}) => shaped([terminal('t1', { status: { app: 'claude', state }, ...more })]).agent('t1').agent_status;
  assert.deepEqual(['idle', 'working', 'blocked', 'done', 'error'].map((state) => status(state)), ['idle', 'working', 'blocked', 'done', 'unknown']);
  assert.equal(status('idle', { labels: { 'herdr.seen': '2' } }), 'done');
  assert.equal(status('done', { labels: { 'herdr.seen': '3' } }), 'idle');
  assert.equal(status('blocked', { labels: { 'herdr.seen': '3' } }), 'blocked');
  assert.equal(status('constructor'), 'constructor', 'a word not known is passed on for herdr.mjs to doubt');
  assert.equal(shaped([terminal('t1')]).agent('t1').terminal_title_stripped, 'Fix the total');
});

test('an API of another generation, or without a call that is needed, is refused before anything is asked', () => {
  const methods = ['terminal.list', 'terminal.get', 'terminal.read', 'terminal.keys', 'terminal.send', 'terminal.run', 'terminal.kill', 'terminal.rm', 'terminal.label', 'doc.get', 'machine.list'];
  assert.equal(helloFault({ generation: 1, methods }), null);
  assert.match(helloFault({ generation: 2, methods }), /generation 2/);
  assert.match(helloFault({ generation: 1, methods: methods.slice(1) }), /terminal\.list/);
  assert.match(helloFault(null), /generation/);
  for (const list of [null, {}, { terminals: [], machines: null }, { terminals: [{ address: 'seven' }], machines: [] }, { terminals: [terminal('t1', { state: 'asleep' })], machines: [] }, { terminals: [terminal('t1', { status: {} })], machines: [] }]) assert.equal(typeof listFault(list), 'string');
});

test('only an ssh address is given to ssh', () => {
  for (const [machine, target] of [[{ target: 'box' }, 'box'], [{ target: 'me@box:2222' }, 'ssh://me@box:2222'], [{ target: 'ssh://me@box:2222' }, 'ssh://me@box:2222'], [{ target: 'fly ssh console', via: true }, null], [{ target: '-oProxyCommand=x' }, null], [{ target: 'a b' }, null], [{}, null]]) assert.equal(sshTarget(machine), target);
});

// Each command as the calls it makes of the core, in order, the first being the one that is sure.
function pipe(terminals, { machines = [] } = {}) {
  const calls = [];
  const ask = async (bin, steps) => {
    const results = [];
    for (let step of steps) {
      if (typeof step === 'function') step = step(results);
      calls.push(step.slice(0, 2));
      const [method, params] = step;
      const found = terminals.find((item) => item.address === params.terminal);
      if (method === 'terminal.list') results.push({ terminals, machines });
      else if (method === 'doc.get') results.push({ value: null });
      else if (method === 'terminal.run') results.push({ address: (params.on ? params.on + '/' : '') + 't50' });
      else if (method === 'terminal.get' && !found) throw Object.assign(new Error('no terminal'), { code: 'not_found' });
      else results.push(method === 'terminal.get' ? found : {});
    }
    return results;
  };
  return { calls, run: (argv, machine = null) => createCore({ bin: 'hc', ask }).run(argv, machine, 1000), sent: () => calls.filter(([method]) => !/list|get|read/.test(method)) };
}

test('a key goes only to a terminal that still waits or works, words never to one that waits', async () => {
  const state = (word) => terminal('t1', { status: word && { app: 'claude', state: word } });
  for (const word of ['idle', 'done', 'error', null]) {
    const core = pipe([state(word)]);
    await assert.rejects(core.run(['agent', 'send-keys', 'hc:p1', '1']), /no key was sent/);
    assert.deepEqual(core.sent(), []);
  }
  const waiting = pipe([state('blocked')]);
  await waiting.run(['agent', 'send-keys', 'hc:p1', '1']);
  assert.deepEqual(waiting.sent(), [['terminal.keys', { terminal: 't1', keys: ['1'] }]]);
  await assert.rejects(waiting.run(['agent', 'prompt', 'hc:p1', 'go on']), /waiting at a dialog/);
  for (const pane of ['w1:p1', 'hc:p', 'hc:px', 'hc:p1/../t2', undefined]) await assert.rejects(waiting.run(['agent', 'send-keys', pane, '1']));
  assert.equal(waiting.sent().length, 1);
  const far = pipe([{ ...state('idle'), address: 'box/t1' }], { machines: [{ name: 'box', state: 'connected' }] });
  await far.run(['agent', 'prompt', 'hc:p1', 'go on'], 'box');
  assert.deepEqual(far.sent(), [['terminal.send', { terminal: 'box/t1', text: 'go on' }]]);
});

test('spaces, tabs and names made here are terminals and labels of ours, and only those are closed', async () => {
  const core = pipe([terminal('t1'), terminal('t2', { labels: { 'herdr-world.space': 'hw0123456789ab' } }), terminal('t3', { labels: { 'herdr.space': 'spc-1' } })]);
  const { snapshot } = JSON.parse(await core.run(['api', 'snapshot'])).result;
  const spaceOf = (pane) => snapshot.panes.find((item) => item.pane_id === pane).workspace_id;
  const made = JSON.parse(await core.run(['workspace', 'create', '--label', 'New one', '--no-focus'])).result;
  assert.equal(answerFault('workspace create', { result: made }), null);
  assert.equal(answerFault('tab create', JSON.parse(await core.run(['tab', 'create', '--workspace', spaceOf('hc:p1'), '--cwd', '/x']))), null);
  await core.run(['tab', 'create', '--workspace', spaceOf('hc:p3')]);
  await core.run(['tab', 'close', 'hc:t50']);
  await assert.rejects(core.run(['workspace', 'close', spaceOf('hc:p1')]), /Only a space made from here/);
  await core.run(['workspace', 'close', 'hw0123456789ab']);
  await core.run(['workspace', 'rename', spaceOf('hc:p1'), 'Shop']);
  await core.run(['pane', 'rename', 'hc:p1', '--clear']);
  const sent = core.sent();
  assert.equal(sent[0][1].labels['herdr-world.space'], made.workspace.workspace_id);
  assert.equal(sent[0][1].no_parent, true);
  assert.deepEqual(sent[1][1], { no_parent: true, labels: { 'herdr-world.space': spaceOf('hc:p1') }, cwd: '/x' });
  assert.equal(sent[2][1].labels['herdr.space'], 'spc-1');
  assert.deepEqual(sent.slice(3), [
    ['terminal.kill', { terminal: 't50' }], ['terminal.rm', { terminal: 't50' }], ['terminal.kill', { terminal: 't2' }], ['terminal.rm', { terminal: 't2' }],
    ['terminal.label', { terminal: 't1', labels: { 'herdr-world.space-name': 'Shop' } }], ['terminal.label', { terminal: 't1', labels: { 'herdr-world.name': '' } }],
  ]);
});

test('a machine of herdr-core that is not connected says why', async () => {
  const at = (state, why) => pipe([], { machines: [{ name: 'box', state, why }] }).run(['api', 'snapshot'], 'box');
  await assert.rejects(at('needs_login'), /hc machine login box/);
  await assert.rejects(at('unreachable', 'no route'), /unreachable: no route/);
  await assert.rejects(pipe([]).run(['api', 'snapshot'], 'box'), /no machine named box/);
});

// ---- the bridge on each ----
test('the bridge on herdr-core: a question is shown, answered once with a key, and words go to work', { timeout: 60000 }, async (t) => {
  const { base, inputs } = await fixture(t, { core: true });
  const { until, keys } = await connect(t, base);
  const first = await until((agent) => agent.dialog?.question === 'Read A?');
  assert.deepEqual([first.pane, first.kind, first.tab.label, first.dialog.options.length], ['hc:p1', 'claude', 'Alpha', 2]);
  const good = { pane: 'hc:p1', seq: first.seq, revision: first.dialog.revision };
  assert.equal((await keys({ ...good, revision: 'old' })).status, 409);
  assert.deepEqual(inputs(), []);
  assert.equal((await keys(good)).status, 200);
  assert.deepEqual(inputs().map(({ cmd, args }) => [cmd, args.terminal, ...args.keys]), [['terminal.keys', 't1', 'down'], ['terminal.keys', 't1', 'up', 'enter']]);
});

test('the bridge on a Herdr it does not know stays up, says so, and sends nothing', { timeout: 60000 }, async (t) => {
  for (const [options, words] of [[{ core: true, edit: (state) => (state.core.generation = 2) }, /generation 2/], [{ core: true, edit: (state) => (state.core.version = '3.0.0') }, /hc 3\.0\.0/], [{ edit: (state) => (state.agents[0].pane_id = undefined) }, /not in a shape/]]) {
    const { base, inputs, said } = await fixture(t, options);
    const token = await tokenOf(base);
    const reader = (await fetch(base + '/events?t=' + token)).body.pipeThrough(new TextDecoderStream()).getReader();
    let text = '';
    while (!words.test(text)) text += (await reader.read()).value;
    await reader.cancel();
    assert.match(text, /"online":false/);
    if (!options.edit.toString().includes('generation')) assert.match(said(), /FAILED: /);
    const answer = await fetch(base + '/api/keys', { method: 'POST', headers: { 'x-herdr-world': token, origin: base, 'content-type': 'application/json' }, body: JSON.stringify({ machine: 'demo', pane: 'w1:p1', keys: ['1'], seq: 1, revision: 'x' }) });
    assert.equal(answer.status, 404);
    assert.deepEqual(inputs(), []);
  }
});
