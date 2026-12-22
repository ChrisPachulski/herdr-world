// The sound foundry's takes as they lie on disk: four of each of the five sounds of each of the
// twelve original ships, each the file the foundry listed and the screening measured, each
// passing its own checks of that screening, none heavier than today's sounds, and none in the world unless the
// owner kept it on the audition page. Needs neither python nor ffmpeg: it reads the files and
// the two lists the foundry wrote (takes.json, screen.json).
//
//   node --test world/ships/sound/foundry.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { CATALOG } from '../catalog.js';
import { KINDS, ROUND, MARGIN, SOUNDS } from '../../sound.js';

const here = new URL('./', import.meta.url);
const json = (name) => JSON.parse(readFileSync(new URL(name, here), 'utf8'));
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const ORIGINALS = CATALOG.filter((ship) => !ship.after).map((ship) => ship.id);
const manifest = json('takes.json');
const screened = json('screen.json');
const slot = (take) => `${take.ship}/${take.kind}`;

// The length of a constant-rate mp3 as its frames add up, in seconds (as world/sound.test.mjs reads one).
function secondsOf(bytes) {
  const RATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
  let at = bytes.toString('latin1', 0, 3) === 'ID3' ? 10 + ((bytes[6] << 21) | (bytes[7] << 14) | (bytes[8] << 7) | bytes[9]) : 0;
  let frames = 0;
  while (at + 4 <= bytes.length && bytes[at] === 0xff && (bytes[at + 1] & 0xfe) === 0xfa) {
    assert.equal((bytes[at + 2] >> 2) & 3, 0, '44.1 kHz');
    at += Math.floor((144000 * RATES[bytes[at + 2] >> 4]) / 44100) + ((bytes[at + 2] >> 1) & 1);
    frames += 1;
  }
  assert.equal(at, bytes.length, 'frames to the last byte');
  return (frames * 1152) / 44100;
}

test('there are four takes of each of the five sounds of each original ship, and of no other ship', () => {
  assert.equal(ORIGINALS.length, 12);
  assert.equal(manifest.readings.length, 4);
  const want = ORIGINALS.flatMap((ship) => KINDS.flatMap((kind) => [1, 2, 3, 4].map((take) => `${ship}/${kind}-${take}`)));
  assert.deepEqual(manifest.takes.map((take) => `${slot(take)}-${take.take}`).sort(), want.sort());
  assert.deepEqual(readdirSync(new URL('takes/', here)).filter((name) => !name.startsWith('.')).sort(), [...ORIGINALS].sort(), 'a folder for each original and no guest');
  for (const ship of ORIGINALS) {
    const files = readdirSync(new URL(`takes/${ship}/`, here)).sort();
    assert.deepEqual(files, KINDS.flatMap((kind) => [1, 2, 3, 4].map((take) => `${kind}-${take}.mp3`)).sort(), ship);
  }
});

test('each take is the file the foundry listed, plays as world/sound.js needs, and weighs no more than today\'s', () => {
  const seen = new Map();
  for (const take of manifest.takes) {
    const bytes = readFileSync(new URL(take.file, here));
    assert.equal(sha(bytes), take.sha256, take.file);
    assert.equal(bytes.length, take.bytes, take.file);
    assert.equal(seen.get(take.sha256), undefined, `${take.file} is ${seen.get(take.sha256)}`);
    seen.set(take.sha256, take.file);
    assert.ok(bytes.length <= manifest.heaviest_bytes[take.kind], `${take.file} weighs ${bytes.length} bytes, over today's ${manifest.heaviest_bytes[take.kind]}`);
    const long = secondsOf(bytes);
    if (ROUND[take.kind]) assert.ok(long >= ROUND[take.kind] + 2 * MARGIN, `${take.file} is ${long.toFixed(2)} s, too short to run on`);
    else assert.ok(long > 0.4 && long < 10, `${take.file} is ${long.toFixed(2)} s`);
    assert.equal(take.reading, manifest.readings[take.take - 1], take.file);
  }
  // A ship that kept its heaviest take of every sound would still be under the weight a ship's sounds may have.
  for (const ship of ORIGINALS) {
    const heaviest = KINDS.reduce((sum, kind) => sum + Math.max(...manifest.takes.filter((take) => take.ship === ship && take.kind === kind).map((take) => take.bytes)), 0);
    assert.ok(heaviest < 520_000, `${ship}: ${heaviest} bytes`);
  }
});

