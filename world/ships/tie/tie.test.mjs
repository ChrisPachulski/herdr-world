// The TIE fighter's own tests: its floor joins, the wing's outline and what it stands in, and the
// cockpit's lining with every fitting on a plate of its own.
//
//   node --test world/ships/tie/tie.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE } from '../../../storyboard/rig.js';
import { kit } from '../../../storyboard/shipkit.js';
import { standAt, walkStep, doorwayOf, within } from '../../floorplan.js';
import { planBowl } from '../../bowl.js';
import { createSorties } from '../../sorties.js';
import { createVoyage } from '../../voyage.js';
import { buildShip } from '../index.js';
import { missedJoins } from '../testkit.mjs';
import tie from '../tie.js';
import { facets, facetAt, onBall } from './kit.js';
import * as cockpit from './cockpit.js';
import { gantry, doors, LEAN } from './gantry.js';
import {
  CY, R, RI, RV, HEX, TOP, HZ, DECK, CRADLE, MUZZLES, WINDOW, LINING, HELM, FLOOR, COCKPIT,
  GLYPHS, CANISTERS, PANES, LAMPS, GAUGES, AMBER, HATCH, ARM, BUDGET, PLATFORM, STAIR,
} from './plan.js';

// A canvas that draws nothing, for building under node.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

test('a stride crosses each TIE floor join in both directions', () => {
  const plan = tie.interior.plan;
  const joins = [
    ['housing to arm', plan, DECK, [0.2, -1.75], [0.2, -1.62]],
    ['along the housing', plan, DECK, [0.2, -3.4], [-0.2, -2.0]],
    ['across the cockpit floor plate', plan, FLOOR, [-0.2, -0.1], [0.2, 0.1]],
  ];
  assert.deepEqual(missedJoins(joins), []);
});

test('the TIE wing has a flat top edge and a flat bottom edge, bent out to a point fore and aft', () => {
  const ys = HEX.map(([, y]) => y);
  assert.equal(HEX.filter(([, y]) => y === RV).length, 2, 'two corners on the top edge');
  assert.equal(HEX.filter(([, y]) => y === -RV).length, 2, 'two on the bottom edge');
  assert.deepEqual(HEX.filter(([, y]) => y === 0).map(([z]) => Math.abs(z)), [HZ, HZ], 'the side points at mid-height');
  assert.ok(Math.abs(TOP / HZ - 2 / 3) < 0.01, 'the top edge two thirds of the run');
  assert.equal(Math.max(...ys) - Math.min(...ys), 2 * RV);
});

test('the TIE wing is about three and a half balls tall and the wings two and a half apart, as the films show it head-on', () => {
  const ball = 2 * R;
  const wing = 2 * RV;
  assert.ok(wing / ball > 3.3 && wing / ball < 3.8, `wing ${(wing / ball).toFixed(2)} balls tall`);
  assert.ok((2 * 3.25) / ball > 2.4 && (2 * 3.25) / ball < 2.8, `wings ${((2 * 3.25) / ball).toFixed(2)} balls apart`);
});

test('the TIE stands in its cradles on the wings\' flat bottom edges', () => {
  assert.ok(Math.abs(CRADLE.high - (CY - RV)) < 1e-9, 'the cradle\'s top is the bottom edge');
  assert.ok(CRADLE.long >= 2 * TOP, 'and runs its length');
  const g = new THREE.Group();
  const parts = gantry(g);
  assert.ok(g.children.every((child) => child.userData.ground), 'all of it is ground equipment');
  doors(1, { ...parts, lid: new THREE.Group() });
  assert.ok(Math.abs(parts.arm.position.z) < 1e-9, 'open, the arm is out over the hatch');
  assert.ok(LEAN > Math.PI / 2 && LEAN <= HATCH.open, `the lid stands open at ${LEAN.toFixed(2)}`);
  assert.ok(ARM.out[1] > HATCH.hinge, 'the arm reaches past the lid\'s hinge');
});

test('the wing-end cuffs project above both pylon necks in a front view', () => {
  const craft = buildShip('tie');
  craft.updateMatrixWorld(true);
  const hull = craft.userData.hull;
  const toward = new THREE.Vector3(0, 0, -1);
  const seen = (x, y) => new THREE.Raycaster(new THREE.Vector3(x, CY + y, 6), toward)
    .intersectObjects(hull.children.filter((part) => part.isMesh), false)
    .some(({ point }) => Math.abs(point.z) < 0.55);
  for (const side of [-1, 1]) {
    assert.ok(seen(side * 2.80, 0.30), 'the outer cuff rises clear of the neck');
    assert.ok(!seen(side * 2.51, 0.30), 'the shoulder steps down to the exposed neck');
  }
});

