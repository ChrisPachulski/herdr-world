// The tmux stand-in, asked what the bridge asks, over a real tmux server.
//
// Each test has a tmux server of its own (tests/tmux-fixture.mjs) whose panes run scripted
// agents: made-up screens in the layout of real ones, and a note of every key that reaches
// each pane. The stand-in is run as the bridge runs it, as a command. Without tmux on this
// machine the tests that need it are skipped.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { adopt, agentOf, agentUnder, loadNotes, machinesIn, paneRow, processTable, remoteResults, remoteScript, tabLabel, titleOf, unvis } from './herdr-tmux.mjs';
import { indexSnapshot, readDialog as parseDialog } from './live.mjs';
import { frame, hasTmux, tmuxBackend } from '../tests/tmux-fixture.mjs';

const BIN = fileURLToPath(new URL('herdr-tmux.mjs', import.meta.url));
const AGENT = fileURLToPath(new URL('../tests/tmux-agent.mjs', import.meta.url));
const skip = hasTmux() ? false : 'tmux is not installed here';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// A fleet like the one in tests/fixture.mjs, in a tmux server of the test's own.
function rig(t, state = {}, options = {}) {
  const home = mkdtempSync(join(tmpdir(), 'herdr-tmux-'));
  const fleet = {
    workspaces: [{ workspace_id: 'w1', label: 'Synthetic', number: 1 }],
    tabs: [1, 2].map((n) => ({ workspace_id: 'w1', tab_id: `w1:t${n}` })),
    agents: ['blocked', 'working'].map((agent_status, i) => ({ workspace_id: 'w1', tab_id: `w1:t${i + 1}`, pane_id: `w1:p${i + 1}`, agent_status, name: ['Alpha', 'Beta'][i], agent: 'claude' })),
    screens: { 'w1:p1': 'Read A?\n1. Yes\n2. No', 'w1:p2': 'Working on the sample.' },
    ...state,
  };
  const over = tmuxBackend(home, fleet, options);
  const env = { PATH: process.env.PATH, HOME: home, HERDR_TMUX_KEEP: join(home, 'keep'), ...over.env };
  t.after(() => {
    over.close();
    rmSync(home, { recursive: true, force: true });
  });
  over.save();
  const call = (...args) => new Promise((resolve) => {
    execFile(process.execPath, [BIN, ...args], { env: { ...env, ...call.env } }, (error, stdout, stderr) => resolve({ code: error ? error.code : 0, out: stdout, err: stderr.trim() }));
  });
  call.env = {};
  const snapshot = async () => {
    const answer = await call('api', 'snapshot');
    assert.equal(answer.code, 0, answer.err);
    return JSON.parse(answer.out).result.snapshot;
  };
  const agent = async (pane) => (await snapshot()).agents.find((item) => item.pane_id === pane);
  const refusal = (answer) => JSON.parse(answer.err.split('\n').pop()).error;
  return { ...over, home, fleet, env, call, snapshot, agent, refusal };
}

test('an agent is known by the name it runs under, or by what its runtime runs', () => {
  for (const args of ['claude', '/usr/local/bin/claude --resume', '-claude', 'node /opt/node22/bin/claude', 'node --no-warnings /x/lib/node_modules/@anthropic-ai/claude-code/cli.js -c', 'bun /home/me/.bun/bin/claude']) assert.equal(agentOf(args), 'claude', args);
  for (const args of ['codex', '/x/node_modules/@openai/codex/vendor/x86_64-unknown-linux-musl/codex/codex --yolo', 'node /usr/bin/codex resume']) assert.equal(agentOf(args), 'codex', args);
  assert.equal(agentOf('gemini'), 'gemini');
  for (const args of ['bash', '-zsh', 'vim claude.md', 'man claude', 'tail -f codex.log', 'node server.mjs claude', 'node claude.js', 'python3 -m http.server', 'less /x/@anthropic-ai/claude-code/README.md', '', null]) assert.equal(agentOf(args), null, String(args));
});

test("a pane's agent is the nearest one under the pane's own process", () => {
  const table = processTable(['  10     1 tmux', '  20    10 -zsh', '  30    20 node /opt/bin/claude', '  31    30 /bin/sh -c codex exec fix', '  32    31 codex exec fix', '  40    10 bash', '  41    40 vim notes.md', '  50    10 codex', 'not a line', ''].join('\n'));
  assert.equal(agentUnder(table, 20), 'claude', 'the agent, not the helper it started');
  assert.equal(agentUnder(table, 40), null, 'a pane that is only a shell');
  assert.equal(agentUnder(table, 50), 'codex', "the pane's own process is the agent");
  assert.equal(agentUnder(table, 999), null);
  const deep = processTable(Array.from({ length: 9 }, (_, i) => `${i + 2} ${i + 1} ${i === 8 ? 'claude' : 'sh'}`).join('\n'));
  assert.equal(agentUnder(deep, 2), null, 'eight shells down is not this pane');
  assert.equal(agentUnder(deep, 6), 'claude');
});

