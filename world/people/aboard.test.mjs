// The crew aboard (aboard.js): where a figure may stand and walk in a ship's room, on a small
// made-up plan and on the Planet Express ship's own, and a stand-in crew walked about for minutes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THREE } from '../../storyboard/rig.js';
import { readFigure, envelopeOf } from './figure.js';
import { REACH, STAND, BODY, APART, CLOSE, meet, withDoors, clearAt, clearWay, spotsOf, keptOf, gridOf, wayTo, nearDoorway, createAboard, twinsOf, prepareAboard, crewListed, figuresAboard, readAboard, homeOf, deckOf, HOME, fitOf, SETTLE, SWAY, TIGHT, STRIDE, MARGIN, PREP } from './aboard.js';
import { solidOf, poseOf } from './solid.js';
import { easeOf } from './pilots.js';
import { SHIPS } from '../ships/index.js';
import { within } from '../floorplan.js';

// Two rooms side by side, a and b, 2.8 m by 3.8 m, a doorway 1 m wide between them at x 0, a
// block in a (a table) and the spawn in b.
const rect = (x, z, hx, hz) => ({ kind: 'rect', at: [x, z], half: [hx, hz], y: 0 });
const PLAN = {
  eye: 1.7,
  areas: [
    { id: 'a', zone: 'a', spawn: { at: [-2, 0, -1], facing: 0 }, shapes: [rect(-1.5, 0, 1.4, 1.9), rect(0, 0, 0.16, 0.5)], blocks: [{ kind: 'rect', at: [-1.5, 1], half: [0.4, 0.4] }] },
    { id: 'b', zone: 'b', spawn: { at: [2, 0, 1.2], facing: 0 }, shapes: [rect(1.5, 0, 1.4, 1.9)], blocks: [] },
  ],
  doorways: [{ id: 'ab', between: ['a', 'b'], at: [0, 0, 0], span: [1.0, 2.2], facing: Math.PI / 2 }],
};

const standin = () => readFigure(new Uint8Array(readFileSync(new URL('./standin.glb', import.meta.url))).buffer);

// The crew work out a room's spots for PREP milliseconds to each sixtieth of a second a tick stands for, read
// off a clock. The clock here lets PACE steps of that work through in every PREP milliseconds (a little under
// what four milliseconds manage on a 2021 desktop with nothing else to do), so a busy machine has the crew in
// at the same tick as an idle one.
const PACE = 32;
const paced = (steps = PACE) => { let at = 0; return () => (at += PREP / steps); };

test('every spot is standable with the whole ring of reach, off doorways and kept places', () => {
  const spots = spotsOf(PLAN);
  const all = [...spots.values()].flat();
  assert.ok(spots.get('a')?.length > 4 && spots.get('b')?.length > 4, 'both rooms have spots');
  for (const spot of all) {
    assert.equal(clearAt(PLAN, spot.x, spot.z, STAND), spot.zone, 'ring clear at ' + spot.x + ',' + spot.z);
    if (spot.wide) assert.equal(clearAt(PLAN, spot.x, spot.z, REACH), spot.zone);
    assert.ok(!nearDoorway(PLAN, spot.x, spot.z, 0.1, 0.8), 'no spot in the doorway');
    assert.ok(!(Math.abs(spot.x) < 0.8 && Math.abs(spot.z) < 0.6), 'not before the doorway');
    for (const [kx, kz] of keptOf(PLAN)) assert.ok(Math.hypot(spot.x - kx, spot.z - kz) >= 0.79, 'off the spawn');
    // the table: no spot nearer its edge than its ring (a corner may poke 9 mm between ring points)
    const edge = Math.hypot(Math.max(0, Math.abs(spot.x + 1.5) - 0.4), Math.max(0, Math.abs(spot.z - 1) - 0.4));
    assert.ok(edge >= (spot.wide ? REACH : STAND) - 0.01, 'clear of the table at ' + spot.x + ',' + spot.z);
  }
});

test('a way through the doorway never leaves standable floor', () => {
  const grid = gridOf(PLAN);
  const from = { x: -2, z: -1.2, zone: 'a' };
  const to = { x: 1.8, z: -1, zone: 'b' };
  const way = wayTo(PLAN, grid, from, to);
  assert.ok(way.some((point) => point.door === 'ab'), 'it goes through the doorway');
  assert.ok(way, 'a way is found');
  let at = from;
  for (const point of way) {
    assert.ok(clearWay(PLAN, at, point), 'every step clear');
    at = point;
  }
  // straight across the table it is refused
  assert.equal(clearWay(PLAN, { x: -1.5, z: -0.5 }, { x: -1.5, z: 1.7 }), false);
});

