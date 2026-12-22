// Serenity's own tests: the floor plan's joins along the way aboard as the show has it (ramp, bay,
// lower deck, aft hall, galley, foredeck hall, bridge), the hall reached from the galley and not
// across the bay, the rooms inside her lines, and the pods level at rest.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { missedJoins } from '../testkit.mjs';
import { standAt, reachable } from '../../floorplan.js';
import { parse, unpack } from '../glb.js';

// The hull lettering is drawn on a canvas. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { default: serenity } = await import('../serenity.js');
const plan = await import('./plan.js');
const lines = await import('./lines.js');

const PLAN = serenity.interior.plan;
const opened = { ...PLAN, areas: PLAN.areas.map((area) => ({ ...area, shapes: area.shapes.map(({ door, ...shape }) => shape) })) };
const { BAY, UP, GALLEY, HALL, BRIDGE } = plan;

// A deck-clearance check alone would miss a plate floating off its tapered
// support. Take one cross section through each block of the large stern ring.
test("Serenity's 18 stern plates each overlap the iron hoop beneath them", async () => {
  const root = new THREE.Group();
  // The file as the page reads it: unpacked first (it is packed, world/blender/pack.mjs).
  const bytes = await unpack(new Uint8Array(readFileSync(new URL('./hull.glb', import.meta.url))));
  root.add(...parse(bytes, ({ name }) => new THREE.MeshBasicMaterial({ name, side: THREE.DoubleSide })));
  root.updateMatrixWorld(true);
  const parts = root.getObjectByName('body').children.filter((part) => part.isMesh);
  const centre = new THREE.Vector3(0, 3.9, -5.03);
  for (let i = 0; i < 18; i++) {
    const angle = (i + 0.5) * 2 * Math.PI / 18;
    const ray = new THREE.Raycaster(centre, new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0));
    const hits = ray.intersectObjects(parts, false);
    const plate = hits.filter((hit) => hit.object.material.name === 'plate');
    const hoop = hits.filter((hit) => hit.object.material.name === 'iron').at(-1);
    assert.ok(plate[0]?.distance < hoop?.distance && hoop.distance < plate.at(-1).distance, `plate ${i + 1} must straddle the surface of the hoop`);
  }
});

test("Serenity's floors join along the way aboard and every way between her rooms", () => {
  assert.deepEqual(missedJoins([
    ['bay floor to the small door under the aft catwalk', PLAN, BAY, [0, -8.5], [0, -9.2]],
    ['bay floor onto the starboard stair', PLAN, BAY, [-3.4, -2.7], [-3.4, -3.3]],
    ['starboard stair onto the aft catwalk', PLAN, UP, [-3.4, -7.1], [-3.4, -7.7]],
    ['aft catwalk into the aft hall', PLAN, UP, [0, -8.4], [0, -9.2]],
    ['common area onto the port stair', PLAN, BAY, [2.7, -9.8], [2.7, -10.3]],
    ['port stair into the aft hall', PLAN, UP, [2.7, -13.4], [2.7, -13.9]],
    ['aft hall into the engine room', PLAN, UP, [0, -13.8], [0, -14.6]],
    ['aft hall onto the galley stair', PLAN, UP, [1.18, -13.57], [1.18, -13.18]],
    ['galley stair onto the landing past the aft door', PLAN, GALLEY, [1.18, -11.31], [1.18, -10.8]],
    ['landing through the aft door into the galley, level', PLAN, GALLEY, [1.18, -9.2], [1.18, -8.4]],
    ['galley onto its steps', PLAN, GALLEY, [0, -0.8], [0, -1.2]],
    ['steps into the foredeck hall', PLAN, HALL, [0, 0.1], [0, 0.6]],
    ['hall steps onto the bridge', PLAN, BRIDGE, [0, 10.45], [0, 10.9]],
    ['common area into the infirmary', PLAN, BAY, [-0.5, -10.7], [-1.3, -10.7]],
    ['common area into the dorm hall', PLAN, BAY, [-0.3, -12.3], [-0.3, -12.9]],
    ['dorm hall into the open dorm', PLAN, BAY, [-0.6, -13.8], [-1.5, -13.8]],
  ]), []);
});

test("Serenity's foredeck hall is reached from the galley, never across the bay", () => {
  const ways = PLAN.doorways.map((doorway) => [...doorway.between].sort().join('|'));
  assert.ok(ways.includes(['galley', 'hall'].sort().join('|')));
  assert.ok(!ways.some((way) => way.includes('catwalk') && way.includes('hall') && !way.includes('afthall')));
  for (const [x, z] of [[0, -0.3], [0, 0.0]]) assert.equal(standAt(opened, x, z, UP, true), null, `no catwalk floor runs forward into the neck at z ${z}`);
});