test('the boarding door stays shut until the arm and its seal are in place', () => {
  const parts = gantry(new THREE.Group());
  for (let i = 0; i <= 100; i += 1) {
    doors(i / 100, parts);
    if (parts.door.position.y === 0) continue;
    assert.equal(Math.abs(parts.arm.position.z), 0);
    assert.equal(parts.seal.position.y, -0.08);
  }
});

test('the crown lid opens on approach from inside the tube even with the berth door shut', () => {
  const paint = kit(tie.accent, tie.paint);
  const parts = tie.build(new THREE.Group(), paint);
  const room = tie.interior.build(new THREE.Scene(), paint);
  const drive = { phase: 'docked', outside: 'hangar', ajar: 0, zone: 'tube', feet: { z: -3.3 } };
  let t = 0;
  const tick = () => {
    for (let i = 0; i < 15; i += 1) tie.idle(t += 0.08, parts, null, room, drive);
  };
  tick();
  assert.equal(room.cockpit.lid.rotation.x, 0, 'closed at the housing spawn');
  drive.feet.z = -1.9;
  tick();
  assert.equal(room.cockpit.lid.rotation.x, HATCH.open, 'open before reaching the ladder');
  assert.ok(parts.door.position.y === 0, 'the berth door remains shut');
  drive.zone = 'cockpit';
  tick();
  assert.equal(room.cockpit.lid.rotation.x, 0, 'closed after the descent');
});

function dockedTie() {
  const scene = new THREE.Scene();
  const anchor = new THREE.Group();
  const craft = buildShip('tie');
  const bounds = new THREE.Box3().setFromObject(craft);
  const foot = { minX: bounds.min.x, maxX: bounds.max.x, minZ: bounds.min.z, maxZ: bounds.max.z, top: bounds.max.y, below: 0 };
  const plan = planBowl([{ id: 'local', slot: 'far-right', ships: ['tie'] }], () => foot);
  const [berth] = plan.berths;
  anchor.position.set(berth.x, berth.y, berth.z);
  anchor.add(craft);
  scene.add(anchor);
  const fleet = { plan: () => plan, berths: () => [{ id: 'tie', machine: 'local', craft, anchor, berth }] };
  const sorties = createSorties(scene, fleet, { shadow() {} });
  const key = 'local:tie';
  return { scene, craft, anchor, sorties, key };
}

test('the TIE flies through the hangar mouth in both directions at full scale', () => {
  const { scene, craft, anchor, sorties, key } = dockedTie();
  const { hull } = craft.userData;
  const ground = hull.children.find((item) => item.userData.ground);
  const { stern } = craft.userData.parts;
  let seconds = 0;
  const run = (end) => {
    const states = new Set();
    for (let i = 0; i < 500; i += 1) {
      const { state } = sorties.track(key);
      states.add(state);
      assert.deepEqual(craft.scale.toArray(), [1, 1, 1], state);
      if (state === end) return [...states];
      assert.equal(scene.children.some((item) => item.isSprite || item.isMesh), false, 'no jump flash or streak');
      seconds += 0.05;
      sorties.tick(0.05, seconds);
    }
    assert.fail(`sortie did not reach ${end}`);
  };
  assert.equal(sorties.launch(key, 'Orbit'), true);
  assert.equal(ground.parent, anchor);
  const dock = sorties.track(key).at.clone();
  sorties.tick(0.2, 0.2);
  assert.ok(sorties.track(key).at.distanceTo(dock) < 1e-8, 'the fighter stays seated in its cradles during spool');
  assert.ok(stern.level > 0 && stern.level < 1, 'the aft lamps rise gently');
  const winding = stern.level;
  tie.idle(0.2, craft.userData.parts, null, null, { outside: 'hangar', phase: 'lift', flight: 0.04 });
  assert.equal(stern.level, winding, 'the cockpit tick leaves the hangar burn to the sortie');
  assert.deepEqual(run('away'), ['winding', 'lifting', 'outbound', 'away']);
  const { at, end, dir } = sorties.track(key);
  assert.ok(at.distanceTo(end) < 1e-8, 'leaves at the far end of the visible route');
  const outbound = dir.clone();
  assert.equal(sorties.recall(key), true);
  assert.ok(sorties.track(key).at.distanceTo(end) < 1e-8, 'returns through the same point');
  assert.ok(sorties.track(key).dir.dot(outbound) < -0.99, 'points back down the route');
  assert.deepEqual(run('docked'), ['inbound', 'landing', 'docked']);
  assert.equal(stern.level, 0);
  assert.equal(ground.parent, hull);
});

test('the TIE muzzles are on the ball under the viewport\'s collar, low either side', () => {
  for (const [x, y, z] of MUZZLES) {
    assert.ok(Math.abs(Math.hypot(x, y - CY, z) - R) < 1e-9, 'on the ball');
    assert.ok(Math.hypot(x, y - CY) > WINDOW.collar, 'outside the collar');
    assert.ok(y < CY - WINDOW.collar * 0.6 && z > 0, 'low and forward');
  }
  assert.ok(MUZZLES[0][0] * MUZZLES[1][0] < 0, 'one each side');
});

