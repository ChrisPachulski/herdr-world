// Duck Dodgers' ship's own tests: the plan and the way aboard by transporter, the hull's berth and
// how the rooms line up with it, the beam, the cruise, and every room's floor and walls probed as a
// judge walks them. Each part adds its own tests under its own heading below: the counts the board
// gives for what it builds (design.md, "Tests each part adds").
//
//   node --test world/ships/dodgers/dodgers.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { walkStep, within, standAt, reachable, floorsAt } from '../../floorplan.js';
import { missedJoins } from '../testkit.mjs';
import { THREE } from '../../../storyboard/rig.js';
import { kit } from '../../../storyboard/shipkit.js';
import dodgers from '../dodgers.js';
import { AREAS, DOORWAYS, PADS, PORCH, HELM, RISE, CONTROL, BODY, LENGTH, HULL, BRIDGE_IN_HULL, CANOPY, toShip, toRoom, atT, radiusAt, radiusAtZ, axisAt, DECK_PAD } from './plan.js';
import { beam, SECONDS as BEAM_SECONDS } from './beam.js';
import { create, travelled, SECONDS } from './flight.js';

// The hull lettering is drawn on a canvas. Here a canvas that draws nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const plan = dodgers.interior.plan;
const paint = () => kit(dodgers.accent, dodgers.paint);
const hull = () => {
  const g = new THREE.Group();
  const parts = dodgers.build(g, paint());
  g.updateMatrixWorld(true);
  return { g, parts };
};
const room = () => {
  const scene = new THREE.Scene();
  const parts = dodgers.interior.build(scene, paint());
  scene.updateMatrixWorld(true);
  return { scene, parts };
};

///////////////
// The way aboard and the plan
///////////////

test("Duck Dodgers' ship is beamed into, flown through its window from the captain's chair, and has no boarding scene", () => {
  const inner = dodgers.interior;
  assert.equal(inner.entry, 'beam');
  assert.equal(dodgers.boarding, undefined);
  assert.equal(dodgers.gear, undefined, 'it stands on folding legs');
  assert.equal(inner.flight.view, 'windows');
  const byId = new Map(inner.controls.map((control) => [control.id, control]));
  assert.equal(byId.get(CONTROL.helm)?.act, 'sit');
  assert.equal(byId.get(CONTROL.depart)?.act, 'depart');
  assert.equal(byId.get(CONTROL.home)?.act, 'home');
  assert.equal(byId.get(CONTROL.beam)?.act, 'beam');
  assert.equal(byId.get(CONTROL.screen)?.act, 'sessions');
  const helm = inner.controls.filter((control) => control.act === 'sit' && control.seat.helm);
  assert.equal(helm.length, 1, 'one seat flies it');
  assert.deepEqual(helm[0].seat.eye, HELM.eye);
  assert.deepEqual(dodgers.seat.eye, HELM.eye);
});

test("the plan holds the bridge and the six rooms the series shows or the bridge needs, each walked to from the transporter's pad and back", () => {
  assert.deepEqual(plan.areas.map((area) => area.id).sort(), ['bridge', 'cargo', 'core', 'briefing', 'passage', 'portbay', 'transporter'].sort());
  const start = PADS.room.at;
  const walked = reachable(plan, start, 0.3);
  for (const area of plan.areas) {
    assert.ok(walked.areas.has(area.id) && walked.reached(...area.spawn.at), `${area.id} walked to from the pad`);
    assert.ok(reachable(plan, area.spawn.at, 0.3).areas.has('transporter'), `the transporter room walked back to from ${area.id}`);
  }
});

test('every area spawns on its own floor, and every doorway joins the two areas it names', () => {
  for (const area of plan.areas) {
    const on = standAt(plan, area.spawn.at[0], area.spawn.at[2], area.spawn.at[1]);
    assert.ok(on && on.area === area.id, `${area.id}'s spawn is on its own floor`);
  }
  // Across each doorway, along the way it faces: 0.5 m before it to 0.5 m beyond it.
  const joins = plan.doorways.map((doorway) => {
    const dx = -Math.sin(doorway.facing);
    const dz = -Math.cos(doorway.facing);
    const [x, , z] = doorway.at;
    return [doorway.id, plan, doorway.at[1], [x - dx * 0.5, z - dz * 0.5], [x + dx * 0.5, z + dz * 0.5]];
  });
  assert.deepEqual(missedJoins(joins), []);
  for (const doorway of plan.doorways) {
    const dx = -Math.sin(doorway.facing);
    const dz = -Math.cos(doorway.facing);
    const before = standAt(plan, doorway.at[0] - dx * 0.5, doorway.at[2] - dz * 0.5, 0);
    const after = standAt(plan, doorway.at[0] + dx * 0.5, doorway.at[2] + dz * 0.5, 0);
    assert.deepEqual([before?.area, after?.area], doorway.between, `${doorway.id} runs from ${doorway.between[0]} into ${doorway.between[1]}`);
  }
});

test("the transporter's pad is up two steps on its plinth, and the owner walks down off it toward the door", () => {
  const [x, , z] = PADS.room.at;
  assert.equal(standAt(plan, x + 1.26, z + 0.18, 0)?.y, 0.18, 'the broad approach wedge is a walkable lower tread');
  const ramp = standAt(plan, x + 1.52, z, 0)?.y;
  assert.ok(ramp > 0 && ramp < 0.18, 'the sloped face meets the floor between the level tread and the approach');
  assert.equal(standAt(plan, x + 1.26, z + 0.70, 0)?.y, 0, 'the floor continues beside the wedge');
  assert.deepEqual(missedJoins([
    ['pad to its step', plan, PADS.room.at[1], [PADS.room.at[0], PADS.room.at[2]], [PADS.room.at[0] + 0.95, PADS.room.at[2]]],
    ['step to the floor', plan, 0.18, [x + 0.95, z], [x + 1.55, z]],
  ]), []);
  assert.equal(PADS.room.facing, -Math.PI / 2, 'beamed in, the owner faces the door, toward +x');
});

