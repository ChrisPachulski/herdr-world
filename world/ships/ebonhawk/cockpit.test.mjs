// The cockpit part's own tests: the forward corridor, the communications room and the cockpit are
// walked; the seats sit where the plan puts them; the glazed band is all window; the levers, the
// galaxy map and the sessions display work; the zones keep to their budgets and their lamps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { walkedRoom } from './walkcheck.mjs';
import { standAt } from '../../floorplan.js';

// The panels and displays are drawn on canvases. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { default: ebonhawk } = await import('../ebonhawk.js');
const plan = await import('./plan.js');
const cockpit = await import('./cockpit.js');

const built = () => {
  const scene = new THREE.Scene();
  const parts = ebonhawk.interior.build(scene, kit(ebonhawk.accent, ebonhawk.paint));
  scene.updateMatrixWorld(true);
  return { scene, parts };
};
const control = (id) => ebonhawk.interior.controls.find((c) => c.id === id);
const { LAYOUT, HELM } = plan;

test('the controls keep their ids and each names a part built in the cockpit', () => {
  const { scene } = built();
  const zone = scene.getObjectByName('zone:cockpit');
  for (const id of ['cockpit-pilot', 'cockpit-copilot', 'cockpit-hyperdrive', 'cockpit-navmap', 'cockpit-display']) {
    const found = control(id);
    assert.ok(found, `no control ${id}`);
    assert.ok(zone.getObjectByName(found.part), `${id} names ${found.part}, not built in the cockpit`);
  }
  assert.equal(control('cockpit-pilot').act, 'sit');
  assert.equal(control('cockpit-pilot').seat.helm, true);
  assert.equal(control('cockpit-hyperdrive').act, 'depart');
  assert.equal(control('cockpit-navmap').act, 'home');
  assert.equal(control('cockpit-display').act, 'sessions');
});

test('both front seats are where the plan puts them, their eyes 1.2 m over the cockpit floor and looking out through the front glass', () => {
  const { scene } = built();
  const room = ebonhawk.interior.plan;
  for (const [id, at, name] of [['cockpit-pilot', LAYOUT.pilot, 'ebonhawk-seat-pilot'], ['cockpit-copilot', LAYOUT.copilot, 'ebonhawk-seat-copilot']]) {
    const { eye, look, stand } = control(id).seat;
    assert.ok(Math.hypot(eye[0] - at[0], eye[2] - at[1]) < 1e-6, `${id} eye at ${eye}`);
    const floor = standAt(room, eye[0], eye[2], 0, true);
    assert.equal(floor?.area, 'cockpit', `${id} eye over ${floor?.area}`);
    assert.ok(Math.abs(eye[1] - floor.y - 1.2) < 0.01, `${id} eye ${eye[1]} over a floor at ${floor.y}`);
    assert.ok(look[2] > LAYOUT.cockpit.z[1], `${id} looks at z ${look[2]}`);
    assert.equal(standAt(room, stand[0], stand[2], 0, true)?.area, 'cockpit', `${id} stands up off the floor`);
    const seat = scene.getObjectByName(name).getWorldPosition(new THREE.Vector3());
    assert.ok(Math.hypot(seat.x - at[0], seat.z - at[1]) < 0.01, `${name} at ${seat.x}, ${seat.z}`);
  }
  assert.deepEqual(control('cockpit-pilot').seat.eye, HELM.eye);
});

test('the glazed band is open glass marked as window, from the sill to the header, across the front and down both sides', () => {
  const { scene } = built();
  const zone = scene.getObjectByName('zone:cockpit');
  const panes = [];
  zone.traverse((o) => { if (o.isMesh && o.userData.outside === 'window') panes.push(o); });
  assert.ok(panes.length >= 5, `${panes.length} windows`);
  const { sill, header, side } = LAYOUT.cockpit.glass;
  const box = new THREE.Box3();
  for (const pane of panes) {
    box.setFromObject(pane);
    assert.ok(box.min.y >= sill - 0.01 && box.max.y <= header + 0.01, `${pane.name} runs ${box.min.y} to ${box.max.y}`);
  }
  const ray = new THREE.Raycaster();
  const look = (from, dir) => {
    ray.set(new THREE.Vector3(...from), new THREE.Vector3(...dir).normalize());
    return ray.intersectObject(zone, true).find((h) => h.object.visible && h.object.material.visible !== false)?.object ?? null;
  };
  const mid = (sill + header) / 2;
  const high = sill + 0.75 * (header - sill);         // through the long centre pane, over the transom
  assert.equal(look([0.45, high, 10.0], [0, 0, 1])?.userData.outside, 'window', 'straight ahead from between the seats');
  for (const s of [1, -1]) {
    assert.equal(look([0, mid + 0.1, (side[0] + side[1]) / 2], [s, 0, 0])?.userData.outside, 'window', `out to ${s > 0 ? 'port' : 'starboard'}`);
    assert.equal(look([s * 1.2, mid, 10.3], [s, 0, 1])?.userData.outside, 'window', `out through the ${s > 0 ? 'port' : 'starboard'} corner`);
  }
});

