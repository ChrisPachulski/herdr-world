// The Endurance's own tests: the way aboard, the floor plan's joins, how the rooms line up with the
// hull, the ring's spin and the run through the wormhole, and the rooms as drawn, probed the way the
// judges walk them. Each part file adds the tests of its own rooms and controls.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { missedJoins } from '../testkit.mjs';
import { walkStep, within, standAt, doorwayOf } from '../../floorplan.js';
import capturePairs from '../../../.claude/walks/p-endurance.mjs';

// The hull lettering is drawn on a canvas. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const here = path.dirname(fileURLToPath(import.meta.url));
const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { default: endurance } = await import('../endurance.js');
const hull = await import('./hull.js');
const plan = await import('./plan.js');
const { stage, shine, create, SECONDS, RPM } = await import('./wormhole.js');
const command = await import('./command.js');
const { mountTars, inspectHubHatch } = await import('./dock.js');
const { photography, STILLS } = await import('./inspection.js');
const { holdScreen: kitHold } = await import('./kit.js');

const PLAN = endurance.interior.plan;
const near = (a, b, tolerance) => a.every((v, i) => Math.abs(v - b[i]) <= tolerance);
// The way a facing looks, on the floor's plan: 0 toward -z, -PI / 2 toward +x.
const ahead = (facing) => [-Math.sin(facing), -Math.cos(facing)];

test('the TARS animation keeps the reported foot position blocked and leaves a passage both ways', () => {
  const { RING_Y, HATCH_Z } = plan;
  assert.equal(standAt(PLAN, -7.04, 1.96, RING_Y), null);
  const from = [-6.25, HATCH_Z];
  const to = [-8.6, HATCH_Z];
  assert.deepEqual(missedJoins([
    ['past TARS toward cryo', PLAN, RING_Y, from, to],
    ['past TARS toward junction', PLAN, RING_Y, to, from],
  ]), []);
});

test('the fore sleeve overlaps its receiver at rest and pulls clear in the approach pose', () => {
  const root = new THREE.Group();
  const parts = hull.build(root, kit(hull.ACCENT, hull.PAINT));
  const moving = root.getObjectByName('endurance-detached-ranger');
  // The sleeve is the fore craft's own collar, its vertices on the craft's pivot: read in the ship's.
  const sleeve = root.getObjectByName('endurance-fore-collar');
  root.updateMatrixWorld(true);
  const range = sleeve.geometry.attributes.position;
  const point = new THREE.Vector3();
  const nearest = Math.min(...Array.from({ length: range.count }, (_, i) => point.fromBufferAttribute(range, i).applyMatrix4(sleeve.matrixWorld).z).filter((z) => z > plan.FORE_FACE));
  assert.ok(nearest < plan.FORE_FACE + 0.095, `fore sleeve starts at ${nearest}`);
  parts.view.inspect('15');
  assert.ok(nearest + moving.position.z > plan.FORE_FACE + 0.2);
  assert.equal(sleeve.geometry.drawRange.count < range.count, true);
  const approach = moving.position.z;
  parts.view.inspect('16');
  assert.ok(nearest + moving.position.z > plan.FORE_FACE + 0.095);
  assert.ok(moving.position.z < approach / 2);
  parts.view.inspect();
  assert.equal(sleeve.geometry.drawRange.count, Infinity);
});

///////////////
// The floor plan
///////////////

test('a stride crosses every doorway of the plan in both directions, and the hatch sill into the airlock', () => {
  const joins = PLAN.doorways.map((doorway) => {
    const [dx, dz] = ahead(doorway.facing);
    const [x, y, z] = doorway.at;
    return [doorway.id, PLAN, y, [x - dx * 0.6, z - dz * 0.6], [x + dx * 0.6, z + dz * 0.6]];
  });
  joins.push(['the hatch sill', PLAN, plan.CRAFT, [0, 0.7], [0, 0.02]]);
  assert.deepEqual(missedJoins(joins), []);
});

test('the ring rooms lie end to end on one floor, each hatchway in the wall they share', () => {
  const ring = [...plan.RING_ORDER].reverse();
  for (let i = 0; i + 1 < ring.length; i += 1) {
    const [a, b] = [plan.ROOMS[ring[i]], plan.ROOMS[ring[i + 1]]];
    assert.equal(a.x[1], b.x[0], `${ring[i]} meets ${ring[i + 1]}`);
    assert.equal(a.floor, b.floor);
    const way = PLAN.doorways.find((doorway) => doorway.between.includes(ring[i]) && doorway.between.includes(ring[i + 1]));
    assert.ok(way, `a doorway joins ${ring[i]} and ${ring[i + 1]}`);
    assert.equal(way.at[0], a.x[1]);
  }
  assert.deepEqual(Object.keys(plan.ROOMS).filter((id) => plan.ROOMS[id].floor === plan.RING_Y).sort(), [...ring].sort());
});

test("the ring's modules are the plans' and the rooms are in them: the spoke's habitat, the cryo-lab three round, the command module opposite", () => {
  const { ROLES, ROOMS, PLAIN, SPOKE } = plan;
  const count = (role) => ROLES.filter((r) => r === role).length;
  assert.deepEqual([count('habitat'), count('engine'), count('pod'), count('cryolab'), count('command')], [2, 4, 4, 1, 1]);
  assert.equal(ROLES[SPOKE.module], 'habitat');
  assert.deepEqual([ROLES[1], ROLES[11], ROLES[2], ROLES[10]], ['engine', 'engine', 'pod', 'pod']);
  assert.equal(ROLES[(SPOKE.module + 6) % 12], 'command');
  assert.deepEqual([...PLAIN].sort((a, b) => a - b), ROLES.flatMap((role, k) => (role === 'engine' ? [k] : [])));
  const roles = (id) => ROOMS[id].modules.map((k) => ROLES[k]);
  assert.deepEqual([roles('junction'), roles('bunks'), roles('tunnel'), roles('cryo'), roles('corridor'), roles('lab'), roles('comms')],
    [['habitat'], ['habitat'], ['engine', 'pod'], ['cryolab'], ['pod', 'engine'], ['command'], ['command']]);
  assert.ok(plan.WALKED.has(SPOKE.module), "the spoke's module is left out of what the windows show from inside");
});

test('every area has a line in the budget under the file that builds it, and the budgets add up', () => {
  for (const [file, areas] of Object.entries(plan.AREAS)) {
    const sum = areas.reduce((total, area) => total + area.budget, 0);
    assert.ok(sum <= plan.BUDGET[file], `${file}: ${sum} of ${plan.BUDGET[file]}`);
  }
  assert.equal(plan.HULL_BUDGET.hull + plan.HULL_BUDGET.boarding, 12000);
});

///////////////
// How the rooms line up with the hull
///////////////

test("the hatch is in the Ranger's top, facing aft, and the airlock's sill is where it is in the hull", () => {
  const { RANGER, SILL, OPENING, THRESHOLD } = plan;
  assert.equal(SILL[2], RANGER.top);
  assert.ok(RANGER.top < plan.AFT_FACE && RANGER.belly <= plan.AFT_FACE);
  assert.ok(Math.abs(SILL[0] - RANGER.at[0]) + OPENING.half < RANGER.long / 2);
  assert.ok(SILL[1] > RANGER.at[1] - RANGER.wide / 2 && SILL[1] + OPENING.high < RANGER.at[1] + RANGER.wide / 2);
  assert.ok(near(plan.toRoom(SILL), THRESHOLD.room, 1e-9));
  assert.ok(near(plan.toShip(THRESHOLD.room), SILL, 1e-9));
  assert.ok(THRESHOLD.half >= OPENING.half && THRESHOLD.high >= OPENING.high - 1e-9);
});

test("the pilot's seat in the hull is the room's, mapped, and sits 1.2 m over the cockpit's floor", () => {
  assert.ok(near(endurance.hullSeat.eye, plan.toShip(plan.HELM.eye), 1e-9));
  assert.ok(Math.abs(plan.HELM.eye[1] - plan.CRAFT - 1.2) < 1e-9);
  assert.deepEqual(endurance.seat.eye, plan.HELM.eye);
  assert.ok(plan.inRooms(endurance.hullSeat.eye), 'the seat is in the rooms, so the windows draw the hull from it');
  assert.ok(!plan.inRooms(plan.SCREEN.at), 'the outside camera is not');
});

///////////////
// The way aboard
///////////////