test('the captain sits in the middle of the bridge facing the window, the eye over the floor and the chair round it', () => {
  const [x, y, z] = HELM.eye;
  assert.ok(Math.hypot(x, z) < 0.5, 'the chair is in the middle of the room');
  assert.ok(HELM.look[2] > z + 10 && Math.abs(HELM.look[0] - x) < 0.01, 'facing the window, straight ahead');
  const under = standAt(plan, x, z, y - 1.2, true);
  assert.ok(under && y - under.y >= 0.8 && y - under.y <= 1.6, 'the seated eye is over the bridge floor at a sitting height');
  for (const [px, pz] of [[0.57, z], [-0.57, z], [x, -0.83], [x, 0.45]]) assert.equal(standAt(plan, px, pz, 0), null, `the plinth fences the seat in at (${px}, ${pz})`);
  assert.ok(standAt(plan, RISE[0], RISE[2], 0), 'standing up leaves the owner on the floor beside it');
});

///////////////
// The hull, the deck pad and how the rooms line up with it
///////////////

test('the hull lies level and nose forward on its berth: a 6 to 1 cigar, its belly clear of the deck, within the berth', () => {
  const { g } = hull();
  const box = new THREE.Box3().setFromObject(g);
  assert.ok(box.max.z <= 14 && box.min.z >= -12.5, `runs ${box.min.z.toFixed(2)} to ${box.max.z.toFixed(2)}`);
  assert.ok(Math.max(-box.min.x, box.max.x) <= 11 && box.max.y <= 20);
  assert.ok(Math.abs(LENGTH / (2 * BODY.r) - 6) < 0.25, `length to depth ${(LENGTH / (2 * BODY.r)).toFixed(2)}`);
  assert.ok(BODY.axis - BODY.r > 1.2, 'the belly stands clear of the deck');
  let max = 0;
  for (let t = 0; t <= 1; t += 0.01) max = Math.max(max, radiusAt(t));
  assert.ok(Math.abs(max - BODY.r) < 1e-6, 'the profile is full at the body radius');
  assert.ok(radiusAt(0.5) > radiusAt(0.9) && radiusAt(0.5) > radiusAt(0.1), 'fuller amidships than at either end');
  // 02: full depth 22% of the length back from the nose, a flat top line from there to the tail,
  // a flat belly forward, the belly sweeping up aft of 65% of the length back from the nose.
  assert.ok(Math.abs(radiusAt(0.77) - BODY.r) < 0.02 * BODY.r, 'full depth at the portholes, 23% back from the nose, where the bow begins to taper (02, 12)');
  for (const t of [0.06, 0.2, 0.4, 0.6, 0.77]) assert.ok(Math.abs(radiusAt(t) + axisAt(t) - BODY.axis - BODY.r) < 1e-6, `flat top line at ${t}`);
  for (const t of [0.4, 0.6, 0.77]) assert.ok(Math.abs(axisAt(t) - radiusAt(t) - (BODY.axis - BODY.r)) < 1e-6, `flat belly at ${t}`);
  assert.ok(axisAt(0.05) - radiusAt(0.05) > BODY.axis - 0.25 * BODY.r && axisAt(0.2) - radiusAt(0.2) > BODY.axis - 0.85 * BODY.r, 'the belly swept up aft, the tail high');
  // No staircase: the outline's change from one step to the next never jumps (the old smooth step
  // held flats at every knot and dropped tenfold between them).
  for (let t = 0.05; t < 0.98; t += 0.005) {
    const a = radiusAt(t + 0.005) - radiusAt(t);
    const b = radiusAt(t + 0.01) - radiusAt(t + 0.005);
    assert.ok(Math.abs(b - a) < 0.03, `smooth outline at ${t.toFixed(3)}`);
  }
});

test("the bridge lies inside the body, under the forward canopy, and the captain's eye looks out from under it", () => {
  const [, y, z] = toShip(HELM.eye);
  const t = (z - BODY.tail) / LENGTH;
  assert.ok(t >= CANOPY.fore.t[0] && t <= CANOPY.fore.t[1], `the eye is at t ${t.toFixed(3)}, under the forward canopy`);
  assert.ok(y < BODY.axis + radiusAtZ(z) + CANOPY.fore.high && y > BODY.axis, 'high in the body, under the canopy');
  assert.deepEqual(toRoom(BRIDGE_IN_HULL), HULL.room);
  assert.ok(Math.abs(atT(0.575) - BRIDGE_IN_HULL[2]) < 1e-9);
});

test('the deck pad lies on the porch floor beside the starboard bow, clear of every block, and boarding stands the owner on it', () => {
  const [x, y, z] = PADS.hangar.at;
  assert.equal(PORCH.floor(x, z), DECK_PAD.top);
  assert.equal(y, DECK_PAD.top);
  assert.ok(x < -BODY.r - 2, 'off the starboard side');
  assert.ok(!PORCH.blocks.some((block) => within(block, x, z)));
  assert.ok(Math.hypot(PORCH.stand[0] - x, PORCH.stand[2] - z) < 1e-9, 'boarding stands the owner on the pad');
  const { parts } = hull();
  assert.ok(parts.deckPad && parts.deckColumn && parts.deckHalo, 'the pad and its column are among the hull\'s parts');
  let ground = false;
  for (let at = parts.deckPad; at; at = at.parent) if (at.userData.ground) ground = true;
  assert.ok(ground, 'the pad stays on the berth as ground equipment');
});

