// The stern hatch and dry steps, walkable rooms, flight controls, and the Ranger's sortie.
//
//   node --test world/ships/ranger/ranger.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { walkStep, standAt, seenFrom } from '../../floorplan.js';
import { missedJoins } from '../testkit.mjs';
import { THREE } from '../../../storyboard/rig.js';
import { kit } from '../../../storyboard/shipkit.js';
import ranger from '../ranger.js';
import { LAYOUT } from './plan.js';
import { engines } from './hull.js';
import { create, roll, planetAt, puff, SECONDS } from './burn.js';
import * as cockpitPart from './cockpit.js';
import * as cabinPart from './cabin.js';
import * as airlockPart from './airlock.js';

// The hull lettering and the quilt are drawn on a canvas. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const hull = () => {
  const g = new THREE.Group();
  const parts = ranger.build(g, kit(ranger.accent, ranger.paint));
  return { g, parts };
};
const plan = ranger.interior.plan;

const PORCH = LAYOUT.porch;

test('each end of the standing route draws the far room through the aligned doorways', () => {
  for (const [zone, far, direction] of [['airlock', 'cockpit', 1], ['cockpit', 'airlock', -1]]) {
    const origin = plan.areas.find(({ id }) => id === zone).spawn.at;
    const camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.2, 50);
    camera.position.set(origin[0], origin[1] + plan.eye, origin[2]);
    camera.lookAt(0, camera.position.y, origin[2] + direction);
    camera.updateMatrixWorld(true);
    const frustum = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    const sees = ({ at, span }) => frustum.intersectsSphere(
      new THREE.Sphere(new THREE.Vector3(at[0], at[1] + span[1] / 2, at[2]), Math.hypot(...span) / 2),
    );
    assert.ok(seenFrom(plan, zone, sees).has(far), far);
  }
});

test('the Ranger is walked into through its stern hatch and flown through its windows', () => {
  const room = ranger.interior;
  assert.equal(room.entry, 'walk');
  assert.equal(ranger.boarding, undefined);
  assert.equal(room.flight.view, 'windows');
  assert.equal(room.flight.hull, true);
  assert.equal(room.hullInView, true);
  assert.deepEqual(plan.areas.map((area) => area.id), ['airlock', 'dock', 'cabin', 'cockpit']);
  const acts = room.controls.map((control) => control.act);
  for (const act of ['sit', 'depart', 'home']) assert.ok(acts.includes(act), act);
  assert.ok(room.controls.some((control) => control.act === 'sit' && control.seat.helm));
});

test("the Ranger's dry steps are there to walk on only once the stern hatch is open", () => {
  const { stern, steps } = LAYOUT;
  assert.equal(PORCH.floor(0, stern - steps.run * 0.25, 0), null);
  assert.equal(PORCH.floor(0, stern - steps.run * 0.25, steps.ready - 0.01), null);
  assert.equal(PORCH.floor(0, stern - steps.run * 0.25, 1), LAYOUT.deck);
  assert.equal(PORCH.floor(0, stern - steps.run * 0.75, 1), steps.rise);
  assert.equal(PORCH.floor(6, -14, 0), 0);
  assert.ok(steps.rise <= plan.climb && LAYOUT.deck - steps.rise <= plan.climb, 'each riser is a step');
});

test("a stride crosses each of the Ranger's floor joins both ways", () => {
  const { deck, stern, joins } = LAYOUT;
  assert.deepEqual(missedJoins([
    ['Ranger airlock into the docking trunk', plan, deck, [0, joins.dock - 0.12], [0, joins.dock + 0.12]],
    ['Ranger docking trunk into the cabin', plan, deck, [0, joins.cabin - 0.12], [0, joins.cabin + 0.12]],
    ['Ranger cabin into the cockpit', plan, deck, [0, joins.cockpit - 0.12], [0, joins.cockpit + 0.12]],
    ['Ranger center aisle past the seat backs', plan, deck, [0, 1.77], [0, 1.99]],
  ]), []);
  assert.ok(stern < joins.dock);
});

test("the Ranger rises on its landing jets before its main engines light, and is dark at rest", () => {
  const { parts } = hull();
  const lit = (list) => list.some(({ fire }) => fire.visible);
  engines(parts, { phase: 'docked' });
  assert.ok(!lit(parts.jets) && !lit(parts.flames), 'dark on the berth');
  engines(parts, { phase: 'lift', flight: 0.2 });
  assert.ok(lit(parts.jets) && !lit(parts.flames), 'jets first');
  engines(parts, { phase: 'lift', flight: 0.8 });
  assert.ok(lit(parts.flames), 'then the main engines');
  engines(parts, { phase: 'jump', flight: 1 });
  assert.ok(lit(parts.flames) && !lit(parts.jets), 'burning in the run');
  engines(parts, { phase: 'orbit', flight: 1 });
  assert.ok(!lit(parts.jets) && !lit(parts.flames), 'quiet in orbit');
  // Unlit, the plumes are shrunk to their lips, so nothing hangs below the deck or past the tail.
  const g = new THREE.Group();
  for (const { fire } of [...parts.jets, ...parts.flames]) g.add(fire.clone());
  const box = new THREE.Box3().setFromObject(g);
  assert.ok(box.isEmpty() || (box.min.y >= 0 && box.min.z >= -12.5));
});

test('both stern engine mouths are unobstructed by the exterior cap', () => {
  const { g } = hull();
  g.updateMatrixWorld(true);
  const solids = [];
  g.traverseVisible((object) => { if (object.isMesh) solids.push(object); });
  for (const eyeX of [-8, 0, 8]) {
    for (const { at: [x, y] } of LAYOUT.engines) {
      const eye = new THREE.Vector3(eyeX, 1.8, -16);
      const mouth = new THREE.Vector3(x, y + 0.18, LAYOUT.stern);
      const [hit] = new THREE.Raycaster(eye, mouth.sub(eye).normalize()).intersectObjects(solids, false);
      assert.ok(hit && hit.object.parent.name === 'body', `${eyeX} to ${x}`);
      assert.ok(hit.point.z > LAYOUT.stern + 0.14, 'the first surface is inside the mouth');
    }
  }
});

