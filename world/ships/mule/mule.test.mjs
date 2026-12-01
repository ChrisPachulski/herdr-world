// The Mule's own tests: the crew stair and the way up it, the floor joins between its rooms, the
// engines on the berth and in the take-off, the burn, and the hull's triangles by file.
//
//   node --test world/ships/mule/mule.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standAt, walkStep, hullMap } from '../../floorplan.js';
import { roomDoorway } from '../../cabin.js';
import { missedJoins } from '../testkit.mjs';
import { THREE } from '../../../storyboard/rig.js';
import { kit } from '../../../storyboard/shipkit.js';
import mule from '../mule.js';
import { PORCH, THRESHOLD, STAIR, HATCH, CAB, FLOOR, TIMING, HULL_BUDGET, POD, PODS, LEGS, HOIST, BEAMS, stairY } from './plan.js';
import { hullMats } from './kit.js';
import * as hullPart from './hull.js';
import * as cargoPart from './cargo.js';
import * as stairPart from './stair.js';
import { throttle, engines, create } from './flight.js';

// The lettering is drawn on a canvas. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const hull = () => {
  const g = new THREE.Group();
  const parts = mule.build(g, kit(mule.accent, mule.paint));
  return { g, parts };
};
const plan = mule.interior.plan;
const triangles = (root) => {
  let count = 0;
  root.traverse((child) => {
    if (child.isMesh) count += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
  });
  return Math.round(count);
};

test('the Mule is walked into up its crew stair and flown through its windows', () => {
  const room = mule.interior;
  assert.equal(room.entry, 'walk');
  assert.equal(mule.boarding, undefined);
  assert.equal(room.flight.view, 'windows');
  assert.equal(room.hullInView, true);
  assert.deepEqual(plan.areas.map((area) => area.id), ['well', 'cab', 'crew', 'lower', 'spine', 'pod', 'engine']);
  const acts = room.controls.map((control) => control.act);
  for (const act of ['sit', 'depart', 'home', 'doors', 'go']) assert.ok(acts.includes(act), act);
  assert.ok(room.controls.some((control) => control.act === 'sit' && control.seat.helm && control.seat.eye[0] > 0), 'the helm is the pilot seat, to port');
});

test("the Mule's stair is walked on only once it is down, and each riser is a step", () => {
  const z = STAIR.hinge[2] + 4.5 * STAIR.going;
  assert.equal(PORCH.floor(0, z, 0), 0);
  assert.equal(PORCH.floor(0, z, 0.5), null);
  assert.equal(PORCH.floor(0, z, TIMING.walk - 0.01), null);
  assert.equal(PORCH.floor(0, z, 1), stairY(z));
  assert.ok(stairY(z) > 0.5 && stairY(z) < FLOOR.cab, 'a tread part way up');
  assert.ok(STAIR.rise <= plan.climb, 'each riser is a step');
  assert.equal(stairY(THRESHOLD.ship[2] - 0.05), THRESHOLD.ship[1], 'the top tread is the doorway sill');
  assert.ok(FLOOR.cab - THRESHOLD.room[1] <= plan.climb, 'from the top tread up onto the landing is a step');
});

