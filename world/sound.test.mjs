// The ships' sounds: what is to be heard for what is so now, and that every ship has its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { CATALOG } from './ships/catalog.js';
import { LEVELS, DEFAULT, KINDS, SOUNDS, ROUND, MARGIN, NEAR, has, levelFrom, placed, engineOf, hear, cues } from './sound.js';

// The rules below are checked as if every ship had all five sounds; SOUNDS says which ones exist.
const ALL = Object.fromEntries(['falcon', 'mule', 'tardis'].map((id) => [id, KINDS]));
const EYE = { x: 0, y: 2, z: 0 };
const RIGHT = { x: 1, y: 0, z: 0 };
const still = { eye: EYE, right: RIGHT, aboard: null, orbit: false, leaving: false, flights: [], beside: null, reading: false };
const falcon = { id: 'falcon', key: 'studio:falcon', outside: false };
const flying = (state, more = {}) => ({ key: 'studio:falcon', id: 'falcon', state, t: 1, at: { x: 20, y: 5, z: 0 }, fades: false, ...more });

// The length of a constant-rate mp3 as its frames add up, in seconds.
function secondsOf(bytes) {
  const RATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
  let at = bytes.toString('latin1', 0, 3) === 'ID3' ? 10 + ((bytes[6] << 21) | (bytes[7] << 14) | (bytes[8] << 7) | bytes[9]) : 0;
  let frames = 0;
  while (at + 4 <= bytes.length && bytes[at] === 0xff && (bytes[at + 1] & 0xfe) === 0xfa) {
    assert.equal((bytes[at + 2] >> 2) & 3, 0, '44.1 kHz');
    at += Math.floor((144000 * RATES[bytes[at + 2] >> 4]) / 44100) + ((bytes[at + 2] >> 1) & 1);
    frames += 1;
  }
  return (frames * 1152) / 44100;
}

test('every ship but the TARDIS has an engine', () => {
  for (const { id } of CATALOG) assert.equal(has(id, 'engine'), id !== 'tardis', id);
});

test('every sound SOUNDS names is there, its own, of a length it can be played at, and no file is there unnamed', () => {
  const ids = new Set(CATALOG.map(({ id }) => id));
  const seen = new Map();
  let heaviest = 0;
  for (const [id, kinds] of Object.entries(SOUNDS)) {
    assert.ok(ids.has(id), `${id} is not a ship`);
    let weight = 0;
    for (const kind of kinds) {
      assert.ok(KINDS.includes(kind), `${id}/${kind} is not a kind of sound`);
      const bytes = readFileSync(new URL(`./ships/${id}/sound/${kind}.mp3`, import.meta.url));
      const sum = createHash('sha256').update(bytes).digest('hex');
      assert.equal(seen.get(sum), undefined, `${id}/${kind} is ${seen.get(sum)}`);
      seen.set(sum, `${id}/${kind}`);
      weight += bytes.length;
      const long = secondsOf(bytes);
      if (ROUND[kind]) assert.ok(long >= ROUND[kind] + 2 * MARGIN, `${id}/${kind} is ${long.toFixed(2)} s, too short to run on`);
      else assert.ok(long > 0.4 && long < 10, `${id}/${kind} is ${long.toFixed(2)} s`);
    }
    heaviest = Math.max(heaviest, weight);
  }
  for (const { id } of CATALOG) {
    const folder = new URL(`./ships/${id}/sound/`, import.meta.url);
    const there = existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith('.mp3')) : [];
    for (const name of there) assert.ok(has(id, name.replace('.mp3', '')), `${id}/sound/${name} is not in SOUNDS`);
  }
  assert.ok(heaviest < 520_000, `the heaviest ship's sounds are ${heaviest} bytes`);
});

test('a ship or kind not in SOUNDS is never asked for', () => {
  assert.equal(hear({ ...still, beside: { id: 'tardis', at: EYE, off: 1 } }).engine, null);
  assert.deepEqual(cues(still, { ...still, aboard: { id: 'twinhull', key: 'a:twinhull', outside: false } }).map((cue) => cue.kind), SOUNDS.twinhull.includes('board') ? ['board'] : []);
  assert.equal(hear({ ...still, beside: { id: 'falcon', at: EYE, off: 1 } }).engine.id, 'falcon');
});

test('the query wins for the visit, then the kept level, then off', () => {
  assert.equal(DEFAULT, 'off');
  for (const level of LEVELS) assert.equal(levelFrom(level, ''), level);
  assert.equal(levelFrom('full', '?sound=off'), 'off');
  assert.equal(levelFrom('loud', '?sound=louder'), 'off');
  assert.equal(levelFrom(null, undefined), 'off');
});

test('on the deck a docked ship is heard only close by, louder the nearer, and nothing else is', () => {
  assert.deepEqual(hear(still, ALL), { cabin: null, engine: null });
  const by = (off) => hear({ ...still, beside: { id: 'mule', at: { x: 5, y: 2, z: 0 }, off } }, ALL).engine;
  assert.equal(by(NEAR), null);
  assert.equal(by(2).id, 'mule');
  assert.ok(by(2).gain > by(8).gain && by(2).gain < 0.2);
});