test('a seated shot shares its aimed pulse with the hull at several launch ages', () => {
  const craft = buildShip('tie');
  const orbitCraft = buildShip('tie');
  const scene = new THREE.Scene();
  const room = tie.interior.build(scene, kit(tie));
  const own = room.cockpit;
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(...HELM.eye);
  camera.lookAt(0.045, CY, WINDOW.plane);
  camera.updateMatrixWorld(true);
  own.camera = camera;
  own.arm.down = true;
  own.arm.k = 1;
  own.game.asked = 1;
  const drive = { phase: 'orbit', zone: 'cockpit', seated: true };
  tie.idle(10, craft.userData.parts, null, room, drive);
  assert.equal(own.game.volley.at, 10);
  assert.ok(own.game.volley.point.x > 1, 'the trigger retains the pilot’s off-axis aim');
  for (const age of [0, 0.025, 0.05, 0.08]) {
    tie.idle(10 + age, craft.userData.parts, null, room, drive, orbitCraft.userData.parts);
    const projected = craft.userData.parts.bolts.list.map(({ bolt }, index) => {
      const seated = own.bolts[index];
      assert.ok(bolt.visible && seated.visible, `both views at ${age}`);
      const nose = new THREE.Vector3(0, 0, 0.5);
      const project = (mesh) => nose.clone().multiply(mesh.scale).applyQuaternion(mesh.quaternion).add(mesh.position).project(camera);
      const outside = project(bolt);
      const inside = project(seated);
      assert.ok(Math.hypot(outside.x - inside.x, outside.y - inside.y) < 1e-6);
      assert.deepEqual(project(orbitCraft.userData.parts.bolts.list[index].bolt), outside);
      assert.ok(seated.scale.z > 0.025, 'the projection has visible length');
      if (age <= 0.05) {
        const rear = new THREE.Vector3(0, 0, -0.5).multiply(bolt.scale).applyQuaternion(bolt.quaternion).add(bolt.position);
        assert.ok(rear.distanceTo(new THREE.Vector3(...MUZZLES[index])) < 1e-6, 'the early pulse still touches its own muzzle');
        assert.ok(rear.clone().project(camera).y < inside.y - 0.25, 'the launch streak runs up from below the viewport');
        assert.ok(own.reflections[index].visible, 'the lower bezel catches the muzzle flash');
      }
      return inside.x;
    });
    assert.ok(Math.abs(projected[0] - projected[1]) > 0.025, 'two distinct pulse tips');
  }
});

test('both bright launch cores clear the lower octagon from the normal seat', () => {
  const scene = new THREE.Scene();
  const own = tie.interior.build(scene, kit(tie)).cockpit;
  const eye = new THREE.Vector3(...HELM.eye);
  const aim = new THREE.Vector3(...HELM.look).sub(eye).normalize().multiplyScalar(300).add(eye);
  const clear = WINDOW.octagon * Math.cos(Math.PI / 8) - WINDOW.strut / 2;
  let previous = Infinity;
  for (const age of [0.025, 0.048]) {
    cockpit.showVolley(own, { point: aim }, age);
    const cores = own.bolts.map((bolt) => {
      assert.ok(bolt.visible);
      return new THREE.Vector3(0, 0, 0.35).multiply(bolt.scale).applyQuaternion(bolt.quaternion).add(bolt.position);
    });
    for (const p of cores) {
      p.lerp(eye, (p.z - WINDOW.plane) / (p.z - eye.z));
      for (let k = 0; k < 8; k += 1) {
        const a = k * Math.PI / 4;
        const reach = p.x * Math.sin(a) + (p.y - CY) * Math.cos(a);
        assert.ok(reach < clear - 0.025, `bright core at ${age * 1000} ms clears every edge of the octagon`);
      }
    }
    const separation = cores[0].distanceTo(cores[1]);
    assert.ok(separation > 0.08 && separation < previous, 'both cores converge and remain separately readable');
    previous = separation;
  }
});

test('the TIE scope offers the exterior view while in orbit', () => {
  const scope = cockpit.controls.find(({ id }) => id === 'tie-scanner');
  assert.equal(scope.phase, 'orbit');
  assert.equal(scope.tip(null, { phase: 'docked' }), 'Sensor scope: exterior view available in orbit');
  assert.equal(scope.tip(null, { phase: 'orbit' }), scope.label);
});