// The shaft over the hatch is built in the room as on the hull, and the doorway stands across the
// stair inside it. The doorway's picture shows the hull's shaft, lit as the hull is, so wherever its
// box stood over the room's shaft a grey sheet hung across the shaft's mouth.
test("from the landing and the crew room the doorway's picture fills the hatch and stands over none of the shaft", () => {
  const portal = roomDoorway(THRESHOLD, hullMap(plan));
  portal.mesh.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const meets = (eye, to) => {
    const way = new THREE.Vector3(...to).sub(new THREE.Vector3(...eye));
    ray.set(new THREE.Vector3(...eye), way.clone().normalize());
    ray.far = way.length();
    return ray.intersectObject(portal.mesh).length > 0;
  };
  const EYE = 1.7;
  const eyes = { landing: [0, FLOOR.cab + EYE, 8.75], 'crew room': [-0.2, FLOOR.crew + EYE, 7.0] };
  for (const [where, eye] of Object.entries(eyes)) {
    // Down through the hatch to the opening in the belly: every line of sight that clears the
    // landing's edge meets the box, so the stair and the deck under it are in the picture.
    let down = 0;
    for (const x of [-0.4, 0, 0.4]) {
      for (const z of [9.5, 9.8, 10.1, 10.4]) {
        const to = [x, CAB.belly, z];
        // Not those the landing's edge and the top tread stand in the way of.
        const k = (eye[1] - FLOOR.cab) / (eye[1] - to[1]);
        if (eye[2] + k * (to[2] - eye[2]) < HATCH.z0 + 0.3) continue;
        down += 1;
        assert.ok(meets(eye, to), `from the ${where}, the hatch at x ${x}, z ${z} is not in the doorway's picture`);
      }
    }
    assert.ok(down >= 3, `from the ${where} ${down} lines of sight go down the hatch`);
    // The shaft above the landing's floor, its forward wall and its side walls: the room's own.
    for (const y of [FLOOR.cab + 0.1, FLOOR.cab + 0.9, FLOOR.cab + 1.7]) {
      for (const x of [-0.4, 0, 0.4]) assert.ok(!meets(eye, [x, y, HATCH.z1 - 0.01]), `from the ${where}, the doorway's box stands over the shaft's forward wall at x ${x}, y ${y.toFixed(2)}`);
      for (const side of [-1, 1]) {
        for (const z of [9.5, 9.9, 10.3]) assert.ok(!meets(eye, [side * (HATCH.half - 0.01), y, z]), `from the ${where}, the doorway's box stands over the shaft's side wall at z ${z}, y ${y.toFixed(2)}`);
      }
    }
  }
  portal.dispose();
});

test("the Mule's stair is climbed on the porch from the deck right across the sill, a step at a time", () => {
  let y = PORCH.floor(0, STAIR.foot + 0.5, 1);
  assert.equal(y, 0);
  for (let z = STAIR.foot + 0.5; z > THRESHOLD.ship[2] - 0.1; z -= 0.05) {
    const next = PORCH.floor(0, z, 1);
    assert.ok(next !== null && Math.abs(next - y) <= plan.climb + 1e-6, `a step at z ${z.toFixed(2)}: ${y} to ${next}`);
    y = next;
  }
  assert.equal(y, THRESHOLD.ship[1], 'just inside the sill the porch floor is the top tread, the doorway\'s own height');
});

test("the Mule's stair swings down to the deck and folds away flush under the belly", () => {
  const { g, parts } = hull();
  const reach = (ajar) => {
    mule.interior.doors(ajar, parts, {});
    g.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(parts.stair.pivot, true);
  };
  const down = reach(1);
  assert.ok(down.min.y > -0.05 && down.min.y < 0.2, `its foot rests on the deck (${down.min.y.toFixed(2)})`);
  assert.ok(down.max.z > STAIR.foot - 0.3 && down.max.z < STAIR.foot + 0.5, `its foot is at the plan's foot (${down.max.z.toFixed(2)})`);
  const up = reach(0);
  assert.ok(up.min.y > CAB.belly - 0.45, `folded, it hangs no lower than its recess (${up.min.y.toFixed(2)})`);
  assert.ok(up.max.z < CAB.foot[0], `folded, it stays behind the nose (${up.max.z.toFixed(2)})`);
  assert.ok(HATCH.z1 - HATCH.z0 > 1.2 && HATCH.half * 2 >= 1.0, 'the hatch is a body wide');
});

