// The Rocinante's own tests: its floor plan joins up, its controls are whole, its burn is the same
// every time, and its airlock doors close the hull again.
//
//   node --test world/ships/rocinante/rocinante.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The hull's lettering and the displays are drawn on a canvas; here one that draws nothing.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };

const here = path.dirname(fileURLToPath(import.meta.url));
const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { standAt, walkStep, within, doorwayOf, hullMap, seenFrom } = await import('../../floorplan.js');
const { missedJoins } = await import('../testkit.mjs');
const { default: rocinante } = await import('../rocinante.js');
const { DECKS, ORDER, LOCKERS, GALLEY, CABINS, OPS, LIFTS, STOPS, DOORS_OPEN, inGalley, inCabins, inOps, inLockers, inShop, inEngineering, SHOP, SCREEN } = await import('./plan.js');
const { create: flightScene, stage } = await import('./burn.js');
const { doors: roomDoors } = await import('./lockers.js');
const { flatGlass } = await import('./model.js');
const { GANTRY } = await import('./hull.js');
const { ahead } = await import('./ahead.js');

const plan = rocinante.interior.plan;
const controls = rocinante.interior.controls;

// A way through a room that turns, as a join from each of its corners to the next.
const legs = (label, y, corners, on = plan) => corners.slice(1).map(([x, , z], i) => [`${label}, leg ${i + 1}`, on, y, [corners[i][0], corners[i][2]], [x, z]]);

// The plan with every door open: its door strips walked like any floor.
const opened = { ...plan, areas: plan.areas.map((area) => ({ ...area, shapes: area.shapes.map(({ door, ...shape }) => shape) })) };

test("Rocinante's airlock joins the doorway, the chamber and the locker room, and every deck's spawn joins its ladder and lift", () => {
  const at = ([x, z]) => inLockers([x, 0, z]);
  const shop = ([x, z]) => inShop([x, 0, z]);
  const joins = [
    ...legs('outer doorway through the lock to the suit store', 0, [[0, -2.7], [0, 0.6], [0, 3.0], [0, 4.7]].map(at), opened),
    ...legs('suit store to the recess with its ladder and lift', 0, [[0, 4.7], [0, 5.875], [-2.7, 5.875]].map(at)),
    ...legs('suit store to its far end', 0, [[0, 4.7], [-0.1, 7.1]].map(at)),
  ];
  // Ops as its model has it: its own ladder up ahead, the lift behind door 36-A round the well.
  const [x, y, z] = plan.areas.find((area) => area.id === 'ops').spawn.at;
  const [up, lift, beside] = [OPS.climb.up.from, OPS.lift.at, inOps([1, 0, 0])[0]];
  joins.push(['ops to its ladder', plan, y, [x, z], [up[0], up[2]]], ['ops to beside its well', plan, y, [x, z], [beside, z]],
    ['along the well', plan, y, [beside, z], [beside, lift[2]]], ['round it to the lift', plan, y, [beside, lift[2]], [lift[0], lift[2]]]);
  joins.push(
    ...legs('galley from its ladder to its lift', DECKS.galley, [GALLEY.stand.at, inGalley([0.5, 0, -0.5]), GALLEY.lift.at]),
    ...legs('galley in from the landing to the crew passage and the dorsal cargo access', DECKS.galley, [[-0.1, -0.45], [0, 1.0], [2.85, 1.7], [2.95, 4.6], [2.2, 4.6]].map(([x, z]) => inGalley([x, 0, z]))),
    ...legs('shop entry to the repair display', DECKS.shop, [[0, 0.75], [-2.8, 1.0]].map(shop)),
    ...legs('shop entry along the platform to the machine hall and its ladder', DECKS.shop, [[0, 0.75], [2.7, 1.0], [2.85, 6.0], [2.8, 7.62], [2.6, 8.8], [-2.0, 9.2]].map(shop)),
    ...legs('shop entry to the foot of the steps', DECKS.shop, [[0, 0.75], [1.3, 2.55]].map(shop)),
    ...legs('steps to the hatch and the foot of the stair', DECKS.platform, [[1.3, 4.4], [0, 4.95], [0, 6.9]].map(shop)),
    ...legs('bridge to the mezzanine', DECKS.mezzanine, [[0, 8.4], [0, 11.2], [2.8, 11.2]].map(shop)),
    ...legs('engineering ladder to the terminal and round the reactor', DECKS.engineering, [[-0.8, -0.4], [-0.85, 0.3], [-1.05, 0.7], [-1.9, 0.75], [-2.3, 1.6], [-2.25, 2.35]].map(([x, z]) => inEngineering([x, 0, z]))),
  );
  assert.deepEqual(missedJoins(joins), []);
});

test("Rocinante's airlock floor is not there while its doors are shut", () => {
  assert.equal(standAt(plan, -4.05, 0, 0), null);
  assert.equal(standAt(opened, -4.05, 0, 0)?.area, 'airlock');
});

test("Rocinante's porch stands the owner on the gangway 3 m before the airlock doors, and getting out sets them down on the deck by the ramp's foot", () => {
  const { threshold, porch } = plan;
  const fenced = (x, z, y) => porch.blocks.some((b) => y >= (b.low ?? -Infinity) && y <= (b.high ?? Infinity) && within(b, x, z));
  const [x, y, z] = porch.stand;
  const before = doorwayOf(threshold.ship, threshold.out, x, z);
  assert.ok(Math.abs(before.out - 3) < 0.25, `the stand is 3 m before the doors (${before.out.toFixed(2)})`);
  assert.ok(Math.abs(before.across) < threshold.half, `and square on to the doorway (${before.across.toFixed(2)} across)`);
  assert.equal(porch.floor(x, z, 0), GANTRY.platform.y, 'on the gangway, at the sill\'s height');
  assert.ok(Math.abs(y - GANTRY.platform.y - plan.eye) < 1e-9, 'with the eye a standing height over it');
  assert.ok(!fenced(x, z, GANTRY.platform.y), 'clear of the rails and the collar');
  // The doors are what it looks at, and the gangway is floor all the way to them once they are open.
  const sight = doorwayOf(threshold.ship, threshold.out, porch.look[0], porch.look[2]);
  assert.ok(Math.abs(sight.out) < 0.01 && Math.abs(sight.across) < threshold.half, 'it looks at the doorway');
  assert.ok(porch.look[1] > threshold.ship[1] && porch.look[1] < threshold.ship[1] + threshold.high, 'between its sill and its head');
  for (let k = 0; k <= 20; k += 1) {
    const at = x + ((threshold.ship[0] - x) * k) / 20;
    assert.equal(porch.floor(at, z, 1), GANTRY.platform.y, `floor at x ${at.toFixed(2)}`);
    assert.ok(!fenced(at, z, GANTRY.platform.y), `nothing in the way at x ${at.toFixed(2)}`);
  }
  // Getting out: on the deck, off the ramp's foot and to port of it, clear of the newel posts.
  const [ex, ey, ez] = porch.exit;
  assert.equal(porch.floor(ex, ez, 0), 0, 'the exit is on the deck');
  assert.ok(Math.abs(ey - plan.eye) < 1e-9, 'at a standing eye');
  assert.ok(ez > GANTRY.foot && ex < GANTRY.x[0], 'past the ramp\'s foot, to port of it');
  assert.ok(!fenced(ex, ez, 0), 'clear of every block');
});

test('A continuous outward stride from the chamber crosses onto the docked gangway', () => {
  const { threshold, porch } = plan;
  const map = hullMap(plan);
  for (const stride of [0.033, 0.135, 0.275, 5.5 * 0.05 * threshold.scale]) {
    for (const z of [-0.4, 0, 0.4]) {
      const standing = (x, z) => standAt(plan, x, z, 0, true);
      let feet = { x: -3.35, y: 0, z };
      while (feet.x >= threshold.room[0]) {
        const next = walkStep(feet, -stride, 0, standing, plan);
        assert.ok(next && next.x < feet.x, `outward stride ${stride} stops at ${feet.x}, ${z}`);
        feet = next;
      }
      const [x, y, lateral] = map.toShip([feet.x, feet.y, feet.z]);
      assert.equal(porch.floor(x, lateral, 1), y);
      assert.equal(standAt(plan, feet.x, feet.z, 0), null);
    }
  }
});

test("Rocinante's plan has its six decks as areas, then the cargo access and the decks below, one to a zone", () => {
  assert.deepEqual(plan.areas.map((area) => area.zone), [...ORDER, 'cargo', 'shop', 'engineering']);
});

test('Rocinante has one helm seat, a depart and a home control, and no two controls share an id', () => {
  assert.equal(controls.filter((control) => control.act === 'sit' && control.seat?.helm).length, 1);
  assert.ok(controls.some((control) => control.act === 'depart'));
  assert.ok(controls.some((control) => control.act === 'home'));
  assert.equal(new Set(controls.map((control) => control.id)).size, controls.length);
});

test("Every one of Rocinante's ladders and lifts sets the owner down on a floor of the deck it goes to", () => {
  for (const control of controls.filter((control) => control.act === 'go')) {
    const [x, y, z] = control.to.at;
    assert.ok(standAt(plan, x, z, y), `${control.id} lands at ${control.to.at}`);
    assert.ok(Object.values(DECKS).includes(y), `${control.id} lands on a deck`);
  }
});