test("the Ranger's run rolls and comes level, grows the planet and puffs its nose thrusters", () => {
  assert.equal(roll(0), 0);
  assert.ok(Math.abs(roll(1)) < 1e-9);
  assert.ok(roll(0.5) > 0.3, `rolled in the burn (${roll(0.5).toFixed(2)})`);
  const start = planetAt(0);
  const end = planetAt(1);
  assert.ok(start.size < 0.02, `a small disc at first (${start.size.toFixed(3)} rad)`);
  assert.ok(end.size > 0.9, `filling the lower view at the end (${end.size.toFixed(2)} rad)`);
  assert.ok(end.limb > 0.05 && end.limb < 0.3, 'its limb under the windows');
  assert.ok(puff(0.04) > 0.5 && puff(0.5) === 0 && puff(0.86) > 0.5, 'puffs on separation and braking');
  for (const outbound of [true, false]) {
    const effect = create({ outbound });
    assert.ok(effect.scene.isScene && effect.seconds === (outbound ? SECONDS.out : SECONDS.home));
    const eye = new THREE.PerspectiveCamera();
    for (const p of [0, 0.3, 0.6, 1]) effect.frame(p, eye, outbound);
    effect.dispose();
  }
});

///////////////
// The cockpit
///////////////

// The cockpit alone, built into its zone, with a clock to run its idle by and its controls to
// work as a click does: move from 0 to 1 with the control's state.
const cockpitRoom = () => {
  const zone = new THREE.Group();
  const scene = new THREE.Scene();
  scene.add(zone);
  const own = cockpitPart.build({ zones: { cockpit: zone } });
  const control = (id) => cockpitPart.controls.find((entry) => entry.id === id);
  const counts = {};
  const work = (id) => {
    counts[id] = (counts[id] ?? 0) + 1;
    const state = { on: counts[id] % 2 === 1, count: counts[id] };
    for (const p of [0, 0.5, 1]) control(id).move?.(p, own, state);
  };
  let t = 0;
  const run = (seconds, drive = {}) => {
    for (const end = t + seconds; t < end; t += 1 / 30) cockpitPart.idle(t, own, { phase: 'docked', flight: 0, ...drive });
  };
  return { zone, own, control, work, run };
};
const shownMode = (own) => JSON.parse(own.dockScreen.shown).mode;

test("the Ranger's cockpit names every part its controls work, and Cooper's seat is the helm", () => {
  const { zone, control } = cockpitRoom();
  const want = { 'ranger-seat': 'sit', 'ranger-seat-brand': 'sit', 'ranger-detach': 'depart', 'ranger-dock': 'home', 'ranger-power': undefined, 'ranger-comms': 'sessions', 'ranger-ptt': 'reply' };
  assert.deepEqual(cockpitPart.controls.map((entry) => entry.id).sort(), Object.keys(want).sort());
  for (const [id, act] of Object.entries(want)) {
    assert.equal(control(id).act, act, id);
    assert.ok(zone.getObjectByName(control(id).part), `${id} names a part in the room (${control(id).part})`);
  }
  assert.ok(control('ranger-seat').seat.helm && !control('ranger-seat-brand').seat.helm);
  assert.deepEqual(control('ranger-seat').seat.eye, LAYOUT.seats.cooper.eye);
  let windows = 0;
  let screens = 0;
  zone.traverse((child) => {
    if (child.userData.outside === 'window') windows += 1;
    if (child.userData.outside === 'screen') screens += 1;
  });
  assert.equal(windows, 10, 'each aperture is glazed');
  assert.equal(screens, 1, 'the hull camera on the main panel');
});

test("each front seat's eye in the Ranger's cockpit is over the floor and nothing solid is within 18 cm of it", () => {
  const zone = new THREE.Group();
  const scene = new THREE.Scene();
  scene.add(zone);
  cockpitPart.build({ zones: { cockpit: zone } });
  zone.updateMatrixWorld(true);
  const solid = [];
  zone.traverse((child) => {
    if (child.isMesh && child.material.visible !== false && !child.userData.outside) solid.push(child);
  });
  const caster = new THREE.Raycaster();
  for (const id of ['ranger-seat', 'ranger-seat-brand']) {
    const { eye } = cockpitPart.controls.find((entry) => entry.id === id).seat;
    const under = standAt(plan, eye[0], eye[2], LAYOUT.deck, true);
    assert.ok(under && under.area === 'cockpit', `${id}: over the cockpit's floor`);
    assert.ok(eye[1] - under.y > 1.3 && eye[1] - under.y < 1.6, `${id}: at a sitting height`);
    for (let i = 0; i < 64; i += 1) {
      const y = 1 - ((i + 0.5) / 64) * 2;
      const a = i * 2.39996;
      const r = Math.sqrt(1 - y * y);
      caster.set(new THREE.Vector3(...eye), new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
      caster.far = 0.18;
      assert.equal(caster.intersectObjects(solid, false).length, 0, `${id}: clear of the eye along line ${i}`);
    }
  }
});

// The view from a seat is the cabin's: 62 degrees high (world/cabin.js FOV), the walk's 1280 by 800.
test("from the helm seat, the head not turned, both docking switches are on screen and pointed at there", () => {
  const { zone, control } = cockpitRoom();
  zone.updateMatrixWorld(true);
  const { eye, look } = control('ranger-seat').seat;
  const camera = new THREE.PerspectiveCamera(62, 1280 / 800, 0.05, 50);
  camera.position.set(...eye);
  camera.lookAt(...look);
  camera.updateMatrixWorld(true);
  const parts = cockpitPart.controls.map((entry) => zone.getObjectByName(entry.part)).filter(Boolean);
  for (const id of ['ranger-detach', 'ranger-dock']) {
    const part = zone.getObjectByName(control(id).part);
    const at = part.getWorldPosition(new THREE.Vector3()).project(camera);
    assert.ok(Math.abs(at.x) < 0.9 && Math.abs(at.y) < 0.9 && at.z < 1, `${id} on screen (${at.x.toFixed(2)}, ${at.y.toFixed(2)})`);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(at.x, at.y), camera);
    const first = ray.intersectObjects(parts, true)[0];
    assert.ok(first && (first.object === part || part.getObjectById(first.object.id)), `${id} is the control struck there (${first?.object.name})`);
  }
});