test('the TIE comes into orbit seen from its cockpit, is watched full scale as it departs, and the scope responds to a seated click', (t) => {
  const { scene, craft, sorties, key } = dockedTie();
  const original = globalThis.document;
  const events = () => {
    const listeners = new Map();
    return {
      addEventListener(name, fn) {
        if (!listeners.has(name)) listeners.set(name, []);
        listeners.get(name).push(fn);
      },
      emit(name, event) {
        for (const handler of listeners.get(name) ?? []) handler(event);
      },
    };
  };
  const make = () => ({
    ...original.createElement('canvas'), ...events(), dataset: {}, style: {}, children: [], classList: { add() {} },
    get ownerDocument() { return globalThis.document; },
    width: 800, height: 600, get firstChild() { return this.children[0]; },
    append(...items) { this.children.push(...items); },
    replaceChildren(...items) { this.children = items; },
    querySelectorAll: () => [],
    setAttribute() {},
  });
  const elements = new Map();
  const saved = Object.fromEntries(['document', 'window', 'HTMLTextAreaElement', 'HTMLInputElement'].map((name) => [name, globalThis[name]]));
  t.after(() => Object.assign(globalThis, saved));
  globalThis.document = {
    ...events(), documentElement: events(), body: make(), createElement: make,
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, make());
      return elements.get(id);
    },
  };
  globalThis.window = { ...events(), innerWidth: 800, innerHeight: 600 };
  globalThis.HTMLTextAreaElement = class {};
  globalThis.HTMLInputElement = class {};
  const canvas = { ...events(), getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) };
  const camera = new THREE.PerspectiveCamera(62, 4 / 3, 0.05, 1000);
  const voyage = createVoyage({
    canvas, camera, scene, sorties, walker: { pause() {}, release() {} },
    openPanel() {}, panelOpen: () => false, panelKey: () => null, toast() {},
  });
  voyage.update({ machines: [{
    id: 'local', online: true, name: 'Test berth',
    workspaces: [{ id: 'test', ship: 'tie', label: 'Test', agents: [{ key: 'agent', name: 'Test', status: 'idle', since: 0 }] }],
  }] });
  let now = 0;
  const tick = (dt = 0.05) => {
    now += dt;
    sorties.tick(dt, now);
    voyage.tick(dt, now);
    voyage.scene()?.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
  };
  // Frames of `watchedPhase` on the way to `phase`: watched from outside in orbit, or (`outside`
  // false) seen from the cockpit with no shot from outside at all.
  const runTo = (phase, watchedPhase, outside = true) => {
    let watched = 0;
    for (let i = 0; i < 1800; i += 1) {
      tick();
      const drive = voyage.drive();
      if (drive.phase === phase) return watched;
      assert.equal(craft.userData.parts.lid.rotation.x, 0, 'the crown stays sealed through the sortie');
      if (drive.phase !== watchedPhase) continue;
      if (!outside) {
        assert.equal(voyage.report().watch, null, 'coming into orbit is seen from the cockpit, never from outside');
        watched += 1;
        continue;
      }
      if (voyage.report().watch !== 'orbit') continue;
      const watchedTie = voyage.scene().children.find((object) => object.userData.spec === tie);
      assert.ok(watchedTie, 'the exterior view contains the TIE');
      assert.deepEqual(watchedTie.scale.toArray(), [1, 1, 1]);
      watched += 1;
    }
    assert.fail(`voyage did not reach ${phase}`);
  };
  tick();
  assert.ok(voyage.board(key, 'cockpit'));
  tick(0.25);
  assert.ok(voyage.press('tie-seat'));
  tick();
  assert.equal(voyage.press('tie-scanner'), false);
  assert.equal(voyage.report().view, 'inside');
  const { parts } = craft.userData;
  tie.interior.doors(1, parts);
  assert.ok(parts.lid.rotation.x > 1);
  assert.ok(voyage.press('tie-throttle'));
  for (let i = 0; i < 300 && sorties.track(key).state === 'winding'; i += 1) tick();
  assert.equal(sorties.track(key).state, 'lifting');
  assert.equal(parts.lid.rotation.x, 0, 'the crown is sealed before lift');
  assert.ok(runTo('orbit', 'drop', false) > 0, 'it steadies into orbit with the owner in the cockpit');
  assert.equal(voyage.report().view, 'inside');
  const scope = voyage.scene().getObjectByName('tie-scanner');
  tick();
  const box = scope.children[0];
  const at = box.getWorldPosition(new THREE.Vector3()).project(camera);
  canvas.emit('mousemove', { clientX: (at.x + 1) * 400, clientY: (1 - at.y) * 300 });
  tick();
  assert.equal(voyage.report().cabin.pointing, 'tie-scanner');
  canvas.emit('click');
  assert.equal(voyage.report().view, 'outside');
  globalThis.window.emit('keydown', { code: 'KeyV', preventDefault() {} });
  assert.equal(voyage.report().view, 'inside');
  assert.ok(voyage.press('tie-nav'));
  assert.ok(runTo('docked', 'lift') > 20);
});

