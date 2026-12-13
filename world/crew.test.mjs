// Checks on how the roaming crew finds its way.
//
//   node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { THREE } from '../storyboard/rig.js';
import { planBowl, rectOf, frontOf, START, EYE } from './bowl.js';
import { route, createCrew } from './crew.js';
import { ready as droidsRead } from './droids/model.js';

// A follower re-plans while it walks, and its goal can lie in the square of floor it is
// already standing on. A way with no leg in it once stopped the whole deck from drawing.
test('a way between two points in the same square of floor still has a leg to walk', () => {
  assert.deepEqual(route({ x: 0, z: 0.2 }, { x: 0.2, z: 0.4 }), [{ x: 0.2, z: 0.4 }]);
});

test('a way across open floor ends on the point asked for', () => {
  const legs = route({ x: 0, z: 0 }, { x: 12, z: -9 });
  assert.deepEqual(legs.at(-1), { x: 12, z: -9 });
});

// The deck is drawn without waiting for the droid models (world/droids/model.js ready): until
// they are read the crew has no members, and once they are it is the crew it always was.
// A copy of a module imported with ?held (?held=<tag>) reads the droid models through
// globalThis.heldReads(url, search) and not from disk, so a test can hold a read back or make it
// fail; the copy's own droids/model.js is a ?held copy too. Nothing in the product changes.
registerHooks({
  resolve(specifier, context, next) {
    const found = next(specifier, context);
    const search = context.parentURL ? new URL(context.parentURL).search : '';
    if (!search.startsWith('?held')) return found;
    if (found.url.endsWith('/world/droids/model.js')) return { ...found, url: found.url + search };
    if (found.url.endsWith('/world/blender/models.js')) {
      const source = "export * from '" + found.url + "'; export const bytesOf = (url) => globalThis.heldReads(url, " + JSON.stringify(search) + ');';
      return { url: 'data:text/javascript,' + encodeURIComponent(source), format: 'module', shortCircuit: true };
    }
    return found;
  },
});

const release = [];
globalThis.heldReads = (url) => new Promise((resolve) => release.push(() => resolve(new Uint8Array(readFileSync(url)))));

// Three machines' ships on a made-up floor, with the fleet's blocks and haunts as fleet.js gives them.
const sizes = { a: 8, b: 12, c: 10, d: 14, e: 9, f: 11, g: 16, h: 7 };
const footprint = (id) => ({ minX: -sizes[id] / 3, maxX: sizes[id] / 3, minZ: -sizes[id] / 2, maxZ: sizes[id] / 2, top: sizes[id] / 4 });
const plan = planBowl([{ id: 'm1', slot: 'hub', ships: ['a', 'b', 'c'] }, { id: 'm2', slot: 'near-left', ships: ['d', 'e'] }, { id: 'm3', slot: 'far-right', ships: ['f', 'g', 'h'] }], footprint);
const low = () => plan.berths.filter((berth) => berth.tier === 0);
const fleet = {
  plan: () => plan,
  blocks: () => low().map((berth) => ({ ...rectOf(berth), ship: true })),
  haunts: () => low().map((berth) => {
    const front = frontOf(berth, 5);
    return { at: { x: front.x + Math.cos(berth.phi) * 4, z: front.z - Math.sin(berth.phi) * 4 }, look: { x: berth.x, z: berth.z } };
  }),
};
// Each member's id, kind, x, z and heading on that floor as main 76fdb2b made them, and after 30
// seconds of ticks at 30 a second with the owner standing at START.
const MADE = [
  [0, 'protocol', -5.3382, -74.8416, 2.7562], [1, 'astromech', 7, -36, 3.1416], [2, 'astromech', 13.0791, -93.5297, -1.1708],
  [3, 'astromech', 17.3783, -83.31, 1.3072], [4, 'astromech', 7, 12, 3.1416], [5, 'astromech', -5.5297, -101.0791, 0.4],
  [6, 'astromech', -7, 28, 3.1416], [7, 'astromech', 7, -4, 3.1416], [8, 'protocol', -16.6063, -93.4064, -2.4806],
  [9, 'protocol', -12.7508, -75.295, -0.7872], [10, 'protocol', -43.3633, -92.5371, -1.5563], [11, 'protocol', -7, -4, 3.1416],
];
const LATER = [
  [0, 'protocol', 19.7006, -88.2904, 2.3553], [1, 'astromech', 14.7145, -84.7829, 2.3746], [2, 'astromech', 7.7568, -105.9686, -3.5018],
  [3, 'astromech', 6.5166, -116.9177, 2.3839], [4, 'astromech', 9.458, -51.238, 3.1027], [5, 'astromech', 41.0025, -80.1541, 2.8713],
  [6, 'astromech', 6.9112, -19.6957, 3.1387], [7, 'astromech', 10.1532, -66.8638, 2.6104], [8, 'protocol', -11.373, -95.9328, -6.8758],
  [9, 'protocol', 13.0866, -82.6677, 2.429], [10, 'protocol', -19.9044, -81.299, 2.9678], [11, 'protocol', -8.6062, -37.7296, 3.1892],
];
const same = (crew, want, when) => {
  const members = crew.where();
  assert.equal(members.length, want.length, when + ': ' + members.length + ' members');
  members.forEach((member, i) => {
    const [id, kind, x, z, heading] = want[i];
    assert.equal(member.id, id, when);
    assert.equal(member.kind, kind, when + ': member ' + id);
    for (const [got, was, what] of [[member.x, x, 'x'], [member.z, z, 'z'], [member.heading, heading, 'heading']]) {
      assert.ok(Math.abs(got - was) < 1e-3, when + ': member ' + id + ' ' + what + ' is ' + got + ', was ' + was);
    }
  });
};