test("the Ranger's main bus powers down toggle by toggle and back up through a lamp test, leaving the sessions CRT and hull camera alone", () => {
  const { zone, own, control, work, run } = cockpitRoom();
  const camera = [];
  zone.traverse((child) => child.userData.outside === 'screen' && camera.push(child));
  const cameraColour = camera[0].material.color.getHex();
  run(1);
  assert.equal(control('ranger-power').tip(), 'Main bus: power down');
  work('ranger-power');
  run(0.5);
  const midway = own.bank.lit.filter(Boolean).length;
  assert.ok(midway > 0 && midway < own.bank.slots.length, `the lamps go dark in turn (${midway} still lit)`);
  run(1.5);
  assert.equal(own.bank.lit.filter(Boolean).length, 0, 'every lamp dark');
  assert.ok(own.bank.angle.every((angle) => angle > 0), 'every toggle thrown down');
  assert.ok(!own.matrix.all.visible && !own.matrix.live.visible, 'the caution matrix out');
  assert.ok(own.attMat.color.r < 0.3 && own.attMat.color.g < 0.3, 'the attitude screens at a standby glow');
  assert.equal(control('ranger-power').tip(), 'Main bus: power up');
  assert.equal(own.crt.material.color.getHex(), 0xffffff, 'the sessions CRT untouched');
  assert.equal(camera[0].material.color.getHex(), cameraColour, 'the hull camera untouched');
  work('ranger-power');
  run(0.4);
  assert.ok(own.matrix.all.visible && !own.matrix.live.visible, 'every cell lit for the lamp test');
  run(1.2);
  assert.ok(!own.matrix.all.visible && own.matrix.live.visible, 'then only the live ones');
  assert.equal(own.bank.lit.filter(Boolean).length, own.bank.slots.length, 'every lamp lit again');
  assert.ok(own.bank.angle.every((angle) => angle < 0), 'every toggle up');
  run(0.5);
  assert.equal(own.attMat.color.getHex(), 0xffffff, 'the screens warmed up');
});

test("DETACH lifts the Ranger's striped guard, throws the toggle aft and turns CLAMPS to RELEASE", () => {
  const { own, work, run } = cockpitRoom();
  run(0.5);
  assert.ok(own.clamps.locked.visible && !own.clamps.release.visible);
  assert.equal(shownMode(own), 'locked');
  work('ranger-detach');
  run(1);
  assert.ok(own.guard.hinge.rotation.x > 1.5, 'the guard up');
  assert.ok(own.guard.bat.rotation.x < -0.3, 'the toggle thrown aft');
  assert.ok(!own.clamps.locked.visible && own.clamps.release.visible);
  assert.equal(shownMode(own), 'detach');
  run(10.5);
  assert.ok(own.guard.hinge.rotation.x < 0.01 && own.clamps.locked.visible, 'shut again when the ship never left');
});

test("AUTO-DOCK runs the Ranger's docking screen through the approach home, and says ALREADY DOCKED on the berth", () => {
  const { own, work, run } = cockpitRoom();
  run(1, { phase: 'lift', flight: 0.5 });
  run(1, { phase: 'orbit', flight: 1 });
  assert.equal(shownMode(own), 'orbit');
  work('ranger-dock');
  run(0.5, { phase: 'orbit', flight: 1 });
  assert.equal(shownMode(own), 'auto');
  run(0.5, { phase: 'lift', flight: 1 });
  run(SECONDS.home / 2, { phase: 'jump', flight: 1 });
  const halfway = JSON.parse(own.dockScreen.shown);
  assert.equal(halfway.mode, 'auto');
  assert.ok(halfway.range > 0 && halfway.range < 3200, `the range counts down (${halfway.range} m)`);
  run(SECONDS.home / 2 + 0.2, { phase: 'jump', flight: 1 });
  run(2, { phase: 'drop', flight: 1 });
  run(1, { phase: 'land', flight: 0.2 });
  assert.ok(JSON.parse(own.dockScreen.shown).range < halfway.range, 'closer on the way in');
  run(1);
  assert.equal(shownMode(own), 'docked');
  run(6);
  assert.equal(shownMode(own), 'locked');
  work('ranger-dock');
  run(0.3);
  assert.equal(shownMode(own), 'already');
});

test("the Ranger's MSG lamp blinks while a session waits, and PTT lights TX red for a moment", () => {
  const { own, work, run } = cockpitRoom();
  const amber = new THREE.Color('#FFB627').getHex();
  const red = new THREE.Color('#FF3B30').getHex();
  let lit = 0;
  for (let i = 0; i < 30; i += 1) {
    run(0.1, { cloister: true });
    if (own.comm.msgMat.color.getHex() === amber) lit += 1;
  }
  assert.ok(lit > 5 && lit < 25, `blinking (${lit} of 30 lit)`);
  run(1, { cloister: false });
  assert.notEqual(own.comm.msgMat.color.getHex(), amber, 'dark with nothing waiting');
  work('ranger-ptt');
  run(0.5);
  assert.equal(own.comm.txMat.color.getHex(), red);
  run(1.5);
  assert.notEqual(own.comm.txMat.color.getHex(), red);
});

test("the Ranger's hull camera is live off the berth and shows its standby card on it", () => {
  const { own, run } = cockpitRoom();
  run(0.5);
  assert.ok(!own.camera.visible && own.standby.visible, 'docked: the standby card, no picture to draw');
  for (const phase of ['lift', 'jump', 'drop', 'orbit', 'land']) {
    run(0.2, { phase, flight: 0.5 });
    assert.ok(own.camera.visible && !own.standby.visible, `${phase}: live`);
  }
  run(0.2);
  assert.ok(!own.camera.visible && own.standby.visible, 'home again: standby');
});