test('no aboard.json, an unknown ship or a file that will not load means nobody, and no throw', async () => {
  assert.deepEqual(await figuresAboard('nobody-ship', async () => null), []);
  assert.deepEqual(await figuresAboard('throwing-ship', async () => { throw new Error('gone'); }), []);
  const warn = console.warn;
  console.warn = () => {};
  const read = await readAboard({ s: ['x.glb'] }, async () => { throw new Error('404'); });
  console.warn = warn;
  assert.deepEqual(read.get('s'), []);
  const crew = createAboard({ scene: new THREE.Scene(), plan: PLAN, ship: 's', figures: [] });
  assert.deepEqual(await crew.ready, []);
  crew.tick(0.05, 1, null);
  assert.deepEqual(crew.where(), []);
  crew.dispose();
});

// A box of the room's own, as a mesh: w by d by h metres, standing on the deck at (x, z).
function box(x, z, w, d, h) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial());
  mesh.position.set(x, h / 2, z);
  return mesh;
}

// The made-up room's things: a crate in b that the plan does not know of, and in a's zone group,
// hidden as the cabin hides a zone the owner cannot see into, a cabinet against its wall.
function roomOf() {
  const scene = new THREE.Scene();
  scene.add(box(2, -1, 0.6, 0.6, 1.0));
  const a = new THREE.Group();
  a.userData.zone = 'a';
  a.visible = false;
  a.add(box(-2.6, -1.5, 0.4, 0.8, 1.6));
  scene.add(a);
  return { scene, zones: new Map([['a', a]]) };
}

// How many ticks of dt seconds a crew of one takes, on the made-up plan (a copy of its own unless one is
// given: the spots are kept for a plan), until its spots are worked out ('spots'), `steps` of that work to
// each PREP milliseconds, or until the figure is in a room ('in').
async function ticksUntil(what, steps, plan = { ...PLAN }, dt = 0.05) {
  const figure = await standin();
  const { scene, zones } = roomOf();
  const crew = createAboard({ scene, zones, plan, ship: 'test', figures: [{ ...figure, file: 'one.glb' }], now: paced(steps) });
  const there = what === 'spots' ? () => crew.spotsFound() : () => crew.where().length;
  let ticks = 0;
  for (; ticks < 6000 && !there(); ticks += 1) crew.tick(dt, ticks * dt, null);
  crew.dispose();
  return ticks;
}

// A tick's share of the spots is read off the clock the crew is given, not the machine's: the same clock twice
// puts the figure in at the same tick, and a clock that lets less through finds the spots later. The share goes
// with the time the tick stands for, so a page that ticks less often is no longer about them. And the spots
// are kept for the plan: boarded again, they are there at the first tick.
test('the crew work out their spots by the clock they are given, a share a tick, and keep them for the plan', async () => {
  const [once, same] = [await ticksUntil('in', PACE), await ticksUntil('in', PACE)];
  assert.equal(once, same, 'the same share a tick, the same tick');
  assert.ok(once < 6000, 'the figure is put in');
  const [fast, slow] = [await ticksUntil('spots', PACE), await ticksUntil('spots', 8)];
  assert.ok(slow < 6000 && slow > fast + 10, `fewer steps a tick take longer: ${slow} ticks to ${fast}`);
  const short = await ticksUntil('spots', 8, { ...PLAN }, 1 / 60);
  assert.ok(short > slow + 10 && short * (1 / 60) < slow * 0.05 * 1.5, `ticks a third as long take more of them, and about as long: ${short} to ${slow}`);
  const plan = { ...PLAN };
  const [first, again] = [await ticksUntil('spots', 8, plan), await ticksUntil('spots', 8, plan)];
  assert.equal(first, slow, 'a plan of its own, the same work');
  assert.equal(again, 1, `boarded again, the spots are kept: ${again} tick to ${first}`);
});

