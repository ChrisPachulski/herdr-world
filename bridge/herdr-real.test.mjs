// The one way to Herdr (herdr.mjs) held to a real, released Herdr: no stand-in for Herdr in this file.
//
//   node tests/fetch-herdr.mjs                      once: Herdr 0.9.5 from its own release, into .planning/herdr/
//   node --test bridge/herdr-real.test.mjs
//   HERDR_WORLD_REAL=<a herdr binary> node --test bridge/herdr-real.test.mjs
//
// Skipped unless a binary is given: HERDR_WORLD_REAL names one, or the fetched one is in its cache.
// That Herdr is started headless as a server of its own, with a scratch folder for its home, its
// config and its socket, and told to check for no updates. This machine's own Herdr, its config and
// its sessions are not read and not touched: the first thing asked is where the socket is, and
// nothing is made unless it is the scratch one and nothing is open on it. The server is stopped and
// the folder removed at the end, also when a check fails.
//
// No agent is started. One pane runs `cat`. The other runs a made-up script written here, which
// writes down the bytes it is sent and does nothing else. It is called `claude` and started by its
// full path, because Herdr takes a pane for an agent by the name of the program in it, and the
// calls that read an agent's screen and type into it are refused for any other pane.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PANE, STATES, createHerdr, socketOf } from './herdr.mjs';
import { ask, asRequest } from './line.mjs';
import { indexSnapshot } from './live.mjs';
import { cached } from '../tests/fetch-herdr.mjs';

const bin = process.env.HERDR_WORLD_REAL ? path.resolve(process.env.HERDR_WORLD_REAL) : cached();
const skip = bin ? false : 'no real Herdr was given: set HERDR_WORLD_REAL to a released herdr binary, or run node tests/fetch-herdr.mjs once';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function eventually(what, check, limit = 15000) {
  for (const end = Date.now() + limit; ; await wait(100)) {
    const got = await check();
    if (got) return got;
    if (Date.now() > end) assert.fail(what + ' did not happen');
  }
}

// A Herdr server of this test's own. herdr.mjs starts the herdr command with this process's
// environment, so the scratch home and socket are put there, and what was there is put back.
async function start(t) {
  const home = realpathSync(mkdtempSync(path.join(tmpdir(), 'hw-real-')));
  const socket = path.join(home, 'h.sock');
  const ours = { HOME: home, XDG_CONFIG_HOME: path.join(home, 'config'), XDG_RUNTIME_DIR: path.join(home, 'run'), XDG_STATE_HOME: path.join(home, 'state'), XDG_DATA_HOME: path.join(home, 'data'), HERDR_SOCKET_PATH: socket };
  const env = { PATH: '/usr/bin:/bin', SHELL: '/bin/sh', TERM: 'xterm-256color', ...ours };
  for (const folder of ['config/herdr', 'run']) mkdirSync(path.join(home, folder), { recursive: true, mode: 0o700 });
  writeFileSync(path.join(home, 'config/herdr/config.toml'), '[update]\nversion_check = false\nmanifest_check = false\n');
  // A Herdr this is run inside of says where it is in HERDR_ variables: none of them is handed on.
  const before = Object.fromEntries(Object.keys(process.env).filter((name) => name in ours || (/^HERDR_/.test(name) && !/^HERDR_WORLD_/.test(name))).map((name) => [name, process.env[name]]));
  for (const name of Object.keys(before)) delete process.env[name];
  Object.assign(process.env, ours);
  const quiet = (argv, timeout) => new Promise((resolve) => execFile(bin, argv, { env, timeout }, (error, stdout) => resolve(error ? '' : stdout)));
  const server = spawn(bin, ['server'], { env, cwd: home, stdio: 'ignore' });
  const ended = new Promise((resolve) => {
    server.once('exit', resolve);
    server.once('error', resolve);
  });
  let gone = false;
  ended.then(() => (gone = true));
  const leave = () => server.kill('SIGKILL');
  process.once('exit', leave);
  t.after(async () => {
    await quiet(['server', 'stop'], 5000);
    for (const signal of ['SIGTERM', 'SIGKILL']) if (!await Promise.race([ended.then(() => true), wait(3000)])) server.kill(signal);
    await ended;
    process.off('exit', leave);
    for (const name of Object.keys(ours)) delete process.env[name];
    Object.assign(process.env, before);
    rmSync(home, { recursive: true, force: true });
  });
  await eventually('the start of the Herdr at ' + bin, async () => {
    if (gone) assert.fail('the Herdr at ' + bin + ' did not stay up as a server');
    const said = await quiet(['status', '--json'], 5000);
    return said && JSON.parse(said).server?.running === true;
  });
  return { home, socket };
}