// The live crew cabin and rear airlock, built into their normal zones.
const cabinBuilt = () => {
  const zones = { cabin: new THREE.Group(), airlock: new THREE.Group(), dock: new THREE.Group() };
  const own = cabinPart.build({ zones });
  airlockPart.build({ zones });
  return { zones, own };
};
const cabinControl = (id) => ranger.interior.controls.find((control) => control.id === id);
const work = (id, own, count, p) => cabinControl(id).move(p, { cabin: own }, { on: count % 2 === 1, count });

test("the Ranger's crew cabin and airlock keep to their triangles and their lamps", () => {
  const { zones } = cabinBuilt();
  const tally = (group) => {
    let triangles = 0;
    let lights = 0;
    group.traverse((child) => {
      if (child.isMesh) triangles += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
      if (child.isPointLight) lights += 1;
    });
    return { triangles, lights };
  };
  const cabin = tally(zones.cabin);
  const airlock = tally(zones.airlock);
  const dock = tally(zones.dock);
  for (const [id, built] of Object.entries({ cabin, airlock, dock })) {
    const { budget, lights } = LAYOUT.areas[id];
    assert.ok(built.triangles <= budget, `${id} ${built.triangles}`);
    assert.equal(built.lights, lights, id);
  }
  for (const part of ['ranger-seat-doyle', 'ranger-seat-romilly', 'ranger-tars']) assert.ok(zones.cabin.getObjectByName(part), part);
  assert.ok(zones.airlock.getObjectByName('ranger-hatch-lever'));
  assert.ok(zones.dock.getObjectByName('ranger-airlock-lever'));
});

// The stern airlock and the docking trunk (airlock.js), built on their own into two zones.
const airlockBuilt = () => {
  const own = airlockPart.build({ zones: { airlock: new THREE.Group(), dock: new THREE.Group() } });
  return { own, control: (id) => airlockPart.controls.find((entry) => entry.id === id) };
};

test("the Ranger's stern liner swings with the hatch, and its lever and lamp follow it", () => {
  const { own, control } = airlockBuilt();
  assert.ok(own.liner.rotation.y === 0 && own.hatch.lamp.material === own.m.green && own.hatch.handle.rotation.z === 0);
  airlockPart.doors(0.3, own);
  assert.equal(own.hatch.lamp.material, own.m.red);
  assert.ok(own.hatch.handle.rotation.z < 0, 'the lever thrown down as it opens');
  airlockPart.doors(1, own);
  assert.ok(Math.abs(own.liner.rotation.y + 1.96) < 1e-6, 'the liner folded back');
  assert.ok(Math.abs(own.hatch.handle.rotation.z + (70 * Math.PI) / 180) < 1e-6, 'thrown 70 degrees once open');
  airlockPart.doors(0, own);
  assert.ok(own.liner.rotation.y === 0 && own.hatch.handle.rotation.z === 0 && own.hatch.lamp.material === own.m.green);
  // Worked with the hatch shut (in orbit, say), the lever goes down and comes back.
  control('ranger-hatch').move(0.5, own);
  assert.ok(own.hatch.handle.rotation.z < -1);
  control('ranger-hatch').move(1, own);
  assert.ok(Math.abs(own.hatch.handle.rotation.z) < 1e-9);
});

test('TARS goes humor 100%, humor 75% with his cue light, honesty 90%, and lifts out of his clamps', () => {
  const { own } = cabinBuilt();
  const shown = () => own.tars.screens.findIndex((screen) => screen.visible);
  assert.equal(shown(), 0, 'ready at first');
  const rest = own.tars.group.position.y;
  for (const [count, screen, cue] of [[1, 1, false], [2, 2, true], [3, 3, false], [4, 1, false]]) {
    work('ranger-tars', own, count, 0.5);
    assert.equal(shown(), screen, `press ${count}`);
    assert.equal(own.tars.cue.material === own.tars.cueOn, cue, `cue light on press ${count}`);
    assert.ok(own.tars.group.position.y > rest + 0.015, 'lifted');
    work('ranger-tars', own, count, 1);
    assert.ok(Math.abs(own.tars.group.position.y - rest) < 1e-9, 'settled back');
  }
});

test("the Ranger's docking lever springs back, turns the crank a quarter and the iris follows the contact", () => {
  const { own, control } = airlockBuilt();
  const lever = control('ranger-airlock');
  lever.move(0.5, own, { count: 1 });
  assert.ok(own.docking.console.handle.rotation.z < -1, 'pulled');
  lever.move(1, own, { count: 1 });
  assert.ok(Math.abs(own.docking.console.handle.rotation.z) < 1e-9, 'sprung back');
  assert.ok(Math.abs(own.docking.crank.pivot.rotation.y - Math.PI / 2) < 1e-9, 'a quarter turn');
  lever.move(1, own, { count: 2 });
  assert.ok(Math.abs(own.docking.crank.pivot.rotation.y - Math.PI) < 1e-9, 'another quarter');
  airlockPart.idle(0, own, { phase: 'docked', outside: 'hangar', dockContact: null });
  const shut = own.docking.leaves[0].rotation.y;
  airlockPart.idle(1, own, { phase: 'docked', outside: 'hangar', dockContact: { state: 'open', gap: 0, iris: 1 } });
  assert.ok(own.docking.leaves[0].rotation.y > shut + 1, 'the iris opens on hard capture');
  assert.equal(lever.tip(own), 'Airlock control: hard capture, iris open');
});

test('the docking readout only reports open with a clear bore, and release seals it again', () => {
  const zone = new THREE.Group();
  const own = airlockPart.build({ zones: { airlock: new THREE.Group(), dock: zone } });
  const [x, top, z] = LAYOUT.collar.at;
  const up = new THREE.Vector3(0, 1, 0);
  const boreClear = () => {
    zone.updateMatrixWorld(true);
    for (const [dx, dz] of [[0, 0], [0.42, 0], [-0.42, 0], [0, 0.42], [0, -0.42]]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(x + dx, LAYOUT.collar.inner, z + dz), up, 0, top - LAYOUT.collar.inner + 0.06);
      if (ray.intersectObject(zone, true).length) return false;
    }
    return true;
  };
  for (const [state, iris, gap, clear] of [
    ['seal', 0, 0, false], ['open', 0.55, 0, false], ['open', 1, 0, true],
    ['open', 1, 0.1, false], ['release', 0, 0.1, false],
  ]) {
    airlockPart.idle(0, own, { dockContact: { state, iris, gap } });
    assert.equal(own.docking.console.displays.open.visible, clear, state + ' ' + iris);
    assert.equal(boreClear(), clear, state + ' ' + iris);
  }
});

