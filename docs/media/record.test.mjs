// The re-record command, without a browser: it knows every picture and film the README
// shows, and nothing else; it picks what it is asked for; and a wrong name is an error.
// Taking the pictures needs Chromium (CI takes the three session windows on every push).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SHOTS, wanted } from './record.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const script = fileURLToPath(new URL('./record.mjs', import.meta.url));
const run = (args) => new Promise((resolve) => execFile(process.execPath, [script, ...args], { cwd: root }, (error, stdout, stderr) => resolve({ code: error?.code ?? 0, stdout, stderr })));

test('it can take every picture and film the README shows, and takes no other', () => {
  const shown = [...new Set(readFileSync(new URL('../../README.md', import.meta.url), 'utf8').match(/docs\/media\/[a-z-]+\.(?:webp|avif)/g))].sort();
  const taken = SHOTS.map((shot) => `docs/media/${shot.name}.${shot.kind === 'film' ? 'avif' : 'webp'}`).sort();
  assert.deepEqual(taken, shown);
  assert.equal(new Set(SHOTS.map((shot) => shot.name)).size, SHOTS.length);
});

test('what is asked for is what is taken: all of it, the session windows, or the ones named', () => {
  assert.equal(wanted([]).shots.length, SHOTS.length);
  assert.deepEqual(wanted(['--stills']).shots.map((shot) => shot.name), ['session-permission', 'session-choices', 'session-working']);
  assert.ok(wanted(['--stills']).shots.every((shot) => shot.kind === 'window'));
  assert.deepEqual(wanted(['hangar', '--graphics', 'low', '--out', 'somewhere']).shots.map((shot) => shot.name), ['hangar']);
  assert.equal(wanted(['hangar', '--graphics', 'low', '--out', 'somewhere']).error, undefined);
  assert.match(wanted(['hangar', 'nonsense']).error, /no picture or film is called nonsense/);
});

test('--list names them without starting anything, and a wrong name is an error', async () => {
  const listed = await run(['--list']);
  assert.equal(listed.code, 0);
  assert.deepEqual(listed.stdout.trim().split('\n').map((line) => line.split(' ')[0]), SHOTS.map((shot) => shot.name));
  const wrong = await run(['nonsense']);
  assert.equal(wrong.code, 2);
  assert.match(wrong.stderr, /no picture or film is called nonsense/);
});
