// The stand-in command over a real tmux server, one of its own for each test, on a socket in a
// scratch folder. Skipped where there is no tmux.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { agentOf } from './herdr-tmux.mjs';
import { screenOf } from '../tests/fixture-tmux.mjs';

const here = (file) => fileURLToPath(new URL(file, import.meta.url));
const PANE = /^[A-Za-z0-9]+:p[0-9A-Za-z]+$/;        // what the bridge takes for a pane's id
const skip = spawnSync('tmux', ['-V']).error ? 'tmux is not installed' : false;
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function server(t) {
  const home = mkdtempSync(join(tmpdir(), 'herdr-tmux-'));
  const socket = join(home, 'tmux');
  const env = { PATH: process.env.PATH, HOME: home, SHELL: '/bin/sh', TERM: 'xterm-256color', HERDR_TMUX_SOCKET: socket, HERDR_TMUX_MACHINES: join(home, 'machines.json') };
  const tmux = (...args) => execFileSync('tmux', ['-u', '-S', socket, '-f', '/dev/null', ...args], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd();
  t.after(() => { try { tmux('kill-server'); } catch { /* it had gone already */ } rmSync(home, { recursive: true, force: true }); });
  const call = (...args) => {
    const run = spawnSync(process.execPath, [here('./herdr-tmux.mjs'), ...args], { env, encoding: 'utf8' });
    return { status: run.status, out: run.stdout, error: run.stderr ? JSON.parse(run.stderr).error : null };
  };
  const ok = (...args) => {
    const { status, out, error } = call(...args);
    assert.equal(status, 0, JSON.stringify(error));
    return JSON.parse(out).result;
  };
  const text = (...args) => {
    const { status, out, error } = call(...args);
    assert.equal(status, 0, JSON.stringify(error));
    return out;
  };
  const eventually = (what, ready) => {
    for (const end = Date.now() + 10000; ; pause(20)) {
      const got = ready();
      if (got) return got;
      if (Date.now() > end) assert.fail(`${what} did not happen`);
    }
  };
  // An agent's terminal in a window of its own; draw() puts a screen on it and waits until it is there.
  const agent = join(home, 'claude');
  symlinkSync(here('../tests/tmux-agent.mjs'), agent);
  let count = 0;
  const start = (session, status, said, { fresh = false, name = 'claude' } = {}) => {
    count += 1;
    const id = `a${count}`;
    if (name !== 'claude' && !existsSync(join(home, name))) symlinkSync(here('../tests/tmux-agent.mjs'), join(home, name));
    const target = tmux(...(fresh ? ['new-session', '-d', '-x', '120', '-y', '40', '-s', session] : ['new-window', '-d', '-t', `${session}:`]), '-P', '-F', '#{pane_id}', process.execPath, join(home, name), home, id);
    const draw = (state, words, more) => {
      const body = JSON.stringify(screenOf(state, words, more));
      writeFileSync(join(home, `${id}.part`), body);
      renameSync(join(home, `${id}.part`), join(home, `${id}.screen`));
      eventually('the drawing', () => existsSync(join(home, `${id}.drawn`)) && readFileSync(join(home, `${id}.drawn`), 'utf8') === body && tmux('capture-pane', '-p', '-t', target).includes(JSON.parse(body).lines.at(-1).trim()));
    };
    draw(status, said);
    const typed = () => (existsSync(join(home, `${id}.typed`)) ? readFileSync(join(home, `${id}.typed`), 'utf8') : '');
    return { draw, typed, target, got: (what) => eventually(`typing ${JSON.stringify(what)}`, () => typed() === what) };
  };
  const agents = () => ok('api', 'snapshot').snapshot.agents;
  return { tmux, call, ok, text, start, agents, eventually, home, env };
}

test('a process is an agent by its command, not by a word in it', () => {
  const cases = { claude: 'claude', '/home/me/.local/bin/claude --resume': 'claude', '/home/me/.local/share/claude/versions/2.1.354 -c': 'claude', 'node /usr/lib/node_modules/@anthropic-ai/claude-code/cli.js': 'claude',
    'node --no-warnings /opt/bin/codex -m x': 'codex', '/opt/x/codex-darwin/vendor/bin/codex': 'codex', 'python3 /usr/bin/aider': 'aider', gemini: 'gemini', 'grok --always-approve': 'grok', gork: 'grok',
    'vim claude.md': null, 'tail -f codex': null, '-zsh': null, 'sh -c claude': null, 'node server.mjs claude': null, constructor: null, '': null };
  for (const [command, kind] of Object.entries(cases)) assert.equal(agentOf(command), kind, command);
});

test('with no tmux server there is nothing running, which is an answer', { skip }, (t) => {
  const { ok, call } = server(t);
  assert.deepEqual(ok('api', 'snapshot').snapshot, { workspaces: [], tabs: [], panes: [], agents: [] });
  assert.deepEqual(JSON.parse(call('machine', 'list', '--json').out), []);
  assert.equal(call('server', 'stop').status, 2, 'only the calls it stands in for');
});

test('sessions are workspaces, windows tabs, and only a pane with an agent in front is an agent', { skip }, (t) => {
  const { tmux, ok, start, agents } = server(t);
  start('Deck work', 'working', 'Building it.', { fresh: true });
  tmux('new-window', '-d', '-t', 'Deck work:', '-n', 'notes');
  start('7', 'blocked', 'Go on?\n1. Yes\n2. No', { fresh: true, name: 'codex' });
  const { snapshot } = ok('api', 'snapshot');
  assert.deepEqual(snapshot.workspaces.map(({ label, number, tab_count }) => [label, number, tab_count]).map(([label, ...rest]) => [label === 'Deck work' ? label : 'folder', ...rest]), [['Deck work', 1, 2], ['folder', 2, 1]]);
  assert.deepEqual(snapshot.tabs.map((tab) => tab.label), ['1', 'notes', '1'], 'a window nobody named goes by its place');
  assert.equal(snapshot.panes.length, 3);
  assert.deepEqual(agents().map(({ agent, agent_status }) => [agent, agent_status]), [['claude', 'working'], ['codex', 'blocked']]);
  for (const pane of snapshot.panes) assert.match(pane.pane_id, PANE);
  assert.equal(snapshot.agents[0].terminal_title_stripped, 'Claude Code');
  const alone = ok('pane', 'get', snapshot.panes[1].pane_id).pane;
  assert.equal(alone.agent, undefined);
  assert.equal(alone.agent_status, undefined);
});

test('a window shown by two sessions is one session aboard one ship', { skip }, (t) => {
  const { tmux, ok, start } = server(t);
  start('one', 'working', 'Building it.', { fresh: true });
  tmux('new-session', '-d', '-s', 'viewer', '-t', 'one');
  const { workspaces, agents, panes } = ok('api', 'snapshot').snapshot;
  assert.deepEqual([workspaces.length, agents.length, panes.length], [1, 1, 1]);
});

test('a screen is read from the bottom of what is on it, with its styling when asked', { skip }, (t) => {
  const { tmux, text, call, ok, eventually } = server(t);
  const pane = tmux('new-session', '-d', '-x', '60', '-y', '20', '-P', '-F', '#{pane_id}', 'printf "\\033[31mred one\\ntwo \u2733\\nthree\\033[0m\\n"; exec cat');
  eventually('the text', () => tmux('capture-pane', '-p', '-t', pane).includes('three'));
  const id = ok('api', 'snapshot').snapshot.panes[0].pane_id;
  assert.equal(text('pane', 'read', id, '--source', 'visible', '--lines', '2'), 'two \u2733\nthree\n');
  const styled = text('pane', 'read', id, '--source', 'recent-unwrapped', '--lines', '1', '--format', 'ansi');
  assert.match(styled, /^\x1b\[[\d;]*31m.*three/, 'the cut keeps the colour it cut into');
  assert.equal(call('agent', 'read', id).error.code, 'agent_not_found');
  assert.equal(call('pane', 'read', id.replace(/p\d+$/, 'p99')).error.code, 'pane_not_found');
  assert.equal(call('pane', 'read', 'w0x1:p0').error.code, 'pane_not_found', 'the same number on another server is another pane');
});

test('keys, prompts and refusals', { skip }, (t) => {
  const { tmux, call, ok, start, agents } = server(t);
  const one = start('one', 'blocked', 'Go on?\n1. Yes\n2. No', { fresh: true });
  const { pane_id: id, state_change_seq: seq } = agents()[0];
  assert.equal(call('agent', 'prompt', id, 'hello').error.code, 'agent_blocked');
  assert.equal(call('agent', 'send-keys', id, '1', 'nonsense').status, 2);
  assert.equal(one.typed(), '', 'nothing is typed when any of it is refused');
  ok('agent', 'send-keys', id, 'down');
  one.got('\x1b[B');
  assert.equal(agents()[0].state_change_seq, seq, 'moving the pointer is no answer');
  one.draw('blocked', 'Delete it?\n1. Yes\n2. No');
  assert.equal(call('agent', 'send-keys', id, '1').error.code, 'agent_changed', 'an answer to the question before');
  one.draw('blocked', 'Go on?\n1. Yes\n2. No');
  agents();
  ok('agent', 'send-keys', id, '1');
  one.got('\x1b[B1');
  assert.ok(agents()[0].state_change_seq > seq, 'the same words after an answer are a new question');
  one.draw('done', 'All done.');
  const reply = "It's ready;\n--no, 'that' #{pane_id} $HOME;";
  ok('agent', 'prompt', id, reply);
  one.got(`\x1b[B1\x1b[200~${reply}\x1b[201~\r`);
  // Left in tmux's own scrolling mode, the pane still gets what is meant for its agent.
  tmux('copy-mode', '-t', one.target);
  ok('agent', 'send-keys', id, 'esc');
  one.got(`\x1b[B1\x1b[200~${reply}\x1b[201~\r\x1b`);
  tmux('split-window', '-d', '-t', one.target);
  tmux('set-option', '-w', '-t', one.target, 'synchronize-panes', 'on');
  assert.equal(call('agent', 'send-keys', id, '1').error.code, 'pane_synchronized');
  assert.equal(call('agent', 'prompt', id, 'hello').error.code, 'pane_synchronized');
});

test('an agent that went leaves nothing for the next one in its pane', { skip }, (t) => {
  const { tmux, start, agents, eventually } = server(t);
  const one = start('one', 'working', 'Building it.', { fresh: true });
  tmux('set-option', '-w', '-t', one.target, 'remain-on-exit', 'on');
  assert.equal(agents()[0].agent_status, 'working');
  tmux('respawn-pane', '-k', '-t', one.target, 'exec cat');
  assert.deepEqual(agents(), []);
  assert.equal(tmux('display-message', '-p', '-t', one.target, '#{@herdr_world_state}'), '');
  tmux('respawn-pane', '-k', '-t', one.target, 'exit 3');
  eventually('the end', () => tmux('display-message', '-p', '-t', one.target, '#{pane_dead}') === '1');
  assert.deepEqual(agents(), []);
});

test('nothing is typed at an agent whose input box cannot be seen', { skip }, (t) => {
  const { tmux, call, start, agents } = server(t);
  const one = start('one', 'done', 'All done.', { fresh: true });
  tmux('resize-window', '-t', one.target, '-x', '120', '-y', '2');
  const [{ pane_id: id, agent_status }] = agents();
  assert.equal(agent_status, 'unknown');
  assert.equal(call('agent', 'prompt', id, 'hello').error.code, 'agent_not_ready');
  assert.equal(one.typed(), '');
});

test('the state and its sequence follow the screen, and two looks at once agree', { skip }, async (t) => {
  const { start, agents, env } = server(t);
  const one = start('one', 'working', 'Building it.', { fresh: true });
  const seen = [agents()[0]];
  for (const [state, said] of [['blocked', 'Go on?\n1. Yes\n2. No'], ['blocked', 'Go further?\n1. Yes\n2. No'], ['done', 'All done.']]) {
    one.draw(state, said);
    seen.push(agents()[0]);
    assert.equal(agents()[0].state_change_seq, seen.at(-1).state_change_seq, 'a second look changes nothing');
  }
  assert.deepEqual(seen.map((item) => item.agent_status), ['working', 'blocked', 'blocked', 'done']);
  assert.deepEqual(seen.map((item) => item.state_change_seq), [...new Set(seen.map((item) => item.state_change_seq))].sort((a, b) => a - b));
  one.draw('blocked', 'Once more?\n1. Yes\n2. No');
  const { execFile } = await import('node:child_process');
  const looks = await Promise.all(Array.from({ length: 6 }, () => new Promise((resolve, reject) => execFile(process.execPath, [here('./herdr-tmux.mjs'), 'api', 'snapshot'], { env }, (error, out) => (error ? reject(error) : resolve(JSON.parse(out).result.snapshot.agents[0].state_change_seq))))));
  assert.equal(new Set(looks).size, 1, looks.join(' '));
});

test('another machine is reached by ssh with nothing but tmux on it', { skip }, (t) => {
  const { call, ok, start, home, env } = server(t);
  // In the place of ssh: what it was asked, a greeting such as a login can print, then the script.
  const bin = join(home, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'ssh'), `#!/bin/sh\necho "$@" >> "${home}/asked"\necho Welcome\nshift 4\ncase "$1" in *gone) echo "ssh: connect to host gone: Operation timed out" >&2; exit 255;; esac\nshift\nexec env -i HOME="$HOME" PATH="$PATH" "$@"\n`, { mode: 0o700 });
  env.PATH = `${bin}:${env.PATH}`;
  const socket = env.HERDR_TMUX_SOCKET;
  env.HERDR_TMUX_SOCKET = join(home, 'none');
  writeFileSync(env.HERDR_TMUX_MACHINES, JSON.stringify([{ label: 'studio', target: 'me@studio', socket }, { label: 'attic', target: 'gone' }, { label: 'cellar', target: 'cellar', enabled: false }, { label: 'trap', target: '-oProxyCommand=touch bad' }, 'nonsense']));
  assert.deepEqual(JSON.parse(call('machine', 'list', '--json').out).map(({ label, target, enabled }) => [label, target, enabled]), [['studio', 'me@studio', true], ['attic', 'gone', true], ['cellar', 'cellar', false]]);
  const one = start('one', 'done', 'All done \u2733.', { fresh: true });
  assert.equal(ok('api', 'snapshot').snapshot.agents.length, 0, 'this machine has a server of its own');
  const [agent] = ok('--machine', 'studio', 'api', 'snapshot').snapshot.agents;
  assert.equal(agent.agent_status, 'idle');
  assert.match(call('--machine', 'studio', 'agent', 'read', agent.pane_id, '--source', 'visible').out, /^\n?⏺ All done \u2733\./);
  ok('--machine', 'studio', 'agent', 'prompt', agent.pane_id, "it's 5 o'clock;");
  one.got("\x1b[200~it's 5 o'clock;\x1b[201~\r");
  assert.match(readFileSync(join(home, 'asked'), 'utf8').split('\n')[0], /^-o BatchMode=yes -o ConnectTimeout=\d+ me@studio sh -s$/);
  assert.match(call('--machine', 'attic', 'api', 'snapshot').error.message, /Operation timed out/);
  for (const label of ['cellar', 'trap', 'nobody']) assert.equal(call('--machine', label, 'api', 'snapshot').error.code, 'machine_not_found');
  writeFileSync(env.HERDR_TMUX_MACHINES, '{');
  assert.equal(call('machine', 'list', '--json').error.code, 'machines_unreadable');
});

test('workspaces, tabs and panes are made, named and closed', { skip }, (t) => {
  const { ok, call, eventually, text, home, tmux } = server(t);
  const label = 'v1.2: "deck" #(touch bad) $HOME;';
  const { workspace, tab, root_pane } = ok('workspace', 'create', '--label', label, '--no-focus');
  assert.equal(workspace.label, label);
  assert.match(root_pane.pane_id, PANE);
  assert.equal(root_pane.workspace_id, workspace.workspace_id);
  assert.equal(root_pane.tab_id, tab.tab_id);
  assert.equal(ok('workspace', 'create', '--label', label).workspace.label, label, 'two may have one name');
  const second = ok('tab', 'create', '--workspace', workspace.workspace_id, '--cwd', '/', '--no-focus');
  assert.equal(second.tab.label, '2');
  ok('pane', 'run', second.root_pane.pane_id, 'pwd; echo "it is $((40 + 2))";');
  eventually('the command', () => /\n\/\nit is 42\n/.test(text('pane', 'read', second.root_pane.pane_id, '--source', 'visible')));
  ok('tab', 'rename', second.tab.tab_id, '#(touch bad) %H;');
  ok('pane', 'rename', second.root_pane.pane_id, 'left; side');
  let { snapshot } = ok('api', 'snapshot');
  assert.equal(snapshot.tabs.find((item) => item.tab_id === second.tab.tab_id).label, '#(touch bad) %H;');
  assert.equal(snapshot.panes.find((item) => item.pane_id === second.root_pane.pane_id).label, 'left; side');
  ok('tab', 'rename', second.tab.tab_id, '');
  ok('pane', 'rename', second.root_pane.pane_id, '--clear');
  ok('workspace', 'rename', workspace.workspace_id, 'Hull');
  ({ snapshot } = ok('api', 'snapshot'));
  assert.equal(snapshot.tabs.find((item) => item.tab_id === second.tab.tab_id).label, '2');
  assert.equal(snapshot.panes.find((item) => item.pane_id === second.root_pane.pane_id).label, undefined);
  assert.equal(snapshot.workspaces[0].label, 'Hull');
  // A name given in tmux itself wins over the one kept beside it.
  tmux('rename-session', '-t', 'Hull', 'Keel');
  assert.equal(ok('api', 'snapshot').snapshot.workspaces[0].label, 'Keel');
  ok('pane', 'close', second.root_pane.pane_id);
  assert.equal(call('tab', 'close', second.tab.tab_id).error.code, 'tab_not_found');
  ok('workspace', 'close', workspace.workspace_id);
  assert.equal(ok('api', 'snapshot').snapshot.workspaces.length, 1);
  assert.equal(existsSync(join(home, 'bad')) || existsSync('bad'), false, 'a name runs nothing');
});
