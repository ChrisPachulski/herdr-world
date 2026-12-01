// The after rooms' own tests: the ladder up through the hatch to the turret and back down, the eye
// kept inside the hatch's well whichever spot it was worked from; the hyperdrive spooling up and
// down when worked; the cargo hold's and the garage's roofs falling outboard; the swoop and its
// droid parked in the garage; the zones' budgets; and the walk through all five rooms.
import test from 'node:test';
import assert from 'node:assert/strict';
import { walkedRoom, walkablePoints } from './walkcheck.mjs';
import { standAt } from '../../floorplan.js';

// The panels and displays are drawn on canvases. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { kit } = await import('../../../storyboard/shipkit.js');
const { default: ebonhawk } = await import('../ebonhawk.js');
const plan = await import('./plan.js');

const PLAN = ebonhawk.interior.plan;
const REACH = 3.4;                                  // how near a part must be to be pointed at
const ZONES = ['aft', 'turret', 'cargo', 'garage', 'engine'];

const built = () => {
  const scene = new THREE.Scene();
  const parts = ebonhawk.interior.build(scene, kit(ebonhawk.accent, ebonhawk.paint));
  scene.updateMatrixWorld(true);
  return { scene, parts };
};
const control = (id) => ebonhawk.interior.controls.find((entry) => entry.id === id);
const seen = (o) => {
  for (let at = o; at; at = at.parent) if (!at.visible) return false;
  return o.material?.visible !== false;
};

// Every triangle drawn in the zones named, in the room.
function faces(scene, zones) {
  const all = [];
  for (const zone of zones) {
    scene.getObjectByName(`zone:${zone}`).traverse((o) => {
      if (!o.isMesh || !seen(o)) return;
      const { position } = o.geometry.attributes;
      const index = o.geometry.index;
      const n = index ? index.count : position.count;
      for (let i = 0; i < n; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(o.matrixWorld));
        all.push({ a, b, c, name: o.name });
      }
    });
  }
  return all;
}

// The eye's way on a climb, as cabin.js carries it: from where the feet stand, by way of the
// control's `from`, to its `at`, the eye EYE over the feet all the way. The faces it passes through.
function climbed(all, start, to) {
  const lift = (p) => new THREE.Vector3(p[0], p[1] + plan.EYE, p[2]);
  const legs = [[start, to.from], [to.from, to.at]].map(([p, q]) => [lift(p), lift(q)]);
  const hit = new THREE.Vector3();
  const through = [];
  for (const [p, q] of legs) {
    const dir = new THREE.Vector3().subVectors(q, p);
    const long = dir.length();
    const ray = new THREE.Ray(p, dir.divideScalar(long));
    for (const t of all) if (ray.intersectTriangle(t.a, t.b, t.c, false, hit) && hit.distanceTo(p) <= long) through.push(`${t.name} at [${hit.toArray().map((v) => v.toFixed(2)).join(', ')}]`);
  }
  return through;
}