// A room made ready ahead of boarding (cabin.js ready) does the crew's own work: the spots, the room's solid
// and the figures' poses. A crew made after has all three at once and puts its figure in within a few ticks;
// one made half way goes on from there. A ship with nobody aboard is left alone.
test('a crew\'s way made ready ahead is done before boarding, and only for a ship with a crew', async () => {
  const figure = await standin();
  const one = [{ ...figure, file: 'one.glb' }];
  const plan = { ...PLAN };
  const { scene, zones } = roomOf();
  const ahead = prepareAboard({ scene, zones, plan, ship: 'test', figures: one, now: paced(8) });
  let ticks = 0;
  while (ticks < 6000 && !ahead.tick(0.05)) ticks += 1;
  assert.ok(ticks > 10 && ticks < 6000, `the work takes its ticks ahead: ${ticks}`);
  const crew = createAboard({ scene, zones, plan, ship: 'test', figures: one, now: paced(8) });
  assert.ok(crew.solid(), 'the crew has the solid made ahead');
  let after = 0;
  for (; after < 6000 && !crew.where().length; after += 1) crew.tick(0.05, after * 0.05, null);
  assert.ok(crew.spotsFound() && after <= 3, `and its figure is in at once: ${after} ticks, against ${await ticksUntil('in', 8)} from nothing`);
  crew.dispose();
  // a later crew in the same room makes a solid of its own again
  const later = createAboard({ scene, zones, plan, ship: 'test', figures: one, now: paced(8) });
  assert.equal(later.solid(), null);
  later.dispose();
  // begun ahead, the crew goes on from there
  const full = await ticksUntil('spots', 8);
  const half = { ...PLAN };
  const begun = prepareAboard({ plan: half, ship: 'test', figures: one, now: paced(8) });
  for (let i = 0; i < Math.floor(full / 2); i += 1) begun.tick(0.05);
  const rest = await ticksUntil('spots', 8, half);
  assert.ok(rest > 1 && rest < full, `begun ahead, the crew goes on from there: ${rest} ticks more of ${full}`);
  // nobody aboard: nothing is worked out
  let asked = 0;
  const count = () => (asked += 1);
  assert.equal(prepareAboard({ plan: { ...PLAN }, ship: 'test', figures: [], now: count }).tick(0.05), true);
  const unlisted = prepareAboard({ plan: { ...PLAN }, ship: 'ahead-unlisted', figures: figuresAboard('ahead-unlisted', async () => ({ other: ['x.glb'] })), now: count });
  assert.equal(unlisted.tick(0.05), false, 'nothing until the manifest is read');
  assert.equal(await crewListed('ahead-unlisted'), false);
  await Promise.resolve();
  assert.equal(unlisted.tick(0.05), true);
  assert.equal(asked, 0, 'no spots are worked out for a ship with nobody aboard');
});

// A ship's pilots may be among its crew aboard: the same file read twice. The crew say who is in the rooms by
// their files' digests, and the pilots of those files are the ones the hangar puts out of sight meanwhile.
test('the pilots who are aboard too are told from the rest by their figures\' files', async () => {
  const figure = await standin();
  const { scene, zones } = roomOf();
  const crew = createAboard({ scene, zones, plan: { ...PLAN }, ship: 'test', figures: [{ ...figure, file: 'one.glb', digest: 'abc' }], now: paced() });
  assert.deepEqual(crew.digests(), [], 'nobody is in the rooms yet');
  for (let i = 0; i < 6000 && !crew.where().length; i += 1) crew.tick(0.05, i * 0.05, null);
  assert.deepEqual(crew.digests(), ['abc']);
  const pilots = [{ key: 'a', figure: { digest: 'abc' } }, { key: 'b', figure: { digest: 'other' } }, { key: 'c', figure: {} }];
  assert.deepEqual(twinsOf(pilots, crew.digests()).map((pilot) => pilot.key), ['a']);
  assert.deepEqual(twinsOf(pilots, []), []);
  crew.dispose();
});