test('The new compartment floors join their landings when fitted', () => {
  const { ADDITIONS, fittedPlan } = plan;
  const fitted = new Set(Object.values(ADDITIONS).flatMap(({ areas }) => areas.map(({ id }) => id)));
  const pieces = Object.keys(ADDITIONS).map((name) => fittedPlan(name, fitted));
  const expanded = { ...PLAN, areas: pieces.flatMap((piece) => piece.AREAS), doorways: pieces.flatMap((piece) => piece.DOORWAYS) };
  assert.equal(expanded.doorways.some(({ id }) => id === 'galley-aft'), false);
  for (const name of Object.keys(ADDITIONS)) {
    assert.ok(fittedPlan(name, new Set()).AREAS.every(({ id }) => !fitted.has(id)));
  }
  const passengerJoins = expanded.areas.filter(({ id }) => id.startsWith('passenger-'))
    .map(({ id, spawn: { at: [x, , z] } }) => [id, expanded, BAY, [0.35, z], [x, z]]);
  assert.deepEqual(missedJoins([
    ['bay to 7G', expanded, BAY, [3.6, -2.62], [4.95, -2.62]],
    ['port catwalk to shuttle', expanded, UP, [4.25, -3.5], [5.6, -3.5]],
    ['starboard catwalk to shuttle', expanded, UP, [-4.25, -3.5], [-5.6, -3.5]],
    ['galley to upper passage', expanded, GALLEY, [1.18, -8.4], [1.18, -9.45]],
    ['upper passage to side recess', expanded, GALLEY, [1.18, -10.02], [0.02, -10.02]],
    ['upper passage to its stair', expanded, GALLEY, [1.18, -10.71], [1.18, -11.37]],
    ['bottom of upper stair to aft hall', expanded, UP, [1.18, -13.53], [0.08, -13.53]],
    ['port stair landing across to the engine approach', expanded, UP, [2.7, -13.9], [0.08, -13.9]],
    ['dorms to extension', expanded, BAY, [0.35, -14.3], [0.35, -15.3]],
    ['fore hall to service', expanded, HALL, [0.4, 9.15], [1.65, 9.15]],
    ...passengerJoins,
  ]), []);
  const bay = [0, BAY, -2.2];
  const galley = [1.1, GALLEY, -2.0];
  assert.ok(reachable(expanded, bay).reached(...galley), 'the fitted stair can be climbed across its whole rise');
  assert.ok(reachable(expanded, galley).reached(...bay), 'the fitted stair also leads back down to the bay');
});

test('Every room of Serenity is walked to from the cargo door and back, the bunk by its ladder', () => {
  const start = [0, BAY, -1.2];
  const walked = reachable(opened, start, 0.3);
  const ladder = plan.LADDER;
  assert.equal(standAt(opened, ladder.down.at[0], ladder.down.at[2], ladder.down.at[1], true)?.area, 'bunk');
  assert.equal(standAt(opened, ladder.up.at[0], ladder.up.at[2], ladder.up.at[1], true)?.area, 'hall');
  const ladders = (id) => id === 'bunk' || id.startsWith('crew-');  // reached by their ladders, each landing checked in the controls' own test
  for (const area of PLAN.areas.filter((each) => !ladders(each.id))) {
    assert.ok(walked.reached(...area.spawn.at), `${area.id} is reached`);
    assert.ok(reachable(opened, area.spawn.at, 0.3).reached(...start), `${area.id} walks back`);
  }
});

test("Serenity's rooms keep inside her lines: every floor's eye height has hull either side of it", () => {
  for (const area of PLAN.areas) {
    const [x, y, z] = area.spawn.at;
    const [, hy, hz] = plan.toShip([x, y + plan.EYE, z]);
    assert.ok(lines.hullHalf(hz, hy) * lines.GROW > Math.abs(x) + 0.3, `${area.id}'s eye is inside the hull`);
    const [low, high] = lines.hullSpan(hz);
    assert.ok(plan.toShip([x, y, z])[1] > low && hy < high, `${area.id} is between the hull's belly and its roof`);
  }
});

