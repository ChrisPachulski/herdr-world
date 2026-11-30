// The hold part's own tests (design.md section 6, hold.js): the ramp passage, the main hold, the
// arms and the storage compartment. The holo table blooms from the galaxy into the space's system;
// the ramp panel's lamp follows the ramp and the door across the slot opens with it; the room's
// fittings stand where the plan puts them; each area keeps to its budget; and every area can be
// walked with a floor underfoot, the eye clear of every face, and no walk through one.
import test from 'node:test';
import assert from 'node:assert/strict';

// The panels and displays are drawn on canvases. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { default: ebonhawk } = await import('../ebonhawk.js');
const hold = await import('./hold.js');
const plan = await import('./plan.js');
const { walkedRoom } = await import('./walkcheck.mjs');

function holdRoom() {
  const scene = new THREE.Scene();
  const own = ebonhawk.interior.build(scene, kit(ebonhawk.accent, ebonhawk.paint)).hold;
  const zone = scene.children.find((child) => child.userData.zone === 'hold');
  const control = (id) => hold.controls.find((entry) => entry.id === id);
  const run = (from, to, drive) => {
    for (let t = from; t <= to + 1e-9; t += 0.05) hold.idle(t, own, drive);
  };
  return { own, zone, control, run };
}
const SESSIONS = [
  { key: 'a', name: 'alpha', status: 'working', ctx: 10 },
  { key: 'b', name: 'beta', status: 'blocked', ctx: null },
  { key: 'c', name: 'gamma', status: 'done', ctx: 40 },
];

// Every triangle of the zone's meshes, in the room, with the mesh's name.
function triangles(zone) {
  zone.updateMatrixWorld(true);
  const out = [];
  zone.traverse((o) => {
    if (!o.isMesh || o.material.visible === false) return;
    const { position } = o.geometry.attributes;
    const index = o.geometry.index;
    const n = index ? index.count : position.count;
    for (let i = 0; i < n; i += 3) {
      const p = [0, 1, 2].map((j) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i + j) : i + j).applyMatrix4(o.matrixWorld));
      out.push({ p, name: o.name });
    }
  });
  return out;
}
const middle = (t) => t.p.reduce((sum, v) => sum.add(v), new THREE.Vector3()).divideScalar(3);

test("the holo table blooms from the galaxy into the space's system: the planet, a moon for each other session, a waiting one pulsing red", () => {
  const { own, control, run } = holdRoom();
  const holo = control('hold-holo');
  assert.equal(holo.act, 'sessions');
  assert.equal(holo.part, 'ebonhawk-holo');
  const drive = { sessions: SESSIONS, feet: { x: 2, y: 0, z: -1.7 } };
  run(0, 0.5, drive);
  assert.ok(!own.holo.map.visible && !own.holo.system.visible && !own.holo.cone.visible, 'off, the table stands bare');
  holo.move(1, own, { on: true, count: 1 });
  run(0.55, 2.4, drive);
  assert.equal(own.view.at, 1);
  assert.ok(!own.holo.map.visible && own.holo.system.visible, 'on, the system shows');
  assert.equal(own.holo.bodies.length, SESSIONS.length);
  assert.equal(own.holo.bodies.filter((body) => body.ring).length, SESSIONS.length - 1);
  const waiting = own.holo.bodies.find((body) => body.waits);
  const colours = new Set();
  for (const t of [2.45, 2.6, 2.75, 2.9]) {
    hold.idle(t, own, drive);
    colours.add(waiting.material.color.getHexString());
  }
  assert.ok(colours.size > 1, 'the waiting body pulses');
  hold.idle(3, own, { sessions: SESSIONS.slice(0, 1) });
  assert.equal(own.holo.bodies.length, 1);
  hold.idle(3.05, own, { sessions: [], empty: true });
  assert.equal(own.holo.bodies.length, 0);
  assert.equal(own.holo.system.children.filter((c) => c.name !== 'ebonhawk-holo-globe').length, 1, 'with no space, the line saying how to make one');
  holo.move(1, own, { on: false, count: 2 });
  run(3.1, 5, drive);
  assert.equal(own.view.at, 0);
});

test("the galaxy map's worlds keep their names beside them as it turns", () => {
  const { own } = holdRoom();
  const names = own.holo.labels.geometry.attributes.position.array;
  for (const t of [0, 20]) {
    hold.idle(t, own, {});
    const spin = t * 0.05;
    own.holo.spots.forEach(([x, y], i) => {
      const got = [(names[i * 18] + names[i * 18 + 3]) / 2, (names[i * 18 + 1] + names[i * 18 + 7]) / 2];
      const want = [x * Math.cos(spin) - y * Math.sin(spin), x * Math.sin(spin) + y * Math.cos(spin) + 0.055];
      assert.ok(Math.hypot(got[0] - want[0], got[1] - want[1]) < 1e-5, `world ${i} at t ${t}`);
    });
  }
});

test("the ramp panel's lamp is amber while the ramp moves, green once it is down and red in orbit", () => {
  const { own, control } = holdRoom();
  assert.equal(control('hold-ramp').act, 'doors');
  assert.equal(control('hold-ramp').part, 'ebonhawk-ramp-panel');
  const lamp = () => `#${own.panel.lamp.material.color.getHexString().toUpperCase()}`;
  hold.idle(1, own, { ajar: 0.5 });
  assert.equal(lamp(), '#FFC27A');
  hold.idle(1.1, own, { ajar: 1 });
  assert.equal(lamp(), '#6DFFA8');
  hold.idle(1.4, own, { ajar: 0, outside: 'orbit' });
  assert.equal(lamp(), '#FF4B3E');
});

