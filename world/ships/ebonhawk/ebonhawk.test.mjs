// The Ebon Hawk's own tests, for what the core files hold (plan.js, ramp.js, flight.js, hull.js's
// lines and the entry file): the floor plan's joins through every doorway, the way up the ramp from
// the porch and on into the ramp passage, how the rooms line up with the hull and sit inside its
// lines, the helm, the controls, the ramp's swing and the landing jets. Each part's rooms are
// tested in its own <part>.test.mjs, with walkedRoom() from walkcheck.mjs for a drawn floor and
// clear air wherever the feet may go.
import test from 'node:test';
import assert from 'node:assert/strict';
import { missedJoins } from '../testkit.mjs';
import { walkStep, within, standAt, floorsAt } from '../../floorplan.js';

// The panels and displays are drawn on canvases. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { default: ebonhawk } = await import('../ebonhawk.js');
const hull = await import('./hull.js');
const plan = await import('./plan.js');
const flight = await import('./flight.js');

const PLAN = ebonhawk.interior.plan;
const near = (a, b, tolerance) => a.every((v, i) => Math.abs(v - b[i]) <= tolerance);
const P = Math.PI;

test('a stride crosses every doorway on the deck, both ways', () => {
  const joins = [];
  for (const doorway of Object.values(plan.DOORWAYS).flat()) {
    if (doorway.at[1] !== 0) continue;                  // the turret's hatch, reached by its ladder
    const [x, , z] = doorway.at;
    const look = [-Math.sin(doorway.facing), -Math.cos(doorway.facing)];
    const reach = 0.7;
    joins.push([doorway.id, PLAN, 0, [x - look[0] * reach, z - look[1] * reach], [x + look[0] * reach, z + look[1] * reach]]);
  }
  assert.ok(joins.length >= 14, `${joins.length} doorways`);
  assert.deepEqual(missedJoins(joins), []);
});

test('every doorway joins the two areas it says, one either side', () => {
  for (const doorway of Object.values(plan.DOORWAYS).flat()) {
    if (doorway.at[1] !== 0) continue;
    const [x, , z] = doorway.at;
    const look = [-Math.sin(doorway.facing), -Math.cos(doorway.facing)];
    const sides = [-0.7, 0.7].map((k) => floorsAt(PLAN, x + look[0] * k, z + look[1] * k, true).map((floor) => floor.area.id));
    const [a, b] = doorway.between;
    assert.ok((sides[0].includes(a) && sides[1].includes(b)) || (sides[0].includes(b) && sides[1].includes(a)), `${doorway.id}: ${sides.map((s) => s.join(',')).join(' | ')} for ${a} | ${b}`);
  }
});

test('the ramp passage is walked from the doorway to its head in short strides, each no more than a step', () => {
  const { ramp } = plan.LAYOUT;
  const joins = [];
  const from = ramp.door - 0.05;
  const to = ramp.hinge - 0.4;
  const strides = Math.ceil((from - to) / 0.12);
  let level = plan.THRESHOLD.room[1];
  for (let i = 0; i < strides; i += 1) {
    const z0 = from + ((to - from) * i) / strides;
    const z1 = from + ((to - from) * (i + 1)) / strides;
    joins.push([`the ramp at z ${z0.toFixed(2)}`, PLAN, level, [ramp.x, z0], [ramp.x, z1]]);
    level = standAt(PLAN, ramp.x, z1, level).y;
  }
  assert.deepEqual(missedJoins(joins), []);
  assert.equal(level, 0);
});

