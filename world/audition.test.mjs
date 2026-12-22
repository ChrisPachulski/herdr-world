// The audition page's own reckoning: how a take is played (as the hangar plays it), and what it
// says of a ship and of a take's measures. What its buttons do is bridge/audition.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WHAT, HOWS, playing, sentence, measuredLines, countLine } from './audition.js';
import { KINDS, ROUND, MARGIN, engineOf } from './sound.js';

test('a sound that runs on goes round the stretch the hangar plays, and one heard once is played once', () => {
  assert.deepEqual(playing('cabin').loop, { from: MARGIN, to: MARGIN + ROUND.cabin });
  assert.deepEqual(playing('engine').loop, { from: MARGIN, to: MARGIN + ROUND.engine });
  for (const kind of ['launch', 'jump', 'board']) assert.deepEqual(playing(kind), { loop: null, rate: 1, muffled: false });
  assert.deepEqual(Object.keys(WHAT).sort(), [...KINDS].sort());
});

test('an engine is heard at the speeds and through the muffling the hangar gives it', () => {
  assert.equal(playing('engine', 'flying').rate, engineOf('outbound').rate);
  assert.equal(playing('engine', 'winding', 0).rate, engineOf('winding', 0).rate);
  assert.ok(playing('engine', 'winding', 5.5).rate > playing('engine', 'winding', 0).rate, 'it runs up as it winds');
  assert.equal(playing('engine', 'winding', 4).rate, engineOf('lifting', 0).rate);
  assert.equal(playing('engine', 'charging', 2.4).rate, engineOf('charging', 2.4).rate);
  assert.deepEqual([playing('engine', 'berth').rate, playing('engine', 'berth').muffled], [0.7, true]);   // sound.js hear(): beside a docked ship
  assert.equal(playing('engine', 'aboard').muffled, true);
  assert.equal(playing('engine', 'no such way').rate, playing('engine', 'flying').rate);
  assert.equal(playing('cabin', 'berth').muffled, false, 'only an engine is heard these ways');
  const rates = HOWS.flatMap((how) => [0, 1, 3, 6].map((t) => how.at(t).rate));
  assert.ok(Math.min(...rates) >= 0.7 && Math.max(...rates) <= 1.35, 'within what the screening searches for a car\'s comb');
});

test('a ship is said in a sentence from what the foundry read of it', () => {
  assert.equal(sentence({ drive: 'bell', engines: [0.9, 0.9, 0.9], long: 25.77, way_in: 'door' }), 'Three rocket bells with exits of 0.90 m radius; 25.8 m long; boarded by a steel door.');
  assert.equal(sentence({ drive: 'burner', engines: [0.7], long: 19.7, way_in: 'canopy' }), 'One afterburning engine with exits of 0.70 m radius; 19.7 m long; boarded by a canopy.');
  assert.match(sentence({ drive: 'bell', engines: [1.14, 1.14, 0.665], long: 26.25, way_in: 'stair' }), /exits of 1\.14 and 0\.67 m/);
  assert.equal(sentence(undefined), '');
});

test('a take\'s measures are shown, and one over its limit is marked', () => {
  const limits = { seam: 2.5, car: 0.4 };
  const good = { measured: { lufs: -20.41, seconds: 5.55, seam_step: 0.4, seam_click: 0.9, even_db: 3.21, car: 0.17, nearest: 'tug/engine-2', nearest_db: 3.3, passes: true } };
  assert.deepEqual(measuredLines(good, limits).map((line) => line.text), ['-20.4 LUFS, 5.55 s', 'seam 0.90, swell 3.2 dB', 'car 0.17', 'nearest tug take 2 at 3.3 dB']);
  assert.ok(measuredLines(good, limits).every((line) => !line.over));
  const bad = { measured: { ...good.measured, seam_click: 3.1, car: 0.5, passes: false } };
  assert.deepEqual(measuredLines(bad, limits).filter((line) => line.over).map((line) => line.text), ['seam 3.10, swell 3.2 dB', 'car 0.50', 'fails the screening']);
  // A take too like another ship's is marked, by the limit of its kind.
  const near = { measured: { kind: 'jump', lufs: -17.5, seconds: 4.9, ends_db: -60, nearest: 'kestrel/jump-4', nearest_db: 1.82, passes: true } };
  assert.deepEqual(measuredLines(near, { apart: 3.1, others: 2 }).filter((line) => line.over).map((line) => line.text), ['nearest kestrel take 4 at 1.8 dB']);
  assert.ok(measuredLines({ measured: { ...near.measured, nearest_db: 2.3 } }, { apart: 3.1, others: 2 }).every((line) => !line.over));
  assert.ok(measuredLines({ measured: { ...near.measured, kind: 'engine', nearest_db: 2.3 } }, { apart: 3.1, others: 2 }).some((line) => line.over));
  assert.deepEqual(measuredLines({ measured: null }), [{ text: 'not screened: run build.py', over: true }]);
  assert.deepEqual(measuredLines({ measured: { lufs: -19.5, seconds: 2.9, ends_db: -60, passes: true } }).map((line) => line.text), ['-19.5 LUFS, 2.90 s']);
});

test('the count says how many are kept, how many have a sound and how many are silent', () => {
  assert.equal(countLine({ kept: 3, filled: 46, total: 60 }), '3 of 60 kept from the foundry \u00b7 46 have a sound \u00b7 14 silent');
});

test('no key keeps or bins: the page\'s only keys stop the sound and leave', () => {
  const source = readFileSync(new URL('./audition.js', import.meta.url), 'utf8');
  const keys = [...source.matchAll(/event\.code === '(\w+)'/g)].map((match) => match[1]);
  assert.deepEqual(keys.sort(), ['KeyH', 'KeyS']);
  assert.doesNotMatch(source, /accesskey/i);
  for (const action of ['keep', 'bin', 'back']) assert.match(source, new RegExp(`addEventListener\\('click', \\(\\) => choose\\(\\{ action: '${action}'`), `${action} is a button's click`);
});
