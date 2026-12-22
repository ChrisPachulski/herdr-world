// The herdr-world command and the Herdr plugin that runs it: what the manifest names is there, and
// the plugin asks only the Herdr it runs in, for its own pane. No browser and no real Herdr.
//
//   node --test tests/command.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fixture } from './fixture.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const COMMAND = join(root, 'bin/herdr-world.mjs');
const pack = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const manifest = readFileSync(join(root, 'herdr-plugin.toml'), 'utf8');

const scratch = (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'world-command-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  return folder;
};
// A command that writes down what it was given and does nothing.
const standIn = (folder, name) => {
  const file = join(folder, name);
  writeFileSync(file, '#!/bin/sh\nfor word in "$@"; do echo "$word" >> "' + join(folder, 'asked') + '"; done\n', { mode: 0o755 });
  return file;
};
const asked = (folder) => (existsSync(join(folder, 'asked')) ? readFileSync(join(folder, 'asked'), 'utf8').trim().split('\n') : []);
const run = (args, env = {}, file = COMMAND) => spawnSync(process.execPath, [file, ...args], { encoding: 'utf8', env: { ...process.env, ...env } });

test('the package has no dependencies, and its command runs through the link npm makes', (t) => {
  for (const kind of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) assert.equal(pack[kind], undefined, kind);
  const link = join(scratch(t), 'herdr-world');
  symlinkSync(join(root, pack.bin['herdr-world']), link);
  assert.equal(run(['--version'], {}, link).stdout, 'herdr-world ' + pack.version + '\n');
});

test('the plugin manifest has what Herdr requires, and every command in it is one herdr-world knows', () => {
  for (const key of ['id', 'name', 'version', 'min_herdr_version']) assert.match(manifest, new RegExp('^' + key + ' = "[^"]+"$', 'm'), key);
  assert.ok(manifest.includes('version = "' + pack.version + '"'), 'the plugin and the package are one version');
  const commands = [...manifest.matchAll(/^command = (\[.*\])$/gm)].map(([, words]) => JSON.parse(words));
  assert.equal(commands.length, 4);
  const panes = manifest.split('[[panes]]').slice(1).map((part) => part.match(/^id = "([^"]+)"/m)[1]);
  for (const [node, file, word, entry] of commands) {
    assert.equal(node, 'node');
    assert.ok(existsSync(join(root, file)), file);
    if (word === 'plugin') assert.ok(panes.includes(entry), 'no pane ' + entry);
    else assert.ok(['start', 'demo'].includes(word), word);
  }
});

test('an action of the plugin opens its own pane in the Herdr it runs in, and nothing else', (t) => {
  const folder = scratch(t);
  const env = { HERDR_BIN_PATH: standIn(folder, 'herdr'), HERDR_PLUGIN_ID: 'herdr-world' };
  assert.equal(run(['plugin', 'hangar'], env).status, 0);
  assert.deepEqual(asked(folder), ['plugin', 'pane', 'open', '--plugin', 'herdr-world', '--entrypoint', 'hangar']);
  const refused = run(['plugin', 'nosuch'], env);
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /no pane nosuch/);
  assert.equal(asked(folder).length, 7, 'a pane it does not have is not asked for');
});

test('start --open only opens the page where a bridge is running already', async (t) => {
  const running = await fixture(t);
  const folder = scratch(t);
  standIn(folder, 'open');
  standIn(folder, 'xdg-open');
  const port = new URL(running.base).port;
  const child = spawn(process.execPath, [COMMAND, 'start', '--open', '--port', port], { env: { ...process.env, PATH: folder + ':' + process.env.PATH }, stdio: ['ignore', 'pipe', 'inherit'] });
  let said = '';
  child.stdout.on('data', (chunk) => { said += chunk; });
  assert.equal(await new Promise((resolve) => child.on('close', resolve)), 0);
  assert.match(said, /running already/);
  for (let i = 0; i < 50 && !asked(folder).length; i += 1) await new Promise((resolve) => setTimeout(resolve, 100));
  assert.deepEqual(asked(folder), ['http://127.0.0.1:' + port]);
});