// What lies behind each door that is opened and not gone through: a floor to walk onto, a cupboard with
// its things in it, or the open hull.
const BEHIND = Object.fromEntries(Object.entries(CABINS.rooms).map(([name, { stand }]) => [`cabins-${name}`, { area: 'cabins', at: stand }]));
const CUPBOARDS = ['airlock-suit', 'airlock-suit-nagata', 'airlock-suit-kamal', 'airlock-suit-burton', 'airlock-guns'];
const OUTSIDE = ['cargo-hatch'];

test("Every door, hatch and ladder worked aboard Rocinante leads to an area with a floor, no two on a deck to the same place, and the doors shut for good are worked by nothing", () => {
  const scene = new THREE.Scene();
  rocinante.interior.build(scene, {});
  scene.updateMatrixWorld(true);
  const boxOf = (name) => new THREE.Box3().setFromObject(scene.getObjectByName(name));
  const deckOf = (name) => {
    let at = scene.getObjectByName(name);
    while (!at.userData.zone) at = at.parent;
    return at.userData.zone;
  };
  const ids = plan.areas.map((area) => area.id);
  const landings = new Map();
  let ways = 0;
  for (const { id, part, act, kind, to } of controls) {
    if (act === 'go') {
      const [x, y, z] = to.at;
      const there = standAt(plan, x, z, y);
      assert.ok(there && ids.includes(there.area), `${id} leads to ${there?.area}`);
      ways += 1;
      // The lift's door and its board are two ways to press one lift, and it opens where a ladder does.
      if (/-lift/.test(id)) continue;
      const landing = `${deckOf(part)} to ${to.at.join()}`;
      assert.ok(!landings.has(landing), `${id} and ${landings.get(landing)} go to the same place`);
      landings.set(landing, id);
    } else if (kind === 'door' && !CUPBOARDS.includes(id) && !OUTSIDE.includes(id)) {
      const behind = BEHIND[id];
      assert.ok(behind, `${id} opens on something named here`);
      assert.equal(standAt(plan, behind.at[0], behind.at[2], behind.at[1])?.area, behind.area, `${id} opens on a floor`);
    }
  }
  assert.ok(ways > 20 && landings.size > 12);
  for (const id of [...CUPBOARDS, ...OUTSIDE, ...Object.keys(BEHIND)]) assert.ok(controls.some((c) => c.id === id), `${id} is still a door`);
  const shut = ['door_far', 'door_entry', 'entry'];
  for (const door of shut) for (const { id, part } of controls) assert.ok(!boxOf(part).intersectsBox(boxOf(door)), `${id} is on ${door}, which is shut for good`);
});

// A lift's control worked from where the lift sets the owner down on its deck, a tick at a time as
// the cabin does it: the climb's path, the control's move, then the spine's idle. `seen` is told each
// tick { p, t, feet }. Gives the seconds until the doors have opened at the other end.
const spine = await import('./spine.js');
let pressed = 0;
function rideLift(room, id, seen = () => {}) {
  const control = controls.find((c) => c.id === id);
  const { to, seconds } = control;
  const deck = STOPS.find((stop) => id.startsWith(`${stop}-lift`));
  const start = controls.find((c) => c.to?.how === 'climb' && c.id.includes('-lift') && c.to.at[1] === DECKS[deck]).to;
  const feet = { x: start.at[0], y: start.at[1], z: start.at[2], yaw: LIFTS[deck].out + Math.PI, pitch: 0 };
  const from = [feet.x, feet.y, feet.z];
  const span = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  const split = span(from, to.from) / (span(from, to.from) + span(to.from, to.at));
  const began = room.spine.now + 1;
  pressed += 1;
  for (let t = 0; t < seconds + 3; t += 1 / 60) {
    const p = Math.min(1, t / seconds);
    const k = p * p * (3 - 2 * p);
    const [a, b, j] = k < split ? [from, to.from, k / split] : [to.from, to.at, (k - split) / (1 - split)];
    [feet.x, feet.y, feet.z] = a.map((v, i) => v + (b[i] - v) * j);
    if (t - 1 / 60 < seconds) control.move(p, room, { on: true, count: pressed });
    spine.idle(began + t, room.spine, { phase: 'docked', zone: deck, feet });
    seen({ p, t, feet });
  }
  return seconds + DOORS_OPEN;
}

test("Rocinante's lift stops at every deck it has a door on, and from each goes to every other", () => {
  assert.deepEqual(STOPS, ORDER.filter((deck) => deck !== 'cockpit'));
  const scene = new THREE.Scene();
  rocinante.interior.build(scene, {});
  for (const from of STOPS) {
    const zone = scene.getObjectByName(`zone:${from}`);
    for (const to of STOPS.filter((deck) => deck !== from)) {
      const control = controls.find((c) => c.id === `${from}-lift-${to}`);
      assert.equal(control.to.at[1], DECKS[to], `${control.id} goes to ${to}`);
      assert.match(control.label, STOPS.indexOf(to) > STOPS.indexOf(from) ? /^Lift: up to / : /^Lift: down to /);
      assert.ok(zone.getObjectByName(control.part), `${control.part} is on ${from}`);
    }
  }
});

test("Rocinante's lift takes longer the more decks it crosses, about 1.2 seconds a deck and 7 at the most, and no way aboard moves the owner over more than one deck in under 2 seconds", () => {
  const crossed = (from, to) => Math.abs(STOPS.indexOf(from) - STOPS.indexOf(to));
  const times = [];
  for (const from of STOPS) {
    for (const to of STOPS.filter((deck) => deck !== from)) {
      const { seconds, to: way } = controls.find((c) => c.id === `${from}-lift-${to}`);
      assert.equal(seconds, way.seconds);
      (times[crossed(from, to)] ??= new Set()).add(Math.round(seconds * 1000) / 1000);
    }
  }
  const ridden = times.slice(1).map((set) => [...set]);
  assert.ok(ridden.every((set) => set.length === 1), 'the same whichever decks they are');
  for (let i = 1; i < ridden.length; i += 1) assert.ok(Math.abs(ridden[i][0] - ridden[i - 1][0] - 1.2) < 1e-6);
  assert.ok(ridden.at(-1)[0] + DOORS_OPEN <= 7.001);

  const scene = new THREE.Scene();
  rocinante.interior.build(scene, {});
  const levels = ['engineering', 'shop', ...ORDER];
  const levelOf = (y) => levels.reduce((best, deck) => (Math.abs(DECKS[deck] - y) < Math.abs(DECKS[best] - y) ? deck : best));
  for (const { id, part, to } of controls.filter((c) => c.act === 'go')) {
    let zone = scene.getObjectByName(part);
    while (!zone.userData.zone) zone = zone.parent;
    const home = { cargo: 'galley' }[zone.userData.zone] ?? zone.userData.zone;
    const decks = Math.abs(levels.indexOf(home) - levels.indexOf(levelOf(to.at[1])));
    assert.ok(decks <= 1 || (to.seconds ?? 0) >= 2, `${id} crosses ${decks} decks in ${to.seconds} s`);
  }
});

test("Rocinante's lift carries the owner in a shut car that names each deck it passes, and leaves every deck as it was", () => {
  const scene = new THREE.Scene();
  const room = rocinante.interior.build(scene, {});
  spine.idle(0, room.spine, { phase: 'docked', zone: 'airlock' });
  const { car, lifts } = room.spine;
  const said = [];
  const { read } = car;
  car.read = (now) => { if (said.at(-1) !== now.name) said.push(now.name); read(now); };
  let gate = 1;
  const { open } = car;
  car.open = (k) => { gate = k; open(k); };
  const look = () => {
    const shown = [];
    scene.traverse((o) => shown.push(o.visible, o.geometry?.index?.count ?? 0));
    return JSON.stringify([shown, Object.values(lifts).map((leaves) => leaves.map((leaf) => leaf.position.x.toFixed(6)))]);
  };
  spine.idle(0.5, room.spine, { phase: 'docked', zone: 'airlock' });
  const before = look();
  for (const [from, to] of STOPS.flatMap((a) => STOPS.filter((b) => b !== a).map((b) => [a, b]))) {
    said.length = 0;
    let shutAt = null;
    let openAt = null;
    const all = rideLift(room, `${from}-lift-${to}`, ({ p, t, feet }) => {
      if (gate <= 0 && p < 1) shutAt ??= t;
      if (p === 1 && gate >= 0.999) openAt ??= t;
      const [low, high] = [DECKS[from], DECKS[to]].sort((a, b) => a - b);
      if (feet.y > low + 1 && feet.y < high - 1) {
        assert.ok(car.root.visible, 'the car is there');
        assert.ok(Math.hypot(car.root.position.x - feet.x, car.root.position.y - feet.y, car.root.position.z - feet.z) < 1e-6, 'round the owner');
      }
      if (feet.y > low + 2 && feet.y < high - 1) assert.ok(gate < 0.5, `its doors are shutting or shut between ${from} and ${to}`);
    });
    const [a, b] = [STOPS.indexOf(from), STOPS.indexOf(to)];
    const between = STOPS.slice(Math.min(a, b), Math.max(a, b) + 1).map((deck) => LIFTS[deck].name);
    assert.deepEqual(said, a < b ? between : between.reverse(), `${from} to ${to}`);
    assert.ok(shutAt !== null && openAt !== null && Math.abs(openAt - all) < 0.06, `the doors open at ${openAt}, ${all} s in`);
    assert.equal(look(), before, `${from} and ${to} are as they were`);
  }
});

