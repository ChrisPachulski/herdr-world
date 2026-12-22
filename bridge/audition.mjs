// The audition: the owner hears each take the sound foundry made (world/ships/sound) beside the
// sound the ship has now, and keeps it or bins it. Keeping a take is the only thing that puts a
// foundry sound in the world: it copies the take to world/ships/<id>/sound/<kind>.mp3 and names
// the kind in SOUNDS in world/sound.js, because only sounds the owner has heard and kept go in
// (PRODUCT.md, "Ship sounds"). Nothing here is done by the foundry itself or by a test.
//
//   state(root)                      every slot of the twelve original ships: what it has now,
//                                    its four takes with what the screening measured, and what
//                                    the owner has chosen so far
//   keep(root, { ship, kind, take }) the take becomes the ship's sound
//   bin(root, { ship, kind, take })  the take is marked as not wanted; a take that was kept is
//                                    taken out again first
//   back(root, { ship, kind })       the slot is as it was before any take was kept: the sound it
//                                    had, or silence
//
// The choices are written to world/ships/sound/audition.json, in the repository, so they travel
// with it and the next batch of takes can be made knowing what was kept. The sound a kept take
// replaced is put by in world/ships/sound/was/, so `back` can return it.
//
// Only the twelve original designs can be auditioned: a guest ship's sounds are never touched.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { CATALOG } from '../world/ships/catalog.js';

export const ORIGINALS = CATALOG.filter((ship) => !ship.after).map((ship) => ship.id);
export const KINDS = ['cabin', 'engine', 'launch', 'jump', 'board'];   // world/sound.js KINDS, and the order SOUNDS lists them in
export const TAKES = 4;

const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const foundry = (root, ...more) => path.join(root, 'world', 'ships', 'sound', ...more);
const soundFile = (root, ship, kind) => path.join(root, 'world', 'ships', ship, 'sound', `${kind}.mp3`);
const takeFile = (root, ship, kind, take) => foundry(root, 'takes', ship, `${kind}-${take}.mp3`);
const wasFile = (root, ship, kind) => foundry(root, 'was', ship, `${kind}.mp3`);
const readJson = (file, otherwise) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return otherwise;
  }
};

// A file written whole or not at all, so a page that loads mid-write never reads half of one.
function writeWhole(file, data) {
  mkdirSync(path.dirname(file), { recursive: true });
  const part = `${file}.part`;
  writeFileSync(part, data);
  renameSync(part, file);
}

// ---- SOUNDS in world/sound.js ----

// The kinds SOUNDS names for a ship, read from the file's text: the line `  mule: ['cabin', ...],`.
const line = (ship) => new RegExp(`^(  ${ship}: \\[)([^\\]\\n]*)(\\],)$`, 'm');

export function soundsOf(source, ship) {
  const found = source.match(line(ship));
  if (!found) return null;
  return [...found[2].matchAll(/'([a-z]+)'/g)].map((match) => match[1]);
}

// The file's text with `kind` named for the ship, or not named: the kinds stay in KINDS order,
// the line stays one line, and nothing else in the file changes.
export function withSound(source, ship, kind, named) {
  const kinds = soundsOf(source, ship);
  if (!kinds) throw new Error(`world/sound.js has no line for ${ship} in SOUNDS.`);
  const next = KINDS.filter((one) => (one === kind ? named : kinds.includes(one)));
  return source.replace(line(ship), (_, open, __, close) => `${open}${next.map((one) => `'${one}'`).join(', ')}${close}`);
}

function nameSound(root, ship, kind, named) {
  const file = path.join(root, 'world', 'sound.js');
  const source = readFileSync(file, 'utf8');
  const next = withSound(source, ship, kind, named);
  if (next !== source) writeWhole(file, next);
}

// ---- what has been chosen ----

function choices(root) {
  const kept = readJson(foundry(root, 'audition.json'), null);
  return kept && typeof kept.choices === 'object' && kept.choices ? kept.choices : {};
}

