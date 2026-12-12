// Runs the contract check over the whole stable, so a change to a ship or to the cabin
// that breaks a boarding scene is caught with the other tests.
//
//   node --test world/ships/ships.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { walkStep, standAt } from '../floorplan.js';
import falcon from './falcon.js';
import enterprise from './enterprise.js';
import tie from './tie.js';
import { THREE } from '../../storyboard/rig.js';
import { kit } from '../../storyboard/shipkit.js';
import { PORCH as TIE_PORCH, DECK as TIE_DECK, LIP as TIE_LIP, HATCH as TIE_HATCH, THRESHOLD as TIE_DOOR, STAIR as TIE_STAIR, COCKPIT as TIE_COCKPIT, TUBE as TIE_TUBE, HELM as TIE_HELM } from './tie/plan.js';
import slave1 from './slave1.js';
import { standing, twist, swingTarget, SWING, C0, AXIS, ACROSS, RISE, POD, LADDER } from './slave1/plan.js';
import { doors as slave1Doors } from './slave1/hull.js';
import { stance } from './slave1/flight.js';
import razorcrest from './razorcrest.js';
import { readFileSync } from 'node:fs';
import planetexpress from './planetexpress.js';
import { PORCH as PE_PORCH, THRESHOLD as PE_DOOR, STAIR as PE_STAIR, LOW as PE_LOW, GROW as PE_GROW, HOLD_Y as PE_HOLD, COMPANION as PE_COMPANION, WELL as PE_WELL, LAYOUT as PE_LAYOUT, BRIDGE as PE_BRIDGE, CORRIDOR as PE_HALL, GALLEY as PE_GALLEY, LOUNGE_DOOR as PE_LOUNGE_DOOR, GALLEY_DOOR as PE_GALLEY_DOOR, QUARTERS_DOOR as PE_QUARTERS_DOOR, CLOSET_DOOR as PE_CLOSET_DOOR, stepY as peStepY } from './planetexpress/plan.js';
import { createWindows } from '../outside.js';
import { discAngle as peDisc, travelled as peTravelled, pace as pePace, SECONDS as PE_SECONDS, create as peBurn } from './planetexpress/darkmatter.js';
import invisiblejet from './invisiblejet.js';
import { PORCH as IJ_PORCH, SILL as IJ_SILL, LADDER as IJ_LADDER, LANDING as IJ_LANDING, THRESHOLD as IJ_DOOR, SEAT_PAN as IJ_SEAT_PAN, GLOW as IJ_GLOW, ladderY as ijLadderY } from './invisiblejet/plan.js';
import { doors as ijDoors, outline as ijOutline, engines as ijEngines } from './invisiblejet/hull.js';
import { travelled as ijTravelled, bank as ijBank, SECONDS as IJ_SECONDS } from './invisiblejet/flight.js';
import arwing from './arwing.js';
import { PORCH as ARWING_PORCH, DECK as ARWING_DECK, STAIR as ARWING_STAIR, STAND as ARWING_STAND, THRESHOLD as ARWING_DOOR, HELM as ARWING_HELM, LANDING as ARWING_LANDING, OPEN as ARWING_OPEN } from './arwing/plan.js';
import { motion as arwingMotion, track as arwingTrack, rest as arwingRest, rollAt as arwingRollAt, CANOPY as ARWING_CANOPY } from './arwing/kit.js';
import { travelled as arwingTravelled, SECONDS as ARWING_SECONDS } from './arwing/burn.js';
import { build as arwingHudBuild, idle as arwingHudIdle, repaint as arwingHudRepaint, pressComm as arwingHudPress, LAYOUT as ARWING_HUD, HUD_EVERY as ARWING_HUD_EVERY } from './arwing/hud.js';
import { LAYOUT as ARWING_COCKPIT_LAYOUT } from './arwing/cockpit.js';
import { fire as arwingFire, LASERS as ARWING_LASERS } from './arwing/kit.js';
import naboo from './naboo.js';
import { THRESHOLD as NABOO_DOOR, TARGET_HELM as NABOO_HELM, TARGET_LIFTS as NABOO_LIFTS, TARGET_FITTINGS as NABOO_FIT, RAMP_ROOM as NABOO_RAMP, RAMP_WAY as NABOO_RAMP_WAY, rampY as nabooRampY } from './naboo/plan.js';
import * as nabooThrone from './naboo/throne.js';
import * as nabooRamp from './naboo/ramp.js';
import { HOLE as NABOO_HOLE, HINGE_Y as NABOO_HINGE, DOWN as NABOO_DOWN } from './naboo/hull.js';
import * as nabooHold from './naboo/hold.js';
import * as nabooCorridor from './naboo/corridor.js';
import * as nabooCockpit from './naboo/cockpit.js';
import { SHIPS } from './index.js';

const check = path.join(path.dirname(fileURLToPath(import.meta.url)), 'check.mjs');

// The check of one ship, run once for the tests that read it. Each ship of the stable is
// checked in a test of its own, so that no one test runs the whole stable.
const checked = new Map();
const contract = (id) => {
  if (!checked.has(id)) checked.set(id, spawnSync(process.execPath, [check, id], { encoding: 'utf8' }));
  return checked.get(id);
};

for (const ship of SHIPS) {
  test(`${ship.name} keeps the contract`, () => {
    const run = contract(ship.id);
    const failed = run.stdout.split('\n').filter((line) => line.includes('FAIL'));
    assert.deepEqual(failed, [], run.stdout);
    assert.equal(run.status, 0, run.stderr);
  });
}

// Each of these drew a warning once: the Twinhull's jump seat and the TIE's seat had no floor of
// the plan under the eye, the Rocinante's porch stood the owner 5.6 m out from its doors' plane,
// and the Planet Express ship's fixed fins were taken for a leg left unmarked.
// The Bebop sits on cradles. The Ranger's slot doors must finish closing, and the
// plates under Serenity's stern must clear the deck with the landing gear stowed.
test('fixed hull parts and folded landing equipment are recognised by the contract check', () => {
  for (const id of ['twinhull', 'rocinante', 'tie', 'planetexpress', 'bebop', 'ranger', 'serenity']) {
    const lines = contract(id).stdout.split('\n');
    const from = lines.indexOf(id);
    assert.ok(from >= 0, `${id} is checked`);
    const own = [];
    for (let i = from + 1; i < lines.length && lines[i].startsWith('  '); i += 1) own.push(lines[i].trim());
    assert.ok(own.some((line) => line.startsWith('PASS')), `${id} passes: ${own.join(' | ')}`);
    assert.deepEqual(own.filter((line) => line.startsWith('WARNING')), [], id);
  }
});

test('sizes.json, which the bridge berths ships by, matches the ships as built', () => {
  const run = spawnSync(process.execPath, [path.join(path.dirname(check), 'sizes.mjs')], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout + run.stderr);
});

test('a single stride cannot cross a narrow open hatch to reach the floor beyond', () => {
  const hole = { kind: 'rect', at: [0.024, 0], half: [0.0005, 0.4] };
  const deck = { kind: 'rect', at: [0, 0], half: [2, 2], holes: [] };
  const plan = { areas: [{ id: 'deck', shapes: [deck] }], climb: 0.45 };
  const feet = { x: 0, y: 0, z: 0 };
  const standing = (x, z) => standAt(plan, x, z, feet.y);
  const stride = () => walkStep(feet, 0.09, 0, standing, plan);
  assert.equal(stride().x, 0.09);
  deck.holes.push(hole);
  assert.ok(standing(0.09, 0), 'the far lip still supports the feet');
  assert.ok((stride() ?? feet).x < 0.024);
});

test('a stride crosses each floor join in both directions without stopping or sliding', () => {
  // Start and finish on opposite pieces of floor at the oblique contacts from the edge walks.
  const joins = [
    ['boarding ramp passage', falcon.interior.plan, -1.83, [-8.4443, 0.0588], [-8.5076, -0.0018]],
    ['aft bridge step', enterprise.interior.plan, 12.4, [0.4645, -66.5249], [0.5180, -66.4536]],
    ['turbolift sill', enterprise.interior.plan, 12.6, [0.7169, -68.7498], [0.6788, -68.8013]],
    ['TIE housing to arm', tie.interior.plan, TIE_DECK, [0.2, -1.75], [0.2, -1.62]],
    ['Razor Crest ramp apron into the hold', razorcrest.interior.plan, 0, [0.3, -10.45], [0.34, -10.15]],
    ['Razor Crest bunk sill', razorcrest.interior.plan, 0, [-1.6, 3.8], [-1.55, 4.5]],
    ['Invisible jet sill to seat', invisiblejet.interior.plan, IJ_SILL, [0.30, 3.0], [0.22, 3.0]],
    ['Arwing sill pad', arwing.interior.plan, ARWING_DECK, [1.30, 2.35], [0.70, 2.35]],
    ['Naboo ramp head into the hold', naboo.interior.plan, 0, [0.3, 1.35], [0.3, 1.7]],
    ['Naboo throne room sill', naboo.interior.plan, 0, [0.2, -5.1], [0.2, -5.7]],
    ['Naboo lift car sill', naboo.interior.plan, 0, [-2.3, 2.9], [-2.9, 2.9]],
  ];
  const missed = [];
  for (const [name, plan, level, a, b] of joins) {
    for (const [[x, z], [tx, tz]] of [[a, b], [b, a]]) {
      const start = standAt(plan, x, z, level);
      const end = standAt(plan, tx, tz, level);
      assert.ok(start && end, name);
      const standing = (px, pz) => standAt(plan, px, pz, start.y);
      const feet = walkStep({ x, y: start.y, z }, tx - x, tz - z, standing, plan);
      if (!feet || Math.hypot(feet.x - tx, feet.y - end.y, feet.z - tz) > 1e-6) missed.push([name, tx, tz]);
    }
  }
  assert.deepEqual(missed, []);
});

test('the TIE fighter is walked into up its gantry and flown through its window', () => {
  const room = tie.interior;
  assert.equal(room.entry, 'walk');
  assert.equal(room.flight.view, 'windows');
  assert.equal(tie.boarding, undefined);
  const acts = room.controls.map((control) => control.act);
  for (const act of ['depart', 'home', 'sit', 'go']) assert.ok(acts.includes(act), act);
  assert.ok(room.controls.some((control) => control.act === 'sit' && control.seat.helm));
  const ladders = room.controls.filter((control) => control.act === 'go');
  assert.ok(ladders.some((control) => control.to.at[1] > TIE_DECK - 0.01) && ladders.some((control) => control.to.at[1] < TIE_DECK - 1), 'a ladder each way');
});

// Step by step toward each point in turn over the TIE's porch floor, as the cabin walks it.
function walkPorch(points) {
  let feet = { x: points[0][0], y: points[0][1], z: points[0][2] };
  const fenced = (x, z, y) => TIE_PORCH.blocks.some((block) => y <= (block.high ?? Infinity) && (block.r !== undefined ? Math.hypot(x - block.at[0], z - block.at[1]) <= block.r : Math.abs(x - block.at[0]) <= block.half[0] && Math.abs(z - block.at[1]) <= block.half[1]));
  const standing = (x, z) => {
    const y = TIE_PORCH.floor(x, z, 1);
    if (y === null || Math.abs(y - feet.y) > tie.interior.plan.climb + 1e-6 || fenced(x, z, y)) return null;
    return { y };
  };
  for (const [x, y, z] of points.slice(1)) {
    for (let frame = 0; frame < 600; frame += 1) {
      const dx = x - feet.x, dz = z - feet.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 1e-6) break;
      const k = Math.min(1, 1.6 / 60 / distance);
      const next = walkStep(feet, dx * k, dz * k, standing, null);
      assert.ok(next, `stopped at (${feet.x.toFixed(2)}, ${feet.y.toFixed(2)}, ${feet.z.toFixed(2)}) on the way to (${x}, ${y}, ${z})`);
      assert.ok(Math.abs(next.y - feet.y) <= tie.interior.plan.climb + 1e-6);
      feet = next;
    }
    assert.ok(Math.hypot(x - feet.x, y - feet.y, z - feet.z) < 1e-5, `reach (${x}, ${y}, ${z})`);
  }
}

test('walk from where boarding leaves the owner up the TIE gantry to the boarding tube door and back', () => {
  const mid = (TIE_STAIR.z0 + TIE_STAIR.z1) / 2;
  const [sx, , sz] = TIE_PORCH.stand;
  const [dx, , dz] = TIE_DOOR.ship;
  const up = [[sx, 0, sz], [TIE_STAIR.foot - 0.4, 0, mid], [TIE_STAIR.head + 0.2, TIE_DECK, mid], [dx, TIE_DECK, dz - 0.05]];
  walkPorch(up);
  walkPorch([...up].reverse());
});

// Where a ladder carries the feet at k (0 to 1) of the way: straight to `at`, or by way of `from`.
function climbAt(start, to, k) {
  const legs = to.from ? [[start, to.from], [to.from, to.at]] : [[start, to.at]];
  const lengths = legs.map(([a, b]) => Math.hypot(...b.map((v, i) => v - a[i])));
  let left = k * lengths.reduce((sum, v) => sum + v, 0);
  for (const [i, [a, b]] of legs.entries()) {
    if (left <= lengths[i] || i === legs.length - 1) {
      const f = lengths[i] ? Math.min(1, left / lengths[i]) : 1;
      return a.map((v, d) => v + (b[d] - v) * f);
    }
    left -= lengths[i];
  }
  return to.at;
}

test('the TIE hatch ladders keep the eye within the hatch from anywhere they can be worked', () => {
  const plan = tie.interior.plan;
  const eye = plan.eye;
  const down = tie.interior.controls.find((control) => control.id === 'tie-ladder-down');
  const up = tie.interior.controls.find((control) => control.id === 'tie-ladder-up');
  for (const control of [down, up]) assert.ok(standAt(plan, control.to.at[0], control.to.at[2], control.to.at[1], true), `${control.id} lands on a floor`);
  // From the far end of the tube, the arm's sides and every corner of the cockpit's floor plate.
  const tube = TIE_TUBE.shapes[0];
  const plate = TIE_COCKPIT.shapes[0];
  const starts = [
    [down, [0, TIE_DECK, tube.at[1] - tube.half[1] + 0.1]],
    [down, [0.38, TIE_DECK, -0.75]],
    [down, [-0.38, TIE_DECK, -1.6]],
    ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([sx, sz]) => [up, [sx * plate.half[0], plate.y, sz * plate.half[1]]]),
  ];
  for (const [control, start] of starts) {
    for (const rim of [TIE_LIP, TIE_DECK]) {
      let crossed = null;
      for (let k = 0; k <= 1; k += 0.0005) {
        const feet = climbAt(start, control.to, k);
        if (Math.abs(feet[1] + eye - rim) < 0.004) crossed = Math.max(crossed ?? 0, Math.hypot(feet[0], feet[2]));
      }
      assert.ok(crossed !== null && crossed < TIE_HATCH.hole, `${control.id} from ${start.map((v) => v.toFixed(2))}: the eye passes height ${rim.toFixed(2)} ${crossed?.toFixed(2)} m off the hatch's middle`);
    }
  }
});

test('the TIE fighter is built at the TIE/ln\'s true size', () => {
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };
  const hull = new THREE.Group();
  tie.build(hull, kit(tie.accent, tie.paint));
  hull.updateMatrixWorld(true);
  const bounds = new THREE.Box3();
  hull.traverse((child) => {
    if (!child.isMesh) return;
    for (let at = child; at; at = at.parent) if (at.userData.ground) return;
    bounds.expandByObject(child);
  });
  const size = bounds.getSize(new THREE.Vector3());
  assert.ok(Math.abs(size.y - 8.8) < 0.15, `wing height ${size.y.toFixed(2)}`);
  assert.ok(Math.abs(size.z - 7.2) < 0.15, `length ${size.z.toFixed(2)}`);
  assert.ok(Math.abs(size.x - 6.7) < 0.15, `width ${size.x.toFixed(2)}`);
});

