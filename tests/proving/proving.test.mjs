// The proving ground's own checks: that each kind of fault is caught and named, and that the walk
// finds its way. No browser: the ships here are built in node, one with nothing wrong and then the
// same one with a single thing put wrong in it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { measure } from './measure.mjs';
import { THREE } from '../../storyboard/rig.js';
import { SHIPS } from '../../world/ships/index.js';
import { drawnFloors, probeFloor } from './floor.mjs';
import { dryWalk } from './dry.mjs';
import { contractFaults, measuredFaults, testFaults, HEAVY, MODEL } from './still.mjs';
import { doorFaults, strideFaults } from './walk.mjs';
import { faultsOf, flicker, pages, steadiness, verdict } from './report.mjs';

// Two rooms side by side, 4 m by 3 m each, with a doorway between them.
const twoRooms = () => ({
  climb: 0.45,
  eye: 1.7,
  areas: [
    { id: 'fore', spawn: { at: [0, 0, 0], facing: 0 }, shapes: [{ kind: 'rect', at: [0, 0], half: [2, 1.5], y: 0 }], blocks: [] },
    { id: 'aft', spawn: { at: [0, 0, 4], facing: 0 }, shapes: [{ kind: 'rect', at: [0, 4], half: [2, 1.5], y: 0 }, { kind: 'rect', at: [0, 2], half: [0.4, 0.6], y: 0 }], blocks: [] },
  ],
  doorways: [{ id: 'between', between: ['fore', 'aft'], at: [0, 0, 2], span: [0.8, 2.1], facing: 0 }],
});
const slab = (x, y, z, w, d) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), new THREE.MeshBasicMaterial());
  mesh.position.set(x, y - 0.05, z);
  return mesh;
};
const drawn = (change = () => {}) => {
  const room = new THREE.Scene();
  const floors = [slab(0, 0, 0, 4, 3), slab(0, 0, 4, 4, 3), slab(0, 0, 2, 0.8, 1.2)];
  room.add(...floors);
  change(floors, room);
  return room;
};
const made = (plan, more = {}) => ({ id: 'sample', interior: { entry: 'walk', plan, controls: [], ...more } });
const off = (plan, room) => Object.fromEntries(probeFloor(plan, drawnFloors(THREE, [[room, null]])).map((row) => [row.id, row.off.length]));

test('the floor probe passes floors drawn where the plan has them, and names the room of one that is not', () => {
  const rows = probeFloor(twoRooms(), drawnFloors(THREE, [[drawn(), null]]));
  assert.ok(rows.every((row) => row.probed > 1000 && row.off.length === 0));
  const moved = off(twoRooms(), drawn(([, aft]) => { aft.position.y += 0.1; }));
  assert.equal(moved.fore, 0);
  assert.ok(moved.aft > 1000);
  assert.ok(off(twoRooms(), drawn(([, aft]) => { aft.position.y -= 0.1; })).aft > 1000);
  assert.ok(off(twoRooms(), drawn(([, aft]) => { aft.visible = false; })).aft > 1000);
});

test('the floor probe takes a stair for a stair and a moved one for a fault', () => {
  const stair = (lift) => {
    const plan = twoRooms();
    plan.areas = [{ id: 'stair', spawn: { at: [0, 0, 0], facing: 0 }, shapes: [{ kind: 'rect', at: [0, 1.5], half: [0.5, 1.5], floor: (x, z) => z * 0.6 }], blocks: [] }];
    const room = new THREE.Scene();
    for (let n = 0; n < 10; n += 1) room.add(slab(0, n * 0.18 + 0.09 + lift, n * 0.3 + 0.15, 1, 0.3));
    return probeFloor(plan, drawnFloors(THREE, [[room, null]]))[0];
  };
  assert.equal(stair(0).off.length, 0);
  assert.ok(stair(0).treads > 0);
  assert.ok(stair(0.3).off.length > 100);
});

