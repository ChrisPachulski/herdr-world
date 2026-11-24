// Quill's quarters as quarters.js builds them: the tape in the stereo wall and the troll doll on its
// ledge. check.mjs measures the budgets; milano.test.mjs walks the floor plan through the arch.
//
//   node --test world/ships/milano/quarters.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE } from '../../../storyboard/rig.js';
import { build, controls, idle, playing } from './quarters.js';
import { TRACKS } from './plan.js';
import milano from '../milano.js';

// The quarters built on their own, as the cabin builds them, and a control of them worked as the
// cabin works it: the press counted, then moved from 0 to 1.
const quarters = () => {
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };
  return build({ zones: { quarters: new THREE.Group() } });
};
const work = (own, id, state) => {
  state.on = !state.on;
  state.count += 1;
  const control = controls.find((c) => c.id === id);
  for (const p of [0, 0.5, 1, 1]) control.move(p, own, state);
};
const run = (own, from, seconds, drive = {}) => {
  let t = from;
  for (let i = 0; i < seconds * 30; i += 1) {
    t += 1 / 30;
    idle(t, own, drive);
  }
  return t;
};

test("the quarters' tape plays and stops, steps through the 12 tracks and wraps, and the tip names the track", () => {
  const own = quarters();
  const tape = own.tape;
  const play = { on: false, count: 0 };
  const next = { on: false, count: 0 };
  const tip = (id) => controls.find((c) => c.id === id).tip(own);
  assert.equal(TRACKS.length, 12);
  assert.equal(tape.playing, false);
  assert.match(tip('quarters-tape'), /^Tape deck: play "Hooked on a Feeling", Blue Swede \(1 of 12\)$/);
  work(own, 'quarters-tape', play);
  assert.equal(tape.playing, true, 'play starts it');
  assert.match(tip('quarters-tape'), /^Tape deck: stop /);
  work(own, 'quarters-tape', play);
  assert.equal(tape.playing, false, 'a second press stops it');
  const tracks = [];
  for (let i = 0; i < 12; i += 1) {
    work(own, 'quarters-next', next);
    tracks.push(tape.track);
    assert.equal(tip('quarters-next'), `Tape deck: next track. Now ${playing(tape)}`);
    assert.ok(tip('quarters-next').includes(TRACKS[tape.track][0]), `the tip names ${TRACKS[tape.track][0]}`);
  }
  assert.deepEqual(tracks, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0], 'twelve presses go round to the first track');
  assert.equal(tape.playing, true, 'next starts it if it was stopped');
});

test('the same press counted twice works the tape once, as the cabin calls move through a press', () => {
  const own = quarters();
  const play = { on: true, count: 1 };
  for (const p of [0, 0.25, 0.5, 0.75, 1]) controls.find((c) => c.id === 'quarters-tape').move(p, own, play);
  assert.equal(own.tape.playing, true);
});

test('playing, both reels turn, the take-up faster as its pack is the smaller, and the meters swing; stopped, they hold', () => {
  const own = quarters();
  const play = { on: false, count: 0 };
  work(own, 'quarters-tape', play);
  let t = run(own, 0, 2);
  const [supply, take] = [own.tape.supply, own.tape.take];
  const needles = new Set();
  for (let i = 0; i < 30; i += 1) {
    t += 1 / 30;
    idle(t, own, {});
    needles.add(own.needles[0].rotation.z.toFixed(3));
  }
  assert.ok(own.tape.supply > supply && own.tape.take > take, 'both hubs turn');
  assert.ok(own.tape.take - take > own.tape.supply - supply, 'the take-up hub turns faster at the start of the side');
  assert.equal(own.reels[1].hub.rotation.z, own.tape.take, 'the take-up hub is drawn where the tape has it');
  assert.ok(needles.size > 5, 'the needles swing to the music');
  assert.ok(own.keys.PLAY.position.z > 0, 'PLAY stays down while it plays');
  work(own, 'quarters-tape', play);
  t = run(own, t, 1);
  const held = [own.tape.supply, own.tape.take, own.needles[0].rotation.z];
  run(own, t, 1);
  assert.deepEqual([own.tape.supply, own.tape.take, own.needles[0].rotation.z], held, 'stopped, the reels and the needles hold');
  assert.equal(own.keys.PLAY.position.z, 0, 'PLAY comes up');
});

test('a track plays out into the next, and the last wraps to the first', () => {
  const own = quarters();
  own.tape.track = 11;
  own.tape.press();
  run(own, 0, 201);
  assert.equal(own.tape.track, 0);
  assert.equal(own.tape.playing, true);
});

test('the troll doll rocks when its hair is ruffled, trembles as the ship shakes, and comes back to rest', () => {
  const own = quarters();
  const control = controls.find((c) => c.id === 'quarters-troll');
  assert.equal(control.part, 'milano-troll');
  assert.equal(own.troll.name, 'milano-troll');
  const rocked = [];
  for (const p of [0.05, 0.1, 0.2, 0.3]) {
    control.move(p, own, { on: true, count: 1 });
    idle(1 + p, own, {});
    rocked.push(own.troll.rotation.z);
  }
  assert.ok(rocked.some((a) => Math.abs(a) > 0.1), 'it rocks');
  assert.ok(rocked.every((a) => Math.abs(a) < 0.5), 'but never tips over');
  control.move(1, own, { on: true, count: 1 });
  idle(3, own, {});
  assert.equal(own.troll.rotation.z, 0, 'and comes back to rest');
  idle(3.37, own, { shake: 1 });
  assert.notEqual(own.troll.rotation.z, 0, 'the ship shaking makes it tremble');
});

test("the ship's inside hands the tape on as parts.quarters.tape, and the stereo's controls name parts in the quarters' zone", () => {
  quarters();
  const scene = new THREE.Scene();
  const parts = milano.interior.build(scene, {});
  assert.ok(parts.quarters.tape, 'the tape');
  const zone = scene.getObjectByName('zone:quarters');
  for (const id of ['quarters-tape', 'quarters-next', 'quarters-troll']) {
    const control = milano.interior.controls.find((c) => c.id === id);
    assert.ok(control, `control ${id}`);
    let inZone = false;
    zone.getObjectByName(control.part)?.traverseAncestors((a) => { if (a === zone) inZone = true; });
    assert.ok(inZone, `${control.part} is in the quarters`);
  }
  assert.equal(milano.interior.controls.filter((c) => c.id === 'bunks-curtain' || c.id === 'bunks-leg').length, 0, 'no bunk curtain, no leg');
});
