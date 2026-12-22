// The synthesiser of the original ships' sounds, and the screens a sound passes before the owner hears it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { KINDS, MARGIN, ROUND } from '../../sound.js';
import { CATALOG } from '../catalog.js';
import { RATE, TAU, chance, loudness, noise, silence } from './dsp.mjs';
import { ORIGINALS, factsOf, measuresOf } from './facts.mjs';
import { readSound, writeSound } from './file.mjs';
import { asked } from './make.mjs';
import { HEARD, LIMITS, WEIGHT, car, flown, likeness, loud, pairs, seam, spread, unlike } from './screens.mjs';
import { LOUD, SECONDS, combed, makeSound } from './sounds.mjs';
import { TAKES, VOICES } from './voices.mjs';

const THREE = ['twinhull', 'wasp', 'tug'];
const engines = new Map();
const engineOf = (id) => { if (!engines.has(id)) engines.set(id, makeSound(id, 'engine')); return engines.get(id); };
const both = (make, seconds) => { const x = silence(seconds); for (let i = 0; i < x.length; i += 1) x[i] = make(i / RATE, i); return [x, x.slice()]; };
const FFMPEG = spawnSync('ffmpeg', ['-version']).status === 0;

test('the originals are the first twelve ships, each with facts and a voice', () => {
  assert.deepEqual(ORIGINALS, CATALOG.slice(0, 12).map(({ id }) => id));
  assert.deepEqual(Object.keys(VOICES), ORIGINALS);
  for (const id of ORIGINALS) {
    const { mains, mass } = factsOf(id);
    assert.ok(mains.length >= 1 && mains.every(({ r }) => r > 0.1 && r < 3), `${id}'s engines`);
    assert.ok(mass > 1 && mass < 1000, `${id} is ${mass} t`);
  }
  assert.throws(() => factsOf('falcon'), /not one of the original designs/);
});

test('measures are read as Python would, and what is not a plain value is an error', () => {
  const m = measuresOf("A = 2  # two\nB, C = 3, A * -1.5\nD = {'r': (A + B) / 2, 'n': [1,\n  2]}\nE = D['r'] ** 2\nF = round(3)\nG = G\n");
  assert.equal(m('C'), -3);
  assert.deepEqual(m('D'), { r: 2.5, n: [1, 2] });
  assert.equal(m('E'), 6.25);
  for (const name of ['F', 'G', 'H']) assert.throws(() => m(name), /plain/);
});

test('every kind of sound is made at its length and loudness, and the same again', () => {
  for (const kind of KINDS) {
    const made = makeSound('wasp', kind);
    assert.equal(made.length, 2);
    const long = SECONDS[kind] + (ROUND[kind] ? 2 * MARGIN : 0);
    for (const side of made) {
      assert.ok(Math.abs(side.length / RATE - long) < 0.001, kind);
      assert.ok(side.every((v) => Math.abs(v) <= 0.83), `${kind} is a number everywhere and never clips`);
    }
    assert.ok(Math.abs(loudness(made) - LOUD[kind]) < 0.1, kind);
    assert.deepEqual(makeSound('wasp', kind)[0].subarray(0, 4000), made[0].subarray(0, 4000));
  }
  assert.throws(() => makeSound('wasp', 'horn'), /no kind/);
  assert.throws(() => makeSound('wasp', 'jump', 'z'), /no take/);
});

test('a ship with other engines sounds otherwise', () => {
  const facts = factsOf('tug');
  const small = { ...facts, mains: facts.mains.map(({ x, r }) => ({ x, r: r / 3 })) };
  assert.ok(unlike(likeness(engineOf('tug')), likeness(makeSound('tug', 'engine', 'a', { facts: small }))) > LIMITS.alike);
});

test('seams: the loops join, and one that does not is turned away', () => {
  for (const id of THREE) assert.ok(seam(engineOf(id), 'engine').ok, id);
  const cabin = makeSound('wasp', 'cabin');
  assert.ok(seam(cabin, 'cabin').ok);
  assert.ok(!seam(engineOf('wasp').map((x) => x.slice(0, -4000)), 'engine').ok, 'too short');
  const unjoined = [noise(engineOf('wasp')[0].length, chance('one')), noise(engineOf('wasp')[0].length, chance('two'))];
  assert.ok(!seam(unjoined, 'engine').ok, 'its spare ends are not the loop');
  // A hum that comes round out of step: smooth all through, with a click where it joins.
  assert.ok(seam(both((t) => 0.3 * Math.sin((TAU * 210 * t) / 5.25), 5.55), 'engine').ok);
  assert.ok(seam(both((t) => 0.3 * Math.sin((TAU * 210.5 * t) / 5.25), 5.55), 'engine').step > LIMITS.step);
});