///////////////
// The beam
///////////////

test('the beam washes the view only round the cut, hands its strength to the transporter room, and leaves nothing lit when done', () => {
  const { parts } = hull();
  const inner = { chambers: {} };
  const at = (p, leaving = false) => beam.frame(p, { leaving, arrived: p >= beam.cut, parts, room: inner, where: leaving ? 'room' : 'porch', done: false });
  assert.equal(at(0).fade, 0);
  assert.ok(at(beam.cut).fade > 0.9, 'dark at the cut');
  assert.ok(at(0.25).fade < 0.05 && at(0.8).fade < 0.05, 'clear either side of it');
  assert.ok(inner.chambers.beam.energy > 0.5, 'the room is handed the beam\'s strength');
  assert.ok(parts.deckColumn.visible === false, 'boarding, the column outside is out once the owner has gone');
  at(0.3);
  assert.ok(parts.deckColumn.visible, 'and stands round the owner on the deck pad before the cut');
  at(0.7, true);
  assert.ok(parts.deckColumn.visible, 'beaming down, it stands round them after the cut');
  const end = beam.frame(1, { leaving: false, arrived: true, parts, room: inner, done: true });
  assert.equal(end.fade, 0);
  assert.equal(inner.chambers.beam.done, true);
  assert.equal(inner.chambers.beam.energy, 0);
  assert.equal(parts.deckColumn.visible, false);
  assert.ok(BEAM_SECONDS >= 2 && BEAM_SECONDS <= 6);
});

///////////////
// The cruise
///////////////

test('the cruise brings in short speed streaks and fades them again in either direction', () => {
  for (const outbound of [true, false]) {
    const effect = create({ credits: ['one'], title: 'Somewhere', outbound });
    assert.equal(effect.seconds, outbound ? SECONDS.out : SECONDS.home);
    const camera = new THREE.PerspectiveCamera();
    for (const p of [0, 0.3, 0.7, 1]) effect.frame(p, camera, outbound);
    const names = [];
    effect.scene.traverse((child) => {
      if (child.isMesh || child.isPoints) names.push(child.name);
    });
    assert.deepEqual(names.sort(), outbound ? ['dodgers-planet', 'dodgers-space', 'dodgers-specks', 'dodgers-streaks'] : ['dodgers-space', 'dodgers-specks', 'dodgers-streaks']);
    const streaks = effect.scene.getObjectByName('dodgers-streaks');
    assert.ok(streaks?.isMesh);
    effect.frame(0, camera);
    assert.equal(streaks.visible, false);
    effect.frame(0.5, camera);
    assert.equal(streaks.visible, true);
    const positions = streaks.geometry.getAttribute('position');
    for (let i = 0; i < positions.count; i += 10) {
      const length = positions.getZ(i + 2) - positions.getZ(i);
      assert.ok(length > 0 && length < 6, 'each streak is short');
      assert.ok(positions.getX(i + 1) > positions.getX(i) && positions.getY(i + 6) > positions.getY(i), 'each streak has width from either side');
    }
    effect.frame(1, camera);
    assert.equal(streaks.visible, false);
    if (outbound) {
      const planet = effect.scene.getObjectByName('dodgers-planet');
      effect.frame(0.05, camera, true);
      const small = planet.scale.x;
      effect.frame(1, camera, true);
      assert.ok(planet.scale.x > small * 5, 'the planet grows from small ahead to a good part of the window');
      assert.ok(planet.position.z < 0 && planet.position.length() < 1500, 'ahead of the nose, inside the sky');
    }
    effect.dispose();
  }
  let last = -1;
  for (let p = 0; p <= 1.0001; p += 0.05) {
    const now = travelled(p, SECONDS.out);
    assert.ok(now >= last, 'never goes back');
    last = now;
  }
  const pace = (p) => (travelled(p + 0.01, SECONDS.out) - travelled(p, SECONDS.out)) / 0.01;
  assert.ok(pace(0) < pace(0.5) * 0.1 && pace(0.985) < pace(0.5) * 0.1, 'it sets off and arrives gently');
});

test('the sortie uses the two nacelles for burn and turns them off on arrival', () => {
  const { parts } = hull();
  const { burn } = dodgers.interior.flight;
  assert.equal(typeof burn, 'function');
  burn(parts, 0.45);
  assert.equal(parts.nacelleFlames.length, 2);
  assert.ok(parts.nacelleFlames.every((flame) => flame.visible));
  burn(parts, 0);
  assert.ok(parts.nacelleFlames.every((flame) => !flame.visible));
});

///////////////
// Probed as a judge probes it
///////////////

