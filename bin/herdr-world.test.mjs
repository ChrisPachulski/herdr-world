// The herdr-world command, the package and the Herdr plugin manifest: that one line starts the
// demo, that the package carries what the bridge serves and depends on nothing, and that the
// manifest names commands that exist.
//
//   node --test bin/herdr-world.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, portFor, opener, USAGE } from './herdr-world.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const bin = join(root, 'bin', 'herdr-world.mjs');
const pack = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const manifest = readFileSync(join(root, 'herdr-plugin.toml'), 'utf8');
const run = (args, env = {}) => new Promise((resolve) => {
  execFile(process.execPath, [bin, ...args], { env: { PATH: process.env.PATH, ...env }, timeout: 20000 }, (error, stdout, stderr) => resolve({ code: error ? error.code ?? 1 : 0, stdout, stderr }));
});

// The values of one key in the manifest, wherever it stands: enough TOML for this file.
const values = (key) => [...manifest.matchAll(new RegExp(`^${key} = (.+)$`, 'gm'))].map((hit) => JSON.parse(hit[1]));

test('the command line is a command, its words and its options', () => {
  assert.deepEqual(parseArgs([]), { command: 'bridge', words: [], options: { port: null, open: true, start: false, demo: false, help: false, version: false } });
  assert.equal(parseArgs(['demo']).command, 'demo');
  assert.equal(parseArgs(['--demo']).command, 'demo', '--demo alone is the demo, as `node bridge/server.mjs --demo` is');
  assert.deepEqual([parseArgs(['demo', '--no-open', '--port', '4233']).options.open, parseArgs(['demo', '--port=4233']).options.port], [false, 4233]);
  assert.deepEqual(parseArgs(['check', '3']).words, ['3']);
  assert.deepEqual(parseArgs(['service', 'install']).words, ['install']);
  assert.deepEqual([parseArgs(['open', '--start', '--demo']).command, parseArgs(['open', '--start', '--demo']).options.demo], ['open', true]);
  assert.match(parseArgs(['launch']).error, /no command launch/);
  assert.match(parseArgs(['--port', 'x']).error, /a port is a whole number/);
  assert.match(parseArgs(['--approve-all']).error, /does not know the option/);
  assert.equal(portFor({ port: null, demo: false }, {}), 4180);
  assert.equal(portFor({ port: null, demo: true }, {}), 4181, 'the demo keeps off the port the owner\'s own bridge uses');
  assert.equal(portFor({ port: null, demo: true }, { PORT: '4239' }), 4239);
  assert.equal(portFor({ port: 4235, demo: true }, { PORT: '4239' }), 4235);
  assert.deepEqual([opener('darwin'), opener('linux'), opener('aix')], [['open'], ['xdg-open'], null]);
});

test('--version and --help answer without starting anything, and a wrong word is an error', async () => {
  assert.deepEqual(await run(['--version']), { code: 0, stdout: `herdr-world ${pack.version}\n`, stderr: '' });
  const help = await run(['--help']);
  assert.equal(help.stdout, `${USAGE}\n`);
  for (const word of ['demo', 'open', 'check', 'doctor', 'service']) assert.match(USAGE, new RegExp(`^  ${word}\\b`, 'm'));
  // Installed as a package the command is a link to the file, and has to work as one.
  const folder = mkdtempSync(join(tmpdir(), 'world-link-'));
  symlinkSync(bin, join(folder, 'herdr-world'));
  const linked = await new Promise((resolve) => execFile(join(folder, 'herdr-world'), ['--version'], (error, stdout) => resolve(stdout)));
  rmSync(folder, { recursive: true, force: true });
  assert.equal(linked, `herdr-world ${pack.version}\n`);
  const wrong = await run(['launch']);
  assert.equal(wrong.code, 2);
  assert.match(wrong.stderr, /herdr-world has no command launch/);
  const none = await run(['open', '--port', '4239']);
  assert.equal(none.code, 1);
  assert.match(none.stderr, /no bridge answers on port 4239/);
});