// The figures of a ship the manifest lists come over the network: its spots are begun meanwhile, not after.
test('the spots are begun while a listed ship\'s figures are still being read', async () => {
  const figure = await standin();
  let hand;
  const read = new Promise((resolve) => { hand = resolve; });
  const figures = figuresAboard('slow-ship', async () => ({ 'slow-ship': ['one.glb'] }), () => read);
  const { scene, zones } = roomOf();
  const crew = createAboard({ scene, zones, plan: { ...PLAN }, ship: 'slow-ship', figures, now: paced(8) });
  assert.equal(await crewListed('slow-ship'), true);
  await Promise.resolve();
  let ticks = 0;
  for (; ticks < 6000 && !crew.spotsFound(); ticks += 1) crew.tick(0.05, ticks * 0.05, null);
  assert.ok(ticks > 10 && ticks < 6000, `the spots are found with nobody read yet: ${ticks} ticks`);
  assert.deepEqual(crew.where(), []);
  hand(figure);
  await figures;
  await Promise.resolve();
  for (let more = 0; more < 6000 && !crew.where().length; more += 1, ticks += 1) crew.tick(0.05, ticks * 0.05, null);
  assert.equal(crew.where().length, 1, 'and the figure is put in once it is read');
  crew.dispose();
});

// Walks a crew for the given seconds of page time and checks every frame: each figure on floor
// with its body clear, standing only out of doorways, never on another, and the clip it plays
// fitting the room's own solid where it is, at its heading (or at every heading for its ease).
async function walked(plan, files, seconds, owner = () => null, made = roomOf(), each = () => {}) {
  const figure = await standin();
  const { scene, zones } = made;
  const crew = createAboard({ scene, zones, plan, ship: 'test', figures: files.map((file) => ({ ...figure, file })), now: paced() });
  let t = 0;
  for (; t < 60 && crew.where().length < files.length; t += 0.05) crew.tick(0.05, t, null);
  assert.equal(crew.where().length, files.length, 'every figure is put in within a minute');
  const solid = crew.solid();
  const fit = fitOf(solid, poseOf(scene), figure);
  const seen = new Map(files.map((file) => [file, new Set()]));
  let moved = 0;
  let checked = 0;
  const last = new Map();
  for (const end = t + seconds; t < end; t += 0.05) {
    crew.tick(0.05, t, owner(t));
    const where = crew.where();
    each(t, where);
    for (const m of where) {
      assert.ok(clearAt(withDoors(plan, false), m.x, m.z, BODY - 0.021), m.file + ' off the floor at ' + m.x + ',' + m.z + ' t ' + t.toFixed(2));
      if (m.state === 'stand') assert.ok(!nearDoorway(plan, m.x, m.z, 0.1, 0.8), m.file + ' stands in a doorway');
      if (m.state === 'walk') assert.ok(fit.at('walk', m.x, m.z, m.heading, SWAY, STRIDE / 2) || fit.at('walk', m.x, m.z, m.heading, TIGHT, STRIDE / 2), m.file + ' walks into the room at ' + m.x + ',' + m.z);
      else if (m.clip === easeOf(figure)) assert.ok(fit.every(m.clip, m.x, m.z, 0), m.file + ' stands easy into the room at ' + m.x + ',' + m.z);
      else assert.ok(fit.at(m.clip, m.x, m.z, m.heading, 0.01), m.file + ' plays ' + m.clip + ' into the room at ' + m.x + ',' + m.z + ' t ' + t.toFixed(2));
      checked += 1;
      seen.get(m.file).add(m.zone);
      const was = last.get(m.file);
      if (was && Math.hypot(was.x - m.x, was.z - m.z) > 0.001) moved += 1;
      last.set(m.file, m);
    }
    for (let i = 0; i < where.length; i += 1) {
      for (let j = i + 1; j < where.length; j += 1) {
        const far = Math.hypot(where[i].x - where[j].x, where[i].z - where[j].z);
        assert.ok(far > 0.45, where[i].file + ' and ' + where[j].file + ' ' + far.toFixed(2) + ' m apart at ' + t.toFixed(2));
        const apart = [i, j].every((n) => plan.stations?.[where[n].file]) ? CLOSE - 0.001 : APART - 0.3;
        if (where[i].state === 'stand' && where[j].state === 'stand') assert.ok(far >= apart, 'two standing figures share a spot');
        if (apart < APART - 0.3 && where[i].state === 'stand' && where[j].state === 'stand') assert.ok(!meet(...[i, j].map((n) => ({ ...where[n], room: envelopeOf(figure, where[n].clip, 1) })), -0.02), where[i].file + ' ' + where[i].clip + ' reaches into ' + where[j].file + ' ' + where[j].clip);
      }
    }
  }
  const walkedMetres = Object.fromEntries(crew.where().map((m) => [m.file, m.walked]));
  crew.dispose();
  assert.equal(scene.children.filter((child) => child.isObject3D && child.type !== 'Mesh' && !child.userData.zone).length, 0, 'disposed');
  return { seen, moved, checked, walkedMetres };
}