// A walk on the porch, as the cabin walks it: the floor there told how far open the hatch is, a step
// at a time, clear of every block.
function porchWalk(from, to, open, strides = 1200) {
  const { porch, climb } = PLAN;
  const fenced = (x, z, y) => porch.blocks.some((block) => y >= (block.low ?? -Infinity) && y <= (block.high ?? Infinity) && within(block, x, z));
  let feet = { x: from[0], y: porch.floor(from[0], from[2], open), z: from[2] };
  const standing = (x, z) => {
    const y = porch.floor(x, z, open);
    if (y === null || y === undefined || Math.abs(y - feet.y) > climb + 1e-6 || fenced(x, z, y)) return null;
    return { y };
  };
  for (let i = 0; i < strides; i += 1) {
    const dx = to[0] - feet.x;
    const dz = to[2] - feet.z;
    const left = Math.hypot(dx, dz);
    if (left < 0.01) break;
    const k = Math.min(1, 0.05 / left);
    const next = walkStep(feet, dx * k, dz * k, standing, null);
    if (!next) break;
    feet = { ...feet, ...next };
  }
  return feet;
}

test('the gantry is climbed from the aisle to the platform along the way boarding takes, and back down', () => {
  const { porch } = PLAN;
  const path = [[10.6, 0, 13.5], ...porch.via, porch.stand];
  let feet = { x: path[0][0], y: 0, z: path[0][2] };
  for (const to of path.slice(1)) {
    feet = porchWalk([feet.x, 0, feet.z], to, 0);
    assert.ok(Math.hypot(feet.x - to[0], feet.z - to[2]) < 0.02, `stopped at ${feet.x.toFixed(2)}, ${feet.y.toFixed(2)}, ${feet.z.toFixed(2)} on the way to ${to.map((v) => v.toFixed(2))}`);
  }
  assert.equal(feet.y, plan.GANTRY.deck);
  for (const to of [...path].reverse().slice(1)) feet = porchWalk([feet.x, 0, feet.z], to, 0);
  assert.equal(feet.y, 0);
  // Every tread is a step the feet can take.
  for (let s = 0; s < plan.GANTRY.long; s += 0.01) assert.ok(Math.abs(plan.flightY(s) - plan.flightY(s + 0.01)) <= PLAN.climb);
});

test('the hatch is walked through from the platform only while it is open', () => {
  const { porch } = PLAN;
  const inside = [plan.SILL[0], plan.SILL[1], plan.SILL[2] + 0.25];
  const up = porchWalk(porch.stand, inside, 1);
  assert.ok(Math.abs(up.z - inside[2]) < 0.02 && up.y === plan.GANTRY.deck, `stopped at ${up.x.toFixed(2)}, ${up.y.toFixed(2)}, ${up.z.toFixed(2)}`);
  const shut = porchWalk(porch.stand, inside, 0);
  assert.ok(shut.z <= plan.SILL[2] + 1e-6, `walked into the shut hatch to z ${shut.z.toFixed(2)}`);
});