test("Rocinante's burn flips end over end only between the burns, and the drive is cut through the flip", () => {
  for (let p = 0; p <= 0.48; p += 0.01) assert.ok(Math.abs(stage(p).flip) < 1e-9, `flip at ${p}`);
  for (let p = 0.6; p <= 1; p += 0.01) assert.ok(Math.abs(stage(p).flip - Math.PI) < 1e-9, `flip at ${p}`);
  for (let p = 0.43; p <= 0.59; p += 0.01) assert.ok(stage(p).push < 1e-9, `push at ${p}`);
  assert.ok(stage(0.25).push > 0.99 && stage(0.75).push > 0.99);
  assert.ok(stage(0.42).speed > 0.99 && stage(1).speed < 1e-3);
  assert.deepEqual(stage(0.37), stage(0.37));
});

test('Rocinante launches unstretched under one directional drive and goes cold on return', async () => {
  const { buildShip } = await import('../index.js');
  const { createSorties } = await import('../../sorties.js');
  const { planBowl } = await import('../../bowl.js');
  const scene = new THREE.Scene();
  const craft = buildShip('rocinante');
  const { min, max } = new THREE.Box3().setFromObject(craft);
  const foot = { minX: min.x, maxX: max.x, minZ: min.z, maxZ: max.z, top: max.y, below: Math.max(0, -min.y) };
  // A hangar with the Rocinante alone in it, its way out laid through the hall as in the game.
  const slots = ['hub', 'near-left', 'near-right', 'far-left', 'far-right'];
  const plan = planBowl(slots.map((slot) => ({ id: slot === 'near-left' ? 'test' : slot, slot, ships: slot === 'near-left' ? ['rocinante'] : [] })), () => foot);
  const berth = plan.berths.find((entry) => entry.id === 'rocinante');
  const anchor = new THREE.Group();
  anchor.position.set(berth.x, berth.y, berth.z);
  anchor.rotation.set(0, berth.yaw, 0);
  scene.add(anchor);
  anchor.add(craft);
  const fleet = {
    berths: () => [{ machine: 'test', id: 'rocinante', berth, craft, anchor }],
    plan: () => plan,
  };
  const sorties = createSorties(scene, fleet, { shadow: () => {} });
  const key = 'test:rocinante';
  assert.ok(sorties.launch(key, 'test system'));
  const cruise = (state) => {
    for (let second = 0; second < 40 && sorties.track(key).state !== state; second += 1) sorties.tick(1, second);
    assert.equal(sorties.track(key).state, state);
  };
  cruise('jumping');
  sorties.tick(0.3, 40);
  assert.deepEqual(craft.scale.toArray(), [1, 1, 1]);
  assert.equal(craft.getObjectByName('epstein-plume').visible, true);
  cruise('away');
  const withoutFlash = scene.children.length;
  assert.ok(sorties.recall(key));
  assert.equal(scene.children.length, withoutFlash, 'recall adds no departure flash or streak');
  sorties.tick(0.3, 41);
  assert.deepEqual(craft.scale.toArray(), [1, 1, 1]);
  cruise('docked');
  assert.equal(craft.getObjectByName('epstein-plume').visible, false);
});

test('The active Epstein jet extends down the drive axis', () => {
  const group = new THREE.Group();
  const parts = rocinante.build(group, kit(rocinante.accent, rocinante.paint));
  const flight = rocinante.interior.flight;
  assert.equal(flight.stretch, false);
  assert.equal(flight.burst, false);
  const plume = group.getObjectByName('epstein-plume');
  assert.equal(plume.visible, false);
  flight.burn(parts, 1);
  assert.equal(plume.visible, true);
  const hot = new THREE.Box3().setFromObject(plume);
  const size = hot.getSize(new THREE.Vector3());
  assert.ok(hot.max.y < 0.3 && size.y > size.x * 2);
  flight.burn(parts, 0);
  assert.equal(plume.visible, false);
});

test('The level boarding tube belongs to the berth and meets the exterior sill', () => {
  const group = new THREE.Group();
  rocinante.build(group, kit(rocinante.accent, rocinante.paint));
  const tunnel = group.getObjectByName('roci-boarding-tube');
  assert.ok(tunnel?.parent.userData.ground);
  const [x, y, z] = plan.threshold.ship;
  for (const step of [0, 0.35, 0.85, 1.35]) assert.equal(plan.porch.floor(x - step, z, 1), y);
});

test("Rocinante's files draw nothing by chance or by the clock", () => {
  const files = ['../rocinante.js', ...readdirSync(here).filter((name) => name.endsWith('.js'))];
  for (const file of files) {
    const source = readFileSync(path.join(here, file), 'utf8');
    assert.ok(!/Math\.random|\bDate\b/.test(source), file);
  }
});

test("Rocinante's airlock doors shut give back the whole hull, and both pairs inside meet", () => {
  const scene = new THREE.Scene();
  const room = rocinante.interior.build(scene, {});
  const hull = rocinante.build(new THREE.Group(), kit(rocinante.accent, rocinante.paint));
  rocinante.interior.doors(1, hull, room);
  assert.ok(hull.opened.visible && hull.crossing.every((mesh) => !mesh.visible));
  assert.ok(room.airlock.outer.every((leaf) => leaf.position.x === 0));
  rocinante.interior.doors(0, hull, room);
  assert.ok(!hull.opened.visible && hull.crossing.every((mesh) => mesh.visible));
  scene.updateMatrixWorld(true);
  for (const pair of [room.airlock.outer, room.airlock.inner]) {
    const [left, right] = pair.map((leaf) => new THREE.Box3().setFromObject(leaf));   // across the doorway, which is the room's z
    assert.ok(Math.abs(left.max.z - right.min.z) < 0.02, `the leaves meet (${left.max.z.toFixed(3)}, ${right.min.z.toFixed(3)})`);
  }
});

test("Rocinante's airlock doors never stand before the status panel, its keys or the deck's other controls, however far open", () => {
  const scene = new THREE.Scene();
  const room = rocinante.interior.build(scene, {});
  const { model: { root, nodes }, inner, outer } = room.airlock;
  const glass = flatGlass(nodes.screen_status, 'screen_status');
  const ray = new THREE.Raycaster();
  const struck = (from, to) => {
    const [a, b] = [from, to].map((at) => new THREE.Vector3(...at).applyMatrix4(root.matrixWorld));
    ray.far = a.distanceTo(b);
    ray.set(a, b.sub(a).normalize());
    return ray.intersectObjects([...inner, ...outer], true)[0];
  };
  scene.updateMatrixWorld(true);
  const middle = (name) => root.worldToLocal(new THREE.Box3().setFromObject(root.getObjectByName(name)).getCenter(new THREE.Vector3())).toArray();
  const keys = ['inner-open', 'inner-close', 'outer-open', 'outer-close'].map((key) => middle(`roci-airlock-${key}`));
  const others = ['roci-cycle', 'roci-shop-down', 'roci-ladder-down-airlock', 'roci-lift-airlock'].map(middle);
  let checked = 0;
  for (const side of ['inner', 'outer']) {
    for (let step = 0; step <= 20; step += 1) {
      for (const pair of ['inner', 'outer']) roomDoors(pair === side ? step / 20 : 0, room.airlock, pair);
      scene.updateMatrixWorld(true);
      const clear = (from, to, what) => {
        const hit = struck(from, to);
        checked += 1;
        assert.ok(!hit, `${side} doors ${step * 5}% open: ${hit?.object.parent.name} stands before ${what}`);
      };
      // Straight through the panel, from half a metre before its glass to 6 cm behind it: the leaf
      // parks in the slot behind the panel, 7 cm back at the nearest.
      for (let u = -0.08; u < 1.1; u += 0.1) {
        for (let v = -0.02; v < 1.04; v += 0.08) {
          const [before, behind] = [0.5, -0.06].map((off) => glass.point(u, v).map((x, d) => x + glass.out[d] * off));
          clear(before, behind, `the panel at ${u.toFixed(2)}, ${v.toFixed(2)}`);
        }
      }
      for (const eye of [[-0.62, 1.68, 2.42], [0, 1.65, 2.2], [0.3, 1.65, 1.6]]) for (const key of keys) clear(eye, key, 'a key');
      for (const at of others) clear([0, 1.65, 4.9], at, 'a control of the suit store');
      clear([0.75, 1.65, 4.9], [1.077, 1.55, 3.80], 'the suit board');
    }
  }
  assert.ok(checked > 5000);
});