// Everything drawn in the rooms: its faces as triangles in a grid of 0.25 m cells.
const NEAR = 0.1;                                   // the camera's near plane (world/main.js)
const CELL = 0.25;
const bounds = (shape) => {
  if (shape.kind === 'rect') return [shape.at[0] - shape.half[0], shape.at[0] + shape.half[0], shape.at[1] - shape.half[1], shape.at[1] + shape.half[1]];
  if (shape.kind === 'poly') {
    const x = shape.points.map(([px]) => px);
    const z = shape.points.map(([, pz]) => pz);
    return [Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)];
  }
  const r = shape.r ?? shape.r1;
  return [shape.at[0] - r, shape.at[0] + r, shape.at[1] - r, shape.at[1] + r];
};
const drawnRooms = () => {
  const { scene, parts } = room();
  const shown = (object) => {
    for (let at = object; at; at = at.parent) if (!at.visible) return false;
    return true;
  };
  const solid = [];
  scene.traverse((child) => {
    if (!child.isMesh || !shown(child)) return;
    if ([].concat(child.material).every((material) => material.visible === false || (material.transparent && material.opacity < 0.02))) return;
    if (child.userData.outside) return;
    solid.push(child);
  });
  const cells = new Map();
  const cell = (v) => Math.floor(v / CELL);
  const each = (box, visit) => {
    for (let i = cell(box.min.x); i <= cell(box.max.x); i += 1) {
      for (let j = cell(Math.max(-1, box.min.y)); j <= cell(Math.min(6, box.max.y)); j += 1) {
        for (let k = cell(box.min.z); k <= cell(box.max.z); k += 1) visit(`${i},${j},${k}`);
      }
    }
  };
  for (const mesh of solid) {
    const { position } = mesh.geometry.attributes;
    const index = mesh.geometry.index;
    const count = index ? index.count : position.count;
    const copies = mesh.isInstancedMesh ? mesh.count : 1;
    const place = new THREE.Matrix4();
    for (let copy = 0; copy < copies; copy += 1) {
      if (mesh.isInstancedMesh) mesh.getMatrixAt(copy, place).premultiply(mesh.matrixWorld);
      else place.copy(mesh.matrixWorld);
      for (let i = 0; i + 2 < count; i += 3) {
        const corner = (n) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i + n) : i + n).applyMatrix4(place);
        const face = new THREE.Triangle(corner(0), corner(1), corner(2));
        const box = new THREE.Box3().setFromPoints([face.a, face.b, face.c]);
        if (box.max.y < -1 || box.min.y > 6) continue;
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
  const clear = (point, r) => {
    let best = { d: r, name: null };
    for (const face of near(point, r)) {
      const d = face.closestPointToPoint(point, spot).distanceTo(point);
      if (d < best.d) best = { d, name: face.name };
    }
    return best;
  };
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
  const down = new THREE.Vector3(0, -1, 0);
  const floor = (x, y, z) => {
    const from = new THREE.Vector3(x, y + 0.5, z);
    const hit = crosses(from, from.clone().addScaledVector(down, 1.5), true);
    return hit ? y + 0.5 - hit.d : null;
  };
  return { clear, crosses, floor, parts };
};

// Where the feet may stand: every 10 cm of every walkable shape, and which of them are walked to
// from where each area is entered. A seat's own pocket, fenced round, is not walked to.
const footing = (grid = 0.1) => {
  const points = [];
  const per = 1 / grid;
  for (const area of plan.areas) {
    for (const shape of area.shapes) {
      const [x0, x1, z0, z1] = bounds(shape);
      for (let i = Math.ceil(x0 * per - 1e-9); i <= Math.floor(x1 * per + 1e-9); i += 1) {
        for (let j = Math.ceil(z0 * per - 1e-9); j <= Math.floor(z1 * per + 1e-9); j += 1) {
          const [x, z] = [i / per, j / per];
          const at = standAt(plan, x, z, shape.y ?? 0, true);
          if (at && Math.abs(at.y - (shape.y ?? 0)) < 1e-6) points.push({ x, y: at.y, z, where: area.id, standing: (px, pz) => standAt(plan, px, pz, at.y, true) });
        }
      }
    }
  }
  const key = (x, z, y) => `${Math.round(x * per)},${Math.round(z * per)},${y.toFixed(2)}`;
  const byKey = new Map(points.map((point) => [key(point.x, point.z, point.y), point]));
  const queue = [];
  for (const area of plan.areas) {
    const [x, , z] = area.spawn.at;
    const first = points.filter((point) => Math.hypot(point.x - x, point.z - z) < grid * 0.8)[0];
    if (first && !first.reached) { first.reached = true; queue.push(first); }
  }
  while (queue.length) {
    const from = queue.pop();
    for (const [dx, dz] of [[grid, 0], [-grid, 0], [0, grid], [0, -grid]]) {
      const step = walkStep({ x: from.x, y: from.y, z: from.z }, dx, dz, from.standing, plan);
      if (!step || Math.hypot(step.x - from.x - dx, step.z - from.z - dz) > 1e-6) continue;
      const to = byKey.get(key(step.x, step.z, step.y));
      if (to && !to.reached) { to.reached = true; queue.push(to); }
    }
  }
  return points;
};

// From a point a stride of 12 cm in each of eight ways, as walkStep takes it: where the feet stop
// against a wall or a jamb, or where they get to.
const strides = (point) => {
  const ends = [];
  for (let k = 0; k < 8; k += 1) {
    const a = (k * Math.PI) / 4;
    const [dx, dz] = [Math.sin(a) * 0.12, Math.cos(a) * 0.12];
    const step = walkStep({ x: point.x, y: point.y, z: point.z }, dx, dz, point.standing, plan);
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

const drawn = drawnRooms();

test('a drawn floor lies within 5 cm under every 10 cm of floor the plan walks, in every room', () => {
  const points = footing(0.1);
  for (const area of plan.areas) assert.ok(points.some((point) => point.where === area.id && point.reached), `${area.id} walked to`);
  const missed = [];
  for (const { x, y, z, where, reached } of points) {
    if (!reached) continue;
    // On the edge between two floors at different heights, to within a centimetre, either may be
    // the one drawn there.
    const at = drawn.floor(x, y, z);
    const edge = [[0, 0], [0.01, 0], [-0.01, 0], [0, 0.01], [0, -0.01]].flatMap(([dx, dz]) => floorsAt(plan, x + dx, z + dz, true));
    if (at !== null && edge.some((floor) => Math.abs(floor.y - at) <= 0.05)) continue;
    if (at === null || Math.abs(at - y) > 0.05) missed.push(`${where} (${x.toFixed(1)}, ${z.toFixed(1)}) floor ${y.toFixed(2)}: ${at === null ? 'nothing drawn' : `drawn at ${at.toFixed(3)}`}`);
  }
  assert.deepEqual(missed.slice(0, 30), [], `${missed.length} places with no floor drawn`);
});

test('walking at every wall, jamb and fitting keeps the eye past the near plane and never strides through anything drawn', () => {
  const tight = [];
  const through = [];
  for (const point of footing(0.2)) {
    if (!point.reached) continue;
    for (const end of [point, ...strides(point)]) {
      const eye = new THREE.Vector3(end.x, end.y + plan.eye, end.z);
      const close = drawn.clear(eye, NEAR + 0.05);
      if (close.name) tight.push(`${point.where} (${end.x.toFixed(2)}, ${end.z.toFixed(2)}): ${close.name} ${close.d.toFixed(3)} m from the eye`);
      if (!end.moved) continue;
      const level = Math.max(point.y, end.y);
      for (const lift of [0.3, 1.0, 1.6]) {
        const wall = drawn.crosses(new THREE.Vector3(point.x, level + lift, point.z), new THREE.Vector3(end.x, level + lift, end.z));
        if (wall) through.push(`${point.where} (${point.x.toFixed(2)}, ${point.z.toFixed(2)}) to (${end.x.toFixed(2)}, ${end.z.toFixed(2)}): through ${wall.name} at ${lift} m`);
      }
    }
  }
  assert.deepEqual(tight.slice(0, 20), [], `${tight.length} places too near the eye`);
  assert.deepEqual(through.slice(0, 40), [], `${through.length} strides past a wall`);
});

test("nothing drawn stands within 18 cm of the captain's seated eye", () => {
  const hit = drawn.clear(new THREE.Vector3(...HELM.eye), 0.18);
  assert.equal(hit.name, null, `${hit.name} is ${hit.d.toFixed(3)} m from the eye`);
});

test("every control of the ship's rooms names a part that is there", () => {
  const { scene } = room();
  for (const control of dodgers.interior.controls) assert.ok(scene.getObjectByName(control.part), `${control.id}: ${control.part}`);
});

///////////////
// The hull (hull.js): its part adds its tests here
///////////////

const { engines } = await import('./hull.js');
const named_ = (root, name) => {
  const found = [];
  root.traverse((child) => { if (child.name === name) found.push(child); });
  return found;
};
const worldX = (mesh) => new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld).x;

// The hull is Blender's (hull.glb): its meshes carry their paint's name in userData.paint.
const painted = (root, name) => {
  const found = [];
  root.traverse((child) => { if (child.isMesh && child.userData.paint === name) found.push(child); });
  return found;
};
// Every point of a paint's meshes, in the ship's coordinates.
const pointsOf = (root, name) => painted(root, name).flatMap((mesh) => {
  const { position } = mesh.geometry.attributes;
  return Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
});

test('the hull is the series cruiser within a modelled hull\'s 45,000 triangles: one dorsal fin, two nacelles, one turret, three gear legs', () => {
  const { g } = hull();
  let triangles = 0;
  g.traverse((o) => {
    if (o.isMesh && !o.userData.ground) triangles += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
  });
  assert.ok(triangles <= 45000, `${triangles} triangles`);
  assert.ok(painted(g, 'fin').length >= 1, 'the fin');
  const fin = pointsOf(g, 'fin');
  assert.ok(fin.every((p) => Math.abs(p.x) < 0.3), 'one fin, on the centreline');
  for (const name of ['nacelle_l', 'nacelle_r', 'turret', 'turret_stalk', 'turret_head', 'turret_cover', 'body']) {
    assert.equal(named_(g, name).filter((o) => o.parent?.name !== name).length, 1, name);
  }
  const legs = [];
  g.traverse((o) => { if (o.name.startsWith('leg:')) legs.push(o); });
  assert.equal(legs.length, 3);
});

test('only the dorsal beacon and port navigation light use red on the hull', () => {
  const { g } = hull();
  const reds = [];
  g.traverse((o) => {
    if (!o.isMesh) return;
    for (const material of [].concat(o.material)) {
      const c = material.color;
      if (c && c.r > 0.5 && c.g < 0.3 * c.r && c.b < 0.3 * c.r) reds.push(o.userData.paint || o.name || '(unnamed)');
    }
  });
  assert.ok(reds.length >= 1 && reds.every((name) => name === 'lit_red'), reds.join());
  const red = pointsOf(g, 'lit_red');
  const beacon = red.filter((p) => Math.abs(p.x) < 0.2);
  const nav = red.filter((p) => Math.abs(p.x) >= 0.2);
  assert.ok(beacon.length > 0 && beacon.every((p) => p.y > 5.3), 'one beacon on the roof');
  assert.ok(nav.length > 0 && nav.every((p) => p.x > 0), 'the red light is on the port side only');
});

test('the lamps are lit on both flanks alike, the green navigation light to starboard only', () => {
  const { g } = hull();
  const cream = pointsOf(g, 'lit_cream');
  const flank = cream.filter((p) => Math.abs(p.x) > 0.3);
  const mirrored = (p) => cream.some((q) => Math.abs(q.x + p.x) < 0.01 && Math.abs(q.y - p.y) < 0.01 && Math.abs(q.z - p.z) < 0.01);
  assert.ok(flank.some((p) => p.x > 0) && flank.every(mirrored), 'every cream lamp on a flank has its twin on the other');
  assert.ok(pointsOf(g, 'glass').length > 0, 'the band ovals');
  const green = painted(g, 'lit_green').filter((mesh) => !mesh.parent.name.startsWith('nacelle'));
  const points = green.flatMap((mesh) => pointsOf(mesh, 'lit_green'));
  assert.ok(points.length > 0 && points.every((p) => p.x < 0), 'the green light is on the starboard side only');
});

test('the nacelles burn only when the ship is not docked: dim bowls and no flame docked, lit bowls and a 1.5 to 3 m flame otherwise', () => {
  const { parts } = hull();
  engines(parts, { phase: 'docked' }, 1);
  assert.ok(parts.nacelleFlames.every((flame) => !flame.visible), 'no flame while docked');
  assert.equal(parts.nacelleSpill.length, 2);
  assert.ok(parts.nacelleSpill.every((halo) => !halo.visible), 'no spill while docked');
  assert.equal(parts.nacelleAmber.length, 2);
  assert.ok(parts.nacelleAmber.every((volume) => !volume.visible), 'no amber volume while docked');
  const dim = parts.nacelleGlow.color.getHex();
  for (const phase of ['lifting', 'flying']) {
    engines(parts, { phase, flight: phase === 'flying' ? 1 : 0 }, 2);
    assert.ok(parts.nacelleFlames.every((flame) => flame.visible), `${phase}: flame streams`);
    assert.ok(parts.nacelleSpill.every((halo) => halo.visible), `${phase}: amber spill on both rims`);
    assert.ok(parts.nacelleAmber.every((volume) => volume.visible), `${phase}: amber projects from both bowls`);
    assert.notEqual(parts.nacelleGlow.color.getHex(), dim, `${phase}: bowls lit`);
    for (const flame of parts.nacelleFlames) assert.ok(flame.scale.z >= 1.5 - 1e-9 && flame.scale.z <= 3 + 1e-9);
  }
  engines(parts, { phase: 'docked' }, 3);
  assert.ok(parts.nacelleFlames.every((flame) => !flame.visible));
  assert.ok(parts.nacelleSpill.every((halo) => !halo.visible));
  assert.ok(parts.nacelleAmber.every((volume) => !volume.visible));
});

test('an orbit pose powers only its own gear-up hull and briefly lights both turret trails', () => {
  const first = hull().parts;
  const second = hull().parts;
  for (const parts of [first, second]) for (const gear of parts.landingGear) gear.visible = false;
  const dim = second.nacelleGlow.color.getHex();
  engines(first, { phase: 'orbit' }, 0);
  assert.ok(first.turret.slide.visible);
  assert.ok(second.nacelleFlames.every((flame) => !flame.visible));
  assert.equal(second.nacelleGlow.color.getHex(), dim);
  assert.equal(second.turret.slide.visible, false);
  const { orbitPose } = dodgers.interior.flight;
  orbitPose(first, { phase: 'orbit' }, 0);
  assert.equal(first.turret.flash.visible, false);
  orbitPose(first, { phase: 'orbit' }, 2.2);
  assert.equal(first.turret.flash.visible, true);
  orbitPose(second, { phase: 'orbit' }, 3);
  engines(first, { phase: 'docked' }, 3);
  assert.ok(second.turret.slide.visible);
  assert.equal(second.turret.flash.visible, false);
  assert.ok(second.nacelleFlames.every((flame) => flame.visible));
});

///////////////
// The bridge (cockpit.js): its part adds its tests here
///////////////

const { CHAIR, VIEWSCREEN } = await import('./plan.js');
const { idle: bridgeIdle } = await import('./cockpit.js');
const named = (root, name) => {
  const found = [];
  root.traverse((child) => { if (child.name === name) found.push(child); });
  return found;
};

test("the bridge's window is split by two slender struts, and the rear door has a green cone either side with three rings each", () => {
  const { scene } = room();
  assert.equal(named(scene, 'dodgers-strut').length, 2);
  const cones = named(scene, 'dodgers-cone');
  assert.equal(cones.length, 2);
  for (const cone of cones) assert.equal(named(cone, 'dodgers-cone-ring').length, 3);
  assert.equal(scene.getObjectByName('dodgers-window')?.userData.outside, 'window');
});

test("the bridge's rear door is shut while nobody is near and slides open as the owner comes up to it, from either side", () => {
  const { parts } = room();
  const own = parts.bridge;
  const run = (feet, from) => {
    for (let t = from; t < from + 2; t += 1 / 30) bridgeIdle(t, own, { feet });
  };
  const gap = () => own.leaves[1].position.x - own.leaves[0].position.x;
  run({ x: 0, y: 0, z: 0 }, 0);
  assert.ok(own.leaves.every((leaf) => leaf.userData.open === 0) && Math.abs(gap()) < 1e-9, 'shut from the chair');
  run({ x: 0, y: 0, z: -3.6 }, 2);
  assert.ok(own.leaves.every((leaf) => leaf.userData.open === 1) && gap() > 1.8, 'open from the bridge side');
  run({ x: 2, y: 0, z: 1 }, 4);
  assert.ok(own.leaves.every((leaf) => leaf.userData.open === 0), 'shut again');
  run({ x: 0, y: 0, z: -6.2 }, 6);
  assert.ok(own.leaves.every((leaf) => leaf.userData.open === 1), 'open from the passage side');
});

test('bridge glazing stops requesting outside views beyond the aft passage turn', () => {
  const { scene, parts } = room();
  const panes = [...named(scene, 'dodgers-window'), ...named(scene, 'dodgers-window-bay')];
  assert.equal(panes.length, 3);
  for (let i = 0; i < 8; i += 1) bridgeIdle(i / 10, parts.bridge, { zone: 'bridge' });
  for (const [i, zone] of ['bridge', 'passage', 'portbay', 'briefing', 'core', 'cargo', 'transporter', 'bridge'].entries()) {
    bridgeIdle(i + 1, parts.bridge, { zone });
    assert.ok(panes.every((pane) => pane.visible === (zone === 'bridge')), zone);
  }
  bridgeIdle(9, parts.bridge, { zone: 'passage', feet: { x: 0, y: 0, z: -6.2 } });
  assert.ok(panes.every((pane) => pane.visible), 'the bridge glazing remains live through its opening door');
});

test("the captain's chair back stands 1.78 m high behind the seated eye, clear of it, and the viewscreen hangs where the plan puts it", () => {
  const { scene } = room();
  const back = scene.getObjectByName('dodgers-chair-back');
  back.geometry.computeBoundingBox();
  const box = back.geometry.boundingBox.clone().applyMatrix4(back.matrixWorld);
  assert.ok(Math.abs(box.max.y - CHAIR.back) < 1e-6, `back top ${box.max.y}`);
  const [, eyeY, eyeZ] = HELM.eye;
  assert.ok(eyeZ - box.max.z >= 0.18, `eye ${(eyeZ - box.max.z).toFixed(3)} m in front of the back`);
  assert.ok(eyeY < box.max.y, 'the back rises behind the head');
  const at = scene.getObjectByName('dodgers-viewscreen').getWorldPosition(new THREE.Vector3());
  assert.ok(at.distanceTo(new THREE.Vector3(...VIEWSCREEN.at)) < 1e-6, `viewscreen at ${at.toArray()}`);
});

test('the picture tube switches between interference and communications in a session or under way', () => {
  const { scene, parts } = room();
  const picture = scene.getObjectByName('dodgers-viewscreen-picture');
  const idle = picture.material.map;
  dodgers.idle(0, {}, {}, parts, { screen: 'sessions' });
  const link = picture.material.map;
  assert.notEqual(idle, link);
  dodgers.idle(1, {}, {}, parts, { screen: 'flight' });
  assert.equal(picture.material.map, link);
  dodgers.idle(2, {}, {}, parts, { screen: 'idle' });
  assert.equal(picture.material.map, idle);
});

test("the Cadet's panel answers the latest session, and the bridge keeps within its part's triangles and lamps", () => {
  const cadet = dodgers.interior.controls.find((control) => control.id === 'cadet');
  assert.equal(cadet?.act, 'reply');
  const { scene } = room();
  assert.ok(scene.getObjectByName(cadet.part));
  assert.ok(scene.userData.spent.bridge <= plan.budget.bridge, `${scene.userData.spent.bridge} triangles`);
  let lamps = 0;
  scene.getObjectByName('zone:bridge').traverse((child) => { if (child.isPointLight) lamps += 1; });
  assert.ok(lamps <= AREAS.bridge.lights, `${lamps} lamps`);
});

///////////////
// The console (panel.js): its part adds its tests here
///////////////

// The console's measurements, imported here so the shared import line above stays untouched.
import { BRIDGE as CONSOLE_BRIDGE } from './plan.js';

const controlOf = (id) => dodgers.interior.controls.find((control) => control.id === id);
const bearingOf = (object) => {
  const at = object.getWorldPosition(new THREE.Vector3());
  return Math.atan2(at.x, at.z);
};

test('the console carries at least two green domes along its front and one on each wing, and two T-levers', () => {
  const { scene } = room();
  const domes = [];
  scene.traverse((object) => {
    if (object.name === 'dodgers-dome') domes.push({ bearing: bearingOf(object), wing: object.userData.wing });
  });
  const front = domes.filter((dome) => !dome.wing && Math.abs(dome.bearing) <= CONSOLE_BRIDGE.console.arc);
  assert.ok(front.length >= 2, `${front.length} domes along the front`);
  const { from, to } = CONSOLE_BRIDGE.bays;
  for (const side of [-1, 1]) {
    const wing = domes.filter((dome) => dome.wing && Math.sign(dome.bearing) === side && Math.abs(dome.bearing) > from && Math.abs(dome.bearing) < to);
    assert.equal(wing.length, 1, `one dome on the ${side > 0 ? 'port' : 'starboard'} wing`);
  }
  const levers = [];
  scene.traverse((object) => {
    if (/^dodgers-lever-(depart|home)$/.test(object.name)) levers.push(object.name);
  });
  assert.deepEqual(levers.sort(), ['dodgers-lever-depart', 'dodgers-lever-home']);
});

test('pulling the take-off lever swings its handle and spins every dial on the console, which settle where they were', () => {
  const { parts } = room();
  const { dials, levers } = parts.console;
  const lever = controlOf(CONTROL.depart);
  assert.equal(lever.act, 'depart');
  assert.ok(dials.length >= 4, `${dials.length} dials`);
  lever.move(0, parts, { on: true, count: 1 });
  const before = dials.map((dial) => dial.rotation.z);
  const rest = levers.depart.userData.inner.rotation.x;
  lever.move(0.5, parts, { on: true, count: 1 });
  dials.forEach((dial, i) => assert.ok(Math.abs(dial.rotation.z - before[i]) > Math.PI, `dial ${i} spun`));
  assert.ok(Math.abs(levers.depart.userData.inner.rotation.x - rest) > 0.5, 'the handle comes toward the room');
  lever.move(1, parts, { on: true, count: 1 });
  dials.forEach((dial, i) => {
    const turned = Math.abs(dial.rotation.z - before[i]) / (2 * Math.PI);
    assert.ok(Math.abs(turned - Math.round(turned)) < 1e-6 && turned >= 1, `dial ${i} made whole turns`);
  });
  assert.ok(Math.abs(levers.depart.userData.inner.rotation.x - rest) < 1e-9, 'the handle is back');
});

test('the red button deploys the Earth pennant and stows it on the next press', () => {
  const { scene, parts } = room();
  const button = controlOf('button');
  assert.equal(button.part, 'dodgers-red-button');
  assert.equal(button.act, undefined, 'the pennant is local to the console');
  const pennant = scene.getObjectByName('dodgers-earth-pennant');
  assert.ok(pennant, 'the press raises an Earth pennant');
  assert.equal(pennant.visible, false, 'stowed on entry');
  button.move(0.5, parts, { on: true, count: 1 });
  assert.ok(parts.console.button.position.y < -0.01, 'pressed down');
  assert.ok(pennant.visible && pennant.scale.y > 0 && pennant.scale.y < 1, 'pennant rises during the press');
  button.move(1, parts, { on: true, count: 1 });
  assert.ok(Math.abs(parts.console.button.position.y) < 1e-9, 'back up');
  assert.equal(pennant.scale.y, 1, 'the pennant stays up');
  button.move(1, parts, { on: false, count: 2 });
  assert.equal(pennant.visible, false, 'the next press stows it');
});

test("the captain's chair arms carry the take-off, home and radar controls, all within reach of the seated eye", () => {
  const { scene } = room();
  scene.updateMatrixWorld(true);
  const eye = new THREE.Vector3(...HELM.eye);
  const targets = dodgers.interior.controls.map(({ part }) => scene.getObjectByName(part));
  const ray = new THREE.Raycaster();
  for (const [id, act] of [['arm-take-off', 'depart'], ['arm-home', 'home'], ['arm-radar', 'scanner']]) {
    const control = controlOf(id);
    assert.equal(control?.act, act, id);
    const part = scene.getObjectByName(control.part);
    assert.ok(part, control.part);
    const d = part.getWorldPosition(new THREE.Vector3()).distanceTo(eye);
    assert.ok(d < 1.2, `${id} ${d.toFixed(2)} m from the seated eye`);
    let inChair = false;
    part.traverseAncestors((a) => { if (a.name === 'dodgers-chair') inChair = true; });
    assert.equal(inChair, false, `${id} stands apart from the seat, so pointing at it is not taken for the seat`);
    const button = part.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.024, 0));
    ray.set(eye, button.sub(eye).normalize());
    let aimed = ray.intersectObjects(targets, true)[0]?.object;
    while (aimed && !targets.includes(aimed)) aimed = aimed.parent;
    assert.equal(aimed?.name, part.name, `${id} can be pointed at from the seat`);
  }
});