test("a rear seat's harness comes over the owner's shoulders only in the seat they sit in", () => {
  const { own } = cabinBuilt();
  work('ranger-seat-doyle', own, 1, 0.2);
  for (let t = 0; t <= 1.2; t += 0.05) cabinPart.idle(t, own, { seated: true });
  assert.ok(own.seats.doyle.straps.position.y > 0.2, 'Doyle sits harnessed');
  assert.equal(own.seats.romilly.straps.position.y, 0, "Romilly's hangs");
  for (let t = 1.2; t <= 2.4; t += 0.05) cabinPart.idle(t, own, { seated: false });
  assert.ok(own.seats.doyle.straps.position.y < 1e-6, 'off again on standing');
});

///////////////
// Probed as a judge probes it
///////////////

// Everything drawn about the owner walking aboard with the hatch at `ajar`: the rooms, the hull,
// the hatch well outside the doorway, and the hangar deck the world draws under the ladder. Its
// faces as triangles in a grid of 0.25 m cells over the cabin and the way in.
const NEAR = 0.1;                                   // the camera's near plane (world/main.js)
const CELL = 0.25;
const REACH = { x: [-3, 3], y: [-0.5, 4], z: [-15, 5] };
const drawnAboard = (ajar) => {
  const m = kit(ranger.accent, ranger.paint);
  const scene = new THREE.Scene();
  const room = ranger.interior.build(scene, m);
  const shell = new THREE.Group();
  const parts = ranger.build(shell, m);
  const entry = new THREE.Group();
  ranger.cockpit(entry, m, parts);
  ranger.interior.doors(ajar, parts, room);
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial());
  deck.position.set(0, 0, -5);
  scene.add(shell, entry, deck);
  scene.updateMatrixWorld(true);
  const shown = (object) => {
    for (let at = object; at; at = at.parent) if (!at.visible) return false;
    return true;
  };
  const solid = [];
  scene.traverse((child) => {
    if (!child.isMesh || !shown(child)) return;
    if ([].concat(child.material).every((material) => material.visible === false || (material.transparent && material.opacity < 0.02))) return;
    solid.push(child);
  });
  const cells = new Map();
  const cell = (v, axis) => Math.floor(Math.min(REACH[axis][1], Math.max(REACH[axis][0], v)) / CELL);
  const each = (box, visit) => {
    for (let i = cell(box.min.x, 'x'); i <= cell(box.max.x, 'x'); i += 1) {
      for (let j = cell(box.min.y, 'y'); j <= cell(box.max.y, 'y'); j += 1) {
        for (let k = cell(box.min.z, 'z'); k <= cell(box.max.z, 'z'); k += 1) visit(`${i},${j},${k}`);
      }
    }
  };
  const reach = new THREE.Box3(new THREE.Vector3(REACH.x[0], REACH.y[0], REACH.z[0]), new THREE.Vector3(REACH.x[1], REACH.y[1], REACH.z[1]));
  const place = new THREE.Matrix4();
  for (const mesh of solid) {
    const { position } = mesh.geometry.attributes;
    const index = mesh.geometry.index;
    const count = index ? index.count : position.count;
    const copies = mesh.isInstancedMesh ? mesh.count : 1;
    for (let copy = 0; copy < copies; copy += 1) {
      if (mesh.isInstancedMesh) mesh.getMatrixAt(copy, place).premultiply(mesh.matrixWorld);
      else place.copy(mesh.matrixWorld);
      for (let i = 0; i + 2 < count; i += 3) {
        const corner = (n) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i + n) : i + n).applyMatrix4(place);
        const face = new THREE.Triangle(corner(0), corner(1), corner(2));
        const box = new THREE.Box3().setFromPoints([face.a, face.b, face.c]);
        if (!box.intersectsBox(reach)) continue;
        face.name = mesh.name || mesh.parent?.name || 'unnamed';
        face.side = [].concat(mesh.material)[0].side;
        each(box, (key) => {
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(face);
        });
      }
    }
  }
  const near = (point, r) => {
    const seen = new Set();
    const out = [];
    each(new THREE.Box3(point.clone().subScalar(r), point.clone().addScalar(r)), (key) => {
      for (const face of cells.get(key) ?? []) if (!seen.has(face)) { seen.add(face); out.push(face); }
    });
    return out;
  };
  const spot = new THREE.Vector3();
  // How far the nearest drawn face is from a point, out to r, and which it is.
  const clear = (point, r) => {
    let best = { d: r, name: null };
    for (const face of near(point, r)) {
      const d = face.closestPointToPoint(point, spot).distanceTo(point);
      if (d < best.d) best = { d, name: face.name };
    }
    return best;
  };
  // The first drawn face a ray from `from` toward `to` meets before it, or null. `sided`, as
  // THREE.Raycaster does it: a face is met only from the side its material draws.
  const crosses = (from, to, sided = false) => {
    const ray = new THREE.Ray(from, to.clone().sub(from).normalize());
    const long = from.distanceTo(to);
    const box = new THREE.Box3().setFromPoints([from, to]);
    let hit = null;
    for (const face of near(box.getCenter(new THREE.Vector3()), long / 2 + CELL)) {
      const front = !sided || face.side === THREE.DoubleSide || face.side === undefined;
      const [a, c] = sided && face.side === THREE.BackSide ? [face.c, face.a] : [face.a, face.c];
      if (!ray.intersectTriangle(a, face.b, c, !front, spot)) continue;
      const d = spot.distanceTo(from);
      if (d < long - 0.001 && (!hit || d < hit.d)) hit = { d, name: face.name, at: spot.clone() };
    }
    return hit;
  };
  // The drawn floor straight down from 0.5 m over (x, y, z): its height, or null.
  const down = new THREE.Vector3(0, -1, 0);
  const floor = (x, y, z) => {
    const from = new THREE.Vector3(x, y + 0.5, z);
    const hit = crosses(from, from.clone().addScaledVector(down, 1.5), true);
    return hit ? y + 0.5 - hit.d : null;
  };
  return { clear, crosses, floor };
};