test('the Mule stands tall on legs outside its pods, and the owner walks under the nose', () => {
  const outer = Math.max(...PODS.map((pod) => Math.abs(pod.x) + 1.3));
  for (const { foot } of LEGS) assert.ok(Math.abs(foot[0]) > outer + 1, `leg foot at x ${foot[0]} is outside the pods`);
  assert.ok(POD.belly >= 1.4 && BEAMS.y0 - (POD.belly + POD.h) >= 0.25, 'the pods hang clear of the deck with air between them and the strongbacks');
  assert.ok(CAB.belly - 1.72 > 1.2, 'the eye passes under the cab belly');
  assert.ok(!PORCH.blocks.some((block) => block.r ? Math.hypot(PORCH.stand[0] - block.at[0], PORCH.stand[2] - block.at[1]) < block.r : Math.abs(PORCH.stand[0] - block.at[0]) < block.half[0] && Math.abs(PORCH.stand[2] - block.at[1]) < block.half[1]), 'the stand is clear');
});

test("the Mule's floors join where the plan says they meet", () => {
  assert.deepEqual(missedJoins([
    ['landing to port aisle', plan, FLOOR.cab, [1.0, 8.9], [1.0, 9.3]],
    ['landing to starboard aisle', plan, FLOOR.cab, [-1.0, 8.9], [-1.0, 9.3]],
    ['aisle to flight deck', plan, FLOOR.cab, [1.0, 10.3], [1.0, 10.6]],
    ['landing to crew room', plan, FLOOR.cab, [0, 8.6], [0, 8.3]],
    ['crew room to neck stair', plan, FLOOR.crew, [0, 5.8], [0, 5.5]],
    ['neck stair to passage', plan, FLOOR.spine, [0, 4.6], [0, 4.9]],
    ['passage to engine bay', plan, FLOOR.spine, [0, -7.7], [0, -8.1]],
  ]), []);
});

test("the Mule's ladders land on floors at both ends", () => {
  for (const control of mule.interior.controls.filter((one) => one.act === 'go')) {
    const [x, y, z] = control.to.at;
    const on = standAt(plan, x, z, y, true);
    assert.ok(on && Math.abs(on.y - y) < 0.05, control.id);
  }
});

test("the Mule's engines are dark on the berth; the lift thrusters light first, the centre main last", () => {
  const docked = throttle({ phase: 'docked' });
  assert.deepEqual([docked.lifts, docked.mains, docked.centre, docked.beacon], [0, 0, 0, 0]);
  const early = throttle({ phase: 'lift', flight: 0.3 });
  assert.ok(early.lifts > 0.9 && early.mains === 0 && early.centre === 0);
  const late = throttle({ phase: 'lift', flight: 0.75 });
  assert.ok(late.mains > 0.9 && late.centre > 0 && late.centre < late.mains);
  const { parts } = hull();
  engines(parts, { phase: 'docked' }, 0);
  for (const n of [...parts.lifts, ...parts.mains]) assert.equal(n.fire.visible, false);
  engines(parts, { phase: 'lift', flight: 0.3 }, 1);
  assert.ok(parts.lifts.every((n) => n.fire.visible) && parts.mains.every((n) => !n.fire.visible));
  engines(parts, { phase: 'jump', flight: 1 }, 2);
  assert.ok(parts.mains.every((n) => n.fire.visible));
});

test("the Mule's ladders are worked from beside them: each control's part is within reach of the floor it is worked from", () => {
  const scene = new THREE.Scene();
  mule.interior.build(scene, kit(mule.accent, mule.paint));
  scene.updateMatrixWorld(true);
  for (const control of mule.interior.controls.filter((one) => one.act === 'go')) {
    const part = scene.getObjectByName(control.part);
    assert.ok(part, `${control.id} names a part that is there`);
    const [x, y, z] = part.getWorldPosition(new THREE.Vector3()).toArray();
    const [fx, fy, fz] = control.to.from ?? control.to.at;
    assert.ok(Math.hypot(x - fx, z - fz) < 3.4 && y > FLOOR.lower - 0.5, `${control.id}: its part at ${[x, y, z].map((v) => v.toFixed(2))}`);
  }
});