test('the inside of the TIE boarding tube door slides down with the door on the hull', () => {
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };
  const parts = tie.build(new THREE.Group(), kit(tie.accent, tie.paint));
  const room = tie.interior.build(new THREE.Scene(), {});
  for (const ajar of [0, 0.3, 0.45, 0.6, 1]) {
    tie.interior.doors(ajar, parts, room);
    assert.ok(Math.abs(room.boarding.leaf.position.y - parts.door.position.y) < 1e-9, `at ${ajar} the leaf is at ${room.boarding.leaf.position.y}, the door at ${parts.door.position.y}`);
  }
  assert.ok(room.boarding.leaf.position.y + TIE_DOOR.high < 0, 'open, the leaf is down under the floor');
  assert.equal(room.boarding.leaf.visible, false);
  tie.interior.doors(0, parts, room);
  assert.ok(Math.abs(room.boarding.leaf.position.y) < 1e-9, 'shut, the leaf is back in the doorway');
  assert.equal(room.boarding.leaf.visible, true);
});

test('a target under the TIE\'s reticle is hit and counted', async () => {
  const { fighterAt, hitTest, shoot } = await import('./tie/cockpit.js');
  let t = 0;
  while (!fighterAt(0, t)) t += 0.05;
  t += 0.5;
  const target = fighterAt(0, t);
  const on = { across: target.across, up: target.up };
  assert.equal(hitTest(on, t)?.i, 0, 'on the aim line, it is hit');
  const off = (5 * Math.PI) / 180;
  assert.notEqual(hitTest({ across: target.across + off, up: target.up }, t)?.i, 0, 'five degrees off, it is missed');
  const score = shoot({ hits: 0, shots: 0, downs: [-1, -1, -1] }, on, t);
  assert.deepEqual([score.hits, score.shots, score.downs[0]], [1, 1, target.n]);
  const again = shoot(score, on, t);
  assert.deepEqual([again.hits, again.shots], [1, 2], 'shot down, it stays down for the rest of its pass');
});

// A canvas that draws nothing, for building the TIE's inside under node.
function stubCanvas() {
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };
}

test('the TIE targeting computer rises out of the console below the octagon and the hatch lid opens for the climb out', () => {
  stubCanvas();
  const room = tie.interior.build(new THREE.Scene(), {});
  const own = room.cockpit;
  const press = (id, p, state) => tie.interior.controls.find((control) => control.id === id).move(p, room, state);
  const stowed = own.arm.computer.position.clone();
  press('tie-targeting', 1, { on: true, count: 1 });
  const raised = own.arm.computer.position;
  assert.ok(raised.y > stowed.y + 0.2 && raised.z < stowed.z - 0.3, 'up out of its bay and back toward the pilot');
  // Seen from the seat, the top of the raised box and of its links is below the octagon's foot.
  const eye = new THREE.Vector3(...TIE_HELM.eye);
  const below = (point) => Math.atan2(point.y - eye.y, point.z - eye.z);
  const octagon = new THREE.Box3().setFromObject(own.panes[0]);
  const foot = below(new THREE.Vector3(0, octagon.min.y, octagon.max.z));
  const corner = new THREE.Vector3();
  for (const part of [own.arm.computer, ...own.arm.links]) {
    part.updateMatrixWorld(true);
    part.traverse((mesh) => {
      if (!mesh.isMesh || mesh.material.visible === false) return;
      const at = mesh.geometry.attributes.position;
      for (let k = 0; k < at.count; k += 1) assert.ok(below(corner.fromBufferAttribute(at, k).applyMatrix4(mesh.matrixWorld)) < foot, `${part.name || 'a link'} stays below the octagon`);
    });
  }
  const drive = { phase: 'docked', zone: 'cockpit', ajar: 1, sessions: [] };
  inner(0, room, drive);
  assert.equal(own.guns.visible, true, 'the guns can be fired with the computer up');
  press('tie-targeting', 1, { on: false, count: 2 });
  inner(0.1, room, drive);
  assert.equal(own.guns.visible, false);
  for (let t = 0.2; t < 1.2; t += 0.05) inner(t, room, drive);
  assert.ok(Math.abs(own.lid.rotation.x) < 1e-9, 'shut in the ball');
  press('tie-ladder-up', 0.2, { on: true, count: 1 });
  for (let t = 1.2; t < 2.2; t += 0.05) inner(t, room, drive);
  assert.ok(own.lid.rotation.x > 1.5, 'open for the climb out');
  for (let t = 2.2; t < 3.2; t += 0.05) inner(t, room, { ...drive, phase: 'lift' });
  assert.ok(Math.abs(own.lid.rotation.x) < 1e-9 && !own.ladder.visible, 'shut, and the ladder put away, out of the hangar');
  function inner(t, parts, state) {
    tie.idle(t, {}, {}, parts, state);
  }
});

test('a LOCK on the TIE\'s targeting display is a hit, scored as the shot is fired and counted as the bolts arrive', async () => {
  stubCanvas();
  const { fighterAt, line } = await import('./tie/cockpit.js');
  const room = tie.interior.build(new THREE.Scene(), {});
  const own = room.cockpit;
  const fire = tie.interior.controls.find((control) => control.id === 'tie-fire');
  tie.interior.controls.find((control) => control.id === 'tie-targeting').move(1, room, { on: true, count: 1 });
  own.camera = new THREE.PerspectiveCamera();
  own.camera.position.set(...TIE_HELM.eye);
  let t = 0;
  while (!fighterAt(0, t) || Math.abs(fighterAt(0, t).across) > 0.3) t += 0.05;
  const drive = { phase: 'orbit', zone: 'cockpit', sessions: [] };
  const aimAt = (at) => {
    own.pointing.dir.copy(line(at.across, at.up, new THREE.Vector3()));
    own.pointing.at = performance.now();
  };
  aimAt(fighterAt(0, t));
  tie.idle(t, {}, {}, room, drive);
  assert.equal(own.game.locked, 0, 'locked on under the aim');
  aimAt(fighterAt(0, t + 0.02));
  fire.move(1, room, { count: 1 });
  tie.idle(t + 0.02, {}, {}, room, drive);
  assert.deepEqual([own.game.next.hits, own.game.score.hits], [1, 0], 'scored as it is fired, not yet counted');
  for (let k = 1; k <= 30; k += 1) tie.idle(t + 0.02 + k * 0.05, {}, {}, room, drive);
  assert.deepEqual([own.game.score.hits, own.game.score.shots], [1, 1], 'counted as the bolts arrive');
});

test('the TIE offers a control only to the owner in the zone it is in', () => {
  stubCanvas();
  const scene = new THREE.Scene();
  const room = tie.interior.build(scene, {});
  const shown = (name) => {
    for (let item = scene.getObjectByName(name); item; item = item.parent) if (!item.visible) return false;
    return true;
  };
  tie.interior.doors(1, {}, room);
  tie.idle(0, {}, {}, room, { phase: 'docked', zone: 'tube', ajar: 1, sessions: [] });
  assert.deepEqual(['tie-hatch-ladder', 'tie-seat', 'tie-ladder', 'tie-targeting'].map(shown), [true, false, false, false], 'in the tube, only the way down');
  assert.ok(room.cockpit.panes.every((pane) => !pane.visible), 'and the window is dark glass, not drawn');
  tie.idle(0.1, {}, {}, room, { phase: 'docked', zone: 'cockpit', ajar: 1, sessions: [] });
  assert.deepEqual(['tie-hatch-ladder', 'tie-seat', 'tie-ladder', 'tie-targeting'].map(shown), [false, true, true, true], 'in the ball, not the way down from above');
  assert.ok(room.cockpit.panes.every((pane) => pane.visible), 'and the window is a window again');
});

// Slave I lands lying on its back and flies standing up: the hull pitches up about its beam and
// turns to face forward as it takes off, and back as it lands.
const near = (a, b, words) => assert.ok(a.distanceTo(b) < 1e-9, `${words}: ${a.toArray()} is not ${b.toArray()}`);
const turned = (k, p) => p.clone().applyQuaternion(standing(k).quaternion).add(standing(k).position);

test('Slave I lying on its berth is the hull as built', () => {
  const { quaternion, position } = standing(0);
  assert.ok(Math.abs(quaternion.w - 1) < 1e-12 && position.length() < 1e-12);
});

test('Slave I standing has its leading face toward the way it flies, its canopy end up, its canopy where it was', () => {
  const { quaternion } = standing(1);
  near(new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion), new THREE.Vector3(0, 0, 1), 'the face that leads');
  near(new THREE.Vector3(0, 0, 1).applyQuaternion(quaternion), new THREE.Vector3(0, 1, 0), 'the canopy end');
  near(turned(1, C0), C0, "the canopy's middle");
  near(AXIS.clone().applyQuaternion(quaternion), AXIS, "the canopy's axis");
});

test("Slave I's swing pitches the hull about its beam and never rolls it onto its side", () => {
  for (let k = 0; k <= 1; k += 1 / 32) {
    const beam = new THREE.Vector3(1, 0, 0).applyQuaternion(standing(k).quaternion);
    assert.ok(Math.abs(beam.y) < 1e-9, `k ${k}: the beam tilts ${beam.y}`);
    near(turned(k, C0), C0, `k ${k}: the cockpit's middle`);
  }
  // Half way through the pitch, the canopy end is half way up: hull +z points up and forward.
  const half = new THREE.Vector3(0, 0, 1).applyQuaternion(standing(SWING.pitch / 2).quaternion);
  assert.ok(Math.abs(half.y - Math.SQRT1_2) < 1e-9 && Math.abs(half.x) < 1e-9, `the canopy end ${half.toArray()}`);
});

test("Slave I's canopy pod's edge stays on itself all through the cockpit's turn, and ends where the hull's does", () => {
  const { centre, r, cap } = POD;
  const twisted = (k, p) => p.clone().applyQuaternion(twist(k).quaternion).add(twist(k).position);
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
    const p = centre.clone().addScaledVector(AXIS, r * Math.cos(cap)).addScaledVector(ACROSS, r * Math.sin(cap) * Math.cos(a)).addScaledVector(RISE, r * Math.sin(cap) * Math.sin(a));
    near(twisted(1, p), turned(1, p), `the pod's edge at ${a.toFixed(2)}, swung`);
  }
  for (let k = 0; k <= 1; k += 0.125) {
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
      const p = centre.clone().addScaledVector(AXIS, r * Math.cos(cap)).addScaledVector(ACROSS, r * Math.sin(cap) * Math.cos(a)).addScaledVector(RISE, r * Math.sin(cap) * Math.sin(a));
      const q = twisted(k, p).sub(centre);
      assert.ok(Math.abs(q.length() - r) < 1e-9 && Math.abs(q.dot(AXIS) - r * Math.cos(cap)) < 1e-9, `k ${k}, a ${a}`);
    }
  }
});

test("Slave I's swing is kept by the room, so a hull built again mid-flight stands at once", () => {
  const room = {};
  const first = { body: new THREE.Group() };
  let t = 0;
  for (; t < 12; t += 1 / 30) stance(t, first, { phase: 'orbit', outside: 'orbit' }, room);
  assert.equal(room.stance.k, 1);
  const again = { body: new THREE.Group() };
  assert.equal(stance(t, again, { phase: 'orbit', outside: 'orbit' }, room), 1);
  near(again.body.position, standing(1).position, 'the new hull standing');
});

test('Slave I lies docked, stands in orbit, and lies again coming into the hangar', () => {
  assert.equal(swingTarget({ phase: 'docked', outside: 'hangar' }), 0);
  assert.equal(swingTarget({ phase: 'orbit', outside: 'orbit' }), 1);
  assert.equal(swingTarget({ phase: 'jump', outside: 'flight' }), 1);
  assert.equal(swingTarget({ phase: 'drop', outside: 'orbit' }), 1);
  assert.equal(swingTarget({ phase: 'drop', outside: 'hangar' }), 0);
  assert.equal(swingTarget({ phase: 'land', outside: 'hangar' }), 0);
  assert.equal(swingTarget({ phase: 'lift', outside: 'hangar', flight: 0 }), 0);
  assert.equal(swingTarget({ phase: 'lift', outside: 'hangar', flight: 1 }), 1);
  assert.equal(swingTarget({ phase: 'lift', outside: 'orbit', flight: 0 }), 1);
});

test("Slave I's swing never turns faster than its rate, is standing by the jump and lying once home", () => {
  const parts = { body: new THREE.Group() };
  let t = 0;
  let k = stance(t, parts, { phase: 'docked', outside: 'hangar' });
  const run = (seconds, drive, step = 1 / 60) => {
    const end = t + seconds;
    while (t < end - 1e-9) {
      const dt = Math.min(step, end - t);
      t += dt;
      const next = stance(t, parts, typeof drive === 'function' ? drive(t) : drive);
      assert.ok(Math.abs(next - k) <= SWING.rate * Math.min(dt, 0.1) + 1e-9, `at ${t.toFixed(2)} s it moved ${Math.abs(next - k)}`);
      k = next;
    }
  };
  const start = t;
  run(5.15, (now) => ({ phase: 'lift', outside: 'hangar', flight: Math.min(1, (now - start) / 5) }));
  assert.ok(k > 0.98, `standing by the jump (${k})`);
  run(6, { phase: 'jump', outside: 'flight' });
  assert.equal(k, 1);
  run(2, { phase: 'orbit', outside: 'orbit' }, 0.4);
  run(3, { phase: 'lift', outside: 'orbit' });
  run(6, { phase: 'jump', outside: 'flight' });
  run(3, { phase: 'drop', outside: 'hangar' });
  run(2, { phase: 'land', outside: 'hangar' });
  run(1, { phase: 'docked', outside: 'hangar' });
  assert.equal(k, 0);
  near(parts.body.position, new THREE.Vector3(), 'the hull back on its berth');
});

test("Slave I's ramp coming down lays the hull flat", () => {
  const body = new THREE.Group();
  const parts = { body, stance: { k: 0.6, v: 0.2, t: 3 } };
  body.quaternion.copy(standing(0.6).quaternion);
  body.position.copy(standing(0.6).position);
  slave1Doors(0.5, parts);
  assert.ok(Math.abs(body.quaternion.w - 1) < 1e-12 && body.position.length() < 1e-12);
  assert.equal(parts.stance, null);
});

test("Slave I's ladder lands the owner on a floor of the plan at both ends", () => {
  const plan = slave1.interior.plan;
  for (const id of ['hold-ladder', 'cockpit-ladder']) {
    const control = slave1.interior.controls.find((entry) => entry.id === id);
    const [x, y, z] = control.to.at;
    const on = standAt(plan, x, z, y, true);
    assert.ok(on && Math.abs(on.y - y) < 1e-9, id);
  }
  assert.deepEqual(slave1.interior.controls.find((entry) => entry.id === 'hold-ladder').to.at, LADDER.up.at);
});