test('the TIE cockpit lining is sixteen plates a band, facing in, and every fitting has a plate of its own', () => {
  const plates = facets();
  assert.equal(plates.length, (LINING.rings.length - 1) * 2 * LINING.round);
  const middle = new THREE.Vector3(0, CY, 0);
  for (const p of plates) {
    assert.ok(p.normal.dot(middle.clone().sub(p.middle)) > 0, `plate ${p.k} faces in`);
    for (const c of p.corners) assert.ok(Math.abs(c.distanceTo(middle) - RI) < 1e-9);
  }
  const fittings = [...GLYPHS, ...CANISTERS, ...PANES, ...LAMPS, ...GAUGES, ...GAUGES.map((g) => g.studs), AMBER];
  const used = fittings.map(({ a, b }) => facetAt(a, b).k);
  assert.equal(new Set(used).size, used.length, `plates ${used.join(' ')}`);
  for (const { a, b } of fittings) {
    const p = facetAt(a, b);
    const want = new THREE.Vector3(...onBall(1, a, b)).sub(middle).normalize();
    assert.ok(p.middle.clone().sub(middle).normalize().dot(want) > Math.cos(0.2), `the plate at ${a.toFixed(2)}, ${b.toFixed(2)} is where it was asked for`);
  }
});

test('the TIE seat and floor fit inside the ball', () => {
  const [x, y, z] = HELM.eye;
  assert.ok(Math.hypot(x, y - CY, z) < RI - 0.4, 'the seated eye well inside');
  const [hx, hz] = COCKPIT.shapes[0].half;
  const chord = Math.sqrt(RI * RI - (FLOOR - CY) ** 2);
  assert.ok(Math.hypot(hx, hz) < chord, 'the floor plate within the ball at its height');
  assert.ok(FLOOR + tie.interior.plan.eye < CY + Math.sqrt(RI * RI - HATCH.hole * HATCH.hole), 'standing, the eye under the hatch well');
  assert.equal(COCKPIT.budget, BUDGET.cockpit + BUDGET.fittings);
});

test('the TIE pilot sits over the cockpit floor, 1.2 m up, and the feet cannot walk in under the seat', () => {
  const plan = tie.interior.plan;
  const { seat } = tie.interior.controls.find((control) => control.id === 'tie-seat');
  const [ex, ey, ez] = seat.eye;
  const under = standAt(plan, ex, ez, ey - 1.2, true);
  assert.ok(under, 'a floor of the plan lies under the seated eye');
  assert.equal(under.area, 'cockpit');
  assert.ok(Math.abs(ey - under.y - 1.2) < 1e-9, `the eye is 1.2 m over it (${(ey - under.y).toFixed(2)})`);
  const [plate, sat] = COCKPIT.shapes;
  assert.equal(sat.seat, true, 'the floor under the seat is marked as sat over');
  const chord = Math.sqrt(RI * RI - (FLOOR - CY) ** 2);
  assert.ok(Math.hypot(sat.half[0], Math.abs(sat.at[1]) + sat.half[1]) < chord, 'the floor under the seat within the ball at its height');
  // Nothing of it can be stood on but the gap round the eye, and that gap is cut off from the plate.
  const open = [];
  for (let x = sat.at[0] - sat.half[0]; x <= sat.at[0] + sat.half[0] + 1e-9; x += 0.01) {
    for (let z = sat.at[1] - sat.half[1]; z <= sat.at[1] + sat.half[1] + 1e-9; z += 0.01) if (standAt(plan, x, z, FLOOR, true)) open.push([x, z]);
  }
  assert.ok(open.length > 0 && open.every(([x, z]) => Math.hypot(x - ex, z - ez) < 0.1), `only the gap round the eye is open (${open.length} points)`);
  assert.ok(sat.at[1] + sat.half[1] < plate.at[1] - plate.half[1], 'it stops short of the plate the feet stand on');
  // Walked at from across the plate in strides of 5 cm: the feet stop at the plate's own aft edge.
  const standing = (x, z) => standAt(plan, x, z, FLOOR, true);
  for (const x of [-0.2, -0.1, 0, 0.1, 0.2]) {
    const feet = { x, y: FLOOR, z: plate.at[1] };
    for (let n = 0; n < 20; n += 1) {
      const step = walkStep(feet, 0, -0.05, standing, plan);
      if (!step) break;
      Object.assign(feet, { x: step.x, z: step.z });
    }
    assert.ok(feet.z >= plate.at[1] - plate.half[1] - 1e-6, `from x ${x} the feet stop at the plate's aft edge (z ${feet.z.toFixed(3)})`);
  }
});