test('The two windscreen halves sweep aft at their side posts and clear both seated sightlines', () => {
  for (const side of [-1, 1]) {
    const middle = Math.PI / 2;
    const front = lines.windscreenAt(middle, 13.82);
    const sideFront = lines.windscreenAt(middle - side * 1.25, 13.82);
    assert.ok(front[2] > sideFront[2] + 0.2);
    assert.ok(front[1] > sideFront[1] + 0.12);
  }
  const room = new THREE.Scene();
  const inner = serenity.interior.build(room, {});
  room.updateMatrixWorld(true);
  for (const seat of [plan.HELM, plan.COPILOT]) {
    const ray = new THREE.Raycaster(new THREE.Vector3(...seat.eye),
      new THREE.Vector3(...seat.look).sub(new THREE.Vector3(...seat.eye)).normalize());
    const hit = ray.intersectObjects(inner.bridge.panes)[0];
    assert.ok(hit, 'the centre of the seated view looks through glass');
    const shell = room.getObjectByName('serenity-bridge-wall');
    assert.ok(shell);
    const obstruction = ray.intersectObject(shell)[0];
    assert.ok(!obstruction || obstruction.distance > hit.distance);
  }
});

test("Serenity's ramp rests on the deck when down, and its sill is the room's origin", () => {
  assert.ok(Math.abs(lines.rampY(lines.RAMP.foot) - 0.1) < 1e-6);
  assert.ok(plan.toRoom(lines.SILL).every((v) => Math.abs(v) < 1e-9));
  assert.ok(lines.RAMP.foot < plan.PORCH.stand[2], 'the owner stands past the ramp foot');
});

test('At rest on her berth her pods hang level; lifting, they thrust down', () => {
  const scene = new THREE.Scene();
  const inner = serenity.interior.build(scene, {});
  const parts = serenity.build(new THREE.Group(), kit(serenity.accent, serenity.paint));
  serenity.idle(0, parts, null, inner, { phase: 'docked' });
  for (const pod of parts.pods) assert.ok(Math.abs(pod.rotation.x - lines.REST) < 1e-9);
  serenity.idle(0, parts, null, inner, { phase: 'lift', flight: 0.45 });
  for (const pod of parts.pods) assert.ok(Math.abs(pod.rotation.x - lines.STAND) < 1e-6);
});

// The tests below were kept for Serenity in world/ships/ships.test.mjs until the rework moved her
// to this floor plan; they are here now, with the new plan's names and places.
const { walkStep } = await import('../../floorplan.js');
const { create: burnFlight, stage } = await import('./burn.js');
const { BALL, ballAt, scores } = await import('./cargo.js');
const { THRESHOLD, PORCH, CLIMB, LADDER, EYE, LAYOUT, wall, toRoom, toShip } = plan;

const { RAMP, rampY } = lines;

test("Serenity's cargo door sill is the room's origin, and the room maps back onto the hull", () => {
  assert.ok(toRoom(THRESHOLD.ship).every((v) => Math.abs(v) < 1e-9));
  for (const p of [[0, 0, 0], [3.2, UP, -10.4], [-1, BRIDGE, 12.4]]) {
    const back = toRoom(toShip(p));
    assert.ok(back.every((v, i) => Math.abs(v - p[i]) < 1e-9), String(p));
  }
});

test("Serenity's porch has no floor on the ramp while it moves, and the ramp's slope once it is down", () => {
  const z = (THRESHOLD.ship[2] + RAMP.foot) / 2;
  assert.equal(PORCH.floor(0, z, 0.5), null);
  assert.ok(Math.abs(PORCH.floor(0, z, 1) - rampY(z)) < 1e-9);
  assert.equal(PORCH.floor(0, RAMP.foot - 0.1, 0), 0);
  assert.ok(rampY(RAMP.foot - 0.1) <= CLIMB);
  assert.equal(PORCH.floor(0, THRESHOLD.ship[2] + 0.5, 0), null);
});

test("Serenity's ramp is shut in the door at 0 and lies with its tread on the deck at 1", () => {
  const hull = new THREE.Group();
  const parts = serenity.build(hull, kit(serenity.accent, serenity.paint));
  const low = (ajar) => {
    serenity.interior.doors(ajar, parts, null);
    hull.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(parts.tread);
  };
  assert.ok(low(0).min.y > THRESHOLD.ship[1] - 0.05);
  const down = low(1);
  assert.ok(down.min.y > -0.01 && down.min.y < 0.1, String(down.min.y));
  assert.ok(Math.abs(down.max.z - RAMP.foot) < 0.2, String(down.max.z));
  const edges = plan.LAYOUT.runner.edges;
  const runner = (group) => group.children.filter(({ name }) => name === 'serenity-ramp-grate');
  for (const strips of [runner(parts.ramp), runner(parts.tread)]) {
    assert.equal(strips.length, 2);
    for (const strip of strips) {
      const center = Math.abs(strip.position.x) * lines.GROW;
      const half = (strip.geometry.parameters.width * lines.GROW) / 2;
      assert.ok(Math.abs(center - half - edges[0]) < 1e-9);
      assert.ok(Math.abs(center + half - edges[1]) < 1e-9);
    }
  }
});