function saveChoices(root, all) {
  const sorted = Object.fromEntries(Object.keys(all).sort().map((slot) => [slot, all[slot]]));
  writeWhole(foundry(root, 'audition.json'), `${JSON.stringify({ note: 'The owner\'s keep and bin choices on the audition page (bridge/audition.mjs writes this).', choices: sorted }, null, 1)}\n`);
}

// One slot's choice, with every field there: { kept, binned, was }. `was` is what the slot held
// before the first take was kept: 'sound' (put by in was/), 'silent', or null while nothing has been kept.
function choiceOf(all, ship, kind) {
  const one = all[`${ship}/${kind}`] ?? {};
  return { kept: Number.isInteger(one.kept) ? one.kept : null, binned: Array.isArray(one.binned) ? one.binned.filter(Number.isInteger) : [], was: one.was ?? null };
}

// ---- the page's picture ----

export function state(root) {
  const manifest = readJson(foundry(root, 'takes.json'), { takes: [] });
  const screened = readJson(foundry(root, 'screen.json'), { takes: [], limits: {}, summary: {} });
  const measures = new Map(screened.takes.map((take) => [take.file, take]));
  const made = new Map(manifest.takes.map((take) => [`${take.ship}/${take.kind}/${take.take}`, take]));
  const source = readFileSync(path.join(root, 'world', 'sound.js'), 'utf8');
  const all = choices(root);
  const slots = [];
  for (const ship of ORIGINALS) {
    const named = soundsOf(source, ship) ?? [];
    for (const kind of KINDS) {
      const chosen = choiceOf(all, ship, kind);
      const present = named.includes(kind) && existsSync(soundFile(root, ship, kind));
      const now = present ? sha(soundFile(root, ship, kind)) : null;
      const takes = [];
      for (let take = 1; take <= TAKES; take += 1) {
        const entry = made.get(`${ship}/${kind}/${take}`);
        if (!entry || !existsSync(takeFile(root, ship, kind, take))) continue;
        const measured = measures.get(entry.file);
        takes.push({
          take, reading: entry.reading, url: `/world/ships/sound/${entry.file}`,
          playing: now !== null && now === entry.sha256,     // this take is the ship's sound now
          choice: chosen.kept === take ? 'kept' : chosen.binned.includes(take) ? 'binned' : null,
          // Only measures of this very file: a take rebuilt since it was screened has none.
          measured: measured && measured.sha256 === entry.sha256 ? measured : null,
        });
      }
      slots.push({ ship, kind, present, url: present ? `/world/ships/${ship}/sound/${kind}.mp3` : null, foundry: takes.some((take) => take.playing), was: chosen.was, takes });
    }
  }
  const names = Object.fromEntries(CATALOG.filter((ship) => !ship.after).map((ship) => [ship.id, { name: ship.name, role: ship.role }]));
  return {
    ships: ORIGINALS, kinds: KINDS, names, slots, limits: screened.limits ?? {}, summary: screened.summary ?? {}, readings: manifest.readings ?? [],
    facts: manifest.ships ?? {},                  // what the foundry read of each ship, for a line under its name
    kept: slots.filter((slot) => slot.foundry).length, filled: slots.filter((slot) => slot.present).length, total: slots.length,
  };
}

// ---- the three things the owner can do ----

const refuse = (status, error) => ({ status, payload: { error } });

function slotOf(body) {
  const ship = typeof body?.ship === 'string' ? body.ship : '';
  const kind = typeof body?.kind === 'string' ? body.kind : '';
  if (!ORIGINALS.includes(ship)) return { error: refuse(400, CATALOG.some((one) => one.id === ship) ? 'Only the twelve original ships are auditioned: a guest ship keeps the sounds it has.' : 'That is not a ship.') };
  if (!KINDS.includes(kind)) return { error: refuse(400, 'That is not one of a ship\'s five sounds.') };
  return { ship, kind };
}

function takeOf(root, body, ship, kind) {
  const take = body?.take;
  if (!Number.isInteger(take) || take < 1 || take > TAKES) return { error: refuse(400, 'That is not a take.') };
  const entry = readJson(foundry(root, 'takes.json'), { takes: [] }).takes.find((one) => one.ship === ship && one.kind === kind && one.take === take);
  const file = takeFile(root, ship, kind, take);
  if (!entry || !existsSync(file)) return { error: refuse(404, 'That take has not been made. Run python3 world/ships/sound/build.py.') };
  if (sha(file) !== entry.sha256) return { error: refuse(409, 'That take is not the one the foundry listed: it was changed after it was made. Run python3 world/ships/sound/build.py again.') };
  return { take, file };
}