// Where the feet may stand with the stern hatch at `ajar`: the plan inside, and outside the dry
// steps the hatch lets down, as the cabin walks them.
const fencedOut = (x, z, y) => PORCH.blocks.some((block) => y <= (block.high ?? Infinity) && (block.r !== undefined ? Math.hypot(x - block.at[0], z - block.at[1]) <= block.r : Math.abs(x - block.at[0]) <= block.half[0] && Math.abs(z - block.at[1]) <= block.half[1]));
const footing = (ajar) => {
  const open = ajar >= LAYOUT.steps.ready;
  const inside = (y) => (x, z) => standAt(plan, x, z, y, open);
  const outside = (y) => (x, z) => {
    const at = PORCH.floor(x, z, ajar);
    return at === null || Math.abs(at - y) > plan.climb + 1e-6 || fencedOut(x, z, at) ? null : { y: at };
  };
  const points = [];
  const grid = (x0, x1, z0, z1, visit) => {
    for (let i = Math.ceil(x0 * 10 - 1e-9); i <= Math.floor(x1 * 10 + 1e-9); i += 1) {
      for (let j = Math.ceil(z0 * 10 - 1e-9); j <= Math.floor(z1 * 10 + 1e-9); j += 1) visit(i / 10, j / 10);
    }
  };
  // Every walkable polygon of the plan, its doorway included where the two areas meet.
  for (const area of plan.areas) {
    for (const shape of area.shapes) {
      if (shape.door && !open) continue;
      grid(shape.at[0] - shape.half[0], shape.at[0] + shape.half[0], shape.at[1] - shape.half[1], shape.at[1] + shape.half[1], (x, z) => {
        const at = standAt(plan, x, z, shape.y, open);
        if (at) points.push({ x, y: at.y, z, where: area.id, standing: inside(at.y) });
      });
    }
  }
  // The dry steps the open hatch lets down.
  if (open) {
    grid(-LAYOUT.steps.half, LAYOUT.steps.half, LAYOUT.stern - LAYOUT.steps.run, LAYOUT.stern, (x, z) => {
      const y = PORCH.floor(x, z, ajar);
      if (y !== null && !fencedOut(x, z, y)) points.push({ x, y, z, where: 'steps', standing: outside(y) });
    });
  }
  // Which of them the feet can walk to: from where each area is entered, and up the steps from
  // the deck. A seat's own pocket, fenced round so its eye is over the floor, is not walked to.
  const key = (x, z, y) => `${Math.round(x * 10)},${Math.round(z * 10)},${y.toFixed(2)}`;
  const byKey = new Map(points.map((point) => [key(point.x, point.z, point.y), point]));
  const seeds = plan.areas.map((area) => [area.spawn.at[0], area.spawn.at[2]]);
  const queue = [];
  for (const [x, z] of seeds) {
    const near = points.filter((point) => Math.hypot(point.x - x, point.z - z) < 0.08)[0];
    if (near && !near.reached) { near.reached = true; queue.push(near); }
  }
  while (queue.length) {
    const from = queue.pop();
    for (const [dx, dz] of [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]]) {
      const step = walkStep({ x: from.x, y: from.y, z: from.z }, dx, dz, from.standing, from.where === 'steps' ? null : plan);
      if (!step || Math.hypot(step.x - from.x - dx, step.z - from.z - dz) > 1e-6) continue;
      const to = byKey.get(key(step.x, step.z, step.y)) ?? points.find((point) => Math.abs(point.x - step.x) < 1e-6 && Math.abs(point.z - step.z) < 1e-6);
      if (to && !to.reached) { to.reached = true; queue.push(to); }
    }
  }
  return points;
};

// From each point a stride of 12 cm in each of eight ways, as walkStep takes it: where the feet
// stop against a wall or a jamb, or where they get to.
const strides = (point, plan) => {
  const ends = [];
  for (let k = 0; k < 8; k += 1) {
    const a = (k * Math.PI) / 4;
    const [dx, dz] = [Math.sin(a) * 0.12, Math.cos(a) * 0.12];
    const step = walkStep({ x: point.x, y: point.y, z: point.z }, dx, dz, point.standing, point.where === 'steps' ? null : plan);
    if (step) { ends.push({ x: step.x, y: step.y, z: step.z, moved: true }); continue; }
    let [lo, hi] = [0, 1];
    for (let i = 0; i < 20; i += 1) {
      const mid = (lo + hi) / 2;
      if (point.standing(point.x + dx * mid, point.z + dz * mid)) lo = mid; else hi = mid;
    }
    ends.push({ x: point.x + dx * lo, y: point.y, z: point.z + dz * lo, moved: false });
  }
  return ends;
};

