// Checks on the shared hyperdrive (hyperdrive.js): the jump, the light it throws into a cockpit and
// the cockpit's readout are one for every Star Wars ship that has a hyperdrive, and no ship has
// any of them of its own again.
//
//   node --test world/hyperdrive.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Every screen is drawn on a canvas. Here one pen stands in for all of them and keeps the words
// written with it, with their type and colour.
const written = [];
const pen = new Proxy({}, {
  get: (kept, key) => {
    if (key === 'measureText') return (words) => ({ width: String(words).length * 10 });
    if (key === 'fillText') return (words) => written.push({ words: String(words), font: String(kept.font), colour: String(kept.fillStyle) });
    return key in kept ? kept[key] : () => ({ addColorStop() {} });
  },
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };
const { THREE } = await import('../storyboard/rig.js');
const { SHIPS, buildShip } = await import('./ships/index.js');
const { create, stage, shine, reading, readout, word, FACE, SECONDS } = await import('./hyperdrive.js');

const here = path.dirname(fileURLToPath(import.meta.url));
const SHIPYARD = path.join(here, 'ships');
const STAR_WARS = ['falcon', 'naboo', 'slave1', 'ebonhawk', 'razorcrest'];   // the Star Wars ships with a hyperdrive
const PHASES = ['docked', 'lift', 'jump', 'drop', 'land', 'orbit'];
const WORDS = ['DOCKED', 'LIFTING OFF', 'HYPERSPACE', 'REALSPACE', 'LANDING', 'IN ORBIT'];
const TIRED = { seconds: 6.5, stutter: { at: [0.552, 0.584], long: 0.1 } };

// A ship's own scripts: its file and every script in its folder, tests left out.
function sourcesOf(id) {
  const files = [path.join(SHIPYARD, `${id}.js`)];
  const walk = (folder) => {
    if (!existsSync(folder)) return;
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const at = path.join(folder, entry.name);
      if (entry.isDirectory()) walk(at);
      else if (entry.name.endsWith('.js')) files.push(at);
    }
  };
  walk(path.join(SHIPYARD, id));
  return files.map((file) => ({ file: path.relative(here, file), text: readFileSync(file, 'utf8') }));
}
const borrows = (text) => /from '(?:\.\.\/)+hyperdrive\.js'/.test(text);
// Every ship that takes anything from the shared hyperdrive, whoever it is modelled on.
const DRIVEN = SHIPS.map((ship) => ship.id).filter((id) => sourcesOf(id).some(({ text }) => borrows(text)));

// A ship with the owner aboard: its hull's parts, its rooms, and a way to run its idle.
function aboard(id) {
  const craft = buildShip(id);
  const { spec, parts, paint } = craft.userData;
  const scene = new THREE.Scene();
  const rooms = spec.interior.build(scene, paint) ?? {};
  const [x, y, z] = spec.interior.helm.at;
  const feet = { x, y: y - 1.2, z, yaw: 0, pitch: 0 };
  const seconds = spec.interior.flight.create({ credits: [], title: '', outbound: true }).seconds;
  let t = 0;
  // Run the ship's idle for a while in one phase of the flight; `then`, if given, is called after each frame.
  const run = (phase, long, then = null) => {
    const drive = { phase, flight: phase === 'docked' ? 0 : phase === 'land' ? 0.4 : phase === 'lift' ? 0.5 : 1, outside: phase === 'docked' || phase === 'land' ? 'hangar' : phase === 'jump' ? 'flight' : 'orbit', zone: 'cockpit', feet, seated: true, sessions: [], empty: false, ajar: 0, shake: 0 };
    for (const end = t + long; t < end; t += 1 / 30) {
      spec.idle(t, parts, {}, rooms, { ...drive, t });
      then?.(t);
    }
  };
  const lamps = [];
  scene.traverse((child) => {
    if (child.isPointLight) lamps.push(child);
  });
  return { spec, scene, run, lamps, seconds, now: () => t };
}