test('the hatch is shut at rest and swings out beside the way in, clear of it', () => {
  const g = new THREE.Group();
  const parts = endurance.build(g, kit(hull.ACCENT, hull.PAINT));
  endurance.interior.doors(0, parts, {});
  assert.equal(Math.abs(parts.hatch.rotation.y), 0);
  endurance.interior.doors(1, parts, {});
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(parts.hatch);
  assert.ok(box.min.x > plan.PASSAGE, `the open hatch reaches x ${box.min.x.toFixed(2)}`);
  assert.equal(PLAN.porch.floor((box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2, 1), null);
  endurance.interior.doors(0, parts, {});
  assert.equal(Math.abs(parts.hatch.rotation.y), 0);
});

test('every control names a part its file builds, and the helm and the way home are in the cockpit', () => {
  const scene = new THREE.Scene();
  endurance.interior.build(scene, kit(hull.ACCENT, hull.PAINT));
  for (const control of endurance.interior.controls) assert.ok(scene.getObjectByName(control.part), `${control.id}: ${control.part}`);
  const zoneOf = (name) => {
    for (let at = scene.getObjectByName(name); at; at = at.parent) if (at.userData.zone) return at.userData.zone;
    return null;
  };
  const by = (act) => endurance.interior.controls.find((control) => control.act === act);
  assert.equal(zoneOf(by('depart').part), 'cockpit');
  assert.equal(zoneOf(by('home').part), 'cockpit');
  assert.ok(endurance.interior.controls.some((control) => control.seat?.helm && zoneOf(control.part) === 'cockpit'));
});

test('the ladder in the spoke carries the owner from the tube to the connecting module and back', () => {
  const go = (id) => endurance.interior.controls.find((control) => control.id === id);
  const down = standAt(PLAN, go('down').to.at[0], go('down').to.at[2], go('down').to.at[1], true);
  const up = standAt(PLAN, go('up').to.at[0], go('up').to.at[2], go('up').to.at[1], true);
  assert.equal(down?.area, 'junction');
  assert.equal(up?.area, 'tube');
  assert.equal(go('down').to.how, 'climb');
  assert.equal(go('up').to.how, 'climb');
});

///////////////
// The run through the wormhole
///////////////

test('the run through the wormhole spins the ring up to 5.6 rpm and down again, and passes through the sphere once', () => {
  assert.equal(stage(0).rpm, 0);
  assert.ok(Math.abs(stage(0.5).rpm - RPM) < 1e-9);
  assert.equal(stage(1).rpm, 0);
  let spin = -1;
  for (let i = 0; i <= 100; i += 1) {
    const now = stage(i / 100);
    assert.ok(now.spin >= spin - 1e-9);
    spin = now.spin;
  }
  assert.ok(stage(0.7).tube > 0.95 && stage(0.4).tube === 0 && stage(0.95).tube === 0);
  assert.ok(stage(0.3).ahead && !stage(0.9).ahead);
  assert.ok(stage(0.68).alpha > 1 && stage(0.15).alpha < 0.01 && stage(1).alpha < 0.01)
  assert.ok(stage(0.33).alpha < 0.12, 'the first sighting is distant');
  assert.ok(stage(0.5).alpha > 0.25 && stage(0.58).alpha < 0.65, 'the lens grows before entry');
  assert.ok(stage(0.7).outside === stage(0.3).outside && stage(0.9).outside === stage(0.3).through);
  assert.ok(shine(0.72).amount > 0.75 && shine(0.05).amount < 0.01);
  assert.ok(SECONDS >= 5);
});

test('entering the jump keeps the same ring geometry available to the windows and outside feed', () => {
  const effect = create();
  const rim = effect.scene.getObjectByName('endurance-ring');
  const camera = new THREE.PerspectiveCamera();
  camera.position.fromArray([-plan.HULL_SEAT.eye[0], plan.HULL_SEAT.eye[1], -plan.HULL_SEAT.eye[2]]);
  camera.updateMatrixWorld(true);
  effect.frame(0.33, camera);
  assert.equal(rim.visible, true);
  effect.dispose();
});

test('the boarding leaf carries a stepped docking ring on its outer face', async () => {
  const { buildShip } = await import('../index.js');
  const ship = buildShip('endurance');
  const pivot = ship.userData.parts.hatch;
  const ring = pivot.getObjectByName('endurance-hatch-docking-ring');
  assert.ok(ring?.isMesh);
  assert.ok(new THREE.Box3().setFromObject(ring).min.z < plan.HATCH.hinge[2] - plan.HATCH.thick);
});

test('the run looks the same every time: the same numbers for the same p, from either camera', () => {
  const effect = create({ outbound: true });
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(-0.35, 2.0, -4.15);
  camera.updateMatrixWorld(true);
  const read = (p) => {
    effect.frame(p, camera, true);
    const sky = effect.scene.children.find((child) => child.isGroup && child.children.some((mesh) => mesh.material?.uniforms));
    const uniforms = sky.children.find((mesh) => mesh.material?.uniforms).material.uniforms;
    return Object.fromEntries(Object.entries(uniforms).map(([name, { value }]) => [name, value?.toArray ? value.toArray() : value]));
  };
  for (const p of [0.1, 0.45, 0.7, 0.95]) assert.deepEqual(read(p), read(p));
  // The outside camera does not turn with the ring: its sky stays still and the ship turns instead.
  camera.position.set(-plan.SCREEN.at[0], plan.SCREEN.at[1], -plan.SCREEN.at[2]);
  camera.updateMatrixWorld(true);
  assert.equal(read(0.5).spin, 0);
  effect.dispose();
  for (const file of readdirSync(here).filter((name) => name.endsWith('.js'))) {
    assert.ok(!/Math\.random|Date\.now|new Date\(/.test(readFileSync(path.join(here, file), 'utf8')), file);
  }
});

///////////////
// The ring's spin
///////////////

// The rooms built on their own: a control worked as a click works it (move from 0 to 1 with the
// click's count), and the frames that follow as idle sees them.
function flightDeck() {
  const scene = new THREE.Scene();
  const inner = endurance.interior.build(scene, kit(hull.ACCENT, hull.PAINT));
  const control = (id) => endurance.interior.controls.find((entry) => entry.id === id);
  const work = (id, count) => {
    for (const p of [0, 0.25, 0.5, 0.75, 1]) control(id).move?.(p, inner, { on: count % 2 === 1, count });
  };
  const run = (from, to, drive, step = 0.05) => {
    for (let t = from; t <= to + 1e-9; t += step) endurance.idle(t, {}, {}, inner, drive);
  };
  return { scene, own: inner.command, work, run };
}
const BERTH = { phase: 'docked', outside: 'hangar', zone: 'cockpit' };
const ORBIT = { phase: 'orbit', outside: 'orbit', zone: 'cockpit' };

test('on the berth the cradle holds the ring: RING SPIN is refused and the lever springs back', () => {
  const { own, work, run } = flightDeck();
  run(0, 0.2, BERTH);
  const rest = own.lever.rotation.x;
  work('spin', 1);
  run(0.25, 0.3, BERTH);
  assert.equal(own.spin.running, false);
  assert.ok(Math.abs(own.spin.inhibitAt - 0.25) < 1e-9, 'the inhibit is noted');
  run(0.35, 2.5, BERTH);
  assert.ok(Math.abs(own.lever.rotation.x - rest) < 1e-6, 'the lever is back at rest');
  assert.equal(own.rpm, 0);
});

test('off the berth RING SPIN brings the ring to 5.6 rpm and 1.00 g over 8 s, and a second throw spins it down', () => {
  const { own, work, run } = flightDeck();
  run(0, 0.2, ORBIT);
  work('spin', 1);
  run(0.25, 4.25, ORBIT);
  assert.ok(own.rpm > 0.5 && own.rpm < RPM - 0.5, `half way ${own.rpm.toFixed(2)} rpm`);
  run(4.3, 8.4, ORBIT);
  assert.ok(Math.abs(own.rpm - RPM) < 1e-6);
  assert.equal(command.gravity(own.rpm).toFixed(2), '1.00');
  work('spin', 2);
  run(8.45, 17, ORBIT);
  assert.equal(own.rpm, 0);
  // Settling on the berth stops a spinning ring.
  work('spin', 3);
  run(17.05, 26, ORBIT);
  assert.ok(Math.abs(own.rpm - RPM) < 1e-6);
  run(26.05, 35, BERTH);
  assert.equal(own.rpm, 0);
});

test("in orbit the ring turns about the hub at the spin readout's rate, and is at rest anywhere else", () => {
  const parts = hull.build(new THREE.Group(), kit(hull.ACCENT, hull.PAINT));
  hull.turn(parts, 10, 5.6, true);
  for (let i = 1; i <= 20; i += 1) hull.turn(parts, 10 + i * 0.05, 5.6, true);
  assert.ok(Math.abs(parts.view.spin.rotation.z - (5.6 * Math.PI * 2) / 60) < 1e-9, `turned ${parts.view.spin.rotation.z}`);
  assert.ok(parts.view.spun.every((made) => !made.frustumCulled));
  hull.turn(parts, 12, 5.6, false);
  assert.equal(parts.view.spin.rotation.z, 0);
  assert.ok(parts.view.spun.every((made) => made.frustumCulled));
});

test('the hull the world builds to show her in orbit is the one turned, and a hull on its cradle stays at rest', async () => {
  const { buildShip, setGear, hideGround } = await import('../index.js');
  const flown = buildShip('endurance');
  const fly = (t, rpm, phase, outside) => endurance.idle(t, flown.userData.parts, {}, { command: { rpm } }, { phase, outside });
  fly(0, 0, 'docked', 'hangar');
  fly(1, 0, 'lift', 'hangar');
  // Built as voyage.js builds the craft it draws in orbit: gear up, cradle hidden.
  const orbit = buildShip('endurance');
  setGear(orbit, 1);
  hideGround(orbit);
  const berth = buildShip('endurance');
  for (let i = 0; i <= 20; i += 1) fly(1.05 + i * 0.05, 5.6, 'orbit', 'orbit');
  const drawn = orbit.userData.parts.view;
  const due = (5.6 * Math.PI * 2) / 60 * 1.05;
  assert.ok(Math.abs(drawn.spin.rotation.z - due) < 1e-9, `the orbit hull turned ${drawn.spin.rotation.z} where ${due} was due`);
  assert.equal(drawn.spin.rotation.z, flown.userData.parts.view.spin.rotation.z);
  assert.equal(berth.userData.parts.view.spin.rotation.z, 0, 'a hull on its cradle is at rest');
  fly(4, 0, 'docked', 'hangar');
  assert.equal(drawn.spin.rotation.z, 0);
  assert.equal(hull.FLOWN.built.size, 0, 'forgotten once she is home');
});

test('seen from inside the rooms the walked modules are left out and the ring is drawn still; from outside it is drawn as it stands', () => {
  const g = new THREE.Group();
  g.position.set(3, -2, 40);
  const parts = endurance.build(g, kit(hull.ACCENT, hull.PAINT));
  parts.view.spin.rotation.z = 0.7;
  g.updateMatrixWorld(true);
  const look = (at, frame) => {
    const camera = new THREE.PerspectiveCamera();
    camera.position.copy(g.localToWorld(new THREE.Vector3(...at)));
    camera.updateMatrixWorld(true);
    const renderer = { info: { render: { frame } } };
    return parts.view.spun.map((made) => {
      const was = made.matrixWorld.clone();
      made.onBeforeRender(renderer, null, camera);
      const now = made.matrixWorld.clone();
      made.onAfterRender();
      assert.ok(made.matrixWorld.equals(was), 'put back after it is drawn');
      return { made, was, now };
    });
  };
  const inside = look(plan.toShip(plan.HELM.eye), 1);
  const gone = inside.filter(({ now }) => now.determinant() === 0);
  const walked = (made) => {
    for (let at = made; at; at = at.parent) if (at.name === 'endurance-walked') return true;
    return false;
  };
  assert.ok(gone.length > 0 && gone.length < inside.length / 2, `${gone.length} of ${inside.length} left out`);
  assert.deepEqual(gone.map(({ made }) => walked(made)), gone.map(() => true), 'only the walked modules are left out');
  for (const { was, now } of look(plan.SCREEN.at, 2)) assert.ok(now.equals(was));
});

test("the outside camera's picture is taken ten times a second, and the lab screen's twin holds it between", () => {
  const scene = new THREE.Scene();
  const room = endurance.interior.build(scene, kit(hull.ACCENT, hull.PAINT));
  const { screen, held } = room.lab;
  assert.equal(screen.userData.outside, 'screen');
  assert.equal(held.userData.outside, undefined);
  let shown = 0;
  for (let i = 0; i < 60; i += 1) {
    kitHold(screen, held, i / 60);
    shown += screen.visible ? 1 : 0;
  }
  assert.equal(shown, 10);
  screen.material = new THREE.MeshBasicMaterial();
  kitHold(screen, held, 2);
  assert.equal(held.material, screen.material);
});

test("the cockpit's window panes are openings onto outside in its forward wall, at the plan's sill and head", () => {
  const scene = new THREE.Scene();
  endurance.interior.build(scene, kit(hull.ACCENT, hull.PAINT));
  const panes = [];
  scene.getObjectByName('zone:cockpit').traverse((made) => {
    if (made.userData.outside === 'window') panes.push(made);
  });
  assert.equal(panes.length, plan.LAYOUT.window.panes.length);
  for (const pane of panes) {
    const box = new THREE.Box3().setFromObject(pane);
    assert.ok(box.min.x > plan.LAYOUT.window.x - 0.2 && box.max.x < plan.LAYOUT.window.x + 0.15);
    assert.ok(Math.abs(box.min.y - plan.LAYOUT.window.sill) < 0.01 && Math.abs(box.max.y - plan.LAYOUT.window.head) < 0.01);
  }
});

///////////////
// The rooms as drawn, probed the way the judges walk them
///////////////

const NEAR = 0.1;            // the walking camera's near plane (world/main.js)
const BLEND = 2.5;           // metres in from the hatch over which the eye comes to its own height (world/cabin.js)
const GRID = 0.1;            // the probe's spacing over every floor
const FLOOR_MISS = 0.05;     // how far under or over the plan's floor the drawn floor may lie
const CELL = 0.25;           // the triangle hash's cell

// Every triangle drawn, in world coordinates, hashed by the cells its box covers.
function drawn(root) {
  const cells = new Map();
  const shown = (o) => { for (let p = o; p; p = p.parent) if (p.visible === false) return false; return true; };
  const at = (v) => Math.floor(v / CELL);
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || !shown(o) || o.material.visible === false || (o.material.transparent && o.material.opacity === 0)) return;
    const position = o.geometry.attributes.position;
    const index = o.geometry.index;
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(o.matrixWorld));
      const tri = new THREE.Triangle(a, b, c);
      tri.from = o;
      const box = new THREE.Box3().setFromPoints([a, b, c]);
      for (let x = at(box.min.x); x <= at(box.max.x); x += 1) for (let y = at(box.min.y); y <= at(box.max.y); y += 1) for (let z = at(box.min.z); z <= at(box.max.z); z += 1) {
        const key = `${x},${y},${z}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(tri);
      }
    }
  });
  // The triangles whose cells meet the box from `lo` to `hi`, each once.
  const near = (lo, hi) => {
    const found = new Set();
    for (let x = at(lo[0]); x <= at(hi[0]); x += 1) for (let y = at(lo[1]); y <= at(hi[1]); y += 1) for (let z = at(lo[2]); z <= at(hi[2]); z += 1) for (const tri of cells.get(`${x},${y},${z}`) ?? []) found.add(tri);
    return found;
  };
  // The nearest face to a point within `reach`, and the first face a segment from `a` to `b` meets.
  const nearest = (p, reach) => {
    const point = new THREE.Vector3(...p);
    const on = new THREE.Vector3();
    let best = { d: Infinity };
    for (const tri of near(p.map((v) => v - reach), p.map((v) => v + reach))) {
      const d = tri.closestPointToPoint(point, on).distanceTo(point);
      if (d < best.d) best = { d, tri, at: on.toArray() };
    }
    return best;
  };
  const meet = (a, b) => {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const length = from.distanceTo(to);
    const ray = new THREE.Ray(from, to.clone().sub(from).normalize());
    const hit = new THREE.Vector3();
    let best = null;
    for (const tri of near([0, 1, 2].map((k) => Math.min(a[k], b[k])), [0, 1, 2].map((k) => Math.max(a[k], b[k])))) {
      if (!ray.intersectTriangle(tri.a, tri.b, tri.c, false, hit)) continue;
      const d = hit.distanceTo(from);
      if (d <= length && (!best || d < best.d)) best = { d, tri, at: hit.toArray() };
    }
    return best;
  };
  return { nearest, meet };
}

// The rooms with the hatch open, and the hull with it: past the sill the feet are on the porch, on
// the gantry's platform.
function boarded() {
  const scene = new THREE.Scene();
  const room = endurance.interior.build(scene, kit(hull.ACCENT, hull.PAINT));
  const ship = new THREE.Group();
  const parts = endurance.build(ship, kit(hull.ACCENT, hull.PAINT));
  endurance.interior.doors(1, parts, room);
  return { room: drawn(scene), ship: drawn(ship) };
}

// The eye's height over the feet, as world/cabin.js sets it: grown to the hull's measure at the hatch
// and coming to the room's own over BLEND metres in.
function eyeOver(x, y, z) {
  const { threshold } = PLAN;
  const d = doorwayOf(threshold.room, threshold.out, x, z);
  if (Math.abs(d.across) > threshold.half * threshold.scale + 1 || d.out < -BLEND || d.out > 0.1 || Math.abs(y - threshold.room[1]) > 0.3) return PLAN.eye;
  const p = Math.min(1, Math.max(0, -d.out) / BLEND);
  return PLAN.eye * (threshold.scale + (1 - threshold.scale) * p * p * (3 - 2 * p));
}

// Every point on a GRID over the plan's floors that the feet can walk to from just inside the hatch,
// or from where the ladder sets them down, with points across every doorway.
function walkable() {
  const points = new Map();
  const add = (x, z, from, tag = '') => {
    const at = standAt(PLAN, x, z, from, true);
    if (at) points.set(`${x.toFixed(3)},${z.toFixed(3)},${at.y.toFixed(2)}`, { x, y: at.y, z, area: at.area, tag });
  };
  for (const area of PLAN.areas) {
    for (const shape of area.shapes) {
      const [cx, cz] = shape.at;
      const [hx, hz] = shape.half;
      for (let i = Math.ceil((cx - hx) / GRID - 1e-6); i * GRID <= cx + hx + 1e-6; i += 1) {
        for (let j = Math.ceil((cz - hz) / GRID - 1e-6); j * GRID <= cz + hz + 1e-6; j += 1) {
          const x = Math.min(cx + hx - 1e-4, Math.max(cx - hx + 1e-4, i * GRID));
          const z = Math.min(cz + hz - 1e-4, Math.max(cz - hz + 1e-4, j * GRID));
          if (within(shape, x, z)) add(x, z, shape.floor ? shape.floor(x, z) : shape.y);
        }
      }
    }
  }
  for (const doorway of PLAN.doorways) {
    const [dx, dz] = ahead(doorway.facing);
    for (let s = -0.6; s <= 0.6 + 1e-6; s += 0.05) add(doorway.at[0] + dx * s, doorway.at[2] + dz * s, doorway.at[1], `doorway ${doorway.id}`);
  }
  for (let s = -0.6; s <= 0.6 + 1e-6; s += 0.05) add(PLAN.threshold.room[0] + s, PLAN.threshold.room[2] - 1e-3, PLAN.threshold.room[1], 'the hatch');
  // Only what is reached on foot from just inside the hatch or the ladder's ends: a seat's gap shut
  // in by its blocks is not.
  const all = [...points.values()];
  const byCell = new Map();
  const key = (x, z) => `${Math.round(x / GRID)},${Math.round(z / GRID)}`;
  for (const p of all) {
    const k = key(p.x, p.z);
    if (!byCell.has(k)) byCell.set(k, []);
    byCell.get(k).push(p);
  }
  const around = (p) => {
    const found = [];
    const [i, j] = [Math.round(p.x / GRID), Math.round(p.z / GRID)];
    for (let a = -2; a <= 2; a += 1) for (let b = -2; b <= 2; b += 1) found.push(...(byCell.get(`${i + a},${j + b}`) ?? []));
    return found;
  };
  const closest = ([x, y, z]) => all.reduce((best, p) => (Math.hypot(p.x - x, p.y - y, p.z - z) < Math.hypot(best.x - x, best.y - y, best.z - z) ? p : best));
  const seeds = [closest([0, plan.CRAFT, -0.4]), ...endurance.interior.controls.filter((control) => control.act === 'go').map((control) => closest(control.to.at))];
  const reached = new Set(seeds);
  const todo = [...seeds];
  while (todo.length) {
    const p = todo.pop();
    for (const q of around(p)) {
      if (reached.has(q) || Math.abs(q.x - p.x) > GRID * 1.5 || Math.abs(q.z - p.z) > GRID * 1.5 || Math.abs(q.y - p.y) > PLAN.climb) continue;
      const mid = standAt(PLAN, (p.x + q.x) / 2, (p.z + q.z) / 2, p.y, true);
      if (!mid || !standAt(PLAN, q.x, q.z, mid.y, true)) continue;
      reached.add(q);
      todo.push(q);
    }
  }
  return { points: [...reached], around };
}

const PROBE = (() => {
  const { room, ship } = boarded();
  return { room, ship, ...walkable() };
})();
const past = (p) => {
  const d = doorwayOf(PLAN.threshold.room, PLAN.threshold.out, p.x, p.z);
  return d.out > 0 && Math.abs(d.across) < PLAN.threshold.half * PLAN.threshold.scale;
};
const where = (p) => `${p.area}${p.tag ? ` (${p.tag})` : ''} at (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`;

test('on a 10 cm grid over every floor of the plan and across its doorways, a drawn floor lies under the feet within 5 cm', () => {
  const missed = [];
  for (const p of PROBE.points) {
    // Past the sill the floor is the hull's: the gantry's platform.
    const [x, y, z] = past(p) ? plan.toShip([p.x, p.y, p.z]) : [p.x, p.y, p.z];
    const hit = (past(p) ? PROBE.ship : PROBE.room).meet([x, y + 0.5, z], [x, y - 1.5, z]);
    if (!hit || Math.abs(hit.d - 0.5) > FLOOR_MISS) missed.push(`${where(p)}: ${hit ? `floor drawn at ${(y + 0.5 - hit.d).toFixed(3)}` : 'nothing drawn'}`);
  }
  for (const id of Object.keys(plan.ROOMS)) assert.ok(PROBE.points.some((p) => p.area === id), `no point probed in ${id}`);
  assert.ok(PROBE.points.length > 10000, `only ${PROBE.points.length} points probed`);
  assert.deepEqual(missed.slice(0, 40), []);
});

test('no drawn face stands between two neighbouring points the feet walk between', () => {
  const crossed = [];
  for (const p of PROBE.points) {
    if (past(p)) continue;
    for (const q of PROBE.around(p)) {
      if (q === p || past(q) || q.x < p.x - 1e-6 || Math.hypot(q.x - p.x, q.z - p.z) > GRID * 1.5 || (q.x - p.x < 1e-6 && q.z < p.z)) continue;
      const mid = standAt(PLAN, (p.x + q.x) / 2, (p.z + q.z) / 2, p.y, true);
      if (!mid || Math.abs(q.y - p.y) > PLAN.climb) continue;
      const top = Math.max(p.y, q.y);
      for (const over of [0.5, 1.0, 1.6]) {
        const hit = PROBE.room.meet([p.x, top + over, p.z], [q.x, top + over, q.z]);
        if (hit) crossed.push(`${where(p)} to (${q.x.toFixed(2)}, ${q.z.toFixed(2)}) at ${over} m: a face at (${hit.at.map((v) => v.toFixed(2))})`);
      }
    }
  }
  assert.deepEqual(crossed.slice(0, 40), []);
});

test("walking up to any wall, jamb or fitting stops the eye at least the camera's near plane and 5 cm from every drawn face", () => {
  const close = [];
  const reach = NEAR + 0.05;
  const stops = new Map();
  const inside = PROBE.points.filter((q) => !past(q));
  for (const p of inside) {
    for (let k = 0; k < 16; k += 1) {
      const a = (k / 16) * Math.PI * 2;
      const [ux, uz] = [Math.sin(a), Math.cos(a)];
      if (standAt(PLAN, p.x + ux * GRID, p.z + uz * GRID, p.y, true)) continue;
      // The feet walk on toward the edge until the plan stops them: found by halving.
      let [lo, hi] = [0, GRID];
      for (let b = 0; b < 14; b += 1) { const m = (lo + hi) / 2; if (standAt(PLAN, p.x + ux * m, p.z + uz * m, p.y, true)) lo = m; else hi = m; }
      const [x, z] = [p.x + ux * lo, p.z + uz * lo];
      const y = standAt(PLAN, x, z, p.y, true).y;
      stops.set(`${x.toFixed(3)},${z.toFixed(3)},${y.toFixed(2)}`, { x, y, z, area: p.area, tag: 'a stop' });
    }
  }
  for (const f of [...stops.values(), ...inside]) {
    const eye = [f.x, f.y + eyeOver(f.x, f.y, f.z), f.z];
    const face = PROBE.room.nearest(eye, reach);
    if (face.d < reach) close.push(`${where(f)}, eye ${eye[1].toFixed(2)}: ${face.d.toFixed(3)} m from a face at (${face.at.map((v) => v.toFixed(2))})`);
  }
  assert.ok(stops.size > 1500, `only ${stops.size} stops found`);
  assert.deepEqual(close.slice(0, 40), []);
});

test('walking toward any wall, jamb or fitting, the feet stop on a drawn floor, never past the wall into undrawn space', () => {
  const missed = [];
  const seen = new Set();
  let stopped = 0;
  for (const p of PROBE.points) {
    if (past(p)) continue;
    for (let k = 0; k < 16; k += 1) {
      const a = (k / 16) * Math.PI * 2;
      const [ux, uz] = [Math.sin(a), Math.cos(a)];
      if (standAt(PLAN, p.x + ux * GRID, p.z + uz * GRID, p.y, true)) continue;
      let [lo, hi] = [0, GRID];
      for (let b = 0; b < 14; b += 1) { const m = (lo + hi) / 2; if (standAt(PLAN, p.x + ux * m, p.z + uz * m, p.y, true)) lo = m; else hi = m; }
      const [x, z] = [p.x + ux * lo, p.z + uz * lo];
      const y = standAt(PLAN, x, z, p.y, true).y;
      // At the sill the plan hands the feet to the hull's platform, probed with the floors above.
      if (z < 0.01 && Math.abs(x) < 1 && y === plan.CRAFT) continue;
      const id = `${x.toFixed(2)},${z.toFixed(2)},${y.toFixed(2)}`;
      if (seen.has(id)) continue;
      seen.add(id);
      stopped += 1;
      const hit = PROBE.room.meet([x, y + 0.5, z], [x, y - 1.5, z]);
      if (!hit || Math.abs(hit.d - 0.5) > FLOOR_MISS) missed.push(`${where({ ...p, x, y, z, tag: 'a stop' })}: ${hit ? `floor drawn at ${(y + 0.5 - hit.d).toFixed(3)}` : 'nothing drawn'}`);
    }
  }
  assert.ok(stopped > 1000, `only ${stopped} stops found`);
  assert.deepEqual(missed.slice(0, 40), []);
});

///////////////
// The parts' own tests: each part file adds the tests of its rooms and controls under its own
// header, and touches no other part's.
///////////////

// hull.js and wormhole.js

test('the hub carries two Rangers, the second facing fore, and two Landers, one at either end of it, no white fore craft', async () => {
  assert.equal(plan.RANGERS.length, 2);
  assert.ok(plan.RANGERS[0].top < plan.RANGERS[0].belly, 'the boarded Ranger faces aft');
  assert.ok(plan.RANGERS[1].top > plan.RANGERS[1].belly, 'its twin faces fore');
  assert.ok(plan.RANGERS[1].belly >= plan.FORE_FACE);
  assert.equal(plan.LANDER, undefined, 'the white craft is gone from the plan');
  assert.deepEqual(plan.LANDERS.map((l) => Math.sign(l.at[1] - plan.HUB[1])), [-1, 1], 'a pod either side of the fore craft');
  const { buildShip } = await import('../index.js');
  const ship = buildShip('endurance');
  const hubMesh = (name) => {
    const found = [];
    ship.traverse((o) => { if (o.isMesh && o.name === `endurance-hub-${name}`) found.push(o); });
    return found[0];
  };
  assert.equal(hubMesh('landerTop'), undefined, 'no white craft skin is built');
  ship.updateMatrixWorld(true);
  const foreTop = ship.getObjectByName('endurance-fore-rangerTop');         // the fore Ranger is its own node
  const top = new THREE.Box3().setFromObject(hubMesh('rangerTop')).union(new THREE.Box3().setFromObject(foreTop));
  assert.ok(top.min.z < plan.RANGERS[0].belly && top.max.z > plan.RANGERS[1].belly, 'a Ranger top on each side of the hub');
  for (const L of plan.LANDERS) {
    const box = new THREE.Box3().setFromObject(hubMesh('pod'));
    assert.ok(box.min.y < L.at[1] && box.max.y > L.at[1] && box.min.x < L.at[0] && box.max.x > L.at[0], 'a grey faceted pod at the Lander');
  }
});

test('each of the four plain modules carries an engine block with three nozzles on its aft face, and the burn lights all four', async () => {
  const { buildShip } = await import('../index.js');
  const ship = buildShip('endurance');
  const view = ship.userData.parts.view;
  assert.equal(view.flames.length, 12);
  const plain = [...plan.PLAIN].sort((a, b) => a - b);
  assert.deepEqual(plain, [1, 5, 7, 11]);
  const seen = new Map();
  for (const halo of view.flames) {
    const [x, y, z] = halo.position.toArray();
    assert.ok(z < plan.HUB[2] - plan.RING.plainDeep / 2, 'on the aft side of the module');
    const deg = (Math.atan2(x - plan.HUB[0], plan.HUB[1] - y) * 180) / Math.PI;
    const k = Math.round(((deg % 360) + 360) % 360 / 30) % 12;
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  assert.deepEqual([...seen.entries()].sort((a, b) => a[0] - b[0]), plain.map((k) => [k, 3]));
  ship.updateMatrixWorld(true);
  const hullMeshes = [];
  view.spin.traverse((object) => { if (object.isMesh && object.name.startsWith('endurance-')) hullMeshes.push(object); });
  for (const halo of view.flames) {
    const at = halo.getWorldPosition(new THREE.Vector3());
    const ray = new THREE.Raycaster(at.add(new THREE.Vector3(0, 0, -0.1)), new THREE.Vector3(0, 0, 1), 0, 0.8);
    const [hit] = ray.intersectObjects(hullMeshes, false);
    assert.ok(hit?.object.name.endsWith('-nozzle'), 'the bell leaves its luminous throat visible');
  }
  hull.burn(ship.userData.parts, 1);
  assert.ok(view.flames.every((halo) => halo.visible), 'the burn lights every nozzle');
});

test('the two windowed side faces have glazing recessed below the hull skin', () => {
  const ship = new THREE.Group();
  hull.build(ship, kit(hull.ACCENT, hull.PAINT));
  ship.updateMatrixWorld(true);
  const meshes = [];
  ship.traverse((object) => { if (object.isMesh) meshes.push(object); });
  const height = plan.HUB[1] + plan.RING.wide / 2;
  for (const side of [-1, 1]) {
    const at = new THREE.Vector3(side * (plan.RING.ri + 3.06), height + 0.4, plan.HUB[2] + 0.66);
    const ray = new THREE.Raycaster(at, new THREE.Vector3(0, -1, 0), 0, 0.8);
    const [hit] = ray.intersectObjects(meshes, false);
    assert.match(hit?.object.name ?? '', /-moduleGlass$/);
    assert.ok(hit.point.y < height - 0.04);
  }
});

// command.js

// The airlock and the cockpit built with the rest, read by zone.
function commandRooms() {
  const scene = new THREE.Scene();
  const inner = endurance.interior.build(scene, kit(hull.ACCENT, hull.PAINT));
  scene.updateMatrixWorld(true);
  return { scene, inner, zone: (id) => scene.getObjectByName(`zone:${id}`) };
}

test('the cockpit inspection can lock TARS in its slot with a clear path from both seated eyes to the controls', () => {
  const { scene, zone } = commandRooms();
  const robot = mountTars(zone('cockpit'));
  scene.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(robot);
  const { at: [x, z], half: [hx, hz] } = plan.LAYOUT.slot;
  assert.ok(bounds.min.x > x - hx && bounds.max.x < x + hx);
  assert.ok(bounds.min.z >= z - hz && bounds.max.z <= z + hz);
  for (const { eye } of [plan.HELM, plan.COPILOT]) {
    const from = new THREE.Vector3(...eye);
    for (const name of ['throttles', 'spinLever', 'returnSwitch', 'extcamKey']) {
      const target = scene.getObjectByName(name).getWorldPosition(new THREE.Vector3());
      const ray = new THREE.Ray(from, target.sub(from).normalize());
      assert.equal(ray.intersectsBox(bounds), false, name);
    }
  }
});

test('the closed hub hatch faces the airlock in the inspection and returns to its open rest pose', () => {
  const { scene } = commandRooms();
  const hatch = scene.getObjectByName('endurance-hub-hatch');
  const open = new THREE.Box3().setFromObject(hatch, true);
  inspectHubHatch(scene, true);
  const shut = new THREE.Box3().setFromObject(hatch, true);
  assert.ok(shut.max.x - shut.min.x > 2.0);
  assert.ok(shut.max.z - shut.min.z < 0.3);
  assert.ok(Math.abs(shut.getCenter(new THREE.Vector3()).z - plan.ROOMS.tube.z[0]) < 0.2);
  inspectHubHatch(scene, false);
  assert.deepEqual(new THREE.Box3().setFromObject(hatch, true), open);
});

test('incident photography stages the hull and exterior flight effect in isolated scenes', () => {
  const seen = [];
  const renderer = {
    shadowMap: { enabled: false },
    render(scene) {
      seen.push({
        debris: scene.getObjectByName('endurance-breakup-debris')?.visible ?? false,
        detached: scene.getObjectByName('endurance-detached-ranger')?.children.some((child) => child.visible) ?? false,
        hole: scene.getObjectByName('endurance-gargantua')?.visible ?? false,
        flight: scene.children.some((group) => group.children.some((child) => child.material?.uniforms?.centre)),
      });
    },
    domElement: { toDataURL: () => '' },
  };
  const capture = photography(endurance, renderer, 1.6);
  const camera = { at: [0, 10, 42], look: [0, 10, 4], fov: 38 };
  for (const frame of ['04', '39', '45', '01']) capture(frame, camera);
  assert.deepEqual(seen, [
    { debris: true, detached: true, hole: false, flight: false },
    { debris: false, detached: false, hole: false, flight: true },
    { debris: false, detached: true, hole: true, flight: false },
    { debris: false, detached: false, hole: false, flight: false },
  ]);
  assert.equal(renderer.shadowMap.enabled, false);
});

test('every numbered board frame has a staged camera and uses the current ship renderer', () => {
  const rendered = [];
  const capture = photography(endurance, {
    shadowMap: { enabled: false },
    render(scene, camera) {
      const object = (name) => scene.getObjectByName(name);
      rendered.push({
        scene, camera: camera.position.toArray(),
        liner: object('endurance-hab-pod2-hinge')?.visible === false,
        mounted: Boolean(object('endurance-tars-mounted')),
        torn: object('endurance-torn-module-face')?.visible === true,
      });
    },
    domElement: { toDataURL: () => 'data:image/png;base64,fresh' },
  }, 1.6);
  const frames = Array.from({ length: 45 }, (_, i) => String(i + 1).padStart(2, '0'));
  for (const frame of frames) {
    assert.ok(STILLS[frame]?.look, frame);
    assert.match(capture(frame, STILLS[frame]), /^data:image\/png/);
  }
  const still = (frame) => rendered[frame - 1];
  for (const frame of [39, 40]) assert.ok(still(frame).scene.getObjectByName('endurance-hub-rangerTop'));
  assert.notDeepEqual(rendered[38].camera, rendered[39].camera);
  assert.equal(still(26).liner, true);
  assert.equal(still(27).liner, false);
  assert.equal(still(37).mounted, true);
  assert.equal(still(43).torn, true);
  assert.equal(still(44).torn, false);
});

test('the pair runner rejects stale output and composes the complete board from fresh staged captures', async (t) => {
  const folder = mkdtempSync(path.join(os.tmpdir(), 'endurance-pairs-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const refs = path.join(folder, 'frames');
  const ours = path.join(folder, 'ours');
  const pairs = path.join(folder, 'pairs');
  mkdirSync(refs);
  mkdirSync(ours);
  const numbers = Object.keys(STILLS).sort();
  for (const nn of numbers) writeFileSync(path.join(refs, `${nn}-reference.jpg`), nn);
  const stale = path.join(ours, '15.png');
  writeFileSync(stale, 'previous capture');
  const shots = [];
  const page = {
    async evaluateHandle() {
      return {
        async evaluate(_, { nn }) {
          shots.push(nn);
          return ['png', 'jpeg'].map((type) => `data:image/${type};base64,${Buffer.from(`${type}-${nn}`).toString('base64')}`);
        },
        async dispose() {},
      };
    },
  };
  const paths = { refs, ours, pairs };
  await assert.rejects(capturePairs({ page }, paths), /empty.*ours/);
  assert.equal(readFileSync(stale, 'utf8'), 'previous capture');
  rmSync(stale);
  await assert.rejects(capturePairs({ page }, { ...paths, pairsOnly: true }), /fresh capture/);
  assert.deepEqual(shots, []);

  await capturePairs({ page }, paths);
  assert.deepEqual(shots, numbers);
  const manifest = JSON.parse(readFileSync(path.join(pairs, 'manifest.json'), 'utf8'));
  assert.deepEqual(Object.keys(manifest).sort(), numbers);
  for (const nn of numbers) {
    assert.equal(readFileSync(path.join(ours, `${nn}.png`), 'utf8'), `png-${nn}`);
    assert.equal(readFileSync(path.join(pairs, `${nn}.jpg`), 'utf8'), `jpeg-${nn}`);
    const hash = (data) => createHash('sha256').update(data).digest('hex');
    assert.deepEqual(manifest[nn], { reference: hash(nn), capture: hash(`png-${nn}`), pair: hash(`jpeg-${nn}`) });
  }
});

test('the turned wheel puts the spoke up and right and the module close-up faces its window band', () => {
  const render = (scene, camera) => {
    scene.updateMatrixWorld(true);
    if (frame === '02') {
      const wheel = scene.getObjectByName('endurance-walked');
      const hub = wheel.localToWorld(new THREE.Vector3(...plan.HUB)).project(camera);
      const spoke = wheel.localToWorld(new THREE.Vector3(...plan.round(0, plan.SPOKE.to))).project(camera);
      assert.ok(spoke.x > hub.x + 0.07 && spoke.y > hub.y + 0.07);
      const alongAxis = Math.abs(camera.getWorldDirection(new THREE.Vector3()).z);
      assert.ok(alongAxis > 0.7 && alongAxis < 0.85, 'the oblique camera preserves the wheel profile');
    } else {
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(0, 0), camera);
      const hit = ray.intersectObject(scene.getObjectByName('endurance-helm-rim'))[0];
      assert.ok(hit && hit.point.x > 6 && hit.face.normal.y > 0.95);
    }
  };
  const capture = photography(endurance, { render, shadowMap: {}, domElement: { toDataURL: () => '' } }, 1.6);
  let frame = '02';
  capture(frame);
  frame = '11';
  capture(frame);
});

test('the module close-up keeps the Ranger, recessed glazing and flag in the frame', () => {
  const capture = photography(endurance, {
    shadowMap: {},
    render(scene, camera) {
      scene.updateMatrixWorld(true);
      const meshes = [];
      scene.traverseVisible((object) => { if (object.isMesh) meshes.push(object); });
      const ray = new THREE.Raycaster();
      const aim = (x, y) => {
        const point = new THREE.Vector3(x, y, 0);
        ray.setFromCamera(point, camera);
        return ray.intersectObjects(meshes, false)[0]?.object.name;
      };
      for (const [point, name] of [
        [[8.66, 11.235, 4.66], /-moduleGlass$/],
        [[8.60, 11.337, 3.93], /-flag$/],
        [[0.50, 10.4, 6.92], /^endurance-fore-(gasket|rangerTop)$/],
      ]) {
        const { x, y } = new THREE.Vector3(...point).project(camera);
        assert.ok(Math.abs(x) < 0.9 && Math.abs(y) < 0.9, String(point));
        assert.match(aim(x, y) ?? '', name);
      }
    },
    domElement: { toDataURL: () => '' },
  }, 1.6);
  capture('41');
});

test('cargo bags provide matching texture coordinates and rounded normals for their shoulders', () => {
  const scene = new THREE.Scene();
  endurance.interior.build(scene, kit(endurance.accent, endurance.paint));
  const { attributes } = scene.getObjectByName('endurance-dock-junction-bagCloth').geometry;
  assert.equal(attributes.uv.count, attributes.position.count);
  assert.equal(attributes.normal.count, attributes.position.count);
  const a = new THREE.Vector3().fromBufferAttribute(attributes.normal, 0);
  const b = new THREE.Vector3().fromBufferAttribute(attributes.normal, 1);
  assert.ok(a.distanceTo(b) > 0.05, 'the corner normals vary across the bevel');
});

test('the airlock keeps within 7,000 triangles and 1 lamp, the cockpit within 24,000 and 2', () => {
  const { zone } = commandRooms();
  for (const [id, most, lamps] of [['airlock', 7000, 1], ['cockpit', 24000, 2]]) {
    let triangles = 0;
    let lights = 0;
    zone(id).traverse((o) => {
      if (o.isMesh) triangles += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      if (o.isPointLight) lights += 1;
    });
    assert.ok(triangles <= most, `${id}: ${triangles} triangles`);
    assert.equal(lights, lamps, `${id}: lamps`);
  }
});

test("the airlock has its switch panel beside the hatch, two lit and two dim round-cornered windows by the pressure door, and its three emergency bags", () => {
  const { scene, zone } = commandRooms();
  const panel = scene.getObjectByName('hatchPanel');
  assert.equal(zoneOf(panel), 'airlock');
  const at = panel.getWorldPosition(new THREE.Vector3());
  const parent = zone('airlock').getWorldPosition(new THREE.Vector3());
  assert.ok(Math.abs(at.x - parent.x - plan.LAYOUT.hatchPanel[0]) < 0.02, 'the panel is where the plan puts it');
  const named = (name) => {
    const found = [];
    zone('airlock').traverse((o) => o.name === name && found.push(o));
    return found;
  };
  assert.equal(named('endurance-airlock-pane-lit').length, 2);
  assert.equal(named('endurance-airlock-pane-dim').length, 2);
  const [bags] = named('endurance-airlock-bag');
  assert.equal(bags.geometry.attributes.position.count / 24 >= 3, true, 'three boxes at least in the bag heap');
});

test("the cockpit's seats stand side by side before the window, in black upholstery with a rolled back", () => {
  const { scene } = commandRooms();
  const pilot = scene.getObjectByName('pilotSeat').getWorldPosition(new THREE.Vector3());
  const copilot = scene.getObjectByName('copilotSeat').getWorldPosition(new THREE.Vector3());
  assert.ok(Math.abs(pilot.x - copilot.x) < 1e-6, 'side by side');
  assert.ok(Math.abs(pilot.z - copilot.z) > 1.0, 'a slot wide between them');
  const seat = scene.getObjectByName('zone:cockpit').getObjectByName('endurance-cockpit-seat');
  assert.ok(seat.material.map, 'upholstery is painted');
});

// dock.js

// habitat.js

// The rooms built with the rest, the hab part's own, each zone's group, and a bed's control worked as
// a click works it (move from 0 to 1, on or off).
function habRooms() {
  const scene = new THREE.Scene();
  const inner = endurance.interior.build(scene, kit(hull.ACCENT, hull.PAINT));
  scene.updateMatrixWorld(true);
  const zone = (id) => scene.getObjectByName(`zone:${id}`);
  const work = (id, on) => {
    const control = endurance.interior.controls.find((entry) => entry.id === id);
    for (const p of [0, 0.25, 0.5, 0.75, 1]) control.move(p, inner, { on, count: on ? 1 : 2 });
    scene.updateMatrixWorld(true);
  };
  return { scene, inner, own: inner.hab, zone, work };
}
const zoneOf = (o) => {
  for (let at = o; at; at = at.parent) if (at.userData.zone) return at.userData.zone;
  return null;
};

test('the cryo module holds the three beds where the plan puts them, each a control, and no fourth', () => {
  const { scene } = habRooms();
  const lids = endurance.interior.controls.filter((control) => control.kind === 'lid');
  assert.deepEqual(lids.map((control) => control.id), ['pod1', 'pod2', 'pod3']);
  plan.LAYOUT.beds.forEach((bed, i) => {
    const part = scene.getObjectByName(`pod${i + 1}Lid`);
    assert.equal(zoneOf(part), 'cryo');
    const box = new THREE.Box3().setFromObject(part);
    assert.ok(Math.abs((box.min.x + box.max.x) / 2 - bed.at[0]) < 0.03, `bed ${i + 1} along the room`);
    assert.ok(Math.abs((box.min.z + box.max.z) / 2 - bed.at[2]) < 0.03, `bed ${i + 1} across it`);
    assert.ok(box.max.x - box.min.x <= 2 * bed.half[0] + 0.02 && box.max.z - box.min.z <= 2 * bed.half[1] + 0.02, `bed ${i + 1} within its block`);
    assert.ok(box.max.y - plan.RING_Y < 1.0, `bed ${i + 1} stands waist high, shut`);
  });
});

test("working a bed lifts its lid on the bed's long side to stand over the bed, and working it again lowers it shut", () => {
  const { scene, own, work } = habRooms();
  const control = endurance.interior.controls.find((entry) => entry.id === 'pod2');
  const bed = plan.LAYOUT.beds[1];
  const lidOf = (n) => scene.getObjectByName(`endurance-hab-pod${n}-lid`);
  assert.match(control.tip({ hab: own }), /lift/);
  work('pod2', true);
  const up = new THREE.Box3().setFromObject(lidOf(2));
  assert.ok(up.max.y - plan.RING_Y > 1.4, `the lid stands up to ${(up.max.y - plan.RING_Y).toFixed(2)} m`);
  assert.ok(up.min.x > bed.at[0] - bed.half[0] - 0.1 && up.max.x < bed.at[0] + bed.half[0], 'the lid stands over its own bed');
  assert.ok(up.min.z > bed.at[2] - bed.half[1] - 0.01 && up.max.z < bed.at[2] + bed.half[1] + 0.01, 'hinged on the long side, it keeps to the bed along it');
  assert.equal(own.beds[0].hinge.rotation.z, 0);
  assert.equal(own.beds[2].hinge.rotation.z, 0);
  assert.match(control.tip({ hab: own }), /lower/);
  work('pod2', false);
  assert.ok(Math.abs(own.beds[1].hinge.rotation.z) < 1e-9);
  assert.ok(new THREE.Box3().setFromObject(lidOf(2)).max.y - plan.RING_Y < 1.0, 'shut again');
  assert.match(control.tip({ hab: own }), /lift/);
});

test("the cryo-lab's two windows are openings in its fore wall's bay, and the crew quarters' one tops the column on its far wall", () => {
  const { zone } = habRooms();
  const panes = (id) => {
    const found = [];
    zone(id).traverse((o) => {
      if (o.userData.outside === 'window') found.push(new THREE.Box3().setFromObject(o));
    });
    return found;
  };
  const cryo = panes('cryo');
  assert.equal(cryo.length, 2);
  for (const box of cryo) {
    assert.ok(box.min.z > plan.RZ[1], 'beyond the fore wall');
    assert.ok(box.min.y - plan.RING_Y > 0.9 && box.max.y - plan.RING_Y < 1.7, 'at a look-out height');
  }
  const bunks = panes('bunks');
  assert.equal(bunks.length, 1);
  assert.ok(bunks[0].min.x > plan.ROOMS.bunks.x[1], 'beyond the far wall');
  assert.ok(bunks[0].min.y - plan.RING_Y > 1.5, 'the top of the column');
});

test("the aft wall's three recesses open back behind it, the pressure door at the back of the middle one", () => {
  const { zone } = habRooms();
  const ray = new THREE.Raycaster();
  for (const recess of plan.LAYOUT.recesses) {
    for (const dx of [-0.3, 0, 0.3]) {
      ray.set(new THREE.Vector3(recess.at[0] + dx, recess.at[1] + 0.9, 2.0), new THREE.Vector3(0, 0, -1));
      const hit = ray.intersectObject(zone('cryo'), true).find((h) => h.object.material.visible !== false);
      assert.ok(hit && hit.point.z < plan.RZ[0] - 0.02, `recess at ${recess.at[0]} is open at ${dx}: hit at ${hit?.point.z.toFixed(2)}`);
    }
  }
  const at = zone('cryo').getObjectByName('endurance-hab-door').getWorldPosition(new THREE.Vector3());
  assert.ok(Math.abs(at.x - plan.LAYOUT.recesses[1].at[0]) < 0.01 && at.z < plan.RZ[0] - 0.3);
});

test('the hab rooms keep within their budgets: the cryo-lab 31,100 triangles and 2 lamps, the bunks 11,000 and 1, none of them blue', () => {
  const { zone } = habRooms();
  for (const [id, most, lamps] of [['cryo', 31100, 2], ['bunks', 11000, 1]]) {
    let triangles = 0;
    const lights = [];
    zone(id).traverse((o) => {
      if (o.isMesh) triangles += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      if (o.isPointLight) lights.push(o);
    });
    assert.ok(triangles <= most, `${id}: ${triangles} triangles`);
    assert.equal(lights.length, lamps);
    for (const light of lights) assert.ok(light.color.b - light.color.r < 0.1, `${id}: a white lamp, not a blue glow`);
  }
});

test("the crew quarters' bunk stands inside its block along the fore side, not at the ring's floor height read as a depth", () => {
  const { zone } = habRooms();
  const { at, half } = plan.LAYOUT.bunk;
  const gauge = zone('bunks').getObjectByName('endurance-hab-bunk-gauge').getWorldPosition(new THREE.Vector3());
  assert.ok(gauge.z > at[2] - half[1] && gauge.z < at[2] + half[1], `the post's gauge at z ${gauge.z}`);
  assert.ok(gauge.x > at[0] - half[0] && gauge.x < at[0] + half[0]);
  assert.ok(plan.ROOMS.bunks.z[0] < gauge.z && gauge.z < plan.ROOMS.bunks.z[1]);
});

// lab.js
// The command module's two rooms, the flight deck (lab) and the comms room (comms), as built.
function labRooms() {
  const scene = new THREE.Scene();
  const inner = endurance.interior.build(scene, kit(hull.ACCENT, hull.PAINT));
  scene.updateMatrixWorld(true);
  return { scene, inner, zone: (id) => scene.getObjectByName(`zone:${id}`) };
}
const trianglesIn = (group) => {
  let n = 0;
  group.traverse((o) => {
    if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
  });
  return n;
};

test('the flight deck holds 18,000 triangles and 2 lamps, the comms room 13,000 and 1', () => {
  const { zone } = labRooms();
  for (const [id, most, lamps] of [['lab', 18000, 2], ['comms', 13000, 1]]) {
    const lights = [];
    zone(id).traverse((o) => o.isPointLight && lights.push(o));
    assert.ok(trianglesIn(zone(id)) <= most, `${id}: ${trianglesIn(zone(id))} triangles`);
    assert.equal(lights.length, lamps, `${id}: its lamps`);
  }
});

test('the flight deck is named for the command module, not a lab module', () => {
  assert.equal(PLAN.areas.find((a) => a.id === 'lab').name, "The command module's flight deck");
  assert.equal(PLAN.areas.find((a) => a.id === 'comms').name, "The command module's comms room");
  const source = readFileSync(path.join(here, 'lab.js'), 'utf8');
  assert.ok(!/lab module|LAB 11/i.test(source), 'no lab module in the text');
  assert.ok(!/\bDX\b/.test(source), 'the offset is folded into the measures');
});

test('the controls comms, record and commsSeat point at parts the comms room has, within reach of the plan', () => {
  const { scene } = labRooms();
  const ids = ['comms', 'record', 'commsSeat'];
  for (const id of ids) {
    const control = endurance.interior.controls.find((entry) => entry.id === id);
    assert.ok(control, id);
    assert.ok(scene.getObjectByName(control.part), `${id}: the part ${control.part}`);
  }
  const [x, , z] = plan.LAYOUT.monitor;
  const screen = scene.getObjectByName('commsScreen');
  const at = new THREE.Vector3();
  screen.getWorldPosition(at);
  const room = plan.ROOMS.comms;
  assert.ok(at.x > room.x[0] && at.x < room.x[1], 'the CRT stands inside the comms room');
  assert.ok(Math.abs(at.z - z) < 0.01 && Math.abs(at.x - x) < 0.01, 'the CRT is at LAYOUT.monitor');
});

test('the flight deck keeps its screen on its arm and the twin, and the record key moves and lights', () => {
  const { scene, inner } = labRooms();
  assert.equal(inner.lab.screen.userData.outside, 'screen');
  assert.ok(inner.lab.held);
  const control = endurance.interior.controls.find((entry) => entry.id === 'record');
  const key = scene.getObjectByName('recordKey');
  const rest = key.position.z;
  control.move(0.125, inner, { on: true, count: 1 });
  assert.ok(key.position.z !== rest, 'the key goes in');
  control.move(1, inner, { on: true, count: 1 });
  assert.ok(Math.abs(key.position.z - rest) < 1e-9, 'and comes back');
});

test('the flight deck has about eight screens in the monitor wall and eight labelled drawers, the comms room about twenty lit lamps', () => {
  const source = readFileSync(path.join(here, 'lab.js'), 'utf8');
  assert.equal((source.match(/face: 'screen\d'/g) ?? []).length, 8);
  assert.equal((source.match(/const LIT = \[([^\]]*)\]/)[1].split(',').length), 20);
  assert.equal(source.match(/const ITEMS = \[([^\]]*)\]/)[1].split(',').length, 8);
});