test('the room solid counts a hidden zone group, and no spot is in reach of the crate or the cabinet', async () => {
  const figure = await standin();
  const { scene, zones } = roomOf();
  const solid = solidOf(scene, 0, { counted: (object) => !!object.userData.zone });
  const plain = solidOf(scene, 0);
  assert.ok(solid.mask.some((bits, i) => bits && !plain.mask[i]), 'the hidden zone group is in the solid when counted');
  const crew = createAboard({ scene, zones, plan: PLAN, ship: 'test', figures: [{ ...figure, file: 'one.glb' }], now: paced() });
  for (let t = 0; t < 60 && !crew.where().length; t += 0.05) crew.tick(0.05, t, null);
  const fit = fitOf(crew.solid(), poseOf(scene), figure);
  const spots = [...crew.spotsOf().get('one.glb').values()].flat();
  assert.ok(spots.length > 10);
  for (const spot of spots) {
    assert.ok(fit.every(easeOf(figure), spot.x, spot.z, MARGIN));
    assert.ok(Math.hypot(spot.x - 2, spot.z + 1) > 0.5, 'off the crate');
    assert.ok(!(spot.x < -2.0 && Math.abs(spot.z + 1.5) < 0.6), 'off the cabinet');
  }
  crew.dispose();
});

test('two figures in the made-up plan walk for five minutes without leaving the floor or meeting', async () => {
  const { seen, moved, checked } = await walked(PLAN, ['one.glb', 'two.glb'], 300);
  console.log('made-up: frames checked', checked, 'rooms', JSON.stringify([...seen].map(([f, z]) => [f, [...z]])));
  assert.ok(moved > 100, 'they walk');
  assert.ok([...seen.values()].some((zones) => zones.size > 1), 'someone goes through the doorway');
});

// The made-up plan with a door in its doorway, a block of both rooms.
function doored() {
  const leaf = { kind: 'rect', at: [0, 0], half: [0.1, 0.5], low: -Infinity };
  return { leaf, plan: { ...PLAN, areas: PLAN.areas.map((area) => ({ ...area, blocks: [...area.blocks, leaf] })) } };
}

test('each room keeps its floor behind a shut door, and the first figures take a room each', () => {
  const { plan } = doored();
  const spots = spotsOf(plan);
  assert.ok(spots.get('a')?.length > 4 && spots.get('b')?.length > 4, 'both rooms have spots');
  const taken = new Map();
  for (const file of ['one.glb', 'two.glb', 'three.glb', 'four.glb', 'five.glb']) {
    const home = homeOf(file, spots, plan, taken);
    taken.set(home, (taken.get(home) ?? 0) + 1);
    if (file === 'two.glb') assert.deepEqual([...taken.values()], [1, 1], 'nobody shares while a room is empty');
  }
  const [big, small] = spots.get('a').length > spots.get('b').length ? ['a', 'b'] : ['b', 'a'];
  assert.ok(taken.get(big) >= taken.get(small), 'the room with the more floor has the more people');
  assert.equal(wayTo(plan, gridOf(plan), { x: -2, z: -1.2 }, { x: 1.8, z: -1 }), null, 'no way through a shut door');
});

test('nobody goes through a door that is shut, and the ship is told who is in an open one', async () => {
  const { leaf, plan } = doored();
  const passed = new Set();
  const was = new Map();
  let caught = 0;
  // open for 9 s and shut for 9 s, and never on somebody: as a ship's doors do
  const { seen } = await walked(plan, ['one.glb', 'two.glb'], 900, () => null, roomOf(), (t, where) => {
    if (leaf.low === -Infinity) for (const m of where) {
      if (within(leaf, m.x, m.z)) caught += 1;
      if (was.get(m.file) && was.get(m.file) !== m.x > 0) passed.add('shut');
    }
    for (const m of where) was.set(m.file, m.x > 0);
    leaf.low = t % 18 < 9 || leaf.held ? Infinity : -Infinity;
  });
  assert.equal(caught, 0, 'nobody stands in a shut door');
  assert.ok(!passed.has('shut'), 'nobody comes out on its other side');
  assert.ok([...seen.values()].some((rooms) => rooms.size > 1), 'they go through while it is open');
  const { plan: closed } = doored();
  const { seen: kept } = await walked(closed, ['one.glb', 'two.glb'], 200);
  assert.deepEqual([...kept.values()].map((rooms) => rooms.size), [1, 1], 'each stays in its room while the door is shut');
  assert.equal(new Set([...kept.values()].flatMap((rooms) => [...rooms])).size, 2, 'one in each');
});