test('the Razor Crest ladder sets the owner down on the cockpit floor going up and the hold deck going down', () => {
  const plan = razorcrest.interior.plan;
  for (const [id, zone] of [['hold-ladder-up', 'cockpit'], ['cockpit-ladder-down', 'hold']]) {
    const [x, y, z] = razorcrest.interior.controls.find((control) => control.id === id).to.at;
    const at = standAt(plan, x, z, y, true);
    assert.equal(at?.zone, zone, id);
    assert.ok(Math.abs(at.y - y) < 1e-6, id);
  }
});
test('the Planet Express ship is walked into up its nose stair and flown through its window', () => {
  const room = planetexpress.interior;
  assert.equal(room.entry, 'walk');
  assert.equal(room.flight.view, 'windows');
  assert.equal(planetexpress.boarding, undefined);
  const acts = room.controls.map((control) => control.act);
  for (const act of ['depart', 'home', 'sit', 'doors']) assert.ok(acts.includes(act), act);
  assert.ok(room.controls.some((control) => control.act === 'sit' && control.seat.helm));
});

// Step by step toward each point in turn over the Planet Express ship's porch floor, the doors open,
// as the cabin walks it: each step within a climb, and clear of every block at the feet's height.
function walkPeStair(points) {
  const climb = planetexpress.interior.plan.climb;
  let feet = { x: points[0][0], y: points[0][1], z: points[0][2] };
  const fenced = (x, z, y) => PE_PORCH.blocks.some((block) => y >= (block.low ?? -Infinity) && y <= (block.high ?? Infinity) && (block.r !== undefined ? Math.hypot(x - block.at[0], z - block.at[1]) <= block.r : Math.abs(x - block.at[0]) <= block.half[0] && Math.abs(z - block.at[1]) <= block.half[1]));
  const standing = (x, z) => {
    const y = PE_PORCH.floor(x, z, 1);
    if (y === null || Math.abs(y - feet.y) > climb + 1e-6 || fenced(x, z, y)) return null;
    return { y };
  };
  for (const [x, y, z] of points.slice(1)) {
    for (let frame = 0; frame < 900; frame += 1) {
      const dx = x - feet.x, dz = z - feet.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 1e-6) break;
      const k = Math.min(1, 1.6 / 60 / distance);
      const next = walkStep(feet, dx * k, dz * k, standing, null);
      assert.ok(next, `stopped at (${feet.x.toFixed(2)}, ${feet.y.toFixed(2)}, ${feet.z.toFixed(2)}) on the way to (${x}, ${y}, ${z})`);
      assert.ok(Math.abs(next.y - feet.y) <= climb + 1e-6);
      feet = next;
    }
    assert.ok(Math.hypot(x - feet.x, y - feet.y, z - feet.z) < 1e-5, `reach (${x}, ${y}, ${z})`);
  }
}

test('walk from where boarding leaves the owner up the Planet Express nose stair to its doors and back', () => {
  const [sx, , sz] = PE_PORCH.stand;
  const [dx, , dz] = PE_DOOR.ship;
  const up = [[sx, 0, sz], [0, 0, PE_STAIR.foot + 0.3], [0, PE_LOW, PE_STAIR.head + 0.1], [dx, PE_LOW, dz - 0.1]];
  walkPeStair(up);
  walkPeStair([...up].reverse());
  assert.equal(PE_PORCH.floor(0, PE_STAIR.head - 0.1, 0), null, 'shut, the doors stop the feet');
  assert.equal(PE_PORCH.floor(0, PE_STAIR.head - 0.1, 1), PE_LOW, 'open, the hold floor runs on through them');
});

test('the Planet Express companionway joins the hold to the corridor, and the head clears the deck over it', () => {
  const plan = planetexpress.interior.plan;
  const walk = (from, to) => {
    let feet = { x: from[0], y: from[1], z: from[2] };
    const standing = (x, z) => standAt(plan, x, z, feet.y, true);
    for (let frame = 0; frame < 900 && Math.hypot(to[0] - feet.x, to[2] - feet.z) > 1e-6; frame += 1) {
      const dx = to[0] - feet.x, dz = to[2] - feet.z;
      const k = Math.min(1, 1.6 / 60 / Math.hypot(dx, dz));
      const next = walkStep(feet, dx * k, dz * k, standing, plan);
      assert.ok(next, `stopped at (${feet.x.toFixed(2)}, ${feet.y.toFixed(2)}, ${feet.z.toFixed(2)})`);
      assert.ok(Math.abs(next.y - feet.y) <= plan.climb + 1e-6);
      feet = next;
    }
    assert.ok(Math.abs(feet.y - to[1]) < 1e-6 && Math.hypot(to[0] - feet.x, to[2] - feet.z) < 1e-5, `reach (${to.join(', ')})`);
  };
  walk([0, PE_HOLD, 3.0], [0, 0, -3.3]);
  walk([0, 0, -3.3], [0, PE_HOLD, 3.0]);
  assert.equal(peStepY(PE_COMPANION.foot), PE_HOLD);
  assert.equal(peStepY(PE_COMPANION.head - 0.01), 0);
  // Wherever the deck is not cut away over it, the head (the eye and 0.2 m) on the steps stays
  // under its underside.
  const wellAft = PE_WELL.at[1] - PE_WELL.half[1];
  const wellFore = PE_WELL.at[1] + PE_WELL.half[1];
  // The steps are walked from 5 mm forward of the companionway's head, where the well opens.
  for (let z = PE_COMPANION.head + 0.005; z <= PE_COMPANION.foot; z += 0.01) {
    if (z >= wellAft - 1e-9 && z <= wellFore) continue;
    assert.ok(peStepY(z) + plan.eye + 0.2 <= PE_LAYOUT.holdCeiling + 1e-9, `head room at z ${z.toFixed(2)}`);
  }
});

test('the Planet Express ship is built at the 1:50 kits\' true length', () => {
  stubCanvas();
  const hull = new THREE.Group();
  planetexpress.build(hull, kit(planetexpress.accent, planetexpress.paint));
  hull.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(hull);
  const length = (bounds.max.z - bounds.min.z) * PE_GROW;
  assert.ok(Math.abs(length - 30.5) < 1.5, `true length ${length.toFixed(2)}`);
});

test('the Planet Express doors slide apart on the hull and in the hold together, open before the feet may pass', () => {
  stubCanvas();
  const parts = planetexpress.build(new THREE.Group(), kit(planetexpress.accent, planetexpress.paint));
  const room = planetexpress.interior.build(new THREE.Scene(), {});
  for (const ajar of [0, 0.2, 0.4, 0.6, 1]) {
    planetexpress.interior.doors(ajar, parts, room);
    const outside = parts.door.map((leaf) => leaf.position.x);
    const inside = room.stair.door.map((leaf) => leaf.position.x);
    assert.ok(outside[0] < 0 && outside[1] > 0 && inside[0] < 0 && inside[1] > 0, 'a leaf each way');
    const hullShare = (Math.abs(outside[1]) - PE_DOOR.half / 2) / 0.58;
    const roomShare = (Math.abs(inside[1]) - PE_DOOR.half * PE_GROW / 2) / (PE_DOOR.half * PE_GROW + 0.04);
    assert.ok(Math.abs(hullShare - roomShare) < 1e-9, `at ${ajar} the hull's leaves are ${hullShare.toFixed(3)} open, the hold's ${roomShare.toFixed(3)}`);
    if (ajar >= 0.6) assert.ok(Math.abs(hullShare - 1) < 1e-9, `fully open at ${ajar}`);
    if (ajar === 0) assert.ok(Math.abs(hullShare) < 1e-9, 'shut at 0');
  }
});

test('the dark matter burn moves the universe, not the ship, and the planet stops dead', () => {
  assert.equal(PE_SECONDS.out, 7);
  const deg = (a) => (a * 180) / Math.PI;
  for (const p of [0, 0.5, 0.72]) assert.equal(peDisc(p), 0, `no planet yet at ${p}`);
  assert.ok(Math.abs(deg(peDisc(0.86)) - 26) < 1e-9, `26 degrees across at 0.86 (${deg(peDisc(0.86)).toFixed(2)})`);
  assert.equal(peDisc(0.95), peDisc(0.86), 'and not a hair more after');
  const growing = [0.73, 0.78, 0.82, 0.85, 0.855, 0.859].map(peDisc);
  assert.ok(growing.every((a, k) => k === 0 || a > growing[k - 1]), 'growing all the way in');
  assert.ok(deg(peDisc(0.859)) > 20, 'and fastest the moment before it stops');
  assert.equal(pePace(0.86), 0, 'the universe stops dead');
  assert.equal(peTravelled(0.95, 7), peTravelled(0.86, 7));
  assert.ok(pePace(0.5) === 1 && peTravelled(0.5, 7) > peTravelled(0.3, 7));
  // The same p gives the same picture.
  stubCanvas();
  const a = peBurn({ outbound: true });
  const b = peBurn({ outbound: true });
  const look = (effect) => {
    const out = [effect.scene.background.getHexString()];
    effect.scene.traverse((child) => out.push(child.visible, ...child.position.toArray().map((v) => v.toFixed(4)), child.scale.x.toFixed(4)));
    return out.join(' ');
  };
  for (const p of [0.08, 0.4, 0.8, 0.9]) {
    a.frame(p, null, true);
    b.frame(0.2, null, true);
    b.frame(p, null, true);
    assert.equal(look(a), look(b), `p ${p}`);
  }
  a.dispose();
  b.dispose();
});

test('the Planet Express DO NOT OPEN package opens on a universe and folds shut on it again', () => {
  stubCanvas();
  const room = planetexpress.interior.build(new THREE.Scene(), {});
  const own = room.hold.parcel;
  const press = (p, on) => planetexpress.interior.controls.find((control) => control.id === 'hold-package').move(p, room, { on, count: 1 });
  const top = () => {
    own.group.updateMatrixWorld(true);
    return own.universe.getWorldPosition(new THREE.Vector3()).y;
  };
  assert.ok(!own.universe.visible && own.flaps.every((flap) => flap.hinge.rotation[flap.axis] === 0), 'shut as built');
  press(1, true);
  assert.ok(own.flaps.every((flap) => Math.abs(flap.hinge.rotation[flap.axis]) > Math.PI / 2), 'every flap swung open past upright');
  assert.ok(own.universe.visible && top() > PE_LAYOUT.hold.package[1] + 0.5 + 0.4, 'the universe risen well clear of the box');
  assert.equal(own.disc.children.find((child) => child.isPoints).geometry.attributes.position.count, 400);
  press(1, false);
  assert.ok(!own.universe.visible && own.flaps.every((flap) => Math.abs(flap.hinge.rotation[flap.axis]) < 1e-9), 'folded shut, the universe back inside');
});

// Where the owner stands at a Planet Express plan anchor or spawn, as the feet the ship's idle reads.
const peStand = ({ at: [x, y, z], facing }) => ({ x, y, z, yaw: facing, pitch: 0 });
// Every Planet Express door's block let open again, as the plan has them, once a test has run the doors.
function peOpenDoors(room) {
  for (const door of [room.bridge.door, ...room.lounge.doors, room.lounge.closet]) door.block.low = Infinity;
}

test('the Planet Express bridge door slides open as the owner comes up to it, and stops the feet only while shut', () => {
  stubCanvas();
  const parts = planetexpress.build(new THREE.Group(), kit(planetexpress.accent, planetexpress.paint));
  const room = planetexpress.interior.build(new THREE.Scene(), {});
  const plan = planetexpress.interior.plan;
  const door = room.bridge.door;
  const [x, , z] = door.at;
  assert.ok(plan.areas.find((area) => area.id === 'bridge').blocks.includes(door.block), 'the door\'s block is the plan\'s');
  const tick = (t, feet) => planetexpress.idle(t, parts, {}, room, { phase: 'docked', flight: 0, feet, sessions: [] });
  const far = peStand(PE_HALL.anchors.ports);    // amidships in the hall, at its portholes
  const near = peStand(PE_HALL.anchors.bridge);  // at the hall's forward end, facing the door
  let t = 0;
  for (; t < 0.5; t += 0.05) tick(t, far);
  assert.equal(standAt(plan, x, z, 0, true), null, 'shut, it stops the feet');
  const shut = door.leaves.map(({ leaf }) => leaf.position.x);
  for (; t < 1.5; t += 0.05) tick(t, near);
  assert.ok(standAt(plan, x, z, 0, true), 'open, the feet pass');
  const open = door.leaves.map(({ leaf }) => leaf.position.x);
  assert.ok(open[0] < shut[0] - 0.6 && open[1] > shut[1] + 0.6, 'the leaves slide apart');
  for (; t < 2.5; t += 0.05) tick(t, far);
  assert.equal(standAt(plan, x, z, 0, true), null, 'and it shuts behind the owner');
  peOpenDoors(room);
});

test('the Planet Express bridge, its great window live, and the rooms off the hall, the galley\'s window live, are drawn only while they can be seen', () => {
  stubCanvas();
  const parts = planetexpress.build(new THREE.Group(), kit(planetexpress.accent, planetexpress.paint));
  const scene = new THREE.Scene();
  const room = planetexpress.interior.build(scene, {});
  const pane = room.helm.pane;
  // The game room and the galley each have two of the hull's portholes, live windows (lounge.js;
  // design.md), drawn only while their room is seen; the galley's first stands for them here.
  const window = scene.getObjectByName('pe-galley-ports').children[0];
  assert.equal(pane.userData.outside, 'window', 'the great window is live');
  assert.equal(window.userData.outside, 'window', 'and so is the galley\'s');
  const tick = (t, zone, feet) => planetexpress.idle(t, parts, {}, room, { phase: 'docked', flight: 0, feet, zone, sessions: [] });
  const shown = (object) => { for (let at = object; at; at = at.parent) if (!at.visible) return false; return true; };
  const hall = peStand(PE_HALL.anchors.ports);
  let t = 0;
  for (; t < 1; t += 0.05) tick(t, 'corridor', hall);
  const behind = room.lounge.rooms.flatMap(({ parts: hidden }) => hidden);
  assert.equal(pane.visible, false, 'from the hall, the bridge door shut: the window is not drawn');
  assert.ok(!shown(window), 'nor is the galley\'s, its door shut');
  assert.ok(!shown(room.bridge.status.mesh) && behind.length > 10 && behind.every((part) => !shown(part)), 'nor what lies behind any door');
  assert.ok(room.bridge.door.leaves.every(({ leaf }) => shown(leaf)) && room.lounge.doors.every(({ leaves, frame }) => shown(frame) && leaves.every(({ leaf }) => shown(leaf))), 'only the doors themselves');
  tick(t, 'bridge', peStand(PE_BRIDGE.anchors.helm));
  assert.equal(pane.visible, true, 'on the bridge it is');
  assert.ok(shown(room.bridge.status.mesh), 'and the bridge with it');
  tick(t + 0.05, 'galley', peStand(PE_GALLEY.spawn));
  assert.ok(shown(window), 'in the galley its window is');
  assert.ok(room.lounge.rooms.find(({ id }) => id === 'lounge').parts.every((part) => !shown(part)), 'and the game room, its door shut, is still not');
  tick(t + 0.1, null, hall);
  assert.equal(pane.visible, true, 'not yet placed on the plan, both are drawn');
  assert.ok(shown(window));
  peOpenDoors(room);
});