test("Rocinante closes each door before equalizing to open the other", () => {
  const room = rocinante.interior.build(new THREE.Scene(), {});
  const { lock } = room.airlock;
  const { airlock } = rocinante.interior;
  const context = { feet: { x: LOCKERS.inner - 1.6, y: 0, z: 0.2, yaw: 0 }, where: 'room', still: true, requested: false };
  const press = (id, count = 1) => controls.find((control) => control.id === `airlock-${id}`).move(0, room, { count });
  const tick = () => {
    airlock.advance(0.02, room, context);
    assert.equal(lock.inner * lock.outer, 0);
    assert.equal(airlock.allows(room, LOCKERS.inner, 0, 0), lock.inner >= 0.99);
  };
  press('outer-open');
  for (let i = 0; i < 100; i += 1) tick();
  assert.equal(lock.outer, 1);
  press('inner-close');
  tick();
  assert.equal(lock.outer, 1);
  press('inner-open');
  let sealed = false;
  for (let i = 0; i < 130; i += 1) {
    tick();
    if (lock.equalizing) {
      assert.equal(lock.inner + lock.outer, 0);
      sealed ||= lock.pressure > 0 && lock.pressure < 1;
    }
  }
  assert.equal(sealed, true);
  assert.equal(lock.inner, 1);
  press('inner-close', 2);
  for (let i = 0; i < 30; i += 1) tick();
  assert.equal(lock.inner, 0);
  assert.equal(lock.outer, 0);
});

test("Rocinante's outer doors open for anyone in the tube beyond them, whichever way they face", () => {
  const room = rocinante.interior.build(new THREE.Scene(), {});
  for (const yaw of [-Math.PI / 2, 0, Math.PI / 2]) {
    Object.assign(room.airlock.lock, { inner: 0, outer: 0.4, pressure: 1, want: null, automatic: null });
    for (let i = 0; i < 100; i += 1) rocinante.interior.airlock.advance(0.02, room, { feet: { x: LOCKERS.outer - 0.7, y: 0, z: 0, yaw }, where: 'room', still: true, requested: false });
    assert.equal(room.airlock.lock.outer, 1);
  }
});

test("Rocinante's room controls animate the exterior fittings while aboard", () => {
  const room = rocinante.interior.build(new THREE.Scene(), {});
  const hull = rocinante.build(new THREE.Group(), kit(rocinante.accent, rocinante.paint));
  const use = (id, progress, on) => controls.find((control) => control.id === id).move(progress, room, { on, count: 1 });
  use('cargo-hatch', 0, true);
  use('ops-pdc', 0.3, true);
  rocinante.idle(0, hull, {}, room);
  rocinante.idle(0.45, hull, {}, room);
  assert.ok(room.service.cargo.lid.rotation.x < -0.5);
  assert.ok(hull.cargoLid.rotation.x < -0.5);
  assert.ok(hull.torpedo.visible);
  use('cargo-hatch', 0, false);
  use('ops-pdc', 1, true);
  rocinante.idle(0.90, hull, {}, room);
  assert.equal(Math.abs(hull.cargoLid.rotation.x), 0);
  assert.equal(hull.torpedo.visible, false);
});

test("Rocinante's landing panes use named rendered cameras and the braking scene reveals terrain", () => {
  const scene = new THREE.Scene();
  rocinante.interior.build(scene, {});
  const names = new Set();
  scene.traverse((part) => {
    if (part.userData.view) {
      assert.equal(part.userData.outside, 'screen');
      names.add(part.userData.view);
    }
  });
  assert.deepEqual([...names].sort(), Object.keys(SCREEN.views).sort());
  assert.equal(new Set(Object.values(SCREEN.views).map(({ look }) => look.join(','))).size, names.size);
  const landing = flightScene({ outbound: false });
  landing.frame(0.42);
  assert.equal(landing.scene.fog, null);
  landing.frame(0.86);
  assert.ok(landing.scene.fog);
  const camera = new THREE.PerspectiveCamera();
  assert.equal(landing.observe(0.8, camera), false);
  assert.equal(landing.observe(0.9, camera), true);
  const wake = landing.scene.getObjectByName('epstein-descent-wake');
  assert.ok(wake?.parent?.visible);
  assert.equal(wake.parent.children.find((child) => child.userData.ground)?.visible, false);
  const gear = wake.parent.children.find((child) => child.userData.gear);
  assert.ok(gear);
  assert.equal(gear.visible, false);
  assert.ok(new THREE.Box3().setFromObject(wake).max.y > wake.parent.position.y + 30);
  const high = wake.parent.position.y;
  assert.equal(landing.observe(0.99, camera), true);
  assert.ok(wake.parent.position.y < high);
  assert.ok(gear.visible && gear.scale.y > 0.5);
  landing.frame(0.99, camera);
  assert.equal(wake.parent.visible, false);
  landing.dispose();
});

test("Rocinante's cockpit shows the model's own hull pictures on the berth and the live cameras away from it, the telescope's always", () => {
  const scene = new THREE.Scene();
  const room = rocinante.interior.build(scene, {});
  const hull = rocinante.build(new THREE.Group(), kit(rocinante.accent, rocinante.paint));
  const zone = scene.getObjectByName('zone:cockpit');
  const views = [];
  zone.traverse((part) => part.userData.view && views.push(part));
  assert.equal(views.length, 5);
  for (const [t, drive, live] of [[1, {}, false], [2, { phase: 'orbit', outside: 'orbit' }, true], [3, { phase: 'land', outside: 'hangar' }, false]]) {
    rocinante.idle(t, hull, {}, room, drive);
    assert.ok(views.every(({ visible }) => visible === live), JSON.stringify(drive));
    assert.ok(zone.getObjectByName('roci-scope').visible);
  }
});

test("Rocinante's ops shows the cockpit's colour hull pictures on the berth and the live cameras away from it", () => {
  const scene = new THREE.Scene();
  const room = rocinante.interior.build(scene, {});
  const hull = rocinante.build(new THREE.Group(), kit(rocinante.accent, rocinante.paint));
  const [views, stills] = [[], []];
  scene.getObjectByName('zone:ops').traverse((part) => {
    if (part.userData.view) views.push(part);
    if (part.name.startsWith('roci-ops-still-')) stills.push(part);
  });
  assert.equal(views.length, 4);
  assert.equal(stills.length, 4);
  for (const [t, drive, live] of [[1, {}, false], [2, { phase: 'orbit', outside: 'orbit' }, true], [3, { phase: 'land', outside: 'hangar' }, false]]) {
    rocinante.idle(t, hull, {}, room, drive);
    assert.ok(views.every(({ visible }) => visible === live), JSON.stringify(drive));
    assert.ok(stills.every(({ visible }) => visible === !live), JSON.stringify(drive));
  }
  // Each lies on the part of the sheet that the cockpit's own display is drawn from.
  const span = (mesh) => ['getX', 'getY'].map((get) => {
    const { uv } = mesh.geometry.attributes;
    const all = Array.from({ length: uv.count }, (_, i) => uv[get](i));
    return [Math.min(...all), Math.max(...all)];
  });
  const cockpit = scene.getObjectByName('zone:cockpit');
  for (const [display, names] of [['screen_5', ['landing']], ['screen_1', ['port', 'nadir', 'starboard']]]) {
    let glass = null;
    cockpit.getObjectByName(display).traverse((part) => { if (part.material?.name === 'screen_glass') glass = part; });
    const whole = span(glass);
    for (const name of names) {
      span(stills.find((still) => still.name.endsWith(name))).forEach(([low, high], d) => {
        assert.ok(low > whole[d][0] && high < whole[d][1], `${name} ${low} to ${high} on ${display}'s ${whole[d]}`);
      });
    }
  }
});

test("Rocinante's galley passage is walked as far as its arch and only looked into past it", () => {
  const on = (x, z) => { const at = inGalley([x, 0, z]); return !!standAt(plan, at[0], at[2], at[1]); };
  for (const x of [2.2, 2.55, 2.9]) {
    assert.ok(on(x, 4.6));
    for (let z = 4.8; z < 9; z += 0.2) assert.ok(!on(x, z), `${x}, ${z}`);
  }
});

test("Rocinante's suit lockers and gun locker swing open on one click and shut on the next", () => {
  const scene = new THREE.Scene();
  const room = rocinante.interior.build(scene, {});
  const own = room.airlock;
  const press = (id, on) => controls.find((control) => control.id === id).move(1, room, { on, count: on ? 1 : 2 });
  for (const id of ['airlock-suit', 'airlock-suit-nagata', 'airlock-suit-kamal', 'airlock-suit-burton', 'airlock-guns']) {
    assert.ok(scene.getObjectByName(controls.find((control) => control.id === id).part), `${id} has its part in the room`);
  }
  press('airlock-suit', true);
  assert.ok(own.bays.holden.hinge.rotation.y > 1.5 && own.bays.nagata.hinge.rotation.y === 0);
  press('airlock-suit', false);
  assert.equal(own.bays.holden.hinge.rotation.y, 0);
  press('airlock-guns', true);
  assert.ok(own.guns.every((leaf) => Math.abs(leaf.rotation.y) > 1.5));
  assert.ok(own.guns[0].rotation.y * own.guns[1].rotation.y < 0, 'the two leaves swing apart');
  press('airlock-guns', false);
  assert.ok(own.guns.every((leaf) => leaf.rotation.y === 0));
});