test('a name with anything in it cannot break a line of fields', () => {
  assert.equal(unvis('a\\037b\\\\037c\\tend\\134'), 'a\x1fb\\037c\tend\\');
  assert.equal(unvis('Caf\\303\\251 \\342\\235\\257 plan'), 'Caf\u00e9 \u276f plan', 'the bytes of one letter go back together');
  assert.equal(unvis('Caf\u00e9 \u276f'), 'Caf\u00e9 \u276f');
  const fields = ['7', '99', '$3', '1', '@4', '0', '0', '1', '%5', '0', '1234', '1', '0', '', 'lbl', '', 'my | proj\\\\037', 'win', 'title', '/home/me/a b', 'host', 'zsh'];
  const row = paneRow(fields.join('\\037'));
  assert.equal(row.session_name, 'my | proj\\037');
  assert.equal(row.pane_current_path, '/home/me/a b');
  assert.equal(paneRow('garbage'), null);
  assert.equal(paneRow(fields.map((field, i) => (i === 8 ? 'x5' : field)).join('\\037')), null, 'a pane id that is not one');
});

test("a pane's title is the agent's own, and what tmux fills in is none", () => {
  assert.equal(titleOf('\u2733 Fix the login bug'), 'Fix the login bug');
  assert.equal(titleOf('Fix the login bug'), 'Fix the login bug');
  assert.equal(titleOf('vm', ['vm', 'vm.local']), '', "the host's name is tmux's own filling");
  assert.equal(titleOf('Gi=31,s=1,v=1,a=q,t=d,f=24;AAAA'), '', 'what Claude Code 2.1.356 left as its title in tmux 3.4, seen here');
  assert.equal(titleOf('Git: rebase the branch'), 'Git: rebase the branch');
  assert.equal(titleOf(undefined), '');
});

test('a window has a name only when someone gave it one', () => {
  assert.equal(tabLabel({ 'automatic-rename': '1', window_name: 'node', pane_current_command: 'node' }), '', 'tmux is still naming it after its program');
  assert.equal(tabLabel({ 'automatic-rename': '0', window_name: 'Fix the parser', pane_current_command: 'claude' }), 'Fix the parser');
  assert.equal(tabLabel({ 'automatic-rename': '0', window_name: 'zsh', pane_current_command: 'claude' }), '', 'the shell it was opened with, where tmux names no windows');
  assert.equal(tabLabel({ 'automatic-rename': '0', window_name: 'claude', pane_current_command: 'claude' }), '');
});

test('ids are given once, in order, and never mean another pane after tmux starts again', () => {
  const row = (session, window, pane, server = '1.100') => ({ pid: server.split('.')[0], start_time: server.split('.')[1], session_id: `$${session}`, window_id: `@${window}`, pane_id: `%${pane}` });
  const notes = loadNotes('/nonexistent/notes.json');
  adopt(notes, [row(1, 2, 3), row(0, 1, 2), row(0, 0, 1), row(0, 0, 0)]);
  assert.deepEqual(notes.sessions, { $0: { id: 'w1', tabs: 2, panes: 3 }, $1: { id: 'w2', tabs: 1, panes: 1 } });
  assert.deepEqual(notes.windows, { '@0': 'w1:t1', '@1': 'w1:t2', '@2': 'w2:t1' });
  assert.deepEqual(Object.fromEntries(Object.entries(notes.panes).map(([id, note]) => [id, note.id])), { '%0': 'w1:p1', '%1': 'w1:p2', '%2': 'w1:p3', '%3': 'w2:p1' });
  notes.seq = 9;
  // A pane closes and another opens: the closed one's id is not handed on.
  adopt(notes, [row(0, 0, 0), row(0, 1, 2), row(1, 2, 3), row(0, 1, 7)]);
  assert.equal(notes.panes['%1'], undefined);
  assert.equal(notes.panes['%7'].id, 'w1:p4');
  // The pane moves to another session: it keeps its id.
  adopt(notes, [row(0, 0, 0), row(0, 1, 2), row(1, 2, 3), row(1, 2, 7)]);
  assert.equal(notes.panes['%7'].id, 'w1:p4');
  // tmux starts again and counts from nothing: every id is new, the change number stands.
  adopt(notes, [row(0, 0, 0, '2.200')]);
  assert.deepEqual(notes.sessions, { $0: { id: 'w3', tabs: 1, panes: 1 } });
  assert.equal(notes.panes['%0'].id, 'w3:p1');
  assert.equal(notes.seq, 9);
  // No tmux server for a while is not another server.
  adopt(notes, []);
  assert.equal(notes.server, '2.200');
  assert.deepEqual(notes.panes, {});
});

test('commands for another machine go as one script, and each answer is told apart', async () => {
  const script = remoteScript([['printf', '%s\\n', "it's; $(touch /tmp/never) `x`"], ['sh', '-c', 'echo out; echo err >&2; exit 3'], ['true']], 'tok');
  const out = await new Promise((resolve) => execFile('sh', ['-c', script], (error, stdout) => resolve(stdout)));
  assert.deepEqual(remoteResults(out, 'tok', 3), [{ code: 0, out: "it's; $(touch /tmp/never) `x`\n" }, { code: 3, out: 'out\nerr\n' }, { code: 0, out: '' }]);
  assert.deepEqual(remoteResults('cut off', 'tok', 2), [{ code: 255, out: 'cut off' }, { code: 255, out: 'no answer' }]);
});