for (const ajar of [0, 1]) {
  const state = ajar ? 'open' : 'shut';
  const drawn = drawnAboard(ajar);
  const points = footing(ajar);

  test(`with the Ranger's hatch ${state}, a drawn floor lies within 5 cm under every 10 cm of floor the plan walks`, () => {
    assert.ok(points.length > 1000, `${points.length} points`);
    assert.ok(points.filter((point) => point.reached).length > 0.9 * points.length, 'nearly all of it is walked to');
    const missed = [];
    for (const { x, y, z, where } of points) {
      const at = drawn.floor(x, y, z);
      if (at === null || Math.abs(at - y) > 0.05) missed.push(`${where} (${x.toFixed(1)}, ${z.toFixed(1)}) floor ${y.toFixed(2)}: ${at === null ? 'nothing drawn' : `drawn at ${at.toFixed(3)}`}`);
    }
    assert.deepEqual(missed, []);
  });

  test(`with the Ranger's hatch ${state}, walking at every wall and jamb keeps the eye past the near plane and the feet on drawn floor`, () => {
    const tight = [];
    const through = [];
    for (const point of points) {
      for (const end of [point, ...strides(point, plan)]) {
        const eye = new THREE.Vector3(end.x, end.y + plan.eye, end.z);
        const near = drawn.clear(eye, NEAR + 0.05);
        if (near.name) tight.push(`${point.where} (${end.x.toFixed(2)}, ${end.z.toFixed(2)}): ${near.name} ${near.d.toFixed(3)} m from the eye`);
        if (!end.moved || !point.reached) continue;
        const at = drawn.floor(end.x, end.y, end.z);
        if (at === null || Math.abs(at - end.y) > 0.05) through.push(`${point.where} (${end.x.toFixed(2)}, ${end.z.toFixed(2)}): no drawn floor`);
        const level = Math.max(point.y, end.y);
        for (const lift of [0.3, 1.0]) {
          const wall = drawn.crosses(new THREE.Vector3(point.x, level + lift, point.z), new THREE.Vector3(end.x, level + lift, end.z));
          if (wall) through.push(`${point.where} (${point.x.toFixed(2)}, ${point.z.toFixed(2)}) to (${end.x.toFixed(2)}, ${end.z.toFixed(2)}): through ${wall.name} at ${lift} m, (${wall.at.toArray().map((v) => v.toFixed(2)).join(', ')})`);
        }
      }
    }
    assert.deepEqual(tight.slice(0, 20), [], `${tight.length} places too near the eye`);
    assert.deepEqual(through.slice(0, 80), [], `${through.length} strides past a wall`);
  });
}