test("Rocinante's gun locker is shut before the deck hatch's lid lifts, and opens again on its next click", () => {
  const scene = new THREE.Scene();
  const room = rocinante.interior.build(scene, {});
  const own = room.airlock;
  const move = (id, p, on, count) => controls.find((control) => control.id === id).move(p, room, { on, count });
  const lid = scene.getObjectByName('floor_hatch');
  const boxOf = (object) => new THREE.Box3().setFromObject(object);
  move('airlock-guns', 1, true, 1);
  assert.equal(own.gunsOpen, 1);
  let highest = 0;
  for (let p = 0; p <= 1.0001; p += 0.02) {
    move('shop-down', Math.min(1, p), true, 1);
    scene.updateMatrixWorld(true);
    highest = Math.max(highest, boxOf(lid).max.y);
    if (own.hatch.rotation.z > 0) for (const leaf of own.guns) assert.ok(!boxOf(leaf).intersectsBox(boxOf(lid)), `the lid meets a leaf at ${p.toFixed(2)}`);
  }
  assert.ok(highest > 0.9, 'and the lid stands right up');
  assert.equal(own.gunsOpen, 0);
  assert.equal(own.hatch.rotation.z, 0);
  move('airlock-guns', 1, false, 2);
  assert.equal(own.gunsOpen, 1, 'one click opens it again');
  // Shut while it is still swinging open.
  move('airlock-guns', 0.9, true, 3);
  move('airlock-guns', 1, true, 3);
  move('airlock-guns', 0.5, false, 4);
  for (const p of [0, 0.1, 0.25, 0.5]) {
    move('shop-down', p, false, 2);
    move('airlock-guns', 0.5 + p, false, 4);
  }
  assert.equal(own.gunsOpen, 0);
});

test("Rocinante's suit board shows each bay open or sealed, drawn again only when that changes", () => {
  const room = rocinante.interior.build(new THREE.Scene(), {});
  const own = room.airlock;
  const { map } = own.board.material;
  const swing = (id, p, on) => controls.find((c) => c.id === id).move(p, room, { on, count: 1 });
  assert.deepEqual(own.suits, [false, false, false, false, false]);
  const drawn = map.version;
  swing('airlock-suit-kamal', 0.5, true);
  swing('airlock-suit-kamal', 1, true);
  assert.deepEqual(own.suits, [false, false, true, false, false]);
  assert.equal(map.version, drawn + 1);
  swing('airlock-suit-kamal', 1, false);
  assert.deepEqual(own.suits, [false, false, false, false, false]);
});

test("Rocinante's ways between rooms stand on the model's own doors and lids, which open as they are worked and shut again", () => {
  const scene = new THREE.Scene();
  const room = rocinante.interior.build(scene, {});
  const boxOf = (zone, name) => {
    scene.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(scene.getObjectByName(`zone:${zone}`).getObjectByName(name));
  };
  for (const [id, zone, node] of [['shop-down', 'airlock', 'floor_hatch'], ['galley-cargo', 'galley', 'cargo_door'], ['galley-up', 'galley', 'ladder'], ['galley-down', 'galley', 'ladder']]) {
    const { part, move } = controls.find((c) => c.id === id);
    const shut = boxOf(zone, node);
    assert.ok(shut.intersectsBox(boxOf(zone, part)), `${id} is worked on ${node}`);
    if (node === 'ladder') continue;
    move(0.5, room, { on: true, count: 1 });
    const open = boxOf(zone, node);
    if (node === 'floor_hatch') assert.ok(open.max.y > 0.9, 'the lid stands up on its hinge');
    else {
      const along = node === 'cargo_door' ? 'z' : 'x';            // the cargo door is in the passage's side wall
      assert.ok(open.min[along] >= shut.max[along] - 0.01, `${node} clears its doorway`);
    }
    move(1, room, { on: true, count: 1 });
    assert.ok(boxOf(zone, node).min.distanceTo(shut.min) < 1e-6, `${node} is shut again`);
  }
});

test("Rocinante's cargo door opens on the cargo access itself from either side, nothing standing in the way, and each room is seen through it only while it is open", () => {
  const scene = new THREE.Scene();
  const room = rocinante.interior.build(scene, {});
  const ray = new THREE.Raycaster();
  const seen = (zone) => seenFrom(plan, zone, () => true, 1).size;
  // Straight through the doorway at three heights and three places across it.
  const struck = () => {
    scene.updateMatrixWorld(true);
    const zones = ['galley', 'cargo'].map((id) => scene.getObjectByName(`zone:${id}`));
    const drawn = [];
    for (const zone of zones) zone.traverse((o) => { if (o.isMesh && [o.material].flat()[0].visible !== false && !(o.material.transparent && o.material.opacity === 0)) drawn.push(o); });
    return [0.3, 1.2, 1.9].flatMap((y) => [-0.38, 0, 0.38].map((z) => {
      const [from, to] = [inGalley([3.0, y, 1.7 + z]), GALLEY.toCargo.at];
      ray.set(new THREE.Vector3(...from), new THREE.Vector3(1, 0, 0));
      ray.far = to[0] - from[0];
      return ray.intersectObjects(drawn, false).length;
    }));
  };
  const lampsIn = () => room.galley.lights.filter((light) => light.position.x > 3.7).length;
  for (const id of ['galley-cargo', 'cargo-out']) {
    const { move, to } = controls.find((c) => c.id === id);
    assert.ok(struck().every((hits) => hits > 0), 'shut across the whole doorway');
    assert.deepEqual([seen('galley'), seen('cargo')], [1, 1]);
    // While the owner is carried past the door's plane it is wide open.
    for (const p of [0.3, 0.5, 0.7, 0.85]) {
      move(p, room, { on: true, count: 1 });
      assert.deepEqual(struck().filter(Boolean), [], `${id} at ${p}`);
      assert.deepEqual([seen('galley'), seen('cargo')], [2, 2]);
      assert.equal(lampsIn(), id === 'galley-cargo' ? 2 : 0, 'the room ahead is lit on the way in');
    }
    move(1, room, { on: true, count: 1 });
    assert.equal(lampsIn(), 0);
    assert.ok(standAt(plan, to.from[0], to.from[2], to.from[1]), `${id} starts through from a floor`);
  }
});

test("Rocinante's galley, crew deck and medical bay join their spawns to every fitting worked there", () => {
  const anchor = (id, name) => plan.areas.find((area) => area.id === id).anchors[name].at;
  const from = (id) => plan.areas.find((area) => area.id === id).spawn.at;
  const row = (label, id, to) => [label, plan, from(id)[1], [from(id)[0], from(id)[2]], [to[0], to[2]]];
  const stand = (id) => controls.find((c) => c.id === id).seat.stand;
  assert.deepEqual(missedJoins([
    ...legs('galley round the table to the coffee machine', DECKS.galley, [...[[-0.1, -0.45], [0, 1.0], [-2.4, 3.0], [-2.4, 5.6], [-2.1, 6.6]].map(([x, z]) => inGalley([x, 0, z])), anchor('galley', 'coffee')]),
    row('galley to the table', 'galley', anchor('galley', 'table')),
    row('galley to where the table stands the owner up', 'galley', stand('galley-table')),
    ...legs("crew deck through Holden's door into the cabin", DECKS.cabins, [CABINS.stand.at, inCabins([0.9, 0, 7.5]), inCabins([2.0, 0, 7.5]), anchor('cabins', 'holden'), stand('cabins-bunk')]),
    ...legs('crew deck past the ladder to the head and the lift', DECKS.cabins, [CABINS.stand.at, inCabins([-0.75, 0, 7.3]), inCabins([-0.75, 0, 9.0]), anchor('cabins', 'head'), CABINS.lift.at]),
    ...legs("crew deck through Kamal's door into his cabin", DECKS.cabins, [CABINS.stand.at, anchor('cabins', 'kamal'), CABINS.rooms.kamal.stand]),
    ...legs("crew deck through Burton's door into his cabin", DECKS.cabins, [CABINS.stand.at, anchor('cabins', 'burton'), CABINS.rooms.burton.stand]),
    ...legs('corridor into the head and its shower', DECKS.cabins, [anchor('cabins', 'head'), CABINS.rooms.head.stand, inCabins([-2.7, 0, 10.13]), inCabins([-3.06, 0, 10.13])]),
    row('medical bay to the autodoc', 'medbay', anchor('medbay', 'autodoc')),
    row('medical bay to where the bed stands the owner up', 'medbay', stand('medbay-bed')),
  ]), []);
});

test("Rocinante's galley, crew deck and medical bay controls each name a part in their own deck", () => {
  const scene = new THREE.Scene();
  rocinante.interior.build(scene, {});
  const decks = { airlock: ['airlock-cycle', 'airlock-inner-open', 'airlock-inner-close', 'airlock-outer-open', 'airlock-outer-close', 'shop-down'], shop: ['shop-up', 'shop-stair', 'shop-stair-down', 'engineering-down', 'shop-diagnostics'], engineering: ['engineering-up', 'reactor-status'], galley: ['galley-coffee', 'galley-comms', 'galley-table', 'galley-cargo', 'galley-up', 'galley-down', 'galley-lift'], cargo: ['cargo-out', 'cargo-hatch'], cabins: ['cabins-kamal', 'cabins-burton', 'cabins-head', 'cabins-holden', 'cabins-bunk'], medbay: ['medbay-autodoc', 'medbay-bed'] };
  for (const [zone, ids] of Object.entries(decks)) {
    for (const id of ids) {
      const control = controls.find((c) => c.id === id);
      assert.ok(control, `${id} is a control`);
      assert.ok(scene.getObjectByName(`zone:${zone}`).getObjectByName(control.part), `${id} has ${control.part} in ${zone}`);
    }
  }
});

