// The page the made sounds are heard on: what it serves, and that a choice is kept.
import test from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { audition } from './audition.mjs';

const JSONS = { 'content-type': 'application/json' };

test('takes are listed beside what the ship has, played, and kept or binned', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'audition-'));
  const choices = join(folder, 'choices.json');
  mkdirSync(join(folder, 'wasp'));
  const made = [];
  for (const kind of ['engine', 'jump']) for (const take of ['a', 'b']) {
    const file = `wasp/${kind}-${take}.mp3`;
    writeFileSync(join(folder, file), `${kind} ${take}`);
    made.push({ id: 'wasp', kind, take, file, ok: true });
  }
  writeFileSync(join(folder, 'made.json'), JSON.stringify(made));
  const server = audition({ takes: folder, choices });
  await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
  t.after(() => { server.close(); server.closeAllConnections(); rmSync(folder, { recursive: true }); });
  const at = `http://127.0.0.1:${server.address().port}`;
  const get = async (path) => fetch(at + path);
  const list = async () => (await get('/list')).json();
  const say = async (body, headers = JSONS) => (await fetch(`${at}/choose`, { method: 'POST', headers, body: JSON.stringify(body) })).status;

  const { ships, takes } = await list();
  assert.equal(takes.length, 4);
  assert.deepEqual(ships.map(({ id, slots }) => [id, slots.map(({ kind }) => kind)]), [['wasp', ['engine', 'jump']]]);
  const [engine] = ships[0].slots;
  assert.equal(engine.today, 'today/wasp/engine');
  assert.ok((await (await get('/today/wasp/engine')).arrayBuffer()).byteLength > 50_000);
  assert.equal(await (await get('/take/wasp/engine-b')).text(), 'engine b');
  for (const path of ['/take/wasp/engine-c', '/today/falcon/engine', '/take/wasp/..%2fmade', '/made.json']) assert.equal((await get(path)).status, 404, path);
  assert.match(await (await get('/')).text(), /Ship sounds to hear/);

  const [a, b] = engine.takes;
  assert.equal(await say({ name: a.name, sum: a.sum, verdict: 'keep', note: 'like this' }), 200);
  assert.equal(await say({ name: b.name, sum: b.sum, verdict: 'bin', note: '' }), 200);
  const kept = JSON.parse(readFileSync(choices, 'utf8'));
  assert.deepEqual(Object.entries(kept).map(([name, { verdict, note }]) => [name, verdict, note]), [['wasp/engine-a', 'keep', 'like this'], ['wasp/engine-b', 'bin', '']]);
  assert.deepEqual((await list()).ships[0].slots[0].takes.map(({ verdict }) => verdict), ['keep', 'bin']);
  assert.equal(await say({ name: b.name, sum: b.sum, verdict: null, note: '' }), 200);
  assert.ok(!('wasp/engine-b' in JSON.parse(readFileSync(choices, 'utf8'))), 'a choice can be taken back');

  // Nothing but a choice about a take that is there, from the page itself, is written.
  assert.equal(await say({ name: 'wasp/engine-z', sum: '', verdict: 'keep', note: '' }), 400);
  assert.equal(await say({ name: a.name, sum: a.sum, verdict: 'love', note: '' }), 400);
  assert.equal(await say({ name: a.name, sum: a.sum, verdict: 'bin', note: '' }, { 'content-type': 'text/plain' }), 415);
  const status = await new Promise((done) => { request(`${at}/list`, { headers: { host: 'elsewhere.example' } }, (answer) => { answer.resume(); done(answer.statusCode); }).end(); });
  assert.equal(status, 403);

  // A take made anew is not the one that was heard.
  writeFileSync(join(folder, 'wasp/engine-a.mp3'), 'another');
  assert.equal((await list()).ships[0].slots[0].takes[0].verdict, null);
  assert.equal(await say({ name: a.name, sum: a.sum, verdict: 'keep', note: '' }), 400);
  assert.ok(existsSync(choices));
});