test('the walk finds every room, opens a leaf by walking up to it, and says which room it could not reach', async () => {
  const whole = await dryWalk(THREE, made(twoRooms()), { room: drawn(), built: {}, parts: {} });
  assert.deepEqual(whole.missed, []);
  const cut = twoRooms();
  cut.areas[1].shapes.pop();
  const apart = await dryWalk(THREE, made(cut), { room: drawn(), built: {}, parts: {} });
  assert.deepEqual(apart.missed.map((entry) => entry.id), ['aft']);
  assert.match(apart.missed[0].why, /^no way on/);
  const leaf = { kind: 'rect', at: [0, 2], half: [0.5, 0.05], low: -Infinity };
  const shut = twoRooms();
  shut.areas[1].blocks.push(leaf);
  const idle = (t, parts, fittings, inner, { feet }) => { leaf.low = Math.hypot(feet.x, feet.z - 2) < 1.2 ? Infinity : -Infinity; };
  assert.deepEqual((await dryWalk(THREE, { ...made(shut), idle }, { room: drawn(), built: {}, parts: {} })).missed, []);
  leaf.low = -Infinity;
  const stuck = await dryWalk(THREE, made(shut), { room: drawn(), built: {}, parts: {} });
  assert.deepEqual(stuck.missed.map((entry) => entry.id), ['aft']);
  assert.match(stuck.missed[0].why, /^the door at 0, 2 does not open/);
});

test('small ships of the fleet are measured clean, every room walked to', { timeout: 60000 }, async () => {
  for (const id of ['mule', 'lancer', 'arwing', 'trident']) {
    const got = await measure(id);
    assert.deepEqual(measuredFaults(got), [], id);
    assert.equal(got.dry.areas.length, SHIPS.find((ship) => ship.id === id).interior.plan.areas.length);
  }
});

test('each kind of fault that is measured is named', () => {
  const clean = { id: 'sample', bounds: { half: 5 }, kept: { half: 5 }, model: { bytes: HEAVY, triangles: MODEL }, doors: { moved: 3 }, floor: [{ id: 'fore', probed: 100, off: [] }], dry: { missed: [] } };
  const kinds = (change) => measuredFaults({ ...clean, ...change }).map(({ kind, whose }) => `${whose} ${kind}`);
  assert.deepEqual(kinds({}), []);
  assert.deepEqual(kinds({ kept: { half: 5.01 } }), ['ship bounds']);
  assert.deepEqual(kinds({ kept: null }), ['ship bounds']);
  assert.deepEqual(kinds({ model: { bytes: HEAVY + 1, triangles: MODEL + 1 } }), ['ship budget', 'ship budget']);
  assert.deepEqual(kinds({ model: null }), []);
  assert.deepEqual(kinds({ doors: { moved: 0 } }), ['ship door']);
  assert.deepEqual(kinds({ floor: [{ id: 'fore', probed: 100, off: [[0, 0, 0, 0.1], [1, 0, 0, null]] }] }), ['ship floor']);
  assert.match(measuredFaults({ ...clean, floor: [{ id: 'fore', probed: 100, off: [[0, 0, 0, -0.1]] }] })[0].what, /room fore: 1 of 100 .* 10 cm under/);
  assert.deepEqual(kinds({ dry: { missed: [{ id: 'aft', why: 'no way on from 0, 0, 0 in fore' }] } }), ['ship cut off']);
  assert.deepEqual(kinds({ dry: { missed: [{ id: 'aft', why: 'stopped at 0, 0, 1 on the way' }] } }), ['walk stopped']);
  assert.deepEqual(contractFaults({ code: 1, out: 'x\n  FAIL: the hull is too wide\n  WARNING: hm', err: '' }).map((fault) => fault.what), ['the hull is too wide']);
  assert.equal(contractFaults({ code: 1, out: '', err: 'SyntaxError: no' }).length, 1);
  assert.deepEqual(testFaults({ code: 1, out: 'not ok 1 - the seat is at the helm\n# tests 4\n# pass 3', err: '' }), { ran: 4, passed: 3, faults: [{ kind: 'test', whose: 'ship', what: 'its own test fails: the seat is at the helm' }] });
  assert.equal(testFaults({ code: 1, out: '', err: 'boom' }).faults.length, 1);
});

