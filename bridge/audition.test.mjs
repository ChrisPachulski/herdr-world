// The audition: keeping a take is the one thing that puts a foundry sound into a ship's folder
// and into SOUNDS, it can be undone, and a guest ship is never touched. Every change is made in
// a scratch copy of the few files it needs; the repository's own sounds are only read.
//
//   node --test bridge/
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ORIGINALS, KINDS, TAKES, soundsOf, withSound, state, keep, bin, back, act } from './audition.mjs';
import { server } from './server.mjs';
import { CATALOG } from '../world/ships/catalog.js';
import { SOUNDS, KINDS as PLAYED } from '../world/sound.js';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = readFileSync(path.join(repo, 'world', 'sound.js'), 'utf8');
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

// A scratch world: sound.js as it stands, two made-up takes for each of two of the Mule's sounds,
// a sound the Mule "has" for its cabin and none for its launch. The bytes are stand-ins, not sound.
function scratch() {
  const root = mkdtempSync(path.join(tmpdir(), 'herdr-world-audition-'));
  mkdirSync(path.join(root, 'world', 'ships', 'mule', 'sound'), { recursive: true });
  writeFileSync(path.join(root, 'world', 'sound.js'), withSound(withSound(source, 'mule', 'cabin', true), 'mule', 'launch', false));
  writeFileSync(path.join(root, 'world', 'ships', 'mule', 'sound', 'cabin.mp3'), 'the cabin the mule had');
  const takes = [];
  for (const kind of ['cabin', 'launch']) {
    for (const take of [1, 2]) {
      const file = `takes/mule/${kind}-${take}.mp3`;
      const bytes = Buffer.from(`made-up take ${take} of the mule's ${kind}`);
      mkdirSync(path.dirname(path.join(root, 'world', 'ships', 'sound', file)), { recursive: true });
      writeFileSync(path.join(root, 'world', 'ships', 'sound', file), bytes);
      takes.push({ ship: 'mule', kind, take, reading: take === 1 ? 'as measured' : 'heavier', file, bytes: bytes.length, sha256: sha(bytes) });
    }
  }
  writeFileSync(path.join(root, 'world', 'ships', 'sound', 'takes.json'), JSON.stringify({ readings: ['as measured', 'heavier'], takes }));
  writeFileSync(path.join(root, 'world', 'ships', 'sound', 'screen.json'), JSON.stringify({ limits: { seam: 2.5 }, takes: [{ ...takes[0], lufs: -23.4, seconds: 9.3, passes: true }, { ...takes[1], sha256: 'of an older file', lufs: -23.4, seconds: 9.3 }] }));
  const read = (...parts) => readFileSync(path.join(root, 'world', ...parts));
  const text = (...parts) => read(...parts).toString();
  return { root, read, text, done: () => rmSync(root, { recursive: true, force: true }) };
}

test('the audition is of the twelve original ships and the five sounds the world plays', () => {
  assert.deepEqual(ORIGINALS, CATALOG.slice(0, 12).map((ship) => ship.id));
  assert.ok(CATALOG.slice(12).every((ship) => ship.after && !ORIGINALS.includes(ship.id)), 'every other ship is a guest');
  assert.deepEqual(KINDS, PLAYED);
  assert.equal(TAKES, 4);
});