test('the screening is of these very files, and every one passes its own checks', () => {
  // Nothing is over a limit but, at most, two ships' sounds too alike (never two engines): that is
  // said in screen.json, the audition page marks both takes, and the README names the pair.
  for (const [name, wrong] of Object.entries(screened.failed)) assert.match(name, /^(cabin|launch|jump|board) apart$/, `${name}: ${wrong}`);
  assert.equal(screened.takes.length, manifest.takes.length);
  const listed = new Map(manifest.takes.map((take) => [take.file, take.sha256]));
  for (const take of screened.takes) {
    assert.equal(take.sha256, listed.get(take.file), `${take.file} was screened as another file: run build.py`);
    assert.equal(take.passes, true, take.file);
    assert.ok(Math.abs(take.lufs - manifest.target_lufs[take.kind]) <= screened.limits.loudness, `${take.file} at ${take.lufs} LUFS`);
    assert.ok(take.peak_db <= screened.limits.peak, `${take.file} peaks at ${take.peak_db}`);
    if (ROUND[take.kind]) {
      assert.ok(Math.max(take.seam_step, take.seam_click) <= screened.limits.seam, `${take.file} joins at ${take.seam_step}, ${take.seam_click}`);
      assert.ok(take.even_db <= screened.limits.even[take.kind], `${take.file} swells ${take.even_db} dB`);
    } else {
      assert.ok(take.ends_db <= screened.limits.ends, `${take.file} starts or ends at ${take.ends_db} dB`);
    }
    if (take.kind === 'engine') assert.ok(take.car <= screened.limits.car, `${take.file} scores ${take.car} as a car`);
  }
});

test('the fleet is even, no two ships are alike, nothing is a car, and the detector knows a car', () => {
  const { summary, limits } = screened;
  assert.equal(summary.takes, 240);
  assert.equal(summary.passing, 240);
  for (const [kind, spread] of Object.entries(summary.loudness_spread_lu)) assert.ok(spread <= 1, `${kind} takes are ${spread} LU apart`);
  assert.ok(summary.closest_ships_db.engine.db >= limits.apart, `two engines are ${summary.closest_ships_db.engine.db} dB apart`);
  for (const kind of KINDS.filter((one) => one !== 'engine')) {
    const closest = summary.closest_ships_db[kind];
    assert.equal(closest.db < limits.others, `${kind} apart` in screened.failed, `two ${kind} sounds are ${closest.db} dB apart and the screening does not say so truly`);
    assert.ok(closest.db >= 1.5, `two ${kind} sounds are ${closest.db} dB apart: no further than two takes of one slot`);
  }
  assert.ok(summary.closest_takes_in_a_slot_db >= limits.choice, 'four takes are four choices');
  assert.ok(summary.car_highest <= limits.car);
  assert.ok(summary.car_reference >= 0.75, 'the reference cars are found');
  assert.ok(summary.car_reference - summary.car_highest >= 0.4, 'and stand well clear of every take');
  assert.ok(summary.seam_worst <= limits.seam);
  assert.ok(summary.heaviest_over_today <= 0);
});

test('a foundry sound is in the world only where the owner kept it, and what he kept is there', () => {
  const choices = existsSync(new URL('audition.json', here)) ? json('audition.json').choices : {};
  const takes = new Map(manifest.takes.map((take) => [take.sha256, take]));
  for (const ship of ORIGINALS) {
    for (const kind of KINDS) {
      const file = new URL(`../${ship}/sound/${kind}.mp3`, here);
      const kept = choices[`${ship}/${kind}`]?.kept ?? null;
      const there = existsSync(file) ? takes.get(sha(readFileSync(file))) : undefined;
      if (there) assert.equal(kept, there.take, `${ship}/${kind} is take ${there.take} of the foundry's, which the audition does not show as kept`);
      if (kept !== null) {
        assert.ok(there && there.ship === ship && there.kind === kind && there.take === kept, `${ship}/${kind}: take ${kept} is kept but is not the ship's sound`);
        assert.ok(SOUNDS[ship].includes(kind), `${ship}/${kind} is kept but not in SOUNDS`);
      }
    }
  }
  for (const key of Object.keys(choices)) {
    const [ship, kind] = key.split('/');
    assert.ok(ORIGINALS.includes(ship) && KINDS.includes(kind), `${key} is not an original ship's sound`);
  }
});