test('the Planet Express bridge lining reaches the deck all along both sides, the bulkhead to the side stations', () => {
  stubCanvas();
  const scene = new THREE.Scene();
  const room = planetexpress.interior.build(scene, {});
  scene.updateMatrixWorld(true);
  // The lining is the bridge's shell (bridge.js shell), built with the rest of its structure.
  const structure = scene.getObjectByName('pe-bridge-structure');
  assert.ok(structure, 'the lining is built');
  const probes = [];
  structure.traverse((child) => {
    if (!child.isMesh || child.material.transparent) return;
    const probe = new THREE.Mesh(child.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    probe.matrixWorld.copy(child.matrixWorld);
    probes.push(probe);
  });
  const [station] = PE_LAYOUT.bridge.stations;
  const ray = new THREE.Raycaster();
  const open = [];
  // from just forward of the bulkhead's door to the side stations' after ends
  for (const side of [-1, 1]) {
    for (let z = room.bridge.door.at[2] + 0.2; z <= station.at[1] - station.half[1]; z += 0.1) {
      for (const y of [0.01, 0.05, 0.2]) {
        ray.set(new THREE.Vector3(0, y, z), new THREE.Vector3(side, 0, 0));
        const hit = ray.intersectObjects(probes)[0];
        if (!hit || Math.abs(hit.point.x) < station.at[0]) open.push(`${side > 0 ? 'port' : 'starboard'} z ${z.toFixed(2)} y ${y}`);
      }
    }
  }
  assert.deepEqual(open, [], 'no gap under the lining shows the void');
});

test('the Planet Express portholes show the hangar while the ship is in it, and space once it is out', () => {
  stubCanvas();
  const parts = planetexpress.build(new THREE.Group(), kit(planetexpress.accent, planetexpress.paint));
  const scene = new THREE.Scene();
  const room = planetexpress.interior.build(scene, {});
  // The hall's, the game room's and the galley's portholes are live windows (design.md): the world
  // draws through them what lies outside, the hangar on the berth, the burn and the system once out
  // (outside.js), so none is painted with a view of its own.
  const hall = scene.getObjectByName('pe-hall-ports').children;
  const galley = scene.getObjectByName('pe-galley-ports').children;
  const ports = [...hall, ...scene.getObjectByName('pe-game-ports').children, ...galley];
  assert.equal(planetexpress.interior.flight.view, 'windows');
  const at = hall.map((port) => port.getWorldPosition(new THREE.Vector3()).z).sort((a, b) => a - b);
  const want = PE_LAYOUT.hall.ports.map(([, , z]) => z).sort((a, b) => a - b);
  assert.ok(at.length === want.length && at.every((z, i) => Math.abs(z - want[i]) < 0.1), `one in each of the hall's portholes: ${at}`);
  assert.ok(ports.every((port) => port.userData.outside === 'window' && port.userData.views === undefined), 'each a live window, none painted');
  const windows = createWindows(scene);
  const glass = ports.map((port) => port.material);
  assert.ok(glass.every((material) => material.uniforms?.map.value.name === 'outside-window'), 'each drawn with the picture of the world outside');
  const tick = (t, phase, outside, zone, feet) => planetexpress.idle(t, parts, {}, room, { phase, flight: 0, outside, feet, zone, sessions: [] });
  const shown = (object) => { for (let o = object; o; o = o.parent) if (!o.visible) return false; return true; };
  const stays = (name) => {
    assert.ok(ports.every((port, i) => port.material === glass[i]), `${name}, every one still shows the world outside`);
    assert.ok(hall.every(shown), `${name}, the hall's are drawn`);
  };
  let t = 0;
  for (const [phase, outside] of [['docked', 'hangar'], ['jump', 'flight'], ['orbit', 'orbit'], ['land', 'hangar']]) {
    tick(t, phase, outside, 'corridor', peStand(PE_HALL.anchors.ports));
    stays(phase);
    tick(t + 0.05, phase, outside, 'galley', peStand(PE_GALLEY.spawn));
    assert.ok(galley.every(shown), `${phase}, in the galley its portholes are drawn`);
    t += 0.1;
  }
  windows.dispose();
  peOpenDoors(room);
});

test('the Planet Express course-home button glows while the ship is set for home, and goes dark on its berth', () => {
  stubCanvas();
  const parts = planetexpress.build(new THREE.Group(), kit(planetexpress.accent, planetexpress.paint));
  const room = planetexpress.interior.build(new THREE.Scene(), {});
  const home = planetexpress.interior.controls.find((control) => control.id === 'bridge-home');
  const button = room.helm.button.material.color;
  const tick = (t, phase, outside) => planetexpress.idle(t, parts, {}, room, { phase, flight: 0, outside, feet: { x: 0, y: 0, z: 9, yaw: 0, pitch: 0 }, zone: 'bridge', sessions: [] });
  tick(0, 'docked', 'hangar');
  const dark = button.r + button.g + button.b;
  tick(0.1, 'orbit', 'orbit');
  home.move(1, room, { on: true, count: 1 });
  tick(0.3, 'orbit', 'orbit');
  assert.ok(button.r + button.g + button.b > dark + 0.3, 'pressed in orbit, it glows');
  tick(0.5, 'docked', 'hangar');
  assert.ok(Math.abs(button.r + button.g + button.b - dark) < 1e-6, 'back on the berth, it is dark again');
  room.bridge.door.block.low = Infinity;
  room.lounge.doors[0].block.low = Infinity;
});

test("Bender's closet door stops the feet only while it is shut, and its bulb lights as it swings open", () => {
  stubCanvas();
  const parts = planetexpress.build(new THREE.Group(), kit(planetexpress.accent, planetexpress.paint));
  const room = planetexpress.interior.build(new THREE.Scene(), {});
  const plan = planetexpress.interior.plan;
  const [x, , z] = PE_LAYOUT.closet.door;
  const door = planetexpress.interior.controls.find((control) => control.id === 'closet-door');
  const own = room.lounge.closet;
  planetexpress.idle(0, parts, {}, room, { phase: 'docked', flight: 0, feet: { x: 0, y: 0, z: -3, yaw: 0, pitch: 0 }, sessions: [] });
  assert.equal(standAt(plan, x, z, 0, true), null, 'shut once aboard, it stops the feet');
  assert.equal(own.light.intensity, 0, 'and the bulb is dark');
  door.move(0.3, room, { on: true, count: 1 });
  assert.equal(standAt(plan, x, z, 0, true), null, 'a third of the way round, still in the way');
  door.move(1, room, { on: true, count: 1 });
  assert.ok(standAt(plan, x, z, 0, true), 'open, the feet pass');
  assert.ok(Math.abs(own.door.rotation.y - (100 * Math.PI) / 180) < 1e-9, 'swung a hundred degrees');
  assert.ok(own.light.intensity > 0, 'the bulb lit');
  door.move(1, room, { on: false, count: 2 });
  assert.equal(standAt(plan, x, z, 0, true), null, 'shut again');
  assert.equal(own.light.intensity, 0);
  own.block.low = Infinity;
});

test('the lounge TV steps off, ALL MY CIRCUITS, EVERYBODY LOVES HYPNOTOAD, off, and is drawn only while on and seen, ten times a second at most', () => {
  stubCanvas();
  const parts = planetexpress.build(new THREE.Group(), kit(planetexpress.accent, planetexpress.paint));
  const room = planetexpress.interior.build(new THREE.Scene(), {});
  const tv = room.lounge.tv;
  const set = planetexpress.interior.controls.find((control) => control.id === 'lounge-tv');
  const drive = { phase: 'docked', flight: 0, feet: { x: 2.5, y: 0, z: 3.2, yaw: Math.PI, pitch: 0 }, sessions: [] };
  let t = 0;
  // A second of frames at 60 a second, the screen in some picture or not; how often it is drawn.
  const second = (seen) => {
    const from = tv.draws;
    for (let k = 0; k < 60; k += 1, t += 1 / 60) {
      if (seen) tv.screen.onBeforeRender();
      planetexpress.idle(t, parts, {}, room, drive);
    }
    return tv.draws - from;
  };
  assert.equal(tv.channel, 0);
  assert.equal(second(true), 0, 'off, it is not drawn');
  const channels = [];
  for (let count = 1; count <= 3; count += 1) {
    set.move(1, room, { on: count % 2 === 1, count });
    channels.push(tv.channel);
    if (tv.channel) {
      const drawn = second(true);
      assert.ok(drawn >= 8 && drawn <= 10, `on and seen, drawn ${drawn} times in a second`);
      assert.equal(second(false), 0, 'on but out of view, not drawn');
      assert.ok(tv.light.intensity > 0, 'it glows on the room while on');
    }
  }
  assert.deepEqual(channels, [1, 2, 0]);
  assert.equal(second(true), 0, 'off again, not drawn');
  assert.equal(tv.light.intensity, 0, 'and its glow is out');
  for (const block of [room.lounge.closet.block, room.lounge.doors[0].block]) block.low = Infinity;
});

// The faces of different colours that lie in one plane facing the same way, overlapping by more
// than `least` square metres somewhere inside `region`: the pairs that z-fight there. A face
// lying on the deck (y 0) and facing down into it is never seen, and is left out.
function sharedFaces(root, region, least = 1e-4) {
  root.updateMatrixWorld(true);
  const faces = [];
  root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const { position } = mesh.geometry.attributes;
    const index = mesh.geometry.index;
    const materials = [mesh.material].flat();
    const groups = mesh.geometry.groups.length ? mesh.geometry.groups : [{ start: 0, count: index ? index.count : position.count, materialIndex: 0 }];
    for (const { start, count, materialIndex } of groups) {
      const material = materials[materialIndex] ?? materials[0];
      if (!material || material.visible === false || material.transparent) continue;
      const colour = `${material.color?.getHexString()} ${material.map?.uuid ?? ''}`;
      for (let i = start; i < start + count; i += 3) {
        const p = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld));
        const n = new THREE.Vector3().subVectors(p[1], p[0]).cross(new THREE.Vector3().subVectors(p[2], p[0]));
        if (n.length() < 1e-9 || !region.intersectsBox(new THREE.Box3().setFromPoints(p))) continue;
        n.normalize();
        if (material.side === THREE.BackSide) n.negate();
        if (n.y < -0.999 && p.every((v) => Math.abs(v.y) < 1e-4)) continue;
        faces.push({ p, n, d: n.dot(p[0]), colour });
      }
    }
  });
  // Each face flattened onto the two axes its normal leans least toward, and the area two such
  // triangles share, clipped one by the other.
  const flat = ({ p, n }) => {
    const lean = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
    const drop = lean.indexOf(Math.max(...lean));
    const keep = [0, 1, 2].filter((k) => k !== drop);
    return p.map((v) => keep.map((k) => v.getComponent(k)));
  };
  const area = (poly) => poly.reduce((sum, [x, y], i) => sum + x * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * y, 0) / 2;
  const clip = (subject, edge) => {
    const by = area(edge) < 0 ? [...edge].reverse() : edge;
    let out = subject;
    by.forEach((a, i) => {
      const b = by[(i + 1) % by.length];
      const side = (q) => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
      const cross = (q, r) => { const t = side(q) / (side(q) - side(r)); return [q[0] + t * (r[0] - q[0]), q[1] + t * (r[1] - q[1])]; };
      const was = out;
      out = [];
      was.forEach((q, j) => {
        const r = was[(j + 1) % was.length];
        if (side(r) >= -1e-12) {
          if (side(q) < -1e-12) out.push(cross(q, r));
          out.push(r);
        } else if (side(q) >= -1e-12) out.push(cross(q, r));
      });
    });
    return out;
  };
  const found = [];
  for (let i = 0; i < faces.length; i += 1) {
    for (let j = i + 1; j < faces.length; j += 1) {
      const [a, b] = [faces[i], faces[j]];
      if (a.colour === b.colour || a.n.dot(b.n) < 0.9999 || Math.abs(a.d - b.d) > 5e-4) continue;
      const shared = clip(flat(a), flat(b));
      const size = shared.length > 2 ? Math.abs(area(shared)) : 0;
      if (size > least) found.push(`${a.colour} / ${b.colour} facing ${a.n.toArray().map((v) => v.toFixed(2))} at ${a.d.toFixed(3)}: ${(size * 1e4).toFixed(1)} cm2`);
    }
  }
  return found;
}

test('the Planet Express side rooms\' walls end inside their door frames, and the hall\'s deck stops at their wall and at the bridge\'s deck', () => {
  stubCanvas();
  const room = new THREE.Scene();
  planetexpress.interior.build(room, {});
  // Each door off the hall and the passage, both faces of its wall, the frame and a jamb's width either side.
  for (const [name, { at: [x, , z], span: [wide] }] of [['game room', PE_LOUNGE_DOOR], ['galley', PE_GALLEY_DOOR], ['quarters', PE_QUARTERS_DOOR], ['closet', PE_CLOSET_DOOR]]) {
    const doorway = new THREE.Box3(new THREE.Vector3(x - 0.15, 0, z - wide / 2 - 0.15), new THREE.Vector3(x + 0.15, 2.7, z + wide / 2 + 0.15));
    assert.deepEqual(sharedFaces(room, doorway), [], `the ${name}'s doorway`);
  }
  const { lounge, galley, hall } = PE_LAYOUT;
  // the deck along the game room's and the galley's wall, over the hall's port edge
  const wall = new THREE.Box3(new THREE.Vector3(lounge.x0 - 0.15, -0.01, lounge.z0), new THREE.Vector3(lounge.x0 + 0.05, 0.01, galley.z1));
  assert.deepEqual(sharedFaces(room, wall), [], 'the rooms\' floors by the hall');
  // and across the hall's forward end, where the bridge's deck begins
  const end = new THREE.Box3(new THREE.Vector3(hall.x0, -0.01, hall.z1 - 0.1), new THREE.Vector3(hall.x1, 0.01, hall.z1 + 0.1));
  assert.deepEqual(sharedFaces(room, end), [], 'the bridge\'s deck by the hall');
});

const ijHull = () => {
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };
  return invisiblejet.build(new THREE.Group(), kit(invisiblejet.accent, invisiblejet.paint));
};

test('the invisible jet is walked into up its boarding ladder and flown through its glass', () => {
  const room = invisiblejet.interior;
  assert.equal(room.entry, 'walk');
  assert.equal(invisiblejet.boarding, undefined);
  assert.equal(room.flight.view, 'windows');
  assert.equal(room.flight.hull, true);
  assert.equal(room.hullInView, true);
  const acts = room.controls.map((control) => control.act);
  for (const act of ['sit', 'depart', 'home']) assert.ok(acts.includes(act), act);
  assert.ok(room.controls.some((control) => control.act === 'sit' && control.seat.helm));
});

test("the invisible jet's ladder is there only once the canopy is open", () => {
  const x = IJ_LADDER.foot - 3.5 * IJ_LADDER.tread;
  const z = (IJ_LADDER.z0 + IJ_LADDER.z1) / 2;
  assert.equal(IJ_PORCH.floor(x, z, 0), null);
  assert.equal(IJ_PORCH.floor(x, z, 1), ijLadderY(x));
  assert.ok(ijLadderY(x) > 1, 'a tread well off the deck');
  assert.equal(IJ_PORCH.floor((IJ_LANDING.x0 + IJ_LANDING.x1) / 2, z, 1), IJ_SILL);
  assert.equal(IJ_PORCH.floor(4, 0, 0), 0);
  const parts = ijHull();
  assert.ok(parts.treads.length === IJ_LADDER.risers && parts.treads.every(({ rung }) => !rung.visible), 'unseen at rest');
  ijDoors(1, parts);
  assert.ok(parts.treads.every(({ rung }) => rung.visible), 'seen once open');
  assert.ok(parts.canopy.rotation.x < -0.9, 'the canopy is up');
  ijDoors(0, parts);
  assert.ok(parts.treads.every(({ rung }) => !rung.visible), 'unseen once shut');
  assert.ok(parts.canopy.rotation.x === 0, 'the canopy is down');
});