test("Serenity's controls all have their parts, with one helm seat, one way out, one way home and the ramp", () => {
  const scene = new THREE.Scene();
  serenity.interior.build(scene, {});
  for (const control of serenity.interior.controls) assert.ok(scene.getObjectByName(control.part), control.id);
  const count = (pick) => serenity.interior.controls.filter(pick).length;
  assert.equal(count((control) => control.act === 'sit' && control.seat?.helm), 1);
  assert.equal(count((control) => control.act === 'depart'), 1);
  assert.equal(count((control) => control.act === 'home'), 1);
  assert.equal(count((control) => control.act === 'doors'), 1);
});

test("Serenity's ladder sets the owner down in the captain's bunk going down and the hall going up", () => {
  for (const [id, zone, to] of [['hall-bunk-down', 'bunk', LADDER.down], ['bunk-up', 'hall', LADDER.up]]) {
    const control = serenity.interior.controls.find((entry) => entry.id === id);
    assert.deepEqual(control.to, to, id);
    const [x, y, z] = control.to.at;
    const at = standAt(PLAN, x, z, y, true);
    assert.equal(at?.zone, zone, id);
    assert.ok(Math.abs(at.y - y) < 1e-6, id);
  }
});

test("Serenity's burn shows the same at the same moment, kicks in, cuts out, and lets go of what it made", () => {
  assert.deepEqual(stage(0.37), stage(0.37));
  assert.equal(stage(0).kick, 0);
  assert.equal(stage(0.5).kick, 1);
  assert.equal(stage(1).kick, 0);
  const ignition = stage(0.12);
  assert.ok(ignition.ring > 0.7 && ignition.flare === 0 && ignition.kick === 0);
  const rising = stage(0.2);
  assert.ok(rising.flare > 0 && rising.kick > 0 && rising.kick < 1);
  assert.ok(stage(0.29).flare >= 0.75 && stage(0.75).flare >= 0.9);
  assert.ok(stage(0.95).travel >= stage(0.5).travel);
  for (const outbound of [true, false]) {
    const burn = burnFlight({ outbound });
    assert.ok(burn.scene.isScene && burn.seconds > 0);
    for (const p of [0, 0.11, 0.5, 0.9, 1]) burn.frame(p, null, outbound);
    burn.dispose();
  }
});

test('The watched sortie turns the pods, then holds the shafts and louvers together through full thrust', () => {
  const parts = serenity.build(new THREE.Group(), kit(serenity.accent, serenity.paint));
  const paint = serenity.interior.flight.burn;
  paint(parts, 0, 'lifting', 0.45);
  assert.ok(parts.pods.every((pod) => Math.abs(pod.rotation.x - lines.STAND) < 1e-6));
  paint(parts, 0, 'charging', 0.02);
  assert.ok(parts.drive.lamps.emissiveIntensity > 0);
  assert.equal(parts.drive.louvers.emissiveIntensity, 0);
  assert.equal(parts.drive.shafts.opacity, 0);
  paint(parts, 0, 'charging', 0.8);
  assert.ok(parts.drive.louvers.emissiveIntensity > 0.8);
  assert.ok(parts.drive.shafts.opacity > 0.6);
  paint(parts, 0, 'landing', 0.7);
  assert.ok(parts.pods.every((pod) => Math.abs(pod.rotation.x - lines.STAND) < 1e-6));
  paint(parts, 0);
  assert.equal(parts.sortieOwnsDrive, false);
  assert.ok(parts.pods.every((pod) => pod.rotation.x === lines.REST));
});

test('A cold infirmary door clears the threshold at a normal walk from either approach', () => {
  const speed = 5.5;
  const dt = 1 / 60;
  const door = plan.LAYOUT.infirmary.gap;
  const z = (door[0] + door[1]) / 2;
  for (const [start, direction] of [[0.27, -1], [-1.88, 1]]) {
    const scene = new THREE.Scene();
    const parts = serenity.interior.build(scene, {});
    const leaf = parts.infirmary.door;
    assert.equal(leaf.position.z, 0);
    for (let x = start, t = 0; direction * (leaf.position.x - x) > 0.09; x += direction * speed * dt, t += dt) {
      serenity.idle(t, null, null, parts, { feet: { x, y: 0, z } });
    }
    const bounds = new THREE.Box3().setFromObject(leaf);
    assert.ok(bounds.max.z < z - 0.15, `the door has cleared the centre from x=${start}`);
  }
});