const STANDIN = `#!/bin/sh
# A made-up stand-in, not an agent (bridge/herdr-real.test.mjs): it writes each byte it is sent to
# the file it is given, in hex, a byte a line, and does nothing else.
printf 'A made-up stand-in, not an agent. It writes down what it is sent.\\n'
stty -icanon -echo -icrnl 2>/dev/null
while :; do
  key=$(dd bs=1 count=1 2>/dev/null | od -An -tx1 | tr -d ' \\n')
  [ -z "$key" ] && exit 0
  printf '%s\\n' "$key" >> "$1"
done
`;
const hex = (text) => [...Buffer.from(text)].map((byte) => byte.toString(16).padStart(2, '0'));

test('the way to Herdr against a real Herdr of its own', { skip, timeout: 180000 }, async (t) => {
  const { home, socket } = await start(t);
  const said = [];
  const told = [];
  const herdr = createHerdr({ bins: [bin], say: (line) => said.push(line), tell: (line) => told.push(line) });
  const run = (...argv) => herdr.run(argv, null, 20000);
  const json = async (...argv) => JSON.parse(await run(...argv));
  const snapshot = async () => (await json('api', 'snapshot')).result.snapshot;
  // What a refused call leaves: Herdr's own words as JSON on stderr, which the server reads for its reason.
  const refused = (code) => (error) => {
    const answer = JSON.parse(error.stderr.trim().split('\n').pop());
    assert.equal(answer.error.code, code);
    assert.equal(typeof answer.error.message, 'string');
    return true;
  };

  // Before anything is made: it has to be the scratch Herdr, with nothing open.
  assert.equal(socketOf(await run('status', '--json')), socket, 'the herdr command is not speaking to the scratch socket');
  assert.deepEqual((await snapshot()).workspaces, [], 'the scratch Herdr has something open already');

  let space;
  let shell;
  let tab;
  let pane;
  const typed = path.join(home, 'typed');
  const bytes = () => (existsSync(typed) ? readFileSync(typed, 'utf8').trim().split('\n') : []);

  await t.test('it says a version that is known, and is asked as the terminal Herdr', async () => {
    const found = await herdr.known();
    assert.deepEqual([found.bin, found.kind, found.problem], [bin, 'herdr', undefined]);
    assert.match(found.version, /^0\.9\.\d+$/);
    assert.deepEqual(told, ['asking ' + bin + ', which is Herdr ' + found.version]);
    assert.equal(herdr.lined(), true);
  });

  await t.test('with nothing open the snapshot is four empty lists and says its version, and no machine is saved', async () => {
    const now = await snapshot();
    assert.deepEqual([now.workspaces, now.tabs, now.panes, now.agents], [[], [], [], []]);
    assert.equal(now.version, (await herdr.known()).version);
    assert.equal(indexSnapshot(now).size, 0);
    assert.deepEqual(JSON.parse(await run('machine', 'list', '--json')), []);
  });

  await t.test('a workspace is made with a name, and the snapshot shows it with its tab and its shell', async () => {
    const made = (await json('workspace', 'create', '--label', 'Made Up Space', '--no-focus')).result;
    space = made.workspace.workspace_id;
    shell = made.root_pane.pane_id;
    assert.match(shell, PANE);
    assert.equal(typeof made.tab.tab_id, 'string');
    const now = await snapshot();
    assert.deepEqual(now.workspaces.map((item) => [item.workspace_id, item.label, Number.isFinite(item.number)]), [[space, 'Made Up Space', true]]);
    assert.deepEqual(now.tabs.map((item) => [item.tab_id, item.workspace_id]), [[made.tab.tab_id, space]]);
    assert.deepEqual(now.panes.map((item) => [item.pane_id, item.workspace_id, item.tab_id, item.agent]), [[shell, space, made.tab.tab_id, undefined]]);
    assert.deepEqual(now.agents, []);
    assert.deepEqual(indexSnapshot(now).get(space), { list: [], latest: null, folder: home, shells: 1 });
  });

  await t.test('a pane that runs cat is a shell: it is got and its screen is read, and nothing can be typed into it as an agent', async () => {
    await run('pane', 'run', shell, 'cat');
    const found = (await json('pane', 'get', shell)).result.pane;
    assert.deepEqual([found.pane_id, found.agent, STATES.has(found.agent_status)], [shell, undefined, true]);
    await eventually('cat on the screen', async () => /cat/.test(await run('pane', 'read', shell, '--source', 'visible', '--lines', '8')));
    for (const argv of [['agent', 'read', shell, '--source', 'visible', '--lines', '10'], ['agent', 'send-keys', shell, '1'], ['agent', 'prompt', shell, 'made-up words']]) {
      await assert.rejects(run(...argv), refused('agent_not_found'), argv.join(' '));
    }
    await wait(300);
    assert.doesNotMatch(await run('pane', 'read', shell, '--source', 'visible', '--lines', '8'), /made-up words/);
  });

  await t.test('a tab is made in a folder, and the made-up program started in it by name is listed as an agent in a state that is known', async () => {
    const made = (await json('tab', 'create', '--workspace', space, '--cwd', home, '--no-focus')).result;
    tab = made.tab.tab_id;
    pane = made.root_pane.pane_id;
    assert.match(pane, PANE);
    assert.notEqual(pane, shell);
    mkdirSync(path.join(home, 'standin'));
    writeFileSync(path.join(home, 'standin', 'claude'), STANDIN, { mode: 0o755 });
    await run('pane', 'run', pane, path.join(home, 'standin', 'claude') + ' ' + typed);
    // As the server waits for a launcher it typed to come up: pane get, until it names an agent.
    const found = await eventually('the made-up program being listed', async () => {
      const got = (await json('pane', 'get', pane)).result.pane;
      return got.agent && got;
    });
    assert.deepEqual([found.pane_id, found.agent, STATES.has(found.agent_status)], [pane, 'claude', true]);
    const now = await snapshot();
    assert.deepEqual(now.agents.map((agent) => [agent.pane_id, agent.workspace_id, agent.tab_id, agent.agent, STATES.has(agent.agent_status)]), [[pane, space, tab, 'claude', true]]);
    const seq = now.agents[0].state_change_seq;
    assert.ok(seq === undefined || Number.isInteger(seq), 'state_change_seq is ' + seq);
    const index = indexSnapshot(now).get(space);
    assert.deepEqual([index.list.map((row) => [row.agent.pane_id, row.label, row.tab.id]), index.latest, index.shells], [[[pane, null, tab]], pane, 1]);
  });

  await t.test("an agent's screen is read as the server reads it: plain, with the terminal's styling, and what was last on it", async () => {
    const reads = [['--source', 'visible', '--lines', '10'], ['--source', 'visible', '--lines', '120', '--format', 'ansi'], ['--source', 'recent', '--lines', '200'], ['--source', 'recent-unwrapped', '--lines', '60', '--format', 'ansi']];
    for (const more of reads) assert.match(await run('agent', 'read', pane, ...more), /A made-up stand-in, not an agent\./, more.join(' '));
    assert.match(await run('pane', 'read', pane, '--source', 'visible', '--lines', '8'), /A made-up stand-in/);
  });

  await t.test('every key the server may press reaches the program as a terminal sends it', async () => {
    const keys = { 1: '31', 7: '37', a: '61', y: '79', enter: '0d', esc: '1b', tab: '09', space: '20', up: '1b 5b 41', down: '1b 5b 42', right: '1b 5b 43', left: '1b 5b 44', backspace: '7f' };
    for (const [key, as] of Object.entries(keys)) {
      const from = bytes().length;
      assert.equal(JSON.parse(await run('agent', 'send-keys', pane, key)).result.type, 'ok', key);
      await eventually('the key ' + key, () => bytes().length >= from + as.split(' ').length);
      assert.equal(bytes().slice(from).join(' '), as, key);
    }
    const from = bytes().length;
    await run('agent', 'send-keys', pane, 'down', 'down', '2');
    await eventually('three keys in one call', () => bytes().length >= from + 7);
    assert.equal(bytes().slice(from).join(' '), '1b 5b 42 1b 5b 42 32');
  });

  await t.test('a reply is typed as its words and entered, also one that starts with a dash behind its space', async () => {
    for (const words of ['made-up words', ' -a made-up reply that starts with a dash']) {
      const from = bytes().length;
      const answer = JSON.parse(await run('agent', 'prompt', pane, words));
      assert.equal(answer.result.agent.pane_id, pane);
      await eventually('the reply ' + words, () => bytes().length >= from + hex(words).length + 1);
      assert.deepEqual(bytes().slice(from), [...hex(words), '0d'], words);
    }
  });

  await t.test("what Herdr's own socket answers over a line is what the command prints", async () => {
    const over = (argv, label, timeout) => {
      const request = asRequest(argv);
      return request && { asked: ask(socket, request.method, request.params, timeout).then(request.print), patience: 5000, late: () => {} };
    };
    const lined = createHerdr({ bins: [bin], say: (line) => said.push(line), tell: () => {}, over });
    const ids = (now) => ['workspaces', 'tabs', 'panes', 'agents'].map((list) => now[list].map((item) => [item.workspace_id, item.tab_id, item.pane_id, item.label, item.agent, Object.keys(item).sort().join(' ')]));
    assert.deepEqual(ids(JSON.parse(await lined.overLine(['api', 'snapshot'])).result.snapshot), ids(await snapshot()));
    for (const more of [['--source', 'visible', '--lines', '10'], ['--source', 'visible', '--lines', '120', '--format', 'ansi'], ['--source', 'recent-unwrapped', '--lines', '60', '--format', 'ansi']]) {
      const argv = ['agent', 'read', pane, ...more];
      assert.equal(await lined.overLine(argv), await run(...argv), more.join(' '));
    }
    await assert.rejects(lined.overLine(['agent', 'read', shell, '--source', 'visible', '--lines', '10']), refused('agent_not_found'));
  });

  await t.test('a workspace, a tab and a pane are named, and a pane hands its name back', async () => {
    await run('workspace', 'rename', space, 'Made Up Again');
    await run('tab', 'rename', tab, 'Made Up Tab');
    await run('pane', 'rename', pane, 'Made Up Pane');
    const named = await snapshot();
    assert.equal(named.workspaces[0].label, 'Made Up Again');
    assert.equal(named.tabs.find((item) => item.tab_id === tab).label, 'Made Up Tab');
    assert.equal(named.panes.find((item) => item.pane_id === pane).label, 'Made Up Pane');
    const row = indexSnapshot(named).get(space).list[0];
    assert.deepEqual([row.label, row.tab.label, row.tab.named], ['Made Up Pane', 'Made Up Tab', true]);
    await run('pane', 'rename', pane, '--clear');
    assert.equal((await snapshot()).panes.find((item) => item.pane_id === pane).label, undefined);
  });

  await t.test('a tab, a pane and a workspace are closed, and what has gone is refused in words', async () => {
    await run('tab', 'close', tab);
    const less = await snapshot();
    assert.deepEqual([less.tabs.length, less.panes.map((item) => item.pane_id), less.agents], [1, [shell], []]);
    await assert.rejects(run('pane', 'get', pane), refused('pane_not_found'));
    await assert.rejects(run('agent', 'send-keys', pane, '1'), refused('agent_not_found'));
    await run('pane', 'close', shell);
    assert.deepEqual((await snapshot()).workspaces, [], 'the workspace goes with its last pane');
    const second = (await json('workspace', 'create', '--label', 'Made Up Two', '--no-focus')).result.workspace.workspace_id;
    assert.deepEqual((await snapshot()).workspaces.map((item) => item.label), ['Made Up Two']);
    await run('workspace', 'close', second);
    assert.deepEqual((await snapshot()).workspaces, []);
    await assert.rejects(run('workspace', 'close', second), refused('workspace_not_found'));
  });

  assert.deepEqual(said, [], 'the way to Herdr found nothing it did not know');
});