test("walk from where boarding leaves the owner up the invisible jet's ladder to the sill and back", () => {
  const plan = invisiblejet.interior.plan;
  const fenced = (x, z, y) => IJ_PORCH.blocks.some((block) => y <= (block.high ?? Infinity) && (block.r !== undefined ? Math.hypot(x - block.at[0], z - block.at[1]) <= block.r : Math.abs(x - block.at[0]) <= block.half[0] && Math.abs(z - block.at[1]) <= block.half[1]));
  const go = (points) => {
    let feet = { x: points[0][0], y: points[0][1], z: points[0][2] };
    const standing = (x, z) => {
      const y = IJ_PORCH.floor(x, z, 1);
      if (y === null || Math.abs(y - feet.y) > plan.climb + 1e-6 || fenced(x, z, y)) return null;
      return { y };
    };
    for (const [x, y, z] of points.slice(1)) {
      for (let frame = 0; frame < 900; frame += 1) {
        const dx = x - feet.x, dz = z - feet.z;
        const distance = Math.hypot(dx, dz);
        if (distance < 1e-6) break;
        const k = Math.min(1, 1.6 / 60 / distance);
        const next = walkStep(feet, dx * k, dz * k, standing, null);
        assert.ok(next, `stopped at (${feet.x.toFixed(2)}, ${feet.y.toFixed(2)}, ${feet.z.toFixed(2)}) on the way to (${x}, ${y}, ${z})`);
        assert.ok(Math.abs(next.y - feet.y) <= plan.climb + 1e-6);
        feet = next;
      }
      assert.ok(Math.hypot(x - feet.x, y - feet.y, z - feet.z) < 1e-5, `reach (${x}, ${y}, ${z})`);
    }
  };
  const [sx, , sz] = IJ_PORCH.stand;
  const [dx, , dz] = IJ_DOOR.ship;
  const up = [[sx, 0, sz], [IJ_LADDER.foot + 0.4, 0, dz], [dx + 0.05, IJ_SILL, dz]];
  go(up);
  go([...up].reverse());
  // Inside, from the sill strip down onto the seat pan.
  const sill = standAt(plan, dx - 0.1, dz, IJ_SILL);
  const pan = standAt(plan, 0, dz, IJ_SEAT_PAN);
  assert.ok(sill && pan && Math.abs(sill.y - IJ_SILL) < 1e-6 && Math.abs(pan.y - IJ_SEAT_PAN) < 1e-6);
  assert.ok(IJ_SILL - IJ_SEAT_PAN <= plan.climb);
});

test("the visibility switch flares the invisible jet's outline and lets it fade", () => {
  const parts = ijHull();
  const spine = parts.lines.reduce((best, line) => (line.base > best.base ? line : best));
  const at = (t, flareAt, seated = false) => {
    ijOutline(parts, { seated }, flareAt, t);
    return spine.material.opacity;
  };
  const rest = at(10, null);
  assert.ok(Math.abs(rest - spine.base * IJ_GLOW.rest) < 1e-6, `at rest ${rest}`);
  assert.ok(at(10.5, 10) > rest + 0.2, 'flared');
  assert.ok(parts.skin.opacity > 0.15, 'the skin shows in the flare');
  assert.ok(Math.abs(at(14, 10) - rest) < 1e-6, 'back to rest');
  at(20, null, true);
  const quiet = at(23, null, true);
  assert.ok(Math.abs(quiet - spine.base * IJ_GLOW.seated) < 1e-6, `faded once seated ${quiet}`);
  assert.ok(Math.abs(at(24, null, false) - rest) < 1e-6, 'back to rest on standing');
});

test("the invisible jet's engine idles only with someone aboard, not after they climb down", () => {
  const parts = ijHull();
  ijEngines(parts, { phase: 'docked', zone: 'cockpit', feet: { x: 0, y: IJ_SEAT_PAN, z: 3.0 } });
  assert.ok(parts.plume.material.opacity > 0 || parts.state.burn > 0, 'idling with the pilot on the seat pan');
  ijEngines(parts, { phase: 'docked', zone: 'cockpit', feet: { x: 4.3, y: 0, z: 5.3 } });
  assert.equal(parts.state.burn, 0, 'dark once the owner stands on the deck, though the zone still reads cockpit');
});

test("the invisible jet's burn starts and ends at rest and level", () => {
  for (const seconds of [IJ_SECONDS.out, IJ_SECONDS.home]) {
    let last = ijTravelled(0, seconds);
    assert.equal(last, 0);
    for (let p = 0.01; p <= 1.0001; p += 0.01) {
      const now = ijTravelled(p, seconds);
      assert.ok(now >= last, `onward at ${p}`);
      last = now;
    }
    const step = ijTravelled(1, seconds) - ijTravelled(0.99, seconds);
    assert.ok(step < ijTravelled(0.51, seconds) - ijTravelled(0.5, seconds), 'slowing at the end');
  }
  assert.equal(ijBank(0), 0);
  assert.equal(ijBank(1), 0);
  assert.ok(ijBank(0.5) > 0.2);
});

// ---- the Arwing ----

const arwingControl = (id) => arwing.interior.controls.find((control) => control.id === id);

// The hull as built, with the canvas stood in for, and kit.js's motion as with no one aboard.
function arwingHull() {
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };
  arwingRest();
  const g = new THREE.Group();
  const parts = arwing.build(g, kit(arwing.accent, arwing.paint));
  return { g, parts };
}

// Step toward each point in turn over the Arwing's porch floor, canopy up, as the cabin walks it.
function arwingWalkPorch(points) {
  const climb = arwing.interior.plan.climb;
  const fenced = (x, z, y) => ARWING_PORCH.blocks.some((block) => y <= (block.high ?? Infinity) && (block.r !== undefined ? Math.hypot(x - block.at[0], z - block.at[1]) <= block.r : Math.abs(x - block.at[0]) <= block.half[0] && Math.abs(z - block.at[1]) <= block.half[1]));
  let feet = { x: points[0][0], y: points[0][1], z: points[0][2] };
  const standing = (x, z) => {
    const y = ARWING_PORCH.floor(x, z, 1);
    if (y === null || Math.abs(y - feet.y) > climb + 1e-6 || fenced(x, z, y)) return null;
    return { y };
  };
  for (const [x, y, z] of points.slice(1)) {
    for (let frame = 0; frame < 900; frame += 1) {
      const dx = x - feet.x, dz = z - feet.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 1e-6) break;
      const k = Math.min(1, 1.6 / 60 / distance);
      const next = walkStep(feet, dx * k, dz * k, standing, null);
      assert.ok(next, `stopped at (${feet.x.toFixed(2)}, ${feet.y.toFixed(2)}, ${feet.z.toFixed(2)}) on the way to (${x}, ${y}, ${z})`);
      assert.ok(Math.abs(next.y - feet.y) <= climb + 1e-6);
      feet = next;
    }
    assert.ok(Math.hypot(x - feet.x, y - feet.y, z - feet.z) < 1e-5, `reach (${x}, ${y}, ${z})`);
  }
}

test('the Arwing is walked in up its boarding stand, onto the sill through the gate, and flown from its seat', () => {
  const room = arwing.interior;
  assert.equal(room.entry, 'walk');
  assert.equal(room.flight.view, 'windows');
  assert.equal(room.hullInView, true);
  assert.equal(arwing.boarding, undefined);
  const acts = room.controls.map((control) => control.act);
  for (const act of ['depart', 'home', 'sit', 'go', 'sessions', 'reply', 'scanner']) assert.ok(acts.includes(act), act);
  assert.ok(room.controls.some((control) => control.act === 'sit' && control.seat.helm));
  const mid = 2.35;
  const [sx, , sz] = ARWING_PORCH.stand;
  const up = [[sx, 0, sz], [7.1, 0, 3.4], [ARWING_STAIR.foot + 0.4, 0, mid], [ARWING_STAIR.head - 0.1, ARWING_DECK, mid], [ARWING_DOOR.ship[0] + 0.05, ARWING_DECK, mid]];
  arwingWalkPorch(up);
  arwingWalkPorch([...up].reverse());
  // Through the gate only with the canopy up, onto the sill pad on the far side.
  assert.equal(ARWING_PORCH.floor(ARWING_DOOR.ship[0] - 0.05, mid, 0), null);
  assert.equal(ARWING_PORCH.floor(ARWING_DOOR.ship[0] - 0.05, mid, 1), ARWING_DECK);
  const sill = standAt(room.plan, ARWING_DOOR.room[0] - 0.05, mid, ARWING_DECK);
  assert.equal(sill?.area, 'sill');
});

test("the box behind the Arwing's gate lies inside the stand's closed tower, under its tread", () => {
  const { ship, out, half, high, hollow } = ARWING_DOOR;
  const face = ship[0] - 0.04 * Math.sin(out);
  const deep = Math.max(0.5, hollow.deep);
  const wide = Math.max(half * 2, hollow.wide) / 2;
  const top = ship[1] + Math.max(high, hollow.high);
  assert.ok(face - deep >= ARWING_STAND.inner && face <= ARWING_STAND.gate, `x ${face - deep} to ${face}`);
  assert.ok(ship[2] - wide >= ARWING_STAND.z0 && ship[2] + wide <= ARWING_STAND.z1, 'within the tower fore and aft');
  assert.ok(ship[1] >= 0 && top <= ARWING_DECK - 0.06, `y ${ship[1]} to ${top}, under the tread`);
});

test("the Arwing's climbs land on floors, and its seat sits the eye where the climb in stands it", () => {
  const plan = arwing.interior.plan;
  for (const id of ['arwing-climb-in', 'arwing-climb-out']) {
    const { to } = arwingControl(id);
    assert.ok(standAt(plan, to.at[0], to.at[2], to.at[1], true), `${id} lands on a floor`);
    assert.equal(to.how, 'climb');
  }
  const pad = standAt(plan, ARWING_LANDING.seat[0], ARWING_LANDING.seat[2], ARWING_LANDING.seat[1], true);
  const standing = [ARWING_LANDING.seat[0], pad.y + plan.eye, ARWING_LANDING.seat[2]];
  assert.ok(Math.hypot(...standing.map((v, i) => v - ARWING_HELM.eye[i])) <= 0.15, `standing on the pad the eye is at ${standing}`);
  const { seat } = arwingControl('arwing-seat');
  const under = standAt(plan, seat.eye[0], seat.eye[2], seat.eye[1] - 1.2, true);
  assert.ok(seat.eye[1] - under.y >= 0.8 && seat.eye[1] - under.y <= 1.6);
  assert.ok(seat.helm);
});

test("the Arwing's canopy lifts with the way in, comes down over the seated owner, stays shut in flight and pops open for the climb out", () => {
  const { parts } = arwingHull();
  const turn = () => parts.canopy.rotation.x;
  arwing.interior.doors(0, parts);
  assert.ok(Math.abs(turn()) < 1e-9, 'at rest');
  arwing.interior.doors(1, parts);
  assert.ok(Math.abs(turn() + ARWING_OPEN) < 1e-9, 'open');
  const drive = { phase: 'docked', zone: 'cockpit', ajar: 1, feet: { x: 0.95, y: ARWING_DECK, z: 2.35 } };
  let t = 0;
  arwing.idle(t, parts, {}, null, drive);
  assert.ok(Math.abs(turn() + ARWING_OPEN) < 1e-9, 'open while the owner stands on the sill');
  drive.feet = { x: 0, y: ARWING_LANDING.seat[1], z: ARWING_LANDING.seat[2] };
  let shutAt = null;
  for (let k = 1; k <= 120; k += 1) {
    t = k / 30;
    arwing.idle(t, parts, {}, null, drive);
    if (shutAt === null && Math.abs(turn()) < 1e-9) shutAt = t;
  }
  assert.ok(shutAt !== null && shutAt <= 2.5, `shut ${shutAt} s after the feet reached the seat pad`);
  for (const phase of ['lift', 'jump', 'drop', 'orbit', 'land']) {
    arwing.idle(t, parts, {}, null, { ...drive, phase, feet: { x: 0.95, y: ARWING_DECK, z: 2.35 } });
    assert.ok(Math.abs(turn()) < 1e-9, `shut in ${phase}`);
  }
  arwing.idle(t, parts, {}, null, drive);
  const out = arwingControl('arwing-climb-out');
  out.move(0, {}, { on: true, count: 1 });
  for (let k = 1; k <= 21; k += 1) arwing.idle(t + k / 30, parts, {}, null, drive);
  assert.ok(Math.abs(turn() + ARWING_OPEN) < 1e-6, `open 0.7 s into the climb out (${turn()})`);
  out.move(1, {}, { on: true, count: 1 });
  assert.ok(ARWING_CANOPY.up <= 0.7);
});

test("the Arwing's boost drains the meter and refills it, and a press before it is full does nothing", () => {
  arwingRest();
  const boost = arwingControl('arwing-boost');
  arwingTrack(10, { phase: 'docked' });
  boost.move(0, {}, { on: true, count: 1 });
  boost.move(0.5, {}, { on: true, count: 1 });
  assert.equal(arwingMotion.boosts, 1, 'one press fires once');
  arwingTrack(10.7, { phase: 'docked' });
  assert.ok(arwingMotion.meter > 0.4 && arwingMotion.meter < 0.6 && arwingMotion.boost === 1, 'half drained, full push');
  arwingTrack(12.0, { phase: 'docked' });
  assert.ok(arwingMotion.meter < 1);
  boost.move(0, {}, { on: false, count: 2 });
  assert.equal(arwingMotion.boosts, 1, 'no boost while the meter refills');
  assert.equal(arwingMotion.denied, 12.0);
  arwingTrack(14.5, { phase: 'docked' });
  assert.equal(arwingMotion.meter, 1);
  assert.equal(arwingMotion.boost, 0);
  // The take-off fires one of its own.
  arwingTrack(15, { phase: 'lift', flight: 0 });
  assert.equal(arwingMotion.boosts, 2);
});

test("the Arwing's barrel roll turns once and back to rest, and in the run turns the sky about the ship, which holds still", () => {
  arwingRest();
  const roll = arwingControl('arwing-roll');
  roll.move(0, {}, { on: true, count: 1 });
  assert.equal(arwingMotion.roll, 0);
  roll.move(0.5, {}, { on: true, count: 1 });
  assert.ok(Math.abs(Math.abs(arwingMotion.roll) - Math.PI) < 1e-9);
  roll.move(0.9999, {}, { on: true, count: 1 });
  const first = arwingMotion.roll;
  assert.ok(Math.abs(Math.abs(first) - 2 * Math.PI) < 1e-3);
  roll.move(1, {}, { on: true, count: 1 });
  assert.equal(arwingMotion.roll, 0);
  roll.move(0.9999, {}, { on: false, count: 2 });
  assert.ok(Math.sign(arwingMotion.roll) === -Math.sign(first), 'the next one rolls the other way');
  roll.move(1, {}, { on: false, count: 2 });
  assert.equal(arwingMotion.rolls, 2);
  arwingHull();
  const effect = arwing.interior.flight.create({ outbound: true });
  const eye = new THREE.PerspectiveCamera();
  eye.position.set(0, 3.08, -0.35);
  eye.updateMatrixWorld(true);
  const sky = effect.scene.getObjectByName('arwing-sky');
  const own = effect.scene.getObjectByName('arwing-standin');
  effect.frame(0.5, eye, true);
  own.updateMatrixWorld(true);
  const still = own.matrixWorld.clone();
  const level = sky.rotation.z;
  arwingRollAt(0.5, 1);
  effect.frame(0.5, eye, true);
  own.updateMatrixWorld(true);
  assert.ok(Math.abs(Math.abs(sky.rotation.z - level) - Math.PI) < 1e-9, 'the sky turns half round at half the roll');
  assert.ok(own.matrixWorld.equals(still), 'the Arwing itself holds still');
  arwingRollAt(1, 1);
  effect.dispose();
});