// A canvas that keeps the box of every label drawn on it and every rectangle filled under one,
// measuring a letter at 0.66 em and its tracking, wider than the stencil face draws it.
const recording = () => {
  const canvases = [];
  const make = () => {
    const canvas = { width: 0, height: 0, texts: [], rects: [] };
    const state = { font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic', letterSpacing: '0px', dx: 0, dy: 0, bent: false };
    const stack = [];
    const px = () => Number((/(\d+(?:\.\d+)?)px/.exec(state.font) ?? [0, 10])[1]);
    const wide = (words) => words.length * (0.66 * px() + parseFloat(state.letterSpacing || '0'));
    const pen = {
      measureText: (words) => ({ width: wide(String(words)) }),
      fillRect: (x, y, w, h) => {
        if (!state.bent) canvas.rects.push({ l: Math.min(x, x + w) + state.dx, t: Math.min(y, y + h) + state.dy, r: Math.max(x, x + w) + state.dx, b: Math.max(y, y + h) + state.dy });
      },
      fillText: (words, x, y) => {
        if (state.bent) return;
        const [w, h] = [wide(String(words)), px()];
        const l = { center: x - w / 2, right: x - w, end: x - w }[state.textAlign] ?? x;
        const t = { middle: y - h / 2, top: y, hanging: y, bottom: y - h, ideographic: y - h }[state.textBaseline] ?? y - 0.75 * h;
        canvas.texts.push({ words: String(words), l: l + state.dx, t: t + state.dy, r: l + w + state.dx, b: t + h + state.dy, under: canvas.rects.length });
      },
      save: () => stack.push({ ...state }),
      restore: () => Object.assign(state, stack.pop() ?? {}),
      translate: (x, y) => { state.dx += x; state.dy += y; },
      rotate: (a) => { if (a) state.bent = true; },
      scale: (a, b) => { if (a !== 1 || b !== 1) state.bent = true; },
      setTransform: (...a) => { state.bent = !(a.length === 0 || (a[0] === 1 && a[1] === 0 && a[2] === 0 && a[3] === 1)); [state.dx, state.dy] = [a[4] ?? 0, a[5] ?? 0]; },
      resetTransform: () => Object.assign(state, { bent: false, dx: 0, dy: 0 }),
    };
    canvas.getContext = () => new Proxy(pen, {
      get: (kept, key) => (key in kept ? kept[key] : key in state ? state[key] : () => ({ addColorStop() {} })),
      set: (kept, key, value) => { if (key in state) state[key] = value; else kept[key] = value; return true; },
    });
    canvases.push(canvas);
    return canvas;
  };
  return { canvases, document: { createElement: make } };
};

test("every label on the Ranger's hull, cockpit and cabin lies inside its canvas and inside the plate it is printed on", () => {
  const record = recording();
  const kept = globalThis.document;
  globalThis.document = record.document;
  try {
    const m = kit(ranger.accent, ranger.paint);
    ranger.interior.build(new THREE.Scene(), m);
    const parts = ranger.build(new THREE.Group(), m);
    ranger.cockpit(new THREE.Group(), m, parts);
  } finally {
    globalThis.document = kept;
  }
  const slack = 1.5;
  const area = (box) => (box.r - box.l) * (box.b - box.t);
  const over = [];
  const seen = new Set();
  for (const canvas of record.canvases) {
    for (const label of canvas.texts) {
      if (!label.words.trim()) continue;
      seen.add(label.words);
      const where = `"${label.words}" on ${canvas.width}x${canvas.height}, at ${[label.l, label.t, label.r, label.b].map(Math.round).join(',')}`;
      if (label.l < -slack || label.t < -slack || label.r > canvas.width + slack || label.b > canvas.height + slack) {
        over.push(`${where}: off its canvas`);
        continue;
      }
      // Its plate: the smallest rectangle filled before it, under its middle, at least half its size.
      const [cx, cy] = [(label.l + label.r) / 2, (label.t + label.b) / 2];
      const plate = canvas.rects.slice(0, label.under)
        .filter((r) => r.l <= cx && cx <= r.r && r.t <= cy && cy <= r.b && area(r) >= 0.5 * area(label))
        .reduce((best, r) => (!best || area(r) < area(best) ? r : best), null);
      if (plate && (label.l < plate.l - slack || label.r > plate.r + slack || label.t < plate.t - slack || label.b > plate.b + slack)) {
        over.push(`${where}: off its plate ${[plate.l, plate.t, plate.r, plate.b].map(Math.round).join(',')}`);
      }
    }
  }
  for (const words of ['STOWAGE A', 'STOWAGE B', 'STOWAGE C', 'MAIN A', 'ESS 1', 'CNTL', 'HATCH', 'MANUAL DOCKING CONTROLS']) {
    if (!seen.has(words)) console.log('MISSINGLABEL', words);
    assert.ok(seen.has(words), `"${words}" is drawn and measured`);
  }
  assert.ok(seen.size > 100, `${seen.size} labels measured`);
  assert.deepEqual(over, []);
});

test('the stern boarding plan joins the four areas and stows its dry steps', async () => {
  const { LAYOUT } = await import('./plan.js');
  const { poseSternHatch } = await import('./boarding.js');
  const { boardingSpot, hullMap } = await import('../../floorplan.js');
  const { areas, doorways, threshold, porch, climb } = LAYOUT;
  const stern = { areas: Object.values(areas), doorways: Object.values(doorways), threshold, porch, climb };
  assert.deepEqual(boardingSpot(stern, hullMap(stern)), areas.airlock.spawn);
  assert.deepEqual(missedJoins(Object.values(doorways).map(({ id, at: [x, y, z] }) =>
    [id, stern, y, [x, z - 0.12], [x, z + 0.12]])), []);
  assert.deepEqual(hullMap(stern).toRoom(threshold.ship), threshold.room);
  for (const { eye: [x, , z], stand: [sx, y, sz] } of Object.values(LAYOUT.seats)) {
    assert.equal(standAt(stern, x, z, y)?.y, y, 'seated eye is over the deck');
    assert.equal(standAt(stern, sx, sz, y)?.y, y, 'stand spot is clear');
  }

  const { g, parts: { sternHatch: hatch } } = hull();
  const [x, y, z] = threshold.ship;
  const { run } = LAYOUT.steps;
  assert.equal(porch.floor(x, z - run * 0.25, 0.8), null);
  poseSternHatch(1, hatch);
  assert.ok(hatch.door.rotation.y < -Math.PI / 2);
  g.updateMatrixWorld(true);
  for (const depth of [0.25, 0.75]) {
    const at = z - run * depth;
    const hits = new THREE.Raycaster(new THREE.Vector3(x, y + 0.04, at), new THREE.Vector3(0, -1, 0)).intersectObject(hatch.steps, true);
    assert.ok(hits.length);
    assert.ok(Math.abs(hits[0].point.y - porch.floor(x, at, 1)) < 1e-6);
  }
  poseSternHatch(0, hatch);
  assert.ok(Math.abs(hatch.door.rotation.y) < 1e-9);
  assert.equal(hatch.steps.visible, false);
});

test('the Ranger uses sublight transitions and mates the station to the dorsal axis', async () => {
  const { LAYOUT } = await import('./plan.js');
  const { dockingAt } = await import('./burn.js');
  const { flight } = ranger.interior;
  assert.equal(flight.hangarStyle, 'sublight');
  assert.equal(flight.stretch, false);
  assert.equal(flight.burst, false);
  assert.equal(dockingAt(0.11, false).state, 'clear');
  assert.equal(dockingAt(0.56, false).state, 'approach');
  assert.equal(dockingAt(0.66, false).state, 'seal');
  assert.equal(dockingAt(0.80, false).state, 'open');
  assert.ok(dockingAt(0.94, false).iris < 1, 'the iris closes before release');
  assert.equal(dockingAt(0.99, false).state, 'release');
  for (const [at, outbound] of [[0, true], [0.80, false]]) {
    const effect = flight.create({ outbound });
    const eye = new THREE.PerspectiveCamera();
    if (!outbound) {
      for (const p of [0.72, 0.80, 0.908]) {
        assert.equal(dockingAt(p, false).iris, 1);
        assert.equal(effect.exterior(p, eye), false, 'the owner can inspect the open trunk inside');
      }
    }
    effect.frame(at, eye, outbound);
    const mate = effect.scene.getObjectByName('ranger-endurance-mate');
    const position = mate.getWorldPosition(new THREE.Vector3());
    const [x, y, z] = LAYOUT.collar.at;
    assert.ok(position.distanceTo(new THREE.Vector3(-x, y, -z)) < 1e-6, 'coaxial at contact');
    effect.dispose();
  }
});

test('the reworked sortie stages the water ignition and ice contact, then restores the orbital scene', async () => {
  const { surfaceAt } = await import('./burn.js');
  const water = surfaceAt(0.81, true);
  const landed = surfaceAt(0.26, false);
  assert.equal(water.kind, 'water');
  assert.ok(water.ignition > 0.7);
  assert.ok(surfaceAt(0.76, true).height > surfaceAt(0.784, true).height);
  assert.deepEqual([landed.kind, landed.height, landed.gear], ['ice', 0, 0]);
  assert.equal(surfaceAt(0.55, false), null);
  for (const [outbound, at] of [[true, 0.81], [false, 0.26]]) {
    const effect = create({ outbound, surfaceBeats: true });
    const eye = new THREE.PerspectiveCamera();
    const surface = effect.scene.getObjectByName('ranger-landing-surface');
    assert.equal(effect.exterior(at, eye), true);
    effect.frame(at, eye, outbound);
    assert.equal(surface.visible, true);
    assert.equal(surface.material.uniforms.ice.value, outbound ? 0 : 1);
    const cruise = outbound ? 0.5 : 0.40;
    assert.equal(effect.exterior(cruise, eye), false);
    effect.frame(cruise, eye, outbound);
    assert.equal(surface.visible, false);
    assert.equal(effect.scene.background.getHex(), 0x000002);
    effect.dispose();
  }
});

test('each slot door folds from the inside of its hinge to cover the stowed leg', () => {
  const { g, parts } = hull();
  const bounds = (door) => {
    g.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(door, true);
  };
  for (const side of ['l', 'r']) {
    const door = parts.made.nodes['geardoor_' + side];
    const pivot = parts.made.nodes['gear_' + side].getWorldPosition(new THREE.Vector3());
    const open = bounds(door);
    assert.ok(pivot.x < open.min.x || pivot.x > open.max.x);
    parts.poseGear(1);
    const shut = bounds(door);
    assert.ok(shut.min.x < pivot.x && shut.max.x > pivot.x, side + ' covers its slot');
    assert.ok(shut.min.y > 0.5, side + ' clear of the deck');
    parts.poseGear(0);
    assert.ok(bounds(door).equals(open));
  }
});