test('the crew has no members until the droid models are read, then the same members in the same places as before', async () => {
  const { createCrew } = await import('./crew.js?held');
  const { ready, has } = await import('./droids/model.js?held');
  const scene = new THREE.Scene();
  const crew = createCrew(scene, fleet, { position: new THREE.Vector3(START.x, EYE, START.z) });
  assert.equal(has('astromech') || has('protocol'), false, 'a model was there before its read was let go');
  crew.tick(1 / 30, 0.01);
  crew.refresh();
  assert.equal(crew.where().length, 0);
  assert.equal(crew.bodies().length, 0);
  assert.equal(crew.report().length, 0);
  assert.equal(scene.children.length, 0, 'something was added to the scene before the droids were read');
  assert.equal(release.length, 2, 'both reads have started');
  release.forEach((go) => go());
  await ready;
  same(crew, MADE, 'as made');
  assert.equal(scene.children.length, 12);
  assert.equal(crew.where()[1].leader, crew.where()[0], 'the blue astromech keeps the gold protocol droid company');
  for (let i = 1; i <= 900; i += 1) crew.tick(1 / 30, i / 30);
  same(crew, LATER, 'after 30 seconds');
});

// Every change the fleet reports calls refresh(), and most (a session changing status) move
// nothing on the floor. Surveying the floor again for those cost about 45 ms a time in the page,
// and on main it also changed what the crew did: the new places to stop at were objects no one
// was known to hold, and a member a little off its line had its way dropped. So a refresh on a
// floor that is as it was surveyed does nothing at all.
//
// A fleet like fleet.js over planBowl, whose plan can be laid out again (relay), given more
// ships, or have something set down on the floor (extra), and which counts calls to blocks():
// refresh reads it once to know the floor, and a survey reads it once more.
function floorOf() {
  const machines = [{ id: 'm1', slot: 'hub', ships: ['a', 'b', 'c'] }, { id: 'm2', slot: 'near-left', ships: ['d', 'e'] }, { id: 'm3', slot: 'far-right', ships: ['f', 'g', 'h'] }];
  let plan = planBowl(machines, footprint);
  const low = () => plan.berths.filter((berth) => berth.tier === 0);
  const made = {
    counted: 0,
    extra: [],
    relay() { plan = planBowl(machines, footprint); },
    more() {
      sizes.i = 9;
      machines[2].ships.push('i');
      plan = planBowl(machines, footprint);
    },
    plan: () => plan,
    blocks() {
      made.counted += 1;
      return [...low().map((berth) => ({ ...rectOf(berth), ship: true })), ...made.extra];
    },
    haunts: () => low().map((berth) => {
      const front = frontOf(berth, 5);
      return { at: { x: front.x + Math.cos(berth.phi) * 4, z: front.z - Math.sin(berth.phi) * 4 }, look: { x: berth.x, z: berth.z } };
    }),
  };
  return made;
}
async function crewOn(floor) {
  const crew = createCrew(new THREE.Scene(), floor, { position: new THREE.Vector3(START.x, EYE, START.z) });
  await droidsRead;
  return crew;
}
const run = (crew, from, to, each = null) => {
  for (let i = from; i <= to; i += 1) {
    if (each && i % 30 === 0) each();
    crew.tick(1 / 30, i / 30);
  }
};
// Each member as it stands: its place and state, and its way and spot as the very objects.
const held = (crew) => crew.where().map((member) => ({ x: member.x, z: member.z, state: member.state, path: member.path, leg: member.leg, spot: member.spot, until: member.until }));
const unchanged = (crew, before, why) => {
  crew.where().forEach((member, i) => {
    const was = before[i];
    for (const key of ['x', 'z', 'state', 'path', 'leg', 'spot', 'until']) assert.ok(member[key] === was[key], why + ': member ' + member.id + ' ' + key + ' changed');
  });
};