test('the hyperdrive levers give a quarter of their throw when pushed, go to the stop in the jump, and ease back home after', () => {
  const { parts } = built();
  const own = parts.cockpit;
  let t = 0;
  const run = (seconds, drive) => {
    for (const end = t + seconds; t < end; t += 1 / 30) ebonhawk.idle(t, {}, {}, parts, drive);
  };
  run(0.2, { phase: 'docked' });
  const rest = own.levers.rotation.x;
  control('cockpit-hyperdrive').move(1, parts);
  const given = own.levers.rotation.x;
  assert.ok(given > rest + 0.1, `pushed to ${given} from ${rest}`);
  run(1.5, { phase: 'jump', flight: 1 });
  assert.ok(own.levers.rotation.x > given + 0.4, `thrown to ${own.levers.rotation.x}`);
  run(8, { phase: 'docked' });
  assert.ok(Math.abs(own.levers.rotation.x - rest) < 0.02, `back to ${own.levers.rotation.x}, not ${rest}`);
});

test('the galaxy map shows the course home once plotted, and clears it again after a while', () => {
  const { parts } = built();
  const own = parts.cockpit;
  let t = 0;
  const run = (seconds) => {
    for (const end = t + seconds; t < end; t += 1 / 30) ebonhawk.idle(t, {}, {}, parts, { phase: 'docked' });
  };
  run(0.2);
  assert.equal(own.galaxy.shown, 'away');
  control('cockpit-navmap').move(1, parts, { count: 1 });
  run(0.2);
  assert.equal(own.galaxy.shown, 'home');
  run(10);
  assert.equal(own.galaxy.shown, 'away');
});

test('the sessions display is painted again when the sessions change, and the windows are put away from the main hold', () => {
  const { parts } = built();
  const own = parts.cockpit;
  ebonhawk.idle(0, {}, {}, parts, { phase: 'docked', sessions: [] });
  const first = own.sessions.shown;
  ebonhawk.idle(0.1, {}, {}, parts, { phase: 'docked', sessions: [{ name: 'alpha', status: 'working' }] });
  assert.notEqual(own.sessions.shown, first);
  assert.ok(own.panes.every((pane) => pane.visible));
  ebonhawk.idle(0.2, {}, {}, parts, { phase: 'docked', feet: { x: 0, y: 0, z: 0 } });
  assert.ok(own.panes.every((pane) => !pane.visible) && own.shades.every((shade) => shade.visible));
  ebonhawk.idle(0.3, {}, {}, parts, { phase: 'docked', feet: { x: 0, y: 0, z: 9 } });
  assert.ok(own.panes.every((pane) => pane.visible) && own.shades.every((shade) => !shade.visible));
});

test('every zone of the cockpit part keeps to its budget and its lamps', () => {
  const { scene } = built();
  const count = (root) => {
    let n = 0;
    root.traverse((o) => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
    return n;
  };
  const lamps = (root) => {
    let n = 0;
    root.traverse((o) => { if (o.isPointLight) n += 1; });
    return n;
  };
  const zones = {};
  for (const area of plan.AREAS.cockpit) {
    zones[area.zone] ??= { budget: 0, lights: 0 };
    zones[area.zone].budget += area.budget;
    zones[area.zone].lights += area.lights;
  }
  let all = 0;
  for (const [name, { budget, lights }] of Object.entries(zones)) {
    const zone = scene.getObjectByName(`zone:${name}`);
    assert.ok(count(zone) <= budget, `${name} has ${count(zone)} triangles, over ${budget}`);
    assert.ok(lamps(zone) <= lights, `${name} has ${lamps(zone)} lamps, over ${lights}`);
    all += count(zone);
  }
  assert.ok(all <= plan.BUDGET.cockpit, `the cockpit part has ${all} triangles, over ${plan.BUDGET.cockpit}`);
});

test('the comms room keeps the feet off its desks and its seat', () => {
  const comms = cockpit.AREAS.find((area) => area.id === 'comms');
  const room = ebonhawk.interior.plan;
  for (const block of comms.blocks) {
    const [x, z] = block.at;
    assert.notEqual(standAt(room, x, z, 0, true)?.area, 'comms', `the feet can stand at ${x}, ${z}`);
  }
});

// The walks from these rooms run on out through their doorways into the main hold; a face crossed
// there is the hold's to answer for. A crossing counts here when it is of a face this part builds,
// or when it happens on the floor of one of these rooms.
const OURS = ['corridor', 'comms', 'cockpit'];
const ownFace = /through ebonhawk-(corridor|comms|cockpit|seat|levers|navmap|display|window)/;
function ours(line) {
  if (ownFace.test(line)) return true;
  const [, x, z] = line.match(/ at \[(-?[\d.]+), (-?[\d.]+)\]/) ?? [];
  return x !== undefined && OURS.includes(standAt(ebonhawk.interior.plan, Number(x), Number(z), 0, true)?.area);
}

test('the corridor, the comms room and the cockpit are walked: a drawn floor under every step, the eye clear of every face, no walk through one', () => {
  const got = walkedRoom(OURS, { most: Infinity });
  assert.ok(got.points > 0, `only ${got.points} points walked`);
  assert.deepEqual(got.floors, []);
  assert.deepEqual(got.eyes, []);
  assert.deepEqual(got.crossed.filter(ours), []);
});