test("Rocinante's cabin doors slide open on one click and back shut on the next", () => {
  const room = rocinante.interior.build(new THREE.Scene(), {});
  const { allows } = rocinante.interior.airlock;
  const slid = (name) => Math.abs(room.cabins.doors[name].leaf.position.z);
  const press = (name, on) => controls.find((c) => c.id === `cabins-${name}`).move(1, room, { on, count: 1 });
  for (const name of ['kamal', 'burton', 'head']) {
    const [x, y, z] = CABINS.rooms[name].door;
    const sill = inCabins([x + Math.sign(x) * 0.04, y, z]);
    const { room: behind } = room.cabins.doors[name];
    assert.equal(slid(name), 0);
    assert.ok(!allows(room, ...sill) && !behind.visible, `${name} is shut`);
    press(name, true);
    assert.ok(slid(name) > 0.9, `${name} opens the whole width of its doorway`);
    assert.ok(allows(room, ...sill) && behind.visible, `${name} is walked through and shows its room`);
    press(name, false);
    assert.equal(slid(name), 0, `${name} shuts`);
    assert.ok(!allows(room, ...sill));
  }
  // Holden's stands open until it is shut, and is not walked through while it is.
  const sill = inCabins([1.45, 0, 7.5]);
  assert.ok(slid('holden') > 0.9 && allows(room, ...sill));
  press('holden', true);
  assert.ok(slid('holden') === 0 && !allows(room, ...sill));
  press('holden', false);
  assert.ok(allows(room, ...sill));
});

test("Rocinante's corridor doors show a green lamp where a control opens them and a red one where they are shut for good", () => {
  const room = rocinante.interior.build(new THREE.Scene(), {});
  const { nodes } = room.cabins.model;
  const lampsOn = (leaf) => nodes[leaf].children.map((mesh) => mesh.material?.name).filter((name) => /^lamp(Ready|Locked)$/.test(name));
  const opened = Object.entries(CABINS.rooms).map(([name, { leaf }]) => {
    assert.ok(controls.some((c) => c.id === `cabins-${name}`), `${name} has a control`);
    return leaf;
  });
  const leaves = ['door_entry', ...Array.from({ length: 8 }, (_, i) => `door_cabin_${i + 1}`)];
  for (const leaf of leaves) assert.deepEqual(lampsOn(leaf), [opened.includes(leaf) ? 'lampReady' : 'lampLocked'], leaf);
  assert.deepEqual(lampsOn('door_end'), ['lampReady'], "the lift's is green: its keypad calls the car");
});

test("Rocinante's coffee machine pours into the cup and leaves it full, the stream run dry", () => {
  const room = rocinante.interior.build(new THREE.Scene(), {});
  const pour = controls.find((c) => c.id === 'galley-coffee');
  const coffee = room.galley.coffee;
  assert.ok(!coffee.cup.visible && !coffee.stream.visible);
  pour.move(0.5, room, { on: true, count: 1 });
  assert.ok(coffee.cup.visible && coffee.stream.visible && coffee.surface.visible);
  pour.move(1, room, { on: true, count: 1 });
  assert.ok(coffee.cup.visible && coffee.surface.visible && !coffee.stream.visible && !coffee.steam.visible);
  assert.ok(coffee.surface.position.y > 0.07, 'the cup is full');
});

test("Rocinante's autodoc shows its scan while one runs and what it found after, then goes back to rest", () => {
  const room = rocinante.interior.build(new THREE.Scene(), {});
  const run = controls.find((c) => c.id === 'medbay-autodoc');
  const { face } = room.medbay.scan;
  assert.equal(face.visible, false);
  run.move(0.5, room, { on: true, count: 1 });
  assert.equal(face.visible, true);
  run.move(1, room, { on: true, count: 1 });
  rocinante.idle(5, rocinante.build(new THREE.Group(), kit(rocinante.accent, rocinante.paint)), {}, room);
  assert.equal(face.visible, true);
  rocinante.idle(13, rocinante.build(new THREE.Group(), kit(rocinante.accent, rocinante.paint)), {}, room);
  assert.equal(face.visible, false);
});

test("Rocinante's ops is its Blender model: four couches to sit in, each over its own node, its lamps lit, and its doors on their own leaves", () => {
  const scene = new THREE.Scene();
  const room = rocinante.interior.build(scene, {});
  scene.updateMatrixWorld(true);
  const zone = scene.getObjectByName('zone:ops');
  for (const { control, node } of OPS.couches) {
    const { seat, part } = controls.find((c) => c.id === control);
    const box = new THREE.Box3().setFromObject(zone.getObjectByName(node)).expandByScalar(0.1);
    assert.ok(box.containsPoint(new THREE.Vector3(...seat.eye)), `${control}'s eye is in ${node}`);
    assert.ok(box.intersectsBox(new THREE.Box3().setFromObject(zone.getObjectByName(part))), `${part} is on ${node}`);
    assert.ok(standAt(plan, seat.stand[0], seat.stand[2], seat.stand[1]), `${control} stands the owner up on the floor`);
  }
  zone.traverse((mesh) => {
    if (!mesh.isMesh || !/^lamp/.test(mesh.material.name)) return;
    assert.ok(mesh.material.isMeshBasicMaterial, `${mesh.material.name} glows`);
    assert.equal(mesh.material.vertexColors, /^lamp(Frost|Lens)/.test(mesh.material.name), `${mesh.material.name} takes the light its corners carry only where that dies away`);
  });
  const boxOf = (name) => new THREE.Box3().setFromObject(zone.getObjectByName(name));
  const forward = boxOf(controls.find((c) => c.id === 'gantry-up').part);
  for (const name of ['hatch_cockpit', 'ladder_cockpit']) assert.ok(forward.containsPoint(boxOf(name).getCenter(new THREE.Vector3())), `the way up to the cockpit is worked on ${name}`);
  const [left, right] = ['door_entry_l', 'door_entry_r'].map((name) => zone.getObjectByName(name));
  let widest = 0;
  rideLift(room, 'ops-lift', ({ p }) => { if (p < 0.4) widest = Math.max(widest, Math.min(left.position.x, -right.position.x)); });
  assert.ok(widest > 0.7, 'door 36-A parts for the lift');
  assert.ok(Math.abs(left.position.x) + Math.abs(right.position.x) < 1e-9, 'and shuts behind it');
});

test("Rocinante's machine shop ladder stands straight under the suit store's hatch, and the entry door shuts its whole frame", () => {
  const scene = new THREE.Scene();
  rocinante.interior.build(scene, {});
  scene.updateMatrixWorld(true);
  const boxOf = (name) => new THREE.Box3().setFromObject(scene.getObjectByName(name));
  const hatch = boxOf('floor_hatch');
  const rungs = boxOf('roci-shop-up').getCenter(new THREE.Vector3());
  assert.ok(rungs.x > hatch.min.x && rungs.x < hatch.max.x && rungs.z > hatch.min.z && rungs.z < hatch.max.z, 'under the hatch');
  const shop = scene.getObjectByName('zone:shop');
  const drawn = [];
  shop.traverse((o) => { if (o.isMesh && [o.material].flat()[0].visible !== false) drawn.push(o); });
  const ray = new THREE.Raycaster();
  for (let x = -0.68; x <= 0.69; x += 0.02) {
    for (const y of [0.05, 0.6, 1.1, 1.7, 2.1, 2.19, 2.24]) {
      const [from, to] = [inShop([x, y, 1.2]), inShop([x, y, -0.05])];
      ray.set(new THREE.Vector3(...from), new THREE.Vector3(0, 0, -1));
      ray.far = from[2] - to[2];
      assert.ok(ray.intersectObjects(drawn, false).length, `nothing drawn at ${x.toFixed(2)}, ${y}`);
    }
  }
});

test("Rocinante's machine shop hatch is shut over its opening, is what the way down is worked on, and is walked over", () => {
  const scene = new THREE.Scene();
  rocinante.interior.build(scene, {});
  scene.updateMatrixWorld(true);
  const zone = scene.getObjectByName('zone:shop');
  const boxOf = (name) => new THREE.Box3().setFromObject(zone.getObjectByName(name));
  const { at: [x, y, z], half, node, pan } = SHOP.hatch;
  const plate = boxOf(node);
  const [low, high] = [[-1, -1], [1, 1]].map(([sx, sz]) => inShop([x + sx * half[0], y, z + sz * half[1]]));
  for (const [drawn, planned] of [[plate.min.x, low[0]], [plate.max.x, high[0]], [plate.min.z, low[2]], [plate.max.z, high[2]], [plate.max.y, high[1]]]) assert.ok(Math.abs(drawn - planned) < 0.01, `the plate's edge ${drawn} is where the plan has it, ${planned}`);
  assert.ok(plate.intersectsBox(boxOf(controls.find((c) => c.id === 'engineering-down').part)));
  const [px, py, pz] = inShop([x, pan, z]);
  assert.equal(standAt(plan, px, pz, DECKS.platform)?.y, py);
});