test("Serenity's captain's hatch slides open into the wall, and its ladder can be pointed at only while it is open", () => {
  const scene = new THREE.Scene();
  const parts = serenity.interior.build(scene, {});
  const hatch = serenity.interior.controls.find((entry) => entry.id === 'hall-hatch');
  const reach = scene.getObjectByName('serenity-hatch-ladder');
  const leaf = parts.galley.leaf;
  assert.equal(reach.visible, false);
  hatch.move(1, parts, { on: true, count: 1 });
  assert.equal(reach.visible, true);
  assert.ok(leaf.position.z < -0.9, String(leaf.position.z));
  hatch.move(1, parts, { on: false, count: 2 });
  assert.equal(reach.visible, false);
  assert.ok(Math.abs(leaf.position.z) < 1e-9, String(leaf.position.z));
});

test("Serenity's crew hatches each slide open into the wall and shut again", () => {
  const scene = new THREE.Scene();
  const parts = serenity.interior.build(scene, {});
  for (const [id, key] of [['hall-hatch-washzoe', 'washZoe'], ['hall-hatch-kaylee', 'kaylee'], ['hall-hatch-jayne', 'jayne']]) {
    const hatch = serenity.interior.controls.find((entry) => entry.id === id);
    const { leaf } = parts.galley.crew[key];
    hatch.move(1, parts, { on: true, count: 1 });
    assert.ok(leaf.position.z < -0.9, `${id} ${leaf.position.z}`);
    hatch.move(1, parts, { on: false, count: 2 });
    assert.ok(Math.abs(leaf.position.z) < 1e-9, `${id} ${leaf.position.z}`);
  }
});

test("Serenity's inner doors meet while the ramp is up and stand in their pockets once it is down", () => {
  const scene = new THREE.Scene();
  const room = serenity.interior.build(scene, {});
  const hull = serenity.build(new THREE.Group(), kit(serenity.accent, serenity.paint));
  const leaves = () => ['port', 'starboard'].map((side) => new THREE.Box3().setFromObject(scene.getObjectByName(`serenity-inner-door-${side}`)));
  serenity.interior.doors(0, hull, room);
  scene.updateMatrixWorld(true);
  const [port, starboard] = leaves();
  assert.ok(Math.abs(port.min.x) < 0.05 && Math.abs(starboard.max.x) < 0.05, `${port.min.x} ${starboard.max.x}`);
  serenity.interior.doors(1, hull, room);
  scene.updateMatrixWorld(true);
  const [portOpen, starboardOpen] = leaves();
  assert.ok(portOpen.min.x > 1.9 && starboardOpen.max.x < -1.9, `${portOpen.min.x} ${starboardOpen.max.x}`);
});

test("Serenity's hoop shot is the same every time: even counts drop through the rim, odd ones ring off it, and the ball comes back to rest", () => {
  const rim = LAYOUT.hoop.rim;
  const through = (count) => {
    let nearest = Infinity;
    for (let t = 0; t <= BALL.seconds; t += 0.005) {
      const [x, y, z] = ballAt(t, count);
      if (Math.abs(y - rim[1]) < 0.06) nearest = Math.min(nearest, Math.hypot(x - rim[0], z - rim[2]));
    }
    return nearest;
  };
  assert.deepEqual(ballAt(1.3, 4), ballAt(1.3, 4));
  assert.ok(scores(2) && !scores(1));
  assert.ok(through(2) < 0.05, String(through(2)));
  assert.ok(through(1) > 0.15, String(through(1)));
  for (const count of [1, 2]) {
    assert.deepEqual(ballAt(0, count), BALL.rest);
    assert.deepEqual(ballAt(BALL.seconds, count), BALL.rest);
    for (let t = 0; t <= BALL.seconds; t += 0.05) assert.ok(ballAt(t, count)[1] >= BALL.r - 1e-9, `${count} ${t}`);
  }
});

// Walks from `from` toward `to` in 5 cm steps on the plan, as the owner's feet go, and says where they stop.
function walk(from, to, level) {
  let feet = { x: from[0], z: from[1], y: standAt(PLAN, from[0], from[1], level, true).y };
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
  const n = Math.ceil(Math.hypot(dx, dz) / 0.05);
  for (let i = 0; i < n; i += 1) {
    const next = walkStep(feet, dx / n, dz / n, (x, z) => standAt(PLAN, x, z, feet.y, true), PLAN);
    if (!next) break;
    feet = next;
  }
  return feet;
}