test("the Mule's hoist sets P2 down on the deck on stretching cables, and the engines' frames keep it there", () => {
  const { g, parts } = hull();
  const p2 = parts.pods.find((pod) => pod.hoist);
  assert.ok(p2, 'one pod is the hoisted one');
  const low = () => {
    g.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(p2.group).min.y;
  };
  engines(parts, { phase: 'docked' }, 0);
  assert.ok(Math.abs(low() - HOIST.drop) < 0.05, `hanging, its belly at ${low().toFixed(2)}`);
  cargoPart.hoist(parts, 1);
  engines(parts, { phase: 'docked' }, 1);
  assert.ok(Math.abs(low()) < 0.05, `on the deck, its belly at ${low().toFixed(2)}`);
  for (const pod of parts.pods.filter((one) => !one.hoist)) assert.equal(pod.group.position.y, pod.y0, 'the others stay hung');
  cargoPart.hoist(parts, 0);
  assert.ok(Math.abs(low() - HOIST.drop) < 0.05, 'wound back up');
});

test("the Mule's burn draws the same picture for the same moment", () => {
  const effect = create({ outbound: true });
  const camera = new THREE.PerspectiveCamera();
  effect.frame(0.4, camera, true);
  const a = effect.scene.children.map((child) => child.position.toArray().join(',')).join('|');
  effect.frame(0.9, camera, true);
  effect.frame(0.4, camera, true);
  const b = effect.scene.children.map((child) => child.position.toArray().join(',')).join('|');
  assert.equal(a, b);
  assert.ok(effect.seconds > 8);
  effect.dispose();
});

test("the Mule's hull keeps each file within its share of the triangles", () => {
  const hm = hullMats(kit(mule.accent, mule.paint));
  for (const [name, build] of [['hull', (g) => hullPart.build(g, hm)], ['cargo', (g) => cargoPart.build(g, hm)], ['stair', (g) => stairPart.hull(g, hm)]]) {
    const g = new THREE.Group();
    build(g);
    assert.ok(triangles(g) <= HULL_BUDGET[name], `${name}: ${triangles(g)} of ${HULL_BUDGET[name]}`);
  }
});

// The crew part's rows: the crew room and the lower bay.
const inside = () => {
  const scene = new THREE.Scene();
  const parts = mule.interior.build(scene, kit(mule.accent, mule.paint));
  return { scene, parts, zone: (id) => scene.children.find((child) => child.userData.zone === id) };
};

test("the Mule's hoist lever lowers P2 to the deck over the hoist's time and winds it back, never in flight", async () => {
  const crewPart = await import('./crew.js');
  const { HOIST } = await import('./plan.js');
  const { parts } = inside();
  const control = mule.interior.controls.find((one) => one.id === 'mule-hoist');
  assert.ok(control && !control.act, 'a lever with no act of its own');
  assert.ok(inside().zone('lower').getObjectByName(control.part), 'it is on the load station');
  const own = parts.crew;
  const run = (from, to) => { for (let t = from; t <= to; t += 0.05) crewPart.idle(t, own, { phase: 'docked' }); };
  assert.match(control.tip(parts), /lower/);
  control.move(1, parts, { on: true, count: 1 });
  run(0, HOIST.seconds / 2);
  assert.ok(own.hoist.p > 0.3 && own.hoist.p < 0.7, `half way down at half time (${own.hoist.p.toFixed(2)})`);
  run(HOIST.seconds / 2, HOIST.seconds + 0.5);
  assert.equal(own.hoist.p, 1, 'on the deck');
  assert.match(control.tip(parts), /raise/);
  control.move(1, parts, { on: false, count: 2 });
  run(HOIST.seconds + 0.5, HOIST.seconds * 2 + 1);
  assert.equal(own.hoist.p, 0, 'back up');
  crewPart.idle(30, own, { phase: 'orbit' });
  control.move(1, parts, { on: true, count: 3 });
  for (let t = 30; t < 40; t += 0.05) crewPart.idle(t, own, { phase: 'orbit' });
  assert.equal(own.hoist.p, 0, 'it stays latched in flight');
});