test('SOUNDS is read from the file\'s text as the page reads it, and one kind is named or unnamed with nothing else changed', () => {
  for (const [ship, kinds] of Object.entries(SOUNDS)) assert.deepEqual(soundsOf(source, ship), kinds, ship);
  const named = SOUNDS.wasp.includes('cabin');   // whichever it is today, the other way and back
  const other = withSound(source, 'wasp', 'cabin', !named);
  assert.deepEqual(soundsOf(other, 'wasp'), KINDS.filter((kind) => (kind === 'cabin' ? !named : SOUNDS.wasp.includes(kind))), 'in the order SOUNDS keeps');
  assert.equal(withSound(other, 'wasp', 'cabin', named), source, 'and back again, to the letter');
  assert.equal(withSound(source, 'kestrel', 'engine', true), source, 'naming what is named changes nothing');
  const changed = other.split('\n').filter((line, i) => line !== source.split('\n')[i]);
  assert.equal(changed.length, 1, 'one line of the file');
  assert.match(changed[0], /^ {2}wasp: \[/);
  assert.throws(() => withSound(source, 'nosuchship', 'cabin', true));
});

test('keeping a take in a silent slot writes the file and names it; putting back makes it silent again', () => {
  const made = scratch();
  try {
    const before = made.text('sound.js');
    assert.deepEqual(keep(made.root, { ship: 'mule', kind: 'launch', take: 2 }), { status: 200, payload: { ship: 'mule', kind: 'launch', kept: 2 } });
    assert.equal(made.text('ships', 'mule', 'sound', 'launch.mp3'), 'made-up take 2 of the mule\'s launch');
    assert.ok(soundsOf(made.text('sound.js'), 'mule').includes('launch'));
    assert.deepEqual(JSON.parse(made.text('ships', 'sound', 'audition.json')).choices['mule/launch'], { kept: 2, binned: [], was: 'silent' });
    const slot = state(made.root).slots.find((one) => one.ship === 'mule' && one.kind === 'launch');
    assert.equal(slot.present, true);
    assert.equal(slot.foundry, true);
    assert.deepEqual(slot.takes.map((take) => [take.take, take.choice, take.playing]), [[1, null, false], [2, 'kept', true]]);
    assert.equal(back(made.root, { ship: 'mule', kind: 'launch' }).status, 200);
    assert.equal(existsSync(path.join(made.root, 'world', 'ships', 'mule', 'sound', 'launch.mp3')), false);
    assert.equal(made.text('sound.js'), before, 'SOUNDS is as it was, to the letter');
    assert.equal(back(made.root, { ship: 'mule', kind: 'launch' }).status, 409, 'nothing more to put back');
  } finally {
    made.done();
  }
});

test('keeping a take over a sound puts the sound by, and it comes back whichever take was kept last', () => {
  const made = scratch();
  try {
    assert.equal(keep(made.root, { ship: 'mule', kind: 'cabin', take: 1 }).status, 200);
    assert.equal(made.text('ships', 'mule', 'sound', 'cabin.mp3'), 'made-up take 1 of the mule\'s cabin');
    assert.equal(made.text('ships', 'sound', 'was', 'mule', 'cabin.mp3'), 'the cabin the mule had');
    assert.equal(keep(made.root, { ship: 'mule', kind: 'cabin', take: 2 }).status, 200);
    assert.equal(made.text('ships', 'sound', 'was', 'mule', 'cabin.mp3'), 'the cabin the mule had', 'not the first take');
    assert.deepEqual(JSON.parse(made.text('ships', 'sound', 'audition.json')).choices['mule/cabin'], { kept: 2, binned: [], was: 'sound' });
    assert.equal(back(made.root, { ship: 'mule', kind: 'cabin' }).status, 200);
    assert.equal(made.text('ships', 'mule', 'sound', 'cabin.mp3'), 'the cabin the mule had');
    assert.ok(soundsOf(made.text('sound.js'), 'mule').includes('cabin'), 'still named: it has its sound');
    assert.equal(state(made.root).slots.find((one) => one.ship === 'mule' && one.kind === 'cabin').foundry, false);
  } finally {
    made.done();
  }
});

test('binning marks a take; binning the kept take takes it out of the world first; keeping a binned take un-bins it', () => {
  const made = scratch();
  try {
    assert.equal(bin(made.root, { ship: 'mule', kind: 'launch', take: 1 }).status, 200);
    assert.deepEqual(JSON.parse(made.text('ships', 'sound', 'audition.json')).choices['mule/launch'], { kept: null, binned: [1], was: null });
    assert.equal(existsSync(path.join(made.root, 'world', 'ships', 'mule', 'sound', 'launch.mp3')), false, 'binning puts nothing in the world');
    assert.equal(keep(made.root, { ship: 'mule', kind: 'launch', take: 1 }).status, 200);
    assert.deepEqual(JSON.parse(made.text('ships', 'sound', 'audition.json')).choices['mule/launch'], { kept: 1, binned: [], was: 'silent' });
    assert.equal(bin(made.root, { ship: 'mule', kind: 'launch', take: 1 }).status, 200);
    assert.equal(existsSync(path.join(made.root, 'world', 'ships', 'mule', 'sound', 'launch.mp3')), false);
    assert.equal(soundsOf(made.text('sound.js'), 'mule').includes('launch'), false);
    assert.deepEqual(state(made.root).slots.find((one) => one.ship === 'mule' && one.kind === 'launch').takes.map((take) => take.choice), ['binned', null]);
  } finally {
    made.done();
  }
});

test('nothing is kept that is not a listed take of an original ship, and a refusal changes nothing', () => {
  const made = scratch();
  try {
    const before = made.text('sound.js');
    const refused = (body, status) => assert.equal(act(made.root, body).status, status, JSON.stringify(body));
    refused({ action: 'keep', ship: 'falcon', kind: 'engine', take: 1 }, 400);            // a guest ship keeps the sounds it has
    refused({ action: 'bin', ship: 'tardis', kind: 'launch', take: 1 }, 400);
    refused({ action: 'back', ship: 'enterprise', kind: 'engine' }, 400);
    refused({ action: 'keep', ship: '../mule', kind: 'cabin', take: 1 }, 400);
    refused({ action: 'keep', ship: 'mule', kind: '../../sound', take: 1 }, 400);
    refused({ action: 'keep', ship: 'mule', kind: 'horn', take: 1 }, 400);
    refused({ action: 'keep', ship: 'mule', kind: 'cabin', take: 5 }, 400);
    refused({ action: 'keep', ship: 'mule', kind: 'cabin', take: '1' }, 400);
    refused({ action: 'keep', ship: 'mule', kind: 'engine', take: 1 }, 404);               // not made
    refused({ action: 'approve', ship: 'mule', kind: 'cabin', take: 1 }, 400);
    refused({ ship: 'mule', kind: 'cabin', take: 1 }, 400);
    writeFileSync(path.join(made.root, 'world', 'ships', 'sound', 'takes', 'mule', 'cabin-1.mp3'), 'something else under the same name');
    refused({ action: 'keep', ship: 'mule', kind: 'cabin', take: 1 }, 409);                // not the file the foundry listed
    assert.equal(made.text('sound.js'), before);
    assert.equal(made.text('ships', 'mule', 'sound', 'cabin.mp3'), 'the cabin the mule had');
    assert.equal(existsSync(path.join(made.root, 'world', 'ships', 'sound', 'audition.json')), false);
  } finally {
    made.done();
  }
});

test('the page is told what was measured only of the very file it will play', () => {
  const made = scratch();
  try {
    const all = state(made.root);
    assert.equal(all.total, 60);
    assert.equal(all.kept, 0);
    const cabin = all.slots.find((one) => one.ship === 'mule' && one.kind === 'cabin');
    assert.equal(cabin.present, true);
    assert.equal(cabin.url, '/world/ships/mule/sound/cabin.mp3');
    assert.equal(cabin.takes[0].url, '/world/ships/sound/takes/mule/cabin-1.mp3');
    assert.equal(cabin.takes[0].measured.lufs, -23.4);
    assert.equal(cabin.takes[1].measured, null, 'screened as another file: no measures');
    assert.equal(all.slots.find((one) => one.ship === 'mule' && one.kind === 'launch').present, false);
    assert.deepEqual(all.slots.find((one) => one.ship === 'wasp' && one.kind === 'engine').takes, [], 'no takes made: none offered');
  } finally {
    made.done();
  }
});

// ---- over the bridge ----

function ask(port, pathname, { method = 'GET', headers = {}, body = null } = {}) {
  const host = `127.0.0.1:${process.env.PORT || 4180}`;
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: pathname, method, headers: { host, connection: 'close', ...headers } }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => (text += chunk));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: text }));
    });
    req.on('error', reject);
    req.end(body);
  });
}