test('the door across the slot is shut while the ramp is up and slides into the walls as it comes down', () => {
  const { own } = holdRoom();
  const { x, half } = plan.LAYOUT.ramp;
  const span = () => own.door.leaves.map(({ group }) => {
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group);
    return [box.min.x, box.max.x];
  });
  hold.idle(1, own, { ajar: 0 });
  const shut = span().sort((p, q) => p[0] - q[0]);
  assert.ok(shut[0][0] <= x - half && shut[1][1] >= x + half, 'shut, the leaves reach both walls');
  assert.ok(shut[0][1] >= shut[1][0] - 1e-6, 'and meet in the middle');
  hold.idle(2, own, { ajar: 1 });
  for (const [a, b] of span()) assert.ok(b <= x - half + 0.03 || a >= x + half - 0.03, `open, each leaf is inside its wall (${a.toFixed(2)}..${b.toFixed(2)})`);
});

test('the main hold has the octagonal table with its white top, the bench round its aft side, the cyan monitor at bearing 52 deg, the round lamp, and lit round doorways to the arms and both corridors', () => {
  const { zone } = holdRoom();
  const all = triangles(zone);
  const [cx, cz] = plan.LAYOUT.hold.at;
  const bearing = (v) => Math.atan2(v.x - cx, v.z - cz);
  const radius = (v) => Math.hypot(v.x - cx, v.z - cz);
  const { high } = plan.LAYOUT.table;
  const top = all.filter((t) => t.name === 'ebonhawk-hold-lamp' && t.p.every((v) => Math.abs(v.y - high - 0.002) < 1e-4));
  assert.ok(top.length >= 8, 'the glowing white ring of the table top');
  for (const t of top) assert.ok(radius(middle(t)) < plan.LAYOUT.table.r, 'inside the table');
  const { a0, a1, r0, r1, seat } = plan.LAYOUT.bench;
  const seats = all.filter((t) => t.p.every((v) => Math.abs(v.y - seat) < 1e-3) && radius(middle(t)) > r0 && radius(middle(t)) < r1);
  assert.ok(seats.length > 10, 'the bench seat');
  for (const t of seats) {
    const b = (bearing(middle(t)) + 2 * Math.PI) % (2 * Math.PI);
    assert.ok(b > a0 - 0.01 && b < a1 + 0.01, 'the seat wraps the aft side only');
  }
  const monitor = all.filter((t) => t.name === 'ebonhawk-hold-screens' && Math.abs(bearing(middle(t)) - plan.LAYOUT.work.turn) < 0.12 && middle(t).y > 1.1 && radius(middle(t)) > 2.5);
  assert.equal(monitor.length, 2, 'the monitor, one quad');
  const lamp = all.filter((t) => t.name === 'ebonhawk-hold-round-lamp');
  assert.ok(lamp.length >= 8 && lamp.every((t) => t.p.every((v) => v.y > 2.4 && radius(v) <= plan.LAYOUT.hold.lamp.r + 0.01)), 'the round lamp over the table');
  const arcs = all.filter((t) => t.name === 'ebonhawk-hold-lamp' && middle(t).y > 0.3);
  for (const id of ['d-arm-port', 'd-arm-stbd', 'd-corridor', 'd-aft']) {
    const d = [...plan.DOORWAYS.hold, ...plan.DOORWAYS.cockpit, ...plan.DOORWAYS.aft].find((entry) => entry.id === id);
    const near = arcs.filter((t) => Math.hypot(middle(t).x - d.at[0], middle(t).z - d.at[2]) < 1.6);
    assert.ok(near.length >= 20, `${id} has its light arcs (${near.length})`);
  }
});

test('the hold zone keeps to the budgets: each area its triangles, four lamps in all', () => {
  const { own, zone } = holdRoom();
  const areas = Object.fromEntries(hold.AREAS.map((area) => [area.id, area]));
  assert.deepEqual(Object.keys(own.spent).sort(), ['arms', 'hold', 'ramp', 'storage']);
  for (const [id, used] of Object.entries(own.spent)) assert.ok(used <= areas[id].budget, `${id}: ${used} of ${areas[id].budget}`);
  let lights = 0;
  zone.traverse((o) => { if (o.isPointLight) lights += 1; });
  assert.equal(lights, hold.AREAS.reduce((sum, area) => sum + area.lights, 0));
});

// The ramp passage, the main hold, the arms and the storage are walked an area at a time, a walk
// from one stopping anywhere in the four: floor underfoot, the eye clear, no wall walked through.
const HOLD = ['ramp', 'hold', 'arms', 'storage'];
const ready = (inner) => hold.idle(0, inner.hold, { ajar: 1 });
const walkedHold = new Map();
const walkHold = (id) => {
  if (!walkedHold.has(id)) walkedHold.set(id, walkedRoom(HOLD, { ready, from: [id] }));
  return walkedHold.get(id);
};
for (const [id, name] of [['ramp', 'the ramp passage is'], ['hold', 'the main hold is'], ['arms', 'the arms are'], ['storage', 'the storage is']]) {
  test(`${name} walked: floor underfoot, the eye clear, no wall walked through`, () => {
    const got = walkHold(id);
    assert.deepEqual(got.floors, []);
    assert.deepEqual(got.eyes, []);
    assert.deepEqual(got.crossed, []);
  });
}
test('the ramp passage, the main hold, the arms and the storage have more than 1000 points walked', () => {
  const points = HOLD.reduce((sum, id) => sum + walkHold(id).points, 0);
  assert.ok(points > 1000, `${points} points`);
});