test("the Mule's crew room and lower bay keep to their triangles, lights and draw calls", async () => {
  const { CREW, BAY, BUDGET } = await import('./plan.js');
  const { scene, zone } = inside();
  assert.ok(scene.userData.spent.crew <= BUDGET.crew, `crew part: ${scene.userData.spent.crew} of ${BUDGET.crew}`);
  for (const area of [CREW, BAY]) {
    const g = zone(area.zone);
    let meshes = 0;
    let lights = 0;
    g.traverse((child) => {
      if (child.isMesh || child.isSprite) meshes += 1;
      if (child.isPointLight) lights += 1;
    });
    assert.ok(triangles(g) <= area.budget, `${area.id}: ${triangles(g)} of ${area.budget}`);
    assert.ok(meshes <= 150, `${area.id}: ${meshes} draw calls`);
    assert.ok(lights <= area.lights, `${area.id}: ${lights} lights`);
  }
});

test("the Mule's crew room is walked from its door past the drawers to the ladder hole and the stair aft", () => {
  assert.deepEqual(missedJoins([
    ['door to ladder hole', plan, FLOOR.crew, [0, 8.3], [-0.3, 7.85]],
    ['door past the drawers to the stair', plan, FLOOR.crew, [0.0, 8.3], [0.0, 5.75]],
  ]), []);
});

test("the Mule's flight deck keeps to its draw calls, triangles and lights, and its levers and seats are all there", () => {
  const { scene, zone } = inside();
  const g = zone('cab');
  let meshes = 0;
  let lights = 0;
  const names = new Set();
  g.traverse((child) => {
    if (child.isMesh || child.isSprite) meshes += 1;
    if (child.isPointLight) lights += 1;
    if (child.name) names.add(child.name);
  });
  assert.ok(meshes <= 190, `cab zone: ${meshes} draw calls of 190 (the stair's 88 are in it)`);
  assert.ok(lights <= 3, `cab zone: ${lights} lights`);
  assert.ok(scene.userData.spent.cab <= 26000, `cab part: ${scene.userData.spent.cab} of 26000`);
  for (const id of ['mule-seat', 'mule-seat-copilot', 'mule-throttle', 'mule-dock']) assert.ok(mule.interior.controls.some((c) => c.id === id), id);
});

///////////////
// Probed as a judge probes it
///////////////

// Everything drawn about the owner walking aboard with the hatch at `ajar`: the rooms, the hull,
// the hatch well outside the doorway, and the hangar deck the world draws under the ladder. Its
// faces as triangles in a grid of 0.25 m cells over the cabin and the way in.
const NEAR = 0.1;                                   // the camera's near plane (world/main.js)
const CELL = 0.25;
const REACH = { x: [-8, 8], y: [-0.5, 8], z: [-13, 14] };
const drawnAboard = (ajar) => {
  const m = kit(mule.accent, mule.paint);
  const scene = new THREE.Scene();
  const room = mule.interior.build(scene, m);
  const shell = new THREE.Group();
  const parts = mule.build(shell, m);
  const entry = new THREE.Group();
  mule.cockpit(entry, m, parts);
  mule.interior.doors(ajar, parts, room);
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial());
  deck.position.set(0, 0, 0);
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