// The slot as it was before any take was kept.
function restore(root, ship, kind, chosen) {
  if (chosen.was === 'sound' && existsSync(wasFile(root, ship, kind))) {
    mkdirSync(path.dirname(soundFile(root, ship, kind)), { recursive: true });
    copyFileSync(wasFile(root, ship, kind), soundFile(root, ship, kind));
    nameSound(root, ship, kind, true);
  } else if (chosen.was === 'silent') {
    nameSound(root, ship, kind, false);          // unnamed first: SOUNDS never names a file that is not there
    rmSync(soundFile(root, ship, kind), { force: true });
  }
}

export function keep(root, body) {
  const { ship, kind, error } = slotOf(body);
  if (error) return error;
  const found = takeOf(root, body, ship, kind);
  if (found.error) return found.error;
  try {
    const all = choices(root);
    const chosen = choiceOf(all, ship, kind);
    const present = existsSync(soundFile(root, ship, kind)) && (soundsOf(readFileSync(path.join(root, 'world', 'sound.js'), 'utf8'), ship) ?? []).includes(kind);
    if (chosen.was === null) {
      // The first take kept here: put by what it replaces, once, so it can come back.
      if (present) {
        mkdirSync(path.dirname(wasFile(root, ship, kind)), { recursive: true });
        copyFileSync(soundFile(root, ship, kind), wasFile(root, ship, kind));
      }
      chosen.was = present ? 'sound' : 'silent';
    }
    writeWhole(soundFile(root, ship, kind), readFileSync(found.file));   // the file first: SOUNDS never names one that is not there
    nameSound(root, ship, kind, true);
    all[`${ship}/${kind}`] = { kept: found.take, binned: chosen.binned.filter((take) => take !== found.take), was: chosen.was };
    saveChoices(root, all);
  } catch (problem) {
    return refuse(500, `The take could not be kept: ${problem.message}`);
  }
  return { status: 200, payload: { ship, kind, kept: found.take } };
}

export function bin(root, body) {
  const { ship, kind, error } = slotOf(body);
  if (error) return error;
  const take = body?.take;
  if (!Number.isInteger(take) || take < 1 || take > TAKES) return refuse(400, 'That is not a take.');
  try {
    const all = choices(root);
    const chosen = choiceOf(all, ship, kind);
    if (chosen.kept === take) {
      restore(root, ship, kind, chosen);
      chosen.kept = null;
    }
    all[`${ship}/${kind}`] = { kept: chosen.kept, binned: [...new Set([...chosen.binned, take])].sort(), was: chosen.was };
    saveChoices(root, all);
  } catch (problem) {
    return refuse(500, `The take could not be binned: ${problem.message}`);
  }
  return { status: 200, payload: { ship, kind, binned: take } };
}

export function back(root, body) {
  const { ship, kind, error } = slotOf(body);
  if (error) return error;
  try {
    const all = choices(root);
    const chosen = choiceOf(all, ship, kind);
    if (chosen.kept === null) return refuse(409, 'No take is kept for that sound, so there is nothing to put back.');
    restore(root, ship, kind, chosen);
    all[`${ship}/${kind}`] = { kept: null, binned: chosen.binned, was: chosen.was };
    saveChoices(root, all);
  } catch (problem) {
    return refuse(500, `The sound could not be put back: ${problem.message}`);
  }
  return { status: 200, payload: { ship, kind, kept: null } };
}

// One request from the page: { action: 'keep' | 'bin' | 'back', ship, kind, take }.
export function act(root, body) {
  if (body?.action === 'keep') return keep(root, body);
  if (body?.action === 'bin') return bin(root, body);
  if (body?.action === 'back') return back(root, body);
  return refuse(400, 'That is not something the audition does: keep, bin or back.');
}