test('a figure with a station keeps to it, facing as it says, and the others keep off it', async () => {
  const still = { room: 'b', at: [1.0, -1.0], facing: Math.PI / 2, wander: 0 };
  const loose = { room: 'b', at: [1.6, -0.4], facing: 0, wander: 0.5 };
  const plan = { ...PLAN, stations: { 'still.glb': still, 'loose.glb': loose } };
  const headings = new Set();
  let strayed = 0;
  const { seen, walkedMetres } = await walked(plan, ['free.glb', 'still.glb', 'loose.glb'], 300, () => null, { scene: new THREE.Scene(), zones: new Map() }, (t, where) => {
    const of = (file) => where.find((m) => m.file === file);
    const s = of('still.glb');
    assert.deepEqual([s.x, s.z], still.at);
    assert.ok(Math.abs(Math.sin((s.heading - still.facing - Math.PI) / 2)) < 0.01, 'it faces as its station does');
    const l = of('loose.glb');
    strayed = Math.max(strayed, Math.hypot(l.x - loose.at[0], l.z - loose.at[1]));
    if (l.state === 'stand' && l.clip !== 'ease') headings.add(Math.abs(Math.sin((l.heading - Math.PI) / 2)) < 0.01);
    const f = of('free.glb');
    if (f.state === 'stand') for (const { at } of [still, loose]) assert.ok(Math.hypot(f.x - at[0], f.z - at[1]) >= APART - 1e-6, 'the free one stands off the stations');
  });
  assert.ok(strayed > 0.2 && strayed <= 0.501, 'it strays, and no farther than it may: ' + strayed);
  assert.deepEqual([...headings], [true], 'it stands about facing as its station does');
  assert.equal(walkedMetres['still.glb'], 0);
  assert.equal(seen.get('loose.glb').size, 1);
});

test('the Planet Express ship with its doors shut, as it is found: its figures live in different rooms', async () => {
  const plan = { ...withDoors(SHIPS.find((ship) => ship.id === 'planetexpress').interior.plan, true), stations: null };
  const { seen } = await walked(plan, Object.keys(HOME), 60, () => null, { scene: new THREE.Scene(), zones: new Map() });
  const rooms = new Set([...seen.values()].flatMap((zones) => [...zones]));
  assert.ok(rooms.size >= 4, 'at least four rooms have somebody in them, got ' + [...rooms]);
});

test('the Planet Express ship: homes, spots and five figures over four minutes', async () => {
  const plan = { ...SHIPS.find((ship) => ship.id === 'planetexpress').interior.plan, stations: null };   // without its stations: what any ship does
  assert.equal(deckOf(plan), 0);
  const spots = spotsOf(plan);
  const homes = Object.fromEntries(Object.keys(HOME).map((file) => [file, homeOf(file, spots, plan)]));
  console.log('PE spots by zone:', [...spots].map(([zone, list]) => zone + ' ' + list.length + '/' + list.filter((s) => s.wide).length).join(', '), 'homes:', JSON.stringify(homes));
  for (const zone of Object.values(homes)) assert.ok(spots.get(zone)?.length > 0, zone + ' has spots');
  assert.ok(!spots.has('hold'), 'nobody goes down to the hold');
  assert.equal(homes['farnsworth.glb'], 'bridge');
  assert.equal(homes['zoidberg.glb'], 'corridor');
  // the owner stands still in the engine room the whole time, out of everyone's way
  const { seen, moved, checked, walkedMetres } = await walked(plan, Object.keys(HOME), 240, () => ({ x: 0, z: -5.9, zone: 'engine' }), { scene: new THREE.Scene(), zones: new Map() });
  console.log('PE walked', JSON.stringify(walkedMetres), 'frames checked', checked);
  assert.ok(moved > 200);
  const rooms = [...seen.values()].filter((zones) => zones.size > 1).length;
  console.log('PE rooms seen:', JSON.stringify([...seen].map(([f, z]) => [f, [...z]])));
  assert.ok(rooms >= 3, 'at least three of five seen in more than one room, got ' + rooms);
});