///////////////
// The drawn ship against the plan, the way in open: every triangle the eye or the feet can meet, kept
// in a grid of half-metre cells. The room is the tube and the ball; outside it is the hull and the
// gantry, whose platform and stair are the porch's floor.
///////////////
const PLAN = tie.interior.plan;
const T = PLAN.threshold;
const NEAR = 0.1;                                   // the world's camera's near plane (world/main.js)
const CLEAR = NEAR + 0.05;                          // the least room left between the eye and a drawn face
function drawn(root) {
  root.updateMatrixWorld(true);
  const CELL = 0.5;
  const tris = [];
  const cells = new Map();
  const shown = (o) => { for (let a = o; a; a = a.parent) if (!a.visible) return false; return true; };
  const solid = (mat) => mat && mat.visible !== false && mat.blending !== THREE.AdditiveBlending && !(mat.transparent && mat.opacity < 0.3);
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const one = new THREE.Matrix4();
  const world = new THREE.Matrix4();
  root.traverse((o) => {
    if (!o.isMesh || !shown(o)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const { attributes: { position }, index } = o.geometry;
    const n = index ? index.count : position.count;
    const groups = o.geometry.groups.length ? o.geometry.groups : [{ start: 0, count: n, materialIndex: 0 }];
    for (let copy = 0; copy < (o.isInstancedMesh ? o.count : 1); copy += 1) {
      world.copy(o.matrixWorld);
      if (o.isInstancedMesh) { o.getMatrixAt(copy, one); world.multiply(one); }
      for (const group of groups) {
        const mat = mats[group.materialIndex ?? 0];
        if (!solid(mat)) continue;
        for (let t = group.start; t < Math.min(n, group.start + group.count); t += 3) {
          for (let c = 0; c < 3; c += 1) v[c].fromBufferAttribute(position, index ? index.getX(t + c) : t + c).applyMatrix4(world);
          const tri = { a: v[0].toArray(), b: v[1].toArray(), c: v[2].toArray(), side: mat.side, name: o.name || o.parent?.name || '' };
          const id = tris.push(tri) - 1;
          const lo = [0, 1, 2].map((d) => Math.floor(Math.min(tri.a[d], tri.b[d], tri.c[d]) / CELL));
          const hi = [0, 1, 2].map((d) => Math.floor(Math.max(tri.a[d], tri.b[d], tri.c[d]) / CELL));
          for (let i = lo[0]; i <= hi[0]; i += 1) for (let j = lo[1]; j <= hi[1]; j += 1) for (let k = lo[2]; k <= hi[2]; k += 1) {
            const key = `${i},${j},${k}`;
            if (!cells.has(key)) cells.set(key, []);
            cells.get(key).push(id);
          }
        }
      }
    }
  });
  const near = (lo, hi) => {
    const out = new Set();
    const a = lo.map((x) => Math.floor(x / CELL));
    const b = hi.map((x) => Math.floor(x / CELL));
    for (let i = a[0]; i <= b[0]; i += 1) for (let j = a[1]; j <= b[1]; j += 1) for (let k = a[2]; k <= b[2]; k += 1) for (const id of cells.get(`${i},${j},${k}`) ?? []) out.add(id);
    return [...out].map((id) => tris[id]);
  };
  return { near };
}
// The ship built and its way in opened: the room's scene and the hull's group, each as triangles.
function opened() {
  const m = kit(tie.accent, tie.paint);
  const hullGroup = new THREE.Group();
  const parts = tie.build(hullGroup, m);
  const scene = new THREE.Scene();
  const room = tie.interior.build(scene, m);
  tie.interior.doors(1, parts, room);
  return { room: drawn(scene), hull: drawn(hullGroup) };
}
const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
// Where the segment from o to o + d meets a triangle (0..1 along it), or null; `front` takes only
// faces drawn toward o.
function meet(o, d, tri, front) {
  const e1 = sub(tri.b, tri.a);
  const e2 = sub(tri.c, tri.a);
  const p = cross(d, e2);
  const det = dot(e1, p);
  if (Math.abs(det) < 1e-12) return null;
  if (front && ((tri.side === THREE.FrontSide && det < 0) || (tri.side === THREE.BackSide && det > 0))) return null;
  const s = sub(o, tri.a);
  const u = dot(s, p) / det;
  if (u < -1e-9 || u > 1 + 1e-9) return null;
  const q = cross(s, e1);
  const w = dot(d, q) / det;
  if (w < -1e-9 || u + w > 1 + 1e-9) return null;
  const t = dot(e2, q) / det;
  return t >= 0 && t <= 1 ? t : null;
}
function firstHit(tris, o, to, front = false) {
  const d = sub(to, o);
  let best = null;
  for (const tri of tris.near(o.map((x, i) => Math.min(x, to[i])), o.map((x, i) => Math.max(x, to[i])))) {
    const t = meet(o, d, tri, front);
    if (t !== null && (!best || t < best.t)) best = { t, tri };
  }
  return best;
}
// The nearest distance from p to a triangle (the closest point on it, after Ericson).
function gap(p, { a, b, c }) {
  const ab = sub(b, a);
  const ac = sub(c, a);
  const to = (q) => Math.hypot(...sub(p, q));
  const along = (o, e, k) => [o[0] + e[0] * k, o[1] + e[1] * k, o[2] + e[2] * k];
  const d1 = dot(ab, sub(p, a));
  const d2 = dot(ac, sub(p, a));
  if (d1 <= 0 && d2 <= 0) return to(a);
  const d3 = dot(ab, sub(p, b));
  const d4 = dot(ac, sub(p, b));
  if (d3 >= 0 && d4 <= d3) return to(b);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return to(along(a, ab, d1 / (d1 - d3)));
  const d5 = dot(ab, sub(p, c));
  const d6 = dot(ac, sub(p, c));
  if (d6 >= 0 && d5 <= d6) return to(c);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return to(along(a, ac, d2 / (d2 - d6)));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return to(along(b, sub(c, b), (d4 - d3) / (d4 - d3 + (d5 - d6))));
  return to(along(along(a, ab, vb / (va + vb + vc)), ac, vc / (va + vb + vc)));
}
const clearance = (tris, p, reach = 0.4) => Math.min(Infinity, ...tris.near(p.map((x) => x - reach), p.map((x) => x + reach)).map((tri) => gap(p, tri)));
globalThis.DBG = (tris, p, reach = 0.4) => tris.near(p.map((x) => x - reach), p.map((x) => x + reach)).map((tri) => [gap(p, tri), tri.name]).sort((a, b) => a[0] - b[0])[0];

// Past the doorway's plane, out on the platform: the porch's, not the room's.
const outside = (x, z) => doorwayOf(T.room, T.out + (T.turn ?? 0), x, z).out > 0;
// Where the feet may stand: in the room by the plan, doors open; on the porch by its floor, open,
// a step at a time and clear of its blocks, as world/cabin.js walks it.
const inRoom = (y) => (x, z) => (outside(x, z) ? null : standAt(PLAN, x, z, y, true));
const fenced = (x, z, y) => PLAN.porch.blocks.some((block) => y >= (block.low ?? -Infinity) && y <= (block.high ?? Infinity) && within(block, x, z));
const onPorch = (y) => (x, z) => {
  if (!outside(x, z)) return null;
  const at = PLAN.porch.floor(x, z, 1);
  return at === null || at === undefined || Math.abs(at - y) > PLAN.climb + 1e-6 || fenced(x, z, at) ? null : { y: at };
};
// The porch's walkable floor up the gantry, on a 10 cm grid: the platform, the stair and its head.
function porchPoints() {
  const { x: px, z0, z1 } = PLATFORM;
  const points = [];
  for (let i = Math.ceil(-px * 10); i <= Math.floor(px * 10); i += 1) for (let k = Math.ceil(z0 * 10); k <= Math.floor(z1 * 10); k += 1) points.push([i / 10, k / 10]);
  for (let i = Math.ceil(STAIR.foot * 10); i < Math.ceil(STAIR.head * 10); i += 1) for (let k = Math.ceil(STAIR.z0 * 10); k <= Math.floor(STAIR.z1 * 10); k += 1) points.push([i / 10, k / 10]);
  return points.filter(([x, z]) => outside(x, z) && PLAN.porch.floor(x, z, 1) > 0.05);   // the deck at the stair's foot is the hangar's
}
// The room's walkable floor on a 10 cm grid: every point of every shape the plan stands the feet on,
// doorway strip included, inside the doorway's plane. The floor under the seat is sat over, not
// walked (plan.js `seat: true`): the seat is what is drawn over it.
function roomPoints() {
  const points = [];
  for (const area of PLAN.areas) {
    for (const shape of area.shapes) {
      if (shape.seat) continue;
      const [cx, cz] = shape.at;
      const [hx, hz] = shape.half;
      for (let i = Math.ceil((cx - hx) * 10 - 1e-6); i <= Math.floor((cx + hx) * 10 + 1e-6); i += 1) {
        for (let k = Math.ceil((cz - hz) * 10 - 1e-6); k <= Math.floor((cz + hz) * 10 + 1e-6); k += 1) {
          const [x, z] = [i / 10, k / 10];
          const y = shape.floor ? shape.floor(x, z) : shape.y;
          const at = inRoom(y)(x, z);
          if (at && Math.abs(at.y - y) < 1e-9) points.push([area.id, x, y, z]);
        }
      }
    }
  }
  return points;
}

test('a ray down from half a metre over every walkable point of the TIE meets a drawn floor within 5 cm of its height', () => {
  const { room, hull } = opened();
  const missed = [];
  for (const [id, x, y, z] of roomPoints()) {
    const hit = firstHit(room, [x, y + 0.5, z], [x, y - 0.5, z], true);
    if (!hit || Math.abs(0.5 - hit.t) > 0.05) missed.push(`${id} [${x}, ${y.toFixed(2)}, ${z}]: ${hit ? `${hit.tri.name} at ${(y + 0.5 - hit.t).toFixed(3)}` : 'nothing'}`);
  }
  for (const [x, z] of porchPoints()) {
    const y = PLAN.porch.floor(x, z, 1);
    const hit = firstHit(hull, [x, y + 0.5, z], [x, y - 0.5, z], true);
    if (!hit || Math.abs(0.5 - hit.t) > 0.05) missed.push(`porch [${x}, ${y.toFixed(2)}, ${z}]: ${hit ? `${hit.tri.name} at ${(y + 0.5 - hit.t).toFixed(3)}` : 'nothing'}`);
  }
  assert.deepEqual(missed.slice(0, 80), [], `${missed.length} points`);
});

test('walking the TIE at every wall, rail and doorway jamb keeps the eye clear of what is drawn and never takes the eye or a knee through it', () => {
  const { room, hull } = opened();
  const starts = [];
  for (const shape of PLAN.areas.flatMap((area) => area.shapes).filter((entry) => !entry.seat)) {
    const [cx, cz] = shape.at;
    const [hx, hz] = shape.half;
    for (let x = cx - hx + 0.05; x <= cx + hx - 0.05 + 1e-9; x += 0.2) for (let z = cz - hz + 0.05; z <= cz + hz - 0.05 + 1e-9; z += 0.2) starts.push(['room', x, z, shape.y]);
  }
  for (const d of [...PLAN.doorways, { at: T.room, facing: Math.PI + T.out, span: [T.half * 2] }]) {
    const [ox, oz] = [-Math.sin(d.facing ?? 0), -Math.cos(d.facing ?? 0)];
    for (const along of [-0.8, -0.4, -0.1, 0.1, 0.4, 0.8]) for (const across of [-0.4, -0.2, 0, 0.2, 0.4]) {
      const [x, z] = [d.at[0] + ox * along + oz * across * d.span[0], d.at[2] + oz * along - ox * across * d.span[0]];
      starts.push([outside(x, z) ? 'porch' : 'room', x, z, d.at[1]]);
    }
  }
  for (const [x, z] of porchPoints()) if (Math.round(x * 10) % 3 === 0 && Math.round(z * 10) % 3 === 0) starts.push(['porch', x, z, PLAN.porch.floor(x, z, 1)]);
  const faults = [];
  for (const [where, sx, sz, sy] of starts) {
    const tris = where === 'room' ? room : hull;
    const stand = (where === 'room' ? inRoom : onPorch)(sy);
    const first = stand(sx, sz);
    if (!first) continue;
    for (let way = 0; way < 16; way += 1) {
      const [dx, dz] = [Math.sin((way / 16) * Math.PI * 2) * 0.06, Math.cos((way / 16) * Math.PI * 2) * 0.06];
      const feet = { x: sx, y: first.y, z: sz };
      for (let n = 0, stuck = 0; n < 160 && stuck < 2; n += 1) {
        const standing = (where === 'room' ? inRoom : onPorch)(feet.y);
        const step = walkStep(feet, dx, dz, standing, where === 'room' ? PLAN : null);
        if (!step || Math.hypot(step.x - feet.x, step.z - feet.z) < 1e-4) { stuck += 1; continue; }
        const crossed = firstHit(tris, [feet.x, feet.y + PLAN.eye, feet.z], [step.x, step.y + PLAN.eye, step.z])
          ?? firstHit(tris, [feet.x, Math.max(feet.y, step.y) + 0.5, feet.z], [step.x, Math.max(feet.y, step.y) + 0.5, step.z]);
        if (crossed) { faults.push(`${where}: through ${crossed.tri.name} at [${step.x.toFixed(2)}, ${step.y.toFixed(2)}, ${step.z.toFixed(2)}]`); break; }
        Object.assign(feet, { x: step.x, y: step.y, z: step.z });
      }
      const eye = [feet.x, feet.y + PLAN.eye, feet.z];
      const clear = clearance(tris, eye);
      if (clear < CLEAR) faults.push(`${where}: eye ${clear.toFixed(3)} m from ${globalThis.DBG(tris, eye)[1]} at [${eye.map((v) => v.toFixed(2)).join(', ')}]`);
    }
  }
  assert.deepEqual([...new Set(faults)].slice(0, 30), [], `${new Set(faults).size} faults`);
});

test('the TIE ladder down ends in the pilot\'s seat, and getting up from it is the climb back up', () => {
  const down = tie.interior.controls.find((control) => control.id === 'tie-ladder-down');
  const seat = tie.interior.controls.find((control) => control.id === 'tie-seat');
  assert.equal(down.to.sit, seat.seat);
  assert.equal(seat.seat.up.at, tie.interior.controls.find((control) => control.id === 'tie-ladder-up').to.at);
});
