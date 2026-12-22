#!/usr/bin/env node
// Makes the original ships' sounds from numbers, screens each one, and writes them as mp3s:
//
//   node world/ships/synth/make.mjs --out <folder>                      all twelve ships, four takes of five sounds
//   node world/ships/synth/make.mjs --out <folder> tug wasp             those ships
//   node world/ships/synth/make.mjs --out <folder> tug --kinds engine,jump --takes a
//
// The folder gets <ship>/<kind>-<take>.mp3 and made.json, what the screens measured. A sound a
// screen turns away is made again with its chances thrown anew, up to TRIES times; one that never
// passes is written all the same, named in the list, and the command ends with 1. The same numbers
// give the same sounds every time.
//
// Nothing is ever written inside the repository: a sound goes into <ship>/sound/ and SOUNDS
// (world/sound.js) only once the owner has heard it and kept it.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, isAbsolute, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KINDS, ROUND } from '../../sound.js';
import { ORIGINALS } from './facts.mjs';
import { readSound, writeSound } from './file.mjs';
import { LIMITS, WEIGHT, car, flown, likeness, loud, pairs, seam, spread, unlike } from './screens.mjs';
import { makeSound } from './sounds.mjs';
import { TAKES } from './voices.mjs';

export const TRIES = 8;
const REPOSITORY = fileURLToPath(new URL('../../../', import.meta.url));
const SHIPS = fileURLToPath(new URL('../', import.meta.url));

export function asked(words) {
  const want = { ships: [], kinds: KINDS, takes: Object.keys(TAKES), out: null };
  const list = (name, value, all) => {
    const picked = (value ?? '').split(',').filter(Boolean);
    const odd = picked.find((one) => !all.includes(one));
    if (!picked.length || odd) throw Error(`${name} takes some of ${all.join(', ')}${odd ? `, not ${odd}` : ''}`);
    return picked;
  };
  for (let i = 0; i < words.length; i += 1) {
    if (words[i] === '--out') want.out = words[i += 1] ?? null;
    else if (words[i] === '--kinds') want.kinds = list('--kinds', words[i += 1], KINDS);
    else if (words[i] === '--takes') want.takes = list('--takes', words[i += 1], Object.keys(TAKES));
    else want.ships.push(...list('The list of ships', words[i], ORIGINALS));
  }
  if (!want.ships.length) want.ships = ORIGINALS;
  if (!want.out) throw Error('Say where the sounds are to go: --out <folder>');
  want.out = resolve(want.out);
  const inside = relative(REPOSITORY, want.out);
  if (!inside || (!inside.startsWith(`..${sep}`) && inside !== '..' && !isAbsolute(inside))) throw Error('The folder may not be in the repository: only sounds the owner has kept go in');
  return want;
}

// What the screens say of a file: { ok, why: [what turned it away], and what each measured }.
export function screened(path, id, kind, others = {}) {
  const sides = readSound(path);
  const why = [];
  const heard = loud(sides, kind);
  if (!heard.ok) why.push(`loudness ${heard.lufs.toFixed(2)}, peak ${heard.peak.toFixed(2)}`);
  const motor = car(kind === 'engine' ? flown(sides) : sides);
  if (!motor.ok) why.push(`car ${motor.score.toFixed(2)}`);
  const join = ROUND[kind] ? seam(sides, kind) : null;
  if (join && !join.ok) why.push(`seam: step ${join.step.toFixed(1)}, swell ${join.swell.toFixed(1)} dB, apart ${join.apart.toFixed(0)} dB`);
  const bytes = statSync(path).size;
  if (bytes > WEIGHT[kind]) why.push(`${bytes} bytes`);
  const like = kind === 'engine' ? likeness(sides) : null;
  const near = like ? Object.entries(others).filter(([name]) => name.split(' ')[0] !== id).map(([name, one]) => ({ name, unlike: unlike(like, one) })).sort((a, b) => a.unlike - b.unlike)[0] ?? null : null;
  if (near && near.unlike < LIMITS.alike) why.push(`too like ${near.name}, ${near.unlike.toFixed(1)}`);
  return { ok: !why.length, why, lufs: heard.lufs, peak: heard.peak, car: motor.score, seam: join && { step: join.step, swell: join.swell, apart: join.apart }, bytes, near, like };
}