test('the console works the radar from its starburst dome, and its lamps blink and its sweep turns by the time alone', () => {
  const radar = controlOf('radar');
  assert.equal(radar.act, 'scanner');
  assert.equal(radar.part, 'dodgers-radar');
  const shown = (t) => {
    const { parts } = room();
    dodgers.interior.build && dodgers.idle(t, {}, {}, parts, { t, phase: 'docked' });
    const sweep = parts.console.dials.find((dial) => dial.parent.name === 'dodgers-radar-sweep');
    return { sweep: sweep.rotation.z, lamps: [...parts.console.blinking.values()].map((lamp) => lamp.material.color.getHex()) };
  };
  assert.deepEqual(shown(2.5), shown(2.5), 'the same time draws the same');
  assert.notEqual(shown(1).sweep, shown(2).sweep, 'the sweep turns');
  assert.notDeepEqual(shown(0.3).lamps, shown(1.9).lamps, 'the lamps blink');
});

///////////////
// The passages and the cargo hold (decks.js): its part adds its tests here
///////////////

///////////////
// The transporter room, the energy core and the briefing room (chambers.js): its part adds its tests here
///////////////

const chambersIdle = (parts, t, drive = { feet: { x: 0, y: 0, z: 0 } }) => dodgers.idle(t, {}, {}, parts, { t, phase: 'docked', ...drive });