test('aboard, the ship\'s cabin is heard and no ship on a berth; out of it, the cabin is not', () => {
  const inside = hear({ ...still, aboard: falcon, beside: { id: 'mule', at: EYE, off: 0 } }, ALL);
  assert.equal(inside.cabin.id, 'falcon');
  assert.equal(inside.engine, null);
  assert.equal(hear({ ...still, aboard: { ...falcon, outside: true } }, ALL).cabin, null);
  assert.ok(hear({ ...still, aboard: falcon, reading: true }, ALL).cabin.gain < inside.cabin.gain / 2, 'it drops back while a session is read');
});

test('a ship in flight is heard from where it is, and through the hull by whoever is aboard', () => {
  const near = hear({ ...still, flights: [flying('outbound')] }, ALL).engine;
  const far = hear({ ...still, flights: [flying('outbound', { at: { x: -80, y: 5, z: 0 } })] }, ALL).engine;
  assert.ok(near.gain > far.gain * 2, 'a ship 80 m off is under half as loud as one 20 m off');
  assert.ok(near.pan > 0 && far.pan < 0);
  assert.equal(near.muffled, false);
  const own = hear({ ...still, aboard: falcon, flights: [flying('outbound')] }, ALL).engine;
  assert.equal(own.muffled, true);
  assert.equal(own.pan, 0);
  assert.equal(hear({ ...still, flights: [flying('winding', { fades: true })] }, ALL).engine, null, 'a ship that fades has no engine');
  assert.equal(hear({ ...still, aboard: falcon, orbit: true }, ALL).engine.id, 'falcon');
});

test('an engine comes up as the ship winds up and dies as it settles, without a step between parts', () => {
  assert.equal(engineOf('docked').gain, 0);
  assert.equal(engineOf('winding', 0).gain, 0);
  assert.equal(engineOf('winding', 4).gain, engineOf('lifting', 0).gain);
  assert.ok(Math.abs(engineOf('lifting', 1.5).gain - engineOf('outbound').gain) < 1e-9);
  assert.ok(engineOf('landing', 6).gain < engineOf('landing', 0).gain / 2);
});

test('the way in and out, the launch and the jump are each heard once, as they happen', () => {
  const kinds = (was, now) => cues(was, now, ALL).map((cue) => `${cue.id}/${cue.kind}`);
  const aboard = { ...still, aboard: falcon };
  assert.deepEqual(kinds(still, aboard), ['falcon/board']);
  assert.deepEqual(kinds(aboard, aboard), []);
  assert.deepEqual(kinds(aboard, still), ['falcon/board']);
  const winding = { ...aboard, flights: [flying('winding')] };
  assert.deepEqual(kinds(aboard, winding), ['falcon/launch']);
  assert.deepEqual(kinds(winding, { ...winding, flights: [flying('winding', { t: 2 })] }), []);
  assert.deepEqual(kinds(winding, { ...aboard, flights: [flying('jumping')] }), ['falcon/jump']);
  assert.deepEqual(kinds(aboard, { ...aboard, leaving: true }), ['falcon/jump']);
  assert.deepEqual(kinds({ ...aboard, leaving: true }, { ...aboard, leaving: true }), []);
  assert.deepEqual(kinds(null, still), []);
});

test('a ship that fades comes home to the sound it left with', () => {
  const box = { key: 'a:tardis', id: 'tardis', t: 0, at: EYE, fades: true };
  assert.deepEqual(cues(still, { ...still, flights: [{ ...box, state: 'arriving' }] }, ALL).map((cue) => cue.kind), ['launch']);
});

test('a sound straight ahead is in the middle, and one beside the eye is not flung wholly to one ear', () => {
  assert.equal(placed({ x: 0, y: 2, z: -30 }, EYE, RIGHT).pan, 0);
  assert.equal(placed({ x: 30, y: 2, z: 0 }, EYE, RIGHT).pan, 0.8);
  assert.equal(placed(EYE, EYE, RIGHT).gain, 1);
});

test('the water closes over the ship\'s sounds, laps beside one and is heard as one moves', async () => {
  const { soaked } = await import('./sound.js');
  const told = { how: 'dry', under: false, near: 1, vx: 0, vy: 0, vz: 0 };
  assert.deepEqual(soaked(null), { shut: 20000, lap: 0, hum: 0, wash: 0 });
  assert.ok(soaked(told).lap > 0 && soaked({ ...told, near: 0 }).lap === 0);
  const under = soaked({ ...told, how: 'swim', under: true, vx: 2.7 });
  assert.ok(under.shut < 600 && under.hum > 0 && under.lap === 0 && under.wash > soaked({ ...told, how: 'swim', vx: 2.7 }).wash);
  assert.equal(soaked({ ...told, how: 'swim', under: true }).wash, 0);
});