test("Serenity's engine room keeps the eye off its walls where the hull leans in over the floor", () => {
  const { fore, aft } = LAYOUT.engine;
  for (let z = aft; z <= fore; z += 0.05) {
    for (let x = -4.8; x <= 4.8; x += 0.05) {
      if (standAt(PLAN, x, z, UP, true)?.area !== 'engine') continue;
      const room = wall(z, UP + EYE) - Math.abs(x);
      assert.ok(room > 0.25, `eye ${room.toFixed(3)} m from the wall at ${x.toFixed(2)}, ${z.toFixed(2)}`);
    }
  }
  const port = walk([2.0, -18.6], [4.8, -18.6], UP);
  assert.ok(port.x < wall(port.z, UP + EYE) - 0.25, `${port.x}, ${port.z}`);
  assert.equal(standAt(PLAN, LAYOUT.workbench.at[0], LAYOUT.workbench.at[1], UP, true), null);
});

// The partition across the port stair's foot, with the oval door in it: its face toward the common
// area and its inboard end (infirmary.js STAIR_DOOR, the partition 0.2 m thick at the stair's foot).
const PARTITION = { face: LAYOUT.stair.foot + 0.1, end: 1.9 };

test("Serenity's lower deck keeps the eye off the partition across the stair's foot, and leaves no floor beside the stair", () => {
  const { stair } = LAYOUT;
  const side = walk([1.0, stair.foot], [stair.x[1], stair.foot], BAY);
  assert.ok(side.x < PARTITION.end - 0.25, String(side.x));
  for (const x of [1.8, 2.0, stair.x[1] + 0.05]) {
    const aft = walk([x, -9.4], [x, -11.0], BAY);
    assert.ok(aft.z > PARTITION.face + 0.25, `${x} ${aft.z}`);
  }
  const through = walk([(stair.x[0] + stair.x[1]) / 2, -9.4], [(stair.x[0] + stair.x[1]) / 2, stair.foot - 0.5], BAY);
  assert.ok(through.z < stair.foot - 0.45 && through.y > BAY, `${through.z} ${through.y}`);
  for (let z = stair.foot - 0.3; z >= stair.head; z -= 0.1) {
    for (const x of [stair.x[0] - 0.05, stair.x[1] + 0.05]) assert.notEqual(standAt(PLAN, x, z, BAY, true)?.area, 'lower', `${x} ${z}`);
  }
});

test("Serenity's infirmary cabinets slide their glass open and shut, and the yokes come back to rest", () => {
  const scene = new THREE.Scene();
  const parts = serenity.interior.build(scene, {});
  [1, 2, 3].forEach((n, i) => {
    const cabinet = serenity.interior.controls.find((entry) => entry.id === `lower-cabinet-${n}`);
    const { slide } = parts.infirmary.cabinets[i];
    cabinet.move(1, parts, { on: true, count: 1 });
    assert.ok(slide.position.x > 0.5, `${n} ${slide.position.x}`);
    cabinet.move(1, parts, { on: false, count: 2 });
    assert.ok(Math.abs(slide.position.x) < 1e-9, `${n} ${slide.position.x}`);
  });
  ['bridge-yoke', 'bridge-copilot-yoke'].forEach((id, i) => {
    const yoke = serenity.interior.controls.find((entry) => entry.id === id);
    yoke.move(0.5, parts, { on: true, count: 1 });
    assert.ok(parts.bridge.hands[i] > 0.99, `${id} ${parts.bridge.hands[i]}`);
    yoke.move(1, parts, { on: true, count: 1 });
    assert.ok(Math.abs(parts.bridge.hands[i]) < 1e-9, `${id} ${parts.bridge.hands[i]}`);
  });
});

// The built inside probed as the judges probe it: on a 10 cm grid over every walkable floor of the
// plan (doorways and stair heads with it), a ray straight down from 0.5 m over the plan's floor
// meets a drawn floor within 5 cm of the plan's height; and walking toward each wall, prop and
// doorway jamb stops the eye at least the camera's near plane (0.1 m, world/main.js) plus 5 cm from
// any drawn face, with a drawn wall within reach of the feet so they never go on into undrawn space.
// A face is drawn when the ray meets it as the material would be drawn: the mesh and its material
// visible, front faces only unless the material is double sided.
const { floorsAt, within } = await import('../../floorplan.js');

const GRID = 0.1;
const NEAR = 0.1;
const FLOOR_TOLERANCE = 0.05;
const EYE_CLEAR = NEAR + 0.05;
const TO_WALL = 1.5;
const CELL = 0.35;
const CROSS_AXES = [[1, 2], [0, 2], [0, 1]];
const cellAt = (value) => Math.floor(value / CELL);