test('loudness: a kind is as loud on every ship, and one half a unit off is turned away', () => {
  const heard = THREE.map((id) => loudness(engineOf(id)));
  assert.ok(spread(heard) < 0.2, String(heard));
  const at = (lufs) => engineOf('tug').map((x) => x.map((v) => v * 10 ** ((lufs - LOUD.engine) / 20)));
  assert.ok(loud(at(HEARD.engine), 'engine').ok);
  assert.ok(!loud(at(HEARD.engine - 0.7), 'engine').ok);
  assert.ok(!loud(at(HEARD.engine + 0.7), 'engine').ok);
});

test('no two of the twelve engines are alike, and one engine is like itself', () => {
  const like = Object.fromEntries(ORIGINALS.map((id) => [id, likeness(engineOf(id))]));
  const all = pairs(like);
  assert.equal(all.length, 66);
  assert.ok(all[0].unlike >= LIMITS.alike, `${all[0].one} and ${all[0].other} are ${all[0].unlike.toFixed(1)} apart`);
  const [left, right] = engineOf('tug');
  const half = left.length >> 1;
  assert.ok(unlike(likeness([left.slice(0, half), right.slice(0, half)]), likeness([left.slice(half), right.slice(half)])) < LIMITS.alike / 2);
  assert.ok(unlike(like.tug, likeness([left.map((v) => v / 2), right.map((v) => v / 2)])) < 0.1, 'how loud it is does not count');
});

test('a car is found: idling, revving and puffing; and wind, a tone and a chord are none', () => {
  // Firings a second, and a tone at each whole multiple of them.
  const motor = (rate) => { let turn = 0; return both((t) => { turn += rate(t) / RATE; let v = 0; for (let k = 1; k <= 24; k += 1) v += Math.sin(TAU * k * turn + k * k) / k ** 0.7; return v * 0.08; }, 3); };
  const hiss = chance('hiss');
  const cars = {
    idle: motor(() => 45),
    revving: motor((t) => 50 * 2 ** (t / 1.8)),
    puffs: both((t) => (hiss() * 2 - 1) * 0.3 * Math.exp(-((t * 70) % 1) * 5), 3),
  };
  for (const [name, sides] of Object.entries(cars)) assert.ok(car(sides).score > 0.7, `${name} ${car(sides).score.toFixed(2)}`);
  const air = chance('air');
  const others = {
    wind: both(() => (air() * 2 - 1) * 0.2, 3),
    tone: both((t) => 0.3 * Math.sin(TAU * 129 * t), 3),
    chord: both((t) => 0.1 * (Math.sin(TAU * 129 * t) + Math.sin(TAU * 1031 * t) + Math.sin(TAU * 1710 * t)), 3),
    silence: both(() => 0, 3),
  };
  for (const [name, sides] of Object.entries(others)) assert.ok(car(sides).score < 0.2, `${name} ${car(sides).score.toFixed(2)}`);
  for (const id of THREE) assert.ok(car(flown(engineOf(id))).ok, id);
  assert.ok(combed([200, 600, 1000, 1400]));
  assert.ok(!combed([200, 600, 1000]));
});

test('a file is of the kind the page plays, no heavier than the ones there are', { skip: !FFMPEG && 'ffmpeg is not installed' }, () => {
  const folder = mkdtempSync(join(tmpdir(), 'synth-'));
  try {
    const path = join(folder, 'wasp', 'engine.mp3');
    writeSound(path, engineOf('wasp'));
    assert.ok(statSync(path).size <= WEIGHT.engine);
    const back = readSound(path);
    assert.ok(back[0].length / RATE >= ROUND.engine + 2 * MARGIN);
    assert.ok(seam(back, 'engine').ok && loud(back, 'engine').ok);
    assert.ok(unlike(likeness(back), likeness(engineOf('wasp'))) < 1);
  } finally { rmSync(folder, { recursive: true }); }
});

test('the command makes what it is asked for, and nothing inside the repository', () => {
  assert.deepEqual(asked(['--out', '/elsewhere']), { ships: ORIGINALS, kinds: KINDS, takes: Object.keys(TAKES), out: '/elsewhere' });
  assert.deepEqual(asked(['tug,wasp', '--kinds', 'jump', '--takes', 'a,c', '--out', '/elsewhere']), { ships: ['tug', 'wasp'], kinds: ['jump'], takes: ['a', 'c'], out: '/elsewhere' });
  const here = new URL('../tug/sound', import.meta.url).pathname;
  assert.throws(() => asked(['--out', here]), /may not be in the repository/);
  assert.throws(() => asked([]), /--out/);
  assert.throws(() => asked(['falcon', '--out', '/elsewhere']), /not falcon/);
  assert.throws(() => asked(['--kinds', '--out', '/elsewhere']), /--kinds takes some of/);
});