// The engines the hangar plays today, for a new one to be unlike.
function today() {
  const out = {};
  for (const id of readdirSync(SHIPS)) {
    const path = join(SHIPS, id, 'sound', 'engine.mp3');
    if (existsSync(path)) out[`${id} (today)`] = likeness(readSound(path));
  }
  return out;
}

export function make({ ships, kinds, takes, out }, say = () => {}) {
  const made = [];
  const engines = kinds.includes('engine') ? today() : {};
  for (const id of ships) {
    for (const kind of kinds) {
      for (const take of takes) {
        const file = join(id, `${kind}-${take}.mp3`);
        let best = null;
        for (let again = 0; again < TRIES; again += 1) {
          const sound = makeSound(id, kind, take, { again });
          writeSound(join(out, file), sound);
          const found = { ...screened(join(out, file), id, kind, engines), again };
          if (found.ok) { best = found; break; }
          if (!best || found.why.length < best.why.length || (found.why.length === best.why.length && found.car < best.car)) best = found;
        }
        if (!best.ok) writeSound(join(out, file), makeSound(id, kind, take, { again: best.again }));   // the least bad of them, not the last
        const { like, ...kept } = best;
        if (like) engines[`${id} ${take}`] = like;
        made.push({ id, kind, take, file, ...kept });
        say(`${file.padEnd(24)} ${best.ok ? 'passes' : 'FAILS '} loud ${best.lufs.toFixed(2)}  car ${best.car.toFixed(2)}${best.seam ? `  seam ${best.seam.step.toFixed(2)}` : ''}${best.near ? `  nearest ${best.near.name} ${best.near.unlike.toFixed(1)}` : ''}  ${best.bytes} bytes  try ${best.again + 1}${best.ok ? '' : `  ${best.why.join('; ')}`}`);
      }
    }
  }
  // Every two ships' engines made here, whatever the take, nearest first.
  const mine = Object.fromEntries(Object.entries(engines).filter(([name]) => !name.endsWith('(today)')));
  const apart = pairs(mine).filter(({ one, other }) => one.split(' ')[0] !== other.split(' ')[0]);
  const even = Object.fromEntries(kinds.map((kind) => [kind, spread(made.filter((one) => one.kind === kind).map((one) => one.lufs))]));
  return { made, pairs: apart.length, nearest: apart[0] ?? null, even };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const want = asked(process.argv.slice(2));
    const all = make(want, (line) => console.log(line));
    const list = join(want.out, 'made.json');
    const others = existsSync(list) ? JSON.parse(readFileSync(list, 'utf8')).filter((old) => !all.made.some((one) => one.file === old.file)) : [];
    writeFileSync(list, `${JSON.stringify([...others, ...all.made], null, 1)}\n`);
    const failed = all.made.filter((one) => !one.ok);
    console.log(`${all.made.length} sounds made, ${all.made.length - failed.length} pass every screen`);
    console.log(`loudness, the most two of a kind differ: ${Object.entries(all.even).map(([kind, by]) => `${kind} ${by.toFixed(2)}`).join(', ')}`);
    if (all.nearest) console.log(`${all.pairs} pairs of engines of different ships; the nearest are ${all.nearest.one} and ${all.nearest.other}, ${all.nearest.unlike.toFixed(1)} apart`);
    if (failed.length) { console.log(`turned away: ${failed.map(({ file, why }) => `${file} (${why.join('; ')})`).join(', ')}`); process.exitCode = 1; }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