test("the Arwing's run gives scene, seconds and frame, comes on monotonically, ends at a planet 26 degrees wide and flies an Arwing that lines up with the hull", () => {
  arwingHull();
  for (const [outbound, seconds] of [[true, ARWING_SECONDS.out], [false, ARWING_SECONDS.home]]) {
    const effect = arwing.interior.flight.create({ outbound });
    assert.ok(effect.scene.isScene && typeof effect.frame === 'function' && typeof effect.dispose === 'function');
    assert.equal(effect.seconds, seconds);
    effect.dispose();
  }
  assert.equal(ARWING_SECONDS.out, 12);
  assert.equal(ARWING_SECONDS.home, 8);
  let before = -1;
  for (let k = 0; k <= 200; k += 1) {
    const now = arwingTravelled(k / 200, 12);
    assert.ok(now >= before, `travelled goes back at p ${k / 200}`);
    before = now;
  }
  const effect = arwing.interior.flight.create({ outbound: true });
  const eye = new THREE.PerspectiveCamera();
  eye.updateMatrixWorld(true);
  effect.frame(1, eye, true);
  effect.scene.updateMatrixWorld(true);
  const planet = effect.scene.getObjectByName('arwing-planet');
  const at = planet.getWorldPosition(new THREE.Vector3());
  const wide = (2 * Math.atan(planet.scale.x / at.length()) * 180) / Math.PI;
  assert.ok(Math.abs(wide - 26) < 0.1, `the planet is ${wide.toFixed(2)} degrees wide`);
  // The Arwing in the run, turned back to the hull's way round, covers what the hull's airframe does.
  const { g, parts } = arwingHull();
  parts.stand.visible = false;
  const shown = (root) => {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    root.traverse((child) => {
      let seen = child.isMesh;
      for (let up = child; up && seen; up = up.parent) if (!up.visible || up.userData.gear) seen = false;
      if (seen) box.expandByObject(child);
    });
    return box;
  };
  const hull = shown(g);
  const own = effect.scene.getObjectByName('arwing-standin');
  const flown = shown(own);
  for (const [a, b] of [[hull.min.x, -flown.max.x], [hull.max.x, -flown.min.x], [hull.min.y, flown.min.y], [hull.max.y, flown.max.y], [hull.min.z, -flown.max.z], [hull.max.z, -flown.min.z]]) assert.ok(Math.abs(a - b) < 1e-3, `${a} against ${b}`);
  effect.dispose();
});

// A canvas that draws nothing, for the Arwing's HUD and screens.
function arwingCanvas() {
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };
}

test("the Arwing's HUD glass and panel screens are named for their controls, sit where the design puts them and face the seated eye", () => {
  arwingCanvas();
  arwingRest();
  const zone = new THREE.Group();
  const own = {};
  const screens = arwingHudBuild(zone, own);
  assert.equal(own.hud, screens);
  for (const name of ['arwing-status', 'arwing-comm', 'arwing-radar']) assert.ok(zone.getObjectByName(name), `${name} is in the room`);
  const glass = zone.getObjectByName('arwing-hud-glass');
  assert.deepEqual([glass.geometry.parameters.width, glass.geometry.parameters.height], [0.36, 0.25]);
  assert.ok(glass.material.transparent && glass.material.opacity === 0.7);
  assert.ok(Math.abs(ARWING_HUD.glass.at[2] - 1.09) < 0.03);
  for (const item of ['systems', 'radar', 'comm', 'status']) assert.ok(ARWING_HUD[item].ppm >= 1200 && ARWING_HUD[item].ppm <= 1400, `${item} at ${ARWING_HUD[item].ppm} ppm`);
  zone.updateMatrixWorld(true);
  const eye = new THREE.Vector3(...ARWING_HELM.eye);
  for (const [item, mount] of Object.entries(screens.mounts)) {
    const at = mount.getWorldPosition(new THREE.Vector3());
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(mount.quaternion);
    const toward = eye.clone().sub(at).normalize();
    assert.ok(normal.dot(toward) > (item === 'glass' ? 0.97 : 0.999), `${item} faces the eye`);
  }
  // From the pilot's left (+x) to the right: systems, radar, comm, status.
  const xs = ['systems', 'radar', 'comm', 'status'].map((item) => ARWING_HUD[item].at[0]);
  assert.deepEqual([...xs].sort((a, b) => b - a), xs);
  // The nose line crosses the glass near its middle.
  assert.ok(Math.abs(screens.sight[0] - 0.5) < 1e-9 && screens.sight[1] > 0.3 && screens.sight[1] < 0.5);
  let triangles = 0;
  let lamps = 0;
  zone.traverse((child) => {
    if (child.isMesh) triangles += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
    if (child.isPointLight) lamps += 1;
  });
  assert.ok(triangles <= 400 && lamps === 0, `${triangles} triangles, ${lamps} lamps`);
});

test("the Arwing's screens repaint only when what they show changes, and the HUD at most 20 times a second", () => {
  arwingCanvas();
  arwingRest();
  const item = { texture: { image: { width: 4, height: 4, getContext: () => ({}) } }, shown: null, at: -Infinity, every: 0, paints: 0 };
  let drawn = 0;
  const draw = () => { drawn += 1; };
  assert.equal(arwingHudRepaint(item, 'a', draw, {}), true);
  assert.equal(arwingHudRepaint(item, 'a', draw, {}), false);
  assert.equal(arwingHudRepaint(item, 'b', draw, {}), true);
  assert.equal(drawn, 2);
  const screens = arwingHudBuild(new THREE.Group());
  const drive = { phase: 'docked', flight: 0, sessions: [{ key: 'a', name: 'alpha', status: 'idle' }] };
  arwingHudIdle(1, screens, drive);
  const before = ['glass', 'systems', 'radar', 'comm', 'status'].map((k) => screens[k].paints);
  for (let k = 1; k <= 30; k += 1) arwingHudIdle(1 + k / 30, screens, drive);
  assert.deepEqual(['glass', 'systems', 'radar', 'comm', 'status'].map((k) => screens[k].paints), before, 'nothing changed, nothing repainted');
  // A barrel roll turns the horizon ladder every frame: at most 20 repaints a second at 60 frames.
  const glass = screens.glass.paints;
  for (let k = 0; k < 60; k += 1) {
    arwingRollAt(k / 60, 1);
    arwingHudIdle(3 + k / 60, screens, drive);
  }
  arwingRollAt(1, 1);
  const rolled = screens.glass.paints - glass;
  assert.ok(rolled >= 15 && rolled <= 1 / ARWING_HUD_EVERY + 1, `${rolled} repaints in a second of roll`);
  // A waiting session flashes the shield bar and runs the comm waveform; a change of state repaints the status screen.
  const status = screens.status.paints;
  const comm = screens.comm.paints;
  const waiting = { ...drive, cloister: true, sessions: [{ key: 'a', name: 'alpha', status: 'blocked' }] };
  for (let k = 0; k < 30; k += 1) arwingHudIdle(5 + k / 30, screens, waiting);
  assert.equal(screens.status.paints, status + 1);
  assert.ok(screens.comm.paints - comm >= 10, 'the waveform runs');
  arwingHudPress(screens, 0.5);
  assert.ok(screens.button.position.z < screens.button.userData.rest, 'the comm button presses in');
  arwingHudPress(screens, 1);
  assert.ok(Math.abs(screens.button.position.z - screens.button.userData.rest) < 1e-9);
  arwingRest();
});

// The Arwing's cockpit as built, with the hull's parts, kit.js's motion at rest, and a drive.
function arwingCockpit() {
  const { parts } = arwingHull();
  const scene = new THREE.Scene();
  const room = arwing.interior.build(scene, {});
  scene.updateMatrixWorld(true);
  return { parts, scene, room, own: room.cockpit };
}

test("the Arwing's cockpit is seen out of a sphere round the eye with the canopy open and out of its own glass once it is down, lit by two lamps, and holds every control's part", () => {
  const { parts, scene, room, own } = arwingCockpit();
  const zone = scene.getObjectByName('zone:cockpit');
  const windows = [];
  let lamps = 0;
  zone.traverse((child) => {
    if (child.isMesh && child.userData.outside === 'window') windows.push(child);
    if (child.isPointLight) lamps += 1;
  });
  const shell = scene.getObjectByName('arwing-shell');
  assert.ok(windows.includes(shell));
  assert.deepEqual(shell.position.toArray(), ARWING_HELM.eye);
  for (let at = shell; at; at = at.parent) assert.notEqual(at, own.body, 'the sphere is not shoved with the body');
  const panes = windows.filter((mesh) => mesh !== shell);
  assert.ok(panes.length >= 5 && panes.every((pane) => own.panes.includes(pane)), `${panes.length} panes of the canopy's glass`);
  for (const pane of panes) {
    let turned = false;
    for (let at = pane; at; at = at.parent) if (at === own.canopy) turned = true;
    assert.ok(turned, `${pane.name} turns with the canopy`);
  }
  assert.equal(lamps, 2);
  assert.ok(scene.getObjectByProperty('isHemisphereLight', true), 'one hemisphere light for the air');
  for (const control of arwing.interior.controls) assert.ok(scene.getObjectByName(control.part), `${control.id} names ${control.part}`);
  assert.ok(scene.userData.spent.cockpit <= arwing.interior.plan.budget.cockpit, `${scene.userData.spent.cockpit} triangles`);
  // hud.js's screens stand where this panel puts them, proud of it and facing the eye.
  for (const name of ['systems', 'radar', 'comm', 'status']) {
    const mount = own.hud.mounts[name];
    assert.deepEqual(mount.position.toArray().map((v) => +v.toFixed(6)), ARWING_COCKPIT_LAYOUT[name].at.map((v) => +v.toFixed(6)), name);
    assert.ok(mount.position.distanceTo(new THREE.Vector3(...ARWING_HELM.eye)) > 0.5, `${name} is a reach away`);
  }
  // Over the sill, canopy up: the sphere, and none of the glass.
  const run = (from, to, feet) => {
    for (let t = from; t <= to + 1e-9; t += 1 / 30) arwing.idle(t, parts, {}, room, { phase: 'docked', zone: 'cockpit', ajar: 1, feet });
  };
  run(0, 1, { x: 0.95, y: ARWING_DECK, z: 2.35 });
  assert.equal(shell.visible, true);
  assert.ok(panes.every((pane) => !pane.visible) && !own.backstop.visible);
  // Seated, canopy down: the glass, with the backstop behind it, and not the sphere.
  run(1, 4, { x: 0, y: ARWING_LANDING.seat[1], z: 0.35 });
  assert.equal(shell.visible, false);
  assert.ok(panes.every((pane) => pane.visible) && own.backstop.visible);
  assert.notEqual(own.backstop.userData.outside, 'window');
  // Looking ahead from the seat, every pane in view lies wholly ahead of the eye's near plane, so
  // the picture outside is drawn over only the part of the view the glass covers (outside.js).
  scene.updateMatrixWorld(true);
  const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 4000);
  camera.position.set(...ARWING_HELM.eye);
  camera.lookAt(...ARWING_HELM.look);
  camera.updateMatrixWorld(true);
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const seen = panes.filter((pane) => frustum.intersectsBox(new THREE.Box3().setFromObject(pane)));
  assert.ok(seen.some((pane) => pane.name === 'arwing-windscreen'), 'the windscreen is in view');
  for (const pane of seen) {
    const box = new THREE.Box3().setFromObject(pane);
    for (let i = 0; i < 8; i += 1) {
      const corner = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(camera.matrixWorldInverse);
      assert.ok(corner.z < -camera.near, `${pane.name} lies ahead of the near plane`);
    }
  }
  arwingRest();
});

test("the Arwing's canopy opens whenever the owner's feet leave the cockpit, wherever the cabin still counts them, and comes down again when they return to the seat", () => {
  const { parts, room, own } = arwingCockpit();
  const seat = { x: 0, y: ARWING_LANDING.seat[1], z: 0.35 };
  const run = (from, to, feet) => {
    for (let t = from; t <= to + 1e-9; t += 1 / 30) arwing.idle(t, parts, {}, room, { phase: 'docked', zone: 'cockpit', ajar: 1, feet });
  };
  run(0, 3, seat);
  assert.ok(Math.abs(parts.canopy.rotation.x) < 1e-9, 'down over the seat');
  arwingControl('arwing-climb-out').move(0, room, { on: true, count: 1 });
  run(3, 4, seat);
  arwingControl('arwing-climb-out').move(1, room, { on: true, count: 1 });
  run(4, 5, { x: 0.95, y: ARWING_DECK, z: 2.35 });
  assert.ok(Math.abs(parts.canopy.rotation.x + ARWING_OPEN) < 1e-9, 'open over the sill');
  // Down the stand onto the porch: the zone the cabin reports is still the cockpit, but the feet
  // say otherwise, and the canopy follows the way in as from outside: up while it is open, down
  // as it shuts behind the owner, up again as they come back to it.
  const porch = { x: ARWING_PORCH.stand[0], y: ARWING_PORCH.stand[1], z: ARWING_PORCH.stand[2] };
  arwing.interior.doors(1, parts);
  run(5, 9, porch);
  assert.ok(Math.abs(parts.canopy.rotation.x + ARWING_OPEN) < 1e-9, `open on the porch (${parts.canopy.rotation.x})`);
  arwing.interior.doors(0, parts);
  run(9, 9.5, porch);
  assert.ok(Math.abs(parts.canopy.rotation.x) < 1e-9, 'down with the way in shut');
  arwing.interior.doors(1, parts);
  run(9.5, 9.9, porch);
  assert.ok(Math.abs(parts.canopy.rotation.x + ARWING_OPEN) < 1e-9, 'up again with the way in open');
  assert.equal(arwingMotion.leaving, false);
  assert.equal(arwingMotion.shut, 0);
  assert.equal(own.panes.some((pane) => pane.visible), false);
  // Back up onto the sill, and into the seat: it comes down again.
  run(9, 10, { x: 0.95, y: ARWING_DECK, z: 2.35 });
  assert.ok(Math.abs(parts.canopy.rotation.x + ARWING_OPEN) < 1e-9, 'open over the sill again');
  let shutAt = null;
  for (let t = 10; t <= 13; t += 1 / 30) {
    arwing.idle(t, parts, {}, room, { phase: 'docked', zone: 'cockpit', ajar: 1, feet: seat });
    if (shutAt === null && Math.abs(parts.canopy.rotation.x) < 1e-9) shutAt = t - 10;
  }
  assert.ok(shutAt !== null && shutAt <= 2.5, `shut ${shutAt} s after the return to the seat`);
  arwingRest();
});

test("the Arwing's climbs turn the head round to where they end facing over their last part, with no cut", () => {
  for (const [id, facing] of [['arwing-climb-in', Math.PI], ['arwing-climb-out', -Math.PI / 2]]) {
    arwingRest();
    const control = arwingControl(id);
    assert.equal(control.to.facing, facing);
    const feet = { x: 0, y: 0, z: 0, yaw: id === 'arwing-climb-in' ? -Math.PI / 2 : Math.PI, pitch: 0 };
    const own = { cockpit: { feet } };
    const start = feet.yaw;
    let last = start;
    let most = 0;
    for (let k = 0; k <= 100; k += 1) {
      control.move(k / 100, own, { on: true, count: 1 });
      most = Math.max(most, Math.abs(Math.atan2(Math.sin(feet.yaw - last), Math.cos(feet.yaw - last))));
      last = feet.yaw;
      if (k === 50) assert.equal(feet.yaw, start, `${id} holds the head through the first part`);
    }
    assert.equal(feet.yaw, facing, `${id} ends facing ${facing}`);
    assert.ok(most < 0.1, `${id} turns at most ${most} radians a step`);
  }
  arwingRest();
});