function drawn() {
  const scene = new THREE.Scene();
  serenity.interior.build(scene, {});
  scene.children.forEach((zone) => { zone.visible = true; });
  scene.updateMatrixWorld(true);
  const faces = CROSS_AXES.map(() => new Map());
  scene.traverseVisible((child) => {
    if (!child.isMesh || child.material?.visible === false) return;
    if (child.name === 'serenity-cargo-plug') return;  // the far room's picture in the small doors: it fades out as the eye nears, and is no wall or floor
    const { index, attributes: { position }, groups, drawRange } = child.geometry;
    const count = index?.count ?? position.count;
    const spans = Array.isArray(child.material) ? groups : [{ start: 0, count, materialIndex: 0 }];
    const vertex = (i) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(child.matrixWorld);
    const flipped = child.matrixWorld.determinant() < 0;
    for (const span of spans) {
      const material = Array.isArray(child.material) ? child.material[span.materialIndex] : child.material;
      if (!material.visible || material.opacity === 0) continue;
      const back = (material.side === THREE.BackSide) !== flipped;
      const end = Math.min(count, span.start + span.count, drawRange.start + drawRange.count);
      for (let i = Math.max(span.start, drawRange.start); i + 2 < end; i += 3) {
        const a = vertex(i);
        const b = vertex(i + (back ? 2 : 1));
        const c = vertex(i + (back ? 1 : 2));
        const face = { a, b, c, child, cull: material.side !== THREE.DoubleSide };
        for (const [axis, [u, v]] of CROSS_AXES.entries()) {
          const low = (j) => cellAt(Math.min(a.getComponent(j), b.getComponent(j), c.getComponent(j)) - 1e-7);
          const high = (j) => cellAt(Math.max(a.getComponent(j), b.getComponent(j), c.getComponent(j)) + 1e-7);
          const [u0, u1, v0, v1] = [low(u), high(u), low(v), high(v)];
          for (let x = u0; x <= u1; x += 1) for (let y = v0; y <= v1; y += 1) {
            const key = `${x},${y}`;
            const cell = faces[axis].get(key);
            if (cell) cell.push(face);
            else faces[axis].set(key, [face]);
          }
        }
      }
    }
  });
  return faces;
}

// Every probe ray is axis-aligned. Index the actual faces in the other two axes once.
const ray = new THREE.Ray();
const contact = new THREE.Vector3();
function hit(faces, from, to, far, any = false) {
  const axis = to.findIndex((value) => value !== 0);
  const [u, v] = CROSS_AXES[axis];
  const candidates = faces[axis].get(`${cellAt(from[u])},${cellAt(from[v])}`) ?? [];
  ray.origin.set(...from);
  ray.direction.set(...to);
  let best = null;
  for (const { a, b, c, child, cull } of candidates) {
    if (!ray.intersectTriangle(a, b, c, cull, contact)) continue;
    const distance = (contact.getComponent(axis) - from[axis]) * to[axis];
    if (distance > far) continue;
    if (any) return true;
    far = distance;
    best = { point: contact.clone(), distance, object: child };
  }
  return best;
}

// Every standable point of the plan on the grid: { x, z, y, area }.
function standable() {
  const found = [];
  const seen = new Set();
  for (const area of PLAN.areas) {
    for (const shape of area.shapes) {
      if (shape.door && shape.floor && shape.at && shape.at[1] > 0 && shape.at[1] < 0.5) continue;  // the ramp leaf is the hull's, up at rest
      const box = shapeBox(shape);
      for (let x = Math.ceil(box[0] / GRID) * GRID; x <= box[1]; x += GRID) {
        for (let z = Math.ceil(box[2] / GRID) * GRID; z <= box[3]; z += GRID) {
          const rx = Math.round(x * 100) / 100;
          const rz = Math.round(z * 100) / 100;
          if (!within(shape, rx, rz)) continue;
          for (const floor of floorsAt(PLAN, rx, rz, true)) {
            if (floor.area.id !== area.id) continue;
            const key = `${area.id}|${rx}|${rz}|${floor.y.toFixed(2)}`;
            if (seen.has(key)) continue;
            seen.add(key);
            const stand = standAt(PLAN, rx, rz, floor.y, true);
            if (stand && Math.abs(stand.y - floor.y) < 1e-6) found.push({ x: rx, z: rz, y: floor.y, area: area.id });
          }
        }
      }
    }
  }
  return found;
}

function shapeBox(shape) {
  if (shape.points) {
    const xs = shape.points.map((p) => p[0]);
    const zs = shape.points.map((p) => p[1]);
    return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  }
  const [cx, cz] = shape.at ?? [0, 0];
  if (shape.half) { const r = Math.hypot(...shape.half); return [cx - r, cx + r, cz - r, cz + r]; }
  const r = shape.r1 ?? shape.r ?? 0;
  return [cx - r, cx + r, cz - r, cz + r];
}