///////////////
// The floors and walls as drawn
///////////////

const NEAR = 0.1;                                   // the camera's near plane
const CLEAR = NEAR + 0.05;                          // how far the eye keeps from any drawn face
const STRIDE = 0.05;                                // one step of the probe's walk
const CELL = 0.5;                                   // the size of the cells the drawn faces are sorted into

// Every drawn triangle under `root` in world space, with the side it is drawn from, sorted into
// cells; and what can be asked of them: the nearest within a quarter metre of a point, the first
// one a short line passes through, and the floor a ray straight down meets.
function drawn(root) {
  root.updateMatrixWorld(true);
  const shown = (object) => {
    for (let at = object; at; at = at.parent) if (!at.visible) return false;
    return true;
  };
  const cells = new Map();
  const box = new THREE.Box3();
  root.traverse((object) => {
    const materials = [object.material].flat();
    // Hit boxes for pointing at controls are there but not drawn.
    if (!object.isMesh || !shown(object) || materials.every((m) => !m || m.visible === false || (m.transparent && m.opacity === 0))) return;
    const side = materials[0].side ?? THREE.FrontSide;
    const position = object.geometry.attributes.position;
    const index = object.geometry.index;
    const corner = (i) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(object.matrixWorld);
    const flip = object.matrixWorld.determinant() < 0;
    for (let i = 0; i + 2 < (index ? index.count : position.count); i += 3) {
      const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)];
      const face = { t: flip ? new THREE.Triangle(a, c, b) : new THREE.Triangle(a, b, c), side };
      box.setFromPoints([a, b, c]).expandByScalar(0.26);
      for (let x = Math.floor(box.min.x / CELL); x <= Math.floor(box.max.x / CELL); x += 1) {
        for (let y = Math.floor(box.min.y / CELL); y <= Math.floor(box.max.y / CELL); y += 1) {
          for (let z = Math.floor(box.min.z / CELL); z <= Math.floor(box.max.z / CELL); z += 1) {
            const key = `${x},${y},${z}`;
            if (!cells.has(key)) cells.set(key, []);
            cells.get(key).push(face);
          }
        }
      }
    }
  });
  const cellAt = (x, y, z) => cells.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)},${Math.floor(z / CELL)}`) ?? [];
  const spare = new THREE.Vector3();
  const ray = new THREE.Ray();
  const hit = (face, origin, way, far) => {
    ray.set(origin, way);
    let at = face.side !== THREE.BackSide ? ray.intersectTriangle(face.t.a, face.t.b, face.t.c, true, spare) : null;
    if (!at && face.side !== THREE.FrontSide) at = ray.intersectTriangle(face.t.c, face.t.b, face.t.a, true, spare);
    const d = at ? at.distanceTo(origin) : Infinity;
    return d <= far ? d : null;
  };
  return {
    nearest(p) {
      let best = Infinity;
      for (const face of cellAt(p.x, p.y, p.z)) best = Math.min(best, face.t.closestPointToPoint(p, spare).distanceTo(p));
      return best;
    },
    through(a, b) {
      const way = b.clone().sub(a);
      const far = way.length();
      const mid = a.clone().add(b).multiplyScalar(0.5);
      return far > 1e-6 && cellAt(mid.x, mid.y, mid.z).some((face) => hit(face, a, way.clone().normalize(), far) !== null);
    },
    floor(x, y, z) {
      const origin = new THREE.Vector3(x, y + 0.5, z);
      const down = new THREE.Vector3(0, -1, 0);
      let best = Infinity;
      for (let level = y + 0.5; level >= y - 0.5 - CELL; level -= CELL) {
        for (const face of cellAt(x, level, z)) best = Math.min(best, hit(face, origin, down, 1.0) ?? Infinity);
      }
      return best === Infinity ? null : y + 0.5 - best;
    },
  };
}

// The floor under a foot set down at (x, z), for a deck of modelled grating, whose bars leave holes
// narrower than a foot: the drawn floor nearest `y` of those under a foot's sole.
function underfoot(faces, x, y, z) {
  let best = null;
  for (const [dx, dz] of [[0, 0], ...[0.03, 0.045, 0.06, 0.08, 0.1].flatMap((r) => Array.from({ length: 16 }, (_, k) => [r * Math.cos(k * Math.PI / 8), r * Math.sin(k * Math.PI / 8)]))]) {
    const floor = faces.floor(x + dx, y, z + dz);
    if (floor !== null && (best === null || Math.abs(floor - y) < Math.abs(best - y))) best = floor;
    if (best !== null && Math.abs(best - y) <= 0.02) break;
  }
  return best;
}

// Walk from `start` in sixteen headings until stopped or `steps` strides on, by the engine's own
// step; every place the eye comes too near a drawn face, or the line of the feet or the eye passes
// through one, is put in `bad`.
function probeWalks(start, { faces, standing, eyeAt, bound, steps, bad, where }) {
  for (let h = 0; h < 16; h += 1) {
    const a = (h / 16) * 2 * Math.PI;
    const feet = { x: start[0], y: start[1], z: start[2] };
    let eye = eyeAt(feet);
    for (let i = 0; i < steps; i += 1) {
      const next = walkStep(feet, Math.sin(a) * STRIDE, Math.cos(a) * STRIDE, (x, z) => standing(x, z, feet.y), bound);
      if (!next || Math.hypot(next.x - feet.x, next.z - feet.z) < 1e-4) break;
      const knee = [new THREE.Vector3(feet.x, feet.y + 0.4, feet.z), new THREE.Vector3(next.x, next.y + 0.4, next.z)];
      [feet.x, feet.y, feet.z] = [next.x, next.y, next.z];
      const was = eye;
      eye = eyeAt(feet);
      const at = `${where} ${[feet.x, feet.y, feet.z].map((v) => v.toFixed(2))}`;
      if (faces.through(...knee) || faces.through(was, eye)) bad.push(`${at}: walks through a drawn face`);
      const d = faces.nearest(eye);
      if (d < CLEAR) bad.push(`${at}: the eye comes ${d.toFixed(3)} m from a drawn face`);
    }
  }
}

// The plan's floor points on a grid `step` apart that the feet reach by walking, from the spawns,
// where every ladder and lift sets the owner down, where every seat stands them up, and the doorway.
function walkedTo(step) {
  const seeds = [...plan.areas.map((area) => area.spawn.at), ...controls.flatMap((c) => [c.to?.at, c.seat?.stand]).filter(Boolean), plan.threshold.room];
  const key = (i, j, y) => `${i},${j},${Math.round(y * 100)}`;
  const seen = new Set();
  const queue = [];
  for (const [x, y, z] of seeds) {
    const [i, j] = [Math.round(x / step), Math.round(z / step)];
    const at = standAt(plan, i * step, j * step, y, true);
    if (at && !seen.has(key(i, j, at.y))) {
      seen.add(key(i, j, at.y));
      queue.push([i, j, at.y]);
    }
  }
  while (queue.length) {
    const [i, j, y] = queue.pop();
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      // A step that lands on its neighbour lands at the height standAt gives there; a neighbour with
      // no floor in reach, or already found at that height, is not walked to again.
      const there = standAt(plan, i * step + di * step, j * step + dj * step, y, true);
      if (!there || seen.has(key(i + di, j + dj, there.y))) continue;
      const next = walkStep({ x: i * step, y, z: j * step }, di * step, dj * step, (x, z) => standAt(plan, x, z, y, true), plan);
      if (!next || Math.abs(next.x - (i + di) * step) > 1e-6 || Math.abs(next.z - (j + dj) * step) > 1e-6 || seen.has(key(i + di, j + dj, next.y))) continue;
      seen.add(key(i + di, j + dj, next.y));
      queue.push([i + di, j + dj, next.y]);
    }
  }
  return (i, j, y) => seen.has(key(i, j, y));
}

// The cabin with its hatches open as the walk sees it: its drawn faces, the eye over the feet,
// and the floor points walked to, built once for the floor and walk tests below.
let cabin = null;
function cabinWalk() {
  if (cabin) return cabin;
  const scene = new THREE.Scene();
  const room = rocinante.interior.build(scene, {});
  rocinante.interior.doors(1, rocinante.build(new THREE.Group(), kit(rocinante.accent, rocinante.paint)), room);
  roomDoors(1, room.airlock, 'inner');
  for (const name of ['kamal', 'burton', 'head']) controls.find((c) => c.id === `cabins-${name}`).move(1, room, { on: true, count: 1 });
  const faces = drawn(scene);
  const { threshold } = plan;
  // The eye over the feet, grown by the room's scale just inside the doorway as the cabin grows it.
  const eyeAt = ({ x, y, z }) => {
    const d = doorwayOf(threshold.room, threshold.out + (threshold.turn ?? 0), x, z);
    const near = Math.abs(d.across) <= threshold.half * threshold.scale + 1 && d.out >= -2.5 && d.out <= 0.1 && Math.abs(y - threshold.room[1]) < threshold.high * threshold.scale;
    const k = Math.min(1, Math.max(0, -d.out) / 2.5);
    return new THREE.Vector3(x, y + plan.eye * (near ? threshold.scale + (1 - threshold.scale) * k * k * (3 - 2 * k) : 1), z);
  };
  cabin = { faces, eyeAt, reached: cabinReached() };
  return cabin;
}

const CABIN_STEP = 0.1;                             // the grid the cabin's floor is checked on

// The cabin's floor points the feet reach by walking, found once.
let reachedOnce = null;
const cabinReached = () => (reachedOnce ??= walkedTo(CABIN_STEP));

// The grid points of one shape of an area, x columns from `lo` up to before `hi` (grid indices),
// that the feet reach and stand on at the shape's own height.
function shapeCells(shape, reached, lo = -Infinity, hi = Infinity) {
  const step = CABIN_STEP;
  const corners = shape.points ?? [[shape.at[0] - shape.half[0], shape.at[1] - shape.half[1]], [shape.at[0] + shape.half[0], shape.at[1] + shape.half[1]]];
  const [xs, zs] = [corners.map((p) => p[0]), corners.map((p) => p[1])];
  const cells = [];
  for (let i = Math.max(lo, Math.ceil(Math.min(...xs) / step)); i * step <= Math.max(...xs) && i < hi; i += 1) {
    for (let j = Math.ceil(Math.min(...zs) / step); j * step <= Math.max(...zs); j += 1) {
      const [x, z, y] = [i * step, j * step, shape.y];
      if (!reached(i, j, y)) continue;
      const at = standAt(plan, x, z, y, true);
      if (at && at.y === y) cells.push([i, j]);
    }
  }
  return cells;
}

// The parts the cabin's floor and walk check is taken in: each area of the plan, with its shapes
// cut into bands of x columns where one part alone would run long.
const GRATED = ['ops', 'shop', 'engineering'];      // the areas whose floors are partly grating
const BANDS = { airlock: [5], galley: [5] };        // area id: grid column edges its shapes are cut at
const cabinParts = plan.areas.flatMap((area) => {
  const edges = [-Infinity, ...(BANDS[area.id] ?? []), Infinity];
  return edges.slice(1).map((hi, b) => ({ area, lo: edges[b], hi, name: edges.length > 2 ? `${area.id}, band ${b + 1} of ${edges.length - 1}` : area.id }));
});

for (const { area, lo, hi, name } of cabinParts) {
  test(`Every floor of Rocinante's rooms the feet reach is drawn under them, and walking never takes the eye into a wall: ${name}`, () => {
    const { faces, eyeAt, reached } = cabinWalk();
    const step = CABIN_STEP;
    const bad = [];
    for (const shape of area.shapes) {
      for (const [i, j] of shapeCells(shape, reached, lo, hi)) {
        const [x, z, y] = [i * step, j * step, shape.y];
        const floor = GRATED.includes(area.id) ? underfoot(faces, x, y, z) : faces.floor(x, y, z);
        if (floor === null || Math.abs(floor - y) > 0.05) bad.push(`${area.id} ${[x, y, z].map((v) => v.toFixed(2))}: the drawn floor is ${floor === null ? 'missing' : `${(floor - y).toFixed(3)} m off`}`);
        if (i % 5 === 0 && j % 5 === 0) probeWalks([x, y, z], { faces, standing: (sx, sz, from) => standAt(plan, sx, sz, from, true), eyeAt, bound: plan, steps: 60, bad, where: area.id });
      }
    }
    assert.deepEqual([...new Set(bad)].slice(0, 80), []);
  });
}