test('the jump, its light and the readout live in one module that no ship owns', () => {
  assert.ok(existsSync(path.join(here, 'hyperdrive.js')), 'world/hyperdrive.js is there');
  const own = readFileSync(path.join(here, 'hyperdrive.js'), 'utf8');
  assert.ok(!/from '[^']*ships\//.test(own), 'the shared hyperdrive borrows nothing from a ship');
  for (const id of SHIPS.map((ship) => ship.id)) {
    for (const name of ['lightspeed.js', 'hyperspace.js']) assert.ok(!existsSync(path.join(SHIPYARD, id, name)), `${id} keeps no ${name} of its own`);
    for (const { file, text } of sourcesOf(id)) assert.ok(!/from '[^']*(?:lightspeed|hyperspace)\.js'/.test(text), `${file} takes no jump from a ship's folder`);
  }
});

test('every Star Wars ship with a hyperdrive takes its jump, its light and its readout from the shared module', () => {
  for (const id of STAR_WARS) assert.ok(DRIVEN.includes(id), `${id} borrows the shared hyperdrive`);
  for (const id of DRIVEN) {
    const sources = sourcesOf(id);
    const takes = (text) => text.match(/import \{([^}]*)\} from '(?:\.\.\/)+hyperdrive\.js'/)?.[1].split(',').map((name) => name.trim()) ?? [];
    const cockpit = sources.filter(({ text }) => takes(text).includes('readout'));
    assert.equal(cockpit.length, 1, `one of ${id}'s files takes the readout from the shared hyperdrive (${cockpit.map(({ file }) => file).join(', ') || 'none does'})`);
    for (const { file, text } of cockpit) {
      assert.ok(takes(text).includes('reading'), `${file} takes reading with it`);
      assert.ok(/\breadout\(pen\b/.test(text) && /\breading\(own, drive, t\b/.test(text), `${file} asks the shared hyperdrive each frame and draws its readout on a screen`);
      assert.ok(!/function (?:readout|reading)\b|(?:const|let) (?:readout|reading)\b/.test(text), `${file} defines no readout of its own`);
    }
  }
});

test('no ship with a hyperdrive defines the readout\'s words, a jump or a light of hyperspace of its own', () => {
  // A table from the phases of the flight to words is a readout of the ship's own.
  const table = /(?:^|[\s{,])(?:lift|jump|drop|land|orbit|docked)\s*:\s*['"`]/m;
  const said = new RegExp(`['"\`](?:${['HYPERSPACE', 'REALSPACE', 'LIFTING OFF', 'IN ORBIT', 'SUBLIGHT', 'REVERSION', 'In hyperspace', 'Dropping out of hyperspace'].join('|')})['"\`]`);
  for (const id of DRIVEN) {
    for (const { file, text } of sourcesOf(id)) {
      assert.ok(!table.test(text), `${file} has no table of words for the phases of the flight (${text.match(table)?.[0].trim()})`);
      assert.ok(!said.test(text), `${file} spells none of the readout's words itself (${text.match(said)?.[0]})`);
      assert.ok(!/(?:function|const|let) shine\b/.test(text), `${file} defines no light of hyperspace of its own`);
      assert.ok(!/export (?:function|const) (?:shine|stage|SECONDS)\b|export \{[^}]*\b(?:shine|stage|SECONDS)\b/.test(text), `${file} hands on no jump or light of its own`);
    }
  }
  // And whoever says HYPERSPACE on a screen has a hyperdrive: the word is the shared readout's alone.
  for (const id of SHIPS.map((ship) => ship.id)) {
    for (const { file, text } of sourcesOf(id)) assert.ok(!/['"`](?:HYPERSPACE|REALSPACE)['"`]/.test(text), `${file} leaves HYPERSPACE and REALSPACE to the shared readout`);
  }
});

test('the readout says the same six words for the six phases, in one type, and anything else reads DOCKED', () => {
  assert.deepEqual(PHASES.map(word), WORDS);
  assert.equal(word('vortex'), 'DOCKED');
  for (const [wide, tall] of [[300, 150], [380, 64]]) {
    for (const [i, phase] of PHASES.entries()) {
      written.length = 0;
      readout(pen, 0, 0, wide, tall, { phase, p: 0.5, flight: 0.5 });
      const said = written.filter((entry) => WORDS.includes(entry.words));
      assert.deepEqual(said.map((entry) => entry.words), [WORDS[i]], `${phase} on a screen ${wide} by ${tall}`);
      assert.ok(said[0].font.endsWith(FACE), `${phase} is set in the readout's own type (${said[0].font})`);
    }
  }
  written.length = 0;
  readout(pen, 0, 0, 300, 150, { phase: 'orbit' }, 'COURSE: HOME');
  assert.ok(written.some((entry) => entry.words === 'COURSE: HOME'), "a ship's note is written beside the caption");
});

test('reading follows the jump from the frame it begins, and its key changes as the readout does', () => {
  const own = {};
  assert.equal(reading(own, { phase: 'docked' }, 0).key, reading(own, { phase: 'docked' }, 5).key, 'docked, nothing moves');
  assert.equal(reading(own, { phase: 'lift', flight: 0.5 }, 6).p, 0);
  const keys = new Set();
  let last = null;
  for (let t = 10; t <= 10 + SECONDS + 1e-9; t += 1 / 30) {
    last = reading(own, { phase: 'jump', flight: 1 }, t);
    keys.add(last.key);
  }
  assert.ok(Math.abs(last.p - 1) < 1e-6, `the jump runs ${SECONDS} s (p ${last.p})`);
  assert.ok(keys.size >= 60, `the readout is drawn again as the jump runs (${keys.size} times)`);
  assert.ok(reading(own, { phase: 'jump' }, 10 + 0.235 * SECONDS).sky.amount > 0.8, 'the flash lights the room');
  assert.equal(reading(own, { phase: 'drop' }, 17).sky.amount, 0);
  assert.equal(own.jumpAt, null, 'out of the jump, its beginning is forgotten');
  assert.equal(reading({}, { phase: 'jump' }, 3, TIRED).p, 0);
  // The engine's own measure of the jump, when it gives one, is the one kept: the cockpit in step
  // with its windows, whatever the time says.
  assert.equal(reading({}, { phase: 'jump', jump: 0.235 }, 99).p, 0.235);
  assert.ok(reading({ jumpAt: 0 }, { phase: 'jump', jump: 0.235 }, 5.9).sky.amount > 0.8);
  assert.equal(reading({ jumpAt: 0 }, { phase: 'jump', jump: null }, 3).p, 0.5);
  assert.notEqual(reading({}, { phase: 'jump', jump: 0.2 }, 0).key, reading({}, { phase: 'jump', jump: 0.6 }, 0).key);
  const slow = {};
  reading(slow, { phase: 'jump' }, 0, TIRED);
  assert.ok(Math.abs(reading(slow, { phase: 'jump' }, 3.25, TIRED).p - 0.5) < 1e-9, "a ship's own drive sets how long its jump runs");
});

test('the jump is The Phantom Menace\'s, moment for moment as it was when it lived in the Falcon\'s folder', () => {
  // [stretch, travel, pull, tunnel, flash] and the light's amount, at moments through the jump:
  // still stars, the stretch, the flash as the ship goes, hyperspace, the flash at the drop, the end.
  const was = {
    0: [0, 0, 0, 0, 0, 0],
    0.1: [0.15625, 8.86658, 0, 0, 0, 0.01875],
    0.235: [1, 491.899305, 0.15625, 0.13148, 1, 0.856814],
    0.5: [1, 2434.042553, 1, 1, 0, 0.4],
    0.858: [0.916422, 5069.889362, 0.57475, 0.599407, 0.8, 0.837805],
    0.95: [0, 5200, 0, 0, 0, 0],
    1: [0, 5200, 0, 0, 0, 0],
  };
  for (const [p, numbers] of Object.entries(was)) {
    const now = stage(Number(p));
    const got = [now.stretch, now.travel, now.pull, now.tunnel, now.flash, shine(Number(p)).amount];
    got.forEach((value, k) => assert.ok(Math.abs(value - numbers[k]) < 1e-6, `at ${p}, number ${k} is ${value}, was ${numbers[k]}`));
  }
  assert.equal(shine(0).color, '#B4B2FF');
  assert.equal(SECONDS, 6);
});

test('a sound drive never falters; a tired one dims the jump and its light where it stutters, and nowhere else', () => {
  for (let p = 0; p <= 1; p += 0.01) assert.equal(stage(p).stall, 0);
  const dip = TIRED.stutter.long / TIRED.seconds;
  for (const at of TIRED.stutter.at) {
    assert.ok(Math.abs(stage(at + dip / 2, TIRED).stall - 1) < 1e-9, `the drive falters at ${at}`);
    assert.ok(Math.abs(shine(at + dip / 2, TIRED).amount - 0.4 * shine(at + dip / 2).amount) < 1e-9, 'and the light dims with it');
  }
  for (const p of [0.1, 0.3, 0.5, 0.55, 0.57, 0.62, 0.8, 0.95]) assert.equal(stage(p, TIRED).stall, 0, `sound at ${p}`);
  const { stall, ...rest } = stage(0.56, TIRED);
  const { stall: none, ...sound } = stage(0.56);
  assert.deepEqual(rest, sound, 'the stutter changes nothing else of the jump');
});

test('each ship flies the shared jump: the Razor Crest on its own tired drive, the rest in the shared time', () => {
  for (const id of STAR_WARS) {
    const spec = SHIPS.find((ship) => ship.id === id);
    const effect = spec.interior.flight.create({ credits: ['one'], title: 'Somewhere', outbound: true });
    assert.equal(effect.seconds, id === 'razorcrest' ? TIRED.seconds : SECONDS, `${id}'s jump`);
    const shared = create();
    assert.deepEqual(effect.scene.children.map((child) => child.type), shared.scene.children.map((child) => child.type), `${id} shows the shared jump's scene`);
    assert.deepEqual(effect.depth, shared.depth);
    effect.dispose();
    shared.dispose();
  }
});

test('aboard each ship, the readout on its screen is the shared one at every phase of the flight', () => {
  // What the shared readout writes for each phase: the word, its type and its colour.
  const shared = PHASES.map((phase) => {
    written.length = 0;
    readout(pen, 0, 0, 300, 150, { phase, p: 0.5, flight: 0.5 });
    return written.find((entry) => entry.words === word(phase));
  });
  for (const id of STAR_WARS) {
    const ship = aboard(id);
    ship.run('land', 0.3);
    for (const [i, phase] of PHASES.entries()) {
      written.length = 0;
      ship.run(phase, 0.5);
      const said = written.filter((entry) => WORDS.includes(entry.words));
      assert.ok(said.length > 0, `${id} writes what its hyperdrive is doing when it turns to ${phase}`);
      for (const entry of said) {
        assert.equal(entry.words, WORDS[i], `${id} in ${phase} reads ${WORDS[i]}`);
        assert.equal(entry.colour, shared[i].colour, `${id} writes ${WORDS[i]} in the readout's colour`);
        assert.ok(entry.font.endsWith(FACE), `${id} writes ${WORDS[i]} in the readout's type (${entry.font})`);
      }
    }
  }
});

test('aboard each ship, the jump lights the cockpit with the shared light and no colour of the ship\'s own', () => {
  for (const id of STAR_WARS) {
    const ship = aboard(id);
    assert.ok(ship.lamps.length > 0, `${id} has lamps`);
    ship.run('docked', 0.3);
    const began = ship.now();
    let dark = null;
    let lit = null;
    // The same lamps early in the jump, before it throws any light, and at the first flash.
    ship.run('jump', 0.26 * ship.seconds, (t) => {
      const p = (t - began) / ship.seconds;
      if (!dark && p >= 0.02) dark = ship.lamps.map((lamp) => lamp.color.clone());
      if (p <= 0.235) lit = ship.lamps.map((lamp) => lamp.color.clone());
    });
    const light = new THREE.Color(shine(0.235).color);
    let washed = 0;
    for (const [k, lamp] of ship.lamps.entries()) {
      const [a, b] = [dark[k], lit[k]];
      const moved = Math.hypot(b.r - a.r, b.g - a.g, b.b - a.b);
      if (moved < 1e-4) continue;
      washed += 1;
      // A lamp washed by the jump moves from its own colour straight toward the shared light.
      const toward = [light.r - a.r, light.g - a.g, light.b - a.b];
      const span = Math.hypot(...toward);
      const along = ((b.r - a.r) * toward[0] + (b.g - a.g) * toward[1] + (b.b - a.b) * toward[2]) / (span * span);
      const off = Math.hypot(b.r - a.r - along * toward[0], b.g - a.g - along * toward[1], b.b - a.b - along * toward[2]);
      assert.ok(along > 0 && along <= 1 + 1e-6 && off < 1e-4, `${id}'s lamp at ${lamp.position.toArray().map((v) => v.toFixed(2))} turns toward the shared light (${along.toFixed(3)} of the way, ${off.toExponential(1)} off it)`);
    }
    assert.ok(washed > 0, `the flash washes at least one of ${id}'s lamps`);
  }
});