test("the Arwing's trigger fires the twin lasers once a press: two bolts over the nose, a flash, and a hit counted", () => {
  const { parts, room, own } = arwingCockpit();
  const fire = arwingControl('arwing-fire');
  assert.equal(fire.part, 'arwing-trigger');
  const drive = { phase: 'docked', zone: 'cockpit', ajar: 1, feet: { x: 0, y: ARWING_LANDING.seat[1], z: 0.35 } };
  for (let t = 0; t <= 3; t += 1 / 30) arwing.idle(t, parts, {}, room, drive);
  assert.equal(arwingMotion.shots, 0);
  assert.ok(own.bolts.every((bolt) => !bolt.visible));
  fire.move(0, room, { on: true, count: 1 });
  fire.move(0.5, room, { on: true, count: 1 });
  assert.ok(own.trigger.position.z < own.trigger.userData.rest, 'the trigger draws back');
  fire.move(1, room, { on: true, count: 1 });
  assert.equal(arwingMotion.shots, 1, 'one shot a press');
  const at = arwingMotion.firedAt;
  arwing.idle(at + 0.02, parts, {}, room, drive);
  assert.ok(own.bolts.every((bolt) => !bolt.visible), 'not drawn while still beside the cockpit');
  arwing.idle(at + 0.8 * ARWING_LASERS.flight, parts, {}, room, drive);
  assert.equal(own.bolts.filter((bolt) => bolt.visible).length, 2);
  assert.ok(own.bolts.every((bolt) => bolt.position.z > ARWING_HELM.eye[2] + 10), 'ahead over the nose');
  arwing.idle(at + ARWING_LASERS.flight + 0.05, parts, {}, room, drive);
  assert.ok(own.bolts.every((bolt) => !bolt.visible), 'gone');
  fire.move(0, room, { on: true, count: 2 });
  assert.equal(arwingMotion.shots, 2);
  arwingRest();
});

test("the Arwing's room canopy turns with the hull's: open over the sill, down over the seated owner, and up for the climb out", () => {
  const { parts, room, own } = arwingCockpit();
  const run = (from, to, feet, extra = {}) => {
    for (let t = from; t <= to + 1e-9; t += 1 / 30) arwing.idle(t, parts, {}, room, { phase: 'docked', zone: 'cockpit', ajar: 1, feet, ...extra });
  };
  run(0, 1, { x: 0.95, y: ARWING_DECK, z: 2.35 });
  assert.ok(Math.abs(own.canopy.rotation.x + ARWING_OPEN) < 1e-9, 'open over the sill');
  assert.equal(own.canopy.rotation.x, parts.canopy.rotation.x);
  assert.equal(own.climbIn.visible, true);
  assert.equal(own.climbOut.visible, false);
  assert.ok(own.seatPicks.every((item) => !item.visible), "the seat's controls are not offered from the sill");
  run(1, 4, { x: 0, y: ARWING_LANDING.seat[1], z: 0.35 });
  assert.ok(Math.abs(own.canopy.rotation.x) < 1e-9, 'down over the seat');
  assert.equal(own.canopy.rotation.x, parts.canopy.rotation.x);
  assert.equal(own.climbOut.visible, true);
  assert.ok(own.seatPicks.every((item) => item.visible), "the seat's controls are offered in the seat");
  arwingControl('arwing-climb-out').move(0, room);
  run(4, 4.8, { x: 0, y: ARWING_LANDING.seat[1], z: 0.35 });
  assert.ok(Math.abs(own.canopy.rotation.x + ARWING_OPEN) < 1e-9, 'up for the climb out');
  assert.equal(own.leaving, true);
  arwingRest();
});

test("a boost shoves the Arwing's cockpit forward 5 cm round the eye and lets it spring back, and throws the throttle", () => {
  const { parts, room, own } = arwingCockpit();
  const drive = { phase: 'docked', zone: 'cockpit', ajar: 1, feet: { x: 0, y: ARWING_LANDING.seat[1], z: 0.35 } };
  for (let t = 0; t <= 2; t += 1 / 30) arwing.idle(t, parts, {}, room, drive);
  assert.equal(own.body.position.z, 0);
  const rest = own.lever.rotation.x;
  assert.equal(arwingFire(2), true);
  let most = 0;
  for (let t = 2; t <= 2.5; t += 1 / 30) {
    arwing.idle(t, parts, {}, room, drive);
    most = Math.max(most, own.body.position.z);
  }
  assert.ok(Math.abs(most - 0.05) < 0.002, `shoved ${most}`);
  assert.ok(own.lever.rotation.x > rest + 0.3, 'the throttle is thrown');
  for (let t = 2.5; t <= 3.5; t += 1 / 30) arwing.idle(t, parts, {}, room, drive);
  assert.ok(Math.abs(own.body.position.z) < 1e-9, 'sprung back');
  arwingRest();
});

test('the Naboo lift sets the owner down on the lower stop going down and the main deck going up, by way of the car', () => {
  const plan = naboo.interior.plan;
  const [high, low] = [NABOO_LIFTS.owner.upper[1], NABOO_LIFTS.owner.lower[1]];
  for (const [id, zone, y, from] of [['hold-lift-up', 'lower-lift', low, high], ['cockpit-lift-down', 'hold', high, low]]) {
    const { to } = naboo.interior.controls.find((control) => control.id === id);
    const at = standAt(plan, to.at[0], to.at[2], to.at[1], true);
    assert.equal(at?.zone, zone, id);
    assert.ok(Math.abs(at.y - y) < 1e-9, id);
    const start = standAt(plan, to.from[0], to.from[2], to.from[1], true);
    assert.ok(start && Math.abs(start.y - from) < 1e-9 && Math.abs(to.from[1] - from) < 1e-9, `${id} sets off from the car's floor`);
    assert.ok(['climb', 'dip'].includes(to.how), `${id} is carried: a climb, or a dip where the climb's arrival would jump`);
  }
});

test("the Naboo ramp's floor in the room meets the doorway at its sill and the main deck at its head", () => {
  const plan = naboo.interior.plan;
  const [x, y, z] = NABOO_DOOR.room;
  assert.ok(Math.abs(nabooRampY(z) - y) < 1e-6, `the tread is at ${nabooRampY(z)} at the doorway, the sill at ${y}`);
  for (const along of [-0.3, 0.3]) {
    const on = standAt(plan, x, z + along, y, true);
    assert.equal(on?.zone, 'hold', `the ramp is walkable ${along} m from the doorway`);
    assert.ok(Math.abs(on.y - nabooRampY(z + along)) < 1e-6);
  }
  const head = standAt(plan, 0, 1.5, 0, true);
  assert.ok(head && Math.abs(head.y) < 1e-6, 'the ramp meets the main deck at its head');
});

// The Naboo throne room's part, built alone with its zone, and run through frames of feet at `z`.
function nabooThroneRoom() {
  stubCanvas();
  const zone = new THREE.Group();
  return { zone, own: nabooThrone.build({ zones: { throne: zone } }) };
}
const nabooThroneLeaves = (own) => own.leaves.map((leaf) => leaf.position.x);
// The z of the throne room's doorway, where its leaves meet.
const NABOO_THRONE_DOOR = nabooThrone.DOORWAYS[0].at[2];

test('the Naboo throne room doors rest open, shut when worked, and open again for feet walking up to them', () => {
  const { own } = nabooThroneRoom();
  const doors = nabooThrone.controls.find((control) => control.id === 'throne-doors');
  const far = { feet: { x: 0, y: 0, z: NABOO_THRONE_DOOR - 4 } };
  let t = 0;
  const frames = (seconds, drive) => {
    for (const end = t + seconds; t < end; t += 1 / 30) nabooThrone.idle(t, own, typeof drive === 'function' ? drive(t) : drive);
  };
  frames(0.2, far);
  assert.ok(nabooThroneLeaves(own).every((x) => Math.abs(x) > 0.99), `the leaves rest in their pockets: ${nabooThroneLeaves(own)}`);
  doors.move(0, own, { on: true, count: 1 });
  doors.move(0.5, own, { on: true, count: 1 });
  frames(1.5, far);
  assert.ok(nabooThroneLeaves(own).every((x) => Math.abs(x) < 1e-6), `the leaves meet once shut: ${nabooThroneLeaves(own)}`);
  assert.equal(doors.tip(own), 'Throne room doors: open');
  const start = t;
  frames(2.6, (now) => ({ feet: { x: 0, y: 0, z: NABOO_THRONE_DOOR - 4 + Math.min(3.3, (now - start) * 1.5) } }));
  assert.ok(nabooThroneLeaves(own).every((x) => Math.abs(x) > 0.99), `the leaves open for feet walking up: ${nabooThroneLeaves(own)}`);
  assert.equal(doors.tip(own), 'Throne room doors: close');
});

test('the Naboo throne room doors are never shut on someone standing in the doorway', () => {
  const { own } = nabooThroneRoom();
  const doors = nabooThrone.controls.find((control) => control.id === 'throne-doors');
  const sill = { feet: { x: 0.2, y: 0, z: NABOO_THRONE_DOOR - 0.1 } };
  for (let t = 0; t < 0.5; t += 1 / 30) nabooThrone.idle(t, own, sill);
  doors.move(0, own, { on: true, count: 1 });
  for (let t = 0.5; t < 2; t += 1 / 30) nabooThrone.idle(t, own, sill);
  assert.ok(nabooThroneLeaves(own).every((x) => Math.abs(x) > 0.99));
});

test('the Naboo transmission is drawn once at nothing before the room is first seen, so working the projector never stops the room', () => {
  const { zone, own } = nabooThroneRoom();
  let t = 0;
  const frame = () => { nabooThrone.idle(t, own, {}); t += 1 / 30; };
  frame();
  const parts = [...own.holo.warm];
  assert.equal(parts.length, 4, 'the rim, the halo, the transmission and its pass in depth');
  assert.ok(parts.every((part) => { let shown = true; for (let o = part; o && o !== zone; o = o.parent) shown &&= o.visible; return shown; }), 'all of it drawn');
  assert.ok([own.holo.halo.material, own.holo.rim.material].every((m) => m.opacity === 0) && own.holo.uniforms.power.value === 0, 'at nothing');
  assert.equal(own.holo.light.intensity, 0);
  for (const part of parts) part.onAfterRender();
  frame();
  assert.equal(own.holo.warm.size, 0);
  assert.equal(own.holo.figure.visible, false);
  assert.equal(own.holo.halo.visible, false);
  assert.equal(own.holo.rim.visible, false);
});

test('the Naboo holoprojector is dark until worked, raises the transmission, and folds it back into the pad', () => {
  const { zone, own } = nabooThroneRoom();
  const holo = nabooThrone.controls.find((control) => control.id === 'throne-holo');
  const lamps = [];
  zone.traverse((child) => { if (child.isPointLight) lamps.push(child); });
  assert.equal(lamps.length, 3, 'two sconces and the hologram light');
  let t = 0;
  const frames = (seconds, drive = {}) => {
    for (const end = t + seconds; t < end; t += 1 / 30) nabooThrone.idle(t, own, drive);
  };
  for (const part of [...own.holo.warm]) part.onAfterRender();   // the room has been drawn once
  frames(1);
  assert.equal(own.holo.light.intensity, 0);
  assert.equal(own.holo.figure.visible, false);
  holo.move(0, own, { on: true, count: 1 });
  frames(1);
  assert.ok(own.holo.figure.visible && own.holo.figure.scale.y > 0.2 && own.holo.figure.scale.y < 0.95, 'it rises from the feet up');
  frames(1.5);
  assert.ok(Math.abs(own.holo.figure.scale.y - 1) < 1e-9 && own.holo.light.intensity > 0, 'life-size and lit');
  const ghost = own.holo.signal.material;
  assert.ok(ghost.blending === THREE.NormalBlending && ghost.transparent && own.holo.uniforms.power.value > 0, 'blue over the pale room, not added to it');
  holo.move(0, own, { on: false, count: 2 });
  frames(2.5);
  assert.equal(own.holo.figure.visible, false);
  assert.equal(own.holo.light.intensity, 0);
  frames(1, { cloister: true });
  const pulses = [];
  frames(1.2, { cloister: true });
  for (let k = 0; k < 12; k += 1) {
    frames(0.1, { cloister: true });
    pulses.push(own.holo.rim.material.opacity);
  }
  assert.ok(Math.max(...pulses) - Math.min(...pulses) > 0.2, 'the rim pulses while a session waits on the owner');
});

// The Naboo ramp's part, built alone with its zone; and a stand-in for the hull's ramp and its lamps.
function nabooRampPart() {
  stubCanvas();
  const zone = new THREE.Group();
  return { zone, own: nabooRamp.build({ zones: { hold: zone } }) };
}

test("the Naboo ramp control's lamp is green with the ramp down, amber up, blinks amber while it moves, and red in orbit or blinking red while a session waits", () => {
  const { own } = nabooRampPart();
  const hex = (t, drive) => {
    nabooRamp.idle(t, own, drive);
    return own.lamp.color.getHexString();
  };
  assert.equal(hex(0, { ajar: 1 }), '5bff8e');
  assert.equal(hex(0, { ajar: 0 }), 'ffb23a');
  const moving = new Set([0, 0.25, 0.5, 0.75].map((t) => hex(t, { ajar: 0.5 })));
  assert.ok(moving.has('ffb23a') && moving.size === 2, `it blinks while the ramp moves: ${[...moving]}`);
  assert.equal(hex(0, { ajar: 0, outside: 'orbit' }), 'ff3a24');
  const waiting = new Set([0, 0.1, 0.2, 0.3, 0.4].map((t) => hex(t, { ajar: 1, cloister: true })));
  assert.ok(waiting.has('ff3a24') && waiting.has('5bff8e'), `it blinks red while a session waits: ${[...waiting]}`);
});

test('the Naboo ramp swings down on the hull to rest its lip on the deck, its lamps lit and its rams on it the whole way', () => {
  stubCanvas();
  const ramp = new THREE.Group();
  ramp.position.set(0, NABOO_HINGE, NABOO_HOLE[0]);
  const strip = new THREE.Group();
  const parts = { ramp, strip };
  const g = new THREE.Group();
  nabooRamp.cockpit(g, {}, parts);
  const rods = g.children.filter((child) => child.geometry?.type === 'CylinderGeometry' && child.geometry.parameters.openEnded);
  const feet = g.children.filter((child) => child.geometry?.type === 'BoxGeometry');
  assert.equal(rods.length, 2, 'two rams');
  nabooRamp.doors(0, parts);
  assert.equal(ramp.rotation.x, 0);
  assert.ok(!strip.visible && rods.every((rod) => !rod.visible), 'shut: flush, unlit, the rams out of sight');
  for (const ajar of [0.25, 0.5, 0.75, 1]) {
    nabooRamp.doors(ajar, parts);
    ramp.updateMatrixWorld(true);
    assert.ok(strip.visible && rods.every((rod) => rod.visible), `lit and on its rams at ${ajar}`);
    for (const foot of feet) {
      const local = ramp.worldToLocal(foot.position.clone());
      assert.ok(Math.abs(local.z - 3.97) < 0.02 && Math.abs(local.y + 0.06) < 0.02, `a ram's foot stays on the ramp at ${ajar}: ${local.toArray()}`);
    }
  }
  assert.ok(Math.abs(ramp.rotation.x - NABOO_DOWN) < 1e-9);
  const lip = ramp.localToWorld(new THREE.Vector3(0, -0.12, 5.6));
  assert.ok(Math.abs(lip.y) < 0.05, `its lip rests on the deck: ${lip.y}`);
});