test('the ladder climbs from the turret access up through the hatch to the gunner\'s floor and back down, its rungs drawn either side of the roof and the eye kept in the hatch\'s well', () => {
  const { scene } = built();
  const up = control('aft-ladder-up');
  const down = control('aft-ladder-down');
  for (const entry of [up, down]) {
    assert.equal(entry.act, 'go');
    assert.equal(entry.to.how, 'climb');
  }
  // The two ends: the ladder's foot on the access's deck, its head on the turret's floor.
  const head = standAt(PLAN, up.to.at[0], up.to.at[2], up.to.at[1], true);
  const foot = standAt(PLAN, down.to.at[0], down.to.at[2], down.to.at[1], true);
  assert.equal(head?.area, 'turret');
  assert.ok(Math.abs(head.y - plan.LAYOUT.turret.floor) < 1e-9);
  assert.equal(foot?.area, 'aft');
  assert.ok(Math.abs(foot.y) < 1e-9);
  // Each control's part is the ladder itself, drawn, and within reach of the end it is worked from.
  for (const [entry, zone, from] of [[up, 'aft', down.to.at], [down, 'turret', up.to.at]]) {
    const part = scene.getObjectByName(entry.part);
    assert.ok(part, entry.part);
    let rungs = 0;
    part.traverse((o) => { if (o.isMesh && seen(o) && /ladder|hatch-lid/.test(o.name)) rungs += 1; });
    assert.ok(rungs > 0, `${entry.part} has no ladder drawn`);
    let z = part;
    while (z && !z.name.startsWith('zone:')) z = z.parent;
    assert.equal(z?.name, `zone:${zone}`);
    const eye = new THREE.Vector3(from[0], from[1] + plan.EYE, from[2]);
    const box = new THREE.Box3().setFromObject(part);
    assert.ok(box.distanceToPoint(eye) < REACH, `${entry.part} is ${box.distanceToPoint(eye).toFixed(2)} m from the eye at its end`);
  }
  // Up and down again, from anywhere on the access's deck and anywhere on the turret's floor: the eye
  // passes through no face of the corridor or the turret.
  const all = faces(scene, ['aft', 'turret']);
  const { aft, turret } = plan.LAYOUT;
  const starts = [];
  for (let x = -aft.access.half + 0.4; x <= aft.access.half - 0.4 + 1e-9; x += 0.25) for (const z of [aft.access.z[0] + 0.4, (aft.access.z[0] + aft.access.z[1]) / 2, aft.access.z[1] - 0.4]) starts.push([x, 0, z]);
  for (let k = 0; k < 8; k += 1) starts.push([turret.at[0] + 0.35 * Math.sin((k * Math.PI) / 4), turret.floor, turret.at[1] + 0.35 * Math.cos((k * Math.PI) / 4)]);
  starts.push([turret.at[0], turret.floor, turret.at[1]]);
  // The gunner's seat and the hatch take part of the turret's floor and the ladder part of the
  // corridor's deck under it, so some of their starts are not standable.
  const standable = starts.filter((start) => standAt(PLAN, start[0], start[2], start[1], true));
  assert.ok(standable.length > starts.length - 11, `only ${standable.length} of ${starts.length} starts are on a floor`);
  for (const start of standable) {
    const entry = start[1] > 1 ? down : up;
    assert.deepEqual(climbed(all, start, entry.to), [], `${entry.id} from [${start.map((v) => v.toFixed(2))}]`);
  }
});

test('the hyperdrive spools up over a couple of seconds when worked, its light band and lamp brightening, and back down when worked again', () => {
  const { parts } = built();
  const drive = parts.aft.drive;
  const work = (on, count) => control('engine-hyperdrive').move(0, parts, { on, count });
  let t = 0;
  const run = (seconds) => {
    for (const end = t + seconds; t < end; t += 1 / 30) ebonhawk.idle(t, {}, {}, parts, { t, flight: 0, phase: 'docked' });
  };
  run(0.2);
  const idle = { band: drive.band.material.color.getHSL({}).l, light: drive.light.intensity };
  assert.equal(control('engine-hyperdrive').tip(parts), 'Hyperdrive: spool it up');
  work(true, 1);
  assert.equal(control('engine-hyperdrive').tip(parts), 'Hyperdrive: spool it down');
  run(3);
  assert.ok(drive.spool > 0.99, `spooled to ${drive.spool}`);
  assert.ok(idle.band > 0.95, 'the band is not white at rest');
  assert.ok(drive.band.material.color.getHSL({}).l >= idle.band, 'the band dimmed as the drive spooled');
  assert.ok(drive.light.intensity > idle.light * 2, 'the lamp did not brighten');
  work(false, 2);
  run(3);
  assert.ok(drive.spool < 0.01, `still at ${drive.spool}`);
  assert.ok(drive.light.intensity < idle.light * 1.3);
});