test('what the walk saw is named: the doors, the strides, the walls', () => {
  const doors = { opened: true, out: true, in: true, ajar: 1, porch: [0, 0, 0], back: [0, 0, 0] };
  assert.deepEqual(doorFaults(doors, false), []);
  assert.match(doorFaults({ ...doors, opened: false, ajar: 0 }, false)[0].what, /do not open/);
  assert.match(doorFaults({ ...doors, out: false }, false)[0].what, /cannot walk out/);
  assert.match(doorFaults({ ...doors, in: false }, false)[0].what, /cannot walk back in/);
  assert.match(doorFaults({ pad: true, out: true, in: false }, true)[0].what, /beam/);
  assert.deepEqual(strideFaults({ off: [], looked: 9, through: [] }), []);
  const said = strideFaults({ off: [[0, 0, 0, null], [1, 0, 0, 0.1]], looked: 9, through: [['eye hold-door', [1, 2, 3]]] });
  assert.match(said[0].what, /2 of 9 strides .*1 had none/);
  assert.match(said[1].what, /the eye went through hold-door at \(1.00, 2.00, 3.00\)/);
});

const walked = (change = {}) => ({ load: 3, seconds: 9, rooms: [{ id: 'fore', ok: true, tries: 1 }, { id: 'aft', ok: true, tries: 1 }], retried: [], rates: [], faults: [], doors: { in: true }, strides: { metres: 5, looked: 20, off: [], through: [] }, ...change });
const measured = { floor: [], dry: { missed: [] }, bounds: {}, kept: {} };
const rested = { seconds: 1, load: 1, contract: [], tests: { files: 1, ran: 1, passed: 1 }, faults: [], measured };

test('a leg the page would not walk is the ship\'s where the plan alone lets the walk through, and the walk\'s where it does not', () => {
  const stopped = walked({ faults: [{ kind: 'stopped', whose: 'walk', what: 'room aft: stopped at 0, 0, 1 on the way' }] });
  const [ships] = faultsOf({ still: rested, walks: [stopped] });
  assert.equal(ships.whose, 'ship');
  assert.match(ships.what, /over the plan alone/);
  const [walks] = faultsOf({ still: { ...rested, measured: { ...measured, dry: { missed: [{ id: 'aft' }] } } }, walks: [stopped] });
  assert.equal(walks.whose, 'walk');
});

test('what was not run is never a pass', () => {
  assert.equal(verdict({ still: rested, walks: [walked()] }).state, 'proven');
  assert.equal(verdict({ still: rested, walks: [] }).state, 'not run');
  assert.equal(verdict({ still: rested, walks: [] }, { still: true }).state, 'proven');
  assert.equal(verdict({ still: rested, walks: [walked()] }, { runs: 2 }).state, 'not run');
  assert.equal(verdict({ still: rested, walks: [walked({ faults: [{ kind: 'run', whose: 'run', what: 'the page did not open' }] })] }).state, 'not run');
  assert.equal(verdict({ still: rested, walks: [walked({ faults: [{ kind: 'floor', whose: 'ship', what: 'x' }] })] }).state, 'fault');
});

test('a leg that differs from walk to walk is named with what each walk said', () => {
  const odd = walked({ rooms: [{ id: 'fore', ok: true, tries: 1 }, { id: 'aft', ok: true, tries: 2 }] });
  assert.deepEqual(flicker([walked(), walked()]).flicker, []);
  assert.deepEqual(flicker([walked(), odd]).flicker, [{ leg: 'room aft', said: ['reached', 'reached at try 2'] }]);
  const told = steadiness([{ ship: 'sample', walks: [walked(), odd] }]);
  assert.match(told[0], /FLICKERS sample, room aft: reached \/ reached at try 2/);
  assert.match(told[1], /2 of 3 legs .* 1 ships/);
  assert.match(steadiness([{ ship: 'sample', walks: [walked()] }])[0], /nothing can be said/);
});

test('the scoreboard has a page for each ship, and takes what is said as words', () => {
  const told = { began: 'now', pace: null, ships: { sample: { ship: 'sample', still: rested, walks: [walked({ faults: [{ kind: 'page', whose: 'ship', what: 'the page threw: <b>' }] })] } } };
  const [index, ship] = pages(told);
  assert.deepEqual([index[0], ship[0]], ['index.html', 'sample.html']);
  assert.match(index[1], /0 of 1 ships proven, 1 with a fault/);
  assert.ok(ship[1].includes('&lt;b&gt;') && !ship[1].includes('<b>'));
});

test('the command refuses a ship and an option it does not know', () => {
  const run = (...args) => spawnSync(process.execPath, [fileURLToPath(new URL('run.mjs', import.meta.url)), ...args], { encoding: 'utf8' });
  assert.equal(run('nosuchship').status, 2);
  assert.equal(run('--nosuch').status, 2);
  assert.equal(run('--still', '--walk').status, 2);
});