// A walk on the porch, as the cabin walks it: the floor there told how far open the ramp is, a step
// at a time, clear of every block.
function porchWalk(from, to, open, strides = 400) {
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

test("from where boarding stands the owner, the lowered ramp is walked up to the doorway, onto the room's ramp", () => {
  const { stand } = PLAN.porch;
  const sill = plan.THRESHOLD.ship;
  const feet = porchWalk(stand, [sill[0], 0, sill[2] - 0.01], 1);
  assert.ok(Math.hypot(feet.x - sill[0], feet.z - sill[2] + 0.01) < 0.02, `the feet stop at ${feet.x.toFixed(2)}, ${feet.z.toFixed(2)}`);
  assert.ok(Math.abs(feet.y - plan.TREAD(feet.z)) < 1e-9);
  const inside = plan.toRoom([feet.x, feet.y, feet.z]);
  const floor = standAt(PLAN, inside[0], inside[2], inside[1], true);
  assert.equal(floor?.area, 'ramp');
  assert.ok(Math.abs(floor.y - inside[1]) < 0.01);
  // Shut, the feet stop short of the plate lying level across the way.
  const shut = porchWalk(stand, [sill[0], 0, sill[2] - 0.01], 0);
  assert.ok(shut.z > plan.HINGE[2] + plan.RAMP_LONG, `shut, the feet get to z ${shut.z.toFixed(2)}`);
  // The way up comes round the bow from the aisle.
  const [from, to] = PLAN.porch.via;
  const round = porchWalk(from, to, 0);
  assert.ok(Math.hypot(round.x - to[0], round.z - to[2]) < 0.02, `from the aisle the feet stop at ${round.x.toFixed(2)}, ${round.z.toFixed(2)}`);
  const up = porchWalk(to, stand, 0);
  assert.ok(Math.hypot(up.x - stand[0], up.z - stand[2]) < 0.02, `on to the stand the feet stop at ${up.x.toFixed(2)}, ${up.z.toFixed(2)}`);
});

test('the porch has the tread once the ramp is down, nothing under its sweep while it moves or lies shut, and the deck elsewhere', () => {
  const { porch } = PLAN;
  const x = plan.HINGE[0];
  for (const open of [0, 0.1, 0.5, 0.9]) for (const z of [0.7, 1.5, 3.0, 3.8]) assert.equal(porch.floor(x, z, open), null);
  for (const z of [0.7, 1.5, 3.0]) assert.ok(Math.abs(porch.floor(x, z, 1) - plan.TREAD(z)) < 1e-9);
  assert.equal(porch.floor(x, plan.FOOT + 0.2, 1), 0);
  assert.equal(porch.floor(x + 3, 1.0, 0.5), 0);
  assert.equal(porch.floor(x, 5.0, 0), 0);
  assert.ok(plan.TREAD(plan.FOOT) > 0 && plan.TREAD(plan.FOOT) < PLAN.climb / 2, `the tread is ${plan.TREAD(plan.FOOT).toFixed(2)} up at its foot, a short step off the deck`);
});

test('a point of the hull maps into the room and back, the deck inside to y = 0', () => {
  for (const p of [[0, plan.DECK, 0], [-5, 0.46, 3.1], [6.7, 4.0, 1.35], plan.SEAT.eye]) {
    assert.ok(near(plan.toShip(plan.toRoom(p)), p, 1e-9));
  }
  assert.ok(near(plan.toRoom([1, plan.DECK, 2]), [1, 0, 2], 1e-9));
  assert.ok(near(plan.toRoom(plan.THRESHOLD.ship), plan.THRESHOLD.room, 1e-9));
  assert.ok(Math.abs(plan.THRESHOLD.ship[1] - plan.TREAD(plan.THRESHOLD.ship[2])) < 1e-9);
});

test('every floor of the plan lies inside the hull\'s lines, under its top and over its belly', () => {
  const { disc, body, pods, block, spine, engines } = plan.FORM;
  // The hull's top over [x, z], in the hull: what covers a point of the deck.
  const inHull = (x, z) => {
    const r = Math.hypot(x - disc.at[0], z - disc.at[1]);
    if (z <= disc.at[1] && r <= disc.r - 0.3) return true;
    if (Math.abs(x) <= body.half && z >= body.z[0] && z <= body.z[1]) return true;
    if (Math.abs(x) >= pods.x[0] - 0.01 && Math.abs(x) <= pods.x[1] - 0.2 && z >= pods.z[0] && z <= pods.z[1] - 0.2) return true;
    if (Math.abs(x) <= block.half - 0.1 && z >= body.z[1] && z <= block.z[1] - 0.1) return true;
    if (Math.abs(x) <= spine.half && z >= spine.z[0] && z <= spine.z[1]) return true;
    return Math.abs(Math.abs(x) - engines.x) <= engines.box.half && z >= engines.box.z[0] && z <= engines.box.z[1];
  };
  const out = [];
  for (const area of PLAN.areas) {
    if (area.id === 'ramp') continue;                   // its tread runs out down the lowered ramp
    for (let i = -110; i <= 110; i += 2) for (let j = -125; j <= 125; j += 2) {
      const [x, z] = [i / 10, j / 10];
      const stood = standAt(PLAN, x, z, area.id === 'turret' ? plan.LAYOUT.turret.floor : 0, true);
      if (stood?.area === area.id && !inHull(x, z)) out.push(`${area.id} [${x}, ${z}]`);
    }
  }
  assert.deepEqual(out.slice(0, 10), [], `${out.length} floor points outside the hull`);
});

test("the helm's eye is the pilot's in the hull, inside the cockpit, at a seated height over its floor", () => {
  const { cockpit, pilot } = plan.LAYOUT;
  assert.ok(near(plan.HELM.eye, plan.toRoom(plan.SEAT.eye), 1e-9));
  const [x, y, z] = plan.HELM.eye;
  assert.ok(x > cockpit.x[0] && x < cockpit.x[1] && z > cockpit.z[0] && z < cockpit.z[1]);
  assert.ok(near([x, z], pilot, 1e-9));
  const under = standAt(PLAN, x, z, 0, true);
  assert.equal(under?.area, 'cockpit');
  assert.ok(y - under.y >= 1.1 && y - under.y <= 1.3, `the eye is ${(y - under.y).toFixed(2)} m up`);
  assert.ok(standAt(PLAN, plan.HELM.stand[0], plan.HELM.stand[2], 0, true));
  assert.deepEqual(ebonhawk.seat.eye, plan.HELM.eye);
  // From the seat the long centre pane is ahead, between the glazing band's sill and header.
  const { glass } = cockpit;
  assert.ok(y > glass.sill && y < glass.header);
});

test('every control names a part the room builds, the ladder carries the owner to the turret and back, and the ship has a helm, a way to depart and one home', () => {
  const scene = new THREE.Scene();
  ebonhawk.interior.build(scene, kit(ebonhawk.accent, ebonhawk.paint));
  for (const control of ebonhawk.interior.controls) assert.ok(scene.getObjectByName(control.part), `${control.id} names ${control.part}`);
  const acts = ebonhawk.interior.controls.map((control) => control.act);
  for (const act of ['depart', 'home', 'sit', 'go']) assert.ok(acts.includes(act), act);
  assert.ok(ebonhawk.interior.controls.some((control) => control.seat?.helm));
  for (const control of ebonhawk.interior.controls.filter((entry) => entry.act === 'go')) {
    const [x, y, z] = control.to.at;
    assert.ok(standAt(PLAN, x, z, y, true), `${control.id} goes to a floor`);
  }
  const up = ebonhawk.interior.controls.find((control) => control.id === 'aft-ladder-up');
  assert.equal(standAt(PLAN, up.to.at[0], up.to.at[2], up.to.at[1], true)?.area, 'turret');
  let windows = 0;
  scene.traverse((child) => {
    if (child.isMesh && child.userData.outside === 'window') windows += 1;
  });
  assert.ok(windows > 0);
  // Each part's areas, all in the budget.
  assert.deepEqual(Object.keys(plan.AREAS).sort(), ['aft', 'cockpit', 'hold', 'quarters']);
  for (const [name, areas] of Object.entries(plan.AREAS)) assert.ok(areas.reduce((sum, area) => sum + area.budget, 0) <= plan.BUDGET[name], name);
});

test('the ramp swings down until its foot rests on the deck, the slot lights up, and the engines idle down as it opens', () => {
  const g = new THREE.Group();
  const parts = hull.build(g, kit(ebonhawk.accent, ebonhawk.paint));
  ebonhawk.interior.doors(1, parts);
  g.updateMatrixWorld(true);
  const foot = new THREE.Vector3(0, -plan.PLATE, plan.RAMP_LONG).applyMatrix4(parts.ramp.matrixWorld);
  assert.ok(Math.abs(foot.y) < 0.005 && Math.abs(foot.z - plan.FOOT) < 0.005, `the foot is at y ${foot.y.toFixed(2)}, z ${foot.z.toFixed(2)}`);
  assert.ok(parts.spill.visible && parts.strips.every((strip) => strip.visible));
  assert.ok(parts.glows.every((halo) => Math.abs(halo.material.opacity - halo.userData.rest * 0.15) < 1e-9));
  ebonhawk.interior.doors(0, parts);
  assert.equal(parts.ramp.rotation.x, 0);
  assert.ok(!parts.spill.visible);
  // Shut, the plate lies level under the starboard tube housing, its underside clear of the deck
  // by more than the owner's eye is not: nobody walks under it (the porch has no floor there).
  g.updateMatrixWorld(true);
  const shut = new THREE.Box3().setFromObject(parts.ramp);
  assert.ok(shut.min.y > plan.DECK - 0.1 && shut.max.y < plan.FORM.housings.y[0], `shut, it is from y ${shut.min.y.toFixed(2)} to ${shut.max.y.toFixed(2)}`);
  ebonhawk.idle(0, parts, {}, null, { ajar: 1, flight: 1 });
  assert.ok(parts.glows.every((halo) => Math.abs(halo.material.opacity - halo.userData.rest) < 1e-9));
});

test('the landing jets fire under the belly while the ship lifts and settles, and are out at rest, in the jump and in orbit; the landing lamps go out aloft', () => {
  const g = new THREE.Group();
  const parts = hull.build(g, kit(ebonhawk.accent, ebonhawk.paint));
  assert.ok(!parts.jets.visible);
  for (const [phase, flying, outside, lit] of [['docked', 0, 'hangar', false], ['lift', 0.3, 'hangar', true], ['jump', 1, 'hangar', false], ['orbit', 1, 'orbit', false], ['land', 0.4, 'hangar', true]]) {
    ebonhawk.idle(1, parts, {}, null, { phase, flight: flying, outside });
    assert.equal(parts.jets.visible, lit, phase);
  }
  ebonhawk.idle(1, parts, {}, null, { phase: 'orbit', flight: 1, outside: 'orbit' });
  assert.ok(parts.lamps.every((lamp) => !lamp.visible));
  const emitters = g.children.filter((child) => child.geometry?.type === 'CircleGeometry' && child.rotation.x === P / 2 && child.material.isMeshBasicMaterial);
  assert.equal(emitters.length, parts.lamps.length);
  assert.ok(emitters.every((lens) => !lens.visible));
  ebonhawk.idle(1, parts, {}, null, { phase: 'docked', flight: 0 });
  assert.ok(parts.lamps.every((lamp) => lamp.visible));
  assert.ok(emitters.every((lens) => lens.visible && lens.material.opacity === 1));
  // Each jet hangs from the belly, above the deck the ship stands on.
  g.updateMatrixWorld(true);
  parts.jets.visible = true;
  const box = new THREE.Box3().setFromObject(parts.jets);
  assert.ok(box.min.y > 0, `the jets reach down to ${box.min.y.toFixed(2)}`);
  for (const [x, z] of flight.JETS) assert.ok(flight.bellyAt(x, z) >= 0.8, `[${x}, ${z}]`);
});

test('an exterior sortie lights separate plumes only on lift and landing', () => {
  const craft = new THREE.Group();
  const parts = hull.build(craft, kit(ebonhawk.accent, ebonhawk.paint));
  const sortie = ebonhawk.interior.flight;
  assert.equal(typeof sortie.hangar, 'function');
  for (const [state, jets] of [['lifting', true], ['outbound', false], ['landing', true], ['docked', false]]) {
    sortie.hangar(parts, 0.5, { state, progress: 0.4 });
    assert.equal(parts.jets.visible, jets, state);
    if (!jets) assert.equal(parts.lamps.every((lamp) => lamp.visible), state === 'docked', state);
  }
  assert.equal(parts.jets.children.length, flight.JETS.length);
});

test('the turret canopy requests a live picture only near or above the hatch', () => {
  const scene = new THREE.Scene();
  const parts = ebonhawk.interior.build(scene, kit(ebonhawk.accent, ebonhawk.paint));
  const pane = scene.getObjectByName('ebonhawk-turret-canopy');
  assert.ok(pane.userData.tightWindow);
  ebonhawk.idle(0, {}, {}, parts, { feet: { x: 0, y: 0, z: -2.5 }, phase: 'docked' });
  assert.equal(pane.visible, false);
  ebonhawk.idle(1, {}, {}, parts, { feet: { x: 0, y: plan.LAYOUT.turret.floor, z: -5.45 }, phase: 'docked' });
  assert.equal(pane.visible, true);
});

test('the window jump includes a separate outbound chase shot and borrows the hull without its gear', () => {
  const craft = new THREE.Group();
  const body = new THREE.Group();
  hull.build(body, kit(ebonhawk.accent, ebonhawk.paint));
  craft.add(body);
  craft.userData.hull = body;
  const camera = new THREE.PerspectiveCamera();
  const window = new THREE.PerspectiveCamera();
  const { chase, create } = ebonhawk.interior.flight;
  assert.equal(chase, true);
  const effect = create({ craft });
  const copy = effect.scene.getObjectByName('ebonhawk-jump-hull');
  const point = effect.scene.getObjectByName('ebonhawk-jump-flare');
  const streak = effect.scene.getObjectByName('ebonhawk-jump-streak');
  assert.ok(copy && point && streak);
  const gear = (parent) => {
    const legs = [];
    parent.traverse((object) => { if (object.userData.gear) legs.push(object); });
    return legs;
  };
  assert.equal(gear(copy).length, 0);
  assert.equal(gear(body).length, 5);
  assert.equal(effect.exterior(0, camera), false);
  assert.equal(effect.exterior(0.16, camera), true);
  effect.frame(0.16, camera);
  assert.ok(copy.visible && !point.visible);
  effect.frame(0.16, window);
  assert.ok(!copy.visible && !point.visible);
  effect.frame(0.32, camera);
  assert.ok(!copy.visible && point.visible && streak.visible);
  assert.equal(point.material.opacity, 1);
  assert.ok(streak.scale.x > streak.scale.y * 20);
  assert.equal(effect.exterior(0.7, camera), false);
  effect.frame(0.7, window);
  assert.ok(!point.visible);
  effect.dispose();
  assert.equal(body.parent, craft);
});

test('the gunner seat centers the reticle above the bow', () => {
  const scene = new THREE.Scene();
  ebonhawk.interior.build(scene, kit(ebonhawk.accent, ebonhawk.paint));
  const { seat } = ebonhawk.interior.controls.find(({ id }) => id === 'aft-gunner');
  const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 150);
  camera.position.set(...seat.eye);
  camera.lookAt(...seat.look);
  camera.updateMatrixWorld(true);
  const mark = scene.getObjectByName('ebonhawk-turret-crosshair');
  const screen = mark.getWorldPosition(new THREE.Vector3()).project(camera);
  assert.ok(Math.abs(screen.x) < 0.02 && Math.abs(screen.y) < 0.02);
  const hullView = new THREE.Group();
  hull.build(hullView, kit(ebonhawk.accent, ebonhawk.paint));
  hullView.updateMatrixWorld(true);
  const shell = [];
  hullView.traverse((object) => { if (object.isMesh) shell.push(object); });
  const aim = camera.getWorldDirection(new THREE.Vector3());
  const ray = new THREE.Raycaster(new THREE.Vector3(...plan.toShip(seat.eye)), aim, 1.25, 24);
  assert.equal(ray.intersectObjects(shell, false).length, 0, 'neither the pod nor the cockpit roof crosses the reticle');
});

test('the list of sessions stays up from the hold to the cockpit, and goes at the doors to the dorms, the med bay and the after rooms', () => {
  const { at, reach } = ebonhawk.interior.monitor;
  const off = ([x, z]) => Math.hypot(x - at[0], z - at[2]);
  const { hold, table, dorms, medbay, aft } = plan.LAYOUT;
  const round = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [hold.at[0] + 2.55 * Math.sin((k * P) / 4), hold.at[1] + 2.55 * Math.cos((k * P) / 4)]);
  for (const spot of [...round, table.at, [0, 7.5], [plan.HELM.stand[0], plan.HELM.stand[2]]]) assert.ok(off(spot) <= reach, `[${spot}] is ${off(spot).toFixed(2)} out`);
  for (const door of [dorms.port.door, dorms.stbd.door, medbay.door, [0, 0, aft.z[0]]]) assert.ok(off([door[0], door[2]]) > reach, `the door at [${door}] is within reach`);
});