test('saved machines are read with care', (t) => {
  const home = mkdtempSync(join(tmpdir(), 'herdr-tmux-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const file = join(home, 'machines.json');
  assert.deepEqual(machinesIn(file), []);
  writeFileSync(file, JSON.stringify([{ label: 'studio', target: 'me@studio.local' }, { label: 'off', target: 'box', enabled: false }, { label: 'bad', target: '-oProxyCommand=x' }, { label: '../x', target: 'box' }, 'junk', null]));
  assert.deepEqual(machinesIn(file), [{ label: 'studio', target: 'me@studio.local', enabled: true }, { label: 'off', target: 'box', enabled: false }]);
  writeFileSync(file, '{"label":"x"}');
  assert.deepEqual(machinesIn(file), []);
});

test('every call the bridge makes is answered in the shape Herdr answers it', { skip, timeout: 120000 }, async (t) => {
  const { call, snapshot, inputs, home, refusal, tmux } = rig(t);
  assert.equal((await call('machine', 'list', '--json')).out.trim(), '[]');
  const first = await snapshot();
  // The fields the bridge reads (bridge/server.mjs, poll and entryOf).
  assert.deepEqual(first.workspaces, [{ workspace_id: 'w1', label: 'Synthetic', number: 1 }]);
  assert.deepEqual(first.tabs, [{ tab_id: 'w1:t1', workspace_id: 'w1', label: '' }, { tab_id: 'w1:t2', workspace_id: 'w1', label: '' }]);
  assert.deepEqual(first.agents.map((agent) => [agent.pane_id, agent.tab_id, agent.workspace_id, agent.agent_status, agent.state_change_seq, agent.name, agent.agent, agent.focused]),
    [['w1:p1', 'w1:t1', 'w1', 'blocked', 1, 'Alpha', 'claude', false], ['w1:p2', 'w1:t2', 'w1', 'working', 2, 'Beta', 'claude', false]]);
  assert.ok(first.agents.every((agent) => agent.cwd === join(home, 'sample') && typeof agent.terminal_title_stripped === 'string'));
  assert.equal(first.panes.length, 2);
  // The bridge's own index of a snapshot takes it as it takes Herdr's.
  const { list, latest, shells } = indexSnapshot(first).get('w1');
  assert.deepEqual(list.map((row) => [row.agent.pane_id, row.tab.id, row.tab.shared]), [['w1:p1', 'w1:t1', false], ['w1:p2', 'w1:t2', false]]);
  assert.equal(latest, 'w1:p2');
  assert.equal(shells, 0);

  // agent read, as the bridge asks for a question, a status line, a conversation and its styling.
  const visible = await call('agent', 'read', 'w1:p1', '--source', 'visible', '--lines', '120');
  assert.equal(visible.out, `${frame('blocked', 'Read A?\n1. Yes\n2. No')}\n`.replace(/ +\n/g, '\n'));
  const dialog = parseDialog(visible.out);
  assert.equal(dialog.question, 'Read A?');
  assert.deepEqual(dialog.options.map((option) => [option.key, option.label]), [['1', 'Yes'], ['2', 'No']]);
  assert.equal((await call('agent', 'read', 'w1:p1', '--source', 'visible', '--lines', '2')).out.split('\n').length, 3, 'the last two lines and no more');
  assert.match((await call('agent', 'read', 'w1:p2', '--source', 'recent', '--lines', '200')).out, /Working on the sample\./);
  assert.match((await call('agent', 'read', 'w1:p2', '--source', 'recent-unwrapped', '--lines', '60')).out, /Working on the sample\./);
  assert.match((await call('agent', 'read', 'w1:p2', '--source', 'visible', '--lines', '60', '--format', 'ansi')).out, /Working on the sample\./);
  assert.match((await call('pane', 'read', 'w1:p2', '--source', 'visible', '--lines', '8')).out, /esc to interrupt/);

  // Keys and a reply reach the pane they were sent to, and only it.
  assert.equal((await call('agent', 'send-keys', 'w1:p1', '1')).code, 0);
  assert.equal((await call('agent', 'send-keys', 'w1:p2', 'esc')).code, 0);
  const reply = (await call('agent', 'prompt', 'w1:p2', 'First line\n second, with "quotes" and $(nothing)')).out;
  assert.equal(JSON.parse(reply).result.pane_id, 'w1:p2');
  await sleep(200);
  assert.deepEqual(inputs(), [{ cmd: 'send-keys', pane: 'w1:p1', args: ['1'] }, { cmd: 'send-keys', pane: 'w1:p2', args: ['esc'] }, { cmd: 'prompt', pane: 'w1:p2', args: ['First line\n second, with "quotes" and $(nothing)'] }]);

  // A new space, as the bridge starts one: a workspace, a line typed into its shell, and a
  // look at the pane until an agent is up in it.
  const made = JSON.parse((await call('workspace', 'create', '--label', 'sample', '--no-focus')).out).result;
  assert.deepEqual([made.workspace.workspace_id, made.tab.tab_id, made.root_pane.pane_id], ['w2', 'w2:t1', 'w2:p1']);
  assert.equal(JSON.parse((await call('pane', 'get', 'w2:p1')).out).result.pane.agent, null, 'only a shell so far');
  const twin = JSON.parse((await call('workspace', 'create', '--label', 'sample', '--no-focus')).out).result;
  assert.equal(twin.workspace.workspace_id, 'w3', 'tmux allows one session of a name, so the second is numbered');
  const screen = join(home, 'new-screen');
  writeFileSync(screen, frame('idle', 'Ready.'));
  assert.equal((await call('pane', 'run', 'w2:p1', `exec bash -c 'exec -a claude ${process.execPath} ${AGENT} ${screen} ${join(home, 'input')} w2:p1'`)).code, 0);
  let got = null;
  for (let i = 0; i < 40 && !got?.agent; i += 1) {
    await sleep(250);
    got = JSON.parse((await call('pane', 'get', 'w2:p1')).out).result.pane;
  }
  assert.deepEqual([got.agent, got.agent_status, got.workspace_id, got.tab_id], ['claude', 'idle', 'w2', 'w2:t1']);
  let now = await snapshot();
  assert.deepEqual(now.workspaces.map((space) => [space.workspace_id, space.label]), [['w1', 'Synthetic'], ['w2', 'sample'], ['w3', 'sample 2']]);
  assert.equal(indexSnapshot(now).get('w3').shells, 1);

  // A new session beside one: a tab in its workspace, in its folder, without the focus.
  const tab = JSON.parse((await call('tab', 'create', '--workspace', 'w1', '--cwd', join(home, 'sample'), '--no-focus')).out).result;
  assert.deepEqual([tab.tab.tab_id, tab.root_pane.pane_id], ['w1:t3', 'w1:p3']);
  assert.equal(tmux('display-message', '-p', '-t', 'Synthetic', '#{window_index}').trim(), '0', 'the window in front is still the first');
  now = await snapshot();
  assert.equal(now.panes.find((pane) => pane.pane_id === 'w1:p3').cwd, join(home, 'sample'));

  // Names: a tab's, handed back again; a pane's, cleared again; a workspace's.
  assert.equal(now.tabs.find((item) => item.tab_id === 'w1:t3').label, '', 'a window tmux names itself has no name of its own');
  assert.equal((await call('tab', 'rename', 'w1:t3', 'Fix the parser')).code, 0);
  assert.equal((await call('pane', 'rename', 'w1:p3', 'Left one')).code, 0);
  assert.equal((await call('workspace', 'rename', 'w3', 'Caf\u00e9 \u276f plan')).code, 0);
  now = await snapshot();
  assert.equal(now.tabs.find((item) => item.tab_id === 'w1:t3').label, 'Fix the parser');
  assert.equal(now.panes.find((pane) => pane.pane_id === 'w1:p3').label, 'Left one');
  assert.equal(now.workspaces.find((space) => space.workspace_id === 'w3').label, 'Caf\u00e9 \u276f plan', 'a name comes back as it was written, with no UTF-8 in this process\'s settings');
  assert.equal((await call('tab', 'rename', 'w1:t3', '')).code, 0);
  assert.equal((await call('pane', 'rename', 'w1:p3', '--clear')).code, 0);
  now = await snapshot();
  assert.equal(now.tabs.find((item) => item.tab_id === 'w1:t3').label, '');
  assert.equal(now.panes.find((pane) => pane.pane_id === 'w1:p3').label, null);
  const taken = await call('workspace', 'rename', 'w3', 'Synthetic');
  assert.equal(taken.code, 1);
  assert.equal(refusal(taken).code, 'name_taken');

  // A name or a folder with tmux's own marks in it is taken as it is written: nothing in it is
  // filled in, and nothing in it is run.
  const marked = (file) => `Issue #12 #{pid} #(touch ${join(home, file)})`;
  const odd = join(home, 'dir #(touch pwned-folder) #{pid}');
  mkdirSync(odd);
  const hash = JSON.parse((await call('workspace', 'create', '--label', marked('pwned-new'), '--no-focus')).out).result;
  assert.equal((await call('workspace', 'rename', 'w3', marked('pwned-space'))).code, 0);
  assert.equal((await call('tab', 'rename', 'w1:t3', marked('pwned-tab'))).code, 0);
  const inOdd = JSON.parse((await call('tab', 'create', '--workspace', 'w1', '--cwd', odd, '--no-focus')).out).result;
  await sleep(500);
  now = await snapshot();
  assert.equal(now.workspaces.find((space) => space.workspace_id === hash.workspace.workspace_id).label, marked('pwned-new'));
  assert.equal(now.workspaces.find((space) => space.workspace_id === 'w3').label, marked('pwned-space'));
  assert.equal(now.tabs.find((item) => item.tab_id === 'w1:t3').label, marked('pwned-tab'));
  assert.equal(now.panes.find((pane) => pane.pane_id === inOdd.root_pane.pane_id).cwd, odd);
  assert.deepEqual(readdirSync(home).filter((name) => name.startsWith('pwned')), []);
  assert.ok(!existsSync('pwned-folder'));
  assert.equal((await call('workspace', 'close', hash.workspace.workspace_id)).code, 0);
  assert.equal((await call('tab', 'close', inOdd.tab.tab_id)).code, 0);

  // Closing: a tab, a pane, a workspace.
  assert.equal((await call('tab', 'close', 'w1:t3')).code, 0);
  assert.equal((await call('pane', 'close', 'w2:p1')).code, 0);
  assert.equal((await call('workspace', 'close', 'w3')).code, 0);
  now = await snapshot();
  assert.deepEqual(now.workspaces.map((space) => space.workspace_id), ['w1']);
  assert.deepEqual(now.panes.map((pane) => pane.pane_id), ['w1:p1', 'w1:p2']);
  // A tmux session nobody named goes by a number; it is told of by its folder, as Herdr names one.
  tmux('new-session', '-d', '-s', '7', '-c', join(home, 'sample'), 'sleep', '600');
  tmux('new-session', '-d', '-s', '8', '-c', home, 'sleep', '600');
  now = await snapshot();
  assert.deepEqual(now.workspaces.map((space) => [space.workspace_id, space.label]), [['w1', 'Synthetic'], ['w5', 'sample'], ['w6', '~']]);
  tmux('kill-session', '-t', '7');
  tmux('kill-session', '-t', '8');

  // What is not there, and what is not a call, is refused as Herdr refuses: JSON on stderr.
  for (const args of [['agent', 'read', 'w2:p1', '--source', 'visible'], ['agent', 'send-keys', 'w9:p9', '1'], ['pane', 'close', 'w1:p3'], ['tab', 'close', 'w1:t3'], ['workspace', 'close', 'w3'], ['tab', 'create', '--workspace', 'w3', '--no-focus']]) {
    const answer = await call(...args);
    assert.equal(answer.code, 1, args.join(' '));
    assert.match(refusal(answer).code, /_not_found$/);
    assert.match(refusal(answer).message, /no longer there/);
  }
  assert.equal(refusal(await call('agent', 'wait', 'w1:p1')).code, 'unknown_command');
  assert.equal(refusal(await call('agent', 'send-keys', 'w1:p1', 'C-c')).code, 'bad_key');
  assert.equal(refusal(await call('--machine', 'nowhere', 'api', 'snapshot')).code, 'machine_not_found');
});

test("an agent's state is told from its screen, and what cannot be told is unknown", { skip, timeout: 120000 }, async (t) => {
  const { fleet, save, agent, snapshot, tmux, made, home, call } = rig(t);
  const set = (pane, status, screen) => {
    fleet.agents.find((item) => item.pane_id === pane).agent_status = status;
    if (screen !== undefined) fleet.screens[pane] = screen;
    save();
  };
  assert.equal((await agent('w1:p2')).agent_status, 'working');
  // Finished: seen working, now at its prompt. It stays finished while nobody looks.
  set('w1:p2', 'idle', 'All done.');
  assert.equal((await agent('w1:p2')).agent_status, 'done');
  assert.equal((await agent('w1:p2')).agent_status, 'done');
  set('w1:p2', 'working', 'At it again.');
  assert.equal((await agent('w1:p2')).agent_status, 'working');
  // A screen that is not one of the agent's own: unknown.
  set('w1:p2', 'unknown', 'Downloading update 42%');
  assert.equal((await agent('w1:p2')).agent_status, 'unknown');
  set('w1:p2', 'idle', 'Back.');
  assert.equal((await agent('w1:p2')).agent_status, 'idle', 'not seen working just before, so standing by');
  // A question, the same question with the pointer moved, then no question.
  assert.equal((await agent('w1:p1')).agent_status, 'blocked');
  set('w1:p1', 'idle', 'Turned down.');
  assert.equal((await agent('w1:p1')).agent_status, 'idle');

  // A pane that is only a shell is a pane and no agent.
  tmux('new-window', '-d', '-t', `${made.spaces.get('w1').id}:`, 'sleep', '600');
  let now = await snapshot();
  assert.deepEqual(now.agents.map((item) => item.pane_id), ['w1:p1', 'w1:p2']);
  assert.deepEqual(now.panes.map((pane) => [pane.pane_id, pane.agent, pane.agent_status]).at(-1), ['w1:p3', null, null]);
  // Its owner can say that it holds an agent: one read here, or one that is not.
  const shell = tmux('list-panes', '-a', '-F', '#{pane_id}').trim().split('\n').at(-1);
  tmux('set-option', '-p', '-t', shell, '@herdr_agent', 'gemini');
  now = await snapshot();
  assert.deepEqual([now.agents.at(-1).pane_id, now.agents.at(-1).agent, now.agents.at(-1).agent_status], ['w1:p3', 'gemini', 'unknown']);
  tmux('set-option', '-p', '-t', shell, '@herdr_agent', 'claude');
  assert.equal((await agent('w1:p3')).agent_status, 'unknown', 'marked as Claude Code, showing none of its screens');
  // And that a pane holds none, whatever runs in it.
  tmux('set-option', '-p', '-t', made.panes.get('w1:p1').id, '@herdr_agent', 'none');
  now = await snapshot();
  assert.deepEqual(now.agents.map((item) => item.pane_id), ['w1:p2', 'w1:p3']);
  tmux('set-option', '-p', '-u', '-t', made.panes.get('w1:p1').id, '@herdr_agent');
  assert.equal((await agent('w1:p1')).agent_status, 'idle');

  // Codex, started under its own name, is read as Codex.
  fleet.tabs.push({ workspace_id: 'w1', tab_id: 'w1:t4' });
  fleet.agents.push({ workspace_id: 'w1', tab_id: 'w1:t4', pane_id: 'w1:p4', agent_status: 'blocked', name: 'Gamma', agent: 'codex' });
  fleet.screens['w1:p4'] = 'Would you like to run the following command?\n\n$ cargo test\n1. Yes, proceed (y)\n2. No, and tell Codex what to do differently (esc)';
  save();
  const codex = await agent('w1:p4');
  assert.deepEqual([codex.agent, codex.agent_status], ['codex', 'blocked']);
  const asked = parseDialog((await call('agent', 'read', 'w1:p4', '--source', 'visible', '--lines', '120')).out);
  assert.deepEqual(asked.options.map((option) => option.label), ['Yes, proceed (y)', 'No, and tell Codex what to do differently (esc)']);
  set('w1:p4', 'working', 'Running cargo test');
  assert.equal((await agent('w1:p4')).agent_status, 'working');

  // No tmux server at all is a machine with nothing on it, not a machine that cannot be read.
  tmux('kill-server');
  assert.deepEqual(await snapshot(), { version: '0.9.5', workspaces: [], tabs: [], panes: [], agents: [] });
  call.env = { HERDR_TMUX_TMUX: join(home, 'no-such-tmux') };
  const none = await call('api', 'snapshot');
  assert.equal(none.code, 1);
  assert.match(none.err, /tmux was not found/);
});

test('with a terminal attached, a finished agent stands by once looked at and a pane being read is not typed into', { skip: skip || (existsScript() ? false : 'no script command to give tmux a terminal'), timeout: 120000 }, async (t) => {
  const { fleet, save, agent, env, socket, made, call, refusal, inputs } = rig(t);
  const p2 = fleet.agents[1];
  assert.equal((await agent('w1:p2')).agent_status, 'working');
  p2.agent_status = 'idle';
  save();
  assert.deepEqual([(await agent('w1:p2')).agent_status, (await agent('w1:p2')).focused], ['done', false]);
  // Someone attaches to the session and brings that pane to the front.
  const client = spawn('script', ['-qfc', `tmux -L ${socket} attach -t Synthetic`, '/dev/null'], { env: { ...process.env, ...env, TERM: 'xterm-256color' }, stdio: ['pipe', 'ignore', 'ignore'] });
  t.after(() => client.kill());
  let seen = null;
  for (let i = 0; i < 40 && !seen?.focused; i += 1) {
    await sleep(250);
    seen = await agent('w1:p1');
  }
  assert.equal(seen.focused, true, 'the pane in front of an attached client has the focus');
  assert.equal((await agent('w1:p2')).agent_status, 'done', 'the window behind has not been looked at');
  spawnTmux(env, socket, 'select-window', '-t', made.tabs.get('w1:t2'));
  await sleep(300);
  const looked = await agent('w1:p2');
  assert.deepEqual([looked.agent_status, looked.focused], ['idle', true]);

  // A pane scrolled back in tmux keeps the keys sent to it for itself. The pane in front of the
  // attached terminal is being read: nothing is typed into it, and the reason is given.
  await spawnTmux(env, socket, 'copy-mode', '-t', made.panes.get('w1:p2').id);
  const reading = await call('agent', 'prompt', 'w1:p2', 'are you there');
  assert.equal(reading.code, 1);
  assert.equal(refusal(reading).code, 'pane_in_mode');
  assert.deepEqual(inputs(), []);
  // A question hidden by the scrollback of a pane nobody is looking at is still a question,
  // and its answer brings the pane back out and reaches the agent.
  await spawnTmux(env, socket, 'copy-mode', '-t', made.panes.get('w1:p1').id);
  await spawnTmux(env, socket, 'send-keys', '-t', made.panes.get('w1:p1').id, '-X', 'history-top');
  assert.equal((await agent('w1:p1')).agent_status, 'blocked');
  assert.match((await call('agent', 'read', 'w1:p1', '--source', 'visible', '--lines', '120')).out, /Read A\?/);
  assert.equal((await call('agent', 'send-keys', 'w1:p1', '2')).code, 0);
  await sleep(200);
  assert.deepEqual(inputs(), [{ cmd: 'send-keys', pane: 'w1:p1', args: ['2'] }]);
});

// script(1) gives a program a terminal of its own, which tmux needs before it will attach.
function existsScript() {
  return ['/usr/bin/script', '/bin/script'].some((file) => existsSync(file));
}

function spawnTmux(env, socket, ...args) {
  return new Promise((resolve) => execFile('tmux', ['-L', socket, ...args], { env: { ...process.env, ...env } }, () => resolve()));
}

test('the change number only goes up, and moves when what is told of an agent moves', { skip, timeout: 120000 }, async (t) => {
  const { fleet, save, agent, snapshot, tmux, call, env, made } = rig(t);
  const numbers = async () => (await snapshot()).agents.map((item) => item.state_change_seq);
  assert.deepEqual(await numbers(), [1, 2]);
  assert.deepEqual(await numbers(), [1, 2], 'nothing changed, nothing counted');
  // The pointer moves at a question: the same state.
  fleet.screens['w1:p1'] = 'Read A?\n1. Yes\n2. No';
  writeFileSync(made.panes.get('w1:p1').file, frame('blocked', 'Read A?\n1. Yes\n2. No').replace('\u276f 1. Yes', '  1. Yes').replace('   2. No', ' \u276f 2. No'));
  await sleep(300);
  assert.match((await call('agent', 'read', 'w1:p1', '--source', 'visible', '--lines', '20')).out, /\u276f 2\. No/);
  assert.deepEqual(await numbers(), [1, 2]);
  // The other agent finishes: its number is the newest on the machine.
  fleet.agents[1].agent_status = 'idle';
  save();
  assert.deepEqual(await numbers(), [1, 3]);
  // The first is answered in its own terminal, works on and asks again between two looks:
  // a question both times, but the conversation over it has grown.
  writeFileSync(made.panes.get('w1:p1').file, `\u23fa Read A.\n\n${frame('blocked', 'Read B?\n1. Yes\n2. No')}`);
  await sleep(300);
  assert.deepEqual(await numbers(), [4, 3]);
  assert.equal((await agent('w1:p1')).agent_status, 'blocked');
  // Many calls at once: each gets a whole answer and the number is not counted twice.
  fleet.agents[1].agent_status = 'working';
  save();
  const many = await Promise.all(Array.from({ length: 8 }, (_, i) => (i % 2 ? snapshot() : call('agent', 'read', 'w1:p1', '--source', 'visible', '--lines', '120'))));
  assert.ok(many.every((answer) => (answer.agents ? answer.agents.length === 2 : /Read B\?/.test(answer.out))));
  assert.deepEqual(await numbers(), [4, 5]);
  // tmux starts again: the panes are new panes with new ids, and the number goes on from where it was.
  const keep = JSON.parse(readFileSync(join(env.HERDR_TMUX_KEEP, 'local-hangar.json'), 'utf8'));
  assert.equal(keep.seq, 5);
  tmux('kill-server');
  // The old server takes a moment to go, and a new one cannot start on its socket until it has.
  for (let tries = 0; ; tries += 1) {
    await sleep(200);
    try {
      tmux('new-session', '-d', '-s', 'Synthetic', 'bash', '-c', `exec -a claude "$0" "$@"`, process.execPath, AGENT, made.panes.get('w1:p2').file, join(env.HOME, 'input'), 'again');
      break;
    } catch (error) {
      if (tries > 10) throw error;
    }
  }
  await sleep(400);
  const after = await snapshot();
  assert.deepEqual(after.workspaces.map((space) => space.workspace_id), ['w2']);
  assert.deepEqual(after.agents.map((item) => [item.pane_id, item.agent_status, item.state_change_seq]), [['w2:p1', 'working', 6]]);
  const old = await call('agent', 'send-keys', 'w1:p1', '1');
  assert.equal(old.code, 1, 'an id from the tmux server before names nothing now');
});

test('a key is pressed only while the screen is still the one that was checked', { skip, timeout: 120000 }, async (t) => {
  const { fleet, save, snapshot, call, inputs, refusal, made } = rig(t);
  const read = () => call('agent', 'read', 'w1:p1', '--source', 'visible', '--lines', '120');
  const press = (pane, key) => call('agent', 'send-keys', pane, key);
  const ask = (text) => {
    fleet.screens['w1:p1'] = text;
    save();
  };
  await snapshot();
  await read();
  // The question changes after the snapshot: the key is not pressed.
  ask('Delete everything?\n1. Yes\n2. No');
  let answer = await press('w1:p1', '1');
  assert.equal(answer.code, 1);
  assert.equal(refusal(answer).code, 'state_changed');
  // The read saw the old question and the snapshot the new one: still not pressed.
  ask('Read A?\n1. Yes\n2. No');
  await snapshot();
  await read();
  ask('Delete everything?\n1. Yes\n2. No');
  await snapshot();
  answer = await press('w1:p1', '1');
  assert.equal(refusal(answer).code, 'state_changed');
  // Only the pointer moved since the snapshot: Enter would take another answer, so not pressed.
  await snapshot();
  await snapshot();
  await read();
  writeFileSync(made.panes.get('w1:p1').file, frame('blocked', 'Delete everything?\n1. Yes\n2. No').replace('\u276f 1. Yes', '  1. Yes').replace('   2. No', ' \u276f 2. No'));
  await sleep(300);
  assert.equal(refusal(await press('w1:p1', 'enter')).code, 'state_changed');
  assert.deepEqual(inputs(), [], 'nothing has reached the pane');
  // Checked again and unchanged: pressed.
  await snapshot();
  await snapshot();
  await read();
  assert.equal((await press('w1:p1', 'enter')).code, 0);
  assert.deepEqual(inputs(), [{ cmd: 'send-keys', pane: 'w1:p1', args: ['enter'] }]);

  // Stop is Esc for an agent at work. If a question has come up since, Esc would cancel it instead.
  fleet.agents[1].agent_status = 'blocked';
  fleet.screens['w1:p2'] = 'Choose a color?\n1. Gold\n2. Silver';
  save();
  assert.equal(refusal(await press('w1:p2', 'esc')).code, 'state_changed');
  // A reply is not typed into a question, even one the last snapshot has not seen.
  const typed = await call('agent', 'prompt', 'w1:p2', 'yes please');
  assert.equal(refusal(typed).code, 'agent_blocked');
  assert.equal(inputs().length, 1);
  // The question goes: the reply is typed.
  fleet.agents[1].agent_status = 'idle';
  save();
  assert.equal((await call('agent', 'prompt', 'w1:p2', 'yes please')).code, 0);
  await sleep(200);
  assert.deepEqual(inputs().at(-1), { cmd: 'prompt', pane: 'w1:p2', args: ['yes please'] });
});

test('through quick changes and screens caught half drawn, it is never told working unless work was on the screen (made up)', { skip, timeout: 90000 }, async (t) => {
  const one = { tabs: [{ workspace_id: 'w1', tab_id: 'w1:t1' }], agents: [{ workspace_id: 'w1', tab_id: 'w1:t1', pane_id: 'w1:p1', agent_status: 'idle', name: 'Alpha', agent: 'claude' }], screens: { 'w1:p1': 'Ready.' } };
  const SLOW = 6;                                   // ms between the lines of a screen as it is drawn
  const { made, snapshot } = rig(t, one, { slow: SLOW });
  const screens = [['working', 'Working on the sample.'], ['blocked', 'Read A?\n1. Yes\n2. No'], ['blocked', 'Delete it?\n1. Yes\n2. No'], ['idle', 'All done.'], ['unknown', 'Updating 42%'], ['working', 'Still at it.\nAnd more.']];
  // The same run every time: a small generator with a fixed start.
  let seed = 20261222;
  const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const shown = [{ at: 0, status: 'idle' }];        // what was given to the pane to draw, and when
  let running = true;
  const driver = (async () => {
    while (running) {
      await sleep(80 + Math.floor(random() * 700));
      const [status, text] = screens[Math.floor(random() * screens.length)];
      shown.push({ at: Date.now(), status });
      writeFileSync(made.panes.get('w1:p1').file, frame(status, text));
    }
  })();
  // A screen may still be on its way for this long after it was given: the agent's own look
  // at its file, a line at a time for the longest screen, and room for a loaded machine.
  const LAG = 60 + SLOW * 12 + 150;
  const looks = [];
  const until = Date.now() + 14000;
  while (Date.now() < until) {
    const from = Date.now();
    const agent = (await snapshot()).agents[0];
    looks.push({ from, to: Date.now(), status: agent.agent_status, seq: agent.state_change_seq });
  }
  running = false;
  await driver;
  let steady = 0;
  for (const [i, look] of looks.entries()) {
    // Every state that was on the screen, or on its way to it, while this look was taken.
    const during = shown.filter((item, n) => item.at <= look.to && (shown[n + 1]?.at ?? Infinity) + LAG >= look.from).map((item) => item.status);
    const told = look.status === 'done' ? 'idle' : look.status;
    if (told === 'working') assert.ok(during.includes('working'), `look ${i}: told working while the screen went ${during.join(' > ')}`);
    if (told === 'blocked') assert.ok(during.includes('blocked'), `look ${i}: told of a question while the screen went ${during.join(' > ')}`);
    if (during.every((status) => status === 'blocked')) assert.ok(['blocked', 'unknown'].includes(told), `look ${i}: told ${told} with a question up all through it`);
    if (during.length === 1) {
      steady += 1;
      assert.equal(told, during[0], `look ${i}: the screen stood at ${during[0]} all through it`);
    }
    if (i) assert.ok(look.seq >= looks[i - 1].seq, 'the change number never goes back');
  }
  // On a loaded machine a look takes longer and fewer of them fall on a steady screen.
  assert.ok(looks.length >= 10 && steady >= 1 && shown.length >= 10, `${looks.length} looks, ${steady} of them at a steady screen, ${shown.length} screens`);
  t.diagnostic(`${looks.length} looks over ${shown.length} screens; ${steady} looks at a steady screen, all told right; told: ${[...new Set(looks.map((look) => look.status))].join(', ')}`);
});

test('another machine is reached over plain ssh, one call a question', { skip, timeout: 120000 }, async (t) => {
  const { call, snapshot, inputs, env, home } = rig(t);
  // No ssh here: a stand-in that runs the far side's command with sh, as sshd would, and
  // writes down how it was called.
  const ssh = join(home, 'ssh');
  writeFileSync(ssh, `#!/bin/sh\nprintf '%s' "$*" | tr '\\n' ' ' | head -c 400 >> "${join(home, 'ssh.log')}"\necho >> "${join(home, 'ssh.log')}"\nfor last; do :; done\nexec sh -c "$last"\n`);
  chmodSync(ssh, 0o700);
  mkdirSync(env.HERDR_TMUX_KEEP, { recursive: true });
  writeFileSync(join(env.HERDR_TMUX_KEEP, 'machines.json'), JSON.stringify([{ label: 'studio', target: 'me@studio.local' }, { label: 'attic', target: 'attic', enabled: false }]));
  call.env = { HERDR_TMUX_SSH: ssh };
  assert.deepEqual(JSON.parse((await call('machine', 'list', '--json')).out), [{ label: 'studio', target: 'me@studio.local', enabled: true }, { label: 'attic', target: 'attic', enabled: false }]);
  const far = JSON.parse((await call('--machine', 'studio', 'api', 'snapshot')).out).result.snapshot;
  assert.deepEqual(far.agents.map((agent) => [agent.pane_id, agent.agent, agent.agent_status]), [['w1:p1', 'claude', 'blocked'], ['w1:p2', 'claude', 'working']]);
  assert.match((await call('--machine', 'studio', 'agent', 'read', 'w1:p1', '--source', 'visible', '--lines', '120')).out, /Read A\?/);
  assert.equal((await call('--machine', 'studio', 'agent', 'send-keys', 'w1:p1', '2')).code, 0);
  assert.equal((await call('--machine', 'studio', 'agent', 'prompt', 'w1:p2', "it's $HOME; `id`")).code, 0);
  await sleep(200);
  assert.deepEqual(inputs(), [{ cmd: 'send-keys', pane: 'w1:p1', args: ['2'] }, { cmd: 'prompt', pane: 'w1:p2', args: ["it's $HOME; `id`"] }]);
  const made = JSON.parse((await call('--machine', 'studio', 'workspace', 'create', '--label', "x'; touch pwned; '", '--no-focus')).out).result;
  assert.equal(made.workspace.workspace_id, 'w2');
  assert.equal((await snapshot()).workspaces.at(-1).label, "x'; touch pwned; '", 'a name is a name on the far side too');
  assert.ok(!existsSync('pwned') && !existsSync(join(home, 'pwned')), 'and nothing in it was run');
  const log = readFileSync(join(home, 'ssh.log'), 'utf8').trim().split('\n');
  assert.ok(log.every((line) => line.startsWith('-o BatchMode=yes -o ConnectTimeout=8 ') && line.includes(' -- me@studio.local ')), 'every call went to the saved target, after --');
  assert.equal(JSON.parse((await call('--machine', 'attic', 'api', 'snapshot')).err).error.code, 'machine_not_found', 'a machine left out for now is not asked');
  // The far machine does not answer.
  writeFileSync(ssh, '#!/bin/sh\necho "ssh: connect to host studio.local port 22: Connection refused" >&2\nexit 255\n');
  const down = await call('--machine', 'studio', 'api', 'snapshot');
  assert.equal(down.code, 1);
  assert.match(JSON.parse(down.err).error.message, /Connection refused/);
});