test('a refresh on a floor as it was surveyed surveys nothing and leaves every member as it was', async () => {
  const floor = floorOf();
  const crew = await crewOn(floor);
  run(crew, 1, 200);
  const before = held(crew);
  assert.ok(before.some((member) => member.state === 'go' && member.path), 'no member is on its way, so a dropped way could not show');
  const calls = floor.counted;
  for (let i = 0; i < 5; i += 1) crew.refresh();
  assert.equal(floor.counted - calls, 5, 'a refresh surveyed the floor again');
  unchanged(crew, before, 'after refreshing an unchanged floor');
});

test('a floor laid out again to the same places is the same floor', async () => {
  const floor = floorOf();
  const crew = await crewOn(floor);
  run(crew, 1, 200);
  const before = held(crew);
  const plan = floor.plan();
  floor.relay();
  assert.notEqual(floor.plan(), plan);
  const calls = floor.counted;
  crew.refresh();
  assert.equal(floor.counted - calls, 1, 'a new plan of the same content was surveyed');
  unchanged(crew, before, 'after the floor was laid out again');
});

test('a refresh after the floor changed surveys it and moves a member something was set down on', async () => {
  const floor = floorOf();
  const crew = await crewOn(floor);
  run(crew, 1, 200);
  // A ship more: the plan's content changes, so the floor is surveyed.
  let calls = floor.counted;
  floor.more();
  crew.refresh();
  assert.equal(floor.counted - calls, 2, 'a floor with a ship more was not surveyed');
  // Something set down on a member that is standing still: it is sent to the nearest free floor.
  const member = crew.where().find((item) => item.state === 'stay');
  assert.ok(member, 'no member is standing still');
  floor.extra.push({ kind: 'rect', at: [member.x, member.z], half: [2, 2], turn: 0 });
  calls = floor.counted;
  crew.refresh();
  assert.equal(floor.counted - calls, 2, 'a floor with something set down on it was not surveyed');
  assert.equal(member.state, 'go');
  assert.equal(member.spot, null);
  assert.equal(member.path?.length, 1);
  const out = member.path[0];
  assert.ok(Math.abs(out.x - member.x) > 1 || Math.abs(out.z - member.z) > 1, 'it is sent nowhere: ' + out.x + ', ' + out.z);
});

test('the crew goes where it would have gone when the floor is refreshed every second and has not changed', async () => {
  const quiet = await crewOn(floorOf());
  run(quiet, 1, 1800);
  const still = quiet.where().map((member) => [member.x, member.z, member.heading]);
  const floor = floorOf();
  const busy = await crewOn(floor);
  run(busy, 1, 1800, () => {
    floor.relay();
    busy.refresh();
  });
  const members = busy.where();
  assert.equal(members.length, still.length);
  members.forEach((member, i) => {
    const [x, z, heading] = still[i];
    assert.equal(member.x, x, 'member ' + member.id + ' x');
    assert.equal(member.z, z, 'member ' + member.id + ' z');
    assert.equal(member.heading, heading, 'member ' + member.id + ' heading');
  });
});

test('time: a refresh on an unchanged floor against one on a changed floor (reported, not checked)', async (t) => {
  const floor = floorOf();
  const crew = await crewOn(floor);
  run(crew, 1, 60);
  const median = (all) => all.sort((a, b) => a - b)[all.length >> 1];
  const time = (before) => {
    const all = [];
    for (let i = 0; i < 20; i += 1) {
      before(i);
      const start = performance.now();
      crew.refresh();
      all.push(performance.now() - start);
    }
    return median(all);
  };
  const same = time(() => {});
  const moved = time((i) => { floor.extra.splice(0, 1, { kind: 'rect', at: [i % 2 ? 60 : -60, -40], half: [1, 1], turn: 0 }); });
  t.diagnostic('median of 20 refreshes: unchanged floor ' + same.toFixed(3) + ' ms, changed floor ' + moved.toFixed(3) + ' ms');
});