test('the Naboo lift carries the owner in the car, both cars together under their feet, the doors shut behind them and opening again only on arrival', () => {
  stubCanvas();
  const parts = naboo.interior.build(new THREE.Scene(), {});
  const own = parts.cockpit;
  const down = naboo.interior.controls.find((control) => control.id === 'hold-lift-up');
  const [high, low] = [NABOO_LIFTS.owner.upper[1], NABOO_LIFTS.owner.lower[1]];
  assert.equal(down.to.how, 'climb', 'a climb: no veil over the page');
  assert.ok(down.to.turn, 'the body comes round to the doors on the way');
  const ride = down.to.seconds / down.seconds;                              // the share of the move the climb takes
  const feet = { x: down.to.at[0], y: high, z: down.to.at[2] };
  const drive = { phase: 'docked', feet, sessions: [] };
  const open = (car, end) => Math.abs(car.leaves[end][0].position.x);
  const step = (p, y = feet.y) => {
    feet.y = y;
    down.move(p, parts, { on: true, count: 1 });
    naboo.idle(p * down.seconds, {}, {}, parts, drive);
    return own.cars.map((car) => ({ y: car.group.position.y, aft: open(car, 'aft'), fore: open(car, 'fore') }));
  };
  assert.ok(step(0.001, high)[0].fore > 0.4, 'the doors stand open as the ride begins');
  for (const [p, y] of [[ride * 0.3, -0.4], [ride * 0.6, -1.3], [ride * 0.999, low], [ride + (1 - ride) / 2, low]]) {
    const [hold, deck] = step(p, y);
    assert.deepEqual(hold, deck, 'the two cars stay together');
    if (p < ride) assert.ok(Math.abs(hold.y - y) < 1e-9, `the car's floor is under the feet at ${y}`);
  }
  const sinking = step(ride * 0.6, -1.3)[0];
  assert.ok(sinking.aft === 0 && sinking.fore === 0, 'its doors shut while it travels');
  assert.equal(step(ride * 0.999, low)[0].fore, 0, 'the doors are still shut as it arrives');
  const there = step(1, low);
  assert.ok(there[1].fore > 0.4 && there[1].y === low, 'and open once the car has arrived');
});

test('every pane of the Naboo windscreen is a window', () => {
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };
  const scene = new THREE.Scene();
  naboo.interior.build(scene, {});
  const panes = [];
  scene.traverse((child) => {
    if (child.name.startsWith('naboo-windscreen-')) panes.push(child);
  });
  assert.equal(panes.length, 6);
  assert.ok(panes.every((pane) => pane.userData.outside === 'window'));
});

test('from the Naboo pilot\'s seat the yoke, the scope behind it and the hyperdrive levers are pointed at, not the seat', () => {
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };
  const scene = new THREE.Scene();
  naboo.interior.build(scene, {});
  scene.updateMatrixWorld(true);
  const controls = naboo.interior.controls.map((control) => ({ control, object: scene.getObjectByName(control.part) }));
  const helm = naboo.interior.controls.find((control) => control.id === 'cockpit-helm').seat;
  const eye = new THREE.Vector3(...helm.eye);
  const struck = (part) => {
    const at = new THREE.Box3().setFromObject(scene.getObjectByName(part)).getCenter(new THREE.Vector3());
    const ray = new THREE.Raycaster(eye, at.clone().sub(eye).normalize(), 0, 3.4);
    let best = null;
    for (const { control, object } of controls) {
      const hit = object && ray.intersectObject(object, true)[0];
      if (hit && (!best || hit.distance < best.distance)) best = { id: control.id, distance: hit.distance };
    }
    return best?.id;
  };
  assert.equal(struck('naboo-yoke-frame'), 'cockpit-yoke');
  assert.equal(struck('naboo-scope'), 'cockpit-scope');
  assert.equal(struck('naboo-hyperdrive-levers'), 'cockpit-hyperdrive');
  for (const id of ['cockpit-helm', 'cockpit-copilot']) {
    const { seat, part } = naboo.interior.controls.find((control) => control.id === id);
    const sphere = new THREE.Box3().setFromObject(scene.getObjectByName(part)).getBoundingSphere(new THREE.Sphere());
    assert.ok(sphere.center.distanceTo(new THREE.Vector3(...seat.eye)) > sphere.radius * 1.25, `${id}: the seated eye is clear of the seat's own reach`);
  }
});

test('from the Naboo pilot\'s seat the glass of every pane is clear, nothing of the dash or the room standing across it', () => {
  stubCanvas();
  const zones = { cockpit: new THREE.Group(), hold: new THREE.Group(), 'lower-lift': new THREE.Group() };
  nabooCockpit.build({ zones });
  zones.cockpit.updateMatrixWorld(true);
  const eye = new THREE.Vector3(...NABOO_HELM.eye);
  const solid = [];
  zones.cockpit.traverse((child) => { if (child.isMesh && !child.isSprite) solid.push(child); });
  const panes = solid.filter((child) => child.name.startsWith('naboo-windscreen-'));
  assert.equal(panes.length, 6);
  // Every corner of each pane, drawn halfway in toward the pane's middle, is looked at: the mullions
  // and bezels may hide a pane's edges, but nothing may stand across the glass itself.
  for (const pane of panes) {
    const position = pane.geometry.attributes.position;
    const corners = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(pane.matrixWorld));
    const middle = corners.reduce((sum, at) => sum.add(at), new THREE.Vector3()).divideScalar(corners.length);
    for (const corner of corners) {
      const at = corner.clone().lerp(middle, 0.5);
      const ray = new THREE.Raycaster(eye, at.clone().sub(eye).normalize(), 0, 6);
      const first = ray.intersectObjects(solid, false)[0];
      assert.ok(first && first.object.name.startsWith('naboo-windscreen-'), `${pane.name}: seen through ${first?.object.name} at ${first?.point.toArray().map((v) => v.toFixed(2))}`);
    }
  }
});

test('the Naboo lift shaft stays inside its own walls: none of it rises through the main deck into the hold, or reaches past the car it carries', () => {
  stubCanvas();
  const zones = { cockpit: new THREE.Group(), hold: new THREE.Group(), 'lower-lift': new THREE.Group() };
  nabooCockpit.build({ zones });
  const shaft = zones['lower-lift'].getObjectByName('naboo-lower-shaft');
  const [x, , z] = NABOO_LIFTS.owner.upper;
  const { r } = NABOO_FIT.hold.closet;
  const position = shaft.geometry.attributes.position;
  for (let i = 0; i < position.count; i += 1) {
    const [px, py, pz] = [position.getX(i), shaft.position.y + position.getY(i), position.getZ(i)];
    const at = `shaft at x ${px.toFixed(3)}, y ${py.toFixed(3)}, z ${pz.toFixed(3)}`;
    assert.ok(py < 0, `under the main deck: ${at}`);
    assert.ok(Math.abs(pz - z) < r + 0.05 && px > x - r - 0.05 && px < x + r + 0.25, `round the car: ${at}`);
  }
});

// The Naboo main hold's part, built alone with its zones, and a clock to run it through frames.
function nabooHoldPart() {
  stubCanvas();
  const zones = { hold: new THREE.Group(), hyperdrive: new THREE.Group() };
  const own = nabooHold.build({ zones });
  let t = 0;
  const frames = (seconds, drive = {}) => {
    for (const end = t + seconds; t < end; t += 1 / 30) nabooHold.idle(t, own, drive);
  };
  return { zones, own, frames };
}

// The Naboo corridor's part (the aft lobby, the curved corridor, the storage bay, the astromech
// bay and its lift), built alone with its zones, and a clock to run it through frames.
function nabooCorridorPart() {
  stubCanvas();
  const zones = Object.fromEntries(['passage', 'corridor', 'storage', 'astromech', 'droid-lift'].map((id) => [id, new THREE.Group()]));
  const own = nabooCorridor.build({ zones });
  let t = 0;
  const frames = (seconds, drive = {}) => {
    for (const end = t + seconds; t < end; t += 1 / 30) nabooCorridor.idle(t, own, drive);
  };
  return { zones, own, frames };
}

test('the Naboo inside has every room\'s shaders made and pictures sent up once, the first time it is drawn to the screen, and not before', () => {
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };
  const scene = new THREE.Scene();
  const parts = naboo.interior.build(scene, {});
  const speck = scene.getObjectByName('naboo-warm');
  assert.ok(speck, 'a speck that draws nothing stands in the inside');
  const made = [];
  const sent = new Set();
  const renderer = (target) => ({ getRenderTarget: () => target, compileAsync: (what, eye) => { made.push([what, eye]); return Promise.resolve(); }, initTexture: (picture) => sent.add(picture) });
  const eye = new THREE.PerspectiveCamera();
  const frame = () => naboo.idle(0, {}, {}, parts, { phase: 'docked' });
  frame();
  assert.equal(made.length, 0, 'nothing is made before the inside is drawn');
  speck.onAfterRender(renderer({}), scene, eye);
  frame();
  assert.equal(made.length, 0, 'nor when it is drawn only into a doorway\'s picture');
  speck.onAfterRender(renderer(null), scene, eye);
  frame();
  assert.deepEqual(made, [[scene, eye]], 'the whole inside, every zone, from the eye that drew it');
  const wells = scene.getObjectByName('naboo-throne-room-sky');
  assert.ok(sent.has(wells.material.map), 'with the throne room\'s light wells among the pictures sent up');
  assert.equal(scene.getObjectByName('naboo-warm'), undefined, 'and the speck is gone');
  frame();
  assert.equal(made.length, 1, 'once');
});

test('the Naboo droid elevator raises its empty platform to the hull trench, and brings it back', () => {
  const { own, frames } = nabooCorridorPart();
  const lift = nabooCorridor.controls.find((control) => control.id === 'hold-droid-lift');
  const platform = own.movement.platform;
  const top = NABOO_LIFTS.droid.roof[1];
  frames(0.5);
  assert.equal(platform.position.y, 0);
  assert.equal(lift.tip(own), 'Droid elevator: raise the empty platform');
  lift.move(0, own, { on: true, count: 1 });
  frames(1.3);
  assert.ok(platform.position.y > 0.05 && platform.position.y < top - 0.05, `it rises steadily: ${platform.position.y}`);
  frames(2);
  assert.ok(Math.abs(platform.position.y - top) < 1e-9, `the platform stops level with the trench: ${platform.position.y}`);
  assert.equal(lift.tip(own), 'Droid elevator: lower the platform');
  lift.move(0, own, { on: false, count: 2 });
  frames(3);
  assert.equal(platform.position.y, 0);
});

test('the Naboo droid elevator\'s platform stands empty, and nothing on it passes outside its shaft', () => {
  const { own } = nabooCorridorPart();
  const { r } = NABOO_FIT.astromech.shaft;
  let high = -Infinity;
  own.movement.platform.traverse((child) => {
    if (!child.isMesh) return;
    const position = child.geometry.attributes.position;
    for (let i = 0; i < position.count; i += 1) {
      const out = Math.hypot(position.getX(i), position.getZ(i));
      assert.ok(out < r - 0.05, `${child.name} reaches ${out.toFixed(3)} m from the shaft's middle`);
      high = Math.max(high, position.getY(i));
    }
  });
  assert.ok(high < 0.05, `the platform is empty: nothing stands on it (${high.toFixed(3)} m)`);
});

test("the Naboo hyperdrive generator rises behind its guards glowing, and goes back", () => {
  const { own, frames } = nabooHoldPart();
  const hatch = nabooHold.controls.find((control) => control.id === 'hold-hyperdrive');
  frames(0.5);
  const cold = own.glow.intensity;
  const low = own.hyper.generator.position.y;
  assert.equal(low, 0, 'stowed at the foot of its travel');
  hatch.move(0, own, { on: true, count: 1 });
  frames(0.6);
  assert.ok(own.hyper.generator.position.y > low && own.hyper.generator.position.y < low + 0.5, 'it rises steadily');
  frames(2);
  assert.ok(own.hyper.generator.position.y - low > 0.7, 'the generator is up its whole travel');
  assert.ok(own.glow.intensity > cold * 1.25, 'the station lamp comes up');
  const core = own.hyper.core.color;
  assert.ok(core.b > 0.75 && core.b > core.r, `the core glows blue: ${core.getHexString()}`);
  assert.equal(hatch.tip(own), 'Hyperdrive generator: lower it');
  hatch.move(0, own, { on: false, count: 2 });
  frames(2.4);
  assert.equal(own.hyper.generator.position.y, low);
  assert.ok(Math.abs(own.glow.intensity - cold) < 0.2 * cold, 'and the lamp goes back down');
});

test("the Naboo hold's ceiling lamps dip once as the ship lifts, and the storage bay's tell-tales blink red while a session waits", () => {
  const { own, frames } = nabooHoldPart();
  frames(0.5, { phase: 'docked' });
  const full = own.lamps.map((lamp) => lamp.intensity);
  const dips = [];
  for (let k = 0; k < 20; k += 1) {
    frames(0.1, { phase: 'lift' });
    dips.push(own.lamps[0].intensity);
  }
  assert.ok(Math.min(...dips) < full[0] * 0.6 && Math.abs(dips.at(-1) - full[0]) < 1e-9, 'one dip, then full again');
  const storage = nabooCorridorPart();
  const rest = storage.own.telltales[0].material.color.getHexString();
  const reds = new Set();
  for (let k = 0; k < 12; k += 1) {
    storage.frames(0.1, { phase: 'docked', cloister: true });
    reds.add(storage.own.telltales[0].material.color.getHexString());
  }
  assert.ok(reds.size === 2 && reds.has(rest), `the first tell-tale blinks: ${[...reds]}`);
  storage.frames(0.2, { phase: 'docked' });
  assert.equal(storage.own.telltales[0].material.color.getHexString(), rest, 'dark red again');
});

test("the Naboo hold bench seats the owner over the floor, and the ramp control's post stands clear of the way up the ramp", () => {
  const plan = naboo.interior.plan;
  const bench = nabooHold.controls.find((control) => control.id === 'hold-bench');
  const [x, y, z] = bench.seat.eye;
  const under = standAt(plan, x, z, y - 1.2, true);
  assert.ok(under && Math.abs(under.y) < 1e-9 && y - under.y > 0.8 && y - under.y < 1.6);
  assert.ok(standAt(plan, ...[bench.seat.stand[0], bench.seat.stand[2], 0], true));
  assert.ok(!standAt(plan, 2.42, 5.54, 0, true), 'the bench itself is not walked on');
  const [px, , pz] = NABOO_RAMP_WAY.control;
  assert.ok(!standAt(plan, px, pz, 0, true), 'nor is the post');
  for (const at of [[0, NABOO_RAMP.head - 0.1], [0, NABOO_RAMP.head + 0.9], [1.25, NABOO_RAMP.head + 0.8], [-1.25, NABOO_RAMP.head + 0.8]]) {
    const level = Math.abs(at[0]) < NABOO_RAMP.half ? nabooRampY(at[1]) : 0;
    assert.ok(standAt(plan, at[0], at[1], level, true), `the way is clear at ${at}`);
  }
});