const probe = (() => {
  const meshes = drawn();
  const points = standable();
  const floors = [];
  const eyes = [];
  const feet = [];
  const key = (p) => `${p.area}@${p.x},${p.z},${p.y}`;
  const open = (x, z, y) => {
    const stand = standAt(PLAN, Math.round(x * 100) / 100, Math.round(z * 100) / 100, y, true);
    return !!stand;
  };
  for (const p of points) {
    // A stair's tread edge or a step's riser is a line the ray may fall either side of, so the point
    // is also tried 1 cm each way; a floor drawn right on any of them is drawn.
    const downs = [[0, 0], [0.01, 0], [-0.01, 0], [0, 0.01], [0, -0.01]].map(([dx, dz]) => hit(meshes, [p.x + dx, p.y + 0.5, p.z + dz], [0, -1, 0], 1.5));
    if (!downs.some((down) => down && Math.abs(down.point.y - p.y) <= FLOOR_TOLERANCE)) floors.push(`${key(p)}: ${downs[0] ? `floor drawn at ${downs[0].point.y.toFixed(2)} by ${downs[0].object.name || downs[0].object.parent?.name}` : 'no floor drawn'}`);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (open(p.x + dx * GRID, p.z + dz * GRID, p.y)) continue;
      const dir = [dx, 0, dz];
      const eye = hit(meshes, [p.x, p.y + 1.7, p.z], dir, EYE_CLEAR);
      if (eye) eyes.push(`${key(p)} toward ${dx},${dz}: ${eye.object.name || eye.object.parent?.name} ${eye.distance.toFixed(2)} m from the eye`);
      const beyond = floorsAt(PLAN, Math.round((p.x + dx * GRID) * 100) / 100, Math.round((p.z + dz * GRID) * 100) / 100, true).some((floor) => Math.abs(floor.y - p.y) <= PLAN.climb);
      if (beyond) continue;  // a prop's edge, not a wall's: the feet stop on a block, and a table's legs are not a wall
      const reach = [];
      for (let up = 0.1; up <= 1.6; up += 0.02) reach.push(up);
      if (!reach.some((up) => hit(meshes, [p.x, p.y + up, p.z], dir, TO_WALL, true))) feet.push(`${key(p)} toward ${dx},${dz}: nothing drawn within ${TO_WALL} m`);
    }
  }
  return { points: points.length, areas: new Set(points.map((p) => p.area)), floors, eyes, feet };
})();
if (process.env.PROBE_DUMP) (await import('node:fs')).writeFileSync(process.env.PROBE_DUMP, JSON.stringify({ floors: probe.floors, eyes: probe.eyes, feet: probe.feet }, null, 1));

test('the probe finds the plan walked on a 10 cm grid in every area', () => {
  assert.ok(probe.points > 5000, `${probe.points} standable points`);
  for (const area of PLAN.areas) assert.ok(probe.areas.has(area.id), area.id);
});

test('a ray straight down from 0.5 m over every walkable point of the plan meets a drawn floor within 5 cm', () => {
  assert.deepEqual(probe.floors.slice(0, 12), []);
});

test('walking toward any wall, prop or jamb stops the eye at least 15 cm short of any drawn face', () => {
  assert.deepEqual(probe.eyes.slice(0, 12), []);
});

test('walking toward any wall, prop or jamb the feet stop with a drawn wall in reach, never in undrawn space', () => {
  assert.deepEqual(probe.feet.slice(0, 12), []);
});

test('Docked exterior views reuse a stationary frame but refresh for movement and flight', async () => {
  const { dockedPicture } = await import('../../outside.js');
  const ready = dockedPicture(140);
  const eye = new THREE.PerspectiveCamera();
  const scene = new THREE.Scene();
  assert.equal(ready(eye, scene, true, 100, 700, 300), true);
  assert.equal(ready(eye, scene, true, 110, 700, 300), false);
  eye.position.x = 0.01;
  eye.updateMatrixWorld();
  assert.equal(ready(eye, scene, true, 120, 700, 300), true);
  assert.equal(ready(eye, scene, true, 121, 701, 300), true);
  assert.equal(ready(eye, scene, true, 125, 701, 300), false);
  assert.equal(ready(eye, scene, true, 261, 701, 300), true);
  assert.equal(ready(eye, scene, false, 262, 701, 300), true);
  assert.equal(ready(eye, scene, false, 263, 701, 300), true);
  assert.equal(ready(eye, scene, true, 264, 701, 300), true);
});