test('the cargo hold\'s and the garage\'s ceilings stand at 2.3 m inboard and fall to 1.7 m at the outer wall; the swoop lies along the garage\'s forward wall with its droid parked beside it', () => {
  const { scene } = built();
  const ray = new THREE.Raycaster();
  ray.camera = new THREE.PerspectiveCamera();
  const hit = (zone, from, dir) => {
    ray.set(new THREE.Vector3(...from), new THREE.Vector3(...dir));
    return ray.intersectObject(scene.getObjectByName(`zone:${zone}`), true).find((h) => seen(h.object)) ?? null;
  };
  const at = ([cx, cz], b, r, y) => [cx + r * Math.sin(b), y, cz + r * Math.cos(b)];
  for (const zone of ['cargo', 'garage']) {
    const room = plan.LAYOUT[zone];
    const mid = (room.a0 + room.a1) / 2 + 0.06;
    const flat = hit(zone, at(room.at, mid, 7.0, 1.0), [0, 1, 0]);
    assert.ok(flat && Math.abs(flat.point.y - room.roof[0]) < 0.02, `${zone}: the ceiling at r 7.0 is at ${flat?.point.y.toFixed(3)}`);
    const out = hit(zone, at(room.at, mid, room.r1 - 0.08, 1.6), [0, 1, 0]);
    assert.ok(out && Math.abs(out.point.y - room.roof[1]) < 0.06, `${zone}: the ceiling at the outer wall is at ${out?.point.y.toFixed(3)}`);
  }
  const garage = scene.getObjectByName('zone:garage');
  const swoop = garage.getObjectByName('ebonhawk-swoop');
  const droid = garage.getObjectByName('ebonhawk-swoop-droid');
  assert.ok(swoop && droid);
  // The swoop along the forward wall: its long axis radial, near the room's forward bearing.
  const { at: [cx, cz], a1 } = plan.LAYOUT.garage;
  const bearing = Math.atan2(swoop.position.x - cx, swoop.position.z - cz);
  assert.ok(Math.abs(bearing - a1) < 12 * (Math.PI / 180), `the swoop stands at bearing ${(bearing * 180) / Math.PI}`);
  assert.ok(Math.abs(Math.sin(swoop.rotation.y - bearing)) < 0.05);
  const size = new THREE.Box3().setFromObject(swoop).getSize(new THREE.Vector3());
  assert.ok(Math.max(size.x, size.z) > 3.0 && size.y < 1.0, 'the swoop is long and low');
  // The droid stands on the deck inside the room, small.
  const box = new THREE.Box3().setFromObject(droid);
  assert.ok(box.min.y > -0.01 && box.max.y < 1.1);
  assert.equal(standAt(PLAN, droid.position.x, droid.position.z, 0, true), null, 'the droid is kept out of the walk');
});

test('every zone of the after rooms keeps to its budget and its lamps', () => {
  const { scene } = built();
  let all = 0;
  for (const area of plan.AREAS.aft) {
    const zone = scene.getObjectByName(`zone:${area.zone}`);
    let tris = 0;
    let lamps = 0;
    zone.traverse((o) => {
      if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      if (o.isPointLight) lamps += 1;
    });
    assert.ok(tris <= area.budget, `${area.id} has ${tris} triangles, over ${area.budget}`);
    assert.ok(lamps <= area.lights, `${area.id} has ${lamps} lamps, over ${area.lights}`);
    all += tris;
  }
  assert.ok(all <= plan.BUDGET.aft, `the after rooms have ${all} triangles, over ${plan.BUDGET.aft}`);
});

// The walks from these rooms run on out through their doorways into the rooms of the other parts;
// a face crossed there is that part's to answer for. A crossing counts here when it is of a face
// this part builds, or when it happens on the floor of one of these rooms.
const ownFace = /through ebonhawk-(aft|turret|cargo|garage|engine|ladder|hatch|swoop|droid|hyperdrive)/;
function ours(line) {
  if (ownFace.test(line)) return true;
  const [, x, z] = line.match(/ at \[(-?[\d.]+), (-?[\d.]+)\]/) ?? [];
  return x !== undefined && ZONES.includes(standAt(PLAN, Number(x), Number(z), 0, true)?.area);
}

// The aft corridor, the turret, the cargo hold, the garage and the engine room are walked a room at
// a time, a walk from one room stopping anywhere in the five, the eye there still checked: a drawn
// floor under every step, the eye clear of every face, no walk through one. walkcheck.mjs finds
// the walkable points and builds the room once for all five.
test('the aft corridor, the turret, the cargo hold, the garage and the engine room have more than 1000 points walked, each point in the walk of one room', () => {
  const each = ZONES.map((id) => walkablePoints([id]));
  const points = walkablePoints(ZONES);
  assert.equal(each.reduce((sum, n) => sum + n, 0), points, `the rooms' walks take ${each.join(' + ')} of ${points} points`);
  assert.ok(points > 1000, `only ${points} points walked`);
});
for (const [id, name] of [['aft', 'the aft corridor is'], ['turret', 'the turret is'], ['cargo', 'the cargo hold is'], ['garage', 'the garage is'], ['engine', 'the engine room is']]) {
  test(`${name} walked: a drawn floor under every step, the eye clear of every face, no walk through one`, () => {
    const got = walkedRoom(ZONES, { most: Infinity, from: [id] });
    assert.deepEqual(got.floors, []);
    assert.deepEqual(got.eyes, []);
    assert.deepEqual(got.crossed.filter(ours), []);
  });
}