test('the package has one command, no dependencies and no build, and carries what the bridge runs and serves', () => {
  assert.deepEqual(pack.bin, { 'herdr-world': 'bin/herdr-world.mjs' });
  assert.equal(readFileSync(bin, 'utf8').split('\n')[0], '#!/usr/bin/env node');
  for (const kind of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) assert.equal(pack[kind], undefined, `no ${kind}`);
  for (const script of ['build', 'prepare', 'prepack', 'postinstall', 'install']) assert.equal(pack.scripts[script], undefined, `no ${script} step`);
  assert.equal(pack.type, 'module');
  for (const kept of ['bin/', 'bridge/', 'world/', 'storyboard/', 'vendor/', 'fleet.example.json', 'herdr-plugin.toml']) {
    assert.ok(pack.files.includes(kept), kept);
    assert.ok(existsSync(join(root, kept)), `${kept} is there`);
  }
  // Every script the package names is a file in it.
  for (const line of Object.values(pack.scripts)) assert.ok(existsSync(join(root, line.split(' ')[1])), line);
});

test('the plugin manifest is what Herdr 0.9.5 asks for, and every command in it is one this package has', () => {
  assert.deepEqual(values('id')[0], 'herdr-world');
  assert.equal(values('version')[0], pack.version, 'the plugin and the package are one version');
  assert.match(values('min_herdr_version')[0], /^\d+\.\d+\.\d+$/);
  assert.deepEqual(values('platforms')[0], ['linux', 'macos']);
  // Local ids may hold letters, digits, colon, underscore and hyphen, and no dot.
  for (const id of values('id').slice(1)) assert.match(id, /^[A-Za-z0-9:_-]+$/);
  assert.deepEqual(values('id').slice(1), ['open', 'demo', 'bridge', 'demo'], 'two actions, then two panes');
  for (const contexts of values('contexts')) for (const context of contexts) assert.ok(['global', 'workspace', 'tab', 'pane', 'selection'].includes(context), context);
  for (const placement of values('placement')) assert.ok(['overlay', 'popup', 'split', 'tab', 'zoomed'].includes(placement), placement);
  const commands = values('command');
  assert.equal(commands.length, 5, 'a build check, two actions and two panes');
  for (const command of commands) {
    assert.deepEqual(command.slice(0, 2), ['node', 'bin/herdr-world.mjs'], 'an argv list, run from the plugin\'s own folder');
    assert.equal(parseArgs(command.slice(2)).error, undefined, command.join(' '));
  }
});

test('one line starts the demo fleet: `herdr-world demo` serves it on the port asked for', async (t) => {
  const home = mkdtempSync(join(tmpdir(), 'world-bin-'));
  const socket = createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const port = socket.address().port;
  await new Promise((resolve) => socket.close(resolve));
  const began = Date.now();
  const child = spawn(process.execPath, [bin, 'demo', '--no-open', '--port', String(port)], { env: { PATH: process.env.PATH, HOME: home, HERDR_WORLD_KEEP: join(home, 'keep') } });
  const closed = once(child, 'close');
  process.once('exit', () => child.kill());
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
    child.once('close', () => reject(new Error(said || 'the command stopped at once')));
  });
  const base = `http://127.0.0.1:${port}`;
  const token = (await (await fetch(base)).text()).match(/herdr-world-token" content="([0-9a-f]+)"/)?.[1];
  const reader = (await fetch(`${base}/events?t=${token}`)).body.pipeThrough(new TextDecoderStream()).getReader();
  t.after(() => reader.cancel().catch(() => {}));
  let buffer = '';
  let asked = null;
  while (!asked) {
    const { value, done } = await reader.read();
    assert.equal(done, false);
    buffer += value;
    for (const frame of buffer.split('\n\n').slice(0, -1)) {
      if (!frame.startsWith('data: ')) continue;
      asked = JSON.parse(frame.slice(6)).machines.flatMap((machine) => machine.workspaces.flatMap((space) => space.agents)).find((agent) => agent.dialog?.question) ?? asked;
    }
    buffer = buffer.slice(buffer.lastIndexOf('\n\n') + 2);
  }
  // From the command to a waiting question the page can draw. Measured on this machine, this run.
  t.diagnostic(`a made-up question reached the page's stream ${Date.now() - began} ms after \`herdr-world demo\` was started`);
  assert.match(asked.dialog.question, /\?$/);
  assert.ok(Date.now() - began < 60000);
});