test('the bridge gives the audition page with its token, answers only its holder, and refuses a guest ship end to end', async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const origin = `http://127.0.0.1:${process.env.PORT || 4180}`;
  try {
    const page = await ask(port, '/audition');
    assert.equal(page.status, 200);
    assert.equal(page.headers['x-frame-options'], 'DENY');
    assert.equal(page.headers['cache-control'], 'no-store');
    const token = page.body.match(/herdr-world-token" content="([0-9a-f]{48})"/)?.[1];
    assert.ok(token, 'the page carries the token');
    assert.match(page.body, /<script type="module" src="\/world\/audition\.js">/);
    assert.equal((await ask(port, '/api/audition')).status, 403, 'no token, no answer');
    const told = await ask(port, '/api/audition', { headers: { 'x-herdr-world': token } });
    assert.equal(told.status, 200);
    assert.equal(JSON.parse(told.body).total, 60);
    const post = (headers, body) => ask(port, '/api/audition', { method: 'POST', headers, body: JSON.stringify(body) });
    const guest = { action: 'keep', ship: 'falcon', kind: 'engine', take: 1 };
    assert.equal((await post({ 'content-type': 'application/json', origin }, guest)).status, 403, 'no token');
    assert.equal((await post({ 'content-type': 'application/json', 'x-herdr-world': token, origin: 'http://evil.example' }, guest)).status, 403, 'another site');
    assert.equal((await post({ 'content-type': 'text/plain', 'x-herdr-world': token, origin }, guest)).status, 403, 'a form');
    const refused = await post({ 'content-type': 'application/json', 'x-herdr-world': token, origin }, guest);
    assert.equal(refused.status, 400);
    assert.match(JSON.parse(refused.body).error, /guest ship keeps the sounds it has/);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});