// Where the feet may stand with the hatch at `ajar`: the plan inside, and outside its sill strip
// and ladder, as the cabin walks them.
const fencedOut = (x, z, y) => PORCH.blocks.some((block) => y <= (block.high ?? Infinity) && (block.r !== undefined ? Math.hypot(x - block.at[0], z - block.at[1]) <= block.r : Math.abs(x - block.at[0]) <= block.half[0] && Math.abs(z - block.at[1]) <= block.half[1]));
const footing = (ajar) => {
  const open = ajar > 0.6;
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
        const at = standAt(plan, x, z, shape.floor ? shape.floor(x, z) : shape.y, open);
        if (at) points.push({ x, y: at.y, z, where: area.id, standing: inside(at.y) });
      });
    }
  }
  // The stair's treads up to the top tread, from the porch.
  if (ajar >= TIMING.walk) {
    grid(-STAIR.half, STAIR.half, STAIR.hinge[2], STAIR.foot - 0.1, (x, z) => {
      const y = PORCH.floor(x, z, ajar);
      if (y !== null && y > 0.01 && !fencedOut(x, z, y)) points.push({ x, y, z, where: 'ladder', standing: outside(y) });
    });
  }
  // Which of them the feet can walk to: from where each area is entered, and up the ladder from
  // the deck. A seat's own pocket, fenced round so its eye is over the floor, is not walked to.
  const key = (x, z, y) => `${Math.round(x * 10)},${Math.round(z * 10)},${y.toFixed(2)}`;
  const byKey = new Map(points.map((point) => [key(point.x, point.z, point.y), point]));
  const seeds = plan.areas.map((area) => [area.spawn.at[0], area.spawn.at[2]]);
  if (ajar >= TIMING.walk) seeds.push([0, STAIR.foot - 0.25]);
  const queue = [];
  for (const [x, z] of seeds) {
    const near = points.filter((point) => Math.hypot(point.x - x, point.z - z) < 0.08)[0];
    if (near && !near.reached) { near.reached = true; queue.push(near); }
  }
  while (queue.length) {
    const from = queue.pop();
    for (const [dx, dz] of [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]]) {
      const step = walkStep({ x: from.x, y: from.y, z: from.z }, dx, dz, from.standing, from.where === 'ladder' ? null : plan);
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
    const step = walkStep({ x: point.x, y: point.y, z: point.z }, dx, dz, point.standing, point.where === 'ladder' ? null : plan);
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

// The most points one part of a wall walk takes.
const BAND = 400;

for (const ajar of [0, 1]) {
  const state = ajar ? 'open' : 'shut';
  const drawn = drawnAboard(ajar);
  const points = footing(ajar);

  test(`with the Mule's hatch ${state}, a drawn floor lies within 5 cm under every 10 cm of floor the plan walks`, () => {
    assert.ok(points.length > 1000, `${points.length} points`);
    assert.ok(points.filter((point) => point.reached).length > 0.9 * points.length, 'nearly all of it is walked to');
    const missed = [];
    for (const { x, y, z, where } of points) {
      const at = drawn.floor(x, y, z);
      if (at === null || Math.abs(at - y) > 0.05) missed.push(`${where} (${x.toFixed(1)}, ${z.toFixed(1)}) floor ${y.toFixed(2)}: ${at === null ? 'nothing drawn' : `drawn at ${at.toFixed(3)}`}`);
    }
    assert.deepEqual(missed, []);
  });

  // The points cut into the parts the wall walk is taken in: an area at a time, a big area in
  // bands of at most BAND points in the order they were laid down, so no one part runs long.
  const parts = [];
  const byArea = new Map();
  for (const point of points) byArea.set(point.where, [...(byArea.get(point.where) ?? []), point]);
  for (const [where, some] of byArea) {
    const n = Math.ceil(some.length / BAND);
    for (let i = 0; i < n; i += 1) parts.push({ name: n > 1 ? `${where}, band ${i + 1} of ${n}` : where, points: some.slice(i * BAND, (i + 1) * BAND) });
  }

  test(`with the Mule's hatch ${state}, the wall walk's parts take every point the plan walks exactly once`, () => {
    assert.equal(parts.reduce((sum, part) => sum + part.points.length, 0), points.length);
    assert.equal(new Set(parts.flatMap((part) => part.points)).size, points.length);
  });

  for (const part of parts) {
    test(`with the Mule's hatch ${state}, walking at every wall and jamb in ${part.name} keeps the eye past the near plane and the feet on drawn floor`, () => {
      const tight = [];
      const through = [];
      for (const point of part.points) {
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

}