test("The parts of the cabin's floor and walk check together take every reached floor point of every area once", () => {
  const reached = cabinReached();
  assert.deepEqual([...new Set(cabinParts.map((part) => part.area))], plan.areas);
  for (const area of plan.areas) {
    const parts = cabinParts.filter((part) => part.area === area);
    parts.forEach((part, b) => assert.ok(part.lo < part.hi && (b === 0 ? part.lo === -Infinity : part.lo === parts[b - 1].hi), `${part.name} starts where the band before it ends`));
    assert.equal(parts.at(-1).hi, Infinity, `${area.id}'s last band runs to its end`);
    for (const shape of area.shapes) {
      const whole = shapeCells(shape, reached).map(String);
      const taken = parts.flatMap((part) => shapeCells(shape, reached, part.lo, part.hi)).map(String);
      assert.deepEqual(taken, whole, `${area.id} at ${shape.y} m is taken whole by its parts`);
    }
  }
});

test("The gantry's ramp and platform are drawn under the feet and keep the eye clear of the hull, rails and lamps", () => {
  const group = new THREE.Group();
  const hull = rocinante.build(group, kit(rocinante.accent, rocinante.paint));
  rocinante.interior.doors(1, hull, {});
  const faces = drawn(group);
  const { porch, threshold } = plan;
  const fenced = (x, z, y) => porch.blocks.some((b) => y >= (b.low ?? -Infinity) && y <= (b.high ?? Infinity) && within(b, x, z));
  // On the porch's own rule, the doors open; through the doorway the room's measure takes over.
  const standing = (x, z, from) => {
    const y = x > threshold.ship[0] ? null : porch.floor(x, z, 1);
    return y === null || Math.abs(y - from) > plan.climb + 1e-6 || fenced(x, z, y) ? null : { y };
  };
  const eyeAt = ({ x, y, z }) => new THREE.Vector3(x, y + plan.eye, z);
  const bad = [];
  let points = 0;
  for (let i = Math.floor((GANTRY.x[0] - 0.30) * 10); i <= -22; i += 1) {
    for (let j = -13; j <= Math.ceil((GANTRY.foot + 0.64) * 10); j += 1) {
      const [x, z] = [i / 10, j / 10];
      const y = porch.floor(x, z, 1);
      if (y === null || y < 0.01 || x > threshold.ship[0] || fenced(x, z, y)) continue;
      points += 1;
      const floor = faces.floor(x, y, z);
      if (floor === null || Math.abs(floor - y) > 0.05) bad.push(`${[x, y, z].map((v) => v.toFixed(2))}: the drawn floor is ${floor === null ? 'missing' : `${(floor - y).toFixed(3)} m off`}`);
      if (i % 3 === 0 && j % 3 === 0) probeWalks([x, y, z], { faces, standing, eyeAt, bound: null, steps: 60, bad, where: 'porch' });
    }
  }
  assert.ok(points > 400, `the ramp and platform are walked (${points} points)`);
  assert.deepEqual([...new Set(bad)].slice(0, 20), []);
});

test("Rocinante's decks have their pictures sent up one a frame, the owner's deck first, and then the landing site's shaders made, once", () => {
  const scene = new THREE.Scene();
  const picture = (name) => Object.assign(new THREE.Texture(), { name, version: 1 });
  const [near, shared, far, late] = ['near', 'shared', 'far', 'late'].map(picture);
  late.version = 0;                                 // still being fetched
  const drawnInto = new THREE.WebGLRenderTarget(4, 4).texture;
  for (const [zone, maps] of [['up', [far, shared, late]], ['here', [near, shared, drawnInto]]]) {
    const group = new THREE.Group();
    group.userData.zone = zone;
    for (const map of maps) group.add(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map })));
    scene.add(group);
  }
  const sent = [];
  const made = [];
  let target = 'the screen';
  const info = { render: { frame: 0 } };
  const renderer = {
    info,
    initTexture: ({ name }) => sent.push(name),
    getRenderTarget: () => target,
    setRenderTarget: (to) => { target = to; },
    compileAsync: (what) => { made.push([what, target]); return Promise.resolve(); },
  };
  const ready = ahead(scene, [{ id: 'up', spawn: { at: [0, 7, 0] } }, { id: 'here', spawn: { at: [0, 0, 0] } }]);
  const step = (drive) => { info.render.frame += 1; ready(drive); };
  const feet = { x: 0, y: 0, z: 0 };
  step({ feet });
  step();
  assert.deepEqual(sent, [], 'nothing before there is a renderer');
  for (const count of [1, 2, 3]) {
    step({ renderer, feet });
    ready({ renderer, feet });
    assert.equal(sent.length, count, 'one a frame, and none while no frame is drawn');
  }
  assert.deepEqual(sent, ['near', 'shared', 'far'], 'the owner\'s deck first, a shared picture once, and none the world draws into');
  step({ renderer, feet });
  assert.equal(made.length, 0, 'one still being fetched is waited for');
  late.version = 1;
  for (let i = 0; i < 4; i += 1) step({ renderer, feet });
  assert.equal(sent.at(-1), 'late');
  assert.equal(made.length, 1, 'then the landing site, once');
  assert.ok(made[0][1].isWebGLRenderTarget, 'made as it is drawn into a display\'s picture');
  assert.equal(target, 'the screen', 'and the renderer is left as it was');
});

test("Rocinante's telescope draws the hangar six times a second on the berth, and keeps the hangar's shadows between", () => {
  assert.equal(SCREEN.hangarHz, 6);
  assert.equal(SCREEN.orbit.hangarHz, undefined, 'out in space it is drawn every frame');
  assert.equal(rocinante.interior.reuseBerthShadows, true);
});