test('the transporter bell stands lowered over the pad at full beam energy and is clear when the beam is done', () => {
  const { parts } = room();
  const own = parts.chambers;
  own.beam = { energy: 1, leaving: false, arrived: true, done: false };
  chambersIdle(parts, 1);
  const lowered = own.bell.position.y;
  own.beam = { energy: 0, leaving: false, arrived: true, done: true };
  chambersIdle(parts, 1.1);
  assert.ok(own.bell.position.y > lowered + 1, 'the bell has risen clear of the pad');
  assert.equal(own.transporter.cleared, true);
  assert.ok(own.transporter.sheath.visible === false, 'no light stands in the bell when done');
});

test('the transporter room has two capsule columns, and the briefing room eight recesses', () => {
  const { parts } = room();
  assert.equal(parts.chambers.columns.length, 2);
  assert.equal(parts.chambers.recesses.length, 8);
});

test('the crystal light pulses with the time alone', () => {
  const { parts } = room();
  const heart = parts.chambers.crystalLight;
  const seen = [0, 0.5, 1, 1.5, 2].map((t) => (chambersIdle(parts, t), heart.intensity));
  assert.ok(Math.max(...seen) - Math.min(...seen) > 1, 'the light rises and falls');
  chambersIdle(parts, 0.5);
  assert.equal(heart.intensity, seen[1], 'the same time draws the same');
});

void [AREAS, DOORWAYS];
